import { test as base, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Shared site assets (/css, /js, /assets) live at the root of the owner's domain in production
// and are absent from the local server; stub them so real failures stand out.
const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(/\/(css|js|assets)\/|favicon\.ico/, (route) =>
      route.fulfill({
        status: 200,
        // Safari and Firefox refuse a stylesheet or script of another type.
        contentType: route.request().url().includes('/css/') ? 'text/css' : 'text/javascript',
        body: '',
      })
    );
    await use(page);
  },
});

const noErrors = (page) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
const store = async (page, items) => {
  await page.goto('/icon.svg');
  await page.evaluate((all) => {
    for (const [k, v] of Object.entries(all))
      localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }, items);
};
const read = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const game = (moves, extra = {}) => ({
  version: 1,
  size: 9,
  difficulty: 'easy',
  komi: 6.5,
  moves: moves.map((point, i) => ({ color: 1 + (i % 2), point })),
  ...extra,
});
/** Taps a point of a real game, confirming it where phones ask first. */
async function playAt(page, point) {
  await page.locator('#board button').nth(point).click();
  if (await page.locator('#confirm-point').isVisible())
    await page.locator('#confirm-point').click();
}

// ---- Học

test('a first stone is one tap away from the home page', async ({ page }) => {
  const errors = noErrors(page);
  await page.goto('/');
  await expect(page.locator('#decks .spot')).toHaveCount(18);
  await page.locator('#home-start').click();
  await page.locator('#lesson-board button').nth(12).click();
  await expect(page.locator('#lesson-say')).toHaveText('Nước đầu tiên của bạn!');
  expect(await read(page, 'igo-progress')).toEqual(['beginner-0']);
  expect(errors).toEqual([]);
});

test('all 18 lessons can be solved from the screen, deck by deck', async ({ page }) => {
  test.setTimeout(120000);
  const errors = noErrors(page);
  await page.goto('/');
  await page.locator('#home-start').click();
  for (let n = 1; n <= 18; n++) {
    const title = await page.locator('#lesson-title').textContent();
    for (let step = 0; step < 12 && !(await page.locator('#lesson-next').isVisible()); step++) {
      const answers = page.locator('#lesson-answers button:not(:disabled)');
      if (await answers.count()) {
        await answers.first().click();
        continue;
      }
      await page.locator('#lesson-hint').click();
      const hinted = page.locator('#lesson-board .hinted');
      if (await hinted.count()) await hinted.click();
      else await page.waitForTimeout(300); // White is still replying
    }
    await expect(page.locator('#lesson-next'), title).toBeVisible();
    await page.locator('#lesson-next').click();
    if (n % 6 === 0) {
      await expect(page.locator('#deck-title')).toContainText('Đủ bộ');
      await expect(page.locator('#deck-play')).toBeVisible();
      if (n < 18) await page.locator('#deck-next').click();
    }
  }
  expect(await read(page, 'igo-progress')).toHaveLength(18);
  await page.goto('/');
  await expect(page.locator('#decks [data-card]')).toHaveCount(18);
  expect(errors).toEqual([]);
});

test('progress saved by the old version shows as turned cards and is not rewritten', async ({
  page,
}) => {
  await store(page, { 'igo-progress': [0, 'beginner-1', 'bogus'] });
  await page.goto('/');
  await expect(page.locator('#decks [data-card]')).toHaveCount(2);
  expect(await read(page, 'igo-progress')).toEqual([0, 'beginner-1', 'bogus']);
  await page.locator('[data-card="beginner-1"]').click();
  await expect(page.locator('#card-dialog')).toBeVisible();
  await page.locator('#card-replay').click();
  await expect(page.locator('#card-dialog')).toBeHidden();
  await expect(page.locator('#lesson-title')).toHaveText('Đếm khí');
});

