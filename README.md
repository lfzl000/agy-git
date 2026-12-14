# agy-git — Antigravity Git 会话管理插件

`agy-git` 是一个面向 **Google Antigravity** 的 TypeScript 插件，集成了 **MCP Server + Lifecycle Hooks + Skill/Rules + MCP App 侧边栏可视化 UI**，提供：

- **基础 Git 操作**：Status、Unified Diff、Stage / Unstage、Discard、Commit、Branch 切换/创建、Stash 管理、Fetch / Pull / Push 与 Commit 历史查看。
- **按项目规范自动生成 Commit**：自动自目标文件目录向上发现项目的 `AGENTS.md`、`GEMINI.md`、`CLAUDE.md`、`.agents/rules/*.md`、`.gemini/rules/*.md`、`.cursor/rules/*.{md,mdc}`、`.cursorrules`、`.github/COMMIT_CONVENTION.md` 及 Git `commit.template`，支持侧边栏**快速草稿**（本地结构化解析模板、类型枚举、Scope 与长度约束即时生成）和**AI 生成**（默认在后台根据规范和 Diff 生成草稿，也可在设置中切换到当前会话）。
- **按会话（Conversation）追踪与隔离提交**：
  - 通过 `hooks.json` 的 `SessionStart`、`PreInvocation`、`PostToolUse` 自动追踪每个会话修改的文件（同时支持显式文件编辑工具与 `run_command` 前后工作区快照增量捕获）。
  - 提交单个会话时使用 `git commit --only`（以及对初始提交的暂存区安全保护），**不会误提交暂存区中其他无关文件**。
  - 自动标注**多会话共用文件**冲突，并将编辑器手动修改归类到“未归属 / 手动改动”分组。
  - 可选在提交末尾附带 `Antigravity-Session: <conversationId>` Trailer 以便在历史记录中溯源。
- **Git 总览（三栏 IDE 形态）**：左 分支/标签（点行**筛选**历史，检出仍是显式按钮）、中 提交历史（提交图 + 消息/作者/哈希搜索 + 作者/时间筛选）、右 选中提交的文件树与 `+N −M` 统计、提交信息。点右栏文件即看该文件在此提交里的 diff。合并提交的改动按**第一父提交**计算，根提交按空树计算——两者都走同一条 `git diff` 路径，因为 `git show --numstat` 对合并提交什么都不输出。
- **针对提交的三个动作**：还原此提交（新增一个 revert 提交，不改写历史）、重置到此（soft / mixed / hard 三选一，hard 会先列出将被丢弃的文件）、创建标签（填说明即附注标签）。三个动作都必须二次确认；服务端还各自要求显式的 `confirm` 参数，所以模型不能绕过确认框直接执行。还原遇到冲突或目标文件有未提交改动时自动中止并保持工作区不变；合并提交需要指定主线，面板直接拒绝并给出终端命令。
- **按容器宽度折叠**：总览在宽面板三栏并排，中等宽度折成「引用 + 历史」在上、「提交详情」整宽在下，窄面板改为单列钻取（列表 → 提交详情 → 返回）。变更页保持列表 + Diff 并排与可拖拽分隔。
- **内置 MCP App 侧边栏面板**：支持 Antigravity 侧边栏（`aux_pane`）和左侧栏全局视图（`global`），单文件 HTML 打包，自适应宿主亮/暗主题。

---

## 目录结构

