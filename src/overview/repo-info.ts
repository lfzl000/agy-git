import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findRepoRoot, runGit } from '../shared/git.js';
import type { PluginStore } from '../shared/store.js';
import { resolveTargetRepo } from '../server/tools.js';
import { conversationWorkspace, decodeFileUri } from '../server/workspace.js';

export interface ComposerRepoInfo {
  repoName: string;
  branch: string;
  repoRoot: string;
}

const VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const DETACHED_SHA = /^[0-9a-f]{40,64}$/i;
const HIT_TTL_MS = 3000;
const MISS_TTL_MS = 1500;

/**
 * Resolve the `.git` directory for a repository root, including worktrees and
 * submodules where `.git` is a pointer file (`gitdir: ...`).
 */
export function resolveGitDir(repoRoot: string): string | null {
  const dotGit = path.join(repoRoot, '.git');
  try {
    const stat = fs.statSync(dotGit);
    if (stat.isDirectory()) return dotGit;
    if (!stat.isFile()) return null;
    const raw = fs.readFileSync(dotGit, 'utf8');
    const match = /^gitdir:\s*(.+)$/m.exec(raw);
    if (!match?.[1]) return null;
    const resolved = path.resolve(repoRoot, match[1].trim());
    return fs.existsSync(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

/**
 * Read the current branch directly from `<gitdir>/HEAD` without spawning git.
 * Returns a short detached label (`HEAD@<7-char>`) when HEAD points to a raw SHA.
 */
export function readHeadBranch(repoRoot: string): string | null {
  const gitDir = resolveGitDir(repoRoot);
  if (!gitDir) return null;
  try {
    const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
    if (!head) return null;
    if (head.startsWith('ref:')) {
      const ref = head.slice(4).trim();
      if (ref.startsWith('refs/heads/')) return ref.slice('refs/heads/'.length) || null;
      if (ref.startsWith('refs/tags/')) return ref.slice('refs/tags/'.length) || null;
      return ref.replace(/^refs\//, '') || null;
    }
    if (DETACHED_SHA.test(head)) return `HEAD@${head.slice(0, 7)}`;
    return head;
  } catch {
    return null;
  }
}

async function readBranchFallback(repoRoot: string): Promise<string | null> {
  try {
    const { stdout } = await runGit(repoRoot, ['symbolic-ref', '--short', '-q', 'HEAD'], { timeoutMs: 2000 });
    const branch = stdout.trim();
    if (branch) return branch;
  } catch {
    // Detached HEAD or non-symbolic ref.
  }
  try {
    const { stdout } = await runGit(repoRoot, ['rev-parse', '--short', 'HEAD'], { timeoutMs: 2000 });
    const sha = stdout.trim();
    return sha ? `HEAD@${sha}` : null;
  } catch {
    return null;
  }
}

/**
 * Match visible project/workspace labels from a new-chat header strictly against
 * the user's own `~/.gemini/config/projects/*.json` definitions. Only returns a
 * repository when the match resolves unambiguously to a single Git root.
 */
export async function resolveProjectRepoByHints(hints: readonly string[]): Promise<string | null> {
  const labels = new Set(
    hints
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item.length <= 80),
  );
  if (labels.size === 0) return null;

  const projectsDir = path.join(os.homedir(), '.gemini', 'config', 'projects');
  let files: string[];
  try {
    files = fs.readdirSync(projectsDir).filter((name) => name.endsWith('.json'));
  } catch {
    return null;
  }

  const candidateFolders: string[] = [];
  for (const file of files) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(projectsDir, file), 'utf8')) as {
        name?: string;
        sidecar?: unknown;
        projectResources?: {
          resources?: Array<{ gitFolder?: { folderUri?: string }; localFolder?: { folderUri?: string } }>;
        };
      };
      if (parsed.sidecar) continue;
      const folders: string[] = [];
      for (const resource of parsed.projectResources?.resources ?? []) {
        const uri = resource.gitFolder?.folderUri ?? resource.localFolder?.folderUri;
        const folder = typeof uri === 'string' ? decodeFileUri(uri) : null;
        if (folder) folders.push(folder);
      }
      if (folders.length === 0) continue;
      const projectName = parsed.name?.trim();
      const matched =
        (projectName && labels.has(projectName)) ||
        folders.some((folder) => labels.has(path.basename(folder)));
      if (matched) candidateFolders.push(...folders);
    } catch {
      // Skip unreadable or malformed project definitions.
    }
  }

  const roots = new Set<string>();
  for (const folder of candidateFolders) {
    if (!fs.existsSync(folder)) continue;
    const root = await findRepoRoot(folder);
    if (root) roots.add(root);
    if (roots.size > 1) return null;
  }
  return roots.size === 1 ? [...roots][0] : null;
}

export async function resolveComposerRepoRoot(
  store: PluginStore,
  conversationId: string,
  projectHints: readonly string[] = [],
): Promise<string | null> {
  const id = conversationId.trim();
  if (id && VALID_ID.test(id)) {
    const repo = await resolveTargetRepo(store, undefined, { conversationId: id });
    if (repo) return repo;
    // If the conversation is already persisted in Antigravity's DB with no Git
    // workspace (e.g. outside-of-project or a non-Git folder), do not fall back
    // to header hints.
    const persisted = await conversationWorkspace(id);
    if (persisted) return null;
  }
  if (projectHints.length > 0) {
    return resolveProjectRepoByHints(projectHints);
  }
  return null;
}

export function createComposerRepoTracker(store: PluginStore) {
  let cachedKey = '';
  let cachedRoot: string | null = null;
  let expiresAt = 0;

  return {
    async resolve(conversationId: string, projectHints: readonly string[] = []): Promise<ComposerRepoInfo | null> {
      const normalizedId = conversationId.trim();
      const normalizedHints = projectHints
        .map((item) => item.trim())
        .filter((item) => item.length > 0 && item.length <= 80)
        .slice(0, 8);
      if (!normalizedId && normalizedHints.length === 0) {
        cachedKey = '';
        cachedRoot = null;
        expiresAt = 0;
        return null;
      }

      const key = `${normalizedId}\0${normalizedHints.join('\0')}`;
      const now = Date.now();
      let repoRoot = cachedRoot;
      let refreshed = false;

      if (key !== cachedKey || now >= expiresAt || (repoRoot && !fs.existsSync(repoRoot))) {
        repoRoot = await resolveComposerRepoRoot(store, normalizedId, normalizedHints);
        cachedKey = key;
        cachedRoot = repoRoot;
        expiresAt = now + (repoRoot ? HIT_TTL_MS : MISS_TTL_MS);
        refreshed = true;
      }

      if (!repoRoot) return null;

      let branch = readHeadBranch(repoRoot);
      if (!branch && !refreshed) {
        repoRoot = await resolveComposerRepoRoot(store, normalizedId, normalizedHints);
        cachedRoot = repoRoot;
        expiresAt = Date.now() + (repoRoot ? HIT_TTL_MS : MISS_TTL_MS);
        if (!repoRoot) return null;
        branch = readHeadBranch(repoRoot);
      }
      if (!branch) {
        branch = await readBranchFallback(repoRoot);
      }
      if (!branch) return null;

      return {
        repoName: path.basename(repoRoot),
        branch,
        repoRoot,
      };
    },
  };
}
