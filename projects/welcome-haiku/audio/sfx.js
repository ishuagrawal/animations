// audio/sfx.js — sound-design recipes. SFX[name](out, cue) adds one cue into `out` (stereo, additive).
// renderSfx(out) lays down the ambience bed and every cue in CUES, with the one-beat SFX silence applied.
import { CUES } from './cues.js';
import { B, EV } from '../src/core/timeline.js';
import { SR, TAU, gen, rng, hashSeed, Biquad, filt, filtSweep, addMono, smooth, adsr } from './sfxlib.js';

// ---------- helpers -----------------------------------------------------------------------------
// click-safe edges: 1.5 ms fade-in, 4 ms fade-out (applied to every placed buffer and mixed piece)
const FI = 0.0015 * SR, FO = 0.004 * SR;
const edgeGain = (i, n) => Math.min(1, i / FI) * Math.min(1, (n - 1 - i) / FO);
const place = (out, c, y, g = 1) => { for (let i = 0; i < y.length; i++) y[i] *= edgeGain(i, y.length); addMono(out, c.t, y, g * c.vel, c.pan); };
const R_ = (name, c, k = 0) => rng(hashSeed(name, c.t, c.pan, c.vel, k));
const N = (R) => R() * 2 - 1;
const buf = (sec) => new Float32Array(Math.max(1, Math.ceil(sec * SR)));
const ad = (t, a, tau) => Math.min(1, t / a) * Math.exp(-t / tau);            // fast attack, exp decay
const nz = (dur, R, env = () => 1) => gen(dur, (t) => N(R) * env(t));
const tone = (dur, f, tau, atk = 0.0015) =>
  gen(dur, (t) => Math.sin(TAU * f * t) * Math.min(1, t / atk) * Math.exp(-t / tau));

function mixAt(dst, src, off, g = 1) {
  const i0 = Math.round(off * SR);
  for (let i = 0; i < src.length; i++) {
    const j = i0 + i;
    if (j < 0) continue;
    if (j >= dst.length) break;
    dst[j] += src[i] * edgeGain(i, src.length) * g;
  }
  return dst;
}
function sumArr(...ys) {
  const o = new Float32Array(Math.max(...ys.map((y) => y.length)));
  for (const y of ys) for (let i = 0; i < y.length; i++) o[i] += y[i];
  return o;
}
function scaleArr(y, g) { for (let i = 0; i < y.length; i++) y[i] *= g; return y; }

/** Inharmonic exponentially decaying partials: parts = [[freq, tau, amp], ...]. */
function ring(dur, parts) {
  return gen(dur, (t) => {
    let s = 0;
    for (const [f, tau, a] of parts) s += a * Math.sin(TAU * f * t) * Math.exp(-t / tau);
    return s * Math.min(1, t / 0.0015);
  });
}

/** Exponential glide f0→f1 over T seconds with amplitude amp(t) (phase is integrated, no zipper). */
function sweep(dur, f0, f1, T, amp, harm2 = 0) {
  let ph = 0;
  return gen(dur, (t) => {
    ph += (TAU * f0 * Math.pow(f1 / f0, Math.min(1, t / T))) / SR;
    return (Math.sin(ph) + harm2 * Math.sin(2 * ph)) * amp(t);
  });
}

/** Bandpassed noise with centre swept f0→f1 over T seconds. */
function whoosh(dur, f0, f1, T, Q, R, env) {
  const y = filtSweep(nz(dur, R), 'bp', (t) => f0 * Math.pow(f1 / f0, Math.min(1, t / T)), Q);
  for (let i = 0; i < y.length; i++) y[i] *= env(i / SR);
  return y;
}

/** The boing: sine glide f0→f1 with a decaying 9 Hz pitch wobble and exponential amplitude decay. */
function boingY(dur, f0, f1, depth, decay) {
  let ph = 0;
  return gen(dur, (t) => {
    const f = f0 * Math.pow(f1 / f0, Math.min(1, t / dur));
    const mod = 1 + depth * Math.sin(TAU * 9 * t) * Math.exp(-6 * t);
    ph += (TAU * f * mod) / SR;
    return Math.sin(ph) * Math.exp(-decay * t) * Math.min(1, t / 0.003);
  });
}

/** Fable shimmer: partials fc·{1,1.5,2,2.5,3,4}, each drifting ±8 cents, 4 Hz tremolo. */
function fable(dur, fc, ampFn, seed = 1, parts = [1, 1.5, 2, 2.5, 3, 4], amps = [1, 0.5, 0.35, 0.22, 0.14, 0.08]) {
  const R = rng(hashSeed('fable', seed, fc));
  const lfo = parts.map(() => ({ f: 0.1 + 0.25 * R(), p: R() * TAU }));
  const ph = parts.map(() => 0);
  const norm = 1 / amps.reduce((a, b) => a + b, 0);
  return gen(dur, (t) => {
    let s = 0;
    for (let k = 0; k < parts.length; k++) {
      const cents = 8 * Math.sin(TAU * lfo[k].f * t + lfo[k].p);
      ph[k] += (TAU * fc * parts[k] * Math.pow(2, cents / 1200)) / SR;
      s += amps[k] * Math.sin(ph[k]);
    }
    return s * norm * ampFn(t) * (1 - 0.3 * (0.5 + 0.5 * Math.sin(TAU * 4 * t)));
  });
}

