import React, { useState } from 'react';
import { generationLabels, type GenerationInput } from '../generation';
import { GENERATION_MODES, COMMIT_RULE_SOURCES, DEFAULT_COMMIT_RULES_TEXT, getCommitRuleSource } from '../../shared/types';
import type { CommitRuleInfo, CommitRuleSource, GenerationMode, UserPrefs } from '../../shared/types';

const sourceLabels: Record<CommitRuleSource, string> = {
  global: '全局规则',
  project: '项目规则',
  default: '默认规则',
};

interface SettingsPageProps {
  prefs: UserPrefs;
  commitRules: CommitRuleInfo | null;
  busy: boolean;
  onSaveError: (message: string) => void;
  onSaveSettings: (source: CommitRuleSource, rules?: string, generation?: GenerationInput) => Promise<void>;
  onTestApi: (input: GenerationInput) => Promise<void>;
}

export function SettingsPage({ prefs, commitRules, busy, onSaveSettings, onTestApi, onSaveError }: SettingsPageProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [draftSource, setDraftSource] = useState<CommitRuleSource | null>(null);
  const [saving, setSaving] = useState(false);
  const [edits, setEdits] = useState<GenerationInput>({});
  const [testing, setTesting] = useState(false);
  const savedMode = prefs.generationMode ?? 'auto';
  const mode = edits.generationMode ?? savedMode;
  const cliModel = edits.cliModel ?? prefs.cliModel ?? '';
  const openaiBaseUrl = edits.openaiBaseUrl ?? prefs.openaiBaseUrl ?? '';
  const openaiModel = edits.openaiModel ?? prefs.openaiModel ?? '';
  const sameUrl = openaiBaseUrl.trim() === prefs.openaiBaseUrl;
  const hasKey = sameUrl && prefs.hasOpenaiKey;
  const api = { openaiBaseUrl: openaiBaseUrl.trim(), openaiModel: openaiModel.trim(), openaiApiKey: edits.openaiApiKey };
  const incomplete = mode === 'openai' && (!api.openaiBaseUrl || !api.openaiModel);
  const generationChanged = mode !== savedMode ||
    (mode === 'cli' && cliModel.trim() !== (prefs.cliModel ?? '')) ||
    (mode === 'openai' && (!sameUrl || api.openaiModel !== prefs.openaiModel || api.openaiApiKey !== undefined));
  const savedSource = getCommitRuleSource(prefs);
  const source = draftSource ?? savedSource;
  const customCommitRules = prefs.customCommitRules ?? '';
  const value = draft ?? customCommitRules;
  const rulesChanged = value.trim() !== customCommitRules;
  const changed = source !== savedSource || rulesChanged || generationChanged;
  const needsGlobalRules = source === 'global' && !value.trim();
  const projectPreview = !commitRules
    ? '打开 Git 仓库后可查看项目规则。'
    : commitRules.previewExcerpt ||
      (commitRules.sourceFiles.length > 0
        ? '当前仓库暂无可预览的提交规范。'
        : `当前仓库未配置提交规则，使用默认规则。\n${DEFAULT_COMMIT_RULES_TEXT}`);

  const reset = () => {
    setDraft(null);
    setDraftSource(null);
    setEdits({});
  };

  const testApi = async () => {
    setTesting(true);
    try {
      await onTestApi(api);
    } catch (err) {
      onSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setTesting(false);
    }
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!changed || needsGlobalRules || incomplete || testing || saving || busy) return;
    setSaving(true);
    try {
      const generation = {
        generationMode: mode,
        ...(mode === 'openai' ? api : {}),
        ...(mode === 'cli' ? { cliModel: cliModel.trim() } : {}),
      };
      await onSaveSettings(source, rulesChanged ? value.trim() : undefined, generationChanged ? generation : undefined);
      reset();
    } catch (err) {
      onSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="settings-page" aria-label="设置">
      <form className="settings-section" onSubmit={(event) => void save(event)}>
        <fieldset className="generation-settings" disabled={saving || testing}>
          <legend className="settings-label">提交信息生成方式</legend>
          <select
            className="history-select"
            aria-label="提交信息生成方式"
            value={mode}
            onChange={(e) => setEdits({ ...edits, generationMode: e.target.value as GenerationMode })}
          >
            {GENERATION_MODES.map((id) => <option key={id} value={id}>{generationLabels[id]}</option>)}
          </select>
          {mode === 'auto' && (
            <p className="overlay__note">优先使用后台临时会话或已配置的 Gemini API，均未配置时调用 agy CLI。</p>
          )}
          {mode === 'session' && (
            <p className="overlay__note">在当前会话中发送生成请求，等待草稿回填。请从会话侧栏使用。</p>
          )}
          {mode === 'cli' && (
            <>
              <label className="settings-label" htmlFor="cli-model">模型名称（可选）</label>
              <input id="cli-model" className="text-input" value={cliModel} placeholder="使用 CLI 默认模型"
                onChange={(e) => setEdits({ ...edits, cliModel: e.target.value })} />
              <p className="overlay__note">后台运行已登录的 agy CLI。可在终端运行 agy models 查看模型名称。</p>
            </>
          )}
          {mode === 'openai' && (
            <>
              <p className="overlay__note">生成时会向该服务发送提交规则和所选改动。支持 Chat Completions 接口。</p>
              <label className="settings-label" htmlFor="api-url">API 地址</label>
              <input id="api-url" type="url" className="text-input" required placeholder="https://api.openai.com/v1"
                value={openaiBaseUrl} spellCheck={false}
                onChange={(e) => setEdits({ ...edits, openaiBaseUrl: e.target.value, openaiApiKey: undefined })} />
              <label className="settings-label" htmlFor="api-model">模型名称</label>
              <input id="api-model" className="text-input" required value={openaiModel} placeholder="填写服务提供的模型 ID"
                onChange={(e) => setEdits({ ...edits, openaiModel: e.target.value })} />
              <label className="settings-label" htmlFor="api-key">API 密钥（可选）</label>
              <div className="settings-key">
                <input id="api-key" type="password" className="text-input" autoComplete="off"
                  placeholder={hasKey ? (edits.openaiApiKey === '' ? '保存后删除密钥' : '已保存，留空保留') : '免密服务可留空'}
                  value={edits.openaiApiKey ?? ''}
                  onChange={(e) => setEdits({ ...edits, openaiApiKey: e.target.value || undefined })} />
                {hasKey && (
                  <button type="button" className="btn btn-xs" onClick={() =>
                    setEdits({ ...edits, openaiApiKey: edits.openaiApiKey === '' ? undefined : '' })}>
                    {edits.openaiApiKey === '' ? '保留密钥' : '清除密钥'}
                  </button>
                )}
              </div>
              <p className="overlay__note">密钥以明文保存在本机插件配置中。更换地址后需重新填写。本机服务可用 http://localhost:11434/v1。</p>
              <button type="button" className="btn btn-sm" disabled={busy || incomplete}
                title="仅发送测试消息，不包含仓库内容" onClick={() => void testApi()}>
                {testing ? '正在测试…' : '测试连接'}
              </button>
            </>
          )}
        </fieldset>
        <fieldset className="settings-rule-sources" disabled={saving}>
          <legend className="settings-label">提交规则来源</legend>
          {COMMIT_RULE_SOURCES.map((option) => (
            <label className="settings-rule-source" key={option}>
              <input
                type="radio"
                name={'commit-rule-source'}
                value={option}
                checked={source === option}
                onChange={() => {
                  setDraftSource(option);
                }}
              />
              {sourceLabels[option]}
            </label>
          ))}
        </fieldset>
        {source === 'global' ? (
          <>
            <label className="settings-label" htmlFor="custom-commit-rules">
              自定义提交规则
            </label>
            <textarea
              id="custom-commit-rules"
              className="commit-textarea"
              rows={7}
              value={value}
              disabled={saving}
              aria-describedby="custom-commit-rules-description"
              placeholder={'格式：<type>(<scope>): <subject>\n提交信息用简体中文，首行不超过 50 字。'}
              onChange={(event) => setDraft(event.target.value)}
            />
            <p id="custom-commit-rules-description" className="overlay__note">
              {needsGlobalRules ? '填写全局规则后即可保存。' : '全局规则适用于所有仓库。'}
            </p>
          </>
        ) : (
          <div className="rule-preview" role="region" aria-label={`${sourceLabels[source]}预览`} tabIndex={0}>
            {source === 'default' ? DEFAULT_COMMIT_RULES_TEXT : projectPreview}
          </div>
        )}
        <div className="settings-actions">
          {changed && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={saving || testing}
              onClick={reset}
            >
              撤销未保存修改
            </button>
          )}
          <button
            type="submit"
            className="btn btn-sm btn-primary"
            disabled={!changed || needsGlobalRules || incomplete || testing || saving || busy}
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </form>
    </section>
  );
}
