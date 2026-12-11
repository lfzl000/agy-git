#!/usr/bin/env node
/**
 * Class-name drift gate.
 *
 * The panel's stylesheet once referenced `.tabs-bar` while App.tsx rendered
 * `.tabs`, so the scroll container lost `flex:1; overflow-y:auto` and every
 * tab's content was silently clipped. Nothing failed: the build is CSS-blind.
 *
 * This gate closes that hole. It reads the stylesheet, reads the TSX, and
 * fails when either side names a class the other does not:
 *
 *   - a class rendered by a component with no CSS rule (the real bug: a
 *     control that looks unstyled and a layout that collapses), or
 *   - a CSS rule no component renders (dead weight that makes the stylesheet
 *     look complete while covering nothing).
 *
 * Exported so `tests/style-classes.test.ts` runs the same check in Vitest.
 */
import fs from 'node:fs';
import path from 'node:path';

/**
 * Class tokens that legitimately never appear as a literal in JSX.
 *
 * Each entry needs a reason, and the reason must say *why* a literal is
 * impossible — not "we did not get around to it". A gate that grows this list
 * without cause stops catching the bug it exists for.
 */
export const IGNORED_CLASSES = new Set([
  // Rendered as `${toast.type}`, where ToastState['type'] is the severity union.
  'info',
  'success',
  'error',
]);

/**
 * Every class name appearing in a selector, including modifiers of compound
 * selectors (`.tab-btn.active` contributes both `tab-btn` and `active`).
 * Pseudo-classes and pseudo-elements are stripped first so `.file-row:last-child`
 * does not leak `last-child`.
 */
export function collectCssClasses(css) {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // Drop at-rule bodies (@media, @supports) wholesale; none define classes here.
  const withoutAtBlocks = withoutComments.replace(/@[a-zA-Z-]+[^{]*\{[\s\S]*?\n\}/g, '');
  const classes = new Set();
  const selectorBlocks = withoutAtBlocks.match(/(^|\})([^{}]+)\{/g) ?? [];
  for (const block of selectorBlocks) {
    const selector = block.replace(/^\}/, '').replace(/\{$/, '');
    if (selector.trim().startsWith('@')) continue;
    const withoutPseudos = selector.replace(/::?[a-zA-Z-]+(\([^)]*\))?/g, '');
    for (const match of withoutPseudos.matchAll(/\.([a-zA-Z_][\w-]*)/g)) {
      classes.add(match[1]);
    }
  }
  return classes;
}

/** Class tokens are CSS identifiers; anything else in a literal is prose. */
function addTokens(target, text) {
  for (const token of text.split(/\s+/)) {
    if (/^[a-zA-Z][\w-]*$/.test(token)) target.add(token);
  }
}

/** Every quoted string literal inside a source fragment, skipping comments. */
function stringLiterals(fragment) {
  const out = [];
  const withoutComments = fragment
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  for (const match of withoutComments.matchAll(/'([^'\\]*)'|"([^"\\]*)"/g)) {
    out.push(match[1] ?? match[2] ?? '');
  }
  return out;
}

/**
 * Index just past the `}` closing the `{` at `openIndex`.
 *
 * Must be template-literal aware: `${...}` closes with a `}` that does NOT
 * close the className expression, and a naive scan stops there and loses every
 * literal after it (this is how `.tabs` looked styled while `.tab-btn` looked
 * dead).
 */
function findClosingBrace(source, openIndex) {
  let depth = 0;
  let i = openIndex;
  while (i < source.length) {
    const char = source[i];
    if (char === "'" || char === '"') {
      i += 1;
      while (i < source.length && source[i] !== char) i += source[i] === '\\' ? 2 : 1;
      i += 1;
      continue;
    }
    if (char === '`') {
      i += 1;
      while (i < source.length && source[i] !== '`') {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === '$' && source[i + 1] === '{') {
          const inner = findClosingBrace(source, i + 1);
          if (inner === -1) return -1;
          i = inner;
          continue;
        }
        i += 1;
      }
      i += 1;
      continue;
    }
    if (char === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 2;
      continue;
    }
    if (char === '/' && source[i + 1] === '/') {
      const end = source.indexOf('\n', i + 2);
      i = end === -1 ? source.length : end;
      continue;
    }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }
  return -1;
}

/**
 * The class strings a `statusClass`-style helper returns.
 *
 * Only `return` expressions are read: the body also compares status codes
 * (`code.includes('D')`), and treating those literals as class names is what
 * made the first version of this gate report phantom drift.
 */
function helperReturnClasses(source, helperName) {
  const classes = new Set();
  const signature = new RegExp(`function\\s+${helperName}\\s*\\(`, 'm');
  const match = signature.exec(source);
  if (!match) return classes;
  const openIndex = source.indexOf('{', match.index);
  const endIndex = findClosingBrace(source, openIndex);
  if (openIndex === -1 || endIndex === -1) return classes;
  const body = source.slice(openIndex + 1, endIndex);
  // Return values only. The body also compares status codes (`code === 'D'`),
  // and treating those operands as class names is what made the first version
  // of this gate report phantom drift.
  for (const returned of body.matchAll(/return\s+([^;]+);/g)) {
    for (const literal of conditionalValueLiterals(returned[1])) addTokens(classes, literal);
  }
  return classes;
}

