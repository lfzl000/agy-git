import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type {
  BranchInfo,
  ChangeStats,
  CommitFileEntry,
  CommitLogEntry,
  CommitRef,
  CommitSummary,
  GitFileEntry,
  GitRepoSummary,
  RepoTag,
  ResetMode,
  StashEntry,
} from './types.js';

const GIT_MAX_BUFFER = 16 * 1024 * 1024;
const DEFAULT_DIFF_MAX_BYTES = 120 * 1024;
/** Local plumbing (status/diff/log) is fast; a minute means git is stuck. */
const GIT_LOCAL_TIMEOUT_MS = 60_000;
/** Network commands legitimately take longer, but must still be bounded. */
const GIT_NETWORK_TIMEOUT_MS = 5 * 60_000;
const CONFLICT_CODES = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU']);

export interface GitExecOptions {
  indexFile?: string;
  input?: string;
  maxBuffer?: number;
  /** Hard wall-clock limit. A hung network command (push without a terminal
   *  prompt still waits on DNS/TCP) would otherwise block the MCP call forever. */
  timeoutMs?: number;
}

export interface GitExecResult {
  stdout: string;
  stderr: string;
}

/**
 * Normalize a relative repository path to forward-slash POSIX form.
 */
export function toPosixRelPath(relPath: string): string {
  return relPath.replace(/\\/g, '/').replace(/^\.\//, '');
}

function resolveExistingRealpath(targetPath: string): string | null {
  let current = targetPath;
  const tail: string[] = [];
  for (;;) {
    if (fs.existsSync(current)) {
      const realCurrent = fs.realpathSync(current);
      return tail.length > 0 ? path.join(realCurrent, ...tail.reverse()) : realCurrent;
    }
    const parent = path.dirname(current);
    if (parent === current) return null;
    tail.push(path.basename(current));
    current = parent;
  }
}

/**
 * Ensure a relative or absolute path resolves strictly inside repoRoot (excluding .git internals).
 */
export function assertPathInsideRepo(repoRoot: string, targetPath: string): { absPath: string; relPath: string } {
  const realRoot = fs.realpathSync(repoRoot);
  let candidate = path.isAbsolute(targetPath)
    ? path.resolve(targetPath)
    : path.resolve(realRoot, targetPath);

  let normalizedRel = path.relative(realRoot, candidate);
  if (
    !normalizedRel ||
    normalizedRel === '.' ||
    normalizedRel.startsWith('..') ||
    path.isAbsolute(normalizedRel)
  ) {
    // Handle symlinked repo prefixes (e.g. /tmp/... vs /private/tmp/... on macOS).
    const resolvedCandidate = resolveExistingRealpath(candidate);
    if (resolvedCandidate) {
      const resolvedRel = path.relative(realRoot, resolvedCandidate);
      if (resolvedRel && resolvedRel !== '.' && !resolvedRel.startsWith('..') && !path.isAbsolute(resolvedRel)) {
        candidate = resolvedCandidate;
        normalizedRel = resolvedRel;
      }
    }
  }

  if (
    !normalizedRel ||
    normalizedRel === '.' ||
    normalizedRel.startsWith('..') ||
    path.isAbsolute(normalizedRel)
  ) {
    throw new Error(`路径越界：${targetPath} 不在仓库 ${repoRoot} 内`);
  }

  const parts = toPosixRelPath(normalizedRel).split('/');
  if (parts[0] === '.git') {
    throw new Error(`不允许直接操作 .git 内部路径：${targetPath}`);
  }

  // If the file or its parent exists, also check realpath to prevent symlink escapes.
  if (fs.existsSync(candidate)) {
    const realCandidate = fs.realpathSync(candidate);
    const realRel = path.relative(realRoot, realCandidate);
    if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
      throw new Error(`符号链接越界：${targetPath} 指向仓库外部`);
    }
  } else {
    const parent = path.dirname(candidate);
    if (fs.existsSync(parent)) {
      const realParent = fs.realpathSync(parent);
      const parentRel = path.relative(realRoot, realParent);
      if (parentRel.startsWith('..') || path.isAbsolute(parentRel)) {
        throw new Error(`父目录符号链接越界：${targetPath}`);
      }
    }
  }

  return {
    absPath: candidate,
    relPath: toPosixRelPath(normalizedRel),
  };
}

/**
 * Execute git safely via spawn with argument array (no shell interpolation) and explicit stdin handling.
 */
export async function runGit(
  cwd: string,
  args: string[],
  opts: GitExecOptions = {},
): Promise<GitExecResult> {
  const fullArgs = ['-c', 'core.quotepath=false', ...args];
  const maxBuffer = opts.maxBuffer ?? GIT_MAX_BUFFER;
  const timeoutMs = opts.timeoutMs ?? GIT_LOCAL_TIMEOUT_MS;

  return new Promise((resolve, reject) => {
    const child = spawn('git', fullArgs, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        ...(opts.indexFile && { GIT_INDEX_FILE: opts.indexFile, GIT_LITERAL_PATHSPECS: '1' }),
        GIT_TERMINAL_PROMPT: '0',
        LC_ALL: 'C',
      },
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;
    let timer: NodeJS.Timeout | null = null;

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      reject(new Error(`git ${args[0] ?? ''} 失败: ${message}`));
    };

    const finish = (result: GitExecResult) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      resolve(result);
    };

    // Kill the child on timeout; `close` then reports a non-zero exit, but the
    // promise is already settled with the timeout message so the caller sees
    // the real reason instead of a bare exit code.
    timer = setTimeout(() => {
      child.kill('SIGKILL');
      fail(`超时（${Math.round(timeoutMs / 1000)} 秒）`);
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    child.stdout.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBuffer) {
        child.kill('SIGKILL');
        fail(`输出超过最大缓冲 (${maxBuffer} bytes)`);
        return;
      }
      stdoutChunks.push(chunk);
    });

    child.stderr.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBuffer) {
        child.kill('SIGKILL');
        fail(`输出超过最大缓冲 (${maxBuffer} bytes)`);
        return;
      }
      stderrChunks.push(chunk);
    });

    child.on('error', (err) => {
      fail(err.message || 'Failed to spawn git');
    });

    child.on('close', (code) => {
      if (settled) return;
      const stdout = Buffer.concat(stdoutChunks).toString('utf8');
      const stderr = Buffer.concat(stderrChunks).toString('utf8');
      if (code === 0) {
        finish({ stdout, stderr });
      } else {
        const detail = (stderr || stdout || `exit code ${code}`).trim();
        reject(new Error(`git ${args[0] ?? ''} 失败: ${detail}`));
      }
    });

    if (opts.input !== undefined) {
      child.stdin.end(opts.input, 'utf8');
    } else {
      child.stdin.end();
    }
  });
}

/**
 * Resolve the Git repository root from any directory or file path.
 */
export async function findRepoRoot(inputPath?: string): Promise<string | null> {
  if (!inputPath || !inputPath.trim()) return null;
  let dir = path.resolve(inputPath.trim());
  try {
    if (fs.existsSync(dir) && fs.statSync(dir).isFile()) {
      dir = path.dirname(dir);
    }
  } catch {
    return null;
  }

  while (!fs.existsSync(dir)) {
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }

  try {
    const { stdout } = await runGit(dir, ['rev-parse', '--show-toplevel']);
    const root = stdout.trim();
    return root ? fs.realpathSync(root) : null;
  } catch {
    return null;
  }
}

export async function hasHeadCommit(repoRoot: string): Promise<boolean> {
  try {
    await runGit(repoRoot, ['rev-parse', '--verify', 'HEAD']);
    return true;
  } catch {
    return false;
  }
}

