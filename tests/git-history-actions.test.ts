import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createTag,
  getRepoStatus,
  previewResetLoss,
  resetToCommit,
  revertCommit,
  runGit,
} from '../src/shared/git.js';

const tempDirs: string[] = [];

function tempDir(prefix: string): string {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  tempDirs.push(dir);
  return dir;
}

async function createRepo(): Promise<string> {
  const dir = tempDir('agy-git-write-');
  await runGit(dir, ['init', '-b', 'main']);
  await runGit(dir, ['config', 'user.name', 'Test User']);
  await runGit(dir, ['config', 'user.email', 'test@example.com']);
  return dir;
}

async function commitAll(repo: string, message: string): Promise<string> {
  await runGit(repo, ['add', '-A']);
  await runGit(repo, ['commit', '-qm', message]);
  return (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
}

async function headSubject(repo: string): Promise<string> {
  return (await runGit(repo, ['log', '-1', '--format=%s'])).stdout.trim();
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('revert commit', () => {
  it('adds a revert commit for the targeted change', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'v1\n');
    await commitAll(repo, 'c1');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'v2\n');
    const target = await commitAll(repo, 'change a');

    const result = await revertCommit(repo, target);

    expect(fs.readFileSync(path.join(repo, 'a.txt'), 'utf8')).toBe('v1\n');
    expect(result.revertedFiles).toEqual(['a.txt']);
    expect(result.subject).toBe('Revert "change a"');
    // A new commit, not a rewrite: HEAD's parent is the reverted commit.
    const log = (await runGit(repo, ['log', '--format=%s'])).stdout.trim().split('\n');
    expect(log[0]).toBe('Revert "change a"');
    expect(log[1]).toBe('change a');
  });

  it('never folds an unrelated staged file into the revert commit', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'v1\n');
    await commitAll(repo, 'c1');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'v2\n');
    const target = await commitAll(repo, 'change a');

    // An unrelated staged file is exactly what makes plain `git revert` abort,
    // and would be swallowed into the commit if it did not.
    fs.writeFileSync(path.join(repo, 'other.txt'), 'unrelated\n');
    await runGit(repo, ['add', 'other.txt']);

    await revertCommit(repo, target);

    const stats = (await runGit(repo, ['show', '--name-only', '--format=', 'HEAD']))
      .stdout.trim()
      .split('\n');
    expect(stats).toEqual(['a.txt']);

    const status = await getRepoStatus(repo);
    const other = status.files.find((f) => f.path === 'other.txt');
    expect(other?.staged).toBe(true);
    expect(other?.unstaged).toBe(false);
  });

  it('leaves the worktree untouched when the file has uncommitted edits', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'v1\n');
    await commitAll(repo, 'c1');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'v2\n');
    const target = await commitAll(repo, 'change a');

    fs.writeFileSync(path.join(repo, 'a.txt'), 'work in progress\n');

    await expect(revertCommit(repo, target)).rejects.toThrow(/已自动取消|请先提交或收起/);

    // Nothing half-applied: same file contents, same commit, no revert state.
    expect(fs.readFileSync(path.join(repo, 'a.txt'), 'utf8')).toBe('work in progress\n');
    expect(await headSubject(repo)).toBe('change a');
    const revertHead = await runGit(repo, ['rev-parse', '--verify', '--quiet', 'REVERT_HEAD']).catch(
      () => null,
    );
    expect(revertHead).toBeNull();
    const staged = await runGit(repo, ['diff', '--cached', '--name-only']);
    expect(staged.stdout.trim()).toBe('');
  });

  it('aborts a conflicting revert instead of parking the worktree mid-revert', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'f.txt'), 'line1\noriginal\n');
    await commitAll(repo, 'base');
    fs.writeFileSync(path.join(repo, 'f.txt'), 'line1\nA\n');
    const target = await commitAll(repo, 'change A');
    fs.writeFileSync(path.join(repo, 'f.txt'), 'line1\nB\n');
    await commitAll(repo, 'change B');

    await expect(revertCommit(repo, target)).rejects.toThrow(/冲突/);

    expect(fs.readFileSync(path.join(repo, 'f.txt'), 'utf8')).toBe('line1\nB\n');
    expect(await headSubject(repo)).toBe('change B');
    const revertHead = await runGit(repo, ['rev-parse', '--verify', '--quiet', 'REVERT_HEAD']).catch(
      () => null,
    );
    expect(revertHead).toBeNull();
  });

  it('refuses a merge commit rather than guessing a mainline', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
    await commitAll(repo, 'base');
    await runGit(repo, ['checkout', '-q', '-b', 'feat']);
    fs.writeFileSync(path.join(repo, 'f.txt'), 'f\n');
    await commitAll(repo, 'feat');
    await runGit(repo, ['checkout', '-q', 'main']);
    fs.writeFileSync(path.join(repo, 'm.txt'), 'm\n');
    await commitAll(repo, 'main work');
    await runGit(repo, ['merge', '-q', '--no-ff', 'feat', '-m', 'merge feat']);
    const mergeHash = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();

    await expect(revertCommit(repo, mergeHash)).rejects.toThrow(/合并提交/);
    expect(await headSubject(repo)).toBe('merge feat');
  });

  it('keeps a rename as one commit covering both paths', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'old.txt'), 'content\n');
    await commitAll(repo, 'base');
    await runGit(repo, ['mv', 'old.txt', 'new.txt']);
    const target = await commitAll(repo, 'rename');

    await revertCommit(repo, target);

    // Both sides were listed, so the commit is a rename back, not a bare add.
    expect(fs.existsSync(path.join(repo, 'old.txt'))).toBe(true);
    expect(fs.existsSync(path.join(repo, 'new.txt'))).toBe(false);
  });

  it('refuses to revert the same change twice', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'v1\n');
    await commitAll(repo, 'c1');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'b\n');
    const target = await commitAll(repo, 'add b');

    await revertCommit(repo, target);
    await expect(revertCommit(repo, target)).rejects.toThrow(/已经被还原过了/);
    // And it did not leave a revert in progress behind.
    const revertHead = await runGit(repo, ['rev-parse', '--verify', '--quiet', 'REVERT_HEAD']).catch(
      () => null,
    );
    expect(revertHead).toBeNull();
  });

  it('refuses a hash expression instead of passing it to git', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
    await commitAll(repo, 'c1');

    await expect(revertCommit(repo, 'HEAD~1')).rejects.toThrow(/无效的 commit hash/);
    await expect(revertCommit(repo, '--all')).rejects.toThrow(/无效的 commit hash/);
  });

  it('refuses to run while another operation is parked', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'f.txt'), 'line1\nbase\n');
    await commitAll(repo, 'base');
    fs.writeFileSync(path.join(repo, 'f.txt'), 'line1\nA\n');
    const target = await commitAll(repo, 'A');
    fs.writeFileSync(path.join(repo, 'f.txt'), 'line1\nB\n');
    await commitAll(repo, 'B');

    // Park a conflicted merge in the repository: same line, different content
    // on both branches.
    await runGit(repo, ['checkout', '-q', '-b', 'side']);
    fs.writeFileSync(path.join(repo, 'f.txt'), 'line1\nside\n');
    await commitAll(repo, 'side');
    await runGit(repo, ['checkout', '-q', 'main']);
    fs.writeFileSync(path.join(repo, 'f.txt'), 'line1\nmain\n');
    await commitAll(repo, 'main side');
    await runGit(repo, ['merge', 'side']).catch(() => undefined);

    // Precondition: the merge really is parked, or the assertion below would
    // pass for the wrong reason.
    const parked = await runGit(repo, ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD']).catch(
      () => null,
    );
    expect(parked).not.toBeNull();

    await expect(revertCommit(repo, target)).rejects.toThrow(/过程中/);
    await runGit(repo, ['merge', '--abort']).catch(() => undefined);
  });
});

