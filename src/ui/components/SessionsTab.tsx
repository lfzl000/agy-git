import React, { useState } from 'react';
import type { SessionChangeGroup, SessionFileEntry } from '../../shared/types';

export interface SessionsTabProps {
  sessions: SessionChangeGroup[];
  selectedFiles: Set<string>;
  busy: boolean;
  onToggleFile: (filePath: string) => void;
  onSelectOnlySession: (group: SessionChangeGroup) => void;
  onStageSession: (group: SessionChangeGroup) => void;
  onDraftForSession: (group: SessionChangeGroup) => void;
  onViewDiff: (file: SessionFileEntry) => void;
  onOpenFile: (filePath: string) => void;
  onStageFile: (filePath: string, staged: boolean) => void;
  onDiscardFile: (filePath: string) => void;
  onReassignFile: (filePath: string, targetSessionId: string | null) => void;
}

function splitPath(relPath: string): { name: string; dir: string } {
  const idx = relPath.lastIndexOf('/');
  if (idx === -1) return { name: relPath, dir: '' };
  return { name: relPath.slice(idx + 1), dir: relPath.slice(0, idx) };
}

function statusClass(code: string, untracked: boolean): string {
  if (untracked || code === '?') return 'status-tag status-untracked';
  if (code.includes('D')) return 'status-tag status-D';
  if (code.includes('A')) return 'status-tag status-A';
  if (code.includes('R')) return 'status-tag status-R';
  return 'status-tag status-M';
}

export function SessionsTab({
  sessions,
  selectedFiles,
  busy,
  onToggleFile,
  onSelectOnlySession,
  onStageSession,
  onDraftForSession,
  onViewDiff,
  onOpenFile,
  onStageFile,
  onDiscardFile,
  onReassignFile,
}: SessionsTabProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [confirmDiscard, setConfirmDiscard] = useState<string | null>(null);

  if (sessions.length === 0) {
    return (
      <div className="empty-state">
        工作区很干净，当前没有任何未提交改动。
        <br />
        在 Antigravity 中修改文件后，这里会自动按会话分组展示。
      </div>
    );
  }

  const activeSession = sessions.find((s) => s.isCurrent && !s.isUnassigned);

  return (
    <>
      {sessions.map((group) => {
        const isCollapsed = Boolean(collapsed[group.conversationId]);
        const selectedInGroup = group.files.filter((f) => selectedFiles.has(f.path)).length;

        return (
          <section
            key={group.conversationId}
            className={`group-card ${group.isCurrent ? 'current' : ''}`}
          >
            <div className="group-header">
              <div
                className="group-title-wrap"
                onClick={() =>
                  setCollapsed((prev) => ({
                    ...prev,
                    [group.conversationId]: !prev[group.conversationId],
                  }))
                }
                title={group.subtitle || group.title}
              >
                <span>{isCollapsed ? '▸' : '▾'}</span>
                {group.isCurrent && <span className="dot-current" title="当前活跃会话" />}
                <span className="group-title">
                  {group.isCurrent ? `当前会话 · ${group.title}` : group.title}
                </span>
                <span className="group-meta">
                  ({selectedInGroup}/{group.files.length})
                </span>
              </div>

              <div className="row-actions">
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => onSelectOnlySession(group)}
                  disabled={busy}
                  title="仅勾选此会话的全部文件准备提交"
                >
                  仅选此会话
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-ghost"
                  onClick={() => onDraftForSession(group)}
                  disabled={busy}
                  title="勾选此会话并按 AGENTS.md 生成快速草稿"
                >
                  ⚡ 草稿
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-ghost"
                  onClick={() => onStageSession(group)}
                  disabled={busy}
                  title="暂存此会话的全部文件"
                >
                  +暂存
                </button>
              </div>
            </div>

            {!isCollapsed && (
              <div className="file-list">
                {group.files.map((file) => {
                  const { name, dir } = splitPath(file.path);
                  const isChecked = selectedFiles.has(file.path);
                  const isConfirming = confirmDiscard === file.path;

                  return (
                    <div key={`${group.conversationId}:${file.path}`} className="file-row">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleFile(file.path)}
                        disabled={busy}
                      />
                      <span className={statusClass(file.statusCode, file.untracked)}>
                        {file.untracked ? '?' : file.statusCode}
                      </span>

                      <button
                        type="button"
                        className="file-path-btn"
                        onClick={() => onViewDiff(file)}
                        title={`点击查看 Diff：${file.path}`}
                      >
                        <span className="file-name">{name}</span>
                        {dir && <span className="file-dir">{dir}</span>}
                      </button>

                      {file.staged && <span className="badge-staged">已暂存</span>}
                      {file.sharedWith.length > 0 && (
                        <span
                          className="badge-warn"
                          title={`同时被其他会话修改：${file.sharedWith.join(', ')}`}
                        >
                          多会话共用
                        </span>
                      )}

                      <div className="row-actions">
                        {group.isUnassigned && activeSession && (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost"
                            onClick={() => onReassignFile(file.path, activeSession.conversationId)}
                            disabled={busy}
                            title="归入当前会话"
                          >
                            归入当前
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => onOpenFile(file.path)}
                          disabled={busy}
                          title="在侧边栏打开文件"
                        >
                          打开
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => onStageFile(file.path, file.staged && !file.unstaged)}
                          disabled={busy}
                          title={file.staged && !file.unstaged ? '取消暂存' : '暂存此文件'}
                        >
                          {file.staged && !file.unstaged ? '−' : '+'}
                        </button>
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-xs btn-danger"
                              onClick={() => {
                                setConfirmDiscard(null);
                                onDiscardFile(file.path);
                              }}
                              disabled={busy}
                              title="只丢弃工作区这一侧的改动，暂存区的快照保留"
                            >
                              确认放弃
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
                            onClick={() => setConfirmDiscard(file.path)}
                            disabled={busy}
                            title="放弃此文件的工作区修改（暂存区那份保留）"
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
        );
      })}
    </>
  );
}
