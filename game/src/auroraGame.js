// auroraGame.js — the game itself: one job, the main loop and the screens.
// Builds a fresh game, reads the pilot, steps flight + missions, and draws the
// scene, the HUD and the menus. Everything else is a module this file calls:
// it holds no physics, no terrain and no drawing of its own beyond the screens.
import { VIEW_W, VIEW_H, GAME_TITLE, GAME_SUBTITLE, MISSIONS, PALETTE } from './gameConfig.js';
import { createPlane, buildAirframe } from './kittiwakePlane.js';
import { stepFlight, headingDegrees } from './flightModel.js';
import { createInput, attachInput, readFlightInput, takeClick } from './keyboardInput.js';
import { renderScene } from './sceneRenderer.js';
import { drawHud, drawInstrumentStrip, drawCockpitPanel } from './instrumentPanel.js';
import { createMission, stepMission, objectiveText, createCrate, stepCrate } from './missionDirector.js';
import { buildPineForest, buildStation, buildRunwayLights, buildStars } from './fjordTerrain.js';
import { drawNightSky } from './skyRenderer.js';
import {
  createAudio, startAudio, updateEngineSound, playRingChime, playDropThump,
  playLandingThud, playCrashSound, playClick, playStallBuzz,
} from './engineAudio.js';
import { applyShotScene } from './shotScenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const statusLine = document.getElementById('status');

// One fresh game: plane, mission, world dressing, and the screens around them.
export function buildGame(missionKind) {
  const mission = createMission(missionKind);
  return {
    missionKind,
    mission,
    plane: createPlane(),
    airframe: buildAirframe(),
    trees: buildPineForest(420),
    station: buildStation(),
    runwayLights: buildRunwayLights(),
    stars: buildStars(220),
    rings: mission.rings,
    crates: [],
    cameraMode: 'chase',
    screen: 'flying', // menu | flying | paused | over
    timeSec: 0,
    menuTime: 0,
    score: 0,
    objective: '',
    endReason: '',
    endTitle: '',
    shotMode: false,
    menuButtons: [],
    events: [],
    lastFlightEvent: '',
  };
}

let game = buildGame('rings');
game.screen = 'menu';
const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
const wakeAudio = () => startAudio(audio);
window.addEventListener('keydown', wakeAudio, { once: true });
canvas.addEventListener('pointerdown', wakeAudio, { once: true });

// Route one flight event to its sound and its end screen.
function onFlightEvent(event) {
  if (!event) return;
  game.lastFlightEvent = event;
  if (event === 'crash-terrain' || event === 'crash-belly' || event === 'crash-hard') {
    playCrashSound(audio);
    endGame(false, 'CRASHED',
      event === 'crash-belly' ? 'Belly landing — the gear was up.'
      : event === 'crash-hard' ? 'Too hard, too fast, or wings not level.'
      : 'The fjord is not a runway. The Kittiwake is down in the snow.');
  } else if (event === 'landed') {
    playLandingThud(audio, false);
  } else if (event === 'touchdown') {
    playLandingThud(audio, false);
  } else if (event === 'hard-landing') {
    playLandingThud(audio, true);
  } else if (event === 'fuel-empty') {
    playStallBuzz(audio);
  }
}

// Drain the mission's event queue into sounds.
function drainMissionEvents() {
  for (const ev of game.events) {
    if (ev.type === 'ring') playRingChime(audio, ev.clean);
    if (ev.type === 'crate-good' || ev.type === 'crate-lost') playDropThump(audio);
    if (ev.type === 'mission-complete') {
      endGame(game.mission.status === 'complete',
        game.mission.status === 'complete' ? 'MISSION COMPLETE' : 'MISSION FAILED',
        game.mission.message || '');
    }
  }
  game.events.length = 0;
}

function endGame(won, title, reason) {
  if (game.screen === 'over') return;
  game.screen = 'over';
  game.endTitle = title;
  game.endReason = reason;
  game.score = game.mission.score;
}

function startMission(kind) {
  game = buildGame(kind);
  playClick(audio);
}

// --- Screens ---------------------------------------------------------------

