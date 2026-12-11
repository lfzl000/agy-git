import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  checkoutBranch,
  commitFiles,
  createTag,
  discardFiles,
  dropStash,
  fetchRemote,
  findRepoRoot,
  getCommitDetail,
  getCommitFileDiff,
  getChangeStats,
  getCommitSummary,
  getFileDiff,
  getFilesCombinedDiff,
  getLog,
  getRepoStatus,
  listBranches,
  listStashes,
  listTags,
  previewResetLoss,
  popStash,
  pullRemote,
  pushRemote,
  pushStash,
  resetToCommit,
  revertCommit,
  stageAll,
  stageFiles,
  unstageAll,
  unstageFiles,
} from '../shared/git.js';
import { generateRuleBasedDraft, resolveCommitRules } from '../shared/commit-rules.js';
import type { PluginStore } from '../shared/store.js';
import { COMMIT_RULE_SOURCES, getCommitRuleSource } from '../shared/types.js';
import type { CommitRuleInfo, PanelData, PanelTab, SessionChangeGroup, UserPrefs } from '../shared/types.js';
import { generateAiCommitDraft } from './ai-draft.js';
import { fetchConversationTitle, fetchLatestConversationMeta } from './conversation.js';

export const APP_URI = 'ui://agy-git/app.html';
export const APP_MIME_TYPE = 'text/html;profile=mcp-app';

export interface ToolRequestContext {
  roots?: string[];
  metaWorkspacePaths?: string[];
  conversationId?: string;
  projectId?: string;
  pluginRootReal?: string;
  skipRemoteLookup?: boolean;
  skipDiscovery?: boolean;
}

export interface McpToolDefinition {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  _meta?: Record<string, unknown>;
}

