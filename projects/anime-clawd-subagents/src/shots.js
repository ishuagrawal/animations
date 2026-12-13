// The shot list: per shot, a camera (mostly locked off, a few slow pushes — the reference's
// grammar) and its lens + light (focus, aperture, bloom, diffusion, leak). Camera moves are
// continuous (on ones); the world they look at is world.js.
import * as THREE from 'three';
import { SHOTS, shotIndexAt, shotStart, shotEnd, CUE } from './timeline.js';
import { lerp, ease, smooth, clamp, track } from './kit.js';

const L = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// push(a, b): camera moves from a to b over the shot (slow, eased); target likewise
const move = (p0, p1, t0, t1, fov0, fov1 = fov0) => (u) => ({ p: L(p0, p1, ease.sine(u)), t: L(t0, t1, ease.sine(u)), fov: lerp(fov0, fov1, ease.sine(u)) });
const still = (p, t, fov) => () => ({ p, t, fov });

const DAY = { leakAmt: 0.06, leakDir: [1, 0.35] };
const CAMS = {
  sky: { cam: move([-2, 2.4, 9], [-2, 2.4, 9], [-14, 30, -60], [-13, 34, -60], 52), fx: { aper: 0, diff: 0.24, ...DAY } },
  furin: { cam: move([5.0, 21.3, 3.6], [4.85, 21.35, 3.35], [2.6, 21.9, -2.0], [2.6, 22.0, -2.0], 30), fx: { focus: 6.2, aper: 26, maxCoc: 22, diff: 0.28, ...DAY } },
  berry: { cam: move([-2.32, 1.3, 0.85], [-2.4, 1.28, 0.72], [-3.0, 1.26, -0.45], [-3.0, 1.24, -0.45], 30), fx: { focus: 1.4, aper: 30, maxCoc: 26, diff: 0.3, ...DAY } },
  tray: { cam: still([2.1, 1.55, 3.1], [0.75, 0.45, 0.6], 30), fx: { focus: 3.0, aper: 22, maxCoc: 20, diff: 0.26, ...DAY } },
  laptop: { cam: move([-9.1, 1.75, 1.0], [-9.4, 1.75, 1.0], [-12.7, 1.72, 1.0], [-12.7, 1.72, 1.0], 40), fx: { focus: 3.4, aper: 10, maxCoc: 12, diff: 0.22, leakAmt: 0.03, leakDir: [1, 0.2] } },
  wide: { cam: move([-6.6, 4.5, 4.8], [-6.9, 4.45, 3.7], [-9.6, 6.2, -30], [-9.8, 6.1, -30], 42, 40), fx: { focus: 8.5, aper: 3, maxCoc: 6, diff: 0.26, sunVis: 0.8, ...DAY } },
  spawn: { cam: move([-7.0, 1.5, 1.9], [-7.3, 1.45, 1.8], [-11.6, 1.15, 0.5], [-11.6, 1.15, 0.5], 40), fx: { focus: 4.2, aper: 10, maxCoc: 12, diff: 0.24, ...DAY } },
  pick: { cam: still([-1.45, 0.75, 1.6], [-3.0, 0.9, -0.4], 30), fx: { focus: 2.5, aper: 22, maxCoc: 20, diff: 0.36, ...DAY } },
  slice: { cam: move([0.25, 1.75, 4.3], [0.15, 1.72, 4.1], [-2.45, 1.22, 0.9], [-2.45, 1.22, 0.9], 40), fx: { focus: 4.2, aper: 12, maxCoc: 14, diff: 0.26, ...DAY } },
  mint: { cam: still([-6.2, 0.95, 3.2], [-7.0, 0.72, 1.2], 34), fx: { focus: 2.2, aper: 20, maxCoc: 18, diff: 0.26, ...DAY } },
  leaf: { cam: move([-6.55, 0.68, 2.05], [-6.58, 0.66, 1.95], [-7.0, 0.45, 0.7], [-7.0, 0.43, 0.7], 30), fx: { focus: 1.35, aper: 28, maxCoc: 24, diff: 0.32, ...DAY } },
  crack: { cam: still([3.7, 2.0, 6.4], [0.5, 0.6, 2.2], 32), fx: { focus: 5.4, aper: 10, maxCoc: 14, diff: 0.24, ...DAY } },
  climb: { cam: move([-1.4, 2.4, 1.8], [-1.2, 2.75, 1.4], [2.75, 1.6, 0.4], [2.95, 2.7, -0.9], 40), fx: { focus: 4.3, aper: 8, maxCoc: 10, diff: 0.24, ...DAY } },
  crank: { cam: move([8.2, 5.3, 2.9], [8.0, 5.25, 2.7], [5.4, 3.3, 0.35], [5.4, 3.3, 0.35], 34), fx: { focus: 4.0, aper: 9, maxCoc: 11, diff: 0.26, ...DAY } },
  snow: { cam: move([6.9, 1.35, 2.75], [6.75, 1.4, 2.55], [5.4, 1.72, 0.4], [5.4, 1.78, 0.4], 28), fx: { focus: 2.75, aper: 22, maxCoc: 22, diff: 0.48, bloom: 0.6, leakAmt: 0.1, leakDir: [0.6, 1] } },
  cap: { cam: still([7.9, 0.78, 2.25], [6.25, 0.52, 1.75], 30), fx: { focus: 1.7, aper: 24, maxCoc: 22, diff: 0.3, ...DAY } },
  push: { cam: move([9.8, 2.2, 3.8], [9.6, 2.15, 3.5], [6.0, 0.8, -0.3], [7.0, 0.8, -0.8], 36), fx: { focus: 5.6, aper: 7, maxCoc: 10, diff: 0.32, ...DAY } },
  slices: { cam: still([9.6, 3.35, 0.8], [7.3, 2.9, -1.4], 40), fx: { focus: 3.3, aper: 12, maxCoc: 14, diff: 0.26, ...DAY } },
  mochi: { cam: still([9.0, 3.65, 1.25], [7.2, 2.8, -1.4], 40), fx: { focus: 3.3, aper: 12, maxCoc: 14, diff: 0.26, ...DAY } },
  look: { cam: move([7.7, 1.6, 5.3], [7.75, 1.7, 4.6], [8.2, 2.7, -1.4], [8.2, 2.75, -1.4], 40, 38), fx: { focus: 6.4, aper: 6, maxCoc: 10, diff: 0.3, sunVis: 0.7, leakAmt: 0.1, leakDir: [0.7, 0.6] } },
  drop: { cam: move([6.3, 3.55, -0.2], [6.4, 3.55, -0.35], [7.3, 3.7, -1.8], [7.3, 3.72, -1.8], 30), fx: { focus: 1.9, aper: 24, maxCoc: 22, diff: 0.3, leakAmt: 0.08, leakDir: [0.8, 0.6] } },
  red: { cam: move([8.6, 2.5, 0.4], [8.45, 2.48, 0.25], [7.4, 2.3, -1.15], [7.4, 2.32, -1.15], 32, 30), fx: { focus: 1.95, aper: 24, maxCoc: 22, diff: 0.42, bloom: 0.65, sunVis: 1, leakAmt: 0.14, leakDir: [0.8, 0.5] } },
  green: { cam: move([7.3, 2.6, 0.6], [7.4, 2.58, 0.45], [8.6, 2.3, -1.15], [8.6, 2.32, -1.15], 32), fx: { focus: 2.15, aper: 22, maxCoc: 20, diff: 0.38, bloom: 0.6, leakAmt: 0.12, leakDir: [0.8, 0.5] } },
  blue: { cam: still([12.9, 4.6, 2.6], [9.9, 3.85, -1.3], 42), fx: { focus: 5.0, aper: 8, maxCoc: 11, diff: 0.36, bloom: 0.6, leakAmt: 0.1, leakDir: [0.8, 0.5] } },
  hero: { cam: move([9.8, 2.05, 2.5], [9.8, 1.95, 2.0], [9.8, 1.6, -1.15], [9.8, 1.55, -1.15], 30, 28), fx: { focus: 3.4, aper: 16, maxCoc: 18, diff: 0.38, bloom: 0.6, sunVis: 1, leakAmt: 0.12, leakDir: [0.8, 0.5] } },
  bow: { cam: still([9.8, 1.9, 4.4], [9.8, 0.9, -0.5], 36), fx: { focus: 5.0, aper: 7, maxCoc: 10, diff: 0.28, leakAmt: 0.03, leakDir: [0.8, 0.5] } },
  freeze: { cam: move([9.0, 1.05, 2.6], [9.05, 1.02, 2.45], [8.9, 0.62, -0.2], [8.9, 0.6, -0.2], 32), fx: { focus: 2.75, aper: 14, maxCoc: 16, diff: 0.28 } },
  fireworks: { cam: move([3.3, 3.88, 0.95], [3.1, 3.85, 0.5], [-1.6, 5.0, -30], [-1.7, 5.3, -30], 40), fx: { focus: 4.7, aper: 4, maxCoc: 8, diff: 0.34, bloom: 0.75 } },
  faces: { cam: move([1.1, 3.75, -6.9], [1.1, 3.72, -6.3], [1.05, 3.42, -3.2], [1.05, 3.42, -3.2], 30), fx: { focus: 3.4, aper: 12, maxCoc: 14, diff: 0.34, bloom: 0.7 } },
  card: { cam: still([0, 3, 6], [0, 3, -6], 40), fx: { aper: 0 } },
};

