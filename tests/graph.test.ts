import { describe, expect, it } from 'vitest';
import { GRAPH_COLORS, graphWidth, laneX, layoutGraph, type GraphCommit } from '../src/ui/graph';

const c = (hash: string, ...parents: string[]): GraphCommit => ({ hash, parents });

describe('commit graph lanes', () => {
  it('keeps a linear history in one lane', () => {
    const rows = layoutGraph([c('c3', 'c2'), c('c2', 'c1'), c('c1')]);
    expect(rows.map((row) => row.lane)).toEqual([0, 0, 0]);
    expect(rows.map((row) => row.merge)).toEqual([false, false, false]);
    // The newest commit is a tip: no line above its dot.
    expect(rows[0]?.edges.filter((edge) => edge.kind === 'into')).toHaveLength(0);
    // The root commit closes its lane: no line below either.
    expect(rows[2]?.edges.filter((edge) => edge.kind === 'out')).toHaveLength(0);
  });

  it('opens a second lane for a merge and joins it at the ancestor', () => {
    //   m (m1, f1)
    //   f1 (base)     ← fetched second so it stays in its own lane
    //   m1 (base)
    //   base
    const rows = layoutGraph([c('m', 'm1', 'f1'), c('f1', 'base'), c('m1', 'base'), c('base')]);
    const mergeRow = rows[0]!;
    expect(mergeRow.merge).toBe(true);
    // One lane continues the first parent, the other opens for the second.
    expect(mergeRow.edges.filter((edge) => edge.kind === 'out')).toHaveLength(2);
    // The merge's parallel lanes meet at the shared ancestor.
    const baseRow = rows[3]!;
    expect(baseRow.edges.some((edge) => edge.kind === 'into' && edge.fromLane !== edge.toLane)).toBe(
      true,
    );
  });

  it('gives every lane a palette colour', () => {
    const rows = layoutGraph([
      c('m', 'a', 'b'),
      c('a', 'root'),
      c('b', 'root'),
      c('root'),
    ]);
    for (const row of rows) {
      expect(row.color).toBeGreaterThanOrEqual(0);
      for (const edge of row.edges) expect(edge.color).toBeGreaterThanOrEqual(0);
    }
    expect(graphWidth(rows)).toBeGreaterThanOrEqual(2);
    expect(GRAPH_COLORS).toBeGreaterThan(1);
  });

  it('stubs a parent that is outside the loaded window', () => {
    // `old` is not in the list: the lane must close instead of running to the
    // bottom of the list forever.
    const rows = layoutGraph([c('new', 'old')]);
    expect(rows[0]?.boundary).toBe(true);
    expect(rows[0]?.edges.filter((edge) => edge.kind === 'out')).toHaveLength(0);
  });

  it('draws a pass-through edge for a lane it is not touching', () => {
    const rows = layoutGraph([
      c('m', 'a', 'b'),
      c('a', 'x'),
      c('b', 'x'),
      c('x'),
    ]);
    // The merge keeps two lanes open; the row between them carries a crossing.
    const middle = rows[1]!;
    expect(middle.edges.some((edge) => edge.kind === 'pass')).toBe(true);
  });

  it('ranks lanes left to right and spaces them by one lane step', () => {
    expect(laneX(0)).toBeLessThan(laneX(1));
    expect(laneX(1) - laneX(0)).toBe(laneX(2) - laneX(1));
  });

  it('handles an empty history', () => {
    expect(layoutGraph([])).toEqual([]);
    expect(graphWidth([])).toBe(1);
  });
});
