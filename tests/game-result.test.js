import test from 'node:test';
import assert from 'node:assert/strict';
import { resultCode, resultText } from '../game-text.js';
import { recordSgf } from '../game-record.js';

test('area score maps to SGF RE and a Vietnamese headline', () => {
  assert.equal(resultCode({ black: 94, white: 81.5 }), 'B+12.5');
  assert.equal(resultCode({ black: 40, white: 46.5 }), 'W+6.5');
  assert.equal(resultCode({ black: 40, white: 40 }), '0');
  assert.equal(resultText('B+12.5'), 'Đen (bạn) thắng 12,5 điểm');
  assert.equal(resultText('W+6.5'), 'Trắng (máy) thắng 6,5 điểm');
  assert.equal(resultText('0'), 'Hòa');
});

test('confirmed result is written to the SGF root', () => {
  const moves = [
    { color: 1, point: -1 },
    { color: 2, point: -1 },
  ];
  assert.match(recordSgf({ version: 1, size: 9, moves, result: 'W+6.5' }), /RE\[W\+6\.5\]/);
  assert.doesNotMatch(recordSgf({ version: 1, size: 9, moves }), /RE\[/);
});
