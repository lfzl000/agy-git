import type { CommitDraft, GenerationMode, GenerationSettings, PanelData, UiLocale } from '../shared/types';
import { getMessages } from './i18n';

export const generationLabels: Record<GenerationMode, string> = getMessages('zh').generation.labels;

export function getGenerationLabels(locale: UiLocale = 'zh'): Record<GenerationMode, string> {
  return getMessages(locale).generation.labels;
}

export type GenerationInput = GenerationSettings & { openaiApiKey?: string };

interface DraftScope {
  repoPath: string;
  files: string[];
  stagedOnly: boolean;
  sessionId?: string;
  requestId: string;
}

export interface DraftResponse {
  ok?: boolean;
  draft?: CommitDraft;
  reason?: string;
}

export async function requestSessionDraft(
  { requestId, ...scope }: DraftScope,
  send: (text: string) => Promise<{ isError?: boolean }>,
  read: () => Promise<Pick<PanelData, 'draft' | 'repo'> | undefined>,
  cancelled: () => boolean,
  locale: UiLocale = 'zh',
): Promise<DraftResponse> {
  const t = getMessages(locale).generation;
  const result = await send([
    `请为以下范围生成符合当前提交规则的 commit message 草稿：${JSON.stringify(scope)}。`,
    '优先通过 define_subagent（Name: "agy-git-commit-drafter", EnableMCPTools: true, EnableWriteTools: false）和 invoke_subagent（Model: "flash_lite"）执行。若不支持子代理则直接执行。',
    '用上述 JSON 参数调用 agy-git 的 git_commit_context 获取规则和 diff。',
    `原样保留参数，添加 message 和 requestId="${requestId}"，调用 set_commit_draft 回填草稿。不要执行 git_commit。`,
  ].join('\n'));
  if (result.isError) throw new Error(t.sendFailed);
  const deadline = Date.now() + 90_000;
  while (!cancelled() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (cancelled()) break;
    const panel = await read().catch(() => undefined);
    if (panel?.repo?.repoRoot === scope.repoPath && panel.draft?.requestId === requestId) {
      return { ok: true, draft: panel.draft };
    }
  }
  throw new Error(t.sessionTimeout);
}
