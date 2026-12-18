// Monte-Carlo move choice for the stronger bot levels: UCB1 over the heuristic candidate list,
// each visit scored by a light playout (capture/save first, never fill an own eye) counted by area.
import { botCandidates, move } from './engine.js';
import { mulberry32 } from './dead-stones.js';

const flip = (/** @type {number[]} */ b) => b.map((c) => (c ? 3 - c : 0));
const flipHistory = (/** @type {string[]} */ h) =>
  h.map((s) => [...s].map((c) => (c === '0' ? '0' : String(3 - Number(c)))).join(''));

/** @param {number} n */
function adjacency(n) {
  const adj = [];
  for (let i = 0; i < n * n; i++) {
    const a = [];
    if (i % n > 0) a.push(i - 1);
    if (i % n < n - 1) a.push(i + 1);
    if (i >= n) a.push(i - n);
    if (i < n * (n - 1)) a.push(i + n);
    adj.push(a);
  }
  return adj;
}
/** @type {Map<number, number[][]>} */
const adjCache = new Map();

/**
 * Fast in-place playout to the end; returns area ownership (1 black, 2 white, 0 neutral).
 * Superko is ignored here (playouts are capped in length), which is standard for light rollouts.
 * @param {number[]} start @param {number} n @param {number} toMove @param {() => number} rand
 */
export function playout(start, n, toMove, rand) {
  if (!adjCache.has(n)) adjCache.set(n, adjacency(n));
  const adj = /** @type {number[][]} */ (adjCache.get(n)),
    size = n * n,
    b = Int8Array.from(start),
    mark = new Int32Array(size),
    stack = new Int32Array(size);
  let stamp = 0;
  /** Liberty count of the group at p, stopping once `limit` liberties are found; returns [count, lastLiberty]. */
  const libs = (/** @type {number} */ p, /** @type {number} */ limit) => {
    stamp++;
    const c = b[p];
    let top = 0,
      count = 0,
      last = -1;
    stack[top++] = p;
    mark[p] = stamp;
    while (top) {
      const q = stack[--top];
      for (const r of adj[q]) {
        if (mark[r] === stamp) continue;
        mark[r] = stamp;
        if (b[r] === 0) {
          count++;
          last = r;
          if (count >= limit) return [count, last];
        } else if (b[r] === c) stack[top++] = r;
      }
    }
    return [count, last];
  };
  const remove = (/** @type {number} */ p) => {
    const c = b[p];
    let top = 0;
    stack[top++] = p;
    b[p] = 0;
    while (top) {
      const q = stack[--top];
      for (const r of adj[q])
        if (b[r] === c) {
          b[r] = 0;
          stack[top++] = r;
        }
    }
  };
  /** Plays if legal (no suicide); returns false otherwise. */
  const play = (/** @type {number} */ p, /** @type {number} */ c) => {
    if (b[p]) return false;
    b[p] = c;
    let captured = false;
    for (const r of adj[p])
      if (b[r] === 3 - c && libs(r, 1)[0] === 0) (remove(r), (captured = true));
    if (!captured && libs(p, 1)[0] === 0) {
      b[p] = 0;
      return false;
    }
    return true;
  };
  const ownEye = (/** @type {number} */ p, /** @type {number} */ c) =>
    adj[p].every((r) => b[r] === c);
  let color = toMove,
    passes = 0,
    last = -1;
  for (let step = 0, limit = size * 3; step < limit && passes < 2; step++) {
    let played = false;
    if (last >= 0 && rand() < 0.9) {
      // Answer the previous move locally: capture it if in atari, else save an own group it put in atari.
      const urgent = [];
      if (b[last] === 3 - color) {
        const [k, l] = libs(last, 2);
        if (k === 1) urgent.push(l);
      }
      for (const r of adj[last])
        if (b[r] === color) {
          const [k, l] = libs(r, 2);
          if (k === 1) urgent.push(l);
        }
      for (const p of urgent)
        if (play(p, color)) {
          played = true;
          last = p;
          break;
        }
    }
    if (!played) {
      let tries = 0;
      for (; tries < 12; tries++) {
        const p = Math.floor(rand() * size);
        if (!b[p] && !ownEye(p, color) && play(p, color)) {
          played = true;
          last = p;
          break;
        }
      }
      if (!played) {
        const offset = Math.floor(rand() * size);
        for (let k = 0; k < size; k++) {
          const p = (k + offset) % size;
          if (!b[p] && !ownEye(p, color) && play(p, color)) {
            played = true;
            last = p;
            break;
          }
        }
      }
    }
    if (played) passes = 0;
    else {
      passes++;
      last = -1;
    }
    color = 3 - color;
  }
  // Area ownership: stones plus empty points whose neighbours are a single colour (eyes after a full playout).
  const owners = new Array(size);
  for (let p = 0; p < size; p++) {
    if (b[p]) owners[p] = b[p];
    else {
      let c = 0;
      for (const r of adj[p]) c = c === 0 ? b[r] : c === b[r] || b[r] === 0 ? c : -1;
      owners[p] = c > 0 ? c : 0;
    }
  }
  return owners;
}

