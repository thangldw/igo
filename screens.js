// Screens inside one page: exactly one [data-screen] section shows at a time, the URL query says
// which, and the browser's Back button walks between them.

/** @typedef {Record<string, string>} Params */
/** @type {(params: URLSearchParams) => void} */
let render = () => {};

/** Shows one screen and hides the others. @param {string} name */
export function show(name) {
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (
    document.querySelectorAll('[data-screen]')
  ))
    if (el !== document.body) el.hidden = el.dataset.screen !== name;
  document.body.dataset.at = name;
}

/** Highlights one entry of the main navigation. @param {string} key */
export function markNav(key) {
  for (const link of /** @type {NodeListOf<HTMLElement>} */ (
    document.querySelectorAll('.tabs a[data-nav]')
  ))
    link.dataset.nav === key
      ? link.setAttribute('aria-current', 'page')
      : link.removeAttribute('aria-current');
}

const depth = () => history.state?.depth || 0;
/** @param {Params | URLSearchParams} params */
const address = (params) => {
  const query = new URLSearchParams(params).toString();
  return location.pathname + (query ? `?${query}` : '');
};

/** Moves to another screen. @param {Params | URLSearchParams} params @param {{ replace?: boolean }} [options] */
export function go(params, { replace = false } = {}) {
  if (replace) history.replaceState({ depth: depth() }, '', address(params));
  else history.pushState({ depth: depth() + 1 }, '', address(params));
  render(new URLSearchParams(location.search));
  scrollTo(0, 0);
  const heading = /** @type {HTMLElement | null} */ (
    document.querySelector('[data-screen]:not([hidden]):not(body) h1')
  );
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

/** Keeps the URL in step with what is on screen, without rendering again. @param {Params} params */
export const note = (params) => history.replaceState({ depth: depth() }, '', address(params));

/** Closes the current screen: back to where the reader came from, or to `fallback`. @param {Params} [fallback] */
export function leave(fallback = {}) {
  if (depth() > 0) history.back();
  else go(fallback, { replace: true });
}

/** Starts routing. In-page links are plain `href="?..."` anchors. @param {(params: URLSearchParams) => void} fn */
export function startRouting(fn) {
  render = fn;
  addEventListener('popstate', () => render(new URLSearchParams(location.search)));
  document.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    const link = /** @type {HTMLElement} */ (event.target).closest?.('a[href^="?"]');
    if (!link) return;
    event.preventDefault();
    document
      .querySelector('dialog[open]:not(.support-dialog)')
      ?.dispatchEvent(new Event('dismiss'));
    go(new URLSearchParams(link.getAttribute('href')));
  });
  render(new URLSearchParams(location.search));
}
