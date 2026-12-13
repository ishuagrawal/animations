// Shared building blocks: math, easing, cached materials/geometry, text textures, sky and lights.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (k) => k * k * (3 - 2 * k);
export const easeOut = (k) => 1 - Math.pow(1 - k, 3);
export const easeIn = (k) => k * k * k;
export const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const back = (k) => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2);
export const bounce = (k) => {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};
// 0→1→0 bump over [a, b]
export const bump = (t, a, b) => Math.sin(Math.PI * seg(t, a, b));
// springy settle toward 1
export const spring = (k, f = 3, d = 5) => (k <= 0 ? 0 : 1 - Math.exp(-d * k) * Math.cos(f * Math.PI * 2 * k));
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- palette -------------------------------------------------------------------------
export const C = {
  claude: 0xf08c55,
  claudeDark: 0xb85a30,
  ink: 0x2a2233,
  cream: 0xfff3e0,
  paper: 0xfaf6ee,
  wood: 0xc99562,
  woodDark: 0x9a6a42,
  teal: 0x4fb3a6,
  mint: 0xa8e0cf,
  sky: 0x8fd0f0,
  navy: 0x27324f,
  plum: 0x5b3f6e,
  pink: 0xf5a9b8,
  rose: 0xe86a7a,
  yellow: 0xffd166,
  leaf: 0x6fbf73,
  steel: 0xb9c2cc,
  steelDark: 0x6c7684,
  white: 0xffffff,
  muniRed: 0xd2413a,
};

// ---- materials & geometry (cached) -----------------------------------------------------
const mats = new Map();
export function mat(color, o = {}) {
  if (color && color.isMaterial) return color;
  const key = color + JSON.stringify(o);
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.rough ?? 0.82,
      metalness: o.metal ?? 0,
      emissive: o.emissive ?? 0x000000,
      emissiveIntensity: o.ei ?? 1,
      transparent: o.opacity !== undefined,
      opacity: o.opacity ?? 1,
      depthWrite: o.depthWrite ?? true,
    });
    mats.set(key, m);
  }
  return m;
}
// a glowing surface (lamp, screen backlight): colour doubles as emission
export const glow = (color, ei = 2) => mat(color, { emissive: color, ei });

const geos = new Map();
function boxGeo(w, h, d, r) {
  const key = [w, h, d, r].map((v) => v.toFixed(4)).join();
  let g = geos.get(key);
  if (!g) {
    g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
    geos.set(key, g);
  }
  return g;
}
export function box(parent, w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
  const min = Math.min(w, h, d);
  const r = Math.min(o.r ?? min * 0.14, min / 2 - 1e-4);
  const m = new THREE.Mesh(boxGeo(w, h, d, r), mat(color, o));
  m.position.set(x, y, z);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  if (parent) parent.add(m);
  return m;
}
export function cyl(parent, rt, rb, h, color, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 20), mat(color, o));
  m.position.set(x, y, z);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  if (parent) parent.add(m);
  return m;
}
export function ball(parent, r, color, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat(color, o));
  m.position.set(x, y, z);
  m.castShadow = o.cast ?? true;
  if (parent) parent.add(m);
  return m;
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}

// ---- canvas textures ---------------------------------------------------------------------
export const FONT = 'Fredoka';
export const MONO = 'JetBrains Mono';
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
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
// A flat plane with a canvas drawn on it. `lit: false` → unlit (screens, signs that glow).
export function panel(parent, w, h, px, draw, x = 0, y = 0, z = 0, o = {}) {
  const tex = canvasTex(Math.round(px), Math.round((px * h) / w), draw);
  const m = o.glow
    ? new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: o.glow, roughness: 0.6, transparent: !!o.alpha })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, transparent: !!o.alpha, alphaTest: o.alpha ? 0.02 : 0 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = !o.glow;
  mesh.userData.tex = tex;
  if (parent) parent.add(mesh);
  return mesh;
}
// Single-line text sign; returns the mesh. Width derived from text.
export function sign(parent, text, hWorld, o = {}, x = 0, y = 0, z = 0) {
  const fs = 96;
  const font = `${o.weight ?? 600} ${fs}px ${o.font ?? FONT}`;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const padX = o.padX ?? 36, padY = o.padY ?? 22;
  const tw = Math.ceil(probe.measureText(text).width) + padX * 2;
  const th = fs + padY * 2;
  const wWorld = (hWorld * tw) / th;
  return panel(parent, wWorld, hWorld, tw, (g, w, h) => {
    if (o.bg) {
      g.fillStyle = o.bg;
      rr(g, 0, 0, w, h, o.radius ?? 18);
      g.fill();
    }
    g.font = font;
    g.fillStyle = o.color ?? '#2a2233';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(text, w / 2, h / 2 + fs * 0.04);
  }, x, y, z, { alpha: !o.bg || (o.radius ?? 18) > 0, glow: o.glow });
}

