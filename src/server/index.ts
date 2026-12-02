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
  RootsListChangedNotificationSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { PluginStore } from '../shared/store.js';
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
const PLUGIN_ROOT_REAL = fs.existsSync(PLUGIN_ROOT) ? fs.realpathSync(PLUGIN_ROOT) : PLUGIN_ROOT;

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

function decodeFileUri(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('file://')) {
    try {
      return decodeURIComponent(new URL(trimmed).pathname);
    } catch {
      return trimmed.slice('file://'.length);
    }
  }
  return trimmed;
}

function extractContextFromMeta(meta: Record<string, unknown> | undefined): {
  metaWorkspacePaths: string[];
  conversationId?: string;
  projectId?: string;
} {
  if (!meta || typeof meta !== 'object') {
    return { metaWorkspacePaths: [] };
  }

  const paths: string[] = [];
  for (const key of ['cwd', 'workspacePath', 'workspaceRoot', 'projectRoot', 'workspaceUri']) {
    const val = meta[key];
    if (typeof val === 'string') {
      const decoded = decodeFileUri(val);
      if (decoded) paths.push(decoded);
    }
  }
  for (const key of ['workspacePaths', 'workspaceUris']) {
    const val = meta[key];
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string') {
          const decoded = decodeFileUri(item);
          if (decoded) paths.push(decoded);
        }
      }
    }
  }

  const conversationId = typeof meta.conversationId === 'string' ? meta.conversationId.trim() : undefined;
  const projectId = typeof meta.projectId === 'string' ? meta.projectId.trim() : undefined;

  return { metaWorkspacePaths: paths, conversationId, projectId };
}

async function startServer(): Promise<void> {
  const { dataDir } = parseCliArgs(process.argv.slice(2));
  const store = new PluginStore(dataDir);

  let cachedRoots: string[] = [];
  let rootsDirty = true;

  const server = new Server(
    { name: 'agy-git', version: '0.1.0' },
    {
      capabilities: {
        tools: {},
        resources: {},
      },
    },
  );

  const refreshClientRoots = async (): Promise<string[]> => {
    const clientCaps = server.getClientCapabilities();
    if (!clientCaps?.roots) {
      return [];
    }
    if (!rootsDirty && cachedRoots.length > 0) {
      return cachedRoots;
    }
    try {
      const result = await Promise.race([
        server.listRoots(undefined, { timeout: 300 }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 350)),
      ]);
      if (result && Array.isArray(result.roots)) {
        cachedRoots = result.roots
          .map((r) => decodeFileUri(r.uri))
          .filter((p): p is string => Boolean(p));
        rootsDirty = false;
      }
    } catch {
      // Ignore clients that advertise roots without implementing roots/list.
    }
    return cachedRoots;
  };

  server.setNotificationHandler(RootsListChangedNotificationSchema, async () => {
    rootsDirty = true;
    await refreshClientRoots();
  });

  server.oninitialized = () => {
    void refreshClientRoots();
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

    const needsRootsRefresh =
      name === 'open_git_panel' || name === 'app_refresh_state' || name === 'git_status';
    if (needsRootsRefresh) {
      rootsDirty = true;
    }
    const roots = needsRootsRefresh ? await refreshClientRoots() : cachedRoots;

    const ctx: ToolRequestContext = {
      roots,
      metaWorkspacePaths: metaCtx.metaWorkspacePaths,
      conversationId: metaCtx.conversationId,
      projectId: metaCtx.projectId,
      pluginRootReal: PLUGIN_ROOT_REAL,
    };

    const result = await handleToolCall(store, name, args, ctx);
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
