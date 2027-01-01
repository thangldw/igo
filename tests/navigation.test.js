import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';

const PAGES = { 'index.html': 'learn', 'train.html': 'train', 'review.html': 'review' };
const source = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const doc = (f) => parseHTML(source(f)).document;

test('all pages share one four-item navigation in the same order, without step numbers', () => {
  for (const f of Object.keys(PAGES))
    assert.deepEqual(
      [...doc(f).querySelectorAll('.tabs a')].map((a) => [
        a.dataset.nav,
        a.getAttribute('href'),
        a.textContent.trim(),
      ]),
      [
        ['learn', './index.html', 'Học'],
        ['train', './train.html', 'Luyện tập'],
        ['play', './index.html?play=1', 'Chơi với máy'],
        ['review', './review.html', 'Xem lại ván'],
      ],
      f
    );
});

test('each page marks exactly its own item as current', () => {
  for (const [f, key] of Object.entries(PAGES))
    assert.deepEqual(
      [...doc(f).querySelectorAll('.tabs [aria-current]')].map((a) => a.dataset.nav),
      [key],
      f
    );
});

test('the header offers support and the footer is the one-line signature linking to the author', () => {
  for (const f of Object.keys(PAGES)) {
    const d = doc(f),
      foot = d.querySelector('footer'),
      head = d.querySelector('header.topbar');
    assert.equal(d.body.getAttribute('data-support-shared'), 'coffee', f);
    assert.equal(d.querySelectorAll('[data-support-open]').length, 1, f);
    // The shared script writes its label into the span; without one it would wipe the cup.
    assert.ok(head.querySelector('[data-support-open] > span.sr-only'), f);
    assert.ok(head.querySelector('[data-support-open] > svg'), f);
    assert.ok(foot.querySelector('a[href="https://thangldw.github.io/"]'), f);
    assert.equal(
      foot.querySelector('.signature').textContent.replace(/\s+/g, ' ').trim(),
      'Crafted with care, stay steadfast, stay free © Thang Luu',
      f
    );
  }
});

test('pages use no inline styles or scripts, which their CSP would block', () => {
  for (const f of Object.keys(PAGES)) {
    assert.equal(doc(f).querySelectorAll('[style], style').length, 0, f);
    assert.equal(doc(f).querySelectorAll('script:not([src])').length, 0, f);
  }
  for (const f of ['learn.js', 'lesson-screen.js', 'cards.js', 'train-session.js', 'stone-art.js'])
    assert.doesNotMatch(source(f), /style="/, f);
});
