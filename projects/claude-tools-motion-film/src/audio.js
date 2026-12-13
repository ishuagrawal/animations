// Original score + sound design, synthesised sample by sample (no audio API, no samples).
// Shape borrowed from the reference: 72 BPM, E dorian over a D-major palette, plucked mallets alone
// for the intro, a sub-bass / kick / clap half-time groove at the drop, an airy breakdown, a return,
// then two quiet bars and one last chord. Every visual event in scenes*.js has a cue here.
import { BPM, BEAT, STEP, HALF, BAR, LEAD, DUR, H, SC, BARS } from './timeline.js';

const SR = 48000, N = Math.ceil(DUR * SR);
const TAU = Math.PI * 2;
let L, R, WL, WR, seed;
const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const noise = () => rand() * 2 - 1;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// write a voice: fn(t) → sample, t in seconds from note start
function put(t0, dur, fn, gain = 1, pan = 0, send = 0.18) {
  const i0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4), gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n; i++) {
    const k = i0 + i; if (k < 0 || k >= N) continue;
    const v = fn(i / SR, i);
    L[k] += v * gl; R[k] += v * gr; WL[k] += v * gl * send; WR[k] += v * gr * send;
  }
}
// tiny filters (per voice state)
function bandpass(fc, q) { let a = 0, b = 0; const f = Math.min(0.9, 2 * Math.sin((Math.PI * fc) / SR)), d = 1 / Math.max(0.75, q); return (x, fmod) => { const ff = fmod ? Math.min(0.9, 2 * Math.sin((Math.PI * Math.min(fmod, 8000)) / SR)) : f; a += ff * b; const hp = x - a - d * b; b += ff * hp; return b; }; }
function highpass(fc) { let y = 0, px = 0; const k = Math.exp((-TAU * fc) / SR); return (x) => { y = k * (y + x - px); px = x; return y; }; }
function lowpass(fc) { let y = 0; const k = 1 - Math.exp((-TAU * fc) / SR); return (x) => (y += k * (x - y)); }

