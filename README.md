# Striker Rush

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/M3chD09/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/M3chD09/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 90-second 1v1 soccer game against the CPU. Static files only — no build
step, no network, no account. Open `game/index.html` in desktop Chrome
(serve `game/` with any static server) and play with keyboard and mouse.

Built for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## The twist — Power Shot + Streak

1. **Power Shot:** hold Space (or the Shoot button) to charge, release to fire
   at the right goal. A full charge is much faster than a tap, and a dashed
   aim line shows where the shot is going while you charge.
2. **Streak:** each goal in a row without conceding raises the streak: a goal
   is worth 100 × streak points. Concede once and the streak resets.

## How to play

- Move: WASD or arrow keys. Drag on the pitch, or tap, with mouse or touch.
- Dribble: run into the ball to push it along with you.
- Shoot: hold Space to charge the Power Shot, release to fire. Your
  goalkeeper moves on its own; body-check the CPU striker to steal the ball.
- Most goals in 90 seconds wins. Full time shows the final score, points,
  best streak, and a New Match button.
- Controls: WASD / arrows to move, Space to shoot, Esc or P to pause, mouse
  for every button. Best result is kept in this browser only.

## Files

- `game/index.html` — the page; `game/src/style.css` — all styling.
- `game/src/logic.js` — the match rules, pure functions, no DOM.
- `game/src/render.js` — canvas painting: pitch, players, ball, aim line.
- `game/src/main.js` — screens, input, clock, painting.
- `game/src/shots.js` — the deterministic `?shot=start|play|end` scenes.
- `game/src/config.js` — tuning numbers.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # write dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=3c4yn1zr&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>


Screenshots: `screenshots/1-start.jpg` (title + CHARGE. AIM. RELEASE. SCORE.),
`screenshots/2-play.jpg` (mid-match, 3–2, 38s left, Power Shot charging at 92%
with the aim line to the far top corner), `screenshots/3-end.jpg` (full time,
you win 3–2, 400 points, Best points shown).
