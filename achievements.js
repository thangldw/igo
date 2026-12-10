// Badges and study level derived from the saved study state. Pure: nothing here is stored,
// so badges cannot drift from the records they describe.

import { studyStats, streakDays, isoDay } from './study-state.js';

/** @typedef {import('./study-state.js').StudyState} StudyState */
/** @typedef {import('./study-state.js').BankItem} BankItem */
/** @typedef {{ id: string, icon: string, name: string, desc: string, earned: boolean }} Badge */
/** @typedef {{ level: number, title: string, xp: number, into: number, need: number }} Level */

/** @type {{ id: string, icon: string, name: string, desc: string, test: (f: Record<string, number>) => boolean }[]} */
const BADGES = [
  {
    id: 'first',
    icon: '🌱',
    name: 'Quân đầu tiên',
    desc: 'Giải bài đầu tiên',
    test: (f) => f.solved >= 1,
  },
  {
    id: 'clean10',
    icon: '⚪',
    name: 'Mười bài sạch',
    desc: '10 bài tự giải lần đầu',
    test: (f) => f.clean >= 10,
  },
  {
    id: 'clean50',
    icon: '⚫',
    name: 'Năm mươi bài sạch',
    desc: '50 bài tự giải lần đầu',
    test: (f) => f.clean >= 50,
  },
  {
    id: 'clean100',
    icon: '🏯',
    name: 'Trăm bài sạch',
    desc: '100 bài tự giải lần đầu',
    test: (f) => f.clean >= 100,
  },
  {
    id: 'clean250',
    icon: '👑',
    name: 'Hai trăm rưỡi bài sạch',
    desc: '250 bài tự giải lần đầu',
    test: (f) => f.clean >= 250,
  },
  {
    id: 'goal',
    icon: '🎯',
    name: 'Đủ mục tiêu',
    desc: 'Đạt mục tiêu bài trong một ngày',
    test: (f) => f.bestDay >= f.goal,
  },
  {
    id: 'streak3',
    icon: '🔥',
    name: 'Chuỗi 3 ngày',
    desc: 'Luyện 3 ngày liên tiếp',
    test: (f) => f.streak >= 3,
  },
  {
    id: 'streak7',
    icon: '🌟',
    name: 'Chuỗi 7 ngày',
    desc: 'Luyện 7 ngày liên tiếp',
    test: (f) => f.streak >= 7,
  },
  {
    id: 'streak14',
    icon: '🌈',
    name: 'Chuỗi 14 ngày',
    desc: 'Luyện 14 ngày liên tiếp',
    test: (f) => f.streak >= 14,
  },
  {
    id: 'streak30',
    icon: '🐉',
    name: 'Chuỗi 30 ngày',
    desc: 'Luyện 30 ngày liên tiếp',
    test: (f) => f.streak >= 30,
  },
  {
    id: 'retain20',
    icon: '🧠',
    name: 'Nhớ lâu',
    desc: '20 bài nhớ qua nhiều ngày',
    test: (f) => f.retained >= 20,
  },
];

const TITLES = ['Hạt đậu', 'Quân tập sự', 'Kỳ sinh', 'Kỳ thủ', 'Cao thủ', 'Kỳ thánh'];

/** @param {BankItem[]} bank @param {StudyState} state @param {number} [now] */
function facts(bank, state, now = Date.now()) {
  const s = studyStats(bank, state, now);
  const days = Object.values(state.activity || {}).filter((n) => Number.isSafeInteger(n));
  return {
    solved: s.solved,
    clean: s.clean,
    retained: s.retained,
    streak: streakDays(state, now),
    bestDay: days.length ? Math.max(...days) : 0,
    goal: state.goal || 5,
  };
}

/** @param {BankItem[]} bank @param {StudyState} state @param {number} [now] @returns {Badge[]} */
export function badges(bank, state, now = Date.now()) {
  const f = facts(bank, state, now);
  return BADGES.map(({ test, ...b }) => ({ ...b, earned: test(f) }));
}

// XP: 10 per problem solved cleanly, 4 per problem solved with help. Level n starts at 25*n*(n-1) XP.
/** @param {BankItem[]} bank @param {StudyState} state @param {number} [now] @returns {Level} */
export function studyLevel(bank, state, now = Date.now()) {
  const f = facts(bank, state, now);
  const xp = 10 * f.clean + 4 * (f.solved - f.clean);
  let level = 1;
  while (25 * (level + 1) * level <= xp) level++;
  const start = 25 * level * (level - 1);
  return {
    level,
    title: TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 2))],
    xp,
    into: xp - start,
    need: 25 * (level + 1) * level - start,
  };
}

/** Badges earned in `after` but not in `before`. @param {Badge[]} before @param {Badge[]} after */
export const newlyEarned = (before, after) =>
  after.filter((b) => b.earned && !before.find((x) => x.id === b.id)?.earned);

/**
 * Puzzle of the day: the same pick for everyone on a calendar day (local date), from the whole bank.
 * @param {BankItem[]} bank @param {number} [now] @returns {BankItem | undefined}
 */
export function dailyPuzzle(bank, now = Date.now()) {
  if (!bank.length) return undefined;
  let h = 2166136261;
  for (const c of `igo-daily-${isoDay(now)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return bank[(h >>> 0) % bank.length];
}

/** Solved (or its explanation opened) today. @param {StudyState} state @param {string} id @param {number} [now] */
export const dailyDone = (state, id, now = Date.now()) => {
  const r = state.records[id];
  return !!r && (r.lastCleanDay === isoDay(now) || r.revealedDay === isoDay(now));
};

/**
 * Activity heatmap: `weeks` columns of 7 days (Mon..Sun) ending with the current week.
 * Each cell is { day, count, level } with level 0..4 relative to the daily goal; future days have level -1.
 * @param {StudyState} state @param {number} [now] @param {number} [weeks]
 */
export function heatGrid(state, now = Date.now(), weeks = 12) {
  const goal = state.goal || 5;
  const today = new Date(now);
  const dow = (today.getDay() + 6) % 7; // Monday = 0
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - dow - 7 * (weeks - 1)
  );
  const cols = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d, 12);
      const day = isoDay(date.getTime());
      const count = state.activity?.[day] || 0;
      const future = date.getTime() > now && day !== isoDay(now);
      const level = future ? -1 : count === 0 ? 0 : Math.min(4, 1 + Math.floor((3 * count) / goal));
      col.push({ day, count, level });
    }
    cols.push(col);
  }
  return cols;
}

/**
 * True when this solve moved today's count from below the daily goal to at or above it.
 * @param {number} before @param {number} after @param {number} goal
 */
export const reachedGoal = (before, after, goal) => before < goal && after >= goal;
