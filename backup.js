import { restoreStudy } from './study-state.js';
import { MISTAKES_KEY, parseMistakes } from './mistakes.js';
// Portable backup of study progress. The envelope is versioned; the study payload goes through restoreStudy
// so unknown problem ids and malformed fields are dropped exactly as they are on a normal load.
export const BACKUP_KIND = 'igo-backup';
/**
 * @param {import('./study-state.js').StudyState} study
 * @param {Record<string, string>} [extras]
 * @param {Date} [now]
 */
export function exportBackup(study, extras = {}, now = new Date()) {
  return JSON.stringify(
    { kind: BACKUP_KIND, version: 1, exportedAt: now.toISOString(), study, extras },
    null,
    2
  );
}
/**
 * @param {string} text
 * @param {Iterable<string>} validIds
 */
export function parseBackup(text, validIds) {
  /** @type {any} untrusted parsed JSON, validated below */
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File không phải JSON hợp lệ.' };
  }
  const payload =
    data?.kind === BACKUP_KIND ? data.study : data?.version === 1 && data.records ? data : null; // also accept a raw igo-study-v1 dump
  if (
    !payload ||
    payload.version !== 1 ||
    typeof payload.records !== 'object' ||
    Array.isArray(payload.records)
  )
    return { ok: false, error: 'Không phải file sao lưu tiến độ Igo.' };
  /** @type {Record<string, string>} */
  const extras = {};
  if (data.extras && typeof data.extras === 'object')
    for (const [k, v] of Object.entries(data.extras))
      if (/^igo-[\w-]+$/.test(k) && typeof v === 'string' && v.length < 200000) extras[k] = v;
  // Cards from the reader's own games arrive in the same file as their records.
  const mine = parseMistakes(extras[MISTAKES_KEY] ?? null).map((m) => m.id),
    study = restoreStudy(JSON.stringify(payload), [...validIds, ...mine]);
  return {
    ok: true,
    study,
    extras,
    restored: Object.keys(study.records).length,
    skipped: Object.keys(payload.records).length - Object.keys(study.records).length,
  };
}
