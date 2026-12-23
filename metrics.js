// Anonymous usage counts through the site's shared Umami script. Only the fields listed here can
// leave the page: never moves, notes or SGF. Do Not Track and Global Privacy Control turn it off.
const FIELDS = ['lesson', 'deck', 'level', 'size'];
const SCRIPT = '/js/analytics.js';

/** @param {{ doNotTrack?: string | null, globalPrivacyControl?: boolean }} [nav] */
export const allowed = (nav = /** @type {any} */ (navigator)) =>
  nav.doNotTrack !== '1' && !nav.globalPrivacyControl;

/** Keeps only the known short fields. @param {Record<string, unknown>} data */
export function cleanEvent(data) {
  /** @type {Record<string, string>} */
  const out = { project: 'igo' };
  for (const key of FIELDS)
    if (data[key] !== undefined && /^[\w-]{1,24}$/.test(String(data[key])))
      out[key] = String(data[key]);
  return out;
}

/** @param {'lesson_done' | 'deck_done' | 'game_end'} name @param {Record<string, unknown>} data */
export function track(name, data) {
  if (allowed()) /** @type {any} */ (window).umami?.track?.(name, cleanEvent(data));
}

/** Loads the shared page-view counter; it runs on the production host only. */
export function startMetrics() {
  if (!allowed()) return;
  const script = document.createElement('script');
  script.defer = true;
  script.src = SCRIPT;
  document.head.append(script);
}
