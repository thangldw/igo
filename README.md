# Igo

A Vietnamese-language web app for learning Go (cờ vây) from scratch: guided lessons, a training plan with tactics problems, games against the computer and an SGF review room. Static site on GitHub Pages; no backend and no accounts.

**Open:** [Learn to play](https://thangldw.github.io/igo/) · [Training](https://thangldw.github.io/igo/train.html) · [SGF review](https://thangldw.github.io/igo/review.html)

The interface and lesson content are in Vietnamese.

## Features

- **18 lessons in three tracks** (beginner, intermediate, advanced): placing stones, liberties, captures, saving stones, territory, connecting and cutting, double atari, two eyes, ko, snapback, seki and endgame. Reading lessons answer with the recorded variations; they check only the variations provided and are not a solver.
- **Card-style screens:** one task per screen, a board with large touch targets, a short prompt from a stone character, and the browser's Back button working throughout.
- **Kuro, the guide:** its plant grows with every completed lesson deck (bud, flower, fruit), and the stones on lesson boards act out liberties, connection, two eyes and ko.
- **A 30-minute session a day:** the home page lays out today's steps (new lessons, cards, a game, looking the game over) and a road of six phases, 180 sessions in all. Boards grow from 9×9 to 19×19 along the way. Only completed sessions move the plan on, so a missed day costs nothing. Phase aims are study goals, not measured ranks.
- **Learning from your own games:** after a game, the KataGo network replays it in the browser, draws the winning chance and turns up to three of the worst moves into cards. The look takes about a minute at most: on a slow device long games are skimmed first and only the worst stretches are read closely. They come first in the next sessions and return on the same review schedule. Without the network file a quick playout estimate is shown instead, and no cards are made.
- **Light and dark themes**, following the device until one is picked.
- **Training (`train.html`), 1,356 extra problems** in seven stages labelled from 30 kyu to a 3-dan study goal: 949 reading problems (captures, destroying eye space, making two real eyes) proven by a minimax reader with positional superko; 120 whole-board choices (13×13 and 19×19) where the KataGo network clearly prefers one of three moves, which is an estimate and not a proof; 75 composed 19×19 openings that each show one principle, kept only when the same network agrees; 91 small endgames solved exactly under area scoring; and 121 questions on rules, shape, life and death, direction, attack, ko and endgame. Stage labels are study goals and are not calibrated to any rating.
- **Daily study:** a Today plan (due reviews, then cards from your own games, then new problems; 5 a day while lessons remain, 10 after that; stages solved cleanly are passed over), spaced review at 1/3/7/14/30 days, problem of the day, a 12-week activity grid, streaks, XP levels and 11 badges, three-step hints, refutation replay and random board symmetries on repeats.
- **Play the computer** on 9×9, 13×13 or 19×19 with seven levels: three rule-based, two Monte Carlo, and two that use a small KataGo network (`kata1-b6c96`, a 5 MB download on first use) in a Web Worker, either playing the network's policy directly or searching with it. Handicap 2–9, adjustable komi, a pacing clock, autosave, area scoring (or Japanese territory counting) with dead-stone suggestions, and SGF export. A rank estimate is built from confirmed games; the bot ratings behind it are nominal and not calibrated against any server.
- **SGF review room:** load a UTF-8 SGF (FF[4], up to 1 MB, 9/13/19), walk variations, try moves, note candidates and conclusions per node, import public games from OGS by link or game number, and export notes as Markdown.
- **Offline PWA:** service worker precache after the first load; progress backup and restore as JSON.

Progress, notes and saved games live in browser storage (`igo-study-v1`, `igo-progress`, `igo-game-v1`, `igo-sgf-review-v1`, `igo-coach-v1`, `igo-mistakes-v1`, `igo-rank-v1`, `igo-theme`); none of it is synced or sent to a server. On the public site, the shared Umami script counts page views and three anonymous events (lesson finished, deck finished, game ended) with only the lesson, deck, level and board size; `metrics.js` lists the allowed fields. Do Not Track and Global Privacy Control turn it off, and it does not run on other hosts.

## Rules implemented

Black moves first, groups with no liberties are captured, suicide is forbidden, positional superko applies (passing is allowed), and two consecutive passes end the game. Area scoring with komi 6.5 by default (0.5 with handicap); the end-of-game panel can switch to territory counting (land plus prisoners, which are captures plus stones marked dead), and the choice is saved with the game and written as `RU[...]` in the exported SGF. Final scores are estimates: the player marks dead stones (with suggestions), and complex seki is not adjudicated. It is not a full implementation of the AGA or Japanese rules.

## Development

Plain ES modules with JSDoc types; no framework and no runtime dependencies. Node.js is needed for the tooling.

```sh
npm install
npm start           # python3 -m http.server 4173 → http://localhost:4173
npm test            # node --test: rules, lesson/problem banks, saves, scoring, engine
npm run check       # ESLint + tsc --checkJs + Prettier check + unit tests
npm run e2e         # Playwright smoke tests (desktop and mobile), against the built site
npm run e2e:all     # the same in WebKit (Safari) and Firefox too; first: npx playwright install webkit firefox
npm run build       # assemble public/ from deploy-files.json
```

- `deploy-files.json` is the single list of deployed files; the build and the service worker precache list come from it.
- `node scripts/generate-reading.mjs` then `node scripts/generate-eyes.mjs` regenerate the deterministic reading bank (fixed seed; positions not proven within budget are dropped).
- `node scripts/generate-more.mjs` regenerates `reading-more.json`, the 860 further problems (fixed seeds, about 40 seconds on six threads). Each has exactly one winning first move; the tests prove every one again.
- `node scripts/generate-board.mjs [threads] [end]` regenerates `board-bank.json`: whole-board problems from network self-play (about 25 minutes on five threads) and solved endgames (`end` redoes only those, in a few minutes).
- `node scripts/generate-opening.mjs [threads]` regenerates `opening-bank.json` (about 14 minutes on six threads).
- `node scripts/selfplay.mjs <new engine> <old engine> [games] [size]` compares two engines by win rate.

### Code layout

| Area              | Files                                                                                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lessons and play  | `app.js`, `play-state.js`, `board-draw.js`, `learn.js`, `lesson-screen.js`, `lesson-notes.js`, `acting.js`, `lesson-storage.js`, `game-setup.js`, `game-flow.js`, `game-text.js`, `opponents.js` |
| Shared interface  | `screens.js`, `cards.js`, `stone-art.js`, `growth.js`, `board-view.js`, `footer.js`, `theme.js`, `support.js`, `metrics.js`                                                                      |
| Study plan        | `coach.js`, `coach-store.js`, `coach-view.js`, `mistakes.js`, `game-review.js`                                                                                                                   |
| Training          | `train.js`, `train-state.js`, `train-board.js`, `train-session.js`, `train-play.js`, `train-view.js`, `train-panels.js`, `train-forms.js`, `study-storage.js`, `achievements.js`                 |
| Rules and engines | `engine.js`, `search-engine.js`, `search-worker.js`, `mcts.js`, `katago-net.js`, `katago-bot.js`, `reading.js`, `reading-worker.js`, `area-score.js`, `dead-stones.js`                           |
| Content           | `lessons.js`, `curriculum.js`, `curriculum-questions.js`, `reading-bank.json`, `reading-more.json`, `board-bank.json`, `opening-bank.json`, `board-problems.js`, `terms.js`                      |
| Review            | `review.js`, `sgf.js`, `review-notes.js`, `ogs.js`                                                                                                                                               |

## Deployment

GitHub Pages serves the `gh-pages` branch, which holds only the built site; there is no hosted CI. Assets use relative paths and are served under `/igo/`. To publish, from an up-to-date `main`:

```
npm ci && npm run check && npm run e2e
node scripts/build.mjs
git fetch origin gh-pages
git worktree add ../igo-pages origin/gh-pages
cd ../igo-pages && git rm -rq . && cp -R ../igo/public/. . && touch .nojekyll
git add -A && git commit -m "Publish from <source sha>"
git push origin HEAD:gh-pages
cd ../igo && git worktree remove ../igo-pages
```

Never force-push `gh-pages`.

## References

Rules and topic structure follow the British Go Association's [introduction](https://www.britgo.org/intro/intro2.html), [AGA rules summary](https://britgo.org/rules/agashort.html) and [puzzle sheets](https://britgo.org/covers/psmith/index.html); SGF handling follows [SGF FF[4]](https://www.red-bean.com/sgf/sgf4.html). Problems, answers and code are original to this project.

## License

Code is released under the [Apache License 2.0](LICENSE). The interface uses the device's own fonts; none are bundled. The KataGo network has its own license; see [models/NOTICE.md](models/NOTICE.md). See [NOTICE](NOTICE).
