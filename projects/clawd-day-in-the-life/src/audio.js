// Original score + sound effects, rendered offline with Web Audio. Everything is scheduled from
// the same bar grid the picture is cut on (timeline.js).
import { BAR, BEAT, DUR, S } from './timeline.js';

const SR = 44100;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function renderScore() {
  const ctx = new OfflineAudioContext(2, Math.ceil(DUR * SR), SR);
  const R = rng(1234);
  const master = ctx.createGain();
  master.gain.value = 1.25;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 2.5;
  comp.attack.value = 0.012;
  comp.release.value = 0.25;
  master.connect(comp).connect(ctx.destination);
  // reverb send
  const ir = ctx.createBuffer(2, SR * 2.6, SR);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / d.length, 3.2);
  }
  const rev = ctx.createConvolver();
  rev.buffer = ir;
  const revG = ctx.createGain();
  revG.gain.value = 0.5;
  rev.connect(revG).connect(master);
  const noiseBuf = ctx.createBuffer(1, SR * 2, SR);
  {
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
  }

  // ---- plumbing ----
  function out(node, pan = 0, wet = 0.15, bus = master) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    node.connect(p).connect(bus);
    if (wet > 0) {
      const s = ctx.createGain();
      s.gain.value = wet;
      p.connect(s).connect(rev);
    }
  }
  function ad(t, a, d, peak) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  function osc(type, f, t, dur) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }
  function noise(t, dur, rate = 1) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    n.loop = true;
    n.playbackRate.value = rate;
    n.start(t, R() * 1.5);
    n.stop(t + dur + 0.05);
    return n;
  }
  function filt(type, f, q = 0.7) {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }

  // ---- instruments ----
  const I = {
    epiano(t, m, dur, g = 0.2, pan = 0) {
      const f = mtof(m), e = ad(t, 0.006, Math.max(0.5, dur * 1.6), g);
      osc('sine', f, t, dur * 1.7).connect(e);
      const e2 = ad(t, 0.004, 0.35, g * 0.35);
      osc('sine', f * 2, t, 0.5).connect(e2).connect(e);
      const e3 = ad(t, 0.002, 0.12, g * 0.2);
      osc('sine', f * 4.02, t, 0.2).connect(e3).connect(e);
      out(e, pan, 0.22);
    },
    bell(t, m, dur, g = 0.14, pan = 0) {
      const f = mtof(m), e = ad(t, 0.002, Math.max(0.6, dur * 2), g);
      osc('sine', f, t, dur * 2.2).connect(e);
      const e2 = ad(t, 0.002, 0.3, g * 0.4);
      osc('sine', f * 3.01, t, 0.4).connect(e2).connect(e);
      const e3 = ad(t, 0.001, 0.12, g * 0.2);
      osc('sine', f * 5.4, t, 0.2).connect(e3).connect(e);
      out(e, pan, 0.4);
    },
    bass(t, m, dur, g = 0.3) {
      const f = mtof(m), e = ad(t, 0.008, Math.max(0.2, dur), g), lp = filt('lowpass', 420);
      osc('triangle', f, t, dur + 0.1).connect(lp).connect(e);
      osc('sine', f, t, dur + 0.1).connect(e);
      out(e, 0, 0.04);
    },
    pad(t, notes, dur, g = 0.05) {
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + Math.min(0.9, dur * 0.4));
      e.gain.setValueAtTime(g, t + dur - 0.3);
      e.gain.linearRampToValueAtTime(0.0001, t + dur + 0.7);
      const lp = filt('lowpass', 1100, 0.3);
      for (const m of notes) for (const det of [-6, 7]) {
        const o = osc('sawtooth', mtof(m), t, dur + 0.8);
        o.detune.value = det;
        o.connect(lp);
      }
      lp.connect(e);
      out(e, 0, 0.35);
    },
    lead(t, m, dur, g = 0.13, pan = 0.1) {
      const f = mtof(m), e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + 0.03);
      e.gain.setValueAtTime(g * 0.8, t + dur * 0.7);
      e.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
      const o = osc('triangle', f, t, dur + 0.15), vib = osc('sine', 5.5, t, dur + 0.15), vg = ctx.createGain();
      vg.gain.setValueAtTime(0, t);
      vg.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(dur, 0.3));
      vib.connect(vg).connect(o.frequency);
      const o2 = osc('sine', f * 2, t, dur + 0.15), g2 = ctx.createGain();
      g2.gain.value = 0.25;
      o.connect(e);
      o2.connect(g2).connect(e);
      out(e, pan, 0.3);
    },
    pluck(t, m, dur, g = 0.16, pan = -0.1) {
      const f = mtof(m), e = ad(t, 0.003, Math.max(0.16, dur * 0.7), g), lp = filt('lowpass', 2200, 2);
      lp.frequency.setValueAtTime(3000, t);
      lp.frequency.exponentialRampToValueAtTime(500, t + 0.18);
      osc('sawtooth', f, t, dur).connect(lp).connect(e);
      out(e, pan, 0.2);
    },
    arp(t, m, dur, g = 0.07, pan = 0) {
      const e = ad(t, 0.003, 0.14, g), lp = filt('lowpass', 2600, 1);
      osc('square', mtof(m), t, 0.2).connect(lp).connect(e);
      out(e, pan, 0.2);
    },
  };
  const D = {
    kick(t, g = 0.5) {
      const o = osc('sine', 130, t, 0.3), e = ad(t, 0.002, 0.24, g);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      o.connect(e);
      out(e, 0, 0);
    },
    snare(t, g = 0.2) {
      const e = ad(t, 0.002, 0.16, g);
      noise(t, 0.2).connect(filt('bandpass', 1900, 0.8)).connect(e);
      const e2 = ad(t, 0.002, 0.08, g * 0.6);
      osc('triangle', 190, t, 0.1).connect(e2);
      out(e, 0, 0.12);
      out(e2, 0, 0);
    },
    hat(t, g = 0.06, d = 0.04) {
      const e = ad(t, 0.001, d, g);
      noise(t, d + 0.02).connect(filt('highpass', 7500)).connect(e);
      out(e, 0.25, 0.03);
    },
    tick(t, f = 1700, g = 0.1, pan = 0) {
      const e = ad(t, 0.001, 0.035, g);
      osc('sine', f, t, 0.05).connect(e);
      out(e, pan, 0.1);
    },
  };

  // ---- sound effects ----
  const X = {
    sweep(t, f0, f1, dur, g = 0.15, type = 'sine', pan = 0, wet = 0.2) {
      const o = osc(type, f0, t, dur), e = ad(t, 0.01, dur, g);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      o.connect(e);
      out(e, pan, wet);
    },
    thud(t, g = 0.4, f = 90) {
      const o = osc('sine', f, t, 0.3), e = ad(t, 0.002, 0.22, g);
      o.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.2);
      o.connect(e);
      out(e, 0, 0.12);
      const e2 = ad(t, 0.001, 0.05, g * 0.3);
      noise(t, 0.06).connect(filt('lowpass', 900)).connect(e2);
      out(e2, 0, 0.1);
    },
    whoosh(t, dur, g = 0.12, f0 = 400, f1 = 2400, pan = 0) {
      const bp = filt('bandpass', f0, 1.2), e = ctx.createGain();
      bp.frequency.setValueAtTime(f0, t);
      bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + dur * 0.5);
      e.gain.linearRampToValueAtTime(0.0001, t + dur);
      noise(t, dur).connect(bp).connect(e);
      out(e, pan, 0.2);
    },
    boing(t, g = 0.14, f = 300) {
      const o = osc('sine', f, t, 0.4), e = ad(t, 0.004, 0.32, g), l = osc('sine', 22, t, 0.4), lg = ctx.createGain();
      o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.3);
      lg.gain.value = f * 0.12;
      l.connect(lg).connect(o.frequency);
      o.connect(e);
      out(e, 0, 0.2);
    },
    blip(t, m, g = 0.1, pan = 0) {
      const f = mtof(m), o = osc('sine', f * 0.7, t, 0.12), e = ad(t, 0.002, 0.1, g);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      o.connect(e);
      out(e, pan, 0.25);
    },
    beep(t, f, dur, g = 0.08, type = 'square') {
      const e = ctx.createGain();
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(g, t + 0.004);
      e.gain.setValueAtTime(g, t + dur - 0.01);
      e.gain.linearRampToValueAtTime(0, t + dur);
      osc(type, f, t, dur).connect(filt('lowpass', 3800)).connect(e);
      out(e, 0, 0.12);
    },
    crunch(t, g = 0.16) {
      for (let i = 0; i < 4; i++) {
        const e = ad(t + i * 0.022 + R() * 0.008, 0.001, 0.03, g * (0.5 + R() * 0.5));
        noise(t + i * 0.022, 0.05).connect(filt('bandpass', 2400 + R() * 2600, 2)).connect(e);
        out(e, 0, 0.05);
      }
    },
    rumble(t, dur, g = 0.12, f = 140, shape = [0, 1, 1, 0]) {
      const e = ctx.createGain(), lp = filt('lowpass', f, 0.5);
      e.gain.setValueAtTime(g * shape[0] + 0.0001, t);
      e.gain.linearRampToValueAtTime(g * shape[1], t + dur * 0.3);
      e.gain.linearRampToValueAtTime(g * shape[2], t + dur * 0.8);
      e.gain.linearRampToValueAtTime(g * shape[3] + 0.0001, t + dur);
      noise(t, dur, 0.6).connect(lp).connect(e);
      out(e, 0, 0.05);
    },
    air(t, dur, g = 0.03, f = 900) {
      const e = ctx.createGain(), bp = filt('bandpass', f, 0.4), l = osc('sine', 0.23, t, dur), lg = ctx.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + Math.min(1.5, dur * 0.3));
      e.gain.setValueAtTime(g, t + dur - Math.min(1.2, dur * 0.3));
      e.gain.linearRampToValueAtTime(0.0001, t + dur);
      lg.gain.value = f * 0.4;
      l.connect(lg).connect(bp.frequency);
      noise(t, dur).connect(bp).connect(e);
      out(e, 0, 0.1);
    },
    chirp(t, g = 0.05, pan = 0.4, f = 3200) {
      for (let i = 0; i < 3; i++) {
        const tt = t + i * 0.09, o = osc('sine', f, tt, 0.07), e = ad(tt, 0.004, 0.05, g);
        o.frequency.exponentialRampToValueAtTime(f * (1.25 + R() * 0.3), tt + 0.05);
        o.connect(e);
        out(e, pan, 0.35);
      }
    },
    gull(t, g = 0.035, pan = -0.4) {
      for (let i = 0; i < 2; i++) {
        const tt = t + i * 0.34, o = osc('triangle', 1250, tt, 0.3), e = ad(tt, 0.03, 0.24, g);
        o.frequency.linearRampToValueAtTime(1700, tt + 0.08);
        o.frequency.linearRampToValueAtTime(980, tt + 0.28);
        o.connect(e);
        out(e, pan, 0.5);
      }
    },
    typing(t0, t1, rate, g = 0.035, pan = 0) {
      for (let t = t0; t < t1; t += (0.6 + R() * 0.9) / rate) D.tick(t, 2200 + R() * 1800, g * (0.5 + R() * 0.6), pan + (R() - 0.5) * 0.3);
    },
    steps(t0, t1, every = 0.11, g = 0.07) {
      let i = 0;
      for (let t = t0; t < t1; t += every) D.tick(t, i++ % 2 ? 520 : 440, g, 0);
    },
    bingbong(t, g = 0.1) {
      I.bell(t, 76, 0.5, g);
      I.bell(t + 0.32, 72, 0.7, g);
    },
    buzz(t, dur, f = 150, g = 0.14) {
      X.beep(t, f, dur, g, 'sawtooth');
      X.beep(t, f * 1.5, dur, g * 0.5, 'square');
    },
    servo(t, dur, f0, f1, g = 0.05) {
      const o = osc('sawtooth', f0, t, dur), e = ctx.createGain(), lp = filt('lowpass', 900, 3);
      o.frequency.linearRampToValueAtTime(f1, t + dur);
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + 0.05);
      e.gain.setValueAtTime(g, t + dur - 0.06);
      e.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(lp).connect(e);
      out(e, 0, 0.15);
    },
  };

  // =====================================================================================
  //  MUSIC
  // =====================================================================================
  const bar = (n) => n * BAR;
  const _ = null;
  const CH = {
    C: [48, [60, 64, 67, 71]], Am: [45, [57, 60, 64, 67]], F: [41, [53, 57, 60, 64]], G: [43, [55, 59, 62, 64]],
    Em: [40, [55, 59, 62, 64]], Dm: [38, [53, 57, 62, 65]], E7: [40, [52, 56, 59, 62]], Am_: [45, [57, 60, 64]],
  };
  const MEL = [
    [76, _, 79, _, 81, 79, 76, _],
    [74, _, 76, _, 72, _, _, _],
    [69, 72, 74, _, 76, 74, 72, _],
    [74, _, _, 71, 74, _, 79, _],
    [76, _, 79, _, 84, _, 81, 79],
    [76, _, _, 72, 74, 76, _, _],
    [77, 76, 74, _, 72, _, 69, _],
    [71, _, 74, _, 72, _, _, _],
  ];
  const LAB = [
    [69, _, 72, _, 76, _, 75, 76],
    [68, _, 71, _, 74, _, 72, 71],
    [74, _, 77, _, 81, _, 80, 81],
    [76, _, 74, _, 71, _, 68, _],
  ];
  const E8 = BEAT / 2, S16 = BEAT / 4;
  const mel = (b, row, inst = 'lead', g = 0.12, oct = 0) => row.forEach((m, i) => { if (m !== _) { let len = 1; while (i + len < 8 && row[i + len] === _) len++; I[inst](bar(b) + i * E8, m + oct, E8 * len * 0.92, g); } });
  const comp_ = (b, ch, g = 0.085, pattern = [0, 1.5, 2.5]) => pattern.forEach((bt, j) => CH[ch][1].forEach((m, i) => I.epiano(bar(b) + bt * BEAT + i * 0.012, m, BEAT * 1.2, g * (j ? 0.75 : 1), (i - 1.5) * 0.16)));
  const bassline = (b, ch, g = 0.26, pat = [[0, 0], [1.5, 0], [2, 7], [3, 0]]) => pat.forEach(([bt, iv]) => I.bass(bar(b) + bt * BEAT, CH[ch][0] + iv, BEAT * 0.7, g));
  const groove = (b, lvl = 1) => {
    for (let i = 0; i < 4; i++) {
      const t = bar(b) + i * BEAT;
      if (i % 2 === 0) D.kick(t, 0.42 * lvl);
      else D.snare(t, 0.16 * lvl);
      D.hat(t + E8, 0.05 * lvl);
      if (lvl > 1.1) { D.hat(t, 0.03); D.hat(t + S16, 0.022); D.hat(t + 3 * S16, 0.022); }
    }
    D.kick(bar(b) + 2.5 * BEAT, 0.25 * lvl);
  };

  // --- dawn (bars 0–1): pad + music box ---
  I.pad(0, [48, 55, 64, 71], BAR * 2, 0.045);
  [[0.6, 88], [1.2, 91], [1.8, 93], [2.4, 91], [3.0, 88], [3.9, 84]].forEach(([t, m]) => I.bell(t, m, 0.8, 0.06, 0.2));
  // --- wake (bars 2–4) ---
  I.pad(bar(2), [45, 52, 60, 64], BAR, 0.03);
  I.pad(bar(3), [41, 53, 57, 64], BAR, 0.035);
  I.bass(bar(3) + 2 * BEAT, 41, BEAT, 0.18);
  // he's up: pickup fill into the tune
  comp_(4, 'G', 0.08);
  bassline(4, 'G', 0.22);
  mel(4, MEL[3], 'lead', 0.1);
  [0, 1, 2, 2.5, 3, 3.25, 3.5, 3.75].forEach((bt, i) => (i > 3 ? D.snare(bar(4) + bt * BEAT, 0.07 + i * 0.012) : D.hat(bar(4) + bt * BEAT, 0.05)));
  // --- breakfast (5–7), commute (8–11), hq (12–13): the main tune ---
  const seq = [[5, 'C', 0], [6, 'Am', 1], [7, 'F', 2], [8, 'G', 3], [9, 'C', 4], [10, 'Am', 5], [11, 'F', 6], [12, 'G', 7], [13, 'C', 0]];
  for (const [b, ch, m] of seq) {
    comp_(b, ch, b === 13 ? 0.1 : 0.085);
    bassline(b, ch);
    groove(b, b >= 8 && b <= 11 ? 1.15 : 1);
    mel(b, MEL[m], 'lead', 0.12);
    if (b >= 12) mel(b, MEL[m], 'bell', 0.06, 12);
    I.pad(bar(b), CH[ch][1].map((x) => x - 12), BAR, 0.022);
  }
  // --- work (14–18): double-time, arps climbing ---
  const wseq = ['C', 'Am', 'F', 'G'];
  for (let b = 14; b < 18; b++) {
    const ch = wseq[b - 14], lvl = 1.15 + (b - 14) * 0.08;
    for (let i = 0; i < 4; i++) {
      const t = bar(b) + i * BEAT;
      D.kick(t, 0.4);
      if (i % 2) D.snare(t, 0.15);
      for (let k = 0; k < 4; k++) D.hat(t + k * S16, k === 2 ? 0.055 : 0.03, 0.03);
    }
    bassline(b, ch, 0.26, [[0, 0], [0.5, 0], [1, 12], [1.5, 0], [2, 0], [2.5, 7], [3, 12], [3.5, 7]]);
    const notes = CH[ch][1];
    for (let i = 0; i < 16; i++) I.arp(bar(b) + i * S16, notes[[0, 1, 2, 3, 2, 1][i % 6]] + 12 + (b >= 16 ? 12 * (i % 2) : 0), S16, 0.045 * lvl, Math.sin(i) * 0.5);
    comp_(b, ch, 0.07, [0, 2]);
    mel(b, MEL[4 + (b - 14)], 'lead', 0.11);
    if (b >= 16) mel(b, MEL[4 + (b - 14)], 'bell', 0.05, 12);
  }
  // bar 18: the summons — everything drops out, a held suspense chord
  I.pad(bar(18), [40, 52, 56, 59, 62], BAR, 0.05);
  [0, 1, 2, 3].forEach((i) => I.pluck(bar(18) + i * BEAT, 40 + (i % 2) * 12, BEAT * 0.5, 0.12));
  // --- lab (19–28) ---
  const lseq = ['Am', 'Am', 'E7', 'Dm', 'E7', 'Am', 'E7', 'Dm'];
  for (let i = 0; i < 8; i++) {
    const b = 19 + i, ch = lseq[i], [root, notes] = CH[ch];
    if (i < 7) {
      // tick-tock + pizzicato
      for (let k = 0; k < 8; k++) D.tick(bar(b) + k * E8, k % 2 ? 1250 : 1650, 0.075, k % 2 ? 0.3 : -0.3);
      [0, 2].forEach((bt) => I.pluck(bar(b) + bt * BEAT, root + 12, BEAT * 0.6, 0.3, 0));
      [1, 3].forEach((bt) => notes.slice(1).forEach((m, j) => I.pluck(bar(b) + bt * BEAT + j * 0.01, m + 12, BEAT * 0.4, 0.11, 0.25)));
      D.kick(bar(b), 0.25);
      if (i > 0) mel(b, LAB[[0, 0, 1, 2, 3, 0, 1][i]], 'bell', 0.13);
      if (i > 2) mel(b, LAB[[0, 0, 1, 2, 3, 0, 1][i]], 'lead', 0.075, -12);
      I.pad(bar(b), notes.map((x) => x - 12), BAR, 0.035);
    }
  }
  // montage (lab local 16.8–20.4 → three 1.2 s gags): a stab on each
  const labT = S.lab.start;
  [[16.8, 'Dm'], [18.0, 'E7'], [19.2, 'Am']].forEach(([lt, ch], i) => {
    const t = labT + lt;
    CH[ch][1].forEach((m) => I.pluck(t, m + 12, 0.5, 0.11, 0));
    I.bass(t, CH[ch][0], 0.5, 0.26);
    D.kick(t, 0.4);
    [0.6, 0.75, 0.9, 1.05].forEach((o, k) => D.tick(t + o, 1300 + k * 150, 0.05));
  });
  // reset (lab local 20.4): sunshine — C major, bells up
  const rT = labT + 20.4 + 0.76;
  I.pad(rT, [48, 55, 64, 67, 72], 2.6, 0.05);
  [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => I.bell(rT + i * 0.07, m, 1.2, 0.09, (i - 3) * 0.15));
  I.bass(rT, 36, 1.2, 0.3);
  [[1.3, 77], [1.6, 76], [1.9, 72], [2.3, 67]].forEach(([o, m]) => I.epiano(rT + o, m, 0.5, 0.12));
  // --- home (29–30): half-time, sleepy ---
  [['F', 29], ['G', 30]].forEach(([ch, b]) => {
    I.pad(bar(b), CH[ch][1], BAR, 0.045);
    I.bass(bar(b), CH[ch][0], BEAT * 2, 0.22);
    CH[ch][1].forEach((m, i) => I.epiano(bar(b) + i * 0.09, m, BEAT * 2.5, 0.07, (i - 1.5) * 0.2));
    D.kick(bar(b), 0.2);
    D.hat(bar(b) + 2 * BEAT, 0.03, 0.08);
  });
  [[0, 69], [1, 72], [2, 74], [4, 76], [5, 74], [6, 71]].forEach(([q, m]) => I.epiano(bar(29) + q * E8 * 2 * 0.75 + 0.6, m, 0.8, 0.08, 0.2));
  // --- balcony (31–37): the tune again, slow and wide ---
  const bseq = [['F', [69, _, 72, _]], ['G', [71, _, 74, _]], ['Em', [79, _, 76, _]], ['Am', [72, _, _, _]], ['F', [69, 72, 77, _]], ['G', [79, _, 74, _]], ['C', [72, 76, 79, 84]]];
  bseq.forEach(([ch, row], i) => {
    const b = 31 + i, last = i === 6;
    I.pad(bar(b), CH[ch][1], last ? BAR * 1.1 : BAR, last ? 0.06 : 0.05);
    I.pad(bar(b), [CH[ch][0], CH[ch][0] + 12], last ? BAR * 1.1 : BAR, 0.03);
    I.bass(bar(b), CH[ch][0], BEAT * 3, 0.2);
    CH[ch][1].forEach((m, j) => I.epiano(bar(b) + 0.02 + j * 0.11, m, BEAT * 3, 0.055, (j - 1.5) * 0.25));
    row.forEach((m, q) => m !== _ && I.epiano(bar(b) + q * BEAT, m, BEAT * 1.6, 0.13, 0.05));
    row.forEach((m, q) => m !== _ && i >= 4 && I.bell(bar(b) + q * BEAT, m + 12, BEAT * 1.5, 0.035, -0.2));
  });
  // closing music-box echo of the opening
  [[0.3, 88], [0.9, 91], [1.5, 96]].forEach(([o, m]) => I.bell(bar(37) + o + 0.6, m, 1.2, 0.045, 0.2));

  // =====================================================================================
  //  SOUND EFFECTS (times follow the scene choreography)
  // =====================================================================================
  let T;
  // dawn
  X.air(0, 4.8, 0.02, 700);
  [0.9, 1.7, 2.9, 3.5].forEach((t, i) => X.chirp(t, 0.035, i % 2 ? 0.5 : -0.4, 2900 + i * 250));
  D.tick(4.05, 900, 0.09);
  // wake
  T = S.wake.start;
  D.tick(T + 0.35, 700, 0.12);
  for (let t = 0.45; t < 3.0; t += 0.3) { X.beep(T + t, 1976, 0.07, 0.05); X.beep(T + t + 0.1, 1976, 0.07, 0.05); }
  X.whoosh(T + 2.85, 0.2, 0.08, 500, 1500);
  X.thud(T + 3.05, 0.4, 120);
  X.boing(T + 3.06, 0.1, 240);
  X.blip(T + 3.82, 84, 0.1);
  X.boing(T + 3.84, 0.08, 420);
  X.whoosh(T + 4.6, 0.5, 0.09, 500, 1800);
  X.thud(T + 5.15, 0.3, 100);
  X.sweep(T + 5.5, 500, 900, 0.7, 0.05);
  X.steps(T + 6.35, T + 7.2, 0.11, 0.06);
  // breakfast
  T = S.breakfast.start;
  X.rumble(T, 1.05, 0.03, 400, [0.3, 1, 1, 1]);
  D.tick(T + 1.05, 600, 0.16);
  X.boing(T + 1.05, 0.14, 380);
  I.bell(T + 1.12, 96, 0.6, 0.1);
  D.tick(T + 2.2, 900, 0.08); D.tick(T + 2.5, 1000, 0.08);
  [3.0, 3.28, 3.75, 4.03].forEach((t) => X.crunch(T + t));
  X.whoosh(T + 4.5, 0.35, 0.06, 1500, 600);
  X.blip(T + 4.88, 79, 0.07);
  X.whoosh(T + 5.0, 0.45, 0.07, 500, 1500);
  X.thud(T + 5.5, 0.25, 110);
  X.steps(T + 5.75, T + 7.2, 0.11, 0.06);
  // commute
  T = S.commute.start;
  X.air(T, 3.6, 0.03, 300);
  X.rumble(T + 0.1, 2.6, 0.2, 170, [0.05, 0.9, 1, 0.15]);
  X.sweep(T + 1.7, 2600, 1300, 0.85, 0.035, 'sine', -0.3, 0.4);
  X.bingbong(T + 2.55, 0.09);
  X.whoosh(T + 2.6, 0.4, 0.08, 800, 2400);
  X.steps(T + 3.0, T + 3.55, 0.1, 0.06);
  X.rumble(T + 3.6, 4.2, 0.13, 150, [1, 1, 1, 0.6]);
  for (let t = 3.6; t < 7.8; t += 0.6) { D.tick(T + t, 180, 0.12); D.tick(T + t + 0.12, 160, 0.1); }
  X.blip(T + 6.5, 81, 0.07, 0.3);
  X.blip(T + 6.95, 86, 0.06);
  X.rumble(T + 7.8, 1.8, 0.07, 200, [1, 1, 0.6, 0]);
  X.sweep(T + 8.3, 400, 1600, 1.3, 0.05, 'sine', 0, 0.6);
  X.whoosh(T + 8.6, 1.0, 0.08, 800, 5000);
  // hq
  T = S.hq.start;
  X.air(T, 4.8, 0.035, 1200);
  [0.5, 1.6].forEach((t, i) => X.chirp(T + t, 0.03, i ? -0.5 : 0.5, 3300));
  X.whoosh(T + 1.4, 1.6, 0.07, 300, 500, 0);
  X.steps(T + 0.1, T + 2.6, 0.12, 0.045);
  for (let i = 0; i < 6; i++) D.tick(T + 1.95 + i * 0.05, 800 + R() * 600, 0.05, -0.3);
  X.sweep(T + 3.5, 220, 150, 0.2, 0.09);
  X.beep(T + 4.0, 1568, 0.07, 0.05, 'sine'); X.beep(T + 4.1, 2093, 0.1, 0.05, 'sine');
  X.whoosh(T + 4.05, 0.4, 0.06, 600, 1600);
  X.steps(T + 4.15, T + 4.8, 0.11, 0.05);
  // work
  T = S.work.start;
  X.whoosh(T + 0.1, 0.5, 0.06, 500, 1500);
  X.thud(T + 0.7, 0.18, 120);
  [0.95, 1.05, 1.18, 1.3].forEach((t) => D.tick(T + t, 2600, 0.07));
  X.blip(T + 0.95, 84, 0.1, 0.3);
  X.typing(T + 1.55, T + 2.5, 9, 0.04);
  X.blip(T + 2.3, 88, 0.1, -0.2);
  // pops: clones and prompts arriving faster and faster
  const PENT = [72, 74, 76, 79, 81, 84, 86, 88];
  for (let t = 2.95, gap = 0.3; t < 6.6; t += gap, gap = Math.max(0.035, gap * 0.9)) X.blip(T + t, PENT[Math.floor(R() * 8)], 0.045, R() * 1.6 - 0.8);
  X.typing(T + 2.9, T + 9.4, 22, 0.02);
  X.typing(T + 6.6, T + 9.4, 16, 0.045);
  I.bell(T + 7.7, 84, 0.3, 0.09); I.bell(T + 7.85, 88, 0.5, 0.09);
  [9.5, 10.1, 10.7].forEach((t) => { X.beep(T + t, 392, 0.22, 0.07, 'sawtooth'); X.beep(T + t + 0.22, 311, 0.26, 0.07, 'sawtooth'); });
  X.servo(T + 9.7, 0.8, 180, 110, 0.05);
  D.tick(T + 10.55, 500, 0.16); X.thud(T + 10.6, 0.2, 140);
  X.blip(T + 9.8, 86, 0.07);
  X.servo(T + 10.9, 1.1, 110, 260, 0.06);
  // lab
  T = labT;
  X.air(T, 24, 0.014, 240);
  X.servo(T, 1.3, 260, 120, 0.05);
  D.tick(T + 1.35, 500, 0.12); X.thud(T + 1.4, 0.2, 110);
  X.servo(T + 1.6, 0.8, 120, 240, 0.03);
  I.bell(T + 1.8, 91, 0.3, 0.05);
  // exp 1
  for (let t = 2.4; t < 4.6; t += 0.075) D.tick(T + t, 1400 + (Math.floor(t * 7) % 3) * 300, 0.022, -0.5);
  D.tick(T + 3.5, 420, 0.16);
  X.beep(T + 3.5, 110, 3.6, 0.03, 'sawtooth');
  X.sweep(T + 3.5, 300, 1400, 0.5, 0.05, 'sine', 0, 0.5);
  X.blip(T + 5.5, 86, 0.09);
  [5.55, 5.7, 5.85, 6.0, 6.15].forEach((t, i) => I.bell(T + t, 93 + [0, 3, 7, 10, 14][i], 0.4, 0.035, i * 0.2 - 0.4));
  for (let t = 5.0; t < 7.0; t += 0.09) if (R() < 0.7) D.tick(T + t, 3200 + R() * 800, 0.012, 0.6);
  // exp 2
  for (let t = 7.2; t < 8.6; t += S16) D.tick(T + t, 2400, 0.022, 0.35);
  [8.55, 8.63, 8.71, 8.79].forEach((t) => D.tick(T + t, 700, 0.1, -0.5));
  X.thud(T + 8.9, 0.3, 130);
  X.sweep(T + 8.95, 520, 70, 1.4, 0.1, 'sawtooth', 0, 0.3);
  [[9.7, 62], [10.05, 61], [10.4, 60], [10.75, 59]].forEach(([t, m], i) => I.lead(T + t, m, 0.3 + (i === 3 ? 0.5 : 0), 0.08, -0.2));
  [9.7, 10.1, 10.5].forEach((t, i) => X.blip(T + t, 76 - i * 2, 0.07, 0.5));
  X.thud(T + 10.32, 0.18, 300);
  I.bell(T + 11.4, 88, 0.5, 0.08); I.bell(T + 11.52, 91, 0.6, 0.08);
  [11.45, 11.52, 11.6].forEach((t) => D.tick(T + t, 700, 0.08, -0.5));
  X.sweep(T + 11.5, 90, 480, 0.45, 0.06, 'sawtooth');
  // exp 3
  X.rumble(T + 12.0, 3.0, 0.05, 500, [0.4, 1, 1, 1]);
  for (let t = 12.0, gap = 0.14; t < 15.0; t += gap, gap = Math.max(0.085, gap * 0.985)) D.tick(T + t, 480, 0.06, -0.3);
  D.tick(T + 12.95, 380, 0.16, 0.5); X.thud(T + 13.0, 0.22, 150);
  X.whoosh(T + 13.1, 0.45, 0.08, 3000, 800, 0.4);
  X.sweep(T + 13.4, 700, 110, 1.6, 0.06, 'sine', 0.3, 0.3);
  for (let t = 13.4; t < 15.0; t += 0.13) X.blip(T + t, 70 - (t - 13.4) * 9 + R() * 3, 0.03, 0.4);
  X.buzz(T + 15.0, 0.28, 147, 0.1); X.buzz(T + 15.36, 0.42, 147, 0.1);
  X.sweep(T + 15.0, 900, 300, 0.25, 0.05, 'sawtooth');
  X.thud(T + 15.75, 0.45, 80);
  // incidents
  D.tick(T + 16.95, 500, 0.06); D.tick(T + 17.1, 460, 0.06);
  X.whoosh(T + 17.0, 0.4, 0.06, 900, 400);
  X.thud(T + 17.43, 0.45, 95); X.crunch(T + 17.44, 0.14);
  X.whoosh(T + 17.45, 0.5, 0.07, 2500, 5000);
  X.blip(T + 17.2, 88, 0.07, 0.4);
  X.whoosh(T + 18.08, 0.35, 0.07, 500, 1500);
  X.crunch(T + 18.5, 0.16);
  X.sweep(T + 18.5, 1800, 200, 0.18, 0.09, 'square');
  X.sweep(T + 18.6, 440, 70, 0.55, 0.08, 'sawtooth');
  I.lead(T + 18.85, 64, 0.14, 0.06); I.lead(T + 19.0, 60, 0.2, 0.06);
  X.whoosh(T + 19.28, 0.3, 0.1, 400, 1400);
  X.thud(T + 19.59, 0.6, 70); X.thud(T + 19.6, 0.35, 160); D.tick(T + 19.59, 300, 0.2);
  X.blip(T + 20.0, 72, 0.05);
  // reset
  X.steps(T + 20.45, T + 20.95, 0.14, 0.07);
  X.whoosh(T + 21.0, 0.16, 0.07, 500, 1500);
  X.thud(T + 21.16, 0.4, 150); D.tick(T + 21.16, 800, 0.16);
  X.whoosh(T + 21.18, 0.7, 0.1, 2000, 6000);
  X.sweep(T + 21.2, 120, 620, 1.1, 0.07, 'sine', 0.3, 0.3);
  for (let i = 0; i < 16; i++) X.blip(T + 21.25 + R() * 0.9, 84 + Math.floor(R() * 12), 0.022, R() * 1.6 - 0.8);
  X.boing(T + 21.38, 0.1, 360);
  [22.2, 22.62, 23.04, 23.46].forEach((t) => X.thud(T + t, 0.12, 190));
  // home
  T = S.home.start;
  X.rumble(T, 4.8, 0.12, 150, [0.8, 1, 1, 0.8]);
  for (let t = 0; t < 4.8; t += 0.6) { D.tick(T + t, 180, 0.1); D.tick(T + t + 0.12, 160, 0.08); }
  X.bingbong(T + 3.95, 0.09);
  X.blip(T + 4.05, 86, 0.07);
  // balcony
  T = S.balcony.start;
  X.air(T, 16.8, 0.04, 600);
  X.air(T + 3, 13.8, 0.02, 1800);
  X.whoosh(T + 0.1, 0.4, 0.05, 500, 900);
  X.steps(T + 0.3, T + 1.5, 0.16, 0.04);
  X.thud(T + 2.0, 0.12, 200); X.thud(T + 2.55, 0.14, 180);
  X.gull(T + 3.6, 0.03, -0.5); X.gull(T + 5.6, 0.022, 0.3);
  // the sigh
  {
    const t = T + 7.9, e = ctx.createGain(), bp = filt('bandpass', 1300, 0.7);
    e.gain.setValueAtTime(0.0001, t);
    e.gain.linearRampToValueAtTime(0.03, t + 0.5);
    e.gain.linearRampToValueAtTime(0.05, t + 0.75);
    e.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    bp.frequency.setValueAtTime(1500, t);
    bp.frequency.linearRampToValueAtTime(1700, t + 0.55);
    bp.frequency.exponentialRampToValueAtTime(500, t + 1.6);
    noise(t, 1.7).connect(bp).connect(e);
    out(e, 0, 0.3);
  }
  X.blip(T + 9.3, 79, 0.06, -0.2);
  [72, 74, 76, 79, 81, 84].forEach((m, i) => I.bell(T + 9.6 + i * 0.3, m + 12, 0.4, 0.04, -0.3));
  [10.6, 10.75, 10.86].forEach((t, i) => I.bell(T + t, 96 + i * 2, 0.5, 0.04 + i * 0.02, 0.2));
  I.epiano(T + 12.0, 76, 0.3, 0.07); I.epiano(T + 12.2, 79, 0.6, 0.07);
  for (let t = 11; t < 16.4; t += 0.33 + R() * 0.3) I.bell(T + t, 96 + Math.floor(R() * 5) * 2 + 3, 0.4, 0.012 + R() * 0.012, R() * 1.8 - 0.9);
  // master fade at the very end
  master.gain.setValueAtTime(1.25, DUR - 0.9);
  master.gain.linearRampToValueAtTime(0.0001, DUR - 0.02);

  return ctx.startRendering();
}

export function encodeWav(buf) {
  const n = buf.length, ch = buf.numberOfChannels, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * ch * 2, true);
  out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { out.setInt16(o, Math.max(-1, Math.min(1, data[c][i])) * 32767, true); o += 2; }
  return out.buffer;
}