function drawMenu() {
  const t = game.menuTime;
  drawNightSky(ctx, VIEW_W, VIEW_H, VIEW_H * 0.62, 0, t, game.stars);
  // Title block.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,10,26,0.55)';
  ctx.fillRect(0, 58, VIEW_W, 150);
  ctx.fillStyle = PALETTE.auroraGreen;
  ctx.font = 'bold 64px monospace';
  ctx.fillText(GAME_TITLE, VIEW_W / 2, 128);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(GAME_SUBTITLE, VIEW_W / 2, 162);
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.font = '15px monospace';
  ctx.fillText('Night cargo in the Arctic fjord  •  fly the Kittiwake, mind the fuel, mind the mountain',
    VIEW_W / 2, 192);
  // Mission cards.
  game.menuButtons = [];
  const cards = [
    { kind: 'rings', x: 110 }, { kind: 'drop', x: 490 }, { kind: 'land', x: 870 },
  ];
  for (const card of cards) {
    const def = MISSIONS[card.kind];
    const x = card.x; const y = 250; const w = 300; const h = 210;
    ctx.fillStyle = 'rgba(6,16,38,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelAmber;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = PALETTE.panelAmber;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`PRESS ${def.key}`, x + w / 2, y + 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(def.name, x + w / 2, y + 66);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '14px monospace';
    wrapText(def.blurb, x + w / 2, y + 96, w - 36, 20);
    game.menuButtons.push({ x, y, w, h, kind: card.kind });
  }
  // Controls, on two lines so nothing is ever clipped at the edges.
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('W/S throttle   •   I/K pitch   •   A/D roll   •   Q/E rudder   •   F flaps   •   G gear',
    VIEW_W / 2, 505);
  ctx.fillText('B brakes   •   SPACE drop crate   •   C camera   •   P pause   •   R restart   •   M menu',
    VIEW_W / 2, 530);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px monospace';
  ctx.fillText('Land on the lit strip, not the mountain. Fuel and hull are the whole job.',
    VIEW_W / 2, 562);
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('Click a mission, or press 1 / 2 / 3, then ENTER to fly.', VIEW_W / 2, 596);
}

