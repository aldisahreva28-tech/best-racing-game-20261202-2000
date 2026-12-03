// main.js — the game loop and race state machine.
// Phases: menu -> countdown -> racing -> results (plus paused). The loop
// steps the cars at a fixed timestep, resolves collisions, updates the
// camera and draws the world, the cars and the HUD. A ?shot= URL freezes
// one staged frame for screenshots instead of playing.

import { GAME, RACE, VIEW, WORLD, CAR } from './config.js';
import { buildRacers, resolveCollisions, raceOrder } from './car.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import {
  drawTrack, drawCar, drawHud, drawCountdown,
  drawMenu, drawResults, drawPaused,
} from './render.js';
import { stageShot, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = new Input();
input.attach();
const sounds = new SoundBank();

const state = {
  phase: 'menu', // menu | countdown | racing | results | paused
  cars: buildRacers(1),
  raceTime: 0,
  countdownLeft: RACE.countdownMs / 1000,
  countdownBeeped: 0,
  camera: { x: 1280, y: 800 },
  cameraTarget: null,
  shot: null,
};

state.player = state.cars[0];
state.cameraTarget = state.player;
state.order = raceOrder(state.cars);

function resetRace() {
  state.cars = buildRacers(1);
  state.player = state.cars[0];
  state.cameraTarget = state.player;
  state.order = raceOrder(state.cars);
  state.raceTime = 0;
  state.countdownLeft = RACE.countdownMs / 1000;
  state.countdownBeeped = 0;
  state.phase = 'countdown';
}

function startCountdown() {
  sounds.ensure();
  resetRace();
}

function update(dt) {
  if (state.phase === 'menu') {
    if (input.wasPressed('confirm') || input.takeClick()) startCountdown();
    // Idle camera drift over the start line so the menu shows the track.
    state.camera.x = 1280 + Math.sin(performance.now() / 2400) * 120;
    state.camera.y = 800;
    return;
  }

  if (state.phase === 'paused') {
    if (input.wasPressed('pause')) state.phase = 'racing';
    if (input.wasPressed('restart')) resetRace();
    return;
  }

  if (state.phase === 'countdown') {
    state.countdownLeft -= dt;
    const whole = Math.ceil(state.countdownLeft);
    if (whole !== state.countdownBeeped && whole >= 0) {
      state.countdownBeeped = whole;
      sounds.countdownTick(whole === 0);
    }
    if (state.countdownLeft <= -RACE.goHoldMs / 1000) {
      state.phase = 'racing';
      state.raceTime = 0;
      state.cars.forEach((car) => { car.lapStart = 0; });
    }
    return;
  }

  if (state.phase === 'racing') {
    state.raceTime += dt;
    if (input.wasPressed('pause')) {
      state.phase = 'paused';
      return;
    }
    if (input.wasPressed('restart')) {
      resetRace();
      return;
    }
    if (input.wasPressed('mute')) sounds.toggleMute();

    const prevLap = state.player.lap;
    const prevFinished = state.player.finished;
    for (const car of state.cars) car.step(dt, state.raceTime, input);
    resolveCollisions(state.cars);
    state.order = raceOrder(state.cars);
    if (state.player.lap > prevLap && state.player.lap <= GAME.laps) sounds.lapChime();
    if (state.player.finished && !prevFinished) sounds.finishFanfare();
    sounds.setEngine(Math.min(1, Math.abs(state.player.speed) / CAR.maxSpeed), state.player.offRoad);
    if (state.player.skid > 0.5) sounds.skid(state.player.skid);

    // All four cars home: show the results table.
    if (state.cars.every((car) => car.finished)) state.phase = 'results';
    return;
  }

  if (state.phase === 'results') {
    if (input.wasPressed('restart') || input.wasPressed('confirm')) resetRace();
  }
}

function render() {
  // Camera follows the player, clamped to the world edges.
  const target = state.cameraTarget || state.player;
  const tx = Math.max(VIEW.width / 2 - 40, Math.min(WORLD.width - VIEW.width / 2 + 40, target.x));
  const ty = Math.max(VIEW.height / 2 - 40, Math.min(WORLD.height - VIEW.height / 2 + 40, target.y));
  state.camera.x += (tx - state.camera.x) * 0.12;
  state.camera.y += (ty - state.camera.y) * 0.12;

  ctx.save();
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  // The world is exactly the canvas size, so the camera only nudges the
  // view; translate keeps the player framed when the track bends.
  const ox = VIEW.width / 2 - state.camera.x;
  const oy = VIEW.height / 2 - state.camera.y;
  ctx.translate(ox, oy);
  drawTrack(ctx);
  // Draw the back markers first so the leader overlaps them.
  [...state.order].reverse().forEach((car) => drawCar(ctx, car));
  ctx.restore();

  if (state.phase === 'menu') drawMenu(ctx);
  else if (state.phase === 'countdown') {
    drawHud(ctx, state);
    drawCountdown(ctx, state.countdownLeft);
  } else if (state.phase === 'racing' || state.phase === 'paused') {
    drawHud(ctx, state);
    if (state.phase === 'paused') drawPaused(ctx);
  } else if (state.phase === 'results') {
    drawHud(ctx, state);
    drawResults(ctx, state);
  }
}

// Fixed timestep: the same dt every step keeps the physics identical on
// any display, and staged screenshots deterministic.
const STEP = 1 / 60;
let last = performance.now();
let accumulator = 0;

function frame(now) {
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  // A staged screenshot never advances: the frame is frozen exactly as
  // stageShot built it, so the screenshot is deterministic.
  if (!state.shot) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }
  }
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// Staged screenshot mode: freeze one deterministic frame, no loop needed
// beyond a single paint (the loop still runs so the canvas paints).
const shot = shotFromUrl();
if (shot) {
  state.shot = shot.shot;
  stageShot(state, shot.shot, shot.seed);
  state.order = raceOrder(state.cars);
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;
  render();
}

requestAnimationFrame(frame);
