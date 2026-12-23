// How the stones act out an idea on a lesson board: holding their breath in atari, holding hands
// when connected, sleeping once a group has two eyes, sulking over a ko. Pure functions of the
// position, so the faces can never disagree with the rules.
import { group } from './engine.js';

/** Lessons whose stones get faces besides the beginner deck. @type {Record<string, 'join' | 'eyes' | 'ko'>} */
export const ACTS = { 'intermediate-0': 'join', 'intermediate-3': 'eyes', 'intermediate-5': 'ko' };

/**
 * @param {number[]} board @param {number} point @param {number} size
 * @param {{ act?: string, solved?: boolean }} [scene]
 * @returns {import('./stone-art.js').Mood}
 */
export function moodOf(board, point, size, { act, solved } = {}) {
  const black = board[point] === 1,
    liberties = group(board, point, size).liberties.length;
  if (act === 'ko') return solved && black ? 'happy' : liberties === 1 || !black ? 'pout' : 'happy';
  if (solved && black) return act === 'eyes' ? 'sleep' : 'cheer';
  return liberties === 1 ? 'gasp' : 'happy';
}

/**
 * The neighbours to the right and below that this stone is connected to (each pair is named once).
 * @param {number[]} board @param {number} point @param {number} size
 * @returns {('right' | 'down')[]}
 */
export function hands(board, point, size) {
  /** @type {('right' | 'down')[]} */
  const out = [];
  if (!board[point]) return out;
  if ((point + 1) % size && board[point + 1] === board[point]) out.push('right');
  if (board[point + size] === board[point]) out.push('down');
  return out;
}
