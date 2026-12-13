// ACT 2 — the town. Golden hour in Lantern Square: Clawd paints lanterns for the festival (the brush
// and the pot of vermilion are the setup). One black drip; a stain spreading on the paper sky;
// a great drop gathers, and falls.
import { lerp, clamp, smooth, ease, inv, spring, wobble, hit, noise, key, rng, TAU } from '../core.js';
import { S, C } from '../timeline.js';
import { camKey, setCam, distTo, screenOf } from './common.js';
import { applyWorld, endFx, STAIN_DIR } from './state.js';
import { gait, blink } from '../chars/clawd.js';
import { bubble, iconBubble } from '../ui/overlay.js';
import { puffBurst, inkSplash } from '../kit/fx.js';
import { WIDE } from './act1_dive.js';

export const WORK = { stool: [4.75, 0, 3.5], rack: [6.2, 0, 3.0], pot: [5.8, 0.52, 4.0], crate: [5.8, 0, 4.0], impact: [-1.5, 0, 1.0], speaker: [3.0, 0, 3.7] };
const HANG = [WORK.impact[0] + STAIN_DIR[0] * 64, 2 + STAIN_DIR[1] * 64, WORK.impact[2] + STAIN_DIR[2] * 64];

// folk in the calm town: [home x, z, behaviour]
const FOLK = [
  { x: 3.0, z: 3.7, kind: 'talk' }, { x: -9, z: 6.6, kind: 'walk', dx: 9, sp: 0.07 }, { x: -7.8, z: 7.1, kind: 'walk', dx: 9, sp: 0.07, ph: 0.4 },
  { x: -3.2, z: -4.4, kind: 'hop' }, { x: 20.5, z: 0.8, kind: 'walk', dx: 3, sp: 0.09 }, { x: -11.4, z: 8.0, kind: 'idle' },
  { x: 0, z: 1.5, kind: 'circle', r: 3.6, sp: 0.5 }, { x: 0, z: 1.5, kind: 'circle', r: 3.6, sp: 0.5, ph: 0.12 },
  { x: -10.2, z: -8.6, kind: 'idle' }, { x: -16.6, z: -4.6, kind: 'idle' }, { x: 11.5, z: -8.4, kind: 'walk', dx: -4, sp: 0.06 }, { x: 26, z: 1.6, kind: 'walk', dx: -5, sp: 0.08 },
];
// where folk i stands at time t in the calm town → pose fields
export function folkCalm(i, t) {
  const f = FOLK[i], ph = f.ph || 0;
  if (f.kind === 'walk') { const u = 0.5 - 0.5 * Math.cos((t * f.sp + ph) * TAU), dir = Math.sin((t * f.sp + ph) * TAU) * Math.sign(f.dx) >= 0 ? 1 : -1; return { x: f.x + f.dx * u, y: 0, z: f.z, walk: t * 1.9 + i, lean: dir * 0.05 }; }
  if (f.kind === 'circle') { const a = (t * f.sp * 0.3 + ph) * TAU; return { x: f.x + Math.cos(a) * f.r, y: 0, z: f.z + Math.sin(a) * f.r * 0.7, walk: t * 2.6 + i, hop: Math.abs(Math.sin(t * 5 + i)) * 0.08 }; }
  if (f.kind === 'hop') return { x: f.x, y: 0, z: f.z, hop: Math.abs(Math.sin(t * 3.1)) * 0.22, arms: 0.5 + 0.5 * Math.sin(t * 3.1) };
  if (f.kind === 'talk') return { x: f.x, y: 0, z: f.z, hop: Math.abs(Math.sin(t * 4.2)) * 0.06 * smooth(C.line1 - 0.3, C.line1 + 0.3, t) * (1 - smooth(C.line1End - 1, C.line1End, t)), arms: 0.25 * smooth(C.line1, C.line1 + 0.4, t), headTilt: 0.12 };
  return { x: f.x, y: 0, z: f.z, hop: Math.abs(Math.sin(t * 1.3 + i)) * 0.03 };
}

