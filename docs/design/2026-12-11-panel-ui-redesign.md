# 设计：面板 UI 对齐与 Diff 重做（第 3 步）

- 状态：Draft，待评审
- 相关：`src/ui/App.tsx`、`src/ui/components/*.tsx`、`src/ui/styles.css`、`src/shared/git.ts`、`src/server/tools.ts`
- 前置已完成：类名漂移修复、样式门禁、amend、时间戳、pull 冲突、按侧放弃、嵌套仓库拒绝、超时与远端解析
- 参考实现：`/tmp/dsh-git-panel`（下文简称「参考」）

---

## 0. 目标与非目标

**目标**

1. 面板按 **容器实测宽度** 分三档布局，而不是现在「固定单列 + 全屏抽屉」。
2. 变更列表在千级文件时仍然可用：虚拟滚动 + 平铺/树形两种视图。
3. Diff 从「按行首字符染色」升级为可读的 diff：行号、hunk 折叠、增删块先删后增、词级强调、就地查找。
4. 全程不破坏现有约束：MCP App 单文件打包、宿主主题变量、`realpath` 边界、argv 传参。

**明确不做**

- 输入框 Git pill（宿主无 `conversation.input.left` 挂载点）。
- 文件浏览 / 代码编辑器（宿主已有）。
- Git Flow、多仓库 `.code-workspace`。
- 语法高亮。原因见 §5：宿主不提供 highlighter，自带一个 shiki 会把 550 KB 的单文件推到数 MB，收益不值。

---

## 1. 布局系统（max-width 单列 → 三档）

### 1.1 现状与问题

`src/ui/styles.css:86-93`：

```css
.app-shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  max-width: 1080px;   /* ← 固定上限，宽的 global 视图也用不满 */
  margin: 0 auto;
  overflow: hidden;
}
```

内容区 `src/ui/styles.css:322-332` 是**一条竖向 flex 列**，所有页签的内容顺序堆叠。`ChangesTab` 因此只能「提交框在上、列表在下」，看 diff 得开 `src/ui/components/DiffDrawer.tsx` 的全屏抽屉（`App.tsx:1081-1101`）。

**关键约束：`aux_pane`（320–420px 宽、高）与 `global`（可到 1080px 宽）是两种几何。** 用视口断点（`@media (max-width: …)`）在 iframe 里量的是宿主窗口，不是面板容器，必然判错。参考的 ADR-0023 在这上面踩过一次。

### 1.2 方案：容器实测 + 三档

新增 `src/ui/layout.ts`：

```ts
export interface PanelLayout {
  /** 0 = 尚未测量（首帧）。 */
  width: number;
  height: number;
}

export type PanelMode = 'wide' | 'stacked' | 'compact';

export const COMPACT_BP = 620;   // ≤ 此宽度：单列钻取
export const WIDE_BP = 760;      // > 此宽度：三栏并排

export function usePanelLayout(el: HTMLElement | null): PanelLayout
export function panelMode(layout: PanelLayout): PanelMode
```

- `usePanelLayout` 用 `ResizeObserver` + `useLayoutEffect`（**不是** `useEffect`，否则首帧按 0 渲染再跳一次）。
- 宽度按 8px 量化，减少侧栏拖拽时的重渲染（参考 `layout.ts:83` 同样做法）。
- `width === 0` 时判 `stacked`：宁可先降级再升 `wide`，也不要宽栏闪一帧窄布局。

| 档位 | 判据 | 形态 |
|---|---|---|
| `wide` | width > 760 | 左列表 + 右 Diff 并排 |
| `stacked` | 620 < width ≤ 760，或未测量 | 上下两 band，中间可拖拽分隔 |
| `compact` | width ≤ 620 | 单列钻取：列表 ↔ Diff 切换 + 返回条 |

### 1.3 落点

| 文件 | 位置 | 改动 |
|---|---|---|
| `src/ui/styles.css` | `:86-93` `.app-shell` | 删 `max-width:1080px`（宽的 `global` 视图用不满）；`height:100vh` **保留**（见下方说明） |
| `src/ui/styles.css` | `:322-332` `.main-body` | 保留滚动容器，但**只作为 compact 的滚动口**；wide/stacked 的内容各自管理滚动 |
| `src/ui/App.tsx` | `:863` `return (` 外层 `<div className="app-shell">` | 加 `ref`（`rootRef`）与 `data-layout={mode}` |
| `src/ui/App.tsx` | `:76` `activeTab` state 之后 | 新增 `const [rootEl, setRootEl] = useState<HTMLElement \| null>(null)` 与 `const layout = usePanelLayout(rootEl)`、`const mode = panelMode(layout)` |
| `src/ui/App.tsx` | `:907-1079` `<main className="main-body">` | 按 `mode` 换成 `Workspace` 容器（新增组件，见 §2） |

`data-layout` 同时作为 CSS 选择器钩子与未来 e2e 断言点。

**关于 `height:100vh`：保留，不要改。** 面板跑在宿主 iframe 里，iframe 内的 `vh` 相对的是**该 iframe 自己的视口**，不是顶层窗口，所以 `100vh` 正好等于面板高度，本来就是对的。真正限制宽布局的是 `max-width:1080px`。

需要注意的相邻风险：MCP Apps SDK 的 `setupSizeChangedNotifications`（`autoResize` 默认开）会把 `document` 的高度上报给宿主，宿主据此调整 iframe 高度。面板根节点若同时 `height:100vh` 且内部内容会撑高，会形成「上报 → iframe 变高 → 100vh 变大 → 再上报」的收敛过程。当前 `.app-shell { overflow:hidden }` 让内容不撑高文档，是稳定的；改成三档布局后**必须保持「根节点不随内容增高」**这一点（各档内部自己滚动），否则会来回抖动。

### 1.4 分隔条

`src/ui/App.tsx` 的 `main` 内新增 `<div className="split-handle" role="separator" aria-orientation="vertical">`：

- wide：竖直分隔，宽 5px，`cursor: col-resize`。
- stacked：水平分隔，`cursor: row-resize`。
- 比例存 `localStorage`（`agy-git.split`，初值 55，夹紧 30–75）。**三个页签共用一个值**——分栏是面板级习惯，不是页面级（参考 ADR-0023 明确这条是有意为之）。
- 双击分隔条恢复默认。

> **不做**：参考里 `compact` 下把左列移进抽屉、手机底部 sheet。Antigravity 的视图不是手机形态，收益低，先只做三档本体。

---

## 2. 变更页工作区（列表 + Diff 并排）

### 2.1 现状

`src/ui/components/ChangesTab.tsx` 全文 284 行（数据推导 `:41-43`，渲染 `:49-283`），结构是**三张 `group-card` 顺序堆叠**：

- 冲突组 `:51-96`
- 已暂存组 `:98-175`
- 工作区组 `:177-281`

`App.tsx:984-999` 把它和 `CommitBox`（`:932-963`）一起塞进 `main-body` 的竖向流里。

Diff 走 `DiffDrawer` 全屏抽屉（`App.tsx:756-789` 取数据 → `:1081-1101` 渲染）。

### 2.2 目标结构

新增 `src/ui/components/Workspace.tsx`（容器组件，只管布局与选中态，不管数据获取）：

```
<Workspace mode={mode} split={split}>
  <section className="ws-list">        ← 左/上
    <CommitBox ... />                  ← 保留现有，原样搬入
    <ChangesList ... />                ← 由 ChangesTab 拆出
  </section>
  <SplitHandle />
  <section className="ws-diff">        ← 右/下
    <DiffPane ... />                   ← 新
  </section>
</Workspace>
```

- `wide`：`grid-template-columns: minmax(280px, 1fr) 5px minmax(320px, 1.2fr)`
- `stacked`：`grid-template-rows: 55% 5px 1fr`
- `compact`：同一时刻只渲染一个 pane，`data-pane="list" | "diff"`，Diff pane 顶部带返回条。

### 2.3 从 ChangesTab 拆出什么

`ChangesTab.tsx` 现在的职责过载（数据分组 + 行渲染 + 确认弹窗 + 提交按钮）。拆成三块：

| 新文件 | 内容 | 来源 |
|---|---|---|
| `ChangesList.tsx` | 三个分组 + 行渲染 + 虚拟滚动 | `ChangesTab.tsx:41-281`（数据推导 + 三张 group-card） |
| `ChangesRow.tsx` | 单行渲染（四类：冲突 / 已暂存 / 工作区 / 未跟踪） | 内联三处 `.map()`：`:60-93`、`:138-172`、`:202-278` |
| `ChangesToolbar.tsx` | 批量操作条（暂存全部 / 取消全部 / 放弃所选 / 视图切换） | 现在散在各组头里：`:104-130`、`:183-194` |

`ChangesTab.tsx` 本身退化为薄壳，或直接删除、由 `Workspace` 接管（建议后者，少一层）。注意 `:45-47` 的「没有任何变更文件」空态要搬到 `ChangesList`，`:132-135` / `:196-199` 的两个组内空态要改成组头计数为 0 表头仍在。

