import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { installButton, type Feedback, type OverviewAction, type TickResult } from './button.js';
import { commitAllChanges, commitConversation, pushConversation } from './commit.js';
import { createComposerRepoTracker } from './repo-info.js';
import { PluginStore } from '../shared/store.js';
import { normalizeLocale } from '../shared/types.js';

interface Target { type: string; title: string; url: string; id: string }

export function isConversationWindow(target: Target) {
  if (target.type !== 'page' || !/(?:^| )Antigravity$/.test(target.title) || !/^[a-f0-9]+$/i.test(target.id)) {
    return false;
  }
  try {
    const url = new URL(target.url);
    const localHost = url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '[::1]';
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !localHost || !url.port) return false;
    return url.pathname === '/' || /^\/c\/[a-zA-Z0-9_-]+(?:\/|$)/.test(url.pathname);
  } catch {
    return false;
  }
}

// One connection per desktop window. No listener, HTTP server or privileged
// page binding. All evaluations are confined to the main frame's isolated world.
async function attach(socket: WebSocket, store: PluginStore) {
  let seq = 0;
  const pending = new Map<number, (message: { result?: unknown; error?: unknown }) => void>();
  socket.onmessage = event => {
    const message = JSON.parse(String(event.data));
    pending.get(message.id)?.(message);
  };
  function call<T>(method: string, params: object = {}): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => reject(new Error('桌面窗口响应超时')), 5000);
      pending.set(id, message => {
        clearTimeout(timer);
        pending.delete(id);
        if (message.error) reject(new Error(method + ' 失败'));
        else resolve(message.result as T);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  const { frameTree } = await call<{ frameTree: { frame: { id: string } } }>('Page.getFrameTree');
  const { executionContextId } = await call<{ executionContextId: number }>('Page.createIsolatedWorld', {
    frameId: frameTree.frame.id, worldName: 'agy-git-overview',
  });
  async function evaluate<T = string>(expression: string) {
    const reply = await call<{ result: { value?: T }; exceptionDetails?: unknown }>('Runtime.evaluate', {
      expression, contextId: executionContextId, returnByValue: true,
    });
    if (reply.exceptionDetails) throw new Error('概览按钮加载失败');
    return reply.result.value;
  }
  await evaluate(`globalThis.agyGit = (${installButton.toString()})(); void 0`);
  const repoTracker = createComposerRepoTracker(store);
  let lastConvId = '';
  let lastHints: string[] = [];
  let lastHintsKey = '';
  let feedback: Feedback | undefined;
  let hideAt = 0;
  async function run(id: string, action: OverviewAction = 'commit') {
    const locale = normalizeLocale(store.getPrefs().locale);
    const progress = (text: string) => { feedback = { id, action, state: 'busy', text }; };
    if (action === 'push') {
      progress(locale === 'en' ? 'Pushing…' : '正在推送…');
      try {
        const result = await pushConversation(store, id, progress);
        const text = result.upToDate
          ? (locale === 'en' ? `${result.branch} is already up to date` : `${result.branch} 已是最新，无需推送`)
          : result.ahead > 0
            ? (locale === 'en'
                ? `Pushed ${result.branch} (${result.ahead} ${result.ahead === 1 ? 'commit' : 'commits'})`
                : `已推送 ${result.branch}（${result.ahead} 个提交）`)
            : result.setUpstream
              ? (locale === 'en' ? `Pushed ${result.branch} and set upstream` : `已推送 ${result.branch} 并建立上游`)
              : (locale === 'en' ? `Pushed ${result.branch}` : `已推送 ${result.branch}`);
        feedback = { id, action, state: 'success', text };
      } catch (error) {
        const text = error instanceof Error ? error.message : (locale === 'en' ? 'Push failed' : '推送失败');
        feedback = { id, action, state: 'error', text: text.slice(0, 240) };
      }
      hideAt = Date.now() + 15000;
      return;
    }
    progress(locale === 'en' ? 'Checking changes…' : '正在检查改动…');
    try {
      const stillCurrent = async () => await evaluate('agyGit.pending()') === id;
      const result = action === 'commitAll'
        ? await commitAllChanges(store, id, progress, stillCurrent)
        : await commitConversation(store, id, progress, stillCurrent);
      const count = result.committedFiles.length;
      const remaining = result.remainingFiles ?? 0;
      const summary = action === 'commitAll'
        ? locale === 'en'
          ? remaining > 0
            ? `Committed all ${result.shortHash} (${count} ${count === 1 ? 'file' : 'files'}, ${remaining} remaining) · ${result.subject}`
            : `Committed all ${result.shortHash} (${count} ${count === 1 ? 'file' : 'files'}) · ${result.subject}`
          : remaining > 0
            ? `已提交全部修改 ${result.shortHash}（${count} 个文件，另有 ${remaining} 个剩余改动）· ${result.subject}`
            : `已提交全部修改 ${result.shortHash}（${count} 个文件）· ${result.subject}`
        : locale === 'en'
          ? remaining > 0
            ? `Committed ${result.shortHash} (${count} ${count === 1 ? 'file' : 'files'}, ${remaining} other uncommitted) · ${result.subject}`
            : `Committed ${result.shortHash} (${count} ${count === 1 ? 'file' : 'files'}) · ${result.subject}`
          : remaining > 0
            ? `已提交 ${result.shortHash}（${count} 个文件，另有 ${remaining} 个未归属或其他会话改动）· ${result.subject}`
            : `已提交 ${result.shortHash}（${count} 个文件）· ${result.subject}`;
      feedback = {
        id,
        action,
        state: 'success',
        text: summary,
      };
    } catch (error) {
      const text = error instanceof Error ? error.message : (locale === 'en' ? 'Commit failed' : '提交失败');
      feedback = { id, action, state: 'error', text: text.slice(0, 240) };
    }
    hideAt = Date.now() + 15000;
  }
  const parseAction = (action?: OverviewAction): OverviewAction =>
    action === 'push' ? 'push' : action === 'commitAll' ? 'commitAll' : 'commit';
  while (socket.readyState === WebSocket.OPEN) {
    if (feedback?.state !== 'busy' && Date.now() > hideAt) feedback = undefined;
    const locale = normalizeLocale(store.getPrefs().locale);
    let repo = await repoTracker.resolve(lastConvId, lastHints).catch(() => null);
    let state = await evaluate<TickResult>(
      `agyGit.tick(${JSON.stringify(feedback)}, ${JSON.stringify(locale)}, ${JSON.stringify(repo)})`,
    );
    let intent = state?.intent || '';
    let intentAction: OverviewAction = parseAction(state?.action);
    const nextConvId = state?.conversationId || '';
    const nextHints = Array.isArray(state?.projectHints) ? state.projectHints : [];
    const nextHintsKey = nextHints.join('\0');
    if (nextConvId !== lastConvId || nextHintsKey !== lastHintsKey) {
      lastConvId = nextConvId;
      lastHints = nextHints;
      lastHintsKey = nextHintsKey;
      const nextRepo = await repoTracker.resolve(lastConvId, lastHints).catch(() => null);
      if (
        nextRepo?.repoRoot !== repo?.repoRoot ||
        nextRepo?.repoName !== repo?.repoName ||
        nextRepo?.branch !== repo?.branch
      ) {
        repo = nextRepo;
        state = await evaluate<TickResult>(
          `agyGit.tick(${JSON.stringify(feedback)}, ${JSON.stringify(locale)}, ${JSON.stringify(repo)})`,
        );
        if (!intent && state?.intent) {
          intent = state.intent;
          intentAction = parseAction(state.action);
        }
      }
    }
    if (intent && feedback?.state !== 'busy') void run(intent, intentAction);
    await delay(600);
  }
}

export async function startDesktop() {
  const home = os.homedir();
  const base = process.platform === 'darwin' ? path.join(home, 'Library', 'Application Support')
    : process.platform === 'win32' ? process.env.APPDATA : process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  const userData = process.env.ANTIGRAVITY_USER_DATA_DIR || path.join(base || home, 'Antigravity');
  const appData = process.env.ANTIGRAVITY_APP_DATA_DIR ||= path.join(home, '.gemini', 'antigravity');
  const store = new PluginStore(process.env.AGY_GIT_DATA_DIR || process.env.PLUGIN_DATA || path.join(appData, 'plugin_data', 'agy-git'));
  const connected = new Set<string>();
  for (;;) {
    try {
      const port = Number((await fs.readFile(path.join(userData, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('无效端口');
      const host = '127.0.0.1:' + port;
      const response = await fetch('http://' + host + '/json/list', { redirect: 'error', signal: AbortSignal.timeout(3000) });
      const targets = await response.json() as Target[];
      for (const target of targets.filter(isConversationWindow)) {
        if (connected.has(target.id)) continue;
        const socket = new WebSocket('ws://' + host + '/devtools/page/' + target.id);
        connected.add(target.id);
        socket.onclose = () => connected.delete(target.id);
        socket.onopen = () => {
          void attach(socket, store).catch(error => {
            console.warn('[agy-git] 概览断开', error.message);
            socket.close();
          });
        };
      }
    } catch {
      // No desktop or no existing debugging port. Never start or relaunch it.
    }
    await delay(5000);
  }
}
