import { describe, expect, it } from 'vitest';
import {
  EMPTY_HISTORY_FILTER,
  buildRefGroups,
  filterHistory,
  isHistoryFiltered,
  listAuthors,
  matchesHistoryFilter,
  sinceMillis,
} from '../src/ui/history';
import type { CommitLogEntry } from '../src/shared/types';

const NOW = Date.UTC(2026, 11, 11, 12, 0, 0);

const entry = (overrides: Partial<CommitLogEntry> = {}): CommitLogEntry => ({
  hash: 'a'.repeat(40),
  shortHash: 'aaaaaaa',
  author: 'zhaoliang',
  date: new Date(NOW - 60 * 60 * 1000).toISOString(),
  subject: 'fix: 修复提交列表',
  body: '',
  parents: [],
  refs: [],
  ...overrides,
});

describe('history filter', () => {
  it('matches the subject, the body, the author and the hash prefix', () => {
    const target = entry({
      hash: 'deadbeef'.padEnd(40, '0'),
      shortHash: 'deadbee',
      subject: 'feat: 新增总览',
      body: 'Antigravity-Session: xyz',
    });
    expect(matchesHistoryFilter(target, { ...EMPTY_HISTORY_FILTER, query: '总览' }, NOW)).toBe(true);
    expect(matchesHistoryFilter(target, { ...EMPTY_HISTORY_FILTER, query: 'session' }, NOW)).toBe(
      true,
    );
    expect(matchesHistoryFilter(target, { ...EMPTY_HISTORY_FILTER, query: 'deadb' }, NOW)).toBe(
      true,
    );
    expect(matchesHistoryFilter(target, { ...EMPTY_HISTORY_FILTER, query: 'nope' }, NOW)).toBe(
      false,
    );
  });

  it('restricts to one author', () => {
    const list = [entry({ author: 'a' }), entry({ author: 'b' })];
    expect(filterHistory(list, { ...EMPTY_HISTORY_FILTER, author: 'b' }, NOW)).toHaveLength(1);
  });

  it('drops commits older than the selected window', () => {
    // 20 days back: inside the month window, outside the week window.
    const old = entry({ date: new Date(NOW - 20 * 24 * 60 * 60 * 1000).toISOString() });
    expect(sinceMillis('month', NOW)).toBeGreaterThan(0);
    expect(filterHistory([old], { ...EMPTY_HISTORY_FILTER, since: 'week' }, NOW)).toEqual([]);
    expect(filterHistory([old], { ...EMPTY_HISTORY_FILTER, since: 'month' }, NOW)).toHaveLength(1);
  });

  it('keeps an unparseable date out of a bounded window rather than showing it', () => {
    const broken = entry({ date: 'not-a-date' });
    expect(filterHistory([broken], { ...EMPTY_HISTORY_FILTER, since: 'week' }, NOW)).toEqual([]);
    expect(filterHistory([broken], EMPTY_HISTORY_FILTER, NOW)).toHaveLength(1);
  });

  it('returns an unchanged copy when nothing is filtered', () => {
    const list = [entry(), entry({ hash: 'b'.repeat(40) })];
    const result = filterHistory(list, EMPTY_HISTORY_FILTER, NOW);
    // A copy, so callers cannot mutate the loaded page through it.
    expect(result).not.toBe(list);
    expect(result).toEqual(list);
    expect(isHistoryFiltered(EMPTY_HISTORY_FILTER)).toBe(false);
  });

  it('reports a query of only spaces as unfiltered', () => {
    expect(isHistoryFiltered({ ...EMPTY_HISTORY_FILTER, query: '   ' })).toBe(false);
  });

  it('lists authors newest-first without duplicates', () => {
    expect(
      listAuthors([entry({ author: 'a' }), entry({ author: 'b' }), entry({ author: 'a' })]),
    ).toEqual(['a', 'b']);
  });
});

describe('ref groups', () => {
  const branches = [
    { name: 'develop', current: false, remote: false },
    { name: 'main', current: true, remote: false },
    { name: 'origin/main', current: false, remote: true },
  ];

  it('puts the current branch first and groups by kind', () => {
    const groups = buildRefGroups({ branches, tags: [] });
    expect(groups.map((group) => group.id)).toEqual(['local', 'remote']);
    expect(groups[0]?.rows.map((row) => row.name)).toEqual(['main', 'develop']);
    expect(groups[0]?.rows[0]?.current).toBe(true);
  });

  it('only adds the tag group when there are tags', () => {
    expect(buildRefGroups({ branches, tags: [] })).toHaveLength(2);
    const withTags = buildRefGroups({ branches, tags: [{ name: 'v1.0.0' }] });
    expect(withTags.map((group) => group.id)).toEqual(['local', 'remote', 'tags']);
    expect(withTags[2]?.rows[0]).toMatchObject({ name: 'v1.0.0', kind: 'tag' });
  });

  it('keeps the local group even for an empty repository', () => {
    const groups = buildRefGroups({ branches: [], tags: [] });
    expect(groups).toHaveLength(1);
    expect(groups[0]?.rows).toEqual([]);
  });
});
