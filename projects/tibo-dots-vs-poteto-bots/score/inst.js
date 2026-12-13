// The Ōkami-style orchestra, synthesised (recipes from notes/research.md). Each function renders
// one note / hit / phrase to a mono Float32Array starting at t = 0.
//   ks         — Karplus–Strong with a fractional (Lagrange-3) delay so the pitch can bend
//   koto       — bright tsume pluck, pitch-dependent T60, paulownia body, oshide press-bends
//   shamisen   — bachi strike + skin slap, dispersion all-pass and a sawari buzz clip in the loop
//   harp       — soft KS pluck (celestial glissandi)
//   windPhrase — shakuhachi / shinobue: one continuous blown tone per phrase: scoops, grace
//                notes, delayed yuri vibrato, breath band + muraiki bursts
//   drums      — modal membranes (1, 1.2, 1.59, 2.13, 2.29, 2.65, 2.92) with strike pitch drop:
//                nagado, shime, ōdaiko, kotsuzumi pon; hyōshigi + tsuke clackers; kane bells
//   shō        — 12-harmonic reed clusters (1/n^.7, low-passed at 4.5 k) with breathing swells
//   strings / brass — Western layer (detuned BLEP saws; additive brass whose rolloff opens with dynamics)
//   chip       — NES-style band-limited pulse (12.5 / 25 %), 32-step triangle, LFSR noise
import { SR, TAU, mtof, rng, blep, SVF, OnePole, adsr, alloc, fsin, noiseAt, clamp, tailFade } from './dsp.js';

// ---------------------------------------------------------------- Karplus–Strong core
export function ks(midi, o = {}) {
  const f0 = mtof(midi);
  const t60 = o.t60 ?? 2;
  const len = o.len ?? Math.min(t60 * 1.15 + 0.06, 6);
  const out = alloc(len);
  const bend = o.bend ?? null; // t → cents
  const minF = f0 * Math.pow(2, Math.min(0, o.minBend ?? 0) / 1200);
  let size = 1; while (size < SR / minF + 32) size <<= 1;
  const buf = new Float32Array(size), mask = size - 1;
  const N = Math.max(4, Math.round(SR / f0));
  const rr = rng(o.seed ?? (midi * 7919 + 13));
  const bright = o.bright ?? 0.6;
  // excitation: low-passed noise, pluck-position comb, DC removed, peak-normalised
  const exc = new Float32Array(N);
  const elp = new OnePole(600 + 11000 * bright * bright);
  for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) exc[i] = elp.lp(rr() * 2 - 1); // warm-up passes
  const pos = Math.max(1, Math.round(N * (o.pos ?? 0.14)));
  const tmp = Float32Array.from(exc);
  for (let i = 0; i < N; i++) exc[i] = tmp[i] - 0.9 * tmp[(i - pos + N) % N];
  let mean = 0; for (let i = 0; i < N; i++) mean += exc[i]; mean /= N;
  let pk = 1e-9; for (let i = 0; i < N; i++) { exc[i] -= mean; pk = Math.max(pk, Math.abs(exc[i])); }
  for (let i = 0; i < N; i++) exc[i] /= pk;
  const damp = o.damp ?? 0.35;
  const a = o.disp ?? 0; // dispersion all-pass coefficient (negative → stretched partials)
  const apD = (1 - a) / (1 + a) - 1; // extra low-freq delay of the all-pass beyond 1 sample... see below
  const gPass = Math.pow(10, -3 / (t60 * f0));
  const saw = o.sawari ?? 0, th = 0.32 * (1 - 0.6 * saw);
  let w = 0, y1 = 0, apx = 0, apy = 0, dc = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const f = bend ? f0 * Math.pow(2, bend(t) / 1200) : f0;
    // total loop delay = D (read) + damp (one-zero) + all-pass phase delay at f0
    const D = SR / f - damp - (a ? (1 + apD) : 0);
    const rp = w - D;
    const i0 = Math.floor(rp), d = rp - i0;
    const xm1 = buf[(i0 - 1) & mask], x0 = buf[i0 & mask], x1 = buf[(i0 + 1) & mask], x2 = buf[(i0 + 2) & mask];
    const y = -d * (d - 1) * (d - 2) / 6 * xm1 + (d + 1) * (d - 1) * (d - 2) / 2 * x0 - (d + 1) * d * (d - 2) / 2 * x1 + (d + 1) * d * (d - 1) / 6 * x2;
    let v = ((1 - damp) * y + damp * y1) * gPass;
    y1 = y;
    if (a) { const ap = a * v + apx - a * apy; apx = v; apy = ap; v = ap; }
    if (saw) { // sawari: the string grazes the bridge cavity above a threshold → buzz
      if (v > th) v = th + (v - th) * (1 - 0.85 * saw);
      dc += 0.001 * (v - dc); v -= dc * 0.5;
    }
    buf[w & mask] = v + (i < N ? exc[i] * (o.exc ?? 1) : 0);
    out[i] = y;
    w++;
  }
  // body resonances
  if (o.body) {
    const bs = o.body.map(([bf, q, g]) => [new SVF(bf, q), g]);
    for (let i = 0; i < out.length; i++) { const x = out[i]; let s = x * (o.direct ?? 0.7); for (const [b, g] of bs) { b.run(x); s += b.bp * g; } out[i] = s; }
  }
  return tailFade(out, 0.03);
}
// piecewise bend: [[t, cents], ...] linear
export const bendPts = (pts) => (t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, ca] = pts[i - 1], [b, cb] = pts[i]; const u = (t - a) / (b - a); return ca + (cb - ca) * (u * u * (3 - 2 * u)); } return pts[pts.length - 1][1]; };

