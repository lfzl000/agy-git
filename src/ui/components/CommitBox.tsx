import React, { useState } from 'react';
import type { CommitRuleInfo } from '../../shared/types';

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
  const [showRules, setShowRules] = useState(false);
  const firstLineLen = (message.split(/\r?\n/)[0] ?? '').length;
  const hasRuleFiles = Boolean(commitRules && commitRules.sourceFiles.length > 0);
  const isMessageEmpty = !message.trim();

  const primaryButtonText =
    aiGenerating && autoCommitting
      ? '🤖 AI 生成并提交中...'
      : aiGenerating
        ? '🤖 AI 生成草稿中...'
        : !canCommit
          ? '✓ 暂无可提交文件'
          : isMessageEmpty
            ? `✨ AI 生成并${commitModeLabel}`
            : `✓ ${commitModeLabel}`;

  const primaryButtonTitle = !canCommit
    ? '请先勾选文件或暂存更改'
    : isMessageEmpty
      ? `已选 ${selectedCount} 个文件，已暂存 ${stagedCount} 个文件；Commit 为空时将自动触发 AI 生成并提交`
      : `已选 ${selectedCount} 个文件，已暂存 ${stagedCount} 个文件（Cmd/Ctrl + Enter 提交）`;

  return (
    <section className="commit-card">
      <div className="commit-header">
        <button
          type="button"
          className={`rule-pill ${hasRuleFiles ? '' : 'muted'}`}
          onClick={() => setShowRules((v) => !v)}
          title="点击展开查看读取到的 AGENTS.md 提交规范"
        >
          {hasRuleFiles
            ? `📜 ${commitRules!.sourceFiles[0]}${commitRules!.sourceFiles.length > 1 ? ` +${commitRules!.sourceFiles.length - 1}` : ''}`
            : '📜 默认 Conventional'}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {message.length > 0 && onClear && (
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              disabled={busy || aiGenerating}
              title="清空 Commit 输入框与草稿"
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

      {showRules && commitRules && (
        <div className="rule-preview">
          {commitRules.hints.join(' · ')}
          {'\n\n'}
          {commitRules.rawExcerpt || '当前仓库未发现 AGENTS.md，默认使用 Conventional Commits 规范。'}
        </div>
      )}

      <textarea
        className="commit-textarea"
        placeholder="输入 Commit message（留空直接点击提交将自动 AI 生成并提交；Cmd/Ctrl + Enter）"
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

      <button
        type="button"
        className="btn btn-commit-primary"
        disabled={busy || aiGenerating || !canCommit}
        title={primaryButtonTitle}
        onClick={onCommit}
      >
        {primaryButtonText}
      </button>

      <div className="commit-secondary-bar">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={includeTrailer}
            disabled={busy || aiGenerating}
            onChange={(e) => onToggleTrailer(e.target.checked)}
          />
          <span>附带 Session Trailer</span>
        </label>

        {onAmendCommit && (
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy || aiGenerating || !canCommit || !canAmend || isMessageEmpty}
            title={
              !canAmend
                ? '当前分支还没有任何提交，无法 Amend'
                : isMessageEmpty
                  ? 'Amend 需要填写新的提交信息（会替换上一次提交的信息）'
                  : '把当前提交框的内容并入上一次提交（git commit --amend）'
            }
            onClick={onAmendCommit}
          >
            Amend 上次提交
          </button>
        )}

        <div className="commit-secondary-actions">
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            disabled={busy || aiGenerating}
            title="根据项目规范与会话上下文即时生成本地草稿"
            onClick={onFastDraft}
          >
            ⚡ 快速草稿
          </button>
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            disabled={busy || aiGenerating}
            title="发送到当前会话并由最快模型 (flash_lite) 生成草稿并回填（不自动提交）"
            onClick={onAiGenerate}
          >
            🤖 仅生成草稿
          </button>
        </div>
      </div>
    </section>
  );
}