/** Four-pointed glint: staggered high sines 3–8 kHz, ~0.3 s decays. */
function sparkleY() {
  const y = buf(0.5);
  const fs = [3100, 4150, 5020, 5870, 6900, 7800], on = [0, 0.02, 0.05, 0.07, 0.11, 0.14];
  fs.forEach((f, k) => mixAt(y, tone(0.42, f, 0.09 + 0.02 * (k % 3), 0.002), on[k], 0.14 - 0.01 * k));
  return y;
}

/** Eggshell crack: 1.5 kHz HP noise + 3 micro-clicks 5 ms apart + 110 Hz thump. */
function crackY(R, longer = 1) {
  const y = buf(0.12 * longer);
  mixAt(y, filt(nz(0.06, R, (t) => Math.min(1, t / 0.002) * Math.exp(-t / (0.018 * longer))), 'hp', 1500, 0.7), 0, 0.6);
  for (const off of [0, 0.005, 0.01]) mixAt(y, filt(nz(0.002, R, (t) => Math.exp(-t / 0.0008)), 'hp', 3000, 0.7), off, 0.5);
  mixAt(y, sweep(0.05, 125, 110, 0.02, (t) => Math.exp(-t / 0.012) * Math.min(1, t / 0.002)), 0, 0.7);
  return y;
}

// ---------- voices ------------------------------------------------------------------------------
const VBASE = { haiku: 1100, sonnet: 650, opus: 380 };
const BLIP_P = 0.085, BLIP_L = 0.07;
function blip(t) {
  const k = Math.floor(t / BLIP_P), tau = t - k * BLIP_P;
  if (tau >= BLIP_L) return { e: 0, f: 1 };
  const s = Math.sin((Math.PI * tau) / BLIP_L);
  return { e: s, f: 1 + (0.25 + 0.05 * (k % 2)) * s };
}
// kind → { dur, atk, rel, br (breath), m(t,dur) pitch multiplier, vib [hz, depth], g(t) gate, w [f800, f2200], loud }
const VK = {
  gasp: { dur: 0.16, atk: 0.006, rel: 0.07, br: 0.35,
    m: (t, d) => { const u = t / d; return u < 0.45 ? 0.8 + 0.6 * (u / 0.45) : 1.4 - 0.2 * ((u - 0.45) / 0.55); } },
  question: { dur: 0.32, atk: 0.015, rel: 0.09, br: 0.1,
    m: (t, d) => { const u = t / d; return u < 0.55 ? 1 : 1 + 0.45 * Math.pow((u - 0.55) / 0.45, 1.5); } },
  giggle: { dur: 0.45, atk: 0.004, rel: 0.02, br: 0.1,
    m: (t) => blip(t).f, g: (t) => blip(t).e },
  aww: { dur: 0.6, atk: 0.05, rel: 0.18, br: 0.06, vib: [5.5, 0.03],
    m: (t, d) => 1.25 - 0.4 * smooth(t / d) },
  yay: { dur: 0.36, atk: 0.008, rel: 0.09, br: 0.04, m: (t) => (t < 0.16 ? 1.0 : 1.5) },
  oof: { dur: 0.18, atk: 0.004, rel: 0.06, br: 0.25, m: (t, d) => 1.2 * Math.pow(0.7 / 1.2, t / d) },
  hmm: { dur: 0.5, atk: 0.06, rel: 0.15, br: 0.02, w: [1.2, 0.2], loud: 0.85,
    m: (t, d) => 1 + 0.03 * Math.sin((Math.PI * t) / d) },
  strain: { dur: 0.6, atk: 0.03, rel: 0.1, br: 0.18, vib: [9, 0.05], m: (t, d) => 1 + 0.02 * (t / d) },
  tada: { dur: 0.42, atk: 0.006, rel: 0.1, br: 0.04, w: [0.8, 1.0], m: (t) => (t < 0.18 ? 1.0 : 1.335) },
  wheee: { dur: 0.6, atk: 0.03, rel: 0.12, br: 0.08, vib: [6, 0.015],
    m: (t, d) => 0.8 * Math.pow(1.9 / 0.8, Math.pow(t / d, 1.3)) },
  sleepy: { dur: 0.6, atk: 0.09, rel: 0.2, br: 0.3, loud: 0.8,
    m: (t, d) => { const u = t / d; return u < 0.5 ? 0.9 + 0.2 * (u / 0.5) : 1.1 - 0.5 * ((u - 0.5) / 0.5); } },
  woah: { dur: 0.45, atk: 0.02, rel: 0.1, br: 0.05, vib: [12, 0.05], m: (t, d) => 1 + 0.25 * Math.sin((Math.PI * t) / d) },
};

