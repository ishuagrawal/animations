// Shared building blocks: math and easing, procedural surface textures, cached PBR materials,
// and small mesh builders. Everything is deterministic so any frame can be rendered on its own.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---- math ---------------------------------------------------------------------------------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (k) => k * k * (3 - 2 * k);
export const easeOut = (k) => 1 - Math.pow(1 - k, 3);
export const o5 = (k) => 1 - Math.pow(1 - k, 5);
export const easeIn = (k) => k * k * k;
export const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const back = (k) => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2);
export const backS = (s) => (k) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
export const bounce = (k) => {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};
export const hold = () => 0; // stepped key: stay on the previous value until the key's time
// 0→1→0 bump over [a, b]
export const bump = (t, a, b) => Math.sin(Math.PI * seg(t, a, b));
// damped spring settle toward 1 (k in seconds-ish units)
export const spring = (k, f = 3, d = 5) => (k <= 0 ? 0 : 1 - Math.exp(-d * k) * Math.cos(f * Math.PI * 2 * k));
// a pop: 0 before `at`, overshoots to 1 after (dur in the same units as t)
export const pop = (t, at, dur = 0.5, s = 2.2) => (t <= at ? 0 : backS(s)(seg(t, at, at + dur)));
// decaying kick that fires at `at` (1 → 0)
export const kick = (t, at, decay = 6) => (t < at ? 0 : Math.exp(-(t - at) * decay));
// a kick on every beat (or every `every` beats, offset by `off`)
export const pulse = (b, decay = 5, every = 1, off = 0) => {
  const x = (((b - off) % every) + every) % every;
  return Math.exp(-x * decay);
};
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
// smooth 1-D value noise, for handheld drift and flutter
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1;
}
// keyframes: keys = [[time, value, ease?], …]; value is a number or an array. The ease on a key
// shapes the segment arriving at it.
export function kf(t, keys, ease = smooth) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, va] = keys[i], [b, vb, e] = keys[i + 1];
    if (t < b) {
      const k = (e ?? ease)((t - a) / (b - a));
      return Array.isArray(va) ? va.map((v, j) => v + (vb[j] - v) * k) : va + (vb - va) * k;
    }
  }
  return keys[keys.length - 1][1];
}

// ---- colour -------------------------------------------------------------------------------
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
export const col = (h) => new THREE.Color(h);
export function mixHex(a, b, k) {
  return _c1.set(a).lerp(_c2.set(b), k).getHex();
}
export const css = (h, a = 1) => {
  const c = _c1.set(h);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
};
// THREE.Color.set reads hex as sRGB; these go the other way for canvas drawing of display colours
export const hexStr = (h) => '#' + (typeof h === 'number' ? h : new THREE.Color(h).getHex()).toString(16).padStart(6, '0');

export const C = {
  clawd: 0xd97757,
  clawdDeep: 0xb5543f,
  clawdLight: 0xf0a383,
  ink: 0x15111c,
  white: 0xffffff,
  cream: 0xfff4e2,
  paper: 0xf7f0e0,
};

