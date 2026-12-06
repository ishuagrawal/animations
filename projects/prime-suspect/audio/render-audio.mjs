// The score and every sound effect, cut to the same timeline as the picture.
//   node audio/render-audio.mjs  ->  out/audio.wav
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, shot } from '../src/timeline.js';
import { Biquad, Mix, SR, wav } from './synth.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'out');
const m = new Mix(DURATION + .05);
const S = .125;                                      // one sixteenth at 120 BPM
const at = id => shot(id).t0;
const end = id => shot(id).t0 + shot(id).dur;

// ---------------------------------------------------------------- recurring parts
// Half-time trap bar: kick, clap on three, rolling hats.
function groove(start, dur, o = {}) {
  const { hats = true, kicks = [0, 7, 10], clap = true, roll = true, level = 1, busy = false } = o;
  const steps = Math.floor(dur / S + .01);
  for (let i = 0; i < steps; i++) {
    const t = start + i * S, p = i % 16, bar = Math.floor(i / 16);
    if (kicks.includes(p)) m.kick(t, { gain: .92 * level });
    if (clap && p === 8) { m.clap(t, { gain: .5 * level }); m.snare(t, { gain: .42 * level }); }
    if (busy && (p === 4 || p === 15)) m.snare(t, { gain: .18 * level, decay: .06 });
    if (hats && (p % 2 === 0 || busy)) m.hat(t, { gain: (p % 4 === 0 ? .16 : .1) * level, pan: p % 4 === 2 ? .45 : .15 });
    if (hats && roll && ((p === 13 && bar % 2 === 0) || (p === 15 && bar % 2 === 1))) for (let k = 0; k < 4; k++) m.hat(t + k * S / 3, { gain: .07 * level * (1 + k * .25), pan: -.35 + k * .2 });
  }
}
const THEME = [[0, 'D4', 3], [3, 'F4', 3], [6, 'E4', 2], [8, 'A3', 4], [12, 'C4', 2], [14, 'D4', 2]];
function theme(start, o = {}) {
  const { gain = .12, up = 0, bright = 2800, stabs = true, bars = 1, until = 99 } = o;
  const shift = n => up ? n.replace(/\d/, d => String(Number(d) + up)) : n;
  for (let b = 0; b < bars; b++) for (const [p, n, len] of THEME) {
    const t = start + b * 2 + p * S;
    if (t - start >= until) continue;
    m.lead(t, shift(n), len * S * .9, { gain, bright });
    if (stabs && (p === 0 || p === 8)) m.stab(t, p === 0 ? ['D3', 'A3', 'F4'] : ['A2', 'E3', 'C4'], .22, { gain: gain * .85, peak: 5200 });
  }
}
const BASS = [[0, 'D1', 6], [7, 'D1', 3], [10, 'F1', 2], [12, 'C1', 4]];
const FREQ = { D1: 36.7, F1: 43.65, C1: 32.7, Bb0: 29.14, A0: 27.5, G1: 49, E1: 41.2 };
function bass(start, dur, o = {}) {
  const { gain = .52, line = BASS } = o;
  for (let b = 0; b * 2 < dur - .01; b++) for (const [p, n, len] of line) {
    const t = b * 2 + p * S;
    if (t >= dur - .05) continue;
    const l = Math.min(len * S, dur - t);
    m.sub(start + t, FREQ[n], l, { gain, slide: p === 12 ? FREQ.D1 : null });
  }
}
const type = (t, text) => m.typing(t, text.length);
const pop = t => { m.rim(t, { gain: .22, f: 1250 }); m.whoosh(t - .06, .12, { gain: .12, from: 900, to: 3000 }); };
const slam = (t, g = 1) => { m.impact(t, { gain: .55 * g, size: .6 }); m.clap(t, { gain: .4 * g }); };
const hit = t => { m.snare(t, { gain: .5, decay: .05, tone: 150 }); m.zap(t, .12, { gain: .16 }); };