// ---------------------------------------------------------------- koto
// o.oshide: cents to press up (e.g. 200) at o.oshideAt seconds over ~120 ms; o.bend overrides
export function koto(midi, o = {}) {
  const f = mtof(midi);
  const t60 = o.t60 ?? clamp(3.2 * Math.pow(260 / f, 0.55), 0.9, 4);
  let bend = o.bend;
  if (!bend && o.oshide) { const t0 = o.oshideAt ?? 0.18; bend = bendPts([[t0, 0], [t0 + (o.oshideDur ?? 0.12), o.oshide]]); }
  if (!bend && o.scoop) bend = bendPts([[0, o.scoop], [0.06, 0]]);
  const s = ks(midi, { t60, bright: o.bright ?? 0.72, pos: o.pos ?? 0.11, damp: 0.28, bend, minBend: Math.min(0, o.scoop ?? 0), seed: o.seed, len: o.len ?? Math.min(t60 * 1.1 + 0.1, 4.5), body: [[180, 1.4, 0.35], [420, 1.6, 0.4], [1150, 2, 0.25]], direct: 0.75 });
  // tsume (ivory nail) click
  const nz = noiseAt((midi * 0.137 + (o.seed ?? 0) * 0.01) % 1);
  const bp = new SVF(2800, 1.6);
  for (let i = 0; i < Math.min(s.length, 0.012 * SR); i++) { bp.run(nz()); s[i] += bp.bp * 0.5 * Math.exp(-i / (0.0018 * SR)); }
  return s;
}

// ---------------------------------------------------------------- shamisen
export function shamisen(midi, o = {}) {
  const t60 = o.t60 ?? 1.1;
  const s = ks(midi, { t60, bright: o.bright ?? 0.95, pos: o.pos ?? 0.07, damp: 0.18, disp: -0.35, sawari: o.sawari ?? 0.55, bend: o.bend, minBend: o.minBend ?? -300, seed: o.seed, len: o.len ?? t60 * 0.9 + 0.05, body: [[240, 2.5, 0.5], [1250, 2.2, 0.35], [3100, 2, 0.2]], direct: 0.65, exc: 1.1 });
  // bachi: plectrum noise 2–4 ms band 1.5–5 k + the cat-skin slap
  const v = o.vel ?? 1;
  const nz = noiseAt((midi * 0.071 + (o.seed ?? 0) * 0.013) % 1);
  const bp = new SVF(3000, 0.9), lp = new SVF(900, 0.8);
  let ph = 0;
  for (let i = 0; i < Math.min(s.length, 0.06 * SR); i++) {
    const t = i / SR;
    const n = nz(); bp.run(n); lp.run(n);
    ph += (230 * (1 + 0.4 * Math.exp(-t / 0.006))) / SR;
    s[i] += bp.bp * 0.9 * Math.exp(-t / 0.003) * v + (0.35 * fsin(ph) + 0.4 * lp.lp) * Math.exp(-t / 0.012) * (o.slap ?? 1) * v;
  }
  if (o.mute) { const m = Math.round(o.mute * SR); for (let i = m; i < s.length; i++) s[i] *= Math.exp(-(i - m) / (0.02 * SR)); }
  return s;
}

// ---------------------------------------------------------------- harp
export function harp(midi, o = {}) {
  return ks(midi, { t60: o.t60 ?? clamp(3.5 * Math.pow(330 / mtof(midi), 0.4), 1.2, 4.5), bright: o.bright ?? 0.45, pos: 0.2, damp: 0.42, seed: o.seed, len: o.len ?? 3.2, body: [[220, 1.2, 0.3], [600, 1.5, 0.25]], direct: 0.8 });
}

