import { expect, it } from 'vitest';
import { parseDiff } from '../src/ui/diff';

it('counts old and new lines independently and resets at each hunk', () => {
  const rows = parseDiff(
    [
      '--- a/x',
      '+++ b/x',
      '@@ -3,2 +7,2 @@',
      ' unchanged',
      '---old',
      '+++new',
      '\\ No newline at end of file',
      '@@ -0,0 +15 @@',
      '+content',
    ].join('\r\n'),
  );
  expect(rows.map((r) => r.kind)).toEqual([
    'meta',
    'meta',
    'hunk',
    'context',
    'del',
    'add',
    'meta',
    'hunk',
    'add',
  ]);
  expect(rows[3]).toMatchObject({ oldLine: 3, newLine: 7 });
  expect(rows[4]).toMatchObject({ oldLine: 4 });
  expect(rows[5]).toMatchObject({ newLine: 8 });
  expect(rows[8]).toMatchObject({ newLine: 15, hunk: 1 });
});
