import React from 'react';

/**
 * One rendered diff line.
 *
 * Shared by the full-screen drawer (narrow layout) and the inline diff pane
 * (wide / stacked), so both presentations agree on what a line looks like.
 * The parser behind `lineClass` is deliberately shallow — it classifies by
 * leading character — and is replaced by the structured parser in a later
 * step; keeping it in one place means that replacement lands once.
 */
export function lineClass(line: string): string {
  if (
    line.startsWith('+++') ||
    line.startsWith('---') ||
    line.startsWith('diff ') ||
    line.startsWith('index ') ||
    line.startsWith('new file') ||
    line.startsWith('deleted file') ||
    line.startsWith('\\ No newline')
  ) {
    return 'diff-line meta';
  }
  if (line.startsWith('@@')) return 'diff-line hunk';
  if (line.startsWith('+')) return 'diff-line add';
  if (line.startsWith('-')) return 'diff-line del';
  return 'diff-line';
}

export interface DiffBodyProps {
  diffText: string;
  loading: boolean;
}

export function DiffBody({ diffText, loading }: DiffBodyProps) {
  if (loading) {
    return <div className="diff-placeholder">正在加载 Diff…</div>;
  }
  if (!diffText) {
    return <div className="diff-placeholder">选择一个文件查看差异</div>;
  }
  const lines = diffText.split(/\r?\n/);
  return (
    <pre className="diff-content">
      {lines.map((line, i) => (
        <div key={i} className={lineClass(line)}>
          {line || ' '}
        </div>
      ))}
    </pre>
  );
}
