import { describe, expect, it } from 'vitest';
import type { GitFileEntry } from '../src/shared/types';
import {
  buildChangeRows,
  changeStatusClass,
  changeStatusLetter,
  dirKey,
  groupChanges,
  groupSelectionState,
  groupSessions,
  normalizeViewMode,
  rowIndent,
} from '../src/ui/changes-tree';

function entry(
  path: string,
  patch: Partial<GitFileEntry> = {},
): GitFileEntry {
  return {
    path,
    indexStatus: ' ',
    workTreeStatus: 'M',
    staged: false,
    unstaged: true,
    untracked: false,
    conflicted: false,
    statusCode: 'M',
    ...patch,
  };
}

const flat = (files: GitFileEntry[], opts = {}) =>
  buildChangeRows(groupChanges(files), { view: 'flat', ...opts });

const tree = (files: GitFileEntry[], opts = {}) =>
  buildChangeRows(groupChanges(files), { view: 'tree', ...opts });

describe('groupChanges', () => {
  it('always returns every group, even when empty', () => {
    // The staged header must stay on screen at (0): "nothing is staged" is
    // information, and a disappearing header reads as a rendering bug.
    const groups = groupChanges([entry('a.ts')]);
    expect(groups.map((g) => g.key)).toEqual(['conflict', 'staged', 'unstaged', 'untracked']);
    expect(groups.map((g) => g.files.length)).toEqual([0, 0, 1, 0]);
  });

  it('routes each file to exactly one group, conflicts first', () => {
    const files = [
      entry('staged.ts', { staged: true, indexStatus: 'M' }),
      entry('loose.ts'),
      entry('new.ts', { untracked: true, unstaged: true, statusCode: '?' }),
      entry('both.ts', { conflicted: true, staged: false, unstaged: false }),
    ];
    const byKey = new Map(groupChanges(files).map((g) => [g.key, g.files.map((f) => f.path)]));
    expect(byKey.get('conflict')).toEqual(['both.ts']);
    expect(byKey.get('staged')).toEqual(['staged.ts']);
    expect(byKey.get('unstaged')).toEqual(['loose.ts']);
    expect(byKey.get('untracked')).toEqual(['new.ts']);
    expect(new Set([...byKey.values()].flat()).size).toBe(files.length);
  });

  it('sorts each group by path so a refresh does not reshuffle rows', () => {
    const files = [entry('z.ts'), entry('a.ts'), entry('m/b.ts')];
    expect(groupChanges(files)[2]!.files.map((f) => f.path)).toEqual(['a.ts', 'm/b.ts', 'z.ts']);
  });
});

