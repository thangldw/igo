// Offline support: precache the app shell, then network-first for everything else under this origin
// so a deploy is picked up immediately when online and the last good copy is served offline.
// VERSION and CORE are replaced at build time by scripts/build.mjs (from deploy-files.json).
// In local development CORE is empty, so only the network-first runtime cache is active.
const VERSION = 'igo-f2a35f4e5c53';
const CORE = ["./","./index.html","./style.css","./footer.js","./support.js","./metrics.js","./screens.js","./stone-art.js","./acting.js","./growth.js","./cards.js","./theme.js","./coach.js","./coach-store.js","./coach-view.js","./mistakes.js","./game-review.js","./learn.js","./lesson-screen.js","./lesson-notes.js","./game-setup.js","./opponents.js","./app.js","./play-state.js","./board-draw.js","./game-flow.js","./lesson-storage.js","./game-feel.js","./play-rank.js","./game-clock.js","./game-text.js","./engine.js","./board-view.js","./lessons.js","./train.html","./train.css","./train.js","./train-state.js","./train-board.js","./train-session.js","./train-play.js","./train-panels.js","./train-view.js","./study-storage.js","./train-forms.js","./reading-trace.js","./curriculum.js","./curriculum-questions.js","./study-state.js","./symmetry.js","./achievements.js","./backup.js","./dead-stones.js","./ogs.js","./manifest.webmanifest","./icon.svg","./reading.js","./reading-worker.js","./reading-client.js","./reading-bank.json","./reading-more.json","./board-bank.json","./opening-bank.json","./board-problems.js","./review.html","./review.css","./review.js","./review-notes.js","./sgf.js","./terms.js","./game-record.js","./area-score.js","./search-engine.js","./mcts.js","./search-worker.js","./search-client.js","./katago-net.js","./katago-bot.js","./models/NOTICE.md"];
self.addEventListener('install', (event) => {
  // addAll is atomic: if any file fails, install fails and the previous worker keeps serving.
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches
          .match(request, { ignoreSearch: false })
          .then((hit) => hit || caches.match(request, { ignoreSearch: true }))
          .then((hit) => hit || Response.error())
      )
  );
});
