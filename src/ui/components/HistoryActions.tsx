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
import React, { useState } from 'react';
import type { CommitLogEntry, ResetMode } from '../../shared/types';
import { Icon } from './Icon';

export interface RevertDialogProps {
  entry: CommitLogEntry;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function RevertDialog({ entry, busy, error, onConfirm, onClose }: RevertDialogProps) {
  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"
        role="dialog"
        aria-modal="true"
        aria-label="还原此提交"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="revert" className="icon--inline" />
            还原此提交
          </span>
          <button type="button" className="btn btn-xs" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="overlay__body">
          <p className="overlay__lede">
            将在当前分支上新建一个提交，内容是 <strong>撤销</strong> 下面这个提交的改动。
            历史不会被改写，已有的提交仍然存在。
          </p>
          <div className="confirm-card">
            <div className="confirm-card__subject">{entry.subject}</div>
            <div className="confirm-card__meta">
              <span className="commit-row__hash">{entry.shortHash}</span>
              <span>{entry.author}</span>
            </div>
          </div>
          <p className="overlay__note">
            如果这个提交改动的文件当前还有未提交的修改，或撤销时产生冲突，操作会自动取消，
            工作区保持原样。
          </p>
          {error && <div className="overlay__error">{error}</div>}
        </div>
        <div className="overlay__footer">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? '还原中…' : '确认还原'}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface ResetDialogProps {
  entry: CommitLogEntry;
  busy: boolean;
  error: string | null;
  /** Files a hard reset would discard, loaded when the dialog opens. */
  lostFiles: string[] | null;
  untrackedFiles: string[] | null;
  previewLoading: boolean;
  onConfirm: (mode: ResetMode) => void;
  onClose: () => void;
}

const RESET_MODES: ReadonlyArray<readonly [ResetMode, string, string]> = [
  ['soft', '软重置', '移动分支，改动留在暂存区'],
  ['mixed', '混合重置', '移动分支，改动留在工作区（默认）'],
  ['hard', '硬重置', '移动分支并丢弃已跟踪文件的未提交改动'],
];

export function ResetDialog({
  entry,
  busy,
  error,
  lostFiles,
  untrackedFiles,
  previewLoading,
  onConfirm,
  onClose,
}: ResetDialogProps) {
  const [mode, setMode] = useState<ResetMode>('mixed');

  // The loss list must be in front of the user before a hard reset can be
  // confirmed. Disabled while it loads AND when it failed to load (`lostFiles`
  // null): "we could not tell you what this deletes" is not permission.
  const hardBlocked = mode === 'hard' && (previewLoading || lostFiles === null);

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"
        role="dialog"
        aria-modal="true"
        aria-label="重置到此提交"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="reset" className="icon--inline" />
            重置到此提交
          </span>
          <button type="button" className="btn btn-xs" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="overlay__body">
          <p className="overlay__lede">
            把当前分支移动到 <strong>{entry.shortHash}</strong>（{entry.subject}）。
            这个提交之后的提交会不再属于当前分支。
          </p>

          <div className="reset-modes" role="radiogroup" aria-label="重置模式">
            {RESET_MODES.map(([value, label, description]) => (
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
                <span className="reset-mode__desc">{description}</span>
              </button>
            ))}
          </div>

          {mode === 'hard' && (
            <div className="overlay__danger">
              <div className="overlay__danger-title">下列已跟踪文件的未提交改动会被丢弃：</div>
              {previewLoading && <div className="overlay__hint">正在统计…</div>}
              {!previewLoading && lostFiles === null && (
                <div className="overlay__hint">
                  无法统计将被丢弃的文件，硬重置已禁用。可以改用混合重置或软重置，或先关闭本对话框。
                </div>
              )}
              {!previewLoading && lostFiles !== null && lostFiles.length === 0 && (
                <div className="overlay__hint">没有未提交的改动会被丢弃。</div>
              )}
              {!previewLoading && lostFiles !== null && lostFiles.length > 0 && (
                <ul className="overlay__file-list">
                  {lostFiles.slice(0, 20).map((file) => (
                    <li key={file}>{file}</li>
                  ))}
                  {lostFiles.length > 20 && <li>… 另有 {lostFiles.length - 20} 个</li>}
                </ul>
              )}
              {!previewLoading && untrackedFiles && untrackedFiles.length > 0 && (
                <div className="overlay__hint">
                  {untrackedFiles.length} 个未跟踪文件不会被删除（重置不会动未跟踪文件）。
                </div>
              )}
            </div>
          )}

          {error && <div className="overlay__error">{error}</div>}
        </div>
        <div className="overlay__footer">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'hard' ? 'btn-danger-solid' : 'btn-primary'}`}
            disabled={busy || hardBlocked}
            onClick={() => onConfirm(mode)}
          >
            {busy ? '重置中…' : mode === 'hard' ? '确认硬重置' : '确认重置'}
          </button>
        </div>
      </div>
    </div>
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
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), message.trim());
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="overlay__panel overlay__panel--confirm"
        role="dialog"
        aria-modal="true"
        aria-label="创建标签"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="overlay__header">
          <span className="diff-title overlay__title">
            <Icon name="tag" className="icon--inline" />
            创建标签
          </span>
          <button type="button" className="btn btn-xs" onClick={onClose}>
            关闭
          </button>
        </div>
        <form className="overlay__body" onSubmit={submit}>
          <p className="overlay__lede">
            在 <strong>{entry.shortHash}</strong>（{entry.subject}）上创建标签。
          </p>
          <label className="overlay__field">
            <span className="overlay__field-label">标签名</span>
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
            <span className="overlay__field-label">说明（可选，填写后创建附注标签）</span>
            <textarea
              className="commit-textarea"
              placeholder="留空创建轻量标签"
              value={message}
              disabled={busy}
              style={{ minHeight: 56 }}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          <p className="overlay__note">
            同名标签已存在时会直接拒绝，不会移动既有标签——已经发布的标记不应该被悄悄改指。
          </p>
          {error && <div className="overlay__error">{error}</div>}
          <div className="overlay__footer">
            <button type="button" className="btn btn-sm" onClick={onClose}>
              取消
            </button>
            <button
              type="submit"
              className="btn btn-sm btn-primary"
              disabled={busy || !name.trim()}
            >
              {busy ? '创建中…' : '创建标签'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
