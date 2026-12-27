// Answering and playing puzzles: attempts, hints, feedback and results.

import { group } from './engine.js';
import {
  refutationSteps,
  wrongMoveText,
  replyText,
  hintText,
  PASS_WRONG_TEXT,
} from './reading-trace.js';
import {
  beginAttempt,
  recordMiss,
  recordSolve,
  reveal,
  eligibleClean,
  isoDay,
} from './study-state.js';
import { badges, studyLevel, newlyEarned, reachedGoal } from './achievements.js';
import { celebrate } from './train-panels.js';
import { $, ask, coordinate, feedback, save, train } from './train-state.js';
import { draw } from './train-board.js';
import { puzzleCard } from './train-view.js';
import { areaName, tryMove } from './mistakes.js';
import { bump } from './coach-store.js';

function startAttempt() {
  if (!train.attemptStarted) {
    beginAttempt(train.study, train.puzzle.id);
    train.attemptStarted = true;
    save();
  }
}

export function markAssisted() {
  startAttempt();
  train.assisted = true;
  reveal(train.study, train.puzzle.id);
  save();
}

/** @param {string} text */
function fail(text) {
  startAttempt();
  train.wrong++;
  if (train.wrong === 1) recordMiss(train.study, train.puzzle.id);
  train.streak = 0;
  reveal(train.study, train.puzzle.id);
  save();
  feedback(text, 'error');
  if (train.mode === 'test') {
    train.finished = true;
    train.testResults.push({
      id: train.puzzle.id,
      correct: false,
      ms: Date.now() - train.startedAt,
    });
    $('explanation-wrap').hidden = false;
    for (const b of $('answers').children) b.disabled = true;
  }
  draw();
}

function success() {
  train.finished = true;
  const clean = train.wrong === 0 && !train.assisted && eligibleClean(train.study, train.puzzle.id);
  const before = badges(train.bank, train.study),
    lvlBefore = studyLevel(train.bank, train.study).level,
    todayBefore = train.study.activity?.[isoDay(Date.now())] || 0;
  recordSolve(train.study, train.puzzle.id, clean);
  bump('cardsDone');
  // Revealing the explanation prevents immediate replay from counting as fresh recall.
  reveal(train.study, train.puzzle.id);
  save();
  if (train.mode !== 'test') {
    const fresh = newlyEarned(before, badges(train.bank, train.study)),
      lvl = studyLevel(train.bank, train.study);
    // Session streak: problems in a row solved without a wrong move or help.
    train.streak = train.wrong === 0 && !train.assisted ? train.streak + 1 : 0;
    if (fresh.length) celebrate(fresh[0].icon, `Huy hiệu mới: ${fresh[0].name}`);
    else if (lvl.level > lvlBefore) celebrate('⬆️', `Lên cấp ${lvl.level} · ${lvl.title}`);
    else if (
      reachedGoal(
        todayBefore,
        train.study.activity?.[isoDay(Date.now())] || 0,
        train.study.goal || 5
      )
    )
      celebrate('🎯', `Đủ ${train.study.goal || 5} bài hôm nay. Giỏi lắm!`);
    else if ([3, 5, 10, 20].includes(train.streak))
      celebrate('🔥', `${train.streak} bài liên tiếp không sai!`);
  }
  if (train.mode === 'test')
    train.testResults.push({
      id: train.puzzle.id,
      correct: train.wrong === 0 && !train.assisted,
      ms: Date.now() - train.startedAt,
    });
  train.solvedIds.add(train.puzzle.id);
  $('explanation-wrap').hidden = false;
  for (const button of $('answers').children) button.disabled = true;
  feedback(
    clean
      ? 'Đúng, tự giải ở lần thử đầu. Thẻ này sẽ quay lại từ ngày mai để bạn nhớ lâu.'
      : 'Đã giải. Hôm khác thử lại không gợi ý để ghi nhận tự giải nhé.',
    'success'
  );
  const card = puzzleCard(train.puzzle, train.study.records[train.puzzle.id]);
  $('won').hidden = false;
  $('won-card').innerHTML = `<div class="flip">${card}</div>`;
  $('won-title').textContent = clean ? 'Tự lật được một thẻ' : 'Bạn vừa lật một thẻ';
  draw();
  $('next').focus({ preventScroll: true });
  $('next').scrollIntoView({ block: 'nearest' });
}

/** @param {number} choice @param {HTMLButtonElement} button */
export function answer(choice, button) {
  if (train.finished || train.busy) return;
  startAttempt();
  if (choice === train.puzzle.answer) {
    button.className = 'correct';
    success();
  } else {
    button.className = 'incorrect';
    button.disabled = true;
    fail(
      'Chưa đúng. Đọc lại điều kiện trong đề. ' +
        (train.mode === 'test' ? train.puzzle.explanation : '')
    );
  }
}

/** @param {number} point */
export async function selectPoint(point) {
  if (!train.puzzle || train.busy || train.finished) return;
  if (train.viewStep >= 0) {
    feedback('Đang xem lại chuỗi. Bấm “Trở lại thế hiện tại” để tiếp tục.');
    return;
  }
  if (train.board[point]) {
    if (train.puzzle.kind === 'reading' && $('inspect').checked) {
      train.selected = point;
      markAssisted();
      draw();
      feedback(
        `Nhóm tại ${coordinate(point, train.puzzle.size)} có ${group(train.board, point, train.puzzle.size).liberties.length} khí.`
      );
    }
    return;
  }
  if (train.puzzle.kind === 'quiz') {
    // A lettered point is the same as its answer button.
    const i = train.puzzle.points?.indexOf(point) ?? -1,
      button = $('answers').children[i];
    if (button && !button.disabled) answer(i, button);
    return;
  }
  if (train.puzzle.kind === 'mistake') return tryBetter(point);
  await play(point);
}

