import React from 'react';
import type { ChangeStats, GitFileEntry } from '../../shared/types';
import { useI18n } from '../i18n';
import { formatRelativeTime } from '../time';

export interface ChangeStatsBarProps {
  files: GitFileEntry[];
  stats: ChangeStats | undefined;
  /** Last commit time for the "上次提交" chip; empty when there is no history. */
  lastCommitAt?: string;
  /** Header-level actions (refresh / view switch) live at the tail. */
  children?: React.ReactNode;
}

/**
 * The one-line summary above the change list: how much is pending, in what
 * state, and when it was last touched.
 *
 * The counts come from the server (`ChangeStats`) rather than from the file
 * list, because line counts need a diff and the file list does not carry one.
 * When the server omits them the bar still renders the file count and the
 * state chips — a missing stat must not remove the row.
 */
export function ChangeStatsBar({ files, stats, lastCommitAt, children }: ChangeStatsBarProps) {
  const { locale, t } = useI18n();
  const staged = files.filter((f) => f.staged && !f.conflicted).length;
  const modified = files.filter((f) => !f.staged && !f.untracked && !f.conflicted).length;
  const untracked = files.filter((f) => f.untracked).length;
  const conflicted = files.filter((f) => f.conflicted).length;
  const hasLines = Boolean(stats && (stats.additions > 0 || stats.deletions > 0));

  return (
    <div className="stats-bar">
      <div className="stats-bar__chips">
        <span className="stats-chip stats-chip--count">{t.stats.files(files.length)}</span>

        {hasLines && (
          <span
            className="stats-chip stats-chip--lines"
            title={t.stats.linesTitle(stats!.hasBinary)}
          >
            <span className="stats-add">+{stats!.additions}</span>
            <span className="stats-del">−{stats!.deletions}</span>
            {stats!.hasBinary && <span className="stats-chip__note">{t.stats.hasBinary}</span>}
          </span>
        )}

        {modified > 0 && (
          <span className="stats-chip stats-chip--modified">{t.stats.modified(modified)}</span>
        )}
        {staged > 0 && <span className="stats-chip stats-chip--staged">{t.stats.staged(staged)}</span>}
        {untracked > 0 && (
          <span className="stats-chip stats-chip--untracked">{t.stats.untracked(untracked)}</span>
        )}
        {conflicted > 0 && (
          <span className="stats-chip stats-chip--conflict">{t.stats.conflicted(conflicted)}</span>
        )}
        {stats?.partial && (
          <span
            className="stats-chip__note stats-chip__note--partial"
            title={t.stats.partialTitle}
          >
            {t.stats.partialNote}
          </span>
        )}
      </div>

      <div className="stats-bar__meta" data-order="after-tools">
        {stats?.lastChangeAt && (
          <span className="stats-time" title={t.stats.lastChangeTitle}>
            {t.stats.lastChange(formatRelativeTime(stats.lastChangeAt, undefined, locale))}
          </span>
        )}
        {lastCommitAt && (
          <span className="stats-time" title={t.stats.lastCommitTitle}>
            {t.stats.lastCommit(formatRelativeTime(lastCommitAt, undefined, locale))}
          </span>
        )}
      </div>

      {children && <div className="stats-bar__actions">{children}</div>}
    </div>
  );
}
