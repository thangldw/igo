// Light or dark, set before the first paint: the reader's choice, else what the device asks for.
(() => {
  const KEY = 'igo-theme',
    root = document.documentElement,
    system = matchMedia('(prefers-color-scheme: dark)');
  const saved = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null; // storage blocked: follow the device
    }
  };
  const apply = (/** @type {string} */ theme) => {
    root.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#14172b' : '#e6f4fb');
    for (const b of document.querySelectorAll('[data-theme-toggle]'))
      b.setAttribute('aria-pressed', String(theme === 'dark'));
  };
  const current = () => {
    const choice = saved();
    return choice === 'dark' || choice === 'light' ? choice : system.matches ? 'dark' : 'light';
  };
  apply(current());
  system.addEventListener('change', () => apply(current()));
  document.addEventListener('DOMContentLoaded', () => apply(current()));
  document.addEventListener('click', (event) => {
    if (!(/** @type {HTMLElement} */ (event.target).closest('[data-theme-toggle]'))) return;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // storage blocked: the choice lasts until the page closes
    }
    apply(next);
  });
})();