describe('buildChangeRows', () => {
  it('emits a header per group and folds its rows when collapsed', () => {
    const files = [entry('src/a.ts'), entry('b.ts')];
    const open = flat(files);
    // Only the two status groups that always render: the fixture has no
    // conflict and no untracked file, so those headers are not drawn.
    expect(open.filter((r) => r.kind === 'head').map((r) => r.group)).toEqual([
      'staged',
      'unstaged',
    ]);
    expect(open.filter((r) => r.kind === 'file').map((r) => r.group)).toHaveLength(2);

    const collapsed = flat(files, { collapsedGroups: new Set(['unstaged']) });
    expect(collapsed.filter((r) => r.kind === 'head')).toHaveLength(2);
    expect(collapsed.filter((r) => r.kind === 'file')).toHaveLength(0);
  });

  it('keeps the two empty headers that carry information, drops the rest', () => {
    // "Nothing is staged" is worth a row: it is the difference between a repo
    // where committing is one click away and one where it is not. An empty
    // conflicts/untracked header says nothing, so it is not drawn at all.
    const rows = flat([entry('a.ts')]);
    const heads = rows.filter((r) => r.kind === 'head');
    expect(heads.map((r) => r.group)).toEqual(['staged', 'unstaged']);
    expect(heads.map((r) => r.count)).toEqual([0, 1]);
    expect(rows.filter((r) => r.kind === 'file')).toHaveLength(1);
  });

  it('draws every empty header when the caller asks for them', () => {
    const rows = buildChangeRows(groupChanges([entry('a.ts')]), {
      view: 'flat',
      keepEmptyGroups: new Set(['conflict', 'staged', 'unstaged', 'untracked']),
    });
    expect(rows.filter((r) => r.kind === 'head')).toHaveLength(4);
  });

  it('builds a directory tree that folds single-child chains', () => {
    const files = [
      entry('src/client/ui/a.ts'),
      entry('src/client/ui/b.ts'),
      entry('src/server/tools.ts'),
      entry('top.md'),
    ];
    const rows = tree(files).filter((r) => r.kind !== 'head');
    // `src` is not a single-child chain (client + server), so it stays whole;
    // `client/ui` folds into one row.
    const dirs = rows.filter((r) => r.kind === 'dir').map((r) => (r as { path: string }).path);
    expect(dirs).toEqual(['src', 'src/client/ui', 'src/server']);
    const names = rows.filter((r) => r.kind === 'dir').map((r) => (r as { name: string }).name);
    expect(names).toEqual(['src', 'client/ui', 'server']);
  });

  it('gives a directory row every descendant file, never a bare prefix', () => {
    // `git add src` would recursively stage files the row never displayed;
    // directory actions must name only the change entries that exist.
    const files = [entry('src/a.ts'), entry('src/deep/b.ts'), entry('other.ts')];
    const rows = tree(files);
    const src = rows.find((r) => r.kind === 'dir' && r.path === 'src');
    expect(src && src.kind === 'dir' && src.files.map((f) => f.path)).toEqual([
      'src/a.ts',
      'src/deep/b.ts',
    ]);
  });

  it('collapses a directory by its group-scoped key', () => {
    const files = [entry('src/a.ts'), entry('src/b.ts')];
    const collapsedDirs = new Set([dirKey('unstaged', 'src/a.ts'.split('/')[0]!)]);
    const rows = tree(files, { collapsedDirs });
    const paths = rows.filter((r) => r.kind === 'file').map((r) => (r as { file: GitFileEntry }).file.path);
    // `src` folds only after its single file chain is consumed: `src/a.ts` and
    // `src/b.ts` share `src`, so `src` is a real directory row and folding it
    // hides both files.
    expect(paths.filter((p) => p.startsWith('src/'))).toEqual([]);
  });

  it('indents by depth so the tree reads as nesting', () => {
    // Two files keep `deep` from folding into the `src/deep/a.ts` chain, so the
    // fixture really has three nesting levels to indent.
    const files = [entry('src/deep/a.ts'), entry('src/deep/b.ts')];
    const rows = tree(files).filter((r) => r.kind !== 'head');
    const depths = rows.map((r) => r.depth);
    expect(depths).toEqual([0, 1, 1]);
    expect(new Set([rowIndent(0), rowIndent(1), rowIndent(2)]).size).toBe(3);
  });

  it('keeps flat mode free of directory rows', () => {
    const files = [entry('src/deep/a.ts'), entry('b.ts')];
    const rows = flat(files).filter((r) => r.kind !== 'head');
    expect(rows.every((r) => r.kind === 'file')).toBe(true);
    expect(rows).toHaveLength(2);
  });
});