/** Chirp: sine + soft 2nd/3rd harmonics, fast pitch contour, two formant bandpasses (800 Hz, 2.2 kHz), breath. */
function voice(out, c) {
  const o = c.opts, who = o.who ?? 'haiku', kind = o.kind ?? 'question', K = VK[kind];
  if (!K) throw new Error(`voice: unknown kind "${kind}"`);
  const base = (VBASE[who] ?? 800) * (o.mul ?? 1) * (o.sleepy ? 0.92 : 1), dur = K.dur * (o.len ?? (o.sleepy ? 1.3 : 1));
  const R = rng(hashSeed('voice', who, kind, c.t, c.pan));
  const [w1, w2] = K.w ?? (who === 'opus' ? [1.0, 0.45] : [0.9, 0.8]);
  const f1 = new Biquad('bp', 800, 2.0), f2 = new Biquad('bp', 2200, 2.6), hp = new Biquad('bp', 2600, 0.9);
  const sm = 1 - Math.exp(-1 / (0.012 * SR)), p0 = R() * TAU, sub = who === 'opus' ? 0.35 : 0;
  let fc = base * (K.m ? K.m(0, dur) : 1), ph = 0;
  const y = gen(dur, (t) => {
    let tgt = base * (K.m ? K.m(t, dur) : 1);
    if (o.happy) tgt *= 1 + 0.1 * Math.sin((Math.PI * t) / dur);
    if (K.vib) tgt *= 1 + K.vib[1] * Math.sin(TAU * K.vib[0] * t + p0);
    tgt *= 1 + 0.004 * Math.sin(TAU * 2.3 * t + p0) + 0.002 * Math.sin(TAU * 3.7 * t + 2 * p0);
    fc += (tgt - fc) * sm;
    ph += (TAU * fc) / SR;
    const src = Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph);
    const tonal = w1 * f1.process(src) + w2 * f2.process(src) + sub * Math.sin(0.5 * ph);
    const e = adsr(t, dur, K.atk, K.rel) * (K.g ? K.g(t) : 1);
    return (tonal + 0.6 * K.br * hp.process(N(R))) * e;
  });
  let pk = 0;
  for (let i = 0; i < y.length; i++) pk = Math.max(pk, Math.abs(y[i]));
  const loud = (K.loud ?? 1) * (who === 'opus' ? 1.15 : who === 'sonnet' ? 1.05 : 1) * (o.soft ? 0.7 : 1);
  if (pk > 0) scaleArr(y, (0.42 * loud) / pk);
  place(out, c, y, 1);
}

// ---------- ambience ----------------------------------------------------------------------------
// Bed end (at EV.blackout). docs/AUDIO.md's blackout cue is B(41,2.5) = 99.9 s.
const SILENCE_AFTER = B(41, 2.5);   // 99.9 s = EV.blackout; SFX and bed stop here (+ short tail)
const SFX_TRIM = 0.8;               // about -2 dB on the SFX bus, leaves peak headroom under -1 dBFS
const AMB_END = SILENCE_AFTER;
const SURF = 0.5, BREEZE = 0.25;

