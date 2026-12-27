// Training page screens and sessions: today's cards, the seven decks, building the queue of a
// session, loading puzzles and moving between them.

import { empty } from './engine.js';
import { stages } from './curriculum.js';
import { renderTerms } from './terms.js';
import { kuroSvg } from './stone-art.js';
import {
  STAGE_LABELS,
  cardState,
  emptyQueueTitle,
  puzzleCard,
  renderChoices,
  shuffle,
  taskText,
  testResultText,
  tipText,
} from './train-view.js';
import {
  renderBadges,
  renderHeatmap,
  renderJournal,
  renderTopics,
  renderWeek,
} from './train-panels.js';
import { badges, studyLevel, dailyPuzzle, dailyDone, heatGrid } from './achievements.js';
import {
  dailyPlan,
  needsReview,
  streakDays,
  studyStats,
  topicStats,
  weekDots,
} from './study-state.js';
import { transformPuzzle, variantFor } from './symmetry.js';
import { MINE } from './mistakes.js';
import { go, note, show } from './screens.js';
import { $, feedback, reading, train } from './train-state.js';
import { draw } from './train-board.js';
import { answer } from './train-play.js';

const recordOf = (/** @type {{ id: string }} */ p) => train.study.records[p.id];
const isDue = (/** @type {{ id: string }} */ p) => needsReview(recordOf(p));
const inStage = (/** @type {string} */ id) => train.bank.filter((p) => p.stage === id);
const href = (/** @type {Record<string, string>} */ params) => `?${new URLSearchParams(params)}`;

/** Today's plan and the cards still to do; once the daily goal is met, the next few cards. */
function today() {
  /** @type {any} */
  const plan = dailyPlan(train.bank, train.study, Date.now(), [MINE, ...stages.map((s) => s.id)]);
  const left = plan.goal - plan.done;
  /** @type {any[]} */
  const items = left > 0 ? plan.items.slice(0, left) : plan.items;
  return { ...plan, met: left <= 0, items };
}

export function showHome() {
  const plan = today(),
    due = plan.items.filter(isDue).length,
    fresh = plan.items.length - due;
  $('today-title').textContent = plan.met
    ? `Đủ ${plan.goal} thẻ hôm nay rồi!`
    : `Hôm nay: ${plan.items.length} thẻ`;
  $('today-line').textContent = [
    plan.met ? 'Còn hứng thì làm thêm:' : '',
    [due && `${due} thẻ ôn`, fresh && `${fresh} thẻ mới`].filter(Boolean).join(', '),
    !plan.met && plan.done ? `(đã xong ${plan.done})` : '',
  ]
    .filter(Boolean)
    .join(' ');
  $('today-cards').innerHTML = plan.items
    .map((/** @type {any} */ p, /** @type {number} */ i) => {
      const again = isDue(p);
      return `<li><a class="spot" href="${href({ mode: 'today', problem: p.id })}">${puzzleCard(p, recordOf(p), { number: i + 1, due: again })}<span class="sr-only">${again ? ', thẻ ôn' : ', thẻ mới'}</span></a></li>`;
    })
    .join('');
  $('today-start').hidden = !plan.items.length;
  $('today-start').textContent = plan.met ? 'Làm thêm' : plan.done ? 'Làm tiếp' : 'Bắt đầu';

  const mine = inStage(MINE),
    open = mine.filter((p) => isDue(p) || !recordOf(p)?.solves);
  $('mine').hidden = !mine.length;
  $('mine-line').textContent = open.length
    ? `${open.length} thẻ chưa sửa xong, lấy từ các ván bạn đã chơi với máy.`
    : `Đã sửa cả ${mine.length} thẻ. Chúng sẽ quay lại khi đến lúc ôn.`;
  $('mine-open').textContent = open.length ? 'Sửa lỗi' : 'Làm lại';

  /** @type {any} */
  const daily = dailyPuzzle(train.bank.filter((p) => p.kind !== 'mistake')),
    solved = Boolean(daily && dailyDone(train.study, daily.id));
  $('daily-title').textContent = daily ? `${daily.title}${solved ? ', đã giải' : ''}` : '';
  $('daily-open').textContent = solved ? 'Làm lại' : 'Giải bài này';
  $('daily-open').setAttribute(
    'href',
    daily ? href({ stage: daily.stage, problem: daily.id }) : '?'
  );

  $('stages').innerHTML = stages
    .map((s, i) => {
      const stats = studyStats(inStage(s.id), train.study);
      return `<li><a class="stage-card" href="${href({ stage: s.id })}"><i class="stack">${i + 1}</i><span><b>${STAGE_LABELS[s.id]}</b><small>${s.name}</small><small>Đã lật ${stats.solved} trên ${stats.total}${stats.due ? `, ${stats.due} thẻ cần ôn` : ''}</small><progress max="${stats.total}" value="${stats.solved}" aria-hidden="true"></progress></span></a></li>`;
    })
    .join('');
  if (!$('test-stage').options.length)
    $('test-stage').append(...stages.map((s) => new Option(STAGE_LABELS[s.id], s.id)));
  $('test-stage').value =
    stages.findLast((s) => inStage(s.id).some((p) => recordOf(p)?.solves))?.id ?? stages[0].id;

  $('level').replaceChildren();
  renderBadges($('level'), studyLevel(train.bank, train.study), badges(train.bank, train.study));
  renderWeek($('activity'), streakDays(train.study), weekDots(train.study));
  renderHeatmap($('activity'), heatGrid(train.study));
  const all = studyStats(train.bank, train.study);
  $('total').textContent =
    `Đã giải ${all.solved} trên ${all.total}, tự giải ${all.clean}, nhớ lâu ${all.retained}.`;
  renderTopics(
    $('topic-stats'),
    topicStats(train.bank, train.study).filter((t) => t.attempted > 0),
    openTopic
  );
  journal();
  document.title = 'Luyện tập | Igo';
  show('home');
}

