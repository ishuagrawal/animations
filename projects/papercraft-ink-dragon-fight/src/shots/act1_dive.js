// ACT 1 — the dive. Through the fibres of the page, out of the paper sky, and down into the town,
// which stands up from the flat page as we arrive (a pop-up book opening beneath us).
import { lerp, clamp, smooth, ease, inv, catmull, rng, TAU } from '../core.js';
import { S, C } from '../timeline.js';
import { setCam, distTo } from './common.js';
import { applyWorld, endFx } from './state.js';
import { puffBurst, scrapBurst } from '../kit/fx.js';

export const WIDE = { p: [1.5, 7.6, 43], l: [1.0, 3.4, -6], fov: 30 };      // where the descent ends and the town act begins

export function initDive(ctx) {
  const T = ctx.town, cam = ctx.cam, DV = ctx.dive;
  // a long falling arc: high over the sea, sweeping round and down to the quay-side view of the square
  const path = [[26, 190, 150], [34, 150, 132], [38, 104, 112], [30, 62, 92], [16, 30, 70], [6, 13, 52], WIDE.p];
  const look = [[4, 0, 6], [2, 0, 2], [0, 0, -2], [0, 1, -4], [0, 2, -5], [0.6, 3, -6], WIDE.l];
  // houses kick up paper dust as they stand
  const popDust = T.pops.filter(q => q.pop === 'rise').map((q, i) => ({ x: q.o.position.x, z: q.o.position.z, d: q.d, seed: i + 1 })).filter(q => q.d < 70);
  return [
    { // inside the page
      start: S.fibres, end: S.descent,
      draw(t) {
        DV.U.uT.value = t - S.fibres; DV.U.uK.value = inv(S.fibres, S.descent, t);
        return { scene: DV.scene, camera: DV.camera, post: { ao: 0, aperture: 0, bloom: 0.35, bloomThreshold: 0.8, bloomRadius: 0.7, vig: 0.45, contrast: 1.1, saturation: 1.1, exposure: 1, grain: 0.02 } };
      },
    },
    { // out of the sky
      start: S.descent, end: S.townWide,
      draw(t) {
        const W = applyWorld(ctx, t), u = ease.inOut2(inv(S.descent, S.townWide, t));
        const p = catmull(path, u), l = catmull(look, u);
        setCam(cam, { p, l, fov: lerp(46, WIDE.fov, smooth(0.15, 1, u)), roll: (1 - u) * (1 - u) * 0.5 }, { t, breathe: 0.25 * (1 - u), seed: 7 });
        T.fitSun([0, 0, -2], lerp(110, 40, smooth(0.5, 1, u)));
        ctx.poseTown(t);
        // dust where buildings spring up
        const wave = lerp(-2, 150, ease.sine(inv(C.popWave0, C.popWave1, t)));
        for (const q of popDust) { const t0 = C.popWave0 + (C.popWave1 - C.popWave0) * Math.acos(clamp(1 - 2 * clamp((q.d + 2) / 152))) / Math.PI; puffBurst(ctx.fx.puffs, t, t0 + 0.05, q.x, 0.3, q.z, { n: 5, spread: 3.2, rise: 1.6, size: 1.5, dur: 0.9, seed: q.seed }); scrapBurst(ctx.fx.scraps, t, t0 + 0.15, q.x, 1.5, q.z, { n: 9, speed: 4, up: 5, size: 0.3, dur: 1.8, seed: q.seed + 50, cols: [[1, 0.98, 0.92], [0.98, 0.8, 0.4], [0.95, 0.5, 0.4], [0.4, 0.75, 0.7]], floor: 0.05 }); }
        void wave;
        endFx(ctx);
        const fromLight = 1 - smooth(S.descent, S.descent + 0.7, t);
        return { scene: T.scene, camera: cam, mb: u < 0.8 ? 4 : 1, shutter: 0.6,
          post: { ...W.L.post, focus: distTo(cam, 0, 2, -4), aperture: lerp(0, 7, smooth(0.7, 1, u)), maxBlur: 9, ao: 1.1, aoRadius: lerp(2.5, 0.8, u), fade: fromLight, fadeCol: [0.8, 0.95, 1.0] } };
      },
    },
  ];
}
void rng; void TAU;
