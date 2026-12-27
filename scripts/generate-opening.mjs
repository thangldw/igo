// Writes opening-bank.json: 19×19 openings that each show one principle (empty corner first, answer an
// invasion, answer an approach, enclose or approach, do not crawl low). The positions are composed from
// corner patterns, not taken from games; the KataGo network only decides which ones are kept: the move
// the principle asks for must lead both others in two searches of different depth.
//   node scripts/generate-opening.mjs [threads]
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { empty, move } from '../engine.js';
import { evaluate, features, parseNet } from '../katago-net.js';
import { netSearch } from '../katago-bot.js';

const N = 19,
  KOMI = 6.5,
  /** Lead in winning chance (percent) over both other choices, in the first and in the deeper look. */
  GAP = 6,
  PER_THEME = 18,
  TRIALS = 60,
  THEMES = ['empty', 'invasion', 'answer', 'approach', 'low'];

/** Corner patterns as [column, row, colour] counted from the corner; 1 Black, 2 White. */
const CALM = [
  [[4, 4, 1]],
  [[4, 4, 2]],
  [[3, 4, 1]],
  [[4, 3, 2]],
  [[4, 3, 1]],
  [[3, 4, 2]],
  [
    [3, 4, 1],
    [5, 3, 1],
  ],
  [
    [4, 3, 2],
    [3, 5, 2],
  ],
  [
    [4, 4, 2],
    [6, 3, 1],
    [3, 6, 2],
  ],
  [
    [4, 4, 1],
    [3, 6, 2],
    [6, 3, 1],
  ],
];
const INVADED = [
    [4, 4, 1],
    [3, 3, 2],
  ],
  APPROACHED = [
    [
      [4, 4, 1],
      [3, 6, 2],
    ],
    [
      [4, 4, 1],
      [6, 3, 2],
    ],
    [
      [3, 4, 1],
      [5, 3, 2],
    ],
  ];

const random = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
/** Board point of a corner coordinate. Corners: 0 top left, 1 top right, 2 bottom right, 3 bottom left. */
const at = (corner, x, y) => {
  const c = corner === 1 || corner === 2 ? N - x : x - 1,
    r = corner >= 2 ? N - y : y - 1;
  return r * N + c;
};
const NEAR = (corner, max = 7) =>
  Array.from({ length: max * max }, (_, k) => at(corner, 1 + (k % max), 1 + Math.floor(k / max)));
/** Middle of each side on a given line. */
const sides = (line) => [
  9 * N + line - 1,
  9 * N + N - line,
  (line - 1) * N + 9,
  (N - line) * N + 9,
];
const CENTER = [9 * N + 9, 8 * N + 7, 10 * N + 11];

function position(theme, rand) {
  const any = (list) => list[Math.floor(rand() * list.length)],
    special = Math.floor(rand() * 4),
    board = empty(N);
  let last = -1;
  for (let corner = 0; corner < 4; corner++) {
    let pattern = any(CALM);
    if (corner === special) {
      if (theme === 'empty') continue;
      if (theme === 'invasion') pattern = INVADED;
      if (theme === 'answer') pattern = any(APPROACHED);
    }
    for (const [x, y, c] of pattern) {
      board[at(corner, x, y)] = c;
      if (c === 2 && (last < 0 || corner === special)) last = at(corner, x, y);
    }
  }
  // Black to move, so both sides have played the same number of stones.
  const count = (c) => board.filter((v) => v === c).length;
  const missing = count(1) - count(2);
  if (Math.abs(missing) > 1) return null;
  if (missing) {
    const p = any(sides(4));
    board[p] = missing > 0 ? 2 : 1;
    if (missing > 0 && theme !== 'invasion' && theme !== 'answer') last = p;
  }
  return last < 0 ? null : { board, last, special };
}

const after = (s, p) => move(s.board, p, 1, N, []).board;

