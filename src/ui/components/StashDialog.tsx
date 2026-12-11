/**
 * Stash management, as an overlay reached from the overview's left column.
 *
 * Stashes are repository state, not history: they are a short-lived shelf and
 * do not belong in the branch/tag column's flow. An overlay keeps them one
 * click away without giving the shelf a permanent column of its own (which is
 * what the old one-column layout did, below the branch list).
 */
import React, { useState } from 'react';
import type { StashEntry } from '../../shared/types';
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
  const [message, setMessage] = useState('');
  const [confirmDrop, setConfirmDrop] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    onPush(message.trim());
    setMessage('');
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="overlay__panel overlay__panel--stash"
        role="dialog"
        aria-modal="true"
        aria-label="暂存栈"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <IconLabel name="stash">暂存栈 ({stashes.length})</IconLabel>
          </span>
          <button type="button" className="btn btn-xs" onClick={onClose}>
            关闭
          </button>
        </div>

        <form className="inline-form overlay__form" onSubmit={submit}>
          <input
            className="text-input"
            placeholder="备注（可选，包含未跟踪文件）"
            value={message}
            disabled={busy}
            onChange={(event) => setMessage(event.target.value)}
          />
          <button type="submit" className="btn btn-sm" disabled={busy}>
            创建
          </button>
        </form>

        {stashes.length === 0 ? (
          <div className="overlay__empty">暂无暂存记录</div>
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
                  <span className="group-meta" title={formatAbsoluteTime(stash.date)}>
                    {formatRelativeTime(stash.date)}
                  </span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-xs"
                      disabled={busy}
                      title="把暂存内容恢复到工作区，并删除这条记录"
                      onClick={() => onPop(stash.ref)}
                    >
                      弹出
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
                          确认删除
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => setConfirmDrop(null)}
                        >
                          取消
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-xs btn-danger"
                        disabled={busy}
                        title="永久删除这条暂存记录"
                        onClick={() => setConfirmDrop(stash.ref)}
                      >
                        删除
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
