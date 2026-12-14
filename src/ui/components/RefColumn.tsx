/**
 * Left column of the overview: branches and tags.
 *
 * Clicking a row makes the history *follow* that ref — it filters the commit
 * list, it does not check the branch out. That distinction matters: the
 * overview's job here is reading history, and a click that silently switched
 * the working tree would be a write disguised as navigation. Checking out
 * stays an explicit button on the current-branch row.
 */
import React, { useMemo, useRef, useState } from 'react';
import type { BranchInfo, RepoTag } from '../../shared/types';
import { buildRefGroups, refKeyOf, type RefGroup, type RefRow } from '../history';
import { useI18n } from '../i18n';
import { Icon, IconLabel } from './Icon';

export interface RefColumnProps {
  branches: BranchInfo[];
  tags: RepoTag[];
  stashes: number;
  /** `refKeyOf` of the followed ref, or null for HEAD. */
  selectedRef: string | null;
  busy: boolean;
  onFollowRef: (row: RefRow | null) => void;
  onCheckout: (name: string) => void;
  onCreateBranch: (name: string) => boolean | void | Promise<boolean | void>;
  onDeleteBranch: (name: string) => void;
  onOpenStashes: () => void;
}

function RefGlyph({ kind }: { kind: RefRow['kind'] }) {
  // Line icons from the shared set, tinted per ref kind by CSS.
  const name = kind === 'tag' ? 'tag' : kind === 'remote' ? 'remote' : 'branch';
  return (
    <span className={`ref-glyph ref-glyph--${kind}`}>
      <Icon name={name} className="icon--inline" />
    </span>
  );
}

