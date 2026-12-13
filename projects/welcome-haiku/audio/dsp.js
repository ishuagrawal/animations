// audio/dsp.js — DSP primitives, mixing, mastering, WAV I/O and analysis.
// Pure JS, deterministic (seeded noise only). Stereo buffers are { L, R, sr, length } of Float32Array.
import { writeFileSync } from 'node:fs';

export const SR = 48000;
const TAU = Math.PI * 2;

// ---------- pitch ----------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteToMidi(name) {
  if (typeof name === 'number') return name;
  const m = /^([A-Ga-g])(#{1,2}|b{1,2})?(-?\d+)$/.exec(String(name).trim());
  if (!m) throw new Error(`noteToMidi: bad note "${name}"`);
  let pc = PC[m[1].toUpperCase()];
  if (m[2]) for (const ch of m[2]) pc += ch === '#' ? 1 : -1;
  return (parseInt(m[3], 10) + 1) * 12 + pc;   // C4 = 60, F5 = 77
}
export const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const dbToLin = (db) => Math.pow(10, db / 20);
export const linToDb = (x) => 20 * Math.log10(Math.max(x, 1e-12));

// ---------- buffers and mixing ----------
export function createStereo(seconds, sr = SR) {
  const length = Math.round(seconds * sr);
  return { L: new Float32Array(length), R: new Float32Array(length), sr, length };
}

// Equal-power pan: theta = (pan+1)*pi/4 ; pan in [-1, 1].
export function addSignal(out, startSec, mono, gain = 1, pan = 0) {
  const th = (pan + 1) * Math.PI / 4;
  const gl = gain * Math.cos(th), gr = gain * Math.sin(th);
  let s = 0, o = Math.round(startSec * out.sr);
  if (o < 0) { s = -o; o = 0; }
  const len = Math.min(mono.length - s, out.length - o);
  for (let k = 0; k < len; k++) {
    const x = mono[s + k];
    out.L[o + k] += gl * x;
    out.R[o + k] += gr * x;
  }
}

export function addStereo(out, startSec, L, R, gain = 1) {
  let s = 0, o = Math.round(startSec * out.sr);
  if (o < 0) { s = -o; o = 0; }
  const len = Math.min(L.length - s, out.length - o);
  for (let k = 0; k < len; k++) {
    out.L[o + k] += gain * L[s + k];
    out.R[o + k] += gain * R[s + k];
  }
}

export function scaleStereo(st, g) {
  const L = new Float32Array(st.length), R = new Float32Array(st.length);
  for (let i = 0; i < st.length; i++) { L[i] = st.L[i] * g; R[i] = st.R[i] * g; }
  return { L, R, sr: st.sr, length: st.length };
}

// ---------- oscillators ----------
export function polyBlep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

// Phase-accumulator oscillator: type 'sine' | 'tri' | 'saw' | 'square' (saw/square are PolyBLEP).
export class Osc {
  constructor(freq, type = 'sine', sr = SR, phase = 0) {
    this.type = type; this.sr = sr; this.ph = phase; this.setFreq(freq);
  }
  setFreq(f) { this.f = f; this.dt = f / this.sr; }
  next() {
    const ph = this.ph, dt = this.dt;
    let y;
    switch (this.type) {
      case 'saw': y = 2 * ph - 1 - polyBlep(ph, dt); break;
      case 'square': y = (ph < 0.5 ? 1 : -1) + polyBlep(ph, dt) - polyBlep((ph + 0.5) % 1, dt); break;
      case 'tri': y = 4 * Math.abs(ph - 0.5) - 1; break;
      default: y = Math.sin(TAU * ph);
    }
    let np = ph + dt;
    if (np >= 1) np -= Math.floor(np);
    this.ph = np;
    return y;
  }
}

// Seeded white noise (xorshift32). Returns () => value in [-1, 1).
export function noise(seed = 1) {
  let x = (seed >>> 0) || 0x9e3779b9;
  return () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    return ((x >>> 0) / 4294967296) * 2 - 1;
  };
}

