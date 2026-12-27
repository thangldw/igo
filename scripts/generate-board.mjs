// Writes board-bank.json: "which of these moves" problems on whole boards.
//   node scripts/generate-board.mjs [threads] [end]
// With `end` only the endgames are made again and the whole-board problems are read from the file.
// Opening and middle game (13×13, 19×19): positions from games the KataGo network plays against
// itself. A problem is kept only when a search prefers one offered move clearly over all the others.
// Endgame (6×6, 7×7): two built territories with gaps in the border and no ko, solved to the end by exhaustive
// search under area scoring, so every stated result is exact.
// Seeds and visit counts are fixed: the output does not depend on the machine or the thread count.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { empty, group, move } from '../engine.js';
import { evaluate, features, parseNet } from '../katago-net.js';
import { netSearch } from '../katago-bot.js';
import { settled, solveEndgame } from '../endgame.js';

const KOMI = 6.5,
  /** Winning chance (percent) every other choice must lose against the best one. */
  GAP = 10,
  VISITS = 120,
  /** Every whole-board problem is read again this deeply; a different best move drops it. */
  CONFIRM = 360,
  JOBS = [
    ...Array.from({ length: 36 }, (_, k) => ({ kind: 'whole', size: 19, seed: 101 + k })),
    ...Array.from({ length: 34 }, (_, k) => ({ kind: 'whole', size: 13, seed: 501 + k })),
    ...Array.from({ length: 300 }, (_, k) => ({ kind: 'end', size: k % 3 ? 7 : 6, seed: 901 + k })),
  ];

const random = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

/** Legal points by network preference, with their probabilities. */
function ranked(net, s, n) {
  const { policy } = evaluate(net, features(s.board, n, s.color, s.recent, KOMI), n),
    max = Math.max(...policy),
    p = [...policy].map((v) => Math.exp(v - max)),
    sum = p.reduce((a, b) => a + b, 0);
  return p
    .map((v, i) => ({ point: i === n * n ? -1 : i, p: v / sum }))
    .filter(
      (m) =>
        m.point < 0 || (!s.board[m.point] && !move(s.board, m.point, s.color, n, s.history).error)
    )
    .sort((a, b) => b.p - a.p);
}

function play(s, point, n) {
  let { board, history } = s;
  if (point >= 0) {
    board = move(board, point, s.color, n, history).board;
    history = [...history, board.join('')];
  }
  return { board, history, color: 3 - s.color, recent: [...s.recent.slice(-4), point] };
}

const start = (n) => ({ board: empty(n), history: [empty(n).join('')], color: 1, recent: [] });
const stones = (board) => board.map((c, p) => [p, c]).filter((x) => x[1]);

/** One self-played game, stopped at up to three positions worth asking about. */
function whole(net, { size: n, seed }) {
  const rand = random(seed),
    out = [],
    stops = n === 19 ? [8, 30, 60] : [6, 20, 38];
  let s = start(n),
    ply = 0;
  const limit = n === 19 ? 100 : 60;
  let next = 0;
  while (ply < limit && next < stops.length) {
    const list = ranked(net, s, n).filter((m) => m.point >= 0);
    if (!list.length) break;
    if (s.color === 1 && ply >= stops[next] && ply > 0) {
      const found = ask(net, s, n, list, rand);
      if (found) {
        out.push({ ...found, size: n, move: ply + 1 });
        next++;
      } else if (ply >= stops[next] + 14) next++;
    }
    // Mostly sensible moves, with enough variety for the games to differ.
    let r = rand() * list.slice(0, 6).reduce((a, m) => a + Math.sqrt(m.p), 0),
      pick = list[0];
    for (const m of list.slice(0, 6)) {
      pick = m;
      r -= Math.sqrt(m.p);
      if (r <= 0) break;
    }
    s = play(s, pick.point, n);
    ply++;
  }
  return out;
}

const far = (a, b, n) =>
  Math.max(Math.abs((a % n) - (b % n)), Math.abs(Math.floor(a / n) - Math.floor(b / n)));

