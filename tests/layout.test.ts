import { describe, expect, it } from 'vitest';
import { COMPACT_BP, WIDE_BP, modeOf, type PanelLayout } from '../src/ui/layout';

const at = (width: number): PanelLayout => ({ width, height: 800 });

describe('panel layout mode', () => {
  it('treats an unmeasured panel as narrow', () => {
    // The auxiliary pane (a narrow sidebar) is the primary mount; rendering two
    // panes in ~350px is visibly broken, while a wide mount showing one column
    // for a single frame is merely under-optimised. The layout effect measures
    // before paint, so this default is mostly a safety net.
    expect(modeOf({ width: 0, height: 0 })).toBe('narrow');
    expect(modeOf({ width: 0, height: 800 })).toBe('narrow');
  });

  it('splits wide above the wide breakpoint', () => {
    expect(modeOf(at(WIDE_BP))).toBe('stacked');
    expect(modeOf(at(WIDE_BP + 1))).toBe('wide');
    expect(modeOf(at(1200))).toBe('wide');
  });

  it('falls back below the compact breakpoint', () => {
    expect(modeOf(at(COMPACT_BP))).toBe('narrow');
    expect(modeOf(at(COMPACT_BP - 1))).toBe('narrow');
    expect(modeOf(at(320))).toBe('narrow');
  });

  it('keeps the stacked band between the breakpoints', () => {
    expect(modeOf(at(COMPACT_BP + 1))).toBe('stacked');
    expect(modeOf(at(700))).toBe('stacked');
  });

  it('walks the whole axis without a gap or an overlap', () => {
    // Every width in 0..1400 must land in exactly one mode, and the mode must
    // only ever move forward: narrow → stacked → wide.
    const order = { narrow: 0, stacked: 1, wide: 2 } as const;
    let previous = -1;
    for (let width = 0; width <= 1400; width += 1) {
      const mode = modeOf(at(width));
      const rank = order[mode];
      expect(rank).toBeGreaterThanOrEqual(previous);
      previous = rank;
    }
    expect(modeOf(at(1400))).toBe('wide');
  });
});

it('uses a drawer when a stacked diff would displace the list', () => {
  expect(modeOf({width: 680, height: 460})).toBe('narrow');
  expect(modeOf({width: 680, height: 750})).toBe('stacked');
});
