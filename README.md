# Igo

A Vietnamese-language web app for learning Go (cờ vây) from scratch: guided lessons, a training plan with tactics problems, games against the computer and an SGF review room. Static site on GitHub Pages; no backend and no accounts.

**Open:** [Learn to play](https://thangldw.github.io/igo/) · [Training](https://thangldw.github.io/igo/train.html) · [SGF review](https://thangldw.github.io/igo/review.html)

The interface and lesson content are in Vietnamese.

## Features

- **18 lessons in three tracks** (beginner, intermediate, advanced): placing stones, liberties, captures, saving stones, territory, connecting and cutting, double atari, two eyes, ko, snapback, seki and endgame. Reading lessons answer with the recorded variations; they check only the variations provided and are not a solver.
- **Training (`train.html`), 210 extra problems** in seven stages labelled from 30 kyu to a 3-dan study goal: 89 reading problems (captures, destroying eye space, making two real eyes) proven by a minimax reader with positional superko, plus 121 questions on rules, shape, life and death, direction, attack, ko and endgame. Stage labels are study goals and are not calibrated to any rating.
- **Daily study:** a Today plan (due reviews first, then new problems, 5 per day by default), spaced review at 1/3/7/14/30 days, problem of the day, a 12-week activity grid, streaks, XP levels and 11 badges, three-step hints, refutation replay and random board symmetries on repeats.
- **Play the computer** on 9×9, 13×13 or 19×19 with two basic levels and a limited search engine in a Web Worker. Handicap 2–9, adjustable komi, a pacing clock, autosave, area scoring with dead-stone suggestions, and SGF export. The engine is heuristic and has no kyu/dan calibration (it is not KataGo).
- **SGF review room:** load a UTF-8 SGF (FF[4], up to 1 MB, 9/13/19), walk variations, try moves, note candidates and conclusions per node, import public games from OGS by link or game number, and export notes as Markdown.
- **Offline PWA:** service worker precache after the first load; progress backup and restore as JSON.

Progress, notes and saved games live in browser `localStorage` (`igo-study-v1`, `igo-progress`, `igo-current-lesson-v1`, `igo-game-v1`, `igo-game-review-v1`, `igo-sgf-review-v1`); nothing is synced or sent to a server. Importing a backup keeps the previous training progress under `igo-study-v1-before-import`.

## Rules implemented

Black moves first, groups with no liberties are captured, suicide is forbidden, positional superko applies (passing is allowed), and two consecutive passes end the game. Area scoring with komi 6.5 by default (0.5 with handicap). Final scores are estimates: the player marks dead stones (with suggestions), and complex seki is not adjudicated. It is not a full implementation of the AGA or Japanese rules.

## Development

Plain ES modules with JSDoc types; no framework and no runtime dependencies. The tooling needs Node.js (CI uses Node 22) and Python 3 for the local static server.

```sh
npm install
npm start           # python3 -m http.server 4173 → http://localhost:4173
npm test            # node --test: rules, lesson/problem banks, saves, scoring, engine
npm run check       # ESLint + tsc --checkJs + Prettier check + unit tests
npm run e2e         # Playwright smoke tests (desktop and mobile), against the built site
npm run build       # assemble public/ from deploy-files.json
```

- `npm run e2e` uses the locally installed Google Chrome (`channel: 'chrome'`); with `CI` set it uses Playwright's bundled Chromium instead (`npx playwright install chromium`).
- `deploy-files.json` is the single list of deployed files; the build and the service worker precache list come from it.
- `node scripts/generate-reading.mjs` then `node scripts/generate-eyes.mjs` regenerate the deterministic reading bank (fixed seed; positions not proven within budget are dropped).
- `node scripts/selfplay.mjs <new engine> <old engine> [games] [size]` compares two engines by win rate.

### Code layout

| Area              | Files                                                                                                                                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lessons and play  | `index.html`, `app.js`, `play-state.js`, `board-draw.js`, `board-view.js`, `lesson-flow.js`, `game-flow.js`, `lesson-view.js`, `lesson-storage.js`, `page-chrome.js`, `game-clock.js`, `game-text.js`, `game-record.js`                                          |
| Training          | `train.html`, `train.js`, `train-state.js`, `train-board.js`, `train-session.js`, `train-play.js`, `train-view.js`, `train-panels.js`, `train-forms.js`, `study-state.js`, `study-storage.js`, `achievements.js`, `symmetry.js`, `backup.js`, `reading-trace.js` |
| Rules and engines | `engine.js`, `search-engine.js`, `search-worker.js`, `search-client.js`, `reading.js`, `reading-worker.js`, `reading-client.js`, `area-score.js`, `dead-stones.js`, `types.js`                                                                                   |
| Content           | `lessons.js`, `curriculum.js`, `curriculum-questions.js`, `reading-bank.json`, `terms.js`                                                                                                                                                                        |
| Review            | `review.html`, `review.js`, `sgf.js`, `review-notes.js`, `ogs.js`                                                                                                                                                                                                |
| Shared and build  | `footer.js`, `sw.js`, `register-sw.js`, `manifest.webmanifest`, `deploy-files.json`, `scripts/build.mjs`                                                                                                                                                         |

## Deployment

GitHub Pages with the source set to GitHub Actions: on every push to `main`, `.github/workflows/pages.yml` runs `npm run check` and the e2e tests, builds `public/` and deploys it. `.github/workflows/ci.yml` runs the same checks on pull requests. Assets use relative paths and are served under `/igo/`.

## References

Rules and topic structure follow the British Go Association's [introduction](https://www.britgo.org/intro/intro2.html), [AGA rules summary](https://britgo.org/rules/agashort.html) and [puzzle sheets](https://britgo.org/covers/psmith/index.html); SGF handling follows [SGF FF[4]](https://www.red-bean.com/sgf/sgf4.html). Problems, answers and code are original to this project.

## License

Code is released under the [Apache License 2.0](LICENSE). The bundled Be Vietnam Pro font is under the SIL Open Font License ([fonts/OFL.txt](fonts/OFL.txt)). See [NOTICE](NOTICE).
