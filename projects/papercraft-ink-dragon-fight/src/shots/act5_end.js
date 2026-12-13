// ACT 5 — after. The ink dries from the seal outward and the dragon becomes a painting on the sky;
// the flood sets, recedes, and gives the colour back. Night; the lanterns relight; the folk return;
// Clawd hangs the last lantern. Then up, out through the paper sky, off the page — to the desk,
// where the picture in the book is now this one. Nothing new in the last seconds: it just holds.
import * as THREE from 'three';
import { lerp, clamp, smooth, ease, inv, spring, wobble, hit, hash, TAU } from '../core.js';
import { S, C } from '../timeline.js';
import { camKey, setCam, distTo } from './common.js';
import { applyWorld, endFx } from './state.js';
import { gait, blink } from '../chars/clawd.js';
import { puffBurst, scrapBurst } from '../kit/fx.js';
import { folkCalm, WORK } from './act2_town.js';

export const ILLUS = { p: [-4, 17, 66], l: [5, 8.5, -10], fov: 34 };      // the storybook picture's point of view
const FY = 1.1;

export function initEnd(ctx) {
  const T = ctx.town, sc = T.scene, cam = ctx.cam, clawd = ctx.clawd, fx = ctx.fx, DK = ctx.desk;
  const deskCam = new THREE.PerspectiveCamera(30, 16 / 9, 0.05, 200), SLOT = T.slot, skyM = new THREE.Matrix4();        // SLOT: where the last lantern hangs
  // where the folk gather to watch: in front of the stage and around the pole
  const GATHER = [[2.6, 4.2], [-6.5, -3.4], [-4.2, -2.6], [-1.6, -3.2], [1.4, -2.8], [6.2, 4.6], [-2.4, 3.4], [7.6, 1.6], [4.4, -3.4], [-8.4, 0.6], [9.6, 4.2], [0.6, 5.4]];
  const folkAt = (i, t) => {
    const g = GATHER[i], from = [g[0] + (i % 2 ? 30 : -30), g[1] + (i % 3) * 4], t0 = C.relight0 + 0.4 + i * 0.22, u = ease.out2(inv(t0, t0 + 3.4, t)), cheer = smooth(C.lit, C.lit + 0.3, t);
    return { x: lerp(from[0], g[0], u), y: 0, z: lerp(from[1], g[1], u), walk: u < 1 ? t * 2.2 + i : null, hop: (u >= 1 ? Math.abs(Math.sin(t * 2.2 + i * 1.3)) * 0.05 : 0) + cheer * Math.abs(Math.sin(t * 6 + i)) * 0.3, arms: cheer * (0.6 + 0.4 * Math.sin(t * 6 + i)), visible: t > t0, headTilt: -0.12, blink: blink(t, i + 5), t };
  };
  // paper stars pricked into the night sky
  const stars = t => { const a = smooth(S.night + 1.5, S.night + 5, t); if (a <= 0) return; for (let i = 0; i < 70; i++) { const az = hash(i * 3) * TAU, el = 0.25 + hash(i * 7) * 0.9, r = 380, tw = 0.6 + 0.4 * Math.sin(t * (1 + hash(i) * 2) + i); fx.stars.put(Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r - 40, 5 + hash(i * 11) * 6, 5 + hash(i * 11) * 6, i, i % 3 === 0 ? 0 : 3, [1.6, 1.5, 1.1], a * tw); } };
  // Clawd after the fight: down from the stage, across the square, onto his stool, the last lantern
  const walkK = [[S.night, [-3.0, FY + 0.1, -11.7]], [S.night + 1.2, [-3.0, FY + 0.1, -11.7]], [S.night + 2.2, [-3.4, 0.1, -9.6]], [S.night + 4.6, [1.8, 0.1, 0.6]], [S.lantern + 0.9, [3.9, 0.1, 3.0]], [S.lantern + 1.5, [WORK.stool[0], 0.64, WORK.stool[2]]]];
  const walkAt = t => { if (t <= walkK[0][0]) return walkK[0][1]; for (let i = 1; i < walkK.length; i++) if (t <= walkK[i][0]) { const k = ease.inOut2(inv(walkK[i - 1][0], walkK[i][0], t)); return walkK[i - 1][1].map((v, j) => lerp(v, walkK[i][1][j], k)); } return walkK[walkK.length - 1][1]; };
  const last = ctx.lastLantern;
  // everything in the town for a frame of the aftermath (t ≥ S.night)
  const after = (t, camState, { breathe = 0.04 } = {}) => {
    const W = applyWorld(ctx, t); ctx.setProps('town'); ctx.dartRoot.visible = false; ctx.bigDrop.set([0, 0, 0], 0); ctx.blotAt(0, 0, 0, 0);
    setCam(cam, camState, { t, breathe, seed: 41 }); T.fitSun([2, 0, -2], 44);
    ctx.stageProps(t); ctx.dragonAt(t, cam);
    ctx.folk.forEach((f, i) => f.pose(folkAt(i, t)));
    // Clawd
    const p = walkAt(t), moving = t > S.night + 1.2 && t < S.lantern + 1.5, hopOn = Math.sin(inv(S.lantern + 0.9, S.lantern + 1.5, t) * Math.PI) * 0.7, g = gait(t * 2.3, moving ? 0.8 : 0);
    const reach = smooth(C.hang - 0.9, C.hang - 0.1, t) * (1 - smooth(C.hang + 0.2, C.hang + 0.8, t)), joy = smooth(C.lit, C.lit + 0.3, t), lookUp = smooth(C.lit + 1.2, C.lit + 2.0, t);
    clawd.pose({ x: p[0], y: p[1] + g.y + hopOn + joy * Math.abs(Math.sin(t * 5)) * 0.12 * (1 - lookUp), z: p[2], rz: g.rz, legs: g.legs, legRot: g.legRot, arms: [0.2 + g.arms[0] * (moving ? 1 : 0) + joy * 0.6 * (1 - lookUp), lerp(moving ? 0.9 : 0.7, 2.2, reach) + joy * 0.3 * (1 - lookUp)], paint: lerp(1, 0.2, smooth(S.night + 0.8, S.night + 4.5, t)), stain: 0.75 * (1 - smooth(S.night + 1, S.night + 4, t)),
      eye: { expr: joy > 0.5 ? 'happy' : 'open', dx: lerp(0.2, 0.1, reach), dy: lerp(0.1, 0.4, Math.max(reach, lookUp)), open: blink(t, 2) } });
    ctx.brush.group.visible = false; ctx.bigBrush.group.visible = false;
    // the last lantern: in his hand until it is hung, then it lights
    clawd.root.updateMatrixWorld(true); const hv = new THREE.Vector3(); clawd.hand(1).getWorldPosition(hv);
    const hk = ease.inOut(inv(C.hang - 0.25, C.hang, t)); last.group.visible = true; last.group.position.set(lerp(hv.x + 0.1, SLOT[0], hk), lerp(hv.y + 0.34, SLOT[1], hk) + wobble(t - C.hang, 2.6, 3) * 0.1, lerp(hv.z + 0.05, SLOT[2], hk)); last.group.rotation.z = wobble(t - C.hang, 2.2, 2.5) * 0.35;
    last.mat.emissiveIntensity = t < C.lit ? 0 : 2.6 * spring((t - C.lit) * 2, 2.4, 0.4);
    ctx.workLantern.paint.value = 1; ctx.rack.userData.items[2].visible = false;
    const le = t - C.lit; if (le > 0 && le < 1.2) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, d = 0.3 + ease.out(le / 1.2) * 1.4, s = 0.5 * (1 - le / 1.2); fx.stars.put(SLOT[0] + Math.cos(a) * d, SLOT[1] - 0.3 + Math.sin(a) * d, SLOT[2] + 0.2, s, s, a + le * 2, 0, [2.4, 1.8, 0.6], 1 - le / 1.2); }
    stars(t);
    // confetti when the last lantern lights, then sky lanterns let go all over the square
    scrapBurst(fx.scraps, t, C.lit, SLOT[0], SLOT[1] + 0.2, SLOT[2] + 0.2, { n: 70, speed: 4, up: 5, size: 0.11, dur: 3.0, seed: 21, cols: [[1.0, 0.8, 0.3], [1.0, 0.5, 0.6], [0.4, 0.85, 0.8], [1, 0.98, 0.92]], floor: 0.05 });
    { const im = ctx.skyLanterns; let n = 0; for (let i = 0; i < 44; i++) { const e = t - (C.lit + 0.25 + hash(i * 7) * 3.4); if (e <= 0) continue; const k = Math.min(1, e * 2) * (0.8 + hash(i) * 0.5);
        skyM.makeScale(k, k, k); skyM.setPosition((hash(i * 3) - 0.5) * 30 + Math.sin(e * 0.5 + i) * 0.9, 1.6 + e * (1.3 + hash(i * 11) * 0.9), -8 + hash(i * 5) * 16 + Math.cos(e * 0.4 + i) * 0.7); im.setMatrixAt(n++, skyM); }
      im.count = n; im.instanceMatrix.needsUpdate = true; }
    return W;
  };
  ctx.afterFrame = after;
  const mirror = W => ({ pre: r => { if (W.inked) T.mirror(r, cam, 0.85); else T.reflect.U.uReflOn.value = 0; } });
  const shot = (start, end, fn) => ({ start, end, draw: fn });
  const kDry = [[S.dry, { p: [0.9, 10.8, 4.6], l: [-1.0, 12.9, -9], fov: 34 }], [S.dry + 2.4, { p: [-1.8, 3.2, 12], l: [-0.6, 9.4, -9], fov: 42 }, ease.inOut], [S.night, { p: [0.5, 5.4, 25], l: [0, 7.6, -9], fov: 38 }, ease.inOut]];
  const kNight = [[S.night, { p: [0.5, 5.4, 25], l: [0, 7.6, -9], fov: 38 }], [S.lantern, { p: [4.2, 4.2, 22], l: [2.2, 5.0, -6], fov: 34 }, ease.inOut]];
  const kLantern = [[S.lantern, { p: [4.2, 4.2, 22], l: [2.2, 5.0, -6], fov: 34 }], [S.lantern + 2.2, { p: [4.6, 2.6, 12.5], l: [4.4, 2.1, 2.6], fov: 26 }, ease.inOut], [C.lit + 1.0, { p: [4.6, 2.6, 12.2], l: [4.4, 2.2, 2.6], fov: 26 }, ease.sine], [S.riseOut, { p: [3.6, 2.4, 17], l: [2.0, 6.4, -6], fov: 34 }, ease.inOut]];
  const kOut = [[S.riseOut, { p: [3.6, 2.4, 17], l: [2.0, 6.4, -6], fov: 34 }], [C.outOfPage, ILLUS, ease.inOut], [S.deskEnd, ILLUS]];
  const nightPost = (W, o) => ({ ...W.L.post, ao: 1.1, aoRadius: 0.8, maxBlur: 10, ...o });

  // desk, the page as it is now
  const top = { p: [0.0, 0.1 + 5.05, 0.012], l: [0.0, 0.1, 0.0], fov: 30 }, kDesk = [[S.deskEnd, top], [S.deskEnd + 0.5, top], [S.deskEnd + 5.0, { p: [3.2, 4.9, 6.6], l: [0.5, 0.2, 0.0], fov: 30 }, ease.inOut], [S.deskEnd + 7.0, { p: [3.5, 4.7, 7.0], l: [0.6, 0.2, 0.0], fov: 30 }, ease.sine]];

  return [
    shot(S.dry, S.night, t => {
      const { W } = ctx.battleFrame(t, camKey(t, kDry), { sun: 40, breathe: 0.03, shake: 0.2 });
      // the set ink gives a last dusty sigh as it recedes
      if (t > C.recede0) for (let i = 0; i < 10; i++) puffBurst(fx.puffs, t, C.recede0 + 0.2 + i * 0.14, (hash(i) - 0.5) * 22, 0.3, (hash(i + 4) - 0.5) * 14, { n: 4, spread: 1.6, rise: 1.0, size: 1.0, dur: 1.0, seed: 90 + i });
      endFx(ctx);
      return { scene: sc, camera: cam, hooks: ctx.battleMirror(W), overlay: ctx.battleUi(t), post: ctx.battlePost(W, { focus: 26, aperture: 2, saturation: lerp(1.02, 1.16, smooth(S.dry, S.night, t)) }) };
    }),
    shot(S.night, S.lantern, t => { const W = after(t, camKey(t, kNight)); endFx(ctx); return { scene: sc, camera: cam, hooks: mirror(W), post: nightPost(W, { focus: 30, aperture: 2 }) }; }),
    shot(S.lantern, S.riseOut, t => { const W = after(t, camKey(t, kLantern)); endFx(ctx); return { scene: sc, camera: cam, hooks: mirror(W), post: nightPost(W, { focus: distTo(cam, 4.6, 2, 2.8), aperture: lerp(3, 9, smooth(S.lantern + 0.5, S.lantern + 2.2, t)) * (1 - smooth(C.lit + 1.2, S.riseOut, t) * 0.7) }) }; }),
    shot(S.riseOut, S.deskEnd, t => {
      const W = after(t, camKey(t, kOut), { breathe: 0.03 * (1 - smooth(S.riseOut, C.outOfPage, t)) }); endFx(ctx);
      return { scene: sc, camera: cam, hooks: mirror(W), post: nightPost(W, { focus: 60, aperture: 0, fade: smooth(S.deskEnd - 0.5, S.deskEnd, t) * 0.5, fadeCol: [0.96, 0.92, 0.82] }) };
    }),
    shot(S.deskEnd, S.deskEnd + 60, t => {
      DK.tick(t); DK.setOpen(1, t); DK.useSpread(1); DK.setDrop(0, 0, 0, 0); if (DK.blot) DK.blot.uBlot.value.set(0.5, 0.5, 0, 0); DK.sprites.begin(); DK.sprites.end();
      setCam(deskCam, camKey(t, kDesk), { t, breathe: 0.012 * smooth(S.deskEnd + 1, S.deskEnd + 4, t), seed: 5 });
      const k = smooth(S.deskEnd + 0.4, S.deskEnd + 5, t);
      return { scene: DK.scene, camera: deskCam, post: { exposure: lerp(0.95, 0.8, k), contrast: lerp(1.02, 1.12, k), saturation: 1.1, vig: lerp(0.1, 0.5, k), vigSoft: 0.9, focus: distTo(deskCam, 0.4, 0.3, 0), aperture: lerp(0, 22, k), maxBlur: 16, ao: 1.1 * k, aoRadius: 0.12, aoScale: 1.2, bloom: 0.14, bloomThreshold: 1.05, bloomRadius: 0.5,
        shadowTint: [0.5, 0.48, 0.47], highTint: [0.55, 0.51, 0.45], fade: Math.max((1 - smooth(S.deskEnd, S.deskEnd + 0.6, t)) * 0.5, smooth(C.fadeOut, C.fadeOut + 1.5, t)), fadeCol: t < S.deskEnd + 1 ? [0.96, 0.92, 0.82] : [0, 0, 0], grain: 0.02 } };
    }),
  ];
}
void hit; void clamp;