// ---------------------------------------------------------------- shakuhachi / shinobue
// notes: [[t, dur, midi, {vel, grace, scoop, accent}], ...] (t relative to phrase start)
export function windPhrase(notes, o = {}) {
  const fue = o.type === 'fue';
  const rel = o.r ?? (fue ? 0.12 : 0.22);
  const last = notes[notes.length - 1];
  const out = alloc(last[0] + last[1] + rel + 0.2);
  const rr = rng(o.seed ?? Math.round(notes[0][2] * 31 + notes.length * 7));
  const nz = noiseAt(rr());
  const H = fue ? [1, 0.42, 0.24, 0.1, 0.05, 0.02] : [1, 0.2, 0.11, 0.035, 0.012];
  const air = new SVF(fue ? 4200 : 2200, 0.8), core = new SVF(440, 9), hiss = new SVF(fue ? 7500 : 5000, 0.7);
  const atk = fue ? 0.03 : 0.07, aR = 1 - Math.exp(-1 / (rel * 0.35 * SR));
  const vibRate = o.vibRate ?? (fue ? 6.2 : 4.9), vibDepth = o.vib ?? (fue ? 14 : 22);
  let k = -1, ph = 0, curM = notes[0][2], amp = 0, noteStart = 0, burst = 0, drift = 0;
  const expr = o.expr ?? (() => 1);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    // which note are we in?
    while (k + 1 < notes.length && t >= notes[k + 1][0]) { k++; noteStart = notes[k][0]; const no = notes[k][3] || {}; if (no.accent || (k === 0) || notes[k][0] - (notes[k - 1][0] + notes[k - 1][1]) > 0.03) burst = no.accent ?? (fue ? 0.6 : 0.9); else burst = Math.max(burst, 0.25); }
    const n = k >= 0 ? notes[k] : null;
    const inNote = n && t < n[0] + n[1];
    const no = (n && n[3]) || {};
    const u = t - noteStart;
    // pitch: grace note from above / scoop from below, then exponential glide to target
    let target = n ? n[2] : curM;
    if (n && no.grace && u < 0.045) target = n[2] + no.grace;
    const glideTau = fue ? 0.012 : 0.03;
    curM += (target - curM) * (1 - Math.exp(-1 / (glideTau * SR)));
    let cents = 0;
    if (n && (no.scoop ?? (fue ? 0 : -45)) && u < 0.2) cents += (no.scoop ?? -45) * Math.exp(-u / 0.05);
    const vd = n ? clamp((u - (fue ? 0.18 : 0.3)) / 0.4, 0, 1) * (n[1] > 0.4 ? 1 : 0.3) : 0;
    cents += vibDepth * vd * Math.sin(TAU * vibRate * t + 0.7);
    if ((i & 255) === 0) drift += (rr.gauss() * 0.6 - drift * 0.05);
    cents += drift;
    const f = mtof(curM) * Math.pow(2, cents / 1200);
    if ((i & 63) === 0) core.set(f, 9);
    // amplitude: attack toward vel inside notes (with a nayashi swell), release in rests
    const vel = n ? (no.vel ?? 1) : 0;
    const tgt = inNote ? vel * (0.82 + 0.18 * clamp(u / Math.max(0.2, n[1]), 0, 1)) * (fue ? 1 : 1 + 0.12 * vd * Math.sin(TAU * vibRate * t)) : 0;
    const coef = inNote ? 1 - Math.exp(-1 / (atk * 0.5 * SR)) : aR;
    amp += (tgt - amp) * coef;
    burst *= Math.exp(-1 / ((fue ? 0.04 : 0.07) * SR));
    ph += f / SR;
    if (ph > 1e6) ph -= 1e6;
    const bright = 0.6 + 0.6 * amp;
    let s = 0;
    for (let h = 0; h < H.length; h++) { if ((h + 1) * f > 15000) break; s += H[h] * (h ? bright : 1) * fsin(ph * (h + 1)); }
    const x = nz();
    air.run(x); core.run(x); hiss.run(x);
    const breath = (fue ? 0.1 : 0.14) * air.bp + (fue ? 0.25 : 0.55) * core.bp + 0.03 * hiss.hp;
    out[i] = (s * 0.32 + breath * (0.6 + 2.2 * burst)) * amp * expr(t) * (o.gain ?? 1);
  }
  return tailFade(out, 0.05);
}

// ---------------------------------------------------------------- membranes
const DRUM_MODES = [[1, 1, 1], [1.2, 0.25, 0.5], [1.59, 0.45, 0.55], [2.13, 0.3, 0.4], [2.29, 0.22, 0.35], [2.65, 0.15, 0.3], [2.92, 0.12, 0.25]];
export function membrane(o = {}) {
  const f0 = o.f0 ?? 90, t60 = o.t60 ?? 1.1, v = o.vel ?? 1;
  const len = o.len ?? t60 * 1.05 + 0.05;
  const out = alloc(len);
  const nz = noiseAt(o.seed ?? (f0 * 0.0013 + v * 0.07));
  const stick = new SVF(o.stickF ?? 1800, 0.7);
  const ph = new Float64Array(DRUM_MODES.length);
  const drop = o.drop ?? 0.05, dropT = o.dropT ?? 0.06;
  const modes = o.modes ?? DRUM_MODES;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const fm = f0 * (1 + drop * Math.exp(-t / (dropT / 2.3)) + (o.bend ? o.bend(t) : 0));
    let s = 0;
    for (let k = 0; k < modes.length; k++) {
      const [r, a, dk] = modes[k];
      if (fm * r > 16000) continue;
      ph[k] += (fm * r) / SR;
      s += a * fsin(ph[k]) * Math.exp((-6.9 * t) / (t60 * dk));
    }
    stick.run(nz());
    s += (o.noise ?? 0.6) * stick.lp * Math.exp(-t / (o.noiseT ?? 0.01));
    out[i] = Math.tanh(s * (o.drive ?? 1.3) * v) * 0.6 * Math.min(1, t / 0.0006);
  }
  return tailFade(out, 0.04);
}
export const nagado = (o = {}) => membrane({ f0: 92, t60: 1.1, drop: 0.05, noise: 0.5, stickF: 1500, ...o });
export const odaiko = (o = {}) => membrane({ f0: 52, t60: 2.6, drop: 0.06, dropT: 0.08, noise: 0.7, stickF: 900, noiseT: 0.02, drive: 1.6, ...o });
export const shime = (o = {}) => membrane({ f0: 330, t60: 0.16, drop: 0.035, noise: 0.9, stickF: 5200, noiseT: 0.004, drive: 1.1, len: 0.22, ...o });
// kotsuzumi "pon": the player squeezes the cords — a ringing tone that sags a little
export const pon = (o = {}) => membrane({ f0: o.f0 ?? 360, t60: 0.55, drop: -0.04, dropT: 0.12, noise: 0.25, stickF: 2500, modes: [[1, 1, 1], [1.5, 0.3, 0.5], [2.0, 0.1, 0.4], [2.44, 0.08, 0.3]], drive: 1, bend: (t) => -0.07 * (1 - Math.exp(-t / 0.08)), ...o });
// kotsuzumi "ta" / nagado rim "ka": dry wood
export function ka(o = {}) {
  const out = alloc(0.08);
  const nz = noiseAt(o.seed ?? 0.311);
  const b1 = new SVF(o.f ?? 1700, 6), b2 = new SVF((o.f ?? 1700) * 2.1, 5);
  for (let i = 0; i < out.length; i++) { const t = i / SR; const n = nz() * Math.exp(-t / 0.0015); b1.run(n); b2.run(n); out[i] = (b1.bp * 1.4 + b2.bp * 0.8 + n * 0.25) * (o.vel ?? 1) * Math.exp(-t / 0.02) * Math.min(1, t / 0.0008); }
  return tailFade(out, 0.01);
}

