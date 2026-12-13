// audio/instruments.js — the voices. INSTRUMENTS[name](out, n) renders ONE note into a stereo buffer `out`
// (createStereo) at time n.t seconds. n = { t, midi, dur, vel = 0.8, pan = 0, opts = {} }.
// Every voice has a >= 2 ms attack and >= 15 ms release. Partials above 6 kHz are rolled off.
import { SR, midiToHz, addSignal, addStereo, noise, adsr, makeBiquad, karplusStrong, chorus, shapeEdges, Osc } from './dsp.js';

const TAU = Math.PI * 2;

// Per-voice output gain (calibrated so tonal voices sit at similar levels at vel 0.8).
const G = {
  musicbox: 0.53, celesta: 0.45, glock: 0.5, marimba: 0.8, uke: 1.0, harp: 1.0, pizz: 1.0,
  pad: 0.41, choir: 0.35, flute: 0.24, whistle: 0.22, bass: 0.27, fmbell: 0.24, shimmer: 0.87,
  kick: 0.64, brush: 0.5, clap: 1.6, snap: 0.68, shaker: 0.8, tambourine: 0.36,
};

const norm = (n) => ({
  t: n.t ?? 0, midi: n.midi ?? 60, dur: n.dur ?? 1, vel: n.vel ?? 0.8, pan: n.pan ?? 0, opts: n.opts ?? {},
});
const len = (sec) => Math.max(1, Math.round(sec * SR));
const emit = (out, n, mono, gain) => addSignal(out, n.t, mono, n.vel * gain, n.pan);
const finish = (y) => shapeEdges(y, SR, 2, 15);

// Sum of exponentially decaying sines. parts = [[ratio, amp, t60], ...] over base frequency.
function modal(base, parts, sec, phase = 0) {
  const y = new Float32Array(len(sec));
  for (const [r, a, t60] of parts) {
    const f = base * r;
    if (f >= 19000) continue;
    const amp = a * (f > 6000 ? (6000 / f) ** 2 : 1);
    const w = TAU * f / SR, k = 10 ** (-3 / (t60 * SR));
    let e = amp;
    for (let i = 0; i < y.length; i++) { y[i] += e * Math.sin(w * i + phase); e *= k; }
  }
  return y;
}

// Short bandpassed-noise transient added after the voice envelope (mallet / pick / beater).
function strike(y, seed, hz, q, t60, amp) {
  const nz = noise(seed), bp = makeBiquad('bp', hz, q), k = 10 ** (-3 / (t60 * SR));
  const lp = makeBiquad('lp', 9000, 0.707), lp2 = makeBiquad('lp', 9000, 0.707);
  const N = Math.min(y.length, Math.round(t60 * SR * 6));
  let e = amp;
  for (let i = 0; i < N; i++) { y[i] += e * lp2.process(lp.process(bp.process(nz()))); e *= k; }
}

// Body resonances (220/450/1000 Hz, Q 10) mixed in at `mix` (0.5 = -6 dB).
function body(y, mix) {
  const bands = [220, 450, 1000].map((f) => makeBiquad('bp', f, 10));
  for (let i = 0; i < y.length; i++) {
    const x = y[i];
    let s = 0;
    for (const b of bands) s += b.process(x);
    y[i] = x + mix * s;
  }
}

// Two-pole lowpass pair (about -24 dB at 12 kHz) for plucked voices and bells: keeps the top soft.
function warm(y, hz = 6000) {
  const a = makeBiquad('lp', hz, 0.707), b = makeBiquad('lp', hz, 0.707);
  for (let i = 0; i < y.length; i++) y[i] = b.process(a.process(y[i]));
}

// ---------- tuned percussion and bells ----------
function musicbox(out, n) {
  const f = midiToHz(n.midi);
  const y = modal(f, [[1, 1, 2.2], [2.998, 0.3, 0.9], [5.02, 0.11, 0.35], [8.4, 0.035, 0.15]], n.dur + 2.6);
  finish(y);
  strike(y, 11, 4200, 1.0, 0.004, 0.12);
  emit(out, n, y, G.musicbox);
}

