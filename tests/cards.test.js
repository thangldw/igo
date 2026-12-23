import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../lessons.js';
import { lessonNotes, openingLine } from '../lesson-notes.js';
import { cardState, puzzleCard, taskText } from '../train-view.js';
import { positionSvg } from '../stone-art.js';
import { allowed, cleanEvent } from '../metrics.js';
import { LEVELS } from '../opponents.js';
import { BOT_RATING } from '../play-rank.js';
import { recordMiss, recordSolve, freshStudy, needsReview } from '../study-state.js';

test('every lesson has a card line and an opening line; first two decks keep it to two sentences', () => {
  assert.deepEqual(Object.keys(lessonNotes).sort(), lessons.map((l) => l.id).sort());
  for (const l of lessons) {
    assert.ok(lessonNotes[l.id].rule, l.id);
    assert.ok(openingLine(l).length > 20, l.id);
    if (l.level !== 'advanced')
      assert.ok(
        openingLine(l)
          .split(/[.?!](?:\s|$)/)
          .filter(Boolean).length <= 2,
        l.id
      );
  }
});

test('advanced lessons keep the assumptions of the task', () => {
  const say = (i) => openingLine(lessons.find((l) => l.id === `advanced-${i}`));
  assert.match(say(0), /không bắt buộc/);
  assert.match(say(1), /một biến cụ thể/);
  assert.match(say(2), /không thể nối/);
  for (const i of [3, 4, 5])
    assert.equal(say(i), lessons.find((l) => l.id === `advanced-${i}`).description);
});

test('cardState follows the study record', () => {
  const day = 86400000,
    now = Date.now();
  const s = freshStudy();
  assert.equal(cardState(undefined), 'new');
  recordMiss(s, 'a', now);
  assert.equal(cardState(s.records.a), 'new');
  recordSolve(s, 'a', false, now);
  assert.equal(cardState(s.records.a), 'solved');
  recordSolve(s, 'b', true, now);
  assert.equal(cardState(s.records.b), 'clean');
  recordSolve(s, 'b', true, now + day);
  assert.equal(cardState(s.records.b), 'retained');
});

test('a card names its state in words, not only in colour', () => {
  const s = freshStudy(),
    puzzle = { id: 'x', title: 'Bài thử', topic: 'T', size: 5, setup: [[12, 1]] };
  assert.match(puzzleCard(puzzle, undefined, { number: 3 }), /back/);
  recordSolve(s, 'x', true, Date.now() - 5 * 86400000);
  const due = needsReview(s.records.x);
  assert.equal(due, true);
  assert.match(puzzleCard(puzzle, s.records.x, { due }), /Tự giải, cần ôn/);
});

test('taskText states the number of moves for reading puzzles and the full prompt for questions', () => {
  assert.match(taskText({ kind: 'reading', depth: 1 }), /Bắt nhóm trắng .* bằng một nước/);
  assert.match(taskText({ kind: 'reading', depth: 5, goal: 'eyes' }), /hai mắt .* 3 nước/);
  assert.equal(taskText({ kind: 'quiz', prompt: 'Hỏi gì?' }), 'Hỏi gì?');
});

test('positionSvg draws one circle per stone and a pair of stones without a position', () => {
  const circles = (svg) => svg.match(/<circle/g).length;
  assert.equal(circles(positionSvg({ size: 5, setup: [[0, 1], [6, 2], [24, 1]] })), 3); // prettier-ignore
  assert.equal(circles(positionSvg({ size: 0, setup: [] })), 2);
});

test('every bot level is an opponent card', () => {
  assert.deepEqual(LEVELS.map((l) => l.id), Object.keys(BOT_RATING)); // prettier-ignore
});

test('usage events carry only known short fields', () => {
  assert.deepEqual(
    cleanEvent({ level: 'easy', size: 9, moves: [1, 2], note: 'bí mật', sgf: '(;B[aa])' }),
    { project: 'igo', level: 'easy', size: '9' }
  );
  assert.deepEqual(cleanEvent({ lesson: 'một câu dài có dấu cách' }), { project: 'igo' });
});

test('Do Not Track and Global Privacy Control turn counting off', () => {
  assert.equal(allowed({ doNotTrack: '1' }), false);
  assert.equal(allowed({ doNotTrack: null, globalPrivacyControl: true }), false);
  assert.equal(allowed({ doNotTrack: null }), true);
});