// ---- instruments ------------------------------------------------------------------------
// mallet / kalimba pluck: fundamental + octave + twelfth, the upper partials dying faster
function pluck(t, m, vel = 1, pan = 0, o = {}) {
  const f = hz(m), { bright = 1, len = 1, send = 0.26 } = o, hp = highpass(2500);
  put(t, 1.1 * len, (x) => {
    const a = Math.min(1, x / 0.002);
    const s = Math.sin(TAU * f * x) * Math.exp(-x * 5.6 / len) + 0.46 * bright * Math.sin(TAU * 2 * f * x) * Math.exp(-x * 8.5 / len) + 0.2 * bright * Math.sin(TAU * 3.01 * f * x) * Math.exp(-x * 13 / len) + 0.07 * bright * Math.sin(TAU * 5.4 * f * x) * Math.exp(-x * 30);
    return a * (s + (x < 0.008 ? hp(noise()) * 0.5 * (1 - x / 0.008) : 0));
  }, 0.3 * vel, pan, send);
}
function bell(t, m, vel = 1, pan = 0, len = 1) {
  const f = hz(m);
  put(t, 2.4 * len, (x) => { const idx = 2.2 * Math.exp(-x * 5); return Math.sin(TAU * f * x + idx * Math.sin(TAU * 3.5 * f * x)) * Math.exp(-x * 2.6 / len) * Math.min(1, x / 0.003); }, 0.11 * vel, pan, 0.5);
}
function sub(t, m, dur, vel = 1) {
  const f = hz(m); let ph = 0;
  put(t, dur + 0.09, (x) => {
    ph += (TAU * f * (1 + 1.2 * Math.exp(-x * 42))) / SR;
    const env = Math.min(1, x / 0.005) * Math.exp(-x * 0.9) * (x > dur ? Math.max(0, 1 - (x - dur) / 0.08) : 1);
    return env * (Math.tanh(1.7 * Math.sin(ph)) * 0.66 + 0.3 * Math.sin(2 * ph) + 0.14 * Math.sin(3 * ph) + 0.05 * Math.sin(4 * ph));
  }, 0.34 * vel, 0, 0.02);
}
function kick(t, vel = 1) {
  let ph = 0;
  put(t, 0.32, (x) => { ph += (TAU * (46 + 120 * Math.exp(-x * 36))) / SR; return Math.sin(ph) * Math.exp(-x * 10) + (x < 0.004 ? noise() * 0.35 * (1 - x / 0.004) : 0); }, 0.52 * vel, 0, 0.02);
}
function clap(t, vel = 1, pan = 0) {
  const bp = bandpass(1900, 1.1), hp = highpass(900);
  put(t, 0.26, (x) => {
    let e = 0; for (const d of [0, 0.011, 0.023]) if (x >= d) e += Math.exp(-(x - d) * 160) * 0.8;
    e += x > 0.023 ? Math.exp(-(x - 0.023) * 24) * 0.55 : 0;
    return hp(bp(noise())) * e;
  }, 0.42 * vel, pan, 0.34);
}
function snap(t, vel = 1, pan = 0) {
  const bp = bandpass(3100, 2.4);
  put(t, 0.12, (x) => bp(noise()) * (Math.exp(-x * 70) + (x < 0.002 ? 1 : 0)), 0.34 * vel, pan, 0.3);
}
function hat(t, vel = 1, open = false, pan = 0.2) {
  const hp = highpass(7200);
  put(t, open ? 0.22 : 0.05, (x) => hp(noise()) * Math.exp(-x * (open ? 17 : 95)), 0.12 * vel, pan, 0.1);
}
function rim(t, vel = 1, pan = -0.2) { put(t, 0.06, (x) => (Math.sin(TAU * 1720 * x) + 0.5 * Math.sin(TAU * 2480 * x)) * Math.exp(-x * 120), 0.1 * vel, pan, 0.3); }
// keyboard / UI tick
function tick(t, vel = 1, tone = 2200, pan = 0) {
  const hp = highpass(3200);
  put(t, 0.04, (x) => hp(noise()) * Math.exp(-x * 320) * 0.7 + Math.sin(TAU * tone * x) * Math.exp(-x * 150) * 0.5, 0.13 * vel, pan, 0.12);
}
function thock(t, vel = 1, pan = 0) {
  const lp = lowpass(1400);
  put(t, 0.12, (x) => Math.sin(TAU * (120 + 110 * Math.exp(-x * 50)) * x) * Math.exp(-x * 42) + lp(noise()) * Math.exp(-x * 190) * 0.8, 0.3 * vel, pan, 0.14);
}
function pop(t, m, vel = 1, pan = 0) {
  const f = hz(m); let ph = 0;
  put(t, 0.18, (x) => { ph += (TAU * f * (1 + 0.7 * Math.exp(-x * 70))) / SR; return Math.sin(ph) * Math.exp(-x * 30) * Math.min(1, x / 0.0015); }, 0.2 * vel, pan, 0.22);
}
function whoosh(t, dur, f0, f1, vel = 1, pan0 = 0, pan1 = 0, q = 1.4) {
  const bp = bandpass(f0, q);
  const i0 = Math.round(t * SR), n = Math.round(dur * SR);
  for (let i = 0; i < n; i++) {
    const k = i0 + i; if (k < 0 || k >= N) continue;
    const u = i / n, env = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 2), v = bp(noise(), f0 * Math.pow(f1 / f0, u)) * env * 0.16 * vel;
    const pan = pan0 + (pan1 - pan0) * u, gl = Math.cos(((pan + 1) * Math.PI) / 4), gr = Math.sin(((pan + 1) * Math.PI) / 4);
    L[k] += v * gl; R[k] += v * gr; WL[k] += v * gl * 0.3; WR[k] += v * gr * 0.3;
  }
}
function pad(t, notes, dur, vel = 1, att = 0.5, rel = 1.0) {
  notes.forEach((m, j) => {
    const f = hz(m), d = 1 + (j % 2 ? 0.0035 : -0.0035);
    put(t, dur + rel, (x) => {
      const env = Math.min(1, x / att) * (x > dur ? Math.max(0, 1 - (x - dur) / rel) : 1), trem = 1 + 0.06 * Math.sin(TAU * 0.8 * x + j);
      return env * env * trem * (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * d * x + 1) + 0.12 * Math.sin(TAU * 2 * f * x));
    }, 0.036 * vel, (j % 3) * 0.5 - 0.5, 0.5);
  });
}
// a small "ah / oh" voice for the voice-mode bars: saw through two formants
function vox(t, m, vel, vowel) {
  const f = hz(m), F = [[730, 1090], [570, 840], [440, 1020], [300, 870]][vowel % 4], b1 = bandpass(F[0], 5), b2 = bandpass(F[1], 6); let ph = 0;
  put(t, 0.17, (x) => { ph += (f * (1 + 0.03 * Math.sin(TAU * 5.5 * x))) / SR; const saw = 2 * (ph - Math.floor(ph + 0.5)); return (b1(saw) + 0.6 * b2(saw)) * Math.min(1, x / 0.012) * Math.exp(-x * 13); }, 0.3 * vel, 0, 0.3);
}
// Clawd's chirp
function chirp(t, up = true, vel = 1) {
  let ph = 0;
  put(t, 0.09, (x) => { const f = up ? 880 + 1100 * (x / 0.09) : 1700 - 700 * (x / 0.09); ph += f / SR; return (Math.sin(TAU * ph) > 0 ? 1 : -1) * 0.5 * Math.exp(-x * 14) * Math.min(1, x / 0.003) + Math.sin(TAU * ph) * 0.5 * Math.exp(-x * 14); }, 0.075 * vel, 0, 0.3);
}
function riser(t, dur, vel = 1) {
  whoosh(t, dur, 500, 9000, 1.5 * vel, -0.3, 0.3, 0.9);
  put(t, dur, (x) => Math.sin(TAU * (hz(64) * Math.pow(2, x / dur)) * x * 0.75) * Math.pow(x / dur, 2), 0.05 * vel, 0, 0.4);
}

