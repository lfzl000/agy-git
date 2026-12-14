/**
 * Flatten a commit's file list into the rows the detail pane renders.
 *
 * Directories become `dir` rows so a 200-file commit stays readable, and the
 * single-child chain (`src/client/ui`) folds into one row the way a file tree
 * in an IDE does. Kept pure and separate from the component: the ordering rules
 * are the part worth testing.
 */
import type { CommitFileEntry, UiLocale } from '../shared/types';
import { getMessages } from './i18n';

export type CommitTreeNodeKind = 'dir' | 'file';

export interface CommitTreeRow {
  kind: CommitTreeNodeKind;
  /** Full repository-relative path for a file, or the directory prefix. */
  path: string;
  /** Last path segment, i.e. what the row shows. */
  name: string;
  /** Nesting depth, used for indentation. */
  depth: number;
  /** The file entry, only for `file` rows. */
  file?: CommitFileEntry;
}

/** Directories at or below which the tree is flattened instead of nested. */
export const COMMIT_TREE_FLAT_LIMIT = 200;

interface DirNode {
  dirs: Map<string, DirNode>;
  files: CommitFileEntry[];
}

function emptyNode(): DirNode {
  return { dirs: new Map(), files: [] };
}

/**
 * Fold a branch whose every node has exactly one child directory and no files.
 *
 * Returns the collapsed label to use as the visible name; the caller already
 * knows the depth. `a/b/c` with a single file inside `c` shows as one `a/b/c`
 * row so a Java-style package chain does not eat three indentation levels.
 */
function foldChain(prefix: string, node: DirNode): { label: string; leaf: DirNode } {
  let label = prefix;
  let current = node;
  while (current.files.length === 0 && current.dirs.size === 1) {
    const [nextName, nextNode] = [...current.dirs.entries()][0]!;
    label = label ? `${label}/${nextName}` : nextName;
    current = nextNode;
  }
  return { label, leaf: current };
}

function statusRank(status: string): number {
  // Deletions first: they are the entries someone scans for after a big merge.
  if (status === 'D') return 0;
  if (status === 'R' || status === 'C') return 1;
  return 2;
}

/**
 * Build the display rows.
 *
 * Ordering is directories first (alphabetical), then files — deletions before
 * modifications before additions, each alphabetical. That order is stable, so a
 * refresh that adds one file does not reshuffle the pane.
 */
export function buildCommitTree(
  files: readonly CommitFileEntry[],
  collapsed: ReadonlySet<string> = new Set(),
): CommitTreeRow[] {
  const root = emptyNode();
  for (const file of files) {
    const parts = file.path.split('/');
    let node = root;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const segment = parts[i]!;
      let child = node.dirs.get(segment);
      if (!child) {
        child = emptyNode();
        node.dirs.set(segment, child);
      }
      node = child;
    }
    node.files.push(file);
  }

  if (files.length > COMMIT_TREE_FLAT_LIMIT) {
    // A large commit is easier to scan as a flat sorted list than as a tree the
    // reader has to expand dozens of times.
    return files
      .slice()
      .sort((a, b) => {
        const rank = statusRank(a.status) - statusRank(b.status);
        return rank !== 0 ? rank : a.path.localeCompare(b.path);
      })
      .map((file) => ({ kind: 'file' as const, path: file.path, name: file.path, depth: 0, file }));
  }

  const rows: CommitTreeRow[] = [];

  const walk = (node: DirNode, prefix: string, depth: number) => {
    for (const dirName of [...node.dirs.keys()].sort((a, b) => a.localeCompare(b))) {
      const child = node.dirs.get(dirName)!;
      // The fold label is relative to the parent row: `src` then `client/ui`,
      // not `src` then `src/client/ui`, or the visible name would have to
      // repeat the indentation the tree already shows.
      const { label, leaf } = foldChain(dirName, child);
      const fullPath = prefix ? `${prefix}/${label}` : label;
      rows.push({ kind: 'dir', path: fullPath, name: label, depth });
      if (collapsed.has(fullPath)) continue;
      walk(leaf, fullPath, depth + 1);
    }
    for (const file of node.files.slice().sort((a, b) => {
      const rank = statusRank(a.status) - statusRank(b.status);
      return rank !== 0 ? rank : a.path.localeCompare(b.path);
    })) {
      const name = file.path.split('/').slice(-1)[0]!;
      rows.push({ kind: 'file', path: file.path, name, depth, file });
    }
  };

  walk(root, '', 0);
  return rows;
}

/** Every directory row that contains at least one file, for "expand all". */
export function allTreeDirs(files: readonly CommitFileEntry[]): string[] {
  return buildCommitTree(files)
    .filter((row) => row.kind === 'dir')
    .map((row) => row.path);
}

/** `+N −M` label; a binary-only entry has no line counts to show. */
export function formatLineCounts(
  additions: number | null,
  deletions: number | null,
  locale: UiLocale = 'zh',
): string {
  if (additions === null) return getMessages(locale).commitDetail.binary;
  const parts: string[] = [];
  if (additions > 0) parts.push(`+${additions}`);
  if (deletions !== null && deletions > 0) parts.push(`−${deletions}`);
  return parts.join(' ') || '0';
}

/** Single-letter status badge class suffix; unknown codes fall back to `M`. */
export function commitStatusClass(status: string): string {
  switch (status) {
    case 'A':
      return 'commit-status commit-status--added';
    case 'D':
      return 'commit-status commit-status--deleted';
    case 'R':
      return 'commit-status commit-status--renamed';
    case 'C':
      return 'commit-status commit-status--renamed';
    case 'U':
      return 'commit-status commit-status--conflict';
    default:
      return 'commit-status commit-status--modified';
  }
}
