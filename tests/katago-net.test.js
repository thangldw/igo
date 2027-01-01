import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseNet } from '../katago-net.js';
import { netMove, netSearch } from '../katago-bot.js';

const net = parseNet(
  gunzipSync(readFileSync(new URL('../models/kata1-b6c96.txt.gz', import.meta.url))).toString()
);
const COLUMNS = 'ABCDEFGHJ';
const at = (c, r) => (9 - r) * 9 + COLUMNS.indexOf(c);

test('KataGo policy captures a stone in atari and opens near the centre on 9x9', () => {
  const empty = new Array(81).fill(0);
  const open = netMove(net, empty, 9, 1, [empty.join('')], [], 6.5);
  assert.ok([at('E', 5), at('E', 4), at('F', 5), at('E', 6), at('D', 5)].includes(open.point));
  const b = new Array(81).fill(0);
  b[at('E', 5)] = 2;
  b[at('E', 6)] = 1;
  b[at('D', 5)] = 1;
  b[at('F', 5)] = 1;
  b[at('C', 3)] = 2;
  b[at('G', 7)] = 2;
  const r = netMove(net, b, 9, 1, [b.join('')], [at('F', 5), at('G', 7)], 6.5);
  assert.equal(r.point, at('E', 4));
});

test('a temperature spreads the choice over legal moves and still finds the likely ones', () => {
  const empty = new Array(81).fill(0);
  let seed = 5;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const played = (temperature) =>
    Array.from({ length: 30 }, () =>
      netMove(net, empty, 9, 1, [empty.join('')], [], 6.5, { temperature, random })
    ).map((m) => m.point);
  const calm = new Set(played(0.3)),
    wild = new Set(played(3));
  assert.ok(wild.size > calm.size && [...wild].every((p) => p >= 0 && p < 81));
});

test('a weaker level also passes on a settled board', () => {
  const b = new Array(81).fill(0).map((_, i) => (i % 9 === 3 ? 1 : i % 9 === 5 ? 2 : 0));
  for (let r = 0; r < 9; r++) b[r * 9 + 4] = r % 2 ? 1 : 2;
  const r = netMove(net, b, 9, 2, [b.join('')], [10, -1], 6.5, { temperature: 3 });
  assert.equal(r.point, -1);
});

test('KataGo bot passes after the opponent passes on a settled board', () => {
  // Black owns columns A-D, White owns F-J, both walls solid: nothing is left to play.
  const b = new Array(81).fill(0).map((_, i) => (i % 9 === 3 ? 1 : i % 9 === 5 ? 2 : 0));
  for (let r = 0; r < 9; r++) b[r * 9 + 4] = r % 2 ? 1 : 2;
  const r = netMove(net, b, 9, 2, [b.join('')], [10, -1], 6.5);
  assert.equal(r.point, -1);
});

test('network-guided search still captures and reports visits', () => {
  const b = new Array(81).fill(0);
  b[at('E', 5)] = 2;
  b[at('E', 6)] = 1;
  b[at('D', 5)] = 1;
  b[at('F', 5)] = 1;
  b[at('C', 3)] = 2;
  b[at('G', 7)] = 2;
  const r = netSearch(net, b, 9, 1, [b.join('')], [at('F', 5), at('G', 7)], 6.5, {
    maxVisits: 24,
    timeMs: 1e9,
  });
  assert.equal(r.point, at('E', 4));
  assert.equal(r.visits, 24);
  assert.ok(r.winrate > 0.5);
});
