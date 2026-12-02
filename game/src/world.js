// The race itself: grid placement, countdown, laps, positions, skid
// marks and dust, and the finish. Pure state + step; rendering lives in
// render.js and screenshots in shots.js.
import { CARS, COUNTDOWN_SECONDS, RACE_LAPS, STEP, TRACK_HALF_WIDTH } from './config.js';
import { makeCar, stepCar, updateLap } from './cars.js';
import { driveAI } from './ai.js';
import { buildTrack, nearestSample } from './track.js';
import { mulberry32 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';

export function makeWorld() {
  const track = buildTrack();
  const rng = mulberry32(20261203);
  const world = {
    track, rng,
    cars: [],
    screen: SCREEN_TITLE,
    countdown: 0,
    raceTime: 0,
    player: null,
    standings: [],
    skidMarks: [],
    particles: [],
    message: '',
    messageTime: 0,
  };
  resetRace(world);
  return world;
}

/** Put all six cars on the grid behind the start line, player last. */
export function resetRace(world) {
  const { track } = world;
  world.cars = [];
  // Grid: two columns, staggered rows, 70 px apart, facing the start line.
  const rows = [0, 1, 2];
  const cols = [0, 1];
  const order = [1, 3, 5, 0, 2, 4]; // AI ahead, player (index 0) at the back
  order.forEach((carIndex, slot) => {
    const def = CARS[carIndex];
    const row = rows[Math.floor(slot / 2)];
    const col = cols[slot % 2];
    const backDist = 60 + row * 78;
    const side = col === 0 ? -26 : 26;
    const idx = track.samples.length - Math.round(backDist / 2.4);
    const s = track.samples[idx];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const car = makeCar(def, s.x + nx * side, s.y + ny * side, s.angle);
    car.lastIndex = idx;
    car.gridNumber = slot + 1;
    world.cars.push(car);
  });
  // Player is CARS[0]; find it among the grid.
  world.player = world.cars.find((c) => c.def.isPlayer);
  world.screen = SCREEN_TITLE;
  world.countdown = COUNTDOWN_SECONDS;
  world.raceTime = 0;
  world.standings = [];
  world.skidMarks = [];
  world.particles = [];
  world.message = '';
  world.messageTime = 0;
}

export function startCountdown(world) {
  world.screen = SCREEN_COUNTDOWN;
  world.countdown = COUNTDOWN_SECONDS;
  world.raceTime = 0;
  for (const car of world.cars) {
    car.vx = 0; car.vy = 0; car.speed = 0;
    car.lap = 1; car.lapStart = 0; car.lapTimes = []; car.bestLap = 0;
    car.seenMid = false;
    car.finished = false; car.finishTime = 0; car.progress = 0;
  }
}

function leaveSkid(world, car) {
  const rearX = car.x - Math.cos(car.angle) * 16;
  const rearY = car.y - Math.sin(car.angle) * 16;
  const perpX = -Math.sin(car.angle);
  const perpY = Math.cos(car.angle);
  for (const side of [-9, 9]) {
    world.skidMarks.push({
      x: rearX + perpX * side, y: rearY + perpY * side,
      angle: car.angle, life: 1,
    });
  }
  if (world.skidMarks.length > 900) world.skidMarks.splice(0, world.skidMarks.length - 900);
}

function puffDust(world, car) {
  if (world.particles.length > 240) return;
  const rng = world.rng;
  world.particles.push({
    x: car.x - Math.cos(car.angle) * 18 + (rng() - 0.5) * 20,
    y: car.y - Math.sin(car.angle) * 18 + (rng() - 0.5) * 20,
    vx: (rng() - 0.5) * 30, vy: (rng() - 0.5) * 30,
    size: 5 + rng() * 7, life: 0.7 + rng() * 0.4, maxLife: 1.1,
    color: car.offTrack ? '#d8b98a' : '#cfcfcf',
  });
}

function rankCars(world) {
  const ranked = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ranked.forEach((car, i) => { car.position = i + 1; });
  return ranked;
}

/**
 * Advance the race one fixed step. `input` is the player's driving input
 * ({steer, throttle, brake}) plus the one-shot keys the caller already
 * translated; during countdown and title the cars hold still.
 */
export function stepWorld(world, input, dt) {
  if (world.screen === SCREEN_COUNTDOWN) {
    world.countdown -= dt;
    if (world.countdown <= 0) {
      world.screen = SCREEN_RACE;
      world.raceTime = 0;
    }
    return;
  }
  if (world.screen !== SCREEN_RACE) return;

  world.raceTime += dt;
  const player = world.player;
  for (const car of world.cars) {
    if (car.finished) continue;
    const drive = car.def.isPlayer
      ? input
      : driveAI(car, world.track, player.progress, dt);
    stepCar(car, drive, world.track, dt);
    updateLap(car, world.track, world.raceTime);
    if (car.drifting) leaveSkid(world, car);
    if (car.offTrack && car.speed > 60) puffDust(world, car);
    if (car.drifting && car.speed > 120) puffDust(world, car);
    if (car.lap > RACE_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = world.raceTime;
      if (car.def.isPlayer) {
        world.message = 'FINISH!';
        world.messageTime = 2.5;
      }
    }
  }
  for (const mark of world.skidMarks) mark.life -= dt * 0.08;
  world.skidMarks = world.skidMarks.filter((m) => m.life > 0);
  for (const p of world.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.messageTime > 0) world.messageTime -= dt;

  world.standings = rankCars(world);
  const allDone = world.cars.every((c) => c.finished);
  const playerDone = player.finished;
  if (allDone || (playerDone && world.raceTime - player.finishTime > 6)) {
    world.screen = SCREEN_FINISH;
    world.standings = rankCars(world);
  }
}

/** The player's current position (1..6), computed live. */
export function playerPosition(world) {
  rankCars(world);
  return world.player.position || 6;
}