function make(net, { theme, seed }) {
  const rand = random(seed);
  for (let trial = 0; trial < TRIALS; trial++) {
    const s = position(theme, rand);
    if (!s) continue;
    const { policy } = evaluate(net, features(s.board, N, 1, [s.last], KOMI), N),
      free = (list) => list.filter((p) => !s.board[p]),
      byPolicy = (list) => free(list).sort((a, b) => policy[b] - policy[a]),
      quick = (p) => {
        const r = evaluate(net, features(after(s, p), N, 2, [s.last, p], KOMI), N);
        return 1 - r.winrate;
      };
    let good;
    if (theme === 'low') good = byPolicy([...sides(3), ...sides(4)])[0];
    else if (theme === 'approach') good = byPolicy([0, 1, 2, 3].flatMap((c) => NEAR(c)))[0];
    else good = byPolicy(NEAR(s.special))[0];
    // The bait: natural-looking moves that ignore the principle.
    const bait =
      theme === 'low'
        ? [
            ...[-N, N, -1, 1].map((d) => good + d).filter((p) => sides(2).includes(p)),
            ...CENTER,
            ...sides(2),
          ]
        : [...CENTER, ...sides(4), ...sides(3)];
    const top = quick(good);
    if (top < 0.2 || top > 0.9) continue;
    const weak = free([...new Set(bait)])
      .filter((p) => p !== good && top - quick(p) > GAP / 100)
      .sort(() => rand() - 0.5);
    const second = weak.find((p) => far(p, weak[0]) > 3);
    if (!weak.length || second === undefined) continue;
    const points = [good, weak[0], second],
      look = (visits) =>
        points.map((p) =>
          Math.round(
            100 *
              (1 -
                netSearch(net, after(s, p), N, 2, [s.board.join('')], [s.last, p], KOMI, {
                  timeMs: 1,
                  maxVisits: visits,
                  now: () => 0,
                }).winrate)
          )
        ),
      leads = (v) => v[0] - v[1] >= GAP && v[0] - v[2] >= GAP;
    if (!leads(look(30))) continue;
    const values = look(90);
    if (!leads(values)) continue;
    const order = [0, 1, 2].sort(() => rand() - 0.5);
    return {
      area: 'opening',
      theme,
      size: N,
      setup: s.board.map((c, p) => [p, c]).filter((x) => x[1]),
      last: s.last,
      points: order.map((i) => points[i]),
      values: order.map((i) => values[i]),
      answer: order.indexOf(0),
    };
  }
  return null;
}
const far = (a, b) =>
  Math.max(Math.abs((a % N) - (b % N)), Math.abs(Math.floor(a / N) - Math.floor(b / N)));

if (isMainThread) {
  const threads = Number(process.argv[2]) || 5,
    jobs = THEMES.flatMap((theme, t) =>
      Array.from({ length: PER_THEME }, (_, k) => ({ theme, seed: 7001 + 100 * t + k }))
    ),
    results = Array(jobs.length);
  let next = 0,
    done = 0;
  const one = () =>
    new Promise((resolve, reject) => {
      const w = new Worker(new URL(import.meta.url));
      const give = () => {
        if (next === jobs.length) return w.terminate().then(resolve);
        w.postMessage({ i: next, job: jobs[next++] });
      };
      w.on('message', ({ i, found }) => {
        results[i] = found;
        if (++done % 10 === 0) console.error(`${done}/${jobs.length}`);
        give();
      });
      w.once('error', reject);
      give();
    });
  await Promise.all(Array.from({ length: threads }, one));
  const seen = new Set(),
    bank = [];
  for (const p of results) {
    if (!p) continue;
    const key = p.setup.join(';');
    if (seen.has(key)) continue;
    seen.add(key);
    let hash = 2166136261;
    for (const c of key) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    bank.push({ id: `o-${(hash >>> 0).toString(16).padStart(8, '0')}`, ...p });
  }
  if (new Set(bank.map((p) => p.id)).size !== bank.length) throw Error('duplicate id');
  writeFileSync(new URL('../opening-bank.json', import.meta.url), JSON.stringify(bank) + '\n');
  const counts = {};
  for (const p of bank) counts[p.theme] = (counts[p.theme] || 0) + 1;
  console.log(bank.length, counts);
} else {
  const net = parseNet(
    gunzipSync(readFileSync(new URL('../models/kata1-b6c96.txt.gz', import.meta.url))).toString()
  );
  parentPort.on('message', ({ i, job }) => parentPort.postMessage({ i, found: make(net, job) }));
}
