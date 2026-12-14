import React, { useEffect, useMemo, useRef, useState } from 'react';
import { parseDiff } from '../diff';
import { Icon } from './Icon';

export function DiffBody({ diffText, loading }: { diffText: string; loading: boolean }) {
  const rows = useMemo(() => parseDiff(diffText), [diffText]);
  const [folded, setFolded] = useState(new Set<number>());
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const active = useRef<HTMLElement>(null);
  const matches = useMemo(() => {
    const needle = query.toLowerCase();
    return needle ? rows.flatMap((row, i) => (row.text.toLowerCase().includes(needle) ? [i] : [])) : [];
  }, [rows, query]);
  const jump = (delta: number) => {
    if (matches.length) setIndex((i) => (i + delta + matches.length) % matches.length);
  };
  useEffect(() => {
    setFolded(new Set());
    setIndex(0);
    setQuery('');
  }, [diffText]);
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }, [query, index, matches]);
  useEffect(() => {
    const find = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && search.current) {
        e.preventDefault();
        search.current.select();
      }
    };
    window.addEventListener('keydown', find);
    return () => window.removeEventListener('keydown', find);
  }, []);
  if (loading) return <div className="diff-placeholder">正在加载差异…</div>;
  if (!diffText) return <div className="diff-placeholder">此侧没有差异</div>;
  return (
    <>
      <div className="diff-search">
        <input
          ref={search}
          className="history-search"
          type="search"
          placeholder="查找差异"
          aria-label="查找差异"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') jump(e.shiftKey ? -1 : 1);
            if (e.key === 'Escape' && query) {
              e.preventDefault();
              setQuery('');
            }
          }}
        />
        {query && (
          <span role="status">
            {matches.length ? index + 1 : 0}/{matches.length} 行
          </span>
        )}
        <button type="button" className="btn btn-xs" disabled={!matches.length} onClick={() => jump(-1)}>
          上一个
        </button>
        <button type="button" className="btn btn-xs" disabled={!matches.length} onClick={() => jump(1)}>
          下一个
        </button>
      </div>
      <div className="diff-content" tabIndex={0}>
        {rows.map((row, i) => {
          const collapsed = folded.has(row.hunk) && !query;
          const pos = query ? row.text.toLowerCase().indexOf(query.toLowerCase()) : -1;
          const selected = i === matches[index];
          const content =
            pos < 0 ? (
              row.text
            ) : (
              <>
                {row.text.slice(0, pos)}
                <mark ref={selected ? active : undefined}>{row.text.slice(pos, pos + query.length)}</mark>
                {row.text.slice(pos + query.length)}
              </>
            );
          if (row.kind === 'hunk')
            return (
              <button
                key={i}
                type="button"
                className="diff-line hunk"
                data-match={selected}
                aria-expanded={!collapsed}
                disabled={!!query}
                onClick={() =>
                  setFolded((prev) => {
                    const next = new Set(prev);
                    if (collapsed) next.delete(row.hunk);
                    else next.add(row.hunk);
                    return next;
                  })
                }
              >
                <Icon name={collapsed ? 'chevron-right' : 'chevron-down'} /> {content}
              </button>
            );
          if (collapsed) return null;
          return (
            <div
              key={i}
              className={
                row.kind === 'add'
                  ? 'diff-line add'
                  : row.kind === 'del'
                    ? 'diff-line del'
                    : row.kind === 'meta'
                      ? 'diff-line meta'
                      : 'diff-line'
              }
              data-match={selected}
            >
              <span className="diff-numbers" aria-hidden="true">
                <span>{row.oldLine}</span>
                <span>{row.newLine}</span>
              </span>
              {content}
            </div>
          );
        })}
      </div>
    </>
  );
}
