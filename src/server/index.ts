import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { decodeFileUri, extractContextFromMeta } from './workspace.js';
import { PluginStore } from '../shared/store.js';
import { reconcileRestartFlag } from './updater.js';
import {
  APP_MIME_TYPE,
  APP_URI,
  TOOL_DEFINITIONS,
  type ToolRequestContext,
  handleToolCall,
} from './tools.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');

function parseCliArgs(argv: string[]): { dataDir?: string } {
  let dataDir: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--data_dir=')) {
      dataDir = arg.slice('--data_dir='.length);
    } else if (arg === '--data_dir' && argv[i + 1]) {
      dataDir = argv[i + 1];
      i += 1;
    }
  }
  return { dataDir };
}

function readAppHtml(): string {
  const customPath = process.env.AGY_GIT_APP_HTML;
  const htmlPath = customPath && customPath.trim() ? customPath : path.join(PLUGIN_ROOT, 'dist', 'app.html');
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`UI 资源文件不存在：${htmlPath}（请先执行 npm run build）`);
  }
  return fs.readFileSync(htmlPath, 'utf8');
}

function readPluginVersion(): string {
  try {
    const manifestPath = path.join(PLUGIN_ROOT, 'plugin.json');
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { version?: string };
    if (parsed.version?.trim()) return parsed.version.trim();
  } catch {
    // Fallback below.
  }
  return '0.2.0';
}

async function startServer(): Promise<void> {
  const { dataDir } = parseCliArgs(process.argv.slice(2));
  const store = new PluginStore(dataDir);
  const serverStartedAt = Date.now();
  await reconcileRestartFlag(store, serverStartedAt, { pluginRoot: PLUGIN_ROOT }).catch(() => undefined);

  const server = new Server(
    { name: 'agy-git', version: readPluginVersion() },
    {
      capabilities: {
        tools: {},
        resources: {},
      },
    },
  );

  // Roots belong to this request. A timeout must not replay another pane's roots.
  const refreshClientRoots = async (): Promise<string[]> => {
    if (!server.getClientCapabilities()?.roots) return [];
    try {
      const { roots } = await server.listRoots(undefined, { timeout: 300 });
      return roots.map((r) => decodeFileUri(r.uri)).filter((p): p is string => Boolean(p));
    } catch {
      return [];
    }
  };

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: TOOL_DEFINITIONS,
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const name = request.params.name;
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;
    const metaCtx = extractContextFromMeta(
      request.params._meta as Record<string, unknown> | undefined,
    );

    const noRepoTools = new Set(['app_check_update', 'app_apply_update', 'app_restart_server', 'app_test_openai']);
    const needsRoots =
      !noRepoTools.has(name) &&
      args.repoPath === undefined &&
      args.contextOnly !== true &&
      metaCtx.metaWorkspacePaths.length === 0;
    let restartRequested = false;
    const ctx: ToolRequestContext = {
      ...metaCtx,
      roots: needsRoots ? await refreshClientRoots() : [],
      updaterOptions: { pluginRoot: PLUGIN_ROOT },
      requestRestart: () => {
        restartRequested = true;
      },
    };

    const result = await handleToolCall(store, name, args, ctx);
    if (restartRequested) {
      // Allow the MCP JSON-RPC response to flush before exiting so the host
      // can respawn the freshly built dist/server.mjs on next panel open.
      const timer = setTimeout(() => process.exit(0), 250);
      timer.unref();
    }
    return result as unknown as Record<string, unknown>;
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: [
        {
          uri: APP_URI,
          name: 'Git 会话管理面板',
          description: 'Antigravity Git 会话管理与 AGENTS.md Commit 生成器界面',
          mimeType: APP_MIME_TYPE,
          _meta: {
            ui: {
              prefersBorder: false,
            },
          },
        },
      ],
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (request.params.uri !== APP_URI) {
      throw new Error(`未知资源 URI：${request.params.uri}`);
    }
    const html = readAppHtml();
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              prefersBorder: false,
            },
          },
        },
      ],
    };
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

startServer().catch((err) => {
  console.error('[agy-git] Fatal server error:', err);
  process.exit(1);
});
