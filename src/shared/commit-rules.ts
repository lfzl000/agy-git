import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_COMMIT_RULES_TEXT, getCommitRuleSource } from './types.js';
import type { CommitFormatSpec, CommitLogEntry, CommitRuleInfo, GitFileEntry, UserPrefs } from './types.js';

const RULE_FILE_NAMES = ['AGENTS.md', 'GEMINI.md', 'CLAUDE.md'];
const RULE_SUBDIRS = [
  { parts: ['.agents', 'rules'], exts: ['.md'] },
  { parts: ['.gemini', 'rules'], exts: ['.md'] },
  { parts: ['.cursor', 'rules'], exts: ['.md', '.mdc'] },
];

const MAX_RULE_EXCERPT_CHARS = 8000;
const MAX_HISTORY_REFERENCE_COMMITS = 10;
const MAX_HISTORY_BODY_LINES = 6;
const MAX_HISTORY_BODY_CHARS = 300;
const MAX_HISTORY_EXCERPT_CHARS = 3600;
const COMMIT_SECTION_RE =
  /commit|提交|conventional|gitmoji|git\b|changelog|pr\s*title|语言规则|language|message\s*format|提交格式|提交信息|commit\s*template/i;
const COMMIT_FOCUS_RE =
  /commit|提交|conventional|gitmoji|message\s*format|提交格式|提交信息|commit\s*template|changelog/i;
const COMMIT_PREVIEW_HEADING_RE =
  /^#{1,6}[ \t]+[^\r\n]*(?:\b(?:commits?|committing|gitmoji)\b|Git[ \t]*提交|提交[ \t]*(?:信息|消息|说明|规范|规则|格式|模板|约定|要求|指南))/i;
const COMMIT_PREVIEW_LINE_RE =
  /\b(?:conventional commits?|gitmoji|commit (?:messages?|conventions?|formats?|templates?|rules?))\b|提交(?:信息|消息|说明|规范|规则|格式|模板|约定|要求)/i;

const KNOWN_EN_TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
  'add',
  'mod',
  'optm',
  'opt',
  'del',
  'update',
  'remove',
  'delete',
  'hotfix',
  'wip',
  'init',
  'merge',
  'security',
  'deps',
  'release',
  'config',
] as const;

const KNOWN_ZH_TYPES = [
  '新增',
  '修复',
  '优化',
  '重构',
  '文档',
  '测试',
  '样式',
  '配置',
  '构建',
  '杂项',
  '回滚',
  '删除',
  '更新',
  '特性',
  '性能',
  '调整',
  '发布',
] as const;

const KNOWN_TYPE_SET = new Set<string>([
  ...KNOWN_EN_TYPES,
  ...KNOWN_ZH_TYPES,
]);

const TYPE_SYNONYMS: Record<string, string[]> = {
  feat: ['feat', 'feature', 'add', 'new', '新增', '特性', '功能'],
  fix: ['fix', 'bugfix', 'hotfix', 'bug', '修复', '修正'],
  docs: ['docs', 'doc', '文档'],
  style: ['style', 'ui', '样式', '格式'],
  refactor: ['refactor', 'mod', 'modify', 'update', 'improve', '重构', '修改', '调整', '更新', '优化'],
  perf: ['perf', 'optm', 'opt', 'optimize', 'performance', '优化', '性能'],
  test: ['test', 'tests', '测试'],
  build: ['build', '构建', '打包'],
  ci: ['ci', 'ops'],
  chore: ['chore', 'config', 'misc', 'mod', 'update', 'del', 'remove', '配置', '杂项', '更新', '删除'],
  revert: ['revert', 'rollback', '回滚'],
};

const EMOJI_MAP: Record<string, string> = {
  feat: '✨',
  fix: '🐛',
  docs: '📝',
  style: '💄',
  refactor: '♻️',
  perf: '⚡',
  test: '✅',
  build: '📦',
  ci: '👷',
  chore: '🔧',
  revert: '⏪',
};

function readIfFile(filePath: string): string | null {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return fs.readFileSync(filePath, 'utf8');
    }
  } catch {
    // Ignore unreadable files.
  }
  return null;
}

/**
 * Extract markdown sections matching `sectionRe` while preserving child subheadings under a matched heading.
 */