function ask(net, s, n, list, rand) {
  // Plausible but second-rate moves that do not sit next to each other.
  const picks = [];
  for (const m of list.slice(1, 26)) {
    if (far(m.point, list[0].point, n) < 2 || picks.some((p) => far(p, m.point, n) < 2)) continue;
    const c = play(s, m.point, n),
      a = evaluate(net, features(c.board, n, 2, c.recent, KOMI), n);
    if (picks.length || a) picks.push(m.point);
    if (picks.length === 6) break;
  }
  const quick = (p) => {
      const c = play(s, p, n),
        r = evaluate(net, features(c.board, n, 2, c.recent, KOMI), n);
      return 1 - r.winrate;
    },
    top = quick(list[0].point);
  if (top < 0.25 || top > 0.93) return null;
  const weak = picks.filter((p) => top - quick(p) > 0.08).slice(0, 2);
  if (weak.length < 2) return null;
  const opts = { timeMs: 1, maxVisits: VISITS, now: () => 0 },
    root = netSearch(net, s.board, n, 1, s.history, s.recent, KOMI, opts);
  if (root.point !== list[0].point) return null;
  const value = (p) => {
      const c = play(s, p, n);
      return Math.round(
        100 *
          (1 -
            netSearch(net, c.board, n, 2, c.history, c.recent, KOMI, {
              ...opts,
              maxVisits: VISITS / 2,
            }).winrate)
      );
    },
    choices = [root.point, ...weak],
    values = choices.map(value);
  if (values.slice(1).some((v) => values[0] - v < GAP)) return null;
  return { setup: stones(s.board), last: s.recent.at(-1), ...shuffled(choices, values, rand) };
}

function shuffled(choices, values, rand) {
  const order = choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    points: order.map((i) => choices[i]),
    values: order.map((i) => values[i]),
    answer: order.indexOf(0),
  };
}

/** Two nearly finished territories whose border still has gaps, solved to the end. */
function endgame({ size: n, seed }) {
  const rand = random(seed);
  for (let trial = 0; trial < 400; trial++) {
    // A wandering border: Black holds the cells left of it, White the rest.
    const b = empty(n);
    let edge = Math.floor(n / 2) + (rand() < 0.5 ? 0 : 1);
    const flip = rand() < 0.5,
      turn = rand() < 0.5;
    for (let y = 0; y < n; y++) {
      edge = Math.min(n - 2, Math.max(2, edge + Math.floor(rand() * 3) - 1));
      for (let x = 0; x < n; x++) {
        const wall = x === edge - 1 || x === edge,
          color = x < edge !== flip ? 1 : 2;
        if (rand() < (wall ? 0.78 : 0.62)) b[turn ? x * n + y : y * n + x] = color;
      }
    }
    if (b.some((c, p) => c && !group(b, p, n).liberties.length)) continue;
    // Loose ends only: most of the board must already be decided.
    const open = settled(b, n).filter((o) => !o).length;
    if (open < 5 || open > 26) continue;
    const solved = solveEndgame(b, n, 1, 2500);
    if (!solved) continue;
    const moves = solved.filter((m) => m.point >= 0).sort((x, y) => y.margin - x.margin);
    if (moves.length < 4 || moves[0].margin - moves[1].margin < 2) continue;
    // The runner-up, and a move that is worse still.
    const other = moves.slice(1).find((m) => m.margin < moves[1].margin) || moves[2],
      picks = [moves[0], moves[1], other];
    return [
      {
        size: n,
        setup: stones(b),
        ...shuffled(
          picks.map((m) => m.point),
          picks.map((m) => m.margin),
          rand
        ),
      },
    ];
  }
  return [];
}

