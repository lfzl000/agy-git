import React, { useState } from 'react';
import { getGenerationLabels, type GenerationInput } from '../generation';
import { LOCALE_LABELS, useI18n } from '../i18n';
import { formatRelativeTime } from '../time';
import {
  COMMIT_RULE_SOURCES,
  GENERATION_MODES,
  UI_LOCALES,
  getCommitRuleSource,
  isAutoUpdateEnabled,
} from '../../shared/types';
import type {
  CommitRuleInfo,
  CommitRuleSource,
  GenerationMode,
  UiLocale,
  UpdateInfo,
  UserPrefs,
} from '../../shared/types';

interface SettingsPageProps {
  locale: UiLocale;
  prefs: UserPrefs;
  commitRules: CommitRuleInfo | null;
  historyRules?: CommitRuleInfo | null;
  updateInfo: UpdateInfo | null;
  checkingUpdate: boolean;
  applyingUpdate: boolean;
  restartingServer: boolean;
  busy: boolean;
  onChangeLocale: (locale: UiLocale) => Promise<void>;
  onToggleAutoUpdate: (enabled: boolean) => Promise<void>;
  onCheckUpdate: () => Promise<void>;
  onApplyUpdate: () => Promise<void>;
  onRestartServer: () => Promise<void>;
  onSaveError: (message: string) => void;
  onSaveSettings: (source: CommitRuleSource, rules?: string, generation?: GenerationInput) => Promise<void>;
  onTestApi: (input: GenerationInput) => Promise<void>;
}

