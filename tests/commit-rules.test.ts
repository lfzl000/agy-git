import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { handleToolCall } from '../src/server/tools.js';
import { discoverCommitRules, generateRuleBasedDraft } from '../src/shared/commit-rules.js';
import { runGit } from '../src/shared/git.js';
import { PluginStore } from '../src/shared/store.js';
import type { GitFileEntry } from '../src/shared/types.js';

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
});
