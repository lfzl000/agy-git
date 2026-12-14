import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  BranchNotMergedError,
  assertPathInsideRepo,
  checkoutBranch,
  commitFiles,
  deleteBranch,
  getFileDiff,
  getLog,
  getRepoStatus,
  listBranches,
  listStashes,
  popStash,
  pushStash,
  runGit,
  stageFiles,
} from '../src/shared/git.js';
import { handleToolCall } from '../src/server/tools.js';
import { PluginStore } from '../src/shared/store.js';

const tempDirs: string[] = [];

async function createTempRepo(): Promise<string> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-test-'));
  tempDirs.push(dir);
  await runGit(dir, ['init', '-b', 'main']);
  await runGit(dir, ['config', 'user.name', 'Test User']);
  await runGit(dir, ['config', 'user.email', 'test@example.com']);
  return fs.realpathSync(dir);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('git shared module', () => {
  it('isolates files on initial (unborn HEAD) commit and preserves unrelated staged files', async () => {
    const repo = await createTempRepo();
    fs.writeFileSync(path.join(repo, 'keep-staged.txt'), 'staged content\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'session-a.ts'), 'export const a = 1;\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'session-b.ts'), 'export const b = 2;\n', 'utf8');

    await stageFiles(repo, ['keep-staged.txt']);

    const result = await commitFiles(repo, {
      message: 'feat: initial session A commit',
      files: ['session-a.ts'],
      sessionTrailer: 'conv-init-a',
    });

    expect(result.committedFiles).toEqual(['session-a.ts']);

    const show = await runGit(repo, ['show', '--name-only', '--pretty=format:', result.hash]);
    expect(show.stdout.trim().split(/\r?\n/)).toEqual(['session-a.ts']);

    const status = await getRepoStatus(repo);
    const keepEntry = status.files.find((f) => f.path === 'keep-staged.txt');
    const bEntry = status.files.find((f) => f.path === 'session-b.ts');
    expect(keepEntry?.staged).toBe(true);
    expect(bEntry?.untracked).toBe(true);
  });

  it('commits modified, added, and deleted files for session A while preserving unrelated staged and session B changes', async () => {
    const repo = await createTempRepo();
    fs.writeFileSync(path.join(repo, 'a.ts'), 'const v = 1;\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'c.ts'), 'to be deleted\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'other-session.ts'), 'initial\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'unrelated.txt'), 'base\n', 'utf8');

    await runGit(repo, ['add', '-A']);
    await runGit(repo, ['commit', '-m', 'chore: base']);

    // Stage an unrelated file beforehand.
    fs.writeFileSync(path.join(repo, 'unrelated.txt'), 'staged unrelated change\n', 'utf8');
    await stageFiles(repo, ['unrelated.txt']);

    // Session A modifies a.ts, adds untracked b.ts, and deletes c.ts.
    fs.writeFileSync(path.join(repo, 'a.ts'), 'const v = 2;\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'b.ts'), 'export const b = true;\n', 'utf8');
    fs.rmSync(path.join(repo, 'c.ts'));

    // Session B modifies other-session.ts in working tree.
    fs.writeFileSync(path.join(repo, 'other-session.ts'), 'modified by B\n', 'utf8');

    const res = await commitFiles(repo, {
      message: 'feat(core): 会话 A 隔离提交',
      files: ['a.ts', 'b.ts', 'c.ts'],
      sessionTrailer: 'conv-session-a',
    });

    expect(res.committedFiles.sort()).toEqual(['a.ts', 'b.ts', 'c.ts']);

    const show = await runGit(repo, ['show', '--name-only', '--pretty=format:', res.hash]);
    expect(show.stdout.trim().split(/\r?\n/).sort()).toEqual(['a.ts', 'b.ts', 'c.ts']);

    const afterStatus = await getRepoStatus(repo);
    const unrelated = afterStatus.files.find((f) => f.path === 'unrelated.txt');
    const other = afterStatus.files.find((f) => f.path === 'other-session.ts');

    expect(unrelated?.staged).toBe(true);
    expect(unrelated?.unstaged).toBe(false);
    expect(other?.unstaged).toBe(true);
    expect(afterStatus.files.some((f) => ['a.ts', 'b.ts', 'c.ts'].includes(f.path))).toBe(false);

    const logs = await getLog(repo, 5);
    expect(logs[0]?.sessionId).toBe('conv-session-a');
    expect(logs[0]?.subject).toBe('feat(core): 会话 A 隔离提交');
  });

  it('handles Chinese file paths without octal escaping in status, diff, and commit', async () => {
    const repo = await createTempRepo();
    fs.mkdirSync(path.join(repo, '说明文档'), { recursive: true });
    const zhRelPath = '说明文档/设计.md';
    fs.writeFileSync(path.join(repo, zhRelPath), '# 第一版设计\n', 'utf8');

    const status = await getRepoStatus(repo);
    expect(status.files.map((f) => f.path)).toContain(zhRelPath);

    const diff = await getFileDiff(repo, zhRelPath);
    expect(diff).toContain('说明文档/设计.md');
    expect(diff).toContain('+# 第一版设计');

    const res = await commitFiles(repo, {
      message: 'docs: 新增中文说明文档',
      files: [zhRelPath],
    });
    expect(res.committedFiles).toEqual([zhRelPath]);
  });

  it('supports branch creation/checkout and stash push/list/pop', async () => {
    const repo = await createTempRepo();
    fs.writeFileSync(path.join(repo, 'app.ts'), 'v1\n', 'utf8');
    await runGit(repo, ['add', '-A']);
    await runGit(repo, ['commit', '-m', 'init']);

    await checkoutBranch(repo, 'feat/demo', true);
    const branches = await listBranches(repo);
    expect(branches.find((b) => b.name === 'feat/demo')?.current).toBe(true);

    fs.writeFileSync(path.join(repo, 'app.ts'), 'v2\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'temp-note.txt'), 'wip\n', 'utf8');
    await pushStash(repo, 'wip work', true);

    const stashes = await listStashes(repo);
    expect(stashes.length).toBe(1);
    expect(stashes[0]?.message).toContain('wip work');

    const cleanStatus = await getRepoStatus(repo);
    expect(cleanStatus.files.length).toBe(0);

    await popStash(repo, 'stash@{0}');
    const restoredStatus = await getRepoStatus(repo);
    expect(restoredStatus.files.map((f) => f.path).sort()).toEqual(['app.ts', 'temp-note.txt']);
  });

  it('blocks path traversal and .git internal access', async () => {
    const repo = await createTempRepo();
    expect(() => assertPathInsideRepo(repo, '../outside.txt')).toThrow(/越界/);
    expect(() => assertPathInsideRepo(repo, '.git/config')).toThrow(/\.git/);
  });

  it('safely deletes merged branches, guards unmerged/current branches, and requires confirm in git_branch', async () => {
    const repo = await createTempRepo();
    fs.writeFileSync(path.join(repo, 'base.txt'), 'base\n', 'utf8');
    await runGit(repo, ['add', '-A']);
    await runGit(repo, ['commit', '-m', 'init']);

    // Create a merged branch (points to main) and an unmerged branch (ahead of main).
    await checkoutBranch(repo, 'feat/merged', true);
    await checkoutBranch(repo, 'main', false);

    await checkoutBranch(repo, 'feat/unmerged', true);
    fs.writeFileSync(path.join(repo, 'wip.txt'), 'unmerged work\n', 'utf8');
    await runGit(repo, ['add', '-A']);
    await runGit(repo, ['commit', '-m', 'wip commit']);
    await checkoutBranch(repo, 'main', false);

    // Current branch and flag-like/missing names are rejected.
    await expect(deleteBranch(repo, 'main', false)).rejects.toThrow(/当前正在使用/);
    await expect(deleteBranch(repo, '--all', true)).rejects.toThrow(/无效/);
    await expect(deleteBranch(repo, 'does-not-exist', false)).rejects.toThrow(/不存在/);

    // Safe delete removes a merged branch.
    await deleteBranch(repo, 'feat/merged', false);
    expect((await listBranches(repo)).some((b) => b.name === 'feat/merged')).toBe(false);

    // Safe delete refuses an unmerged branch with a structured BranchNotMergedError.
    await expect(deleteBranch(repo, 'feat/unmerged', false)).rejects.toBeInstanceOf(BranchNotMergedError);
    expect((await listBranches(repo)).some((b) => b.name === 'feat/unmerged')).toBe(true);

    // MCP tool enforces confirm: true, surfaces BRANCH_NOT_MERGED, and deletes with force: true.
    const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-store-'));
    tempDirs.push(storeDir);
    const store = new PluginStore(storeDir);

    const noConfirm = await handleToolCall(store, 'git_branch', {
      repoPath: repo,
      action: 'delete',
      name: 'feat/unmerged',
    });
    expect(noConfirm.isError).toBe(true);
    expect((await listBranches(repo)).some((b) => b.name === 'feat/unmerged')).toBe(true);

    const unmergedRes = await handleToolCall(store, 'git_branch', {
      repoPath: repo,
      action: 'delete',
      name: 'feat/unmerged',
      confirm: true,
    });
    expect(unmergedRes.isError).toBe(true);
    expect((unmergedRes.structuredContent as { code?: string } | undefined)?.code).toBe('BRANCH_NOT_MERGED');
    expect((await listBranches(repo)).some((b) => b.name === 'feat/unmerged')).toBe(true);

    const forceRes = await handleToolCall(store, 'git_branch', {
      repoPath: repo,
      action: 'delete',
      name: 'feat/unmerged',
      confirm: true,
      force: true,
    });
    expect(forceRes.isError).toBeFalsy();
    expect((await listBranches(repo)).some((b) => b.name === 'feat/unmerged')).toBe(false);
  });
});
