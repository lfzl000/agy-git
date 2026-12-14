import { MoreActions } from './Controls';
import React from 'react';
import { getGenerationLabels } from '../generation';
import type { CommitRuleInfo, GenerationMode } from '../../shared/types';
import { useI18n } from '../i18n';
import { Icon, IconLabel } from './Icon';

export interface CommitBoxProps {
  stagedOnly: boolean;
  staleDraft: boolean;
  onChangeScope: (mode: 'selected' | 'staged') => void;
  onCancelGeneration: () => void;
  message: string;
  onChangeMessage: (val: string) => void;
  selectedCount: number;
  stagedCount: number;
  generationMode: GenerationMode;
  commitModeLabel: string;
  commitRules: CommitRuleInfo | null;
  includeTrailer: boolean;
  onToggleTrailer: (checked: boolean) => void;
  busy: boolean;
  aiGenerating: boolean;
  autoCommitting?: boolean;
  onFastDraft: () => void;
  onAiGenerate: () => void;
  onClear?: () => void;
  onCommit: () => void;
  /** `true` folds the changes into the previous commit instead of adding one. */
  onAmendCommit?: () => void;
  canCommit: boolean;
  /** Amend needs a HEAD to rewrite; an unborn branch has nothing to amend. */
  canAmend: boolean;
}

/**
 * The commit footer: a message field and the actions that commit changes.
 *
 * The shape follows an IDE's commit box — message on top, one row of controls
 * underneath — rather than a stack of full-width buttons: the field is what a
 * user reads and types in, and every pixel the chrome takes is a row of the
 * file list that disappears above it.
 */
export function CommitBox({
  stagedOnly,
  staleDraft,
  onChangeScope,
  onCancelGeneration,
  message,
  onChangeMessage,
  selectedCount,
  stagedCount,
  generationMode,
  commitModeLabel,
  commitRules,
  includeTrailer,
  onToggleTrailer,
  busy,
  aiGenerating,
  autoCommitting = false,
  onFastDraft,
  onAiGenerate,
  onClear,
  onCommit,
  onAmendCommit,
  canCommit,
  canAmend,
}: CommitBoxProps) {
  const { locale, t } = useI18n();
  const [collapsed, setCollapsed] = React.useState(false);
  const count = stagedOnly ? stagedCount : selectedCount;
  const firstLineLen = (message.split(/\r?\n/)[0] ?? '').length;
  const trailerForbidden = commitRules?.source === 'global' && !commitRules.allowSessionTrailer;
  const isMessageEmpty = !message.trim();

  // The label states what a click will actually do, in that order of priority:
  // generating and committing is not the same action as committing text that is
  // already there, and neither is possible with nothing to commit.
  const generator = getGenerationLabels(locale)[generationMode];
  const primaryLabel = aiGenerating
    ? autoCommitting
      ? t.commitBox.generatingAndCommitting
      : t.commitBox.generatingDraft
    : !canCommit
      ? staleDraft
        ? t.commitBox.confirmDraftScope
        : count
          ? t.commitBox.resolveConflictsFirst
          : t.commitBox.nothingToCommit
      : isMessageEmpty
        ? t.commitBox.generateAndCommit(count)
        : commitModeLabel;

  const primaryTitle = staleDraft
    ? t.commitBox.staleDraftTitle
    : !canCommit
      ? t.commitBox.cannotCommitTitle
      : isMessageEmpty
        ? t.commitBox.autoCommitTitle(commitModeLabel, generator)
        : t.commitBox.commitShortcutTitle(commitModeLabel);

  return (
    <section className="commit-card">
      <div className="commit-header">
        <button
          type="button"
          className="btn btn-xs btn-ghost"
          aria-expanded={!collapsed}
          aria-label={collapsed ? t.commitBox.expand : t.commitBox.collapse}
          onClick={() => setCollapsed(!collapsed)}
        >
          <Icon name={collapsed ? 'chevron-right' : 'chevron-down'} />
          {t.commitBox.heading}
        </button>
        <select
          className="history-select"
          aria-label={t.commitBox.scopeLabel}
          disabled={busy || aiGenerating}
          value={stagedOnly ? 'staged' : 'selected'}
          onChange={(e) => onChangeScope(e.target.value === 'staged' ? 'staged' : 'selected')}
        >
          <option value="selected">{t.commitBox.scopeSelected(selectedCount)}</option>
          <option value="staged">{t.commitBox.scopeStaged(stagedCount)}</option>
        </select>
        {aiGenerating && (
          <button className="btn btn-xs" type="button" onClick={onCancelGeneration}>
            {t.commitBox.cancelGeneration}
          </button>
        )}
        {!collapsed && !aiGenerating && (
          <div className="commit-header__meta">
            {message.length > 0 && onClear && (
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                disabled={busy || aiGenerating}
                title={t.commitBox.clearTitle}
                onClick={onClear}
              >
                {t.commitBox.clear}
              </button>
            )}
            <span
              className={`char-count ${firstLineLen > 72 ? 'warn' : ''}`}
              title={t.commitBox.charCountTitle}
            >
              {firstLineLen}/72
            </span>
          </div>
        )}
      </div>
      {!collapsed && (
        <>
          <textarea
            className="commit-textarea"
            placeholder={t.commitBox.placeholder}
            value={message}
            disabled={busy || aiGenerating}
            onChange={(e) => onChangeMessage(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canCommit && !busy && !aiGenerating) {
                e.preventDefault();
                onCommit();
              }
            }}
          />

          <div className="commit-actions">
            <label className="checkbox-label" title={trailerForbidden ? t.commitBox.trailerForbiddenTitle : undefined}>
              <input
                type="checkbox"
                checked={includeTrailer && !trailerForbidden}
                disabled={busy || aiGenerating || trailerForbidden}
                onChange={(e) => onToggleTrailer(e.target.checked)}
              />
              <span>{t.commitBox.trailerLabel}</span>
            </label>

            {onAmendCommit && (
              <MoreActions label={t.commitBox.moreActions} disabled={busy || aiGenerating}>
                <button
                  type="button"
                  className="btn btn-xs btn-ghost"
                  disabled={busy || aiGenerating || !canCommit || !canAmend || isMessageEmpty}
                  title={
                    !canAmend
                      ? t.commitBox.amendNoCommitTitle
                      : isMessageEmpty
                        ? t.commitBox.amendNeedMessageTitle
                        : t.commitBox.amendTitle
                  }
                  onClick={onAmendCommit}
                >
                  <IconLabel name="check">{t.commitBox.amendLabel}</IconLabel>
                </button>
              </MoreActions>
            )}

            <div className="commit-actions__spacer" />

            <div className="commit-actions__generate">
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                disabled={busy || aiGenerating || !count}
                title={t.commitBox.fastDraftTitle}
                onClick={onFastDraft}
              >
                <IconLabel name="zap">{t.commitBox.fastDraft}</IconLabel>
              </button>
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                disabled={busy || aiGenerating || !count}
                title={t.commitBox.aiDraftTitle(generator)}
                onClick={onAiGenerate}
              >
                <IconLabel name="sparkle">{t.commitBox.aiDraft}</IconLabel>
              </button>
            </div>

            <button
              type="button"
              className="btn btn-commit-primary"
              disabled={busy || aiGenerating || !canCommit}
              title={primaryTitle}
              onClick={onCommit}
            >
              <Icon name="check" className="icon--button" />
              <span>{primaryLabel}</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
}
