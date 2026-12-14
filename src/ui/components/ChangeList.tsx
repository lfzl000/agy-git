import { MoreActions } from './Controls';
import React, { useMemo } from 'react';
import type { GitFileEntry } from '../../shared/types';
import {
  buildChangeRows,
  changeStatusClass,
  changeStatusLetter,
  dirKey,
  groupSelectionState,
  type ChangeGroupInput,
  type ChangeViewMode,
} from '../changes-tree';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

export interface ChangeListProps {
  activePath?: string;
  onStageDirectory: (files: string[]) => void;
  groups: ChangeGroupInput[];
  view: ChangeViewMode;
  selectedFiles: ReadonlySet<string>;
  busy: boolean;
  onToggleFile: (filePath: string) => void;
  onToggleDir: (files: GitFileEntry[], select: boolean) => void;
  onToggleGroup: (files: GitFileEntry[], select: boolean) => void;
  onViewDiff: (file: GitFileEntry) => void;
  onOpenFile: (filePath: string) => void;
  onStageFile: (filePath: string) => void;
  onUnstageFile: (filePath: string) => void;
  onDiscardFile: (filePath: string) => void;
  /** Session-group operations; omitted for the status grouping. */
  onSelectOnlySession?: (key: string) => void;
  onDraftForSession?: (key: string) => void;
  onStageGroup?: (key: string) => void;
  /** Per-group collapse state, controlled so "collapse all" can exist. */
  collapsedGroups: ReadonlySet<string>;
  onToggleGroupCollapse: (key: string) => void;
  collapsedDirs: ReadonlySet<string>;
  onToggleDirCollapse: (key: string) => void;
  /** Rendered in place of the rows when nothing has changed at all. */
  emptyHint?: string;
}

