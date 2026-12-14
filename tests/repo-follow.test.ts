import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { handleToolCall, resolveTargetRepo } from '../src/server/tools.js';
import { extractContextFromMeta, lastViewedConversationId } from '../src/server/workspace.js';
import { runGit } from '../src/shared/git.js';
import { PluginStore } from '../src/shared/store.js';
import { getMessages } from '../src/ui/i18n.js';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = fs.readFileSync(path.join(ROOT, 'src/ui/App.tsx'), 'utf8');
const HEADER = fs.readFileSync(path.join(ROOT, 'src/ui/components/Header.tsx'), 'utf8');
const temporary: string[] = [];

function tempDir() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agy-follow-')));
  temporary.push(dir);
  return dir;
}

async function repo() {
  const dir = tempDir();
  await runGit(dir, ['init', '-b', 'main']);
  return dir;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  for (const dir of temporary.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/**
 * The panel follows the session's workspace. It does not ask, and it cannot be
 * pointed at a repository it was not told about: that is the whole contract,
 * and every part of it has a failure mode that looks like something else.
 */
describe('the panel follows the session workspace', () => {
  it('offers no repository picker', () => {
    // The dropdown was the visible half of the bug: it let a stale recent entry
    // become the panel's subject, so the panel showed another project.
    expect(HEADER).not.toMatch(/<select/);
    expect(HEADER).not.toMatch(/recentRepos/);
    expect(APP).not.toMatch(/recentRepos=\{/);
    expect(APP).not.toMatch(/onSelectRepo/);
    expect(APP).not.toMatch(/handleSelectRepo/);
  });

  it('never names a repository when refreshing', () => {
    // Sending `repoPath` from the UI is how a remembered value could win over
    // the session. The server resolves the target; the panel only listens.
    const refresh = APP.slice(APP.indexOf('const refreshState = useCallback'));
    expect(refresh.slice(0, 700)).not.toMatch(/repoPath/);
    expect(refresh.slice(0, 700)).toMatch(/callTool\('app_refresh_state', \{\}\)/);
  });

  it('uses the host conversation for each request even with a frozen sidecar and another active hook', async () => {
    const first = await repo();
    const second = await repo();
    const store = new PluginStore(tempDir());
    store.updateRuntime({ activeRepoRoot: first, conversationIdForRepo: 'one', projectId: 'sidecar' });
    store.updateRuntime({ activeRepoRoot: second, conversationIdForRepo: 'two' });
    vi.stubEnv('ANTIGRAVITY_PROJECT_ID', 'sidecar');
    vi.stubEnv('ANTIGRAVITY_CONVERSATION_ID', 'one');
    for (const [id, root] of [['two', second], ['one', first], ['two', second]]) {
      const ctx = extractContextFromMeta({ 'antigravity.google/conversation_id': id, conversationId: 'stale' });
      const panel = await handleToolCall(store, 'app_refresh_state', {}, ctx);
      expect(panel.structuredContent).toMatchObject({ repo: { repoRoot: root }, activeConversationId: id });
      const check = await handleToolCall(store, 'app_refresh_state', { contextOnly: true }, ctx);
      expect(check.structuredContent).toEqual({ activeConversationId: id });
    }
    const status = await handleToolCall(store, 'git_status', { conversationId: 'one' }, { conversationId: 'two' });
    expect(status.structuredContent).toMatchObject({ repo: { repoRoot: first }, activeConversationId: 'one' });
  });

  it('limits unknown and non-Git conversations to their own workspace', async () => {
    const store = new PluginStore(tempDir());
    const previous = await repo();
    store.updateRuntime({ activeRepoRoot: previous, conversationIdForRepo: 'old' });
    const ctx = { conversationId: 'new', skipRemoteLookup: true };
    expect(await resolveTargetRepo(store, undefined, ctx)).toBeNull();
    expect(await resolveTargetRepo(store, undefined, { ...ctx, conversationId: 'old', roots: [tempDir()] })).toBeNull();
    expect(await resolveTargetRepo(store, previous, ctx)).toBe(previous);
  });

  it('resolves an untracked conversation through its exact project and decodes file URIs', async () => {
    const home = tempDir();
    vi.stubEnv('HOME', home);
    vi.stubEnv('ANTIGRAVITY_LS_ADDRESS', '127.0.0.1:1234');
    vi.stubEnv('ANTIGRAVITY_CSRF_TOKEN', 'test');
    const root = path.join(home, '工作 区');
    fs.mkdirSync(root);
    await runGit(root, ['init', '-b', 'main']);
    const dir = path.join(home, '.gemini/config/projects');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'p.json'), JSON.stringify({
      id: 'p', projectResources: { resources: [{ gitFolder: { folderUri: pathToFileURL(root).href } }] },
    }));
    const request = vi.fn(async () => Response.json({ conversation: { id: 'untracked', metadata: { projectId: 'p' } } }));
    vi.stubGlobal('fetch', request);
    const store = new PluginStore(tempDir());
    store.updateRuntime({ activeRepoRoot: null, conversationIdForRepo: 'untracked' });
    expect(await resolveTargetRepo(store, undefined, { conversationId: 'untracked' })).toBe(root);
    expect(request).toHaveBeenCalledWith(expect.stringContaining('/GetConversation'),
      expect.objectContaining({ body: JSON.stringify({ conversationId: 'untracked' }) }));
    expect(await resolveTargetRepo(store, undefined, extractContextFromMeta({ 'antigravity.google/project_id': 'p' }))).toBe(root);
  });

  it.skipIf(!process.getBuiltinModule?.('node:sqlite'))('resolves desktop workspaces without a hook or LS credentials', async () => {
    const { DatabaseSync } = await import('node:sqlite');
    const dir = tempDir();
    vi.stubEnv('ANTIGRAVITY_APP_DATA_DIR', dir);
    const db = new DatabaseSync(path.join(dir, 'conversation_summaries.db'));
    const old = await repo();
    const current = await repo();
    try {
      db.exec('CREATE TABLE conversation_summaries (conversation_id text, workspace_uris text, project_id text)');
      const insert = db.prepare('INSERT INTO conversation_summaries VALUES (?, ?, ?)');
      insert.run('current', JSON.stringify([pathToFileURL(current).href]), 'project-c');
      insert.run('multi', JSON.stringify([old, current]), 'project-m');
      insert.run('empty', '[]', 'outside-of-project');
    } finally {
      db.close();
    }
    const store = new PluginStore(tempDir());
    store.updateRuntime({ activeRepoRoot: old, projectId: 'sidecar', conversationIdForRepo: 'current' });
    store.updateRuntime({ activeRepoRoot: current, conversationIdForRepo: 'multi' });
    store.updateRuntime({ activeRepoRoot: null, conversationIdForRepo: 'unrelated', activeWorkspacePath: dir });
    for (const id of ['multi', 'current', 'empty']) {
      const ctx = extractContextFromMeta({ 'antigravity.google/conversation_id': id });
      expect(await resolveTargetRepo(store, undefined, ctx)).toBe(id === 'empty' ? null : current);
    }
  });

  it('uses user view time for the global panel even when another conversation was updated later', async () => {
    const base = tempDir();
    vi.stubEnv('ANTIGRAVITY_APP_DATA_DIR', base);
    const dir = path.join(base, 'annotations');
    fs.mkdirSync(dir);
    const viewed = '00000000-0000-0000-0000-000000000001';
    const edited = '00000000-0000-0000-0000-000000000002';
    fs.writeFileSync(path.join(dir, viewed + '.pbtxt'), 'last_user_view_time:{seconds:100 nanos:123}');
    fs.writeFileSync(path.join(dir, edited + '.pbtxt'), 'last_user_view_time: { seconds: 98 }');
    expect(lastViewedConversationId()).toBe(viewed);
    const store = new PluginStore(tempDir());
    const check = async () => (await handleToolCall(store, 'app_refresh_state', { contextOnly: true }))
      .structuredContent?.activeConversationId;
    expect(await check()).toBe(viewed);
    fs.writeFileSync(path.join(dir, edited + '.pbtxt'), 'last_user_view_time:{seconds:110}');
    expect(await check()).toBe(edited);
  });

  it('shows which repository it followed, and why', () => {
    expect(HEADER).toMatch(/followingWorkspace/);
    expect(HEADER).toMatch(/repo-identity/);
    expect(getMessages('zh').header.followingWorkspace('/repo')).toMatch(/自动跟随当前会话的工作区/);
    expect(getMessages('en').header.followingWorkspace('/repo')).toMatch(/Following current session workspace/);
  });
});
