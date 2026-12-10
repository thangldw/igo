import test from 'node:test';
import assert from 'node:assert/strict';
import { freshStudy, recordSolve, countActivity, isoDay } from '../study-state.js';
import { badges, studyLevel, newlyEarned } from '../achievements.js';

const bank = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, topic: 't', stage: 's' }));
const DAY = 86400000;
const NOW = new Date(2026, 11, 10, 12).getTime();

test('fresh study earns nothing and starts at level 1', () => {
  const s = freshStudy();
  assert.ok(badges(bank, s, NOW).every((b) => !b.earned));
  assert.deepEqual(studyLevel(bank, s, NOW), {
    level: 1,
    title: 'Hạt đậu',
    xp: 0,
    into: 0,
    need: 50,
  });
});

test('clean solves earn badges and XP; newlyEarned reports only the change', () => {
  const s = freshStudy();
  const before = badges(bank, s, NOW);
  for (let i = 0; i < 10; i++) {
    recordSolve(s, `p${i}`, true, NOW);
    countActivity(s, NOW);
  }
  const after = badges(bank, s, NOW);
  assert.deepEqual(
    newlyEarned(before, after).map((b) => b.id),
    ['first', 'clean10', 'goal']
  );
  assert.deepEqual(newlyEarned(after, after), []);
  const lvl = studyLevel(bank, s, NOW);
  assert.equal(lvl.xp, 100);
  assert.equal(lvl.level, 2);
  assert.equal(lvl.into, 50);
  assert.equal(lvl.need, 100);
});

test('streak badges follow consecutive active days', () => {
  const s = freshStudy();
  for (let d = 0; d < 7; d++) s.activity[isoDay(NOW - d * DAY)] = 1;
  const ids = badges(bank, s, NOW)
    .filter((b) => b.earned)
    .map((b) => b.id);
  assert.ok(ids.includes('streak3'));
});

test("daily puzzle is stable within a day and tracked by today's records", async () => {
  const { dailyPuzzle, dailyDone } = await import('../achievements.js');
  const a = dailyPuzzle(bank, NOW),
    b = dailyPuzzle(bank, NOW + 3600000);
  assert.equal(a.id, b.id);
  assert.equal(dailyPuzzle([], NOW), undefined);
  const s = freshStudy();
  assert.equal(dailyDone(s, a.id, NOW), false);
  recordSolve(s, a.id, true, NOW);
  assert.equal(dailyDone(s, a.id, NOW), true);
  assert.equal(dailyDone(s, a.id, NOW + 2 * DAY), false);
});

test('heat grid ends with the current week and scales to the goal', async () => {
  const { heatGrid } = await import('../achievements.js');
  const s = freshStudy();
  s.activity[isoDay(NOW)] = 5;
  s.activity[isoDay(NOW - DAY)] = 1;
  const cols = heatGrid(s, NOW, 12);
  assert.equal(cols.length, 12);
  assert.ok(cols.every((c) => c.length === 7));
  const cells = cols.flat();
  assert.equal(cells.find((c) => c.day === isoDay(NOW)).level, 4);
  assert.equal(cells.find((c) => c.day === isoDay(NOW - DAY)).level, 1);
  assert.equal(cells.find((c) => c.day === isoDay(NOW + DAY))?.level ?? -1, -1);
});

test('reachedGoal fires only on the crossing solve', async () => {
  const { reachedGoal } = await import('../achievements.js');
  assert.equal(reachedGoal(4, 5, 5), true);
  assert.equal(reachedGoal(5, 6, 5), false);
  assert.equal(reachedGoal(2, 3, 5), false);
});

test('long streaks earn the 14- and 30-day badges', () => {
  const s = freshStudy();
  for (let d = 13; d >= 0; d--) countActivity(s, NOW - d * DAY);
  const got = (st) =>
    badges(bank, st, NOW)
      .filter((b) => b.earned)
      .map((b) => b.id);
  assert.ok(got(s).includes('streak14'));
  assert.ok(!got(s).includes('streak30'));
  for (let d = 29; d >= 14; d--) countActivity(s, NOW - d * DAY);
  assert.ok(got(s).includes('streak30'));
});
