// audio/test_instruments.mjs — renders every voice in a short phrase to out/audio/instruments_demo.wav
// and checks each one: NaN/Inf, peak, RMS, clicks, energy above 8 kHz, and onset timing.
// Run: node audio/test_instruments.mjs
import { mkdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SR, createStereo, addStereo, writeWav, peakDb, rmsDb, countClicks, makeBiquad } from './dsp.js';
import { INSTRUMENTS } from './instruments.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'out', 'audio');
mkdirSync(OUT_DIR, { recursive: true });

const F = ['F4', 'A4', 'C5', 'F5'];
const seq = (notes, step, dur, extra = {}) => notes.map((midi, i) => ({ t: i * step, midi, dur, vel: 0.8, ...extra }));
const chord = (notes, t, dur, vel = 0.7) => notes.map((midi) => ({ t, midi, dur, vel }));
const hitsAt = (times, dur, vel) => times.map((t) => ({ t, midi: 60, dur, vel }));

// midi numbers: F3=53 A3=57 C4=60 F4=65 A4=69 C5=72 F5=77 ; C3=48 G3=55 E4=64 G4=67 C5=72 ; F2=41 C3=48 A2=45
const CASES = [
  { name: 'musicbox', hits: seq([65, 69, 72, 77], 0.5, 0.45) },
  { name: 'celesta', hits: seq([65, 69, 72, 77], 0.5, 0.45) },
  { name: 'glock', hits: seq([65, 69, 72, 77], 0.5, 0.45) },
  { name: 'marimba', hits: seq([65, 69, 72, 77], 0.5, 0.45) },
  { name: 'uke', hits: seq([65, 69, 72, 77], 0.5, 0.45) },
  { name: 'uke-mute', hits: seq([65, 69, 72, 77], 0.4, 0.2, { opts: { mute: true } }) },
  { name: 'harp', hits: seq([65, 69, 72, 77], 0.5, 0.45) },
  { name: 'pizz', hits: seq([65, 69, 72, 77], 0.5, 0.3) },
  { name: 'pad', hits: [...chord([53, 57, 60, 65], 0, 1.5), ...chord([60, 64, 67, 72], 1.8, 1.5)] },
  { name: 'choir', hits: [...chord([53, 57, 60, 65], 0, 1.5), ...chord([60, 64, 67, 72], 1.8, 1.5)] },
  { name: 'flute', hits: seq([65, 69, 72, 77], 0.6, 0.5) },
  { name: 'whistle', hits: [{ t: 0, midi: 77, dur: 0.45, vel: 0.8, opts: { glideFrom: 72 } }, ...seq([72, 69], 0.5, 0.45).map((h) => ({ ...h, t: h.t + 0.6 }))] },
  { name: 'bass', hits: seq([41, 48, 41, 45], 0.5, 0.45) },
  { name: 'fmbell', hits: seq([65, 69, 72, 77], 0.5, 0.45) },
  { name: 'shimmer', hits: seq([65, 69, 72], 0.7, 0.6) },
  { name: 'kick', hits: hitsAt([0, 0.5, 1.0, 1.5], 0.3, 0.9) },
  { name: 'brush', hits: [{ t: 0, midi: 60, dur: 0.5, vel: 0.8 }, { t: 0.7, midi: 60, dur: 0.5, vel: 0.8 }] },
  { name: 'clap', hits: hitsAt([0, 0.5, 1.0, 1.5], 0.3, 0.8) },
  { name: 'snap', hits: hitsAt([0, 0.4, 0.8], 0.1, 0.8) },
  { name: 'shaker', hits: hitsAt([0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4], 0.1, 0.6) },
  { name: 'tambourine', hits: hitsAt([0, 0.4, 0.8, 1.2], 0.3, 0.8) },
];
const TONAL = new Set(['musicbox', 'celesta', 'glock', 'marimba', 'uke', 'uke-mute', 'harp', 'pizz', 'pad', 'choir', 'flute', 'whistle', 'bass', 'fmbell', 'shimmer']);

