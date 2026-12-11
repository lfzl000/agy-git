import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = fs.readFileSync(path.join(ROOT, 'src/ui/App.tsx'), 'utf8');
const PAGE = fs.readFileSync(path.join(ROOT, 'src/ui/components/ChangesPage.tsx'), 'utf8');

/**
 * The changes page used to render its files twice: a session grouping and a
 * status grouping describe the same files, so mounting both put every path on
 * screen two times. It also stacked four framed group cards in the panel's one
 * scroll area, which pushed the commit box off screen.
 *
 * These are wiring contracts: they do not fail a typecheck and nothing throws
 * at runtime — the panel just renders the wrong thing, which is the class of
 * bug a screenshot catches and a unit test otherwise would not.
 */
describe('changes page renders one list', () => {
  it('chooses session or status grouping with a single either/or value', () => {
    // One expression decides the grouping; there is no second list mounted
    // beside it that could drift back into a duplicate view.
    expect(APP).toMatch(/hasSessionAttribution\s*\?\s*groupSessions\(/);
    expect(APP).toMatch(/:\s*groupChanges\(/);
  });

  it('mounts exactly one ChangeList', () => {
    expect(PAGE.match(/<ChangeList\b/g) ?? []).toHaveLength(1);
  });

  it('wires the grouping through a single prop, not two components', () => {
    expect(PAGE).toMatch(/groups=\{props\.groups\}/);
    expect(PAGE).not.toMatch(/<SessionsTab|<ChangesTab/);
  });

  it('keeps the commit box out of the scrolling list region', () => {
    // A commit box inside the list's scrollport is only reachable after
    // scrolling past every row. It is the page's footer instead.
    const listRegion = PAGE.slice(PAGE.indexOf('changes-page__list'));
    const commitAfterList = listRegion.indexOf('<CommitBox');
    const listClose = listRegion.indexOf('</div>');
    expect(commitAfterList).toBeGreaterThan(listClose);
  });

  it('no longer imports the two components it replaced', () => {
    // A leftover import is how a "deleted" component quietly comes back.
    expect(APP).not.toMatch(/from '\.\/components\/(ChangesTab|SessionsTab)'/);
    expect(fs.existsSync(path.join(ROOT, 'src/ui/components/ChangesTab.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, 'src/ui/components/SessionsTab.tsx'))).toBe(false);
  });

  it('does not open a native confirm for a bulk discard', () => {
    // A sandboxed host iframe may refuse to open a modal, where `confirm()`
    // returns false without telling anyone: the button would just look dead.
    expect(APP).not.toMatch(/window\.confirm/);
    expect(APP).toMatch(/<DiscardDialog/);
    expect(fs.existsSync(path.join(ROOT, 'src/ui/components/DiscardDialog.tsx'))).toBe(true);
  });

  it('renders the stats bar above the list and the tools inside it', () => {
    const statsAt = PAGE.indexOf('<ChangeStatsBar');
    const listAt = PAGE.indexOf('changes-page__list');
    expect(statsAt).toBeGreaterThan(-1);
    expect(statsAt).toBeLessThan(listAt);
    // The tools ride at the bar's tail: a second stacked toolbar above the
    // list costs a whole row of height for six icon buttons.
    expect(PAGE).toMatch(/<ChangeStatsBar[\s\S]{0,400}<ChangeToolbar/);
  });
});
