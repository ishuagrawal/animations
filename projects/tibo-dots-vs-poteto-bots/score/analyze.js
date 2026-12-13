// Numerical checks for a score nobody can listen to: levels per section, BS.1770 loudness, peaks,
// NaNs / clicks, and an onset detector that reports where each CUE actually lands in the mix.
import { SR, todb } from './dsp.js';

export function stats(L, R, a = 0, b = L.length) {
  let s = 0, pk = 0;
  for (let i = a; i < b; i++) { s += L[i] * L[i] + R[i] * R[i]; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
  return { rms: todb(Math.sqrt(s / (2 * Math.max(1, b - a)))), peak: todb(pk) };
}

// ITU-R BS.1770-4 integrated loudness (48 kHz K-weighting, 400 ms blocks, 75 % overlap, gated)
export function lufs(L, R, a = 0, b = L.length) {
  const kw = (x) => {
    const y = new Float64Array(b - a);
    const s1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
    const s2 = [1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621];
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, w1 = 0, w2 = 0;
    for (let i = a; i < b; i++) {
      const v = x[i];
      const u = s1[0] * v + s1[1] * x1 + s1[2] * x2 - s1[3] * y1 - s1[4] * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = u;
      const o = s2[0] * u + s2[1] * z1 + s2[2] * z2 - s2[3] * w1 - s2[4] * w2;
      z2 = z1; z1 = u; w2 = w1; w1 = o;
      y[i - a] = o;
    }
    return y;
  };
  const kl = kw(L), kr = kw(R);
  const blk = Math.round(0.4 * SR), hop = Math.round(0.1 * SR);
  const z = [];
  for (let s = 0; s + blk <= kl.length; s += hop) { let e = 0; for (let i = s; i < s + blk; i++) e += kl[i] * kl[i] + kr[i] * kr[i]; z.push(e / blk); }
  const ld = (p) => -0.691 + 10 * Math.log10(p + 1e-20);
  const abs = z.filter((p) => ld(p) > -70);
  if (!abs.length) return -Infinity;
  const rel = ld(abs.reduce((x, y) => x + y, 0) / abs.length) - 10;
  const g = abs.filter((p) => ld(p) > rel);
  return ld(g.reduce((x, y) => x + y, 0) / g.length);
}

export function integrity(L, R) {
  let nan = 0, jump = 0, at = 0;
  for (let i = 0; i < L.length; i++) {
    if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) nan++;
    if (i) { const j = Math.max(Math.abs(L[i] - L[i - 1]), Math.abs(R[i] - R[i - 1])); if (j > jump) { jump = j; at = i / SR; } }
  }
  return { nan, jump, at };
}
// "clicks": sample jumps far above the local high-frequency level (±5 ms)
export function clicks(L, R, ratio = 8) {
  const n = L.length, d = new Float32Array(n);
  for (let i = 1; i < n; i++) d[i] = Math.max(Math.abs(L[i] - L[i - 1]), Math.abs(R[i] - R[i - 1]));
  const W = Math.round(0.005 * SR);
  const P = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) P[i + 1] = P[i] + d[i] * d[i];
  const out = [];
  for (let i = W; i < n - W; i++) {
    // local level of the first difference, excluding the sample under test
    const rms = Math.sqrt((P[i + W + 1] - P[i - W] - d[i] * d[i]) / (2 * W));
    if (d[i] > 0.02 && d[i] > ratio * rms) { out.push(i / SR); i += W; }
  }
  return out;
}

// onset detection function on a pre-emphasised mono mix: rise of 1 ms-hop / 4 ms-window energy over
// the mean of the previous 40 ms (dB)
export function onsetFn(L, R) {
  const hop = 48, win = 192, n = L.length;
  const frames = Math.floor((n - win) / hop);
  const e = new Float64Array(frames);
  let prev = 0;
  const pe = new Float32Array(n);
  for (let i = 0; i < n; i++) { const m = 0.5 * (L[i] + R[i]); pe[i] = m - 0.94 * prev; prev = m; }
  for (let k = 0; k < frames; k++) { let s = 0; for (let i = k * hop; i < k * hop + win; i++) s += pe[i] * pe[i]; e[k] = s / win; }
  const O = new Float64Array(frames);
  for (let k = 0; k < frames; k++) {
    let s = 0, c = 0;
    for (let j = k - 44; j < k - 4; j++) if (j >= 0) { s += e[j]; c++; }
    O[k] = 10 * Math.log10((e[k] + 1e-12) / (s / Math.max(1, c) + 1e-12));
  }
  return { O, hop, win };
}
export function detect(of, t, pre = 0.04, post = 0.06) {
  const { O, hop, win } = of;
  const a = Math.max(0, Math.floor(((t - pre) * SR) / hop)), b = Math.min(O.length - 1, Math.ceil(((t + post) * SR) / hop));
  let best = -1e9, bk = a;
  for (let k = a; k <= b; k++) if (O[k] > best) { best = O[k]; bk = k; }
  // onset time: the frame window's leading edge where energy starts rising (frame start + half window)
  return { t: (bk * hop + win * 0.5) / SR, rise: best };
}