describe('reset to commit', () => {
  async function repoWithThreeCommits(): Promise<{ repo: string; hashes: string[] }> {
    const repo = await createRepo();
    const hashes: string[] = [];
    for (const name of ['c1', 'c2', 'c3']) {
      fs.writeFileSync(path.join(repo, `${name}.txt`), `${name}\n`);
      hashes.push(await commitAll(repo, name));
    }
    return { repo, hashes };
  }

  it('soft moves HEAD and leaves the change staged', async () => {
    const { repo, hashes } = await repoWithThreeCommits();
    await resetToCommit(repo, hashes[1]!, 'soft');
    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    expect(head).toBe(hashes[1]);
    const status = await getRepoStatus(repo);
    expect(status.files.find((f) => f.path === 'c3.txt')?.staged).toBe(true);
    expect(fs.existsSync(path.join(repo, 'c3.txt'))).toBe(true);
  });

  it('mixed moves HEAD and unstages, keeping the file on disk', async () => {
    const { repo, hashes } = await repoWithThreeCommits();
    await resetToCommit(repo, hashes[1]!, 'mixed');
    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    expect(head).toBe(hashes[1]);
    expect(fs.existsSync(path.join(repo, 'c3.txt'))).toBe(true);
    // The file never existed at the new HEAD, so mixed reset leaves it
    // untracked rather than "modified"; nothing of it is lost either way.
    const status = await getRepoStatus(repo);
    const entry = status.files.find((f) => f.path === 'c3.txt');
    expect(entry?.staged).toBe(false);
    expect(entry?.untracked).toBe(true);
  });

  it('hard clears the working tree as well', async () => {
    const { repo, hashes } = await repoWithThreeCommits();
    await resetToCommit(repo, hashes[0]!, 'hard');
    const head = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    expect(head).toBe(hashes[0]);
    expect(fs.existsSync(path.join(repo, 'c3.txt'))).toBe(false);
    expect((await getRepoStatus(repo)).files).toEqual([]);
  });

  it('reports the exact files a hard reset destroys', async () => {
    const { repo, hashes } = await repoWithThreeCommits();
    fs.writeFileSync(path.join(repo, 'c1.txt'), 'dirty edit\n');
    fs.writeFileSync(path.join(repo, 'untracked.txt'), 'keep me\n');

    const preview = await previewResetLoss(repo, hashes[0]!);
    // Only the dirty tracked file is unrecoverable; c2/c3 are commits.
    expect(preview.files).toEqual(['c1.txt']);
    expect(preview.untracked).toEqual(['untracked.txt']);

    const result = await resetToCommit(repo, hashes[0]!, 'hard');
    expect(result.lostFiles).toEqual(['c1.txt']);
    // Untracked work is never removed by a reset.
    expect(fs.existsSync(path.join(repo, 'untracked.txt'))).toBe(true);
    expect(fs.readFileSync(path.join(repo, 'untracked.txt'), 'utf8')).toBe('keep me\n');
    expect(result.keptUntracked).toEqual(['untracked.txt']);
  });

  it('reports nothing lost for a soft reset', async () => {
    const { repo, hashes } = await repoWithThreeCommits();
    fs.writeFileSync(path.join(repo, 'c1.txt'), 'dirty\n');
    const result = await resetToCommit(repo, hashes[1]!, 'soft');
    expect(result.lostFiles).toEqual([]);
    expect(fs.readFileSync(path.join(repo, 'c1.txt'), 'utf8')).toBe('dirty\n');
  });

  it('refuses a hash that is not in the repository', async () => {
    const { repo } = await repoWithThreeCommits();
    await expect(resetToCommit(repo, 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef', 'hard')).rejects.toThrow();
  });
});

describe('create tag', () => {
  it('creates a lightweight tag on the requested commit', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
    const first = await commitAll(repo, 'c1');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'b\n');
    await commitAll(repo, 'c2');

    const result = await createTag(repo, 'v1.0.0', first);
    expect(result.name).toBe('v1.0.0');
    expect(result.hash).toBe(first);

    // Points at the first commit, not HEAD.
    const pointsAt = (await runGit(repo, ['rev-parse', 'v1.0.0^{commit}'])).stdout.trim();
    expect(pointsAt).toBe(first);
    const type = (await runGit(repo, ['cat-file', '-t', 'v1.0.0'])).stdout.trim();
    expect(type).toBe('commit');
  });

  it('creates an annotated tag when a message is given', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
    const hash = await commitAll(repo, 'c1');

    await createTag(repo, 'v1.1.0', hash, { message: 'first release' });
    const type = (await runGit(repo, ['cat-file', '-t', 'v1.1.0'])).stdout.trim();
    expect(type).toBe('tag');
    const message = (await runGit(repo, ['tag', '-l', '--format=%(contents:subject)', 'v1.1.0']))
      .stdout.trim();
    expect(message).toBe('first release');
  });

  it('refuses to move an existing tag', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
    const first = await commitAll(repo, 'c1');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'b\n');
    const second = await commitAll(repo, 'c2');

    await createTag(repo, 'v1.0.0', first);
    await expect(createTag(repo, 'v1.0.0', second)).rejects.toThrow(/已经存在/);

    // Still on the original commit.
    const pointsAt = (await runGit(repo, ['rev-parse', 'v1.0.0^{commit}'])).stdout.trim();
    expect(pointsAt).toBe(first);
  });

  it('rejects an invalid tag name before touching any ref', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
    const hash = await commitAll(repo, 'c1');

    await expect(createTag(repo, 'a b', hash)).rejects.toThrow(/不是合法的标签名/);
    await expect(createTag(repo, 'v1..0', hash)).rejects.toThrow(/不是合法的标签名/);
    await expect(createTag(repo, '-x', hash)).rejects.toThrow(/不能以 - 开头/);
    await expect(createTag(repo, '  ', hash)).rejects.toThrow(/不能为空/);
    expect((await runGit(repo, ['tag', '-l'])).stdout.trim()).toBe('');
  });

  it('rejects a hash that is not a hash', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
    await commitAll(repo, 'c1');
    await expect(createTag(repo, 'v1', 'HEAD~1')).rejects.toThrow(/无效的 commit hash/);
    await expect(createTag(repo, 'v1', 'HEAD')).rejects.toThrow(/无效的 commit hash/);
  });
});

