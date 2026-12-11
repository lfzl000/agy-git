import React, { useState } from 'react';
import type { BranchInfo, StashEntry } from '../../shared/types';
import { formatAbsoluteTime, formatRelativeTime } from '../time';

export interface BranchesTabProps {
  branches: BranchInfo[];
  stashes: StashEntry[];
  busy: boolean;
  onCheckoutBranch: (name: string) => void;
  onCreateBranch: (name: string) => void;
  onPushStash: (message: string) => void;
  onPopStash: (ref: string) => void;
  onDropStash: (ref: string) => void;
}

export function BranchesTab({
  branches,
  stashes,
  busy,
  onCheckoutBranch,
  onCreateBranch,
  onPushStash,
  onPopStash,
  onDropStash,
}: BranchesTabProps) {
  const [newBranch, setNewBranch] = useState('');
  const [stashMsg, setStashMsg] = useState('');
  const [confirmDrop, setConfirmDrop] = useState<string | null>(null);

  const localBranches = branches.filter((b) => !b.remote);
  const remoteBranches = branches.filter((b) => b.remote);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranch.trim()) return;
    onCreateBranch(newBranch.trim());
    setNewBranch('');
  };

  const handleStash = (e: React.FormEvent) => {
    e.preventDefault();
    onPushStash(stashMsg.trim());
    setStashMsg('');
  };

  return (
    <>
      <section className="group-card">
        <div className="group-header">
          <span className="group-title">本地分支 ({localBranches.length})</span>
        </div>
        <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-secondary)' }}>
          <form className="inline-form" onSubmit={handleCreate}>
            <input
              className="text-input"
              placeholder="新建分支名，如 feat/session-ui"
              value={newBranch}
              onChange={(e) => setNewBranch(e.target.value)}
              disabled={busy}
            />
            <button
              className="btn btn-sm btn-primary"
              type="submit"
              disabled={busy || !newBranch.trim()}
            >
              + 创建并切换
            </button>
          </form>
        </div>
        <div className="file-list">
          {localBranches.map((b) => (
            <div key={b.name} className="file-row">
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: b.current ? 700 : 400 }}>
                {b.current ? '● ' : '○ '}
                {b.name}
              </span>
              <span className="file-dir" style={{ flex: 1 }}>
                {b.lastCommitSubject || ''}
              </span>
              {!b.current ? (
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => onCheckoutBranch(b.name)}
                  disabled={busy}
                >
                  切换
                </button>
              ) : (
                <span className="badge-staged">当前</span>
              )}
            </div>
          ))}
        </div>
      </section>

      {remoteBranches.length > 0 && (
        <section className="group-card">
          <div className="group-header">
            <span className="group-title">远程分支 ({remoteBranches.length})</span>
          </div>
          <div className="file-list">
            {remoteBranches.slice(0, 20).map((b) => (
              <div key={b.name} className="file-row">
                <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                  {b.name}
                </span>
                <span className="file-dir" style={{ flex: 1 }}>
                  {b.lastCommitSubject || ''}
                </span>
                <button
                  type="button"
                  className="btn btn-xs"
                  disabled={busy}
                  onClick={() => {
                    const short = b.name.includes('/') ? b.name.split('/').slice(1).join('/') : b.name;
                    onCheckoutBranch(short);
                  }}
                >
                  检出
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="group-card">
        <div className="group-header">
          <span className="group-title">暂存栈 Stash ({stashes.length})</span>
        </div>
        <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-secondary)' }}>
          <form className="inline-form" onSubmit={handleStash}>
            <input
              className="text-input"
              placeholder="Stash 备注（可选，默认含未跟踪文件）"
              value={stashMsg}
              onChange={(e) => setStashMsg(e.target.value)}
              disabled={busy}
            />
            <button className="btn btn-sm" type="submit" disabled={busy}>
              + Stash
            </button>
          </form>
        </div>
        {stashes.length === 0 ? (
          <div style={{ padding: '10px 12px', color: 'var(--text-tertiary)', fontSize: 12 }}>
            暂无 Stash 记录
          </div>
        ) : (
          <div className="file-list">
            {stashes.map((s) => {
              const isConfirming = confirmDrop === s.ref;
              return (
                <div key={s.ref} className="file-row">
                  <span className="badge-session">{s.ref}</span>
                  <span className="file-name" style={{ flex: 1 }} title={s.message}>
                    {s.message}
                  </span>
                  <span className="group-meta" title={formatAbsoluteTime(s.date)}>
                    {formatRelativeTime(s.date)}
                  </span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() => onPopStash(s.ref)}
                      disabled={busy}
                    >
                      Pop
                    </button>
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-xs btn-danger"
                          onClick={() => {
                            setConfirmDrop(null);
                            onDropStash(s.ref);
                          }}
                          disabled={busy}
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
                        onClick={() => setConfirmDrop(s.ref)}
                        disabled={busy}
                      >
                        Drop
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
