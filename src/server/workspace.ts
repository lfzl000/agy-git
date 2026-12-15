import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function decodeFileUri(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('file://')) {
    try {
      return fileURLToPath(trimmed);
    } catch {
      return null;
    }
  }
  return path.isAbsolute(trimmed) ? trimmed : null;
}

export function extractContextFromMeta(meta: Record<string, unknown> | undefined): {
  metaWorkspacePaths: string[];
  conversationId?: string;
  projectId?: string;
} {
  if (!meta || typeof meta !== 'object') {
    return { metaWorkspacePaths: [] };
  }

  const paths: string[] = [];
  for (const key of ['cwd', 'workspacePath', 'workspaceRoot', 'projectRoot', 'workspaceUri']) {
    const val = meta[key];
    if (typeof val === 'string') {
      const decoded = decodeFileUri(val);
      if (decoded) paths.push(decoded);
    }
  }
  for (const key of ['workspacePaths', 'workspaceUris']) {
    const val = meta[key];
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string') {
          const decoded = decodeFileUri(item);
          if (decoded) paths.push(decoded);
        }
      }
    }
  }

  function readId(...keys: string[]): string | undefined {
    for (const key of keys) {
      const value = meta?.[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
  }

  return {
    metaWorkspacePaths: paths,
    conversationId: readId('antigravity.google/conversation_id', 'conversationId', 'conversation_id'),
    projectId: readId('antigravity.google/project_id', 'projectId', 'project_id'),
  };
}

// An empty project is distinct from an unavailable project definition.
export function projectFolders(projectId: string): string[] | undefined {
  if (projectId === 'outside-of-project') return [];
  if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) return undefined;
  const file = path.join(os.homedir(), '.gemini', 'config', 'projects', projectId + '.json');
  try {
    const project = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      id: string;
      sidecar?: unknown;
      projectResources?: {
        resources?: Array<{ gitFolder?: { folderUri?: string }; localFolder?: { folderUri?: string } }>;
      };
    };
    if (project.id !== projectId) return undefined;
    if (project.sidecar) return [];
    const folders: string[] = [];
    for (const resource of project.projectResources?.resources ?? []) {
      const uri = resource.gitFolder?.folderUri ?? resource.localFolder?.folderUri;
      const folder = typeof uri === 'string' && decodeFileUri(uri);
      if (folder) folders.push(folder);
    }
    return folders;
  } catch {
    return undefined;
  }
}

interface WorkspaceRow {
  workspace_uris: string;
  project_id: string;
}

// Desktop MCP processes may have no ConversationService credentials. Only read
// the two routing fields for the one conversation named by the host.
export async function conversationWorkspace(conversationId: string) {
  const dir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  if (!dir || !path.isAbsolute(dir) || !/^[a-zA-Z0-9_-]+$/.test(conversationId)) return;
  const file = path.join(dir, 'conversation_summaries.db');
  if (!fs.existsSync(file)) return;
  const sql = 'SELECT workspace_uris, project_id FROM conversation_summaries WHERE conversation_id = ';
  try {
    let row: WorkspaceRow | undefined;
    const sqlite = await import('node:sqlite').catch(() => null);
    if (sqlite) {
      const db = new sqlite.DatabaseSync(file, { readOnly: true });
      try {
        row = db.prepare(sql + '?').get(conversationId) as unknown as WorkspaceRow | undefined;
      } finally {
        db.close();
      }
    } else {
      // Node 20 has no built-in SQLite. IDs above are restricted to safe characters.
      const { stdout } = await promisify(execFile)('sqlite3', [
        '-init', '/dev/null', '-readonly', '-json', file, sql + "'" + conversationId + "'",
      ], { timeout: 500, maxBuffer: 64 * 1024 });
      row = JSON.parse(stdout)[0];
    }
    if (!row) return;
    const uris: unknown = JSON.parse(row.workspace_uris || '[]');
    if (!Array.isArray(uris)) return;
    const folders = uris.filter((uri): uri is string => typeof uri === 'string')
      .map(decodeFileUri).filter((folder): folder is string => !!folder);
    return { folders, projectId: row.project_id?.trim() };
  } catch {
    // Older hosts, transient locks and unavailable sqlite3 are all optional.
    return undefined;
  }
}

