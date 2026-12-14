import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { PluginStore } from '../shared/store.js';
import {
  isAutoUpdateEnabled,
  type UpdateInfo,
  type UpdateInstallMode,
  type UpdateSkipReason,
} from '../shared/types.js';

const execFileAsync = promisify(execFile);

export const DEFAULT_REPO_SLUG = 'lfzl000/agy-git';
export const DEFAULT_API_BASE = 'https://api.github.com';
export const UPDATE_CHECK_COOLDOWN_MS = 6 * 60 * 60 * 1000;

const FETCH_TIMEOUT_MS = 12_000;
const DOWNLOAD_TIMEOUT_MS = 120_000;
const GIT_TIMEOUT_MS = 30_000;
const BUILD_TIMEOUT_MS = 180_000;
const MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024;
const MAX_RELEASE_NOTES_CHARS = 600;

export const RUNTIME_ENTRIES = [
  'plugin.json',
  'mcp_config.json',
  'hooks.json',
  'README.md',
  'README.zh-CN.md',
  'LICENSE',
  'assets',
  'bin',
  'dist',
  'rules',
  'skills',
  'sidecars',
] as const;

export const REQUIRED_BUILD_ARTIFACTS = [
  'dist/server.mjs',
  'dist/hook.mjs',
  'dist/app.html',
  'dist/overview.mjs',
] as const;

interface InstallMeta {
  version?: string;
  commit?: string;
  installedAt?: string;
  updatedAt?: string;
  installMode?: string;
  source?: string;
}

interface LocalInstallInfo {
  pluginRoot: string;
  installMode: UpdateInstallMode;
  version: string;
  commitFull?: string;
  commitShort?: string;
  branch?: string;
  defaultBranch?: string;
  dirty?: boolean;
  detached?: boolean;
  repoSlug: string;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  prerelease?: boolean;
  tarball_url?: string;
  assets?: GitHubReleaseAsset[];
}

interface GitHubCommitResponse {
  sha?: string;
  html_url?: string;
  commit?: {
    message?: string;
    committer?: { date?: string };
    author?: { date?: string };
  };
}

interface ResolvedCheckTarget {
  info: UpdateInfo;
  downloadUrl?: string;
  targetTag?: string;
  targetBranch?: string;
  remoteCommitFull?: string;
}

export interface UpdaterOptions {
  pluginRoot?: string;
  apiBase?: string;
  repoSlug?: string;
  cooldownMs?: number;
  now?: () => number;
  fetchImpl?: typeof fetch;
  /** Override build step for tests or custom environments. */
  buildRunner?: (cwd: string, needsInstall: boolean) => Promise<void>;
}

const inFlightApplies = new Map<string, Promise<UpdateInfo>>();

export function resolvePluginRoot(overrideRoot?: string): string {
  const raw =
    overrideRoot?.trim() ||
    process.env.AGY_GIT_PLUGIN_ROOT?.trim() ||
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    return fs.realpathSync(raw);
  } catch {
    return path.resolve(raw);
  }
}

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^[vV]/, '');
}

function parseSemver(raw: string): { major: number; minor: number; patch: number; prerelease: string[] } | null {
  const cleaned = normalizeVersion(raw).split('+')[0] ?? '';
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(cleaned);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.') : [],
  };
}

