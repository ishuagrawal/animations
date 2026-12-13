// The soundtrack: an original score and Foley, synthesized offline from the cue sheet, so it is sample-accurate
// to the picture. Cues live in story time; T() maps them to screen time (the film's pacing warp), and every
// sound is scheduled through it. Moods: desk (music box) → town (bouncy D major) → the stain (clappers and a
// drone) → chase (fast D minor, taiko, plucked riff, stop-time on each paper mechanism) → battle (taiko, riff
// and flute on D E♭ G A B♭; clappers before each reveal) → the seal (one drum, one bell) → after (the motif).
import { makeEngine, mtof } from './engine.js';
import { S, C, unwarp as T, OUT_DURATION } from '../timeline.js';

export const SR = 48000;
const sh = (n, o = 0) => T(S[n] + o), cu = (n, o = 0) => T(C[n] + o);     // a shot start / a cue, plus story seconds

export async function renderSoundtrack(duration = OUT_DURATION) {
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * SR), SR);
  const A = makeEngine(ctx), K = kit(A);
  music(A, K); foley(A, K);
  const g = A.buses.master.gain, fo = cu('fadeOut');
  g.setValueAtTime(0.0001, 0); g.linearRampToValueAtTime(1.32, 0.6); g.setValueAtTime(1.32, fo); g.linearRampToValueAtTime(0.0001, Math.min(duration - 0.03, fo + 1.05));
  return ctx.startRendering();
}

// ------------------------------------------------------------- extra instruments and Foley
function kit(A) {
  const { tone, hiss, inst: I, drums: D, fx, R } = A, M = A.buses.music;
  const K = {
    // plucked string with a bright attack (koto / shamisen colour)
    koto(t, m, v = 1, pan = 0, long = 1) { const f = mtof(m); tone(t, { type: 'triangle', f0: f, dur: 0.9 * long, g: 0.15 * v, a: 0.002, dest: M, pan, rev: 0.25 }); tone(t, { type: 'sawtooth', f0: f * 2.003, dur: 0.22 * long, g: 0.05 * v, a: 0.001, dest: M, pan, filter: ['lowpass', 5200] }); hiss(t, { dur: 0.018, g: 0.09 * v, f0: 3800, q: 1.2, dest: M, pan }); },
    shami(t, m, v = 1, pan = 0) { const f = mtof(m); tone(t, { type: 'sawtooth', f0: f * 1.012, f1: f, dur: 0.2, g: 0.13 * v, a: 0.001, dest: M, pan, filter: ['bandpass', 1500, 1.3] }); tone(t, { type: 'square', f0: f, dur: 0.1, g: 0.035 * v, a: 0.001, dest: M, pan, filter: ['lowpass', 3000] }); hiss(t, { dur: 0.03, g: 0.14 * v, f0: 2300, q: 2.4, dest: M, pan }); },
    // breathy bamboo flute: scoop into the note, vibrato, air
    flute(t, m, dur, v = 1, pan = 0.15) { const f = mtof(m); tone(t, { f0: f * 0.94, f1: f, curve: 'lin', dur: 0.07, g: 0.05 * v, a: 0.02, dest: M, pan }); tone(t + 0.05, { f0: f, dur, g: 0.085 * v, a: 0.05, dest: M, pan, rev: 0.35, vib: f * 0.012, vibRate: 5.6 }); tone(t + 0.05, { f0: f * 2, dur: dur * 0.7, g: 0.016 * v, a: 0.06, dest: M, pan, rev: 0.3 }); hiss(t, { dur: dur + 0.05, g: 0.02 * v, f0: f * 2.1, q: 2.5, a: 0.03, dest: M, pan }); },
    taiko(t, v = 1, hi = false) { D.tom(t, hi ? 112 : 66, v, hi ? 0.2 : -0.1); tone(t, { f0: hi ? 130 : 80, f1: 38, dur: 0.34, g: 0.5 * v, dest: M }); hiss(t, { dur: 0.05, g: 0.2 * v, type: 'lowpass', f0: hi ? 1400 : 800, q: 0.7, dest: M }); },
    shime(t, v = 1, pan = 0.2) { tone(t, { f0: 420, f1: 300, dur: 0.07, g: 0.13 * v, a: 0.001, dest: M, pan }); hiss(t, { dur: 0.04, g: 0.16 * v, f0: 2600, q: 1.5, dest: M, pan }); },
    // wooden clappers
    clack(t, v = 1, pan = 0) { [1180, 1730, 2650].forEach((f, i) => tone(t, { type: 'triangle', f0: f, dur: 0.05, g: 0.16 * v / (i + 1), a: 0.0005, pan, rev: 0.3 })); hiss(t, { dur: 0.012, g: 0.2 * v, f0: 4200, q: 1.5, pan, rev: 0.3 }); },
    // clappers that start slow and tumble into a roll, ending on `t1`
    clackRun(t0, t1, v = 1) { const n = 13; for (let i = 0; i < n; i++) { const u = i / (n - 1); K.clack(t0 + (t1 - t0) * (1 - Math.pow(1 - u, 2.2)), v * (0.5 + 0.5 * u), i % 2 ? 0.3 : -0.3); } },
    gong(t, v = 1) { [1, 1.48, 2.02, 2.74, 3.76, 5.1].forEach((r, i) => tone(t, { f0: 98 * r, dur: 4.2 / (1 + i * 0.5), g: 0.12 * v / (1 + i * 0.6), a: 0.004, rev: 0.6, dest: M, vib: i ? 0.6 : 0, vibRate: 3 + i })); hiss(t, { dur: 0.5, g: 0.1 * v, f0: 2200, q: 0.5, rev: 0.5, dest: M }); },
    // paper
    flap(t, v = 1, pan = 0) { hiss(t, { dur: 0.085, g: 0.3 * v, type: 'bandpass', f0: 1500, f1: 520, q: 0.7, pan }); tone(t, { f0: 200, f1: 110, dur: 0.07, g: 0.13 * v, pan }); },
    thwip(t, v = 1, pan = 0) { hiss(t, { dur: 0.09, g: 0.26 * v, type: 'bandpass', f0: 900, f1: 5200, q: 1.1, a: 0.03, pan }); },
    flutter(t, dur, v = 1, pan = 0) { const n = Math.max(3, Math.round(dur * 17)); for (let i = 0; i < n; i++) hiss(t + (i / n) * dur + R() * 0.02, { dur: 0.04, g: (0.07 + R() * 0.1) * v, f0: 1800 + R() * 3200, q: 1.1, pan: pan + (R() - 0.5) * 0.8 }); },
    tear(t, dur = 0.5, v = 1, pan = 0) { hiss(t, { dur, g: 0.28 * v, type: 'highpass', f0: 1500, f1: 4200, q: 0.6, a: 0.02, pan }); fx.crackle(t, dur, 90, 0.7 * v, 5200, pan); },
    thud(t, v = 1, pan = 0) { fx.thud(t, v, pan); K.flap(t + 0.01, 0.7 * v, pan); },
    // ink
    splat(t, v = 1, pan = 0) { hiss(t, { dur: 0.24, g: 0.4 * v, type: 'lowpass', f0: 2800, f1: 280, q: 0.6, pan }); tone(t, { f0: 180, f1: 58, dur: 0.17, g: 0.3 * v, pan }); for (let i = 0; i < 3; i++) tone(t + 0.04 + R() * 0.12, { f0: 500 + R() * 600, f1: 1300 + R() * 900, dur: 0.05, g: 0.05 * v, pan: pan + (R() - 0.5) * 0.7 }); },
    glug(t, dur, v = 1, pan = 0) { hiss(t, { dur, g: 0.2 * v, type: 'lowpass', f0: 420, f1: 820, q: 1.6, a: dur * 0.25, sustain: 0.9, rel: 0.35, pan, brown: true }); const n = Math.round(dur * 9); for (let i = 0; i < n; i++) { const tt = t + R() * dur, f = 220 + R() * 420; tone(tt, { f0: f, f1: f * (1.6 + R()), dur: 0.07, g: 0.045 * v, pan: pan + (R() - 0.5) * 0.7 }); } },
    stroke(t, dur = 0.3, v = 1, pan = 0) { hiss(t, { dur, g: 0.3 * v, type: 'bandpass', f0: 700, f1: 3600, q: 0.55, a: dur * 0.25, pan }); fx.crackle(t + dur * 0.4, dur * 0.6, 70, 0.35 * v, 6500, pan); tone(t, { f0: 150, f1: 420, dur: dur * 0.8, g: 0.05 * v, a: dur * 0.3, pan }); },
    puff(t, v = 1, pan = 0) { hiss(t, { dur: 0.18, g: 0.17 * v, type: 'lowpass', f0: 1300, f1: 420, q: 0.5, pan }); },
    sparkle(t, v = 1, pan = 0) { [0, 0.045, 0.09, 0.14].forEach((d, i) => tone(t + d, { f0: 2400 + i * 640, dur: 0.3, g: 0.045 * v, a: 0.001, rev: 0.5, pan })); },
  };
  void I;
  return K;
}

