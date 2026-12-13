// THE LAST SPARK (v3, 168 s) — score + sound design. Pure-JS DSP, no samples.
//   node score.mjs          → out/audio.wav (48 kHz, 16-bit stereo, exactly DUR s) + a verification report
//   REPORT=1 node score.mjs → also the per-family level table
// Signal flow:
//   main + chip ─┬─ hall (FDN 2.0 s) ─┐
//                └───────────────────┴─ bit-crush (the reach) → LP (drain / swallow / collapse) → duck → gates ─┐
//   clear ─────── its own hall ─────────────────────────────────────────────────────── gates (cuts, suck-out) ───┼─ HP 20 Hz → fade → −16 LUFS → limiter → WAV
//   sfx ───────── short room (0.6 s) ───────────────────────── LP (collapse) → gates (silences, freeze, impact) ─┘
// Every automation time below is a CUE / SECTIONS value from src/timeline.js.
import fs from 'node:fs';
import { SR, SVF, db, todb, clamp, smooth, fdnReverb, limit, encodeWav } from './score/dsp.js';
import { arrange } from './score/arrange.js';
import { stats, lufs, integrity, clicks, onsetFn, detect, flatCues, truePeak, offsetFn, detectCut, tpEnvelope } from './score/analyze.js';
import { SECTIONS, SEC, CUE, BPM, SPB, DUR, ringAt } from './src/timeline.js';

