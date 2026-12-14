import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = fs.readFileSync(path.join(ROOT, 'src/ui/App.tsx'), 'utf8');
const REF_COLUMN = fs.readFileSync(path.join(ROOT, 'src/ui/components/RefColumn.tsx'), 'utf8');
const HISTORY = fs.readFileSync(path.join(ROOT, 'src/ui/components/HistoryList.tsx'), 'utf8');
const OVERVIEW = fs.readFileSync(path.join(ROOT, 'src/ui/components/OverviewTab.tsx'), 'utf8');

/**
 * Wiring contracts for the overview. Each of these pins a mistake that does not
 * fail a typecheck and does not throw at runtime — it just renders the wrong
 * thing (a duplicate row, a diff pane that never appears, two branches drawn on
 * top of each other), which is exactly the class of bug the class-name gate was
 * built for.
 */
describe('overview wiring', () => {
  it('renders the overview outside the changes Workspace', () => {
    // The overview brings its own three columns. Nesting it in the list+diff
    // Workspace would give it a fourth column and a second scroll container.
    expect(APP).toMatch(/activeTab === 'overview' \? \(\s*overviewNode/);
    expect(APP).not.toMatch(/<Workspace[\s\S]{0,2000}\{overviewNode\}/);
  });

  it('never puts the same branch on screen twice', () => {
    // There used to be a synthetic HEAD row above the branch list, so the
    // checked-out branch appeared twice with the same name.
    expect(REF_COLUMN).not.toMatch(/ref-row--head/);
    expect(REF_COLUMN).toMatch(/selectedRef === null && row\.current/);
  });

  it('does not auto-open a working-tree diff while the overview is showing', () => {
    // The overview owns no diff pane; its file rows open the overlay viewer.
    // The changes tab's "selection with no diff beside it looks like a bug"
    // effect must not fire for a tab that has no pane to fill.
    const effect = APP.slice(APP.indexOf('const autoDiffForRef'));
    expect(effect.slice(0, 900)).toMatch(/if \(activeTab !== 'changes'\) return;/);
  });

  it('gives the commit file diff its own stale-response token', () => {
    // Sharing the summary's token meant opening a commit file cancelled the
    // summary request for the commit it belongs to.
    expect(APP).toMatch(/const commitDiffSeqRef = useRef\(0\)/);
    const handler = APP.slice(APP.indexOf('const handleOpenCommitFile'));
    expect(handler.slice(0, 1600)).toMatch(/commitDiffSeqRef\.current !== seq/);
  });

  it('shows the commit file diff as an overlay even in a two-pane layout', () => {
    expect(APP).toMatch(/mode === 'narrow' \|\| diffDrawer\.overlay/);
    // A commit diff has no staged/worktree sides to switch between.
    expect(APP).toMatch(/canToggleStaged=\{Boolean\(diffDrawer\.filePath\) && !diffDrawer\.overlay && mixedDiff\}/);
  });

  it('draws every lane instead of clamping the gutter', () => {
    // Clamping the lane count to the palette size stacked branches on top of
    // each other; only the colour index may wrap.
    expect(HISTORY).toMatch(/const lanes = useMemo\(\(\) => graphWidth\(rows\), \[rows\]\)/);
    expect(HISTORY).not.toMatch(/Math\.min\(graphWidth/);
  });

  it('folds the stacked layout into two bands', () => {
    // Three side-by-side columns at ~700px leave each around 230px.
    expect(OVERVIEW).toMatch(/overview overview--stacked/);
    expect(OVERVIEW).toMatch(/overview__band/);
  });

  it('keeps the selection across a refresh that still contains it', () => {
    // The auto-select effect must not steal the selection back to the newest
    // commit every time a page loads.
    expect(APP).toMatch(
      /if \(selectedRef && filteredEntries\.some\(\(entry\) => entry\.hash === selectedRef\)\) return;/,
    );
  });

  it('keeps the inline create-branch card compact with an explicit cancel control', () => {
    const styles = fs.readFileSync(path.join(ROOT, 'src/ui/styles.css'), 'utf8');
    // `.inline-form` lives inside column-flex containers (StashDialog / RefColumn);
    // giving it `flex: 1` stretched the create-branch form across half the column.
    const inlineFormRule = styles.match(/\.inline-form\s*\{[^}]*\}/)?.[0] ?? '';
    expect(inlineFormRule).not.toMatch(/\bflex\s*:\s*1\b/);
    const createRule = styles.match(/\.ref-column__create\s*\{[^}]*\}/)?.[0] ?? '';
    expect(createRule).toMatch(/\bflex\s*:\s*none\b/);

    // Explicit cancel affordances: toggle button switches to close icon, form has
    // a dedicated Cancel button, and Escape closes the form.
    expect(REF_COLUMN).toMatch(/name=\{creating \? 'close' : 'plus'\}/);
    expect(REF_COLUMN).toMatch(/t\.common\.cancel/);
    expect(REF_COLUMN).toMatch(/event\.key === 'Escape'/);
  });

  it('guards local branch deletion behind confirmation and clears followedRef when deleted', () => {
    // Only non-current local branches offer the delete trigger.
    expect(REF_COLUMN).toMatch(/row\.kind === 'branch' && \([\s\S]{0,400}onDeleteBranch\(row\.name\)/);
    // Deletion opens DeleteBranchDialog and sends confirm: true on submission.
    expect(APP).toContain('<DeleteBranchDialog');
    expect(APP).toMatch(/action:\s*'delete'[\s\S]{0,160}confirm:\s*true/);
    expect(APP).toMatch(/followedRef\?\.kind === 'branch' && followedRef\.name === targetName/);
  });
});
