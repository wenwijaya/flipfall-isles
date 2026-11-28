// Deterministic pseudo-randomness for Flipfall Isles. Everything the world
// needs (island silhouettes, ore spots, tile speckles, stars) is derived from
// the seed through these helpers, so seed 7 always builds the same isles.

/** Mulberry32: a small, fast, well-mixed 32-bit generator returning [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable [0, 1) value for a coordinate pair and seed: no state, no order. */
export function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smoothed 1D value noise in [0, 1), used for island skylines and thickness. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash2(i, 0, seed);
  const b = hash2(i + 1, 0, seed);
  const t = f * f * (3 - 2 * f);
  return a + (b - a) * t;
}

/** Two octaves, for a skyline with both a long swell and small bumps. */
export function noise2(x, seed = 0) {
  return noise1(x, seed) * 0.68 + noise1(x * 2.7 + 13.5, seed + 101) * 0.32;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const approach = (value, target, step) =>
  value < target ? Math.min(value + step, target) : Math.max(value - step, target);

/** Picks one element of an array with a [0,1) value. */
export function pick(list, r) {
  return list[Math.min(list.length - 1, Math.floor(r * list.length))];
}

/** Rounds a pixel coordinate to whole pixels: crisp art at any scale. */
export const snap = (v) => Math.round(v);
