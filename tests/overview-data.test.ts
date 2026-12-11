import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  getCommitFileDiff,
  getCommitSummary,
  getLog,
  listTags,
  parseCommitRefs,
  parseNameStatusZ,
  parseNumstatZ,
  runGit,
} from '../src/shared/git.js';

const tempDirs: string[] = [];

function tempDir(prefix: string): string {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  tempDirs.push(dir);
  return dir;
}

async function createRepo(): Promise<string> {
  const dir = tempDir('agy-git-overview-');
  await runGit(dir, ['init', '-b', 'main']);
  await runGit(dir, ['config', 'user.name', 'Test User']);
  await runGit(dir, ['config', 'user.email', 'test@example.com']);
  return dir;
}

async function commitAll(repo: string, message: string): Promise<void> {
  await runGit(repo, ['add', '-A']);
  await runGit(repo, ['commit', '-qm', message]);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('commit log decoration', () => {
  it('reports parents so the graph can draw a merge', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
    await commitAll(repo, 'base');

    await runGit(repo, ['checkout', '-q', '-b', 'feat']);
    fs.writeFileSync(path.join(repo, 'b.txt'), 'feat\n');
    await commitAll(repo, 'feat work');

    await runGit(repo, ['checkout', '-q', 'main']);
    fs.writeFileSync(path.join(repo, 'c.txt'), 'main\n');
    await commitAll(repo, 'main work');
    await runGit(repo, ['merge', '-q', '--no-ff', 'feat', '-m', 'merge feat']);

    const logs = await getLog(repo, 10);
    expect(logs[0]?.subject).toBe('merge feat');
    expect(logs[0]?.parents).toHaveLength(2);
    // The root commit has no parent at all — not an empty string entry.
    const root = logs[logs.length - 1];
    expect(root?.parents).toEqual([]);
  });

  it('splits the branch, remote and tag decorations', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
    await commitAll(repo, 'base');
    await runGit(repo, ['tag', 'v1.0.0']);
    await runGit(repo, ['remote', 'add', 'origin', 'https://example.invalid/x.git']);
    // Track a remote branch without touching the network: write the ref by hand.
    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    await runGit(repo, ['update-ref', 'refs/remotes/origin/main', head]);

    const logs = await getLog(repo, 5);
    const refs = logs[0]?.refs ?? [];
    expect(refs.find((r) => r.kind === 'branch' && r.name === 'main')?.current).toBe(true);
    expect(refs.some((r) => r.kind === 'remote' && r.name === 'origin/main')).toBe(true);
    expect(refs.some((r) => r.kind === 'tag' && r.name === 'v1.0.0')).toBe(true);
  });

  it('parses decorations without inventing kinds', () => {
    // `HEAD` alone is a detached head, not a branch named HEAD.
    expect(parseCommitRefs('HEAD')).toEqual([{ name: 'HEAD', kind: 'head', current: true }]);
    expect(parseCommitRefs('HEAD -> main')).toEqual([
      { name: 'main', kind: 'branch', current: true },
    ]);
    expect(parseCommitRefs('tag: v2, origin/dev')).toEqual([
      { name: 'v2', kind: 'tag', current: false },
      { name: 'origin/dev', kind: 'remote', current: false },
    ]);
    expect(parseCommitRefs('')).toEqual([]);
  });

  it('lists tags with the commit they point at', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
    await commitAll(repo, 'base');
    await runGit(repo, ['tag', 'v0.1.0', '-m', 'first release']);

    const tags = await listTags(repo);
    const headShort = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    expect(tags.map((t) => t.name)).toContain('v0.1.0');
    expect(tags[0]?.hash).toBe(headShort);
  });
});

