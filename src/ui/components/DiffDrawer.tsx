import { Modal } from './Controls';
import React from 'react';
import { useI18n } from '../i18n';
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
  const { t } = useI18n();
  return (
    <Modal drawer label={title} onClose={onClose}>
      <div className="diff-panel" onClick={(e) => e.stopPropagation()}>
        <div className="diff-header">
          <span className="diff-title" title={title}>
            {title}
          </span>
          <div className="row-actions">
            {canToggleStaged && onToggleStaged && (
              <button type="button" className="btn btn-xs" onClick={() => onToggleStaged(!stagedMode)}>
                {stagedMode ? t.diff.switchToWorktree : t.diff.switchToStaged}
              </button>
            )}
            {onOpenFile && (
              <button type="button" className="btn btn-xs" onClick={onOpenFile}>
                {t.diff.openFile}
              </button>
            )}
            <button type="button" className="btn btn-xs" onClick={onClose}>
              {t.common.close}
            </button>
          </div>
        </div>
        <DiffBody diffText={diffText} loading={loading} />
      </div>
    </Modal>
  );
}
