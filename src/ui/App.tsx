import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  App as McpApp,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod/v4';
import type {
  CommitDraft,
  CommitLogEntry,
  GitFileEntry,
  PanelData,
  PanelTab,
  SessionChangeGroup,
} from '../shared/types';
import { BranchesTab } from './components/BranchesTab';
import { ChangesTab } from './components/ChangesTab';
import { CommitBox } from './components/CommitBox';
import { DiffDrawer } from './components/DiffDrawer';
import { Header } from './components/Header';
import { HistoryTab } from './components/HistoryTab';
import { SessionsTab } from './components/SessionsTab';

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
}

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
  const pinnedRepoRef = useRef<string | null>(null);
  const lastRepoRootRef = useRef<string | null>(null);
  const lastAutoRefreshAtRef = useRef<number>(0);
  const autoCommittingRef = useRef(false);
  const aiJobIdRef = useRef(0);

  const [connected, setConnected] = useState(false);
  const [canSendMessage, setCanSendMessage] = useState(false);
  const [pinnedRepo, setPinnedRepo] = useState(false);
  const [panelData, setPanelData] = useState<PanelData | null>(null);
  // Land on the changes tab: the panel's first job is showing what the last
  // turn touched, and the session grouping is one click away.
  const [activeTab, setActiveTab] = useState<PanelTab>('changes');
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [focusedSessionId, setFocusedSessionId] = useState<string | undefined>(undefined);
  const [commitMessage, setCommitMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [autoCommitting, setAutoCommitting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [diffDrawer, setDiffDrawer] = useState<DiffDrawerState | null>(null);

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
      if (tab === 'sessions' || tab === 'changes' || tab === 'branches' || tab === 'history') {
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

    app.onhostcontextchanged = (ctx) => {
      if (ctx.theme) applyDocumentTheme(ctx.theme);
      if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
    };

    let cancelled = false;

    void (async () => {
      try {
        await app.connect();
        if (cancelled) return;

        const ctx = app.getHostContext();
        if (ctx?.theme) applyDocumentTheme(ctx.theme);
        if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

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

  const refreshState = useCallback(
    async (
      overrideRepoPath?: string,
      opts: { silent?: boolean; forceDraftSync?: boolean; persistRepo?: boolean } = {},
    ) => {
      if (!opts.silent) setBusy(true);
      try {
        const targetRepo = overrideRepoPath ?? pinnedRepoRef.current ?? undefined;
        const result = await callTool('app_refresh_state', {
          ...(targetRepo ? { repoPath: targetRepo } : {}),
          ...(opts.persistRepo ? { persistRepo: true } : {}),
        });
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
      if (pinnedRepoRef.current || busy || aiGenerating) return;
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastAutoRefreshAtRef.current < 1500) return;
      lastAutoRefreshAtRef.current = now;
      void refreshState(undefined, { silent: true });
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

  const handleSelectRepo = (repoPath: string) => {
    aiJobIdRef.current += 1;
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setAiGenerating(false);
    updateAutoCommitting(false);
    dirtyMessageRef.current = false;
    setCommitMessage('');
    setSelectedFiles(new Set());
    if (repoPath === '__auto__') {
      pinnedRepoRef.current = null;
      setPinnedRepo(false);
      void (async () => {
        await callTool('app_update_prefs', { lastSelectedRepo: null }).catch(() => undefined);
        await refreshState(undefined, { forceDraftSync: true });
      })();
      return;
    }
    pinnedRepoRef.current = repoPath;
    setPinnedRepo(true);
    void refreshState(repoPath, { forceDraftSync: true, persistRepo: true });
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
        showToast('success', '已按 AGENTS.md 规则生成快速草稿');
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
                `请为仓库 ${currentRepoRoot} 生成符合项目规范的 commit message 草稿（${scopeHint}）。\n` +
                `请优先使用最快的模型 \`flash_lite\` 完成此轻量任务：先通过 \`define_subagent\`（Name: "agy-git-commit-drafter"，EnableMCPTools: true，EnableWriteTools: false）创建子代理并调用 \`invoke_subagent\`（Model: "flash_lite"）执行（若当前环境不支持 subagent 则直接轻量执行）。\n` +
                `执行步骤：调用 agy-git 的 \`git_commit_context\` 读取规范与完整 diff，严格按规范生成后调用 \`set_commit_draft\` 填入草稿区（不要直接执行 \`git_commit\`）。`,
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
            ? 'Commit 为空，已发往当前会话（flash_lite）生成草稿，完成后自动提交...'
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
              showToast('error', '生成等待超时，请点击 ↻ 刷新或先使用 ⚡ 快速草稿');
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

  const stagedFiles = useMemo(
    () => (panelData?.repo?.files ?? []).filter((f) => f.staged),
    [panelData?.repo?.files],
  );
  const selectedList = useMemo(() => Array.from(selectedFiles), [selectedFiles]);

  const useSelectedForCommit =
    activeTab === 'sessions' || (selectedList.length > 0 && stagedFiles.length === 0);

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
      showToast('info', 'Amend 会替换上一次提交的信息，请在提交框里填写新的提交信息。');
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

  const handleInspectCommit = async (entry: CommitLogEntry) => {
    if (!currentRepoRoot) return;
    setDiffDrawer({
      title: `${entry.shortHash} ${entry.subject}`,
      diffText: '',
      loading: true,
    });
    try {
      const res = await callTool('app_commit_detail', {
        repoPath: currentRepoRoot,
        hash: entry.hash,
      });
      const sc = res.structuredContent as { detail?: string } | undefined;
      setDiffDrawer({
        title: `${entry.shortHash} ${entry.subject}`,
        diffText: sc?.detail ?? extractTextFromResult(res),
        loading: false,
      });
    } catch (err) {
      setDiffDrawer({
        title: `${entry.shortHash} ${entry.subject}`,
        diffText: `加载提交详情失败：${err instanceof Error ? err.message : String(err)}`,
        loading: false,
      });
    }
  };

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

  const handleSelectOnlySession = (group: SessionChangeGroup) => {
    setFocusedSessionId(group.isUnassigned ? undefined : group.conversationId);
    setSelectedFiles(new Set(group.files.map((f) => f.path)));
    setActiveTab('sessions');
  };

  const handleDraftForSession = (group: SessionChangeGroup) => {
    const paths = group.files.map((f) => f.path);
    const sid = group.isUnassigned ? undefined : group.conversationId;
    setFocusedSessionId(sid);
    setSelectedFiles(new Set(paths));
    void handleFastDraft(sid, paths);
  };

  const totalFiles = panelData?.repo?.files.length ?? 0;

  return (
    <div className="app-shell">
      <Header
        repo={panelData?.repo ?? null}
        recentRepos={panelData?.recentRepos ?? []}
        pinnedRepo={pinnedRepo}
        busy={busy}
        onSelectRepo={handleSelectRepo}
        onRefresh={() => void refreshState(undefined, { forceDraftSync: false })}
        onSync={handleSync}
      />

      <nav className="tabs" aria-label="功能页签">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'sessions' ? 'active' : ''}`}
          onClick={() => setActiveTab('sessions')}
        >
          会话提交
          {totalFiles > 0 && <span className="tab-badge">{totalFiles}</span>}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'changes' ? 'active' : ''}`}
          onClick={() => setActiveTab('changes')}
        >
          全部变更
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'branches' ? 'active' : ''}`}
          onClick={() => setActiveTab('branches')}
        >
          分支/暂存
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          历史
        </button>
      </nav>

      <main className="main-body">
        {!connected ? (
          <div className="empty-state">正在连接 Antigravity 宿主...</div>
        ) : !panelData?.repo ? (
          <div className="empty-state">
            {panelData?.error || '未检测到活跃 Git 仓库，请通过上方“路径”切换本地仓库。'}
          </div>
        ) : (
          <>
            {panelData.repo.hasConflicts && (
              <div className="notice notice-warn" role="status">
                <span>
                  当前仓库处于合并冲突状态。请先在编辑器里解决冲突并暂存，再提交；暂不支持在面板内解决冲突。
                </span>
              </div>
            )}

            {panelData.repo.isDetached && !panelData.repo.hasConflicts && (
              <div className="notice notice-warn" role="status">
                <span>
                  当前处于游离 HEAD（detached HEAD），提交不会落到任何分支。需要保留改动时请先新建分支。
                </span>
              </div>
            )}

            {(activeTab === 'sessions' || activeTab === 'changes') && (
              <CommitBox
                message={commitMessage}
                onChangeMessage={handleChangeMessage}
                selectedCount={selectedList.length}
                stagedCount={stagedFiles.length}
                commitModeLabel={commitModeLabel}
                commitRules={panelData.commitRules}
                includeTrailer={panelData.prefs.includeSessionTrailer}
                onToggleTrailer={(checked) => {
                  void runPanelMutation(async () => {
                    await callTool('app_update_prefs', { includeSessionTrailer: checked });
                    return {
                      nextPanel: {
                        ...panelData,
                        prefs: { ...panelData.prefs, includeSessionTrailer: checked },
                      },
                    };
                  });
                }}
                busy={busy}
                aiGenerating={aiGenerating}
                autoCommitting={autoCommitting}
                onFastDraft={() => void handleFastDraft()}
                onAiGenerate={() => void handleAiGenerate()}
                onClear={() => handleChangeMessage('')}
                onCommit={() => executeCommit(false)}
                onAmendCommit={() => executeCommit(false, true)}
                canCommit={canCommit}
                canAmend={!panelData.repo?.isInitialCommit}
              />
            )}

            {activeTab === 'sessions' && (
              <SessionsTab
                sessions={panelData.sessions}
                selectedFiles={selectedFiles}
                busy={busy}
                onToggleFile={handleToggleFile}
                onSelectOnlySession={handleSelectOnlySession}
                onStageSession={(group) => handleStageFiles(group.files.map((f) => f.path))}
                onDraftForSession={handleDraftForSession}
                onViewDiff={(f) => void handleViewFileDiff(f)}
                onOpenFile={(p) => void handleOpenFileInEditor(p)}
                onStageFile={(p, isStaged) =>
                  isStaged ? handleUnstageFiles([p]) : handleStageFiles([p])
                }
                onDiscardFile={handleDiscardFile}
                onReassignFile={handleReassignFile}
              />
            )}

            {activeTab === 'changes' && (
              <ChangesTab
                files={panelData.repo.files}
                busy={busy}
                aiGenerating={aiGenerating}
                onStageFiles={(files) => handleStageFiles(files)}
                onUnstageFiles={(files) => handleUnstageFiles(files)}
                onStageAll={() => handleStageFiles([], true)}
                onUnstageAll={() => handleUnstageFiles([], true)}
                onDiscardFile={handleDiscardFile}
                onViewDiff={(f, staged) => void handleViewFileDiff(f, staged)}
                onOpenFile={(p) => void handleOpenFileInEditor(p)}
                onCommitStaged={() => executeCommit(true)}
                commitMessage={commitMessage}
              />
            )}

            {activeTab === 'branches' && (
              <BranchesTab
                branches={panelData.branches}
                stashes={panelData.stashes}
                busy={busy}
                onCheckoutBranch={(name) => {
                  if (!currentRepoRoot) return;
                  void runPanelMutation(async () => {
                    const res = await callTool('git_branch', {
                      repoPath: currentRepoRoot,
                      action: 'checkout',
                      name,
                    });
                    const sc = res.structuredContent as { panelData?: PanelData } | undefined;
                    return { successMsg: `已切换到分支 ${name}`, nextPanel: sc?.panelData };
                  });
                }}
                onCreateBranch={(name) => {
                  if (!currentRepoRoot) return;
                  void runPanelMutation(async () => {
                    const res = await callTool('git_branch', {
                      repoPath: currentRepoRoot,
                      action: 'create',
                      name,
                    });
                    const sc = res.structuredContent as { panelData?: PanelData } | undefined;
                    return { successMsg: `已创建并切换到分支 ${name}`, nextPanel: sc?.panelData };
                  });
                }}
                onPushStash={(msg) => {
                  if (!currentRepoRoot) return;
                  void runPanelMutation(async () => {
                    const res = await callTool('git_stash', {
                      repoPath: currentRepoRoot,
                      action: 'push',
                      message: msg || undefined,
                      includeUntracked: true,
                    });
                    const sc = res.structuredContent as { message?: string; panelData?: PanelData } | undefined;
                    return { successMsg: sc?.message || '已创建 Stash', nextPanel: sc?.panelData };
                  });
                }}
                onPopStash={(ref) => {
                  if (!currentRepoRoot) return;
                  void runPanelMutation(async () => {
                    const res = await callTool('git_stash', {
                      repoPath: currentRepoRoot,
                      action: 'pop',
                      ref,
                    });
                    const sc = res.structuredContent as { message?: string; panelData?: PanelData } | undefined;
                    return { successMsg: sc?.message || `已弹出 ${ref}`, nextPanel: sc?.panelData };
                  });
                }}
                onDropStash={(ref) => {
                  if (!currentRepoRoot) return;
                  void runPanelMutation(async () => {
                    const res = await callTool('git_stash', {
                      repoPath: currentRepoRoot,
                      action: 'drop',
                      ref,
                    });
                    const sc = res.structuredContent as { message?: string; panelData?: PanelData } | undefined;
                    return { successMsg: sc?.message || `已删除 ${ref}`, nextPanel: sc?.panelData };
                  });
                }}
              />
            )}

            {activeTab === 'history' && (
              <HistoryTab
                logs={panelData.logs}
                busy={busy}
                onInspectCommit={(entry) => void handleInspectCommit(entry)}
              />
            )}
          </>
        )}
      </main>

      {diffDrawer && (
        <DiffDrawer
          title={diffDrawer.title}
          diffText={diffDrawer.diffText}
          loading={diffDrawer.loading}
          canToggleStaged={Boolean(diffDrawer.filePath)}
          stagedMode={diffDrawer.stagedMode}
          onToggleStaged={
            diffDrawer.filePath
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
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
