// render.js — everything drawn on the canvas: the track, the cars, the
// HUD (lap, speed, position, times), the minimap and the menu / countdown
// / results screens. Pure drawing: it never changes game state.

import { COLORS, VIEW, GAME, RACE, WORLD, CAR } from './config.js';
import { centreline, headings, POINT_COUNT, CHECKPOINTS } from './track.js';

function tracePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawTrack(ctx) {
  // Grass with a subtle checker of mowing stripes.
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.fillStyle = COLORS.grassDark;
  for (let y = 0; y < WORLD.height; y += 160) {
    for (let x = (y / 160) % 2 === 0 ? 0 : 160; x < WORLD.width; x += 320) {
      ctx.fillRect(x, y, 160, 160);
    }
  }

  // Kerbs: alternating red/white dashes hugging the asphalt edge.
  ctx.lineCap = 'round';
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < POINT_COUNT; i += 2) {
      const p = centreline[i];
      const h = headings[i];
      const off = WORLD.roadHalfWidth + 4;
      const x = p[0] - Math.sin(h) * off * side;
      const y = p[1] + Math.cos(h) * off * side;
      ctx.fillStyle = (Math.floor(i / 16) % 2 === 0) ? COLORS.kerbRed : COLORS.kerbWhite;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Asphalt.
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = WORLD.roadHalfWidth * 2;
  ctx.lineJoin = 'round';
  tracePath(ctx, centreline);
  ctx.stroke();

  // Centre dashes.
  ctx.strokeStyle = 'rgba(245, 240, 225, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  tracePath(ctx, centreline);
  ctx.stroke();
  ctx.setLineDash([]);

  // Edge lines.
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= POINT_COUNT; i++) {
      const p = centreline[i % POINT_COUNT];
      const h = headings[i % POINT_COUNT];
      const off = WORLD.roadHalfWidth - 4;
      const x = p[0] - Math.sin(h) * off * side;
      const y = p[1] + Math.cos(h) * off * side;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  drawStartLine(ctx);
  drawCornerMarkers(ctx);
}

function drawStartLine(ctx) {
  // Checkered finish line across the road at centreline point 0.
  const p = centreline[0];
  const h = headings[0];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  const cell = 14;
  for (let s = -WORLD.roadHalfWidth; s < WORLD.roadHalfWidth; s += cell) {
    for (let a = -14; a < 14; a += cell) {
      const dark = ((s / cell + a / cell) % 2 + 2) % 2 === 0;
      ctx.fillStyle = dark ? '#111' : '#f8f8f8';
      ctx.fillRect(
        p[0] + nx * s + Math.cos(h) * a - cell / 2,
        p[1] + ny * s + Math.sin(h) * a - cell / 2,
        cell, cell,
      );
    }
  }
}

function drawCornerMarkers(ctx) {
  // Numbered corner boards so the track reads at a glance.
  const corners = [
    { at: 60, label: 'T1' }, { at: 190, label: 'T2' },
    { at: 330, label: 'T3' }, { at: 470, label: 'T4' },
  ];
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of corners) {
    const p = centreline[c.at % POINT_COUNT];
    ctx.fillStyle = 'rgba(12, 16, 22, 0.75)';
    ctx.beginPath();
    ctx.arc(p[0], p[1], 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(c.label, p[0], p[1]);
  }
}

