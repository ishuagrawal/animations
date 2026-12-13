// Keyframe tracks in beats. Each channel interpolates between its own keys; the ease on a key
// shapes the approach INTO that key. Values may be numbers, arrays (component-wise) or strings
// (stepped). 'cr' gives a velocity-continuous Catmull-Rom curve — used for the one-take camera.
const c1 = 1.70158 * 1.25, c3 = c1 + 1;
export const EASE = {
  lin: (t) => t,
  i: (t) => t * t,
  o: (t) => 1 - (1 - t) * (1 - t),
  io: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  i3: (t) => t * t * t,
  o3: (t) => 1 - (1 - t) ** 3,
  io3: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  o5: (t) => 1 - (1 - t) ** 5, // a "snap": most of the move in the first frames, then a soft settle
  back: (t) => 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2,
  el: (t) => (t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  step: () => 0,
};

const lerp = (a, b, t) => a + (b - a) * t;
function mix(a, b, t) {
  if (typeof a === 'number') return lerp(a, b, t);
  if (Array.isArray(a)) return a.map((v, i) => lerp(v, b[i], t));
  return t >= 1 ? b : a;
}
function hermite(p0, p1, p2, p3, t0, t1, t2, t3, t) {
  // Non-uniform Catmull-Rom as a Hermite segment between p1 and p2.
  const dt = t2 - t1, u = (t - t1) / dt;
  const m1 = (p2 - p0) / (t2 - t0 || 1), m2 = (p3 - p1) / (t3 - t1 || 1);
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * dt * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * dt * m2;
}

export class Track {
  constructor(defaults) {
    this.def = defaults;
    this.ch = {};
    this.mods = [];
  }
  // Set channel values at beat b. ease: name or fn; applies to the segment arriving at this key.
  at(b, vals, ease = 'io') {
    for (const k in vals) {
      if (!(k in this.def)) throw new Error('unknown channel ' + k);
      const list = (this.ch[k] ||= []);
      const key = { b, v: vals[k], e: ease };
      const i = list.findIndex((x) => x.b > b);
      const same = list.findIndex((x) => x.b === b);
      if (same >= 0) list[same] = key;
      else if (i < 0) list.push(key);
      else list.splice(i, 0, key);
    }
    return this;
  }
  // Pin the named channels to their current value at b (a hold before a snap).
  hold(b, names) {
    const v = {};
    for (const n of names) v[n] = this.get(n, b);
    return this.at(b, v, 'lin');
  }
  // Classic pose snap: hold the old pose until b - pre, then hit the new pose on b.
  snap(b, vals, pre = 0.18, ease = 'o5') {
    this.hold(b - pre, Object.keys(vals));
    return this.at(b, vals, ease);
  }
  // Additive procedural layer over [b0, b1): fn(b, pose, u) mutates pose.
  mod(b0, b1, fn) {
    this.mods.push({ b0, b1, fn });
    return this;
  }
  get(name, b) {
    const list = this.ch[name];
    if (!list || !list.length) return this.def[name];
    if (b <= list[0].b) return list[0].v;
    const n = list.length;
    if (b >= list[n - 1].b) return list[n - 1].v;
    let i = 0;
    while (list[i + 1].b <= b) i++;
    const a = list[i], c = list[i + 1];
    const t = (b - a.b) / (c.b - a.b);
    if (c.e === 'cr') {
      const p = list[i - 1] || a, q = list[i + 2] || c;
      const pb = list[i - 1] ? p.b : a.b - (c.b - a.b), qb = list[i + 2] ? q.b : c.b + (c.b - a.b);
      const pv = list[i - 1] ? p.v : a.v, qv = list[i + 2] ? q.v : c.v;
      if (typeof a.v === 'number') return hermite(pv, a.v, c.v, qv, pb, a.b, c.b, qb, b);
      return a.v.map((_, k) => hermite(pv[k], a.v[k], c.v[k], qv[k], pb, a.b, c.b, qb, b));
    }
    const f = typeof c.e === 'function' ? c.e : EASE[c.e];
    if (typeof a.v === 'string') return t >= 1 ? c.v : a.v;
    return mix(a.v, c.v, f(t));
  }
  pose(b) {
    const p = {};
    for (const k in this.def) {
      const v = this.get(k, b);
      p[k] = Array.isArray(v) ? v.slice() : v;
    }
    for (const m of this.mods) if (b >= m.b0 && b < m.b1) m.fn(b, p, (b - m.b0) / (m.b1 - m.b0));
    return p;
  }
}

// Deterministic value noise for shakes and boil.
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise1(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i), hash(i + 1), u) * 2 - 1;
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
