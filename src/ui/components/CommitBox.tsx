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
  onFastDraft: () => void;
  onAiGenerate: () => void;
  onClear?: () => void;
  onCommit: () => void;
  canCommit: boolean;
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
  onFastDraft,
  onAiGenerate,
  onClear,
  onCommit,
  canCommit,
}: CommitBoxProps) {
  const [showRules, setShowRules] = useState(false);
  const firstLineLen = (message.split(/\r?\n/)[0] ?? '').length;
  const hasRuleFiles = Boolean(commitRules && commitRules.sourceFiles.length > 0);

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
              disabled={busy}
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
        placeholder="输入 Commit message（Cmd/Ctrl + Enter 提交），或点击下方按 AGENTS.md 生成..."
        value={message}
        disabled={busy}
        onChange={(e) => onChangeMessage(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canCommit && !busy) {
            e.preventDefault();
            onCommit();
          }
        }}
      />

      <div className="commit-footer">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={includeTrailer}
            disabled={busy}
            onChange={(e) => onToggleTrailer(e.target.checked)}
          />
          <span>附带 Session Trailer</span>
        </label>

        <div className="commit-actions">
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            title="根据 AGENTS.md 规则与会话上下文即时生成草稿"
            onClick={onFastDraft}
          >
            ⚡ 快速草稿
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ai"
            disabled={busy || aiGenerating}
            title="后台调用最快模型读取 AGENTS.md 与 Diff 静默生成并回填（不占用当前对话）"
            onClick={onAiGenerate}
          >
            {aiGenerating ? '🤖 后台生成中...' : '🤖 AI 生成'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={busy || !canCommit}
            title={`已选 ${selectedCount} 个文件，已暂存 ${stagedCount} 个文件`}
            onClick={onCommit}
          >
            ✓ {commitModeLabel}
          </button>
        </div>
      </div>
    </section>
  );
}
