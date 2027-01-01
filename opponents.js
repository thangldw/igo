// The bot levels, weakest first, as opponents to pick from.
import { stoneSvg } from './stone-art.js';

/** @type {{ id: string, name: string, note: string, mood: import('./stone-art.js').Mood, extras: string[], temperature?: number }[]} */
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
  // AI Mầm, Lá, Nụ and Hoa use the network too, choosing less surely the higher the temperature.
  {
    id: 'net20',
    name: 'AI Mầm',
    note: 'Khoảng 20 kyu, tải 5 MB lần đầu',
    mood: 'worry',
    extras: ['sprout'],
    temperature: 2.2,
  },
  {
    id: 'mcts',
    name: 'Máy Mạnh',
    note: 'Khoảng 14 kyu, đánh thử nghìn ván rồi mới đi',
    mood: 'happy',
    extras: ['brows'],
  },
  {
    id: 'net13',
    name: 'AI Lá',
    note: 'Khoảng 13 kyu, đáp ngay',
    mood: 'happy',
    extras: ['sprout'],
    temperature: 1.5,
  },
  {
    id: 'master',
    name: 'Máy Rất mạnh',
    note: 'Khoảng 12 kyu, nghĩ khoảng 4 giây',
    mood: 'happy',
    extras: ['brows', 'crown'],
  },
  {
    id: 'net10',
    name: 'AI Nụ',
    note: 'Khoảng 10 kyu',
    mood: 'happy',
    extras: ['bud'],
    temperature: 1.2,
  },
  {
    id: 'net7',
    name: 'AI Hoa',
    note: 'Khoảng 7 kyu',
    mood: 'cheer',
    extras: ['flower'],
    temperature: 0.9,
  },
  {
    id: 'net',
    name: 'Máy AI',
    note: 'Khoảng 2 kyu, mạng KataGo nhỏ',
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
/** Levels that need the network file. @param {string} id */
export const usesNet = (id) => id.startsWith('net');
/** @param {string} id */
export const levelName = (id) => LEVELS.find((l) => l.id === id)?.name ?? LEVELS[0].name;
/** @param {{ mood: import('./stone-art.js').Mood, extras: string[] }} level */
export const opponentFace = (level) => stoneSvg(2, level.mood, '', level.extras);
