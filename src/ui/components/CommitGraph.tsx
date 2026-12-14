/**
 * The commit graph gutter: one SVG per history row, sized to the row.
 *
 * Per-row SVGs (rather than one tall SVG) keep the drawing in step with the
 * virtualised list: a row that is not mounted costs nothing, and a row that
 * scrolls in carries its own lines, so there is no scroll-synced overlay to
 * re-position.
 */
import React from 'react';
import { GRAPH_COLORS, LANE_W, laneX, type GraphRow } from '../graph';

export interface CommitGraphProps {
  row: GraphRow;
  /** Lane count for the whole list, so every row has the same gutter width. */
  lanes: number;
  /** Row height in px. The dot sits in the middle; lines span the full row. */
  rowHeight: number;
  active: boolean;
}

const DOT_R = 4;

function edgePath(
  fromLane: number,
  toLane: number,
  kind: 'into' | 'out' | 'pass',
  height: number,
): string {
  const x1 = laneX(fromLane);
  const x2 = laneX(toLane);
  const mid = height / 2;
  if (kind === 'pass') {
    return x1 === x2 ? `M ${x1} 0 L ${x2} ${height}` : `M ${x1} 0 C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${height}`;
  }
  if (kind === 'into') {
    return x1 === x2 ? `M ${x1} 0 L ${x2} ${mid}` : `M ${x1} 0 C ${x1} ${mid * 0.6}, ${x2} ${mid * 0.4}, ${x2} ${mid}`;
  }
  return x1 === x2
    ? `M ${x1} ${mid} L ${x2} ${height}`
    : `M ${x1} ${mid} C ${x1} ${mid + (height - mid) * 0.4}, ${x2} ${mid + (height - mid) * 0.6}, ${x2} ${height}`;
}

export function CommitGraph({ row, lanes, rowHeight, active }: CommitGraphProps) {
  const width = Math.max(1, lanes) * LANE_W;
  const mid = rowHeight / 2;
  return (
    <svg
      className="commit-graph"
      width={width}
      height={rowHeight}
      preserveAspectRatio="none"
      viewBox={`0 0 ${width} ${rowHeight}`}
      aria-hidden="true"
      focusable="false"
    >
      {row.edges.map((edge, i) => (
        <path
          key={`${edge.kind}:${edge.fromLane}:${edge.toLane}:${i}`}
          d={edgePath(edge.fromLane, edge.toLane, edge.kind, rowHeight)}
          className={`commit-graph__edge commit-graph__edge--${edge.kind}`}
          style={{ stroke: `var(--graph-${(edge.color % GRAPH_COLORS) + 1})` }}
        />
      ))}
      {row.boundary && (
        // The lane's parent is not loaded: a short dashed stub says "continues
        // off-screen" instead of pretending the branch was born here.
        <line
          x1={laneX(row.lane)}
          y1={mid}
          x2={laneX(row.lane)}
          y2={rowHeight}
          className="commit-graph__edge commit-graph__edge--boundary"
          style={{ stroke: `var(--graph-${(row.color % GRAPH_COLORS) + 1})` }}
        />
      )}
      <circle
        cx={laneX(row.lane)}
        cy={mid}
        r={active ? DOT_R + 1 : DOT_R}
        className={`commit-graph__dot ${row.merge ? 'commit-graph__dot--merge' : ''} ${
          active ? 'commit-graph__dot--active' : ''
        }`}
        style={{ stroke: `var(--graph-${(row.color % GRAPH_COLORS) + 1})` }}
      />
    </svg>
  );
}
