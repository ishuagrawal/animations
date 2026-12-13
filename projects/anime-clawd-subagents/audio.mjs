// The score and the sound design, synthesised from scratch (no samples): an original lofi
// piece in D major at 80 BPM with a triplet swing, Rhodes-style FM keys, upright-ish bass,
// soft drums and vinyl, a music-box motif and a flute line for the pour; and close-miked,
// ASMR-scale foley — every cue time comes from src/timeline.js, the same numbers the picture uses.
//   node audio.mjs            → out/audio.wav
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CUE, DUR, SPB } from './src/timeline.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const SR = 48000;
const LEN = Math.ceil((DUR + 0.3) * SR);
const bus = () => [new Float32Array(LEN), new Float32Array(LEN)];
const DRY = bus(), MUS = bus(), ROOM = bus(), HALL = bus();

// ---------------- utilities ----------------
let _s = 12345;
const rnd = () => { _s = (_s * 1664525 + 1013904223) >>> 0; return _s / 4294967296; };
const nrm = () => rnd() * 2 - 1;
const TAU = Math.PI * 2;
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = (n) => { const m = n.match(/^([A-G])(#|b)?(-?\d)$/); const b = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return 12 * (+m[3] + 1) + b; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// put a mono buffer onto a stereo bus at time t (equal-power pan, optional sends)
function put(B, t, x, gain = 1, pan = 0, room = 0, hall = 0) {
  const i0 = Math.round(t * SR);
  const a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * gain, gr = Math.sin(a) * gain;
  for (let i = 0; i < x.length; i++) {
    const j = i0 + i;
    if (j < 0 || j >= LEN) continue;
    const v = x[i];
    B[0][j] += v * gl; B[1][j] += v * gr;
    if (room) { ROOM[0][j] += v * gl * room; ROOM[1][j] += v * gr * room; }
    if (hall) { HALL[0][j] += v * gl * hall; HALL[1][j] += v * gr * hall; }
  }
}
const buf = (sec) => new Float32Array(Math.max(1, Math.round(sec * SR)));

// RBJ biquad, applied in place; type lp/hp/bp/peak, can sweep with fn(i)→freq
function biquad(x, type, f0, q = 0.707, gainDb = 0, sweep) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0, b1, b2, a1, a2;
  const coef = (f) => {
    const w = TAU * clamp(f, 10, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, gainDb / 40);
    let B0, B1, B2, A0, A1, A2;
    if (type === 'lp') { B0 = (1 - c) / 2; B1 = 1 - c; B2 = (1 - c) / 2; A0 = 1 + al; A1 = -2 * c; A2 = 1 - al; }
    else if (type === 'hp') { B0 = (1 + c) / 2; B1 = -(1 + c); B2 = (1 + c) / 2; A0 = 1 + al; A1 = -2 * c; A2 = 1 - al; }
    else if (type === 'bp') { B0 = al; B1 = 0; B2 = -al; A0 = 1 + al; A1 = -2 * c; A2 = 1 - al; }
    else { B0 = 1 + al * A; B1 = -2 * c; B2 = 1 - al * A; A0 = 1 + al / A; A1 = -2 * c; A2 = 1 - al / A; }
    b0 = B0 / A0; b1 = B1 / A0; b2 = B2 / A0; a1 = A1 / A0; a2 = A2 / A0;
  };
  coef(f0);
  for (let i = 0; i < x.length; i++) {
    if (sweep && (i & 31) === 0) coef(sweep(i));
    const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}
const noise = (sec, k = 1) => { const b = buf(sec); for (let i = 0; i < b.length; i++) b[i] = nrm() * k; return b; };
function envExp(x, decay, attack = 0.002) {
  for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] *= Math.min(1, t / attack) * Math.exp(-t / decay); }
  return x;
}
function sine(sec, f, phase = 0) { const b = buf(sec); let p = phase; for (let i = 0; i < b.length; i++) { const fi = typeof f === 'function' ? f(i / SR) : f; p += TAU * fi / SR; b[i] = Math.sin(p); } return b; }
const mix = (...xs) => { const n = Math.max(...xs.map(([x]) => x.length)); const o = new Float32Array(n); for (const [x, g] of xs) for (let i = 0; i < x.length; i++) o[i] += x[i] * g; return o; };
const sat = (x, k = 1.5) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / Math.tanh(k); return x; };