// ---------------------------------------------------------------- clackers
// hyōshigi: two hardwood bars, bp 2.1 k / 5.8 k / 11.3 k (Q 30–60) + a 700 Hz knock
export function hyoshigi(o = {}) {
  const v = o.vel ?? 1;
  const out = alloc(0.3);
  const modes = [[2100 * (o.tune ?? 1), 0.1, 1], [5800 * (o.tune ?? 1), 0.03, 0.55], [11300 * (o.tune ?? 1), 0.015, 0.3]];
  const nz = noiseAt(o.seed ?? 0.5);
  const kn = new SVF(700, 3);
  const flam = Math.round((o.flam ?? 0.0025) * SR);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = 0;
    for (const [f, d, a] of modes) s += a * Math.sin(TAU * f * t) * Math.exp(-t / d);
    if (i >= flam) { const t2 = (i - flam) / SR; for (const [f, d, a] of modes) s += 0.5 * a * Math.sin(TAU * f * 1.013 * t2) * Math.exp(-t2 / d); }
    kn.run(nz() * Math.exp(-t / 0.002));
    s += kn.bp * 2.2 * Math.exp(-t / 0.03);
    s += nz() * 0.5 * Math.exp(-t / 0.0008);
    out[i] = s * 0.45 * v;
  }
  return tailFade(out, 0.03);
}
// tsuke: kabuki clappers on a board — a big flat crack with board body
export function tsuke(o = {}) {
  const v = o.vel ?? 1;
  const out = alloc(0.6);
  const nz = noiseAt(o.seed ?? 0.77);
  const board = [new SVF(380, 4), new SVF(910, 5), new SVF(1750, 6), new SVF(3300, 5)];
  const crack = new SVF(2600, 0.8);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const ex = nz() * (Math.exp(-t / 0.0012) + 0.6 * (t > 0.004 ? Math.exp(-(t - 0.004) / 0.001) : 0));
    let s = 0;
    board.forEach((b, k) => { b.run(ex); s += b.bp * [2.4, 1.8, 1.2, 0.8][k]; });
    crack.run(nz());
    s += crack.bp * 1.2 * Math.exp(-t / 0.006) + Math.sin(TAU * 2350 * t) * 0.3 * Math.exp(-t / 0.05);
    out[i] = s * 0.55 * v;
  }
  return tailFade(out, 0.05);
}

// ---------------------------------------------------------------- bells
export function bell(f, o = {}) {
  const dec = o.decay ?? 0.35, ratio = o.ratio ?? 3.5;
  const out = alloc(dec * 5 + 0.02);
  let ph = 0, mph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += f / SR; mph += (f * ratio) / SR;
    out[i] = fsin(ph + (o.index ?? 0.8) * Math.exp(-t / (dec * 0.4)) * fsin(mph)) * Math.exp(-t / dec) * Math.min(1, t / 0.0008) * 0.25;
  }
  return out;
}
// kane / rin: an inharmonic struck bowl with beating partial pairs
export function rin(f, o = {}) {
  const dur = o.dur ?? 3;
  const out = alloc(dur);
  const P = [[1, 1, 1, 0.9], [2.71, 0.55, 0.6, 1.3], [5.15, 0.3, 0.35, 0.7], [8.4, 0.15, 0.2, 1.7], [12.3, 0.07, 0.1, 0.6]];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = 0;
    for (const [r, a, d, beat] of P) { const fr = f * r; if (fr > 18000) continue; s += a * Math.sin(TAU * fr * t) * (0.75 + 0.25 * Math.cos(TAU * beat * t)) * Math.exp(-t / (dur * 0.3 * d)); }
    out[i] = s * 0.22 * Math.min(1, t / 0.0006) * (o.vel ?? 1);
  }
  return tailFade(out, 0.2);
}
export function celesta(midi, o = {}) {
  const f = mtof(midi);
  const tau = clamp(1.8 * Math.pow(440 / f, 0.45), 0.4, 2.4) * (o.sustain ?? 1);
  const out = alloc(tau * 5 + 0.05);
  const nz = noiseAt(midi / 128);
  let ph = 0, mph = 0, p4 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const I = 1.4 * Math.exp(-t / 0.06) + 0.25 * Math.exp(-t / 0.5);
    mph += f / SR; ph += f / SR; p4 += (4 * f) / SR;
    let s = fsin(ph + I * fsin(mph) / TAU) * Math.exp(-t / tau);
    s += 0.2 * fsin(p4) * Math.exp(-t / 0.16) + 0.08 * nz() * Math.exp(-t / 0.0025);
    out[i] = s * 0.32 * Math.min(1, t / 0.0015);
  }
  return out;
}

