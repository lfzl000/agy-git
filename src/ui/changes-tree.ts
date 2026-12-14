/**
 * Row model for the changes page: the same change set is presented as a list of
 * groups (by status, or by session) and every group as either a flat list or a
 * directory tree. One pure builder produces the rows for all of those and the
 * component only maps a row kind to markup.
 *
 * Keeping this out of the component is what makes the interesting rules
 * testable without a DOM: how a single-child directory chain folds, and what a
 * directory's select-all covers (only paths that already exist as change
 * entries — never a bare directory prefix, which `git add` would silently
 * expand into a recursive stage).
 */
import type { GitFileEntry, SessionChangeGroup, UiLocale } from '../shared/types';
import { getMessages } from './i18n';

/**
 * The status lists the changes page renders, in display order.
 *
 * `conflict` is separate rather than folded into `unstaged` because the server
 * marks a conflicted entry as neither staged nor unstaged; without its own
 * group those files would vanish from the list at the exact moment they matter
 * most.
 */
export type ChangeGroupKey = 'conflict' | 'staged' | 'unstaged' | 'untracked';

export type ChangeViewMode = 'tree' | 'flat';

/**
 * One group as the list receives it.
 *
 * `key` is opaque: status groups use `ChangeGroupKey`, session groups use
 * `session:<conversationId>`. Only the list and the collapse state care, and
 * both treat it as a string, so the two grouping strategies share one renderer.
 */
export interface ChangeGroupInput {
  key: string;
  title: string;
  files: GitFileEntry[];
  /** Shown next to the title, e.g. "当前会话". */
  badge?: string;
  /** Secondary line under the title (session subtitle), shown as a tip. */
  subtitle?: string;
  /** The group is the active conversation: it gets the accent border. */
  current?: boolean;
  /** Extra action row for a group's head (session-only operations). */
  actions?: 'session' | undefined;
}

const GROUP_ORDER: ChangeGroupKey[] = ['conflict', 'staged', 'unstaged', 'untracked'];

function statusGroupOf(file: GitFileEntry): ChangeGroupKey {
  if (file.conflicted) return 'conflict';
  if (file.untracked) return 'untracked';
  if (file.staged) return 'staged';
  return 'unstaged';
}

/**
 * Split the change set into the four status groups.
 *
 * Every group is returned even when empty, so the list can keep the staged
 * header on screen at `(0)`: "nothing is staged" is information, and a header
 * that disappears is indistinguishable from a header that was never drawn.
 */
export function groupChanges(files: readonly GitFileEntry[], locale: UiLocale = 'zh'): ChangeGroupInput[] {
  const titles = getMessages(locale).changes.groupTitles;
  const buckets = new Map<ChangeGroupKey, GitFileEntry[]>(
    GROUP_ORDER.map((key) => [key, [] as GitFileEntry[]]),
  );
  for (const file of files) buckets.get(statusGroupOf(file))!.push(file);
  return GROUP_ORDER.map((key) => ({
    key,
    title: titles[key],
    files: buckets.get(key)!.slice().sort((a, b) => a.path.localeCompare(b.path)),
  }));
}

/**
 * Turn session attribution into groups.
 *
 * A session group only exists when a real conversation owns files: the
 * synthetic "unassigned" bucket is not a session and reads better as the status
 * grouping, so callers use `hasSessionAttribution` to choose between the two.
 */
export function groupSessions(sessions: SessionChangeGroup[], locale: UiLocale = 'zh'): ChangeGroupInput[] {
  const t = getMessages(locale).changes;
  return sessions
    .filter((session) => session.files.length > 0)
    .map((session) => {
      const baseTitle = session.isUnassigned ? t.unassignedTitle : session.title;
      const subtitle = session.isUnassigned ? t.unassignedSubtitle : session.subtitle;
      return {
        key: `session:${session.conversationId}`,
        title: session.isCurrent ? t.currentSessionPrefix(baseTitle) : baseTitle,
        subtitle,
        files: session.files.slice().sort((a, b) => a.path.localeCompare(b.path)),
        current: session.isCurrent,
        badge: session.isUnassigned ? t.unassignedBadge : undefined,
        actions: session.isUnassigned ? undefined : ('session' as const),
      };
    });
}

export interface ChangeHeadRow {
  kind: 'head';
  group: string;
  title: string;
  badge?: string;
  subtitle?: string;
  current: boolean;
  /** Group actions the head should offer (session operations). */
  actions?: ChangeGroupInput['actions'];
  /** Every file in the group, collapsed or not: the select-all target. */
  files: GitFileEntry[];
  count: number;
  collapsed: boolean;
}

export interface ChangeDirRow {
  kind: 'dir';
  group: string;
  /** Forward-slash directory prefix, relative to the repository root. */
  path: string;
  /** Visible label; a folded single-child chain reads as `a/b/c`. */
  name: string;
  depth: number;
  /** Descendant files — what picking this row selects or stages. */
  files: GitFileEntry[];
  collapsed: boolean;
}

export interface ChangeFileRow {
  kind: 'file';
  group: string;
  file: GitFileEntry;
  depth: number;
}

export type ChangeRow = ChangeHeadRow | ChangeDirRow | ChangeFileRow;

/** Collapse-state key: the same directory can appear in two groups. */
export function dirKey(group: string, path: string): string {
  return `${group}:${path}`;
}

export function normalizeViewMode(raw: string | null | undefined): ChangeViewMode {
  return raw === 'flat' ? 'flat' : 'tree';
}

interface DirNode {
  dirs: Map<string, DirNode>;
  files: GitFileEntry[];
}

function emptyNode(): DirNode {
  return { dirs: new Map(), files: [] };
}

/** Fold a chain of single-child directories into one label (`src/client/ui`). */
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

