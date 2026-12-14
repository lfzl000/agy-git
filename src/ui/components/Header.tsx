import React from 'react';
import type { GitRepoSummary } from '../../shared/types';
import { useI18n } from '../i18n';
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
  const { t } = useI18n();
  return (
    <header className="header">
      <div className="header-row header-row--sync">
        <div
          className="repo-identity"
          title={
            repo
              ? t.header.followingWorkspace(repo.repoRoot)
              : t.header.locatingWorkspace
          }
        >
          <Icon name="folder" className="icon--inline repo-identity__icon" />
          <span className="repo-identity__name">{repo?.repoName ?? t.header.detectingWorkspace}</span>
          {repo && <span className="repo-identity__path">{repo.repoRoot}</span>}
        </div>

        {repo && (
          <div
            className="branch-pill"
            title={repo.upstream ? t.header.upstream(repo.upstream) : t.header.noUpstream}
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
            title={t.header.refresh}
            aria-label={t.header.refresh}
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
          <div className="sync-group" role="group" aria-label={t.header.syncGroup}>
            <button
              type="button"
              className="sync-btn"
              disabled={!repo || busy}
              title={t.header.fetchTitle}
              onClick={() => onSync('fetch')}
            >
              <Icon name="arrow-down" className="icon--button" />
              <span>{t.header.fetch}</span>
            </button>
            <button
              type="button"
              className="sync-btn"
              disabled={!repo || busy || !repo.upstream}
              title={t.header.pullTitle(repo?.upstream)}
              onClick={() => onSync('pull')}
            >
              <Icon name="pull" className="icon--button" />
              <span>{t.header.pull}</span>
            </button>
            <button
              type="button"
              className={`sync-btn${repo && repo.ahead > 0 ? ' sync-btn--primary' : ''}`}
              disabled={!repo || busy || repo.isInitialCommit}
              title={t.header.pushTitle(repo?.upstream)}
              onClick={() => onSync('push', !repo?.upstream)}
            >
              <Icon name="arrow-up" className="icon--button" />
              <span>{repo?.upstream ? t.header.push : t.header.pushAndTrack}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
