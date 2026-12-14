import { MoreActions } from './Controls';
import React from 'react';
import { Icon } from './Icon';
import type { ChangeViewMode } from '../changes-tree';
import { useI18n } from '../i18n';

export interface ChangeToolbarProps {
  busy: boolean;
  /** Working-tree paths among the checked files; empty when nothing is stageable. */
  stageTargets: string[];
  /** Checked files that sit in the staged group (unstage targets). */
  unstageTargets: string[];
  /** Checked files whose worktree side may be discarded. */
  discardTargets: string[];
  /** Any file has a staged snapshot (enables "unstage all"). */
  hasStaged: boolean;
  /** Any file has an unstaged/untracked side (enables "discard all"). */
  hasDiscardable: boolean;
  view: ChangeViewMode;
  onStagePicked: () => void;
  onStageAll: () => void;
  onUnstageAll: () => void;
  onDiscardPicked: () => void;
  onDiscardAll: () => void;
  onPickView: (view: ChangeViewMode) => void;
  onUnstagePicked: () => void;
}

export function ChangeToolbar({
  busy,
  stageTargets,
  unstageTargets,
  discardTargets,
  hasStaged,
  hasDiscardable,
  view,
  onStagePicked,
  onStageAll,
  onUnstageAll,
  onDiscardPicked,
  onDiscardAll,
  onPickView,
  onUnstagePicked,
}: ChangeToolbarProps) {
  const { t } = useI18n();
  const nextView: ChangeViewMode = view === 'tree' ? 'flat' : 'tree';
  const viewLabel = view === 'tree' ? t.toolbar.switchToFlat : t.toolbar.switchToTree;

  return (
    <div className="change-toolbar" role="group" aria-label={t.toolbar.ariaLabel}>
      <button
        type="button"
        className="btn btn-xs btn-ghost"
        disabled={busy || !stageTargets.length}
        onClick={onStagePicked}
      >
        {t.toolbar.stage(stageTargets.length)}
      </button>
      <button
        type="button"
        className="btn btn-xs btn-ghost"
        disabled={busy || !unstageTargets.length}
        onClick={onUnstagePicked}
      >
        {t.toolbar.unstage(unstageTargets.length)}
      </button>
      <MoreActions label={t.toolbar.moreActions} disabled={busy}>
        <button type="button" className="btn btn-xs" disabled={busy || !hasDiscardable} onClick={onStageAll}>
          {t.toolbar.stageAll}
        </button>
        <button type="button" className="btn btn-xs" disabled={busy || !hasStaged} onClick={onUnstageAll}>
          {t.toolbar.unstageAll}
        </button>
        <button
          type="button"
          className="btn btn-xs btn-danger"
          disabled={busy || !discardTargets.length}
          onClick={onDiscardPicked}
        >
          {t.toolbar.discardPicked(discardTargets.length)}
        </button>
        <button
          type="button"
          className="btn btn-xs btn-danger"
          disabled={busy || !hasDiscardable}
          onClick={onDiscardAll}
        >
          {t.toolbar.discardAll}
        </button>
      </MoreActions>
      <div className="change-toolbar__spacer" />
      <button
        type="button"
        className="tool-btn change-toolbar__view"
        title={viewLabel}
        aria-label={viewLabel}
        data-view={view}
        onClick={() => onPickView(nextView)}
      >
        <Icon name={view === 'tree' ? 'tree' : 'list'} />
      </button>
    </div>
  );
}
