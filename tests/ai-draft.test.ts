import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { requestSessionDraft } from '../src/ui/generation.js';
import { chatCompletion, normalizeApiUrl } from '../src/server/openai.js';
import { cleanModelCommitOutput, generateAiCommitDraft } from '../src/server/ai-draft.js';
import {
  LIVE_REPO_TTL_MS,
  TOOL_DEFINITIONS,
  handleToolCall,
  isActiveRepoFresh,
  isWorkspaceObservationFresh,
  resolveTargetRepo,
} from '../src/server/tools.js';
import { runGit } from '../src/shared/git.js';
import { PluginStore } from '../src/shared/store.js';

const SERVER_SOURCE = fs.readFileSync(
  path.resolve(process.cwd(), 'src/server/tools.ts'),
  'utf8',
);

const tempDirs: string[] = [];
const servers: http.Server[] = [];

function createTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return fs.realpathSync(dir);
}

async function createTempRepo(prefix: string): Promise<string> {
  const dir = createTempDir(prefix);
  await runGit(dir, ['init', '-b', 'main']);
  await runGit(dir, ['config', 'user.name', 'Test User']);
  await runGit(dir, ['config', 'user.email', 'test@example.com']);
  fs.writeFileSync(path.join(dir, 'README.md'), '# test\n', 'utf8');
  await runGit(dir, ['add', '-A']);
  await runGit(dir, ['commit', '-m', 'chore: init']);
  return dir;
}