/** Gentle surf every 6 s (swell rises 2.4 s, foam at the break), breeze, dance dip, night calm + windchime. */
function ambience(out) {
  const { L, R, sr, length } = out;
  const P = 6.0, RISE = 2.4;
  const rL = rng(hashSeed('amb', 'L')), rR = rng(hashSeed('amb', 'R'));
  const rBL = rng(hashSeed('amb', 'BL')), rBR = rng(hashSeed('amb', 'BR')), rW = rng(hashSeed('amb', 'W'));
  const bodyL = new Biquad('lp', 600, 0.7), bodyR = new Biquad('lp', 600, 0.7);
  const foamL = new Biquad('bp', 2800, 0.7), foamR = new Biquad('bp', 2800, 0.7);
  const brzL = new Biquad('lp', 850, 0.6), brzR = new Biquad('lp', 850, 0.6);
  const waveAmp = Array.from({ length: Math.ceil(length / sr / P) + 2 }, () => 0.75 + 0.5 * rW());
  for (let i = 0; i < length; i++) {
    const t = i / sr;
    const k = Math.floor(t / P), tau = t - k * P;
    // raised-cosine body: 0 at both ends of each 6 s cycle, so there is no click at the wrap
    const body = tau < RISE ? Math.sin((Math.PI / 2) * (tau / RISE)) ** 2 : 0.5 * (1 + Math.cos((Math.PI * (tau - RISE)) / (P - RISE)));
    const foam = Math.exp(-(((tau - RISE - 0.25) / 0.7) ** 2));
    const nm = smooth((t - 91.2) / 1.2);                                          // stinger: calmer night
    const dip = 1 - 0.5 * (smooth((t - 61.4) / 1.0) - smooth((t - 76.8) / 1.0));  // dance: about -6 dB
    const boost = 1 + 0.4 * (1 - smooth((t - 8.0) / 1.6));                        // s01: a touch louder
    const endG = t < AMB_END ? 1 : t < AMB_END + 0.8 ? Math.exp(-(t - AMB_END) / 0.12) : 0;              // short natural tail
    const lvl = boost * dip * endG * Math.min(1, t / 0.3) * (1 - 0.3 * nm);
    const wa = waveAmp[k];
    const nL = N(rL), nR = N(rR);
    const surfL = wa * (bodyL.process(nL) * body + 0.4 * (1 - 0.6 * nm) * foamL.process(nL) * foam);
    const surfR = wa * (bodyR.process(nR) * body + 0.4 * (1 - 0.6 * nm) * foamR.process(nR) * foam);
    const bAM = 0.6 + 0.25 * Math.sin(TAU * 0.05 * t) + 0.15 * Math.sin(TAU * 0.13 * t + 1);
    const bL = brzL.process(N(rBL)) * BREEZE * bAM, bR = brzR.process(N(rBR)) * BREEZE * bAM;
    L[i] += lvl * (SURF * surfL + bL);
    R[i] += lvl * (SURF * surfR + bR);
  }
  // faint windchime in the night (F-major pentatonic, panned), ends with the bed
  const CH = [1568, 1760, 2093, 2349, 2637], rC = rng(hashSeed('amb', 'chime'));
  for (let tc = 91.6; tc < 97.2; tc += 1.1 + 1.2 * rC()) {
    const f = CH[Math.floor(rC() * CH.length)], pan = 1.2 * rC() - 0.6;
    const y = gen(2.5, (t) => (tc + t < AMB_END ? 1 : 0) *
      (Math.sin(TAU * f * t) + 0.15 * Math.sin(TAU * 2.76 * f * t)) * Math.exp(-t / 0.9) * Math.min(1, t / 0.004));
    addMono(out, tc, y, 0.012, pan);
  }
}