let total = 0;
const slots = CASES.map((c) => {
  const end = Math.max(...c.hits.map((h) => h.t + h.dur)) + 2.4;
  total += end + 0.6;
  return end;
});
const demoLen = total + 0.5;
const master = createStereo(demoLen);
const rows = [], table = [];
let cursor = 0.25;

CASES.forEach((c, ci) => {
  const slotLen = slots[ci];
  const iso = createStereo(slotLen);
  const label = c.name;
  for (const h of c.hits) {
    const fn = INSTRUMENTS[c.name.replace(/-mute$/, '')];
    fn(iso, { t: h.t, midi: h.midi, dur: h.dur, vel: h.vel, pan: 0, opts: h.opts ?? c.hits[0].opts ?? {} });
  }
  let nan = 0;
  for (const ch of [iso.L, iso.R]) for (let i = 0; i < ch.length; i++) if (!Number.isFinite(ch[i])) nan++;
  const d0 = c.hits[0].dur, w0 = Math.round((c.hits[0].t + 0.4 * d0) * SR), w1 = Math.min(iso.length, Math.round((c.hits[0].t + 0.9 * d0) * SR));
  const note = { L: iso.L.subarray(w0, w1), R: iso.R.subarray(w0, w1), sr: SR, length: w1 - w0 };
  const peak = peakDb(iso), rms = rmsDb(note);
  const clicks = countClicks(iso);
  const hfBuf = { L: new Float32Array(iso.length), R: new Float32Array(iso.length), sr: SR, length: iso.length };
  const hfL = makeBiquad('hp', 8000, 0.707), hfR = makeBiquad('hp', 8000, 0.707);
  for (let i = 0; i < iso.length; i++) { hfBuf.L[i] = hfL.process(iso.L[i]); hfBuf.R[i] = hfR.process(iso.R[i]); }
  const hfDb = rmsDb(hfBuf) - rms;
  // onset of the first hit: first sample above -54 dBFS, compared with the hit time
  const t0 = c.hits[0].t;
  let on = -1;
  for (let i = Math.round(t0 * SR); i < iso.length; i++) if (Math.abs(iso.L[i]) > 0.002 || Math.abs(iso.R[i]) > 0.002) { on = i; break; }
  const onsetMs = on < 0 ? NaN : (on / SR - t0) * 1000;
  const issues = [];
  if (nan) issues.push('NaN');
  if (!(peak < 0)) issues.push('peak');
  if (rms < -40 && !['clap','snap','shaker','kick','tambourine','uke-mute','pizz'].includes(label)) issues.push('quiet');
  if (clicks) issues.push(`clicks${clicks}`);
  const slow = ['pad', 'choir', 'shimmer', 'brush'].includes(label);
  if (!(Math.abs(onsetMs) < (slow ? 30 : 5))) issues.push('onset');
  if (TONAL.has(label) && hfDb > -25) issues.push('hf');
  table.push({ name: label, start: cursor, peak: peak.toFixed(1), rms: rms.toFixed(1), nan, clicks, hf: hfDb.toFixed(0), onset: onsetMs.toFixed(1), ok: issues.length ? issues.join(',') : 'ok' });
  addStereo(master, cursor, iso.L, iso.R, 1);
  cursor += slotLen + 0.6;
});

writeWav(join(OUT_DIR, 'instruments_demo.wav'), master, 24);
console.log('name          start(s)  fullPk rmsNote nan clk  hf>8k  onset(ms)  check');
for (const r of table) {
  console.log(`${r.name.padEnd(13)} ${r.start.toFixed(2).padStart(7)}  ${r.peak.padStart(5)} ${r.rms.padStart(6)}  ${String(r.nan).padStart(3)} ${String(r.clicks).padStart(3)}  ${r.hf.padStart(5)}  ${r.onset.padStart(8)}   ${r.ok}`);
}
const bad = table.filter((r) => r.ok !== 'ok');
console.log(`\ndemo: ${join('out', 'audio', 'instruments_demo.wav')}  ${demoLen.toFixed(1)} s  peak ${peakDb(master).toFixed(1)} dBFS  flagged ${bad.length}/${table.length}`);
