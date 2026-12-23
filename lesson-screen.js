// One lesson: board, Kuro's line, answers and the card won at the end.
import { empty, group, move } from './engine.js';
import { colorName, coordinate, createPoint, appendEdgeLabels } from './board-view.js';
import { lessonNotes, openingLine } from './lesson-notes.js';
import { renderTerms } from './terms.js';
import { ACTS, hands, moodOf } from './acting.js';
import { handsSvg, stoneSvg, kuroSvg } from './stone-art.js';

const N = 5;
const CENTRE = 12;

/**
 * Renders `lesson` into `root` and lets the reader solve it.
 * @param {HTMLElement} root
 * @param {any} lesson
 * @param {{ deck: any[], isDone: (id: string) => boolean, card: string, nextHref: string, nextLabel: string,
 *   onSolved: () => void }} options `onSolved` runs once per opening, when the position is solved
 * @returns {{ close: () => void }} call `close` when leaving, so a pending white reply is dropped
 */
export function openLesson(root, lesson, options) {
  const at = options.deck.indexOf(lesson),
    beginner = lesson.level === 'beginner',
    counting = lesson.kind === 'count',
    hasBoard = !(lesson.kind === 'quiz' && !lesson.setup.length),
    notes = lessonNotes[lesson.id],
    act = ACTS[lesson.id],
    faces = beginner || Boolean(act);
  /** @type {number[]} */
  let board = [];
  /** @type {string[]} */
  let history = [];
  /** @type {number[][]} */
  let lines = [];
  /** @type {number[]} */
  let found = [];
  /** @type {number[]} */
  let shown = [];
  let step = 0,
    last = -1,
    hint = -1,
    solved = false,
    busy = false,
    epoch = 0;

  root.innerHTML = `<div class="bar"><button class="close" type="button" data-leave aria-label="Đóng, về bộ thẻ">✕</button>
      <ol class="chain" aria-label="Thẻ ${at + 1} trong ${options.deck.length}">${options.deck
        .map(
          (l) =>
            `<li class="${options.isDone(l.id) ? 'done' : ''} ${l === lesson ? 'now' : ''}"></li>`
        )
        .join('')}</ol>
      <button class="quiet" id="lesson-hint" type="button">Gợi ý</button></div>
    <div class="play ${hasBoard ? '' : 'no-board'}">
      <div class="intro"><h1 id="lesson-title"></h1><div class="talk"><span id="lesson-face"></span><p class="say" id="lesson-say" role="status"></p></div></div>
      ${hasBoard ? '<div class="goban friendly" id="lesson-board" role="group" aria-label="Bàn cờ 5×5"></div>' : ''}
      <div class="under"><div id="lesson-answers" class="answers"></div><div id="lesson-after"></div>
      <details id="lesson-terms" class="terms"></details></div></div>`;
  const $ = (/** @type {string} */ id) => /** @type {any} */ (root.querySelector(`#lesson-${id}`));
  const box = $('board');
  $('title').textContent = lesson.title;
  renderTerms($('terms'), [lesson.title, lesson.description, lesson.tip].join(' '));
  if (box) box.style.setProperty('--n', String(N));

  /** @param {string} text @param {import('./stone-art.js').Mood} [mood] */
  const talk = (text, mood = 'happy') => {
    $('say').textContent = text;
    $('face').innerHTML = kuroSvg(mood, mood === 'worry' ? 'shake' : '');
  };
  const goals = () =>
    lesson.kind === 'sequence'
      ? lines.map((line) => line[step])
      : counting
        ? group(board, CENTRE, N).liberties.filter((p) => !found.includes(p))
        : [lesson.target ?? CENTRE];

  function draw() {
    if (!box) return;
    const focused = [...box.children].indexOf(document.activeElement);
    box.replaceChildren(
      ...board.map((color, i) => {
        const counted = found.indexOf(i);
        const button = createPoint(i, N);
        const mood = faces && color ? moodOf(board, i, N, { act, solved }) : 'plain';
        const cls =
          `${i === last ? 'placed' : ''} ${counting && !solved ? 'breathing' : ''}`.trim();
        button.innerHTML =
          (color
            ? stoneSvg(color, mood, cls) +
              (faces
                ? hands(board, i, N)
                    .map((way) => handsSvg(color, way))
                    .join('')
                : '')
            : '<span class="ghost"></span>') +
          (counted >= 0
            ? `<span class="count">${counted + 1}</span>`
            : shown.includes(i)
              ? '<span class="count"></span>'
              : '') +
          (i === hint ? '<span class="ring"></span>' : '');
        button.classList.toggle('hinted', i === hint);
        button.setAttribute(
          'aria-label',
          `${coordinate(i, N)}: ${colorName(color)}${counted >= 0 || shown.includes(i) ? ', khí' : ''}`
        );
        if (!beginner) appendEdgeLabels(button, i, N);
        button.onclick = () => tap(i);
        return button;
      })
    );
    if (focused >= 0) box.children[focused].focus();
  }

  function reset() {
    epoch++;
    board = empty(N);
    for (const [p, c] of lesson.setup || []) board[p] = c;
    history = [board.join('')];
    lines = lesson.lines || [];
    found = [];
    shown = [];
    step = 0;
    last = hint = -1;
    solved = busy = false;
    $('after').replaceChildren();
    $('hint').hidden = false;
    renderChoices();
    talk(openingLine(lesson), lesson.kind === 'save' ? 'worry' : 'happy');
    draw();
  }

  function win() {
    solved = true;
    hint = -1;
    shown = [];
    options.onSolved();
    draw();
    talk(notes.praise || 'Chính xác!', act === 'eyes' ? 'sleep' : 'cheer');
    root.querySelectorAll('.chain li')[at].classList.add('done');
    $('answers').replaceChildren();
    $('hint').hidden = true;
    $('after').innerHTML =
      `<div class="won"><div class="flip">${options.card}</div><div><h2>Bạn vừa lật một thẻ</h2><p id="lesson-why"></p><p id="lesson-tip"></p></div>
      <a class="btn" id="lesson-next" href="${options.nextHref}">${options.nextLabel}</a><button class="quiet" id="lesson-again" type="button">Chơi lại thế này</button></div>`;
    $('why').textContent = beginner ? '' : lesson.success || '';
    $('why').hidden = !$('why').textContent;
    $('tip').textContent = lesson.tip;
    $('again').onclick = () => {
      reset();
      scrollTo(0, 0);
    };
    $('next').focus({ preventScroll: true });
    $('next').scrollIntoView({ block: 'nearest' });
  }

  /** @param {number} i */
  function countLiberty(i) {
    const liberties = group(board, CENTRE, N).liberties;
    if (i === CENTRE) talk('Đây là mình! Tìm các điểm trống sát bên mình nhé.');
    else if (!liberties.includes(i)) {
      const diagonal =
        Math.abs((i % N) - (CENTRE % N)) === 1 &&
        Math.abs(Math.floor(i / N) - Math.floor(CENTRE / N)) === 1;
      talk(
        diagonal
          ? 'Chéo thì không tính là khí. Chỉ tính ngang và dọc thôi.'
          : 'Chỗ đó xa quá. Tìm điểm sát ngay bên mình.',
        'worry'
      );
    } else if (!found.includes(i)) {
      found.push(i);
      if (found.length === lesson.answer) return win();
      talk(`${found.length} rồi! Còn chỗ nào nữa không?`);
    }
    draw();
  }

  function whiteReplies() {
    busy = true;
    draw();
    talk('Trắng đang đáp lại…');
    const now = epoch;
    setTimeout(() => {
      if (now !== epoch) return;
      const point = lines[0][step],
        reply = move(board, point, 2, N, history);
      lines = lines.filter((line) => line[step] === point);
      board = reply.board;
      history.push(board.join(''));
      last = point;
      step++;
      busy = false;
      draw();
      talk(
        reply.captured
          ? `Trắng vừa bắt ${reply.captured} quân. Giờ đến bạn!`
          : 'Trắng đã đáp. Giờ đến bạn!'
      );
    }, 600);
  }

  /** @param {number} i */
  function tap(i) {
    if (solved || busy) return;
    hint = -1;
    shown = [];
    if (counting) return countLiberty(i);
    if (board[i]) {
      shown = group(board, i, N).liberties;
      talk(`Nhóm ${colorName(board[i])} này còn ${shown.length} khí.`);
      return draw();
    }
    if (lesson.answer !== undefined) return talk('Bài này chọn đáp án bên dưới nhé.');
    const result = move(board, i, 1, N, history);
    if (result.error) return talk(result.error, 'worry');
    if (lesson.kind !== 'place' && !goals().includes(i)) {
      talk(
        beginner
          ? 'Chưa phải chỗ đó. Tìm khí cuối cùng nhé!'
          : 'Nước này hợp lệ nhưng chưa giải được bài. Thử chỗ khác nhé.',
        'worry'
      );
      return draw();
    }
    board = result.board;
    history.push(board.join(''));
    last = i;
    if (lesson.kind !== 'sequence') return win();
    lines = lines.filter((line) => line[step] === i);
    step++;
    if (step === lines[0].length) return win();
    whiteReplies();
  }

  function renderChoices() {
    $('answers').replaceChildren();
    if (lesson.answer === undefined || counting) return;
    /** @type {string[]} */
    const choices = lesson.choices || ['1 điểm', '2 điểm', '3 điểm', '4 điểm'];
    $('answers').classList.toggle('short', !lesson.choices);
    choices.forEach((label, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.onclick = () => {
        if ((lesson.choices ? i : i + 1) === lesson.answer) return win();
        button.disabled = true;
        button.classList.add('no');
        talk('Chưa đúng, thử lại nhé. Cần thì bấm Gợi ý.', 'worry');
      };
      $('answers').append(button);
    });
  }

  $('hint').onclick = () => {
    if (solved || busy) return;
    if (lesson.answer !== undefined && !counting)
      return talk(lesson.hint || 'Đếm các điểm trống nằm bên trong vòng quân đen.');
    hint = goals()[0];
    draw();
    talk(
      lesson.kind === 'place'
        ? 'Đặt đâu cũng được! Thử điểm giữa nhé.'
        : 'Thử nhìn vào chỗ có vòng tròn.'
    );
  };
  reset();
  return {
    close: () => {
      epoch++;
    },
  };
}
