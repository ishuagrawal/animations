// ACT 3 — the spread and the chase. Ink runs out across the square and down Lantern Street, draining
// the colour ahead of it. The paper town helps: a mural swings shut across the street like a page,
// a poster folds itself into stairs, and from the bell tower Clawd folds into a paper dart.
import * as THREE from 'three';
import { lerp, clamp, smooth, ease, inv, spring, wobble, hit, noise, key, rng, hash, TAU } from '../core.js';
import { S, C } from '../timeline.js';
import { camKey, setCam, distTo, screenOf } from './common.js';
import { applyWorld, endFx, inkFront, inkLevel } from './state.js';
import { gait } from '../chars/clawd.js';
import { iconBubble } from '../ui/overlay.js';
import { puffBurst, inkSplash, scrapBurst } from '../kit/fx.js';
import { WORK, folkCalm } from './act2_town.js';

const INKC = [0.01, 0.01, 0.016];
export const STAGE_SPOT = [-4.6, 1.1, -11.65];          // where the dart lands (stage left, on the boards)

export function initChase(ctx) {
  const T = ctx.town, cam = ctx.cam, clawd = ctx.clawd, fx = ctx.fx, dart = ctx.dart, dartRoot = ctx.dartRoot;
  const R = rng(4242);
  // ---- Clawd's path through the act (x, y, z) ----
  const landX = 9.6;
  const runPose = (t, x, y, z, e = 1, back = 0) => { const g = gait(t * 3.1, e); return { x, y: y + 0.1 + g.y, z, rz: -0.13 * e + g.rz, legs: g.legs, legRot: g.legRot, arms: [g.arms[0] + 0.3, g.arms[1] + 0.5], eye: { expr: 'wide', dx: lerp(0.35, -0.4, back), open: 1 } }; };
  // spray flicked up along an advancing ink edge: pts = [[x, z], …] sample points on the edge
  const spray = (t, pts, y = 0.25, s = 1) => { pts.forEach(([x, z], j) => { for (let k = 0; k < 2; k++) { const c = (t * 1.7 + hash(j * 7 + k * 3) + k * 0.5) % 1, h = 4 * c * (1 - c) * (0.5 + hash(j + k * 11) * 0.9) * s; fx.drops.put(x + (hash(j * 3 + k) - 0.3) * 1.4 * c * s, y + h, z + (hash(j * 5 + k) - 0.5) * 0.8, 0.16 * s, 0.34 * s, Math.PI + (hash(j) - 0.5), k, INKC, 1 - c); } }); };
  const splashFx = t => {
    const e = t - C.splash; if (e < 0 || e > 2.2) return;
    inkSplash(fx.drops, t, C.splash, WORK.impact[0], 0.4, WORK.impact[2], { n: 260, speed: 17, up: 17, g: 24, size: 1.0, dur: 2.0, seed: 3, floor: -0.2 });
    puffBurst(fx.puffs, t, C.splash, WORK.impact[0], 0.4, WORK.impact[2], { n: 26, spread: 13, rise: 2.6, size: 2.6, dur: 1.3, seed: 9 });
  };
  const faceCam = (x, z, lim = 0.5) => clamp(Math.atan2(cam.position.x - x, cam.position.z - z), -lim, lim) * 0.85;
  const hideDart = () => { dartRoot.visible = false; };
  const mirror = (W, y) => ({ pre: r => { if (W.inked) T.mirror(r, cam, y); else T.reflect.U.uReflOn.value = 0; } });
  const shot = (start, end, fn) => ({ start, end, draw: fn });

  // ---------- flood: the square goes under ----------
  const kFlood = [[S.flood, { p: [-17, 15.5, 30], l: [1.5, 0.5, -1], fov: 33 }], [S.run, { p: [-12.5, 13, 27], l: [4, 0.6, -1], fov: 33 }, ease.sine]];
  const flood = shot(S.flood, S.run, t => {
    const W = applyWorld(ctx, t); ctx.setProps('flood'); hideDart(); ctx.bigDrop.set([0, 0, 0], 0); ctx.blotAt(0, 0, 0, 0);
    setCam(cam, camKey(t, kFlood), { t, breathe: 0.05, seed: 5, shake: [noise(t * 31, 1) * hit(t, C.splash, 0.5, 1.3), noise(t * 37, 2) * hit(t, C.splash, 0.5, 1.3), 0] });
    T.fitSun([0, 0, 0], 44);
    // folk: those near the blast are flung like cut-outs; the rest run for it
    ctx.folk.forEach((f, i) => {
      const p = folkCalm(i, S.skyStain), dx = p.x - WORK.impact[0], dz = p.z - WORK.impact[2], d = Math.hypot(dx, dz) || 1, e = t - C.splash - d * 0.035;
      if (d < 11 && e > 0) {
        const vy = 9 + hash(i) * 4, vh = 7 + hash(i + 9) * 4, g = 20, T1 = 2 * vy / g, te = Math.min(e, T1), y = vy * te - 0.5 * g * te * te, r1 = te * vh, after = Math.max(0, e - T1 - 0.25);
        f.pose({ x: p.x + dx / d * (r1 + after * 6.5), y: Math.max(0, y), z: p.z + dz / d * (r1 * 0.7 + after * 4), rz: e < T1 ? te * (5 + hash(i) * 5) * (i % 2 ? 1 : -1) : 0, rx: e < T1 ? Math.sin(te * 9 + i) * 1.1 : 0, walk: after > 0 ? t * 3.6 + i : null, scared: 1, arms: 1, t });
      } else { const r = Math.max(0, t - C.letGo - i * 0.05); f.pose({ x: p.x + dx / d * r * 6, y: 0, z: p.z + dz / d * r * 3.5, walk: t * 3.6 + i, scared: 1, arms: 1, t }); }
    });
    // Clawd is blown off his stool, lands, shakes it off, sees it coming, runs
    const e = t - C.splash, T1 = 0.95, up = S.flood + 1.2, go = S.flood + 2.2;
    if (e < T1) { const u = e / T1; clawd.pose({ x: lerp(WORK.stool[0], landX, u), y: 0.64 * (1 - u) + 0.1 + Math.sin(u * Math.PI) * 2.4, z: lerp(WORK.stool[2], 2.2, u), rz: -u * TAU * 1.5, arms: [1.3, 1.3], eye: { expr: 'wide', open: 1, scale: 1.2 } }); }
    else if (t < go) { const s = spring((e - T1) * 1.6, 3, 0.4), look = smooth(up, up + 0.3, t); clawd.pose({ x: landX, y: 0.1, z: 2.2, sy: lerp(0.7, 1, s), sx: lerp(1.2, 1, s), rz: Math.sin(t * 30) * 0.05 * (1 - look), ry: faceCam(landX, 2.2), arms: [0.2 + look, 0.2 + look], eye: { expr: look > 0.5 ? 'wide' : 'hurt', dx: -0.45 * look, open: 1 } }); }
    else { const u = inv(go, S.run, t), x = lerp(landX, 16.5, ease.in2(u)); clawd.pose(runPose(t, x, 0, lerp(2.2, 1.0, u), smooth(0, 0.3, u))); }
    ctx.brush.group.rotation.z = -Math.PI / 2 + 0.5;
    splashFx(t);
    // spray along the spreading rim
    const fr = inkFront(t), ring = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; ring.push([WORK.impact[0] + Math.cos(a) * (fr + 1.5), WORK.impact[2] + Math.sin(a) * (fr + 1.5) * 0.9]); } spray(t, ring.filter(([x, z]) => z > -10 && z < 11 && Math.abs(x) < 17));
    endFx(ctx);
    return { scene: T.scene, camera: cam, hooks: mirror(W, 0.28), post: { ...W.L.post, focus: distTo(cam, 2, 0, 0), aperture: 4, maxBlur: 9, ao: 1.1, aoRadius: 0.9 } };
  });

  // ---------- run: Lantern Street, side-on ----------
  const runX = t => lerp(16.5, 37, inv(S.run, S.page, t));
  const run = shot(S.run, S.page, t => {
    const W = applyWorld(ctx, t); ctx.setProps('none'); hideDart(); ctx.folk.forEach(f => f.pose({ visible: false }));
    const x = runX(t), back = smooth(S.run + 1.6, S.run + 2.0, t) * (1 - smooth(S.run + 2.6, S.run + 3.0, t));
    setCam(cam, { p: [x - 2.4, 2.9, 21], l: [x + 0.4, 2.1, 0], fov: 27 }, { t, breathe: 0.05, seed: 9 });
    T.fitSun([x, 0, 0], 30);
    clawd.pose(runPose(t, x, 0, 1.0, 1, back));
    ctx.brush.group.rotation.z = -Math.PI / 2 + 0.6 + Math.sin(t * 19) * 0.2;
    // footfall dust and the wave's spray
    for (let k = 0; k < 14; k++) { const t0 = S.run + k * 0.33; puffBurst(fx.puffs, t, t0, runX(t0) - 0.3, 0.1, 1.2, { n: 3, spread: 0.5, rise: 0.4, size: 0.42, dur: 0.5, seed: k + 1, dir: [-0.6, 0, 0] }); }
    const ex = inkFront(t) - 1.5 + 1.2; spray(t, Array.from({ length: 9 }, (_, i) => [ex + (hash(i) - 0.5) * 1.5, -2.6 + i * 0.95]), 0.3, 1.5);
    endFx(ctx);
    return { scene: T.scene, camera: cam, hooks: mirror(W, 0.3), post: { ...W.L.post, focus: distTo(cam, x, 1, 1), aperture: 9, maxBlur: 11, ao: 1.15, aoRadius: 0.7 } };
  });

  // ---------- page: dead end; the mural swings shut ----------
  const kPage = [[S.page, { p: [45.6, 4.6, 9.8], l: [33, 2.3, -0.4], fov: 31 }], [S.stairs, { p: [44.4, 4.1, 8.8], l: [31.5, 2.5, -0.4], fov: 30 }, ease.sine]];
  const skid = S.page + 0.95, turn = S.page + 1.2;
  const page = shot(S.page, S.stairs, t => {
    const W = applyWorld(ctx, t); ctx.setProps('none'); hideDart(); ctx.folk.forEach(f => f.pose({ visible: false }));
    setCam(cam, camKey(t, kPage), { t, breathe: 0.04, seed: 13, shake: [noise(t * 33, 3) * hit(t, C.pageSlam, 0.22, 0.6), noise(t * 39, 4) * hit(t, C.pageSlam, 0.22, 0.6), 0] });
    T.fitSun([36, 0, 0], 30);
    // run in, skid at the gate, flip round
    if (t < skid) clawd.pose(runPose(t, lerp(37, 43.2, ease.out2(inv(S.page, skid, t))), 0, lerp(1.0, 1.6, inv(S.page, skid, t)), 1 - smooth(skid - 0.3, skid, t)));
    else { const fl = ease.inOut(inv(turn, turn + 0.28, t)), rel = smooth(C.pageSlam + 0.2, C.pageSlam + 0.7, t) * (1 - smooth(C.soak0 + 0.6, C.soak0 + 1.2, t)); clawd.pose({ x: 43.2 + wobble(t - skid, 4, 5) * 0.2, y: 0.1, z: 1.6, ry: Math.PI * fl + faceCam(43.2, 1.6, 0.3) * (1 - fl), rz: 0.05 * (1 - rel), arms: [0.4 - rel * 0.3, 0.4 - rel * 0.3], eye: { expr: rel > 0.5 ? 'open' : 'wide', dx: 0.4, dy: 0.1 + smooth(C.soak0 + 0.6, C.soak0 + 1.6, t) * 0.25, open: 1 } }); }
    puffBurst(fx.puffs, t, skid - 0.25, 42.6, 0.1, 1.7, { n: 7, spread: 1.2, rise: 0.5, size: 0.7, dur: 0.7, seed: 3, dir: [0.8, 0, 0] });
    // the slam: dust along the mural's foot and at the quay end; the wave breaks over the top
    for (let i = 0; i < 6; i++) puffBurst(fx.puffs, t, C.pageSlam + i * 0.012, 27.9, 0.2, -2.6 + i * 1.5, { n: 5, spread: 1.3, rise: 1.0, size: 1.1, dur: 0.85, seed: 20 + i, dir: [0.9, 0, 0] });
    scrapBurst(fx.scraps, t, C.pageSlam, 28.2, 1.5, 1, { n: 60, speed: 5, up: 4, size: 0.2, dur: 1.8, seed: 31, cols: [[0.85, 0.72, 0.52], [0.96, 0.9, 0.78], [0.2, 0.4, 0.75]], bias: [5, 0, 0], floor: 0.05 });
    inkSplash(fx.drops, t, C.pageSlam + 0.12, 27.2, 4.6, 1, { n: 70, speed: 5, up: 7, g: 18, size: 0.5, dur: 1.5, seed: 31, bias: [4, 0, 0], floor: 0 });
    inkSplash(fx.drops, t, C.pageSlam + 0.55, 27.2, 4.9, -1, { n: 40, speed: 4, up: 5, g: 18, size: 0.42, dur: 1.3, seed: 33, bias: [3, 0, 0], floor: 0 });
    endFx(ctx);
    return { scene: T.scene, camera: cam, hooks: mirror(W, 0.3), post: { ...W.L.post, focus: distTo(cam, lerp(43, 30, smooth(C.pageSwing - 0.4, C.pageSlam, t)), 2, 1), aperture: 8, maxBlur: 10, ao: 1.15, aoRadius: 0.8 },
      overlay: x => { const [px, py] = screenOf(cam, 43.2, 1.45, 1.6); iconBubble(x, t, px, py, '!', turn + 0.3, 1.0); } };
  });

  // ---------- stairs: the poster folds out; up he goes ----------
  const kStairs = [[S.stairs, { p: [37.4, 4.4, 9.6], l: [32.0, 2.0, -4.5], fov: 29 }], [C.unfold, { p: [36.8, 4.6, 9.2], l: [31.8, 2.1, -4.5], fov: 28 }, ease.sine], [S.terrace, { p: [36.0, 5.4, 9.0], l: [32.0, 2.9, -4.6], fov: 28 }, ease.sine]];
  const hopT = (C.climb1 - C.climb0) / 7;
  const stairs = shot(S.stairs, S.terrace, t => {
    const W = applyWorld(ctx, t); ctx.setProps('none'); hideDart(); ctx.folk.forEach(f => f.pose({ visible: false }));
    setCam(cam, camKey(t, kStairs), { t, breathe: 0.04, seed: 17 });
    T.fitSun([31, 0, -3], 24);
    const foot = T.stairPos(0), wait = [foot[0] - 1.9, 0, -4.2];
    if (t < C.climb0) {      // he runs back toward the alcove, then stares as the poster does its thing
      const u = ease.out2(inv(S.stairs, C.unfold + 0.2, t)), x = lerp(36.5, wait[0], u), watching = smooth(C.unfold, C.unfold + 0.3, t);
      if (u < 1) clawd.pose({ ...runPose(t, x, 0, lerp(1.2, wait[2], u), 1 - smooth(0.8, 1, u)), ry: Math.PI });
      else clawd.pose({ x: wait[0], y: 0.1 + Math.abs(Math.sin(t * 9)) * 0.05 * watching, z: wait[2], ry: faceCam(wait[0], wait[2]), arms: [0.5, 0.5], eye: { expr: 'wide', dx: 0.35, dy: 0.3, open: 1 } });
    } else {                 // hop, hop, hop
      const s = (t - C.climb0) / hopT, i = Math.min(6, Math.floor(s)), f = clamp(s - i), a = i === 0 ? [wait[0], 0, wait[2]] : T.stairPos(i - 1), b = i >= 6 ? [33.6, 3.8, -4.6] : T.stairPos(i);
      const k = ease.inOut2(f), y = lerp(a[1], b[1], k) + Math.sin(f * Math.PI) * 0.55;
      clawd.pose({ x: lerp(a[0], b[0], k), y: y + 0.1, z: lerp(a[2], b[2], k), sy: 1 + Math.sin(f * Math.PI) * 0.12 - (f < 0.12 ? 0.14 : 0), rz: -0.08, ry: faceCam(a[0], a[2], 0.4), legs: [f < 0.5 ? 0.6 : 0, 0, 0, f < 0.5 ? 0.6 : 0], arms: [0.5 + Math.sin(f * Math.PI) * 0.6, 0.5 + Math.sin(f * Math.PI) * 0.6], eye: { expr: 'brow', dx: 0.3, dy: 0.15, open: 1 } });
    }
    ctx.brush.group.rotation.z = -Math.PI / 2 + 0.6;
    // dust as the steps land; spray as the flood comes round the soaked mural
    for (let i = 0; i < 6; i++) { const sp = T.stairPos(i); puffBurst(fx.puffs, t, C.unfold + 0.75 + (5 - i) * 0.04, sp[0], sp[1] - 0.5, -4.4 + (i % 2 ? 1.2 : -1.2), { n: 3, spread: 0.7, rise: 0.5, size: 0.6, dur: 0.6, seed: 40 + i }); }
    scrapBurst(fx.scraps, t, C.unfold + 0.1, 32.4, 3.2, -4.4, { n: 36, speed: 4, up: 3, size: 0.14, dur: 1.6, seed: 41, cols: [[0.15, 0.7, 0.68], [1, 0.98, 0.92], [0.96, 0.7, 0.2]], bias: [-3, 0, 0], floor: 0.05 });
    puffBurst(fx.puffs, t, C.stairsUp - 0.1, 29.3, 0.2, -4.4, { n: 9, spread: 1.6, rise: 0.8, size: 0.9, dur: 0.8, seed: 51 });
    const ex = inkFront(t) - 1.5 + 1.0; if (t > C.soak0 + 1.6) spray(t, Array.from({ length: 9 }, (_, i) => [ex + (hash(i) - 0.5) * 1.5, -5 + i * 1.1]), inkLevel(t) * 0.6, 1.4);
    endFx(ctx);
    return { scene: T.scene, camera: cam, hooks: mirror(W, Math.max(0.3, inkLevel(t) * 0.9)), post: { ...W.L.post, focus: distTo(cam, 31, 2, -4.4), aperture: 7, maxBlur: 10, ao: 1.2, aoRadius: 0.7 },
      overlay: x => { const [px, py] = screenOf(cam, wait[0], 1.45, wait[2]); iconBubble(x, t, px, py, '!', C.unfold + 0.35, 1.0); } };
  });

  // ---------- terrace: along the top as the ink rises ----------
  const terrace = shot(S.terrace, S.tower, t => {
    const W = applyWorld(ctx, t); ctx.setProps('none'); hideDart(); ctx.folk.forEach(f => f.pose({ visible: false }));
    const u = inv(S.terrace, S.tower - 0.5, t), x = lerp(33.6, 42.9, u);
    setCam(cam, { p: [lerp(35.5, 39.5, ease.sine(u)), 7.4, 18.5], l: [lerp(36.5, 40.5, ease.sine(u)), 4.5, -5], fov: 28 }, { t, breathe: 0.05, seed: 21 });
    T.fitSun([38, 2, -4], 26);
    clawd.pose({ ...runPose(t, x, 3.8, -4.6, 1, 0), visible: u < 0.985, sx: 1 - smooth(0.93, 1, u) * 0.6 });
    for (let k = 0; k < 9; k++) { const t0 = S.terrace + k * 0.33; puffBurst(fx.puffs, t, t0, lerp(33.6, 42.9, inv(S.terrace, S.tower - 0.5, t0)) - 0.3, 3.9, -4.4, { n: 3, spread: 0.5, rise: 0.4, size: 0.42, dur: 0.5, seed: 60 + k, dir: [-0.6, 0, 0] }); }
    spray(t, Array.from({ length: 12 }, (_, i) => [33.5 + i * 0.8, -3.0 + (hash(i) - 0.5) * 0.6]), inkLevel(t) * 0.92, 1.8);
    endFx(ctx);
    return { scene: T.scene, camera: cam, hooks: mirror(W, inkLevel(t) * 0.92), post: { ...W.L.post, focus: distTo(cam, x, 4.4, -4.6), aperture: 8, maxBlur: 10, ao: 1.15, aoRadius: 0.8 } };
  });

  // ---------- tower: spin, card, dart ----------
  const TOP = T.towerTop, stand = [TOP[0] - 0.2, TOP[1], TOP[2] + 1.55];
  const qCard = new THREE.Quaternion(), qFly = new THREE.Quaternion(), mB = new THREE.Matrix4(), vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3(), vUp = new THREE.Vector3(0, 1, 0);
  // orientation with the nose (local +Y) along dir and the keel (local −Z) down
  const flyQuat = (q, dir, bank = 0) => { vY.set(dir[0], dir[1], dir[2]).normalize(); vZ.copy(vUp).addScaledVector(vY, -vUp.dot(vY)).normalize(); vX.crossVectors(vY, vZ); mB.makeBasis(vX, vY, vZ); q.setFromRotationMatrix(mB); if (bank) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), bank)); return q; };
  // the glide: from the tower, a wide arc out over the harbour, down to the stage
  const fly = [[stand[0], stand[1] + 0.9, stand[2]], [41, 15.2, 0], [33, 16.5, 7], [20, 15, 11], [8, 11.5, 8], [0, 7.5, 0], [-3.4, 4.2, -7.5], [STAGE_SPOT[0], STAGE_SPOT[1] + 0.75, STAGE_SPOT[2]]];
  const flyU = t => (t < S.glide ? ease.in2(inv(C.launch, S.glide, t)) * 0.12 : 0.12 + 0.88 * ease.inOut2(inv(S.glide, C.touchdown, t)));
  const flyAt = u => { const n = fly.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, c = k => { const p0 = fly[Math.max(0, i - 1)], p1 = fly[i], p2 = fly[i + 1], p3 = fly[Math.min(n, i + 2)]; return 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f * f * f); }; return [c(0), c(1), c(2)]; };
  ctx.flyAt = flyAt; ctx.flyU = flyU; ctx.flyQuat = flyQuat;
  const placeDart = (t) => {
    const u = flyU(t), p = flyAt(u), q = flyAt(Math.min(1, u + 0.01)), dir = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    dartRoot.visible = true; dartRoot.position.set(p[0], p[1] + Math.sin(t * 2.2) * 0.12, p[2]); flyQuat(dartRoot.quaternion, dir, Math.sin(t * 1.3) * 0.18 + (q[0] - p[0]) * 0.0); dart.set(1); dartRoot.scale.setScalar(1);
    return p;
  };
  ctx.placeDart = placeDart;
  const kTower = [[S.tower, { p: [53.5, 17.2, 4.5], l: [TOP[0], TOP[1] + 0.9, TOP[2]], fov: 31 }], [C.launch, { p: [50.5, 15.6, 6.8], l: [TOP[0] - 0.4, TOP[1] + 1.0, TOP[2] + 0.6], fov: 30 }, ease.sine], [S.glide, { p: [50, 15.8, 7.2], l: [TOP[0] - 5, TOP[1] + 1.4, TOP[2] + 3], fov: 31 }, ease.inOut]];
  const tower = shot(S.tower, S.glide, t => {
    const W = applyWorld(ctx, t); ctx.setProps('none'); ctx.folk.forEach(f => f.pose({ visible: false }));
    setCam(cam, camKey(t, kTower), { t, breathe: 0.05, seed: 23 });
    T.fitSun([TOP[0], 8, TOP[2]], 26);
    T.bell.rotation.z = Math.sin(t * 5.5) * 0.4 * smooth(S.tower, S.tower + 0.5, t);
    const upT = S.tower + 0.35;
    if (t < C.card) {
      // pops up through the deck, looks over the edge at the ink climbing, then spins like a coin
      const rise = spring((t - upT) * 2, 2.6, 0.45), spinU = inv(C.spin, C.card, t), ang = ease.in2(spinU) * TAU * 3.5, peer = smooth(S.tower + 0.9, S.tower + 1.1, t) * (1 - smooth(C.spin - 0.15, C.spin, t));
      clawd.pose({ x: stand[0], y: stand[1] + 0.1 - (1 - clamp(rise)) * 1.4 + spinU * 0.5, z: stand[2], ry: ang + faceCam(stand[0], stand[2]) * (1 - spinU), visible: t > upT, rz: peer * 0.12, arms: [0.3 + spinU * 1.2, 0.3 + spinU * 1.2], eye: { expr: spinU > 0 ? 'brow' : 'wide', dx: 0.3 * peer, dy: -0.4 * peer, open: 1 } });
      hideDart();
    } else {
      clawd.pose({ visible: false });
      if (t < C.launch) {
        // a printed card for a beat; then corners in, folded in half, wings down — a dart
        const pop = spring((t - C.card) * 3, 3, 0.4), f = inv(C.fold, C.dart, t), toFly = ease.inOut(inv(C.fold + 0.1, C.dart + 0.2, t));
        dartRoot.visible = true; dartRoot.position.set(stand[0], stand[1] + 0.9 + Math.sin((t - C.card) * 5) * 0.04, stand[2]);
        qCard.copy(cam.quaternion); const d0 = flyAt(0.01), d1 = flyAt(0.03); flyQuat(qFly, [d1[0] - d0[0], d1[1] - d0[1] + 0.25, d1[2] - d0[2]]);
        dartRoot.quaternion.copy(qCard).slerp(qFly, toFly); dartRoot.rotateZ(wobble(t - C.card, 5, 6) * 0.25 * (1 - toFly));
        dart.set(f); dartRoot.scale.setScalar(0.4 + 0.6 * clamp(pop));
        puffBurst(fx.puffs, t, C.card, stand[0], stand[1] + 0.9, stand[2], { n: 8, spread: 1.1, rise: 0.6, size: 0.6, dur: 0.6, seed: 71 });
        scrapBurst(fx.scraps, t, C.card, stand[0], stand[1] + 0.9, stand[2], { n: 30, speed: 4, up: 3, size: 0.1, dur: 1.4, seed: 73, cols: [[1, 0.98, 0.92], [0.85, 0.47, 0.35]] });
      } else placeDart(t);
    }
    // ink climbing the tower: spray at its foot
    spray(t, Array.from({ length: 10 }, (_, i) => [42.6 + (i % 5) * 1.1, i < 5 ? -2.7 : -7.3]), inkLevel(t) * 0.95, 2.2);
    endFx(ctx);
    return { scene: T.scene, camera: cam, hooks: mirror(W, inkLevel(t) * 0.95), post: { ...W.L.post, focus: distTo(cam, stand[0], stand[1] + 0.8, stand[2]), aperture: 7, maxBlur: 10, ao: 1.15, aoRadius: 0.6 } };
  });

  // ---------- glide: over the drowned town ----------
  const glide = shot(S.glide, S.land, t => {
    const W = applyWorld(ctx, t); ctx.setProps('none'); ctx.folk.forEach(f => f.pose({ visible: false })); clawd.pose({ visible: false });
    const p = placeDart(t), u = inv(S.glide, S.land, t), chase = smooth(0.42, 0.7, u);
    // a high, wide vista first; then we fall in behind the dart
    const wideP = [lerp(62, 44, ease.sine(u)), lerp(27, 22, u), lerp(34, 40, u)], wideL = [lerp(16, 6, u), 2, -6];
    const a = flyAt(Math.max(0, flyU(t) - 0.09)), cp = [a[0] + 2.2, a[1] + 2.6, a[2] + 5.5], cl = [lerp(p[0], STAGE_SPOT[0], 0.35), lerp(p[1], 3, 0.4), lerp(p[2], STAGE_SPOT[2], 0.35)];
    setCam(cam, { p: wideP.map((v, i) => lerp(v, cp[i], chase)), l: wideL.map((v, i) => lerp(v, cl[i], chase)), fov: lerp(34, 40, chase) }, { t, breathe: 0.12, seed: 29 });
    T.fitSun([10, 0, -2], lerp(75, 44, chase));
    endFx(ctx);
    return { scene: T.scene, camera: cam, hooks: mirror(W, inkLevel(t) * 0.92), mb: chase > 0.3 ? 3 : 1, shutter: 0.5, post: { ...W.L.post, focus: distTo(cam, ...p), aperture: lerp(0, 5, chase), maxBlur: 8, ao: 1.1, aoRadius: lerp(1.6, 0.9, chase) } };
  });
  return [flood, run, page, stairs, terrace, tower, glide];
}
void key;