function parseBranchHeader(headerLine: string): {
  branch: string;
  upstream?: string;
  ahead: number;
  behind: number;
  isInitialCommit: boolean;
  isDetached: boolean;
} {
  const body = headerLine.startsWith('## ') ? headerLine.slice(3) : headerLine;

  if (body.startsWith('No commits yet on ')) {
    return {
      branch: body.slice('No commits yet on '.length).trim() || 'main',
      ahead: 0,
      behind: 0,
      isInitialCommit: true,
      isDetached: false,
    };
  }

  if (body.startsWith('Initial commit on ')) {
    return {
      branch: body.slice('Initial commit on '.length).trim() || 'main',
      ahead: 0,
      behind: 0,
      isInitialCommit: true,
      isDetached: false,
    };
  }

  if (body.startsWith('HEAD (no branch)')) {
    return {
      branch: 'HEAD (detached)',
      ahead: 0,
      behind: 0,
      isInitialCommit: false,
      isDetached: true,
    };
  }

  let branchPart = body;
  let ahead = 0;
  let behind = 0;

  const bracketMatch = body.match(/^(.*?)\s+\[(.+)\]$/);
  if (bracketMatch) {
    branchPart = bracketMatch[1];
    const meta = bracketMatch[2];
    const aheadMatch = meta.match(/ahead (\d+)/);
    const behindMatch = meta.match(/behind (\d+)/);
    if (aheadMatch) ahead = Number(aheadMatch[1]);
    if (behindMatch) behind = Number(behindMatch[1]);
  }

  const dotsIdx = branchPart.indexOf('...');
  if (dotsIdx !== -1) {
    return {
      branch: branchPart.slice(0, dotsIdx),
      upstream: branchPart.slice(dotsIdx + 3),
      ahead,
      behind,
      isInitialCommit: false,
      isDetached: false,
    };
  }

  return {
    branch: branchPart.trim() || 'HEAD',
    ahead,
    behind,
    isInitialCommit: false,
    isDetached: false,
  };
}

/**
 * Parse git status --porcelain=v1 -b -uall -z output cleanly.
 */
export async function getRepoStatus(repoRoot: string): Promise<GitRepoSummary> {
  const { stdout } = await runGit(repoRoot, ['status', '--porcelain=v1', '-b', '-uall', '-z']);
  const tokens = stdout.split('\0');
  const branchToken = tokens[0] ?? '## HEAD';
  const branchInfo = parseBranchHeader(branchToken);
  const files: GitFileEntry[] = [];

  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.length < 4) continue;

    const indexStatus = token[0];
    const workTreeStatus = token[1];
    const statusCode = `${indexStatus}${workTreeStatus}`;
    const filePath = toPosixRelPath(token.slice(3));

    let origPath: string | undefined;
    if (indexStatus === 'R' || indexStatus === 'C' || workTreeStatus === 'R' || workTreeStatus === 'C') {
      const next = tokens[i + 1];
      if (next) {
        origPath = toPosixRelPath(next);
        i += 1;
      }
    }

    const untracked = statusCode === '??';
    const conflicted = CONFLICT_CODES.has(statusCode);
    const staged = !untracked && !conflicted && indexStatus !== ' ';
    const unstaged = !untracked && !conflicted && workTreeStatus !== ' ';

    files.push({
      path: filePath,
      origPath,
      indexStatus,
      workTreeStatus,
      staged,
      unstaged,
      untracked,
      conflicted,
      statusCode: untracked ? '?' : statusCode.trim() || statusCode,
    });
  }

  let isInitialCommit = branchInfo.isInitialCommit;
  if (!isInitialCommit) {
    isInitialCommit = !(await hasHeadCommit(repoRoot));
  }

  return {
    repoRoot,
    repoName: path.basename(repoRoot),
    branch: branchInfo.branch,
    upstream: branchInfo.upstream,
    ahead: branchInfo.ahead,
    behind: branchInfo.behind,
    isInitialCommit,
    isDetached: branchInfo.isDetached,
    hasConflicts: files.some((f) => f.conflicted),
    files,
  };
}

function truncateDiff(text: string, maxBytes: number): string {
  const buf = Buffer.from(text, 'utf8');
  if (buf.byteLength <= maxBytes) return text;
  const sliced = buf.subarray(0, maxBytes).toString('utf8');
  const lastNewline = sliced.lastIndexOf('\n');
  const safeSlice = lastNewline > maxBytes * 0.5 ? sliced.slice(0, lastNewline) : sliced;
  const kb = (buf.byteLength / 1024).toFixed(1);
  return `${safeSlice}\n\n... [Diff 已截断：原始总大小 ${kb} KB，已保留前 ${(maxBytes / 1024).toFixed(0)} KB] ...`;
}

function buildUntrackedDiff(repoRoot: string, relPath: string, maxBytes: number): string {
  const { absPath } = assertPathInsideRepo(repoRoot, relPath);
  if (!fs.existsSync(absPath)) {
    return `--- /dev/null\n+++ b/${relPath}\n(文件已不存在)`;
  }
  const stat = fs.statSync(absPath);
  if (stat.isDirectory()) {
    return `diff --git a/${relPath} b/${relPath}\n(目录：${relPath})`;
  }
  const maxRead = Math.min(stat.size, maxBytes * 2);
  const fd = fs.openSync(absPath, 'r');
  try {
    const buffer = Buffer.alloc(maxRead);
    const bytesRead = fs.readSync(fd, buffer, 0, maxRead, 0);
    const sample = buffer.subarray(0, Math.min(bytesRead, 4096));
    if (sample.includes(0)) {
      return `diff --git a/${relPath} b/${relPath}\nnew file mode 100644\nBinary file ${relPath} (${stat.size} bytes)`;
    }
    const content = buffer.subarray(0, bytesRead).toString('utf8');
    const lines = content.split(/\r?\n/);
    if (lines.length > 0 && lines[lines.length - 1] === '') {
      lines.pop();
    }
    const body = lines.map((l) => `+${l}`).join('\n');
    const header = `diff --git a/${relPath} b/${relPath}\nnew file mode 100644\n--- /dev/null\n+++ b/${relPath}\n@@ -0,0 +1,${Math.max(lines.length, 1)} @@\n`;
    return truncateDiff(`${header}${body}`, maxBytes);
  } finally {
    fs.closeSync(fd);
  }
}

export async function getFileDiff(
  repoRoot: string,
  filePath: string,
  opts: { staged?: boolean; maxBytes?: number; wholeFile?: boolean } = {},
): Promise<string> {
  const maxBytes = opts.maxBytes ?? DEFAULT_DIFF_MAX_BYTES;
  const { relPath } = assertPathInsideRepo(repoRoot, filePath);
  const status = await getRepoStatus(repoRoot);
  const entry = status.files.find((f) => f.path === relPath);

  if (entry?.untracked && !opts.staged) {
    return buildUntrackedDiff(repoRoot, relPath, maxBytes);
  }

  if (opts.staged) {
    const { stdout } = await runGit(repoRoot, ['diff', '--cached', '--', relPath]);
    if (stdout.trim()) return truncateDiff(stdout, maxBytes);
    return '(该文件在暂存区无差异)';
  }

  if (opts.wholeFile && entry?.staged && entry.unstaged && await hasHeadCommit(repoRoot)) {
    const paths = entry.origPath ? [entry.origPath, relPath] : [relPath];
    const {stdout} = await runGit(repoRoot, ['diff', 'HEAD', '--', ...paths]);
    return truncateDiff(stdout, maxBytes);
  }

  // Prefer unstaged diff; if none (e.g. only staged), fall back to cached diff.
  const { stdout: workingDiff } = await runGit(repoRoot, ['diff', '--', relPath]);
  if (workingDiff.trim()) {
    return truncateDiff(workingDiff, maxBytes);
  }

  const { stdout: cachedDiff } = await runGit(repoRoot, ['diff', '--cached', '--', relPath]);
  if (cachedDiff.trim()) {
    return truncateDiff(cachedDiff, maxBytes);
  }

  if (entry?.untracked) {
    return buildUntrackedDiff(repoRoot, relPath, maxBytes);
  }

  return '(未检测到文本差异)';
}

export async function getFilesCombinedDiff(
  repoRoot: string,
  files: string[],
  maxBytes = 32 * 1024,
  staged = false,
): Promise<string> {
  const chunks: string[] = [];
  let usedBytes = 0;

  for (const file of files) {
    if (usedBytes >= maxBytes) {
      chunks.push(`\n... [剩余文件 diff 已省略，共 ${files.length} 个文件] ...`);
      break;
    }
    const perFileLimit = Math.max(2048, Math.min(8192, maxBytes - usedBytes));
    const diff = await getFileDiff(repoRoot, file, { maxBytes: perFileLimit, staged, wholeFile: !staged });
    chunks.push(diff);
    usedBytes += Buffer.byteLength(diff, 'utf8');
  }

  return truncateDiff(chunks.join('\n\n'), maxBytes);
}

