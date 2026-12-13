#!/usr/bin/env node
// audio/render.mjs — renders score + SFX into buses, masters them, writes out/soundtrack.wav (+ stems).
// Usage: node audio/render.mjs [--score path/to/score.js]   (default audio/score.js; sfx.js and cues.js are optional)
import { mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  SR, createStereo, addStereo, scaleStereo, dbToLin, freeverb, compressor, softClip, limiter,
  lufs, peakDb, truePeakDb, countClicks, writeWav,
} from './dsp.js';
import { INSTRUMENTS } from './instruments.js';

const T0 = Date.now();
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const OUT = join(ROOT, 'out');
const OUT_AUDIO = join(OUT, 'audio');
const TOTAL_SEC = 104.4;            // 103.2 s show (s16 runs to bar 43) + 1.2 s tail
const TARGET_LUFS = -14, CEIL_DBTP = -1;

const argv = process.argv.slice(2);
const argVal = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null; };
const scorePath = resolve(process.cwd(), argVal('--score') ?? join(HERE, 'score.js'));
const warnings = [];
const warn = (msg) => { warnings.push(msg); console.warn(`[render] WARN ${msg}`); };

// Optional modules: a missing or throwing module is a warning, never a failure.
async function loadOptional(path, label) {
  try {
    if (!existsSync(path)) { warn(`${label} not found (${path}); continuing without it`); return null; }
    return await import(pathToFileURL(path).href);
  } catch (e) {
    warn(`${label} failed to load: ${e.message}; continuing without it`);
    return null;
  }
}

// Timing helper from the timeline (B(bar, beat) in seconds), with a 4/4 @ 100 BPM fallback.
let B = (bar, beat = 0) => (bar * 4 + beat) * 0.6;
try {
  const tl = await import(pathToFileURL(join(ROOT, 'src', 'core', 'timeline.js')).href);
  if (typeof tl.B === 'function') B = tl.B;
} catch (e) { warn(`timeline.js not loadable (${e.message}); using fallback B()`); }

// ---------- 1. score ----------
const scoreMod = await loadOptional(scorePath, 'score');
let events = [];
if (scoreMod && typeof scoreMod.buildScore === 'function') {
  try { events = scoreMod.buildScore() ?? []; } catch (e) { warn(`buildScore() threw: ${e.message}`); }
} else if (scoreMod) warn('score module has no buildScore() export');
console.log(`[render] score: ${events.length} events from ${scorePath.replace(ROOT + '/', '')}`);

// ---------- 2. buses ----------
const music = createStereo(TOTAL_SEC);       // dry music sum
const musicSend = createStereo(TOTAL_SEC);   // reverb send sum (pre-reverb)
const sfxBus = createStereo(TOTAL_SEC);      // SFX incl. ambience (renderSfx)
const sfxSend = createStereo(TOTAL_SEC);     // light reverb send for SFX

// Music voices: render each event into a scratch buffer at t=0, then add to dry bus and send bus.
const musicKeep = createStereo(TOTAL_SEC); // events flagged keep:true (the final 'soon' note)
let scratch = { L: new Float32Array(0), R: new Float32Array(0) };
let rendered = 0, unknown = new Set();
for (const ev of events) {
  const fn = INSTRUMENTS[ev.inst];
  if (!fn) { unknown.add(ev.inst); continue; }
  const dur = ev.dur ?? 1;
  const need = Math.round((dur + 4.5) * SR);
  if (scratch.L.length < need) scratch = { L: new Float32Array(need), R: new Float32Array(need) };
  else { scratch.L.fill(0, 0, need); scratch.R.fill(0, 0, need); }
  const tmp = { L: scratch.L.subarray(0, need), R: scratch.R.subarray(0, need), sr: SR, length: need };
  fn(tmp, { t: 0, midi: ev.midi, dur, vel: ev.vel ?? 0.8, pan: ev.pan ?? 0, opts: ev.opts ?? {} });
  if (ev.keep) { addStereo(musicKeep, ev.t, tmp.L, tmp.R, 1); rendered++; continue; } // survives the blackout
  addStereo(music, ev.t, tmp.L, tmp.R, 1);
  const send = ev.send ?? 0.25;
  if (send > 0) addStereo(musicSend, ev.t, tmp.L, tmp.R, send);
  rendered++;
}
if (unknown.size) warn(`unknown instruments skipped: ${[...unknown].join(', ')}`);
console.log(`[render] music: ${rendered} notes rendered`);

