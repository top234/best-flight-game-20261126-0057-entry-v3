// gameConfig.js — every tunable number for AURORA RUN lives here and nowhere else.
// One job: constants. No logic, no rendering, no state. Change a feel here, not in code.
export const GAME_TITLE = 'AURORA RUN';
export const GAME_SUBTITLE = 'Fjord Courier — Kittiwake night cargo';
export const WORLD_SEED = 20261126;

// Canvas the game draws into (CSS scales it to the window; screenshots are 1280x720).
export const VIEW_W = 1280;
export const VIEW_H = 720;

// World: metres. The fjord runs north (towards -z) between two snowy ridges.
export const WORLD_HALF = 2600; // terrain spans -2600..2600 on x and z
export const FJORD_HALF_WIDTH = 200; // water channel |x| < 200
export const SEA_LEVEL = 2;

// The twin-prop cargo plane "Kittiwake".
export const PLANE = {
  maxSpeed: 92, // m/s at full throttle, level
  cruiseSpeed: 62,
  stallSpeed: 27, // below this the wing stops flying
  maxClimbRate: 9,
  turnRate: 0.55, // rad/s at full bank
  pitchRate: 0.5,
  rollRate: 1.6,
  throttleStep: 0.55, // per second held
  fuelCapacity: 100,
  fuelBurnPerSec: 0.55, // at full throttle
  fuelBurnIdle: 0.12,
  hullMax: 100,
  landingSpeedMax: 52, // touch down faster and the gear complains
  sinkRateMax: 3.2, // touch down harder and the hull takes damage
  flapDrag: 0.35, // flaps slow the plane and steepen the approach
  brakeDecel: 14,
};

// Wind: a steady arctic crosswind plus slow seeded gusts.
export const WIND = { baseX: 3.0, baseZ: -1.5, gustAmp: 3.5, gustPeriodSec: 23 };

// Night palette: high contrast so a shrunken contact sheet still reads.
export const PALETTE = {
  skyTop: '#020617',
  skyMid: '#0a1a3d',
  skyHorizon: '#274b7a',
  auroraGreen: '#39ff9e',
  auroraTeal: '#2ee6c8',
  auroraViolet: '#9d7bff',
  snowLit: '#dbeafe',
  snowShade: '#8fb0dd',
  snowDeep: '#5b7db1',
  rockDark: '#2c3550',
  pineDark: '#0d2b1d',
  pineLit: '#1d5c38',
  seaDark: '#04122e',
  seaGlint: '#1d5fa8',
  iceLake: '#bfe3f5',
  runwayWarm: '#ffb347',
  runwayEdge: '#ffd28a',
  beaconRed: '#ff4d4d',
  panelAmber: '#ffb454',
  panelGreen: '#5cff9d',
  panelRed: '#ff6b5e',
  hudText: '#eaf6ff',
  hudDim: '#9fc3e8',
};

// Missions: three different jobs for one plane.
export const MISSIONS = {
  rings: {
    id: 'rings', key: '1', name: 'FJORD SLALOM',
    blurb: 'Thread 6 glowing gates down the fjord. Clean lines pay, wide turns cost time.',
    ringCount: 6, ringRadius: 26, timeLimitSec: 240, scorePerRing: 500,
  },
  drop: {
    id: 'drop', key: '2', name: 'SUPPLY DROP',
    blurb: 'Three crates for the research station. Drop inside the lit circle, low and slow.',
    crateCount: 3, targetRadius: 34, goodRadius: 14, scorePerCrate: 700,
  },
  land: {
    id: 'land', key: '3', name: 'NIGHT LANDING',
    blurb: 'Bring her home onto the lit strip. Flaps down, gear down, gentle as snow.',
    scoreBase: 1000,
  },
};

// Runway: a lit strip on the flat bench beside the research station, north end.
export const RUNWAY = {
  centerX: 0, centerZ: -1980, headingDeg: 0, // runs north-south
  length: 620, width: 56, elevation: 14,
};

// Research station: lit buildings at the runway's east edge.
export const STATION = { x: 260, z: -1980 };

// Keyboard. Mouse clicks the menu buttons; the sky is flown by keys.
export const KEYS = {
  throttleUp: ['KeyW', 'ArrowUp'],
  throttleDown: ['KeyS', 'ArrowDown'],
  pitchDownKey: 'KeyK',
  pitchUpKey: 'KeyI',
  rollLeft: ['KeyA', 'ArrowLeft'],
  rollRight: ['KeyD', 'ArrowRight'],
  rudderLeft: 'KeyQ',
  rudderRight: 'KeyE',
  flaps: 'KeyF',
  gear: 'KeyG',
  brakes: 'KeyB',
  dropCrate: 'Space',
  camera: 'KeyC',
  pause: 'KeyP',
  restart: 'KeyR',
  menu: 'KeyM',
  missionRings: 'Digit1',
  missionDrop: 'Digit2',
  missionLand: 'Digit3',
  confirm: 'Enter',
};

// Deterministic screenshot scenes (?shot=cover|rings|drop|landing).
export const SHOTS = {
  cover: { mission: 'rings', camera: 'chase', timeSec: 41.0 },
  rings: { mission: 'rings', camera: 'chase', timeSec: 58.0 },
  drop: { mission: 'drop', camera: 'chase', timeSec: 73.0 },
  landing: { mission: 'land', camera: 'cockpit', timeSec: 96.0 },
};
