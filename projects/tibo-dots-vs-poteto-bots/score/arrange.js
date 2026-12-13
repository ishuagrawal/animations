// The score of THE LAST SPARK (v3, 168 s), written on the film's own clock (src/timeline.js): every
// gag lands on a CUE value, every texture change on a SECTIONS boundary. Nothing here hard-codes a
// time that exists in CUE; local offsets are musical (beats via SPB) or tiny sound-design offsets
// relative to a cue or a section start.
//
// Leitmotifs (score/theme.js):
//   THEME   — the world / the Spark (D yo): dawn, the waterfall climb, the sunset reprise
//   LAUREN  — playful yo hop (koto + celesta, left): her name card, the stroll, the comeback; each
//             "win" = her head double-time; each loss = a koto bending down
//   TIBO    — dotted swagger + cocky octave (shinobue over shamisen, right): his entrance, smug wins,
//             the reset fanfares, the conducting; a cheap kazoo version for the knockoff costume
//   NYAH    — her taunt (the crumb, passing him on the stairs)
//   RACE    — LAUREN then TIBO then THEME in the in-scale (battle colour), driving taiko
//   MUSE    — D Eb D → Ab (tritone) low brass + ōdaiko, doubled two octaves up by a detuned music box
//             (Muse is a plush toy); CHIP_IN its scuttle; redeemed in major on solo shakuhachi during the fall
//   TEMU    — the Temu sting: gong, pipa tremolo, guzheng sweeps, erhu + dizi in the D gong mode
//   UNION   — her leap in his rhythm (brass + strings) from the nod; cut one note short by the freeze
//   RESTORE — the union phrase completed in tutti on the bloom (the withheld D6 on the downbeat)
//
// Buses:  main  — the orchestra (ducked; gated at the cuts; low-passed by the drain and the collapse)
//         chip  — Muse's music box (joins main; bit-crushed on the reach and as it greys)
//         clear — the held shō of the empty beat, the collapse's shō + shakuhachi (not low-passed)
//         sfx   — sound design (short room)
import { SR, mtof, rng, Bus, mixInto, mixStereo, clamp, sum, scale, smooth } from './dsp.js';
import * as I0 from './inst.js';
import * as X from './sfx.js';
import * as F from './foley.js';
import { themeBars, toIn, scaleNotes, CH, HARM_YO, HARM_IN, CHIP_IN, LAUREN, LAUREN_HEAD, TIBO, NYAH, CLAWD, CLAWD_MAJOR, MUSE, MUSE_MAJOR, UNION, UNION_HARM, RESTORE, RESTORE_HARM, BOSS_HARM, gongNotes, TEMU_TUNE, inMode, stretch, shift, octave, until } from './theme.js';
import { flatCues } from './analyze.js';
import { SECTIONS, SEC, CUE, SPB, DUR, ringAt, SLAMS, sectionAt } from '../src/timeline.js';

// instrument calls tag their buffers with a family name (for the per-family level report)
const FAMILY = { koto: 'koto', shamisen: 'shamisen', harp: 'harp', windPhrase: 'winds', nagado: 'taiko', odaiko: 'taiko', shime: 'shime/ka', ka: 'shime/ka', pon: 'pon', hyoshigi: 'clack', tsuke: 'clack', bell: 'bells', rin: 'bells', celesta: 'bells', sho: 'sho', strings: 'strings', spicc: 'lowStr', horn: 'brass', trumpet: 'brass', lowBrass: 'brass', wahBone: 'brass', cymbal: 'cymbal/fx', cymbalSwell: 'cymbal/fx', riser: 'cymbal/fx', whoosh: 'cymbal/fx', pulse: 'chip', tri: 'chip', nesNoise: 'chip', erhu: 'erhu', dizi: 'dizi', gong: 'gong', pipaTrem: 'pipa', guzheng: 'guzheng', musicBox: 'chip' };
const I = Object.fromEntries(Object.entries(I0).map(([k, f]) => [k, typeof f !== 'function' ? f : (...a) => { const r = f(...a); if (r instanceof Float32Array) r.tag = FAMILY[k] ?? k; return r; }]));
export { SEC };
const bt = (b) => b * SPB; // beats → seconds
const BAR = 4 * SPB;
const range = (from, to, step) => { const out = []; for (let t = from; t <= to + 1e-6; t += step) out.push(+t.toFixed(4)); return out; };
const envMul = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; };
const YO = (lo, hi) => scaleNotes(lo, hi, 'yo');

