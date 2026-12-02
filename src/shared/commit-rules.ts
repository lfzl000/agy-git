import fs from 'node:fs';
import path from 'node:path';
import type { CommitRuleInfo, GitFileEntry } from './types.js';

const RULE_FILE_NAMES = ['AGENTS.md', 'GEMINI.md'];
const MAX_RULE_EXCERPT_CHARS = 6000;
const COMMIT_SECTION_RE =
  /commit|提交|conventional|gitmoji|git\b|changelog|pr\s*title|语言规则|language/i;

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
 * Extract commit-relevant sections from a markdown file, or return the whole file if concise.
 */
function extractRelevantRuleText(markdown: string): string {
  const trimmed = markdown.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 3000) return trimmed;

  const sections = trimmed.split(/(?=^#{1,3}\s+)/m);
  const relevant = sections.filter((sec) => COMMIT_SECTION_RE.test(sec));
  if (relevant.length > 0) {
    return relevant.join('\n\n').slice(0, 3500);
  }
  return trimmed.slice(0, 2500);
}

/**
 * Walk from target files' directories up to repoRoot to discover AGENTS.md / GEMINI.md / .agents/rules/*.md.
 */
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
  const seenFiles = new Set<string>();

  const collectFile = (absPath: string) => {
    if (seenFiles.has(absPath)) return;
    const content = readIfFile(absPath);
    if (!content) return;
    seenFiles.add(absPath);
    const rel = path.relative(realRoot, absPath).replace(/\\/g, '/') || path.basename(absPath);
    sourceFiles.push(rel);
    const extracted = extractRelevantRuleText(content);
    if (extracted) {
      excerptChunks.push(`### [${rel}]\n${extracted}`);
    }
  };

  for (const dir of orderedDirs) {
    for (const fileName of RULE_FILE_NAMES) {
      collectFile(path.join(dir, fileName));
    }
    const rulesDir = path.join(dir, '.agents', 'rules');
    try {
      if (fs.existsSync(rulesDir) && fs.statSync(rulesDir).isDirectory()) {
        const mdFiles = fs
          .readdirSync(rulesDir)
          .filter((name) => name.endsWith('.md'))
          .sort();
        for (const name of mdFiles) {
          collectFile(path.join(rulesDir, name));
        }
      }
    } catch {
      // Ignore unreadable rules folder.
    }
  }

  const combined = excerptChunks.join('\n\n').slice(0, MAX_RULE_EXCERPT_CHARS);

  // Detect style and language conventions from discovered rules.
  const hasGitmoji = /gitmoji|✨|🐛|📝|♻️|🔧/i.test(combined);
  const hasConventional =
    /conventional\s*commits?|feat\s*[:/(]|fix\s*[:/(]|type\(scope\)|<type>|<scope>/i.test(combined) ||
    sourceFiles.length === 0;

  let detectedStyle: CommitRuleInfo['detectedStyle'] = 'conventional';
  if (hasGitmoji && !/conventional/i.test(combined)) {
    detectedStyle = 'gitmoji';
  } else if (/freeform|自由格式|不强制.*conventional/i.test(combined)) {
    detectedStyle = 'freeform';
  } else if (!hasConventional && sourceFiles.length > 0 && /commit/i.test(combined)) {
    detectedStyle = 'freeform';
  }

  let language: CommitRuleInfo['language'] = 'auto';
  if (/中文|简体中文|Chinese|zh-CN/i.test(combined) && !/commit.*english|英文.*commit|always.*english/i.test(combined)) {
    language = 'zh';
  } else if (/commit.*english|in\s+english|英文.*提交|must\s+be\s+english/i.test(combined)) {
    language = 'en';
  }

  const forbidTrailer = /no\s+trailer|禁止.*trailer|do\s+not\s+add.*Antigravity-Session/i.test(combined);

  const hints: string[] = [];
  if (sourceFiles.length === 0) {
    hints.push('项目未发现 AGENTS.md，默认使用 Conventional Commits 规范');
  } else {
    hints.push(`已读取规则文件：${sourceFiles.join(', ')}`);
  }
  if (detectedStyle === 'conventional') {
    hints.push('格式：type(scope): subject');
  } else if (detectedStyle === 'gitmoji') {
    hints.push('格式：支持 Gitmoji 前缀');
  }
  if (language === 'zh') {
    hints.push('语言偏好：简体中文');
  } else if (language === 'en') {
    hints.push('语言偏好：English');
  }

  return {
    sourceFiles,
    rawExcerpt: combined,
    detectedStyle,
    language,
    allowSessionTrailer: !forbidTrailer,
    hints,
  };
}

function inferConventionalType(files: GitFileEntry[]): string {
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

  const hasNewSource = files.some((f) => f.untracked || f.indexStatus === 'A');
  if (hasNewSource) return 'feat';

  return 'refactor';
}

function inferScope(files: GitFileEntry[]): string | undefined {
  if (files.length === 0) return undefined;
  const dirs = files
    .map((f) => {
      const parts = f.path.split('/');
      if (parts.length <= 1) return '';
      if ((parts[0] === 'src' || parts[0] === 'packages' || parts[0] === 'apps') && parts.length >= 3) {
        return parts[1];
      }
      return parts[0];
    })
    .filter(Boolean);

  if (dirs.length === 0) return undefined;
  const unique = Array.from(new Set(dirs));
  if (unique.length === 1 && unique[0].length <= 20 && /^[a-zA-Z0-9_-]+$/.test(unique[0])) {
    return unique[0];
  }
  return undefined;
}

/**
 * Generate a fast, deterministic AGENTS.md-aware commit message draft in ~5ms.
 */
export function generateRuleBasedDraft(
  files: GitFileEntry[],
  ruleInfo: CommitRuleInfo,
  sessionContext?: { title?: string; userInput?: string },
): string {
  const type = inferConventionalType(files);
  const scope = inferScope(files);
  const useZh = ruleInfo.language === 'zh' || (ruleInfo.language === 'auto' && Boolean(sessionContext?.title && /[\u4e00-\u9fa5]/.test(sessionContext.title)));

  let subjectText = '';
  const rawContext = (sessionContext?.title || sessionContext?.userInput || '').trim();
  if (rawContext && !rawContext.startsWith('会话 ')) {
    subjectText = rawContext.replace(/\s+/g, ' ').slice(0, 60);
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

  let header = subjectText;
  if (ruleInfo.detectedStyle === 'conventional') {
    header = scope ? `${type}(${scope}): ${subjectText}` : `${type}: ${subjectText}`;
  } else if (ruleInfo.detectedStyle === 'gitmoji') {
    const emojiMap: Record<string, string> = {
      feat: '✨',
      fix: '🐛',
      docs: '📝',
      test: '✅',
      refactor: '♻️',
      chore: '🔧',
    };
    const emoji = emojiMap[type] ?? '✨';
    header = `${emoji} ${subjectText}`;
  }

  if (files.length <= 1) {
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
