import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOL_DEFINITIONS } from '../src/server/tools.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The panel and the server ship as two artifacts that must be rebuilt together.
 *
 * `dist/server.mjs` is loaded by a long-lived MCP Server process that
 * Antigravity spawns once and keeps. Adding a tool to `src/server/tools.ts`
 * therefore does nothing until the back end is rebuilt AND that process is
 * restarted — and the failure mode is a confusing `[permission_denied] tool
 * "..." not found`, which reads like an authorization problem.
 *
 * These assertions keep the tool list and the built artifact from drifting,
 * and keep the restart procedure documented where someone hitting it will look.
 */
describe('server artifact is not stale', () => {
  const distServer = path.join(ROOT, 'dist', 'server.mjs');
  const hasDist = fs.existsSync(distServer);

  it('builds every declared tool into dist/server.mjs', () => {
    if (!hasDist) {
      // A fresh checkout cannot have dist/ until `npm run build`; the guard is
      // about a stale artifact, not a missing one.
      return;
    }
    const built = fs.readFileSync(distServer, 'utf8');
    const missing = TOOL_DEFINITIONS.map((tool) => tool.name).filter(
      (name) => !built.includes(name),
    );
    expect(
      missing,
      'These tools are declared in src/server/tools.ts but absent from dist/server.mjs, ' +
        'so the panel calling them fails with `tool "..." not found`. Run `npm run build`.',
    ).toEqual([]);
  });

  it('keeps the back-end tools reachable through the restart script', () => {
    // The script is the documented fix; if it disappears, the README lies.
    const script = path.join(ROOT, 'scripts', 'restart-server.mjs');
    expect(fs.existsSync(script)).toBe(true);
    const source = fs.readFileSync(script, 'utf8');
    // It must target the plugin's MCP server, not some other node process.
    expect(source).toMatch(/config\/plugins\/agy-git\/dist\/server\.mjs/);
    expect(source).toMatch(/SIGTERM/);
  });

  it('documents the restart step next to the install instructions', () => {
    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
    expect(readme).toMatch(/dev:reload/);
    // The exact misleading error text, so the doc is findable by searching it.
    expect(readme).toMatch(/permission_denied/);
    expect(readme).toMatch(/只在启动时读一次|reads_once|只在启动时|reads\s+[^\n]*once\s+on\s+startup/i);
  });

  it('exposes the restart as a package script', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.scripts['restart:server']).toBeTruthy();
    expect(pkg.scripts['dev:reload']).toBeTruthy();
  });
});

describe('declared tools stay unique and app-scoped where expected', () => {
  it('has no duplicate tool names', () => {
    const names = TOOL_DEFINITIONS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('marks the panel-only tools as app-visible', () => {
    // A tool the panel calls but the model cannot see must declare app
    // visibility; the reverse would leak UI plumbing into the model's toolset.
    const appOnly = [
      'app_commit_log',
      'app_commit_summary',
      'app_commit_file_diff',
      'app_revert_commit',
      'app_reset_commit',
      'app_preview_reset',
      'app_create_tag',
      'app_check_update',
      'app_apply_update',
      'app_restart_server',
    ];
    for (const name of appOnly) {
      const tool = TOOL_DEFINITIONS.find((entry) => entry.name === name);
      expect(tool, `${name} is missing from TOOL_DEFINITIONS`).toBeTruthy();
      const visibility = (tool?._meta as { ui?: { visibility?: string[] } } | undefined)?.ui
        ?.visibility;
      expect(visibility, `${name} should be app-visible`).toEqual(['app']);
    }
  });
});
