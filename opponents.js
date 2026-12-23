// The seven bot levels as opponents to pick from.
import { stoneSvg } from './stone-art.js';

/** @type {{ id: string, name: string, note: string, mood: import('./stone-art.js').Mood, extras: string[] }[]} */
export const LEVELS = [
  { id: 'easy', name: 'Máy Dễ', note: 'Hợp với người mới học', mood: 'happy', extras: [] },
  { id: 'basic', name: 'Máy Cơ bản', note: 'Thích bắt và cứu quân', mood: 'cheer', extras: [] },
  {
    id: 'search',
    name: 'Máy Tìm kiếm',
    note: 'Xét cả cách bạn đáp',
    mood: 'happy',
    extras: ['glasses'],
  },
  {
    id: 'mcts',
    name: 'Máy Mạnh',
    note: 'Đánh thử hàng nghìn ván, nghĩ khoảng 1,5 giây',
    mood: 'happy',
    extras: ['brows'],
  },
  {
    id: 'master',
    name: 'Máy Rất mạnh',
    note: 'Như Máy Mạnh, nghĩ khoảng 4 giây',
    mood: 'happy',
    extras: ['brows', 'crown'],
  },
  {
    id: 'net',
    name: 'Máy AI',
    note: 'Mạng KataGo nhỏ, tải 5 MB lần đầu',
    mood: 'cheer',
    extras: ['antenna'],
  },
  {
    id: 'netpro',
    name: 'Máy AI đọc sâu',
    note: 'KataGo kèm tìm kiếm, nghĩ khoảng 3 giây',
    mood: 'happy',
    extras: ['antenna', 'glasses'],
  },
];
/** @param {string} id */
export const levelName = (id) => LEVELS.find((l) => l.id === id)?.name ?? LEVELS[0].name;
/** @param {{ mood: import('./stone-art.js').Mood, extras: string[] }} level */
export const opponentFace = (level) => stoneSvg(2, level.mood, '', level.extras);
