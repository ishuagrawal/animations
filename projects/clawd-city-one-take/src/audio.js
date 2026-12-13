// The score, synthesized offline from the same beat grid as the picture: a lo-fi boom-bap cue in
// D minor (Dm9 – Bbmaj7 – Gm9 – A7b9) that cuts, drops, goes half-time and resolves exactly where
// the story does, plus a cartoon foley layer that "Mickey-Mouses" every hit point in HITS.
import { BPM, SPB, BEATS, HITS } from './timeline.js';

const SR = 48000;
const TAIL = 1.0;
const midi = (m) => 440 * 2 ** ((m - 69) / 12);
const T = (b) => b * SPB;

const CH = {
  Dm9: { bass: 38, v: [53, 57, 60, 64] },
  Bb: { bass: 34, v: [53, 57, 60, 62] },
  Gm9: { bass: 43, v: [53, 57, 58, 62] },
  A7: { bass: 45, v: [55, 58, 61, 64] },
  Dend: { bass: 38, v: [53, 57, 60, 64, 69] },
};
// chord per bar (bars of 4 beats)
const BARS = ['Dm9', 'Bb', 'Gm9', 'A7', 'Dm9', 'Bb', 'Gm9', 'A7', 'Dm9', 'Bb', 'Dm9', 'Bb', 'Gm9', 'A7', 'Dm9', 'Gm9', 'Dend'];
const chordAt = (b) => {
  const bar = Math.floor(b / 4);
  if (bar === 15 && b >= 62) return CH.A7;
  if (bar === 9 && b >= 37) return CH.A7;
  return CH[BARS[Math.min(bar, BARS.length - 1)]];
};

// Drum patterns on a 16-step grid per bar.
const PAT = {
  lofi: { k: [0, 10], s: [4, 12], rim: true, h: [0, 2, 4, 6, 8, 10, 12, 14], hv: 0.18, kv: 0.7 },
  groove: { k: [0, 7, 10], s: [4, 12], g: [15], h: [0, 2, 4, 6, 8, 10, 12, 14, 3, 11], oh: [14], hv: 0.26, kv: 0.9 },
  sled: { k: [0, 6, 8, 11], s: [4, 12], g: [7, 15], h: [...Array(16).keys()], hv: 0.22, kv: 0.95 },
  dance: { k: [0, 3, 7, 10], s: [4, 12], clap: true, g: [15], h: [...Array(16).keys()], oh: [6, 14], hv: 0.24, kv: 1.0 },
  half: { k: [0], s: [8], h: [], hv: 0, kv: 0.9 },
  filt: { k: [0, 7, 10], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], hv: 0.2, kv: 0.85 },
  climb: { k: [0, 4, 8, 12], s: [], h: [2, 6, 10, 14], hv: 0.2, kv: 1.0 },
};
// which pattern plays in each bar (null = none; partial bars handled by `drumMask`)
const BAR_PAT = ['lofi', 'lofi', 'groove', null, 'groove', 'groove', 'sled', 'sled', 'half', 'half', 'dance', 'dance', 'filt', 'climb', 'groove', 'lofi', null];
// beats where drums are silenced even though the bar has a pattern
const drumMask = (b) => (b >= 9 && b < 16) || (b >= 32 && b < 33) || (b >= 37.9 && b < 40) || b >= 64;

// Every kick in the arrangement, in beats (the boombox pumps on these).
export function kickBeats() {
  const out = [];
  for (let bar = 0; bar < BAR_PAT.length; bar++) {
    const p = PAT[BAR_PAT[bar]];
    if (!p) continue;
    for (const s of p.k) {
      const b = bar * 4 + (BAR_PAT[bar] === 'half' ? s / 2 : s / 4);
      if (!drumMask(b)) out.push(b);
    }
  }
  for (const b of [16, 32, 38, 40, 56]) out.push(b);
  return out.sort((a, b) => a - b);
}

