import React from 'react';
import type { CommitRuleInfo } from '../../shared/types';
import { Icon, IconLabel } from './Icon';

export interface CommitBoxProps {
  message: string;
  onChangeMessage: (val: string) => void;
  selectedCount: number;
  stagedCount: number;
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
  message,
  onChangeMessage,
  selectedCount,
  stagedCount,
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
  const firstLineLen = (message.split(/\r?\n/)[0] ?? '').length;
  const trailerForbidden = commitRules?.source === 'global' && !commitRules.allowSessionTrailer;
  const isMessageEmpty = !message.trim();

  // The label states what a click will actually do, in that order of priority:
  // generating and committing is not the same action as committing text that is
  // already there, and neither is possible with nothing to commit.
  const primaryLabel = aiGenerating
    ? autoCommitting
      ? '生成并提交中…'
      : '生成草稿中…'
    : !canCommit
      ? '暂无可提交文件'
      : isMessageEmpty
        ? 'AI 生成并提交'
        : commitModeLabel;

  const primaryTitle = !canCommit
    ? '请先勾选文件或暂存更改'
    : isMessageEmpty
      ? `已选 ${selectedCount} 个文件，已暂存 ${stagedCount} 个文件；提交信息为空时会先生成再提交`
      : `已选 ${selectedCount} 个文件，已暂存 ${stagedCount} 个文件（⌘/Ctrl + Enter 提交）`;

  return (
    <section className="commit-card">
      <div className="commit-header">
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
          <span className={`char-count ${firstLineLen > 72 ? 'warn' : ''}`}>
            首行 {firstLineLen} 字
          </span>
        </div>
      </div>

      <textarea
        className="commit-textarea"
        placeholder="提交信息（留空时点提交会自动生成）"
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
        )}

        <div className="commit-actions__spacer" />

        <div className="commit-actions__generate">
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            disabled={busy || aiGenerating}
            title="根据当前提交规则与会话上下文即时生成本地草稿"
            onClick={onFastDraft}
          >
            <IconLabel name="sparkle">快速草稿</IconLabel>
          </button>
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy || aiGenerating}
            title="发送到当前会话并由最快模型 (flash_lite) 生成草稿并回填（不自动提交）"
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
          <Icon
            name={!canCommit ? 'check' : isMessageEmpty || aiGenerating ? 'sparkle' : 'check'}
            className="icon--button"
          />
          <span>{primaryLabel}</span>
        </button>
      </div>
    </section>
  );
}
