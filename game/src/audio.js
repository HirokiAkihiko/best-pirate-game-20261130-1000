// Synthesized sound for Brinewake — no audio files at all.
// A tiny WebAudio kit: cannon booms are filtered noise bursts,
// splashes are short noise swells, coin chimes are two sine notes,
// and the sea underneath is a slow looping brown-noise wash.

let ctx = null;
let master = null;
let muted = false;
let seaStarted = false;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
  if (c && !seaStarted) {
    seaStarted = true;
    startSea();
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function noiseBuffer(seconds) {
  const c = ensureContext();
  const len = Math.max(1, Math.floor(c.sampleRate * seconds));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function playNoise(seconds, filterFreq, peak, type = 'lowpass') {
  const c = ensureContext();
  if (!c || muted) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(seconds);
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = c.createGain();
  const now = c.currentTime;
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  src.connect(filter).connect(gain).connect(master);
  src.start(now);
  src.stop(now + seconds);
}

function playTone(freq, seconds, peak, type = 'sine', slideTo = null, delay = 0) {
  const c = ensureContext();
  if (!c || muted) return;
  const osc = c.createOscillator();
  osc.type = type;
  const now = c.currentTime + delay;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + seconds + 0.05);
}

function startSea() {
  const c = ensureContext();
  if (!c) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  const gain = c.createGain();
  gain.gain.value = 0.05;
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.14;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
}

export const sfx = {
  cannon() {
    playNoise(0.5, 240, 0.9);
    playTone(68, 0.42, 0.7, 'sine', 34);
  },
  enemyCannon() {
    playNoise(0.4, 200, 0.45);
    playTone(58, 0.35, 0.35, 'sine', 30);
  },
  splash() {
    playNoise(0.35, 900, 0.28, 'bandpass');
  },
  hit() {
    playNoise(0.22, 1400, 0.5, 'highpass');
    playTone(190, 0.18, 0.3, 'square', 90);
  },
  coin() {
    playTone(880, 0.12, 0.22, 'sine');
    playTone(1318, 0.2, 0.22, 'sine', null, 0.09);
  },
  sink() {
    playNoise(1.1, 500, 0.5);
    playTone(220, 1.0, 0.25, 'sine', 55);
  },
  board() {
    playTone(392, 0.12, 0.25, 'triangle');
    playTone(523, 0.12, 0.25, 'triangle', null, 0.1);
    playTone(659, 0.22, 0.25, 'triangle', null, 0.2);
  },
  thunder() {
    playNoise(1.4, 160, 0.8);
  },
  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => playTone(n, 0.28, 0.25, 'triangle', null, i * 0.13));
  },
  lose() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => playTone(n, 0.3, 0.25, 'triangle', null, i * 0.15));
  },
};
