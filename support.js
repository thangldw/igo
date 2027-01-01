// The invitation to support the author. It only ever opens the site's shared support dialog when
// the reader presses the button; without that dialog (offline, blocked) nothing is offered.
const dialog = () => /** @type {any} */ (window).thangSupport;

export const inviteHtml = () =>
  dialog()
    ? '<p>Igo miễn phí và không có quảng cáo. Nếu thấy vui, bạn có thể mời tác giả một ly cà phê.</p><button class="quiet" type="button" data-invite>Mời cà phê</button>'
    : '';

document.addEventListener('click', (event) => {
  if (/** @type {HTMLElement} */ (event.target).closest?.('[data-invite]')) dialog()?.open();
});

// The coffee cup in the header belongs to the shared dialog script; hide it when that script is missing.
addEventListener('load', () => {
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (
    document.querySelectorAll('[data-support-open]')
  ))
    el.hidden = !dialog();
});