export function ChangeList({
  activePath,
  onStageDirectory,
  groups,
  view,
  selectedFiles,
  busy,
  onToggleFile,
  onToggleDir,
  onToggleGroup,
  onViewDiff,
  onOpenFile,
  onStageFile,
  onUnstageFile,
  onDiscardFile,
  onSelectOnlySession,
  onDraftForSession,
  onStageGroup,
  collapsedGroups,
  onToggleGroupCollapse,
  collapsedDirs,
  onToggleDirCollapse,
  emptyHint,
}: ChangeListProps) {
  const { t } = useI18n();
  const rows = useMemo(
    () => buildChangeRows(groups, { collapsedGroups, collapsedDirs, view }),
    [groups, collapsedGroups, collapsedDirs, view],
  );

  const total = groups.reduce((sum, group) => sum + group.files.length, 0);
  if (total === 0) {
    return <div className="empty-state">{emptyHint ?? t.changes.empty}</div>;
  }

  return (
    // Deliberately not `role="tree"`: that role promises arrow-key navigation
    // between treeitems and a roving tabindex, none of which is implemented
    // here. Claiming it would make a screen reader announce an interaction
    // model that does not work; a labelled list plus real buttons is honest.
    <div className="change-list" aria-label={t.changes.listLabel}>
      {rows.map((row) => {
        if (row.kind === 'head') {
          const state = groupSelectionState(row.files, selectedFiles);
          return (
            <div key={`head:${row.group}`} className={`change-head${row.current ? ' change-head--current' : ''}`}>
              <button
                type="button"
                className="change-head__fold"
                title={row.collapsed ? t.changes.expandGroup : t.changes.collapseGroup}
                aria-label={row.collapsed ? t.changes.expandGroup : t.changes.collapseGroup}
                onClick={() => onToggleGroupCollapse(row.group)}
              >
                <Icon name={row.collapsed ? 'chevron-right' : 'chevron-down'} className="icon--inline" />
              </button>
              <Checkbox
                checked={state === 'all'}
                mixed={state === 'some'}
                label={t.changes.selectAllGroup(row.title)}
                disabled={busy || row.files.length === 0}
                onChange={() => onToggleGroup(row.files, state !== 'all')}
              />
              <span className="change-head__title" title={row.subtitle ?? row.title}>
                {row.title}
              </span>
              {row.badge && <span className="badge-session">{row.badge}</span>}
              <span className="change-head__count">{row.count}</span>

              <div className="change-head__actions">
                {row.actions === 'session' && onSelectOnlySession && onDraftForSession && onStageGroup && (
                  <MoreActions label={t.changes.groupActions(row.title)} disabled={busy}>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      disabled={busy}
                      title={t.changes.selectOnlyTitle}
                      onClick={() => onSelectOnlySession(row.group)}
                    >
                      {t.changes.selectOnly}
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      disabled={busy}
                      title={t.changes.draftGroupTitle}
                      onClick={() => onDraftForSession(row.group)}
                    >
                      {t.changes.draftGroup}
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      disabled={busy}
                      title={t.changes.stageGroupTitle}
                      onClick={() => onStageGroup(row.group)}
                    >
                      {t.changes.stageGroup}
                    </button>
                  </MoreActions>
                )}
              </div>
            </div>
          );
        }

        if (row.kind === 'dir') {
          const key = dirKey(row.group, row.path);
          const state = groupSelectionState(row.files, selectedFiles);
          return (
            <div key={`dir:${key}`} className="change-dir" style={{ paddingLeft: 10 + row.depth * 14 }}>
              <button
                type="button"
                className="change-dir__fold"
                title={row.collapsed ? t.changes.expandDir : t.changes.collapseDir}
                aria-label={row.collapsed ? t.changes.expandDir : t.changes.collapseDir}
                onClick={() => onToggleDirCollapse(key)}
              >
                <Icon name={row.collapsed ? 'chevron-right' : 'chevron-down'} className="icon--inline" />
              </button>
              <Checkbox
                checked={state === 'all'}
                mixed={state === 'some'}
                label={t.changes.selectAllDir(row.name)}
                disabled={busy}
                onChange={() => onToggleDir(row.files, state !== 'all')}
              />
              <Icon name="folder" className="icon--inline change-dir__icon" />
              <span className="change-dir__name" title={row.path}>
                {row.name}
              </span>
              <span className="change-dir__count">{row.files.length}</span>
              <div className="change-dir__actions">
                <button
                  type="button"
                  className="tool-btn tool-btn--sm"
                  disabled={busy || !row.files.some((f) => f.unstaged || f.untracked)}
                  title={t.changes.stageDirTitle(row.path, row.files.length)}
                  aria-label={t.changes.stageDirLabel}
                  onClick={() =>
                    onStageDirectory(row.files.filter((f) => f.unstaged || f.untracked).map((f) => f.path))
                  }
                >
                  <Icon name="plus" />
                </button>
              </div>
            </div>
          );
        }

        const file = row.file;
        const isChecked = selectedFiles.has(file.path);

        const canUnstage = file.staged;

        return (
          <div
            key={`${row.group}:file:${file.path}`}
            className="change-row"
            data-active={activePath === file.path}
          >
            <div
              className={`change-row__main${isChecked ? ' change-row__main--selected' : ''}`}
              style={{ paddingLeft: 10 + row.depth * 14 }}
            >
              <Checkbox
                checked={isChecked}
                label={t.changes.selectFile(file.path)}
                disabled={busy}
                onChange={() => onToggleFile(file.path)}
              />
              <span className={changeStatusClass(file)} title={file.statusCode}>
                {changeStatusLetter(file)}
              </span>
              <button
                type="button"
                className="change-row__path"
                aria-current={activePath === file.path}
                onClick={() => onViewDiff(file)}
                title={t.changes.viewDiff(file.path)}
              >
                <span className="change-row__name">{file.path.split('/').slice(-1)[0]}</span>
                {/* The tree already shows the directory, so repeating it in
                    every row is noise; the flat view is where the path tail
                    has to carry that context. */}
                {view === 'flat' && dirOf(file.path) && (
                  <span className="change-row__dir">{dirOf(file.path)}</span>
                )}
              </button>
              {file.staged && (
                <span className="stats-chip stats-chip--staged">
                  {file.unstaged ? t.changes.partialStaged : t.changes.staged}
                </span>
              )}
              {file.origPath && (
                <span className="change-row__from" title={t.changes.origPath(file.origPath)}>
                  ← {file.origPath}
                </span>
              )}

              <div className="change-row__actions">
                <button
                  type="button"
                  className="tool-btn tool-btn--sm"
                  disabled={busy}
                  title={t.changes.openFile}
                  aria-label={t.changes.openFile}
                  onClick={() => onOpenFile(file.path)}
                >
                  <Icon name="document" />
                </button>
                <button
                  type="button"
                  className="tool-btn tool-btn--sm"
                  disabled={busy}
                  title={canUnstage ? t.changes.unstageFile : t.changes.stageFile}
                  aria-label={canUnstage ? t.changes.unstageFile : t.changes.stageFile}
                  onClick={() => (canUnstage ? onUnstageFile(file.path) : onStageFile(file.path))}
                >
                  <Icon name={canUnstage ? 'minus' : 'plus'} />
                </button>
                <button
                  type="button"
                  className="tool-btn tool-btn--sm tool-btn--danger"
                  disabled={busy || !(file.unstaged || file.untracked)}
                  title={t.changes.discardFileTitle}
                  aria-label={t.changes.discardFileLabel}
                  onClick={() => onDiscardFile(file.path)}
                >
                  <Icon name="discard" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function dirOf(relPath: string): string {
  const idx = relPath.lastIndexOf('/');
  return idx === -1 ? '' : relPath.slice(0, idx);
}

interface CheckboxProps {
  checked: boolean;
  mixed?: boolean;
  label: string;
  disabled?: boolean;
  onChange: () => void;
}

/**
 * A checkbox, plus the indeterminate state the platform needs set imperatively.
 *
 * React has no `indeterminate` prop; without the ref callback a partially
 * selected directory renders as an unchecked box, which reads as "nothing here
 * is picked" while some rows visibly are.
 */
function Checkbox({ checked, mixed = false, label, disabled, onChange }: CheckboxProps) {
  return (
    <input
      type="checkbox"
      className="change-check"
      checked={checked}
      disabled={disabled}
      aria-label={label}
      ref={(node) => {
        if (node) node.indeterminate = mixed && !checked;
      }}
      onChange={onChange}
    />
  );
}