function wrapText(text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawPaused() {
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px monospace';
  ctx.fillText('P resume  •  R restart  •  M menu', VIEW_W / 2, VIEW_H / 2 + 30);
}

function drawOver() {
  ctx.fillStyle = 'rgba(2,6,23,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.endTitle.includes('COMPLETE') ? PALETTE.auroraGreen : PALETTE.panelRed;
  ctx.font = 'bold 46px monospace';
  ctx.fillText(game.endTitle, VIEW_W / 2, 250);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '18px monospace';
  wrapText(game.endReason, VIEW_W / 2, 300, 700, 26);
  ctx.font = 'bold 28px monospace';
  ctx.fillText(`SCORE ${game.score}`, VIEW_W / 2, 400);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px monospace';
  ctx.fillText(`Mission: ${game.mission.name}  •  Fuel ${Math.round(game.plane.fuel)}%  •  Hull ${Math.round(game.plane.hull)}%`,
    VIEW_W / 2, 440);
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.font = 'bold 16px monospace';
  ctx.fillText('R fly again  •  M choose another mission', VIEW_W / 2, 490);
}

// --- Frame -----------------------------------------------------------------

function stepFrame(dt, snap) {
  const plane = game.plane;
  plane._braking = snap.brakes;
  if (snap.flapsPressed) { plane.flaps = !plane.flaps; playClick(audio); }
  if (snap.gearPressed) { plane.gearDown = !plane.gearDown; playClick(audio); }
  if (snap.cameraPressed) {
    game.cameraMode = game.cameraMode === 'chase' ? 'cockpit' : 'chase';
    playClick(audio);
  }
  if (snap.dropPressed && game.mission.kind === 'drop' && game.mission.cratesLeft > 0 && !plane.onGround) {
    game.crates.push(createCrate(plane));
    game.mission.cratesLeft -= 1;
    game.mission.cratesDropped += 1;
    playDropThump(audio);
  }
  stepFlight(plane, snap, dt, game.timeSec, onFlightEvent);
  for (const crate of game.crates) stepCrate(crate, dt, game.timeSec);
  stepMission(game.mission, game);
  drainMissionEvents();
  game.score = game.mission.score;
  game.objective = objectiveText(game.mission, plane);
  updateEngineSound(audio, plane, dt);
  statusLine.textContent = `${game.mission.name}: altitude ${Math.round(plane.y)} m, `
    + `speed ${Math.round(plane.speed * 1.94)} kt, heading ${headingDegrees(plane)}°, score ${game.score}.`;
}

let lastNow = performance.now();
let shotDrawn = false;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;

  if (game.shotMode) {
    // Frozen frame: same pixels every time, so the screenshot is deterministic.
    renderScene(ctx, game);
    drawHud(ctx, game);
    if (game.cameraMode === 'cockpit') drawCockpitPanel(ctx, game);
    else drawInstrumentStrip(ctx, game);
    if (game.mission.message) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eaf6ff';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(game.mission.message, VIEW_W / 2, 130);
    }
    if (!shotDrawn) {
      shotDrawn = true;
      window.__shotReady = true;
    }
    return;
  }

  const snap = readFlightInput(input);
  const click = takeClick(input);

  if (game.screen === 'menu') {
    game.menuTime += dt;
    if (snap.missionKey) startMission(snap.missionKey);
    if (snap.confirmPressed) startMission('rings');
    if (click) {
      for (const b of game.menuButtons) {
        if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
          startMission(b.kind);
          break;
        }
      }
    }
    drawMenu();
    return;
  }

  if (game.screen === 'paused') {
    if (snap.pausePressed || snap.confirmPressed) game.screen = 'flying';
    if (snap.restartPressed) game = buildGame(game.missionKind);
    if (snap.menuPressed) { game = buildGame('rings'); game.screen = 'menu'; }
    renderScene(ctx, game);
    drawHud(ctx, game);
    if (game.cameraMode === 'cockpit') drawCockpitPanel(ctx, game);
    else drawInstrumentStrip(ctx, game);
    drawPaused();
    return;
  }

  if (game.screen === 'over') {
    if (snap.restartPressed) game = buildGame(game.missionKind);
    if (snap.menuPressed) { game = buildGame('rings'); game.screen = 'menu'; }
    renderScene(ctx, game);
    drawHud(ctx, game);
    if (game.cameraMode === 'cockpit') drawCockpitPanel(ctx, game);
    else drawInstrumentStrip(ctx, game);
    drawOver();
    return;
  }

  // Flying.
  game.timeSec += dt;
  if (snap.pausePressed) { game.screen = 'paused'; return; }
  if (snap.restartPressed) { game = buildGame(game.missionKind); return; }
  if (snap.menuPressed) { game = buildGame('rings'); game.screen = 'menu'; return; }
  stepFrame(dt, snap);
  renderScene(ctx, game);
  drawHud(ctx, game);
  if (game.cameraMode === 'cockpit') drawCockpitPanel(ctx, game);
  else drawInstrumentStrip(ctx, game);
  if (game.mission.message) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,10,26,0.8)';
    const w = ctx.measureText(game.mission.message).width + 36;
    ctx.fillRect(VIEW_W / 2 - w / 2, 92, w, 32);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(game.mission.message, VIEW_W / 2, 114);
  }
}

// Shot mode: ?shot=cover|rings|drop|landing — a frozen, deterministic frame.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  const kind = shotName === 'drop' ? 'drop' : shotName === 'landing' ? 'land' : 'rings';
  game = buildGame(kind);
  game.screen = 'flying';
  applyShotScene(game, shotName);
  game.objective = objectiveText(game.mission, game.plane);
  game.mission.message = shotName === 'rings' ? 'RING 1 — DEAD AHEAD'
    : shotName === 'drop' ? 'CRATE AWAY — WATCH THE CIRCLE'
    : shotName === 'landing' ? 'FINAL — GEAR DOWN, FLAPS DOWN'
    : 'AURORA RUN — FJORD COURIER';
}

requestAnimationFrame(frame);

// Test hooks: the automated checks drive the game through these, never the DOM.
window.__aurora = {
  get game() { return game; },
  startMission: (kind) => { game = buildGame(kind); },
  setScreen: (s) => { game.screen = s; },
  step: (dt, snap) => stepFrame(dt, snap || {
    throttleUp: false, throttleDown: false, pitchUp: false, pitchDown: false,
    rollLeft: false, rollRight: false, rudderLeft: false, rudderRight: false,
    brakes: false, flapsPressed: false, gearPressed: false, cameraPressed: false,
    dropPressed: false, pausePressed: false, restartPressed: false, menuPressed: false,
    confirmPressed: false, missionKey: null,
  }),
  buildGame,
};