describe('hard reset preflight', () => {
  it('blocks untracked and ignored path collisions in both directions', async () => {
    const repo = await createRepo();
    fs.mkdirSync(path.join(repo, 'tree'));
    for (const file of ['same', 'ignored', 'tree/child', 'leaf']) {
      fs.writeFileSync(path.join(repo, file), 'old');
    }
    const target = await commitAll(repo, 'target');
    await runGit(repo, ['rm', '-r', 'tree', 'same', 'ignored', 'leaf']);
    fs.writeFileSync(path.join(repo, '.gitignore'), 'ignored\n');
    await commitAll(repo, 'remove');
    const before = await previewResetLoss(repo, target);
    expect(before.collisions).toEqual([]);
    fs.mkdirSync(path.join(repo, 'leaf'));
    const files = ['same', 'ignored', 'tree', 'leaf/local file'];
    for (const file of files) fs.writeFileSync(path.join(repo, file), 'local');
    expect((await previewResetLoss(repo, target)).collisions.sort()).toEqual(files.sort());
    await expect(resetToCommit(repo, target, 'hard', before.files)).rejects.toThrow('覆盖');
    expect(await headSubject(repo)).toBe('remove');
    for (const file of files) expect(fs.readFileSync(path.join(repo, file), 'utf8')).toBe('local');
  });

  it('refuses a new dirty path that was absent from the preview', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a'), 'v1');
    const target = await commitAll(repo, 'base');
    fs.writeFileSync(path.join(repo, 'a'), 'v2');
    await expect(resetToCommit(repo, target, 'hard', [])).rejects.toThrow('待丢弃文件已变化');
    expect(fs.readFileSync(path.join(repo, 'a'), 'utf8')).toBe('v2');
  });
});