/** What the best move does, read off the board; it picks the sentence shown with the answer. */
function theme(p) {
  const n = p.size,
    b = empty(n);
  for (const [q, c] of p.setup) b[q] = c;
  const best = p.points[p.answer],
    played = move(b, best, 1, n);
  if (played.captured) return 'capture';
  const near = [-1, 1, -n, n]
    .map((d) => best + d)
    .filter((q) => q >= 0 && q < n * n && far(q, best, n) === 1);
  if (near.some((q) => b[q] === 1 && group(b, q, n).liberties.length <= 2)) return 'save';
  if (near.some((q) => b[q] === 2 && group(b, q, n).liberties.length <= 2)) return 'atari';
  const close = p.setup.filter(([q]) => far(q, best, n) <= 2);
  if (close.some(([, c]) => c === 1) && close.some(([, c]) => c === 2)) return 'contact';
  const x = best % n,
    y = Math.floor(best / n),
    corner = Math.min(x, n - 1 - x) <= 5 && Math.min(y, n - 1 - y) <= 5;
  if (corner && !p.setup.some(([q]) => far(q, best, n) <= 5)) return 'corner';
  return 'big';
}

/** The kept answer is still the network's choice after a longer look. The game before is not known. */
function confirmed(net, p) {
  const b = empty(p.size);
  for (const [q, c] of p.setup) b[q] = c;
  const root = netSearch(net, b, p.size, 1, [b.join('')], [p.last], KOMI, {
    timeMs: 1,
    maxVisits: CONFIRM,
    now: () => 0,
  });
  return root.point === p.points[p.answer];
}

if (isMainThread) {
  const threads = Number(process.argv[2]) || 5,
    file = new URL('../board-bank.json', import.meta.url);
  /** Results in the order of the tasks, whichever thread ends first. */
  const runAll = (tasks) => {
    const results = Array(tasks.length);
    let next = 0,
      done = 0;
    const one = () =>
      new Promise((resolve, reject) => {
        const w = new Worker(new URL(import.meta.url));
        const give = () => {
          if (next === tasks.length) return w.terminate().then(resolve);
          w.postMessage({ at: next, task: tasks[next++] });
        };
        w.on('message', ({ at, found }) => {
          results[at] = found;
          if (++done % 10 === 0) console.error(`${done}/${tasks.length}`);
          give();
        });
        w.once('error', reject);
        give();
      });
    return Promise.all(Array.from({ length: threads }, one)).then(() => results);
  };
  const pick = (kind) => JOBS.filter((j) => j.kind === kind);
  let boards;
  if (process.argv[3] === 'end')
    boards = JSON.parse(readFileSync(file, 'utf8')).filter((p) => p.area !== 'end');
  else {
    const found = (await runAll(pick('whole'))).flat(),
      good = await runAll(found.map((p) => ({ kind: 'confirm', p })));
    boards = found.filter((_, i) => good[i]);
    console.error(`${found.length} found, ${boards.length} confirmed`);
  }
  const results = [...boards, ...(await runAll(pick('end'))).flat()];
  const seen = new Set(),
    bank = [];
  results.forEach((p) => {
    const key = `${p.size}|${p.setup.join(';')}`;
    if (seen.has(key)) return;
    seen.add(key);
    let hash = 2166136261;
    for (const c of key) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    const area = p.size < 9 ? 'end' : p.move <= (p.size === 19 ? 30 : 16) ? 'opening' : 'middle';
    bank.push({
      ...p,
      id: `b-${(hash >>> 0).toString(16).padStart(8, '0')}`,
      area,
      ...(area === 'end' ? {} : { theme: theme(p) }),
    });
  });
  if (new Set(bank.map((p) => p.id)).size !== bank.length) throw Error('duplicate id');
  writeFileSync(file, JSON.stringify(bank) + '\n');
  const counts = {};
  for (const p of bank) {
    const k = `${p.area} ${p.size} ${p.theme || ''}`;
    counts[k] = (counts[k] || 0) + 1;
  }
  console.log(bank.length, counts);
} else {
  const net = parseNet(
    gunzipSync(readFileSync(new URL('../models/kata1-b6c96.txt.gz', import.meta.url))).toString()
  );
  parentPort.on('message', ({ at, task }) =>
    parentPort.postMessage({
      at,
      found:
        task.kind === 'end'
          ? endgame(task)
          : task.kind === 'confirm'
            ? confirmed(net, task.p)
            : whole(net, task),
    })
  );
}
