<div align="center">

<img src="assets/logo.svg" alt="agy-git logo" width="84" />

# agy-git

**面向 Google Antigravity 的按会话隔离 Git 与规范提交插件**

[![版本](https://img.shields.io/badge/version-0.3.0-38BDF8?style=flat-square&labelColor=0F172A)](plugin.json)
[![GitHub Stars](https://img.shields.io/github/stars/lfzl000/agy-git?style=flat-square&color=FACC15&labelColor=0F172A)](https://github.com/lfzl000/agy-git/stargazers)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-22C55E?style=flat-square&logo=node.js&logoColor=white&labelColor=0F172A)](#快速开始)
[![Git >= 2.30](https://img.shields.io/badge/git-%3E%3D2.30-F97316?style=flat-square&logo=git&logoColor=white&labelColor=0F172A)](#快速开始)
[![Antigravity MCP App](https://img.shields.io/badge/Antigravity-MCP%20App-38BDF8?style=flat-square&labelColor=0F172A)](#核心特性)
[![MIT 协议](https://img.shields.io/badge/license-MIT-22C55E?style=flat-square&labelColor=0F172A)](LICENSE)

[English](README.md) · 简体中文 · [核心特性](#核心特性) · [界面预览](#界面预览) · [快速开始](#快速开始) · [配置指南](#配置指南) · [安全设计](#安全设计) · [本地开发](#本地开发与贡献)

</div>

<br />

**`agy-git`** 是一个面向 **Google Antigravity** 的开源 Git 会话管理插件。当多个 AI 会话并行修改同一仓库时，工作区改动很容易混在一起。`agy-git` 集成 **Lifecycle Hooks + MCP Server + 侧边栏可视化面板**，让你能够**按会话追踪与隔离提交**、**按项目规范自动生成 Commit Message**，并在 Antigravity 内完成完整的日常 Git 管理。

| 按会话隔离提交 | 按项目规范生成 Commit | 原生侧边栏可视化面板 | 桌面端概览一键提交 |
| :---: | :---: | :---: | :---: |
| **`git commit --only`**<br><sub>自动归属文件 · 多会话共用预警</sub> | **自动扫描 `AGENTS.md`**<br><sub>本地快速草稿 · 多模型 AI 生成</sub> | **变更记录 + 三栏 Git 总览**<br><sub>行级 Diff · 提交图 · 二次确认动作</sub> | **共享文件按行拆分**<br><sub>右侧概览一键提交本会话改动</sub> |

---

## 核心特性

### 1. 按会话追踪与隔离提交
- **自动归属文件**：通过 `SessionStart` / `PreInvocation` / `PostToolUse` 钩子追踪每个会话修改的文件（同时覆盖显式文件工具与终端命令产生的改动），手动编辑自动归类为「未归属 / 手动改动」。
- **精准隔离提交**：单会话提交使用 `git commit --only`（并保护初始提交暂存区），**不会误提交暂存区或其他会话的无关改动**。
- **冲突预警与溯源**：自动标注多会话共用文件；支持可选在提交末尾附带 `Antigravity-Session: <conversationId>` Trailer 以便历史溯源。

### 2. 按项目规范生成 Commit Message
- **自动发现规范**：从目标文件目录向上查找 `AGENTS.md`、`GEMINI.md`、`CLAUDE.md`、`.agents/rules/*.md`、`.gemini/rules/*.md`、`.cursor/rules/*.{md,mdc}`、`.cursorrules`、`.github/COMMIT_CONVENTION.md` 及 Git `commit.template`。
- **双模式生成**：支持本地即时生成的**快速草稿**，以及基于规则和 Diff 的 **AI 生成 / 生成并提交**（支持后台模型、当前会话、`agy` CLI 及兼容 OpenAI 的 API）。

### 3. 原生侧边栏可视化面板
- **变更记录**：按状态或会话分组查看改动、行级 Diff 与内容搜索、精准暂存/放弃、底部常驻提交框，自动跟随当前会话对应的仓库并适配宿主亮/暗主题与不同面板宽度。
- **Git 总览**：分支/标签筛选与检出、提交图与多维历史检索、提交文件树与单文件 Diff 查看；支持二次确认的 **Revert（还原）**、**Reset（soft/mixed/hard）** 与 **创建标签**。

### 4. 桌面端「会话概览」一键提交
- 在 Antigravity 桌面端右侧「概览」底部直接点击 **生成并提交本会话改动**，本地一键生成说明并提交（不自动推送）。
- 针对多会话共用的文本文件，支持基于行级归属记录自动拆分提交，仅提交当前会话改动。

---

## 界面预览

### 变更记录（按会话分组 + 行级 Diff + 规范草稿）

<p align="center">
  <img src="docs/screenshots/panel-changes.png" alt="变更记录与按会话隔离提交" width="100%" />
</p>

### Git 总览（三栏 IDE 视图：分支标签 + 提交图 + 变更详情）

<p align="center">
  <img src="docs/screenshots/panel-overview.png" alt="Git 总览三栏视图" width="100%" />
</p>

---

## 快速开始

**环境要求：** Node.js >= 20（桌面端概览一键提交需 Node.js >= 22）、Git >= 2.30。

### 1. 安装插件

#### 方式一：通过 GitHub 一键直装（推荐）

仓库默认分支已包含预构建的自包含运行时产物（`dist/`），可直接通过 Antigravity CLI 安装，无需克隆仓库或手动构建：

```bash
agy plugin install https://github.com/lfzl000/agy-git
```

> [!NOTE]
> 由于本插件包含带权限声明的 `sidecars/overview`，首次通过 CLI 安装后默认处于禁用状态。请在 Antigravity App 中打开 **Plugins > Installed**，找到 **Git 会话管理** 确认并启用一次即可生效。

#### 方式二：从源码构建安装（本地开发）

```bash
git clone https://github.com/lfzl000/agy-git.git
cd agy-git

npm install
npm run build

# 安装到本机 Antigravity 插件目录 (~/.gemini/config/plugins/agy-git)
npm run install:local
```

> [!TIP]
> 默认以软链接安装，便于同步本地更新；如需独立复制安装，请运行 `node scripts/install-local.mjs --copy`。

### 2. 开始使用

安装完成后，可通过以下任意方式使用：

- **可视化面板**：从 Antigravity 侧边栏右上角 `+` 菜单或左侧栏打开 **Git 会话管理** 面板。
- **桌面端快捷提交**：展开桌面端右侧「概览」，点击底部 **生成并提交本会话改动**（右侧箭头可跳转完整面板）。
- **自然语言对话**：直接在聊天框中向 Agent 发起指令，例如：
  - “打开 Git 面板”
  - “查看当前各会话的未提交改动与冲突”
  - “按项目 AGENTS.md 规范提交本次会话的改动”

---

## 配置指南

### 配置项目 Commit 规范

`agy-git` 会自动从待提交文件所在目录向上扫描至仓库根目录的规范文件。在项目根目录的 `AGENTS.md`（或 `GEMINI.md` / `.agents/rules/*.md`）中添加约定即可生效：

```markdown
## Git Commit 规范
- 使用 Conventional Commits：`type(scope): 简明中文描述`
- 允许的 type：`feat`、`fix`、`docs`、`refactor`、`test`、`chore`
- 首行不超过 50 字，使用简体中文
- 如不希望附带会话溯源标记，可写明：`禁止 trailer`
```

### 配置 AI 提交信息生成方式

在面板右上角打开「设置」→「提交信息生成方式」即可切换，该配置同时适用于所有仓库的 **AI 生成**、**生成并提交** 与桌面端快捷提交（**快速草稿**始终在本地按规则生成）：

| 模式 | 说明 |
| --- | --- |
| **自动选择（后台，默认）** | 优先使用 Antigravity 临时会话，其次使用环境变量 `GEMINI_API_KEY`，均不可用时回退至 `agy` CLI。 |
| **当前会话** | 在会话侧栏向当前聊天发送草稿请求（优先 `flash_lite` 子代理）。仅限会话侧栏使用，桌面端概览不可用此模式。 |
| **agy CLI** | 通过已登录的 `agy` 在临时目录独立执行；可通过 `agy models` 查看可用模型，留空则使用默认模型。 |
| **兼容 OpenAI 的 API** | 连接任意 OpenAI Chat Completions 兼容接口（远程需 HTTPS；本地 Ollama 可填 `http://localhost:11434/v1`，免密服务密钥留空）。 |

> [!NOTE]
> **隐私与凭据说明**：生成时会向所选模型发送提交规范、仓库与分支名、文件列表、会话标题及选定范围的 Diff；「测试连接」仅发送简短测试消息，不读取仓库。API 密钥保存在插件数据目录 `state.json`（权限 `0600`），面板不回显，留空保存可保留原密钥，或点「清除密钥」删除。

---

## 使用说明

### 变更记录与提交
- **分组视图**：支持在「状态分组」与「会话分组」间切换，分组与目录支持折叠与一键勾选。
- **提交范围**：支持 **所选整文件** 与 **已暂存** 两种模式；变更范围后请重新生成草稿或确认提交信息。
- **提交框操作**：支持 **快速草稿**、**AI 生成**（仅回填不提交）、**生成并提交**，以及「更多」菜单中的 **修正上次提交（Amend）**。后台模型不可用时会自动降级为本地快速草稿供手动确认。
- **Diff 查看**：支持新旧行号、按块折叠以及 `Cmd/Ctrl + F` 页内搜索（`Enter` / `Shift + Enter` 跳转）。
- **状态保护**：存在合并冲突或处于游离 HEAD 时面板会持续提示，需在编辑器处理冲突或创建分支后再提交。

### Git 总览
- 宽面板下为三栏 IDE 布局（左：分支/标签筛选，中：提交图与历史搜索，右：选中提交的文件树与 Diff），中窄屏自动折叠为上下或单列钻取视图。
- 顶部提供 **获取 / 拉取 / 推送** 远端快捷操作；针对历史提交的 **还原**、**重置**、**创建标签** 均提供二次确认（硬重置会先列出将被丢弃的文件，遇到路径冲突或未处理状态自动拦截）。

---

## 安全设计

- **不干扰宿主权限流**：绝不使用 `PreToolUse`，Hook 仅监听只读生命周期事件并始终 fail-open 输出 `{}`。
- **防命令注入与越界操作**：所有 `git` 命令均通过 `execFile` 数组参数 + `--` 分隔符执行，文件路径经过 `realpath` 边界校验，禁止越界或直接操作 `.git/` 内部文件。
- **高危操作强确认**：放弃改动、Revert、Reset、Tag 均采用面板内确认框，且服务端强制校验 `confirm` 参数，防止模型绕过确认执行；默认放弃仅作用于工作区，保留暂存区。
- **容错与边界保护**：
  - 所有 Git 命令均设有超时上限（本地 60 秒、网络 5 分钟）与输出上限；
  - `pull` 冲突时自动执行 `merge --abort` 恢复现场，不遗留半合并状态；
  - 自动拒绝删除嵌套 Git 仓库的未跟踪目录；
  - 统一附加 `-c core.quotepath=false` 与 `LC_ALL=C`，稳定支持 UTF-8 中文路径。

---

## 工作原理与进阶说明

<details>
<summary><strong>桌面端「会话概览」一键提交的工作方式与边界</strong></summary>

- **行级拆分**：Hook 在本机 `snapshot.json` 仅记录行指纹与编辑归属（不保存源码）。提交时使用独立临时索引完成说明生成与提交，其他会话的改动保留在工作区或原暂存区。
- **安全回退**：行归属来自两次 Hook 之间的变化；当共用文件缺少记录、同一行被多会话覆盖、存在部分暂存/重命名、文件非受支持文本，或期间发生会话切换/文件变更时，快捷提交会停止并提示在完整面板确认。
- **运行前提**：该入口由 `sidecars/overview` 提供，依赖支持 WebSocket 的 Node.js 22+ 与桌面端已有的 `DevToolsActivePort`（例如 Powertools 已启用的环境）。插件仅连接本机回环地址，不自行开启端口或修改宿主文件；不可用时完整面板不受影响。

</details>

<details>
<summary><strong>面板如何自动识别并跟随当前工作区</strong></summary>

- 从会话侧栏打开面板时，优先级依次为：工具显式传入的 `repoPath` → 当前请求工作区路径 / MCP roots → 基于宿主会话 ID（`_meta["antigravity.google/conversation_id"]`）只读查询本机 `conversation_summaries.db` 获取工作区列表（多仓库优先匹配本会话 Hook 记录）。
- 若索引不可用（例如 Node 20 环境缺少系统 `sqlite3`），回退至当前会话的 Hook 记录或宿主 `GetConversation` 项目配置。
- 左侧全局入口在无会话上下文时，会参考本机 `last_user_view_time` 定位最近查看的会话；多窗口并行时推荐从会话侧栏打开以精准锁定仓库。

</details>

---

## 本地开发与贡献

### 目录结构

```text
agy-git/
├── plugin.json               # Antigravity 插件清单
├── mcp_config.json           # agy-git_git MCP Server 注册配置
├── hooks.json                # SessionStart / PreInvocation / PostToolUse 钩子
├── sidecars/overview/        # 桌面端会话概览快捷提交入口
├── bin/
│   ├── agy-git-server        # MCP Server 启动脚本（兼容 Homebrew/nvm/Volta Node）
│   └── agy-git-hook          # Hook 执行脚本
├── dist/                     # 预构建自包含运行时产物（支持 GitHub 一键直装）
├── assets/logo.svg           # 插件图标
├── rules/AGENTS.md           # 插件常驻规则
├── skills/git-workflow/      # Git 与 AGENTS.md Commit 工作流 Skill
├── src/
│   ├── shared/               # Git 安全封装、原子持久化 Store、Commit 规则解析、行历史追踪
│   ├── hook/                 # 生命周期会话文件追踪器
│   ├── overview/             # 桌面端概览快捷提交逻辑
│   ├── server/               # MCP stdio Server 与全部 Model / App 工具
│   └── ui/                   # React + @modelcontextprotocol/ext-apps 侧边栏前端
├── scripts/                  # 本地安装、服务端重启与样式门禁脚本
└── tests/                    # Vitest 单元测试与真实 Git 仓库集成测试
```

### 常用开发命令

```bash
npm run typecheck      # 全量 TypeScript 类型检查
npm run build          # 构建 server / hook / ui / overview 全部产物
npm run build:ui       # 仅构建侧边栏前端（修改前端无需重启 MCP Server）
npm run build:overview # 仅构建桌面端概览快捷提交（修改后需重载插件或重启桌面端）
npm test               # 运行测试套件（含文案与样式类名门禁）
npm run check:styles   # 校验 CSS 与 TSX 类名双向一致
```

### 修改后端后重启 MCP Server

Antigravity 会将插件的 MCP Server 作为长驻子进程运行，**只在启动时读一次 `dist/server.mjs`**。虽然本地软链接安装下 `npm run build` 会更新产物，但旧进程仍持有旧工具清单，导致调用新增工具时出现如下看似与权限相关的报错：

```text
MCP error 7: [permission_denied] tool "app_commit_log" not found on mcp server "agy-git_git"
```

修改 `src/server/**` 或 `src/shared/**` 后，执行以下命令构建并结束旧进程（随后重新打开面板即可拉起新进程，或直接重启 Antigravity）：

```bash
npm run dev:reload          # 等价于 npm run build && npm run restart:server
# 也可单独查看或重启进程：
npm run restart:server      # 加 --list 仅查看不结束
```

排错时可对比进程启动时间与构建产物时间：

```bash
ps -p $(pgrep -f 'agy-git/dist/server.mjs') -o lstart=,command=
ls -la dist/server.mjs
```

### 代码与 UI 约定

- **文案与图标**：界面按钮统一使用中文（如 获取 / 拉取 / 推送），图标统一使用 `src/ui/components/Icon.tsx` 的 16px 线框 SVG，禁止混入 emoji（由 `tests/ui-vocabulary.test.ts` 校验）。
- **样式类名契约**：`src/ui/styles.css` 与 `src/ui/**/*.tsx` 的类名需保持双向一致，避免样式漂移（由 `npm run check:styles` 与 `tests/style-classes.test.ts` 校验）。

---

## 开源协议

[MIT](LICENSE)
