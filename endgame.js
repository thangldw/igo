// Solves a nearly finished small game to its end under area scoring. Ground that is safe even if its
// owner never answers again (Benson's pass-alive test) is settled, so only the open rest is searched.
// Positions in which a ko could matter are refused, which keeps every stated result exact.
import { group, move, neighbors } from './engine.js';
import { areaScore } from './area-score.js';

const LIMIT = Error('limit'),
  KO = Error('ko');

/**
 * Owner of every settled point (0: still open). A chain is safe when two regions around it can never
 * be filled by the opponent; a region is settled when no point in it could be an eye for the opponent.
 * @param {number[]} b @param {number} n
 */
export function settled(b, n) {
  const owner = Array(b.length).fill(0);
  for (const color of [1, 2]) {
    /** @type {number[]} */
    const chainOf = Array(b.length).fill(-1);
    let chains = 0;
    for (let p = 0; p < b.length; p++)
      if (b[p] === color && chainOf[p] < 0) {
        for (const q of group(b, p, n).stones) chainOf[q] = chains;
        chains++;
      }
    /** @type {{ points: number[], around: Set<number>, vital: Set<number> }[]} */
    let regions = [];
    const seen = new Set();
    for (let p = 0; p < b.length; p++) {
      if (b[p] === color || seen.has(p)) continue;
      const points = [p],
        around = new Set();
      seen.add(p);
      for (const q of points)
        for (const r of neighbors(q, n)) {
          if (b[r] === color) around.add(chainOf[r]);
          else if (!seen.has(r)) {
            seen.add(r);
            points.push(r);
          }
        }
      const open = points.filter((q) => !b[q]),
        vital = new Set(
          [...around].filter((c) =>
            open.every((q) => neighbors(q, n).some((r) => chainOf[r] === c))
          )
        );
      regions.push({ points, around, vital });
    }
    const all = regions;
    let alive = new Set(Array(chains).keys());
    for (;;) {
      const kept = new Set(
        [...alive].filter((c) => regions.filter((r) => r.vital.has(c)).length >= 2)
      );
      regions = regions.filter((r) => [...r.around].every((c) => kept.has(c)));
      if (kept.size === alive.size) break;
      alive = kept;
    }
    for (let p = 0; p < b.length; p++) if (alive.has(chainOf[p])) owner[p] = color;
    for (const r of all)
      if (
        r.around.size &&
        [...r.around].every((c) => alive.has(c)) &&
        r.points.every((q) => neighbors(q, n).some((x) => b[x] === color))
      )
        for (const q of r.points) owner[q] = color;
  }
  return owner;
}

/**
 * Black's final margin (without komi) after each useful move of the side to play and after a pass
 * (point -1). Null when the search is too large or a ko turns up. Two passes end the game; stones
 * on open ground then count as alive.
 * @param {number[]} board @param {number} n @param {number} color @param {number} [limit] positions
 * @returns {{ point: number, margin: number }[] | null}
 */
export function solveEndgame(board, n, color, limit = 60000) {
  let nodes = 0;
  /** @type {Map<string, { lo: number, hi: number }>} */
  const known = new Map();
  const path = new Set([board.join('')]);

  /** @param {number[]} b @param {number[]} own */
  const margin = (b, own) => {
    const s = areaScore(
      b,
      n,
      b.flatMap((c, p) => (c && own[p] && own[p] !== c ? [p] : [])),
      0
    );
    return s.black - s.white;
  };
  /** Filling one's own one-point eye never gains anything without a ko. @param {number[]} b @param {number} p @param {number} c */
  const ownEye = (b, p, c) => {
    const near = neighbors(p, n);
    if (near.some((q) => b[q] !== c)) return false;
    const chain = new Set(group(b, near[0], n).stones);
    return near.every((q) => chain.has(q));
  };
  /** @param {number[]} b @param {number} c @param {number[]} own */
  const options = (b, c, own) => {
    /** @type {{ point: number, board: number[], gain: number }[]} */
    const list = [];
    for (let p = 0; p < b.length; p++) {
      if (b[p] || own[p] || ownEye(b, p, c)) continue;
      const r = move(b, p, c, n);
      if (r.board) list.push({ point: p, board: r.board, gain: r.captured || 0 });
    }
    return list.sort((x, y) => y.gain - x.gain);
  };
  /** @param {number[]} next @param {number} c @param {number} lo @param {number} hi */
  const after = (next, c, lo, hi) => {
    const key = next.join('');
    if (path.has(key)) throw KO;
    path.add(key);
    const v = value(next, c, false, lo, hi);
    path.delete(key);
    return v;
  };
  /** Alpha-beta over Black's margin. @param {number[]} b @param {number} c @param {boolean} passed @param {number} lo @param {number} hi @returns {number} */
  function value(b, c, passed, lo, hi) {
    if (++nodes > limit || path.size > 80) throw LIMIT;
    const key = `${b.join('')}${c}${passed ? 'p' : ''}`,
      old = known.get(key) || { lo: -Infinity, hi: Infinity };
    if (old.lo === old.hi || old.lo >= hi) return old.lo;
    if (old.hi <= lo) return old.hi;
    const own = settled(b, n),
      moves = options(b, c, own);
    let best;
    if (!moves.length && own.every(Boolean)) best = margin(b, own);
    else {
      let from = lo,
        to = hi;
      best = passed ? margin(b, own) : value(b, 3 - c, true, from, to);
      for (const o of [null, ...moves]) {
        if (o) {
          const v = after(o.board, 3 - c, from, to);
          best = c === 1 ? Math.max(best, v) : Math.min(best, v);
        }
        if (c === 1) from = Math.max(from, best);
        else to = Math.min(to, best);
        if (from >= to) break;
      }
      if (best <= lo) known.set(key, { lo: old.lo, hi: best });
      else if (best >= hi) known.set(key, { lo: best, hi: old.hi });
      else known.set(key, { lo: best, hi: best });
      return best;
    }
    known.set(key, { lo: best, hi: best });
    return best;
  }
  try {
    const result = options(board, color, settled(board, n)).map((o) => ({
      point: o.point,
      margin: after(o.board, 3 - color, -Infinity, Infinity),
    }));
    result.push({ point: -1, margin: value(board, 3 - color, true, -Infinity, Infinity) });
    return result;
  } catch (e) {
    if (e === LIMIT || e === KO) return null;
    throw e;
  }
}
