import { afterEach, describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { handleHookPayload } from '../src/hook/index.js';
import { getRepoStatus, runGit } from '../src/shared/git.js';
import { PluginStore } from '../src/shared/store.js';

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return fs.realpathSync(dir);
}

async function createTempGitRepo(): Promise<string> {
  const repo = createTempDir('agy-git-hook-repo-');
  await runGit(repo, ['init', '-b', 'main']);
  await runGit(repo, ['config', 'user.name', 'Test User']);
  await runGit(repo, ['config', 'user.email', 'test@example.com']);
  fs.writeFileSync(path.join(repo, 'README.md'), '# demo\n', 'utf8');
  await runGit(repo, ['add', '-A']);
  await runGit(repo, ['commit', '-m', 'chore: init']);
  return repo;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('hook session tracking', () => {
  it('tracks explicit edits, apply_edits, run_command incremental diffs, and shared files across sessions', async () => {
    const repo = await createTempGitRepo();
    const dataDir = createTempDir('agy-git-hook-data-');

    const convA = 'conv-alpha-1111';
    const convB = 'conv-beta-2222';

    // Session A starts and edits README.md + shared.ts
    await handleHookPayload(
      {
        hookEventName: 'SessionStart',
        conversationId: convA,
        cwd: repo,
        lastUserInput: '实现会话 A 功能',
      },
      dataDir,
    );

    fs.writeFileSync(path.join(repo, 'README.md'), '# updated by A\n', 'utf8');
    await handleHookPayload(
      {
        hookEventName: 'PostToolUse',
        conversationId: convA,
        cwd: repo,
        lastUserInput: '实现会话 A 功能',
        toolCall: {
          name: 'edit_file',
          args: { Path: path.join(repo, 'README.md') },
        },
      },
      dataDir,
    );

    fs.writeFileSync(path.join(repo, 'shared.ts'), 'export const s = "A";\n', 'utf8');
    await handleHookPayload(
      {
        hookEventName: 'PostToolUse',
        conversationId: convA,
        cwd: repo,
        toolCall: {
          name: 'mcp_agy-fast_fast_apply_edits',
          args: {
            cwd: repo,
            edits: [{ path: 'shared.ts', create: 'export const s = "A";\n' }],
          },
        },
      },
      dataDir,
    );

    // PreInvocation snapshots before run_command creates generated.json
    await handleHookPayload(
      {
        hookEventName: 'PreInvocation',
        conversationId: convA,
        cwd: repo,
        lastUserInput: '运行脚本生成文件',
      },
      dataDir,
    );

    fs.writeFileSync(path.join(repo, 'generated.json'), '{"ok":true}\n', 'utf8');
    await handleHookPayload(
      {
        hookEventName: 'PostToolUse',
        conversationId: convA,
        cwd: repo,
        toolCall: {
          name: 'run_command',
          args: { CommandLine: 'echo gen > generated.json' },
        },
      },
      dataDir,
    );

    // Session B also modifies shared.ts
    await handleHookPayload(
      {
        hookEventName: 'SessionStart',
        conversationId: convB,
        cwd: repo,
        lastUserInput: '修复会话 B 问题',
      },
      dataDir,
    );
    fs.writeFileSync(path.join(repo, 'shared.ts'), 'export const s = "AB";\n', 'utf8');
    await handleHookPayload(
      {
        hookEventName: 'PostToolUse',
        conversationId: convB,
        cwd: repo,
        lastUserInput: '修复会话 B 问题',
        toolCall: {
          name: 'write_file',
          args: { Path: path.join(repo, 'shared.ts') },
        },
      },
      dataDir,
    );

    // Unassigned manual file outside any hook
    fs.writeFileSync(path.join(repo, 'manual.txt'), 'manual edit\n', 'utf8');

    const store = new PluginStore(dataDir);
    const status = await getRepoStatus(repo);
    const groups = await store.buildSessionGroups(repo, status.files, convA);

    const groupA = groups.find((g) => g.conversationId === convA);
    const groupB = groups.find((g) => g.conversationId === convB);
    const unassigned = groups.find((g) => g.isUnassigned);

    expect(groupA?.isCurrent).toBe(true);
    expect(groupA?.files.map((f) => f.path).sort()).toEqual(['README.md', 'generated.json', 'shared.ts']);
    expect(groupA?.files.find((f) => f.path === 'shared.ts')?.sharedWith).toEqual([convB]);

    expect(groupB?.files.map((f) => f.path)).toEqual(['shared.ts']);
    expect(groupB?.files[0]?.sharedWith).toEqual([convA]);

    expect(unassigned?.files.map((f) => f.path)).toEqual(['manual.txt']);
  });

  it('executes bin/agy-git-hook cleanly via stdin and fails open on invalid JSON', async () => {
    const repo = await createTempGitRepo();
    const dataDir = createTempDir('agy-git-hook-bin-data-');
    const hookBin = path.resolve(process.cwd(), 'bin', 'agy-git-hook');

    fs.writeFileSync(path.join(repo, 'cli-edit.ts'), 'export const x = 1;\n', 'utf8');

    const validPayload = JSON.stringify({
      hookEventName: 'PostToolUse',
      conversationId: 'conv-cli-1',
      cwd: repo,
      lastUserInput: 'CLI 管道测试',
      toolCall: {
        name: 'write_file',
        args: { Path: path.join(repo, 'cli-edit.ts') },
      },
    });

    const resValid = await new Promise<{ code: number | null; stdout: string }>((resolve, reject) => {
      const child = execFile(
        'bash',
        [hookBin],
        { env: { ...process.env, PLUGIN_DATA: dataDir } },
        (err, stdout) => {
          if (err && typeof (err as { code?: number }).code !== 'number') reject(err);
          else resolve({ code: err ? ((err as { code?: number }).code ?? 1) : 0, stdout });
        },
      );
      child.stdin?.end(validPayload);
    });

    expect(resValid.code).toBe(0);
    expect(resValid.stdout.trim()).toBe('{}');

    const store = new PluginStore(dataDir);
    const sessions = store.getSessions(repo);
    expect(sessions['conv-cli-1']?.files['cli-edit.ts']).toBeDefined();

    // Invalid JSON must still exit 0 and output {}
    const resInvalid = await new Promise<{ code: number | null; stdout: string }>((resolve, reject) => {
      const child = execFile(
        'bash',
        [hookBin],
        { env: { ...process.env, PLUGIN_DATA: dataDir } },
        (err, stdout) => {
          if (err && typeof (err as { code?: number }).code !== 'number') reject(err);
          else resolve({ code: err ? ((err as { code?: number }).code ?? 1) : 0, stdout });
        },
      );
      child.stdin?.end('{broken-json');
    });

    expect(resInvalid.code).toBe(0);
    expect(resInvalid.stdout.trim()).toBe('{}');
  });

  it('preserves all files across concurrent PostToolUse hooks without losing writes', async () => {
    const repo = await createTempGitRepo();
    const dataDir = createTempDir('agy-git-hook-race-');
    const conv = 'conv-parallel-1';

    await handleHookPayload({ hookEventName: 'SessionStart', conversationId: conv, cwd: repo }, dataDir);

    const names = ['f1.ts', 'f2.ts', 'f3.ts', 'f4.ts', 'f5.ts', 'f6.ts'];
    for (const name of names) {
      fs.writeFileSync(path.join(repo, name), `export const v = "${name}";\n`, 'utf8');
    }

    await Promise.all(
      names.map((name) =>
        handleHookPayload(
          {
            hookEventName: 'PostToolUse',
            conversationId: conv,
            cwd: repo,
            toolCall: { name: 'write_file', args: { Path: path.join(repo, name) } },
          },
          dataDir,
        ),
      ),
    );

    const store = new PluginStore(dataDir);
    const sessions = store.getSessions(repo);
    expect(Object.keys(sessions[conv]?.files ?? {}).sort()).toEqual(names);
  });

  it('does not swallow mid-turn file changes during PreInvocation(invocationNum > 0) and tracks MCP/manage_task/symlink paths', async () => {
    const repo = await createTempGitRepo();
    const dataDir = createTempDir('agy-git-hook-midturn-');
    const symlinkParent = createTempDir('agy-git-hook-link-');
    const symlinkRepo = path.join(symlinkParent, 'linked-repo');
    fs.symlinkSync(repo, symlinkRepo, 'dir');

    const conv = 'conv-midturn-1';
    await handleHookPayload({ hookEventName: 'PreInvocation', invocationNum: 0, conversationId: conv, cwd: repo }, dataDir);

    // Background command writes bg.txt; mid-turn PreInvocation(1) must not absorb it as anonymous.
    fs.writeFileSync(path.join(repo, 'bg.txt'), 'from background\n', 'utf8');
    await handleHookPayload({ hookEventName: 'PreInvocation', invocationNum: 1, conversationId: conv, cwd: repo }, dataDir);
    await handleHookPayload(
      { hookEventName: 'PostToolUse', conversationId: conv, cwd: repo, toolCall: { name: 'manage_task', args: { Action: 'status' } } },
      dataDir,
    );

    // MCP tool (non-agy-git) writes mcp.txt.
    fs.writeFileSync(path.join(repo, 'mcp.txt'), 'from mcp\n', 'utf8');
    await handleHookPayload(
      {
        hookEventName: 'PostToolUse',
        conversationId: conv,
        cwd: repo,
        toolCall: { name: 'call_mcp_tool', args: { ServerName: 'unity', ToolName: 'save_asset' } },
      },
      dataDir,
    );

    // write_to_file via symlinked repo path writes via-link.ts.
    fs.writeFileSync(path.join(repo, 'via-link.ts'), 'export const linked = 1;\n', 'utf8');
    await handleHookPayload(
      {
        hookEventName: 'PostToolUse',
        conversationId: conv,
        cwd: repo,
        toolCall: { name: 'write_to_file', args: { TargetFile: path.join(symlinkRepo, 'via-link.ts') } },
      },
      dataDir,
    );

    // Failed edit_file that did not change another session's file must not falsely claim it.
    fs.writeFileSync(path.join(repo, 'other-dirty.ts'), 'export const x = 1;\n', 'utf8');
    await handleHookPayload({ hookEventName: 'PreInvocation', invocationNum: 0, conversationId: 'conv-other', cwd: repo }, dataDir);
    await handleHookPayload(
      {
        hookEventName: 'PostToolUse',
        conversationId: conv,
        cwd: repo,
        error: 'Target not found',
        toolCall: { name: 'edit_file', args: { Path: path.join(repo, 'other-dirty.ts') } },
      },
      dataDir,
    );

    const store = new PluginStore(dataDir);
    const sessions = store.getSessions(repo);
    expect(Object.keys(sessions[conv]?.files ?? {}).sort()).toEqual(['bg.txt', 'mcp.txt', 'via-link.ts']);
  });
});
