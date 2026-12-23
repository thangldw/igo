// Pure text formatting for the play page.

/**
 * SGF RE value for an area score (black/white include komi).
 * @param {{ black: number, white: number }} s
 */
export function resultCode(s) {
  if (s.black === s.white) return '0';
  return `${s.black > s.white ? 'B' : 'W'}+${Math.abs(s.black - s.white)}`;
}

/** Vietnamese headline for an SGF RE value such as "B+12.5". @param {string} code */
export function resultText(code) {
  if (code === '0') return 'Hòa';
  const m = /^([BW])\+(.+)$/.exec(code);
  if (!m) return code;
  const who = m[1] === 'B' ? 'Đen (bạn)' : 'Trắng (máy)';
  return `${who} thắng ${m[2].replace('.', ',')} điểm`;
}

/**
 * Area-score summary shown while marking dead stones.
 * @param {{ blackStones: number, blackLand: number, black: number, whiteStones: number,
 *   whiteLand: number, white: number, neutral: number }} s
 * @param {number} komi
 */
export function scoreSummary(s, komi) {
  const komiText = String(komi).replace('.', ',');
  return `Đen: ${s.blackStones} quân sống + ${s.blackLand} đất = ${String(s.black).replace('.', ',')}. Trắng: ${s.whiteStones} quân sống + ${s.whiteLand} đất + ${komiText} komi = ${String(s.white).replace('.', ',')}. Trung lập: ${s.neutral}. Theo dấu quân chết bạn chọn, ${s.black === s.white ? 'hai bên hòa điểm' : `${s.black > s.white ? 'Đen' : 'Trắng'} hơn ${String(Math.abs(s.black - s.white)).replace('.', ',')} điểm`}.`;
}

/**
 * Territory-score summary (Japanese counting) shown while marking dead stones.
 * @param {{ blackLand: number, blackPrisoners: number, black: number, whiteLand: number,
 *   whitePrisoners: number, white: number, neutral: number }} s
 * @param {number} komi
 */
export function territorySummary(s, komi) {
  const komiText = String(komi).replace('.', ',');
  const margin = Math.abs(s.black - s.white);
  return `Đen: ${s.blackLand} đất + ${s.blackPrisoners} tù binh = ${s.black}. Trắng: ${s.whiteLand} đất + ${s.whitePrisoners} tù binh + ${komiText} komi = ${s.white}. Trung lập (dame): ${s.neutral}. Theo dấu quân chết bạn chọn, ${margin === 0 ? 'hai bên hòa' : `${s.black > s.white ? 'Đen' : 'Trắng'} hơn ${margin} điểm`}.`;
}

/**
 * One line per decision the post-game analysis suggests revisiting.
 * @param {{ move: number, played: number, point: number, reply: number, gap: number }[]} findings
 * @param {(point: number) => string} name  coordinate formatter; -1 means a pass
 */
export function analysisSummary(findings, name) {
  if (!findings.length) return 'Engine chưa tìm được nước thay thế tốt hơn trong các nhánh đã xét.';
  const label = (/** @type {number} */ p) => (p === -1 ? 'bỏ lượt' : name(p));
  return findings
    .map(
      (f) =>
        `Nước ${f.move}: bạn đi ${label(f.played)}. Cân nhắc ${label(f.point)}; đối thủ có thể đáp ${label(f.reply)}. Chênh lệch đánh giá: ${f.gap.toFixed(1)} đơn vị nội bộ.`
    )
    .join('\n');
}

/** Whose turn it is. @param {{ ended: boolean, busy: boolean }} state */
export const turnText = ({ ended, busy }) =>
  ended ? 'Ván đã kết thúc' : busy ? 'Máy đang đi…' : 'Lượt của bạn';

/** Stones captured by Black and by White. @param {number[]} captures */
export const capturedText = (captures) => `Bắt được: bạn ${captures[0]}, máy ${captures[1]}`;
