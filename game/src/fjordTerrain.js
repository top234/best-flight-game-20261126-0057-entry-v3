// fjordTerrain.js — the Arctic fjord the Kittiwake flies: one job, the world itself.
// Builds a seeded heightfield (snowy ridges, a dark water channel, a frozen lake,
// a pine forest, a lit research station and a lit runway) and answers heightAt(x, z)
// so physics, camera and rendering all agree on where the ground is.
import { WORLD_SEED, WORLD_HALF, FJORD_HALF_WIDTH, RUNWAY, STATION, PALETTE } from './gameConfig.js';
import { mulberry32, makeNoise2D } from './seededRandom.js';

const noise = makeNoise2D(WORLD_SEED);
const noiseFine = makeNoise2D(WORLD_SEED + 77);

// Height of the ground at world (x, z). Water sits at SEA_LEVEL in the channel.
export function heightAt(x, z) {
  // Distance from the fjord centreline, in metres.
  const d = Math.abs(x);
  // Valley floor: flat water near the centre, rising ridges out to the sides.
  const ridge = Math.max(0, (d - FJORD_HALF_WIDTH) / 900);
  const mountains = Math.pow(ridge, 1.6) * 420;
  // Rolling hills everywhere, stronger on the ridges.
  const hills = noise(x * 0.0016, z * 0.0016) * 26
    + noiseFine(x * 0.006, z * 0.006) * 7 * (0.3 + ridge);
  // A frozen lake basin west of the fjord, around (-900, -900).
  const lakeDx = x + 900; const lakeDz = z + 900;
  const lakeDist = Math.sqrt(lakeDx * lakeDx + lakeDz * lakeDz);
  const lakeDip = lakeDist < 260 ? -26 * (1 - lakeDist / 260) : 0;
  let h = mountains + hills + lakeDip;
  // The fjord channel itself is water: clamp the floor just under the surface.
  // (Before the benches below, so the runway and the station can rise out of it.)
  if (d < FJORD_HALF_WIDTH) h = Math.min(h, -4);
  // Flatten the runway bench so the strip is landable: full height 8 m inside
  // the edge, fading out 8 m beyond it (the strip is only 42 m wide, so the
  // fade must be shorter than half the width or the centre never flattens).
  const rdx = x - RUNWAY.centerX; const rdz = z - RUNWAY.centerZ;
  const edgeDist = Math.max(Math.abs(rdx) - RUNWAY.width / 2, Math.abs(rdz) - RUNWAY.length / 2);
  if (edgeDist < 8) {
    const t = Math.max(0, Math.min(1, (8 - edgeDist) / 16));
    h = h * (1 - t) + RUNWAY.elevation * t;
  }
  // The station bench: flat ground for the buildings and the drop circle.
  const sdx = x - STATION.x; const sdz = z - STATION.z;
  const sDist = Math.sqrt(sdx * sdx + sdz * sdz);
  if (sDist < 200) {
    const t = Math.min(1, (200 - sDist) / 120);
    h = h * (1 - t) + 16 * t;
  }
  return h;
}

export function isWater(x, z) {
  return Math.abs(x) < FJORD_HALF_WIDTH && heightAt(x, z) < 2;
}

// Snow colour for a terrain patch: lit faces bright, shaded faces deep blue.
export function snowShade(height, slope, sunSide) {
  const bright = Math.max(0, Math.min(1, 0.55 + height / 500 - slope * 0.9 + sunSide * 0.25));
  if (height < 4) return PALETTE.seaDark; // water is drawn by the caller instead
  const mix = (a, b, t) => a + (b - a) * t;
  const r = Math.round(mix(0x5b, 0xdb, bright));
  const g = Math.round(mix(0x7d, 0xea, bright));
  const b = Math.round(mix(0xb1, 0xfe, bright));
  return `rgb(${r},${g},${b})`;
}

// One pine tree: position + size, placed only where the ground can hold it.
export function buildPineForest(count) {
  const rng = mulberry32(WORLD_SEED + 5150);
  const trees = [];
  let guard = 0;
  while (trees.length < count && guard++ < count * 40) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 200);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 200);
    if (Math.abs(x) < FJORD_HALF_WIDTH + 60) continue; // not in the water
    const h = heightAt(x, z);
    if (h < 6 || h > 190) continue; // pines grow on the low slopes, not the peaks
    const nearRunway = Math.abs(x - RUNWAY.centerX) < 160 && Math.abs(z - RUNWAY.centerZ) < 500;
    if (nearRunway) continue;
    trees.push({ x, z, y: h, size: 14 + rng() * 16, lean: (rng() - 0.5) * 0.2 });
  }
  return trees;
}

// The slalom gates: six glowing rings threading the fjord from south to north.
export function buildRingCourse() {
  const rng = mulberry32(WORLD_SEED + 9021);
  const rings = [];
  for (let i = 0; i < 6; i++) {
    const z = -260 - i * 330;
    const x = (i % 2 === 0 ? -1 : 1) * (40 + rng() * 70);
    const y = 95 + i * 22 + rng() * 30;
    rings.push({ x, y, z, radius: 26, passed: false, index: i });
  }
  return rings;
}

// The research station: three lit buildings and a beacon mast by the runway.
export function buildStation() {
  return {
    x: STATION.x, z: STATION.z, y: heightAt(STATION.x, STATION.z),
    buildings: [
      { dx: -18, dz: -30, w: 34, d: 22, h: 12, windows: 5 },
      { dx: 22, dz: 6, w: 26, d: 18, h: 9, windows: 4 },
      { dx: -8, dz: 42, w: 20, d: 16, h: 15, windows: 3 },
    ],
    beacon: { dx: 52, dz: -58, height: 46 },
  };
}

// Runway edge lights: warm dots down both sides plus threshold bars.
export function buildRunwayLights() {
  const lights = [];
  const halfLen = RUNWAY.length / 2;
  for (let s = -halfLen; s <= halfLen; s += 62) {
    lights.push({ x: RUNWAY.centerX - RUNWAY.width / 2, z: RUNWAY.centerZ + s, color: PALETTE.runwayEdge });
    lights.push({ x: RUNWAY.centerX + RUNWAY.width / 2, z: RUNWAY.centerZ + s, color: PALETTE.runwayEdge });
  }
  for (let i = -2; i <= 2; i++) {
    lights.push({ x: RUNWAY.centerX + i * 8, z: RUNWAY.centerZ - halfLen, color: PALETTE.runwayWarm });
    lights.push({ x: RUNWAY.centerX + i * 8, z: RUNWAY.centerZ + halfLen, color: PALETTE.panelGreen });
  }
  return lights;
}

// Stars for the night sky: fixed positions on the dome, seeded once.
export function buildStars(count) {
  const rng = mulberry32(WORLD_SEED + 31337);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      azimuth: rng() * Math.PI * 2,
      elevation: 0.08 + rng() * 1.2,
      size: 0.6 + rng() * 1.6,
      twinklePhase: rng() * Math.PI * 2,
    });
  }
  return stars;
}