export function RefColumn({
  branches,
  tags,
  stashes,
  selectedRef,
  busy,
  onFollowRef,
  onCheckout,
  onCreateBranch,
  onDeleteBranch,
  onOpenStashes,
}: RefColumnProps) {
  const { locale, t } = useI18n();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newName, setNewName] = useState('');
  const toggleBtnRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const groups: RefGroup[] = buildRefGroups({ branches, tags }, locale);
  const localBranchNames = useMemo(
    () => new Set(branches.filter((branch) => !branch.remote).map((branch) => branch.name)),
    [branches],
  );

  const trimmedName = newName.trim();
  const validationError = useMemo(() => {
    if (!trimmedName) return null;
    if (/\s/.test(trimmedName)) return t.refs.branchWhitespaceError;
    if (localBranchNames.has(trimmedName)) return t.refs.branchExistsError;
    return null;
  }, [trimmedName, localBranchNames, t]);

  const toggleGroup = (id: string) =>
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  const closeCreate = (restoreFocus = false) => {
    setCreating(false);
    setNewName('');
    if (restoreFocus) {
      queueMicrotask(() => toggleBtnRef.current?.focus());
    }
  };

  const toggleCreating = () => {
    if (creating) closeCreate(false);
    else setCreating(true);
  };

  const submitNew = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmedName || validationError || busy || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onCreateBranch(trimmedName);
      if (ok !== false) {
        closeCreate(false);
      } else {
        queueMicrotask(() => inputRef.current?.focus());
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formLocked = busy || submitting;

  return (
    <div className="ref-column">
      <div className="ref-column__head">
        <span className="ref-column__title">{t.refs.allBranches}</span>
        <button
          ref={toggleBtnRef}
          type="button"
          className={`tool-btn tool-btn--sm ${creating ? 'ref-column__toggle--active' : ''}`}
          title={creating ? t.refs.cancelNewBranchTitle : t.refs.newBranchTitle}
          aria-label={creating ? t.refs.cancelNewBranchTitle : t.refs.newBranchTitle}
          aria-expanded={creating}
          disabled={formLocked}
          onClick={toggleCreating}
        >
          <Icon name={creating ? 'close' : 'plus'} className="icon--button" />
        </button>
      </div>

      {creating && (
        <form
          className="ref-column__create"
          onSubmit={(event) => void submitNew(event)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing && !formLocked) {
              event.preventDefault();
              closeCreate(true);
            }
          }}
        >
          <input
            ref={inputRef}
            className="text-input ref-column__create-input"
            placeholder={t.refs.newBranchPlaceholder}
            aria-label={t.refs.newBranchTitle}
            aria-invalid={Boolean(validationError)}
            spellCheck={false}
            autoComplete="off"
            value={newName}
            disabled={formLocked}
            autoFocus
            onChange={(e) => setNewName(e.target.value)}
          />
          {validationError && (
            <div className="ref-column__create-error" role="alert">
              {validationError}
            </div>
          )}
          <div className="ref-column__create-actions">
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              disabled={formLocked}
              onClick={() => closeCreate(true)}
            >
              {t.common.cancel}
            </button>
            <button
              className="btn btn-xs btn-primary"
              type="submit"
              disabled={formLocked || !trimmedName || Boolean(validationError)}
            >
              {submitting ? t.refs.creatingBranch : t.refs.createBranch}
            </button>
          </div>
        </form>
      )}

      <div className="ref-column__scroll">
        {/* No separate HEAD row: the checked-out branch already *is* HEAD, and
            rendering both put the same branch name on screen twice. Following
            HEAD is the default state, shown by the current branch's row being
            the selected one; picking another ref follows it, and picking it
            again returns to HEAD. */}
        {groups.map((group) => {
          const isCollapsed = Boolean(collapsed[group.id]);
          return (
            <div key={group.id} className="ref-group">
              <button
                type="button"
                className="ref-group__head"
                aria-expanded={!isCollapsed}
                onClick={() => toggleGroup(group.id)}
              >
                <span className="ref-group__chev">
                  <Icon name={isCollapsed ? 'chevron-right' : 'chevron-down'} className="icon--inline" />
                </span>
                <span className="ref-group__title">{group.title}</span>
                <span className="ref-group__count">({group.rows.length})</span>
              </button>
              {!isCollapsed && group.rows.length === 0 && (
                <div className="ref-group__empty">{t.refs.empty}</div>
              )}
              {!isCollapsed &&
                group.rows.map((row) => {
                  const key = refKeyOf(row);
                  // With nothing explicitly followed, HEAD is followed — which
                  // for the checked-out branch is the same commit range, so its
                  // row reads as selected.
                  const isActive = selectedRef === key || (selectedRef === null && row.current);
                  return (
                    <div
                      key={key}
                      className={`ref-row ${isActive ? 'ref-row--active' : ''} ${
                        row.current ? 'ref-row--current' : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="ref-row__main"
                        onClick={() => onFollowRef(selectedRef === key ? null : row)}
                        title={
                          selectedRef === key ? t.refs.followHead : t.refs.followRef(row.name)
                        }
                      >
                        <RefGlyph kind={row.kind} />
                        <span className="ref-row__name">{row.name}</span>
                        {row.current && <span className="ref-chip ref-chip--head">HEAD</span>}
                      </button>
                      {row.kind !== 'tag' && !row.current && (
                        <div className="ref-row__actions">
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost"
                            disabled={busy}
                            title={t.refs.checkoutTitle(row.name)}
                            onClick={() => onCheckout(row.name)}
                          >
                            {t.refs.checkout}
                          </button>
                          {row.kind === 'branch' && (
                            <button
                              type="button"
                              className="tool-btn tool-btn--sm tool-btn--danger"
                              disabled={busy}
                              title={t.refs.deleteTitle(row.name)}
                              aria-label={t.refs.deleteTitle(row.name)}
                              onClick={() => onDeleteBranch(row.name)}
                            >
                              <Icon name="trash" className="icon--button" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="ref-column__foot"
        onClick={onOpenStashes}
        title={t.refs.stashesTitle}
      >
        <IconLabel name="stash">{t.refs.stashes}</IconLabel>
        <span className="ref-group__count">({stashes})</span>
      </button>
    </div>
  );
}
