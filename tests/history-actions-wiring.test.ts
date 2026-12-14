import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = fs.readFileSync(path.join(ROOT, 'src/ui/App.tsx'), 'utf8');
const ACTIONS = fs.readFileSync(path.join(ROOT, 'src/ui/components/HistoryActions.tsx'), 'utf8');
const DETAIL = fs.readFileSync(path.join(ROOT, 'src/ui/components/CommitDetail.tsx'), 'utf8');
const OVERVIEW = fs.readFileSync(path.join(ROOT, 'src/ui/components/OverviewTab.tsx'), 'utf8');
const TOOLS = fs.readFileSync(path.join(ROOT, 'src/server/tools.ts'), 'utf8');

/**
 * Wiring contracts for the destructive history actions.
 *
 * Every assertion here pins a mistake that would still typecheck and still
 * render — it would just perform a destructive write with less care than the
 * UI claims. That is the failure mode worth a test: a reset that discards work
 * without showing what it discarded, or a revert that quietly folds unrelated
 * staged files into its commit.
 */
describe('history action wiring', () => {
  it('never fires a destructive action from a bare row click', () => {
    // The row selects; only the action bar opens a confirmation.
    expect(OVERVIEW).toMatch(/onRevert=\{props\.onRevertCommit\}/);
    expect(APP).toMatch(/onRevertCommit=\{\(\) => void openActionDialog\('revert'\)\}/);
    // Each action goes through openActionDialog, which sets the dialog state.
    for (const action of ['revert', 'reset', 'tag']) {
      expect(APP).toContain(`openActionDialog('${action}')`);
    }
  });

  it('loads the loss list before a hard reset can be confirmed', () => {
    expect(APP).toMatch(/app_preview_reset/);
    expect(APP).toMatch(/setResetPreview/);
    // The confirm button is disabled while the preview is in flight, so a
    // "no files will be lost" claim can never be shown before it is known.
    // Unknown is not permission: a failed preview keeps the button disabled.
    expect(ACTIONS).toMatch(
      /const hardBlocked = mode === 'hard' && \(previewLoading \|\| lostFiles === null \|\| collisions.length > 0\)/,
    );
    expect(ACTIONS).toMatch(/disabled=\{busy \|\| hardBlocked\}/);
  });

  it('sends confirm flags so the tools cannot run unprompted', () => {
    expect(APP).toMatch(/app_revert_commit[\s\S]{0,200}confirm: true/);
    expect(APP).toMatch(/app_reset_commit[\s\S]{0,260}confirm: true/);
    expect(APP).toMatch(/app_create_tag[\s\S]{0,220}confirm: true/);
    // A hard reset carries the second flag the server requires.
    expect(APP).toMatch(/mode === 'hard' \? \{ confirmHard: true \}/);
  });

  it('refuses a revert on a merge commit in the UI, not only in git', () => {
    expect(DETAIL).toMatch(/disabled=\{busy \|\| isMerge\}/);
    expect(OVERVIEW).toMatch(/entry\?\.parents\.length \?\? 0\) > 1/);
  });

  it('refreshes both the panel and the history page after a write', () => {
    // A revert moves HEAD; a reset can change the branch and the whole file
    // list. Leaving either stale would show the user their own write undone.
    expect(APP).toMatch(/const finishHistoryAction = useCallback/);
    const finish = APP.slice(APP.indexOf('const finishHistoryAction'));
    expect(finish.slice(0, 1200)).toMatch(/refreshState\(\{ silent: true \}\)/);
    expect(finish.slice(0, 1200)).toMatch(/applyPanelPayload\(nextPanel\)/);
    expect(APP).toMatch(/void loadHistory\(followedRef[\s\S]{0,220}repoRevision/);
  });

  it('uses a distinct busy flag for the dialogs', () => {
    // Sharing `busy` would blank the whole panel (every control disables) while
    // a dialog is merely waiting on one git command.
    expect(APP).toMatch(/const \[actionBusy, setActionBusy\] = useState\(false\)/);
    expect(ACTIONS).toMatch(/disabled=\{busy\}/);
  });
});

describe('history action server contract', () => {
  it('requires confirm on every write tool', () => {
    for (const tool of ['app_revert_commit', 'app_reset_commit', 'app_create_tag']) {
      const definition = TOOLS.slice(TOOLS.indexOf(`name: '${tool}'`));
      expect(definition.slice(0, 900)).toMatch(/confirm[\s\S]{0,120}必须显式/);
    }
  });

  it('requires confirmHard for a hard reset', () => {
    expect(TOOLS).toMatch(/rawArgs\.confirmHard !== true/);
    expect(TOOLS).toMatch(/confirmHard: true/);
  });

  it('rejects an unconfirmed call at runtime too, not just in the description', () => {
    const handler = TOOLS.slice(TOOLS.indexOf("if (name === 'app_revert_commit')"));
    expect(handler.slice(0, 700)).toMatch(/rawArgs\.confirm !== true/);
    expect(handler.slice(0, 700)).toMatch(/isError: true/);
  });
});
