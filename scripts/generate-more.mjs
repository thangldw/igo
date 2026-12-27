// Extends the reading bank with proven problems, written to reading-more.json. Deterministic: every
// shard has a fixed seed and trial count, and the merge does not depend on which shard ends first.
//   node scripts/generate-more.mjs [trials per shard]
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { empty, group, move } from '../engine.js';
import { boundedReader } from '../reading.js';
import { transformPoint } from '../symmetry.js';

const SHARDS = 6,
  NODES = 12000,
  /** Problems kept per goal and depth. */
  QUOTAS = {
    capture: { 1: 50, 3: 240, 5: 220, 7: 130, 9: 60 },
    eyes: { 1: 20, 3: 80, 5: 60 },
  };

/** One key for a problem in all eight orientations. */
const signature = ({ size, setup, target, goal = 'capture' }) =>
  Array.from({ length: 8 }, (_, k) => {
    const b = empty(size);
    for (const [p, c] of setup) b[transformPoint(p, size, k)] = c;
    b[transformPoint(target, size, k)] += 2;
    return `${goal}|${b.join('')}`;
  }).sort()[0];

/** Two problems on the same stones are the same problem when they aim at the same group. */
function normalTarget(board, size, target) {
  return Math.min(...group(board, target, size).stones);
}

function shard(index, trials) {
  let seed = 7919 * (index + 1);
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const found = [];
  for (let trial = 0; trial < trials; trial++) {
    const n = trial % 4 === 3 ? 6 : 5;
    let b = empty(n);
    const h = [b.join('')],
      plies = Math.floor(n * n * (0.7 + rand()));
    for (let k = 0; k < plies; k++) {
      const r = move(b, Math.floor(rand() * n * n), (k % 2) + 1, n, h);
      if (r.error) continue;
      b = r.board;
      h.push(b.join(''));
    }
    const seen = new Set(),
      /** The deepest problem of each goal on this board, so that problems do not look alike. */
      best = {};
    for (let i = 0; i < b.length; i++) {
      if (!b[i] || seen.has(i)) continue;
      const g = group(b, i, n);
      g.stones.forEach((p) => seen.add(p));
      const goal = b[i] === 2 ? 'capture' : 'eyes',
        libs = g.liberties.length;
      if (goal === 'capture' ? libs > 4 : g.stones.length < 4 || libs < 2 || libs > 7) continue;
      const target = normalTarget(b, n, i);
      for (const depth of Object.keys(QUOTAS[goal]).map(Number)) {
        const reader = boundedReader(b, n, target, depth, undefined, NODES, goal),
          verdict = reader.read();
        if (!verdict.certain) break;
        if (!verdict.win) continue;
        if (verdict.distance === 0) break; // already done
        const wins = reader.winningMoves();
        // One right first move only: a problem with several answers teaches little.
        if (wins.certain && wins.moves.length === 1 && !(best[goal]?.depth >= depth))
          best[goal] = {
            size: n,
            setup: b.map((c, p) => [p, c]).filter((x) => x[1]),
            target,
            depth,
            winning: wins.moves,
            shape: 'tactical',
            ...(goal === 'eyes' ? { goal } : {}),
            stones: g.stones.length,
          };
        break;
      }
    }
    found.push(...Object.values(best));
  }
  return found;
}

if (isMainThread) {
  const trials = Number(process.argv[2]) || 520,
    old = JSON.parse(readFileSync(new URL('../reading-bank.json', import.meta.url), 'utf8')),
    seen = new Set(
      old.map((p) => {
        const b = empty(p.size);
        for (const [q, c] of p.setup) b[q] = c;
        return signature({ ...p, target: normalTarget(b, p.size, p.target) });
      })
    ),
    lists = await Promise.all(
      Array.from(
        { length: SHARDS },
        (_, index) =>
          new Promise((resolve, reject) => {
            const w = new Worker(new URL(import.meta.url), { workerData: { index, trials } });
            w.once('message', resolve);
            w.once('error', reject);
          })
      )
    );
  const counts = {},
    kept = [];
  // Larger groups first: capturing five stones is a better lesson than capturing one.
  for (const p of lists.flat().sort((a, b) => b.stones - a.stones)) {
    const goal = p.goal || 'capture',
      key = `${goal} ${p.depth}`,
      sig = signature(p);
    if (seen.has(sig) || (counts[key] || 0) >= QUOTAS[goal][p.depth]) continue;
    seen.add(sig);
    counts[key] = (counts[key] || 0) + 1;
    let hash = 2166136261;
    for (const c of sig + p.size) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    kept.push({ ...p, id: `x-${(hash >>> 0).toString(16).padStart(8, '0')}` });
  }
  kept.sort(
    (a, b) => a.depth - b.depth || a.setup.length - b.setup.length || (a.id < b.id ? -1 : 1)
  );
  if (new Set(kept.map((p) => p.id)).size !== kept.length) throw Error('duplicate id');
  writeFileSync(new URL('../reading-more.json', import.meta.url), JSON.stringify(kept) + '\n');
  console.log(`${lists.flat().length} found, ${kept.length} kept`, counts);
} else parentPort.postMessage(shard(workerData.index, workerData.trials));
