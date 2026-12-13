// audio/sfxlib.js — private DSP helpers for the sound-design files (sfx.js, cues.js, test_sfx.mjs).
// Deliberately independent of audio/dsp.js. Pure Node, deterministic (seeded noise only).
import { writeFileSync } from 'node:fs';

export const SR = 48000;
export const TAU = Math.PI * 2;

export function createStereo(seconds, sr = SR) {
  const length = Math.round(seconds * sr);
  return { L: new Float32Array(length), R: new Float32Array(length), sr, length };
}

/** mulberry32: returns () => [0, 1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a over the string forms of the parts → uint32 seed. */
export function hashSeed(...parts) {
  let h = 2166136261 >>> 0;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    h = Math.imul(h ^ 0x9e3779b9, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Mono buffer of `dur` seconds from sample generator fn(t, i). */
export function gen(dur, fn) {
  const n = Math.max(1, Math.ceil(dur * SR));
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) y[i] = fn(i / SR, i);
  return y;
}

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (x) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
/** Click-safe attack/release over a fixed duration. */
export const adsr = (t, dur, atk = 0.002, rel = 0.015) =>
  Math.min(1, t / Math.max(atk, 1e-4)) * Math.min(1, Math.max(0, dur - t) / Math.max(rel, 1e-4));

// ---- RBJ biquad (lp / hp / bp with 0 dB peak) -------------------------------------------------
export class Biquad {
  constructor(type, f, Q = 0.707) {
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.set(type, f, Q);
  }
  set(type, f, Q = 0.707) {
    const w = (TAU * Math.min(f, SR * 0.45)) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * Q);
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; }
    const a0 = 1 + al;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = (-2 * c) / a0; this.a2 = (1 - al) / a0;
    return this;
  }
  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

export function filt(x, type, f, Q = 0.707) {
  const b = new Biquad(type, f, Q), y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = b.process(x[i]);
  return y;
}

/** Filter with a centre/cutoff that follows fFn(t) (coefficients refreshed every `block` samples). */
export function filtSweep(x, type, fFn, Q = 0.707, block = 32) {
  const b = new Biquad(type, fFn(0), Q), y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    if (i % block === 0) b.set(type, fFn(i / SR), Q);
    y[i] = b.process(x[i]);
  }
  return y;
}

/** Equal-power pan (θ = (pan+1)·π/4) and additive placement of a mono buffer at startSec. */
export function addMono(out, startSec, y, gain = 1, pan = 0) {
  const i0 = Math.round(startSec * out.sr);
  const p = Math.max(-1, Math.min(1, pan));
  const th = ((p + 1) * Math.PI) / 4, gl = gain * Math.cos(th), gr = gain * Math.sin(th);
  const lim = out.length;
  for (let i = 0; i < y.length; i++) {
    const j = i0 + i;
    if (j < 0) continue;
    if (j >= lim) break;
    const v = y[i];
    out.L[j] += v * gl;
    out.R[j] += v * gr;
  }
}

/** 24-bit (or 16-bit) PCM stereo WAV. */
export function writeWav(path, out, bits = 24) {
  const ch = 2, bytes = bits / 8, n = out.length, dataSize = n * ch * bytes;
  const b = Buffer.alloc(44 + dataSize);
  b.write('RIFF', 0); b.writeUInt32LE(36 + dataSize, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22);
  b.writeUInt32LE(out.sr, 24); b.writeUInt32LE(out.sr * ch * bytes, 28);
  b.writeUInt16LE(ch * bytes, 32); b.writeUInt16LE(bits, 34);
  b.write('data', 36); b.writeUInt32LE(dataSize, 40);
  const scale = (1 << (bits - 1)) - 1;
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (const v of [out.L[i], out.R[i]]) {
      const q = Math.round(Math.max(-1, Math.min(1, v)) * scale);
      if (bits === 24) { b.writeIntLE(q, o, 3); o += 3; }
      else { b.writeInt16LE(q, o); o += 2; }
    }
  }
  writeFileSync(path, b);
}