describe('changeStatusLetter / changeStatusClass', () => {
  it('labels untracked and conflicted files distinctly from a modification', () => {
    expect(changeStatusLetter(entry('a.ts'))).toBe('M');
    expect(changeStatusClass(entry('a.ts', { untracked: true }))).toMatch(/untracked/);
    expect(changeStatusClass(entry('a.ts', { conflicted: true }))).toMatch(/conflict/);
    expect(changeStatusLetter(entry('a.ts', { untracked: true }))).toBe('U');
    expect(changeStatusLetter(entry('a.ts', { conflicted: true }))).toBe('!');

    const deleted = entry('a.ts', { staged: true, indexStatus: 'D', workTreeStatus: ' ' });
    expect(changeStatusClass(deleted)).toMatch(/deleted/);
    const added = entry('a.ts', { staged: true, indexStatus: 'A', workTreeStatus: ' ' });
    expect(changeStatusClass(added)).toMatch(/added/);
  });

  it('names both sides when a file changed in the index and the worktree', () => {
    // Reporting only the index half would hide a worktree edit that the row's
    // discard action can still destroy.
    const both = entry('a.ts', { staged: true, indexStatus: 'M', workTreeStatus: 'M' });
    expect(changeStatusLetter(both)).toBe('MM');
    const addedThenEdited = entry('a.ts', { staged: true, indexStatus: 'A', workTreeStatus: 'M' });
    expect(changeStatusLetter(addedThenEdited)).toBe('AM');
  });

  it('colours a two-sided change by its newest side', () => {
    const deletedInWorktree = entry('a.ts', {
      staged: true,
      indexStatus: 'M',
      workTreeStatus: 'D',
      unstaged: true,
    });
    expect(changeStatusClass(deletedInWorktree)).toMatch(/deleted/);
  });

  it('reports the single side when only one side changed', () => {
    expect(
      changeStatusLetter(entry('a.ts', { staged: true, indexStatus: 'M', workTreeStatus: ' ' })),
    ).toBe('M');
    expect(
      changeStatusLetter(entry('a.ts', { staged: false, indexStatus: ' ', workTreeStatus: 'M' })),
    ).toBe('M');
  });

  it('always returns a class with the shared base, so colour never stands alone', () => {
    for (const file of [
      entry('a.ts'),
      entry('b.ts', { untracked: true }),
      entry('c.ts', { conflicted: true }),
      entry('d.ts', { staged: true, indexStatus: 'R' }),
    ]) {
      expect(changeStatusClass(file).split(' ')).toContain('change-status');
      expect(changeStatusLetter(file)).not.toBe('');
    }
  });
});

describe('normalizeViewMode', () => {
  it('falls back to tree for anything unknown', () => {
    expect(normalizeViewMode(null)).toBe('tree');
    expect(normalizeViewMode('flat')).toBe('flat');
    expect(normalizeViewMode('tree')).toBe('tree');
    expect(normalizeViewMode('bogus')).toBe('tree');
  });
});

describe('groupSessions', () => {
  it('turns attribution into groups with a session-scoped key', () => {
    const groups = groupSessions([
      {
        conversationId: 'c1',
        title: 'Refactor panel',
        subtitle: '3 个文件',
        isCurrent: true,
        isUnassigned: false,
        updatedAt: '2026-01-01T00:00:00.000Z',
        files: [],
      },
      {
        conversationId: 'unassigned',
        title: '未归属改动',
        isCurrent: false,
        isUnassigned: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
        files: [],
      },
    ]);
    // A group with no files is not a group: rendering an empty "session" that
    // owns nothing is exactly the contradictory empty state this replaced.
    expect(groups).toHaveLength(0);

    const filled = groupSessions([
      {
        conversationId: 'c1',
        title: 'Refactor panel',
        isCurrent: true,
        isUnassigned: false,
        updatedAt: '2026-01-01T00:00:00.000Z',
        files: [{ ...entry('src/a.ts'), sharedWith: [], tools: [] }],
      },
    ]);
    expect(filled[0]!.key).toBe('session:c1');
    expect(filled[0]!.title).toBe('当前会话 · Refactor panel');
    expect(filled[0]!.current).toBe(true);
    expect(filled[0]!.actions).toBe('session');
  });
});

describe('groupSelectionState', () => {
  const files = [entry('a.ts'), entry('b.ts')];
  it('distinguishes none, some and all', () => {
    expect(groupSelectionState(files, new Set())).toBe('none');
    expect(groupSelectionState(files, new Set(['a.ts']))).toBe('some');
    expect(groupSelectionState(files, new Set(['a.ts', 'b.ts']))).toBe('all');
    expect(groupSelectionState([], new Set(['a.ts']))).toBe('none');
  });
});
