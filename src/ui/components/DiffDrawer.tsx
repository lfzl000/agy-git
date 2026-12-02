import React from 'react';

export interface DiffDrawerProps {
  title: string;
  diffText: string;
  loading: boolean;
  canToggleStaged?: boolean;
  stagedMode?: boolean;
  onToggleStaged?: (staged: boolean) => void;
  onOpenFile?: () => void;
  onClose: () => void;
}

function lineClass(line: string): string {
  if (
    line.startsWith('+++') ||
    line.startsWith('---') ||
    line.startsWith('diff ') ||
    line.startsWith('index ') ||
    line.startsWith('new file') ||
    line.startsWith('deleted file')
  ) {
    return 'diff-line meta';
  }
  if (line.startsWith('@@')) return 'diff-line hunk';
  if (line.startsWith('+')) return 'diff-line add';
  if (line.startsWith('-')) return 'diff-line del';
  return 'diff-line';
}

export function DiffDrawer({
  title,
  diffText,
  loading,
  canToggleStaged,
  stagedMode,
  onToggleStaged,
  onOpenFile,
  onClose,
}: DiffDrawerProps) {
  const lines = diffText.split(/\r?\n/);

  return (
    <div className="diff-overlay" onClick={onClose}>
      <div className="diff-panel" onClick={(e) => e.stopPropagation()}>
        <div className="diff-header">
          <span className="diff-title" title={title}>
            {title}
          </span>
          <div className="row-actions">
            {canToggleStaged && onToggleStaged && (
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => onToggleStaged(!stagedMode)}
              >
                {stagedMode ? '切到工作区 Diff' : '切到暂存区 Diff'}
              </button>
            )}
            {onOpenFile && (
              <button type="button" className="btn btn-xs" onClick={onOpenFile}>
                打开文件
              </button>
            )}
            <button type="button" className="btn btn-xs" onClick={onClose}>
              关闭
            </button>
          </div>
        </div>
        <pre className="diff-content">
          {loading ? (
            <div style={{ padding: '16px 12px', color: 'var(--text-secondary)' }}>正在加载 Diff…</div>
          ) : (
            lines.map((line, i) => (
              <div key={i} className={lineClass(line)}>
                {line || ' '}
              </div>
            ))
          )}
        </pre>
      </div>
    </div>
  );
}
