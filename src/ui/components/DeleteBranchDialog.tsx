/**
 * Local branch deletion confirmation.
 *
 * Uses safe deletion (`git branch -d`) first. Only when Git rejects the delete
 * because the branch has unmerged commits does the dialog escalate to an
 * explicit force-delete confirmation (`git branch -D`).
 */
import React from 'react';
import type { BranchInfo } from '../../shared/types';
import { useI18n } from '../i18n';
import { Modal } from './Controls';
import { Icon } from './Icon';

export interface DeleteBranchDialogProps {
  branch: BranchInfo;
  busy: boolean;
  error: string | null;
  requiresForce: boolean;
  onConfirm: (force: boolean) => void;
  onClose: () => void;
}

export function DeleteBranchDialog({
  branch,
  busy,
  error,
  requiresForce,
  onConfirm,
  onClose,
}: DeleteBranchDialogProps) {
  const { t } = useI18n();
  const hasDetails = Boolean(branch.lastCommitSubject || branch.upstream);

  return (
    <Modal label={t.deleteBranchDialog.title} busy={busy} onClose={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="trash" className="icon--inline" />
            {t.deleteBranchDialog.title}
          </span>
          <button type="button" className="btn btn-xs" disabled={busy} onClick={onClose}>
            {t.common.close}
          </button>
        </div>

        <div className="overlay__body">
          <p className="overlay__lede">
            {t.deleteBranchDialog.ledeBefore}
            <strong>{branch.name}</strong>
            {t.deleteBranchDialog.ledeAfter}
          </p>

          {hasDetails && (
            <div className="confirm-card">
              {branch.lastCommitSubject && (
                <div className="confirm-card__subject">{branch.lastCommitSubject}</div>
              )}
              {branch.upstream && (
                <div className="confirm-card__meta">
                  <span>{t.deleteBranchDialog.upstream(branch.upstream)}</span>
                </div>
              )}
            </div>
          )}

          {requiresForce ? (
            <div className="overlay__danger" role="alert">
              <div className="overlay__danger-title">{t.deleteBranchDialog.unmergedTitle}</div>
              <div className="overlay__hint">{t.deleteBranchDialog.unmergedNote}</div>
            </div>
          ) : (
            <p className="overlay__note">{t.deleteBranchDialog.note}</p>
          )}

          {error && !requiresForce && <div className="overlay__error">{error}</div>}
        </div>

        <div className="overlay__footer">
          <button type="button" className="btn btn-sm" disabled={busy} onClick={onClose}>
            {t.common.cancel}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger-solid"
            disabled={busy}
            onClick={() => onConfirm(requiresForce)}
          >
            {busy
              ? t.deleteBranchDialog.confirming
              : requiresForce
                ? t.deleteBranchDialog.confirmForce
                : t.deleteBranchDialog.confirm}
          </button>
        </div>
      </div>
    </Modal>
  );
}
