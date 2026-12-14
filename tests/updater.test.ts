import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleToolCall } from '../src/server/tools.js';
import {
  REQUIRED_BUILD_ARTIFACTS,
  applyUpdate,
  checkForUpdates,
  compareSemver,
  parseGitHubSlug,
  reconcileRestartFlag,
} from '../src/server/updater.js';
import { PluginStore } from '../src/shared/store.js';
import { isAutoUpdateEnabled } from '../src/shared/types.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempDirs: string[] = [];
const servers: http.Server[] = [];

function tempDir(prefix = 'agy-git-updater-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  }).trim();
}

function writeBuildArtifacts(rootDir: string, marker = 'v1'): void {
  for (const rel of REQUIRED_BUILD_ARTIFACTS) {
    const full = path.join(rootDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, `// artifact ${marker}\n`);
  }
}

function writeMinimalPluginFiles(rootDir: string, version: string, marker = version): void {
  fs.mkdirSync(path.join(rootDir, 'bin'), { recursive: true });
  fs.writeFileSync(
    path.join(rootDir, 'plugin.json'),
    JSON.stringify({ name: 'agy-git', version }, null, 2),
  );
  fs.writeFileSync(
    path.join(rootDir, 'package.json'),
    JSON.stringify({ name: 'agy-git', version }, null, 2),
  );
  fs.writeFileSync(path.join(rootDir, 'bin', 'agy-git-server'), '#!/usr/bin/env bash\necho ok\n');
  fs.writeFileSync(path.join(rootDir, 'bin', 'agy-git-hook'), '#!/usr/bin/env bash\necho ok\n');
  writeBuildArtifacts(rootDir, marker);
}

function createGitRemoteAndClone(initialVersion = '0.1.0'): { remoteDir: string; cloneDir: string; seedDir: string } {
  const base = tempDir('agy-git-remote-');
  const remoteDir = path.join(base, 'remote.git');
  const seedDir = path.join(base, 'seed');
  const cloneDir = path.join(base, 'clone');

  fs.mkdirSync(remoteDir, { recursive: true });
  git(remoteDir, ['init', '--bare', '--initial-branch=main']);

  fs.mkdirSync(seedDir, { recursive: true });
  git(seedDir, ['init', '--initial-branch=main']);
  writeMinimalPluginFiles(seedDir, initialVersion, 'initial');
  fs.writeFileSync(path.join(seedDir, '.gitignore'), 'dist/\nnode_modules/\n');
  git(seedDir, ['add', '.']);
  git(seedDir, ['commit', '-m', 'chore: initial release']);
  git(seedDir, ['remote', 'add', 'origin', remoteDir]);
  git(seedDir, ['push', '-u', 'origin', 'main']);

  git(base, ['clone', remoteDir, cloneDir]);
  writeBuildArtifacts(cloneDir, 'initial');
  fs.mkdirSync(path.join(cloneDir, 'node_modules'), { recursive: true });

  return { remoteDir, cloneDir, seedDir };
}

async function startMockServer(
  handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
): Promise<string> {
  const server = http.createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind mock HTTP server');
  return `http://127.0.0.1:${addr.port}`;
}