export interface McpToolCallResponse {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export const TOOL_DEFINITIONS: McpToolDefinition[] = [
  {
    name: 'open_git_panel',
    title: 'Git 会话管理',
    description:
      '打开 Antigravity Git 会话管理侧边栏或全局面板：查看按会话分组的改动、基于 AGENTS.md 自动生成 commit message、执行按会话隔离提交、切换分支、管理 Stash 与查看提交历史。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: {
          type: 'string',
          description: '可选：Git 仓库路径（省略时自动定位当前活跃工作区仓库）',
        },
        tab: {
          type: 'string',
          enum: ['overview', 'changes'],
          description: '可选：打开时默认展示的标签页（Git 总览 / 变更记录）',
        },
      },
    },
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Git 会话管理' },
          { type: 'global', title: 'Git 会话管理' },
        ],
      },
    },
  },
  {
    name: 'git_status',
    title: '查看 Git 与会话变更状态',
    description:
      '获取当前仓库分支、同步状态以及按 Antigravity 会话（conversationId）分组的未提交文件列表（包含多会话共用文件警告与未归属文件）。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string', description: '可选：仓库路径' },
        conversationId: { type: 'string', description: '可选：当前会话 ID，用于高亮本会话改动' },
      },
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  {
    name: 'git_commit_context',
    title: '获取提交规则与变更上下文',
    description:
      '读取设置中选定的提交规则，并聚合指定会话或文件的精简 git diff 与会话意图。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string', description: '可选：仓库路径' },
        sessionId: { type: 'string', description: '可选：目标会话 ID（如当前会话或 unassigned）' },
        files: {
          type: 'array',
          items: { type: 'string' },
          description: '可选：指定要生成 commit 的文件相对路径列表',
        },
      },
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  {
    name: 'set_commit_draft',
    title: '写入 Commit 草稿到侧边栏面板',
    description:
      '将生成的 commit message 保存到面板草稿区，并刷新侧边栏 UI 让用户直接预览、微调并点击提交。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string', description: '可选：仓库路径' },
        message: { type: 'string', description: '生成的 commit message 内容' },
        sessionId: { type: 'string', description: '可选：关联的会话 ID' },
        files: {
          type: 'array',
          items: { type: 'string' },
          description: '可选：关联的文件列表',
        },
      },
      required: ['message'],
    },
    _meta: {
      ui: {
        visibility: ['model', 'app'],
      },
    },
  },
  {
    name: 'git_commit',
    title: '执行 Git 提交（支持按会话隔离提交）',
    description:
      '执行 git commit。传入 sessionId 或 files 时仅精准提交目标文件，不会误提交暂存区中其他无关文件；可附带 Antigravity-Session trailer 便于溯源。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string', description: '可选：仓库路径' },
        message: { type: 'string', description: '提交说明（commit message）' },
        sessionId: { type: 'string', description: '可选：仅提交该会话追踪到的未提交文件' },
        files: {
          type: 'array',
          items: { type: 'string' },
          description: '可选：明确指定要提交的文件路径列表（优先级高于 sessionId）',
        },
        stageAll: { type: 'boolean', description: '可选：未传 files/sessionId 时是否先暂存全部改动' },
        includeSessionTrailer: {
          type: 'boolean',
          description: '可选：是否附带 Antigravity-Session trailer。自定义规则禁止时不附带。',
        },
        amend: { type: 'boolean', description: '可选：是否追加修改上一次提交（git commit --amend）' },
      },
      required: ['message'],
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  {
    name: 'git_stage',
    title: '暂存文件 (git add)',
    description: '暂存指定文件、某个会话的全部文件，或暂存整个工作区改动。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        files: { type: 'array', items: { type: 'string' } },
        sessionId: { type: 'string' },
        all: { type: 'boolean' },
      },
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  {
    name: 'git_unstage',
    title: '取消暂存 (git reset)',
    description: '将指定文件、某个会话的文件或全部暂存区文件移出暂存区。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        files: { type: 'array', items: { type: 'string' } },
        sessionId: { type: 'string' },
        all: { type: 'boolean' },
      },
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  {
    name: 'git_branch',
    title: '分支管理',
    description: '列出本地与远程分支、切换到指定分支或基于当前 HEAD 创建新分支。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        action: { type: 'string', enum: ['list', 'checkout', 'create'] },
        name: { type: 'string', description: 'checkout 或 create 时的分支名' },
      },
      required: ['action'],
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  {
    name: 'git_sync',
    title: '远程同步 (fetch / pull / push)',
    description: '执行 git fetch、git pull 或 git push 同步远程仓库。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        action: { type: 'string', enum: ['fetch', 'pull', 'push'] },
        setUpstream: { type: 'boolean', description: 'push 时是否附带 -u origin <branch>' },
      },
      required: ['action'],
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  {
    name: 'git_stash',
    title: '管理 Git Stash',
    description: '列出、创建（push）、弹出（pop）或删除（drop）Git 暂存栈条目。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        action: { type: 'string', enum: ['list', 'push', 'pop', 'drop'] },
        message: { type: 'string', description: 'push 时的备注说明' },
        ref: { type: 'string', description: 'pop/drop 时的 stash 引用，如 stash@{0}' },
        includeUntracked: { type: 'boolean', description: 'push 时是否包含未跟踪文件（默认 true）' },
      },
      required: ['action'],
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  {
    name: 'git_log',
    title: '查看提交历史',
    description: '查看最近提交记录，并自动解析其中的 Antigravity-Session 溯源标记。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        limit: { type: 'number', description: '返回条数（1-100，默认 25）' },
      },
    },
    _meta: { ui: { visibility: ['model', 'app'] } },
  },
  // ---- App-only UI helper tools ----
  {
    name: 'app_refresh_state',
    title: '刷新面板状态',
    description: '供 MCP App UI 刷新仓库状态、会话分组、分支、Stash 与历史数据。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        persistRepo: { type: 'boolean' },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_generate_ai_draft',
    title: '后台最快模型生成 Commit 草稿',
    description: '供 MCP App UI 在后台静默调用最快模型结合 AGENTS.md 与 Diff 生成 commit 草稿并保存。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        sessionId: { type: 'string' },
        files: { type: 'array', items: { type: 'string' } },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_file_diff',
    title: '获取单文件 Diff',
    description: '供 MCP App UI 按需获取单个文件的 unified diff。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        filePath: { type: 'string' },
        staged: { type: 'boolean' },
      },
      required: ['filePath'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_commit_detail',
    title: '获取提交详情 Diff',
    description: '供 MCP App UI 按需获取某次提交的改动摘要与 patch。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        hash: { type: 'string' },
      },
      required: ['hash'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_commit_summary',
    title: '获取提交文件列表与统计',
    description:
      '供 MCP App UI 展示某次提交的文件列表与 +N −M 增删行统计（一次调用返回全部文件，不按文件批量拉取）。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        hash: { type: 'string' },
      },
      required: ['hash'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_revert_commit',
    title: '还原此提交',
    description:
      '供 MCP App UI 在用户确认后还原指定提交（新增一个 revert 提交，不重写历史）。冲突或目标文件被未提交改动占用时自动取消并保持工作区不变。合并提交需要主线，面板不支持，会直接拒绝。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        hash: { type: 'string' },
        confirm: {
          type: 'boolean',
          description: '必须显式为 true；缺省时拒绝执行（供 UI 的二次确认使用）',
        },
      },
      required: ['hash', 'confirm'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_reset_commit',
    title: '重置到此提交',
    description:
      '供 MCP App UI 在用户确认后把当前分支移到指定提交。mode=soft 保留改动在暂存区，mixed 保留在工作区，hard 丢弃已跟踪文件的未提交改动（未跟踪文件永不删除；mode=hard 时会把将要丢弃的文件列在错误信息里）。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        hash: { type: 'string' },
        mode: { type: 'string', enum: ['soft', 'mixed', 'hard'], description: '默认 mixed' },
        confirm: {
          type: 'boolean',
          description: '必须显式为 true；hard 模式还要求 confirmHard=true',
        },
        confirmHard: {
          type: 'boolean',
          description: 'mode=hard 时必须为 true，表示用户已看到将被丢弃的文件列表',
        },
      },
      required: ['hash', 'confirm'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_preview_reset',
    title: '预览重置将丢弃的改动',
    description: '供 MCP App UI 在重置确认框里列出 hard 重置会丢弃的已跟踪文件，以及不会被删除的未跟踪文件。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        hash: { type: 'string' },
      },
      required: ['hash'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_create_tag',
    title: '创建标签',
    description:
      '供 MCP App UI 在用户确认后于指定提交创建标签。填了 message 创建附注标签（annotated），否则创建轻量标签。已存在的标签不会被移动。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        hash: { type: 'string' },
        name: { type: 'string' },
        message: { type: 'string', description: '可选：填写后创建附注标签' },
        confirm: {
          type: 'boolean',
          description: '必须显式为 true；缺省时拒绝执行',
        },
      },
      required: ['hash', 'name', 'confirm'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_commit_log',
    title: '按引用读取提交历史',
    description: '供 MCP App UI 在总览里按分支 / 标签 / HEAD 读取提交历史（含父提交与装饰信息）。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        ref: { type: 'string', description: '分支、标签或 HEAD；省略时为 HEAD' },
        limit: { type: 'number', description: '返回条数（1-400，默认 60）' },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_commit_file_diff',
    title: '获取提交中单文件 Diff',
    description: '供 MCP App UI 查看某次提交里单个文件的 patch（合并提交按第一父提交计算）。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        hash: { type: 'string' },
        filePath: { type: 'string' },
        origPath: { type: 'string', description: '重命名/复制前的路径，用于让 patch 路径过滤同时命中两侧' },
      },
      required: ['hash', 'filePath'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_generate_fast_draft',
    title: '即时规则生成 Commit 草稿',
    description: '供 MCP App UI 根据 AGENTS.md 规则、选中文件和会话标题即时生成 commit 草稿。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        sessionId: { type: 'string' },
        files: { type: 'array', items: { type: 'string' } },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_save_draft',
    title: '持久化草稿',
    description: '供 MCP App UI 保存正在编辑的 commit message 草稿。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        message: { type: 'string' },
        sessionId: { type: 'string' },
        files: { type: 'array', items: { type: 'string' } },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_discard_files',
    title: '放弃工作区改动',
    description:
      '供 MCP App UI 在用户确认后放弃指定文件的未提交修改。默认只丢弃工作区一侧（默认 side=worktree），暂存区的快照保留；传 side="all" 才连暂存区一起丢弃。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        files: { type: 'array', items: { type: 'string' } },
        side: {
          type: 'string',
          enum: ['worktree', 'all'],
          description: '可选：worktree 只丢弃工作区改动（默认），all 连同暂存区一起丢弃',
        },
      },
      required: ['files'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_reassign_files',
    title: '调整文件会话归属',
    description: '供 MCP App UI 将指定文件归属到目标会话或设为未归属。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        files: { type: 'array', items: { type: 'string' } },
        targetSessionId: { type: ['string', 'null'] },
      },
      required: ['files'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'app_update_prefs',
    title: '更新用户偏好',
    description: '供 MCP App UI 持久化溯源标记、最近仓库和自定义提交规则。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string' },
        includeSessionTrailer: { type: 'boolean' },
        lastSelectedRepo: { type: ['string', 'null'] },
        customCommitRules: { type: 'string', description: '全局提交规则内容。' },
        commitRuleSource: { type: 'string', enum: COMMIT_RULE_SOURCES },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
];

let cachedDiscoveredRepos: { repos: string[]; expiresAt: number } | null = null;

