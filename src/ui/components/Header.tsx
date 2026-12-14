import React from 'react';
import type { GitRepoSummary } from '../../shared/types';
import { Icon } from './Icon';

export interface HeaderProps {
  repo: GitRepoSummary | null;
  busy: boolean;
  onRefresh: () => void;
  onSync: (action: 'fetch' | 'pull' | 'push', setUpstream?: boolean) => void;
}

/**
 * The panel's top bar: which repository is being shown, and the remote actions.
 *
 * There is deliberately **no repository picker** here. The panel follows the
 * workspace the current session is actually working in — that is what the
 * plugin is for — and a dropdown of "recent repos" invited the wrong answer:
 * it let a stale entry from another project become the panel's subject, which
 * then read as "this panel is showing someone else's repo". Automatic
 * detection is the only supported behaviour, so the UI never offers to miss.
 *
 * The branch pill is read-only for the same reason: it reports the followed
 * branch, and branch switching lives in the overview, where it is a deliberate
 * act with its own confirmation.
 */
export function Header({ repo, busy, onRefresh, onSync }: HeaderProps) {
  return (
    <header className="header">
      <div className="header-row header-row--sync">
        <div
          className="repo-identity"
          title={
            repo
              ? `自动跟随当前会话的工作区：${repo.repoRoot}`
              : '正在定位当前会话的 Git 工作区…'
          }
        >
          <Icon name="folder" className="icon--inline repo-identity__icon" />
          <span className="repo-identity__name">{repo?.repoName ?? '正在识别工作区…'}</span>
          {repo && <span className="repo-identity__path">{repo.repoRoot}</span>}
        </div>

        {repo && (
          <div
            className="branch-pill"
            title={repo.upstream ? `上游：${repo.upstream}` : '未关联远程上游'}
          >
            <Icon name="branch" className="icon--inline" />
            <span className="branch-pill__name">{repo.branch}</span>
            {(repo.ahead > 0 || repo.behind > 0) && (
              <span className="sync-counts">
                {repo.ahead > 0 ? `↑${repo.ahead}` : ''}
                {repo.behind > 0 ? ` ↓${repo.behind}` : ''}
              </span>
            )}
          </div>
        )}

        <div className="header-actions">
          <button
            type="button"
            className="tool-btn"
            title="重新识别并刷新仓库状态"
            aria-label="重新识别并刷新仓库状态"
            disabled={busy}
            onClick={onRefresh}
          >
            <Icon name="refresh" className={busy ? "icon--spin" : undefined} />
          </button>

          {/* Fetch / pull / push are the three remote actions a user reaches
              for constantly, and they used to be 11px `btn-xs` chips next to a
              mono branch pill — small enough to miss entirely. They are now a
              segmented control, each with an icon and a label, sized like a
              primary control rather than like a tag. */}
          <div className="sync-group" role="group" aria-label="远程同步">
            <button
              type="button"
              className="sync-btn"
              disabled={!repo || busy}
              title="获取远端所有分支的最新提交，不改动工作区"
              onClick={() => onSync('fetch')}
            >
              <Icon name="arrow-down" className="icon--button" />
              <span>获取</span>
            </button>
            <button
              type="button"
              className="sync-btn"
              disabled={!repo || busy || !repo.upstream}
              title={
                repo?.upstream
                  ? `从 ${repo.upstream} 拉取并合并到当前分支`
                  : '当前分支未关联远程上游，先「推送并关联」'
              }
              onClick={() => onSync('pull')}
            >
              <Icon name="pull" className="icon--button" />
              <span>拉取</span>
            </button>
            <button
              type="button"
              className={`sync-btn${repo && repo.ahead > 0 ? ' sync-btn--primary' : ''}`}
              disabled={!repo || busy || repo.isInitialCommit}
              title={
                repo?.upstream ? `推送到 ${repo.upstream}` : '推送并设置 origin 上游'
              }
              onClick={() => onSync('push', !repo?.upstream)}
            >
              <Icon name="arrow-up" className="icon--button" />
              <span>{repo?.upstream ? '推送' : '推送并关联'}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