// ---- harmony ----------------------------------------------------------------------------
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const deg = (n, base = 64) => base + 12 * Math.floor(n / 7) + DORIAN[((n % 7) + 7) % 7];    // degree n above E4
// one chord per half bar, looping every two bars: Em9 · Bm7 · Gmaj7 · A6 (bass: E, B, G, A)
const CHORDS = [{ root: 28, tones: [0, 2, 4, 6, 8] }, { root: 35, tones: [4, 6, 8, 10, 11] }, { root: 31, tones: [2, 4, 6, 8, 9] }, { root: 33, tones: [3, 5, 7, 8, 10] }];
const chordAt = (h) => CHORDS[((h % 4) + 4) % 4];
// chord tone k (wraps up an octave past the end of the list)
const tone = (h, k, base = 64) => { const c = chordAt(h).tones, n = c.length; return deg(c[((k % n) + n) % n] + 7 * Math.floor(k / n), base); };

// ---- the groove -------------------------------------------------------------------------
const ARP = [0, 2, 1, 3, 2, 4, 3, 1];
function groove() {
  for (let h = 0; h < 32; h++) {
    const t = H(h), intro = h < 4, a = h >= 4 && h < 16, brk = h >= 16 && h < 20, b = h >= 20 && h < 27, out = h >= 28;
    const full = a || b;
    // mallet arpeggio, sixteenths with holes; quieter under the drop so the event cues read
    if (!out && h !== 27) for (let s = 0; s < 8; s++) {
      const rest = intro ? s === 2 || s === 5 : brk ? s % 2 === 1 : s === 3 || s === 6;
      if (rest) continue;
      const up = b ? 12 : 0, v = (intro ? 0.62 : brk ? 0.42 : 0.4) * (s === 0 ? 1.15 : s % 2 ? 0.72 : 0.9);
      pluck(t + s * STEP, tone(h, ARP[s]) + up - (brk ? 0 : 0), v, ((s * 37) % 7) / 7 - 0.45, { bright: brk ? 0.5 : 1, len: brk ? 1.5 : 1 });
    }
    if (intro && h >= 2) { snap(t + BEAT, 0.8, 0.25); if (h === 3) { snap(t + BEAT + 3 * STEP, 0.4, -0.3); snap(t + BEAT + 3.5 * STEP, 0.55, -0.3); } }
    if (full) {
      // half-time kit: kick 1 (+ pushes), clap on the back beat of every half bar
      kick(t, 1); if (h % 2 === 0) kick(t + 3 * STEP, 0.72); else { kick(t + 2 * STEP, 0.6); kick(t + 7 * STEP, 0.7); }
      clap(t + BEAT, 1, 0.08); snap(t + BEAT, 0.5, -0.4);
      for (let s = 0; s < 8; s++) if (s % 2 === 0 || (b && s % 2 === 1)) hat(t + s * STEP, s % 4 === 2 ? 0.9 : 0.55, false, 0.3);
      if (b) hat(t + 6 * STEP, 0.7, true, -0.3);
      if (h % 4 === 3) for (let k = 0; k < 4; k++) hat(t + (6 + k * 0.5) * STEP, 0.4 + k * 0.14, false, 0.3 - k * 0.2);   // thirty-second roll into the next phrase
      const root = chordAt(h).root;
      sub(t, root, 3 * STEP - 0.02, 1); sub(t + 3 * STEP, root, 3 * STEP - 0.02, 0.8); sub(t + 6 * STEP, root + (h % 2 ? 0 : 12), 2 * STEP - 0.02, 0.62);
    }
    if (brk) { pad(t, [tone(h, 0, 52), tone(h, 1, 52), tone(h, 2, 52), tone(h, 3, 52)], HALF - 0.1, 1.0, 0.35, 0.9); rim(t + BEAT, 0.8); rim(t + BEAT + 2 * STEP, 0.4, 0.3); sub(t, chordAt(h).root + 12, HALF * 0.9, 0.3); }
    if (b && h < 26) pad(t, [tone(h, 0, 52), tone(h, 2, 52), tone(h, 3, 52)], HALF - 0.1, 0.9, 0.2, 0.5);
  }
  // crash-like air on the drop and the return
  for (const h of [4, 20]) { whoosh(H(h) - 0.02, 1.4, 9000, 3500, 1.4, -0.4, 0.4, 0.6); bell(H(h), tone(h, 0, 76), 0.9); }
  // build into the return
  riser(H(19) + 5 * STEP, 3 * STEP, 1); for (let k = 0; k < 6; k++) snap(H(19) + (5 + k * 0.5) * STEP, 0.35 + k * 0.1, k % 2 ? 0.4 : -0.4);
}

