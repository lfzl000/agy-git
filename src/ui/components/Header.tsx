import React, { useState } from 'react';
import type { GitRepoSummary } from '../../shared/types';

export interface HeaderProps {
  repo: GitRepoSummary | null;
  recentRepos: string[];
  pinnedRepo: boolean;
  busy: boolean;
  onSelectRepo: (repoPath: string) => void;
  onRefresh: () => void;
  onSync: (action: 'fetch' | 'pull' | 'push', setUpstream?: boolean) => void;
}

export function Header({
  repo,
  recentRepos,
  pinnedRepo,
  busy,
  onSelectRepo,
  onRefresh,
  onSync,
}: HeaderProps) {
  const [showPathInput, setShowPathInput] = useState(false);
  const [customPath, setCustomPath] = useState('');

  const handleSubmitPath = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPath.trim()) return;
    onSelectRepo(customPath.trim());
    setShowPathInput(false);
    setCustomPath('');
  };

  return (
    <header className="header">
      <div className="header-row">
        <div className="repo-select-wrap">
          <select
            className="repo-select"
            value={repo?.repoRoot ?? ''}
            disabled={busy}
            title={
              pinnedRepo
                ? `已手动固定仓库：${repo?.repoRoot ?? ''}（可选“自动跟随”恢复动态切换）`
                : `自动跟随当前项目：${repo?.repoRoot ?? ''}`
            }
            onChange={(e) => {
              if (e.target.value) onSelectRepo(e.target.value);
            }}
          >
            {!repo && <option value="">选择 Git 仓库...</option>}
            <option value="__auto__">↻ 自动跟随当前活跃项目</option>
            {recentRepos.map((p) => {
              const parts = p.split('/');
              const label = parts[parts.length - 1] || p;
              return (
                <option key={p} value={p} title={p}>
                  {label} — {p}
                </option>
              );
            })}
          </select>
        </div>

        <div className="icon-actions">
          {pinnedRepo && (
            <button
              type="button"
              className="btn btn-sm"
              title="取消固定，恢复自动跟随当前活跃项目"
              disabled={busy}
              onClick={() => onSelectRepo('__auto__')}
            >
              自动
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            title="手动输入仓库路径"
            disabled={busy}
            onClick={() => setShowPathInput((v) => !v)}
          >
            路径
          </button>
          <button
            type="button"
            className="btn btn-sm"
            title="刷新仓库与会话状态"
            disabled={busy}
            onClick={onRefresh}
          >
            ↻ 刷新
          </button>
        </div>
      </div>

      {showPathInput && (
        <form className="inline-form" onSubmit={handleSubmitPath}>
          <input
            type="text"
            className="text-input"
            placeholder="输入本地 Git 仓库绝对路径..."
            value={customPath}
            onChange={(e) => setCustomPath(e.target.value)}
            disabled={busy}
          />
          <button type="submit" className="btn btn-sm btn-primary" disabled={!customPath.trim() || busy}>
            切换
          </button>
        </form>
      )}

      {repo && (
        <div className="header-row">
          <div className="branch-pill" title={repo.upstream ? `上游：${repo.upstream}` : '未关联远程上游'}>
            <span>⎇ {repo.branch}</span>
            {(repo.ahead > 0 || repo.behind > 0) && (
              <span className="sync-counts">
                {repo.ahead > 0 ? `↑${repo.ahead}` : ''}
                {repo.behind > 0 ? ` ↓${repo.behind}` : ''}
              </span>
            )}
          </div>

          <div className="icon-actions">
            <button
              type="button"
              className="btn btn-xs"
              disabled={busy}
              onClick={() => onSync('fetch')}
            >
              Fetch
            </button>
            <button
              type="button"
              className="btn btn-xs"
              disabled={busy || !repo.upstream}
              title={repo.upstream ? `从 ${repo.upstream} 拉取` : '当前分支未关联远程上游'}
              onClick={() => onSync('pull')}
            >
              Pull
            </button>
            <button
              type="button"
              className="btn btn-xs"
              disabled={busy || repo.isInitialCommit}
              title={repo.upstream ? `推送到 ${repo.upstream}` : '推送并设置 origin 上游'}
              onClick={() => onSync('push', !repo.upstream)}
            >
              {repo.upstream ? 'Push' : 'Push -u'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
