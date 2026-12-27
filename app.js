// Entry point of the "Học" and "Chơi với máy" page.
import { GAME_KEY, REVIEW_GAME_KEY, recordSgf } from './game-record.js';
import { analysisSummary, resultCode } from './game-text.js';
import { areaScore, territoryScore } from './area-score.js';
import { setSound, soundOn } from './game-feel.js';
import { dropResult, gameId, loadResults, rankName, recordResult } from './play-rank.js';
import { readItem, writeItem } from './lesson-storage.js';
import { $, app, clock, message, pointName, search } from './play-state.js';
import { finish, persist, record, reply, resume, saveTurn, showTitle, start } from './game-flow.js';
import { click, draw } from './board-draw.js';
import { gameInProgress, initSetup, showSetup } from './game-setup.js';
import { LEVELS } from './opponents.js';
import { initLearn, showDeckDone, showHome, showLesson } from './learn.js';
import { saveMistakes } from './mistakes.js';
import { bump } from './coach-store.js';
import { go, leave, markNav, show, startRouting } from './screens.js';

initLearn();
initSetup();
for (const level of LEVELS) $('bot-level').append(new Option(level.name, level.id));

startRouting((params) => {
  const playing = params.get('play') === '1';
  markNav(playing ? 'play' : 'learn');
  if (playing) {
    if (params.get('view') !== 'game') return showSetup(params.get('size'), params.get('level'));
    if (!app.live) {
      if (!readItem(GAME_KEY)) return go({ play: '1' }, { replace: true });
      resume();
    }
    document.title = 'Đang chơi với máy | Igo';
    show('game');
    return;
  }
  const lesson = params.get('lesson'),
    deck = params.get('deck');
  if (lesson && showLesson(lesson)) return;
  if (deck && showDeckDone(deck)) return;
  showHome();
});

document.addEventListener('click', (event) => {
  if (/** @type {HTMLElement} */ (event.target).closest('[data-leave]'))
    leave(params().get('play') === '1' ? { play: '1' } : {});
});
const params = () => new URLSearchParams(location.search);

$('deck-play').onclick = () => {
  // Never replace a game that is still being played.
  if (gameInProgress()) return go({ play: '1' });
  start({ size: 9, level: 'easy', handicap: 0, komi: 6.5 });
  go({ play: '1', view: 'game' });
};

setInterval(() => clock.tick(app.live, app.ended), 1000);

$('clock-limit').onchange = () => clock.reset();

$('score-rule').onchange = () => {
  app.rules =
    /** @type {HTMLSelectElement} */ ($('score-rule')).value === 'japanese'
      ? 'japanese'
      : 'chinese';
  persist();
  draw();
};

$('pass').onclick = () => {
  if (app.busy || app.ended) return;
  saveTurn();
  app.gameMoves.push({ color: 1, point: -1 });
  app.passes++;
  if (app.passes >= 2) {
    finish();
    persist();
    draw();
  } else {
    message('Bạn bỏ lượt. Máy sẽ đi nếu còn nước hợp lệ.');
    reply();
  }
};

$('again').onclick = () => go({ play: '1' });

$('undo').onclick = () => {
  if (app.busy || !app.snapshots.length) return;
  app.epoch++;
  const s = app.snapshots.pop();
  app.board = s.board;
  app.history = s.history;
  app.last = s.last;
  app.captures = s.captures;
  app.passes = s.passes;
  app.gameMoves = app.gameMoves.slice(0, s.moveCount);
  app.ended = false;
  app.result = '';
  persist();
  app.selected = -1;
  message('Đã lùi cả lượt của bạn và máy.');
  draw();
};

const LIBERTIES_KEY = 'igo-show-liberties-v1';
/** @type {HTMLInputElement} */ ($('show-liberties')).checked = readItem(LIBERTIES_KEY) === 'on';
$('show-liberties').onchange = () => {
  const on = /** @type {HTMLInputElement} */ ($('show-liberties')).checked;
  writeItem(LIBERTIES_KEY, on ? 'on' : 'off');
  if (!on) app.selected = -1;
  draw();
};

$('confirm-move').checked = window.matchMedia('(max-width:700px)').matches;

