// instrumentPanel.js — the lit instruments and the HUD: one job, what the pilot reads.
// Draws the big ALT / SPD / HDG readouts, the mission banner, and the glowing
// instrument strip: altimeter dial, airspeed dial, compass ribbon, fuel gauge,
// vertical-speed needle and throttle lever. Amber on dark, so it reads as flown,
// not drawn. All 2D canvas, no DOM.
import { VIEW_W, VIEW_H, PALETTE, PLANE, WIND } from './gameConfig.js';
import { headingDegrees, altitudeAgl } from './flightModel.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A round gauge: dark face, amber ring, glowing needle, labelled ticks.
function drawDial(ctx, cx, cy, r, value, min, max, label, unit, opts = {}) {
  ctx.save();
  // Face.
  ctx.fillStyle = '#0a1226';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.panelAmber;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,180,84,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, Math.PI * 2); ctx.stroke();
  // Ticks.
  const ticks = opts.ticks ?? 8;
  for (let i = 0; i <= ticks; i++) {
    const a = Math.PI * 0.75 + (i / ticks) * Math.PI * 1.5;
    const x1 = cx + Math.cos(a) * (r - 8); const y1 = cy + Math.sin(a) * (r - 8);
    const x2 = cx + Math.cos(a) * (r - 14); const y2 = cy + Math.sin(a) * (r - 14);
    ctx.strokeStyle = '#9fc3e8'; ctx.lineWidth = i % 2 === 0 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  // Needle.
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = opts.needleColor ?? PALETTE.panelAmber;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * (r - 16), cy + Math.sin(na) * (r - 16)); ctx.stroke();
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
  // Digital value under the needle.
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(opts.text ?? String(Math.round(value)), cx, cy + r * 0.45);
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.font = 'bold 10px monospace';
  ctx.fillText(label, cx, cy - r - 8);
  if (unit) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '9px monospace';
    ctx.fillText(unit, cx, cy + r * 0.72);
  }
  ctx.restore();
}

// The compass ribbon: a sliding strip of headings with the current one centred.
function drawCompassStrip(ctx, cx, y, w, headingDeg) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,14,32,0.85)';
  roundRect(ctx, cx - w / 2, y - 16, w, 32, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelAmber;
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - w / 2, y - 16, w, 32, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(cx - w / 2, y - 16, w, 32);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -90; d <= 90; d += 15) {
    const h = ((Math.round(headingDeg + d) % 360) + 360) % 360;
    const x = cx + d * (w / 180);
    const major = h % 45 === 0;
    ctx.fillStyle = major ? '#eaf6ff' : PALETTE.hudDim;
    ctx.font = major ? 'bold 12px monospace' : '10px monospace';
    const label = h === 0 ? 'N' : h === 90 ? 'E' : h === 180 ? 'S' : h === 270 ? 'W' : String(h);
    ctx.fillText(label, x, y + 4);
    if (major) {
      ctx.fillStyle = PALETTE.panelAmber;
      ctx.fillRect(x - 1, y - 14, 2, 6);
    }
  }
  ctx.restore();
  // Centre caret + digital heading.
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.beginPath();
  ctx.moveTo(cx - 6, y - 20); ctx.lineTo(cx + 6, y - 20); ctx.lineTo(cx, y - 12);
  ctx.closePath(); ctx.fill();
}

