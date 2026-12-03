// config.js — all tunable constants for Sunset Circuit.
// One place for every number the rest of the game reads: track shape,
// car physics, race rules and the look of the HUD. Nothing here touches
// the DOM or the network.

export const GAME = {
  name: 'Sunset Circuit',
  laps: 3,
  racers: 4, // player + 3 AI rivals
};

export const WORLD = {
  width: 2560,
  height: 1600,
  roadHalfWidth: 92,
  grassDrag: 0.55, // extra speed loss per second off the asphalt
  wallBounce: 0.35,
};

export const CAR = {
  length: 34,
  width: 18,
  accel: 260, // px/s^2 at full throttle
  brake: 380,
  reverseAccel: 140,
  maxSpeed: 300, // px/s, roughly 195 km/h on this track's scale
  maxReverse: 90,
  steerRate: 2.6, // rad/s at low speed, eases off as speed rises
  grip: 6.5, // how fast sideways velocity is scrubbed away
  drag: 0.28, // rolling drag, per second
  // km/h shown on the speedometer for a given px/s speed
  kmhPerPx: 0.65,
};

export const AI = [
  { name: 'Vera', color: '#e74c3c', topSpeed: 0.97, skill: 0.92, lane: -14 },
  { name: 'Kiko', color: '#3498db', topSpeed: 0.94, skill: 0.86, lane: 10 },
  { name: 'Mara', color: '#f1c40f', topSpeed: 0.90, skill: 0.8, lane: 16 },
];

export const PLAYER = { name: 'You', color: '#2ecc71' };

export const RACE = {
  countdownMs: 3000,
  goHoldMs: 700,
  // A lap only counts after every checkpoint on the loop was passed in order.
  checkpointEvery: 12, // sampled centreline points between checkpoints
  positions: ['1st', '2nd', '3rd', '4th'],
};

export const COLORS = {
  grass: '#3d8b4f',
  grassDark: '#357a45',
  asphalt: '#3a3f47',
  asphaltEdge: '#f5f0e1',
  kerbRed: '#d64545',
  kerbWhite: '#f8f8f8',
  startLine: '#111111',
  hudBg: 'rgba(12, 16, 22, 0.72)',
  hudText: '#f4f6f8',
  hudAccent: '#ffd23f',
};

export const VIEW = {
  width: 1280,
  height: 800,
  zoom: 1.0,
  minimap: { x: 1030, y: 132, w: 230, h: 140 },
};