// ---------------------------------------------------------------- shō
export function sho(midis, dur, o = {}) {
  const a = o.a ?? 0.6, r = o.r ?? 0.8;
  const out = alloc(dur + r + 0.05);
  const rr = rng(o.seed ?? 5150);
  const voices = midis.map((m) => ({ f: mtof(m), det: rr.gauss() * 1.5, ph: rr(), wob: rr() * TAU }));
  const K = 12, W = [];
  for (let h = 1; h <= K; h++) W.push(1 / Math.pow(h, 0.7));
  const lp = new SVF(4500, 0.6), lp2 = new SVF(4500, 0.6);
  const nz = noiseAt(rr()), bn = new SVF(1800, 0.7);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const env = adsr(t, dur, a, 0.5, 1, r) * (1 + 0.06 * Math.sin(TAU * 0.35 * t)) * (o.expr ? o.expr(t) : 1);
    let s = 0;
    for (const v of voices) {
      v.ph += (v.f * Math.pow(2, (v.det + 1.2 * Math.sin(TAU * 0.21 * t + v.wob)) / 1200)) / SR;
      if (v.ph > 1e6) v.ph -= 1e6;
      for (let h = 0; h < K; h++) { if ((h + 1) * v.f > 9000) break; s += W[h] * fsin(v.ph * (h + 1)); }
    }
    s = lp2.run(lp.run(s));
    bn.run(nz());
    out[i] = (s * 0.05 + bn.bp * 0.01) * env * (o.vel ?? 1);
  }
  return tailFade(out, 0.05);
}

// ---------------------------------------------------------------- bowed strings
export function strings(midi, dur, o = {}) {
  const V = o.voices ?? 5, det = o.det ?? 8, vib = o.vib ?? 11, vr = o.vibRate ?? 5.4;
  const a = o.a ?? 0.18, r = o.r ?? 0.35, bright = o.bright ?? 0.5;
  const out = alloc(dur + r + 0.1);
  const f0 = mtof(midi);
  const rr = rng(o.seed ?? (midi * 977 + Math.round(dur * 100)));
  const vs = Array.from({ length: V }, () => ({ ph: rr(), det: rr.gauss() * det * 0.6, dr: rr.range(0.13, 0.4), dp: rr() * TAU, vp: rr() * TAU, vd: rr.range(0.2, 0.38), vrate: vr * rr.range(0.93, 1.07) }));
  const body = o.body ?? [290, 2600];
  const lp = new SVF(2000, 0.6), b1 = new SVF(body[0], 1.3), b2 = new SVF(body[1], 1.1), nb = new SVF(3000, 0.8);
  const nz = noiseAt(rr());
  const expr = o.expr ?? (() => 1);
  let env = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if ((i & 31) === 0) {
      env = adsr(t, dur, a, 0.4, o.s ?? 0.88, r) * expr(t);
      lp.set(Math.min(11000, f0 * (2.2 + 6 * bright * Math.min(1.2, env)) + 500), 0.6);
    }
    const bend = o.bend ? o.bend(t) : 0;
    let s = 0;
    for (const v of vs) {
      const vibEnv = clamp((t - v.vd) / 0.35, 0, 1);
      const c = v.det + 3 * Math.sin(TAU * v.dr * t + v.dp) + vib * vibEnv * Math.sin(TAU * v.vrate * t + v.vp) + bend;
      const dt = (f0 * Math.pow(2, c / 1200)) / SR;
      v.ph += dt;
      if (v.ph >= 1) v.ph -= 1;
      s += 2 * v.ph - 1 - blep(v.ph, dt);
    }
    s /= Math.sqrt(V);
    let y = lp.run(s);
    y += 0.5 * b1.run(y) + 0.3 * b2.run(y);
    y += 0.05 * nb.run(nz()) * Math.sqrt(env);
    let g = env;
    if (o.trem) g *= 0.55 + 0.45 * Math.abs(Math.sin(Math.PI * (o.tremRate ?? 13) * t + 0.3 * Math.sin(t * 7)));
    out[i] = y * g * 0.5;
  }
  return tailFade(out, 0.02);
}
// short bowed note (spiccato / marcato ostinato)
export const spicc = (midi, o = {}) => strings(midi, o.dur ?? 0.12, { voices: 3, a: 0.012, r: 0.09, bright: o.bright ?? 0.55, vib: 0, s: 0.7, seed: o.seed, body: o.body ?? [200, 1600] });

