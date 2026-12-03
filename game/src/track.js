// track.js — the Sunset Circuit centreline and everything derived from it.
// The track is a closed loop: a handful of hand-placed control points run
// through a Catmull-Rom spline, then sampled into a dense polyline. Laps,
// checkpoints, the start line and the minimap all read this one polyline,
// so the racing line, the HUD and the minimap can never disagree.

import { WORLD, RACE } from './config.js';

// Control points of the loop, in world pixels. The shape is a rounded
// circuit with a fast right-hander at the top, an S-curve down the left
// side and a tight hairpin at the bottom — recognisable from one glance.
const CONTROL = [
  [1280, 260], [1860, 240], [2240, 440], [2300, 860],
  [2040, 1240], [1640, 1380], [1280, 1280], [940, 1380],
  [520, 1320], [280, 1040], [300, 640], [600, 340],
  [940, 280],
];

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      pts.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return pts;
}

export const centreline = buildCentreline();
export const POINT_COUNT = centreline.length;

// Cumulative distance along the loop, in pixels; total is the lap length.
export const cumulative = (() => {
  const out = new Array(POINT_COUNT + 1);
  out[0] = 0;
  for (let i = 0; i < POINT_COUNT; i++) {
    const a = centreline[i];
    const b = centreline[(i + 1) % POINT_COUNT];
    out[i + 1] = out[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return out;
})();
export const TRACK_LENGTH = cumulative[POINT_COUNT];

// Heading (tangent angle) of the centreline at each sampled point.
export const headings = centreline.map((_, i) => {
  const a = centreline[(i - 1 + POINT_COUNT) % POINT_COUNT];
  const b = centreline[(i + 1) % POINT_COUNT];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
});

// Checkpoints: indices into the centreline, evenly spaced. A lap counts
// only after the racer passes every one of them in order, so cutting a
// corner can never skip a lap.
export const CHECKPOINTS = (() => {
  const list = [];
  for (let i = 0; i < POINT_COUNT; i += RACE.checkpointEvery) list.push(i);
  return list;
})();
export const CHECKPOINT_COUNT = CHECKPOINTS.length;

// Index of the sampled point nearest to (x, y), searching outward from a
// hint index so the scan stays cheap and never jumps across the loop.
export function nearestPointIndex(x, y, hint = 0) {
  let best = hint;
  let bestD = Infinity;
  const span = 90; // search window either side of the hint
  for (let k = -span; k <= span; k++) {
    const i = (((hint + k) % POINT_COUNT) + POINT_COUNT) % POINT_COUNT;
    const p = centreline[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Distance from the centreline, signed: positive is to the left of travel.
export function signedOffset(x, y, index) {
  const p = centreline[index];
  const h = headings[index];
  const dx = x - p[0];
  const dy = y - p[1];
  return -Math.sin(h) * dx + Math.cos(h) * dy;
}

// Point on the centreline `ahead` pixels ahead of index, plus a lateral lane offset.
export function pointAhead(index, aheadPx, lane = 0) {
  const target = (cumulative[index] + aheadPx) % TRACK_LENGTH;
  // Binary search the cumulative table for the target distance.
  let lo = 0;
  let hi = POINT_COUNT;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const i = lo % POINT_COUNT;
  const p = centreline[i];
  const h = headings[i];
  return { x: p[0] - Math.sin(h) * lane, y: p[1] + Math.cos(h) * lane, heading: h, index: i };
}

// Start line: centreline point 0. Grid slots sit just behind it, staggered.
export function gridSlot(slot) {
  const back = 26 + Math.floor(slot / 2) * 44;
  const side = slot % 2 === 0 ? -20 : 20;
  const p = pointAhead(0, -back, side);
  return { x: p.x, y: p.y, angle: p.heading };
}

export function isOnRoad(x, y, hint) {
  const near = nearestPointIndex(x, y, hint);
  return { onRoad: near.dist <= WORLD.roadHalfWidth, near, dist: near.dist };
}
