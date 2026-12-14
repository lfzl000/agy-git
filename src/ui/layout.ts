/**
 * Panel layout mode, measured from the panel's own container.
 *
 * The panel is an MCP App running inside a host iframe. There are two mounts
 * with different geometry — the auxiliary pane (narrow and tall) and the
 * global view (wide) — and the pane can be dragged narrower at any time. A
 * viewport media query measures the *host window* from inside the iframe, so
 * it cannot distinguish them; only measuring the container can.
 *
 * Three states, but only two are laid out:
 *
 *   wide    > WIDE_BP     list and diff side by side
 *   stacked WIDE_BP..COMPACT_BP, or unmeasured
 *           list above, diff below, one draggable split
 *   narrow  <= COMPACT_BP  the pre-existing single column + full-screen diff
 *           drawer, unchanged. A drill-in UI is a later step; the name says
 *           what it is so callers do not grow a dependency on "compact"
 *           meaning "the mobile treatment".
 */
import { useLayoutEffect, useState } from 'react';

export interface PanelLayout {
  /** Container width in CSS px. `0` means "not measured yet". */
  width: number;
  /** Container height in CSS px. `0` means "not measured yet". */
  height: number;
}

export type PanelMode = 'wide' | 'stacked' | 'narrow';

/** At or below this width the two-pane layouts cannot show a usable diff. */
export const COMPACT_BP = 620;
/** Above this width both panes fit their minimums comfortably. */
export const WIDE_BP = 760;

/** Widths are quantised to this step so a sidebar drag does not re-render on
 *  every pointer move for a sub-pixel change. */
const QUANTUM_PX = 8;

export function modeOf(layout: PanelLayout): PanelMode {
  // Unmeasured falls back with the narrow band, not the middle one. The
  // auxiliary pane — a narrow sidebar — is the primary mount, and rendering
  // two panes side by side in ~350px is visibly broken, while a wide mount
  // showing a single column for one frame only looks under-optimised. It also
  // keeps the mode monotonic along the width axis: if 0 read "stacked", the
  // sequence 0 → stacked, 1 → narrow would step backwards.
  if (layout.width > WIDE_BP) return 'wide';
  if (layout.width > COMPACT_BP && layout.height >= 700) return 'stacked';
  return 'narrow';
}

function quantise(px: number): number {
  if (px <= 0) return 0;
  return Math.max(QUANTUM_PX, Math.round(px / QUANTUM_PX) * QUANTUM_PX);
}

/**
 * Observe an element's size. The first measurement lands in a layout effect,
 * so the first paint already has the real mode instead of rendering the
 * unmeasured default and reflowing once.
 *
 * ResizeObserver callbacks run outside React's batching, so each callback is
 * wrapped in a state update that only fires when the quantised size actually
 * changed.
 */
export function usePanelLayout(element: HTMLElement | null): PanelLayout {
  const [layout, setLayout] = useState<PanelLayout>({ width: 0, height: 0 });

  useLayoutEffect(() => {
    if (!element) return;

    const measure = () => {
      const width = quantise(element.clientWidth);
      const height = quantise(element.clientHeight);
      setLayout((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };

    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return layout;
}
