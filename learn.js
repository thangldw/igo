// The "Học" part: the three decks of lesson cards, the enlarged card, lessons and the screen shown
// when a deck is complete. Which cards are face up follows from the saved lesson progress.
import { lessons, levels } from './lessons.js';
import { deckBlurb, lessonNotes } from './lesson-notes.js';
import { faceDown, faceUp, tint } from './cards.js';
import { loadLessonId, loadProgress, saveLessonId, saveProgress } from './lesson-storage.js';
import { openLesson } from './lesson-screen.js';
import { positionSvg, kuroSvg, setGrowth } from './stone-art.js';
import { GROWTH, growthStage } from './growth.js';
import { inviteHtml } from './support.js';
import { track } from './metrics.js';
import { bump, loadCoach, skipBasics } from './coach-store.js';
import { nextStep, renderCoach } from './coach-view.js';
import { show } from './screens.js';

const $ = (/** @type {string} */ id) => /** @type {any} */ (document.getElementById(id));
const done = loadProgress(lessons);
const isDone = (/** @type {string} */ id) => done.includes(id);
const deckOf = (/** @type {string} */ level) => lessons.filter((l) => l.level === level);
export const deckComplete = (/** @type {string} */ level) =>
  deckOf(level).every((l) => isDone(l.id));
const stage = () => growthStage(done, lessons);
setGrowth(stage());
/** @type {{ close: () => void } | null} */
let open = null;

/** @param {any} lesson */
const picture = (lesson) =>
  positionSvg({ size: 5, setup: lesson.kind === 'place' ? [[12, 1]] : lesson.setup });
/** @param {any} lesson @param {string} [cls] */
const cardOf = (lesson, cls) =>
  faceUp({
    tint: tint(lessons.indexOf(lesson)),
    picture: picture(lesson),
    title: lesson.title,
    line: lessonNotes[lesson.id].rule,
    cls,
  });

/** The card to turn next: the lesson left unfinished, else the first one still face down. */
function nextLesson() {
  const { left } = loadCoach();
  return left.find((l) => l.id === loadLessonId()) || left[0] || lessons.find((l) => !isDone(l.id));
}

export function showHome() {
  open?.close();
  open = null;
  const next = nextLesson(),
    count = done.length;
  const coach = renderCoach(),
    todo = nextStep(coach, next?.id),
    begun = count > 0 || coach.state.knows || coach.sessions > 0;
  $('home-title').textContent = !begun
    ? 'Giải một thế cờ, lật một thẻ'
    : todo
      ? `Buổi ${coach.sessions + 1}: còn ${coach.minutesLeft} phút`
      : `Xong buổi ${coach.sessions + 1} rồi!`;
  $('home-lead').textContent = !begun
    ? 'Mỗi thẻ giữ một thế cờ và một câu để nhớ. Chưa biết gì về cờ vây cũng chơi được.'
    : todo
      ? `Bạn đã lật ${count} trong ${lessons.length} thẻ bài học.${GROWTH[stage()].next ? ` Đủ thêm một bộ, Kuro sẽ ${GROWTH[stage()].next}.` : ''}`
      : 'Nghỉ được rồi. Học đều mỗi ngày một chút nhớ lâu hơn học dồn.';
  renderFan();
  const start = $('home-start');
  start.textContent = !begun ? 'Lật thẻ đầu tiên' : todo ? todo.label : 'Luyện thêm vài thẻ';
  start.setAttribute('href', todo ? todo.href : './train.html');
  $('home-skip').hidden = begun;
  $('decks').innerHTML = levels
    .map((level) => {
      const deck = deckOf(level.id),
        turned = deck.filter((l) => isDone(l.id)).length;
      const items = deck
        .map((l, i) => {
          if (isDone(l.id))
            return `<li><button class="spot" type="button" data-card="${l.id}" aria-label="Thẻ ${i + 1}: ${l.title}, đã lật">${cardOf(l)}</button></li>`;
          const isNext = l === next;
          return `<li><a class="spot" href="?lesson=${l.id}" aria-label="Thẻ ${i + 1}: ${l.title}, ${isNext ? 'lật thẻ này' : 'chưa lật'}">${faceDown({ picture: isNext ? kuroSvg('cheer') : `${picture(l)}<i class="no">${i + 1}</i>`, title: l.title, line: isNext ? 'Lật thẻ này' : '', cls: isNext ? 'next' : '' })}</a></li>`;
        })
        .join('');
      return `<section class="deck-block" id="deck-${level.id}" tabindex="-1"><div class="deck-head"><h2>Bộ ${level.name}</h2><p>${deckBlurb[level.id]} Đã lật ${turned} trên ${deck.length}.</p></div><ol class="deck">${items}</ol></section>`;
    })
    .join('');
  document.title = 'Igo: học cờ vây qua từng thẻ bài';
  show('home');
}