export function initTown(ctx) {
  const T = ctx.town, cam = ctx.cam, clawd = ctx.clawd, drop = ctx.bigDrop;
  const sx = WORK.stool[0], sy = 0.64, sz = WORK.stool[2];

  // Characters and props as they are in the calm town (shared with the descent, and the page picture).
  ctx.poseTown = (t, { look = 'work' } = {}) => {
    const turn = (x, z, lim = 0.5) => clamp(Math.atan2(cam.position.x - x, cam.position.z - z), -lim, lim) * 0.85;
    ctx.folk.forEach((f, i) => { const p = folkCalm(i, t); f.pose({ ...p, ry: turn(p.x, p.z), t, blink: blink(t, i + 3) }); });
    // Clawd on the stool, dabbing vermilion onto a bare lantern
    const dab = Math.sin(t * 5.2), reach = 0.5 + 0.5 * Math.sin(t * 5.2 - 0.6), talk = smooth(C.line1 - 0.2, C.line1 + 0.4, t) * (1 - smooth(C.line1End - 0.6, C.line1End, t));
    const up = look === 'up' ? 1 : 0;
    clawd.pose({ x: sx, y: sy + Math.abs(dab) * 0.012, z: sz, ry: turn(sx, sz, 0.42), rz: -0.03 + dab * 0.012, arms: [0.1 + talk * 0.5, 0.75 + reach * 0.35], eye: { expr: talk > 0.5 ? 'happy' : 'open', dx: lerp(0.32, -0.3, talk) * (1 - up), dy: up * 0.4 + reach * 0.06, open: blink(t, 1) } });
    ctx.brush.group.rotation.z = -Math.PI / 2 + 0.25 - reach * 0.2; ctx.brush.setColor('#ee3b24'); ctx.brush.setSoak(0); ctx.brush.group.scale.setScalar(1);
    ctx.workLantern.paint.value = smooth(S.townWide - 3, S.drip + 1, t) * 0.92;
    ctx.setProps('town');
  };

  const kWide = [[S.townWide, WIDE], [S.townWide + 5.4, { p: [3.4, 3.3, 19.5], l: [3.6, 1.9, 0], fov: 27 }, ease.inOut], [S.townClose, { p: [3.5, 3.25, 19.0], l: [3.7, 1.9, 0], fov: 27 }]];
  const kClose = [[S.townClose, { p: [6.5, 2.1, 10.6], l: [5.5, 1.45, 3.2], fov: 25 }], [S.drip, { p: [6.1, 2.0, 10.0], l: [5.45, 1.42, 3.2], fov: 25 }, ease.sine]];
  const dripP = [3.6, 0, 4.9];
  const kDrip = [[S.drip, { p: [6.4, 0.9, 9.4], l: [4.3, 0.75, 3.7], fov: 28 }], [S.skyStain, { p: [6.0, 0.95, 9.0], l: [4.4, 0.95, 3.5], fov: 28 }, ease.sine]];
  const stainLook = [5.2 + STAIN_DIR[0] * 40, 1 + STAIN_DIR[1] * 40, 9 + STAIN_DIR[2] * 40];
  // low and wide behind the work spot: Clawd small at the bottom of frame, the paper sky filling the rest
  const kSky = [[S.skyStain, { p: [6.4, 0.6, 8.6], l: [5.0, 5.3, -2.4], fov: 64 }], [C.gather, { p: [6.2, 0.6, 8.8], l: [5.4, 6.5, -2.2], fov: 62 }, ease.inOut], [S.skyFall, { p: [6.0, 0.6, 9.0], l: [5.6, 7.3, -2.0], fov: 60 }, ease.sine]];
  const kFall = [[S.skyFall, { p: [-2, 4.2, 44], l: [0, 13, -4], fov: 34 }], [C.letGo + 0.5, { p: [-2, 4.2, 44], l: [0, 12, -4], fov: 34 }], [C.splash, { p: [-1.5, 4.4, 40], l: [0, 4.2, -2], fov: 32 }, ease.in2], [S.flood, { p: [-1.5, 4.6, 39], l: [0, 4, -2], fov: 32 }, ease.out]];

  // the great drop: gathers on the stain, hangs, lets go
  const dropState = t => {
    const g = smooth(C.gather - 1.6, C.letGo - 0.2, t);
    if (t < C.gather - 1.6) return null;
    if (t < C.letGo) return { pos: HANG.map((v, i) => v - STAIN_DIR[i] * g * 3.4), R: 2.6 * Math.pow(g, 0.7), neck: 0.5 + 0.45 * smooth(C.letGo - 1.4, C.letGo, t), neckLen: 3.4, toward: STAIN_DIR };
    if (t < C.splash) { const u = (t - C.letGo) / (C.splash - C.letGo), e = u * u * (0.5 + 0.5 * u), w = 1 + wobble((t - C.letGo) * 0.8, 1.7, 1.4) * 0.2; return { pos: [lerp(HANG[0] - STAIN_DIR[0] * 3.4, WORK.impact[0], e), lerp(HANG[1] - STAIN_DIR[1] * 3.4, 2.4, e), lerp(HANG[2] - STAIN_DIR[2] * 3.4, WORK.impact[2], e)], R: 2.6, neck: Math.max(0, 0.6 - (t - C.letGo) * 1.6), neckLen: 3, toward: [STAIN_DIR[0] * (1 - u), 1, STAIN_DIR[2] * (1 - u)], stretch: w, squash: 1 / Math.sqrt(w) }; }
    const k = clamp((t - C.splash) / 0.16); return k >= 1 ? null : { pos: [WORK.impact[0], 2.4 * (1 - k), WORK.impact[2]], R: 2.6, stretch: 1 - 0.85 * k, squash: 1 + 1.3 * k };
  };
  ctx.dropState = dropState;

  const shot = (start, end, fn) => ({ start, end, draw: fn });
  const base = (t, keys, opt = {}) => {
    const W = applyWorld(ctx, t);
    const ds = dropState(t); if (ds) drop.set(ds.pos, ds.R, ds); else drop.set([0, 0, 0], 0);
    let s = camKey(t, keys); const sh = hit(t, C.splash, 0.5, 0.9);
    if (opt.followDrop && ds && t > C.letGo - 0.3) { const k = smooth(C.letGo - 0.3, C.letGo + 0.3, t) * (1 - smooth(C.splash - 0.5, C.splash - 0.05, t)); s = { ...s, l: [lerp(s.l[0], ds.pos[0], k), lerp(s.l[1], ds.pos[1] - 6, k), lerp(s.l[2], ds.pos[2], k)], fov: lerp(s.fov, 44, k) }; }
    setCam(cam, s, { t, breathe: opt.breathe ?? 0.035, seed: 11, shake: [noise(t * 31, 1) * sh, noise(t * 37, 2) * sh, 0] });
    ctx.poseTown(t, opt);
    return W;
  };
  const speakerScreen = () => screenOf(cam, WORK.speaker[0], 1.25, WORK.speaker[2]);

  return [
    shot(S.townWide, S.townClose, t => {
      const W = base(t, kWide); T.fitSun([2, 0, 0], 36); endFx(ctx);
      return { scene: T.scene, camera: cam, post: { ...W.L.post, focus: distTo(cam, 4.5, 1.2, 3), aperture: lerp(4, 9, smooth(S.townWide, S.townWide + 5, t)), maxBlur: 10, ao: 1.15, aoRadius: 0.8 },
        overlay: x => { const [px, py] = speakerScreen(); bubble(x, t, px, py, { text: 'Three more lanterns, Clawd!', t0: C.line1, t1: C.line1End, w: 640 }); } };
    }),
    shot(S.townClose, S.drip, t => {
      const W = base(t, kClose, { breathe: 0.012 }); T.fitSun([5, 0, 3], 14); endFx(ctx);
      return { scene: T.scene, camera: cam, post: { ...W.L.post, focus: distTo(cam, 5.7, 1.4, 3.0), aperture: 12, maxBlur: 14, ao: 1.2, aoRadius: 0.35 } };
    }),
    shot(S.drip, S.skyStain, t => {
      const up = smooth(C.lookUp, C.lookUp + 0.5, t);
      const W = base(t, kDrip, { look: up > 0.5 ? 'up' : 'work', breathe: 0.01 }); T.fitSun([4, 0, 4], 12);
      // one fat drip from far above: a falling bead, a blot on the cobbles, a crown of tiny droplets
      const e = t - C.drip;
      if (e > -0.5 && e < 0) ctx.fx.drops.put(dripP[0], 0.1 + (-e) * 26, dripP[2], 0.09, 0.26, Math.PI, 0, [0.01, 0.01, 0.016], 1);
      if (e >= 0) { const k = 1 - Math.exp(-e * 9); ctx.blotAt(dripP[0], dripP[2], 0.34 * k + 0.05 * Math.min(1, e), 1); inkSplash(ctx.fx.drops, t, C.drip, dripP[0], 0.03, dripP[2], { n: 12, speed: 1.6, up: 1.8, g: 9, size: 0.06, dur: 0.8, seed: 5, floor: 0.0 }); } else ctx.blotAt(0, 0, 0, 0);
      // Clawd stops; looks down at it; then up
      const stop = smooth(C.drip + 0.15, C.drip + 0.5, t);
      clawd.pose({ x: sx, y: sy, z: sz, rz: -0.02 - stop * 0.05, arms: [0.1, lerp(0.9, 0.35, stop)], eye: { expr: stop > 0.5 ? 'wide' : 'open', dx: lerp(0.32, -0.42, stop) * (1 - up), dy: lerp(0, -0.35, stop) * (1 - up) + up * 0.45, open: 1 } });
      endFx(ctx);
      return { scene: T.scene, camera: cam, post: { ...W.L.post, focus: distTo(cam, lerp(dripP[0], sx, up), 0.6, lerp(dripP[2], sz, up)), aperture: 13, maxBlur: 14, ao: 1.2, aoRadius: 0.35 },
        overlay: x => { const [px, py] = screenOf(cam, sx, sy + 1.3, sz); iconBubble(x, t, px, py, '?', C.drip + 0.55, 1.5, '#16131a'); } };
    }),
    shot(S.skyStain, S.skyFall, t => {
      const W = base(t, kSky, { look: 'up', breathe: 0.02 }); T.fitSun([5, 0, 4], 16);
      clawd.pose({ x: sx, y: sy, z: sz, rz: -0.06, arms: [0.3, 0.25], eye: { expr: 'wide', dy: 0.45, dx: 0.1, open: 1 } });
      ctx.folk.forEach((f, i) => { const p = folkCalm(i, S.skyStain); f.pose({ ...p, walk: null, hop: 0, t, scared: smooth(S.skyStain + 0.3 + i * 0.1, S.skyStain + 0.8 + i * 0.1, t), headTilt: -0.2 }); });
      endFx(ctx);
      return { scene: T.scene, camera: cam, post: { ...W.L.post, focus: 40, aperture: 6, maxBlur: 12, ao: 1.1, aoRadius: 0.6 },
        overlay: x => { const [px, py] = speakerScreen(); if (px > 0 && px < 1920) bubble(x, t, px, py, { text: 'THE SKY!', t0: C.stainBig + 0.5, t1: C.gather + 1.5, shout: true, size: 60 }); } };
    }),
    shot(S.skyFall, S.flood, t => {
      const W = base(t, kFall, { look: 'up', breathe: 0.03, followDrop: true }); T.fitSun([0, 0, 0], 40);
      const run = smooth(C.letGo, C.letGo + 0.4, t);
      clawd.pose({ x: sx + run * 0.0, y: sy, z: sz, rz: -0.1 * run, arms: [0.3 + run * 1.2, 0.25 + run * 1.2], eye: { expr: 'wide', dy: 0.45, open: 1, scale: 1 + run * 0.2 } });
      ctx.folk.forEach((f, i) => { const p = folkCalm(i, S.skyStain), away = Math.sign(p.x - WORK.impact[0]) || 1, r = smooth(C.letGo + i * 0.05, C.splash, t); f.pose({ ...p, x: p.x + away * r * 5, walk: t * 3.4 + i, hop: 0, t, scared: 1, arms: 1 }); });
      // the hit: crown, shock ring of paper dust, flung droplets
      const e = t - C.splash;
      if (e >= 0) {
        inkSplash(ctx.fx.drops, t, C.splash, WORK.impact[0], 0.4, WORK.impact[2], { n: 260, speed: 17, up: 17, g: 24, size: 1.0, dur: 2.0, seed: 3, floor: -0.2 });
        // the crown: tall tongues of ink thrown up in a ring, leaning outward as they fall back
        for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, u = Math.min(1, e / 0.9), h = Math.sin(u * Math.PI) * (6.5 + (i % 4) * 1.4), r = 2.4 + e * 6.5; ctx.fx.drops.put(WORK.impact[0] + Math.cos(a) * r, h * 0.5, WORK.impact[2] + Math.sin(a) * r * 0.6, 2.0, 1.0 + h * 1.15, Math.cos(a) * 0.5 * u, 1, [0.01, 0.01, 0.016], clamp(1.15 - e / 0.9)); }
        puffBurst(ctx.fx.puffs, t, C.splash, WORK.impact[0], 0.4, WORK.impact[2], { n: 26, spread: 13, rise: 2.6, size: 2.6, dur: 1.3, seed: 9 });
      }
      endFx(ctx);
      return { scene: T.scene, camera: cam, post: { ...W.L.post, focus: 42, aperture: 3, maxBlur: 8, ao: 1.1, aoRadius: 0.9, impact: t >= C.splash && t < C.splash + 0.15 ? 1 : 0 },
        hooks: { pre: r => { if (W.inked) T.mirror(r, cam, 0.3); else T.reflect.U.uReflOn.value = 0; } } };
    }),
  ];
}
void key; void spring; void gait; void rng;
