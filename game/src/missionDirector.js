// missionDirector.js — the three jobs: one job, running a mission.
// Owns the mission state machines: slalom rings, supply drops and the night
// landing. It scores, it writes the objective line, and it decides when a
// sortie is complete, failed, or still flying. It never draws or flies.
import { MISSIONS, RUNWAY, STATION } from './gameConfig.js';
import { buildRingCourse } from './fjordTerrain.js';
import { heightAt } from './fjordTerrain.js';
import { altitudeAgl } from './flightModel.js';

export function createMission(kind) {
  const def = MISSIONS[kind];
  return {
    kind,
    name: def.name,
    blurb: def.blurb,
    score: 0,
    status: 'flying', // flying | complete | failed
    rings: kind === 'rings' ? buildRingCourse() : [],
    nextRing: 0,
    cratesLeft: kind === 'drop' ? def.crateCount : 0,
    cratesDropped: 0,
    cratesScored: 0,
    elapsed: 0,
    message: '',
    messageUntil: 0,
  };
}

// Human-readable objective for the HUD, updated every frame by the caller.
export function objectiveText(mission, plane) {
  if (mission.kind === 'rings') {
    const left = mission.rings.length - mission.nextRing;
    return left > 0
      ? `SLALOM — fly through ring ${mission.nextRing + 1} of ${mission.rings.length}  •  ${left} left`
      : 'SLALOM COMPLETE — all gates flown';
  }
  if (mission.kind === 'drop') {
    return mission.cratesLeft > 0
      ? `SUPPLY DROP — ${mission.cratesLeft} crate${mission.cratesLeft > 1 ? 's' : ''} left  •  press SPACE over the lit circle at the station`
      : `SUPPLY DROP — ${mission.cratesScored} of ${mission.cratesDropped} on target`;
  }
  const dist = Math.round(Math.hypot(plane.x - RUNWAY.centerX, plane.z - RUNWAY.centerZ));
  const agl = Math.round(altitudeAgl(plane));
  return `NIGHT LANDING — runway ${dist} m ahead  •  AGL ${agl} m  •  flaps F, gear G, brakes B`;
}

// Step the mission. `world` carries { plane, crates, timeSec }. Returns events.
export function stepMission(mission, world) {
  const { plane, timeSec } = world;
  mission.elapsed += 1 / 60;
  if (mission.status !== 'flying') return;
  if (mission.kind === 'rings') stepRings(mission, world);
  if (mission.kind === 'drop') stepDrop(mission, world);
  if (mission.kind === 'land') stepLanding(mission, world);
  // Time pressure on the slalom only; the other jobs are about care, not hurry.
  if (mission.kind === 'rings' && mission.elapsed > MISSIONS.rings.timeLimitSec) {
    mission.status = 'failed';
    mission.message = 'OUT OF TIME — the fjord gates closed for the night.';
  }
  if (mission.message && timeSec > mission.messageUntil) mission.message = '';
}

function setMessage(mission, text, timeSec, secs = 3.5) {
  mission.message = text;
  mission.messageUntil = timeSec + secs;
}

function stepRings(mission, world) {
  const { plane, timeSec } = world;
  const ring = mission.rings[mission.nextRing];
  if (!ring) return;
  const dx = plane.x - ring.x; const dy = plane.y - ring.y; const dz = plane.z - ring.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < ring.radius) {
    ring.passed = true;
    mission.nextRing += 1;
    const clean = dist < ring.radius * 0.45;
    const pts = MISSIONS.rings.scorePerRing + (clean ? 250 : 0);
    mission.score += pts;
    setMessage(mission, clean ? `RING ${ring.index + 1} — DEAD CENTRE! +${pts}` : `RING ${ring.index + 1} — through! +${pts}`, timeSec);
    world.events.push({ type: 'ring', clean });
    if (mission.nextRing >= mission.rings.length) {
      mission.status = 'complete';
      mission.score += 1000;
      setMessage(mission, 'SLALOM COMPLETE — the fjord is yours. +1000', timeSec, 6);
      world.events.push({ type: 'mission-complete' });
    }
  }
}

// A dropped crate: falls, opens its chute, drifts with the wind, lands.
export function createCrate(plane) {
  return {
    x: plane.x, y: plane.y - 2, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.6,
    vz: -Math.cos(plane.heading) * plane.speed * 0.6,
    vy: -2, landed: false, scored: false, chuteOpen: false,
  };
}

export function stepCrate(crate, dt, timeSec) {
  if (crate.landed) return;
  const windX = 4.5 + Math.sin(timeSec * 0.27) * 2;
  crate.vy = Math.max(crate.vy - 9 * dt, crate.chuteOpen ? -6 : -22);
  if (!crate.chuteOpen && crate.vy < -8) crate.chuteOpen = true;
  crate.x += (crate.vx + windX * 0.4) * dt;
  crate.z += crate.vz * dt;
  crate.y += crate.vy * dt;
  const ground = heightAt(crate.x, crate.z);
  if (crate.y <= ground + 1) {
    crate.y = ground + 1;
    crate.landed = true;
  }
}

function stepDrop(mission, world) {
  const { plane, timeSec } = world;
  // Score crates that have landed.
  for (const crate of world.crates) {
    if (crate.landed && !crate.scored) {
      crate.scored = true;
      const dx = crate.x - STATION.x; const dz = crate.z - STATION.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < MISSIONS.drop.targetRadius) {
        const good = dist < MISSIONS.drop.goodRadius;
        const pts = MISSIONS.drop.scorePerCrate + (good ? 300 : 0);
        mission.score += pts;
        mission.cratesScored += 1;
        setMessage(mission, good ? `CRATE ON THE MARK — ${Math.round(dist)} m! +${pts}` : `CRATE DOWN — ${Math.round(dist)} m off. +${pts}`, timeSec);
        world.events.push({ type: 'crate-good', good });
      } else {
        setMessage(mission, `CRATE LOST IN THE SNOW — ${Math.round(dist)} m off target.`, timeSec);
        world.events.push({ type: 'crate-lost' });
      }
      if (mission.cratesDropped >= MISSIONS.drop.crateCount && world.crates.every((c) => c.landed)) {
        mission.status = mission.cratesScored >= 2 ? 'complete' : 'failed';
        if (mission.status === 'complete') {
          mission.score += 500;
          setMessage(mission, 'SUPPLY DROP COMPLETE — the station eats tonight. +500', timeSec, 6);
        } else {
          setMessage(mission, 'SUPPLY DROP FAILED — too many crates lost.', timeSec, 6);
        }
        world.events.push({ type: 'mission-complete' });
      }
    }
  }
  // Nudge: tell the pilot when they are over the drop circle.
  const dx = plane.x - STATION.x; const dz = plane.z - STATION.z;
  const over = Math.sqrt(dx * dx + dz * dz) < MISSIONS.drop.targetRadius;
  mission.overTarget = over;
  if (over && mission.cratesLeft > 0 && !mission._overTold) {
    mission._overTold = true;
    setMessage(mission, 'OVER THE TARGET — DROP NOW (SPACE)!', timeSec, 2.5);
  } else if (!over) {
    mission._overTold = false;
  }
}

function stepLanding(mission, world) {
  const { plane } = world;
  if (plane.landed) {
    mission.status = 'complete';
    const fuelBonus = Math.round(plane.fuel) * 5;
    const hullBonus = Math.round(plane.hull) * 5;
    mission.score += MISSIONS.land.scoreBase + fuelBonus + hullBonus;
    world.events.push({ type: 'mission-complete' });
  }
}
