// Phones: the left rail (page title, picker, progress) shrinks to the title and one button, so the
// board sits near the top. The button opens the rail as a sheet over the page; Escape, the backdrop,
// "Đóng" or picking an item from the rail's select closes it again. Wider screens keep the rail as is.
const PHONE = '(max-width: 700px)';

/**
 * @param {HTMLElement | null} aside
 * @param {string} label text of the button that opens the sheet
 * @param {string} [closeOn] selector of rail buttons that open something on the page, so a tap
 *   on one also closes the sheet
 * @returns {{ setOpen: (open: boolean) => void } | undefined}
 */
export function initSideSheet(aside, label, closeOn) {
  if (!aside) return;
  const doc = aside.ownerDocument;
  aside.classList.add('side-sheet');
  if (!aside.id) aside.id = 'side-sheet';

  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'sheet-toggle';
  toggle.textContent = label;
  toggle.setAttribute('aria-controls', aside.id);
  toggle.setAttribute('aria-expanded', 'false');

  const close = doc.createElement('button');
  close.type = 'button';
  close.className = 'sheet-close';
  close.textContent = 'Đóng';
  close.hidden = true;

  const backdrop = doc.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.hidden = true;

  const heading = aside.querySelector('h1');
  if (heading) heading.after(toggle);
  else aside.prepend(toggle);
  aside.prepend(close);
  aside.after(backdrop);

  /** @param {boolean} open */
  function setOpen(open) {
    if (aside.hasAttribute('data-open') === open) return;
    aside.toggleAttribute('data-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    close.hidden = !open;
    backdrop.hidden = !open;
    (open ? close : toggle).focus();
  }

  toggle.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  backdrop.addEventListener('click', () => setOpen(false));
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && aside.hasAttribute('data-open')) setOpen(false);
  });
  // Choosing a lesson or stage is the reason to open the sheet, so close it after.
  aside.addEventListener('change', (e) => {
    if (/** @type {HTMLElement} */ (e.target).closest('.mobile-picker')) setOpen(false);
  });
  if (closeOn)
    aside.addEventListener('click', (e) => {
      if (/** @type {HTMLElement} */ (e.target).closest(closeOn)) setOpen(false);
    });
  const phone = doc.defaultView?.matchMedia?.(PHONE);
  phone?.addEventListener?.('change', () => {
    if (!phone.matches) setOpen(false);
  });
  return { setOpen };
}
