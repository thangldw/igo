// Browser storage of the study plan, shared by the lesson, training and play screens.
import { loadProgress, readItem, writeItem } from './lesson-storage.js';
import { lessons } from './lessons.js';
import { ensureDay, lessonsLeft, restoreCoach } from './coach.js';

export const COACH_KEY = 'igo-coach-v1';

/** The plan with today's record in it (not saved until something is done). */
export function loadCoach() {
  const state = restoreCoach(readItem(COACH_KEY)),
    left = lessonsLeft(lessons, loadProgress(lessons), state.knows);
  return { state, left, today: ensureDay(state, left) };
}

/** Counts something done today. @param {import('./coach.js').Counter} what */
export function bump(what) {
  const { state, today } = loadCoach();
  today[what]++;
  writeItem(COACH_KEY, JSON.stringify(state));
}

/** The reader knows the rules: the plan skips the first deck. */
export function skipBasics() {
  const { state } = loadCoach();
  state.knows = true;
  writeItem(COACH_KEY, JSON.stringify(state));
}