export function SettingsPage({
  locale,
  prefs,
  commitRules,
  historyRules = null,
  updateInfo,
  checkingUpdate,
  applyingUpdate,
  restartingServer,
  busy,
  onChangeLocale,
  onToggleAutoUpdate,
  onCheckUpdate,
  onApplyUpdate,
  onRestartServer,
  onSaveSettings,
  onTestApi,
  onSaveError,
}: SettingsPageProps) {
  const { t } = useI18n();
  const generationLabels = getGenerationLabels(locale);
  const sourceLabels = t.settings.sourceLabels;
  const [draft, setDraft] = useState<string | null>(null);
  const [draftSource, setDraftSource] = useState<CommitRuleSource | null>(null);
  const [saving, setSaving] = useState(false);
  const [edits, setEdits] = useState<GenerationInput>({});
  const [testing, setTesting] = useState(false);
  const savedMode = prefs.generationMode ?? 'auto';
  const mode = edits.generationMode ?? savedMode;
  const cliModel = edits.cliModel ?? prefs.cliModel ?? '';
  const openaiBaseUrl = edits.openaiBaseUrl ?? prefs.openaiBaseUrl ?? '';
  const openaiModel = edits.openaiModel ?? prefs.openaiModel ?? '';
  const sameUrl = openaiBaseUrl.trim() === prefs.openaiBaseUrl;
  const hasKey = sameUrl && prefs.hasOpenaiKey;
  const api = { openaiBaseUrl: openaiBaseUrl.trim(), openaiModel: openaiModel.trim(), openaiApiKey: edits.openaiApiKey };
  const incomplete = mode === 'openai' && (!api.openaiBaseUrl || !api.openaiModel);
  const generationChanged = mode !== savedMode ||
    (mode === 'cli' && cliModel.trim() !== (prefs.cliModel ?? '')) ||
    (mode === 'openai' && (!sameUrl || api.openaiModel !== prefs.openaiModel || api.openaiApiKey !== undefined));
  const savedSource = getCommitRuleSource(prefs);
  const source = draftSource ?? savedSource;
  const customCommitRules = prefs.customCommitRules ?? '';
  const value = draft ?? customCommitRules;
  const rulesChanged = value.trim() !== customCommitRules;
  const changed = source !== savedSource || rulesChanged || generationChanged;
  const needsGlobalRules = source === 'global' && !value.trim();
  const projectPreview = !commitRules
    ? t.settings.projectNoRepo
    : commitRules.previewExcerpt ||
      (commitRules.sourceFiles.length > 0
        ? t.settings.projectNoPreview
        : t.settings.projectFallback);
  const historyPreview = !historyRules
    ? t.settings.historyNoRepo
    : historyRules.previewExcerpt
      ? `${t.settings.historyPreviewIntro}\n\n${historyRules.previewExcerpt}`
      : t.settings.historyFallback;

  const reset = () => {
    setDraft(null);
    setDraftSource(null);
    setEdits({});
  };

  const testApi = async () => {
    setTesting(true);
    try {
      await onTestApi(api);
    } catch (err) {
      onSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setTesting(false);
    }
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!changed || needsGlobalRules || incomplete || testing || saving || busy) return;
    setSaving(true);
    try {
      const generation = {
        generationMode: mode,
        ...(mode === 'openai' ? api : {}),
        ...(mode === 'cli' ? { cliModel: cliModel.trim() } : {}),
      };
      await onSaveSettings(source, rulesChanged ? value.trim() : undefined, generationChanged ? generation : undefined);
      reset();
    } catch (err) {
      onSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const autoUpdateEnabled = isAutoUpdateEnabled(prefs);
  const updateBusy = checkingUpdate || applyingUpdate || restartingServer;

  const updateStatusText = (() => {
    if (checkingUpdate) return t.update.checking;
    if (applyingUpdate) return t.update.updating;
    if (!updateInfo || updateInfo.status === 'idle') return t.update.statusIdle;
    if (updateInfo.restartRequired || updateInfo.status === 'updated') {
      return t.update.statusUpdated(
        updateInfo.latestVersion ?? updateInfo.currentVersion,
        updateInfo.latestCommit ?? updateInfo.currentCommit,
      );
    }
    if (updateInfo.status === 'available') {
      if (updateInfo.source === 'release' && updateInfo.latestVersion) {
        return t.update.statusAvailableRelease(updateInfo.latestVersion);
      }
      return t.update.statusAvailableBranch(
        updateInfo.latestCommit ?? updateInfo.latestVersion ?? '',
        updateInfo.behindCount,
      );
    }
    if (updateInfo.status === 'error') {
      return t.update.statusError(updateInfo.message ?? '');
    }
    return t.update.statusUpToDate;
  })();

  const updateSkipText = updateInfo?.skipReason ? t.update.skipReasons[updateInfo.skipReason] : null;
  const checkedAtText = updateInfo?.checkedAt
    ? t.update.lastChecked(formatRelativeTime(updateInfo.checkedAt, Date.now(), locale))
    : null;

  return (
    <section className="settings-page" aria-label={t.settings.pageLabel}>
      <form className="settings-section" onSubmit={(event) => void save(event)}>
        <fieldset className="settings-language" disabled={saving || testing}>
          <legend className="settings-label">{t.settings.languageLegend}</legend>
          <div className="settings-language__options">
            {UI_LOCALES.map((option) => (
              <label className="settings-rule-source" key={option}>
                <input
                  type="radio"
                  name={'ui-locale'}
                  value={option}
                  checked={locale === option}
                  onChange={() => void onChangeLocale(option)}
                />
                {LOCALE_LABELS[option]}
              </label>
            ))}
          </div>
          <p className="overlay__note">{t.settings.languageNote}</p>
        </fieldset>

        <fieldset className="generation-settings" disabled={saving || testing}>
          <legend className="settings-label">{t.settings.generationLegend}</legend>
          <select
            className="history-select"
            aria-label={t.settings.generationLegend}
            value={mode}
            onChange={(e) => setEdits({ ...edits, generationMode: e.target.value as GenerationMode })}
          >
            {GENERATION_MODES.map((id) => <option key={id} value={id}>{generationLabels[id]}</option>)}
          </select>
          {mode === 'auto' && (
            <p className="overlay__note">{t.settings.autoNote}</p>
          )}
          {mode === 'session' && (
            <p className="overlay__note">{t.settings.sessionNote}</p>
          )}
          {mode === 'cli' && (
            <>
              <label className="settings-label" htmlFor="cli-model">{t.settings.cliModelLabel}</label>
              <input id="cli-model" className="text-input" value={cliModel} placeholder={t.settings.cliModelPlaceholder}
                onChange={(e) => setEdits({ ...edits, cliModel: e.target.value })} />
              <p className="overlay__note">{t.settings.cliNote}</p>
            </>
          )}
          {mode === 'openai' && (
            <>
              <p className="overlay__note">{t.settings.openaiNote}</p>
              <label className="settings-label" htmlFor="api-url">{t.settings.apiUrlLabel}</label>
              <input id="api-url" type="url" className="text-input" required placeholder="https://api.openai.com/v1"
                value={openaiBaseUrl} spellCheck={false}
                onChange={(e) => setEdits({ ...edits, openaiBaseUrl: e.target.value, openaiApiKey: undefined })} />
              <label className="settings-label" htmlFor="api-model">{t.settings.apiModelLabel}</label>
              <input id="api-model" className="text-input" required value={openaiModel} placeholder={t.settings.apiModelPlaceholder}
                onChange={(e) => setEdits({ ...edits, openaiModel: e.target.value })} />
              <label className="settings-label" htmlFor="api-key">{t.settings.apiKeyLabel}</label>
              <div className="settings-key">
                <input id="api-key" type="password" className="text-input" autoComplete="off"
                  placeholder={hasKey ? (edits.openaiApiKey === '' ? t.settings.apiKeyDeletePlaceholder : t.settings.apiKeyKeepPlaceholder) : t.settings.apiKeyEmptyPlaceholder}
                  value={edits.openaiApiKey ?? ''}
                  onChange={(e) => setEdits({ ...edits, openaiApiKey: e.target.value || undefined })} />
                {hasKey && (
                  <button type="button" className="btn btn-xs" onClick={() =>
                    setEdits({ ...edits, openaiApiKey: edits.openaiApiKey === '' ? undefined : '' })}>
                    {edits.openaiApiKey === '' ? t.settings.apiKeyKeepBtn : t.settings.apiKeyClearBtn}
                  </button>
                )}
              </div>
              <p className="overlay__note">{t.settings.apiKeyNote}</p>
              <button type="button" className="btn btn-sm" disabled={busy || incomplete}
                title={t.settings.testApiTitle} onClick={() => void testApi()}>
                {testing ? t.settings.testingApi : t.settings.testApi}
              </button>
            </>
          )}
        </fieldset>
        <fieldset className="settings-rule-sources" disabled={saving}>
          <legend className="settings-label">{t.settings.ruleSourcesLegend}</legend>
          {COMMIT_RULE_SOURCES.map((option) => (
            <label className="settings-rule-source" key={option}>
              <input
                type="radio"
                name={'commit-rule-source'}
                value={option}
                checked={source === option}
                onChange={() => {
                  setDraftSource(option);
                }}
              />
              {sourceLabels[option]}
            </label>
          ))}
        </fieldset>
        {source === 'global' ? (
          <>
            <label className="settings-label" htmlFor="custom-commit-rules">
              {t.settings.customRulesLabel}
            </label>
            <textarea
              id="custom-commit-rules"
              className="commit-textarea"
              rows={7}
              value={value}
              disabled={saving}
              aria-describedby="custom-commit-rules-description"
              placeholder={t.settings.customRulesPlaceholder}
              onChange={(event) => setDraft(event.target.value)}
            />
            <p id="custom-commit-rules-description" className="overlay__note">
              {needsGlobalRules ? t.settings.needsGlobalRules : t.settings.globalRulesNote}
            </p>
          </>
        ) : (
          <div className="rule-preview" role="region" aria-label={t.settings.previewLabel(sourceLabels[source])} tabIndex={0}>
            {source === 'default'
              ? t.settings.defaultRulesText
              : source === 'history'
                ? historyPreview
                : projectPreview}
          </div>
        )}
        <div className="settings-actions">
          {changed && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={saving || testing}
              onClick={reset}
            >
              {t.settings.discardUnsaved}
            </button>
          )}
          <button
            type="submit"
            className="btn btn-sm btn-primary"
            disabled={!changed || needsGlobalRules || incomplete || testing || saving || busy}
          >
            {saving ? t.settings.saving : t.settings.save}
          </button>
        </div>
      </form>

      <div className="settings-section settings-update" role="region" aria-label={t.update.legend}>
        <div className="settings-update__header">
          <span className="settings-label">{t.update.legend}</span>
          {updateInfo && (
            <span className="settings-update__meta">
              {t.update.currentVersion(updateInfo.currentVersion, updateInfo.currentCommit)}
              {' · '}
              {t.update.installModeLabels[updateInfo.installMode]}
            </span>
          )}
        </div>

        <label className="settings-update__toggle">
          <input
            type="checkbox"
            checked={autoUpdateEnabled}
            disabled={updateBusy}
            onChange={(event) => void onToggleAutoUpdate(event.target.checked)}
          />
          <span>{t.update.autoUpdateLabel}</span>
        </label>
        <p className="overlay__note">{t.update.autoUpdateNote}</p>

        <div className="settings-update__status" role="status">
          <div className="settings-update__status-row">
            <span>{updateStatusText}</span>
            {checkedAtText && <span className="settings-update__time">{checkedAtText}</span>}
          </div>
          {updateSkipText && <p className="settings-update__warn">{updateSkipText}</p>}
          {updateInfo?.releaseNotes && (updateInfo.status === 'available' || updateInfo.restartRequired) && (
            <p className="settings-update__notes">{updateInfo.releaseNotes}</p>
          )}
        </div>

        <div className="settings-update__actions">
          <button
            type="button"
            className="btn btn-sm"
            disabled={updateBusy}
            onClick={() => void onCheckUpdate()}
          >
            {checkingUpdate ? t.update.checking : t.update.checkNow}
          </button>

          {updateInfo?.status === 'available' && !updateInfo.restartRequired && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={updateBusy || updateInfo.canAutoUpdate === false}
              title={updateSkipText ?? undefined}
              onClick={() => void onApplyUpdate()}
            >
              {applyingUpdate ? t.update.updating : t.update.updateNow}
            </button>
          )}

          {updateInfo?.restartRequired && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={restartingServer}
              onClick={() => void onRestartServer()}
            >
              {restartingServer ? t.update.restarting : t.update.restartNow}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