export function arrange() {
  const N = Math.ceil((DUR + 3) * SR);
  const B = { main: new Bus(N), chip: new Bus(N), clear: new Bus(N), sfx: new Bus(N) };
  const send = { hall: new Bus(N), clear: new Bus(N), room: new Bus(N) };
  const duck = []; // [t, depthDb, attack, hold, release] on the music
  const hits = []; // [name, t] — the sound placed for each cue (for the report)
  const R = rng(2026);
  const cache = new Map();
  const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  // random-onset textures (birds, flower bells) keep out of every cue's detection window
  const CUE_T = flatCues(CUE).map(([, t]) => t);
  const busy = (t) => CUE_T.some((c) => t > c - 0.08 && t < c + 0.07 && Math.abs(t - c) > 0.003);

  // ---------- placement ----------
  const fadeEnd = (x) => { const n = Math.min(x.length, 480); if (Math.abs(x[x.length - 1]) > 1e-5) for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };
  // cut a buffer that starts at t so it ends by `end` (absolute), with a short fade
  const trunc = (sig, t, end, fade = 0.008) => {
    if (end == null) return sig;
    const n = Math.round((end - t) * SR);
    if (n >= sig.length) return sig;
    const out = sig.slice(0, Math.max(1, n)); out.tag = sig.tag;
    const f = Math.min(out.length, Math.round(fade * SR));
    for (let i = 0; i < f; i++) out[out.length - 1 - i] *= i / f;
    return out;
  };
  const energy = {};
  const account = (tag, sig, t, g) => {
    const row = (energy[tag] ??= new Float64Array(SECTIONS.length));
    const s0 = Math.round(t * SR);
    for (let j = 0; j < sig.length; j += 4) { const ti = (s0 + j) / SR; if (ti >= DUR) break; row[sectionAt(ti)] += sig[j] * sig[j] * g * g * 4; }
  };
  const M = (sig0, t, o = {}) => {
    if (o.until != null && o.until <= t) return;
    const sig = fadeEnd(trunc(sig0, t, o.until, o.cutFade));
    const bus = o.bus ?? 'main', g = o.gain ?? 1, p = o.pan ?? 0, rv = o.rev ?? 0.25;
    account(bus === 'chip' ? 'chip' : o.tag ?? sig.tag ?? 'other', sig, t, g);
    mixInto(B[bus], t, sig, p, g);
    if (rv > 0) mixInto(bus === 'clear' ? send.clear : send.hall, t, sig, p, g * rv);
  };
  const sfxSpans = [];
  const S = (sig0, t, o = {}) => {
    if (o.until != null && o.until <= t) return;
    const sig = fadeEnd(trunc(sig0, t, o.until, o.cutFade));
    sfxSpans.push([t, t + sig.length / SR]);
    const g = o.gain ?? 1, p = o.pan ?? 0;
    account('sfx', sig, t, g);
    mixInto(B.sfx, t, sig, p, g);
    if ((o.room ?? 0.15) > 0) mixInto(send.room, t, sig, p, g * (o.room ?? 0.15));
  };
  const S2 = ([L0, R0], t, o = {}) => {
    const L = fadeEnd(trunc(L0, t, o.until, o.cutFade)), Rr = fadeEnd(trunc(R0, t, o.until, o.cutFade));
    sfxSpans.push([t, t + L.length / SR]);
    mixStereo(B.sfx, t, L, Rr, o.gain ?? 1);
    if ((o.room ?? 0.1) > 0) mixStereo(send.room, t, L, Rr, (o.gain ?? 1) * (o.room ?? 0.1));
  };
  const M2 = ([L0, R0], t, o = {}) => { // stereo into the music (main or clear)
    const L = fadeEnd(trunc(L0, t, o.until)), Rr = fadeEnd(trunc(R0, t, o.until));
    const bus = o.bus ?? 'main', g = o.gain ?? 1;
    mixStereo(B[bus], t, L, Rr, g);
    if ((o.rev ?? 0.3) > 0) mixStereo(bus === 'clear' ? send.clear : send.hall, t, L, Rr, g * (o.rev ?? 0.3));
  };
  const cue = (name, t) => { hits.push([name, t]); return t; };

  // ---------- instruments in context ----------
  const PAN6 = [0.1, 0.25, -0.1, 0.3, -0.3, -0.45];
  function pad(chord, t, dur, o = {}) {
    if (dur <= 0.02) return;
    const v = Array.isArray(chord) ? chord : CH[chord];
    v.forEach((n, i) => {
      if (o.skip && o.skip.includes(i)) return;
      const sig = I.strings(n + (o.oct ?? 0), dur, { voices: i === 0 ? 3 : 4, a: o.a ?? 0.3, r: o.r ?? 0.5, bright: o.bright ?? 0.35, vib: i < 2 ? 6 : 10, trem: o.trem, tremRate: o.tremRate, expr: o.expr, bend: o.bend, body: i < 2 ? [180, 1400] : [290, 2600], seed: Math.round(t * 100) + i * 7 });
      M(sig, t, { pan: PAN6[i], gain: (o.gain ?? 0.06) * (i === 0 ? 1.25 : 1), rev: o.rev ?? 0.35, bus: o.bus, tag: 'strings', until: o.until });
    });
  }
  // a chord track [[beat, chord], ...] from t0 until beat `endBeat`
  function chordTrack(t0, track, endBeat, o = {}) {
    track.forEach(([b, c], k) => { const e = Math.min(endBeat, k + 1 < track.length ? track[k + 1][0] : endBeat); if (b < endBeat) pad(c, t0 + bt(b), bt(e - b), o); });
  }
  const chordAtTrack = (t0, track, t) => { let c = track[0][1]; for (const [b, ch] of track) if (t >= t0 + bt(b) - 1e-6) c = ch; return c; };
  function harmPads(t0, harm, from, to, o = {}) {
    for (let b = from; b < to; b++) {
      const [c1, c2] = harm[b % harm.length], tb = t0 + (b - from) * BAR;
      if (c1 === c2) pad(c1, tb, BAR, o);
      else { pad(c1, tb, BAR / 2, o); pad(c2, tb + BAR / 2, BAR / 2, o); }
    }
  }
  const chordAt = (harm, from, t0, t) => { const k = Math.floor((t - t0) / BAR + 1e-6), half = ((t - t0) % BAR) >= BAR / 2 - 1e-6 ? 1 : 0; const row = harm[(from + Math.max(0, k)) % harm.length]; return row[half]; };

  const kotoN = (midi, t, o = {}) => M(I.koto(midi, { oshide: o.oshide, oshideAt: o.oshideAt, scoop: o.scoop, bend: o.bend, bright: o.bright, seed: Math.round(t * 1000) % 997 }), t, { pan: o.pan ?? -0.3, gain: o.gain ?? 0.4, rev: o.rev ?? 0.3, bus: o.bus, tag: 'koto', until: o.until });
  const shamN = (midi, t, o = {}) => M(I.shamisen(midi, { bend: o.bend, mute: o.mute, vel: o.vel, sawari: o.sawari, seed: Math.round(t * 1000) % 991 }), t, { pan: o.pan ?? 0.3, gain: o.gain ?? 0.3, rev: o.rev ?? 0.22, bus: o.bus, tag: 'shamisen', until: o.until });
  const harpN = (midi, t, o = {}) => M(I.harp(midi, { seed: Math.round(t * 1000) % 983 }), t, { pan: o.pan ?? 0.3, gain: o.gain ?? 0.3, rev: o.rev ?? 0.4, bus: o.bus, tag: 'harp', until: o.until });
  const celN = (midi, t, o = {}) => M(I.celesta(midi, { sustain: o.sustain }), t, { pan: o.pan ?? -0.35, gain: o.gain ?? 0.2, rev: o.rev ?? 0.45, bus: o.bus, tag: 'bells', until: o.until });
  // a line of notes in beats, from t0 (fn = kotoN / shamN / harpN / celN)
  const line = (fn, t0, notes, o = {}) => notes.forEach(([b, , n, x], k) => { const t = t0 + bt(b); if (o.until != null && t >= o.until - 1e-6) return; if (o.avoid && k && busy(t)) return; fn(n + (o.oct ?? 0), t, { ...o, ...(x ?? {}), gain: (o.gain ?? 0.4) * (o.accent ? o.accent(k, b) : 1) }); });
  // wind phrase (shakuhachi / shinobue) from beat-notes
  function wind(t0, notes, o = {}) {
    let ns = notes;
    if (o.until != null) ns = until(notes, (o.until - t0) / SPB);
    if (!ns.length) return;
    const ph = ns.map(([b, l, n, x]) => [bt(b), bt(l) * (o.legato ?? 0.97), n + (o.oct ?? 0), x]);
    M(I.windPhrase(ph, { type: o.type, vib: o.vib, expr: o.expr, seed: Math.round(t0 * 10) }), t0, { pan: o.pan ?? 0, gain: o.gain ?? 0.3, rev: o.rev ?? 0.3, bus: o.bus, tag: o.type === 'fue' ? 'shinobue' : 'shakuhachi', until: o.until });
  }
  // legato string line (violins on a melody)
  function strLine(t0, notes, o = {}) {
    notes.forEach(([b, l, n]) => {
      const t = t0 + bt(b);
      if (o.until != null && t >= o.until - 1e-6) return;
      const sig = I.strings(n + (o.oct ?? 0), bt(l) * 0.98, { voices: 6, a: o.a ?? 0.04, r: 0.18, bright: o.bright ?? 0.55, vib: 12, bend: o.bend ? (u) => o.bend(t + u) : undefined, seed: Math.round(t * 100) });
      M(sig, t, { pan: o.pan ?? -0.35, gain: o.gain ?? 0.07, rev: o.rev ?? 0.35, bus: o.bus, tag: 'strings', until: o.until });
    });
  }
  function brassLine(fn, t0, notes, o = {}) {
    notes.forEach(([b, l, n]) => { const t = t0 + bt(b); if (o.until != null && t >= o.until - 1e-6) return; M(fn(n + (o.oct ?? 0), bt(l) * (o.legato ?? 0.92), { dyn: o.dyn ?? 1, expr: o.expr, glide: o.glide ? (u) => o.glide(t + u) : undefined }), t, { pan: o.pan ?? 0.15, gain: o.gain ?? 0.3, rev: o.rev ?? 0.35, bus: o.bus, tag: 'brass', until: o.until }); });
  }
  const brassChord = (fn, notes, t, dur, o = {}) => notes.forEach((n, i) => M(fn(n, dur, { dyn: o.dyn ?? 1, expr: o.expr, a: o.a, glide: o.glide, seed: Math.round(t * 100) + i }), t, { pan: (o.pan ?? 0.15) + (i - notes.length / 2) * 0.08, gain: o.gain ?? 0.22, rev: o.rev ?? 0.35, bus: o.bus, tag: 'brass', until: o.until }));
  // glissando through a pentatonic mode; the last note lands at t + len
  function gliss(fn, from, to, t, len, o = {}) {
    const ns = scaleNotes(Math.min(from, to), Math.max(from, to), o.mode ?? 'yo');
    if (to < from) ns.reverse();
    ns.forEach((n, k) => fn(n, t + (len * k) / Math.max(1, ns.length - 1), { pan: (o.pan ?? 0) + (k / ns.length - 0.5) * (o.spread ?? 0.5), gain: (o.gain ?? 0.25) * (0.75 + 0.25 * Math.sin(Math.PI * k / ns.length)), rev: o.rev ?? 0.4, bus: o.bus, until: o.until }));
  }
  // drums (cached variants)
  const DR = {
    nagado: (v) => I.nagado({ seed: 0.11 + v * 0.17, f0: 92 + v * 3 }),
    nagadoLo: (v) => I.nagado({ seed: 0.21 + v * 0.13, f0: 74 + v * 2, t60: 1.4 }),
    odaiko: (v) => I.odaiko({ seed: 0.31 + v * 0.11, f0: 50 + v * 2 }),
    shime: (v) => I.shime({ seed: 0.41 + v * 0.07, f0: 330 + v * 6 }),
    ka: (v) => I.ka({ seed: 0.51 + v * 0.09, f: 1650 + v * 60 }),
    pon: (v) => I.pon({ seed: 0.61 + v * 0.05 }),
    ponHi: (v) => I.pon({ seed: 0.66 + v * 0.05, f0: 430 }),
  };
  const DGAIN = { odaiko: 0.75, nagadoLo: 0.85 };
  const DPAN = { nagado: -0.1, nagadoLo: 0.12, odaiko: 0, shime: 0.28, ka: -0.15, pon: -0.05, ponHi: -0.05 };
  const drum = (kind, t, vel = 1, o = {}) => { if (o.until != null && t >= o.until - 1e-6) return; const v = o.v ?? Math.floor(R() * 3); M(memo(kind + v, () => DR[kind](v)), t, { pan: o.pan ?? DPAN[kind], gain: vel * (o.gain ?? 1) * 0.5 * (DGAIN[kind] ?? 1), rev: o.rev ?? 0.28, bus: o.bus, until: o.until, tag: kind === 'shime' || kind === 'ka' ? 'shime/ka' : kind.startsWith('pon') ? 'pon' : 'taiko' }); };
  // a drum roll: strokes accelerate from gap0 to gap1 and crescendo v0 → v1
  function roll(kind, t0, t1, o = {}) {
    let t = t0;
    while (t < t1 - 0.01) { const u = (t - t0) / (t1 - t0); drum(kind, t, (o.v0 ?? 0.2) + ((o.v1 ?? 1) - (o.v0 ?? 0.2)) * Math.pow(u, o.curve ?? 1.6), o); t += (o.gap0 ?? 0.11) + ((o.gap1 ?? 0.06) - (o.gap0 ?? 0.11)) * u; }
  }
  // race drums: shime 16ths, nagado pattern, ōdaiko on downbeats, ka backbeat
  const NAG_PAT = [[0, 1], [3, 0.7], [4, 0.9], [6, 0.65], [7, 0.8]]; // eighth index, vel
  function raceDrums(t0, t1, o = {}) {
    const lvl = o.lvl ?? 1;
    const sub = o.eighths ? 0.25 : 0.125;
    for (let t = t0; t < t1 - 1e-6; t += sub) {
      const k = Math.round((t - t0) / 0.125) % 4;
      drum('shime', t, lvl * (o.shime ?? 0.7) * [1, 0.35, 0.6, 0.4][o.eighths ? (k ? 2 : 0) : k], { until: o.until });
    }
    for (let tb = t0; tb < t1 - 1e-6; tb += BAR) {
      for (const [e, v] of NAG_PAT) { const t = tb + e * 0.25; if (t < t1 - 1e-6) drum(e % 2 ? 'nagadoLo' : 'nagado', t, lvl * v * (o.nag ?? 0.68), { until: o.until }); }
      for (const e of [2, 6]) { const t = tb + e * 0.25; if (t < t1 - 1e-6) drum('ka', t, lvl * 0.35, { until: o.until }); }
      if (o.odaiko) drum('odaiko', tb, lvl * 0.6, { until: o.until });
    }
  }
  // shamisen 8th ostinato from a bar pattern (array of 8 midi, or fn(bar) → array)
  function shamOst(t0, t1, pat, o = {}) {
    let bar = 0;
    for (let tb = t0; tb < t1 - 1e-6; tb += BAR, bar++) {
      const p = typeof pat === 'function' ? pat(bar, tb) : pat;
      p.forEach((n, e) => { const t = tb + e * 0.25; if (n && t < t1 - 1e-6) shamN(n, t, { gain: (o.gain ?? 0.34) * (e === 0 ? 1.2 : e % 2 ? 0.75 : 0.95), pan: o.pan ?? 0.22, mute: e % 2 ? 0.18 : 0.3, sawari: 0.5, until: o.until }); });
    }
  }
  // low-string spiccato 8ths on the root (octave bounce)
  function lowOst(t0, t1, rootAt, o = {}) {
    for (let t = t0, e = 0; t < t1 - 1e-6; t += 0.25, e++) {
      const r = rootAt(t);
      M(I.spicc(r + (e % 2 ? 12 : 0), { seed: e + Math.round(t0) }), t, { pan: 0.18, gain: (o.gain ?? 0.22) * (e % 4 === 0 ? 1.2 : 0.85), rev: 0.2, tag: 'lowStr', until: o.until });
    }
  }
  const rootOf = (c) => CH[c][0] + 12; // cello register root
  // chip voice
  function chipLine(t0, notes, o = {}) {
    notes.forEach(([b, l, n]) => { const t = t0 + bt(b); if (o.until != null && t >= o.until - 1e-6) return; M(I.pulse(n + (o.oct ?? 0), bt(l) * (o.legato ?? 0.9), { duty: o.duty ?? 0.25, decay: o.decay, vib: o.vib }), t, { bus: 'chip', pan: o.pan ?? 0, gain: o.gain ?? 0.35, rev: o.rev ?? 0.12, until: o.until }); });
  }
  // the walking groove (shamisen root · fifth · swung 8th; cello spiccato; koto "chin"; swung shime)
  const CELL = { D: [50, 57, 59], G: [43, 50, 52], A: [45, 52, 55], A7sus4: [45, 52, 55], Bm7: [47, 54, 57], Em7: [40, 47, 50] };
  function groove(t0, t1, chordFor, o = {}) {
    for (let t = t0; t < t1 - 1e-6; t += 2 * SPB) {
      const lvl = typeof o.lvl === 'function' ? o.lvl(t) : o.lvl ?? 1;
      const c = CELL[chordFor(t)];
      const sw2 = t + SPB + SPB * (2 / 3);
      shamN(c[0], t, { gain: 0.4 * lvl, pan: 0.15, mute: 0.4, until: o.until });
      if (t + SPB < t1 - 1e-6 && !busy(t + SPB)) shamN(c[1], t + SPB, { gain: 0.32 * lvl, pan: 0.15, mute: 0.2, until: o.until });
      if (sw2 < t1 - 1e-6 && !busy(sw2)) shamN(c[2], sw2, { gain: 0.27 * lvl, pan: 0.15, mute: 0.12, until: o.until });
      M(I.spicc(c[0] - 12, { dur: 0.2, seed: Math.round(t * 10) }), t, { pan: 0.1, gain: 0.15 * lvl, rev: 0.2, until: o.until });
      if (t + SPB < t1 - 1e-6 && !busy(t + SPB)) [c[1] + 12, c[2] + 12].forEach((n) => kotoN(n, t + SPB, { pan: -0.25, gain: 0.12 * lvl, until: o.until }));
      if (!busy(t + SPB * (2 / 3))) drum('shime', t + SPB * (2 / 3), 0.25 * lvl, { pan: 0.3, until: o.until });
      if (sw2 < t1 - 1e-6 && !busy(sw2)) drum('shime', sw2, 0.3 * lvl, { pan: 0.3, until: o.until });
      if (o.strut) { drum('nagado', t, 0.4 * lvl, { pan: 0.25, until: o.until }); }
    }
  }

  // ---------- the leitmotifs as gestures ----------
  // a winner's flourish: the motif's head double-time, a bell on the last note
  function winFlourish(who, t, o = {}) {
    if (who === 'lauren') {
      const ns = stretch(LAUREN_HEAD, 0.5);
      line(kotoN, t, ns, { gain: 0.36, pan: -0.35, bright: 0.85 });
      line(celN, t, ns, { gain: 0.12, pan: -0.4 });
      const last = t + bt(ns[ns.length - 1][0]);
      M(I.bell(mtof(98), { decay: 0.45 }), last, { pan: -0.35, gain: 0.3, rev: 0.45 });
    } else {
      const ns = stretch(TIBO, 0.5).map(([b, l, n], k, a) => [b, l, n, k === a.length - 1 ? { scoop: -180, accent: 0.8 } : undefined]);
      wind(t, ns, { type: 'fue', gain: 0.26, pan: 0.35, legato: 0.9 });
      line(shamN, t, octave(ns, -1).map(([b, l, n]) => [b, l, n]), { gain: 0.24, pan: 0.35, mute: 0.12 });
      const last = t + bt(ns[ns.length - 1][0]);
      [62, 69, 74].forEach((n, k) => shamN(n, last + k * 0.012, { pan: 0.3, gain: 0.2, mute: 0.12 }));
      drum('ka', last, 0.5, { pan: 0.3 });
    }
  }
  // a loser's comic deflation: Lauren's koto bends down, Tibo's shamisen sags into a muted trombone
  function deflate(who, t) {
    if (who === 'lauren') {
      kotoN(81, t, { pan: -0.35, gain: 0.42, bend: (u) => (u < 0.05 ? 0 : -320 * Math.min(1, (u - 0.05) / 0.45)) + 45 * Math.sin(u * 40) * Math.min(1, u / 0.1) });
      S(X.slideWhistle(0.45, (u) => 1400 * Math.pow(0.4, u)), t + 0.03, { pan: -0.35, gain: 0.12 });
    } else {
      shamN(69, t, { pan: 0.35, gain: 0.55, sawari: 0.85, bend: (u) => -170 * clamp((u - 0.04) / 0.2, 0, 1) });
      drum('ka', t, 0.6, { pan: 0.35, v: 1 });
      M(I.wahBone(52, 0.38, { glide: (u) => -380 * Math.pow(clamp(u / 0.38, 0, 1), 1.3), wah: (u) => 400 + 650 * Math.abs(Math.cos(u * 9)) }), t + 0.02, { pan: 0.35, gain: 0.4, rev: 0.2 });
    }
  }
  // every slam of the reset button. kind: 'reset' | 'spam' | 'swallowed' (gold, swallowed later)
  function slam(t, kind, o = {}) {
    const pan = o.pan ?? 0.3;
    const spam = kind === 'spam';
    // every press is a cartoon pop: a fat ka-CHUNK, a camera punch, a ↻ swoosh-chime sweeping up
    S(F.domePress({ vel: spam ? 0.9 : 1.15 }), t, { pan, gain: spam ? 0.55 : 0.72, room: 0.15 });
    S(F.punch({ vel: spam ? 0.5 : 0.9 }), t, { pan: 0, gain: 0.45, room: 0 });
    if (kind === 'reset' || spam) {
      const dur = spam ? 0.28 : 0.6;
      S2(F.pressSwoosh(dur, { n: spam ? 5 : 11, seed: t / 100, dir: 1, span: spam ? 0.6 : 1, oct: spam ? 12 : 0, at: t + 0.02, avoid: busy, notch: (x) => (busy(x) ? 0.2 : 1) }), t + 0.02, { gain: spam ? 0.5 : 0.85, room: 0.15 });
      if (!spam) { gliss(kotoN, 69, 86, t + 0.03, 0.25, { pan: -0.1, gain: 0.26 }); gliss(harpN, 74, 93, t + 0.03, 0.25, { pan: 0.25, gain: 0.2 }); }
      // one glass tick per light spent
      const spent = Math.max(1, ringAt(t - 1e-3) - ringAt(t + 1e-3));
      for (let k = 0; k < spent; k++) { const tt = t + 0.09 + k * 0.045; if (!busy(tt)) S(F.lampTick({ f: 5600 - 220 * k, seed: k * 0.071 }), tt, { pan: pan + 0.1 * Math.sin(k), gain: (spam ? 0.25 : 0.35) / Math.sqrt(1 + k * 0.4) }); }
    }
    duck.push([t, spam ? -3 : -6, 0.012, 0.04, 0.25]);
  }
  const flip = (t, o = {}) => S(F.flipCover({ vel: 1.15 }), t, { pan: o.pan ?? 0.3, gain: o.gain ?? 0.55, room: 0.12 });

  // music-box voice for Muse (rides the chip bus, so the grey's bit-crush breaks it like a broken toy)
  function mboxLine(t0, notes, o = {}) {
    notes.forEach(([b, l, n]) => { const t = t0 + bt(b); if (o.until != null && t >= o.until - 1e-6) return; M(I.musicBox(n + (o.oct ?? 0), { cents: o.cents ?? -18, vel: o.vel }), t, { bus: 'chip', pan: o.pan ?? 0.1, gain: o.gain ?? 0.4, rev: o.rev ?? 0.35, until: o.until }); });
  }
  const guzN = (midi, t, o = {}) => M(I.guzheng(midi, { oshide: o.oshide, oshideAt: o.oshideAt, bend: o.bend, seed: Math.round(t * 1000) % 977 }), t, { pan: o.pan ?? -0.2, gain: o.gain ?? 0.34, rev: o.rev ?? 0.35, tag: 'guzheng', until: o.until });

  // ================================================================= DAWN (0 – 7): koto + shakuhachi, shō, no drums
  {
    const t0 = SEC.dawn, t1 = SEC.lauren;
    M(I.sho([69, 71, 74, 76, 81], t1 + 1 - t0, { a: 2.4, r: 1.6 }), t0, { gain: 0.42, rev: 0.45, pan: 0.1 });
    pad([38, 45], t0 + 0.3, t1 - t0 - 0.3, { a: 1.8, r: 1.4, gain: 0.05, bright: 0.12 });
    S(X.air(t1 + 2 - t0, { seed: 0.12 }), t0, { pan: -0.4, gain: 0.35, room: 0 });
    S(X.air(t1 + 2 - t0, { seed: 0.58 }), t0 + 0.3, { pan: 0.45, gain: 0.32, room: 0 });
    S2(F.birdsong(t1 - t0 - 0.6, { seed: 3, gap: 1.2, at: t0 + 0.6, avoid: busy, vel: 0.8 }), t0 + 0.6, { gain: 0.45, room: 0.25 });
    S(F.glint({ m: 105 }), cue('sparkGlint', CUE.sparkGlint), { pan: 0.35, gain: 0.55, room: 0.3 });
    celN(98, CUE.sparkGlint, { pan: 0.3, gain: 0.18, rev: 0.6 });
    gliss(harpN, 62, 86, CUE.sunUp - 0.36, 0.36, { pan: 0.25, gain: 0.14 });
    M(I.rin(mtof(93), { dur: 3, vel: 0.8 }), cue('sunUp', CUE.sunUp), { pan: 0.3, gain: 0.5, rev: 0.6 });
    kotoN(74, CUE.sunUp, { pan: -0.15, gain: 0.32, bright: 0.85 });
    const tS = CUE.sunUp, endB = (t1 - tS) / SPB;
    const th = themeBars(0, 2);
    const notes = until([[0, 2, 74, { scoop: -90, accent: 1 }], ...th.slice(1).map(([b, l, n]) => [b + 1, l, n])], endB);
    wind(tS, notes, { gain: 0.32, pan: -0.15, rev: 0.45 });
    pad('D', tS, bt(5), { a: 1.0, gain: 0.045, bright: 0.2, skip: [0] });
    pad('G', tS + bt(5), bt(2), { a: 0.5, gain: 0.045, bright: 0.2, skip: [0] });
    pad('Em7', tS + bt(7), Math.max(0.1, t1 - tS - bt(7)), { a: 0.5, gain: 0.045, bright: 0.2, skip: [0] });
    [[0, [50, 57, 62, 64, 69]], [5, [43, 50, 55, 57, 59]], [7, [40, 47, 52, 55]]].forEach(([b, ns]) => ns.forEach((n, k) => kotoN(n, tS + bt(b) + k * 0.09, { pan: -0.3, gain: 0.2 })));
  }

  // ================================================================= LAUREN (7 – 13): her motif on the name card; the bots bask in the steam
  {
    const t0 = SEC.lauren, t1 = SEC.tibo;
    S(X.step({ vel: 0.8, seed: 0.2, felt: true }), cue('arriveRock', CUE.arriveRock), { pan: -0.3, gain: 0.55 });
    S(F.cloth(0.3, { seed: 4 }), CUE.arriveRock, { pan: -0.3, gain: 0.5 });
    kotoN(50, CUE.arriveRock, { pan: -0.2, gain: 0.36 }); harpN(38 + 12, CUE.arriveRock, { pan: -0.1, gain: 0.2 });
    S(X.steam(t1 + 0.5 - CUE.arriveRock, { vel: 1 }), CUE.arriveRock, { pan: -0.3, gain: 0.45, room: 0 });
    const tL = CUE.nameLauren - bt(0.5);
    line(kotoN, tL, LAUREN, { gain: 0.36, pan: -0.32, bright: 0.8 });
    line(celN, tL, LAUREN, { gain: 0.1, pan: -0.4 });
    drum('ka', tL, 0.5, { v: 1, pan: -0.2 });
    drum('pon', cue('nameLauren', CUE.nameLauren), 1.2, { v: 0 });
    [62, 69, 74, 76].forEach((n, k) => kotoN(n, CUE.nameLauren + k * 0.028, { pan: -0.25, gain: 0.24 }));
    pad('Gadd9', CUE.nameLauren, CUE.bask - CUE.nameLauren, { a: 0.5, gain: 0.04, bright: 0.22 });
    pad('D', CUE.bask, t1 + 0.2 - CUE.bask, { a: 0.4, gain: 0.042, bright: 0.25 });
    [50, 45].forEach((n, k) => kotoN(n, CUE.nameLauren + bt(2 * k + 2), { pan: 0, gain: 0.22 }));
    S(X.huff(), cue('huff', CUE.huff), { pan: -0.3, gain: 2.6 });
    S(F.sweep(0.35, 900, 2600, { seed: 0.4, peak: 0.15 }), CUE.huff + 0.01, { pan: -0.2, gain: 0.25 });
    // the bots bask in the warm steam: a contented harp/celesta drift up the yo scale and little sighs
    cue('bask', CUE.bask);
    S(F.warmHum(1.6, { seed: 7 }), CUE.bask, { pan: -0.3, gain: 0.3 });
    YO(74, 93).forEach((n, k) => { const t = CUE.bask + 0.12 + k * 0.16; if (!busy(t)) { harpN(n, t, { pan: -0.5 + k * 0.08, gain: 0.12 }); celN(n + 12, t, { pan: -0.5 + k * 0.08, gain: 0.05 }); } });
    [[0.5, 1300], [0.8, 1150], [1.15, 1250]].forEach(([d, f], k) => { const t = CUE.bask + d; if (!busy(t)) S(X.blip({ f, d: 0.12 }), t, { pan: -0.5 + 0.2 * k, gain: 0.14 }); });
    // she hears him coming: a curious koto ping
    kotoN(81, cue('hearSteps', CUE.hearSteps), { pan: 0.2, gain: 0.26, oshide: 100, oshideAt: 0.05, oshideDur: 0.08 });
  }

  // ================================================================= TIBO (13 – 19): the walking groove, his strut, the box, ta-da
  {
    const g0 = SEC.tibo, gEnd = CUE.tapeGrab;
    const PT = ['D', 'D', 'G', 'A7sus4'];
    const chordFor = (t) => PT[Math.floor((t - g0) / (2 * SPB) + 1e-6) % 4];
    groove(g0, gEnd, chordFor, { lvl: 1, strut: true });
    for (let t = g0; t < gEnd - 1e-6; t += 2 * SPB) pad(chordFor(t), t, Math.min(2 * SPB, gEnd - t), { gain: 0.03, bright: 0.25, a: 0.08, r: 0.15 });
    range(CUE.footsteps.from, CUE.footsteps.to, CUE.footsteps.step).forEach((t, k, a) => { cue('footstep' + k, t); S(X.step({ seed: 0.5 + k * 0.07, vel: k === a.length - 1 ? 1 : 0.85 }), t, { pan: 0.65 - 0.06 * k, gain: 0.52 }); });
    cue('tiboIn', CUE.tiboIn);
    const tiboA = TIBO.map(([b, l, n], k) => [b, l, n, k === TIBO.length - 1 ? { scoop: -200, accent: 0.9 } : n === 74 ? { grace: 2 } : undefined]);
    const tiboB = [[0, 0.75, 74], [0.75, 0.25, 76], [1, 0.5, 79], [1.5, 0.5, 81], [2, 0.75, 83], [2.75, 0.25, 81], [3, 1, 86, { accent: 0.8 }]];
    wind(CUE.tiboIn, [...tiboA, ...shift(tiboB, 4), ...shift(tiboA, 8)], { type: 'fue', gain: 0.26, pan: 0.3, legato: 0.86, until: CUE.boxDown - 0.05 });
    line(shamN, CUE.tiboIn, [...octave(TIBO, -1), ...shift(octave(tiboB, -1), 4), ...shift(octave(TIBO, -1), 8)].map(([b, l, n]) => [b, l, n]), { gain: 0.16, pan: 0.38, mute: 0.15, until: CUE.boxDown - 0.05 });
    // name card: "ta–pon!" + a shamisen strum + a horn "bwah"
    drum('ka', CUE.nameTibo - bt(0.5), 0.55, { v: 0, pan: 0.25 });
    drum('ponHi', cue('nameTibo', CUE.nameTibo), 1.2, { v: 1 });
    [62, 69, 74].forEach((n, k) => shamN(n, CUE.nameTibo + k * 0.022, { pan: 0.35, gain: 0.25, mute: 0.35 }));
    brassChord(I.horn, [57, 62, 66], CUE.nameTibo, 0.3, { gain: 0.16, dyn: 1.0, pan: 0.3 });
    // she hops off her rock
    cue('laurenHop', CUE.laurenHop);
    S(X.boing({ f0: 300, dur: 0.22, vel: 0.4 }), CUE.laurenHop, { pan: -0.35, gain: 0.22 }); S(X.step({ felt: true, seed: 0.33 }), CUE.laurenHop + 0.25, { pan: -0.35, gain: 0.35 });
    // the box comes down with a cardboard THUMP
    cue('boxDown', CUE.boxDown);
    S(F.chestThud(), CUE.boxDown, { pan: 0.25, gain: 0.5, room: 0.2 }); S(F.crumple({ vel: 0.5 }), CUE.boxDown + 0.01, { pan: 0.25, gain: 0.35 });
    drum('nagadoLo', CUE.boxDown, 0.55, { pan: 0.25 });
    // TA-DA: a brass fanfare, a cymbal, a sparkle
    cue('taDa', CUE.taDa);
    brassChord(I.trumpet, [74, 78, 81], CUE.taDa, 0.18, { gain: 0.2, dyn: 1.15, pan: 0.25 });
    brassChord(I.trumpet, [78, 81, 86], CUE.taDa + 0.2, 0.45, { gain: 0.2, dyn: 1.2, pan: 0.25 });
    brassChord(I.horn, [62, 66, 69], CUE.taDa + 0.2, 0.45, { gain: 0.16, dyn: 1.1, pan: 0.2 });
    M(I.cymbal({ vel: 0.35, decay: 0.5, len: 1.0, seed: 41 }), CUE.taDa + 0.2, { gain: 0.25 });
    S(F.glint({ m: 103 }), CUE.taDa + 0.22, { pan: 0.3, gain: 0.35, room: 0.25 });
    drum('odaiko', CUE.taDa + 0.2, 0.5);
  }

  // ================================================================= UNBOX (19 – 24.5): the tape, the shaking, the GONG — the Temu sting
  {
    // the tape: he grabs it (the groove stops on a breath) and rips it along the seam
    cue('tapeGrab', CUE.tapeGrab);
    shamN(81, CUE.tapeGrab, { pan: 0.3, gain: 0.2, mute: 0.3 });
    duck.push([CUE.tapeGrab + 0.02, -10, 0.03, CUE.gong - CUE.tapeGrab - 0.2, 0.05]);
    cue('tapeRip', CUE.tapeRip);
    S(X.zip({ d: 0.5, seed: 0.37 }), CUE.tapeRip, { pan: 0.25, gain: 0.55 });
    S(F.tear(), CUE.tapeRip + 0.02, { pan: 0.25, gain: 0.3 });
    // the box trembles: a cardboard rattle, the opera "luogu" roll accelerating into the gong — small gong +
    // woodblock (bangzi) + a rising pipa tremolo
    cue('shake', CUE.shake);
    S(X.rumble(CUE.gong - CUE.shake, { seed: 0.21 }), CUE.shake, { pan: 0.25, gain: 0.35 });
    for (let t = CUE.shake, k = 0; t < CUE.gong - 0.04; k++) { S(X.woodblock({ f: 1250 + 40 * k, vel: 0.5 + 0.05 * k }), t, { pan: 0.25, gain: 0.32 }); t += Math.max(0.045, 0.14 * Math.pow(0.82, k)); }
    M(I.pipaTrem(69, CUE.gong - CUE.shake, { swell: true, rate: 18 }), CUE.shake, { pan: -0.2, gain: 0.3, rev: 0.3, tag: 'pipa' });
    M(I.gong({ f0: 380, len: 0.6, vel: 0.5, sweep: 0.12, seed: 21 }), CUE.shake + 0.24, { pan: 0.3, gain: 0.3, rev: 0.25, tag: 'gong' });
    // GONG: the flaps burst — a great gong, a cymbal crash, a guzheng sweep down and up, the drum
    const tg = cue('gong', CUE.gong);
    M(I.gong({ f0: 88, len: 4.5, vel: 1.25, sweep: -0.025, seed: 515 }), tg, { gain: 0.6, rev: 0.4, tag: 'gong' });
    M(I.cymbal({ vel: 0.8, decay: 1.2, len: 2.5, seed: 52 }), tg, { gain: 0.32, rev: 0.3 });
    drum('odaiko', tg, 1.0); drum('nagado', tg, 0.8);
    S(F.rustle(0.5, { seed: 52, flex: 0.6 }), tg, { pan: 0.25, gain: 0.5 }); S2(X.fwoomp(), tg, { gain: 0.22, room: 0.05 });
    const gn = gongNotes(62, 98);
    gn.slice().reverse().forEach((n, k) => guzN(n, tg + 0.02 + k * 0.022, { pan: -0.3 + k * 0.03, gain: 0.2 }));
    gn.forEach((n, k) => guzN(n, tg + 0.36 + k * 0.018, { pan: 0.3 - k * 0.03, gain: 0.18 }));
    // the pops: each dot shoots out flat and puffs up — a bangzi clack, a felt FWOOMP, a guzheng pluck climbing
    const climb = gongNotes(74, 98);
    CUE.dotPops.forEach((t, k) => {
      cue('dotPop' + k, t);
      S(X.woodblock({ f: 1600 + 90 * k, vel: 0.9 }), t, { pan: 0.25 - 0.06 * k, gain: 0.4 });
      S(F.inflate(0.28), t + 0.17, { pan: 0.2 - 0.05 * k, gain: 0.4 });
      S(X.pop({ f0: 300 + 30 * k, seed: k * 0.11 }), t + 0.18, { pan: 0.2 - 0.05 * k, gain: 0.3 });
      guzN(climb[Math.min(climb.length - 1, k)], t, { pan: -0.2 + 0.05 * k, gain: 0.26 });
    });
    // the tune: erhu and dizi in D gong mode (an original wuxia flourish), pipa tremolo drones, a little drum
    const tt = CUE.dotPops[0];
    M(I.erhu(TEMU_TUNE.map(([b, l, n, x]) => [bt(b), bt(l), n, x ?? (b === 0 ? { scoop: -120 } : undefined)]), { seed: 19 }), tt, { pan: -0.15, gain: 0.2, rev: 0.32, tag: 'erhu', until: CUE.dotsPose + 0.05 });
    M(I.dizi(TEMU_TUNE.map(([b, l, n, x]) => [bt(b), bt(l) * 0.92, n + 12, x])), tt, { pan: 0.2, gain: 0.14, rev: 0.35, tag: 'dizi', until: CUE.dotsPose + 0.05 });
    M(I.pipaTrem(62, CUE.dotsPose - tt, { rate: 14 }), tt, { pan: -0.35, gain: 0.16, rev: 0.25, tag: 'pipa' });
    M(I.pipaTrem(69, CUE.dotsPose - tt, { rate: 13, seed: 9 }), tt, { pan: 0.35, gain: 0.13, rev: 0.25, tag: 'pipa' });
    for (let t = tt, e = 0; t < CUE.dotsPose - 1e-6; t += SPB, e++) { drum(e % 2 ? 'nagadoLo' : 'nagado', t, 0.4); if (e % 2) M(I.cymbal({ vel: 0.18, decay: 0.12, len: 0.3, seed: 60 + e }), t, { gain: 0.18, rev: 0.15 }); }
    pad('D', tt, CUE.dotsPose - tt, { gain: 0.03, bright: 0.35, a: 0.1, skip: [0] });
    // the group pose: CHANG! — the gong again, every instrument on D + A, a guzheng sweep up
    const tp = cue('dotsPose', CUE.dotsPose);
    M(I.gong({ f0: 92, len: 3.5, vel: 1.1, sweep: -0.02, seed: 616 }), tp, { gain: 0.5, rev: 0.4, tag: 'gong' });
    M(I.cymbal({ vel: 0.7, decay: 0.9, len: 2, seed: 61 }), tp, { gain: 0.3 });
    drum('odaiko', tp, 1.0); drum('ka', tp, 0.8);
    brassChord(I.horn, [50, 57, 62, 69], tp, 0.45, { gain: 0.2, dyn: 1.2, expr: (u) => Math.exp(-u / 0.25) });
    [62, 69, 74, 81].forEach((n, k) => guzN(n, tp + k * 0.012, { pan: -0.2 + 0.1 * k, gain: 0.26 }));
    M(I.erhu([[0, 0.45, 86, { scoop: -150, accent: 1 }]], { seed: 23 }), tp, { pan: -0.15, gain: 0.2, rev: 0.4, tag: 'erhu' });
  }

  // ================================================================= MOCK (24.5 – 32.5): the Temu jab; he doesn't flinch; the costume; the bump
  {
    // she cackles at the logo; her bots fall over laughing; the dots sulk
    const tl = cue('laughAt', CUE.laughAt);
    S(X.giggle({ f: 1650, n: 4 }), tl, { pan: -0.4, gain: 0.35 });
    [[0, 88], [0.12, 86], [0.24, 88], [0.36, 86], [0.5, 83]].forEach(([d, n]) => { if (!d || !busy(tl + d)) kotoN(n, tl + d, { pan: -0.4, gain: 0.26, bright: 0.9 }); });
    S2(F.botLaugh(1.6, { seed: 24 }), tl + 0.1, { gain: 0.8, room: 0.15 });
    S(F.sadWobble(0.8, { f: 520 }), tl + 0.25, { pan: 0.3, gain: 0.22 });
    // unfazed: he folds his arms — a sly shamisen + shō
    const ts = cue('unfazed', CUE.unfazed);
    line(shamN, ts + 0.05, [[0, 0.5, 69], [0.5, 0.25, 71], [0.75, 0.25, 69], [1, 1, 74]], { gain: 0.24, pan: 0.3, mute: 0.12 });
    M(I.sho([74, 78, 81], 1.2, { a: 0.3, r: 0.5 }), ts + 0.2, { gain: 0.32, rev: 0.4, pan: 0.25 });
    // her laugh dies on the spot
    const tq = cue('laughStop', CUE.laughStop);
    S(F.sweep(0.18, 2600, 500, { seed: 0.62, peak: 0.02, q: 2 }), tq, { pan: -0.35, gain: 0.3 });
    deflate('lauren', tq + 0.02);
    S(F.angerPop(), tq + 0.15, { pan: -0.35, gain: 0.3 });
    // the walking groove creeps back for the costume
    const g0 = CUE.scrapGrab, gEnd = CUE.bump;
    const PK = ['D', 'G', 'A', 'D'];
    const chordFor = (t) => PK[Math.floor((t - g0) / (2 * SPB) + 1e-6) % 4];
    groove(g0, gEnd, chordFor, { lvl: (t) => 0.7 + 0.2 * clamp((t - g0) / 2, 0, 1) });
    for (let t = g0; t < gEnd - 1e-6; t += 2 * SPB) pad(chordFor(t), t, Math.min(2 * SPB, gEnd - t), { gain: 0.028, bright: 0.25, a: 0.08, r: 0.15 });
    // poteto grabs the torn flap; scurries behind the rock
    cue('scrapGrab', CUE.scrapGrab);
    S(X.boing({ f0: 230, dur: 0.25, vel: 0.5 }), CUE.scrapGrab, { pan: -0.2, gain: 0.25 }); S(F.rustle(0.3, { seed: 27 }), CUE.scrapGrab + 0.35, { pan: -0.2, gain: 0.4 });
    S(X.scramble(0.75, { seed: 6 }), cue('scurry', CUE.scurry), { pan: -0.45, gain: 0.5 });
    gliss(kotoN, 86, 62, CUE.scurry + 0.1, 0.35, { pan: -0.5, gain: 0.16 });
    // the costume: a cardboard pop-up + the knockoff's cheap kazoo fanfare and a tin crash
    S(F.rustle(0.7, { seed: 17 }), cue('costume', CUE.costume), { pan: -0.3, gain: 0.7 });
    S(F.kazoo(74, 0.1, { cents: -30 }), CUE.costume, { pan: -0.3, gain: 0.4, room: 0.2 });
    S(F.kazoo(81, 0.32, { cents: -45, droop: true }), CUE.costume + 0.125, { pan: -0.3, gain: 0.4, room: 0.2 });
    M(I.cymbal({ vel: 0.25, decay: 0.25, len: 0.6, seed: 31 }), CUE.costume, { gain: 0.35, rev: 0.2, pan: -0.3 });
    const WAD = [74, 69, 71, 74];
    CUE.waddle.forEach((t, k) => {
      cue('waddle' + k, t);
      S(F.squeak({ f: k % 2 ? 1150 : 1420, seed: 0.3 + k * 0.1 }), t, { pan: -0.3 + (k % 2 ? 0.06 : -0.06), gain: 0.45 });
      S(X.step({ felt: true, seed: 0.3 + k * 0.1 }), t, { pan: -0.3, gain: 0.3 });
      S(F.kazoo(WAD[k], k === 3 ? 0.45 : 0.18, { cents: -20 - 15 * (k % 2), droop: k === 3, seed: 0.1 * k }), t, { pan: -0.3, gain: 0.3, room: 0.2 });
      M(I.lowBrass(k % 2 ? 33 : 38, 0.16, { a: 0.02, r: 0.08, dyn: 0.7 }), t, { pan: -0.3, gain: 0.45, rev: 0.2 });
    });
    S2(F.botLaugh(1.3, { seed: 7 }), cue('laughBots', CUE.laughBots), { gain: 0.9, room: 0.15 });
    S(X.thump({ vel: 0.4 }), CUE.laughBots, { pan: -0.45, gain: 0.3 });
    cue('giggle', CUE.giggle);
    const hee = [[0, 0.06, 88], [0.1, 0.06, 86]];
    M(I.windPhrase(hee.map(([a, d, n]) => [a, d, n, { accent: 0.5 }]), { type: 'fue', seed: 188 }), CUE.giggle, { pan: -0.4, gain: 0.26, rev: 0.3, tag: 'shinobue' });
    hee.forEach(([a, , n]) => kotoN(n, CUE.giggle + a, { pan: -0.4, gain: 0.3, bright: 0.9 }));
    S(X.giggle({ f: 1700, n: 2 }), CUE.giggle, { pan: -0.4, gain: 0.25 });
    // the walk-back: tiptoe pizzicato stepping backwards… into Alfred
    cue('walkBack', CUE.walkBack);
    [74, 71, 69, 67, 64, 62].forEach((n, k) => { const t = CUE.walkBack + k * 0.17; if (!busy(t)) M(I.spicc(n, { dur: 0.08, bright: 0.7, seed: 90 + k }), t, { pan: -0.2 + 0.05 * k, gain: 0.22, rev: 0.2 }); });
    S(F.bump(), cue('bump', CUE.bump), { pan: 0, gain: 0.85, room: 0.15 });
    [62, 69, 74].forEach((n, k) => shamN(n, CUE.bump + k * 0.01, { pan: 0.2, gain: 0.3, mute: 0.08 }));
    drum('shime', CUE.bump, 0.8); drum('ka', CUE.bump, 0.7);
    duck.push([CUE.bump + 0.1, -26, 0.08, CUE.faceOff - CUE.bump - 0.22, 0.03]);
    cue('faceOff', CUE.faceOff);
    M(I.tsuke({ vel: 1.0 }), CUE.faceOff, { gain: 0.55, rev: 0.3 });
    S(X.zip({ d: 0.08, seed: 0.21 }), CUE.faceOff, { pan: -0.4, gain: 0.22 }); S(X.zip({ d: 0.08, seed: 0.71 }), CUE.faceOff + 0.03, { pan: 0.4, gain: 0.22 });
    pad([38, 50], CUE.faceOff, CUE.glare + 0.2 - CUE.faceOff, { trem: true, a: 0.5, r: 0.2, gain: 0.04, bright: 0.2 });
  }

  // ================================================================= BRAWL (32.5 – 41.5): ROUND 1 — the knockoff brawl; she wins
  {
    // the stand-off: lightning crackles between their eyes; a tsuke on the glare, taiko stand-off rolls
    cue('glare', CUE.glare);
    S(F.crackle(CUE.pounce - CUE.glare, { seed: 26, at: CUE.glare, avoid: busy }), CUE.glare, { pan: 0, gain: 0.42, room: 0.1 });
    M(I.tsuke({ vel: 0.9, seed: 0.27 }), CUE.glare, { gain: 0.5, rev: 0.3 });
    drum('odaiko', CUE.glare, 0.6);
    roll('nagado', CUE.glare + bt(0.5), CUE.circling - 0.06, { v0: 0.12, v1: 0.5, gap0: 0.2, gap1: 0.07 });
    const sd = CUE.pounce - CUE.glare;
    pad([38, 51], CUE.glare, sd, { trem: true, tremRate: 15, a: 0.15, r: 0.08, gain: 0.045, bright: 0.35, expr: (u) => 0.4 + 0.6 * u / sd });
    M(I.strings(87, sd, { trem: true, tremRate: 17, a: 0.2, r: 0.08, voices: 4, bright: 0.5, expr: (u) => 0.3 + 0.7 * u / sd }), CUE.glare, { pan: -0.3, gain: 0.04, rev: 0.3, tag: 'strings' });
    // circling: a sneaky cat-and-mouse step (low pizz + shamisen on D–E♭), sidesteps
    cue('circling', CUE.circling);
    const sneak = [50, 51, 50, 45, 50, 51, 55, 51];
    for (let t = CUE.circling, e = 0; t < CUE.pounce - 0.08; t += 0.25, e++) {
      M(I.spicc(sneak[e % 8], { dur: 0.08, seed: e }), t, { pan: 0.05, gain: e === 0 ? 0.35 : 0.22, rev: 0.2 });
      shamN(sneak[e % 8] + 12, t, { pan: e % 2 ? 0.3 : -0.3, gain: e === 0 ? 0.3 : 0.18, mute: 0.06 });
      if (e % 2) S(X.step({ felt: true, seed: 0.2 + e * 0.1, vel: 0.5 }), t, { pan: e % 4 === 1 ? -0.3 : 0.3, gain: 0.25 });
    }
    drum('ka', CUE.circling, 0.55);
    // the pounce: a shinobue "hyah!", a ka, a whoosh into the cloud
    cue('pounce', CUE.pounce);
    drum('ka', CUE.pounce, 0.9); drum('nagado', CUE.pounce, 0.6);
    M(I.windPhrase([[0, 0.16, 88, { scoop: -500, accent: 1 }]], { type: 'fue', seed: 287 }), CUE.pounce, { pan: 0, gain: 0.3, rev: 0.25, tag: 'shinobue' });
    S(I.whoosh(CUE.brawlFrom - CUE.pounce + 0.05, { f0: 500, f1: 4500, peak: 0.85, rise: 1.5, seed: 0.28 }), CUE.pounce, { gain: 0.4 });
    // the fight cloud: a scrappy chase groove inside it, a POW (and a gag) on every hit
    const b0 = CUE.brawlFrom, b1 = CUE.brawlTo;
    cue('brawlFrom', b0);
    S2(F.scuffle(b1 - b0 + 0.3, { seed: 29, at: b0, avoid: busy }), b0, { gain: 0.75, room: 0.1 });
    S(F.pow({ seed: 0.21, f: 80 }), b0, { gain: 0.55 }); drum('odaiko', b0, 0.8); M(I.tsuke({ vel: 0.8, seed: 0.9 }), b0, { gain: 0.4, rev: 0.25 });
    const chase = [62, 63, 62, 57, 62, 63, 67, 63];
    for (let t = b0, e = 0; t < b1 - 1e-6; t += 0.125, e++) {
      if (!busy(t)) drum('shime', t, e % 4 === 0 ? 0.45 : 0.25);
      if (e % 2 === 0 && !busy(t)) shamN(chase[(e / 2) % 8], t, { pan: 0.2, gain: 0.24, mute: 0.12, sawari: 0.6 });
      if (e % 4 === 0) { drum('nagado', t, 0.45); M(I.spicc(e % 8 ? 45 : 38, { dur: 0.1, seed: e }), t, { pan: 0.1, gain: 0.25, rev: 0.15 }); }
    }
    // the rivals' heads trade blows in the cloud (hers in koto, his on shinobue), in the battle mode
    line(kotoN, b0 + bt(0.5), stretch(inMode(LAUREN_HEAD), 0.5), { gain: 0.22, pan: -0.35, until: b1 });
    wind(b0 + bt(2), stretch(inMode(TIBO), 0.5), { type: 'fue', gain: 0.2, pan: 0.35, until: b1 });
    line(kotoN, b0 + bt(4), stretch(inMode(LAUREN_HEAD), 0.5), { gain: 0.22, pan: -0.35, until: b1 });
    pad('Dm', b0, b1 - b0, { trem: true, tremRate: 16, a: 0.05, r: 0.1, gain: 0.04, bright: 0.5 });
    const GAGS = [
      (t) => S(X.boing({ f0: 190, dur: 0.4, vel: 0.6 }), t, { pan: -0.2, gain: 0.3 }),
      (t) => S(F.rustle(0.25, { seed: 5, flex: 0.5 }), t, { pan: 0.25, gain: 0.45 }),
      (t) => S(X.slideWhistle(0.25, (u) => 700 * Math.pow(3, u)), t + 0.01, { pan: 0.1, gain: 0.12 }),
      (t) => S(X.woodblock({ f: 900, vel: 0.8 }), t, { pan: -0.25, gain: 0.4 }),
      (t) => S(F.squeak({ f: 1250, seed: 0.6 }), t, { pan: 0.3, gain: 0.35 }),
      (t) => S(X.slideWhistle(0.3, (u) => 1500 * Math.pow(0.35, u)), t + 0.01, { pan: -0.1, gain: 0.12 }),
      (t) => M(I.cymbal({ vel: 0.35, decay: 0.3, len: 0.6, seed: 71 }), t, { gain: 0.3, rev: 0.2 }),
    ];
    CUE.brawlHits.forEach((t, k) => {
      cue('brawlHit' + k, t);
      S(F.pow({ seed: 0.3 + 0.07 * k, f: 80 + 12 * (k % 3) }), t, { pan: [-0.3, 0.3, 0, -0.2, 0.25, -0.1, 0.15][k % 7], gain: 0.6 });
      M(I.tsuke({ vel: 0.55, seed: 0.1 + 0.1 * k }), t, { gain: 0.3, rev: 0.2 });
      brassChord(I.horn, k % 2 ? [57, 63] : [50, 56], t, 0.12, { gain: 0.14, dyn: 1.1, a: 0.008 });
      GAGS[k % GAGS.length](t);
    });
    // the cloud clears: the band drops out on a held breath; dust settles
    cue('clear', CUE.clear);
    drum('shime', CUE.clear, 0.6); drum('ka', CUE.clear, 0.5);
    S(F.sweep(0.9, 2200, 300, { seed: 0.31, peak: 0.04, rise: 0.5 }), CUE.clear, { gain: 0.35 });
    S(F.dustPuff({ seed: 0.6 }), CUE.clear + 0.2 + 0.001, { gain: 0.4, pan: 0 });
    M(I.strings(81, CUE.reveal - CUE.clear, { trem: true, tremRate: 14, a: 0.08, r: 0.05, voices: 4, bright: 0.4 }), CUE.clear, { pan: -0.2, gain: 0.05, rev: 0.3, tag: 'strings' });
    // the reveal: a stinger (tsuke + "ta-da"), Alfred's dizzy wobble
    cue('reveal', CUE.reveal);
    M(I.tsuke({ vel: 1.0, seed: 0.42 }), CUE.reveal, { gain: 0.5, rev: 0.3 });
    [62, 69, 74, 81].forEach((n, k) => kotoN(n, CUE.reveal + k * 0.014, { pan: -0.3, gain: 0.3 }));
    [74, 81, 86].forEach((n, k) => harpN(n, CUE.reveal + k * 0.014, { pan: 0.2, gain: 0.18 }));
    S(F.sadWobble(0.9, { f: 700 }), CUE.reveal + 0.12, { pan: 0.25, gain: 0.25 });
    // the bot's victory hops: a springy take-off, the landings
    cue('victory', CUE.victory);
    S(X.boing({ f0: 260, dur: 0.3, vel: 0.7 }), CUE.victory, { pan: -0.15, gain: 0.32 }); kotoN(86, CUE.victory, { pan: -0.2, gain: 0.3, bright: 0.9 });
    [0.4, 0.8].forEach((d) => { const t = CUE.victory + d; if (!busy(t)) S(F.plushHop({ f: 640, seed: d }), t, { pan: -0.15, gain: 0.35 }); });
    // she cackles and points — her bots cheer — he facepalms (the "wah") — her win flourish
    cue('laughPoint', CUE.laughPoint);
    M(I.bell(mtof(98), { decay: 0.4 }), CUE.laughPoint, { pan: -0.35, gain: 0.35, rev: 0.4 });
    drum('ka', CUE.laughPoint, 0.55, { pan: -0.3 });
    { const g = [[0, 0.05, 88], [0.08, 0.05, 86]]; g.forEach(([a, , n]) => { if (!busy(CUE.laughPoint + a) || a === 0) kotoN(n, CUE.laughPoint + a, { pan: -0.4, gain: 0.28, bright: 0.9 }); }); }
    S2(F.cheer(0.7, { seed: 3, pan: 0.25, f: 1050, spread: 0.03 }), CUE.laughPoint, { gain: 0.6 });
    cue('facepalm', CUE.facepalm);
    S(F.slap(), CUE.facepalm, { pan: 0.35, gain: 0.6 });
    deflate('tibo', CUE.facepalm);
    winFlourish('lauren', CUE.facepalm + bt(0.5));
    // the costume rags fly off (interact.js: reveal + 1.2 s)
    S(F.rustle(0.35, { seed: 33, flex: 0.3 }), CUE.reveal + 1.2, { pan: -0.2, gain: 0.35 });
    // Alfred pops back into shape
    cue('reinflate', CUE.reinflate);
    S(X.pop({ f0: 380, seed: 0.34 }), CUE.reinflate, { pan: 0.3, gain: 0.55 }); S(F.inflate(0.3), CUE.reinflate, { pan: 0.3, gain: 0.35 });
    S(X.boing({ f0: 160, dur: 0.45, vel: 0.6 }), CUE.reinflate + 0.02, { pan: 0.3, gain: 0.3 }); S(F.dustPuff({ seed: 0.7 }), CUE.reinflate, { pan: 0.3, gain: 0.3 });
    shamN(62, CUE.reinflate, { pan: 0.35, gain: 0.3, mute: 0.2, bend: (u) => 200 * clamp(u / 0.12, 0, 1) });
    pad([38, 50], CUE.reinflate + 0.2, SEC.windup - CUE.reinflate, { a: 0.4, r: 0.3, gain: 0.03, bright: 0.2 });
  }

  // ================================================================= WINDUP (41.5 – 45.5): the riser into GO
  {
    const t0 = cue('lookUp', CUE.lookUp), dur = CUE.go - t0;
    kotoN(86, t0, { pan: -0.2, gain: 0.3 }); kotoN(93, t0 + 0.02, { pan: 0.2, gain: 0.22 }); drum('ka', t0, 0.5, { v: 1 });
    S(F.glint({ m: 107 }), cue('glint', CUE.glint), { pan: 0.1, gain: 0.5, room: 0.3 });
    M(I.rin(mtof(98), { dur: 2.5, vel: 0.8 }), CUE.glint, { pan: 0.1, gain: 0.35, rev: 0.6 });
    pad([86, 93], t0, dur, { a: 0.8, gain: 0.022, bright: 0.1 });
    pad('Dtense', t0, dur, { trem: true, tremRate: 16, a: 0.3, r: 0.1, gain: 0.07, bright: 0.5, expr: (t) => 0.25 + 0.75 * Math.pow(t / dur, 1.6) });
    roll('nagado', t0 + bt(1), CUE.go - 0.12, { v0: 0.12, v1: 0.7, gap0: 0.25, gap1: 0.0625, curve: 1.8 });
    roll('shime', CUE.crouch, CUE.go - 0.12, { v0: 0.3, v1: 0.75, gap0: 0.0625, gap1: 0.0625 });
    {
      const tr = [];
      for (let b = 0, k = 0; bt(b) < CUE.go - 0.12 - t0; b += 0.125, k++) { const hi = t0 + bt(b) >= CUE.crouch; tr.push([b, 0.125, hi ? (k % 2 ? 87 : 86) : (k % 2 ? 82 : 81)]); }
      M(I.windPhrase(tr.map(([b, l, n]) => [bt(b), bt(l), n]), { type: 'fue', expr: (t) => 0.25 + 0.75 * Math.pow(clamp(t / dur, 0, 1), 1.5), seed: 215 }), t0 + bt(1), { pan: 0.1, gain: 0.24, rev: 0.3, tag: 'shinobue', until: CUE.go - 0.1 });
    }
    duck.push([CUE.go - 0.1, -7, 0.03, 0.095, 0.004]); // the breath before GO
    M(I.cymbalSwell(CUE.go - t0 - 0.5, { vel: 0.8 }), t0 + 0.5, { gain: 0.42, rev: 0.3 });
    M(I.riser(CUE.go - t0, { f0: 200, f1: 6000, vel: 0.4 }), t0, { gain: 0.38, rev: 0.3 });
    cue('crouch', CUE.crouch);
    drum('ka', CUE.crouch, 0.9); drum('odaiko', CUE.crouch, 0.5);
    M(I.spicc(38, { dur: 0.25 }), CUE.crouch, { gain: 0.5 });
    S(X.step({ seed: 0.81, vel: 0.5 }), CUE.crouch, { pan: -0.3, gain: 0.35 }); S(X.step({ seed: 0.86, vel: 0.5 }), CUE.crouch + 0.03, { pan: 0.3, gain: 0.35 });
    cue('go', CUE.go);
    S(I.whoosh(0.5, { f0: 400, f1: 6000, peak: 0.72, rise: 2.5, seed: 0.3 }), CUE.go - 0.36, { gain: 0.55 });
    S(F.dustPuff({ seed: 0.53 }), CUE.go, { pan: -0.3, gain: 0.3 }); S(F.dustPuff({ seed: 0.59 }), CUE.go, { pan: 0.3, gain: 0.3 });
    drum('odaiko', CUE.go, 0.9, { v: 0 });
    M(I.cymbal({ vel: 0.7, decay: 1.6, len: 3 }), CUE.go, { gain: 0.32, rev: 0.3 });
    brassChord(I.horn, [50, 57, 62], CUE.go, 0.35, { gain: 0.25, dyn: 1.2 });
    brassChord(I.trumpet, [69, 74], CUE.go, 0.35, { gain: 0.2, dyn: 1.2 });
  }

  // ================================================================= RACE (45.5 – 53.5): "slow morning" → "Day 1: 50% faster"
  const RACE_MEL = [...inMode(LAUREN), ...shift(inMode(TIBO), 4), ...shift(themeBars(2, 3, { mode: 'in' }), 8), ...shift(themeBars(3, 4, { mode: 'in' }), 12)];
  {
    const t0 = SEC.race, tStall = CUE.tiboBack - 0.05;
    // GO: her bots are off instantly — the race theme starts…
    raceDrums(t0, tStall, { odaiko: true, until: tStall });
    shamOst(t0, tStall, [62, 62, 57, 62, 63, 62, 57, 58], { until: tStall });
    wind(t0, inMode(LAUREN).map(([b, l, n]) => [b, l, n, l >= 1 ? { grace: 2 } : undefined]), { type: 'fue', gain: 0.3, pan: -0.1, until: tStall });
    // …and grinds to a halt with his dots: a needle-drag power-down; then just a clock and the "…" (typing blips)
    cue('stall', CUE.stall);
    cue('tiboBack', CUE.tiboBack);
    S(X.powerDown(0.5, { f: 900 }), tStall, { gain: 0.35 });
    M(I.wahBone(57, 0.45, { glide: (u) => -900 * Math.pow(clamp(u / 0.45, 0, 1), 1.2), wah: (u) => 500 + 600 * Math.abs(Math.cos(u * 8)) }), tStall, { pan: 0.3, gain: 0.4, rev: 0.2 });
    S(F.sweep(0.3, 3000, 400, { seed: 0.47, peak: 0.02, q: 2.5 }), tStall, { gain: 0.3 });
    const tR = CUE.reset1;
    for (let t = CUE.tiboBack + 0.3, k = 0; t < tR - 0.55; t += SPB, k++) if (!busy(t)) S(X.woodblock({ f: k % 2 ? 1500 : 1900, vel: 0.5 }), t, { pan: 0.1, gain: 0.2 }); // tick… tock…
    for (let t = CUE.stall + 0.2; t < tR - 0.6; t += 0.9) [0, 0.16, 0.32].forEach((d, j) => { const x = t + d; if (!busy(x)) M(I.pulse(88 + j * 2, 0.06, { duty: 0.25 }), x, { bus: 'chip', pan: 0.3, gain: 0.1, rev: 0.2 }); });
    // she laughs over her shoulder, far up the trail
    { const t = CUE.clap - 0.1; if (!busy(t)) S(X.giggle({ f: 1700, n: 3 }), t, { pan: -0.5, gain: 0.18 }); }
    // his claps: nothing happens
    cue('clap', CUE.clap);
    [0, 0.22, 0.44, 0.66].forEach((d) => { const t = CUE.clap + d; if (d === 0 || !busy(t)) S(F.slap({ vel: 0.55 }), t, { pan: 0.25, gain: 0.35 }); });
    kotoN(69, CUE.clap + 0.8, { pan: 0.3, gain: 0.18, bend: (u) => -100 * clamp(u / 0.4, 0, 1) });
    // the flip, the roll, SLAM — and the race roars back double-quick
    flip(cue('coverFlip1', CUE.coverFlip1), { pan: 0.3 });
    roll('nagado', CUE.coverFlip1 + bt(0.25), tR - 0.04, { v0: 0.2, v1: 0.6, gap0: 0.0625, gap1: 0.0625 });
    slam(cue('reset1', tR), 'reset');
    drum('odaiko', tR, 1.0); M(I.cymbal({ vel: 0.5, decay: 1.2, len: 2.5, seed: 12 }), tR, { gain: 0.32 });
    // the rocket start: a jet fwoosh, the dots squeal, "50% faster" — his motif on trumpets, the drums in 16ths
    const tz = cue('zoom', CUE.zoom), t1 = SEC.bridge;
    S(I.whoosh(0.8, { f0: 300, f1: 7000, peak: 0.2, rise: 1.4, seed: 0.49 }), tz - 0.05, { gain: 0.55 });
    S2(F.feltCheer({ seed: 49 }), tz, { gain: 0.7 });
    raceDrums(tz, t1, { odaiko: true, lvl: 1.05 });
    for (let t = tz; t < t1 - 1e-6; t += 0.0625) if (!busy(t)) drum('shime', t, 0.18, { pan: 0.3 });
    shamOst(tz, t1, [62, 62, 57, 62, 64, 62, 57, 59], { gain: 0.32 });
    lowOst(tz, t1, (t) => rootOf(chordAtTrack(tz, [[0, 'D'], [2, 'G'], [3, 'A7sus4']], t)), { gain: 0.2 });
    chordTrack(tz, [[0, 'D'], [2, 'G'], [3, 'A7sus4'], [4, 'D'], [6, 'G'], [7, 'A7sus4'], [8, 'D']], (t1 - tz) / SPB, { gain: 0.035, bright: 0.45, a: 0.05 });
    const fan = [...TIBO, ...shift(TIBO, 4), ...shift(TIBO, 8)].map(([b, l, n], k) => [b, l, n, n === 81 ? { scoop: -180, accent: 0.8 } : undefined]);
    wind(tz, fan, { type: 'fue', gain: 0.28, pan: 0.3, until: t1 });
    brassLine(I.trumpet, tz, until(fan, 8), { gain: 0.16, dyn: 1.15, pan: 0.25 });
    // they blow past her: a doppler whoosh and a spin
    cue('passL', CUE.passL);
    S(I.whoosh(0.7, { f0: 600, f1: 3000, peak: 0.45, seed: 0.51 }), CUE.passL - 0.35, { pan: -0.2, gain: 0.55 });
    gliss(kotoN, 86, 62, CUE.passL, 0.4, { pan: -0.4, gain: 0.18 });
    S(F.gasp(), CUE.passL + 0.05, { pan: -0.4, gain: 0.35 });
  }

  // ================================================================= OpenClaw in the race (an easter egg, quiet)
  {
    // v5: the FREE GIFT out of the parcel: a pop, a two-note "you got a gift!" chime, a chip squeak of alarm —
    // and a scurry of claw clicks as it bolts into the grass
    cue('molPop', CUE.molPop);
    S(X.pop({ f0: 640, seed: 0.61 }), CUE.molPop + 0.08, { pan: 0.25, gain: 0.34 });
    [[0.32, 91], [0.42, 96]].forEach(([d, n]) => M(I.musicBox(n), CUE.molPop + d, { bus: 'chip', pan: 0.25, gain: 0.45, rev: 0.3 }));
    S(F.plushHop({ f: 420, seed: 0.62 }), CUE.molPop + 0.42, { pan: 0.25, gain: 0.14 });
    cue('molDash', CUE.molDash);
    M(I.pulse(84, 0.09, { duty: 0.25, slide: (u) => 900 * u / 0.09 }), CUE.molDash - 0.18, { bus: 'chip', pan: 0.2, gain: 0.2, rev: 0.2 });
    S(X.scramble(CUE.molHide - CUE.molDash, { seed: 63 }), CUE.molDash, { pan: 0.0, gain: 0.22 });
    for (let k = 0; k < 13; k++) { const t = CUE.molDash + 0.04 + k * 0.08; S(X.click({ f: 2500 + 170 * (k % 2), seed: 0.5 + k * 0.03 }), t, { pan: 0.3 - 0.06 * k, gain: 0.13 }); }
    cue('molHide', CUE.molHide);
    S(F.rustle(0.35, { seed: 64, flex: 0.3 }), CUE.molHide - 0.15, { pan: -0.55, gain: 0.3 });
    // at the line: they glance down at it — a questioning chip blip
    cue('molGlance', CUE.molGlance);
    [[0.12, 86], [0.22, 88]].forEach(([d, n]) => M(I.pulse(n, 0.06, { duty: 0.25 }), CUE.molGlance + d, { bus: 'chip', pan: 0.0, gain: 0.12, rev: 0.25 }));
    // in from the grass: tiny claw clicks; the crouch: a chip "hup"
    cue('molIn', CUE.molIn);
    for (let k = 0; k < 8; k++) { const t = CUE.molIn + k * 0.11; if (!busy(t)) S(X.click({ f: 2500 + 150 * (k % 2), seed: 0.4 + k * 0.03 }), t, { pan: 0.4, gain: 0.12 }); }
    cue('molCrouch', CUE.molCrouch);
    M(I.pulse(81, 0.06, { duty: 0.25 }), CUE.molCrouch, { bus: 'chip', pan: 0.1, gain: 0.16, rev: 0.2 });
    // GO: first off the line — a chip zip and a twinkle of little stars
    M(I.pulse(79, 0.25, { duty: 0.25, slide: (u) => 1900 * u / 0.25 }), CUE.go + 0.02, { bus: 'chip', pan: 0.15, gain: 0.16, rev: 0.25 });
    for (let k = 0; k < 7; k++) { const t = CUE.go + 0.15 + 0.13 * k; if (!busy(t)) celN(93 + (k % 3) * 2, t, { pan: 0.2, gain: 0.05 }); }
    // passed: spun round by her bots — a little whirl
    cue('molPassed', CUE.molPassed);
    S(X.slideWhistle(0.4, (u) => 900 * Math.pow(2, Math.sin(Math.PI * u))), CUE.molPassed - 0.4, { pan: 0.1, gain: 0.07 });
    // flattened by the dots' slipstream: a pop, a plop, a sad chip slide
    cue('molFlip', CUE.molFlip);
    S(X.pop({ f0: 520, seed: 0.66 }), CUE.molFlip, { pan: 0.25, gain: 0.18 });
    S(F.plushHop({ f: 380, seed: 0.67 }), CUE.molFlip + 0.45, { pan: 0.3, gain: 0.16 });
    [[0.5, 76], [0.62, 72]].forEach(([d, n]) => M(I.pulse(n, 0.09, { duty: 0.125 }), CUE.molFlip + d, { bus: 'chip', pan: 0.3, gain: 0.12, rev: 0.3 }));
  }

  // ================================================================= BRIDGE (53.5 – 64): "if only you had the compute"
  {
    const tB = cue('bridgeT', CUE.bridgeT);
    raceDrums(tB, CUE.dotsLow, { lvl: 0.95, until: CUE.dotsLow });
    shamOst(tB, CUE.dotsLow, [62, 62, 57, 62, 64, 62, 57, 59], { gain: 0.3, until: CUE.dotsLow });
    // the batteries run out: a low-battery beep-beep (falling), the music sags
    cue('dotsLow', CUE.dotsLow);
    [[0, 1250], [0.16, 1250], [0.42, 930], [0.58, 930]].forEach(([d, f]) => S(X.blip({ f, d: 0.08 }), CUE.dotsLow + d, { pan: 0.3, gain: 0.4 }));
    shamN(62, CUE.dotsLow, { pan: 0.3, gain: 0.3, bend: (u) => -300 * clamp(u / 0.5, 0, 1), sawari: 0.7 });
    // empty: they flop asleep in a heap — a deflating trombone, the power going, then snores
    cue('dotsEmpty', CUE.dotsEmpty);
    M(I.wahBone(57, 0.5, { glide: (t) => -600 * Math.pow(clamp(t / 0.5, 0, 1), 1.3), wah: (t) => 450 + 700 * Math.abs(Math.cos(t * 11)) }), CUE.dotsEmpty, { pan: 0.35, gain: 0.55, rev: 0.25 });
    S(X.powerDown(0.4, { f: 700 }), CUE.dotsEmpty, { pan: 0.35, gain: 0.14 });
    S(X.snore(CUE.dotsWake - CUE.dotsEmpty - 0.4, { small: true, seed: 0.31 }), CUE.dotsEmpty + 0.4, { pan: 0.15, gain: 0.22, room: 0.1 });
    // he skids to a stop right behind them
    cue('skid', CUE.skid);
    S(F.sweep(0.35, 2600, 700, { seed: 0.55, peak: 0.3, q: 3 }), CUE.skid - 0.15, { pan: 0.15, gain: 0.35 });
    S(X.scramble(0.25, { seed: 55 }), CUE.skid - 0.1, { pan: 0.15, gain: 0.3 });
    S(X.woodblock({ f: 800, vel: 0.6 }), CUE.skid + 0.12, { pan: 0.15, gain: 0.3 });
    // the toe-poke: a plush squeak — and a snort, and the snoring goes on
    cue('poke', CUE.poke);
    S(F.squeak({ f: 900 }), CUE.poke + 0.12, { pan: 0.2, gain: 0.3 });
    kotoN(64, CUE.poke + 0.5, { pan: 0.25, gain: 0.16, bend: (u) => -100 * clamp(u / 0.4, 0, 1) });
    // she strolls up, humming her motif
    cue('bridgeL', CUE.bridgeL);
    line(kotoN, CUE.bridgeL, LAUREN, { gain: 0.24, pan: -0.25, until: CUE.chomp - 0.3 });
    line(celN, CUE.bridgeL, LAUREN, { gain: 0.1, pan: -0.3, until: CUE.chomp - 0.3 });
    pad('D', CUE.bridgeL, CUE.byeBye - CUE.bridgeL, { gain: 0.03, bright: 0.25, a: 0.3 });
    // CHOMP — a big crunchy bite right in his face; then "mmm": a warm hum, a shō chord, a harp ripple,
    // her bots charging up on the steam (rising blips)
    cue('chomp', CUE.chomp);
    S(X.bite({ vel: 1.0 }), CUE.chomp, { pan: 0.05, gain: 0.75 }); S(X.bite({ vel: 0.9 }), CUE.chomp + 0.03, { pan: -0.05, gain: 0.6 });
    M(I.tsuke({ vel: 0.5, seed: 0.57 }), CUE.chomp, { gain: 0.25, rev: 0.2 });
    cue('chew', CUE.chew);
    S(F.warmHum(1.2, { seed: 5 }), CUE.chew, { pan: -0.1, gain: 0.45 }); S(X.puff({ vel: 0.6 }), CUE.chew + 0.05, { pan: -0.1, gain: 0.3 });
    M(I.sho([74, 78, 81, 86], 1.2, { a: 0.15, r: 0.4 }), CUE.chew, { gain: 0.42, rev: 0.4, pan: -0.1 });
    gliss(harpN, 62, 93, CUE.chew + 0.03, 0.5, { pan: -0.2, gain: 0.16 });
    [700, 850, 1000, 1200].forEach((f, k) => { const t = CUE.chew + 0.35 + k * 0.1; if (!busy(t)) S(X.blip({ f, d: 0.06 }), t, { pan: -0.4 + 0.1 * k, gain: 0.18 }); });
    // over the heap on tiptoe
    cue('stepOver', CUE.stepOver);
    [0, 0.3, 0.6, 0.9].forEach((d, k) => { const t = CUE.stepOver + d; if (!busy(t)) { M(I.spicc(74 + 3 * k, { dur: 0.07, bright: 0.8, seed: 70 + k }), t, { pan: -0.2, gain: 0.22, rev: 0.2 }); S(X.step({ felt: true, seed: 0.7 + k * 0.05, vel: 0.4 }), t, { pan: -0.2, gain: 0.25 }); } });
    // bye-bye: the playground "nyah-nyah"
    cue('byeBye', CUE.byeBye);
    line(kotoN, CUE.byeBye, NYAH, { gain: 0.32, pan: -0.3, bright: 0.85 });
    wind(CUE.byeBye, NYAH.map(([b, l, n]) => [b, l, n, { accent: 0.5 }]), { type: 'fue', gain: 0.15, pan: -0.3, legato: 0.8 });
    // the flip, SLAM — the reset ripple; the dots jolt awake
    flip(CUE.resetB - 0.5, { pan: 0.2 });
    roll('nagado', CUE.resetB - 0.4, CUE.resetB - 0.04, { v0: 0.2, v1: 0.6, gap0: 0.0625, gap1: 0.0625 });
    slam(cue('resetB', CUE.resetB), 'reset');
    drum('odaiko', CUE.resetB, 1.0);
    cue('dotsWake', CUE.dotsWake);
    brassChord(I.horn, [57, 62, 66, 69], CUE.dotsWake, 0.5, { gain: 0.18, dyn: 1.1, expr: (u) => Math.exp(-u / 0.3) });
    S2(F.feltCheer({ seed: 61 }), CUE.dotsWake + 0.1, { gain: 0.75 });
    cue('scoop', CUE.scoop);
    S(X.boing({ f0: 200, dur: 0.4, vel: 0.7 }), CUE.scoop, { pan: 0.2, gain: 0.35 }); S(F.plushHop({ f: 620, seed: 0.62 }), CUE.scoop, { pan: 0.2, gain: 0.35 });
    // they zoom past her: a doppler whoosh, a spin, a gasp
    cue('passL2', CUE.passL2);
    S(I.whoosh(0.7, { f0: 600, f1: 3000, peak: 0.45, seed: 0.64 }), CUE.passL2 - 0.35, { pan: 0.1, gain: 0.5 });
    gliss(kotoN, 86, 62, CUE.passL2, 0.4, { pan: -0.3, gain: 0.16 });
    S(F.gasp(), cue('gasp', CUE.gasp), { pan: -0.35, gain: 0.55 });
    kotoN(88, CUE.gasp, { pan: -0.35, gain: 0.28, bright: 0.9, oshide: 100, oshideAt: 0.03, oshideDur: 0.06 });
    // and the race theme roars off with him (his motif, triumphant), her fuming after him
    const tr = CUE.scoop + bt(0.5), t1 = SEC.cliff;
    raceDrums(tr, t1, { odaiko: true });
    shamOst(tr, t1, [62, 62, 57, 62, 64, 62, 57, 59], { gain: 0.3 });
    const fan2 = [...TIBO, ...shift(TIBO, 4)].map(([b, l, n]) => [b, l, n, n === 81 ? { scoop: -180, accent: 0.8 } : undefined]);
    wind(tr, fan2, { type: 'fue', gain: 0.26, pan: 0.3, until: t1 });
    brassLine(I.trumpet, tr, until(fan2, 4), { gain: 0.15, dyn: 1.1, pan: 0.25 });
    chordTrack(tr, [[0, 'D'], [2, 'G'], [3, 'A7sus4'], [4, 'D']], (t1 - tr) / SPB, { gain: 0.035, bright: 0.45, a: 0.05 });
    S(F.kettle(0.9), cue('laurenRun', CUE.laurenRun), { pan: -0.35, gain: 0.32, room: 0.1 }); S(F.angerPop(), CUE.laurenRun, { pan: -0.35, gain: 0.3 });
  }

  // ================================================================= CLIFF (64 – 71): up the stone stair beside the falls
  {
    const t0 = SEC.cliff, t1 = SEC.torii;
    S2(X.waterfall(t1 - t0 + 0.8), t0 - 0.4, { gain: 0.34, room: 0 });
    raceDrums(t0, t1, { eighths: true, lvl: 0.9, odaiko: true });
    shamOst(t0, t1, [62, 62, 57, 62, 64, 62, 57, 59], { gain: 0.27 });
    const TR = [[0, 'D'], [2, 'G'], [3, 'A7sus4'], [4, 'D'], [6, 'G'], [7, 'A7sus4'], [8, 'G'], [9, 'Em7'], [10, 'D'], [11, 'A7sus4'], [12, 'D']];
    const MEL = [...TIBO, ...shift([[0, 0.75, 74], [0.75, 0.25, 76], [1, 0.5, 79], [1.5, 0.5, 81], [2, 0.75, 83], [2.75, 0.25, 81], [3, 1, 86]], 4), ...shift(LAUREN, 8), ...shift(themeBars(3, 4), 12)];
    wind(t0, MEL.map(([b, l, n]) => [b, l, n, n === 86 ? { accent: 0.8 } : undefined]), { gain: 0.25, pan: 0.15, until: t1 });
    strLine(t0, MEL, { gain: 0.06, pan: -0.35, until: t1 });
    brassLine(I.horn, t0, until(MEL, 12), { oct: -12, gain: 0.18, dyn: 0.95 });
    chordTrack(t0, TR, (t1 - t0) / SPB, { gain: 0.038, bright: 0.35 });
    lowOst(t0, t1, (t) => rootOf(chordAtTrack(t0, TR, t)), { gain: 0.17 });
    for (let t = t0, e = 0; t < t1 - 1e-6; t += 0.25, e++) { const c = CH[chordAtTrack(t0, TR, t)]; harpN([c[2], c[3], c[4], c[5], c[4], c[3]][e % 6] + 24, t, { pan: 0.4 - 0.1 * (e % 4), gain: 0.09 }); }
    cue('stairsT', CUE.stairsT); cue('stairsL', CUE.stairsL);
    // footfalls on stone, quick (him riding his dots: felt fumps)
    for (let t = CUE.stairsT; t < CUE.toriiT; t += 0.25) if (!busy(t)) S(X.fump({ f: 160 + 20 * Math.sin(t * 5), seed: t * 0.01 }), t, { pan: 0.3, gain: 0.16 });
    for (let t = CUE.stairsL + 0.1; t < CUE.toriiL; t += 0.3) if (!busy(t)) S(X.step({ seed: 0.4 + (t % 1) * 0.3, vel: 0.5 }), t, { pan: -0.3, gain: 0.2 });
    cue('toriiT', CUE.toriiT);
    S(X.thump({ vel: 0.6 }), CUE.toriiT, { pan: 0.25, gain: 0.4 }); S(X.powerDown(0.4, { f: 650 }), CUE.toriiT + 0.1, { pan: 0.3, gain: 0.15 });
  }

  // ================================================================= TORII (71 – 80): "works while you sleep" vs the spam
  {
    const t0 = SEC.torii, tS = CUE.summit;
    const TT = [[0, 'D'], [4, 'Em7'], [8, 'G']];
    for (let tb = t0; tb < tS - 1e-6; tb += BAR) raceDrums(tb, Math.min(tb + BAR, tS), { odaiko: true, lvl: 0.75 + 0.06 * (tb - t0) / BAR });
    shamOst(t0, tS, [62, 62, 57, 62, 64, 62, 57, 59], { gain: 0.26, until: tS });
    for (let t = t0; t < tS - 1e-6; t += SPB) if (!busy(t)) S(I.hyoshigi({ vel: 0.4, tune: Math.round((t - t0) / SPB) % 2 ? 1.06 : 1, seed: 0.2 + 0.03 * (Math.round(t * 2) % 7) }), t, { pan: Math.round((t - t0) / SPB) % 2 ? 0.3 : -0.3, gain: 0.16, room: 0.15 });
    chordTrack(t0, TT, (tS - t0) / SPB, { gain: 0.04, bright: 0.4, a: 0.05 });
    lowOst(t0, tS, (t) => rootOf(chordAtTrack(t0, TT, t)), { gain: 0.17 });
    cue('toriiL', CUE.toriiL);
    S(F.gasp({ vel: 0.6 }), CUE.toriiL, { pan: -0.3, gain: 0.35 });
    // the relay: hand-to-hand pips; she flops back and falls asleep — her motif as a lullaby (celesta + harp)
    S(F.pipRelay(18, CUE.passTibo - CUE.relay + 1.5), cue('relay', CUE.relay), { pan: -0.3, gain: 0.5 });
    cue('asleep', CUE.asleep);
    const lull = stretch(LAUREN, 2).map(([b, l, n]) => [b, l, n]);
    line(celN, CUE.asleep, lull, { gain: 0.16, pan: -0.3, until: tS });
    line(harpN, CUE.asleep, lull, { gain: 0.12, pan: -0.25, until: tS, oct: -12 });
    S(X.snore(tS - CUE.asleep, { per: 1.3, seed: 0.73 }), CUE.asleep + 0.2, { pan: -0.3, gain: 0.25, room: 0.1 });
    // she sleeps right past him: a whoosh, a sleepy nyah on celesta
    cue('passTibo', CUE.passTibo);
    S(I.whoosh(0.45, { f0: 600, f1: 4000, peak: 0.3, seed: 0.33 }), CUE.passTibo, { pan: -0.1, gain: 0.4 });
    line(celN, CUE.passTibo + 0.1, stretch(NYAH, 1.5), { gain: 0.2, pan: -0.3 });
    // he slams again and again (the ring runs nearly dry): each slam a shamisen stab climbing his motif
    flip(CUE.spam[0] - 0.18, { pan: 0.35, gain: 0.35 });
    const stab = [74, 76, 74, 69, 71, 81];
    CUE.spam.forEach((t, k) => {
      cue('spam' + k, t);
      slam(t, 'spam', { pan: 0.35 });
      [stab[k], stab[k] - 12].forEach((n) => shamN(n, t, { pan: 0.35, gain: 0.26, mute: 0.12 }));
      if (k === CUE.spam.length - 1) M(I.windPhrase([[0, 0.3, 81, { scoop: -180, accent: 0.8 }]], { type: 'fue', seed: 99 }), t, { pan: 0.3, gain: 0.22, tag: 'shinobue' });
    });
    // summit: an A-sus tutti; neck and neck — both motifs at once — to the leap
    cue('summit', CUE.summit);
    drum('odaiko', CUE.summit, 1.1); drum('nagado', CUE.summit, 0.8); M(I.tsuke({ vel: 0.9, seed: 0.6 }), CUE.summit, { gain: 0.45, rev: 0.25 });
    M(I.cymbal({ vel: 0.6, decay: 1.4, len: 2.5, seed: 21 }), CUE.summit, { gain: 0.3 });
    const tL = CUE.leap;
    brassChord(I.horn, [57, 62, 64], CUE.summit, tL - CUE.summit, { gain: 0.2, dyn: 1.0, expr: (u) => 0.6 + 0.4 * u / (tL - CUE.summit) });
    pad('Asus4', CUE.summit, tL - CUE.summit, { gain: 0.045, bright: 0.5, a: 0.03 });
    const tN = CUE.summit + bt(0.5);
    raceDrums(tN, tL, { lvl: 0.95 });
    line(kotoN, tN, inMode(LAUREN_HEAD), { gain: 0.26, pan: -0.4, until: tL });
    wind(tN + bt(1), inMode(TIBO), { type: 'fue', gain: 0.26, pan: 0.35, until: tL });
    cue('leap', CUE.leap);
    drum('ka', CUE.leap, 0.9); drum('nagado', CUE.leap, 0.8); S(X.step({ seed: 0.41 }), CUE.leap, { pan: -0.2, gain: 0.4 }); S(X.step({ seed: 0.47 }), CUE.leap + 0.02, { pan: 0.2, gain: 0.4 });
    S(I.whoosh(0.85, { f0: 300, f1: 6500, peak: 0.85, rise: 1.6, seed: 0.66 }), CUE.leap, { gain: 0.55 });
    gliss(harpN, 62, 98, CUE.leap + 0.05, 0.75, { pan: 0.3, gain: 0.17 });
    pad('A', CUE.leap, CUE.grab - CUE.leap, { trem: true, gain: 0.045, bright: 0.5, expr: (t) => 0.4 + 0.6 * t / (CUE.grab - CUE.leap) });
    roll('nagado', CUE.leap + 0.1, CUE.grab - 0.03, { v0: 0.3, v1: 1, gap0: 0.125, gap1: 0.0625 });
    M(I.cymbalSwell(CUE.grab - CUE.leap, { vel: 0.8 }), CUE.leap, { gain: 0.42 });
  }

  // ================================================================= TUG (80 – 94.6): strained and building, straight
  // through the "sunrise" (nobody looks up); it lifts a tone at 87.5; a pale shimmer rises under it
  {
    cue('grab', CUE.grab);
    S(I.tsuke({ vel: 1.3 }), CUE.grab, { gain: 0.9, room: 0.2 });
    drum('odaiko', CUE.grab, 1.2); drum('nagado', CUE.grab, 1.0);
    pad('Dm', CUE.grab, 0.3, { a: 0.01, r: 0.2, gain: 0.06, bright: 0.7 });
    duck.push([CUE.grab, -6, 0.01, 0.05, 0.3]);
    const t0 = SEC.tug, cut = CUE.lift, D = cut - t0, KEY = CUE.heave[7] - 0.02;
    const up = (t) => (t >= KEY ? 2 : 0);
    const tr = (notes, k) => notes.map(([b, l, n, x]) => [b, l, n + k, x]);
    const grow = (t) => 0.5 + 0.5 * clamp((t - t0) / D, 0, 1);
    pad([26, 38], t0, KEY - t0 + 0.05, { trem: true, gain: 0.07, bright: 0.3, expr: (u) => grow(t0 + u), until: KEY + 0.05 });
    pad([28, 40], KEY, cut - KEY, { trem: true, gain: 0.075, bright: 0.34, expr: (u) => grow(KEY + u), until: cut });
    const grind = [50, 51, 50, 51, 50, 51, 50, 45];
    for (let t = t0, e = 0; t < cut - 1e-6; t += 0.25, e++) M(I.spicc(grind[e % 8] + up(t), { dur: 0.16, seed: e }), t, { pan: 0.15, gain: 0.2 * grow(t) * (e % 2 ? 0.8 : 1.1), rev: 0.2, until: cut });
    for (let t = t0; t < cut - 1e-6; t += 0.125) drum('shime', t, (0.2 + 0.3 * clamp((t - t0) / D, 0, 1)) * ((t - t0) % 0.25 < 1e-6 ? 1 : 0.55), { until: cut });
    CUE.heave.forEach((t, k) => {
      if (t >= cut - 0.05) return;
      cue('heave' + k, t);
      const dy = Math.min(1.5, 0.8 + 0.06 * k), u2 = up(t);
      S(X.strain(0.8, { seed: 30 + k }), t, { pan: k % 2 ? 0.25 : -0.25, gain: 1.6 + 0.08 * Math.min(k, 6), until: cut });
      drum('nagado', t, Math.min(1, 0.55 + 0.05 * k), { until: cut }); drum('nagadoLo', t + 0.02, Math.min(0.85, 0.4 + 0.04 * k), { until: cut }); drum('shime', t, 0.7, { until: cut }); drum('odaiko', t, Math.min(0.9, 0.4 + 0.04 * k), { until: cut }); M(I.tsuke({ vel: 0.5, seed: 0.2 + 0.1 * k }), t, { gain: 0.3, rev: 0.2, until: cut });
      brassChord(I.horn, [50 + u2, 57 + u2], t, 0.75, { gain: 0.22, dyn: dy, expr: (u) => clamp(u / 0.5, 0.3, 1), until: cut });
      M(I.strings((k % 2 ? 82 : 81) + u2, 0.85, { trem: true, tremRate: 18, a: 0.15, bright: 0.6, seed: k }), t, { pan: -0.35, gain: 0.1, rev: 0.3, until: cut });
      // the rivalry call-and-response: her motif on koto, his on fue, a heave each
      if (k % 2 === 0) line(kotoN, t + bt(0.5), tr(until(inMode(LAUREN_HEAD), 1.5), u2), { gain: 0.2, pan: -0.4, until: cut });
      else wind(t + bt(0.5), tr(until(inMode(TIBO), 1.5), u2), { type: 'fue', gain: 0.2, pan: 0.35, until: cut });
    });
    // the key lift: a cymbal and an odaiko under the heave
    M(I.cymbal({ vel: 0.6, decay: 0.9, len: 1.6, seed: 88 }), KEY, { gain: 0.24, rev: 0.3 });
    cue('crewBrawl', CUE.crewBrawl);
    S(F.pow({ seed: 0.46, f: 75, vel: 0.8 }), CUE.crewBrawl, { pan: -0.45, gain: 0.45, until: cut }); S(F.dustPuff({ seed: 0.46 }), CUE.crewBrawl, { pan: -0.45, gain: 0.35 });
    S2(F.scuffle(cut - CUE.crewBrawl, { seed: 104, at: CUE.crewBrawl, avoid: busy, vel: 0.7 }), CUE.crewBrawl, { gain: 0.42, until: cut });
    const gags2 = [(x) => S(X.boing({ f0: 210, dur: 0.3, vel: 0.5 }), x, { pan: -0.45, gain: 0.2, until: cut }), (x) => S(F.squeak({ f: 1350 }), x, { pan: -0.4, gain: 0.25, until: cut }), (x) => S(X.woodblock({ f: 980, vel: 0.6 }), x, { pan: -0.5, gain: 0.25, until: cut })];
    CUE.brawlHits2.forEach((t, k) => { if (t >= cut - 0.02) return; cue('brawlHit2_' + k, t); S(F.pow({ seed: 0.5 + 0.04 * k, f: 85, vel: 0.8 }), t, { pan: -0.45 + 0.1 * (k % 3), gain: 0.4, until: cut }); gags2[k % 3](t); });
    S(F.crackle(CUE.sunCrest - CUE.grab - 0.4, { seed: 104, at: CUE.grab + 0.4, avoid: busy }), CUE.grab + 0.4, { gain: 0.16, until: CUE.sunCrest });
    // the pale "sun" behind them (nobody notices): a long swell, high strings climbing, a rin as it crests,
    // a harp ripple and a second rin when the whole disc is up — all under the fight
    cue('sunGlow', CUE.sunGlow);
    M(I.cymbalSwell(cut - CUE.sunGlow, { vel: 0.4, curve: 1.8 }), CUE.sunGlow, { gain: 0.22, rev: 0.4 });
    M(I.strings(93, KEY - CUE.sunGlow + 0.3, { voices: 4, a: 1.2, r: 0.3, bright: 0.2, vib: 6 }), CUE.sunGlow, { pan: 0.2, gain: 0.03, rev: 0.5, tag: 'strings', until: KEY + 0.3 });
    M(I.strings(95, cut - KEY, { voices: 4, a: 0.6, r: 0.2, bright: 0.25, vib: 6 }), KEY, { pan: 0.2, gain: 0.034, rev: 0.5, tag: 'strings', until: cut });
    M(I.rin(mtof(86), { dur: 4, vel: 0.8 }), cue('sunCrest', CUE.sunCrest), { pan: 0.25, gain: 0.38, rev: 0.6 });
    const tf = cue('sunFull', CUE.sunFull);
    gliss(harpN, 64, 95, tf + 0.03, 0.8, { pan: 0.3, gain: 0.12 });
    M(I.rin(mtof(88), { dur: 3, vel: 0.6 }), tf + 0.1, { pan: 0.3, gain: 0.28, rev: 0.6 });
  }

  // ================================================================= REVEAL (94.6 – 101): it is a BUTT; it stands up
  {
    // the sunrise music collapses: a sagging trombone, a slide whistle down, a record-scratch hiss
    const tl = cue('lift', CUE.lift);
    M(I.wahBone(62, 0.9, { glide: (u) => -1100 * Math.pow(clamp(u / 0.9, 0, 1), 1.1), wah: (u) => 380 + 520 * Math.abs(Math.cos(u * 4)) }), tl, { pan: 0.1, gain: 0.45, rev: 0.25 });
    S(X.slideWhistle(0.8, (u) => 1500 * Math.pow(0.25, u)), tl + 0.05, { pan: 0, gain: 0.14 });
    S(F.sweep(0.25, 3500, 400, { seed: 0.94, peak: 0.02, q: 2 }), tl, { gain: 0.3 });
    duck.push([tl + 0.05, -8, 0.05, 0.6, 0.3]);
    // it stands up out of the clouds: a fluffy roar of displaced cloud, a Shepard riser, a low tritone drone
    const t0 = cue('standFrom', CUE.standFrom), t1 = CUE.standTo, D = t1 - t0;
    S2(F.roar(D + 0.8, { rise: 0.3, fall: 0.85 }), t0, { gain: 0.45, room: 0.1 });
    S(X.air(D + 2, { seed: 0.95, vel: 1.4 }), t0, { pan: 0.2, gain: 0.4, room: 0 });
    M(F.shepard(D, { oct: 2.4, center: 300, sigma: 1.2 }), t0, { gain: 0.3, rev: 0.25, tag: 'shepard', until: t1 });
    M(I.lowBrass(26, D, { a: D * 0.8, dyn: 1.0 }), t0, { gain: 0.24, rev: 0.3, until: t1 });
    M(I.lowBrass(32, D, { a: D * 0.8, dyn: 1.0 }), t0, { gain: 0.18, rev: 0.3, until: t1 });
    pad([38, 44, 50], t0, D, { trem: true, a: 1.5, r: 0.2, gain: 0.04, bright: 0.25, bend: (u) => -25 * clamp(u / D, 0, 1) });
    roll('odaiko', t0 + D * 0.4, t1 - 0.05, { v0: 0.1, v1: 0.6, gap0: 0.4, gap1: 0.12 });
    // the music box creeps in, slow and a little out of tune
    mboxLine(t0 + 1.2, stretch(until(MUSE, 4), 1.5), { gain: 0.22, cents: -30, until: t1 + 0.4 });
    // it settles: a soft, enormous landing in the cloud sea
    cue('standTo', t1);
    S2(X.fwoomp(), t1, { gain: 0.35, room: 0.05 });
    drum('odaiko', t1, 0.9); brassChord(I.lowBrass, [26, 38, 44], t1, 0.9, { gain: 0.22, dyn: 1.1, expr: (u) => Math.exp(-u / 0.35) });
    // and scratches its rear
    cue('scratch', CUE.scratch);
    [0, 0.17, 0.34, 0.51].forEach((d, k) => S(F.rustle(0.14, { seed: 100 + k, flex: 0.2 }), CUE.scratch + d, { pan: 0.15, gain: 0.45 }));
    M(I.lowBrass(33, 0.5, { a: 0.03, dyn: 0.7 }), CUE.scratch + 0.1, { gain: 0.25, rev: 0.2 });
  }

  // ================================================================= TURN (101 – 105): it turns round — cute
  {
    const t0 = cue('turnFrom', CUE.turnFrom), t1 = CUE.turnTo;
    S(I.whoosh(t1 - t0, { f0: 120, f1: 500, peak: 0.5, rise: 1.2, seed: 0.97 }), t0, { gain: 0.45 });
    S(X.air(t1 - t0 + 1, { seed: 0.17, vel: 1.1 }), t0, { pan: -0.2, gain: 0.3, room: 0 });
    pad([38, 50], t0, t1 - t0, { a: 0.8, r: 0.4, gain: 0.035, bright: 0.2 });
    // the music box, sweetly, in major as its face comes round
    mboxLine(t0 + 0.6, stretch(until(MUSE_MAJOR, 4), 1.2).map(([b, l, n]) => [b, l, n + 12]), { gain: 0.3, cents: -8, until: CUE.silence });
    cue('turnTo', t1);
    S2(X.fwoomp(), t1, { gain: 0.2, room: 0.05 });
    // v5: no "aww" — they flinch: a low string jab, a nervous gulp from each, a shivering tremolo
    cue('aww', CUE.aww);
    pad([37, 38, 44], CUE.aww - 0.02, 0.9, { trem: true, a: 0.02, r: 0.5, gain: 0.05, bright: 0.35 });
    M(I.lowBrass(26, 0.6, { a: 0.02, dyn: 0.8 }), CUE.aww, { gain: 0.16, rev: 0.25 });
    S(F.gulp({ vel: 0.8, f: 1.7 }), CUE.aww + 0.35, { pan: -0.15, gain: 0.45 });
    S(F.gulp({ vel: 0.7, f: 1.35 }), CUE.aww + 0.6, { pan: 0.15, gain: 0.42 });
  }

  // ================================================================= EYES (105 – 112): silence · glint · blink · the grin · BRAAAM · the scroll
  {
    cue('silence', CUE.silence);
    // the blink: one soft music-box tooth after the silence
    M(I.musicBox(98, { cents: -40 }), cue('blinkEye', CUE.blinkEye), { bus: 'chip', pan: 0.1, gain: 0.5, rev: 0.4 });
    // the smile widens: a sour, detuned music-box cluster
    const tg = cue('grin', CUE.grin);
    [[74, -35], [80, 20], [75, -10]].forEach(([n, c], k) => M(I.musicBox(n, { cents: c }), tg + k * 0.03, { bus: 'chip', pan: -0.1 + 0.1 * k, gain: 0.35, rev: 0.35 }));
    M(I.cymbalSwell(CUE.braam - tg - 0.02, { vel: 0.5, curve: 3 }), tg, { gain: 0.3, rev: 0.1, until: CUE.braam });
    // BRAAAM: low brass + ōdaiko on the tritone (D / A♭); the music box two octaves above
    const tb = cue('braam', CUE.braam), Db = 2.8;
    const blat = (u) => (u < 0.05 ? 1.25 : 1) * Math.exp(-Math.max(0, u - 0.4) / 1.6);
    brassChord(I.lowBrass, [26, 38, 44, 50], tb, Db, { gain: 0.25, dyn: 1.45, a: 0.025, expr: blat });
    brassChord(I.horn, [56, 62], tb, Db, { gain: 0.2, dyn: 1.3, a: 0.03, expr: blat });
    drum('odaiko', tb, 1.0, { v: 0 }); drum('odaiko', tb + 0.006, 0.8, { v: 2 });
    S(F.subThump({ bell: 0 }), tb, { gain: 0.5, room: 0 });
    M(I.cymbal({ vel: 0.7, decay: 2.0, len: 3.5, seed: 44 }), tb, { gain: 0.3, rev: 0.35 });
    mboxLine(tb, [[0, 1.5, 86], [1.5, 2.5, 80]], { gain: 0.45, cents: -20 });
    mboxLine(tb, [[0, 1.5, 74], [1.5, 2.5, 68]], { gain: 0.3, cents: 15, pan: 0.2 });
    // the boss scroll: unroll + a shamisen/taiko title flourish; brush-write; roll out
    cue('card', CUE.card);
    S(F.paperUnroll(0.6), CUE.card, { pan: 0.1, gain: 0.7, room: 0.15 });
    M(I.tsuke({ vel: 0.8, seed: 0.33 }), CUE.card, { gain: 0.45, rev: 0.3 });
    drum('nagado', CUE.card, 0.9);
    [62, 63, 67, 69, 74].forEach((n, k) => shamN(n, CUE.card + k * 0.0625, { pan: 0.2, gain: 0.3, mute: k === 4 ? 0.6 : 0.1, sawari: 0.8 }));
    S(F.brushStroke(0.8, { seed: 124 }), CUE.card + 0.6, { pan: 0.1, gain: 0.35, room: 0.15 });
    S(F.paperUnroll(0.4, { vel: 0.7 }), CUE.card + 2.9, { pan: 0.1, gain: 0.5 });
    // its stubby arms open wide (a hug for the world) — a vast soft fwoomp, a string swell — and the wind
    cue('armsOpen', CUE.armsOpen);
    S2(X.fwoomp(), CUE.armsOpen, { gain: 0.3, room: 0.05 });
    M(I.strings(50, 1.4, { voices: 6, a: 0.6, r: 0.3, bright: 0.4 }), CUE.armsOpen, { pan: 0, gain: 0.06, rev: 0.3, tag: 'strings' });
    S2(F.windBlast(3.0), cue('windWave', CUE.windWave), { gain: 0.7, room: 0.05 });
    S(X.creak(0.25, { f: 1100, r0: 60, r1: 90, seed: 5, sharp: true }), CUE.windWave, { pan: -0.3, gain: 0.5 });
    // the music-box scuttle (CHIP_IN) over an ōdaiko pulse and a low drone, building into the theft
    const t2 = CUE.armsOpen, t3 = CUE.reach;
    mboxLine(t2, CHIP_IN, { gain: 0.4, until: t3 });
    mboxLine(t2, CHIP_IN, { gain: 0.15, oct: 12, pan: 0.2, cents: 10, until: t3 });
    for (let t = t2, k = 0; t < t3 - 1e-6; t += SPB, k++) {
      M(I.tri(k % 4 === 3 ? 44 : 38, SPB * 0.8), t, { bus: 'chip', gain: 0.32, rev: 0.05 });
      drum('odaiko', t, 0.35 + 0.35 * (t - t2) / (t3 - t2));
    }
    pad([38, 50, 51], t2, t3 - t2, { trem: true, a: 0.6, r: 0.1, gain: 0.04, bright: 0.35, expr: (u) => 0.4 + 0.6 * u / (t3 - t2) });
    M(I.lowBrass(26, t3 - t2, { a: 1.0, dyn: 0.9 }), t2, { gain: 0.25, rev: 0.3 });
    for (let t = t3 - BAR; t < t3 - 1e-6; t += 0.125) drum('shime', t, 0.2 + 0.4 * (t - (t3 - BAR)) / BAR);
    M(I.cymbalSwell(BAR / 2, { vel: 0.7 }), t3 - BAR / 2, { gain: 0.35 });
  }

  // ================================================================= THEFT (112 – 118): the boss theme
  {
    const t0 = cue('reach', CUE.reach), tEnd = CUE.swallow;
    drum('odaiko', t0, 1.2, { v: 0 }); M(I.cymbal({ vel: 0.7, decay: 1.6, len: 3, seed: 51 }), t0, { gain: 0.36 });
    raceDrums(t0, tEnd, { odaiko: true, lvl: 1.0, until: tEnd });
    shamOst(t0, tEnd, [62, 62, 63, 62, 57, 56, 57, 58], { gain: 0.3, until: tEnd });
    const boss = [...MUSE, ...shift(MUSE, 8)];
    brassLine(I.lowBrass, t0, boss, { gain: 0.38, dyn: 1.2, legato: 0.95, until: tEnd, glide: (t) => (t > CUE.drain ? -40 * clamp((t - CUE.drain) / 0.6, 0, 1) : 0) });
    brassLine(I.horn, t0, octave(boss, 1), { gain: 0.2, dyn: 1.05, until: tEnd });
    mboxLine(t0, octave(boss, 2), { gain: 0.36, until: tEnd });
    mboxLine(t0, octave(boss, 3), { gain: 0.12, pan: 0.2, cents: 12, until: tEnd });
    for (let t = t0, e = 0; t < tEnd - 1e-6; t += 0.25, e++) { const c = chordAt(BOSS_HARM, 0, t0, t); M(I.tri(CH[c][0] + (e % 2 ? 12 : 0), 0.2), t, { bus: 'chip', gain: 0.28, rev: 0.03, until: tEnd }); }
    harmPads(t0, BOSS_HARM, 0, 4, { trem: true, tremRate: 14, gain: 0.04, bright: 0.45, a: 0.05, until: tEnd });
    cue('tear', CUE.tear);
    S(F.tear(), CUE.tear, { gain: 0.45, room: 0.2 });
    gliss(harpN, 62, 93, CUE.tear + 0.1, 0.9, { pan: 0.1, gain: 0.14, mode: 'in' });
    celN(98, CUE.tear + 1.0, { pan: 0.1, gain: 0.15 });
    S(F.cloth(0.25, { seed: 33, thump: 0.6 }), cue('held', CUE.held), { pan: 0.05, gain: 0.5 }); M(I.musicBox(86, { cents: -25 }), CUE.held, { bus: 'chip', gain: 0.4 });
    cue('drain', CUE.drain);
    S(F.drainSweep(1.5), CUE.drain, { gain: 0.6, room: 0.2 });
    S(F.whiteFlash({ len: 0.05, vel: 0.35 }), CUE.drain, { gain: 0.5, room: 0.1 });
    for (let k = 0; k < 8; k++) { const t = CUE.drain + 0.15 + k * 0.09; if (!busy(t)) S(X.powerDown(0.5, { f: 900 - 60 * k }), t, { pan: k % 2 ? 0.5 : -0.5, gain: 0.12 }); }
    M(I.pulse(74, 1.2, { duty: 0.5, slide: (u) => -1900 * Math.pow(clamp(u / 1.2, 0, 1), 0.7) }), CUE.drain, { bus: 'chip', gain: 0.16, rev: 0.2 });
    cue('knees', CUE.knees);
    S(X.thump({ vel: 0.7 }), CUE.knees, { pan: -0.3, gain: 0.5 }); S(X.thump({ vel: 0.7 }), CUE.knees + 0.04, { pan: 0.3, gain: 0.5 });
    S(F.cloth(0.4, { seed: 9, thump: 0.5 }), CUE.knees, { gain: 0.4 });
  }

  // ================================================================= EMPTY (118 – 123): the last light; the dry click
  {
    flip(cue('coverFlip3', CUE.coverFlip3), { pan: 0.35 });
    cue('reset4', CUE.reset4);
    slam(CUE.reset4, 'swallowed', { pan: 0.35 });
    S(F.lampTick({ f: 5200 }), CUE.reset4 + 0.09, { pan: 0.35, gain: 0.35 });
    S2(F.pressSwoosh(0.55, { n: 8, gold: true, seed: 0.135, span: 0.6 }), CUE.reset4 + 0.02, { gain: 0.8, until: CUE.swallow - 0.03, cutFade: 0.03 });
    gliss(kotoN, 69, 86, CUE.reset4 + 0.03, 0.25, { pan: 0.1, gain: 0.22, until: CUE.swallow - 0.03 });
    M(I.trumpet(81, CUE.swallow - CUE.reset4, { dyn: 0.9, a: 0.05 }), CUE.reset4, { pan: 0.3, gain: 0.16, until: CUE.swallow - 0.03 });
    cue('swallow', CUE.swallow);
    S(F.gulp(), CUE.swallow, { pan: 0, gain: 0.6, room: 0.15 });
    S(F.sweep(0.25, 6000, 400, { seed: 0.62, peak: 0.01, rise: 0.4 }), CUE.swallow, { gain: 0.6 });
    S(X.click({ f: 1800, seed: 0.36 }), CUE.swallow, { gain: 0.5 });
    const sh = F.shimmer(0.45, { n: 8, gold: true, seed: 0.62, span: 0.6 });
    const rl = F.reverse(sh[0].subarray(0, Math.round(0.75 * SR))), rr = F.reverse(sh[1].subarray(0, Math.round(0.75 * SR)));
    S2([rl, rr], CUE.swallow + 0.04, { gain: 0.75, room: 0.2 });
    brassChord(I.lowBrass, [38, 44], CUE.swallow, CUE.emptyPress - CUE.swallow, { gain: 0.2, dyn: 0.8, glide: (u) => -300 * clamp(u / 1.4, 0, 1), expr: (u) => Math.exp(-u / 0.6) });
    M(I.sho([74, 75, 79, 81, 86], CUE.emptyPress - CUE.swallow + 0.5, { a: 0.5, r: 0.2, seed: 136 }), CUE.swallow + 0.05, { bus: 'clear', gain: 0.9, rev: 0.45 });
    S(F.flipCover({ vel: 0.6 }), CUE.emptyPress - 0.4, { pan: 0.35, gain: 0.3, room: 0.05 });
    S(F.plasticClick(), cue('emptyPress', CUE.emptyPress), { pan: 0.35, gain: 0.85, room: 0 });
    S(F.sadWobble(0.9), CUE.emptyPress + 0.08, { pan: 0.35, gain: 0.3, room: 0.05 });
    S(X.air(SEC.gift + 2 - CUE.swallow, { seed: 0.27, vel: 0.8 }), CUE.swallow, { pan: -0.2, gain: 0.3, room: 0 });
    S(F.cloth(0.6, { seed: 21, thump: 0.8 }), cue('slump', CUE.slump), { pan: 0.35, gain: 0.55 });
    S(X.thump({ vel: 0.35 }), CUE.slump, { pan: 0.35, gain: 0.3 });
  }

  // ================================================================= GIFT (123 – 133): slow and close — her compute, freely given
  {
    // she looks at her potato: a tender koto, the steam's hiss rising, a warm hum
    const tp = cue('lookPotato', CUE.lookPotato);
    kotoN(50, tp, { pan: -0.2, gain: 0.3 }); celN(86, tp + 0.02, { pan: -0.2, gain: 0.08, sustain: 1.5 });
    S(X.steam(CUE.charge - tp, { vel: 0.8 }), tp, { pan: -0.2, gain: 0.32, room: 0 });
    S(F.warmHum(1.6, { seed: 31 }), tp + 0.2, { pan: -0.2, gain: 0.25 });
    M(I.sho([74, 81], CUE.decide - tp + 0.5, { a: 0.8, r: 0.4, seed: 123 }), tp, { bus: 'clear', gain: 0.5, rev: 0.5 });
    // she decides: a soft bell, two koto notes that resolve
    const td = cue('decide', CUE.decide);
    M(I.rin(mtof(86), { dur: 2.5, vel: 0.5 }), td, { pan: -0.2, gain: 0.28, rev: 0.55 });
    kotoN(69, td + 0.1, { pan: -0.25, gain: 0.24 }); kotoN(74, td + 0.45, { pan: -0.25, gain: 0.26 });
    // she shuffles over on her knees
    cue('crawl', CUE.crawl);
    [0, 0.42, 0.84, 1.26].forEach((d, k) => { S(F.cloth(0.25, { seed: 31 + k, thump: 0.5 }), CUE.crawl + d, { pan: -0.2 + 0.1 * k, gain: 0.35 }); harpN([62, 66, 69, 74][k], CUE.crawl + d + 0.01, { pan: -0.1 + 0.08 * k, gain: 0.1 }); });
    // she holds it out: her motif, slow and tender
    cue('offer', CUE.offer);
    line(kotoN, CUE.offer, stretch(until(LAUREN_HEAD, 2), 1.6), { gain: 0.3, pan: -0.15 });
    line(celN, CUE.offer, stretch(until(LAUREN_HEAD, 2), 1.6), { gain: 0.07, pan: -0.2 });
    pad('Gadd9', CUE.offer, CUE.place - CUE.offer + 0.3, { a: 0.5, r: 0.3, gain: 0.03, bright: 0.25 });
    harpN(81, cue('tiboLook', CUE.tiboLook), { pan: 0.25, gain: 0.14 });
    // she sets it on his button
    cue('place', CUE.place);
    S(X.fump({ f: 200, seed: 0.41 }), CUE.place + 0.35, { pan: 0, gain: 0.45 }); S(X.puff({ vel: 0.7 }), CUE.place + 0.4, { pan: 0, gain: 0.35 });
    S(F.flipCover({ vel: 0.7 }), CUE.place - 0.6, { pan: 0.25, gain: 0.3 });
    // warmth flows in
    cue('warmth', CUE.warmth);
    S(F.warmHum(2.0), CUE.warmth, { pan: 0, gain: 0.55 });
    gliss(harpN, 62, 93, CUE.warmth + 0.03, 0.9, { pan: 0.2, gain: 0.18 });
    pad('Dadd9', CUE.warmth, CUE.nod - CUE.warmth + 0.1, { a: 0.6, r: 0.3, gain: 0.04, bright: 0.3, expr: (u) => 0.3 + 0.7 * u / (CUE.nod - CUE.warmth) });
    M(I.sho([74, 76, 78, 81, 86], CUE.nod - CUE.warmth + 0.4, { a: 0.8, r: 0.5 }), CUE.warmth, { gain: 0.5, rev: 0.45 });
    // the 28 lights relight gold, one by one: an ascending ladder of bells
    cue('relight', CUE.relight);
    const ladderNotes = YO(62, 93);
    const L28 = Array.from({ length: 28 }, (_, k) => ladderNotes[Math.floor(k / 2)] + (k % 2 ? 12 : 0));
    S2(F.bellLadder(L28, 1.4, { gain: 0.3 }), CUE.relight, { gain: 1.0, room: 0.25 });
    S(F.lampTick({ f: 5800 }), CUE.relight, { pan: 0.3, gain: 0.4 });
    cue('lookAt', CUE.lookAt);
    harpN(74, CUE.lookAt, { pan: 0.2, gain: 0.12 });
    // a look, a nod: one clack — the union theme begins (horns + strings; harp and koto rising)
    S(I.hyoshigi({ vel: 1.0, seed: 0.9 }), cue('nod', CUE.nod), { gain: 0.75, room: 0.3 });
    const tU = CUE.nod, cut = CUE.freezeFrom, endU = (cut - tU) / SPB;
    const swell = (t) => 0.55 + 0.45 * clamp((t - tU) / (cut - tU), 0, 1);
    brassLine(I.horn, tU, UNION, { gain: 0.3, dyn: 1.05, pan: 0.05, legato: 0.96, until: cut });
    brassLine(I.trumpet, CUE.charge, until(shift(UNION, -(CUE.charge - tU) / SPB).filter(([b]) => b >= -1e-6), endU), { gain: 0.16, dyn: 1.2, pan: 0.2, until: cut });
    strLine(tU, UNION, { gain: 0.075, pan: -0.3, until: cut });
    strLine(tU, UNION, { gain: 0.05, pan: -0.45, oct: -12, until: cut });
    wind(tU, UNION, { type: 'fue', gain: 0.18, pan: 0.15, until: cut });
    chordTrack(tU, UNION_HARM, endU, { gain: 0.045, bright: 0.45, a: 0.08, until: cut });
    for (let t = tU, e = 0; t < cut - 1e-6; t += 0.125, e++) { const c = CH[chordAtTrack(tU, UNION_HARM, t)]; const arp = [c[1], c[2], c[3], c[4], c[5], c[4], c[3], c[2]]; (e % 2 ? harpN : kotoN)(arp[e % 8] + 12, t, { pan: e % 2 ? 0.3 : -0.3, gain: 0.1 * swell(t), until: cut }); }
    lowOst(tU, cut, (t) => rootOf(chordAtTrack(tU, UNION_HARM, t)), { gain: 0.18, until: cut });
    for (let t = tU; t < CUE.charge - 1e-6; t += SPB) drum('nagado', t, 0.4);
  }

  // ================================================================= DEFEAT (133 – 148.5): the charge, the freeze, the slam, the
  // ring, the grey, the swell, the EXPLOSION — v4: musical and continuous (no dead-air cuts, no noise bursts, no
  // clank / rewind / bit-crush): a tonal build, a held breath, one clean orchestral boom, a bell-chord capture
  {
    // the charge: a taiko roll and the strings climbing an A-sus, a shō swelling, gold light builds
    const cut = CUE.freezeFrom;
    cue('charge', CUE.charge);
    drum('odaiko', CUE.charge, 1.0);
    S(F.warmHum(cut - CUE.charge + 0.3, { seed: 145 }), CUE.charge, { gain: 0.4, until: cut + 0.08 });
    roll('nagado', CUE.charge + bt(0.5), cut, { v0: 0.3, v1: 0.9, gap0: 0.125, gap1: 0.05, until: cut });
    roll('shime', CUE.charge, cut, { v0: 0.2, v1: 0.7, gap0: 0.0625, gap1: 0.0625, until: cut });
    [[69, -0.3], [76, 0.3], [81, -0.15], [86, 0.15]].forEach(([n, pan], k) => M(I.strings(n, cut - CUE.charge + 0.2, { voices: 4, a: 1.2, r: 0.15, bright: 0.45, vib: 8, trem: true, tremRate: 14, expr: (u) => 0.25 + 0.75 * clamp(u / (cut - CUE.charge), 0, 1), seed: 140 + k }), CUE.charge + 0.1 * k, { pan, gain: 0.05, rev: 0.4, tag: 'strings', until: cut + 0.06 }));
    M(I.sho([69, 76, 81, 83], cut - CUE.charge + 0.2, { a: 1.4, r: 0.1 }), CUE.charge, { gain: 0.42, rev: 0.4, until: cut + 0.06 });
    M(I.cymbalSwell(cut - CUE.charge, { vel: 0.5, curve: 2.4 }), CUE.charge, { gain: 0.22, until: cut });
    // FREEZE: the world holds its breath — the build's reverb rings on under a held, glassy shō; the brush
    // paints the sunrise circle (soft, dry paper) and a rin rings as it closes
    cue('freezeFrom', cut);
    M(I.sho([81, 88, 93], CUE.slamBig - cut - 0.1, { a: 0.25, r: 0.3 }), cut, { gain: 0.3, rev: 0.6, bus: 'clear' });
    S(I.whoosh(0.85, { f0: 260, f1: 1100, peak: 0.55, seed: 0.147 }), cue('circle', CUE.circle), { pan: 0, gain: 0.3, room: 0.35 });
    S(F.brushStroke(0.8, { vel: 0.7 }), CUE.circle, { pan: 0, gain: 0.12, room: 0.35 });
    gliss(kotoN, 74, 98, CUE.circle + 0.05, 0.7, { pan: 0, gain: 0.12 });
    M(I.rin(mtof(81), { dur: 2.5, vel: 0.6 }), CUE.circle + 0.8, { pan: 0, gain: 0.3, rev: 0.6 });
    // SLAM: a clean taiko DON on the white frames — a reverse swell (an in-breath) — BOOM on the orchestra
    S(F.subThump({ vel: 0.7, bell: 0 }), cue('slamBig', CUE.slamBig), { gain: 0.5, room: 0.15 });
    drum('odaiko', CUE.slamBig, 0.8);
    // v5: the potato comes down on the button — the real dome's KA-CHUNK, huge, and the reset's bright chime
    S(F.domePress({ big: 1, vel: 1.0 }), CUE.slamBig, { pan: 0, gain: 0.55, room: 0.2 });
    M(I.rin(mtof(93), { dur: 1.6, vel: 0.7 }), CUE.slamBig + 0.01, { pan: 0, gain: 0.26, rev: 0.45 });
    celN(105, CUE.slamBig + 0.02, { pan: -0.15, gain: 0.12 }); celN(110, CUE.slamBig + 0.05, { pan: 0.15, gain: 0.1 });
    M(I.cymbalSwell(CUE.boom - CUE.slamBig - 0.02, { vel: 0.5, curve: 3 }), CUE.slamBig + 0.02, { gain: 0.24, rev: 0.2 });
    cue('boom', CUE.boom);
    S2(F.boomHit({ crash: false }), CUE.boom, { gain: 0.26, room: 0.1 });
    drum('odaiko', CUE.boom, 0.9, { v: 0 }); drum('odaiko', CUE.boom + 0.004, 0.6, { v: 1 });
    brassChord(I.lowBrass, [38, 45, 50], CUE.boom, 1.1, { gain: 0.2, dyn: 1.2, a: 0.02, expr: (u) => Math.exp(-u / 0.6) });
    brassChord(I.horn, [57, 62, 66, 69], CUE.boom, 1.0, { gain: 0.16, dyn: 1.1, a: 0.02, expr: (u) => Math.exp(-u / 0.5) });
    M(I.cymbal({ vel: 0.6, decay: 1.6, len: 2.5, seed: 81 }), CUE.boom, { gain: 0.2, rev: 0.4 });
    // v5: the pillar of gold light out of the button — a rising rush of air, a golden shimmer, a bright shō chord
    S(I.whoosh(1.1, { f0: 180, f1: 2600, peak: 0.25, rise: 0.6, seed: 0.88 }), CUE.boom + 0.02, { pan: 0, gain: 0.32 });
    S2(F.shimmer(1.6, { n: 16, gold: true, seed: 0.161, at: CUE.boom + 0.05, avoid: busy }), CUE.boom + 0.05, { gain: 0.28 });
    M(I.sho([69, 76, 81, 88], 1.5, { a: 0.08, r: 0.6, seed: 91 }), CUE.boom, { gain: 0.5, rev: 0.5 });
    // the great gold ring flies to Muse: a soft air rush, a harp glissando, trumpets and horns climbing
    const rf = CUE.ringFly, rl = CUE.ringLock;
    cue('ringFly', rf);
    S(I.whoosh(rl - rf, { f0: 250, f1: 1600, peak: 0.6, seed: 0.83 }), rf, { pan: 0.1, gain: 0.3 });
    brassChord(I.trumpet, [69, 74, 76], rf + 0.1, rl - rf - 0.1, { gain: 0.14, dyn: 1.0, a: 0.3, expr: (u) => 0.3 + 0.7 * u / (rl - rf) });
    brassChord(I.horn, [57, 62, 64], rf + 0.1, rl - rf - 0.1, { gain: 0.15, dyn: 1.0, a: 0.3, expr: (u) => 0.3 + 0.7 * u / (rl - rf) });
    gliss(harpN, 62, 98, rf + 0.15, rl - rf - 0.25, { pan: 0.3, gain: 0.14 });
    roll('shime', rf + 0.3, rl - 0.06, { v0: 0.15, v1: 0.5, gap0: 0.0625, gap1: 0.0625 });
    // v5: its sparkling comet tail
    S2(F.comet(rl - rf, { seed: 152, at: rf, avoid: busy }), rf, { gain: 0.2 });
    // it locks round its belly: a great temple-bell chord in A (gong + rin + horns), the odaiko — captured
    cue('ringLock', rl);
    // v5: THE STRIKE — a deep plush THWUMP (sub, a body blow, a soft burst of air) right under the bell chord, the
    // big drums doubled, a crash
    S(F.subThump({ vel: 1.0, bell: 0 }), rl, { gain: 0.55, room: 0.1 });
    S(F.pow({ f: 58, vel: 1.2, seed: 0.42 }), rl, { pan: 0.05, gain: 0.5, room: 0.1 });
    S2(X.fwoomp(), rl + 0.01, { gain: 0.3, room: 0.05 });
    drum('odaiko', rl + 0.004, 1.0, { v: 2 }); drum('nagado', rl, 0.9);
    M(I.cymbal({ vel: 0.8, decay: 1.8, len: 3, seed: 83 }), rl, { gain: 0.22, rev: 0.35 });
    M(I.gong({ vel: 0.7, f0: 110, len: 4 }), rl, { pan: 0, gain: 0.35, rev: 0.4 });
    M(I.rin(mtof(69), { dur: 3.5, vel: 0.8 }), rl, { pan: -0.2, gain: 0.32, rev: 0.5 }); M(I.rin(mtof(76), { dur: 3, vel: 0.6 }), rl + 0.02, { pan: 0.2, gain: 0.26, rev: 0.5 });
    drum('odaiko', rl, 0.9);
    brassChord(I.horn, [57, 64, 69], rl, 0.9, { gain: 0.18, dyn: 1.1, a: 0.02, expr: (u) => 0.5 + 0.5 * Math.exp(-u / 0.2) });
    brassChord(I.trumpet, [76, 81], rl, 0.7, { gain: 0.12, dyn: 1.1, a: 0.02, expr: (u) => 0.5 + 0.5 * Math.exp(-u / 0.15) });
    pad([33, 45], rl, CUE.swellFrom - rl, { trem: true, tremRate: 10, a: 0.6, r: 0.4, gain: 0.045, bright: 0.25 });
    // the Spark slips out of its paw and floats home on a rising celesta
    cue('sparkYank', CUE.sparkYank);
    S(X.puff({ vel: 0.5 }), CUE.sparkYank, { pan: 0.1, gain: 0.25 });
    YO(86, 105).forEach((n, k, a) => { const t = CUE.sparkYank + 0.08 + k * (1.4 / a.length); if (!busy(t)) celN(n, t, { pan: -0.2 + 0.05 * k, gain: 0.13 }); });
    // grey spreads from the ring: its music box winds down — each tooth later and a little flatter (no crush)
    cue('greyFrom', CUE.greyFrom);
    const gy = CUE.greyFrom, gEnd = CUE.swellFrom;
    {
      let t = gy + 0.15, k = 0;
      const dying = [...CHIP_IN, ...shift(CHIP_IN, 8)];
      while (t < gEnd - 0.2 && k < dying.length) {
        const u = (t - gy) / (gEnd - gy), [, l, n] = dying[k], d = bt(l) * (1 + 1.4 * u);
        if (!busy(t)) M(I.musicBox(n, { cents: -20 - 90 * u * u, vel: 1 - 0.5 * u }), t, { bus: 'chip', gain: 0.3 * (1 - 0.5 * u), pan: 0.1, rev: 0.3 });
        t += d; k++;
      }
    }
    // gold light through its seams: soft plush pops and a golden shimmer
    cue('crackFrom', CUE.crackFrom);
    [0, 0.42, 0.8, 1.15, 1.45, 1.75, 2.0].forEach((d, k) => { const t = CUE.crackFrom + d; if (k === 0 || !busy(t)) S(F.plushHop({ f: 420 + 60 * k, seed: 0.3 + k * 0.07 }), t, { pan: [-0.1, 0.35, -0.4, 0.2, -0.25, 0.1, -0.3][k], gain: 0.24 }); });
    S2(F.shimmer(2.2, { n: 14, gold: true, seed: 0.153, at: CUE.crackFrom + 0.1, avoid: busy }), CUE.crackFrom + 0.1, { gain: 0.24 });
    M(I.rin(mtof(93), { dur: 2.5, vel: 0.45 }), CUE.crackFrom, { pan: 0.2, gain: 0.22, rev: 0.5 });
    // the SWELL: it puffs up, trembling — strings climbing in a long crescendo, a taiko roll accelerating,
    // the plush creaking higher and higher, a cymbal swell into the burst
    const ts = cue('swellFrom', CUE.swellFrom), tx = CUE.shatter, DS = tx - ts;
    [[57, -0.4], [64, 0.4], [69, -0.2], [73, 0.2], [76, 0]].forEach(([n, pan], k) => M(I.strings(n, DS + 0.05, { voices: 4, a: 0.6, r: 0.05, bright: 0.55, vib: 10, trem: true, tremRate: 12, expr: (u) => 0.2 + 0.8 * clamp(u / DS, 0, 1) ** 1.5, seed: 160 + k }), ts, { pan, gain: 0.055, rev: 0.35, tag: 'strings', until: tx + 0.02 }));
    roll('nagado', ts + 0.2, tx - 0.05, { v0: 0.2, v1: 1.0, gap0: 0.16, gap1: 0.04 });
    roll('shime', ts + 0.6, tx - 0.05, { v0: 0.15, v1: 0.7, gap0: 0.0625, gap1: 0.0625 });
    for (let k = 0; k < 7; k++) { const t = ts + 0.2 + DS * (1 - Math.pow(1 - (k + 0.5) / 7, 1.6)) * 0.95; if (!busy(t)) S(F.squeak({ f: 600 + 140 * k }), t, { pan: R.range(-0.5, 0.5), gain: 0.14 + 0.02 * k }); }
    M(I.cymbalSwell(DS, { vel: 0.7, curve: 2.6 }), ts, { gain: 0.3, until: tx });
    // the EXPLOSION: a huge soft FWOOMP of cloud — sub, gong, the orchestra on D, a roar of air — and the
    // puffs pattering out; then they billow and hang (an airy wash), and pop into petals
    cue('shatter', tx);
    S2(X.fwoomp(), tx, { gain: 0.6, room: 0.05 });
    S(F.subThump({ vel: 0.8, bell: 0 }), tx, { gain: 0.45, room: 0.1 });
    M(I.gong({ vel: 0.9, f0: 98, len: 5 }), tx, { pan: 0, gain: 0.3, rev: 0.45 });
    drum('odaiko', tx, 1.1, { v: 0 }); drum('odaiko', tx + 0.005, 0.8, { v: 2 });
    brassChord(I.lowBrass, [38, 45, 50], tx, 1.2, { gain: 0.2, dyn: 1.25, a: 0.01, expr: (u) => Math.exp(-u / 0.5) });
    brassChord(I.horn, [62, 66, 69, 74], tx, 1.2, { gain: 0.16, dyn: 1.2, a: 0.01, expr: (u) => Math.exp(-u / 0.5) });
    M(I.cymbal({ vel: 0.8, decay: 1.8, len: 3, seed: 160 }), tx, { gain: 0.24, rev: 0.4 });
    S2(F.roar(2.2, { rise: 0.05, fall: 0.8 }), tx + 0.02, { gain: 0.22, room: 0.05 });
    for (let k = 0; k < 22; k++) { const t = tx + 0.12 + k * 0.06 + R.range(-0.02, 0.02); if (!busy(t)) S(F.plushHop({ f: 460 + 45 * (k % 7), seed: k * 0.07 }), t, { pan: R.range(-0.8, 0.8), gain: 0.12 }); }
    S(X.air(3.0, { seed: 0.62, vel: 0.8 }), tx + 0.3, { pan: 0, gain: 0.15, room: 0 });
    cue('splash', CUE.splash);
    // v5: gravity takes the puffs — a long falling whoosh (pitch dropping) as they tumble past the cliff lip,
    // then soft, muffled cloud thumps as they sink into the cloud sea one after another; petals come with the bloom
    cue('puffWave', CUE.puffWave);
    S(I.whoosh(2.2, { f0: 1500, f1: 160, peak: 0.35, seed: 0.66 }), tx + 0.55, { pan: 0, gain: 0.34 });
    S(I.whoosh(1.6, { f0: 1100, f1: 120, peak: 0.45, seed: 0.81 }), tx + 1.0, { pan: 0.3, gain: 0.22 });
    for (let k = 0; k < 9; k++) { const t = tx + 1.7 + k * 0.2 + R.range(-0.05, 0.05); if (!busy(t)) S2(X.fwoomp(), t, { gain: 0.07 + 0.025 * (k % 3), room: 0.1 }); }
    S2(F.petals(2.6, { seed: 0.53 }), CUE.bloom + 0.3, { gain: 0.4, room: 0.2 });
    // the build into the bloom: strings rise D-E-G-A over G – Em7 – A7sus4; a harp and koto shimmer
    const bld = CUE.bloom - bt(5);
    strLine(bld, [[0, 2, 74], [2, 1.5, 76], [3.5, 0.75, 79], [4.25, 0.75, 81]], { gain: 0.06, pan: -0.3, a: 0.2, until: CUE.bloom });
    strLine(bld, [[0, 2, 62], [2, 1.5, 64], [3.5, 0.75, 67], [4.25, 0.75, 69]], { gain: 0.045, pan: -0.45, a: 0.2, until: CUE.bloom });
    chordTrack(bld, [[0, 'G'], [2, 'Em7'], [3.5, 'A7sus4']], 5, { gain: 0.04, bright: 0.35, a: 0.4, expr: (u) => 0.4 + 0.6 * u / bt(5), until: CUE.bloom });
    gliss(harpN, 62, 93, bld + bt(1), 1.2, { pan: 0.3, gain: 0.12 });
    roll('nagado', CUE.bloom - bt(3), CUE.bloom - 0.1, { v0: 0.15, v1: 0.85, gap0: 0.16, gap1: 0.05 });
    M(I.cymbalSwell(bt(4), { vel: 0.6 }), CUE.bloom - bt(4), { gain: 0.3, until: CUE.bloom - 0.04 });
    // BLOOM: the restoration theme — tutti on D add9 (the union's withheld D6 at last), koto/harp glissandi
    const tb = cue('bloom', CUE.bloom), tAfter = SEC.after;
    drum('odaiko', tb, 1.25, { v: 0 }); drum('odaiko', tb + 0.005, 0.9, { v: 2 }); drum('nagado', tb, 0.8); M(I.tsuke({ vel: 1.0, seed: 0.5 }), tb, { gain: 0.55, rev: 0.3 });
    M(I.cymbal({ vel: 1.0, decay: 1.4, len: 3.5, seed: 1 }), tb, { gain: 0.36, rev: 0.35 });
    const sfz = (u) => 0.4 + 0.6 * Math.exp(-u / 0.12);
    brassChord(I.trumpet, [74, 76, 78, 81], tb, 0.95, { gain: 0.17, dyn: 1.3, expr: sfz });
    brassChord(I.horn, [57, 62, 66, 69], tb, 0.95, { gain: 0.19, dyn: 1.3, expr: sfz });
    brassChord(I.lowBrass, [38, 45, 50], tb, 0.95, { gain: 0.22, dyn: 1.3, expr: sfz });
    M(I.sho([76, 78, 81, 83, 88], 2.0, { a: 0.15, r: 0.8, seed: 77 }), tb, { gain: 0.9, rev: 0.45 });
    gliss(harpN, 62, 98, tb + 0.03, 0.6, { pan: 0.3, gain: 0.2 });
    gliss(kotoN, 62, 98, tb + 0.05, 0.6, { pan: -0.3, gain: 0.18 });
    duck.push([tb + 0.16, -5, 0.06, 0.1, 0.3]); // after the sforzando, the flowers get the air
    const endR = (tAfter + bt(1) - tb) / SPB;
    brassLine(I.trumpet, tb, RESTORE, { gain: 0.26, dyn: 1.2, until: tAfter + bt(2) });
    wind(tb, RESTORE.map(([b, l, n]) => [b, l, n, l >= 1 ? { grace: 2 } : undefined]), { type: 'fue', gain: 0.24, pan: 0.15, until: tAfter + bt(2) });
    strLine(tb, RESTORE, { gain: 0.07, pan: -0.35, until: tAfter + bt(2) });
    strLine(tb, RESTORE, { gain: 0.05, pan: -0.45, oct: -12, until: tAfter + bt(2) });
    chordTrack(tb, RESTORE_HARM, endR, { gain: 0.05, bright: 0.5, a: 0.06 });
    lowOst(tb + bt(1), tb + bt(6), (t) => rootOf(chordAtTrack(tb, RESTORE_HARM, t).replace('add9', '').replace('Gadd9', 'G')), { gain: 0.18 });
    for (let tt = tb + bt(1); tt < tb + bt(6) - 1e-6; tt += BAR / 2) {
      drum('odaiko', tt, 0.55);
      for (let e = 0; e < 4; e++) drum(e % 2 ? 'nagadoLo' : 'nagado', tt + e * 0.25, e === 0 ? 0.55 : e % 2 ? 0.25 : 0.4);
      for (let s = 0; s < 8; s++) drum('shime', tt + s * 0.125, s % 4 === 0 ? 0.45 : 0.2);
    }
    // a bell for every flower that blooms (kept clear of the cues)
    const yo = YO(86, 105);
    for (let k = 0; k < 26; k++) {
      const tt = tb + 0.25 + Math.pow(k / 26, 0.85) * (tAfter + 0.6 - tb) + R.range(-0.02, 0.02);
      if (busy(tt)) continue;
      M(I.bell(mtof(R.pick(yo)), { decay: R.range(0.25, 0.6), ratio: R() < 0.5 ? 3.5 : 2.76 }), tt, { pan: R.range(-0.8, 0.8), gain: 0.13 * R.range(0.6, 1), rev: 0.55, tag: 'bells' });
    }
    // the last of Muse — its bead eyes — goes with two friendly music-box teeth (yo now, not in)
    cue('eyesLast', CUE.eyesLast);
    [[0, 86], [0.07, 93]].forEach(([d, n]) => M(I.musicBox(n, { cents: 0 }), CUE.eyesLast + d, { bus: 'chip', gain: 0.5, pan: -0.1, rev: 0.3 }));
    S(X.pop({ f0: 700, seed: 0.57 }), CUE.eyesLast, { pan: -0.1, gain: 0.5 }); S(F.glint({ m: 100, vel: 0.8 }), CUE.eyesLast, { pan: -0.1, gain: 0.35 });
  }

  // ================================================================= AFTER (152 – 156): one held note, wind, birds, a temple bell
  {
    const t0 = SEC.after, t1 = SEC.sunset;
    M(I.sho([74], t1 - t0 + 0.6, { a: 0.3, r: 1.2, seed: 158, vel: 0.8 }), t0 - 0.5, { gain: 0.9, rev: 0.5 }); // the one held note (D), with the strings' D6
    M(I.strings(86, t1 - t0 - 0.5, { voices: 5, a: 0.1, r: 1.2, bright: 0.25, vib: 8, expr: (u) => Math.exp(-u / 2.5) }), CUE.eyesLast + bt(1), { pan: -0.2, gain: 0.05, rev: 0.5, tag: 'strings' });
    S(X.air(t1 - t0 + 3, { seed: 0.17 }), t0 - 0.3, { pan: -0.4, gain: 0.35, room: 0 });
    S(X.air(t1 - t0 + 3, { seed: 0.71 }), t0, { pan: 0.4, gain: 0.32, room: 0 });
    // the Spark floats down
    cue('floatDown', CUE.floatDown);
    S(F.glint({ m: 103 }), CUE.floatDown, { pan: 0.1, gain: 0.4, room: 0.3 });
    YO(86, 98).reverse().forEach((n, k) => celN(n, CUE.floatDown + 0.12 + k * 0.22, { pan: 0.1 - 0.05 * k, gain: 0.13 }));
    // they catch it
    S(X.chime(), cue('catch', CUE.catch), { gain: 0.55, room: 0.3 });
    S2(F.birdsong(t1 - t0, { seed: 9, gap: 0.8, at: t0 + 0.4, avoid: busy, vel: 1 }), t0 + 0.4, { gain: 0.6, room: 0.2 });
    S(F.templeBell({ f: 98, dur: 8 }), CUE.catch + bt(2), { pan: 0.25, gain: 0.45, room: 0.5 });
  }

  // ================================================================= SUNSET (156 – 162.5): the theme, tender
  {
    const t0 = cue('sunset', CUE.sunset), t1 = SEC.button;
    const th = themeBars(0, 3);
    M(I.rin(mtof(62), { dur: 5, vel: 1 }), t0, { pan: 0.2, gain: 0.5, rev: 0.5 }); kotoN(50, t0, { pan: 0.25, gain: 0.3 });
    wind(t0, themeBars(0, 2).map(([b, l, n], k) => [b, l, n, k === 0 ? { scoop: -100 } : undefined]), { gain: 0.26, pan: -0.1, rev: 0.45, vib: 26 });
    line(kotoN, t0 + 2 * BAR, themeBars(2, 3), { gain: 0.24, pan: -0.15 });
    M(I.sho([69, 74, 76, 81], t1 - t0, { a: 1.2, r: 1.0, vel: 0.7 }), t0, { gain: 0.55, rev: 0.4 });
    harmPads(t0, HARM_YO, 0, 3, { gain: 0.03, bright: 0.2, a: 0.5 });
    for (let t = t0, e = 0; t < t0 + 3 * BAR - 1e-6; t += SPB, e++) { if (busy(t)) continue; const c = CH[chordAt(HARM_YO, 0, t0, t)]; kotoN([c[1], c[2], c[3], c[4]][e % 4], t, { pan: 0.25, gain: 0.13 }); }
    S(X.step({ felt: true, seed: 0.12, vel: 0.5 }), cue('sit', CUE.sit), { pan: -0.2, gain: 0.4 }); S(F.cloth(0.3, { seed: 5, thump: 0.6 }), CUE.sit + 0.05, { pan: 0.2, gain: 0.35 });
    S(X.split(), cue('split', CUE.split), { gain: 0.7 });
    cue('bite', CUE.bite);
    S(X.bite(), CUE.bite, { pan: -0.2, gain: 0.65 }); S(X.bite({ vel: 0.9 }), CUE.bite + 0.03, { pan: 0.2, gain: 0.6 });
    kotoN(76, CUE.bite + 0.05, { pan: 0, gain: 0.2, oshide: 200, oshideAt: 0.2 });
    // theme bar 4 starts — the D never comes: the light blinks on, the glance interrupts
    line(kotoN, t0 + 3 * BAR, themeBars(3, 4), { gain: 0.22, pan: -0.15, until: CUE.clawdIn - 0.01 });
    pad(CH.A7sus4, t0 + 3 * BAR, CUE.clawdIn - t0 - 3 * BAR, { gain: 0.03, bright: 0.2, r: 0.15 });
  }

  // ================================================================= BUTTON (162.5 – 173.7): tomorrow's reset; Clawd; the glance; the last brawl
  {
    cue('lightOn', CUE.lightOn);
    S(F.lampTick({ f: 5200, vel: 1.2 }), CUE.lightOn, { pan: 0.3, gain: 0.5, room: 0.25 });
    M(I.bell(mtof(93), { decay: 0.5, ratio: 2.76 }), CUE.lightOn, { pan: 0.3, gain: 0.25, rev: 0.5 });
    // his smug little flourish as he holds it up
    [69, 74, 78].forEach((n, k) => shamN(n, CUE.lightOn + 0.55 + k * 0.09, { pan: 0.3, gain: 0.18, mute: 0.3 }));
    // v5c CLAWD: a chiptune waddle (a blip on every step), a two-note "hi!", her delighted gasp
    cue('clawdIn', CUE.clawdIn);
    for (let k = 0, t = CUE.clawdIn; t < CUE.clawdHi - 0.15; t += 0.154, k++) { M(I.pulse(k % 2 ? 79 : 81, 0.05, { duty: 0.25 }), t, { bus: 'chip', pan: -0.45 + 0.04 * k, gain: 0.16, rev: 0.15 }); S(X.click({ f: 2200 + 200 * (k % 2), seed: 0.3 + 0.03 * k }), t, { pan: -0.45 + 0.04 * k, gain: 0.08 }); }
    pad([62, 66, 69], CUE.clawdIn, CUE.clawdCharge - CUE.clawdIn, { gain: 0.03, bright: 0.3, a: 0.6, r: 0.2 });
    S(F.gasp({ vel: 0.7 }), CUE.clawdIn + 0.75, { pan: -0.2, gain: 0.32 });
    cue('clawdHi', CUE.clawdHi);
    [[0, 86], [0.13, 93]].forEach(([d, n]) => M(I.pulse(n, 0.1, { duty: 0.25 }), CUE.clawdHi + d, { bus: 'chip', pan: -0.25, gain: 0.3, rev: 0.3 }));
    celN(98, CUE.clawdHi + 0.3, { pan: -0.2, gain: 0.1 });
    // it spots her sleeping bots: a chip "!" — then trots over to them (a quicker blip walk, panning right)
    cue('clawdSee', CUE.clawdSee);
    [[0, 88], [0.07, 93]].forEach(([d, n]) => M(I.pulse(n, 0.06, { duty: 0.125 }), CUE.clawdSee + 0.05 + d, { bus: 'chip', pan: -0.2, gain: 0.26, rev: 0.25 }));
    cue('clawdGo', CUE.clawdGo);
    for (let k = 0, t = CUE.clawdGo; t < CUE.clawdCharge - 0.2; t += 0.125, k++) { M(I.pulse(k % 2 ? 81 : 83, 0.045, { duty: 0.25 }), t, { bus: 'chip', pan: -0.2 - 0.05 * k, gain: 0.14, rev: 0.15 }); S(X.click({ f: 2600 + 150 * (k % 2), seed: 0.5 + 0.03 * k }), t, { pan: -0.2 - 0.05 * k, gain: 0.08 }); }
    // the charge: arms up — a rising chiptune arpeggio, a string tremolo swell and a taiko roll into the spring-up;
    // a zap + an ascending pop for each bot it reaches
    const tc = cue('clawdCharge', CUE.clawdCharge), tp = CUE.powered;
    // the glow building: a rising hum, then the burst as its arms go up
    S(F.warmHum(CUE.clawdUp - tc + 0.2, { seed: 192 }), tc, { gain: 0.3, until: CUE.clawdUp + 0.15 });
    cue('clawdUp', CUE.clawdUp);
    M(I.pulse(74, 0.2, { duty: 0.25, slide: (u) => 1400 * u / 0.2 }), CUE.clawdUp, { bus: 'chip', pan: -0.3, gain: 0.28, rev: 0.25 });
    S(X.pop({ f0: 420, seed: 0.33 }), CUE.clawdUp, { pan: -0.3, gain: 0.3 });
    [[69, -0.3], [74, 0.3], [78, -0.15], [81, 0.15]].forEach(([n, pan], k) => M(I.strings(n, tp - tc + 0.1, { voices: 4, a: 0.4, r: 0.05, bright: 0.5, vib: 8, trem: true, tremRate: 14, expr: (u) => 0.3 + 0.7 * clamp(u / (tp - tc), 0, 1), seed: 190 + k }), tc, { pan, gain: 0.045, rev: 0.35, tag: 'strings', until: tp + 0.02 }));
    roll('shime', tc + 0.1, tp - 0.06, { v0: 0.2, v1: 0.8, gap0: 0.0625, gap1: 0.0625 });
    YO(74, 98).slice(0, 8).forEach((n, i) => { const t = CUE.botCharge[i], pan = -0.25 - 0.08 * i; M(I.pulse(n, 0.08, { duty: 0.25 }), t, { bus: 'chip', pan, gain: 0.22, rev: 0.25 }); S(X.pop({ f0: 520 + 40 * i, seed: 0.4 + 0.02 * i }), t + 0.01, { pan, gain: 0.18 }); S(F.crackle(0.2, { seed: 300 + i }), t - 0.2, { pan, gain: 0.16 }); celN(n + 12, t + 0.02, { pan, gain: 0.06 }); });
    // POWERED: the crew springs up — a warm tutti stab on D, a chip fanfare, the bots' cheer
    cue('powered', tp);
    drum('odaiko', tp, 1.0); drum('nagado', tp, 0.8);
    brassChord(I.horn, [62, 66, 69, 74], tp, 0.8, { gain: 0.18, dyn: 1.2, a: 0.02, expr: (u) => Math.exp(-u / 0.5) });
    brassChord(I.trumpet, [74, 78, 81], tp, 0.6, { gain: 0.12, dyn: 1.2, a: 0.02, expr: (u) => Math.exp(-u / 0.4) });
    M(I.cymbal({ vel: 0.7, decay: 1.4, len: 2.5, seed: 191 }), tp, { gain: 0.22, rev: 0.35 });
    [[0, 74], [0.07, 78], [0.14, 81], [0.21, 86]].forEach(([d, n]) => M(I.pulse(n, 0.09, { duty: 0.25 }), tp + d, { bus: 'chip', pan: -0.2, gain: 0.26, rev: 0.3 }));
    S2(F.feltCheer(), tp + 0.15, { gain: 0.35 });
    // his one little light blinks — a feeble tick each time; a deflating slide whistle
    for (let t = tp + 0.4; t < CUE.glance - 0.1; t += 0.625) S(F.lampTick({ f: 4400, vel: 0.5 }), t, { pan: 0.3, gain: 0.25 });
    S(X.slideWhistle(0.55, (u) => 900 * Math.pow(0.55, u)), tp + 0.55, { pan: 0.3, gain: 0.08 });
    // the glance: lightning crackles between them
    cue('glance', CUE.glance);
    S(F.crackle(CUE.lunge - CUE.glance, { seed: 175, at: CUE.glance, avoid: busy }), CUE.glance, { gain: 0.42, room: 0.1 });
    kotoN(93, CUE.glance, { pan: -0.35, gain: 0.2 }); shamN(81, CUE.glance + 0.08, { pan: 0.35, gain: 0.2, mute: 0.2 });
    M(I.tsuke({ vel: 0.7, seed: 0.17 }), CUE.glance, { gain: 0.35, rev: 0.25 });
    // both lunge — and the whole cast piles into one last brawl cloud: a quick, scrappy race tag
    const tl = cue('lunge', CUE.lunge), tEnd = CUE.claw;
    S(X.scramble(0.6, { seed: 77 }), tl, { gain: 0.5 });
    S(I.whoosh(0.4, { f0: 500, f1: 5000, peak: 0.3, seed: 0.2 }), tl, { gain: 0.45 });
    drum('odaiko', tl, 1.0); drum('nagado', tl, 0.9);
    for (let t = tl; t < tEnd - 1e-6; t += 0.125) if (!busy(t)) drum('shime', t, 0.3 + 0.3 * ((t - tl) / (tEnd - tl)));
    for (let t = tl + 0.25; t < tEnd - 1e-6; t += 0.5) if (!busy(t)) drum('nagado', t, 0.6);
    shamOst(tl, tEnd, [62, 62, 57, 62, 63, 62, 57, 58], { gain: 0.3, until: tEnd });
    const tag = [...stretch(inMode(LAUREN_HEAD), 0.5), [1.5, 0.75, 81, { scoop: -180 }]];
    wind(tl, tag, { type: 'fue', gain: 0.3, pan: 0.05, until: tEnd });
    line(kotoN, tl, stretch(inMode(LAUREN_HEAD), 0.5), { gain: 0.22, pan: -0.35, until: tEnd });
    pad('Dm', tl, tEnd - tl, { gain: 0.04, bright: 0.5, a: 0.03, r: 0.05 });
    // the brawl cloud and its hits (offsets from interact.js); after the claw it recedes behind the stinger
    const fb = cue('finalBrawl', CUE.finalBrawl);
    S(F.pow({ seed: 0.17, f: 75 }), fb, { gain: 0.55 }); S(F.dustPuff({ seed: 0.4 }), fb, { gain: 0.4 });
    S2(F.scuffle(DUR - fb, { seed: 176, at: fb, avoid: busy }), fb, { gain: 0.6 });
    [0.1, 0.45, 0.8, 1.15, 1.5, 1.9, 2.3, 2.7, 3.1].map((d) => fb + d).forEach((t, k) => {
      const late = t > CUE.claw + 0.05;
      if (Math.abs(t - CUE.blip) < 0.15 || (busy(t) && Math.abs(t - CUE.claw) > 0.004)) return;
      S(F.pow({ seed: 0.7 + 0.05 * k, f: 80 + 10 * (k % 3), vel: late ? 0.35 : 0.8 }), t, { pan: [-0.3, 0.3, 0, -0.2, 0.25][k % 5], gain: 0.5 });
      if (!late) [(x) => S(X.boing({ f0: 200, dur: 0.3, vel: 0.5 }), x, { gain: 0.25 }), (x) => S(F.squeak({ f: 1300 }), x, { gain: 0.3 }), (x) => S(X.woodblock({ f: 950, vel: 0.6 }), x, { gain: 0.3 })][k % 3](t);
    });
    // the brawl tag ends on a stab — and rolls on, quietly, behind the stinger
    M(I.tsuke({ vel: 0.8 }), tEnd, { gain: 0.45 });
    drum('odaiko', tEnd, 1.0); drum('nagado', tEnd, 0.8);
    brassChord(I.lowBrass, [38, 45, 50], tEnd, 0.25, { gain: 0.24, dyn: 1.1 });
    pad('Dm', tEnd, 0.2, { a: 0.01, r: 0.25, gain: 0.05, bright: 0.7 });
  }

  // ================================================================= STINGER (173.7 – 178.3): OpenClaw makes it — and is punted out (v5: ~1.6× slower)
  {
    // over the lip at last: a scramble, panting chip blips
    cue('claw', CUE.claw);
    S(X.scramble(0.6, { seed: 61 }), CUE.claw, { pan: -0.35, gain: 0.3 });
    [0.2, 0.42].forEach((d, k) => M(I.pulse(k ? 79 : 81, 0.07, { duty: 0.25 }), CUE.claw + d, { bus: 'chip', pan: -0.35, gain: 0.22, rev: 0.2 }));
    // it spots the brawl: a determined chip "hup!" and a scuttle of claw clicks
    cue('wave', CUE.wave);
    [[0, 81], [0.08, 88]].forEach(([d, n]) => M(I.pulse(n, 0.07, { duty: 0.25 }), CUE.wave + d, { bus: 'chip', pan: -0.3, gain: 0.3, rev: 0.25 }));
    for (let k = 0; k < 9; k++) S(X.click({ f: 2400 + 200 * (k % 2), seed: 0.6 + k * 0.03 }), CUE.wave + 0.14 + k * 0.075, { pan: -0.25, gain: 0.18 });
    // the dive: a rising chip zip into the cloud
    cue('mLeap', CUE.mLeap);
    M(I.pulse(76, 0.26, { duty: 0.25, slide: (u) => 1200 * u / 0.26 }), CUE.mLeap, { bus: 'chip', pan: -0.15, gain: 0.25, rev: 0.25 });
    // PUNTED: a pow from the cloud, a boing, a falling slide whistle as it sails out
    cue('mPunt', CUE.mPunt);
    S(F.pow({ seed: 0.71, f: 90, vel: 0.9 }), CUE.mPunt, { pan: -0.2, gain: 0.45 });
    S(X.boing({ f0: 260, dur: 0.35, vel: 0.6 }), CUE.mPunt + 0.02, { pan: -0.25, gain: 0.3 });
    S(X.slideWhistle(0.6, (u) => 1400 * Math.pow(0.45, u)), CUE.mPunt + 0.03, { pan: -0.35, gain: 0.12 });
    // splat on its back; a sad little chip slide
    cue('mLand', CUE.mLand);
    S(X.thump({ vel: 0.5 }), CUE.mLand, { pan: -0.35, gain: 0.35 }); S(F.plushHop({ f: 380, seed: 0.72 }), CUE.mLand + 0.01, { pan: -0.35, gain: 0.25 });
    [[0.18, 79], [0.33, 76], [0.48, 72]].forEach(([d, n]) => M(I.pulse(n, 0.1, { duty: 0.125 }), CUE.mLand + d, { bus: 'chip', pan: -0.35, gain: 0.2, rev: 0.3 }));
    // a petal settles on its belly: a soft chime
    cue('petal', CUE.petal);
    celN(98, CUE.petal, { pan: -0.35, gain: 0.12 });
    cue('blip', CUE.blip);
    M(I.pulse(74, 0.14, { duty: 0.125 }), CUE.blip, { bus: 'chip', gain: 0.4, pan: -0.35, rev: 0.4 });
  }

  return { B, send, N, duck, hits, energy, sfxSpans };
}