describe('commit file summary', () => {
  it('counts additions and deletions per file', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\ntwo\n');
    await commitAll(repo, 'base');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one changed\ntwo\nthree\n');
    fs.writeFileSync(path.join(repo, 'new.txt'), 'fresh\n');
    await commitAll(repo, 'change');

    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    const summary = await getCommitSummary(repo, head);

    expect(summary.files.map((f) => f.path).sort()).toEqual(['a.txt', 'new.txt']);
    const a = summary.files.find((f) => f.path === 'a.txt');
    expect(a?.status).toBe('M');
    expect(a?.additions).toBe(2);
    expect(a?.deletions).toBe(1);
    expect(summary.files.find((f) => f.path === 'new.txt')?.status).toBe('A');
    expect(summary.additions).toBe(3);
    expect(summary.deletions).toBe(1);
  });

  it('handles the root commit, which plain `git show --numstat` omits', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'root.txt'), 'a\nb\n');
    await commitAll(repo, 'root');
    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();

    const summary = await getCommitSummary(repo, head);
    expect(summary.files).toHaveLength(1);
    expect(summary.files[0]?.status).toBe('A');
    expect(summary.additions).toBe(2);
  });

  it('reports a merge against its first parent instead of an empty diff', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
    await commitAll(repo, 'base');
    await runGit(repo, ['checkout', '-q', '-b', 'feat']);
    fs.writeFileSync(path.join(repo, 'feature.txt'), 'feat\n');
    await commitAll(repo, 'feat work');
    await runGit(repo, ['checkout', '-q', 'main']);
    fs.writeFileSync(path.join(repo, 'main.txt'), 'main\n');
    await commitAll(repo, 'main work');
    await runGit(repo, ['merge', '-q', '--no-ff', 'feat', '-m', 'merge feat']);

    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    const summary = await getCommitSummary(repo, head);
    expect(summary.files.map((f) => f.path)).toEqual(['feature.txt']);
  });

  it('keeps a rename as one entry and flags binary files', async () => {
    const repo = await createRepo();
    fs.mkdirSync(path.join(repo, 'src'));
    fs.writeFileSync(path.join(repo, 'src/a.txt'), 'content\n');
    await commitAll(repo, 'base');
    await runGit(repo, ['mv', 'src/a.txt', 'src/b.txt']);
    fs.writeFileSync(path.join(repo, 'blob.bin'), Buffer.from([0, 1, 2, 3]));
    await commitAll(repo, 'rename and binary');

    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    const summary = await getCommitSummary(repo, head);
    const renamed = summary.files.find((f) => f.path === 'src/b.txt');
    expect(renamed?.status).toBe('R');
    expect(renamed?.origPath).toBe('src/a.txt');
    expect(summary.hasBinary).toBe(true);
    // The binary entry contributes no line counts.
    expect(summary.files.find((f) => f.path === 'blob.bin')?.additions).toBeNull();
  });

  it('rejects a hash that is not a hash', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
    await commitAll(repo, 'base');
    await expect(getCommitSummary(repo, 'HEAD; rm -rf /')).rejects.toThrow();
  });
});

describe('single file inside a commit', () => {
  it('returns only the requested file', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'bee\n');
    await commitAll(repo, 'base');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one changed\n');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'bee changed\n');
    await commitAll(repo, 'change both');

    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    const diff = await getCommitFileDiff(repo, head, { path: 'a.txt' });
    expect(diff).toContain('a.txt');
    expect(diff).toContain('+one changed');
    expect(diff).not.toContain('b.txt');
  });

  it('includes both sides of a rename when given both paths', async () => {
    const repo = await createRepo();
    fs.mkdirSync(path.join(repo, 'src'));
    fs.writeFileSync(path.join(repo, 'src/a.txt'), 'content\n');
    await commitAll(repo, 'base');
    await runGit(repo, ['mv', 'src/a.txt', 'src/b.txt']);
    await commitAll(repo, 'rename');

    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    const diff = await getCommitFileDiff(repo, head, { path: 'src/b.txt', origPath: 'src/a.txt' });
    expect(diff).toContain('rename from src/a.txt');
    expect(diff).toContain('rename to src/b.txt');
  });

  it('explains an empty patch instead of rendering a blank pane', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'one\n');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'bee\n');
    await commitAll(repo, 'base');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'two\n');
    await commitAll(repo, 'only a changed');

    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    // b.txt exists but the commit did not touch it: an empty patch, not an error.
    const diff = await getCommitFileDiff(repo, head, { path: 'b.txt' });
    expect(diff).toContain('没有文本差异');
  });

  it('diffs a root commit against the empty tree', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'root.txt'), 'a\nb\n');
    await commitAll(repo, 'root');
    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    const diff = await getCommitFileDiff(repo, head, { path: 'root.txt' });
    expect(diff).toContain('+a');
    expect(diff).toContain('+b');
  });
});
describe('numstat / name-status token streams', () => {
  const NUL = String.fromCharCode(0);

  function joinTokens(tokens: string[]): string {
    return tokens.join(NUL);
  }

  it('reads a rename whose path field is empty', () => {
    // numstat prints `add\tdel\t<path>` and, for a rename, an EMPTY path field
    // followed by the old and new path as separate NUL tokens.
    const stdout = joinTokens([
      ['1', '1', 'a.txt'].join('\t'),
      ['-', '-', 'bin.dat'].join('\t'),
      ['0', '0', ''].join('\t'),
      'old/x.txt',
      'new/x.txt',
      '',
    ]);
    expect(parseNumstatZ(stdout)).toEqual([
      { path: 'a.txt', additions: 1, deletions: 1 },
      { path: 'bin.dat', additions: null, deletions: null },
      { path: 'new/x.txt', origPath: 'old/x.txt', additions: 0, deletions: 0 },
    ]);
  });

  it('maps both sides of a rename to the rename status', () => {
    const statuses = parseNameStatusZ(
      joinTokens(['M', 'a.txt', 'R100', 'old/x.txt', 'new/x.txt', '']),
    );
    expect(statuses.get('a.txt')).toBe('M');
    expect(statuses.get('new/x.txt')).toBe('R');
    expect(statuses.get('old/x.txt')).toBe('R');
  });
});
