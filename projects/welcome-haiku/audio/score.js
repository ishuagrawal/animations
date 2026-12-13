// audio/score.js — the arranger. buildScore() realizes audio/leadsheet.js as note events for audio/render.mjs.
// Pure and deterministic: a seeded PRNG drives humanization and strum offsets. No audio is rendered here.
import { B, BEAT } from '../src/core/timeline.js';
import { CHORDS, SECTIONS, MELODIES, HITS } from './leadsheet.js';

// ---------- pitch and chord helpers ----------
const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ACC = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
const mod12 = (n) => ((n % 12) + 12) % 12;

/** 'Bb4' -> 70, 'F5' -> 77, 'C7' -> 96. */
export function parsePitch(name) {
  const m = /^([A-G])(#|b)?(-?\d+)$/.exec(name);
  if (!m) throw new Error(`parsePitch: bad pitch "${name}"`);
  return (parseInt(m[3], 10) + 1) * 12 + NOTE_PC[m[1]] + ACC(m[2]);
}

// Chord qualities as semitone offsets from the root.
const QUALITY = {
  '': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'maj7': [0, 4, 7, 11],
  'sus4': [0, 5, 7], '7sus4': [0, 5, 7, 10], 'add9': [0, 4, 7, 14], 'maj7#11': [0, 4, 7, 11, 18], '5': [0, 7],
};

/** 'Fmaj7' -> { root: 5, pcs: [5,9,0,4], bassPc }. Slash chords ('C/E') take the bass from after the slash. */
export function parseChord(sym) {
  const [main, bass] = sym.split('/');
  const m = /^([A-G])(#|b)?(.*)$/.exec(main);
  if (!m || !Object.prototype.hasOwnProperty.call(QUALITY, m[3])) throw new Error(`parseChord: unknown "${sym}"`);
  const root = mod12(NOTE_PC[m[1]] + ACC(m[2]));
  const pcs = [...new Set(QUALITY[m[3]].map((i) => mod12(root + i)))];
  const bassPc = bass ? mod12(NOTE_PC[bass[0]] + ACC(bass[1])) : root;
  return { sym, root, pcs, bassPc };
}

const T = (bar, beat = 0) => B(bar, beat);           // seconds for (bar, beat)
const TB = (beats) => beats * BEAT;                   // seconds for a count of beats

const CH = CHORDS.map(([bar, beat, sym, beats]) => ({
  ...parseChord(sym), bar, beat, t0: T(bar, beat), t1: T(bar, beat) + TB(beats), beats,
}));
const chordIdx = (t) => { let k = 0; for (let i = 0; i < CH.length; i++) if (CH[i].t0 <= t + 1e-9) k = i; return k; };
const chordsIn = (bar0, bar1) => CH.map((_, i) => i).filter((i) => CH[i].bar >= bar0 && CH[i].bar < bar1);

const poolOf = (pcs, lo, hi) => { const out = []; for (let m = lo; m < hi; m++) if (pcs.includes(mod12(m))) out.push(m); return out; };

// Bass lives in E1–A2 (28–45); pick the octave nearest the F2 (41) territory.
const bassPc = (pc, target = 38) => {
  let best = null;
  for (let m = 28; m <= 45; m++) if (mod12(m) === pc && (best === null || Math.abs(m - target) < Math.abs(best - target))) best = m;
  return best;
};
const bassOct = (m) => (m + 12 <= 45 ? m + 12 : m - 12 >= 28 ? m - 12 : m);

// ---------- voicings with smooth voice leading (computed once, in chord order) ----------
const hausdorff = (a, b) => {
  let s = 0;
  for (const x of a) s += Math.min(...b.map((y) => Math.abs(x - y)));
  for (const y of b) s += Math.min(...a.map((x) => Math.abs(x - y)));
  return s;
};

/** Best n-note voicing of a chord inside [lo, hi]: covers the chord tones, moves least from `prev`. */
function voice(chord, lo, hi, n, prev, centre) {
  const pool = [];
  for (let m = lo; m <= hi; m++) pool.push(m);
  const pick = [];
  let best = null, bestCost = Infinity;
  const rec = (start) => {
    if (pick.length === n) {
      const pcSet = new Set(pick.map(mod12));
      let cost = 0;
      for (const pc of chord.pcs) if (!pcSet.has(pc)) cost += pc === chord.root ? 60 : 30;
      cost += 10 * (n - new Set(pick).size) + 3 * (n - pcSet.size);
      cost += prev ? hausdorff(pick, prev) : 2 * Math.abs(pick.reduce((s, x) => s + x, 0) / n - centre);
      cost += 0.5 * (Math.max(...pick) - Math.min(...pick));
      if (cost < bestCost) { bestCost = cost; best = pick.slice().sort((a, b) => a - b); }
      return;
    }
    for (let i = start; i < pool.length; i++) { pick.push(pool[i]); rec(i); pick.pop(); }
  };
  rec(0);
  return best;
}

const PAD = [], UKE = [], CHOIR = [];
{
  let pp = null, up = null, cp = null;
  CH.forEach((c, i) => {
    const n = c.pcs.length >= 4 ? 4 : 3;
    PAD[i] = voice(c, 60, 72, n, pp, 66); pp = PAD[i];          // pads: close voicings C4–C5
    UKE[i] = voice(c, 67, 81, 4, up, 74); up = UKE[i];          // uke: 4 notes in G4–A5
    CHOIR[i] = voice(c, 60, 72, n, cp, 66); cp = CHOIR[i];      // choir: same register as pads
  });
}

// ---------- seeded PRNG (deterministic humanization) ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Per-instrument reverb sends and pans (the arranging table).
const SEND = {
  pad: 0.35, choir: 0.35, celesta: 0.3, musicbox: 0.3, glock: 0.3, fmbell: 0.3, shimmer: 0.4,
  whistle: 0.25, flute: 0.25, uke: 0.18, harp: 0.18, pizz: 0.18, marimba: 0.18, bass: 0.04,
  kick: 0.06, brush: 0.06, clap: 0.06, shaker: 0.06, tambourine: 0.06,
};
const PAN = { uke: -0.25, marimba: 0.3, glock: 0.2, celesta: 0.35, musicbox: 0.1, harp: -0.4, flute: -0.15, whistle: 0 };
// Level trims (velocity multipliers, capped at 1). Measured per-voice level at equal velocity differs by
// ~17 dB (uke and pad are far quieter than glock or musicbox), so melody is pulled down and uke, pad and
// the percussion are pushed up to land roughly 6 dB under the melody, with bass round rather than loud.
const TRIM = {
  glock: 0.5, celesta: 0.6, musicbox: 0.6, marimba: 0.5, whistle: 0.6, flute: 0.6, fmbell: 1.0, shimmer: 1.6,
  uke: 2.4, pad: 5.0, choir: 1.4, harp: 1.6, pizz: 1.6, bass: 0.7, kick: 0.8, clap: 1.6, brush: 1.6,
  shaker: 2.0, tambourine: 2.5,
};
// Hit points: exact times that must not be humanized.
const HIT_T = [T(10, 2), T(11, 0), T(11, 2), T(13, 0), T(24, 0), T(24, 3), T(34, 3), T(41, 0)];
const isHit = (t) => HIT_T.some((h) => Math.abs(h - t) < 1e-9);

const P_VERSE = ['D', null, 'D', 'U', null, 'U', 'D', 'U'];                                  // D . D U . U D U (8ths)
const P_CHORUS = ['D', null, 'U', null, 'M', 'U', 'D', 'U', 'D', null, 'U', null, 'M', 'U', 'D', 'U']; // 16ths, M = mute chuck

export function buildScore() {
  const events = [];
  const rng = mulberry32(20261007);

  const add = (inst, t, midi, dur, vel, pan, opts = {}) => {
    events.push({ inst, t, midi, dur, vel: Math.min(1, vel * (TRIM[inst] ?? 1)), pan: pan ?? PAN[inst] ?? 0, send: SEND[inst] ?? 0.25, opts });
  };
  const mel = (key, fn) => MELODIES[key].forEach(([bar, beat, name, beats, v]) =>
    fn({ bar, beat, t: T(bar, beat), midi: parsePitch(name), dur: TB(beats), vel: v }));

  // Pad chord split into two events per the stereo spread: even voices panned -0.35, odd voices +0.35.
  const padChord = (i, { vel, attack = 0.9, release = 1.2, inst = 'pad', pads = PAD, t0 = CH[i].t0, t1 = CH[i].t1, vowel, overlap = 0.25 }) => {
    pads[i].forEach((m, k) => add(inst, t0, m, t1 - t0 + overlap, vel, k % 2 === 0 ? -0.35 : 0.35,
      inst === 'choir' ? { attack, release, vowel: vowel ?? 'ooh' } : { attack, release }));
  };

  // Ukulele strum: notes offset 8–14 ms; down = low to high, up = high to low and softer.
  const strum = (t, notes, down, vel, dur, mute = false) => {
    let off = 0;
    (down ? notes : [...notes].reverse()).forEach((m, k) => {
      if (k > 0) off += (8 + rng() * 6) / 1000;
      add('uke', t + off, m, dur, down ? vel : vel * 0.72, undefined, mute ? { mute: true } : {});
    });
  };
  // Strum grid: pattern cells of length `unit`; D = down, U = up, M = mute chuck.
  const grid = (t0, t1, unit, pattern, { vel, dur, uDur, mVel = 0.5 }) => {
    const n = Math.round((t1 - t0) / unit);
    for (let k = 0; k < n; k++) {
      const sym = pattern[k % pattern.length];
      if (!sym) continue;
      const t = t0 + k * unit, notes = UKE[chordIdx(t)];
      if (sym === 'D') strum(t, notes, true, vel, dur);
      else if (sym === 'U') strum(t, notes, false, vel, uDur);
      else strum(t, notes, true, mVel, 0.2 * BEAT, true);
    }
  };
  const bass = (t, midi, beats, vel) => add('bass', t, midi, TB(beats), vel, 0);
  // Root at the start of each chord whose bar falls in [b0, b1); beat-0 chords only.
  const rootsIn = (b0, b1, vel, scale = 0.9) => chordsIn(b0, b1).forEach((i) => {
    const c = CH[i]; bass(c.t0, bassPc(c.root), c.beats * scale, vel);
  });
  const harp = (b0, b1, vel) => {
    for (let b = b0 * 4; b < b1 * 4; b++) {
      const c = CH[chordIdx(TB(b))], seq = poolOf(c.pcs, 60, 79);
      add('harp', TB(b), seq[(b * 3) % seq.length], TB(2.5), vel);
    }
  };

  // ===== 0–4 intro-dawn: music box solo, very soft pad, distant harp, no drums =====
  mel('musicboxIntro', (n) => add('musicbox', n.t, n.midi, n.dur, n.vel ?? 0.66));
  chordsIn(0, 4).forEach((i) => padChord(i, { vel: 0.14, attack: 2.2, release: 2.5 }));
  harp(0, 4, 0.2);

  // ===== 4–8 verse-family: light uke strum, round bass, glock theme, brush + quiet shaker =====
  chordsIn(4, 8).forEach((i) => padChord(i, { vel: 0.2, attack: 0.9, release: 1.2 }));
  grid(T(4, 0), T(8, 0), BEAT / 2, P_VERSE, { vel: 0.3, dur: TB(0.9), uDur: TB(0.5) });
  chordsIn(4, 8).forEach((i) => {
    const c = CH[i], nxt = CH[i + 1];
    const r = bassPc(c.root), f = bassPc((c.root + 7) % 12);
    const nr = bassPc(nxt.root), pass = nr - 2 >= 28 ? nr - 2 : nr - 1;   // approach note into the next change
    bass(c.t0, r, 1.7, 0.62);
    bass(c.t0 + TB(2), f, 0.9, 0.5);
    bass(c.t0 + TB(3.5), pass, 0.45, 0.45);
  });
  mel('glockVerse', (n) => add('glock', n.t, n.midi, n.dur, n.vel ?? 0.72));
  for (let b = 4; b < 8; b++) {
    [1, 3].forEach((beat) => add('brush', T(b, beat), 60, TB(0.5), 0.5));
    for (let k = 0; k < 8; k++) add('shaker', T(b, k / 2), 60, 0.08, 0.3, k % 2 ? -0.25 : 0.25);
  }

  // ===== 8–10 wiggle: thin texture, pizz tiptoe on 8ths, celesta ornaments =====
  mel('wiggle', (n) => {
    if (n.bar === 9 && n.beat >= 2) add('pizz', n.t, n.midi, n.dur, n.vel ?? 0.5);   // the 16th-note tiptoe run
    else add('celesta', n.t, n.midi, n.dur, n.vel ?? 0.6);
  });
  for (let k = 0; k < 12; k++) {
    const t = T(8, 0) + k * BEAT / 2, lo = poolOf(CH[chordIdx(t)].pcs, 52, 64);
    add('pizz', t, lo[k % 2 ? Math.min(1, lo.length - 1) : 0], TB(0.25), 0.3);
  }
  rootsIn(8, 10, 0.38, 1.0);

  // ===== 10–14 hatch: suspense-comic, marimba stabs on the cracks, toddle, POP =====
  for (let k = 0; k < 16; k++) add('pizz', T(10, 0) + k * BEAT / 2, k % 2 ? 57 : 50, TB(0.3), 0.36);   // D3 A3 ostinato
  [[10, 2, 0.6], [11, 0, 0.8], [11, 2, 1.0]].forEach(([bar, beat, v]) => {       // crack1/2/3
    PAD[chordIdx(T(bar, beat))].forEach((m) => add('marimba', T(bar, beat), m, TB(1.2), v));
  });
  mel('toddle', (n) => add('pizz', n.t, n.midi, n.dur, n.vel ?? 0.55));
  rootsIn(10, 13, 0.45, 2 / 4);
  mel('haikuPop', (n) => add('celesta', n.t, n.midi, n.dur, n.vel ?? 0.75));
  add('bass', T(13, 0), 41, TB(2), 0.8, 0);                                     // POP: F bass
  chordsIn(13, 14).forEach((i) => padChord(i, { vel: 0.16, attack: 0.6, release: 2.0 }));   // warm pad swell on F

  // ===== 14–18 shy-tender: pad + celesta + flute, soft harp, no drums =====
  chordsIn(14, 18).forEach((i) => padChord(i, { vel: 0.16, attack: 1.8, release: 2.2 }));
  harp(14, 18, 0.2);
  mel('fluteShy', (n) => add('flute', n.t, n.midi, n.dur, n.vel ?? 0.62, undefined, { attack: 0.3 }));
  mel('celestaShy', (n) => add('celesta', n.t, n.midi, n.dur, n.vel ?? 0.55));
  chordsIn(14, 18).forEach((i) => {
    const c = CH[i];
    bass(c.t0, bassPc(c.root), 1.8, 0.34);
    bass(c.t0 + TB(2), bassPc(c.root), 1.8, 0.3);
  });

  // ===== 18–20 too-small: bouncy staccato bass, marimba motif, celesta copy, sliding whistle topple =====
  chordsIn(18, 20).forEach((i) => padChord(i, { vel: 0.14, attack: 0.6, release: 1.6 }));
  mel('sonnetMotif', (n) => add('marimba', n.t, n.midi, n.dur, n.vel ?? 0.68));
  mel('haikuCopy', (n) => add('celesta', n.t, n.midi, n.dur, n.vel ?? 0.7));
  [[18, 0, 41], [18, 1, 40], [18, 2, 38], [18, 3, 36], [19, 0, 38], [19, 1, 38], [19, 2, 36], [19, 3, 36]]
    .forEach(([bar, beat, m]) => add('bass', T(bar, beat), m, TB(0.35), bar === 18 ? 0.72 : 0.66, 0));
  for (let k = 0; k < 8; k++) strum(T(18, 0) + k * BEAT, UKE[chordIdx(T(18, 0) + k * BEAT)], true, 0.42, TB(0.25), true);
  add('whistle', T(19, 1), 60, 1.0, 0.7, 0, { glideFrom: 84, glideTime: 0.7 });  // topple: sliding whistle drop

  // ===== 20–22 gust: pad swells, flags tumble (glock), droop (flute), soft strums =====
  chordsIn(20, 22).forEach((i) => padChord(i, { vel: CH[i].bar === 20 ? 0.16 : 0.2, attack: 1.2, release: 2.0 }));
  mel('flagsTumble', (n) => add('glock', n.t, n.midi, n.dur, n.vel ?? 0.65));
  mel('droop', (n) => add('flute', n.t, n.midi, n.dur, n.vel ?? 0.55, undefined, { attack: 0.3 }));
  chordsIn(20, 22).forEach((i) => {
    const c = CH[i];
    bass(c.t0, bassPc(c.root), c.beats * 0.9, 0.45);
    strum(c.t0, UKE[i], true, 0.3, TB(1.4));
  });
  bass(T(21, 3), bassPc(9), 0.5, 0.42);                                          // A7 tension

  // ===== 22–24 zoom: driving marimba 16ths rising to 24, shaker 16ths, kick on every beat, 8th bass, pad riser =====
  const ZB = [60, 62, 67, 72];                                                   // register per chord (22,0 / 22,2 / 23,0 / 23,2)
  for (let k = 0; k < 32; k++) {
    const t = T(22, 0) + k * BEAT / 4, seg = Math.floor(k / 8), pool = poolOf(CH[chordIdx(t)].pcs, ZB[seg], ZB[seg] + 18);
    add('marimba', t, pool[(k % 8) % pool.length], 0.3, 0.5 + 0.35 * (k / 31), 0.3);
  }
  for (let b = 0; b < 8; b++) add('kick', T(22, 0) + b * BEAT, 60, 0.3, 0.85 + 0.1 * (b / 7), 0);
  for (let k = 0; k < 32; k++) add('shaker', T(22, 0) + k * BEAT / 4, 60, 0.08, 0.32 + 0.25 * (k / 31), k % 2 ? -0.25 : 0.25);
  for (let k = 0; k < 16; k++) {
    const t = T(22, 0) + k * BEAT / 2, c = CH[chordIdx(t)];
    const r = bassPc(c.root), f = bassPc((c.root + 7) % 12);
    add('bass', t, [r, r, f, r][k % 4], TB(0.4), 0.62 + 0.23 * (k / 15), 0);
  }
  [[22, 0, 60, 800, 0.22], [22, 2, 65, 1200, 0.26], [23, 0, 69, 1800, 0.3], [23, 1, 72, 2400, 0.34], [23, 2, 77, 3000, 0.38]]
    .forEach(([bar, beat, m, cut, v], k) => add('pad', T(bar, beat), m, T(24, 1.5) - T(bar, beat), v,
      k % 2 ? 0.35 : -0.35, { attack: 0.8, release: 0.4, cutoff: cut }));

  // ===== 24–26 tada: full stab, glock flourish, SILENCE 24,2–24,3, big F hit with claps, build into the chorus =====
  const iF24 = chordIdx(T(24, 0)), iF243 = chordIdx(T(24, 3));
  PAD[iF24].forEach((m) => add('marimba', T(24, 0), m, TB(1.0), 0.9));
  strum(T(24, 0), UKE[iF24], true, 0.85, TB(1.0));
  [77, 81, 84].forEach((m) => add('glock', T(24, 0), m, TB(1.2), 0.8));
  add('bass', T(24, 0), 41, 1.0, 0.92, 0);
  add('kick', T(24, 0), 60, 0.3, 1.0, 0);
  mel('tada', (n) => add('glock', n.t, n.midi, n.dur, n.vel ?? 0.8));
  strum(T(24, 3), UKE[iF243], true, 0.92, TB(1.2));
  [77, 81, 84].forEach((m) => add('glock', T(24, 3), m, TB(2), 0.85));
  PAD[iF243].forEach((m, k) => {
    add('pad', T(24, 3), m, TB(2), 0.32, k % 2 ? 0.35 : -0.35, { attack: 0.25, release: 1.5, cutoff: 2400 });
    add('marimba', T(24, 3), m, TB(1.0), 1.0);
  });
  add('bass', T(24, 3), 41, TB(1.5), 1.0, 0);
  add('kick', T(24, 3), 60, 0.3, 1.0, 0);
  add('clap', T(24, 3), 60, 0.2, 0.9, 0);
  grid(T(25, 0), T(26, 0), BEAT / 2, P_VERSE, { vel: 0.5, dur: TB(0.9), uDur: TB(0.5) });
  chordsIn(25, 26).forEach((i) => padChord(i, { vel: 0.2, attack: 0.4, release: 1.0 }));
  bass(T(25, 0), 34, 2, 0.7);
  bass(T(25, 2), 36, 2, 0.7);
  add('kick', T(25, 0), 60, 0.3, 0.75, 0);
  add('kick', T(25, 2), 60, 0.3, 0.8, 0);
  add('clap', T(25, 1), 60, 0.2, 0.55, 0);
  add('clap', T(25, 3), 60, 0.2, 0.55, 0);
  for (let k = 0; k < 8; k++) add('shaker', T(25, 0) + k * BEAT / 2, 60, 0.08, 0.3 + 0.2 * (k / 7), k % 2 ? -0.25 : 0.25);
  mel('pickup', (n) => add('whistle', n.t, n.midi, n.dur, n.vel ?? 0.7));

  // ===== 26–32 chorus-dance: busy uke 16ths, bouncy bass, full drums, whistle + glock octave, marimba off-beats =====
  chordsIn(26, 32).forEach((i) => padChord(i, { vel: 0.2, attack: 0.35, release: 0.8 }));
  grid(T(26, 0), T(32, 0), BEAT / 4, P_CHORUS, { vel: 0.56, dur: TB(0.8), uDur: TB(0.5), mVel: 0.5 });
  chordsIn(26, 32).forEach((i) => {
    const c = CH[i], r = bassPc(c.root), o = bassOct(r), f = bassPc((c.root + 7) % 12);
    for (let k = 0; k < c.beats * 2; k++) {                  // root / octave pop / fifth / octave pop
      const pat = [r, o, f, o][k % 4];
      add('bass', c.t0 + k * BEAT / 2, pat, TB(k % 2 ? 0.3 : 0.45), k % 4 === 0 ? 0.8 : k % 4 === 2 ? 0.7 : 0.52, 0);
    }
  });
  for (let b = 26; b < 32; b++) {
    [0, 2].forEach((beat) => add('kick', T(b, beat), 60, 0.3, 0.95, 0));
    [1, 3].forEach((beat) => add('clap', T(b, beat), 60, 0.2, 0.7, 0));
    for (let k = 0; k < 16; k++) add('shaker', T(b, k / 4), 60, 0.07, k % 2 ? 0.3 : 0.42, k % 2 ? 0.2 : -0.2);
    [0.5, 1.5, 2.5, 3.5].forEach((beat) => add('tambourine', T(b, beat), 60, 0.12, 0.3, 0.25));
    [1.5, 3.5].forEach((beat) => PAD[chordIdx(T(b, beat))].forEach((m) => add('marimba', T(b, beat), m, TB(0.4), 0.36)));
  }
  mel('whistleChorus', (n) => {
    add('whistle', n.t, n.midi, n.dur, n.vel ?? 0.85);
    if (n.midi + 12 <= 96) add('glock', n.t, n.midi + 12, n.dur, (n.vel ?? 0.85) * 0.4); // glock doubles an octave up at x0.4 (not above C7)
  });
  for (let k = 0; k < 8; k++) add('glock', T(29, 0) + k * 0.15, 72 + [0, 2, 4, 5, 7, 9, 11, 12][k], 0.4, 0.5 + 0.1 * (k / 7), -0.5 + k / 7); // Haiku spin: gliss up
  add('whistle', T(30, 2), 65, 0.9, 0.35, 0, { glideFrom: 79, glideTime: 0.6 });  // Opus spin: wobble down
  [77, 81, 84].forEach((m) => add('glock', T(31, 2), m, TB(1.5), 0.45));          // hug: warm resolution

  // ===== 32–35 photo: music box, fingerpicked uke, soft bass, no drums; FLASH at 34,3 =====
  chordsIn(32, 35).forEach((i) => padChord(i, { vel: 0.14, attack: 1.8, release: 2.0 }));
  mel('musicboxPhoto', (n) => add('musicbox', n.t, n.midi, n.dur, n.vel ?? 0.7));
  const FP = [0, 2, 1, 3, 2, 1, 3, 2];
  for (let k = 0; k < 24; k++) {
    const t = T(32, 0) + k * BEAT / 2, notes = UKE[chordIdx(t)];
    add('uke', t, notes[FP[k % 8]], TB(1.1), k % 8 === 0 ? 0.46 : 0.4);
  }
  rootsIn(32, 35, 0.4, 0.9);
  add('shimmer', T(34, 3), 72, TB(2.5), 0.35, 0);                                  // flash: shimmer swell + chime
  add('shimmer', T(34, 3), 77, TB(2.5), 0.3, 0);
  add('fmbell', T(34, 3), 84, TB(3), 0.55, 0);

  // ===== 35–36 polaroid: harp rising through Fmaj7, pad =====
  mel('harpPolaroid', (n) => add('harp', n.t, n.midi, n.dur, n.vel ?? 0.5));
  padChord(chordIdx(T(35, 0)), { vel: 0.16, attack: 1.4, release: 2.0 });
  bass(T(35, 0), 41, 4, 0.36);

  // ===== 36–38 endcard: warm cadence, glock + whistle + uke + bass + pad; Fadd9 rings; Haiku tag on celesta =====
  chordsIn(36, 38).forEach((i) => padChord(i, { vel: 0.2, attack: 0.6, release: CH[i].bar === 37 ? 0.6 : 2.0, overlap: CH[i].bar === 37 ? 0 : 0.25 })); // Fadd9 rings out by 38,0
  grid(T(36, 0), T(38, 0), BEAT / 2, P_VERSE, { vel: 0.36, dur: TB(0.9), uDur: TB(0.5) });
  chordsIn(36, 38).forEach((i) => {
    const c = CH[i];
    bass(c.t0, bassPc(c.root), c.beats * 0.9, c.beat === 0 && c.bar === 36 ? 0.58 : 0.5);
  });
  mel('endcard', (n) => {
    add('whistle', n.t, n.midi, n.dur, n.vel ?? 0.7);
    add('glock', n.t, n.midi + 12, n.dur, (n.vel ?? 0.7) * 0.6, 0.2);
  });
  mel('endcardHaikuTag', (n) => add('celesta', n.t, n.midi, n.dur, n.vel ?? 0.6));

  // ===== 38–42 stinger-fable: choir, FM bells + shimmer, silence 38,0–38,2, crack of light at 41,0, 'soon' =====
  chordsIn(38, 42).forEach((i) => padChord(i, {
    vel: CH[i].bar === 38 ? 0.22 : CH[i].bar === 40 && CH[i].beat === 0 ? 0.3 : CH[i].bar === 40 ? 0.36 : 0.5,
    attack: i === chordIdx(T(38, 2)) ? 2.2 : 1.2, release: 2.0, inst: 'choir', pads: CHOIR, vowel: 'ooh',
  }));
  add('shimmer', T(38, 2), 77, TB(4), 0.2, -0.2);
  add('shimmer', T(39, 2), 84, TB(3), 0.16, 0.2);
  add('shimmer', T(40, 2), 82, TB(2), 0.18, 0);
  add('shimmer', T(40, 2.5), 77, TB(1.5), 0.2, -0.2);                             // swell into the crack
  add('shimmer', T(40, 3.5), 84, TB(1.5), 0.25, 0.2);
  add('shimmer', T(41, 0.5), 77, TB(1.5), 0.35, 0);
  mel('fableBells', (n) => {
    add('fmbell', n.t, n.midi, n.dur, n.vel ?? 0.5);
    add('shimmer', n.t, n.midi, n.dur, (n.vel ?? 0.5) * 0.5);                    // shimmer at x0.5 velocity
  });
  add('bass', T(41, 0), 29, TB(2), 0.6, 0);
  mel('soon', (n) => add('celesta', n.t, n.midi, n.dur, n.vel ?? 0.35));

  // ---------- humanize (seeded; hit points exact) ----------
  for (const e of events) {
    if (isHit(e.t)) continue;
    e.t = Math.max(0, e.t + (rng() * 2 - 1) * 0.004);
    e.vel *= 1 + (rng() * 2 - 1) * 0.05;
  }

  // ---------- windows and clamps ----------
  const SIL_24 = [T(24, 2), T(24, 3)], SIL_38 = [T(38, 0), T(38, 2)];
  const BLACKOUT = T(41, 2.5), SOON = T(41, 3);
  for (const e of events) {
    e.vel = Math.min(1, Math.max(0.2, e.vel));
    if (e.t >= SIL_24[0] && e.t < SIL_24[1]) e.t = SIL_24[1];                    // no starts inside the one-beat silence
    if (e.t >= SIL_38[0] && e.t < SIL_38[1]) e.t = SIL_38[1];                    // no starts inside the stinger rest
    if (e.t < SIL_24[0] && e.t + e.dur > SIL_24[0]) e.dur = Math.max(0.02, SIL_24[0] - e.t - 0.005);
    if (e.t < SIL_38[0] && e.t + e.dur > SIL_38[0]) e.dur = SIL_38[0] - e.t - 0.005;   // endcard sustains decay into 38,0 and stop there
    if (e.t >= T(38, 2) - 1e-9) e.send = Math.max(e.send, 0.5);                  // stinger: everything 0.5+
    if (Math.abs(e.t - SOON) < 0.01) { e.send = 0; e.keep = true; }  // 'keep' = own un-gated bus with private reverb (render.mjs)                               // dry bus is cut at 41,2.5; 'soon' lives on the reverb return
  }

  events.sort((a, b) => a.t - b.t);
  return events;
}

export const SECTION_NAMES = SECTIONS.map((s) => s.name);
export const SCORE_HITS = HITS;