afterEach(async () => {
  while (servers.length) {
    const srv = servers.pop()!;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('semver and repository slug helpers', () => {
  it('compares SemVer strings including v-prefixes and prereleases', () => {
    expect(compareSemver('0.2.0', '0.1.0')).toBe(1);
    expect(compareSemver('v1.10.0', 'v1.2.9')).toBe(1);
    expect(compareSemver('0.1.0', 'v0.1.0')).toBe(0);
    expect(compareSemver('0.1.0', '0.2.0')).toBe(-1);
    expect(compareSemver('1.0.0', '1.0.0-beta.1')).toBe(1);
    expect(compareSemver('1.0.0-beta.2', '1.0.0-beta.1')).toBe(1);
    expect(compareSemver('1.0.0-alpha.1', '1.0.0-beta.1')).toBe(-1);
  });

  it('parses GitHub owner/repo slugs from HTTPS and SSH remotes', () => {
    expect(parseGitHubSlug('https://github.com/lfzl000/agy-git')).toBe('lfzl000/agy-git');
    expect(parseGitHubSlug('https://github.com/lfzl000/agy-git.git')).toBe('lfzl000/agy-git');
    expect(parseGitHubSlug('git@github.com:lfzl000/agy-git.git')).toBe('lfzl000/agy-git');
    expect(parseGitHubSlug('/tmp/local/repo.git')).toBeNull();
  });

  it('defaults autoUpdate preference to enabled when unset', () => {
    expect(isAutoUpdateEnabled({})).toBe(true);
    expect(isAutoUpdateEnabled({ autoUpdate: true })).toBe(true);
    expect(isAutoUpdateEnabled({ autoUpdate: false })).toBe(false);
  });
});

describe('dual-mode update checker and auto-updater (git install)', () => {
  it('prefers GitHub Releases when available and detects newer SemVer', async () => {
    const { cloneDir } = createGitRemoteAndClone('0.1.0');
    const store = new PluginStore(tempDir());
    const apiBase = await startMockServer((req, res) => {
      if (req.url === '/repos/lfzl000/agy-git/releases/latest') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            tag_name: 'v0.2.0',
            name: 'Release 0.2.0',
            body: 'Added auto-update support',
            html_url: 'https://github.com/lfzl000/agy-git/releases/tag/v0.2.0',
            published_at: '2026-12-14T08:00:00Z',
            tarball_url: 'https://api.github.com/repos/lfzl000/agy-git/tarball/v0.2.0',
          }),
        );
        return;
      }
      res.writeHead(404).end();
    });

    const info = await checkForUpdates(store, { force: true, autoApply: false }, { pluginRoot: cloneDir, apiBase });
    expect(info.status).toBe('available');
    expect(info.source).toBe('release');
    expect(info.installMode).toBe('git');
    expect(info.currentVersion).toBe('0.1.0');
    expect(info.latestVersion).toBe('0.2.0');
    expect(info.canAutoUpdate).toBe(true);
    expect(info.releaseNotes).toContain('Added auto-update support');
  });

  it('falls back to remote branch when GitHub Releases returns 404 and honors 6h cooldown', async () => {
    const { cloneDir, seedDir } = createGitRemoteAndClone('0.1.0');
    const store = new PluginStore(tempDir());

    // Push a newer commit on remote main.
    writeMinimalPluginFiles(seedDir, '0.1.1', 'v011');
    git(seedDir, ['add', '.']);
    git(seedDir, ['commit', '-m', 'feat: add updater']);
    git(seedDir, ['push', 'origin', 'main']);

    let apiHits = 0;
    const apiBase = await startMockServer((_req, res) => {
      apiHits += 1;
      res.writeHead(404).end();
    });

    let nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);
    const first = await checkForUpdates(
      store,
      { force: false, autoApply: false },
      { pluginRoot: cloneDir, apiBase, now: () => nowMs },
    );
    expect(first.status).toBe('available');
    expect(first.source).toBe('branch');
    expect(first.behindCount).toBe(1);
    expect(first.latestVersion).toBe('0.1.1');
    expect(first.releaseNotes).toBe('feat: add updater');
    expect(first.canAutoUpdate).toBe(true);
    expect(apiHits).toBe(1);

    // Within 6h cooldown -> cached result, no extra HTTP hit.
    nowMs += 60 * 60 * 1000;
    const cached = await checkForUpdates(
      store,
      { force: false, autoApply: false },
      { pluginRoot: cloneDir, apiBase, now: () => nowMs },
    );
    expect(cached.status).toBe('available');
    expect(apiHits).toBe(1);

    // Force check bypasses cooldown.
    const forced = await checkForUpdates(
      store,
      { force: true, autoApply: false },
      { pluginRoot: cloneDir, apiBase, now: () => nowMs },
    );
    expect(forced.status).toBe('available');
    expect(apiHits).toBe(2);
  });

  it('skips auto-update safely when local git worktree is dirty, on another branch, or diverged', async () => {
    const { cloneDir, seedDir } = createGitRemoteAndClone('0.1.0');
    const store = new PluginStore(tempDir());
    writeMinimalPluginFiles(seedDir, '0.2.0', 'v020');
    git(seedDir, ['add', '.']);
    git(seedDir, ['commit', '-m', 'feat: bump version']);
    git(seedDir, ['push', 'origin', 'main']);

    const apiBase = await startMockServer((_req, res) => res.writeHead(404).end());
    const buildRunner = vi.fn(async () => undefined);

    // 1. Dirty worktree.
    fs.writeFileSync(path.join(cloneDir, 'untracked.txt'), 'wip');
    const dirtyInfo = await checkForUpdates(
      store,
      { force: true, autoApply: true },
      { pluginRoot: cloneDir, apiBase, buildRunner },
    );
    expect(dirtyInfo.status).toBe('available');
    expect(dirtyInfo.canAutoUpdate).toBe(false);
    expect(dirtyInfo.skipReason).toBe('dirty_worktree');
    expect(buildRunner).not.toHaveBeenCalled();
    fs.rmSync(path.join(cloneDir, 'untracked.txt'));

    // 2. Non-default branch.
    git(cloneDir, ['checkout', '-b', 'feature/test']);
    const branchInfo = await checkForUpdates(
      store,
      { force: true, autoApply: true },
      { pluginRoot: cloneDir, apiBase, buildRunner },
    );
    expect(branchInfo.canAutoUpdate).toBe(false);
    expect(branchInfo.skipReason).toBe('non_default_branch');
    expect(buildRunner).not.toHaveBeenCalled();

    // 3. Diverged local commit on main.
    git(cloneDir, ['checkout', 'main']);
    fs.writeFileSync(path.join(cloneDir, 'local-only.txt'), 'local');
    git(cloneDir, ['add', 'local-only.txt']);
    git(cloneDir, ['commit', '-m', 'chore: local work']);
    const divergedInfo = await checkForUpdates(
      store,
      { force: true, autoApply: true },
      { pluginRoot: cloneDir, apiBase, buildRunner },
    );
    expect(divergedInfo.canAutoUpdate).toBe(false);
    expect(divergedInfo.skipReason).toBe('diverged');
    expect(buildRunner).not.toHaveBeenCalled();
  });

  it('auto-updates a clean git install when autoUpdate is enabled, and holds off when disabled', async () => {
    const { cloneDir, seedDir } = createGitRemoteAndClone('0.1.0');
    const store = new PluginStore(tempDir());
    writeMinimalPluginFiles(seedDir, '0.2.0', 'v020');
    git(seedDir, ['add', '.']);
    git(seedDir, ['commit', '-m', 'feat: release 0.2.0']);
    git(seedDir, ['push', 'origin', 'main']);

    const apiBase = await startMockServer((_req, res) => res.writeHead(404).end());
    const buildRunner = vi.fn(async (cwd: string) => {
      writeBuildArtifacts(cwd, 'built-0.2.0');
    });

    // Disabled autoUpdate -> only reports available.
    store.updatePrefs({ autoUpdate: false });
    const held = await checkForUpdates(
      store,
      { force: true, autoApply: true },
      { pluginRoot: cloneDir, apiBase, buildRunner },
    );
    expect(held.status).toBe('available');
    expect(buildRunner).not.toHaveBeenCalled();

    // Enabled autoUpdate -> pulls, builds, marks restartRequired.
    store.updatePrefs({ autoUpdate: true });
    const updated = await checkForUpdates(
      store,
      { force: true, autoApply: true },
      { pluginRoot: cloneDir, apiBase, buildRunner },
    );
    expect(updated.status).toBe('updated');
    expect(updated.currentVersion).toBe('0.2.0');
    expect(updated.restartRequired).toBe(true);
    expect(buildRunner).toHaveBeenCalledTimes(1);
    expect(fs.readFileSync(path.join(cloneDir, 'dist', 'server.mjs'), 'utf8')).toContain('built-0.2.0');

    // Reconcile restart flag after a new server boots.
    const bootTime = Date.parse(updated.updatedAt!) + 1000;
    await reconcileRestartFlag(store, bootTime, { pluginRoot: cloneDir });
    const afterBoot = store.getUpdateInfo();
    expect(afterBoot?.restartRequired).toBe(false);
    expect(afterBoot?.status).toBe('up-to-date');
  });
});

