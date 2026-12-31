<div align="center">

<img src="assets/logo.svg" alt="agy-git logo" width="84" />

# agy-git

**Session-Isolated Git & Rule-Aware Commit Plugin for Google Antigravity**

[![Version](https://img.shields.io/badge/version-0.3.0-38BDF8?style=flat-square&labelColor=0F172A)](plugin.json)
[![GitHub Stars](https://img.shields.io/github/stars/lfzl000/agy-git?style=flat-square&color=FACC15&labelColor=0F172A)](https://github.com/lfzl000/agy-git/stargazers)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-22C55E?style=flat-square&logo=node.js&logoColor=white&labelColor=0F172A)](#quick-start)
[![Git >= 2.30](https://img.shields.io/badge/git-%3E%3D2.30-F97316?style=flat-square&logo=git&logoColor=white&labelColor=0F172A)](#quick-start)
[![Antigravity MCP App](https://img.shields.io/badge/Antigravity-MCP%20App-38BDF8?style=flat-square&labelColor=0F172A)](#core-features)
[![MIT License](https://img.shields.io/badge/license-MIT-22C55E?style=flat-square&labelColor=0F172A)](LICENSE)

English · [简体中文](README.zh-CN.md) · [Core Features](#core-features) · [Preview](#preview) · [Quick Start](#quick-start) · [Configuration](#configuration) · [Security](#security) · [Development](#development)

</div>

<br />

**`agy-git`** is an open-source Git session-management plugin for **Google Antigravity**. When multiple AI conversations edit the same repository in parallel, working-tree changes quickly get tangled. `agy-git` combines **Lifecycle Hooks + MCP Server + a built-in MCP App sidebar UI** to track edits per conversation, isolate commits safely, generate commit messages from your repository's own rules, and manage Git without leaving Antigravity.

| Session Isolation | Rule-Aware Commits | Native Sidebar Panel | One-Click Overview Commit |
| :---: | :---: | :---: | :---: |
| **`git commit --only`**<br><sub>Per-session tracking & shared-file alerts</sub> | **Auto-Scans `AGENTS.md`**<br><sub>Instant local drafts & multi-provider AI</sub> | **Changes + 3-Pane Overview**<br><sub>Line diffs, commit graph & safe actions</sub> | **Line-Level Splitting**<br><sub>Commit current session from desktop Overview</sub> |

---

## Core Features

### 1. Per-Session Tracking & Isolated Commits
- **Automatic attribution**: Tracks files edited by each conversation via `SessionStart`, `PreInvocation`, and `PostToolUse` hooks (covering both file-editing tools and terminal command deltas), while grouping manual edits under **Unassigned / Manual**.
- **Isolated commits**: Commits a single session using `git commit --only` (with index protection on initial commits) so unrelated staged files or edits from other sessions are never accidentally included.
- **Conflict alerts & traceability**: Flags files modified by multiple sessions and optionally appends an `Antigravity-Session: <conversationId>` trailer for history traceability.

### 2. Project-Rule-Aware Commit Messages
- **Automatic rule discovery**: Walks upward from target files to the repository root to load `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.agents/rules/*.md`, `.gemini/rules/*.md`, `.cursor/rules/*.{md,mdc}`, `.cursorrules`, `.github/COMMIT_CONVENTION.md`, and Git `commit.template`.
- **Two generation modes**: Instant local **Fast Draft** parsed directly from your conventions, or **AI Generate / Generate & Commit** using a background model, the current conversation, `agy` CLI, or any OpenAI-compatible API.

### 3. Native IDE-Style Sidebar Panel
- **Changes view**: Group by session or Git status, inspect line-level diffs with in-pane search, stage/unstage or discard selectively, and commit from a persistent footer box. Automatically follows the active session's repository and adapts to host light/dark themes and pane widths.
- **Git Overview**: Three-pane IDE layout with branches/tags filtering, a multi-lane commit graph with search, and per-commit file trees + line stats. Includes confirmation-guarded **Revert**, **Reset (`soft` / `mixed` / `hard`)**, and **Create Tag** actions.

### 4. One-Click Commit in Desktop Overview
- Click **Generate & Commit Session Changes** at the bottom of Antigravity Desktop's right-hand **Overview** pane to generate a message and commit locally (never auto-pushes).
- Supports line-level splitting for text files shared across multiple sessions, committing only lines attributed to the current session.

---

## Preview

### Changes View (Session Grouping + Line Diff + Rule-Aware Draft)

<p align="center">
  <img src="docs/screenshots/panel-changes.png" alt="Changes view with per-session file grouping, syntax diff viewer, and rule-aware commit draft" width="100%" />
</p>

### Git Overview (3-Pane IDE View: Branches/Tags + Commit Graph + File Tree)

<p align="center">
  <img src="docs/screenshots/panel-overview.png" alt="Git Overview three-pane layout with branches, tags, commit graph, file stats, and session trailers" width="100%" />
</p>

---

## Quick Start

**Requirements:** Node.js >= 20 (Node.js >= 22 for the desktop Overview shortcut) and Git >= 2.30.

### 1. Install the Plugin

#### Option 1: Direct Install from GitHub (Recommended)

Prebuilt self-contained runtime bundles (`dist/`) are committed on `main`, so you can install directly via the Antigravity CLI without cloning or building manually:

```bash
agy plugin install https://github.com/lfzl000/agy-git
```

> [!NOTE]
> Because this plugin bundles `sidecars/overview` with declared permissions, a fresh CLI install starts disabled by default. Open **Plugins > Installed** in the Antigravity App and enable **Git 会话管理** once to activate it.

#### Option 2: Build & Install from Source (Development)

```bash
git clone https://github.com/lfzl000/agy-git.git
cd agy-git

npm install
npm run build

# Install into ~/.gemini/config/plugins/agy-git (symlink mode)
npm run install:local
```

> [!TIP]
> `npm run install:local` symlinks the repository for fast local updates. To install standalone runtime files without symlinking, run `node scripts/install-local.mjs --copy`.

### 2. Start Using

- **Sidebar Panel**: Open **Git 会话管理** from Antigravity's top-right `+` menu or left navigation bar.
- **Desktop Overview Shortcut**: Expand the right-hand **Overview** pane and click the one-click session commit button at the bottom (use the arrow icon beside it to open the full panel).
- **Natural Language**: Ask your Antigravity agent directly, e.g.:
  - *"Open the Git panel"*
  - *"Show uncommitted files grouped by session and highlight shared-file conflicts"*
  - *"Generate a commit message following `AGENTS.md` and commit this session's changes"*

---

## Configuration

### Project Commit Conventions (`AGENTS.md`)

`agy-git` automatically scans upward from the files being committed to the repository root. Add a commit convention section to your `AGENTS.md` (or `GEMINI.md` / `.agents/rules/*.md`):

```markdown
## Git Commit Convention
- Use Conventional Commits: `type(scope): concise description`
- Allowed types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`
- Keep the first line under 50 characters
- To disable session trailers, include: `no trailer` (or `禁止 trailer`)
```

### Commit Message Generation Providers

Open **Settings → Commit Message Generation** inside the panel. This setting applies across all repositories for **AI Generate**, **Generate & Commit**, and the desktop Overview shortcut (**Fast Draft** always runs locally without calling a model):

| Mode | Behavior |
| --- | --- |
| **Auto (Background, Default)** | Uses an ephemeral Antigravity session first, falls back to `GEMINI_API_KEY`, and finally to `agy` CLI. |
| **Current Session** | Sends the draft request into the active sidebar chat (preferring the `flash_lite` subagent). Available in the session sidebar only; not used by desktop Overview. |
| **agy CLI** | Runs an isolated request via the authenticated `agy` CLI in a temp directory. Check available models with `agy models`, or leave blank for the CLI default. |
| **OpenAI-Compatible API** | Calls any Chat Completions endpoint (HTTPS for remote hosts; for local Ollama use `http://localhost:11434/v1` and leave the API key blank if unauthenticated). |

> [!NOTE]
> **Privacy & credentials:** Generation sends your commit rules, repo/branch name, file list, relevant session title, and selected diff to the chosen provider. **Test Connection** sends only a short ping without reading the repo. API keys are stored locally in the plugin data directory (`state.json`, mode `0600`) and are never echoed back in the UI; save with an empty field to keep the existing key, or click **Clear Key** to remove it.

---

## Usage Guide

### Changes & Committing
- **Grouping**: Switch cleanly between **Session Grouping** and **Status Grouping**; groups and directories support collapsing and bulk selection.
- **Commit Scope**: Choose between **Selected Whole Files** and **Staged Only**. Re-generate or review your draft whenever you change the scope.
- **Commit Box**: Supports **Fast Draft**, **AI Generate** (fills draft without committing), **Generate & Commit**, and **Amend Last Commit** under the overflow menu. If the background provider is unavailable, the panel falls back to a local fast draft for manual review.
- **Diff Viewer**: Displays old/new line numbers, collapsible hunks, and `Cmd/Ctrl + F` search (`Enter` / `Shift + Enter` to step through matches).
- **Repository Guards**: Persistent banners warn about merge conflicts or detached `HEAD` states so commits do not land in an unintended state.

### Git Overview
- Responsive layout: 3 panes side by side on wide panels (`>= 960px`), stacked on medium widths, and single-column drill-down on narrow panes.
- Header segmented controls provide one-click **Fetch / Pull / Push**. Commit actions (**Revert**, **Reset**, **Create Tag**) require in-panel confirmation, and hard reset previews every file that would be discarded while rejecting path collisions.

---

## Security

- **Zero permission-flow interference**: Never registers `PreToolUse`; hooks listen only to read-only lifecycle events and always fail-open with `{}`.
- **Command-injection & path-traversal protection**: Every `git` call uses `execFile` argument arrays with `--` separators; all file paths pass `realpath` boundary checks and cannot escape the repo or touch `.git/`.
- **Strict confirmation for destructive actions**: Discard, Revert, Reset, and Tag use in-panel confirmation dialogs and require an explicit server-side `confirm` flag so models cannot bypass user approval. Discard defaults to worktree-only, preserving staged changes.
- **Operational guardrails**:
  - Bounded timeouts (60s local, 5m network) and output caps on all Git commands;
  - Automatic `merge --abort` on pull conflicts so no half-merged `MERGE_HEAD` state is left behind;
  - Refuses to delete untracked nested Git repositories;
  - Uses `-c core.quotepath=false` and `LC_ALL=C` for reliable UTF-8 / non-ASCII paths.

---

## How It Works & Advanced Notes

<details>
<summary><strong>Desktop Overview line-level splitting & runtime requirements</strong></summary>

- **Line attribution**: Hooks store only line fingerprints and edit ownership in local `snapshot.json` (never source code). Generation and committing share a temporary Git index so other sessions' edits stay untouched in the working tree or index.
- **Safe fallback**: Line ownership is observed between hook events. When a shared file lacks history, has overlapping edits on the same line, is partially staged/renamed, is non-text, or changes mid-flight (including session switches), the shortcut aborts safely and directs you to the full panel.
- **Prerequisites**: Powered by `sidecars/overview`, requiring Node.js 22+ (with WebSocket support) and an existing desktop `DevToolsActivePort` (e.g., when Powertools is enabled). It connects only to localhost loopback without opening ports or patching host files; the full sidebar panel remains unaffected if unavailable.

</details>

<details>
<summary><strong>How the panel follows your active workspace</strong></summary>

- Resolution priority: explicit tool `repoPath` → request workspace path / MCP roots → read-only lookup in local `conversation_summaries.db` keyed by `_meta["antigravity.google/conversation_id"]` (matching hook observations first in multi-repo workspaces).
- Falls back to the session's hook observations or host `GetConversation` project config when the local index is unavailable (Node 20 requires system `sqlite3` to read the SQLite index).
- When opened from the global sidebar without a conversation context, it resolves the most recently viewed session via local `last_user_view_time`; prefer opening from a session sidebar when running multiple windows.

</details>

---

## Development

### Project Structure

```text
agy-git/
├── plugin.json               # Antigravity plugin manifest
├── mcp_config.json           # agy-git_git MCP server registration
├── hooks.json                # SessionStart / PreInvocation / PostToolUse hooks
├── sidecars/overview/        # Desktop Overview one-click commit entry
├── bin/
│   ├── agy-git-server        # MCP server launcher (Homebrew/nvm/Volta compatible)
│   └── agy-git-hook          # Hook runner
├── dist/                     # Prebuilt standalone runtime bundles (for GitHub direct install)
├── assets/logo.svg           # Plugin icon
├── rules/AGENTS.md           # Built-in agent rules
├── skills/git-workflow/      # Git & AGENTS.md commit workflow skill
├── src/
│   ├── shared/               # Safe Git wrapper, atomic store, rule parser, line history
│   ├── hook/                 # Lifecycle session file tracker
│   ├── overview/             # Desktop Overview shortcut logic
│   ├── server/               # MCP stdio server and all model/app tools
│   └── ui/                   # React + @modelcontextprotocol/ext-apps sidebar UI
├── scripts/                  # Local installer, server restarter & style-class gate
└── tests/                    # Vitest unit & real Git repository integration tests
```

### Common Scripts

```bash
npm run typecheck      # Full TypeScript type-checking
npm run build          # Build server / hook / ui / overview bundles
npm run build:ui       # Rebuild sidebar UI only (no server restart needed)
npm run build:overview # Rebuild desktop Overview sidecar (reload plugin or restart desktop)
npm test               # Run test suite (including UI vocabulary & CSS class gates)
npm run check:styles   # Verify bidirectional CSS ↔ TSX class consistency
```

### Restarting the MCP Server After Backend Changes

Antigravity keeps the plugin's MCP Server as a long-lived child process and **reads `dist/server.mjs` only once on startup**. Even with a symlink install, rebuilding overwrites `dist/server.mjs` while the running process still holds the old tool manifest, producing a misleading error when calling newly added tools:

```text
MCP error 7: [permission_denied] tool "app_commit_log" not found on mcp server "agy-git_git"
```

After editing `src/server/**` or `src/shared/**`, rebuild and terminate the stale process (reopening the panel or restarting Antigravity spawns the new one):

```bash
npm run dev:reload          # Equivalent to: npm run build && npm run restart:server
npm run restart:server      # Pass --list to inspect without killing
```

To verify whether a running process is stale:

```bash
ps -p $(pgrep -f 'agy-git/dist/server.mjs') -o lstart=,command=
ls -la dist/server.mjs
```

### UI & Style Conventions

- **Vocabulary & icons**: Panel button labels are standardized in Chinese and icons use 16px outline SVGs from `src/ui/components/Icon.tsx` (no emoji icons; enforced by `tests/ui-vocabulary.test.ts`).
- **CSS / TSX class contract**: Classes in `src/ui/styles.css` and `src/ui/**/*.tsx` must match bidirectionally (enforced by `npm run check:styles` and `tests/style-classes.test.ts`).

---

## License

[MIT](LICENSE)
