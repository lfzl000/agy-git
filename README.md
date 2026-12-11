# agy-git — Antigravity Git 会话管理插件

`agy-git` 是一个面向 **Google Antigravity** 的 TypeScript 插件，集成了 **MCP Server + Lifecycle Hooks + Skill/Rules + MCP App 侧边栏可视化 UI**，提供：

- **基础 Git 操作**：Status、Unified Diff、Stage / Unstage、Discard、Commit、Branch 切换/创建、Stash 管理、Fetch / Pull / Push 与 Commit 历史查看。
- **按项目规范自动生成 Commit**：自动自目标文件目录向上发现项目的 `AGENTS.md`、`GEMINI.md`、`CLAUDE.md`、`.agents/rules/*.md`、`.gemini/rules/*.md`、`.cursor/rules/*.{md,mdc}`、`.cursorrules`、`.github/COMMIT_CONVENTION.md` 及 Git `commit.template`，支持侧边栏**⚡ 快速草稿**（本地结构化解析模板、类型枚举、Scope 与长度约束即时生成）和**🤖 AI 生成**（发送到当前会话并由最快模型 `flash_lite` 子代理深度阅读规范与 Diff 后回填草稿框）。
- **按会话（Conversation）追踪与隔离提交**：
  - 通过 `hooks.json` 的 `SessionStart`、`PreInvocation`、`PostToolUse` 自动追踪每个会话修改的文件（同时支持显式文件编辑工具与 `run_command` 前后工作区快照增量捕获）。
  - 提交单个会话时使用 `git commit --only`（以及对初始提交的暂存区安全保护），**不会误提交暂存区中其他无关文件**。
  - 自动标注**多会话共用文件**冲突，并将编辑器手动修改归类到“未归属 / 手动改动”分组。
  - 可选在提交末尾附带 `Antigravity-Session: <conversationId>` Trailer 以便在历史记录中溯源。
- **内置 MCP App 侧边栏面板**：支持 Antigravity 侧边栏（`aux_pane`）和左侧栏全局视图（`global`），单文件 HTML 打包，自适应宿主亮/暗主题。

---

## 目录结构

```text
agy-git/
├── plugin.json               # Antigravity 插件清单
├── mcp_config.json           # 注册 agy-git_git MCP Server
├── hooks.json                # SessionStart / PreInvocation / PostToolUse 追踪钩子
├── bin/
│   ├── agy-git-server        # MCP Server 启动脚本（自动兼容 Homebrew/nvm/Volta Node）
│   └── agy-git-hook          # Hook 执行脚本
├── assets/logo.svg           # 插件图标
├── rules/AGENTS.md           # 插件常驻规则
├── skills/git-workflow/      # Git 与 AGENTS.md Commit 工作流 Skill
├── src/
│   ├── shared/               # Git 安全封装、原子持久化 Store、AGENTS.md 规则解析
│   ├── hook/                 # 生命周期会话文件追踪器
│   ├── server/               # MCP stdio Server 与全部 Model/App 工具
│   └── ui/                   # React + @modelcontextprotocol/ext-apps 侧边栏前端
├── scripts/install-local.mjs # 本地安装脚本（支持软链接与复制模式）
└── tests/                    # Vitest 单元测试与真实 Git 仓库集成测试
```

---

## 快速开始（本地开发与安装）

环境要求：Node.js >= 20、Git >= 2.30。

```bash
# 1. 安装依赖
npm install

# 2. 类型检查、构建与测试
npm run typecheck
npm run build
npm test          # 含样式/类名契约门禁（tests/style-classes.test.ts）
npm run check:styles

# 3. 安装到本机 Antigravity 插件目录 (~/.gemini/config/plugins/agy-git)
npm run install:local
# 如需复制式安装（不依赖本仓库目录软链接）：
node scripts/install-local.mjs --copy
```

安装完成后无需重启 Antigravity，即可在：
- 侧边栏右上角 `+` 菜单或左侧栏打开 **Git 会话管理** 面板；
- 或在对话中直接说：“打开 Git 面板”、“按 AGENTS.md 提交本次会话的改动”。

---

## 在项目中配置 `AGENTS.md` Commit 规范

`agy-git` 会从待提交文件所在目录一路向上扫描到仓库根目录的 `AGENTS.md`、`GEMINI.md` 及 `.agents/rules/*.md`。你可以在项目根目录 `AGENTS.md` 中添加类似章节：

```markdown
## Git Commit 规范
- 使用 Conventional Commits：`type(scope): 简明中文描述`
- 允许的 type：`feat`、`fix`、`docs`、`refactor`、`test`、`chore`
- 首行不超过 50 字，使用简体中文
- 如不希望附带会话溯源标记，可写明：`禁止 trailer`
```

---

## 安全设计说明

- **绝不使用 `PreToolUse`**：避免干预 Antigravity 原生工具权限弹窗；Hook 仅使用只读监听事件并始终 fail-open 输出 `{}`。
- **防命令注入与路径穿越**：所有 `git` 命令均使用 `execFile` 数组传参 + `--` 分隔符；所有文件操作均做 `realpath` 边界校验，禁止越界或操作 `.git/` 内部文件。
- **UTF-8 中文路径支持**：统一附加 `-c core.quotepath=false` 与 `LC_ALL=C`，正确解析中文路径且不受系统语言环境影响。
- **命令有界**：所有 `git` 调用带超时（本地 60 秒、网络 5 分钟）与输出上限，卡住的子进程不会永久吊住 MCP 调用。
- **pull 不留下半合并**：拉取产生冲突时自动 `merge --abort` 并把失败原因报给界面，不会把仓库留在 `MERGE_HEAD` 状态；拉取前就已经存在的合并不会被面板中止。
- **放弃改动按侧进行**：默认只丢弃工作区一侧（从索引恢复），暂存区快照保留；要连暂存区一起丢需显式传 `side: "all"`。
- **拒绝删除嵌套仓库**：未跟踪条目本身是 Git 仓库时整批拒绝，避免 `rm -rf` 掉无法从本仓库恢复的提交。
- **推送远端不写死**：`push -u` 使用分支已配置的上游远端，其次 `origin`，再退到唯一远端；没有任何远端时直接报错。

## 面板状态提示

面板会在仓库本身处于特殊状态时就地提示，而不用 toast 一闪而过：

- **合并冲突**（`hasConflicts`）：提示先在编辑器解决冲突并暂存，面板不提供冲突解决界面。
- **游离 HEAD**（`isDetached`）：提示提交不会落到任何分支，需先新建分支。
- **Amend**：提交框旁提供「Amend 上次提交」；无初始提交时禁用。

## 开发约定

- **样式 / 类名契约**：`src/ui/styles.css` 与 `src/ui/**/*.tsx` 的类名必须双向一致——组件渲染的类必须有规则，规则也必须被某个组件渲染。`npm run check:styles` 与 `tests/style-classes.test.ts` 会拦住漂移。历史上 `.tabs` 与 `.tabs-bar` 的分叉让内容区丢掉 `flex:1`，四个页签的内容被静默裁掉。

## License

MIT
