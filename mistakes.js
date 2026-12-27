// Cards made from the reader's own games: a position where a clearly better move was available.
import { empty, move } from './engine.js';
import { coordinate } from './board-view.js';
import { readItem, writeItem } from './lesson-storage.js';

export const MISTAKES_KEY = 'igo-mistakes-v1',
  MINE = 'mine';
const MAX_CARDS = 120;

/**
 * @typedef {{ id: string, at: number, size: number, setup: number[][], last: number, move: number,
 *   played: number, best: number, accept: number[], loss: number }} Mistake
 *   `loss` is the drop in winning chance, 0 to 1; `accept` holds every move graded as good.
 */

/** @param {any} m @returns {m is Mistake} */
function valid(m) {
  if (!m || !/^m-[\w-]{1,60}$/.test(m.id) || ![9, 13, 19].includes(m.size)) return false;
  const point = (/** @type {any} */ p) => Number.isInteger(p) && p >= 0 && p < m.size * m.size;
  if (
    !Array.isArray(m.setup) ||
    !m.setup.every(
      (/** @type {any} */ s) => Array.isArray(s) && point(s[0]) && [1, 2].includes(s[1])
    )
  )
    return false;
  const taken = new Set(m.setup.map((/** @type {number[]} */ s) => s[0]));
  return (
    Array.isArray(m.accept) &&
    m.accept.length > 0 &&
    m.accept.every((/** @type {any} */ p) => point(p) && !taken.has(p)) &&
    m.accept.includes(m.best) &&
    (m.played === -1 || point(m.played)) &&
    (m.last === -1 || point(m.last)) &&
    Number.isInteger(m.move) &&
    Number.isFinite(m.at) &&
    Number.isFinite(m.loss)
  );
}

/** @param {string | null} raw @returns {Mistake[]} */
export function parseMistakes(raw) {
  try {
    const list = JSON.parse(raw || '[]');
    return Array.isArray(list) ? list.filter(valid).slice(-MAX_CARDS) : [];
  } catch {
    return [];
  }
}
export const loadMistakes = () => parseMistakes(readItem(MISTAKES_KEY));

/**
 * Turns the findings of one game into cards and stores them, replacing earlier cards of that game.
 * @param {string} gameId @param {number} size @param {Omit<Mistake, 'id' | 'at' | 'size'>[]} found
 * @param {number} [now]
 */
export function saveMistakes(gameId, size, found, now = Date.now()) {
  const prefix = `m-${gameId}-`,
    fresh = found.map((f) => ({ ...f, id: prefix + f.move, at: now, size })),
    kept = loadMistakes().filter((m) => !m.id.startsWith(prefix));
  return writeItem(MISTAKES_KEY, JSON.stringify([...kept, ...fresh].slice(-MAX_CARDS)));
}

/** @param {Mistake} m the card as a training puzzle */
export function mistakePuzzle(m) {
  const name = (/** @type {number} */ p) => (p === -1 ? 'bỏ lượt' : coordinate(p, m.size)),
    others = m.accept.filter((p) => p !== m.best).map(name);
  return {
    ...m,
    kind: 'mistake',
    stage: MINE,
    topic: 'Từ ván của bạn',
    title: `Ván của bạn · nước ${m.move}`,
    prompt: `Bạn cầm Đen. Ở đây bạn đã ${m.played === -1 ? 'bỏ lượt' : `đi ${name(m.played)}`}. Tìm nước tốt hơn.`,
    explanation:
      `KataGo chọn ${name(m.best)}${others.length ? `; ${others.join(', ')} cũng tốt` : ''}. ` +
      `${m.played === -1 ? 'Bỏ lượt' : `Nước ${name(m.played)}`} làm cơ hội thắng giảm khoảng ${Math.round(m.loss * 100)}%. ` +
      'Thử nghĩ xem nước tốt hơn cứu nhóm nào, đe dọa nhóm nào hoặc giành vùng nào. ' +
      'Đây là đánh giá của một mạng nhỏ đọc trong thời gian ngắn, không phải lời giải đã chứng minh.',
  };
}

/** The board before and after a move of a card; null when the move is illegal. @param {{ size: number, setup: number[][] }} m @param {number} point */
export function tryMove(m, point) {
  const b = empty(m.size);
  for (const [p, c] of m.setup) b[p] = c;
  const r = move(b, point, 1, m.size, [b.join('')]);
  return 'error' in r ? null : r.board;
}

/** Which part of the board a point is in, as a first hint. @param {number} point @param {number} n */
export function areaName(point, n) {
  const third = (/** @type {number} */ v) => Math.min(2, Math.floor((v * 3) / n)),
    r = third(Math.floor(point / n)),
    c = third(point % n);
  if (r === 1 && c === 1) return 'giữa bàn';
  if (r === 1) return c ? 'cạnh phải' : 'cạnh trái';
  if (c === 1) return r ? 'cạnh dưới' : 'cạnh trên';
  return `góc ${r ? 'dưới' : 'trên'} bên ${c ? 'phải' : 'trái'}`;
}
