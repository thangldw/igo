/**
 * @typedef {{ attempts: number, solves: number, clean: number, misses: number, streak: number, due: number,
 *   lastCleanDay: string | null, lastResult: 'clean' | 'assisted' | 'wrong', revealedDay: string | null }} PuzzleRecord
 */
/** @typedef {{ date: string, url: string, note: string, stage: string }} GameNote */
/** @typedef {Record<string, number>} Activity  Solved count per ISO day (YYYY-MM-DD). */
/** @typedef {{ version: 1, records: Record<string, PuzzleRecord>, games: GameNote[], activity: Activity, goal: number }} StudyState */
/** @typedef {{ id: string, topic: string, stage: string, kind?: string, source?: string }} BankItem */
const DAY = 86400000;
export const DEFAULT_GOAL = 5;
/** @returns {StudyState} */
export const freshStudy = () => ({
  version: 1,
  records: {},
  games: [],
  activity: {},
  goal: DEFAULT_GOAL,
});
// value is any: it validates untrusted parsed JSON
/**
 * @param {any} value
 * @returns {number}
 */
const integer = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : 0);
/**
 * @param {string} raw
 * @param {Iterable<string>} validIds
 * @returns {StudyState}
 */
export function restoreStudy(raw, validIds) {
  try {
    /** @type {any} untrusted parsed JSON, validated field by field below */
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1 || !parsed.records || typeof parsed.records !== 'object')
      return freshStudy();
    const state = freshStudy();
    for (const id of validIds) {
      const r = parsed.records[id];
      if (!r || typeof r !== 'object') continue;
      state.records[id] = {
        attempts: integer(r.attempts),
        solves: integer(r.solves),
        clean: integer(r.clean),
        misses: integer(r.misses),
        streak: integer(r.streak),
        due: integer(r.due),
        lastCleanDay: typeof r.lastCleanDay === 'string' ? r.lastCleanDay : null,
        lastResult: ['clean', 'assisted', 'wrong'].includes(r.lastResult) ? r.lastResult : 'wrong',
        revealedDay: typeof r.revealedDay === 'string' ? r.revealedDay : null,
      };
    }
    if (Array.isArray(parsed.games))
      state.games = parsed.games
        .slice(-100)
        .filter(
          (/** @type {any} */ g) => g && typeof g.note === 'string' && typeof g.date === 'string'
        )
        .map((/** @type {any} */ g) => ({
          date: g.date.slice(0, 10),
          url: typeof g.url === 'string' ? g.url.slice(0, 500) : '',
          note: g.note.slice(0, 1000),
          stage: typeof g.stage === 'string' ? g.stage : '',
        }));
    if (parsed.activity && typeof parsed.activity === 'object' && !Array.isArray(parsed.activity)) {
      const days = Object.keys(parsed.activity)
        .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && integer(parsed.activity[k]))
        .sort()
        .slice(-90);
      for (const k of days) state.activity[k] = integer(parsed.activity[k]);
    }
    if (Number.isSafeInteger(parsed.goal) && parsed.goal >= 1 && parsed.goal <= 50)
      state.goal = parsed.goal;
    return state;
  } catch {
    return freshStudy();
  }
}
/**
 * @param {StudyState} state
 * @param {string} id
 * @returns {PuzzleRecord}
 */
export function entry(state, id) {
  return (state.records[id] ||= {
    attempts: 0,
    solves: 0,
    clean: 0,
    misses: 0,
    streak: 0,
    due: 0,
    lastCleanDay: null,
    lastResult: 'wrong',
    revealedDay: null,
  });
}
/**
 * @param {StudyState} state
 * @param {string} id
 */
export function beginAttempt(state, id) {
  entry(state, id).attempts++;
}
/**
 * @param {StudyState} state
 * @param {string} id
 * @param {number} [now]
 */
