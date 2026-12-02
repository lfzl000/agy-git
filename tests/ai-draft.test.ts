import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { cleanModelCommitOutput, generateAiCommitDraft } from '../src/server/ai-draft.js';
import { TOOL_DEFINITIONS, handleToolCall, resolveTargetRepo } from '../src/server/tools.js';
import { runGit } from '../src/shared/git.js';
import { PluginStore } from '../src/shared/store.js';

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
  it('calls ConversationService with flash_lite, reads transcript, strips code fences, and deletes temp conversation', async () => {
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
          res.end(
            JSON.stringify({
              conversation: {
                id: convId,
                state: { runState: 'RUN_STATE_IDLE' },
              },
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

  it('always deletes temp conversation in finally even when generation times out', async () => {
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
              conversation: { id: convId, state: { runState: 'RUN_STATE_RUNNING' } },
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
        maxWaitMs: 60,
      },
    );

    expect(result.ok).toBe(false);
    expect(deletedIds).toEqual([convId]);
    expect(cleanModelCommitOutput('Commit message:\n\n```text\nfix: demo\n```')).toBe('fix: demo');
  });

  it('prioritizes MCP roots and projectRepoMap over stale lastSelectedRepo and ignores pluginRoot cwd', async () => {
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
    // Simulate stale activeRepoRoot back to repoA
    store.updateRuntime({ activeRepoRoot: repoA });

    // 1. projectId maps to repoB even when lastSelectedRepo and activeRepoRoot are repoA
    const byProject = await resolveTargetRepo(store, undefined, {
      projectId: 'proj-b',
      skipRemoteLookup: true,
    });
    expect(byProject).toBe(repoB);

    // 2. roots/list takes priority over mapped projectId and stale activeRepoRoot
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