// SFX: renderSfx() renders the ambience bed plus every cue (CUES) into the bus.
const sfxMod = await loadOptional(join(HERE, 'sfx.js'), 'sfx');
if (sfxMod && typeof sfxMod.renderSfx === 'function') {
  try { sfxMod.renderSfx(sfxBus); } catch (e) { warn(`renderSfx() threw: ${e.message}`); }
} else if (sfxMod) warn('sfx module has no renderSfx() export');
const cuesMod = await loadOptional(join(HERE, 'cues.js'), 'cues');
if (cuesMod && Array.isArray(cuesMod.CUES)) console.log(`[render] cues: ${cuesMod.CUES.length}`);

// ---------- 3. bus automation ----------
// Multiply a stereo buffer by a gate: ramp over `ramp` samples at each edge, zero inside [t0, t1).
function gate(st, t0, t1, rampMs = 8) {
  const r = Math.round(rampMs * SR / 1000), a = Math.round(t0 * SR);
  const b = t1 === Infinity ? st.length : Math.min(st.length, Math.round(t1 * SR));
  const lo = Math.max(0, a - r), hi = Math.min(st.length, b + r);
  for (let i = lo; i < hi; i++) {
    let g;
    if (i < a) g = 1 - (i - (a - r)) / r;
    else if (i < b) g = 0;
    else g = (i - b) / r;
    g = Math.max(0, Math.min(1, g));
    st.L[i] *= g; st.R[i] *= g;
  }
  if (t1 === Infinity) for (let i = hi; i < st.length; i++) { st.L[i] = 0; st.R[i] = 0; }
}

const musicRev = freeverb(musicSend, { room: 0.82, damp: 0.3, wet: 1, dry: 0 });
for (let i = 0; i < sfxBus.length; i++) { sfxSend.L[i] = sfxBus.L[i] * 0.12; sfxSend.R[i] = sfxBus.R[i] * 0.12; }
const sfxRevOut = freeverb(sfxSend, { room: 0.6, damp: 0.4, wet: 1, dry: 0 });
// Silent beat 24,2 -> 24,3: everything stops (dry music and the music reverb return, 8 ms ramps).
gate(music, B(24, 2), B(24, 3));
gate(musicRev, B(24, 2), B(24, 3));
// Blackout at 41,2.5: hard-cut the dry music; the reverb return keeps ringing.
gate(music, B(41, 2.5), Infinity, 2);
// ...and the reverb tail dies fast (tau 0.3 s) so it reads as a cut to black, not a wash.
{ const a = Math.round(B(41, 2.5) * SR); for (let i = a; i < musicRev.length; i++) { const g = Math.exp(-(i - a) / SR / 0.3); musicRev.L[i] *= g; musicRev.R[i] *= g; } }
// The keep bus gets its own gentle room so the last note blooms in the dark.
const keepRev = freeverb(musicKeep, { room: 0.86, damp: 0.25, wet: 0.45, dry: 1 });

// ---------- 3b. emotional contour: section gain automation on the music bus (dB, linear in dB between points) ----------
const CONTOUR = [
  [0, -4.5], [9.4, -4.5], [9.8, -2], [19.2, -2], [19.4, -3], [24.0, -3.5], [B(13, 0) - 0.05, -3.5], [B(13, 0), 0],
  [33.4, 0], [34.0, -4.5], [43.0, -4.5], [43.4, -1.5], [52.6, -1.5], [53.0, 0], [B(24, 0), 0.5],
  [62.2, 0.5], [62.6, 1.5], [76.6, 1.5], [77.2, -2.5], [86.2, -2.5], [86.6, -1], [91.0, -1], [91.4, -8],
  [B(41, 0) - 0.3, -6], [B(41, 0), -1], [102.8, -1],
];
function contourDb(t) {
  if (t <= CONTOUR[0][0]) return CONTOUR[0][1];
  for (let k = 1; k < CONTOUR.length; k++) if (t <= CONTOUR[k][0]) {
    const [t0, d0] = CONTOUR[k - 1], [t1, d1] = CONTOUR[k];
    return d0 + (d1 - d0) * ((t - t0) / Math.max(1e-6, t1 - t0));
  }
  return CONTOUR[CONTOUR.length - 1][1];
}
for (const st of [music, musicRev]) for (let i = 0; i < st.length; i++) { const g = dbToLin(contourDb(i / SR)); st.L[i] *= g; st.R[i] *= g; }

