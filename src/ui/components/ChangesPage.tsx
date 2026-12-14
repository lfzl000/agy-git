/**
 * The changes page: one screen where work is inspected, staged and committed.
 *
 * Layout, top to bottom:
 *
 *   stats + tools   fixed — what is pending, in what state, and the actions
 *   change list     the only scrolling region
 *   commit box      fixed at the bottom, so it is reachable without scrolling
 *                   past a thousand rows
 *
 * The page owns that geometry rather than inheriting the panel's single scroll
 * area: a sticky commit box inside a page-level scrollport covers the rows
 * underneath it, which is what the narrow layout used to do. `narrow` keeps the
 * pre-existing flow (the panel scrolls as a whole) because a 320px column
 * cannot afford two fixed bars plus a list.
 */
import React from 'react';
import type { ChangeStats, GitFileEntry } from '../../shared/types';
import type { ChangeGroupInput, ChangeViewMode } from '../changes-tree';
import type { PanelMode } from '../layout';
import { ChangeList } from './ChangeList';
import { ChangeStatsBar } from './ChangeStatsBar';
import { ChangeToolbar } from './ChangeToolbar';
import { CommitBox } from './CommitBox';

export interface ChangesPageProps {
  mode: PanelMode;
  repo: {
    files: GitFileEntry[];
    hasConflicts: boolean;
    isDetached: boolean;
    isInitialCommit: boolean;
  };
  stats: ChangeStats | undefined;
  lastCommitAt?: string;
  groups: ChangeGroupInput[];
  view: ChangeViewMode;
  selectedFiles: ReadonlySet<string>;
  busy: boolean;
  /** Batch targets, pre-filtered by what the operation can do to each file. */
  stageTargets: string[];
  unstageTargets: string[];
  discardTargets: string[];
  /** Every path a "discard all" would touch. */
  allDiscardTargets: string[];
  hasStaged: boolean;
  activePath?: string;
  onStageDirectory: (files: string[]) => void;
  onUnstagePicked: () => void;
  stagedOnly: boolean;
  staleDraft: boolean;
  onChangeScope: (mode: 'selected' | 'staged') => void;
  onCancelGeneration: () => void;
  collapsedGroups: ReadonlySet<string>;
  collapsedDirs: ReadonlySet<string>;
  emptyHint?: string;

  // Commit box
  commitMessage: string;
  selectedCount: number;
  stagedCount: number;
  commitModeLabel: string;
  commitRules: Parameters<typeof CommitBox>[0]['commitRules'];
  includeTrailer: boolean;
  aiGenerating: boolean;
  autoCommitting: boolean;
  canCommit: boolean;
  canAmend: boolean;

  onToggleFile: (filePath: string) => void;
  onToggleDir: (files: GitFileEntry[], select: boolean) => void;
  onToggleGroup: (files: GitFileEntry[], select: boolean) => void;
  onViewDiff: (file: GitFileEntry) => void;
  onOpenFile: (filePath: string) => void;
  onStageFile: (filePath: string) => void;
  onUnstageFile: (filePath: string) => void;
  onDiscardFile: (filePath: string) => void;
  onStagePicked: () => void;
  onStageAll: () => void;
  onUnstageAll: () => void;
  onDiscardPicked: () => void;
  onDiscardAll: () => void;
  onPickView: (view: ChangeViewMode) => void;
  onToggleGroupCollapse: (key: string) => void;
  onToggleDirCollapse: (key: string) => void;
  onSelectOnlySession?: (key: string) => void;
  onDraftForSession?: (key: string) => void;
  onStageGroup?: (key: string) => void;

  onChangeMessage: (value: string) => void;
  onToggleTrailer: (checked: boolean) => void;
  onFastDraft: () => void;
  onAiGenerate: () => void;
  onClearMessage: () => void;
  onCommit: () => void;
  onAmendCommit: () => void;
}

export function ChangesPage(props: ChangesPageProps) {
  const { mode, repo, stats, lastCommitAt } = props;

  const notices = (repo.hasConflicts || repo.isDetached) && (
    <>
      {repo.hasConflicts && (
        <div className="notice notice-warn" role="status">
          <span>当前仓库处于合并冲突状态。请先在编辑器里解决冲突并暂存，再提交；暂不支持在面板内解决冲突。</span>
        </div>
      )}
      {repo.isDetached && !repo.hasConflicts && (
        <div className="notice notice-warn" role="status">
          <span>当前处于游离 HEAD（detached HEAD），提交不会落到任何分支。需要保留改动时请先新建分支。</span>
        </div>
      )}
    </>
  );

  return (
    <div className="changes-page" data-layout={mode}>
      {notices}

      <ChangeStatsBar files={repo.files} stats={stats} lastCommitAt={lastCommitAt}>
        <ChangeToolbar
          busy={props.busy}
          stageTargets={props.stageTargets}
          unstageTargets={props.unstageTargets}
          discardTargets={props.discardTargets}
          hasStaged={props.hasStaged}
          hasDiscardable={props.allDiscardTargets.length > 0}
          view={props.view}
          onStagePicked={props.onStagePicked}
          onStageAll={props.onStageAll}
          onUnstageAll={props.onUnstageAll}
          onDiscardPicked={props.onDiscardPicked}
          onDiscardAll={props.onDiscardAll}
          onPickView={props.onPickView}
          onUnstagePicked={props.onUnstagePicked}
        />
      </ChangeStatsBar>

      <div className="changes-page__list">
        <ChangeList
          activePath={props.activePath}
          onStageDirectory={props.onStageDirectory}
          groups={props.groups}
          view={props.view}
          selectedFiles={props.selectedFiles}
          busy={props.busy}
          onToggleFile={props.onToggleFile}
          onToggleDir={props.onToggleDir}
          onToggleGroup={props.onToggleGroup}
          onViewDiff={props.onViewDiff}
          onOpenFile={props.onOpenFile}
          onStageFile={props.onStageFile}
          onUnstageFile={props.onUnstageFile}
          onDiscardFile={props.onDiscardFile}
          onSelectOnlySession={props.onSelectOnlySession}
          onDraftForSession={props.onDraftForSession}
          onStageGroup={props.onStageGroup}
          collapsedGroups={props.collapsedGroups}
          onToggleGroupCollapse={props.onToggleGroupCollapse}
          collapsedDirs={props.collapsedDirs}
          onToggleDirCollapse={props.onToggleDirCollapse}
          emptyHint={props.emptyHint}
        />
      </div>

      <CommitBox
        stagedOnly={props.stagedOnly}
        staleDraft={props.staleDraft}
        onChangeScope={props.onChangeScope}
        onCancelGeneration={props.onCancelGeneration}
        message={props.commitMessage}
        onChangeMessage={props.onChangeMessage}
        selectedCount={props.selectedCount}
        stagedCount={props.stagedCount}
        commitModeLabel={props.commitModeLabel}
        commitRules={props.commitRules}
        includeTrailer={props.includeTrailer}
        onToggleTrailer={props.onToggleTrailer}
        busy={props.busy}
        aiGenerating={props.aiGenerating}
        autoCommitting={props.autoCommitting}
        onFastDraft={props.onFastDraft}
        onAiGenerate={props.onAiGenerate}
        onClear={props.onClearMessage}
        onCommit={props.onCommit}
        onAmendCommit={props.onAmendCommit}
        canCommit={props.canCommit}
        canAmend={props.canAmend}
      />
    </div>
  );
}
