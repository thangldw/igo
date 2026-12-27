// Entry point of the "Luyện tập" page.
import { stages, buildBank } from './curriculum.js';
import { boardCards } from './board-problems.js';
import { loadStudy } from './study-storage.js';
import { setupBackup, setupJournalForm } from './train-forms.js';
import { $, KEY, feedback, save, train } from './train-state.js';
import {
  journal,
  load,
  openSession,
  showDeck,
  showHome,
  stopSession,
  turnTo,
} from './train-session.js';
import { draw } from './train-board.js';
import { getHint, markAssisted, play } from './train-play.js';
import { go, leave, startRouting } from './screens.js';
import { lessons } from './lessons.js';
import { loadProgress } from './lesson-storage.js';
import { growthStage } from './growth.js';
import { MINE, loadMistakes, mistakePuzzle } from './mistakes.js';
import { loadCoach } from './coach-store.js';
import { setGrowth } from './stone-art.js';

setGrowth(growthStage(loadProgress(lessons), lessons));

$('live-position').onclick = () => {
  train.trace = train.trace.filter((t) => !t.refute);
  train.viewStep = -1;
  draw();
};
$('next').onclick = () => turnTo(1);
$('previous').onclick = () => turnTo(-1);
$('retry').onclick = load;
$('hint').onclick = () => getHint();
$('topic').onchange = () => {
  const topic = $('topic').value;
  go(topic ? { stage: train.stage, topic } : { stage: train.stage }, { replace: true });
};
$('test-form').onsubmit = (/** @type {Event} */ event) => {
  event.preventDefault();
  go({ mode: 'test', stage: $('test-stage').value });
};
document.addEventListener('click', (event) => {
  if (/** @type {HTMLElement} */ (event.target).closest('[data-leave]'))
    leave(train.mode === 'today' || train.stage === MINE ? {} : { stage: train.stage });
});

$('solution').onclick = () => {
  if (!train.puzzle || train.busy || train.finished || train.mode === 'test') return;
  if (train.viewStep >= 0) {
    feedback('Bấm “Trở lại thế hiện tại” trước khi xem lời giải.');
    return;
  }
  if (train.puzzle.kind === 'mistake') {
    getHint(true);
    return;
  }
  markAssisted();
  if (train.puzzle.kind === 'quiz') {
    $('explanation-wrap').hidden = false;
    feedback(`Đáp án: ${train.puzzle.choices[train.puzzle.answer]}`);
    draw();
  } else {
    train.autoPlay = true;
    getHint(true);
  }
};

$('puzzle-pass').onclick = () => play(-1);

$('inspect').onchange = () => {
  if ($('inspect').checked) markAssisted();
  else train.selected = -1;
  draw();
};

/** Puts the cards from the reader's own games in the bank, in front of the course. */
function addMistakes() {
  train.bank = [
    ...loadMistakes().map(mistakePuzzle),
    ...train.bank.filter((p) => p.kind !== 'mistake'),
  ];
}

setupBackup({
  exportButton: $('backup-export'),
  importInput: $('backup-import'),
  status: $('backup-status'),
  getStudy: () => train.study,
  getBankIds: () => train.bank.map((p) => p.id),
  onImport: (result) => {
    addMistakes();
    train.study = result.study;
    train.storageWritable = train.storageAvailable = true;
    save();
    showHome();
  },
});

setupJournalForm({
  form: $('game-form'),
  noteInput: $('game-note'),
  urlInput: $('game-url'),
  status: $('journal-status'),
  onAdd: ({ date, url, note }) => {
    train.study.games.push({ date, url, note, stage: train.stage });
    train.study.games = train.study.games.slice(-100);
    save();
    journal();
    return train.storageAvailable;
  },
});

try {
  const responses = await Promise.all([
    fetch('./reading-bank.json'),
    fetch('./reading-more.json'),
    fetch('./board-bank.json'),
    fetch('./opening-bank.json'),
  ]);
  if (responses.some((r) => !r.ok)) throw Error('BANK');
  const [first, more, boards, openings] = await Promise.all(responses.map((r) => r.json()));
  train.bank = [...buildBank([...first, ...more]), ...boardCards([...boards, ...openings])];
  addMistakes();
  const loaded = loadStudy(
    KEY,
    train.bank.map((p) => p.id)
  );
  train.study = loaded.study;
  train.study.goal = loadCoach().today.cards;
  train.storageAvailable = loaded.available;
  train.storageWritable = loaded.writable;
  save();
  startRouting((params) => {
    stopSession();
    const known = (/** @type {string | null} */ id) => (stages.some((s) => s.id === id) ? id : ''),
      problem = train.bank.find((p) => p.id === params.get('problem')),
      mode = params.get('mode'),
      topic = params.get('topic') || '';
    if (mode === 'today') return openSession('today', { problem: problem?.id });
    if (mode === MINE) return openSession(MINE, { stage: MINE, problem: problem?.id });
    if (mode === 'review' || mode === 'test')
      return openSession(mode, { stage: known(params.get('stage')) || stages[0].id });
    if (problem)
      return openSession('practice', { stage: problem.stage, topic, problem: problem.id });
    if (known(params.get('stage'))) return showDeck(params.get('stage'), topic);
    showHome();
  });
} catch (error) {
  console.error(error);
  $('done-title').textContent = 'Chưa tải được bộ thẻ';
  $('test-result').textContent = 'Kiểm tra kết nối rồi tải lại trang. Tiến độ cũ được giữ nguyên.';
  $('done-primary').textContent = 'Tải lại trang';
  $('done-primary').setAttribute('href', './train.html');
  /** @type {HTMLElement} */ (document.querySelector('[data-screen="done"]')).hidden = false;
}
