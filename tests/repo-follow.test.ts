import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = fs.readFileSync(path.join(ROOT, 'src/ui/App.tsx'), 'utf8');
const HEADER = fs.readFileSync(path.join(ROOT, 'src/ui/components/Header.tsx'), 'utf8');
const SERVER = fs.readFileSync(path.join(ROOT, 'src/server/tools.ts'), 'utf8');
const STORE = fs.readFileSync(path.join(ROOT, 'src/shared/store.ts'), 'utf8');
const HOOK = fs.readFileSync(path.join(ROOT, 'src/hook/index.ts'), 'utf8');

/**
 * The panel follows the session's workspace. It does not ask, and it cannot be
 * pointed at a repository it was not told about: that is the whole contract,
 * and every part of it has a failure mode that looks like something else.
 */
describe('the panel follows the session workspace', () => {
  it('offers no repository picker', () => {
    // The dropdown was the visible half of the bug: it let a stale recent entry
    // become the panel's subject, so the panel showed another project.
    expect(HEADER).not.toMatch(/<select/);
    expect(HEADER).not.toMatch(/recentRepos/);
    expect(APP).not.toMatch(/recentRepos=\{/);
    expect(APP).not.toMatch(/onSelectRepo/);
    expect(APP).not.toMatch(/handleSelectRepo/);
  });

  it('never names a repository when refreshing', () => {
    // Sending `repoPath` from the UI is how a remembered value could win over
    // the session. The server resolves the target; the panel only listens.
    const refresh = APP.slice(APP.indexOf('const refreshState = useCallback'));
    expect(refresh.slice(0, 700)).not.toMatch(/repoPath/);
    expect(refresh.slice(0, 700)).toMatch(/callTool\('app_refresh_state', \{\}\)/);
  });

  it('ranks the hook pairing above the frozen environment mapping', () => {
    const fn = SERVER.slice(SERVER.indexOf('export async function resolveTargetRepo'));
    const body = fn.slice(0, 5200);
    // Both orderings exist in the body; the hook's own record must come first.
    const observedAt = body.indexOf('        observedConvMapped,');
    const envAt = body.indexOf('        envProjMapped,');
    expect(observedAt).toBeGreaterThan(-1);
    expect(envAt).toBeGreaterThan(-1);
    expect(observedAt).toBeLessThan(envAt);
  });

  it('lets a live project id from this call outrank the observation', () => {
    // `ctx.projectId` was attached to this request; it is not the frozen kind.
    const fn = SERVER.slice(SERVER.indexOf('export async function resolveTargetRepo'));
    const body = fn.slice(0, 5200);
    const liveAt = body.indexOf('        liveProjMapped,');
    expect(liveAt, 'liveProjMapped must be a candidate').toBeGreaterThan(-1);
    expect(liveAt).toBeLessThan(body.indexOf('        observedConvMapped,'));
    expect(SERVER).toMatch(/ctx\.projectId\?\.trim\(\)/);
  });

  it('records where the session is even when that is not a repository', () => {
    // Without this the panel cannot tell "the user left the project" from "no
    // news", and keeps reporting the repository it was last shown.
    expect(HOOK).toMatch(/activeWorkspacePath: usableDir \|\| null/);
    expect(HOOK).toMatch(/activeRepoRoot: repoRoot \?\? \(candidateDir \? null : undefined\)/);
    // Pairing: the observation records which conversation carried it, so a
    // later cwd-less event cannot re-label it.
    expect(HOOK).toMatch(/activeRepoConvId: repoRoot \? \(conversationId \?\? null\) : null/);
    expect(STORE).toMatch(/observedNothing/);
    expect(STORE).toMatch(/delete current\.activeRepoRoot/);
  });

  it('reports nothing rather than a remembered repository', () => {
    expect(SERVER).toMatch(/const observedNoRepo =/);
    expect(SERVER).toMatch(/observedNoRepo\s*\n?\s*\? \[\]/);
  });

  it('shows which repository it followed, and why', () => {
    expect(HEADER).toMatch(/自动跟随当前会话的工作区/);
    expect(HEADER).toMatch(/repo-identity/);
  });
});
