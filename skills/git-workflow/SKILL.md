---
name: git-workflow
description: 使用 agy-git 执行基础 Git 操作、按项目 AGENTS.md 规范自动生成 commit message，以及按 Antigravity 会话隔离提交未提交改动。
---

# Git 会话管理与 AGENTS.md Commit 工作流

本技能配合 `agy-git` 插件的 MCP 工具与会话追踪 Hook，完成安全、规范且可溯源的 Git 工作流。

## 1. 按 `AGENTS.md` 自动生成 Commit 并提交

当用户要求提交改动（或仅生成 commit message）时，按以下顺序执行：

1. **检查会话与仓库状态**：调用 `git_status` 查看当前分支、当前会话追踪到的改动文件、其他会话文件与 `unassigned`（未归属/手动改动）文件。
2. **确认目标范围**：
   - 如果用户指定“提交这次会话”：定位当前 `conversationId` 对应的会话分组。
   - 如果目标文件中出现 **多会话共用（`sharedWith` 非空）** 警告：暂停提交，向用户列出冲突文件与关联会话，确认是否整文件纳入本次提交或由用户手动拆分。
   - 如果用户同时有手动修改的 `unassigned` 文件，简要告知并确认是否一并纳入。
3. **读取规范与 Diff**：调用 `git_commit_context`（传入 `repoPath`、`sessionId` 或 `files`），获取：
   - 项目自目录向上发现的 `AGENTS.md` / `GEMINI.md` / `.agents/rules/*.md` 提交规范；
   - 选中文件的精简 diff；
   - 会话标题与用户意图。
4. **严格按规范撰写 Commit Message**：
   - 严格遵守 `AGENTS.md` 中规定的格式（如 Conventional Commits、Gitmoji、scope 约定）、语言（简体中文 / English）、首行长度与正文风格。
   - 若项目没有 `AGENTS.md`，默认使用 Conventional Commits（`<type>(<scope>): <subject>`）与当前会话语言。
5. **写入草稿或执行提交**：
   - **仅生成草稿 / 侧边栏“🤖 AI 生成”触发**：优先通过 `define_subagent`（`EnableMCPTools: true`, `EnableWriteTools: false`）+ `invoke_subagent(..., Model: "flash_lite")` 使用最快模型调用 `git_commit_context` 读取规范与 diff，再调用 `set_commit_draft` 将生成的 commit message 回填至侧边栏面板，告知用户可直接检查并点击提交（不直接执行 `git_commit`）。
   - **用户明确要求提交**：调用 `git_commit`（传入 `message` 与精确的 `sessionId` 或 `files`）。`git_commit` 会在已有提交的仓库中使用 `git commit --only` 精准隔离提交，不会误把暂存区里其他无关文件一起提交。

## 2. 常见 Git 操作指引

- **打开侧边栏面板**：调用 `open_git_panel`（可传 `tab: "sessions" | "changes" | "branches" | "history"`）。
- **分支管理**：使用 `git_branch` 执行 `list`、`checkout`、`create`。
- **暂存栈**：使用 `git_stash` 执行 `list`、`push`、`pop`、`drop`。
- **远程同步**：使用 `git_sync` 执行 `fetch`、`pull`、`push`（首次推送新分支可设 `setUpstream: true`）。
- **提交历史**：使用 `git_log` 查看历史，已附带 `Antigravity-Session` trailer 的提交会自动显示来源会话 ID。

## 3. 安全护栏

- 严禁未经用户确认放弃工作区改动、删除 stash 或执行强制推送。
- 若仓库存在合并冲突（`hasConflicts: true`），先提醒用户解决冲突再提交。
