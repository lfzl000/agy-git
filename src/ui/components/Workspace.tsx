import React from 'react';
import { SplitHandle } from './SplitHandle';
import { DiffPane } from './DiffPane';
import type { PanelMode } from '../layout';
import type { SplitController } from '../split';

export interface WorkspaceProps {
  mode: PanelMode;
  split: SplitController;
  /** Element whose box defines the drag track (the panel root). */
  container: HTMLElement | null;
  /** The tab content: identical in every layout mode. */
  children: React.ReactNode;
  /** Diff pane state, supplied by the panel that owns fetching. */
  diff: {
    title: string | null;
    diffText: string;
    loading: boolean;
    stagedMode?: boolean;
    canToggleStaged: boolean;
    onToggleStaged?: (staged: boolean) => void;
    onOpenFile?: () => void;
    emptyHint: string;
  };
}

/**
 * Two-pane workspace: the tab content on the left/top, the diff on the
 * right/bottom, divided by a draggable handle.
 *
 * The layout mode and split ratio are the only things that differ between
 * wide and stacked, so the two share one component rather than two near-copies
 * of the same markup. The narrow mode does not use this at all — it keeps the
 * original single column and the full-screen drawer.
 */
export function Workspace({ mode, split, container, children, diff }: WorkspaceProps) {
  return (
    <div
      className={`workspace workspace--${mode}`}
      data-split={split.split}
      style={{ ['--split-pct' as string]: `${split.split}%` }}
    >
      <div className="workspace__list">{children}</div>

      <SplitHandle direction={mode === 'wide' ? 'row' : 'column'} split={split} container={container} />

      <div className="workspace__diff">
        <DiffPane
          title={diff.title}
          diffText={diff.diffText}
          loading={diff.loading}
          stagedMode={diff.stagedMode}
          canToggleStaged={diff.canToggleStaged}
          onToggleStaged={diff.onToggleStaged}
          onOpenFile={diff.onOpenFile}
          emptyHint={diff.emptyHint}
        />
      </div>
    </div>
  );
}