// ---- procedural surface textures (bump / roughness detail) ----------------------------------
function noiseCanvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  draw(img.data, size);
  g.putImageData(img, 0, 0);
  return c;
}
// tileable value noise
function tnoise(R, size, cells) {
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i++) grid[i] = R();
  return (x, y) => {
    const fx = (x / size) * cells, fy = (y / size) * cells;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const ux = smooth(fx - ix), uy = smooth(fy - iy);
    const g = (a, b) => grid[(((b % cells) + cells) % cells) * cells + (((a % cells) + cells) % cells)];
    return lerp(lerp(g(ix, iy), g(ix + 1, iy), ux), lerp(g(ix, iy + 1), g(ix + 1, iy + 1), ux), uy);
  };
}
const TEXDEF = {
  // soft-touch vinyl: fine pebble
  grain: (d, s) => {
    const R = rng(11), a = tnoise(R, s, 64), b = tnoise(R, s, 128);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const v = 128 + (a(x, y) - 0.5) * 70 + (b(x, y) - 0.5) * 60 + (R() - 0.5) * 30;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
  },
  // jersey knit: columns of little V stitches
  knit: (d, s) => {
    const R = rng(12), n = tnoise(R, s, 32);
    const cw = s / 16, ch = s / 12;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = (x % cw) / cw, v = (y % ch) / ch;
      const arm = Math.abs(u - 0.5) * 2; // 0 at the centre of the stitch column
      const vv = (v + arm * 0.55) % 1; // legs of the V slope down to the centre
      const ridge = Math.sin(vv * Math.PI) ** 0.6 * (0.55 + 0.45 * Math.sin(Math.min(1, arm * 1.6) * Math.PI));
      const val = 60 + ridge * 170 + (n(x, y) - 0.5) * 30 + (R() - 0.5) * 16;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  },
  // plain weave: over-under threads
  weave: (d, s) => {
    const R = rng(13), n = tnoise(R, s, 48);
    const c = s / 32;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const cx = Math.floor(x / c), cy = Math.floor(y / c);
      const u = (x % c) / c, v = (y % c) / c;
      const over = (cx + cy) % 2 === 0;
      const t = over ? Math.sin(u * Math.PI) * (0.6 + 0.4 * Math.sin(v * Math.PI)) : Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(u * Math.PI));
      const val = 70 + t * 150 + (n(x, y) - 0.5) * 36 + (R() - 0.5) * 20;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  },
  // felt / wool: matted fibres
  felt: (d, s) => {
    const R = rng(14), a = tnoise(R, s, 24), b = tnoise(R, s, 96);
    const f = new Float32Array(s * s).fill(0.5);
    for (let k = 0; k < 9000; k++) {
      let x = R() * s, y = R() * s;
      const ang = R() * Math.PI * 2, len = 6 + R() * 18, w = (R() - 0.5) * 0.5;
      for (let j = 0; j < len; j++) {
        const xi = ((x | 0) + s) % s, yi = ((y | 0) + s) % s;
        f[yi * s + xi] += w;
        x += Math.cos(ang + j * 0.05);
        y += Math.sin(ang + j * 0.05);
      }
    }
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const val = clamp(f[y * s + x] * 0.55 + a(x, y) * 0.25 + b(x, y) * 0.2) * 255;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  },
  // paper tooth
  paper: (d, s) => {
    const R = rng(15), a = tnoise(R, s, 20), b = tnoise(R, s, 150);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const val = 140 + (a(x, y) - 0.5) * 50 + (b(x, y) - 0.5) * 60 + (R() - 0.5) * 24;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  },
  // leather: creased cells
  leather: (d, s) => {
    const R = rng(16), pts = [];
    const n = 14;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + R()) / n, (j + R()) / n]);
    const b = tnoise(R, s, 90);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const px = x / s, py = y / s;
      let d1 = 9, d2 = 9;
      const ci = Math.floor(px * n), cj = Math.floor(py * n);
      for (let oj = -1; oj <= 1; oj++) for (let oi = -1; oi <= 1; oi++) {
        const ii = (ci + oi + n) % n, jj = (cj + oj + n) % n;
        const p = pts[jj * n + ii];
        let dx = Math.abs(p[0] - px), dy = Math.abs(p[1] - py);
        dx = Math.min(dx, 1 - dx);
        dy = Math.min(dy, 1 - dy);
        const dd = Math.hypot(dx, dy);
        if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
      }
      const edge = clamp((d2 - d1) * n * 2.2);
      const val = 60 + edge * 150 + (b(x, y) - 0.5) * 40;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  },
  // brushed metal: long streaks
  brushed: (d, s) => {
    const R = rng(17);
    const rows = new Float32Array(s);
    for (let y = 0; y < s; y++) rows[y] = R();
    const a = tnoise(R, s, 6);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const val = 120 + (rows[y] - 0.5) * 90 + (a(x, y * 40) - 0.5) * 40;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  },
  // wood: grain lines (used as bump and as a darkening map)
  wood: (d, s) => {
    const R = rng(18), a = tnoise(R, s, 5), b = tnoise(R, s, 80);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const warp = a(x, y) * 0.9;
      const ring = Math.sin(((y / s) * 26 + warp * 3.2) * Math.PI * 2) * 0.5 + 0.5;
      const val = 196 + (ring - 0.5) * 44 + (b(x * 0.25, y * 3) - 0.5) * 40;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  },
  // corduroy / rib
  rib: (d, s) => {
    const R = rng(19), n = tnoise(R, s, 60);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const t = Math.sin(((x / s) * 24) * Math.PI * 2) * 0.5 + 0.5;
      const val = 70 + t ** 0.7 * 150 + (n(x, y) - 0.5) * 40 + (R() - 0.5) * 20;
      const i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  },
};
const texCache = new Map();
// A tiling bump texture. `rep` = tiles per world unit (UVs on our meshes are in world units).
export function surf(name, rep = 4, color = false) {
  const key = name + rep + color;
  let t = texCache.get(key);
  if (!t) {
    let base = texCache.get('c:' + name);
    if (!base) texCache.set('c:' + name, (base = noiseCanvas(512, TEXDEF[name])));
    t = new THREE.CanvasTexture(base);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
  }
  return t;
}