// ---------- envelopes ----------
// Exponential decay gain at time t for a given T60 (seconds).
export function expDecay(t, t60) { return Math.pow(10, -3 * t / t60); }

// ADSR over a note gate of gateSec, then release. attack/decay/release in seconds
// (attack >= 2 ms, release >= 15 ms enforced). decay is a T60 toward sustain; release is a T60.
export function adsr(gateSec, { attack = 0.005, decay = 0.1, sustain = 0.7, release = 0.1, sr = SR } = {}) {
  const a = Math.max(0.002, attack), r = Math.max(0.015, release);
  const n = Math.max(1, Math.round((gateSec + r) * sr));
  const gate = Math.round(gateSec * sr), aN = Math.max(1, Math.round(a * sr));
  const decF = Math.pow(10, -3 / (Math.max(decay, 1e-3) * sr));
  const env = new Float32Array(n);
  let D = 1, v = 0, vGate = 0;
  for (let i = 0; i < n; i++) {
    if (i < gate) {
      if (i < aN) v = (i + 1) / aN;
      else { D *= decF; v = sustain + (1 - sustain) * D; }
      vGate = v;
    } else {
      v = vGate * Math.pow(10, -3 * (i - gate) / (r * sr));
    }
    env[i] = v;
  }
  return env;
}

// Click-proofing: linear fade-in of inMs and fade-out of outMs applied in place.
export function shapeEdges(buf, sr = SR, inMs = 2, outMs = 15) {
  const a = Math.min(buf.length, Math.round(inMs * sr / 1000));
  for (let i = 0; i < a; i++) buf[i] *= i / a;
  const b = Math.min(buf.length, Math.round(outMs * sr / 1000));
  for (let i = 0; i < b; i++) buf[buf.length - 1 - i] *= i / b;
  return buf;
}

// ---------- filters ----------
// RBJ biquad. types: 'lp' 'hp' 'bp' (0 dB peak) 'peak' 'ls' 'hs'. set() recomputes in place (state kept).
export class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  set(type, f0, q = 0.707, gainDb = 0, sr = SR) {
    const w = TAU * Math.min(f0, sr * 0.49) / sr, c = Math.cos(w), s = Math.sin(w);
    const al = s / (2 * q), A = Math.pow(10, gainDb / 40), sA = 2 * Math.sqrt(A) * al;
    let b0, b1, b2, a0, a1, a2;
    switch (type) {
      case 'hp': b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; break;
      case 'bp': b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; break;
      case 'peak': b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; break;
      case 'ls': b0 = A * ((A + 1) - (A - 1) * c + sA); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - sA);
        a0 = (A + 1) + (A - 1) * c + sA; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - sA; break;
      case 'hs': b0 = A * ((A + 1) + (A - 1) * c + sA); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - sA);
        a0 = (A + 1) - (A - 1) * c + sA; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - sA; break;
      default: b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; // lp
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}
export function makeBiquad(type, f0, q = 0.707, gainDb = 0, sr = SR) { return new Biquad().set(type, f0, q, gainDb, sr); }

// One-pole filters. lp(x) returns the lowpassed sample; hp(x) = x - lp(x).
export class OnePole {
  constructor(hz, sr = SR) { this.a = 1 - Math.exp(-TAU * hz / sr); this.y = 0; }
  lp(x) { this.y += this.a * (x - this.y); return this.y; }
  hp(x) { return x - this.lp(x); }
}