export function recordMiss(state, id, now = Date.now()) {
  const r = entry(state, id);
  r.misses++;
  r.streak = 0;
  r.lastCleanDay = null;
  r.due = now;
  r.lastResult = 'wrong';
}
/** @param {number} now */
function localDay(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/**
 * @param {StudyState} state
 * @param {string} id
 * @param {number} [now]
 */
export function reveal(state, id, now = Date.now()) {
  entry(state, id).revealedDay = localDay(now);
}
/**
 * @param {StudyState} state
 * @param {string} id
 * @param {number} [now]
 */
export function eligibleClean(state, id, now = Date.now()) {
  return state.records[id]?.revealedDay !== localDay(now);
}
/**
 * @param {StudyState} state
 * @param {string} id
 * @param {boolean} clean
 * @param {number} [now]
 */
export function recordSolve(state, id, clean, now = Date.now()) {
  const r = entry(state, id);
  r.solves++;
  countActivity(state, now);
  if (clean) {
    r.clean++;
    const today = localDay(now);
    if (r.lastCleanDay !== today) {
      r.streak++;
      r.lastCleanDay = today;
    }
    r.lastResult = 'clean';
  } else if (r.lastCleanDay === localDay(now)) {
    return;
  } else {
    r.streak = 0;
    r.lastCleanDay = null;
    r.lastResult = 'assisted';
  }
  const days = clean ? [1, 3, 7, 14, 30][Math.min(Math.max(r.streak - 1, 0), 4)] : 1;
  r.due = now + days * DAY;
}
/**
 * @param {PuzzleRecord | undefined} record
 * @param {number} [now]
 */
export function needsReview(record, now = Date.now()) {
  return !!record && (record.lastResult === 'wrong' || record.due <= now);
}
/**
 * @param {BankItem[]} bank
 * @param {StudyState} state
 * @param {number} [now]
 */
export function studyStats(bank, state, now = Date.now()) {
  return {
    total: bank.length,
    solved: bank.filter((p) => state.records[p.id]?.solves > 0).length,
    clean: bank.filter((p) => state.records[p.id]?.clean > 0).length,
    retained: bank.filter((p) => state.records[p.id]?.streak >= 2).length,
    due: bank.filter((p) => needsReview(state.records[p.id], now)).length,
  };
}

// Activity: solved problems per local calendar day (zero-padded so keys sort), capped to 90 days.
/** @param {number} [now] */
export const isoDay = (now = Date.now()) => localDay(now);
/**
 * @param {StudyState} state
 * @param {number} [now]
 */
export function countActivity(state, now = Date.now()) {
  state.activity ||= {};
  const day = isoDay(now);
  state.activity[day] = integer(state.activity[day]) + 1;
  for (const k of Object.keys(state.activity).sort().slice(0, -90)) delete state.activity[k];
}
/**
 * @param {StudyState} state
 * @param {number} [now]
 */
export const todayCount = (state, now = Date.now()) => integer(state.activity?.[isoDay(now)]);
// Consecutive active days ending today; a quiet today does not break a streak that ended yesterday.
/**
 * @param {StudyState} state
 * @param {number} [now]
 */
export function streakDays(state, now = Date.now()) {
  let count = 0,
    t = now;
  if (!state.activity?.[isoDay(t)]) t -= DAY;
  while (state.activity?.[isoDay(t)]) {
    count++;
    t -= DAY;
  }
  return count;
}
/**
 * @param {StudyState} state
 * @param {number} [now]
 */
export function weekDots(state, now = Date.now()) {
  return Array.from({ length: 7 }, (_, i) => {
    const t = now - (6 - i) * DAY;
    return { day: isoDay(t), on: !!state.activity?.[isoDay(t)], today: i === 6 };
  });
}
// Four states: new (never solved), solved (with help or not yet repeated), retained (clean on 2+ days), due (needs review).
/**
 * @param {PuzzleRecord | undefined} record
 * @param {number} [now]
 */
export function problemStatus(record, now = Date.now()) {
  if (!record || !record.attempts) return 'new';
  if (needsReview(record, now)) return 'due';
  if (record.streak >= 2) return 'retained';
  return record.solves > 0 ? 'solved' : 'new';
}
// Topic mastery over problems that were attempted at least once; `weak` flags a low clean rate with enough data.
/**
 * @param {BankItem[]} bank
 * @param {StudyState} state
 * @param {number} [now]
 */
export function topicStats(bank, state, now = Date.now()) {
  const map = new Map();
  for (const p of bank) {
    const t = map.get(p.topic) || {
      topic: p.topic,
      total: 0,
      clean: 0,
      due: 0,
      attempted: 0,
      misses: 0,
    };
    const r = state.records[p.id];
    t.total++;
    if (r?.clean > 0) t.clean++;
    if (r?.attempts) {
      t.attempted++;
      t.misses += r.misses;
    }
    if (needsReview(r, now)) t.due++;
    map.set(p.topic, t);
  }
  return [...map.values()]
    .map((t) => ({ ...t, weak: t.attempted >= 3 && (t.due >= 2 || t.misses / t.attempted >= 0.5) }))
    .sort(
      (a, b) =>
        Number(b.weak) - Number(a.weak) || b.due - a.due || a.topic.localeCompare(b.topic, 'vi')
    );
}
/**
 * Stages the reader already handles: enough different problems tried, nearly all solved alone.
 * Their remaining problems wait until the harder stages have been seen.
 * @param {BankItem[]} bank @param {StudyState} state @returns {Set<string>}
 */
export function masteredStages(bank, state) {
  /** @type {Map<string, { tried: number, clean: number }>} */
  const seen = new Map();
  for (const p of bank) {
    const r = state.records[p.id];
    if (!r?.attempts) continue;
    const s = seen.get(p.stage) || { tried: 0, clean: 0 };
    s.tried++;
    if (r.clean > 0 && !r.misses) s.clean++;
    seen.set(p.stage, s);
  }
  return new Set(
    [...seen].filter(([, s]) => s.tried >= 12 && s.clean / s.tried >= 0.85).map(([id]) => id)
  );
}

// Today's plan: due reviews first (oldest first, at most 60% of the goal), then fresh problems in
// curriculum order until the daily goal. Kinds of problem are spread evenly through a stage.
/**
 * @param {BankItem[]} bank
 * @param {StudyState} state
 * @param {number} [now]
 * @param {string[]} [stageOrder]
 */
export function dailyPlan(bank, state, now = Date.now(), stageOrder = []) {
  const goal = state.goal || DEFAULT_GOAL;
  /** @param {string} id */
  const rank = (id) => {
    const i = stageOrder.indexOf(id);
    return i < 0 ? 99 : i;
  };
  const mastered = masteredStages(bank, state),
    /** @type {Map<string, number>} */
    totals = new Map(),
    /** @type {Map<string, { group: string, at: number }>} */
    place = new Map();
  for (const p of bank) {
    const group = `${p.stage} ${p.kind} ${p.source || ''}`,
      at = totals.get(group) || 0;
    totals.set(group, at + 1);
    place.set(p.id, { group, at });
  }
  /** Where a problem comes in the whole course; the fraction spreads the kinds within a stage. @param {BankItem} p */
  const order = (p) => {
    const { group, at } = place.get(p.id);
    return rank(p.stage) + (mastered.has(p.stage) ? 100 : 0) + at / totals.get(group);
  };
  const due = bank
    .filter((p) => needsReview(state.records[p.id], now))
    .sort((a, b) => state.records[a.id].due - state.records[b.id].due)
    .slice(0, Math.ceil(goal * 0.6));
  const taken = new Set(due.map((p) => p.id));
  const fresh = bank
    .filter((p) => !state.records[p.id]?.attempts && !taken.has(p.id))
    .sort((a, b) => order(a) - order(b));
  const items = [...due, ...fresh.slice(0, Math.max(goal - due.length, 0))];
  return { goal, done: todayCount(state, now), due: due.length, items };
}