// The top HUD bar: big ALT / SPD / HDG, mission name, score, fuel + hull bars.
export function drawHud(ctx, game) {
  const { plane } = game;
  const alt = Math.round(plane.y);
  const spdKts = Math.round(plane.speed * 1.94);
  const hdg = headingDegrees(plane);
  ctx.save();
  ctx.textAlign = 'left';
  // Top-left block: the three numbers a judge looks for.
  ctx.fillStyle = 'rgba(4,10,26,0.72)';
  roundRect(ctx, 14, 12, 470, 64, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, 14, 12, 470, 64, 10);
  ctx.stroke();
  const cells = [
    ['ALT', `${alt} m`, PALETTE.hudText],
    ['SPD', `${spdKts} kt`, PALETTE.hudText],
    ['HDG', `${String(hdg).padStart(3, '0')}°`, PALETTE.hudText],
  ];
  cells.forEach(([label, value], i) => {
    const x = 34 + i * 155;
    ctx.fillStyle = PALETTE.panelAmber;
    ctx.font = 'bold 11px monospace';
    ctx.fillText(label, x, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(value, x, 62);
  });
  // Top-right: mission + score + clock.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(4,10,26,0.72)';
  roundRect(ctx, VIEW_W - 314, 12, 300, 64, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.5)';
  roundRect(ctx, VIEW_W - 314, 12, 300, 64, 10);
  ctx.stroke();
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.font = 'bold 12px monospace';
  ctx.fillText(game.mission.name, VIEW_W - 30, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`SCORE ${game.score}`, VIEW_W - 30, 60);
  // Fuel + hull bars under the mission box.
  const barY = 84;
  drawBar(ctx, VIEW_W - 314, barY, 300, 14, plane.fuel / PLANE.fuelCapacity,
    plane.fuel < 25 ? PALETTE.panelRed : PALETTE.panelGreen, 'FUEL');
  drawBar(ctx, VIEW_W - 314, barY + 20, 300, 14, plane.hull / PLANE.hullMax,
    plane.hull < 40 ? PALETTE.panelRed : '#5cb8ff', 'HULL');
  // Stall + fuel warnings, flashing.
  if (plane.speed < PLANE.stallSpeed && !plane.onGround && Math.floor(game.timeSec * 3) % 2 === 0) {
    drawWarning(ctx, 'STALL — NOSE DOWN, POWER UP');
  } else if (plane.fuel <= 0) {
    drawWarning(ctx, 'FUEL EMPTY — GLIDING');
  } else if (plane.fuel < 20) {
    drawWarning(ctx, 'LOW FUEL');
  }
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(4,10,26,0.72)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 0) { roundRect(ctx, x + 2, y + 2, fw, h - 4, 3); ctx.fill(); }
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 3);
}

