/**
 * Right column of the overview: the selected commit.
 *
 * Two halves, each scrolling on its own: the changed-file list on top and the
 * message below. Equal halves keep the message visible instead of letting a
 * 200-file commit push it below the fold.
 */
import React, { useMemo, useState } from 'react';
import type { CommitLogEntry, CommitSummary } from '../../shared/types';
import { useI18n } from '../i18n';
import { formatAbsoluteTime, formatRelativeTime } from '../time';
import { Icon, IconLabel } from './Icon';
import {
  allTreeDirs,
  buildCommitTree,
  commitStatusClass,
  formatLineCounts,
  type CommitTreeRow,
} from '../commit-tree';

export interface CommitDetailProps {
  entry: CommitLogEntry | null;
  summary: CommitSummary | null;
  summaryLoading: boolean;
  summaryError: string | null;
  /** Path of the file whose diff is open, if any. */
  activePath: string | null;
  onOpenFile: (row: CommitTreeRow) => void;
  /** Opens the revert confirmation. `null` when the action does not apply. */
  onRevert?: () => void;
  /** Opens the reset confirmation. */
  onReset?: () => void;
  /** Opens the tag dialog. */
  onCreateTag?: () => void;
  /** Why an action is unavailable, shown on the disabled button. */
  actionHint?: string;
  /** The commit is a merge: revert needs a mainline the panel does not ask for. */
  isMerge: boolean;
  busy: boolean;
}

export function CommitDetail({
  entry,
  summary,
  summaryLoading,
  summaryError,
  activePath,
  onOpenFile,
  onRevert,
  onReset,
  onCreateTag,
  actionHint,
  isMerge,
  busy,
}: CommitDetailProps) {
  const { locale, t } = useI18n();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  // Collapse state is per commit: switching commits must not inherit the
  // previous commit's folded directories (their paths are unrelated anyway).
  const [trackedHash, setTrackedHash] = useState<string | null>(null);
  if (entry && entry.hash !== trackedHash) {
    setTrackedHash(entry.hash);
    setCollapsed(new Set());
  }

  const rows = useMemo(
    () => (summary ? buildCommitTree(summary.files, collapsed) : []),
    [summary, collapsed],
  );
  const dirs = useMemo(() => (summary ? allTreeDirs(summary.files) : []), [summary]);
  const allExpanded = collapsed.size === 0;

  if (!entry) {
    return <div className="commit-detail commit-detail--empty">{t.commitDetail.empty}</div>;
  }

  const toggleDir = (path: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  return (
    <div className="commit-detail">
      <div className="commit-detail__files">
        <div className="commit-detail__summary">
          <span className="commit-detail__count">
            {summary ? t.stats.files(summary.files.length) : t.common.loading}
          </span>
          {summary && summary.additions > 0 && (
            <span className="commit-detail__add">+{summary.additions}</span>
          )}
          {summary && summary.deletions > 0 && (
            <span className="commit-detail__del">−{summary.deletions}</span>
          )}
          {summary?.hasBinary && <span className="commit-detail__note">{t.stats.hasBinary}</span>}
          {summary && summary.files.length > 0 && (
            <div className="commit-detail__tools">
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={() => setCollapsed(allExpanded ? new Set(dirs) : new Set())}
              >
                {allExpanded ? t.commitDetail.collapseAll : t.commitDetail.expandAll}
              </button>
            </div>
          )}
        </div>

        {summaryLoading && rows.length === 0 && (
          <div className="commit-detail__hint">{t.commitDetail.loadingFiles}</div>
        )}
        {summaryError && <div className="commit-detail__error">{summaryError}</div>}
        {!summaryLoading && !summaryError && summary && summary.files.length === 0 && (
          <div className="commit-detail__hint">{t.commitDetail.noFiles}</div>
        )}

        {rows.map((row) => {
          if (row.kind === 'dir') {
            const isCollapsed = collapsed.has(row.path);
            return (
              <button
                key={`dir:${row.path}`}
                type="button"
                className="file-tree-row file-tree-row--dir"
                style={{ paddingLeft: 10 + row.depth * 12 }}
                onClick={() => toggleDir(row.path)}
                aria-expanded={!isCollapsed}
              >
                <span className="file-tree-row__chev">
                  <Icon name={isCollapsed ? 'chevron-right' : 'chevron-down'} className="icon--inline" />
                </span>
                <span className="file-tree-row__name">{row.name}</span>
              </button>
            );
          }
          const file = row.file!;
          const isActive = activePath === file.path;
          return (
            <button
              key={`file:${file.path}`}
              type="button"
              className={`file-tree-row file-tree-row--file ${isActive ? 'file-tree-row--active' : ''}`}
              style={{ paddingLeft: 10 + row.depth * 12 + 14 }}
              title={file.origPath ? `${file.origPath} → ${file.path}` : file.path}
              onClick={() => onOpenFile(row)}
            >
              <span className={commitStatusClass(file.status)}>{file.status}</span>
              <span className="file-tree-row__name">{row.name}</span>
              <span className="file-tree-row__count">
                {formatLineCounts(file.additions, file.deletions, locale)}
              </span>
            </button>
          );
        })}

        {summary?.truncated && (
          <div className="commit-detail__hint">{t.commitDetail.truncated(summary.files.length)}</div>
        )}
      </div>

      <div className="commit-detail__message">
        <div className="commit-detail__subject">{entry.subject}</div>
        <div className="commit-detail__actions">
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy || isMerge}
            title={
              isMerge
                ? t.commitDetail.revertMergeTitle
                : (actionHint ?? t.commitDetail.revertTitle)
            }
            onClick={onRevert}
          >
            <IconLabel name="revert">{t.commitDetail.revertBtn}</IconLabel>
          </button>
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy}
            title={actionHint ?? t.commitDetail.resetTitle}
            onClick={onReset}
          >
            <IconLabel name="reset">{t.commitDetail.resetBtn}</IconLabel>
          </button>
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy}
            title={actionHint ?? t.commitDetail.tagTitle}
            onClick={onCreateTag}
          >
            <IconLabel name="tag">{t.commitDetail.tagBtn}</IconLabel>
          </button>
        </div>

        <div className="commit-detail__meta">
          <span className="commit-row__hash">{entry.shortHash}</span>
          <span>{entry.author}</span>
          <span title={formatAbsoluteTime(entry.date, locale)}>{formatRelativeTime(entry.date, undefined, locale)}</span>
          {entry.sessionId && (
            <span className="ref-chip" title={`Antigravity-Session: ${entry.sessionId}`}>
              {t.commitDetail.sessionChip(entry.sessionId.slice(0, 8))}
            </span>
          )}
        </div>
        {entry.body.trim() && <pre className="commit-detail__body">{entry.body.trim()}</pre>}
      </div>
    </div>
  );
}
