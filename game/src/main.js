// Emberline GP — entry point: the game loop, screens, countdown beeps,
// pause and restart. With ?shot=title|race|drift|finish the page stages
// a deterministic screenshot scene instead of starting interactively.
import { STEP, VIEW } from './config.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { render } from './render.js';
import { makeWorld, resetRace, startCountdown, stepWorld, SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const world = makeWorld();
const input = makeInput();
const audio = makeAudio();
let paused = false;
let accumulator = 0;
let lastTime = performance.now();
let lastBeepSecond = -1;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  render(ctx, world);
} else {
  requestAnimationFrame(frame);
}

function playerDrive() {
  return {
    steer: (input.right ? 1 : 0) - (input.left ? 1 : 0),
    throttle: input.up ? 1 : 0,
    brake: input.down,
  };
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (input.mute) audio.muted = !audio.muted;
  if (input.pause && (world.screen === SCREEN_RACE || paused)) paused = !paused;
  if (input.restart && (world.screen === SCREEN_FINISH || world.screen === SCREEN_RACE)) {
    resetRace(world);
    paused = false;
  }
  if (input.enter && world.screen === SCREEN_TITLE) {
    audio.ensure();
    startCountdown(world);
    lastBeepSecond = -1;
  }
  if (world.screen === SCREEN_TITLE && (input.up || input.down)) audio.ensure();
  input.consume();

  if (!paused) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (world.screen === SCREEN_COUNTDOWN) {
        const second = Math.ceil(world.countdown);
        if (second !== lastBeepSecond && second >= 1) {
          audio.countdownBeep(false);
          lastBeepSecond = second;
        }
      }
      const wasRacing = world.screen === SCREEN_RACE;
      stepWorld(world, playerDrive(), STEP);
      if (wasRacing && world.screen === SCREEN_FINISH) audio.fanfare();
      if (world.screen === SCREEN_RACE && world.countdown <= 0 && world.raceTime < STEP * 2) {
        audio.countdownBeep(true);
      }
    }
  }
  audio.update(world.player.speed, world.player.drifting, world.screen === SCREEN_RACE && !paused);
  render(ctx, world);
}
