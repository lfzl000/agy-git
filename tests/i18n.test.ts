import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { handleToolCall } from '../src/server/tools.js';
import { PluginStore } from '../src/shared/store.js';
import { normalizeLocale, type GitFileEntry } from '../src/shared/types.js';
import { groupChanges, groupSessions } from '../src/ui/changes-tree.js';
import { formatLineCounts } from '../src/ui/commit-tree.js';
import { getGenerationLabels } from '../src/ui/generation.js';
import { buildRefGroups } from '../src/ui/history.js';
import { LOCALE_LABELS, MESSAGES, getMessages } from '../src/ui/i18n.js';
import { formatAbsoluteTime, formatRelativeTime } from '../src/ui/time.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempDirs: string[] = [];

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-i18n-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function collectShape(obj: unknown, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        for (const [ck, cv] of collectShape(v, next)) out.set(ck, cv);
      } else {
        out.set(next, typeof v);
      }
    }
  }
  return out;
}

function collectStrings(obj: unknown, prefix = ''): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${k}` : k;
      if (typeof v === 'string') out.push([next, v]);
      else if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...collectStrings(v, next));
    }
  }
  return out;
}

function sampleFile(filePath: string, patch: Partial<GitFileEntry> = {}): GitFileEntry {
  return {
    path: filePath,
    indexStatus: ' ',
    workTreeStatus: 'M',
    staged: false,
    unstaged: true,
    untracked: false,
    conflicted: false,
    statusCode: 'M',
    ...patch,
  };
}

describe('i18n dictionaries', () => {
  it('keeps zh and en message trees structurally identical with non-empty strings', () => {
    const zhShape = collectShape(MESSAGES.zh);
    const enShape = collectShape(MESSAGES.en);
    expect([...enShape.entries()]).toEqual([...zhShape.entries()]);

    for (const [key, val] of collectStrings(MESSAGES.zh)) {
      expect(val.trim().length, `zh.${key} must not be empty`).toBeGreaterThan(0);
    }
    for (const [key, val] of collectStrings(MESSAGES.en)) {
      expect(val.trim().length, `en.${key} must not be empty`).toBeGreaterThan(0);
      expect(val, `en.${key} must not contain CJK characters`).not.toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it('normalizes unknown locales back to zh', () => {
    expect(normalizeLocale('en')).toBe('en');
    expect(normalizeLocale('zh')).toBe('zh');
    expect(normalizeLocale(undefined)).toBe('zh');
    expect(normalizeLocale('fr')).toBe('zh');
    expect(LOCALE_LABELS).toEqual({ zh: '简体中文', en: 'English' });
  });
});

describe('localized UI helpers', () => {
  it('formats relative and absolute timestamps per locale', () => {
    const now = Date.UTC(2026, 11, 14, 12, 0, 0);
    const justNow = new Date(now - 20_000).toISOString();
    const fiveMin = new Date(now - 5 * 60_000).toISOString();
    const twoHours = new Date(now - 2 * 3600_000).toISOString();
    const threeDays = new Date(now - 3 * 86_400_000).toISOString();

    expect(formatRelativeTime(justNow, now, 'zh')).toBe('刚刚');
    expect(formatRelativeTime(fiveMin, now, 'zh')).toBe('5 分钟前');
    expect(formatRelativeTime(twoHours, now, 'zh')).toBe('2 小时前');
    expect(formatRelativeTime(threeDays, now, 'zh')).toBe('3 天前');

    expect(formatRelativeTime(justNow, now, 'en')).toBe('just now');
    expect(formatRelativeTime(fiveMin, now, 'en')).toBe('5m ago');
    expect(formatRelativeTime(twoHours, now, 'en')).toBe('2h ago');
    expect(formatRelativeTime(threeDays, now, 'en')).toBe('3d ago');

    expect(formatAbsoluteTime(justNow, 'en')).not.toBe('');
    expect(formatAbsoluteTime(justNow, 'zh')).not.toBe('');
  });

  it('localizes change groups, session groups, ref groups, binary label, and generation modes', () => {
    const zhGroups = groupChanges([sampleFile('a.ts')], 'zh');
    const enGroups = groupChanges([sampleFile('a.ts')], 'en');
    expect(zhGroups.map((g) => g.title)).toEqual(['合并冲突', '已暂存的更改', '更改', '未跟踪的更改']);
    expect(enGroups.map((g) => g.title)).toEqual([
      'Merge Conflicts',
      'Staged Changes',
      'Changes',
      'Untracked Files',
    ]);

    const sessions = [
      {
        conversationId: 'c1',
        title: 'Add i18n',
        isCurrent: true,
        isUnassigned: false,
        updatedAt: '2026-12-14T00:00:00.000Z',
        files: [{ ...sampleFile('src/a.ts'), sharedWith: [], tools: [] }],
      },
      {
        conversationId: 'unassigned',
        title: '未归属 / 手动改动',
        subtitle: '由编辑器手动修改或插件启用前产生的变更',
        isCurrent: false,
        isUnassigned: true,
        updatedAt: '1970-01-01T00:00:00.000Z',
        files: [{ ...sampleFile('src/b.ts'), sharedWith: [], tools: [] }],
      },
    ];
    const enSessions = groupSessions(sessions, 'en');
    expect(enSessions[0]?.title).toBe('Current Session · Add i18n');
    expect(enSessions[1]?.title).toBe('Unassigned / Manual Changes');
    expect(enSessions[1]?.badge).toBe('Unassigned');

    const refs = {
      branches: [
        { name: 'main', current: true, remote: false },
        { name: 'origin/main', current: false, remote: true },
      ],
      tags: [{ name: 'v1.0.0' }],
    };
    expect(buildRefGroups(refs, 'zh').map((g) => g.title)).toEqual(['本地', '远程', '标签']);
    expect(buildRefGroups(refs, 'en').map((g) => g.title)).toEqual(['Local', 'Remote', 'Tags']);

    expect(formatLineCounts(null, null, 'zh')).toBe('二进制');
    expect(formatLineCounts(null, null, 'en')).toBe('Binary');

    expect(getGenerationLabels('zh').auto).toBe('自动选择（后台）');
    expect(getGenerationLabels('en').auto).toBe('Auto (Background)');
    expect(getMessages('en').app.tabSettings).toBe('Settings');
  });
});

describe('locale persistence and SettingsPage wiring', () => {
  it('persists locale via app_update_prefs and rejects unsupported locales', async () => {
    const store = new PluginStore(tempDir());
    const enRes = await handleToolCall(store, 'app_update_prefs', { locale: 'en' });
    expect(enRes.isError).toBeFalsy();
    expect(store.getPrefs().locale).toBe('en');

    const zhRes = await handleToolCall(store, 'app_update_prefs', { locale: 'zh' });
    expect(zhRes.isError).toBeFalsy();
    expect(store.getPrefs().locale).toBe('zh');

    const invalidRes = await handleToolCall(store, 'app_update_prefs', { locale: 'jp' });
    expect(invalidRes.isError).toBe(true);
    expect(store.getPrefs().locale).toBe('zh');
  });

  it('wires LocaleContext and SettingsPage language switcher', () => {
    const app = fs.readFileSync(path.join(ROOT, 'src/ui/App.tsx'), 'utf8');
    const settings = fs.readFileSync(path.join(ROOT, 'src/ui/components/SettingsPage.tsx'), 'utf8');
    expect(app).toContain('<LocaleContext.Provider value={locale}>');
    expect(app).toContain('onChangeLocale={handleChangeLocale}');
    expect(settings).toContain('UI_LOCALES.map');
    expect(settings).toContain('onChange={() => void onChangeLocale(option)}');
  });
});