// ---------- Karplus-Strong ----------
// Returns a Float32Array of length dur*sr.
// opts: decay (T60 of the fundamental, s), brightness 0..1 (sets excitation lowpass 1.2–6 kHz and loop damping),
//       pickPos (fraction of period for the pick comb), seed, exciteHz, damp (loop lowpass coefficient).
export function karplusStrong(freq, dur, opts = {}) {
  const { decay = 1.2, brightness = 0.5, pickPos = 0.15, seed = 1, sr = SR } = opts;
  const exciteHz = opts.exciteHz ?? (1200 + 4800 * brightness);
  const s = opts.damp ?? (0.5 + 0.5 * brightness);
  const period = sr / freq, N = Math.floor(period), frac = period - N;
  const a = 1 - frac;                       // loop delay = N + frac, linear-interpolated
  const total = Math.max(N + 2, Math.round(dur * sr));

  // excitation: one period of lowpassed noise, comb-filtered for pick position, 2 ms fade-in
  const nz = noise(seed), exLp = makeBiquad('lp', exciteHz, 0.707, 0, sr);
  const ex = new Float32Array(N);
  for (let i = 0; i < N; i++) ex[i] = exLp.process(nz());
  const P = Math.round(pickPos * period);
  if (P > 0) for (let i = N - 1; i >= P; i--) ex[i] -= ex[i - P];
  let ss = 1e-12;
  for (let i = 0; i < N; i++) ss += ex[i] * ex[i];
  const gEx = 0.3 / Math.sqrt(ss / Math.max(1, N));   // unit-ish RMS so sustain level is independent of the noise peak
  const ramp = Math.min(N, Math.round(0.002 * sr));
  for (let i = 0; i < N; i++) ex[i] = ex[i] * gEx * (i < ramp ? i / ramp : 1);

  // loop gain: fundamental decays by T60 = decay, compensating the loop filters' loss at freq
  const w = TAU * freq / sr;
  const hAvg = Math.hypot(a + (1 - a) * Math.cos(w), (1 - a) * Math.sin(w));
  const hLp = s / Math.hypot(1 - (1 - s) * Math.cos(w), (1 - s) * Math.sin(w));
  const g = Math.min(Math.pow(10, -3 / (freq * decay)) / (hAvg * hLp), 0.99995);

  const y = new Float32Array(total);
  for (let i = 0; i < Math.min(N, total); i++) y[i] = ex[i];
  let lpS = 0;
  for (let n = N; n < total; n++) {
    const i1 = n - N - 1;
    const v = a * y[n - N] + (1 - a) * (i1 >= 0 ? y[i1] : 0);
    lpS = s * v + (1 - s) * lpS;
    y[n] = g * lpS;
  }
  return y;
}

// ---------- effects (return new stereo buffers) ----------
const COMB_T = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const AP_T = [556, 441, 341, 225];

// Freeverb (Jezar) scaled to sr. room 0..1 maps to comb feedback 0.6..0.9 (room 0.82 ~ 0.85).
// damp 0..1 is the comb-feedback one-pole coefficient (0.2–0.4 typical). Output = wet*reverb + dry*input.
export function freeverb(st, opts = {}) {
  const { room = 0.5, damp = 0.3, wet = 1, dry = 0, width = 1 } = opts;
  const sr = st.sr || SR, sc = sr / 44100;
  const fb = 0.6 + 0.3 * room;
  const bank = (spread) => ({
    c: COMB_T.map((t) => ({ buf: new Float32Array(Math.round(t * sc) + Math.round(spread * sc)), i: 0, fs: 0 })),
    a: AP_T.map((t) => ({ buf: new Float32Array(Math.round(t * sc) + Math.round(spread * sc)), i: 0 })),
  });
  const B0 = bank(0), B1 = bank(23);
  const n = st.length, oL = new Float32Array(n), oR = new Float32Array(n);
  const w1 = wet * 3 * (width / 2 + 0.5), w2 = wet * 3 * (1 - width) / 2;
  const comb = (c, x) => {
    const y = c.buf[c.i];
    c.fs = y * (1 - damp) + c.fs * damp;
    c.buf[c.i] = x + c.fs * fb;
    if (++c.i >= c.buf.length) c.i = 0;
    return y;
  };
  const ap = (p, x) => {
    const b = p.buf[p.i];
    p.buf[p.i] = x + b * 0.5;
    if (++p.i >= p.buf.length) p.i = 0;
    return b - x;
  };
  for (let i = 0; i < n; i++) {
    const inL = st.L[i], inR = st.R[i], x = (inL + inR) * 0.015;
    let l = 0, r = 0;
    for (let k = 0; k < 8; k++) { l += comb(B0.c[k], x); r += comb(B1.c[k], x); }
    for (let k = 0; k < 4; k++) { l = ap(B0.a[k], l); r = ap(B1.a[k], r); }
    oL[i] = l * w1 + r * w2 + inL * dry;
    oR[i] = r * w1 + l * w2 + inR * dry;
  }
  return { L: oL, R: oR, sr, length: n };
}

