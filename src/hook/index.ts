import fs from 'node:fs';
import path from 'node:path';
import { resolveRootConversationId } from '../server/workspace.js';
import {
  assertPathInsideRepo,
  findRepoRoot,
  getRepoStatus,
  runGit,
} from '../shared/git.js';
import { observeLines } from '../shared/line-history.js';
import { PluginStore, type RepoSnapshot, type SnapshotFileInfo } from '../shared/store.js';
import type { GitFileEntry } from '../shared/types.js';

export interface HookToolCall {
  id?: string;
  name?: string;
  args?: Record<string, unknown>;
}

export interface HookPayload {
  hookEventName?: string;
  conversationId?: string;
  projectId?: string;
  cwd?: string;
  workspacePaths?: string[];
  transcriptPath?: string;
  artifactDirectoryPath?: string;
  modelName?: string;
  lastUserInput?: string;
  invocationNum?: number;
  toolCall?: HookToolCall;
  error?: string;
}

const EXPLICIT_FILE_TOOLS = new Set([
  'edit_file',
  'write_file',
  'write_to_file',
  'delete_file',
  'remove_file',
  'rename_file',
  'move_file',
  'replace_file_content',
  'multi_replace_file_content',
]);

const EXPLICIT_PATH_KEYS = [
  'Path',
  'path',
  'TargetFile',
  'targetFile',
  'filePath',
  'SourcePath',
  'sourcePath',
  'DestPath',
  'destPath',
  'OldPath',
  'oldPath',
  'NewPath',
  'newPath',
  'from',
  'to',
];

const LINE_HISTORY_MAX_FILE_BYTES = 1024 * 1024;
const LINE_HISTORY_TOTAL_BUDGET_BYTES = 4 * 1024 * 1024;
const LINE_HISTORY_DEADLINE_MS = 2500;

function statFileEntry(repoRoot: string, entry: GitFileEntry): SnapshotFileInfo {
  const absPath = path.join(repoRoot, entry.path);
  let mtimeMs = -1;
  let size = -1;
  try {
    const st = fs.lstatSync(absPath);
    mtimeMs = st.mtimeMs;
    size = st.size;
  } catch {
    // Deleted or unreadable entry keeps sentinel -1.
  }
  return {
    status: entry.statusCode,
    mtimeMs,
    size,
  };
}

function isSameHead(prev: RepoSnapshot, head: string): boolean {
  return prev.head !== undefined && prev.head === head;
}

function stripStaleLines(info: SnapshotFileInfo): SnapshotFileInfo {
  return {
    status: info.status,
    mtimeMs: info.mtimeMs,
    size: info.size,
  };
}

function entryChangedFromPrev(prevInfo: SnapshotFileInfo | undefined, currInfo: SnapshotFileInfo): boolean {
  return (
    !prevInfo ||
    prevInfo.status !== currInfo.status ||
    prevInfo.mtimeMs !== currInfo.mtimeMs ||
    prevInfo.size !== currInfo.size
  );
}

async function readHeadHash(repoRoot: string, isInitialCommit: boolean): Promise<string> {
  return isInitialCommit ? '' : (await runGit(repoRoot, ['rev-parse', 'HEAD'])).stdout.trim();
}

/**
 * Full-repo baseline snapshot (`SessionStart` / `PreInvocation(0)`):
 * records current dirty files with anonymous owner `''` while preserving
 * existing line history for unchanged files on the same HEAD.
 */
async function captureBaselineSnapshot(
  repoRoot: string,
  prev: RepoSnapshot,
  summary: { isInitialCommit: boolean; files: GitFileEntry[] },
): Promise<RepoSnapshot> {
  const head = await readHeadHash(repoRoot, summary.isInitialCommit);
  const sameHead = isSameHead(prev, head);
  const files: Record<string, SnapshotFileInfo> = Object.create(null);
  let budget = LINE_HISTORY_TOTAL_BUDGET_BYTES;
  const deadline = Date.now() + LINE_HISTORY_DEADLINE_MS;

  for (const entry of summary.files) {
    const info = statFileEntry(repoRoot, entry);
    files[entry.path] = info;
    const old = prev.files[entry.path];
    if (sameHead && old?.lines && old.mtimeMs === info.mtimeMs && old.size === info.size) {
      info.lines = old.lines;
    } else if (
      info.size >= 0 &&
      info.size <= LINE_HISTORY_MAX_FILE_BYTES &&
      info.size <= budget &&
      Date.now() < deadline
    ) {
      try {
        info.lines = await observeLines(
          repoRoot,
          entry.path,
          entry.untracked,
          sameHead ? old?.lines : undefined,
          '',
          !old && sameHead,
        );
        budget -= info.size;
      } catch {
        // Unsupported/binary files retain file-level tracking only; do not burn budget.
      }
    }
  }

  return {
    head,
    updatedAt: new Date().toISOString(),
    files,
  };
}

