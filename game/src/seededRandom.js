// seededRandom.js — deterministic randomness for AURORA RUN.
// One job: every random number in the game comes from a seed, so the same seed
// always builds the same fjord, the same stars and the same gusts. Math.random
// is never used anywhere in the game.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stable 32-bit hash of a string, so named things (a tree row, a star) keep their seed.
export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Smooth 1D value noise in [-1, 1] from a seeded hash grid.
export function makeNoise1D(seed) {
  const rand = mulberry32(seed);
  const grid = new Float32Array(512);
  for (let i = 0; i < grid.length; i++) grid[i] = rand() * 2 - 1;
  const fade = (t) => t * t * (3 - 2 * t);
  return function noise1(x) {
    const xi = Math.floor(x);
    const xf = x - xi;
    const a = grid[((xi % 512) + 512) % 512];
    const b = grid[(((xi + 1) % 512) + 512) % 512];
    return a + (b - a) * fade(xf);
  };
}

// Smooth 2D value noise in [-1, 1]; two octaves are layered by the caller.
export function makeNoise2D(seed) {
  const rand = mulberry32(seed);
  const size = 128;
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = rand() * 2 - 1;
  const fade = (t) => t * t * (3 - 2 * t);
  const at = (x, y) => grid[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  return function noise2(x, y) {
    const xi = Math.floor(x); const yi = Math.floor(y);
    const xf = x - xi; const yf = y - yi;
    const a = at(xi, yi); const b = at(xi + 1, yi);
    const c = at(xi, yi + 1); const d = at(xi + 1, yi + 1);
    const u = fade(xf); const v = fade(yf);
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
  };
}

// Pick a deterministic element from an array with a seeded rng.
export function pickFrom(rng, array) {
  return array[Math.floor(rng() * array.length)];
}
