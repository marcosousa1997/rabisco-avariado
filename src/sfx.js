// Sons sintetizados (sem ficheiros) e vibração. Desligados por defeito; a escolha fica guardada.
const KEY = 'rabisco:som';
let on = false;
try { on = localStorage.getItem(KEY) === '1'; } catch { /* */ }
let ac = null;
const ctx = () => {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
};

export const soundOn = () => on;
export function setSound(v) {
  on = !!v;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* */ }
  if (on) { ctx(); play('pop'); }
}

function noise(a, dur) {
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = buf; return s;
}
function env(a, g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function tone(a, t, freq, dur, type = 'sine', peak = 0.25, to = null) {
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(a, g, t, peak, 0.005, dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
function whoosh(a, t, dur, from, to, peak = 0.18) {
  const s = noise(a, dur); const f = a.createBiquadFilter(); const g = a.createGain();
  f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(a, g, t, peak, dur * 0.3, dur * 0.7); s.connect(f).connect(g).connect(a.destination); s.start(t);
}

const SOUNDS = {
  flip: (a, t) => { whoosh(a, t, 0.35, 900, 3500, 0.12); whoosh(a, t + 0.25, 0.25, 2500, 600, 0.08); },
  pop: (a, t) => tone(a, t, 520, 0.12, 'triangle', 0.22, 900),
  tick: (a, t) => tone(a, t, 1400, 0.04, 'square', 0.06),
  stamp: (a, t) => { tone(a, t, 140, 0.25, 'sine', 0.5, 50); whoosh(a, t, 0.08, 2000, 400, 0.3); },
  hit: (a, t) => { [523, 659, 784, 1047].forEach((f, i) => tone(a, t + i * 0.08, f, 0.18, 'triangle', 0.18)); },
  miss: (a, t) => { tone(a, t, 330, 0.18, 'sawtooth', 0.08, 300); tone(a, t + 0.18, 247, 0.35, 'sawtooth', 0.08, 180); },
  drum: (a, t) => { for (let i = 0; i < 18; i++) whoosh(a, t + i * 0.055, 0.06, 300, 200, 0.1 + i * 0.008); tone(a, t + 1.05, 110, 0.4, 'sine', 0.5, 55); },
  coin: (a, t) => { tone(a, t, 988, 0.08, 'square', 0.07); tone(a, t + 0.08, 1319, 0.2, 'square', 0.07); }
};

export function play(name) {
  if (!on) return;
  const a = ctx(); if (!a) return;
  try { SOUNDS[name]?.(a, a.currentTime + 0.01); } catch { /* */ }
}

export function buzz(pattern) {
  if (!on) return;
  try { navigator.vibrate?.(pattern); } catch { /* */ }
}
