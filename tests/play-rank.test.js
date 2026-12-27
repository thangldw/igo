import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ratingFrom, rankName, dayStreak, suggestion, gameId } from '../play-rank.js';

const g = (level, won, extra = {}) => ({
  id: String(Math.random()),
  at: 0,
  level,
  size: 9,
  handicap: 0,
  result: won ? 'B+5.5' : 'W+5.5',
  won,
  ...extra,
});

test('rating rises with wins against stronger levels and falls with losses', () => {
  const start = ratingFrom([]);
  assert.equal(rankName(start), '25 kyu');
  const up = ratingFrom([g('mcts', true), g('mcts', true)]);
  const down = ratingFrom([g('easy', false), g('easy', false)]);
  assert.ok(up > start && down < start);
  // A win against a strong bot is worth more than a win against a weak one.
  assert.ok(ratingFrom([g('master', true)]) - start > ratingFrom([g('easy', true)]) - start);
  // Handicap help makes a win count for less.
  assert.ok(ratingFrom([g('mcts', true)]) > ratingFrom([g('mcts', true, { handicap: 4 })]));
  assert.equal(rankName(3050), '1 dan');
  assert.equal(rankName(-250), '30 kyu');
});

test('beating the bots without the network does not claim more than about 20 kyu', () => {
  const wins = (level, n) => Array.from({ length: n }, () => g(level, true));
  assert.ok(ratingFrom(wins('master', 20)) < 1100);
  assert.ok(ratingFrom(wins('net', 5)) > ratingFrom(wins('master', 20)) - 400);
});

test('a handicap stone counts for more on a smaller board', () => {
  const win = (size) => ratingFrom([g('net', true, { size, handicap: 5 })]) - ratingFrom([]);
  assert.ok(win(9) < win(13) && win(13) < win(19));
});

test('the step up to the network suggests taking stones', () => {
  assert.match(
    suggestion([g('master', true), g('master', true), g('master', true)], 'master'),
    /chấp 4–5/
  );
});

test('day streak counts consecutive days ending today or yesterday', () => {
  const day = 86400000,
    now = new Date(2026, 11, 13, 12).getTime();
  const at = (d) => ({ ...g('easy', true), at: now - d * day });
  assert.equal(dayStreak([at(0), at(1), at(2), at(4)], now), 3);
  assert.equal(dayStreak([at(1), at(2)], now), 2);
  assert.equal(dayStreak([at(3)], now), 0);
});

test('suggests a level change after three results in a row', () => {
  assert.match(
    suggestion([g('basic', true), g('basic', true), g('basic', true)], 'basic'),
    /cao hơn/
  );
  assert.match(
    suggestion([g('basic', false), g('basic', false), g('basic', false)], 'basic'),
    /chấp/
  );
  assert.equal(suggestion([g('netpro', true), g('netpro', true), g('netpro', true)], 'netpro'), '');
});

test('game id is stable and depends on the moves', () => {
  const a = { size: 9, moves: [{ color: 1, point: 40 }] };
  assert.equal(gameId(a), gameId({ ...a }));
  assert.notEqual(gameId(a), gameId({ size: 9, moves: [{ color: 1, point: 41 }] }));
});