**分组语义要改**：现在是「已暂存 / 工作区」两组，未跟踪混在工作区组里按 `f.untracked` 换样式（`ChangesTab.tsx:207-211`）。改成三组（`staged` / `unstaged` / `untracked`），并且：

- 前两组**永远渲染表头**（哪怕是 0），未跟踪组有行才出现。这样「有没有暂存」一眼可见（参考 `changes-tree.ts:128` 的 `FRAME_GROUPS`）。
- 一个文件同时有暂存与工作区改动时**出现两次**，各占一行、各自独立操作——这是按侧选择的自然结果，也是上一轮修掉「放弃会连暂存一起丢」之后必须的 UI 表达：既然丢弃已经能按侧进行，界面就必须让用户看得见、选得中每一侧。

### 2.4 选中模型：按侧，而不是按路径

现在 `App.tsx:77` 是 `Set<string>`（路径）。改成 `Set<string>`，但**键是 `path:s` / `path:w`**：

```ts
export type ChangeKey = `${string}:s` | `${string}:w`;
export function changeKey(path: string, side: 'staged' | 'worktree'): ChangeKey
export function pathOfKey(key: ChangeKey): string
export function sideOfKey(key: ChangeKey): 'staged' | 'worktree'
```

理由：同一个路径在两组里各有一行，用路径做键会让「勾了工作区那行，暂存那行也亮」。参考 `selection-keys.ts:22-33` 就是为这个才引入 side 后缀。

影响面：
- `App.tsx:77` `selectedFiles` 类型改 `Set<ChangeKey>`。
- `App.tsx:704-707` `stagedFiles` / `:708` `selectedList` / `:710-717` `useSelectedForCommit`、`canCommit`、`commitModeLabel` 都要按 side 过滤。
- `App.tsx:722-723` `filesToCommit` 取 `:w` 侧的路径并集。
- `SessionsTab` 不受影响（它按会话分组，没有 side 概念），但 `handleToggleFile`（`App.tsx:838-845`）要同时兼容两种键，建议它只服务会话页、变更页用新的 `toggleChange`。

**这是本轮唯一会改到 `App.tsx` 状态形状的改动**，其余都在组件层。

### 2.5 虚拟滚动

新增 `src/ui/virtuallist.ts`（纯函数 + 一个 hook）：

```ts
export function buildTops(heights: readonly number[]): number[]
export function windowRange(tops, top, height, overscanPx): { first, last }
export const ROW_H = { head: 26, dir: 26, file: 28 } as const;
```

- 固定行高：组头 26 / 目录 26 / 文件 28。**CSS 必须钉同一组数字**，否则窗口数学错位。用 `src/ui/styles.css` 的 `.file-row { height: 28px }` 等规则固定，并在 `tests/style-classes.test.ts` 同目录加一条断言，把 `ROW_H` 与 CSS 的值对上（参考 `changes-row-heights.test.mjs` 的文本锁定法）。
- 一屏之外不挂载。千级文件时 DOM 从 ~8000 节点降到 ~60。
- 行高变化（换行）不在本期做；全部 `nowrap` + 省略号。

### 2.6 树形视图

新增 `src/ui/changes-tree.ts`：把「组 → 行」拍平成 `head | dir | file` 三种行。

- 目录先于文件，单子目录链折成 `src/client` 一行。
- 目录行带三态勾选（后代全选 / 部分 / 未选），操作**只作用于该目录下已存在的变更条目**——绝不把目录前缀当路径传给后端（后端 `assertPathInsideRepo` 会拒，但如果传了目录前缀做 `git add` 会静默变成递归，必须避免）。
- 折叠状态按 `group + dirPath` 记，切仓库清空。
- 视图模式（平铺 / 树形）存 `localStorage`（`agy-git.changesView`），不写后端——本插件的偏好都存在 `PluginStore`，但视图模式是纯展示，且后端没有对应字段；等 §7 的配置面一起做时才考虑上移。

### 2.7 行内操作收敛

现在每行 4–6 个按钮（`ChangesTab.tsx:151-169`、`:220-275`），窄栏必然挤爆。改成：

- 行内只留 **1 个主操作**：工作区行 = 暂存（`+`），已暂存行 = 取消暂存（`−`），未跟踪行 = 暂存（`+`）。
- 其余（打开文件 / 放弃 / 查看 diff）走**右键菜单**。右键菜单见 §7。

---

## 3. Diff 重做

### 3.1 现状

`src/ui/components/DiffDrawer.tsx:14-29` 的解析只有 4 个分支：

```ts
if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ') || ...) return 'diff-line meta';
if (line.startsWith('@@')) return 'diff-line hunk';
if (line.startsWith('+')) return 'diff-line add';
if (line.startsWith('-')) return 'diff-line del';
return 'diff-line';
```

没有行号、没有上下文折叠、没有词级差异、没有查找。`App.tsx:756-789` 每次点开都重新 `git diff`，大文件直接卡。

### 3.2 数据层：diff 解析

新增 `src/ui/diff.ts`（纯函数，可单测，无 DOM）：

```ts
export type DiffRowKind = 'context' | 'add' | 'del' | 'hunk' | 'gap' | 'meta';

export interface DiffRow {
  kind: DiffRowKind;
  oldNo: number | null;
  newNo: number | null;
  text: string;
  /** 词级强调区间（半开），仅 add/del 行可能有 */
  emphasis?: [number, number];
  /** gap 行：被折叠的上下文行数 */
  gapLines?: number;
  gapAt?: 'lead' | 'between' | 'trail';
}

export function parseUnifiedDiff(text: string): DiffRow[]
export function intraLineDiff(a: string, b: string): { aRange: [number, number]; bRange: [number, number] } | null
```

**统一视图的行序必须是「整块先删后增」**，不是逐行交错。参考 ADR-0042 的结论：行内交错在改动密集时无法阅读，先删后增能一眼看出「这块被换成了什么」。实现：扫描连续变更块，先输出该块所有 `del`（按旧行号升序），再输出所有 `add`（按新行号升序）。

**改行导致行号错位怎么办**：不做。本期只渲染 git 产出的 unified diff，行号直接来自 `@@ -a,b +c,d @@` 的累计计数，不尝试对齐「同一行在两侧的对应关系」。这是有意的简化——参考在 `split` 视图里做过配对（`diff.ts:107-174`），但那多一套行高与配对算法；本期先只做统一视图，`split` 留到二期。

`emphasis` 规则（参考 ADR-0043）：

- 只在 `del`/`add` 成对时计算（配对按块内顺序）。
- 取公共前后缀，跳过代理对（emoji）。
- 当两侧被替换的中段都超过修剪后内容的 60% 时**放弃**强调——否则整行都高亮，等于没高亮。
- 公共部分全是空白时也放弃。

### 3.3 上下文折叠

`@@` 之间的隐藏上下文分成 `gap` 行：

- 小 gap（≤ 20 行）：一个「展开 N 行」。
- 大 gap：向上 / 向下各 20 行 + 「展开全部」。
- 首部 gap 没有「向上」。
- 展开需要取更多上下文 → 复用现有 `app_file_diff` 但增加 `context` 参数（`src/server/tools.ts:296-308` 的 inputSchema 加 `context?: number`，透传到 `getFileDiff` 的 `git diff -U<n>`）。

### 3.4 查找

`Ctrl/⌘+F` 打开查找条，匹配在**已解析的完整行集**上算（不是只算已挂载行），命中数 / 上下条完整；窗口吸附到命中行而不是跨越整个区间。上限 5000 条。

### 3.5 显示

- 行号双列（旧 / 新），等宽字体，宽度按最大行号位数算。
- 增删底色覆盖**行号列**，不只覆盖代码列。
- hunk 头 `@@ -a,b +c,d @@` 用 info 色底。
- 二进制 / 超大文件：显示占位说明，不尝试渲染。

### 3.6 性能

- Diff 行同样虚拟滚动，复用 §2.5 的 `windowRange`。
- `parseUnifiedDiff` 结果按 `(路径, staged)` 缓存，切换回来不重算。
- 请求按「分代 token」丢弃过期响应：现在 `App.tsx:756-789`（`handleViewFileDiff`）与 `:791-816`（`handleInspectCommit`）都是「响应回来直接 `setDiffDrawer`」，快速连点两个文件时后到的旧响应会覆盖新的。这是**现存 bug**（已核对 `:773-779` 与 `:782-788` 两个分支都无条件写 state），一并修：每次请求带 `seq`，回来的 `seq` 不对就丢弃。

---

## 4. 提交框

`src/ui/components/CommitBox.tsx` 基本够用，两处调整：

1. **`amended` 状态与按钮文案联动**（`:52-61` 的 `primaryButtonText`）。amend 模式下主按钮应显示「Amend 并提交」，而不是「提交所选」。
2. **规则预览折叠**（`:101-107`）：`rule-preview` 现在内联展开，长 AGENTS.md 会把提交框顶下去。改成点 `rule-pill` 弹浮层（`position:absolute`，最大高 40vh，可滚动）。

---

## 5. 不做语法高亮的理由

