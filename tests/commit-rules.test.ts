import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { discoverCommitRules, generateRuleBasedDraft } from '../src/shared/commit-rules.js';
import type { GitFileEntry } from '../src/shared/types.js';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-rules-'));
  tempDirs.push(dir);
  return fs.realpathSync(dir);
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
});