export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  roundRect(ctx, -CAR.length / 2 + 3, -CAR.width / 2 + 4, CAR.length, CAR.width, 7);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
  ctx.fill();
  // Nose stripe and cockpit.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(CAR.length / 2 - 8, -3, 6, 6);
  ctx.fillStyle = '#1c2430';
  roundRect(ctx, -6, -7, 14, 14, 4);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 2, 5, CAR.width + 4);
  // Player marker.
  if (car.isPlayer) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(0, -CAR.width / 2 - 16);
    ctx.lineTo(-6, -CAR.width / 2 - 26);
    ctx.lineTo(6, -CAR.width / 2 - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Skid puffs when sliding.
  if (car.skid > 0.45) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(-CAR.length / 2, -CAR.width / 2, 5, 0, Math.PI * 2);
    ctx.arc(-CAR.length / 2, CAR.width / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Name tag above AI cars.
  if (!car.isPlayer) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillText(car.name, car.x, car.y - 30);
  }
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

export function fmtTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function drawHud(ctx, state) {
  const player = state.player;
  const order = state.order;
  const pos = order.indexOf(player) + 1;

  // Top-left: lap, position, times.
  hudPanel(ctx, 20, 20, 250, 156);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, GAME.laps)}/${GAME.laps}`, 36, 58);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${RACE.positions[pos - 1]} / 4`, 36, 92);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Lap  ${fmtTime(state.raceTime - player.lapStart)}`, 36, 120);
  ctx.fillText(`Best ${fmtTime(player.bestLap)}`, 36, 142);
  ctx.fillText(`Time ${fmtTime(state.raceTime)}`, 36, 164);

  // Top-right: speedometer.
  hudPanel(ctx, VIEW.width - 210, 20, 190, 96);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${player.kmh}`, VIEW.width - 36, 68);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW.width - 36, 94);
  ctx.textAlign = 'left';
  ctx.fillStyle = player.offRoad ? '#ff9d5c' : '#9fe8b4';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(player.offRoad ? 'OFF TRACK' : 'ON TRACK', VIEW.width - 194, 44);

  // Bottom-left: race standings.
  hudPanel(ctx, 20, VIEW.height - 150, 220, 130);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('STANDINGS', 36, VIEW.height - 122);
  ctx.font = '15px system-ui, sans-serif';
  order.forEach((car, i) => {
    const y = VIEW.height - 98 + i * 22;
    ctx.fillStyle = car.color;
    ctx.fillRect(36, y - 11, 12, 12);
    ctx.fillStyle = car.isPlayer ? COLORS.hudAccent : COLORS.hudText;
    ctx.fillText(`${RACE.positions[i]}  ${car.name}${car.finished ? '  (FIN)' : ''}`, 56, y);
  });

  drawMinimap(ctx, state);
}

export function drawMinimap(ctx, state) {
  const m = VIEW.minimap;
  hudPanel(ctx, m.x, m.y, m.w, m.h);
  // Fit the whole world into the box.
  const scale = Math.min((m.w - 24) / WORLD.width, (m.h - 24) / WORLD.height);
  const ox = m.x + (m.w - WORLD.width * scale) / 2;
  const oy = m.y + (m.h - WORLD.height * scale) / 2;
  ctx.strokeStyle = '#e8ecf0';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  centreline.forEach((p, i) => {
    const x = ox + p[0] * scale;
    const y = oy + p[1] * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRACK MAP', m.x + 10, m.y + 14);
}

export function drawCountdown(ctx, secondsLeft) {
  const label = secondsLeft > 0 ? String(Math.ceil(secondsLeft)) : 'GO!';
  ctx.font = 'bold 120px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(12, 16, 22, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = label === 'GO!' ? '#2ecc71' : COLORS.hudAccent;
  ctx.fillText(label, VIEW.width / 2, VIEW.height / 2 - 40);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('Hold UP / W to accelerate', VIEW.width / 2, VIEW.height / 2 + 60);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent || COLORS.hudAccent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 190);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '22px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 280 + i * 38));
}

export function drawMenu(ctx) {
  overlay(ctx, 'SUNSET CIRCUIT', [
    'A 3-lap top-down race around a circuit you can learn in one lap.',
    '',
    'Steer  ← →  or  A / D      Accelerate  ↑  or  W',
    'Brake  ↓ / S  or  Space      Restart  R      Sound  M',
    'Beat Vera, Kiko and Mara to the chequered flag.',
    '',
    'Press ENTER or click to start the race',
  ]);
}

export function drawResults(ctx, state) {
  const order = state.order;
  const playerPos = order.indexOf(state.player) + 1;
  const lines = order.map((car, i) => {
    const t = car.finishTime === null ? fmtTime(state.raceTime) : fmtTime(car.finishTime);
    return `${RACE.positions[i]}   ${car.name}    ${t}${car.bestLap !== null ? `   (best ${fmtTime(car.bestLap)})` : ''}`;
  });
  lines.push('');
  lines.push(playerPos === 1 ? 'You won the Sunset Circuit!' : `You finished ${RACE.positions[playerPos - 1]} — press R to race again.`);
  overlay(ctx, 'RACE COMPLETE', lines, playerPos === 1 ? '#2ecc71' : COLORS.hudAccent);
}

export function drawPaused(ctx) {
  overlay(ctx, 'PAUSED', ['Press ESC to keep racing', 'Press R to restart'], COLORS.hudText);
}
