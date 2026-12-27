// Board rendering and point clicks for a game against the computer.

import { group } from './engine.js';
import { areaScore, territoryScore } from './area-score.js';
import {
  scoreSummary,
  territorySummary,
  resultCode,
  resultText,
  turnText,
  capturedText,
} from './game-text.js';
import {
  coordinate,
  colorName,
  isStarPoint,
  span,
  createPoint,
  appendStone,
  appendEdgeLabels,
} from './board-view.js';
import { $, app, message, pointName } from './play-state.js';
import { playGameMove, toggleDeadGroup } from './game-flow.js';
import { feel } from './game-feel.js';
import { kuroSvg } from './stone-art.js';
import { inviteHtml } from './support.js';

function scoreDetails() {
  const dead = [...app.deadStones];
  const japanese = app.rules === 'japanese';
  const s = japanese
    ? territoryScore(app.board, app.n, dead, app.captures, app.komi)
    : areaScore(app.board, app.n, dead, app.komi);
  $('score-detail').textContent = japanese
    ? territorySummary(/** @type {any} */ (s), app.komi)
    : scoreSummary(/** @type {any} */ (s), app.komi);
  const locked = Boolean(app.result);
  $('score-result').textContent = `Tạm tính: ${resultText(resultCode(s))}`;
  if (locked) showResult();
  /** @type {HTMLSelectElement} */ ($('score-rule')).disabled = locked;
  return s;
}

/** The card shown once the score is settled. */
function showResult() {
  const won = app.result.startsWith('B');
  $('result-face').innerHTML = kuroSvg(won ? 'cheer' : 'happy');
  $('result-title').textContent = won
    ? 'Bạn thắng rồi!'
    : app.result === '0'
      ? 'Hòa nhau!'
      : 'Máy thắng ván này';
  $('result-text').textContent = resultText(app.result);
  $('result-invite').innerHTML = won ? inviteHtml() : '';
}

export function draw() {
  const root = $('board');
  root.replaceChildren();
  root.style.setProperty('--n', String(app.n));
  root.dataset.size = String(app.n);
  const scored = app.ended ? scoreDetails() : null,
    pending = app.pendingPoint >= 0;
  $('scoring-panel').hidden = !app.ended || Boolean(app.result);
  $('result-card').hidden = !app.result;
  if (!app.result) $('analysis-panel').hidden = true;
  $('confirm-point').hidden = $('cancel-point').hidden = !pending;
  $('pass').hidden = pending || app.ended;
  $('undo').hidden = pending || Boolean(app.result);
  $('pass').disabled = app.busy;
  $('undo').disabled = app.busy || !app.snapshots.length;
  for (const id of ['export-game', 'review-game', 'analyze-game', 'confirm-point'])
    $(id).disabled = app.busy;
  const liberties =
    app.selected >= 0 && app.board[app.selected]
      ? group(app.board, app.selected, app.n).liberties
      : [];
  for (let i = 0; i < app.board.length; i++) {
    const button = createPoint(i, app.n);
    if (isStarPoint(i, app.n)) button.append(span('star-point'));
    if (i === app.pendingPoint) button.classList.add('pending-point');
    if (app.deadStones.has(i)) button.classList.add('dead-stone');
    if (scored && !app.board[i] && scored.owners[i])
      button.classList.add(scored.owners[i] === 1 ? 'black-area' : 'white-area');
    button.setAttribute(
      'aria-label',
      `${coordinate(i, app.n)}: ${colorName(app.board[i])}${liberties.includes(i) ? ', khí' : ''}`
    );
    const since = Date.now() - feel.at;
    if (app.board[i]) {
      const stone = appendStone(button, app.board[i], app.last === i);
      // Keep animations continuous across redraws by offsetting them by the time already elapsed.
      if (i === feel.point && since < 400) {
        stone.classList.add('placed');
        stone.style.animationDelay = `-${since}ms`;
      }
    } else if (since < 600) {
      const gone = feel.captured.find((g) => g.point === i);
      if (gone) {
        const ghost = appendStone(button, gone.color, false);
        ghost.classList.add('captured-ghost');
        ghost.style.animationDelay = `-${since}ms`;
      }
    }
    if (!app.board[i] && liberties.includes(i)) button.append(span('liberty'));
    button.onclick = () => click(i);
    appendEdgeLabels(button, i, app.n);
    root.append(button);
  }
  $('turn').textContent = turnText({ ended: app.ended, busy: app.busy });
  $('captured').textContent = capturedText(app.captures);
}

/** Clicking an occupied point selects its group so liberties can be shown. */
/** @param {number} i */
function selectGroup(i) {
  app.selected = $('show-liberties').checked ? i : -1;
  draw();
  if (app.selected >= 0) message(`Nhóm này có ${group(app.board, i, app.n).liberties.length} khí.`);
}

/** @param {number} i @param {boolean} [confirmed] */
export function click(i, confirmed = false) {
  if (app.busy) return;
  if (app.ended) return toggleDeadGroup(i);
  if (!app.board[i] && $('confirm-move').checked && !confirmed) {
    app.pendingPoint = i;
    message(`Đã chọn ${pointName(i)}. Bấm “Đặt quân” để đi, hoặc chọn điểm khác.`);
    draw();
    return;
  }
  app.pendingPoint = -1;
  if (app.board[i]) return selectGroup(i);
  playGameMove(i);
}
