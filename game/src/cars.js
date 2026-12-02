// One racing car: arcade physics with a drift feel. The car keeps a
// heading and a velocity vector; steering turns the heading, the engine
// pushes along it, and lateral grip bleeds off sideways slide — hard
// steering at speed makes the tail step out, which the renderer shows as
// skid marks and smoke.
import { CAR, TRACK_HALF_WIDTH } from './config.js';
import { isOnTrack, nearestSample, sampleDistance } from './track.js';

export function makeCar(def, x, y, angle) {
  return {
    def,
    x, y, angle,
    vx: 0, vy: 0,
    speed: 0,
    lap: 1,
    lastIndex: 0,
    seenMid: false,
    progress: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    offTrack: false,
    drifting: false,
    steer: 0,
    throttle: 0,
    brake: false,
  };
}

/** Normalise an angle to (-PI, PI]. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Step one car for `dt` seconds. `input` is {steer (-1..1), throttle
 * (0..1), brake (bool)}. Returns nothing; the car is mutated in place.
 */
export function stepCar(car, input, track, dt) {
  const { def } = car;
  const onTrack = isOnTrack(track, car.x, car.y);
  car.offTrack = !onTrack;

  // Forward speed along the heading.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const forwardSpeed = car.vx * fx + car.vy * fy;

  // Steering: sharper at low speed, lazier at the top end; weaker off-track.
  const steerAuthority = def.handling * (1 / (1 + Math.abs(forwardSpeed) * 0.0035));
  const gripFactor = onTrack ? 1 : 0.55;
  car.angle += input.steer * steerAuthority * gripFactor * dt * Math.sign(forwardSpeed || 1) * Math.min(1, Math.abs(forwardSpeed) / 40 + 0.25);

  // Engine and braking along the (new) heading.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const accel = def.accel * (onTrack ? 1 : 0.45);
  if (input.throttle > 0 && forwardSpeed < def.topSpeed) {
    car.vx += nfx * accel * input.throttle * dt;
    car.vy += nfy * accel * input.throttle * dt;
  }
  if (input.brake) {
    if (forwardSpeed > 12) {
      car.vx -= nfx * 420 * dt;
      car.vy -= nfy * 420 * dt;
    } else {
      // Reversing out of a spin.
      car.vx -= nfx * 140 * dt;
      car.vy -= nfy * 140 * dt;
    }
  }

  // Drag and rolling resistance, stronger off the asphalt.
  const drag = onTrack ? 0.35 : 1.1;
  car.vx -= car.vx * drag * dt;
  car.vy -= car.vy * drag * dt;

  // Lateral grip: kill sideways velocity, less so while drifting hard.
  const rx = -nfy;
  const ry = nfx;
  const lateral = car.vx * rx + car.vy * ry;
  const hardSteer = Math.abs(input.steer) > 0.7 && Math.abs(forwardSpeed) > 170;
  const grip = (hardSteer ? def.grip * 0.45 : def.grip) * (onTrack ? 1 : 0.5);
  car.vx -= rx * lateral * Math.min(1, grip * dt);
  car.vy -= ry * lateral * Math.min(1, grip * dt);
  car.drifting = hardSteer && Math.abs(lateral) > 55;

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Soft wall: if far outside the track, push back toward the centreline
  // and scrub speed instead of stopping dead.
  const near = nearestSample(track, car.x, car.y);
  if (near.dist > TRACK_HALF_WIDTH + 46) {
    const s = track.samples[near.index];
    const dx = s.x - car.x;
    const dy = s.y - car.y;
    const d = Math.hypot(dx, dy) || 1;
    car.x = s.x - (dx / d) * (TRACK_HALF_WIDTH + 46);
    car.y = s.y - (dy / d) * (TRACK_HALF_WIDTH + 46);
    car.vx *= 0.55;
    car.vy *= 0.55;
  }
}

/** Update lap counting and race progress for a car after it moved. */
export function updateLap(car, track, raceTime) {
  const near = nearestSample(track, car.x, car.y);
  const n = track.samples.length;
  const prev = car.lastIndex;
  car.lastIndex = near.index;
  // The car must have passed the middle of the lap before a start-line
  // crossing counts — the grid sits behind the line, so the first
  // crossing is the race start, not a completed lap.
  if (near.index > n * 0.4 && near.index < n * 0.6) car.seenMid = true;
  // Crossed the start line forward (index wrapped from high to low).
  if (car.seenMid && prev > n * 0.75 && near.index < n * 0.25) {
    car.seenMid = false;
    if (car.lap > 0) {
      const lapTime = raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    car.lap += 1;
    car.lapStart = raceTime;
  }
  const dist = sampleDistance(track, near.index);
  car.progress = (car.lap - 1) * track.length + dist;
}
