import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, move, score, bot } from '../engine.js';
import { mctsMove, winrate } from '../mcts.js';
import { mulberry32 } from '../dead-stones.js';

const flip = (b) => b.map((c) => (c ? 3 - c : 0));
const flipHistory = (h) =>
  h.map((s) => [...s].map((c) => (c === '0' ? '0' : String(3 - Number(c)))).join(''));

test('Monte-Carlo bot beats the basic heuristic bot on 9x9 as either colour', () => {
  const n = 9;
  let wins = 0;
  for (let g = 0; g < 4; g++) {
    const mc = g % 2 ? 1 : 2,
      random = mulberry32(g + 1);
    let b = empty(n),
      h = [b.join('')],
      c = 1,
      passes = 0;
    for (let t = 0; t < 250 && passes < 2; t++) {
      const pt =
        c === mc
          ? mctsMove(b, n, c, h, { maxPlayouts: 1500, timeMs: 1e9, seed: g * 31 + t }).point
          : c === 2
            ? bot(b, n, h, { random })
            : bot(flip(b), n, flipHistory(h), { random });
      const r = pt === null || pt < 0 ? null : move(b, pt, c, n, h);
      if (!r || r.error) passes++;
      else {
        b = r.board;
        h.push(b.join(''));
        passes = 0;
      }
      c = 3 - c;
    }
    const s = score(b, n, 6.5);
    if (mc === 1 ? s.black > s.white : s.white > s.black) wins++;
  }
  assert.ok(wins >= 3, `mcts won only ${wins}/4`);
});

test('Monte-Carlo bot passes when no useful move is left and reports a winrate otherwise', () => {
  const n = 9,
    b = empty(n);
  const first = mctsMove(b, n, 2, [b.join('')], { maxPlayouts: 200, timeMs: 1e9 });
  assert.ok(first.point >= 0 && first.winrate >= 0 && first.winrate <= 1);
  // A board split by a wall with both sides sealed: nothing left to gain.
  const full = empty(n).map((_, i) => (i % n < 4 ? 1 : i % n > 4 ? 2 : i % 2 ? 1 : 2));
  assert.equal(mctsMove(full, n, 2, [full.join('')], { maxPlayouts: 50 }).point, -1);
});

test('winrate favours the side that owns the board', () => {
  const n = 9,
    b = empty(n).map((_, i) => (i % n === 2 ? 1 : 0));
  assert.ok(winrate(b, n, 2, 6.5, { playouts: 40 }) > 0.7);
});