// ---------------- instruments ----------------
// Rhodes-ish electric piano: two FM pairs (body + tine), tremolo handled by the pan of each note
function ep(m, dur, vel) {
  const f = midi(m), len = dur + 1.2;
  const b = buf(len);
  let pc = 0, pm = 0, pt = 0, ptm = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const rel = t < dur ? 1 : Math.exp(-(t - dur) / 0.18);
    const env = Math.min(1, t / 0.004) * Math.exp(-t / (1.6 + 40 / f)) * rel;
    const idx = 1.4 * vel * Math.exp(-t / 0.35) + 0.25;
    pm += TAU * f / SR; pc += TAU * f / SR;
    const body = Math.sin(pc + idx * Math.sin(pm));
    ptm += TAU * f * 14 / SR; pt += TAU * f / SR;
    const tine = Math.sin(pt + 1.2 * Math.exp(-t / 0.05) * Math.sin(ptm)) * Math.exp(-t / 0.4);
    b[i] = (body * 0.8 + tine * 0.25 * vel) * env * vel;
  }
  return biquad(sat(b, 1.2), 'lp', 4200);
}
function bass(m, dur, vel) {
  const f = midi(m), b = buf(dur + 0.3);
  let p = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.006) * Math.exp(-t / 0.9) * (t < dur ? 1 : Math.exp(-(t - dur) / 0.06));
    p += TAU * f / SR;
    b[i] = (Math.sin(p) + 0.3 * Math.sin(2 * p) * Math.exp(-t / 0.12) + 0.12 * Math.sin(3 * p) * Math.exp(-t / 0.05)) * env * vel;
  }
  return biquad(sat(b, 1.6), 'lp', 900);
}
function musicbox(m, vel = 1) {
  const f = midi(m), b = buf(1.8);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = (Math.sin(TAU * f * t) * Math.exp(-t / 0.9) + 0.35 * Math.sin(TAU * f * 4.0 * t) * Math.exp(-t / 0.18) + 0.12 * Math.sin(TAU * f * 9.2 * t) * Math.exp(-t / 0.05)) * Math.min(1, t / 0.002) * vel;
  }
  return b;
}
function flute(m, dur, vel = 1) {
  const f = midi(m), b = buf(dur + 0.25);
  let p = 0;
  const br = biquad(noise(dur + 0.25), 'bp', f * 2, 2.5);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const env = smooth(0, 0.07, t) * (t < dur ? 1 : Math.exp(-(t - dur) / 0.12));
    const vib = 1 + 0.006 * Math.sin(TAU * 5.2 * t) * smooth(0.15, 0.5, t);
    p += TAU * f * vib / SR;
    b[i] = (Math.sin(p) + 0.18 * Math.sin(2 * p) + 0.06 * Math.sin(3 * p) + br[i] * 0.12) * env * vel;
  }
  return b;
}
function pad(ms, dur, vel = 1) {
  const len = dur + 1.5, b = buf(len);
  const ph = ms.map(() => [rnd() * TAU, rnd() * TAU]);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const env = smooth(0, 0.9, t) * (t < dur ? 1 : Math.exp(-(t - dur) / 0.6));
    let v = 0;
    ms.forEach((m, k) => { const f = midi(typeof m === 'string' ? NOTE(m) : m); ph[k][0] += TAU * f * 1.003 / SR; ph[k][1] += TAU * f * 0.997 / SR; v += Math.sin(ph[k][0]) + Math.sin(ph[k][1]) + 0.3 * Math.sin(2 * ph[k][0]); });
    b[i] = v * env * vel / ms.length;
  }
  return biquad(b, 'lp', 2400);
}
function kick(vel = 1) {
  const b = buf(0.45); let p = 0;
  for (let i = 0; i < b.length; i++) { const t = i / SR; const f = 48 + 90 * Math.exp(-t / 0.035); p += TAU * f / SR; b[i] = Math.sin(p) * Math.exp(-t / 0.22) * vel; }
  const c = envExp(biquad(noise(0.02), 'lp', 2500), 0.004); for (let i = 0; i < c.length; i++) b[i] += c[i] * 0.3 * vel;
  return sat(b, 1.3);
}
function snare(vel = 1) {
  const n = envExp(biquad(noise(0.3), 'bp', 2600, 0.9), 0.09);
  const body = envExp(sine(0.3, 185), 0.06);
  return biquad(mix([n, 0.9 * vel], [body, 0.5 * vel]), 'lp', 6500);
}
function hat(vel = 1, open = false) { return biquad(envExp(noise(open ? 0.3 : 0.06), open ? 0.12 : 0.018), 'hp', 7500, 0.7).map((v) => v * vel); }
function shaker(vel = 1) { const b = biquad(noise(0.12), 'bp', 7000, 1.2); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] *= smooth(0, 0.03, t) * Math.exp(-t / 0.04) * vel; } return b; }

