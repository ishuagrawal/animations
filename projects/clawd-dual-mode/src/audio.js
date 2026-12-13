// Original score + foley, rendered offline with Web Audio. Every note and every sound effect is
// scheduled in beats on the same grid the picture is cut on (timeline.js: BPM, L, F, CUES), so a
// cut, a pose and a hit are the same number in both. Structure of each 16-beat card:
//   0–6   calm: the theme on that role's instrument, brushes-and-rim groove, foley on the cues
//   6–8   stop: everything drops out; a riser, and a "ting" on 7 for the glint
//   8     the flip: sub + crash, then the same theme double-time over full drums
//   10·12 escalations (crash, extra layers, snare build)   14  stop-time hit for the pose
//   15.5  whoosh into the next card
// The theme climbs a whole tone every two cards and resolves to the relative major in the finale.
import { SPB, DUR, CARDS, CUES, L, F, INTRO, FIN0, cardStart } from './timeline.js';

const SR = 48000;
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
const TR = [0, 0, 2, 2, 4, 4]; // semitones above A minor, per card

export async function renderScore() {
  const ctx = new OfflineAudioContext(2, Math.ceil(DUR * SR), SR);
  const R = rng(20261002);
  // ---- buses ----
  const master = ctx.createGain();
  master.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 8;
  comp.ratio.value = 3;
  comp.attack.value = 0.006;
  comp.release.value = 0.16;
  const clip = ctx.createWaveShaper();
  {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = (Math.tanh(x * 1.5) / Math.tanh(1.5)) * 0.97; }
    clip.curve = c;
    clip.oversample = '2x';
  }
  master.connect(comp).connect(clip).connect(ctx.destination);
  const bus = (g) => { const n = ctx.createGain(); n.gain.value = g; n.connect(master); return n; };
  const B = { drums: bus(0.95), music: bus(0.8), bass: bus(0.85), fx: bus(0.9) };
  const ir = ctx.createBuffer(2, SR * 2.0, SR);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / d.length, 3.4); }
  const rev = ctx.createConvolver();
  rev.buffer = ir;
  const revG = ctx.createGain();
  revG.gain.value = 0.42;
  rev.connect(revG).connect(master);
  const noiseBuf = ctx.createBuffer(1, SR * 2, SR);
  { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
  const dist = (() => { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * 5); } return c; })();

  // ---- plumbing ----
  function out(node, o = {}) {
    const p = ctx.createStereoPanner();
    p.pan.value = o.pan ?? 0;
    node.connect(p).connect(o.bus ?? B.music);
    if ((o.wet ?? 0.12) > 0) { const s = ctx.createGain(); s.gain.value = o.wet ?? 0.12; p.connect(s).connect(rev); }
  }
  function env(t, a, d, peak, sus = 0, hold = 0, rel = 0.03) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (sus > 0) {
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + d);
      g.gain.setValueAtTime(Math.max(0.0001, peak * sus), t + a + d + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d + hold + rel);
    } else g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  function osc(type, f, t, dur, det = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = det;
    o.start(t);
    o.stop(t + dur + 0.06);
    return o;
  }
  function noise(t, dur, rate = 1) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    n.loop = true;
    n.playbackRate.value = rate;
    n.start(t, R() * 1.5);
    n.stop(t + dur + 0.06);
    return n;
  }
  function filt(type, f, q = 0.7) {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }

  // ---- drums ----
  const D = {
    kick(t, g = 1) {
      const o = osc('sine', 150, t, 0.4), e = env(t, 0.002, 0.3, 0.95 * g);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.1);
      o.connect(e);
      out(e, { bus: B.drums, wet: 0.02 });
      const c = noise(t, 0.02), ce = env(t, 0.001, 0.02, 0.25 * g);
      c.connect(filt('highpass', 2500)).connect(ce);
      out(ce, { bus: B.drums, wet: 0 });
    },
    snare(t, g = 1) {
      const n = noise(t, 0.2), e = env(t, 0.001, 0.17, 0.5 * g);
      n.connect(filt('bandpass', 2100, 0.6)).connect(e);
      out(e, { bus: B.drums, wet: 0.14 });
      const o = osc('triangle', 210, t, 0.12), oe = env(t, 0.001, 0.09, 0.42 * g);
      o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      o.connect(oe);
      out(oe, { bus: B.drums, wet: 0.05 });
    },
    hat(t, g = 1, open = false, pan = 0.2) {
      const n = noise(t, open ? 0.3 : 0.05, 1.4), e = env(t, 0.001, open ? 0.24 : 0.035, 0.2 * g);
      n.connect(filt('highpass', 7500)).connect(e);
      out(e, { bus: B.drums, wet: 0.03, pan });
    },
    crash(t, g = 1) {
      const n = noise(t, 1.8, 1.2), e = env(t, 0.002, 1.6, 0.34 * g);
      n.connect(filt('highpass', 3800)).connect(e);
      out(e, { bus: B.drums, wet: 0.25, pan: -0.15 });
    },
    tom(t, f = 110, g = 1, pan = 0) {
      const o = osc('sine', f * 1.5, t, 0.32), e = env(t, 0.002, 0.26, 0.7 * g);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.1);
      o.connect(e);
      out(e, { bus: B.drums, wet: 0.1, pan });
    },
    rim(t, g = 1) {
      const o = osc('square', 1650, t, 0.03), e = env(t, 0.0005, 0.022, 0.16 * g);
      o.connect(filt('bandpass', 1800, 3)).connect(e);
      out(e, { bus: B.drums, wet: 0.12, pan: 0.15 });
    },
    shaker(t, g = 1) {
      const n = noise(t, 0.07, 1.3), e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(0.07 * g, t + 0.015);
      e.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      n.connect(filt('bandpass', 6500, 1.2)).connect(e);
      out(e, { bus: B.drums, wet: 0.05, pan: -0.25 });
    },
    clap(t, g = 1) {
      for (const dt of [0, 0.012, 0.026]) { const n = noise(t + dt, 0.12), e = env(t + dt, 0.001, dt ? 0.11 : 0.02, 0.3 * g); n.connect(filt('bandpass', 1300, 1.1)).connect(e); out(e, { bus: B.drums, wet: 0.2 }); }
    },
    sub(t, g = 1, len = 0.9) {
      const o = osc('sine', 62, t, len), e = env(t, 0.004, len, 0.95 * g);
      o.frequency.exponentialRampToValueAtTime(33, t + len * 0.7);
      o.connect(e);
      out(e, { bus: B.drums, wet: 0 });
    },
  };

  // ---- tonal instruments: I.name(t, midi, dur, gain, pan) ----
  const I = {
    chip(t, m, dur, g = 0.1, pan = 0) {
      const e = env(t, 0.002, 0.02, g, 0.8, Math.max(0.01, dur - 0.05), 0.04);
      osc('square', mtof(m), t, dur + 0.1).connect(filt('lowpass', 5200)).connect(e);
      out(e, { pan, wet: 0.1 });
    },
    harpsi(t, m, dur, g = 0.14, pan = 0) {
      const f = mtof(m), e = env(t, 0.001, Math.max(0.22, dur * 1.3), g), lp = filt('lowpass', 7000, 1.5);
      lp.frequency.setValueAtTime(7500, t);
      lp.frequency.exponentialRampToValueAtTime(1100, t + 0.22);
      osc('sawtooth', f, t, dur + 0.4).connect(lp);
      const o2 = osc('square', f * 2, t, dur + 0.4), g2 = ctx.createGain();
      g2.gain.value = 0.35;
      o2.connect(g2).connect(lp);
      lp.connect(e);
      out(e, { pan, wet: 0.16 });
    },
    bell(t, m, dur, g = 0.12, pan = 0) {
      const f = mtof(m), e = env(t, 0.002, Math.max(0.5, dur * 2), g);
      osc('sine', f, t, dur * 2 + 0.6).connect(e);
      const e2 = env(t, 0.001, 0.28, g * 0.4);
      osc('sine', f * 3.01, t, 0.4).connect(e2).connect(e);
      if (f * 5.4 < 18000) { const e3 = env(t, 0.001, 0.1, g * 0.2); osc('sine', f * 5.4, t, 0.2).connect(e3).connect(e); }
      out(e, { pan, wet: 0.32 });
    },
    marimba(t, m, dur, g = 0.2, pan = 0) {
      const f = mtof(m), e = env(t, 0.002, 0.34, g);
      osc('sine', f, t, 0.5).connect(e);
      const e2 = env(t, 0.001, 0.06, g * 0.5);
      osc('sine', f * 4, t, 0.1).connect(e2).connect(e);
      out(e, { pan, wet: 0.18 });
    },
    clar(t, m, dur, g = 0.13, pan = 0) {
      const f = mtof(m), e = env(t, 0.012, 0.03, g, 0.85, Math.max(0.01, dur - 0.06), 0.05);
      const lp = filt('lowpass', 1700, 1);
      osc('triangle', f, t, dur + 0.1).connect(lp);
      const o2 = osc('square', f, t, dur + 0.1), g2 = ctx.createGain();
      g2.gain.value = 0.22;
      o2.connect(g2).connect(lp);
      lp.connect(e);
      out(e, { pan, wet: 0.2 });
    },
    accord(t, m, dur, g = 0.09, pan = 0) {
      const f = mtof(m), e = env(t, 0.03, 0.04, g, 0.9, Math.max(0.01, dur - 0.08), 0.07), lp = filt('lowpass', 2800, 0.5);
      for (const det of [-9, 8]) osc('sawtooth', f, t, dur + 0.15, det).connect(lp);
      const o2 = osc('square', f * 2, t, dur + 0.15, 4), g2 = ctx.createGain();
      g2.gain.value = 0.18;
      o2.connect(g2).connect(lp);
      const trem = osc('sine', 6.2, t, dur + 0.15), tg = ctx.createGain();
      tg.gain.value = g * 0.18;
      trem.connect(tg).connect(e.gain);
      lp.connect(e);
      out(e, { pan, wet: 0.18 });
    },
    saw(t, m, dur, g = 0.09, pan = 0) {
      const f = mtof(m), e = env(t, 0.003, 0.04, g, 0.75, Math.max(0.01, dur - 0.06), 0.05), lp = filt('lowpass', 4200, 2);
      lp.frequency.setValueAtTime(5200, t);
      lp.frequency.exponentialRampToValueAtTime(1800, t + Math.max(0.08, dur));
      for (const det of [-11, 11]) osc('sawtooth', f, t, dur + 0.1, det).connect(lp);
      lp.connect(e);
      out(e, { pan, wet: 0.14 });
    },
    power(t, m, dur, g = 0.1, pan = 0) {
      const e = env(t, 0.004, 0.05, g, 0.8, Math.max(0.01, dur - 0.07), 0.06), pre = ctx.createGain(), ws = ctx.createWaveShaper(), lp = filt('lowpass', 2600, 0.8);
      pre.gain.value = 0.5;
      ws.curve = dist;
      for (const [iv, det] of [[0, -6], [7, 5], [12, 0]]) osc('sawtooth', mtof(m + iv), t, dur + 0.1, det).connect(pre);
      pre.connect(ws).connect(lp).connect(e);
      out(e, { pan, wet: 0.12 });
    },
    brass(t, m, dur, g = 0.1, pan = 0) {
      const f = mtof(m), e = env(t, 0.025, 0.05, g, 0.8, Math.max(0.01, dur - 0.08), 0.06), lp = filt('lowpass', 900, 1.2);
      lp.frequency.setValueAtTime(700, t);
      lp.frequency.linearRampToValueAtTime(3600, t + 0.05);
      lp.frequency.exponentialRampToValueAtTime(1500, t + Math.max(0.1, dur));
      for (const det of [-7, 7]) osc('sawtooth', f, t, dur + 0.1, det).connect(lp);
      lp.connect(e);
      out(e, { pan, wet: 0.2 });
    },
    pizz(t, m, dur, g = 0.2, pan = 0) {
      const f = mtof(m), e = env(t, 0.002, 0.16, g), lp = filt('lowpass', 1800);
      osc('triangle', f, t, 0.25).connect(lp);
      osc('sine', f, t, 0.25).connect(lp);
      lp.connect(e);
      out(e, { pan, wet: 0.2 });
    },
    bass(t, m, dur, g = 0.32) {
      const f = mtof(m), e = env(t, 0.004, 0.03, g, 0.8, Math.max(0.01, dur - 0.05), 0.04), lp = filt('lowpass', 900, 3);
      lp.frequency.setValueAtTime(1500, t);
      lp.frequency.exponentialRampToValueAtTime(320, t + Math.max(0.08, dur));
      osc('sawtooth', f, t, dur + 0.1).connect(lp);
      lp.connect(e);
      const s = osc('sine', f, t, dur + 0.1), se = env(t, 0.004, 0.03, g * 0.9, 0.9, Math.max(0.01, dur - 0.05), 0.04);
      s.connect(se);
      out(e, { bus: B.bass, wet: 0 });
      out(se, { bus: B.bass, wet: 0 });
    },
    softBass(t, m, dur, g = 0.3) {
      const f = mtof(m), e = env(t, 0.006, Math.max(0.25, dur), g), lp = filt('lowpass', 500);
      osc('triangle', f, t, dur + 0.3).connect(lp).connect(e);
      osc('sine', f, t, dur + 0.3).connect(e);
      out(e, { bus: B.bass, wet: 0.03 });
    },
    // short chord stab (supersaw)
    stab(t, notes, dur = 0.16, g = 0.06) {
      const e = env(t, 0.003, 0.03, g, 0.7, dur, 0.08), lp = filt('lowpass', 5200, 1);
      lp.frequency.setValueAtTime(6000, t);
      lp.frequency.exponentialRampToValueAtTime(1600, t + dur + 0.1);
      for (const m of notes) for (const det of [-13, 12]) osc('sawtooth', mtof(m), t, dur + 0.2, det).connect(lp);
      lp.connect(e);
      out(e, { wet: 0.22 });
    },
    pad(t, notes, dur, g = 0.03) {
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + Math.min(0.8, dur * 0.3));
      e.gain.setValueAtTime(g, t + dur - 0.4);
      e.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
      const lp = filt('lowpass', 1300, 0.4);
      for (const m of notes) for (const det of [-7, 8]) osc('sawtooth', mtof(m), t, dur + 0.8, det).connect(lp);
      lp.connect(e);
      out(e, { wet: 0.35 });
    },
  };

  // ---- effects & foley ----
  const X = {
    riser(t0, t1, g = 0.2) {
      const dur = t1 - t0, n = noise(t0, dur), bp = filt('bandpass', 400, 1.6), e = ctx.createGain();
      bp.frequency.setValueAtTime(350, t0);
      bp.frequency.exponentialRampToValueAtTime(7000, t1);
      e.gain.setValueAtTime(0.0001, t0);
      e.gain.exponentialRampToValueAtTime(g, t1 - 0.01);
      e.gain.linearRampToValueAtTime(0.0001, t1);
      n.connect(bp).connect(e);
      out(e, { bus: B.fx, wet: 0.2 });
      const o = osc('sawtooth', 110, t0, dur), oe = ctx.createGain(), lp = filt('lowpass', 2400);
      o.frequency.exponentialRampToValueAtTime(880, t1);
      oe.gain.setValueAtTime(0.0001, t0);
      oe.gain.exponentialRampToValueAtTime(g * 0.4, t1 - 0.01);
      oe.gain.linearRampToValueAtTime(0.0001, t1);
      o.connect(lp).connect(oe);
      out(oe, { bus: B.fx, wet: 0.2 });
    },
    whoosh(t, dur = 0.3, g = 0.3, up = true, pan = 0) {
      const n = noise(t, dur), bp = filt('bandpass', up ? 500 : 5000, 1.1), e = ctx.createGain();
      bp.frequency.setValueAtTime(up ? 400 : 5000, t);
      bp.frequency.exponentialRampToValueAtTime(up ? 5200 : 350, t + dur);
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + dur * 0.65);
      e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(bp).connect(e);
      out(e, { bus: B.fx, wet: 0.15, pan });
    },
    rev(tEnd, dur = 0.8, g = 0.25) {
      const t = tEnd - dur, n = noise(t, dur, 1.2), e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(g, tEnd - 0.005);
      e.gain.linearRampToValueAtTime(0.0001, tEnd);
      n.connect(filt('highpass', 3500)).connect(e);
      out(e, { bus: B.fx, wet: 0.2 });
    },
    impact(t, g = 1) {
      D.sub(t, g);
      D.kick(t, g);
      D.crash(t, g);
      const n = noise(t, 0.4), e = env(t, 0.001, 0.35, 0.5 * g);
      n.connect(filt('lowpass', 900)).connect(e);
      out(e, { bus: B.fx, wet: 0.2 });
    },
    ting(t, g = 0.16) {
      I.bell(t, 100, 0.5, g, 0.2);
      I.bell(t + 0.045, 107, 0.4, g * 0.6, -0.2);
      I.bell(t + 0.09, 112, 0.5, g * 0.45, 0.3);
    },
    click(t, g = 0.3, pan = 0, f = 3200) {
      const n = noise(t, 0.02), e = env(t, 0.0005, 0.018, g);
      n.connect(filt('bandpass', f, 2.2)).connect(e);
      out(e, { bus: B.fx, wet: 0.06, pan });
      const o = osc('sine', f * 0.28, t, 0.03), oe = env(t, 0.0005, 0.02, g * 0.5);
      o.connect(oe);
      out(oe, { bus: B.fx, wet: 0.04, pan });
    },
    blip(t, m, g = 0.14, dur = 0.09, type = 'sine', pan = 0) {
      const e = env(t, 0.002, dur, g), o = osc(type, mtof(m), t, dur + 0.05);
      o.connect(e);
      out(e, { bus: B.fx, wet: 0.2, pan });
    },
    chirp(t, f0, f1, dur, g = 0.15, type = 'sine', pan = 0) {
      const o = osc(type, f0, t, dur), e = env(t, 0.004, dur, g);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      o.connect(e);
      out(e, { bus: B.fx, wet: 0.14, pan });
    },
    thud(t, g = 0.7, pan = 0) {
      const o = osc('sine', 95, t, 0.3), e = env(t, 0.002, 0.24, g);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      o.connect(e);
      out(e, { bus: B.fx, wet: 0.08, pan });
      const n = noise(t, 0.1), ne = env(t, 0.001, 0.08, g * 0.35);
      n.connect(filt('lowpass', 1200)).connect(ne);
      out(ne, { bus: B.fx, wet: 0.1, pan });
    },
    scratch(t, dur = 0.26, g = 0.1, pan = 0.2) {
      // a quill on paper: band-passed noise chopped by a fast wobble
      const n = noise(t, dur, 1.6), bp = filt('bandpass', 3600, 2.5), e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < 6; i++) { const tt = t + (i / 6) * dur; e.gain.linearRampToValueAtTime(g * (0.5 + R() * 0.5), tt + dur / 18); e.gain.linearRampToValueAtTime(g * 0.15, tt + dur / 6); }
      e.gain.linearRampToValueAtTime(0.0001, t + dur);
      n.connect(bp).connect(e);
      out(e, { bus: B.fx, wet: 0.05, pan });
    },
    paper(t, dur = 0.2, g = 0.14, pan = 0) {
      const n = noise(t, dur, 0.9), bp = filt('bandpass', 2200, 0.8), e = ctx.createGain();
      bp.frequency.setValueAtTime(1400, t);
      bp.frequency.linearRampToValueAtTime(4200, t + dur);
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + dur * 0.3);
      e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(bp).connect(e);
      out(e, { bus: B.fx, wet: 0.08, pan });
    },
    clank(t, g = 0.3) {
      for (const [f, d] of [[523, 0.3], [811, 0.22], [1307, 0.16], [2093, 0.1]]) { const e = env(t, 0.001, d, g * 0.4); osc('square', f, t, d + 0.05).connect(filt('bandpass', f, 6)).connect(e); out(e, { bus: B.fx, wet: 0.2 }); }
      X.thud(t, g);
    },
    roar(t, dur, g = 0.32) {
      // flamethrower: low noise bed with a rough flutter
      const n = noise(t, dur, 0.5), lp = filt('lowpass', 900, 0.6), e = ctx.createGain();
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(700, t + Math.min(0.5, dur));
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + 0.03);
      e.gain.setValueAtTime(g * 0.6, t + dur - 0.08);
      e.gain.linearRampToValueAtTime(0.0001, t + dur);
      const fl = osc('sawtooth', 23, t, dur), fg = ctx.createGain();
      fg.gain.value = g * 0.3;
      fl.connect(fg).connect(e.gain);
      n.connect(lp).connect(e);
      out(e, { bus: B.fx, wet: 0.1 });
      const h = noise(t, dur, 1.3), he = ctx.createGain();
      he.gain.setValueAtTime(0.0001, t);
      he.gain.linearRampToValueAtTime(g * 0.22, t + 0.03);
      he.gain.exponentialRampToValueAtTime(g * 0.07, t + dur);
      he.gain.linearRampToValueAtTime(0.0001, t + dur + 0.02);
      h.connect(filt('highpass', 2600)).connect(he);
      out(he, { bus: B.fx, wet: 0.1 });
    },
    raspberry(t, dur = 0.34, g = 0.2) {
      const o = osc('sawtooth', 150, t, dur), lp = filt('lowpass', 1100, 2), e = ctx.createGain();
      o.frequency.exponentialRampToValueAtTime(95, t + dur);
      e.gain.setValueAtTime(0.0001, t);
      e.gain.linearRampToValueAtTime(g, t + 0.02);
      e.gain.linearRampToValueAtTime(0.0001, t + dur);
      const tr = osc('square', 31, t, dur), tg = ctx.createGain();
      tg.gain.value = g * 0.8;
      tr.connect(tg).connect(e.gain);
      o.connect(lp).connect(e);
      out(e, { bus: B.fx, wet: 0.1, pan: 0.3 });
    },
    boing(t, m, g = 0.16) {
      const f = mtof(m), o = osc('sine', f, t, 0.4), e = env(t, 0.003, 0.36, g);
      const w = osc('sine', 11, t, 0.4), wg = ctx.createGain();
      wg.gain.setValueAtTime(f * 0.09, t);
      wg.gain.exponentialRampToValueAtTime(f * 0.005, t + 0.35);
      w.connect(wg).connect(o.frequency);
      o.connect(e);
      out(e, { bus: B.fx, wet: 0.15 });
    },
    zap(t, g = 0.4) {
      const n = noise(t, 0.5, 1.5), e = env(t, 0.001, 0.45, g);
      n.connect(filt('highpass', 1200)).connect(e);
      out(e, { bus: B.fx, wet: 0.3 });
      X.chirp(t, 3200, 90, 0.4, g * 0.5, 'sawtooth');
      D.sub(t, 0.9, 1.1);
    },
    splat(t, g = 0.3, pan = 0) {
      const n = noise(t, 0.2, 0.6), lp = filt('lowpass', 1800, 2), e = env(t, 0.002, 0.16, g);
      lp.frequency.setValueAtTime(2600, t);
      lp.frequency.exponentialRampToValueAtTime(300, t + 0.15);
      n.connect(lp).connect(e);
      out(e, { bus: B.fx, wet: 0.12, pan });
      X.chirp(t, 420, 110, 0.12, g * 0.5, 'sine', pan);
    },
  };

  // ---- harmony ----
  const T = (b) => b * SPB;
  // chords of the loop in a minor key rooted at `a` (A = 57): i, VI, III, VII
  const CH = (a) => ({ i: [a, a + 3, a + 7], VI: [a - 4, a, a + 3], III: [a + 3, a + 7, a + 10], VII: [a - 2, a + 2, a + 5] });
  // the theme, calm: [beat, semitones above the tonic, length in beats]
  const CALM = [[0, 0, 0.5], [0.5, 3, 0.5], [1, 7, 1], [2, 5, 0.5], [2.5, 3, 0.5], [3, 0, 1], [4, 0, 0.5], [4.5, 3, 0.5], [5, 8, 0.9]];
  // the theme, wild: eighth notes over i · VI · III, then the stop-time hit on VII
  const WILD = [[8, 12], [8.5, 15], [9, 19], [9.5, 19], [10, 17], [10.5, 15], [11, 12], [11.5, 15], [12, 10], [12.5, 15], [13, 19], [13.5, 22]];
  const CALM_VOICE = ['chip', 'harpsi', 'bell', 'clar', 'marimba', 'accord'];
  const WILD_VOICE = ['saw', 'harpsi', 'bell', 'power', 'saw', 'brass'];
  const CALM_GAIN = [0.14, 0.2, 0.17, 0.18, 0.27, 0.13];

  // ---- intro: six glyphs, six hits climbing the scale; then the title in two hits ----
  {
    const steps = [45, 48, 50, 52, 55, 57];
    for (let b = 0; b < 6; b++) {
      const t = T(b);
      D.kick(t, 0.9);
      D.tom(t, 90 + b * 14, 0.6, b % 2 ? 0.3 : -0.3);
      I.power(t, steps[b], 0.22, 0.085 + b * 0.008);
      I[CALM_VOICE[b]](t, steps[b] + 24, 0.3, 0.12);
      X.click(t, 0.25, 0, 2400 + b * 300);
      D.hat(t + SPB / 2, 0.5 + b * 0.08);
      if (b >= 3) D.hat(t + SPB * 0.75, 0.4);
      if (b >= 4) D.snare(t + SPB / 2, 0.25 + (b - 4) * 0.15);
    }
    D.snare(T(5.5), 0.5);
    D.snare(T(5.75), 0.65);
    X.rev(T(6), 0.7, 0.22);
    X.impact(T(6), 1);
    I.stab(T(6), [57, 60, 64, 69], 0.5, 0.075);
    I.bass(T(6), 33, 0.8, 0.34);
    X.whoosh(T(5.62), 0.38 * SPB * 2.5, 0.2, false);
    X.impact(T(7), 0.9);
    I.stab(T(7), [56, 59, 64, 68], 0.42, 0.075);
    I.bass(T(7), 28, 0.7, 0.34);
    X.ting(T(7.05), 0.1);
    X.whoosh(T(7.6), 0.4 * SPB, 0.3, true);
  }

  // ---- the six cards ----
  CARDS.forEach((name, ci) => {
    const b0 = cardStart(ci), a = 57 + TR[ci], C = CH(a), Q = CUES[name], t = (lb) => T(b0 + lb);
    const cv = I[CALM_VOICE[ci]], wv = I[WILD_VOICE[ci]];
    // calm: theme, brushes
    for (const [b, s, len] of CALM) cv(t(b), a + 12 + s, len * SPB * 0.92, CALM_GAIN[ci], 0.1);
    I.softBass(t(0), a - 24, SPB * 1.6, 0.38);
    I.softBass(t(2), a - 24 + 7, SPB * 1.2, 0.3);
    I.softBass(t(4), a - 24 - 4, SPB * 1.8, 0.38);
    I.pad(t(0), [C.i[0], C.i[1] + 12, C.i[2]], SPB * 3.6, 0.018);
    I.pad(t(4), [C.VI[0], C.VI[1], C.VI[2] + 12], SPB * 1.7, 0.018);
    for (let b = 0; b < 6; b++) {
      if (b % 2 === 0) D.kick(t(b), 0.5);
      else D.rim(t(b), 1.3);
      D.shaker(t(b + 0.5), 1.3);
      if (b % 2) D.shaker(t(b), 0.8);
    }
    // stop: a held breath, then the wind-up
    X.riser(t(L.stop + 0.6), t(L.flip), 0.2);
    X.ting(t(L.glint), 0.13);
    X.rev(t(L.flip), 0.55, 0.24);
    D.tom(t(7.5), 150, 0.5, -0.3);
    D.tom(t(7.75), 120, 0.65, 0.3);
    // the flip
    X.impact(t(L.flip), 1.1);
    for (let b = 8; b < 14; b++) {
      const build = b >= 12;
      D.kick(t(b), b % 2 === 0 ? 1 : 0.55);
      if (b % 2 === 1) D.snare(t(b), 0.95);
      if (b % 2 === 0 && b > 8) D.kick(t(b + 0.5), 0.7);
      for (const off of [0, 0.25, 0.5, 0.75]) D.hat(t(b + off), off === 0.5 ? 0.95 : off === 0 ? 0.7 : 0.4, off === 0.5 && b >= 10);
      if (build) {
        // snare build into the pose: eighths, then sixteenths
        const div = b === 12 ? [0.5] : [0.25, 0.5, 0.75];
        for (const off of div) D.snare(t(b + off), 0.35 + (b - 12) * 0.2 + off * 0.2);
        if (b === 13) D.snare(t(b), 0.7);
      }
    }
    D.crash(t(10), 0.8);
    D.crash(t(12), 0.9);
    D.clap(t(9), 0.6);
    D.clap(t(11), 0.7);
    // bass: pumping eighths on the chord roots
    const roots = [[8, a - 24], [10, a - 28], [12, a - 21]];
    for (const [rb, r] of roots) for (let k = 0; k < 4; k++) I.bass(t(rb + k * 0.5), r + (k % 2 ? 12 : 0), SPB * 0.42, 0.3);
    // off-beat stabs
    const chords = [[8, C.i], [10, C.VI], [12, C.III]];
    for (const [cb, ch] of chords) for (const off of [0.5, 1.5]) I.stab(t(cb + off), ch.map((n) => n + 12), 0.1, 0.05);
    // the theme, double-time, with the octave joining on the last bar
    for (const [b, s] of WILD) {
      wv(t(b), a + 12 + s, SPB * 0.42, undefined, -0.12);
      if (b >= 12) I.chip(t(b), a + 24 + s, SPB * 0.3, 0.05, 0.25);
      if (b >= 10) I.saw(t(b + 0.25), a + s, SPB * 0.2, 0.04, 0.3);
    }
    // the pose: stop-time hit on VII, a second jab, then the fill
    X.impact(t(L.pose), 1);
    I.stab(t(L.pose), [...C.VII, C.VII[0] + 12].map((n) => n + 12), 0.28, 0.085);
    I.bass(t(L.pose), a - 26, SPB * 0.8, 0.36);
    wv(t(L.pose), a + 12 + 14, SPB * 0.8, undefined, -0.1);
    D.kick(t(15), 0.8);
    D.snare(t(15), 0.8);
    I.stab(t(15), C.VII.map((n) => n + 12), 0.12, 0.06);
    for (const [off, g] of [[0.25, 0.4], [0.5, 0.55], [0.625, 0.6], [0.75, 0.7], [0.875, 0.85]]) D.snare(t(15 + off), g);
    D.tom(t(15.5), 140, 0.6, -0.3);
    D.tom(t(15.75), 105, 0.7, 0.3);
    X.whoosh(t(L.out), 0.5 * SPB, 0.36, true);

    // ---- foley, on the cues the animation uses ----
    if (name === 'code') {
      Q.keys.forEach((k, i) => X.click(t(k), i % 2 ? 0.26 : 0.34, i % 2 ? 0.25 : -0.25, i % 2 ? 3400 : 2700));
      X.click(t(Q.enter), 0.5, 0.2, 1900);
      X.thud(t(Q.enter), 0.25, 0.2);
      X.blip(t(Q.ding), 88, 0.15, 0.25);
      X.blip(t(Q.ding + 0.25), 93, 0.15, 0.35);
      for (const dt of [0, 0.25]) { X.blip(t(Q.alert + dt), 77, 0.22, 0.12, 'square', 0.3); X.blip(t(Q.alert + dt), 71, 0.16, 0.12, 'square', 0.3); }
      X.whoosh(t(Q.hood), 0.2, 0.25, false, 0);
      X.click(t(L.flip), 0.6, 0, 1500);
      // typing storm: sixteenths across the wild half
      for (let b = 8; b < 14; b += 0.25) X.click(t(b), 0.12 + R() * 0.1, R() * 1.2 - 0.6, 2400 + R() * 1800);
      Q.pops.forEach((p, w) => { for (let k = 0; k < 4; k++) X.blip(t(p + k * 0.09), 76 + TR[ci] + w * 4 + [0, 4, 7, 12][k], 0.13, 0.1, 'square', k * 0.4 - 0.6); });
      for (let k = 0; k < 12; k++) X.blip(t(Q.pass + (k % 6) * 0.06 + Math.floor(k / 6) * 0.1), 81 + [0, 4, 7, 12, 16, 19][k % 6], 0.09, 0.3, 'sine', (k % 6) * 0.3 - 0.75);
    }
    if (name === 'write') {
      Q.scratch.forEach((s) => { X.scratch(t(s), 0.27, 0.11, 0.2); X.scratch(t(s + 0.5), 0.14, 0.07, 0.25); });
      X.blip(t(Q.dip), 96, 0.1, 0.06, 'sine', 0.45);
      X.blip(t(Q.dip + 0.08), 91, 0.08, 0.08, 'sine', 0.45);
      X.chirp(t(Q.sip), 500, 900, 0.22, 0.06, 'triangle', -0.3);
      X.blip(t(Q.clink), 103, 0.16, 0.18, 'sine', -0.4);
      X.blip(t(Q.clink), 110, 0.08, 0.14, 'sine', -0.4);
      X.whoosh(t(Q.tie - 0.1), 0.1, 0.22, true);
      X.click(t(Q.tie), 0.5, 0, 1300);
      for (let b = 8; b < 14; b += 0.25) X.scratch(t(b), 0.07, 0.05 + R() * 0.05, R() * 1.4 - 0.7);
      for (let b = 8; b < 15; b += 0.5) X.paper(t(b + R() * 0.2), 0.16, 0.08, R() * 1.6 - 0.8);
      Q.stacks.forEach((s, i) => { X.thud(t(s), 0.95, i ? 0.4 : -0.4); D.sub(t(s), 0.5, 0.5); X.paper(t(s), 0.3, 0.16, i ? 0.4 : -0.4); });
      X.clank(t(Q.stamp), 0.18);
      X.blip(t(Q.stamp + 0.5), 96 + TR[ci], 0.14, 0.4);
    }
    if (name === 'research') {
      Q.turns.forEach((s) => X.paper(t(s - 0.15), 0.26, 0.2, 0.1));
      X.blip(t(Q.hmm), 69 + TR[ci], 0.1, 0.16, 'triangle');
      X.blip(t(Q.hmm + 0.25), 72 + TR[ci], 0.1, 0.2, 'triangle');
      X.click(t(Q.push), 0.3, 0, 1500);
      Q.tabs.forEach((s, i) => {
        for (let k = 0; k < 3; k++) X.chirp(t(s + k * 0.07), 500 + i * 45 + k * 80, 950 + i * 60 + k * 120, 0.05, 0.13, 'sine', ((i * 37) % 100) / 60 - 0.8);
        X.click(t(s), 0.18, 0, 3000);
      });
      Q.towers.forEach((s, w) => { for (let k = 0; k < 10; k++) X.thud(t(s + k * 0.085), 0.4 + k * 0.035, w ? 0.5 : -0.5); D.sub(t(s), 0.45, 0.4); });
      X.whoosh(t(Q.sheet), 0.5, 0.25, false);
      for (let k = 0; k < 10; k++) X.paper(t(Q.sheet + k * 0.14), 0.1, 0.1, k * 0.1 - 0.4);
      X.ting(t(Q.sheet + 0.05), 0.1);
    }
    if (name === 'debug') {
      Q.steps.forEach((s, i) => { I.pizz(t(s), a - 12 + [0, 3, 5][i], 0.2, 0.22); X.click(t(s + 0.3), 0.2, -0.2, 900); X.blip(t(s + 0.5), 96 + i * 2, 0.07, 0.05, 'sine', 0.4); });
      X.chirp(t(Q.peer - 0.12), 220, 880, 0.2, 0.14, 'sine');
      X.blip(t(Q.peer), 84 + TR[ci], 0.1, 0.3);
      X.raspberry(t(Q.raspberry), 0.36, 0.2);
      for (let k = 0; k < 3; k++) X.blip(t(Q.twitch + k * 0.17), 100, 0.05, 0.04, 'square');
      X.clank(t(Q.mask + 0.25), 0.34);
      Q.roar.forEach((r, i) => X.roar(t(r), SPB * 2 - 0.02, 0.26 + i * 0.05));
      X.whoosh(t(L.flip), 0.3, 0.4, false);
      for (let k = 0; k < 14; k++) X.chirp(t(Q.scatter + k * 0.13 + R() * 0.05), 2600 + R() * 1500, 3600 + R() * 1200, 0.04, 0.05, 'sine', R() * 1.6 - 0.8);
      X.chirp(t(Q.poof), 900, 200, 0.25, 0.1, 'triangle');
      X.whoosh(t(Q.poof), 0.35, 0.2, false);
      X.blip(t(Q.poof + 0.3), 91 + TR[ci], 0.12, 0.3);
      X.whoosh(t(Q.blow), 0.22, 0.12, true, 0.2);
    }
    if (name === 'analyze') {
      Q.taps.forEach((s, i) => { I.marimba(t(s), a + 12 + [0, 3, 7, 12][i], 0.3, 0.26, 0.3); X.click(t(s), 0.28, 0.3, 2100); });
      X.blip(t(Q.nod), 84 + TR[ci], 0.1, 0.2);
      X.blip(t(Q.nod + 0.25), 88 + TR[ci], 0.1, 0.3);
      for (const dt of [0, 0.25]) X.blip(t(L.stop + dt), 78, 0.2, 0.1, 'square', 0.3);
      X.chirp(t(Q.snap - 0.08), 300, 1600, 0.07, 0.2, 'triangle');
      X.click(t(Q.snap), 0.6, 0, 1100);
      Q.erupt.forEach((s, w) => { for (let k = 0; k < 8; k++) X.blip(t(s + k * 0.06), 60 + TR[ci] + k * 3 + w * 5, 0.09, 0.09, 'sawtooth', k * 0.2 - 0.7); });
      X.chirp(t(Q.rise), 110, 1100, SPB * 0.9, 0.16, 'sawtooth');
      X.thud(t(Q.rise), 0.6);
      X.zap(t(Q.zap), 0.4);
      X.zap(t(Q.zap + 0.5), 0.2);
    }
    if (name === 'design') {
      Q.dabs.forEach((s, i) => { X.chirp(t(s), 620 + i * 90, 320, 0.07, 0.16, 'sine', -0.3); X.blip(t(s + 0.5), 88 + i * 2 + TR[ci], 0.06, 0.08, 'sine', -0.3); });
      X.chirp(t(Q.squint), 500, 700, 0.14, 0.08, 'triangle');
      X.whoosh(t(Q.toss - 0.1), 0.25, 0.22, true, 0.4);
      X.click(t(Q.toss + 0.9), 0.14, 0.6, 1400);
      X.thud(t(Q.heft), 0.5, 0.2);
      X.clank(t(Q.heft), 0.12);
      Q.strokes.forEach((s, i) => { X.whoosh(t(s), 0.3, 0.42, i % 2 === 0, i % 2 ? -0.5 : 0.5); X.splat(t(s + 0.5), 0.22, i % 2 ? 0.5 : -0.5); });
      for (let k = 0; k < 5; k++) X.splat(t(Q.splat + k * 0.12), 0.32, k * 0.4 - 0.8);
      for (let k = 0; k < 5; k++) I.bell(t(Q.bow + 0.5 + k * 0.1), a + 24 + [0, 4, 7, 12, 16][k], 0.3, 0.08, k * 0.3 - 0.6);
    }
  });

  // ---- finale ----
  {
    const t = (lb) => T(FIN0 + lb), e = 64; // E major: the relative major of the last key
    // roll call: one full-band hit per card, the scale climbing
    const call = [0, 2, 4, 7, 9, 12];
    for (let b = 0; b < 6; b++) {
      D.kick(t(b), 1);
      D.snare(t(b), 0.8);
      D.crash(t(b), 0.45);
      for (const off of [0.25, 0.5, 0.75]) D.hat(t(b + off), 0.5, off === 0.5);
      I.bass(t(b), e - 36 + (b % 2 ? 7 : 0), SPB * 0.5, 0.32);
      I.bass(t(b + 0.5), e - 24 + (b % 2 ? 7 : 0), SPB * 0.4, 0.26);
      I.stab(t(b), [e - 12 + call[b], e - 8 + call[b], e - 5 + call[b]], 0.14, 0.07);
      I[WILD_VOICE[b]](t(b), e + 12 + call[b], SPB * 0.8, undefined, b % 2 ? 0.3 : -0.3);
      X.whoosh(t(b + 0.62), 0.38 * SPB, 0.16, true);
    }
    // the crash zoom: roll and riser into the downbeat
    for (let k = 0; k < 16; k++) D.snare(t(F.slam + k * 0.125), 0.2 + k * 0.045);
    X.riser(t(F.slam), t(F.card), 0.3);
    X.whoosh(t(F.slam), 0.3, 0.4, false);
    X.impact(t(F.card), 1.2);
    I.stab(t(F.card), [e - 12, e - 8, e - 5, e], 0.5, 0.08);
    I.bass(t(F.card), e - 36, SPB * 1.6, 0.36);
    I.pad(t(F.card), [e - 12, e - 5, e + 4], SPB * 10, 0.02);
    // "hm?" — a look left, a look right
    I.pizz(t(8.5), e - 5, 0.2, 0.22, -0.4);
    I.pizz(t(9.5), e - 1, 0.2, 0.22, 0.4);
    D.rim(t(9), 0.8);
    // six hats, six steps up the scale
    const steps = [0, 2, 4, 5, 7, 12];
    for (let i = 0; i < 6; i++) {
      const b = F.hat0 + i;
      X.whoosh(t(b - 0.4), 0.38 * SPB, 0.14, false);
      X.thud(t(b), 0.6 + i * 0.05);
      X.boing(t(b), e - 12 + steps[i], 0.15);
      I.bell(t(b), e + 12 + steps[i], 0.4, 0.16, i * 0.2 - 0.5);
      I.marimba(t(b), e + steps[i], 0.3, 0.2);
      I.softBass(t(b), e - 24 + (i % 2 ? 7 : 0), SPB * 0.8, 0.26);
      D.rim(t(b + 0.5), 0.7);
      D.shaker(t(b + 0.25), 0.8);
      D.shaker(t(b + 0.75), 0.8);
    }
    // the wobble: a shaky slide and a soft roll
    {
      const t0 = t(F.wobble), t1 = t(F.wink), o = osc('sine', mtof(e + 7), t0, t1 - t0), g = ctx.createGain();
      const w = osc('sine', 1.5 / SPB / 2, t0, t1 - t0), wg = ctx.createGain();
      wg.gain.setValueAtTime(mtof(e + 7) * 0.12, t0);
      wg.gain.linearRampToValueAtTime(mtof(e + 7) * 0.01, t1);
      w.connect(wg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.1, t0 + 0.2);
      g.gain.linearRampToValueAtTime(0.0001, t1);
      o.connect(g);
      out(g, { bus: B.fx, wet: 0.25 });
      for (let k = 0; k < 16; k++) D.snare(t(F.wobble + k * 0.125), 0.1 + k * 0.02);
      X.rev(t1, 0.6, 0.2);
    }
    // the wink, then the title in two hits, then a tag on bells
    const big = (b, notes, bassNote, g = 1) => {
      X.impact(t(b), g);
      D.snare(t(b), 0.8 * g);
      I.stab(t(b), notes, 0.5, 0.085 * g);
      I.brass(t(b), notes[notes.length - 1] + 12, SPB * 1.4, 0.09 * g);
      I.bass(t(b), bassNote, SPB * 0.9, 0.36);
    };
    X.ting(t(F.wink), 0.16);
    big(F.wink, [e - 12, e - 8, e - 5, e], e - 36, 0.9);
    big(F.title, [e - 7, e - 3, e, e + 5], e - 31, 1);
    big(F.title + 1, [e - 12, e - 8, e - 5, e, e + 4], e - 36, 1.1);
    I.pad(t(F.title + 1), [e - 12, e - 5, e + 4, e + 11], SPB * 3.4, 0.03);
    [0, 4, 7, 12, 16, 19, 24].forEach((s, k) => I.bell(t(F.title + 2 + k * 0.25), e + 12 + s, 0.6, 0.11, k * 0.2 - 0.6));
    D.kick(t(F.title + 2), 0.6);
    I.softBass(t(F.title + 2), e - 24, SPB * 2.4, 0.3);
  }

  const buf = await ctx.startRendering();
  // a short fade so the tail ends clean
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c), n = Math.floor(SR * 0.9);
    for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n;
  }
  return buf;
}

export function encodeWav(buffer) {
  const ch = buffer.numberOfChannels, n = buffer.length, sr = buffer.sampleRate;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const W = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  W(0, 'RIFF');
  out.setUint32(4, 36 + n * ch * 2, true);
  W(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, sr, true);
  out.setUint32(28, sr * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  W(36, 'data');
  out.setUint32(40, n * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, c) => buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    const v = Math.max(-1, Math.min(1, chans[c][i]));
    out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    o += 2;
  }
  return out.buffer;
}