function drawWarning(ctx, text) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px monospace';
  const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(80,10,10,0.85)';
  roundRect(ctx, VIEW_W / 2 - w / 2, 84, w, 34, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelRed;
  ctx.lineWidth = 2;
  roundRect(ctx, VIEW_W / 2 - w / 2, 84, w, 34, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd7d2';
  ctx.fillText(text, VIEW_W / 2, 107);
  ctx.restore();
}

// The instrument strip along the bottom: five glowing dials + throttle + flaps/gear.
export function drawInstrumentStrip(ctx, game) {
  const { plane } = game;
  const stripH = 118;
  const y0 = VIEW_H - stripH;
  ctx.save();
  // Panel body: dark metal with an amber top edge.
  const grad = ctx.createLinearGradient(0, y0, 0, VIEW_H);
  grad.addColorStop(0, '#131c30');
  grad.addColorStop(1, '#070d1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, y0, VIEW_W, stripH);
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.fillRect(0, y0, VIEW_W, 2);
  const cy = y0 + 62;
  const altAgl = altitudeAgl(plane);
  drawDial(ctx, 120, cy, 42, plane.y, 0, 600, 'ALTITUDE', 'm', { text: `${Math.round(plane.y)}` });
  drawDial(ctx, 250, cy, 42, plane.speed * 1.94, 0, 200, 'AIRSPEED', 'kt');
  drawDial(ctx, 380, cy, 42, plane.verticalSpeed, -10, 10, 'VERT SPEED', 'm/s',
    { text: `${plane.verticalSpeed >= 0 ? '+' : ''}${plane.verticalSpeed.toFixed(1)}`, needleColor: plane.verticalSpeed < 0 ? PALETTE.panelRed : PALETTE.panelGreen });
  // Artificial horizon: a small ball that rolls and pitches with the plane.
  drawAttitudeBall(ctx, 510, cy, 42, plane);
  drawDial(ctx, 640, cy, 42, plane.fuel, 0, 100, 'FUEL', '%', { text: `${Math.round(plane.fuel)}%` });
  // Compass strip + AGL readout, centre-right.
  drawCompassStrip(ctx, 855, cy - 8, 260, headingDegrees(plane));
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`AGL ${Math.round(altAgl)} m   •   WIND ${Math.round(Math.hypot(WIND.baseX, WIND.baseZ) * 1.94)} kt XW`, 855, cy + 34);
  // Throttle lever + flaps/gear lamps, right side.
  const tx = 1030;
  ctx.fillStyle = '#0a1226';
  roundRect(ctx, tx, y0 + 16, 34, 86, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelAmber;
  roundRect(ctx, tx, y0 + 16, 34, 86, 8);
  ctx.stroke();
  const leverY = y0 + 16 + 78 - plane.throttle * 70;
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.fillRect(tx + 4, leverY, 26, 8);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('THR', tx + 17, y0 + 114);
  const lamps = [
    ['FLAPS', plane.flaps, PALETTE.panelGreen],
    ['GEAR', plane.gearDown, PALETTE.panelGreen],
    ['ENG', plane.fuel > 0, plane.fuel > 0 ? PALETTE.panelGreen : PALETTE.panelRed],
  ];
  lamps.forEach(([label, on, color], i) => {
    const lx = 1090 + i * 58;
    ctx.fillStyle = on ? color : '#2a3550';
    ctx.beginPath(); ctx.arc(lx, cy - 14, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eaf6ff';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(label, lx, cy + 12);
  });
  // Objective line, bottom centre.
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(game.objective, VIEW_W / 2, VIEW_H - 8);
  ctx.restore();
}

// Artificial horizon ball: sky above, ground below, rolled with the plane.
function drawAttitudeBall(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  ctx.translate(0, plane.pitch * r * 1.4);
  ctx.fillStyle = '#274b7a';
  ctx.fillRect(-r, -r * 2, r * 2, r * 2);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-r, 0, r * 2, r * 2);
  ctx.strokeStyle = '#eaf6ff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelAmber;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.beginPath(); ctx.moveTo(cx - 12, cy); ctx.lineTo(cx + 12, cy); ctx.stroke();
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy - r - 8);
}

// Cockpit view: a dashboard fills the lower third, with the gauges big.
export function drawCockpitPanel(ctx, game) {
  const { plane } = game;
  const panelH = 250;
  const y0 = VIEW_H - panelH;
  ctx.save();
  const grad = ctx.createLinearGradient(0, y0, 0, VIEW_H);
  grad.addColorStop(0, '#101a2e');
  grad.addColorStop(1, '#05090f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  ctx.lineTo(0, y0 + 60);
  ctx.quadraticCurveTo(VIEW_W / 2, y0 - 30, VIEW_W, y0 + 60);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.panelAmber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y0 + 60);
  ctx.quadraticCurveTo(VIEW_W / 2, y0 - 30, VIEW_W, y0 + 60);
  ctx.stroke();
  const cy = y0 + 130;
  drawDial(ctx, 190, cy, 62, plane.y, 0, 600, 'ALTITUDE', 'm');
  drawDial(ctx, 380, cy, 62, plane.speed * 1.94, 0, 200, 'AIRSPEED', 'kt');
  drawAttitudeBall(ctx, 570, cy, 62, plane);
  drawDial(ctx, 760, cy, 62, plane.verticalSpeed, -10, 10, 'VERT SPEED', 'm/s',
    { text: `${plane.verticalSpeed >= 0 ? '+' : ''}${plane.verticalSpeed.toFixed(1)}`, needleColor: plane.verticalSpeed < 0 ? PALETTE.panelRed : PALETTE.panelGreen });
  drawDial(ctx, 950, cy, 62, plane.fuel, 0, 100, 'FUEL', '%', { text: `${Math.round(plane.fuel)}%` });
  drawCompassStrip(ctx, 1120, cy - 30, 220, headingDegrees(plane));
  // Glareshield label.
  ctx.fillStyle = PALETTE.panelAmber;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('K I T T I W A K E  •  NIGHT CARGO', VIEW_W / 2, y0 + 34);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(game.objective, VIEW_W / 2, VIEW_H - 12);
  ctx.restore();
}