/**
 * Compares two SemVer strings (leading `v` allowed).
 * Returns `1` if `a > b`, `-1` if `a < b`, `0` if equal or unparseable.
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0;
  if (pa.prerelease.length === 0) return 1;
  if (pb.prerelease.length === 0) return -1;
  const len = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i += 1) {
    const ia = pa.prerelease[i];
    const ib = pb.prerelease[i];
    if (ia === undefined) return -1;
    if (ib === undefined) return 1;
    const na = /^\d+$/.test(ia) ? Number(ia) : null;
    const nb = /^\d+$/.test(ib) ? Number(ib) : null;
    if (na !== null && nb !== null) {
      if (na !== nb) return na > nb ? 1 : -1;
    } else if (na !== null) {
      return -1;
    } else if (nb !== null) {
      return 1;
    } else if (ia !== ib) {
      return ia > ib ? 1 : -1;
    }
  }
  return 0;
}

export function parseGitHubSlug(remoteUrl: string | undefined): string | null {
  if (!remoteUrl) return null;
  const trimmed = remoteUrl.trim();
  const match = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/i.exec(trimmed);
  return match?.[1] ?? null;
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

function readLocalVersion(pluginRoot: string): string {
  const pluginJson = readJsonFile<{ version?: string }>(path.join(pluginRoot, 'plugin.json'));
  if (pluginJson?.version?.trim()) return normalizeVersion(pluginJson.version);
  const pkgJson = readJsonFile<{ version?: string }>(path.join(pluginRoot, 'package.json'));
  if (pkgJson?.version?.trim()) return normalizeVersion(pkgJson.version);
  return '0.2.0';
}

function fileSha256(filePath: string): string | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
  } catch {
    return null;
  }
}

function sanitizeReleaseNotes(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return undefined;
  if (cleaned.length <= MAX_RELEASE_NOTES_CHARS) return cleaned;
  return `${cleaned.slice(0, MAX_RELEASE_NOTES_CHARS - 1).trimEnd()}…`;
}

async function runGit(cwd: string, args: string[], timeoutMs = GIT_TIMEOUT_MS): Promise<string> {
  const { stdout } = await execFileAsync(
    'git',
    ['-c', 'core.quotepath=false', ...args],
    {
      cwd,
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0' },
    },
  );
  return stdout.trim();
}

async function runGitOptional(cwd: string, args: string[], timeoutMs = GIT_TIMEOUT_MS): Promise<string | null> {
  try {
    return await runGit(cwd, args, timeoutMs);
  } catch {
    return null;
  }
}

async function resolveDefaultBranch(repoRoot: string): Promise<string> {
  const symref = await runGitOptional(repoRoot, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']);
  if (symref && symref.startsWith('origin/')) {
    return symref.slice('origin/'.length);
  }
  if (await runGitOptional(repoRoot, ['rev-parse', '--verify', 'refs/remotes/origin/main'])) {
    return 'main';
  }
  if (await runGitOptional(repoRoot, ['rev-parse', '--verify', 'refs/remotes/origin/master'])) {
    return 'master';
  }
  const current = await runGitOptional(repoRoot, ['symbolic-ref', '--short', 'HEAD']);
  return current || 'main';
}

export async function inspectLocalInstall(options: UpdaterOptions = {}): Promise<LocalInstallInfo> {
  const pluginRoot = resolvePluginRoot(options.pluginRoot);
  const version = readLocalVersion(pluginRoot);
  const envSlug = process.env.AGY_GIT_UPDATE_REPO?.trim();

  let isGitRepo = false;
  if (fs.existsSync(path.join(pluginRoot, '.git'))) {
    const toplevel = await runGitOptional(pluginRoot, ['rev-parse', '--show-toplevel']);
    if (toplevel) {
      try {
        isGitRepo = fs.realpathSync(toplevel) === pluginRoot;
      } catch {
        isGitRepo = path.resolve(toplevel) === pluginRoot;
      }
    }
  }

  if (isGitRepo) {
    const [commitFull, branch, statusOut, remoteUrl, defaultBranch] = await Promise.all([
      runGitOptional(pluginRoot, ['rev-parse', 'HEAD']),
      runGitOptional(pluginRoot, ['symbolic-ref', '--short', 'HEAD']),
      runGitOptional(pluginRoot, ['status', '--porcelain']),
      runGitOptional(pluginRoot, ['remote', 'get-url', 'origin']),
      resolveDefaultBranch(pluginRoot),
    ]);
    return {
      pluginRoot,
      installMode: 'git',
      version,
      commitFull: commitFull ?? undefined,
      commitShort: commitFull ? commitFull.slice(0, 7) : undefined,
      branch: branch ?? undefined,
      defaultBranch,
      dirty: Boolean(statusOut && statusOut.length > 0),
      detached: !branch,
      repoSlug: options.repoSlug?.trim() || envSlug || parseGitHubSlug(remoteUrl ?? undefined) || DEFAULT_REPO_SLUG,
    };
  }

  const meta = readJsonFile<InstallMeta>(path.join(pluginRoot, '.install-meta.json'));
  const commitFull = meta?.commit?.trim() || undefined;
  return {
    pluginRoot,
    installMode: 'copy',
    version,
    commitFull,
    commitShort: commitFull ? commitFull.slice(0, 7) : undefined,
    repoSlug: options.repoSlug?.trim() || envSlug || DEFAULT_REPO_SLUG,
  };
}

function getApiBase(options: UpdaterOptions): string {
  return (options.apiBase?.trim() || process.env.AGY_GIT_UPDATE_API_BASE?.trim() || DEFAULT_API_BASE).replace(/\/+$/, '');
}

function buildApiHeaders(version: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `agy-git/${version}`,
  };
  const token = process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function isAllowedDownloadUrl(rawUrl: string, apiBase: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol === 'https:') return true;
  if (parsed.protocol === 'http:') {
    try {
      const base = new URL(apiBase);
      const isLocal = base.hostname === '127.0.0.1' || base.hostname === 'localhost';
      return isLocal && parsed.origin === base.origin;
    } catch {
      return false;
    }
  }
  return false;
}

async function fetchJson<T>(
  url: string,
  version: string,
  fetchImpl: typeof fetch,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<{ status: number; data: T | null; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: buildApiHeaders(version),
      signal: controller.signal,
    });
    if (res.status === 404) return { status: 404, data: null };
    if (!res.ok) {
      return { status: res.status, data: null, error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as T;
    return { status: res.status, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { status: 0, data: null, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

function evaluateGitSafety(local: LocalInstallInfo, aheadCount: number): { canAutoUpdate: boolean; skipReason?: UpdateSkipReason } {
  if (local.dirty) return { canAutoUpdate: false, skipReason: 'dirty_worktree' };
  if (local.detached) return { canAutoUpdate: false, skipReason: 'detached_head' };
  if (local.defaultBranch && local.branch && local.branch !== local.defaultBranch) {
    return { canAutoUpdate: false, skipReason: 'non_default_branch' };
  }
  if (aheadCount > 0) return { canAutoUpdate: false, skipReason: 'diverged' };
  return { canAutoUpdate: true };
}

function pickReleaseDownloadUrl(release: GitHubReleaseResponse): string | undefined {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const prebuilt = assets.find(
    (asset) =>
      typeof asset.name === 'string' &&
      typeof asset.browser_download_url === 'string' &&
      /\.(tar\.gz|tgz)$/i.test(asset.name),
  );
  return prebuilt?.browser_download_url || release.tarball_url || undefined;
}

async function inspectGitRemoteBranch(
  local: LocalInstallInfo,
  nowIso: string,
): Promise<ResolvedCheckTarget> {
  await runGit(local.pluginRoot, ['fetch', '--quiet', 'origin'], GIT_TIMEOUT_MS);
  const defaultBranch = await resolveDefaultBranch(local.pluginRoot);
  const targetRef = `origin/${defaultBranch}`;
  const verified = await runGitOptional(local.pluginRoot, ['rev-parse', '--verify', targetRef]);
  if (!verified) {
    throw new Error(`远端分支 ${targetRef} 不存在`);
  }

  const countsRaw = await runGit(local.pluginRoot, ['rev-list', '--left-right', '--count', `HEAD...${targetRef}`]);
  const [aheadStr = '0', behindStr = '0'] = countsRaw.split(/\s+/);
  const ahead = Number.parseInt(aheadStr, 10) || 0;
  const behind = Number.parseInt(behindStr, 10) || 0;

  const [remoteFullSha, remoteSubject, remoteDate, remotePluginRaw] = await Promise.all([
    runGit(local.pluginRoot, ['rev-parse', targetRef]),
    runGitOptional(local.pluginRoot, ['log', '-1', '--format=%s', targetRef]),
    runGitOptional(local.pluginRoot, ['log', '-1', '--format=%cI', targetRef]),
    runGitOptional(local.pluginRoot, ['show', `${targetRef}:plugin.json`]),
  ]);

  let remoteVersion = local.version;
  if (remotePluginRaw) {
    try {
      const parsed = JSON.parse(remotePluginRaw) as { version?: string };
      if (parsed.version?.trim()) remoteVersion = normalizeVersion(parsed.version);
    } catch {
      // Ignore malformed remote manifest.
    }
  }

  const remoteShortSha = remoteFullSha.slice(0, 7);
  const localWithDefault: LocalInstallInfo = { ...local, defaultBranch };

  if (behind > 0) {
    const safety = evaluateGitSafety(localWithDefault, ahead);
    return {
      targetBranch: defaultBranch,
      remoteCommitFull: remoteFullSha,
      info: {
        status: 'available',
        installMode: 'git',
        source: 'branch',
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion: remoteVersion,
        latestCommit: remoteShortSha,
        behindCount: behind,
        releaseNotes: sanitizeReleaseNotes(remoteSubject ?? undefined),
        publishedAt: remoteDate ?? undefined,
        releaseUrl:
          local.commitShort && local.repoSlug
            ? `https://github.com/${local.repoSlug}/compare/${local.commitShort}...${remoteShortSha}`
            : undefined,
        checkedAt: nowIso,
        canAutoUpdate: safety.canAutoUpdate,
        ...(safety.skipReason ? { skipReason: safety.skipReason } : {}),
      },
    };
  }

  return {
    targetBranch: defaultBranch,
    remoteCommitFull: remoteFullSha,
    info: {
      status: 'up-to-date',
      installMode: 'git',
      source: 'branch',
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: remoteVersion,
      latestCommit: remoteShortSha,
      behindCount: 0,
      checkedAt: nowIso,
      canAutoUpdate: false,
    },
  };
}

async function inspectCopyRemoteBranch(
  local: LocalInstallInfo,
  apiBase: string,
  fetchImpl: typeof fetch,
  nowIso: string,
): Promise<ResolvedCheckTarget> {
  let defaultBranch = 'main';
  let commitRes = await fetchJson<GitHubCommitResponse>(
    `${apiBase}/repos/${local.repoSlug}/commits/${defaultBranch}`,
    local.version,
    fetchImpl,
  );
  if (commitRes.status === 404) {
    const repoMeta = await fetchJson<{ default_branch?: string }>(
      `${apiBase}/repos/${local.repoSlug}`,
      local.version,
      fetchImpl,
    );
    if (repoMeta.data?.default_branch) {
      defaultBranch = repoMeta.data.default_branch;
      commitRes = await fetchJson<GitHubCommitResponse>(
        `${apiBase}/repos/${local.repoSlug}/commits/${defaultBranch}`,
        local.version,
        fetchImpl,
      );
    }
  }
  if (!commitRes.data?.sha) {
    throw new Error(commitRes.error || '无法读取远端分支提交信息');
  }

  const remoteFullSha = commitRes.data.sha.trim();
  const remoteShortSha = remoteFullSha.slice(0, 7);
  const remoteSubject = commitRes.data.commit?.message?.split('\n')[0]?.trim();
  const remoteDate = commitRes.data.commit?.committer?.date || commitRes.data.commit?.author?.date;

  let remoteVersion = local.version;
  const manifestRes = await fetchJson<{ content?: string; encoding?: string }>(
    `${apiBase}/repos/${local.repoSlug}/contents/plugin.json?ref=${encodeURIComponent(defaultBranch)}`,
    local.version,
    fetchImpl,
  );
  if (manifestRes.data?.content && manifestRes.data.encoding === 'base64') {
    try {
      const decoded = Buffer.from(manifestRes.data.content.replace(/\s+/g, ''), 'base64').toString('utf8');
      const parsed = JSON.parse(decoded) as { version?: string };
      if (parsed.version?.trim()) remoteVersion = normalizeVersion(parsed.version);
    } catch {
      // Ignore parse errors.
    }
  }

  const versionNewer = compareSemver(remoteVersion, local.version) > 0;
  const commitChanged = Boolean(local.commitFull && local.commitFull !== remoteFullSha);
  const hasUpdate = versionNewer || commitChanged;
  const downloadUrl = `${apiBase}/repos/${local.repoSlug}/tarball/${encodeURIComponent(defaultBranch)}`;

  if (hasUpdate) {
    return {
      targetBranch: defaultBranch,
      remoteCommitFull: remoteFullSha,
      downloadUrl,
      info: {
        status: 'available',
        installMode: 'copy',
        source: 'branch',
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion: remoteVersion,
        latestCommit: remoteShortSha,
        releaseNotes: sanitizeReleaseNotes(remoteSubject),
        publishedAt: remoteDate,
        releaseUrl: commitRes.data.html_url,
        checkedAt: nowIso,
        canAutoUpdate: isAllowedDownloadUrl(downloadUrl, apiBase),
      },
    };
  }

  return {
    targetBranch: defaultBranch,
    remoteCommitFull: remoteFullSha,
    info: {
      status: 'up-to-date',
      installMode: 'copy',
      source: 'branch',
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: remoteVersion,
      latestCommit: remoteShortSha,
      checkedAt: nowIso,
      canAutoUpdate: false,
    },
  };
}

async function resolveUpdateTarget(
  local: LocalInstallInfo,
  options: UpdaterOptions,
  nowIso: string,
): Promise<ResolvedCheckTarget> {
  const apiBase = getApiBase(options);
  const fetchImpl = options.fetchImpl ?? fetch;

  // 1. Primary source: GitHub Releases (latest non-draft, non-prerelease).
  const releaseRes = await fetchJson<GitHubReleaseResponse>(
    `${apiBase}/repos/${local.repoSlug}/releases/latest`,
    local.version,
    fetchImpl,
  );

  if (releaseRes.status === 200 && releaseRes.data?.tag_name && !releaseRes.data.draft && !releaseRes.data.prerelease) {
    const latestVersion = normalizeVersion(releaseRes.data.tag_name);
    const cmp = compareSemver(latestVersion, local.version);

    if (cmp > 0) {
      if (local.installMode === 'git') {
        await runGitOptional(local.pluginRoot, ['fetch', '--tags', '--quiet', 'origin'], GIT_TIMEOUT_MS);
        const defaultBranch = await resolveDefaultBranch(local.pluginRoot);
        const countsRaw = await runGitOptional(local.pluginRoot, [
          'rev-list',
          '--left-right',
          '--count',
          `HEAD...origin/${defaultBranch}`,
        ]);
        const ahead = Number.parseInt(countsRaw?.split(/\s+/)[0] ?? '0', 10) || 0;
        const safety = evaluateGitSafety({ ...local, defaultBranch }, ahead);
        return {
          targetTag: releaseRes.data.tag_name,
          targetBranch: defaultBranch,
          info: {
            status: 'available',
            installMode: 'git',
            source: 'release',
            currentVersion: local.version,
            currentCommit: local.commitShort,
            latestVersion,
            releaseUrl: releaseRes.data.html_url,
            releaseNotes: sanitizeReleaseNotes(releaseRes.data.body || releaseRes.data.name),
            publishedAt: releaseRes.data.published_at,
            checkedAt: nowIso,
            canAutoUpdate: safety.canAutoUpdate,
            ...(safety.skipReason ? { skipReason: safety.skipReason } : {}),
          },
        };
      }

      const downloadUrl = pickReleaseDownloadUrl(releaseRes.data);
      const allowed = Boolean(downloadUrl && isAllowedDownloadUrl(downloadUrl, apiBase));
      return {
        targetTag: releaseRes.data.tag_name,
        downloadUrl: allowed ? downloadUrl : undefined,
        info: {
          status: 'available',
          installMode: 'copy',
          source: 'release',
          currentVersion: local.version,
          currentCommit: local.commitShort,
          latestVersion,
          releaseUrl: releaseRes.data.html_url,
          releaseNotes: sanitizeReleaseNotes(releaseRes.data.body || releaseRes.data.name),
          publishedAt: releaseRes.data.published_at,
          checkedAt: nowIso,
          canAutoUpdate: allowed,
          ...(allowed ? {} : { skipReason: 'no_download_source' as UpdateSkipReason }),
        },
      };
    }

    return {
      info: {
        status: 'up-to-date',
        installMode: local.installMode,
        source: 'release',
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion,
        releaseUrl: releaseRes.data.html_url,
        publishedAt: releaseRes.data.published_at,
        checkedAt: nowIso,
        canAutoUpdate: false,
      },
    };
  }

  // 2. Fallback source: remote default branch when no Release exists (404)
  //    or when GitHub API is unreachable in a Git checkout whose remote still works.
  if (releaseRes.status === 404 || local.installMode === 'git') {
    try {
      if (local.installMode === 'git') {
        return await inspectGitRemoteBranch(local, nowIso);
      }
      return await inspectCopyRemoteBranch(local, apiBase, fetchImpl, nowIso);
    } catch (branchErr) {
      const msg = branchErr instanceof Error ? branchErr.message : String(branchErr);
      throw new Error(releaseRes.error && releaseRes.status !== 404 ? `${releaseRes.error}; ${msg}` : msg);
    }
  }

  throw new Error(releaseRes.error || '无法连接 GitHub 检查更新');
}

function hasAllBuildArtifacts(rootDir: string): boolean {
  return REQUIRED_BUILD_ARTIFACTS.every((rel) => fs.existsSync(path.join(rootDir, rel)));
}

async function defaultBuildRunner(cwd: string, needsInstall: boolean): Promise<void> {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  if (needsInstall || !fs.existsSync(path.join(cwd, 'node_modules'))) {
    await execFileAsync(npmCmd, ['install', '--no-audit', '--no-fund'], {
      cwd,
      timeout: BUILD_TIMEOUT_MS,
      maxBuffer: 10 * 1024 * 1024,
    });
  }
  await execFileAsync(npmCmd, ['run', 'build'], {
    cwd,
    timeout: BUILD_TIMEOUT_MS,
    maxBuffer: 10 * 1024 * 1024,
  });
}

async function downloadTarball(
  url: string,
  destPath: string,
  version: string,
  fetchImpl: typeof fetch,
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      headers: buildApiHeaders(version),
      redirect: 'follow',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`下载更新包失败（HTTP ${res.status}）`);
    }
    const contentLength = Number(res.headers.get('content-length') || '0');
    if (contentLength > MAX_DOWNLOAD_BYTES) {
      throw new Error('更新包体积超出安全限制');
    }
    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      throw new Error('下载的更新包为空');
    }
    if (arrayBuffer.byteLength > MAX_DOWNLOAD_BYTES) {
      throw new Error('更新包体积超出安全限制');
    }
    fs.writeFileSync(destPath, Buffer.from(arrayBuffer));
  } finally {
    clearTimeout(timer);
  }
}

function findExtractedRoot(extractDir: string): string {
  const realExtract = fs.realpathSync(extractDir);
  if (fs.existsSync(path.join(realExtract, 'plugin.json'))) {
    return realExtract;
  }
  const entries = fs.readdirSync(realExtract, { withFileTypes: true }).filter((e) => !e.name.startsWith('.'));
  if (entries.length === 1 && entries[0]?.isDirectory()) {
    const candidate = fs.realpathSync(path.join(realExtract, entries[0].name));
    if (candidate.startsWith(`${realExtract}${path.sep}`) && fs.existsSync(path.join(candidate, 'plugin.json'))) {
      return candidate;
    }
  }
  throw new Error('更新包结构无效：未找到 plugin.json');
}

function validateTarEntries(listing: string): void {
  for (const rawLine of listing.split(/\r?\n/)) {
    const entry = rawLine.trim();
    if (!entry) continue;
    const normalized = entry.replace(/\\/g, '/');
    if (normalized.startsWith('/') || normalized.split('/').includes('..')) {
      throw new Error(`更新包包含不安全路径：${entry}`);
    }
  }
}

function copyRuntimeEntriesPreservingData(sourceRoot: string, targetRoot: string): void {
  fs.mkdirSync(targetRoot, { recursive: true });
  for (const entry of RUNTIME_ENTRIES) {
    const src = path.join(sourceRoot, entry);
    const dst = path.join(targetRoot, entry);
    if (!fs.existsSync(src)) continue;
    fs.rmSync(dst, { recursive: true, force: true });
    fs.cpSync(src, dst, { recursive: true });
  }
  for (const binName of ['agy-git-server', 'agy-git-hook']) {
    const binPath = path.join(targetRoot, 'bin', binName);
    if (fs.existsSync(binPath)) {
      fs.chmodSync(binPath, 0o755);
    }
  }
}

function preserveRestartIfPending(next: UpdateInfo, cached: UpdateInfo | null): UpdateInfo {
  if (cached?.restartRequired && next.status === 'up-to-date') {
    return {
      ...next,
      status: 'updated',
      restartRequired: true,
      updatedAt: cached.updatedAt,
    };
  }
  return next;
}

/**
 * Returns the cached UpdateInfo enriched with live local version/install mode
 * without touching the network.
 */
