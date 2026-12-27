import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')),
  more = load('reading-more.json');

test('the extended bank has unique ids that do not clash with the first bank', () => {
  const ids = [...load('reading-bank.json'), ...more].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(more.length >= 800);
});
