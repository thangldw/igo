// Card templates shared by the lesson decks and the training decks. A card is face down until its
// position is solved. Titles come from the app's own content files, never from the reader.

/** Six card colours; the classes are defined in style.css (the page CSP forbids inline styles). */
export const tint = (/** @type {number} */ i) => `tint-${((i % 6) + 6) % 6}`;

/** @param {{ tint: string, picture: string, title: string, line?: string, mark?: string, cls?: string }} c */
export const faceUp = ({ tint: color, picture, title, line = '', mark = '', cls = '' }) =>
  `<span class="cd ${color} ${cls}"><span class="f">${picture}${mark ? `<i class="mark">${mark}</i>` : ''}</span><b>${title}</b>${line ? `<small>${line}</small>` : ''}</span>`;

/** @param {{ picture: string | number, title: string, line?: string, cls?: string }} c */
export const faceDown = ({ picture, title, line = '', cls = '' }) =>
  `<span class="cd back ${cls}"><span class="f">${picture}</span><b>${title}</b>${line ? `<small>${line}</small>` : ''}</span>`;
