#!/usr/bin/env node
// audio/test_score.mjs — validates buildScore() against the lead sheet, prints counts, then runs audio/render.mjs.
// Usage: node audio/test_score.mjs            (exit 1 on any failed check)
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildScore, parsePitch } from './score.js';
import { INSTRUMENTS } from './instruments.js';
import { MELODIES, SECTIONS } from './leadsheet.js';
import { B, BEAT } from '../src/core/timeline.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOTAL = 102.8;
const EPS = 1e-6;
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

const ev = buildScore();
const T = (bar, beat = 0) => B(bar, beat);

// ---- 1. schema ----
for (const [i, e] of ev.entries()) {
  const bad = [];
  if (!(e.inst in INSTRUMENTS)) bad.push(`inst ${e.inst}`);
  for (const k of ['t', 'dur', 'vel', 'pan', 'send', 'midi']) if (!Number.isFinite(e[k])) bad.push(`${k} not finite`);
  if (Number.isFinite(e.midi) && (!Number.isInteger(e.midi) || e.midi < 24 || e.midi > 100)) bad.push(`midi ${e.midi}`);
  if (Number.isFinite(e.vel) && (e.vel < 0.2 || e.vel > 1)) bad.push(`vel ${e.vel.toFixed(3)}`);
  if (Number.isFinite(e.pan) && Math.abs(e.pan) > 1) bad.push(`pan ${e.pan}`);
  if (Number.isFinite(e.send) && (e.send < 0 || e.send > 1)) bad.push(`send ${e.send}`);
  if (Number.isFinite(e.dur) && e.dur <= 0) bad.push(`dur ${e.dur}`);
  if (Number.isFinite(e.t) && (e.t < 0 || e.t >= B(42, 0))) bad.push(`t ${e.t}`);
  if (typeof e.opts !== 'object' || e.opts === null) bad.push('opts');
  if (bad.length) { check(false, `event ${i} (${e.inst} @${e.t?.toFixed?.(3)}): ${bad.join(', ')}`); if (fails.length > 20) break; }
}

// ---- 2. silence windows and sustain rules ----
const S24 = [T(24, 2), T(24, 3)], S38 = [T(38, 0), T(38, 2)];
const startsIn = (w) => ev.filter((e) => e.t >= w[0] - EPS && e.t < w[1] - EPS);
check(startsIn(S24).length === 0, `starts inside 24,2-24,3: ${startsIn(S24).length}`);
check(startsIn(S38).length === 0, `starts inside 38,0-38,2: ${startsIn(S38).length}`);
const sustained24 = ev.filter((e) => e.t < S24[0] - EPS && e.t + e.dur > S24[0] + 0.001);
check(sustained24.length === 0, `notes still sounding at 24,2: ${sustained24.length}`);
const afterBlackout = ev.filter((e) => e.t > T(41, 2.5) + EPS);
check(afterBlackout.length === 1 && afterBlackout[0].inst === 'celesta' && Math.abs(afterBlackout[0].t - T(41, 3)) < 0.01,
  `events after 41,2.5 should be only 'soon' (found ${afterBlackout.length})`);

// ---- 3. hit points (exact times, un-humanized) ----
const at = (t, inst) => ev.filter((e) => Math.abs(e.t - t) < 1e-9 && (!inst || e.inst === inst));
const hits = [
  ['crack1 10,2 marimba', at(T(10, 2), 'marimba').length >= 3],
  ['crack2 11,0 marimba', at(T(11, 0), 'marimba').length >= 3],
  ['crack3 11,2 marimba', at(T(11, 2), 'marimba').length >= 3],
  ['pop 13,0 celesta', at(T(13, 0), 'celesta').length >= 1],
  ['stab 24,0 marimba', at(T(24, 0), 'marimba').length >= 3],
  ['stab 24,0 uke (strum root on the hit)', at(T(24, 0), 'uke').length >= 1 && ev.filter((e) => e.inst === 'uke' && e.t >= T(24, 0) && e.t < T(24, 0) + 0.06).length >= 4],
  ['big F 24,3 uke+glock+bass', at(T(24, 3), 'uke').length >= 1 && at(T(24, 3), 'glock').length >= 1 && at(T(24, 3), 'bass').length >= 1],
  ['flash 34,3 shimmer+chime', at(T(34, 3), 'shimmer').length >= 1 && at(T(34, 3), 'fmbell').length >= 1],
  ['crackLight 41,0 bells+shimmer', at(T(41, 0), 'fmbell').length >= 2 && at(T(41, 0), 'shimmer').length >= 2],
];
for (const [name, ok] of hits) check(ok, `hit missing: ${name}`);

// ---- 4. every melody note present on its intended instrument ----
const MEL_INST = {
  musicboxIntro: () => ['musicbox'], glockVerse: () => ['glock'], toddle: () => ['pizz'],
  haikuPop: () => ['celesta'], fluteShy: () => ['flute'], celestaShy: () => ['celesta'],
  sonnetMotif: () => ['marimba'], haikuCopy: () => ['celesta'], flagsTumble: () => ['glock'],
  droop: () => ['flute'], tada: () => ['glock'], pickup: () => ['whistle'], whistleChorus: () => ['whistle'],
  musicboxPhoto: () => ['musicbox'], harpPolaroid: () => ['harp'], endcard: () => ['whistle'],
  endcardHaikuTag: () => ['celesta'], fableBells: () => ['fmbell'], soon: () => ['celesta'],
  wiggle: (bar, beat) => (bar === 9 && beat >= 2 ? ['pizz'] : ['celesta']),
};
let melCount = 0, melMissing = [];
for (const [key, notes] of Object.entries(MELODIES)) {
  for (const [bar, beat, name] of notes) {
    melCount++;
    const midi = parsePitch(name), insts = MEL_INST[key](bar, beat);
    const hit = ev.find((e) => e.midi === midi && insts.includes(e.inst) && Math.abs(e.t - T(bar, beat)) <= 0.0055);
    if (!hit) melMissing.push(`${key} ${bar},${beat} ${name}`);
  }
}
check(melMissing.length === 0, `melody notes missing (${melMissing.length}): ${melMissing.slice(0, 5).join('; ')}`);

// ---- 5. counts ----
const perInst = {};
for (const e of ev) perInst[e.inst] = (perInst[e.inst] || 0) + 1;
const sectionOf = (t) => {
  const bar = t / (4 * BEAT);
  const s = SECTIONS.find((x) => bar >= x.from - 1e-6 && bar < x.to - 1e-6);
  return s ? s.name : 'tail';
};
const perSec = {};
for (const e of ev) { const s = sectionOf(e.t); perSec[s] = (perSec[s] || 0) + 1; }
console.log(`events ${ev.length}  melody notes ${melCount} (missing ${melMissing.length})`);
console.log('per instrument:', Object.entries(perInst).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(' '));
console.log('per section:', SECTIONS.map((s) => `${s.name}=${perSec[s.name] || 0}`).join(' '));

// ---- report and render ----
if (fails.length) {
  console.log(`FAILED ${fails.length} check(s):`);
  for (const f of fails.slice(0, 20)) console.log(`  - ${f}`);
} else {
  console.log('all score checks passed');
}
console.log('running audio/render.mjs ...');
const out = execFileSync(process.execPath, [resolve(ROOT, 'audio/render.mjs')], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
for (const line of out.split('\n')) if (/^\[render\]/.test(line) && !/score:|cues:/.test(line)) console.log(line);
if (fails.length) process.exit(1);
