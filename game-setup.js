// The screen before a game: carry on with the saved one, or pick an opponent and a board.
import { LEVELS, levelName, opponentFace } from './opponents.js';
import { $ } from './play-state.js';
import { savedGame, start } from './game-flow.js';
import { dayStreak, loadResults, rankName, ratingFrom, suggestion } from './play-rank.js';
import { go, show } from './screens.js';

/** @param {string} name */
const picked = (name) =>
  /** @type {HTMLInputElement | null} */ (document.querySelector(`input[name="${name}"]:checked`))
    ?.value;
/** @param {string} name @param {string} value */
function pick(name, value) {
  const input = /** @type {HTMLInputElement | null} */ (
    document.querySelector(`input[name="${name}"][value="${value}"]`)
  );
  if (input) input.checked = true;
}

/** True while the saved game is still being played or scored. */
export const gameInProgress = () => {
  const saved = savedGame();
  return Boolean(saved && !saved.result);
};

export function renderRank() {
  const results = loadResults(),
    wins = results.filter((g) => g.won).length,
    streak = dayStreak(results);
  $('rank').hidden = !results.length;
  $('rank-name').textContent = rankName(ratingFrom(results));
  $('rank-stats').textContent =
    `${results.length} ván, thắng ${wins}${streak > 1 ? `, chơi ${streak} ngày liền` : ''}`;
  const tip = suggestion(results, picked('level') || 'easy');
  $('rank-tip').textContent = tip;
  $('rank-tip').hidden = !tip;
}

/** @param {string | null} size board size asked for in the URL @param {string | null} [level] opponent asked for */
export function showSetup(size, level = null) {
  const saved = savedGame(),
    running = gameInProgress(),
    recent = loadResults().at(-1);
  if (!picked('level')) {
    pick('level', recent?.level || 'easy');
    pick('size', String(recent?.size || 9));
  }
  if (size) pick('size', size);
  if (level) pick('level', level);
  $('resume-box').hidden = !running;
  $('setup-title').textContent = running ? 'Ván của bạn vẫn còn đây' : 'Chọn đối thủ';
  if (running)
    $('resume-text').textContent =
      `${levelName(saved.difficulty)}, bàn ${saved.size}×${saved.size}, đã đi ${saved.moves.length} nước.`;
  $('setup-box').hidden = running && !$('setup-box').dataset.open;
  $('other-game').hidden = !running || !$('setup-box').hidden;
  $('replace-note').hidden = !running;
  $('new-game').className = running ? 'btn2' : 'btn';
  $('last-result').hidden = running || !saved;
  renderRank();
  document.title = 'Chơi với máy | Igo';
  show('setup');
}

export function initSetup() {
  $('opponents').innerHTML = LEVELS.map(
    (l) =>
      `<label class="pick"><input type="radio" name="level" value="${l.id}" /><span class="cd"><span class="f">${opponentFace(l)}</span><b>${l.name}</b><small>${l.note}</small></span></label>`
  ).join('');
  $('opponents').addEventListener('change', renderRank);
  $('game-handicap').onchange = () => {
    $('game-komi').value = Number($('game-handicap').value) ? '0.5' : '6.5';
  };
  $('other-game').onclick = () => {
    $('setup-box').dataset.open = 'yes';
    showSetup(null);
    $('setup-box').querySelector('input:checked')?.focus();
  };
  $('new-game').onclick = () => {
    delete $('setup-box').dataset.open;
    start({
      size: Number(picked('size')),
      level: picked('level') || 'easy',
      handicap: Number($('game-handicap').value) || 0,
      komi: Number($('game-komi').value),
    });
    go({ play: '1', view: 'game' });
  };
}