/** A move on a card from the reader's own game. Large boards ask for a second tap. @param {number} point */
function tryBetter(point) {
  const { size, accept, played } = train.puzzle,
    name = coordinate(point, size);
  if (size > 9 && train.pending !== point) {
    train.pending = point;
    feedback(`Chạm ${name} lần nữa để đi.`);
    return draw();
  }
  train.pending = -1;
  const board = tryMove(train.puzzle, point);
  if (!board) {
    feedback(`Không đi được ở ${name}. Chọn điểm khác.`);
    return draw();
  }
  startAttempt();
  if (!accept.includes(point))
    return fail(
      point === played
        ? `${name} chính là nước bạn đã đi. Tìm nước khác nhé.`
        : `KataGo đánh giá ${name} thấp hơn những nước tốt nhất. Thử xem nhóm nào đang yếu.`
    );
  train.board = board;
  train.last = point;
  success();
}

/** Two hints: the part of the board, then the point itself. @param {boolean} show true for the answer at once */
function hintBetter(show) {
  if (train.busy || train.finished) return;
  markAssisted();
  const { best, size } = train.puzzle;
  if (!show && !train.hintLevel) {
    train.hintLevel = 1;
    feedback(`Nhìn vào ${areaName(best, size)}.`);
  } else {
    train.hinted = train.pending = best;
    feedback(`Đi ${coordinate(best, size)}. Chạm vào điểm đó để xem vì sao.`);
  }
  draw();
}

/** @param {number} point */
export async function play(point) {
  if (
    !train.puzzle ||
    train.puzzle.kind !== 'reading' ||
    train.busy ||
    train.finished ||
    train.viewStep >= 0
  )
    return;
  startAttempt();
  train.busy = true;
  const currentEpoch = train.epoch;
  draw();
  const result = await ask('check', point);
  if (currentEpoch !== train.epoch) return;
  train.busy = false;
  train.hinted = -2;
  train.selected = -1;
  if (result.status === 'unknown') {
    feedback(
      'Bộ đọc vượt giới hạn tính toán hoặc chưa tải được. Nước này chưa được chấm; thử nước khác hoặc tải lại trang.'
    );
    train.autoPlay = false;
    draw();
    return;
  }
  if (result.status === 'invalid') {
    train.autoPlay = false;
    fail(result.message);
    return;
  }
  if (result.status === 'wrong') {
    train.autoPlay = false;
    if (point === -1) {
      fail(PASS_WRONG_TEXT);
      return;
    }
    if (result.counter !== undefined) {
      const steps = refutationSteps(
        train.board,
        point,
        result.counter,
        train.puzzle.size,
        train.history
      );
      if (steps.length) {
        train.trace.push(...steps);
        train.viewStep = train.trace.length - 1;
      }
    }
    fail(wrongMoveText(result, train.puzzle));
    return;
  }
  if (result.status === 'cancelled') return;
  train.trace.push({ board: [...result.playerBoard], point, color: 1 });
  if (result.status === 'continue')
    train.trace.push({ board: [...result.board], point: result.reply, color: 2 });
  train.board = result.board;
  train.history = result.history;
  train.remaining = result.remaining;
  train.last = result.status === 'continue' ? result.reply : point;
  if (result.status === 'solved') {
    train.autoPlay = false;
    success();
    return;
  }
  feedback(replyText(result, train.puzzle.size));
  draw();
  if (train.autoPlay) await getHint(true);
}

export async function getHint(playIt = false) {
  if (train.puzzle?.kind === 'mistake') return hintBetter(playIt);
  if (
    !train.puzzle ||
    train.puzzle.kind !== 'reading' ||
    train.busy ||
    train.finished ||
    train.mode === 'test' ||
    train.viewStep >= 0
  )
    return;
  markAssisted();
  if (!playIt && train.hintLevel === 0) {
    train.hintLevel = 1;
    train.selected = train.puzzle.target;
    const libs = group(train.board, train.puzzle.target, train.puzzle.size).liberties.length;
    feedback(hintText(1, { size: train.puzzle.size, liberties: libs }));
    draw();
    return;
  }
  train.busy = true;
  const currentEpoch = train.epoch;
  draw();
  const result = await ask('hint');
  if (currentEpoch !== train.epoch) return;
  train.busy = false;
  if (result.status !== 'hint') {
    train.autoPlay = false;
    feedback('Chưa tính được gợi ý trong giới hạn. Bạn có thể thử lại bài.');
    draw();
    return;
  }
  if (!playIt && train.hintLevel === 1) {
    train.hintLevel = 2;
    feedback(hintText(2, { size: train.puzzle.size, point: result.point }));
    draw();
    return;
  }
  train.hintLevel = 3;
  train.hinted = result.point;
  feedback(hintText(3, { size: train.puzzle.size, point: result.point }));
  draw();
  if (playIt) await play(result.point);
}
