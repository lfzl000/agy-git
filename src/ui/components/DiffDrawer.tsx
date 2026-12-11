import React from 'react';
import { DiffBody } from './DiffBody';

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
        <DiffBody diffText={diffText} loading={loading} />
      </div>
    </div>
  );
}