export async function getCachedUpdateInfo(
  store: PluginStore,
  options: UpdaterOptions = {},
): Promise<UpdateInfo> {
  const local = await inspectLocalInstall(options);
  const cached = store.getUpdateInfo();
  if (!cached) {
    return {
      status: 'idle',
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort,
    };
  }
  return {
    ...cached,
    installMode: local.installMode,
    currentVersion: local.version,
    currentCommit: local.commitShort ?? cached.currentCommit,
  };
}

/**
 * Clears a stale `restartRequired` flag once a newly booted MCP server starts
 * after the recorded `updatedAt` timestamp.
 */
export async function reconcileRestartFlag(
  store: PluginStore,
  serverStartedAtMs: number,
  options: UpdaterOptions = {},
): Promise<void> {
  const cached = store.getUpdateInfo();
  if (!cached?.restartRequired) return;
  const updatedMs = cached.updatedAt ? Date.parse(cached.updatedAt) : Number.NaN;
  if (!Number.isNaN(updatedMs) && serverStartedAtMs >= updatedMs) {
    const local = await inspectLocalInstall(options);
    store.saveUpdateInfo({
      ...cached,
      status: 'up-to-date',
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort ?? cached.currentCommit,
      restartRequired: false,
    });
  }
}

/**
 * Checks for updates using dual-mode resolution (GitHub Releases primary,
 * remote default branch fallback). Respects a 6-hour cooldown when `force` is false.
 */
