/**
 * Filters for the commit list in the overview.
 *
 * These run over the commits already loaded, not over the whole repository: the
 * panel asks git for a bounded page (`git log -n`), and claiming to search
 * "all history" while only looking at 60 commits would be a lie in the UI. The
 * placeholder says what is actually searched.
 */
import type { CommitLogEntry } from '../shared/types';

export const HISTORY_PAGE_SIZE = 60;
export const HISTORY_PAGE_MAX = 400;

export interface HistoryFilter {
  /** Free text matched against the subject, the body and the hash prefix. */
  query: string;
  /** Author name, or `''` for every author. */
  author: string;
  /** `all`, or a relative window ending now. */
  since: HistorySince;
}

export type HistorySince = 'all' | 'today' | 'week' | 'month';

export const EMPTY_HISTORY_FILTER: HistoryFilter = { query: '', author: '', since: 'all' };

const DAY = 24 * 60 * 60 * 1000;

export function sinceMillis(since: HistorySince, now: number): number {
  switch (since) {
    case 'today': {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      return start.getTime();
    }
    case 'week':
      return now - 7 * DAY;
    case 'month':
      return now - 30 * DAY;
    default:
      return 0;
  }
}

/** Whether any filter narrows the list — the caller shows a "clear" affordance. */
export function isHistoryFiltered(filter: HistoryFilter): boolean {
  return filter.query.trim().length > 0 || filter.author !== '' || filter.since !== 'all';
}

export function matchesHistoryFilter(
  entry: CommitLogEntry,
  filter: HistoryFilter,
  now: number,
): boolean {
  if (filter.author && entry.author !== filter.author) return false;
  if (filter.since !== 'all') {
    const at = new Date(entry.date).getTime();
    if (Number.isNaN(at) || at < sinceMillis(filter.since, now)) return false;
  }
  const query = filter.query.trim().toLowerCase();
  if (!query) return true;
  // Hash search is prefix-only: a full SHA typed into the box should find its
  // commit even though only the short hash is displayed.
  if (entry.hash.toLowerCase().startsWith(query)) return true;
  if (entry.shortHash.toLowerCase().startsWith(query)) return true;
  return (
    entry.subject.toLowerCase().includes(query) ||
    entry.body.toLowerCase().includes(query) ||
    entry.author.toLowerCase().includes(query)
  );
}

export function filterHistory(
  entries: readonly CommitLogEntry[],
  filter: HistoryFilter,
  now: number = Date.now(),
): CommitLogEntry[] {
  if (!isHistoryFiltered(filter)) return entries.slice();
  return entries.filter((entry) => matchesHistoryFilter(entry, filter, now));
}

/** Distinct author names, in first-seen order (newest commit first). */
export function listAuthors(entries: readonly CommitLogEntry[]): string[] {
  const seen = new Set<string>();
  const authors: string[] = [];
  for (const entry of entries) {
    if (seen.has(entry.author)) continue;
    seen.add(entry.author);
    authors.push(entry.author);
  }
  return authors;
}

/** Branch/tag rows for the left column, with the current one marked. */
export interface RefRow {
  name: string;
  kind: 'branch' | 'remote' | 'tag';
  current: boolean;
  /** Commit subject, when the ref list carries one. */
  subject?: string;
}

export interface RefGroup {
  id: 'local' | 'remote' | 'tags';
  title: string;
  rows: RefRow[];
}

/**
 * Group refs for display.
 *
 * Local branches always render (an interior git flow branch can be empty after
 * a fresh clone), remote branches and tags only when they exist — an empty
 * "标签 (0)" header is noise in a narrow sidebar.
 */
export function buildRefGroups(input: {
  branches: readonly { name: string; current: boolean; remote: boolean; lastCommitSubject?: string }[];
  tags: readonly { name: string; subject?: string }[];
}): RefGroup[] {
  const local: RefRow[] = [];
  const remote: RefRow[] = [];
  const sortedBranches = input.branches.slice().sort((a, b) => {
    if (a.current !== b.current) return a.current ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  for (const branch of sortedBranches) {
    const row: RefRow = {
      name: branch.name,
      kind: branch.remote ? 'remote' : 'branch',
      current: branch.current,
      subject: branch.lastCommitSubject,
    };
    (branch.remote ? remote : local).push(row);
  }

  const groups: RefGroup[] = [{ id: 'local', title: '本地', rows: local }];
  if (remote.length > 0) groups.push({ id: 'remote', title: '远程', rows: remote });
  if (input.tags.length > 0) {
    groups.push({
      id: 'tags',
      title: '标签',
      rows: input.tags.map((tag) => ({
        name: tag.name,
        kind: 'tag' as const,
        current: false,
        subject: tag.subject,
      })),
    });
  }
  return groups;
}

/** The ref the history currently follows: `HEAD` unless a row was picked. */
export function refKeyOf(row: RefRow): string {
  return `${row.kind}:${row.name}`;
}
