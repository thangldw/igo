// Internal rank estimate from confirmed games against the bot levels. Elo-style with 100 rating
// points per kyu (0 = 30 kyu). Bot ratings come from comparing the bots' moves with those of rated
// players, so they are rough: a player's real rank can be several kyu away.
import { readItem, writeItem } from './lesson-storage.js';

export const RANK_KEY = 'igo-rank-v1';
/**
 * Bot strength per level on 9x9, measured in December 2026. In positions from 104 ranked OGS games,
 * each bot chose a move and the network, with search, judged how much it gave away compared with the
 * rated players. The three rule-based bots gave away more than the weakest players there (below 25
 * kyu); the two Monte Carlo bots came out near 27 kyu (95% range 20 to beyond 30). The network's own
 * policy came out near 1 kyu, entered here as 4 kyu because the judge shares its blind spots.
 * `netpro` is too close to the judge to be measured; it is entered a little above `net`.
 */
export const BOT_RATING = {
  easy: 0,
  basic: 100,
  search: 150,
  mcts: 300,
  master: 350,
  net: 2600,
  netpro: 2900,
};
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
    const base = BOT_RATING[/** @type {keyof typeof BOT_RATING} */ (g.level)] ?? 300,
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
  const order = ['easy', 'basic', 'search', 'mcts', 'master', 'net', 'netpro'],
    next = order[order.indexOf(level) + 1];
  if (recent.length === 3 && recent.every((g) => g.won) && next === 'net')
    return 'Bạn thắng 3 ván liền ở mức này. Máy AI mạnh hơn hẳn: thử nhận chấp 4–5 quân trên bàn 9×9.';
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