宿主（Antigravity）通过 `applyHostStyleVariables` 注入的只有 CSS 变量（`App.tsx:197-198`、`:209-210` 两处调用）。实际清单为 60 个：`--color-background-*` / `--color-text-*` / `--color-border-*` / `--color-ring-*` 四族、`--font-sans` / `--font-mono`、`--font-weight-*`、`--font-text-*` / `--font-heading-*` 的字号与行高。

关键在于：**这些变量里没有「语法类型 → 颜色」的映射**（没有 `--syntax-keyword` 之类）。也就是说宿主明确表态了颜色的语义（背景/文字/边框/环），但没有给 token 级配色。参考用的是 DSH 的 `useCodeHighlighter`（导入 `DiffView.tsx:11`，调用 `:102`），这是 DSH 专属 API，Antigravity 没有对应服务。

**顺带一个本期就能用的收获**：`--font-text-*` / `--font-heading-*` 这套字号阶梯现在完全没用上（`styles.css:81` 写死 `font-size: 13px`）。§3.5 的 diff 行号列、hunk 头可以改用这套变量，跟随宿主字号设置——比写死像素更符合「自适应宿主亮/暗主题」的既有目标。

三条可选路径及否决理由：

| 路径 | 代价 | 结论 |
|---|---|---|
| 自带 shiki（全量语法 + wasm） | bundle 从 550KB 涨到 3–5MB，首次打开面板明显变慢 | 否决 |
| 自带轻量高亮（如 `highlight.js` 核心 + 5 种语言） | +150KB，只能覆盖常见语言 | 二期可选 |
| 不高亮，只做增删/词级/行号 | 0 | **本期采用** |

先做 §3 的结构性改进，高亮作为独立可选项，等确认真实使用频率再决定。

---

## 6. 状态提示归一

现在有两套提示：`toast`（`App.tsx:1103-1112`）和上一轮新增的 `notice`（`App.tsx:916-930`）。规则：

- **notice**：仓库自身的持续状态（冲突、游离 HEAD、列表被截断）。就地显示，用户可手动关闭，**不自动消失**。
- **toast**：一次性操作结果（提交成功、放弃成功、失败原因）。4.2 秒自动消失（`App.tsx:93-97`）。
- 新增长耗时操作的进度（推送、拉取）用 notice 的 `role="status"`，结束转 toast。

---

## 7. 右键菜单（依赖 §2.7）

宿主是 MCP App，没有平台的 context menu 服务，只能用 `onContextMenu` + 自绘浮层。

- 新增 `src/ui/components/ContextMenu.tsx`：定位（`clientX/Y`，贴边翻转）、`role="menu"`、Esc 关闭、点击外部关闭、焦点归还。
- 菜单项：查看差异 / 打开文件 / 暂存（或取消暂存）/ 复制路径 / 放弃（危险色 + 二次确认）。
- **破坏性操作永远打开与行内按钮相同的确认流程**，菜单项本身不直接写（参考 ADR-0028）。

---

## 8. 后端配套改动

| 文件 | 位置 | 改动 |
|---|---|---|
| `src/server/tools.ts` | `:296-308` `app_file_diff` inputSchema | 加 `context?: number`（0–2000），description 说明「控制 diff 上下文行数，用于展开折叠区」 |
| `src/server/tools.ts` | `:1182-1191` `app_file_diff` handler | 透传 `context` 到 `getFileDiff` |
| `src/shared/git.ts` | `:403-439` `getFileDiff` | signature 加 `context?: number`；`git diff` 加 `-U${context}`；`truncateDiff` 的截断提示保持 |
| `src/shared/git.ts` | `:362-370` `truncateDiff` | 截断标记改为结构化：新增 `getFileDiffResult` 返回 `{ text, truncated }`，避免前端靠字符串匹配 `... [Diff 已截断` |
| ~~`src/shared/types.ts`~~ | — | ~~`additions` / `deletions`~~ — **本轮不做**（评审决定） |

**`numstat` 的取舍（本轮不做，留档备查）**：加 `--numstat` 会让每次刷新多一个 git 进程，且必须**批量取一次**（一条 `git diff --numstat` 覆盖全部路径），绝不能每文件一次。参考在 `core.ts:498` 设了 `STATS_FANOUT_LIMIT = 200` 就是这个原因。未来要做时按这条约束实现。

---

## 9. 测试计划

| 层 | 文件 | 覆盖 |
|---|---|---|
| 纯函数 | `tests/diff.test.ts`（新） | 解析（新增/删除/重命名/二进制/无尾换行）、先删后增行序、词级强调的 60% 阈值与代理对、gap 划分、**行号累计**（`@@` 缺失/异常时的降级） |
| 纯函数 | `tests/panel-layout.test.ts`（新） | `panelMode` 全档位 × 断点边界（619/620/621/759/760/761）、未测量宽度的降级 |
| 纯函数 | `tests/changes-tree.test.ts`（新） | 平铺/树形行序、目录链折叠、目录级操作只产出已有条目路径 |
| 纯函数 | `tests/virtuallist.test.ts`（新） | `buildTops`、`windowRange` 边界、空列表 |
| 契约 | `tests/style-classes.test.ts`（扩） | `ROW_H` 与 `.file-row` 等 CSS 高度值一致 |
| 集成 | `tests/git-safety.test.ts`（扩） | `getFileDiff` 的 `context` 参数、`numstat` 统计 |
| 组件 | 无 | 见下 |

**关于组件测试**：当前没有 DOM 测试环境（无 jsdom / happy-dom / testing-library）。引入它们会把 `npm test` 的启动时间拉长，且这些组件的价值主要在视觉。**建议不引入组件测试**，改为在 `npm run install:local` 后人工验收（面板在宿主里跑）。如果之后要自动化，优先装 `happy-dom` + `@testing-library/react`，只测「按侧选择的键不串」「amend 按钮禁用条件」这类逻辑断言。

**已验证**：`src/ui/**` 下的纯 TS 模块（如 `src/ui/time.ts`）可以被 Vitest 直接 import，无需 DOM 环境——所以 §3.2 的 `diff.ts`、§1.2 的 `layout.ts`（`panelMode` 部分）、§2.5 的 `virtuallist.ts`、§2.6 的 `changes-tree.ts` 都能按本节的表直接测。这是把逻辑与渲染分开的另一个理由：**纯函数先落地，React 组件只做胶水**。

---

## 10. 落地顺序与风险

分四个可独立验收的批次，每批结束都要 `typecheck + test + check:styles + build` 全绿：

| 批次 | 内容 | 风险 |
|---|---|---|
| **3a** | §1 布局三档 + §2.2 容器骨架（Diff 仍走旧 Drawer） | 低。纯布局，旧行为不变，可先只观测 `data-layout` |
| **3b** | §2.3 拆组件 + §2.4 按侧选中 | **中**。改 `selectedFiles` 键形状，牵连 `executeCommit` / `canCommit` / DRAFT 持久化。要逐条核对 |
| **3c** | §3 Diff 解析 + 渲染 + 折叠 + 查找 | 中。纯前端，可用 fixture diff 单测 |
| **3d** | §2.5 虚拟滚动 + §2.6 树形 + §2.7 右键菜单 | 中。虚拟滚动要求行高与 CSS 严格一致 |

**已知会踩的坑**（提前写进来，避免实现时重复踩）：

1. `ResizeObserver` 首帧回调是异步的，`useEffect` 里测会先渲染 0 宽度、再触发一次大重排。必须 `useLayoutEffect` + 初值 `{width:0,height:0}` 且 `0` 判 `stacked`。
2. `ResizeObserver` 观察的必须是 `.app-shell` 而不是 `document.body`：body 高度被 `100vh` 锁死（见 §1.3），观察它永远得到同一个值。
3. 保持「根节点不随内容增高」：各档内部自己滚动。否则会与 SDK 的尺寸上报形成反复调整（见 §1.3）。
4. 动态行数会让 `windowRange` 的 `top` 偏移算错；行高必须来自同一份常量，且和 CSS 钉死。
5. `compact` 下两个 pane 复用同一个 `DiffPane` 实例（只换容器），**不要**在切换时卸载重建——会把滚动位置、查找状态全部丢掉。参考 ADR-0016 那条「换位置展示同一内容时先问能不能只换样式」就是这个意思。也不要为了「换位置」把它搬进 portal：搬动 DOM 同样会重建滚动状态。
6. `git diff --numstat` 对二进制文件输出 `-\t-\t<path>`，解析要跳过。
7. 按侧选中的键在 `app_save_draft` 里也要跟着变（`App.tsx:322-336` 现在传 `Array.from(selectedFiles)`），否则草稿里存的是 `path:w` 这种带后缀的串，回填时会错。

---

## 11. 已确定的取舍（2026-12-11 评审）

1. **`compact` 档：不做。** `<620` 沿用现有单列 + 全屏抽屉，本轮不改。类型里保留第三档（命名为 `narrow`，如实表示「未升级的旧布局」），后续要升级成钻取式 UI 时不需要改调用方。
2. **`numstat`：不做。** 变更页不加 `+N −M`（§8 的该行整条移出本轮）。
3. **语法高亮：不做。** 只做 §3 的结构性改进（§5 的三条路径全部移到二期）。

