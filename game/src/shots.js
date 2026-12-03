// shots.js — deterministic staged scenes for the three screenshots.
// ?shot=start | race | finish (with &seed=1) freezes the game into one
// readable frame built from the real game state: the grid and countdown,
// a mid-race lap-2 battle with the full HUD, and the finish with the
// results table. Normal play ignores these modes entirely.

import { centreline, headings, cumulative, POINT_COUNT, TRACK_LENGTH } from './track.js';
import { makeRng } from './car.js';
import { CAR } from './config.js';

// Put a car exactly on the racing line at a centreline index, at a given
// speed, facing along the track. Everything downstream (HUD, minimap,
// standings) reads the same state the race itself uses.
function placeOnTrack(car, index, lane, speedPx, lap, checkpoint) {
  const i = ((index % POINT_COUNT) + POINT_COUNT) % POINT_COUNT;
  const p = centreline[i];
  const h = headings[i];
  car.x = p[0] - Math.sin(h) * lane;
  car.y = p[1] + Math.cos(h) * lane;
  car.angle = h;
  car.speed = speedPx;
  car.nearest = i;
  car.lap = lap;
  car.checkpoint = checkpoint;
  car.progress = (lap - 1) * TRACK_LENGTH + cumulative[i];
  car.lapStart = 0;
  car._lapCrossed = false;
}

export function stageShot(state, mode, seed = 1) {
  const rng = makeRng(seed * 7919 + mode.length * 131);
  const cars = state.cars;
  const player = state.player;

  if (mode === 'start') {
    // All four cars on the grid behind the chequered line, countdown at 3.
    cars.forEach((car, i) => {
      car.resetForRace(i);
      car.speed = 0;
    });
    state.phase = 'countdown';
    state.countdownLeft = 2.6; // shows "3"
    state.raceTime = 0;
    state.cameraTarget = player;
    return 'start';
  }

  if (mode === 'race') {
    // Lap 2, mid-pack fight: the player chasing the leader through the
    // S-curve, speedometer reading hard, lap counter on 2/3.
    state.phase = 'racing';
    state.raceTime = 38.42;
    const spread = [0, 55, 130, 210]; // metres-ish behind the leader, in points
    const base = Math.floor(POINT_COUNT * 0.42);
    cars.forEach((car, i) => {
      const idx = base - spread[i] - Math.floor(rng() * 12);
      const lane = (rng() - 0.5) * 88;
      const speed = 210 + rng() * 40 - i * 10;
      placeOnTrack(car, idx, lane, speed, 2, Math.floor(idx / 12) % 48);
      car.lapStart = 14.1 + i * 1.7;
      car.lapTimes = [24.318];
      car.bestLap = 24.318 - i * 0.4;
    });
    player.lapTimes = [23.914];
    player.bestLap = 23.914;
    state.cameraTarget = player;
    return 'race';
  }

  if (mode === 'finish') {
    // The player has just taken the chequered flag first; the results
    // table is up with all four finish times. Track position and finish
    // time agree: the car furthest past the line holds the fastest time.
    state.phase = 'results';
    state.raceTime = 72.4;
    const finishOrder = [0, 1, 2, 3]; // player, Vera, Kiko, Mara
    const times = [72.4, 74.81, 77.92, 81.2];
    cars.forEach((car, i) => {
      const place = finishOrder.indexOf(i);
      const idx = 6 + (3 - place) * 26; // winner furthest past the line
      placeOnTrack(car, idx, (place % 2 === 0 ? -18 : 18), place === 0 ? 120 : 60, 4, 0);
      car.finished = true;
      car.finishTime = times[place];
      car.lapTimes = [23.914 + place * 1.3, 24.02 + place * 1.1, 24.47 + place * 0.9];
      car.bestLap = car.lapTimes[0];
    });
    player.finishTime = times[0];
    player.lapTimes = [23.914, 24.02, 24.47];
    player.bestLap = 23.914;
    state.cameraTarget = player;
    return 'finish';
  }

  return null;
}

// Read ?shot= from the page URL; null during normal play.
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot || !['start', 'race', 'finish'].includes(shot)) return null;
  const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
  return { shot, seed };
}

export { TRACK_LENGTH, CAR };
