import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPLIT,
  MAX_SPLIT,
  MIN_SPLIT,
  clampSplit,
  splitFromPointer,
} from '../src/ui/split';

const rect = { left: 100, top: 50, width: 400, height: 800 };

describe('split ratio', () => {
  it('clamps into the allowed band', () => {
    expect(clampSplit(0)).toBe(MIN_SPLIT);
    expect(clampSplit(-40)).toBe(MIN_SPLIT);
    expect(clampSplit(100)).toBe(MAX_SPLIT);
    expect(clampSplit(55)).toBe(55);
  });

  it('falls back to the default for any non-finite value', () => {
    // A corrupted localStorage entry parses to NaN and must not poison layout.
    // Infinity is treated the same way rather than clamped to a limit: it can
    // only come from corruption too, and the default is the honest answer.
    expect(clampSplit(Number.NaN)).toBe(DEFAULT_SPLIT);
    expect(clampSplit(Number.POSITIVE_INFINITY)).toBe(DEFAULT_SPLIT);
    expect(clampSplit(Number.NEGATIVE_INFINITY)).toBe(DEFAULT_SPLIT);
  });

  it('measures a side-by-side layout on the x axis', () => {
    // Halfway across the container.
    expect(splitFromPointer('row', 300, 0, rect)).toBe(50);
    // A quarter in.
    expect(splitFromPointer('row', 200, 0, rect)).toBe(30); // clamped from 25
    // Moving y must not matter for a row.
    expect(splitFromPointer('row', 300, 999, rect)).toBe(50);
  });

  it('measures a stacked layout on the y axis', () => {
    // Halfway down.
    expect(splitFromPointer('column', 0, 450, rect)).toBe(50);
    // Moving x must not matter for a column.
    expect(splitFromPointer('column', 999, 450, rect)).toBe(50);
  });

  it('clamps a pointer that leaves the container', () => {
    expect(splitFromPointer('row', -500, 0, rect)).toBe(MIN_SPLIT);
    expect(splitFromPointer('row', 5000, 0, rect)).toBe(MAX_SPLIT);
    expect(splitFromPointer('column', 0, 5000, rect)).toBe(MAX_SPLIT);
  });

  it('does not divide by a collapsed container', () => {
    expect(splitFromPointer('row', 10, 10, { ...rect, width: 0 })).toBe(DEFAULT_SPLIT);
    expect(splitFromPointer('column', 10, 10, { ...rect, height: 0 })).toBe(DEFAULT_SPLIT);
  });
});
