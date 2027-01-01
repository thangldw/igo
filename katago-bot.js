// Move choice from the KataGo policy network: the most likely legal move, passing when the net
// prefers to pass and the opponent has just passed (otherwise the game would end by a blunder).
import { move, neighbors, score } from './engine.js';
import { evaluate, features, parseNet } from './katago-net.js';

export const NET_URL = './models/kata1-b6c96.txt.gz';
/** @type {Promise<ReturnType<typeof parseNet>> | null} */
let loading = null;

/** Fetches, gunzips and parses the network once per worker. */
export function loadNet(url = NET_URL) {
  loading ??= fetch(url)
    .then((r) => {
      if (!r.ok || !r.body) throw Error(`Không tải được mạng KataGo (${r.status})`);
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
    })
    .then(parseNet)
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** Moves this much less likely than the best (in log units) are never picked, even by a weak level. */
const SPREAD = 9;

/**
 * The most likely move, or with a temperature a random one weighted by likelihood: the higher the
 * temperature, the more often a poor but plausible move is chosen. That gives the weaker levels.
 * @param {ReturnType<typeof parseNet>} net @param {number[]} board @param {number} n
 * @param {number} color @param {string[]} history @param {number[]} recent @param {number} komi
 * @param {{ temperature?: number, random?: () => number }} [opts]
 * @returns {{ point: number, winrate: number }}
 */
export function netMove(
  net,
  board,
  n,
  color,
  history,
  recent,
  komi,
  { temperature = 0, random = Math.random } = {}
) {
  const { policy, winrate } = evaluate(net, features(board, n, color, recent, komi), n),
    area = n * n,
    order = [...policy.keys()].sort((a, b) => policy[b] - policy[a]);
  const opponentPassed = recent.length > 0 && recent[recent.length - 1] === -1,
    late = board.filter(Boolean).length > area / 2;
  /** @type {{ point: number, weight: number }[]} */
  const picks = [];
  let top = -Infinity,
    total = 0;
  for (const p of order) {
    if (p === area) {
      // Once passing makes sense, moves the network likes less than a pass only do harm.
      if (opponentPassed || late) break;
      continue;
    }
    if (policy[p] < top - SPREAD) break;
    if (board[p] || move(board, p, color, n, history).error) continue;
    if (!temperature) return { point: p, winrate };
    if (!picks.length) top = policy[p];
    else if (neighbors(p, n).every((q) => board[q] === color)) continue; // its own eye
    const weight = Math.exp((policy[p] - top) / temperature);
    picks.push({ point: p, weight });
    total += weight;
  }
  let at = random() * total;
  for (const pick of picks) if ((at -= pick.weight) <= 0) return { point: pick.point, winrate };
  return { point: picks[0]?.point ?? -1, winrate };
}

/**
 * PUCT search guided by the network (AlphaZero/KataGo style): the policy sets priors, the value
 * head scores leaves, and the most visited move is played. Two passes end a line, scored by area.
 * @param {ReturnType<typeof parseNet>} net @param {number[]} board @param {number} n
 * @param {number} color @param {string[]} history @param {number[]} recent @param {number} komi
 * @param {{ timeMs?: number, maxVisits?: number, now?: () => number }} [opts]
 */
export function netSearch(net, board, n, color, history, recent, komi, opts = {}) {
  const { timeMs = 2500, maxVisits = 800, now = () => Date.now() } = opts,
    area = n * n,
    deadline = now() + timeMs;
  /** @typedef {{ board: number[], color: number, history: string[], recent: number[], passes: number, N: number, W: number, children: Child[] | null, value: number }} Node */
  /** @typedef {{ point: number, prior: number, node: Node | null, illegal: boolean }} Child */

  /** @param {Node} node */
  const expand = (node) => {
    if (node.passes >= 2) {
      const s = score(node.board, n, komi),
        lead = node.color === 1 ? s.black - s.white : s.white - s.black;
      node.children = [];
      return lead > 0 ? 1 : lead < 0 ? 0 : 0.5;
    }
    const r = evaluate(net, features(node.board, n, node.color, node.recent, komi), n),
      p = r.policy;
    let max = -Infinity;
    for (let i = 0; i <= area; i++) if ((i === area || !node.board[i]) && p[i] > max) max = p[i];
    /** @type {Child[]} */
    const kids = [];
    let sum = 0;
    for (let i = 0; i <= area; i++) {
      if (i < area && node.board[i]) continue;
      const e = Math.exp(p[i] - max);
      if (e < 1e-3) continue;
      kids.push(
        /** @type {Child} */ ({ point: i === area ? -1 : i, prior: e, node: null, illegal: false })
      );
      sum += e;
    }
    for (const k of kids) k.prior /= sum;
    kids.sort((a, b) => b.prior - a.prior);
    node.children = kids;
    return r.winrate + 0.5 * (1 - r.winrate - r.lossrate);
  };
  /** @param {Node} node @param {Child} k @returns {Node | null} */
  const childNode = (node, k) => {
    if (k.node || k.illegal) return k.node;
    let next = node.board,
      hist = node.history;
    if (k.point >= 0) {
      const r = move(node.board, k.point, node.color, n, node.history);
      if (r.error) {
        k.illegal = true;
        return null;
      }
      next = /** @type {number[]} */ (r.board);
      hist = [...node.history, next.join('')];
    }
    k.node = {
      board: next,
      color: 3 - node.color,
      history: hist,
      recent: [...node.recent.slice(-4), k.point],
      passes: k.point < 0 ? node.passes + 1 : 0,
      N: 0,
      W: 0,
      children: null,
      value: 0,
    };
    return k.node;
  };

  const root = /** @type {Node} */ ({
    board,
    color,
    history,
    recent: recent.slice(-5),
    passes: recent.length && recent[recent.length - 1] === -1 ? 1 : 0,
    N: 0,
    W: 0,
    children: null,
    value: 0,
  });
  root.value = expand(root);
  root.N = 1;
  root.W = root.value;

  let visits = 0;
  while (visits < maxVisits && (visits < 8 || now() < deadline)) {
    /** @type {Node[]} */
    const path = [root];
    let node = root;
    while (node.children && node.children.length) {
      const sqrtN = Math.sqrt(node.N),
        parentQ = node.W / node.N;
      let best = null,
        bestScore = -Infinity;
      for (const k of node.children) {
        if (k.illegal) continue;
        // Child values are stored from the child's side to move; flip them for the parent.
        const q = k.node && k.node.N ? 1 - k.node.W / k.node.N : parentQ - 0.25,
          s = q + 1.4 * k.prior * (sqrtN / (1 + (k.node ? k.node.N : 0)));
        if (s > bestScore) {
          bestScore = s;
          best = k;
        }
      }
      if (!best) break;
      const next = childNode(node, best);
      if (!next) continue;
      node = next;
      path.push(node);
      if (!node.children) break;
    }
    let v = node.children ? node.W / Math.max(1, node.N) : expand(node);
    for (let k = path.length - 1; k >= 0; k--) {
      path[k].N++;
      path[k].W += v;
      v = 1 - v;
    }
    visits++;
  }
  const best = (root.children || [])
    .filter((k) => k.node && !k.illegal)
    .sort((a, b) => /** @type {Node} */ (b.node).N - /** @type {Node} */ (a.node).N)[0];
  if (!best) return netMove(net, board, n, color, history, recent, komi);
  const bn = /** @type {Node} */ (best.node);
  const moves = (root.children || [])
    .filter((k) => k.node?.N && !k.illegal)
    .map((k) => {
      const node = /** @type {Node} */ (k.node);
      return { point: k.point, winrate: 1 - node.W / node.N, visits: node.N };
    })
    .sort((a, b) => b.visits - a.visits);
  return { point: best.point, winrate: 1 - bn.W / bn.N, visits, moves };
}
