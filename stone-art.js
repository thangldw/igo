// Drawings: Kuro (a stone with a face), the bot opponents and small board positions. Everything is
// an SVG string built from fixed data, so it can be used in templates.

/** @typedef {'plain' | 'happy' | 'cheer' | 'worry'} Mood */

const EXTRAS = /** @type {Record<string, string>} */ ({
  glasses:
    '<g fill="none" stroke="#2456b8" stroke-width="5"><circle cx="30" cy="50" r="16"/><circle cx="70" cy="50" r="16"/><path d="M46 49q4-4 8 0"/></g>',
  brows:
    '<path d="M19 29l19 6M81 29l-19 6" stroke="#1c2b2a" stroke-width="6" stroke-linecap="round"/>',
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
  const eye = (/** @type {number} */ x) =>
    (black ? `<ellipse cx="${x}" cy="50" rx="10.8" ry="12.8" fill="#fff"/>` : '') +
    `<ellipse cx="${x}" cy="51" rx="9" ry="11" fill="#1c2b2a"/>` +
    `<circle cx="${x + 2.5}" cy="46.5" r="4.2" fill="#fff"/><circle cx="${x - 2.5}" cy="55.5" r="2.2" fill="#fff"/>`;
  const eyes =
    mood === 'cheer'
      ? `<path d="M21 53q9-14 18 0M61 53q9-14 18 0" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`
      : `<g class="eyes">${eye(30)}${eye(70)}</g>`;
  const mouth =
    mood === 'worry'
      ? 'M45 68q5-6 10 0'
      : mood === 'cheer'
        ? 'M42 59q8 19 16 0z'
        : 'M43 61q3.5 6 7 0 3.5 6 7 0';
  const face =
    mood === 'plain'
      ? ''
      : `${eyes}<path d="${mouth}" fill="${mood === 'cheer' ? '#ff7d8c' : 'none'}" stroke="${ink}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` +
        '<ellipse cx="17" cy="66" rx="8" ry="5" fill="#ff8f9c"/><ellipse cx="83" cy="66" rx="8" ry="5" fill="#ff8f9c"/>' +
        (mood === 'worry' ? '<path d="M85 14q9 13 0 17-9-4 0-17z" fill="#59b4e8"/>' : '');
  return (
    `<svg class="kuro ${cls}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="53" r="46" fill="#0003"/>` +
    `<circle cx="50" cy="49" r="46" fill="${black ? '#1c2b2a' : '#fff'}"/>` +
    `<path d="M19 30a37 37 0 0 1 20-16" fill="none" stroke="${black ? '#5a6b69' : '#dfe4de'}" stroke-width="6" stroke-linecap="round"/>` +
    `${face}${extras.map((x) => EXTRAS[x]).join('')}</svg>`
  );
}

/**
 * Kuro as the guide: the black stone with a sprout, little arms and feet. Stones on a board stay
 * plain circles so that positions are easy to read.
 * @param {Mood} mood @param {string} [cls]
 */
export function kuroSvg(mood, cls = '') {
  const up = mood === 'cheer',
    limb = 'fill="none" stroke="#1c2b2a" stroke-width="10" stroke-linecap="round"';
  const body = stoneSvg(1, mood).replace('<svg class="kuro "', '<svg width="100" height="100"');
  return (
    `<svg class="kuro ${cls}" viewBox="-12 -24 124 132" aria-hidden="true">` +
    '<ellipse cx="34" cy="98" rx="13" ry="7" fill="#1c2b2a"/><ellipse cx="66" cy="98" rx="13" ry="7" fill="#1c2b2a"/>' +
    `<path d="${up ? 'M9 40L-4 24M91 40l13-16' : 'M8 66l-10 9M92 66l10 9'}" ${limb}/>${body}` +
    '<g class="sprout"><path d="M50 5q-1-8 0-13" fill="none" stroke="#3f8f4f" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M50-7q-3-15-21-13 2 15 21 13z" fill="#6cc46f"/><path d="M50-7q3-13 18-12-1 14-18 12z" fill="#8ddb80"/></g></svg>'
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
