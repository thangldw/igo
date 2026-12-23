// Short words around the 18 lessons: what Kuro says when a lesson opens (`say`), the cheer when it
// is solved (`praise`) and the one line kept on the card (`rule`). The lessons themselves, their
// positions and answers live in lessons.js. Advanced lessons rest on assumptions stated in the
// task, so `say` keeps every one of them; without `say` the full description is shown.

/** @type {Record<string, { say?: string, praise?: string, rule: string }>} */
export const lessonNotes = {
  'beginner-0': {
    say: 'Chạm vào một chỗ hai đường cắt nhau để đặt quân.',
    praise: 'Nước đầu tiên của bạn!',
    rule: 'Quân đứng ở giao điểm và không di chuyển.',
  },
  'beginner-1': {
    say: 'Mình thở qua các điểm trống sát bên, gọi là khí. Chạm vào từng khí của mình nhé!',
    praise: 'Đúng, 4 khí!',
    rule: 'Khí là điểm trống sát bên. Chéo không tính.',
  },
  'beginner-2': {
    say: 'Quân trắng chỉ còn một khí. Lấp khí đó để bắt nó.',
    praise: 'Bắt được rồi!',
    rule: 'Hết khí thì bị bắt.',
  },
  'beginner-3': {
    say: 'Hai quân trắng nắm tay nhau nên dùng chung khí. Tìm khí cuối cùng để bắt cả hai.',
    praise: 'Bắt cả nhóm!',
    rule: 'Quân nối nhau thì dùng chung khí.',
  },
  'beginner-4': {
    say: 'Ôi, mình chỉ còn một khí! Đặt thêm một quân nối vào để cứu mình.',
    praise: 'Phù, thoát rồi!',
    rule: 'Còn một khí là atari. Nối ra để cứu.',
  },
  'beginner-5': {
    say: 'Quân đen bao kín vùng trống ở giữa. Vùng đó có mấy điểm?',
    praise: 'Đúng, 1 điểm đất!',
    rule: 'Mỗi điểm trống vây kín là một điểm đất.',
  },
  'intermediate-0': {
    say: 'Hai quân đen còn hở một điểm ở giữa. Đặt quân vào đó để nối chúng thành một nhóm.',
    praise: 'Nắm tay nhau rồi, giờ là một nhóm!',
    rule: 'Nối để dùng chung khí.',
  },
  'intermediate-1': {
    say: 'Hai quân trắng sắp nối được với nhau. Chiếm điểm nối để cắt chúng.',
    rule: 'Chiếm điểm nối là cắt được.',
  },
  'intermediate-2': {
    say: 'Đặt một quân đen để cả hai nhóm trắng cùng chỉ còn một khí. Chạm quân trắng để đếm khí.',
    rule: 'Một nước, hai nhóm cùng atari.',
  },
  'intermediate-3': {
    say: 'Đen có ba điểm trống ở góc trên trái. Đặt quân để chia chỗ đó thành hai mắt riêng.',
    praise: 'Đủ hai mắt, cả nhóm ngủ ngon!',
    rule: 'Hai mắt riêng thì không bị bắt.',
  },
  'intermediate-4': {
    say: 'Ba quân đen này là một nhóm. Nhóm có bao nhiêu khí khác nhau?',
    rule: 'Mỗi khí chỉ đếm một lần.',
  },
  'intermediate-5': {
    say: 'Đen vừa bắt một quân bằng nước C3. Trắng muốn bắt lại ngay ở C4, đưa bàn cờ về đúng thế cũ; có được không?',
    praise: 'Đúng, Trắng chưa được giành lại ngay!',
    rule: 'Không được lặp lại thế bàn cũ.',
  },
  'advanced-0': {
    say: 'Hy sinh một quân ở góc trên phải; khi Trắng bắt quân đó, hãy bắt ngược lại. Đây là biến minh họa: Trắng không bắt buộc đáp như vậy.',
    rule: 'Mất một quân để bắt lại nhiều hơn.',
  },
  'advanced-1': {
    say: 'Tạo atari kép. Trắng trong biến này cứu quân bên trái, còn bạn bắt nhóm kia. Đây chỉ là một biến cụ thể, Trắng vẫn có lựa chọn khác.',
    rule: 'Đối thủ đáp xong, đọc lại khí.',
  },
  'advanced-2': {
    say: 'Quân trắng B5 có hai khí. Chọn A5 hoặc C5 để ép, đọc nước đáp rồi bắt. Nếu Trắng không thể nối, biến sẽ cho Trắng đi nơi khác.',
    rule: 'Gần biên thì ít đường thoát.',
  },
  'advanced-3': { rule: 'Đe dọa ko phải lớn hơn giá trị ko.' },
  'advanced-4': { rule: 'Seki: sống chung, không cần hai mắt.' },
  'advanced-5': { rule: 'Tính cả chuỗi nước, không chỉ nước đầu.' },
};

/** What Kuro says when the lesson opens. @param {any} lesson */
export const openingLine = (lesson) => lessonNotes[lesson.id].say || lesson.description;

/** One line about each deck of lessons. */
export const deckBlurb = /** @type {Record<string, string>} */ ({
  beginner: 'Học luật, chưa cần biết gì.',
  intermediate: 'Nối, cắt và giữ quân sống.',
  advanced: 'Nghĩ trước vài nước.',
});
