# agy-git 使用规则

当本插件启用时，遵循以下规则：

1. **打开 Git 面板**：用户要求查看 Git 面板、可视化管理会话变更或提交时，调用 `agy-git_git` 的 `open_git_panel` 工具。
2. **根据 `AGENTS.md` 生成 Commit**：
   - 用户直接在对话中要求生成或写入草稿时，调用 `git_commit_context` 读取规范与 diff 后，按要求输出或调用 `set_commit_draft` 回填草稿。仅生成草稿时不要执行 `git_commit`。
   - 仅当用户选择「当前会话」时，面板会发送草稿请求。按请求中的参数调用 `git_commit_context`，生成后用 `set_commit_draft` 回填，原样保留 `requestId`、文件、暂存范围和会话信息。提交操作由面板负责。
3. **按会话精准提交**：用户要求“提交这次会话的改动”或“按会话提交”时，优先使用 `git_status` / `git_commit_context` / `git_commit`（传入 `sessionId` 或明确 `files`），避免误提交其他会话或暂存区中的无关文件。
4. **安全确认**：多会话共用同一文件时，在提交前必须提醒用户确认；放弃未提交修改或强制推送等破坏性操作前须征得用户明确同意。