// ---------------------------------------------------------------- additive (brass / voice)
function additive(midi, dur, o) {
  const f = mtof(midi);
  const r = o.r ?? 0.2;
  const out = alloc(dur + r + 0.05);
  const V = o.voices ?? 1, rr = rng(o.seed ?? midi * 101 + Math.round(dur * 10));
  const K = Math.max(1, Math.min(o.maxH ?? 40, Math.floor((o.fmax ?? 9000) / f)));
  const vs = Array.from({ length: V }, () => ({ det: V > 1 ? rr.gauss() * (o.det ?? 6) : 0, vp: rr() * TAU, ph: rr(), dr: rr.range(0.1, 0.35), dp: rr() * TAU }));
  const w = new Float32Array(K + 1);
  const expr = o.expr ?? (() => 1);
  let env = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if ((i & 63) === 0) {
      env = adsr(t, dur, o.a ?? 0.08, o.d ?? 0.3, o.s ?? 0.85, r) * expr(t);
      const dyn = Math.min(1.3, env * (o.dyn ?? 1));
      for (let k = 1; k <= K; k++) w[k] = o.spectrum(k, k * f, dyn, t);
    }
    const scoop = (o.scoop ?? 0) * Math.exp(-t / 0.045);
    const glide = o.glide ? o.glide(t) : 0;
    let s = 0;
    for (const v of vs) {
      const vib = (o.vib ?? 0) * clamp((t - (o.vibDelay ?? 0.3)) / 0.4, 0, 1) * Math.sin(TAU * (o.vibRate ?? 5) * t + v.vp);
      const c = v.det + vib + scoop + glide + 2.5 * Math.sin(TAU * v.dr * t + v.dp);
      v.ph += (f * Math.pow(2, c / 1200)) / SR;
      if (v.ph > 1e6) v.ph -= 1e6;
      for (let k = 1; k <= K; k++) if (w[k] > 1e-4) s += w[k] * fsin(v.ph * k);
    }
    s /= Math.sqrt(V);
    out[i] = s * env * (o.gain ?? 0.2);
  }
  return tailFade(out, 0.02);
}
const formant = (f, F) => { let g = 0; for (const [fc, bw, amp] of F) g += amp / (1 + ((f - fc) / bw) ** 2); return g; };
export const horn = (midi, dur, o = {}) => additive(midi, dur, { voices: 4, det: 5, a: 0.09, d: 0.25, s: 0.9, r: 0.3, vib: 5, vibRate: 4.8, scoop: -30, gain: 0.2, fmax: 6000, ...o, spectrum: (k, fk, dyn) => (1 / k ** 0.8) * (1 / (1 + (fk / (350 + 2200 * dyn ** 1.6)) ** 3)) * (1 + 0.4 * formant(fk, [[520, 200, 1]])) });
export const trumpet = (midi, dur, o = {}) => additive(midi, dur, { voices: 3, det: 4, a: 0.05, d: 0.2, s: 0.88, r: 0.22, vib: 6, vibRate: 5.2, scoop: -25, gain: 0.15, fmax: 9000, ...o, spectrum: (k, fk, dyn) => (1 / k ** 0.65) * (1 / (1 + (fk / (700 + 4200 * dyn ** 1.5)) ** 3)) * (1 + 0.5 * formant(fk, [[1300, 500, 1]])) });
export const lowBrass = (midi, dur, o = {}) => additive(midi, dur, { voices: 3, det: 5, a: 0.08, d: 0.3, s: 0.9, r: 0.3, vib: 3, scoop: -20, gain: 0.22, fmax: 4000, ...o, spectrum: (k, fk, dyn) => (1 / k ** 0.7) * (1 / (1 + (fk / (260 + 1600 * dyn ** 1.6)) ** 3)) });
// muted "wah" trombone for the sad deflation
export const wahBone = (midi, dur, o = {}) => additive(midi, dur, { voices: 1, a: 0.04, d: 0.2, s: 0.9, r: 0.15, vib: 0, gain: 0.3, fmax: 5000, ...o, spectrum: (k, fk, dyn, t) => (1 / k ** 0.6) * formant(fk, [[o.wah ? o.wah(t) : 900, 250, 1], [2400, 500, 0.3]]) });

// ---------------------------------------------------------------- noise FX
export function cymbal(o = {}) {
  const len = o.len ?? 4, v = o.vel ?? 1;
  const out = alloc(len);
  const rr = rng(o.seed ?? 4242);
  const P = Array.from({ length: 48 }, () => { const f = 300 * Math.pow(40, rr()); return { f, a: rr.range(0.3, 1) / Math.sqrt(f / 300), d: rr.range(0.5, 2.6) * Math.pow(3000 / f, 0.3), ph: rr() }; });
  const nz = noiseAt(rr());
  const hp = new SVF(4500, 0.7), bp = new SVF(8000, 1.2);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = 0;
    for (const p of P) { p.ph += p.f / SR; s += p.a * fsin(p.ph) * Math.exp(-t / p.d); }
    const n = nz();
    hp.run(n); bp.run(n);
    s = s * 0.07 + (0.35 * hp.hp + 0.4 * bp.bp) * Math.exp(-t / (o.decay ?? 1.4));
    out[i] = s * v * 0.6 * Math.min(1, t / 0.002);
  }
  return tailFade(out, 0.3);
}
export function cymbalSwell(dur, o = {}) {
  const out = alloc(dur + 0.05);
  const nz = noiseAt(o.seed ?? 0.37);
  const bp = new SVF(6000, 0.9), bp2 = new SVF(3200, 1.5);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = Math.min(1, t / dur);
    if ((i & 63) === 0) bp.set(3500 + 5500 * u, 0.9);
    const n = nz();
    const s = bp.run(n) + 0.4 * bp2.run(n);
    out[i] = s * Math.pow(u, o.curve ?? 2.2) * (t > dur ? Math.exp(-(t - dur) * 60) : 1) * 0.35 * (o.vel ?? 1) * (1 + 0.15 * Math.sin(TAU * 17 * t));
  }
  return out;
}
export function riser(dur, o = {}) {
  const out = alloc(dur + 0.03);
  const nz = noiseAt(o.seed ?? 0.61);
  const bp = new SVF(300, 1.2);
  const f0 = o.f0 ?? 250, f1 = o.f1 ?? 7000;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = Math.min(1, t / dur);
    if ((i & 31) === 0) bp.set(f0 * Math.pow(f1 / f0, u), 1.4);
    out[i] = bp.run(nz()) * Math.pow(u, o.curve ?? 1.8) * (t > dur ? Math.exp(-(t - dur) * 200) : 1) * 0.5 * (o.vel ?? 1);
  }
  return out;
}
export function whoosh(dur, o = {}) {
  const out = alloc(dur + 0.05);
  const nz = noiseAt(o.seed ?? 0.13);
  const bp = new SVF(400, 1.1);
  const f0 = o.f0 ?? 300, f1 = o.f1 ?? 4000, peak = o.peak ?? 0.5;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = Math.min(1, t / dur);
    if ((i & 31) === 0) bp.set(f0 * Math.pow(f1 / f0, u), o.q ?? 1.2);
    // envelope rises to `peak` (fraction of dur) then falls
    const e = u < peak ? Math.pow(u / peak, o.rise ?? 2) : Math.pow(1 - (u - peak) / (1 - peak), o.fall ?? 1.5);
    out[i] = bp.run(nz()) * e * 0.6 * (o.vel ?? 1);
  }
  return out;
}