/** Opens the most useful puzzle of a topic: due first, then not yet solved alone. @param {{ topic: string }} t */
function openTopic({ topic }) {
  const pool = train.bank
    .filter((p) => p.topic === topic)
    .sort(
      (a, b) =>
        stages.findIndex((s) => s.id === a.stage) - stages.findIndex((s) => s.id === b.stage)
    );
  const first = pool.find(isDue) || pool.find((p) => !recordOf(p)?.clean) || pool[0];
  go({ stage: first.stage, topic, problem: first.id });
}

/** One deck of cards. @param {string} stage @param {string | null} wanted topic filter */
export function showDeck(stage, wanted) {
  const info = stages.find((s) => s.id === stage),
    all = inStage(stage),
    topics = [...new Set(all.map((p) => p.topic))],
    topic = topics.includes(wanted) ? wanted : '',
    cards = all.filter((p) => !topic || p.topic === topic),
    due = all.filter(isDue).length;
  /** @type {Record<string, string>} */
  const filter = topic ? { topic } : {};
  train.stage = stage;
  $('deck-title').textContent = STAGE_LABELS[stage];
  $('deck-focus').textContent = `${info.name}. ${info.focus}.`;
  $('stage-practice').textContent = info.practice;
  const next = cards.find((p) => cardState(recordOf(p)) === 'new') || cards[0];
  $('deck-start').textContent =
    cardState(recordOf(next)) === 'new' ? 'Lật thẻ tiếp theo' : 'Làm lại từ đầu';
  $('deck-start').setAttribute('href', href({ stage, ...filter, problem: next.id }));
  $('deck-review').hidden = !due;
  $('deck-review').textContent = `Ôn ${due} thẻ`;
  $('deck-review').setAttribute('href', href({ mode: 'review', stage }));
  $('deck-test').setAttribute('href', href({ mode: 'test', stage }));
  $('topic').replaceChildren(new Option('Tất cả', ''), ...topics.map((t) => new Option(t, t)));
  $('topic').value = topic;
  $('deck').innerHTML = cards
    .map(
      (p) =>
        `<li><a class="spot" href="${href({ stage, ...filter, problem: p.id })}">${puzzleCard(p, recordOf(p), { number: all.indexOf(p) + 1, due: isDue(p) })}</a></li>`
    )
    .join('');
  document.title = `${STAGE_LABELS[stage]} | Igo`;
  show('deck');
}