因此本轮实际交付的是 **wide / stacked 两档 + 列表与 Diff 并排 + 重做的 diff 解析**，`narrow` 保持现状。

### 第一轮（已交付）

- `src/ui/layout.ts`：`usePanelLayout`（ResizeObserver + `useLayoutEffect`）+ 纯函数 `modeOf`；未测量回退 `narrow`（单调性由单测钉住）。
- `src/ui/split.ts` + `components/SplitHandle.tsx`：比例夹紧 30–75、`localStorage` 持久化、指针拖拽 / 方向键 / 双击复位。
- `components/Workspace.tsx` + `DiffPane.tsx` + `DiffBody.tsx`：两栏骨架；`DiffBody` 由抽屉与内联面板共用。
- 页签收敛为 **Git 总览 / 变更记录** 两个；历史与分支并入总览，会话分组并入变更页。
- 变更页新增状态统计条（文件数 / 已暂存 / 已修改 / 未跟踪 / 冲突），提交框移到列表下方并 `sticky` 固定。

### 实测中发现并修掉的两个拖拽缺陷

1. **比例失真**：列表用 `flex-grow: 1`、差异区用 `flex: 1 1 0`，两者一起分配剩余空间，`flex-basis: 55%` 实际渲染成 **77%**，拖拽只会偏移约 1/4，手感像「拖不动」。改为列表 `flex: none` + `width: var(--split-pct)`，由差异区独占剩余空间。
2. **全屏有死区**：`.app-shell` 的 `max-width: 1080px` 把面板钉在中间，宽屏两侧留白。已移除。

浏览器实测（`file://` + 最小 MCP-Apps 宿主 stub）：1470px → `wide` 且横向拖拽 55%→30% 精确落位；700px → `stacked` 且竖直拖拽 40%→50.4% 跟随指针；500px → `narrow` 且无分栏、走抽屉。点击文件行后右侧 diff 自动加载（7 行，1 增 1 删），页签切换正常。

### 第三轮：修用户报的两个 bug（已交付）

用户截图报了两个问题，都是真的，而且第一个是我上一轮**误判为已验证**的。

**Bug 1：拖拽仍然改不了尺寸。** 根因是依赖循环：`SplitHandle` 的 `onPointerMove` 依赖整个 `split` 控制器对象，而该对象每次渲染都新建（`useSplit` 返回字面量），同时 `useEffect(() => endDrag, [endDrag])` 在依赖变化时执行 cleanup —— 于是**第一次 pointermove 就把监听器拆掉了**，视觉上表现为完全拖不动。修法：

- `useSplit` 返回值 `useMemo` 化；
- 更关键是 `SplitHandle` 只取稳定的 `split.setSplit` 到局部变量，依赖数组改成 `[direction, applySplit]`，不再依赖 ratio 本身（ratio 是这些回调自己的输出，依赖它构成反馈环）；
- `endDrag` 改为通过 `detachRef` 清理，消除自引用导致的不可 memo 化；
- 拖拽光标改为 `body.splitting, body.splitting * { cursor: ... !important }`，并按轴向用 `data-split-axis` 区分。

**上一轮为什么没发现**：我用 `page.mouse.move(..., {steps: 12})` 后只读了终点值，读到 `stored: 30` 就判定通过——但那是最后一次事件侥幸写入的结果，中间早已断开。这轮改为逐条派发 `pointermove` 并**在每一步采样**，才看到真实轨迹。修复后实测：52 → 48.9 → 45.7 → 42.6 → 39.4 → 36.3 → 33.1 → 30，每一步都推进。

**Bug 2：变更页文件重复 + 分组标题重叠。** `SessionsTab`（按会话分组）和 `ChangesTab`（按状态分组）描述的是**同一批文件**，上一轮把会话页并入变更页时把两者都渲染了，于是每个路径出现两次，统计条被夹在中间，看起来像标题被遮挡。修法：一个 `hasSessionAttribution` 分支，有真实会话归属时显示会话分组，否则显示状态分组，**永不同时挂载**。

另外顺手修了 `header-row` 的横向溢出（`min-width: 0` + `overflow: hidden`）。

两个 bug 都补了回归测试：`tests/split-wiring.test.ts`（依赖契约 + 光标规则，已用变异测试确认能抓到回退）与 `tests/changes-single-list.test.ts`（单一列表结构）。

### 第二轮：视觉与结构对齐参考图（已交付）

- **页签**：四个收敛为两个（Git 总览 / 变更记录），改成胶囊 + 选中浮起，与宿主 segmented 控件一致；历史与分支并入总览，会话分组并入变更页。
- **变更页**：新增状态统计条（文件数 / 已暂存 / 已修改 / 未跟踪 / 冲突），提交框移到列表下方。**不做**行数统计 `+N −M`（需 `numstat`，评审已否）。
- **消除重复**：第一版在两档布局里各内联了一份页签内容（约 160 行 × 2，且已开始漂移）。改为单一 `tabBody` + `Workspace` 只负责包装，`App.tsx` 1369 → 1215 行。同时把 5 个内联的巨大回调（分支 / stash / trailer）提成具名 handler。
- **去掉自相矛盾的空态**：`SessionsTab` 在「有文件但无会话归属」时原本渲染整块「工作区很干净」，与下方列表冲突；改为一行说明。

---

## 附：本文件引用的行号核对方式

所有行号取自本文写作时的 `main` HEAD 状态（`4465d85` + 上一轮未提交改动）。实现时如果行号漂移，以**函数名 / CSS 选择器**为准，行号只作定位提示。

---

## 第四轮：Git 总览对齐三栏 IDE 形态（已交付）

用户给出两张截图：图 1 是当前实现（总览只有「最近提交」一列 + 分支/Stash 卡片堆叠），图 2 是参考面板（左 分支/标签、中 提交历史图 + 搜索 + 作者/时间筛选、右 选中提交的文件树与信息）。本轮把总览重做成图 2 的形态。

### 4.1 后端（先落地数据，再做界面）

| 文件 | 改动 |
|---|---|
| `src/shared/types.ts` | `CommitLogEntry` 增 `parents: string[]` / `refs: CommitRef[]`；新增 `CommitRef`（`head`/`branch`/`remote`/`tag` + `current`）、`RepoTag`、`CommitFileEntry`、`CommitSummary`；`PanelData` 增 `tags` |
| `src/shared/git.ts` | `getLog` 的 `--format` 加 `%P`、`%D`，并新增 `ref` 参数（`app_commit_log` 用）；新增 `listTags`、`getCommitSummary`、`getCommitFileDiff`、`parseNumstatZ`、`parseNameStatusZ`、`parseCommitRefs` |
| `src/server/tools.ts` | 新增 `app_commit_log`（按引用拉历史）、`app_commit_summary`（一次调用返回整份文件列表 + 增删统计）、`app_commit_file_diff`（提交里单个文件的 patch）；`buildPanelData` 带上 `tags` |

三个 Git 行为上的坑，都是实测出来的，不是猜的：

1. **`git show --numstat` 对合并提交什么都不输出**，因为合并默认不比任何一侧。`-m` 会让它比**每一个**父提交（文件出现两次），`-m --first-parent` 在部分情况下又把 `--numstat` 与 `--name-status` 一起吞掉。最终改成显式 `git diff <base> <hash>`：`base` 取第一父提交，取不到（root commit）就用空树 `4b825dc…`。这样根提交、合并提交、普通提交走同一条命令、同一套解析。
2. **`--numstat` 和 `--name-status` 同时传时后者会被静默丢弃**，所以状态必须第二次调用单独取，不能指望一次输出两段。改名条目在 `-z` 下表现为 `add\tdel\t\0old\0new\0`——路径字段是**空**的，解析器必须按 token 边界读，不能按行读。
3. **附注标签的 `%(objectname)` 是标签对象本身**，不是它指向的提交。要用 `%(*objectname)` 取出被指向的提交，两条都拿、取有值的那个。

### 4.2 纯函数层（可单测，不碰 DOM）

| 文件 | 内容 | 测试 |
|---|---|---|
| `src/ui/graph.ts` | `layoutGraph`（轨道分配 + 每条边 `into`/`out`/`pass`）、`graphWidth`、`laneX` | `tests/graph.test.ts` |
| `src/ui/commit-tree.ts` | `buildCommitTree`（目录折叠、删除优先排序、>200 文件降级平铺）、`allTreeDirs`、`formatLineCounts`、`commitStatusClass` | `tests/commit-tree.test.ts` |
| `src/ui/history.ts` | `filterHistory` / `matchesHistoryFilter`（消息 / 作者 / 哈希前缀 / 时间窗）、`listAuthors`、`buildRefGroups`、`refKeyOf` | `tests/history.test.ts` |

