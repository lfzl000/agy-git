export interface DiffRow {
  text: string;
  kind: 'meta' | 'hunk' | 'add' | 'del' | 'context';
  hunk: number;
  oldLine?: number;
  newLine?: number;
}

/** A leading --- or +++ inside a hunk can be source text, not a file header. */
export function parseDiff(text: string): DiffRow[] {
  let oldLine = 0,
    newLine = 0,
    hunk = -1,
    inHunk = false;
  return text.split(/\r?\n/).map((line): DiffRow => {
    const header = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (header) {
      oldLine = Number(header[1]);
      newLine = Number(header[2]);
      inHunk = true;
      return { text: line, kind: 'hunk', hunk: ++hunk };
    }
    if (line.startsWith('diff ') || line.startsWith('... [Diff')) inHunk = false;
    if (inHunk) {
      if (line.startsWith('+')) return { text: line, kind: 'add', hunk, newLine: newLine++ };
      if (line.startsWith('-')) return { text: line, kind: 'del', hunk, oldLine: oldLine++ };
      if (line.startsWith(' '))
        return { text: line, kind: 'context', hunk, oldLine: oldLine++, newLine: newLine++ };
    }
    return { text: line, kind: 'meta', hunk: inHunk ? hunk : -1 };
  });
}