// ------------------------------------------------------------- music
function music(A, K) {
  const { drums: D, inst: I, fx, tone } = A, M = A.buses.music;
  // ---- the storybook motif (music box) ----
  const motif = [[0, 74], [1, 78], [2, 81], [3, 86], [4.5, 83], [5.5, 81], [7, 78], [8, 79], [9, 83], [10, 86], [11, 88], [12.5, 86]];
  const story = (t0, beat, v = 1, last = 99, voice = 'box') => motif.forEach(([b, m]) => { if (b <= last) { voice === 'koto' ? K.koto(t0 + b * beat, m, v, 0.1) : I.musicbox(t0 + b * beat, m, v); } });
  // desk: five notes of the motif over a warm chord; one held high note at the nib
  story(sh('deskA') + 0.7, 0.36, 0.85, 4.5); I.pad(sh('deskA') + 0.3, [50, 57, 62, 66], sh('deskNib') - sh('deskA'), 0.5, 900);
  [86, 81, 78, 74].forEach((m, i) => I.musicbox(cu('open0') + 0.5 + i * 0.3, m, 0.6));
  I.pad(sh('deskNib'), [57, 64, 69], cu('release') - sh('deskNib'), 0.4, 800); tone(cu('swell0'), { f0: mtof(93), dur: cu('release') - cu('swell0'), g: 0.013, a: 0.7, rev: 0.6, dest: M });
  // the dive: a harp of paper — upward run, then a bloom of light as the town stands up
  { const t0 = sh('fibres'), t1 = sh('descent'), run = [50, 57, 62, 66, 69, 74, 78, 81, 86, 90, 93]; run.forEach((m, i) => K.koto(t0 + (i / run.length) * (t1 - t0), m, 0.5 + i * 0.03, -0.5 + i * 0.1)); }
  I.pad(sh('descent'), [50, 57, 62, 66, 69], sh('townWide') - sh('descent') + 0.5, 1.0, 2600);
  { const t0 = cu('popWave0'), t1 = cu('popWave1'), notes = [62, 66, 69, 74, 78, 81, 86, 90, 86, 81, 78, 81, 86, 90, 93, 98]; notes.forEach((m, i) => I.bell(t0 + (i / notes.length) * (t1 - t0), m, 1.0, 0.5, (i % 2 ? 0.5 : -0.5))); }

  // ---- town theme: D major, 138 BPM ----
  const tb = 60 / 138, tStart = sh('townWide'), tEnd = cu('drip') - 0.12;
  const chords = [[50, [62, 66, 69]], [55, [62, 67, 71]], [57, [61, 64, 69]], [50, [62, 66, 69]], [47, [62, 66, 71]], [55, [62, 67, 71]], [57, [61, 64, 69]], [50, [62, 66, 69]]];
  const tune = [[78, 81, 86, 81], [83, 86, 79, 83], [81, 85, 88, 85], [86, 0, 81, 78], [78, 83, 86, 83], [79, 83, 88, 86], [85, 88, 81, 85], [86, 0, 0, 0]];
  for (let i = 0; tStart + i * tb < tEnd; i++) {
    const t = tStart + i * tb, bar = Math.floor(i / 4) % 8, b = i % 4, [root, ch] = chords[bar];
    I.bass(t, b % 2 ? root + 7 : root, tb * 0.7, 0.8); if (b % 2 === 0) D.kick(t, 0.5); else K.shime(t, 0.6); D.hat(t, 0.3); D.hat(t + tb / 2, 0.2);
    ch.forEach((m, k) => K.koto(t + tb / 2 + k * 0.012, m, 0.32, k % 2 ? 0.35 : -0.35, 0.5));
    const m = tune[bar][b]; if (m) { K.flute(t, m, tb * 0.8, 0.9); I.musicbox(t, m - 12, 0.4); }
    if (b === 3 && bar % 2) { K.shime(t + tb * 0.5, 0.5); K.shime(t + tb * 0.75, 0.6); }
  }
  // the drip: the tune trips on a wrong note; then a drone, a pulse, and clappers gathering speed
  K.koto(cu('drip') - 0.1, 61, 0.7); K.koto(cu('drip') + 0.05, 56, 0.6, 0.2); I.pad(cu('drip'), [49, 56, 61], sh('skyStain') - cu('drip') + 0.3, 0.4, 600);
  I.pad(sh('skyStain'), [38, 39, 45, 51], cu('letGo') - sh('skyStain') + 0.8, 1.1, 900);
  for (let t = sh('skyStain') + 0.2; t < cu('letGo'); t += 0.5) fx.sub(t, 0.42, 58, 0.4);
  K.clackRun(cu('gather') - 0.2, cu('letGo'), 0.9); fx.riser(cu('gather'), cu('letGo') - cu('gather') + 0.3, 0.8);

  // ---- chase: D minor, 168 BPM, taiko + plucked riff ----
  const cb = 60 / 168;
  const cChords = [[38, [62, 65, 69]], [38, [62, 65, 69]], [34, [58, 62, 65]], [36, [60, 64, 67]], [38, [62, 65, 69]], [38, [62, 65, 69]], [43, [58, 62, 67]], [45, [61, 64, 69]]];
  const lead = [74, 77, 81, 79, 77, 76, 74, 69, 70, 74, 77, 74, 72, 76, 79, 76, 74, 77, 81, 84, 82, 81, 79, 77, 79, 82, 86, 82, 81, 85, 88, 85];
  const chase = (t0, t1, { v = 1, lift = 0 } = {}) => {
    const n = Math.floor((t1 - t0) / (cb / 2));
    for (let i = 0; i < n; i++) {
      const t = t0 + i * cb / 2, bar = Math.floor(i / 8) % 8, e = i % 8, [root, ch] = cChords[bar];
      I.bass(t, (e % 2 ? root + 12 : root) + lift, cb * 0.4, 0.85 * v);
      if (e === 0 || e === 3 || e === 6) K.taiko(t, 0.8 * v); if (e === 4) K.taiko(t, 0.6 * v, true); if (e === 2 || e === 6) D.snare(t, 0.5 * v); K.shime(t, (e % 2 ? 0.3 : 0.45) * v, e % 2 ? 0.4 : -0.3);
      if (e === 0 || e === 3 || e === 6) I.stab(t, ch.map(m => m + lift), cb * 0.35, 0.4 * v, 0.2);
      K.shami(t, lead[(Math.floor(i / 2) * 1 + (e % 2 ? 2 : 0)) % lead.length] + lift, (e % 2 ? 0.5 : 0.8) * v, e % 2 ? 0.25 : -0.25);
    }
  };
  for (let i = 0; i < 6; i++) I.stab(cu('splash') + 0.45 + i * cb, [62, 65, 68, 71], cb * 0.3, 0.4 + i * 0.05, 0.3);
  chase(sh('flood') + 1.0, cu('pageSwing') - 0.1, { v: 0.95 });
  I.stab(cu('pageSlam'), [38, 50, 62, 65, 69], 0.5, 1.1, 0.5); K.taiko(cu('pageSlam'), 1.2);
  for (let t = cu('soak0'), i = 0; t < cu('unfold') - 0.15; t += cb, i++) { I.bass(t, 38, cb * 0.5, 0.7); K.clack(t + cb / 2, 0.5, i % 2 ? 0.4 : -0.4); }
  { const t0 = cu('unfold') + 0.12, t1 = cu('stairsUp') - 0.05, run = [62, 65, 69, 74, 77, 81, 86]; run.forEach((m, i) => { const t = t0 + (i / run.length) * (t1 - t0); I.bell(t, m, 0.5, 0.75, -0.5 + i * 0.15, 0.2); K.koto(t, m - 12, 0.6); }); }
  I.stab(cu('stairsUp'), [50, 62, 66, 69, 74], 0.4, 0.9, 0.4); D.crash(cu('stairsUp'), 0.4);
  chase(cu('climb0'), cu('spin') - 0.1, { v: 1, lift: 2 });
  for (let i = 0; i < 12; i++) K.shime(cu('spin') + i * (cu('card') - cu('spin')) / 12, 0.4 + i * 0.05);
  I.bell(cu('card'), 86, 0.9, 0.9); I.bell(cu('card') + 0.06, 93, 0.7, 0.6); [0.05, 0.38, 0.72].forEach((u, i) => K.koto(cu('fold') + u * (cu('dart') - cu('fold')), 74 + i * 4, 0.8));
  // the glide: half-time, wide open, the lead an octave up on the flute
  I.pad(cu('launch'), [50, 57, 62, 65, 69], sh('land') - cu('launch'), 1.0, 2400);
  { const t0 = cu('launch') + 0.1, t1 = cu('touchdown') - 0.2, mel = [86, 84, 81, 77, 79, 81, 77, 74]; mel.forEach((m, i) => { const t = t0 + (i / mel.length) * (t1 - t0); K.flute(t, m, (t1 - t0) / mel.length * 0.9, 1.0); if (i % 2 === 0) K.taiko(t, 0.55); K.koto(t, [50, 57, 62, 65][i % 4], 0.5, -0.3); K.koto(t + (t1 - t0) / mel.length / 2, [57, 62, 65, 69][i % 4], 0.4, 0.3); }); }

  // ---- battle: taiko, riff and flute on the "In" scale (D E♭ G A B♭), 150 BPM ----
  const bb = 60 / 150, IN = [62, 63, 67, 69, 70, 74, 75, 79, 81, 82, 86];
  const riff = [62, 62, 63, 62, 67, 69, 70, 69, 62, 62, 63, 62, 70, 69, 67, 63];
  const air = [[0, 81, 3], [3, 82, 1], [4, 81, 2], [6, 79, 2], [8, 74, 3], [11, 75, 1], [12, 79, 2], [14, 81, 2], [16, 86, 4], [20, 82, 2], [22, 81, 2], [24, 79, 3], [27, 75, 1], [28, 74, 4]];
  const battle = (t0, t1, { v = 1, mel = true, fill = true } = {}) => {
    const n = Math.floor((t1 - t0) / (bb / 2));
    for (let i = 0; i < n; i++) {
      const t = t0 + i * bb / 2, e = i % 8, bar = Math.floor(i / 8);
      if (e === 0 || e === 3 || e === 6) K.taiko(t, 0.9 * v); if (e === 4 || e === 7) K.taiko(t, 0.6 * v, true); K.shime(t, (e % 2 ? 0.3 : 0.5) * v, e % 2 ? 0.35 : -0.25);
      K.shami(t, riff[i % 16] - 12, 0.85 * v, -0.2); if (e === 0) I.bass(t, 38, bb * 1.6, 0.9 * v); if (e === 4) I.bass(t, 38 + (bar % 2 ? 1 : 5), bb * 1.2, 0.7 * v);
      if (fill && bar % 4 === 3 && e >= 4) K.taiko(t + bb / 4, 0.5 * v, e % 2 === 0);
    }
    if (mel) air.forEach(([b, m, d]) => { for (let rep = 0; rep * 32 * bb < t1 - t0; rep++) { const t = t0 + (b + rep * 32) * bb; if (t < t1 - 0.15) K.flute(t, m, d * bb * 0.9, 1.0); } });
  };
  // landing: a hush; then the curtain flies up to clappers, the ink rises, a gong for the name
  [69, 74].forEach((m, i) => K.koto(cu('unfoldBack') + i * 0.12, m, 0.6));
  K.clackRun(cu('pour') - 0.5, cu('pour') + 0.25, 0.9); I.pad(cu('pour'), [38, 39, 45, 50], cu('roar') - cu('pour'), 1.1, 700); fx.riser(cu('emerge') - 0.5, cu('roar') - cu('emerge') + 0.4, 0.8);
  [cu('emerge'), cu('emerge', 0.9), cu('flats', 0.9), cu('scroll', 1.0)].forEach((t, i) => K.taiko(t, 0.8 + i * 0.1));
  K.gong(cu('banner'), 1.0); K.taiko(cu('banner'), 1.3); K.taiko(cu('banner') + 0.3, 1.3); D.crash(cu('banner'), 0.6);
  [69, 74, 79, 81].forEach((m, i) => K.shami(cu('grab') + i * 0.07, m, 0.8)); I.stab(cu('dip', 0.5), [50, 62, 67, 69], 0.3, 0.8, 0.4);
  battle(cu('hudIn'), cu('drink') - 0.05, { v: 1 });
  // stop-time accents on the blows
  [['slashHit', 86], ['shieldBreak', 62], ['waveHit', 81], ['strike', 86]].forEach(([c, m]) => { I.stab(cu(c), [38, 50, m - 12, m], 0.25, 1.0, 0.4); D.crash(cu(c), 0.35); });
  // the colours are drunk: everything bends down and goes dark
  { const t0 = cu('drink') + 0.1, t1 = cu('whip') - 0.2, fall = [86, 82, 81, 79, 75, 74, 70, 69, 67, 63, 62]; fall.forEach((m, i) => tone(t0 + (i / fall.length) * (t1 - t0), { f0: mtof(m), f1: mtof(m - 7), dur: 0.4, g: 0.09, type: 'triangle', rev: 0.5, dest: M })); }
  I.pad(cu('drink'), [38, 44, 45, 51], cu('whip') - cu('drink') + 0.3, 1.1, 600); K.taiko(cu('whip'), 1.4); K.gong(cu('whip'), 0.5);
  // the low point: a pulse and a drone as the dragon takes the sky…
  for (let t = sh('last') + 0.15; t < cu('look'); t += 0.46) fx.sub(t, 0.38, 55, 0.4);
  I.pad(cu('rear'), [26, 38, 39, 45], cu('look') - cu('rear') + 0.8, 0.9, 500); K.taiko(cu('rear', 0.85), 1.3); D.crash(cu('rear', 0.85), 0.7);
  // …three notes of the storybook motif as he sees the print; the answer as he looks up
  [74, 78, 81].forEach((m, i) => I.musicbox(cu('look') + 0.2 + i * 0.2, m, 0.9)); K.koto(cu('look', 1.0) + 0.1, 86, 0.9); K.koto(cu('look', 1.0) + 0.1, 74, 0.7, -0.3);
  K.clackRun(cu('stepIn') + 0.2, cu('jump'), 0.8);
  // the leap: the riff climbs, faster and faster, and is cut dead
  { const t0 = cu('jump'), t1 = cu('flat'); let t = t0, i = 0; while (t < t1) { const k = (t - t0) / (t1 - t0), step = bb / 2 * (1 - k * 0.5); K.shami(t, IN[Math.min(10, Math.floor(k * 11))] + (i % 2 ? 12 : 0), 0.9, i % 2 ? 0.3 : -0.3); if (i % 2 === 0) K.taiko(t, 0.6 + k * 0.5, i % 4 === 2); K.shime(t, 0.4); t += step; i++; } }
  fx.riser(cu('jump'), cu('flat') - cu('jump'), 1.0); I.pad(cu('jump'), [50, 57, 62, 69], cu('flat') - cu('jump'), 0.9, 2600);
  // THE SEAL: one drum, one bell, and room
  K.taiko(cu('stamp'), 1.7); fx.sub(cu('stamp'), 1.1, 70, 1.3); I.bell(cu('stamp') + 0.02, 74, 4.5, 1.2, 0, 0.8); I.bell(cu('stamp') + 0.02, 86, 3.6, 0.7, 0, 0.8); I.bell(cu('stamp') + 0.02, 93, 2.8, 0.35, 0, 0.8);

  // ---- after: the motif again on plucked strings, warmer ----
  I.pad(sh('dry') + 0.5, [50, 57, 62, 66], sh('night') - sh('dry'), 0.7, 1500); I.pad(cu('recede0'), [55, 62, 67, 71], sh('night') - cu('recede0') + 1.2, 0.7, 1800);
  story(sh('dry') + 0.9, 0.3, 0.8, 99, 'koto');
  I.pad(sh('night'), [50, 57, 62, 66, 69], sh('lantern') - sh('night') + 0.4, 0.8, 2000);
  { const t0 = sh('night') + 0.2, arp = [50, 57, 62, 66, 69, 74, 78, 74, 69, 66, 62, 57, 55, 62, 67, 71]; arp.forEach((m, i) => K.koto(t0 + i * 0.19, m, 0.5, i % 2 ? 0.3 : -0.3)); }
  I.pad(sh('lantern'), [47, 54, 59, 62, 66], cu('lit') - sh('lantern'), 0.6, 1600); I.pad(cu('lit'), [50, 57, 62, 66, 69, 74], sh('deskEnd') - cu('lit'), 1.0, 2600);
  [74, 78, 81, 86, 90].forEach((m, i) => I.bell(cu('lit') + i * 0.1, m, 2.0, 0.7, -0.4 + i * 0.2));
  story(cu('lit') + 0.7, 0.34, 0.85, 12.5); { const t0 = cu('lit') + 0.7; for (let i = 0; i < 13; i++) K.koto(t0 + i * 0.34, [50, 57, 62, 55, 59, 62, 57, 61, 64, 50, 57, 62, 66][i], 0.4, -0.3); }
  I.pad(sh('deskEnd') - 0.2, [38, 50, 57, 62, 66], OUT_DURATION - sh('deskEnd'), 0.7, 1300);
  [[0.5, 74], [0.95, 78], [1.4, 81], [1.85, 86], [2.9, 74]].forEach(([d, m]) => I.musicbox(sh('deskEnd') + d, m, 0.85)); I.musicbox(sh('deskEnd') + 2.9, 62, 0.6);
}

