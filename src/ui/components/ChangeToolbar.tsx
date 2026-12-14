import { MoreActions } from './Controls';
import React from 'react';
import { Icon } from './Icon';
import type { ChangeViewMode } from '../changes-tree';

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
  const nextView: ChangeViewMode = view === 'tree' ? 'flat' : 'tree';
  const viewLabel = view === 'tree' ? '切换为平铺视图' : '切换为目录树视图';

  return (
    <div className="change-toolbar" role="group" aria-label="变更操作">
      <button
        type="button"
        className="btn btn-xs btn-ghost"
        disabled={busy || !stageTargets.length}
        onClick={onStagePicked}
      >
        暂存{stageTargets.length > 0 ? ` (${stageTargets.length})` : ''}
      </button>
      <button
        type="button"
        className="btn btn-xs btn-ghost"
        disabled={busy || !unstageTargets.length}
        onClick={onUnstagePicked}
      >
        取消暂存{unstageTargets.length > 0 ? ` (${unstageTargets.length})` : ''}
      </button>
      <MoreActions label="更多变更操作" disabled={busy}>
        <button type="button" className="btn btn-xs" disabled={busy || !hasDiscardable} onClick={onStageAll}>
          暂存全部更改
        </button>
        <button type="button" className="btn btn-xs" disabled={busy || !hasStaged} onClick={onUnstageAll}>
          全部取消暂存
        </button>
        <button
          type="button"
          className="btn btn-xs btn-danger"
          disabled={busy || !discardTargets.length}
          onClick={onDiscardPicked}
        >
          放弃所选工作区改动 ({discardTargets.length})
        </button>
        <button
          type="button"
          className="btn btn-xs btn-danger"
          disabled={busy || !hasDiscardable}
          onClick={onDiscardAll}
        >
          放弃全部工作区改动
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