/**
 * Walk `parent_conversation_id` in Antigravity's local summaries DB so edits
 * performed by subagents (sharing the parent workspace) are attributed to the
 * user's root conversation rather than orphaned under a child conversation ID.
 */
export async function resolveRootConversationId(
  conversationId: string,
  appDataDir?: string,
): Promise<string> {
  const id = conversationId.trim();
  const dir = (appDataDir ?? process.env.ANTIGRAVITY_APP_DATA_DIR)?.trim();
  if (!id || !dir || !path.isAbsolute(dir) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    return id;
  }
  const file = path.join(dir, 'conversation_summaries.db');
  if (!fs.existsSync(file)) return id;

  const sql = 'SELECT parent_conversation_id FROM conversation_summaries WHERE conversation_id = ';
  const seen = new Set<string>([id]);
  let current = id;

  try {
    const sqlite = await import('node:sqlite').catch(() => null);
    if (sqlite) {
      const db = new sqlite.DatabaseSync(file, { readOnly: true });
      try {
        const stmt = db.prepare(sql + '?');
        for (let depth = 0; depth < 8; depth += 1) {
          const row = stmt.get(current) as { parent_conversation_id?: string } | undefined;
          const parent = typeof row?.parent_conversation_id === 'string' ? row.parent_conversation_id.trim() : '';
          if (!parent || !/^[a-zA-Z0-9_-]{1,128}$/.test(parent) || seen.has(parent)) break;
          seen.add(parent);
          current = parent;
        }
      } finally {
        db.close();
      }
      return current;
    }

    for (let depth = 0; depth < 8; depth += 1) {
      const { stdout } = await promisify(execFile)('sqlite3', [
        '-init', '/dev/null', '-readonly', '-json', file, sql + "'" + current + "'",
      ], { timeout: 500, maxBuffer: 64 * 1024 });
      const rows = JSON.parse(stdout || '[]') as Array<{ parent_conversation_id?: string }>;
      const parent = typeof rows[0]?.parent_conversation_id === 'string' ? rows[0].parent_conversation_id.trim() : '';
      if (!parent || !/^[a-zA-Z0-9_-]{1,128}$/.test(parent) || seen.has(parent)) break;
      seen.add(parent);
      current = parent;
    }
    return current;
  } catch {
    return id;
  }
}

// The global entry point leaves the conversation page and carries no ID. Use
// the last *user view* time, which background agent messages do not advance.
// Only the panel uses this hint. It must never choose a target for Git writes.
export function lastViewedConversationId(): string | undefined {
  const base = process.env.ANTIGRAVITY_APP_DATA_DIR;
  if (!base || !path.isAbsolute(base)) return;
  const dir = path.join(base, 'annotations');
  try {
    const files = fs.readdirSync(dir)
      .filter((name) => /^[a-f0-9-]{36}\.pbtxt$/i.test(name))
      .map((name) => ({ name, mtime: fs.statSync(path.join(dir, name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    let best: { id: string; time: number } | undefined;
    for (const { name, mtime } of files.slice(0, 12)) {
      if (best && mtime < best.time - 1000) break;
      const file = path.join(dir, name);
      if (!fs.lstatSync(file).isFile()) continue;
      const text = fs.readFileSync(file, 'utf8');
      const view = /\blast_user_view_time\s*:\s*\{([^}]*)\}/.exec(text)?.[1];
      if (!view) continue;
      const seconds = Number(/\bseconds\s*:\s*(\d+)/.exec(view)?.[1]);
      const nanos = Number(/\bnanos\s*:\s*(\d+)/.exec(view)?.[1] ?? 0);
      const time = seconds * 1000 + nanos / 1e6;
      if (time > (best?.time ?? 0) && time <= Date.now() + 60_000) {
        best = { id: path.basename(name, '.pbtxt'), time };
      }
    }
    return best?.id;
  } catch {
    return undefined;
  }
}