/**
 * Targeted snapshot update for explicit file tools (`edit_file`, `write_file`, etc.).
 * Leaves non-target dirty files untouched in `prev.files` so sibling parallel tool
 * calls in the same turn are neither poisoned with anonymous owner `''` nor
 * swallowed before a concurrent `run_command` hook can diff them.
 */
async function updateSnapshotTargets(
  repoRoot: string,
  prev: RepoSnapshot,
  summary: { isInitialCommit: boolean; files: GitFileEntry[] },
  owner: string,
  targets: Set<string>,
): Promise<RepoSnapshot> {
  const head = await readHeadHash(repoRoot, summary.isInitialCommit);
  const sameHead = isSameHead(prev, head);
  const summaryByPath = new Map(summary.files.map((e) => [e.path, e]));
  const files: Record<string, SnapshotFileInfo> = Object.create(null);

  for (const [relPath, oldInfo] of Object.entries(prev.files)) {
    if (targets.has(relPath) || !summaryByPath.has(relPath)) continue;
    files[relPath] = sameHead ? oldInfo : stripStaleLines(oldInfo);
  }

  let budget = LINE_HISTORY_TOTAL_BUDGET_BYTES;
  const deadline = Date.now() + LINE_HISTORY_DEADLINE_MS;

  for (const relPath of targets) {
    const entry = summaryByPath.get(relPath);
    if (!entry) continue;
    const info = statFileEntry(repoRoot, entry);
    files[entry.path] = info;
    const old = prev.files[entry.path];
    if (
      info.size >= 0 &&
      info.size <= LINE_HISTORY_MAX_FILE_BYTES &&
      info.size <= budget &&
      Date.now() < deadline
    ) {
      try {
        info.lines = await observeLines(
          repoRoot,
          entry.path,
          entry.untracked,
          sameHead ? old?.lines : undefined,
          owner,
          !old && sameHead,
        );
        budget -= info.size;
      } catch {
        // Unsupported/binary files retain file-level tracking only; do not burn budget.
      }
    }
  }

  return {
    head,
    updatedAt: new Date().toISOString(),
    files,
  };
}

/**
 * Diff-based snapshot capture for commands / MCP tools that may modify arbitrary files.
 * Computes the changed file list immediately via fast `lstatSync`, invokes `onChanged`
 * (to persist `sessions.json` before any slow line-history work), and then observes
 * line history only for the files that actually changed.
 */
async function captureDiffSnapshot(
  repoRoot: string,
  prev: RepoSnapshot,
  summary: { isInitialCommit: boolean; files: GitFileEntry[] },
  owner: string,
  onChanged: (changedFiles: string[]) => void,
): Promise<RepoSnapshot> {
  const head = await readHeadHash(repoRoot, summary.isInitialCommit);
  const sameHead = isSameHead(prev, head);
  const files: Record<string, SnapshotFileInfo> = Object.create(null);
  const changedEntries: GitFileEntry[] = [];

  for (const entry of summary.files) {
    const info = statFileEntry(repoRoot, entry);
    files[entry.path] = info;
    const old = prev.files[entry.path];
    if (entryChangedFromPrev(old, info)) {
      changedEntries.push(entry);
    } else if (sameHead && old?.lines) {
      info.lines = old.lines;
    }
  }

  const changedPaths = changedEntries.map((e) => e.path);
  if (changedPaths.length > 0) {
    onChanged(changedPaths);
  }

  let budget = LINE_HISTORY_TOTAL_BUDGET_BYTES;
  const deadline = Date.now() + LINE_HISTORY_DEADLINE_MS;

  for (const entry of changedEntries) {
    const info = files[entry.path];
    const old = prev.files[entry.path];
    if (
      info.size >= 0 &&
      info.size <= LINE_HISTORY_MAX_FILE_BYTES &&
      info.size <= budget &&
      Date.now() < deadline
    ) {
      try {
        info.lines = await observeLines(
          repoRoot,
          entry.path,
          entry.untracked,
          sameHead ? old?.lines : undefined,
          owner,
          !old && sameHead,
        );
        budget -= info.size;
      } catch {
        // Unsupported/binary files retain file-level tracking only; do not burn budget.
      }
    }
  }

  return {
    head,
    updatedAt: new Date().toISOString(),
    files,
  };
}

