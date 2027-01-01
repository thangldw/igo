# Igo

A free web app that teaches Go (cờ vây) from zero, in Vietnamese. It plans about 30 minutes of study a day, runs in the browser on a phone or computer, works offline after the first visit, and needs no account.

**Open the app: <https://thangldw.github.io/igo/>**

[![The Igo home page: the first lesson, today's plan and Kuro, the guide](https://thangldw.github.io/assets/shots/igo.webp)](https://thangldw.github.io/igo/)

## What is in it

| Page                                                               | What you do there                                                                                     |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| [Học](https://thangldw.github.io/igo/) (learn)                     | 18 lessons, from placing a stone to ko, seki and endgame, with today's session and the six-month road |
| [Luyện tập](https://thangldw.github.io/igo/train.html) (train)     | 1,356 problems with hints, spaced review, a problem of the day, streaks and badges                    |
| [Chơi với máy](https://thangldw.github.io/igo/?play=1) (play)      | Games on 9×9, 13×13 or 19×19 against eleven levels, from beginner to a KataGo network                 |
| [Xem lại ván](https://thangldw.github.io/igo/review.html) (review) | Open an SGF file or a public OGS game, try variations and write notes                                 |

**The plan.** 180 sessions in six phases, moving from 9×9 to 19×19. Only finished sessions count, so a missed day costs nothing. The aim after six months of regular study is about 12–10 kyu. That is a goal, not a promise.

**Your own mistakes.** After a game, the KataGo network looks it over in your browser, in about a minute, and turns up to three of your worst moves into cards that come back in later sessions.

**The problems.** Where the answers come from:

| Problems                             | Count | How the answer was checked                                          |
| ------------------------------------ | ----: | ------------------------------------------------------------------- |
| Capturing, killing and making life   |   949 | Proven by an exhaustive reader                                      |
| Rules, shape and strategy questions  |   121 | Written by hand                                                     |
| Whole-board choices, 13×13 and 19×19 |   120 | KataGo clearly prefers one of three moves: an estimate, not a proof |
| Small endgames                       |    91 | Solved exactly under area scoring                                   |
| 19×19 openings, one principle each   |    75 | Composed, kept only when KataGo agrees                              |

## How far to trust the ranks

The app shows a rank estimate from your games against the computer. It is rough: play rated people to learn your real rank.

The eleven computer levels were placed in December 2026 with two measurements on 9×9:

1. In positions from 104 public ranked games on [OGS](https://online-go.com), the network, with search, judged how much each level's move gave away compared with the real player's move.
2. The levels played whole games against each other, 10 to 94 per pairing.

| Level                 | Plays about as well as             |
| --------------------- | ---------------------------------- |
| Dễ, Cơ bản, Tìm kiếm  | below 24 kyu                       |
| AI Mầm                | 20 kyu                             |
| Mạnh, AI Lá, Rất mạnh | 14, 13 and 12 kyu                  |
| AI Nụ, AI Hoa         | 10 and 7 kyu                       |
| Máy AI                | 2 kyu                              |
| Máy AI đọc sâu        | stronger than Máy AI, not measured |

Expect errors of several kyu, more at the weak end. The judge is the same network that plays the AI levels, and no level has played rated people. On 13×13 the order is the same. On 19×19, Mạnh and Rất mạnh drop to about 20 kyu (Mạnh lost 12 of 18 games to AI Mầm), while the AI levels seem to keep their strength.

Stage labels in training (30 kyu to 3 dan) are study goals and are not calibrated.

## Rules

Black moves first, suicide is forbidden, positional superko applies, and two passes end the game. Area scoring is the default, with komi 6.5 (0.5 with handicap); you can switch to territory scoring at the end. The app suggests dead stones and you confirm them. Complex seki is not judged, so this is not a full implementation of the Japanese or AGA rules.

## Privacy

Progress, notes and games stay in your browser. Use the backup button to move them to another device. The public site counts page views and three anonymous events (lesson finished, deck finished, game ended) with Umami. Do Not Track and Global Privacy Control turn this off, and [`metrics.js`](metrics.js) lists every field sent.

## Development

Plain JavaScript modules with JSDoc types. There is no framework and no runtime dependency; Node.js is only needed for the tools.

```sh
npm ci
npm start           # http://localhost:4173
npm run check       # ESLint, types, Prettier and unit tests
npm run e2e         # browser tests in Chrome, desktop and phone
npm run e2e:all     # also Safari's engine and Firefox (first: npx playwright install webkit firefox)
npm run build       # assemble public/
```

`deploy-files.json` is the only list of files that ship. The build and the offline cache both read it, so add new files there.

| Area                    | Start reading at                                                       |
| ----------------------- | ---------------------------------------------------------------------- |
| Lessons and games       | `app.js`, `lesson-screen.js`, `game-flow.js`                           |
| Study plan and mistakes | `coach.js`, `mistakes.js`, `game-review.js`                            |
| Training                | `train.js`, `train-session.js`, `study-state.js`                       |
| Rules and engines       | `engine.js`, `mcts.js`, `katago-net.js`, `katago-bot.js`, `reading.js` |
| Lessons and problems    | `lessons.js`, `curriculum*.js`, `*-bank.json`, `reading-more.json`     |
| SGF review              | `review.js`, `sgf.js`, `ogs.js`                                        |

The problem files are generated. The scripts take these times on five or six threads:

| Script in `scripts/`                             | Writes                                   | Time       |
| ------------------------------------------------ | ---------------------------------------- | ---------- |
| `generate-reading.mjs`, then `generate-eyes.mjs` | `reading-bank.json`                      |            |
| `generate-more.mjs`                              | `reading-more.json`                      | 40 seconds |
| `generate-board.mjs [threads] [end]`             | `board-bank.json` (`end`: endgames only) | 25 minutes |
| `generate-opening.mjs [threads]`                 | `opening-bank.json`                      | 14 minutes |

`selfplay.mjs <new engine> <old engine> [games] [size]` compares two versions of the rule-based bot.

## Publishing

GitHub Pages serves the `gh-pages` branch, which holds only the built site. There is no hosted CI, so run the checks first. From an up-to-date `main`:

```sh
npm ci && npm run check && npm run e2e
npm run build
git fetch origin gh-pages
git worktree add --detach ../igo-pages origin/gh-pages
cd ../igo-pages && git rm -rq . && cp -R ../igo/public/. . && touch .nojekyll
git add -A && git commit -m "Publish from <source sha>"
git push origin HEAD:gh-pages
cd ../igo && git worktree remove ../igo-pages
```

Never force-push or delete `gh-pages`: the live site is served from it.

## Credits and license

Rules and topic order follow the British Go Association's [introduction](https://www.britgo.org/intro/intro2.html) and [AGA rules summary](https://britgo.org/rules/agashort.html). SGF handling follows [SGF FF\[4\]](https://www.red-bean.com/sgf/sgf4.html). Lessons, problems and code are original to this project.

Code: [Apache License 2.0](LICENSE), see [NOTICE](NOTICE). The KataGo network has its own license, see [models/NOTICE.md](models/NOTICE.md).
