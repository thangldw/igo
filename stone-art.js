// Drawings: Kuro (a stone with a face), the bot opponents and small board positions. Everything is
// an SVG string built from fixed data, so it can be used in templates.

/** @typedef {'plain' | 'happy' | 'cheer' | 'worry'} Mood */

const EXTRAS = /** @type {Record<string, string>} */ ({
  glasses:
    '<g fill="none" stroke="#2456b8" stroke-width="5"><circle cx="33" cy="45" r="13"/><circle cx="67" cy="45" r="13"/><path d="M46 45h8"/></g>',
  brows:
    '<path d="M22 28l19 7M78 28l-19 7" stroke="#1c2b2a" stroke-width="6" stroke-linecap="round"/>',
  crown:
    '<path d="M27 15l5-19 12 10 6-15 6 15 12-10 5 19z" fill="#ffc400" stroke="#8a5a1c" stroke-width="3" stroke-linejoin="round"/>',
  antenna:
    '<path d="M50 5v-15" stroke="#5546b4" stroke-width="5"/><circle cx="50" cy="-13" r="7" fill="#ff5f8f"/>',
});

/**
 * A stone. With any mood but "plain" it has a face.
 * @param {number} color 1 black, 2 white @param {Mood} [mood] @param {string} [cls] @param {string[]} [extras]
 */
export function stoneSvg(color, mood = 'plain', cls = '', extras = []) {
  const black = color === 1,
    ink = black ? '#fff' : '#1c2b2a';
  const eyes =
    mood === 'cheer'
      ? `<path d="M27 47q6-9 12 0M61 47q6-9 12 0" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`
      : `<circle cx="33" cy="45" r="6" fill="${ink}"/><circle cx="67" cy="45" r="6" fill="${ink}"/>`;
  const mouth =
    mood === 'worry'
      ? 'M40 67q10-9 20 0'
      : mood === 'cheer'
        ? 'M37 58q13 20 26 0z'
        : 'M40 60q10 10 20 0';
  const face =
    mood === 'plain'
      ? ''
      : `${eyes}<path d="${mouth}" fill="${mood === 'cheer' ? '#ff8f7a' : 'none'}" stroke="${ink}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>` +
        '<ellipse cx="23" cy="58" rx="7" ry="4.5" fill="#ff8f7a"/><ellipse cx="77" cy="58" rx="7" ry="4.5" fill="#ff8f7a"/>' +
        (mood === 'worry' ? '<path d="M83 17q9 13 0 17-9-4 0-17z" fill="#59b4e8"/>' : '');
  return (
    `<svg class="kuro ${cls}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="53" r="46" fill="#0003"/>` +
    `<circle cx="50" cy="49" r="46" fill="${black ? '#1c2b2a' : '#fff'}"/>` +
    `<path d="M19 30a37 37 0 0 1 20-16" fill="none" stroke="${black ? '#5a6b69' : '#dfe4de'}" stroke-width="6" stroke-linecap="round"/>` +
    `${face}${extras.map((x) => EXTRAS[x]).join('')}</svg>`
  );
}

/**
 * A small picture of a position; without stones it shows a black and a white stone side by side.
 * @param {{ size?: number, setup?: number[][] }} position
 */
export function positionSvg({ size = 5, setup = [] }) {
  const ink = '#2b2a4c';
  if (!setup.length || !size)
    return `<svg class="pos" viewBox="0 0 100 100" aria-hidden="true"><circle cx="36" cy="50" r="24" fill="${ink}"/><circle cx="66" cy="50" r="22" fill="#fff" stroke="${ink}" stroke-width="4"/></svg>`;
  const gap = 100 / size,
    at = (/** @type {number} */ k) => +((k + 0.5) * gap).toFixed(2),
    end = at(size - 1);
  const grid = Array.from(
    { length: size },
    (_, k) => `M${at(0)} ${at(k)}H${end}M${at(k)} ${at(0)}V${end}`
  ).join('');
  const width = +Math.min(2.4, gap * 0.12).toFixed(2);
  const stones = setup
    .map(
      ([p, c]) =>
        `<circle cx="${at(p % size)}" cy="${at(Math.floor(p / size))}" r="${+(gap * 0.44).toFixed(2)}" fill="${c === 1 ? ink : '#fff'}" stroke="${ink}" stroke-width="${width}"/>`
    )
    .join('');
  return `<svg class="pos" viewBox="0 0 100 100" aria-hidden="true"><path d="${grid}" stroke="${ink}" stroke-width="${+(width * 0.75).toFixed(2)}"/>${stones}</svg>`;
}