function validateFileList(repoRoot: string, files: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const f of files) {
    const { relPath } = assertPathInsideRepo(repoRoot, f);
    if (!seen.has(relPath)) {
      seen.add(relPath);
      result.push(relPath);
    }
  }
  return result;
}

export async function stageFiles(repoRoot: string, files: string[]): Promise<void> {
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;
  await runGit(repoRoot, ['add', '-A', '--', ...valid]);
}

export async function stageAll(repoRoot: string): Promise<void> {
  await runGit(repoRoot, ['add', '-A']);
}

export async function unstageFiles(repoRoot: string, files: string[]): Promise<void> {
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;
  const hasHead = await hasHeadCommit(repoRoot);
  if (hasHead) {
    await runGit(repoRoot, ['reset', '-q', 'HEAD', '--', ...valid]);
  } else {
    await runGit(repoRoot, ['rm', '--cached', '-r', '-q', '--ignore-unmatch', '--', ...valid]);
  }
}

export async function unstageAll(repoRoot: string): Promise<void> {
  const hasHead = await hasHeadCommit(repoRoot);
  if (hasHead) {
    await runGit(repoRoot, ['reset', '-q', 'HEAD']);
  } else {
    await runGit(repoRoot, ['rm', '--cached', '-r', '-q', '--ignore-unmatch', '.']);
  }
}

/**
 * Which side of the index a discard is allowed to touch.
 *
 * A file can hold two independent edits: the staged snapshot (`git add`) and
 * the worktree change on top of it. Restoring from `HEAD` throws away both, so
 * the default side is the worktree only, restored from the index; the caller
 * opts in to dropping staged content.
 */
export type DiscardSide = 'worktree' | 'all';

/**
 * Refuse to delete an untracked entry that is itself a Git repository.
 *
 * `git status -uall` reports a nested untracked repository as a single
 * directory entry (`vendor/lib/`), so discarding it means `rm -rf` on work that
 * Git never tracked — the commits inside are unrecoverable from this
 * repository. This mirrors the reference panel's `nested-repo` refusal.
 */
function assertNotNestedRepository(repoRoot: string, relPath: string): void {
  const { absPath } = assertPathInsideRepo(repoRoot, relPath);
  let stat: fs.Stats;
  try {
    stat = fs.lstatSync(absPath);
  } catch {
    return;
  }
  if (!stat.isDirectory()) return;
  if (fs.existsSync(path.join(absPath, '.git'))) {
    throw new Error(
      `${relPath} 是一个未跟踪的嵌套 Git 仓库，放弃改动会删除仓库内的所有提交。请先把它移出工作区，或手动处理。`,
    );
  }
}

/** `git status` appends a trailing slash to directory entries; the rest of the
 *  module keys files by their stripped relative path. */
function normalizeEntryKey(relPath: string): string {
  return relPath.replace(/\/+$/, '');
}

/** Restore one path's worktree content from the index (staged content or HEAD
 *  for unchanged files), leaving the index alone. */
async function restoreWorktreeFromIndex(repoRoot: string, relPath: string): Promise<void> {
  try {
    await runGit(repoRoot, ['restore', '--worktree', '--', relPath]);
  } catch {
    // `git restore` needs git >= 2.23; `checkout --` is the older spelling and
    // reads the same source (the index).
    await runGit(repoRoot, ['checkout', '--', relPath]);
  }
}

export async function discardFiles(
  repoRoot: string,
  files: string[],
  opts: { side?: DiscardSide } = {},
): Promise<void> {
  const side: DiscardSide = opts.side ?? 'worktree';
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;

  const status = await getRepoStatus(repoRoot);
  const entryMap = new Map(status.files.map((f) => [normalizeEntryKey(f.path), f]));
  const hasHead = await hasHeadCommit(repoRoot);

  /** Entries whose worktree copy is deleted outright (untracked, or the `all`
   *  side of a path that does not exist in HEAD). */
  const toDelete: string[] = [];
  /** Entries whose worktree copy is restored from the index. */
  const toRestoreFromIndex: string[] = [];
  /** Entries restored from HEAD, dropping the staged snapshot too. */
  const toRestoreFromHead: string[] = [];
  /** Entries that must be removed from the index before the file is deleted. */
  const toUnstage: string[] = [];

  for (const rawPath of valid) {
    const entry = entryMap.get(normalizeEntryKey(rawPath));
    if (!entry) continue;

    // The worktree side has nothing to drop for a staged-only entry, and
    // restoring it would silently unstage it.
    if (side === 'worktree' && entry.staged && !entry.unstaged && !entry.untracked) continue;

    if (entry.untracked) {
      toDelete.push(entry.path);
      continue;
    }

    const newInIndex = entry.indexStatus === 'A' || !hasHead;

    if (entry.origPath) {
      // Renames move between two paths; both sides must end up consistent.
      if (side === 'all') {
        await runGit(repoRoot, ['reset', '-q', 'HEAD', '--', entry.origPath, entry.path]);
        await runGit(repoRoot, ['checkout', 'HEAD', '--', entry.origPath]);
        toDelete.push(entry.path);
      } else {
        await restoreWorktreeFromIndex(repoRoot, entry.path);
        await restoreWorktreeFromIndex(repoRoot, entry.origPath);
      }
      continue;
    }

    if (side === 'all') {
      if (newInIndex) {
        toUnstage.push(entry.path);
        toDelete.push(entry.path);
      } else {
        toRestoreFromHead.push(entry.path);
      }
      continue;
    }

    // Worktree side always restores from the index: for a tracked file that
    // is the staged snapshot (or HEAD when nothing is staged), and for a path
    // new in the index HEAD has no blob to offer.
    toRestoreFromIndex.push(entry.path);
  }

  // Refuse before any deletion, so a batch is all-or-nothing.
  for (const relPath of [...toDelete, ...toUnstage]) {
    assertNotNestedRepository(repoRoot, relPath);
  }

  if (toUnstage.length > 0) {
    await runGit(repoRoot, ['rm', '--cached', '-r', '-q', '--ignore-unmatch', '--', ...toUnstage]);
  }
  for (const relPath of toDelete) {
    const { absPath } = assertPathInsideRepo(repoRoot, relPath);
    fs.rmSync(absPath, { recursive: true, force: true });
  }
  for (const relPath of toRestoreFromIndex) {
    await restoreWorktreeFromIndex(repoRoot, relPath);
  }
  if (toRestoreFromHead.length > 0) {
    await runGit(repoRoot, ['checkout', 'HEAD', '--', ...toRestoreFromHead]);
  }
}

