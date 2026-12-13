// Tiny WebAudio synth: every sound is generated, no audio assets.
// The context is created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (muted || !ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.1, freq = 1200, delay = 0 } = {}) {
  if (muted || !ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, { type: 'triangle', gain: 0.06 }); },
  hover() { tone(880, 0.04, { type: 'sine', gain: 0.025 }); },
  draw() { noise(0.09, { gain: 0.05, freq: 2400 }); },
  playCard() { noise(0.12, { gain: 0.09, freq: 1600 }); tone(440, 0.1, { type: 'triangle', gain: 0.05, slide: 160 }); },
  hit() { noise(0.14, { gain: 0.16, freq: 500 }); tone(140, 0.16, { type: 'square', gain: 0.07, slide: -70 }); },
  bigHit() { noise(0.25, { gain: 0.22, freq: 350 }); tone(90, 0.3, { type: 'square', gain: 0.1, slide: -40 }); },
  block() { tone(300, 0.12, { type: 'triangle', gain: 0.09 }); tone(450, 0.14, { type: 'triangle', gain: 0.06, delay: 0.03 }); },
  hurt() { tone(220, 0.2, { type: 'sawtooth', gain: 0.08, slide: -110 }); },
  poison() { tone(520, 0.25, { type: 'sine', gain: 0.07, slide: -320 }); },
  buff() { tone(523, 0.12, { type: 'triangle', gain: 0.07 }); tone(784, 0.16, { type: 'triangle', gain: 0.07, delay: 0.08 }); },
  debuff() { tone(392, 0.16, { type: 'triangle', gain: 0.07 }); tone(262, 0.22, { type: 'triangle', gain: 0.07, delay: 0.09 }); },
  heal() { tone(587, 0.14, { type: 'sine', gain: 0.07 }); tone(880, 0.2, { type: 'sine', gain: 0.06, delay: 0.09 }); },
  coin() { tone(988, 0.08, { type: 'square', gain: 0.045 }); tone(1319, 0.16, { type: 'square', gain: 0.045, delay: 0.07 }); },
  potion() { tone(740, 0.12, { type: 'sine', gain: 0.08, slide: 300 }); noise(0.15, { gain: 0.04, freq: 3000, delay: 0.05 }); },
  death() { noise(0.4, { gain: 0.14, freq: 300 }); tone(160, 0.45, { type: 'sawtooth', gain: 0.06, slide: -110 }); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, { type: 'triangle', gain: 0.09, delay: i * 0.13 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.09, delay: i * 0.2 })); },
  turn() { tone(494, 0.1, { type: 'triangle', gain: 0.05 }); },
  shuffle() { noise(0.2, { gain: 0.06, freq: 2000 }); },
};