// ---- sky + lights ------------------------------------------------------------------------
export function sky(scene, stops) {
  // stops: [low, mid, high, top] hex colours from horizon to zenith
  const u = {
    c0: { value: new THREE.Color(stops[0]) },
    c1: { value: new THREE.Color(stops[1]) },
    c2: { value: new THREE.Color(stops[2]) },
    c3: { value: new THREE.Color(stops[3]) },
    gain: { value: 1 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 c0,c1,c2,c3; uniform float gain;
      void main(){ float h = normalize(vP).y; vec3 c = mix(c0, c1, smoothstep(-0.02, 0.10, h));
      c = mix(c, c2, smoothstep(0.08, 0.32, h)); c = mix(c, c3, smoothstep(0.28, 0.85, h)); gl_FragColor = vec4(c * gain, 1.0); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m);
  dome.renderOrder = -10;
  scene.add(dome);
  return {
    dome,
    set(a, b, k) {
      for (let i = 0; i < 4; i++) u['c' + i].value.set(a[i]).lerp(new THREE.Color(b[i]), k);
    },
    u,
  };
}
export function lights(scene, o = {}) {
  const hemi = new THREE.HemisphereLight(o.sky ?? 0xdfeeff, o.ground ?? 0xc8a98a, o.hemi ?? 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(o.sun ?? 0xfff1dc, o.sunI ?? 2.6);
  const d = o.dir ?? [4, 8, 5];
  sun.position.set(d[0], d[1], d[2]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = o.area ?? 8;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  return { hemi, sun };
}
export function setCam(cam, p, t, fov = 30, roll = 0) {
  cam.position.set(p[0], p[1], p[2]);
  cam.up.set(Math.sin(roll), Math.cos(roll), 0);
  cam.lookAt(t[0], t[1], t[2]);
  if (cam.fov !== fov) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}
// interpolate between two camera setups {p, t, fov}
export function moveCam(cam, A, B, k) {
  const L = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  setCam(cam, L(A.p, B.p), L(A.t, B.t), lerp(A.fov ?? 30, B.fov ?? 30, k), lerp(A.roll ?? 0, B.roll ?? 0, k));
}

// give a character its own copies of the materials, flagged for the rim light
const rimCache = new Map();
export function rimify(root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
    let m = rimCache.get(o.material);
    if (!m) {
      m = o.material.clone();
      m.userData = { rim: true };
      rimCache.set(o.material, m);
    }
    o.material = m;
  });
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
// Analytic particle burst (deterministic, scrub-safe): n little boxes thrown from a point.
export function burst(parent, n, colors, seed = 1, o = {}) {
  const R = rng(seed);
  const parts = [];
  for (let i = 0; i < n; i++) {
    const s = (o.size ?? 0.05) * (0.6 + R() * 0.8);
    const m = box(parent, s, s * (o.flat ? 0.25 : 1), s, colors[i % colors.length], 0, 0, 0, { r: s * 0.1, cast: false, ...(o.mat ?? {}) });
    m.visible = false;
    const a = R() * Math.PI * 2, up = (o.up ?? 2.4) * (0.5 + R() * 0.8), sp = (o.spread ?? 1.2) * (0.3 + R() * 0.9);
    parts.push({ m, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up, rx: R() * 9, rz: R() * 9, d: R() * (o.stagger ?? 0) });
  }
  const G = o.gravity ?? 6;
  return {
    parts,
    // t = seconds since the burst; origin [x,y,z]; floor = y at which pieces rest
    update(t, origin, floor = -99, life = 99) {
      for (const p of parts) {
        const u = t - p.d;
        const on = u > 0 && u < life;
        p.m.visible = on;
        if (!on) continue;
        let y = origin[1] + p.vy * u - 0.5 * G * u * u;
        let k = u;
        if (y < floor) { y = floor; k = (p.vy + Math.sqrt(p.vy * p.vy + 2 * G * (origin[1] - floor))) / G; }
        p.m.position.set(origin[0] + p.vx * k, y, origin[2] + p.vz * k);
        p.m.rotation.set(p.rx * k, 0, p.rz * k);
      }
    },
  };
}
