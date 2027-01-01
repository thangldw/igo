// Internal rank estimate from confirmed games against the bot levels. Elo-style with 100 rating
// points per kyu (0 = 30 kyu). Bot ratings come from comparing the bots' moves with those of rated
// players, so they are rough: a player's real rank can be several kyu away.
import { readItem, writeItem } from './lesson-storage.js';

export const RANK_KEY = 'igo-rank-v1';
/**
 * Bot strength per level on 9x9, weakest first. Rough figures from two measurements (December 2026):
 * - In positions from 104 ranked OGS games, the network judged how much each bot's move gave away
 *   compared with the rated player's. This sets the scale for the levels that use the network.
 * - The bots played whole games against each other. This places `search`, `mcts` and `master`, which
 *   the first method rated far too low: they give away a little often but seldom blunder.
 * `net` is entered below its measured 1 kyu, as the judge is the same network; `netpro` is a guess.
 */
export const BOT_RATING = {
  easy: 0,
  basic: 300,
  search: 600,
  net20: 1000,
  mcts: 1600,
  net13: 1700,
  master: 1800,
  net10: 2000,
  net7: 2300,
  net: 2800,
  netpro: 3100,
};
/**
 * The Monte Carlo bots lose strength on bigger boards. `mcts` won 28 of 33 games against `net20` on
 * 13x13 but only 6 of 18 on 19x19; `master` is assumed to stay two ranks above it.
 */
const ON_BOARD = /** @type {Record<number, Record<string, number>>} */ ({
  13: { mcts: 1300, master: 1500 },
  19: { mcts: 900, master: 1100 },
});
/** @param {string} level @param {number} size */
export const botRating = (level, size) =>
  ON_BOARD[size]?.[level] ?? BOT_RATING[/** @type {keyof typeof BOT_RATING} */ (level)] ?? 300;
/** Levels from weakest to strongest on this board. @param {number} size */
export const levelOrder = (size) =>
  Object.keys(BOT_RATING).sort((a, b) => botRating(a, size) - botRating(b, size));
const START = 500;
/** Ranks one handicap stone is worth, as in the OGS rating formula: more on smaller boards. */
const STONE_RANKS = /** @type {Record<number, number>} */ ({ 9: 6, 13: 3, 19: 1 });

/** @typedef {{ id: string, at: number, level: string, size: number, handicap: number, result: string, won: boolean }} GameResult */

/** @param {number} r */
export function rankName(r) {
  const kyu = Math.min(30, 30 - Math.floor(r / 100));
  return kyu >= 1 ? `${kyu} kyu` : `${1 - kyu} dan`;
}

/** Stable id for a game record, so re-confirming the same game replaces its earlier result. @param {{ size: number, moves: { color: number, point: number }[] }} record */
export function gameId(record) {
  let h = 2166136261;
  for (const m of record.moves) h = Math.imul(h ^ (m.color * 1000 + m.point + 7), 16777619);
  return `${record.size}-${record.moves.length}-${(h >>> 0).toString(36)}`;
}

/**
 * Folds results in order into a rating. Larger boards count more; handicap stones lower the
 * opponent's effective strength for the player (the first stone counts for half).
 * @param {GameResult[]} results
 */
export function ratingFrom(results) {
  let r = START,
    games = 0;
  for (const g of results) {
    const base = botRating(g.level, g.size),
      opponent = base - (g.handicap ? g.handicap - 0.5 : 0) * (STONE_RANKS[g.size] ?? 1) * 100,
      expected = 1 / (1 + 10 ** ((opponent - r) / 400)),
      weight = g.size >= 19 ? 1.4 : g.size >= 13 ? 1.2 : 1,
      k = Math.max(24, 80 / (1 + games / 6)) * weight;
    r += k * ((g.won ? 1 : 0) - expected);
    games++;
  }
  return Math.round(r);
}

/** Consecutive local days, ending today or yesterday, with at least one confirmed game. @param {GameResult[]} results @param {number} now */
export function dayStreak(results, now = Date.now()) {
  const day = (/** @type {number} */ t) => {
    const d = new Date(t);
    return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  };
  const days = new Set(results.map((g) => day(g.at)));
  let d = day(now);
  if (!days.has(d)) d--;
  let streak = 0;
  while (days.has(d)) {
    streak++;
    d--;
  }
  return streak;
}

/** @param {GameResult[]} results @param {string} level */
export function suggestion(results, level) {
  const recent = results.filter((g) => g.level === level).slice(-3);
  const order = Object.keys(BOT_RATING),
    next = order[order.indexOf(level) + 1];
  if (recent.length === 3 && recent.every((g) => g.won) && next)
    return 'Bạn thắng 3 ván liền ở mức này. Thử mức máy cao hơn.';
  if (recent.length === 3 && recent.every((g) => !g.won))
    return 'Thua 3 ván liền ở mức này. Thử nhận chấp 2–3 quân hoặc hạ một mức.';
  return '';
}

/** @returns {GameResult[]} */
export function loadResults() {
  try {
    const list = JSON.parse(readItem(RANK_KEY) || '[]');
    return Array.isArray(list) ? list.filter((g) => g && typeof g.id === 'string') : [];
  } catch {
    return [];
  }
}

/** Adds or replaces a result; returns the rating before and after. @param {GameResult} result */
export function recordResult(result) {
  const list = loadResults().filter((g) => g.id !== result.id);
  const before = ratingFrom(list);
  list.push(result);
  writeItem(RANK_KEY, JSON.stringify(list.slice(-500)));
  return { before, after: ratingFrom(list), list };
}

/** Removes a result (used when a confirmed game is reopened). @param {string} id */
export function dropResult(id) {
  writeItem(RANK_KEY, JSON.stringify(loadResults().filter((g) => g.id !== id)));
}