// ---------- 4. mix and master ----------
const pre = createStereo(TOTAL_SEC);
for (const src of [music, musicRev, keepRev, sfxBus, sfxRevOut]) {
  for (let i = 0; i < pre.length; i++) { pre.L[i] += src.L[i]; pre.R[i] += src.R[i]; }
}
const stemMusic = createStereo(TOTAL_SEC), stemSfx = createStereo(TOTAL_SEC);
for (let i = 0; i < pre.length; i++) {
  stemMusic.L[i] = music.L[i] + musicRev.L[i] + keepRev.L[i]; stemMusic.R[i] = music.R[i] + musicRev.R[i] + keepRev.R[i];
  stemSfx.L[i] = sfxBus.L[i] + sfxRevOut.L[i]; stemSfx.R[i] = sfxBus.R[i] + sfxRevOut.R[i];
}
const glued = softClip(compressor(pre, { threshold: -18, ratio: 2, attack: 15, release: 200, knee: 6 }), { threshold: 0.8 });

// Normalise to -14 LUFS with a -1 dB ceiling. If the limiter would pull more than 3 dB, the input is lowered
// instead (the largest gain whose limiter reduction stays <= 3 dB is used), so loudness may land below target.
const evalAt = (g, ceil = CEIL_DBTP) => {
  const scaled = scaleStereo(glued, dbToLin(g));
  const lim = limiter(scaled, { ceilingDb: ceil, lookaheadMs: 5, releaseMs: 60 });
  return { g, scaled, lim, gr: lim.maxGrDb, L: lufs(lim) };
};
let cur = evalAt(0);
let g = TARGET_LUFS - cur.L, best = null;
for (let k = 0; k < 3; k++) {                       // secant-style loudness steps while the limiter is happy
  cur = evalAt(g);
  if (cur.gr > 3) break;
  best = cur;
  if (Math.abs(TARGET_LUFS - cur.L) < 0.05) break;
  g += TARGET_LUFS - cur.L;
}
if (!best || (cur.gr > 3)) {                          // bisect for the largest gain with GR <= 3 dB
  let lo = best ? best.g : -40, hi = cur.g;
  for (let k = 0; k < 7; k++) {
    const mid = (lo + hi) / 2, e = evalAt(mid);
    if (e.gr > 3) hi = mid; else { lo = mid; best = e; }
  }
  if (!best) best = evalAt(-40);
}
best.gainDb = best.g;
let master = best.lim;
// Inter-sample check: if the true peak exceeds the ceiling, re-limit with the ceiling lowered by the overshoot.
let tp = truePeakDb(master), ceilUsed = CEIL_DBTP;
for (let k = 0; k < 4 && tp > CEIL_DBTP; k++) {
  ceilUsed -= (tp - CEIL_DBTP) + 0.05;
  master = limiter(best.scaled, { ceilingDb: ceilUsed, lookaheadMs: 5, releaseMs: 60 });
  tp = truePeakDb(master);
}
const finalLufs = lufs(master);

// ---------- 5. write ----------
mkdirSync(OUT_AUDIO, { recursive: true });
const outFile = join(OUT, 'soundtrack.wav');
writeWav(outFile, master, 24);
writeWav(join(OUT_AUDIO, 'music.wav'), stemMusic, 24);
writeWav(join(OUT_AUDIO, 'sfx.wav'), stemSfx, 24);

const clicks = countClicks(master);
const seconds = master.length / SR;
console.log(`[render] wrote ${outFile.replace(ROOT + '/', '')}  (${seconds.toFixed(2)} s, ${SR} Hz, 24-bit stereo)`);
console.log(`[render] stems: out/audio/music.wav, out/audio/sfx.wav`);
console.log(`[render] integrated loudness ${finalLufs.toFixed(2)} LUFS (target ${TARGET_LUFS})`);
console.log(`[render] sample peak ${peakDb(master).toFixed(2)} dBFS, true peak ~${tp.toFixed(2)} dBTP (ceiling ${CEIL_DBTP})`);
console.log(`[render] input gain ${best.gainDb.toFixed(2)} dB, limiter max GR ${best.lim.maxGrDb.toFixed(2)} dB, clicks ${clicks}`);
console.log(`[render] done in ${((Date.now() - T0) / 1000).toFixed(1)} s${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