// ---------------------------------------------------------------- 1. the ledge
{
  const t = at('rooftop');
  m.air(t, 3.2, { gain: .2, f: 420, rate: .22, depth: .7, fade: .5 });
  m.air(t, 3, { gain: .03, f: 3800, type: 'bp', q: .5, rate: .5 });
  m.drone(t, 'D2', 2.8, { gain: .13, a: 1.2 });
  m.siren(t + .2, 2.4, { gain: .045, rate: .45 });
  for (const b of [.25, 1.25, 2.25]) { m.kick(t + b, { gain: .5, f0: 90, f1: 40, decay: .18 }); m.kick(t + b + .22, { gain: .32, f0: 80, f1: 38, decay: .14 }); }
  for (const [d, n] of [[.5, 'A5'], [1.0, 'F5'], [1.375, 'E5'], [1.75, 'D5']]) m.bell(t + d, n, { gain: .09, decay: .7, rev: .8 });
  type(t + .35, 'LATE NOVEMBER 2026');
  pop(t + 1.35);
  m.metal(t + 2.05, { gain: .08, f: 2100, decay: .2, scrape: .6 });
  m.whoosh(t + 1.95, .45, { gain: .2, from: 500, to: 2600 });
  m.riser(t + 2.1, .9, { gain: .2 });
}
// ---------------------------------------------------------------- 2. every screen
{
  const t = at('rumor');
  const when = [0, .22, .44, .72, .97, 1.2, 1.32, 1.44, 1.5, 1.56];
  const pings = ['D5', 'F5', 'G5', 'A5', 'C6', 'D6', 'Eb6', 'F6', 'G6', 'A6'];
  m.impact(t, { gain: .6, size: .7 });
  when.forEach((w, i) => {
    m.bell(t + w, pings[i], { gain: .15, ratio: 2, index: 1.2, decay: .12, pan: (i % 2 ? .6 : -.6) });
    m.bell(t + w + .07, pings[i], { gain: .08, ratio: 2, index: 1, decay: .1, pan: (i % 2 ? .6 : -.6) });
    m.glitch(t + w, .1, { gain: .15 });
    if (i < 6) { m.stab(t + w, ['D3', 'Ab3', 'D4'], .08, { gain: .13, peak: 5200 }); m.kick(t + w, { gain: .55 }); }
  });
  for (let i = 0; i < 16; i++) m.hat(t + i * S, { gain: .05 + i * .006 });
  m.riser(t, 2.0, { gain: .22, f0: 146, f1: 1175 });
  m.siren(t, 2, { gain: .06, lo: 700, hi: 1200, rate: 1.8, pan: .6 });
  m.glitch(t + 1.75, .25, { gain: .28 });
}
// ---------------------------------------------------------------- 3. eyes
{
  const t = at('eyes');
  m.drone(t, 'D1', 1.4, { gain: .2, a: .05, cutoff: 220 });
  m.kick(t, { gain: .6, f0: 80, f1: 36 }); m.kick(t + .24, { gain: .4, f0: 70, f1: 34 });
  m.air(t, 1.5, { gain: .07, f: 2600, type: 'bp', q: 3, rate: .7 });
  m.bell(t + .02, 'D6', { gain: .07, decay: 1, rev: .9 });
  m.metal(t + .6, { gain: .14, f: 1500, decay: .3, scrape: 1 });
  m.thud(t + .62, { gain: .55, f: 50 });
  m.cymbal(t + .3, { reverse: true, dur: 1.2, gain: .3 });
}
// ---------------------------------------------------------------- 4. title
{
  const t = at('title');
  m.impact(t, { gain: .7, size: .8 });
  slam(t + .12, 1.2); m.stab(t + .12, ['D2', 'D3', 'A3', 'D4', 'F4'], .2, { gain: .27, peak: 6000, drive: 1.6 });
  slam(t + .38, 1.3); m.stab(t + .38, ['Bb1', 'Bb2', 'F3', 'D4', 'A4'], .7, { gain: .28, peak: 6500, d: .5, drive: 1.6 });
  m.sub(t + .38, 29.14, .8, { gain: .55 });
  m.cymbal(t + .12, { gain: .3 });
  m.scratch(t + .85, { moves: [[.1, 1], [.07, -1], [.07, 1], [.13, -1], [.12, 1]] });
  m.glitch(t + 1.33, .17, { gain: .26 });
}
// ---------------------------------------------------------------- 5-6. the drop: dive and run
{
  const t = at('dive'), r = at('run');
  const len = end('run') - t;
  groove(t, len);
  bass(t, len);
  theme(t, { bars: 2, gain: .115, until: len });
  m.air(t, 3.5, { gain: .16, f: 900, type: 'bp', q: .6, rate: 1.4, depth: .6, bus: 'sfx' });
  m.whoosh(t - .05, .55, { gain: .4, from: 3000, to: 300, peak: .2 });
  pop(t + .45);
  m.glitch(t + 1.28, .16, { gain: .3 });
  m.whoosh(t + 1.5, .9, { gain: .3, from: 400, to: 1800, panFrom: -.8, panTo: .8 });
  m.glitch(t + 2.75, .7, { gain: .18 });
  m.riser(t + 2.5, 1.0, { gain: .16, f0: 220, f1: 1760 });
  // run: plucked arpeggio and footfalls
  const arp = ['D5', 'A4', 'F5', 'A4', 'E5', 'A4', 'C5', 'A4'];
  for (let i = 0; i < 16; i++) m.pluck(r + i * S, arp[i % 8], { gain: .08, pan: i % 2 ? .5 : -.5 });
  for (let k = 0; k < .9; k += .2) m.tick(r + k, { gain: .16, f: 480 });
  m.whoosh(r + .9, .7, { gain: .34, from: 500, to: 3200, peak: .45 });
  m.thud(r + 1.58, { gain: .4 });
  for (let k = 1.65; k < 2; k += .12) m.tick(r + k, { gain: .16, f: 480 });
  m.zap(r + 0, .2, { gain: .12 });
}
// ---------------------------------------------------------------- 7. landing
{
  const t = at('land');
  m.whoosh(t, .27, { gain: .45, from: 3600, to: 300, peak: .8 });
  m.impact(t + .25, { gain: .9, size: .9 });
  m.metal(t + .27, { gain: .13, f: 640, decay: .5, scrape: 1.6, pan: -.3 });
  m.whoosh(t + .28, .65, { gain: .25, from: 4800, to: 1200, peak: .1 });
  for (let i = 0; i < 18; i++) m.tick(t + .3 + i * .028, { gain: .1 * (1 - i / 20), f: 3000 + (i * 977) % 3000, pan: -.5 + (i % 5) * .25 });
  m.drone(t + .5, 'D2', .9, { gain: .1, a: .3 });
  m.air(t + .3, 1.2, { gain: .05, f: 700 });
}
// ---------------------------------------------------------------- 8. the hideout (lo-fi)
{
  const t = at('den');
  m.crackle(t, 2.5, { gain: .22 });
  m.air(t, 2.5, { gain: .05, f: 240 });
  m.keys(t, ['D3', 'F3', 'A3', 'C4', 'E4'], 1.2, { gain: .1 });
  m.keys(t + 1.25, ['Bb2', 'D3', 'F3', 'A3', 'C4'], 1.2, { gain: .1 });
  for (const [d, k] of [[0, 1], [.5, 0], [.875, 1], [1.25, 1], [1.5, 0], [2.0, 1], [2.25, 0]]) k ? m.kick(t + d, { gain: .52, decay: .17 }) : m.rim(t + d, { gain: .3 });
  for (let i = 0; i < 10; i++) m.hat(t + i * .25 + (i % 2) * .035, { gain: .06 });
  m.sub(t, FREQ.D1, .9, { gain: .34, drive: 1.3 }); m.sub(t + 1.25, FREQ.Bb0, .9, { gain: .34, drive: 1.3 });
  type(t + .35, 'SEPTEMBER 2026');
  pop(t + .8);
  m.lead(t + 1.55, 'A4', .22, { gain: .05, wah: .5 }); m.lead(t + 1.85, 'D5', .4, { gain: .055, wah: .5 });
  for (let d = .2; d < 2.4; d += .55) m.metal(t + d, { gain: .015, f: 3400, decay: .08, pan: -.7 });
}
// ---------------------------------------------------------------- 9. the factor-fork
{
  const t = at('arm');
  m.drone(t, 'D2', 2.9, { gain: .1, cutoff: 300 });
  m.whoosh(t, .43, { gain: .3, from: 2400, to: 500, peak: .85 });
  m.thud(t + .42, { gain: .7, f: 90 }); m.metal(t + .42, { gain: .2, f: 330, decay: .35 });
  m.typing(t + .55, 31);
  m.metal(t + 1.1, { gain: .3, f: 1650, decay: .55, scrape: .9 }); m.whoosh(t + 1.02, .16, { gain: .35, from: 1200, to: 7000, peak: .7 });
  // the counter ticks up to 2048, faster and higher
  let d = 1.2, gap = .13, f = 900;
  while (d < 2.52) { m.tick(t + d, { gain: .13, f }); d += gap; gap = Math.max(.032, gap * .86); f *= 1.055; }
  m.bell(t + 2.55, 'D6', { gain: .22, ratio: 2, decay: .6 }); m.bell(t + 2.55, 'A6', { gain: .12, ratio: 2, decay: .6 });
  m.riser(t + 1.2, 1.8, { gain: .26, f0: 73, f1: 587 });
  for (let k = 1.3; k < 2.95; k += .19) m.zap(t + k, .13, { gain: .07 + (k - 1.3) * .05, pan: Math.sin(k * 9) * .6 });
  for (let i = 0; i < 8; i++) m.kick(t + i * .25, { gain: .22 + i * .04, decay: .12 });
  for (let i = 0; i < 12; i++) m.snare(t + 2 + (i < 4 ? i * .125 : .5 + (i - 4) * .0625), { gain: .12 + i * .028, decay: .05 });
}
// ---------------------------------------------------------------- 10. the leap (suspended)
{
  const t = at('leap');
  m.whoosh(t, .9, { gain: .4, from: 5000, to: 350, peak: .12 });
  m.choir(t, ['D3', 'A3', 'D4', 'F4'], 1.4, { gain: .16, a: .25 });
  m.choir(t + 1.5, ['Bb2', 'F3', 'D4', 'G4'], 1.2, { gain: .17, a: .3 });
  m.pad(t, ['D2', 'D3', 'A3'], 2.8, { gain: .09 });
  m.impact(t, { gain: .4, size: 1.2, crunch: .3 });
  for (const [d, n] of [[.25, 'A5'], [.5, 'D6'], [.75, 'F6'], [1.25, 'E6'], [1.75, 'D6'], [2.0, 'A5']]) m.bell(t + d, n, { gain: .06, decay: .5, rev: .8, pan: Math.sin(d * 7) * .7 });
  for (let i = 0; i < 7; i++) m.whoosh(t + .15 + i * .34, .3, { gain: .1, from: 700 + i * 120, to: 2600, panFrom: -1, panTo: 1 });
  pop(t + .85); pop(t + 1.5);
  m.cymbal(t + 1.4, { reverse: true, dur: 1.6, gain: .4 });
  m.riser(t + 1.8, 1.2, { gain: .24, f0: 196, f1: 1568 });
  for (let i = 0; i < 8; i++) m.tom(t + 2.5 + i * .0625, 220 - i * 18, { gain: .2 + i * .05, pan: -.5 + i * .14 });
}
// ---------------------------------------------------------------- 11. impact
{
  const t = at('impact');
  m.whoosh(t, .17, { gain: .5, from: 600, to: 7000, peak: .9 });
  m.impact(t + .16, { gain: 1.1, size: 1.1 });
  m.stab(t + .16, ['D2', 'A2', 'D3', 'Ab3', 'D4', 'F4'], .6, { gain: .24, peak: 7000, drive: 2, d: .3 });
  m.metal(t + .16, { gain: .3, f: 520, decay: .7, scrape: 1 });
  for (let i = 0; i < 6; i++) m.glitch(t + .18 + i * .083, .04, { gain: .3, seed: i });
  m.shatter(t + .6, { gain: .16, count: 30, spread: .4 });
}
// ---------------------------------------------------------------- 12. the split (the big drop)
{
  const t = at('split');
  m.impact(t, { gain: .8, size: 1.3 });
  m.shatter(t, { gain: .34, count: 150, spread: 2.2, seed: 9 });
  m.air(t, 2.2, { gain: .22, f: 160, rate: 3, depth: .4, bus: 'sfx' });
  groove(t + .5, 3.0, { busy: true });
  bass(t + .5, 3.0);
  theme(t + .5, { gain: .13, up: 0, bars: 2, until: 2.9 });
  theme(t + .5, { gain: .06, up: 1, bars: 2, until: 2.9, stabs: false });
  m.bell(t + .7, 'D5', { gain: .26, ratio: 2, index: 1.4, decay: .9, pan: -.5 });
  m.bell(t + 1.0, 'A5', { gain: .26, ratio: 2, index: 1.4, decay: .9, pan: .5 });
  m.typing(t + 1.0, 27);
  pop(t + 1.55); m.thud(t + 1.55, { gain: .3 });
  m.thud(t + .55, { gain: .5 });
  m.pluck(t + 2.55, 'A5', { gain: .14 }); m.pluck(t + 2.68, 'D6', { gain: .14 });
  m.choir(t + .5, ['D4', 'F4', 'A4'], 2.4, { gain: .08 });
}
// ---------------------------------------------------------------- 13. the big one
{
  const t = at('colossus');
  m.air(t, 3, { gain: .18, f: 300, rate: .3 });
  m.stab(t, ['D1', 'D2', 'A2'], 1.3, { gain: .3, cutoff: 130, peak: 1100, a: .22, d: .9, s: .7, r: .4, drive: 2.2, voices: 7, rev: .5 });
  m.stab(t + 1.5, ['Eb1', 'Eb2', 'Bb2', 'Eb3'], 1.3, { gain: .36, cutoff: 150, peak: 2100, a: .3, d: 1, s: .75, r: .2, drive: 2.4, voices: 7, rev: .5 });
  m.choir(t + .6, ['D2', 'A2', 'Eb3'], 2.2, { gain: .2, a: 1.2, r: .3 });
  m.impact(t, { gain: .4, size: 1.3, crunch: .25 }); m.impact(t + 1.5, { gain: .6, size: 1.4, crunch: .35 });
  for (const d of [.4, 1.1, 2.1, 2.55]) m.metal(t + d, { gain: .08, f: 140, decay: .8, pan: d > 1.5 ? .6 : -.6 });
  type(t + 1.35, 'RSA-2048  //  617 DIGITS');
  pop(t + 1.95);
}
// ---------------------------------------------------------------- 14. tink
{
  const t = at('tink');
  // the run-up: all drums, then nothing at all
  for (let i = 0; i < 7; i++) { m.tom(t + i * .125, 100 + i * 14, { gain: .3 + i * .05 }); m.hat(t + i * .125 + .062, { gain: .14 }); }
  m.riser(t, .88, { gain: .3, f0: 147, f1: 1175 });
  m.whoosh(t + .5, .4, { gain: .45, from: 500, to: 4000, peak: .85 });
  m.metal(t + .9, { gain: .3, f: 2960, decay: .22, ratios: [1, 2.02], rev: .7, pan: .1 });
  // the freeze, the break
  m.metal(t + 1.27, { gain: .3, f: 760, decay: .2, scrape: 1.4 });
  m.scratch(t + 1.27, { gain: .3, moves: [[.12, 1], [.3, -1]] });
  m.lead(t + 1.38, 'A5', .1, { gain: .07, vib: .02 });
  m.whoosh(t + 1.35, .75, { gain: .26, from: 2600, to: 350, peak: .4, panFrom: .6, panTo: -.6 });
  for (let i = 0; i < 12; i++) m.bell(t + 1.4 + i * .058, 1500 * Math.pow(.93, i), { gain: .05, ratio: 1, index: .2, decay: .07, rev: .3, echo: 0 });
  m.impact(t + 2.12, { gain: .75, size: .55, crunch: .5 });
  m.thud(t + 2.14, { gain: .6 });
}
// ---------------------------------------------------------------- 15. still standing
{
  const t = at('standing');
  m.air(t, 2, { gain: .035, f: 350 });
  m.metal(t + .22, { gain: .18, f: 2300, decay: .12, pan: .6 });
  m.metal(t + .34, { gain: .08, f: 2300, decay: .08, pan: .65 });
  slam(t + .53, 1.2);
  m.metal(t + .53, { gain: .1, f: 190, decay: .4 });
  m.lead(t + .85, 'F3', .26, { gain: .09, wah: .6, bright: 1300, echo: 0 });
  m.lead(t + 1.15, 'E3', .26, { gain: .09, wah: .6, bright: 1200, echo: 0 });
  m.lead(t + 1.45, 'Eb3', .5, { gain: .1, wah: .75, bright: 1100, echo: 0, vib: .025 });
  pop(t + 1.05);
  m.tick(t + 1.22, { gain: .2, f: 700 });
}
// ---------------------------------------------------------------- 16. the new lock
{
  const t = at('lattice');
  m.pad(t, ['D3', 'A3', 'E4', 'F#4'], 1.4, { gain: .1, cutoff: 1700 });
  m.pad(t + 1.5, ['G2', 'D3', 'B3', 'F#4'], 1.4, { gain: .1, cutoff: 2000 });
  const arp = ['D5', 'A5', 'E5', 'F#5', 'B5', 'F#5', 'E5', 'A5'];
  for (let i = 0; i < 16; i++) m.bell(t + i * .125, arp[i % 8], { gain: .055 + i * .002, ratio: 3, index: 1.4, decay: .35, pan: Math.sin(i) * .7, rev: .6, echo: .35 });
  m.sub(t, FREQ.D1, 1.4, { gain: .26, drive: 1 }); m.sub(t + 1.5, FREQ.G1, 1.4, { gain: .22, drive: 1 });
  for (let k = .1; k < 1.45; k += .33) m.tick(t + k, { gain: .12, f: 600, pan: -.4 });
  type(t + .3, 'THE NEW POST-QUANTUM LOCKS');
  pop(t + .9);
  m.cymbal(t + 1.05, { reverse: true, dur: 1.0, gain: .2 });
  for (const n of ['D5', 'A5', 'D6', 'F#6']) m.bell(t + 2.05, n, { gain: .16, ratio: 2, index: 1, decay: 1.4, rev: .9 });
  m.impact(t + 2.05, { gain: .35, size: 1, crunch: .2 });
  m.whoosh(t + 2.05, .9, { gain: .25, from: 600, to: 6000, peak: .2 });
}
// ---------------------------------------------------------------- 17. out to the galaxy
{
  const t = at('galactic');
  m.pad(t, ['D2', 'A2', 'F#3', 'E4'], 2.0, { gain: .13, cutoff: 900, a: .3 });
  m.pad(t + 2.0, ['Bb1', 'F2', 'D3', 'A3', 'E4'], 1.9, { gain: .15, cutoff: 1500, a: .5 });
  m.choir(t + 1.0, ['D4', 'A4', 'E5'], 2.6, { gain: .13, a: 1.4 });
  m.sub(t, FREQ.D1, 2, { gain: .3, drive: 1 }); m.sub(t + 2, FREQ.Bb0, 1.9, { gain: .36, drive: 1 });
  // the crack: dry snaps racing away, each farther off than the last
  let d = .1, gap = .17;
  while (d < 3.2) {
    m.zap(t + d, .1, { gain: .14 * (1 - d / 5), f: 300 + (d * 733) % 500, pan: Math.sin(d * 5) * .8 });
    m.tick(t + d, { gain: .12 * (1 - d / 4), f: 4200 });
    d += gap; gap = Math.max(.055, gap * .94);
  }
  m.whoosh(t + .2, 3.0, { gain: .24, from: 2800, to: 120, peak: .45, rev: .6 });
  [['A5', 1.5], ['F#5', 1.875], ['E5', 2.25], ['D5', 2.75], ['A4', 3.25]].forEach(([n, w]) => m.bell(t + w, n, { gain: .1, decay: 1, rev: .9, echo: .45 }));
  type(t + .25, 'NOV 30  //  FOUND BY AN INTERNAL CLAUDE MODEL');
  pop(t + 1.0); pop(t + 2.3); m.impact(t + 2.3, { gain: .32, size: 1.2, crunch: .15 });
}
// ---------------------------------------------------------------- 18. not named (noir)
{
  const t = at('sealed');
  const walk = ['D2', 'F2', 'G2', 'Ab2', 'A2', 'C3'];
  walk.forEach((n, i) => m.pluck(t + i * .5, n, { gain: .3, decay: .22, cutoff: 900, echo: 0, bus: 'bass' }));
  for (let i = 0; i < 6; i++) { m.hat(t + i * .5, { gain: .1, decay: .07, f: 6000 }); m.hat(t + i * .5 + .33, { gain: .06 }); if (i % 2) m.rim(t + i * .5, { gain: .35, f: 1900 }); }
  m.lead(t + .15, 'A4', .35, { gain: .075, wah: .35, bright: 1700, glide: 'Ab4' });
  m.lead(t + .65, 'D5', .22, { gain: .07, wah: .35, bright: 1700 });
  m.lead(t + 1.0, 'C5', .5, { gain: .075, wah: .35, bright: 1700, vib: .018 });
  m.drone(t, 'D2', 2.9, { gain: .08, cutoff: 260 });
  type(t + .25, 'DEC 5  //  ANTHROPIC + OPENAI');
  pop(t + .6);
  m.air(t + .8, 1.8, { gain: .06, f: 1800, type: 'bp', q: 5, rate: 6, depth: .3, bus: 'sfx' });
  slam(t + 1.8, 1.1); m.stab(t + 1.8, ['D3', 'Ab3', 'C4'], .3, { gain: .16, peak: 3600 });
  m.bell(t + 2.26, 'A6', { gain: .18, ratio: 2, index: .8, decay: .4 }); m.bell(t + 2.34, 'E7', { gain: .12, ratio: 2, index: .5, decay: .4 });
  m.glitch(t + 2.85, .15, { gain: .16 });
}
// ---------------------------------------------------------------- 19. the warning
{
  const t = at('beacon');
  m.thud(t, { gain: .6 }); m.metal(t, { gain: .16, f: 240, decay: .4 });
  m.air(t, 2, { gain: .12, f: 380 });
  m.siren(t + .1, 1.9, { gain: .07, lo: 420, hi: 640, rate: .8, pan: .4 });
  m.stab(t, ['D3', 'A3', 'D4'], .42, { gain: .19, cutoff: 400, peak: 3000, a: .05 });
  m.stab(t + .5, ['D3', 'A3', 'D4'], .2, { gain: .17, cutoff: 400, peak: 3000, a: .03 });
  m.stab(t + .75, ['F3', 'C4', 'F4', 'A4'], 1.1, { gain: .2, cutoff: 500, peak: 4200, a: .06, d: .7 });
  type(t + .2, 'DEC 2  //  NSA + CISA + ONCD');
  pop(t + .7);
  for (let i = 0; i < 8; i++) m.snare(t + 1.5 + i * .0625, { gain: .12 + i * .045, decay: .05 });
  m.cymbal(t + .9, { reverse: true, dur: 1.1, gain: .32 });
}
// ---------------------------------------------------------------- 20. rockets (full tilt)
{
  const t = at('rockets');
  m.impact(t, { gain: .6, size: .8 }); m.cymbal(t, { gain: .28 });
  // broken-beat: busier than the first drop
  for (let bar = 0; bar < 2; bar++) {
    const b = t + bar * 2;
    for (const p of [0, 3, 10, 11]) m.kick(b + p * S, { gain: .9 });
    for (const p of [4, 12]) { m.snare(b + p * S, { gain: .6 }); m.clap(b + p * S, { gain: .22 }); }
    for (const p of [7, 9, 15]) m.snare(b + p * S, { gain: .16, decay: .05 });
    for (let p = 0; p < 16; p++) m.hat(b + p * S, { gain: p % 2 ? .07 : .13 });
  }
  bass(t, 4, { line: [[0, 'D1', 3], [3, 'D1', 3], [6, 'F1', 4], [10, 'G1', 3], [13, 'A0', 3]] });
  const riff = [[0, 'D5'], [2, 'D5'], [3, 'F5'], [6, 'A5'], [8, 'G5'], [11, 'F5'], [14, 'E5']];
  for (let bar = 0; bar < 2; bar++) riff.forEach(([p, n]) => m.stab(t + bar * 2 + p * S, [n.replace('5', '4'), n], .12, { gain: .12, peak: 5200 }));
  m.air(t, 4, { gain: .2, f: 340, type: 'lp', rate: 7, depth: .35, bus: 'sfx' });
  for (let i = 0; i < 6; i++) m.whoosh(t + .1 + i * .62, .5, { gain: .16, from: 1800, to: 400, panFrom: 1, panTo: -1 });
  type(t + .2, 'WP ROCKET  //  CVE-2026-125812');
  pop(t + .6);
  m.whoosh(t + 1.33, .6, { gain: .36, from: 400, to: 3600, peak: .5 });
  m.metal(t + 1.94, { gain: .32, f: 1900, decay: .3, scrape: 1.4 });
  m.impact(t + 2.0, { gain: .85, size: .9 });
  m.shatter(t + 2.0, { gain: .2, count: 60, spread: .8, seed: 21 });
  for (let i = 0; i < 14; i++) m.pluck(t + 2.1 + i * .045, ['D6', 'F6', 'A6', 'C7'][i % 4], { gain: .04, pan: Math.sin(i * 2) * .8 });
  m.thud(t + 2.3, { gain: .45 });
  pop(t + 2.5); m.bell(t + 2.55, 'D6', { gain: .18, ratio: 2, decay: .6 }); m.bell(t + 2.65, 'F#6', { gain: .16, ratio: 2, decay: .6 });
}
// ---------------------------------------------------------------- 21. the impostor (sneaky)
{
  const t = at('impostor');
  // the line stamps forward on the beat
  for (let i = 0; i < 4; i++) { m.thud(t + i * .5, { gain: .34 }); m.metal(t + i * .5 + .01, { gain: .07, f: 420, decay: .1 }); m.air(t + i * .5, .2, { gain: .1, f: 5000, type: 'hp', fade: .04, bus: 'sfx' }); m.bell(t + i * .5 + .25, i % 2 ? 'Ab4' : 'D4', { gain: .07, ratio: 1, index: .6, decay: .1 }); }
  ['D2', 'D2', 'F2', 'Eb2', 'D2', 'Ab2', 'G2', 'D2'].forEach((n, i) => m.pluck(t + i * .25, n, { gain: .22, decay: .1, cutoff: 700, echo: 0, bus: 'bass' }));
  for (let i = 0; i < 16; i++) m.hat(t + i * .125, { gain: i % 4 === 2 ? .13 : .05 });
  type(t + .2, 'TEAMCITY  //  CVE-2026-136858');
  pop(t + .55);
  m.whoosh(t + 1.18, .55, { gain: .38, from: 3200, to: 300, peak: .85 });
  m.impact(t + 1.7, { gain: .55, size: .6 });
  m.metal(t + 1.88, { gain: .26, f: 1750, decay: .25, scrape: 1.2 });
  hit(t + 2.0);
  m.whoosh(t + 1.98, .22, { gain: .5, from: 1000, to: 6500, peak: .3 });
  m.glitch(t + 2.06, .28, { gain: .3 });
  m.stab(t + 2.08, ['D2', 'Ab2', 'D3', 'Eb3'], .55, { gain: .22, cutoff: 200, peak: 2600, drive: 2.4, detune: .04 });
  m.siren(t + 2.05, .8, { gain: .09, lo: 700, hi: 1100, rate: 3.5, pan: .5 });
  m.impact(t + 2.75, { gain: .9, size: .8 });
  m.whoosh(t + 2.78, .7, { gain: .3, from: 900, to: 4200, peak: .2, panFrom: 0, panTo: 1 });
  m.lead(t + 2.8, 'D6', .35, { gain: .05, glide: 'D4', vib: .03 });
  groove(t + 3.0, 1.0, { roll: false, kicks: [0, 3, 6] });
  bass(t + 3.0, 1.0);
  pop(t + 3.0); m.bell(t + 3.05, 'D6', { gain: .16, ratio: 2, decay: .5 }); m.bell(t + 3.15, 'A6', { gain: .14, ratio: 2, decay: .5 });
}
// ---------------------------------------------------------------- 22. August
{
  const t = at('august');
  for (let i = 0; i < 9; i++) m.rim(t + i * .25, { gain: i % 2 ? .18 : .3, f: i % 2 ? 1500 : 2100, pan: i % 2 ? .5 : -.5 });
  m.drone(t, 'Bb1', 2.15, { gain: .14, a: .6, cutoff: 300 });
  m.pad(t, ['Bb2', 'D3', 'E3'], 2.0, { gain: .07, a: 1.2, r: .2 });
  for (let k = .2; k < 2.1; k += .31) m.glitch(t + k, .09, { gain: .08 + k * .05, seed: 40 });
  m.air(t, 2.2, { gain: .1, f: 110, rate: 5, depth: .5, bus: 'sfx' });
  type(t + .15, 'VEEAM VSPC  //  CVE-2026-58072 + 58073');
  pop(t + .4); pop(t + 1.1);
  for (let k = .5; k < 1.3; k += .16) m.tick(t + k, { gain: .2, f: 420, pan: -.6 + k * .4 });
  m.whoosh(t + 1.32, .55, { gain: .28, from: 500, to: 2600 });
  m.riser(t + 1.2, 1.0, { gain: .22, f0: 117, f1: 932 });
  m.impact(t + 2.2, { gain: 1.0, size: 1 });
  m.metal(t + 2.2, { gain: .24, f: 280, decay: .6 });
  for (let i = 0; i < 9; i++) m.metal(t + 2.28 + i * .045, { gain: .1, f: 900 + i * 30, decay: .05 });
  m.pad(t + 2.25, ['D3', 'F#3', 'A3', 'D4'], 1.1, { gain: .13, a: .04, cutoff: 2600 });
  m.sub(t + 2.2, FREQ.D1, 1.0, { gain: .45 });
  m.cymbal(t + 2.2, { gain: .18 });
}
// ---------------------------------------------------------------- 23. patch tonight (warm)
{
  const t = at('billboard');
  const chords = [['Bb2', 'F3', 'A3', 'D4'], ['C3', 'G3', 'Bb3', 'E4']];
  chords.forEach((c, i) => { m.pad(t + i * 2, c, 1.85, { gain: .11, cutoff: 1900, a: .25 }); m.keys(t + i * 2, c, 1.8, { gain: .08 }); m.keys(t + i * 2 + 1.25, c.slice(1), .6, { gain: .05 }); });
  m.sub(t, FREQ.Bb0, 1.8, { gain: .38, drive: 1.2 }); m.sub(t + 2, FREQ.C1, 1.8, { gain: .38, drive: 1.2 });
  for (let bar = 0; bar < 2; bar++) {
    const b = t + bar * 2;
    for (const d of [0, .875, 1.25]) m.kick(b + d, { gain: .56, decay: .18 });
    m.rim(b + .5, { gain: .32 }); m.snare(b + 1.5, { gain: .26 });
    for (let i = 0; i < 8; i++) m.hat(b + i * .25 + (i % 2) * .03, { gain: .06 });
  }
  [[0, 'D5', .35], [.375, 'F5', .35], [.75, 'E5', .22], [1.0, 'A4', .8], [2.0, 'C5', .22], [2.25, 'D5', .35], [2.625, 'G5', .35], [3.0, 'E5', .85]].forEach(([w, n, d]) => m.lead(t + w, n, d, { gain: .075, bright: 2000 }));
  m.whoosh(t + .5, 1.9, { gain: .2, from: 350, to: 1900, panFrom: .9, panTo: -.9, peak: .55 });
  m.air(t, 4, { gain: .05, f: 5200, type: 'hp' });
  pop(t + 1.5);
  m.pluck(t + 1.9, 'A5', { gain: .09 }); m.pluck(t + 2.0, 'D6', { gain: .09 });
}
// ---------------------------------------------------------------- 24. coda
{
  const t = at('coda');
  m.air(t, 5, { gain: .15, f: 400, rate: .2, fade: .8 });
  m.siren(t + 1.4, 2.2, { gain: .022, rate: .4 });
  m.pad(t, ['D3', 'A3', 'C4', 'F4'], 2.0, { gain: .1, a: .4 });
  m.pad(t + 2.0, ['Bb2', 'F3', 'A3', 'D4'], .9, { gain: .1, a: .3 });
  m.pad(t + 2.9, ['D3', 'A3', 'D4', 'F#4', 'A4'], 1.5, { gain: .11, a: .4, r: .8, cutoff: 2200 });
  m.sub(t, FREQ.D1, 1.9, { gain: .26, drive: 1 }); m.sub(t + 2.9, FREQ.D1, 1.7, { gain: .3, drive: 1 });
  [[.25, 'D5'], [.75, 'F5'], [1.25, 'E5'], [1.75, 'A4'], [2.9, 'D5'], [3.0, 'F#5'], [3.1, 'A5']].forEach(([w, n]) => m.bell(t + w, n, { gain: .13, ratio: 1, index: 1.1, decay: 1.1, rev: .75, echo: .3 }));
  m.metal(t + 1.15, { gain: .03, f: 2100, decay: .2, scrape: .6 });
  m.thud(t + 2.45, { gain: .2 });
  m.tick(t + 3.0, { gain: .12, f: 900 });
  m.impact(t + 2.9, { gain: .25, size: 1.5, crunch: .1 });
  m.typing(t + 3.45, 27);
}