/**
 * Starts a session of cards.
 * @param {string} mode today, practice, review or test
 * @param {{ stage?: string, topic?: string, problem?: string }} [options] `problem` opens first
 */
export function openSession(mode, { stage = '', topic = '', problem = '' } = {}) {
  train.mode = mode;
  if (stage) train.stage = stage;
  const pool = inStage(train.stage);
  train.topic = pool.some((p) => p.topic === topic) ? topic : 'all';
  const candidates = pool.filter((p) => train.topic === 'all' || p.topic === train.topic);
  train.queue =
    mode === 'today'
      ? today().items
      : mode === MINE
        ? mineQueue(candidates)
        : mode === 'review'
          ? candidates.filter(isDue)
          : mode === 'test'
            ? shuffle(pool).slice(0, 10)
            : candidates;
  train.testResults = [];
  train.solvedIds = new Set();
  train.index = Math.max(
    0,
    train.queue.findIndex((p) => p.id === problem)
  );
  if (!train.queue.length) return finish();
  load();
  show('solve');
}

/** Cards still to put right, newest game first; all of them once none is left. @param {any[]} cards */
function mineQueue(cards) {
  const newest = [...cards].sort((a, b) => b.at - a.at || a.move - b.move),
    open = newest.filter((p) => isDue(p) || !recordOf(p)?.solves);
  return (open.length ? open : newest).slice(0, 10);
}

/** Drops whatever the reading worker is still checking. */
export function stopSession() {
  train.epoch++;
  reading.reset();
}

function renderSession() {
  const many = train.queue.length > 10;
  $('session-dots').hidden = many;
  $('session-dots').replaceChildren(
    ...(many ? [] : train.queue).map((p, i) => {
      const dot = document.createElement('li');
      dot.className = `${train.solvedIds.has(p.id) ? 'done' : ''} ${i === train.index ? 'now' : ''}`;
      return dot;
    })
  );
  $('session-count').textContent = `Thẻ ${train.index + 1} trên ${train.queue.length}`;
  $('session-count').className = many ? 'session-count' : 'sr-only';
}

export function load() {
  stopSession();
  train.busy = train.finished = train.assisted = train.attemptStarted = train.autoPlay = false;
  train.wrong = 0;
  train.selected = train.pending = -1;
  train.hinted = -2;
  train.hintLevel = 0;
  train.startedAt = Date.now();
  const testing = train.mode === 'test',
    canonical = train.queue[train.index];
  train.puzzle = testing
    ? canonical
    : transformPuzzle(canonical, variantFor(recordOf(canonical)?.attempts || 0));
  const puzzle = train.puzzle;
  train.last = puzzle.last ?? -1;
  train.board = empty(puzzle.size || 5);
  for (const [p, c] of puzzle.setup) train.board[p] = c;
  train.trace = [{ board: [...train.board], point: -1, color: 0 }];
  train.viewStep = -1;
  train.history = [train.board.join('')];
  train.remaining = puzzle.depth || 0;

  $('inspect').checked = false;
  $('won').hidden = $('explanation-wrap').hidden = $('variation').hidden = true;
  $('puzzle-more').open = false;
  $('board').hidden = !puzzle.size;
  $('stage').classList.toggle('no-board', !puzzle.size);
  $('stage').classList.toggle(
    'diagram',
    Boolean(puzzle.size) && puzzle.kind === 'quiz' && !puzzle.points
  );
  $('title').textContent = puzzle.title;
  $('objective').textContent = taskText(puzzle);
  $('tip').textContent =
    (puzzle.kind === 'reading' ? `${puzzle.prompt}\n\n` : '') +
    tipText(puzzle) +
    (puzzle.symmetry ? '\n\nThế cờ được xoay hoặc lật để bạn không chỉ nhớ hình.' : '');
  $('explanation').textContent = puzzle.explanation;
  renderTerms(
    $('terms'),
    [puzzle.title, puzzle.prompt, puzzle.choices?.join(' ') || ''].join(' '),
    { disabled: testing }
  );
  $('answers').replaceChildren();
  if (puzzle.kind === 'quiz') renderChoices($('answers'), puzzle.choices, answer, !puzzle.points);
  $('answers').classList.toggle('letters', Boolean(puzzle.points));
  /** @type {Record<string, string>} */
  const address = train.mode === 'practice' ? {} : { mode: train.mode };
  if (train.mode !== 'today' && train.mode !== MINE) address.stage = train.stage;
  if (train.mode === 'practice' && train.topic !== 'all') address.topic = train.topic;
  if (!testing) address.problem = puzzle.id;
  note(address);
  document.title = `${puzzle.title} | Igo`;
  feedback(testing ? 'Chỉ tính lần thử đầu, không có gợi ý.' : '');
  renderSession();
  draw();
}

