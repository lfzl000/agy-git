import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { handleHookPayload } from '../src/hook/index.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

function dataDir(): string {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-hookroot-')));
  tempDirs.push(dir);
  return dir;
}

function readRuntime(dir: string): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(path.join(dir, 'runtime.json'), 'utf8'));
}

describe('hook workspace tracking', () => {
  it('records a plain folder as an observation without a repository', async () => {
    const dir = dataDir();
    await handleHookPayload(
      { hookEventName: 'PreInvocation', conversationId: 'conv-1', cwd: '/tmp' },
      dir,
    );
    const runtime = readRuntime(dir);
    expect(runtime.activeRepoRoot).toBeUndefined();
    // The observation is still stamped: "we looked and there was no repo" must
    // be distinguishable from "we have not heard anything".
    expect(runtime.activeRepoSeenAt).toBeTruthy();
  });

  it('records a normal repository cwd together with its conversation', async () => {
    const dir = dataDir();
    const repo = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-hookrepo-')));
    tempDirs.push(repo);
    const { runGit } = await import('../src/shared/git.js');
    await runGit(repo, ['init', '-b', 'main']);

    await handleHookPayload(
      { hookEventName: 'PreInvocation', conversationId: 'conv-2', cwd: repo },
      dir,
    );
    const runtime = readRuntime(dir);
    expect(runtime.activeRepoRoot).toBe(repo);
    expect(runtime.activeRepoConvId).toBe('conv-2');
    expect(runtime.activeWorkspacePath).toBe(repo);
  });

  it('accepts the plugin checkout as a real workspace and respects a different workspace over startup cwd', async () => {
    const dir = dataDir();
    const checkout = dataDir();
    const other = dataDir();
    const { runGit } = await import('../src/shared/git.js');
    await runGit(checkout, ['init']);
    await runGit(other, ['init']);
    const entry = process.argv[1];
    const originalProject = process.env.ANTIGRAVITY_PROJECT_ID;
    try {
      process.argv[1] = path.join(checkout, 'dist/hook.mjs');
      process.env.ANTIGRAVITY_PROJECT_ID = 'sidecar';
      await handleHookPayload({ conversationId: 'dev', cwd: checkout }, dir);
      expect(readRuntime(dir).activeRepoRoot).toBe(checkout);
      await handleHookPayload({ conversationId: 'other', cwd: checkout, workspacePaths: [other] }, dir);
      expect(readRuntime(dir)).toMatchObject({ activeRepoRoot: other, activeWorkspacePath: other });
      expect(readRuntime(dir).projectRepoMap).toEqual({});
      await handleHookPayload({ conversationId: 'other', cwd: dataDir() }, dir);
      expect(readRuntime(dir).conversationRepoMap).toEqual({ dev: checkout });
    } finally {
      process.argv[1] = entry;
      if (originalProject === undefined) delete process.env.ANTIGRAVITY_PROJECT_ID;
      else process.env.ANTIGRAVITY_PROJECT_ID = originalProject;
    }
  });

  it('pairs the observation with the conversation that carried it', async () => {
    const dir = dataDir();
    const a = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-pair-a-')));
    const b = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-pair-b-')));
    tempDirs.push(a, b);
    const { runGit } = await import('../src/shared/git.js');
    await runGit(a, ['init', '-b', 'main']);
    await runGit(b, ['init', '-b', 'main']);

    await handleHookPayload(
      { hookEventName: 'PreInvocation', conversationId: 'conv-a', cwd: a },
      dir,
    );
    await handleHookPayload(
      { hookEventName: 'PreInvocation', conversationId: 'conv-b', cwd: b },
      dir,
    );
    const runtime = readRuntime(dir);
    expect(runtime.activeRepoRoot).toBe(b);
    expect(runtime.activeRepoConvId).toBe('conv-b');
    // A cwd-less event must not re-label the observation as belonging to the
    // new conversation while keeping the old repository.
    await handleHookPayload(
      { hookEventName: 'PreInvocation', conversationId: 'conv-c' },
      dir,
    );
    const after = readRuntime(dir);
    expect(after.activeRepoRoot).toBe(b);
    expect(after.activeRepoConvId).toBe('conv-b');
  });
});
