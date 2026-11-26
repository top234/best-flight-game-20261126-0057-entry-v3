// flightModel.js — how the Kittiwake flies: one job, the physics step.
// Arcade but honest: throttle makes speed, speed makes lift, bank makes the turn,
// flaps trade speed for a steeper approach, wind pushes the nose, fuel runs out,
// and the ground always wins an argument. No rendering here, no input here.
import { PLANE, WIND, RUNWAY } from './gameConfig.js';
import { heightAt } from './fjordTerrain.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Wind at this moment: steady crosswind plus a slow seeded gust.
export function windAt(timeSec) {
  const gust = Math.sin(timeSec * Math.PI * 2 / WIND.gustPeriodSec)
    + 0.5 * Math.sin(timeSec * Math.PI * 2 / (WIND.gustPeriodSec * 0.37) + 1.7);
  return {
    x: WIND.baseX + gust * WIND.gustAmp * 0.6,
    z: WIND.baseZ + gust * WIND.gustAmp * 0.4,
  };
}

// One fixed step of flight. `input` is { throttleUp, throttleDown, pitchUp,
// pitchDown, rollLeft, rollRight, rudderLeft, rudderRight, flaps, brakes } booleans
// (already edge-detected for flaps by the caller). Returns an event string or ''.
export function stepFlight(plane, input, dt, timeSec, onEvent) {
  if (plane.crashed || plane.landed) return '';

  // --- Throttle -----------------------------------------------------------
  if (input.throttleUp) plane.throttle = clamp(plane.throttle + PLANE.throttleStep * dt, 0, 1);
  if (input.throttleDown) plane.throttle = clamp(plane.throttle - PLANE.throttleStep * dt, 0, 1);

  // --- Fuel: empty tanks mean a glider ------------------------------------
  const burn = PLANE.fuelBurnIdle + (PLANE.fuelBurnPerSec - PLANE.fuelBurnIdle) * plane.throttle;
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  const engineOut = plane.fuel <= 0;
  const effectiveThrottle = engineOut ? 0 : plane.throttle;
  if (engineOut && plane.fuel <= 0 && !plane._fuelWarned) {
    plane._fuelWarned = true;
    onEvent && onEvent('fuel-empty');
  }

  // --- Attitude ------------------------------------------------------------
  const pitchInput = (input.pitchUp ? 1 : 0) - (input.pitchDown ? 1 : 0);
  // Positive roll banks LEFT (right wing rises); D rolls right, so it is negative.
  const rollInput = (input.rollLeft ? 1 : 0) - (input.rollRight ? 1 : 0);
  plane.pitch = clamp(plane.pitch + pitchInput * PLANE.pitchRate * dt, -0.55, 0.55);
  plane.roll = clamp(plane.roll + rollInput * PLANE.rollRate * dt, -1.1, 1.1);
  // Hands off: the plane gently levels its wings and settles its nose.
  if (rollInput === 0) plane.roll = lerp(plane.roll, 0, Math.min(1, 0.9 * dt));
  if (pitchInput === 0) plane.pitch = lerp(plane.pitch, 0, Math.min(1, 0.5 * dt));
  // Rudder nudges the heading without banking.
  if (input.rudderLeft) plane.heading += 0.25 * dt;
  if (input.rudderRight) plane.heading -= 0.25 * dt;
  // Bank turns the plane: heading follows roll.
  plane.heading += -plane.roll * PLANE.turnRate * dt * clamp(plane.speed / PLANE.cruiseSpeed, 0.4, 1.4);
  plane.heading = (plane.heading + Math.PI * 4) % (Math.PI * 2);

  // --- Speed: thrust vs drag, flaps add drag --------------------------------
  const drag = 0.012 * plane.speed + 0.00042 * plane.speed * plane.speed
    + (plane.flaps ? PLANE.flapDrag * plane.speed * 0.02 : 0);
  const thrust = effectiveThrottle * 2.6;
  plane.speed = clamp(plane.speed + (thrust - drag) * dt * 10, 0, PLANE.maxSpeed + 12);

  // --- Lift and climb -------------------------------------------------------
  const stalled = plane.speed < PLANE.stallSpeed && !plane.onGround;
  const liftFactor = stalled ? 0.25 : clamp((plane.speed - 18) / 55, 0, 1.15);
  // Pitch authority: the nose points where the plane goes, scaled by the wing.
  const climbAuthority = 0.55 + 0.45 * liftFactor;
  let climb = Math.sin(plane.pitch) * plane.speed * climbAuthority;
  climb = clamp(climb, -PLANE.maxClimbRate, PLANE.maxClimbRate);
  if (stalled) climb -= 6; // a stalled wing drops
  if (plane.onGround) climb = 0;
  plane.verticalSpeed = lerp(plane.verticalSpeed, climb, Math.min(1, 3 * dt));

  // --- Position, with the wind pushing --------------------------------------
  const wind = windAt(timeSec);
  const fx = Math.sin(plane.heading); // forward x (heading PI = north, -z)
  const fz = -Math.cos(plane.heading);
  plane.x += (fx * plane.speed + wind.x * 0.2) * dt;
  plane.z += (fz * plane.speed + wind.z * 0.2) * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.propAngle += (4 + effectiveThrottle * 46) * dt;

  // Keep the plane inside the charted fjord.
  plane.x = clamp(plane.x, -2500, 2500);
  plane.z = clamp(plane.z, -2500, 2500);

  // --- Ground ---------------------------------------------------------------
  const ground = heightAt(plane.x, plane.z);
  const gearHeight = 1.6;
  if (plane.y <= ground + gearHeight) {
    plane.y = ground + gearHeight;
    return resolveTouchdown(plane, ground, dt, onEvent);
  }
  plane.onGround = false;
  return '';
}