图布局用「平行」风格而不是 `git log --graph` 的紧凑风格：合并的第一父提交保留自己的轨道，两条分支到共同祖先才汇合。这与右栏「本提交 vs 它的第一父提交」的表达一致；紧凑风格会把合并画成一条直线，暗示一段并不存在的线性历史。

### 4.3 组件

| 文件 | 作用 |
|---|---|
| `components/OverviewTab.tsx` | 三栏容器；按 `mode` 折叠（见 4.4） |
| `components/RefColumn.tsx` | 左栏：本地 / 远程 / 标签，点击**筛选历史**而不是检出分支 |
| `components/HistoryList.tsx` | 中栏：搜索 + 作者 + 时间筛选，虚拟滚动（`COMMIT_ROW_H = 30` 与 CSS 钉死） |
| `components/CommitGraph.tsx` | 每行一条独立 `<svg>`，随行挂载/卸载，不需要跟滚动同步的覆盖层 |
| `components/CommitDetail.tsx` | 右栏：文件树（+N −M）、提交信息；上下各半、各自滚动 |
| `components/StashDialog.tsx` | Stash 改为浮层；删除 `BranchesTab.tsx` / `HistoryTab.tsx` |

**点击分支行 = 筛选历史，不是切换分支。** 总览在这里的职责是「读历史」，一次悄悄改动工作区的点击等于把写操作伪装成导航。检出留在行内的「切换」按钮上，破坏性边界不变。

### 4.4 三档布局

| 档位 | 形态 |
|---|---|
| `wide` | 三栏并排：引用（196px 起）/ 历史（占剩余）/ 提交详情 |
| `stacked` | 两段：引用 + 历史在上（55%），提交详情整宽在下（45%）。700px 下三栏各约 230px，副标题全被截断 |
| `narrow` | 单列钻取：列表 → 点提交 → 详情 + 「返回列表」 |

总览**不套 `Workspace`**：它自带三栏，套进去会变成第四栏并多一层滚动容器。

### 4.5 实测中发现并修掉的问题

1. **总览里点提交文件没有任何反应。** `wide`/`stacked` 的文件 diff 走的是 `Workspace` 的 diff 面板，而总览不经过 `Workspace`，于是 diff 状态写进去却没人渲染。修法：给 `DiffDrawerState` 加 `overlay`，提交文件 diff 强制走浮层；同时让「切到暂存区/工作区 Diff」按钮对提交 diff 隐藏（提交里的文件没有两侧之分）。
2. **左栏同一个分支出现两次。** 之前有个合成的 HEAD 行 + 分支列表各一行。删掉合成行：HEAD 就是当前分支，`selectedRef === null` 时把当前分支行判为选中即可。
3. **提交文件 diff 复用了提交摘要的分代 token**，于是打开文件会「取消」它所属提交的摘要请求。拆成独立的 `commitDiffSeqRef`。
4. **变更页的「选中文件自动打开 diff」effect 在总览里也会触发**，因为总览根本没有 diff 面板可填。加 `activeTab !== 'changes'` 守卫。
5. **轨道数被夹到调色板大小（6）**，超过 6 条轨道时两条分支会画在同一列上。改为只让**颜色**取模，栏宽如实增长。

### 4.6 门禁的另一处扩宽

`scripts/check-style-classes.mjs` 原来只在**同一个 `.tsx` 文件**里找 `className={helper(...)}` 的返回值。本轮把类名助手拆到了 `src/ui/commit-tree.ts`（纯 `.ts`，不渲染），门禁就报告 `.commit-status--added` 等「无人使用」并要求删除它们。修法是让门禁把 `src/ui/**/*.ts` 也作为助手来源读入——不是把类名复制两份。`tests/overview-wiring.test.ts` 新增 8 条接线断言，并已用变异测试确认它们真的会失败（改坏 `activeTab` 守卫与 `overlay` 条件后两条断言如期变红）。

### 4.7 验收

- `typecheck` / `vitest`（15 文件 101 用例）/ `check:styles` / `build` 全绿。
- 真实 MCP Server 端到端：`app_refresh_state` 返回 39 个文件 / 3 个分支 / 3 条历史，`app_commit_summary` 对 HEAD 报 **18 个文件 +1176 −152**——与图 2 里 `32f4dcd` 的 `+1176 −152` 一致；非法 hash `HEAD; rm -rf /` 被拒。
- 浏览器实测（`file://` → 本地 stub 宿主，1470 / 700 / 560 三档）：三栏、两段、钻取三种形态均正确渲染；搜索「提交详情」把 8 条历史筛到 1 条；点击提交文件弹出 diff 浮层；Stash 浮层可开可关。

### 4.8 本轮不做

- **右侧写操作**（还原此提交 / 重置到此 / 创建标签）：需要 `git revert` / `reset` / `tag` 三个写路径与二次确认，已与用户确认留到下一轮。当前右栏只读。
- **作者/时间筛选的服务端分页**：筛选只作用于已加载的那一页（默认 60 条，上限 400），搜索框的提示语如实写「搜索提交」而不是「搜索全部历史」。
- **提交图的分支着色按分支归属**：轨道颜色按轨道分配，不按分支名。同一分支在不同提交窗口会换色，这是轨道复用调色板的自然结果。

---

## 第五轮：总览右栏的三个写操作（已交付）

第四轮把右栏做成只读的提交详情，写操作按用户的选择留到这一轮。现在补上：**↩ 还原此提交 / ▶ 重置到此 / 🏷 创建标签**。

### 5.1 三条命令的安全契约

三个操作都**必须显式 `confirm: true`**：模型自己调用（不经过 UI 的确认框）会被服务端直接拒绝并返回 `isError`。`hard` 重置额外要求 `confirmHard: true`，含义是「用户已经看到将被丢弃的文件列表」。

**为什么不用裸 `git revert`。** 实测两个行为：

1. 只要索引里有一个**无关的已暂存文件**，裸 `git revert` 直接失败（`error: your local changes would be overwritten by revert`）；
2. 即使它不失败，它会把那个无关文件一起写进 revert 提交。

所以改成 `git revert --no-commit <hash>` + `git commit --only -- <paths>`。这里有个关键点：**`paths` 必须从目标提交本身取，不能从 revert 之后的 `git diff --cached` 取**。后者会把用户在按按钮之前就暂存好的文件一并列出来，`commit --only` 就会把它们吞进 revert 提交。这个 bug 在第一版里真实存在，冒烟测试抓到了（`tests/git-history-actions.test.ts` 的 "never folds an unrelated staged file into the revert commit"）。

取路径时加 `--no-renames`，让改名同时列出两侧路径——只给新路径的话，`commit --only` 会漏掉旧路径的删除，改名就退化成「新增一个文件」。

**冲突一律中止，不留给用户半截状态。** `git revert --no-commit` 冲突时 `REVERT_HEAD` 与 `UU` 都在，面板没有冲突解决界面，唯一出路是终端。所以捕获到冲突就立刻 `revert --abort`，并把冲突文件列进错误信息。注意**冲突文件必须在 abort 之前读**：`--abort` 会恢复工作树，`UU` 条目随之消失，abort 之后再读就什么都读不到了——这是实现时踩到的第二个坑。

**合并提交直接拒绝。** 还原合并提交需要 `-m` 指定主线，替用户猜一个等于替他做了决定。所以界面在这个按钮上直接 disabled（`isMerge` 由 `parents.length > 1` 判定），后端也再拒一次并给出终端命令。

**换行/重复还原。** 如果目标提交的改动已经被还原过，revert 后 `diff --cached -- <paths>` 为空，此时中止并报「已经被还原过了」，而不是提交一个空提交。

**重置的三种模式**，语义与 git 一致，界面上逐条写清后果：`soft` 改动留在暂存区、`mixed` 留在工作区、`hard` 丢弃已跟踪文件的未提交改动。`hard` 会**先调 `app_preview_reset` 列出将被丢弃的文件**再允许确认；**preview 失败时按钮保持禁用**——「说不清会删什么」不等于「可以删」。未跟踪文件任何模式都不删除，这一点在确认框里明说，避免用户误以为 `--hard` 清空一切。

**标签**：填说明建附注标签，不填建轻量标签（这是 git 自己的区分，强行统一会丢掉用户刚输入的信息）。同名标签**拒绝而不是移动**——已发布的标记不应该被悄悄改指。`check-ref-format` 之后还要单独拒 `-` 开头：grep 的 argv 数组能防注入，但 `-bad` 会被 git 自己的参数解析当成 flag。

### 5.2 落地清单

| 文件 | 改动 |
|---|---|
| `src/shared/types.ts` | 新增 `ResetMode`（UI 与 `git.ts` 共用一份） |
| `src/shared/git.ts` | `revertCommit` / `resetToCommit` / `createTag` / `previewResetLoss`、`pathsChangedByCommit`、`assertNoOperationInProgress`（`MERGE_HEAD` / `REVERT_HEAD` / `CHERRY_PICK_HEAD` 任一存在即拒绝并指出中止命令） |
| `src/server/tools.ts` | `app_revert_commit` / `app_reset_commit` / `app_preview_reset` / `app_create_tag`，每个写操作成功后返回 `panelData` |
| `src/ui/components/HistoryActions.tsx` | `RevertDialog` / `ResetDialog`（三模式选择 + 丢失清单）/ `TagDialog` |
| `src/ui/components/CommitDetail.tsx` | 标题下的操作条；合并提交的「还原」禁用并说明原因 |
| `src/ui/App.tsx` | 对话框状态 + 三个 handler，统一 `finishHistoryAction`：写完后**同时** `refreshState` 与 `loadHistory`（revert 移动 HEAD、reset 改变分支与整个文件列表，少刷一个会让用户看到自己的写入被撤销） |

