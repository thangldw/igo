// The 30-minute study plan: six phases of 30 sessions. Pure functions over a small saved state; what
// was done today is counted as it happens (coach-store.js), and everything shown is derived from that.
// A missed calendar day costs nothing: only completed sessions move the plan forward.
import { isoDay } from './study-state.js';

export const PHASE_SESSIONS = 30;
/** Own moves on a 13×13 or 19×19 board that make up one session; the game carries on another day. */
export const MOVES_PER_SESSION = 25;

/** Aims are what the plan works towards, not a promise and not a measured rank. */
export const PHASES = [
  { name: 'Luật và bắt quân', size: 9, aim: 'Chơi trọn một ván 9×9' },
  { name: 'Đọc trước một nước', size: 9, aim: 'Hướng tới 20 kyu' },
  { name: 'Nối, cắt, giữ nhóm sống', size: 13, aim: 'Hướng tới 18 kyu' },
  { name: 'Đọc ba nước', size: 13, aim: 'Hướng tới 15 kyu' },
  { name: 'Lên bàn lớn', size: 19, aim: 'Hướng tới 13 kyu' },
  { name: 'Đánh trọn ván 19×19', size: 19, aim: 'Hướng tới 12–10 kyu' },
];

/**
 * @typedef {{ learn: number, cards: number, size: number, lessonsDone: number, cardsDone: number,
 *   moves: number, games: number, reviews: number }} Day  first three: today's targets (size 0: no game)
 * @typedef {{ version: 1, knows: boolean, days: Record<string, Day> }} CoachState
 * @typedef {'lessonsDone' | 'cardsDone' | 'moves' | 'games' | 'reviews'} Counter
 * @typedef {{ id: string, title: string, detail: string, minutes: number, done: boolean, locked?: boolean }} Step
 */
const COUNTERS = /** @type {const} */ (['lessonsDone', 'cardsDone', 'moves', 'games', 'reviews']);
const MAX_DAYS = 800;

/** @returns {CoachState} */
export const freshCoach = () => ({ version: 1, knows: false, days: {} });

/** @param {any} v @param {number} max */
const count = (v, max = 9999) => (Number.isSafeInteger(v) && v >= 0 ? Math.min(v, max) : 0);

/** @param {string | null} raw @returns {CoachState} */
export function restoreCoach(raw) {
  const state = freshCoach();
  try {
    const saved = JSON.parse(raw || 'null');
    if (saved?.version !== 1 || !saved.days || typeof saved.days !== 'object') return state;
    state.knows = saved.knows === true;
    for (const key of Object.keys(saved.days)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort()
      .slice(-MAX_DAYS)) {
      const d = saved.days[key];
      if (!d || typeof d !== 'object') continue;
      state.days[key] = {
        learn: count(d.learn, 18),
        cards: count(d.cards, 50),
        size: [9, 13, 19].includes(d.size) ? d.size : 0,
        lessonsDone: count(d.lessonsDone),
        cardsDone: count(d.cardsDone),
        moves: count(d.moves),
        games: count(d.games),
        reviews: count(d.reviews),
      };
    }
  } catch {
    // unreadable: start the plan again; lessons and cards are stored elsewhere
  }
  return state;
}

/** @param {Day} d */
const playDone = (d) => !d.size || d.games > 0 || (d.size > 9 && d.moves >= MOVES_PER_SESSION);
/** Every part of the session is done; a game that ended today must also have been looked over. @param {Day} d */
export const dayComplete = (d) =>
  d.lessonsDone >= d.learn &&
  d.cardsDone >= d.cards &&
  playDone(d) &&
  (!d.size || !d.games || d.reviews > 0);

/** Completed sessions before today. @param {CoachState} state @param {number} [now] */
export const sessionsBefore = (state, now = Date.now()) =>
  Object.entries(state.days).filter(([k, d]) => k < isoDay(now) && dayComplete(d)).length;

/** @param {number} sessions completed */
export const phaseAt = (sessions) =>
  Math.min(PHASES.length - 1, Math.floor(sessions / PHASE_SESSIONS));

/**
 * Lessons the plan still has to hand out. Someone who knows the rules is not sent through the first deck.
 * @param {{ id: string, level: string }[]} lessons @param {string[]} done @param {boolean} knows
 */
export const lessonsLeft = (lessons, done, knows) =>
  lessons.filter((l) => !done.includes(l.id) && !(knows && l.level === 'beginner'));

/**
 * Today's record, created with its targets on first use. The first deck comes before any game.
 * @param {CoachState} state @param {{ level: string }[]} left lessons still to do @param {number} [now]
 */
export function ensureDay(state, left, now = Date.now()) {
  const key = isoDay(now),
    old = state.days[key];
  if (old && COUNTERS.some((c) => old[c])) return old;
  const beginner = left.some((l) => l.level === 'beginner');
  return (state.days[key] = {
    learn: Math.min(beginner ? 3 : 2, left.length),
    cards: left.length ? 5 : 10,
    size: beginner ? 0 : PHASES[phaseAt(sessionsBefore(state, now))].size,
    lessonsDone: 0,
    cardsDone: 0,
    moves: 0,
    games: 0,
    reviews: 0,
  });
}

/** Today's steps in the order to do them. @param {Day} d @returns {Step[]} */
export function steps(d) {
  /** @type {Step[]} */
  const list = [];
  if (d.learn)
    list.push({
      id: 'learn',
      title: `Học ${d.learn} bài mới`,
      detail: `Xong ${Math.min(d.lessonsDone, d.learn)} trên ${d.learn}`,
      minutes: d.size ? 8 : 15,
      done: d.lessonsDone >= d.learn,
    });
  list.push({
    id: 'cards',
    title: `Giải ${d.cards} thẻ`,
    detail: `Xong ${Math.min(d.cardsDone, d.cards)} trên ${d.cards}`,
    minutes: d.cards > 5 ? 12 : d.size ? 7 : 10,
    done: d.cardsDone >= d.cards,
  });
  if (!d.size) return list;
  const small = d.size === 9,
    moves = Math.min(d.moves, MOVES_PER_SESSION);
  list.push({
    id: 'play',
    title: small ? 'Chơi một ván 9×9' : `Đánh tiếp ván ${d.size}×${d.size}`,
    detail: small
      ? d.games
        ? 'Đã xong ván'
        : 'Chốt kết quả để tính là xong'
      : `Xong ${moves} trên ${MOVES_PER_SESSION} nước, ván để dành được`,
    minutes: d.learn ? 10 : 13,
    done: playDone(d),
  });
  const waiting = !d.games;
  list.push({
    id: 'review',
    title: 'Sửa lỗi trong ván',
    detail: waiting
      ? !small && playDone(d)
        ? 'Để đến khi xong ván'
        : 'Mở sau khi xong ván'
      : 'Nước sai nặng nhất thành thẻ luyện',
    minutes: 5,
    done: d.reviews > 0,
    locked: waiting,
  });
  return list;
}

/** Opponent to try next: up after three wins in a row at a level, down after three losses.
 * @param {{ level: string, won: boolean }[]} results @param {string[]} order levels, easiest first */
export function nextOpponent(results, order) {
  const level = results.at(-1)?.level ?? order[0],
    at = Math.max(0, order.indexOf(level)),
    recent = results.slice(-3);
  if (recent.length < 3 || recent.some((r) => r.level !== level)) return order[at];
  if (recent.every((r) => r.won)) return order[Math.min(order.length - 1, at + 1)];
  if (recent.every((r) => !r.won)) return order[Math.max(0, at - 1)];
  return order[at];
}
