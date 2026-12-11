import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getChangeStats, getRepoStatus, runGit } from '../src/shared/git.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

async function repo(options: { commit?: boolean } = {}): Promise<string> {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-stats-')));
  tempDirs.push(dir);
  await runGit(dir, ['init', '-b', 'main']);
  await runGit(dir, ['config', 'user.name', 'Test User']);
  await runGit(dir, ['config', 'user.email', 'test@example.com']);
  fs.writeFileSync(path.join(dir, 'a.txt'), 'one\ntwo\n');
  if (options.commit !== false) {
    await runGit(dir, ['add', '-A']);
    await runGit(dir, ['commit', '-qm', 'base']);
  }
  return dir;
}

async function statsFor(dir: string) {
  return getChangeStats(dir, (await getRepoStatus(dir)).files);
}

/**
 * The stats bar shows line totals, and a wrong total is worse than no total:
 * these pin the two-diff rule (index vs HEAD, worktree vs index) and the
 * bounded untracked scan.
 */
describe('change stats', () => {
  it('counts a worktree-only edit once', async () => {
    const dir = await repo();
    fs.writeFileSync(path.join(dir, 'a.txt'), 'one\nchanged\n');
    const stats = await statsFor(dir);
    expect(stats.additions).toBe(1);
    expect(stats.deletions).toBe(1);
    expect(stats.hasBinary).toBe(false);
    expect(stats.partial).toBe(false);
  });

  it('sums the staged and worktree sides of a file changed on both', async () => {
    const dir = await repo();
    fs.writeFileSync(path.join(dir, 'a.txt'), 'one\nstaged\n');
    await runGit(dir, ['add', 'a.txt']);
    fs.writeFileSync(path.join(dir, 'a.txt'), 'one\nstaged\nloose\n');

    const stats = await statsFor(dir);
    // staged: +1 -1, worktree: +1 -0 → a single HEAD..worktree diff would
    // report only +2 -1 and silently drop the staged snapshot's own line.
    expect(stats.additions).toBe(2);
    expect(stats.deletions).toBe(1);
  });

  it('counts untracked files by their line total', async () => {
    const dir = await repo();
    fs.writeFileSync(path.join(dir, 'new.md'), '# one\n\ntwo\n');
    const stats = await statsFor(dir);
    expect(stats.additions).toBe(3);
    expect(stats.hasBinary).toBe(false);
  });

  it('flags binaries without inventing a line count', async () => {
    const dir = await repo();
    fs.writeFileSync(path.join(dir, 'blob.bin'), Buffer.from([0, 1, 2, 3]));
    const stats = await statsFor(dir);
    expect(stats.hasBinary).toBe(true);
    expect(stats.additions).toBe(0);
  });

  it('counts a file staged on an unborn HEAD', async () => {
    // `git diff --cached` with no HEAD exits 128; the empty-tree form is what
    // makes the very first commit show any numbers at all.
    const dir = await repo({ commit: false });
    fs.writeFileSync(path.join(dir, 'a.txt'), 'one\ntwo\nthree\n');
    await runGit(dir, ['add', 'a.txt']);
    const stats = await statsFor(dir);
    expect(stats.additions).toBe(3);
    expect(stats.deletions).toBe(0);
  });

  it('reports the newest mtime among the changed paths', async () => {
    const dir = await repo();
    const file = path.join(dir, 'a.txt');
    fs.writeFileSync(file, 'one\nchanged\n');
    const mtime = new Date('2026-05-01T10:00:00.000Z');
    fs.utimesSync(file, mtime, mtime);

    const stats = await statsFor(dir);
    expect(stats.lastChangeAt).toBe(mtime.toISOString());
  });

  it('omits the timestamp on a clean tree', async () => {
    const dir = await repo();
    const stats = await statsFor(dir);
    expect(stats.lastChangeAt).toBeUndefined();
    expect(stats.additions).toBe(0);
    expect(stats.deletions).toBe(0);
  });

  it('does not count an untracked directory as a file', async () => {
    const dir = await repo();
    // A nested repository appears in status as a directory entry; reading it
    // as a text file would throw EISDIR and blank the whole refresh.
    fs.mkdirSync(path.join(dir, 'nested'));
    fs.writeFileSync(path.join(dir, 'nested', 'x.txt'), 'a\nb\n');
    const stats = await statsFor(dir);
    expect(stats.additions).toBeGreaterThanOrEqual(2);
    expect(stats.partial).toBe(false);
  });
});
