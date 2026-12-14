import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { chatCompletion, type ApiConfig } from './openai.js';
import { unwrapConversation } from './conversation.js';
import type { CommitRuleInfo, GenerationMode } from '../shared/types.js';

export interface AiDraftRequest {
  repoRoot: string;
  branch: string;
  files: string[];
  commitRules: CommitRuleInfo;
  diff: string;
  sessionTitle?: string;
}

export interface AiDraftDeps {
  lsAddress?: string;
  csrfToken?: string;
  appDataDir?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  mode?: GenerationMode;
  openai?: ApiConfig;
  cliModel?: string;
  cliPath?: string;
  pollIntervalMs?: number;
  maxWaitMs?: number;
}

export type AiDraftResult =
  | {
      ok: true;
      message: string;
      model: string;
      provider: 'antigravity-ls' | 'gemini-api' | 'agy-cli' | 'openai';
    }
  | {
      ok: false;
      reason: string;
    };

const DEFAULT_POLL_INTERVAL_MS = 350;
const DEFAULT_MAX_WAIT_MS = 45_000;
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function cleanModelCommitOutput(raw: string): string {
  let text = raw.trim();
  if (!text) return '';

  // Strip single-line conversational lead-ins first so surrounding code fences can match cleanly.
  text = text.replace(/^(?:commit\s*message\s*[:：]\s*\r?\n+)/i, '').trim();

  // Strip surrounding markdown code fences if the model included them despite instructions.
  const fenceMatch = text.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  return text;
}

export function buildCommitPrompt(req: AiDraftRequest): string {
  const filePreview =
    req.files.length > 0
      ? req.files.slice(0, 40).join(', ') + (req.files.length > 40 ? ` ...(+${req.files.length - 40})` : '')
      : '(全部已暂存或工作区更改)';

  const ruleText = req.commitRules.rawExcerpt.trim()
    ? req.commitRules.rawExcerpt.trim()
    : '未发现项目 AGENTS.md，默认使用 Conventional Commits（格式：<type>(<scope>): <subject>）与简体中文描述。';

  return [
    '请根据以下仓库信息与 Git Diff，生成一条高质量的 Git Commit Message。',
    '要求：',
    req.commitRules.source === 'history'
      ? '1. 严格参考下方提供的历史提交记录，模仿其格式（前缀、标签/type、scope、emoji、大小写、语言、单行/多行结构与风格）生成本次提交信息。'
      : '1. 严格遵守下方提供的项目规范（格式、type、scope、语言、长度要求）。',
    req.commitRules.source === 'global'
      ? '2. 全局规则决定提交信息的格式。未指定格式细节时，首行简洁概括核心改动。'
      : req.commitRules.source === 'history'
        ? '2. 与历史提交保持一致的详略程度与排版结构；若历史提交多为单行则仅输出单行，不要照抄历史提交中的旧内容或 Antigravity-Session 标记。'
        : '2. 首行简洁准确概括核心改动；若改动较多，空一行后用 `- ` 列出 2~4 条关键变更点。',
    '3. 不要调用任何工具，不要读取额外文件，不要输出任何解释或 Markdown 代码块围栏，直接输出最终 commit message 纯文本。',
    '',
    `仓库：${path.basename(req.repoRoot)} (分支：${req.branch})`,
    ...(req.sessionTitle ? [`关联任务/会话：${req.sessionTitle}`] : []),
    `目标文件 (${req.files.length})：${filePreview}`,
    '',
    req.commitRules.source === 'history' ? '## 参考的历史提交' : '## 生效的提交规则',
    ruleText,
    '',
    '## Git Diff',
    req.diff || '(无文本 diff)',
  ].join('\n');
}

interface TranscriptRow {
  step_index?: number;
  source?: string;
  type?: string;
  content?: string;
  truncated_fields?: string[];
}

