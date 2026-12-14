import { MoreActions } from './Controls';
import React from 'react';
import { generationLabels } from '../generation';
import type { CommitRuleInfo, GenerationMode } from '../../shared/types';
import { Icon, IconLabel } from './Icon';

export interface CommitBoxProps {
  stagedOnly: boolean;
  staleDraft: boolean;
  onChangeScope: (mode: 'selected' | 'staged') => void;
  onCancelGeneration: () => void;
  message: string;
  onChangeMessage: (val: string) => void;
  selectedCount: number;
  stagedCount: number;
  generationMode: GenerationMode;
  commitModeLabel: string;
  commitRules: CommitRuleInfo | null;
  includeTrailer: boolean;
  onToggleTrailer: (checked: boolean) => void;
  busy: boolean;
  aiGenerating: boolean;
  autoCommitting?: boolean;
  onFastDraft: () => void;
  onAiGenerate: () => void;
  onClear?: () => void;
  onCommit: () => void;
  /** `true` folds the changes into the previous commit instead of adding one. */
  onAmendCommit?: () => void;
  canCommit: boolean;
  /** Amend needs a HEAD to rewrite; an unborn branch has nothing to amend. */
  canAmend: boolean;
}

/**
 * The commit footer: a message field and the actions that commit changes.
 *
 * The shape follows an IDE's commit box — message on top, one row of controls
 * underneath — rather than a stack of full-width buttons: the field is what a
 * user reads and types in, and every pixel the chrome takes is a row of the
 * file list that disappears above it.
 */
export function CommitBox({
  stagedOnly,
  staleDraft,
  onChangeScope,
  onCancelGeneration,
  message,
  onChangeMessage,
  selectedCount,
  stagedCount,
  generationMode,
  commitModeLabel,
  commitRules,
  includeTrailer,
  onToggleTrailer,
  busy,
  aiGenerating,
  autoCommitting = false,
  onFastDraft,
  onAiGenerate,
  onClear,
  onCommit,
  onAmendCommit,
  canCommit,
  canAmend,
}: CommitBoxProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const count = stagedOnly ? stagedCount : selectedCount;
  const firstLineLen = (message.split(/\r?\n/)[0] ?? '').length;
  const trailerForbidden = commitRules?.source === 'global' && !commitRules.allowSessionTrailer;
  const isMessageEmpty = !message.trim();

  // The label states what a click will actually do, in that order of priority:
  // generating and committing is not the same action as committing text that is
  // already there, and neither is possible with nothing to commit.
  const generator = generationLabels[generationMode];
  const primaryLabel = aiGenerating
    ? autoCommitting
      ? '生成并提交中…'
      : '生成草稿中…'
    : !canCommit
      ? staleDraft
        ? '请确认草稿范围'
        : count
          ? '请先解决冲突'
          : '暂无可提交文件'
      : isMessageEmpty
        ? `生成并提交 (${count})`
        : commitModeLabel;

  const primaryTitle = staleDraft
    ? '请重新生成或编辑草稿以确认当前范围'
    : !canCommit
      ? '请先选择文件并解决冲突'
      : commitModeLabel + (isMessageEmpty ? `，使用「${generator}」生成提交信息后自动提交` : '（⌘/Ctrl + Enter 提交）');

  return (
    <section className="commit-card">
      <div className="commit-header">
        <button
          type="button"
          className="btn btn-xs btn-ghost"
          aria-expanded={!collapsed}
          aria-label={collapsed ? '展开提交框' : '折叠提交框'}
          onClick={() => setCollapsed(!collapsed)}
        >
          <Icon name={collapsed ? 'chevron-right' : 'chevron-down'} />
          提交
        </button>
        <select
          className="history-select"
          aria-label="提交和草稿范围"
          disabled={busy || aiGenerating}
          value={stagedOnly ? 'staged' : 'selected'}
          onChange={(e) => onChangeScope(e.target.value === 'staged' ? 'staged' : 'selected')}
        >
          <option value="selected">所选文件 ({selectedCount})</option>
          <option value="staged">已暂存 ({stagedCount})</option>
        </select>
        {aiGenerating && (
          <button className="btn btn-xs" type="button" onClick={onCancelGeneration}>
            取消生成
          </button>
        )}
        {!collapsed && !aiGenerating && (
          <div className="commit-header__meta">
            {message.length > 0 && onClear && (
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                disabled={busy || aiGenerating}
                title="清空提交信息与草稿"
                onClick={onClear}
              >
                清空
              </button>
            )}
            <span
              className={`char-count ${firstLineLen > 72 ? 'warn' : ''}`}
              title="首行字符数（建议不超过 72）"
            >
              {firstLineLen}/72
            </span>
          </div>
        )}
      </div>
      {!collapsed && (
        <>
          <textarea
            className="commit-textarea"
            placeholder="提交信息（⌘Enter 提交，留空自动生成）"
            value={message}
            disabled={busy || aiGenerating}
            onChange={(e) => onChangeMessage(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canCommit && !busy && !aiGenerating) {
                e.preventDefault();
                onCommit();
              }
            }}
          />

          <div className="commit-actions">
            <label className="checkbox-label" title={trailerForbidden ? '全局规则禁用了溯源标记' : undefined}>
              <input
                type="checkbox"
                checked={includeTrailer && !trailerForbidden}
                disabled={busy || aiGenerating || trailerForbidden}
                onChange={(e) => onToggleTrailer(e.target.checked)}
              />
              <span>溯源标记</span>
            </label>

            {onAmendCommit && (
              <MoreActions label="更多提交操作" disabled={busy || aiGenerating}>
                <button
                  type="button"
                  className="btn btn-xs btn-ghost"
                  disabled={busy || aiGenerating || !canCommit || !canAmend || isMessageEmpty}
                  title={
                    !canAmend
                      ? '当前分支还没有任何提交，无法修正'
                      : isMessageEmpty
                        ? '修正上一次提交需要填写新的提交信息（会替换原信息）'
                        : '把提交框的内容并入上一次提交（git commit --amend）'
                  }
                  onClick={onAmendCommit}
                >
                  <IconLabel name="check">修正上次提交</IconLabel>
                </button>
              </MoreActions>
            )}

            <div className="commit-actions__spacer" />

            <div className="commit-actions__generate">
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                disabled={busy || aiGenerating || !count}
                title="根据当前提交规则与会话上下文即时生成本地草稿"
                onClick={onFastDraft}
              >
                <IconLabel name="zap">快速草稿</IconLabel>
              </button>
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                disabled={busy || aiGenerating || !count}
                title={`使用「${generator}」生成并回填草稿，不自动提交`}
                onClick={onAiGenerate}
              >
                <IconLabel name="sparkle">AI 生成</IconLabel>
              </button>
            </div>

            <button
              type="button"
              className="btn btn-commit-primary"
              disabled={busy || aiGenerating || !canCommit}
              title={primaryTitle}
              onClick={onCommit}
            >
              <Icon name="check" className="icon--button" />
              <span>{primaryLabel}</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
}