export function appendSessionTrailer(message: string, sessionTrailer?: string): string {
  const trimmed = message.trim();
  if (!sessionTrailer || !sessionTrailer.trim()) {
    return trimmed;
  }
  if (/^Antigravity-Session:/im.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}\n\nAntigravity-Session: ${sessionTrailer.trim()}`;
}

export interface CommitResult {
  hash: string;
  shortHash: string;
  subject: string;
  committedFiles: string[];
}

/**
 * Commit changes, optionally isolated strictly to a specific file list
 * without accidentally committing unrelated staged changes.
 */
export async function commitFiles(
  repoRoot: string,
  opts: {
    message: string;
    files?: string[];
    stageAll?: boolean;
    amend?: boolean;
    sessionTrailer?: string;
    expectedStaged?: string[];
  },
): Promise<CommitResult> {
  const rawMessage = opts.message?.trim();
  if (!rawMessage) {
    throw new Error('Commit message 不能为空');
  }
  const finalMessage = appendSessionTrailer(rawMessage, opts.sessionTrailer);

  if (opts.expectedStaged && (opts.files?.length || opts.stageAll)) {
    throw new Error('暂存区提交不能同时指定工作区文件');
  }
  const requestedFiles = opts.files && opts.files.length > 0 ? validateFileList(repoRoot, opts.files) : [];

  if (requestedFiles.length > 0) {
    const status = await getRepoStatus(repoRoot);
    const entryMap = new Map(status.files.map((f) => [f.path, f]));
    const targetSet = new Set(requestedFiles);

    const activeTargets = requestedFiles.filter((f) => entryMap.has(f));
    if (activeTargets.length !== requestedFiles.length) {
      throw new Error('所选文件范围已变化，请刷新后重新确认');
    }

    const untrackedTargets = activeTargets.filter((f) => entryMap.get(f)?.untracked);
    const otherStaged = status.files
      .filter((f) => f.staged && !targetSet.has(f.path))
      .map((f) => f.path);

    const hasHead = await hasHeadCommit(repoRoot);

    if (!hasHead) {
      // Unborn HEAD does not support `git commit --only`. Temporarily unstage unrelated files.
      if (otherStaged.length > 0) {
        await unstageFiles(repoRoot, otherStaged);
      }
      try {
        await runGit(repoRoot, ['add', '-A', '--', ...activeTargets]);
        await runGit(repoRoot, ['commit', '-F', '-'], { input: `${finalMessage}\n` });
      } finally {
        if (otherStaged.length > 0) {
          await runGit(repoRoot, ['add', '-A', '--', ...otherStaged]).catch(() => undefined);
        }
      }
    } else {
      // Stage untracked targets first so `git commit --only` can include them while keeping otherStaged intact.
      if (untrackedTargets.length > 0) {
        await runGit(repoRoot, ['add', '-A', '--', ...untrackedTargets]);
      }

      // Include origPath for renamed targets so --only commits both sides of the rename cleanly.
      const commitPaths = new Set<string>(activeTargets);
      for (const f of activeTargets) {
        const entry = entryMap.get(f);
        if (entry?.origPath) commitPaths.add(entry.origPath);
      }

      try {
        const commitArgs = ['commit', '--only'];
        if (opts.amend) commitArgs.push('--amend');
        commitArgs.push('-F', '-', '--', ...commitPaths);
        await runGit(repoRoot, commitArgs, { input: `${finalMessage}\n` });
      } catch (err) {
        if (untrackedTargets.length > 0) {
          await unstageFiles(repoRoot, untrackedTargets).catch(() => undefined);
        }
        throw err;
      }
    }

    const { stdout: headHash } = await runGit(repoRoot, ['rev-parse', 'HEAD']);
    const { stdout: shortHash } = await runGit(repoRoot, ['rev-parse', '--short', 'HEAD']);
    return {
      hash: headHash.trim(),
      shortHash: shortHash.trim(),
      subject: finalMessage.split(/\r?\n/)[0] ?? '',
      committedFiles: activeTargets,
    };
  }

  // Whole-index or stageAll commit
  if (opts.stageAll) {
    await stageAll(repoRoot);
  }

  const statusBefore = await getRepoStatus(repoRoot);
  const stagedFiles = statusBefore.files.filter((f) => f.staged).map((f) => f.path);
  if (opts.expectedStaged && !samePaths(opts.expectedStaged, stagedFiles)) {
    throw new Error('暂存范围已变化，请刷新后重新确认提交文件');
  }
  if (stagedFiles.length === 0 && !opts.amend) {
    throw new Error('暂存区为空，没有可提交的文件（请先暂存文件或勾选 stageAll）');
  }

  const commitArgs = ['commit'];
  if (opts.amend) commitArgs.push('--amend');
  commitArgs.push('-F', '-');
  await runGit(repoRoot, commitArgs, { input: `${finalMessage}\n` });

  const { stdout: headHash } = await runGit(repoRoot, ['rev-parse', 'HEAD']);
  const { stdout: shortHash } = await runGit(repoRoot, ['rev-parse', '--short', 'HEAD']);
  return {
    hash: headHash.trim(),
    shortHash: shortHash.trim(),
    subject: finalMessage.split(/\r?\n/)[0] ?? '',
    committedFiles: stagedFiles,
  };
}

export async function listBranches(repoRoot: string): Promise<BranchInfo[]> {
  const hasHead = await hasHeadCommit(repoRoot);
  if (!hasHead) {
    const status = await getRepoStatus(repoRoot);
    return [
      {
        name: status.branch,
        current: true,
        remote: false,
      },
    ];
  }

  const format = '%(HEAD)%1f%(refname:short)%1f%(refname)%1f%(upstream:short)%1f%(contents:subject)';
  const { stdout } = await runGit(repoRoot, [
    'for-each-ref',
    `--format=${format}`,
    '--sort=-committerdate',
    'refs/heads',
    'refs/remotes',
  ]);

  const branches: BranchInfo[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [headMark, shortName, fullRef, upstream, subject] = line.split('\x1f');
    if (shortName.endsWith('/HEAD')) continue;
    branches.push({
      name: shortName,
      current: headMark === '*',
      remote: fullRef?.startsWith('refs/remotes/') ?? false,
      upstream: upstream || undefined,
      lastCommitSubject: subject || undefined,
    });
  }
  return branches;
}

export class BranchNotMergedError extends Error {
  readonly code = 'BRANCH_NOT_MERGED' as const;
  readonly branch: string;

  constructor(branch: string) {
    super(`分支 ${branch} 包含尚未合并的提交，常规删除已被拒绝。如需继续，请确认强制删除（git branch -D）。`);
    this.name = 'BranchNotMergedError';
    this.branch = branch;
  }
}

export async function checkoutBranch(repoRoot: string, name: string, create = false): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('分支名称不能为空');
  if (create) {
    await runGit(repoRoot, ['checkout', '-b', trimmed]);
  } else {
    await runGit(repoRoot, ['checkout', trimmed]);
  }
}

export async function deleteBranch(repoRoot: string, name: string, force = false): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.startsWith('-')) {
    throw new Error('分支名称无效');
  }

  try {
    await runGit(repoRoot, ['show-ref', '--verify', '--quiet', '--', `refs/heads/${trimmed}`]);
  } catch {
    throw new Error(`本地分支 ${trimmed} 不存在`);
  }

  let currentBranch = '';
  try {
    const { stdout } = await runGit(repoRoot, ['symbolic-ref', '--short', 'HEAD']);
    currentBranch = stdout.trim();
  } catch {
    // Detached HEAD has no current local branch.
  }
  if (currentBranch === trimmed) {
    throw new Error(`当前正在使用分支 ${trimmed}，无法删除。请先切换到其他分支。`);
  }

  try {
    await runGit(repoRoot, ['branch', force ? '-D' : '-d', '--', trimmed]);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!force && /not fully merged/i.test(message)) {
      throw new BranchNotMergedError(trimmed);
    }
    throw err;
  }
}

export async function listStashes(repoRoot: string): Promise<StashEntry[]> {
  const hasHead = await hasHeadCommit(repoRoot);
  if (!hasHead) return [];
  const { stdout } = await runGit(repoRoot, [
    'stash',
    'list',
    '--format=%gd%x1f%gs%x1f%cI',
  ]);

  const entries: StashEntry[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [ref, msg, date] = line.split('\x1f');
    const idxMatch = ref.match(/stash@\{(\d+)\}/);
    const branchMatch = msg?.match(/^(?:WIP on|On) ([^:]+):\s*(.*)$/);
    entries.push({
      ref,
      index: idxMatch ? Number(idxMatch[1]) : entries.length,
      branch: branchMatch?.[1],
      message: branchMatch?.[2] || msg || '',
      date: date || undefined,
    });
  }
  return entries;
}

export async function pushStash(
  repoRoot: string,
  message?: string,
  includeUntracked = true,
): Promise<string> {
  const args = ['stash', 'push'];
  if (includeUntracked) args.push('-u');
  if (message?.trim()) args.push('-m', message.trim());
  const { stdout } = await runGit(repoRoot, args);
  return stdout.trim() || '已创建 Stash';
}

export async function popStash(repoRoot: string, ref = 'stash@{0}'): Promise<string> {
  const { stdout } = await runGit(repoRoot, ['stash', 'pop', ref]);
  return stdout.trim() || `已应用并移除 ${ref}`;
}

export async function dropStash(repoRoot: string, ref: string): Promise<string> {
  if (!/^stash@\{\d+\}$/.test(ref)) {
    throw new Error(`无效的 stash 引用：${ref}`);
  }
  const { stdout } = await runGit(repoRoot, ['stash', 'drop', ref]);
  return stdout.trim() || `已删除 ${ref}`;
}

/**
 * Parse the `%D` decoration list into typed refs.
 *
 * `%D` yields `HEAD -> main, origin/main, origin/HEAD, tag: v1.0`. The panel
 * shows a chip per kind, so the kind has to survive the trip instead of being
 * re-guessed from the string in the client (where `origin/HEAD` and a branch
 * really called `HEAD` would be indistinguishable).
 */
export function parseCommitRefs(decoration: string): CommitRef[] {
  const refs: CommitRef[] = [];
  for (const raw of decoration.split(',')) {
    const token = raw.trim();
    if (!token) continue;
    if (token.startsWith('tag: ')) {
      refs.push({ name: token.slice('tag: '.length).trim(), kind: 'tag', current: false });
      continue;
    }
    if (token.startsWith('HEAD -> ')) {
      refs.push({ name: token.slice('HEAD -> '.length).trim(), kind: 'branch', current: true });
      continue;
    }
    if (token === 'HEAD') {
      refs.push({ name: 'HEAD', kind: 'head', current: true });
      continue;
    }
    // A remote-tracking ref always carries a `/` after the remote name, and the
    // remote name itself is whatever precedes the first slash — Git's own
    // `%(refname:short)` uses the same form for both `origin/main` and a
    // local branch literally named that, but `%D` only decorates local refs
    // and remotes, and the local one is listed first when both exist.
    refs.push({ name: token, kind: 'remote', current: false });
  }
  return refs;
}

/** A ref name we are willing to hand to `git log`. argv arrays already stop
 *  shell injection; this keeps a typo (`--all`) from becoming a flag. */
function assertSafeRef(ref: string): string {
  const trimmed = ref.trim();
  if (!trimmed || trimmed.startsWith('-') || /[\s~^:?*\[\\]/.test(trimmed)) {
    throw new Error(`无效的引用：${ref}`);
  }
  return trimmed;
}

export async function getLog(
  repoRoot: string,
  limit = 25,
  opts: { ref?: string; skip?: number } = {},
): Promise<CommitLogEntry[]> {
  const hasHead = opts.ref ? true : await hasHeadCommit(repoRoot);
  if (!hasHead) return [];
  const bounded = Math.max(1, Math.min(limit, 400));
  const range = opts.ref ? assertSafeRef(opts.ref) : 'HEAD';
  const { stdout } = await runGit(repoRoot, [
    'log',
    range,
    '--skip=' + Math.max(0, Math.trunc(opts.skip ?? 0)),
    '-n',
    String(bounded),
    '--format=%H%x1f%h%x1f%an%x1f%cI%x1f%s%x1f%b%x1f%P%x1f%D%x1e',
  ]);

  const localBranches = new Set<string>();
  try {
    const { stdout: branchOut } = await runGit(repoRoot, ['for-each-ref', '--format=%(refname:short)', 'refs/heads']);
    for (const name of branchOut.split(/\r?\n/)) {
      if (name.trim()) localBranches.add(name.trim());
    }
  } catch {
    // A repo without refs/heads is still worth listing history for.
  }

  const entries: CommitLogEntry[] = [];
  for (const record of stdout.split('\x1e')) {
    const trimmed = record.trim();
    if (!trimmed) continue;
    const [hash, shortHash, author, date, subject, body = '', parents = '', decoration = ''] =
      trimmed.split('\x1f');
    const sessionMatch = body.match(/Antigravity-Session:\s*([^\s\r\n]+)/i);
    entries.push({
      hash,
      shortHash,
      author,
      date,
      subject,
      body: body.trim(),
      sessionId: sessionMatch?.[1],
      parents: parents.split(/\s+/).filter(Boolean),
      refs: parseCommitRefs(decoration).map((ref) => ({
        ...ref,
        kind:
          ref.kind === 'remote' && localBranches.has(ref.name) ? ('branch' as const) : ref.kind,
      })),
    });
  }
  return entries;
}

export async function listTags(repoRoot: string, limit = 100): Promise<RepoTag[]> {
  try {
    const { stdout } = await runGit(repoRoot, [
      'for-each-ref',
      // `%(*objectname)` peels an annotated tag to the commit it points at;
      // `%(objectname)` on its own would hand back the tag object instead.
      '--format=%(refname:short)%1f%(objectname)%1f%(*objectname)%1f%(contents:subject)',
      '--sort=-creatordate',
      'refs/tags',
    ]);
    const tags: RepoTag[] = [];
    for (const line of stdout.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const [name, objectHash, peeledHash, subject] = line.split('\x1f');
      const hash = peeledHash || objectHash;
      if (!name || !hash) continue;
      tags.push({ name, hash, subject: subject || undefined });
      if (tags.length >= limit) break;
    }
    return tags;
  } catch {
    return [];
  }
}

/**
 * One file's patch inside a commit.
 *
 * Diffed against the same base `getCommitSummary` uses, so a merge shows the
 * change it brought in relative to its first parent and a root commit diffs
 * against the empty tree. A rename is matched by passing both paths: Git's
 * pathspec only matches the side that exists in the compared trees, and the
 * rename header needs both to render as a rename instead of add+delete.
 */
export async function getCommitFileDiff(
  repoRoot: string,
  hash: string,
  opts: { path?: string; origPath?: string; maxBytes?: number } = {},
): Promise<string> {
  const trimmed = hash.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`无效的 commit hash：${hash}`);
  }
  const maxBytes = opts.maxBytes ?? DEFAULT_DIFF_MAX_BYTES;
  const base = (await firstParentOf(repoRoot, trimmed)) ?? EMPTY_TREE;
  const args = ['diff', '-M', '--patch', base, trimmed];
  if (opts.path) {
    const paths = [opts.path];
    if (opts.origPath && opts.origPath !== opts.path) paths.push(opts.origPath);
    args.push('--', ...paths);
  }
  const { stdout } = await runGit(repoRoot, args);
  if (!stdout.trim()) return '(该文件在此提交中没有文本差异)';
  return truncateDiff(stdout, maxBytes);
}

/**
 * Aggregate size of the uncommitted work, for the changes page's stats bar.
 *
 * Two numstat diffs rather than one: `--cached` compares the index against
 * HEAD (what a commit would carry), and a plain diff compares the worktree
 * against the index (what is still loose). Summing them means a file modified
 * on both sides contributes each side once — the same way the list shows it —
 * instead of the `HEAD..worktree` view that silently drops the staged snapshot.
 *
 * Untracked files have no diff to count, so they are read directly (bounded by
 * `UNTRACKED_SCAN_LIMIT` bytes and entry count). A binary entry contributes no
 * line counts; `hasBinary` says the totals are a floor, and `partial` says the
 * same for the untracked scan. Both are shown rather than hidden as "0".
 */
const UNTRACKED_STATS_MAX_FILES = 200;
const UNTRACKED_STATS_MAX_BYTES = 2 * 1024 * 1024;

function countTextLines(absPath: string, byteBudget: number): { lines: number; bytes: number } {
  let fd: number;
  try {
    fd = fs.openSync(absPath, 'r');
  } catch {
    return { lines: 0, bytes: 0 };
  }
  try {
    const buffer = Buffer.alloc(64 * 1024);
    let lines = 0;
    let read = 0;
    let lastByte = -1;
    let binary = false;
    while (read < byteBudget) {
      const bytes = fs.readSync(fd, buffer, 0, Math.min(buffer.length, byteBudget - read), null);
      if (bytes === 0) break;
      for (let i = 0; i < bytes; i += 1) {
        const byte = buffer[i]!;
        // A NUL byte in the sample means the file is binary; counting it as
        // text would produce a meaningless line total.
        if (byte === 0) {
          binary = true;
          break;
        }
        if (byte === 0x0a) lines += 1;
      }
      if (binary) break;
      lastByte = buffer[bytes - 1]!;
      read += bytes;
    }
    if (binary) return { lines: 0, bytes: -1 };
    // A final line without a trailing newline still counts as one line.
    const total = lastByte === -1 || lastByte === 0x0a ? lines : lines + 1;
    return { lines: total, bytes: read };
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Collect the stats bar numbers. Never throws for a reason that would blank the
 * panel: a repo with an unborn HEAD, a missing file and an unreadable one all
 * degrade to smaller counts rather than failing the whole refresh.
 */
export async function getChangeStats(
  repoRoot: string,
  files: readonly GitFileEntry[],
): Promise<ChangeStats> {
  const hasHead = await hasHeadCommit(repoRoot);
  const [stagedOut, worktreeOut] = await Promise.all([
    hasHead
      ? runGit(repoRoot, ['diff', '--cached', '--numstat', '-z']).then((r) => r.stdout)
      : // Unborn HEAD: the index against nothing is exactly "all staged files".
        runGit(repoRoot, ['diff', '--cached', EMPTY_TREE, '--numstat', '-z'])
          .then((r) => r.stdout)
          .catch(() => ''),
    runGit(repoRoot, ['diff', '--numstat', '-z'])
      .then((r) => r.stdout)
      .catch(() => ''),
  ]);

  let additions = 0;
  let deletions = 0;
  let hasBinary = false;
  for (const out of [stagedOut, worktreeOut]) {
    for (const entry of parseNumstatZ(out)) {
      if (entry.additions === null) {
        hasBinary = true;
        continue;
      }
      additions += entry.additions;
      deletions += entry.deletions ?? 0;
    }
  }

  let partial = false;
  let scanned = 0;
  for (const file of files) {
    if (!file.untracked) continue;
    if (scanned >= UNTRACKED_STATS_MAX_FILES) {
      partial = true;
      break;
    }
    scanned += 1;
    let absPath: string;
    try {
      absPath = assertPathInsideRepo(repoRoot, file.path).absPath;
    } catch {
      continue;
    }
    let stat: fs.Stats;
    try {
      stat = fs.statSync(absPath);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    if (stat.size > UNTRACKED_STATS_MAX_BYTES) {
      partial = true;
      continue;
    }
    const counted = countTextLines(absPath, UNTRACKED_STATS_MAX_BYTES);
    if (counted.bytes < 0) {
      hasBinary = true;
      continue;
    }
    additions += counted.lines;
  }

  // Newest mtime among the changed paths. Reading it here costs no extra Git
  // process, and it is what "最近变更" means; `copyFile` preserves neither, so a
  // fallback to the git index mtime would be a lie.
  let lastChangeAt: string | undefined;
  let newest = 0;
  for (const file of files) {
    try {
      const { absPath } = assertPathInsideRepo(repoRoot, file.path);
      const mtime = fs.statSync(absPath).mtimeMs;
      if (mtime > newest) {
        newest = mtime;
        lastChangeAt = new Date(mtime).toISOString();
      }
    } catch {
      // A deleted file has no stat; it keeps whatever the other entries set.
    }
  }

  return { additions, deletions, hasBinary, partial, lastChangeAt };
}

/** The empty tree object, so a root commit can be diffed like any other. */
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

async function firstParentOf(repoRoot: string, hash: string): Promise<string | null> {
  try {
    const { stdout } = await runGit(repoRoot, ['rev-parse', '--verify', '--quiet', `${hash}^1`]);
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/**
 * The file list of a commit with per-file line counts.
 *
 * `git show --numstat` cannot do this: it prints nothing at all for a merge,
 * and `--name-status` and `--numstat` are silently discarded when requested
 * together (so the statuses have to come from a second call). Diffing the
 * commit against an explicit base covers every case with the same flags: the
 * first parent for a merge — which is what the overview shows, not a combined
 * diff against every parent — and the empty tree for a root commit.
 */
export async function getCommitSummary(
  repoRoot: string,
  hash: string,
  limit = 400,
): Promise<CommitSummary> {
  const trimmed = hash.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`无效的 commit hash：${hash}`);
  }
  const base = (await firstParentOf(repoRoot, trimmed)) ?? EMPTY_TREE;
  const diffArgs = ['diff', '-M', '-z'];
  const [{ stdout: numstatOut }, { stdout: statusOut }] = await Promise.all([
    runGit(repoRoot, [...diffArgs, '--numstat', base, trimmed]),
    runGit(repoRoot, [...diffArgs, '--name-status', base, trimmed]),
  ]);

  const statuses = parseNameStatusZ(statusOut);
  const files: CommitFileEntry[] = [];
  let additions = 0;
  let deletions = 0;
  let hasBinary = false;
  let truncated = false;

  for (const entry of parseNumstatZ(numstatOut)) {
    if (files.length >= limit) {
      truncated = true;
      break;
    }
    const status = statuses.get(entry.path) ?? statuses.get(entry.origPath ?? entry.path) ?? 'M';
    if (entry.additions === null) hasBinary = true;
    else {
      additions += entry.additions;
      deletions += entry.deletions ?? 0;
    }
    files.push({
      path: entry.path,
      origPath: entry.origPath,
      status,
      additions: entry.additions,
      deletions: entry.deletions,
    });
  }

  return { hash: trimmed, files, additions, deletions, hasBinary, truncated };
}

interface NumstatEntry {
  path: string;
  origPath?: string;
  additions: number | null;
  deletions: number | null;
}

/** `-z` numstat: `add\tdel\tpath\0`, with a rename adding `\0old\0new\0`. */
export function parseNumstatZ(stdout: string): NumstatEntry[] {
  const tokens = stdout.split('\0');
  const entries: NumstatEntry[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;
    const firstTab = token.indexOf('\t');
    const secondTab = token.indexOf('\t', firstTab + 1);
    if (firstTab === -1 || secondTab === -1) continue;
    const addRaw = token.slice(0, firstTab);
    const delRaw = token.slice(firstTab + 1, secondTab);
    const pathPart = token.slice(secondTab + 1);
    const additions = addRaw === '-' ? null : Number(addRaw);
    const deletions = delRaw === '-' ? null : Number(delRaw);
    if (pathPart) {
      entries.push({ path: pathPart, additions, deletions });
    } else {
      // A rename: the next two NUL-separated tokens are the old and new path.
      const origPath = tokens[i + 1] ?? '';
      const newPath = tokens[i + 2] ?? '';
      i += 2;
      if (newPath) entries.push({ path: newPath, origPath: origPath || undefined, additions, deletions });
    }
  }
  return entries;
}

/** `-z` name-status: `M\0path\0` or `R100\0old\0new\0`. */
export function parseNameStatusZ(stdout: string): Map<string, string> {
  const tokens = stdout.split('\0');
  const statuses = new Map<string, string>();
  for (let i = 0; i < tokens.length; i += 1) {
    const code = tokens[i];
    if (!code) continue;
    if (code.startsWith('R') || code.startsWith('C')) {
      const origPath = tokens[i + 1] ?? '';
      const newPath = tokens[i + 2] ?? '';
      i += 2;
      if (newPath) statuses.set(newPath, code[0]);
      if (origPath) statuses.set(origPath, code[0]);
      continue;
    }
    const path = tokens[i + 1] ?? '';
    i += 1;
    if (path) statuses.set(path, code[0]);
  }
  return statuses;
}


export async function getCommitDetail(
  repoRoot: string,
  hash: string,
  maxBytes = DEFAULT_DIFF_MAX_BYTES,
): Promise<string> {
  if (!/^[0-9a-fA-F]{4,40}$/.test(hash.trim())) {
    throw new Error(`无效的 commit hash：${hash}`);
  }
  const { stdout } = await runGit(repoRoot, ['show', '--stat', '--patch', hash.trim()]);
  return truncateDiff(stdout, maxBytes);
}

export async function fetchRemote(repoRoot: string): Promise<string> {
  const { stdout, stderr } = await runGit(repoRoot, ['fetch', '--all', '--prune'], {
    timeoutMs: GIT_NETWORK_TIMEOUT_MS,
  });
  return (stdout || stderr || 'Fetch 完成').trim();
}

/** `MERGE_HEAD` exists exactly while a merge is in progress. */
async function mergeInProgress(repoRoot: string): Promise<boolean> {
  try {
    const { stdout } = await runGit(repoRoot, ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD']);
    return Boolean(stdout.trim());
  } catch {
    return false;
  }
}

/**
 * Pull, leaving no half-finished merge behind.
 *
 * Plain `git pull` on diverged history merges, and a conflict leaves the
 * worktree in `UU` with `MERGE_HEAD` written. The panel has no conflict
 * resolver and its only recovery would be a terminal, so a conflicted pull is
 * aborted and reported as a failure: the user gets an unchanged worktree and a
 * message that says why, instead of a repository parked mid-merge.
 */
export async function pullRemote(repoRoot: string): Promise<string> {
  // Remember whether we started the merge, so a repository that was already
  // mid-merge is never aborted on someone else's behalf.
  const wasMerging = await mergeInProgress(repoRoot);
  try {
    const { stdout, stderr } = await runGit(repoRoot, ['pull'], {
      timeoutMs: GIT_NETWORK_TIMEOUT_MS,
    });
    return (stdout || stderr || 'Pull 完成').trim();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (wasMerging || !(await mergeInProgress(repoRoot))) throw err;

    try {
      await runGit(repoRoot, ['merge', '--abort']);
    } catch (abortErr) {
      const detail = abortErr instanceof Error ? abortErr.message : String(abortErr);
      throw new Error(
        `${message}\n\n拉取产生冲突，且自动取消合并失败（${detail}）。仓库仍处于合并中，请手动执行 git merge --abort。`,
      );
    }
    throw new Error(
      `${message}\n\n拉取产生冲突，已自动取消这次合并，工作区未改动。` +
        `请先手动处理本地改动，或改用 fetch + 手动合并。`,
    );
  }
}

/**
 * The remote a branch pushes to: its configured upstream's remote when one
 * exists, else `origin`, else the first configured remote.
 *
 * The panel used to hardcode `origin`, so a repository whose remote is named
 * anything else failed at the last step of a first push.
 */
export async function resolvePushRemote(repoRoot: string, branch: string): Promise<string | null> {
  try {
    const { stdout } = await runGit(repoRoot, [
      'for-each-ref',
      '--format=%(upstream:remotename)',
      `refs/heads/${branch}`,
    ]);
    const configured = stdout.trim();
    if (configured) return configured;
  } catch {
    // Fall through to the remote list.
  }

  try {
    const { stdout } = await runGit(repoRoot, ['remote']);
    const remotes = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (remotes.includes('origin')) return 'origin';
    return remotes[0] ?? null;
  } catch {
    return null;
  }
}

export async function pushRemote(repoRoot: string, setUpstream = false): Promise<string> {
  const status = await getRepoStatus(repoRoot);
  const args = ['push'];
  if (setUpstream) {
    const remote = await resolvePushRemote(repoRoot, status.branch);
    if (!remote) {
      throw new Error('当前仓库没有配置任何远端，无法推送。请先执行 git remote add。');
    }
    args.push('-u', remote, status.branch);
  }
  const { stdout, stderr } = await runGit(repoRoot, args, { timeoutMs: GIT_NETWORK_TIMEOUT_MS });
  return (stdout || stderr || 'Push 完成').trim();
}

/* ---------------------------------------------------------------------------
   History-rewriting actions: revert, reset, tag.

   These are the only operations in the panel that move HEAD or write refs on
   purpose, so each one states its own safety contract below instead of sharing
   a generic "run this" helper.
   ------------------------------------------------------------------------- */

/** Validate a hash we are about to hand to git. argv arrays stop shell
 *  injection; this stops a typo from becoming a revision expression
 *  (`HEAD~5`, `--all`, `a..b`). */
function assertCommitHash(hash: string): string {
  const trimmed = hash.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`无效的 commit hash：${hash}`);
  }
  return trimmed;
}

/** Refuse to rewrite history while the repository is parked mid-operation. */
export async function assertNoOperationInProgress(repoRoot: string): Promise<void> {
  const markers: Array<[string, string]> = [
    ['MERGE_HEAD', '合并'],
    ['REVERT_HEAD', '还原（revert）'],
    ['CHERRY_PICK_HEAD', '拣选（cherry-pick）'],
  ];
  for (const [marker, label] of markers) {
    try {
      const { stdout } = await runGit(repoRoot, ['rev-parse', '--verify', '--quiet', marker]);
      if (stdout.trim()) {
        throw new Error(
          `仓库正处于${label}过程中，请先在终端完成或中止它（git ${marker === 'MERGE_HEAD' ? 'merge' : marker === 'REVERT_HEAD' ? 'revert' : 'cherry-pick'} --abort）。`,
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('仓库正处于')) throw err;
      // `rev-parse --quiet` exits non-zero when the marker is absent: expected.
    }
  }
}

export interface RevertResult {
  hash: string;
  shortHash: string;
  subject: string;
  /** Paths the revert committed, as `--no-renames` reports them (a rename
   *  shows both sides, which is what the commit needs to keep it one commit). */
  revertedFiles: string[];
}

/**
 * Revert one commit with `git revert --no-commit`, then commit exactly the
 * paths the revert touched.
 *
 * Why not plain `git revert`: with any unrelated file staged, plain revert
 * aborts ("local changes would be overwritten"), and if it did not, it would
 * fold the unrelated staged file into the revert commit. `--no-commit` plus an
 * explicit `--only <paths>` commit keeps the revert to its own files and leaves
 * everything else in the index untouched, which is the same guarantee
 * `commitFiles` gives for a session commit.
 *
 * A conflict is aborted immediately: the panel has no conflict resolver and the
 * only recovery would be a terminal, so the honest outcome is an unchanged
 * worktree plus a message saying which file collided.
 */
export async function revertCommit(
  repoRoot: string,
  hash: string,
  opts: { message?: string } = {},
): Promise<RevertResult> {
  const target = assertCommitHash(hash);
  await assertNoOperationInProgress(repoRoot);

  if (!(await hasHeadCommit(repoRoot))) {
    throw new Error('当前分支还没有任何提交，没有可还原的内容。');
  }

  // A merge needs an explicit mainline, and guessing one would produce a revert
  // of "whatever side the panel felt like". Refuse and explain instead.
  let parents: string[] = [];
  try {
    const { stdout } = await runGit(repoRoot, ['rev-list', '--parents', '-n', '1', target]);
    parents = stdout.trim().split(/\s+/).slice(1).filter(Boolean);
  } catch {
    throw new Error(`提交 ${target} 不在当前仓库中。`);
  }
  // A root commit has no parent. Git reverts it as "undo everything it added",
  // which is legal; it is left to git rather than blocked, because that IS what
  // reverting the first commit means.
  if (parents.length > 1) {
    throw new Error(
      '这是合并提交（merge commit），还原它需要指定主线分支，面板暂不支持。请在终端执行 git revert -m 1 <hash>。',
    );
  }

  // The paths come from the target commit, NOT from the index after reverting:
  // `git diff --cached` would also list files the user happened to have staged
  // before pressing the button, and committing those would silently fold
  // unrelated work into the revert. `--no-renames` lists both sides of a
  // rename, which is what `--only` needs to keep it a rename.
  const targetPaths = await pathsChangedByCommit(repoRoot, target);
  if (targetPaths.length === 0) {
    throw new Error(`提交 ${target.slice(0, 7)} 没有可还原的文件改动（例如空提交）。`);
  }

  try {
    await runGit(repoRoot, ['revert', '--no-commit', target]);
  } catch (err) {
    // Read the conflict set BEFORE aborting: `revert --abort` restores the tree
    // and with it clears these entries, so afterwards there is nothing left to
    // name in the message.
    const conflicted = (await getRepoStatus(repoRoot).catch(() => null))?.files
      .filter((f) => f.conflicted)
      .map((f) => f.path) ?? [];
    await abortRevertQuietly(repoRoot);
    const detail = err instanceof Error ? err.message : String(err);
    if (conflicted.length > 0 || /conflict|冲突/i.test(detail)) {
      throw new Error(
        conflicted.length > 0
          ? `还原 ${target.slice(0, 7)} 时发生冲突（${conflicted.join('、')}），已自动取消，工作区未改动。`
          : `还原 ${target.slice(0, 7)} 时发生冲突，已自动取消，工作区未改动。`,
      );
    }
    if (/overwritten|local changes|would be/i.test(detail)) {
      throw new Error(
        `还原 ${target.slice(0, 7)} 的目标文件里有未提交的修改，已取消，工作区未改动。请先提交或收起这些改动。`,
      );
    }
    throw new Error(`还原 ${target.slice(0, 7)} 失败：${detail}`);
  }

  // Only the paths the revert actually staged count as changed. If none of the
  // target's paths differ from HEAD, this revert would be a no-op (the change
  // was already reverted), and committing an empty revert is not what the user
  // asked for.
  const { stdout: changedOut } = await runGit(repoRoot, [
    'diff',
    '--cached',
    '--name-only',
    '--no-renames',
    '--',
    ...targetPaths,
  ]);
  const changed = changedOut
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (changed.length === 0) {
    await abortRevertQuietly(repoRoot);
    throw new Error(`提交 ${target.slice(0, 7)} 已经被还原过了，没有新的改动可以提交。`);
  }

  const subject = opts.message?.trim() || (await defaultRevertMessage(repoRoot, target));
  try {
    await runGit(repoRoot, ['commit', '--only', '-F', '-', '--', ...changed], {
      input: `${subject}\n`,
    });
  } catch (err) {
    // Drop the index changes the revert staged, so a failed commit does not
    // leave a half-applied revert in the user's index.
    await runGit(repoRoot, ['reset', '--quiet', '--', ...changed]).catch(() => undefined);
    await abortRevertQuietly(repoRoot);
    throw err;
  }

  const { stdout: headHash } = await runGit(repoRoot, ['rev-parse', 'HEAD']);
  const { stdout: shortHash } = await runGit(repoRoot, ['rev-parse', '--short', 'HEAD']);
  return {
    hash: headHash.trim(),
    shortHash: shortHash.trim(),
    subject: subject.split(/\r?\n/)[0] ?? '',
    revertedFiles: changed,
  };
}

/** `git revert` writes this into MERGE_MSG; read it rather than re-deriving the
 *  convention (it flips to `Reapply "…"` when the target itself is a revert). */
async function defaultRevertMessage(repoRoot: string, target: string): Promise<string> {
  try {
    const { stdout } = await runGit(repoRoot, ['rev-parse', '--git-path', 'MERGE_MSG']);
    const relPath = stdout.trim();
    if (relPath) {
      const absPath = path.isAbsolute(relPath) ? relPath : path.join(repoRoot, relPath);
      if (fs.existsSync(absPath)) {
        const text = fs.readFileSync(absPath, 'utf8').trim();
        if (text) return text;
      }
    }
  } catch {
    // Fall through to the conventional message.
  }
  const { stdout } = await runGit(repoRoot, ['log', '-1', '--format=%s', target]);
  const subject = stdout.trim() || target.slice(0, 7);
  return `Revert "${subject}"\n\nThis reverts commit ${target}.`;
}

async function abortRevertQuietly(repoRoot: string): Promise<void> {
  try {
    await runGit(repoRoot, ['revert', '--abort']);
  } catch {
    // Nothing in progress, or it was already aborted by git itself.
  }
}

export interface ResetResult {
  hash: string;
  shortHash: string;
  /** Files whose uncommitted changes `--hard` discarded (empty for soft/mixed). */
  lostFiles: string[];
  /** Visible untracked files protected by the preflight. */
  keptUntracked: string[];
}

function samePaths(expected: string[], actual: string[]) {
  const set = new Set(expected);
  return set.size === actual.length && actual.every(file => set.has(file));
}

/** Recheck the live index and untracked paths immediately before a hard reset. */
export async function resetToCommit(
  repoRoot: string,
  hash: string,
  mode: ResetMode = 'mixed',
  expectedLoss?: string[],
): Promise<ResetResult> {
  const target = assertCommitHash(hash);
  await assertNoOperationInProgress(repoRoot);
  if (!(await hasHeadCommit(repoRoot))) {
    throw new Error('当前分支还没有任何提交，没有可重置的目标。');
  }
  // The target must exist in this repository before we move anything.
  await runGit(repoRoot, ['rev-parse', '--verify', `${target}^{commit}`]);

  const { files: lostFiles, untracked: keptUntracked, collisions } =
    mode === 'hard' ? await previewResetLoss(repoRoot, target) : { files: [], untracked: [], collisions: [] };
  if (collisions.length) {
    throw new Error('硬重置会覆盖未跟踪或被忽略的文件，请先移走或备份：' + collisions.join('、'));
  }
  if (mode === 'hard' && expectedLoss && !samePaths(expectedLoss, lostFiles)) {
    throw new Error('待丢弃文件已变化，请重新打开重置预览');
  }

  await runGit(repoRoot, ['reset', `--${mode}`, target]);

  const { stdout: newHash } = await runGit(repoRoot, ['rev-parse', 'HEAD']);
  const { stdout: shortHash } = await runGit(repoRoot, ['rev-parse', '--short', 'HEAD']);
  return {
    hash: newHash.trim(),
    shortHash: shortHash.trim(),
    lostFiles: mode === 'hard' ? lostFiles : [],
    keptUntracked,
  };
}

export interface CreateTagResult {
  name: string;
  hash: string;
  shortHash: string;
}

/**
 * Create a tag at a commit.
 *
 * Annotated when a message is given (`git tag -a -m`), lightweight otherwise —
 * that is the distinction git itself draws, and forcing one of them would lose
 * information the user just typed. An existing tag is refused rather than
 * moved: silently retagging would rewrite what an earlier release pointed at,
 * which is the one thing a release tag must never do.
 */
export async function createTag(
  repoRoot: string,
  name: string,
  hash: string,
  opts: { message?: string } = {},
): Promise<CreateTagResult> {
  const tagName = name.trim();
  const target = assertCommitHash(hash);
  if (!tagName) throw new Error('标签名不能为空');

  try {
    await runGit(repoRoot, ['check-ref-format', `refs/tags/${tagName}`]);
  } catch {
    throw new Error(`不是合法的标签名：${tagName}`);
  }
  // `check-ref-format` accepts a leading dash in some positions but git's own
  // argument parser would read `-bad` as a flag; refuse it up front.
  if (tagName.startsWith('-')) {
    throw new Error(`标签名不能以 - 开头：${tagName}`);
  }

  try {
    const { stdout } = await runGit(repoRoot, ['tag', '-l', tagName]);
    if (stdout.trim()) {
      throw new Error(`标签 ${tagName} 已经存在，不会覆盖（已存在的发布标记不应被移动）。`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('标签')) throw err;
    throw err;
  }

  await runGit(repoRoot, ['rev-parse', '--verify', `${target}^{commit}`]);

  const args = ['tag'];
  const message = opts.message?.trim();
  if (message) args.push('-a', '-m', message);
  args.push(tagName, target);
  await runGit(repoRoot, args);

  const { stdout: shortHash } = await runGit(repoRoot, ['rev-parse', '--short', target]);
  return { name: tagName, hash: target, shortHash: shortHash.trim() };
}

/** Files a commit touches, both sides of a rename, rooted at its first parent. */
async function pathsChangedByCommit(repoRoot: string, hash: string): Promise<string[]> {
  const base = (await firstParentOf(repoRoot, hash)) ?? EMPTY_TREE;
  const { stdout } = await runGit(repoRoot, [
    'diff',
    '--name-only',
    '--no-renames',
    base,
    hash,
  ]);
  return stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Which uncommitted work a `--hard` reset to `hash` would destroy. */
export async function previewResetLoss(
  repoRoot: string,
  hash: string,
): Promise<{ files: string[]; untracked: string[]; collisions: string[] }> {
  const target = assertCommitHash(hash);
  // Include ignored paths. Git can replace both a directory with a file and
  // a file with a directory, so equality alone is insufficient.
  const [status, tree, others, ignoreCase] = await Promise.all([
    getRepoStatus(repoRoot),
    runGit(repoRoot, ['ls-tree', '-rz', '--name-only', target + '^{commit}']),
    runGit(repoRoot, ['ls-files', '--others', '-z']),
    runGit(repoRoot, ['config', '--bool', 'core.ignorecase']).then(r => r.stdout.trim() === 'true', () => false),
  ]);
  const key = (name: string) => ignoreCase ? name.normalize('NFC').toLowerCase() : name;
  const targets = new Set<string>();
  const dirs = new Set<string>();
  for (const name of tree.stdout.split('\0')) {
    if (!name) continue;
    const path = key(name);
    targets.add(path);
    for (let i = path.indexOf('/'); i >= 0; i = path.indexOf('/', i + 1)) dirs.add(path.slice(0, i));
  }
  const collisions = others.stdout.split('\0').filter(name => {
    if (!name) return false;
    const path = key(name.replace(/\/$/, ''));
    if (targets.has(path) || dirs.has(path)) return true;
    for (let i = path.indexOf('/'); i >= 0; i = path.indexOf('/', i + 1)) {
      if (targets.has(path.slice(0, i))) return true;
    }
    return false;
  });
  return {
    files: status.files.filter(f => !f.untracked).map(f => f.path),
    untracked: status.files.filter(f => f.untracked).map(f => f.path),
    collisions,
  };
}
