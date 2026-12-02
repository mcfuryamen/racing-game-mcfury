// The Emberline circuit: a closed Catmull-Rom spline through the control
// points, sampled into a dense centreline with a heading at every sample.
// Also answers "where on the track is this point?" for lap counting,
// positions, AI steering and off-track checks.
import { TRACK_POINTS, TRACK_HALF_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

/** Catmull-Rom interpolation of four control points at t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: [{x, y, angle, dist}] with dist in px. */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, angle: 0, dist: 0 });
    }
  }
  let total = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    if (i > 0) {
      const prev = samples[i - 1];
      total += Math.hypot(a.x - prev.x, a.y - prev.y);
    }
    a.dist = total;
  }
  // Close the loop: the last sample's distance to the first.
  const last = samples[samples.length - 1];
  const first = samples[0];
  const closing = Math.hypot(first.x - last.x, first.y - last.y);
  return { samples, length: total + closing };
}

/** Wrap an index into the samples array. */
export function wrapIndex(track, i) {
  const n = track.samples.length;
  return ((i % n) + n) % n;
}

/**
 * The nearest centreline sample to (x, y): coarse pass over every 8th
 * sample, then a fine pass around the winner. Returns {index, dist}.
 */
export function nearestSample(track, x, y) {
  const { samples } = track;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < samples.length; i += 8) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let i = best - 8; i <= best + 8; i += 1) {
    const j = wrapIndex(track, i);
    const dx = samples[j].x - x;
    const dy = samples[j].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = j; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Distance along the track (px from the start line) of sample `index`. */
export function sampleDistance(track, index) {
  return track.samples[wrapIndex(track, index)].dist;
}

/** True when the point is on the asphalt (inside the track half-width). */
export function isOnTrack(track, x, y) {
  return nearestSample(track, x, y).dist <= TRACK_HALF_WIDTH;
}

/** The centreline point `ahead` px ahead of sample `index`. */
export function pointAhead(track, index, ahead) {
  const { samples, length } = track;
  const start = samples[wrapIndex(track, index)].dist;
  let target = (start + ahead) % length;
  // Binary search the sample whose dist is closest to target.
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].dist < target) lo = mid + 1;
    else hi = mid;
  }
  return samples[wrapIndex(track, lo)];
}