test('Back and the close button both return from a lesson to the cards', async ({ page }) => {
  const errors = noErrors(page);
  await page.goto('/');
  await page.locator('#decks a').nth(6).click();
  await expect(page.locator('#lesson-title')).toHaveText('Nối trước khi bị cắt');
  await page.goBack();
  await expect(page.locator('#home-title')).toBeVisible();
  await page.goForward();
  await expect(page.locator('#lesson-title')).toBeVisible();
  await page.locator('#lesson .close').click();
  await expect(page.locator('#home-title')).toBeVisible();
  // Opened from a link there is no page to go back to: closing still shows the cards.
  await page.goto('/?lesson=beginner-2');
  await page.locator('#lesson .close').click();
  await expect(page.locator('#home-title')).toBeVisible();
  // Leaving while White is about to reply must not finish or break anything.
  await page.goto('/?lesson=advanced-0');
  await page.locator('#lesson-board button').nth(4).click();
  await page.locator('#lesson .close').click();
  await page.waitForTimeout(800);
  expect(await read(page, 'igo-progress')).toBeNull();
  expect(errors).toEqual([]);
});

test('lessons still work when the browser blocks storage', async ({ page }) => {
  const errors = noErrors(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    })
  );
  await page.goto('/');
  await page.locator('#home-start').click();
  await page.locator('#lesson-board button').nth(3).click();
  await page.locator('#lesson-next').click();
  await expect(page.locator('#lesson-title')).toHaveText('Đếm khí');
  await page.goto('/review.html');
  await expect(page.locator('#sample')).toBeVisible();
  await page.goto('/train.html');
  await expect(page.locator('#today-start')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a lesson can be solved with the keyboard alone', async ({ page }) => {
  await page.goto('/?lesson=beginner-2');
  await page.locator('#lesson-board button').nth(17).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#lesson-next')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#lesson-title')).toHaveText('Bắt cả nhóm');
});

// ---- Luyện tập

test('the training page opens on today and walks through its cards', async ({ page }) => {
  const errors = noErrors(page);
  await page.goto('/train.html');
  await expect(page.locator('#today-title')).toHaveText('Hôm nay: 5 thẻ');
  await expect(page.locator('#today-cards .spot')).toHaveCount(5);
  await expect(page.locator('#stages li')).toHaveCount(7);
  await page.locator('#today-start').click();
  for (let i = 0; i < 5; i++) {
    if (await page.locator('#answers button').count())
      while (!(await page.locator('#won').isVisible()))
        await page.locator('#answers button:not(:disabled)').first().click();
    else {
      await page.locator('#puzzle-more summary').click();
      await page.locator('#solution').click();
    }
    await expect(page.locator('#won')).toBeVisible({ timeout: 20000 });
    await page.locator('#next').click();
  }
  await expect(page.locator('#done-title')).toBeVisible();
  await page.locator('#done-primary').click();
  await expect(page.locator('#today-title')).toHaveText('Đủ 5 thẻ hôm nay rồi!');
  expect(errors).toEqual([]);
});

test('a deck filters by topic, opens a card, and Back returns to the filtered deck', async ({
  page,
}) => {
  await page.goto('/train.html');
  await page.locator('#stages a').nth(3).click();
  const all = await page.locator('#deck .spot').count();
  expect(all).toBe(331);
  await page.locator('#topic').selectOption({ index: 1 });
  const some = await page.locator('#deck .spot').count();
  expect(some).toBeLessThan(all);
  await page.locator('#deck .spot').first().click();
  await expect(page.locator('#session-count')).toHaveText(`Thẻ 1 trên ${some}`);
  await page.goBack();
  await expect(page.locator('#deck .spot')).toHaveCount(some);
});

test('a whole-board card is answered on the board or with its letter', async ({ page }) => {
  const bank = JSON.parse(await readFile('board-bank.json', 'utf8')),
    p = bank.find((q) => q.size === 19),
    wrong = (p.answer + 1) % 3,
    letters = ['A', 'B', 'C'];
  await page.goto(`/train.html?problem=${p.id}`);
  await expect(page.locator('#board .letter')).toHaveText(
    [0, 1, 2].sort((a, b) => p.points[a] - p.points[b]).map((i) => letters[i])
  );
  await expect(page.locator('#answers button')).toHaveText(letters);
  await page.locator('#board button').nth(p.points[wrong]).click();
  await expect(page.locator('#feedback')).toHaveClass(/error/);
  await expect(page.locator('#answers button').nth(wrong)).toBeDisabled();
  await page.locator('#answers button').nth(p.answer).click();
  await expect(page.locator('#explanation')).toContainText(`Chọn ${letters[p.answer]}.`);
  await expect(page.locator('#board .letter.best')).toHaveText(letters[p.answer]);
});

