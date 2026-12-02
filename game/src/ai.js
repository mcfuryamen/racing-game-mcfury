// The AI drivers: each chases a point ahead on the centreline, brakes
// early for sharp corners, and rubber-bands gently toward the player so
// the field stays close for the whole race.
import { RUBBER_BAND } from './config.js';
import { angleDiff } from './cars.js';
import { pointAhead } from './track.js';

/**
 * Drive `car` for one step. `playerProgress` is the player's race
 * progress, used for the rubber band. Returns {steer, throttle, brake}.
 */
export function driveAI(car, track, playerProgress, dt) {
  void dt;
  const lookahead = 90 + car.speed * 0.55;
  const target = pointAhead(track, car.lastIndex, lookahead);
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDiff(wantAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Brake early when the corner ahead is sharp: look further and compare
  // the heading there with the heading here.
  const far = pointAhead(track, car.lastIndex, lookahead + 170);
  const corner = Math.abs(angleDiff(far.angle, target.angle));
  const cornerSpeed = 150 + Math.max(0, 1.1 - corner) * 260;
  const brake = car.speed > cornerSpeed;

  // Rubber band: ease off when far ahead of the player, push when behind.
  let topScale = 1;
  const gap = playerProgress - car.progress;
  if (gap < -RUBBER_BAND.range) topScale = RUBBER_BAND.aheadSlow;
  else if (gap > RUBBER_BAND.range) topScale = RUBBER_BAND.behindFast;
  const throttle = brake ? 0 : (car.speed < car.def.topSpeed * topScale ? 1 : 0.25);
  return { steer, throttle, brake };
}
