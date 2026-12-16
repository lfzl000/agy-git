#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const PLUGINS_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins');
const TARGET_DIR = path.join(PLUGINS_DIR, 'agy-git');

const RUNTIME_ENTRIES = [
  'plugin.json',
  'mcp_config.json',
  'hooks.json',
  'README.md',
  'LICENSE',
  'assets',
  'bin',
  'dist',
  'rules',
  'skills',
  'sidecars',
];

const useCopy = process.argv.includes('--copy');

function ensureBuilt() {
  const required = ['dist/server.mjs', 'dist/hook.mjs', 'dist/app.html', 'dist/overview.mjs'];
  for (const rel of required) {
    if (!fs.existsSync(path.join(REPO_ROOT, rel))) {
      console.error(`缺少构建产物 ${rel}，请先运行 npm run build`);
      process.exit(1);
    }
  }
}

function removeExisting(target) {
  try {
    const st = fs.lstatSync(target);
    if (st.isSymbolicLink() || st.isFile()) {
      fs.unlinkSync(target);
    } else if (st.isDirectory()) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  } catch {
    // Target does not exist.
  }
}

function copyRuntimeFiles() {
  fs.mkdirSync(TARGET_DIR, { recursive: true });
  for (const entry of RUNTIME_ENTRIES) {
    const src = path.join(REPO_ROOT, entry);
    const dst = path.join(TARGET_DIR, entry);
    if (!fs.existsSync(src)) continue;
    fs.cpSync(src, dst, { recursive: true });
  }
  for (const binName of ['agy-git-server', 'agy-git-hook']) {
    const binPath = path.join(TARGET_DIR, 'bin', binName);
    if (fs.existsSync(binPath)) {
      fs.chmodSync(binPath, 0o755);
    }
  }
  const pluginManifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'plugin.json'), 'utf8'));
  let commit;
  try {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  } catch {
    commit = undefined;
  }
  fs.writeFileSync(
    path.join(TARGET_DIR, '.install-meta.json'),
    JSON.stringify(
      {
        version: pluginManifest.version ?? '0.3.0',
        ...(commit ? { commit } : {}),
        installedAt: new Date().toISOString(),
        installMode: 'copy',
      },
      null,
      2,
    ),
  );
}

ensureBuilt();
fs.mkdirSync(PLUGINS_DIR, { recursive: true });
removeExisting(TARGET_DIR);

if (useCopy) {
  copyRuntimeFiles();
  console.log(`已以复制模式安装 agy-git 到：${TARGET_DIR}`);
} else {
  fs.symlinkSync(REPO_ROOT, TARGET_DIR, 'dir');
  console.log(`已创建软链接安装 agy-git：${TARGET_DIR} -> ${REPO_ROOT}`);
}
