// engineAudio.js — synthesized sound for AURORA RUN: one job, every noise the game makes.
// WebAudio only, no audio files: a twin-engine drone, wind rush, a ring chime,
// a crate thump, a landing thud and a stall buzzer. Silent until the pilot's
// first key or click (browsers demand a gesture before sound).
export function createAudio() {
  return {
    ctx: null, master: null, engineOsc: null, engineOsc2: null,
    engineGain: null, windGain: null, windSrc: null, muted: false, started: false,
  };
}

// Start the audio graph on the first user gesture. Safe to call repeatedly.
export function startAudio(audio) {
  if (audio.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(ctx.destination);
    // Engine: two detuned sawtooth oscillators through a low-pass filter.
    audio.engineOsc = ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 52;
    audio.engineOsc2 = ctx.createOscillator();
    audio.engineOsc2.type = 'sawtooth';
    audio.engineOsc2.frequency.value = 52 * 1.5 + 1;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    audio.engineGain = ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(filter);
    audio.engineOsc2.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    audio.engineOsc2.start();
    // Wind: a looped noise buffer through a band-pass filter.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    audio.windSrc = ctx.createBufferSource();
    audio.windSrc.buffer = buf;
    audio.windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    audio.windGain = ctx.createGain();
    audio.windGain.gain.value = 0;
    audio.windSrc.connect(windFilter);
    windFilter.connect(audio.windGain);
    audio.windGain.connect(audio.master);
    audio.windSrc.start();
    audio.started = true;
  } catch (e) {
    // No audio is a degraded game, never a broken one.
    audio.started = false;
  }
}

// Every frame: engine pitch follows throttle, wind follows speed.
export function updateEngineSound(audio, plane, dt) {
  if (!audio.started || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const rpm = 46 + plane.throttle * 58 + plane.speed * 0.12;
  audio.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
  audio.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 1, t, 0.08);
  const target = plane.fuel > 0 ? 0.05 + plane.throttle * 0.075 : 0;
  audio.engineGain.gain.setTargetAtTime(target, t, 0.1);
  const windTarget = Math.min(0.16, plane.speed * 0.0016);
  audio.windGain.gain.setTargetAtTime(windTarget, t, 0.15);
}

// One-shot blips: a short oscillator burst with an envelope.
function blip(audio, freq, dur, type, vol, slideTo) {
  if (!audio.started || !audio.ctx) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}

export function playRingChime(audio, clean) {
  blip(audio, clean ? 880 : 660, 0.35, 'sine', 0.25);
  setTimeout(() => blip(audio, clean ? 1320 : 990, 0.4, 'sine', 0.2), 90);
}

export function playDropThump(audio) {
  blip(audio, 140, 0.25, 'triangle', 0.3, 60);
}

export function playLandingThud(audio, hard) {
  blip(audio, hard ? 90 : 120, hard ? 0.5 : 0.3, 'triangle', hard ? 0.4 : 0.25, 40);
}

export function playCrashSound(audio) {
  blip(audio, 220, 0.8, 'sawtooth', 0.3, 40);
  blip(audio, 110, 1.0, 'triangle', 0.35, 30);
}

export function playClick(audio) {
  blip(audio, 520, 0.07, 'square', 0.12);
}

export function playStallBuzz(audio) {
  blip(audio, 180, 0.3, 'square', 0.15, 140);
}
