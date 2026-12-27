import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boundedReader } from '../reading.js';
import { empty } from '../engine.js';

/** Checks every PARTS-th problem from `part` on; one test file per part, so they run side by side. */
export const PARTS = 4;
export function provePart(part) {
  const more = JSON.parse(readFileSync(new URL('../reading-more.json', import.meta.url), 'utf8'));
  for (const p of more.filter((_, i) => i % PARTS === part)) {
    const b = empty(p.size),
      goal = p.goal || 'capture';
    for (const [q, c] of p.setup) b[q] = c;
    const wins = boundedReader(b, p.size, p.target, p.depth, undefined, 60000, goal).winningMoves();
    assert.equal(wins.certain, true, p.id);
    assert.deepEqual(wins.moves, p.winning, p.id);
    if (p.depth > 1) {
      const sooner = boundedReader(b, p.size, p.target, p.depth - 2, undefined, 60000, goal).read();
      assert.equal(sooner.win, false, p.id);
    }
  }
}