// ---------------- foley ----------------
function bell(f0, dur = 2.2, k = 1, parts = [[1, 1, 1], [2.76, 0.45, 0.55], [5.4, 0.25, 0.3], [8.93, 0.12, 0.18]]) {
  const b = buf(dur);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    let v = 0;
    for (const [r, a, d] of parts) v += a * Math.sin(TAU * f0 * r * t) * Math.exp(-t / (dur * 0.45 * d)) * (1 + 0.15 * Math.sin(TAU * 1.3 * t));
    b[i] = v * Math.min(1, t / 0.001) * k;
  }
  return b;
}
function tup(k = 1, f = 520) { return envExp(biquad(noise(0.08), 'lp', f, 1.2), 0.018).map((v) => v * 1.6 * k); }
function knock(f = 600, k = 1, decay = 0.05) { const n = envExp(biquad(noise(0.25), 'bp', f, 5), decay); const s = envExp(sine(0.25, f * 0.98), decay * 1.3); return mix([n, 0.8 * k], [s, 0.5 * k]); }
function pop(k = 1, f0 = 500) { const b = sine(0.12, (t) => f0 + 1400 * t * 8); envExp(b, 0.03); const c = envExp(biquad(noise(0.01), 'hp', 3000), 0.002); return mix([b, 0.7 * k], [c, 0.3 * k]); }
function sparkle(k = 1) { const out = buf(0.6); for (let j = 0; j < 6; j++) { const f = 3000 + rnd() * 4000; const b = envExp(sine(0.3, f), 0.05 + rnd() * 0.06); const o = Math.round(rnd() * 0.3 * SR); for (let i = 0; i < b.length && o + i < out.length; i++) out[o + i] += b[i] * 0.15 * k; } return out; }
function snapCrisp(k = 1) { return mix([envExp(biquad(noise(0.06), 'hp', 2500), 0.006), 0.9 * k], [envExp(biquad(noise(0.08), 'bp', 900, 2), 0.02), 0.4 * k]); }
function thud(k = 1) { return mix([envExp(sine(0.3, (t) => 95 + 60 * Math.exp(-t / 0.02)), 0.07), 0.9 * k], [knock(420, 0.6 * k, 0.04), 1], [envExp(biquad(noise(0.1), 'lp', 900), 0.03), 0.3 * k]); }
function chop(k = 1) {
  const squish = envExp(biquad(noise(0.12), 'bp', 1800, 1.4), 0.03);
  const board = knock(380, 1, 0.045);
  const blade = envExp(biquad(noise(0.05), 'hp', 6000), 0.01);
  return mix([squish, 0.6 * k], [board, 0.9 * k], [blade, 0.35 * k]);
}
function rustle(dur, k = 1) {
  const b = buf(dur);
  for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] = nrm() * (rnd() < 0.08 ? 1 : 0.15) * Math.sin(Math.PI * t / dur); }
  return biquad(biquad(b, 'bp', 3500, 0.8), 'hp', 1200).map((v) => v * k);
}
function iceCrack(k = 1) {
  const out = buf(1.2);
  const crack = envExp(biquad(noise(0.08), 'hp', 1500), 0.012);
  for (let i = 0; i < crack.length; i++) out[i] += crack[i] * 1.0;
  for (let j = 0; j < 40; j++) { // crunchy fractures
    const o = Math.round(Math.pow(rnd(), 1.8) * 0.5 * SR), c = envExp(biquad(noise(0.02), 'bp', 2000 + rnd() * 5000, 3), 0.003 + rnd() * 0.004);
    for (let i = 0; i < c.length && o + i < out.length; i++) out[o + i] += c[i] * (0.5 + rnd()) * 0.8;
  }
  const ring = mix([envExp(sine(1.2, 1240), 0.25), 0.12], [envExp(sine(1.2, 2930), 0.15), 0.08], [envExp(sine(1.2, 4410), 0.08), 0.05]);
  for (let i = 0; i < ring.length; i++) out[i] += ring[i];
  return out.map((v) => v * k);
}
function tink(f = 3200, k = 1) { return bell(f, 0.5, k * 0.5, [[1, 1, 1], [2.3, 0.4, 0.5], [4.1, 0.2, 0.3]]); }
function block(m, k = 1) { return mix([knock(900, 0.5 * k, 0.03), 1], [envExp(sine(0.6, midi(m)), 0.16), 0.55 * k], [envExp(sine(0.6, midi(m) * 4), 0.04), 0.15 * k]); }
function clunk(k = 1) { return mix([knock(240, 1.0 * k, 0.07), 1], [tink(2600, 0.6 * k), 1], [envExp(sine(0.5, 760), 0.12), 0.15 * k]); }
function ratchet(k = 1) { return mix([envExp(biquad(noise(0.03), 'bp', 4200, 4), 0.004), 1.0 * k], [envExp(sine(0.05, 2400), 0.006), 0.3 * k]); }
function scrape(dur, k = 1) {
  const b = biquad(noise(dur), 'bp', 450, 0.8);
  for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] *= Math.sin(Math.PI * t / dur) * (0.6 + 0.4 * (rnd() < 0.05 ? 2 : 1)); }
  return b.map((v) => v * k);
}
function plop(k = 1) { return mix([envExp(sine(0.2, (t) => 260 - 400 * t), 0.04), 0.7 * k], [envExp(biquad(noise(0.1), 'lp', 1200), 0.03), 0.6 * k]); }
function boing(k = 1) { const b = sine(0.35, (t) => 330 + 140 * Math.sin(TAU * 9 * t) * Math.exp(-t / 0.12)); envExp(b, 0.1); return mix([b, 0.4 * k], [plop(0.6 * k), 1]); }
function creak(k = 1) {
  const b = buf(0.3);
  for (let i = 0; i < b.length; i++) { const t = i / SR; const f = 180 + 80 * t; b[i] = (Math.sin(TAU * f * t) > 0.6 ? 1 : -0.2) * Math.sin(Math.PI * t / 0.3); }
  return biquad(b, 'bp', 900, 3).map((v) => v * 0.5 * k);
}
function pour(dur, k = 1) {
  // a viscous stream: low-passed hiss + rising glugs + the ice fizzing as syrup soaks in
  const out = buf(dur + 0.4);
  const st = biquad(noise(dur + 0.4), 'lp', 1400);
  for (let i = 0; i < st.length; i++) { const t = i / SR; st[i] *= smooth(0, 0.12, t) * (t < dur ? 1 : Math.exp(-(t - dur) / 0.1)) * (0.8 + 0.2 * Math.sin(TAU * 7 * t)); out[i] += st[i] * 0.45; }
  for (let g = 0; g < dur * 6; g++) {
    const o = Math.round((0.08 + rnd() * (dur - 0.1)) * SR), f0 = 220 + rnd() * 260;
    const gb = envExp(sine(0.09, (t) => f0 * (1 + t * 9)), 0.025);
    for (let i = 0; i < gb.length && o + i < out.length; i++) out[o + i] += gb[i] * 0.35;
  }
  for (let j = 0; j < dur * 70; j++) {
    const o = Math.round((0.15 + rnd() * dur) * SR), c = envExp(biquad(noise(0.01), 'bp', 4000 + rnd() * 4000, 4), 0.002);
    for (let i = 0; i < c.length && o + i < out.length; i++) out[o + i] += c[i] * 0.35;
  }
  return out.map((v) => v * k);
}
function crunch(k = 1) {
  const out = buf(0.25);
  for (let j = 0; j < 26; j++) { const o = Math.round(rnd() * 0.16 * SR), c = envExp(biquad(noise(0.012), 'bp', 2500 + rnd() * 5000, 3), 0.003); for (let i = 0; i < c.length && o + i < out.length; i++) out[o + i] += c[i] * (0.4 + rnd()); }
  return out.map((v) => v * k);
}
// Kani's voice: a tiny chirp, pitched in the key
function chirp(m, k = 1, kind = 'up') {
  const f = midi(m), d = kind === 'long' ? 0.35 : 0.13;
  const b = sine(d, (t) => f * (kind === 'down' ? 1.25 - 0.5 * t / d : 0.8 + 0.35 * Math.min(t / (d * 0.5), 1)) * (1 + 0.03 * Math.sin(TAU * 28 * t)));
  for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] *= Math.sin(Math.PI * Math.min(t / d, 1)) ** 0.7 * k; }
  return biquad(b, 'peak', f * 2, 2, 6);
}
function kiiin(k = 1) { const b = sine(0.6, (t) => 3400 + 300 * t); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] *= smooth(0, 0.05, t) * Math.exp(-t / 0.3) * k; } return b; }
function whistle(dur, k = 1) { const b = sine(dur, (t) => 700 + 1500 * (t / dur) ** 1.3); const n = biquad(noise(dur), 'bp', 1500, 1.5); for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] = (b[i] * 0.6 + n[i] * 0.4) * smooth(0, 0.1, t) * (1 - smooth(dur - 0.15, dur, t)) * k; } return b; }
function boom(k = 1) {
  const low = envExp(sine(3.0, (t) => 42 + 30 * Math.exp(-t / 0.08)), 0.7);
  const body = envExp(biquad(noise(3.0), 'lp', 300), 0.45);
  const crack = envExp(biquad(noise(0.2), 'bp', 1500, 1), 0.04);
  return sat(mix([low, 1.0 * k], [body, 0.8 * k], [crack, 0.3 * k]), 1.4);
}
function crackle(dur, k = 1) {
  const out = buf(dur);
  for (let j = 0; j < dur * 160; j++) { const o = Math.round(Math.pow(rnd(), 0.7) * dur * SR * 0.95), c = envExp(biquad(noise(0.01), 'bp', 3000 + rnd() * 5000, 2), 0.0015); for (let i = 0; i < c.length && o + i < out.length; i++) out[o + i] += c[i] * (0.3 + rnd()) * Math.exp(-o / SR / dur * 1.5); }
  return out.map((v) => v * k);
}
function keyClick(k = 1) { return mix([knock(2200, 0.5 * k, 0.012), 1], [envExp(biquad(noise(0.02), 'hp', 5000), 0.003), 0.3 * k]); }