$('bot-level').onchange = () => {
  showTitle();
  message('Đã đổi mức máy. Mức mới áp dụng từ lượt máy tiếp theo.');
};

$('export-game').onclick = () => {
  if (app.busy) return;
  const url = URL.createObjectURL(
    new Blob([recordSgf(record())], { type: 'application/x-go-sgf;charset=utf-8' })
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `igo-${app.n}x${app.n}.sgf`;
  a.click();
  URL.revokeObjectURL(url);
};

$('review-game').onclick = () => {
  if (app.busy) {
    message('Đợi máy đi xong rồi mở ván.');
    return;
  }
  if (writeItem(REVIEW_GAME_KEY, recordSgf(record()))) location.href = './review.html?game=latest';
  else message('Không chuyển được ván. Hãy tải SGF và mở ở Xem lại ván.', 'error');
};

$('confirm-point').onclick = () => {
  if (app.pendingPoint >= 0) click(app.pendingPoint, true);
};

$('cancel-point').onclick = () => {
  app.pendingPoint = -1;
  draw();
};

$('confirm-move').onchange = () => {
  app.pendingPoint = -1;
  draw();
};

$('suggest-dead').onclick = () => {
  if (app.busy) return;
  const activeEpoch = app.epoch;
  $('suggest-dead').disabled = true;
  $('dead-status').textContent = 'Đang mô phỏng các ván tiếp theo…';
  const done = (/** @type {string} */ text) => {
    $('suggest-dead').disabled = false;
    $('dead-status').textContent = text;
  };
  search
    .run({ type: 'dead', board: app.board, size: app.n })
    .then((data) => {
      if (data.cancelled || activeEpoch !== app.epoch) return;
      if (data.error) {
        done(`Không gợi ý được: ${data.error}`);
        return;
      }
      app.deadStones = new Set(data.dead);
      draw();
      done(
        data.dead.length
          ? `Đã đánh dấu ${data.dead.length} quân nghi là chết. Nhấn nhóm để sửa nếu sai.`
          : 'Không thấy nhóm nào chắc chắn chết. Vẫn nên tự kiểm tra.'
      );
    })
    .catch(() => {
      if (activeEpoch === app.epoch) done('Không tải được bộ gợi ý.');
    });
};

$('confirm-score').onclick = () => {
  const dead = [...app.deadStones];
  app.result = resultCode(
    app.rules === 'japanese'
      ? territoryScore(app.board, app.n, dead, app.captures, app.komi)
      : areaScore(app.board, app.n, dead, app.komi)
  );
  persist();
  draw();
  const known = loadResults().some((g) => g.id === gameId(record()));
  if (!known) bump('games');
  const { before, after } = recordResult({
    id: gameId(record()),
    at: Date.now(),
    level: $('bot-level').value,
    size: app.n,
    handicap: app.handicap,
    result: app.result,
    won: app.result.startsWith('B'),
  });
  const delta = after - before;
  $('result-rank').textContent =
    `Hạng ước lượng của bạn: ${rankName(after)} (${delta >= 0 ? '+' : ''}${delta} điểm).`;
  message('');
  $('result-title').focus();
};

$('reopen-score').onclick = () => {
  dropResult(gameId(record()));
  app.result = '';
  persist();
  draw();
};

$('resume-scoring').onclick = () => {
  app.result = '';
  while (app.gameMoves.at(-1)?.point === -1) app.gameMoves.pop();
  persist();
  resume();
};

$('analyze-game').onclick = async () => {
  if (app.busy) return;
  const activeEpoch = app.epoch,
    current = () => activeEpoch === app.epoch,
    say = (/** @type {string} */ text) => {
      if (current()) $('analysis-output').textContent = text;
    };
  $('analyze-game').disabled = true;
  $('analysis-panel').hidden = false;
  $('winrate-figure').hidden = $('fix-mistakes').hidden = true;
  say('Đang mở KataGo…');
  $('analysis-panel').scrollIntoView({ block: 'nearest' });
  try {
    const data = await search.run(
      { type: 'coach', record: record() },
      {
        onProgress: (p) => say(`Đang xem lại ván, ${Math.round((100 * p.progress) / p.total)}%…`),
      }
    );
    if (data.cancelled || !current()) return;
    if (data.error) throw Error(data.error);
    const saved = saveMistakes(gameId(record()), app.n, data.mistakes);
    renderWinrate(
      data.graph,
      data.mistakes.map((/** @type {any} */ m) => ({ move: m.move, point: m.played, drop: m.loss }))
    );
    if (!data.mistakes.length)
      say(
        data.skimmed
          ? 'Máy này tính chậm nên KataGo chỉ xem lướt, và chưa thấy nước nào sai nặng.'
          : 'KataGo không thấy nước nào của bạn sai nặng. Đánh tốt lắm!'
      );
    else if (saved) {
      say(
        `${data.mistakes.length} nước đáng sửa nhất đã thành thẻ luyện. Chúng cũng sẽ quay lại trong các buổi sau.`
      );
      $('fix-mistakes').hidden = false;
    } else say('Đã tìm thấy nước cần sửa nhưng trình duyệt không lưu được thẻ.');
    bump('reviews');
  } catch {
    if (current()) await simpleAnalysis(say, current);
  } finally {
    if (current()) {
      $('analyze-game').disabled = false;
      $('analyze-game').className = $('fix-mistakes').hidden ? 'btn' : 'btn2';
    }
  }
};

/** Without the network (offline, or an old browser): playouts and a two-move search, no cards.
 * @param {(text: string) => void} say @param {() => boolean} current */
async function simpleAnalysis(say, current) {
  try {
    say('Chưa tải được KataGo. Đang phân tích nhanh…');
    const graph = await search.run({ type: 'graph', record: record() });
    if (graph.cancelled || !current()) return;
    if (!graph.error) renderWinrate(graph.graph, graph.mistakes);
    const data = await search.run({ type: 'review', record: record() });
    if (data.cancelled || !current()) return;
    if (data.error) throw Error(data.error);
    say(
      `Chưa tải được KataGo nên đây chỉ là ước lượng nhanh, chưa tạo thẻ luyện.\n${analysisSummary(data.findings, pointName)}`
    );
    bump('reviews');
  } catch (e) {
    say(`Không phân tích được ván: ${/** @type {Error} */ (e).message || 'không rõ lỗi'}`);
  }
}

/** @type {HTMLInputElement} */ ($('sound-on')).checked = soundOn();
$('sound-on').onchange = () => setSound(/** @type {HTMLInputElement} */ ($('sound-on')).checked);

/** Black-winrate line chart with the biggest drops marked. @param {number[]} graph @param {{ move: number, point: number, drop: number }[]} mistakes */
function renderWinrate(graph, mistakes) {
  const w = 320,
    h = 120,
    pad = 4,
    x = (/** @type {number} */ k) => pad + (k / Math.max(1, graph.length - 1)) * (w - pad * 2),
    y = (/** @type {number} */ v) => pad + (1 - v) * (h - pad * 2);
  const line = graph
    .map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`)
    .join('');
  const area = `${line}L${x(graph.length - 1).toFixed(1)},${y(0)}L${x(0)},${y(0)}Z`;
  const dots = mistakes
    .map(
      (m) =>
        `<circle cx="${x(m.move).toFixed(1)}" cy="${y(graph[m.move]).toFixed(1)}" r="4" class="wr-mistake"><title>Nước ${m.move}</title></circle>`
    )
    .join('');
  $('winrate-chart').innerHTML =
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Tỉ lệ thắng của Đen theo nước">` +
    `<line x1="0" x2="${w}" y1="${y(0.5)}" y2="${y(0.5)}" class="wr-mid"/>` +
    `<path d="${area}" class="wr-area"/><path d="${line}" class="wr-line"/>${dots}</svg>`;
  $('winrate-mistakes').textContent = mistakes.length
    ? 'Nước làm tỉ lệ thắng giảm nhiều nhất: ' +
      mistakes
        .map(
          (m) =>
            `nước ${m.move} (${m.point === -1 ? 'bỏ lượt' : pointName(m.point)}, −${Math.round(m.drop * 100)}%)`
        )
        .join('; ') +
      '.'
    : 'Không có nước nào làm tỉ lệ thắng giảm rõ rệt.';
  $('winrate-figure').hidden = false;
}
