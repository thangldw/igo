// Today's session and the six phases on the home page.
import { PHASES, PHASE_SESSIONS, nextOpponent, phaseAt, sessionsBefore, steps } from './coach.js';
import { loadCoach } from './coach-store.js';
import { LEVELS } from './opponents.js';
import { loadResults } from './play-rank.js';
import { gameInProgress } from './game-setup.js';

const $ = (/** @type {string} */ id) => /** @type {any} */ (document.getElementById(id));

/** Where each step is done. @param {string} id @param {number} size @param {string} [lesson] */
function target(id, size, lesson) {
  if (id === 'learn') return { href: `?lesson=${lesson}`, label: 'Học bài tiếp theo' };
  if (id === 'cards') return { href: './train.html?mode=today', label: 'Giải thẻ hôm nay' };
  if (id === 'review') return { href: '?play=1&view=game', label: 'Sửa lỗi trong ván' };
  if (gameInProgress()) return { href: '?play=1&view=game', label: 'Đánh tiếp ván dở' };
  const level = nextOpponent(
    loadResults(),
    LEVELS.map((l) => l.id)
  );
  return { href: `?play=1&size=${size}&level=${level}`, label: `Chơi một ván ${size}×${size}` };
}

/** The next thing to do today, or null when the session is done.
 * @param {ReturnType<typeof renderCoach>} coach @param {string} [lesson] id of the next lesson */
export function nextStep(coach, lesson) {
  const step = coach.list.find((s) => !s.done && !s.locked);
  return step ? target(step.id, coach.today.size, lesson || 'beginner-0') : null;
}

/** Draws today's steps and the road; returns what the page header needs. */
export function renderCoach() {
  const { state, today, left } = loadCoach(),
    sessions = sessionsBefore(state),
    list = steps(today),
    minutes = list.reduce((t, s) => t + s.minutes, 0),
    phase = phaseAt(sessions);
  $('coach-title').textContent = `Hôm nay, khoảng ${minutes} phút`;
  $('coach-line').textContent =
    `Buổi ${sessions + 1} trên ${PHASES.length * PHASE_SESSIONS}. Nghỉ một ngày cũng không mất buổi nào.`;
  $('coach-steps').innerHTML = list
    .map((s, i) => {
      const inner =
        `<i class="tick">${s.done ? '✓' : i + 1}</i><span><b>${s.title}</b><small>${s.detail}</small></span>` +
        `<em>${s.minutes} phút</em>${s.done ? '<span class="sr-only">, đã xong</span>' : ''}`;
      return `<li class="${s.done ? 'done' : ''}">${
        s.locked
          ? `<div class="step locked">${inner}</div>`
          : `<a class="step" href="${target(s.id, today.size, left[0]?.id || 'beginner-0').href.replace(/&/g, '&amp;')}">${inner}</a>`
      }</li>`;
    })
    .join('');
  $('road').innerHTML = PHASES.map((p, i) => {
    const into = Math.max(0, Math.min(PHASE_SESSIONS, sessions - i * PHASE_SESSIONS));
    return `<li class="${i < phase ? 'done' : i === phase ? 'now' : ''}"${i === phase ? ' aria-current="step"' : ''}><b>${p.name}</b><small>Bàn ${p.size}×${p.size}. ${p.aim}.</small><progress max="${PHASE_SESSIONS}" value="${into}" aria-label="Đã học ${into} trên ${PHASE_SESSIONS} buổi"></progress></li>`;
  }).join('');
  return {
    state,
    today,
    sessions,
    list,
    minutesLeft: list.reduce((t, s) => t + (s.done || s.locked ? 0 : s.minutes), 0),
  };
}
