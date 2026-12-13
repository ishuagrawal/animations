// One continuous take (v3). The camera is a list of timed keys (position, target, vertical FOV); a key
// may be a function of the actors (tracking the runners). At build time every frame of the film is
// sampled, interpolated with a centripetal Catmull–Rom through the keys, then smoothed with a
// zero-phase Gaussian whose width adapts: wherever the view would turn faster than MAX_TURN °/s the
// local σ grows until it doesn't. Gags are framed wide enough that setup, payoff and reaction all read.
import { FPS, DUR, CUE } from './timeline.js';
import { lauren, tibo } from './leads.js';
import { lerp, clamp, smooth } from './kit.js';
import { L as LAY, M } from './layout.js';

export const MAX_TURN = 28; // °/s
// …except the ease round from the bridge broadside to the cliff stair (v5b: no whip-pans)
export function maxTurnAt(t) {
  // v5b: the bridge is a broadside truck — nothing faster than the default except the ease round to the stair
  return t > 62.2 && t < 65.2 ? 40 : MAX_TURN;
}
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const off = (a, o) => [a[0] + o[0], a[1] + o[1], a[2] + o[2]];
const A = LAY.altar.pos;
const Y = A[1];

// key: [t, pos | (w) => pos, target | (w) => target, vFOV]   (w = { L, T, mid } at that time)
const KEYS = [
  // ---- dawn: from the Spark on the far summit down to the trailhead (frame 0 is already this shot) ----
  [0.0, [2.5, 27, -38], [0, 34, 110], 40],
  [3.2, [1.4, 15, -27], [-0.5, 13, 60], 40],
  [5.6, [-0.4, 3.2, -9.0], [-1.8, 1.2, 1.2], 38],
  // ---- lauren: a MEDIUM shot of her on the rock, her bots round it basking (not a close-up) ----
  [7.8, [-1.0, 1.2, -2.1], [-2.12, 0.5, 1.1], 36],
  [10.3, [-1.15, 1.08, -1.7], [-2.1, 0.46, 1.0], 36],
  // ---- tibo: she hears him; pan right as he struts in with the box over his head; his card ----
  [12.4, [-0.6, 1.2, -2.4], [-0.8, 0.55, 1.6], 38],
  [14.8, [2.0, 1.3, -1.7], [4.4, 0.85, 3.3], 37],
  [16.6, [0.15, 1.35, -2.9], [0.6, 0.6, 2.8], 40],
  // ---- unbox: the ta-da; push in on the box for the tape and the shaking; the GONG and the pops ----
  [18.4, [0.9, 1.15, -1.5], [1.45, 0.5, 3.15], 38],
  [19.7, [1.05, 0.92, -0.6], [1.35, 0.38, 3.35], 38],
  [20.7, [0.55, 1.05, -1.35], [1.0, 0.5, 2.85], 41],
  [22.6, [0.45, 0.97, -1.15], [0.9, 0.4, 2.6], 40],
  [24.2, [0.6, 0.86, -0.6], [0.95, 0.38, 2.5], 38],
  // ---- mock: the two-shot (she cackles; the box — and its little stowaway — beside him); he doesn't flinch ----
  [25.1, [0.0, 1.15, -2.0], [0.2, 0.55, 2.8], 42],
  [26.5, [0.1, 1.0, -1.25], [0.0, 0.7, 2.6], 40],
  // ---- poteto-bot and the scrap: pan left with it behind the rock; the costume; the waddle; the walk-back ----
  [27.7, [-0.9, 1.05, -1.45], [-1.7, 0.4, 1.8], 40],
  [29.3, [-0.75, 0.78, -1.35], [-1.0, 0.3, 1.55], 38],
  [31.0, [-0.3, 0.82, -1.25], [-0.3, 0.3, 1.8], 38],
  [32.2, [0.15, 1.0, -2.7], [0.1, 0.45, 2.0], 37],
  // ---- round 1: low on the stare-down in profile; pull back as they circle; the cloud; the reveal ----
  [33.0, [0.0, 0.42, 0.45], [0.0, 0.24, 1.78], 34],
  [34.4, [0.0, 0.48, 0.3], [0.0, 0.26, 1.78], 36],
  [35.9, [0.0, 0.85, -0.9], [0.0, 0.33, 1.95], 42],
  [37.5, [0.0, 0.8, -0.75], [0.0, 0.3, 1.9], 42],
  [38.9, [0.0, 0.5, 0.45], [0.0, 0.18, 1.75], 36],
  [40.1, [0.05, 0.95, -1.5], [0.0, 0.55, 2.3], 42],
  // ---- windup (v5b): ONE locked framing from behind the start line, high enough to keep both leads, both crews
  //      and OpenClaw in frame the whole time (no tilt up to the far Spark and back down) — and it is the GO
  //      framing, so nothing shifts before the race; a barely-there push-in ----
  [41.4, [0.2, 1.85, -1.25], [0.35, 0.45, 4.1], 45],
  [43.4, [0.22, 1.84, -1.22], [0.4, 0.44, 4.15], 44.6],
  // ---- GO — "slow morning": low behind the dots at the line; she's off; he skids back to face us; claps;
  //      push in for the reset; then the rocket start and side-tracking after him up the trail ----
  [45.9, [0.25, 1.83, -1.2], [0.45, 0.43, 4.2], 44.2],
  [46.9, [0.3, 1.85, -1.1], [0.5, 0.48, 4.3], 42],
  [48.3, [0.35, 1.45, -0.2], [0.45, 0.55, 4.6], 38],
  [49.4, [0.4, 1.6, 0.6], [0.4, 0.6, 8.0], 42],
  [50.6, (w) => off(w.T, [-3.4, 1.2, -1.2]), (w) => off(w.T, [0, 0.4, 2.6]), 42],
  // ---- v5b: the bridge — ONE wide broadside from the gorge's −X side, slightly above the deck, square to the
  //      bridge: the whole span, the chasm under it and every beat of the gag in a single frame (the classic way to
  //      play a physical gag: wide, steady, uncut). The camera only TRUCKS sideways (along +Z) with the action and
  //      eases in a little for the bite; the race reads left → right. The side-tracking before it is already on
  //      this side, so it just pulls back as he runs on. ----
  [52.2, (w) => off(w.T, [-3.4, 1.3, 0.4]), (w) => off(w.T, [0.2, 0.4, 2.0]), 40],
  [53.3, [-7.0, 7.1, 44.4], [0.0, 4.5, 45.6], 42],
  [54.4, [-8.2, 7.4, 46.2], [0.0, 4.55, 46.9], 40],
  // a slow push in for the gag (same side, same height — only closer), so their faces read for the bite
  [55.8, [-7.0, 7.1, 46.3], [0.0, 4.6, 46.7], 37],
  [57.3, [-4.7, 6.5, 46.45], [0.0, 4.78, 46.55], 33],
  [58.9, [-4.6, 6.5, 46.55], [0.0, 4.78, 46.65], 33],
  [60.3, [-7.0, 6.9, 47.4], [0.0, 4.6, 47.75], 38],
  [61.4, [-8.2, 7.4, 48.1], [0.0, 4.55, 48.4], 40],
  // ---- the dots scoop him and rocket off screen-right; we stay with her gaping, then truck right after her run as
  //      the camera eases round to the cliff stair (a slow, continuous move — no whip) ----
  [62.4, [-8.2, 7.4, 49.4], [0.0, 4.6, 50.0], 41],
  [63.5, [-7.6, 7.9, 52.6], [-0.4, 5.6, 57.0], 43],
  [64.6, [-3.0, 9.2, 51.5], [-1.8, 9.6, 61.8], 46],
  [65.6, [-3.8, 12.5, 48.5], [-6.6, 14.3, 62.3], 48],
  [67.8, [-5.0, 15.5, 49.5], [-7.4, 17.0, 62.6], 48],
  [69.6, [-2.2, 27.4, 62.4], [-0.2, 25.2, 70.5], 44],
  // ---- the torii: from behind, him trudging up ahead, her arriving and flopping onto her bots; then
  //      tracking behind her as she sleeps past him; the spam; neck and neck to the top ----
  [71.4, [-1.2, 27.2, 63.5], [-1.0, 24.8, 69.5], 42],
  [72.9, [-0.8, 26.4, 66.0], [-0.3, 24.9, 71.0], 42],
  [74.0, (w) => off(w.L, [0.85, 0.85, -2.3]), (w) => off(w.L, [0.1, 0.35, 3.0]), 46],
  [75.4, (w) => off(w.mid, [-0.1, 0.72, -2.6]), (w) => off(w.mid, [0, 0.6, 3.2]), 46],
  [77.0, (w) => off(w.mid, [-0.1, 0.68, -2.5]), (w) => off(w.mid, [0, 0.62, 3.2]), 46],
  [78.4, (w) => off(w.mid, [-0.3, 1.2, -3.6]), (w) => off(w.mid, [0, 0.6, 3.4]), 44],
  // ---- the summit, the leap, the grab, the tug ----
  [79.5, [0.0, 39.25, 111.4], [0.0, 38.7, 114.6], 38],
  // ---- v5b: the tug — ONE steady, centred two-shot of the fight (the tug in profile, the crews' dust cloud beside
  //      it, the Spark between them), a touch above eye level looking slightly down, so beyond the cliff edge the
  //      frame only holds the cloud sea — and, drifting in like a cloud, the bottom of a giant plush: its butt.
  //      A barely-there push-in, nothing else moves ----
  [81.2, [-0.3, 40.05, 110.4], [-0.35, 38.75, 114.4], 45],
  [94.3, [-0.3, 39.95, 110.75], [-0.35, 38.8, 114.4], 43.5],
  // ---- the reveal: pull back and tilt up as it stands up out of the clouds, its back to them ----
  [95.2, [0.6, 38.8, 110.4], [3.0, 41.5, 126.0], 44],
  [97.6, [1.0, 38.7, 108.0], [4.0, 45.0, 130.0], 48],
  [100.0, [0.8, 38.9, 105.0], [4.6, 46.5, 132.0], 50],
  // ---- the turn: held wide; then the eyes: push in low behind the pair; glint, blink, the grin ----
  [102.6, [0.8, 38.9, 104.6], [4.7, 47.0, 132.0], 50],
  [104.2, [0.85, 38.85, 105.6], [4.7, 47.6, 132.0], 48],
  [105.7, [0.85, 38.7, 106.6], [4.8, 48.8, 132.0], 48],
  [107.1, [0.9, 38.6, 108.2], [4.8, 48.6, 132.0], 48],
  // ---- the hero shot: pull back up the summit to the whole backlit silhouette against the eclipse ----
  [110.8, [1.0, 40.4, 101.6], [4.8, 45.2, 131.0], 52],
  // ---- the theft: low behind the pair, the Spark rising into its paw in front of its chest; the drain ----
  [114.6, [-0.6, 38.8, 105.0], [0.5, 43.0, 125.0], 50],
  [117.2, [-1.8, 39.0, 111.4], [0.0, 39.1, 116.0], 40],
  // ---- the empty slam ----
  [119.4, [-0.9, 39.0, 112.4], [0.5, 38.85, 114.3], 34],
  [121.6, [-0.8, 38.95, 112.6], [0.45, 38.7, 114.3], 33],
  // ---- the gift, close and slow: her and the potato; him slumped; the offer; the button; the lights; the nod ----
  [123.2, [-0.45, 38.95, 113.35], [-1.05, 38.45, 114.8], 36],
  [124.9, [-0.12, 39.0, 112.95], [-0.32, 38.42, 114.5], 38],
  [126.9, [0.12, 39.0, 112.8], [0.12, 38.42, 114.2], 34],
  [128.2, [0.1, 38.83, 113.05], [0.15, 38.44, 114.12], 31],
  [130.0, [0.1, 38.83, 113.0], [0.15, 38.48, 114.12], 32],
  [131.8, [0.15, 38.9, 112.85], [0.15, 38.55, 114.25], 34],
  // ---- the defeat (as v2, relative to the charge) ----
  [133.6, [-0.3, 38.5, 110.8], [2.5, 42.5, 131.0], 46],
  [135.2, [-0.4, 38.55, 110.0], [3.0, 43.5, 131.0], 50],
  [137.4, [-0.5, 38.6, 109.4], [3.5, 44.0, 131.0], 54],
  [138.6, [-4.5, 39.3, 108.6], [4.6, 44.5, 133.0], 58],
  [140.4, [-7.4, 40.6, 106.6], [8.5, 43.6, 139.0], 64],
  [142.5, [-7.6, 40.7, 106.0], [8.5, 43.4, 139.0], 64],
  [145.6, [-7.8, 41.3, 104.8], [8.0, 39.5, 142.0], 62],
  [148.0, [-7.8, 42.6, 104.0], [7.0, 33.5, 148.0], 60],
  [149.6, [-7.0, 45.0, 105.5], [3.5, 39.5, 138.0], 62],
  [151.0, [-6.0, 44.0, 108.5], [1.5, 40.0, 126.0], 58],
  [152.6, [-0.2, 40.2, 111.4], [0.1, 39.4, 115.6], 40],
  [153.6, [0.9, 38.7, 112.6], [0.0, 38.85, 114.9], 33],
  [155.6, [0.85, 38.7, 112.65], [0.0, 38.85, 114.9], 33],
  // ---- sunset: they sit against the altar facing us, the sun going down over the clouds behind ----
  [157.8, [0.15, 38.7, 112.3], [0.0, 38.52, 114.6], 34],
  [160.4, [0.05, 38.64, 112.75], [0.0, 38.5, 114.5], 30],
  [162.6, [0.35, 38.68, 112.85], [0.25, 38.46, 114.5], 30],
  // ---- the glance, the lunge, the brawl — and OpenClaw's lonely wave over the edge, frame left ----
  // ---- v5c/v5d: Clawd — pull back gently as it waddles in to her feet (the wave); then ease over to HER side with it
  //      as it trots to her bots' row — her, Clawd and the whole row in one steady frame for the charge (his dots are
  //      off to the left: nothing happens there); then pull back to both of them for the payoff ----
  [163.4, [0.2, 38.74, 112.6], [0.1, 38.46, 114.55], 34],
  [164.7, [-0.08, 38.8, 112.05], [-0.12, 38.42, 114.95], 38],
  [165.7, [-0.1, 38.8, 112.05], [-0.15, 38.42, 114.95], 38],
  [167.1, [-0.7, 38.85, 113.1], [-1.6, 38.3, 116.0], 36],
  [170.1, [-0.72, 38.85, 113.18], [-1.62, 38.3, 116.0], 35],
  [171.0, [-0.2, 38.98, 111.55], [-0.25, 38.45, 115.1], 46],
  [171.7, [-0.2, 38.97, 111.6], [-0.25, 38.45, 115.1], 45.5],
  // ---- the glance, the lunge, the brawl — and OpenClaw's lonely wave over the edge, frame left ----
  // ---- v5c: Clawd — pull back gently as it waddles in (frame-left) to her feet; hold a steady wide on the pair, the
  //      crab centre front and her row of bots along the edge behind them for the charge and the spring-up ----
  [163.4, [0.2, 38.74, 112.6], [0.1, 38.46, 114.55], 34],
  [164.6, [-0.08, 38.8, 112.05], [-0.12, 38.42, 114.95], 38],
  [167.9, [0.0, 38.82, 111.98], [-0.05, 38.45, 115.0], 38.5],
  // ---- the glance, the lunge, the brawl — and OpenClaw's lonely climb over the edge, frame left ----
  [172.4, [0.0, 38.9, 112.2], [0.0, 38.7, 115.0], 36],
  [174.1, [-0.6, 39.3, 110.6], [-1.15, 38.5, 115.5], 46],
  [175.9, [-0.62, 39.3, 110.65], [-1.2, 38.5, 115.5], 45],
  [178.3, [-0.64, 39.28, 110.7], [-1.22, 38.5, 115.5], 44.5],
];

