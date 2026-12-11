/**
 * Split ratio between the list pane and the diff pane, shared by every tab.
 *
 * The proportion is a habit of the panel, not of a page: someone who gives the
 * diff more room in the changes tab expects the same split in the overview.
 * One value, three consumers.
 *
 * Persisted in `localStorage` rather than the plugin store on purpose — it is
 * a pure display preference with no back-end field, and a failed write must
 * never break the panel. Every read is defensive: a corrupted or absent value
 * falls back to the default instead of throwing.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'agy-git.split';
export const DEFAULT_SPLIT = 55;
export const MIN_SPLIT = 30;
export const MAX_SPLIT = 75;

export function clampSplit(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SPLIT;
  return Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, value));
}

export function readSplit(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULT_SPLIT;
    const parsed = Number.parseFloat(raw);
    return clampSplit(parsed);
  } catch {
    // Private mode, disabled storage, or a non-browser test environment.
    return DEFAULT_SPLIT;
  }
}

function writeSplit(value: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // A display preference that cannot be persisted is not an error worth a
    // toast: the value still applies for this session.
  }
}

export interface SplitController {
  /** Percentage of the container given to the list pane. */
  split: number;
  setSplit: (next: number) => void;
  /** Return to `DEFAULT_SPLIT`; wired to the handle's double-click. */
  resetSplit: () => void;
}

export function useSplit(): SplitController {
  // Memoised: the handle's drag callbacks depend on this object, and a fresh
  // object each render invalidated them mid-drag (the effect below the
  // listeners then tore the drag down on the very next pointermove).
  const [split, setSplitState] = useState<number>(DEFAULT_SPLIT);

  // Read once after mount: `readSplit` touches `window`, so it must not run
  // during the first render's initialiser on a server-side or test render.
  useEffect(() => {
    setSplitState(readSplit());
  }, []);

  const setSplit = useCallback((next: number) => {
    const clamped = clampSplit(next);
    setSplitState(clamped);
    writeSplit(clamped);
  }, []);

  const resetSplit = useCallback(() => {
    setSplitState(DEFAULT_SPLIT);
    writeSplit(DEFAULT_SPLIT);
  }, []);

  return useMemo(() => ({ split, setSplit, resetSplit }), [split, setSplit, resetSplit]);
}

/**
 * New ratio for a pointer position inside the container.
 *
 * `direction` names how the two panes are laid out, which decides the axis the
 * divider moves along:
 *
 *   'row'     panes side by side, divider moves horizontally → ratio from x
 *   'column'  panes stacked,       divider moves vertically   → ratio from y
 */
export function splitFromPointer(
  direction: 'row' | 'column',
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): number {
  if (direction === 'row') {
    if (rect.width <= 0) return DEFAULT_SPLIT;
    return clampSplit(((clientX - rect.left) / rect.width) * 100);
  }
  if (rect.height <= 0) return DEFAULT_SPLIT;
  return clampSplit(((clientY - rect.top) / rect.height) * 100);
}
