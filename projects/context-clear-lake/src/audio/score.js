// The soundtrack: an original piano piece (F major, 120 BPM, like the reference) + Foley, synthesized
// offline from the cue sheet so it is sample-accurate to the picture.
// Shape: near silence in the bare world -> a two-note "hello" and its answer -> the theme grows with
// the colours -> everything stops for the typing -> the notes fall away -> the same "hello", and,
// a long beat later, the answer.
import { makeEngine, mtof } from './engine.js';
import { C, bar, beat } from '../timeline.js';
import { BEAT, rng, clamp } from '../core.js';

export const SR = 48000;
const E8 = BEAT / 2;
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, Bb: 10, B: 11 };
const n = s => { const m = /^([A-G]b?)(\d)$/.exec(s); return 12 * (+m[2] + 1) + N[m[1]]; };

export async function renderSoundtrack(duration) {
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * SR), SR);
  const A = makeEngine(ctx);
  A.buses.music.gain.value = 1.7;      // the piano carries the film
  A.buses.amb.gain.value = 0.7;
  music(A);
  foley(A);
  const g = A.buses.master.gain;
  g.value = 1.05;
  g.setValueAtTime(1.05, C.fadeOut + 0.4); g.linearRampToValueAtTime(0.0001, Math.min(duration - 0.05, C.fadeOut + 2.7));
  return ctx.startRendering();
}

// a soft felt piano: a few slightly stretched partials, the high ones dying first, a little hammer noise
function piano(A, t, note, v = 0.6, dur = 2.4) {
  const m = typeof note === 'string' ? n(note) : note;
  const f = mtof(m), pan = clamp((m - 66) / 44, -0.45, 0.45), br = 0.3 + 0.7 * v;
  const P = [[1, 1, 1], [2, 0.42 * br, 0.7], [3, 0.2 * br, 0.5], [4, 0.1 * br * br, 0.36], [5, 0.05 * br * br, 0.28], [6, 0.025 * br * br, 0.2]];
  for (const [k, a, d] of P) {
    const fk = f * k * Math.sqrt(1 + 0.0004 * k * k);
    if (fk > 9000) continue;
    A.tone(t, { f0: fk, dur: dur * d * (m < 55 ? 1.35 : 1), g: 0.115 * v * a, a: 0.004, dest: A.buses.music, pan, rev: 0.42 });
  }
  A.hiss(t, { dur: 0.03, g: 0.028 * v, type: 'lowpass', f0: 800 + f, dest: A.buses.music, pan, rev: 0.2 });
}
const seq = (A, t0, step, notes, v, dur) => notes.forEach((x, i) => { if (x) piano(A, t0 + i * step, x, typeof v === 'function' ? v(i) : v, dur); });
// the two-note hello (Claude) and its answer (the human): the same small gesture every time
const hello = (A, t, v = 0.62) => { piano(A, t, 'C5', v * 0.9, 2.2); piano(A, t + 0.26, 'F5', v, 3.0); };
const answer = (A, t, v = 0.55, gap = 0.26) => { piano(A, t, 'A4', v * 0.9, 2.4); piano(A, t + gap, 'C5', v, 3.2); };