function celesta(out, n) {
  const f = midiToHz(n.midi);
  const y = modal(f, [[1, 1, 2.0], [1.0007, 0.35, 1.8], [2, 0.3, 1.0], [3, 0.1, 0.5], [4, 0.04, 0.25], [4.02, 0.02, 0.25]], n.dur + 2.4);
  finish(y);
  strike(y, 12, 3000, 0.8, 0.003, 0.08);
  emit(out, n, y, G.celesta);
}

function glock(out, n) {
  const f = midiToHz(n.midi);
  const y = modal(f, [[1, 1, 1.8], [2.76, 0.45, 0.5], [5.40, 0.2, 0.2], [8.93, 0.08, 0.1]], n.dur + 1.9);
  finish(y);
  strike(y, 13, 5000, 1.5, 0.003, 0.1);
  emit(out, n, y, G.glock);
}

function marimba(out, n) {
  const f = midiToHz(n.midi);
  const y = modal(f, [[1, 1, 0.9], [1, 0.25, 0.5], [3.93, 0.35, 0.25], [9.2, 0.1, 0.1]], n.dur + 1.1);
  finish(y);
  strike(y, 14, 2200, 1.2, 0.008, 0.15);    // 8 ms bandpassed mallet click
  emit(out, n, y, G.marimba);
}

// FM bell (Chowning): carrier fc, modulator 1.4 fc, index 1 + 9 exp(-t/0.3), amplitude exp(-t/1.5).
function fmbell(out, n) {
  const fc = midiToHz(n.midi), ring = 3.5;
  const y = new Float32Array(len(n.dur + ring));
  const k = Math.min(1, Math.max(0.15, (6500 / fc - 1) / 14));   // keep sidebands under ~6.5 kHz
  const fm = 1.4 * fc, dC = fc / SR, dM = fm / SR;
  let pc = 0, pm = 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    const idx = (1 + 9 * Math.exp(-t / 0.3)) * k;
    y[i] = Math.exp(-t / 1.5) * Math.sin(TAU * pc + idx * Math.sin(TAU * pm));
    pc += dC; if (pc >= 1) pc -= 1;
    pm += dM; if (pm >= 1) pm -= 1;
  }
  warm(y, 7500);
  finish(y);
  const F = Math.round(0.8 * SR), s0 = y.length - F;   // gentle end so the long ring never gets cut
  for (let j = 0; j < F; j++) y[s0 + j] *= 0.5 + 0.5 * Math.cos(Math.PI * j / F);
  emit(out, n, y, G.fmbell);
}

// ---------- plucked strings (Karplus-Strong) ----------
function uke(out, n) {
  const mute = !!n.opts.mute;
  const decay = n.opts.decay ?? (mute ? 0.16 : 1.2);
  const ring = mute ? 0.2 : Math.min(decay * 0.9, 3.5);
  const y = karplusStrong(midiToHz(n.midi), n.dur + ring, {
    decay, brightness: n.opts.bright ?? (mute ? 0.35 : 0.7), pickPos: n.opts.pickPos ?? 0.15,
    seed: n.opts.seed ?? (n.midi * 7919 + 1),
  });
  body(y, mute ? 0.25 : 0.5);
  warm(y);
  finish(y);
  emit(out, n, y, G.uke);
}

function harp(out, n) {
  const decay = n.opts.decay ?? 3.0;
  const y = karplusStrong(midiToHz(n.midi), n.dur + Math.min(decay * 0.9, 3.5), {
    decay, brightness: n.opts.bright ?? 0.5, pickPos: 0.2, seed: n.midi * 104729 + 3,
  });
  body(y, 0.15);
  warm(y);
  finish(y);
  emit(out, n, y, G.harp);
}

