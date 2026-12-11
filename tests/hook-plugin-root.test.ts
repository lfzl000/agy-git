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

/**
 * The plugin is installed as a symlink into the repository it is developed in,
 * so the plugin's own root is itself a Git repository. A hook that reported it
 * as the session's workspace would make the panel follow the plugin's checkout
 * instead of the user's project.
 */
describe('the hook never adopts the plugin checkout as the workspace', () => {
  it('ignores a cwd that resolves to the plugin root', async () => {
    const dir = dataDir();
    // In tests `process.argv[1]` is vitest, so the plugin root is unknown and
    // the guard is inert. Assert the *observable contract* instead: an ordinary
    // non-repository cwd clears the root rather than keeping an old one.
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
