// kittiwakePlane.js — the Kittiwake twin-prop cargo plane: one job, the aircraft itself.
// Holds the flight state (position, attitude, throttle, fuel, hull) and the built-up
// 3D shape of the plane (fuselage, high wing, twin props, tail, skis, nav lights)
// as small flat-shaded polygon parts that the renderer projects.
import { PLANE } from './gameConfig.js';

// Fresh plane, parked in the air at the south end of the fjord, nose north.
export function createPlane() {
  return {
    x: 0, y: 150, z: 900, // metres; z falls as we fly north
    heading: 0, // 0 = north (-z), PI/2 = east, PI = south, 3PI/2 = west
    pitch: 0, roll: 0,
    speed: 58,
    throttle: 0.62,
    flaps: false,
    gearDown: true,
    fuel: PLANE.fuelCapacity,
    hull: PLANE.hullMax,
    verticalSpeed: 0,
    onGround: false,
    crashed: false,
    landed: false,
    propAngle: 0,
    bankTarget: 0,
  };
}

// A part is a list of 3D points in plane-local space (nose = -z, up = +y)
// plus a face colour. The renderer shades each part by its facing.
function part(points, color) { return { points, color }; }

// The whole airframe, built from boxes and wedges — it should read as assembled,
// not drawn: fuselage, high wing, two engine nacelles with spinning props,
// T-tail, belly cargo pod, skis, and glowing nav lights.
export function buildAirframe() {
  const P = [];
  const fuselage = '#a9bed6'; const belly = '#7e96b4'; const wing = '#d5e0ee';
  const accent = '#ff8c42'; const dark = '#2c3550'; const glass = '#7dd8ff';
  // Fuselage: a long tapered box, nose at -z.
  P.push(part([[-1.4, -0.4, -7], [1.4, -0.4, -7], [1.4, 0.9, -7], [-1.4, 0.9, -7]], glass)); // nose cap
  P.push(part([[-1.5, -0.6, -6.5], [1.5, -0.6, -6.5], [1.5, 1.1, 5], [-1.5, 1.1, 5]], fuselage)); // top
  P.push(part([[-1.5, -0.6, -6.5], [1.5, -0.6, -6.5], [1.5, -0.6, 5], [-1.5, -0.6, 5]], belly)); // belly
  P.push(part([[-1.5, -0.6, -6.5], [-1.5, 1.1, -6.5], [-1.5, 1.1, 5], [-1.5, -0.6, 5]], fuselage)); // left side
  P.push(part([[1.5, -0.6, -6.5], [1.5, 1.1, -6.5], [1.5, 1.1, 5], [1.5, -0.6, 5]], fuselage)); // right side
  P.push(part([[-1.2, -0.6, 5], [1.2, -0.6, 5], [0.9, 0.8, 6.4], [-0.9, 0.8, 6.4]], fuselage)); // tail cone top
  // Cockpit windows: a dark wedge on the nose top.
  P.push(part([[-1.1, 0.7, -6.2], [1.1, 0.7, -6.2], [1.2, 1.15, -4.4], [-1.2, 1.15, -4.4]], dark));
  // Orange cheatline stripe down each side.
  P.push(part([[-1.52, 0.15, -6], [-1.52, 0.55, -6], [-1.52, 0.55, 4.8], [-1.52, 0.15, 4.8]], accent));
  P.push(part([[1.52, 0.15, -6], [1.52, 0.55, -6], [1.52, 0.55, 4.8], [1.52, 0.15, 4.8]], accent));
  // High wing: one long slab with slightly tapered tips.
  P.push(part([[-9.5, 1.15, -1.6], [9.5, 1.15, -1.6], [8.6, 1.15, 0.9], [-8.6, 1.15, 0.9]], wing));
  P.push(part([[-9.5, 1.0, -1.6], [9.5, 1.0, -1.6], [8.6, 1.0, 0.9], [-8.6, 1.0, 0.9]], belly));
  P.push(part([[-9.5, 1.0, -1.6], [-9.5, 1.15, -1.6], [-8.6, 1.15, 0.9], [-8.6, 1.0, 0.9]], accent));
  P.push(part([[9.5, 1.0, -1.6], [9.5, 1.15, -1.6], [8.6, 1.15, 0.9], [8.6, 1.0, 0.9]], accent));
  // Engine nacelles under the wing + spinning prop discs (drawn as thin blades).
  for (const side of [-1, 1]) {
    const ex = side * 4.4;
    P.push(part([[ex - 0.9, 0.1, -2.6], [ex + 0.9, 0.1, -2.6], [ex + 0.9, 0.1, 0.6], [ex - 0.9, 0.1, 0.6]], dark));
    P.push(part([[ex - 0.9, 0.1, -2.6], [ex - 0.9, 1.0, -2.6], [ex - 0.9, 1.0, 0.6], [ex - 0.9, 0.1, 0.6]], dark));
    P.push(part([[ex + 0.9, 0.1, -2.6], [ex + 0.9, 1.0, -2.6], [ex + 0.9, 1.0, 0.6], [ex + 0.9, 0.1, 0.6]], dark));
    P.push(part([[ex - 0.7, 0.55, -2.75], [ex + 0.7, 0.55, -2.75], [ex + 0.7, 0.55, -2.55], [ex - 0.7, 0.55, -2.55]], '#3a4a6b'));
  }
  // T-tail: horizontal stabiliser on top of the fin.
  P.push(part([[-0.25, 1.2, 5.2], [0.25, 1.2, 5.2], [0.25, 3.4, 6.2], [-0.25, 3.4, 6.2]], wing));
  P.push(part([[-3.4, 3.3, 5.6], [3.4, 3.3, 5.6], [2.9, 3.3, 6.9], [-2.9, 3.3, 6.9]], wing));
  P.push(part([[-3.4, 3.45, 5.6], [3.4, 3.45, 5.6], [2.9, 3.45, 6.9], [-2.9, 3.45, 6.9]], accent));
  // Belly cargo pod + skis for snow strips.
  P.push(part([[-0.9, -0.6, -2], [0.9, -0.6, -2], [0.9, -0.6, 3.4], [-0.9, -0.6, 3.4]], belly));
  P.push(part([[-1.1, -1.5, -3.4], [1.1, -1.5, -3.4], [1.1, -1.5, -1.2], [-1.1, -1.5, -1.2]], dark));
  P.push(part([[-1.1, -1.5, 2.2], [1.1, -1.5, 2.2], [1.1, -1.5, 4.6], [-1.1, -1.5, 4.6]], dark));
  return P;
}

