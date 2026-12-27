import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dayComplete,
  ensureDay,
  freshCoach,
  lessonsLeft,
  nextOpponent,
  phaseAt,
  restoreCoach,
  sessionsBefore,
  steps,
} from '../coach.js';
import { lessons } from '../lessons.js';

const noon = new Date(2027, 0, 5, 12).getTime(),
  DAY = 86400000;
const finished = {
  learn: 0,
  cards: 10,
  size: 9,
  lessonsDone: 0,
  cardsDone: 10,
  moves: 30,
  games: 1,
};

test('the first sessions teach the rules before any game', () => {
  const day = ensureDay(freshCoach(), lessonsLeft(lessons, [], false), noon);
  assert.deepEqual([day.learn, day.cards, day.size], [3, 5, 0]);
  assert.deepEqual(
    steps(day).map((s) => s.id),
    ['learn', 'cards']
  );
});
test('a normal session takes 30 minutes and ends with looking over the game', () => {
  for (const left of [lessonsLeft(lessons, [], true), []]) {
    const list = steps(ensureDay(freshCoach(), left, noon));
    assert.equal(
      list.reduce((t, s) => t + s.minutes, 0),
      30
    );
    assert.equal(list.at(-1).id, 'review');
    assert.equal(list.at(-1).locked, true);
  }
});
test('targets stay put once something is done today', () => {
  const state = freshCoach(),
    day = ensureDay(state, lessons.slice(0, 1), noon);
  day.lessonsDone = 1;
  assert.equal(ensureDay(state, [], noon), day);
  assert.equal(day.learn, 1);
});
test('a finished game must be looked over; a long game may be left for another day', () => {
  assert.equal(dayComplete({ ...finished, reviews: 0 }), false);
  assert.equal(dayComplete({ ...finished, reviews: 1 }), true);
  assert.equal(dayComplete({ ...finished, games: 0, reviews: 0 }), false);
  assert.equal(dayComplete({ ...finished, size: 19, games: 0, reviews: 0 }), true);
});
test('missed days cost nothing and phases follow completed sessions', () => {
  const state = freshCoach();
  state.days['2026-11-01'] = { ...finished, reviews: 1 };
  state.days['2026-12-20'] = { ...finished, reviews: 1 };
  state.days['2026-12-21'] = { ...finished, reviews: 0 };
  assert.equal(sessionsBefore(state, noon), 2);
  assert.equal(sessionsBefore(state, new Date(2026, 11, 20, 12).getTime()), 1);
  assert.deepEqual([0, 29, 30, 179, 500].map(phaseAt), [0, 0, 1, 5, 5]);
  for (let i = 1; i <= 120; i++)
    state.days[new Date(noon - i * DAY).toISOString().slice(0, 10)] = { ...finished, reviews: 1 };
  assert.equal(ensureDay(state, [], noon).size, 19);
});
test('saved data is checked field by field', () => {
  assert.deepEqual(restoreCoach('nonsense'), freshCoach());
  const s = restoreCoach(
    JSON.stringify({ version: 1, days: { '2027-01-01': { size: 7, cardsDone: -4 }, bad: {} } })
  );
  assert.deepEqual(Object.keys(s.days), ['2027-01-01']);
  assert.equal(s.days['2027-01-01'].size, 0);
  assert.equal(s.days['2027-01-01'].cardsDone, 0);
});
test('the opponent follows the last three results', () => {
  const order = ['easy', 'basic', 'search'],
    run = (level, ...won) => won.map((w) => ({ level, won: w }));
  assert.equal(nextOpponent([], order), 'easy');
  assert.equal(nextOpponent(run('basic', true, true, true), order), 'search');
  assert.equal(nextOpponent(run('basic', false, false, false), order), 'easy');
  assert.equal(nextOpponent(run('basic', false, true, false), order), 'basic');
  assert.equal(nextOpponent(run('search', true, true, true), order), 'search');
});