// Stereo chorus: two modulated delays per channel (L uses LFO phases 0/0.5, R uses 0.25/0.75).
export function chorus(st, opts = {}) {
  const { rate = 0.5, depthMs = 4, baseMs = 18, mix = 0.5 } = opts;
  const sr = st.sr || SR, n = st.length;
  const maxD = Math.ceil((baseMs + depthMs + 2) * sr / 1000) + 4;
  const bufs = [new Float32Array(maxD), new Float32Array(maxD)];
  const src = [st.L, st.R], outs = [new Float32Array(n), new Float32Array(n)];
  const po = [[0, 0.5], [0.25, 0.75]];
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    for (let c = 0; c < 2; c++) {
      const buf = bufs[c];
      buf[i % maxD] = src[c][i];
      let wetS = 0;
      for (const off of po[c]) {
        const d = (baseMs + depthMs * Math.sin(TAU * (t * rate + off))) * sr / 1000;
        const pos = i - d, i0 = Math.floor(pos), fr = pos - i0;
        const x0 = i0 >= 0 ? buf[i0 % maxD] : 0;
        const x1 = i0 + 1 >= 0 ? buf[(i0 + 1) % maxD] : 0;
        wetS += x0 * (1 - fr) + x1 * fr;
      }
      outs[c][i] = src[c][i] * (1 - mix) + (wetS / 2) * mix;
    }
  }
  return { L: outs[0], R: outs[1], sr, length: n };
}

// Feedback delay with one-pole damping in the loop. Output = dry*input + wet*echoes.
export function delay(st, opts = {}) {
  const { time = 0.3, feedback = 0.4, mix = 0.3, damp = 0.3, dry = 1 } = opts;
  const sr = st.sr || SR, n = st.length, D = Math.max(1, Math.round(time * sr));
  const out = { L: new Float32Array(n), R: new Float32Array(n), sr, length: n };
  for (const ch of ['L', 'R']) {
    const buf = new Float32Array(D), x = st[ch], y = out[ch];
    let fs = 0, wi = 0;
    for (let i = 0; i < n; i++) {
      const e = buf[wi];
      fs = e * (1 - damp) + fs * damp;
      buf[wi] = x[i] + fs * feedback;
      if (++wi >= D) wi = 0;
      y[i] = x[i] * dry + e * mix;
    }
  }
  return out;
}

// Feed-forward compressor, linked detector, soft knee. threshold/knee/makeup in dB.
export function compressor(st, opts = {}) {
  const { threshold = -18, ratio = 2, attack = 15, release = 200, knee = 6, makeup = 0 } = opts;
  const sr = st.sr || SR, n = st.length;
  const aC = Math.exp(-1 / (attack * 1e-3 * sr)), rC = Math.exp(-1 / (release * 1e-3 * sr));
  const L = new Float32Array(n), R = new Float32Array(n);
  let gr = 0;
  for (let i = 0; i < n; i++) {
    const pk = Math.max(Math.abs(st.L[i]), Math.abs(st.R[i]));
    const lvl = linToDb(pk), over = lvl - threshold;
    let out;
    if (2 * over < -knee) out = lvl;
    else if (2 * over <= knee) out = lvl + (1 / ratio - 1) * Math.pow(over + knee / 2, 2) / (2 * knee);
    else out = threshold + over / ratio;
    const target = Math.min(0, out - lvl);
    const k = target < gr ? aC : rC;
    gr = k * gr + (1 - k) * target;
    const g = Math.pow(10, (gr + makeup) / 20);
    L[i] = st.L[i] * g; R[i] = st.R[i] * g;
  }
  return { L, R, sr, length: n };
}

