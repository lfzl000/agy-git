import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { projectLines } from '../shared/line-history.js';
import { prepareSelection, type Selection } from './selection.js';
import {
  assertNoOperationInProgress,
  assertPathInsideRepo,
  commitFiles,
  getRepoStatus,
  pushRemote,
  resolvePushRemote,
  runGit,
} from '../shared/git.js';
import { resolveCommitRules } from '../shared/commit-rules.js';
import type { PluginStore } from '../shared/store.js';
import { normalizeLocale, type CommitDraft, type UiLocale } from '../shared/types.js';
import { handleToolCall, resolveTargetRepo } from '../server/tools.js';

const busy = new Set<string>();

function overviewText(locale: UiLocale) {
  return locale === 'en'
    ? {
        conflicts: 'Resolve merge conflicts first',
        detached: 'HEAD is detached; switch to a branch first',
        noChanges: 'No committable changes in this session',
        noAllChanges: 'No committable changes in this repository',
        overlap: (file: string) => `Overlapping edits in ${file}; confirm in the Git panel`,
        sharedNoHistory: (file: string) => `Shared file ${file} has no line history; confirm in the Git panel`,
        renameOrPartial: 'Renamed or partially staged files detected; confirm scope in the Git panel',
        initialOtherStaged: 'Initial commit includes other staged files; confirm scope in the Git panel',
        specialFile: 'Special files detected; confirm scope in the Git panel',
        invalidSession: 'Unable to identify the current session',
        noRepo: 'No Git repository found for this session',
        repoBusy: 'Generation, commit, or push already in progress for this repository',
        noCommitsToPush: 'No commits to push on this branch',
        noRemote: 'No remote configured for this repository',
        sessionModeUnsupported: 'Quick commit needs background generation; select Auto or a background model in Git Settings',
        generating: (branch: string, n: number) => `${branch} · Generating commit message for ${n} ${n === 1 ? 'file' : 'files'}…`,
        generatingAll: (branch: string, n: number) => `${branch} · Generating commit message for all ${n} ${n === 1 ? 'file' : 'files'}…`,
        generateFailed: 'Generation failed; please try again',
        changedDuringRun: 'Session or changes changed during generation; commit cancelled',
        committing: (branch: string, n: number) => `${branch} · Committing ${n} ${n === 1 ? 'file' : 'files'}…`,
        committingAll: (branch: string, n: number) => `${branch} · Committing all ${n} ${n === 1 ? 'file' : 'files'}…`,
        pushing: (branch: string, setUpstream: boolean) =>
          setUpstream ? `${branch} · Pushing and setting upstream…` : `${branch} · Pushing…`,
      }
    : {
        conflicts: '请先解决合并冲突',
        detached: 'HEAD 已游离，请先切换到分支',
        noChanges: '本会话暂无可提交的改动',
        noAllChanges: '当前仓库暂无可提交的改动',
        overlap: (file: string) => `${file} 有重叠编辑，请在 Git 面板确认`,
        sharedNoHistory: (file: string) => `共用文件 ${file} 缺少逐行记录，请在 Git 面板确认`,
        renameOrPartial: '有重命名或部分暂存的文件，请在 Git 面板确认范围',
        initialOtherStaged: '首次提交含其他暂存文件，请在 Git 面板确认范围',
        specialFile: '特殊文件请在 Git 面板确认范围',
        invalidSession: '无法识别当前会话',
        noRepo: '未找到本会话的 Git 仓库',
        repoBusy: '此仓库正在生成、提交或推送，请稍候',
        noCommitsToPush: '当前分支暂无可推送的提交',
        noRemote: '当前仓库没有配置任何远端，无法推送',
        sessionModeUnsupported: '概览需要后台生成，请在 Git 设置中选择「自动选择」或指定后台模型',
        generating: (branch: string, n: number) => `${branch} · 正在为 ${n} 个文件生成提交信息…`,
        generatingAll: (branch: string, n: number) => `${branch} · 正在为全部 ${n} 个文件生成提交信息…`,
        generateFailed: '生成失败，请重试',
        changedDuringRun: '会话或改动已变化，已取消提交',
        committing: (branch: string, n: number) => `${branch} · 正在提交 ${n} 个文件…`,
        committingAll: (branch: string, n: number) => `${branch} · 正在提交全部 ${n} 个文件…`,
        pushing: (branch: string, setUpstream: boolean) =>
          setUpstream ? `${branch} · 正在推送并建立上游…` : `${branch} · 正在推送…`,
      };
}