// ---------------------------------------------------------------- chiptune (NES 2A03-ish)
// band-limited pulse: duty 0.125 / 0.25 / 0.5, stepped 4-bit volume envelope, optional slide / arp
export function pulse(midi, dur, o = {}) {
  const duty = o.duty ?? 0.25;
  const r = o.r ?? 0.03;
  const out = alloc(dur + r);
  const f0 = mtof(midi);
  let ph = o.phase ?? 0;
  const dcOff = 2 * duty - 1;
  const lp = new SVF(o.lp ?? 12000, 0.6);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const cents = (o.slide ? o.slide(t) : 0) + (o.vib ? o.vib * Math.sin(TAU * 6 * t) * clamp((t - 0.12) / 0.1, 0, 1) : 0);
    const f = f0 * Math.pow(2, cents / 1200);
    const dt = f / SR;
    ph += dt; if (ph >= 1) ph -= 1;
    let s = ph < duty ? 1 : -1;
    s += blep(ph, dt);
    let p2 = ph - duty; if (p2 < 0) p2 += 1;
    s -= blep(p2, dt);
    s -= dcOff;
    // NES volume: decay envelope quantised to 16 steps
    let vol = o.decay ? Math.max(0, 1 - t / o.decay) : 1;
    vol = Math.ceil(vol * 15) / 15;
    const gate = (t < dur ? 1 : Math.max(0, 1 - (t - dur) / r)) * Math.min(1, t / 0.0012);
    out[i] = lp.run(s) * vol * gate * 0.25 * (o.vel ?? 1);
  }
  return out;
}
// 32-step triangle (the NES bass voice), low-passed to tame the steps
export function tri(midi, dur, o = {}) {
  const r = o.r ?? 0.02;
  const out = alloc(dur + r);
  const f = mtof(midi);
  let ph = 0.25; // level 7 of 15: the waveform's zero crossing
  const lp = new SVF(o.lp ?? 5000, 0.6);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += (f * Math.pow(2, (o.slide ? o.slide(t) : 0) / 1200)) / SR; if (ph >= 1) ph -= 1;
    const step = Math.floor(ph * 32);
    const lv = step < 16 ? 15 - step : step - 16;
    const gate = (t < dur ? 1 : Math.max(0, 1 - (t - dur) / r)) * Math.min(1, t / 0.002);
    out[i] = lp.run(lv / 7.5 - 1 + 1 / 15) * gate * 0.35 * (o.vel ?? 1);
  }
  return out;
}
// LFSR noise channel: o.rate = clock (Hz), o.short = 93-step metallic mode
export function nesNoise(dur, o = {}) {
  const out = alloc(dur);
  let reg = 1, acc = 0, val = 1;
  const rate = o.rate ?? 8000, tap = o.short ? 6 : 1;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    acc += (o.rateFn ? o.rateFn(t) : rate) / SR;
    while (acc >= 1) { acc -= 1; const fb = (reg & 1) ^ ((reg >> tap) & 1); reg = (reg >> 1) | (fb << 14); val = reg & 1 ? -1 : 1; }
    let vol = Math.max(0, 1 - t / (o.decay ?? dur)); vol = Math.ceil(vol * 15) / 15;
    out[i] = val * vol * 0.2 * (o.vel ?? 1) * Math.min(1, t / 0.0005);
  }
  return tailFade(out, 0.004);
}