### 5.3 实测

- **服务端端到端**（真实 MCP Server + 克隆仓库）：未确认的 revert / reset 被拒且 HEAD 不变；`mode=hard` 缺 `confirmHard` 被拒；确认后 revert 生成 `Revert "…"` 提交，**无关的已暂存文件仍在索引里**，revert 提交只含目标文件；`--hard` 重置后未跟踪文件仍在；重复建同名标签被拒；合并提交被拒。
- **冲突路径**：对真实历史里一个会撞车的提交执行 revert，返回「发生冲突（src/ui/App.tsx、…），已自动取消」，事后 `git status` 干净、`REVERT_HEAD` 与 `MERGE_MSG` 都不存在、HEAD 未变。
- **浏览器**（1400px，宽档）：操作条正常；合并提交的「还原」置灰；三个确认框均按预期渲染，Hard 模式列出 3 个将丢弃文件并单独说明 1 个未跟踪文件不会删除，主按钮变危险色；点「确认还原」后发出的调用是 `app_revert_commit {confirm: true}`，随后 `app_refresh_state` + `app_commit_log` 刷新，对话框关闭并给出 toast。
- **门禁**：`typecheck` / `vitest`（17 文件 130 用例）/ `check:styles` / `build` 全绿。新增 `tests/git-history-actions.test.ts`（20 例，含真实 git 的合并、改名、冲突、重复还原、操作中状态）与 `tests/history-actions-wiring.test.ts`（9 条接线断言），并用变异测试确认关键守卫真的会失败（禁用 `assertNoOperationInProgress`、去掉 `confirm` 检查、把「未知即禁用」改回「仅加载中禁用」，三处均如期变红）。

### 5.4 本轮不做

- **交互式 rebase / squash / 拣选提交**：属于改写历史的另一族操作，且面板没有冲突解决界面兜底。
- **删除 / 移动分支、删除标签**：与这轮「针对一个提交的动作」不是同一组，留到以后连同分支右键菜单一起做。
- **`reset --hard` 的 reflog 一键救援**：目前只在确认框里说明「已跟踪文件的未提交改动会丢失」，不提供撤销入口。真要做需要读 `git reflog` 并区分「能救回来的」与「真的没了」的，值得单独一轮。

---

## 第六轮：文案与图标统一（已交付）

用户反馈两点：界面按钮中英混用，以及小图标「太 AI 了」。两件事根因相同——前几轮为了快速标记状态，随手加了 emoji（🤖 ⚡ 📜 🏷 ↩ ▶ 🧳 ✨）和英文标签（Fetch / Pull / Push / Pop / Drop / Amend），没有统一约定。

### 6.1 图标：一套 16px 线框 SVG

新增 `src/ui/components/Icon.tsx`：一个 `<Icon name="…" />` 组件，路径数据集中在一张表里，共享 `viewBox` / `stroke` / 线宽 / 圆头，颜色 `currentColor`。

为什么不用 emoji，也不引图标库：

- **emoji 由系统渲染**：自带配色、带自己的字重和尺寸，无法吃 `currentColor`，于是主色按钮上（白字）和普通按钮上（深字）会各需要一个变体；而且它是**可见文本的一部分**，会进入无障碍名称——读屏会念出「机器人脸 AI 生成」。
- **图标库不可行**：面板是单文件 HTML，宿主不注入任何图标集。自带一套等于给 600KB 的包再加几十 KB，只为一个工具栏。

线稿风格向宿主自身的控件看齐：1.5px 描边、圆角端点、无填充。尺寸分三档由 CSS 给（`.icon` / `.icon--button` 按钮内 14px / `.icon--inline` 行内 13px），所以同一个图标在按钮、胶囊、标题里都对齐。

顺手把 `▸ ▾ ✕ ＋ −` 这些「拿字符当图标」的地方也换掉了。折叠三角尤其值得一提：它原本是文本字符，会跟着字体走，在等宽和不等宽字体下位置不一致。

### 6.2 文案：统一中文

| 原 | 现 |
|---|---|
| Fetch / Pull / Push | 获取 / 拉取 / 推送 |
| Push -u | 推送并关联 |
| Pop / Drop | 弹出 / 删除 |
| Amend 上次提交 | 修正上次提交 |
| Soft / Mixed / Hard | 软重置 / 混合重置 / 硬重置 |
| Stash | 暂存栈 |
| 已暂存的更改 (Staged) | 已暂存的更改 |
| 工作区更改 (Changes & Untracked) | 工作区更改 |
| Commit message / Session Trailer | 提交信息 / 会话溯源标记 |

判断标准：**按钮文案是界面语言，统一中文；命令名与概念名在提示里保留原文**（`git commit --amend`、Conventional Commits、AGENTS.md 这类照写）。所以「修正上次提交」是按钮文字，它的 `title` 里仍然写 `git commit --amend`——用户要搜索或复现这个命令时得能搜到原文。

`⌘` 保留：它是键盘修饰符，不是图标，而且换成文字会破坏 Mac/Win 的对称（一个符号对 Ctrl 三个字母）。

### 6.3 门禁：`tests/ui-vocabulary.test.ts`

四条断言，都是**只看会渲染到屏幕的文字**，不看注释：

1. **没有 emoji 当图标**：按统一码区段匹配 `<Icon>` 之外的渲染文本；白名单只放真正不是图标的字符（`↑↓` 是领先/落后计数、`⌘` 是修饰键、`—…·` 是标点）。刻意不做「所有 pictographic 都禁」——提交信息里带 emoji、gitmoji 规范来自仓库，那些是内容不是界面。
2. **按钮文案是中文**：取 `<button>` 的开标签（按花括号配平找 `>`，因为 `onClick={() => …}` 里就有 `>`）到 `</button>` 之间的文字，等于英文单词才判错。
3. **不手写 `<svg>`**：除 `Icon.tsx` 与图形专用的 `CommitGraph.tsx`，任何组件里出现 `<svg>` 都是图标集外的漂移。
4. **图标名都有路径**：组件里用到的 `name="…"` 必须在上表里。

第 2、3 条第一版都写错了，是变异测试暴露的：英文规则用 `[^>]*>` 匹配开标签，遇到 `onClick={() => …}` 就停住，随后把 `onPop(stash.ref)}` 当成了按钮文字，于是**永远匹配不到、也永远不报错**。改成按花括号配平后，把「弹出」改回 `Pop` 能精确报出文件名和标签。第 1 条也修过两次：先按 `>text<` 扫描会跨过 JSX 结构匹配到大段代码，后来加上「必须含字母/数字且不含花括号」，并把字符串字面量限制在单行内。

### 6.4 验收

- `typecheck` / `vitest`（19 文件 140 用例）/ `check:styles` / `build` 全绿。
- 浏览器实测（1400px 宽档 + 变更页 + 重置确认框）：头部「获取/拉取/推送/刷新」、左栏分支/远程/标签/暂存栈、右栏三个动作、提交框全部为中文；图标为线条 SVG，主色按钮上为白色、普通按钮上为深色、分支/标签/远程各自着色，折叠三角在左栏与右栏一致。
- 三组变异验证门禁有效性：插回 `🔄 Fetch`（第 1 条失败）、把标签按钮换回 `🏷 创建标签`（第 1 条失败，并点名文件）、把「弹出」改回 `Pop`（第 2 条失败，并点名文件）。

---

## 第七轮：变更记录页对齐参考实现 + 远端操作放大（已交付）

用户给了参考面板截图（同一宿主里的另一个 Git 面板），提了两件事：**变更记录页的 UI 照截图优化**，以及**「获取 / 拉取 / 推送」太小、根本看不到**。

### 7.1 变更页：从「四张卡片堆叠」到「一条列表」

改之前的结构是 `ChangesTab`（状态分组的 `group-card`）和 `SessionsTab`（会话分组）二选一，每组一张带边框的卡片，四组就是四张卡，每张卡一个小表头；提交框跟在列表后面，在面板里被挤到看不见的地方。参考实现的形态完全不同：**一条连续的列表**，分组只是列表里的浅色小节标题，行内是复选框 + 状态字母 + 文件名的密排。

落地：

