import { describe, expect, it } from 'vitest';
import {
  COMMIT_TREE_FLAT_LIMIT,
  allTreeDirs,
  buildCommitTree,
  commitStatusClass,
  formatLineCounts,
} from '../src/ui/commit-tree';
import type { CommitFileEntry } from '../src/shared/types';

const file = (path: string, status = 'M', additions: number | null = 1, deletions: number | null = 0): CommitFileEntry => ({
  path,
  status,
  additions,
  deletions,
});

describe('commit file tree', () => {
  it('orders directories before files and nests by depth', () => {
    const rows = buildCommitTree([file('README.md'), file('src/a.ts'), file('src/b.ts')]);
    expect(rows.map((row) => `${row.kind}:${row.path}@${row.depth}`)).toEqual([
      'dir:src@0',
      'file:src/a.ts@1',
      'file:src/b.ts@1',
      'file:README.md@0',
    ]);
  });

  it('folds a single-child directory chain into one row', () => {
    const rows = buildCommitTree([file('src/client/ui/Button.tsx')]);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.path).toBe('src/client/ui');
    // The folded label is what the row shows; the path stays complete for the
    // collapse key and for anything that opens the file.
    expect(rows[0]?.name).toBe('src/client/ui');
    expect(rows[1]?.depth).toBe(1);
  });

  it('stops folding when a directory also holds files', () => {
    const rows = buildCommitTree([file('src/a.ts'), file('src/client/ui/Button.tsx')]);
    expect(rows[0]?.path).toBe('src');
    // `client` -> `ui` is still a one-child chain below `src`, labelled
    // relative to its parent row so the indentation is not repeated in text.
    expect(rows[1]?.path).toBe('src/client/ui');
    expect(rows[1]?.name).toBe('client/ui');
    expect(rows[1]?.depth).toBe(1);
  });

  it('hides children of a collapsed directory but keeps its row', () => {
    const files = [file('src/a.ts'), file('src/b.ts')];
    const rows = buildCommitTree(files, new Set(['src']));
    expect(rows.map((row) => row.path)).toEqual(['src']);
    // The directory still knows it has descendants: expand must come back.
    expect(allTreeDirs(files)).toEqual(['src']);
  });

  it('sorts deletions before modifications before additions', () => {
    const rows = buildCommitTree([
      file('z-new.ts', 'A'),
      file('m-mod.ts', 'M'),
      file('a-del.ts', 'D'),
    ]);
    expect(rows.map((row) => row.path)).toEqual(['a-del.ts', 'm-mod.ts', 'z-new.ts']);
  });

  it('falls back to a flat list for a very large commit', () => {
    const files = Array.from({ length: COMMIT_TREE_FLAT_LIMIT + 5 }, (_, i) =>
      file(`dir${i % 3}/nested/file${i}.ts`),
    );
    const rows = buildCommitTree(files);
    expect(rows).toHaveLength(files.length);
    expect(rows.every((row) => row.kind === 'file' && row.depth === 0)).toBe(true);
    expect(rows[0]?.name).toBe(rows[0]?.path);
  });

  it('returns nothing for a commit with no files', () => {
    expect(buildCommitTree([])).toEqual([]);
  });
});

describe('commit row formatting', () => {
  it('prints only the non-zero side of a line count', () => {
    expect(formatLineCounts(3, 0)).toBe('+3');
    expect(formatLineCounts(0, 2)).toBe('−2');
    expect(formatLineCounts(3, 2)).toBe('+3 −2');
    expect(formatLineCounts(0, 0)).toBe('0');
    expect(formatLineCounts(null, null)).toBe('二进制');
  });

  it('maps status codes to their badge class', () => {
    expect(commitStatusClass('A')).toContain('added');
    expect(commitStatusClass('D')).toContain('deleted');
    expect(commitStatusClass('R')).toContain('renamed');
    expect(commitStatusClass('M')).toContain('modified');
    // An unknown code must still get a defined class, never `undefined`.
    expect(commitStatusClass('Z')).toContain('modified');
  });
});
