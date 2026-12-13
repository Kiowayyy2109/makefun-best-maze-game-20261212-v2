# Clockwork Orrery

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Kiowayyy2109/makefun-best-maze-game-20261212-v2/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Kiowayyy2109/makefun-best-maze-game-20261212-v2/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

A maze that re-winds itself while you walk it. You are a wind-up automaton
loose inside a brass orrery of teal enamel and riveted walls. **Rotor gates**
— brass doors set into dead walls — swing open and shut on a ticking cycle,
so the short way through the machine keeps changing: half the doors stand
open in phase A, the other half in phase B, and the escapement dial counts
down to every swing. Bank **three loose gears** per level to power the core
door, dodge steam vents that blow you back a cell, ink the chart map as you
walk, and reach the glowing **CORE** against the clock.

## How to play

- **WASD / arrow keys** — walk cell by cell (hold to keep walking)
- **Mouse click** — click a corridor and the automaton strolls there
- **C** — consult the compass needle (+5s; it points to the next gear/core)
- **P** pause · **R** restart level · **M** mute · **Enter** confirm

Three levels — The Winding Yard (19×13, gates swing every 16s), The
Escapement (25×17, every 13s) and The Grand Orrery (31×21, every 11s) —
each seeded and deterministic, with a timed, counted run (time, steps,
gears, chart %, rotations survived) and a final horologist grade.

## Run it

Static files, no build step, no network requests, zero dependencies:

```sh
node serve.ts          # then open http://localhost:8080
```

or serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome. Sound is synthesized with WebAudio (escapement ticks, gear
chimes, gate clunks, steam hiss); every visual is canvas-drawn.

## Layout

- `game/index.html` — the page (1280×720 canvas)
- `game/src/config.js` — levels, rules, palette
- `game/src/random.js` — seeded RNG (deterministic mazes)
- `game/src/maze.js` — maze carving, rotor-gate fitting, BFS pathfinding
- `game/src/world.js` — run state, rotor cycle, steam, scoring (headless-testable)
- `game/src/render.js` — the orrery: board, dial, chart, overlays
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized clockwork sound
- `game/src/shots.js` — screenshot staging via real autopilot play
- `game/src/main.js` — wiring and the frame loop
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` with the kit's `buildDossier`
- `screenshots/` — four renders of the game itself

MIT licensed. Original idea, art, sound and names.