| 文件 | 改动 |
|---|---|
| `src/ui/changes-tree.ts`（新） | 纯函数行模型：状态分组 / 会话分组统一成 `ChangeGroupInput`，再拍平成 `head / dir / file` 三种行；含单子目录折叠、目录选择只产出已有条目路径 |
| `src/ui/components/ChangeList.tsx`（新） | 渲染行：分组头（折叠 + 全选 + 计数 + 会话操作）、目录行（折叠 + 全选 + 暂存目录）、文件行（复选框 + 状态字母 + 路径 + 悬停操作） |
| `src/ui/components/ChangeStatsBar.tsx`（新） | 顶部统计条：文件数 / `+N −M` / 已修改 / 已暂存 / 未跟踪 / 冲突，右侧「最近变更 · 上次提交」 |
| `src/ui/components/ChangeToolbar.tsx`（新） | 8 个图标按钮（暂存所选 / 暂存全部 / 取消暂存 / 放弃所选 / 放弃全部 / 刷新 / 视图切换） |
| `src/ui/components/ChangesPage.tsx`（新） | 页面骨架：统计条 → 列表（唯一滚动区）→ 提交框（固定页脚） |
| `src/ui/components/ChangesTab.tsx`、`SessionsTab.tsx` | 删除 |
| `src/ui/components/DiscardDialog.tsx`（新） | 批量放弃的确认框，列出将被丢弃的文件 |

**提交框固定在页脚，列表是唯一滚动区。** 之前提交框跟着列表一起滚，几十个文件之后就要滚到底才能提交。`narrow` 档原本让整页滚动，这次也改成同一套几何——320px 宽时固定两条 bar 确实挤，但把提交框推到千行之后更糟。代价是列表可视高度少一点，收益是提交永远一步可达。

### 7.2 统计数字来自后端，不猜

`ChangeStats`（`src/shared/types.ts`）由 `getChangeStats`（`src/shared/git.ts`）产出，`buildPanelData` 带出：

- 行数：**两次 numstat**，`git diff --cached`（索引 vs HEAD）与 `git diff`（工作区 vs 索引）相加。只用一次 `HEAD..工作区` 会漏掉「已暂存又被改」的那种文件的一半改动。
- 未跟踪文件：直接扫码（上限 200 个文件 / 2MB），NUL 字节即判二进制；超限置 `partial`，界面显示「统计已简化」而不是假装数字完整。
- `lastChangeAt`：取改动文件里最新的 mtime，不额外起 git 进程。

一个实测出来的坑：**unborn HEAD 下 `git diff --cached` 直接退出码 128**，所以那种情况走 `git diff --cached <空树>`。没有这一条，仓库的第一次提交永远显示 0 行。

### 7.3 远端三键：从 11px 小胶囊到独立分段控件

原来「获取 / 拉取 / 推送」是 `btn btn-xs`（11px 字、2px 竖内边距），紧挨着一个等宽字体的分支胶囊，是面板里最小的可点击目标之一——用户的原话是「太小了，都看不到」。

现在是一个带边框的分段控件（`.sync-group`），每个按钮 28px 高、14px 图标 + 12.5px 文案，其中「推送」用主色填充（它是唯一的远端写操作，不该和两个读操作长得一样）。行内用 `flex-wrap`：宽面板时和分支胶囊同一行、靠右；窄到放不下时整组换到第二行，**不会再把推送按钮裁到屏幕外**。

### 7.4 门禁与测试

| 层 | 文件 | 覆盖 |
|---|---|---|
| 纯函数 | `tests/changes-tree.test.ts`（新，19 例） | 分组归属、空分组表头策略、目录链折叠、目录只选已有条目、缩进、平铺模式、状态字母（含 `MM` 双侧）、会话分组、分组选择三态 |
| 数据 | `tests/change-stats.test.ts`（新，8 例） | 单侧改动、双侧相加、未跟踪计数、二进制、unborn HEAD、mtime、干净树、未跟踪目录 |
| 接线 | `tests/changes-single-list.test.ts`（改写） | 单一分组来源、只挂一个列表、提交框不在滚动区、统计条在列表之上、旧组件确实删除、批量放弃不开原生 confirm |
| 词汇 | `tests/ui-vocabulary.test.ts`（扩） | 新增「图标按钮必须有 `title`/`aria-label`」，已用变异验证（删掉 `ChangeToolbar` 的 `aria-label` 会点名报错） |

`scripts/check-style-classes.mjs` 这一轮又抓到两次真实漂移：`.change-status*`（类名在 helper 的返回值里，但 `letter: 'U'` 同样在返回值里，门禁会去要一条 `.U` 规则）、`.icon--spin`（用了没定义）。修法是把「字母」和「类名」拆成两个 helper——这不是绕过门禁，而是它本来就不该把内容当类名。

### 7.5 实测

- `typecheck`（三份 tsconfig）/ `vitest`（21 文件 172 用例）/ `check:styles` / `build` 全绿。
- **真实 MCP Server 端到端**：对本仓库调用 `app_refresh_state` 返回 57 个文件，`stats = {+10667 −1409, partial:false, lastChangeAt:…}`；与手算对得上（工作区 4322/1409 + 未跟踪 6345 行）。
- **浏览器实测**（最小 MCP-Apps 宿主 stub，1470 / 700 / 360 三档 + 亮/暗两主题）：树形/平铺切换、分组折叠、勾选行、点击文件出 diff、narrow 档抽屉都按预期；截图中确认了统计条、图标工具行、目录树、固定页脚分别为预期形态。
- 会话分组同样走一套列表：当前会话带左侧主色条与「仅选此组 / 草稿 / +暂存」三个行内操作。

### 7.6 本轮不做

- **虚拟滚动**：千级文件之前列表仍全量挂载。`ROW_H` 常量与行高已经分离好，但虚拟化要和 CSS 行高钉死，留作单独一轮。
- **右键菜单**：行内操作收敛到了「打开 / 暂存 / 放弃」三个，其余动作仍在工具条上。
- **diff 结构化解析**（行号 / 词级 / 折叠）仍是之前的状态，没有在本轮动。

### 7.7 截图（本轮实测）

`docs/screenshots/changes-page-wide.png`（1470px 宽档，真实仓库数据 57 个文件）与
`docs/screenshots/changes-page-narrow.png`（360px 档，模拟辅助面板）。两张都由最小 MCP-Apps 宿主
stub 渲染真实 `app_refresh_state` 返回值得到，不是手写 fixture。

![宽档变更页](../screenshots/changes-page-wide.png)

---

## 第八轮：去掉仓库选择器，修「打开的不是当前工作区」（已交付）

用户两个诉求：**去掉顶部那块区域**，以及**自动识别当前工作区**——因为「经常打开的不是我当前会话的 Git 工作区」。

### 8.1 顶部区域：从「下拉框 + 路径按钮 + 自动/固定」到一行只读身份

原来的头部有两行：第一行是仓库下拉框（列出最近仓库、`自动跟随当前活跃项目`、手动输入路径、刷新），第二行是分支胶囊 + 获取/拉取/推送。用户截图圈出的正是第一行。

现在只有一行：`📁 agy-git  /Users/hupo/Projects/agy-git` + 分支胶囊 + 刷新 + 三个远端按钮。仓库名与路径是**文本，不是控件**——面板始终跟随当前会话，本来就没有「选一个」这个动作，给一个能选的控件等于允许选错。

删掉的相关代码：`handleSelectRepo`、`pinnedRepoRef` / `pinnedRepo`、`Header` 的 `recentRepos` / `onSelectRepo` / `showPathInput`，以及 `.repo-select` / `.repo-select-wrap` / `.icon-actions` 三条样式（类名门禁会拦住残留）。

### 8.2 识别错乱的真实根因

排查时先看了磁盘上的数据，一眼就矛盾：

```text
runtime.activeRepoRoot      = /Users/hupo/Projects/agy-git   ← 钩子每轮写入，正确
projectRepoMap[activeProject] = /Users/hupo/Projects/match4   ← 错的
```

`resolveTargetRepo` 当时的顺序把 `projectRepoMap[projectId]` 排在 `activeRepoRoot` **之前**。而这个 `projectId` 来自 `process.env.ANTIGRAVITY_PROJECT_ID`——MCP Server 是长驻进程，环境变量在它启动那一刻就固定了，用户切换项目后**不会变**。于是：

1. 进程在项目 A（match4）时启动，环境变量 = A；
2. 用户切到项目 B（agy-git），钩子（每次调用新起进程）正确写入 `activeRepoRoot = B`；
3. 面板调 `app_refresh_state`，服务端拿冻结的 A 去查 `projectRepoMap`，命中 match4；
4. 面板显示 match4。

**修复是把「可信度」而不是「先后」作为排序依据。** 现在的顺序：

1. 工具参数里的显式 `repoPath`；
2. 本次调用的 roots / workspace 元数据；
3. 本次调用 `_meta` 里的会话 / 项目映射（**live**，宿主说「你现在在哪」）；
4. 钩子的实时观测 `activeRepoRoot`；
5. 最近活跃会话的映射；
6. **进程启动时冻结的环境变量映射**（**frozen**）；
7. 兜底：上次手选、cwd、最近仓库、文件系统扫描。