test('old links to a stage and problem open that problem', async ({ page }) => {
  await page.goto('/train.html?stage=reading&problem=r-208957c9');
  await expect(page.locator('#board button')).toHaveCount(49);
  await expect(page).toHaveURL(/problem=r-208957c9/);
  await page.locator('[data-screen="solve"] .close').click();
  await expect(page.locator('#deck-title')).toBeVisible();
});

test('a wrong move is answered, can be retried, and the card comes back for review', async ({
  page,
}) => {
  await page.goto('/train.html?stage=reading&problem=r-208957c9');
  await page.locator('#hint').click();
  await expect(page.locator('#feedback')).not.toBeEmpty();
  await expect(page.locator('#hint')).toContainText('2/3');
  await page.locator('#board button').first().click();
  await expect(page.locator('#feedback')).toHaveClass(/error/, { timeout: 20000 });
  await page.locator('#retry').click();
  await expect(page.locator('#feedback')).toBeEmpty();
  await page.goto('/train.html');
  await expect(page.locator('#today-line')).toContainText('1 thẻ ôn');
  await page.locator('#progress > summary').click();
  await page.locator('#progress details summary').first().click();
  await page.locator('#topic-stats .topic-row').first().click();
  await expect(page.locator('#board')).toBeVisible();
  await page.goto('/train.html?mode=review&stage=strategy');
  await expect(page.locator('#board')).toBeVisible();
});

test('review without anything due says so', async ({ page }) => {
  await page.goto('/train.html?mode=review&stage=tactics');
  await expect(page.locator('#done-title')).toHaveText('Chưa có thẻ nào cần ôn');
});

test('the ten-card test hides hints and ends with a score', async ({ page }) => {
  await page.goto('/train.html');
  await page.locator('#test-stage').selectOption('dan3');
  await page.locator('#test-form button').click();
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('#hint')).toBeHidden();
    await expect(page.locator('#next')).toBeHidden();
    const answers = page.locator('#answers button');
    if (await answers.count()) await answers.first().click();
    else await page.locator('#board button:not(:has(.stone))').first().click();
    await expect(page.locator('#next')).toBeVisible({ timeout: 20000 });
    await page.locator('#next').click();
  }
  await expect(page.locator('#test-result')).toContainText(/Đúng \d+\/10 bài/);
});

test('every deck opens its first card', async ({ page }) => {
  for (const stage of ['foundation', 'tactics', 'reading', 'strategy', 'dan', 'dan2', 'dan3']) {
    await page.goto(`/train.html?stage=${stage}`);
    await page.locator('#deck-start').click();
    await expect(page.locator('#title'), stage).not.toBeEmpty();
    await expect(page.locator('#board:visible, #answers:visible').first(), stage).toBeVisible();
  }
});

const openProgress = async (page, inner) => {
  await page.locator('#progress > summary').click();
  await page.locator(`${inner} > summary`).click();
};

test('journal notes are saved and linked only for http(s) URLs', async ({ page }) => {
  await page.goto('/train.html');
  await openProgress(page, '.journal');
  await page.locator('#game-url').fill('https://online-go.com/game/1');
  await page.locator('#game-note').fill('Bỏ sót đáp trả ở nước 12');
  await page.locator('#game-form button[type=submit]').click();
  const item = page.locator('#game-list .game-item').first();
  await expect(item).toContainText('Bỏ sót đáp trả');
  await expect(item.locator('a')).toHaveAttribute('href', 'https://online-go.com/game/1');
});

test('backup export downloads JSON and import restores a journal note', async ({ page }) => {
  await page.goto('/train.html');
  await openProgress(page, '.backup-panel');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#backup-export').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^igo-backup-\d{4}-\d\d-\d\d\.json$/);
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(backup.kind).toBe('igo-backup');
  backup.study.games = [
    { date: '2026-01-01', url: '', note: 'ghi chú từ bản sao lưu', stage: 'foundation' },
  ];
  const upload = (name, body) =>
    page
      .locator('#backup-import')
      .setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
  await upload('x.json', '{"hello":1}');
  await expect(page.locator('#backup-status')).not.toContainText('Đã nhập');
  await expect(page.locator('#backup-status')).not.toBeEmpty();
  await upload('b.json', JSON.stringify(backup));
  await expect(page.locator('#backup-status')).toContainText('Đã nhập');
  await page.locator('.journal > summary').click();
  await expect(page.locator('#game-list')).toContainText('ghi chú từ bản sao lưu');
});

