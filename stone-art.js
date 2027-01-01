// Drawings: Kuro (a stone with a face), the bot opponents and small board positions. Everything is
// an SVG string built from fixed data, so it can be used in templates.

/** @typedef {'plain' | 'happy' | 'cheer' | 'worry' | 'gasp' | 'sleep' | 'pout'} Mood */

const EXTRAS = /** @type {Record<string, string>} */ ({
  glasses:
    '<g fill="none" stroke="#2456b8" stroke-width="5"><circle cx="30" cy="50" r="16"/><circle cx="70" cy="50" r="16"/><path d="M46 49q4-4 8 0"/></g>',
  brows:
    '<path d="M19 29l19 6M81 29l-19 6" stroke="#1c2b2a" stroke-width="6" stroke-linecap="round"/>',
  crown:
    '<path d="M27 15l5-19 12 10 6-15 6 15 12-10 5 19z" fill="#ffc400" stroke="#8a5a1c" stroke-width="3" stroke-linejoin="round"/>',
  antenna:
    '<path d="M50 5v-15" stroke="#5546b4" stroke-width="5"/><circle cx="50" cy="-13" r="7" fill="#ff5f8f"/>',
  sprout:
    '<path d="M50 4v-9" stroke="#3f9b57" stroke-width="5"/><path d="M50-4q-18 2-20-13 17-1 20 13zM50-4q18 2 20-13-17-1-20 13z" fill="#6cc87e"/>',
  bud: '<path d="M50 4v-8" stroke="#3f9b57" stroke-width="5"/><path d="M50-1q-15-8 0-21 15 13 0 21z" fill="#ff8fb0" stroke="#c93b6c" stroke-width="2"/>',
  flower:
    '<path d="M50 5v-6" stroke="#3f9b57" stroke-width="5"/><g fill="#ff8fb0"><circle cx="50" cy="-15" r="6"/><circle cx="58" cy="-9" r="6"/><circle cx="55" cy="0" r="6"/><circle cx="45" cy="0" r="6"/><circle cx="42" cy="-9" r="6"/></g><circle cx="50" cy="-7" r="5" fill="#ffc400"/>',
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
  const arc = (/** @type {string} */ d) =>
    `<path d="${d}" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const open = `<g class="eyes">${eye(30)}${eye(70)}</g>`;
  const eyes =
    {
      cheer: arc('M21 53q9-14 18 0M61 53q9-14 18 0'),
      gasp: arc('M23 43l14 7-14 7M77 43l-14 7 14 7'),
      sleep: arc('M21 49q9 10 18 0M61 49q9 10 18 0'),
      pout: open + arc('M19 32l19 5M81 32l-19 5'),
    }[/** @type {string} */ (mood)] || open;
  const mouth =
    {
      worry: 'M45 68q5-6 10 0',
      gasp: 'M44 67q3-4 6 0t6 0',
      sleep: 'M47 66a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0z',
      pout: 'M44 69q6-7 12 0',
      cheer: 'M42 59q8 19 16 0z',
    }[/** @type {string} */ (mood)] || 'M43 61q3.5 6 7 0 3.5 6 7 0';
  const puffed = mood === 'gasp' || mood === 'pout',
    cheek = puffed ? 'rx="12" ry="10"' : 'rx="8" ry="5"';
  const sweat =
    mood === 'worry' || mood === 'gasp'
      ? '<path d="M85 14q9 13 0 17-9-4 0-17z" fill="#59b4e8"/>'
      : '';
  const snore =
    mood === 'sleep'
      ? '<path class="snore" d="M74 2h11L74 14h11M91-12h8l-8 9h8" fill="none" stroke="#2456b8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
      : '';
  const face =
    mood === 'plain'
      ? ''
      : `${eyes}<path d="${mouth}" fill="${mood === 'cheer' ? '#ff7d8c' : 'none'}" stroke="${ink}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` +
        '<g fill="#ff8f9c">' +
        `<ellipse cx="${puffed ? 21 : 17}" cy="66" ${cheek}/><ellipse cx="${puffed ? 79 : 83}" cy="66" ${cheek}/></g>` +
        sweat +
        snore;
  return (
    `<svg class="kuro ${cls}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="53" r="46" fill="#0003"/>` +
    `<circle cx="50" cy="49" r="46" fill="${black ? '#1c2b2a' : '#fff'}"/>` +
    `<path d="M19 30a37 37 0 0 1 20-16" fill="none" stroke="${black ? '#5a6b69' : '#dfe4de'}" stroke-width="6" stroke-linecap="round"/>` +
    `${face}${extras.map((x) => EXTRAS[x]).join('')}</svg>`
  );
}

const LEAVES =
  '<path d="M50-7q-3-15-21-13 2 15 21 13z" fill="#6cc46f"/><path d="M50-7q3-13 18-12-1 14-18 12z" fill="#8ddb80"/>';
const petal = (/** @type {number} */ a) =>
  `<ellipse cx="50" cy="-33" rx="6.5" ry="8" transform="rotate(${a} 50 -24)"/>`;
/** Stem end and what grows on it, by stage: leaves only, bud, flower, fruit. */
const PLANTS = [
  ['-13', ''],
  [
    '-22',
    '<path d="M50-13q-12-8 0-24 12 16 0 24z" fill="#ff7da5"/><path d="M42-19q8 9 16 0l-3 7H45z" fill="#4fa65a"/>',
  ],
  [
    '-22',
    `<g fill="#ff8fb2">${[0, 72, 144, 216, 288].map(petal).join('')}</g><circle cx="50" cy="-24" r="6" fill="#ffd25a"/>`,
  ],
  [
    '-18',
    '<circle cx="50" cy="-24" r="13" fill="#ff8a3c"/><path d="M42-28q2-5 7-5" fill="none" stroke="#ffc89a" stroke-width="3.5" stroke-linecap="round"/><path d="M41-35q9 6 18 0-4 9-9 9t-9-9z" fill="#4fa65a"/>',
  ],
];
let growth = 0;
/** Sets how far Kuro's plant has grown on this page. @param {number} stage 0 to 3 */
export const setGrowth = (stage) => {
  growth = Math.max(0, Math.min(PLANTS.length - 1, stage));
};

/** Two joined hands, drawn over the gap between connected stones. @param {number} color @param {string} way */
export const handsSvg = (color, way) =>
  `<svg class="hands ${way}" viewBox="0 0 40 24" aria-hidden="true"><g fill="${color === 1 ? '#1c2b2a' : '#fff'}" stroke="${color === 1 ? '#8fa3a0' : '#1c2b2a'}" stroke-width="2.5"><rect x="2" y="5" width="21" height="14" rx="7"/><rect x="17" y="5" width="21" height="14" rx="7"/></g></svg>`;

/**
 * Kuro as the guide: the black stone with a sprout, little arms and feet. Stones on a board stay
 * plain circles so that positions are easy to read.
 * @param {Mood} mood @param {string} [cls]
 */
export function kuroSvg(mood, cls = '') {
  const [top, plant] = PLANTS[growth],
    up = mood === 'cheer',
    limb = 'fill="none" stroke="#1c2b2a" stroke-width="10" stroke-linecap="round"';
  const body = stoneSvg(1, mood).replace('<svg class="kuro "', '<svg width="100" height="100"');
  return (
    `<svg class="kuro ${cls}" viewBox="${growth ? '-16 -40 132 148' : '-12 -24 124 132'}" aria-hidden="true">` +
    '<ellipse cx="34" cy="98" rx="13" ry="7" fill="#1c2b2a"/><ellipse cx="66" cy="98" rx="13" ry="7" fill="#1c2b2a"/>' +
    `<path d="${up ? 'M9 40L-4 24M91 40l13-16' : 'M8 66l-10 9M92 66l10 9'}" ${limb}/>${body}` +
    `<g class="sprout"><path d="M50 5q-1-8 0${top}" fill="none" stroke="#3f8f4f" stroke-width="4" stroke-linecap="round"/>${LEAVES}${plant}</g></svg>`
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