// ---------------- ambience beds ----------------
function bed(t0, t1, gen, gain, pan = 0, room = 0) {
  const b = buf(t1 - t0);
  gen(b);
  put(DRY, t0, b, gain, pan, room);
}
// cicadas by day (pulsing minmin), higurashi at dusk, suzumushi crickets at night
bed(0, DUR, (b) => {
  const n = biquad(biquad(noise(b.length / SR), 'bp', 4800, 1.4), 'peak', 6200, 3, 6);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const level = (1 - smooth(30, 47, t)) * (0.65 + 0.35 * Math.sin(TAU * 0.11 * t));
    const pulse = 0.55 + 0.45 * Math.sin(TAU * 6.5 * t) * Math.sin(TAU * 0.7 * t + 1);
    b[i] = n[i] * level * pulse;
  }
}, 0.05, -0.35);
bed(0, DUR, (b) => {
  // higurashi: descending "kana-kana-kana" trains every few seconds from late afternoon
  for (let k = 0; k < 9; k++) {
    const s = 30 + k * 3.2 + rnd() * 1.4; if (s > 58) break;
    const len = 2.4, o = Math.round(s * SR);
    for (let i = 0; i < len * SR && o + i < b.length; i++) {
      const t = i / SR, f = 5200 - 900 * (t / len);
      const gate = Math.max(0, Math.sin(TAU * (11 - 3 * t / len) * t)) ** 3;
      b[o + i] += Math.sin(TAU * f * t + 3 * Math.sin(TAU * 90 * t)) * gate * Math.sin(Math.PI * t / len);
    }
  }
}, 0.028, 0.45, 0.3);
bed(0, DUR, (b) => {
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, lvl = smooth(55, 59, t);
    if (lvl <= 0) continue;
    const ring = Math.max(0, Math.sin(TAU * 2.1 * t)) ** 6 + 0.6 * Math.max(0, Math.sin(TAU * 1.7 * t + 2)) ** 6;
    b[i] = (Math.sin(TAU * 4400 * t) * 0.6 + Math.sin(TAU * 4620 * t) * 0.4) * ring * lvl * (0.6 + 0.4 * Math.sin(TAU * 40 * t));
  }
}, 0.025, 0.2, 0.25);
// wind + city: a soft low bed with slow gusts
bed(0, DUR, (b) => {
  const w = biquad(noise(b.length / SR), 'lp', 500);
  const c = biquad(noise(b.length / SR), 'lp', 160);
  for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] = w[i] * (0.4 + 0.6 * Math.sin(TAU * 0.07 * t + 1) ** 2) * 0.7 + c[i] * 0.9; }
}, 0.05, 0);
// vinyl: hiss + sparse crackle (part of the lofi texture, on the music bus)
{
  const b = buf(DUR);
  const h = biquad(noise(DUR), 'bp', 3500, 0.5);
  for (let i = 0; i < b.length; i++) b[i] = h[i] * 0.012 + (rnd() < 0.0004 ? nrm() * 0.5 : 0);
  biquad(b, 'lp', 7000);
  put(MUS, 0, b, 0.35, 0.1);
}