// ---------------------------------------------------------------- master
const [L, R] = m.render({ drums: .8, bass: .6, music: 1.05, sfx: .8, amb: .8 });
// clear the sub-rumble below what speakers can play
for (const ch of [L, R]) { const hp = new Biquad('hp', 31, .7); for (let i = 0; i < ch.length; i++) ch[i] = hp.run(ch[i]); }
// gentle bus compression, then a soft ceiling
let env = 0;
const atk = Math.exp(-1 / (SR * .004)), rel = Math.exp(-1 / (SR * .16));
for (let i = 0; i < L.length; i++) {
  const x = Math.max(Math.abs(L[i]), Math.abs(R[i]));
  env = x > env ? atk * env + (1 - atk) * x : rel * env + (1 - rel) * x;
  const g = env > .42 ? Math.pow(env / .42, -.55) : 1;
  const fade = Math.min(1, (DURATION - i / SR) / .5);
  L[i] = Math.tanh(L[i] * g * 1.3) * .89 * Math.max(0, fade);
  R[i] = Math.tanh(R[i] * g * 1.3) * .89 * Math.max(0, fade);
}
fs.mkdirSync(OUT, { recursive: true });
const n = Math.round(DURATION * SR);
fs.writeFileSync(path.join(OUT, 'audio.wav'), wav(L.subarray(0, n), R.subarray(0, n)));
console.log(`wrote out/audio.wav  ${(n / SR).toFixed(2)}s`);