// flatten CUE into [name, t] (arrays → name#k, {from,to,step} ranges → name#k)
export function flatCues(CUE) {
  const out = [];
  for (const [k, v] of Object.entries(CUE)) {
    if (typeof v === 'number') out.push([k, v]);
    else if (Array.isArray(v)) v.forEach((t, i) => out.push([`${k}#${i}`, t]));
    else if (v && typeof v === 'object' && 'from' in v) { let i = 0; for (let t = v.from; t <= v.to + 1e-6; t += v.step, i++) out.push([`${k}#${i}`, +t.toFixed(4)]); }
  }
  return out.sort((a, b) => a[1] - b[1]);
}

// true peak: 4× oversampling with a 48-tap Kaiser-windowed sinc (per BS.1770 annex 2, approximately)
export function truePeak(L, R) {
  const taps = 48, os = 4, half = taps / 2;
  const I0 = (x) => { let s = 1, t = 1; for (let k = 1; k < 30; k++) { t *= (x / (2 * k)) ** 2; s += t; } return s; };
  const beta = 8, h = [];
  for (let p = 1; p < os; p++) {
    const ph = [];
    for (let k = -half + 1; k <= half; k++) {
      const x = k - p / os, w = I0(beta * Math.sqrt(Math.max(0, 1 - (x / half) ** 2))) / I0(beta);
      ph.push((x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w);
    }
    h.push(ph);
  }
  let pk = 0, at = 0;
  for (const x of [L, R]) for (let i = half; i < x.length - half; i++) {
    const v0 = Math.abs(x[i]); if (v0 > pk) { pk = v0; at = i; }
    if (v0 < 0.5) continue; // only bother near loud samples
    for (const ph of h) { let s = 0; for (let k = 0; k < taps; k++) s += ph[k] * x[i - half + 1 + k]; if (Math.abs(s) > pk) { pk = Math.abs(s); at = i; } }
  }
  return { dbtp: 20 * Math.log10(pk), at: at / SR };
}

// offsets (hard cuts): plain 4 ms energy; fall = mean of the next 40 ms vs the previous 40 ms (dB).
// Returns the steepest fall within [t − pre, t + post] and the level of the following 200 ms.
export function offsetFn(L, R) {
  const hop = 48, win = 192, n = L.length, frames = Math.floor((n - win) / hop);
  const e = new Float64Array(frames);
  for (let k = 0; k < frames; k++) { let s = 0; for (let i = k * hop; i < k * hop + win; i++) { const m = 0.5 * (L[i] + R[i]); s += m * m; } e[k] = s / win; }
  return { e, hop, win };
}
export function detectCut(of, t, pre = 0.04, post = 0.06) {
  const { e, hop } = of;
  const a = Math.max(41, Math.floor(((t - pre) * SR) / hop)), b = Math.min(e.length - 42, Math.ceil(((t + post) * SR) / hop));
  let best = 1e9, bk = a;
  for (let k = a; k <= b; k++) {
    let before = 0, after = 0;
    for (let j = 1; j <= 40; j++) { before += e[k - j]; after += e[k + j]; }
    const f = 10 * Math.log10((after + 1e-14) / (before + 1e-14));
    if (f < best) { best = f; bk = k; }
  }
  return { t: (bk * hop) / SR + 0.002, fall: best };
}

// per-sample true-peak envelope: max(|x[i]|, the 3 interpolated points between i and i+1) over both
// channels, using the same 4× Kaiser-sinc kernel as truePeak(); only evaluated near loud samples
export function tpEnvelope(L, R, thr = 0.4) {
  const taps = 48, os = 4, half = taps / 2;
  const I0 = (x) => { let s = 1, t = 1; for (let k = 1; k < 30; k++) { t *= (x / (2 * k)) ** 2; s += t; } return s; };
  const beta = 8, h = [];
  for (let p = 1; p < os; p++) {
    const ph = new Float64Array(taps);
    for (let k = -half + 1, j = 0; k <= half; k++, j++) { const x = k - p / os, w = I0(beta * Math.sqrt(Math.max(0, 1 - (x / half) ** 2))) / I0(beta); ph[j] = (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w; }
    h.push(ph);
  }
  const n = L.length, env = new Float32Array(n);
  for (const x of [L, R]) for (let i = half; i < n - half; i++) {
    const a = Math.abs(x[i]);
    if (a > env[i]) env[i] = a;
    if (Math.max(a, Math.abs(x[i + 1])) < thr) continue;
    for (const ph of h) { let s = 0; for (let k = 0; k < taps; k++) s += ph[k] * x[i - half + 1 + k]; s = Math.abs(s); if (s > env[i]) env[i] = s; if (s > env[i + 1]) env[i + 1] = s; }
  }
  return env;
}