function music(A) {
  const { inst: I } = A;
  // 1 · bare: one low note, then nothing
  piano(A, bar(1), 'F2', 0.32, 5);
  // 2 · the lake wakes; hello and answer
  I.pad(C.wake, [n('F3'), n('C4'), n('G4'), n('A4')], 5.2, 0.55, 900);
  hello(A, C.waveC + 0.05);
  answer(A, C.waveH + 0.05);
  seq(A, bar(5), BEAT, ['F3', 'C4', 'A4', 'C5'], i => 0.34 + i * 0.03, 2.6);
  // the reach: a held IV chord, then the touch
  ['Bb2', 'F3', 'D4'].forEach((x, i) => piano(A, bar(6) + i * 0.05, x, 0.4, 3.2));
  I.pad(bar(6), [n('Bb3'), n('D4'), n('F4')], 2.2, 0.4, 800);
  piano(A, C.touch, 'C6', 0.6, 3.4); piano(A, C.touch, 'F5', 0.5, 3.4);
  I.bell(C.touch, n('F6'), 2.6, 0.55, 0.2, 0.6); I.bell(C.touch + 0.12, n('C7'), 2.2, 0.35, -0.2, 0.6);
  piano(A, C.touch + 0.5, 'A5', 0.42, 2.4);
  // 3 · the theme grows with the colours (left hand in eighths, right hand on the beats)
  const LH = (b, notes, v) => seq(A, bar(b), E8, notes, i => v * (i % 4 === 0 ? 1 : 0.78), 1.5);
  const RH = (b, notes, v, bells = 0) => notes.forEach((x, i) => { if (!x) return; piano(A, bar(b) + i * BEAT, x, v, 3.0); if (bells) I.bell(bar(b) + i * BEAT, n(x) + 12, 1.8, bells, 0.15, 0.5); });
  I.pad(bar(7), [n('F3'), n('A3'), n('C4'), n('G4')], 4.2, 0.6, 1200);
  LH(7, ['F2', 'C3', 'F3', 'A3', 'C4', 'A3', 'F3', 'C3'], 0.44); RH(7, ['A4', 'C5', 'F5', 'A5'], 0.56);
  LH(8, ['E2', 'C3', 'G3', 'C4', 'E4', 'C4', 'G3', 'C3'], 0.48); RH(8, ['G5', 'E5', 'G5', 'C6'], 0.6);
  // summer: brighter, doubled by bells
  I.pad(bar(9), [n('D3'), n('A3'), n('C4'), n('F4')], 3.2, 0.55, 1600);
  LH(9, ['D2', 'A2', 'D3', 'F3', 'A3', 'F3', 'D3', 'A2'], 0.5); RH(9, ['F5', 'A5', 'D6', 'C6'], 0.64, 0.3);
  LH(10, ['Bb1', 'F2', 'Bb2', 'D3', 'F3', 'D3', 'Bb2', 'F2'], 0.5); RH(10, ['D6', 'Bb5', 'F5', 'G5'], 0.62, 0.25);
  // sunset: slower, warmer
  I.pad(C.s3c, [n('C3'), n('G3'), n('C4'), n('F4')], 3.4, 0.7, 1000);
  piano(A, C.s3c, 'C2', 0.5, 4);
  LH(11, ['C2', 'G2', 'C3', 'F3', 'G3', 'F3', 'C3', 'G2'], 0.44); RH(11, ['A5', null, 'G5', null], 0.58);
  // 4 · full context: the theme at full height, shimmer above
  I.pad(bar(12), [n('F2'), n('C3'), n('F3'), n('A3'), n('C4')], 4.2, 0.8, 1500);
  LH(12, ['F2', 'C3', 'F3', 'A3', 'C4', 'F4', 'C4', 'A3'], 0.56); RH(12, ['C6', 'A5', 'F5', 'A5'], 0.7, 0.35);
  I.pad(bar(13), [n('A2'), n('E3'), n('A3'), n('C4'), n('G4')], 4.0, 0.75, 1500);
  LH(13, ['A2', 'E3', 'A3', 'C4', 'E4', 'C4', 'A3', 'E3'], 0.56); RH(13, ['C6', 'E6', 'D6', 'C6'], 0.7, 0.35);
  I.pad(bar(14), [n('Bb2'), n('F3'), n('Bb3'), n('D4')], 2.2, 0.7, 1300);
  seq(A, bar(14), E8, ['Bb1', 'F2', 'Bb2', 'D3'], 0.54, 1.6); piano(A, bar(14), 'D6', 0.66, 2.6); piano(A, beat(14, 2), 'Bb5', 0.6, 2.4);
  // ...and it stops on an unresolved Csus, held into the next shot
  I.pad(beat(14, 3), [n('C3'), n('G3'), n('C4'), n('F4')], 3.6, 0.6, 1000);
  seq(A, beat(14, 3), E8, ['C2', 'G2', 'C3', 'F3'], 0.5, 2.6); piano(A, beat(14, 3), 'C6', 0.6, 4.5); piano(A, beat(14, 3), 'G5', 0.45, 4.5);
  const S = rng(31);
  const shimmer = ['F6', 'G6', 'A6', 'C7', 'D7', 'F7'];
  for (let t = C.s4 + 0.2; t < C.s5a - 0.4; t += 0.16 + S() * 0.22) A.tone(t, { f0: mtof(n(shimmer[Math.floor(S() * 6)])), dur: 1.2, g: 0.012 + 0.012 * S(), a: 0.02, dest: A.buses.music, pan: S() * 1.6 - 0.8, rev: 0.7 });
  // 5 · one note left as Claude looks down. The typing is unaccompanied.
  piano(A, C.lookDown + 0.5, 'G4', 0.3, 3.5);
  // 6 · the notes fall away, each softer, as each colour leaves
  piano(A, C.drainNight + 0.3, 'C6', 0.44, 4.2);
  piano(A, C.drainCrimson + 0.3, 'A5', 0.38, 4.2);
  piano(A, C.drainGreen + 0.3, 'F5', 0.33, 4.2);
  piano(A, C.drainGreen + 1.6, 'D5', 0.28, 4.2);
  I.pad(C.s6a, [n('D3'), n('A3'), n('F4')], 4.4, 0.4, 700);
  A.tone(C.s6a + 0.2, { f0: 220, f1: 110, dur: 5.5, g: 0.03, a: 1.2, dest: A.buses.music, rev: 0.5 });
  // the gold goes last: the first note of the hello, alone
  piano(A, C.drainGold + 0.2, 'C5', 0.3, 4.5);
  // 7 · after: the same hello ... and, a long beat later, the answer
  hello(A, C.waveAgain + 0.05);
  answer(A, C.waveBack + 1.2, 0.5, 0.42);
  ['F3', 'C4', 'G4'].forEach((x, i) => piano(A, C.waveBack + 3.0 + i * 0.07, x, 0.26, 5));
}