export async function checkForUpdates(
  store: PluginStore,
  opts: { force?: boolean; autoApply?: boolean } = {},
  options: UpdaterOptions = {},
): Promise<UpdateInfo> {
  const nowMs = (options.now ?? Date.now)();
  const nowIso = new Date(nowMs).toISOString();
  const cooldownMs = options.cooldownMs ?? UPDATE_CHECK_COOLDOWN_MS;
  const local = await inspectLocalInstall(options);
  const cached = store.getUpdateInfo();

  if (!opts.force && cached?.checkedAt && cached.status !== 'error') {
    const lastChecked = Date.parse(cached.checkedAt);
    if (!Number.isNaN(lastChecked) && nowMs - lastChecked >= 0 && nowMs - lastChecked < cooldownMs) {
      const synced: UpdateInfo = {
        ...cached,
        installMode: local.installMode,
        currentVersion: local.version,
        currentCommit: local.commitShort ?? cached.currentCommit,
      };
      if (opts.autoApply && synced.status === 'available' && synced.canAutoUpdate && isAutoUpdateEnabled(store.getPrefs())) {
        return applyUpdate(store, options);
      }
      return synced;
    }
  }

  try {
    const resolved = await resolveUpdateTarget(local, options, nowIso);
    const info = preserveRestartIfPending(resolved.info, cached);
    store.saveUpdateInfo(info);

    if (
      opts.autoApply &&
      info.status === 'available' &&
      info.canAutoUpdate &&
      isAutoUpdateEnabled(store.getPrefs())
    ) {
      return applyUpdate(store, options);
    }

    return info;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo: UpdateInfo = {
      status: 'error',
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      checkedAt: nowIso,
      restartRequired: cached?.restartRequired,
      updatedAt: cached?.updatedAt,
      message,
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }
}

async function performUpdate(store: PluginStore, options: UpdaterOptions): Promise<UpdateInfo> {
  const nowMs = (options.now ?? Date.now)();
  const nowIso = new Date(nowMs).toISOString();
  const local = await inspectLocalInstall(options);
  const cached = store.getUpdateInfo();
  const apiBase = getApiBase(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const buildRunner = options.buildRunner ?? defaultBuildRunner;

  let resolved: ResolvedCheckTarget;
  try {
    resolved = await resolveUpdateTarget(local, options, nowIso);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo: UpdateInfo = {
      status: 'error',
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      checkedAt: nowIso,
      restartRequired: cached?.restartRequired,
      updatedAt: cached?.updatedAt,
      message,
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }

  if (resolved.info.status !== 'available') {
    const synced = preserveRestartIfPending(resolved.info, cached);
    store.saveUpdateInfo(synced);
    return synced;
  }

  if (!resolved.info.canAutoUpdate) {
    store.saveUpdateInfo(resolved.info);
    return resolved.info;
  }

  try {
    if (local.installMode === 'git') {
      // Re-verify working tree cleanliness right before mutating HEAD.
      const statusOut = await runGit(local.pluginRoot, ['status', '--porcelain']);
      if (statusOut.length > 0) {
        const skipped: UpdateInfo = {
          ...resolved.info,
          canAutoUpdate: false,
          skipReason: 'dirty_worktree',
        };
        store.saveUpdateInfo(skipped);
        return skipped;
      }

      const lockPath = path.join(local.pluginRoot, 'package-lock.json');
      const prevLockHash = fileSha256(lockPath);
      const targetBranch = resolved.targetBranch || local.defaultBranch || 'main';

      await runGit(local.pluginRoot, ['pull', '--ff-only', 'origin', targetBranch], DOWNLOAD_TIMEOUT_MS);
      if (resolved.targetTag && resolved.info.latestVersion) {
        const currentVerAfterPull = readLocalVersion(local.pluginRoot);
        if (compareSemver(currentVerAfterPull, resolved.info.latestVersion) < 0) {
          await runGitOptional(local.pluginRoot, ['merge', '--ff-only', `refs/tags/${resolved.targetTag}`]);
        }
      }

      const nextLockHash = fileSha256(lockPath);
      const needsInstall = prevLockHash !== nextLockHash || !fs.existsSync(path.join(local.pluginRoot, 'node_modules'));
      await buildRunner(local.pluginRoot, needsInstall);

      if (!hasAllBuildArtifacts(local.pluginRoot)) {
        throw new Error('构建完成但缺少核心产物（dist/server.mjs 等）');
      }

      const afterLocal = await inspectLocalInstall(options);
      const updated: UpdateInfo = {
        status: 'updated',
        installMode: 'git',
        source: resolved.info.source,
        currentVersion: afterLocal.version,
        currentCommit: afterLocal.commitShort,
        latestVersion: afterLocal.version,
        latestCommit: afterLocal.commitShort,
        releaseUrl: resolved.info.releaseUrl,
        releaseNotes: resolved.info.releaseNotes,
        publishedAt: resolved.info.publishedAt,
        checkedAt: nowIso,
        updatedAt: nowIso,
        restartRequired: true,
        canAutoUpdate: false,
      };
      store.saveUpdateInfo(updated);
      return updated;
    }

    // Copy / standalone installation mode.
    const downloadUrl = resolved.downloadUrl;
    if (!downloadUrl || !isAllowedDownloadUrl(downloadUrl, apiBase)) {
      const skipped: UpdateInfo = {
        ...resolved.info,
        canAutoUpdate: false,
        skipReason: 'no_download_source',
      };
      store.saveUpdateInfo(skipped);
      return skipped;
    }

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-git-update-'));
    try {
      const archivePath = path.join(tempDir, 'update.tar.gz');
      const extractDir = path.join(tempDir, 'extract');
      fs.mkdirSync(extractDir, { recursive: true });

      await downloadTarball(downloadUrl, archivePath, local.version, fetchImpl);
      const { stdout: listing } = await execFileAsync('tar', ['-tzf', archivePath], {
        timeout: GIT_TIMEOUT_MS,
        maxBuffer: 4 * 1024 * 1024,
      });
      validateTarEntries(listing);
      await execFileAsync('tar', ['-xzf', archivePath, '-C', extractDir], {
        timeout: GIT_TIMEOUT_MS,
      });

      const extractedRoot = findExtractedRoot(extractDir);
      if (!hasAllBuildArtifacts(extractedRoot)) {
        await buildRunner(extractedRoot, true);
        if (!hasAllBuildArtifacts(extractedRoot)) {
          throw new Error('源码更新包构建完成但缺少核心产物');
        }
      }

      copyRuntimeEntriesPreservingData(extractedRoot, local.pluginRoot);

      const newVersion = readLocalVersion(local.pluginRoot);
      const newCommitFull = resolved.remoteCommitFull;
      const meta: InstallMeta = {
        version: newVersion,
        ...(newCommitFull ? { commit: newCommitFull } : {}),
        updatedAt: nowIso,
        installMode: 'copy',
        source: resolved.info.source,
      };
      fs.writeFileSync(path.join(local.pluginRoot, '.install-meta.json'), JSON.stringify(meta, null, 2));

      const newCommitShort = newCommitFull ? newCommitFull.slice(0, 7) : resolved.info.latestCommit;
      const updated: UpdateInfo = {
        status: 'updated',
        installMode: 'copy',
        source: resolved.info.source,
        currentVersion: newVersion,
        currentCommit: newCommitShort,
        latestVersion: newVersion,
        latestCommit: newCommitShort,
        releaseUrl: resolved.info.releaseUrl,
        releaseNotes: resolved.info.releaseNotes,
        publishedAt: resolved.info.publishedAt,
        checkedAt: nowIso,
        updatedAt: nowIso,
        restartRequired: true,
        canAutoUpdate: false,
      };
      store.saveUpdateInfo(updated);
      return updated;
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo: UpdateInfo = {
      status: 'error',
      installMode: local.installMode,
      source: resolved.info.source,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: resolved.info.latestVersion,
      latestCommit: resolved.info.latestCommit,
      releaseUrl: resolved.info.releaseUrl,
      checkedAt: nowIso,
      restartRequired: cached?.restartRequired,
      updatedAt: cached?.updatedAt,
      message,
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }
}

export async function applyUpdate(store: PluginStore, options: UpdaterOptions = {}): Promise<UpdateInfo> {
  const key = resolvePluginRoot(options.pluginRoot);
  const existing = inFlightApplies.get(key);
  if (existing) return existing;

  const task = performUpdate(store, options).finally(() => {
    inFlightApplies.delete(key);
  });
  inFlightApplies.set(key, task);
  return task;
}
