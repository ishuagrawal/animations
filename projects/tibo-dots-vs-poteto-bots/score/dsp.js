// DSP primitives for THE LAST SPARK score: oscillators, a state-variable filter, envelopes, an FDN
// hall, a look-ahead limiter and WAV I/O. Everything is rendered offline, note by note, into
// stereo Float32 buses (adapted from ~/Desktop/spectrum/score/dsp.js).
export const SR = 48000;
export const TAU = Math.PI * 2;
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const db = (d) => Math.pow(10, d / 20);
export const todb = (g) => 20 * Math.log10(Math.max(1e-12, g));
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const alloc = (sec) => new Float32Array(Math.max(1, Math.ceil(sec * SR)));

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.gauss = () => { let u = 0; while (u === 0) u = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * f()); };
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

// sine table
const TBL = 8192;
const SIN = new Float32Array(TBL + 1);
for (let i = 0; i <= TBL; i++) SIN[i] = Math.sin((i / TBL) * TAU);
export const fsin = (ph) => { ph -= Math.floor(ph); const x = ph * TBL, i = x | 0, f = x - i; return SIN[i] + (SIN[i + 1] - SIN[i]) * f; };

// shared white noise
const NR = rng(90210);
const NOISE = new Float32Array(SR * 4);
for (let i = 0; i < NOISE.length; i++) NOISE[i] = NR() * 2 - 1;
export const noiseAt = (seed) => { let i = Math.floor((((seed % 1) + 1) % 1) * NOISE.length); return () => { i++; if (i >= NOISE.length) i = 0; return NOISE[i]; }; };

export class Bus {
  constructor(len) { this.L = new Float32Array(len); this.R = new Float32Array(len); }
}
// equal-power pan, p in [-1, 1]
export const panGains = (p) => { const a = (clamp(p, -1, 1) + 1) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; };

// PolyBLEP correction for a naive discontinuity
export function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

