import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HANDLE = fs.readFileSync(path.join(ROOT, 'src/ui/components/SplitHandle.tsx'), 'utf8');
const SPLIT = fs.readFileSync(path.join(ROOT, 'src/ui/split.ts'), 'utf8');

/**
 * These are wiring contracts, not behaviour tests: the browser run is what
 * proves the divider follows the pointer. What regressed before was a
 * dependency-level mistake that no pure function could catch — the drag
 * callbacks were rebuilt from the ratio they produce, so React tore the
 * listeners down mid-drag and the divider stopped after one pixel.
 */
describe('split handle wiring', () => {
  it('does not depend on the whole split controller in the drag callbacks', () => {
    // Reading `split.setSplit` into a local and depending only on that keeps
    // the callbacks stable while the ratio changes underneath them.
    expect(HANDLE).toMatch(/const applySplit = split\.setSplit/);
    expect(HANDLE).toMatch(/\[direction, applySplit\]/);
    // A dependency on `split` itself is the bug.
    expect(HANDLE).not.toMatch(/\},\s*\[[^\]]*\bsplit\b[^\]]*\]\)/);
  });

  it('tears the drag down through a detach ref, not a self-referencing callback', () => {
    // `endDrag` used to remove itself from inside itself, which means the
    // useCallback can never memoise; the mount effect then re-ran on every
    // render and cancelled the in-flight drag.
    expect(HANDLE).toMatch(/detachRef\.current\?\.\(\)/);
    expect(HANDLE).not.toMatch(/removeEventListener\('pointerup', endDrag\)/);
  });

  it('memoises the controller returned by useSplit', () => {
    expect(SPLIT).toMatch(/useMemo\(\(\) => \(\{ split, setSplit, resetSplit \}\)/);
  });

  it('applies the resize cursor to descendants, not just the body', () => {
    // `body { cursor }` loses to every element that sets its own cursor; the
    // descendant rule is what makes the pointer readable during a drag.
    const css = fs.readFileSync(path.join(ROOT, 'src/ui/styles.css'), 'utf8');
    expect(css).toMatch(/body\.splitting \*/);
    expect(css).toMatch(/cursor: col-resize !important/);
  });
});
