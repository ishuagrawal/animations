// Timing, easing, randomness. Every frame is a pure function of time.
export const W = 1920, H = 1080, FPS = 30;

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const mixA = (p, q, t) => p.map((v, i) => lerp(v, q[i], t));
export const rad = d => d * Math.PI / 180;

export const ease = {
  lin: t => t,
  in: t => t * t * t,
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  in2: t => t * t,
  out2: t => 1 - (1 - t) * (1 - t),
  inOut2: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  out4: t => 1 - Math.pow(1 - t, 4),
  in4: t => t * t * t * t,
  out5: t => 1 - Math.pow(1 - t, 5),
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: t => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t, s = 1.70158) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2)),
  inBack: (t, s = 1.70158) => (t <= 0 ? 0 : t >= 1 ? 1 : (s + 1) * t * t * t - s * t * t),
  outElastic: t => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  outBounce: t => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

// progress through [a,b] with easing
export const seg = (t, a, b, f = ease.inOut) => f(inv(a, b, t));
// 0→1→0 window with separate attack/release
export const win = (t, a, b, atk = 0.2, rel = 0.2) => Math.min(smooth(a, a + atk, t), 1 - smooth(b - rel, b, t));

// Paper-like settle: an under-damped spring step response (0 → 1 with overshoot + wobble).
// freq in Hz, damp 0..1 (smaller = floppier). Analytic, so seekable.
export function spring(t, freq = 3.2, damp = 0.32) {
  if (t <= 0) return 0;
  const w = TAU * freq, wd = w * Math.sqrt(Math.max(1e-4, 1 - damp * damp));
  return 1 - Math.exp(-damp * w * t) * (Math.cos(wd * t) + (damp * w / wd) * Math.sin(wd * t));
}
// Decaying wobble (0 at t=0, rings, dies out): for flaps after a hit.
export const wobble = (t, freq = 5, decay = 6) => (t <= 0 ? 0 : Math.exp(-decay * t) * Math.sin(TAU * freq * t));

// Hold drawings for n frames ("on twos")
export const onN = (t, n = 2) => Math.floor(t * FPS / n + 1e-6) * n / FPS;

// Keyframes: [[time, value, easeIntoThisKey?], ...]; values may be numbers or arrays
export function key(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    const [t1, v1, e] = list[i];
    if (t <= t1) {
      const [t0, v0] = list[i - 1];
      const p = (e || ease.inOut)(inv(t0, t1, t));
      return Array.isArray(v0) ? v0.map((x, j) => lerp(x, v1[j], p)) : lerp(v0, v1, p);
    }
  }
  return list[list.length - 1][1];
}

// Catmull-Rom through points (arrays), u in [0,1] over the whole list.
export function catmull(pts, u) {
  const n = pts.length - 1;
  const x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f * f * f));
}

// deterministic hash -> [0,1)
export function hash(n) {
  n = (n | 0) ^ 0x9e3779b9;
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
export const hash2 = (a, b) => hash(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663));
export const hash3 = (a, b, c) => hash(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791));
export function rng(seed) {
  let s = seed >>> 0 || 1;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.gauss = () => (r() + r() + r() + r() - 2) / 2; // ~[-1,1], bell-shaped
  return r;
}
// smooth 1D value noise in [-1,1]
export function noise(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash2(i, seed) * 2 - 1, hash2(i + 1, seed) * 2 - 1, u);
}
// smooth 2D value noise in [0,1]
export function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash3(xi, yi, seed), b = hash3(xi + 1, yi, seed), c = hash3(xi, yi + 1, seed), d = hash3(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm2(x, y, oct = 4, seed = 0) {
  let a = 0, amp = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { a += amp * noise2(x, y, seed + i * 17); n += amp; x *= 2.03; y *= 2.03; amp *= 0.5; }
  return a / n;
}
// smooth handheld-style drift (camera breathing), amplitude ~1
export const drift = (t, seed = 1, freq = 0.35) => noise(t * freq, seed) * 0.6 + noise(t * freq * 2.3, seed + 5) * 0.3 + noise(t * freq * 5.1, seed + 9) * 0.1;
// decaying impulse triggered at time t0
export function hit(t, t0, amp = 1, dur = 0.5) {
  if (t < t0 || t > t0 + dur) return 0;
  return amp * Math.pow(1 - (t - t0) / dur, 2);
}
// decaying shake vector for impacts
export function shakeV(t, t0, amp, dur = 0.5, freq = 28, seed = 3) {
  const a = hit(t, t0, amp, dur);
  if (!a) return [0, 0, 0];
  return [noise(t * freq, seed) * a, noise(t * freq, seed + 31) * a, noise(t * freq, seed + 77) * a];
}