/** @param {number} step */
export function turnTo(step) {
  if (train.mode === 'test' && !train.finished) return;
  const index = train.index + step;
  if (index < 0) return;
  if (index >= train.queue.length) return finish();
  train.index = index;
  load();
  scrollTo(0, 0);
}

/** The screen after the last card of a session, or when a session has no cards. */
function finish() {
  stopSession();
  const { mode, stage } = train,
    nextStage = stages[stages.findIndex((s) => s.id === stage) + 1],
    solved = train.solvedIds.size;
  let title = emptyQueueTitle(mode),
    text = solved ? `Bạn vừa giải ${solved} thẻ.` : '';
  /** @type {[string, Record<string, string>]} */
  let first = ['Về trang luyện tập', {}];
  /** @type {[string, Record<string, string>] | null} */
  let second = null;
  if (mode === 'today') {
    const plan = today();
    if (!plan.met && plan.items.length) {
      title = 'Hết lượt đầu rồi';
      text = `Còn ${plan.items.length} thẻ nữa là đủ hôm nay.`;
      first = ['Làm nốt', { mode: 'today' }];
      second = ['Về trang luyện tập', {}];
    } else second = ['Làm thêm vài thẻ', { mode: 'today' }];
  } else if (mode === MINE || stage === MINE) {
    title = solved ? 'Đã sửa xong lượt này!' : 'Chưa có thẻ nào từ ván của bạn';
    text ||= 'Chơi xong một ván với máy rồi bấm “Tìm nước cần sửa”.';
    second = ['Chơi một ván', {}];
  } else if (mode === 'test') {
    title = 'Xong bài kiểm tra!';
    text = testResultText(train.testResults, train.queue.length);
    second = ['Xem bộ thẻ này', { stage }];
  } else if (mode === 'review') {
    text ||= 'Bài sai được nhắc lại ngay. Bài tự giải được nhắc lại từ ngày mai.';
    second = ['Xem bộ thẻ này', { stage }];
  } else {
    first = ['Xem bộ thẻ này', { stage }];
    if (nextStage) second = [`Sang bộ ${STAGE_LABELS[nextStage.id]}`, { stage: nextStage.id }];
  }
  $('done-face').innerHTML = kuroSvg(solved ? 'cheer' : 'happy');
  $('done-title').textContent = title;
  $('test-result').textContent = text;
  $('done-primary').textContent = first[0];
  $('done-primary').setAttribute('href', href(first[1]));
  $('done-secondary').hidden = !second;
  if (second) {
    $('done-secondary').textContent = second[0];
    $('done-secondary').setAttribute(
      'href',
      second[0] === 'Chơi một ván' ? './index.html?play=1' : href(second[1])
    );
  }
  show('done');
  scrollTo(0, 0);
  $('done-title').tabIndex = -1;
  $('done-title').focus({ preventScroll: true });
}

export function journal() {
  renderJournal($('game-list'), train.study.games);
}