关键是把「live 的项目映射」和「frozen 的项目映射」**拆成两个候选**。之前的实现把它们合并成 `mappedFromCtx`，所以只能整体排在观测之前或之后，怎么排都会错一半：排前面就是这次的 bug，排后面则会让宿主明确传来的「你现在在项目 X」输给猜测。拆开之后两者各得其所。

一个**没有**采用的方案：给观测加「超过 30 分钟就算过期」。看起来更严谨，实测却是错的——老用户的 `runtime.json` 里根本没有时间戳（这一轮才加的字段），加年龄门槛等于让他们继续停在错误答案上，直到下一次钩子触发。而冻结的环境变量**不会随时间变得更可信**，所以观测无条件优先于它才是对的。`LIVE_REPO_TTL_MS` / `isActiveRepoFresh` 保留了，用于另一件事（见下）。

### 8.3 「会话离开 Git 目录」也要如实说

另一个同源的错：钩子发现 cwd 不在仓库里时写的是 `activeRepoRoot: undefined`，而 `updateRuntime` 把 `undefined` 当成「没有意见」，旧值原样保留。用户把会话切到一个普通文件夹，面板还显示上一个仓库。

改成区分三态：`undefined` = 没有意见；`null` = 看过了，没有仓库；字符串 = 命中。钩子现在写 `activeRepoRoot: repoRoot ?? (candidateDir ? null : undefined)`，并额外写 `activeWorkspacePath`（即使用户不在仓库里，也能知道他在哪）。`resolveTargetRepo` 见到「新鲜的、明确无仓库」观测就**只保留显式 `repoPath` 和宿主 live roots**，其余从历史推断的候选全部剪掉。

### 8.4 UI 不再指定仓库

`refreshState` 以前会带 `repoPath`（来自 pin 或手动选择）。现在只发 `app_refresh_state {}`，目标完全由服务端解析。理由和删下拉框一样：UI 一旦能指定仓库，记忆里的旧值就有机会重新变成主语。

### 8.5 验收

- `typecheck`（三份）/ `vitest`（22 文件 189 用例）/ `check:styles` / `build` 全绿。
- **真实端到端**（不是 fixture）：直接用用户磁盘上的 `runtime.json`（其中 `activeRepoRoot = agy-git`、`projectRepoMap[env 项目] = match4`），起一个 `ANTIGRAVITY_PROJECT_ID` 仍指向旧项目的 server 进程，调 `app_refresh_state`。修复前解析到 `match4`（0 文件），修复后解析到 `agy-git`（62 文件）。
- **变异测试**：把 `observedRoot` 挪到 `envProjMapped` 之后，两条回归用例变红；把 `liveProjMapped` 从候选里删掉，接线门禁变红；把「无仓库就剪枝」关掉，`reports nothing rather than a remembered repository` 变红。
- 浏览器实测（宽 / 窄两档）：头部只剩一行，窄档下远端三键整组换行、不被裁切。

### 8.6 本轮不做

- **多工作区（`.code-workspace`）**：一个会话同时对应多个仓库时，面板仍显示其中一个。需要先定义「多仓库」在变更列表里怎么表达。
- **在面板里切换分支**：分支胶囊仍是只读，切换留在总览（那里有确认与冲突处理）。

---

## 第九轮：修「我在 match4，面板显示 agy-git」（已交付）

上一轮修完，用户报的还是错的，而且方向反了：他在 **match4**，面板显示 **agy-git**。这说明上一轮的诊断只对了一半。

### 9.1 真正的根因：两个全局槽位被不同来源写过

看运行时文件：

```json
{
  "activeRepoRoot": "/Users/hupo/Projects/agy-git",          // 错的
  "activeConversationId": "0a4210a1…",                       // 这是 match4 的会话
  "conversationRepoMap": { "0a4210a1…": "/Users/hupo/Projects/match4" }
}
```

关键观察：**`activeConversationId` 指向的那个会话，在 `conversationRepoMap` 里明确映射到 match4**。也就是说"会话 → 仓库"这一对信息是对的，只有那个单独的 `activeRepoRoot` 是错的。

谁写的？上一轮删掉的**仓库下拉框**。`buildPanelData` 的 `persistSelection` 分支同时写了两个东西：

```ts
store.updateRuntime({ activeRepoRoot: repoRoot });   // ← 污染了"观测槽位"
store.updatePrefs({ lastSelectedRepo: repoRoot });
```

用户在面板里手选过 agy-git（那时下拉框还在），于是"最后观测到的仓库"被一次*显示层选择*覆盖。后来钩子每轮写入的 match4 其实也对，但只要有一次旧的 `activeRepoRoot` 残留，排序里它就可能赢——上一轮的修复把 `activeRepoRoot` 排在项目映射之前，恰好让这个污染值赢了对的那一对数据。

### 9.2 三条修复

**一、显示层选择不再写观测槽位。** `persistSelection` 现在只写 `lastSelectedRepo`（一个纯偏好）。`activeRepoRoot` 从此**只有一个写入者：钩子**。这条从源头断了污染。

**二、观测与会话成对记录。** 新增 `activeRepoConvId`：钩子写仓库时一并记下"这是哪个会话看到的"。

这是本轮的关键。`activeConversationId` 会被**任何**钩子事件更新，包括不带工作区的事件；`activeRepoRoot` 只被带工作区的写。两者分开更新就会漂移——漂移之后，解析器会拿"新会话"去查"旧仓库"。现在 `activeRepoConvId` 与 `activeRepoRoot` 在同一个 `updateRuntime` 调用里写，**要么都对，要么都不动**。不带 cwd 的事件既不改仓库，也不改配对。

**三、解析顺序改为「配对 > 裸根」。**

| 顺序 | 信号 | 为什么在这里 |
|---|---|---|
| 1 | 显式 `repoPath` 工具参数 | 模型的直接指令 |
| 2 | 本次调用的 roots / workspace 元数据 | 宿主说"这次在哪" |
| 3 | 本次调用 `_meta` 的会话 / 项目映射（**live**） | 同上，粒度更细 |
| 4 | 钩子的**会话-仓库配对** | 唯一"会话 X 上次在仓库 Y"的证据 |
| 5 | 钩子的裸 `activeRepoRoot` | 配对缺失时的退路 |
| 6 | 最近会话映射 | 宿主没说是哪个会话时 |
| 7 | **进程启动时冻结的环境变量映射**（**frozen**） | 不会跟随用户 |
| 8 | cwd | 常常是插件自己的 checkout |
| 9 | `recentRepos` | 历史，最不可信 |
| 10 | 遗留裸根 / 旧下拉框偏好 / 文件系统扫描 | 只在前面的全都失败时 |

第 4 与第 5 的分工是重点：配对存在时信配对，配对不存在时才信裸根。没有这个区分，"有配对"和"只有裸根"两种状态就没法给出不同答案。

### 9.3 顺带补的两个洞

- **插件的 checkout 不能当用户工作区。** 插件通常以软链接装进它自己的仓库（本仓库就是），所以它的根目录是个合法的 Git 仓库。钩子现在会把"解析到插件根"的 cwd 当作"这里没有用户仓库"，否则面板会一本正经地跟随插件自己的 checkout。
- **停止使用旧下拉框的 `lastSelectedRepo` 作为早期候选。** 它现在排在扫描之前、最后一位；解析器读它只是为了让老安装升级后不至于一个提示都没有。

### 9.4 验收（真实数据，不是 fixture）

用用户磁盘上那份**实际污染的** `runtime.json`（`activeRepoRoot = agy-git`、会话映射 = match4、无时间戳、无配对），起一个 `ANTIGRAVITY_PROJECT_ID` 仍指向旧项目的 server 进程，调 `app_refresh_state`（不带 repoPath）：

```text
修复前：repo = /Users/hupo/Projects/agy-git   （63 个文件）
修复后：repo = /Users/hupo/Projects/match4    （0 个文件 —— match4 是干净的）
```

match4 工作区确实是干净的（`git status --porcelain` 为空），所以 0 个文件是正确答案；agy-git 有 63 个未提交文件，正是之前面板误显示的那批。

- 变异测试三处：把裸根排回配对之前（第 4/5 顺序）、让 `persistSelection` 重新写 `activeRepoRoot`、关掉"无仓库就剪枝"——各自都有对应用例变红。
- 新增 `tests/hook-plugin-root.test.ts`：钩子的三种输入（正常仓库 / 无 cwd / 非仓库目录）分别写什么、以及不带 cwd 的事件不会给旧观测重新贴会话标签。
- `typecheck` ×3 / `vitest`（23 文件 198 用例）/ `check:styles` / `build` 全绿。

### 9.5 一个无法根治的边界

MCP App 的工具调用里**没有稳定的会话 id**（`_meta.conversationId` 取决于宿主是否下发），所以"面板属于哪个会话"最终要靠钩子的最后一次观测推断。这在本轮暴露成：如果用户开着面板、同时让另一个会话在另一个仓库里跑钩子，面板会被带偏。

真正的解法是让宿主在每次工具调用里带上会话 id；在拿不到之前，这里只能做到"最后一个被观测到的会话优先"。这一点写进 `README` 的已知限制，而不是假装已解决。
