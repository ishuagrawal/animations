// ACT 0 — the desk. A closed book under a lamp; it opens to an illustrated spread; a drop of ink
// swells at the pen's nib, lets go, falls in slow motion, lands in the picture's sky and blooms.
import * as THREE from 'three';
import { clamp, lerp, smooth, ease, inv, spring, wobble, hit, TAU, rng } from '../core.js';
import { S, C } from '../timeline.js';
import { camKey, setCam, distTo } from './common.js';
import { inkSplash } from '../kit/fx.js';

export const BLOT_UV = [0.56, 0.8];           // where on the right page (u from the spine, v up) the drop lands

export function initDesk(ctx) {
  const D = ctx.desk, cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.05, 200);
  const hitP = D.pagePoint(BLOT_UV[0], BLOT_UV[1]), nib = D.nib;
  const R0 = 0.072;                             // drop radius (dm) — a generous 7 mm so it reads
  const keys = [
    [S.deskA, { p: [5.6, 1.5, 6.6], l: [1.3, 0.35, 0.1], fov: 30 }],
    [S.deskOpen, { p: [4.4, 2.3, 5.9], l: [1.2, 0.3, 0.0], fov: 30 }, ease.sine],
    [S.deskOpen + 4.3, { p: [0.4, 7.4, 4.9], l: [0.0, 0.1, -0.15], fov: 30 }, ease.inOut],
    [S.deskNib + 0.2, { p: [0.4, 7.2, 4.8], l: [0.1, 0.1, -0.15], fov: 30 }],
    [S.deskNib + 2.6, { p: [2.95, 1.55, 1.25], l: [nib.x - 0.02, nib.y - 0.04, nib.z], fov: 24 }, ease.inOut],
    [C.release, { p: [2.9, 1.5, 1.2], l: [nib.x - 0.02, nib.y - 0.08, nib.z], fov: 24 }],
    [C.impact, { p: [2.35, 1.5, 1.35], l: [hitP[0], hitP[1] + 0.05, hitP[2]], fov: 26 }, ease.inOut2],
    [C.pushIn + 0.2, { p: [1.95, 1.7, 1.0], l: [hitP[0], hitP[1], hitP[2]], fov: 26 }, ease.sine],
    [S.fibres, { p: [hitP[0] + 0.03, hitP[1] + 0.14, hitP[2] + 0.05], l: [hitP[0], hitP[1], hitP[2]], fov: 30 }, ease.in],
  ];
  // slow-motion fall: 0.92 dm in ~1.25 s on screen
  const fallY = t => { const u = clamp((t - C.release) / (C.impact - C.release)); return lerp(nib.y - R0 * 1.25, hitP[1] + R0 * 0.8, u * u * (0.55 + 0.45 * u)); };
  const fallXZ = t => { const u = clamp((t - C.release) / (C.impact - C.release)); return [lerp(nib.x, hitP[0], ease.out2(u)), lerp(nib.z, hitP[2], ease.out2(u))]; };

  return {
    start: S.deskA, end: S.fibres,
    draw(t) {
      D.tick(t); D.useSpread(0);
      // the book opens
      D.setOpen(ease.sine(inv(C.open0, C.open1, t)), t);
      // the drop
      if (t < C.release) {
        const g = smooth(C.swell0, C.release - 0.25, t), sag = smooth(C.release - 1.0, C.release, t), tremble = Math.sin(t * 31) * 0.004 * sag;
        D.setDrop(nib.x + tremble, nib.y - 0.035 - R0 * g * (0.75 + sag * 0.5), nib.z, R0 * Math.pow(g, 0.6) * (0.3 + 0.7 * g), { neck: 0.35 + sag * 0.6 });
      } else if (t < C.impact) {
        const e = t - C.release, y = fallY(t), [x, z] = fallXZ(t), wob = 1 + wobble(e * 1.3, 2.6, 2.2) * 0.22;
        D.setDrop(x, y, z, R0, { neck: Math.max(0, 0.5 - e * 1.6), stretch: wob, squash: 1 / Math.sqrt(wob) });
      } else {
        // it flattens into the paper as the blot takes over
        const e = t - C.impact, k = clamp(e / 0.22);
        D.setDrop(hitP[0], hitP[1] + R0 * 0.25 * (1 - k), hitP[2], R0 * (1 - k * 0.999), { stretch: 1 - 0.75 * k, squash: 1 + 1.6 * k });
      }
      // the blot: lands at once, then creeps outward through the fibres
      const be = t - C.impact;
      if (D.blot) { D.blot.uBlot.value.set(BLOT_UV[0], BLOT_UV[1], be < 0 ? 0 : 0.028 * (1 - Math.exp(-be * 16)) + 0.2 * (1 - Math.exp(-be * 0.55)) + Math.max(0, be - 1.0) * 0.5, clamp(1 - be * 0.2)); }
      // crown of droplets
      D.sprites.begin();
      inkSplash(D.sprites, t, C.impact, hitP[0], hitP[1] + 0.01, hitP[2], { n: 34, speed: 0.9, up: 0.75, g: 1.9, size: 0.03, dur: 1.5, seed: 11, floor: hitP[1] - 0.01, col: [0.004, 0.004, 0.008] });
      D.sprites.end();
      // camera
      const s = camKey(t, keys), sh = hit(t, C.impact, 0.012, 0.35);
      setCam(cam, s, { t, breathe: t < S.deskNib ? 0.03 : 0.006, seed: 3, shake: [Math.sin(t * 90) * sh, Math.cos(t * 77) * sh, 0] });
      // focus: on the cover, then the spread, then the nib, then the drop, then the blot
      const fpt = t < S.deskNib + 0.4 ? [lerp(1.2, 0.2, smooth(S.deskOpen, S.deskOpen + 4, t)), 0.3, 0] : t < C.release ? [nib.x, nib.y - 0.06, nib.z] : t < C.impact ? [fallXZ(t)[0], fallY(t), fallXZ(t)[1]] : hitP;
      const focus = distTo(cam, ...fpt), macro = smooth(S.deskNib + 0.2, S.deskNib + 2.6, t);
      const fadeIn = 1 - smooth(S.deskA, S.deskA + 1.6, t), toBlack = smooth(S.fibres - 0.5, S.fibres - 0.05, t);
      return {
        scene: D.scene, camera: cam,
        post: { exposure: 0.8, contrast: 1.12, saturation: 1.1, vig: 0.5, vigSoft: 0.9, focus, aperture: lerp(26, 9, macro), maxBlur: lerp(16, 26, macro), ao: 1.1, aoRadius: 0.12, aoScale: 1.2, bloom: 0.14, bloomThreshold: 1.05, bloomRadius: 0.5,
          shadowTint: [0.5, 0.48, 0.47], highTint: [0.55, 0.51, 0.45], fade: Math.max(fadeIn, toBlack), fadeCol: [0, 0, 0], grain: 0.02 },
      };
    },
  };
}
void spring; void TAU; void rng;
