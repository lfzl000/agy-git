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
  return (
    <Modal label="放弃工作区改动" busy={busy} onClose={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"

        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="discard" className="icon--inline" />
            放弃工作区改动
          </span>
          <button type="button" className="btn btn-xs" disabled={busy} onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="overlay__body">
          <p className="overlay__lede">
            将丢弃 <strong>{paths.length}</strong> 个工作区改动，无法从面板撤销。
            {keepStaged ? '已暂存的快照会保留。' : ''}
          </p>

          <div className="overlay__danger">
            <span className="overlay__danger-title">将还原或删除以下文件</span>
            <ul className="overlay__file-list">
              {paths.map((path) => (
                <li key={path}>{path}</li>
              ))}
            </ul>
          </div>

          <p className="overlay__note">未跟踪文件会被删除；已跟踪文件的修改会被还原。</p>
        </div>

        <div className="overlay__footer">
          <button type="button" className="btn btn-sm" disabled={busy} onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger-solid"
            disabled={busy || paths.length === 0}
            onClick={onConfirm}
          >
            {busy ? '正在放弃…' : `放弃这 ${paths.length} 个改动`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