// ---- materials (cached) ---------------------------------------------------------------------
// kind → physical look. Colours are display (sRGB) hex.
const KIND = {
  vinyl: { roughness: 0.58, sheen: 0.3, sheenRoughness: 0.5, bump: ['grain', 9, 0.6] },
  plastic: { roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 },
  gloss: { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 },
  matte: { roughness: 0.9 },
  rubber: { roughness: 0.8, bump: ['grain', 14, 0.3] },
  knit: { roughness: 0.96, sheen: 1, sheenRoughness: 0.75, bump: ['knit', 3.2, 2.4] },
  weave: { roughness: 0.92, sheen: 0.8, sheenRoughness: 0.7, bump: ['weave', 3, 1.8] },
  felt: { roughness: 1, sheen: 1, sheenRoughness: 0.9, bump: ['felt', 2.2, 1.6] },
  rib: { roughness: 0.95, sheen: 0.9, sheenRoughness: 0.8, bump: ['rib', 1.6, 2] },
  leather: { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, bump: ['leather', 2.2, 1.4] },
  paper: { roughness: 0.92, bump: ['paper', 2, 0.5] },
  wood: { roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.4, bump: ['wood', 0.9, 0.45], map: ['wood', 0.9] },
  metal: { roughness: 0.28, metalness: 1 },
  brushed: { roughness: 0.42, metalness: 1, bump: ['brushed', 2, 0.5] },
  chrome: { roughness: 0.06, metalness: 1 },
  gold: { roughness: 0.22, metalness: 1 },
  ceramic: { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 },
  glass: { roughness: 0.04, metalness: 0, transparent: true, opacity: 0.13, clearcoat: 1, depthWrite: false, envMapIntensity: 2.2 },
  screen: { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 },
};
const mats = new Map();
export function M(color, kind = 'plastic', o = {}) {
  if (color && color.isMaterial) return color;
  const key = color + kind + JSON.stringify(o);
  let m = mats.get(key);
  if (!m) {
    const k = KIND[kind] ?? {};
    const { bump: bm, map: mp, ...rest } = k;
    m = new THREE.MeshPhysicalMaterial({ color, sheenColor: mixHex(color, 0xffffff, 0.45), ...rest });
    if (bm && !o.noBump) {
      m.bumpMap = surf(bm[0], bm[1] * (o.rep ?? 1));
      m.bumpScale = bm[2] * (o.bump ?? 1);
    }
    if (mp) m.map = surf(mp[0], mp[1] * (o.rep ?? 1), true);
    if (o.emissive !== undefined) {
      m.emissive = new THREE.Color(o.emissive);
      m.emissiveIntensity = o.ei ?? 1;
    }
    if (o.opacity !== undefined) {
      m.transparent = true;
      m.opacity = o.opacity;
    }
    for (const p of ['roughness', 'metalness', 'clearcoat', 'side', 'depthWrite', 'flatShading', 'envMapIntensity', 'sheen', 'toneMapped']) if (o[p] !== undefined) m[p] = o[p];
    mats.set(key, m);
  }
  return m;
}
// a glowing surface: colour doubles as emission (drives the bloom)
export const glow = (color, ei = 2, o = {}) => M(0x000000, 'matte', { emissive: color, ei, ...o });
// an un-cached copy for materials that get animated (opacity, emissive pulses)
export const own = (m) => m.clone();

