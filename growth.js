// Kuro's plant grows with the reader: one stage for every completed deck of lessons, in any order.

/** What the plant has reached, and what the next deck brings. */
export const GROWTH = [
  { now: 'đang là mầm lá', next: 'ra nụ' },
  { now: 'đã ra nụ', next: 'nở hoa' },
  { now: 'đã nở hoa', next: 'kết quả' },
  { now: 'đã kết quả', next: '' },
];

/** @param {string[]} done ids of solved lessons @param {{ id: string, level: string }[]} lessons */
export function growthStage(done, lessons) {
  const levels = [...new Set(lessons.map((l) => l.level))];
  return levels.filter((level) => lessons.every((l) => l.level !== level || done.includes(l.id)))
    .length;
}