// ---------------- the score ----------------
const BAR = SPB * 4;
const swing = (beatPos) => { const b = Math.floor(beatPos), f = beatPos - b; return b + (Math.abs(f - 0.5) < 1e-6 ? 2 / 3 : f); }; // 8th offbeats land on the triplet
const at = (bar, beat) => bar * BAR + swing(beat) * SPB;
const V = {
  Gmaj9: ['G2', ['B3', 'D4', 'F#4', 'A4']], Fsm7: ['F#2', ['A3', 'C#4', 'E4', 'A4']], Em9: ['E2', ['G3', 'B3', 'D4', 'F#4']],
  A13s: ['A2', ['G3', 'B3', 'D4', 'F#4']], A7: ['A2', ['G3', 'C#4', 'E4']], AoverG: ['G2', ['A3', 'C#4', 'E4', 'A4']],
  B7b9: ['B2', ['A3', 'C4', 'D#4', 'F#4']], A13: ['A2', ['G3', 'C#4', 'F#4', 'B4']], Dmaj9: ['D2', ['F#3', 'A3', 'C#4', 'E4']], GD: ['D2', ['B3', 'D4', 'F#4', 'A4']],
};
// bar → [[chord, beats], ...]
const CH = [
  [['Gmaj9', 4]], [['Fsm7', 4]], [['Em9', 4]], [['A13s', 3], ['A7', 1]],
  [['Gmaj9', 4]], [['Fsm7', 4]], [['Em9', 4]], [['A13s', 3], ['A7', 1]],
  [['Gmaj9', 4]], [['Fsm7', 4]], [['Em9', 4]], [['A13', 4]],
  [['Gmaj9', 4]], [['Fsm7', 4]], [['Em9', 4]], [['A13s', 4]],
  [['Gmaj9', 4]], [['AoverG', 4]], [['Fsm7', 2], ['B7b9', 2]], [['Em9', 2], ['A13', 2]],
  [['Dmaj9', 4]], [['GD', 4]], [['Dmaj9', 4]],
];
const silentMusic = (t) => t > CUE.silenceFrom - 0.05 && t < CUE.musicReturn - 0.02;
const dipMusic = (t) => t > 20.25 && t < 21.7;
for (let bar = 0; bar < CH.length; bar++) {
  let beat = 0;
  for (const [name, beats] of CH[bar]) {
    const [bn, keys] = V[name];
    const t = at(bar, beat);
    // keys: strike on the downbeat, a softer re-strike on the swung "2&", sometimes "4"
    const intro = bar < 2;
    const strikes = bar === 15 ? [[0, 0.5, 4]] : bar >= 22 ? [[0, 0.85, 4]] : [[0, 0.8, 1.5], [1.5, 0.45, 1], ...(beats >= 4 && bar % 2 ? [[3, 0.4, 1]] : [])];
    for (const [b, vel, d] of strikes) {
      if (b >= beats) continue;
      const tt = at(bar, beat + b);
      if (silentMusic(tt) && bar !== 15) continue;
      keys.forEach((n, k) => put(MUS, tt + k * 0.008 + rnd() * 0.006, ep(NOTE(n), d * SPB, vel * (bar === 15 ? 0.6 : 1)), 0.11, -0.35 + k * 0.23 + 0.1 * Math.sin(tt * 2.5), 0.25));
    }
    // bass from bar 2
    if (bar >= 2 && bar !== 15) {
      const r = NOTE(bn);
      const line = beats >= 4 ? [[0, r, 1], [1.5, r + 12, 0.5], [2, r, 1], [3.5, r + 7, 0.5]] : [[0, r, 1], [1, r + 7, 0.6]];
      for (const [b, m, d] of line) { const tt = at(bar, beat + b); if (silentMusic(tt) || dipMusic(tt)) continue; put(MUS, tt, bass(m, d * SPB * 0.9, bar >= 20 ? 0.6 : 0.9), 0.32, 0); }
    }
    beat += beats;
  }
  // drums
  if (bar >= 2 && bar !== 15 && bar < 22) {
    const soft = bar >= 20 ? 0.55 : bar < 4 ? 0.7 : 1;
    for (const [b, v] of [[0, 1], [1.5, 0.5], [2, 0.85]]) { const tt = at(bar, b); if (!silentMusic(tt) && !dipMusic(tt)) put(MUS, tt, kick(v * soft), 0.3, 0); }
    for (const b of [1, 3]) { const tt = at(bar, b); if (!silentMusic(tt) && !dipMusic(tt)) put(MUS, tt, snare(soft * (bar < 4 ? 0.6 : 0.85)), 0.13, 0.05, 0.3); }
    for (let e = 0; e < 8; e++) { const b = e * 0.5, tt = at(bar, b); if (!silentMusic(tt) && !dipMusic(tt)) put(MUS, tt + rnd() * 0.005, hat((e % 2 ? 0.9 : 0.55) * soft), 0.05, 0.3); }
    if (bar >= 9 && bar <= 11) for (let e = 0; e < 12; e++) put(MUS, bar * BAR + e * SPB / 3, shaker(e % 3 === 0 ? 1 : 0.6), 0.05, -0.3);
  }
}
// pad swell into the silence, and under the climax
put(MUS, at(14, 0), pad(['G3', 'B3', 'D4', 'F#4'], BAR, 1), 0.07, 0, 0.4);
put(MUS, at(15, 0), pad(['G3', 'B3', 'D4', 'F#4', 'A4'], BAR * 0.9, 0.7), 0.05, 0, 0.5);
for (let bar = 16; bar < 20; bar++) put(MUS, at(bar, 0), pad(V[CH[bar][0][0]][1], BAR * 0.95, 1), 0.06, 0, 0.4);
put(MUS, at(20, 0), pad(['F#3', 'A3', 'C#4', 'E4'], BAR * 3, 1), 0.07, 0, 0.5);
// music-box motif (original)
const MB = {
  4: [[0, 'F#5', 0.5], [0.5, 'A5'], [1, 'B5'], [2.5, 'A5'], [3, 'F#5']],
  5: [[0, 'E5'], [0.5, 'F#5'], [1, 'A5'], [3, 'C#6']],
  6: [[0, 'B5'], [1, 'A5'], [1.5, 'F#5'], [2, 'E5'], [3.5, 'D5']],
  7: [[1, 'A5'], [1.5, 'G5'], [2, 'F#5'], [3, 'E5']],
  10: [[0, 'D6'], [2, 'C#6']], 11: [[0, 'B5'], [2, 'A5']],
  12: [[0, 'F#5'], [0.5, 'A5'], [1, 'B5'], [2.5, 'D6'], [3, 'B5']],
  13: [[0, 'C#6'], [0.5, 'B5'], [1, 'A5'], [3, 'E5']],
  14: [[0, 'B5'], [1, 'A5'], [1.5, 'F#5'], [2, 'E5'], [3, 'F#5'], [3.5, 'A5']],
  20: [[3, 'A5']], 21: [[0, 'F#5'], [1, 'E5'], [2, 'D5']], 22: [[0, 'A5'], [0.5, 'D6']],
};
for (const [bar, ns] of Object.entries(MB)) for (const [b, n] of ns) { const tt = at(+bar, b); if (dipMusic(tt)) continue; put(MUS, tt, musicbox(NOTE(n), 0.8), 0.075, 0.25, 0.35); }
// the flute line over the pour
const FL = {
  16: [[0, 'D5', 0.67], [0.5, 'E5', 0.33], [1, 'F#5', 1], [2, 'A5', 1.5], [3.5, 'B5', 0.4]],
  17: [[0, 'C#6', 1.5], [1.5, 'B5', 0.4], [2, 'A5', 1], [3, 'E5', 1]],
  18: [[0, 'F#5', 1], [1, 'E5', 0.6], [1.5, 'D#5', 0.4], [2, 'F#5', 1], [3, 'A5', 1]],
  19: [[0, 'G5', 1], [1, 'F#5', 0.6], [1.5, 'E5', 0.4], [2, 'C#5', 2]],
  20: [[0, 'D5', 3.2]],
};
for (const [bar, ns] of Object.entries(FL)) for (const [b, n, d] of ns) put(MUS, at(+bar, b), flute(NOTE(n), d * SPB * 0.95, 0.8), 0.085, -0.15, 0.45);

