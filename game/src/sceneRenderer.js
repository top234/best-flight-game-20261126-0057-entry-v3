// sceneRenderer.js — the 3D view: one job, turning the world into pixels.
// Owns the camera (chase + cockpit), the perspective projection, and every
// 3D draw: terrain, runway, station, pines, rings, crates and the Kittiwake.
// It never changes game state; it only reads it. Canvas 2D, flat-shaded,
// painter style: far things first, near things last.
import { VIEW_W, VIEW_H, PALETTE, RUNWAY } from './gameConfig.js';
import { heightAt, isWater, snowShade, buildStars } from './fjordTerrain.js';
import { rotatePoint, propBlades } from './kittiwakePlane.js';
import { drawNightSky } from './skyRenderer.js';

const FOCAL = (VIEW_H / 2) / Math.tan((68 * Math.PI / 180) / 2);

// Camera: chase sits behind and above the plane, cockpit sits in the nose.
export function computeCamera(plane, mode, timeSec) {
  const fx = Math.sin(plane.heading); const fz = -Math.cos(plane.heading);
  const rx = Math.cos(plane.heading); const rz = Math.sin(plane.heading);
  let pos, yaw, pitch;
  if (mode === 'cockpit') {
    pos = { x: plane.x + fx * 4.5, y: plane.y + 0.9, z: plane.z + fz * 4.5 };
    yaw = plane.heading; pitch = plane.pitch;
  } else {
    // Chase: close, high and looking slightly down, so the wing planform and
    // the fuselage read as a built aircraft instead of a dot seen end-on.
    const back = 24, up = 10;
    pos = {
      x: plane.x - fx * back - rx * plane.roll * 4,
      y: plane.y + up - plane.pitch * 10,
      z: plane.z - fz * back - rz * plane.roll * 4,
    };
    yaw = plane.heading; pitch = plane.pitch * 0.4 - 0.08; // look slightly down: the plane sits above the panel, the runway ahead above it
  }
  // A stalled wing buffets the camera; a touchdown thumps it once (see shake).
  const buffet = plane.speed < 30 && !plane.onGround ? Math.sin(timeSec * 31) * 0.35 : 0;
  return { pos, yaw, pitch, shake: buffet };
}

// Project a world point to screen space. Null when behind the camera.
export function makeProjector(cam) {
  const cy = Math.cos(cam.yaw); const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch); const sp = Math.sin(cam.pitch);
  return function project(x, y, z) {
    const dx = x - cam.pos.x; const dy = y - cam.pos.y; const dz = z - cam.pos.z;
    // World -> camera space. Right = (cos yaw, 0, sin yaw); forward = (sin yaw, 0, -cos yaw).
    const cx = dx * cy + dz * sy; // right
    const fwd0 = dx * sy - dz * cy; // forward before pitch
    const up = dy * cp - fwd0 * sp;
    const fwd2 = dy * sp + fwd0 * cp;
    if (fwd2 < 1.5) return null;
    const s = FOCAL / fwd2;
    return {
      x: VIEW_W / 2 + cx * s,
      y: VIEW_H * 0.52 - up * s + cam.shake,
      depth: fwd2, scale: s,
    };
  };
}

// Distant ridge silhouette across the horizon, so the world has an edge.
function drawDistantRidges(ctx, horizonY, timeSec) {
  ctx.fillStyle = '#0b1c3d';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= VIEW_W; x += 32) {
    const n = Math.sin(x * 0.011 + 1.3) * 0.5 + Math.sin(x * 0.004 + 4.1) * 0.5;
    ctx.lineTo(x, horizonY - 26 - n * 42);
  }
  ctx.lineTo(VIEW_W, horizonY);
  ctx.closePath();
  ctx.fill();
  // Snow caps on the far ridge.
  ctx.fillStyle = 'rgba(190,215,245,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= VIEW_W; x += 32) {
    const n = Math.sin(x * 0.011 + 1.3) * 0.5 + Math.sin(x * 0.004 + 4.1) * 0.5;
    ctx.lineTo(x, horizonY - 30 - n * 42);
  }
  ctx.lineTo(VIEW_W, horizonY);
  ctx.closePath();
  ctx.fill();
}

