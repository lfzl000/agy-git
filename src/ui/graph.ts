/**
 * Commit-graph lane layout.
 *
 * Pure function: given commits in the order `git log` returns them (newest
 * first, each carrying its full parent hashes), assign every commit a lane and
 * work out which lines cross each row. The SVG layer in `HistoryList` draws
 * what this returns, so the geometry is testable without a DOM.
 *
 * The style is "parallel" rather than `git log --graph`'s compact form: a
 * merge's first parent keeps its own lane, so two branches stay visually apart
 * until they actually meet at the shared ancestor. That matches what the
 * overview's right pane shows — this commit against ITS first parent — while a
 * compacted trunk would suggest a linear history that is not there.
 */

export interface GraphCommit {
  hash: string;
  parents: readonly string[];
}

export interface GraphEdge {
  /** Lane the line sits in at the top of the row. */
  fromLane: number;
  /** Lane it sits in at the bottom of the row. */
  toLane: number;
  /** Palette index; a lane keeps one colour for its whole run. */
  color: number;
  /**
   * `into` runs from the top of the row down to this commit's dot, `out` from
   * the dot to the bottom, `pass` straight through the whole row. Splitting
   * them at the dot keeps a lane from trailing past its last commit.
   */
  kind: 'into' | 'out' | 'pass';
}

export interface GraphRow {
  hash: string;
  lane: number;
  color: number;
  edges: GraphEdge[];
  merge: boolean;
  /** A parent that is not in the loaded window: drawn as a short stub. */
  boundary: boolean;
}

/** Palette size; the lane colours live in `styles.css` as `--graph-1..6`. */
export const GRAPH_COLORS = 6;

/** Horizontal distance between lanes, in CSS px. Mirrored by `.commit-graph`. */
export const LANE_W = 12;

/**
 * Assign lanes.
 *
 * `lanes[i]` is the commit hash lane `i` is currently waiting to place, i.e.
 * the child of the next commit that belongs there. Walking newest → oldest, a
 * commit joins the lane already waiting for it (or opens a new one), its first
 * parent continues that lane, and every extra parent opens or joins another.
 */
export function layoutGraph(commits: readonly GraphCommit[]): GraphRow[] {
  let lanes: (string | null)[] = [];
  let laneColor: (number | null)[] = [];
  const freed: number[] = [];
  let nextColor = 0;
  const rows: GraphRow[] = [];
  const known = new Set(commits.map((commit) => commit.hash));

  const openColor = (): number => {
    if (freed.length === 0) return nextColor++;
    freed.sort((a, b) => a - b);
    return freed.shift()!;
  };
  const freeColor = (color: number | null): void => {
    if (color !== null && !freed.includes(color)) freed.push(color);
  };
  const openLane = (hash: string): number => {
    let lane = lanes.indexOf(null);
    if (lane === -1) {
      lane = lanes.length;
      lanes.push(null);
      laneColor.push(null);
    }
    lanes[lane] = hash;
    laneColor[lane] = openColor();
    return lane;
  };

  for (const commit of commits) {
    const awaited = lanes.indexOf(commit.hash);
    const isTip = awaited === -1;
    const lane = isTip ? openLane(commit.hash) : awaited;
    const color = laneColor[lane]!;
    const before = lanes.slice();
    const beforeColor = laneColor.slice();

    // Several lanes can await one commit (a shared ancestor). The first one
    // keeps it; the rest converge into it, which is what draws the join.
    for (let i = 0; i < lanes.length; i += 1) {
      if (i !== lane && lanes[i] === commit.hash) {
        freeColor(laneColor[i]);
        lanes[i] = null;
        laneColor[i] = null;
      }
    }

    let continuation: number | null = null;
    const extraLanes: number[] = [];

    if (commit.parents.length === 0) {
      freeColor(laneColor[lane]);
      lanes[lane] = null;
      laneColor[lane] = null;
    } else {
      const first = commit.parents[0];
      if (known.has(first)) {
        // A parent outside the loaded window leaves the lane closed with a
        // stub, instead of a line running to the bottom of the list forever.
        lanes[lane] = first;
        continuation = lane;
      } else {
        freeColor(laneColor[lane]);
        lanes[lane] = null;
        laneColor[lane] = null;
      }
      for (let p = 1; p < commit.parents.length; p += 1) {
        const parent = commit.parents[p];
        if (!known.has(parent)) continue;
        const existing = lanes.findIndex((h, i) => h === parent && i !== lane);
        extraLanes.push(existing === -1 ? openLane(parent) : existing);
      }
    }

    const edges: GraphEdge[] = [];
    for (let i = 0; i < before.length; i += 1) {
      const awaitedHash = before[i];
      if (awaitedHash === null) continue;
      if (awaitedHash === commit.hash) {
        // A tip has no line above its dot: the lane was created for it.
        if (i === lane && isTip) continue;
        edges.push({ fromLane: i, toLane: lane, color: beforeColor[i]!, kind: 'into' });
        continue;
      }
      if (i === lane) continue; // the continuation draws as an `out` edge
      edges.push({ fromLane: i, toLane: i, color: beforeColor[i]!, kind: 'pass' });
    }

    if (continuation !== null) {
      edges.push({ fromLane: lane, toLane: continuation, color, kind: 'out' });
    }
    for (const extra of extraLanes) {
      edges.push({ fromLane: lane, toLane: extra, color: laneColor[extra]!, kind: 'out' });
    }

    const boundary =
      commit.parents.length > 0 && continuation === null && extraLanes.length === 0;

    rows.push({ hash: commit.hash, lane, color, edges, merge: commit.parents.length > 1, boundary });
  }

  return rows;
}

/** Lane count across every row, for sizing the graph gutter. */
export function graphWidth(rows: readonly GraphRow[]): number {
  let max = 1;
  for (const row of rows) {
    max = Math.max(max, row.lane + 1);
    for (const edge of row.edges) {
      max = Math.max(max, edge.fromLane + 1, edge.toLane + 1);
    }
  }
  return max;
}

/** Lane centre in px from the left edge of the graph gutter. */
export function laneX(lane: number): number {
  return lane * LANE_W + LANE_W / 2;
}
