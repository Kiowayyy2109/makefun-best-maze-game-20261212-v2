// Clockwork sound, synthesized with WebAudio: escapement ticks, gear chimes,
// the deep clunk of rotor gates swinging, steam hiss and a victory chime
// arpeggio. No audio files, no network. Starts on first user gesture.

let ctx = null;
let muted = false;
let tickTimer = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function tone(freq, seconds, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noiseBurst(seconds, gain = 0.08, when = 0, lowpass = 2400) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export function playEvent(type) {
  if (!ctx || muted) return;
  switch (type) {
    case 'bump': tone(120, 0.08, 'square', 0.05); break;
    case 'gateLocked':
      tone(220, 0.1, 'square', 0.06); tone(174, 0.14, 'square', 0.06, 0.09);
      noiseBurst(0.06, 0.04, 0, 900);
      break;
    case 'gear':
      tone(880, 0.16, 'triangle', 0.14); tone(1318, 0.22, 'triangle', 0.12, 0.09);
      tone(1760, 0.3, 'sine', 0.1, 0.18);
      break;
    case 'rotate':
      noiseBurst(0.35, 0.1, 0, 700);
      tone(98, 0.4, 'sine', 0.18, 0, 65);
      tone(392, 0.18, 'triangle', 0.08, 0.28);
      break;
    case 'steam': noiseBurst(0.5, 0.14, 0, 4200); tone(300, 0.3, 'sawtooth', 0.03, 0, 140); break;
    case 'compass': tone(1568, 0.2, 'sine', 0.1); tone(2093, 0.26, 'sine', 0.08, 0.1); break;
    case 'coreLocked': tone(196, 0.2, 'triangle', 0.1); tone(147, 0.28, 'triangle', 0.1, 0.14); break;
    case 'levelclear':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.13, i * 0.13));
      break;
    case 'victory':
      [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.45, 'triangle', 0.14, i * 0.16));
      noiseBurst(0.6, 0.05, 0.2, 6000);
      break;
    default: break;
  }
}

// A soft escapement tick once a second while a run is live; the last two
// seconds before a rotation tick higher, as an audible warning.
export function startTicker(getState) {
  stopTicker();
  tickTimer = setInterval(() => {
    const s = getState();
    if (!s || s.screen !== 'playing' || !ctx || muted) return;
    const warn = s.rotationIn <= 2.05;
    tone(warn ? 1320 : 880, 0.045, 'square', warn ? 0.05 : 0.025);
    if (warn) tone(1760, 0.04, 'square', 0.04, 0.12);
  }, 1000);
}

export function stopTicker() {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = null;
}
