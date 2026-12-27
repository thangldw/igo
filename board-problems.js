// Turns board-bank.json and opening-bank.json into cards: a whole board with a few marked points, one of them clearly best.
// The points carry letters, so the text stays right when the board is turned or mirrored.
export const LETTERS = 'ABCDEF';

/**
 * @typedef {{ id: string, area: 'opening' | 'middle' | 'end', theme?: string, size: number,
 *   setup: number[][], last?: number, points: number[], values: number[], answer: number }} BoardProblem
 */
const TITLE = { opening: 'Khai cuộc', middle: 'Trung bàn', end: 'Quan tử' };

/** Why such a move matters, from what it does on the board. @type {Record<string, string>} */
const THEME = {
  capture: 'Nước này bắt quân ngay, nên các nhóm Đen quanh đó cũng nhẹ gánh hơn.',
  save: 'Nước này nối vào một nhóm Đen đang ít khí. Lo cho nhóm yếu thường gấp hơn đi chiếm đất.',
  atari: 'Nước này ép vào một nhóm Trắng đang ít khí, nên Trắng khó bỏ mặc.',
  contact: 'Hai bên đang chạm nhau ở đây. Chỗ đang tranh chấp thường gấp hơn chỗ rộng ở xa.',
  corner: 'Góc này còn trống. Ở góc, hai cạnh bàn làm sẵn hàng rào nên dễ có đất nhất.',
  big: 'Đây là chỗ còn rộng. Khi không có nhóm nào gấp, hãy đi vào chỗ rộng nhất.',
};

/** Composed openings that show one principle each. @type {Record<string, string>} */
const PRINCIPLE = {
  empty:
    'Một góc còn trống. Ở góc, hai cạnh bàn làm sẵn hàng rào nên cần ít quân nhất để có đất. Thứ tự quen thuộc là góc, rồi biên, rồi mới tới giữa.',
  invasion:
    'Trắng vừa chui vào góc, ngay dưới quân sao của bạn. Chặn ngay thì Trắng chỉ sống nhỏ trong góc, còn bạn được bức tường nhìn ra ngoài. Bỏ đi nơi khác thì Trắng dễ dàng bò ra.',
  answer:
    'Trắng vừa áp sát góc của bạn. Đáp lại ở góc này giữ được cả đất lẫn chỗ dựa cho quân của bạn. Hai nước kia ở xa và nhận được ít hơn.',
  approach:
    'Góc nào cũng đã có quân. Việc lớn tiếp theo thường là củng cố góc của mình hoặc áp sát góc của Trắng. Ra biên hay vào giữa có thể chờ.',
  low: 'Khi mở ra biên, hãy đi ở đường thứ 3 hoặc thứ 4. Đường thứ 2 quá thấp: tốn một nước mà được rất ít đất, lại khó phát triển ra giữa.',
};

/** @param {BoardProblem} p */
const stageOf = (p) =>
  p.theme === 'empty' || p.theme === 'invasion' || p.theme === 'low'
    ? 'tactics'
    : p.area === 'opening'
      ? p.size === 13
        ? 'tactics'
        : 'reading'
      : p.area === 'middle'
        ? p.size === 13
          ? 'reading'
          : 'strategy'
        : p.size === 6
          ? 'tactics'
          : 'strategy';

/** @param {number} v Black's margin */
const result = (v) => (v === 0 ? 'hòa' : `${v > 0 ? 'Đen' : 'Trắng'} hơn ${Math.abs(v)}`);

/** @param {BoardProblem[]} list */
export function boardCards(list) {
  /** @type {Record<string, number>} */
  const count = {};
  return list.map((p) => {
    const best = LETTERS[p.answer],
      end = p.area === 'end',
      principle = PRINCIPLE[p.theme || ''],
      each = p.values.map((v, i) => `${LETTERS[i]}: ${end ? result(v) : `${v}%`}`).join('; ');
    count[p.area] = (count[p.area] || 0) + 1;
    return {
      ...p,
      kind: 'quiz',
      source: 'board',
      stage: stageOf(p),
      topic: p.area === 'middle' ? 'Toàn bàn' : TITLE[p.area],
      title: `${TITLE[p.area]} · ${count[p.area]}`,
      prompt: end
        ? 'Bạn cầm Đen, đi trước. Nước nào cho Đen kết quả cuối ván tốt nhất?'
        : principle
          ? 'Ván mới bắt đầu, đến lượt Đen. Nước nào đáng đi nhất?'
          : 'Bạn cầm Đen, đến lượt bạn. Nước nào tốt hơn hẳn hai nước kia?',
      choices: p.points.map((_, i) => LETTERS[i]),
      explanation: end
        ? `Chọn ${best}. Nếu sau đó hai bên đều đi tốt nhất đến hết ván: ${each} (đếm diện tích, chưa tính komi). App đã thử hết các cách đi.`
        : `Chọn ${best}. ${principle || THEME[p.theme || 'big']}\n\nCơ hội thắng của Đen sau từng nước, theo KataGo đọc thử: ${each}. Đây là ước lượng của máy, không phải lời giải tuyệt đối.`,
    };
  });
}
