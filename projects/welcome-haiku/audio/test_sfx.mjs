// audio/test_sfx.mjs — renders (a) a demo of every recipe + every voice kind × character, and (b) the full
// renderSfx() bed. Prints terse checks: NaN/Inf, peak/RMS in dBFS, click count, cue coverage.
// Run: node audio/test_sfx.mjs
import { mkdirSync } from 'node:fs';
import { SFX, renderSfx } from './sfx.js';
import { CUES } from './cues.js';
import { createStereo, writeWav } from './sfxlib.js';
import { B, EV, BEAT } from '../src/core/timeline.js';

mkdirSync('out/audio', { recursive: true });
const db = (x) => 20 * Math.log10(Math.max(x, 1e-12));

function stats(o) {
  let peak = 0, sq = 0, n = 0, bad = 0;
  for (const ch of [o.L, o.R]) {
    for (let i = 0; i < ch.length; i++) {
      const v = ch[i];
      if (!Number.isFinite(v)) { bad++; continue; }
      const a = Math.abs(v);
      if (a > peak) peak = a;
      sq += v * v; n++;
    }
  }
  return { peak, rms: Math.sqrt(sq / Math.max(1, n)), bad };
}

// click = a sample step far above the local derivative RMS (±128-sample window) and > 0.01 absolute
function clicks(o) {
  let count = 0;
  const W = 128;
  for (const ch of [o.L, o.R]) {
    const d = new Float64Array(ch.length), cum = new Float64Array(ch.length + 1);
    for (let i = 1; i < ch.length; i++) d[i] = ch[i] - ch[i - 1];
    for (let i = 0; i < ch.length; i++) cum[i + 1] = cum[i] + d[i] * d[i];
    for (let i = W; i < ch.length - W; i++) {
      const a = Math.abs(d[i]);
      if (a < 0.01) continue;
      const r = Math.sqrt((cum[i + W + 1] - cum[i - W] - d[i] * d[i]) / (2 * W));
      if (a > 6 * r) count++;
    }
  }
  return count;
}

// ---- coverage ----------------------------------------------------------------------------------
const missing = [...new Set(CUES.map((c) => c.sfx))].filter((n) => typeof SFX[n] !== 'function');
const names = [...new Set(CUES.map((c) => c.sfx))];
const count = (n) => CUES.filter((c) => c.sfx === n).length;
console.log(`cues=${CUES.length} names=${names.length} missing=[${missing.join(',') || 'none'}]`);
console.log(`opus steps=${count('stepHeavy')} dance taps=${count('danceTap')} heartbeats=${count('heartbeat')} ` +
  `beeps=${count('beep')} zip=${count('zip')}/${count('thwip')} voices=${count('voice')}`);
const sanity = [
  ['stepHeavy last', CUES.filter((c) => c.sfx === 'stepHeavy').at(-1).t, B(5, 0.5)],
  ['danceTap last', CUES.filter((c) => c.sfx === 'danceTap').at(-1).t, B(31, 2)],
  ['heartbeat last', CUES.filter((c) => c.sfx === 'heartbeat').at(-1).t, EV.crackLight - 1.2],
];
for (const [k, a, b] of sanity) if (Math.abs(a - b) > 1e-6) console.log(`  MISMATCH ${k}: ${a} vs ${b}`);
const inSilence = CUES.filter((c) => c.sfx !== 'ambience' && c.t >= EV.silentBeat && c.t < EV.cheer);
console.log(`cues starting inside silent beat: ${inSilence.length} (their tails are gated)`);

// ---- (a) demo ----------------------------------------------------------------------------------
const CHARS = ['haiku', 'sonnet', 'opus'];
const KINDS = ['gasp', 'question', 'giggle', 'aww', 'yay', 'oof', 'hmm', 'strain', 'tada', 'wheee', 'sleepy', 'woah'];
const items = [];
for (const n of Object.keys(SFX)) if (n !== 'ambience' && n !== 'voice') items.push({ sfx: n, opts: {} });
items.push({ sfx: 'boing', opts: { small: true } }, { sfx: 'beep', opts: { quick: true } },
  { sfx: 'spinWhoosh', opts: { size: 'big' } }, { sfx: 'tagChime', opts: { who: 'sonnet' } });