function foley(A) {
  const { fx } = A;
  const R = rng(77);
  fx.roomTone(0, C.end, 1.1);
  // wind: slow band-noise swells
  for (let t = 0.5; t < C.end - 3; t += 3.5 + R() * 3) A.hiss(t, { dur: 2.2 + R() * 2, g: 0.012 + 0.008 * R(), f0: 500 + R() * 400, f1: 700 + R() * 500, q: 0.5, a: 1.2, dest: A.buses.amb, pan: R() - 0.5, rev: 0.2 });
  // the cursor: a soft tick each time it comes on
  const tick = (t, v = 1) => A.tone(t, { f0: 1568, dur: 0.05, g: 0.02 * v, a: 0.002, rev: 0.35, pan: 0.1 });
  const ticks = (t0, t1, from = t0, v = 1) => { for (let t = from; t < t1; t += 1.06) if (t >= t0) tick(t, v); };
  ticks(0.4, C.wake, 0, 0.9);
  ticks(C.cursorBack, C.s5b, C.cursorBack, 1);
  ticks(C.keys[5] + 0.3, C.enter - 0.2, C.keys[5], 0.9);
  ticks(C.s7 + 1.6, C.fadeOut + 1.6, C.s7 + 1.6, 0.9);
  // the lake wakes
  fx.whoosh(C.wake - 0.1, 1.6, 0.35, 200, 1400); fx.sparkle(C.wake + 0.5, 0.8); fx.drip(C.wake, 0.5);
  fx.pop(C.startle, 0.25); fx.step(C.startle + 0.36, 0.5);
  fx.whoosh(C.waveC, 0.25, 0.14, 900, 2600, 0.2); fx.whoosh(C.waveC + 0.42, 0.25, 0.12, 900, 2600, 0.2);
  fx.whoosh(C.waveH, 0.3, 0.1, 700, 2000, 0.1);
  // the touch
  fx.drip(C.touch, 1); fx.drip(C.touch + 0.07, 0.6); fx.sub(C.touch, 0.28, 70, 1.4); fx.sparkle(C.touch + 0.1, 1);
  fx.whoosh(C.touch + 0.1, 2.2, 0.3, 300, 2400);
  // sunrise swell, summer birds and hops, sunset birds far away
  fx.whoosh(C.s3a, 3.0, 0.22, 200, 1800);
  fx.birds(C.s3b, 3, 0.9);
  fx.step(C.hop1 + 0.44, 0.5); fx.step(C.hop2 + 0.38, 0.4);
  fx.birds(C.s3c + 0.3, 2.2, 0.35);
  // night: crickets under the aurora, a faint streak now and then
  fx.crickets(C.s4, C.s6a - C.s4 + 0.6, 0.9);
  for (let t = C.s4 + 0.6; t < C.s5a; t += 1.1 + R() * 0.9) fx.whoosh(t, 0.5, 0.05, 3000, 6000, R() - 0.5);
  // the typing: six keys, a pause, enter
  C.keys.forEach((t, i) => { fx.key(t, 1.7 + 0.2 * R(), (i - 2.5) * 0.08); fx.drip(t + 0.01, 0.3); });
  fx.thunk(C.enter, 0.55); fx.sub(C.enter, 0.26, 85, 1.6); fx.drip(C.enter + 0.02, 0.5);
  fx.reverse(C.s6a - 1.2, 1.2, 0.35);
  // the drain: each colour leaves with a breath
  fx.whoosh(C.drainNight, 1.6, 0.26, 3200, 400);
  fx.whoosh(C.drainCrimson, 1.5, 0.22, 2000, 300);
  fx.whoosh(C.drainGreen, 1.8, 0.2, 1500, 250); fx.paper(C.drainGreen + 0.1, 1.9, 0.5, 0.3);
  fx.whoosh(C.drainGold, 1.8, 0.14, 1000, 200);
  tick(C.blink, 0.7);
  // after
  fx.step(C.notice + 0.25 + 0.32, 0.4);
  fx.whoosh(C.waveAgain, 0.25, 0.14, 900, 2600, 0.2); fx.whoosh(C.waveAgain + 0.42, 0.25, 0.12, 900, 2600, 0.2);
  fx.whoosh(C.waveBack + 0.4, 0.9, 0.07, 500, 1500, 0.1);
  for (let t = C.s7 + 0.8; t < C.fadeOut; t += 2.4 + R() * 1.6) A.hiss(t, { dur: 0.9, g: 0.012, type: 'lowpass', f0: 500, f1: 260, a: 0.4, dest: A.buses.amb, pan: R() - 0.5 });
}

// 16-bit PCM WAV
export function toWav(buf) {
  const ch = buf.numberOfChannels, len = buf.length;
  const out = new Uint8Array(44 + len * ch * 2);
  const v = new DataView(out.buffer);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + len * ch * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, ch, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, len * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { v.setInt16(o, Math.max(-1, Math.min(1, chans[c][i])) * 32767, true); o += 2; }
  return out;
}
