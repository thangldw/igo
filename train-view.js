// Presentational helpers for the training page. They receive data and callbacks as arguments
// and hold no page state, so they can be tested without a browser where they are pure.
import { faceDown, faceUp, tint } from './cards.js';
import { positionSvg } from './stone-art.js';

export const STAGE_LABELS = /** @type {Record<string, string>} */ ({
  foundation: 'Nền tảng',
  tactics: 'Nối, cắt và bắt quân',
  reading: 'Sống/chết và đọc trước',
  strategy: 'Kế hoạch và cuối ván',
  dan: 'Đọc sâu',
  dan2: 'Tính điểm và tranh ko',
  dan3: 'Quyết định trên cả bàn',
});
/**
 * Fisher-Yates shuffle returning a copy.
 * @template T
 * @param {T[]} items @param {() => number} [random]
 */
export function shuffle(items, random = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Message under the stage list describing whether progress can be saved.
 * @param {{ writable: boolean, available: boolean }} state
 */
export function storageStatusText({ writable, available }) {
  if (!writable)
    return 'Tiến độ cũ không tương thích; chưa ghi đè. Phiên này chỉ lưu trong bộ nhớ.';
  return available
    ? 'Lưu trên trình duyệt này.'
    : 'Không lưu được tiến độ tại máy. Giữ tab mở để tiếp tục phiên này.';
}

/**
 * Summary shown after a 10-question test.
 * @param {{ correct: boolean, ms: number }[]} results @param {number} total
 */
export function testResultText(results, total) {
  const correct = results.filter((r) => r.correct).length;
  const seconds = Math.round(
    results.reduce((t, r) => t + r.ms, 0) / Math.max(results.length, 1) / 1000
  );
  const advice =
    correct >= 8
      ? 'Bạn có thể sang bộ thẻ tiếp theo, hoặc kiểm tra lại với 10 bài khác.'
      : 'Hãy ôn các bài sai trước khi kiểm tra lại.';
  return `Đúng ${correct}/${total} bài ở lần thử đầu, trung bình ${seconds} giây/bài. ${advice}`;
}

/** Heading shown when the current mode/filter yields no problems. @param {string} mode */
export function emptyQueueTitle(mode) {
  if (mode === 'review') return 'Chưa có thẻ nào cần ôn';
  if (mode === 'today') return 'Xong kế hoạch hôm nay!';
  return 'Hết thẻ trong bộ này';
}

/** How-to-practise tip for the guide panel. @param {{ kind: string, goal?: string, points?: number[], area?: string }} puzzle */
export function tipText(puzzle) {
  if (puzzle.kind === 'mistake')
    return 'App chấm đúng những nước KataGo cho là tốt gần như nhau. Nước khác có thể vẫn chơi được, chỉ là máy đánh giá thấp hơn.';
  if (puzzle.points)
    return puzzle.area === 'end'
      ? 'Đếm xem mỗi nước thêm được mấy điểm cho Đen và bớt mấy điểm của Trắng. Đừng quên xem Trắng đáp thế nào.'
      : 'Xem nhóm nào đang yếu trước. Nếu không có gì gấp, tìm chỗ rộng nhất trên bàn. Đáp án là nước KataGo đánh giá cao nhất trong ba nước, không hẳn là nước hay nhất trên bàn.';
  if (puzzle.kind !== 'reading')
    return 'Chỉ dùng các điều kiện trong đề để chọn đáp án. Nếu có hình bàn 19×19, đó là hình minh họa cho tình huống, không phải lời giải đã được AI kiểm tra.';
  return puzzle.goal === 'eyes'
    ? 'Tìm cách chia khoảng trống thành hai mắt thật cho nhóm có dấu tam giác. Các quân bảo vệ hai mắt phải thuộc cùng nhóm. App kiểm tra các cách Trắng đáp.'
    : 'Bắt nhóm có dấu tam giác trước khi hết lượt. App kiểm tra các cách Trắng đáp; bạn có thể dùng bất kỳ nước nào vẫn bảo đảm đạt mục tiêu.';
}

/**
 * Lists the answer buttons of a multiple-choice puzzle, shuffled unless they stand for marked points.
 * @param {HTMLElement} box @param {string[]} choices
 * @param {(choice: number, button: HTMLButtonElement) => void} onPick
 * @param {boolean} [mix]
 */
export function renderChoices(box, choices, onPick, mix = true) {
  const list = choices.map((text, i) => ({ text, i }));
  box.replaceChildren(
    ...(mix ? shuffle(list) : list).map(({ text, i }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.onclick = () => onPick(i, button);
      return button;
    })
  );
}

/** The task in one breath. Reading puzzles keep their full rules under "Thêm". @param {any} puzzle */
export function taskText(puzzle) {
  if (puzzle.kind !== 'reading') return puzzle.prompt;
  const moves = Math.ceil(puzzle.depth / 2),
    within = moves === 1 ? 'bằng một nước' : `trong ${moves} nước của bạn`;
  return puzzle.goal === 'eyes'
    ? `Bạn cầm Đen, đi trước. Tạo hai mắt thật cho nhóm có dấu tam giác ${within}.`
    : `Bạn cầm Đen, đi trước. Bắt nhóm trắng có dấu tam giác ${within}.`;
}

/**
 * What a card shows about past work: face down, solved with help, solved alone, or solved alone on
 * two or more days. Whether it is due for review is a separate flag.
 * @param {import('./study-state.js').PuzzleRecord | undefined} record
 * @returns {'new' | 'solved' | 'clean' | 'retained'}
 */
export function cardState(record) {
  if (!record?.solves) return 'new';
  if (record.streak >= 2) return 'retained';
  return record.clean > 0 ? 'clean' : 'solved';
}
const STATE = /** @type {Record<string, { mark: string, text: string, cls: string }>} */ ({
  solved: { mark: '✓', text: 'Đã giải', cls: '' },
  clean: { mark: '✓', text: 'Tự giải', cls: 'gold' },
  retained: { mark: '★', text: 'Nhớ lâu', cls: 'gold' },
});

/**
 * A training card, face down until its puzzle is solved.
 * @param {any} puzzle @param {import('./study-state.js').PuzzleRecord | undefined} record
 * @param {{ number?: number | string, due?: boolean }} [options]
 */
export function puzzleCard(puzzle, record, { number = '', due = false } = {}) {
  const state = cardState(record),
    review = due ? ', cần ôn' : '';
  if (state === 'new')
    return faceDown({
      picture: `${positionSvg(puzzle)}<i class="no">${number}</i>`,
      title: puzzle.title,
      line: due ? 'Cần thử lại' : '',
      cls: due ? 'due' : '',
    });
  const { mark, text, cls } = STATE[state];
  return faceUp({
    tint: tint(puzzle.topic.length),
    picture: positionSvg(puzzle),
    title: puzzle.title,
    line: text + review,
    mark: due ? '↻' : mark,
    cls: `${cls} ${due ? 'due' : ''}`,
  });
}

/**
 * Turn indicator under the training board.
 * @param {{ viewStep: number, finished: boolean, mode: string, wrong: number, busy: boolean, reading: boolean, marked?: boolean }} s
 */
export function turnStatusText({ viewStep, finished, mode, wrong, busy, reading, marked }) {
  if (viewStep >= 0) return `Xem lại lượt ${viewStep} · không đặt quân ở thế này`;
  if (finished) return mode === 'test' && wrong ? '× Bài chưa đúng' : '✓ Bài đã kết thúc';
  if (busy) return 'Đang kiểm tra các cách đáp…';
  if (marked) return 'Chạm một chữ trên bàn hoặc nút bên dưới';
  return reading ? 'Đen đi' : 'Chọn câu trả lời bên dưới';
}

/**
 * Remaining-moves line for reading puzzles; diagram-only puzzles say so.
 * @param {{ reading: boolean, hasBoard: boolean, depth: number, viewStep: number, remaining: number }} s
 */
export function depthStatusText({ reading, hasBoard, depth, viewStep, remaining }) {
  if (reading)
    return `Còn ${Math.max(viewStep >= 0 ? depth - viewStep : remaining, 0)} lượt cả hai bên`;
  return hasBoard ? 'Sơ đồ minh họa' : '';
}

/**
 * Attempt summary: mistakes and whether help was used.
 * @param {{ wrong: number, assisted: boolean, mode: string }} s
 */
export function attemptStatusText({ wrong, assisted, mode }) {
  const help = assisted
    ? 'Đã dùng gợi ý'
    : mode === 'test'
      ? 'Kiểm tra không gợi ý'
      : 'Chưa dùng gợi ý';
  return `${wrong ? `${wrong} lần sai. ` : ''}${help}.`;
}