function readTranscriptContent(appDataDir: string, conversationId: string): string | null {
  const logsDir = path.join(appDataDir, 'brain', conversationId, '.system_generated', 'logs');
  const compactPath = path.join(logsDir, 'transcript.jsonl');
  const fullPath = path.join(logsDir, 'transcript_full.jsonl');

  if (!fs.existsSync(compactPath)) {
    return null;
  }

  const lines = fs
    .readFileSync(compactPath, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  let targetRow: TranscriptRow | null = null;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    try {
      const row = JSON.parse(lines[i]) as TranscriptRow;
      if (row.source === 'MODEL' && typeof row.content === 'string' && row.content.trim()) {
        targetRow = row;
        break;
      }
    } catch {
      // Ignore malformed line.
    }
  }

  if (!targetRow) return null;

  if (
    Array.isArray(targetRow.truncated_fields) &&
    targetRow.truncated_fields.includes('content') &&
    typeof targetRow.step_index === 'number' &&
    fs.existsSync(fullPath)
  ) {
    const fullLines = fs
      .readFileSync(fullPath, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    for (let i = fullLines.length - 1; i >= 0; i -= 1) {
      try {
        const fullRow = JSON.parse(fullLines[i]) as TranscriptRow;
        if (fullRow.step_index === targetRow.step_index && typeof fullRow.content === 'string') {
          return fullRow.content;
        }
      } catch {
        // Ignore malformed line.
      }
    }
  }

  return targetRow.content ?? null;
}

async function callConversationService(
  address: string,
  csrfToken: string,
  method: string,
  body: Record<string, unknown>,
  timeoutMs = 5000,
): Promise<Record<string, unknown>> {
  const res = await fetch(`http://${address}/product.v1.ConversationService/${method}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Connect-Protocol-Version': '1',
      'x-antigravity-csrf-token': csrfToken,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`ConversationService/${method} HTTP ${res.status}: ${errText}`);
  }

  return (await res.json()) as Record<string, unknown>;
}

async function generateViaAntigravityLs(
  prompt: string,
  deps: AiDraftDeps,
): Promise<AiDraftResult | null> {
  const address = (deps.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS)?.trim();
  const csrfToken = (deps.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN)?.trim();
  if (!address || !csrfToken) return null;

  const appDataDir =
    deps.appDataDir ??
    process.env.ANTIGRAVITY_APP_DATA_DIR ??
    path.join(os.homedir(), '.gemini', 'antigravity');

  const pollInterval = deps.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const maxWait = deps.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  let conversationId: string | undefined;

  try {
    const created = await callConversationService(
      address,
      csrfToken,
      'CreateConversation',
      {
        title: '[agy-git] commit draft',
        model: 'flash_lite',
        tags: ['agy-git-internal'],
        prompt: [{ text: prompt }],
      },
      8000,
    );

    conversationId = unwrapConversation(created).id;
    if (!conversationId) {
      throw new Error('CreateConversation 未返回 conversation.id');
    }

    const deadline = Date.now() + maxWait;
    let idleSince: number | undefined;

    while (Date.now() < deadline) {
      await sleep(pollInterval);
      const stateRes = await callConversationService(
        address,
        csrfToken,
        'GetConversation',
        { conversationId },
        3000,
      );
      const conv = unwrapConversation(stateRes);
      if (conv.id && conv.id !== conversationId) throw new Error('后台会话 ID 不匹配');
      const runState = conv.state?.runState;
      if (runState === 'RUN_STATE_RUNNING') {
        idleSince = undefined;
        continue;
      }
      if (runState === 'RUN_STATE_CANCELLING') throw new Error('后台生成已取消');
      if (runState !== 'RUN_STATE_IDLE') throw new Error('无法识别后台会话状态，请检查 Antigravity 版本');

      // IDLE can precede the final transcript flush. Only accept a completed turn.
      idleSince ??= Date.now();
      const cleaned = cleanModelCommitOutput(readTranscriptContent(appDataDir, conversationId) ?? '');
      if (cleaned) return { ok: true, message: cleaned, model: 'flash_lite', provider: 'antigravity-ls' };
      if (Date.now() - idleSince >= 2500) break;
    }
    throw new Error(idleSince === undefined ? '后台模型生成超时' : '后台会话未返回有效 commit 文本');
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (conversationId) {
      await callConversationService(
        address,
        csrfToken,
        'DeleteConversation',
        { conversationId },
        2500,
      ).catch(() => undefined);
    }
  }
}

async function generateViaGeminiApi(
  prompt: string,
  deps: AiDraftDeps,
): Promise<AiDraftResult | null> {
  const apiKey = (deps.geminiApiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) return null;

  const model = (deps.geminiModel ?? process.env.AGY_GIT_MODEL)?.trim() || DEFAULT_GEMINI_MODEL;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2 },
        }),
        signal: AbortSignal.timeout(25_000),
      },
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API HTTP ${res.status}: ${errText}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = (json.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? '')
      .join('');
    const cleaned = cleanModelCommitOutput(rawText);
    if (!cleaned) {
      throw new Error('Gemini API 返回内容为空');
    }

    return {
      ok: true,
      message: cleaned,
      model,
      provider: 'gemini-api',
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

// Desktop MCP servers often have no ConversationService credentials. Run a
// single print-mode turn outside the repo, with no desktop project or chat ID.
async function generateViaCli(prompt: string, deps: AiDraftDeps): Promise<AiDraftResult> {
  const cli = deps.cliPath ?? [
    path.join(os.homedir(), '.gemini', 'bin', 'agy'),
    path.join(os.homedir(), '.local', 'bin', 'agy'),
  ].find((file) => fs.existsSync(file)) ?? 'agy';
  const cwd = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'agy-git-draft-'));
  try {
    const env: NodeJS.ProcessEnv = { ...process.env, PWD: cwd };
    for (const key of Object.keys(env)) {
      if (key.startsWith('ANTIGRAVITY_')) delete env[key];
    }
    const run = promisify(execFile)(cli, [
      ...(deps.cliModel ? ['--model', deps.cliModel] : []),
      '--disable-slash-commands', '--input-format', 'stream-json',
      '--output-format', 'stream-json', '--print-timeout', '40s', '--print', '',
    ], { cwd, env, timeout: deps.maxWaitMs ?? DEFAULT_MAX_WAIT_MS, killSignal: 'SIGKILL' });
    // Keep the diff out of process arguments. An early CLI exit can close
    // stdin before the write completes; execFile reports that exit below.
    run.child.stdin?.on('error', () => {}).end(
      JSON.stringify({ event: 'user', message: { role: 'user', content: prompt } }) + '\n',
    );
    const { stdout } = await run;
    for (const line of stdout.trim().split(/\r?\n/).reverse()) {
      const { event, result } = JSON.parse(line);
      if (event !== 'result') continue;
      if (result?.status === 'SUCCESS' && typeof result.response === 'string') {
        const message = cleanModelCommitOutput(result.response);
        if (message) return { ok: true, message, model: deps.cliModel || 'agy CLI', provider: 'agy-cli' };
      }
      break;
    }
    return { ok: false, reason: 'agy CLI 未返回有效的提交信息' };
  } catch (err) {
    // CLI stderr may include request data. Never relay it to the panel.
    const missing = (err as NodeJS.ErrnoException).code === 'ENOENT';
    return { ok: false, reason: missing ? '未找到 agy CLI' : 'agy CLI 生成失败或超时，请检查登录状态' };
  } finally {
    await fs.promises.rm(cwd, { recursive: true, force: true });
  }
}

/** Generate a draft without sending any message to the active conversation. */
export async function generateAiCommitDraft(
  req: AiDraftRequest,
  deps: AiDraftDeps = {},
): Promise<AiDraftResult> {
  const prompt = buildCommitPrompt(req);

  if (deps.mode === 'session') return { ok: false, reason: '请从当前会话侧栏生成草稿' };
  if (deps.mode === 'cli') return generateViaCli(prompt, deps);
  if (deps.mode === 'openai') {
    if (!deps.openai) return { ok: false, reason: '请先配置兼容 OpenAI 的 API' };
    try {
      const message = cleanModelCommitOutput(await chatCompletion(deps.openai, prompt, deps.maxWaitMs));
      if (!message) throw new Error('API 返回的提交信息为空');
      return { ok: true, message, model: deps.openai.model, provider: 'openai' };
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : 'API 请求失败' };
    }
  }

  const lsResult = await generateViaAntigravityLs(prompt, deps);
  if (lsResult?.ok) return lsResult;

  const apiResult = await generateViaGeminiApi(prompt, deps);
  if (apiResult?.ok) return apiResult;

  // Do not retry a failed configured provider through a different CLI account.
  return apiResult ?? lsResult ?? generateViaCli(prompt, deps);
}
