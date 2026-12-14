import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleHookPayload } from '../src/hook/index.js';
import { commitConversation, pushConversation } from '../src/overview/commit.js';
import { isConversationWindow } from '../src/overview/desktop.js';
import { generateAiCommitDraft } from '../src/server/ai-draft.js';
import { runGit } from '../src/shared/git.js';
import { PluginStore } from '../src/shared/store.js';

vi.mock('../src/server/ai-draft.js', () => ({ generateAiCommitDraft: vi.fn() }));

const generated = { ok: true, message: 'feat: 添加卡片', model: 'test', provider: 'agy-cli' } as const;

describe('desktop overview commit', { timeout: 15000 }, () => {
  let dir: string;
  let repo: string;
  let store: PluginStore;
  const git = async (...args: string[]) => (await runGit(repo, args)).stdout.trim();
  const commit = (id = 'current', visible = true) => commitConversation(store, id, vi.fn(), async () => visible);

  beforeEach(async () => {
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agy-overview-')));
    repo = path.join(dir, 'repo');
    fs.mkdirSync(repo);
    store = new PluginStore(path.join(dir, 'store'));
    store.updateRuntime({ activeRepoRoot: repo, activeConversationId: 'current' });
    await git('init', '-b', 'main');
    await git('config', 'user.name', 'Test');
    await git('config', 'user.email', 'test@example.com');
    await git('commit', '--allow-empty', '-m', 'initial');
    fs.writeFileSync(path.join(repo, 'card.ts'), 'const card = 1;');
    fs.writeFileSync(path.join(repo, 'other.ts'), 'other');
    await git('add', 'other.ts');
    store.recordSessionFiles(repo, 'current', ['card.ts'], { title: '卡片' });
    store.recordSessionFiles(repo, 'other', ['other.ts'], { title: '其他' });
    vi.mocked(generateAiCommitDraft).mockResolvedValue(generated);
  });
  afterEach(() => {
    vi.resetAllMocks();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('generates and commits only this conversation and keeps the index and panel draft intact', async () => {
    store.saveDraft(repo, { message: 'manual', source: 'user', updatedAt: new Date().toISOString() });
    store.updatePrefs({ generationMode: 'cli', cliModel: 'custom' });
    const result = await commit();
    expect(result.subject).toBe(generated.message);
    expect(generateAiCommitDraft).toHaveBeenCalledWith(
      expect.objectContaining({ files: ['card.ts'], sessionTitle: '卡片', diff: expect.stringContaining('const card') }),
      expect.objectContaining({ mode: 'cli', cliModel: 'custom' }),
    );
    expect(await git('show', '--pretty=format:', '--name-only', 'HEAD')).toBe('card.ts');
    expect(await git('diff', '--cached', '--name-only')).toBe('other.ts');
    expect(store.getDraft(repo)?.message).toBe('manual');
    await expect(commit()).rejects.toThrow('暂无');
    expect(generateAiCommitDraft).toHaveBeenCalledTimes(1);
  });

  it('never falls back to other work and blocks ambiguous files before sending a diff', async () => {
    await expect(commit('')).rejects.toThrow('识别');
    await expect(commit('unknown')).rejects.toThrow('仓库');
    await git('add', 'card.ts');
    fs.appendFileSync(path.join(repo, 'card.ts'), '\nmore');
    await expect(commit()).rejects.toThrow('部分暂存');
    store.recordSessionFiles(repo, 'other', ['card.ts'], {});
    await expect(commit()).rejects.toThrow('共用');
    expect(generateAiCommitDraft).not.toHaveBeenCalled();
    expect(await git('log', '-1', '--format=%s')).toBe('initial');
  });

  async function edit(id: string, text: string, tool = 'edit_file') {
    const context = { conversationId: id, cwd: repo };
    await handleHookPayload({ ...context, hookEventName: 'PreInvocation' }, store.dataDir);
    fs.writeFileSync(path.join(repo, 'shared.txt'), text);
    await handleHookPayload({
      ...context, hookEventName: 'PostToolUse', toolCall: { name: tool, args: { Path: 'shared.txt' } },
    }, store.dataDir);
  }

  async function baseline() {
    fs.writeFileSync(path.join(repo, 'shared.txt'), 'one\ntwo\nthree\nfour\n');
    await git('add', 'shared.txt');
    await git('commit', '--only', '-m', 'base', '--', 'shared.txt');
  }

  it('splits adjacent edits, additions and deletions and commits the other session later', async () => {
    await baseline();
    await edit('current', 'ONE\ntwo\nthree\nfour\n');
    await edit('another', 'ONE\nTWO\nthree\nfour\nnew\n', 'run_command');
    const final = 'ONE\nTWO\nfour\nnew\n';
    await edit('current', final);
    await commit();
    const prompt = vi.mocked(generateAiCommitDraft).mock.calls[0][0];
    expect(prompt.diff).toContain('+ONE');
    expect(prompt.diff).toContain('-three');
    expect(prompt.diff).not.toContain('TWO');
    expect(prompt.diff).not.toContain('+new');
    expect(await git('show', 'HEAD:shared.txt')).toBe('ONE\ntwo\nfour');
    expect(await git('show', 'HEAD:card.ts')).toBe('const card = 1;');
    expect(fs.readFileSync(path.join(repo, 'shared.txt'), 'utf8')).toBe(final);
    expect(await git('diff', '--cached', '--name-only')).toBe('other.ts');
    await expect(commit()).rejects.toThrow('暂无');
    await commit('another');
    expect(await git('show', 'HEAD:shared.txt')).toBe(final.trim());
    expect(await git('diff', '--cached', '--name-only')).toBe('other.ts');
    expect(await git('diff', '--name-only')).toBe('');
  });

  it('preserves pre-existing manual changes and supports committing the later editor first', async () => {
    await baseline();
    fs.writeFileSync(path.join(repo, 'shared.txt'), 'one\ntwo\nthree\nmanual\n');
    await edit('another', 'one\ntwo\nTHREE\nmanual\n');
    await edit('current', 'one\nTWO\nTHREE\nmanual\n');
    await commit();
    expect(await git('show', 'HEAD:shared.txt')).toBe('one\nTWO\nthree\nfour');
    await commit('another');
    expect(await git('show', 'HEAD:shared.txt')).toBe('one\nTWO\nTHREE\nfour');
    expect(await git('diff')).toContain('+manual');
  });

  it('keeps the other editor’s changes staged when the shared file was fully staged', async () => {
    await baseline();
    await edit('current', 'ONE\ntwo\nthree\nfour\n');
    await edit('another', 'ONE\ntwo\nthree\nFOUR\n');
    await git('add', 'shared.txt');
    await commit();
    expect(await git('show', 'HEAD:shared.txt')).toBe('ONE\ntwo\nthree\nfour');
    expect(await git('diff', '--cached')).toContain('+FOUR');
    expect(await git('diff', '--name-only')).toBe('');
  });

  it('splits a newly created file, keeping its remaining lines for a later commit', async () => {
    await edit('current', 'a\n');
    await edit('another', 'a\nb\n');
    await commit();
    expect(await git('show', 'HEAD:shared.txt')).toBe('a');
    expect(await git('diff')).toContain('+b');
    await commit('another');
    expect(await git('show', 'HEAD:shared.txt')).toBe('a\nb');
  });

  it('refuses overwritten lines and leaves the worktree and index untouched', async () => {
    await baseline();
    await edit('current', 'first\ntwo\nthree\nfour\n');
    await edit('another', 'second\ntwo\nthree\nfour\n');
    await expect(commit()).rejects.toThrow('重叠');
    expect(generateAiCommitDraft).not.toHaveBeenCalled();
    expect(await git('log', '-1', '--format=%s')).toBe('base');
    expect(await git('diff', '--cached', '--name-only')).toBe('other.ts');
    expect(await git('diff')).toContain('+second');
  });

  it('keeps the original index if a Git hook rejects a split commit', async () => {
    await baseline();
    await edit('current', 'ONE\ntwo\nthree\nfour\n');
    await edit('another', 'ONE\ntwo\nthree\nFOUR\n');
    const hooks = path.join(dir, 'hooks');
    fs.mkdirSync(hooks);
    await git('config', 'core.hooksPath', hooks);
    fs.writeFileSync(path.join(hooks, 'pre-commit'), '#!/bin/sh\necho rejected >&2\nexit 1\n', { mode: 0o755 });
    await expect(commit()).rejects.toThrow('rejected');
    expect(await git('log', '-1', '--format=%s')).toBe('base');
    expect(await git('diff', '--cached', '--name-only')).toBe('other.ts');
    expect(await git('diff')).toContain('FOUR');
  });

  it('rejects a duplicate operation and cancels if files change during generation', async () => {
    vi.mocked(generateAiCommitDraft).mockImplementationOnce(async () => {
      await expect(commit()).rejects.toThrow('正在生成');
      fs.writeFileSync(path.join(repo, 'card.ts'), 'const card = 22;');
      return generated;
    });
    await expect(commit()).rejects.toThrow('变化');
    expect(await git('log', '-1', '--format=%s')).toBe('initial');
  });

  it('does not commit on an AI error, session switch or unsupported session mode', async () => {
    vi.mocked(generateAiCommitDraft).mockResolvedValueOnce({ ok: false, reason: '生成失败' });
    await expect(commit()).rejects.toThrow('生成失败');
    await expect(commit('current', false)).rejects.toThrow('取消');
    store.updatePrefs({ generationMode: 'session' });
    await expect(commit()).rejects.toThrow('后台生成');
    expect(generateAiCommitDraft).toHaveBeenCalledTimes(2);
    expect(await git('log', '-1', '--format=%s')).toBe('initial');
  });

  it('pushes the current branch, sets upstream on first push, and reports up-to-date or errors cleanly', async () => {
    // Rejects when no remote is configured.
    await expect(pushConversation(store, 'current', vi.fn())).rejects.toThrow('远端');

    // Rejects detached HEAD.
    const headSha = await git('rev-parse', 'HEAD');
    await git('checkout', '--detach', headSha);
    await expect(pushConversation(store, 'current', vi.fn())).rejects.toThrow('游离');
    await git('checkout', 'main');

    // Configure a bare remote and verify first push sets upstream.
    const bare = path.join(dir, 'remote.git');
    fs.mkdirSync(bare);
    await runGit(bare, ['init', '--bare', '-b', 'main']);
    await git('remote', 'add', 'origin', bare);

    const progress = vi.fn();
    const first = await pushConversation(store, 'current', progress);
    expect(first.branch).toBe('main');
    expect(first.setUpstream).toBe(true);
    expect(first.upToDate).toBe(false);
    expect(progress).toHaveBeenCalledWith(expect.stringContaining('建立上游'));
    expect(await git('rev-parse', '--abbrev-ref', '@{u}')).toBe('origin/main');

    // Second push without new commits reports up-to-date.
    const second = await pushConversation(store, 'current', vi.fn());
    expect(second.setUpstream).toBe(false);
    expect(second.upToDate).toBe(true);

    // Commit current session changes, then push them with ahead === 1.
    await commit();
    const third = await pushConversation(store, 'current', vi.fn());
    expect(third.setUpstream).toBe(false);
    expect(third.ahead).toBe(1);
    expect(third.upToDate).toBe(false);
    expect((await runGit(bare, ['rev-parse', 'refs/heads/main'])).stdout.trim()).toBe(await git('rev-parse', 'HEAD'));
  });

  it('blocks push while a commit is already running on the same repository', async () => {
    const bare = path.join(dir, 'remote-lock.git');
    fs.mkdirSync(bare);
    await runGit(bare, ['init', '--bare', '-b', 'main']);
    await git('remote', 'add', 'origin', bare);

    vi.mocked(generateAiCommitDraft).mockImplementationOnce(async () => {
      await expect(pushConversation(store, 'current', vi.fn())).rejects.toThrow('请稍候');
      return generated;
    });
    await commit();
  });
});

it('only attaches to local Antigravity conversation pages', () => {
  const page = { id: 'A84F', title: 'Antigravity', type: 'page', url: 'http://127.0.0.1:4567/c/abc' };
  expect(isConversationWindow(page)).toBe(true);
  expect(isConversationWindow({ ...page, type: 'iframe' })).toBe(false);
  expect(isConversationWindow({ ...page, url: 'https://example.com/c/abc' })).toBe(false);
  expect(isConversationWindow({ ...page, title: 'App' })).toBe(false);
  expect(isConversationWindow({ ...page, url: 'http://127.0.0.1:4567/settings' })).toBe(false);
});
