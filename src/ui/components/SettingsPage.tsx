import React, { useState } from 'react';
import { COMMIT_RULE_SOURCES, DEFAULT_COMMIT_RULES_TEXT, getCommitRuleSource } from '../../shared/types';
import type { CommitRuleInfo, CommitRuleSource, UserPrefs } from '../../shared/types';

const sourceLabels: Record<CommitRuleSource, string> = {
  global: '全局规则',
  project: '项目规则',
  default: '默认规则',
};

interface SettingsPageProps {
  prefs: UserPrefs;
  commitRules: CommitRuleInfo | null;
  busy: boolean;
  onSaveCommitRules: (source: CommitRuleSource, rules?: string) => Promise<void>;
}

export function SettingsPage({ prefs, commitRules, busy, onSaveCommitRules }: SettingsPageProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [draftSource, setDraftSource] = useState<CommitRuleSource | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savedSource = getCommitRuleSource(prefs);
  const source = draftSource ?? savedSource;
  const customCommitRules = prefs.customCommitRules ?? '';
  const value = draft ?? customCommitRules;
  const rulesChanged = value.trim() !== customCommitRules;
  const changed = source !== savedSource || rulesChanged;
  const needsGlobalRules = source === 'global' && !value.trim();
  const projectPreview = !commitRules
    ? '打开 Git 仓库后可查看项目规则。'
    : commitRules.previewExcerpt ||
      (commitRules.sourceFiles.length > 0
        ? '当前仓库暂无可预览的提交规范。'
        : `当前仓库未配置提交规则，使用默认规则。\n${DEFAULT_COMMIT_RULES_TEXT}`);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!changed || needsGlobalRules || saving || busy) return;
    setSaving(true);
    setError('');
    try {
      await onSaveCommitRules(source, rulesChanged ? value.trim() : undefined);
      setDraft(null);
      setDraftSource(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="settings-page" aria-label="设置">
      <form className="settings-section" onSubmit={(event) => void save(event)}>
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
                  setError('');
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
        {error && (
          <div className="overlay__error" role="alert">
            {error}
          </div>
        )}
        <div className="settings-actions">
          {changed && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={saving}
              onClick={() => {
                setDraft(null);
                setDraftSource(null);
                setError('');
              }}
            >
              撤销未保存修改
            </button>
          )}
          <button
            type="submit"
            className="btn btn-sm btn-primary"
            disabled={!changed || needsGlobalRules || saving || busy}
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </form>
    </section>
  );
}