function pizz(out, n) {
  const decay = n.opts.decay ?? 0.55;
  const y = karplusStrong(midiToHz(n.midi), n.dur + decay * 0.9, {
    decay, brightness: n.opts.bright ?? 0.12, pickPos: 0.12, seed: n.midi * 31 + 5,
  });
  body(y, 0.4);
  warm(y);
  finish(y);
  emit(out, n, y, G.pizz);
}

// ---------- sustained voices ----------
// Four detuned PolyBLEP saws -> lowpass -> slow ADSR -> stereo chorus.
function pad(out, n) {
  const f = midiToHz(n.midi), o = n.opts;
  const attack = o.attack ?? 0.9, release = o.release ?? 2.0, cutoff = o.cutoff ?? 1600;
  const env = adsr(n.dur, { attack, decay: 0.8, sustain: 0.85, release });
  const oscs = [-10, -3.5, 3.5, 10].map((c, k) => new Osc(f * 2 ** (c / 1200), 'saw', SR, (k * 0.23) % 1));
  const lp = makeBiquad('lp', cutoff, 0.8), lp2 = makeBiquad('lp', cutoff, 0.8);
  const mono = new Float32Array(env.length);
  for (let i = 0; i < env.length; i++) {
    let s = 0;
    for (const os of oscs) s += os.next();
    mono[i] = lp2.process(lp.process(s * 0.25)) * env[i];
  }
  const ch = chorus({ L: mono, R: mono, sr: SR, length: mono.length }, { rate: 0.45, depthMs: 4, baseMs: 18, mix: 0.5 });
  addStereo(out, n.t, ch.L, ch.R, n.vel * G.pad);
}

// Formant "ooh" choir: additive harmonics -> three bandpass formants (vowel) with vibrato and breath.
const VOWELS = { ooh: [300, 870, 2240], ah: [700, 1220, 2600], oh: [500, 900, 2400] };
function choir(out, n) {
  const f = midiToHz(n.midi), o = n.opts;
  const env = adsr(n.dur, { attack: o.attack ?? 0.35, decay: 0.6, sustain: 0.92, release: o.release ?? 0.9 });
  const K = Math.max(1, Math.min(40, Math.floor(3500 / f)));
  const fmt = (VOWELS[o.vowel ?? 'ooh'] ?? VOWELS.ooh).map((F) => makeBiquad('bp', F, 7));
  const gains = [1.0, 0.6, 0.25];
  const nz = noise(77), breathBp = makeBiquad('bp', 2300, 1.5);
  const y = new Float32Array(env.length);
  let ph = 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    const vib = 0.005 * Math.sin(TAU * 5.3 * t) * Math.min(1, Math.max(0, (t - 0.25) / 0.6));
    ph += f * (1 + vib) / SR;
    let s = 0;
    for (let k = 1; k <= K; k++) s += Math.sin(TAU * ph * k) / Math.pow(k, 1.5);
    let v = 0;
    for (let j = 0; j < 3; j++) v += gains[j] * fmt[j].process(s);
    v += 0.02 * breathBp.process(nz());
    y[i] = v * env[i];
  }
  warm(y, 7500);
  finish(y);
  emit(out, n, y, G.choir);
}

// Flute: sine + soft 2nd/3rd harmonics, delayed 5.2 Hz vibrato (+-0.6%), 2.5 kHz breath noise at -32 dB.
function flute(out, n) {
  const f = midiToHz(n.midi), o = n.opts;
  const env = adsr(n.dur, { attack: o.attack ?? 0.12, decay: 0.2, sustain: 0.92, release: 0.25 });
  const y = new Float32Array(env.length);
  const nz = noise(31), breath = makeBiquad('bp', 2500, 3);
  let ph = 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    const vib = 0.006 * Math.sin(TAU * 5.2 * t) * Math.min(1, t / 0.3);
    ph += f * (1 + vib) / SR;
    const s = Math.sin(TAU * ph) + 0.1 * Math.sin(2 * TAU * ph) + 0.03 * Math.sin(3 * TAU * ph);
    y[i] = (s + 0.03 * breath.process(nz())) * env[i];
  }
  emit(out, n, y, G.flute);
}