function extractExplicitFilePaths(
  toolName: string,
  args: Record<string, unknown> | undefined,
  baseCwd: string,
): string[] {
  if (!args || typeof args !== 'object') return [];

  const collected: string[] = [];
  const toolCwd = typeof args.cwd === 'string' && args.cwd.trim() ? args.cwd.trim() : baseCwd;

  if (EXPLICIT_FILE_TOOLS.has(toolName)) {
    for (const key of EXPLICIT_PATH_KEYS) {
      const val = args[key];
      if (typeof val === 'string' && val.trim()) {
        collected.push(path.isAbsolute(val) ? val : path.resolve(toolCwd, val));
      }
    }
  }

  if (toolName.includes('apply_edits')) {
    let edits: unknown = args.edits;
    if (typeof edits === 'string') {
      try {
        edits = JSON.parse(edits);
      } catch {
        edits = [];
      }
    }
    if (Array.isArray(edits)) {
      for (const item of edits) {
        if (item && typeof item === 'object' && typeof (item as { path?: unknown }).path === 'string') {
          const p = (item as { path: string }).path.trim();
          if (p) {
            collected.push(path.isAbsolute(p) ? p : path.resolve(toolCwd, p));
          }
        }
      }
    }
  }

  return collected;
}

function isSnapshotDiffTool(toolName: string, args: Record<string, unknown> | undefined): boolean {
  if (!toolName) return false;
  if (toolName.startsWith('mcp_agy-git_')) return false;
  if (toolName === 'call_mcp_tool') {
    const serverName = typeof args?.ServerName === 'string' ? args.ServerName.trim() : '';
    if (serverName === 'agy-git_git') return false;
    return true;
  }
  return (
    toolName === 'run_command' ||
    toolName === 'manage_task' ||
    toolName === 'apply_patch' ||
    toolName.includes('run_checks') ||
    toolName.startsWith('mcp_')
  );
}

function inferAppDataDir(payload: HookPayload, conversationId: string): string | undefined {
  const artifactDir = payload.artifactDirectoryPath?.trim();
  if (artifactDir && path.isAbsolute(artifactDir)) {
    const parent = path.dirname(artifactDir);
    if (path.basename(artifactDir) === conversationId && path.basename(parent) === 'brain') {
      return path.dirname(parent);
    }
  }
  const transcriptPath = payload.transcriptPath?.trim();
  if (transcriptPath && path.isAbsolute(transcriptPath)) {
    const marker = `${path.sep}brain${path.sep}${conversationId}${path.sep}`;
    const idx = transcriptPath.indexOf(marker);
    if (idx > 0) {
      return transcriptPath.slice(0, idx);
    }
  }
  const envDir = process.env.ANTIGRAVITY_APP_DATA_DIR?.trim();
  return envDir && path.isAbsolute(envDir) ? envDir : undefined;
}