// ---------------- foley at the cue times ----------------
const F = (t, x, g, pan = 0, room = 0.15, hall = 0) => put(DRY, t, x, g, pan, room, hall);
// opening
CUE.furinTing.forEach((t, i) => F(t, bell(midi(NOTE('F#6')), 2.6, 1), 0.1 - i * 0.02, 0.2, 0.3));
F(CUE.dewDrop + 0.33, tink(5200, 0.5), 0.12, -0.1);
CUE.trayDrip.forEach((t) => F(t + 0.28, tink(4600, 0.5), 0.1, 0.15));
F(CUE.laptopSleep, mix([musicbox(NOTE('A5'), 1), 1], [(() => { const b = buf(0.3); const m = musicbox(NOTE('D5'), 1); const o = Math.round(0.16 * SR); for (let i = 0; i + o < b.length && i < m.length; i++) b[i + o] = m[i]; return b; })(), 1]), 0.06, -0.2);
// the train on the plain and the crossing bell — distant, mostly reverb
{
  const len = CUE.trainOut - CUE.trainIn + 1.5;
  const b = buf(len);
  const rumble = biquad(noise(len), 'lp', 220);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, u = t / len;
    const clack = (() => { const p = (t * 2.6) % 1; return p < 0.02 || (p > 0.18 && p < 0.2) ? 1 : 0; })();
    b[i] = (rumble[i] * 1.2 + clack * nrm() * 0.6) * Math.sin(Math.PI * u);
  }
  biquad(b, 'lp', 1800);
  for (let s = 0; s < 4; s++) { const seg = b.slice(Math.round(s * b.length / 4), Math.round((s + 1) * b.length / 4)); put(DRY, CUE.trainIn + s * len / 4, seg, 0.06, -0.7 + s * 0.45, 0, 0.6); }
  for (let t = CUE.crossing[0]; t < CUE.crossing[1]; t += 0.42) put(DRY, t, bell((Math.round((t - CUE.crossing[0]) / 0.42) % 2) ? 760 : 880, 0.5, 1, [[1, 1, 1], [2.4, 0.4, 0.5]]), 0.012, 0.55, 0, 0.8);
}
// the work begins
F(CUE.keyTap, keyClick(1.2), 0.25, -0.3);
F(CUE.keyTap + 0.03, mix([musicbox(NOTE('D5'), 1), 1]), 0.05, -0.3);
CUE.spawn.forEach((t, i) => { F(t, pop(1, 420 + i * 120), 0.22, -0.4 + i * 0.1); F(t, sparkle(1), 0.25, -0.3); F(t + 0.05, chirp(NOTE(['A5', 'B5', 'D6'][i]), 1), 0.07, -0.3 + i * 0.15); });
CUE.land.forEach((t, i) => F(t, tup(0.9, 600), 0.4, -0.2 + i * 0.1));
CUE.headbutt.forEach((t) => { F(t, tup(1, 380), 0.45, 0); F(t, chirp(NOTE('E5'), 0.8, 'down'), 0.05, 0); });
F(CUE.stemSnap, snapCrisp(1), 0.35, 0.05);
F(CUE.berryThud, thud(1), 0.55, 0);
F(CUE.berryRoll[0], scrape(CUE.berryRoll[1] - CUE.berryRoll[0], 1), 0.25, 0.15);
F(CUE.chop[0] - 0.18, tup(0.8), 0.3, 0.2);
CUE.chop.forEach((t, i) => F(t, chop(1), 0.7, 0.1 - i * 0.05));
[CUE.chop[0] + 0.2, CUE.chop[1] + 0.2, CUE.chop[2] + 0.2].forEach((t) => F(t, scrape(0.18, 0.6), 0.2, -0.1));
CUE.mintTug.forEach((t) => F(t, rustle(0.25, 1), 0.45, -0.25));
F(CUE.mintSnap, snapCrisp(0.6), 0.3, -0.2);
F(CUE.mintSnap + 0.05, chirp(NOTE('D6'), 0.9, 'down'), 0.06, -0.2);
F(CUE.sitDown, tup(1, 300), 0.5, -0.2);
F(CUE.mintSnap + 0.1, rustle(1.2, 0.35), 0.25, -0.1);
F(CUE.leafLand, rustle(0.25, 0.6), 0.3, 0);
F(CUE.trayHop, tup(0.8), 0.3, 0.1);
F(22.3, tup(1, 420), 0.4, 0.1);
F(CUE.trayCrack, iceCrack(1), 0.6, 0.05, 0.3);
CUE.cubePop.forEach((t, i) => F(t, tink(3000 + i * 400, 0.8), 0.25, -0.2 + i * 0.2));
F(23.25, tup(0.8), 0.35, 0);
F(23.35, chirp(NOTE('A5'), 0.9), 0.06, 0.1);
// the climb: each block is a note, rising up the scale
CUE.stairs.forEach((t, i) => { F(t, block(NOTE(['D5', 'E5', 'F#5', 'A5', 'B5', 'D6'][i]), 1), 0.3, 0.3 - i * 0.1, 0.25); F(t, tup(0.6), 0.25, 0); });
F(26.92, clunk(1), 0.5, 0.1, 0.25);
// the crank and the shaving: ratchet clicks on the triplet grid, scrapes swelling with each turn
for (let t = CUE.crankClicks.from; t < CUE.shaveTo; t += CUE.crankClicks.step) F(t, ratchet(1), t < 29.6 ? 0.18 : 0.09, 0.15);
{
  const t0 = CUE.shaveFrom, t1 = CUE.shaveTo, len = t1 - t0 + 0.4;
  const b = buf(len);
  const hiss = biquad(biquad(noise(len), 'bp', 5500, 0.6), 'peak', 3200, 2, 5);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    const sw = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(Math.PI * 0.5 * t * 2)), 1.5);
    const grain = rnd() < 0.06 ? 1.8 : 1;
    b[i] = hiss[i] * sw * grain * smooth(0, 0.2, t) * (1 - smooth(len - 0.5, len, t)) * (t + t0 > 29.6 && t + t0 < 32.6 ? 1.15 : 0.85);
  }
  F(t0, b, 0.2, 0.05, 0.2);
  // the snow landing in the glass: a soft, sparkling patter
  const pat = buf(len);
  for (let j = 0; j < len * 120; j++) { const o = Math.round(rnd() * (len - 0.05) * SR), c = envExp(biquad(noise(0.01), 'bp', 6000 + rnd() * 3000, 3), 0.0015); for (let i = 0; i < c.length && o + i < pat.length; i++) pat[o + i] += c[i] * 0.4; }
  F(t0 + 0.3, pat, 0.25, -0.05);
}
F(CUE.frostLand, crunch(0.6), 0.3, 0.2);
F(CUE.shakeOff, mix([rustle(0.35, 1), 0.6], [crunch(1), 0.6]), 0.45, 0.2);
F(CUE.shakeOff + 0.1, chirp(NOTE('B5'), 0.9, 'up'), 0.06, 0.2);
F(CUE.pushFrom, scrape(CUE.pushTo - CUE.pushFrom, 1), 0.35, 0);
CUE.slicePlop.forEach((t) => F(t, plop(1), 0.4, 0.1));
F(CUE.mochiRoll, scrape(0.6, 0.5), 0.2, -0.1);
CUE.mochiBoing.forEach((t, i) => F(t, boing(1 - i * 0.15), 0.3, -0.1 + i * 0.1));
// the hush before the pour: just a far wind chime
F(CUE.silenceFrom + 0.9, bell(midi(90), 2.6, 1), 0.035, 0.4, 0.5);
// pours
const levers = [[CUE.redLever, CUE.redFrom, CUE.redTo, 1], [CUE.greenLever, CUE.greenFrom, CUE.greenTo, 2], [CUE.blueLever, CUE.blueFrom, CUE.blueTo, 3]];
levers.forEach(([lv, a, b, n], i) => {
  for (let k = 0; k < n; k++) F(lv + k * 0.04, tup(1, 420), 0.45, 0.1);
  F(lv + 0.05, creak(1), 0.3, 0.1);
  F(a, pour(b - a, 1), [0.6, 0.45, 0.45][i], -0.05 + i * 0.1, 0.2);
  F(lv - 0.15, chirp(NOTE(['D5', 'F#5', 'A5'][i]), 0.8, 'up'), 0.06, 0);
});
[CUE.greenSlide, CUE.blueSlide].forEach(([a, b]) => F(a, scrape(b - a, 0.8), 0.3, 0.15));
// dusk: the bow and the first bite
F(CUE.bowChime, bell(midi(86), 2.4, 1), 0.06, 0, 0.4);
CUE.scoop.forEach((t, i) => F(t, crunch(1), 0.45, -0.3 + i * 0.2));
F(CUE.freeze, kiiin(1), 0.035, 0);
['D5', 'F#5', 'A5', 'D6'].forEach((n, i) => F(CUE.chirpChord + i * 0.03, chirp(NOTE(n), 1, 'long'), 0.07, -0.3 + i * 0.2, 0.3));
// fireworks over the river: launch whistle, boom (late — it is far away), crackle
[[CUE.fireworkLaunch, CUE.fireworkBurst, CUE.fireworkBoom, 1], [CUE.firework2 - 0.9, CUE.firework2, CUE.firework2Boom, 0.8], [CUE.firework3 - 0.9, CUE.firework3, CUE.firework3Boom, 0.9]].forEach(([l, b, bm, k], i) => {
  F(l, whistle(b - l, k), 0.03, -0.1 + i * 0.2, 0, 0.6);
  F(bm, boom(k), 0.13, -0.05 + i * 0.1, 0, 0.45);
  F(bm + 0.3, crackle(1.8, k), 0.07, 0.1 - i * 0.1, 0, 0.4);
});
F(CUE.titleIn, bell(midi(86), 3.0, 1), 0.05, 0, 0.5);