// Propeller blades for one engine, rotated by the prop angle (a blurred disc
// at speed, two blades when slow). Returns screen-space-ready local points.
export function propBlades(engineX, angle, radius) {
  const blades = [];
  for (let b = 0; b < 2; b++) {
    const a = angle + b * Math.PI;
    const dx = Math.cos(a) * radius; const dy = Math.sin(a) * radius;
    blades.push([
      [engineX - 0.12, 0.55 - dy * 0.12, -2.8],
      [engineX + dx * 0.14, 0.55 + dy, -2.8],
      [engineX - dx * 0.14, 0.55 - dy, -2.8],
    ]);
  }
  return blades;
}

// Rotate a local point by the plane's attitude: yaw (heading), then pitch, then roll.
export function rotatePoint(p, plane) {
  const [x, y, z] = p;
  // Roll about the forward (-z) axis.
  const cr = Math.cos(plane.roll); const sr = Math.sin(plane.roll);
  const xr = x * cr - y * sr; const yr = x * sr + y * cr;
  // Pitch about the x axis.
  const cp = Math.cos(plane.pitch); const sp = Math.sin(plane.pitch);
  const yp = yr * cp - z * sp; const zp = yr * sp + z * cp;
  // Yaw about the y axis (heading 0 = north, local nose -z -> world forward).
  const cy = Math.cos(plane.heading); const sy = Math.sin(plane.heading);
  const xw = xr * cy - zp * sy; const zw = xr * sy + zp * cy;
  return [xw, yp, zw];
}
