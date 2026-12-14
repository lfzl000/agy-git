/**
 * Batch discard confirmation.
 *
 * A panel-native dialog rather than `window.confirm`: the panel runs inside the
 * host's iframe, where a sandboxed document may refuse to open a native modal
 * (`allow-modals` is not guaranteed). The failure mode is silent — `confirm()`
 * returns `false` and the button looks broken — so a destructive bulk action
 * cannot rely on it.
 *
 * The dialog lists what it is about to lose. "Discard all changes" is the one
 * action in the panel that can destroy an afternoon of work in one click, and a
 * count alone does not tell the user whether their file is in the set.
 */
import { Modal } from './Controls';
import React from 'react';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

export interface DiscardDialogProps {
  paths: string[];
  /** Only the worktree side is discarded; the staged snapshot survives. */
  keepStaged: boolean;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function DiscardDialog({ paths, keepStaged, busy, onConfirm, onClose }: DiscardDialogProps) {
  const { t } = useI18n();
  return (
    <Modal label={t.discardDialog.title} busy={busy} onClose={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"

        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="discard" className="icon--inline" />
            {t.discardDialog.title}
          </span>
          <button type="button" className="btn btn-xs" disabled={busy} onClick={onClose}>
            {t.common.close}
          </button>
        </div>

        <div className="overlay__body">
          <p className="overlay__lede">
            {t.discardDialog.ledeBefore}
            <strong>{paths.length}</strong>
            {t.discardDialog.ledeAfter(paths.length, keepStaged)}
          </p>

          <div className="overlay__danger">
            <span className="overlay__danger-title">{t.discardDialog.dangerTitle}</span>
            <ul className="overlay__file-list">
              {paths.map((path) => (
                <li key={path}>{path}</li>
              ))}
            </ul>
          </div>

          <p className="overlay__note">{t.discardDialog.note}</p>
        </div>

        <div className="overlay__footer">
          <button type="button" className="btn btn-sm" disabled={busy} onClick={onClose}>
            {t.common.cancel}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger-solid"
            disabled={busy || paths.length === 0}
            onClick={onConfirm}
          >
            {busy ? t.discardDialog.confirming : t.discardDialog.confirm(paths.length)}
          </button>
        </div>
      </div>
    </Modal>
  );
}
