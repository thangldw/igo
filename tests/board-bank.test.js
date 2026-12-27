import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boardCards, LETTERS } from '../board-problems.js';
import { settled, solveEndgame } from '../endgame.js';
import { empty, group, move } from '../engine.js';
import { transformPuzzle } from '../symmetry.js';
import { stages } from '../curriculum.js';

const bank = JSON.parse(readFileSync(new URL('../board-bank.json', import.meta.url), 'utf8')),
  boardOf = (p) => {
    const b = empty(p.size);
    for (const [q, c] of p.setup) b[q] = c;
    return b;
  },
  rows = (text) =>
    text
      .trim()
      .split(/\s+/)
      .join('')
      .split('')
      .map((c) => '.XO'.indexOf(c));

test('safe ground is recognised, and one eye is not enough', () => {
  const two = rows('.X.XO XXXXO OOOOO O.O.O OOOOO');
  assert.deepEqual([...new Set(settled(two, 5))].sort(), [1, 2]);
  assert.equal(settled(two, 5)[0], 1);
  const one = rows('.XO.. XXO.. OOO.. ..... .....');
  assert.equal(settled(one, 5)[0], 0);
});
test('the solver counts a small endgame exactly and refuses a ko', () => {
  // Only the middle point of the border is open: taking it is worth one point to either side.
  const b = rows('.X.XO XXXXO XXX.O OOOOO O.O.O'),
    result = solveEndgame(b, 5, 1),
    best = result.find((m) => m.point === 13),
    pass = result.find((m) => m.point === -1);
  assert.equal(best.margin - pass.margin, 2);
  assert.equal(solveEndgame(rows('.XO.. X.XO. .XO.. ..... .....'), 5, 1, 4000), null);
});
test('every board problem is well formed', () => {
  assert.ok(bank.length >= 120);
  assert.equal(new Set(bank.map((p) => p.id)).size, bank.length);
  for (const p of bank) {
    const b = boardOf(p);
    assert.equal(p.points.length, 3, p.id);
    assert.equal(new Set(p.points).size, 3, p.id);
    for (const q of p.points) assert.ok(move(b, q, 1, p.size).board, `${p.id} ${q}`);
    assert.ok(
      b.every((c, q) => !c || group(b, q, p.size).liberties.length),
      p.id
    );
    const top = p.values[p.answer],
      gap = p.area === 'end' ? 2 : 10;
    p.values.forEach((v, i) => i === p.answer || assert.ok(top - v >= gap, p.id));
  }
});
test('every endgame result is reproduced by solving the position again', () => {
  const list = bank.filter((p) => p.area === 'end');
  assert.ok(list.length >= 60);
  for (const p of list) {
    const solved = solveEndgame(boardOf(p), p.size, 1),
      margin = (q) => solved.find((m) => m.point === q).margin;
    assert.deepEqual(p.points.map(margin), p.values, p.id);
    const top = Math.max(...solved.map((m) => m.margin));
    assert.deepEqual(
      solved.filter((m) => m.margin === top).map((m) => m.point),
      [p.points[p.answer]],
      p.id
    );
  }
});
test('cards name points by letter only, so a turned board keeps its text', () => {
  for (const c of boardCards(bank)) {
    assert.ok(stages.some((s) => s.id === c.stage));
    assert.deepEqual(c.choices, ['A', 'B', 'C']);
    assert.ok(c.explanation.startsWith(`Chọn ${LETTERS[c.answer]}.`));
    assert.doesNotMatch(c.prompt + c.explanation, /[A-T]\d/);
  }
  const card = boardCards(bank)[0],
    turned = transformPuzzle(card, 3);
  assert.notDeepEqual(turned.points, card.points);
  for (const q of turned.points) assert.ok(!turned.setup.some(([s]) => s === q));
});