function discoverLocalWorkspaceRepos(): string[] {
  const now = Date.now();
  if (cachedDiscoveredRepos && cachedDiscoveredRepos.expiresAt > now) {
    return cachedDiscoveredRepos.repos;
  }

  const home = os.homedir();
  const baseDirs = [path.join(home, 'Project'), path.join(home, 'Projects')];
  const found: Array<{ path: string; mtimeMs: number }> = [];
  const seen = new Set<string>();

  for (const base of baseDirs) {
    if (!fs.existsSync(base)) continue;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(base, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const full = path.join(base, entry.name);
      try {
        if (!fs.existsSync(path.join(full, '.git'))) continue;
        const real = fs.realpathSync(full);
        if (seen.has(real)) continue;
        seen.add(real);
        const st = fs.statSync(real);
        found.push({ path: real, mtimeMs: st.mtimeMs });
      } catch {
        // Ignore unreadable directories.
      }
    }
  }

  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const repos = found.slice(0, 20).map((r) => r.path);
  cachedDiscoveredRepos = { repos, expiresAt: now + 30_000 };
  return repos;
}

function getSafeProcessCwd(pluginRootReal?: string): string | undefined {
  try {
    const cwd = process.cwd();
    if (!cwd || cwd === '/') return undefined;
    const realCwd = fs.realpathSync(cwd);
    const realHome = fs.realpathSync(os.homedir());
    if (realCwd === '/' || realCwd === realHome) return undefined;
    if (pluginRootReal && realCwd === pluginRootReal) return undefined;
    return cwd;
  } catch {
    return undefined;
  }
}

/**
 * How long a hook observation counts as "the workspace right now".
 *
 * The hook fires on every invocation and on every tracked tool call, so a
 * modern timestamp means this session is (or was, moments ago) working in that
 * repository. Beyond this window the observation is a hint, not a fact, and the
 * older, explicit signals get their turn.
 */
export const LIVE_REPO_TTL_MS = 30 * 60_000;

/** `true` when `stamp` is recent enough to describe the current session. */
function isObservationFresh(stamp: string | undefined, now = Date.now()): boolean {
  if (!stamp) return false;
  const seen = Date.parse(stamp);
  if (Number.isNaN(seen)) return false;
  const age = now - seen;
  // A clock skewed into the future would otherwise freeze this signal on
  // forever; treat anything far ahead as unusable rather than "very fresh".
  return age >= -60_000 && age <= LIVE_REPO_TTL_MS;
}

/** `true` when the hook reported a repository for this session recently. */
export function isActiveRepoFresh(
  runtime: { activeRepoRoot?: string; activeRepoSeenAt?: string },
  now = Date.now(),
): boolean {
  return Boolean(runtime.activeRepoRoot) && isObservationFresh(runtime.activeRepoSeenAt, now);
}

/** `true` when the hook recently reported where the session is, repo or not. */
export function isWorkspaceObservationFresh(
  runtime: { activeRepoSeenAt?: string },
  now = Date.now(),
): boolean {
  return isObservationFresh(runtime.activeRepoSeenAt, now);
}

/**
 * Decide which repository the panel is about.
 *
 * The order below is the whole point of this function, and it took real
 * failures to get right:
 *
 *   1. An explicit `repoPath` tool argument.
 *   2. Live roots / workspace metadata the host attached to *this* call.
 *   3. The repository the hook recorded for this conversation.
 *   4. The repository the hook last observed.
 *   5. The newest conversation's mapping, when the host did not say which
 *      conversation this is.
 *   6. Project mappings.
 *   7. Last-resort fallbacks: the last manual selection, cwd, recently used
 *      repos, filesystem discovery.
 *
 * Steps 3–4 outrank step 6 deliberately, and not because they are newer — an
 * old runtime file has no timestamps at all. They outrank it because the two
 * signals are not equally trustworthy: the hook is a fresh process per
 * invocation that reads the live environment, whereas this server's
 * `ANTIGRAVITY_PROJECT_ID` was frozen when the long-lived process spawned and
 * never follows the user into another project. Ranking that map above the hook
 * pinned the panel to whichever repository the editor was in when the server
 * started — the "it opened someone else's repository" report.
 */
export async function resolveTargetRepo(
  store: PluginStore,
  requestedRepoPath?: string,
  ctx: ToolRequestContext = {},
): Promise<string | null> {
  const runtime = store.getRuntime();
  const prefs = store.getPrefs();

  // Two kinds of identity, and the difference matters:
  //
  //   - per-call `_meta` is live: the host attached it to *this* request, so it
  //     names the conversation/project the user is in right now;
  //   - the environment variables were captured when this long-lived server
  //     process spawned and never change, so after the user switches projects
  //     they name the project they *used to* be in.
  //
  // Ranking the frozen kind above the hook is what pinned the panel to the wrong
  // repository; ranking the live kind above it is correct.
  const liveConvId = ctx.conversationId?.trim();
  const liveProjId = ctx.projectId?.trim();
  const envConvId = process.env.ANTIGRAVITY_CONVERSATION_ID?.trim();
  const envProjId =
    process.env.ANTIGRAVITY_PROJECT_ID && process.env.ANTIGRAVITY_PROJECT_ID !== 'outside-of-project'
      ? process.env.ANTIGRAVITY_PROJECT_ID.trim()
      : undefined;

  // The conversation the hook recorded *together with* the repository. Pairing
  // is what makes it trustworthy: `activeConversationId` alone is also written
  // by hook events that carry no workspace, and `activeRepoRoot` alone was also
  // written by the (now removed) repository picker. Only the pair means "this
  // conversation was in this repository".
  //
  // Records written before the pairing existed have no `activeRepoConvId`. They
  // are recognised by the missing timestamp — every observation written by this
  // build is stamped — and fall back to the conversation map, which the hook has
  // always written per conversation.
  const observedConvId =
    runtime.activeRepoConvId?.trim() ||
    (runtime.activeRepoSeenAt ? undefined : runtime.activeConversationId?.trim());

  const liveConvMapped = liveConvId ? runtime.conversationRepoMap?.[liveConvId] : undefined;
  const liveProjMapped = liveProjId ? runtime.projectRepoMap?.[liveProjId] : undefined;
  const envConvMapped = envConvId ? runtime.conversationRepoMap?.[envConvId] : undefined;
  const envProjMapped = envProjId ? runtime.projectRepoMap?.[envProjId] : undefined;
  const observedConvMapped = observedConvId
    ? runtime.conversationRepoMap?.[observedConvId]
    : undefined;

  let latestMapped: string | undefined;
  const hasExplicitOrLiveRoot = Boolean(
    requestedRepoPath ||
      (ctx.roots && ctx.roots.length > 0) ||
      (ctx.metaWorkspacePaths && ctx.metaWorkspacePaths.length > 0),
  );
  if (!hasExplicitOrLiveRoot && !ctx.skipRemoteLookup) {
    const latest = await fetchLatestConversationMeta();
    if (latest) {
      latestMapped =
        runtime.conversationRepoMap?.[latest.id] ||
        (latest.projectId ? runtime.projectRepoMap?.[latest.projectId] : undefined);
    }
  }

  const observedRoot = runtime.activeRepoRoot;
  // An observation written by this build always carries a stamp or a paired
  // conversation. A root with neither is a leftover from the removed repository
  // picker (or an older build): it records a *selection*, not where the session
  // is, so it is only a last resort.
  const observedRootIsCurrent = Boolean(runtime.activeRepoSeenAt || runtime.activeRepoConvId);
  const workspaceIsFresh = isWorkspaceObservationFresh(runtime);
  // The hook looked at the session's cwd, recently, and found no repository
  // there. That is an answer, not a miss — but only for the *inferred* signals:
  // an explicit `repoPath` and the host's live roots for this call still
  // describe something real.
  const observedNoRepo = workspaceIsFresh && !observedRoot && Boolean(runtime.activeWorkspacePath);

  const liveCandidates: Array<string | undefined> = [
    requestedRepoPath,
    ...(ctx.roots ?? []),
    ...(ctx.metaWorkspacePaths ?? []),
  ];

  // Everything from here down is inference from history. When the session is
  // known to be outside any repository, using it would show a project the user
  // has already left — the bug this function exists to prevent.
  const inferredCandidates: Array<string | undefined> = observedNoRepo
    ? []
    : [
        // Live identity from this call's `_meta`: the host is telling us which
        // conversation and project the user is in right now.
        liveConvMapped,
        liveProjMapped,
        // The pair the hook wrote for the conversation it last saw. It is
        // consistent by construction (the hook only ever records a repository
        // together with its conversation), whereas `activeRepoRoot` on its own
        // was also written by the removed repository picker — so when the two
        // disagree, the conversation pair is the one to believe.
        observedConvMapped,
        observedRootIsCurrent ? observedRoot : undefined,
        latestMapped,
        // Frozen-at-spawn identity: the weakest mapping, because it cannot have
        // followed the user into another project.
        envConvMapped,
        envProjMapped,
        getSafeProcessCwd(ctx.pluginRootReal),
        ...runtime.recentRepos,
        // Last resorts. A legacy root and the old picker's preference are the
        // two values most likely to name a repository the user has left, so
        // they come only after everything that follows the session. `prefs` is
        // read here for one release so an upgrade does not lose an existing
        // installation's only hint.
        ...(observedRootIsCurrent ? [] : [observedRoot]),
        prefs.lastSelectedRepo || undefined,
        ...(ctx.skipDiscovery ? [] : discoverLocalWorkspaceRepos()),
      ];

  for (const candidate of [...liveCandidates, ...inferredCandidates]) {
    if (!candidate) continue;
    const root = await findRepoRoot(candidate);
    if (root) return root;
  }
  return null;
}

