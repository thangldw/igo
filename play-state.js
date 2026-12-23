// Shared state and tiny helpers of a game against the computer.

import { createSearchClient } from './search-client.js';
import { createGameClock } from './game-clock.js';
import { coordinate } from './board-view.js';

/** @type {(id: string) => any} DOM lookups are by known ids in the page markup. */
export const $ = (id) => document.getElementById(id);

export const search = createSearchClient();

/**
 * @typedef {{ board: number[], history: string[], last: number, captures: number[], passes: number,
 *   moveCount: number }} Snapshot
 * @typedef {{ color: number, point: number }} GameMove
 * @typedef {{
 *   live: boolean, n: number, board: number[], history: string[], snapshots: Snapshot[],
 *   last: number, passes: number, ended: boolean, captures: number[], selected: number,
 *   busy: boolean, epoch: number, gameMoves: GameMove[], deadStones: Set<number>, result: string,
 *   pendingPoint: number, handicap: number, komi: number, rules: 'chinese' | 'japanese'
 * }} AppState  `live` is true once a game has been started or resumed on this page.
 */
/** @type {AppState} */
export const app = {
  live: false,
  n: 9,
  board: [],
  history: [],
  snapshots: [],
  last: -1,
  passes: 0,
  ended: false,
  captures: [0, 0],
  selected: -1,
  busy: false,
  epoch: 0,
  gameMoves: [],
  deadStones: new Set(),
  result: '',
  pendingPoint: -1,
  handicap: 0,
  komi: 6.5,
  rules: 'chinese',
};

/** @param {number} i */
export const pointName = (i) => coordinate(i, app.n);

/** @param {string} text @param {string} [type] */
export function message(text, type = '') {
  $('feedback').textContent = text;
  $('feedback').className = type;
}

export const clock = createGameClock({
  element: $('game-clock'),
  getLimit: () => Number($('clock-limit').value),
  isRunning: () => !app.busy && document.body.dataset.at === 'game',
  onExpire: () =>
    message('Hết giờ do bạn đặt. Ván tập vẫn tiếp tục; đây chỉ là nhắc nhịp suy nghĩ.'),
});