export interface BuildChangeRowsOptions {
  collapsedGroups?: ReadonlySet<string>;
  /** Directory collapse keys, see `dirKey`. Only read in tree mode. */
  collapsedDirs?: ReadonlySet<string>;
  view?: ChangeViewMode;
  /**
   * Groups whose empty header is still worth drawing.
   *
   * "Nothing is staged" is information: it is the difference between a
   * repository where committing is one click away and one where it is not, so
   * the staged (and unstaged) headers always render. A `(0)` conflicts header
   * says nothing that the conflict notice above the list does not already say,
   * and an empty untracked header is pure noise — those two appear only when
   * they have rows.
   */
  keepEmptyGroups?: ReadonlySet<string>;
}

/** The groups whose `(0)` header is drawn by default. */
const ALWAYS_VISIBLE_GROUPS: ReadonlySet<string> = new Set(['staged', 'unstaged']);

/** Flatten every group into the rows the list renders, in display order. */
export function buildChangeRows(
  groups: readonly ChangeGroupInput[],
  opts: BuildChangeRowsOptions = {},
): ChangeRow[] {
  const collapsedGroups = opts.collapsedGroups ?? new Set<string>();
  const collapsedDirs = opts.collapsedDirs ?? new Set<string>();
  const keepEmptyGroups = opts.keepEmptyGroups ?? ALWAYS_VISIBLE_GROUPS;
  const view = opts.view ?? 'tree';
  const rows: ChangeRow[] = [];

  for (const group of groups) {
    if (group.files.length === 0 && !keepEmptyGroups.has(group.key)) continue;
    const collapsed = collapsedGroups.has(group.key);
    rows.push({
      kind: 'head',
      group: group.key,
      title: group.title,
      badge: group.badge,
      subtitle: group.subtitle,
      current: Boolean(group.current),
      actions: group.actions,
      files: group.files,
      count: group.files.length,
      collapsed,
    });
    if (collapsed || group.files.length === 0) continue;

    if (view === 'flat') {
      for (const file of group.files) {
        rows.push({ kind: 'file', group: group.key, file, depth: 0 });
      }
      continue;
    }

    const root = emptyNode();
    for (const file of group.files) {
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

    const walk = (node: DirNode, prefix: string, depth: number) => {
      for (const dirName of [...node.dirs.keys()].sort((a, b) => a.localeCompare(b))) {
        const child = node.dirs.get(dirName)!;
        const { label, leaf } = foldChain(dirName, child);
        const fullPath = prefix ? `${prefix}/${label}` : label;
        const isCollapsed = collapsedDirs.has(dirKey(group.key, fullPath));
        rows.push({
          kind: 'dir',
          group: group.key,
          path: fullPath,
          name: label,
          depth,
          files: collectFiles(leaf),
          collapsed: isCollapsed,
        });
        if (!isCollapsed) walk(leaf, fullPath, depth + 1);
      }
      for (const file of node.files.slice().sort((a, b) => a.path.localeCompare(b.path))) {
        rows.push({ kind: 'file', group: group.key, file, depth });
      }
    };
    walk(root, '', 0);
  }

  return rows;
}

function collectFiles(node: DirNode): GitFileEntry[] {
  const out: GitFileEntry[] = [...node.files];
  for (const child of node.dirs.values()) out.push(...collectFiles(child));
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Status letter for a row ("M", "A", "D", "R", "U", "!").
 *
 * Separate from the class helper because the letter is *content* while the
 * class is presentation: the class gate reads a className helper's returned
 * literals as class names, and a returned `letter: 'U'` would demand a `.U`
 * rule. Keeping them in two functions is what lets both be honest.
 */
export function changeStatusLetter(file: GitFileEntry): string {
  if (file.conflicted) return '!';
  if (file.untracked) return 'U';
  // Both sides changed (git's own "MM" form): the row sits in the staged group
  // — that is the side a commit carries — but its worktree edit is real and
  // discardable, so the letter says so instead of reporting the index half only.
  const index = (file.indexStatus ?? '').replace(/\s/g, '');
  const worktree = (file.workTreeStatus ?? '').replace(/\s/g, '');
  if (index && worktree) return `${index}${worktree}`;
  const single = (file.staged ? index : worktree) || index || worktree;
  return single || (file.statusCode || 'M').replace(/\s/g, '') || 'M';
}

/**
 * The letter's colour modifier.
 *
 * Colour only reinforces the letter, never replaces it: a reader who cannot
 * distinguish the tints still knows what changed.
 */
export function changeStatusClass(file: GitFileEntry): string {
  if (file.conflicted) return 'change-status change-status--conflict';
  if (file.untracked) return 'change-status change-status--untracked';
  // The last letter wins: for `AM` the newest change is the worktree edit, and
  // for `MD` it is the deletion.
  const letter = changeStatusLetter(file);
  switch (letter[letter.length - 1]) {
    case 'A':
      return 'change-status change-status--added';
    case 'D':
      return 'change-status change-status--deleted';
    case 'R':
    case 'C':
      return 'change-status change-status--renamed';
    case 'U':
    case '!':
      return 'change-status change-status--conflict';
    default:
      return 'change-status change-status--modified';
  }
}

/** Left padding for a row at `depth`, shared by directory and file rows. */
export function rowIndent(depth: number): number {
  return 10 + Math.max(0, depth) * 14;
}

/** `true` when at least one file is picked, `false` when none is, `'some'` otherwise. */
export function groupSelectionState(
  files: readonly GitFileEntry[],
  selected: ReadonlySet<string>,
): 'none' | 'some' | 'all' {
  if (files.length === 0) return 'none';
  let picked = 0;
  for (const file of files) if (selected.has(file.path)) picked += 1;
  if (picked === 0) return 'none';
  return picked === files.length ? 'all' : 'some';
}
