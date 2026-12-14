import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { diffArrays } from 'diff';
import { assertPathInsideRepo, runGit } from './git.js';

// Keep fingerprints, never source text. A tag consumes one line of HEAD ('-'),
// the working copy ('+'), or both ('='). Deleted lines stay in sequence so
// subsequent inserts and deletes do not invalidate their positions.
export interface LineHistory {
  hashes: string[];
  tags?: string[];
  base?: string;
  conflict?: boolean;
}

const hash = (text: string) => createHash('sha256').update(text).digest('base64url').slice(0, 22);
const lines = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
const maximum = 1024 * 1024;

function readText(repo: string, file: string) {
  const { absPath } = assertPathInsideRepo(repo, file);
  const stat = fs.lstatSync(absPath);
  if (!stat.isFile() || stat.size > maximum) throw new Error('不支持的文件');
  const text = fs.readFileSync(absPath, 'utf8');
  if (text.includes('\0') || text.includes('\uFFFD')) throw new Error('非 UTF-8 文本');
  const rows = lines(text);
  if (rows.length > 20000) throw new Error('行数过多');
  return rows;
}

async function original(repo: string, file: string, untracked: boolean) {
  if (untracked) return '';
  const { stdout } = await runGit(repo, ['show', 'HEAD:' + file], { maxBuffer: maximum });
  if (stdout.includes('\0') || stdout.includes('\uFFFD')) throw new Error('非 UTF-8 文本');
  return stdout;
}

function advance(prev: LineHistory, hashes: string[], owner: string): LineHistory {
  const edits = diffArrays(prev.hashes, hashes, { timeout: 60, maxEditLength: 4000 });
  if (!edits || !prev.tags) return { hashes, conflict: true };
  const tags: string[] = [];
  let index = 0;
  for (const edit of edits) {
    for (let n = 0; n < edit.count; n++) {
      if (edit.added) {
        tags.push('+' + owner);
        continue;
      }
      while (prev.tags[index]?.startsWith('-')) tags.push(prev.tags[index++]);
      const tag = prev.tags[index++];
      if (!edit.removed) tags.push(tag);
      else if (tag === '=') tags.push('-' + owner);
      else if (tag !== '+' + owner) return { hashes, conflict: true };
    }
  }
  return { hashes, base: prev.base, tags: tags.concat(prev.tags.slice(index)) };
}

// A dirty file already present before the first observed edit gets an
// anonymous owner for those changes. They never belong to the next editor.
export async function observeLines(
  repo: string, file: string, untracked: boolean, prev: LineHistory | undefined,
  owner: string, wasClean: boolean,
): Promise<LineHistory> {
  const hashes = readText(repo, file).map(hash);
  if (prev?.conflict) return { hashes, conflict: true };
  if (prev?.tags) return advance(prev, hashes, owner);
  if (!owner || (!wasClean && !prev)) return { hashes };
  const text = await original(repo, file, untracked);
  const baseLines = lines(text);
  let start: LineHistory = { hashes: baseLines.map(hash), tags: baseLines.map(() => '='), base: hash(text) };
  if (prev) start = advance(start, prev.hashes, '');
  return advance(start, hashes, owner);
}

export async function projectLines(
  repo: string, file: string, untracked: boolean, history: LineHistory, owner: string,
) {
  const base = await original(repo, file, untracked);
  const before = lines(base);
  const live = readText(repo, file);
  if (!history.tags || history.base !== hash(base) || live.length !== history.hashes.length ||
      live.some((line, i) => hash(line) !== history.hashes[i])) {
    throw new Error(`${file} 的改动已变化，请在 Git 面板确认`);
  }
  const selected: string[] = [];
  const remaining: string[] = [];
  let i = 0, j = 0;
  for (const tag of history.tags) {
    if (tag === '=') {
      if (before[i++] !== live[j]) throw new Error(`${file} 的行记录不匹配`);
      selected.push(live[j++]);
      remaining.push('=');
    } else if (tag.startsWith('-')) {
      if (tag !== '-' + owner) {
        selected.push(before[i]);
        remaining.push(tag);
      }
      i++;
    } else if (tag.startsWith('+')) {
      if (tag === '+' + owner) selected.push(live[j]);
      remaining.push(tag === '+' + owner ? '=' : tag);
      j++;
    }
  }
  if (i !== before.length || j !== live.length || selected.slice(0, -1).some(line => !line.endsWith('\n'))) {
    throw new Error(`${file} 无法安全拆分，请在 Git 面板确认`);
  }
  const text = selected.join('');
  return { text, changed: text !== base, next: { hashes: history.hashes, tags: remaining, base: hash(text) } };
}
