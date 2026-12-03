// All drawing: the canyon backdrop and the track are painted once into
// an offscreen canvas, then each frame draws the visible slice, the cars,
// skid marks, dust and the HUD (lap, speed, position, timer, minimap).
import { CAR, CARS, RACE_LAPS, TRACK_HALF_WIDTH, VIEW, WORLD } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE } from './world.js';
import { mulberry32, range } from './random.js';

const TRACK_ASPHALT = '#3a3f4a';
const TRACK_EDGE = '#e8e4d8';
const SAND = '#e0a866';
const SAND_DARK = '#c98f4e';

let backdrop = null;

/** Paint the desert floor, the asphalt ribbon, kerbs and the start line. */
function paintBackdrop(track) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const g = canvas.getContext('2d');
  const rng = mulberry32(77031);

  // Sunset desert floor: warm orange near the low sun, duskier toward
  // the far edge, so the canyon reads as sunset, not flat sand.
  const dusk = g.createLinearGradient(0, 0, 0, WORLD.height);
  dusk.addColorStop(0, '#f2a45e');
  dusk.addColorStop(0.45, '#e5a05e');
  dusk.addColorStop(0.75, '#cf8a4c');
  dusk.addColorStop(1, '#b96f3e');
  g.fillStyle = dusk;
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  // Low-sun glow removed in v2 size pass: the radial alpha wash doubled
  // per-pixel colour variation and pushed the cover PNG over 256 KiB.
  // The vertical dusk gradient alone carries the sunset read.
  for (let i = 0; i < 46; i += 1) {
    g.fillStyle = rng() > 0.5 ? SAND_DARK : '#e8b878';
    g.globalAlpha = 0.25 + rng() * 0.2;
    g.beginPath();
    g.ellipse(range(rng, 0, WORLD.width), range(rng, 0, WORLD.height), range(rng, 90, 260), range(rng, 40, 110), rng() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Speckles: stones and scrub.
  for (let i = 0; i < 900; i += 1) {
    g.fillStyle = rng() > 0.5 ? '#b57e42' : '#f0c184';
    g.globalAlpha = 0.25 + rng() * 0.45;
    g.fillRect(range(rng, 0, WORLD.width), range(rng, 0, WORLD.height), 2 + rng() * 3, 2 + rng() * 3);
  }
  g.globalAlpha = 1;
  // Scrub bushes, kept off the asphalt.
  for (let i = 0; i < 170; i += 1) {
    const x = range(rng, 20, WORLD.width - 20);
    const y = range(rng, 20, WORLD.height - 20);
    g.fillStyle = '#7a8c3f';
    g.globalAlpha = 0.5 + rng() * 0.4;
    g.beginPath();
    g.arc(x, y, 4 + rng() * 7, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Canyon strata: layered rock bands hugging the outer side of the
  // loop (outward = away from the track centroid), plus scattered slabs.
  const cx = track.samples.reduce((a, s) => a + s.x, 0) / track.samples.length;
  const cy = track.samples.reduce((a, s) => a + s.y, 0) / track.samples.length;
  const strata = ['#a85f2a', '#8f4a20', '#c07a3a'];
  for (let band = 0; band < 3; band += 1) {
    const off = TRACK_HALF_WIDTH + 16 + band * 18;
    g.strokeStyle = strata[band];
    // Solid bands (no alpha): flat rock colours compress far better than
    // translucent ones over the gradient, and read just as well.
    g.globalAlpha = 1;
    g.lineWidth = 16 - band * 2;
    g.lineJoin = 'round';
    g.beginPath();
    track.samples.forEach((s, i) => {
      const dx = s.x - cx;
      const dy = s.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const px = s.x + (dx / d) * off;
      const py = s.y + (dy / d) * off;
      if (i % 4 !== 0) return;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
    g.closePath();
    g.stroke();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 40; i += 1) {
    const s = track.samples[Math.floor(rng() * track.samples.length)];
    const dx = s.x - cx;
    const dy = s.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const off = TRACK_HALF_WIDTH + 60 + rng() * 220;
    const rx = s.x + (dx / d) * off + (rng() - 0.5) * 60;
    const ry = s.y + (dy / d) * off + (rng() - 0.5) * 60;
    g.fillStyle = ['#9c5a24', '#7e4420', '#b06a30'][Math.floor(rng() * 3)];
    g.globalAlpha = 0.35 + rng() * 0.3;
    g.beginPath();
    g.ellipse(rx, ry, 10 + rng() * 30, 6 + rng() * 12, rng() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  const { samples } = track;
  const n = samples.length;
  // Track ribbon: wide asphalt, then the edge line, then the centre dashes.
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  samples.forEach((s, i) => { if (i === 0) g.moveTo(s.x, s.y); else g.lineTo(s.x, s.y); });
  g.closePath();
  g.strokeStyle = TRACK_ASPHALT;
  g.lineWidth = TRACK_HALF_WIDTH * 2;
  g.stroke();
  g.strokeStyle = TRACK_EDGE;
  g.lineWidth = TRACK_HALF_WIDTH * 2 + 8;
  g.globalAlpha = 0.9;
  g.stroke();
  g.globalAlpha = 1;
  g.beginPath();
  samples.forEach((s, i) => { if (i === 0) g.moveTo(s.x, s.y); else g.lineTo(s.x, s.y); });
  g.closePath();
  g.strokeStyle = TRACK_ASPHALT;
  g.lineWidth = TRACK_HALF_WIDTH * 2;
  g.stroke();
  // Centre dashes.
  g.strokeStyle = '#f5d76e';
  g.lineWidth = 4;
  g.setLineDash([26, 34]);
  g.beginPath();
  samples.forEach((s, i) => { if (i === 0) g.moveTo(s.x, s.y); else g.lineTo(s.x, s.y); });
  g.closePath();
  g.stroke();
  g.setLineDash([]);

  // Kerbs on the sharper corners: red/white blocks along the outer edge.
  for (let i = 0; i < n; i += 6) {
    const a = samples[i];
    const b = samples[(i + 4) % n];
    const turn = Math.abs(((b.angle - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (turn < 0.055) continue;
    const nx = -Math.sin(a.angle);
    const ny = Math.cos(a.angle);
    const side = turn > 0 ? 1 : -1;
    g.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#d23b2e' : '#f2ede2';
    g.save();
    g.translate(a.x + nx * side * (TRACK_HALF_WIDTH + 2), a.y + ny * side * (TRACK_HALF_WIDTH + 2));
    g.rotate(a.angle);
    g.fillRect(-8, -6, 16, 12);
    g.restore();
  }

  // Start / finish line: checkered band across the asphalt at sample 0.
  const s0 = samples[0];
  const nx = -Math.sin(s0.angle);
  const ny = Math.cos(s0.angle);
  for (let row = -3; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      g.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#f8f8f8';
      const px = s0.x + nx * (row * 9) - Math.cos(s0.angle) * 0 + Math.cos(s0.angle) * (col * 9 - 18);
      const py = s0.y + ny * (row * 9) + Math.sin(s0.angle) * (col * 9 - 18);
      g.save();
      g.translate(px, py);
      g.rotate(s0.angle);
      g.fillRect(-4.5, -4.5, 9, 9);
      g.restore();
    }
  }
  return canvas;
}

function drawCar(g, car) {
  const def = car.def;
  const L = def.bodyLen || CAR.length;
  const W = def.bodyWid || CAR.width;
  g.save();
  g.translate(car.x, car.y);
  g.rotate(car.angle);
  // Long sunset shadow, cast down-right away from the low sun.
  g.fillStyle = 'rgba(70,25,0,0.26)';
  g.beginPath();
  g.ellipse(11, 15, L / 2 + 4, W / 2 + 2, 0.35, 0, Math.PI * 2);
  g.fill();
  // Player halo so AURA (amber) stands out in a pack.
  if (def.isPlayer) {
    g.strokeStyle = 'rgba(255,176,32,0.30)';
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(0, 0, L / 2 + 7, W / 2 + 7, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(0, 0, L / 2 + 4, W / 2 + 4, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // Body silhouette: per-car nose shape, with a firm white outline.
  carBodyPath(g, L, W, def.nose);
  g.fillStyle = def.color;
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = 2;
  g.stroke();
  // Dark side skirts.
  g.fillStyle = def.dark;
  roundRect(g, -L / 2 + 2, -W / 2, L - 4, 5, 2);
  g.fill();
  roundRect(g, -L / 2 + 2, W / 2 - 5, L - 4, 5, 2);
  g.fill();
  // Nose stripe.
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(2, -3, L / 2 - 2, 6);
  // Spoiler (or a plain rear lip for the spoiler-less cars).
  if (def.spoiler) {
    g.fillStyle = def.dark;
    g.fillRect(-L / 2 - 3, -W / 2 - 1, 5, W + 2);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillRect(-L / 2 - 3, -W / 2 - 1, 5, 2);
  } else {
    g.fillStyle = def.dark;
    g.fillRect(-L / 2 - 1, -W / 2, 3, W);
  }
  // Windshield (front) and roof panel (rear) with the number on it.
  g.fillStyle = '#20242e';
  roundRect(g, 8, -W / 2 + 4, L / 2 - 10, W - 8, 4);
  g.fill();
  roundRect(g, -L / 2 + 8, -W / 2 + 4, 18, W - 8, 4);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(10, -W / 2 + 5, 4, W - 10);
  // Number on the roof, bigger than v1 so it reads at contact-sheet size.
  g.fillStyle = '#ffffff';
  g.font = 'bold 14px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(car.gridNumber || ''), -L / 2 + 17, 0);
  g.restore();
}

/** Trace one car body's outline: pointed nose, or a rounded/flat rect. */
function carBodyPath(g, L, W, nose) {
  const hl = L / 2;
  const hw = W / 2;
  const r = nose === 'flat' ? 3 : 8;
  g.beginPath();
  if (nose === 'pointed') {
    g.moveTo(-hl + r, -hw);
    g.lineTo(hl - 10, -hw);
    g.quadraticCurveTo(hl + 4, 0, hl - 10, hw);
    g.lineTo(-hl + r, hw);
    g.quadraticCurveTo(-hl, hw, -hl, hw - r);
    g.lineTo(-hl, -hw + r);
    g.quadraticCurveTo(-hl, -hw, -hl + r, -hw);
  } else {
    g.moveTo(-hl + r, -hw);
    g.arcTo(hl, -hw, hl, hw, r);
    g.arcTo(hl, hw, -hl, hw, r);
    g.arcTo(-hl, hw, -hl, -hw, r);
    g.arcTo(-hl, -hw, hl, -hw, r);
  }
  g.closePath();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function formatTime(seconds) {
  if (!seconds || !isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function drawHud(g, world) {
  const player = world.player;
  const lap = Math.min(player.lap, RACE_LAPS);
  g.textBaseline = 'alphabetic';
  // Top-left: lap + position.
  g.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(g, 16, 14, 250, 84, 10);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold 26px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText(`LAP ${lap}/${RACE_LAPS}`, 30, 46);
  g.font = 'bold 20px system-ui, sans-serif';
  g.fillStyle = '#ffd34d';
  g.fillText(`P${player.position || 6} / 6`, 30, 76);
  g.fillStyle = '#c8ccd4';
  g.font = '15px system-ui, sans-serif';
  g.fillText(formatTime(world.raceTime), 150, 76);
  // Top-right: speed.
  const kmh = Math.round(player.speed * 0.9);
  g.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(g, VIEW.width - 216, 14, 200, 84, 10);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold 40px system-ui, sans-serif';
  g.textAlign = 'right';
  g.fillText(String(kmh), VIEW.width - 66, 58);
  g.font = 'bold 15px system-ui, sans-serif';
  g.fillStyle = '#c8ccd4';
  g.fillText('km/h', VIEW.width - 30, 58);
  g.font = '13px system-ui, sans-serif';
  g.fillText(player.bestLap ? `BEST ${formatTime(player.bestLap)}` : 'BEST --:--.---', VIEW.width - 30, 84);
  // Bottom-right: minimap.
  const mw = 210;
  const mh = 132;
  const mx = VIEW.width - mw - 16;
  const my = VIEW.height - mh - 16;
  g.fillStyle = 'rgba(12,14,20,0.72)';
  roundRect(g, mx - 6, my - 6, mw + 12, mh + 12, 10);
  g.fill();
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  g.strokeStyle = '#9aa0ad';
  g.lineWidth = 5;
  g.lineJoin = 'round';
  g.beginPath();
  world.track.samples.forEach((s, i) => {
    const px = mx + s.x * sx;
    const py = my + s.y * sy;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  });
  g.closePath();
  g.stroke();
  for (const car of world.cars) {
    g.fillStyle = car.def.color;
    g.beginPath();
    g.arc(mx + car.x * sx, my + car.y * sy, car.def.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    g.fill();
    if (car.def.isPlayer) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.stroke();
    }
  }
  // Bottom-left: controls reminder (small, off the road).
  g.fillStyle = 'rgba(12,14,20,0.55)';
  roundRect(g, 16, VIEW.height - 44, 380, 28, 8);
  g.fill();
  g.fillStyle = '#dfe3ea';
  g.font = '13px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText('Arrows / WASD drive · Space brake · P pause · M mute', 26, VIEW.height - 25);
  // Centre flash message.
  if (world.messageTime > 0) {
    g.fillStyle = '#ffd34d';
    g.font = 'bold 54px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(world.message, VIEW.width / 2, 200);
  }
}

function drawTitle(g, world) {
  g.fillStyle = 'rgba(10,10,16,0.45)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = '#ffd34d';
  g.font = 'bold 84px system-ui, sans-serif';
  g.fillText('EMBERLINE GP', VIEW.width / 2, 220);
  g.fillStyle = '#ffffff';
  g.font = 'bold 26px system-ui, sans-serif';
  g.fillText('Sunset canyon circuit · 6 cars · 3 laps', VIEW.width / 2, 268);
  g.font = '19px system-ui, sans-serif';
  g.fillStyle = '#e8ebf0';
  g.fillText('Out-brake the field into the hairpin. Mind the dust off the racing line.', VIEW.width / 2, 306);
  g.fillStyle = '#ffd34d';
  g.font = 'bold 24px system-ui, sans-serif';
  g.fillText('Press ENTER to race', VIEW.width / 2, 380);
  g.fillStyle = '#c8ccd4';
  g.font = '16px system-ui, sans-serif';
  g.fillText('Arrows / WASD to drive · Space to brake · P pause · M mute', VIEW.width / 2, 416);
  g.font = '15px system-ui, sans-serif';
  g.fillText('AURA (amber) is you — COMET · VEX · RUST · MOSS · SLATE chase you down.', VIEW.width / 2, 452);
  // Show cars fill the empty right side: COMET parked behind AURA, both
  // drawn big and bright on top of the dimmed backdrop.
  g.save();
  g.translate(1020, 600);
  g.scale(2.2, 2.2);
  drawCar(g, { x: -70, y: 26, angle: -0.45, def: CARS[1], gridNumber: 1 });
  drawCar(g, { x: 0, y: 0, angle: -0.45, def: CARS[0], gridNumber: 4 });
  g.restore();
}

function drawCountdown(g, world) {
  const n = Math.ceil(world.countdown);
  g.textAlign = 'center';
  g.fillStyle = 'rgba(10,10,16,0.35)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.fillStyle = '#ffffff';
  g.font = 'bold 120px system-ui, sans-serif';
  g.fillText(String(Math.max(1, n)), VIEW.width / 2, VIEW.height / 2 + 40);
  g.font = 'bold 24px system-ui, sans-serif';
  g.fillStyle = '#ffd34d';
  g.fillText('Lights out in a moment — hold the throttle!', VIEW.width / 2, VIEW.height / 2 + 96);
}

function drawFinish(g, world) {
  g.fillStyle = 'rgba(10,10,16,0.62)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  const player = world.player;
  g.fillStyle = '#ffd34d';
  g.font = 'bold 64px system-ui, sans-serif';
  g.fillText(player.position === 1 ? 'YOU WIN!' : `P${player.position} — RACE OVER`, VIEW.width / 2, 150);
  g.fillStyle = '#ffffff';
  g.font = '20px system-ui, sans-serif';
  g.fillText(`Your time ${formatTime(player.finishTime || world.raceTime)} · Best lap ${formatTime(player.bestLap)}`, VIEW.width / 2, 196);
  const rows = world.standings.length ? world.standings : world.cars;
  rows.forEach((car, i) => {
    const y = 248 + i * 44;
    const isPlayer = car.def.isPlayer;
    g.fillStyle = isPlayer ? 'rgba(255,211,77,0.25)' : 'rgba(255,255,255,0.08)';
    roundRect(g, VIEW.width / 2 - 300, y - 28, 600, 36, 8);
    g.fill();
    g.fillStyle = isPlayer ? '#ffd34d' : '#ffffff';
    g.font = 'bold 20px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(`P${i + 1}`, VIEW.width / 2 - 284, y);
    g.fillStyle = car.def.color;
    g.fillRect(VIEW.width / 2 - 236, y - 16, 16, 16);
    g.fillStyle = '#ffffff';
    g.fillText(car.def.name, VIEW.width / 2 - 210, y);
    g.textAlign = 'right';
    g.fillText(car.finished ? formatTime(car.finishTime) : 'DNF', VIEW.width / 2 + 284, y);
  });
  g.fillStyle = '#e8ebf0';
  g.font = '19px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('Press R to race again', VIEW.width / 2, 248 + rows.length * 44 + 30);
}

/** Draw one frame of the game onto the canvas context `g`. */
export function render(g, world) {
  if (!backdrop) backdrop = paintBackdrop(world.track);
  const player = world.player;
  // Camera: follow the player, clamped to the world.
  const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2));
  g.save();
  g.clearRect(0, 0, VIEW.width, VIEW.height);
  g.translate(-camX, -camY);
  g.drawImage(backdrop, 0, 0);
  // Skid marks.
  for (const mark of world.skidMarks) {
    g.save();
    g.translate(mark.x, mark.y);
    g.rotate(mark.angle);
    g.globalAlpha = Math.min(0.55, mark.life * 0.55);
    g.fillStyle = '#1c1c20';
    g.fillRect(-7, -2.5, 14, 5);
    g.restore();
  }
  g.globalAlpha = 1;
  // Dust puffs.
  for (const p of world.particles) {
    g.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.5;
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Cars, backmarkers first so the leaders draw on top.
  const sorted = [...world.cars].sort((a, b) => a.progress - b.progress);
  for (const car of sorted) drawCar(g, car);
  // Speed lines at high speed.
  if (player.speed > 240 && world.screen === SCREEN_RACE) {
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 2;
    const rng = mulberry32(1234 + Math.floor(world.raceTime * 60));
    for (let i = 0; i < 10; i += 1) {
      const lx = player.x + range(rng, -500, 500);
      const ly = player.y + range(rng, -300, 300);
      g.beginPath();
      g.moveTo(lx, ly);
      g.lineTo(lx - Math.cos(player.angle) * 40, ly - Math.sin(player.angle) * 40);
      g.stroke();
    }
  }
  g.restore();
  if (world.screen === SCREEN_RACE || world.screen === SCREEN_COUNTDOWN) drawHud(g, world);
  if (world.screen === SCREEN_TITLE) drawTitle(g, world);
  if (world.screen === SCREEN_COUNTDOWN) drawCountdown(g, world);
  if (world.screen === SCREEN_FINISH) drawFinish(g, world);
}
