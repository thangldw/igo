// Registers the service worker (sw.js) for offline use; skipped when opened from file://.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
