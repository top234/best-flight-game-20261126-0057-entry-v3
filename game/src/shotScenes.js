// shotScenes.js — deterministic screenshots: one job, the four staged frames.
// Each scene puts the Kittiwake in a fixed place with a fixed clock, so the
// same URL always renders the same picture. No animation runs in shot mode:
// the frame is drawn once and frozen, and window.__shotReady tells the
// screenshot tool the picture is done.
import { SHOTS } from './gameConfig.js';
import { createCrate } from './missionDirector.js';

// Place the next slalom ring dead ahead of the plane so it reads in the frame.
function ringAhead(game, distance, dy = 0) {
  const ring = game.mission.rings[game.mission.nextRing];
  if (!ring) return;
  ring.x = game.plane.x;
  ring.y = game.plane.y + dy;
  ring.z = game.plane.z - distance;
}

// Every scene starts from a fresh game of its mission, then is posed by hand.
export function applyShotScene(game, name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  const p = game.plane;
  game.cameraMode = shot.camera;
  game.timeSec = shot.timeSec;
  game.shotMode = true;
  if (name === 'cover') {
    // Chase view down the fjord: a gate ahead, the lit runway beyond it.
    p.x = 20; p.y = 185; p.z = -1350;
    p.heading = 0; p.pitch = 0.02; p.roll = 0.04;
    p.speed = 64; p.throttle = 0.72; p.flaps = false; p.gearDown = true;
    game.mission.nextRing = 4;
    ringAhead(game, 300, 4);
  } else if (name === 'rings') {
    // Right on a gate: the ring fills the frame, the fjord falls away behind it.
    p.x = -8; p.y = 148; p.z = 220;
    p.heading = 0; p.pitch = 0.01; p.roll = -0.12;
    p.speed = 66; p.throttle = 0.75; p.flaps = false; p.gearDown = true;
    game.mission.nextRing = 0;
    ringAhead(game, 240, 2);
  } else if (name === 'drop') {
    // Over the station with a crate already under its chute above the lit circle.
    p.x = 260; p.y = 150; p.z = -1700;
    p.heading = 0; p.pitch = -0.02; p.roll = 0.02;
    p.speed = 46; p.throttle = 0.45; p.flaps = true; p.gearDown = true;
    const crate = createCrate(p);
    crate.x = 260; crate.y = 105; crate.z = -1920;
    crate.vx = 0; crate.vz = -6; crate.vy = -6; crate.chuteOpen = true;
    game.crates.push(crate);
    game.mission.cratesLeft = 2;
    game.mission.cratesDropped = 1;
  } else if (name === 'landing') {
    // Cockpit on final: the lit strip straight ahead, gauges big and glowing.
    p.x = 0; p.y = 62; p.z = -1280;
    p.heading = 0; p.pitch = -0.06; p.roll = 0;
    p.speed = 48; p.throttle = 0.34; p.flaps = true; p.gearDown = true;
  }
  game.score = name === 'cover' ? 2150 : name === 'rings' ? 500 : name === 'drop' ? 700 : 0;
  return true;
}

// The four shots, in the order they are filed (the first is the cover).
export const SHOT_ORDER = ['cover', 'rings', 'drop', 'landing'];
