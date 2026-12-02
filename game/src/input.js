// Keyboard input: arrows / WASD to drive, Enter to start, R to restart,
// M to mute, P to pause. The state is plain booleans the world reads.
export function makeInput() {
  const input = {
    up: false, down: false, left: false, right: false,
    enter: false, restart: false, mute: false, pause: false,
  };
  const downMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };
  const pressMap = {
    Enter: 'enter', KeyR: 'restart', KeyM: 'mute', KeyP: 'pause',
  };
  window.addEventListener('keydown', (event) => {
    const held = downMap[event.code];
    if (held) { input[held] = true; event.preventDefault(); return; }
    const pressed = pressMap[event.code];
    if (pressed && !event.repeat) input[pressed] = true;
    if (event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const held = downMap[event.code];
    if (held) input[held] = false;
  });
  window.addEventListener('blur', () => {
    input.up = false; input.down = false;
    input.left = false; input.right = false;
  });
  /** Clear the one-shot keys after the world has read them. */
  input.consume = function consume() {
    input.enter = false; input.restart = false;
    input.mute = false; input.pause = false;
  };
  return input;
}