export async function handleHookPayload(
  payload: HookPayload,
  explicitDataDir?: string,
): Promise<Record<string, never>> {
  const store = new PluginStore(explicitDataDir);
  const eventName = payload.hookEventName ?? '';
  const rawConversationId = payload.conversationId?.trim();
  const conversationId = rawConversationId
    ? await resolveRootConversationId(rawConversationId, inferAppDataDir(payload, rawConversationId))
    : undefined;
  const isSubagent = Boolean(rawConversationId && conversationId && conversationId !== rawConversationId);

  // The hook process may start in the plugin checkout. Only use paths supplied
  // by the host, which can legitimately include this checkout during development.
  const cwd = payload.cwd?.trim();
  const workspaces = (payload.workspacePaths ?? []).filter((p) => typeof p === 'string' && path.isAbsolute(p));
  const candidateDir = cwd && path.isAbsolute(cwd) &&
    (!workspaces.length || workspaces.some((root) => cwd === root || cwd.startsWith(root + path.sep)))
    ? cwd
    : workspaces[0];
  if (!candidateDir) {
    if (conversationId) store.updateRuntime({ activeConversationId: conversationId });
    return {};
  }

  const repoRoot = await findRepoRoot(candidateDir);
  store.updateRuntime({
    activeRepoRoot: repoRoot,
    activeWorkspacePath: candidateDir,
    activeConversationId: conversationId,
    activeRepoConvId: conversationId,
    // The process environment may identify a sidecar shared by all projects.
    projectId: payload.projectId?.trim(),
    conversationIdForRepo: conversationId,
  });

  if (!repoRoot || !conversationId) {
    return {};
  }

  const sessionMeta = isSubagent
    ? {}
    : {
        lastUserInput: payload.lastUserInput,
        transcriptPath: payload.transcriptPath,
      };

  if (eventName === 'SessionStart') {
    await store.withRepoLock(repoRoot, async () => {
      if (!isSubagent) {
        store.upsertSessionMeta(repoRoot, conversationId, {
          transcriptPath: payload.transcriptPath,
          firstUserInput: payload.lastUserInput,
        });
      }
      const summary = await getRepoStatus(repoRoot);
      store.pruneCleanSessionFiles(repoRoot, new Set(summary.files.map((f) => f.path)));
      if (!isSubagent) {
        const snapshot = await captureBaselineSnapshot(repoRoot, store.getSnapshot(repoRoot), summary);
        store.saveSnapshot(repoRoot, snapshot);
      }
    });
    return {};
  }

  if (eventName === 'PreInvocation') {
    const isTurnStart = payload.invocationNum === undefined || payload.invocationNum === 0;
    await store.withRepoLock(repoRoot, async () => {
      if (!isSubagent) {
        store.upsertSessionMeta(repoRoot, conversationId, sessionMeta);
      }
      // Only take an anonymous baseline snapshot at the start of a top-level user turn.
      // Mid-turn PreInvocation (invocationNum > 0) and subagent invocations must not
      // absorb in-flight or background tool edits into the anonymous owner `''`.
      if (isTurnStart && !isSubagent) {
        const summary = await getRepoStatus(repoRoot);
        store.pruneCleanSessionFiles(repoRoot, new Set(summary.files.map((f) => f.path)));
        const snapshot = await captureBaselineSnapshot(repoRoot, store.getSnapshot(repoRoot), summary);
        store.saveSnapshot(repoRoot, snapshot);
      }
    });
    return {};
  }

  if (eventName === 'PostToolUse') {
    const toolName = String(payload.toolCall?.name ?? '').trim();
    const baseCwd = candidateDir || repoRoot;

    const explicitAbsPaths = extractExplicitFilePaths(toolName, payload.toolCall?.args, baseCwd);
    if (explicitAbsPaths.length > 0) {
      const relFiles: string[] = [];
      for (const abs of explicitAbsPaths) {
        try {
          const { relPath } = assertPathInsideRepo(repoRoot, abs);
          relFiles.push(relPath);
        } catch {
          // Ignore edits outside the active git repository (e.g. artifacts directory).
        }
      }
      if (relFiles.length === 0) {
        return {};
      }
      const targetSet = new Set(relFiles);
      await store.withRepoLock(repoRoot, async () => {
        const prevSnap = store.getSnapshot(repoRoot);
        const summary = await getRepoStatus(repoRoot);
        const summaryByPath = new Map(summary.files.map((f) => [f.path, f]));
        store.pruneCleanSessionFiles(repoRoot, new Set(summaryByPath.keys()));

        // If an explicit file tool failed with an error, only claim files that
        // actually changed on disk relative to the previous snapshot.
        const filesToRecord = payload.error
          ? relFiles.filter((relPath) => {
              const entry = summaryByPath.get(relPath);
              if (!entry) return false;
              return entryChangedFromPrev(prevSnap.files[relPath], statFileEntry(repoRoot, entry));
            })
          : relFiles;

        if (filesToRecord.length > 0) {
          store.recordSessionFiles(repoRoot, conversationId, filesToRecord, {
            toolName,
            ...sessionMeta,
          });
        }
        const nextSnap = await updateSnapshotTargets(
          repoRoot,
          prevSnap,
          summary,
          conversationId,
          payload.error ? new Set(filesToRecord) : targetSet,
        );
        store.saveSnapshot(repoRoot, nextSnap);
      });
      return {};
    }

    if (isSnapshotDiffTool(toolName, payload.toolCall?.args)) {
      await store.withRepoLock(repoRoot, async () => {
        const prevSnap = store.getSnapshot(repoRoot);
        const summary = await getRepoStatus(repoRoot);
        store.pruneCleanSessionFiles(repoRoot, new Set(summary.files.map((f) => f.path)));
        const currSnap = await captureDiffSnapshot(
          repoRoot,
          prevSnap,
          summary,
          conversationId,
          (changedFiles) => {
            store.recordSessionFiles(repoRoot, conversationId, changedFiles, {
              toolName,
              ...sessionMeta,
            });
          },
        );
        store.saveSnapshot(repoRoot, currSnap);
      });
      return {};
    }
  }

  return {};
}

async function readStdinText(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main(): Promise<void> {
  try {
    const raw = await readStdinText();
    if (!raw.trim()) {
      process.stdout.write('{}');
      return;
    }
    const payload = JSON.parse(raw) as HookPayload;
    const result = await handleHookPayload(payload);
    process.stdout.write(JSON.stringify(result));
  } catch {
    // Always fail open so hooks never block the agent loop.
    process.stdout.write('{}');
  }
}

const entryScript = process.argv[1] ? path.basename(process.argv[1]) : '';
if (entryScript === 'hook.mjs' || !process.env.VITEST) {
  void main();
}