// topology-preserving state-variable filter (Simper)
export class SVF {
  constructor(fc = 1000, q = 0.707) { this.ic1 = 0; this.ic2 = 0; this.lp = 0; this.bp = 0; this.hp = 0; this.set(fc, q); }
  set(fc, q = this.q) {
    this.fc = fc; this.q = q;
    const g = Math.tan(Math.PI * clamp(fc, 5, SR * 0.45) / SR), k = 1 / q;
    this.k = k;
    this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(v0) {
    const v3 = v0 - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2; this.bp = v1; this.hp = v0 - this.k * v1 - v2;
    return v2;
  }
}
export class OnePole {
  constructor(fc) { this.z = 0; this.set(fc); }
  set(fc) { this.b = 1 - Math.exp(-TAU * fc / SR); }
  lp(x) { this.z += this.b * (x - this.z); return this.z; }
}

// filter a whole buffer in place (mode 'lp' | 'bp' | 'hp'), optional fc(t) sweep
export function filt(x, mode, fc, q = 0.707) {
  const f = new SVF(typeof fc === 'function' ? fc(0) : fc, q);
  for (let i = 0; i < x.length; i++) {
    if (typeof fc === 'function' && (i & 31) === 0) f.set(fc(i / SR), q);
    f.run(x[i]);
    x[i] = f[mode];
  }
  return x;
}

export function adsr(t, dur, a, d, s, r) {
  if (t < 0) return 0;
  const seg = (u) => (u < a ? Math.sin((u / a) * Math.PI / 2) : u < a + d ? 1 - (1 - s) * (1 - Math.exp(-((u - a) / d) * 3)) / (1 - Math.exp(-3)) : s);
  if (t <= dur) return seg(t);
  return seg(dur) * Math.exp(-(t - dur) / (r / 4.6));
}

// mix a mono signal into a bus with pan + gain
export function mixInto(bus, start, sig, pan = 0, gain = 1) {
  const [gl, gr] = panGains(pan);
  const s0 = Math.round(start * SR);
  for (let j = Math.max(0, -s0), i = s0 + j; j < sig.length && i < bus.L.length; i++, j++) {
    const v = sig[j] * gain;
    bus.L[i] += v * gl; bus.R[i] += v * gr;
  }
}
export function mixStereo(bus, start, L, R, gain = 1) {
  const s0 = Math.round(start * SR);
  for (let j = Math.max(0, -s0), i = s0 + j; j < L.length && i < bus.L.length; i++, j++) { bus.L[i] += L[j] * gain; bus.R[i] += R[j] * gain; }
}
// sum mono buffers (each [buf, gain, offsetSec])
export function sum(...xs) {
  let n = 0;
  for (const [x, , o = 0] of xs) n = Math.max(n, x.length + Math.round(o * SR));
  const out = new Float32Array(n);
  for (const [x, g, o = 0] of xs) { const s0 = Math.round(o * SR); for (let i = 0; i < x.length; i++) out[s0 + i] += x[i] * g; }
  return out;
}
export const scale = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
// fade the last `sec` of a buffer so nothing clicks off
export function tailFade(x, sec = 0.02) {
  const n = Math.min(x.length, Math.round(sec * SR));
  for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n;
  return x;
}

// ---- reverb: 8-line feedback delay network with input diffusion and damping ----
// flush: sorted sample indices at which the whole tank is emptied (a hard cut must not ring back in)
export function fdnReverb(inL, inR, { t60 = 2.0, pre = 0.02, damp = 0.3, size = 1, diffuse = 0.7, width = 1, lowcut = 140, flush = [] } = {}) {
  const n = inL.length;
  const outL = new Float32Array(n), outR = new Float32Array(n);
  const lens = [1777, 2129, 2459, 2777, 3109, 3461, 3803, 4157].map((l) => Math.round(l * size));
  const lines = lens.map((l) => new Float32Array(l));
  const idx = new Int32Array(8);
  const gains = lens.map((l) => Math.pow(10, (-3 * l) / (t60 * SR)));
  const lpz = new Float64Array(8);
  const preN = Math.max(1, Math.round(pre * SR));
  const preBuf = new Float32Array(preN + 1);
  let pi = 0;
  const ap = [142, 107, 379, 277, 613].map((l) => ({ buf: new Float32Array(Math.round(l * size)), i: 0 }));
  const hp = new SVF(lowcut, 0.7);
  const signsL = [1, -1, 1, -1, 1, -1, 1, -1], signsR = [1, 1, -1, -1, 1, 1, -1, -1];
  const x = new Float64Array(8);
  let fi = 0;
  for (let s = 0; s < n; s++) {
    if (fi < flush.length && s >= flush[fi]) {
      for (const l of lines) l.fill(0);
      for (const a of ap) a.buf.fill(0);
      preBuf.fill(0); lpz.fill(0);
      while (fi < flush.length && s >= flush[fi]) fi++;
    }
    preBuf[pi] = (inL[s] + inR[s]) * 0.5;
    pi = (pi + 1) % (preN + 1);
    let v = preBuf[pi];
    hp.run(v);
    v = hp.hp;
    for (const a of ap) {
      const d = a.buf[a.i];
      const w = v + d * diffuse;
      a.buf[a.i] = w;
      v = d - w * diffuse;
      if (++a.i >= a.buf.length) a.i = 0;
    }
    let sm = 0;
    for (let k = 0; k < 8; k++) { x[k] = lines[k][idx[k]]; sm += x[k]; }
    let oL = 0, oR = 0;
    for (let k = 0; k < 8; k++) { oL += x[k] * signsL[k]; oR += x[k] * signsR[k]; }
    outL[s] = oL * 0.35; outR[s] = oR * 0.35;
    const h = (2 / 8) * sm;
    for (let k = 0; k < 8; k++) {
      let y = (x[k] - h) * gains[k];
      lpz[k] += (1 - damp) * (y - lpz[k]);
      y = lpz[k];
      lines[k][idx[k]] = y + v * (k % 2 ? 0.5 : -0.5);
      if (++idx[k] >= lens[k]) idx[k] = 0;
    }
  }
  if (width !== 1) {
    for (let s = 0; s < n; s++) {
      const m = (outL[s] + outR[s]) / 2, d = ((outL[s] - outR[s]) / 2) * width;
      outL[s] = m + d; outR[s] = m - d;
    }
  }
  return [outL, outR];
}

// ---- glue compressor (stereo-linked RMS, feed-forward) ----
export function compress(L, R, { thresh = -16, ratio = 2.5, attack = 0.015, release = 0.22, makeup = 0 } = {}) {
  const aA = Math.exp(-1 / (attack * SR)), aR = Math.exp(-1 / (release * SR));
  const rmsA = Math.exp(-1 / (0.02 * SR));
  let env = 0, gdb = 0;
  for (let i = 0; i < L.length; i++) {
    const p = (L[i] * L[i] + R[i] * R[i]) / 2;
    env = rmsA * env + (1 - rmsA) * p;
    const over = 10 * Math.log10(env + 1e-12) - thresh;
    const target = over > 0 ? -over * (1 - 1 / ratio) : 0;
    gdb = target < gdb ? aA * gdb + (1 - aA) * target : aR * gdb + (1 - aR) * target;
    const g = db(gdb + makeup);
    L[i] *= g; R[i] *= g;
  }
}

// ---- look-ahead brickwall limiter (offline, guaranteed ceiling) ----
// gain = boxcar(minfilter(required gain)) over ±W, then a slow release that may only go lower.
// o.peak: an optional detector (e.g. a true-peak envelope) used instead of the sample peak
export function limit(L, R, ceilingDb = -1.2, { look = 0.002, release = 0.12, peak = null } = {}) {
  const n = L.length, ceil = db(ceilingDb), W = Math.max(1, Math.round(look * SR));
  const req = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = peak ? Math.max(peak[i], Math.abs(L[i]), Math.abs(R[i])) : Math.max(Math.abs(L[i]), Math.abs(R[i])); req[i] = p > ceil ? ceil / p : 1; }
  // sliding-window minimum (monotonic deque) over [i-W, i+W]
  const mn = new Float32Array(n);
  const dq = new Int32Array(n); let h = 0, t = 0;
  for (let i = 0, j = 0; i < n; i++) {
    for (; j < n && j <= i + W; j++) { while (t > h && req[dq[t - 1]] >= req[j]) t--; dq[t++] = j; }
    while (dq[h] < i - W) h++;
    mn[i] = req[dq[h]];
  }
  // boxcar average over [i-W, i+W]
  const g = new Float32Array(n);
  let acc = 0;
  for (let i = 0; i < Math.min(n, W); i++) acc += mn[i];
  for (let i = 0; i < n; i++) {
    if (i + W < n) acc += mn[i + W];
    if (i - W - 1 >= 0) acc -= mn[i - W - 1];
    const cnt = Math.min(n - 1, i + W) - Math.max(0, i - W) + 1;
    g[i] = acc / cnt;
  }
  const a = 1 - Math.exp(-1 / (release * SR));
  let r = 1, minG = 1;
  for (let i = 0; i < n; i++) {
    r = Math.min(g[i], r + (1 - r) * a);
    minG = Math.min(minG, r);
    L[i] *= r; R[i] *= r;
    g[i] = r;
  }
  limit.gain = g;
  return minG;
}

export function encodeWav(L, R) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  // TPDF dither
  const d = rng(777);
  for (let i = 0; i < n; i++) {
    const dl = d() - d(), dr = d() - d();
    const silent = L[i] === 0 && R[i] === 0; // designed silence stays digital zero (no dither)
    const l = silent ? 0 : Math.round(L[i] * 32767 + dl), r = silent ? 0 : Math.round(R[i] * 32767 + dr);
    buf.writeInt16LE(clamp(l, -32767, 32767), 44 + i * 4);
    buf.writeInt16LE(clamp(r, -32767, 32767), 46 + i * 4);
  }
  return buf;
}