// ================================================================ v3: the Temu sting (a Chinese colour)
// erhu — the two-string fiddle: one bowed voice (band-limited saw), portamento slides between notes, a
// wide, late vibrato, a nasal snakeskin body (formants ≈ 820 / 1900 / 3300 Hz) and bow hiss.
// notes: [[t, dur, midi, { scoop, accent }], …] in seconds
export function erhu(notes, o = {}) {
  const last = notes[notes.length - 1];
  const out = alloc(last[0] + last[1] + 0.35);
  const rr = rng(o.seed ?? 77);
  const nz = noiseAt(rr());
  const F = [new SVF(820, 4), new SVF(1900, 5), new SVF(3300, 4)], Gn = [1.0, 0.75, 0.35];
  const lp = new SVF(5200, 0.7), hiss = new SVF(3800, 1.1);
  let ph = 0, k = -1, cur = notes[0][2] - 1, env = 0;
  const glide = 1 - Math.exp(-1 / ((o.glide ?? 0.04) * SR));
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    while (k + 1 < notes.length && t >= notes[k + 1][0]) k++;
    const n = notes[Math.max(0, k)], x = n[3] || {};
    const inN = k >= 0 && t < n[0] + n[1] * 0.98;
    const u = t - n[0];
    const target = n[2] + (x.scoop && u < 0.1 ? (x.scoop / 100) * (1 - u / 0.1) : 0);
    cur += (target - cur) * glide;
    const vib = ((o.vib ?? 40) / 100) * clamp((u - 0.1) / 0.25, 0, 1) * Math.sin(TAU * (o.vibRate ?? 6.2) * t);
    const f = mtof(cur + vib);
    const dt = f / SR;
    ph += dt; if (ph >= 1) ph -= 1;
    const saw = 2 * ph - 1 - blep(ph, dt);
    const tgt = inN ? 1 + (x.accent ?? 0) * 0.5 * Math.exp(-u / 0.08) : 0;
    env += (tgt - env) * (1 - Math.exp(-1 / ((inN ? 0.035 : 0.08) * SR)));
    lp.run(saw);
    let s = 0;
    for (let j = 0; j < 3; j++) { F[j].run(lp.lp); s += F[j].bp * Gn[j]; }
    hiss.run(nz());
    out[i] = (s * 0.9 + lp.lp * 0.12 + hiss.bp * 0.06) * env * 0.42 * (o.vel ?? 1);
  }
  return tailFade(out, 0.05);
}
// dizi — the bamboo flute: the shinobue tone plus the dimo membrane's bright buzz
export function dizi(notes, o = {}) {
  const w = windPhrase(notes, { type: 'fue', vib: o.vib ?? 16, vibRate: 5.8, seed: o.seed, r: 0.1 });
  const hp = new SVF(2400, 0.8), lp = new SVF(9000, 0.7);
  for (let i = 0; i < w.length; i++) { const b = Math.tanh(w[i] * 7); hp.run(b); lp.run(hp.hp); w[i] = w[i] * 0.85 + lp.lp * (o.buzz ?? 0.22); }
  return w;
}
// the opera gong / tam-tam: inharmonic modes that bloom after the strike (the highs swell in), a soft
// thud, a shimmer of noise; sweep > 0 bends it up like the small opera gong (xiaoluo), < 0 down (daluo)
export function gong(o = {}) {
  const len = o.len ?? 4.5, v = o.vel ?? 1, f0 = o.f0 ?? 92;
  const out = alloc(len);
  const rr = rng(o.seed ?? 515);
  const P = Array.from({ length: 56 }, (_, k) => { const f = f0 * Math.pow(1 + k * 0.41 + rr() * 0.3, 1.16); return { f, a: rr.range(0.35, 1) / Math.pow(1 + k * 0.22, 0.55), d: rr.range(0.7, 2.8) * Math.pow(500 / f, 0.22), bloom: rr.range(0.02, 0.5) * Math.min(1, f / 900), ph: rr() }; }).filter((p) => p.f < 15000);
  const nz = noiseAt(rr());
  const bp = new SVF(2600, 0.8);
  const sw = o.sweep ?? 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const bend = 1 + sw * (1 - Math.exp(-t / 0.25));
    let s = 0;
    for (const p of P) { p.ph += (p.f * bend) / SR; s += p.a * fsin(p.ph) * (1 - Math.exp(-t / (0.003 + p.bloom * 0.18))) * Math.exp(-t / p.d); }
    bp.run(nz());
    s = s * 0.1 + bp.bp * 0.22 * Math.exp(-t / 0.3) + Math.sin(TAU * f0 * 0.5 * bend * t) * 0.5 * Math.exp(-t / 0.18);
    out[i] = s * v * 0.55 * Math.min(1, t / 0.0012);
  }
  return tailFade(out, 0.4);
}
// pipa tremolo (lunzhi): rapid plucks on one note, a little uneven, swelling
export function pipaTrem(midi, dur, o = {}) {
  const out = alloc(dur + 0.5);
  const rate = o.rate ?? 15;
  const rr = rng(o.seed ?? midi * 31);
  for (let t = 0, k = 0; t < dur; t += (1 / rate) * rr.range(0.9, 1.1), k++) {
    const p = ks(midi, { t60: 0.45, bright: 0.92, pos: 0.1, damp: 0.22, len: 0.35, seed: k * 7 + midi, body: [[300, 2, 0.4], [1500, 2, 0.3]], direct: 0.7 });
    const g = (o.swell ? 0.45 + 0.55 * (t / dur) : 1) * rr.range(0.8, 1);
    const s0 = Math.round(t * SR);
    for (let i = 0; i < p.length && s0 + i < out.length; i++) out[s0 + i] += p[i] * g * 0.5;
  }
  return tailFade(out, 0.05);
}
// guzheng: a bright, long-ringing zither pluck (deep press-bends come from o.oshide / o.bend)
export const guzheng = (midi, o = {}) => koto(midi, { ...o, bright: o.bright ?? 0.9, t60: o.t60 ?? clamp(4.2 * Math.pow(260 / mtof(midi), 0.5), 1.2, 5) });
// Muse's music box: a little steel comb tooth (FM bell with a click), slightly detuned — cute and wrong
export function musicBox(midi, o = {}) {
  const f = mtof(midi) * Math.pow(2, (o.cents ?? 0) / 1200);
  const dec = o.decay ?? clamp(1.6 * Math.pow(600 / f, 0.4), 0.4, 2.2);
  const out = alloc(dec * 4 + 0.05);
  const nz = noiseAt((midi * 0.37) % 1);
  let ph = 0, mph = 0, p2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += f / SR; mph += (f * 5.4) / SR; p2 += (f * 2.01) / SR;
    let s = fsin(ph + 0.6 * Math.exp(-t / 0.02) * fsin(mph)) * Math.exp(-t / dec);
    s += 0.18 * fsin(p2) * Math.exp(-t / (dec * 0.3)) + 0.12 * nz() * Math.exp(-t / 0.0015);
    out[i] = s * 0.3 * Math.min(1, t / 0.0006) * (o.vel ?? 1);
  }
  return out;
}
