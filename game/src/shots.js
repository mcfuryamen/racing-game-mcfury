// Screenshot scenes (?shot=title|race|drift|finish). Each one plays the
// real race forward from a fresh grid for a fixed number of steps, with
// the player driven by a simple autopilot (steer at a lookahead point,
// brake for sharp corners), so every frame is what a short game really
// looks like — and the same seed always gives the same frame.
import { STEP } from './config.js';
import { driveAI } from './ai.js';
import { resetRace, startCountdown, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE, stepWorld } from './world.js';

const SAMPLE = STEP;

/** Steer the player like the AI does, but a touch braver on the throttle. */
function autopilot(world) {
  const player = world.player;
  const drive = driveAI(player, world.track, player.progress, SAMPLE);
  return { steer: drive.steer, throttle: drive.throttle, brake: drive.brake };
}

/**
 * Set `world` to the named scene and return nothing; the main loop draws
 * whatever screen the world is on. Scenes: title, race, drift, finish.
 */
export function stageShot(name, world) {
  resetRace(world);
  if (name === 'title') {
    world.screen = SCREEN_TITLE;
    return;
  }
  startCountdown(world);
  world.countdown = 0;
  world.screen = SCREEN_RACE;
  world.raceTime = 0;
  const seconds = name === 'finish' ? 240 : name === 'drift' ? 34 : 52;
  for (let i = 0; i < seconds / SAMPLE; i += 1) {
    stepWorld(world, autopilot(world), SAMPLE);
    if (world.screen === SCREEN_FINISH) break;
  }
  if (name === 'finish' && world.screen !== SCREEN_FINISH) {
    // Force the results screen: mark everyone finished in race order.
    const ranked = [...world.cars].sort((a, b) => b.progress - a.progress);
    ranked.forEach((car, i) => {
      car.finished = true;
      car.finishTime = world.raceTime + i * 2.4;
      car.position = i + 1;
    });
    world.standings = ranked;
    world.screen = SCREEN_FINISH;
  }
  if (name === 'drift') {
    // The drift shot wants the player mid-slide through the hairpin: run
    // on until the player is actually drifting, or 20 s more at most.
    for (let i = 0; i < 20 / SAMPLE && !world.player.drifting; i += 1) {
      stepWorld(world, { steer: 1, throttle: 1, brake: false }, SAMPLE);
    }
  }
}
