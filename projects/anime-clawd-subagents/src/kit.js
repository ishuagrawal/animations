// Small helpers shared by every module: maths, easing, deterministic noise, mesh builders.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const remap = (x, a, b) => clamp((x - a) / (b - a));
export const ease = {
  lin: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  outBack: (t) => { const c = 1.9; const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; },
  out3: (t) => 1 - Math.pow(1 - t, 3),
  in3: (t) => t * t * t,
};
export const TAU = Math.PI * 2;

// deterministic hash / value noise
export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export function noise1(x) { const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u); }

// step time: characters animate "on twos" (12 drawings a second) like the reference's cel work
export const onTwos = (t) => Math.floor(t * 12 + 1e-6) / 12;
export const onThrees = (t) => Math.floor(t * 8 + 1e-6) / 8;

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}

const rbCache = new Map();
export function rboxGeo(w, h, d, r = 0.02, seg = 3) {
  const k = [w, h, d, r, seg].map((v) => +v.toFixed(4)).join(',');
  if (!rbCache.has(k)) rbCache.set(k, new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)));
  return rbCache.get(k);
}

// mesh(geo, mat, parent, [x,y,z], [rx,ry,rz], opts) — opts: cast, recv, line (outline weight 0..1), layer
export function mesh(geo, mat, parent, p = [0, 0, 0], r = [0, 0, 0], o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(p[0], p[1], p[2]);
  m.rotation.set(r[0], r[1], r[2]);
  if (o.scale) Array.isArray(o.scale) ? m.scale.set(...o.scale) : m.scale.setScalar(o.scale);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  m.userData.line = o.line ?? 1;
  if (o.noLine) m.layers.set(mat?.userData?.glass ? 2 : 1);
  if (parent) parent.add(m);
  return m;
}
export const box = (parent, w, h, d, mat, x = 0, y = 0, z = 0, o = {}) =>
  mesh(o.r === 0 ? new THREE.BoxGeometry(w, h, d) : rboxGeo(w, h, d, o.r ?? 0.02, o.seg ?? 3), mat, parent, [x, y, z], o.rot ?? [0, 0, 0], o);

// lathe from a profile of [radius, y] pairs
export function latheGeo(pts, seg = 48) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);
}

// a catenary / bezier tube
export function tubeGeo(points, radius = 0.02, seg = 32, rseg = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, seg, radius, rseg, false);
}

export function shape2(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

// keyframe track: [[t, value], ...] (numbers or arrays), eased per segment with optional easing name
export function track(keys, t, e = 'inOut') {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1, en] = keys[i + 1];
    if (t <= t1) {
      const u = ease[en ?? e]((t - t0) / Math.max(t1 - t0, 1e-6));
      return Array.isArray(v0) ? v0.map((v, j) => lerp(v, v1[j], u)) : lerp(v0, v1, u);
    }
  }
  return keys[keys.length - 1][1];
}

// colour keyframes (hex) → THREE.Color (linear), smooth between
const _c0 = new THREE.Color(), _c1 = new THREE.Color();
export function colorTrack(keys, t, out = new THREE.Color()) {
  if (t <= keys[0][0]) return out.set(keys[0][1]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    if (t <= t1) {
      const u = ease.sine((t - t0) / (t1 - t0));
      _c0.set(a); _c1.set(b);
      return out.copy(_c0).lerp(_c1, u);
    }
  }
  return out.set(keys[keys.length - 1][1]);
}

// canvas texture helper
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