```text
agy-git/
├── plugin.json               # Antigravity 插件清单
├── mcp_config.json           # 注册 agy-git_git MCP Server
├── sidecars/overview/        # 桌面会话概览的快捷提交入口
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

安装完成后即可在：
- 侧边栏右上角 `+` 菜单或左侧栏打开 **Git 会话管理** 面板；
- 或在对话中直接说：“打开 Git 面板”、“按 AGENTS.md 提交本次会话的改动”。

### 在会话概览里一键提交

在 Antigravity 桌面端展开右侧「概览」，点击底部的 **生成并提交本会话改动**。按钮按当前窗口的会话 ID 查找仓库和文件，用插件已保存的后台生成方式和提交规则生成说明，成功后直接在本地提交并显示短哈希。不会推送，也不会覆盖完整面板里已有的草稿。

- 右侧的灰色箭头图标直接打开完整的「Git 会话管理」页面。没有本会话改动时不会改用暂存区或整个仓库。
- 概览快捷提交会按行拆分多会话共用的文本文件。Hook 在本机 snapshot.json 记录行指纹和编辑归属，不在快照中保存源码。生成说明和提交共用一个临时 Git 暂存区，其他会话的改动留在工作区，原已全部暂存的文件会保留其他会话的暂存内容。
- 行归属来自两次 Hook 之间的变化。请避免多个工具同时写同一个文件，同一观测间隔内的修改可能被归入同一次编辑。旧版本只有文件级记录，无法追溯既有改动。共用文件缺少记录、同一行被不同会话覆盖、部分暂存、重命名或无法解析为受支持文本时，请在完整面板确认范围。完整面板的「所选整文件」仍按整文件提交。
- AI 生成失败、检测到会话切换或目标文件变化时停止提交。「当前会话」生成方式依赖 MCP 面板的聊天接口，概览需选用「自动选择」、agy CLI 或兼容 OpenAI 的 API。
- 该入口由 `sidecars/overview` 提供，需要支持 WebSocket 的 Node.js 22+ 运行时和桌面端已有的 `DevToolsActivePort`（例如 Powertools 已启用的环境）。插件仅读取 Antigravity 用户目录中的端口文件，连接本机回环地址，通过独立的脚本环境把按钮放入会话概览。不会自行开启端口或修改宿主安装文件。没有可用接口或宿主更改页面结构时，完整面板仍可使用。
- 修改快捷提交代码后执行 `npm run build:overview`，重新加载插件或重启桌面端。停用插件会停止快捷提交服务。

### 改了后端代码必须重启 MCP Server 进程

Antigravity 把插件的 MCP Server 当长驻子进程持有，**它只在启动时读一次 `dist/server.mjs`**。
`npm run install:local` 建的是软链接，`npm run build` 会覆盖产物，但正在跑的那个 node 进程仍然
持有旧模块、旧工具清单——症状是 UI 调一个刚加的工具时报：

```text
MCP error 7: [permission_denied] tool "app_commit_log" not found on mcp server "agy-git_git"
```

注意这个报错写成 `permission_denied`，**它跟权限无关**，就是宿主手里的工具清单还是旧的。
重编后端（`src/server/**`、`src/shared/**`）后：

```bash
npm run dev:reload      # = npm run build + 结束旧的 MCP Server 进程
```

然后重新打开面板（或重连会话），宿主会拉起新进程。也可以分两步：

```bash
npm run build
npm run restart:server          # 结束旧进程；加 --list 只查看不结束
```

不想手动找的话，直接**退出并重开 Antigravity** 也等价。

排错时先看进程启动时间与产物时间：

```bash
ps -p $(pgrep -f 'agy-git/dist/server.mjs') -o lstart=,command=
ls -la dist/server.mjs      # 产物比进程启动时间新 => 进程是旧的
```

只改前端（`src/ui/**`）并重新 `npm run build:ui` 时不需要重启进程：面板是个 HTML 资源，
每次打开都会重新读取 `dist/app.html`。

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

操作反馈在面板顶部悬浮显示，4.2 秒后自动消失。仓库状态和草稿范围警告保留到手动关闭或状态解除。关闭提示不会解除提交限制。

- **合并冲突**（`hasConflicts`）：提示先在编辑器解决冲突并暂存，面板不提供冲突解决界面。
- **游离 HEAD**（`isDetached`）：提示提交不会落到任何分支，需先新建分支。
- **Amend**：提交框的「更多」菜单提供「修正上次提交」；无初始提交时禁用。

## 变更记录页

页面的几何是固定的三行：**统计条 → 变更列表（唯一滚动区）→ 提交框**。提交框是页脚，不随列表滚动——几十个文件之后仍然一步可提交。

- **统计条**：文件数、`+N −M` 行数、已修改 / 已暂存 / 未跟踪 / 冲突计数，以及「最近变更 · 上次提交」时间。行数与未跟踪文件行数由服务端 `getChangeStats` 统计（两次 `numstat` 相加，未跟踪文件扫码，二进制不计行数并标注），不是界面猜的。
- **工具行**提供暂存所选、取消所选暂存和视图切换。批量及放弃操作收在「更多」，刷新统一使用顶部按钮。目录行的加号只暂存该目录下已列出的改动。
- **提交范围**有「所选整文件」和「已暂存」两种模式。默认优先使用已有暂存区，生成本组草稿时会切到所选整文件。草稿与提交共用范围，变更范围后请重新生成或编辑确认。取消 AI 生成会停止等待并阻止本次结果回填和自动提交，已发出的模型请求可能继续运行。
- **AI 生成**只回填草稿。「生成并提交」会在 AI 成功返回且范围匹配时自动提交。后台模型不可用时，面板会尝试生成本地快速草稿，需确认后手动提交。
- **差异查看**支持新旧行号、按块折叠和 Ctrl / Cmd + F 查找。用 Enter 或 Shift + Enter 前后跳转。较矮的中等宽度面板会改用抽屉。点击提交框标题可折叠。
- **总览**在 960px 起使用三栏，分隔条支持拖动和方向键。历史按页加载，当前页无匹配时会继续查找，有匹配时可继续搜索旧提交。硬重置会检查未跟踪和被忽略的文件，遇到路径冲突时拒绝执行。
- **列表**：状态分组（合并冲突 / 已暂存的更改 / 更改 / 未跟踪）或会话分组，二选一，永不重复。分组头可折叠、可全选；目录行可折叠、可全选该目录下**已存在的变更条目**（不会把目录前缀当路径传给 git）。状态字母用 git 自己的形式，`MM` 表示索引与工作区两侧都改了。
- **放弃改动**：批量放弃走面板内的确认框并列出将丢弃的文件，不用 `window.confirm`——宿主 iframe 可能拒绝打开原生模态框，那种情况下它会静默返回 false，按钮看起来像坏了。

远端三键（获取 / 拉取 / 推送）是头部的分段控件：28px 高、带图标与文案，「推送」用主色填充。窄面板放不下时整组换行，不会被裁掉。

## 提交信息生成方式

打开「设置」，在「提交信息生成方式」中选择并保存。此设置适用于所有仓库的「AI 生成」和「生成并提交」。「快速草稿」始终在本地按规则生成。

| 方式 | 行为 |
| --- | --- |
| 自动选择（后台，默认） | 优先使用 Antigravity 临时会话，其次使用已配置的 `GEMINI_API_KEY`。两者均未配置时使用 agy CLI。 |
| 当前会话 | 在会话侧栏向当前聊天发送生成请求，优先使用 `flash_lite` 子代理。全局面板无法发送消息时会提示改用会话侧栏。 |
| agy CLI | 通过已登录的 `agy` 在临时目录运行独立请求。可通过 `agy models` 查看模型名，留空时使用 CLI 默认模型。CLI 可能保留独立历史记录。 |
| 兼容 OpenAI 的 API | 使用指定的 Chat Completions 接口和模型，可连接本机或远程服务。 |

API 地址填写包含版本路径的基础地址（如 `https://api.openai.com/v1`）或完整的 `/chat/completions` 接口地址。远程服务使用 HTTPS。本机 Ollama 可填 `http://localhost:11434/v1`，模型名称填写已安装的模型 ID。免密服务可留空密钥。

「测试连接」只发送简短测试消息，不读取仓库，不保存配置。生成时会将提交规则、仓库和分支名、文件列表、相关会话标题及选定范围的 Diff 发给所选服务。手动指定服务后不会自动改用其他模型服务。

API 密钥以明文保存在插件数据目录的 `state.json` 中，文件权限为 `0600`。面板不会回显已保存的密钥。保持地址不变时，留空会保留旧密钥，可点「清除密钥」并保存以删除。更换地址后需重新填写密钥。

## 面板跟随当前工作区

从会话侧栏打开 Git 面板时，顶部显示当前仓库的名称、路径和分支。切换会话时，面板会重新识别工作区，切换仓库时清除上一个仓库的文件选择和操作弹窗。

- 工具明确传入的 `repoPath` 优先。面板自动刷新时不传旧仓库路径。
- 优先采用本次请求的工作区路径或 MCP roots。Antigravity 桌面端通过 `_meta["antigravity.google/conversation_id"]` 提供会话 ID。
- 插件按该 ID 只读查询宿主本地索引 `conversation_summaries.db` 的 `workspace_uris` 和 `project_id`。多仓库项目优先使用钩子在该会话中记录的匹配目录，否则按工作区顺序选择首个有效仓库。
- 若索引不可用，可用同一会话的钩子记录，或通过宿主的 `GetConversation` 取得项目 ID 后读取本机项目配置。Node 20 需要系统提供 `sqlite3` 才能读取本地索引。
- 已知会话无法定位 Git 仓库时显示空态。左侧全局入口若未提供会话或项目 ID，打开时根据本机 annotations 中的 last_user_view_time 定位最近查看的会话。多窗口同时使用时可能指向另一个窗口，建议用会话侧栏。缺少查看记录时才参考钩子最近记录的工作区。后台进程的项目环境变量、最近仓库和目录扫描结果不参与选择。

## 开发约定

- **文案与图标**：按钮文案统一中文（`Fetch`/`Pull`/`Push` 写作 获取/拉取/推送），命令名与概念名在提示里保留原文，方便搜索和复现。图标统一走 `src/ui/components/Icon.tsx` 的 16px 线框 SVG，用 `currentColor` 取色——不用 emoji，因为 emoji 由系统渲染、改不了颜色、还会混进无障碍名称。`tests/ui-vocabulary.test.ts` 会拦住重新混入的 emoji 图标与英文按钮文案。
- **样式 / 类名契约**：`src/ui/styles.css` 与 `src/ui/**/*.tsx` 的类名必须双向一致——组件渲染的类必须有规则，规则也必须被某个组件渲染。类名助手可以放在同目录的纯 `.ts` 模块里（如 `src/ui/commit-tree.ts`），门禁会一并读取它的返回值，不需要为了过门禁复制一份类名。`npm run check:styles` 与 `tests/style-classes.test.ts` 会拦住漂移。历史上 `.tabs` 与 `.tabs-bar` 的分叉让内容区丢掉 `flex:1`，四个页签的内容被静默裁掉。

## License

MIT