for (const who of CHARS) for (const kind of KINDS) items.push({ sfx: 'voice', opts: { who, kind } });
const demoLen = items.length + 2;
const demo = createStereo(demoLen);
const lines = [], peaks = [];
items.forEach((it, i) => {
  const t = 1 + i;
  const label = it.sfx === 'voice' ? `${it.opts.who}:${it.opts.kind}` : it.sfx + (Object.keys(it.opts).length ? '*' : '');
  lines.push(`${t.toFixed(0).padStart(3)}s ${label}`);
  const solo = createStereo(1.5); SFX[it.sfx](solo, { t: 0.1, vel: 0.8, pan: 0, opts: it.opts });
  let pk = 0; for (let k = 0; k < solo.length; k++) pk = Math.max(pk, Math.abs(solo.L[k]), Math.abs(solo.R[k]));
  peaks.push([label, db(pk)]);
  SFX[it.sfx](demo, { t, vel: 0.8, pan: 0, opts: it.opts });
});
console.log("loud(>-8): " + peaks.filter(p => p[1] > -8).map(p => p[0] + " " + p[1].toFixed(0)).join(", "));
console.log("quiet(<-22): " + peaks.filter(p => p[1] < -22).map(p => p[0] + " " + p[1].toFixed(0)).join(", "));
// terse timestamp table: four columns
for (let i = 0; i < lines.length; i += 4) console.log(lines.slice(i, i + 4).map((s) => s.padEnd(22)).join(' '));
const ds = stats(demo);
console.log(`demo: ${items.length} items, ${demoLen.toFixed(1)} s, peak ${db(ds.peak).toFixed(1)} dBFS, ` +
  `rms ${db(ds.rms).toFixed(1)} dBFS, nan/inf ${ds.bad}, clicks ${clicks(demo)}`);
writeWav('out/audio/sfx_demo.wav', demo);

// ---- (b) full bed ------------------------------------------------------------------------------
const full = createStereo(102.8);
const t0 = Date.now();
renderSfx(full);
const fs = stats(full);
const fc = clicks(full);
console.log(`full: 102.8 s in ${Date.now() - t0} ms, peak ${db(fs.peak).toFixed(2)} dBFS, ` +
  `rms ${db(fs.rms).toFixed(1)} dBFS, nan/inf ${fs.bad}, clicks ${fc}`);
// ambience alone, for a level readout
const ambOnly = createStereo(102.8);
SFX.ambience(ambOnly, { t: 0, vel: 1, pan: 0, opts: {} });
const as = stats(ambOnly);
const ds2 = [0, 9.6, 30, 70, 85, 95, 98.5].map((s) => {
  const i0 = Math.round(s * 48000), i1 = Math.min(ambOnly.length, i0 + 48000);
  let q = 0;
  for (let i = i0; i < i1; i++) q += ambOnly.L[i] ** 2;
  return `${s}s:${db(Math.sqrt(q / Math.max(1, i1 - i0))).toFixed(0)}`;
});
console.log(`bed rms(dBFS) by time: ${ds2.join(' ')}  bed peak ${db(as.peak).toFixed(1)}`);
let post = 0;
for (let i = Math.round(98.9 * 48000); i < full.length; i++) post = Math.max(post, Math.abs(full.L[i]), Math.abs(full.R[i]));
console.log(`tail after 98.9 s peak ${db(post).toFixed(1)} dBFS`);
writeWav('out/audio/sfx_full.wav', full);
console.log('wrote out/audio/sfx_demo.wav, out/audio/sfx_full.wav');