function extractMarkdownSections(markdown: string, sectionRe: RegExp): string {
  const chunks = markdown.trim().split(/(?=^#{1,6}[ \t]+)/m);
  const kept: string[] = [];
  let activeBranchLevel: number | null = null;

  for (const chunk of chunks) {
    const headingMatch = chunk.match(/^(#{1,6})[ \t]+/);
    const level = headingMatch ? headingMatch[1].length : null;

    if (level !== null && activeBranchLevel !== null && level <= activeBranchLevel) {
      activeBranchLevel = null;
    }

    if (activeBranchLevel !== null) {
      kept.push(chunk);
      continue;
    }

    if (sectionRe.test(chunk)) {
      kept.push(chunk);
      if (level !== null) {
        activeBranchLevel = level;
      }
    }
  }

  return kept.join('\n\n').trim();
}

function extractCommitPreview(markdown: string): string {
  const sections = extractMarkdownSections(markdown, COMMIT_PREVIEW_HEADING_RE);
  if (sections) return sections;

  return markdown
    .split(/\r?\n/)
    .filter((line) => COMMIT_PREVIEW_LINE_RE.test(line))
    .join('\n')
    .trim();
}

/**
 * Extract commit-relevant sections from a markdown file, or return the whole file if concise.
 */
function extractRelevantRuleText(markdown: string): string {
  const trimmed = markdown.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 3000) return trimmed;

  const focused = extractMarkdownSections(trimmed, COMMIT_SECTION_RE);
  if (focused) {
    return focused.slice(0, 4000);
  }
  return trimmed.slice(0, 2500);
}

/**
 * Resolve the actual .git directory (handles standard repos and worktree/submodule .git files).
 */
function resolveGitDirSync(repoRoot: string): string | null {
  const dotGit = path.join(repoRoot, '.git');
  try {
    if (!fs.existsSync(dotGit)) return null;
    const st = fs.statSync(dotGit);
    if (st.isDirectory()) return dotGit;
    if (st.isFile()) {
      const content = fs.readFileSync(dotGit, 'utf8');
      const match = content.match(/^gitdir:\s*(.+)$/im);
      if (match) {
        return path.resolve(repoRoot, match[1].trim());
      }
    }
  } catch {
    // Ignore unreadable .git path.
  }
  return null;
}

function unquoteGitConfigValue(raw: string): string {
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1);
  } else {
    val = val.replace(/\s+[#;].*$/, '').trim();
  }
  return val;
}

/**
 * Synchronously read git's commit.template from .git/config if configured.
 */
function readGitCommitTemplateSync(repoRoot: string): { displayName: string; body: string } | null {
  const gitDir = resolveGitDirSync(repoRoot);
  if (!gitDir) return null;

  const configContent = readIfFile(path.join(gitDir, 'config'));
  if (!configContent) return null;

  const lines = configContent.split(/\r?\n/);
  let inCommitSection = false;
  let templateSetting: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) continue;
    const secMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (secMatch) {
      inCommitSection = secMatch[1].trim().toLowerCase() === 'commit';
      continue;
    }
    if (inCommitSection) {
      const kvMatch = trimmed.match(/^template\s*=\s*(.+)$/i);
      if (kvMatch) {
        templateSetting = unquoteGitConfigValue(kvMatch[1]);
        break;
      }
    }
  }

  if (!templateSetting) return null;

  const expanded =
    templateSetting === '~' || templateSetting.startsWith('~/')
      ? path.join(os.homedir(), templateSetting.slice(2))
      : templateSetting;
  const resolvedPath = path.isAbsolute(expanded)
    ? expanded
    : path.resolve(repoRoot, expanded);

  const rawTemplate = readIfFile(resolvedPath);
  if (!rawTemplate) return null;

  const cleanedLines = rawTemplate
    .split(/\r?\n/)
    .filter((l) => !l.trimStart().startsWith('#'));
  const body = cleanedLines.join('\n').trim();
  if (!body) return null;

  return { displayName: 'git:commit.template', body };
}

function normalizePlaceholderToken(rawToken: string): string | null {
  const token = rawToken.trim().toLowerCase();
  if (/^(?:emoji|gitmoji)$/.test(token)) return '<emoji>';
  if (/^(?:type|类型)$/.test(token)) return '<type>';
  if (/^(?:scope|模块|范围|module|optional\s+scope)$/.test(token)) return '<scope>';
  if (/^(?:ticket|issue|jira|task|id|单号|需求号|任务号|issue[_-]?id|ticket[_-]?id)$/.test(token)) {
    return '<ticket>';
  }
  if (/^(?:branch|分支)$/.test(token)) return '<branch>';
  if (
    /^(?:subject|description|summary|desc|title|msg|message|描述|说明|标题|摘要|简述|内容|简明(?:中文)?描述|提交说明|改动描述)$/.test(
      token,
    )
  ) {
    return '<subject>';
  }

  // Check slash/pipe-separated list of known types like feat/fix/docs or 新增|修复
  if (/[\/|]/.test(token)) {
    const parts = token
      .split(/\s*[\/|]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2 && parts.every((p) => KNOWN_TYPE_SET.has(p))) {
      return '<type>';
    }
  }

  return null;
}

function extractInlineTypesFromToken(rawToken: string): string[] {
  const trimmed = rawToken.trim();
  if (!/[\/|]/.test(trimmed)) return [];
  const parts = trimmed
    .split(/\s*[\/|]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2 && parts.every((p) => KNOWN_TYPE_SET.has(p.toLowerCase()))) {
    return parts;
  }
  return [];
}

/**
 * Normalize a single candidate template line into canonical placeholders (<type>, <scope>, <subject>, ...).
 * Returns null if the line is prose/example rather than a template.
 */
function normalizeTemplateLine(rawLine: string): { template: string; inlineTypes: string[] } | null {
  let line = rawLine.trim();
  if (!line || line.length > 90) return null;

  // Strip surrounding backticks or quotes.
  line = line.replace(/^[`"']+|[`"']+$/g, '').trim();
  if (!line || line.length > 90) return null;
  if (/[。！？]/.test(line) && !/^[【\[<]/.test(line)) return null;

  const inlineTypes: string[] = [];

  // 1. Optional scope idioms before normalizing general brackets.
  line = line
    .replace(/\[\s*(?:optional|可选)\s+(?:scope|模块|范围)\s*\]/gi, '(<scope>)')
    .replace(/\(\s*(?:optional|可选)\s+(?:scope|模块|范围)\s*\)/gi, '(<scope>)')
    .replace(/\[\s*\(\s*<?(?:scope|模块|范围)>?\s*\)\s*\]/gi, '(<scope>)')
    .replace(/<(?:optional[ _-])?scope>\?/gi, '(<scope>)')
    .replace(/\(scope\)\?/gi, '(<scope>)');

  // 2. Replace <...> and {...} placeholders.
  line = line.replace(/<([^<>\n]{1,35})>|\{([^{}\n]{1,35})\}/g, (full, a?: string, b?: string) => {
    const inner = (a ?? b ?? '').trim();
    inlineTypes.push(...extractInlineTypesFromToken(inner));
    return normalizePlaceholderToken(inner) ?? full;
  });

  // 3. Replace :emoji: / :gitmoji:
  line = line.replace(/:(emoji|gitmoji):/gi, '<emoji>');

  // 4. Replace 【...】 when inside is a placeholder or type enumeration (keep literal 【】).
  line = line.replace(/【([^【】\n]{1,35})】/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (/^<[a-z]+>$/.test(trimmed)) return full;
    inlineTypes.push(...extractInlineTypesFromToken(trimmed));
    const norm = normalizePlaceholderToken(trimmed);
    return norm ? `【${norm}】` : full;
  });

  // 5. Replace [...] when inside is a bare placeholder or type enumeration (keep literal []).
  line = line.replace(/\[([^\[\]\n]{1,35})\]/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (/^<[a-z]+>$/.test(trimmed)) return full;
    inlineTypes.push(...extractInlineTypesFromToken(trimmed));
    const norm = normalizePlaceholderToken(trimmed);
    return norm ? `[${norm}]` : full;
  });

  // 6. Replace bare English placeholder words not already inside <...>.
  line = line
    .replace(/(?<![<\w])(emoji|gitmoji)(?![>\w])/gi, '<emoji>')
    .replace(/(?<![<\w])(type)(?![>\w])/gi, '<type>')
    .replace(/(?<![<\w])(scope)(?![>\w])/gi, '<scope>')
    .replace(/(?<![<\w])(ticket|issue_id|ticket_id)(?![>\w])/gi, '<ticket>')
    .replace(
      /(?<![<\w])(subject|description|summary|desc|title|msg|message)(?![>\w])/gi,
      '<subject>',
    );

  // 7. Replace bare Chinese placeholder words only if template already carries structural markers.
  if (/<(?:emoji|type|scope|ticket|branch|subject)>/.test(line)) {
    line = line
      .replace(
        /(?<!<)(简明(?:中文)?描述|提交说明|改动描述|描述|说明|标题|摘要|简述|内容)(?!>)/g,
        '<subject>',
      )
      .replace(/(?<!<)(类型)(?!>)/g, '<type>')
      .replace(/(?<!<)(模块|范围)(?!>)/g, '<scope>')
      .replace(/(?<!<)(需求号|任务号|单号)(?!>)/g, '<ticket>')
      .replace(/(?<!<)(分支)(?!>)/g, '<branch>');
  }

  line = line.replace(/ {2,}/g, ' ').trim();

  const hasSubject = line.includes('<subject>');
  const hasPrefixSlot = /<(?:type|scope|emoji|ticket|branch)>/.test(line);
  if (!hasSubject || !hasPrefixSlot) return null;

  // Reject prose sentences or legend lines that happened to include placeholders.
  if (/(?:例如|比如|譬如|\be\.g\.|\bi\.e\.|必填|选填|不能为空|说明如下)/i.test(line)) return null;
  if (/[,，、；]/.test(line)) return null;
  const strippedPlaceholders = line.replace(/<(?:emoji|type|scope|ticket|branch|subject)>/g, '');
  const proseWords = strippedPlaceholders.match(/[a-zA-Z]{3,}/g) ?? [];
  if (proseWords.length > 2) return null;
  const cjkChars = strippedPlaceholders.match(/[\u4e00-\u9fa5]/g) ?? [];
  if (cjkChars.length > 2) return null;

  return { template: line, inlineTypes };
}

function isStandardConventionalTemplate(template: string): boolean {
  return template === '<type>(<scope>): <subject>' || template === '<type>: <subject>';
}

function isStandardGitmojiTemplate(template: string): boolean {
  return template === '<emoji> <subject>';
}

function isStandardGitmojiConventionalTemplate(template: string): boolean {
  return (
    template === '<emoji> <type>(<scope>): <subject>' ||
    template === '<emoji> <type>: <subject>'
  );
}

function extractCandidateTemplate(
  focusedText: string,
  commitTemplateBody?: string,
): { template?: string; inlineTypes: string[] } {
  const candidates: Array<{ line: string; priority: number }> = [];

  if (commitTemplateBody) {
    const firstNonEmpty = commitTemplateBody
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 0);
    if (firstNonEmpty) {
      candidates.push({ line: firstNonEmpty, priority: 3 });
    }
  }

  // Extract fenced code block headers.
  const fencedRe = /```[^\n]*\r?\n([\s\S]*?)```/g;
  for (const match of focusedText.matchAll(fencedRe)) {
    const blockStart = match.index ?? 0;
    const prefixContext = focusedText.slice(Math.max(0, blockStart - 60), blockStart);
    if (/(?:不要|禁止|避免|错误|反例|instead\s+of|do\s+not|don't|bad|wrong)\s*[:：]?\s*$/i.test(prefixContext)) {
      continue;
    }
    const lines = match[1]
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('//'));
    if (lines.length > 0) {
      candidates.push({ line: lines[0], priority: 2 });
    }
  }

  // Extract explicit label lines and inline code spans line-by-line.
  const textLines = focusedText.split(/\r?\n/);
  for (const rawLine of textLines) {
    const trimmed = rawLine.trim().replace(/^[-*+]\s+/, '').replace(/^\d+\.\s+/, '');

    const labelMatch = trimmed.match(
      /^(?:commit\s*)?(?:格式|模板|format|template|header|首行(?:格式)?)\s*[:：]\s*(.+)$/i,
    );
    if (labelMatch) {
      const idx = trimmed.indexOf(labelMatch[1]);
      const prefix = trimmed.slice(0, idx);
      if (!/(?:不要|禁止|不使用|不用|not\s+)/i.test(prefix)) {
        candidates.push({ line: labelMatch[1], priority: 4 });
      }
    }

    for (const span of trimmed.matchAll(/`([^`\n]{4,90})`/g)) {
      const spanStart = span.index ?? 0;
      const before = trimmed.slice(Math.max(0, spanStart - 18), spanStart);
      if (/(?:不要|禁止|不使用|不用|而非|instead\s+of|not\s+)$/i.test(before)) {
        continue;
      }
      candidates.push({ line: span[1], priority: 1 });
    }

    // Standalone bracket/placeholder line fallback.
    if (/^(?:[<【\[]|type\s*[:(])/i.test(trimmed)) {
      candidates.push({ line: trimmed, priority: 0 });
    }
  }

  let best: { template: string; inlineTypes: string[]; score: number } | null = null;
  for (const cand of candidates) {
    const normalized = normalizeTemplateLine(cand.line);
    if (!normalized) continue;
    const isCustom =
      !isStandardConventionalTemplate(normalized.template) &&
      !isStandardGitmojiTemplate(normalized.template) &&
      !isStandardGitmojiConventionalTemplate(normalized.template);
    const score = cand.priority * 10 + (isCustom ? 3 : 0);
    if (!best || score > best.score) {
      best = {
        template: normalized.template,
        inlineTypes: normalized.inlineTypes,
        score,
      };
    }
  }

  return best
    ? { template: best.template, inlineTypes: best.inlineTypes }
    : { inlineTypes: [] };
}

function extractAllowedTypes(focusedText: string, inlineTypes: string[]): string[] | undefined {
  const found = new Map<string, string>();
  const addType = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (!KNOWN_TYPE_SET.has(lower)) return;
    if (!found.has(lower)) {
      found.set(lower, trimmed);
    }
  };

  for (const t of inlineTypes) {
    addType(t);
  }

  const lines = focusedText.split(/\r?\n/);
  for (const line of lines) {
    // 1. Inline code tokens matching known types: `feat`, `FEAT`, `新增`
    for (const m of line.matchAll(/`([a-zA-Z\u4e00-\u9fa5]{2,12})`/g)) {
      addType(m[1]);
    }

    // 2. Slash / pipe / pause / comma lists of >= 2 known types
    const enumSegments = line.match(
      /(?:[a-zA-Z]{2,10}(?:\s*[\/|、,，]\s*[a-zA-Z]{2,10})+|[\u4e00-\u9fa5]{2}(?:\s*[\/|、]\s*[\u4e00-\u9fa5]{2})+)/g,
    );
    if (enumSegments) {
      for (const seg of enumSegments) {
        const items = seg.split(/\s*[\/|、,，]\s*/).map((s) => s.trim());
        const matched = items.filter((it) => KNOWN_TYPE_SET.has(it.toLowerCase()));
        if (matched.length >= 2 && matched.length === items.length) {
          for (const it of matched) addType(it);
        }
      }
    }

    // 3. List items or table cells starting with a known type
    const bulletMatch = line.match(
      /^\s*(?:[-*+]|\|)\s*\*{0,2}[`【\[]?([a-zA-Z]{2,10}|[\u4e00-\u9fa5]{2,4})[`】\]]?\*{0,2}\s*(?:[:：\-–—|]|$)/,
    );
    if (bulletMatch) {
      addType(bulletMatch[1]);
    }
  }

  const values = Array.from(found.values());
  return values.length >= 2 ? values : undefined;
}

/**
 * Parse structured commit format constraints from commit-focused rules and git commit.template.
 */
export function parseCommitFormat(
  focusedText: string,
  commitTemplateBody?: string,
): CommitFormatSpec {
  const { template, inlineTypes } = extractCandidateTemplate(focusedText, commitTemplateBody);
  const allowedTypes = extractAllowedTypes(focusedText, inlineTypes);

  // Scope mode detection.
  const forbidScopeRe =
    /不需要\s*scope|省略\s*scope|禁止\s*scope|不带\s*scope|无需\s*scope|不写\s*scope|omit\s+scope|no\s+scope|without\s+scope|do\s+not\s+use\s+scope/i;
  const requireScopeRe =
    /必须[^\n]{0,8}scope|必填[^\n]{0,8}scope|必选[^\n]{0,8}scope|scope[^\n]{0,8}必填|scope[^\n]{0,8}必选|scope\s+is\s+required|always\s+include\s+scope|must\s+(?:include|have|specify)\s+(?:a\s+)?scope/i;
  const optionalScopeRe = /scope\s*(?:可选|可省略|非必填)|optional\s+scope/i;

  let scopeMode: CommitFormatSpec['scopeMode'] = 'optional';
  if (
    forbidScopeRe.test(focusedText) ||
    (template && /<(?:type|emoji)>/.test(template) && !template.includes('<scope>'))
  ) {
    scopeMode = 'forbidden';
  } else if (
    requireScopeRe.test(focusedText) ||
    (template &&
      template.includes('<scope>') &&
      !optionalScopeRe.test(focusedText) &&
      (!template.includes('<type>') || /[\[【]<scope>[\]】]/.test(template)))
  ) {
    scopeMode = 'required';
  }

  // Body mode detection.
  const singleLineRe =
    /单行|single[- ]?line|不要[^\n]{0,6}(?:body|正文)|不需要[^\n]{0,6}(?:body|正文)|仅[^\n]{0,4}一行|one[- ]?line|no\s+body/i;
  const bodyMode: CommitFormatSpec['bodyMode'] = singleLineRe.test(focusedText)
    ? 'single-line'
    : 'auto';

  // Max length detection.
  let subjectMaxLength: number | undefined;
  const maxLenMatch =
    focusedText.match(
      /(?:首行|标题|subject|summary|description|描述|commit(?:\s+message)?)[^\n]{0,20}(?:不超过|最多|限制在?|<=|max(?:imum)?(?:\s+length)?|limit(?:\s+to)?)\s*(\d{2,3})\s*(?:个?字|字符|chars?|characters?)?/i,
    ) ??
    focusedText.match(
      /(?:不超过|最多|<=|max(?:imum)?|limit)\s*(\d{2,3})\s*(?:个?字|字符|chars?|characters?)/i,
    );
  if (maxLenMatch) {
    const parsed = Number.parseInt(maxLenMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 20 && parsed <= 120) {
      subjectMaxLength = parsed;
    }
  }

  const lowercaseSubject =
    /首字母小写|lowercase\s+subject|subject[^\n]{0,12}lowercase|start\s+with\s+lowercase/i.test(
      focusedText,
    );

  const requirePeriod = /必须[^\n]{0,6}句号|end\s+with\s+(?:a\s+)?period/i.test(focusedText);

  return {
    ...(template ? { template } : {}),
    ...(allowedTypes ? { allowedTypes } : {}),
    scopeMode,
    bodyMode,
    ...(subjectMaxLength ? { subjectMaxLength } : {}),
    ...(lowercaseSubject ? { lowercaseSubject } : {}),
    noTrailingPeriod: !requirePeriod,
  };
}

const HISTORY_MERGE_SUBJECT_RE = /^Merge\s+(?:branch|pull request|remote-tracking branch|tag)\b/i;
const HISTORY_GITMOJI_CONVENTIONAL_RE =
  /^(\p{Extended_Pictographic}\uFE0F?)\s+([a-zA-Z]{2,12})(?:\(([^)\r\n]{1,30})\))?!?:\s+(.+)$/u;
const HISTORY_CONVENTIONAL_RE = /^([a-zA-Z]{2,12})(?:\(([^)\r\n]{1,30})\))?!?:\s+(.+)$/;
const HISTORY_GITMOJI_RE = /^(\p{Extended_Pictographic}\uFE0F?)\s+(.+)$/u;
const HISTORY_BRACKET_EN_RE = /^\[([^\[\]\r\n]{1,20})\]\s+(.+)$/;
const HISTORY_BRACKET_ZH_RE = /^【([^【】\r\n]{1,20})】\s*(.+)$/;
const HISTORY_TICKET_TAG_RE = /^(?:[A-Z][A-Z0-9]{1,9}-\d+|#\d+)$/;

function stripHistoryBody(rawBody: string): string {
  const cleanedLines = rawBody
    .split(/\r?\n/)
    .filter((line) => !/^\s*Antigravity-Session:\s*/i.test(line));
  while (cleanedLines.length > 0 && !cleanedLines[0].trim()) cleanedLines.shift();
  while (cleanedLines.length > 0 && !cleanedLines[cleanedLines.length - 1].trim()) cleanedLines.pop();
  if (cleanedLines.length === 0) return '';

  const limitedLines = cleanedLines.slice(0, MAX_HISTORY_BODY_LINES);
  let text = limitedLines.join('\n').trim();
  const truncatedByLines = cleanedLines.length > MAX_HISTORY_BODY_LINES;
  if (text.length > MAX_HISTORY_BODY_CHARS) {
    text = `${text.slice(0, MAX_HISTORY_BODY_CHARS).trimEnd()}...`;
  } else if (truncatedByLines) {
    text = `${text}\n...`;
  }
  return text;
}

function selectReferenceCommits(recentCommits: CommitLogEntry[]): Array<{ subject: string; body: string }> {
  const nonEmpty = recentCommits
    .map((entry) => ({
      subject: (entry.subject ?? '').trim(),
      body: stripHistoryBody(entry.body ?? ''),
      isMerge: (entry.parents?.length ?? 0) > 1 || HISTORY_MERGE_SUBJECT_RE.test((entry.subject ?? '').trim()),
    }))
    .filter((entry) => entry.subject.length > 0);

  const nonMerge = nonEmpty.filter((entry) => !entry.isMerge);
  const pool = nonMerge.length > 0 ? nonMerge : nonEmpty;
  return pool.slice(0, MAX_HISTORY_REFERENCE_COMMITS).map(({ subject, body }) => ({ subject, body }));
}

function formatReferenceCommits(samples: Array<{ subject: string; body: string }>): { text: string; count: number } {
  const blocks: string[] = [];
  let totalChars = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    const indentedBody = sample.body
      ? sample.body
          .split(/\r?\n/)
          .map((line) => `   ${line}`)
          .join('\n')
      : '';
    const block = indentedBody ? `${i + 1}. ${sample.subject}\n${indentedBody}` : `${i + 1}. ${sample.subject}`;
    if (blocks.length > 0 && totalChars + block.length + 1 > MAX_HISTORY_EXCERPT_CHARS) {
      break;
    }
    blocks.push(block);
    totalChars += block.length + 1;
  }

  return { text: blocks.join('\n'), count: blocks.length };
}

function sortedByFrequency(values: string[]): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const raw of values) {
    const key = raw.toLowerCase();
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { label: raw, count: 1 });
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .map((item) => item.label);
}

/**
 * Infer commit message style and build reference rule info from recent repository commits.
 */
export function describeHistoryCommitRules(recentCommits: CommitLogEntry[]): CommitRuleInfo {
  const samples = selectReferenceCommits(recentCommits);
  if (samples.length === 0) {
    return {
      sourceFiles: [],
      source: 'history',
      rawExcerpt: `当前仓库暂无历史提交记录，回退使用默认规则：${DEFAULT_COMMIT_RULES_TEXT}`,
      previewExcerpt: '',
      detectedStyle: 'conventional',
      language: 'auto',
      allowSessionTrailer: true,
      hints: ['当前仓库暂无历史提交，默认使用 Conventional Commits 规范'],
      parsedFormat: {
        scopeMode: 'optional',
        bodyMode: 'auto',
        noTrailingPeriod: true,
      },
    };
  }

  type PatternKind = 'gitmoji-conventional' | 'conventional' | 'gitmoji' | 'bracket-en' | 'bracket-zh' | 'freeform';
  interface ClassifiedSample {
    kind: PatternKind;
    tag?: string;
    scope?: string;
    subjectText: string;
  }

  const classified: ClassifiedSample[] = samples.map(({ subject }) => {
    const gitmojiConv = subject.match(HISTORY_GITMOJI_CONVENTIONAL_RE);
    if (gitmojiConv && (KNOWN_TYPE_SET.has(gitmojiConv[2].toLowerCase()) || Boolean(gitmojiConv[3]))) {
      return {
        kind: 'gitmoji-conventional',
        tag: gitmojiConv[2],
        scope: gitmojiConv[3],
        subjectText: gitmojiConv[4].trim(),
      };
    }

    const conv = subject.match(HISTORY_CONVENTIONAL_RE);
    if (conv && (KNOWN_TYPE_SET.has(conv[1].toLowerCase()) || Boolean(conv[2]))) {
      return {
        kind: 'conventional',
        tag: conv[1],
        scope: conv[2],
        subjectText: conv[3].trim(),
      };
    }

    const gitmoji = subject.match(HISTORY_GITMOJI_RE);
    if (gitmoji) {
      return {
        kind: 'gitmoji',
        subjectText: gitmoji[2].trim(),
      };
    }

    const bracketEn = subject.match(HISTORY_BRACKET_EN_RE);
    if (bracketEn) {
      return {
        kind: 'bracket-en',
        tag: bracketEn[1].trim(),
        subjectText: bracketEn[2].trim(),
      };
    }

    const bracketZh = subject.match(HISTORY_BRACKET_ZH_RE);
    if (bracketZh) {
      return {
        kind: 'bracket-zh',
        tag: bracketZh[1].trim(),
        subjectText: bracketZh[2].trim(),
      };
    }

    return { kind: 'freeform', subjectText: subject };
  });

  const styleCounts = new Map<PatternKind, number>();
  for (const item of classified) {
    styleCounts.set(item.kind, (styleCounts.get(item.kind) ?? 0) + 1);
  }

  let dominant: PatternKind = 'freeform';
  let bestCount = 0;
  for (const kind of ['gitmoji-conventional', 'conventional', 'gitmoji', 'bracket-en', 'bracket-zh'] as const) {
    const count = styleCounts.get(kind) ?? 0;
    if (count > bestCount) {
      bestCount = count;
      dominant = kind;
    }
  }
  const hasDominantPattern =
    bestCount > 0 && (samples.length === 1 || (bestCount >= 2 && bestCount / samples.length >= 0.4));
  const winningKind: PatternKind = hasDominantPattern ? dominant : 'freeform';
  const matched = classified.filter((item) => item.kind === winningKind);

  const zhCount = classified.filter((item) => /[\u4e00-\u9fa5]/.test(item.subjectText)).length;
  const enCount = classified.filter(
    (item) => !/[\u4e00-\u9fa5]/.test(item.subjectText) && /[a-zA-Z]/.test(item.subjectText),
  ).length;
  const language: CommitRuleInfo['language'] =
    zhCount / samples.length >= 0.5 ? 'zh' : zhCount === 0 && enCount > 0 ? 'en' : 'auto';

  const withBodyCount = samples.filter((s) => s.body.length > 0).length;
  const bodyMode: CommitFormatSpec['bodyMode'] =
    samples.length >= 3 && withBodyCount === 0 ? 'single-line' : 'auto';

  const enSubjects = classified
    .map((item) => item.subjectText)
    .filter((text) => /^[a-zA-Z]/.test(text));
  const lowercaseSubject =
    language === 'en' && enSubjects.length >= 2 && enSubjects.every((text) => /^[a-z]/.test(text));

  let detectedStyle: CommitRuleInfo['detectedStyle'] = 'freeform';
  let template: string | undefined;
  let scopeMode: CommitFormatSpec['scopeMode'] = 'optional';
  let allowedTypes: string[] | undefined;

  if (winningKind === 'conventional' || winningKind === 'gitmoji-conventional') {
    detectedStyle = winningKind;
    const withScope = matched.filter((item) => Boolean(item.scope)).length;
    const prefix = winningKind === 'gitmoji-conventional' ? '<emoji> ' : '';
    if (matched.length >= 2 && withScope === 0) {
      scopeMode = 'forbidden';
      template = `${prefix}<type>: <subject>`;
    } else {
      scopeMode = 'optional';
      template = `${prefix}<type>(<scope>): <subject>`;
    }
  } else if (winningKind === 'gitmoji') {
    detectedStyle = 'gitmoji';
    scopeMode = 'forbidden';
    template = '<emoji> <subject>';
  } else if (winningKind === 'bracket-en' || winningKind === 'bracket-zh') {
    detectedStyle = 'custom';
    const open = winningKind === 'bracket-en' ? '[' : '【';
    const close = winningKind === 'bracket-en' ? ']' : '】';
    const sep = winningKind === 'bracket-en' ? ' ' : '';
    const tags = matched.map((item) => item.tag).filter((t): t is string => Boolean(t));
    const allTickets = tags.length > 0 && tags.every((t) => HISTORY_TICKET_TAG_RE.test(t));
    const hasKnownTypeTag = tags.some((t) => KNOWN_TYPE_SET.has(t.toLowerCase()));

    if (allTickets) {
      scopeMode = 'forbidden';
      template = `${open}<ticket>${close}${sep}<subject>`;
    } else if (hasKnownTypeTag) {
      scopeMode = 'forbidden';
      template = `${open}<type>${close}${sep}<subject>`;
      const uniqueTypes = sortedByFrequency(tags.filter((t) => KNOWN_TYPE_SET.has(t.toLowerCase())));
      if (uniqueTypes.length >= 2) {
        allowedTypes = uniqueTypes;
      }
    } else {
      scopeMode = 'required';
      template = `${open}<scope>${close}${sep}<subject>`;
    }
  } else {
    detectedStyle = 'freeform';
    scopeMode = 'forbidden';
  }

  const parsedFormat: CommitFormatSpec = {
    ...(template ? { template } : {}),
    ...(allowedTypes ? { allowedTypes } : {}),
    scopeMode,
    bodyMode,
    ...(lowercaseSubject ? { lowercaseSubject } : {}),
    noTrailingPeriod: true,
  };

  const { text: formattedSamples, count: usedCount } = formatReferenceCommits(samples);
  const rawExcerpt = [
    `参考当前仓库最近 ${usedCount} 条历史提交的格式、前缀/标签、语言、单行/多行排版与颗粒度生成提交信息（不要复制历史提交的旧内容或 Antigravity-Session 溯源标记）：`,
    '',
    formattedSamples,
  ].join('\n');

  const previewExcerpt = formattedSamples;

  const hints: string[] = [`参考最近 ${usedCount} 条历史提交`];
  if (parsedFormat.template) {
    hints.push(`推测模板：${parsedFormat.template}`);
  } else if (detectedStyle === 'freeform') {
    hints.push('风格：自由格式');
  }
  if (allowedTypes && allowedTypes.length > 0) {
    hints.push(`常见标签：${allowedTypes.slice(0, 5).join('/')}`);
  }
  if (bodyMode === 'single-line') {
    hints.push('仅单行');
  }
  if (language === 'zh') {
    hints.push('语言偏好：简体中文');
  } else if (language === 'en') {
    hints.push('语言偏好：English');
  }

  return {
    sourceFiles: [],
    source: 'history',
    rawExcerpt,
    previewExcerpt,
    detectedStyle,
    language,
    allowSessionTrailer: true,
    hints,
    parsedFormat,
  };
}

export function resolveCommitRules(
  repoRoot: string | null,
  targetFiles: string[],
  prefs: UserPrefs,
  recentCommits?: CommitLogEntry[],
): CommitRuleInfo {
  const source = getCommitRuleSource(prefs);
  const custom = prefs.customCommitRules?.trim();
  if (source === 'global' && custom) {
    return describeCommitRules({
      sourceFiles: [],
      combined: custom,
      focusedText: custom,
      previewExcerpt: custom,
      source: 'global',
    });
  }

  if (source === 'project' && repoRoot) return discoverCommitRules(repoRoot, targetFiles);

  if (source === 'history') return describeHistoryCommitRules(recentCommits ?? []);

  return describeCommitRules({
    sourceFiles: [],
    combined: DEFAULT_COMMIT_RULES_TEXT,
    focusedText: DEFAULT_COMMIT_RULES_TEXT,
    previewExcerpt: DEFAULT_COMMIT_RULES_TEXT,
    source: 'default',
  });
}

/** Walk from the target directories up to the root for project rules and git commit.template. */
export function discoverCommitRules(repoRoot: string, targetFiles: string[] = []): CommitRuleInfo {
  const realRoot = fs.existsSync(repoRoot) ? fs.realpathSync(repoRoot) : path.resolve(repoRoot);
  const candidateDirs: string[] = [];
  const seenDirs = new Set<string>();

  const addAncestorDirs = (startDir: string) => {
    let cur = path.resolve(startDir);
    while (true) {
      if (!seenDirs.has(cur)) {
        seenDirs.add(cur);
        candidateDirs.push(cur);
      }
      if (cur === realRoot) break;
      const parent = path.dirname(cur);
      if (parent === cur || !parent.startsWith(realRoot)) break;
      cur = parent;
    }
  };

  if (targetFiles.length > 0) {
    for (const f of targetFiles) {
      const abs = path.isAbsolute(f) ? path.resolve(f) : path.resolve(realRoot, f);
      addAncestorDirs(path.dirname(abs));
    }
  }
  addAncestorDirs(realRoot);

  // Order from repoRoot down to specific directories so project-wide rules come first, local overrides after.
  const orderedDirs = candidateDirs.reverse();

  const sourceFiles: string[] = [];
  const excerptChunks: string[] = [];
  const previewChunks: string[] = [];
  const focusedChunks: string[] = [];
  const seenFiles = new Set<string>();

  const collectFile = (absPath: string, opts: { requireCommitKeyword?: boolean } = {}) => {
    if (seenFiles.has(absPath)) return;
    const content = readIfFile(absPath);
    if (!content) return;
    if (opts.requireCommitKeyword && !COMMIT_FOCUS_RE.test(content)) {
      return;
    }
    seenFiles.add(absPath);
    const rel = path.relative(realRoot, absPath).replace(/\\/g, '/') || path.basename(absPath);
    sourceFiles.push(rel);

    const extracted = extractRelevantRuleText(content);
    if (extracted) {
      excerptChunks.push(`### [${rel}]\n${extracted}`);
    }
    const preview = extractCommitPreview(content);
    if (preview) {
      previewChunks.push(`### [${rel}]\n${preview}`);
    }
    const focused = extractMarkdownSections(content, COMMIT_FOCUS_RE);
    if (focused) {
      focusedChunks.push(focused);
    }
  };

  for (const dir of orderedDirs) {
    for (const fileName of RULE_FILE_NAMES) {
      collectFile(path.join(dir, fileName));
    }
    for (const { parts, exts } of RULE_SUBDIRS) {
      const rulesDir = path.join(dir, ...parts);
      try {
        if (fs.existsSync(rulesDir) && fs.statSync(rulesDir).isDirectory()) {
          const files = fs
            .readdirSync(rulesDir)
            .filter((name) => exts.some((ext) => name.endsWith(ext)))
            .sort();
          for (const name of files) {
            collectFile(path.join(rulesDir, name));
          }
        }
      } catch {
        // Ignore unreadable rules folder.
      }
    }
  }

  // Extra repo-root conventions.
  collectFile(path.join(realRoot, '.cursorrules'));
  collectFile(path.join(realRoot, '.github', 'COMMIT_CONVENTION.md'));
  collectFile(path.join(realRoot, 'CONTRIBUTING.md'), { requireCommitKeyword: true });

  // Native git commit.template.
  const gitTemplate = readGitCommitTemplateSync(realRoot);
  if (gitTemplate) {
    sourceFiles.push(gitTemplate.displayName);
    const templateExcerpt = `### [${gitTemplate.displayName}]\n${gitTemplate.body}`;
    excerptChunks.push(templateExcerpt);
    previewChunks.push(templateExcerpt);
  }

  const combined = excerptChunks.join('\n\n').slice(0, MAX_RULE_EXCERPT_CHARS);
  const focusedText = focusedChunks.length > 0 ? focusedChunks.join('\n\n') : combined;
  return describeCommitRules({
    sourceFiles,
    combined,
    focusedText,
    previewExcerpt: previewChunks.join('\n\n').slice(0, MAX_RULE_EXCERPT_CHARS),
    templateBody: gitTemplate?.body,
    source: 'project',
  });
}

function describeCommitRules({
  sourceFiles, combined, focusedText, previewExcerpt, templateBody, source,
}: {
  sourceFiles: string[];
  combined: string;
  focusedText: string;
  previewExcerpt: string;
  templateBody?: string;
  source: NonNullable<CommitRuleInfo['source']>;
}): CommitRuleInfo {
  const isCustom = source === 'global';
  const parsedFormat = parseCommitFormat(focusedText, templateBody);

  // Detect style and language conventions from commit-focused text (fallback to combined).
  const hasGitmoji = /gitmoji|✨|🐛|📝|♻️|🔧/i.test(focusedText) || Boolean(parsedFormat.template?.includes('<emoji>'));
  const hasConventional =
    /conventional\s*commits?|feat\s*[:/(]|fix\s*[:/(]|type\(scope\)|<type>|<scope>/i.test(focusedText) ||
    (!isCustom && sourceFiles.length === 0);

  let detectedStyle: CommitRuleInfo['detectedStyle'] = 'conventional';
  const tpl = parsedFormat.template;
  if (
    tpl &&
    !isStandardConventionalTemplate(tpl) &&
    !isStandardGitmojiTemplate(tpl) &&
    !isStandardGitmojiConventionalTemplate(tpl)
  ) {
    detectedStyle = 'custom';
  } else if (
    (tpl && isStandardGitmojiConventionalTemplate(tpl)) ||
    (hasGitmoji && /conventional/i.test(focusedText) && /<type>|type\(scope\)|feat\s*[:/(]/i.test(focusedText))
  ) {
    detectedStyle = 'gitmoji-conventional';
  } else if (hasGitmoji && !/conventional/i.test(focusedText)) {
    detectedStyle = 'gitmoji';
  } else if (/freeform|自由格式|不强制.*conventional/i.test(focusedText)) {
    detectedStyle = 'freeform';
  } else if (!hasConventional && (isCustom || sourceFiles.length > 0) && /commit/i.test(focusedText)) {
    detectedStyle = 'freeform';
  }

  const detectLanguage = (text: string): CommitRuleInfo['language'] => {
    if (
      /中文|简体中文|Chinese|zh-CN/i.test(text) &&
      !/commit.*english|英文.*commit|always.*english|must\s+be\s+english/i.test(text)
    ) {
      return 'zh';
    }
    if (/commit.*english|in\s+english|英文.*提交|使用英文|用英文|must\s+be\s+english|english\s+only/i.test(text)) {
      return 'en';
    }
    return 'auto';
  };

  let language = detectLanguage(focusedText);
  if (language === 'auto' && focusedText !== combined) {
    language = detectLanguage(combined);
  }

  const forbidTrailer = /no\s+trailer|禁止.*trailer|do\s+not\s+add.*Antigravity-Session/i.test(combined) ||
    (isCustom && /(?:禁止|不要|不附带|不添加|禁用)\s*(?:添加|附带)?\s*(?:溯源标记|Antigravity-Session)/i.test(combined));

  const hints: string[] = [];
  if (isCustom) {
    hints.push('使用全局提交规则');
  } else if (source === 'default') {
    hints.push('使用默认提交规则');
  } else if (sourceFiles.length === 0) {
    hints.push('项目未发现提交规范文件，默认使用 Conventional Commits 规范');
  } else {
    hints.push(`已读取规则文件：${sourceFiles.join(', ')}`);
  }

  if (parsedFormat.template) {
    hints.push(`模板：${parsedFormat.template}`);
  } else if (detectedStyle === 'conventional') {
    hints.push('格式：type(scope): subject');
  } else if (detectedStyle === 'gitmoji-conventional') {
    hints.push('格式：emoji type(scope): subject');
  } else if (detectedStyle === 'gitmoji') {
    hints.push('格式：支持 Gitmoji 前缀');
  }

  if (parsedFormat.allowedTypes && parsedFormat.allowedTypes.length > 0) {
    const preview = parsedFormat.allowedTypes.slice(0, 5).join('/');
    const suffix = parsedFormat.allowedTypes.length > 5 ? '...' : '';
    hints.push(`类型(${parsedFormat.allowedTypes.length})：${preview}${suffix}`);
  }
  if (parsedFormat.scopeMode === 'forbidden') {
    hints.push('Scope：无');
  } else if (parsedFormat.scopeMode === 'required') {
    hints.push('Scope：必填');
  }
  if (parsedFormat.bodyMode === 'single-line') {
    hints.push('仅单行');
  }
  if (parsedFormat.subjectMaxLength) {
    hints.push(`首行 ≤ ${parsedFormat.subjectMaxLength} 字`);
  }

  if (language === 'zh') {
    hints.push('语言偏好：简体中文');
  } else if (language === 'en') {
    hints.push('语言偏好：English');
  }

  return {
    sourceFiles,
    source,
    rawExcerpt: combined,
    previewExcerpt,
    detectedStyle,
    language,
    allowSessionTrailer: !forbidTrailer,
    hints,
    parsedFormat,
  };
}

function inferConventionalType(
  files: GitFileEntry[],
  sessionContext?: { title?: string; userInput?: string },
): string {
  const ctxText = `${sessionContext?.title ?? ''} ${sessionContext?.userInput ?? ''}`.trim();
  if (ctxText) {
    if (/\b(fix|bug|hotfix|patch|repair|resolve|crash|error)\b|修复|解决|修正|bug|崩溃|报错|故障|异常/i.test(ctxText)) {
      return 'fix';
    }
    if (/\b(perf|optimize|optimization|speed|latency)\b|性能|优化|提速|加速/i.test(ctxText)) {
      return 'perf';
    }
    if (/\b(revert|rollback)\b|回滚|撤销提交/i.test(ctxText)) {
      return 'revert';
    }
    if (/\b(test|spec|vitest|jest)\b|测试|单测|用例/i.test(ctxText)) {
      return 'test';
    }
    if (/\b(docs?|readme|changelog)\b|文档|说明/i.test(ctxText)) {
      return 'docs';
    }
    if (/\b(style|lint|format|prettier|eslint)\b|样式|排版/i.test(ctxText)) {
      return 'style';
    }
    if (/\b(refactor|cleanup|simplify|restructure)\b|重构|整理|抽离|简化/i.test(ctxText)) {
      return 'refactor';
    }
    if (/\b(build|bundle|compile|deps)\b|构建|打包|依赖/i.test(ctxText)) {
      return 'build';
    }
  }

  if (files.length === 0) return 'chore';
  const paths = files.map((f) => f.path.toLowerCase());

  if (paths.every((p) => p.endsWith('.md') || p.startsWith('docs/') || p.includes('/docs/'))) {
    return 'docs';
  }
  if (
    paths.every(
      (p) =>
        p.startsWith('test/') ||
        p.startsWith('tests/') ||
        p.includes('.test.') ||
        p.includes('.spec.'),
    )
  ) {
    return 'test';
  }
  if (paths.every((p) => p.endsWith('.css') || p.endsWith('.scss') || p.endsWith('.less'))) {
    return 'style';
  }
  if (paths.every((p) => p.startsWith('.github/workflows/'))) {
    return 'ci';
  }
  if (
    paths.every(
      (p) =>
        p === 'package.json' ||
        p === 'package-lock.json' ||
        p.endsWith('.config.ts') ||
        p.endsWith('.config.js') ||
        p.startsWith('.github/') ||
        p === '.gitignore',
    )
  ) {
    return 'chore';
  }

  if (
    ctxText &&
    /\b(feat|feature|add|implement|support|create|introduce|upgrade)\b|新增|添加|支持|实现|开发|升级|接入|增加/i.test(
      ctxText,
    )
  ) {
    return 'feat';
  }

  const hasNewSource = files.some((f) => f.untracked || f.indexStatus === 'A');
  if (hasNewSource) return 'feat';

  return 'refactor';
}

function mapTypeToAllowed(stdType: string, allowedTypes?: string[]): string {
  if (!allowedTypes || allowedTypes.length === 0) return stdType;

  const exact = allowedTypes.find((t) => t.toLowerCase() === stdType.toLowerCase());
  if (exact) return exact;

  const candidates = TYPE_SYNONYMS[stdType] ?? [];
  for (const syn of candidates) {
    const matched = allowedTypes.find((t) => t.toLowerCase() === syn.toLowerCase());
    if (matched) return matched;
  }

  return allowedTypes[0];
}

function extractScopeSlug(filePath: string): string {
  const parts = filePath.split('/');
  if (parts.length <= 1) return '';
  if (parts[0] === 'Assets' && parts[1] === 'Scripts' && parts.length >= 4) {
    return parts[2];
  }
  if ((parts[0] === 'src' || parts[0] === 'packages' || parts[0] === 'apps') && parts.length >= 3) {
    return parts[1];
  }
  return parts[0];
}

function inferScope(
  files: GitFileEntry[],
  scopeMode: CommitFormatSpec['scopeMode'] = 'optional',
): string | undefined {
  if (scopeMode === 'forbidden') return undefined;
  if (files.length === 0) return scopeMode === 'required' ? 'core' : undefined;

  const validRe = /^[a-zA-Z0-9_-]+$/;
  const counts = new Map<string, number>();
  for (const f of files) {
    const slug = extractScopeSlug(f.path);
    if (slug && slug.length <= 20 && validRe.test(slug)) {
      counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
  }

  const unique = Array.from(counts.keys());
  if (unique.length === 1) {
    return unique[0];
  }

  if (scopeMode === 'required') {
    if (unique.length > 1) {
      let best = unique[0];
      let bestCount = 0;
      for (const [slug, count] of counts.entries()) {
        if (count > bestCount) {
          best = slug;
          bestCount = count;
        }
      }
      return best;
    }
    const base = path.basename(files[0].path, path.extname(files[0].path));
    if (base && base.length <= 20 && validRe.test(base)) {
      return base.toLowerCase();
    }
    return 'core';
  }

  return undefined;
}

function extractTicketFromBranch(branch?: string): string | undefined {
  if (!branch) return undefined;
  const jiraMatch = branch.match(/([A-Z][A-Z0-9]{1,9}-\d+)/);
  if (jiraMatch) return jiraMatch[1];

  const prefixedNum = branch.match(/(?:issue|ticket|bug|task)[-_/#]?(\d{1,7})/i);
  if (prefixedNum) return `#${prefixedNum[1]}`;

  const hashNum = branch.match(/#(\d{1,7})/);
  if (hashNum) return `#${hashNum[1]}`;

  return undefined;
}

function renderCommitHeader(
  template: string,
  vars: {
    emoji: string;
    type: string;
    scope?: string;
    ticket?: string;
    branch?: string;
    subject: string;
  },
): string {
  let out = template;
  if (!vars.scope) {
    out = out
      .replace(/\(<scope>\)/g, '')
      .replace(/\[<scope>\]\s*/g, '')
      .replace(/【<scope>】\s*/g, '')
      .replace(/<scope>/g, '');
  } else {
    out = out.replace(/<scope>/g, vars.scope);
  }

  out = out
    .replace(/<emoji>/g, vars.emoji)
    .replace(/<type>/g, vars.type)
    .replace(/<ticket>/g, vars.ticket || 'TICKET')
    .replace(/<branch>/g, vars.branch || 'main')
    .replace(/<subject>/g, vars.subject);

  return out.replace(/ {2,}/g, ' ').trim();
}

/**
 * Generate a fast, deterministic AGENTS.md-aware commit message draft in ~5ms.
 */
export function generateRuleBasedDraft(
  files: GitFileEntry[],
  ruleInfo: CommitRuleInfo,
  sessionContext?: { title?: string; userInput?: string; branch?: string },
): string {
  const parsedFormat: CommitFormatSpec = ruleInfo.parsedFormat ?? {
    scopeMode: 'optional',
    bodyMode: 'auto',
    noTrailingPeriod: true,
  };

  const stdType = inferConventionalType(files, sessionContext);
  const renderedType = mapTypeToAllowed(stdType, parsedFormat.allowedTypes);
  const scope = inferScope(files, parsedFormat.scopeMode);
  const ticket = extractTicketFromBranch(sessionContext?.branch);
  const emoji = EMOJI_MAP[stdType] ?? '✨';

  const useZh =
    ruleInfo.language === 'zh' ||
    (ruleInfo.language === 'auto' &&
      Boolean(sessionContext?.title && /[\u4e00-\u9fa5]/.test(sessionContext.title)));

  let subjectText = '';
  const rawContext = (sessionContext?.title || sessionContext?.userInput || '').trim();
  if (rawContext && !rawContext.startsWith('会话 ')) {
    subjectText = rawContext.replace(/\s+/g, ' ').slice(0, 72);
  } else if (files.length === 1) {
    const base = path.basename(files[0].path);
    if (useZh) {
      subjectText = files[0].untracked || files[0].indexStatus === 'A' ? `新增 ${base}` : `更新 ${base}`;
    } else {
      subjectText = files[0].untracked || files[0].indexStatus === 'A' ? `add ${base}` : `update ${base}`;
    }
  } else if (files.length > 1) {
    const preview = files
      .slice(0, 2)
      .map((f) => path.basename(f.path))
      .join(', ');
    if (useZh) {
      subjectText = `更新 ${preview} 等 ${files.length} 个文件`;
    } else {
      subjectText = `update ${preview} (${files.length} files)`;
    }
  } else {
    subjectText = useZh ? '更新项目变更' : 'update project changes';
  }

  if (parsedFormat.noTrailingPeriod !== false) {
    subjectText = subjectText.replace(/[.。;；]+$/g, '').trim();
  }
  if (parsedFormat.lowercaseSubject) {
    subjectText = subjectText.replace(/^[A-Z](?=[a-z\s])/, (c) => c.toLowerCase());
  }

  const effectiveTemplate =
    parsedFormat.template ??
    (ruleInfo.detectedStyle === 'conventional'
      ? '<type>(<scope>): <subject>'
      : ruleInfo.detectedStyle === 'gitmoji-conventional'
        ? '<emoji> <type>(<scope>): <subject>'
        : ruleInfo.detectedStyle === 'gitmoji'
          ? '<emoji> <subject>'
          : '<subject>');

  const vars = {
    emoji,
    type: renderedType,
    scope,
    ticket,
    branch: sessionContext?.branch,
    subject: subjectText,
  };

  let header = renderCommitHeader(effectiveTemplate, vars);
  if (parsedFormat.subjectMaxLength && header.length > parsedFormat.subjectMaxLength) {
    const oneCharLen = renderCommitHeader(effectiveTemplate, { ...vars, subject: 'X' }).length;
    const prefixLen = Math.max(0, oneCharLen - 1);
    const avail = Math.max(4, parsedFormat.subjectMaxLength - prefixLen);
    const trimmedSubject =
      avail > 6 && subjectText.length > avail
        ? `${subjectText.slice(0, avail - 3).trimEnd()}...`
        : subjectText.slice(0, avail).trimEnd();
    header = renderCommitHeader(effectiveTemplate, { ...vars, subject: trimmedSubject });
  }

  if (parsedFormat.bodyMode === 'single-line' || files.length <= 1) {
    return header;
  }

  const bulletHeader = useZh ? '变更文件：' : 'Changed files:';
  const bullets = files
    .slice(0, 8)
    .map((f) => `- ${f.path}`)
    .join('\n');
  const moreLine = files.length > 8 ? `\n- ... (+${files.length - 8})` : '';

  return `${header}\n\n${bulletHeader}\n${bullets}${moreLine}`;
}
