import fs from 'node:fs';
import path from 'node:path';
import {
  assertPathInsideRepo,
  findRepoRoot,
  getRepoStatus,
} from '../shared/git.js';
import { PluginStore, type RepoSnapshot, type SnapshotFileInfo } from '../shared/store.js';

export interface HookToolCall {
  id?: string;
  name?: string;
  args?: Record<string, unknown>;
}

export interface HookPayload {
  hookEventName?: string;
  conversationId?: string;
  cwd?: string;
  workspacePaths?: string[];
  transcriptPath?: string;
  artifactDirectoryPath?: string;
  modelName?: string;
  lastUserInput?: string;
  toolCall?: HookToolCall;
  error?: string;
}

const EXPLICIT_FILE_TOOLS = new Set([
  'edit_file',
  'write_file',
  'replace_file_content',
  'multi_replace_file_content',
]);

async function captureRepoSnapshot(repoRoot: string): Promise<RepoSnapshot> {
  const summary = await getRepoStatus(repoRoot);
  const files: Record<string, SnapshotFileInfo> = {};

  for (const entry of summary.files) {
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
    files[entry.path] = {
      status: entry.statusCode,
      mtimeMs,
      size,
    };
  }

  return {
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
    for (const key of ['Path', 'path', 'TargetFile', 'targetFile', 'filePath']) {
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

function diffSnapshots(prev: RepoSnapshot, curr: RepoSnapshot): string[] {
  const changed: string[] = [];
  for (const [relPath, currInfo] of Object.entries(curr.files)) {
    const prevInfo = prev.files[relPath];
    if (
      !prevInfo ||
      prevInfo.status !== currInfo.status ||
      prevInfo.mtimeMs !== currInfo.mtimeMs ||
      prevInfo.size !== currInfo.size
    ) {
      changed.push(relPath);
    }
  }
  return changed;
}

export async function handleHookPayload(
  payload: HookPayload,
  explicitDataDir?: string,
): Promise<Record<string, never>> {
  const store = new PluginStore(explicitDataDir);
  const eventName = payload.hookEventName ?? '';
  const conversationId = payload.conversationId?.trim();

  const candidateDir =
    (typeof payload.cwd === 'string' && payload.cwd.trim()) ||
    (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) ||
    '';

  // Never adopt the plugin's own checkout as the user's workspace.
  const usableDir = candidateDir && !isPluginRoot(candidateDir) ? candidateDir : '';
  const repoRoot = usableDir ? await findRepoRoot(usableDir) : null;
  const projectId = process.env.ANTIGRAVITY_PROJECT_ID?.trim();

  // `null` rather than `undefined` when nothing was found: the hook *did* look,
  // and saying so is what lets the panel drop a repository the session has left
  // instead of reporting it forever. `undefined` would read as "no opinion".
  store.updateRuntime({
    activeRepoRoot: repoRoot ?? (candidateDir ? null : undefined),
    activeWorkspacePath: usableDir || null,
    activeConversationId: conversationId ?? undefined,
    activeRepoConvId: repoRoot ? (conversationId ?? null) : null,
    projectId: projectId || undefined,
    conversationIdForRepo: conversationId ?? undefined,
  });

  if (!repoRoot || !conversationId) {
    return {};
  }

  if (eventName === 'SessionStart') {
    store.upsertSessionMeta(repoRoot, conversationId, {
      transcriptPath: payload.transcriptPath,
      firstUserInput: payload.lastUserInput,
    });
    const snapshot = await captureRepoSnapshot(repoRoot);
    store.saveSnapshot(repoRoot, snapshot);
    return {};
  }

  if (eventName === 'PreInvocation') {
    store.upsertSessionMeta(repoRoot, conversationId, {
      lastUserInput: payload.lastUserInput,
      transcriptPath: payload.transcriptPath,
    });
    const snapshot = await captureRepoSnapshot(repoRoot);
    store.saveSnapshot(repoRoot, snapshot);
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
      if (relFiles.length > 0) {
        store.recordSessionFiles(repoRoot, conversationId, relFiles, {
          toolName,
          lastUserInput: payload.lastUserInput,
          transcriptPath: payload.transcriptPath,
        });
      }
      const nextSnap = await captureRepoSnapshot(repoRoot);
      store.saveSnapshot(repoRoot, nextSnap);
      return {};
    }

    if (toolName === 'run_command' || toolName.includes('run_checks')) {
      const prevSnap = store.getSnapshot(repoRoot);
      const currSnap = await captureRepoSnapshot(repoRoot);
      const changedFiles = diffSnapshots(prevSnap, currSnap);
      if (changedFiles.length > 0) {
        store.recordSessionFiles(repoRoot, conversationId, changedFiles, {
          toolName,
          lastUserInput: payload.lastUserInput,
          transcriptPath: payload.transcriptPath,
        });
      }
      store.saveSnapshot(repoRoot, currSnap);
      return {};
    }
  }

  return {};
}

/**
 * The plugin's own installation directory.
 *
 * The plugin is commonly installed as a symlink into the very repository it is
 * being developed in, so its root is a perfectly valid Git repository. If a
 * hook ever reported it as the session's workspace, the panel would follow the
 * plugin's checkout instead of the user's project — and that is a mistake that
 * looks like "the panel opened the wrong repo" rather than like a path bug.
 */
function pluginRootReal(): string | null {
  const entry = process.argv[1];
  if (!entry) return null;
  try {
    return fs.realpathSync(path.resolve(path.dirname(entry), '..'));
  } catch {
    return null;
  }
}

function isPluginRoot(candidateDir: string): boolean {
  const root = pluginRootReal();
  if (!root) return false;
  try {
    return fs.realpathSync(candidateDir) === root;
  } catch {
    return false;
  }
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
