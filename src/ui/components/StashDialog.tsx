/**
 * Stash management, as an overlay reached from the overview's left column.
 *
 * Stashes are repository state, not history: they are a short-lived shelf and
 * do not belong in the branch/tag column's flow. An overlay keeps them one
 * click away without giving the shelf a permanent column of its own (which is
 * what the old one-column layout did, below the branch list).
 */
import { Modal } from './Controls';
import React, { useState } from 'react';
import type { StashEntry } from '../../shared/types';
import { useI18n } from '../i18n';
import { formatAbsoluteTime, formatRelativeTime } from '../time';
import { IconLabel } from './Icon';

export interface StashDialogProps {
  stashes: StashEntry[];
  busy: boolean;
  onPush: (message: string) => void;
  onPop: (ref: string) => void;
  onDrop: (ref: string) => void;
  onClose: () => void;
}

export function StashDialog({ stashes, busy, onPush, onPop, onDrop, onClose }: StashDialogProps) {
  const { locale, t } = useI18n();
  const [message, setMessage] = useState('');
  const [confirmDrop, setConfirmDrop] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    onPush(message.trim());
    setMessage('');
  };

  return (
    <Modal label={t.stashDialog.title} busy={busy} onClose={onClose}>
      <div
        className="overlay__panel overlay__panel--stash"

        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <IconLabel name="stash">{t.stashDialog.titleWithCount(stashes.length)}</IconLabel>
          </span>
          <button type="button" className="btn btn-xs" disabled={busy} onClick={onClose}>
            {t.common.close}
          </button>
        </div>

        <form className="inline-form overlay__form" onSubmit={submit}>
          <input
            className="text-input"
            placeholder={t.stashDialog.placeholder}
            value={message}
            disabled={busy}
            onChange={(event) => setMessage(event.target.value)}
          />
          <button type="submit" className="btn btn-sm" disabled={busy}>
            {t.stashDialog.create}
          </button>
        </form>

        {stashes.length === 0 ? (
          <div className="overlay__empty">{t.stashDialog.empty}</div>
        ) : (
          <div className="file-list overlay__list">
            {stashes.map((stash) => {
              const confirming = confirmDrop === stash.ref;
              return (
                <div key={stash.ref} className="file-row">
                  <span className="badge-session">{stash.ref}</span>
                  <span className="file-name" style={{ flex: 1 }} title={stash.message}>
                    {stash.message}
                  </span>
                  <span className="group-meta" title={formatAbsoluteTime(stash.date, locale)}>
                    {formatRelativeTime(stash.date, undefined, locale)}
                  </span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-xs"
                      disabled={busy}
                      title={t.stashDialog.popTitle}
                      onClick={() => onPop(stash.ref)}
                    >
                      {t.stashDialog.pop}
                    </button>
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-xs btn-danger"
                          disabled={busy}
                          onClick={() => {
                            setConfirmDrop(null);
                            onDrop(stash.ref);
                          }}
                        >
                          {t.stashDialog.confirmDrop}
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => setConfirmDrop(null)}
                        >
                          {t.common.cancel}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-xs btn-danger"
                        disabled={busy}
                        title={t.stashDialog.dropTitle}
                        onClick={() => setConfirmDrop(stash.ref)}
                      >
                        {t.stashDialog.drop}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