// ---------------- reverbs (Freeverb), automation, master ----------------
function freeverb(inL, inR, size, damp, wet) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => Math.round(d * SR / 44100 * size));
  const aps = [556, 441, 341, 225].map((d) => Math.round(d * SR / 44100));
  const out = [new Float32Array(LEN), new Float32Array(LEN)];
  [inL, inR].forEach((inp, ch) => {
    const spread = ch ? 23 : 0;
    const cb = combs.map((d) => ({ b: new Float32Array(d + spread), i: 0, f: 0 }));
    const ab = aps.map((d) => ({ b: new Float32Array(d + spread), i: 0 }));
    const o = out[ch];
    for (let n = 0; n < LEN; n++) {
      const x = inp[n] * 0.015;
      let y = 0;
      for (const c of cb) { const v = c.b[c.i]; c.f = v * (1 - damp) + c.f * damp; c.b[c.i] = x + c.f * 0.84; c.i = (c.i + 1) % c.b.length; y += v; }
      for (const a of ab) { const v = a.b[a.i]; a.b[a.i] = y + v * 0.5; y = v - y; a.i = (a.i + 1) % a.b.length; }
      o[n] = y * wet;
    }
  });
  return out;
}
const room = freeverb(ROOM[0], ROOM[1], 0.6, 0.35, 3.0);
const hall = freeverb(HALL[0], HALL[1], 1.15, 0.5, 4.0);
const musRev = freeverb(MUS[0], MUS[1], 0.85, 0.45, 0.6);

