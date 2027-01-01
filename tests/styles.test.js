import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Safari 17 gives a percentage height inside a board point 0, which made every stone invisible on
// iPhones. Newer engines do not, so the browser tests cannot catch it.
test('marks on a board point take their height from their width', () => {
  const css = ['style.css', 'train.css']
    .map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'))
    .join('\n');
  for (const name of [
    '.stone',
    '.ghost',
    '.count',
    '.goban .kuro',
    '.eye-marker',
    '.goban .letter',
  ]) {
    const at = css.indexOf(`\n${name} {`);
    assert.ok(at >= 0, name);
    const rule = css.slice(at, css.indexOf('}', at));
    assert.match(rule, /aspect-ratio: 1;/, name);
    assert.doesNotMatch(rule, /\bheight: \d+%/, name);
  }
});