function rngFrom(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export async function renderScore(opts = {}) {
  const len = Math.ceil((BEATS * SPB + TAIL) * SR);
  const ctx = new OfflineAudioContext(2, len, SR);
  const rnd = rngFrom(20260930);

  // ---- buses ----
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 10;
  comp.ratio.value = 2;
  comp.attack.value = 0.008;
  comp.release.value = 0.2;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -2.5;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.002;
  lim.release.value = 0.08;
  master.connect(comp).connect(lim).connect(ctx.destination);

  const music = ctx.createGain();
  const musicLP = ctx.createBiquadFilter();
  musicLP.type = 'lowpass';
  musicLP.Q.value = 0.8;
  const musicOut = ctx.createGain();
  musicOut.gain.value = opts.mute === 'music' ? 0 : 1;
  music.connect(musicLP).connect(musicOut).connect(master);
  const sfx = ctx.createGain();
  sfx.gain.value = 1.05;
  const sfxOut = ctx.createGain();
  sfxOut.gain.value = opts.mute === 'sfx' ? 0 : 1;
  sfx.connect(sfxOut).connect(master);

  // reverb
  const verb = ctx.createConvolver();
  {
    const n = Math.floor(SR * 2.6);
    const ir = ctx.createBuffer(2, n, SR);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 400 ? i / 400 : 1);
    }
    verb.buffer = ir;
  }
  const verbIn = ctx.createGain();
  verbIn.gain.value = 0.55;
  const verbLP = ctx.createBiquadFilter();
  verbLP.type = 'lowpass';
  verbLP.frequency.value = 5200;
  verbIn.connect(verb).connect(verbLP).connect(master);

  // music bus automation: lo-fi filter, the scratch cut, slow-mo, the THUD silence, outro
  const lp = musicLP.frequency, mg = music.gain;
  const ramp = (p, b, v, kind = 'lin') => (kind === 'exp' ? p.exponentialRampToValueAtTime(v, T(b)) : p.linearRampToValueAtTime(v, T(b)));
  lp.setValueAtTime(1700, 0);
  ramp(lp, 7.9, 1900, 'exp');
  ramp(lp, 8.02, 16000, 'exp');
  lp.setValueAtTime(16000, T(32.9));
  ramp(lp, 33.3, 750, 'exp');
  lp.setValueAtTime(750, T(37.6));
  ramp(lp, 38, 16000, 'exp');
  lp.setValueAtTime(16000, T(48));
  ramp(lp, 48.5, 1100, 'exp');
  lp.setValueAtTime(1100, T(51.5));
  ramp(lp, 56, 16000, 'exp');
  lp.setValueAtTime(16000, T(59.9));
  ramp(lp, 60.3, 2000, 'exp');
  // the dynamic arc: hushed lo-fi → groove → cut → drops → hushed slow-mo → biggest drop → lo-fi
  const lvl = [
    [0, 0.42], [7.9, 0.42], [8.0, 0.7], [9.0, 0.7], [9.06, 0.0001], [15.98, 0.0001], [16.0, 0.78],
    [22.4, 0.78], [22.5, 0.45], [22.95, 0.45], [23.1, 0.78], // duck under the creak
    [24.0, 0.78], [24.2, 0.6], [29.8, 0.65], [30.0, 0.78], // let the sled scrape through
    [32.9, 0.78], [33.3, 0.5], [37.95, 0.5], [38.02, 0.0001], [39.98, 0.0001], [40.0, 1.0], [47.9, 1.0],
    [48.05, 0.5], [51.9, 0.62], [52.0, 0.8], [55.9, 0.85], [56.0, 0.8], [58.95, 0.8], [59.05, 0.4], [60.3, 0.45], [64, 0.5], [65.5, 0.5], [68.2, 0.0001],
  ];
  mg.setValueAtTime(lvl[0][1], 0);
  for (let i = 1; i < lvl.length; i++) {
    const [b, v] = lvl[i], pv = lvl[i - 1][1];
    if (v < 0.001 || pv < 0.001) ramp(mg, b, v, 'exp');
    else ramp(mg, b, v);
  }

  // ---- shared sources ----
  const noiseBuf = ctx.createBuffer(1, SR * 2, SR);
  {
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  }
  const noise = (t, dur, dest) => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.connect(dest);
    s.start(t, rnd() * 1.4, dur + 0.05);
    return s;
  };
  const gainEnv = (t, peak, a, d, dest, curve = 'exp') => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    else g.gain.linearRampToValueAtTime(0, t + a + d);
    g.connect(dest);
    return g;
  };
  const filt = (type, f, q, dest) => {
    const n = ctx.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    n.connect(dest);
    return n;
  };
  const osc = (type, f, t, dur, dest) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  };
  const pan = (p, dest) => {
    const n = ctx.createStereoPanner();
    n.pan.value = p;
    n.connect(dest);
    return n;
  };
  const send = (node, amt) => {
    const g = ctx.createGain();
    g.gain.value = amt;
    node.connect(g).connect(verbIn);
  };

  // ---- drums ----
  const drumBus = ctx.createGain();
  drumBus.gain.value = 0.9;
  drumBus.connect(music);
  const fxDrums = ctx.createGain(); // drums that must survive the music-bus cuts
  fxDrums.gain.value = 0.9;
  fxDrums.connect(sfx);
  function kick(t, v = 1, dest = drumBus) {
    const g = gainEnv(t, 1.0 * v, 0.002, 0.42, dest);
    const o = osc('sine', 150, t, 0.5, g);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    const c = gainEnv(t, 0.25 * v, 0.001, 0.012, dest);
    noise(t, 0.02, filt('highpass', 2500, 0.7, c));
  }
  function snare(t, v = 1, dest = drumBus, roomy = 0.18) {
    const out = ctx.createGain();
    out.connect(dest);
    send(out, roomy);
    noise(t, 0.25, filt('bandpass', 1900, 0.8, gainEnv(t, 0.75 * v, 0.002, 0.2, out)));
    noise(t, 0.15, filt('highpass', 5200, 0.7, gainEnv(t, 0.35 * v, 0.001, 0.11, out)));
    const o = osc('triangle', 195, t, 0.12, gainEnv(t, 0.5 * v, 0.001, 0.09, out));
    o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
  }
  function rim(t, v = 1, dest = drumBus) {
    noise(t, 0.05, filt('bandpass', 3200, 2.5, gainEnv(t, 0.5 * v, 0.001, 0.045, dest)));
    osc('square', 820, t, 0.03, filt('bandpass', 1600, 3, gainEnv(t, 0.12 * v, 0.001, 0.03, dest)));
  }
  function clap(t, v = 1, dest = drumBus) {
    const out = ctx.createGain();
    out.connect(dest);
    send(out, 0.22);
    for (let i = 0; i < 3; i++) noise(t + i * 0.011, 0.2, filt('bandpass', 1250, 1.2, gainEnv(t + i * 0.011, 0.55 * v, 0.001, i === 2 ? 0.17 : 0.02, out)));
  }
  function hat(t, v = 1, open = false, dest = drumBus) {
    noise(t, open ? 0.3 : 0.05, filt('highpass', 7600, 0.7, gainEnv(t, 0.38 * v, 0.001, open ? 0.24 : 0.035, pan(0.25, dest))));
  }
  function crash(t, v = 1, dest = drumBus) {
    const out = ctx.createGain();
    out.connect(dest);
    send(out, 0.3);
    noise(t, 1.9, filt('highpass', 3800, 0.6, gainEnv(t, 0.42 * v, 0.003, 1.7, pan(-0.2, out))));
    noise(t, 1.2, filt('bandpass', 6800, 1.2, gainEnv(t, 0.22 * v, 0.003, 1.1, pan(0.2, out))));
  }
  function tom(t, f = 130, v = 1, dest = drumBus) {
    const o = osc('sine', f, t, 0.25, gainEnv(t, 0.6 * v, 0.002, 0.18, dest));
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.15);
  }

  const swing = 0.11; // fraction of a 16th that off-16ths are pushed late
  const s16 = SPB / 4;
  for (let bar = 0; bar < BAR_PAT.length; bar++) {
    const name = BAR_PAT[bar];
    const p = PAT[name];
    if (!p) continue;
    const half = name === 'half';
    const at = (step) => bar * 4 + (half ? step / 8 : step / 4); // beats
    const tt = (step) => T(at(step)) + (!half && step % 2 ? swing * s16 : 0);
    for (const s of p.k) if (!drumMask(at(s))) kick(tt(s), p.kv * (s === 0 ? 1 : 0.85));
    for (const s of p.s) if (!drumMask(at(s))) (p.rim ? rim : snare)(tt(s), half ? 1.1 : 0.9, drumBus, half ? 0.6 : 0.18);
    if (p.clap) for (const s of p.s) if (!drumMask(at(s))) clap(tt(s), 0.8);
    for (const s of p.g || []) if (!drumMask(at(s))) snare(tt(s), 0.22);
    for (const s of p.h) if (!drumMask(at(s))) hat(tt(s), p.hv * (s % 4 === 0 ? 1 : s % 2 ? 0.55 : 0.8));
    for (const s of p.oh || []) if (!drumMask(at(s))) hat(tt(s), p.hv * 1.3, true);
  }
  // half-time slow-mo: big roomy kicks and snares
  for (const b of [33, 36.5]) kick(T(b), 1.1);
  for (const b of [35, 37]) snare(T(b), 1.1, drumBus, 0.9);
  // fills
  for (let i = 0; i < 8; i++) snare(T(31 + i * 0.125), 0.35 + i * 0.07);
  for (let i = 0; i < 4; i++) tom(T(39.5 + i * 0.125) - 0.0, 200 - i * 25, 0.6, fxDrums);
  for (let i = 0; i < 8; i++) snare(T(55 + i * 0.125), 0.3 + i * 0.08);
  // drops
  for (const b of [16, 40, 56]) crash(T(b), 1.0, fxDrums);
  for (const b of [16, 32, 38, 40, 56]) kick(T(b), 1.2, fxDrums);
  crash(T(64), 0.55, fxDrums);
  kick(T(64), 0.9, fxDrums);
  snare(T(64), 0.5, fxDrums, 0.6);

  // ---- rhodes ----
  const rhodesBus = ctx.createGain();
  rhodesBus.gain.value = 0.32;
  const trem = ctx.createGain();
  trem.gain.value = 0.88;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 4.6;
  const lfoAmt = ctx.createGain();
  lfoAmt.gain.value = 0.12;
  lfo.connect(lfoAmt).connect(trem.gain);
  lfo.start(0);
  rhodesBus.connect(trem).connect(music);
  send(trem, 0.35);
  function rhodes(m, t, dur, v = 1) {
    const f = midi(m);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(0.55 * v, t + 0.006);
    out.gain.exponentialRampToValueAtTime(0.25 * v, t + 0.9);
    out.gain.setValueAtTime(0.25 * v, t + Math.max(0.01, dur - 0.0));
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);
    out.connect(pan((m % 7) / 7 - 0.45, rhodesBus));
    const car = osc('sine', f, t, dur + 0.4, out);
    const mod = ctx.createOscillator();
    mod.frequency.value = f;
    const idx = ctx.createGain();
    idx.gain.setValueAtTime(f * 1.8 * v, t);
    idx.gain.exponentialRampToValueAtTime(f * 0.25, t + 0.35);
    mod.connect(idx).connect(car.frequency);
    mod.start(t);
    mod.stop(t + dur + 0.4);
    osc('sine', f * 4.02, t, 0.3, gainEnv(t, 0.06 * v, 0.002, 0.25, out));
  }
  const comp1 = [[0, 1.4, 1], [1.75, 0.45, 0.7], [2.5, 1.3, 0.85]];
  for (let bar = 0; bar < 17; bar++) {
    const b0 = bar * 4;
    if ((b0 >= 8 && b0 < 16) || bar === 8 || bar === 9) continue; // cut / slow-mo use the pad
    const pattern = bar === 16 ? [[0, 3.6, 1]] : comp1;
    for (const [o, d, v] of pattern) {
      const b = b0 + o;
      if (b >= 9 && b < 16) continue;
      const ch = chordAt(b);
      ch.v.forEach((m, i) => rhodes(m, T(b) + i * 0.008, T(d), v * (bar === 16 ? 0.9 : 0.8)));
    }
  }
  // first half-bar of the groove (b8–9) before the scratch
  CH.Gm9.v.forEach((m, i) => rhodes(m, T(8) + i * 0.008, T(0.9), 0.85));

  // ---- bass ----
  const bassBus = ctx.createGain();
  bassBus.gain.value = 0.42;
  bassBus.connect(music);
  function bass(m, t, dur, v = 1) {
    const f = midi(m);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.9 * v, t + 0.006);
    g.gain.setTargetAtTime(0.7 * v, t + 0.01, 0.15);
    g.gain.setValueAtTime(0.7 * v, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    g.connect(bassBus);
    const o = osc('sine', f * 1.04, t, dur + 0.1, g);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    const sawG = ctx.createGain();
    sawG.gain.value = 0.22 * v;
    sawG.connect(g);
    const lpS = ctx.createBiquadFilter();
    lpS.type = 'lowpass';
    lpS.Q.value = 3;
    lpS.frequency.setValueAtTime(1100, t);
    lpS.frequency.exponentialRampToValueAtTime(260, t + 0.2);
    lpS.connect(sawG);
    osc('sawtooth', f, t, dur + 0.1, lpS);
  }
  const BASS = {
    lofi: [[0, 0, 5], [10, 12, 2], [14, 7, 2]],
    groove: [[0, 0, 5], [7, 0, 2], [10, 12, 2], [12, 7, 2], [14, 10, 2]],
    sled: [[0, 0, 1.5], [2, 0, 1.5], [4, 12, 1.5], [6, 0, 1.5], [8, 0, 1.5], [10, 7, 1.5], [12, 10, 1.5], [14, 12, 1.5]],
    dance: [[0, 0, 3], [3, 0, 2], [6, 12, 1], [7, 0, 2], [10, 7, 2], [12, 10, 2], [14, 12, 1], [15, 0, 1]],
    filt: [[0, 0, 6], [7, 0, 2], [10, 0, 4]],
    climb: [[0, 0, 3], [4, 0, 3], [8, 0, 3], [12, 0, 3]],
  };
  for (let bar = 0; bar < 16; bar++) {
    const name = BAR_PAT[bar];
    const pat = BASS[name];
    if (!pat) continue;
    for (const [s, off, d] of pat) {
      const b = bar * 4 + s / 4;
      if (drumMask(b) && !(b >= 64)) continue;
      const ch = chordAt(b);
      bass(ch.bass + off, T(b) + (s % 2 ? swing * s16 : 0), d * s16 * 0.95, 0.9);
    }
  }
  // slow-mo sub drone + final root
  bass(CH.Dm9.bass, T(33), T(2), 0.7);
  bass(CH.Bb.bass, T(35), T(2), 0.7);
  bass(CH.A7.bass, T(37), T(0.9), 0.7);
  bass(CH.Dend.bass, T(64), T(3), 0.8);
  bass(CH.Dm9.bass, T(8), T(0.9), 0.8);

  // ---- brass ----
  const brassBus = ctx.createGain();
  brassBus.gain.value = 0.2;
  brassBus.connect(music);
  send(brassBus, 0.25);
  const brassFx = ctx.createGain(); // stabs that live on the foley bus (survive cuts)
  brassFx.gain.value = 0.2;
  brassFx.connect(sfx);
  send(brassFx, 0.25);
  function brass(m, t, dur, v = 1, dest = brassBus, o = {}) {
    const f = midi(m);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.9 * v, t + (o.a ?? 0.018));
    g.gain.setTargetAtTime(0.65 * v, t + 0.03, 0.12);
    g.gain.setValueAtTime(0.65 * v, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (o.r ?? 0.1));
    g.connect(pan(o.pan ?? 0, dest));
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.Q.value = 1.2;
    const peak = o.peak ?? 2800 * v + 600;
    fl.frequency.setValueAtTime(380, t);
    fl.frequency.exponentialRampToValueAtTime(peak, t + 0.035);
    fl.frequency.exponentialRampToValueAtTime(peak * 0.55, t + 0.25);
    fl.connect(g);
    for (const det of [-9, 0, 9]) {
      const s = osc('sawtooth', f, t, dur + 0.15, fl);
      s.detune.value = det;
      if (o.bend) s.detune.linearRampToValueAtTime(det + o.bend, t + dur);
      if (dur > 0.3) {
        const vib = ctx.createOscillator();
        vib.frequency.value = 5.5;
        const va = ctx.createGain();
        va.gain.setValueAtTime(0, t);
        va.gain.linearRampToValueAtTime(14, t + Math.min(dur, 0.4));
        vib.connect(va).connect(s.detune);
        vib.start(t);
        vib.stop(t + dur + 0.15);
      }
    }
    osc('square', f / 2, t, dur + 0.1, filt('lowpass', 900, 0.7, gainEnv(t, 0.18 * v, 0.02, dur + 0.05, g, 'lin')));
  }
  const stab = (name, b, v = 1, dur = 0.22, dest = brassFx) => {
    const ch = CH[name];
    [...ch.v, ch.v[0] + 12].forEach((m, i) => brass(m + 12, T(b) + i * 0.004, dur, v, dest, { pan: (i - 2) * 0.2 }));
    brass(ch.bass + 12, T(b), dur, v * 0.8, dest);
  };
  stab('Dm9', 16, 1.0, 0.3);
  stab('Bb', 20, 0.95, 0.25);
  stab('A7', 23, 0.8, 0.14);
  stab('Dm9', 32, 1.0, 0.3);
  stab('Dm9', 40, 1.1, 0.35);
  stab('Dm9', 56, 1.0, 0.3);
  // hook over the dance (b40–48), answered an octave down
  const HOOK = [
    [0, 74, 0.3], [0.5, 74, 0.2], [0.75, 77, 0.6], [1.5, 74, 0.3], [2, 79, 0.45], [2.75, 77, 0.2], [3, 76, 0.45], [3.5, 72, 0.3],
    [4, 74, 0.3], [4.5, 74, 0.2], [4.75, 77, 0.6], [5.5, 81, 0.45], [6.25, 79, 0.2], [6.5, 77, 0.45], [7.25, 74, 0.7],
  ];
  for (const [o, m, d] of HOOK) {
    const b = 40 + o;
    const t = T(b) + (Math.round(o * 4) % 2 ? swing * s16 : 0);
    brass(m, t, T(d), 0.85, brassBus, { pan: -0.15 });
    brass(m - 12, t, T(d), 0.6, brassBus, { pan: 0.15 });
  }
  // the climb: one note per sill, rising on a diminished arpeggio, resolving on b56
  [[52, 61], [53, 64], [54, 67], [55, 70]].forEach(([b, m]) => {
    brass(m, T(b), T(0.4), 0.9, brassBus);
    brass(m + 12, T(b), T(0.3), 0.5, brassBus);
  });
  brass(74, T(56), T(0.8), 1.0, brassBus);
  // the sled: a riding riff on the off-beats
  for (let b = 24; b < 30; b += 1) {
    const ch = chordAt(b);
    brass(ch.v[3] + 12, T(b + 0.5) + swing * s16, T(0.18), 0.55, brassBus, { pan: 0.3 });
  }

  // ---- pad (slow-mo + ending) ----
  const padBus = ctx.createGain();
  padBus.gain.value = 0.16;
  padBus.connect(music);
  send(padBus, 0.7);
  function pad(ch, b, dur) {
    const t = T(b), d = T(dur);
    [...ch.v, ch.v[0] + 12].forEach((m, i) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.5, t + 0.5);
      g.gain.setValueAtTime(0.5, t + d);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.8);
      g.connect(pan((i - 2) * 0.25, padBus));
      const f = filt('lowpass', 1300, 0.7, g);
      for (const det of [-11, 11]) {
        const s = osc('sawtooth', midi(m), t, d + 0.9, f);
        s.detune.value = det;
      }
    });
  }
  pad(CH.Dm9, 33, 2);
  pad(CH.Bb, 35, 2);
  pad(CH.A7, 37, 1);
  pad(CH.Dend, 64, 3.2);

  // ---- vinyl crackle (lo-fi bed) ----
  {
    const n = len;
    const buf = ctx.createBuffer(1, n, SR);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      d[i] = (rnd() * 2 - 1) * 0.012;
      if (rnd() < 0.00035) d[i] += (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.5);
    }
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, 0);
    g.gain.setValueAtTime(0.5, T(8));
    g.gain.linearRampToValueAtTime(0.18, T(8.2));
    g.gain.setValueAtTime(0.18, T(59.5));
    g.gain.linearRampToValueAtTime(0.5, T(60.5));
    s.connect(filt('bandpass', 2600, 0.6, g));
    g.connect(master);
    s.start(0);
  }

  // ---- foley: the hit points ----
  const F = {
    chomp(t) {
      for (const dt of [0, 0.07]) noise(t + dt, 0.08, filt('bandpass', 1400, 1.5, gainEnv(t + dt, 0.95, 0.002, 0.06, sfx)));
      const o = osc('sine', 140, t, 0.1, gainEnv(t, 0.5, 0.002, 0.08, sfx));
      o.frequency.exponentialRampToValueAtTime(60, t + 0.08);
    },
    flutter(t) {
      for (let i = 0; i < 8; i++) noise(t - 0.35 + i * 0.055, 0.05, filt('bandpass', 850 + i * 40, 1.4, gainEnv(t - 0.35 + i * 0.055, 0.7, 0.004, 0.04, sfx)));
      const o = osc('sine', 380, t + 0.3, 0.3, gainEnv(t + 0.3, 0.12, 0.03, 0.25, sfx)); // a little coo
      o.frequency.linearRampToValueAtTime(330, t + 0.55);
    },
    scratch(t) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.9, t + 0.02);
      g.gain.linearRampToValueAtTime(0.2, t + 0.15);
      g.gain.linearRampToValueAtTime(0.9, t + 0.19);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      g.connect(sfx);
      const bp = filt('bandpass', 500, 4, g);
      const f = bp.frequency;
      f.setValueAtTime(500, t);
      f.exponentialRampToValueAtTime(2800, t + 0.07);
      f.exponentialRampToValueAtTime(650, t + 0.15);
      f.exponentialRampToValueAtTime(3200, t + 0.23);
      f.exponentialRampToValueAtTime(380, t + 0.36);
      noise(t, 0.4, bp);
      const s = osc('sawtooth', 220, t, 0.38, filt('lowpass', 2000, 1, gainEnv(t, 0.25, 0.01, 0.35, sfx)));
      s.frequency.exponentialRampToValueAtTime(700, t + 0.07);
      s.frequency.exponentialRampToValueAtTime(240, t + 0.15);
      s.frequency.exponentialRampToValueAtTime(800, t + 0.23);
      s.frequency.exponentialRampToValueAtTime(150, t + 0.36);
    },
    stinger(t) {
      [62, 63, 68, 74].forEach((m, i) => brass(m, t + i * 0.003, 0.2, 1.0, brassFx, { pan: (i - 1.5) * 0.3 }));
      const o = osc('sine', 98, t, 0.7, gainEnv(t, 0.7, 0.003, 0.6, sfx));
      o.frequency.exponentialRampToValueAtTime(72, t + 0.5);
      crash(t, 0.4, sfx);
    },
    whoosh(t, len = 0.5) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t - 0.12);
      g.gain.linearRampToValueAtTime(1.0, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      g.connect(pan(0.0, sfx));
      const bp = filt('bandpass', 300, 1.3, g);
      bp.frequency.setValueAtTime(300, t - 0.12);
      bp.frequency.exponentialRampToValueAtTime(2900, t + 0.1);
      bp.frequency.exponentialRampToValueAtTime(600, t + len);
      noise(t - 0.12, len + 0.15, bp);
    },
    bwah(t) {
      brass(38, t, 0.5, 0.9, brassFx, { bend: -120, peak: 900 });
      brass(50, t, 0.5, 0.6, brassFx, { bend: -120, peak: 900 });
    },
    uhoh(t) {
      for (const [dt, m] of [[0, 76], [0.26, 72]]) {
        const out = gainEnv(t + dt, 0.35, 0.003, 0.35, sfx);
        send(out, 0.5);
        osc('triangle', midi(m), t + dt, 0.4, out);
        osc('sine', midi(m) * 3, t + dt, 0.2, gainEnv(t + dt, 0.05, 0.002, 0.12, sfx));
      }
    },
    slide(t) {
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(0.3, t + 0.05);
      out.gain.setValueAtTime(0.3, t + 0.9);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
      out.connect(sfx);
      send(out, 0.3);
      const o = osc('sine', 1500, t, 1.0, out);
      o.frequency.exponentialRampToValueAtTime(240, t + 0.98);
      const v = ctx.createOscillator();
      v.frequency.value = 7;
      const va = ctx.createGain();
      va.gain.value = 35;
      v.connect(va).connect(o.frequency);
      v.start(t);
      v.stop(t + 1.05);
      // drum roll + riser underneath
      for (let i = 0; i < 24; i++) {
        const tt = t + (i < 8 ? i * (SPB / 4) : 8 * (SPB / 4) + (i - 8) * (SPB / 8));
        snare(tt, 0.2 + i * 0.03, fxDrums, 0.1);
      }
      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.0001, t);
      rg.gain.exponentialRampToValueAtTime(0.35, t + 0.98);
      rg.gain.linearRampToValueAtTime(0, t + 1.0);
      rg.connect(sfx);
      const hp = filt('highpass', 300, 1, rg);
      hp.frequency.exponentialRampToValueAtTime(6000, t + 1.0);
      noise(t, 1.05, hp);
    },
    snag(t) {
      const o = osc('sine', 2600, t, 0.1, gainEnv(t, 0.4, 0.001, 0.08, sfx));
      o.frequency.exponentialRampToValueAtTime(500, t + 0.08);
      const b = osc('sine', 70, t, 0.5, gainEnv(t, 0.7, 0.002, 0.45, sfx));
      b.frequency.exponentialRampToValueAtTime(40, t + 0.4);
    },
    twang(t) {
      const out = gainEnv(t, 0.9, 0.003, 0.75, sfx);
      send(out, 0.3);
      const o = osc('sine', 150, t, 0.8, out);
      const v = ctx.createOscillator();
      v.frequency.value = 11;
      const va = ctx.createGain();
      va.gain.setValueAtTime(55, t);
      va.gain.exponentialRampToValueAtTime(2, t + 0.7);
      v.connect(va).connect(o.frequency);
      v.start(t);
      v.stop(t + 0.8);
      const lpS = filt('lowpass', 3200, 4, gainEnv(t, 0.3, 0.002, 0.5, sfx));
      lpS.frequency.exponentialRampToValueAtTime(260, t + 0.45);
      osc('sawtooth', 110, t, 0.55, lpS);
    },
    metal(t, base = 1, v = 1) {
      const out = ctx.createGain();
      out.gain.value = v;
      out.connect(sfx);
      send(out, 0.45);
      [523, 1347, 2210, 3412, 4710, 777].forEach((f, i) => osc('sine', f * base, t, 0.8, gainEnv(t, 0.22 / (1 + i * 0.3), 0.001, [0.7, 0.45, 0.35, 0.25, 0.18, 0.5][i], out)));
      noise(t, 0.03, filt('highpass', 2000, 0.7, gainEnv(t, 0.5, 0.001, 0.02, out)));
    },
    clank(t) {
      F.metal(t, 1, 1);
      F.metal(t + 0.06, 0.75, 0.6);
    },
    creak(t) {
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(1.6, t + 0.08);
      out.gain.linearRampToValueAtTime(0.0001, t + 0.48);
      out.connect(sfx);
      const o = osc('sawtooth', 75, t, 0.5, filt('bandpass', 950, 3.5, out));
      const v = ctx.createOscillator();
      v.frequency.value = 13;
      const va = ctx.createGain();
      va.gain.value = 22;
      v.connect(va).connect(o.frequency);
      v.start(t);
      v.stop(t + 0.5);
    },
    krak(t) {
      noise(t, 0.15, filt('highpass', 1100, 0.8, gainEnv(t, 1.2, 0.001, 0.12, sfx)));
      F.metal(t, 0.55, 1.3);
      const o = osc('sine', 110, t, 0.3, gainEnv(t, 0.6, 0.002, 0.25, sfx));
      o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
    },
    scrape(t) {
      // b24 → b30: sled grinding down the stair, tread bumps on the 8ths, sparks crackling
      const end = T(30);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      for (let tt = t; tt < end; tt += 0.02) g.gain.linearRampToValueAtTime((0.18 + 0.4 * ((tt - t) / (end - t))) * (0.6 + 0.8 * rnd()), tt);
      g.gain.linearRampToValueAtTime(0.0001, end + 0.05);
      g.connect(pan(0.1, sfx));
      const bp = filt('bandpass', 3300, 1.8, g);
      bp.frequency.linearRampToValueAtTime(4800, end);
      noise(t, end - t + 0.1, bp);
      for (let b = 24; b < 29; b += 0.5) tom(T(b), 120, 0.9, sfx);
      for (let i = 0; i < 120; i++) {
        const tt = t + rnd() * (end - t);
        noise(tt, 0.01, filt('highpass', 6000, 0.7, gainEnv(tt, 0.25 * rnd(), 0.0005, 0.008, sfx)));
      }
    },
    bwomp(t) {
      const out = gainEnv(t, 0.9, 0.003, 0.45, sfx);
      const o = osc('sine', 60, t, 0.5, out);
      o.frequency.exponentialRampToValueAtTime(190, t + 0.09);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.42);
      F.metal(t, 0.35, 0.4);
      crash(t, 0.9, sfx);
    },
    honk(t) {
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(0.32, t + 0.012);
      out.gain.setValueAtTime(0.32, t + 0.3);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      out.connect(sfx);
      const f = filt('lowpass', 2300, 1, out);
      for (const fr of [370, 466]) {
        const o = osc('square', fr, t, 0.42, f);
        o.frequency.setValueAtTime(fr, t + 0.25);
        o.frequency.linearRampToValueAtTime(fr * 0.94, t + 0.4);
      }
      // the slow-mo sweeps in underneath
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + 0.2);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.55);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
      g.connect(sfx);
      send(g, 0.8);
      const s = osc('sine', 120, t + 0.2, 1.9, g);
      s.frequency.exponentialRampToValueAtTime(42, t + 1.6);
    },
    thud(t) {
      const o = osc('sine', 62, t, 0.6, gainEnv(t, 1.0, 0.002, 0.55, sfx));
      o.frequency.exponentialRampToValueAtTime(28, t + 0.4);
      noise(t, 0.3, filt('lowpass', 260, 0.8, gainEnv(t, 0.9, 0.002, 0.25, sfx)));
      // reverse swell into the landing
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t - T(1.5));
      g.gain.exponentialRampToValueAtTime(0.4, t - 0.01);
      g.gain.linearRampToValueAtTime(0, t);
      g.connect(sfx);
      noise(t - T(1.5), T(1.5), filt('highpass', 3000, 0.7, g));
    },
    click(t) {
      osc('square', 1900, t, 0.004, gainEnv(t, 0.4, 0.0005, 0.004, sfx));
      noise(t, 0.04, filt('lowpass', 1800, 1, gainEnv(t, 0.5, 0.001, 0.03, sfx)));
      const o = osc('sine', 210, t + 0.02, 0.06, gainEnv(t + 0.02, 0.35, 0.001, 0.05, sfx));
      o.frequency.exponentialRampToValueAtTime(120, t + 0.07);
      // tape spins up into the drop
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.25, t + T(0.95));
      g.gain.linearRampToValueAtTime(0, t + T(1));
      g.connect(sfx);
      const s = osc('sawtooth', 160, t + 0.12, T(1), filt('bandpass', 1400, 1.2, g));
      s.frequency.exponentialRampToValueAtTime(2200, t + T(1));
      const tr = ctx.createOscillator();
      tr.frequency.value = 24;
      const ta = ctx.createGain();
      ta.gain.value = 0.15;
      tr.connect(ta).connect(g.gain);
      tr.start(t + 0.12);
      tr.stop(t + T(1));
    },
    flap(t) {
      for (let i = 0; i < 4; i++) noise(t + i * T(0.25), 0.08, filt('bandpass', 750, 1.3, gainEnv(t + i * T(0.25), 1.0, 0.004, 0.07, sfx)));
      F.whoosh(t, 0.4);
    },
    dundun(t) {
      for (const [db, d] of [[0, 0.25], [0.75, 0.6]]) {
        const tt = t + T(db);
        brass(38, tt, T(d), 1.0, brassFx, { peak: 1600 });
        brass(50, tt, T(d), 0.8, brassFx, { peak: 1600 });
        const o = osc('sine', 90, tt, 0.6, gainEnv(tt, 0.7, 0.003, 0.5, sfx));
        o.frequency.exponentialRampToValueAtTime(65, tt + 0.4);
      }
    },
    hup(t) {
      F.whoosh(t - 0.15, 0.35);
    },
    yoink(t) {
      const out = gainEnv(t, 0.65, 0.01, 0.25, sfx);
      const o = osc('sine', 300, t, 0.3, out);
      o.frequency.exponentialRampToValueAtTime(1800, t + 0.22);
      osc('square', 900, t + 0.22, 0.03, filt('bandpass', 1800, 2, gainEnv(t + 0.22, 0.25, 0.001, 0.04, sfx)));
    },
    womp(t) {
      for (const [db, m, d] of [[0, 58, 0.32], [0.5, 57, 0.95]]) {
        const tt = t + T(db);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.linearRampToValueAtTime(0.8, tt + 0.04);
        g.gain.setValueAtTime(0.8, tt + T(d) * 0.8);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + T(d));
        g.connect(sfx);
        send(g, 0.3);
        const wah = filt('bandpass', 500, 4, g);
        wah.frequency.setValueAtTime(400, tt);
        wah.frequency.linearRampToValueAtTime(1300, tt + T(d) * 0.4);
        wah.frequency.linearRampToValueAtTime(450, tt + T(d));
        for (const det of [-6, 6]) {
          const o = osc('sawtooth', midi(m), tt, T(d), wah);
          o.detune.value = det;
          if (db > 0) o.detune.linearRampToValueAtTime(det - 70, tt + T(d));
        }
      }
    },
    rip(t) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < 18; i++) g.gain.linearRampToValueAtTime((0.35 + 0.6 * rnd()) * (1 - i / 20), t + i * 0.022);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.42);
      g.connect(sfx);
      noise(t, 0.45, filt('bandpass', 2300, 1.4, g));
    },
  };
  for (const h of HITS) if (h.sfx && F[h.sfx]) F[h.sfx](T(h.b));
  // pigeon lands on b6 (flutter is pre-rolled before the beat); a little hat tick-tock after the scratch
  for (let b = 10.5; b < 14; b += 0.5) hat(T(b), b < 12 ? 0.25 : 0.12, false, fxDrums);

  const buf = await ctx.startRendering();
  return buf;
}

export function encodeWav(buf) {
  const n = buf.length, ch = buf.numberOfChannels;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  out.setUint32(4, 36 + n * ch * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, buf.sampleRate, true);
  out.setUint32(28, buf.sampleRate * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  w(36, 'data');
  out.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, data[c][i]));
      out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  return out.buffer;
}
export { BPM };