const NIGHT_LIFT = new THREE.Color(), NIGHT_GAIN = new THREE.Color();
export function shotAt(t) {
  const i = shotIndexAt(t);
  const [t0, id] = SHOTS[i];
  const t1 = shotEnd(i);
  const u = clamp((t - t0) / (t1 - t0));
  const S = CAMS[id];
  const cam = S.cam(u);
  const fx = { ...S.fx };
  if (fx.focus === undefined) fx.focus = dist(cam.p, cam.t);
  // the evening's grade: neutral warm → golden → violet dusk → blue night
  NIGHT_LIFT.setRGB(track([[0, 0.02], [50, 0.02], [58, 0.02], [62, 0.012]], t), track([[0, 0.015], [50, 0.012], [58, 0.016], [62, 0.016]], t), track([[0, 0.04], [50, 0.03], [58, 0.045], [62, 0.045]], t));
  NIGHT_GAIN.setRGB(track([[0, 1.0], [48, 1.03], [56, 0.98], [62, 0.92]], t), track([[0, 1.0], [48, 0.99], [56, 0.94], [62, 0.95]], t), track([[0, 0.98], [48, 0.94], [56, 1.0], [62, 1.06]], t));
  fx.lift = NIGHT_LIFT; fx.gain = NIGHT_GAIN;
  fx.leakCol = new THREE.Color().setRGB(1.0, track([[0, 0.72], [50, 0.55], [55, 0.45]], t), track([[0, 0.45], [50, 0.32], [55, 0.4]], t));
  fx.leakAmt = (fx.leakAmt ?? 0) * track([[0, 1], [54, 1], [56, 0]], t);
  fx.sunVis = fx.sunVis ?? 0;
  fx.fade = id === 'faces' ? smooth(CUE.fadeFrom, CUE.fadeTo, t) : id === 'card' ? 1 : 0;
  // the pour is the brightest moment of the film: light swells as the sunbeam passes through the red syrup
  if (id === 'red') { fx.expo = 1 + 0.42 * smooth(0.05, 0.5, u) - 0.12 * smooth(0.65, 1, u); fx.leakAmt = (fx.leakAmt ?? 0) + 0.12 * smooth(0.1, 0.5, u); }
  if (id === 'green' || id === 'blue') fx.expo = 1.22;
  if (id === 'hero') fx.expo = 1.18 - 0.12 * u;
  fx.cut = i;
  return { id, i, u, cam, fx };
}