/**
 * Split a template literal into its static text segments and its interpolation
 * expressions, respecting nesting and escapes. `index` points at the opening
 * backtick; returns `{ segments, expressions }` (both without the delimiters).
 */
function splitTemplateLiteral(source, index) {
  const segments = [];
  const expressions = [];
  let i = index + 1;
  let current = '';
  while (i < source.length && source[i] !== '`') {
    if (source[i] === '\\') {
      current += source[i + 1] ?? '';
      i += 2;
      continue;
    }
    if (source[i] === '$' && source[i + 1] === '{') {
      segments.push(current);
      current = '';
      const close = findClosingBrace(source, i + 1);
      if (close === -1) return { segments, expressions };
      expressions.push(source.slice(i + 2, close));
      i = close + 1;
      continue;
    }
    current += source[i];
    i += 1;
  }
  segments.push(current);
  return { segments, expressions };
}

/**
 * String literals in a conditional expression that are *values*, not operands.
 *
 * `${activeTab === 'sessions' ? 'active' : ''}` compares against `'sessions'`
 * (a tab id) and yields `'active'` (a class). Reading both makes the gate
 * demand CSS for `sessions`, `changes`, `history` and `branches`.
 */
function conditionalValueLiterals(expression) {
  const operandsRemoved = expression
    .replace(/(===|!==|==|!=|\bincludes\s*\(|\bstartsWith\s*\(|\bendsWith\s*\()\s*'[^']*'/g, '')
    .replace(/(===|!==|==|!=|\bincludes\s*\(|\bstartsWith\s*\(|\bendsWith\s*\()\s*"[^"]*"/g, '');
  return stringLiterals(operandsRemoved);
}

/**
 * Every class a component can render.
 *
 * Four shapes cover this codebase: a plain `className="a b"` literal; a
 * template literal inside `className={...}`; a ternary between two literals;
 * and a helper call (`className={statusClass(...)}`) whose return values are
 * read from its definition.
 */
export function collectUsedClasses(sources) {
  const classes = new Set();
  for (const source of sources) {
    for (const match of source.matchAll(/className\s*=\s*"([^"]*)"/g)) {
      addTokens(classes, match[1]);
    }

    const templated = /className\s*=\s*\{/g;
    let templatedMatch;
    while ((templatedMatch = templated.exec(source)) !== null) {
      const braceIndex = source.indexOf('{', templatedMatch.index);
      const endIndex = findClosingBrace(source, braceIndex);
      if (endIndex === -1) continue;
      const expression = source.slice(braceIndex + 1, endIndex).trim();

      // `className={\`tab-btn ${cond ? 'active' : ''}\`}`
      if (expression.startsWith('`')) {
        const { segments, expressions } = splitTemplateLiteral(expression, 0);
        for (const segment of segments) addTokens(classes, segment);
        for (const inner of expressions) {
          for (const literal of conditionalValueLiterals(inner)) addTokens(classes, literal);
        }
        continue;
      }

      // `className={cond ? 'a' : 'b'}`
      for (const literal of conditionalValueLiterals(expression)) addTokens(classes, literal);

      // `className={helper(x)}` — the classes live in the helper's returns.
      const helperCall = /^([a-zA-Z_$][\w$]*)\s*\(/.exec(expression);
      if (helperCall) {
        for (const name of helperReturnClasses(source, helperCall[1])) classes.add(name);
      }
    }
  }
  return classes;
}

export function readUiSources(repoRoot) {
  const uiRoot = path.join(repoRoot, 'src', 'ui');
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.tsx')) files.push(full);
    }
  };
  walk(uiRoot);
  return files.map((file) => ({ file, text: fs.readFileSync(file, 'utf8') }));
}

/** Returns `{ missingInCss, unusedInCss, cssCount, usedCount }`. */
export function findClassDrift(repoRoot) {
  const css = fs.readFileSync(path.join(repoRoot, 'src', 'ui', 'styles.css'), 'utf8');
  const cssClasses = collectCssClasses(css);
  const sources = readUiSources(repoRoot);
  const usedClasses = collectUsedClasses(sources.map((source) => source.text));

  const missingInCss = [...usedClasses]
    .filter((name) => !cssClasses.has(name) && !IGNORED_CLASSES.has(name))
    .sort();
  const unusedInCss = [...cssClasses]
    .filter((name) => !usedClasses.has(name) && !IGNORED_CLASSES.has(name))
    .sort();

  return {
    cssClasses,
    usedClasses,
    missingInCss,
    unusedInCss,
    cssCount: cssClasses.size,
    usedCount: usedClasses.size,
  };
}

/* CLI entry: `npm run check:styles` (exit 1 on drift, with the file named). */
if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const { missingInCss, unusedInCss } = findClassDrift(repoRoot);
  if (missingInCss.length > 0) {
    console.error('Classes rendered but missing from styles.css:');
    for (const name of missingInCss) console.error(`  .${name}`);
  }
  if (unusedInCss.length > 0) {
    console.error('Selectors in styles.css that no component renders:');
    for (const name of unusedInCss) console.error(`  .${name}`);
  }
  if (missingInCss.length > 0 || unusedInCss.length > 0) process.exit(1);
  console.log('style/class contract OK');
}