// base smoothing width by time (s): calm drifts get more, quick gags a little less
function sigmaBase(t) {
  const bump = (a, b, w) => smooth(a - w, a, t) * (1 - smooth(b, b + w, t));
  return 0.42 - 0.1 * bump(CUE.go, CUE.go + 1, 0.5) - 0.1 * bump(CUE.slamBig - 0.2, CUE.slamBig + 0.5, 0.3);
}

function catmull(p0, p1, p2, p3, u) {
  const d = (a, b) => Math.pow(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + 1e-6, 0.5);
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const t = lerp(t1, t2, u);
  const L = (a, b, ta, tb) => a.map((v, i) => ((tb - t) / (tb - ta)) * v + ((t - ta) / (tb - ta)) * b[i]);
  const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
  const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}

function gaussian(raw, sig, N) {
  const S = { p: [], t: [], fov: [] };
  for (let f = 0; f < N; f++) {
    const s = sig[f] * FPS, R = Math.ceil(s * 3);
    const acc = { p: [0, 0, 0], t: [0, 0, 0], fov: 0 }; let wsum = 0;
    for (let k = -R; k <= R; k++) {
      const j = Math.min(N - 1, Math.max(0, f + k));
      const w = Math.exp(-(k * k) / (2 * s * s));
      for (let c = 0; c < 3; c++) { acc.p[c] += raw.p[j][c] * w; acc.t[c] += raw.t[j][c] * w; }
      acc.fov += raw.fov[j] * w; wsum += w;
    }
    S.p.push(acc.p.map((v) => v / wsum)); S.t.push(acc.t.map((v) => v / wsum)); S.fov.push(acc.fov / wsum);
  }
  return S;
}
function turnRates(S, N) {
  const out = new Float64Array(N);
  let pd = null;
  for (let f = 0; f < N; f++) {
    const d = S.t[f].map((v, i) => v - S.p[f][i]); const l = Math.hypot(...d); const n = d.map((v) => v / l);
    if (pd) { const dot = clamp(n[0] * pd[0] + n[1] * pd[1] + n[2] * pd[2], -1, 1); out[f] = (Math.acos(dot) * 180) / Math.PI * FPS; }
    pd = n;
  }
  return out;
}

