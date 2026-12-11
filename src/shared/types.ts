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

export interface CommitRuleInfo {
  sourceFiles: string[];
  rawExcerpt: string;
  detectedStyle: 'conventional' | 'gitmoji' | 'gitmoji-conventional' | 'custom' | 'freeform';
  language: 'zh' | 'en' | 'auto';
  allowSessionTrailer: boolean;
  hints: string[];
  parsedFormat?: CommitFormatSpec;
}

export interface CommitDraft {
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
}

export interface UserPrefs {
  lastSelectedRepo?: string;
  includeSessionTrailer: boolean;
}

export interface RuntimeState {
  activeRepoRoot?: string;
  activeConversationId?: string;
  activeProjectId?: string;
  projectRepoMap?: Record<string, string>;
  conversationRepoMap?: Record<string, string>;
  recentRepos: string[];
  updatedAt: string;
}

export type PanelTab = 'sessions' | 'changes' | 'branches' | 'history';

export interface PanelData {
  repo: GitRepoSummary | null;
  activeConversationId: string | null;
  recentRepos: string[];
  sessions: SessionChangeGroup[];
  commitRules: CommitRuleInfo | null;
  draft: CommitDraft | null;
  branches: BranchInfo[];
  stashes: StashEntry[];
  logs: CommitLogEntry[];
  prefs: UserPrefs;
  initialTab?: PanelTab;
  error?: string;
}
