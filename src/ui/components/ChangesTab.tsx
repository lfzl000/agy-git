import React, { useState } from 'react';
import type { GitFileEntry } from '../../shared/types';

export interface ChangesTabProps {
  files: GitFileEntry[];
  busy: boolean;
  aiGenerating?: boolean;
  onStageFiles: (paths: string[]) => void;
  onUnstageFiles: (paths: string[]) => void;
  onStageAll: () => void;
  onUnstageAll: () => void;
  onDiscardFile: (filePath: string) => void;
  onViewDiff: (file: GitFileEntry, staged: boolean) => void;
  onOpenFile: (filePath: string) => void;
  onCommitStaged: () => void;
  commitMessage: string;
}

function splitPath(relPath: string): { name: string; dir: string } {
  const idx = relPath.lastIndexOf('/');
  if (idx === -1) return { name: relPath, dir: '' };
  return { name: relPath.slice(idx + 1), dir: relPath.slice(0, idx) };
}

export function ChangesTab({
  files,
  busy,
  aiGenerating = false,
  onStageFiles,
  onUnstageFiles,
  onStageAll,
  onUnstageAll,
  onDiscardFile,
  onViewDiff,
  onOpenFile,
  onCommitStaged,
  commitMessage,
}: ChangesTabProps) {
  const [confirmDiscard, setConfirmDiscard] = useState<string | null>(null);

  const conflicted = files.filter((f) => f.conflicted);
  const staged = files.filter((f) => f.staged);
  const unstaged = files.filter((f) => f.unstaged || f.untracked);

  if (files.length === 0) {
    return <div className="empty-state">当前没有任何变更文件。</div>;
  }

  return (
    <>
      {conflicted.length > 0 && (
        <section className="group-card">
          <div className="group-header">
            <div className="group-title-wrap">
              <span className="badge-warn">合并冲突</span>
              <span className="group-title">需要手动解决 ({conflicted.length})</span>
            </div>
          </div>
          <div className="file-list">
            {conflicted.map((f) => {
              const { name, dir } = splitPath(f.path);
              return (
                <div key={`conflict:${f.path}`} className="file-row">
                  <span className="status-tag status-D">{f.statusCode}</span>
                  <button
                    type="button"
                    className="file-path-btn"
                    onClick={() => onViewDiff(f, false)}
                  >
                    <span className="file-name">{name}</span>
                    {dir && <span className="file-dir">{dir}</span>}
                  </button>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => onOpenFile(f.path)}
                      disabled={busy}
                    >
                      打开
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => onStageFiles([f.path])}
                      disabled={busy}
                    >
                      标记已解决
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="group-card">
        <div className="group-header">
          <div className="group-title-wrap">
            <span className="group-title">已暂存的更改 (Staged)</span>
            <span className="group-meta">({staged.length})</span>
          </div>
          <div className="row-actions">
            {staged.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={onCommitStaged}
                  disabled={busy || aiGenerating}
                  title={
                    !commitMessage.trim()
                      ? 'Commit 为空时将自动 AI 生成并提交暂存区'
                      : '仅提交已暂存区'
                  }
                >
                  提交暂存区
                </button>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={onUnstageAll}
                  disabled={busy}
                >
                  全部取消
                </button>
              </>
            )}
          </div>
        </div>
        {staged.length === 0 ? (
          <div style={{ padding: '10px 12px', color: 'var(--text-tertiary)', fontSize: 12 }}>
            暂存区为空
          </div>
        ) : (
          <div className="file-list">
            {staged.map((f) => {
              const { name, dir } = splitPath(f.path);
              return (
                <div key={`staged:${f.path}`} className="file-row">
                  <span className="status-tag status-A">{f.indexStatus}</span>
                  <button
                    type="button"
                    className="file-path-btn"
                    onClick={() => onViewDiff(f, true)}
                  >
                    <span className="file-name">{name}</span>
                    {dir && <span className="file-dir">{dir}</span>}
                  </button>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => onOpenFile(f.path)}
                      disabled={busy}
                    >
                      打开
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => onUnstageFiles([f.path])}
                      disabled={busy}
                      title="取消暂存"
                    >
                      −
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="group-card">
        <div className="group-header">
          <div className="group-title-wrap">
            <span className="group-title">工作区更改 (Changes & Untracked)</span>
            <span className="group-meta">({unstaged.length})</span>
          </div>
          <div className="row-actions">
            {unstaged.length > 0 && (
              <button
                type="button"
                className="btn btn-xs"
                onClick={onStageAll}
                disabled={busy}
              >
                全部暂存
              </button>
            )}
          </div>
        </div>
        {unstaged.length === 0 ? (
          <div style={{ padding: '10px 12px', color: 'var(--text-tertiary)', fontSize: 12 }}>
            工作区无未暂存更改
          </div>
        ) : (
          <div className="file-list">
            {unstaged.map((f) => {
              const { name, dir } = splitPath(f.path);
              const isConfirming = confirmDiscard === f.path;
              return (
                <div key={`unstaged:${f.path}`} className="file-row">
                  <span
                    className={`status-tag ${f.untracked ? 'status-untracked' : f.workTreeStatus === 'D' ? 'status-D' : 'status-M'}`}
                  >
                    {f.untracked ? '?' : f.workTreeStatus}
                  </span>
                  <button
                    type="button"
                    className="file-path-btn"
                    onClick={() => onViewDiff(f, false)}
                  >
                    <span className="file-name">{name}</span>
                    {dir && <span className="file-dir">{dir}</span>}
                  </button>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => onOpenFile(f.path)}
                      disabled={busy}
                    >
                      打开
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => onStageFiles([f.path])}
                      disabled={busy}
                      title="暂存"
                    >
                      +
                    </button>
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-xs btn-danger"
                          onClick={() => {
                            setConfirmDiscard(null);
                            onDiscardFile(f.path);
                          }}
                          disabled={busy}
                          title="只丢弃工作区这一侧的改动，暂存区的快照保留"
                        >
                          确认
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => setConfirmDiscard(null)}
                        >
                          取消
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-xs btn-danger"
                        onClick={() => setConfirmDiscard(f.path)}
                        disabled={busy}
                        title={
                          f.staged
                            ? '放弃工作区修改（暂存区那份保留）'
                            : '放弃工作区修改（未跟踪文件会被删除）'
                        }
                      >
                        ↩
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