/** Black's area margin minus komi from a finished playout ownership map. @param {number[]} owners @param {number} komi */
function margin(owners, komi) {
  let m = -komi;
  for (const o of owners) m += o === 1 ? 1 : o === 2 ? -1 : 0;
  return m;
}

/**
 * Probability that Black wins from this position, by plain playouts.
 * @param {number[]} board @param {number} n @param {number} toMove @param {number} komi
 * @param {{ playouts?: number, seed?: number }} [opts]
 */
export function winrate(board, n, toMove, komi, { playouts = 48, seed = 7 } = {}) {
  const rand = mulberry32(seed);
  let wins = 0;
  for (let k = 0; k < playouts; k++) if (margin(playout(board, n, toMove, rand), komi) > 0) wins++;
  return wins / playouts;
}

/**
 * Picks a move for `color` by UCB1 over the top heuristic candidates.
 * Returns { point: -1 } to pass when no useful move is left.
 * @param {number[]} board @param {number} n @param {number} color @param {string[]} history
 * @param {{ komi?: number, timeMs?: number, maxPlayouts?: number, width?: number, seed?: number, now?: () => number }} [opts]
 */
export function mctsMove(
  board,
  n,
  color,
  history,
  {
    komi = 6.5,
    timeMs = 1500,
    maxPlayouts = 20000,
    width = n <= 9 ? 16 : 20,
    seed = Date.now() & 0xffff,
    now = () => Date.now(),
  } = {}
) {
  const list =
    color === 2
      ? botCandidates(board, n, history)
      : botCandidates(flip(board), n, flipHistory(history));
  if (!list.length) return { point: -1, winrate: null, playouts: 0 };
  const rand = mulberry32(seed),
    arms = list.slice(0, width).map(({ i, value }) => ({
      point: i,
      board: /** @type {number[]} */ (move(board, i, color, n, history).board),
      prior: value,
      visits: 0,
      wins: 0,
    })),
    deadline = now() + timeMs;
  let total = 0;
  const top = list[0].value || 1;
  while (total < maxPlayouts && (total < arms.length * 4 || now() < deadline)) {
    let best = arms[0],
      bestScore = -Infinity;
    for (const a of arms) {
      // Unvisited arms first, in heuristic order; then UCB1 with a small heuristic bias that fades with visits.
      const s = a.visits
        ? a.wins / a.visits +
          Math.sqrt((2 * Math.log(total + 1)) / a.visits) +
          (0.3 * a.prior) / top / (a.visits + 1)
        : 1e6 + a.prior;
      if (s > bestScore) {
        bestScore = s;
        best = a;
      }
    }
    const m = margin(playout(best.board, n, 3 - color, rand), komi);
    best.visits++;
    if (color === 1 ? m > 0 : m < 0) best.wins++;
    total++;
  }
  arms.sort((a, b) => b.visits - a.visits);
  const chosen = arms[0];
  return { point: chosen.point, winrate: chosen.wins / chosen.visits, playouts: total };
}
