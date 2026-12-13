// Move choice from the KataGo policy network: the most likely legal move, passing when the net
// prefers to pass and the opponent has just passed (otherwise the game would end by a blunder).
import { move } from './engine.js';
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

/**
 * @param {ReturnType<typeof parseNet>} net @param {number[]} board @param {number} n
 * @param {number} color @param {string[]} history @param {number[]} recent @param {number} komi
 * @returns {{ point: number, winrate: number }}
 */
export function netMove(net, board, n, color, history, recent, komi) {
  const { policy, winrate } = evaluate(net, features(board, n, color, recent, komi), n),
    area = n * n,
    order = [...policy.keys()].sort((a, b) => policy[b] - policy[a]);
  const opponentPassed = recent.length > 0 && recent[recent.length - 1] === -1;
  for (const p of order) {
    if (p === area) {
      if (opponentPassed || recent.length > area / 2) return { point: -1, winrate };
      continue;
    }
    if (board[p]) continue;
    const r = move(board, p, color, n, history);
    if (!r.error) return { point: p, winrate };
  }
  return { point: -1, winrate };
}