/** Opens a solved card enlarged, with its explanation. @param {string} id */
function showCard(id) {
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) return;
  const dialog = /** @type {HTMLDialogElement} */ ($('card-dialog'));
  $('card-big').innerHTML = cardOf(lesson, 'big');
  $('card-text').textContent = lesson.tip;
  $('card-more').textContent = lesson.success || lesson.description;
  $('card-replay').setAttribute('href', `?lesson=${lesson.id}`);
  dialog.showModal();
}

/** @param {string} id @returns {boolean} false when there is no such lesson */
export function showLesson(id) {
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) return false;
  open?.close();
  saveLessonId(lesson.id);
  const deck = deckOf(lesson.level),
    next = deck[deck.indexOf(lesson) + 1];
  open = openLesson($('lesson'), lesson, {
    deck,
    isDone,
    card: cardOf(lesson),
    nextHref: next ? `?lesson=${next.id}` : `?deck=${lesson.level}`,
    nextLabel: next ? 'Thẻ tiếp theo' : 'Xong bộ thẻ này',
    onSolved: () => {
      const deckBefore = deckComplete(lesson.level);
      if (!isDone(lesson.id)) {
        bump('lessonsDone'); // before the lesson is stored: today's targets count it as still to do
        done.push(lesson.id);
        saveProgress(done);
        setGrowth(stage());
      }
      track('lesson_done', { lesson: lesson.id });
      if (!deckBefore && deckComplete(lesson.level)) track('deck_done', { deck: lesson.level });
    },
  });
  document.title = `${lesson.title} | Igo`;
  show('lesson');
  return true;
}

/** @param {string} id @returns {boolean} false when the deck does not exist or is not complete */
export function showDeckDone(id) {
  const at = levels.findIndex((l) => l.id === id);
  if (at < 0) return false;
  open?.close();
  open = null;
  const missing = deckOf(id).filter((l) => !isDone(l.id)),
    following = levels[at + 1];
  $('deck-title').textContent = missing.length
    ? `Bộ ${levels[at].name} còn ${missing.length} thẻ`
    : `Đủ bộ ${levels[at].name}!`;
  $('deck-text').textContent = missing.length
    ? 'Lật nốt các thẻ còn lại, hoặc thử một ván luôn cũng được.'
    : at === 0
      ? 'Bạn đã biết đặt quân, đếm khí, bắt quân, cứu quân và vây đất. Vậy là đủ cho ván đầu tiên.'
      : 'Giờ là lúc thử những gì vừa học trong một ván thật.';
  if (!missing.length) $('deck-text').textContent += ` Kuro của bạn ${GROWTH[stage()].now}!`;
  $('deck-face').innerHTML = kuroSvg('cheer');
  const on = $('deck-next');
  on.textContent = missing.length
    ? `Lật thẻ: ${missing[0].title}`
    : following
      ? `Sang bộ ${following.name}`
      : 'Sang phần luyện tập';
  on.setAttribute(
    'href',
    missing.length
      ? `?lesson=${missing[0].id}`
      : following
        ? `?lesson=${(deckOf(following.id).find((l) => !isDone(l.id)) || deckOf(following.id)[0]).id}`
        : './train.html'
  );
  $('deck-invite').innerHTML = missing.length ? '' : inviteHtml();
  document.title = `Bộ ${levels[at].name} | Igo`;
  show('deck-done');
  return true;
}

function renderFan() {
  $('fan').innerHTML =
    cardOf(lessons[2]) +
    cardOf(lessons[4]) +
    faceUp({
      tint: tint(0),
      picture: kuroSvg('cheer'),
      title: 'Kuro',
      line: GROWTH[stage()].now.replace(/^./, (c) => c.toUpperCase()),
    });
}

export function initLearn() {
  $('decks').addEventListener('click', (/** @type {MouseEvent} */ event) => {
    const card = /** @type {HTMLElement} */ (event.target).closest('[data-card]');
    if (card) showCard(/** @type {HTMLElement} */ (card).dataset.card);
  });
  $('home-skip').onclick = () => {
    skipBasics();
    showHome();
    $('deck-intermediate').scrollIntoView({ block: 'start' });
    $('deck-intermediate').focus({ preventScroll: true });
  };
  const dialog = /** @type {HTMLDialogElement} */ ($('card-dialog'));
  $('card-close').onclick = () => dialog.close();
  dialog.addEventListener('dismiss', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}