// ---- geometry ---------------------------------------------------------------------------------
// Give a geometry world-unit UVs by box projection so bump textures have even density everywhere.
export function uvBox(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else if (ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const geos = new Map();
function boxGeo(w, h, d, r, s) {
  const key = [w, h, d, r, s].map((v) => v.toFixed(4)).join();
  let g = geos.get(key);
  if (!g) {
    g = uvBox(r > 0 ? new RoundedBoxGeometry(w, h, d, s, r) : new THREE.BoxGeometry(w, h, d));
    geos.set(key, g);
  }
  return g;
}
function place(m, parent, x, y, z, o) {
  m.position.set(x, y, z);
  if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  if (o.name) m.name = o.name;
  if (parent) parent.add(m);
  return m;
}
const asMat = (c, o) => (c && c.isMaterial ? c : M(c, o.kind ?? 'plastic', o.mat ?? {}));
export function box(parent, w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
  const min = Math.min(w, h, d);
  const r = Math.min(o.r ?? min * 0.14, min / 2 - 1e-4);
  return place(new THREE.Mesh(boxGeo(w, h, d, r, o.seg ?? 3), asMat(color, o)), parent, x, y, z, o);
}
export function cyl(parent, rt, rb, h, color, x = 0, y = 0, z = 0, o = {}) {
  const g = new THREE.CylinderGeometry(rt, rb, h, o.segs ?? 32, 1, o.open ?? false, o.th0 ?? 0, o.th ?? Math.PI * 2);
  if (o.wuv !== false) uvBox(g);
  return place(new THREE.Mesh(g, asMat(color, o)), parent, x, y, z, o);
}
export function ball(parent, r, color, x = 0, y = 0, z = 0, o = {}) {
  const g = new THREE.SphereGeometry(r, o.segs ?? 28, o.rings ?? 18, 0, Math.PI * 2, o.ph0 ?? 0, o.ph ?? Math.PI);
  uvBox(g);
  const m = place(new THREE.Mesh(g, asMat(color, o)), parent, x, y, z, o);
  if (o.sc) m.scale.set(o.sc[0], o.sc[1], o.sc[2]);
  return m;
}
export function cone(parent, r, h, color, x = 0, y = 0, z = 0, o = {}) {
  return place(new THREE.Mesh(uvBox(new THREE.ConeGeometry(r, h, o.segs ?? 28)), asMat(color, o)), parent, x, y, z, o);
}
export function torus(parent, R, r, color, x = 0, y = 0, z = 0, o = {}) {
  return place(new THREE.Mesh(new THREE.TorusGeometry(R, r, o.rs ?? 14, o.ts ?? 40, o.arc ?? Math.PI * 2), asMat(color, o)), parent, x, y, z, o);
}
// a tube through points (arrays or Vector3s)
export function tube(parent, pts, r, color, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]))), o.closed ?? false, 'catmullrom', o.tension ?? 0.5);
  const g = new THREE.TubeGeometry(curve, o.segs ?? pts.length * 8, r, o.rs ?? 10, o.closed ?? false);
  return place(new THREE.Mesh(g, asMat(color, o)), parent, 0, 0, 0, o);
}
// revolve a profile [[r, y], …] around Y
export function lathe(parent, prof, color, x = 0, y = 0, z = 0, o = {}) {
  const g = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), o.segs ?? 36);
  if (o.wuv !== false) uvBox(g);
  return place(new THREE.Mesh(g, asMat(color, { ...o, mat: { side: THREE.DoubleSide, ...(o.mat ?? {}) } })), parent, x, y, z, o);
}
// extrude a 2-D outline [[x, y], …] (or a THREE.Shape) along Z
export function extr(parent, outline, depth, color, x = 0, y = 0, z = 0, o = {}) {
  const shape = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], p[1])));
  const b = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: o.curve ?? 12 });
  g.translate(0, 0, -depth / 2);
  uvBox(g);
  return place(new THREE.Mesh(g, asMat(color, o)), parent, x, y, z, o);
}
export function group(parent, x = 0, y = 0, z = 0, rot) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (rot) g.rotation.set(rot[0], rot[1], rot[2]);
  if (parent) parent.add(g);
  return g;
}
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- canvas textures ----------------------------------------------------------------------------
export const DISPLAY = 'Anton';
export const MONO = 'JetBrains Mono';
export const ROUND = 'Fredoka';
export const HAND = 'Caveat';
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (draw) draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData = { c, g, redraw: (fn) => { g.clearRect(0, 0, w, h); fn(g, w, h); t.needsUpdate = true; } };
  return t;
}
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
// A flat plane with a canvas drawn on it.
//   glow: n  → emissive screen (unlit look, drives bloom) · alpha → cut-out/transparent · lit by default
export function panel(parent, w, h, px, draw, x = 0, y = 0, z = 0, o = {}) {
  const tex = canvasTex(Math.round(px), Math.round((px * h) / w), draw);
  const m = o.glow
    ? new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: o.glow, roughness: 0.4, transparent: !!o.alpha, alphaMap: null, side: o.side ?? THREE.FrontSide })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? 0.85, transparent: !!o.alpha, alphaTest: o.alpha ? 0.03 : 0, side: o.side ?? THREE.FrontSide });
  if (o.glow && o.alpha) {
    m.map = tex; // alpha comes from the map
    m.color.set(0xffffff);
    m.alphaTest = 0.03;
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z);
  if (o.rot) mesh.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
  mesh.castShadow = o.cast ?? false;
  mesh.receiveShadow = !o.glow;
  mesh.userData.tex = tex;
  if (parent) parent.add(mesh);
  return mesh;
}