// ---------- recipes -----------------------------------------------------------------------------
export const SFX = {
  ambience: (out) => ambience(out),

  uiPop: (out, c) => place(out, c, sweep(0.12, 350, 1100, 0.035, (t) => ad(t, 0.002, 0.06)), 0.8),

  pip: (out, c) => place(out, c, sweep(0.08, 500, 1000, 0.025, (t) => ad(t, 0.002, 0.03)), 0.6),

  gull: (out, c) => {
    // two soft distant calls: falling-rising contour with 12 Hz vibrato, low-passed for distance
    const y = buf(0.9);
    const call = (off, f0, f1, f2) => {
      let ph = 0;
      const d = 0.3;
      mixAt(y, gen(d, (t) => {
        const u = t / d;
        const f = u < 0.5 ? f0 + (f1 - f0) * smooth(u / 0.5) : f1 + (f2 - f1) * smooth((u - 0.5) / 0.5);
        ph += (TAU * f * (1 + 0.03 * Math.sin(TAU * 12 * t))) / SR;
        return Math.sin(ph) * 0.8 * Math.min(1, t / 0.03) * (1 - smooth((t - d + 0.1) / 0.1));
      }), off);
    };
    call(0, 1400, 1900, 1500);
    call(0.42, 1400, 2000, 1500);
    place(out, c, filt(y, 'lp', 3000, 0.7), 0.35);
  },

  doorCreak: (out, c) => {
    // wooden creak (slow glide with irregular flex) then a small latch click at 0.62 s
    const R = R_('creak', c), d = 0.66, y = buf(0.9);
    let ph = 0;
    const creak = gen(d, (t) => {
      const u = t / d;
      ph += (TAU * (200 + 40 * Math.sin(Math.PI * u))) / SR;
      const am = 0.6 + 0.4 * Math.sin(TAU * (7 + 3 * Math.sin(TAU * 0.7 * t)) * t);
      return 0.5 * Math.sin(ph) * am * Math.min(1, t / 0.04) * (1 - smooth((t - 0.5) / 0.16));
    });
    mixAt(y, creak, 0, 1);
    mixAt(y, scaleArr(filt(nz(d, R, (t) => Math.min(1, t / 0.04) * (1 - smooth((t - 0.5) / 0.16))), 'bp', 850, 8), 0.25), 0, 1);
    mixAt(y, sumArr(filt(nz(0.01, R, (t) => Math.exp(-t / 0.002)), 'hp', 2000, 0.7), scaleArr(tone(0.03, 2000, 0.012, 0.001), 0.3)), 0.62, 0.8);
    place(out, c, y, 0.7);
  },

  stepHeavy: (out, c) => {
    // Opus's soft sand step: low thud + sand crunch
    const R = R_('step', c);
    place(out, c, sumArr(tone(0.2, 95, 0.05, 0.002),
      scaleArr(filt(nz(0.12, R, (t) => Math.exp(-t / 0.035)), 'lp', 350, 0.7), 0.8),
      scaleArr(filt(nz(0.1, R, (t) => Math.exp(-t / 0.025)), 'bp', 1800, 1.2), 0.35)), 0.9);
  },

  eggPop: (out, c) => {
    const R = R_('eggPop', c), y = buf(0.4);
    mixAt(y, sweep(0.06, 180, 420, 0.035, (t) => ad(t, 0.002, 0.03)), 0, 0.9);
    mixAt(y, filt(nz(0.05, R, (t) => Math.exp(-t / 0.012)), 'hp', 900, 0.7), 0, 0.8);
    for (let k = 0; k < 6; k++) mixAt(y, tone(0.012, 3600 + 2000 * R(), 0.0025), 0.03 + 0.2 * R(), 0.22);
    place(out, c, y, 0.9);
  },

  hatClink: (out, c) => place(out, c, ring(0.3, [[680, 0.12, 0.8], [1700, 0.05, 0.35]]), 0.8),

  shellClink: (out, c) => place(out, c, ring(0.35, [[2400, 0.22, 0.6], [3650, 0.14, 0.3], [5230, 0.07, 0.15]]), 0.6),

  shellClack: (out, c) => {
    const R = R_('shellClack', c);
    place(out, c, sumArr(filt(nz(0.05, R, (t) => Math.exp(-t / 0.012)), 'bp', 2500, 2), scaleArr(tone(0.04, 1100, 0.01), 0.3)), 0.8);
  },

  sparkle: (out, c) => place(out, c, sparkleY(), 0.6),

  twinkle: (out, c) => {
    const y = buf(0.5);
    mixAt(y, tone(0.4, 2600, 0.1), 0, 0.5);
    mixAt(y, tone(0.4, 3400, 0.1), 0.06, 0.45);
    mixAt(y, tone(0.4, 4400, 0.1), 0.12, 0.4);
    place(out, c, y, 0.6);
  },

  bloop: (out, c) => place(out, c, sweep(0.22, 520, 260, 0.09, (t) => ad(t, 0.004, 0.07), 0.2), 0.8),

  tagChime: (out, c) => {
    const f = { opus: 784, sonnet: 1046.5, haiku: 1318.5 }[c.opts.who] ?? 1046.5, y = buf(1.2);
    mixAt(y, ring(0.9, [[f, 0.3, 1], [2.01 * f, 0.1, 0.2]]), 0, 0.5);
    mixAt(y, ring(0.9, [[1.5 * f, 0.3, 1], [3.02 * f, 0.1, 0.2]]), 0.12, 0.45);
    place(out, c, y, 0.8);
  },

  sandScribble: (out, c) => {
    const dur = c.opts.dur ?? 1.8, R = R_('scribble', c), y = buf(dur + 0.1);
    for (let k = 0; k < 9; k++) {                                   // one stroke per glyph of "HAIKU 5.5"
      const t0 = ((k + 0.5 + 0.6 * (R() - 0.5)) / 9) * dur, L = 0.04 + 0.03 * R();
      const a = 0.3 + 0.3 * R(), f = 2200 + 1600 * R();
      const burst = gen(L, (t) => N(R) * Math.sin((Math.PI * t) / L) ** 2 * (0.7 + 0.3 * Math.sin(TAU * 80 * t)));
      mixAt(y, filt(burst, 'bp', f, 2), t0, a);
    }
    place(out, c, y, 0.5);
  },

  heartbeat: (out, c) => {
    const y = buf(0.5);
    for (const off of [0, 0.18]) {
      mixAt(y, gen(0.4, (t) => (Math.sin(TAU * 55 * t) + 0.12 * Math.sin(TAU * 110 * t)) *
        Math.exp(-t / 0.12) * Math.min(1, t / 0.004)), off);
    }
    place(out, c, y, 0.9);
  },

  tapTap: (out, c) => {
    const R = R_('tap', c), y = buf(0.35);
    for (const [off, f] of [[0, 1200], [0.22, 1080]]) {
      mixAt(y, sumArr(ring(0.12, [[f, 0.02, 0.5]]), scaleArr(filt(nz(0.03, R, (t) => Math.exp(-t / 0.008)), 'bp', 900, 2), 0.5)), off, 0.7);
    }
    place(out, c, y, 0.6);
  },

  eggWobble: (out, c) => {
    const R = R_('wobble', c), y = buf(0.7);
    [0, 0.13, 0.27, 0.45].forEach((o, k) => {
      const f = k % 2 ? 360 : 420;
      mixAt(y, ring(0.12, [[f, 0.03, 1], [f * 1.7, 0.015, 0.25]]), o, 0.7 * (1 - 0.1 * k));
    });
    mixAt(y, filt(nz(0.6, R, (t) => (1 - smooth(t / 0.6)) * (0.5 + 0.5 * Math.sin(TAU * 14 * t))), 'bp', 1800, 6), 0, 0.08);
    place(out, c, y, 0.8);
  },

  crack: (out, c) => place(out, c, crackY(R_('crack', c), 1), 0.9),

  scuttle: (out, c) => {
    const R = R_('scuttle', c);
    place(out, c, sumArr(filt(nz(0.02, R, (t) => Math.exp(-t / 0.0025) * Math.min(1, t / 0.001)), 'bp', 2200, 3),
      scaleArr(tone(0.01, 1100, 0.003), 0.2)), 0.6);
  },

  ropeCreak: (out, c) => {
    const R = R_('rope', c), d = 0.55;
    const env = (t) => Math.min(1, t / 0.03) * (1 - smooth((t - 0.45) / 0.1));
    const n = filt(nz(d, R, env), 'bp', 600, 6);
    for (let i = 0; i < n.length; i++) { const t = i / SR; n[i] *= 0.5 + 0.5 * Math.sin(TAU * (9 + 3 * Math.sin(TAU * 1.3 * t)) * t); }
    place(out, c, sumArr(scaleArr(n, 0.7), sweep(d, 210, 170, 0.5, (t) => 0.12 * env(t))), 0.8);
  },

  flagFlutter: (out, c) => {
    const R = R_('flag', c), d = 0.35;
    const n = filt(nz(d, R, (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.12)), 'bp', 1100 + 400 * R(), 1.2);
    for (let i = 0; i < n.length; i++) n[i] *= 0.5 + 0.5 * Math.sin(TAU * 16 * (i / SR));
    place(out, c, n, 0.5);
  },

  boing: (out, c) => {
    const s = !!c.opts.small;
    place(out, c, s ? boingY(0.3, 200, 400, 0.1, 10) : boingY(0.5, 140, 280, 0.15, 7), s ? 0.55 : 0.8);
  },

  woozyBoing: (out, c) => place(out, c, boingY(0.7, 110, 220, 0.3, 5), 0.8),

  softThud: (out, c) => {
    const R = R_('thud', c);
    place(out, c, sumArr(tone(0.2, 90, 0.035, 0.002), scaleArr(filt(nz(0.2, R, (t) => Math.exp(-t / 0.04)), 'lp', 250, 0.7), 0.5)), 0.9);
  },

  gust: (out, c) => {
    const R = R_('gust', c), d = 1.4;
    const y = filtSweep(nz(d, R), 'bp', (t) => 300 * Math.pow(2000 / 300, t / d), 1.1);
    for (let i = 0; i < y.length; i++) {
      const t = i / SR;
      const flap = 0.6 + 0.4 * Math.abs(Math.sin(TAU * 9 * t + 0.7 * Math.sin(TAU * 2.1 * t)));
      y[i] *= 0.5 * smooth(t / 0.35) * (1 - smooth((t - d + 0.45) / 0.45)) * flap;
    }
    place(out, c, y, 0.9);
  },

  skid: (out, c) => {
    const R = R_('skid', c), d = 0.55;
    const y = filtSweep(nz(d, R), 'bp', (t) => 1200 * Math.pow(400 / 1200, t / d), 2.0);
    for (let i = 0; i < y.length; i++) {
      const t = i / SR;
      y[i] *= smooth(t / 0.01) * (1 - smooth((t - 0.35) / 0.2)) * (0.7 + 0.3 * Math.sin(TAU * 25 * t));
    }
    place(out, c, y, 0.7);
  },

  dustPuff: (out, c) => place(out, c, filt(nz(0.4, R_('dust', c), (t) => smooth(t / 0.08) * Math.exp(-t / 0.15)), 'lp', 1500, 0.6), 0.4),

  zip: (out, c) => place(out, c, whoosh(0.2, 1200, 4000, 0.2, 1.2, R_('zip', c), (t) => smooth(t / 0.05) * (1 - smooth((t - 0.12) / 0.08))), 0.7),

  thwip: (out, c) => {
    const R = R_('thwip', c);
    place(out, c, sumArr(filt(nz(0.04, R, (t) => Math.exp(-t / 0.012)), 'bp', 3000, 5), scaleArr(sweep(0.06, 900, 300, 0.05, (t) => 0.8 * Math.exp(-t / 0.02)), 0.4)), 0.6);
  },

  zipLaunch: (out, c) => place(out, c, whoosh(0.6, 400, 3500, 0.55, 1.2, R_('zipL', c), (t) => smooth(t / 0.15) * (1 - smooth((t - 0.45) / 0.15))), 0.6),

  spinWhoosh: (out, c) => {
    const big = c.opts.size === 'big', d = big ? 1.0 : 0.45;
    const y = whoosh(d, big ? 250 : 400, big ? 1800 : 3200, big ? 0.9 : 0.32, 1.2, R_('spin', c),
      (t) => smooth(t / (big ? 0.25 : 0.04)) * (1 - smooth((t - (d - 0.2)) / 0.2)));
    place(out, c, y, big ? 0.8 : 0.6);
  },

  popper: (out, c) => {
    const R = R_('popper', c), y = buf(0.5);
    mixAt(y, filt(nz(0.06, R, (t) => Math.exp(-t / 0.012)), 'hp', 1500, 0.7), 0, 0.8);
    mixAt(y, sweep(0.05, 1200, 400, 0.03, (t) => Math.exp(-t / 0.03)), 0, 0.5);
    mixAt(y, filtSweep(nz(0.4, R, (t) => Math.exp(-t / 0.2)), 'bp', (t) => 2000 + 4000 * Math.min(1, t / 0.4), 1.0), 0.01, 0.15);
    place(out, c, y, 0.8);
  },

  confetti: (out, c) => {
    const R = R_('confetti', c), d = 1.0;
    const rus = filt(nz(d, R, (t) => smooth(t / 0.05) * (1 - smooth((t - 0.6) / 0.4))), 'bp', 3500, 1.0);
    for (let i = 0; i < rus.length; i++) { const t = i / SR; rus[i] *= 0.35 * (0.5 + 0.5 * Math.sin(TAU * (17 + 7 * Math.sin(TAU * 0.9 * t)) * t)); }
    for (let k = 0; k < 15; k++) mixAt(rus, tone(0.006, 4500 + 1500 * R(), 0.002), 0.9 * R(), 0.2);
    place(out, c, rus, 0.5);
  },

  danceTap: (out, c) => {
    const R = R_('dance', c);
    place(out, c, sumArr(tone(0.1, 780, 0.012, 0.001), scaleArr(filt(nz(0.03, R, (t) => Math.exp(-t / 0.006)), 'bp', 2000, 2), 0.5)), 0.35);
  },

  squish: (out, c) => {
    const R = R_('squish', c);
    place(out, c, sumArr(sweep(0.3, 280, 140, 0.25, (t) => (0.55 + 0.45 * Math.sin(TAU * 28 * t)) * Math.exp(-t / 0.12) * Math.min(1, t / 0.003)),
      scaleArr(filt(nz(0.2, R, (t) => Math.exp(-t / 0.06)), 'lp', 900, 0.7), 0.4)), 0.8);
  },

  click: (out, c) => {
    const R = R_('click', c);
    place(out, c, sumArr(filt(nz(0.02, R, (t) => Math.exp(-t / 0.002)), 'hp', 2000, 0.7), scaleArr(tone(0.03, 1800, 0.012), 0.3)), 0.5);
  },

  beep: (out, c) => {
    const quick = !!c.opts.quick, dur = quick ? 0.08 : 0.13, f = quick ? 1568 : 1318.5;
    place(out, c, gen(dur, (t) => (Math.sin(TAU * f * t) + 0.15 * Math.sin(TAU * 2 * f * t)) * Math.min(1, t / 0.006) *
      (t < dur * 0.6 ? 1 : Math.exp(-(t - dur * 0.6) / 0.03))), 0.5);
  },

  tick: (out, c) => {
    const R = R_('tick', c);
    place(out, c, sumArr(tone(0.012, 2500, 0.003, 0.0005), scaleArr(filt(nz(0.004, R), 'hp', 3000, 0.7), 0.3)), 0.5);
  },

  blinkTick: (out, c) => place(out, c, tone(0.03, 3800, 0.008), 0.5),

  flashCharge: (out, c) => {
    const d = 0.9;
    place(out, c, sweep(d, 900, 2600, d, (t) => (0.08 + 0.92 * (t / d) ** 2) * 0.16 * Math.min(1, t / 0.02) * Math.min(1, (d - t) / 0.01)), 0.9);
  },

  shutter: (out, c) => {
    const R = R_('shutter', c);
    place(out, c, sumArr(filt(nz(0.01, R, (t) => Math.exp(-t / 0.0015)), 'hp', 3000, 0.7),
      ring(0.05, [[2800, 0.012, 0.3], [4500, 0.009, 0.2]])), 0.8);
  },

  flashPop: (out, c) => {
    const R = R_('flashPop', c);
    place(out, c, sumArr(sweep(0.25, 1200, 500, 0.08, (t) => ad(t, 0.002, 0.08)),
      scaleArr(filt(nz(0.4, R, (t) => Math.exp(-t / 0.1)), 'lp', 5000, 0.6), 0.35)), 0.8);
  },

  polaroidPrint: (out, c) => {
    const R = R_('polaroid', c), y = buf(1.1);
    const zz = filt(nz(0.8, R, (t) => smooth(t / 0.15) * (1 - smooth((t - 0.6) / 0.2))), 'bp', 2400, 2.5);
    for (let i = 0; i < zz.length; i++) zz[i] *= 0.4 + 0.6 * Math.abs(Math.sin(Math.PI * 38 * (i / SR)));
    mixAt(y, zz, 0, 0.6);
    for (const k of [0.8, 0.9, 1.0]) mixAt(y, filt(nz(0.05, R, (t) => Math.exp(-t / 0.02)), 'bp', 1400, 1.5), k, 0.5);
    place(out, c, y, 0.5);
  },

  leafRustle: (out, c) => {
    const R = R_('leaf', c), y = buf(0.9);
    for (let k = 0; k < 40; k++) {
      const L = 0.004 + 0.006 * R();
      const g = filt(nz(L, R, (t) => Math.sin((Math.PI * t) / L)), 'bp', 3500 + 2000 * R(), 1.5);
      mixAt(y, g, 0.85 * R(), 0.25 + 0.35 * R());
    }
    place(out, c, y, 0.6);
  },

  breeze: (out, c) => {
    const d = 1.8, R = R_('breeze', c);
    place(out, c, filt(nz(d, R, (t) => smooth(t / 0.6) * (1 - smooth((t - d + 0.9) / 0.9))), 'lp', 850, 0.6), 0.5);
  },

  magicSwell: (out, c) => place(out, c, fable(3.4, 523.25, (t) => 0.8 * smooth(t / 2.8) * (1 - smooth((t - 2.9) / 0.5)), 1), 0.6),

  shimmerBurst: (out, c) => {
    const y = buf(2.0);
    mixAt(y, fable(2.0, 1046.5, (t) => 0.9 * ad(t, 0.01, 0.6), 2), 0, 1);
    mixAt(y, sparkleY(), 0.02, 0.6);
    place(out, c, y, 0.8);
  },

  magicCrack: (out, c) => {
    const R = R_('magicCrack', c), y = buf(1.2);
    mixAt(y, crackY(R, 1.6), 0, 1.0);
    mixAt(y, filtSweep(nz(0.6, R, (t) => Math.exp(-t / 0.25)), 'bp', (t) => 800 * Math.pow(5000 / 800, Math.min(1, t / 0.5)), 1.0), 0, 0.22);
    mixAt(y, fable(1.2, 1568, (t) => 0.9 * ad(t, 0.004, 0.45), 3), 0, 0.25);
    place(out, c, y, 0.9);
  },

  pageTurn: (out, c) => {
    const R = R_('page', c), d = 0.55;
    const y = filt(nz(d, R, (t) => smooth(t / 0.12) * Math.exp(-Math.max(0, t - 0.12) / 0.14)), 'bp', 2400, 0.8);
    for (let i = 0; i < y.length; i++) { const t = i / SR; y[i] *= 0.6 + 0.4 * Math.sin(TAU * (13 + 5 * Math.sin(TAU * 3 * t)) * t); }
    place(out, c, y, 0.5);
  },

  voice,
};