export function buildCamera() {
  const N = Math.round(DUR * FPS) + 1;
  const W = [];
  for (let f = 0; f < N; f++) {
    const t = f / FPS;
    const Lp = lauren(t).pose.pos, Tp = tibo(t).pose.pos;
    W.push({ L: Lp, T: Tp, mid: mid(Lp, Tp) });
  }
  const ev = (k, i, f) => (typeof k[i] === 'function' ? k[i](W[f]) : k[i]);
  const raw = { p: [], t: [], fov: [] };
  for (let f = 0; f < N; f++) {
    const t = f / FPS;
    let i = 0;
    while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
    const k1 = KEYS[i], k2 = KEYS[Math.min(i + 1, KEYS.length - 1)];
    const k0 = KEYS[Math.max(i - 1, 0)], k3 = KEYS[Math.min(i + 2, KEYS.length - 1)];
    const u = clamp((t - k1[0]) / Math.max(k2[0] - k1[0], 1e-6));
    const us = u * u * (3 - 2 * u) * 0.5 + u * 0.5;
    raw.p.push(catmull(ev(k0, 1, f), ev(k1, 1, f), ev(k2, 1, f), ev(k3, 1, f), us));
    raw.t.push(catmull(ev(k0, 2, f), ev(k1, 2, f), ev(k2, 2, f), ev(k3, 2, f), us));
    raw.fov.push(lerp(k1[3], k2[3], us));
  }
  // adaptive smoothing: widen σ locally (smoothly) wherever the turn rate exceeds MAX_TURN
  const sig = new Float64Array(N);
  for (let f = 0; f < N; f++) sig[f] = sigmaBase(f / FPS);
  let S = gaussian(raw, sig, N);
  for (let it = 0; it < 12; it++) {
    const w = turnRates(S, N);
    const need = new Float64Array(N);
    let any = false;
    for (let f = 0; f < N; f++) { const lim = maxTurnAt(f / FPS); if (w[f] > lim) { need[f] = Math.min(2.5, w[f] / lim); any = true; } }
    if (!any) break;
    // spread the need ±0.8 s with a soft kernel, then grow σ there
    const R = Math.round(0.8 * FPS);
    for (let f = 0; f < N; f++) {
      let m = 0;
      for (let k = -R; k <= R; k++) { const j = f + k; if (j < 0 || j >= N || !need[j]) continue; m = Math.max(m, need[j] * Math.exp(-(k * k) / (2 * (R / 2) ** 2))); }
      if (m > 0) sig[f] = Math.min(2.0, sig[f] * (1 + 0.35 * m));
    }
    // the width itself must change gently, or the variable-width filter makes kinks
    const sm2 = new Float64Array(N), Rs = Math.round(0.7 * FPS * 3);
    for (let f = 0; f < N; f++) { let a = 0, ws = 0; for (let k = -Rs; k <= Rs; k++) { const j = Math.min(N - 1, Math.max(0, f + k)); const w = Math.exp(-(k * k) / (2 * (0.7 * FPS) ** 2)); a += Math.max(sig[j], sigmaBase(f / FPS)) * w; ws += w; } sm2[f] = a / ws; }
    sig.set(sm2);
    S = gaussian(raw, sig, N);
  }
  return {
    at(t) {
      if (!Number.isFinite(t)) { console.warn('[camera] bad t', t, new Error().stack.split('\n').slice(1, 4).join(' | ')); t = 0; }
      const x = clamp(t * FPS, 0, N - 1), f = Math.floor(x), g = Math.min(N - 1, f + 1), u = x - f;
      const L3 = (a, b) => a.map((v, i) => lerp(v, b[i], u));
      return { p: L3(S.p[f], S.p[g]), t: L3(S.t[f], S.t[g]), fov: lerp(S.fov[f], S.fov[g], u) };
    },
    W, sig,
  };
}