function getActiveConversationId(
  store: PluginStore,
  explicitConvId?: string,
  ctx?: ToolRequestContext,
): string | null {
  return (
    explicitConvId?.trim() ||
    ctx?.conversationId?.trim() ||
    process.env.ANTIGRAVITY_CONVERSATION_ID?.trim() ||
    store.getRuntime().activeConversationId ||
    null
  );
}

async function resolveFilesForSession(
  store: PluginStore,
  repoRoot: string,
  sessionId: string,
  ctx?: ToolRequestContext,
): Promise<{ files: string[]; group?: SessionChangeGroup }> {
  const status = await getRepoStatus(repoRoot);
  const groups = await store.buildSessionGroups(
    repoRoot,
    status.files,
    getActiveConversationId(store, undefined, ctx),
    (convId) => fetchConversationTitle(convId),
  );
  const matched = groups.find((g) => g.conversationId === sessionId);
  return {
    files: matched ? matched.files.map((f) => f.path) : [],
    group: matched,
  };
}

export async function buildPanelData(
  store: PluginStore,
  opts: {
    repoPath?: string;
    tab?: PanelTab;
    conversationId?: string;
    persistSelection?: boolean;
    ctx?: ToolRequestContext;
  } = {},
): Promise<PanelData> {
  const runtime = store.getRuntime();
  const prefs = store.getPrefs();
  const activeConversationId = getActiveConversationId(store, opts.conversationId, opts.ctx);
  const repoRoot = await resolveTargetRepo(store, opts.repoPath, opts.ctx);
  const discoveredRepos = discoverLocalWorkspaceRepos();

  if (!repoRoot) {
    const mergedRepos = Array.from(
      new Set([...runtime.recentRepos, ...discoveredRepos].filter((p) => fs.existsSync(p))),
    );
    return {
      repo: null,
      activeConversationId,
      recentRepos: mergedRepos,
      sessions: [],
      commitRules: getCommitRuleSource(prefs) === 'project' ? null : resolveCommitRules(null, [], prefs),
      draft: null,
      branches: [],
      stashes: [],
      logs: [],
      tags: [],
      prefs,
      initialTab: opts.tab,
      error:
        '未检测到当前会话正在使用的 Git 工作区。请在编辑器中打开一个 Git 项目后再打开本面板；' +
        '面板会自动跟随所在工作区，无需手动选择仓库。',
    };
  }

  // Persist user-chosen repo only on explicit selection, not background/auto resolution.
  if (opts.persistSelection && opts.repoPath) {
    // Only the preference. `activeRepoRoot` is the hook's observation slot: a
    // display-layer selection written into it would outlive the session that
    // made it and keep claiming to be "where the user is now" long after they
    // moved on — which is exactly how a panel ended up showing another project.
    store.updatePrefs({ lastSelectedRepo: repoRoot });
  }

  const [repo, branches, stashes, logs, tags] = await Promise.all([
    getRepoStatus(repoRoot),
    listBranches(repoRoot),
    listStashes(repoRoot),
    getLog(repoRoot, 25),
    listTags(repoRoot),
  ]);

  const sessions = await store.buildSessionGroups(
    repoRoot,
    repo.files,
    activeConversationId,
    (convId) => fetchConversationTitle(convId),
  );

  // Both numbers the stats bar needs: the line totals (two numstat diffs) and
  // the newest change time. A repository with no changes still gets a stats
  // object, so the bar can tell "0 files" apart from "not computed".
  const stats = await getChangeStats(repoRoot, repo.files).catch(() => undefined);

  const currentPrefs = store.getPrefs();
  const commitRules = resolveCommitRules(
    repoRoot,
    repo.files.map((f) => f.path),
    currentPrefs,
  );
  const draft = store.getDraft(repoRoot);
  const updatedRuntime = store.getRuntime();
  const recentRepos = Array.from(
    new Set([repoRoot, ...updatedRuntime.recentRepos, ...discoveredRepos].filter((p) => fs.existsSync(p))),
  );

  return {
    repo,
    activeConversationId,
    recentRepos,
    sessions,
    commitRules,
    draft,
    branches,
    stashes,
    logs,
    tags,
    ...(stats ? { stats } : {}),
    prefs: currentPrefs,
    initialTab: opts.tab,
  };
}

