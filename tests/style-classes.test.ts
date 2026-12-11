import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findClassDrift } from '../scripts/check-style-classes.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('stylesheet / component class contract', () => {
  it('renders no class the stylesheet does not define', () => {
    const { missingInCss } = findClassDrift(REPO_ROOT);
    expect(
      missingInCss,
      'These classes are rendered by a component but have no CSS rule, so the ' +
        'element is silently unstyled (a scroll container loses flex:1 and ' +
        'clips its content; a row action cluster loses its gap and wraps).',
    ).toEqual([]);
  });

  it('defines no CSS rule no component renders', () => {
    const { unusedInCss } = findClassDrift(REPO_ROOT);
    expect(
      unusedInCss,
      'These selectors match nothing: they make the stylesheet look complete ' +
        'while covering no element. Remove them, or fix the component that ' +
        'should have used them.',
    ).toEqual([]);
  });

  it('finds both sides of the contract', () => {
    const { cssClasses, usedClasses } = findClassDrift(REPO_ROOT);
    // Guards the collector itself: a regex regression that returns empty sets
    // would make both assertions above pass vacuously.
    expect(cssClasses.size).toBeGreaterThan(40);
    expect(usedClasses.size).toBeGreaterThan(40);
    expect(usedClasses.has('tab-btn')).toBe(true);
    expect(cssClasses.has('main-body')).toBe(true);
    expect(cssClasses.has('diff-overlay')).toBe(true);
    expect(usedClasses.has('row-actions')).toBe(true);
  });
});
