import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UI_ROOT = path.join(ROOT, 'src', 'ui');

function uiSources(): Array<{ file: string; text: string }> {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(entry.name)) files.push(full);
    }
  };
  walk(UI_ROOT);
  return files.map((file) => ({
    file: path.relative(ROOT, file),
    text: fs.readFileSync(file, 'utf8'),
  }));
}

/** Strip comments so a comment that quotes an old emoji is not a failure. */
function code(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

/**
 * The panel's buttons speak one language and draw one icon family.
 *
 * Two problems motivated this gate, both accumulated over a few rounds of
 * "just add a marker for now":
 *
 *   1. Emoji as icons (🤖 ⚡ 🏷 ↩ ⚡ …). The OS renders them in its own colour and
 *      weight, they cannot take `currentColor`, and they read as a chat app
 *      rather than a Git client. The fix is the shared line-icon set in
 *      `components/Icon.tsx`.
 *   2. English labels in an otherwise Chinese UI (`Fetch` / `Pull` / `Push` /
 *      `Pop` / `Drop` / `Amend`), which makes the toolbar look half-translated.
 */
describe('UI vocabulary', () => {
  /**
   * Characters that are presentation-only icon substitutes, plus the pictographic
   * ranges an icon-shaped character would come from.
   *
   * Matched only inside JSX text and string literals that reach the DOM. A test
   * that flagged every pictographic code point anywhere would fire on data —
   * a commit subject with an emoji in it, gitmoji rules read from a repo — which
   * is content, not chrome.
   */
  const GLYPH_RE =
    /[\u2190-\u21FF\u2300-\u23FF\u25A0-\u27BF\u2B00-\u2BFF\u{1F300}-\u{1FAFF}\uFE0F]/u;

  /**
   * Text that reaches the screen.
   *
   * Narrow on purpose: JSX text between a `>` and the next `<` that contains no
   * braces (a brace means a JS expression, i.e. code, not text), plus quoted
   * string literals. An earlier version scanned anything between `>` and `<`
   * and matched straight across JSX structure — `}\n</div>\n)}\n\n<textarea`
   * is not text, and flagging it hid the real offenders behind noise.
   */
  function renderedText(text: string): string[] {
    const body = code(text);
    const out: string[] = [];
    for (const match of body.matchAll(/>([^<>{}]+)</g)) {
      const fragment = match[1]!;
      // Require a letter, digit or CJK character: pure whitespace/punctuation
      // between tags is structure, not a label.
      if (/[\p{L}\p{N}]/u.test(fragment)) out.push(fragment);
    }
    // Single-line only: a literal that spans newlines is really JSX code the
    // quote scan ran past, and feeding that to the glyph check reports
    // structure as if it were text.
    for (const match of body.matchAll(/'([^'\\\n]*)'|"([^"\\\n]*)"/g)) {
      out.push(match[1] ?? match[2] ?? '');
    }
    return out;
  }

  it('draws no icon as an emoji or text glyph', () => {
    const offenders: string[] = [];
    for (const { file, text } of uiSources()) {
      // The icon module documents the old characters it replaced; that is prose.
      if (file.endsWith('Icon.tsx')) continue;
      for (const fragment of renderedText(text)) {
        // Keep the characters that are NOT icon substitutes:
        //   ↑↓  ahead/behind counts       ← →  direction words
        //   ⌘   the Mac command modifier  (a keyboard hint, not an icon)
        //   — …  ·  punctuation
        const cleaned = fragment.replace(/[↑↓→←—…·⌘]/g, '');
        if (GLYPH_RE.test(cleaned)) {
          offenders.push(`${file} renders ${JSON.stringify(fragment.trim().slice(0, 40))}`);
        }
      }
    }
    expect(
      offenders,
      'These spots still put a glyph/emoji in rendered text instead of using ' +
        '<Icon name="…" /> (src/ui/components/Icon.tsx).',
    ).toEqual([]);
  });

  it('keeps button labels in one language', () => {
    // Button text is a Chinese UI; these were the English stragglers.
    //
    // The label is what sits between the opening tag and `</button>`, so the
    // opening tag has to be located by BALANCED braces (`onClick={() => …}`
    // contains `>`, which a `[^>]*` scan stops at and then reads the prop code
    // as the label — an earlier version did exactly that and reported nothing).
    const ENGLISH_LABELS = ['Fetch', 'Pull', 'Push', 'Push -u', 'Pop', 'Drop', 'Amend'];
    const offenders: string[] = [];

    /** Index just past the opening `<button …>` tag, honouring braces. */
    function afterOpenTag(source: string, start: number): number {
      let depth = 0;
      for (let i = start; i < source.length; i += 1) {
        const ch = source[i];
        if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
        else if (ch === '>' && depth === 0) return i + 1;
      }
      return -1;
    }

    for (const { file, text } of uiSources()) {
      const body = code(text);
      const OPEN = /<button\b/g;
      let open: RegExpExecArray | null;
      while ((open = OPEN.exec(body)) !== null) {
        const labelStart = afterOpenTag(body, open.index);
        if (labelStart === -1) continue;
        const close = body.indexOf('</button>', labelStart);
        if (close === -1) continue;
        const label = body
          .slice(labelStart, close)
          .replace(/<[^>]*>/g, ' ') // nested elements (the icon svg)
          .replace(/\{[^}]*\}/g, ' ') // JSX expressions
          .replace(/\s+/g, ' ')
          .trim();
        if (!label) continue;
        // Only a label that is EXACTLY an English word is the bug: a Chinese
        // sentence containing "Session" is not what this rule is about.
        if (ENGLISH_LABELS.includes(label)) {
          offenders.push(`${file} renders a button labelled ${JSON.stringify(label)}`);
        }
      }
    }
    expect(
      offenders,
      'Buttons in this panel are labelled in Chinese. Git subcommands are ' +
        'translated (获取 / 拉取 / 推送), not left in English.',
    ).toEqual([]);
  });

  it('labels every icon-only control for assistive tech', () => {
    // Icon-only buttons trade their visible label for a `title`/`aria-label`.
    // They go unlabelled as soon as someone deletes both, at which point the
    // control is a 26px box whose purpose is invisible to a screen reader.
    //
    // "Icon-only" means the button's children carry no text at all once tags
    // are stripped. Any expression left behind (`{label}`, `{a ? b : c}`) is
    // content the renderer decides, so it counts as a label — trying to prove
    // otherwise statically is how an earlier version of this rule reported
    // every button with a computed label as unlabelled.
    const sources = uiSources().filter(({ file }) => !file.endsWith('Icon.tsx'));
    const offenders: string[] = [];
    for (const { file, text } of sources) {
      const body = code(text);
      for (const match of body.matchAll(/<button\b/g)) {
        let depth = 0;
        let end = -1;
        for (let i = match.index!; i < body.length; i += 1) {
          const ch = body[i];
          if (ch === '{') depth += 1;
          else if (ch === '}') depth -= 1;
          else if (ch === '>' && depth === 0) {
            end = i;
            break;
          }
        }
        if (end === -1) continue;
        const openTag = body.slice(match.index!, end + 1);
        const close = body.indexOf('</button>', end);
        if (close === -1) continue;
        const inner = body.slice(end + 1, close);
        const withoutTags = inner.replace(/<[^>]*>/g, '').trim();
        if (withoutTags.length > 0) continue;
        if (openTag.includes('title=') || openTag.includes('aria-label=')) continue;
        offenders.push(`${file} has an unlabelled icon-only <button>`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('uses the shared icon component rather than hand-rolled svg in buttons', () => {
    // One icon set: a stray inline <svg> in a component would drift from it.
    const offenders: string[] = [];
    for (const { file, text } of uiSources()) {
      if (file.endsWith('Icon.tsx') || file.endsWith('CommitGraph.tsx')) continue;
      const body = code(text);
      if (/<svg/.test(body)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });

  it('covers every icon the components ask for', async () => {
    const iconSource = fs.readFileSync(path.join(UI_ROOT, 'components', 'Icon.tsx'), 'utf8');
    const declared = new Set(
      [...iconSource.matchAll(/^\s{2}'?([\w-]+)'?:/gm)].map((match) => match[1]),
    );
    const requested = new Set<string>();
    for (const { text } of uiSources()) {
      for (const match of code(text).matchAll(/name="([\w-]+)"/g)) requested.add(match[1]!);
    }
    const missing = [...requested].filter((name) => !declared.has(name));
    expect(missing, 'These icon names have no path in the icon set.').toEqual([]);
  });
});
