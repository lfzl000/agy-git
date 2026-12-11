import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  App as McpApp,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from '@modelcontextprotocol/ext-apps';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod/v4';
import type {
  CommitDraft,
  CommitLogEntry,
  CommitRuleInfo,
  CommitRuleSource,
  CommitSummary,
  GitFileEntry,
  PanelData,
  PanelTab,
  ResetMode,
  UserPrefs,
} from '../shared/types';
import { ChangesPage } from './components/ChangesPage';
import { DiscardDialog } from './components/DiscardDialog';
import { DiffDrawer } from './components/DiffDrawer';
import { Header } from './components/Header';
import { ResetDialog, RevertDialog, TagDialog } from './components/HistoryActions';
import { Icon } from './components/Icon';
import { OverviewTab } from './components/OverviewTab';
import { SettingsPage } from './components/SettingsPage';
import { StashDialog } from './components/StashDialog';
import { Workspace } from './components/Workspace';
import {
  groupChanges,
  groupSessions,
  normalizeViewMode,
  type ChangeGroupInput,
  type ChangeViewMode,
} from './changes-tree';
import {
  EMPTY_HISTORY_FILTER,
  HISTORY_PAGE_MAX,
  HISTORY_PAGE_SIZE,
  refKeyOf,
  type HistoryFilter,
  type RefRow,
} from './history';
import { modeOf, usePanelLayout } from './layout';
import { useSplit } from './split';

const ToggleAuxPaneResultSchema = z
  .object({
    isError: z.boolean().optional(),
  })
  .passthrough();

interface ToastState {
  type: 'info' | 'success' | 'error';
  text: string;
}

interface DiffDrawerState {
  title: string;
  filePath?: string;
  stagedMode?: boolean;
  diffText: string;
  loading: boolean;
  /** Force the overlay viewer even in a two-pane layout. The overview has no
   *  diff pane of its own, so a commit's file diff is a peek, not a pane. */
  overlay?: boolean;
}

/** localStorage key for the flat/tree presentation of the change list. */
const CHANGE_VIEW_KEY = 'agy-git.changesView';

function toFileUri(absPath: string): string {
  const normalized = absPath.replace(/\\/g, '/');
  const encoded = normalized
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return normalized.startsWith('/') ? `file://${encoded}` : `file:///${encoded}`;
}

function extractTextFromResult(result: CallToolResult): string {
  const firstText = result.content?.find((c) => c.type === 'text');
  return firstText && 'text' in firstText ? firstText.text : '';
}

