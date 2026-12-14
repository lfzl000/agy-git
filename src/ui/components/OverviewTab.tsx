/**
 * The Git 总览 tab: three columns, IDE style.
 *
 *   left   = branches / tags (click a row to FILTER the history, not to check out)
 *   middle = commit history with a graph gutter and search
 *   right  = the selected commit: its files and its message
 *
 * The tab owns no fetching: `App` calls the server tools and passes the result
 * down, the same split the changes tab uses. What lives here is the selection
 * state and how the three columns fold when the panel is narrow.
 */
import React, { useMemo, useState } from 'react';
import type { BranchInfo, CommitLogEntry, CommitSummary, RepoTag, StashEntry } from '../../shared/types';
import type { PanelMode } from '../layout';
import { filterHistory, isHistoryFiltered, type HistoryFilter, type RefRow } from '../history';
import { useI18n } from '../i18n';
import { ColumnDivider } from './ColumnDivider';
import { CommitDetail } from './CommitDetail';
import { HistoryList } from './HistoryList';
import { RefColumn } from './RefColumn';

export interface OverviewTabProps {
  mode: PanelMode;
  branches: BranchInfo[];
  tags: RepoTag[];
  stashes: StashEntry[];
  entries: CommitLogEntry[];
  filter: HistoryFilter;
  onFilterChange: (next: HistoryFilter) => void;
  selectedHash: string | null;
  onSelectCommit: (entry: CommitLogEntry) => void;
  summary: CommitSummary | null;
  summaryLoading: boolean;
  summaryError: string | null;
  activeFilePath: string | null;
  onOpenCommitFile: (path: string, origPath?: string) => void;
  selectedRef: string | null;
  onFollowRef: (row: RefRow | null) => void;
  busy: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  loadingMore: boolean;
  onCheckout: (name: string) => void;
  onCreateBranch: (name: string) => boolean | void | Promise<boolean | void>;
  onDeleteBranch: (name: string) => void;
  onOpenStashes: () => void;
  /** Opens the revert / reset / tag confirmations for the selected commit. */
  onRevertCommit: () => void;
  onResetCommit: () => void;
  onCreateTag: () => void;
}

/** Merge commits carry more than one parent; the overview refuses to revert
 *  them rather than asking the user to pick a mainline. */
function isMergeCommit(entry: CommitLogEntry | null): boolean {
  return (entry?.parents.length ?? 0) > 1;
}

/** Which pane a narrow panel shows; wide and stacked show both at once. */
type OverviewPane = 'list' | 'detail';

export function OverviewTab(props: OverviewTabProps) {
  const { t } = useI18n();
  const { mode, entries, filter, selectedHash, summary, selectedRef, busy, hasMore, onLoadMore, loadingMore } =
    props;

  const [refsWidth, setRefsWidth] = useState(190);
  const [detailWidth, setDetailWidth] = useState(310);
  const [pane, setPane] = useState<OverviewPane>('list');

  const filtered = useMemo(() => filterHistory(entries, filter), [entries, filter]);
  const selected = useMemo(
    () => filtered.find((entry) => entry.hash === selectedHash) ?? null,
    [filtered, selectedHash],
  );

  const emptyHint = useMemo(() => {
    if (entries.length === 0) return t.overview.noCommitsInRef;
    if (filtered.length === 0 && isHistoryFiltered(filter)) return t.overview.noMatchingCommits;
    return t.overview.noCommitsYet;
  }, [entries.length, filtered.length, filter, t]);

  const narrow = mode === 'narrow';
  // The stacked panel is tall and narrow: three columns side by side would each
  // be ~230px and truncate every subject. Two bands instead — refs beside the
  // history on top, the commit detail spanning the full width below — which is
  // the same fold the reference layout makes at this width.
  const stacked = mode === 'stacked';
  const showPane = (which: OverviewPane) => !narrow || pane === which;

  const refColumn = (
    <RefColumn
      branches={props.branches}
      tags={props.tags}
      stashes={props.stashes.length}
      selectedRef={selectedRef}
      busy={busy}
      onFollowRef={props.onFollowRef}
      onCheckout={props.onCheckout}
      onCreateBranch={props.onCreateBranch}
      onDeleteBranch={props.onDeleteBranch}
      onOpenStashes={props.onOpenStashes}
    />
  );

  const historyColumn = (
    <HistoryList
      entries={filtered}
      allEntries={entries}
      filter={filter}
      onFilterChange={props.onFilterChange}
      selectedHash={selectedHash}
      onSelect={(entry) => {
        props.onSelectCommit(entry);
        if (narrow) setPane('detail');
      }}
      busy={busy}
      emptyHint={emptyHint}
      hasMore={hasMore}
      onLoadMore={onLoadMore}
      loadingMore={loadingMore}
    />
  );

  const detailNode = (
    <CommitDetail
      entry={selected}
      summary={selected && selected.hash === summary?.hash ? summary : null}
      summaryLoading={props.summaryLoading}
      summaryError={props.summaryError}
      activePath={props.activeFilePath}
      onOpenFile={(row) => props.onOpenCommitFile(row.path, row.file?.origPath)}
      onRevert={props.onRevertCommit}
      onReset={props.onResetCommit}
      onCreateTag={props.onCreateTag}
      isMerge={isMergeCommit(selected)}
      busy={busy}
    />
  );

  const style = { '--refs-width': refsWidth + 'px', '--detail-width': detailWidth + 'px' } as React.CSSProperties;
  const left = <ColumnDivider side="left" width={refsWidth} setWidth={setRefsWidth} />;
  if (stacked) {
    return (
      <div className="overview overview--stacked" style={style}>
        <div className="overview__band">
          {refColumn}
          {left}
          {historyColumn}
        </div>
        <div className="overview__detail">{detailNode}</div>
      </div>
    );
  }

  return (
    <div className={`overview overview--${mode}`} style={style}>
      {showPane('list') && refColumn}
      {!narrow && left}
      {showPane('list') && historyColumn}
      {!narrow && <ColumnDivider side="right" width={detailWidth} setWidth={setDetailWidth} />}
      {showPane('detail') && (
        <div className="overview__detail">
          {narrow && (
            <div className="overview__back">
              <button type="button" className="btn btn-xs" onClick={() => setPane('list')}>
                {t.overview.backToList}
              </button>
            </div>
          )}
          {detailNode}
        </div>
      )}
    </div>
  );
}