// Soft clip: identity below threshold, smooth tanh knee above it, asymptote at +-1.
export function softClip(st, opts = {}) {
  const t = opts.threshold ?? 0.8, r = 1 - t;
  const f = (x) => {
    const a = Math.abs(x);
    if (a <= t) return x;
    const y = t + r * Math.tanh((a - t) / r);
    return x < 0 ? -y : y;
  };
  const L = new Float32Array(st.length), R = new Float32Array(st.length);
  for (let i = 0; i < st.length; i++) { L[i] = f(st.L[i]); R[i] = f(st.R[i]); }
  return { L, R, sr: st.sr, length: st.length };
}

function slidingMin(a, H) {
  const n = a.length, out = new Float32Array(n), dq = new Int32Array(n);
  let head = 0, tail = 0, next = 0;
  for (let i = 0; i < n; i++) {
    const hi = Math.min(n - 1, i + H);
    while (next <= hi) {
      while (tail > head && a[dq[tail - 1]] >= a[next]) tail--;
      dq[tail++] = next++;
    }
    while (dq[head] < i - H) head++;
    out[i] = a[dq[head]];
  }
  return out;
}

function boxAvg(a, H) {
  const n = a.length, P = new Float64Array(n + 1), out = new Float32Array(n);
  for (let i = 0; i < n; i++) P[i + 1] = P[i] + a[i];
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - H), hi = Math.min(n, i + H + 1);
    out[i] = (P[hi] - P[lo]) / (hi - lo);
  }
  return out;
}

// Lookahead peak limiter (offline, so the look-ahead is exact). Gain g[i] is the centred sliding minimum
// of the required gain over +-H samples (H = lookahead/2), box-averaged over +-H, which guarantees
// g[i] <= required[i] everywhere. A causal release recovery (releaseMs) is then applied, capped by the target.
// Returns a new stereo buffer with .maxGrDb (largest gain reduction in dB).
export function limiter(st, opts = {}) {
  const { ceilingDb = -1, lookaheadMs = 5, releaseMs = 60 } = opts;
  const sr = st.sr || SR, n = st.length, C = dbToLin(ceilingDb);
  const H = Math.max(1, Math.round(lookaheadMs * sr / 2000));
  const req = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const pk = Math.max(Math.abs(st.L[i]), Math.abs(st.R[i]));
    req[i] = pk > C ? C / pk : 1;
  }
  const s = boxAvg(slidingMin(req, H), H);
  const relK = 1 - Math.exp(-1 / (releaseMs * 1e-3 * sr));
  const L = new Float32Array(n), R = new Float32Array(n);
  let r = 1, minR = 1;
  for (let i = 0; i < n; i++) {
    r = Math.min(s[i], r + (1 - r) * relK);
    if (r < minR) minR = r;
    L[i] = st.L[i] * r; R[i] = st.R[i] * r;
  }
  return { L, R, sr, length: n, maxGrDb: -linToDb(minR) };
}

// ---------- loudness (ITU-R BS.1770-4, 48 kHz) ----------
const K_PRE = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [1, -1.69065929318241, 0.73248077421585] };
const K_RLB = { b: [1, -2, 1], a: [1, -1.99004745483398, 0.99007225036621] };
function kFilter(x, c) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = c.b[0] * x[i] + c.b[1] * x1 + c.b[2] * x2 - c.a[1] * y1 - c.a[2] * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

