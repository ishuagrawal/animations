// Beach diorama: sand terrain, shells, starfish, pebbles, rock clusters, driftwood, dune grass,
// beach flowers, seaweed, a tide pool, the hero palm, background palms and distant scenery.
// Everything is built once in createBeach(). update() only sets uniforms, joint rotations and colours.

import * as THREE from 'three';
import { rng, hash } from '../core/rand.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

// ---------- math helpers ----------
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const RGB = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const PASTEL = ['#FFB8C8', '#FFC9A6', '#D9C7F5', '#FFF4EA', '#FFD6E0', '#F7D9B5', '#E9D2FF', '#FFE3CF'];

// ---------- terrain height (pure, smooth, exactly 0 inside the action rectangle) ----------
// Value noise with a deterministic lattice (uses rand.js hash).
function vn(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const h = (i, j) => hash(i * 127.1 + j * 311.7, seed);
  return lerp(lerp(h(ix, iz), h(ix + 1, iz), u), lerp(h(ix, iz + 1), h(ix + 1, iz + 1), u), v);
}

export function groundHeight(x, z) {
  let y = 0;
  // Sea floor: starts exactly at the action edge z = -4.2 with zero slope and falls away under the water.
  const u = -4.2 - z;
  if (u > 0) y -= 0.1943 * Math.pow(u, 0.845) * ss(0, 1.2, u); // -0.6 at z=-8, -2.0 at z=-20
  // Gentle rise toward the far sides (|x| > 7.5), faded out over the sea.
  const d = Math.max(0, Math.abs(x) - 7.5);
  if (d > 0) y += 0.9 * (1 - Math.exp(-(d / 9) * (d / 9))) * ss(-4.2, 2.0, z);
  // Inland dunes past z = 7.5: ridged crest lines (1 to 3 m), never a single smooth dome.
  const dune = ss(7.5, 13, z);
  if (dune > 0) y += dune * (0.5 + 2.1 * ridge(x * 0.06 + 3.1, z * 0.11, 11) + 0.4 * vn(x * 0.13, z * 0.13 + 7.7, 23));
  // Low dune ridges behind (at most about 1.6 m), so the far side reads as a line, not a hill.
  const far = ss(14, 30, z);
  if (far > 0) y += far * (0.6 + 1.0 * ridge(x * 0.045 + 40, z * 0.08, 37));
  return y;
}

// ---------- geometry builder (positions + vertex colours + indices, normals computed at the end) ----------
class Geo {
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(x, y, z, r = 1, g = 1, b = 1) { this.p.push(x, y, z); this.c.push(r, g, b); return this.p.length / 3 - 1; }
  // Triangle. If ref is given, winding is chosen so the normal points away from ref.
  t(a, b, c, ref) {
    const p = this.p;
    if (ref) {
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
      const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const cx = (p[a * 3] + p[b * 3] + p[c * 3]) / 3 - ref[0];
      const cy = (p[a * 3 + 1] + p[b * 3 + 1] + p[c * 3 + 1]) / 3 - ref[1];
      const cz = (p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2]) / 3 - ref[2];
      if (nx * cx + ny * cy + nz * cz < 0) { this.i.push(a, c, b); return; }
    }
    this.i.push(a, b, c);
  }
  // Append a THREE geometry (indexed or not), transformed by m and tinted by rgb.
  add(geo, m, rgb = [1, 1, 1]) {
    const pos = geo.attributes.position, n = pos.count, base = this.p.length / 3;
    const v = new THREE.Vector3();
    for (let k = 0; k < n; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(m); this.v(v.x, v.y, v.z, rgb[0], rgb[1], rgb[2]); }
    const ix = geo.index, cnt = ix ? ix.count : n;
    for (let k = 0; k < cnt; k++) this.i.push(base + (ix ? ix.getX(k) : k));
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// Surface grid: f(u, v) -> [x, y, z, r, g, b].
function grid(B, nu, nv, f, ref) {
  const base = B.p.length / 3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const q = f(i / nu, j / nv);
    B.v(q[0], q[1], q[2], q[3], q[4], q[5]);
  }
  const row = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = base + j * row + i, b = a + 1, c = a + row, d = c + 1;
    B.t(a, c, b, ref); B.t(b, c, d, ref);
  }
}

