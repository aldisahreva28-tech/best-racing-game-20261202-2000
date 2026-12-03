// car.js — arcade car physics, the AI rivals and lap/checkpoint tracking.
// One Car object holds a racer's state; the same step function drives the
// player (from input) and the AI (from a lookahead target on the racing
// line). Lap logic lives here too, so the HUD and the results screen read
// one source of truth.

import { CAR, AI, PLAYER, RACE, GAME, WORLD } from './config.js';
import {
  centreline, headings, cumulative, TRACK_LENGTH, POINT_COUNT,
  nearestPointIndex, pointAhead, gridSlot, CHECKPOINTS, CHECKPOINT_COUNT,
} from './track.js';

// Deterministic PRNG (mulberry32) so staged screenshots and AI behaviour
// are reproducible from a seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class Car {
  constructor(slot, isPlayer, aiProfile, rng) {
    const grid = gridSlot(slot);
    this.slot = slot;
    this.isPlayer = isPlayer;
    this.name = isPlayer ? PLAYER.name : aiProfile.name;
    this.color = isPlayer ? PLAYER.color : aiProfile.color;
    this.x = grid.x;
    this.y = grid.y;
    this.angle = grid.angle;
    this.speed = 0; // px/s along the heading
    this.lateral = 0; // sideways slide velocity
    this.nearest = 0; // nearest centreline point index
    this.lap = 1;
    this.checkpoint = 0; // next checkpoint index to pass
    this.progress = 0; // total distance raced, for ranking
    this.lapStart = 0; // race clock at the start of the current lap
    this.lapTimes = [];
    this.bestLap = null;
    this.finished = false;
    this.finishTime = null;
    this.offRoad = false;
    this.skid = 0; // 0..1, how hard the tyres are sliding
    this.ai = aiProfile
      ? {
          topSpeed: aiProfile.topSpeed * CAR.maxSpeed,
          skill: aiProfile.skill,
          lane: aiProfile.lane,
          wobble: rng() * Math.PI * 2,
        }
      : null;
    this.throttle = 0;
    this.steer = 0;
  }

  resetForRace(slot) {
    const grid = gridSlot(slot);
    this.x = grid.x;
    this.y = grid.y;
    this.angle = grid.angle;
    this.speed = 0;
    this.lateral = 0;
    this.nearest = 0;
    this.lap = 1;
    this.checkpoint = 0;
    this.progress = 0;
    this.lapStart = 0;
    this.lapTimes = [];
    this.bestLap = null;
    this.finished = false;
    this.finishTime = null;
    this.offRoad = false;
    this.skid = 0;
  }

  // --- AI: steer toward a point ahead on the racing line, brake for bends.
  aiDrive(dt, time) {
    const look = 90 + this.speed * 0.42;
    const wobble = Math.sin(time * 0.7 + this.ai.wobble) * 6 * (1 - this.ai.skill);
    const target = pointAhead(this.nearest, look, this.ai.lane + wobble);
    const desired = Math.atan2(target.y - this.y, target.x - this.x);
    const diff = wrapAngle(desired - this.angle);
    this.steer = Math.max(-1, Math.min(1, diff * 2.2));
    // Brake when the road ahead bends sharply.
    const ahead2 = pointAhead(this.nearest, look * 2.4, this.ai.lane);
    const bend = Math.abs(wrapAngle(ahead2.heading - headings[this.nearest]));
    const cornerSpeed = this.ai.topSpeed * (bend > 0.5 ? 0.55 : bend > 0.25 ? 0.78 : 1);
    this.throttle = this.speed < cornerSpeed ? 1 : 0.15;
    // Small skill-based mistakes keep the pack spread out.
    if (this.ai.skill < 0.9 && Math.sin(time * 0.31 + this.ai.wobble * 3) > 0.985) this.throttle = 0.4;
  }

  playerDrive(input) {
    this.throttle = input.held.up ? 1 : input.held.down ? -0.6 : 0;
    if (input.held.brake) this.throttle = -1;
    this.steer = (input.held.left ? -1 : 0) + (input.held.right ? 1 : 0);
  }

  step(dt, time, input) {
    if (this.finished) {
      // Coast over the line and slow to a cruise after finishing.
      this.throttle = this.speed > 140 ? 0 : 0.25;
      this.steer *= 0.9;
    } else if (this.isPlayer) this.playerDrive(input);
    else this.aiDrive(dt, time);

    // Longitudinal forces.
    const onRoad = this.offRoad === false;
    const accel = this.throttle > 0
      ? CAR.accel * this.throttle * (onRoad ? 1 : 0.45)
      : this.throttle < 0
        ? (this.speed > 5 ? -CAR.brake : CAR.reverseAccel * -this.throttle)
        : 0;
    this.speed += accel * dt;
    this.speed -= this.speed * CAR.drag * dt;
    if (this.offRoad) this.speed -= this.speed * WORLD.grassDrag * dt;
    const top = this.ai ? this.ai.topSpeed : CAR.maxSpeed;
    if (this.speed > top) this.speed = top;
    if (this.speed < -CAR.maxReverse) this.speed = -CAR.maxReverse;
    if (Math.abs(this.speed) < 2 && this.throttle === 0) this.speed = 0;

    // Steering: sharper at low speed, gentler flat-out; no turning while stopped.
    const speedFactor = Math.min(1, Math.abs(this.speed) / 160);
    const steerAuthority = CAR.steerRate * (1.25 - 0.65 * Math.min(1, Math.abs(this.speed) / CAR.maxSpeed));
    this.angle += this.steer * steerAuthority * speedFactor * dt * Math.sign(this.speed || 1);

    // Move, with a little sideways slide that grip scrubs away.
    const vx = Math.cos(this.angle) * this.speed - Math.sin(this.angle) * this.lateral;
    const vy = Math.sin(this.angle) * this.speed + Math.cos(this.angle) * this.lateral;
    this.x += vx * dt;
    this.y += vy * dt;
    this.lateral *= Math.max(0, 1 - CAR.grip * dt);
    this.skid = Math.min(1, Math.abs(this.lateral) / 60 + Math.abs(this.steer) * Math.min(1, Math.abs(this.speed) / 300) * 0.5);

    // Track position, off-road check and wall clamp.
    const prevNearest = this.nearest;
    const near = nearestPointIndex(this.x, this.y, this.nearest);
    this.nearest = near.index;
    this.offRoad = near.dist > WORLD.roadHalfWidth;
    const maxOff = WORLD.roadHalfWidth + 60;
    if (near.dist > maxOff) {
      const p = centreline[near.index];
      const h = headings[near.index];
      const dx = this.x - p[0];
      const dy = this.y - p[1];
      const along = dx * Math.cos(h) + dy * Math.sin(h);
      const side = -dx * Math.sin(h) + dy * Math.cos(h);
      const clamped = Math.max(-maxOff, Math.min(maxOff, side));
      this.x = p[0] + Math.cos(h) * along - Math.sin(h) * clamped;
      this.y = p[1] + Math.sin(h) * along + Math.cos(h) * clamped;
      this.speed *= 1 - WORLD.wallBounce;
      this.lateral = 0;
    }

    this.updateProgress(time, prevNearest);
  }

  // Laps and checkpoints: progress only grows while checkpoints are passed
  // in order; crossing the start line with all of them banked ends a lap.
  updateProgress(time, prevNearest = this.nearest) {
    const cpIndex = CHECKPOINTS[this.checkpoint];
    const passedCp = Math.abs(((this.nearest - cpIndex) % POINT_COUNT + POINT_COUNT) % POINT_COUNT) < 14
      || Math.abs(((prevNearest - cpIndex) % POINT_COUNT + POINT_COUNT) % POINT_COUNT) < 14;
    if (passedCp) {
      this.checkpoint = (this.checkpoint + 1) % CHECKPOINT_COUNT;
      if (this.checkpoint === 0) this._lapCrossed = true;
    }
    // Start/finish crossing: nearest index wraps from the end of the loop
    // back to the start while moving forward.
    const wrapped = prevNearest > POINT_COUNT - 20 && this.nearest < 20;
    if (wrapped && this._lapCrossed) {
      this._lapCrossed = false;
      const lapTime = time - this.lapStart;
      if (this.lap > 0 && lapTime > 5) {
        this.lapTimes.push(lapTime);
        if (this.bestLap === null || lapTime < this.bestLap) this.bestLap = lapTime;
      }
      this.lap += 1;
      this.lapStart = time;
      if (this.lap > GAME.laps && !this.finished) {
        this.finished = true;
        this.finishTime = time;
      }
    }
    this.progress = (this.lap - 1) * TRACK_LENGTH + cumulative[this.nearest];
    if (this.finished) this.progress += TRACK_LENGTH; // keep finishers ahead
  }

  get kmh() {
    return Math.round(Math.abs(this.speed) * CAR.kmhPerPx);
  }
}

// Simple circle collision between cars: push overlapping cars apart and
// trade a little speed so barging has a cost.
export function resolveCollisions(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 30;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.97;
        b.speed = avg * 0.97;
      }
    }
  }
}

export function buildRacers(seed = 1) {
  const rng = makeRng(seed);
  const cars = [new Car(0, true, null, rng)];
  AI.forEach((profile, i) => cars.push(new Car(i + 1, false, profile, rng)));
  return cars;
}

// Race order by progress, best first.
export function raceOrder(cars) {
  return [...cars].sort((a, b) => b.progress - a.progress);
}