// Whistle: pure bright sine with a small 3rd, vibrato, air noise; opts.glideFrom (midi) slides into the note.
function whistle(out, n) {
  const fT = midiToHz(n.midi), o = n.opts;
  const fS = o.glideFrom != null ? midiToHz(o.glideFrom) : fT, gt = o.glideTime ?? 0.12;
  const env = adsr(n.dur, { attack: 0.03, decay: 0.1, sustain: 0.95, release: 0.12 });
  const y = new Float32Array(env.length);
  const nz = noise(41), air = makeBiquad('bp', 5000, 2);
  let ph = 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    const x = Math.min(1, t / gt), sm = x * x * (3 - 2 * x);
    const f = fS * Math.pow(fT / fS, sm);
    const vib = 0.008 * Math.sin(TAU * 5.6 * t) * Math.min(1, Math.max(0, (t - 0.3) / 0.4));
    ph += f * (1 + vib) / SR;
    const s = Math.sin(TAU * ph) + 0.06 * Math.sin(3 * TAU * ph);
    y[i] = (s + 0.02 * air.process(nz())) * env[i];
  }
  finish(y);
  emit(out, n, y, G.whistle);
}

// Round bass: triangle + sub sine, lowpass that closes from 900 to 400 Hz (a soft pluck).
function bass(out, n) {
  const f = midiToHz(n.midi);
  const env = adsr(n.dur, { attack: 0.008, decay: 0.3, sustain: 0.8, release: 0.12 });
  const tri = new Osc(f, 'tri'), lp = makeBiquad('lp', 900, 0.8);
  const y = new Float32Array(env.length);
  let ph = 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    if ((i & 31) === 0) lp.set('lp', 400 + 500 * Math.exp(-t / 0.06), 0.8);
    const s = 0.8 * tri.next() + 0.6 * Math.sin(TAU * ph);
    ph += f / SR; if (ph >= 1) ph -= 1;
    y[i] = lp.process(s) * env[i];
  }
  emit(out, n, y, G.bass);
}

// Shimmer (Fable): partials x{1,1.5,2,3,4}, slow detune drift, 4 Hz tremolo.
function shimmer(out, n) {
  const f = midiToHz(n.midi);
  const env = adsr(n.dur, { attack: 0.8, decay: 0.5, sustain: 0.85, release: 2.0 });
  const RAT = [1, 1.5, 2, 3, 4], AMP = [1, 0.35, 0.3, 0.15, 0.08];
  const roll = RAT.map((r, k) => { const fk = f * r; return AMP[k] * (fk > 6000 ? (6000 / fk) ** 2 : 1); });
  const ph = RAT.map(() => 0);
  const y = new Float32Array(env.length);
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    let s = 0;
    for (let k = 0; k < RAT.length; k++) {
      const fk = f * RAT[k] * (1 + 0.003 * Math.sin(TAU * (0.09 + 0.02 * k) * t + k));
      s += roll[k] * Math.sin(TAU * ph[k]);
      ph[k] = (ph[k] + fk / SR) % 1;
    }
    const trem = 1 - 0.15 * (0.5 + 0.5 * Math.sin(TAU * 4 * t));
    y[i] = s * 0.5 * trem * env[i];
  }
  emit(out, n, y, G.shimmer);
}

// ---------- drums and percussion ----------
// Soft round kick: sine sweep 120 -> 48 Hz (tau 25 ms), 0.35 s decay.
function kick(out, n) {
  const dur = 0.4, y = new Float32Array(len(dur));
  const tau = 0.025;
  let ph = 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    ph += (48 + 72 * Math.exp(-t / tau)) / SR;
    if (ph >= 1) ph -= 1;
    y[i] = Math.sin(TAU * ph) * Math.pow(10, -3 * t / 0.35);
  }
  finish(y);
  strike(y, 5, 1400, 0.7, 0.004, 0.08);
  emit(out, n, y, G.kick);
}

