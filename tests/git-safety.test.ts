import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  discardFiles,
  getLog,
  listStashes,
  pullRemote,
  pushRemote,
  resolvePushRemote,
  runGit,
} from '../src/shared/git.js';

const tempDirs: string[] = [];

function track<T extends string>(dir: T): T {
  tempDirs.push(dir);
  return dir;
}

function tempDir(prefix: string): string {
  return track(fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix))));
}

async function createRepo(): Promise<string> {
  const dir = tempDir('agy-git-safety-');
  await runGit(dir, ['init', '-b', 'main']);
  await runGit(dir, ['config', 'user.name', 'Test User']);
  await runGit(dir, ['config', 'user.email', 'test@example.com']);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('discard semantics', () => {
  it('drops only the worktree side and keeps the staged snapshot', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'f.txt'), 'base\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'base']);

    fs.writeFileSync(path.join(repo, 'f.txt'), 'staged version\n');
    await runGit(repo, ['add', 'f.txt']);
    fs.writeFileSync(path.join(repo, 'f.txt'), 'worktree version\n');

    await discardFiles(repo, ['f.txt']);

    // The worktree edit is gone; the staged snapshot is untouched.
    expect(fs.readFileSync(path.join(repo, 'f.txt'), 'utf8')).toBe('staged version\n');
    const status = await runGit(repo, ['status', '--porcelain']);
    expect(status.stdout.trim()).toBe('M  f.txt');
  });

  it('drops both sides when side=all is requested', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'f.txt'), 'base\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'base']);

    fs.writeFileSync(path.join(repo, 'f.txt'), 'staged version\n');
    await runGit(repo, ['add', 'f.txt']);
    fs.writeFileSync(path.join(repo, 'f.txt'), 'worktree version\n');

    await discardFiles(repo, ['f.txt'], { side: 'all' });

    expect(fs.readFileSync(path.join(repo, 'f.txt'), 'utf8')).toBe('base\n');
    const status = await runGit(repo, ['status', '--porcelain']);
    expect(status.stdout.trim()).toBe('');
  });

  it('leaves a staged-only file alone under the default side', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'keep.txt'), 'base\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'base']);
    fs.writeFileSync(path.join(repo, 'keep.txt'), 'staged only\n');
    await runGit(repo, ['add', 'keep.txt']);

    await discardFiles(repo, ['keep.txt']);

    expect(fs.readFileSync(path.join(repo, 'keep.txt'), 'utf8')).toBe('staged only\n');
    const status = await runGit(repo, ['status', '--porcelain']);
    expect(status.stdout.trim()).toBe('M  keep.txt');
  });

  it('refuses to delete an untracked nested repository', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'hi\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'init']);

    const nested = path.join(repo, 'vendor', 'lib');
    fs.mkdirSync(nested, { recursive: true });
    await runGit(nested, ['init', '-b', 'main']);
    await runGit(nested, ['config', 'user.name', 'T']);
    await runGit(nested, ['config', 'user.email', 't@e.c']);
    fs.writeFileSync(path.join(nested, 'wip.ts'), 'work\n');

    await expect(discardFiles(repo, ['vendor/lib/'])).rejects.toThrow(/嵌套 Git 仓库/);
    expect(fs.existsSync(path.join(nested, '.git'))).toBe(true);
    expect(fs.existsSync(path.join(nested, 'wip.ts'))).toBe(true);
  });

  it('refuses a symlink that escapes the repository', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'hi\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'init']);

    const outside = tempDir('agy-git-outside-');
    fs.writeFileSync(path.join(outside, 'secret.txt'), 'secret\n');
    fs.symlinkSync(outside, path.join(repo, 'link-out'), 'dir');

    await expect(discardFiles(repo, ['link-out'])).rejects.toThrow(/符号链接越界/);
    expect(fs.existsSync(path.join(outside, 'secret.txt'))).toBe(true);
  });
});

describe('pull conflict recovery', () => {
  async function cloneWithUpstream(): Promise<{ remote: string; clone: string }> {
    const remote = await createRepo();
    fs.writeFileSync(path.join(remote, 'f.txt'), 'v1\n');
    await runGit(remote, ['add', '.']);
    await runGit(remote, ['commit', '-qm', 'v1']);

    const clone = tempDir('agy-git-clone-');
    await runGit(os.tmpdir(), ['clone', '-q', remote, clone]);
    await runGit(clone, ['config', 'user.name', 'Test User']);
    await runGit(clone, ['config', 'user.email', 'test@example.com']);
    return { remote, clone };
  }

  it('aborts a conflicted merge instead of parking the worktree mid-merge', async () => {
    const { remote, clone } = await cloneWithUpstream();
    fs.writeFileSync(path.join(remote, 'f.txt'), 'remote\n');
    await runGit(remote, ['commit', '-qam', 'remote change']);
    fs.writeFileSync(path.join(clone, 'f.txt'), 'local\n');
    await runGit(clone, ['commit', '-qam', 'local change']);

    await expect(pullRemote(clone)).rejects.toThrow(/已自动取消这次合并/);
    expect(fs.existsSync(path.join(clone, '.git', 'MERGE_HEAD'))).toBe(false);
    expect(fs.readFileSync(path.join(clone, 'f.txt'), 'utf8')).toBe('local\n');
  });

  it('does not abort a merge that was already in progress before the pull', async () => {
    const { remote, clone } = await cloneWithUpstream();
    fs.writeFileSync(path.join(remote, 'f.txt'), 'remote\n');
    await runGit(remote, ['commit', '-qam', 'remote change']);
    fs.writeFileSync(path.join(clone, 'f.txt'), 'local\n');
    await runGit(clone, ['commit', '-qam', 'local change']);

    // A merge the user started by hand must survive a failed pull.
    await runGit(clone, ['fetch']);
    await expect(runGit(clone, ['merge', '--no-edit', 'origin/main'])).rejects.toThrow();
    expect(fs.existsSync(path.join(clone, '.git', 'MERGE_HEAD'))).toBe(true);

    await expect(pullRemote(clone)).rejects.toThrow();
    expect(fs.existsSync(path.join(clone, '.git', 'MERGE_HEAD'))).toBe(true);
  });
});

