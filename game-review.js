// Looks a finished game over with the KataGo network: Black's winning chance after every move, then
// a short search at the largest drops to confirm them and to find what would have been better.
import { empty, move } from './engine.js';
import { handicapPoints, recordKomi } from './game-record.js';
import { evaluate, features } from './katago-net.js';
import { netSearch } from './katago-bot.js';

const SUSPECTS = 6,
  MAX_MISTAKES = 3,
  /** A confirmed loss of winning chance worth a card. */
  MIN_LOSS = 0.08;

/**
 * @param {Parameters<typeof netSearch>[0]} net @param {import('./game-record.js').GameRecord} record
 * @param {{ onProgress?: (done: number, total: number) => void, timeMs?: number, visits?: number }} [opts]
 */
export function reviewGame(net, record, { onProgress, timeMs = 1500, visits = 64 } = {}) {
  const n = record.size,
    komi = recordKomi(record),
    total = record.moves.length + 1 + SUSPECTS;
  let board = empty(n);
  for (const p of handicapPoints(n, record.handicap || 0)) board[p] = 1;
  const history = [board.join('')],
    /** @type {number[]} */
    points = [],
    /** @type {{ board: number[], history: string[], recent: number[], color: number }[]} */
    positions = [],
    /** @type {number[]} */
    graph = [];
  let color = record.handicap ? 2 : 1;
  for (let k = 0; k <= record.moves.length; k++) {
    const recent = points.slice(-5),
      r = evaluate(net, features(board, n, color, recent, komi), n),
      mine = r.winrate + 0.5 * (1 - r.winrate - r.lossrate);
    positions.push({ board, history: [...history], recent, color });
    graph.push(color === 1 ? mine : 1 - mine);
    onProgress?.(k + 1, total);
    if (k === record.moves.length) break;
    const m = record.moves[k];
    if (m.point !== -1) {
      const played = move(board, m.point, m.color, n, history);
      if ('error' in played) throw Error(played.error);
      board = played.board;
      history.push(board.join(''));
    }
    points.push(m.point);
    color = 3 - m.color;
  }
  const search = (/** @type {number} */ k) => {
    const p = positions[k];
    return netSearch(net, p.board, n, p.color, p.history, p.recent, komi, {
      timeMs,
      maxVisits: visits,
    });
  };
  const suspects = record.moves
    .map((m, k) => ({ m, k, drop: graph[k] - graph[k + 1] }))
    .filter(({ m, drop }) => m.color === 1 && drop > 0.03)
    .sort((a, b) => b.drop - a.drop)
    .slice(0, SUSPECTS);
  const mistakes = [];
  let step = record.moves.length + 1;
  for (const { m, k } of suspects) {
    /** @type {{ point: number, winrate: number, moves?: { point: number, winrate: number, visits: number }[] }} */
    const before = search(k),
      loss = before.winrate - (1 - search(k + 1).winrate);
    onProgress?.(++step, total);
    if (loss < MIN_LOSS || before.point === m.point || before.point < 0) continue;
    const options = before.moves || [],
      most = options[0]?.visits || 0,
      accept = options
        .filter(
          (o) =>
            o.point >= 0 &&
            o.point !== m.point &&
            o.visits >= Math.max(2, most * 0.2) &&
            o.winrate >= before.winrate - 0.05
        )
        .map((o) => o.point);
    mistakes.push({
      move: k + 1,
      played: m.point,
      best: before.point,
      accept: [...new Set([before.point, ...accept])],
      loss: Math.min(1, loss),
      last: positions[k].recent.at(-1) ?? -1,
      setup: positions[k].board.map((c, i) => [i, c]).filter((s) => s[1]),
    });
  }
  mistakes.sort((a, b) => b.loss - a.loss);
  return { graph, mistakes: mistakes.slice(0, MAX_MISTAKES).sort((a, b) => a.move - b.move) };
}