// Integrated loudness in LUFS with absolute (-70) and relative (-10 LU) gating, 400 ms blocks, 75% overlap.
export function lufs(st) {
  const kL = kFilter(kFilter(st.L, K_PRE), K_RLB), kR = kFilter(kFilter(st.R, K_PRE), K_RLB);
  const blk = Math.round(0.4 * st.sr), hop = Math.round(0.1 * st.sr);
  const z = [];
  for (let s = 0; s + blk <= st.length; s += hop) {
    let acc = 0;
    for (let i = s; i < s + blk; i++) acc += kL[i] * kL[i] + kR[i] * kR[i];
    z.push(acc / blk);
  }
  const ld = (v) => -0.691 + 10 * Math.log10(Math.max(v, 1e-30));
  const abs = z.filter((v) => ld(v) > -70);
  if (!abs.length) return -Infinity;
  const rel = ld(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = z.filter((v) => ld(v) > rel);
  return ld(gated.reduce((a, b) => a + b, 0) / gated.length);
}

export function peakDb(st) {
  let m = 0;
  for (let i = 0; i < st.length; i++) m = Math.max(m, Math.abs(st.L[i]), Math.abs(st.R[i]));
  return linToDb(m);
}

// Approximate true peak: 4x oversampling with a 12-tap windowed sinc.
export function truePeakDb(st) {
  const T = 12, half = T / 2, phases = [];
  for (let p = 1; p < 4; p++) {
    const f = p / 4, c = [];
    for (let k = -half + 1; k <= half; k++) {
      const x = k - f, sinc = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      c.push({ k, w: sinc * (0.5 + 0.5 * Math.cos(Math.PI * x / (half + 0.5))) });
    }
    const ws = c.reduce((a, t) => a + t.w, 0);   // unity DC gain per phase
    for (const t of c) t.w /= ws;
    phases.push(c);
  }
  let mx = 0;
  for (const ch of [st.L, st.R]) {
    for (let i = 0; i < ch.length; i++) {
      mx = Math.max(mx, Math.abs(ch[i]));
      for (const c of phases) {
        let v = 0;
        for (const { k, w } of c) { const j = i + k; if (j >= 0 && j < ch.length) v += ch[j] * w; }
        mx = Math.max(mx, Math.abs(v));
      }
    }
  }
  return linToDb(mx);
}

export function rmsDb(st) {
  let acc = 0;
  for (let i = 0; i < st.length; i++) acc += st.L[i] * st.L[i] + st.R[i] * st.R[i];
  return linToDb(Math.sqrt(acc / (2 * Math.max(1, st.length))));
}

// Click detector: a sample-to-sample jump that is >= ratio x the local RMS of jumps (+-10 ms) and above minAbs.
// Returns the count, or the event times in seconds when detail = true.
export function countClicks(st, { ratio = 12, minAbs = 0.02, detail = false } = {}) {
  const sr = st.sr || SR, W = Math.round(0.01 * sr), times = [];
  for (const ch of [st.L, st.R]) {
    const n = ch.length, d2 = new Float64Array(n + 1), d = new Float32Array(n);
    for (let i = 1; i < n; i++) { d[i] = Math.abs(ch[i] - ch[i - 1]); d2[i + 1] = d2[i] + d[i] * d[i]; }
    d2[0] = 0;
    let last = -1e9;
    for (let i = 1; i < n; i++) {
      if (d[i] <= minAbs) continue;
      const lo = Math.max(1, i - W), hi = Math.min(n - 1, i + W);
      const rms = Math.sqrt((d2[hi + 1] - d2[lo]) / (hi - lo + 1));
      if (d[i] > ratio * rms && i - last > sr / 1000) { times.push(i / sr); last = i; }
    }
  }
  return detail ? times : times.length;
}

// ---------- WAV I/O ----------
// Writes a stereo PCM WAV (bits = 16 or 24). Samples are clipped to [-1, 1].
export function writeWav(path, st, bits = 24) {
  const bytes = bits / 8, n = st.length, dataLen = n * 2 * bytes;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataLen, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(st.sr, 24); buf.writeUInt32LE(st.sr * 2 * bytes, 28);
  buf.writeUInt16LE(2 * bytes, 32); buf.writeUInt16LE(bits, 34);
  buf.write('data', 36); buf.writeUInt32LE(dataLen, 40);
  let o = 44;
  const maxI = bits === 24 ? 8388607 : 32767;
  for (let i = 0; i < n; i++) {
    for (const ch of [st.L, st.R]) {
      const v = Math.max(-1, Math.min(1, ch[i]));
      const q = Math.round(v * maxI);
      if (bits === 24) { buf[o] = q & 0xff; buf[o + 1] = (q >> 8) & 0xff; buf[o + 2] = (q >> 16) & 0xff; o += 3; }
      else { buf.writeInt16LE(q, o); o += 2; }
    }
  }
  writeFileSync(path, buf);
  return path;
}