describe('push remote resolution', () => {
  it('uses a non-origin remote instead of hardcoding origin', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'f.txt'), 'x\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'init']);
    await runGit(repo, ['remote', 'add', 'upstream-repo', 'https://example.invalid/repo.git']);

    expect(await resolvePushRemote(repo, 'main')).toBe('upstream-repo');
  });

  it('prefers origin when several remotes exist', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'f.txt'), 'x\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'init']);
    await runGit(repo, ['remote', 'add', 'aaa', 'https://example.invalid/a.git']);
    await runGit(repo, ['remote', 'add', 'origin', 'https://example.invalid/o.git']);

    expect(await resolvePushRemote(repo, 'main')).toBe('origin');
  });

  it('reports a missing remote instead of failing inside git', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'f.txt'), 'x\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'init']);

    expect(await resolvePushRemote(repo, 'main')).toBeNull();
    await expect(pushRemote(repo, true)).rejects.toThrow(/没有配置任何远端/);
  });
});

describe('machine-readable git dates', () => {
  it('returns ISO-8601 commit timestamps rather than C-locale relative text', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'x\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'init']);

    const [entry] = await getLog(repo, 1);
    expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    expect(Number.isNaN(Date.parse(entry.date))).toBe(false);
  });

  it('returns ISO-8601 stash timestamps', async () => {
    const repo = await createRepo();
    fs.writeFileSync(path.join(repo, 'a.txt'), 'x\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'init']);
    fs.writeFileSync(path.join(repo, 'a.txt'), 'changed\n');
    await runGit(repo, ['stash', 'push', '-u']);

    const [stash] = await listStashes(repo);
    expect(stash.date).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });
});

describe('command timeouts', () => {
  it('bounds a git invocation that would otherwise hang', async () => {
    const repo = await createRepo();
    // `git --no-pager help` with an unknown topic exits fast; use an option
    // that blocks instead: a credential prompt is disabled, so drive the
    // timeout through an explicitly tiny budget on a normal command.
    await expect(
      runGit(repo, ['status', '--porcelain'], { timeoutMs: 1 }),
    ).rejects.toThrow(/超时/);
  });
});

describe('amend isolation', () => {
  it('amends only the picked files and leaves other staged work staged', async () => {
    const repo = await createRepo();
    const { commitFiles } = await import('../src/shared/git.js');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a1\n');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'b1\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'base']);

    fs.writeFileSync(path.join(repo, 'a.txt'), 'a2\n');
    fs.writeFileSync(path.join(repo, 'b.txt'), 'b2\n');
    await runGit(repo, ['add', 'b.txt']);

    const result = await commitFiles(repo, {
      message: 'amended a only',
      files: ['a.txt'],
      amend: true,
    });

    expect(result.subject).toBe('amended a only');
    expect((await runGit(repo, ['show', `${result.hash}:a.txt`])).stdout).toBe('a2\n');
    // The unrelated staged edit stays staged, outside the amended commit.
    expect((await runGit(repo, ['show', `${result.hash}:b.txt`])).stdout).toBe('b1\n');
    expect((await runGit(repo, ['status', '--porcelain'])).stdout.trim()).toBe('M  b.txt');
  });
});

describe('amend message contract', () => {
  it('refuses an empty message instead of silently creating a new commit', async () => {
    const repo = await createRepo();
    const { commitFiles } = await import('../src/shared/git.js');
    fs.writeFileSync(path.join(repo, 'a.txt'), 'a1\n');
    await runGit(repo, ['add', '.']);
    await runGit(repo, ['commit', '-qm', 'base']);
    const before = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();

    fs.writeFileSync(path.join(repo, 'a.txt'), 'a2\n');
    await expect(
      commitFiles(repo, { message: '   ', files: ['a.txt'], amend: true }),
    ).rejects.toThrow(/不能为空/);

    // Nothing was committed and the previous commit is untouched.
    expect((await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim()).toBe(before);
  });
});
