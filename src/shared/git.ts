import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type {
  BranchInfo,
  CommitLogEntry,
  GitFileEntry,
  GitRepoSummary,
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

/**
 * Ensure a relative or absolute path resolves strictly inside repoRoot (excluding .git internals).
 */
export function assertPathInsideRepo(repoRoot: string, targetPath: string): { absPath: string; relPath: string } {
  const realRoot = fs.realpathSync(repoRoot);
  const candidate = path.isAbsolute(targetPath)
    ? path.resolve(targetPath)
    : path.resolve(realRoot, targetPath);

  const normalizedRel = path.relative(realRoot, candidate);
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
  opts: { staged?: boolean; maxBytes?: number } = {},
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
): Promise<string> {
  const chunks: string[] = [];
  let usedBytes = 0;

  for (const file of files) {
    if (usedBytes >= maxBytes) {
      chunks.push(`\n... [剩余文件 diff 已省略，共 ${files.length} 个文件] ...`);
      break;
    }
    const perFileLimit = Math.max(2048, Math.min(8192, maxBytes - usedBytes));
    const diff = await getFileDiff(repoRoot, file, { maxBytes: perFileLimit });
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

function appendSessionTrailer(message: string, sessionTrailer?: string): string {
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
  },
): Promise<CommitResult> {
  const rawMessage = opts.message?.trim();
  if (!rawMessage) {
    throw new Error('Commit message 不能为空');
  }
  const finalMessage = appendSessionTrailer(rawMessage, opts.sessionTrailer);

  const requestedFiles = opts.files && opts.files.length > 0 ? validateFileList(repoRoot, opts.files) : [];

  if (requestedFiles.length > 0) {
    const status = await getRepoStatus(repoRoot);
    const entryMap = new Map(status.files.map((f) => [f.path, f]));
    const targetSet = new Set(requestedFiles);

    const activeTargets = requestedFiles.filter((f) => entryMap.has(f));
    if (activeTargets.length === 0) {
      throw new Error('指定的文件当前没有未提交改动');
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

export async function checkoutBranch(repoRoot: string, name: string, create = false): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('分支名称不能为空');
  if (create) {
    await runGit(repoRoot, ['checkout', '-b', trimmed]);
  } else {
    await runGit(repoRoot, ['checkout', trimmed]);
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

export async function getLog(repoRoot: string, limit = 25): Promise<CommitLogEntry[]> {
  const hasHead = await hasHeadCommit(repoRoot);
  if (!hasHead) return [];
  const bounded = Math.max(1, Math.min(limit, 100));
  const { stdout } = await runGit(repoRoot, [
    'log',
    `-n`,
    String(bounded),
    '--format=%H%x1f%h%x1f%an%x1f%cI%x1f%s%x1f%b%x1e',
  ]);

  const entries: CommitLogEntry[] = [];
  for (const record of stdout.split('\x1e')) {
    const trimmed = record.trim();
    if (!trimmed) continue;
    const [hash, shortHash, author, date, subject, body = ''] = trimmed.split('\x1f');
    const sessionMatch = body.match(/Antigravity-Session:\s*([^\s\r\n]+)/i);
    entries.push({
      hash,
      shortHash,
      author,
      date,
      subject,
      body: body.trim(),
      sessionId: sessionMatch?.[1],
    });
  }
  return entries;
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