// Swept tube with per-sample radius and colour, parallel-transport frames, optional caps.
function tube(B, pts, rad, col, seg, caps = true) {
  const n = pts.length;
  const Tn = [];
  for (let i = 0; i < n; i++) Tn.push(nrm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  const ref0 = Math.abs(Tn[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let N = nrm(cross(Tn[0], ref0));
  const rings = [], radii = [];
  for (let i = 0; i < n; i++) {
    const T = Tn[i];
    if (i > 0) N = nrm(sub(N, mul(T, dot(N, T))));
    const Bv = cross(T, N);
    const r = rad(i, n), c = col(i, n);
    radii.push(r);
    const base = B.p.length / 3;
    for (let k = 0; k <= seg; k++) {
      const a = (TAU * k) / seg, ca = Math.cos(a), sa = Math.sin(a);
      const p = add(pts[i], mul(add(mul(N, ca), mul(Bv, sa)), r));
      B.v(p[0], p[1], p[2], c[0], c[1], c[2]);
    }
    rings.push(base);
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
    const a = rings[i] + k, b = a + 1, c = rings[i + 1] + k, d = c + 1;
    B.t(a, b, c, pts[i]); B.t(b, d, c, pts[i]);
  }
  if (caps) {
    const cap = (i, s) => {
      const c = col(i, n), p = pts[i];
      const ctr = B.v(p[0], p[1], p[2], c[0], c[1], c[2]);
      const interior = add(p, mul(Tn[i], -s * radii[i] * 0.5));
      for (let k = 0; k < seg; k++) B.t(ctr, rings[i] + k, rings[i] + k + 1, interior);
    };
    cap(0, -1); cap(n - 1, 1);
  }
}

// One leaflet: a V-folded blade (left edge, midrib, right edge), hanging with droop.
function addLeaf(B, P, T, lf, L, off, Y) {
  const { s, ia, sg, Lf, hw } = lf;
  const p0 = P[ia], t = T[ia];
  const d = nrm([0.7 * t[0], 0.7 * t[1] - 0.2, sg * 0.72]);
  const across = nrm(cross(d, Y));
  const cA = RGB('#1F6B42'), cB = RGB('#4FAF6E'), cC = RGB('#A8E08E');
  const ref = sub(add(add(p0, mul(d, Lf * 0.5)), mul(Y, -0.4)), off);
  const K = 4, cols = [];
  for (let j = 0; j <= K; j++) {
    const u = j / K;
    const M = add(add(p0, mul(d, Lf * u)), mul(Y, -0.22 * Lf * u * u));
    const w = hw * (1 - 0.85 * Math.pow(u, 1.1));
    const Ep = add(M, mul(nrm(add(mul(across, 0.8), mul(Y, -1))), w));
    const Em = add(M, mul(nrm(add(mul(across, -0.8), mul(Y, -1))), w));
    const cu = u < 0.5 ? mix(cA, cB, u * 2) : mix(cB, cC, (u - 0.5) * 2);
    const dark = cu.map((x) => x * 0.88), lite = cu.map((x) => x * 1.1);
    const e0 = sub(Em, off), m1 = sub(M, off), e2 = sub(Ep, off);
    cols.push([
      B.v(e0[0], e0[1], e0[2], dark[0], dark[1], dark[2]),
      B.v(m1[0], m1[1], m1[2], lite[0], lite[1], lite[2]),
      B.v(e2[0], e2[1], e2[2], dark[0], dark[1], dark[2]),
    ]);
  }
  for (let j = 0; j < K; j++) {
    const a = cols[j], b = cols[j + 1];
    B.t(a[0], b[0], a[1], ref); B.t(a[1], b[0], b[1], ref);
    B.t(a[1], b[1], a[2], ref); B.t(a[2], b[1], b[2], ref);
  }
}

// Organic blob: icosphere with smooth sinusoidal displacement (deterministic).
function blob(detail, amp, seed) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = 1 + amp * (Math.sin(3.1 * v.x + 1.7 * v.z + seed) * 0.5 + Math.sin(2.7 * v.y - 1.3 * v.x + 2.1 * seed) * 0.35 + Math.sin(4.3 * v.z - 2.9 * v.y + seed * 0.7) * 0.25);
    p.setXYZ(i, v.x * n, v.y * n, v.z * n);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- wind-bent instanced materials (grass, flowers, seaweed) ----------
const windU = { uTime: { value: 0 }, uWind: { value: 0.25 }, uGust: { value: 0 } };
function windMat(params) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windU.uTime; sh.uniforms.uWind = windU.uWind; sh.uniforms.uGust = windU.uGust;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;\nuniform float uGust;')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
#ifdef USE_INSTANCING
float ph = dot(instanceMatrix[3].xz, vec2(1.31, 0.77));
#else
float ph = 0.0;
#endif
float sw = sin(uTime * 1.6 + ph) * 0.6 + sin(uTime * 2.7 + ph * 1.9) * 0.4;
float amt = (0.45 * uWind + 0.9 * uGust) * (1.0 + 0.35 * sw);
float bend = amt * position.y * position.y * 2.5;
transformed.x += bend * 0.8;
transformed.z += bend * 0.6;
transformed.y -= bend * bend * 0.4;`);
  };
  m.customProgramCacheKey = () => 'beach-windbend';
  return m;
}

// ---------- instancing helper ----------
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _P = new THREE.Vector3(), _S = new THREE.Vector3(), _C = new THREE.Color();
function instances(root, geo, mat, items, { cast = true, recv = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    _E.set(it.tx || 0, it.ry || 0, it.tz || 0);
    _Q.setFromEuler(_E);
    _P.set(it.p[0], it.p[1], it.p[2]);
    const s = Array.isArray(it.s) ? it.s : [it.s, it.s, it.s];
    _S.set(s[0], s[1], s[2]);
    _M.compose(_P, _Q, _S);
    m.setMatrixAt(i, _M);
    if (it.c !== undefined) m.setColorAt(i, _C.set(it.c));
  });
  m.castShadow = cast; m.receiveShadow = recv;
  m.computeBoundingSphere();
  root.add(m);
  return m;
}

// ---------- sand textures (1024 tileable canvas colour + ripple bump) ----------
function makeSandTextures(seed) {
  const S = 1024;
  const R = rng(seed);
  const oct = (cell) => { const n = S / cell; const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return { a, n, cell }; };
  const L1 = oct(128), L2 = oct(32), L3 = oct(8);
  const tn = (L, x, y) => {
    const gx = x / L.cell, gy = y / L.cell, ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = gx - ix, fy = gy - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const n = L.n, a = L.a;
    const x0 = ix % n, x1 = (ix + 1) % n, y0 = iy % n, y1 = (iy + 1) % n;
    return lerp(lerp(a[y0 * n + x0], a[y0 * n + x1], u), lerp(a[y1 * n + x0], a[y1 * n + x1], u), v);
  };
  const cc = document.createElement('canvas'); cc.width = cc.height = S;
  const cg = cc.getContext('2d'), img = cg.createImageData(S, S), d = img.data;
  const bc = document.createElement('canvas'); bc.width = bc.height = S;
  const bg = bc.getContext('2d'), bimg = bg.createImageData(S, S), bd = bimg.data;
  const c8 = (x) => Math.max(0, Math.min(255, Math.round(x)));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const n1 = tn(L1, x, y), n2 = tn(L2, x, y), n3 = tn(L3, x, y);
    let v = 1 + 0.035 * (n1 - 0.5) * 2 + 0.02 * (n2 - 0.5) * 2 + 0.012 * (n3 - 0.5) * 2;
    const g = R();
    if (g < 0.02) v *= 0.8; else if (g > 0.996) v *= 1.07;
    d[i] = c8(222 * v); d[i + 1] = c8(196 * v * 0.985); d[i + 2] = c8(146 * v * 0.94); d[i + 3] = 255;
    const w = Math.sin((TAU * (64 * x + 18 * y)) / S + 2.2 * n2);
    const h = 0.5 + 0.2 * w + 0.12 * (n3 - 0.5) + 0.05 * (R() - 0.5);
    const hb = c8(h * 255);
    bd[i] = hb; bd[i + 1] = hb; bd[i + 2] = hb; bd[i + 3] = 255;
  }
  cg.putImageData(img, 0, 0);
  bg.putImageData(bimg, 0, 0);
  // tiny shell bits and pink flecks
  for (let k = 0; k < 260; k++) {
    cg.fillStyle = k % 3 === 0 ? '#FBE4D6' : k % 3 === 1 ? '#FFFDF6' : '#EFC2B0';
    cg.globalAlpha = 0.75 + 0.25 * R();
    cg.beginPath(); cg.ellipse(R() * S, R() * S, 0.9 + 1.7 * R(), 0.6 + 1.1 * R(), R() * 3, 0, TAU); cg.fill();
  }
  cg.globalAlpha = 1;
  const color = new THREE.CanvasTexture(cc), bump = new THREE.CanvasTexture(bc);
  color.colorSpace = THREE.SRGBColorSpace;
  for (const t of [color, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { color, bump };
}

// ---------- terrain mesh ----------
function buildTerrain(sandMat) {
  const axis = (a0, a1, step) => { const out = []; let v = a0; while (v <= a1 + 1e-6) { out.push(v); v += step(v); } return out; };
  const xs = axis(-90, 60, (x) => (Math.abs(x) < 10 ? 0.125 : Math.abs(x) < 20 ? 0.4 : 1.2));
  const zs = axis(-60, 50, (z) => (z < -10 ? 1.0 : z < 12 ? 0.125 : z < 30 ? 0.4 : 1.0));
  const nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], k = j * nx + i;
    pos[k * 3] = x; pos[k * 3 + 1] = groundHeight(x, z); pos[k * 3 + 2] = z;
    uv[k * 2] = x / 8; uv[k * 2 + 1] = z / 8;
    const wet = ss(-6.0, -5.5, z) * (1 - ss(-4.5, -4.1, z));       // wet band at the waterline
    const under = ss(-4.8, -5.4, z);                                // darker, cooler sand under the sea
    const ring = ss(0.78, 0.5, Math.hypot(x - 5.8, z - 2.6));       // damp ring around the tide pool
    const v = 1 + 0.06 * (vn(x * 0.12, z * 0.12, 81) - 0.5);
    const m = v * (1 - 0.22 * wet - 0.1 * under - 0.14 * ring);
    col[k * 3] = m; col[k * 3 + 1] = m * (1 - 0.05 * wet); col[k * 3 + 2] = m * (1 - 0.1 * wet);
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let p = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, sandMat);
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- prop geometries (unit scale; placed by instance transforms) ----------
function scallopGeo() {
  const B = new Geo();
  grid(B, 40, 14, (u, v) => {
    const th = Math.PI * u, rho = v, R = 1 + 0.07 * Math.cos(14 * th);
    const y = 0.3 * Math.pow(1 - rho, 1.2) * (1 - 0.3 * rho) + 0.05 * Math.cos(14 * th) * rho * (1 - rho);
    const k = 0.97 + 0.03 * Math.cos(14 * th);
    return [rho * R * Math.cos(th), y, rho * R * Math.sin(th), 1, k, 0.95 + 0.05 * k];
  }, [0, -0.5, 0]);
  return B.build();
}

function conchGeo() {
  const B = new Geo();
  grid(B, 40, 18, (u, t) => {
    const th = TAU * u;
    const R = (0.02 + 0.44 * Math.pow(t, 1.5)) * (1 + 0.09 * Math.pow(Math.max(0, Math.cos(7 * th + 18 * t)), 6));
    const c = mix([1, 0.93, 0.9], [1, 0.99, 0.96], Math.pow(t, 3));
    return [R * Math.cos(th), 0.55 * t, R * Math.sin(th), c[0], c[1], c[2]];
  }, [0, 0.3, 0]);
  return B.build();
}

function spiralGeo() {
  const B = new Geo();
  const n = 120;
  const pts = [], ang = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = TAU * 2.7 * t, Rc = 0.02 + 0.05 * Math.pow(t, 1.3);
    pts.push([Rc * Math.cos(a), 0.13 * Math.pow(1 - t, 0.8), Rc * Math.sin(a)]);
    ang.push(a);
  }
  tube(B, pts, (i, m) => 0.012 + 0.03 * Math.pow(i / m, 1.6), (i, m) => {
    const t = i / m, s = 0.5 + 0.5 * Math.sin(ang[i] * 5);
    return mix(mix(RGB('#FFD0DC'), RGB('#F9B8A0'), s * 0.5), [1, 0.97, 0.94], Math.pow(t, 3) * 0.6);
  }, 12, true);
  grid(B, 18, 10, (u, v) => {
    const th = TAU * u, ph = Math.PI * v;
    return [0.085 * Math.sin(ph) * Math.cos(th), 0.03 + 0.04 * Math.cos(ph), 0.085 * Math.sin(ph) * Math.sin(th), 1, 0.97, 0.94];
  }, [0, 0, 0]);
  return B.build();
}

function cowrieGeo() {
  const B = new Geo();
  grid(B, 24, 14, (u, v) => {
    const th = TAU * u, ph = Math.PI * v;
    const x = 0.5 * Math.sin(ph) * Math.cos(th);
    let y = 0.33 * Math.cos(ph);
    const z = 0.37 * Math.sin(ph) * Math.sin(th);
    if (y < 0) y *= 0.42;
    const slit = y < -0.02 && Math.abs(z) < 0.05 && Math.abs(x) < 0.36;
    return slit ? [x, y, z, 0.78, 0.5, 0.52] : [x, y, z, 1, 1, 1];
  }, [0, 0, 0]);
  return B.build();
}

function starfishGeo() {
  const shape = new THREE.Shape();
  const N = 160;
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * TAU;
    const r = 0.3 + 0.7 * Math.pow(Math.abs(Math.cos(2.5 * th)), 1.8);
    if (i === 0) shape.moveTo(r * Math.cos(th), r * Math.sin(th)); else shape.lineTo(r * Math.cos(th), r * Math.sin(th));
  }
  const ext = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.035, bevelSegments: 3, curveSegments: 2 });
  ext.rotateX(-Math.PI / 2);
  const B = new Geo();
  B.add(ext, new THREE.Matrix4(), [1, 1, 1]);
  // central dome and bumpy dots along each arm
  B.add(new THREE.SphereGeometry(0.2, 12, 8), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.02, 0), new THREE.Quaternion(), new THREE.Vector3(1, 0.3, 1)), [1, 1, 1]);
  const sph = new THREE.SphereGeometry(0.032, 8, 6);
  for (let k = 0; k < 5; k++) {
    const a = k * TAU / 5;
    for (const dd of [0.3, 0.56, 0.8]) {
      const m = new THREE.Matrix4().makeTranslation(dd * Math.cos(a), 0.072, -dd * Math.sin(a));
      B.add(sph, m, [1, 1, 1]);
    }
  }
  return B.build();
}

function tuftGeo(R) {
  const B = new Geo();
  for (let k = 0; k < 7; k++) {
    const a = R() * TAU, rr = 0.012 * R();
    const bx = Math.cos(a) * rr, bz = Math.sin(a) * rr;
    const h = 0.18 + 0.24 * R();
    const da = R() * TAU, bendAmt = 0.04 + 0.08 * R();
    const dx = Math.cos(da), dz = Math.sin(da);
    const w0 = 0.010 + 0.004 * R();
    const segs = 5, L = [], Rr = [];
    for (let j = 0; j <= segs; j++) {
      const u = j / segs;
      const px = bx + dx * bendAmt * u * u, py = h * u, pz = bz + dz * bendAmt * u * u;
      const w = w0 * Math.pow(1 - u, 0.9) + 0.0004;
      const c = mix(RGB('#4E6E2C'), RGB('#8E9E3E'), u * 0.6);
      const cc = mix(c, RGB('#EAC56C'), Math.pow(u, 3));
      L.push(B.v(px - dz * w, py, pz + dx * w, cc[0], cc[1], cc[2]));
      Rr.push(B.v(px + dz * w, py, pz - dx * w, cc[0], cc[1], cc[2]));
    }
    for (let j = 0; j < segs; j++) { B.t(L[j], L[j + 1], Rr[j]); B.t(Rr[j], L[j + 1], Rr[j + 1]); }
  }
  return B.build();
}

function flowerGeo() {
  const B = new Geo();
  grid(B, 30, 8, (u, t) => {
    const th = TAU * u;
    const R = (0.003 + 0.042 * Math.pow(t, 1.8)) * (1 + 0.13 * Math.cos(5 * th) * t);
    const c = mix(RGB('#FFE58A'), RGB('#FF86BE'), Math.pow(t, 1.2));
    return [R * Math.cos(th), 0.045 * t, R * Math.sin(th), c[0], c[1], c[2]];
  }, [0, -0.02, 0]);
  tube(B, [[0, -0.15, 0], [0, -0.1, 0], [0, -0.05, 0], [0, 0, 0]], () => 0.0035, () => RGB('#5E9A46'), 5, true);
  for (const th0 of [0.6, 0.6 + Math.PI]) {
    grid(B, 14, 3, (u, v) => {
      const ph = TAU * u, rho = v;
      const ex = rho * Math.cos(ph) * 0.04, ez = rho * Math.sin(ph) * 0.024;
      const x = ex * Math.cos(th0) - ez * Math.sin(th0), z = ex * Math.sin(th0) + ez * Math.cos(th0);
      const c = mix(RGB('#2F7E4A'), RGB('#7CC77A'), rho);
      return [x, -0.13 + 0.01 * rho, z, c[0], c[1], c[2]];
    }, [0, -0.3, 0]);
  }
  return B.build();
}

function seaweedGeo(R, gh, sx, sz, count) {
  const B = new Geo();
  for (let k = 0; k < count; k++) {
    const x0 = sx + (R() - 0.5) * 0.5, z0 = sz + (R() - 0.5) * 0.3;
    const a = (R() - 0.5) * 1.2, ph = R() * TAU, len = 0.32 + 0.2 * R();
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push([x0 + len * t * Math.cos(a) + 0.03 * Math.sin(t * 9 + ph), gh(x0, z0) + 0.012 + 0.025 * t, z0 + len * t * Math.sin(a) + 0.03 * Math.cos(t * 7 + ph)]);
    }
    tube(B, pts, (i, n) => 0.009 * (1 - 0.6 * (i / n)) + 0.002, (i, n) => mix(RGB('#4E6A2A'), RGB('#8A9A44'), i / n), 5, true);
    for (let b = 1; b <= 4; b++) {
      const p = pts[b * 3];
      B.add(new THREE.SphereGeometry(0.022, 7, 5), new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1] + 0.01, p[2]), new THREE.Quaternion(), new THREE.Vector3(1, 1.6, 1)), RGB('#5E7A34'));
    }
  }
  return B.build();
}

// ---------- palms ----------
// Trunk spine: x = x0 - (a*u + b*u^3), z = z0 + dzc*u^2, y = gh + h, with u = h / H.
// For the hero palm (a=0.284, b=0.616, dzc=0.343, H=5) the spine passes exactly through (4.25, 2.7, -1.9).
function buildPalm(root, o) {
  const { x0, z0, gh, H, a, b, dzc, nF, len, nL, seed, matTrunk, matPalm, matCoco } = o;
  const R = rng(seed);
  const spine = (h) => { const u = h / H; return [x0 - (a * u + b * u * u * u), gh + h, z0 + dzc * u * u]; };
  const NT = Math.round((H + 0.12) / 0.03);
  const hOf = (i) => -0.12 + ((H + 0.12) * i) / NT;
  const pts = [];
  for (let i = 0; i <= NT; i++) pts.push(spine(hOf(i)));
  const ringOf = (h) => Math.pow(Math.abs(Math.sin(Math.PI * fract(h / 0.2))), 6);
  const TB = new Geo();
  const valley = RGB('#8E6B4B'), ridge = RGB('#D2AE80');
  tube(TB, pts, (i) => {
    const h = hOf(i), u = clamp01(h / H);
    const base = lerp(0.19, 0.10, Math.pow(u, 0.9)) + 0.06 * Math.exp(-Math.max(0, h) / 0.22);
    return base * (1 + 0.22 * ringOf(h));
  }, (i) => mix(valley, ridge, ringOf(hOf(i))), 14, true);
  const trunk = new THREE.Mesh(TB.build(), matTrunk);
  trunk.castShadow = true; trunk.receiveShadow = true;
  root.add(trunk);

  const top = spine(H);
  const crown = new THREE.Group();
  crown.position.set(top[0], top[1], top[2]);
  root.add(crown);
  const cocoG = new THREE.SphereGeometry(0.095, 14, 10);
  for (const [x, y, z] of [[0.06, -0.16, 0.05], [-0.07, -0.2, -0.02], [0.01, -0.24, -0.09], [-0.03, -0.14, 0.1]]) {
    const m = new THREE.Mesh(cocoG, matCoco);
    m.position.set(x, y, z); m.castShadow = true;
    crown.add(m);
  }

  // fronds: three jointed segments each (base, mid, tip), leaflets folded into each segment
  const NA = 48, sb = [0, 0.36, 0.7, 1.0], ib = sb.map((s) => Math.round(s * NA));
  const segOf = (s) => (s < sb[1] ? 0 : s < sb[2] ? 1 : 2);
  const fronds = [];
  for (let f = 0; f < nF; f++) {
    const az = (f / nF) * TAU + (R() - 0.5) * 0.5;
    const el = lerp(-0.4, 0.6, R());
    const L = len * (0.85 + 0.25 * R());
    const P = [[0, 0, 0]], T = [];
    let px = 0, py = 0;
    for (let i = 0; i <= NA; i++) {
      const th = el - 1.0 * Math.pow(i / NA, 1.35);
      T.push([Math.cos(th), Math.sin(th), 0]);
      if (i > 0) {
        const thm = el - 1.0 * Math.pow((i - 0.5) / NA, 1.35);
        px += (Math.cos(thm) * L) / NA; py += (Math.sin(thm) * L) / NA;
        P.push([px, py, 0]);
      }
    }
    const leaves = [];
    for (let m = 0; m < nL; m++) {
      const s = 0.08 + 0.9 * (m / (nL - 1)), ia = Math.round(s * NA);
      for (const sg of [-1, 1]) {
        leaves.push({ s, ia, sg, Lf: L * 0.36 * (1 - 0.5 * s) * (0.88 + 0.24 * R()), hw: L * 0.021 * (1 - 0.45 * s) * (0.9 + 0.2 * R()) });
      }
    }
    const X = [Math.cos(az), 0, Math.sin(az)], Yv = [0, 1, 0], Zv = cross(X, Yv);
    const rootF = new THREE.Group();
    rootF.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...X), new THREE.Vector3(...Yv), new THREE.Vector3(...Zv)));
    crown.add(rootF);
    const sway = new THREE.Group();
    rootF.add(sway);
    const G = [];
    for (let k = 0; k < 3; k++) {
      const off = P[ib[k]];
      const g = new THREE.Group();
      g.position.set(...sub(off, k === 0 ? [0, 0, 0] : P[ib[k - 1]]));
      (k === 0 ? sway : G[k - 1]).add(g);
      G.push(g);
      const Bk = new Geo();
      const rp = [];
      for (let i = ib[k]; i <= ib[k + 1]; i++) rp.push(sub(P[i], off));
      tube(Bk, rp, (i, n) => 0.026 * (1 - 0.6 * (i / (n - 1))) + 0.008, (i, n) => mix(RGB('#8DBA5C'), RGB('#5E9248'), i / (n - 1)), 6, true);
      for (const lf of leaves) if (segOf(lf.s) === k) addLeaf(Bk, P, T, lf, L, off, Yv);
      const mesh = new THREE.Mesh(Bk.build(), matPalm);
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
    }
    fronds.push({ sway, g: G, phase: f * 2.31 + seed * 0.7 });
  }

  // wind: fronds roll and bend; gust droops them hard. Trunk stays rigid (bunting anchor).
  const update = (t, wind, gust) => {
    for (const f of fronds) {
      const p = f.phase;
      const sw = Math.sin(t * 1.25 + p) * 0.6 + Math.sin(t * 2.3 + p * 1.9) * 0.4;
      const fl = 1 + 0.3 * sw;
      f.sway.rotation.x = (0.1 * wind + 0.22 * gust) * sw;
      f.g[0].rotation.z = -(0.07 + 0.1 * wind) * fl - 0.32 * gust;
      f.g[1].rotation.z = -(0.09 + 0.12 * wind) * fl - 0.42 * gust;
      f.g[2].rotation.z = -(0.1 + 0.15 * wind) * fl - 0.45 * gust;
    }
  };
  return { update };
}

// ---------- placement ----------
const DISCS = [
  { x: 0, z: 5.5, r: 1.1 },                                       // tripod
  { x: 4.5, z: -2.0, r: 1.2 },                                    // hero palm base
  { x: 5.8, z: 2.6, r: 1.2 },                                     // tide pool
  { x: 10.3, z: 6.9, r: 1.0 }, { x: 12.9, z: 9.6, r: 1.0 }, { x: 15.2, z: 7.2, r: 1.0 }, // background palms
  { x: -6.0, z: 4.4, r: 1.1 }, { x: 6.6, z: 6.3, r: 1.1 },        // driftwood logs
  { x: -9.6, z: 0.5, r: 2.2 }, { x: 9.8, z: 0.9, r: 2.2 }, { x: -8.6, z: 7.8, r: 1.8 }, { x: 8.4, z: -5.8, r: 2.0 }, // rock clusters
];
function blocked(x, z, pad = 0) {
  if (x > -3 - pad && x < 3 + pad && z > -1.5 - pad && z < 4.5 + pad) return true;       // the stage
  if (x > -6.3 - pad && x < -2.7 + pad && z > -3.3 - pad && z < 1.3 + pad) return true;  // sandcastle + door
  for (const d of DISCS) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz < (d.r + pad) * (d.r + pad)) return true; }
  return false;
}
function scatter(R, n, box, minD, ok = () => true, pad = 0.12) {
  const out = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 400) {
    const x = box[0] + (box[1] - box[0]) * R(), z = box[2] + (box[3] - box[2]) * R();
    if (blocked(x, z, pad) || !ok(x, z)) continue;
    if (out.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < minD * minD)) continue;
    out.push({ x, z, a: R(), b: R(), c: R() });
  }
  return out;
}

// ---------- distant scenery: ridged dunes, sandstone headland to -X, bushes ----------
// Ridged noise: 1 on a rounded crest, 0 in the troughs (no cusps).
function ridge(x, z, seed) { return ss(0.85, 0, Math.abs(2 * vn(x, z, seed) - 1)); }

// Headland to -X. The seaward edge bulges into a small promontory near x = -62; d is the distance
// landward from that edge. The top climbs in three terraces (2.4, 5.2, 8.4 m) and falls back to the dunes.
const HEAD = { x0: -90, x1: -34 };
const HEAD_TERRACE = [2.4, 5.2, 8.4];
const STRATA = ['#F6DDB9', '#E8B383', '#FBEBD4', '#D99F70'].map(RGB);
const HEAD_GREEN = RGB('#AFBD8A');
const HEAD_WET = RGB('#B9936C');
function headEdge(x) { return -4.2 - 3.0 * Math.exp(-(((x + 62) / 11) ** 2)); }
function headTaper(x) { return ss(HEAD.x0, HEAD.x0 + 14, x) * (1 - ss(HEAD.x1 - 10, HEAD.x1, x)); }
function headTop(d) {
  const [a, b, c] = HEAD_TERRACE;
  return a * ss(0.2, 1.1, d) + (b - a) * ss(3.0, 4.1, d) + (c - b) * ss(6.6, 7.8, d) - c * ss(9.0, 19.0, d);
}

// Surface grid over (x, d): the seaward cliff, terraces and back slope, with strata colours by height.
function headlandGeo() {
  const xs = [], ds = [];
  for (let x = HEAD.x0; x <= HEAD.x1 + 1e-6; x += 0.3) xs.push(x);
  for (let d = 0; d <= 19.5 + 1e-6; d += 0.08) ds.push(d);
  const nX = xs.length, nD = ds.length;
  const pos = new Float32Array(nX * nD * 3), col = new Float32Array(nX * nD * 3), idx = [];
  for (let i = 0; i < nX; i++) for (let j = 0; j < nD; j++) {
    const x = xs[i], d = ds[j], k = i * nD + j, taper = headTaper(x);
    const z = headEdge(x) + d, top = headTop(d) * taper;
    const y = groundHeight(x, z) + top;
    pos.set([x, y, z], k * 3);
    // strata: horizontal bands by height, wobbled by noise so they are not ruled lines
    const s = y * 2.0 + 0.6 * (vn(x * 0.5, d * 0.5, 91) - 0.5), b = Math.floor(s), f = s - b;
    const grain = 0.95 + 0.1 * vn(x * 0.7, s * 0.9, 53);
    let rgb = mix(STRATA[((b % 4) + 4) % 4], STRATA[((b + 1) % 4 + 4) % 4], ss(0.6, 1.0, f)).map((c) => c * grain);
    // flat terraces grow sage scrub
    const slope = Math.abs(headTop(d + 0.25) - headTop(d - 0.25)) * taper / 0.5;
    const flat = (1 - ss(0.12, 0.5, slope)) * ss(0.8, 1.6, top);
    rgb = mix(rgb, HEAD_GREEN, 0.85 * flat);
    // wet rock under the water, white foam where the sea meets the foot
    rgb = mix(rgb, HEAD_WET, ss(-0.05, -0.6, y));
    const foam = (1 - ss(0.1, 0.5, Math.abs(y + 0.08))) * (1 - ss(1.5, 3.0, d));
    rgb = mix(rgb, [1, 1, 1], 0.85 * foam);
    col.set(rgb, k * 3);
  }
  for (let i = 0; i < nX - 1; i++) for (let j = 0; j < nD - 1; j++) {
    const a = i * nD + j;
    idx.push(a, a + 1, a + nD, a + nD, a + 1, a + nD + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// A low rounded bush: six green lumps, darker underneath, lighter crown.
function bushGeo(R) {
  const B = new Geo();
  const greens = ['#7FA35A', '#8DB06A', '#6E9A52', '#9CBB74'];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.8 * R(), rr = 0.12 + 0.12 * R(), r = 0.2 + 0.1 * R();
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * rr, r * 0.5, Math.sin(a) * rr), new THREE.Quaternion(), new THREE.Vector3(r, r * 0.8, r));
    B.add(blob(2, 0.12, 3 + k * 1.7), m, RGB(greens[k % greens.length]));
  }
  for (let i = 0; i < B.c.length; i += 3) {
    const f = 0.6 + 0.5 * clamp01((B.p[i + 1] + 0.1) / 0.6);
    B.c[i] *= f; B.c[i + 1] *= f; B.c[i + 2] *= f;
  }
  return B.build();
}

// ---------- scene ----------
export function createBeach(scene) {
  const root = new THREE.Group();
  root.name = 'beach';
  scene.add(root);
  const R = rng(4242);

  // materials
  const tex = makeSandTextures(7);
  const sandMat = new THREE.MeshStandardMaterial({ map: tex.color, bumpMap: tex.bump, bumpScale: 2.6, roughness: 0.95, metalness: 0, vertexColors: true });
  const shellMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#FFFFFF'), clearcoat: 0.25, clearcoatRoughness: 0.3, iridescence: 0.3, side: THREE.DoubleSide });
  const starMat = new THREE.MeshPhysicalMaterial({ roughness: 0.42, sheen: 0.3, sheenColor: new THREE.Color('#FFFFFF'), clearcoat: 0.2, clearcoatRoughness: 0.35 });
  const pebbleMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  const boulderMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const mossMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const palmMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#C9FFD8') });
  const trunkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const cocoMat = new THREE.MeshPhysicalMaterial({ color: '#6B4226', roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const grassMat = windMat({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
  const flowerMat = windMat({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 });
  const seaweedMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 });
  const poolMat = new THREE.MeshPhysicalMaterial({ color: '#2FC9C0', roughness: 0.03, transparent: true, opacity: 0.8, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4, depthWrite: false });

  // terrain
  const terrain = buildTerrain(sandMat);
  root.add(terrain);

  // shells: 8 scallop, 4 conch, 6 spiral, 8 cowrie (+2 tiny cowries in the stage corners)
  const shellPlace = (n, minD, box) => scatter(R, n, box, minD);
  const SHELL_BOX = [-7.3, 7.3, -4.8, 7.2];
  const pastel = (c) => PASTEL[Math.floor(c * PASTEL.length) % PASTEL.length];
  const shellItems = (list, sc, lift) => list.map((q) => ({
    p: [q.x, groundHeight(q.x, q.z) + lift, q.z], ry: q.a * TAU, tx: (q.b - 0.5) * 0.35, tz: (q.c - 0.5) * 0.25,
    s: sc * (0.85 + 0.3 * q.b), c: pastel(q.c),
  }));
  const scallops = shellPlace(8, 0.5, SHELL_BOX), conchs = shellPlace(4, 0.6, SHELL_BOX);
  const spirals = shellPlace(6, 0.5, SHELL_BOX), cowries = shellPlace(8, 0.4, SHELL_BOX);
  instances(root, scallopGeo(), shellMat, shellItems(scallops, 0.11, 0.004), { cast: true, recv: true });
  instances(root, conchGeo(), shellMat, shellItems(conchs, 0.2, 0.02).map((it) => ({ ...it, tx: 1.35 + it.tx })), { cast: true, recv: true });
  instances(root, spiralGeo(), shellMat, shellItems(spirals, 0.85, 0.0), { cast: true, recv: true });
  instances(root, cowrieGeo(), shellMat, [
    ...shellItems(cowries, 0.085, 0.01),
    { p: [-2.7, 0.01, 4.1], ry: 0.6, s: 0.045, c: '#FFF4EA' },
    { p: [2.7, 0.01, -1.1], ry: 2.2, s: 0.05, c: '#FFD6E0' },
  ], { cast: true, recv: true });

  // starfish: 8 coral/gold, plus one tiny in the tide pool
  const starSpots = scatter(R, 8, [-6.8, 6.8, -4.6, 6.8], 0.9);
  const starItems = starSpots.map((q) => ({ p: [q.x, groundHeight(q.x, q.z) + 0.006, q.z], ry: q.a * TAU, tx: 0.08 * (q.b - 0.5), s: 0.08 * (0.85 + 0.3 * q.c), c: q.c > 0.5 ? '#FF8A6E' : '#FFC24D' }));
  starItems.push({ p: [5.92, 0.004, 2.52], ry: 0.7, s: 0.05, c: '#FF8A6E' });
  instances(root, starfishGeo(), starMat, starItems, { cast: true, recv: true });

  // pebbles, including a rim of stones around the tide pool
  const pebbleGeo = blob(2, 0.12, 1.3);
  const pebbleCols = ['#E8D9C4', '#D9C8B8', '#C9C2BE', '#EFC7C2', '#CFD6DA', '#E3CBE8', '#F2E6D2'];
  const pebSpots = scatter(R, 44, [-7.3, 7.3, -4.6, 7.2], 0.3);
  const pebItems = pebSpots.map((q) => { const r = 0.03 + 0.035 * q.b; return { p: [q.x, groundHeight(q.x, q.z) + r * 0.2, q.z], ry: q.a * TAU, s: [r, r * 0.6, r * 0.9], c: pebbleCols[Math.floor(q.c * pebbleCols.length)] }; });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.2, rr = 0.52 + 0.1 * ((k * 37) % 5) / 5, r = 0.035 + 0.025 * ((k * 13) % 4) / 4;
    pebItems.push({ p: [5.8 + rr * Math.cos(a), r * 0.2, 2.6 + rr * Math.sin(a)], ry: a, s: [r, r * 0.6, r * 0.9], c: pebbleCols[k % pebbleCols.length] });
  }
  instances(root, pebbleGeo, pebbleMat, pebItems, { cast: true, recv: true });

  // rock clusters: rounded boulders with moss caps (instanced)
  const clusters = [
    { x: -9.6, z: 0.5, rocks: [[0, 0, 1.0], [1.15, 0.35, 0.6], [-0.8, 0.95, 0.66], [0.35, -1.1, 0.5]] },
    { x: 9.8, z: 0.9, rocks: [[0, 0, 0.95], [-1.05, -0.4, 0.55], [0.7, 1.0, 0.7], [-0.2, 1.4, 0.42]] },
    { x: -8.6, z: 7.8, rocks: [[0, 0, 0.8], [0.9, 0.4, 0.5], [-0.5, -0.9, 0.44]] },
    { x: 8.4, z: -5.8, rocks: [[0, 0, 0.9], [1.0, -0.4, 0.5], [-0.3, 0.9, 0.55]] },
  ];
  const boulderItems = [], mossItems = [];
  const rockCols = ['#B9AE9E', '#C9A9A0', '#A9ADB5', '#C4B8A6', '#B2A596'];
  clusters.forEach((cl, ci) => cl.rocks.forEach(([dx, dz, r], k) => {
    const x = cl.x + dx, z = cl.z + dz, gh = groundHeight(x, z);
    const sx = r * (1.1 + 0.1 * ((k * 7 + ci) % 3) / 3), sy = r * 0.78, sz = r * 0.95;
    boulderItems.push({ p: [x, gh + sy * 0.18, z], ry: (k + ci) * 0.9, s: [sx, sy, sz], c: rockCols[(k * 3 + ci) % rockCols.length] });
    if (r > 0.45) mossItems.push({ p: [x + 0.04 * sx, gh + sy * 0.78, z - 0.03 * sz], ry: k * 1.3, s: [sx * 0.8, sy * 0.4, sz * 0.78], c: ['#6DB35A', '#5FA04E', '#7FBF62'][(k + ci) % 3] });
  }));
  instances(root, blob(3, 0.14, 2.7), boulderMat, boulderItems, { cast: true, recv: true });
  instances(root, blob(2, 0.22, 4.4), mossMat, mossItems, { cast: true, recv: true });

  // driftwood logs (static, bleached)
  const logs = [
    { cx: -6.0, cz: 4.4, L: 1.9, r: 0.085, ph: 0.4, ang: 0.2 },
    { cx: 6.6, cz: 6.3, L: 1.5, r: 0.07, ph: 1.9, ang: 1.2 },
  ];
  logs.forEach((lg) => {
    const B = new Geo(), pts = [];
    const n = 14;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const x = lg.cx + lg.L * t * Math.cos(lg.ang) - 0.12 * Math.sin(t * 3 + lg.ph) * Math.sin(lg.ang);
      const z = lg.cz + lg.L * t * Math.sin(lg.ang) + 0.12 * Math.sin(t * 3 + lg.ph) * Math.cos(lg.ang);
      const r = lg.r * (1 + 0.1 * Math.sin(t * 11 + lg.ph));
      pts.push([x, groundHeight(x, z) + r * 0.85, z]);
    }
    tube(B, pts, (i, m) => lg.r * (1 + 0.1 * Math.sin((i / (m - 1) - 0.5) * 11 + lg.ph)), (i, m) => {
      const t = i / (m - 1);
      return mix(RGB('#E2D0B2'), RGB('#A48A68'), Math.pow(Math.abs(Math.sin(t * 22 + lg.ph)), 10));
    }, 14, true);
    const mesh = new THREE.Mesh(B.build(), woodMat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    root.add(mesh);
  });

  // seaweed strands on the wet sand (static)
  const swA = seaweedGeo(rng(9), groundHeight, -6.9, -4.6, 3);
  const swB = seaweedGeo(rng(10), groundHeight, 6.7, -4.5, 3);
  const swMesh = [swA, swB].map((g) => { const m = new THREE.Mesh(g, seaweedMat); m.castShadow = true; m.receiveShadow = true; return m; });
  swMesh.forEach((m) => root.add(m));

  // dune grass tufts (instanced, wind-bent)
  const tuftGeoM = tuftGeo(rng(31));
  const grassSpots = [
    ...scatter(R, 60, [-14, 14, 7.6, 15.5], 0.35),
    ...scatter(R, 26, [-16, -7.2, -4.5, 9], 0.45),
    ...scatter(R, 26, [7.2, 16, -4.5, 9], 0.45),
  ];
  const tuftItems = grassSpots.map((q) => ({ p: [q.x, groundHeight(q.x, q.z), q.z], ry: q.a * TAU, s: 0.9 + 0.5 * q.b, c: q.c > 0.5 ? '#FFFFFF' : '#F5EBCB' }));
  instances(root, tuftGeoM, grassMat, tuftItems, { cast: false, recv: true });

  // beach morning glory on the dunes (instanced, wind-bent)
  const flowerSpots = scatter(R, 22, [-12, 12, 8.6, 14], 1.0);
  const flowerItems = flowerSpots.map((q) => ({ p: [q.x, groundHeight(q.x, q.z) + 0.01, q.z], ry: q.a * TAU, tx: 0.5 * q.b, s: 1.3 + 0.4 * q.c, c: ['#FFFFFF', '#FFD7EA', '#EAD9FF'][Math.floor(q.c * 3) % 3] }));
  instances(root, flowerGeo(), flowerMat, flowerItems, { cast: false, recv: true });

  // tide pool: a shallow pool inside the flat action area
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(5.8, 0.006, 2.6);
  pool.renderOrder = 1;
  root.add(pool);

  // palms: the hero, and three background palms on the dunes
  const hero = buildPalm(root, {
    x0: 4.5, z0: -2.0, gh: 0, H: 5.0, a: 0.284, b: 0.616, dzc: 0.343, nF: 9, len: 2.6, nL: 22, seed: 11,
    matTrunk: trunkMat, matPalm: palmMat, matCoco: cocoMat,
  });
  const bgPalms = [
    { x: 10.3, z: 6.9, H: 4.3, a: 0.35, b: 0.5, dzc: -0.25, len: 2.1, seed: 21 },
    { x: 12.9, z: 9.6, H: 4.8, a: -0.2, b: 0.6, dzc: 0.3, len: 2.2, seed: 22 },
    { x: 15.2, z: 7.2, H: 3.9, a: 0.45, b: 0.3, dzc: 0.1, len: 1.9, seed: 23 },
  ].map((p) => buildPalm(root, {
    x0: p.x, z0: p.z, gh: groundHeight(p.x, p.z), H: p.H, a: p.a, b: p.b, dzc: p.dzc, nF: 7, len: p.len, nL: 15, seed: p.seed,
    matTrunk: trunkMat, matPalm: palmMat, matCoco: cocoMat,
  }));
  const palms = [hero, ...bgPalms];

  // distant scenery: a low island on the horizon, a small islet, the sandstone headland to -X, dune bushes
  const islandGeo = blob(3, 0.22, 5.1);
  {
    const p = islandGeo.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3();
    const sand = RGB('#E2C48E'), green = RGB('#6F9E6A');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      let y = v.y < 0 ? v.y * 0.15 : v.y;
      p.setXYZ(i, v.x * 38, y * 9, v.z * 22);
      const t = ss(0.0, 0.6, v.y);
      const cc = mix(sand, green, t);
      c[i * 3] = cc[0]; c[i * 3 + 1] = cc[1]; c[i * 3 + 2] = cc[2];
    }
    islandGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    islandGeo.computeVertexNormals();
  }
  const islandMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.position.set(-52, -1.5, -170);
  root.add(island);
  const islet = new THREE.Mesh(blob(2, 0.2, 8.3), islandMat);
  islet.scale.set(9, 4, 6);
  islet.position.set(70, -0.5, -120);
  root.add(islet);

  const farRng = rng(77);
  // sandstone headland to -X: stepped strata, sage terraces, bushes, and two small palms (lightened for aerial perspective)
  root.add(new THREE.Mesh(headlandGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })));
  const bushMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const headBushes = [];
  for (let tries = 0; tries < 900 && headBushes.length < 90; tries++) {
    const x = HEAD.x0 + 6 + farRng() * (HEAD.x1 - HEAD.x0 - 12), d = 1.4 + farRng() * 9;
    const tp = headTaper(x), top = headTop(d) * tp;
    if (top < 1.5 || tp < 0.7) continue;
    const z = headEdge(x) + d;
    headBushes.push({ p: [x, groundHeight(x, z) + top - 0.06, z], ry: farRng() * TAU, s: 0.9 + 0.8 * farRng(), c: ['#FFFFFF', '#E9F3D6', '#F3F8EA'][Math.floor(farRng() * 3)] });
  }
  instances(root, bushGeo(rng(88)), bushMat, headBushes, { cast: false, recv: false });
  const headPalmDefs = [
    { x: -73, d: 5.6, H: 4.0, a: 0.3, b: 0.45, dzc: -0.2, len: 2.0, seed: 31 },
    { x: -55, d: 6.2, H: 4.6, a: -0.25, b: 0.5, dzc: 0.25, len: 2.2, seed: 32 },
  ];
  const farPalmMat = palmMat.clone(); farPalmMat.color.set('#D9E8CF');
  const farTrunkMat = trunkMat.clone(); farTrunkMat.color.set('#E9DCC8');
  for (const p of headPalmDefs) {
    const z0 = headEdge(p.x) + p.d, gh = groundHeight(p.x, z0) + headTop(p.d) * headTaper(p.x);
    palms.push(buildPalm(root, { x0: p.x, z0, gh, H: p.H, a: p.a, b: p.b, dzc: p.dzc, nF: 7, len: p.len, nL: 15, seed: p.seed, matTrunk: farTrunkMat, matPalm: farPalmMat, matCoco: cocoMat }));
  }
  // dune crest bushes: two per step along the ridge line (z 8.5 to 16)
  const crestItems = [];
  for (let x = -26; x <= 26; x += 2.2) {
    let bz = 8.5, bh = -Infinity;
    for (let z = 8.5; z <= 16; z += 0.25) { const h = groundHeight(x, z); if (h > bh) { bh = h; bz = z; } }
    for (let k = 0; k < 2; k++) {
      const x2 = x + (farRng() - 0.5) * 1.6, z2 = bz + (k ? 0.9 : -0.6) + (farRng() - 0.5) * 0.5;
      crestItems.push({ p: [x2, groundHeight(x2, z2) - 0.03, z2], ry: farRng() * TAU, s: 0.8 + 0.6 * farRng(), c: ['#FFFFFF', '#F1F6DC'][Math.floor(farRng() * 2)] });
    }
  }
  instances(root, bushGeo(rng(89)), bushMat, crestItems, { cast: false, recv: true });

  return {
    update(t, state, env) {
      if (env && env.sandTint) sandMat.color.copy(env.sandTint);
      const wind = state.wind ?? 0.25, gust = state.gust ?? 0;
      windU.uTime.value = t;
      windU.uWind.value = wind;
      windU.uGust.value = gust;
      for (const p of palms) p.update(t, wind, gust);
    },
  };
}