// ---- camera -------------------------------------------------------------------------------------
export function setCam(cam, p, t, fov = 28, roll = 0) {
  cam.position.set(p[0], p[1], p[2]);
  cam.up.set(Math.sin(roll), Math.cos(roll), 0);
  cam.lookAt(t[0], t[1], t[2]);
  if (cam.fov !== fov) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}
// blend two camera setups {p, t, fov, roll}
export function mixCam(A, B, k) {
  const L3 = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  return { p: L3(A.p, B.p), t: L3(A.t, B.t), fov: lerp(A.fov ?? 28, B.fov ?? 28, k), roll: lerp(A.roll ?? 0, B.roll ?? 0, k) };
}
// handheld: a little drift plus trauma² shake, deterministic in time
export function shakeCam(c, t, trauma = 0, drift = 0) {
  const s = trauma * trauma;
  const n = (i, f) => noise1(t * f, i);
  return {
    p: [c.p[0] + n(1, 0.5) * drift + n(4, 19) * s * 0.16, c.p[1] + n(2, 0.43) * drift + n(5, 23) * s * 0.16, c.p[2] + n(3, 0.37) * drift],
    t: [c.t[0] + n(6, 17) * s * 0.12, c.t[1] + n(7, 21) * s * 0.12, c.t[2]],
    fov: c.fov,
    roll: (c.roll ?? 0) + n(8, 15) * s * 0.035,
  };
}
