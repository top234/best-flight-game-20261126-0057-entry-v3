// keyboardInput.js — keyboard and mouse for AURORA RUN: one job, reading the pilot.
// Tracks held keys, fires edge-triggered actions once per press (flaps, gear, camera,
// crate drop), and turns canvas clicks into menu button presses. The game logic
// never touches a DOM event directly; it reads the snapshot this file hands it.
import { KEYS } from './gameConfig.js';

export function createInput() {
  return {
    held: new Set(),
    pressed: new Set(), // keys pressed since the last snapshot was taken
    mouseX: -1, mouseY: -1, mouseClicked: false,
    paused: false,
  };
}

// Wire the listeners. Call once at startup; call detach() never (the page lives once).
export function attachInput(input, canvas) {
  const down = (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.held.add(e.code);
  };
  const up = (e) => input.held.delete(e.code);
  const blur = () => { input.held.clear(); };
  const click = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.mouseClicked = true;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('click', click);
}

// Snapshot for this frame: booleans the flight model and the menu understand.
export function readFlightInput(input) {
  const held = (codes) => codes.some((c) => input.held.has(c));
  const snap = {
    throttleUp: held(KEYS.throttleUp),
    throttleDown: held(KEYS.throttleDown),
    pitchUp: input.held.has(KEYS.pitchUpKey),
    pitchDown: input.held.has(KEYS.pitchDownKey),
    rollLeft: held(KEYS.rollLeft),
    rollRight: held(KEYS.rollRight),
    rudderLeft: input.held.has(KEYS.rudderLeft),
    rudderRight: input.held.has(KEYS.rudderRight),
    brakes: input.held.has(KEYS.brakes),
    // Edge-triggered: true only on the frame the key went down.
    flapsPressed: input.pressed.has(KEYS.flaps),
    gearPressed: input.pressed.has(KEYS.gear),
    cameraPressed: input.pressed.has(KEYS.camera),
    dropPressed: input.pressed.has(KEYS.dropCrate),
    pausePressed: input.pressed.has(KEYS.pause),
    restartPressed: input.pressed.has(KEYS.restart),
    menuPressed: input.pressed.has(KEYS.menu),
    confirmPressed: input.pressed.has(KEYS.confirm),
    missionKey: input.pressed.has(KEYS.missionRings) ? 'rings'
      : input.pressed.has(KEYS.missionDrop) ? 'drop'
      : input.pressed.has(KEYS.missionLand) ? 'land' : null,
  };
  input.pressed.clear();
  return snap;
}

// A click this frame, in canvas pixels, or null. Consumes the click.
export function takeClick(input) {
  if (!input.mouseClicked) return null;
  input.mouseClicked = false;
  return { x: input.mouseX, y: input.mouseY };
}
