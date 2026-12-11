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
  onRefresh: () => void;
  /** True while a refresh is in flight, so the icon can spin. */
  refreshing?: boolean;
}

interface ToolButtonProps {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  disabled?: boolean;
  onClick: () => void;
  variant?: 'danger';
  busy?: boolean;
}

/**
 * One icon-only control.
 *
 * The label lives in `title` + `aria-label`, never as visible text: the row has
 * up to eight actions and the panel is often 320px wide, where eight labelled
 * buttons wrap into three rows and push the list out of view. Keeping the
 * accessible name means the icon is not a mystery to a screen reader.
 */
function ToolButton({ icon, label, disabled, onClick, variant, busy }: ToolButtonProps) {
  return (
    <button
      type="button"
      className={`tool-btn${variant === 'danger' ? ' tool-btn--danger' : ''}`}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} className={busy ? 'icon--spin' : undefined} />
    </button>
  );
}

/**
 * The change list's action row.
 *
 * Ordering follows the flows it serves: stage → unstage → discard → refresh,
 * with the view switch pushed to the trailing edge because it changes only how
 * rows are laid out, never what the work tree contains.
 */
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
  onRefresh,
  refreshing = false,
}: ChangeToolbarProps) {
  const nextView: ChangeViewMode = view === 'tree' ? 'flat' : 'tree';
  const viewLabel = view === 'tree' ? '切换为平铺视图' : '切换为目录树视图';

  return (
    <div className="change-toolbar" role="group" aria-label="变更操作">
      <ToolButton
        icon="plus"
        label={`暂存所选（${stageTargets.length}）`}
        disabled={busy || stageTargets.length === 0}
        onClick={onStagePicked}
      />
      <ToolButton icon="stage-all" label="暂存全部更改" disabled={busy} onClick={onStageAll} />
      <ToolButton
        icon="minus"
        label="全部取消暂存"
        disabled={busy || !hasStaged}
        onClick={onUnstageAll}
      />
      <ToolButton
        icon="discard"
        label={`放弃所选的工作区改动（${discardTargets.length}）`}
        disabled={busy || discardTargets.length === 0}
        onClick={onDiscardPicked}
        variant="danger"
      />
      <ToolButton
        icon="trash"
        label="放弃全部工作区改动"
        disabled={busy || !hasDiscardable}
        onClick={onDiscardAll}
        variant="danger"
      />
      <ToolButton
        icon="refresh"
        label="刷新变更列表"
        disabled={busy}
        onClick={onRefresh}
        busy={refreshing}
      />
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
