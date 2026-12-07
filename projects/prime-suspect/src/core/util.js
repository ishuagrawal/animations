// Deterministic maths: every frame is a pure function of its time.
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = invLerp(a, b, x); return t * t * (3 - 2 * t); };
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const ease = {
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outBack: (t, s = 1.9) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  inBack: (t, s = 1.9) => (s + 1) * t * t * t - s * t * t,
  outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  inExpo: t => t <= 0 ? 0 : Math.pow(2, 10 * t - 10),
};
export const tween = (t, a, b, from, to, e = ease.inOut) => lerp(from, to, e(invLerp(a, b, t)));

// Piecewise keyframes: [[time, value, easing?], ...]
export function keys(t, k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) {
      const [t0, v0] = k[i - 1], [t1, v1, e = ease.inOut] = k[i];
      const u = e((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((v, j) => lerp(v, v1[j], u)) : lerp(v0, v1, u);
    }
  }
  return k[k.length - 1][1];
}

// Damped spring response to a unit step: used for landings, slams and overshoot.
export const spring = (t, freq = 3, damp = 6) => t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(TAU * freq * t);
export const wobble = (t, freq = 5, damp = 5) => t <= 0 ? 0 : Math.exp(-damp * t) * Math.sin(TAU * freq * t);

export function rng(seed = 1) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.int = (lo, hi) => Math.floor(r.range(lo, hi + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.sign = () => r() < .5 ? -1 : 1;
  return r;
}

export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// Smooth value noise in 1D, range -1..1: handheld camera and flicker.
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1;
}
export const shake = (t, amp, freq = 14, seed = 0) => [noise1(t * freq, seed + 1) * amp, noise1(t * freq, seed + 2) * amp, noise1(t * freq, seed + 3) * amp];

// Animation "on twos": poses update 12 times a second while the camera moves at 24.
export const onTwos = t => Math.floor(t * 12 + 1e-6) / 12;

// Smooth path through timed points (Catmull-Rom with time-aware tangents): camera and flight paths.
export function spline(t, k) {
  const n = k.length;
  if (t <= k[0][0]) return k[0][1].slice();
  if (t >= k[n - 1][0]) return k[n - 1][1].slice();
  let i = 1;
  while (k[i][0] < t) i++;
  const [t0, p0] = k[i - 1], [t1, p1] = k[i];
  const tan = j => {
    const a = k[Math.max(0, j - 1)], b = k[Math.min(n - 1, j + 1)];
    return k[j][1].map((_, c) => (b[1][c] - a[1][c]) / Math.max(1e-6, b[0] - a[0]));
  };
  const m0 = tan(i - 1), m1 = tan(i), h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  return p0.map((_, c) => (2 * u3 - 3 * u2 + 1) * p0[c] + (u3 - 2 * u2 + u) * h * m0[c] + (-2 * u3 + 3 * u2) * p1[c] + (u3 - u2) * h * m1[c]);
}
