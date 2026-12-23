import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, hands, moodOf } from '../acting.js';
import { GROWTH, growthStage } from '../growth.js';
import { move } from '../engine.js';
import { lessons } from '../lessons.js';
import { kuroSvg, setGrowth } from '../stone-art.js';

const boardOf = (/** @type {string} */ id) => {
  const board = Array(25).fill(0);
  for (const [p, c] of lessons.find((l) => l.id === id).setup) board[p] = c;
  return board;
};

test('the plant grows one stage per completed deck, in any order', () => {
  const ids = (/** @type {string} */ level) =>
    lessons.filter((l) => l.level === level).map((l) => l.id);
  assert.equal(growthStage([], lessons), 0);
  assert.equal(growthStage(ids('beginner').slice(1), lessons), 0);
  assert.equal(growthStage(ids('advanced'), lessons), 1);
  assert.equal(growthStage([...ids('beginner'), ...ids('advanced')], lessons), 2);
  assert.equal(growthStage(lessons.map((l) => l.id), lessons), GROWTH.length - 1); // prettier-ignore
  const drawings = [0, 1, 2, 3].map((stage) => (setGrowth(stage), kuroSvg('happy')));
  assert.equal(new Set(drawings).size, 4);
  setGrowth(0);
});

test('a stone with one liberty holds its breath', () => {
  const board = boardOf('beginner-4');
  assert.equal(moodOf(board, 12, 5), 'gasp');
  assert.equal(moodOf(board, 7, 5), 'happy');
});

test('hands join only stones of one group, across the board edge never', () => {
  const board = boardOf('intermediate-0');
  assert.deepEqual(hands(board, 11, 5), []);
  const joined = move(board, 12, 1, 5, [board.join('')]).board;
  assert.deepEqual(hands(joined, 11, 5), ['right']);
  assert.deepEqual(hands(joined, 12, 5), ['right']);
  const edge = Array(25).fill(0);
  edge[4] = edge[5] = 1;
  assert.deepEqual(hands(edge, 4, 5), []);
});

test('two eyes put the group to sleep only once they are made; the ko stones sulk', () => {
  const board = boardOf('intermediate-3');
  assert.notEqual(moodOf(board, 6, 5, { act: 'eyes' }), 'sleep');
  board[1] = 1;
  assert.equal(moodOf(board, 6, 5, { act: 'eyes', solved: true }), 'sleep');
  const ko = boardOf('intermediate-5');
  assert.equal(moodOf(ko, 12, 5, { act: 'ko' }), 'pout');
  assert.equal(moodOf(ko, 11, 5, { act: 'ko' }), 'pout');
});

test('every acted lesson exists', () => {
  for (const id of Object.keys(ACTS)) assert.ok(lessons.some((l) => l.id === id), id); // prettier-ignore
});
