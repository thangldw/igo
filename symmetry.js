// Board symmetries (8 dihedral transforms) so a reading puzzle can be replayed from a different angle.
// Go rules are symmetric, so a transformed reading puzzle keeps its proof; only quiz diagrams
// whose text names coordinates are left alone. Whole-board questions name their points by letter.
export const SYMMETRIES = 8;
/** @param {number} point @param {number} size @param {number} k */
export function transformPoint(point, size, k) {
  if (point < 0) return point;
  const r = Math.floor(point / size),
    c = point % size,
    m = size - 1;
  const [nr, nc] = [
    [r, c],
    [c, m - r],
    [m - r, m - c],
    [m - c, r],
    [r, m - c],
    [m - r, c],
    [c, r],
    [m - c, m - r],
  ][k % 8];
  return nr * size + nc;
}
/** @param {any} puzzle @param {number} k */
export function transformPuzzle(puzzle, k) {
  k %= 8;
  if (!k || !(puzzle.kind === 'reading' || puzzle.points) || !puzzle.size) return puzzle;
  /** @param {number} p */
  const t = (p) => transformPoint(p, puzzle.size, k);
  const out = {
    ...puzzle,
    symmetry: k,
    setup: puzzle.setup.map((/** @type {[number, number]} */ [p, c]) => [t(p), c]),
    ...(puzzle.target === undefined ? {} : { target: t(puzzle.target) }),
  };
  if (Array.isArray(puzzle.winning)) out.winning = puzzle.winning.map(t);
  if (puzzle.points) out.points = puzzle.points.map(t);
  if (puzzle.last !== undefined) out.last = t(puzzle.last);
  return out;
}
// Pick a variant on repeat visits only: the first attempt keeps the canonical orientation so shared links stay stable.
/** @param {number} attempts @param {() => number} [random] */
export const variantFor = (attempts, random = Math.random) =>
  attempts > 0 ? 1 + Math.floor(random() * 7) : 0;
