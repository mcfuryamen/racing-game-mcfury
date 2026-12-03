// Emberline GP — shared tuning constants for the whole game.
// One place for every number that shapes how the race feels.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const RACE_LAPS = 3;
export const TRACK_HALF_WIDTH = 56;
export const CAR = { length: 46, width: 24 };
export const WORLD = { width: 2600, height: 1700 };

// Control points of the Emberline circuit: a closed loop with a long
// back straight, a hairpin, and an S-section through the canyon.
export const TRACK_POINTS = [
  [520, 420], [920, 285], [1420, 300], [1820, 265], [2160, 460],
  [2260, 800], [2010, 1060], [2110, 1360], [1760, 1510], [1300, 1420],
  [1010, 1560], [660, 1410], [410, 1150], [360, 750],
];

export const COUNTDOWN_SECONDS = 3;
export const FINISH_SLOWMO_SECONDS = 1.2;

// The six cars on the grid. Each has its own silhouette colour, name and
// handling character; the player drives the amber car, AURA.
export const CARS = [
  { name: 'AURA', color: '#ffb020', dark: '#c47a00', topSpeed: 342, accel: 235, grip: 3.4, handling: 2.55, isPlayer: true, bodyLen: 50, bodyWid: 26, nose: 'pointed', spoiler: true },
  { name: 'COMET', color: '#2fd6c8', dark: '#0f8a80', topSpeed: 338, accel: 232, grip: 3.3, handling: 2.5, isPlayer: false, bodyLen: 44, bodyWid: 22, nose: 'rounded', spoiler: false },
  { name: 'VEX', color: '#b678ff', dark: '#7a3fd1', topSpeed: 346, accel: 228, grip: 3.1, handling: 2.4, isPlayer: false, bodyLen: 48, bodyWid: 24, nose: 'pointed', spoiler: true },
  { name: 'RUST', color: '#ff6a3d', dark: '#c23a12', topSpeed: 334, accel: 240, grip: 3.5, handling: 2.65, isPlayer: false, bodyLen: 46, bodyWid: 27, nose: 'flat', spoiler: true },
  { name: 'MOSS', color: '#7ddc4a', dark: '#4a9a1e', topSpeed: 336, accel: 230, grip: 3.45, handling: 2.45, isPlayer: false, bodyLen: 42, bodyWid: 22, nose: 'rounded', spoiler: false },
  { name: 'SLATE', color: '#7ea8ff', dark: '#3f66c9', topSpeed: 340, accel: 234, grip: 3.2, handling: 2.6, isPlayer: false, bodyLen: 47, bodyWid: 23, nose: 'flat', spoiler: false },
];

// How much faster/slower the AI runs when far ahead/behind the player,
// so the field stays close for the whole race.
export const RUBBER_BAND = { aheadSlow: 0.94, behindFast: 1.05, range: 260 };