const T0 = Date.now();
const lap = (s) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}s] ${s}`);
const { B, send, N, duck, hits, energy, sfxSpans } = arrange();
lap(`arranged (${hits.length} cue hits placed, BPM ${BPM}, ring ${ringAt(0)} lights, ${DUR} s)`);

// ---------------- gates: [from, to, fadeOut, fadeIn] per bus (gain 0 inside) ----------------
const G = {
  music: [
    [CUE.silence, CUE.blinkEye + 0.1, 0.006, 0.004],           // one second of total silence
    [CUE.emptyPress, CUE.lookPotato - 0.02, 0.3, 0.01],        // the empty press sucks the music out
  ],
  clear: [
    [CUE.silence, CUE.blinkEye - 0.01, 0.006, 0.004],
    [CUE.emptyPress, CUE.lookPotato - 0.3, 0.28, 0.01],        // the held shō is sucked out with it
  ],
  sfx: [
    [CUE.silence, CUE.blinkEye - 0.003, 0.006, 0.003],
    // (v4: the freeze and the slam are no longer hard-gated to dead air — the build rings out under a held
    // shō, and a reverse swell breathes into the boom)
  ],
};
// the shape of a closing gate: a hard cut is linear; the suck-out (fadeOut ≥ 0.2) is an accelerating inhale
const gateGain = (list, t) => {
  let g = 1;
  for (const [a, b, fo, fi] of list) {
    if (t < a || t > b) continue;
    let k = 0;
    if (t < a + fo) { const u = (t - a) / fo; k = fo >= 0.2 ? 1 - u * u * u : 1 - u; }
    if (t > b - fi) k = Math.max(k, (t - (b - fi)) / fi);
    g = Math.min(g, k);
  }
  return g;
};
// reverb tanks are emptied once each gate has closed, so nothing rings back when it reopens
const flushAt = (list) => list.map(([a, , fo]) => Math.round((a + fo) * SR)).sort((x, y) => x - y);

// ---------------- reverbs ----------------
const [hL, hR] = fdnReverb(send.hall.L, send.hall.R, { t60: 2.0, pre: 0.022, damp: 0.3, size: 1.0, lowcut: 150, flush: flushAt(G.music) });
const [cL, cR] = fdnReverb(send.clear.L, send.clear.R, { t60: 2.6, pre: 0.03, damp: 0.3, size: 1.1, lowcut: 150, flush: flushAt(G.clear) });
const [rL, rR] = fdnReverb(send.room.L, send.room.R, { t60: 0.6, pre: 0.008, damp: 0.45, size: 0.45, lowcut: 220, diffuse: 0.6, flush: flushAt(G.sfx) });
lap('reverbs');

// ---------------- music: main + chip + hall ----------------
// (v4: no bit-crush on Muse's dying music box — it just winds down)
const mL = new Float32Array(N), mR = new Float32Array(N);
for (let i = 0; i < N; i++) { mL[i] = B.main.L[i] + B.chip.L[i] + hL[i] * 0.6; mR[i] = B.main.R[i] + B.chip.R[i] + hR[i] * 0.6; }
// the boss theme's entrance: 2 beats of bit-crush on the whole band (sample-hold ÷6, 5-bit), fading out on the 2nd beat
{
  const a = Math.round(CUE.reach * SR), b = Math.round((CUE.reach + 2 * SPB) * SR), mid = Math.round((CUE.reach + SPB) * SR);
  let hl = 0, hr = 0;
  for (let i = a; i < b; i++) {
    if ((i - a) % 6 === 0) { hl = Math.round(mL[i] * 16) / 16; hr = Math.round(mR[i] * 16) / 16; }
    const w = i < mid ? smooth(0, 0.004 * SR, i - a) : 1 - (i - mid) / (b - mid);
    mL[i] = mL[i] * (1 - w) + hl * w; mR[i] = mR[i] * (1 - w) + hr * w;
  }
}
// low-pass keyframes [t, fc] interpolated in log-frequency; 18 kHz = open (transparent)
const OPEN = 18000;
const LP_MUSIC = [
  [CUE.drain, OPEN], [CUE.drain + 0.35, 700], [CUE.drain + 1.2, 5000], // the drain greys the band…
  [CUE.reset4, 5000], [CUE.reset4 + 0.2, 12000], [CUE.swallow, 12000],    // …the last light's hope…
  [CUE.swallow + 0.05, 9000], [CUE.emptyPress - 0.2, 300], [CUE.emptyPress + 0.3, 120], // …drained to the shō
  [CUE.lookPotato - 0.05, 120], [CUE.lookPotato, OPEN],
];
const lpAt = (keys, t) => {
  if (t <= keys[0][0] || t >= keys[keys.length - 1][0]) return OPEN;
  for (let k = 1; k < keys.length; k++) if (t < keys[k][0]) { const [a, fa] = keys[k - 1], [b, fb] = keys[k]; const u = smooth(a, b, t); return fa * Math.pow(fb / fa, u); }
  return OPEN;
};
// ducks under the big hits
const duckDb = (t) => {
  let g = 0;
  for (const [t0, d, a, h, r] of duck) {
    if (t < t0 - a || t > t0 + h + r * 4) continue;
    const s = t < t0 ? (t - (t0 - a)) / a : t < t0 + h ? 1 : Math.exp(-(t - t0 - h) / (r / 3));
    g += d * s;
  }
  return Math.max(-60, g);
};
function automate(L, R, lpKeys, gates, useDuck) {
  const fl = new SVF(OPEN, 0.75), fr = new SVF(OPEN, 0.75);
  let g = 1;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    if ((i & 15) === 0) {
      const fc = lpKeys ? lpAt(lpKeys, t) : OPEN; fl.set(fc, 0.75); fr.set(fc, 0.75);
      g = (useDuck ? db(duckDb(t)) : 1) * gateGain(gates, t);
    }
    // gates switch per sample inside their fades (a 6 ms cut must not step in 16-sample blocks)
    const gg = (i & 15) === 0 ? g : (gates.some(([a, b, fo, fi]) => (t >= a && t <= a + fo) || (t >= b - fi && t <= b)) ? (useDuck ? db(duckDb(t)) : 1) * gateGain(gates, t) : g);
    L[i] = (lpKeys ? fl.run(L[i]) : L[i]) * gg; R[i] = (lpKeys ? fr.run(R[i]) : R[i]) * gg;
  }
}
automate(mL, mR, LP_MUSIC, G.music, true);
// clear bus + its hall
const kL = new Float32Array(N), kR = new Float32Array(N);
for (let i = 0; i < N; i++) { kL[i] = B.clear.L[i] + cL[i] * 0.6; kR[i] = B.clear.R[i] + cR[i] * 0.6; }
automate(kL, kR, null, G.clear, false);
// sfx + room
const sL = new Float32Array(N), sR = new Float32Array(N);
const G_SFX = 0.9;
for (let i = 0; i < N; i++) { sL[i] = (B.sfx.L[i] + rL[i] * 0.5) * G_SFX; sR[i] = (B.sfx.R[i] + rR[i] * 0.5) * G_SFX; }
automate(sL, sR, null, G.sfx, false);
lap('buses + automation');

// ---------------- master ----------------
const len = Math.round(DUR * SR);
const L = new Float32Array(len), R = new Float32Array(len);
for (let i = 0; i < len; i++) { L[i] = mL[i] + kL[i] + sL[i]; R[i] = mR[i] + kR[i] + sR[i]; }
// rumble filter (2 × 12 dB/oct at 20 Hz — the omen's pressure bed sits at ~30 Hz)
for (const ch of [L, R]) for (let p = 0; p < 2; p++) { const f = new SVF(20, 0.7); for (let i = 0; i < len; i++) { f.run(ch[i]); ch[i] = f.hp; } }
// the designed silences are exact: where every bus is gated, mask the master too (after the HP, whose
// ringing would otherwise leave a 50 ms low tail), and keep them digital zero
const MASK = [[CUE.silence + 0.008, CUE.blinkEye - 0.003]];   // (v4: the freeze and the slam breathe now)
for (const [a, b] of MASK) {
  const ia = Math.round(a * SR), ib = Math.round(b * SR), f = Math.round(0.002 * SR);
  for (let i = ia; i < ib; i++) { const g = i < ia + f ? 1 - (i - ia) / f : i > ib - f ? 1 - (ib - i) / f : 0; L[i] *= g; R[i] *= g; }
}
// fade to silence from fadeOut to the end
const fadeAt = Math.round(CUE.fadeOut * SR);
for (let i = fadeAt; i < len; i++) { const u = (i - fadeAt) / (len - fadeAt); const g = Math.cos(u * Math.PI / 2) ** 2; L[i] *= g; R[i] *= g; }
// loudness: integrated −16 LUFS, then a look-ahead limiter (sample ceiling −1.5 dBFS keeps inter-sample peaks ≤ −1 dBTP)
const TARGET_LUFS = -16;
const pre = lufs(L, R);
const gNorm = db(TARGET_LUFS - pre);
for (let i = 0; i < len; i++) { L[i] *= gNorm; R[i] *= gNorm; }
const stem = (xl, xr) => { const a = new Float32Array(len), b = new Float32Array(len); for (let i = 0; i < len; i++) { a[i] = xl[i] * gNorm; b[i] = xr[i] * gNorm; } return [a, b]; };
const [musL, musR] = stem(mL.map((v, i) => v + kL[i]), mR.map((v, i) => v + kR[i]));
const [sfxL, sfxR] = stem(sL, sR);
// true-peak aware: the limiter's detector is the 4×-oversampled peak envelope (ceiling −1.3 dBTP).
// The limiter costs a little loudness, so measure after it and trim once (re-limiting from the
// pre-limiter copy) to land on the target.
const preL = Float32Array.from(L), preR = Float32Array.from(R);
let minG = limit(L, R, -1.3, { look: 0.0015, release: 0.08, peak: tpEnvelope(L, R, 0.35) });
{
  const off = TARGET_LUFS - lufs(L, R);
  if (Math.abs(off) > 0.1) {
    const k = db(off);
    for (let i = 0; i < len; i++) { L[i] = preL[i] * k; R[i] = preR[i] * k; }
    minG = limit(L, R, -1.3, { look: 0.0015, release: 0.08, peak: tpEnvelope(L, R, 0.35) });
    console.log(`loudness trim after limiting: ${off >= 0 ? '+' : ''}${off.toFixed(2)} dB`);
  }
}
{
  const g = limit.gain, blk = Math.round(0.05 * SR), ev = [];
  for (let a = 0; a < len; a += blk) { let m = 1; for (let i = a; i < Math.min(len, a + blk); i++) m = Math.min(m, g[i]); if (m < db(-1.5)) ev.push(`${(a / SR).toFixed(2)}:${(-todb(m)).toFixed(1)}`); }
  console.log(`limiter > 1.5 dB in ${ev.length} × 50 ms blocks${ev.length ? ': ' + ev.slice(0, 40).join(' ') : ''}`);
}
for (let i = 0; i < 240; i++) { L[i] *= i / 240; R[i] *= i / 240; } // 5 ms fade-in
lap(`mastered: pre-norm ${pre.toFixed(1)} LUFS, gain ${todb(gNorm).toFixed(1)} dB, limiter max GR ${(-todb(minG)).toFixed(1)} dB`);

fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/audio.wav', encodeWav(L, R));
lap(`wrote out/audio.wav (${(len / SR).toFixed(3)} s, ${len} frames)`);

// ---------------- verification (on the 16-bit file as shipped) ----------------
const wav = fs.readFileSync('out/audio.wav');
const frames = (wav.length - 44) / 4;
const WL = new Float32Array(frames), WR = new Float32Array(frames);
for (let i = 0; i < frames; i++) { WL[i] = wav.readInt16LE(44 + i * 4) / 32768; WR[i] = wav.readInt16LE(46 + i * 4) / 32768; }
const all = stats(WL, WR), integ = integrity(WL, WR), clk = clicks(WL, WR), tp = truePeak(WL, WR), LU = lufs(WL, WR);
console.log(`\nlength ${(frames / SR).toFixed(4)} s · sample peak ${all.peak.toFixed(2)} dBFS · true peak ${tp.dbtp.toFixed(2)} dBTP @ ${tp.at.toFixed(2)} s · RMS ${all.rms.toFixed(1)} dBFS · integrated ${LU.toFixed(1)} LUFS · NaN ${integ.nan} · max |Δ| ${integ.jump.toFixed(3)} @ ${integ.at.toFixed(3)} s · transient candidates ${clk.length}`);
{
  const mc = clicks(musL, musR);
  const inSfx = (t) => sfxSpans.some(([a, b]) => t >= a - 0.005 && t <= b + 0.01);
  const stray = clk.filter((t) => !inSfx(t));
  console.log(`click candidates: music stem ${mc.length}${mc.length ? ' @ ' + mc.slice(0, 30).map((t) => t.toFixed(3)).join(', ') : ''} · mix outside any SFX event ${stray.length}${stray.length ? ' @ ' + stray.slice(0, 20).map((t) => t.toFixed(3)).join(', ') : ''} (the other ${clk.length - stray.length} are the intended attacks of slams, clacks, drawers, creaks, clicks)`);
}
console.log('\nsection        start   mix RMS  peak   music RMS  sfx RMS');
SECTIONS.forEach(([t, id], k) => {
  const a = Math.round(t * SR), b = Math.round((SECTIONS[k + 1]?.[0] ?? DUR) * SR);
  const s = stats(WL, WR, a, b), m = stats(musL, musR, a, b), x = stats(sfxL, sfxR, a, b);
  console.log(`${id.padEnd(13)} ${t.toFixed(2).padStart(6)}  ${s.rms.toFixed(1).padStart(6)}  ${s.peak.toFixed(1).padStart(5)}  ${m.rms.toFixed(1).padStart(8)}  ${x.rms.toFixed(1).padStart(7)}`);
});
if (process.env.REPORT) {
  const fams = Object.keys(energy).sort();
  console.log('\nfamily dB    ' + SECTIONS.map(([, id]) => id.slice(0, 5).padStart(6)).join(''));
  for (const f of fams) console.log(f.padEnd(12) + SECTIONS.map(([t], k) => { const d = ((SECTIONS[k + 1]?.[0] ?? DUR) - t) * SR; const e = energy[f][k] / d / 2; return e > 0 ? (10 * Math.log10(e) + todb(gNorm)).toFixed(0).padStart(6) : '     ·'; }).join(''));
}
// the designed silences and cuts
{
  const win = (a, b, l = WL, r = WR) => stats(l, r, Math.round(a * SR), Math.round(b * SR)).rms;
  const ofc = offsetFn(WL, WR), ofm = offsetFn(musL, musR);
  const cuts = [['tug → reveal (music stem)', CUE.lift, ofm], ['silence (mix)', CUE.silence, ofc], ['emptyPress suck-out (music)', CUE.emptyPress + 0.25, ofm]];
  console.log('\ncuts (steepest 40 ms energy fall near the cue):');
  for (const [nm, t, of] of cuts) { const d = detectCut(of, t, 0.04, nm.startsWith('empty') ? 0.15 : 0.06); console.log(`  ${nm.padEnd(28)} cue ${t.toFixed(3)}  fall ${d.fall.toFixed(0).padStart(4)} dB @ ${d.t.toFixed(3)} (${((d.t - t) * 1000).toFixed(0)} ms)`); }
  console.log('designed silences (RMS dBFS):');
  console.log(`  total silence      [silence, blinkEye)          ${win(CUE.silence + 0.01, CUE.blinkEye - 0.005).toFixed(1)}  (glintEye ${CUE.glintEye} is seen, not heard)`);
  console.log(`  brush freeze       [freezeFrom, circle)         ${win(CUE.freezeFrom + 0.02, CUE.circle - 0.005).toFixed(1)}  (v4: a held shō under the build's tail, not dead air)`);
  console.log(`  impact breath      [slamBig+0.1, boom)          ${win(CUE.slamBig + 0.106, CUE.boom - 0.006).toFixed(1)}  (v4: a reverse swell into the boom)`);
  console.log(`  after the empty press, music stem              ${win(CUE.emptyPress + 0.35, CUE.lookPotato - 0.03, musL, musR).toFixed(1)}`);
  // the fall builds: music level in the first vs the last second of the topple
  const mus = (x, y) => win(x, y, musL, musR);
  console.log(`  the swell builds   music RMS ${mus(CUE.swellFrom, CUE.swellFrom + 1).toFixed(1)} → ${mus(CUE.shatter - 1, CUE.shatter).toFixed(1)} dBFS (swellFrom → shatter)`);
}
// onsets near every cue
const of = onsetFn(WL, WR);
// no hit by design: the cuts into silence, the glint inside the silence, the fade
const SILENT = new Set(['silence', 'glintEye', 'freezeFrom', 'splash', 'fadeOut', 'stall', 'sunGlow', 'potatoGive', 'lookAt', 'tiboLook', 'sunFull', 'aww', 'scratch', 'turnFrom', 'hearSteps', 'peek']);
const rows = flatCues(CUE).map(([name, t]) => {
  if (SILENT.has(name)) return { name, t, skip: true };
  const d = detect(of, t);
  return { name, t, d: d.t, dt: (d.t - t) * 1000, rise: d.rise, ok: d.rise >= 6 && Math.abs(d.t - t) <= 0.03 };
});
const okN = rows.filter((r) => r.ok).length, tested = rows.filter((r) => !r.skip).length;
console.log(`\nCUE vs detected onset (search −40…+60 ms; ✓ = rise ≥ 6 dB within ±30 ms): ${okN}/${tested}`);
const cell = (r) => (r.skip ? `${r.name.padEnd(14)} ${r.t.toFixed(3).padStart(7)}   (cut / silent)    ` : `${r.name.padEnd(14)} ${r.t.toFixed(3).padStart(7)} ${r.d.toFixed(3).padStart(7)} ${(r.dt >= 0 ? '+' : '') + r.dt.toFixed(0).padStart(3)}ms ${r.rise.toFixed(0).padStart(3)}dB ${r.ok ? '✓' : '·'}`);
for (let i = 0; i < rows.length; i += 3) console.log(rows.slice(i, i + 3).map(cell).join(' │ '));
const dts = rows.filter((r) => r.ok).map((r) => Math.abs(r.dt));
console.log(`mean |Δ| ${(dts.reduce((a, b) => a + b, 0) / Math.max(1, dts.length)).toFixed(1)} ms, max |Δ| ${Math.max(...dts).toFixed(1)} ms`);
const miss = rows.filter((r) => !r.skip && !r.ok);
if (miss.length) console.log('misses: ' + miss.map((r) => `${r.name}@${r.t} (${r.dt.toFixed(0)}ms, ${r.rise.toFixed(0)}dB)`).join(', '));
lap('done');