// ---- Chơi với máy

test('a new game starts from the opponent cards, is saved and can be carried on', async ({
  page,
}) => {
  const errors = noErrors(page);
  await page.goto('/?play=1');
  await expect(page.locator('input[name=level]')).toHaveCount(11);
  await expect(page.locator('input[name=level]:checked')).toHaveValue('easy');
  await expect(page.locator('input[name=size]:checked')).toHaveValue('9');
  await page.locator('#new-game').click();
  await expect(page.locator('#board button')).toHaveCount(81);
  await playAt(page, 40);
  await expect(page.locator('#board .stone')).toHaveCount(2);
  await expect(page.locator('#turn')).toHaveText('Lượt của bạn');
  await page.locator('#game-more summary').click();
  await expect(page.locator('#game-save-status')).toContainText('Đã lưu');
  await page.locator('#show-liberties').check();
  await page.locator('#board button').nth(40).click();
  await expect(page.locator('#board .liberty').first()).toBeVisible();
  await page.reload(); // still in the game
  await expect(page.locator('#board .stone')).toHaveCount(2);
  await page.goto('/?play=1');
  await expect(page.locator('#resume-text')).toContainText('đã đi 2 nước');
  await page.locator('#other-game').click();
  await expect(page.locator('#replace-note')).toBeVisible();
  await page.locator('#resume-game').click();
  await expect(page.locator('#board .stone')).toHaveCount(2);
  await page.locator('#undo').click();
  await expect(page.locator('#board .stone')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('leaving while the computer is thinking does not lose its reply', async ({ page }) => {
  await page.goto('/?play=1');
  await page.locator('#new-game').click();
  await playAt(page, 40);
  await page.locator('[data-screen="game"] .close').click();
  await expect(page.locator('#resume-box')).toBeVisible();
  await page.waitForTimeout(700);
  await page.locator('#resume-game').click();
  await expect(page.locator('#board .stone')).toHaveCount(2);
});

test('an unreadable saved game is set aside and a fresh one opens', async ({ page }) => {
  const errors = noErrors(page);
  const broken = JSON.stringify({ version: 1, size: 9, moves: [{ color: 2, point: 0 }] });
  await store(page, { 'igo-game-v1': broken });
  await page.goto('/?play=1');
  await page.locator('#resume-game').click();
  await expect(page.locator('#game-title')).toHaveText('Máy Dễ, bàn 9×9');
  await expect(page.locator('#board .stone')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('igo-game-v1-broken'))).toBe(broken);
  await playAt(page, 40);
  await expect(page.locator('#board .stone')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('the search-level bot replies through the worker; handicap lets it move first', async ({
  page,
}) => {
  await page.goto('/?play=1&size=13');
  await page.locator('.pick:has([value=search])').click();
  await page.locator('#setup-box summary').click();
  await page.locator('#game-handicap').selectOption('2');
  await expect(page.locator('#game-komi')).toHaveValue('0.5');
  await page.locator('#new-game').click();
  await expect(page.locator('#board button')).toHaveCount(169);
  await expect(page.locator('#board .stone')).toHaveCount(3, { timeout: 20000 });
});

test('a weaker network level loads the network and replies', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/?play=1');
  await page.locator('.pick:has([value=net20])').click();
  await page.locator('#new-game').click();
  for (const stones of [1, 3]) {
    const empty = await page
      .locator('#board button')
      .evaluateAll((all) => all.findIndex((b, i) => i >= 38 && !b.querySelector('.stone')));
    await playAt(page, empty);
    await expect(page.locator('#board .stone')).toHaveCount(stones + 1, { timeout: 40000 });
  }
  await expect(page.locator('body')).not.toContainText('máy đã dùng mức Cơ bản');
});

test('a finished game: dead-stone help, settled result, analysis, review', async ({ page }) => {
  test.setTimeout(90000);
  await store(page, { 'igo-game-v1': game([40, 30, -1, -1]) });
  await page.goto('/?play=1');
  await page.locator('#resume-game').click();
  await expect(page.locator('#scoring-panel')).toBeVisible();
  await page.locator('#suggest-dead').click();
  await expect(page.locator('#dead-status')).not.toHaveText(/^$|Đang mô phỏng/, { timeout: 30000 });
  await page.locator('#board button').nth(30).click(); // toggle the white stone
  await page.locator('#confirm-score').click();
  await expect(page.locator('#result-card')).toBeVisible();
  await expect(page.locator('#result-rank')).toContainText('Hạng ước lượng');
  await expect(page.locator('dialog[open]')).toHaveCount(0); // nothing pops up by itself
  await page.locator('#analyze-game').click();
  await expect(page.locator('#analysis-output')).not.toHaveText(/^$|Đang/, { timeout: 60000 });
  await page.locator('#review-game').click();
  await expect(page.locator('#position')).toHaveText('Nước 0 trên 4');
  await page.locator('[data-screen="game"] .close').click();
  await expect(page.locator('#open-latest')).toBeVisible();
  await page.goto('/?play=1');
  await expect(page.locator('#last-result')).toBeVisible();
  await expect(page.locator('#setup-box')).toBeVisible();
});

// ---- Buổi học 30 phút

const today = (page, day) =>
  page.evaluate((d) => {
    const now = new Date(),
      key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    localStorage.setItem(
      'igo-coach-v1',
      JSON.stringify({ version: 1, knows: true, days: { [key]: d } })
    );
  }, day);

test('the session moves on as lessons and cards are done', async ({ page }) => {
  const errors = noErrors(page);
  await page.goto('/');
  await expect(page.locator('#coach-steps li')).toHaveCount(2); // no game before the rules
  await page.locator('#home-start').click();
  await page.locator('#lesson-board button').nth(12).click();
  await page.goto('/');
  await expect(page.locator('#coach-steps')).toContainText('Xong 1 trên 3');
  await expect(page.locator('#home-title')).toHaveText(/^Buổi 1: còn \d+ phút$/);
  await page.locator('#coach-steps a').nth(1).click();
  await expect(page.locator('#board:visible, #answers:visible').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('knowing the rules skips the first deck and brings a game into the session', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('#home-skip').click();
  await expect(page.locator('#coach-steps li')).toHaveCount(4);
  await expect(page.locator('#home-start')).toHaveAttribute('href', '?lesson=intermediate-0');
  await page.locator('#coach-steps a').nth(2).click();
  await expect(page.locator('input[name="size"][value="9"]')).toBeChecked();
});

test('a finished session says so', async ({ page }) => {
  await page.goto('/icon.svg');
  await today(page, {
    learn: 0,
    cards: 10,
    size: 9,
    lessonsDone: 0,
    cardsDone: 10,
    moves: 20,
    games: 1,
    reviews: 1,
  });
  await page.goto('/');
  await expect(page.locator('#home-title')).toHaveText('Xong buổi 1 rồi!');
  await expect(page.locator('#coach-steps li.done')).toHaveCount(3);
});

test('mistakes in a game become cards that are put right in training', async ({ page }) => {
  test.setTimeout(90000);
  const errors = noErrors(page),
    at = (name) => (9 - Number(name[1])) * 9 + 'ABCDEFGHJ'.indexOf(name[0]),
    line = 'E5 E6 E4 D5 F6 D4 C7 F5 A1 F4 A9 E3 J1 C5'.split(' ').map(at);
  await store(page, {
    'igo-game-v1': game([...line, -1, -1], { result: 'W+20.5', dead: [] }),
  });
  await page.goto('/?play=1&view=game');
  await page.locator('#analyze-game').click();
  await expect(page.locator('#fix-mistakes')).toBeVisible({ timeout: 60000 });
  await expect(page.locator('#winrate-chart svg')).toBeVisible();
  const cards = await read(page, 'igo-mistakes-v1');
  expect(cards.length).toBeGreaterThan(0);
  await page.locator('#fix-mistakes').click();
  await expect(page.locator('#title')).toContainText('Ván của bạn');
  const first = cards[0];
  if (first.played >= 0) {
    await page.locator('#board button').nth(first.played).click();
    await expect(page.locator('#feedback')).toContainText('chính là nước bạn đã đi');
  }
  await page.locator('#hint').click();
  await expect(page.locator('#feedback')).toContainText('Nhìn vào');
  await page.locator('#board button').nth(first.best).click();
  await expect(page.locator('#won')).toBeVisible();
  await expect(page.locator('#explanation')).toContainText('KataGo chọn');
  await page.goto('/train.html');
  await expect(page.locator('#mine')).toBeVisible();
  expect(errors).toEqual([]);
});

test('without the network file the game still gets a simple analysis', async ({ page }) => {
  test.setTimeout(60000);
  await page.route('**/models/**', (route) => route.abort());
  await store(page, { 'igo-game-v1': game([40, 30, 41, 31, -1, -1], { result: 'B+2.5' }) });
  await page.goto('/?play=1&view=game');
  await page.locator('#analyze-game').click();
  await expect(page.locator('#analysis-output')).toContainText('ước lượng nhanh', {
    timeout: 45000,
  });
  await expect(page.locator('#fix-mistakes')).toBeHidden();
});

test('the theme follows the device until the reader picks one', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto('/train.html');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

// ---- Xem lại ván

test('review: sample game, trying a move, notes that survive a reload', async ({ page }) => {
  const errors = noErrors(page);
  await page.goto('/review.html');
  await expect(page.locator('#open-latest')).toBeHidden();
  await page.locator('#sample').click();
  await page.locator('#next').click();
  await expect(page.locator('#board .stone')).toHaveCount(1);
  await page.locator('#board button').nth(200).click();
  await expect(page.locator('#trial-status')).toContainText('Bạn đang thử');
  await page.locator('#reset').click();
  await page.locator('#tab-notes').click();
  await expect(page.locator('#pane-try')).toBeHidden();
  await page.locator('#candidates').fill('Thử Q3 trước');
  await page.locator('#note-form button').click();
  await expect(page.locator('#save-status')).toContainText('Đã lưu');
  await page.reload();
  await page.locator('#open-saved').click();
  await expect(page.locator('#position')).toHaveText(/^Nước 1 /);
  await page.locator('#tab-notes').click();
  await expect(page.locator('#candidates')).toHaveValue('Thử Q3 trước');
  await page.goBack();
  await expect(page.locator('#sample')).toBeVisible();
  expect(errors).toEqual([]);
});

test('review: an SGF file opens, a broken one is refused, incompatible notes are kept', async ({
  page,
}) => {
  await store(page, { 'igo-sgf-review-v1': '{"version":9}' });
  await page.goto('/review.html');
  await expect(page.locator('#start-status')).toContainText('chưa ghi đè');
  const file = (body) =>
    page.locator('#file').setInputFiles({
      name: 'v.sgf',
      mimeType: 'text/plain',
      buffer: Buffer.from(body),
    });
  await file('không phải SGF');
  await expect(page.locator('#start-status')).toContainText('Không mở được');
  await file('(;FF[4]GM[1]SZ[9];B[ee];W[cc])');
  await expect(page.locator('#board button')).toHaveCount(81);
  await page.locator('#tab-notes').click();
  await page.locator('#note-form button').click();
  expect(await read(page, 'igo-sgf-review-v1')).toEqual({ version: 9 });
});

// ---- Every screen

const SCREENS = [
  ['/', '#home-start'],
  ['/?lesson=beginner-3', '#lesson-board'],
  ['/?lesson=advanced-3', '#lesson-board'],
  ['/?lesson=advanced-5', '#lesson-answers'],
  ['/?deck=beginner', '#deck-play'],
  ['/?play=1', '#resume-game'],
  ['/?play=1&view=game', '#board'],
  ['/train.html', '#today-start'],
  ['/train.html?stage=reading', '#deck-start'],
  ['/train.html?mode=today', '#board'],
  ['/train.html?stage=reading&problem=r-208957c9', '#board'],
  ['/review.html', '#sample'],
  ['/?play=1', '#new-game', 'no saved game'],
];
async function visit(page, [url, key, fresh]) {
  if (fresh) await page.evaluate(() => localStorage.removeItem('igo-game-v1'));
  await page.goto(url);
  await expect(page.locator(key), url).toBeVisible();
}

for (const size of [320, 375])
  test(`at ${size}px nothing scrolls sideways and boards fit the first screen`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: size, height: size === 320 ? 568 : 667 });
    await store(page, { 'igo-game-v1': game([40, 30], { size: 19 }) });
    for (const screen of SCREENS) {
      const url = screen[0];
      await visit(page, screen);
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(wide, url).toBeLessThanOrEqual(0);
      const board = page.locator('.goban:visible');
      if (size === 375 && (await board.count())) {
        const box = await board.boundingBox();
        expect(box.y + box.height, `${url} board bottom`).toBeLessThanOrEqual(667);
        expect(box.width, `${url} board width`).toBeGreaterThan(260);
      }
    }
  });

for (const theme of ['light', 'dark'])
  test(`${theme}: each screen has one main button, readable text and touch-sized controls`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await store(page, {
      'igo-game-v1': game([40, 30]),
      'igo-progress': ['beginner-0'],
      'igo-theme': theme,
    });
    for (const screen of SCREENS) {
      const url = screen[0];
      await visit(page, screen);
      const report = await page.evaluate(() => {
        const seen = (el) =>
          el.checkVisibility({ visibilityProperty: true }) && el.getClientRects().length;
        const parse = (c) => c.match(/[\d.]+/g).map(Number);
        const light = ([r, g, b]) =>
          [r, g, b]
            .map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
            .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
        const behind = (el) => {
          for (let e = el; e; e = e.parentElement) {
            const style = getComputedStyle(e);
            // An opaque gradient hides what is under it; a translucent one (wood grain) does not.
            const solid = style.backgroundImage.match(/rgb\([^)]*\)/);
            if (solid) return parse(solid[0]);
            const c = parse(style.backgroundColor);
            if (c.length < 4 || c[3] === 1) return c;
          }
          return [255, 255, 255];
        };
        const low = [],
          small = [];
        for (const el of document.querySelectorAll('body *')) {
          if (!seen(el) || el.closest('svg, .stone, .skip-link, :disabled')) continue;
          if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
            const a = light(parse(getComputedStyle(el).color)),
              b = light(behind(el)),
              ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            if (ratio < 4.5) low.push(`${el.className || el.tagName} ${ratio.toFixed(1)}`);
          }
          if (el.matches('button, a, select, summary, input:not([type=checkbox], [type=radio])')) {
            const r = el.getBoundingClientRect();
            const inText = el.matches('p a') && !el.closest('.foot');
            if (!el.closest('.goban') && !inText && (r.height < 43.5 || r.width < 40))
              small.push(`${el.id || el.textContent.trim()} ${r.width}x${r.height}`);
          }
        }
        return { low, small, main: [...document.querySelectorAll('.btn')].filter(seen).length };
      });
      expect(report.low, `${url} contrast`).toEqual([]);
      expect(report.small, `${url} touch size`).toEqual([]);
      expect(report.main, `${url} main buttons`).toBeLessThanOrEqual(1);
    }
  });

test.describe('service worker', () => {
  test.use({ serviceWorkers: 'allow' });
  test('registers, precaches the shell and serves it offline', async ({
    page,
    context,
    browserName,
  }) => {
    await page.goto('/');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // First load is not controlled; reload so the worker serves and caches the page.
    await page.reload();
    const cached = await page.evaluate(async () => {
      const names = await caches.keys();
      const cache = await caches.open(names[0]);
      return { names, keys: (await cache.keys()).map((r) => new URL(r.url).pathname) };
    });
    expect(cached.names).toHaveLength(1);
    expect(cached.names[0]).toMatch(/^igo-[0-9a-f]{12}$/);
    for (const file of [
      '/app.js',
      '/engine.js',
      '/train.js',
      '/reading-more.json',
      '/board-bank.json',
      '/opening-bank.json',
      '/theme.js',
      '/reading-bank.json',
      '/lesson-screen.js',
    ])
      expect(cached.keys, file).toContain(file);
    // Playwright can only cut the network behind a service worker in Chromium.
    if (browserName !== 'chromium') return;
    await context.setOffline(true);
    await page.reload();
    await page.locator('#home-start').click();
    await expect(page.locator('#lesson-board button')).toHaveCount(25);
    await context.setOffline(false);
  });
});

test('the home title stays on one line', async ({ page }) => {
  for (const width of [320, 375, 430, 760, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const title = page.locator('#home-title');
    await expect(title).toHaveText('Giải một thế cờ, lật một thẻ');
    const lines = await title.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    });
    expect(lines, `${width}px`).toBe(1);
  }
});