function poly(ctx, pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

// The terrain: a grid of flat-shaded quads around the plane, far first.
function drawTerrain(ctx, project, plane) {
  const CELL = 170; const HALF = 10; // 21x21 cells, ~3.5 km across
  const cx0 = Math.floor(plane.x / CELL) * CELL;
  const cz0 = Math.floor(plane.z / CELL) * CELL;
  const quads = [];
  for (let ix = -HALF; ix < HALF; ix++) {
    for (let iz = -HALF; iz < HALF; iz++) {
      const x0 = cx0 + ix * CELL; const z0 = cz0 + iz * CELL;
      const x1 = x0 + CELL; const z1 = z0 + CELL;
      const h00 = heightAt(x0, z0); const h10 = heightAt(x1, z0);
      const h11 = heightAt(x1, z1); const h01 = heightAt(x0, z1);
      const avgH = (h00 + h10 + h11 + h01) / 4;
      const p00 = project(x0, h00, z0); const p10 = project(x1, h10, z0);
      const p11 = project(x1, h11, z1); const p01 = project(x0, h01, z1);
      if (!p00 && !p10 && !p11 && !p01) continue;
      const pts = [p00, p10, p11, p01].filter(Boolean);
      if (pts.length < 3) continue;
      const depth = (p00?.depth ?? 0) + (p10?.depth ?? 0) + (p11?.depth ?? 0) + (p01?.depth ?? 0);
      const slope = Math.abs(h10 - h00) + Math.abs(h01 - h00);
      let color;
      if (avgH < 3) {
        // Open water: dark, with a cold aurora glint near the centreline.
        const glint = Math.abs((x0 + x1) / 2) < 90 ? 0.25 : 0;
        color = glint > 0 ? '#0d2f5e' : PALETTE.seaDark;
      } else if (avgH < 8 && Math.abs((x0 + x1) / 2 + 900) < 260 && Math.abs((z0 + z1) / 2 + 900) < 260) {
        color = PALETTE.iceLake; // the frozen lake
      } else {
        color = snowShade(avgH, slope / CELL, (h10 - h00) / 40);
      }
      quads.push({ pts, color, depth });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) poly(ctx, q.pts, q.color);
}

// The runway: a dark strip with warm edge glow, centreline dashes and numbers.
function drawRunway(ctx, project) {
  const hw = RUNWAY.width / 2; const hl = RUNWAY.length / 2;
  const corners = [
    project(RUNWAY.centerX - hw, RUNWAY.elevation, RUNWAY.centerZ - hl),
    project(RUNWAY.centerX + hw, RUNWAY.elevation, RUNWAY.centerZ - hl),
    project(RUNWAY.centerX + hw, RUNWAY.elevation, RUNWAY.centerZ + hl),
    project(RUNWAY.centerX - hw, RUNWAY.elevation, RUNWAY.centerZ + hl),
  ];
  if (corners.every(Boolean)) {
    poly(ctx, corners, '#1a2233');
    // Centreline dashes.
    ctx.strokeStyle = 'rgba(255,210,138,0.9)';
    ctx.lineWidth = 2;
    for (let s = -hl + 30; s < hl - 20; s += 60) {
      const a = project(RUNWAY.centerX, RUNWAY.elevation + 0.2, RUNWAY.centerZ + s);
      const b = project(RUNWAY.centerX, RUNWAY.elevation + 0.2, RUNWAY.centerZ + s + 28);
      if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
  }
}

// A glowing dot with a soft halo: runway lights, beacons, windows, nav lights.
export function glowDot(ctx, p, radius, color, alpha = 1) {
  if (!p) return;
  // Capped on screen: a light 20 m away must not become a 150 px white blob.
  const r = Math.min(Math.max(1.5, radius * p.scale * 0.9), 9);
  const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
  halo.addColorStop(0, color);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8ea';
  ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, r * 0.55), 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawStation(ctx, project, station, timeSec) {
  const blink = (Math.sin(timeSec * 2.4) > 0) ? 1 : 0.25;
  for (const b of station.buildings) {
    const bx = station.x + b.dx; const bz = station.z + b.dz;
    const y0 = station.y; const y1 = station.y + b.h;
    const hw = b.w / 2; const hd = b.d / 2;
    const faces = [
      { pts: [[bx - hw, y1, bz - hd], [bx + hw, y1, bz - hd], [bx + hw, y1, bz + hd], [bx - hw, y1, bz + hd]], c: '#31405e' },
      { pts: [[bx - hw, y0, bz - hd], [bx + hw, y0, bz - hd], [bx + hw, y1, bz - hd], [bx - hw, y1, bz - hd]], c: '#232f4a' },
      { pts: [[bx + hw, y0, bz - hd], [bx + hw, y0, bz + hd], [bx + hw, y1, bz + hd], [bx + hw, y1, bz - hd]], c: '#1c2740' },
    ];
    for (const f of faces) {
      const pp = f.pts.map(([x, y, z]) => project(x, y, z));
      if (pp.every(Boolean)) poly(ctx, pp, f.c);
    }
    // Warm lit windows on the south face.
    for (let i = 0; i < b.windows; i++) {
      const wx = bx - hw + (i + 0.5) * (b.w / b.windows);
      const wp = project(wx, y0 + b.h * 0.55, bz - hd - 0.4);
      glowDot(ctx, wp, 2.2, PALETTE.runwayWarm, 0.95);
    }
  }
  // Beacon mast: a red light that blinks, on a thin pole.
  const mastTop = project(station.x + station.beacon.dx, station.y + station.beacon.height, station.z + station.beacon.dz);
  const mastBase = project(station.x + station.beacon.dx, station.y, station.z + station.beacon.dz);
  if (mastTop && mastBase) {
    ctx.strokeStyle = '#3a4a6b'; ctx.lineWidth = Math.max(1, 2 * mastTop.scale);
    ctx.beginPath(); ctx.moveTo(mastBase.x, mastBase.y); ctx.lineTo(mastTop.x, mastTop.y); ctx.stroke();
    glowDot(ctx, mastTop, 3, PALETTE.beaconRed, blink);
  }
}

// Pines: small dark triangles with a snow-lit edge, near the plane only.
function drawPines(ctx, project, trees, plane) {
  const near = trees.filter((t) => {
    const dx = t.x - plane.x; const dz = t.z - plane.z;
    return dx * dx + dz * dz < 1100 * 1100;
  });
  near.sort((a, b) => {
    const da = (a.x - plane.x) ** 2 + (a.z - plane.z) ** 2;
    const db = (b.x - plane.x) ** 2 + (b.z - plane.z) ** 2;
    return db - da;
  });
  for (const t of near.slice(0, 220)) {
    const base = project(t.x, t.y, t.z);
    const top = project(t.x + t.lean * t.size, t.y + t.size, t.z);
    if (!base || !top) continue;
    const w = Math.max(1.5, t.size * 0.42 * base.scale);
    ctx.fillStyle = PALETTE.pineDark;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y); ctx.lineTo(base.x - w, base.y); ctx.lineTo(base.x + w, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(219,234,254,0.55)';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y); ctx.lineTo(base.x, base.y); ctx.lineTo(base.x + w, base.y);
    ctx.closePath(); ctx.fill();
  }
}

// The supply-drop target: a lit circle on the snow by the station.
function drawDropTarget(ctx, project, game) {
  if (game.mission.kind !== 'drop') return;
  const y = game.station.y + 1.5;
  const ring = (radius, color, width) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const p = project(game.station.x + Math.cos(a) * radius, y, game.station.z + Math.sin(a) * radius);
      if (p) pts.push(p);
    }
    if (pts.length < 8) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.closePath(); ctx.stroke();
  };
  ring(34, PALETTE.runwayWarm, 3);
  ring(14, PALETTE.panelGreen, 3);
  const centre = project(game.station.x, y, game.station.z);
  if (centre) {
    ctx.font = `bold ${Math.max(12, 13 * centre.scale)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe1b0';
    ctx.fillText('DROP ZONE', centre.x, centre.y - 10);
  }
}

// A slalom ring: a glowing circle standing across the fjord, numbered.
function drawRings(ctx, project, rings, timeSec) {
  for (const ring of rings) {
    if (ring.passed) continue;
    const pts = [];
    const SEG = 26;
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      // Ring plane faces south (the direction the plane arrives from).
      const p = project(ring.x + Math.cos(a) * ring.radius, ring.y + Math.sin(a) * ring.radius, ring.z);
      if (p) pts.push(p);
    }
    if (pts.length < 8) continue;
    const pulse = 0.75 + 0.25 * Math.sin(timeSec * 3 + ring.index);
    ctx.globalAlpha = 0.16 * pulse;
    ctx.fillStyle = PALETTE.auroraGreen;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.95 * pulse;
    ctx.strokeStyle = '#a7ffce';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.closePath(); ctx.stroke();
    ctx.globalAlpha = 1;
    // Number plate at the top of the ring.
    const top = project(ring.x, ring.y + ring.radius + 6, ring.z);
    if (top) {
      ctx.font = `bold ${Math.max(13, 15 * top.scale)}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eafff3';
      ctx.fillText(String(ring.index + 1), top.x, top.y);
    }
  }
}

