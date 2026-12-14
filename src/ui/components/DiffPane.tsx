/**
 * The diff pane that sits beside (wide) or below (stacked) the change list.
 *
 * It is the same presentation the drawer shows, without the overlay chrome:
 * a header naming the file plus the shared `DiffBody`. Kept deliberately
 * ignorant of where the text came from — `App` owns fetching and the staged /
 * worktree toggle, so this stays a pure view.
 */
import React from 'react';
import { useI18n } from '../i18n';
import { DiffBody } from './DiffBody';

export interface DiffPaneProps {
  title: string | null;
  diffText: string;
  loading: boolean;
  stagedMode?: boolean;
  canToggleStaged: boolean;
  onToggleStaged?: (staged: boolean) => void;
  onOpenFile?: () => void;
  /** Shown when nothing is selected yet, so the pane is never blank. */
  emptyHint: string;
}

export function DiffPane({
  title,
  diffText,
  loading,
  stagedMode,
  canToggleStaged,
  onToggleStaged,
  onOpenFile,
  emptyHint,
}: DiffPaneProps) {
  const { t } = useI18n();
  return (
    <section className="diff-pane" aria-label={t.diff.paneLabel}>
      <div className="diff-pane__header">
        {/* With no file open the header names the pane, not the hint: the
            placeholder below already carries the hint, and printing it twice
            in the same 40px reads as a rendering fault. */}
        <span className="diff-title" title={title ?? undefined}>
          {title ?? t.diff.paneLabel}
        </span>
        <div className="row-actions">
          {title && canToggleStaged && onToggleStaged && (
            <button
              type="button"
              className="btn btn-xs"
              onClick={() => onToggleStaged(!stagedMode)}
            >
              {stagedMode ? t.diff.worktreeSide : t.diff.stagedSide}
            </button>
          )}
          {title && onOpenFile && (
            <button type="button" className="btn btn-xs" onClick={onOpenFile}>
              {t.diff.openFile}
            </button>
          )}
        </div>
      </div>
      {title ? (
        <DiffBody diffText={diffText} loading={loading} />
      ) : (
        <div className="diff-placeholder">{emptyHint}</div>
      )}
    </section>
  );
}