describe('copy-mode update (tarball download, .data preservation, tar-slip guard)', () => {
  it('downloads prebuilt release tarball, updates runtime files, and preserves .data', async () => {
    const installDir = tempDir('agy-git-copy-install-');
    writeMinimalPluginFiles(installDir, '0.1.0', 'old');
    const dataDir = path.join(installDir, '.data');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'state.json'), JSON.stringify({ includeSessionTrailer: false }));
    const store = new PluginStore(dataDir);

    // Prepare a prebuilt release tarball.
    const pkgStage = tempDir('agy-git-release-stage-');
    const inner = path.join(pkgStage, 'agy-git-0.3.0');
    fs.mkdirSync(inner, { recursive: true });
    writeMinimalPluginFiles(inner, '0.3.0', 'new-0.3.0');
    const tarballPath = path.join(pkgStage, 'agy-git-0.3.0.tar.gz');
    execFileSync('tar', ['-czf', tarballPath, '-C', pkgStage, 'agy-git-0.3.0']);
    const tarballBytes = fs.readFileSync(tarballPath);

    let apiBase = '';
    apiBase = await startMockServer((req, res) => {
      if (req.url === '/repos/lfzl000/agy-git/releases/latest') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            tag_name: 'v0.3.0',
            body: 'Copy mode release',
            html_url: 'https://github.com/lfzl000/agy-git/releases/tag/v0.3.0',
            assets: [
              {
                name: 'agy-git-0.3.0.tar.gz',
                browser_download_url: `${apiBase}/download/agy-git-0.3.0.tar.gz`,
              },
            ],
          }),
        );
        return;
      }
      if (req.url === '/download/agy-git-0.3.0.tar.gz') {
        res.writeHead(200, { 'Content-Type': 'application/gzip' });
        res.end(tarballBytes);
        return;
      }
      res.writeHead(404).end();
    });

    const result = await applyUpdate(store, { pluginRoot: installDir, apiBase });
    expect(result.status).toBe('updated');
    expect(result.installMode).toBe('copy');
    expect(result.currentVersion).toBe('0.3.0');
    expect(result.restartRequired).toBe(true);

    // Runtime files updated, .data preserved.
    expect(fs.readFileSync(path.join(installDir, 'dist', 'server.mjs'), 'utf8')).toContain('new-0.3.0');
    expect(store.getPrefs().includeSessionTrailer).toBe(false);
    const meta = JSON.parse(fs.readFileSync(path.join(installDir, '.install-meta.json'), 'utf8'));
    expect(meta.version).toBe('0.3.0');
  });

  it('rejects tarballs with path traversal entries', async () => {
    const installDir = tempDir('agy-git-copy-evil-');
    writeMinimalPluginFiles(installDir, '0.1.0', 'old');
    const store = new PluginStore(tempDir());

    const evilStage = tempDir('agy-git-evil-stage-');
    const sub = path.join(evilStage, 'sub');
    fs.mkdirSync(sub, { recursive: true });
    fs.writeFileSync(path.join(evilStage, 'escape.txt'), 'boom');
    const badTar = path.join(evilStage, 'bad.tar.gz');
    execFileSync('tar', ['-czf', badTar, '-C', sub, '../escape.txt']);
    const badBytes = fs.readFileSync(badTar);

    let apiBase = '';
    apiBase = await startMockServer((req, res) => {
      if (req.url === '/repos/lfzl000/agy-git/releases/latest') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            tag_name: 'v0.9.0',
            assets: [{ name: 'agy-git.tar.gz', browser_download_url: `${apiBase}/bad.tar.gz` }],
          }),
        );
        return;
      }
      if (req.url === '/bad.tar.gz') {
        res.writeHead(200, { 'Content-Type': 'application/gzip' });
        res.end(badBytes);
        return;
      }
      res.writeHead(404).end();
    });

    const result = await applyUpdate(store, { pluginRoot: installDir, apiBase });
    expect(result.status).toBe('error');
    expect(result.message).toContain('不安全路径');
  });
});

