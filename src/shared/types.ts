export interface GitFileEntry {
  path: string;
  origPath?: string;
  indexStatus: string;
  workTreeStatus: string;
  staged: boolean;
  unstaged: boolean;
  untracked: boolean;
  conflicted: boolean;
  statusCode: string;
}

export interface GitRepoSummary {
  repoRoot: string;
  repoName: string;
  branch: string;
  upstream?: string;
  ahead: number;
  behind: number;
  isInitialCommit: boolean;
  isDetached: boolean;
  hasConflicts: boolean;
  files: GitFileEntry[];
}

export interface SessionFileTouch {
  firstTouchedAt: string;
  lastTouchedAt: string;
  touchCount: number;
  tools: string[];
}

export interface SessionRecord {
  conversationId: string;
  title?: string;
  firstUserInput?: string;
  lastUserInput?: string;
  transcriptPath?: string;
  createdAt: string;
  updatedAt: string;
  files: Record<string, SessionFileTouch>;
}

export interface SessionFileEntry extends GitFileEntry {
  sharedWith: string[];
  tools: string[];
  lastTouchedAt?: string;
}

export interface SessionChangeGroup {
  conversationId: string;
  title: string;
  subtitle?: string;
  isCurrent: boolean;
  isUnassigned: boolean;
  updatedAt: string;
  files: SessionFileEntry[];
}

export interface CommitFormatSpec {
  template?: string;
  allowedTypes?: string[];
  scopeMode: 'required' | 'optional' | 'forbidden';
  bodyMode: 'auto' | 'single-line';
  subjectMaxLength?: number;
  lowercaseSubject?: boolean;
  noTrailingPeriod?: boolean;
}

export const COMMIT_RULE_SOURCES = ['global', 'project', 'history', 'default'] as const;
export type CommitRuleSource = (typeof COMMIT_RULE_SOURCES)[number];

export interface CommitRuleInfo {
  sourceFiles: string[];
  source?: CommitRuleSource;
  rawExcerpt: string;
  /** Only Git commit sections and rules, for the panel preview. */
  previewExcerpt?: string;
  detectedStyle: 'conventional' | 'gitmoji' | 'gitmoji-conventional' | 'custom' | 'freeform';
  language: 'zh' | 'en' | 'auto';
  allowSessionTrailer: boolean;
  hints: string[];
  parsedFormat?: CommitFormatSpec;
}

export interface CommitDraft {
  requestId?: string;
  stagedOnly?: boolean;
  message: string;
  targetSessionId?: string;
  files?: string[];
  updatedAt: string;
  source: 'rule' | 'ai' | 'user';
}

export interface BranchInfo {
  name: string;
  current: boolean;
  remote: boolean;
  upstream?: string;
  lastCommitSubject?: string;
}

export interface StashEntry {
  ref: string;
  index: number;
  branch?: string;
  message: string;
  /** ISO-8601 timestamp. `git --date=relative` renders in the C locale
   *  ("2 hours ago"), so the client formats it instead. */
  date?: string;
}

export interface CommitLogEntry {
  hash: string;
  shortHash: string;
  author: string;
  /** ISO-8601 committer timestamp. `git --date=relative` is localized by git
   *  itself, which pins it to the C locale here; the client formats it. */
  date: string;
  subject: string;
  body: string;
  sessionId?: string;
  /** Full parent hashes, newest commit's own `%P`. The graph needs them to
   *  draw lanes; an empty array marks a root commit. */
  parents: string[];
  /** Decorations with their ref kind split out, so the client can draw a
   *  branch chip, a remote chip and a tag chip differently. */
  refs: CommitRef[];
}

export type CommitRefKind = 'head' | 'branch' | 'remote' | 'tag';

export interface CommitRef {
  /** Display name: `main`, `origin/main`, `v1.2.0`, or `HEAD`. */
  name: string;
  kind: CommitRefKind;
  /** The bracketed ref is the checked-out branch (`HEAD -> main`). */
  current: boolean;
}

export interface RepoTag {
  name: string;
  /** Commit hash the tag points at. */
  hash: string;
  subject?: string;
}

/** How far a reset reaches into uncommitted work. */
export type ResetMode = 'soft' | 'mixed' | 'hard';

/** One file inside a commit, as `--numstat` plus `--name-status` report it. */
export interface CommitFileEntry {
  path: string;
  /** Previous path when Git detected a rename or copy. */
  origPath?: string;
  /** Single-letter status: A / M / D / R / C / T / U. */
  status: string;
  /** Added / deleted line counts. `null` for binary files (Git prints `-`). */
  additions: number | null;
  deletions: number | null;
}

export interface CommitSummary {
  hash: string;
  files: CommitFileEntry[];
  additions: number;
  deletions: number;
  /** True when Git could not produce a line count (binary entries present). */
  hasBinary: boolean;
  /** True when the file list hit the panel's cap and was truncated. */
  truncated: boolean;
}

/**
 * Aggregate size of everything uncommitted, for the changes page's stats bar.
 *
 * Counted from two `--numstat` runs (index vs HEAD, worktree vs index) plus a
 * bounded scan of untracked files, so the numbers describe what the list shows
 * rather than only what Git has staged.
 */
