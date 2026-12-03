[![Sunset Circuit](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/aldisahreva28-tech/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/aldisahreva28-tech/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Sunset Circuit

A top-down 2D racing game for the [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000) bounty. Three laps around a hand-built circuit with an S-curve, a hairpin and a fast right-hander — against three AI rivals who follow the racing line, brake for corners and make mistakes.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No build step, no network, no libraries — plain canvas and vanilla JavaScript.

- **Steer:** Arrow keys or WASD
- **Brake:** Down arrow / S, or Space
- **Restart:** R — **Pause:** Esc — **Sound:** M
- **Start:** Enter or click

The race starts with a 3-2-1-GO countdown. Cross every checkpoint in order — cutting a corner cannot skip a lap — and take the chequered flag after 3 laps. The HUD shows your lap, position, speed in km/h, lap and best times, live standings and a track minimap. Engine hum, skid hiss, countdown beeps and lap chimes are synthesised with WebAudio; there are no audio files.

## Structure

- `game/index.html` — the page, canvas only
- `game/src/config.js` — every tunable number (track, physics, AI, race rules)
- `game/src/track.js` — the circuit: Catmull-Rom centreline, checkpoints, start line
- `game/src/car.js` — arcade car physics, AI rivals, lap and checkpoint tracking
- `game/src/input.js` — keyboard and mouse state
- `game/src/render.js` — track, cars, HUD, minimap, menus
- `game/src/audio.js` — synthesised WebAudio sounds, no files
- `game/src/shots.js` — deterministic staged scenes (`?shot=start|race|finish&seed=1`)
- `game/src/main.js` — game loop and race state machine
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — three real renders of the game's own code

## Screenshots

1. `1-start.jpg` — the grid and the countdown
2. `2-race.jpg` — lap 2, chasing the leader with the full HUD
3. `3-finish.jpg` — the chequered flag and the results table
