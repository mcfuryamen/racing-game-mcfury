// A tiny seeded random generator (mulberry32) so the race, the track
// decoration and every screenshot scene are exactly reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max) from the given generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}