describe('MCP update tools and UI wiring', () => {
  it('persists autoUpdate via app_update_prefs and routes update/restart tools', async () => {
    const { cloneDir } = createGitRemoteAndClone('0.1.0');
    const store = new PluginStore(tempDir());
    const apiBase = await startMockServer((_req, res) => res.writeHead(404).end());

    const disableRes = await handleToolCall(store, 'app_update_prefs', { autoUpdate: false });
    expect(disableRes.isError).toBeFalsy();
    expect(store.getPrefs().autoUpdate).toBe(false);

    const checkRes = await handleToolCall(
      store,
      'app_check_update',
      { force: true, autoApply: false },
      { updaterOptions: { pluginRoot: cloneDir, apiBase } },
    );
    expect(checkRes.isError).toBeFalsy();
    expect((checkRes.structuredContent as { update?: { status?: string } }).update?.status).toBe('up-to-date');

    const restartSpy = vi.fn();
    const restartRes = await handleToolCall(store, 'app_restart_server', {}, { requestRestart: restartSpy });
    expect(restartRes.isError).toBeFalsy();
    expect(restartSpy).toHaveBeenCalledTimes(1);
  });

  it('wires silent startup check, update banner, and SettingsPage controls', () => {
    const app = fs.readFileSync(path.join(ROOT, 'src/ui/App.tsx'), 'utf8');
    const settings = fs.readFileSync(path.join(ROOT, 'src/ui/components/SettingsPage.tsx'), 'utf8');
    expect(app).toContain("callTool('app_check_update', { force: false, autoApply: true })");
    expect(app).toContain("callTool('app_apply_update', {})");
    expect(app).toContain("callTool('app_restart_server', {})");
    expect(app).toContain('className="update-banner"');
    expect(settings).toContain('onToggleAutoUpdate');
    expect(settings).toContain('onCheckUpdate');
    expect(settings).toContain('onApplyUpdate');
    expect(settings).toContain('onRestartServer');
  });
});