function summarizePanelText(data: PanelData): string {
  if (!data.repo) {
    return data.error || '当前未找到 Git 仓库。';
  }
  const sessionLines = data.sessions.map(
    (s) =>
      `- ${s.isCurrent ? '[当前会话] ' : ''}${s.title} (${s.conversationId}): ${s.files.length} 个文件`,
  );
  const ruleSummary = data.commitRules?.source === 'global'
    ? '已启用全局提交规则'
    : data.commitRules?.source === 'default'
      ? '已启用默认提交规则'
      : data.commitRules?.sourceFiles.length
        ? `已加载规范：${data.commitRules.sourceFiles.join(', ')}`
        : '未发现 AGENTS.md（默认 Conventional Commits）';

  return [
    `仓库：${data.repo.repoName} (${data.repo.repoRoot})`,
    `分支：${data.repo.branch}${data.repo.upstream ? ` -> ${data.repo.upstream} (↑${data.repo.ahead} ↓${data.repo.behind})` : ''}`,
    `未提交文件：${data.repo.files.length} 个 | ${ruleSummary}`,
    ...(sessionLines.length > 0 ? ['会话分组：', ...sessionLines] : ['工作区干净，暂无未提交改动。']),
  ].join('\n');
}

export async function handleToolCall(
  store: PluginStore,
  name: string,
  rawArgs: Record<string, unknown> = {},
  ctx: ToolRequestContext = {},
): Promise<McpToolCallResponse> {
  try {
    if (name === 'open_git_panel') {
      const repoPath = typeof rawArgs.repoPath === 'string' ? rawArgs.repoPath : undefined;
      const tab = typeof rawArgs.tab === 'string' ? (rawArgs.tab as PanelTab) : undefined;
      const data = await buildPanelData(store, {
        repoPath,
        tab,
        persistSelection: Boolean(repoPath),
        ctx,
      });
      return {
        content: [{ type: 'text', text: summarizePanelText(data) }],
        structuredContent: data as unknown as Record<string, unknown>,
      };
    }

    if (name === 'app_refresh_state') {
      const repoPath = typeof rawArgs.repoPath === 'string' ? rawArgs.repoPath : undefined;
      const persistSelection = rawArgs.persistRepo === true && Boolean(repoPath);
      const data = await buildPanelData(store, { repoPath, persistSelection, ctx });
      return {
        content: [{ type: 'text', text: summarizePanelText(data) }],
        structuredContent: data as unknown as Record<string, unknown>,
      };
    }

    if (name === 'git_status') {
      const repoPath = typeof rawArgs.repoPath === 'string' ? rawArgs.repoPath : undefined;
      const conversationId = typeof rawArgs.conversationId === 'string' ? rawArgs.conversationId : undefined;
      const data = await buildPanelData(store, { repoPath, conversationId, ctx });
      return {
        content: [{ type: 'text', text: summarizePanelText(data) }],
        structuredContent: {
          repo: data.repo,
          activeConversationId: data.activeConversationId,
          sessions: data.sessions,
          commitRules: data.commitRules,
        },
      };
    }

    if (name === 'app_update_prefs') {
      const patch: Partial<UserPrefs> = {};
      let commitRules: CommitRuleInfo | null | undefined;
      if (typeof rawArgs.includeSessionTrailer === 'boolean') {
        patch.includeSessionTrailer = rawArgs.includeSessionTrailer;
      }
      if (rawArgs.lastSelectedRepo === null || rawArgs.lastSelectedRepo === '') {
        patch.lastSelectedRepo = undefined;
      } else if (typeof rawArgs.lastSelectedRepo === 'string') {
        patch.lastSelectedRepo = rawArgs.lastSelectedRepo;
      }
      if (typeof rawArgs.customCommitRules === 'string') {
        patch.customCommitRules = rawArgs.customCommitRules.trim() || undefined;
      }
      const requestedSource = COMMIT_RULE_SOURCES.find((source) => source === rawArgs.commitRuleSource);
      if (rawArgs.commitRuleSource !== undefined && !requestedSource) {
        return { isError: true, content: [{ type: 'text', text: '无效的提交规则来源。' }] };
      }
      if (requestedSource) patch.commitRuleSource = requestedSource;
      if (requestedSource || typeof rawArgs.customCommitRules === 'string') {
        const repoRoot = typeof rawArgs.repoPath === 'string' && rawArgs.repoPath
          ? await findRepoRoot(rawArgs.repoPath)
          : null;
        const files = repoRoot ? (await getRepoStatus(repoRoot)).files.map((file) => file.path) : [];
        const nextPrefs = { ...store.getPrefs(), ...patch };
        const source = getCommitRuleSource(nextPrefs);
        if (source === 'global' && !nextPrefs.customCommitRules?.trim()) {
          return { isError: true, content: [{ type: 'text', text: '请先填写全局提交规则。' }] };
        }
        commitRules = source === 'project' && !repoRoot ? null : resolveCommitRules(repoRoot, files, nextPrefs);
      }
      const prefs = store.updatePrefs(patch);
      return {
        content: [{ type: 'text', text: '偏好已保存。' }],
        structuredContent: { prefs, ...(commitRules === undefined ? {} : { commitRules }) },
      };
    }

    // All remaining tools require a valid Git repository.
    const repoPathArg = typeof rawArgs.repoPath === 'string' ? rawArgs.repoPath : undefined;
    const repoRoot = await resolveTargetRepo(store, repoPathArg, ctx);
    if (!repoRoot) {
      return {
        isError: true,
        content: [{ type: 'text', text: '未检测到有效的 Git 仓库，请传入有效的 repoPath。' }],
      };
    }

    if (name === 'git_commit_context') {
      const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId.trim() : undefined;
      const explicitFiles = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];

      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store);
      const groups = await store.buildSessionGroups(repoRoot, status.files, activeConvId, (id) =>
        fetchConversationTitle(id),
      );

      let targetGroup: SessionChangeGroup | undefined;
      let targetFiles: string[] = explicitFiles;

      if (targetFiles.length === 0 && sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
        targetFiles = targetGroup ? targetGroup.files.map((f) => f.path) : [];
      } else if (targetFiles.length === 0) {
        // Default to staged files, or current session files, or all dirty files.
        const staged = status.files.filter((f) => f.staged).map((f) => f.path);
        const currentGroup = groups.find((g) => g.isCurrent);
        if (staged.length > 0) {
          targetFiles = staged;
        } else if (currentGroup && currentGroup.files.length > 0) {
          targetGroup = currentGroup;
          targetFiles = currentGroup.files.map((f) => f.path);
        } else {
          targetFiles = status.files.map((f) => f.path);
        }
      } else if (sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
      }

      const rules = resolveCommitRules(repoRoot, targetFiles, store.getPrefs());
      const diff =
        targetFiles.length > 0
          ? await getFilesCombinedDiff(repoRoot, targetFiles, 28 * 1024)
          : '(没有检测到待提交改动)';

      const sharedWarnings: string[] = [];
      if (targetGroup) {
        for (const f of targetGroup.files) {
          if (targetFiles.includes(f.path) && f.sharedWith.length > 0) {
            sharedWarnings.push(`${f.path} 同时被其他会话修改 (${f.sharedWith.join(', ')})`);
          }
        }
      }

      const text = [
        `# Commit 生成上下文 (${path.basename(repoRoot)})`,
        `- 仓库：${repoRoot}`,
        `- 分支：${status.branch}`,
        `- 目标会话：${targetGroup ? `${targetGroup.title} (${targetGroup.conversationId})` : sessionId || '未指定'}`,
        `- 目标文件 (${targetFiles.length})：${targetFiles.join(', ') || '无'}`,
        ...(sharedWarnings.length > 0 ? [`- ⚠️ 多会话共用文件警告：\n  ${sharedWarnings.join('\n  ')}`] : []),
        '',
        '## 生效的提交规则',
        rules.rawExcerpt || '(项目未发现 AGENTS.md，默认使用 Conventional Commits 规范)',
        '',
        '## 变更 Diff',
        '```diff',
        diff,
        '```',
      ].join('\n');

      return {
        content: [{ type: 'text', text }],
        structuredContent: {
          repoRoot,
          branch: status.branch,
          sessionId: targetGroup?.conversationId ?? sessionId ?? null,
          sessionTitle: targetGroup?.title ?? null,
          files: targetFiles,
          sharedWarnings,
          commitRules: rules,
          diff,
        },
      };
    }

    if (name === 'set_commit_draft') {
      const message = typeof rawArgs.message === 'string' ? rawArgs.message.trim() : '';
      if (!message) {
        return { isError: true, content: [{ type: 'text', text: '草稿内容 message 不能为空。' }] };
      }
      const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId : undefined;
      const files = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string')
        : undefined;

      store.saveDraft(repoRoot, {
        message,
        targetSessionId: sessionId,
        files,
        updatedAt: new Date().toISOString(),
        source: 'ai',
      });

      const panelData = await buildPanelData(store, {
        repoPath: repoRoot,
        tab: 'changes',
        persistSelection: false,
        ctx,
      });
      return {
        content: [
          {
            type: 'text',
            text: `已将 Commit 草稿写入侧边栏面板：\n\n${message}`,
          },
        ],
        structuredContent: panelData as unknown as Record<string, unknown>,
      };
    }

    if (name === 'app_generate_ai_draft') {
      const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId.trim() : undefined;
      const explicitFiles = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];

      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store, undefined, ctx);
      const groups = await store.buildSessionGroups(repoRoot, status.files, activeConvId, (id) =>
        fetchConversationTitle(id),
      );

      let targetGroup: SessionChangeGroup | undefined;
      let targetFiles = explicitFiles;

      if (targetFiles.length === 0 && sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
        targetFiles = targetGroup ? targetGroup.files.map((f) => f.path) : [];
      } else if (targetFiles.length === 0) {
        const staged = status.files.filter((f) => f.staged).map((f) => f.path);
        const currentGroup = groups.find((g) => g.isCurrent);
        if (staged.length > 0) {
          targetFiles = staged;
        } else if (currentGroup && currentGroup.files.length > 0) {
          targetGroup = currentGroup;
          targetFiles = currentGroup.files.map((f) => f.path);
        } else {
          targetFiles = status.files.map((f) => f.path);
        }
      } else if (sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
      }

      if (targetFiles.length === 0) {
        return {
          isError: true,
          content: [{ type: 'text', text: '当前没有可供生成 Commit 的未提交改动。' }],
        };
      }

      const rules = resolveCommitRules(repoRoot, targetFiles, store.getPrefs());
      const diff = await getFilesCombinedDiff(repoRoot, targetFiles, 14 * 1024);
      const aiRes = await generateAiCommitDraft({
        repoRoot,
        branch: status.branch,
        files: targetFiles,
        commitRules: rules,
        diff,
        sessionTitle: targetGroup && !targetGroup.isUnassigned ? targetGroup.title : undefined,
      });

      if (aiRes.ok) {
        const draft = {
          message: aiRes.message,
          targetSessionId: sessionId,
          files: targetFiles,
          updatedAt: new Date().toISOString(),
          source: 'ai' as const,
        };
        store.saveDraft(repoRoot, draft);
        return {
          content: [{ type: 'text', text: aiRes.message }],
          structuredContent: {
            ok: true,
            draft,
            model: aiRes.model,
            provider: aiRes.provider,
          },
        };
      }

      return {
        content: [{ type: 'text', text: aiRes.reason }],
        structuredContent: {
          ok: false,
          needsBackgroundMessage: aiRes.needsBackgroundMessage,
          reason: aiRes.reason,
          repoRoot,
          targetFiles,
          sessionId: sessionId ?? null,
        },
      };
    }

    if (name === 'app_save_draft') {
      const message = typeof rawArgs.message === 'string' ? rawArgs.message : '';
      const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId : undefined;
      const files = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string')
        : undefined;
      let updatedAt: string | null = null;
      if (!message.trim()) {
        store.saveDraft(repoRoot, null);
      } else {
        updatedAt = new Date().toISOString();
        store.saveDraft(repoRoot, {
          message,
          targetSessionId: sessionId,
          files,
          updatedAt,
          source: 'user',
        });
      }
      return {
        content: [{ type: 'text', text: updatedAt ? '草稿已保存' : '草稿已清空' }],
        structuredContent: { ok: true, updatedAt },
      };
    }

    if (name === 'app_generate_fast_draft') {
      const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId.trim() : undefined;
      const explicitFiles = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];
      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store, undefined, ctx);
      const groups = await store.buildSessionGroups(
        repoRoot,
        status.files,
        activeConvId,
        (id) => fetchConversationTitle(id),
      );

      let group: SessionChangeGroup | undefined;
      if (sessionId) {
        group = groups.find((g) => g.conversationId === sessionId);
      } else if (explicitFiles.length > 0) {
        const matchingGroups = groups.filter(
          (g) =>
            !g.isUnassigned &&
            explicitFiles.every((filePath) => g.files.some((f) => f.path === filePath)),
        );
        if (matchingGroups.length === 1) {
          group = matchingGroups[0];
        } else {
          const currentGroup = matchingGroups.find((g) => g.isCurrent);
          if (currentGroup) {
            group = currentGroup;
          }
        }
      } else {
        group = groups.find((g) => g.isCurrent) ?? groups[0];
      }

      const fileSet = new Set(
        explicitFiles.length > 0 ? explicitFiles : group ? group.files.map((f) => f.path) : status.files.map((f) => f.path),
      );
      const selectedEntries = status.files.filter((f) => fileSet.has(f.path));
      const rules = resolveCommitRules(repoRoot, Array.from(fileSet), store.getPrefs());
      const draftMessage = generateRuleBasedDraft(selectedEntries, rules, {
        title: group && !group.isUnassigned ? group.title : undefined,
        userInput: group?.subtitle,
        branch: status.branch,
      });

      const draft = {
        message: draftMessage,
        targetSessionId: sessionId ?? (group && !group.isUnassigned ? group.conversationId : undefined),
        files: Array.from(fileSet),
        updatedAt: new Date().toISOString(),
        source: 'rule' as const,
      };
      store.saveDraft(repoRoot, draft);

      return {
        content: [{ type: 'text', text: draftMessage }],
        structuredContent: { draft, commitRules: rules },
      };
    }

    if (name === 'git_commit') {
      const message = typeof rawArgs.message === 'string' ? rawArgs.message : '';
      const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId.trim() : undefined;
      const explicitFiles = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];
      const stageAllFlag = rawArgs.stageAll === true;
      const amend = rawArgs.amend === true;

      let filesToCommit = explicitFiles;
      if (filesToCommit.length === 0 && sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId);
        filesToCommit = resolved.files;
        if (filesToCommit.length === 0) {
          return {
            isError: true,
            content: [{ type: 'text', text: `会话 ${sessionId} 当前没有可提交的未提交改动。` }],
          };
        }
      }

      const prefs = store.getPrefs();
      const rules = resolveCommitRules(repoRoot, filesToCommit, prefs);
      const requestedTrailer =
        typeof rawArgs.includeSessionTrailer === 'boolean'
          ? rawArgs.includeSessionTrailer
          : prefs.includeSessionTrailer && rules.allowSessionTrailer;
      const wantTrailer = requestedTrailer && (rules.source !== 'global' || rules.allowSessionTrailer);

      const trailerId =
        wantTrailer && sessionId && sessionId !== 'unassigned'
          ? sessionId
          : wantTrailer && !sessionId
            ? getActiveConversationId(store) ?? undefined
            : undefined;

      const result = await commitFiles(repoRoot, {
        message,
        files: filesToCommit.length > 0 ? filesToCommit : undefined,
        stageAll: stageAllFlag,
        amend,
        sessionTrailer: trailerId,
      });

      store.saveDraft(repoRoot, null);
      const panelData = await buildPanelData(store, { repoPath: repoRoot });

      return {
        content: [
          {
            type: 'text',
            text: `提交成功 [${result.shortHash}] ${result.subject}（共 ${result.committedFiles.length} 个文件）`,
          },
        ],
        structuredContent: {
          commit: result,
          panelData,
        },
      };
    }

    if (name === 'git_stage') {
      const files = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string')
        : [];
      const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId : undefined;
      if (rawArgs.all === true) {
        await stageAll(repoRoot);
      } else if (files.length > 0) {
        await stageFiles(repoRoot, files);
      } else if (sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId);
        await stageFiles(repoRoot, resolved.files);
      } else {
        return { isError: true, content: [{ type: 'text', text: '请提供 files、sessionId 或 all: true。' }] };
      }
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      return {
        content: [{ type: 'text', text: '暂存完成。' }],
        structuredContent: { panelData },
      };
    }

    if (name === 'git_unstage') {
      const files = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string')
        : [];
      const sessionId = typeof rawArgs.sessionId === 'string' ? rawArgs.sessionId : undefined;
      if (rawArgs.all === true) {
        await unstageAll(repoRoot);
      } else if (files.length > 0) {
        await unstageFiles(repoRoot, files);
      } else if (sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId);
        await unstageFiles(repoRoot, resolved.files);
      } else {
        return { isError: true, content: [{ type: 'text', text: '请提供 files、sessionId 或 all: true。' }] };
      }
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      return {
        content: [{ type: 'text', text: '已取消暂存。' }],
        structuredContent: { panelData },
      };
    }

    if (name === 'git_branch') {
      const action = String(rawArgs.action ?? 'list');
      const branchName = typeof rawArgs.name === 'string' ? rawArgs.name : '';
      if (action === 'checkout') {
        await checkoutBranch(repoRoot, branchName, false);
      } else if (action === 'create') {
        await checkoutBranch(repoRoot, branchName, true);
      }
      const branches = await listBranches(repoRoot);
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      const text =
        action === 'list'
          ? branches.map((b) => `${b.current ? '* ' : '  '}${b.name}`).join('\n')
          : `分支操作 (${action} ${branchName}) 已完成。`;
      return {
        content: [{ type: 'text', text }],
        structuredContent: { branches, panelData },
      };
    }

    if (name === 'git_sync') {
      const action = String(rawArgs.action ?? 'fetch');
      let output = '';
      if (action === 'fetch') output = await fetchRemote(repoRoot);
      else if (action === 'pull') output = await pullRemote(repoRoot);
      else if (action === 'push') output = await pushRemote(repoRoot, rawArgs.setUpstream === true);
      else return { isError: true, content: [{ type: 'text', text: `不支持的同步动作：${action}` }] };

      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      return {
        content: [{ type: 'text', text: output }],
        structuredContent: { message: output, panelData },
      };
    }

    if (name === 'git_stash') {
      const action = String(rawArgs.action ?? 'list');
      let output = '';
      if (action === 'push') {
        output = await pushStash(
          repoRoot,
          typeof rawArgs.message === 'string' ? rawArgs.message : undefined,
          rawArgs.includeUntracked !== false,
        );
      } else if (action === 'pop') {
        output = await popStash(repoRoot, typeof rawArgs.ref === 'string' ? rawArgs.ref : 'stash@{0}');
      } else if (action === 'drop') {
        output = await dropStash(repoRoot, String(rawArgs.ref ?? ''));
      }
      const stashes = await listStashes(repoRoot);
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      return {
        content: [
          {
            type: 'text',
            text:
              action === 'list'
                ? stashes.length > 0
                  ? stashes.map((s) => `${s.ref}: ${s.message}`).join('\n')
                  : '当前没有 Stash 记录。'
                : output,
          },
        ],
        structuredContent: { stashes, message: output, panelData },
      };
    }

    if (name === 'git_log') {
      const limit = typeof rawArgs.limit === 'number' ? rawArgs.limit : 25;
      const logs = await getLog(repoRoot, limit);
      const text =
        logs.length > 0
          ? logs
              .map(
                (l) =>
                  `${l.shortHash} ${l.subject} (${l.author}, ${l.date})${l.sessionId ? ` [session:${l.sessionId.slice(0, 8)}]` : ''}`,
              )
              .join('\n')
          : '暂无提交历史。';
      return {
        content: [{ type: 'text', text }],
        structuredContent: { logs },
      };
    }

    if (name === 'app_file_diff') {
      const filePath = String(rawArgs.filePath ?? '');
      const staged = rawArgs.staged === true;
      const diff = await getFileDiff(repoRoot, filePath, { staged });
      return {
        content: [{ type: 'text', text: diff }],
        structuredContent: { filePath, staged, diff },
      };
    }

    if (name === 'app_commit_detail') {
      const hash = String(rawArgs.hash ?? '');
      const detail = await getCommitDetail(repoRoot, hash);
      return {
        content: [{ type: 'text', text: detail }],
        structuredContent: { hash, detail },
      };
    }

    // ---- History-rewriting actions ----
    // Each one requires an explicit `confirm: true`, so a model calling the
    // tool on its own initiative (without the UI's confirmation step) cannot
    // move HEAD or write refs by accident.
    if (name === 'app_revert_commit') {
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: 'text', text: '还原提交需要显式确认（confirm: true），本次未执行。' }],
        };
      }
      const hash = String(rawArgs.hash ?? '');
      const result = await revertCommit(repoRoot, hash);
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      return {
        content: [
          {
            type: 'text',
            text: `已还原 ${hash.slice(0, 7)} → 新提交 [${result.shortHash}] ${result.subject}`,
          },
        ],
        structuredContent: { ...result, panelData },
      };
    }

    if (name === 'app_reset_commit') {
      const mode = rawArgs.mode === 'soft' || rawArgs.mode === 'hard' ? rawArgs.mode : 'mixed';
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: 'text', text: '重置分支需要显式确认（confirm: true），本次未执行。' }],
        };
      }
      if (mode === 'hard' && rawArgs.confirmHard !== true) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: 'hard 重置会丢弃未提交的改动，需要 confirmHard: true（先让用户看到将被丢弃的文件列表）。',
            },
          ],
        };
      }
      const hash = String(rawArgs.hash ?? '');
      const result = await resetToCommit(repoRoot, hash, mode);
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      const lost =
        result.lostFiles.length > 0 ? `，丢弃了 ${result.lostFiles.length} 个文件的未提交改动` : '';
      return {
        content: [
          { type: 'text', text: `已将 ${mode} 重置到 ${result.shortHash}${lost}。` },
        ],
        structuredContent: { ...result, mode, panelData },
      };
    }

    if (name === 'app_preview_reset') {
      const hash = String(rawArgs.hash ?? '');
      const preview = await previewResetLoss(repoRoot, hash);
      return {
        content: [
          {
            type: 'text',
            text:
              preview.files.length > 0
                ? `hard 重置会丢弃这些文件的未提交改动：${preview.files.join('、')}`
                : 'hard 重置不会丢弃任何未提交的改动。',
          },
        ],
        structuredContent: { hash, ...preview },
      };
    }

    if (name === 'app_create_tag') {
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: 'text', text: '创建标签需要显式确认（confirm: true），本次未执行。' }],
        };
      }
      const name_ = String(rawArgs.name ?? '');
      const hash = String(rawArgs.hash ?? '');
      const message = typeof rawArgs.message === 'string' ? rawArgs.message : undefined;
      const result = await createTag(repoRoot, name_, hash, { message });
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      return {
        content: [
          {
            type: 'text',
            text: `已创建${message?.trim() ? '附注' : '轻量'}标签 ${result.name} → ${result.shortHash}`,
          },
        ],
        structuredContent: { ...result, panelData },
      };
    }

    if (name === 'app_commit_log') {
      const ref = typeof rawArgs.ref === 'string' ? rawArgs.ref : undefined;
      const limit = typeof rawArgs.limit === 'number' ? rawArgs.limit : 60;
      const logs = await getLog(repoRoot, limit, ref ? { ref } : {});
      return {
        content: [
          { type: 'text', text: logs.length > 0 ? `已读取 ${logs.length} 条提交` : '该引用下没有提交。' },
        ],
        structuredContent: { ref: ref ?? 'HEAD', logs },
      };
    }

    if (name === 'app_commit_summary') {
      const hash = String(rawArgs.hash ?? '');
      const summary = await getCommitSummary(repoRoot, hash);
      const text =
        summary.files.length > 0
          ? `[${summary.hash.slice(0, 7)}] ${summary.files.length} 个文件` +
            `${summary.additions > 0 ? ` +${summary.additions}` : ''}` +
            `${summary.deletions > 0 ? ` −${summary.deletions}` : ''}` +
            `${summary.hasBinary ? '（含二进制文件）' : ''}` +
            `${summary.truncated ? '（列表已截断）' : ''}`
          : '该提交没有文件变更。';
      return {
        content: [{ type: 'text', text }],
        structuredContent: summary as unknown as Record<string, unknown>,
      };
    }

    if (name === 'app_commit_file_diff') {
      const hash = String(rawArgs.hash ?? '');
      const filePath = String(rawArgs.filePath ?? '');
      const origPath = typeof rawArgs.origPath === 'string' ? rawArgs.origPath : undefined;
      const diff = await getCommitFileDiff(repoRoot, hash, { path: filePath, origPath });
      return {
        content: [{ type: 'text', text: diff }],
        structuredContent: { hash, filePath, origPath: origPath ?? null, diff },
      };
    }

    if (name === 'app_discard_files') {
      const files = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string')
        : [];
      const side = rawArgs.side === 'all' ? 'all' : 'worktree';
      await discardFiles(repoRoot, files, { side });
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      return {
        content: [
          {
            type: 'text',
            text:
              side === 'all'
                ? `已放弃 ${files.length} 个文件的工作区与暂存区改动。`
                : `已放弃 ${files.length} 个文件的工作区改动（暂存区快照保留）。`,
          },
        ],
        structuredContent: { panelData, side },
      };
    }

    if (name === 'app_reassign_files') {
      const files = Array.isArray(rawArgs.files)
        ? rawArgs.files.filter((x): x is string => typeof x === 'string')
        : [];
      const targetSessionId =
        rawArgs.targetSessionId === null || rawArgs.targetSessionId === ''
          ? null
          : typeof rawArgs.targetSessionId === 'string'
            ? rawArgs.targetSessionId
            : null;
      store.reassignFilesToSession(repoRoot, files, targetSessionId);
      const panelData = await buildPanelData(store, { repoPath: repoRoot });
      return {
        content: [{ type: 'text', text: '已更新文件会话归属。' }],
        structuredContent: { panelData },
      };
    }

    return {
      isError: true,
      content: [{ type: 'text', text: `未知工具：${name}` }],
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      isError: true,
      content: [{ type: 'text', text: `操作失败：${msg}` }],
    };
  }
}
