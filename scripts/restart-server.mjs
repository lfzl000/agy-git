#!/usr/bin/env node
/**
 * Restart the plugin's MCP Server process.
 *
 * Antigravity holds the MCP Server as a long-lived child and reads
 * `dist/server.mjs` exactly once, at spawn. After rebuilding the back end, the
 * running process still exposes the OLD tool list, so a tool added in this
 * session fails as:
 *
 *     MCP error 7: [permission_denied] tool "app_commit_log" not found
 *
 * That message says "permission", which sends people looking at permissions;
 * the actual cause is a stale process. Killing it is all this script does — the
 * host respawns it the next time the panel opens or the session reconnects.
 *
 * Usage:
 *   node scripts/restart-server.mjs           # kill stale servers
 *   node scripts/restart-server.mjs --list    # just show them
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PATTERN = 'config/plugins/agy-git/dist/server.mjs';
const listOnly = process.argv.includes('--list');

function runningPids(match) {
  try {
    const out = execFileSync('pgrep', ['-f', match], { encoding: 'utf8' });
    return out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    // pgrep exits 1 when nothing matches; that is the common, healthy case.
    return [];
  }
}

function describe(pid) {
  try {
    return execFileSync('ps', ['-p', pid, '-o', 'lstart=,command='], { encoding: 'utf8' }).trim();
  } catch {
    return '(process already gone)';
  }
}

const pids = runningPids(PATTERN);

if (pids.length === 0) {
  console.log('没有正在运行的 agy-git MCP Server 进程。');
  console.log('下次打开面板时宿主会重新拉起它，并读到最新的 dist/server.mjs。');
  process.exit(0);
}

console.log(`找到 ${pids.length} 个正在运行的 agy-git MCP Server 进程：`);
for (const pid of pids) {
  console.log(`  ${pid}  ${describe(pid)}`);
}

if (listOnly) {
  console.log('\n（--list 模式：未结束任何进程）');
  process.exit(0);
}

// Warn if the installed plugin is a symlink to a different checkout: killing
// the process would then "fix" a server that will respawn from other sources.
const installedPath = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'agy-git');
try {
  const real = fs.realpathSync(installedPath);
  if (real !== fs.realpathSync(REPO_ROOT)) {
    console.warn(
      `\n注意：已安装的插件指向 ${real}，不是本仓库 ${REPO_ROOT}。` +
        '本次重启不会让本仓库的改动生效。',
    );
  }
} catch {
  // Not installed (or a copy install): nothing to compare.
}

let killed = 0;
for (const pid of pids) {
  try {
    process.kill(Number(pid), 'SIGTERM');
    killed += 1;
    console.log(`  已结束 ${pid}`);
  } catch (err) {
    console.warn(`  结束 ${pid} 失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

console.log(`\n已结束 ${killed} 个进程。`);
console.log('现在重新打开 Git 面板（或重连会话）即可让宿主拉起新进程；');
console.log('如果面板仍然报 tool not found，退出并重开 Antigravity。');
