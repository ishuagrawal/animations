// Motion helpers for the choreography: eased key tracks, segments, ballistic arcs, springs,
// "on twos" stepping, and travelling along the race route.
import { clamp, lerp, smooth, ease } from './kit.js';
import { pathX, heightAt, baseY } from './terrain.js';

export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const sm = (t, a, b) => smooth(a, b, t);           // smoothstep on time
export const pulse = (t, a, b, c) => smooth(a, b, t) * (1 - smooth(b, c, t));
export const onTwos = (t) => Math.floor(t * 15 + 1e-6) / 15;

// keyed scalar/array track: [[t, v, easeName?], ...]
export function K(keys, t, e = 'sine') {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1, en] = keys[i + 1];
    if (t <= t1) {
      const f = ease[en ?? e] ?? ease.sine;
      const u = f((t - t0) / Math.max(t1 - t0, 1e-6));
      return Array.isArray(v0) ? v0.map((v, j) => lerp(v, v1[j], u)) : lerp(v0, v1, u);
    }
  }
  return keys[keys.length - 1][1];
}
ease.sine = ease.sine ?? ((t) => 0.5 - 0.5 * Math.cos(Math.PI * t));
ease.lin = ease.lin ?? ((t) => t);
// a damped overshoot settle: 0 → 1 with ~10% overshoot
ease.pop = (t) => { if (t >= 1) return 1; const w = 7.5, z = 0.42; return 1 - Math.exp(-z * w * t * 1.6) * Math.cos(w * t * 1.2); };
ease.inOut3 = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// critically-damped-ish response to a step at t0 (0→1), with overshoot from zeta
export function spring(t, t0, freq = 3, zeta = 0.5) {
  if (t <= t0) return 0;
  const x = t - t0, w = 2 * Math.PI * freq;
  if (zeta >= 1) return 1 - (1 + w * x) * Math.exp(-w * x);
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * x) * (Math.cos(wd * x) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * x));
}

// ballistic hop from a to b ([x,y,z]) peaking `h` above the higher end, u in [0,1]
export function arc(a, b, h, u) {
  const top = Math.max(a[1], b[1]) + h;
  const y0 = a[1], y1 = b[1];
  // parabola through y0 at 0, y1 at 1 with apex height top
  const A = y0, C = y1;
  // solve y(u) = A + B u + D u^2 with max = top
  const m = Math.sqrt(Math.max(top - A, 1e-4)) / (Math.sqrt(Math.max(top - A, 1e-4)) + Math.sqrt(Math.max(top - C, 1e-4)));
  const D = -(top - A) / (m * m);
  const B = -2 * D * m;
  return [lerp(a[0], b[0], u), A + B * u + D * u * u, lerp(a[2], b[2], u)];
}

// a point on the race route for a given z, offset sideways by `side` metres (left of travel = −x)
export function routePos(z, side = 0) {
  const x = pathX(z) + side;
  return [x, groundY(x, z), z];
}
// the set may override walkable heights (e.g. the stone stairs' treads)
let WALK = null;
export function setWalkOverride(fn) { WALK = fn; }
export function groundY(x, z) { const w = WALK ? WALK(x, z) : null; return w ?? heightAt(x, z); }
// yaw that faces +Z along the route at z (small turns follow the path's wiggle)
export function routeYaw(z) {
  const dx = pathX(z + 0.8) - pathX(z - 0.8);
  return Math.atan2(dx, 1.6);
}
export const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);
export function lerpAngle(a, b, u) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; }
export const v3 = (a) => a.slice();
export const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const mid3 = (a, b) => lerp3(a, b, 0.5);
