# agy-git — Antigravity Git 会话管理插件

`agy-git` 是一个面向 **Google Antigravity** 的 TypeScript 插件，集成了 **MCP Server + Lifecycle Hooks + Skill/Rules + MCP App 侧边栏可视化 UI**，提供：

- **基础 Git 操作**：Status、Unified Diff、Stage / Unstage、Discard、Commit、Branch 切换/创建、Stash 管理、Fetch / Pull / Push 与 Commit 历史查看。
- **按项目规范自动生成 Commit**：自动自目标文件目录向上发现项目的 `AGENTS.md`、`GEMINI.md`、`CLAUDE.md`、`.agents/rules/*.md`、`.gemini/rules/*.md`、`.cursor/rules/*.{md,mdc}`、`.cursorrules`、`.github/COMMIT_CONVENTION.md` 及 Git `commit.template`，支持侧边栏**⚡ 快速草稿**（本地结构化解析模板、类型枚举、Scope 与长度约束即时生成）和**🤖 AI 生成**（发送到当前会话并由最快模型 `flash_lite` 子代理深度阅读规范与 Diff 后回填草稿框）。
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

面板会在仓库本身处于特殊状态时就地提示，而不用 toast 一闪而过：

- **合并冲突**（`hasConflicts`）：提示先在编辑器解决冲突并暂存，面板不提供冲突解决界面。
- **游离 HEAD**（`isDetached`）：提示提交不会落到任何分支，需先新建分支。
- **Amend**：提交框旁提供「修正上次提交」；无初始提交时禁用。

## 变更记录页

页面的几何是固定的三行：**统计条 → 变更列表（唯一滚动区）→ 提交框**。提交框是页脚，不随列表滚动——几十个文件之后仍然一步可提交。

- **统计条**：文件数、`+N −M` 行数、已修改 / 已暂存 / 未跟踪 / 冲突计数，以及「最近变更 · 上次提交」时间。行数与未跟踪文件行数由服务端 `getChangeStats` 统计（两次 `numstat` 相加，未跟踪文件扫码，二进制不计行数并标注），不是界面猜的。
- **工具行**：暂存所选 / 暂存全部 / 全部取消暂存 / 放弃所选 / 放弃全部 / 刷新 / 目录树或平铺切换。全部是图标按钮，文案在 `title` 与 `aria-label` 里；`tests/ui-vocabulary.test.ts` 会拦住没有无障碍名称的图标按钮。
- **列表**：状态分组（合并冲突 / 已暂存的更改 / 更改 / 未跟踪）或会话分组，二选一，永不重复。分组头可折叠、可全选；目录行可折叠、可全选该目录下**已存在的变更条目**（不会把目录前缀当路径传给 git）。状态字母用 git 自己的形式，`MM` 表示索引与工作区两侧都改了。
- **放弃改动**：批量放弃走面板内的确认框并列出将丢弃的文件，不用 `window.confirm`——宿主 iframe 可能拒绝打开原生模态框，那种情况下它会静默返回 false，按钮看起来像坏了。

远端三键（获取 / 拉取 / 推送）是头部的分段控件：28px 高、带图标与文案，「推送」用主色填充。窄面板放不下时整组换行，不会被裁掉。

## 面板跟随当前工作区

面板**没有仓库选择器**，也不需要手动指定：它始终跟随当前会话正在使用的工作区，顶部只以只读方式显示识别到的仓库名、绝对路径与分支。

识别顺序（`resolveTargetRepo`）按可信度排，而不是先后：

1. 工具参数里显式传入的 `repoPath`；
2. 宿主在这次调用里带来的 roots / workspace 元数据；
3. 本次调用 `_meta` 里的会话 / 项目映射（这是「现在在哪个项目」）；
4. 钩子每轮写入的实时工作区（`activeRepoRoot`）；
5. 最近活跃会话的映射；
6. **进程启动时冻结的环境变量**里的项目映射；
7. 最后的兜底：上次手选、cwd、最近仓库、文件系统扫描。

第 6 条排在后面是关键修复：MCP Server 是长驻进程，`ANTIGRAVITY_PROJECT_ID` 只在它启动时读一次，用户切换项目后它**不会跟着变**；而钩子是每次调用新起的进程，读的是当下的真实环境。以前把这条冻结的映射排在最前，面板就会一直指向进程启动时那个仓库——也就是用户看到的「打开的经常不是我当前会话的 Git 工作区」。

配套的两处约定：

- **会话离开 Git 目录时如实报空**。钩子会记录「看过了，这里没有仓库」（`activeRepoRoot: null` + `activeWorkspacePath`），面板据此显示空态，而不是继续显示上一个仓库。
- **UI 不再给服务端传 `repoPath`**。刷新只调 `app_refresh_state {}`，由服务端解析目标——UI 一旦能指定仓库，记忆里的旧值就有机会重新变成主语。
- **观测与会话成对写入**。钩子写 `activeRepoRoot` 时一并写 `activeRepoConvId`；解析时"会话-仓库配对"优先于裸的 `activeRepoRoot`。两者分开更新的历史遗留会让"当前会话"配上"上一个仓库"。
- **显示层选择不写观测槽位**。`lastSelectedRepo` 只是偏好，不再覆盖"最后观测到的仓库"——之前正是它让面板停留在手动选过的另一个项目里。

已知限制：MCP App 的工具调用里没有稳定的会话 id（取决于宿主是否下发 `_meta.conversationId`），所以"面板属于哪个会话"要靠钩子的最后一次观测推断。若同时有另一个会话在别的仓库里触发钩子，面板可能被带到那个仓库。

## 开发约定

- **文案与图标**：按钮文案统一中文（`Fetch`/`Pull`/`Push` 写作 获取/拉取/推送），命令名与概念名在提示里保留原文，方便搜索和复现。图标统一走 `src/ui/components/Icon.tsx` 的 16px 线框 SVG，用 `currentColor` 取色——不用 emoji，因为 emoji 由系统渲染、改不了颜色、还会混进无障碍名称。`tests/ui-vocabulary.test.ts` 会拦住重新混入的 emoji 图标与英文按钮文案。
- **样式 / 类名契约**：`src/ui/styles.css` 与 `src/ui/**/*.tsx` 的类名必须双向一致——组件渲染的类必须有规则，规则也必须被某个组件渲染。类名助手可以放在同目录的纯 `.ts` 模块里（如 `src/ui/commit-tree.ts`），门禁会一并读取它的返回值，不需要为了过门禁复制一份类名。`npm run check:styles` 与 `tests/style-classes.test.ts` 会拦住漂移。历史上 `.tabs` 与 `.tabs-bar` 的分叉让内容区丢掉 `flex:1`，四个页签的内容被静默裁掉。

## License

MIT