// ---------- render -------------------------------------------------------------------------------
/** Zero the SFX bus between s[0] and s[1] (short 12 ms ramps): EV.silentBeat → EV.cheer. */
function gateRange(o, s0, s1, F = 0.012) {
  const i0 = Math.max(0, Math.floor((s0 - F) * o.sr)), i1 = Math.min(o.length, Math.ceil((s1 + F) * o.sr));
  for (let i = i0; i < i1; i++) {
    const t = i / o.sr;
    const g = t < s0 ? (s0 - t) / F : t >= s1 ? (t - s1) / F : 0;
    o.L[i] *= g; o.R[i] *= g;
  }
}

/** SFX bus: short natural release after SILENCE_AFTER, then nothing (at EV.blackout). */
function tailGate(o, t0, tau = 0.25, end = 1.4) {
  const i0 = Math.floor(t0 * o.sr), i1 = Math.min(o.length, Math.ceil((t0 + end) * o.sr));
  for (let i = i0; i < o.length; i++) {
    const g = i < i1 ? Math.exp(-(i / o.sr - t0) / tau) : 0;
    o.L[i] *= g; o.R[i] *= g;
  }
}

/** Renders the ambience bed (into out) and every cue (into a scratch bus, gated, then summed into out). */
export function renderSfx(out, { bed = true } = {}) {
  const scratch = { L: new Float32Array(out.length), R: new Float32Array(out.length), sr: out.sr, length: out.length };
  for (const c of CUES) {
    if (c.sfx === 'ambience') { if (bed) SFX.ambience(out, c); continue; }
    const fn = SFX[c.sfx];
    if (!fn) throw new Error(`renderSfx: no recipe for "${c.sfx}"`);
    fn(scratch, c);
  }
  gateRange(scratch, EV.silentBeat, EV.cheer);
  tailGate(scratch, SILENCE_AFTER);
  for (let i = 0; i < out.length; i++) { out.L[i] += SFX_TRIM * scratch.L[i]; out.R[i] += SFX_TRIM * scratch.R[i]; }
  return out;
}
