import React from 'react';
import type { ChangeStats, GitFileEntry } from '../../shared/types';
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
  const staged = files.filter((f) => f.staged && !f.conflicted).length;
  const modified = files.filter((f) => !f.staged && !f.untracked && !f.conflicted).length;
  const untracked = files.filter((f) => f.untracked).length;
  const conflicted = files.filter((f) => f.conflicted).length;
  const hasLines = Boolean(stats && (stats.additions > 0 || stats.deletions > 0));

  return (
    <div className="stats-bar">
      <div className="stats-bar__chips">
        <span className="stats-chip stats-chip--count">{files.length} 个文件</span>

        {hasLines && (
          <span
            className="stats-chip stats-chip--lines"
            title={
              stats!.hasBinary
                ? '文本文件的行数统计；二进制文件不计入'
                : '暂存区与工作区两侧的增删行数合计'
            }
          >
            <span className="stats-add">+{stats!.additions}</span>
            <span className="stats-del">−{stats!.deletions}</span>
            {stats!.hasBinary && <span className="stats-chip__note">含二进制</span>}
          </span>
        )}

        {modified > 0 && (
          <span className="stats-chip stats-chip--modified">已修改 {modified}</span>
        )}
        {staged > 0 && <span className="stats-chip stats-chip--staged">已暂存 {staged}</span>}
        {untracked > 0 && (
          <span className="stats-chip stats-chip--untracked">未跟踪 {untracked}</span>
        )}
        {conflicted > 0 && (
          <span className="stats-chip stats-chip--conflict">冲突 {conflicted}</span>
        )}
        {stats?.partial && (
          <span
            className="stats-chip__note stats-chip__note--partial"
            title="未跟踪文件过多或过大，行数只统计了前一部分，实际只会更多"
          >
            统计已简化
          </span>
        )}
      </div>

      <div className="stats-bar__meta" data-order="after-tools">
        {stats?.lastChangeAt && (
          <span className="stats-time" title="按文件修改时间取最新的一条">
            最近变更 {formatRelativeTime(stats.lastChangeAt)}
          </span>
        )}
        {lastCommitAt && (
          <span className="stats-time" title="HEAD 提交时间">
            上次提交 {formatRelativeTime(lastCommitAt)}
          </span>
        )}
      </div>

      {children && <div className="stats-bar__actions">{children}</div>}
    </div>
  );
}
