import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { initSideSheet } from '../side-sheet.js';

function page() {
  const { document } = parseHTML(`<main><aside><h1>Luyện bài tập</h1><p>Giới thiệu</p>
    <label class="mobile-picker">Chọn chặng<select><option>1</option><option>2</option></select></label>
    </aside><section class="workspace"></section></main>`);
  const aside = document.querySelector('aside');
  initSideSheet(aside, 'Chọn chặng & tiến độ');
  return { document, aside };
}

test('the rail gets an open button right after its title, wired to the rail', () => {
  const { aside } = page();
  const toggle = aside.querySelector('.sheet-toggle');
  assert.equal(aside.querySelector('h1').nextElementSibling, toggle);
  assert.equal(toggle.textContent, 'Chọn chặng & tiến độ');
  assert.equal(toggle.getAttribute('aria-controls'), aside.id);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(aside.querySelector('.sheet-close').hidden, true);
  assert.equal(aside.nextElementSibling.className, 'sheet-backdrop');
});

test('the sheet opens from the button and closes on Đóng, the backdrop, Escape and a pick', () => {
  const { document, aside } = page();
  const toggle = aside.querySelector('.sheet-toggle');
  const open = () => toggle.dispatchEvent(new document.defaultView.Event('click'));
  const isOpen = () => aside.hasAttribute('data-open');

  open();
  assert.ok(isOpen());
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(aside.querySelector('.sheet-close').hidden, false);
  aside.querySelector('.sheet-close').dispatchEvent(new document.defaultView.Event('click'));
  assert.ok(!isOpen());

  open();
  aside.nextElementSibling.dispatchEvent(new document.defaultView.Event('click'));
  assert.ok(!isOpen());

  open();
  const esc = new document.defaultView.Event('keydown');
  Object.defineProperty(esc, 'key', { value: 'Escape' });
  document.dispatchEvent(esc);
  assert.ok(!isOpen());

  open();
  aside
    .querySelector('select')
    .dispatchEvent(new document.defaultView.Event('change', { bubbles: true }));
  assert.ok(!isOpen());
  assert.equal(aside.nextElementSibling.hidden, true);
});
