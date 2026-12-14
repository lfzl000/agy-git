import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { handleToolCall } from '../src/server/tools.js';
import { buildCommitPrompt } from '../src/server/ai-draft.js';
import { describeHistoryCommitRules, discoverCommitRules, generateRuleBasedDraft } from '../src/shared/commit-rules.js';
import { runGit } from '../src/shared/git.js';
import { PluginStore } from '../src/shared/store.js';
import type { CommitLogEntry, CommitRuleInfo, GitFileEntry } from '../src/shared/types.js';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-rules-'));
  tempDirs.push(dir);
  return fs.realpathSync(dir);
}

function makeFileEntry(filePath: string, untracked = false): GitFileEntry {
  return {
    path: filePath,
    indexStatus: untracked ? ' ' : 'M',
    workTreeStatus: untracked ? '?' : 'M',
    staged: false,
    unstaged: !untracked,
    untracked,
    conflicted: false,
    statusCode: untracked ? '?' : ' M',
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('commit-rules discovery & drafting', () => {
  it('discovers nested AGENTS.md and .agents/rules files from target dir up to repoRoot', () => {
    const root = makeTempDir();
    fs.writeFileSync(
      path.join(root, 'AGENTS.md'),
      '# Project Rules\n\n## Git Commit 规范\n- 使用 Conventional Commits (`type(scope): description`)\n- 提交信息使用简体中文\n',
      'utf8',
    );
    fs.mkdirSync(path.join(root, '.agents', 'rules'), { recursive: true });
    fs.writeFileSync(
      path.join(root, '.agents', 'rules', 'git.md'),
      '# Extra Git Rule\n禁止 trailer (do not add Antigravity-Session)\n',
      'utf8',
    );
    fs.mkdirSync(path.join(root, 'packages', 'ui'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'packages', 'ui', 'AGENTS.md'),
      '# UI Package\nKeep UI commit messages concise.\n',
      'utf8',
    );

    const rules = discoverCommitRules(root, ['packages/ui/Button.tsx']);

    expect(rules.sourceFiles).toContain('AGENTS.md');
    expect(rules.sourceFiles).toContain('.agents/rules/git.md');
    expect(rules.sourceFiles).toContain('packages/ui/AGENTS.md');
    expect(rules.detectedStyle).toBe('conventional');
    expect(rules.language).toBe('zh');
    expect(rules.allowSessionTrailer).toBe(false);
    expect(rules.previewExcerpt).toContain('Keep UI commit messages concise.');
  });

  it('previews only commit sections and their nested examples across project rule files', () => {
    const root = makeTempDir();
    fs.writeFileSync(path.join(root, 'AGENTS.md'), [
      '## 核心玩法规则',
      '- 有效交换立即提交并播放动画。',
      '玩法说明。'.repeat(2000),
      '## 提交信息规范',
      '首行使用标签加中文简述。',
      '### 示例',
      '`[Mod] 更新卡牌排序逻辑`',
      '## 编码规范',
      '公开方法需要 XML 注释。',
    ].join('\n'));
    fs.writeFileSync(path.join(root, 'CLAUDE.md'), '## Commit Guidelines\nUse English.\n');
    fs.writeFileSync(path.join(root, 'GEMINI.md'), '## 核心玩法规则\n有效交换立即提交。\n');

    const rules = discoverCommitRules(root);

    expect(rules.previewExcerpt).toContain('### [AGENTS.md]\n## 提交信息规范');
    expect(rules.previewExcerpt).toContain('首行使用标签加中文简述。');
    expect(rules.previewExcerpt).toContain('`[Mod] 更新卡牌排序逻辑`');
    expect(rules.previewExcerpt).toContain('### [CLAUDE.md]\n## Commit Guidelines\nUse English.');
    expect(rules.previewExcerpt).not.toMatch(/核心玩法|有效交换|编码规范|GEMINI\.md/);
  });

  it('returns an empty preview when project files contain no commit rules', () => {
    const root = makeTempDir();
    fs.writeFileSync(path.join(root, 'AGENTS.md'), '## 编码规范\n- 使用 4 空格缩进。\n');

    expect(discoverCommitRules(root).previewExcerpt).toBe('');
  });

  it('preserves existing global settings and uses the selected rule source for preview, drafts and commits', async () => {
    const repoPath = makeTempDir();
    const store = new PluginStore(makeTempDir());
    const opts = { skipRemoteLookup: true, skipDiscovery: true };
    const call = (name: string, args: Record<string, unknown> = {}) =>
      handleToolCall(store, name, { repoPath, ...args }, opts);
    await runGit(repoPath, ['init', '-b', 'main']);
    await runGit(repoPath, ['config', 'user.name', 'Test User']);
    await runGit(repoPath, ['config', 'user.email', 'test@example.com']);
    await runGit(repoPath, ['config', 'commit.template', '.gitmessage']);
    fs.writeFileSync(path.join(repoPath, '.gitmessage'), '[<ticket>] <type>: <subject>\n');
    fs.writeFileSync(path.join(repoPath, 'AGENTS.md'), '## Commit Guidelines\nWrite commit messages in English.\n');
    fs.writeFileSync(path.join(repoPath, 'file.ts'), 'export const value = 1;\n');

    const customCommitRules = '格式：`【<type>】<subject>`\n使用简体中文，仅单行。禁止溯源标记。';
    const saved = await handleToolCall(store, 'app_update_prefs', { customCommitRules: `  ${customCommitRules}\n` }, opts);
    expect(saved.isError).toBeUndefined();
    expect(new PluginStore(store.dataDir).getPrefs().customCommitRules).toBe(customCommitRules);
    const panel = await call('app_refresh_state');
    expect(panel.structuredContent?.commitRules).toMatchObject({ source: 'global', previewExcerpt: customCommitRules });
    const otherRepo = makeTempDir();
    await runGit(otherRepo, ['init', '-b', 'main']);
    fs.writeFileSync(path.join(otherRepo, 'AGENTS.md'), '## Commit Guidelines\nUse Conventional Commits.\n');
    const otherPanel = await call('app_refresh_state', { repoPath: otherRepo });
    expect(otherPanel.structuredContent?.commitRules).toMatchObject({ source: 'global', previewExcerpt: customCommitRules });
    const context = await call('git_commit_context', { files: ['file.ts'] });
    const activeRules = context.structuredContent?.commitRules as CommitRuleInfo;
    expect(activeRules.rawExcerpt).toBe(customCommitRules);
    const prompt = buildCommitPrompt({ repoRoot: repoPath, branch: 'main', files: ['file.ts'], commitRules: activeRules, diff: '' });
    expect(prompt).toContain(customCommitRules);
    expect(prompt).not.toMatch(/Write commit messages in English|2~4 条/);
    const draft = await call('app_generate_fast_draft', { files: ['file.ts'] });
    expect(draft.structuredContent?.draft).toMatchObject({ message: '【feat】新增 file.ts' });
    const commit = await call('git_commit', {
      files: ['file.ts'], sessionId: 'test-conversation', message: '【feat】新增 file.ts', includeSessionTrailer: true,
    });
    expect(commit.isError).toBeUndefined();
    const { stdout } = await runGit(repoPath, ['log', '-1', '--format=%B']);
    expect(stdout.trim()).toBe('【feat】新增 file.ts');

    const project = await call('app_update_prefs', { commitRuleSource: 'project' });
    expect(project.structuredContent?.commitRules).toMatchObject({
      source: 'project',
      language: 'en',
      parsedFormat: { template: '[<ticket>] <type>: <subject>' },
    });
    const projectDraft = await call('app_generate_fast_draft', { files: ['AGENTS.md'] });
    expect(projectDraft.structuredContent?.draft).toMatchObject({ message: expect.stringMatching(/^\[TICKET\]/) });

    const defaults = await call('app_update_prefs', { commitRuleSource: 'default' });
    expect(defaults.structuredContent?.commitRules).toMatchObject({
      source: 'default', sourceFiles: [], rawExcerpt: expect.stringContaining('Conventional Commits'),
    });
    const defaultDraft = await call('app_generate_fast_draft', { files: ['AGENTS.md'] });
    expect(defaultDraft.structuredContent?.draft).toMatchObject({ message: expect.stringMatching(/^docs(?:\([^)]+\))?: /) });
    expect(new PluginStore(store.dataDir).getPrefs()).toMatchObject({ commitRuleSource: 'default', customCommitRules });

    const blank = await call('app_update_prefs', { commitRuleSource: 'global', customCommitRules: '  \n' });
    expect(blank.isError).toBe(true);
    expect(store.getPrefs().commitRuleSource).toBe('default');
    const global = await call('app_update_prefs', { commitRuleSource: 'global' });
    expect(global.structuredContent?.commitRules).toMatchObject({ source: 'global', previewExcerpt: customCommitRules });
  });

  it('detects English commit rules and generates rule-based draft', () => {
    const root = makeTempDir();
    fs.writeFileSync(
      path.join(root, 'AGENTS.md'),
      '## Commit Guidelines\nUse Conventional Commits. All commit messages must be english.\n',
      'utf8',
    );

    const rules = discoverCommitRules(root, ['src/auth/login.ts']);
    expect(rules.detectedStyle).toBe('conventional');
    expect(rules.language).toBe('en');
    expect(rules.allowSessionTrailer).toBe(true);

    const files: GitFileEntry[] = [
      {
        path: 'src/auth/login.ts',
        indexStatus: ' ',
        workTreeStatus: '?',
        staged: false,
        unstaged: false,
        untracked: true,
        conflicted: false,
        statusCode: '?',
      },
    ];

    const draft = generateRuleBasedDraft(files, rules, { title: 'Add OAuth login handler' });
    expect(draft).toBe('feat(auth): Add OAuth login handler');
  });

  it('supports custom bracket and Chinese bracket templates without forcing conventional format', () => {
    const root1 = makeTempDir();
    fs.writeFileSync(
      path.join(root1, 'AGENTS.md'),
      '## Commit 格式\n格式：`[<type>] <subject>`\n使用简体中文，单行提交，不要正文。\n',
      'utf8',
    );
    const rules1 = discoverCommitRules(root1, ['src/ui/App.tsx']);
    expect(rules1.detectedStyle).toBe('custom');
    expect(rules1.parsedFormat?.template).toBe('[<type>] <subject>');
    expect(rules1.parsedFormat?.scopeMode).toBe('forbidden');
    expect(rules1.parsedFormat?.bodyMode).toBe('single-line');
    expect(
      generateRuleBasedDraft([makeFileEntry('src/ui/App.tsx'), makeFileEntry('src/ui/Header.tsx')], rules1, {
        title: '修复按钮点击无响应问题。',
      }),
    ).toBe('[fix] 修复按钮点击无响应问题');

    const root2 = makeTempDir();
    fs.writeFileSync(
      path.join(root2, 'AGENTS.md'),
      '## 提交规范\n模板：`【<type>】<subject>`\n- 允许类型：`新增`、`修复`、`优化`\n',
      'utf8',
    );
    const rules2 = discoverCommitRules(root2, ['src/core/engine.ts']);
    expect(rules2.detectedStyle).toBe('custom');
    expect(
      generateRuleBasedDraft([makeFileEntry('src/core/engine.ts')], rules2, {
        title: '性能优化与缓存提速',
      }),
    ).toBe('【优化】性能优化与缓存提速');

    const root3 = makeTempDir();
    fs.writeFileSync(
      path.join(root3, 'AGENTS.md'),
      '## 提交格式\n`【<scope>】<subject>`\n',
      'utf8',
    );
    const rules3 = discoverCommitRules(root3, ['src/auth/token.ts']);
    expect(rules3.detectedStyle).toBe('custom');
    expect(rules3.parsedFormat?.scopeMode).toBe('required');
    expect(
      generateRuleBasedDraft([makeFileEntry('src/auth/token.ts')], rules3, {
        title: '刷新鉴权令牌',
      }),
    ).toBe('【auth】刷新鉴权令牌');
  });

  it('respects no-scope template, uppercase types, gitmoji-conventional, and ticket extraction', () => {
    const rootNoScope = makeTempDir();
    fs.writeFileSync(
      path.join(rootNoScope, 'AGENTS.md'),
      '## Git Commit\n格式：`<type>: <subject>`\n允许类型：`FEAT`、`FIX`、`CHORE`\n最多 30 字，使用简体中文。\n',
      'utf8',
    );
    const rulesNoScope = discoverCommitRules(rootNoScope, ['src/auth/login.ts']);
    expect(rulesNoScope.parsedFormat?.scopeMode).toBe('forbidden');
    expect(rulesNoScope.parsedFormat?.allowedTypes).toEqual(['FEAT', 'FIX', 'CHORE']);
    const shortDraft = generateRuleBasedDraft([makeFileEntry('src/auth/login.ts', true)], rulesNoScope, {
      title: '实现一个非常非常长且超过三十个字符限制的新功能描述内容',
    });
    expect(shortDraft.startsWith('FEAT: ')).toBe(true);
    expect(shortDraft).not.toContain('(auth)');
    expect(shortDraft.length).toBeLessThanOrEqual(30);

    const rootCombo = makeTempDir();
    fs.writeFileSync(
      path.join(rootCombo, 'AGENTS.md'),
      '## Git Commit\n格式：`<emoji> <type>(<scope>): <subject>`\nUse Conventional Commits with Gitmoji in English.\n',
      'utf8',
    );
    const rulesCombo = discoverCommitRules(rootCombo, ['src/auth/login.ts']);
    expect(rulesCombo.detectedStyle).toBe('gitmoji-conventional');
    expect(
      generateRuleBasedDraft([makeFileEntry('src/auth/login.ts')], rulesCombo, {
        title: 'Fix login crash on empty token',
      }),
    ).toBe('🐛 fix(auth): Fix login crash on empty token');

    const rootTicket = makeTempDir();
    fs.writeFileSync(
      path.join(rootTicket, 'AGENTS.md'),
      '## Commit Format\nFormat: `[<ticket>] <type>: <subject>`\n',
      'utf8',
    );
    const rulesTicket = discoverCommitRules(rootTicket, ['src/api.ts']);
    expect(
      generateRuleBasedDraft([makeFileEntry('src/api.ts', true)], rulesTicket, {
        title: 'add user profile endpoint',
        branch: 'feat/JIRA-123-user-profile',
      }),
    ).toBe('[JIRA-123] feat: add user profile endpoint');
    expect(
      generateRuleBasedDraft([makeFileEntry('src/api.ts', true)], rulesTicket, {
        title: 'add user profile endpoint',
        branch: 'main',
      }),
    ).toBe('[TICKET] feat: add user profile endpoint');
  });

  it('discovers CLAUDE.md, .cursor/rules/*.mdc, and git commit.template, and isolates reply language from commit rules', () => {
    const root = makeTempDir();
    fs.writeFileSync(
      path.join(root, 'CLAUDE.md'),
      '# 全局回复语言规则\n所有回复均使用简体中文。\n\n## Commit Guidelines\nUse Conventional Commits. All commit messages must be english. Lowercase subject.\n',
      'utf8',
    );
    fs.mkdirSync(path.join(root, '.cursor', 'rules'), { recursive: true });
    fs.writeFileSync(
      path.join(root, '.cursor', 'rules', 'commit.mdc'),
      '## Commit Rules\nAlways use single-line commit messages.\n',
      'utf8',
    );
    fs.mkdirSync(path.join(root, '.git'), { recursive: true });
    fs.writeFileSync(
      path.join(root, '.gitmessage'),
      '# comment line\n[<ticket>] <type>: <subject>\n',
      'utf8',
    );
    fs.writeFileSync(
      path.join(root, '.git', 'config'),
      '[core]\n\tbare = false\n[commit]\n\ttemplate = .gitmessage\n',
      'utf8',
    );

    const rules = discoverCommitRules(root, ['src/index.ts']);
    expect(rules.sourceFiles).toContain('CLAUDE.md');
    expect(rules.sourceFiles).toContain('.cursor/rules/commit.mdc');
    expect(rules.sourceFiles).toContain('git:commit.template');
    expect(rules.previewExcerpt).toContain('### [git:commit.template]\n[<ticket>] <type>: <subject>');
    expect(rules.language).toBe('en');
    expect(rules.parsedFormat?.lowercaseSubject).toBe(true);
    expect(rules.parsedFormat?.template).toBe('[<ticket>] <type>: <subject>');

    const draft = generateRuleBasedDraft([makeFileEntry('src/index.ts', true)], rules, {
      title: 'Add startup hook',
      branch: 'feat/ABC-42-hook',
    });
    expect(draft).toBe('[ABC-42] feat: add startup hook');
  });

  it('app_generate_fast_draft ignores unrelated session titles when explicit files are passed without sessionId', async () => {
    const repo = makeTempDir();
    await runGit(repo, ['init', '-b', 'main']);
    await runGit(repo, ['config', 'user.name', 'Test User']);
    await runGit(repo, ['config', 'user.email', 'test@example.com']);
    fs.writeFileSync(path.join(repo, 'AGENTS.md'), '## Commit\n格式：`[<type>] <subject>`\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'a.ts'), 'export const a = 1;\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'b.ts'), 'export const b = 1;\n', 'utf8');
    await runGit(repo, ['add', '-A']);
    await runGit(repo, ['commit', '-m', 'chore: init']);

    fs.writeFileSync(path.join(repo, 'a.ts'), 'export const a = 2;\n', 'utf8');
    fs.writeFileSync(path.join(repo, 'b.ts'), 'export const b = 2;\n', 'utf8');

    const dataDir = makeTempDir();
    const store = new PluginStore(dataDir);
    store.recordSessionFiles(repo, 'conv-other', ['a.ts'], {
      toolName: 'edit_file',
      title: 'Unrelated session task for file A',
      lastUserInput: 'Unrelated session task for file A',
    });

    // b.ts is unassigned, so passing explicit files: ['b.ts'] without sessionId must NOT borrow conv-other's title
    const res = await handleToolCall(
      store,
      'app_generate_fast_draft',
      { repoPath: repo, files: ['b.ts'] },
      { skipRemoteLookup: true },
    );
    const sc = res.structuredContent as { draft?: { message?: string } };
    expect(sc.draft?.message).toContain('[refactor]');
    expect(sc.draft?.message).not.toContain('Unrelated session task');
  });

  it('infers bracket, conventional, and empty history commit styles while stripping session trailers and merge commits', () => {
    const makeLog = (
      subject: string,
      opts: { body?: string; parents?: string[] } = {},
    ): CommitLogEntry => ({
      hash: '1234567890abcdef1234567890abcdef12345678',
      shortHash: '1234567',
      author: 'Test User',
      date: '2026-12-14T10:00:00Z',
      subject,
      body: opts.body ?? '',
      parents: opts.parents ?? ['0000000000000000000000000000000000000000'],
      refs: [],
    });

    const bracketRules = describeHistoryCommitRules([
      makeLog("Merge branch 'feature/x' into main", { parents: ['p1', 'p2'] }),
      makeLog('[Mod] 优化面板布局结构', {
        body: '- 调整宽度断点\n\nAntigravity-Session: conv-secret-1',
      }),
      makeLog('[Add] 新增历史提交参考能力'),
      makeLog('[Optm] 提升 diff 渲染性能', {
        body: 'Antigravity-Session: conv-secret-2',
      }),
    ]);

    expect(bracketRules.source).toBe('history');
    expect(bracketRules.detectedStyle).toBe('custom');
    expect(bracketRules.language).toBe('zh');
    expect(bracketRules.parsedFormat?.template).toBe('[<type>] <subject>');
    expect(bracketRules.parsedFormat?.scopeMode).toBe('forbidden');
    expect(bracketRules.parsedFormat?.allowedTypes).toEqual(expect.arrayContaining(['Mod', 'Add', 'Optm']));
    expect(bracketRules.rawExcerpt).toContain('[Mod] 优化面板布局结构');
    expect(bracketRules.rawExcerpt).toContain('- 调整宽度断点');
    expect(bracketRules.rawExcerpt).not.toContain('conv-secret-1');
    expect(bracketRules.rawExcerpt).not.toContain('conv-secret-2');
    expect(bracketRules.previewExcerpt).not.toContain('Antigravity-Session');
    expect(bracketRules.rawExcerpt).not.toContain("Merge branch 'feature/x'");

    expect(
      generateRuleBasedDraft([makeFileEntry('src/feature.ts', true)], bracketRules, {
        title: '新增搜索过滤功能',
      }),
    ).toBe('[Add] 新增搜索过滤功能');
    expect(
      generateRuleBasedDraft([makeFileEntry('src/perf.ts')], bracketRules, {
        title: '优化列表渲染性能',
      }),
    ).toBe('[Optm] 优化列表渲染性能');

    const convRules = describeHistoryCommitRules([
      makeLog('feat: add dark theme toggle'),
      makeLog('fix: prevent duplicate toast'),
      makeLog('refactor: simplify store helpers'),
    ]);
    expect(convRules.detectedStyle).toBe('conventional');
    expect(convRules.language).toBe('en');
    expect(convRules.parsedFormat?.template).toBe('<type>: <subject>');
    expect(convRules.parsedFormat?.scopeMode).toBe('forbidden');
    expect(convRules.parsedFormat?.bodyMode).toBe('single-line');
    expect(convRules.parsedFormat?.lowercaseSubject).toBe(true);
    expect(
      generateRuleBasedDraft([makeFileEntry('src/ui/Theme.tsx', true), makeFileEntry('src/ui/App.tsx')], convRules, {
        title: 'Add compact mode',
      }),
    ).toBe('feat: add compact mode');

    const emptyRules = describeHistoryCommitRules([]);
    expect(emptyRules.source).toBe('history');
    expect(emptyRules.previewExcerpt).toBe('');
    expect(emptyRules.detectedStyle).toBe('conventional');
    expect(emptyRules.rawExcerpt).toContain('Conventional Commits');
  });

  it('supports history rule source end-to-end across preview, prefs, context, prompt, and fast draft', async () => {
    const repoPath = makeTempDir();
    const store = new PluginStore(makeTempDir());
    const opts = { skipRemoteLookup: true, skipDiscovery: true };
    const call = (name: string, args: Record<string, unknown> = {}) =>
      handleToolCall(store, name, { repoPath, ...args }, opts);

    await runGit(repoPath, ['init', '-b', 'main']);
    await runGit(repoPath, ['config', 'user.name', 'Test User']);
    await runGit(repoPath, ['config', 'user.email', 'test@example.com']);
    fs.writeFileSync(path.join(repoPath, 'AGENTS.md'), '## Commit\nUse English Conventional Commits.\n', 'utf8');

    // Empty repo before first commit falls back cleanly.
    const emptyPanel = await call('app_refresh_state');
    expect(emptyPanel.structuredContent?.historyRules).toMatchObject({ source: 'history', previewExcerpt: '' });

    fs.writeFileSync(path.join(repoPath, 'a.ts'), 'export const a = 1;\n', 'utf8');
    await runGit(repoPath, ['add', 'a.ts']);
    await runGit(repoPath, ['commit', '-m', '[Add] 新增基础模块\n\nAntigravity-Session: old-conv-1']);

    fs.writeFileSync(path.join(repoPath, 'a.ts'), 'export const a = 2;\n', 'utf8');
    await runGit(repoPath, ['add', 'a.ts']);
    await runGit(repoPath, ['commit', '-m', '[Mod] 调整导出常量\n\n- 更新常量值']);

    // Even while another source is active, app_refresh_state returns historyRules for preview.
    const previewPanel = await call('app_refresh_state');
    expect(previewPanel.structuredContent?.historyRules).toMatchObject({
      source: 'history',
      detectedStyle: 'custom',
      previewExcerpt: expect.stringContaining('[Mod] 调整导出常量'),
    });
    expect(String((previewPanel.structuredContent?.historyRules as CommitRuleInfo).previewExcerpt)).not.toContain(
      'old-conv-1',
    );

    const updated = await call('app_update_prefs', { commitRuleSource: 'history' });
    expect(updated.isError).toBeUndefined();
    expect(new PluginStore(store.dataDir).getPrefs().commitRuleSource).toBe('history');
    expect(updated.structuredContent?.commitRules).toMatchObject({
      source: 'history',
      parsedFormat: { template: '[<type>] <subject>' },
    });

    fs.writeFileSync(path.join(repoPath, 'b.ts'), 'export const b = 1;\n', 'utf8');
    const context = await call('git_commit_context', { files: ['b.ts'] });
    const rules = context.structuredContent?.commitRules as CommitRuleInfo;
    expect(rules.source).toBe('history');
    expect(context.content[0]?.text).toContain('## 参考的历史提交');
    expect(context.content[0]?.text).toContain('[Add] 新增基础模块');
    expect(context.content[0]?.text).not.toContain('old-conv-1');

    const prompt = buildCommitPrompt({
      repoRoot: repoPath,
      branch: 'main',
      files: ['b.ts'],
      commitRules: rules,
      diff: '+export const b = 1;',
    });
    expect(prompt).toContain('## 参考的历史提交');
    expect(prompt).toContain('模仿其格式');
    expect(prompt).toContain('[Mod] 调整导出常量');

    const fastDraft = await call('app_generate_fast_draft', { files: ['b.ts'] });
    expect(fastDraft.structuredContent?.draft).toMatchObject({
      message: '[Add] 新增 b.ts',
    });
  });
});