afterEach(async () => {
  while (servers.length > 0) {
    const s = servers.pop();
    if (s) {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('background AI commit draft & repo resolution', () => {
  it('uses the current conversation only when selected, with a shared cancellation guard', () => {
    const app = fs.readFileSync(path.resolve('src/ui/App.tsx'), 'utf8');
    expect(app).toMatch(/generationMode \?\? 'auto'/);
    expect(app).toMatch(/if \(mode === 'session'\) \{[\s\S]*?requestSessionDraft[\s\S]*?app\.sendMessage/);
    expect(app.match(/app\.sendMessage/g)).toHaveLength(1);
    expect(app).toContain('onAiGenerate={() => void handleAiGenerate()}');
    expect(app).toContain('if (!amend) void handleAiGenerate(true)');
    const handler = app.slice(app.indexOf('const handleAiGenerate'), app.indexOf('const hasSessionAttribution'));
    expect(handler).toMatch(/await callTool\('app_generate_ai_draft'[\s\S]*?if \(aiJobIdRef.current !== jobId\) return;/);
    expect(handler).toMatch(/draft.requestId !== requestId[\s\S]*?return;[\s\S]*?await performCommit/);
    expect(handler.slice(handler.indexOf('await handleFastDraft'))).not.toContain('performCommit');
  });

  it('uses a separate CLI turn with the prompt on stdin and discards partial results on failure', async () => {
    const dir = createTempDir('agy-git-cli-');
    const cliPath = path.join(dir, 'agy');
    const capture = path.join(dir, 'input.json');
    const request = {
      repoRoot: dir, branch: 'main', files: ['sample.ts'], diff: '+private change',
      commitRules: {
        sourceFiles: [], rawExcerpt: '中文', detectedStyle: 'conventional' as const,
        language: 'zh' as const, allowSessionTrailer: true, hints: [],
      },
    };
    const deps = { cliPath, mode: 'cli' as const, cliModel: 'custom-cli', geminiApiKey: 'unused' };
    fs.writeFileSync(cliPath, `#!/usr/bin/env node
const fs = require('node:fs');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
fs.writeFileSync(${JSON.stringify(capture)}, JSON.stringify({
  input, args: process.argv.slice(2), cwd: process.cwd(), project: process.env.ANTIGRAVITY_PROJECT_ID
}));
console.log(JSON.stringify({event: 'step_update', response: 'partial'}));
console.log(JSON.stringify({event: 'result', result: {
  status: input.message.content.includes('+fail') ? 'ERROR' : 'SUCCESS',
  response: 'feat: 后台生成'
}}));
`, { mode: 0o755 });

    vi.stubEnv('ANTIGRAVITY_PROJECT_ID', 'desktop-project');
    try {
      const result = await generateAiCommitDraft(request, deps);
      expect(result).toMatchObject({ ok: true, provider: 'agy-cli', message: 'feat: 后台生成' });
      const { input, args, cwd, project } = JSON.parse(fs.readFileSync(capture, 'utf8'));
      expect(input.event).toBe('user');
      expect(input.message.content).toContain(request.diff);
      expect(args).toContain('--print');
      expect(args[args.indexOf('--model') + 1]).toBe('custom-cli');
      expect(args).toContain('--disable-slash-commands');
      expect(args.join(' ')).not.toMatch(/--continue|--conversation|--resume|private change/);
      expect(project).toBeUndefined();
      expect(cwd).not.toBe(dir);
      expect(fs.existsSync(cwd)).toBe(false);
      expect(await generateAiCommitDraft({ ...request, diff: '+fail' }, deps)).toMatchObject({ ok: false });
      fs.unlinkSync(cliPath);
      expect(await generateAiCommitDraft(request, deps)).toMatchObject({ ok: false });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it.each(['direct', 'wrapped'])('reads a %s GetConversation response and deletes the draft session', async (shape) => {
    const appDataDir = createTempDir('agy-git-appdata-');
    const createdPayloads: Array<Record<string, unknown>> = [];
    const deletedIds: string[] = [];
    const convId = 'temp-bg-conv-001';

    const server = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as Record<
          string,
          unknown
        >;
        res.setHeader('Content-Type', 'application/json');

        if (req.url?.endsWith('/CreateConversation')) {
          createdPayloads.push(body);
          const logsDir = path.join(appDataDir, 'brain', convId, '.system_generated', 'logs');
          fs.mkdirSync(logsDir, { recursive: true });
          fs.writeFileSync(
            path.join(logsDir, 'transcript.jsonl'),
            `${JSON.stringify({
              step_index: 1,
              source: 'MODEL',
              type: 'PLANNER_RESPONSE',
              content: '```\nfeat(ui): 后台自动生成并回填提交草稿\n```',
            })}\n`,
            'utf8',
          );
          res.end(JSON.stringify({ conversation: { id: convId } }));
          return;
        }

        if (req.url?.endsWith('/GetConversation')) {
          const conversation = { id: convId, state: { runState: 'RUN_STATE_IDLE' } };
          res.end(JSON.stringify(shape === 'direct' ? conversation : { conversation }));
          return;
        }

        if (req.url?.endsWith('/DeleteConversation')) {
          deletedIds.push(String(body.conversationId ?? ''));
          res.end(JSON.stringify({}));
          return;
        }

        res.statusCode = 404;
        res.end('{}');
      });
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    servers.push(server);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    const result = await generateAiCommitDraft(
      {
        repoRoot: '/tmp/demo',
        branch: 'main',
        files: ['src/ui/App.tsx'],
        commitRules: {
          sourceFiles: ['AGENTS.md'],
          rawExcerpt: '使用 Conventional Commits + 简体中文',
          detectedStyle: 'conventional',
          language: 'zh',
          allowSessionTrailer: true,
          hints: [],
        },
        diff: '+const ok = true;',
        sessionTitle: '修复自动回填',
      },
      {
        lsAddress: `127.0.0.1:${port}`,
        csrfToken: 'test-token',
        appDataDir,
        pollIntervalMs: 10,
        maxWaitMs: 2000,
      },
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.model).toBe('flash_lite');
      expect(result.provider).toBe('antigravity-ls');
      expect(result.message).toBe('feat(ui): 后台自动生成并回填提交草稿');
    }
    expect(createdPayloads[0]?.model).toBe('flash_lite');
    expect(createdPayloads[0]?.tags).toEqual(['agy-git-internal']);
    expect(deletedIds).toEqual([convId]);
  });

  it.each([
    ['RUN_STATE_RUNNING', '后台模型生成超时'],
    ['RUN_STATE_CANCELLING', '后台生成已取消'],
    ['UNKNOWN_STATE', '无法识别后台会话状态'],
  ])('reports %s without using an unfinished draft and deletes the temp session', async (runState, reason) => {
    const appDataDir = createTempDir('agy-git-appdata-timeout-');
    const deletedIds: string[] = [];
    const convId = 'temp-bg-conv-timeout';

    const server = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as Record<
          string,
          unknown
        >;
        res.setHeader('Content-Type', 'application/json');

        if (req.url?.endsWith('/CreateConversation')) {
          res.end(JSON.stringify({ conversation: { id: convId } }));
          return;
        }
        if (req.url?.endsWith('/GetConversation')) {
          res.end(
            JSON.stringify({
              conversation: { id: convId, state: { runState } },
            }),
          );
          return;
        }
        if (req.url?.endsWith('/DeleteConversation')) {
          deletedIds.push(String(body.conversationId ?? ''));
          res.end(JSON.stringify({}));
          return;
        }
        res.statusCode = 404;
        res.end('{}');
      });
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    servers.push(server);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    const result = await generateAiCommitDraft(
      {
        repoRoot: '/tmp/demo',
        branch: 'main',
        files: ['a.ts'],
        commitRules: {
          sourceFiles: [],
          rawExcerpt: '',
          detectedStyle: 'conventional',
          language: 'zh',
          allowSessionTrailer: true,
          hints: [],
        },
        diff: '+a',
      },
      {
        lsAddress: `127.0.0.1:${port}`,
        csrfToken: 'test-token',
        appDataDir,
        pollIntervalMs: 10,
        maxWaitMs: 150,
        geminiApiKey: '',
      },
    );

    expect(result).toMatchObject({ ok: false, reason: expect.stringContaining(reason) });
    expect(deletedIds).toEqual([convId]);
    expect(cleanModelCommitOutput('Commit message:\n\n```text\nfix: demo\n```')).toBe('fix: demo');
  });

  it('prioritizes MCP roots and projectRepoMap over lastSelectedRepo', async () => {
    const repoA = await createTempRepo('agy-git-repo-a-');
    const repoB = await createTempRepo('agy-git-repo-b-');
    const dataDir = createTempDir('agy-git-resolve-data-');
    const store = new PluginStore(dataDir);

    store.updatePrefs({ lastSelectedRepo: repoA });
    store.updateRuntime({
      activeRepoRoot: repoA,
      projectId: 'proj-b',
    });
    // Record repoB under projectId 'proj-b'
    store.updateRuntime({
      activeRepoRoot: repoB,
      projectId: 'proj-b',
      conversationIdForRepo: 'conv-b',
    });
    // A different conversation's observation, with no conversation id supplied:
    // only the project mapping can answer this one.
    store.updateRuntime({ activeRepoRoot: repoA });
    store.updateRuntime({ activeRepoRoot: repoB, conversationIdForRepo: 'conv-other' });
    store.updateRuntime({ activeRepoRoot: repoA });

    // 1. projectId maps to repoB even when lastSelectedRepo is repoA
    const byProject = await resolveTargetRepo(store, undefined, {
      projectId: 'proj-b',
      skipRemoteLookup: true,
      skipDiscovery: true,
      // Pretend the hook has not reported anything for this session yet.
      conversationId: 'conv-unknown',
    });
    expect(byProject).toBe(repoB);

    // 2. roots/list takes priority over mapped projectId and a stale observation
    const byRoots = await resolveTargetRepo(store, undefined, {
      roots: [repoA],
      projectId: 'proj-b',
      skipRemoteLookup: true,
    });
    expect(byRoots).toBe(repoA);

    // 3. Verify set_commit_draft does not attach resourceUri and does not overwrite lastSelectedRepo
    const setDraftTool = TOOL_DEFINITIONS.find((t) => t.name === 'set_commit_draft');
    expect((setDraftTool?._meta?.ui as { resourceUri?: string } | undefined)?.resourceUri).toBeUndefined();

    await handleToolCall(
      store,
      'set_commit_draft',
      { repoPath: repoB, message: 'feat: draft for B' },
      { skipRemoteLookup: true },
    );
    expect(store.getPrefs().lastSelectedRepo).toBe(repoA);
  });
});

/**
 * Regression: the panel used to open a repository from another project.
 *
 * The project id this server reads comes from an environment variable frozen
 * when the process spawned. The hook, meanwhile, observes the session's real
 * cwd on every invocation and rewrites `activeRepoRoot`. When the mapping for
 * the frozen project id was consulted first, the panel kept resolving to
 * whatever repository the editor was in hours earlier — even though the hook
 * had *already recorded the correct root* for this conversation.
 */
describe('repository resolution follows the live session', () => {
  it('prefers the conversation the hook just recorded over the frozen project map', async () => {
    const stale = await createTempRepo('agy-git-stale-');
    const live = await createTempRepo('agy-git-live-');
    const store = new PluginStore(createTempDir('agy-git-resolve-live-'));

    // Long ago, project `proj-A` was used from the `stale` repository.
    store.updateRuntime({
      activeRepoRoot: stale,
      projectId: 'proj-A',
      conversationIdForRepo: 'conv-old',
      activeRepoSeenAt: new Date(Date.now() - 48 * 60 * 60_000).toISOString(),
    });

    // This session: the hook saw the user working in `live` and recorded it.
    store.updateRuntime({ activeRepoRoot: live, conversationIdForRepo: 'conv-now' });

    const resolved = await resolveTargetRepo(store, undefined, {
      conversationId: 'conv-now',
      // The MCP process still carries the old project id in its environment.
      projectId: 'proj-A',
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBe(live);
  });

  it('prefers the hook observation over the frozen env project mapping', async () => {
    const stale = await createTempRepo('agy-git-stale2-');
    const live = await createTempRepo('agy-git-live2-');
    const store = new PluginStore(createTempDir('agy-git-resolve-fresh-'));

    store.updateRuntime({ activeRepoRoot: stale, projectId: 'proj-X' });
    store.updateRuntime({ activeRepoRoot: live });

    // The project id comes from the server's environment, captured at spawn —
    // not from this call. That is the only case the observation outranks.
    const previous = process.env.ANTIGRAVITY_PROJECT_ID;
    process.env.ANTIGRAVITY_PROJECT_ID = 'proj-X';
    try {
      const resolved = await resolveTargetRepo(store, undefined, {
        skipRemoteLookup: true,
        skipDiscovery: true,
      });
      expect(resolved).toBe(live);
    } finally {
      if (previous === undefined) delete process.env.ANTIGRAVITY_PROJECT_ID;
      else process.env.ANTIGRAVITY_PROJECT_ID = previous;
    }
  });

  it('lets a live project id from this call outrank the observation', async () => {
    // `ctx.projectId` is attached to *this* request by the host: it says which
    // project the user is in now, so it is not the frozen kind and must win.
    const observed = await createTempRepo('agy-git-obs-');
    const liveProject = await createTempRepo('agy-git-liveproj-');
    const store = new PluginStore(createTempDir('agy-git-resolve-liveproj-'));

    store.updateRuntime({ activeRepoRoot: liveProject, projectId: 'proj-live' });
    store.updateRuntime({ activeRepoRoot: observed });

    const resolved = await resolveTargetRepo(store, undefined, {
      projectId: 'proj-live',
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBe(liveProject);
  });

  it('still trusts the hook observation over a frozen mapping even when the stamp is old', async () => {
    // The hook process is spawned per invocation and reads the live
    // environment, while this server's project id was frozen at spawn. Age
    // cannot make the frozen one more trustworthy, so the observation wins
    // regardless — an age gate would leave existing installs on the wrong
    // answer until their next hook fired.
    const mapped = await createTempRepo('agy-git-mapped-');
    const observed = await createTempRepo('agy-git-old-');
    const store = new PluginStore(createTempDir('agy-git-resolve-old-'));

    store.updateRuntime({ activeRepoRoot: mapped, projectId: 'proj-Y' });
    store.updateRuntime({
      activeRepoRoot: observed,
      activeRepoSeenAt: new Date(Date.now() - (LIVE_REPO_TTL_MS + 60_000)).toISOString(),
    });

    const previous = process.env.ANTIGRAVITY_PROJECT_ID;
    process.env.ANTIGRAVITY_PROJECT_ID = 'proj-Y';
    try {
      const resolved = await resolveTargetRepo(store, undefined, {
        skipRemoteLookup: true,
        skipDiscovery: true,
      });
      expect(resolved).toBe(observed);
    } finally {
      if (previous === undefined) delete process.env.ANTIGRAVITY_PROJECT_ID;
      else process.env.ANTIGRAVITY_PROJECT_ID = previous;
    }
  });

  it('keeps an explicit repoPath above everything else', async () => {
    const explicit = await createTempRepo('agy-git-explicit-');
    const other = await createTempRepo('agy-git-other-');
    const store = new PluginStore(createTempDir('agy-git-resolve-explicit-'));
    store.updateRuntime({ activeRepoRoot: other, projectId: 'proj-Z' });

    const resolved = await resolveTargetRepo(store, explicit, {
      projectId: 'proj-Z',
      roots: [other],
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBe(explicit);
  });

  it('reports an observation as stale after the TTL and fresh inside it', () => {
    const now = Date.now();
    expect(
      isActiveRepoFresh({ activeRepoRoot: '/tmp/x', activeRepoSeenAt: new Date(now).toISOString() }, now),
    ).toBe(true);
    expect(
      isActiveRepoFresh(
        { activeRepoRoot: '/tmp/x', activeRepoSeenAt: new Date(now - LIVE_REPO_TTL_MS - 1).toISOString() },
        now,
      ),
    ).toBe(false);
    // No timestamp at all (a record written by an older version) is stale, not
    // fresh: an unverifiable observation must not outrank a real mapping.
    expect(isActiveRepoFresh({ activeRepoRoot: '/tmp/x' }, now)).toBe(false);
    // A clock skewed far into the future is unusable rather than eternal.
    expect(
      isActiveRepoFresh(
        { activeRepoRoot: '/tmp/x', activeRepoSeenAt: new Date(now + 5 * 60_000).toISOString() },
        now,
      ),
    ).toBe(false);
  });
});

/**
 * Regression: a session that moved to a non-repository folder kept showing the
 * last repository it had been in. The hook had already reported "no repo here",
 * but the old value was still in the runtime file and every fallback below it
 * happily answered with a project the user had left.
 */
describe('repository resolution stops when the session has left git', () => {
  it('reports nothing rather than a remembered repository', async () => {
    const previous = await createTempRepo('agy-git-left-');
    const plainDir = createTempDir('agy-git-plain-');
    const store = new PluginStore(createTempDir('agy-git-resolve-left-'));

    store.updateRuntime({ activeRepoRoot: previous, projectId: 'proj-P' });
    // The hook now sees a directory with no repository in it.
    store.updateRuntime({ activeRepoRoot: null, activeWorkspacePath: plainDir });

    const resolved = await resolveTargetRepo(store, undefined, {
      projectId: 'proj-P',
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBeNull();
  });

  it('still answers an explicit repoPath', async () => {
    // The model may legitimately ask about a repository by name; that is a
    // direct instruction, not an inference from where the user happens to be.
    const explicit = await createTempRepo('agy-git-explicit2-');
    const store = new PluginStore(createTempDir('agy-git-resolve-explicit2-'));
    store.updateRuntime({ activeRepoRoot: null, activeWorkspacePath: createTempDir('agy-git-plain2-') });

    const resolved = await resolveTargetRepo(store, explicit, {
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBe(explicit);
  });

  it('forgets the old root once the hook reports none', async () => {
    const previous = await createTempRepo('agy-git-forget-');
    const store = new PluginStore(createTempDir('agy-git-resolve-forget-'));
    store.updateRuntime({ activeRepoRoot: previous });
    expect(store.getRuntime().activeRepoRoot).toBe(previous);

    store.updateRuntime({ activeRepoRoot: null, activeWorkspacePath: '/tmp' });
    expect(store.getRuntime().activeRepoRoot).toBeUndefined();
    // The observation timestamp survives: "we asked and there was none" must
    // still count as fresh, or the next call would go back to guessing.
    expect(isWorkspaceObservationFresh(store.getRuntime())).toBe(true);
  });

  it('leaves the observation untouched when the hook has no opinion', async () => {
    // `undefined` means the hook could not tell; it must not erase a root the
    // previous invocation resolved correctly.
    const repoA = await createTempRepo('agy-git-keep-');
    const store = new PluginStore(createTempDir('agy-git-resolve-keep-'));
    store.updateRuntime({ activeRepoRoot: repoA });
    store.updateRuntime({ activeConversationId: 'conv-x' });
    expect(store.getRuntime().activeRepoRoot).toBe(repoA);
  });
});

/**
 * Regression: the panel still showed agy-git while the user was in match4.
 *
 * The runtime file carried `activeRepoRoot = agy-git` written by the *removed*
 * repository picker (a selection), while the hook's conversation pairing said
 * match4. Trusting the bare root made the stale selection win.
 */
describe('repository resolution ignores a selection written by the old picker', () => {
  it('prefers the hook conversation pairing over an unstamped root', async () => {
    const selected = await createTempRepo('agy-git-selected-');
    const conversationRepo = await createTempRepo('agy-git-convrepo-');
    const dataDir = createTempDir('agy-git-resolve-picker-');
    const store = new PluginStore(dataDir);

    // What the old build left behind: a bare root plus a conversation map, and
    // the picker's preference pointing at the same wrong repo.
    store.updateRuntime({ activeRepoRoot: conversationRepo, conversationIdForRepo: 'conv-live' });
    store.updatePrefs({ lastSelectedRepo: selected });
    fs.writeFileSync(
      path.join(dataDir, 'runtime.json'),
      JSON.stringify({
        ...store.getRuntime(),
        activeRepoRoot: selected,
        activeConversationId: 'conv-live',
        // No `activeRepoSeenAt` / `activeRepoConvId`: written by the old build.
        activeRepoSeenAt: undefined,
        activeRepoConvId: undefined,
        updatedAt: new Date().toISOString(),
      }),
    );

    const resolved = await resolveTargetRepo(store, undefined, {
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBe(conversationRepo);
  });

  it('does not fall back to the picker preference when the conversation is unknown', async () => {
    // No conversation pairing at all: the old preference must still lose to a
    // legacy root, and both lose to the project map the hook wrote.
    const preferred = await createTempRepo('agy-git-pref-');
    const mapped = await createTempRepo('agy-git-projmap-');
    const store = new PluginStore(createTempDir('agy-git-resolve-pref-'));
    store.updateRuntime({ activeRepoRoot: mapped, projectId: 'proj-P' });
    store.updatePrefs({ lastSelectedRepo: preferred });

    const resolved = await resolveTargetRepo(store, undefined, {
      projectId: 'proj-P',
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBe(mapped);
  });

  it('still uses the bare root when there is no conversation pairing', async () => {
    // A legacy record (written before the pairing existed) or a first run: the
    // root is the only evidence available, so it must not be discarded.
    const only = await createTempRepo('agy-git-onlyroot-');
    const store = new PluginStore(createTempDir('agy-git-resolve-onlyroot-'));
    store.updateRuntime({ activeRepoRoot: only });

    const resolved = await resolveTargetRepo(store, undefined, {
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBe(only);
  });

  it('trusts a stamped observation, which the hook is the only writer of', async () => {
    const selected = await createTempRepo('agy-git-selected2-');
    const observed = await createTempRepo('agy-git-observed2-');
    const store = new PluginStore(createTempDir('agy-git-resolve-stamped-'));

    store.updateRuntime({ activeRepoRoot: selected, conversationIdForRepo: 'conv-x' });
    store.updateRuntime({ activeRepoRoot: observed, activeRepoConvId: 'conv-y' });

    const resolved = await resolveTargetRepo(store, undefined, {
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    // The pairing is explicit, so the hook's own observation wins outright.
    expect(resolved).toBe(observed);
  });

  it('never writes the observation slot from a display-layer selection', () => {
    // `persistSelection` exists for "remember the repo the user picked". If it
    // also moved the observation slot, that selection would keep claiming to be
    // where the session is long after the user moved on.
    const start = SERVER_SOURCE.indexOf('if (opts.persistSelection');
    const builder = SERVER_SOURCE.slice(start, start + 600);
    // Strip comments: the block explains which slot it deliberately avoids.
    const codeOnly = builder.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    expect(codeOnly).not.toMatch(/updateRuntime/);
    expect(codeOnly).toMatch(/updatePrefs\(\{ lastSelectedRepo: repoRoot \}\)/);
  });
});

describe('conversation pairing survives ordinary hook traffic', () => {
  it('keeps the repository paired with the conversation that observed it', async () => {
    // A cwd-less event (SessionStart without workspace info) updates the
    // "active conversation" but must not re-label the repository observation,
    // or the next panel refresh looks up the new conversation's old repo.
    const repoA = await createTempRepo('agy-git-pair-a-');
    const repoB = await createTempRepo('agy-git-pair-b-');
    const store = new PluginStore(createTempDir('agy-git-pair-data-'));

    store.updateRuntime({ activeRepoRoot: repoA, activeRepoConvId: 'conv-1' });
    store.updateRuntime({ activeConversationId: 'conv-2' });
    const runtime = store.getRuntime();
    expect(runtime.activeRepoRoot).toBe(repoA);
    expect(runtime.activeRepoConvId).toBe('conv-1');

    store.updateRuntime({ activeRepoRoot: repoB, activeRepoConvId: 'conv-3' });
    expect(store.getRuntime().activeRepoConvId).toBe('conv-3');

    // The resolver follows the pair, not `activeConversationId`.
    const resolved = await resolveTargetRepo(store, undefined, {
      skipRemoteLookup: true,
      skipDiscovery: true,
    });
    expect(resolved).toBe(repoB);
  });
});

describe('panel request boundaries', () => {
  it('never discards in a fallback repo when an explicit target has disappeared', async () => {
    const fallback = await createTempRepo('agy-fallback-');
    const store = new PluginStore(createTempDir('agy-fallback-store-'));
    const file = path.join(fallback, 'README.md');
    fs.writeFileSync(file, 'keep this work');
    const result = await handleToolCall(store, 'app_discard_files', {
      repoPath: path.join(fallback, 'deleted-repository'), files: ['README.md'],
    }, { roots: [fallback] });
    expect(result.isError).toBe(true);
    expect(fs.readFileSync(file, 'utf8')).toBe('keep this work');
  });

  it('keeps a late AI response separate from the saved draft and other requests', async () => {
    const repoPath = await createTempRepo('agy-reply-');
    const dir = createTempDir('agy-reply-store-');
    const store = new PluginStore(dir);
    await handleToolCall(store, 'app_save_draft', { repoPath, message: 'manual' });
    await handleToolCall(store, 'set_commit_draft', {
      repoPath, requestId: 'job-a', files: ['a'], stagedOnly: true, message: 'AI',
    });
    const reader = new PluginStore(dir);
    const result = await handleToolCall(reader, 'app_refresh_state', { repoPath, requestId: 'job-a' });
    expect(result.structuredContent?.draft).toMatchObject({ message: 'AI', files: ['a'], stagedOnly: true });
    expect(reader.getDraftReply(repoPath, 'job-b')).toBeNull();
    expect(reader.getDraft(repoPath)?.message).toBe('manual');
  });

  it('uses the correct side of a partially staged file and rechecks staged paths', async () => {
    const repoPath = await createTempRepo('agy-scope-');
    const store = new PluginStore(createTempDir('agy-scope-store-'));
    const file = path.join(repoPath, 'README.md');
    fs.writeFileSync(file, 'staged version\n');
    await runGit(repoPath, ['add', 'README.md']);
    fs.writeFileSync(file, 'working version\n');
    for (const stagedOnly of [true, false]) {
      const result = await handleToolCall(store, 'git_commit_context', {
        repoPath, files: ['README.md'], stagedOnly,
      });
      const diff = String(result.structuredContent?.diff);
      expect(diff).toContain(stagedOnly ? '+staged version' : '+working version');
      expect(diff).not.toContain(stagedOnly ? 'working version' : 'staged version');
    }
    fs.writeFileSync(path.join(repoPath, 'other'), 'another session');
    await runGit(repoPath, ['add', 'other']);
    const result = await handleToolCall(store, 'git_commit', {
      repoPath, message: 'unsafe', expectedStaged: ['README.md'],
    });
    expect(result.isError).toBe(true);
    expect((await runGit(repoPath, ['log', '-1', '--format=%s'])).stdout.trim()).toBe('chore: init');
  });

  it('loads older history without repeating the first page and previews project rules without saving', async () => {
    const repoPath = await createTempRepo('agy-history-page-');
    const store = new PluginStore(createTempDir('agy-history-store-'));
    await runGit(repoPath, ['commit', '--allow-empty', '-m', 'newer']);
    const result = await handleToolCall(store, 'app_commit_log', { repoPath, skip: 1, limit: 1 });
    expect(result.structuredContent?.logs).toMatchObject([{subject: 'chore: init'}]);
    fs.writeFileSync(path.join(repoPath,'AGENTS.md'), '## Git Commit\nUse Conventional Commits.\n');
    store.updatePrefs({commitRuleSource: 'default'});
    const panel = await handleToolCall(store, 'app_refresh_state', { repoPath });
    expect(panel.structuredContent?.projectRules).toMatchObject({source: 'project'});
    expect(store.getPrefs().commitRuleSource).toBe('default');
  });
});

describe('commit generation settings', () => {
  it('sends the exact scope and waits only for the matching session reply', async () => {
    const scope = { repoPath: '/repo', files: ['a'], requestId: 'current', stagedOnly: true };
    const send = vi.fn(async (_text: string) => ({}));
    const read = vi.fn()
      .mockResolvedValueOnce({ repo: { repoRoot: '/repo' }, draft: { requestId: 'old' } })
      .mockResolvedValueOnce({ repo: { repoRoot: '/repo' }, draft: { requestId: 'current', message: 'done' } });
    vi.useFakeTimers();
    try {
      const pending = requestSessionDraft(scope, send, read, () => false);
      await vi.advanceTimersByTimeAsync(3000);
      expect(await pending).toMatchObject({ ok: true, draft: { message: 'done' } });
      expect(send).toHaveBeenCalledOnce();
      const prompt = send.mock.calls[0][0];
      expect(prompt).toContain('"stagedOnly":true');
      expect(prompt).toContain('requestId="current"');
      expect(prompt).toContain('set_commit_draft');
      expect(read).toHaveBeenCalledTimes(2);
      await expect(requestSessionDraft(scope, send, read, () => true)).rejects.toThrow();
      expect(read).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('persists mode and model, keeps the secret out of responses and scopes it to one URL', async () => {
    const store = new PluginStore(createTempDir('agy-prefs-'));
    const call = (args: Record<string, unknown>) => handleToolCall(store, 'app_update_prefs', args);
    const config = { generationMode: 'openai', openaiBaseUrl: 'https://example.com/v1', openaiModel: 'model' };
    expect((await call({ generationMode: 'invalid' })).isError).toBe(true);
    expect((await call({ ...config, openaiModel: ' ' })).isError).toBe(true);
    const saved = await call({ ...config, openaiApiKey: 'secret-value' });
    expect(JSON.stringify(saved)).not.toContain('secret-value');
    expect(saved.structuredContent?.prefs).toMatchObject({ ...config, hasOpenaiKey: true });
    expect(fs.statSync(path.join(store.dataDir, 'state.json')).mode & 0o777).toBe(0o600);
    await call({ generationMode: 'session', includeSessionTrailer: false });
    const reader = new PluginStore(store.dataDir);
    expect(reader.getPrefs()).toMatchObject({ generationMode: 'session', includeSessionTrailer: false });
    expect(reader.getOpenaiKey(config.openaiBaseUrl)).toBe('secret-value');
    await call({ generationMode: 'cli', cliModel: 'm' });
    expect(reader.getPrefs()).toMatchObject({ generationMode: 'cli', cliModel: 'm' });
    await call(config);
    expect(reader.getOpenaiKey(config.openaiBaseUrl)).toBe('secret-value');
    await call({ ...config, openaiApiKey: '' });
    expect(reader.getPrefs().hasOpenaiKey).toBe(false);
    await call({ ...config, openaiApiKey: 'replacement' });
    await call({ ...config, openaiBaseUrl: 'https://other.example/v1' });
    expect(reader.getPrefs().hasOpenaiKey).toBe(false);
    expect(reader.getOpenaiKey('https://other.example/v1')).toBeUndefined();
  });

  it('tests without a repo and sends only the staged scope to the configured Chat Completions endpoint', async () => {
    const requests: Array<{ url?: string; auth?: string; model: string; prompt: string }> = [];
    const server = http.createServer(async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const payload = JSON.parse(raw);
      requests.push({ url: req.url, auth: req.headers.authorization, model: payload.model, prompt: payload.messages[0].content });
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: 'feat: 新增示例' } }] }));
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('missing port');
    const base = 'http://127.0.0.1:' + addr.port + '/v1';
    const config = { openaiBaseUrl: base + '/chat/completions/', openaiModel: 'demo' };
    const store = new PluginStore(createTempDir('agy-api-'));
    const call = (name: string, args: Record<string, unknown>) => handleToolCall(store, name, args);
    const probe = await call('app_test_openai', config);
    expect(probe.isError).toBeFalsy();
    expect(store.getPrefs().generationMode).toBeUndefined();
    expect(requests[0]).toEqual({ url: '/v1/chat/completions', auth: undefined, model: 'demo', prompt: 'Reply only OK.' });
    await call('app_update_prefs', { ...config, generationMode: 'openai', openaiApiKey: 'test-key' });
    const repoPath = await createTempRepo('agy-api-repo-');
    fs.appendFileSync(path.join(repoPath, 'README.md'), 'staged-example\n');
    await runGit(repoPath, ['add', 'README.md']);
    fs.appendFileSync(path.join(repoPath, 'README.md'), 'private-unstaged\n');
    const args = { repoPath, files: ['README.md'], requestId: 'draft', stagedOnly: true, generationMode: 'openai' };
    const stale = await call('app_generate_ai_draft', { ...args, generationMode: 'auto' });
    expect(stale.isError).toBe(true);
    const result = await call('app_generate_ai_draft', args);
    expect(result.structuredContent).toMatchObject({
      ok: true, provider: 'openai', model: 'demo', draft: { requestId: 'draft', message: 'feat: 新增示例', stagedOnly: true },
    });
    expect(requests).toHaveLength(2);
    expect(requests[1].auth).toBe('Bearer test-key');
    expect(requests[1].prompt).toContain('staged-example');
    expect(requests[1].prompt).not.toContain('private-unstaged');
    expect(store.getDraft(repoPath)).toBeNull();
    expect(JSON.stringify(await call('app_refresh_state', { repoPath }))).not.toContain('test-key');
  });

  it('rejects unsafe URLs, incomplete output and errors without reflecting provider secrets', async () => {
    for (const url of ['http://example.com/v1', 'https://x:y@example.com', 'https://example.com/?key=abc', 'file:///tmp']) {
      expect(() => normalizeApiUrl(url)).toThrow();
    }
    const config = { baseUrl: 'https://example.com/v1', model: 'demo' };
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response('secret-value', { status: 401 }))
      .mockResolvedValueOnce(Response.json({ choices: [{ finish_reason: 'length', message: { content: 'partial' } }] })));
    try {
      await expect(chatCompletion(config, 'test')).rejects.toThrow(/^API 请求失败（HTTP 401），请检查密钥和权限$/);
      await expect(chatCompletion(config, 'test')).rejects.toThrow(/完整/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
