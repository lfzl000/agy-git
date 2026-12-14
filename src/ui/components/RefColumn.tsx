/**
 * Left column of the overview: branches and tags.
 *
 * Clicking a row makes the history *follow* that ref — it filters the commit
 * list, it does not check the branch out. That distinction matters: the
 * overview's job here is reading history, and a click that silently switched
 * the working tree would be a write disguised as navigation. Checking out
 * stays an explicit button on the current-branch row.
 */
import React, { useState } from 'react';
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
  onCreateBranch: (name: string) => void;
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
  onOpenStashes,
}: RefColumnProps) {
  const { locale, t } = useI18n();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  const groups: RefGroup[] = buildRefGroups({ branches, tags }, locale);

  const toggleGroup = (id: string) =>
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  const submitNew = (event: React.FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    onCreateBranch(name);
    setNewName('');
    setCreating(false);
  };

  return (
    <div className="ref-column">
      <div className="ref-column__head">
        <span className="ref-column__title">{t.refs.allBranches}</span>
        <button
          type="button"
          className="btn btn-xs btn-ghost"
          title={t.refs.newBranchTitle}
          aria-label={t.refs.newBranchTitle}
          disabled={busy}
          onClick={() => setCreating((v) => !v)}
        >
          <Icon name="plus" className="icon--button" />
        </button>
      </div>

      {creating && (
        <form className="inline-form ref-column__create" onSubmit={submitNew}>
          <input
            className="text-input"
            placeholder={t.refs.newBranchPlaceholder}
            value={newName}
            disabled={busy}
            autoFocus
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setCreating(false);
                setNewName('');
              }
            }}
          />
          <button className="btn btn-xs btn-primary" type="submit" disabled={busy || !newName.trim()}>
            {t.refs.createShort}
          </button>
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
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost ref-row__action"
                          disabled={busy}
                          title={t.refs.checkoutTitle(row.name)}
                          onClick={() => onCheckout(row.name)}
                        >
                          {t.refs.checkout}
                        </button>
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
