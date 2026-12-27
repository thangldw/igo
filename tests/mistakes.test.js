import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { areaName, mistakePuzzle, parseMistakes, tryMove } from '../mistakes.js';
import { exportBackup, parseBackup } from '../backup.js';
import { freshStudy, entry, dailyPlan, masteredStages } from '../study-state.js';
import { parseNet } from '../katago-net.js';
import { reviewGame } from '../game-review.js';

const card = {
  id: 'm-9-12-abc-7',
  at: 1,
  size: 9,
  setup: [
    [40, 2],
    [31, 1],
  ],
  last: 40,
  move: 7,
  played: 0,
  best: 39,
  accept: [39, 41],
  loss: 0.2,
};

test('stored cards are validated', () => {
  assert.deepEqual(parseMistakes(JSON.stringify([card])), [card]);
  for (const bad of [
    { id: '<img>' },
    { size: 8 },
    { accept: [] },
    { accept: [40], best: 40 },
    { setup: [[99, 1]] },
  ])
    assert.deepEqual(parseMistakes(JSON.stringify([{ ...card, ...bad }])), []);
  assert.deepEqual(parseMistakes('{'), []);
});
test('a card names the played and the better move', () => {
  const p = mistakePuzzle(card);
  assert.match(p.prompt, /đi A9/);
  assert.match(p.explanation, /chọn D5; F5 cũng tốt/);
  assert.equal(tryMove(card, 40), null);
  assert.equal(tryMove(card, 39)[39], 1);
  assert.equal(areaName(0, 9), 'góc trên bên trái');
  assert.equal(areaName(40, 9), 'giữa bàn');
  assert.equal(areaName(360, 19), 'góc dưới bên phải');
});
test('a backup carries the cards and their records to a browser that has neither', () => {
  const study = freshStudy();
  entry(study, card.id).attempts = 2;
  const back = parseBackup(exportBackup(study, { 'igo-mistakes-v1': JSON.stringify([card]) }), [
    'q-x',
  ]);
  assert.equal(back.study.records[card.id].attempts, 2);
});
test("today's plan starts with the reader's own mistakes and passes over mastered stages", () => {
  const item = (id, stage, kind) => ({ id, stage, kind, topic: 't' }),
    bank = [
      ...Array.from({ length: 20 }, (_, i) => item(`a${i}`, 'a', 'reading')),
      item('b1', 'b', 'reading'),
      item('b2', 'b', 'reading'),
      item('bq', 'b', 'quiz'),
      item('m1', 'mine', 'mistake'),
    ],
    state = freshStudy(),
    ids = () => dailyPlan(bank, state, Date.now(), ['mine', 'a', 'b']).items.map((p) => p.id);
  assert.deepEqual(ids().slice(0, 2), ['m1', 'a0']);
  for (let i = 0; i < 12; i++)
    Object.assign(entry(state, `a${i}`), {
      attempts: 1,
      clean: 1,
      streak: 1,
      due: 9e15,
    }).lastResult = 'clean';
  assert.deepEqual([...masteredStages(bank, state)], ['a']);
  assert.deepEqual(ids(), ['m1', 'b1', 'bq', 'b2', 'a12']);
});
test('KataGo finds the move that let a group be captured', () => {
  const net = parseNet(
      gunzipSync(readFileSync(new URL('../models/kata1-b6c96.txt.gz', import.meta.url))).toString()
    ),
    at = (c, r) => (9 - r) * 9 + 'ABCDEFGHJ'.indexOf(c),
    // Black runs into atari at E5 and then plays far away instead of saving two stones.
    line = [
      ['E', 5],
      ['E', 6],
      ['E', 4],
      ['D', 5],
      ['F', 6],
      ['D', 4],
      ['C', 7],
      ['F', 5],
      ['A', 1],
      ['F', 4],
      ['A', 9],
      ['E', 3],
      ['J', 1],
      ['C', 5],
    ],
    moves = line.map(([c, r], i) => ({ color: 1 + (i % 2), point: at(c, r) }));
  const seen = [],
    { graph, mistakes } = reviewGame(
      net,
      { version: 1, size: 9, komi: 6.5, moves },
      { timeMs: 1e9, visits: 12, onProgress: (d, t) => seen.push(d / t) }
    );
  assert.equal(graph.length, moves.length + 1);
  assert.ok(graph.every((v) => v >= 0 && v <= 1));
  assert.ok(seen.every((v) => v <= 1));
  assert.ok(mistakes.length > 0 && mistakes.length <= 3);
  assert.deepEqual(
    parseMistakes(
      JSON.stringify(mistakes.map((m, i) => ({ ...m, id: `m-t-${i}`, at: 1, size: 9 })))
    ).length,
    mistakes.length
  );
  for (const m of mistakes)
    assert.ok(!m.accept.includes(m.played) && tryMove({ ...m, size: 9 }, m.best));
});
test('a slow device skims the game within its budget and says so', () => {
  const net = parseNet(
      gunzipSync(readFileSync(new URL('../models/kata1-b6c96.txt.gz', import.meta.url))).toString()
    ),
    moves = Array.from({ length: 40 }, (_, i) => ({ color: 1 + (i % 2), point: (i * 7) % 81 }));
  let clock = 0;
  // Every look at the clock costs four seconds, as if each step of the network were that slow.
  const { graph, skimmed } = reviewGame(
    net,
    { version: 1, size: 9, komi: 6.5, moves: moves.slice(0, 40) },
    { now: () => (clock += 4000), visits: 8 }
  );
  assert.equal(skimmed, true);
  assert.equal(graph.length, 41);
  assert.ok(graph.every((v) => v >= 0 && v <= 1));
});