export interface ChangeStats {
  additions: number;
  deletions: number;
  /** At least one entry was binary (`-` in numstat), so the totals are partial. */
  hasBinary: boolean;
  /** The untracked scan or the mtime scan hit its cap: the numbers are a floor. */
  partial: boolean;
  /** Newest modification time among the changed files, ISO-8601. */
  lastChangeAt?: string;
}

export const GENERATION_MODES = ['auto', 'session', 'cli', 'openai'] as const;
export type GenerationMode = (typeof GENERATION_MODES)[number];

export const UI_LOCALES = ['zh', 'en'] as const;
export type UiLocale = (typeof UI_LOCALES)[number];

export function normalizeLocale(raw: unknown): UiLocale {
  return raw === 'en' ? 'en' : 'zh';
}

export interface GenerationSettings {
  generationMode?: GenerationMode;
  cliModel?: string;
  openaiBaseUrl?: string;
  openaiModel?: string;
}

export interface UserPrefs extends GenerationSettings {
  locale?: UiLocale;
  hasOpenaiKey?: boolean;
  lastSelectedRepo?: string;
  includeSessionTrailer: boolean;
  autoUpdate?: boolean;
  customCommitRules?: string;
  commitRuleSource?: CommitRuleSource;
}

export function isAutoUpdateEnabled(prefs: Pick<UserPrefs, 'autoUpdate'>): boolean {
  return prefs.autoUpdate !== false;
}

export type UpdateInstallMode = 'git' | 'copy';
export type UpdateSourceKind = 'release' | 'branch';
export type UpdateStatusKind = 'idle' | 'up-to-date' | 'available' | 'updated' | 'error';
export type UpdateSkipReason =
  | 'dirty_worktree'
  | 'non_default_branch'
  | 'diverged'
  | 'detached_head'
  | 'no_download_source';

export interface UpdateInfo {
  status: UpdateStatusKind;
  installMode: UpdateInstallMode;
  currentVersion: string;
  currentCommit?: string;
  latestVersion?: string;
  latestCommit?: string;
  source?: UpdateSourceKind;
  behindCount?: number;
  releaseUrl?: string;
  releaseNotes?: string;
  publishedAt?: string;
  checkedAt?: string;
  updatedAt?: string;
  /** True after files were updated on disk until the MCP server restarts. */
  restartRequired?: boolean;
  /** Set when an update is available but automatic apply cannot proceed safely. */
  skipReason?: UpdateSkipReason;
  canAutoUpdate?: boolean;
  message?: string;
}

export function getCommitRuleSource(prefs: UserPrefs): CommitRuleSource {
  return prefs.commitRuleSource ?? (prefs.customCommitRules?.trim() ? 'global' : 'project');
}

export const DEFAULT_COMMIT_RULES_TEXT = '使用 Conventional Commits。首行格式为 type(scope): subject。';

export interface RuntimeState {
  /** The repository the hook resolved for the session, if any. */
  activeRepoRoot?: string;
  /**
   * The directory the hook was told the session is working in.
   *
   * Recorded even when that directory is not a repository: it is how the panel
   * can tell "this session moved to a plain folder" from "we have not heard
   * from the session at all", and thus stop reporting the repository it was
   * last shown.
   */
  activeWorkspacePath?: string;
  /**
   * The conversation that `activeRepoRoot` was observed for, when the hook knew
   * it.
   *
   * Recorded separately because `activeConversationId` is updated by *any* hook
   * event, including ones that carry no workspace at all. Without this field the
   * two can drift apart, and the panel then looks up the old conversation's
   * repository while claiming to follow the current one.
   */
  activeRepoConvId?: string;
  /**
   * When the hook last reported `activeRepoRoot` / `activeWorkspacePath`,
   * ISO-8601.
   *
   * The hook runs on every invocation and sees the session's real cwd, so this
   * timestamp is the only thing that can tell a fresh observation from a root
   * left over from a workspace the user has already left. Without it the panel
   * happily reported yesterday's repository.
   */
  activeRepoSeenAt?: string;
  activeConversationId?: string;
  activeProjectId?: string;
  projectRepoMap?: Record<string, string>;
  conversationRepoMap?: Record<string, string>;
  recentRepos: string[];
  updatedAt: string;
}

/**
 * The two tabs the panel shows.
 *
 * History, branches and the stash moved into the overview tab (they are one
 * "browse the repository" surface); session grouping moved into the changes
 * tab, where the commits actually happen. Keeping the old ids in the union
 * would let callers ask for a tab that no longer exists.
 */
export type PanelTab = 'overview' | 'changes';

export interface PanelData {
  repo: GitRepoSummary | null;
  activeConversationId: string | null;
  recentRepos: string[];
  sessions: SessionChangeGroup[];
  commitRules: CommitRuleInfo | null;
  projectRules?: CommitRuleInfo;
  historyRules?: CommitRuleInfo;
  draft: CommitDraft | null;
  branches: BranchInfo[];
  stashes: StashEntry[];
  logs: CommitLogEntry[];
  tags: RepoTag[];
  /** Optional so a panel built against an older server still renders. */
  stats?: ChangeStats;
  /** Cached plugin update status, populated without blocking panel load. */
  update?: UpdateInfo;
  prefs: UserPrefs;
  initialTab?: PanelTab;
  error?: string;
}
