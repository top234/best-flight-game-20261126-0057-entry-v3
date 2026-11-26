// skyRenderer.js — the Arctic night sky: one job, everything above the horizon.
// Paints the deep-blue gradient, the seeded stars, a low moon, and the aurora
// borealis as slow translucent ribbons that drift with time. Pure screen-space
// painting: the camera only sets where the horizon sits and how high the sky is.
import { PALETTE } from './gameConfig.js';
import { mulberry32 } from './seededRandom.js';

// One aurora ribbon: a wavy band defined by control heights across the screen.
function makeRibbon(seed, baseY, amp, speed) {
  const rng = mulberry32(seed);
  const points = [];
  for (let i = 0; i <= 12; i++) points.push({ x: i / 12, y: rng() * 2 - 1, phase: rng() * Math.PI * 2 });
  return { points, baseY, amp, speed };
}

const RIBBONS = [
  makeRibbon(101, 0.16, 90, 0.021),
  makeRibbon(202, 0.10, 70, -0.014),
  makeRibbon(303, 0.24, 60, 0.032),
];

// Draw the sky for this frame. horizonY is the screen row of the horizon,
// pitchOffset shifts the stars with the plane's pitch, timeSec drives the aurora.
export function drawNightSky(ctx, w, h, horizonY, pitchOffset, timeSec, stars) {
  // Deep night gradient: near-black at the top, blue-grey at the horizon glow.
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, Math.max(horizonY, 1));

  // Stars, twinkling slowly, dimmed near the horizon haze.
  for (const s of stars) {
    const sx = ((s.azimuth / (Math.PI * 2)) * w * 1.4 - w * 0.2 + timeSec * 0.4) % (w + 40);
    const sy = horizonY - s.elevation * horizonY * 0.9 + pitchOffset * 40;
    if (sy < -4 || sy > horizonY) continue;
    const tw = 0.55 + 0.45 * Math.sin(timeSec * 0.9 + s.twinklePhase);
    ctx.globalAlpha = tw * 0.9;
    ctx.fillStyle = '#dfeaff';
    ctx.fillRect(sx < 0 ? sx + w + 40 : sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // The moon: a small pale disc with a soft halo, upper right.
  const mx = w * 0.82; const my = horizonY * 0.28 + pitchOffset * 30;
  const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 70);
  halo.addColorStop(0, 'rgba(220,235,255,0.5)');
  halo.addColorStop(1, 'rgba(220,235,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 70, my - 70, 140, 140);
  ctx.fillStyle = '#e8f1ff';
  ctx.beginPath(); ctx.arc(mx, my, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c3d4ea';
  ctx.beginPath(); ctx.arc(mx - 5, my - 3, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 6, my + 5, 3, 0, Math.PI * 2); ctx.fill();

  // Aurora ribbons: layered translucent waves, brightest at the crest.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const colors = [PALETTE.auroraGreen, PALETTE.auroraTeal, PALETTE.auroraViolet];
  RIBBONS.forEach((ribbon, ri) => {
    const baseY = ribbon.baseY * horizonY;
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      const width = 0.55 - band * 0.16;
      ctx.globalAlpha = (0.34 - band * 0.1) * (ri === 0 ? 1 : 0.75);
      ctx.fillStyle = colors[ri % colors.length];
      const top = [];
      const bottom = [];
      for (const p of ribbon.points) {
        const x = p.x * w;
        const wave = Math.sin(p.x * 5.2 + timeSec * ribbon.speed * 10 + p.phase) * ribbon.amp * p.y * 0.4
          + Math.sin(p.x * 9.1 - timeSec * ribbon.speed * 6) * 12;
        top.push([x, baseY + wave - band * 26]);
        bottom.push([x, baseY + wave + (90 - band * 22) * width + 26]);
      }
      ctx.moveTo(top[0][0], top[0][1]);
      for (const [x, y] of top) ctx.lineTo(x, y);
      for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(bottom[i][0], bottom[i][1]);
      ctx.closePath();
      ctx.fill();
    }
  });
  ctx.restore();
  ctx.globalAlpha = 1;
}
