// Looks a finished game over with the KataGo network: Black's winning chance after every move, then
// a short search at the largest drops to confirm them and to find what would have been better.
import { empty, move } from './engine.js';
import { handicapPoints, recordKomi } from './game-record.js';
import { evaluate, features } from './katago-net.js';
import { netSearch } from './katago-bot.js';

const SUSPECTS = 6,
  MAX_MISTAKES = 3,
  /** A confirmed loss of winning chance worth a card. */
  MIN_LOSS = 0.08,
  /** Longest gap between looked-at positions on a slow device. */
  MAX_STRIDE = 12;

/**
 * @param {Parameters<typeof netSearch>[0]} net @param {import('./game-record.js').GameRecord} record
 * @param {{ onProgress?: (done: number, total: number) => void, timeMs?: number, visits?: number,
 *   budgetMs?: number, now?: () => number }} [opts]
 *
 * A slow device would need minutes for every position of a long game. The first positions are timed;
 * if the whole game does not fit in half the budget, only every few positions are looked at, and
 * then all of them inside the stretches where Black lost most. The other half goes to the searches.
 */
export function reviewGame(
  net,
  record,
  { onProgress, timeMs = 1500, visits = 64, budgetMs = 60000, now = () => Date.now() } = {}
) {
  const n = record.size,
    komi = recordKomi(record),
    count = record.moves.length + 1,
    start = now();
  let board = empty(n);
  for (const p of handicapPoints(n, record.handicap || 0)) board[p] = 1;
  const history = [board.join('')],
    /** @type {number[]} */
    points = [],
    /** @type {{ board: number[], history: string[], recent: number[], color: number }[]} */
    positions = [],
    /** @type {(number | undefined)[]} */
    seen = Array(count);
  let color = record.handicap ? 2 : 1;
  for (let k = 0; k <= record.moves.length; k++) {
    positions.push({ board, history: [...history], recent: points.slice(-5), color });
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
  /** Black's chance at position k. @param {number} k */
  const look = (k) => {
    const p = positions[k],
      r = evaluate(net, features(p.board, n, p.color, p.recent, komi), n),
      mine = r.winrate + 0.5 * (1 - r.winrate - r.lossrate);
    seen[k] = p.color === 1 ? mine : 1 - mine;
  };
  // The very first run is slow while the engine compiles, so it is left out of the timing.
  look(0);
  const timed = Math.min(count - 1, 4),
    from = now();
  for (let k = 1; k <= timed; k++) look(k);
  const each = timed ? (now() - from) / timed : 0,
    stride = Math.min(MAX_STRIDE, Math.max(1, Math.ceil((count * each) / (budgetMs / 2)))),
    scan = [];
  for (let k = timed + 1; k < count; k++) if (k % stride === 0 || k === count - 1) scan.push(k);
  const total = scan.length + (stride > 1 ? SUSPECTS : 0) + SUSPECTS;
  let step = 0;
  for (const k of scan) {
    look(k);
    onProgress?.(++step, total);
  }
  if (stride > 1) {
    const known = [...seen.keys()].filter((k) => seen[k] !== undefined),
      gaps = known
        .slice(1)
        .map((to, i) => ({ from: known[i], to, drop: Number(seen[known[i]]) - Number(seen[to]) }))
        .filter((g) => g.to - g.from > 1 && g.drop > 0.03)
        .sort((a, b) => b.drop - a.drop)
        .slice(0, SUSPECTS);
    for (const g of gaps) {
      if (now() - start > budgetMs * 0.7) break;
      for (let k = g.from + 1; k < g.to; k++) look(k);
      onProgress?.(++step, total);
    }
    step = scan.length + SUSPECTS;
  }
  const graph = fill(seen);
  // What is left is shared among the three worst drops: few, but each looked at properly.
  const perSearch = Math.min(6000, Math.max(timeMs, (budgetMs - (now() - start)) / 6));
  const search = (/** @type {number} */ k) => {
    const p = positions[k];
    return netSearch(net, p.board, n, p.color, p.history, p.recent, komi, {
      timeMs: perSearch,
      maxVisits: visits,
      now,
    });
  };
  const suspects = record.moves
    .map((m, k) => ({ m, k, drop: graph[k] - graph[k + 1] }))
    .filter(
      ({ m, k, drop }) =>
        m.color === 1 && drop > 0.03 && seen[k] !== undefined && seen[k + 1] !== undefined
    )
    .sort((a, b) => b.drop - a.drop)
    .slice(0, SUSPECTS);
  const mistakes = [];
  let longest = 0;
  for (const { m, k } of suspects) {
    // Always check the worst drop; after that only what still fits.
    const began = now();
    if (longest && began - start + longest > budgetMs) break;
    /** @type {{ point: number, winrate: number, moves?: { point: number, winrate: number, visits: number }[] }} */
    const before = search(k),
      loss = before.winrate - (1 - search(k + 1).winrate);
    longest = Math.max(longest, now() - began);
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
  return {
    graph,
    mistakes: mistakes.slice(0, MAX_MISTAKES).sort((a, b) => a.move - b.move),
    skimmed: stride > 1,
  };
}

/** Straight lines between the positions that were looked at. @param {(number | undefined)[]} seen */
function fill(seen) {
  const graph = /** @type {number[]} */ ([...seen]);
  let last = 0;
  for (let k = 1; k < graph.length; k++) {
    if (seen[k] === undefined) continue;
    for (let i = last + 1; i < k; i++)
      graph[i] = graph[last] + ((graph[k] - graph[last]) * (i - last)) / (k - last);
    last = k;
  }
  return graph;
}
