import { lessons } from './lessons.js';
import { GAME_KEY, REVIEW_GAME_KEY, recordSgf } from './game-record.js';
import { analysisSummary, resultCode, resultText } from './game-text.js';
import { areaScore, territoryScore } from './area-score.js';
import { setSound, soundOn } from './game-feel.js';
import {
  dayStreak,
  dropResult,
  gameId,
  loadResults,
  rankName,
  ratingFrom,
  recordResult,
  suggestion,
} from './play-rank.js';
import { loadLessonId, readItem, writeItem } from './lesson-storage.js';
import { $, app, clock, current, message, pointName, search } from './play-state.js';
import {
  enterPlay,
  finish,
  persist,
  record,
  reply,
  resume,
  saveTurn,
  savedSizeMatches,
  start,
} from './game-flow.js';
import { load, savedLessonIndex, showLesson } from './lesson-flow.js';
import { click, draw } from './board-draw.js';
import { initSideSheet } from './side-sheet.js';

initSideSheet(document.querySelector('.learn-main > aside'), 'Chọn bài & tiến độ');

$('game-handicap').onchange = () => {
  $('game-komi').value = Number($('game-handicap').value) ? '0.5' : '6.5';
};

setInterval(() => clock.tick(app.mode === 'game', app.ended), 1000);

$('clock-limit').onchange = () => clock.reset();

$('score-rule').onchange = () => {
  app.rules =
    /** @type {HTMLSelectElement} */ ($('score-rule')).value === 'japanese'
      ? 'japanese'
      : 'chinese';
  persist();
  draw();
};

document
  .querySelector('.app-steps a[data-nav="play"]')
  ?.addEventListener('click', (/** @type {MouseEvent} */ event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    event.preventDefault();
    if (app.mode !== 'game') enterPlay();
  });

document
  .querySelector('.app-steps a[data-nav="learn"]')
  ?.addEventListener('click', (/** @type {MouseEvent} */ event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button || app.mode !== 'game')
      return;
    event.preventDefault();
    load(savedLessonIndex());
  });

$('new-game').onclick = () => {
  start();
  /** @type {HTMLDetailsElement} */ (document.querySelector('.ctl-newgame')).open = false;
};

$('retry').onclick = () => load(app.lesson);

$('next').onclick = () => {
  app.lesson === lessons.length - 1 ? start() : load(app.lesson + 1);
  showLesson();
};

$('hint').onclick = () => {
  app.hinted = true;
  const l = current();
  if (l.kind === 'count') {
    app.selected = 12;
    message('Bốn điểm trống: trên, dưới, trái, phải.');
  } else if (l.kind === 'territory') message('Vùng trống giữa vòng đen chỉ có một giao điểm.');
  else
    message(
      l.hint ||
        (l.target !== undefined
          ? 'Điểm được tô sáng là khí cần tìm.'
          : 'Chạm một giao điểm trống bất kỳ.')
    );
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

$('lesson-select').onchange = () => {
  load(lessons.findIndex((l) => l.id === $('lesson-select').value));
  showLesson();
};

$('previous').onclick = () => {
  if (app.lesson > 0) {
    load(app.lesson - 1);
    showLesson();
  }
};

$('confirm-move').checked = window.matchMedia('(max-width:700px)').matches;

const parameters = new URLSearchParams(location.search);

const savedLesson = loadLessonId();

const requestedLesson = lessons.findIndex(
  (l) => l.id === (parameters.get('lesson') || savedLesson)
);

$('game-size').value = ['9', '13', '19'].includes(parameters.get('size'))
  ? parameters.get('size')
  : '9';

if (parameters.get('play') === '1') {
  if (readItem(GAME_KEY) && (!parameters.has('size') || savedSizeMatches(parameters.get('size'))))
    resume();
  else start();
} else load(requestedLesson < 0 ? 0 : requestedLesson);

$('bot-level').onchange = () => message('Đã đổi mức máy. Mức mới áp dụng từ lượt máy tiếp theo.');

$('game-size').onchange = () => {
  $('size-help').textContent =
    `Đã chọn ${$('game-size').value}×${$('game-size').value}. Bấm “Bắt đầu ván mới” để áp dụng; ván hiện tại giữ nguyên.`;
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
  renderRank();
  message(
    `Đã chốt: ${resultText(app.result)}. Điểm hạng ${delta >= 0 ? '+' : ''}${delta} → ${rankName(after)}.`
  );
  // After a win, the portfolio's shared support dialog may ask; it limits itself to once a day.
  if (app.result.startsWith('B'))
    /** @type {any} */ (window).thangSupport?.prompt('game_won', { delay: 1500 });
};

$('reopen-score').onclick = () => {
  dropResult(gameId(record()));
  renderRank();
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
  const activeEpoch = app.epoch;
  $('winrate-figure').hidden = true;
  $('analysis-output').textContent = 'Đang ước lượng tỉ lệ thắng từng nước…';
  try {
    const graph = await search.run(
      { type: 'graph', record: record() },
      {
        onProgress: (data) => {
          if (activeEpoch === app.epoch)
            $('analysis-output').textContent =
              `Đang ước lượng nước ${data.progress}/${data.total}…`;
        },
      }
    );
    if (graph.cancelled || activeEpoch !== app.epoch) return;
    if (!graph.error) renderWinrate(graph.graph, graph.mistakes);
  } catch {
    // The move list below still runs; the chart is optional.
  }
  if (activeEpoch !== app.epoch) return;
  $('analysis-output').textContent = 'Đang tìm các quyết định cần xem lại…';
  search
    .run(
      { type: 'review', record: record() },
      {
        onProgress: (data) => {
          if (activeEpoch === app.epoch)
            $('analysis-output').textContent = `Đang xem nước ${data.progress}/${data.total}…`;
        },
      }
    )
    .then((data) => {
      if (data.cancelled || activeEpoch !== app.epoch) return;
      if (data.error) {
        $('analysis-output').textContent = data.error;
        return;
      }
      $('analysis-output').textContent = analysisSummary(data.findings, pointName);
    })
    .catch((e) => {
      if (activeEpoch === app.epoch)
        $('analysis-output').textContent =
          `Không tải được engine phân tích: ${e.message || 'không có chi tiết lỗi'}`;
    });
};

/** @type {HTMLInputElement} */ ($('sound-on')).checked = soundOn();
$('sound-on').onchange = () => setSound(/** @type {HTMLInputElement} */ ($('sound-on')).checked);

function renderRank() {
  const results = loadResults(),
    rating = ratingFrom(results),
    wins = results.filter((g) => g.won).length,
    streak = dayStreak(results);
  $('rank-name').textContent = results.length ? rankName(rating) : 'chưa có';
  $('rank-stats').textContent = results.length
    ? `${results.length} ván · thắng ${wins} · ${streak ? `chuỗi ${streak} ngày` : 'chơi hôm nay để bắt đầu chuỗi'}`
    : 'Chốt kết quả cuối ván để bắt đầu tính hạng.';
  const tip = suggestion(results, $('bot-level').value);
  $('rank-tip').textContent = tip;
  $('rank-tip').hidden = !tip;
}
renderRank();
$('bot-level').addEventListener('change', renderRank);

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