// ---- cues: one list per scene, times in seconds from the scene's first frame ---------------
function cues() {
  const at = (name) => { const h = SC[name], t0 = H(h); return { h, t: (x) => t0 + x, pl: (x, k, v = 1, pan = 0, o) => pluck(t0 + x, tone(h, k, 76), v, pan, o) }; };
  let s;
  // 0 hello — snap zoom-out, the box settles, the send button pops
  s = at('hello'); whoosh(s.t(-0.03), 0.5, 5200, 700, 1.1, 0, 0); s.pl(0, 0, 1.1); s.pl(0, 2, 0.7, 0.3); pop(s.t(0.42), 76, 0.8, 0.5); s.pl(0.42, 3, 0.6, 0.5);
  // 1 send — click, collapse, land
  s = at('send'); tick(s.t(0), 1.4, 1800); thock(s.t(0.005), 0.7); whoosh(s.t(0.16), 0.5, 900, 2600, 0.8, 0.5, 0); s.pl(0.7, 2, 0.9); pop(s.t(0.7), 71, 0.7);
  // 2 spark — the arrow leaves, twelve rays open
  s = at('spark'); whoosh(s.t(0), 0.36, 800, 7000, 1.2, 0, 0, 2); for (let i = 0; i < 12; i++) pluck(s.t(0.36 + i * 0.03), tone(s.h, i, 64), 0.42 + i * 0.03, (i / 11) * 1.2 - 0.6, { len: 0.7 }); bell(s.t(0.74), tone(s.h, 4, 76), 0.8);
  // 3 think — two soft pulses
  s = at('think'); for (const x of [0, BEAT]) { pop(s.t(x), 52, 1, 0); bell(s.t(x), tone(s.h, 2, 76), 0.45); } for (let k = 0; k < 8; k++) pluck(s.t(k * STEP + STEP / 2), tone(s.h, [4, 3, 5, 4, 6, 5, 7, 6][k], 88), 0.2, k % 2 ? 0.5 : -0.5, { bright: 0.4, len: 0.6 });
  // 4 reply — words land like syllables, then settle into lines
  s = at('reply'); [0.2, 0.4, 0.5, 0.6, 0.72].forEach((x, k) => s.pl(x, [2, 3, 2, 3, 5][k], 0.95, -0.3 + k * 0.15)); [0.95, 1.02, 1.09].forEach((x, k) => tick(s.t(x), 0.8, 1500 - k * 180, -0.2));
  // 5 artifact — columns rise, the clay one on the beat
  s = at('artifact'); pop(s.t(0), 64, 0.8); [0.06, 0.12, 0.18].forEach((x, k) => s.pl(x + 0.24, k, 0.7, -0.4 + k * 0.2)); s.pl(0.6, 3, 0.9, 0.2); s.pl(BEAT - 0.03, 5, 1.15, 0.4); bell(s.t(BEAT - 0.03), tone(s.h, 5, 76), 0.8, 0.4);
  // 6 Docs · Slides · Design — fan out, fill in, fold away
  s = at('make'); whoosh(s.t(0), 0.3, 1500, 4200, 0.8, -0.6, 0.6); [-0.6, 0, 0.6].forEach((p, k) => s.pl(0.02 + k * 0.06, k * 2, 0.85, p)); for (let k = 0; k < 6; k++) s.pl(0.34 + k * 0.07, k + 1, 0.5, 0.6, { len: 0.6 }); for (let k = 0; k < 5; k++) tick(s.t(0.36 + k * 0.05), 0.5, 2600, -0.6); whoosh(s.t(1.16), 0.4, 3600, 900, 0.8, 0, 0);
  // 7 research — typing, then eight sources
  s = at('research'); for (let k = 0; k < 8; k++) tick(s.t(0.04 + k * 0.046), 0.55 + 0.25 * rand(), 2100 + 300 * rand(), -0.2); pop(s.t(0.44), 69, 0.9); for (let i = 0; i < 8; i++) s.pl(0.56 + i * 0.066, i, 0.75, Math.sin((i / 8) * TAU) * 0.8); whoosh(s.t(1.28), 0.32, 2400, 500, 0.9); pop(s.t(1.58), 59, 0.6);
  // 8 voice — a short spoken phrase
  s = at('voice'); [1, 0.5, 0.95, 0.3, 0.85, 1, 0.45].forEach((v, k) => vox(s.t(k * STEP), [57, 59, 62, 59, 64, 62, 57][k], v, [0, 2, 1, 3, 0, 1, 2][k])); whoosh(s.t(1.14), 0.4, 700, 2200, 0.7); pop(s.t(1.5), 64, 0.7);
  // 9 mobile → window
  s = at('mobile'); pop(s.t(0), 71, 0.8); s.pl(0.06, 2, 0.6); thock(s.t(0.3), 0.9); s.pl(0.32, 0, 0.8); whoosh(s.t(0.98), 0.5, 600, 2400, 1); [1.3, 1.37, 1.44].forEach((x, k) => tick(s.t(x), 0.9, 1900 + k * 300, -0.5 + k * 0.1));
  // 10 prompt — lights out, keys
  s = at('prompt'); thock(s.t(0), 1.1); for (let k = 0; k < 14; k++) { const x = 0.42 + k * 0.066 + (rand() - 0.5) * 0.012; tick(s.t(x), 0.75 + 0.4 * rand(), 1700 + 500 * rand(), -0.1 + 0.2 * rand()); if (k % 5 === 4) thock(s.t(x), 0.25); }
  // 11 work — return key, thinking, a three-line diff, tests pass
  s = at('work'); thock(s.t(0), 1.2); s.pl(0, 0, 0.8); for (let k = 0; k < 6; k++) pluck(s.t(0.16 + k * 0.07), tone(s.h, [2, 4, 3, 5, 4, 6][k], 88), 0.26, k % 2 ? 0.4 : -0.4, { bright: 0.5, len: 0.5 }); pluck(s.t(0.72), tone(s.h, 0, 64), 0.9, -0.3); s.pl(0.72 + STEP / 2, 2, 0.9, 0); s.pl(0.72 + STEP, 3, 0.9, 0.3); tick(s.t(1.14), 1, 2000); s.pl(1.36, 4, 0.9); bell(s.t(1.38), tone(s.h, 6, 76), 0.6);
  // 12 tasks — three ticks, one big check
  s = at('tasks'); whoosh(s.t(0), 0.24, 2000, 3600, 0.5); [2, 3, 4].forEach((n, k) => { tick(s.t(n * STEP), 1.2, 2400); s.pl(n * STEP, k + 1, 0.9, -0.2 + k * 0.2); }); whoosh(s.t(1.06), 0.4, 3000, 800, 0.9); bell(s.t(1.32), tone(s.h, 2, 76), 0.9, -0.2); bell(s.t(1.44), tone(s.h, 4, 76), 1, 0.2);
  // 13 Clawd — pixels pour in, he lands and says hello
  s = at('clawd'); pop(s.t(0.04), 59, 0.7); for (let k = 0; k < 13; k++) { const x = 0.3 + k * 0.05; pop(s.t(x), tone(s.h, [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 7, 8][k], 76), 0.42 + 0.3 * rand(), (rand() - 0.5) * 1.2); } thock(s.t(1.0), 0.8); s.pl(1.0, 0, 0.9); chirp(s.t(1.2), true); chirp(s.t(1.4), true, 0.8); chirp(s.t(1.5), false, 0.7);
  // 14 laptop — he turns, opens it, types
  s = at('laptop'); whoosh(s.t(0), 0.32, 900, 2200, 0.6, 0, -0.3); thock(s.t(0.32), 0.6, 0.4); for (let k = 0; k < 9; k++) { const x = 0.5 + k * STEP * 0.5; tick(s.t(x), 0.7 + 0.4 * rand(), 1600 + 600 * rand(), 0.35); if (k % 3 === 0) s.pl(x, k / 3 + 2, 0.5, 0.5, { len: 0.6 }); } thock(s.t(1.48), 0.7, 0.4);
  // 15 hop — up, over, becomes the pointer
  s = at('hop'); { let ph = 0; put(s.t(0.14), 0.3, (x) => { ph += (300 + 1500 * (x / 0.3) ** 2) / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * (x / 0.3)); }, 0.1, 0, 0.3); } bell(s.t(0.46), tone(s.h, 5, 76), 0.6); thock(s.t(0.8), 0.5); pop(s.t(BEAT), 76, 0.9, 0.3); s.pl(BEAT, 4, 0.8, 0.3);
  // 16 Claude in Chrome — the page arrives, the pointer glides and clicks
  s = at('chrome'); whoosh(s.t(0), 0.4, 1200, 3000, 0.7); s.pl(0, 0, 0.7); whoosh(s.t(0.44), 0.54, 1500, 2600, 0.5, 0, -0.5, 3); tick(s.t(5 * STEP - 0.01), 1.5, 1500, -0.4); tick(s.t(5 * STEP + 0.07), 0.9, 2100, -0.4); s.pl(5 * STEP, 4, 1, -0.3); bell(s.t(5 * STEP), tone(s.h, 4, 76), 0.6, -0.3);
  // 17 Claude for Excel — gridlines zip in, the selection walks to the total
  s = at('sheet'); for (let k = 0; k < 11; k++) tick(s.t(0.12 + k * 0.04), 0.3 + k * 0.03, 2600 + k * 90, -0.6 + k * 0.1); for (let k = 1; k < 6; k++) { tick(s.t(0.2 + k * STEP), 0.9, 1900); s.pl(0.2 + k * STEP, k, 0.7, -0.4 + k * 0.15, { len: 0.7 }); } bell(s.t(5 * STEP + 0.2), tone(s.h, 6, 76), 0.6); pop(s.t(6 * STEP), 66, 0.9, 0.4); s.pl(6 * STEP, 2, 0.8, 0.4);
  // 18 Claude for PowerPoint — three slides
  s = at('deck'); whoosh(s.t(0.02), 0.32, 1000, 2800, 0.6, -0.4, 0.2); [0.2, 3 * STEP, 5 * STEP].forEach((x, k) => { whoosh(s.t(x - 0.03), 0.16, 2600, 5200, 0.6, 0.4, -0.2, 2.5); s.pl(x, k * 2 + 1, 0.9, 0); tick(s.t(x), 0.8, 1700); }); whoosh(s.t(1.24), 0.38, 3000, 900, 0.8);
  // 19 @Claude — a ping, a reply, two ticks, and the build
  s = at('tag'); pop(s.t(0.01), 62, 0.7); pluck(s.t(0.2), 83, 0.8, -0.3, { len: 0.5 }); pluck(s.t(0.27), 88, 0.8, -0.3, { len: 0.5 }); for (let k = 0; k < 7; k++) tick(s.t(0.24 + k * 0.045), 0.4 + 0.2 * rand(), 2300, -0.2); pop(s.t(3 * STEP), 71, 1, 0.2); s.pl(3 * STEP, 2, 0.8); [4, 5].forEach((n, k) => { tick(s.t(n * STEP), 1.1, 2400); s.pl(n * STEP, k + 3, 0.8); }); tick(s.t(6 * STEP), 0.7, 1900);
  // 20 Claude Platform — braces slam open, three lines of JSON
  s = at('api'); thock(s.t(0), 1.3); whoosh(s.t(0), 0.3, 700, 3000, 0.8, 0, 0); [0, 1, 2].forEach((k) => { for (let j = 0; j < 4; j++) tick(s.t(0.3 + k * STEP + j * 0.05), 0.7, 1800 + 200 * j, -0.3 + k * 0.3); s.pl(0.3 + k * STEP, k + 1, 0.7, -0.3 + k * 0.3, { len: 0.6 }); }); whoosh(s.t(1.24), 0.34, 2800, 700, 0.9);
  // 21 connectors — eight tools, a round trip
  s = at('connect'); pop(s.t(0), 64, 0.9); for (let i = 0; i < 8; i++) s.pl(0.16 + i * STEP * 0.5, i, 0.85, Math.sin((i / 8) * TAU) * 0.8); for (let k = 0; k < 6; k++) pluck(s.t(BEAT + k * 0.07), tone(s.h, 7 - (k < 3 ? -k : k - 5), 88), 0.3, k % 2 ? 0.6 : -0.6, { bright: 0.5, len: 0.5 }); whoosh(s.t(1.28), 0.32, 2400, 500, 0.9);
  // 22 models — up the family, Haiku to Fable
  s = at('models'); pop(s.t(0), 66, 0.8); [1, 2, 3, 4].forEach((n, k) => { s.pl(n * STEP, k, 0.7 + k * 0.14, 0, { len: 0.8 + k * 0.15 }); tick(s.t(n * STEP), 0.8, 1800); }); bell(s.t(4 * STEP), tone(s.h, 3, 76), 1); whoosh(s.t(1.24), 0.36, 2800, 800, 0.8);
  // 23–24 the team — 1, 3, 9, a wall of them; ticks sweep across; they pop away
  s = at('team'); pop(s.t(0.02), 64, 0.9); [[2 * STEP, 2], [BEAT, 6]].forEach(([x, n]) => { for (let k = 0; k < n; k++) pop(s.t(x + k * 0.022), tone(s.h, k, 76), 0.7, (k / Math.max(1, n - 1)) * 1.4 - 0.7); });
  for (let k = 0; k < 14; k++) pop(s.t(6 * STEP + k * 0.03), tone(s.h + 1, k % 9, 76), 0.42, (k / 13) * 1.6 - 0.8);
  for (let k = 0; k < 13; k++) { const x = 1.9 + k * 0.07; bell(s.t(x), tone(s.h + 1 + (x > HALF - 0.01 ? 0 : 0), k % 7 + 2, 76), 0.32, (k / 12) * 1.6 - 0.8, 0.5); tick(s.t(x), 0.5, 2600, (k / 12) * 1.6 - 0.8); }
  for (let k = 0; k < 9; k++) pop(s.t(2.8 + k * 0.035), tone(s.h + 1, 9 - k, 76), 0.5, (k % 2 ? 1 : -1) * (1 - k / 9));
  // 25 hero turn
  s = at('hero'); whoosh(s.t(0.06), 1.4, 500, 1500, 1.2, -0.6, 0.6, 1); bell(s.t(0), tone(s.h, 0, 76), 0.9); bell(s.t(BEAT), tone(s.h, 2, 76), 0.7); thock(s.t(1.5), 0.6);
  // 26 icon → burst
  s = at('icon'); whoosh(s.t(0), 0.34, 1800, 900, 0.7); pop(s.t(0.3), 71, 0.9); for (let i = 0; i < 6; i++) s.pl(0.3 + i * 0.045, i + 2, 0.5, 0, { len: 0.5 });
  whoosh(s.t(BEAT - 0.02), 1.1, 9000, 2500, 2, -0.5, 0.5, 0.6); for (let i = 0; i < 12; i++) bell(s.t(BEAT + i * 0.012), tone(s.h, i, 76), 0.5, (i / 11) * 1.6 - 0.8, 0.9);
  // 27 spokes — thin out, pull in
  s = at('spokes'); pad(s.t(0), [tone(s.h, 0, 64), tone(s.h, 2, 64), tone(s.h, 4, 64)], 0.7, 1.3, 0.1, 0.7); for (let k = 0; k < 8; k++) pluck(s.t(k * STEP * 0.5), tone(s.h, 9 - k, 88), 0.3, k % 2 ? 0.6 : -0.6, { bright: 0.4 }); whoosh(s.t(0.82), 0.6, 4200, 600, 1, 0, 0); pop(s.t(1.42), 52, 0.5);
  // 28–31 two lines — quiet
  for (const [name, notes, mel] of [['line1', [52, 59, 62, 66], [71, 78]], ['line2', [50, 57, 61, 64], [69, 76]]]) {
    s = at(name); pad(s.t(0.1), notes, BAR - 0.9, 1.5, 0.7, 1.2); pluck(s.t(0.25), mel[0], 0.6, -0.2, { len: 1.6, bright: 0.6, send: 0.5 }); pluck(s.t(0.25 + BEAT), mel[1], 0.5, 0.2, { len: 1.6, bright: 0.6, send: 0.5 }); sub(s.t(0.1), notes[0] - 12, BAR * 0.7, 0.32);
  }
  // 32 logo — the rays open one last time, on D
  s = at('logo'); const D = [62, 66, 69, 73, 76, 78, 81, 85, 86, 88, 90, 93];
  D.forEach((m, i) => pluck(s.t(0.02 + i * 0.03), m, 0.5 + i * 0.02, (i / 11) * 1.2 - 0.6, { len: 1.5, send: 0.5 }));
  pad(s.t(0), [50, 57, 62, 66, 69, 76], 1.6, 1.5, 0.05, 2.2); sub(s.t(0), 38, 1.6, 0.6); bell(s.t(0.4), 86, 0.9, 0.2, 1.4); bell(s.t(0.52), 90, 0.7, -0.2, 1.4); kick(s.t(0), 0.45);
}