async function scope(store: PluginStore, repo: string, conversationId: string, locale: UiLocale) {
  const msg = overviewText(locale);
  const status = await getRepoStatus(repo);
  if (status.hasConflicts) throw new Error(msg.conflicts);
  if (status.isDetached) throw new Error(msg.detached);
  const groups = await store.buildSessionGroups(repo, status.files, conversationId);
  const entries = groups.find(group => group.isCurrent)?.files;
  if (!entries?.length) throw new Error(msg.noChanges);
  const selection: Selection = new Map();
  const snapshot = store.getSnapshot(repo);
  const files: string[] = [];
  for (const file of entries) {
    const history = snapshot.files[file.path]?.lines;
    const shared = file.sharedWith.length > 0;
    if (history?.conflict) throw new Error(msg.overlap(file.path));
    if (shared && !history?.tags) throw new Error(msg.sharedNoHistory(file.path));
    if (file.origPath || (file.staged && file.unstaged)) {
      throw new Error(msg.renameOrPartial);
    }
    if (history?.tags && (shared || history.tags.some(tag => tag !== '=' && tag.slice(1) !== conversationId))) {
      const part = await projectLines(repo, file.path, file.untracked, history, conversationId);
      if (!part.changed) continue;
      selection.set(file.path, part);
    }
    files.push(file.path);
  }
  if (!files.length) throw new Error(msg.noChanges);
  if (status.isInitialCommit && groups.some(group => !group.isCurrent && group.files.some(file => file.staged))) {
    throw new Error(msg.initialOtherStaged);
  }

  // The prompt's diff is truncated. Check every target, including binary and
  // untracked files, for edits while the model was running.
  const head = status.isInitialCommit ? null : (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
  const stamps = entries.map(file => {
    const { absPath } = assertPathInsideRepo(repo, file.path);
    const stat = fs.lstatSync(absPath, { bigint: true, throwIfNoEntry: false });
    if (stat && !stat.isFile()) throw new Error(msg.specialFile);
    return [file.path, file.indexStatus, file.workTreeStatus, stat?.ctimeNs.toString(), stat?.size.toString()];
  });
  return {
    branch: status.branch,
    files, head, selection,
    staged: new Set(entries.filter(file => file.staged).map(file => file.path)),
    key: JSON.stringify([head, status.branch, stamps, files, [...selection]]),
  };
}

export async function commitConversation(
  store: PluginStore,
  conversationId: string,
  progress: (text: string) => void,
  stillCurrent: () => Promise<boolean>,
) {
  const initialLocale = normalizeLocale(store.getPrefs().locale);
  const initialMsg = overviewText(initialLocale);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(conversationId)) throw new Error(initialMsg.invalidSession);
  const ctx = { conversationId, skipRemoteLookup: true };
  const repo = await resolveTargetRepo(store, undefined, ctx);
  if (!repo) throw new Error(initialMsg.noRepo);
  if (busy.has(repo)) throw new Error(initialMsg.repoBusy);
  busy.add(repo);
  let tempDir: string | undefined;
  try {
    const prefs = store.getPrefs();
    const locale = normalizeLocale(prefs.locale);
    const msg = overviewText(locale);
    const { files, branch, key, head, selection, staged } = await scope(store, repo, conversationId, locale);
    if (prefs.generationMode === 'session') {
      throw new Error(msg.sessionModeUnsupported);
    }
    progress(msg.generating(branch, files.length));
    let prepared;
    if (selection.size) {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-index-'));
      prepared = await prepareSelection(repo, head, files, selection, path.join(tempDir, 'index'));
    }
    const requestId = randomUUID();
    // A request ID keeps this transient result out of the full panel's draft.
    const result = await handleToolCall(store, 'app_generate_ai_draft', {
      repoPath: repo, sessionId: conversationId, files, requestId,
      generationMode: prefs.generationMode ?? 'auto', openaiBaseUrl: prefs.openaiBaseUrl,
    }, { ...ctx, selectedDiff: prepared?.diff });
    const draft = result.structuredContent?.draft as CommitDraft | undefined;
    if (!result.structuredContent?.ok || !draft?.message.trim() || draft.requestId !== requestId) {
      throw new Error(result.content[0]?.text || msg.generateFailed);
    }
    if (await resolveTargetRepo(store, undefined, ctx) !== repo ||
        (await scope(store, repo, conversationId, locale)).key !== key || !(await stillCurrent())) {
      throw new Error(msg.changedDuringRun);
    }
    progress(msg.committing(branch, files.length));
    const rules = resolveCommitRules(repo, files, prefs);
    const trailer = prefs.includeSessionTrailer && rules.allowSessionTrailer ? conversationId : undefined;
    if (prepared) {
      await assertNoOperationInProgress(repo);
      const committed = await prepared.commit(store, draft.message, trailer, staged, conversationId);
      const after = await getRepoStatus(repo).catch(() => null);
      return { ...committed, remainingFiles: after?.files.length ?? 0 };
    }
    const committed = await commitFiles(repo, { files, message: draft.message, sessionTrailer: trailer });
    await store.withRepoLock(repo, () => {
      store.removeSessionFiles(repo, files);
      const snapshot = store.getSnapshot(repo);
      for (const file of files) delete snapshot.files[file];
      snapshot.head = committed.hash;
      store.saveSnapshot(repo, snapshot);
    });
    const after = await getRepoStatus(repo).catch(() => null);
    return { ...committed, remainingFiles: after?.files.length ?? 0 };
  } finally {
    busy.delete(repo);
    if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

async function scopeAll(repo: string, locale: UiLocale) {
  const msg = overviewText(locale);
  const status = await getRepoStatus(repo);
  if (status.hasConflicts) throw new Error(msg.conflicts);
  if (status.isDetached) throw new Error(msg.detached);
  if (!status.files.length) throw new Error(msg.noAllChanges);
  const head = status.isInitialCommit ? null : (await runGit(repo, ['rev-parse', 'HEAD'])).stdout.trim();
  const files = status.files.map(file => file.path);
  const stamps = status.files.map(file => {
    const { absPath } = assertPathInsideRepo(repo, file.path);
    const stat = fs.lstatSync(absPath, { bigint: true, throwIfNoEntry: false });
    return [
      file.path,
      file.origPath ?? '',
      file.indexStatus,
      file.workTreeStatus,
      stat?.ctimeNs.toString(),
      stat?.size.toString(),
    ];
  });
  return {
    branch: status.branch,
    files,
    head,
    key: JSON.stringify([head, status.branch, stamps]),
  };
}

export async function commitAllChanges(
  store: PluginStore,
  conversationId: string,
  progress: (text: string) => void,
  stillCurrent: () => Promise<boolean>,
) {
  const initialLocale = normalizeLocale(store.getPrefs().locale);
  const initialMsg = overviewText(initialLocale);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(conversationId)) throw new Error(initialMsg.invalidSession);
  const ctx = { conversationId, skipRemoteLookup: true };
  const repo = await resolveTargetRepo(store, undefined, ctx);
  if (!repo) throw new Error(initialMsg.noRepo);
  if (busy.has(repo)) throw new Error(initialMsg.repoBusy);
  busy.add(repo);
  try {
    const prefs = store.getPrefs();
    const locale = normalizeLocale(prefs.locale);
    const msg = overviewText(locale);
    const { files, branch, key } = await scopeAll(repo, locale);
    await assertNoOperationInProgress(repo);
    if (prefs.generationMode === 'session') {
      throw new Error(msg.sessionModeUnsupported);
    }
    progress(msg.generatingAll(branch, files.length));
    const requestId = randomUUID();
    // A request ID keeps this transient result out of the full panel's draft.
    const result = await handleToolCall(store, 'app_generate_ai_draft', {
      repoPath: repo, files, requestId,
      generationMode: prefs.generationMode ?? 'auto', openaiBaseUrl: prefs.openaiBaseUrl,
    }, ctx);
    const draft = result.structuredContent?.draft as CommitDraft | undefined;
    if (!result.structuredContent?.ok || !draft?.message.trim() || draft.requestId !== requestId) {
      throw new Error(result.content[0]?.text || msg.generateFailed);
    }
    if (await resolveTargetRepo(store, undefined, ctx) !== repo ||
        (await scopeAll(repo, locale)).key !== key || !(await stillCurrent())) {
      throw new Error(msg.changedDuringRun);
    }
    progress(msg.committingAll(branch, files.length));
    await assertNoOperationInProgress(repo);
    const rules = resolveCommitRules(repo, files, prefs);
    const trailer = prefs.includeSessionTrailer && rules.allowSessionTrailer ? conversationId : undefined;
    const committed = await commitFiles(repo, { stageAll: true, message: draft.message, sessionTrailer: trailer });
    const after = await getRepoStatus(repo).catch(() => null);
    await store.withRepoLock(repo, () => {
      if (after) {
        const dirtyPaths = new Set(after.files.map(file => file.path));
        store.pruneCleanSessionFiles(repo, dirtyPaths);
        const snapshot = store.getSnapshot(repo);
        const nextFiles: typeof snapshot.files = Object.create(null);
        for (const [relPath, info] of Object.entries(snapshot.files)) {
          if (dirtyPaths.has(relPath)) {
            nextFiles[relPath] = { status: info.status, mtimeMs: info.mtimeMs, size: info.size };
          }
        }
        snapshot.files = nextFiles;
        snapshot.head = committed.hash;
        store.saveSnapshot(repo, snapshot);
      } else {
        const committedPaths = Array.from(new Set([...files, ...committed.committedFiles]));
        store.removeSessionFiles(repo, committedPaths);
        const snapshot = store.getSnapshot(repo);
        for (const file of committedPaths) delete snapshot.files[file];
        snapshot.head = committed.hash;
        store.saveSnapshot(repo, snapshot);
      }
    });
    return { ...committed, remainingFiles: after?.files.length ?? 0 };
  } finally {
    busy.delete(repo);
  }
}

export interface PushConversationResult {
  branch: string;
  upstream?: string;
  setUpstream: boolean;
  ahead: number;
  output: string;
  upToDate: boolean;
}

export async function pushConversation(
  store: PluginStore,
  conversationId: string,
  progress: (text: string) => void,
): Promise<PushConversationResult> {
  const initialLocale = normalizeLocale(store.getPrefs().locale);
  const initialMsg = overviewText(initialLocale);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(conversationId)) throw new Error(initialMsg.invalidSession);
  const ctx = { conversationId, skipRemoteLookup: true };
  const repo = await resolveTargetRepo(store, undefined, ctx);
  if (!repo) throw new Error(initialMsg.noRepo);
  if (busy.has(repo)) throw new Error(initialMsg.repoBusy);
  busy.add(repo);
  try {
    const locale = normalizeLocale(store.getPrefs().locale);
    const msg = overviewText(locale);
    const status = await getRepoStatus(repo);
    if (status.hasConflicts) throw new Error(msg.conflicts);
    if (status.isDetached) throw new Error(msg.detached);
    if (status.isInitialCommit) throw new Error(msg.noCommitsToPush);
    await assertNoOperationInProgress(repo);
    const setUpstream = !status.upstream;
    if (setUpstream) {
      const remote = await resolvePushRemote(repo, status.branch);
      if (!remote) throw new Error(msg.noRemote);
    }
    progress(msg.pushing(status.branch, setUpstream));
    const output = await pushRemote(repo, setUpstream);
    return {
      branch: status.branch,
      upstream: status.upstream,
      setUpstream,
      ahead: status.ahead,
      output,
      upToDate: /Everything up-to-date/i.test(output),
    };
  } finally {
    busy.delete(repo);
  }
}
