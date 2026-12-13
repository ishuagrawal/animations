// Pure, deterministic animation math. Everything in the film is a function of time t (seconds).
// No state, no Date.now(), no Math.random() — use rand.js for seeded randomness.

export const PI = Math.PI;
export const TAU = Math.PI * 2;

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const invLerp = (a, b, x) => (b === a ? 0 : (x - a) / (b - a));
/** 0..1 progress of t through [a,b], clamped. */
export const prog = (t, a, b) => clamp(invLerp(a, b, t));
export const smoothstep = (a, b, x) => { const k = prog(x, a, b); return k * k * (3 - 2 * k); };
export const smootherstep = (a, b, x) => { const k = prog(x, a, b); return k * k * k * (k * (k * 6 - 15) + 10); };
/** 0 → 1 → 0 window: rises over [a, a+fadeIn], holds, falls over [b-fadeOut, b]. */
export const window01 = (t, a, b, fadeIn = 0.2, fadeOut = 0.2) =>
  Math.min(smoothstep(a, a + fadeIn, t), 1 - smoothstep(b - fadeOut, b, t));

// ---- easing curves: f(0)=0, f(1)=1 ----
export const linear = (k) => k;
export const inQuad = (k) => k * k;
export const outQuad = (k) => 1 - (1 - k) * (1 - k);
export const inOutQuad = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
export const inCubic = (k) => k * k * k;
export const outCubic = (k) => 1 - Math.pow(1 - k, 3);
export const inOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const outQuart = (k) => 1 - Math.pow(1 - k, 4);
export const inOutQuart = (k) => (k < 0.5 ? 8 * k * k * k * k : 1 - Math.pow(-2 * k + 2, 4) / 2);
export const outExpo = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
export const inOutExpo = (k) => k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? Math.pow(2, 20 * k - 10) / 2 : (2 - Math.pow(2, -20 * k + 10)) / 2;
export const inSine = (k) => 1 - Math.cos((k * PI) / 2);
export const outSine = (k) => Math.sin((k * PI) / 2);
export const inOutSine = (k) => -(Math.cos(PI * k) - 1) / 2;
export const outBack = (k, s = 1.70158) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
export const inBack = (k, s = 1.70158) => (s + 1) * k * k * k - s * k * k;
export const inOutBack = (k, s = 1.70158) => {
  const c = s * 1.525;
  return k < 0.5 ? (Math.pow(2 * k, 2) * ((c + 1) * 2 * k - c)) / 2 : (Math.pow(2 * k - 2, 2) * ((c + 1) * (k * 2 - 2) + c) + 2) / 2;
};
export const outElastic = (k) => k <= 0 ? 0 : k >= 1 ? 1 : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * PI) / 3)) + 1;
export const outBounce = (k) => {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};
export const EASES = { linear, inQuad, outQuad, inOutQuad, inCubic, outCubic, inOutCubic, outQuart, inOutQuart, outExpo, inOutExpo, inSine, outSine, inOutSine, outBack, inBack, inOutBack, outElastic, outBounce };

/** Ease t through [a,b] with curve `e` (function or EASES key). Returns 0..1 (outBack/outElastic may overshoot). */
export const ease = (t, a, b, e = inOutSine) => (typeof e === 'string' ? EASES[e] : e)(prog(t, a, b));

/**
 * Keyframe track. keys: [[t, value, easeIntoThisKey?], ...] sorted by t.
 * value may be a number or an array of numbers. Ease names or functions accepted (default inOutSine).
 * Before the first key → first value, after the last key → last value.
 *   const x = track([[0, 0], [1.2, 3, 'outBack'], [2, 3]]);  x(t)
 */
export function track(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, e] = keys[i];
      if (t <= t1) {
        const [t0, v0] = keys[i - 1];
        const fn = e ? (typeof e === 'string' ? EASES[e] : e) : inOutSine;
        const k = fn(t1 === t0 ? 1 : (t - t0) / (t1 - t0));
        if (Array.isArray(v0)) return v0.map((a, j) => a + (v1[j] - a) * k);
        return v0 + (v1 - v0) * k;
      }
    }
    return keys[keys.length - 1][1];
  };
}

/** Step track (no interpolation): returns the value of the last key whose time <= t. Good for eye shapes. */
export function steps(keys) {
  return (t) => {
    let v = keys[0][1];
    for (const [tk, vk] of keys) { if (t >= tk) v = vk; else break; }
    return v;
  };
}

/**
 * Closed-form damped spring step response, 0 → 1 with overshoot. Starts at t0.
 * freq in Hz, damping ratio zeta (0.3 bouncy, 0.6 snappy, 1 critical).
 */
export function spring(t, t0, freq = 2.5, zeta = 0.45) {
  const x = t - t0;
  if (x <= 0) return 0;
  const w = TAU * freq;
  if (zeta >= 1) return 1 - Math.exp(-w * x) * (1 + w * x);
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * x) * (Math.cos(wd * x) + ((zeta * w) / wd) * Math.sin(wd * x));
}

/** Decaying oscillation kicked at t0: amplitude 1 at kick, returns to 0. Great for jiggle/settle after a landing. */
export function wobble(t, t0, freq = 3, decay = 4) {
  const x = t - t0;
  if (x < 0) return 0;
  return Math.sin(TAU * freq * x) * Math.exp(-decay * x);
}

/** Ballistic hop: 0 at a, peak `height` at the middle, 0 at b. Parabolic (physically honest). */
export function hop(t, a, b, height = 1) {
  if (t <= a || t >= b) return 0;
  const k = (t - a) / (b - a);
  return 4 * height * k * (1 - k);
}

// ---- smooth value noise (deterministic) ----
function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); }
/** Smooth 1-D noise in [-1,1]. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1(i + seed * 57.3), hash1(i + 1 + seed * 57.3), u) * 2 - 1;
}
/** Fractal 1-D noise in ~[-1,1]. */
export function fbm1(x, seed = 0, oct = 3) {
  let a = 0.5, s = 0, n = 0;
  for (let o = 0; o < oct; o++) { s += a * noise1(x, seed + o * 13.1); n += a; x *= 2.03; a *= 0.5; }
  return s / n;
}

/**
 * Natural automatic blinking. Returns blink amount 0..1 (1 = fully closed) for a character.
 * Blinks every ~2.5–4.5 s (seeded), each blink lasts ~0.14 s (2 frames close, 2 frames open @30fps).
 */
export function autoBlink(t, seed = 0) {
  let acc = 0.4 + hash1(seed * 3.1) * 1.5;
  for (let i = 0; i < 400 && acc < t + 1; i++) {
    const d = t - acc;
    if (d >= 0 && d < 0.14) return d < 0.06 ? d / 0.06 : 1 - (d - 0.06) / 0.08;
    acc += 2.5 + hash1(seed * 7.7 + i * 1.37) * 2.0;
  }
  return 0;
}

/** Shortest-angle lerp for yaw. */
export function lerpAngle(a, b, k) {
  let d = ((b - a + PI) % TAU + TAU) % TAU - PI;
  return a + d * k;
}