// ---- reverb + master ----------------------------------------------------------------------
function reverb(inp, spread) {
  const out = new Float32Array(N);
  const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((d) => ({ buf: new Float32Array(Math.round(((d + spread) * SR) / 44100)), i: 0, lp: 0 }));
  const aps = [556, 441, 341, 225].map((d) => ({ buf: new Float32Array(Math.round(((d + spread) * SR) / 44100)), i: 0 }));
  const fb = 0.8, damp = 0.32;
  for (let n = 0; n < N; n++) {
    const x = inp[n] * 0.12; let y = 0;
    for (const c of combs) { const o = c.buf[c.i]; c.lp = o * (1 - damp) + c.lp * damp; c.buf[c.i] = x + c.lp * fb; if (++c.i >= c.buf.length) c.i = 0; y += o; }
    for (const a of aps) { const b = a.buf[a.i], o = b - y; a.buf[a.i] = y + b * 0.5; if (++a.i >= a.buf.length) a.i = 0; y = o; }
    out[n] = y;
  }
  return out;
}

export function renderScore() {
  L = new Float32Array(N); R = new Float32Array(N); WL = new Float32Array(N); WR = new Float32Array(N); seed = 20261005;
  groove(); cues();
  const rl = reverb(WL, 0), rr = reverb(WR, 23);
  // gentle glue: scale so the loudest hit just leans into the soft clipper
  let raw = 0;
  for (let i = 0; i < N; i++) { L[i] += rl[i]; R[i] += rr[i]; raw = Math.max(raw, Math.abs(L[i]), Math.abs(R[i])); }
  // look-ahead limiter: pulls the kick and sub peaks down about 5 dB so the rest can come up
  const thr = raw * 0.52, att = Math.exp(-1 / (0.0008 * SR)), rel = Math.exp(-1 / (0.11 * SR)), LA = 96; let ev = 0;
  for (let i = 0; i < N; i++) {
    const j = Math.min(N - 1, i + LA), pk = Math.max(Math.abs(L[j]), Math.abs(R[j]));
    ev = pk > ev ? att * ev + (1 - att) * pk : rel * ev + (1 - rel) * pk;
    const gr = ev > thr ? thr / ev : 1; L[i] *= gr; R[i] *= gr;
  }
  const drive = 1.2 / thr; let peak = 0;
  for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * drive); R[i] = Math.tanh(R[i] * drive); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const g = 0.92 / peak, fadeN = Math.round(0.4 * SR);
  const pcm = Buffer.alloc(44 + N * 4);
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22);
  pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) {
    const f = i > N - fadeN ? (N - i) / fadeN : 1;
    pcm.writeInt16LE(Math.round(clamp(L[i] * g * f, -1, 1) * 32767), 44 + i * 4); pcm.writeInt16LE(Math.round(clamp(R[i] * g * f, -1, 1) * 32767), 46 + i * 4);
  }
  return { wav: pcm, info: `${(N / SR).toFixed(2)}s raw peak ${raw.toFixed(2)}` };
}
