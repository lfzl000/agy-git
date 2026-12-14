/**
 * Middle column of the overview: commit history with a graph gutter.
 *
 * Virtualised by row height, so a 400-commit page mounts ~20 rows. The graph is
 * laid out once per page (`layoutGraph`) and each visible row draws its own
 * slice, which is why the layout is a pure function in `graph.ts`: the drawing
 * is the only part that needs a DOM.
 */
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CommitLogEntry } from '../../shared/types';
import { formatAbsoluteTime, formatRelativeTime } from '../time';
import { CommitGraph } from './CommitGraph';
import { graphWidth, layoutGraph, LANE_W, type GraphRow } from '../graph';
import { EMPTY_HISTORY_FILTER, listAuthors, type HistoryFilter, type HistorySince } from '../history';

/** Row height in px. Mirrored by `.commit-row` in styles.css — the virtual
 *  window maths depends on the two agreeing exactly. */
export const COMMIT_ROW_H = 48;
/** Rows mounted above and below the viewport. */
const OVERSCAN = 8;

export interface HistoryListProps {
  entries: CommitLogEntry[];
  allEntries: CommitLogEntry[];
  filter: HistoryFilter;
  onFilterChange: (next: HistoryFilter) => void;
  selectedHash: string | null;
  onSelect: (entry: CommitLogEntry) => void;
  busy: boolean;
  /** Shown when the page is empty for a reason worth explaining. */
  emptyHint: string;
  /** Extra pages are available for the followed ref. */
  hasMore: boolean;
  onLoadMore: () => void;
  loadingMore: boolean;
}

const SINCE_OPTIONS: ReadonlyArray<readonly [HistorySince, string]> = [
  ['all', '全部时间'],
  ['today', '今天'],
  ['week', '最近 7 天'],
  ['month', '最近 30 天'],
];

function visibleRange(tops: number[], scrollTop: number, height: number, total: number) {
  // Binary search for the first row whose bottom is below the viewport top.
  let lo = 0;
  let hi = total - 1;
  let first = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const bottom = (tops[mid] ?? 0) + COMMIT_ROW_H;
    if (bottom <= scrollTop) lo = mid + 1;
    else {
      first = mid;
      hi = mid - 1;
    }
  }
  let last = first;
  while (last < total - 1 && (tops[last + 1] ?? 0) < scrollTop + height) last += 1;
  return {
    first: Math.max(0, first - OVERSCAN),
    last: Math.min(total - 1, last + OVERSCAN),
  };
}

export function HistoryList({
  entries,
  allEntries,
  filter,
  onFilterChange,
  selectedHash,
  onSelect,
  busy,
  emptyHint,
  hasMore,
  onLoadMore,
  loadingMore,
}: HistoryListProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(480);

  const rows: GraphRow[] = useMemo(() => layoutGraph(entries), [entries]);
  // No clamp to the palette size: lanes past the palette wrap their colour, and
  // clamping the gutter width instead would draw two branches on top of each
  // other. Only the palette index wraps (see `CommitGraph`).
  const lanes = useMemo(() => graphWidth(rows), [rows]);
  const authors = useMemo(() => listAuthors(allEntries), [allEntries]);
  const tops = useMemo(() => rows.map((_, i) => i * COMMIT_ROW_H), [rows.length]);

  // A layout effect, not a callback ref: a callback ref is a new function on
  // every render, so React would detach and re-attach it (and with it a fresh
  // ResizeObserver) on each keystroke in the search box.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const measure = () => setViewportH(node.clientHeight || 480);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setScrollTop(0);
  }, [filter]);

  const total = entries.length;
  const { first, last } = total > 0 ? visibleRange(tops, scrollTop, viewportH, total) : { first: 0, last: -1 };
  const slice = total > 0 ? rows.slice(first, last + 1) : [];

  const active = filter.author !== '' || filter.since !== 'all' || filter.query.trim() !== '';

  return (
    <div className="history-column">
      <div className="history-toolbar">
        <input
          className="history-search"
          type="search"
          placeholder="搜索提交（消息 / 作者 / 哈希）"
          value={filter.query}
          onChange={(e) => onFilterChange({ ...filter, query: e.target.value })}
          aria-label="搜索提交"
        />
        <select
          className="history-select"
          aria-label="按作者筛选"
          value={filter.author}
          onChange={(e) => onFilterChange({ ...filter, author: e.target.value })}
        >
          <option value="">全部作者</option>
          {authors.map((author) => (
            <option key={author} value={author}>
              {author}
            </option>
          ))}
        </select>
        <select
          className="history-select"
          aria-label="按时间筛选"
          value={filter.since}
          onChange={(e) => onFilterChange({ ...filter, since: e.target.value as HistorySince })}
        >
          {SINCE_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {active && (
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            title="清除筛选"
            onClick={() => onFilterChange(EMPTY_HISTORY_FILTER)}
          >
            清除
          </button>
        )}
      </div>

      <div
        className="history-scroll"
        ref={scrollRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        role="listbox"
        aria-label="提交历史"
        tabIndex={0}
      >
        {!total && <div className="history-empty">{loadingMore || hasMore ? '正在查找提交…' : emptyHint}</div>}
        <div className="history-spacer" style={{ height: total * COMMIT_ROW_H }}>
          {slice.map((row, i) => {
            const entry = entries[first + i]!;
            const refs = entry.refs.filter((ref) => ref.kind !== 'head');
            const isActive = entry.hash === selectedHash;
            return (
              <button
                key={row.hash}
                type="button"
                role="option"
                aria-selected={isActive}
                className={`commit-row ${isActive ? 'commit-row--active' : ''}`}
                style={{
                  top: (first + i) * COMMIT_ROW_H,
                  paddingLeft: 4,
                }}
                disabled={busy}
                onClick={() => onSelect(entry)}
              >
                <span className="commit-row__graph" style={{ width: lanes * LANE_W }}>
                  <CommitGraph row={row} lanes={lanes} rowHeight={COMMIT_ROW_H} active={isActive} />
                </span>
                <span className="commit-row__content">
                  <span className="commit-row__subject" title={entry.subject}>
                    {entry.subject}
                  </span>
                  <span className="commit-row__meta">
                    {refs.length > 0 && (
                      <span className="commit-row__refs" title={refs.map((ref) => ref.name).join(', ')}>
                        <span className={`ref-chip ref-chip--${refs[0]!.kind}`}>{refs[0]!.name}</span>
                        {refs.length > 1 && <small>+{refs.length - 1}</small>}
                      </span>
                    )}
                    <span className="commit-row__hash" title={entry.hash}>
                      {entry.shortHash}
                    </span>
                    <span className="commit-row__author" title={entry.author}>
                      {entry.author}
                    </span>
                    <span className="commit-row__date" title={formatAbsoluteTime(entry.date)}>
                      {formatRelativeTime(entry.date)}
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {active && (
          <div className="history-more">
            {total} 条匹配 · 已搜索 {allEntries.length} 条{hasMore ? '' : '（全部）'}
          </div>
        )}
        {hasMore && (
          <div className="history-more">
            <button type="button" className="btn btn-xs" disabled={busy || loadingMore} onClick={onLoadMore}>
              {loadingMore ? '加载中…' : active ? '继续搜索更早提交' : '加载更多提交'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
