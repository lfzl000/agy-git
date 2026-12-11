import React, { useMemo, useState } from 'react';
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
import { Icon } from './Icon';

export interface ChangeListProps {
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
  const [confirmDiscard, setConfirmDiscard] = useState<string | null>(null);

  const rows = useMemo(
    () => buildChangeRows(groups, { collapsedGroups, collapsedDirs, view }),
    [groups, collapsedGroups, collapsedDirs, view],
  );

  const total = groups.reduce((sum, group) => sum + group.files.length, 0);
  if (total === 0) {
    return <div className="empty-state">{emptyHint ?? '当前没有任何变更文件。'}</div>;
  }

  return (
    // Deliberately not `role="tree"`: that role promises arrow-key navigation
    // between treeitems and a roving tabindex, none of which is implemented
    // here. Claiming it would make a screen reader announce an interaction
    // model that does not work; a labelled list plus real buttons is honest.
    <div className="change-list" aria-label="变更文件">
      {rows.map((row) => {
        if (row.kind === 'head') {
          const state = groupSelectionState(row.files, selectedFiles);
          return (
            <div
              key={`head:${row.group}`}
              className={`change-head${row.current ? ' change-head--current' : ''}`}
            >
              <button
                type="button"
                className="change-head__fold"
                title={row.collapsed ? '展开分组' : '折叠分组'}
                aria-label={row.collapsed ? '展开分组' : '折叠分组'}
                onClick={() => onToggleGroupCollapse(row.group)}
              >
                <Icon name={row.collapsed ? 'chevron-right' : 'chevron-down'} className="icon--inline" />
              </button>
              <Checkbox
                checked={state === 'all'}
                mixed={state === 'some'}
                label={`${row.title}：全选`}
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
                  <>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      disabled={busy}
                      title="只勾选此分组的文件"
                      onClick={() => onSelectOnlySession(row.group)}
                    >
                      仅选此组
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      disabled={busy}
                      title="勾选并按 AGENTS.md 生成草稿"
                      onClick={() => onDraftForSession(row.group)}
                    >
                      草稿
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      disabled={busy}
                      title="暂存此分组的全部文件"
                      onClick={() => onStageGroup(row.group)}
                    >
                      +暂存
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        }

        if (row.kind === 'dir') {
          const key = dirKey(row.group, row.path);
          const state = groupSelectionState(row.files, selectedFiles);
          return (
            <div
              key={`dir:${key}`}
              className="change-dir"
              style={{ paddingLeft: 10 + row.depth * 14 }}
            >
              <button
                type="button"
                className="change-dir__fold"
                title={row.collapsed ? '展开目录' : '折叠目录'}
                aria-label={row.collapsed ? '展开目录' : '折叠目录'}
                onClick={() => onToggleDirCollapse(key)}
              >
                <Icon name={row.collapsed ? 'chevron-right' : 'chevron-down'} className="icon--inline" />
              </button>
              <Checkbox
                checked={state === 'all'}
                mixed={state === 'some'}
                label={`${row.name}：全选该目录下的变更`}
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
                  disabled={busy}
                  title={`暂存 ${row.path} 下的 ${row.files.length} 个变更文件`}
                  aria-label="暂存此目录的变更"
                  onClick={() => onToggleDir(row.files, true)}
                >
                  <Icon name="plus" />
                </button>
              </div>
            </div>
          );
        }

        const file = row.file;
        const isChecked = selectedFiles.has(file.path);
        const isConfirming = confirmDiscard === file.path;
        const canUnstage = file.staged;

        return (
          <div key={`file:${file.path}`} className="change-row">
            <div
              className={`change-row__main${isChecked ? ' change-row__main--selected' : ''}`}
              style={{ paddingLeft: 10 + row.depth * 14 }}
            >
              <Checkbox
                checked={isChecked}
                label={`勾选 ${file.path}`}
                disabled={busy}
                onChange={() => onToggleFile(file.path)}
              />
              <span className={changeStatusClass(file)} title={file.statusCode}>
                {changeStatusLetter(file)}
              </span>
              <button
                type="button"
                className="change-row__path"
                onClick={() => onViewDiff(file)}
                title={`查看差异：${file.path}`}
              >
                <span className="change-row__name">{file.path.split('/').slice(-1)[0]}</span>
                {/* The tree already shows the directory, so repeating it in
                    every row is noise; the flat view is where the path tail
                    has to carry that context. */}
                {view === 'flat' && dirOf(file.path) && (
                  <span className="change-row__dir">{dirOf(file.path)}</span>
                )}
              </button>
              {file.origPath && (
                <span className="change-row__from" title={`原路径：${file.origPath}`}>
                  ← {file.origPath}
                </span>
              )}

              <div className="change-row__actions">
                <button
                  type="button"
                  className="tool-btn tool-btn--sm"
                  disabled={busy}
                  title="打开文件"
                  aria-label="打开文件"
                  onClick={() => onOpenFile(file.path)}
                >
                  <Icon name="document" />
                </button>
                <button
                  type="button"
                  className="tool-btn tool-btn--sm"
                  disabled={busy}
                  title={canUnstage ? '取消暂存' : '暂存此文件'}
                  aria-label={canUnstage ? '取消暂存' : '暂存此文件'}
                  onClick={() => (canUnstage ? onUnstageFile(file.path) : onStageFile(file.path))}
                >
                  <Icon name={canUnstage ? 'minus' : 'plus'} />
                </button>
                {isConfirming ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-xs btn-danger"
                      disabled={busy}
                      title="只丢弃工作区这一侧的改动，暂存区的快照保留"
                      onClick={() => {
                        setConfirmDiscard(null);
                        onDiscardFile(file.path);
                      }}
                    >
                      确认放弃
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => setConfirmDiscard(null)}
                    >
                      取消
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="tool-btn tool-btn--sm tool-btn--danger"
                    disabled={busy || !file.unstaged}
                    title="放弃工作区这一侧的改动（暂存区快照保留）"
                    aria-label="放弃工作区修改"
                    onClick={() => setConfirmDiscard(file.path)}
                  >
                    <Icon name="discard" />
                  </button>
                )}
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
