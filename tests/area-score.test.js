import test from 'node:test';
import assert from 'node:assert/strict';
import { areaScore, territoryScore } from '../area-score.js';
test('dead stones are removed before counting area, without adding prisoners twice', () => {
  const b = [1, 1, 1, 1, 2, 1, 1, 1, 1];
  const s = areaScore(b, 3, [4]);
  assert.equal(s.blackStones, 8);
  assert.equal(s.blackLand, 1);
  assert.equal(s.black, 9);
  assert.equal(s.white, 6.5);
  assert.equal(b[4], 2);
});
test('mixed-border regions stay neutral and every point is accounted for', () => {
  const s = areaScore([1, 0, 2, 0, 0, 0, 0, 0, 0], 3);
  assert.equal(s.neutral, 7);
  assert.equal(s.blackStones + s.whiteStones + s.blackLand + s.whiteLand + s.neutral, 9);
});
test('territory score counts land and prisoners, not living stones', () => {
  // Black wall on the left column, White on the right, middle column empty and neutral.
  const b = [1, 0, 2, 1, 0, 2, 1, 0, 2];
  const s = territoryScore(b, 3, [], [2, 1], 6.5);
  assert.equal(s.neutral, 3);
  assert.equal(s.black, 2);
  assert.equal(s.white, 1 + 6.5);
});
test('a dead stone becomes a prisoner and frees its point as land', () => {
  const b = [1, 1, 1, 1, 2, 1, 1, 1, 1];
  const s = territoryScore(b, 3, [4], [3, 0], 0);
  assert.equal(s.blackLand, 1);
  assert.equal(s.blackPrisoners, 4);
  assert.equal(s.black, 5);
  assert.equal(s.white, 0);
});