// ------------------------------------------------------------- foley
function foley(A, K) {
  const { fx, tone, hiss, R } = A;
  // ----- desk -----
  fx.roomTone(0, sh('fibres') + 0.2, 1.0); fx.roomTone(sh('deskEnd') - 0.4, OUT_DURATION - sh('deskEnd') + 0.4, 1.0);
  fx.roomTone(sh('fibres') - 0.3, sh('deskEnd') - sh('fibres') + 0.6, 0.7);                       // the air inside the book
  for (let t = 0.5, i = 0; t < sh('deskNib'); t += 0.5, i++) fx.tick(t, 0.5, i % 2 === 1);
  for (let t = sh('deskEnd') + 0.4, i = 0; t < OUT_DURATION - 0.3; t += 0.5, i++) fx.tick(t, 0.45, i % 2 === 1);
  fx.creak(cu('open0'), 0.5, 0.5, 120); K.thud(cu('open0', 1.75), 0.5, -0.3);
  for (let i = 0; i < 5; i++) { K.thwip(cu('open0', 0.9 + i * 0.4), 0.7, -0.2 + i * 0.1); K.flutter(cu('open0', 1.0 + i * 0.4), 0.2, 0.6, -0.2 + i * 0.1); }
  // the drop: lets go with the smallest sound; a falling whisper; a soft deep landing; the page drinks
  fx.drip(cu('release'), 0.55); tone(cu('release') + 0.05, { f0: 1700, f1: 480, dur: cu('impact') - cu('release') - 0.05, g: 0.014, a: 0.2, rev: 0.4 });
  K.splat(cu('impact'), 1.0); fx.sub(cu('impact'), 0.8, 80, 0.9); fx.drip(cu('impact') + 0.1, 0.6); fx.drip(cu('impact') + 0.22, 0.4); K.glug(cu('impact') + 0.05, sh('fibres') - cu('impact'), 0.6);
  // ----- dive -----
  hiss(sh('fibres') - 0.2, { dur: sh('descent') - sh('fibres') + 0.2, g: 0.3, type: 'bandpass', f0: 300, f1: 2600, q: 0.6, a: 0.7, sustain: 0.9, rel: 0.2 }); K.flutter(sh('fibres'), sh('descent') - sh('fibres'), 0.9);
  fx.whoosh(sh('descent') - 0.1, 0.8, 0.8, 500, 4500); hiss(sh('descent'), { dur: sh('townWide') - sh('descent'), g: 0.1, type: 'bandpass', f0: 900, f1: 500, q: 0.4, a: 0.4, sustain: 0.8, rel: 0.4 });
  { const t0 = cu('popWave0'), t1 = cu('popWave1'); for (let i = 0; i < 40; i++) { const t = t0 + 0.1 + (i / 40) * (t1 - t0) + R() * 0.1, pan = (R() - 0.5) * 1.4; K.flap(t, 0.5 + R() * 0.4, pan); if (i % 3 === 0) fx.pop(t + 0.04, 0.4, pan); if (i % 5 === 0) K.thwip(t, 0.5, pan); } }
  // ----- town -----
  fx.birds(sh('townWide') - 0.8, cu('gather') - sh('townWide') + 0.8, 0.6);
  hiss(sh('townWide'), { dur: sh('flood') - sh('townWide'), g: 0.05, type: 'lowpass', f0: 600, f1: 500, q: 0.6, a: 0.5, sustain: 0.9, rel: 0.5, brown: true });        // the harbour
  for (let t = sh('townWide') + 0.2; t < cu('drip') - 0.2; t += 0.62) K.stroke(t, 0.16, 0.3, 0.3);
  { const t0 = cu('line1') + 0.1; for (let i = 0; i < 9; i++) fx.blip(t0 + i * 0.045, 880 + (i % 4) * 70, 0.5, 0.03, -0.2); }
  for (let i = 0; i < 3; i++) K.stroke(sh('townClose') + 0.15 + i * 0.5, 0.2, 0.55, 0.1);
  tone(cu('drip') - 0.3, { f0: 1800, f1: 700, dur: 0.3, g: 0.02 }); K.splat(cu('drip'), 0.45, 0.2); fx.drip(cu('drip') + 0.02, 0.9); K.clack(cu('drip', 0.55), 0.6);
  hiss(sh('skyStain'), { dur: cu('letGo') - sh('skyStain'), g: 0.13, type: 'lowpass', f0: 220, f1: 520, q: 1.2, a: 1.0, sustain: 0.9, rel: 0.3, brown: true }); K.glug(cu('stainBig'), cu('letGo') - cu('stainBig'), 0.5);
  for (let i = 0; i < 6; i++) fx.blip(cu('stainBig', 0.5) + i * 0.035, 720 - i * 30, 0.6, 0.04);
  fx.whistleDown(cu('letGo'), cu('splash') - cu('letGo'), 0.9); hiss(cu('letGo'), { dur: cu('splash') - cu('letGo'), g: 0.2, type: 'bandpass', f0: 2500, f1: 300, q: 0.7, a: 0.7 });
  // ----- the splash and the flood -----
  fx.boom(cu('splash'), 1.3, 1.4); fx.sub(cu('splash'), 1.3, 90, 1.2); K.splat(cu('splash'), 1.5); fx.smash(cu('splash') + 0.02, 0.5); K.gong(cu('splash'), 0.45);
  for (let i = 0; i < 10; i++) K.splat(cu('splash') + 0.15 + i * 0.09 + R() * 0.06, 0.35, (R() - 0.5) * 1.6);
  K.glug(cu('splash') + 0.2, sh('run') - cu('splash'), 0.9); for (let i = 0; i < 9; i++) { fx.pop(cu('splash') + 0.12 + i * 0.07, 0.4, (R() - 0.5) * 1.5); K.thwip(cu('splash') + 0.2 + i * 0.09, 0.4, (R() - 0.5) * 1.5); }
  K.thud(cu('splash', 0.95), 0.6, 0.3);
  // soaked paper sagging; props knocked about
  for (let t = sh('flood') + 0.5, i = 0; t < sh('glide'); t += 1.1, i++) { fx.creak(t, 0.5, 0.35, 70 + (i % 3) * 20, Math.sin(i * 2.1) * 0.7); if (i % 2) K.thud(t + 0.3, 0.35, Math.cos(i) * 0.7); }
  K.glug(sh('run'), sh('page') - sh('run'), 0.7, -0.5); for (let t = sh('run'), k = 0; t < sh('page'); t += 0.19, k++) fx.step(t, 0.6, -0.1 + (k % 2) * 0.2);
  // ----- the page -----
  hiss(sh('page', 0.75), { dur: 0.22, g: 0.25, f0: 1800, f1: 600, q: 0.8, pan: 0.3 });
  fx.creak(cu('pageSwing') - 0.06, 0.3, 0.6, 140, -0.3); fx.whoosh(cu('pageSwing'), cu('pageSlam') - cu('pageSwing'), 1.0, 200, 1500, -0.3);
  fx.boom(cu('pageSlam'), 0.9, 0.6, -0.3); K.thud(cu('pageSlam'), 1.2, -0.3); K.flutter(cu('pageSlam') + 0.02, 0.4, 1.0, -0.3); K.puff(cu('pageSlam') + 0.03, 1, -0.3);
  K.splat(cu('pageSlam', 0.15), 1.0, -0.4); K.splat(cu('pageSlam', 0.55), 0.7, -0.4); K.glug(cu('pageSlam', 0.2), cu('unfold') - cu('pageSlam'), 0.5, -0.5);
  // ----- stairs -----
  K.thwip(cu('unfold'), 1.0, 0.1); { const t0 = cu('unfold') + 0.12, t1 = cu('stairsUp') - 0.18; for (let i = 0; i < 12; i++) K.flap(t0 + (i / 12) * (t1 - t0), 0.6 + (i % 3) * 0.1, -0.3 + i * 0.05); }
  K.thud(cu('stairsUp') - 0.04, 0.7, 0.1); K.puff(cu('stairsUp'), 0.8); K.clack(cu('unfold', 0.35), 0.6);
  { const t0 = cu('climb0'), t1 = cu('climb1'); for (let i = 0; i < 7; i++) { const t = t0 + (i / 7) * (t1 - t0); fx.pop(t, 0.5, 0.1); tone(t, { f0: 500 + i * 70, f1: 800 + i * 90, dur: 0.08, g: 0.05 }); } }
  K.glug(cu('soak0', 1.6), sh('tower') - cu('soak0', 1.6), 0.8); for (let t = sh('terrace'), k = 0; t < sh('tower') - 0.2; t += 0.17, k++) fx.step(t, 0.5, -0.2 + k * 0.05);
  // ----- tower -----
  fx.bell(sh('tower') + 0.1, 0.9, 520); fx.bell(sh('tower') + 0.55, 0.7, 520);
  fx.whoosh(cu('spin'), cu('card') - cu('spin'), 0.8, 300, 2800); fx.pop(cu('card'), 1.0); K.thwip(cu('card'), 0.9);
  [0.05, 0.38, 0.72].forEach((u, i) => K.flap(cu('fold') + u * (cu('dart') - cu('fold')), 1.0, -0.1 + i * 0.1)); fx.whoosh(cu('launch') - 0.04, 0.6, 1.0, 600, 4200, 0.2);
  hiss(cu('launch') + 0.2, { dur: sh('land') - cu('launch'), g: 0.12, type: 'bandpass', f0: 700, f1: 1100, q: 0.4, a: 0.6, sustain: 0.9, rel: 0.4 }); K.flutter(cu('launch') + 0.3, sh('land') - cu('launch') - 0.4, 0.35, 0.2);
  // ----- battle -----
  fx.whoosh(cu('touchdown') - 0.3, 0.3, 0.7, 2000, 500); K.flap(cu('touchdown'), 0.9); [0.04, 0.1, 0.16].forEach(d => K.flap(cu('touchdown') + d, 0.6)); fx.pop(cu('unfoldBack'), 0.8); K.thwip(cu('unfoldBack'), 0.7);
  fx.whoosh(cu('pour') - 0.03, 0.4, 0.7, 200, 900); K.flutter(cu('pour'), 0.5, 0.9); K.glug(cu('pour'), cu('emerge') - cu('pour') + 0.7, 1.0, 0.4);
  K.splat(cu('emerge'), 1.3, 0.3); fx.boom(cu('emerge'), 0.8, 0.9, 0.3);
  for (let i = 0; i < 5; i++) { K.flap(cu('flats', 0.35 + i * 0.18), 0.9, -0.4 + i * 0.2); K.thud(cu('flats', 0.9 + i * 0.09), 0.4, -0.4 + i * 0.2); }
  hiss(cu('scroll'), { dur: cu('scroll', 1.0) - cu('scroll'), g: 0.2, type: 'bandpass', f0: 2600, f1: 1200, q: 0.9, a: 0.06 }); K.thud(cu('scroll', 1.05), 0.5); K.clack(cu('scroll', 1.05), 0.7);
  // the roar: noise through moving formants over a falling growl
  { const t = cu('roar') - 0.12, d = 0.9; hiss(t, { dur: d, g: 0.5, type: 'bandpass', f0: 400, f1: 190, q: 2.2, a: 0.08, sustain: 0.8, rel: 0.3 }); hiss(t, { dur: d, g: 0.3, type: 'bandpass', f0: 1250, f1: 620, q: 3, a: 0.08, sustain: 0.7, rel: 0.3 }); tone(t, { type: 'sawtooth', f0: 112, f1: 56, dur: d, g: 0.2, a: 0.07, filter: ['lowpass', 520], vib: 6, vibRate: 33 }); fx.sub(cu('roar'), 0.9, 70, 0.9); K.flutter(cu('roar'), 0.6, 0.8); }
  fx.pop(cu('grab'), 0.7, -0.4); fx.whoosh(cu('grab') + 0.06, 0.35, 0.6, 500, 2400, -0.4); K.splat(cu('dip'), 0.5, -0.4);
  // exchange 1: lunge, paper-thin dodge, the vermilion slash
  fx.whoosh(cu('lunge1') - 0.18, 0.36, 0.9, 300, 1800); K.thwip(cu('dodge'), 0.9, -0.4); K.stroke(cu('slash') - 0.03, 0.22, 1.4); K.thud(cu('slashHit'), 1.0, 0.2); K.splat(cu('slashHit'), 0.9, 0.2); fx.ching(cu('slashHit') + 0.02, 0.8);
  // exchange 2: the fan snaps open, takes the torrent, shatters
  K.thwip(cu('shield'), 1.0, -0.3); { const t0 = cu('shield'); for (let i = 0; i < 9; i++) K.clack(t0 + 0.02 + i * 0.018, 0.4 + i * 0.03, -0.3); } K.sparkle(cu('shield') + 0.16, 0.8, -0.3);
  hiss(cu('spit'), { dur: cu('shieldBreak') - cu('spit'), g: 0.34, type: 'lowpass', f0: 900, f1: 1400, q: 1.2, a: 0.12, sustain: 0.95, rel: 0.15, brown: true }); K.glug(cu('shieldHit'), cu('shieldBreak') - cu('shieldHit'), 0.8, -0.3); K.flutter(cu('shieldHit'), cu('shieldBreak') - cu('shieldHit'), 0.7, -0.3);
  K.tear(cu('shieldBreak'), 0.35, 1.0, -0.3); K.thud(cu('shieldBreak'), 1.0, -0.3); K.splat(cu('shieldBreak') + 0.02, 1.0, -0.4); K.flutter(cu('shieldBreak') + 0.1, 0.7, 0.9, -0.4);
  // exchange 3: the wave, the ramp, the strike
  K.splat(sh('clash3', 0.15), 0.5, -0.4); K.stroke(cu('wave') - 0.03, 0.5, 1.4);
  hiss(cu('wave', 0.3), { dur: cu('waveHit') - cu('wave', 0.3), g: 0.3, type: 'lowpass', f0: 500, f1: 2800, q: 0.8, a: 0.5, brown: true });
  fx.boom(cu('waveHit'), 0.9, 0.9, 0.3); hiss(cu('waveHit'), { dur: 0.9, g: 0.5, type: 'lowpass', f0: 5000, f1: 500, q: 0.5 }); for (let i = 0; i < 8; i++) fx.drip(cu('waveHit') + 0.2 + i * 0.07, 0.5);
  K.splat(cu('ramp', -0.45), 0.5, -0.4); K.stroke(cu('ramp') - 0.03, 0.3, 1.1); for (let i = 0; i < 6; i++) fx.step(cu('ramp', 0.5 + i * 0.24), 0.5, -0.3 + i * 0.12);
  fx.clang(cu('strike'), 0.7, 0.3); K.thud(cu('strike'), 1.1, 0.3); fx.burst(cu('strike'), 0.8, 0.3);
  // the turn: the colours are sucked away; the whip; pots scattered; into the vermilion and off the boards
  fx.reverse(cu('drink') - 0.2, 0.4, 0.7); hiss(cu('drink'), { dur: cu('whip') - cu('drink'), g: 0.22, type: 'bandpass', f0: 2400, f1: 300, q: 1.6, a: 0.3, sustain: 0.9, rel: 0.15 });
  fx.whoosh(cu('whip') - 0.15, 0.18, 1.2, 300, 3000); fx.smash(cu('whip'), 0.9); K.thud(cu('thrown'), 1.2, -0.2); for (let i = 0; i < 3; i++) fx.clang(cu('thrown', 0.25 + i * 0.16), 0.35, -0.5 - i * 0.1);
  K.splat(cu('crash'), 1.0, -0.3); K.thud(cu('crash', 0.5), 1.0, -0.3); [0.9, 1.4, 1.9].forEach((d, i) => fx.drip(cu('crash', d), 0.5 - i * 0.1));
  // the dragon leaves through the roof
  hiss(cu('rear'), { dur: cu('look') - cu('rear'), g: 0.16, type: 'lowpass', f0: 160, f1: 320, q: 1.4, a: 1.2, sustain: 0.9, rel: 0.6, brown: true }); fx.whoosh(cu('rear', 0.3), 0.5, 0.7, 150, 900);
  fx.smash(cu('rear', 0.85), 1.0); fx.boom(cu('rear', 0.85), 0.8, 0.7); K.tear(cu('rear', 0.85), 0.5, 0.9); for (let i = 0; i < 14; i++) K.clack(cu('rear', 0.9) + 0.03 + i * 0.05 + R() * 0.03, 0.3 + R() * 0.3, (R() - 0.5) * 1.6); K.flutter(cu('rear', 0.9), 1.1, 1.0);
  // the print: peeled off the boards; the idea; back into the paint
  hiss(cu('look', -1.1), { dur: 0.45, g: 0.22, type: 'bandpass', f0: 2600, f1: 4200, q: 1.2, a: 0.2, pan: -0.3 }); K.clack(cu('look', 0.35), 0.7);
  fx.pop(cu('stepIn'), 0.5, -0.3); K.splat(cu('stepIn', 0.8), 0.8, -0.3); hiss(cu('stepIn', 1.0), { dur: 0.25, g: 0.16, type: 'bandpass', f0: 2600, f1: 4200, q: 1.2, a: 0.12, pan: -0.3 });
  // the leap and the seal
  for (let i = 0; i < 6; i++) K.flap(sh('leap', 0.1 + i * 0.09), 0.5 + i * 0.08, -0.3); fx.boing(cu('jump'), 0.7); fx.whoosh(cu('jump'), 0.7, 1.0, 400, 3800); K.flutter(cu('jump') + 0.2, cu('flat') - cu('jump') - 0.2, 0.5);
  K.thud(cu('stamp'), 1.7); hiss(cu('stamp'), { dur: 0.25, g: 0.4, type: 'lowpass', f0: 1200, f1: 200, q: 0.5 }); K.clack(cu('stamp') + 0.01, 1.0); K.flutter(cu('stamp', 0.9), 0.5, 0.6);
  // ----- after: the ink sets with a crackle; the paper springs back; night -----
  fx.crackle(cu('stamp', 0.5), cu('setDone') - cu('stamp', 0.5), 34, 0.55, 5200); hiss(cu('recede0'), { dur: cu('recede1') - cu('recede0'), g: 0.08, type: 'bandpass', f0: 1800, f1: 3000, q: 0.5, a: 0.8, sustain: 0.8, rel: 0.6 });
  { const t0 = cu('setDone') - 0.3; for (let i = 0; i < 16; i++) { const t = t0 + i * 0.07 + R() * 0.05, pan = (R() - 0.5) * 1.6; K.thwip(t, 0.5, pan); fx.pop(t + 0.03, 0.3, pan); } }     // houses popping back upright
  for (let i = 0; i < 6; i++) K.flutter(sh('dry', 1.2 + i * 0.5), 0.2, 0.3, Math.sin(i * 2.2) * 0.6);
  fx.crickets(sh('night') + 0.2, sh('deskEnd') - sh('night') - 0.2, 0.6);
  { const t0 = cu('relight0'); for (let i = 0; i < 26; i++) { const t = t0 + i * 0.075; fx.pop(t, 0.25, Math.sin(i) * 0.8); tone(t, { f0: mtof(74 + [0, 4, 7, 12, 16][i % 5]), dur: 0.5, g: 0.02, rev: 0.6, pan: Math.sin(i) * 0.8 }); } }
  for (let t = sh('night', 2.3), k = 0; k < 8; t = sh('night', 2.3 + ++k * 0.42)) fx.step(t, 0.35, -0.3 + k * 0.08);
  fx.pop(sh('lantern', 1.2), 0.4, 0.2); K.clack(cu('hang'), 0.5); K.sparkle(cu('lit'), 1.0); fx.pop(cu('lit'), 0.5); K.flutter(cu('lit') + 0.05, 1.2, 0.5);
  for (let i = 0; i < 18; i++) { const t = cu('lit') + 0.2 + R() * 1.0; fx.blip(t, 700 + R() * 700, 0.4, 0.05, (R() - 0.5) * 1.6); if (i % 3 === 0) fx.pop(t, 0.3, (R() - 0.5) * 1.6); }
  for (let i = 0; i < 14; i++) { const t = cu('lit') + 0.5 + i * 0.32; tone(t, { f0: mtof(81 + [0, 5, 7, 12][i % 4]), dur: 1.2, g: 0.012, a: 0.2, rev: 0.7, pan: Math.sin(i * 1.7) * 0.8 }); }                          // sky lanterns going up
  fx.whoosh(sh('riseOut') + 0.3, sh('deskEnd') - sh('riseOut') - 0.4, 0.5, 300, 1500); K.thwip(sh('deskEnd') - 0.1, 0.9); K.flutter(sh('deskEnd') - 0.08, 0.3, 0.6);
}

// 16-bit PCM WAV
export function toWav(buf) {
  const ch = buf.numberOfChannels, n = buf.length;
  const out = new Uint8Array(44 + n * ch * 2);
  const v = new DataView(out.buffer);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, buf.sampleRate, true);
  v.setUint32(28, buf.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const chans = [...Array(ch)].map((_, i) => buf.getChannelData(i));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    const s = Math.max(-1, Math.min(1, chans[c][i]));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2;
  }
  return out;
}