// Crates on parachutes: small amber boxes under round canopies.
function drawCrates(ctx, project, crates) {
  for (const c of crates) {
    if (c.landed) continue;
    const p = project(c.x, c.y, c.z);
    if (!p) continue;
    const s = Math.max(0.4, p.scale);
    const canopyR = 14 * s;
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.arc(p.x, p.y - 16 * s, canopyR, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,66,0.7)';
    ctx.beginPath();
    ctx.moveTo(p.x - canopyR, p.y - 16 * s); ctx.lineTo(p.x - 4 * s, p.y);
    ctx.moveTo(p.x + canopyR, p.y - 16 * s); ctx.lineTo(p.x + 4 * s, p.y);
    ctx.stroke();
    ctx.fillStyle = '#b5762e';
    ctx.fillRect(p.x - 6 * s, p.y - 2 * s, 12 * s, 12 * s);
    ctx.fillStyle = '#ffe1b0';
    ctx.fillRect(p.x - 6 * s, p.y - 2 * s, 12 * s, 3 * s);
  }
}

// The Kittiwake herself, built from her parts, in chase view.
function drawPlane(ctx, project, plane, airframe) {
  const parts = [];
  for (const part of airframe) {
    const world = part.points.map((p) => {
      const [rx, ry, rz] = rotatePoint(p, plane);
      return [plane.x + rx, plane.y + ry, plane.z + rz];
    });
    const pp = world.map(([x, y, z]) => project(x, y, z));
    if (pp.some((q) => !q)) continue;
    const depth = pp.reduce((s, q) => s + q.depth, 0) / pp.length;
    parts.push({ pts: pp, color: part.color, depth });
  }
  parts.sort((a, b) => b.depth - a.depth);
  for (const pt of parts) poly(ctx, pt.pts, pt.color);
  // Spinning props: a translucent disc plus two blades each.
  for (const side of [-1, 1]) {
    const ex = side * 4.4;
    const hubLocal = [ex, 0.55, -2.8];
    const [hx, hy, hz] = rotatePoint(hubLocal, plane);
    const hub = project(plane.x + hx, plane.y + hy, plane.z + hz);
    if (!hub) continue;
    const discR = 3.4 * hub.scale;
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#dfeaff';
    ctx.beginPath(); ctx.arc(hub.x, hub.y, discR, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#2c3550';
    for (const blade of propBlades(ex, plane.propAngle, 3.2)) {
      const bp = blade.map((p) => {
        const [rx, ry, rz] = rotatePoint(p, plane);
        return project(plane.x + rx, plane.y + ry, plane.z + rz);
      });
      if (bp.every(Boolean)) poly(ctx, bp, '#2c3550');
    }
  }
  ctx.globalAlpha = 1;
  // Nav lights: red port, green starboard, white tail.
  const navs = [
    { local: [-9.5, 1.15, -0.4], color: '#ff4d4d' },
    { local: [9.5, 1.15, -0.4], color: '#39ff9e' },
    { local: [0, 3.4, 6.8], color: '#ffffff' },
  ];
  for (const n of navs) {
    const [rx, ry, rz] = rotatePoint(n.local, plane);
    glowDot(ctx, project(plane.x + rx, plane.y + ry, plane.z + rz), 2.4, n.color);
  }
}

// Full frame: sky, ridges, terrain, runway, station, pines, rings, crates, plane.
export function renderScene(ctx, game) {
  const { plane, cameraMode, timeSec, stars } = game;
  const cam = computeCamera(plane, cameraMode, timeSec);
  const project = makeProjector(cam);
  // Horizon row: where the camera's forward ray meets the sky.
  const horizonY = VIEW_H * 0.52 + cam.pitch * FOCAL;
  drawNightSky(ctx, VIEW_W, VIEW_H, horizonY, plane.pitch * 120, timeSec, stars);
  drawDistantRidges(ctx, horizonY, timeSec);
  drawTerrain(ctx, project, plane);
  drawRunway(ctx, project);
  drawDropTarget(ctx, project, game);
  drawStation(ctx, project, game.station, timeSec);
  drawPines(ctx, project, game.trees, plane);
  drawRings(ctx, project, game.rings, timeSec);
  drawCrates(ctx, project, game.crates);
  if (cameraMode !== 'cockpit') drawPlane(ctx, project, plane, game.airframe);
  // Runway edge lights glow over everything on the ground.
  for (const light of game.runwayLights) {
    const p = project(light.x, RUNWAY.elevation + 1, light.z);
    glowDot(ctx, p, 2.6, light.color, 0.95);
  }
  // Soft vignette so the panel and HUD sit on the frame.
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(2,6,23,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