// The wheels (or skis) meet the ground: a landing, a rollout, or a crash.
function resolveTouchdown(plane, ground, dt, onEvent) {
  const onRunway = Math.abs(plane.x - RUNWAY.centerX) <= RUNWAY.width / 2 + 6
    && Math.abs(plane.z - RUNWAY.centerZ) <= RUNWAY.length / 2 + 10;
  const sink = -plane.verticalSpeed;
  const tooFast = plane.speed > PLANE.landingSpeedMax;
  const tooHard = sink > PLANE.sinkRateMax;
  const wingsLevel = Math.abs(plane.roll) < 0.35;

  if (!onRunway) {
    // Snow, water, rock or trees: any touchdown off the strip is a crash,
    // unless it is slow and gentle on the frozen lake (a survivable slide).
    const frozenLake = Math.abs(plane.x + 900) < 220 && Math.abs(plane.z + 900) < 220;
    if (frozenLake && plane.speed < 40 && sink < 2.5) {
      plane.onGround = true;
      plane.speed = Math.max(0, plane.speed - 18 * dt);
      onEvent && onEvent('lake-slide');
      return 'lake-slide';
    }
    plane.crashed = true;
    plane.hull = 0;
    onEvent && onEvent('crash-terrain');
    return 'crash-terrain';
  }

  if (!plane.gearDown) {
    plane.crashed = true; plane.hull = 0;
    onEvent && onEvent('crash-belly');
    return 'crash-belly';
  }
  if (tooHard || tooFast || !wingsLevel) {
    const damage = Math.round(25 + sink * 12 + Math.max(0, plane.speed - PLANE.landingSpeedMax));
    plane.hull = Math.max(0, plane.hull - damage);
    if (plane.hull <= 0) {
      plane.crashed = true;
      onEvent && onEvent('crash-hard');
      return 'crash-hard';
    }
    plane.onGround = true;
    plane.verticalSpeed = 0;
    plane.pitch = 0; plane.roll = 0;
    onEvent && onEvent('hard-landing');
    return 'hard-landing';
  }

  // A good landing: roll out, brakes bite, and a stop is a mission complete.
  plane.onGround = true;
  plane.verticalSpeed = 0;
  plane.pitch = 0; plane.roll = 0;
  plane.speed = Math.max(0, plane.speed - (plane._braking ? PLANE.brakeDecel : 4.5) * dt);
  if (plane.speed < 2) {
    plane.landed = true;
    onEvent && onEvent('landed');
    return 'landed';
  }
  onEvent && onEvent('touchdown');
  return 'touchdown';
}

// Compass heading in degrees: 0 = north, 90 = east, 180 = south, 270 = west.
export function headingDegrees(plane) {
  return Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360);
}

// Altitude above the ground right now (what the pilot actually cares about).
export function altitudeAgl(plane) {
  return Math.max(0, plane.y - heightAt(plane.x, plane.z));
}