// Brush swish: bandpassed noise, sweeping 2.2 -> 4.8 kHz, sin^1.5 envelope over the note.
function brush(out, n) {
  const d = Math.max(n.dur, 0.25), y = new Float32Array(len(d + 0.1));
  const nz = noise(91), bp = makeBiquad('bp', 2200, 1.2);
  for (let i = 0; i < y.length; i++) {
    const t = i / SR, u = Math.min(1, t / d);
    if ((i & 31) === 0) bp.set('bp', 2200 + 2600 * u, 1.2);
    y[i] = bp.process(nz()) * Math.pow(Math.sin(Math.PI * u), 1.5);
  }
  warm(y, 8000);
  finish(y);
  emit(out, n, y, G.brush);
}

// Clap: three 8 ms noise bursts 8 ms apart, then a 0.22 s tail. Bandpassed at ~1.4 kHz.
function clap(out, n) {
  const y = new Float32Array(len(0.5)), nz = noise(17), bp = makeBiquad('bp', 1400, 0.9);
  const starts = [0, 0.008, 0.016], tail0 = 0.024;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR, x = bp.process(nz());
    let e = 0;
    for (const t0 of starts) {
      const u = t - t0;
      if (u >= 0 && u < 0.008) e += (u < 0.0008 ? u / 0.0008 : Math.exp(-(u - 0.0008) / 0.0035));
    }
    if (t >= tail0) e += 0.45 * Math.min(1, (t - tail0) / 0.002) * Math.pow(10, -3 * (t - tail0) / 0.22);
    y[i] = x * e;
  }
  warm(y, 9000);
  finish(y);
  emit(out, n, y, G.clap);
}

function snap(out, n) {
  const y = new Float32Array(len(0.15)), nz = noise(53), bp = makeBiquad('bp', 3200, 2.2);
  for (let i = 0; i < y.length; i++) {
    const t = i / SR, e = Math.min(1, t / 0.001) * Math.exp(-t / 0.02);
    y[i] = bp.process(nz()) * e + 0.25 * Math.sin(TAU * 1800 * t) * Math.exp(-t / 0.01) * Math.min(1, t / 0.001);
  }
  warm(y, 9000);
  finish(y);
  emit(out, n, y, G.snap);
}

// Shaker: 7 kHz highpass noise (lowpassed at 11 kHz to stay soft), 25 ms envelope.
function shaker(out, n) {
  const y = new Float32Array(len(0.12)), nz = noise(33);
  const hp = makeBiquad('hp', 7000, 0.707), lp = makeBiquad('lp', 11000, 0.707);
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    y[i] = lp.process(hp.process(nz())) * Math.min(1, t / 0.001) * Math.exp(-t / 0.025);
  }
  finish(y);
  emit(out, n, y, G.shaker);
}

// Tambourine jingle: inharmonic high partials over a 3.1 kHz base, plus highpassed noise and a strike.
function tambourine(out, n) {
  const y = modal(3100, [[1, 0.6, 0.12], [1.34, 0.5, 0.09], [1.71, 0.4, 0.08], [2.37, 0.25, 0.06], [2.86, 0.2, 0.05]], n.dur + 0.4);
  const nz = noise(61), hp = makeBiquad('hp', 6000, 0.707);
  for (let i = 0; i < y.length; i++) y[i] += 0.2 * hp.process(nz()) * Math.exp(-(i / SR) / 0.06);
  warm(y, 9000);
  finish(y);
  strike(y, 62, 5000, 1, 0.004, 0.1);
  emit(out, n, y, G.tambourine);
}

const RAW = {
  musicbox, celesta, glock, marimba, uke, harp, pizz, pad, choir, flute, whistle, bass, fmbell, shimmer,
  kick, brush, clap, snap, shaker, tambourine,
};

// Public API: INSTRUMENTS[name](out, { t, midi, dur, vel, pan, opts }).
export const INSTRUMENTS = Object.fromEntries(
  Object.entries(RAW).map(([name, fn]) => [name, (out, n) => fn(out, norm(n))]),
);
export const INSTRUMENT_NAMES = Object.keys(INSTRUMENTS);