// the music bus: an opening low-pass that blooms as the groove arrives; ducked under the hush
const ML = MUS[0].slice(), MR = MUS[1].slice();
for (let i = 0; i < LEN; i++) { ML[i] += musRev[0][i]; MR[i] += musRev[1][i]; }
const sweep = (i) => 600 + 9000 * smooth(1.0, 6.0, i / SR);
biquad(ML, 'lp', 600, 0.7, 0, sweep); biquad(MR, 'lp', 600, 0.7, 0, sweep);
const L = new Float32Array(LEN), Rr = new Float32Array(LEN);
for (let i = 0; i < LEN; i++) {
  const t = i / SR;
  const mg = 0.32 * (1 - 0.55 * smooth(20.2, 20.45, t) * (1 - smooth(21.3, 21.7, t))) * (1 - 0.82 * smooth(44.6, 45.1, t) * (1 - smooth(47.7, 48.05, t))) * (1 - smooth(67.4, DUR, t));
  L[i] = (DRY[0][i] + room[0][i] + hall[0][i]) * 1.6 + ML[i] * mg;
  Rr[i] = (DRY[1][i] + room[1][i] + hall[1][i]) * 1.6 + MR[i] * mg;
}
if (process.env.DEBUG) {
  const r = (b0, b1, a, z) => { let e = 0; for (let i = Math.round(a * SR); i < Math.round(z * SR); i += 4) { const v = b0[i] + (b1 ? b1[i] : 0); e += v * v; } return (10 * Math.log10(e / ((z - a) * SR / 4) + 1e-12)).toFixed(0); };
  const row = []; for (let s = 0; s < 69; s += 3) row.push(`${s}: fx ${r(DRY[0], room[0], s, s + 3)} mus ${r(MUS[0], null, s, s + 3)}`);
  console.log(row.join(' | '));
}
// gentle bus compression + soft clip, then normalise to −1 dBFS
let env = 0;
for (let i = 0; i < LEN; i++) {
  const lv = Math.max(Math.abs(L[i]), Math.abs(Rr[i]));
  env = lv > env ? env + (lv - env) * 0.01 : env * 0.99995;
  const g = env > 0.5 ? 0.5 / env + (1 - 0.5 / env) * 0.4 : 1;
  L[i] = Math.tanh(L[i] * g * 1.1); Rr[i] = Math.tanh(Rr[i] * g * 1.1);
}
let peak = 0; for (let i = 0; i < LEN; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i]));
const norm = 0.89 / peak;
// fade the very end
for (let i = 0; i < LEN; i++) { const t = i / SR; const f = 1 - smooth(DUR - 0.6, DUR, t); L[i] *= norm * f; Rr[i] *= norm * f; }

// ---------------- write WAV (16-bit PCM stereo) ----------------
const data = Buffer.alloc(44 + LEN * 4);
data.write('RIFF', 0); data.writeUInt32LE(36 + LEN * 4, 4); data.write('WAVE', 8); data.write('fmt ', 12);
data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(SR, 24); data.writeUInt32LE(SR * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34);
data.write('data', 36); data.writeUInt32LE(LEN * 4, 40);
for (let i = 0; i < LEN; i++) { data.writeInt16LE(Math.round(clamp(L[i], -1, 1) * 32767), 44 + i * 4); data.writeInt16LE(Math.round(clamp(Rr[i], -1, 1) * 32767), 46 + i * 4); }
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out', 'audio.wav'), data);
console.log('audio.wav', (LEN / SR).toFixed(2) + 's', 'peak-norm ×' + norm.toFixed(2));