export default function App() {
  const appRef = useRef<McpApp | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const draftSaveTimerRef = useRef<number | null>(null);
  const lastDraftTimestampRef = useRef<string | null>(null);
  const dirtyMessageRef = useRef(false);
  const lastRepoRootRef = useRef<string | null>(null);
  const lastAutoRefreshAtRef = useRef<number>(0);
  const autoCommittingRef = useRef(false);
  const aiJobIdRef = useRef(0);

  const [connected, setConnected] = useState(false);
  const [canSendMessage, setCanSendMessage] = useState(false);
  const [panelData, setPanelData] = useState<PanelData | null>(null);
  // Land on the changes tab: the panel's first job is showing what the last
  // turn touched, and the session grouping is one click away.
  const [activeTab, setActiveTab] = useState<PanelTab | 'settings'>('changes');
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [focusedSessionId, setFocusedSessionId] = useState<string | undefined>(undefined);
  const [commitMessage, setCommitMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [autoCommitting, setAutoCommitting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [diffDrawer, setDiffDrawer] = useState<DiffDrawerState | null>(null);

  // Changes page presentation. The view mode is a display preference, not
  // repository state, so it lives in localStorage rather than in the plugin
  // store (which the model also reads): collapsing/expanding groups is even
  // more transient and is reset by switching repositories.
  const [changeView, setChangeView] = useState<ChangeViewMode>(() => {
    try {
      return normalizeViewMode(window.localStorage.getItem(CHANGE_VIEW_KEY));
    } catch {
      return 'tree';
    }
  });
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(new Set());
  const [refreshingList, setRefreshingList] = useState(false);
  /** Paths awaiting confirmation before a bulk worktree discard. */
  const [discardPrompt, setDiscardPrompt] = useState<string[] | null>(null);

  // Overview tab: the followed ref, the selected commit, and that commit's
  // file list. Kept here (not in the component) because the diff pane and the
  // drawer are rendered by this shell, outside the tab body.
  // `selectedRef` is the selected COMMIT hash; `followedRef` is the branch or
  // tag whose history the list is showing (null = HEAD).
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [followedRef, setFollowedRef] = useState<RefRow | null>(null);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>(EMPTY_HISTORY_FILTER);
  const [overviewEntries, setOverviewEntries] = useState<CommitLogEntry[]>([]);
  const [historyLimit, setHistoryLimit] = useState(HISTORY_PAGE_SIZE);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [commitSummary, setCommitSummary] = useState<CommitSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [stashOpen, setStashOpen] = useState(false);
  // Which history action's confirmation is open. One field, because opening a
  // dialog closes the previous one by construction.
  const [actionDialog, setActionDialog] = useState<'revert' | 'reset' | 'tag' | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [resetPreview, setResetPreview] = useState<{ files: string[]; untracked: string[] } | null>(
    null,
  );
  const [resetPreviewLoading, setResetPreviewLoading] = useState(false);
  // Generation tokens: a slow response for a ref or commit the user already
  // moved away from must not overwrite the newer one.
  const historySeqRef = useRef(0);
  const summarySeqRef = useRef(0);
  const commitDiffSeqRef = useRef(0);

  // Layout is measured from the panel's own container, never from the viewport:
  // the auxiliary pane and the global view are two different geometries inside
  // the same host window, and the pane can be dragged narrower at any time.
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const layout = usePanelLayout(rootEl);
  const mode = modeOf(layout);
  const split = useSplit();

  const updateAutoCommitting = useCallback((next: boolean) => {
    autoCommittingRef.current = next;
    setAutoCommitting(next);
  }, []);

  const showToast = useCallback((type: ToastState['type'], text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const applyPanelPayload = useCallback(
    (next: PanelData, opts: { forceDraftSync?: boolean } = {}) => {
      const nextRoot = next.repo?.repoRoot ?? null;
      const repoChanged = nextRoot !== lastRepoRootRef.current;
      if (repoChanged) {
        lastRepoRootRef.current = nextRoot;
        lastDraftTimestampRef.current = null;
        dirtyMessageRef.current = false;
        setCommitMessage(next.draft?.message ?? '');
        setFocusedSessionId(undefined);
      }

      setPanelData(next);
      if (next.initialTab) {
        setActiveTab(next.initialTab);
      }

      const liveSet = new Set((next.repo?.files ?? []).map((f) => f.path));
      setSelectedFiles((prev) => {
        const kept = repoChanged
          ? new Set<string>()
          : new Set(Array.from(prev).filter((p) => liveSet.has(p)));
        if (kept.size > 0) return kept;

        const currentGroup = next.sessions.find((s) => s.isCurrent);
        if (currentGroup && currentGroup.files.length > 0) {
          setFocusedSessionId(currentGroup.conversationId);
          return new Set(currentGroup.files.map((f) => f.path));
        }

        if (next.sessions.length === 1) {
          const only = next.sessions[0];
          setFocusedSessionId(only.isUnassigned ? undefined : only.conversationId);
          return new Set(only.files.map((f) => f.path));
        }

        return new Set();
      });

      if (next.draft && next.draft.message) {
        const isNewDraft = next.draft.updatedAt !== lastDraftTimestampRef.current;
        const isAiUpdate = next.draft.source === 'ai' && isNewDraft;
        if (repoChanged || opts.forceDraftSync || isAiUpdate || (!dirtyMessageRef.current && isNewDraft)) {
          lastDraftTimestampRef.current = next.draft.updatedAt;
          setCommitMessage(next.draft.message);
          dirtyMessageRef.current = false;
          if (next.draft.source === 'ai' && !autoCommittingRef.current) {
            setAiGenerating(false);
          }
        }
      } else if (repoChanged) {
        setCommitMessage('');
      }
    },
    [],
  );

  const applyPanelPayloadRef = useRef(applyPanelPayload);
  applyPanelPayloadRef.current = applyPanelPayload;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  useEffect(() => {
    const app = new McpApp({ name: 'agy-git', version: '0.1.0' }, {});
    appRef.current = app;

    app.ontoolinput = ({ arguments: args }) => {
      const tab = args?.tab;
      if (tab === 'overview' || tab === 'changes') {
        setActiveTab(tab);
      }
    };

    app.ontoolresult = (result) => {
      if (result.isError) {
        showToastRef.current('error', extractTextFromResult(result) || '工具调用失败');
        return;
      }
      const sc = result.structuredContent as unknown as PanelData | undefined;
      if (sc && 'recentRepos' in sc) {
        applyPanelPayloadRef.current(sc, { forceDraftSync: sc.draft?.source === 'ai' });
      }
    };

    app.ontoolcancelled = () => {
      aiJobIdRef.current += 1;
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      setBusy(false);
      setAiGenerating(false);
      updateAutoCommitting(false);
    };

    const applyHostContext = (ctx: McpUiHostContext) => {
      if (ctx.theme) applyDocumentTheme(ctx.theme);
      if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
      if (ctx.displayMode) setFullscreen(ctx.displayMode === 'fullscreen');
    };
    app.onhostcontextchanged = applyHostContext;

    let cancelled = false;

    void (async () => {
      try {
        await app.connect();
        if (cancelled) return;

        const ctx = app.getHostContext();
        if (ctx) applyHostContext(ctx);

        const caps = app.getHostCapabilities();
        setCanSendMessage(Boolean(caps?.message));
        setConnected(true);

        const initial = await app.callServerTool({
          name: 'app_refresh_state',
          arguments: {},
        });
        if (!cancelled && !initial.isError && initial.structuredContent) {
          applyPanelPayloadRef.current(initial.structuredContent as unknown as PanelData);
        }
      } catch (err) {
        if (!cancelled) {
          showToastRef.current('error', `连接宿主失败：${err instanceof Error ? err.message : String(err)}`);
        }
      }
    })();

    return () => {
      cancelled = true;
      aiJobIdRef.current += 1;
      autoCommittingRef.current = false;
      if (pollTimerRef.current !== null) window.clearInterval(pollTimerRef.current);
      if (draftSaveTimerRef.current !== null) window.clearTimeout(draftSaveTimerRef.current);
    };
  }, []);

  const callTool = useCallback(
    async (name: string, args: Record<string, unknown> = {}) => {
      const app = appRef.current;
      if (!app) throw new Error('尚未连接到宿主');
      const result = await app.callServerTool({ name, arguments: args });
      if (result.isError) {
        throw new Error(extractTextFromResult(result) || `${name} 执行失败`);
      }
      return result;
    },
    [],
  );

  const currentRepoRoot = panelData?.repo?.repoRoot;

  /**
   * Refresh from the server.
   *
   * No `repoPath` is ever sent: the panel follows the session's workspace, and
   * letting the UI name a repository is what allowed a stale selection to
   * become the panel's subject. The server resolves the target from the hook's
   * live observation (see `resolveTargetRepo`).
   */
  const refreshState = useCallback(
    async (opts: { silent?: boolean; forceDraftSync?: boolean } = {}) => {
      if (!opts.silent) setBusy(true);
      try {
        const result = await callTool('app_refresh_state', {});
        const sc = result.structuredContent as unknown as PanelData | undefined;
        if (sc) applyPanelPayload(sc, { forceDraftSync: opts.forceDraftSync });
      } catch (err) {
        if (!opts.silent) {
          showToast('error', err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!opts.silent) setBusy(false);
      }
    },
    [applyPanelPayload, callTool, showToast],
  );

  // Auto-detect project switches when panel regains focus or becomes visible.
  useEffect(() => {
    if (!connected) return;
    const maybeAutoRefresh = () => {
      if (busy || aiGenerating) return;
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastAutoRefreshAtRef.current < 1500) return;
      lastAutoRefreshAtRef.current = now;
      void refreshState({ silent: true });
    };

    window.addEventListener('focus', maybeAutoRefresh);
    document.addEventListener('visibilitychange', maybeAutoRefresh);
    return () => {
      window.removeEventListener('focus', maybeAutoRefresh);
      document.removeEventListener('visibilitychange', maybeAutoRefresh);
    };
  }, [aiGenerating, busy, connected, refreshState]);

  const runPanelMutation = useCallback(
    async (fn: () => Promise<{ successMsg?: string; nextPanel?: PanelData }>) => {
      setBusy(true);
      try {
        const { successMsg, nextPanel } = await fn();
        if (nextPanel) applyPanelPayload(nextPanel);
        if (successMsg) showToast('success', successMsg);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(false);
      }
    },
    [applyPanelPayload, showToast],
  );

  const handleChangeMessage = (val: string) => {
    setCommitMessage(val);
    dirtyMessageRef.current = true;
    if (!currentRepoRoot) return;
    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = null;
    }

    const persist = () => {
      void callTool('app_save_draft', {
        repoPath: currentRepoRoot,
        message: val,
        ...(focusedSessionId ? { sessionId: focusedSessionId } : {}),
        files: Array.from(selectedFiles),
      })
        .then((res) => {
          const sc = res.structuredContent as { updatedAt?: string | null } | undefined;
          if (sc && 'updatedAt' in sc) {
            lastDraftTimestampRef.current = sc.updatedAt ?? null;
          }
        })
        .catch(() => undefined);
    };

    if (!val.trim()) {
      lastDraftTimestampRef.current = null;
      persist();
      return;
    }

    draftSaveTimerRef.current = window.setTimeout(persist, 400);
  };

  const handleSync = (action: 'fetch' | 'pull' | 'push', setUpstream = false) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('git_sync', {
        repoPath: currentRepoRoot,
        action,
        setUpstream,
      });
      const sc = res.structuredContent as { message?: string; panelData?: PanelData } | undefined;
      return {
        successMsg: sc?.message || extractTextFromResult(res) || `${action} 完成`,
        nextPanel: sc?.panelData,
      };
    });
  };

  const handleStageFiles = (files: string[], all = false) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('git_stage', {
        repoPath: currentRepoRoot,
        ...(all ? { all: true } : { files }),
      });
      const sc = res.structuredContent as { panelData?: PanelData } | undefined;
      return {
        successMsg: all ? '已暂存全部文件' : `已暂存 ${files.length} 个文件`,
        nextPanel: sc?.panelData,
      };
    });
  };

  const handleUnstageFiles = (files: string[], all = false) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('git_unstage', {
        repoPath: currentRepoRoot,
        ...(all ? { all: true } : { files }),
      });
      const sc = res.structuredContent as { panelData?: PanelData } | undefined;
      return {
        successMsg: all ? '已全部取消暂存' : `已取消暂存 ${files.length} 个文件`,
        nextPanel: sc?.panelData,
      };
    });
  };

  /** Merge a preference patch into the panel payload without a round trip:
   *  the server has already been told, so the local copy just catches up. */
  const nextPanelWithPrefs = (patch: Partial<PanelData['prefs']>) =>
    panelData ? { nextPanel: { ...panelData, prefs: { ...panelData.prefs, ...patch } } } : {};

  const handleCheckoutBranch = (name: string) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('git_branch', { repoPath: currentRepoRoot, action: 'checkout', name });
      const sc = res.structuredContent as { panelData?: PanelData } | undefined;
      return { successMsg: `已切换到分支 ${name}`, nextPanel: sc?.panelData };
    });
  };

  const handleCreateBranch = (name: string) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('git_branch', { repoPath: currentRepoRoot, action: 'create', name });
      const sc = res.structuredContent as { panelData?: PanelData } | undefined;
      return { successMsg: `已创建并切换到分支 ${name}`, nextPanel: sc?.panelData };
    });
  };

  const handlePushStash = (message: string) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('git_stash', {
        repoPath: currentRepoRoot,
        action: 'push',
        message: message || undefined,
        includeUntracked: true,
      });
      const sc = res.structuredContent as { message?: string; panelData?: PanelData } | undefined;
      return { successMsg: sc?.message || '已创建暂存记录', nextPanel: sc?.panelData };
    });
  };

  const handlePopStash = (ref: string) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('git_stash', { repoPath: currentRepoRoot, action: 'pop', ref });
      const sc = res.structuredContent as { message?: string; panelData?: PanelData } | undefined;
      return { successMsg: sc?.message || `已弹出 ${ref}`, nextPanel: sc?.panelData };
    });
  };

  const handleDropStash = (ref: string) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('git_stash', { repoPath: currentRepoRoot, action: 'drop', ref });
      const sc = res.structuredContent as { message?: string; panelData?: PanelData } | undefined;
      return { successMsg: sc?.message || `已删除 ${ref}`, nextPanel: sc?.panelData };
    });
  };

  const handleToggleTrailer = (checked: boolean) => {
    void runPanelMutation(async () => {
      await callTool('app_update_prefs', { includeSessionTrailer: checked });
      return nextPanelWithPrefs({ includeSessionTrailer: checked });
    });
  };

  const handleSaveCommitRules = async (commitRuleSource: CommitRuleSource, customCommitRules?: string) => {
    setBusy(true);
    try {
      const result = await callTool('app_update_prefs', {
        ...(currentRepoRoot ? { repoPath: currentRepoRoot } : {}),
        commitRuleSource,
        ...(customCommitRules === undefined ? {} : { customCommitRules }),
      });
      const saved = result.structuredContent as { prefs?: UserPrefs; commitRules?: CommitRuleInfo | null } | undefined;
      if (!saved?.prefs) throw new Error('宿主未返回保存后的设置');
      const { prefs, commitRules } = saved;
      setPanelData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          prefs,
          commitRules: prev.repo?.repoRoot === currentRepoRoot && commitRules !== undefined
            ? commitRules
            : prev.commitRules,
        };
      });
      showToast('success', '已保存提交规则设置');
    } finally {
      setBusy(false);
    }
  };

  const handleDiscardFile = (filePath: string) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      // Worktree side only: a staged snapshot is a separate decision the user
      // makes by unstaging, and `git checkout HEAD -- <path>` would drop both.
      const res = await callTool('app_discard_files', {
        repoPath: currentRepoRoot,
        files: [filePath],
        side: 'worktree',
      });
      const sc = res.structuredContent as { panelData?: PanelData } | undefined;
      return {
        successMsg: `已放弃 ${filePath} 的工作区改动（暂存区快照保留）`,
        nextPanel: sc?.panelData,
      };
    });
  };

  const handleReassignFile = (filePath: string, targetSessionId: string | null) => {
    if (!currentRepoRoot) return;
    void runPanelMutation(async () => {
      const res = await callTool('app_reassign_files', {
        repoPath: currentRepoRoot,
        files: [filePath],
        targetSessionId,
      });
      const sc = res.structuredContent as { panelData?: PanelData } | undefined;
      return {
        successMsg: '已更新文件会话归属',
        nextPanel: sc?.panelData,
      };
    });
  };

  const handleFastDraft = async (overrideSessionId?: string, overrideFiles?: string[]) => {
    if (!currentRepoRoot) return;
    setBusy(true);
    try {
      const targetFiles =
        overrideFiles ?? (selectedFiles.size > 0 ? Array.from(selectedFiles) : undefined);
      const res = await callTool('app_generate_fast_draft', {
        repoPath: currentRepoRoot,
        ...(overrideSessionId ?? focusedSessionId
          ? { sessionId: overrideSessionId ?? focusedSessionId }
          : {}),
        ...(targetFiles && targetFiles.length > 0 ? { files: targetFiles } : {}),
      });
      const sc = res.structuredContent as { draft?: CommitDraft } | undefined;
      if (sc?.draft?.message) {
        lastDraftTimestampRef.current = sc.draft.updatedAt;
        setCommitMessage(sc.draft.message);
        dirtyMessageRef.current = false;
        showToast('success', '已按提交规则生成快速草稿');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const performCommit = useCallback(
    async (
      messageText: string,
      opts: { files?: string[]; sessionId?: string; amend?: boolean } = {},
    ) => {
      const trimmed = messageText.trim();
      if (!currentRepoRoot || !trimmed) return;
      await runPanelMutation(async () => {
        const res = await callTool('git_commit', {
          repoPath: currentRepoRoot,
          message: trimmed,
          ...(opts.files && opts.files.length > 0 ? { files: opts.files } : {}),
          ...(opts.files && opts.files.length > 0 && opts.sessionId
            ? { sessionId: opts.sessionId }
            : {}),
          ...(opts.amend ? { amend: true } : {}),
          includeSessionTrailer: panelData?.prefs.includeSessionTrailer ?? true,
        });
        const sc = res.structuredContent as
          | { commit?: { shortHash: string; subject: string }; panelData?: PanelData }
          | undefined;
        setCommitMessage('');
        dirtyMessageRef.current = false;
        setSelectedFiles(new Set());
        lastDraftTimestampRef.current = null;
        return {
          successMsg: sc?.commit
            ? `${opts.amend ? '已 amend' : '提交成功'} [${sc.commit.shortHash}] ${sc.commit.subject}`
            : opts.amend
              ? '已 amend 上次提交'
              : '提交成功',
          nextPanel: sc?.panelData,
        };
      });
    },
    [callTool, currentRepoRoot, panelData?.prefs.includeSessionTrailer, runPanelMutation],
  );

  const handleAiGenerate = async (opts?: {
    autoCommit?: boolean;
    filesOverride?: string[];
    sessionIdOverride?: string;
    commitOnlyStaged?: boolean;
  }) => {
    const app = appRef.current;
    if (!app || !currentRepoRoot) return;

    const jobId = ++aiJobIdRef.current;
    const autoCommit = Boolean(opts?.autoCommit);
    const contextFiles = opts?.filesOverride ?? Array.from(selectedFiles);
    const targetSessionId =
      opts && 'sessionIdOverride' in opts ? opts.sessionIdOverride : focusedSessionId;
    const commitFiles = opts?.commitOnlyStaged
      ? undefined
      : contextFiles.length > 0
        ? contextFiles
        : undefined;
    const commitSessionId = commitFiles ? targetSessionId : undefined;

    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = null;
    }
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    setAiGenerating(true);
    updateAutoCommitting(autoCommit);
    const prevUpdatedAt = panelData?.draft?.updatedAt ?? lastDraftTimestampRef.current ?? null;

    try {
      // 1. Conversation-bound views: send directly to the current conversation (never open a new session),
      //    instructing it to delegate to the fastest flash_lite subagent.
      if (canSendMessage) {
        const scopeHint =
          contextFiles.length > 0
            ? `目标文件：${contextFiles.join(', ')}`
            : targetSessionId
              ? `目标会话 ID：${targetSessionId}`
              : '目标范围：当前会话或暂存区更改';

        const sendRes = await app.sendMessage({
          role: 'user',
          content: [
            {
              type: 'text',
              text:
                `请为仓库 ${currentRepoRoot} 生成符合当前提交规则的 commit message 草稿（${scopeHint}）。\n` +
                `请优先使用最快的模型 \`flash_lite\` 完成此轻量任务：先通过 \`define_subagent\`（Name: "agy-git-commit-drafter"，EnableMCPTools: true，EnableWriteTools: false）创建子代理并调用 \`invoke_subagent\`（Model: "flash_lite"）执行（若当前环境不支持 subagent 则直接轻量执行）。\n` +
                `执行步骤：调用 agy-git 的 \`git_commit_context\` 获取设置中选定的提交规则与完整 diff。按返回的规则生成后调用 \`set_commit_draft\` 填入草稿区（不要直接执行 \`git_commit\`）。`,
            },
          ],
        });

        if (aiJobIdRef.current !== jobId) return;

        if (sendRes.isError) {
          throw new Error('发送到当前会话失败');
        }

        showToast(
          'info',
          autoCommit
            ? '提交信息为空，已发往当前会话生成草稿，完成后自动提交…'
            : '已发送到当前会话（使用最快模型 flash_lite），完成后自动回填...',
        );

        let ticks = 0;
        pollTimerRef.current = window.setInterval(() => {
          if (aiJobIdRef.current !== jobId) {
            if (pollTimerRef.current !== null) {
              window.clearInterval(pollTimerRef.current);
              pollTimerRef.current = null;
            }
            return;
          }
          ticks += 1;
          void (async () => {
            try {
              const refreshed = await callTool('app_refresh_state', {
                repoPath: currentRepoRoot,
              });
              if (aiJobIdRef.current !== jobId) return;
              const sc = refreshed.structuredContent as unknown as PanelData | undefined;
              if (
                sc?.draft &&
                sc.draft.source === 'ai' &&
                sc.draft.updatedAt !== prevUpdatedAt &&
                sc.draft.message.trim()
              ) {
                if (pollTimerRef.current !== null) {
                  window.clearInterval(pollTimerRef.current);
                  pollTimerRef.current = null;
                }
                const generatedMessage = sc.draft.message.trim();
                lastDraftTimestampRef.current = sc.draft.updatedAt;
                setCommitMessage(sc.draft.message);
                dirtyMessageRef.current = false;
                setAiGenerating(false);
                updateAutoCommitting(false);
                setPanelData(sc);
                if (autoCommit) {
                  showToast('info', 'AI 已生成提交信息，正在自动提交...');
                  await performCommit(generatedMessage, {
                    files: commitFiles,
                    sessionId: commitSessionId,
                  });
                } else {
                  showToast('success', 'AI 已生成 commit 草稿并回填');
                }
                return;
              }
            } catch {
              // Keep polling until timeout.
            }
            if (ticks >= 60 && aiJobIdRef.current === jobId) {
              setAiGenerating(false);
              updateAutoCommitting(false);
              if (pollTimerRef.current !== null) {
                window.clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
              }
              showToast('error', '生成等待超时，请点击「刷新」重试，或先使用「快速草稿」');
            }
          })();
        }, 1500);
        return;
      }

      // 2. Global view without an owning conversation: run silent backend model (flash_lite / gemini-2.5-flash-lite).
      const directRes = await callTool('app_generate_ai_draft', {
        repoPath: currentRepoRoot,
        ...(targetSessionId ? { sessionId: targetSessionId } : {}),
        ...(contextFiles.length > 0 ? { files: contextFiles } : {}),
      });
      if (aiJobIdRef.current !== jobId) return;

      const directSc = directRes.structuredContent as
        | {
            ok?: boolean;
            draft?: CommitDraft;
            model?: string;
            reason?: string;
          }
        | undefined;

      if (directSc?.ok && directSc.draft?.message?.trim()) {
        const generatedMessage = directSc.draft.message.trim();
        lastDraftTimestampRef.current = directSc.draft.updatedAt;
        setCommitMessage(directSc.draft.message);
        dirtyMessageRef.current = false;
        setAiGenerating(false);
        updateAutoCommitting(false);
        if (autoCommit) {
          showToast('info', 'AI 已生成提交信息，正在自动提交...');
          await performCommit(generatedMessage, {
            files: commitFiles,
            sessionId: commitSessionId,
          });
        } else {
          showToast('success', `已由后台模型 (${directSc.model || 'flash_lite'}) 生成并回填草稿`);
        }
        return;
      }

      // 3. Final graceful fallback: upgraded rule-based fast draft (do not blind-commit rule draft).
      setAiGenerating(false);
      updateAutoCommitting(false);
      showToast(
        'info',
        `${directSc?.reason || '当前全局视图暂不支持 AI 生成'}，已生成快速草稿请确认后提交`,
      );
      await handleFastDraft(targetSessionId, contextFiles);
    } catch (err) {
      if (aiJobIdRef.current !== jobId) return;
      setAiGenerating(false);
      updateAutoCommitting(false);
      showToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  // A real conversation owns at least one file; the synthetic "unassigned"
  // group means nothing is attributed, and the status view says more.
  const hasSessionAttribution = (panelData?.sessions ?? []).some((s) => !s.isUnassigned);

  const stagedFiles = useMemo(
    () => (panelData?.repo?.files ?? []).filter((f) => f.staged),
    [panelData?.repo?.files],
  );
  const selectedList = useMemo(() => Array.from(selectedFiles), [selectedFiles]);

  // The groups the list renders: conversation attribution when it exists,
  // status buckets otherwise. Both produce the same `ChangeGroupInput` shape,
  // so the list component never learns which one it is showing.
  const changeGroups: ChangeGroupInput[] = useMemo(
    () =>
      hasSessionAttribution
        ? groupSessions(panelData?.sessions ?? [])
        : groupChanges(panelData?.repo?.files ?? []),
    [hasSessionAttribution, panelData?.sessions, panelData?.repo?.files],
  );

  const allDiscardTargets = useMemo(
    () =>
      (panelData?.repo?.files ?? [])
        .filter((f) => f.unstaged || f.untracked)
        .map((f) => f.path),
    [panelData?.repo?.files],
  );

  const filesByPath = useMemo(
    () => new Map((panelData?.repo?.files ?? []).map((f) => [f.path, f])),
    [panelData?.repo?.files],
  );
  const pickedFiles = useMemo(
    () => selectedList.map((path) => filesByPath.get(path)).filter((f): f is GitFileEntry => Boolean(f)),
    [selectedList, filesByPath],
  );
  // Batch targets split by what the operation can do to them: staging only makes
  // sense for a worktree change, unstaging only for a staged one, discarding
  // only for a file that still has an unstaged side. A single "do what fits"
  // button would silently no-op on half a selection.
  const stageTargets = useMemo(
    () => pickedFiles.filter((f) => !f.staged || f.unstaged).map((f) => f.path),
    [pickedFiles],
  );
  const unstageTargets = useMemo(
    () => pickedFiles.filter((f) => f.staged).map((f) => f.path),
    [pickedFiles],
  );
  const discardTargets = useMemo(
    () => pickedFiles.filter((f) => f.unstaged || f.untracked).map((f) => f.path),
    [pickedFiles],
  );

  const useSelectedForCommit =
    selectedList.length > 0 && stagedFiles.length === 0;

  const canCommit = (useSelectedForCommit && selectedList.length > 0) || stagedFiles.length > 0;

  const commitModeLabel = useSelectedForCommit
    ? `提交所选 (${selectedList.length})`
    : `提交已暂存 (${stagedFiles.length})`;

  const executeCommit = (onlyStaged = false, amend = false) => {
    if (!currentRepoRoot || busy || aiGenerating) return;
    const stagedPaths = stagedFiles.map((f) => f.path);
    const filesToCommit =
      !onlyStaged && useSelectedForCommit && selectedList.length > 0 ? selectedList : undefined;

    const hasTargets = onlyStaged
      ? stagedPaths.length > 0
      : Boolean((filesToCommit && filesToCommit.length > 0) || stagedPaths.length > 0);
    if (!hasTargets) return;

    const trimmed = commitMessage.trim();
    // Amend rewrites the previous message, so it needs one. Falling through to
    // the AI path here would add a *new* commit instead — the opposite of what
    // the button says.
    if (!trimmed && amend) {
      showToast('info', '修正会替换上一次提交的信息，请在提交框里填写新的提交信息。');
      return;
    }
    if (!trimmed) {
      const isStagedOnly = onlyStaged || !filesToCommit;
      void handleAiGenerate({
        autoCommit: true,
        commitOnlyStaged: isStagedOnly,
        filesOverride: isStagedOnly ? stagedPaths : filesToCommit,
        sessionIdOverride: isStagedOnly ? undefined : focusedSessionId,
      });
      return;
    }

    void performCommit(trimmed, {
      files: filesToCommit,
      sessionId: filesToCommit ? focusedSessionId : undefined,
      amend,
    });
  };

  const handleViewFileDiff = async (file: GitFileEntry, forceStaged?: boolean) => {
    if (!currentRepoRoot) return;
    const staged = typeof forceStaged === 'boolean' ? forceStaged : file.staged && !file.unstaged;
    setDiffDrawer({
      title: file.path,
      filePath: file.path,
      stagedMode: staged,
      diffText: '',
      loading: true,
    });
    try {
      const res = await callTool('app_file_diff', {
        repoPath: currentRepoRoot,
        filePath: file.path,
        staged,
      });
      const sc = res.structuredContent as { diff?: string } | undefined;
      setDiffDrawer({
        title: file.path,
        filePath: file.path,
        stagedMode: staged,
        diffText: sc?.diff ?? extractTextFromResult(res),
        loading: false,
      });
    } catch (err) {
      setDiffDrawer({
        title: file.path,
        filePath: file.path,
        stagedMode: staged,
        diffText: `加载 Diff 失败：${err instanceof Error ? err.message : String(err)}`,
        loading: false,
      });
    }
  };

  // In the two-pane layouts the diff pane is always on screen, so a selection
  // with no diff beside it reads as a bug. When the panel auto-selects a file
  // (first load, repo switch) and nothing is open yet, open its diff too.
  // Narrow keeps the drawer closed until the user asks for it.
  const autoDiffForRef = useRef<string | null>(null);
  useEffect(() => {
    if (mode === 'narrow' || !currentRepoRoot) return;
    // The overview has no diff pane, and its file selections open the overlay
    // viewer instead; auto-opening here would fire for files the user never
    // touched in this tab.
    if (activeTab !== 'changes') return;
    if (diffDrawer?.filePath) return;
    const first = (panelData?.repo?.files ?? []).find((f) => selectedFiles.has(f.path));
    if (!first) return;
    // Guard against a loop: each path opens at most once per repo.
    const key = `${currentRepoRoot}:${first.path}`;
    if (autoDiffForRef.current === key) return;
    autoDiffForRef.current = key;
    // Deliberately not in the dependency list: `handleViewFileDiff` is
    // recreated every render, and depending on it would re-fire this effect on
    // every state change. The call reads the current repo root and file at
    // invocation time, and the guard above keeps it to one open per path.
    void handleViewFileDiff(first);
  }, [mode, activeTab, currentRepoRoot, diffDrawer?.filePath, panelData?.repo?.files, selectedFiles]);

  /**
   * Load (or extend) the commit page for a ref.
   *
   * `ref` is the full ref name to follow — a branch, a tag, or `HEAD` — and
   * `limit` grows when the user asks for more. A generation token discards a
   * response that arrives after the user already picked another ref, which is
   * the same stale-response bug the file diff had.
   */
  const loadHistory = useCallback(
    async (ref: string | null, limit: number) => {
      if (!currentRepoRoot) return;
      const seq = ++historySeqRef.current;
      setHistoryLoading(true);
      try {
        const res = await callTool('app_commit_log', {
          repoPath: currentRepoRoot,
          ...(ref ? { ref } : {}),
          limit,
        });
        if (historySeqRef.current !== seq) return;
        const sc = res.structuredContent as { logs?: CommitLogEntry[] } | undefined;
        setOverviewEntries(sc?.logs ?? []);
      } catch (err) {
        if (historySeqRef.current !== seq) return;
        setOverviewEntries([]);
        showToast('error', err instanceof Error ? err.message : String(err));
      } finally {
        if (historySeqRef.current === seq) setHistoryLoading(false);
      }
    },
    [callTool, currentRepoRoot, showToast],
  );

  /** Load the file list + line counts for one commit. */
  const loadCommitSummary = useCallback(
    async (hash: string) => {
      if (!currentRepoRoot) return;
      const seq = ++summarySeqRef.current;
      setSummaryLoading(true);
      setSummaryError(null);
      try {
        const res = await callTool('app_commit_summary', {
          repoPath: currentRepoRoot,
          hash,
        });
        if (summarySeqRef.current !== seq) return;
        setCommitSummary(res.structuredContent as unknown as CommitSummary);
      } catch (err) {
        if (summarySeqRef.current !== seq) return;
        setCommitSummary(null);
        setSummaryError(err instanceof Error ? err.message : String(err));
      } finally {
        if (summarySeqRef.current === seq) setSummaryLoading(false);
      }
    },
    [callTool, currentRepoRoot],
  );

  const handleSelectCommit = useCallback(
    (entry: CommitLogEntry) => {
      setSelectedRef(entry.hash);
      setCommitSummary(null);
      void loadCommitSummary(entry.hash);
      // Clear a previously opened commit file so the diff pane does not keep
      // showing a file from another commit under the new commit's title.
      setDiffDrawer((prev) => (prev?.filePath ? null : prev));
    },
    [loadCommitSummary],
  );

  const handleFollowRef = useCallback(
    (row: RefRow | null) => {
      setFollowedRef(row);
      setHistoryLimit(HISTORY_PAGE_SIZE);
      void loadHistory(row?.name ?? null, HISTORY_PAGE_SIZE);
    },
    [loadHistory],
  );

  const handleOpenCommitFile = useCallback(
    async (path: string, origPath?: string) => {
      if (!currentRepoRoot || !selectedRef) return;
      const hash = selectedRef;
      // Its own token: opening a file must not cancel the summary request for
      // the commit it belongs to (the two arrive independently).
      const seq = ++commitDiffSeqRef.current;
      setDiffDrawer({
        title: path,
        filePath: path,
        diffText: '',
        loading: true,
        overlay: true,
      });
      try {
        const res = await callTool('app_commit_file_diff', {
          repoPath: currentRepoRoot,
          hash,
          filePath: path,
          ...(origPath && origPath !== path ? { origPath } : {}),
        });
        if (commitDiffSeqRef.current !== seq) return;
        const sc = res.structuredContent as { diff?: string } | undefined;
        setDiffDrawer({
          title: path,
          filePath: path,
          diffText: sc?.diff ?? extractTextFromResult(res),
          loading: false,
          overlay: true,
        });
      } catch (err) {
        if (commitDiffSeqRef.current !== seq) return;
        setDiffDrawer({
          title: path,
          filePath: path,
          diffText: `加载 Diff 失败：${err instanceof Error ? err.message : String(err)}`,
          loading: false,
          overlay: true,
        });
      }
    },
    [callTool, currentRepoRoot, selectedRef],
  );

  /** The commit the action dialogs operate on: the selected one. */
  const actionCommit = useMemo(
    () => overviewEntries.find((entry) => entry.hash === selectedRef) ?? null,
    [overviewEntries, selectedRef],
  );

  const openActionDialog = useCallback(
    async (which: 'revert' | 'reset' | 'tag') => {
      if (!currentRepoRoot || !actionCommit) return;
      setActionError(null);
      setActionDialog(which);
      if (which !== 'reset') return;
      // Load the loss list before the user can confirm a hard reset.
      setResetPreview(null);
      setResetPreviewLoading(true);
      try {
        const res = await callTool('app_preview_reset', {
          repoPath: currentRepoRoot,
          hash: actionCommit.hash,
        });
        const sc = res.structuredContent as { files?: string[]; untracked?: string[] } | undefined;
        setResetPreview({ files: sc?.files ?? [], untracked: sc?.untracked ?? [] });
      } catch (err) {
        // A preview failure must not block the dialog: soft/mixed stay safe, and
        // a hard reset keeps its confirm button disabled until a list exists.
        setActionError(err instanceof Error ? err.message : String(err));
      } finally {
        setResetPreviewLoading(false);
      }
    },
    [actionCommit, callTool, currentRepoRoot],
  );

  const closeActionDialog = useCallback(() => {
    setActionDialog(null);
    setActionError(null);
    setResetPreview(null);
  }, []);

  /** Shared post-write step: refresh the panel so HEAD, branch and history all
   *  reflect the new state, then reload the history page. */
  const finishHistoryAction = useCallback(
    async (successMessage: string, nextPanel?: PanelData) => {
      if (nextPanel) applyPanelPayload(nextPanel);
      showToast('success', successMessage);
      closeActionDialog();
      await refreshState({ silent: true });
      await loadHistory(followedRef?.name ?? null, historyLimit);
    },
    [applyPanelPayload, closeActionDialog, followedRef, historyLimit, loadHistory, refreshState, showToast],
  );

  const runHistoryAction = useCallback(
    async (fn: () => Promise<{ message: string; nextPanel?: PanelData }>) => {
      setActionBusy(true);
      setActionError(null);
      try {
        const { message, nextPanel } = await fn();
        await finishHistoryAction(message, nextPanel);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : String(err));
      } finally {
        setActionBusy(false);
      }
    },
    [finishHistoryAction],
  );

  const handleRevertCommit = useCallback(() => {
    const entry = actionCommit;
    if (!currentRepoRoot || !entry) return;
    void runHistoryAction(async () => {
      const res = await callTool('app_revert_commit', {
        repoPath: currentRepoRoot,
        hash: entry.hash,
        confirm: true,
      });
      const sc = res.structuredContent as
        | { shortHash?: string; subject?: string; panelData?: PanelData }
        | undefined;
      return {
        message: `已还原 ${entry.shortHash} → 新提交 [${sc?.shortHash ?? ''}] ${sc?.subject ?? ''}`.trim(),
        nextPanel: sc?.panelData,
      };
    });
  }, [actionCommit, callTool, currentRepoRoot, runHistoryAction]);

  const handleResetCommit = useCallback(
    (mode: ResetMode) => {
      const entry = actionCommit;
      if (!currentRepoRoot || !entry) return;
      void runHistoryAction(async () => {
        const res = await callTool('app_reset_commit', {
          repoPath: currentRepoRoot,
          hash: entry.hash,
          mode,
          confirm: true,
          ...(mode === 'hard' ? { confirmHard: true } : {}),
        });
        const sc = res.structuredContent as
          | { shortHash?: string; lostFiles?: string[]; panelData?: PanelData }
          | undefined;
        const lost = sc?.lostFiles?.length ?? 0;
        return {
          message: `已${mode} 重置到 ${sc?.shortHash ?? entry.shortHash}${lost > 0 ? `，丢弃了 ${lost} 个文件的未提交改动` : ''}`,
          nextPanel: sc?.panelData,
        };
      });
    },
    [actionCommit, callTool, currentRepoRoot, runHistoryAction],
  );

  const handleCreateTag = useCallback(
    (name: string, message: string) => {
      const entry = actionCommit;
      if (!currentRepoRoot || !entry) return;
      void runHistoryAction(async () => {
        const res = await callTool('app_create_tag', {
          repoPath: currentRepoRoot,
          hash: entry.hash,
          name,
          confirm: true,
          ...(message ? { message } : {}),
        });
        const sc = res.structuredContent as
          | { name?: string; shortHash?: string; panelData?: PanelData }
          | undefined;
        return {
          message: `已创建标签 ${sc?.name ?? name} → ${sc?.shortHash ?? entry.shortHash}`,
          nextPanel: sc?.panelData,
        };
      });
    },
    [actionCommit, callTool, currentRepoRoot, runHistoryAction],
  );

  const handleOpenFileInEditor = async (relPath: string) => {
    const app = appRef.current;
    if (!app || !currentRepoRoot) return;
    const absPath = `${currentRepoRoot.replace(/\/$/, '')}/${relPath}`;
    try {
      const res = await app.request(
        {
          method: 'com.google.antigravity/toggle-aux-pane',
          params: { tabType: 'fileView', uri: toFileUri(absPath) },
        } as unknown as Parameters<McpApp['request']>[0],
        ToggleAuxPaneResultSchema as unknown as Parameters<McpApp['request']>[1],
      );
      if (res.isError) {
        showToast('info', `文件位于：${absPath}`);
      }
    } catch {
      showToast('info', `当前视图不支持直接打开编辑器：${absPath}`);
    }
  };

  const handleToggleFile = (filePath: string) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(filePath)) next.delete(filePath);
      else next.add(filePath);
      return next;
    });
  };

  /** Add or remove every path in a group/directory in one state update. */
  const applySelection = useCallback((paths: string[], select: boolean) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      for (const path of paths) {
        if (select) next.add(path);
        else next.delete(path);
      }
      return next;
    });
  }, []);

  const handleToggleGroup = useCallback(
    (files: GitFileEntry[], select: boolean) => applySelection(files.map((f) => f.path), select),
    [applySelection],
  );
  const handleToggleDir = handleToggleGroup;

  const handleToggleGroupCollapse = useCallback((key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const handleToggleDirCollapse = useCallback((key: string) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const handlePickView = useCallback((next: ChangeViewMode) => {
    setChangeView(next);
    try {
      window.localStorage.setItem(CHANGE_VIEW_KEY, next);
    } catch {
      // A host with storage disabled still gets the in-memory switch.
    }
  }, []);

  const handleRefreshList = useCallback(async () => {
    setRefreshingList(true);
    try {
      await refreshState({ silent: true, forceDraftSync: false });
    } finally {
      setRefreshingList(false);
    }
  }, [refreshState]);

  /**
   * Bulk worktree discard.
   *
   * Opened through the panel's own confirmation dialog rather than a native
   * modal: a sandboxed host iframe may refuse to open one, in which case the
   * call silently returns false and the button looks dead.
   */
  const handleDiscardMany = useCallback((paths: string[]) => {
    if (paths.length === 0) return;
    setDiscardPrompt(paths);
  }, []);

  const confirmDiscardMany = useCallback(async () => {
    const paths = discardPrompt ?? [];
    if (!currentRepoRoot || paths.length === 0) return;
    await runPanelMutation(async () => {
      const res = await callTool('app_discard_files', {
        repoPath: currentRepoRoot,
        files: paths,
        side: 'worktree',
      });
      const sc = res.structuredContent as { panelData?: PanelData } | undefined;
      return {
        successMsg: `已放弃 ${paths.length} 个文件的工作区改动（暂存区快照保留）`,
        nextPanel: sc?.panelData,
      };
    });
    setDiscardPrompt(null);
  }, [callTool, currentRepoRoot, discardPrompt, runPanelMutation]);

  /** Session-group actions address the group by the key the list hands back. */
  const sessionByKey = useCallback(
    (key: string) =>
      (panelData?.sessions ?? []).find((session) => `session:${session.conversationId}` === key) ??
      null,
    [panelData?.sessions],
  );

  const handleSelectOnlySessionGroup = useCallback(
    (key: string) => {
      const group = sessionByKey(key);
      if (!group) return;
      setFocusedSessionId(group.isUnassigned ? undefined : group.conversationId);
      setSelectedFiles(new Set(group.files.map((f) => f.path)));
      setActiveTab('changes');
    },
    [sessionByKey],
  );

  const handleDraftForSessionGroup = useCallback(
    (key: string) => {
      const group = sessionByKey(key);
      if (!group) return;
      const paths = group.files.map((f) => f.path);
      const sid = group.isUnassigned ? undefined : group.conversationId;
      setFocusedSessionId(sid);
      setSelectedFiles(new Set(paths));
      void handleFastDraft(sid, paths);
    },
    [handleFastDraft, sessionByKey],
  );

  const handleStageSessionGroup = useCallback(
    (key: string) => {
      const group = sessionByKey(key);
      if (!group) return;
      handleStageFiles(group.files.map((f) => f.path));
    },
    [handleStageFiles, sessionByKey],
  );

  // The overview's own cache is per repository: switching repos invalidates
  // every hash, ref and file path in it. One effect owns the reset so a load
  // started for the old repo cannot land in the new one's state.
  const overviewRepoRef = useRef<string | null>(null);
  const historyLoadedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (overviewRepoRef.current === currentRepoRoot) return;
    overviewRepoRef.current = currentRepoRoot ?? null;
    historyLoadedForRef.current = null;
    setSelectedRef(null);
    setFollowedRef(null);
    setHistoryFilter(EMPTY_HISTORY_FILTER);
    setOverviewEntries([]);
    setCommitSummary(null);
    setSummaryError(null);
    setDiffDrawer((prev) => (prev?.filePath ? null : prev));
  }, [currentRepoRoot]);

  // Load the history the first time the tab is shown for this repo. The page
  // limit is an argument to the user's "load more" call, not a dependency.
  useEffect(() => {
    if (activeTab !== 'overview' || !currentRepoRoot) return;
    if (historyLoadedForRef.current === currentRepoRoot) return;
    historyLoadedForRef.current = currentRepoRoot;
    setHistoryLimit(HISTORY_PAGE_SIZE);
    void loadHistory(followedRef?.name ?? null, HISTORY_PAGE_SIZE);
  }, [activeTab, currentRepoRoot, followedRef, loadHistory]);

  // Select the newest commit once a page arrives with nothing selected, so the
  // right pane is never empty while a history is on screen.
  useEffect(() => {
    if (activeTab !== 'overview') return;
    if (overviewEntries.length === 0) return;
    if (selectedRef && overviewEntries.some((entry) => entry.hash === selectedRef)) return;
    const first = overviewEntries[0]!;
    setSelectedRef(first.hash);
    void loadCommitSummary(first.hash);
  }, [activeTab, overviewEntries, selectedRef, loadCommitSummary]);

  const totalFiles = panelData?.repo?.files.length ?? 0;

  // The tab body is shared by the narrow single column and the two-pane
  // layout, so it lives above the branch that used to inline it twice.
  // Narrowing here (rather than at each use) keeps the two call sites from
  // drifting apart by declaring different locals.
  const repo = panelData?.repo;
  const emptyDiffHint =
    activeTab === 'changes' ? '点击左侧文件查看差异' : '点击左侧提交查看详情';

  // Repository-state notices live inside `ChangesPage` (they describe the work
  // tree, not the history); the overview has nothing to do with them.
  const lastCommitAt = panelData?.logs?.[0]?.date;

  const tabBody = repo && (
    <ChangesPage
      mode={mode}
      repo={repo}
      stats={panelData.stats}
      lastCommitAt={lastCommitAt}
      groups={changeGroups}
      view={changeView}
      selectedFiles={selectedFiles}
      busy={busy}
      stageTargets={stageTargets}
      unstageTargets={unstageTargets}
      discardTargets={discardTargets}
      allDiscardTargets={allDiscardTargets}
      hasStaged={stagedFiles.length > 0}
      refreshing={refreshingList}
      collapsedGroups={collapsedGroups}
      collapsedDirs={collapsedDirs}
      emptyHint={
        hasSessionAttribution ? '当前没有改动归属到会话，工作区是干净的。' : undefined
      }
      commitMessage={commitMessage}
      selectedCount={selectedList.length}
      stagedCount={stagedFiles.length}
      commitModeLabel={commitModeLabel}
      commitRules={panelData.commitRules}
      includeTrailer={panelData.prefs.includeSessionTrailer}
      onToggleTrailer={handleToggleTrailer}
      aiGenerating={aiGenerating}
      autoCommitting={autoCommitting}
      canCommit={canCommit}
      canAmend={!panelData.repo?.isInitialCommit}
      onToggleFile={handleToggleFile}
      onToggleDir={handleToggleDir}
      onToggleGroup={handleToggleGroup}
      onViewDiff={(f) => void handleViewFileDiff(f)}
      onOpenFile={(p) => void handleOpenFileInEditor(p)}
      onStageFile={(p) => handleStageFiles([p])}
      onUnstageFile={(p) => handleUnstageFiles([p])}
      onDiscardFile={handleDiscardFile}
      onStagePicked={() => handleStageFiles(stageTargets)}
      onStageAll={() => handleStageFiles([], true)}
      onUnstageAll={() => handleUnstageFiles([], true)}
      onDiscardPicked={() => void handleDiscardMany(discardTargets)}
      onDiscardAll={() => void handleDiscardMany(allDiscardTargets)}
      onPickView={handlePickView}
      onRefresh={() => void handleRefreshList()}
      onToggleGroupCollapse={handleToggleGroupCollapse}
      onToggleDirCollapse={handleToggleDirCollapse}
      onSelectOnlySession={handleSelectOnlySessionGroup}
      onDraftForSession={handleDraftForSessionGroup}
      onStageGroup={handleStageSessionGroup}
      onChangeMessage={handleChangeMessage}
      onFastDraft={() => void handleFastDraft()}
      onAiGenerate={() => void handleAiGenerate()}
      onClearMessage={() => handleChangeMessage('')}
      onCommit={() => executeCommit(false)}
      onAmendCommit={() => executeCommit(false, true)}
    />
  );

  // The overview brings its own three columns (refs / history / commit), so it
  // does not use the changes tab's list+diff Workspace. Rendering it inside
  // that shell would give it a fourth column and a second scroll container.
  const overviewNode =
    repo && activeTab === 'overview' ? (
      <OverviewTab
        mode={mode}
        branches={panelData.branches}
        tags={panelData.tags ?? []}
        stashes={panelData.stashes}
        entries={overviewEntries}
        filter={historyFilter}
        onFilterChange={setHistoryFilter}
        selectedHash={selectedRef}
        onSelectCommit={handleSelectCommit}
        summary={commitSummary}
        summaryLoading={summaryLoading}
        summaryError={summaryError}
        activeFilePath={diffDrawer?.filePath ?? null}
        onOpenCommitFile={(path, origPath) => void handleOpenCommitFile(path, origPath)}
        selectedRef={followedRef ? refKeyOf(followedRef) : null}
        onFollowRef={handleFollowRef}
        busy={busy}
        hasMore={overviewEntries.length >= historyLimit && historyLimit < HISTORY_PAGE_MAX}
        onLoadMore={() => {
          const next = Math.min(HISTORY_PAGE_MAX, historyLimit + HISTORY_PAGE_SIZE);
          setHistoryLimit(next);
          void loadHistory(followedRef?.name ?? null, next);
        }}
        loadingMore={historyLoading}
        onCheckout={handleCheckoutBranch}
        onCreateBranch={handleCreateBranch}
        onOpenStashes={() => setStashOpen(true)}
        onRevertCommit={() => void openActionDialog('revert')}
        onResetCommit={() => void openActionDialog('reset')}
        onCreateTag={() => void openActionDialog('tag')}
      />
    ) : null;

  return (
    <div className="app-shell" ref={setRootEl} data-layout={mode} data-fullscreen={fullscreen}>
      <Header
        repo={panelData?.repo ?? null}
        busy={busy}
        onRefresh={() => void refreshState({ forceDraftSync: false })}
        onSync={handleSync}
      />

      <nav className="tabs" role="tablist" aria-label="功能页签">
        {(
          [
            { id: 'overview', label: 'Git 总览' },
            { id: 'changes', label: '变更记录' },
            { id: 'settings', label: '设置' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
            {tab.id === 'changes' && totalFiles > 0 && (
              <span className="tab-badge">{totalFiles}</span>
            )}
          </button>
        ))}
      </nav>

      <main
        className={`main-body main-body--${mode}${
          panelData?.repo && activeTab === 'changes' ? ' main-body--changes' : ''
        }${activeTab === 'settings' ? ' main-body--settings' : ''}`}
      >
        {!connected ? (
          <div className="empty-state">正在连接 Antigravity 宿主...</div>
        ) : activeTab === 'settings' ? (
          panelData && (
            <SettingsPage
              prefs={panelData.prefs}
              commitRules={panelData.commitRules}
              busy={busy || aiGenerating}
              onSaveCommitRules={handleSaveCommitRules}
            />
          )
        ) : !panelData?.repo ? (
          <div className="empty-state">
            {panelData?.error ||
              '未检测到当前会话的 Git 工作区。面板会自动跟随所在工作区，请先在编辑器中打开一个 Git 项目。'}
          </div>
        ) : activeTab === 'overview' ? (
          overviewNode
        ) : (
          <>
            {mode === 'narrow' ? (
              /* Narrow keeps the pre-existing single column; the drawer below
                 the shell renders the diff. */
              tabBody
            ) : (
              <Workspace
                mode={mode}
                split={split}
                container={rootEl}
                diff={{
                  title: diffDrawer?.title ?? null,
                  diffText: diffDrawer?.diffText ?? '',
                  loading: diffDrawer?.loading ?? false,
                  stagedMode: diffDrawer?.stagedMode,
                  canToggleStaged: Boolean(diffDrawer?.filePath),
                  onToggleStaged: diffDrawer?.filePath
                    ? (nextStaged) => {
                        const target = panelData.repo?.files.find(
                          (f) => f.path === diffDrawer.filePath,
                        );
                        if (target) void handleViewFileDiff(target, nextStaged);
                      }
                    : undefined,
                  onOpenFile: diffDrawer?.filePath
                    ? () => void handleOpenFileInEditor(diffDrawer.filePath!)
                    : undefined,
                  emptyHint: emptyDiffHint,
                }}
              >
                {tabBody}
              </Workspace>
            )}
          </>
        )}
      </main>

      {actionDialog === 'revert' && actionCommit && (
        <RevertDialog
          entry={actionCommit}
          busy={actionBusy}
          error={actionError}
          onConfirm={handleRevertCommit}
          onClose={closeActionDialog}
        />
      )}

      {actionDialog === 'reset' && actionCommit && (
        <ResetDialog
          entry={actionCommit}
          busy={actionBusy}
          error={actionError}
          lostFiles={resetPreview?.files ?? null}
          untrackedFiles={resetPreview?.untracked ?? null}
          previewLoading={resetPreviewLoading}
          onConfirm={handleResetCommit}
          onClose={closeActionDialog}
        />
      )}

      {actionDialog === 'tag' && actionCommit && (
        <TagDialog
          entry={actionCommit}
          busy={actionBusy}
          error={actionError}
          onCreate={handleCreateTag}
          onClose={closeActionDialog}
        />
      )}

      {discardPrompt && (
        <DiscardDialog
          paths={discardPrompt}
          keepStaged={stagedFiles.length > 0}
          busy={busy}
          onConfirm={() => void confirmDiscardMany()}
          onClose={() => setDiscardPrompt(null)}
        />
      )}

      {stashOpen && panelData?.repo && (
        <StashDialog
          stashes={panelData.stashes}
          busy={busy}
          onPush={handlePushStash}
          onPop={handlePopStash}
          onDrop={handleDropStash}
          onClose={() => setStashOpen(false)}
        />
      )}

      {/* The drawer shows in the narrow layout (where it replaces the diff
          pane) and whenever the state demands an overlay (a commit file diff
          peeked from the overview, which owns no diff pane). */}
      {diffDrawer && (mode === 'narrow' || diffDrawer.overlay) && (
        <DiffDrawer
          title={diffDrawer.title}
          diffText={diffDrawer.diffText}
          loading={diffDrawer.loading}
          canToggleStaged={Boolean(diffDrawer.filePath) && !diffDrawer.overlay}
          stagedMode={diffDrawer.stagedMode}
          onToggleStaged={
            diffDrawer.filePath && !diffDrawer.overlay
              ? (nextStaged) => {
                  const target = panelData?.repo?.files.find((f) => f.path === diffDrawer.filePath);
                  if (target) void handleViewFileDiff(target, nextStaged);
                }
              : undefined
          }
          onOpenFile={
            diffDrawer.filePath ? () => void handleOpenFileInEditor(diffDrawer.filePath!) : undefined
          }
          onClose={() => setDiffDrawer(null)}
        />
      )}

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          <span>{toast.text}</span>
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            onClick={() => setToast(null)}
            style={{ color: 'inherit' }}
            aria-label="关闭提示"
          >
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  );
}
