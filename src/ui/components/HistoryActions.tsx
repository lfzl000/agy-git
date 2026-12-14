/**
 * Confirmation dialogs for the three history actions.
 *
 * All of them are destructive in a way the panel cannot undo from inside: a
 * revert adds a commit (fine, but it is a commit on the user's branch), a reset
 * moves the branch pointer, and a hard reset deletes uncommitted work. The
 * panel therefore never fires these on a row click — each one opens a dialog
 * that states what will happen and, for a hard reset, lists the exact files
 * that will be lost.
 */
import { Modal } from './Controls';
import React, { useState } from 'react';
import type { CommitLogEntry, ResetMode } from '../../shared/types';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

export interface RevertDialogProps {
  entry: CommitLogEntry;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function RevertDialog({ entry, busy, error, onConfirm, onClose }: RevertDialogProps) {
  const { t } = useI18n();
  return (
    <Modal label={t.revertDialog.title} busy={busy} onClose={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"

        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="revert" className="icon--inline" />
            {t.revertDialog.title}
          </span>
          <button type="button" className="btn btn-xs" disabled={busy} onClick={onClose}>
            {t.common.close}
          </button>
        </div>
        <div className="overlay__body">
          <p className="overlay__lede">
            {t.revertDialog.ledeBefore}
            <strong>{t.revertDialog.ledeStrong}</strong>
            {t.revertDialog.ledeAfter}
          </p>
          <div className="confirm-card">
            <div className="confirm-card__subject">{entry.subject}</div>
            <div className="confirm-card__meta">
              <span className="commit-row__hash">{entry.shortHash}</span>
              <span>{entry.author}</span>
            </div>
          </div>
          <p className="overlay__note">{t.revertDialog.note}</p>
          {error && <div className="overlay__error">{error}</div>}
        </div>
        <div className="overlay__footer">
          <button type="button" className="btn btn-sm" disabled={busy} onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={onConfirm}>
            {busy ? t.revertDialog.confirming : t.revertDialog.confirm}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export interface ResetDialogProps {
  entry: CommitLogEntry;
  busy: boolean;
  error: string | null;
  /** Files a hard reset would discard, loaded when the dialog opens. */
  lostFiles: string[] | null;
  collisions: string[];
  previewLoading: boolean;
  onConfirm: (mode: ResetMode) => void;
  onClose: () => void;
}

const RESET_MODE_VALUES: readonly ResetMode[] = ['soft', 'mixed', 'hard'];

export function ResetDialog({
  entry,
  busy,
  error,
  lostFiles,
  collisions,
  previewLoading,
  onConfirm,
  onClose,
}: ResetDialogProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<ResetMode>('mixed');

  // The loss list must be in front of the user before a hard reset can be
  // confirmed. Disabled while it loads AND when it failed to load (`lostFiles`
  // null): "we could not tell you what this deletes" is not permission.
  const hardBlocked = mode === 'hard' && (previewLoading || lostFiles === null || collisions.length > 0);

  return (
    <Modal label={t.resetDialog.title} busy={busy} onClose={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"

        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="reset" className="icon--inline" />
            {t.resetDialog.title}
          </span>
          <button type="button" className="btn btn-xs" disabled={busy} onClick={onClose}>
            {t.common.close}
          </button>
        </div>
        <div className="overlay__body">
          <p className="overlay__lede">
            {t.resetDialog.ledeBefore}
            <strong>{entry.shortHash}</strong>
            {t.resetDialog.ledeAfter(entry.subject)}
          </p>

          <div className="reset-modes" role="radiogroup" aria-label={t.resetDialog.modesLabel}>
            {RESET_MODE_VALUES.map((value) => {
              const { label, desc } = t.resetDialog.modes[value];
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={mode === value}
                  className={`reset-mode ${mode === value ? 'reset-mode--active' : ''} ${
                    value === 'hard' ? 'reset-mode--danger' : ''
                  }`}
                  onClick={() => setMode(value)}
                >
                  <span className="reset-mode__label">{label}</span>
                  <span className="reset-mode__desc">{desc}</span>
                </button>
              );
            })}
          </div>

          {mode === 'hard' && (
            <div className="overlay__danger">
              <div className="overlay__danger-title">{t.resetDialog.hardDangerTitle}</div>
              {previewLoading && <div className="overlay__hint">{t.resetDialog.hardLoading}</div>}
              {!previewLoading && lostFiles === null && (
                <div className="overlay__hint">{t.resetDialog.hardUnavailable}</div>
              )}
              {!previewLoading && lostFiles !== null && lostFiles.length === 0 && (
                <div className="overlay__hint">{t.resetDialog.hardNone}</div>
              )}
              {!previewLoading && lostFiles !== null && lostFiles.length > 0 && (
                <ul className="overlay__file-list">
                  {lostFiles.map((file) => (
                    <li key={file}>{file}</li>
                  ))}
                </ul>
              )}
              {collisions.length > 0 && (
                <div role="alert">
                  {t.resetDialog.hardCollisions}
                  <ul className="overlay__file-list">
                    {collisions.map((file) => (
                      <li key={file}>{file}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {error && <div className="overlay__error">{error}</div>}
        </div>
        <div className="overlay__footer">
          <button type="button" className="btn btn-sm" disabled={busy} onClick={onClose}>
            {t.common.cancel}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'hard' ? 'btn-danger-solid' : 'btn-primary'}`}
            disabled={busy || hardBlocked}
            onClick={() => onConfirm(mode)}
          >
            {busy ? t.resetDialog.confirming : mode === 'hard' ? t.resetDialog.confirmHard : t.resetDialog.confirm}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export interface TagDialogProps {
  entry: CommitLogEntry;
  busy: boolean;
  error: string | null;
  onCreate: (name: string, message: string) => void;
  onClose: () => void;
}

export function TagDialog({ entry, busy, error, onCreate, onClose }: TagDialogProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), message.trim());
  };

  return (
    <Modal label={t.tagDialog.title} busy={busy} onClose={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"

        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="tag" className="icon--inline" />
            {t.tagDialog.title}
          </span>
          <button type="button" className="btn btn-xs" disabled={busy} onClick={onClose}>
            {t.common.close}
          </button>
        </div>
        <form className="overlay__body" onSubmit={submit}>
          <p className="overlay__lede">
            {t.tagDialog.ledeBefore}
            <strong>{entry.shortHash}</strong>
            {t.tagDialog.ledeAfter(entry.subject)}
          </p>
          <label className="overlay__field">
            <span className="overlay__field-label">{t.tagDialog.nameLabel}</span>
            <input
              className="text-input"
              placeholder="v1.0.0"
              value={name}
              autoFocus
              disabled={busy}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="overlay__field">
            <span className="overlay__field-label">{t.tagDialog.messageLabel}</span>
            <textarea
              className="commit-textarea"
              placeholder={t.tagDialog.messagePlaceholder}
              value={message}
              disabled={busy}
              style={{ minHeight: 56 }}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          <p className="overlay__note">{t.tagDialog.note}</p>
          {error && <div className="overlay__error">{error}</div>}
          <div className="overlay__footer">
            <button type="button" className="btn btn-sm" disabled={busy} onClick={onClose}>
              {t.common.cancel}
            </button>
            <button type="submit" className="btn btn-sm btn-primary" disabled={busy || !name.trim()}>
              {busy ? t.tagDialog.confirming : t.tagDialog.confirm}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
