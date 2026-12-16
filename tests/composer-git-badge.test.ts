import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installButton, type ComposerRepoInfo, type TickResult } from '../src/overview/button.js';
import { isConversationWindow } from '../src/overview/desktop.js';
import {
  createComposerRepoTracker,
  readHeadBranch,
  resolveGitDir,
  resolveProjectRepoByHints,
} from '../src/overview/repo-info.js';
import { runGit } from '../src/shared/git.js';
import { PluginStore } from '../src/shared/store.js';

const tempDirs: string[] = [];

function makeTempDir(prefix = 'agy-composer-'): string {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  tempDirs.push(dir);
  return dir;
}

async function initRepo(dir: string, branch = 'main') {
  fs.mkdirSync(dir, { recursive: true });
  await runGit(dir, ['init', '-b', branch]);
  await runGit(dir, ['config', 'user.name', 'Test']);
  await runGit(dir, ['config', 'user.email', 'test@example.com']);
  await runGit(dir, ['commit', '--allow-empty', '-m', 'init']);
}

afterEach(() => {
  vi.unstubAllEnvs();
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('composer repo & branch resolution', () => {
  it('reads regular branches, slashed branches, detached HEAD, and worktrees directly from HEAD', async () => {
    const base = makeTempDir();
    const repo = path.join(base, 'match4');
    await initRepo(repo, 'main');
    expect(resolveGitDir(repo)).toBe(path.join(repo, '.git'));
    expect(readHeadBranch(repo)).toBe('main');

    await runGit(repo, ['checkout', '-b', 'feat/composer-git']);
    expect(readHeadBranch(repo)).toBe('feat/composer-git');

    const wt = path.join(base, 'match4-wt');
    await runGit(repo, ['worktree', 'add', '-b', 'hotfix/ui', wt]);
    expect(readHeadBranch(wt)).toBe('hotfix/ui');

    const sha = (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
    await runGit(repo, ['checkout', '--detach', sha]);
    expect(readHeadBranch(repo)).toBe(`HEAD@${sha.slice(0, 7)}`);
  });

  it('tracks live branch switches immediately without waiting for repo cache expiry', async () => {
    const base = makeTempDir();
    const repo = path.join(base, 'agy-git');
    await initRepo(repo, 'main');
    const store = new PluginStore(path.join(base, 'store'));
    store.updateRuntime({ activeRepoRoot: repo, conversationIdForRepo: 'conv-1' });

    const tracker = createComposerRepoTracker(store);
    const first = await tracker.resolve('conv-1');
    expect(first).toEqual({ repoName: 'agy-git', branch: 'main', repoRoot: repo });

    await runGit(repo, ['checkout', '-b', 'release/v0.3']);
    const second = await tracker.resolve('conv-1');
    expect(second).toEqual({ repoName: 'agy-git', branch: 'release/v0.3', repoRoot: repo });
  });

  it('resolves new-chat projects from header hints uniquely and ignores sidecars or ambiguity', async () => {
    const home = makeTempDir('agy-home-');
    vi.stubEnv('HOME', home);
    const projectsDir = path.join(home, '.gemini', 'config', 'projects');
    fs.mkdirSync(projectsDir, { recursive: true });

    const repoA = path.join(home, 'workspace', 'match4');
    const repoB = path.join(home, 'workspace', 'dup-1');
    const repoC = path.join(home, 'workspace', 'dup-2');
    await initRepo(repoA, 'dev');
    await initRepo(repoB, 'main');
    await initRepo(repoC, 'main');

    fs.writeFileSync(
      path.join(projectsDir, 'p1.json'),
      JSON.stringify({
        id: 'p1',
        name: 'match4',
        projectResources: { resources: [{ gitFolder: { folderUri: pathToFileURL(repoA).href } }] },
      }),
    );
    fs.writeFileSync(
      path.join(projectsDir, 'sidecar.json'),
      JSON.stringify({
        id: 'sidecar',
        name: 'match4',
        sidecar: { sidecarId: 'agy-git/overview' },
        projectResources: { resources: [{ gitFolder: { folderUri: pathToFileURL(repoB).href } }] },
      }),
    );
    fs.writeFileSync(
      path.join(projectsDir, 'dup1.json'),
      JSON.stringify({
        id: 'dup1',
        name: 'same-name',
        projectResources: { resources: [{ gitFolder: { folderUri: pathToFileURL(repoB).href } }] },
      }),
    );
    fs.writeFileSync(
      path.join(projectsDir, 'dup2.json'),
      JSON.stringify({
        id: 'dup2',
        name: 'same-name',
        projectResources: { resources: [{ gitFolder: { folderUri: pathToFileURL(repoC).href } }] },
      }),
    );

    expect(await resolveProjectRepoByHints(['本机', 'match4', '当前检出'])).toBe(repoA);
    expect(await resolveProjectRepoByHints(['same-name'])).toBeNull();
    expect(await resolveProjectRepoByHints(['unknown-project'])).toBeNull();

    const store = new PluginStore(path.join(home, 'store'));
    const tracker = createComposerRepoTracker(store);
    expect(await tracker.resolve('', ['本机', 'match4'])).toEqual({
      repoName: 'match4',
      branch: 'dev',
      repoRoot: repoA,
    });
  });

  it('attaches to both conversation routes and root new-chat pages only on localhost', () => {
    const base = { id: 'A84F', title: 'Antigravity', type: 'page', url: 'http://127.0.0.1:4567/c/abc' };
    expect(isConversationWindow(base)).toBe(true);
    expect(isConversationWindow({ ...base, url: 'http://127.0.0.1:4567/' })).toBe(true);
    expect(isConversationWindow({ ...base, url: 'http://localhost:4567/?new=1' })).toBe(true);
    expect(isConversationWindow({ ...base, url: 'http://127.0.0.1:4567/settings' })).toBe(false);
    expect(isConversationWindow({ ...base, url: 'https://example.com/' })).toBe(false);
  });
});

// Minimal DOM harness to execute `installButton.toString()` in isolation, verifying
// zero outer-scope references, exact flex-row placement, Powertools coexistence,
// project hint collection, and trusted click navigation.
class FakeElement {
  tagName: string;
  namespaceURI = 'http://www.w3.org/1999/xhtml';
  attrs = new Map<string, string>();
  dataset: Record<string, string> = {};
  style: Record<string, string> = { cssText: '' };
  children: FakeElement[] = [];
  parentElement: FakeElement | null = null;
  type = '';
  title = '';
  disabled = false;
  hidden = false;
  _text = '';
  onclick: ((event: { isTrusted: boolean; preventDefault: () => void; stopPropagation: () => void }) => void) | null = null;
  onmouseenter: (() => void) | null = null;
  onmouseleave: (() => void) | null = null;
  computedStyle: { display: string; flexDirection: string; overflowY: string; borderTopWidth?: string; borderBottomWidth?: string } = {
    display: 'block',
    flexDirection: 'row',
    overflowY: 'visible',
  };
  clicked = 0;

  constructor(tag: string, ns = 'http://www.w3.org/1999/xhtml') {
    this.tagName = tag.toUpperCase();
    this.namespaceURI = ns;
    const self = this;
    this.dataset = new Proxy(
      {},
      {
        set(_t, prop: string, value: string) {
          const attr = 'data-' + prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          self.attrs.set(attr, String(value));
          return true;
        },
        get(_t, prop: string) {
          const attr = 'data-' + prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          return self.attrs.get(attr);
        },
      },
    );
  }

  get textContent(): string {
    return this.children.length ? this.children.map((c) => c.textContent).join('') : this._text;
  }
  set textContent(v: string) {
    this._text = v;
    this.children = [];
  }
  get isConnected(): boolean {
    let cur: FakeElement | null = this;
    while (cur.parentElement) cur = cur.parentElement;
    return cur.tagName === 'BODY';
  }
  get nextSibling(): FakeElement | null {
    return this.nextElementSibling;
  }
  get nextElementSibling(): FakeElement | null {
    if (!this.parentElement) return null;
    const idx = this.parentElement.children.indexOf(this);
    return idx >= 0 && idx + 1 < this.parentElement.children.length ? this.parentElement.children[idx + 1] : null;
  }
  get previousElementSibling(): FakeElement | null {
    if (!this.parentElement) return null;
    const idx = this.parentElement.children.indexOf(this);
    return idx > 0 ? this.parentElement.children[idx - 1] : null;
  }
  get lastElementChild(): FakeElement | null {
    return this.children.length ? this.children[this.children.length - 1] : null;
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value);
  }
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null;
  }
  hasAttribute(name: string) {
    return this.attrs.has(name);
  }
  append(...nodes: FakeElement[]) {
    for (const node of nodes) {
      node.remove();
      node.parentElement = this;
      this.children.push(node);
    }
  }
  insertBefore(node: FakeElement, ref: FakeElement | null) {
    node.remove();
    node.parentElement = this;
    if (!ref) {
      this.children.push(node);
      return node;
    }
    const idx = this.children.indexOf(ref);
    if (idx === -1) this.children.push(node);
    else this.children.splice(idx, 0, node);
    return node;
  }
  remove() {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }
  click() {
    this.clicked += 1;
  }
  matchesSingle(part: string): boolean {
    const trimmed = part.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('.')) {
      const classes = (this.attrs.get('class') || '').split(/\s+/);
      return classes.includes(trimmed.slice(1));
    }
    const attrEq = /^([a-z0-9]*)?\[([^=\]]+)="([^"]*)"\]$/i.exec(trimmed);
    if (attrEq) {
      const [, tag, key, val] = attrEq;
      if (tag && this.tagName !== tag.toUpperCase()) return false;
      return this.attrs.get(key) === val;
    }
    const attrHas = /^\[([^=\]]+)\]$/.exec(trimmed);
    if (attrHas) return this.attrs.has(attrHas[1]);
    return this.tagName === trimmed.toUpperCase();
  }
  matches(selector: string): boolean {
    return selector.split(',').some((branch) => {
      const tokens = branch.trim().split(/\s+/);
      if (!this.matchesSingle(tokens[tokens.length - 1])) return false;
      let cur = this.parentElement;
      for (let i = tokens.length - 2; i >= 0; i--) {
        while (cur && !cur.matchesSingle(tokens[i])) cur = cur.parentElement;
        if (!cur) return false;
        cur = cur.parentElement;
      }
      return true;
    });
  }
  closest(selector: string): FakeElement | null {
    let cur: FakeElement | null = this;
    while (cur) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }
  querySelectorAll(selector: string): FakeElement[] {
    const out: FakeElement[] = [];
    const walk = (node: FakeElement) => {
      for (const child of node.children) {
        if (child.matches(selector)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector: string): FakeElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function createFakeDom(pathname = '/c/conv-1') {
  const body = new FakeElement('body');
  const assigned: string[] = [];
  const doc = {
    body,
    createElement: (tag: string) => new FakeElement(tag),
    createElementNS: (ns: string, tag: string) => new FakeElement(tag, ns),
    querySelector: (sel: string) => body.querySelector(sel),
    querySelectorAll: (sel: string) => body.querySelectorAll(sel),
  };
  const loc = {
    pathname,
    assign: (url: string) => {
      assigned.push(url);
    },
  };
  const getComputedStyle = (el: FakeElement) => el.computedStyle;
  const instantiate = new Function(
    'document',
    'location',
    'getComputedStyle',
    `return (${installButton.toString()})();`,
  ) as (
    d: typeof doc,
    l: typeof loc,
    g: typeof getComputedStyle,
  ) => { tick: (f?: unknown, locale?: 'zh' | 'en', repo?: ComposerRepoInfo | null) => TickResult; pending: () => string };
  return { body, doc, loc, assigned, api: instantiate(doc, loc, getComputedStyle) };
}

describe('serialized composer badge DOM behavior', () => {
  it('mounts right after the model selector flex anchor, coexists with Powertools, and opens the Git panel on click', () => {
    const { body, loc, assigned, api } = createFakeDom('/c/conv-1');

    // Build composer structure: header + card containing toolbar -> left flex group -> [plus, wrapper(inline-flex -> model)]
    const view = new FakeElement('div');
    view.setAttribute('data-testid', 'conversation-view');
    const newChatHeader = new FakeElement('div');
    const hostBtn = new FakeElement('button');
    hostBtn.textContent = '本机';
    const projectBtn = new FakeElement('button');
    projectBtn.textContent = 'match4';
    newChatHeader.append(hostBtn, projectBtn);

    const card = new FakeElement('div');
    card.setAttribute('class', 'surface-composer-card');
    const leftGroup = new FakeElement('div');
    leftGroup.computedStyle = { display: 'flex', flexDirection: 'row', overflowY: 'visible' };
    const plusBtn = new FakeElement('button');
    const modelWrap = new FakeElement('span');
    modelWrap.computedStyle = { display: 'inline-flex', flexDirection: 'row', overflowY: 'visible' };
    const modelBtn = new FakeElement('button');
    modelBtn.setAttribute('data-testid', 'model-selector-trigger');
    modelBtn.textContent = 'Gemini 4 Neon High';
    modelWrap.append(modelBtn);
    const powertoolsRing = new FakeElement('span');
    powertoolsRing.setAttribute('data-agy-powertools-root', 'ring');
    leftGroup.append(plusBtn, modelWrap, powertoolsRing);
    card.append(leftGroup);
    view.append(newChatHeader, card);
    body.append(view);

    const repo: ComposerRepoInfo = { repoName: 'match4', branch: 'main', repoRoot: '/Users/test/match4' };
    const res = api.tick(undefined, 'zh', repo);
    expect(res.conversationId).toBe('conv-1');
    expect(res.projectHints).toEqual(['本机', 'match4']);

    // Escaped inline-flex wrapper and mounted after Powertools ring in the outer flex row.
    expect(modelWrap.children).toHaveLength(1);
    const badge = leftGroup.children[3];
    expect(badge?.getAttribute('data-testid')).toBe('agy-git-composer-badge');
    expect(badge?.querySelector('[data-agy-git-part="repo"]')?.textContent).toBe('match4');
    expect(badge?.querySelector('[data-agy-git-part="branch"]')?.textContent).toBe('main');
    expect(badge?.title).toContain('点击打开 Git 会话管理面板');

    // Re-ticking with English locale updates tooltip cleanly without duplicating nodes.
    api.tick(undefined, 'en', { ...repo, branch: 'feat/ui' });
    expect(leftGroup.children.filter((c) => c.getAttribute('data-testid') === 'agy-git-composer-badge')).toHaveLength(1);
    expect(badge?.querySelector('[data-agy-git-part="branch"]')?.textContent).toBe('feat/ui');
    expect(badge?.title).toContain('Click to open Git panel');

    // Untrusted click is ignored; trusted click falls back to location.assign when sidebar link is absent.
    let prevented = false;
    let stopped = false;
    badge?.onclick?.({ isTrusted: false, preventDefault: () => { prevented = true; }, stopPropagation: () => { stopped = true; } });
    expect(prevented).toBe(true);
    expect(stopped).toBe(true);
    expect(assigned).toEqual([]);

    badge?.onclick?.({ isTrusted: true, preventDefault: () => {}, stopPropagation: () => {} });
    expect(assigned).toEqual(['/view/mcp-app%2Fagy-git_git%2Fopen_git_panel']);

    // When the sidebar link exists, clicking the badge uses SPA link click instead of location.assign.
    const sidebarLink = new FakeElement('a');
    sidebarLink.setAttribute('href', '/view/mcp-app%2Fagy-git_git%2Fopen_git_panel');
    body.append(sidebarLink);
    badge?.onclick?.({ isTrusted: true, preventDefault: () => {}, stopPropagation: () => {} });
    expect(sidebarLink.clicked).toBe(1);
    expect(assigned).toHaveLength(1);

    // Passing null repo removes the badge cleanly.
    api.tick(undefined, 'zh', null);
    expect(body.querySelector('[data-testid="agy-git-composer-badge"]')).toBeNull();
    // Moving to a thread container ignores message buttons as project hints.
    const thread = new FakeElement('div');
    const step = new FakeElement('div');
    step.setAttribute('data-testid', 'user-input-step');
    const msgBtn = new FakeElement('button');
    msgBtn.textContent = 'match4';
    step.append(msgBtn);
    thread.append(step);
    newChatHeader.remove();
    view.insertBefore(thread, card);
    loc.pathname = '/c/non-git';
    expect(api.tick(undefined, 'zh', null).projectHints).toEqual([]);
  });

  it('mounts the push button right after the commit button, handles trusted push clicks, and highlights after commit', () => {
    const { body, api } = createFakeDom('/c/conv-1');

    const panel = new FakeElement('div');
    panel.setAttribute('data-testid', 'overview-panel');
    const scrollHost = new FakeElement('div');
    scrollHost.computedStyle = { display: 'block', flexDirection: 'column', overflowY: 'auto' };
    panel.append(scrollHost);
    body.append(panel);

    const initial = api.tick(undefined, 'zh', null);
    expect(initial.intent).toBe('');

    const root = scrollHost.querySelector('[data-agy-ext-root="agy-git"]');
    expect(root).not.toBeNull();
    const actionsRow = root?.children[0];
    expect(actionsRow?.children.map((el) => el.getAttribute('data-testid'))).toEqual([
      'agy-git-quick-commit',
      'agy-git-quick-push',
      'agy-git-open-panel',
    ]);

    const commitBtn = body.querySelector('[data-testid="agy-git-quick-commit"]')!;
    const commitAllBtn = body.querySelector('[data-testid="agy-git-quick-commit-all"]')!;
    const pushBtn = body.querySelector('[data-testid="agy-git-quick-push"]')!;
    expect(actionsRow?.getAttribute('role')).toBe('group');
    expect(root?.children[1]).toBe(commitAllBtn);
    expect(commitAllBtn.textContent).toBe('提交所有修改');
    expect(pushBtn.textContent).toBe('推送');
    expect(pushBtn.style.background ?? '').not.toContain('11%');

    // After a commit succeeds in this session, the push segment softly highlights within the same palette.
    api.tick({ id: 'conv-1', action: 'commit', state: 'success', text: '已提交 abc1234 · feat: demo' }, 'zh', null);
    expect(pushBtn.style.background).toContain('11%');
    expect(pushBtn.disabled).toBe(false);

    // Untrusted click is ignored.
    pushBtn.onclick?.({ isTrusted: false, preventDefault: () => {}, stopPropagation: () => {} });
    expect(api.tick(undefined, 'zh', null).intent).toBe('');
    expect(pushBtn.style.background).toBe('transparent');

    // Trusted click on commitAll queues commitAll and disables all three action buttons.
    commitAllBtn.onclick?.({ isTrusted: false, preventDefault: () => {}, stopPropagation: () => {} });
    expect(api.tick(undefined, 'zh', null).intent).toBe('');
    commitAllBtn.onclick?.({ isTrusted: true, preventDefault: () => {}, stopPropagation: () => {} });
    expect(commitBtn.disabled).toBe(true);
    expect(commitAllBtn.disabled).toBe(true);
    expect(pushBtn.disabled).toBe(true);
    expect(commitAllBtn.textContent).toBe('正在检查改动…');

    const commitAllTick = api.tick(undefined, 'zh', null);
    expect(commitAllTick.intent).toBe('conv-1');
    expect(commitAllTick.action).toBe('commitAll');
    expect(commitBtn.disabled).toBe(true);
    expect(commitAllBtn.disabled).toBe(true);
    expect(pushBtn.disabled).toBe(true);

    // While commitAll is in-flight, labels reflect the active action in both locales.
    api.tick({ id: 'conv-1', action: 'commitAll', state: 'busy', text: 'main · 正在提交全部 3 个文件…' }, 'zh', null);
    expect(commitBtn.textContent).toBe('生成并提交本会话改动');
    expect(commitAllBtn.textContent).toBe('正在提交所有修改…');
    api.tick({ id: 'conv-1', action: 'commitAll', state: 'busy', text: 'main · Committing all 3 files…' }, 'en', null);
    expect(commitAllBtn.textContent).toBe('Committing all…');

    // After commitAll succeeds, buttons re-enable and push highlights softly.
    api.tick({ id: 'conv-1', action: 'commitAll', state: 'success', text: 'Committed all abc1234 (3 files)' }, 'en', null);
    expect(commitAllBtn.textContent).toBe('Commit All Changes');
    expect(commitBtn.disabled).toBe(false);
    expect(commitAllBtn.disabled).toBe(false);
    expect(pushBtn.disabled).toBe(false);
    expect(pushBtn.style.background).toContain('11%');

    // Trusted click queues a push intent and disables all buttons.
    pushBtn.onclick?.({ isTrusted: true, preventDefault: () => {}, stopPropagation: () => {} });
    expect(commitBtn.disabled).toBe(true);
    expect(commitAllBtn.disabled).toBe(true);
    expect(pushBtn.disabled).toBe(true);
    expect(pushBtn.textContent).toBe('Pushing…');

    const queuedTick = api.tick(undefined, 'zh', null);
    expect(queuedTick.intent).toBe('conv-1');
    expect(queuedTick.action).toBe('push');
    expect(commitBtn.disabled).toBe(true);
    expect(commitAllBtn.disabled).toBe(true);
    expect(pushBtn.disabled).toBe(true);

    // While push is in-flight, English locale updates labels cleanly.
    api.tick({ id: 'conv-1', action: 'push', state: 'busy', text: 'main · Pushing…' }, 'en', null);
    expect(commitBtn.textContent).toBe('Commit Session Changes');
    expect(commitAllBtn.textContent).toBe('Commit All Changes');
    expect(pushBtn.textContent).toBe('Pushing…');
    expect(commitBtn.disabled).toBe(true);
    expect(commitAllBtn.disabled).toBe(true);
    expect(pushBtn.disabled).toBe(true);

    // Once push finishes, all buttons re-enable with idle English labels.
    api.tick({ id: 'conv-1', action: 'push', state: 'success', text: 'Pushed main (1 commit)' }, 'en', null);
    expect(pushBtn.textContent).toBe('Push');
    expect(commitBtn.disabled).toBe(false);
    expect(commitAllBtn.disabled).toBe(false);
    expect(pushBtn.disabled).toBe(false);
    expect(pushBtn.style.background).toBe('transparent');
  });

  it('pins the action bar right below the fixed overview nav items and above dynamic task sections', () => {
    const { body, api } = createFakeDom('/c/conv-1');

    // Case 1: nav section lives inside the scrolling body alongside Background Tasks and Task Progress.
    const panel = new FakeElement('div');
    panel.setAttribute('data-testid', 'overview-panel');
    const header = new FakeElement('div');
    header.textContent = '概览';
    const scrollHost = new FakeElement('div');
    scrollHost.computedStyle = { display: 'block', flexDirection: 'column', overflowY: 'auto' };

    const nav = new FakeElement('div');
    nav.computedStyle = { display: 'block', flexDirection: 'column', overflowY: 'visible', borderBottomWidth: '1px' };
    for (const label of ['审查 +303 -19', '文件', '终端', '插件']) {
      const btn = new FakeElement('button');
      btn.textContent = label;
      nav.append(btn);
    }
    const bgTasks = new FakeElement('div');
    bgTasks.textContent = '后台任务 1';
    const progress = new FakeElement('div');
    progress.textContent = '任务进度 4/4';
    scrollHost.append(nav, bgTasks, progress);
    panel.append(header, scrollHost);
    body.append(panel);

    api.tick(undefined, 'zh', null);
    const root = scrollHost.querySelector('[data-agy-ext-root="agy-git"]')!;
    expect(scrollHost.children).toEqual([nav, root, bgTasks, progress]);
    expect(root.style.borderTop).toBe('none');
    expect(root.style.borderBottom).toContain('1px solid');

    // Removing Background Tasks and growing Task Progress keeps root fixed right after nav.
    bgTasks.remove();
    const extraStep = new FakeElement('div');
    extraStep.textContent = 'Review auth token refresh flow';
    progress.append(extraStep);
    api.tick(undefined, 'zh', null);
    expect(scrollHost.children).toEqual([nav, root, progress]);

    // Case 2: nav section is a direct child of panel before the scrolling body (English labels).
    panel.remove();
    const panel2 = new FakeElement('div');
    panel2.setAttribute('data-testid', 'overview-panel');
    const header2 = new FakeElement('div');
    header2.textContent = 'Overview';
    const nav2 = new FakeElement('div');
    for (const label of ['Review +12 -3', 'Files', 'Terminal', 'Plugins']) {
      const btn = new FakeElement('button');
      btn.textContent = label;
      nav2.append(btn);
    }
    const scrollHost2 = new FakeElement('div');
    scrollHost2.computedStyle = { display: 'block', flexDirection: 'column', overflowY: 'auto', borderTopWidth: '1px' };
    const tasks2 = new FakeElement('div');
    tasks2.textContent = 'Task Progress 2/4';
    scrollHost2.append(tasks2);
    panel2.append(header2, nav2, scrollHost2);
    body.append(panel2);

    api.tick(undefined, 'en', null);
    const root2 = panel2.querySelector('[data-agy-ext-root="agy-git"]')!;
    expect(panel2.children).toEqual([header2, nav2, root2, scrollHost2]);
    expect(root2.style.borderTop).toContain('1px solid');
    expect(root2.style.borderBottom).toBe('none');

    // Case 3: flat nav rows directly inside the scrolling host (no wrapper around nav rows).
    panel2.remove();
    const panel3 = new FakeElement('div');
    panel3.setAttribute('data-testid', 'overview-panel');
    const scrollHost3 = new FakeElement('div');
    scrollHost3.computedStyle = { display: 'block', flexDirection: 'column', overflowY: 'auto' };
    const r1 = new FakeElement('button');
    r1.textContent = '审查 +1 -0';
    const r2 = new FakeElement('button');
    r2.textContent = '文件';
    const r3 = new FakeElement('button');
    r3.textContent = '终端';
    const r4 = new FakeElement('button');
    r4.textContent = '插件';
    const bg3 = new FakeElement('div');
    bg3.textContent = '后台任务 1';
    scrollHost3.append(r1, r2, r3, r4, bg3);
    panel3.append(scrollHost3);
    body.append(panel3);

    api.tick(undefined, 'zh', null);
    const root3 = scrollHost3.querySelector('[data-agy-ext-root="agy-git"]')!;
    expect(scrollHost3.children).toEqual([r1, r2, r3, r4, root3, bg3]);
  });
});
