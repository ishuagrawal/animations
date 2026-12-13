// Architecture & set dressing for THE LAST SPARK: the weathered stone torii, the vermilion
// Fushimi-style gates and their tunnel, the stone stairs (+ stairsHeight), stone lanterns, the
// broken rope bridge, the summit shrine, the altar and the Spark, rope fences and kerb runs.
//
// Look: chunky readable shapes with rounded bevels (so the post pass inks silhouettes and hard folds,
// never facets), stone that is lumpy + chipped (flat chip facets → crisp ink) and vertex-painted with
// moss caps, drip stains and damp bases; wood with object-space grain along the member + the game's
// black dot stipple + darker end grain; ropes that are really twisted (helical grooves → ink spirals).
// Repeats share geometry/materials; the gate tunnel is InstancedMesh.
//
// API (all sizes metres, Y up; see each builder's header for its origin):
//   stoneTorii()                      Group, origin: ground between the pillar bases; passage along ±Z
//   vermilionTorii(scale=1)           Group, origin: ground between the pillar bases; passage along ±Z
//   toriiTunnel(opts)                 Group (world coords) of InstancedMeshes, gates on the stair kerbs
//   stoneStairs(opts)                 Group (world coords); .userData.heightAt(x,z), .userData.lanterns
//   stairsHeight(x, z, cfg?)          top surface height of the layout stairs (feet land on the treads)
//   stoneLantern(opts)                Group, origin: ground centre of the base
//   ropeBridge(opts)                  Group (world coords); .update(t) sways the named dangling parts
//   bridgeDeckY(z, opts?)             plank-top height along the bridge, null in the gap
//   shrine()                          Group, origin: ground, hall centre; front (steps) faces local +Z
//   altar()                           Group, origin: ground centre of the pedestal; Spark rest at y 0.95
//   spark(opts)                       { root, update(t, energy=1) }, root origin = chip centre
//   ropeFence(points, opts) / summitFence(opts) / kerbRun(p0, p1, opts) / shimenawa(p0, p1, opts)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Ink, Wash, LIGHT } from './ink.js';
import { rng, clamp, lerp, smooth, TAU } from './kit.js';
import { L } from './layout.js';

// ───────────────────────────────── noise / small helpers ─────────────────────────────────
function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vn3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = lerp(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), b = lerp(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx);
  const c = lerp(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), d = lerp(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx);
  return lerp(lerp(a, b, fy), lerp(c, d, fy), fz);
}
const fbm3 = (x, y, z) => vn3(x, y, z) * 0.5 + vn3(x * 2.03 + 5.2, y * 2.03 + 1.3, z * 2.03 + 7.1) * 0.3 + vn3(x * 4.11 + 2.7, y * 4.11 + 9.4, z * 4.11 + 3.3) * 0.2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

// mesh with an explicit ink width (metres), shadows on
function M(geo, mat, parent, line = 0.03, p = null, r = null, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (p) m.position.set(p[0], p[1], p[2]);
  if (r) m.rotation.set(r[0], r[1], r[2], r[3] ?? 'XYZ');
  if (o.s !== undefined) Array.isArray(o.s) ? m.scale.set(o.s[0], o.s[1], o.s[2]) : m.scale.setScalar(o.s);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  m.userData.line = line;
  if (o.layer !== undefined) m.layers.set(o.layer);
  if (o.name) m.name = o.name;
  if (parent) parent.add(m);
  return m;
}
// bake a transform into a geometry
function bake(g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], order = 'XYZ') {
  _e.set(r[0], r[1], r[2], order);
  _q.setFromEuler(_e);
  _m4.compose(V(p[0], p[1], p[2]), _q, V(s[0], s[1], s[2]));
  return g.applyMatrix4(_m4);
}
function strip(g, keep = ['position', 'normal', 'color']) {
  for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
  if (!g.index) g = mergeVertices(g, 1e-6);
  return g;
}
const mergeAll = (list) => mergeGeometries(list.map((g) => strip(g)), false);

// ───────────────────────────────── materials ─────────────────────────────────
let MAT = null;
export function archMats() {
  if (MAT) return MAT;
  // wood grain runs along the member: the Ink 'wood' field is elongated along its own Y, so swizzle
  // object-space coordinates for beams lying along X or Z
  const sw = (s) => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('vec3 P_ = mix(vWPos, vOPos, uObjSpace);', `vec3 P_ = mix(vWPos, vOPos, uObjSpace).${s};`); };
  const wood = (axis, o = {}) => Ink(0xffffff, { tex: 'wood', texAmt: 0.24, texScale: 2.7, texCol: 0x100703, objSpace: true, vertexColors: true, key: 'arch_w' + axis, patch: axis === 'x' ? sw('yxz') : axis === 'z' ? sw('xzy') : undefined, hi: 0.05, ...o });
  MAT = {
    woodX: wood('x'), woodY: wood('y'), woodZ: wood('z'),
    thatch: Ink(0xffffff, { tex: 'wood', texAmt: 0.34, texScale: 3.6, texCol: 0x080402, objSpace: true, vertexColors: true, key: 'arch_th', hi: 0.04, rag: 0.3 }),
    stone: Ink(0xffffff, { tex: 'stone', texAmt: 0.2, texScale: 3.3, texCol: 0x55533f, vertexColors: true, hi: 0.03 }),
    moss: Ink(0x56673f, { tex: 'leaf', texAmt: 0.5, texScale: 11, hi: 0.06 }),
    red: Ink(0xc8402a, { tex: 'paint', texAmt: 0.07, texScale: 3, hi: 0.1, key: 'arch_red' }),
    redV: Ink(0xffffff, { tex: 'paint', texAmt: 0.07, texScale: 3, hi: 0.1, vertexColors: true, key: 'arch_redV' }),
    blackV: Ink(0xffffff, { tex: 'paint', texAmt: 0.12, texScale: 3, hi: 0.16, vertexColors: true, key: 'arch_blackV' }),
    redShrine: Ink(0xb0491d, { tex: 'paint', texAmt: 0.08, texScale: 3, hi: 0.08 }),
    black: Ink(0x2b2622, { tex: 'paint', texAmt: 0.12, texScale: 3, hi: 0.16 }),
    rope: Ink(0xffffff, { tex: 'paint', texAmt: 0.12, texScale: 30, vertexColors: true, hi: 0.06 }),
    paper: Ink(0xeeeadf, { texAmt: 0.04, texScale: 8, side: THREE.DoubleSide, selfLit: 0.02, shadeAmt: 0.9 }),
    shoji: Ink(0xebd59d, { tex: 'paint', texAmt: 0.05, texScale: 6, selfLit: 0.85, shadeAmt: 0.25 }),
    gold: Ink(0xd6a23d, { texAmt: 0.05, hi: 0.35 }),
    iron: Ink(0x37332f, { texAmt: 0.1, hi: 0.12 }),
    glowCore: Ink(0xffc46a, { selfLit: 2.4, shadeAmt: 0, texAmt: 0 }),
    lining: Ink(0xffd68e, { selfLit: 1.1, shadeAmt: 0.2, texAmt: 0.04, side: THREE.DoubleSide }),
  };
  return MAT;
}

// additive camera-facing glow card (layer 1). uRot spins it in screen space.
function glowCard(tex, color, o = {}) {
  const m = Wash(color, { transparent: true, depthWrite: false, map: tex });
  m.blending = THREE.AdditiveBlending;
  m.depthTest = o.depthTest ?? true;
  m.userData.rot = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRot = m.userData.rot;
    sh.vertexShader = 'uniform float uRot;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      vec2 sc_ = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
      float cr_ = cos(uRot), sr_ = sin(uRot);
      mvPosition.xy += vec2(cr_ * position.x - sr_ * position.y, sr_ * position.x + cr_ * position.y) * sc_;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'archGlowCard';
  return m;
}
let _texCache = {};
function radialTex() {
  return (_texCache.radial ??= canvasT(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));
}
function canvasT(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const KFONT = '"Hiragino Mincho ProN", "Hiragino Mincho Pro", "Yu Mincho", "YuMincho", "Noto Serif CJK JP", serif';
// a vertical column of brushed characters
function drawColumn(g, text, x, y0, size, col = 'rgba(10,8,6,0.92)', gap = 1.05) {
  g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${size}px ${KFONT}`;
  [...text].forEach((ch, i) => g.fillText(ch, x, y0 + i * size * gap));
}

// ───────────────────────────────── geometry primitives ─────────────────────────────────
// Dense rounded box with an even bevel (k segments per 45°) and vertices every `step` across the faces,
// so lumps and chips have something to move. o: r, step, k, lump, lumpF, chips, chipD, chipR, chipPick, deform, seed
export function blockGeo(w, h, d, o = {}) {
  const r = Math.min(o.r ?? 0.03, w * 0.49, h * 0.49, d * 0.49);
  const step = o.step ?? 0.06, k = o.k ?? 3;
  const axis = (Ln) => {
    const inner = Ln / 2 - r, m = Math.max(1, Math.ceil((2 * inner) / step)), c = [];
    for (let j = k; j >= 1; j--) c.push(-inner - r * Math.tan((j / k) * Math.PI / 4));
    for (let j = 0; j <= m; j++) c.push(-inner + (2 * inner * j) / m);
    for (let j = 1; j <= k; j++) c.push(inner + r * Math.tan((j / k) * Math.PI / 4));
    return c;
  };
  const cx = axis(w), cy = axis(h), cz = axis(d);
  let g = new THREE.BoxGeometry(1, 1, 1, cx.length - 1, cy.length - 1, cz.length - 1);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const pos = g.attributes.position;
  const ix = (u, n) => Math.round((u + 0.5) * n);
  const ia = w / 2 - r, ib = h / 2 - r, ic = d / 2 - r;
  for (let i = 0; i < pos.count; i++) {
    let x = cx[ix(pos.getX(i), cx.length - 1)], y = cy[ix(pos.getY(i), cy.length - 1)], z = cz[ix(pos.getZ(i), cz.length - 1)];
    const qx = clamp(x, -ia, ia), qy = clamp(y, -ib, ib), qz = clamp(z, -ic, ic);
    const dx = x - qx, dy = y - qy, dz = z - qz, len = Math.hypot(dx, dy, dz);
    if (len > 1e-9) { x = qx + (dx / len) * r; y = qy + (dy / len) * r; z = qz + (dz / len) * r; }
    pos.setXYZ(i, x, y, z);
  }
  g = mergeVertices(g, 1e-6);
  g.computeVertexNormals();
  return weather(g, { chipPick: diagPick, ...o });
}
const diagPick = (p, n) => (Math.abs(n.x) > 0.3) + (Math.abs(n.y) > 0.3) + (Math.abs(n.z) > 0.3) >= 2;
const rimPick = (p, n) => Math.abs(n.y) > 0.3 && Math.abs(n.y) < 0.92;

// lumps along the normal, flat chip facets, a custom deform; normals recomputed
function weather(g, o = {}) {
  const pos = g.attributes.position, nrm = g.attributes.normal;
  const v = V(), n = V();
  const sd = o.seed ?? 0;
  if (o.lump) {
    const lf = o.lumpF ?? 3;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nrm, i);
      const s = (fbm3(v.x * lf + sd * 7.31, v.y * lf + sd * 3.17, v.z * lf + sd * 1.73) - 0.5) * 2 * o.lump;
      v.addScaledVector(n, s);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
  if (o.chips) chipGeo(g, o);
  if (o.deform) {
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nrm, i);
      o.deform(v, n);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
// knock flat facets off edges: pick a candidate vertex, cut by a plane a little inside it
function chipGeo(g, o) {
  const R = rng(((o.seed ?? 0) * 7919 + 101) | 0);
  const pos = g.attributes.position, nrm = g.attributes.normal;
  const pick = o.chipPick ?? diagPick;
  const cand = [];
  const v = V(), n = V(), c = V(), P = V(), N = V();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nrm, i); if (pick(v, n)) cand.push(i); }
  if (!cand.length) return;
  const [d0, d1] = o.chipD ?? [0.012, 0.035], [r0, r1] = o.chipR ?? [0.05, 0.12];
  for (let k = 0; k < o.chips; k++) {
    const idx = cand[Math.floor(R() * cand.length)];
    P.fromBufferAttribute(pos, idx);
    N.fromBufferAttribute(nrm, idx);
    N.x += (R() - 0.5) * 0.5; N.y += (R() - 0.5) * 0.5; N.z += (R() - 0.5) * 0.5; N.normalize();
    const depth = lerp(d0, d1, R()), rad = lerp(r0, r1, R());
    c.copy(P).addScaledVector(N, -depth);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const dist = v.distanceTo(P);
      if (dist > rad) continue;
      const s = (v.x - c.x) * N.x + (v.y - c.y) * N.y + (v.z - c.z) * N.z;
      if (s <= 0) continue;
      const w = 1 - smooth(rad * 0.6, rad, dist);
      v.addScaledVector(N, -s * w);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
}

// Lathe of a rounded regular n-gon (n ≥ 20 → a circle). prof: [[apothem, y], …] bottom → top
// (go round the outside, centre points at the caps). Corner radius rc shrinks with the inset so
// bevels stay concentric. o: rc, k (corner pts), step (pts along straight edges), rot, + weather opts.
export function polyLathe(n, prof, o = {}) {
  const round = n >= 20;
  const rc = o.rc ?? 0.03, k = o.k ?? 4, rot = o.rot ?? 0;
  const aMax = Math.max(...prof.map((p) => p[0]));
  const edgeLen = 2 * aMax * Math.tan(Math.PI / n);
  const m = round ? 0 : Math.max(1, Math.ceil(edgeLen / (o.step ?? 0.05)));
  const contour = (a) => {
    const out = [];
    if (round) {
      for (let i = 0; i < n; i++) { const t = (i / n) * TAU + rot; out.push([Math.cos(t) * a, Math.sin(t) * a]); }
      return out;
    }
    const cnt = n * (k + m);
    if (a < 1e-4) { for (let i = 0; i < cnt; i++) out.push([0, 0]); return out; }
    const rr = clamp(rc - (aMax - a), 0.0025, a * 0.9);
    const cd = (a - rr) / Math.cos(Math.PI / n);
    for (let c = 0; c < n; c++) {
      const ph = ((c + 0.5) * TAU) / n + rot, cx = Math.cos(ph) * cd, cz = Math.sin(ph) * cd;
      for (let j = 0; j < k; j++) { const th = ((c + j / k) * TAU) / n + rot; out.push([cx + Math.cos(th) * rr, cz + Math.sin(th) * rr]); }
      const th = ((c + 1) * TAU) / n + rot;
      const ph2 = ((c + 1.5) * TAU) / n + rot, nx = Math.cos(ph2) * cd, nz = Math.sin(ph2) * cd;
      const ax0 = cx + Math.cos(th) * rr, az0 = cz + Math.sin(th) * rr, ax1 = nx + Math.cos(th) * rr, az1 = nz + Math.sin(th) * rr;
      for (let j = 0; j < m; j++) { const u = j / m; out.push([lerp(ax0, ax1, u), lerp(az0, az1, u)]); }
    }
    return out;
  };
  const rings = prof.map(([a, y]) => contour(a).map(([x, z]) => [x, y, z]));
  return weather(gridGeo(rings, true), { chipPick: rimPick, ...o });
}
// rings[j][i] = [x,y,z]; j runs bottom → top round the outside; i runs round (closed if closeI)
function gridGeo(rings, closeI = true) {
  const nj = rings.length, ni = rings[0].length;
  const pos = new Float32Array(nj * ni * 3);
  rings.forEach((ring, j) => ring.forEach((p, i) => pos.set(p, (j * ni + i) * 3)));
  const idx = [];
  const iMax = closeI ? ni : ni - 1;
  for (let j = 0; j < nj - 1; j++) for (let i = 0; i < iMax; i++) {
    const i2 = (i + 1) % ni;
    const a = j * ni + i, b = (j + 1) * ni + i, c = j * ni + i2, d = (j + 1) * ni + i2;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// profile for a prism/cylinder with rounded top & bottom edges: apothem a (→ top `top`), height h, bevel b
function prismProf(a, h, b, o = {}) {
  const at = o.top ?? a, step = o.step ?? 0.06, kb = o.kb ?? 4, y0 = o.y0 ?? 0;
  const pts = [[0, y0], [(a - b) * 0.5, y0]];
  for (let j = 0; j <= kb; j++) { const f = (j / kb) * Math.PI / 2; pts.push([a - b + b * Math.sin(f), y0 + b - b * Math.cos(f)]); }
  const ns = Math.max(1, Math.ceil((h - 2 * b) / step));
  for (let j = 1; j < ns; j++) { const u = j / ns; pts.push([lerp(a, at, u), y0 + b + (h - 2 * b) * u]); }
  for (let j = 0; j <= kb; j++) { const f = (j / kb) * Math.PI / 2; pts.push([at - b + b * Math.cos(f), y0 + h - b + b * Math.sin(f)]); }
  pts.push([(at - b) * 0.5, y0 + h], [0, y0 + h]);
  return pts;
}
// noisy squashed sphere (moss cushions, straw tufts)
function blobGeo(sx, sy, sz, o = {}) {
  let g = new THREE.SphereGeometry(1, o.ws ?? 18, o.hs ?? 12);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-6);
  const p = g.attributes.position, sd = o.seed ?? 0, a = o.amp ?? 0.25, f = o.f ?? 2.2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nn = 1 + a * (fbm3(x * f + sd, y * f + sd * 1.7, z * f + sd * 2.3) - 0.5) * 2;
    let Y = y * sy * nn;
    if (o.flat !== undefined) Y = Math.max(Y, -sy * o.flat);
    p.setXYZ(i, x * sx * nn, Y, z * sz * nn);
  }
  g.computeVertexNormals();
  return g;
}

// Twisted rope along a curve. o: r, rf(u) radius factor, strands (0 = plain), groove, turns (per m),
// rs radial segs, segLen, closed, caps, col/col2 strand colours, colFn(u, strand, outColor)
export function ropeGeo(pts, o = {}) {
  const curve = pts instanceof THREE.Curve ? pts : new THREE.CatmullRomCurve3(pts.map((p) => (Array.isArray(p) ? V(p[0], p[1], p[2]) : p)), !!o.closed, o.ctype ?? 'centripetal');
  const len = curve.getLength();
  const rad = o.r ?? 0.03, strands = o.strands ?? 3, rs = o.rs ?? (strands ? strands * 6 : 10), gr = o.groove ?? 0.2;
  const turns = o.turns ?? 1 / (rad * (o.twist ?? 10));
  const segL = Math.min(o.segLen ?? Math.max(rad * 0.9, 0.01), strands > 0 ? 0.75 / strands / (TAU * turns) : 1e9);
  const segs = o.segs ?? Math.max(6, Math.ceil(len / segL));
  const fr = curve.computeFrenetFrames(segs, !!o.closed);
  const P = [], Cc = [];
  const c0 = new THREE.Color(o.col ?? 0xc9a75e), c1 = new THREE.Color(o.col2 ?? o.col ?? 0xa8873f), c = new THREE.Color();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, Cp = curve.getPointAt(Math.min(u, 1)), N = fr.normals[i], B = fr.binormals[i];
    const r = rad * (o.rf ? o.rf(u) : 1), ph = TAU * turns * u * len;
    for (let j = 0; j < rs; j++) {
      const th = (j / rs) * TAU;
      let rr = r, dk = 1;
      if (strands > 0) { const s = 0.5 + 0.5 * Math.cos(strands * (th - ph)); rr = r * (1 - gr + gr * Math.sqrt(s)); dk = lerp(o.grooveDark ?? 0.32, 1, smooth(0.0, 0.45, s)); }
      const cs = Math.cos(th), sn = Math.sin(th);
      P.push(Cp.x + (N.x * cs + B.x * sn) * rr, Cp.y + (N.y * cs + B.y * sn) * rr, Cp.z + (N.z * cs + B.z * sn) * rr);
      const si = strands > 0 ? ((Math.floor(((th - ph) / TAU) * strands + 0.5) % strands) + strands) % strands : 0;
      if (o.colFn) o.colFn(u, si, c); else c.copy(si % 2 ? c1 : c0);
      const sh = (0.93 + 0.14 * h3(i * 0.37, j * 1.3, 2.1)) * dk;
      Cc.push(c.r * sh, c.g * sh, c.b * sh);
    }
  }
  const idx = [];
  for (let i = 0; i < segs; i++) for (let j = 0; j < rs; j++) {
    const a = i * rs + j, b = i * rs + ((j + 1) % rs), cc = (i + 1) * rs + j, d = (i + 1) * rs + ((j + 1) % rs);
    idx.push(a, b, cc, b, d, cc);
  }
  if (!o.closed && o.caps !== false) {
    for (const end of [0, 1]) {
      const ci = P.length / 3, Cp = curve.getPointAt(end);
      P.push(Cp.x, Cp.y, Cp.z);
      Cc.push(Cc[end ? (segs * rs) * 3 : 0], Cc[(end ? segs * rs : 0) * 3 + 1], Cc[(end ? segs * rs : 0) * 3 + 2]);
      const base = end ? segs * rs : 0;
      for (let j = 0; j < rs; j++) {
        const a = base + j, b = base + ((j + 1) % rs);
        if (end) idx.push(ci, a, b); else idx.push(ci, b, a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// vertex paint for wood: base colour × slow variation, end grain darker (normal along `axis`)
function tintGeo(g, hex, o = {}) {
  const base = new THREE.Color(hex), end = o.endCol !== undefined ? new THREE.Color(o.endCol) : base.clone().multiplyScalar(o.endK ?? 0.5);
  const ax = { x: 0, y: 1, z: 2 }[o.axis] ?? -1;
  const pos = g.attributes.position, nrm = g.attributes.normal, n = pos.count;
  const col = new Float32Array(n * 3), c = new THREE.Color();
  const va = o.vary ?? 0.1, sd = o.seed ?? 0, f = o.varyF ?? 1.3;
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    c.copy(base);
    if (ax >= 0) c.lerp(end, smooth(0.6, 0.95, Math.abs(nrm.getComponent(i, ax))));
    const v = 1 + va * (fbm3(x * f + sd * 3.1, y * f + sd * 1.9, z * f + sd * 5.3) - 0.5) * 2;
    col[i * 3] = c.r * v; col[i * 3 + 1] = c.g * v; col[i * 3 + 2] = c.b * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const _wb = new Map();
// a rounded wooden member, vertex-tinted; cached (shared) by its parameters
function wbox(w, h, d, o = {}) {
  const key = [w, h, d, o.r ?? 0.02, o.axis, o.col ?? 0x8b6433, o.endK ?? 0.5, o.seed ?? 0].join(',');
  if (!_wb.has(key)) {
    const r = Math.min(o.r ?? 0.02, w * 0.45, h * 0.45, d * 0.45);
    const g = new RoundedBoxGeometry(w, h, d, 3, r);
    g.deleteAttribute('uv');
    _wb.set(key, tintGeo(g, o.col ?? 0x8b6433, { axis: o.axis, endK: o.endK ?? 0.5, seed: o.seed ?? 0, vary: o.vary }));
  }
  return _wb.get(key);
}
const woodMatFor = (axis) => (axis === 'x' ? archMats().woodX : axis === 'z' ? archMats().woodZ : archMats().woodY);

// vertex paint for stone: base mottling, moss on up-facing surfaces, drip streaks down the sides,
// a damp darker base. o: base, moss (0..1+), mossLo, mossF, drips, damp, dampH, y0, y1, mossMask(p,n)
export function paintStone(g, o = {}) {
  const base = new THREE.Color(o.base ?? 0x8d896e), moss = new THREE.Color(o.mossCol ?? 0x5b6a43), moss2 = new THREE.Color(0x76854a);
  const dark = new THREE.Color(o.dark ?? 0x3f3e33), dampC = new THREE.Color(0x4a5238);
  const pos = g.attributes.position, nrm = g.attributes.normal, cnt = pos.count;
  g.computeBoundingBox();
  const y0 = o.y0 ?? g.boundingBox.min.y, y1 = o.y1 ?? g.boundingBox.max.y, hh = Math.max(y1 - y0, 1e-3);
  const col = new Float32Array(cnt * 3), c = new THREE.Color(), mc = new THREE.Color();
  const sd = o.seed ?? 0, mo = o.moss ?? 0.8, mlo = o.mossLo ?? 0.5, mf = o.mossF ?? 2.6, dr = o.drips ?? 0.5, dm = o.damp ?? 0.3, dh = o.dampH ?? 0.35;
  const p = V(), n = V();
  for (let i = 0; i < cnt; i++) {
    p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nrm, i);
    const x = p.x + sd * 13.1, y = p.y, z = p.z + sd * 7.7;
    c.copy(base).multiplyScalar(0.88 + 0.24 * fbm3(x * 1.4, y * 1.4, z * 1.4));
    // a cooler/greener cast in blotches
    c.lerp(dampC, 0.18 * smooth(0.5, 0.8, fbm3(x * 0.9 + 4, y * 0.9, z * 0.9)));
    const ht = clamp((y - y0) / hh);
    const side = 1 - Math.abs(n.y);
    const st = smooth(0.48, 0.74, vn3(x * 9, y * 0.55, z * 9)) * side * dr * (0.35 + 0.65 * Math.pow(ht, 0.6));
    c.lerp(dark, st * 0.75);
    const dmp = (1 - smooth(y0, y0 + dh, y)) * dm;
    c.lerp(dampC, dmp * 0.7).multiplyScalar(1 - dmp * 0.25);
    let m = smooth(mlo, mlo + 0.28, n.y + (fbm3(x * mf, y * mf, z * mf) - 0.5) * 1.3) * mo;
    m += smooth(0.62, 0.8, fbm3(x * 4.1, y * 4.1, z * 4.1)) * (1 - ht) * 0.5 * mo * side;   // creeping up from the ground
    m += smooth(0.58, 0.74, fbm3(x * 2.6 + 3, y * 2.6, z * 2.6)) * Math.pow(ht, 1.5) * side * mo * (o.mossSide ?? 0.7);   // patches on upper sides
    if (o.mossMask) m *= o.mossMask(p, n);
    mc.copy(moss).lerp(moss2, fbm3(x * 6, y * 6, z * 6));
    c.lerp(mc, clamp(m));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const stoneBlock = (w, h, d, o = {}) => paintStone(blockGeo(w, h, d, { r: 0.035, step: 0.06, lump: 0.01, lumpF: 3.2, chips: 4, chipD: [0.012, 0.035], chipR: [0.05, 0.13], ...o }), o.paint ?? {});

// zigzag paper streamer (shide); top attaches at origin, hangs down −Y
let _shide = null;
function shideGeo() {
  if (_shide) return _shide;
  const parts = [];
  // the classic lightning-bolt zigzag: four sheared panels stepping alternately sideways, each
  // folded a little so neighbouring panels catch the light differently
  const w = 0.048, s = 0.072, n = 4;
  const tie = new THREE.BoxGeometry(0.018, 0.03, 0.004); bake(tie, [0, 0.008, 0]); parts.push(tie);
  for (let k = 0; k < n; k++) {
    const g = new THREE.BoxGeometry(w, s, 0.003, 2, 2, 1);
    const sgn = k % 2 ? 1 : -1, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - sgn * 0.45 * p.getY(i));   // shear
    bake(g, [sgn * w * 0.38 + k * 0.006, -s * (k + 0.5) - 0.006, 0], [sgn * 0.08, sgn * 0.3, 0]);
    parts.push(g);
  }
  return (_shide = mergeAll(parts));
}
// straw tassel (fusa): narrow at the tie, flaring, frayed at the bottom; hangs −Y from origin
function fusaGeo(len = 0.26, r = 0.045, seed = 0) {
  const NT = 64, rings = [];
  const prof = [];
  prof.push([0, -len - 0.004]);
  for (let j = 0; j <= 16; j++) { const u = j / 16; prof.push([r * (0.5 + 0.5 * Math.pow(1 - u, 0.8)) * (u < 0.06 ? 0.85 + 2.5 * u : 1), -len + len * u]); }
  prof.push([r * 0.55, 0.0], [0, 0.0]);
  for (const [a, y] of prof) {
    const ring = [];
    for (let i = 0; i < NT; i++) {
      const th = (i / NT) * TAU;
      const fray = y < -len * 0.85 ? 1 + 0.25 * (h3(i, seed, 1) - 0.5) : 1;
      const rr = a * (1 - 0.1 * Math.pow(Math.abs(Math.sin(th * 9 + y * 6 + seed)), 0.5)) * fray;
      ring.push([Math.cos(th) * rr, y - (y < -len * 0.9 ? 0.02 * h3(i * 1.7, seed, 2) : 0), Math.sin(th) * rr]);
    }
    rings.push(ring);
  }
  const g = paintRope(gridGeo(rings, true), 0xd4b66a, 0x9c7f3c, 9);
  return g;
}
function paintRope(g, a, b, f = 14) {
  const pos = g.attributes.position, cA = new THREE.Color(a), cB = new THREE.Color(b), c = new THREE.Color();
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    c.copy(cA).lerp(cB, smooth(0.3, 0.7, vn3(Math.cos(a) * f * 0.4, pos.getY(i) * 1.5, Math.sin(a) * f * 0.4)));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// ───────────────────────────────── shimenawa ─────────────────────────────────
// Sacred straw rope sagging from p0 to p1 (group space), fat in the middle, with zigzag paper shide
// and straw tassels hanging off it. o: sag, r (max radius), shide (count), fusa (count), seed
export function shimenawa(p0, p1, o = {}) {
  const m = archMats();
  const g = new THREE.Group(); g.name = 'shimenawa';
  const a = V(...p0), b = V(...p1), sag = o.sag ?? 0.2, R = o.r ?? 0.08;
  const pts = [];
  for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(a.clone().lerp(b, u).add(V(0, -sag * 4 * u * (1 - u), 0))); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const rf = (u) => 0.38 + 0.62 * Math.pow(Math.sin(Math.PI * u), 0.75);
  const rope = ropeGeo(curve, { r: R, rf, strands: 3, groove: 0.26, turns: 1 / (R * 6), col: 0xd2b56c, col2: 0xb89a52, segLen: R * 0.45 });
  M(rope, m.rope, g, o.line ?? Math.max(0.012, R * 0.3));
  const ns = o.shide ?? 4, nf = o.fusa ?? 3, tot = ns + nf;
  const R2 = rng((o.seed ?? 3) * 31 + 7);
  for (let k = 0; k < tot; k++) {
    const u = (k + 1) / (tot + 1);
    const p = curve.getPointAt(u), rr = R * rf(u);
    const isShide = ns && nf ? k % 2 === 0 : !!ns;
    if (isShide) {
      const s = M(shideGeo(), m.paper, g, 0.01, [p.x, p.y - rr * 0.8, p.z + (R2() - 0.5) * 0.02], [(R2() - 0.5) * 0.15, (R2() - 0.5) * 0.6, (R2() - 0.5) * 0.12]);
      s.scale.setScalar(o.shideScale ?? 1.4 * Math.max(0.6, R / 0.08));
    } else {
      const f = M(fusaGeo(0.26 * (o.fusaScale ?? 1) * Math.max(0.6, R / 0.08), 0.045 * Math.max(0.6, R / 0.08), k), m.rope, g, 0.01, [p.x, p.y - rr * 0.7, p.z]);
      f.rotation.z = (R2() - 0.5) * 0.08;
    }
  }
  g.userData.curve = curve;
  return g;
}

// ───────────────────────────────── 1. stone torii ─────────────────────────────────
// Weathered grey-green stone torii (myōjin form): 3.6 m to the kasagi top, pillar centres 3.4 m
// apart. Origin: ground level, midway between the pillar bases; the gate stands in the XY plane and
// the path passes through it along ±Z (visitors approach from −Z). Shimenawa hangs on the −Z face.
export function stoneTorii() {
  const m = archMats();
  const g = new THREE.Group(); g.name = 'stoneTorii';
  const px = 1.7, S = 0x8b8c75;
  const paint = (o = {}) => ({ base: S, moss: 0.9, drips: 0.65, ...o });
  for (const s of [-1, 1]) {
    const sd = s > 0 ? 3 : 7;
    // footing block, the kamebara mound and the pillar
    M(stoneBlock(0.66, 0.34, 0.66, { r: 0.05, chips: 6, seed: sd, lump: 0.016, paint: paint({ seed: sd, moss: 1.1, damp: 0.5 }) }), m.stone, g, 0.05, [s * px, 0.1, 0]);
    M(paintStone(polyLathe(48, [[0, 0.25], [0.3, 0.25], [0.305, 0.28], [0.29, 0.31], [0.25, 0.345], [0.215, 0.36], [0, 0.36]], { lump: 0.008, seed: sd + 1 }), paint({ seed: sd + 1, moss: 1.2 })), m.stone, g, 0.04, [s * px, 0, 0]);
    const pil = polyLathe(48, prismProf(0.2, 2.9, 0.025, { top: 0.178, step: 0.09, y0: 0.3 }), { lump: 0.011, lumpF: 2.6, chips: 7, chipD: [0.012, 0.03], chipR: [0.06, 0.15], seed: sd + 2, chipPick: (p, n) => Math.abs(n.y) < 0.4 && h3(p.x, p.y * 3, p.z) > 0.4 });
    M(paintStone(pil, paint({ seed: sd + 2, moss: 0.7, mossLo: 0.55 })), m.stone, g, 0.07, [s * px, 0, 0]);
  }
  // nuki (tie beam) and its moss
  M(stoneBlock(4.15, 0.24, 0.18, { r: 0.04, step: 0.08, lump: 0.012, chips: 8, seed: 11, paint: paint({ seed: 11, moss: 1.1, mossLo: 0.35 }) }), m.stone, g, 0.06, [0, 2.62, 0]);
  // gakuzuka strut + plaque
  M(stoneBlock(0.15, 0.48, 0.13, { r: 0.025, chips: 2, seed: 12, paint: paint({ seed: 12 }) }), m.stone, g, 0.04, [0, 2.97, 0]);
  M(stoneBlock(0.42, 0.5, 0.085, { r: 0.03, lump: 0.002, chips: 3, seed: 13, chipD: [0.006, 0.015], chipR: [0.03, 0.06], paint: paint({ seed: 13, moss: 0.6 }) }), m.stone, g, 0.04, [0, 2.97, -0.06]);
  const plaqueTex = canvasT(256, 320, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgba(40,40,30,0.75)'; c.lineWidth = 9; c.strokeRect(14, 14, w - 28, h - 28);
    drawColumn(c, '山神社', w / 2, 70, 82, 'rgba(32,30,22,0.88)', 1.08);
  });
  M(new THREE.PlaneGeometry(0.36, 0.44), Ink(0x8e8f78, { face: plaqueTex, vertexColors: false, tex: 'stone', texAmt: 0.12, texScale: 3, texCol: 0x2a2a20 }), g, 0.0, [0, 2.97, -0.1065], [0, Math.PI, 0]);
  // shimaki + kasagi: one long curve with flicked-up ends
  const lift = (L2, a, pw) => (v) => { v.y += a * Math.pow(Math.abs(v.x) / L2, pw); };
  M(stoneBlock(4.5, 0.21, 0.25, { r: 0.035, step: 0.08, lump: 0.012, chips: 8, seed: 14, deform: lift(2.25, 0.07, 2.2), paint: paint({ seed: 14, moss: 0.6 }) }), m.stone, g, 0.06, [0, 3.285, 0]);
  const kas = blockGeo(4.9, 0.25, 0.38, {
    r: 0.05, step: 0.08, lump: 0.014, chips: 10, seed: 15, chipD: [0.015, 0.04], chipR: [0.07, 0.16],
    deform: (v) => { const u = Math.abs(v.x) / 2.45; v.y += 0.13 * Math.pow(u, 2.4) + (v.y > 0 ? 0.03 * (1 - Math.abs(v.z) / 0.19) : 0); v.y *= 1 + 0.25 * Math.pow(u, 4); },
  });
  M(paintStone(kas, paint({ seed: 15, moss: 1.5, mossLo: 0.25, mossF: 2.2 })), m.stone, g, 0.08, [0, 3.505, 0]);
  // moss cushions on the kasagi and the footings
  const mosses = [];
  const R = rng(55);
  for (let i = 0; i < 9; i++) {
    const x = (R() - 0.5) * 4.2, u = Math.abs(x) / 2.45;
    mosses.push(bake(blobGeo(0.12 + R() * 0.2, 0.05 + R() * 0.03, 0.1 + R() * 0.07, { seed: i * 3.1, flat: 0.2 }), [x, 3.505 + 0.125 + 0.03 + 0.13 * Math.pow(u, 2.4), (R() - 0.5) * 0.1], [0, R() * 3, 0]));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = R() * TAU;
    mosses.push(bake(blobGeo(0.1 + R() * 0.08, 0.05, 0.08 + R() * 0.05, { seed: 40 + i + s, flat: 0.2 }), [s * px + Math.cos(a) * 0.27, 0.27, Math.sin(a) * 0.27], [0, a, 0]));
  }
  for (let i = 0; i < 4; i++) {
    const x = (R() - 0.5) * 3.8;
    mosses.push(bake(blobGeo(0.1 + R() * 0.12, 0.035, 0.07, { seed: 70 + i, flat: 0.3 }), [x, 2.62 + 0.12 + 0.012, 0], [0, R() * 0.4, 0]));
  }
  M(mergeAll(mosses), m.moss, g, 0.012);
  // shimenawa: ring lashings round both pillars, the sagging rope across the front
  const yR = 2.38;
  for (const s of [-1, 1]) {
    const ring = [];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; ring.push(V(s * px + Math.cos(a) * 0.225, yR + 0.015 * Math.sin(a * 2), Math.sin(a) * 0.225)); }
    M(ropeGeo(new THREE.CatmullRomCurve3(ring, true), { r: 0.035, closed: true, strands: 3, groove: 0.24, col: 0xd2b56c, col2: 0xb89a52 }), m.rope, g, 0.014);
  }
  const sh = shimenawa([-px + 0.12, yR, -0.2], [px - 0.12, yR, -0.2], { sag: 0.3, r: 0.085, shide: 4, fusa: 3, seed: 5 });
  g.add(sh);
  return g;
}

// ───────────────────────────────── 2. vermilion torii ─────────────────────────────────
// Fushimi-Inari style gate: 3.0 m to the kasagi tips, pillar centres 2.8 m apart, pillars 0.2 m,
// black nemaki bases, black kasagi with upturned ends over a vermilion shimaki, nuki tie beam with
// kusabi wedges, gakuzuka centre post, donor inscription painted on the +Z (uphill) side of the
// pillars. Origin: ground midway between the pillar bases (pillars run 0.5 m below for sinking
// into kerbs); gate in the XY plane, passage along ±Z. Geometry/materials are shared by every gate.
let VG = null;
function vgParts() {
  if (VG) return VG;
  const m = archMats();
  const parts = [];
  const P = (geo, mat, line, pos, rot = [0, 0, 0], name = '') => parts.push({ geo, mat, line, pos, rot, name });
  const px = 1.4;
  // inscription texture: canvas centre column faces +Z (thetaStart = π)
  const H0 = -0.5, H1 = 2.56;
  const tex = canvasT(256, 1024, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const Y = (y) => ((H1 - y) / (H1 - H0)) * h;
    // weathering: dirt splash darkening above the nemaki, sun-faded patches, run streaks
    const gd = c.createLinearGradient(0, Y(0.95), 0, Y(0.3));
    gd.addColorStop(0, 'rgba(70,22,14,0)'); gd.addColorStop(1, 'rgba(70,22,14,0.45)');
    c.fillStyle = gd; c.fillRect(0, Y(0.95), w, Y(0.3) - Y(0.95));
    const R = rng(77);
    for (let k = 0; k < 26; k++) {
      const x = R() * w, y0 = Y(2.5 - R() * 2.0), len = 30 + R() * 160, wd = 2 + R() * 7;
      c.fillStyle = R() < 0.5 ? `rgba(120,32,20,${0.12 + R() * 0.14})` : `rgba(235,120,85,${0.08 + R() * 0.1})`;
      c.fillRect(x, y0, wd, len);
    }
    for (let k = 0; k < 14; k++) {
      c.fillStyle = `rgba(240,140,100,${0.06 + R() * 0.08})`;
      c.beginPath(); c.ellipse(R() * w, Y(0.6 + R() * 1.9), 8 + R() * 22, 14 + R() * 40, 0, 0, TAU); c.fill();
    }
    drawColumn(c, '奉納', w / 2, Y(2.05), 40, 'rgba(12,8,6,0.93)', 1.15);
    drawColumn(c, '大願成就', w / 2, Y(1.62), 27, 'rgba(12,8,6,0.9)', 1.12);
    drawColumn(c, '吉日', w / 2 + 2, Y(0.86), 22, 'rgba(12,8,6,0.85)', 1.1);
  });
  const insc = Ink(0xc8402a, { face: tex, vertexColors: false, tex: 'paint', texAmt: 0.07, texScale: 3, hi: 0.1, key: 'arch_insc' });
  const pil = new THREE.CylinderGeometry(0.094, 0.103, H1 - H0, 40, 8, false, Math.PI, TAU);
  for (const s of [-1, 1]) P(pil, insc, 0.04, [s * px, (H1 + H0) / 2, 0], [0, 0, 0], 'pillar');
  // nemaki (black base wrap) with a rolled top, a thin rim band
  const nem = polyLathe(48, [[0, -0.5], [0.118, -0.5], [0.118, 0.3], [0.1175, 0.31], [0.115, 0.318], [0.11, 0.323], [0.104, 0.326], [0, 0.326]]);
  const rim = polyLathe(48, [[0.1, 0.33], [0.11, 0.33], [0.112, 0.335], [0.112, 0.35], [0.11, 0.355], [0.1, 0.355]]);
  // daiwa ring at the pillar head
  const dai = polyLathe(48, [[0.0, 2.43], [0.11, 2.43], [0.118, 2.437], [0.12, 2.45], [0.12, 2.548], [0.114, 2.556], [0, 2.556]]);
  for (const s of [-1, 1]) {
    P(nem, m.black, 0.035, [s * px, 0, 0], [0, 0, 0], 'nemaki');
    P(rim, m.black, 0.02, [s * px, 0, 0], [0, 0, 0], 'nemakiRim');
    P(dai, m.black, 0.035, [s * px, 0, 0], [0, 0, 0], 'daiwa');
  }
  // shimaki (vermilion) and kasagi (black), both swept up at the ends
  const shim = blockGeo(3.55, 0.15, 0.17, { r: 0.022, step: 0.1, deform: (v) => { v.y += 0.05 * Math.pow(Math.abs(v.x) / 1.775, 2.3); } });
  P(tintGeo(shim, 0xc8402a, { axis: 'x', endK: 0.62, vary: 0.1, seed: 2 }), m.redV, 0.04, [0, 2.635, 0], [0, 0, 0], 'shimaki');
  const kas = blockGeo(3.98, 0.17, 0.27, {
    r: 0.03, step: 0.09,
    deform: (v) => {
      const u = Math.abs(v.x) / 1.99, sx = Math.sign(v.x);
      v.x += sx * 0.05 * ((v.y + 0.085) / 0.17) * Math.pow(u, 10);          // tips cut on a slant
      v.y += (v.y > 0 ? 0.024 * (1 - Math.abs(v.z) / 0.135) : 0);             // peaked top
      v.y = v.y * (1 + 0.28 * Math.pow(u, 4)) + 0.13 * Math.pow(u, 2.4);      // flared + upturned
    },
  });
  P(tintGeo(kas, 0x2b2622, { axis: 'x', endK: 0.7, vary: 0.12, seed: 3 }), m.blackV, 0.055, [0, 2.795, 0], [0, 0, 0], 'kasagi');
  // nuki + kusabi wedges outside each pillar (top and bottom of the beam)
  P(tintGeo(blockGeo(3.45, 0.15, 0.085, { r: 0.018, step: 0.12 }), 0xc8402a, { axis: 'x', endK: 0.62, vary: 0.1, seed: 4 }), m.redV, 0.04, [0, 2.2, 0], [0, 0, 0], 'nuki');
  const wedge = blockGeo(0.05, 0.085, 0.1, { r: 0.008, step: 0.03, deform: (v) => { v.x *= 1 - 0.45 * ((v.y + 0.0425) / 0.085); } });
  for (const s of [-1, 1]) {
    P(wedge, m.red, 0.025, [s * (px + 0.128), 2.2 + 0.075 + 0.04, 0], [0, 0, 0], 'kusabi');
    P(wedge, m.red, 0.025, [s * (px + 0.128), 2.2 - 0.075 - 0.04, 0], [0, 0, Math.PI], 'kusabi');
  }
  // gakuzuka
  P(tintGeo(blockGeo(0.12, 0.3, 0.075, { r: 0.015, step: 0.04 }), 0xc8402a, { axis: 'y', endK: 0.7, vary: 0.1, seed: 5 }), m.redV, 0.035, [0, 2.42, 0], [0, 0, 0], 'gakuzuka');
  return (VG = parts);
}
export function vermilionTorii(scale = 1) {
  const g = new THREE.Group(); g.name = 'vermilionTorii';
  for (const p of vgParts()) M(p.geo, p.mat, g, p.line, p.pos, p.rot, { name: p.name });
  g.scale.setScalar(scale);
  return g;
}
// All the stair gates as InstancedMeshes (one per part), standing on the kerbs of the stairs.
// opts: stairs (stoneStairs opts, default layout), gates (count, default layout.torii.gates),
// positions ([[x,y,z],…] overrides). Origin: world (same frame as stoneStairs). userData.gates = bases.
export function toriiTunnel(o = {}) {
  const c = stairCfg(o.stairs);
  const n = o.positions?.length ?? o.gates ?? L.torii.gates;
  const bases = o.positions ?? Array.from({ length: n }, (_, i) => { const z = c.z0 + ((i + 0.5) * (c.z1 - c.z0)) / n; return [0, kerbTop(c, z) - 0.02, z]; });
  const g = new THREE.Group(); g.name = 'toriiTunnel';
  const gm = bases.map(([x, y, z]) => new THREE.Matrix4().makeTranslation(x, y, z));
  const pm = new THREE.Matrix4(), mm = new THREE.Matrix4();
  for (const p of vgParts()) {
    const im = new THREE.InstancedMesh(p.geo, p.mat, n);
    _e.set(p.rot[0], p.rot[1], p.rot[2]); _q.setFromEuler(_e);
    pm.compose(V(...p.pos), _q, V(1, 1, 1));
    for (let i = 0; i < n; i++) im.setMatrixAt(i, mm.multiplyMatrices(gm[i], pm));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = true; im.receiveShadow = true;
    im.userData.line = p.line;
    im.name = p.name;
    g.add(im);
  }
  g.userData.gates = bases;
  return g;
}

// ───────────────────────────────── 3. stone stairs ─────────────────────────────────
// Stair config shared by the geometry and stairsHeight (deterministic per-stone jitter).
function stairCfg(o = {}) {
  const T = L.torii;
  const c = { z0: o.z0 ?? T.z0, z1: o.z1 ?? T.z1, y0: o.y0 ?? T.y0, y1: o.y1 ?? T.y1, width: o.width ?? T.width, seed: o.seed ?? 1 };
  c.N = o.N ?? Math.max(1, Math.round((c.y1 - c.y0) / 0.2));
  c.rise = (c.y1 - c.y0) / c.N; c.run = (c.z1 - c.z0) / c.N; c.slope = c.rise / c.run;
  c.kerbW = 0.34; c.kerbX = c.width / 2 + c.kerbW / 2 + 0.01; c.kerbUp = 0.16;
  c.steps = [];
  for (let i = 0; i < c.N; i++) {
    const R = rng(c.seed * 1000 + i * 7 + 1);
    const split = R() < 0.22 ? null : (R() - 0.5) * 1.0;
    c.steps.push({ split, j: [(R() - 0.5) * 0.02, (R() - 0.5) * 0.02], tilt: [(R() - 0.5) * 0.014, (R() - 0.5) * 0.014] });
  }
  return c;
}
const wearDip = (x) => 0.014 * Math.exp(-((x / 0.55) ** 2));
const kerbTop = (c, z) => c.y0 + c.rise + (z - c.z0) * c.slope + c.kerbUp;
function stepTop(c, i, x) {
  const s = c.steps[i], k = s.split === null || x < s.split ? 0 : 1;
  return c.y0 + (i + 1) * c.rise + s.j[k] + s.tilt[k] * x - wearDip(x);
}
function heightAt(c, x, z) {
  if (z < c.z0) return c.y0;
  if (z >= c.z1) return c.y1;
  const i = Math.min(c.N - 1, Math.floor((z - c.z0) / c.run));
  const st = stepTop(c, i, clamp(x, -c.width / 2, c.width / 2));
  if (Math.abs(x) > c.width / 2 + 0.01 && Math.abs(x) < c.width / 2 + c.kerbW + 0.02) return Math.max(st, kerbTop(c, z));
  return st;
}
let _defCfg = null;
// Top surface of the layout's torii stairs at (x, z): the tread a foot lands on (z < z0 → y0,
// z ≥ z1 → y1, on the kerbs → kerb top). Pass a cfg (stoneStairs(...).userData.cfg) for other stairs.
export function stairsHeight(x, z, cfg) { return heightAt(cfg ?? (_defCfg ??= stairCfg()), x, z); }

// Stone staircase: individual worn steps (one long stone or two, slightly irregular, chipped noses,
// a worn dip down the middle, moss in the joints), sloped kerb stones both sides with corner posts at
// each end, stone lanterns on plinths beside it. Origin: WORLD (defaults: layout.torii, z 70→100,
// y 24→38, 2.6 m wide, steps rise 0.2). opts: z0 z1 y0 y1 width N seed, lanterns: [[side, frac],…]
// userData: heightAt(x,z), cfg, lanterns [{x,y,z}], kerbTop(z)
export function stoneStairs(o = {}) {
  const m = archMats();
  const c = stairCfg(o);
  const g = new THREE.Group(); g.name = 'stoneStairs';
  const W = c.width, T = c.rise + 0.34, D = c.run + 0.12;
  const stones = [], mossG = [];
  for (let i = 0; i < c.N; i++) {
    const s = c.steps[i];
    const zF = c.z0 + i * c.run;
    const cuts = s.split === null ? [[-W / 2, W / 2, 0]] : [[-W / 2, s.split - 0.004, 0], [s.split + 0.004, W / 2, 1]];
    for (const [xa, xb, k] of cuts) {
      const w = xb - xa, xc = (xa + xb) / 2, seed = i * 2 + k + c.seed * 97;
      const topY = c.y0 + (i + 1) * c.rise + s.j[k];
      const geo = blockGeo(w, T, D, {
        r: 0.04, step: 0.1, k: 3, lump: 0.006, lumpF: 4, seed,
        chips: 2 + (seed % 3), chipD: [0.015, 0.045], chipR: [0.06, 0.16],
        chipPick: (p, n) => n.y > 0.25 && n.z < -0.25,      // the worn nose takes the knocks
        deform: (v) => {
          const wt = smooth(T / 2 - 0.06, T / 2, v.y);
          const xw = v.x + xc;
          v.y += wt * (s.tilt[k] * xw - wearDip(xw));
        },
      });
      paintStone(geo, {
        base: 0x979179, seed, moss: 0.9, mossLo: 0.55, drips: 0.25, damp: 0, y0: -T / 2, y1: T / 2,
        mossMask: (p, n) => smooth(0.36, 0.5, Math.abs(p.x + xc) / W) + smooth(0.6, 0.8, fbm3((p.x + xc) * 3, i * 0.7, p.z * 3)) * 0.6,
      });
      bake(geo, [xc, topY - T / 2, zF + D / 2]);
      stones.push(geo);
    }
    // moss tufts in the joint at the foot of this riser
    const R = rng(c.seed * 5000 + i * 13);
    const nb = 1 + Math.floor(R() * 3);
    const yJ = i === 0 ? c.y0 : c.y0 + i * c.rise + c.steps[i - 1].j[0];
    for (let b = 0; b < nb; b++) {
      const len = 0.15 + R() * 0.45, x = (R() - 0.5) * (W - len - 0.1);
      mossG.push(bake(blobGeo(len / 2, 0.028 + R() * 0.012, 0.045, { seed: i * 3.3 + b, flat: 0.1, amp: 0.3, ws: 16, hs: 8 }), [x, yJ + 0.004, zF - 0.012], [0, (R() - 0.5) * 0.1, 0]));
    }
    // along the kerbs
    for (const sd of [-1, 1]) if (R() < 0.7) {
      const len = 0.2 + R() * 0.2;
      mossG.push(bake(blobGeo(0.05, 0.03, len / 2, { seed: i * 7.1 + sd, flat: 0.1, amp: 0.3, ws: 12, hs: 8 }), [sd * (W / 2 - 0.035), c.y0 + (i + 1) * c.rise - 0.005, zF + c.run * (0.3 + R() * 0.4)], [0, 0, 0]));
    }
  }
  M(mergeAll(stones), m.stone, g, 0.035);
  // kerbs: long stones tilted to the slope, tops above the nosing line
  const alpha = Math.atan(c.slope), Ls = 1.55, kerbH = 0.8;
  const zs = c.z0 - 0.25, ze = c.z1 + 0.05, slopeLen = (ze - zs) / Math.cos(alpha);
  const nk = Math.ceil(slopeLen / Ls), segL = slopeLen / nk;
  const kerbs = [];
  for (const sd of [-1, 1]) {
    for (let k = 0; k < nk; k++) {
      const zc = zs + (k + 0.5) * segL * Math.cos(alpha), seed = 300 + k * 2 + (sd > 0 ? 1 : 0) + c.seed * 31;
      const yTop = kerbTop(c, zc);
      const geo = stoneBlock(c.kerbW, kerbH, segL - 0.03, { r: 0.045, step: 0.12, lump: 0.013, chips: 5, seed, paint: { base: 0x8d8a70, seed, moss: 1.2, mossLo: 0.4, drips: 0.4, y0: -kerbH / 2, y1: kerbH / 2 } });
      bake(geo, [sd * c.kerbX, yTop - (kerbH / 2) * Math.cos(alpha), zc + (kerbH / 2) * Math.sin(alpha)], [-alpha, 0, 0]);
      kerbs.push(geo);
    }
    // corner posts (sode-ishi) at both ends
    for (const [zz, yy] of [[c.z0 - 0.42, c.y0], [c.z1 + 0.26, c.y1]]) {
      const seed = 600 + (sd > 0 ? 1 : 0) + (zz > c.z0 ? 2 : 0) + c.seed * 17;
      const geo = stoneBlock(0.44, 1.2, 0.44, { r: 0.05, lump: 0.015, chips: 6, seed, paint: { base: 0x8d8a70, seed, moss: 1.2, mossLo: 0.35, drips: 0.6 } });
      bake(geo, [sd * c.kerbX, yy + 0.62 - 0.6 + (zz > c.z0 ? 0.08 : 0.4), zz]);
      kerbs.push(geo);
      mossG.push(bake(blobGeo(0.17, 0.05, 0.16, { seed: seed * 1.3, flat: 0.2 }), [sd * c.kerbX, yy + 0.62 + (zz > c.z0 ? 0.08 : 0.4) + 0.02, zz], [0, seed, 0]));
    }
  }
  M(mergeAll(kerbs), m.stone, g, 0.045);
  // moss on the kerb tops
  const R = rng(c.seed * 77);
  for (const sd of [-1, 1]) for (let k = 0; k < nk * 1.2; k++) {
    const zc = zs + R() * (ze - zs), yTop = kerbTop(c, zc), len = 0.2 + R() * 0.5;
    mossG.push(bake(blobGeo(0.1 + R() * 0.06, 0.035, len / 2, { seed: k * 1.7 + sd * 9, flat: 0.15, amp: 0.3, ws: 14, hs: 8 }), [sd * (c.kerbX + (R() - 0.5) * 0.12), yTop + 0.01, zc], [-alpha, (R() - 0.5) * 0.3, 0]));
  }
  M(mergeAll(mossG), m.moss, g, 0.008);
  // lanterns on plinths beside the stairs
  const lans = [];
  for (const [side, f] of o.lanterns ?? [[-1, 0.12], [1, 0.37], [-1, 0.62], [1, 0.87]]) {
    const z = c.z0 + f * (c.z1 - c.z0), x = side * (c.kerbX + c.kerbW / 2 + 0.55), y = kerbTop(c, z) + 0.06;
    const seed = 800 + Math.round(f * 100);
    M(stoneBlock(0.68, 1.6, 0.68, { r: 0.05, lump: 0.015, chips: 6, seed, paint: { base: 0x8d8a70, seed, moss: 1.1, mossLo: 0.35, drips: 0.6 } }), m.stone, g, 0.05, [x, y - 0.8, z]);
    const lan = stoneLantern({ seed: seed + 1 });
    lan.scale.setScalar(o.lanternScale ?? 0.85);
    lan.position.set(x, y, z);
    lan.rotation.y = side > 0 ? Math.PI : 0;
    g.add(lan);
    lans.push({ x, y, z, root: lan });
  }
  g.userData = { cfg: c, heightAt: (x, z) => heightAt(c, x, z), lanterns: lans, kerbTop: (z) => kerbTop(c, z) };
  return g;
}

// ───────────────────────────────── 4. stone lantern ─────────────────────────────────
// Kasuga-style tōrō, 1.6 m: hexagonal footing, post with a knuckle band, flared platform, a hexagonal
// light box (square windows ±X, round sun-holes on the diagonals) glowing warm inside, a broad hex roof
// with curled-up corners and a moss cap, lotus seat and jewel finial. Origin: ground, centre of base.
// opts: seed, glow (glow-card strength, default 0.35), lit (default true). userData.setGlow(k)
export function stoneLantern(o = {}) {
  const m = archMats();
  const g = new THREE.Group(); g.name = 'stoneLantern';
  const sd = o.seed ?? 1, S = o.base ?? 0x8f8b72;
  const P = (geo, line, pos = [0, 0, 0], extra = {}) => M(paintStone(geo, { base: S, seed: sd, y0: 0, y1: 1.6, moss: 0.9, drips: 0.6, ...extra }), m.stone, g, line, pos);
  const rot = 0; // hex faces at 0°, 60°, …
  P(polyLathe(6, prismProf(0.29, 0.16, 0.03, { top: 0.27 }), { rc: 0.05, rot, lump: 0.01, chips: 5, chipPick: rimPick, seed: sd }), 0.035);
  P(polyLathe(6, [[0, 0.15], [0.2, 0.15], [0.215, 0.165], [0.2, 0.2], [0.16, 0.225], [0.13, 0.235], [0, 0.235]], { rc: 0.04, rot, lump: 0.006, seed: sd + 1 }), 0.03);
  // post: round, with a knuckle band
  P(polyLathe(36, [[0, 0.22], [0.088, 0.22], [0.086, 0.46], [0.09, 0.468], [0.102, 0.475], [0.104, 0.49], [0.102, 0.505], [0.09, 0.512], [0.084, 0.52], [0.078, 0.75], [0, 0.75]], { lump: 0.006, lumpF: 4, chips: 3, seed: sd + 2 }), 0.03);
  // platform (chūdai), flaring out to carry the light box
  P(polyLathe(6, [[0, 0.73], [0.14, 0.73], [0.155, 0.745], [0.2, 0.8], [0.235, 0.835], [0.248, 0.85], [0.25, 0.87], [0.24, 0.885], [0, 0.885]], { rc: 0.035, rot, lump: 0.006, chips: 4, seed: sd + 3 }), 0.03);
  // light box: corner posts + panels with openings
  const ap = 0.15, cr = ap / Math.cos(Math.PI / 6), hb = 0.3, yb = 0.885;
  for (let c = 0; c < 6; c++) {
    const a = ((c + 0.5) * TAU) / 6;
    P(blockGeo(0.05, hb, 0.05, { r: 0.012, step: 0.04, lump: 0.004, seed: sd + 10 + c }), 0.02, [Math.cos(a) * (cr - 0.012), yb + hb / 2, Math.sin(a) * (cr - 0.012)]);
  }
  const pw = 2 * ap * Math.tan(Math.PI / 6) - 0.035;
  for (let c = 0; c < 6; c++) {
    const a = (c * TAU) / 6;
    const sh = new THREE.Shape();
    sh.moveTo(-pw / 2, -hb / 2 + 0.005); sh.lineTo(pw / 2, -hb / 2 + 0.005); sh.lineTo(pw / 2, hb / 2 - 0.005); sh.lineTo(-pw / 2, hb / 2 - 0.005); sh.closePath();
    const hole = new THREE.Path();
    if (c % 3 === 0) { const hw = pw * 0.36, hh = hb * 0.3; hole.moveTo(-hw, -hh); hole.lineTo(hw, -hh); hole.lineTo(hw, hh); hole.lineTo(-hw, hh); hole.closePath(); }
    else if (c % 3 === 1) hole.absarc(0, 0.01, pw * 0.27, 0, TAU, true);
    else { hole.absarc(0, 0.01, pw * 0.27, Math.PI * 0.35, Math.PI * 1.65, false); hole.absarc(pw * 0.12, 0.01, pw * 0.2, Math.PI * 1.45, Math.PI * 0.55, true); hole.closePath(); }
    sh.holes.push(hole);
    let geo = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2, curveSegments: 28 });
    geo.translate(0, 0, -0.013);
    geo.deleteAttribute('uv');
    geo = mergeVertices(geo, 1e-5);
    geo.computeVertexNormals();
    bake(geo, [Math.cos(a) * (ap - 0.006), yb + hb / 2, Math.sin(a) * (ap - 0.006)], [0, Math.PI / 2 - a, 0]);
    P(geo, 0.018, [0, 0, 0], { moss: 0.3 });
  }
  // the glow inside: a warm paper lining and a hot core (no ink), a soft glow card
  M(new THREE.CylinderGeometry(0.118, 0.118, hb - 0.02, 24, 1, true), m.lining, g, 0, [0, yb + hb / 2, 0]);
  const core = M(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 16), m.glowCore, g, 0, [0, yb + 0.1, 0], null, { cast: false });
  const glowM = glowCard(radialTex(), new THREE.Color(1.0, 0.62, 0.25).multiplyScalar(o.glow ?? 0.35));
  const glow = M(new THREE.PlaneGeometry(1, 1), glowM, g, 0, [0, yb + hb / 2, 0], null, { cast: false, recv: false, layer: 1, s: 0.75 });
  glow.frustumCulled = false;
  core.visible = glow.visible = o.lit ?? true;
  // roof: broad hexagon, concave slope, corners curling up
  const RA = 0.43, H = 0.2, te = 0.065, ye = yb + hb + 0.035, U = 0.07;
  const NT = 6 * 18;
  const hexR = (th) => { const d = th - Math.round(th / (TAU / 6)) * (TAU / 6); return { k: 1 / Math.cos(d), cn: smooth(0.5, 1, Math.abs(d) / (Math.PI / 6)) }; };
  const rp = [];
  // underside centre → eave → rim → top → apex
  const und = [0, 0.3, 0.5, 0.65, 0.78, 0.88, 0.95, 0.99];
  for (const s of und) rp.push({ s, y: (s) => ye - te + 0.035 * (1 - s), out: 0 });
  rp.push({ s: 1.0, y: () => ye - te * 0.72, out: 0.008 }, { s: 1.0, y: () => ye - te * 0.36, out: 0.012 }, { s: 1.0, y: () => ye - te * 0.05, out: 0.006 });
  for (const s of [0.985, 0.95, 0.9, 0.82, 0.72, 0.6, 0.48, 0.36, 0.25, 0.15, 0.07, 0.02, 0]) rp.push({ s, y: (s) => ye + H * Math.pow(1 - s, 1.7), out: 0 });
  const rings = rp.map(({ s, y, out }) => {
    const ring = [];
    for (let i = 0; i < NT; i++) {
      const th = (i / NT) * TAU, { k, cn } = hexR(th);
      const lift = U * Math.pow(s, 6) * cn;
      const r = (s * RA * k + out) * (1 + 0.07 * Math.pow(s, 6) * cn);
      ring.push([Math.cos(th) * r, y(s) + lift, Math.sin(th) * r]);
    }
    return ring;
  });
  const roof = weather(gridGeo(rings, true), { lump: 0.008, lumpF: 5, seed: sd + 20 });
  P(roof, 0.045, [0, 0, 0], { moss: 1.5, mossLo: 0.3, mossF: 3.2 });
  // warabide curls at the corners
  for (let c = 0; c < 6; c++) {
    const th = ((c + 0.5) * TAU) / 6, k = 1 / Math.cos(Math.PI / 6), r0 = RA * k * 1.07;
    const dir = V(Math.cos(th), 0, Math.sin(th));
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const f = (i / 14) * Math.PI * 1.55, rr = 0.032 * (1 - (0.5 * i) / 14);
      pts.push(dir.clone().multiplyScalar(r0 - 0.02 + Math.sin(f) * rr).add(V(0, ye + U - te * 0.4 + (1 - Math.cos(f)) * rr, 0)));
    }
    P(ropeGeo(pts, { r: 0.016, rf: (u) => 1 - 0.45 * u, strands: 0, rs: 12 }), 0.012, [0, 0, 0], { moss: 0.2 });
  }
  // lotus seat + jewel finial
  const yt = ye + H;
  P(polyLathe(32, [[0, yt - 0.01], [0.07, yt - 0.01], [0.085, yt + 0.01], [0.09, yt + 0.03], [0.075, yt + 0.045], [0, yt + 0.045]], { lump: 0.004, seed: sd + 30 }), 0.02);
  P(polyLathe(32, [[0, yt + 0.04], [0.045, yt + 0.045], [0.07, yt + 0.075], [0.075, yt + 0.1], [0.065, yt + 0.13], [0.04, yt + 0.16], [0.018, yt + 0.185], [0.006, yt + 0.2], [0, yt + 0.205]], { lump: 0.004, seed: sd + 31 }), 0.022, [0, 0, 0], { moss: 0.5 });
  // moss cushions on the roof
  const R = rng(sd * 19 + 3), mosses = [];
  for (let i = 0; i < 5; i++) {
    const th = R() * TAU, s = 0.35 + R() * 0.45;
    mosses.push(bake(blobGeo(0.07 + R() * 0.05, 0.022, 0.06 + R() * 0.04, { seed: sd * 3 + i, flat: 0.3 }), [Math.cos(th) * s * RA, ye + H * Math.pow(1 - s, 1.7) + 0.008, Math.sin(th) * s * RA], [-(Math.sin(th)) * 0.45 * (1 - s), th, Math.cos(th) * 0.45 * (1 - s)], [1, 1, 1], 'YXZ'));
  }
  M(mergeAll(mosses), m.moss, g, 0.008);
  g.userData.setGlow = (k) => { glowM.color.setRGB(1.0, 0.62, 0.25).multiplyScalar(k); core.visible = glow.visible = k > 0.001; };
  g.userData.lightY = yb + hb / 2;
  return g;
}

// ───────────────────────────────── 5. rope bridge ─────────────────────────────────
function bridgeCfg(o = {}) {
  const G = L.gorge;
  const c = { z0: o.z0 ?? G.z0, z1: o.z1 ?? G.z1, dy: o.deckY ?? G.deckY, W: o.width ?? G.width, bz: o.breakZ ?? G.breakZ };
  c.pz0 = c.z0 - 0.45; c.pz1 = c.z1 + 0.45;
  c.zm = (c.pz0 + c.pz1) / 2; c.half = (c.pz1 - c.pz0) / 2;
  c.footX = c.W / 2 - 0.12; c.handX = c.W / 2 - 0.02; c.postX = c.W / 2 + 0.1;
  c.footSag = o.footSag ?? 0.16; c.handSag = o.handSag ?? 0.36;
  c.rope = 0.032;
  const cat = (z, s) => s * (1 - ((z - c.zm) / c.half) ** 2);
  c.footY = (z) => c.dy - 0.06 - cat(z, c.footSag);
  c.handY = (z) => c.dy + 1.02 - cat(z, c.handSag);
  c.deck = (z) => c.footY(z) + c.rope + 0.045;
  return c;
}
// Plank-top height of the bridge at z (layout frame); null over the gap or off the bridge.
export function bridgeDeckY(z, o) {
  const c = bridgeCfg(o);
  if (z < c.z0 - 0.05 || z > c.z1 + 0.05) return null;
  if (c.bz && z > c.bz[0] - 0.05 && z < c.bz[1] + 0.05) return null;
  return c.deck(z);
}
// The OLD rope bridge over the gorge, snapped in the middle. Two pairs of log anchor posts (rope
// coils, lashed crossbar, back-stays to stakes), hand-ropes + foot-ropes on a catenary, tied planks
// (weathered, a few missing/cracked), V-netting. Over layout.gorge.breakZ the planks are gone and
// the ropes have snapped: their ends hang into the gorge with frayed tips and a few planks dangling.
// Origin: WORLD (layout.gorge; override with opts z0 z1 deckY width breakZ). Animated: update(t)
// sways the named pivots 'dangle_nFootL', 'dangle_nFootR', 'dangle_nHandL', 'dangle_nHandR',
// 'dangle_fFootL', … (n = near side z<break, f = far side), each pivot sits at its snap point.
// userData: deckY(z), cfg, dangles[]
export function ropeBridge(o = {}) {
  const m = archMats();
  const c = bridgeCfg(o);
  const g = new THREE.Group(); g.name = 'ropeBridge';
  const ropeCol = { col: 0x9b7f4e, col2: 0x7f6740, twist: 13 };
  const R = rng(4242);
  const ropes = [], planks = [], ties = [];
  // anchor posts
  for (const [pz, dir] of [[c.pz0, -1], [c.pz1, 1]]) {
    for (const s of [-1, 1]) {
      const seed = (dir > 0 ? 10 : 0) + (s > 0 ? 1 : 0);
      const prof = prismProf(0.135, 2.55, 0.05, { top: 0.12, step: 0.1, y0: -1.1 });
      prof.splice(-2, 2, [0.06, 1.45 + 0.02], [0, 1.45 + 0.03]);
      const geo = polyLathe(28, prof, { lump: 0.012, lumpF: 2.5, seed, chips: 3, chipPick: (p, n) => p.y > 1.2 && n.y > 0.3 });
      tintGeo(geo, 0x7a5a32, { axis: 'y', endK: 0.55, seed, vary: 0.14 });
      M(geo, m.woodY, g, 0.045, [s * c.postX, c.dy, pz], [(R() - 0.5) * 0.04, 0, s * 0.03 * dir]);
      // rope coils at the hand-rope and foot-rope heights
      for (const [yc, turns] of [[c.dy + 1.02, 4], [c.dy - 0.06, 3]]) {
        const pts = [];
        const n = turns * 16;
        for (let i = 0; i <= n; i++) { const a = (i / 16) * TAU; pts.push(V(s * c.postX + Math.cos(a) * 0.162, yc - turns * 0.024 + i * 0.048 / 16 * 1.0, pz + Math.sin(a) * 0.162)); }
        ropes.push(ropeGeo(pts, { r: 0.024, strands: 3, ...ropeCol, rs: 15, twist: 16 }));
      }
      // back-stay to a stake behind the post
      const sz = pz + dir * 1.7, sx = s * (c.postX + 0.4), sy = c.dy - 0.15;
      ropes.push(ropeGeo([[s * c.postX, c.dy + 1.3, pz + dir * 0.13], [lerp(s * c.postX, sx, 0.5), lerp(c.dy + 1.3, sy + 0.3, 0.5) - 0.06, lerp(pz, sz, 0.5)], [sx, sy + 0.32, sz - dir * 0.04]], { r: 0.02, strands: 3, ...ropeCol }));
      const stake = polyLathe(18, prismProf(0.055, 0.85, 0.02, { top: 0.045, y0: -0.45 }), { lump: 0.006, seed: seed + 40 });
      tintGeo(stake, 0x6f5330, { axis: 'y', endK: 0.5, seed });
      M(stake, m.woodY, g, 0.025, [sx, sy, sz], [-dir * 0.35, 0, 0]);
    }
    // lashed crossbar between the pair
    const bar = polyLathe(24, prismProf(0.075, c.postX * 2 + 0.5, 0.03, { top: 0.068, y0: -(c.postX + 0.25) }), { lump: 0.006, seed: 77 + dir });
    tintGeo(bar, 0x7a5a32, { axis: 'y', endK: 0.55, seed: 3 });
    M(bar, m.woodY, g, 0.035, [0, c.dy + 1.3, pz + dir * 0.13], [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) for (const a of [0.7, -0.7]) {
      const t = new THREE.TorusGeometry(0.115, 0.014, 8, 28);
      bake(t, [s * c.postX, c.dy + 1.3, pz + dir * 0.06], [0, Math.PI / 2, a]);
      ties.push(t);
    }
  }
  // rope runs (near side: anchor → break, far side: break → anchor); returns end point for the snap
  const run = (x, yf, zA, zB, xEnd, both = false) => {
    const pts = [];
    const n = Math.max(3, Math.ceil(Math.abs(zB - zA) / 0.45));
    for (let i = 0; i <= n; i++) { const z = lerp(zA, zB, i / n); pts.push(V(lerp(xEnd, x, Math.min(1, (i / n) * 6, both ? ((n - i) / n) * 6 : 1)), yf(z), z)); }
    return pts;
  };
  // v3: the bridge may be whole (breakZ null): one run anchor to anchor, no snapped ends
  const sides = c.bz ? [
    { key: 'n', zP: c.pz0, zB: c.bz[0], dir: 1 },
    { key: 'f', zP: c.pz1, zB: c.bz[1], dir: -1 },
  ] : [{ key: 'w', zP: c.pz0, zB: c.pz1, dir: 1, whole: true }];
  const dangles = [];
  for (const sd of sides) {
    for (const s of [-1, 1]) {
      const LR = s < 0 ? 'L' : 'R';
      // foot rope
      const fEnd = sd.whole ? sd.zB : sd.zB + sd.dir * 0.12;
      const fp = run(s * c.footX, c.footY, sd.zP, fEnd, s * c.postX, sd.whole);
      fp[0].y = c.dy - 0.06;
      if (sd.whole) fp[fp.length - 1].y = c.dy - 0.06;
      ropes.push(ropeGeo(fp, { r: c.rope, strands: 3, ...ropeCol, caps: false }));
      // hand rope (snaps a little further out over the gap)
      const hEnd = sd.whole ? sd.zB : sd.zB + sd.dir * (s < 0 ? 0.35 : 0.2);
      const hp = run(s * c.handX, c.handY, sd.zP, hEnd, s * c.postX, sd.whole);
      hp[0].y = c.dy + 1.02;
      if (sd.whole) hp[hp.length - 1].y = c.dy + 1.02;
      ropes.push(ropeGeo(hp, { r: 0.028, strands: 3, ...ropeCol, caps: false }));
      // V netting between hand and foot ropes
      for (let z = sd.zP + sd.dir * 0.5; sd.dir > 0 ? z < sd.zB - 0.3 : z > sd.zB + 0.3; z += sd.dir * 0.62) {
        const z2 = z + sd.dir * 0.31;
        ropes.push(ropeGeo([[s * c.handX, c.handY(z), z], [s * lerp(c.handX, c.footX, 0.5), lerp(c.handY(z), c.footY(z2), 0.5) - 0.02, lerp(z, z2, 0.5)], [s * c.footX, c.footY(z2) + 0.02, z2]], { r: 0.011, strands: 0, rs: 8, segLen: 0.04, ...ropeCol }));
        ropes.push(ropeGeo([[s * c.footX, c.footY(z2) + 0.02, z2], [s * c.handX, c.handY(z2 + sd.dir * 0.31), z2 + sd.dir * 0.31]], { r: 0.011, strands: 0, rs: 8, segLen: 0.04, ...ropeCol }));
      }
      // snapped ends: pivots at the snap points, hanging rope + frayed tip (+ maybe a plank)
      if (!sd.whole) for (const [kind, end, y0, len, plank] of [
        ['Foot', fEnd, c.footY(fEnd), s < 0 ? (sd.key === 'n' ? 3.1 : 2.4) : (sd.key === 'n' ? 1.7 : 3.0), (s < 0) === (sd.key === 'n')],
        ['Hand', hEnd, c.handY(hEnd), s < 0 ? (sd.key === 'n' ? 1.1 : 1.5) : (sd.key === 'n' ? 2.3 : 0.9), s > 0 && sd.key === 'n'],
      ]) {
        const piv = new THREE.Group();
        piv.name = `dangle_${sd.key}${kind}${LR}`;
        piv.position.set(s * (kind === 'Foot' ? c.footX : c.handX), y0, end);
        const d = sd.dir, rr = R();
        const hang = [[0, 0, 0], [0, -0.05, d * 0.1], [s * 0.01, -0.3, d * 0.2], [s * 0.03 * rr, -len * 0.55, d * 0.16], [s * 0.05 * rr, -len, d * 0.08]];
        const rg = ropeGeo(hang, { r: kind === 'Foot' ? c.rope : 0.028, strands: 3, ...ropeCol, rf: (u) => 1 - 0.25 * smooth(0.9, 1, u) });
        M(rg, m.rope, piv, 0.014);
        // frayed tip: a few strands splaying out
        const tip = V(s * 0.05 * rr, -len, d * 0.08), fr = [];
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + rr * 3, sp = 0.05 + 0.06 * h3(k, rr, 1);
          fr.push(ropeGeo([tip.toArray(), [tip.x + Math.cos(a) * sp * 0.4, tip.y - 0.05, tip.z + Math.sin(a) * sp * 0.4], [tip.x + Math.cos(a) * sp, tip.y - 0.1 - 0.05 * h3(k, 2, rr), tip.z + Math.sin(a) * sp]], { r: 0.008, rf: (u) => 1 - 0.7 * u, strands: 0, rs: 6, ...ropeCol }));
        }
        M(mergeAll(fr), m.rope, piv, 0.006);
        if (plank) {
          // a broken plank hanging off the rope by a loop, its own little pendulum
          const pp = new THREE.Group();
          pp.name = piv.name + '_plank';
          const yA = -len * (kind === 'Foot' ? 0.62 : 0.85);
          pp.position.set(s * 0.02, yA, d * 0.15);
          const pl = 0.75 + rr * 0.4;
          const pg = blockGeo(pl, 0.045, 0.23, { r: 0.012, step: 0.06, lump: 0.004, chips: 4, chipD: [0.01, 0.03], seed: 900 + dangles.length, deform: (v) => { if (v.x > pl / 2 - 0.12) v.x -= 0.1 * h3(Math.round(v.z * 40), 3, 1); } });
          tintGeo(pg, 0x7d6544, { axis: 'x', endK: 0.55, seed: 9, vary: 0.15 });
          M(pg, m.woodX, pp, 0.025, [0, -pl / 2 + 0.03, 0], [0, 0.3 * s, -Math.PI / 2 + 0.12 * s]);
          M(tintGeo(new THREE.TorusGeometry(0.05, 0.009, 8, 20), 0x9b7f4e, {}), m.rope, pp, 0.008, [0, 0, 0], [Math.PI / 2, 0, 0]);
          piv.add(pp);
          piv.userData.plank = pp;
        }
        piv.userData.phase = R() * TAU;
        piv.userData.amp = 0.05 + R() * 0.05;
        piv.userData.len = len;
        g.add(piv);
        dangles.push(piv);
      }
    }
    // planks on this side (one missing, one cracked, the last one near the break sagging off one rope)
    const z0 = sd.whole ? c.z0 + 0.15 : sd.dir > 0 ? c.z0 + 0.15 : c.bz[1] + 0.2, z1 = sd.whole ? c.z1 - 0.15 : sd.dir > 0 ? c.bz[0] - 0.2 : c.z1 - 0.15;
    const n = Math.floor((z1 - z0) / 0.29) + 1;
    const miss = 2 + Math.floor(R() * (n - 4));
    for (let i = 0; i < n; i++) {
      const z = z0 + i * 0.29;
      if (i === miss) continue;
      const nearBreak = sd.whole ? false : sd.dir > 0 ? i === n - 1 : i === 0;
      const seed = 500 + i + (sd.dir > 0 ? 0 : 50);
      const pl = nearBreak ? 1.3 : 2.12 + (R() - 0.5) * 0.08;
      const cracked = !nearBreak && R() < 0.12;
      const geo = blockGeo(pl, 0.045, 0.24 + (R() - 0.5) * 0.03, {
        r: 0.012, step: 0.07, lump: 0.004, lumpF: 6, chips: 3 + (seed % 3), chipD: [0.008, 0.025], chipR: [0.04, 0.1], seed,
        deform: (v) => { if (cracked && Math.abs(v.x - 0.3) < 0.05) v.y -= 0.004; if (nearBreak && v.x > pl / 2 - 0.15) v.x -= 0.12 * h3(Math.round(v.z * 45), 7, 1); },
      });
      const col = [0x846a45, 0x7a6141, 0x8d7450, 0x6e583a][Math.floor(R() * 4)];
      tintGeo(geo, col, { axis: 'x', endK: 0.55, seed, vary: 0.16 });
      const slope = (c.footY(z + 0.01) - c.footY(z - 0.01)) / 0.02;
      if (nearBreak) {
        // tied only on the −X rope; hangs down at the free end
        geo.translate(pl / 2 - 0.08, 0, 0);
        bake(geo, [-c.footX - 0.08, c.deck(z) - 0.0225, z], [-Math.atan(slope), 0.06, -0.42]);
      } else {
        bake(geo, [(R() - 0.5) * 0.06, c.deck(z) - 0.0225, z + (R() - 0.5) * 0.04], [-Math.atan(slope) + (R() - 0.5) * 0.05, (R() - 0.5) * 0.05, (R() - 0.5) * 0.02]);
      }
      planks.push(geo);
      // lashings at both rope crossings
      for (const s of nearBreak ? [-1] : [-1, 1]) for (const dz of [-0.075, 0.075]) {
        const t = new THREE.TorusGeometry(0.052, 0.0075, 8, 22);
        bake(t, [s * c.footX, c.footY(z) + 0.035, z + dz], [0, 0, 0], [0.62, 1, 1]);
        ties.push(t);
      }
    }
  }
  M(mergeAll(planks), m.woodX, g, 0.025);
  M(mergeAll(ropes), m.rope, g, 0.012);
  M(tintGeo(mergeAll(ties.map((t) => (t.deleteAttribute('uv'), t))), 0x8b7046, { vary: 0.1 }), m.rope, g, 0.008);
  const update = (t) => {
    for (const d of dangles) {
      const ph = d.userData.phase, a = d.userData.amp, w = 1.9 / Math.sqrt(Math.max(0.6, d.userData.len));
      d.rotation.x = a * Math.sin(t * w + ph);
      d.rotation.z = a * 0.6 * Math.sin(t * w * 0.83 + ph * 1.7);
      d.rotation.y = 0.08 * Math.sin(t * 0.5 + ph);
      const p = d.userData.plank;
      if (p) { p.rotation.x = -0.6 * a * Math.sin(t * w - 0.6 + ph); p.rotation.y = 0.15 * Math.sin(t * 0.7 + ph); }
    }
  };
  g.update = update;
  g.userData = { update, deckY: (z) => bridgeDeckY(z, o), cfg: c, dangles };
  update(0);
  return g;
}

// ───────────────────────────────── 6. shrine ─────────────────────────────────
// Small nagare-zukuri mountain shrine: raised floor on posts with footing stones, a front veranda
// and two 0.35 m wooden steps (1.6 m wide), vermilion pillars, plank walls, three bays of lit shoji
// across the front, a thick dotted thatch roof whose front slope sweeps out over the veranda, a
// ridge roll with rope bands, katsuogi logs and crossed chigi, bell + braided rope, offering box and
// two paper lanterns. Footprint ≈ 6.6 × 5.6 m (roof). Origin: ground, hall centre; the front faces
// local +Z (layout yaw −π/2 turns it to −X): the bottom step's tread is at local z 2.15→2.55, y 0.35.
export function shrine() {
  const m = archMats();
  const g = new THREE.Group(); g.name = 'shrine';
  const FY = 1.05, WT = 2.95, xs = [-2.4, -0.8, 0.8, 2.4], zF = 1.0, zB = -2.4;
  const wood = 0x8b6433, dark = 0x5f4325;
  const woods = { x: [], y: [], z: [] };
  const W = (axis, w, h, d, p, o = {}) => { const geo = wbox(w, h, d, { axis, col: o.col ?? wood, r: o.r ?? 0.02, seed: o.seed ?? 0, endK: 0.5 }).clone(); bake(geo, p, o.rot ?? [0, 0, 0]); woods[axis].push(geo); };
  const stones = [];
  // footing stones + pillars
  const posts = [];
  for (const x of xs) for (const z of [zF, zB]) posts.push([x, z]);
  posts.push([-2.4, -0.7], [2.4, -0.7]);
  for (const [x, z] of posts) {
    const sd = Math.round(x * 10 + z * 3);
    stones.push(bake(stoneBlock(0.46, 0.28, 0.46, { seed: sd, chips: 4, paint: { seed: sd, moss: 1.0, damp: 0.4 } }), [x, 0.1, z]));
    M(wbox(0.22, WT - 0.2, 0.22, { axis: 'y', r: 0.025 }), m.redShrine, g, 0.04, [x, 0.24 + (WT - 0.2) / 2, z]);
  }
  // veranda posts (short) + footings
  for (const x of xs) {
    stones.push(bake(stoneBlock(0.36, 0.24, 0.36, { seed: x * 7 + 50, chips: 3, paint: { seed: x, moss: 1.0 } }), [x, 0.08, 1.72]));
    W('y', 0.16, FY - 0.25, 0.16, [x, 0.2 + (FY - 0.25) / 2, 1.72], { col: dark });
  }
  // sills and under-floor ties
  W('x', 5.1, 0.18, 0.2, [0, FY - 0.14, zF]); W('x', 5.1, 0.18, 0.2, [0, FY - 0.14, zB]);
  W('z', 0.2, 0.18, 3.6, [-2.4, FY - 0.14, -0.7]); W('z', 0.2, 0.18, 3.6, [2.4, FY - 0.14, -0.7]);
  W('x', 5.3, 0.14, 0.16, [0, FY - 0.12, 1.75], { col: dark });
  for (const z of [zF, zB]) W('x', 4.9, 0.12, 0.08, [0, 0.5, z], { col: dark });
  for (const x of [-2.4, 2.4]) W('z', 0.08, 0.12, 3.4, [x, 0.5, -0.7], { col: dark });
  // veranda boards + inner floor
  for (let k = 0; k < 5; k++) W('x', 5.5, 0.05, 0.145, [0, FY - 0.025, 1.08 + k * 0.15], { col: [0x8b6433, 0x80592d, 0x936c3a][k % 3], seed: k });
  // walls: vertical planks on the sides and back
  for (const x of [-2.4, 2.4]) for (let z = zB + 0.2; z < zF - 0.1; z += 0.2) W('y', 0.04, WT - FY - 0.2, 0.19, [x, FY + (WT - FY - 0.2) / 2, z], { col: [0x7d5a30, 0x86622f, 0x74532c][Math.round(z * 5) % 3 | 0], seed: z });
  for (let x = -2.2; x < 2.3; x += 0.2) W('y', 0.19, WT - FY - 0.2, 0.04, [x, FY + (WT - FY - 0.2) / 2, zB], { col: [0x7d5a30, 0x86622f, 0x74532c][Math.abs(Math.round(x * 5)) % 3], seed: x });
  // head beams + nageshi
  W('x', 5.3, 0.2, 0.24, [0, WT - 0.1, zF]); W('x', 5.3, 0.2, 0.24, [0, WT - 0.1, zB]);
  W('z', 0.24, 0.2, 3.7, [-2.4, WT - 0.1, -0.7]); W('z', 0.24, 0.2, 3.7, [2.4, WT - 0.1, -0.7]);
  M(wbox(5.1, 0.12, 0.1, { axis: 'x', r: 0.02 }), m.redShrine, g, 0.03, [0, 2.62, zF + 0.13]);
  // brackets on the front pillars + eave purlin carried on them
  for (const x of xs) W('x', 0.34, 0.12, 0.34, [x, WT + 0.06, zF], { col: dark });
  // front: three bays of lit shoji (2 panels each) with kumiko lattice and a kick panel
  const pw = 0.76, ph = WT - 0.2 - FY - 0.05;
  for (const bx of [-1.6, 0, 1.6]) for (const s of [-1, 1]) {
    const x = bx + s * 0.39, z = zF + 0.02, y0 = FY;
    M(new THREE.PlaneGeometry(pw - 0.06, ph - 0.36), m.shoji, g, 0.0, [x, y0 + 0.33 + (ph - 0.36) / 2, z]);
    W('y', 0.045, ph, 0.05, [x - pw / 2 + 0.022, y0 + ph / 2, z + 0.02]); W('y', 0.045, ph, 0.05, [x + pw / 2 - 0.022, y0 + ph / 2, z + 0.02]);
    W('x', pw, 0.05, 0.05, [x, y0 + ph - 0.025, z + 0.02]); W('x', pw, 0.05, 0.05, [x, y0 + 0.3, z + 0.02]);
    W('x', pw - 0.06, 0.28, 0.025, [x, y0 + 0.15, z + 0.01], { col: 0x7a552c });
    for (let k = 1; k < 4; k++) W('y', 0.018, ph - 0.36, 0.022, [x - pw / 2 + (k * pw) / 4, y0 + 0.33 + (ph - 0.36) / 2, z + 0.02]);
    for (let k = 1; k < 6; k++) W('x', pw - 0.06, 0.018, 0.022, [x, y0 + 0.33 + (k * (ph - 0.36)) / 6, z + 0.02]);
  }
  // steps: two 0.35 m blocks with tread planks, side stringers, a stone footing slab
  stones.push(bake(stoneBlock(1.9, 0.14, 0.6, { seed: 91, chips: 4, paint: { seed: 91, moss: 1.1, damp: 0.5 } }), [0, 0.03, 2.38]));
  for (const [zc, ht] of [[2.35, 0.35], [1.95, 0.7]]) {
    W('x', 1.56, ht - 0.05, 0.38, [0, (ht - 0.05) / 2, zc], { col: 0x6e4f2b });
    W('x', 1.62, 0.055, 0.44, [0, ht - 0.0275, zc + 0.02], { col: 0x8f6a3a, seed: ht * 10 });
  }
  for (const s of [-1, 1]) {
    const geo = wbox(0.07, 0.24, 1.15, { axis: 'z', col: dark, r: 0.02 }).clone();
    bake(geo, [s * 0.83, 0.62, 2.17], [0.72, 0, 0]);
    woods.z.push(geo);
  }
  M(mergeAll(stones), m.stone, g, 0.035);
  for (const ax of ['x', 'y', 'z']) if (woods[ax].length) M(mergeAll(woods[ax]), woodMatFor(ax), g, 0.03);
  // ── thatch roof (nagare): back slope + long front slope with a gentle sag and flick
  const yr = 4.75, zr = -0.7, TH = 0.36;
  const EB = [-3.15, 2.82], EF = [2.5, 2.6], sagB = 0.04, sagF = 0.08;
  // underside height of the thatch at z (for rafters / gable boards)
  const under = (z) => {
    const E = z >= zr ? EF : EB, sg = z >= zr ? sagF : sagB;
    const dz = E[0] - zr, dy = E[1] - yr, len = Math.hypot(dz, dy) + 0.3, ny = Math.abs(dz) / Math.hypot(dz, dy);
    const u = clamp(((z - zr) / dz) * (Math.hypot(dz, dy) / len) + 0.3 / len);
    return yr + (dy * (z - zr)) / dz - (sg * Math.sin(Math.PI * u)) / ny - TH / ny;
  };
  const slab = (E, sag, len0, seed) => {
    const R0 = V(0, yr, zr), Ev = V(0, E[1], E[0]);
    const d = Ev.clone().sub(R0); const Sl = d.length() + 0.3; d.normalize();
    let n = V(0, d.z, -d.y); if (n.y < 0) n.negate();
    const st = R0.clone().addScaledVector(d, -0.3);
    const geo = blockGeo(6.7, TH, Sl, { r: 0.13, step: 0.14, k: 3, lump: 0.03, lumpF: 1.6, seed });
    // colour before bending: cut eave face darker, a dark band near the eave, underside dark
    const pos = geo.attributes.position, nrm = geo.attributes.normal, col = new Float32Array(pos.count * 3);
    const base = new THREE.Color(0x987d3a), cut = new THREE.Color(0x6a5426), under = new THREE.Color(0x4d3b1c), c2 = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = nrm.getY(i), nz = nrm.getZ(i);
      c2.copy(base).multiplyScalar(0.85 + 0.3 * fbm3(x * 0.8, y, z * 0.8 + seed));
      c2.lerp(cut, smooth(0.4, 0.9, nz) * 0.8 + smooth(0.4, 0.9, Math.abs(nrm.getX(i))) * 0.5);
      c2.lerp(under, smooth(0.2, -0.6, ny));
      col.set([c2.r, c2.g, c2.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const v = V();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const s = v.z + Sl / 2, u = s / Sl;
      const sg = sag * Math.sin(Math.PI * clamp(u)) - (len0 ? 0.08 * Math.pow(clamp(u), 6) : 0);
      const p = st.clone().addScaledVector(d, s).addScaledVector(n, v.y - TH / 2 - sg);
      pos.setXYZ(i, v.x, p.y, p.z);
    }
    geo.computeVertexNormals();
    return geo;
  };
  M(slab(EB, sagB, 0, 1), m.thatch, g, 0.09);
  M(slab(EF, sagF, 1, 2), m.thatch, g, 0.09);
  // rafters under the front eave
  const rafters = [];
  const ra = 0.85, rb = 2.4, ya = under(ra) - 0.05, yb = under(rb) - 0.05, rl = Math.hypot(rb - ra, yb - ya);
  for (let x = -2.7; x <= 2.71; x += 0.36) {
    const geo = wbox(0.07, 0.09, rl, { axis: 'z', col: dark, r: 0.012 }).clone();
    bake(geo, [x, (ya + yb) / 2, (ra + rb) / 2], [Math.atan2(ya - yb, rb - ra), 0, 0]);
    rafters.push(geo);
  }
  const purl = wbox(5.6, 0.12, 0.12, { axis: 'x', col: dark, r: 0.02 }).clone();
  bake(purl, [0, under(2.3) - 0.16, 2.3]);
  rafters.push(purl);
  M(mergeAll(rafters), m.woodZ, g, 0.02);
  // gable infill boards under the roof at both ends
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape();
    sh.moveTo(zB, WT); sh.lineTo(zF, WT); sh.lineTo(zF, under(zF) - 0.02); sh.lineTo(zr, under(zr + 0.01) - 0.02); sh.lineTo(zB, under(zB) - 0.02); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
    geo.deleteAttribute('uv');
    bake(geo, [s * 2.42 - 0.03, 0, 0], [0, -Math.PI / 2, 0]);
    tintGeo(geo, 0x7a5a32, { vary: 0.12 });
    M(geo, m.woodY, g, 0.03);
  }
  // ridge roll with rope bands, katsuogi, chigi
  const ridge = polyLathe(32, prismProf(0.24, 6.3, 0.08, { y0: -3.15, step: 0.2 }), { lump: 0.015, seed: 7 });
  M(paintRope(ridge, 0x8a6f33, 0x6f5a2a, 4), m.thatch, g, 0.07, [0, yr + 0.08, zr], [0, 0, Math.PI / 2]);
  for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) {
    const ring = [];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; ring.push(V(x, yr + 0.08 + Math.cos(a) * 0.255, zr + Math.sin(a) * 0.255)); }
    M(ropeGeo(new THREE.CatmullRomCurve3(ring, true), { r: 0.026, closed: true, strands: 3, col: 0x4a3b22, col2: 0x5c4a2b }), m.rope, g, 0.012);
  }
  for (const x of [-2.0, -1.0, 0, 1.0, 2.0]) {
    const geo = polyLathe(24, [[0, -0.42], [0.05, -0.42], [0.075, -0.38], [0.08, -0.3], [0.08, 0.3], [0.075, 0.38], [0.05, 0.42], [0, 0.42]], { lump: 0.004, seed: x * 3 });
    tintGeo(geo, 0x6e4f2b, { axis: 'y', endK: 0.4 });
    M(geo, m.woodY, g, 0.03, [x, yr + 0.38, zr], [Math.PI / 2, 0, 0]);
    M(polyLathe(24, [[0.081, -0.36], [0.086, -0.355], [0.086, -0.33], [0.081, -0.325]]), m.gold, g, 0.01, [x, yr + 0.38, zr], [Math.PI / 2, 0, 0]);
    M(polyLathe(24, [[0.081, 0.325], [0.086, 0.33], [0.086, 0.355], [0.081, 0.36]]), m.gold, g, 0.01, [x, yr + 0.38, zr], [Math.PI / 2, 0, 0]);
  }
  for (const s of [-1, 1]) for (const a of [-0.72, 0.72]) {
    const geo = wbox(0.05, 1.5, 0.14, { axis: 'y', col: 0x6e4f2b, r: 0.015 }).clone();
    bake(geo, [0, 0.38, 0], [a, 0, 0]);
    const mm = M(geo, m.woodY, g, 0.03, [s * 3.2, yr + 0.1, zr]);
    mm.position.z += Math.sin(a) * 0.0;
  }
  // bell + braided red/white rope, offering box, paper lanterns, shimenawa over the door
  const bellG = new THREE.Group(); bellG.name = 'bellRope'; bellG.position.set(0, 2.88, 1.45); g.add(bellG);
  M(ropeGeo([[0, 0.12, 0], [0, 0.0, 0]], { r: 0.012, strands: 0, rs: 8, col: 0x3a3632 }), m.rope, bellG, 0.008);
  M(polyLathe(40, [[0, -0.21], [0.05, -0.205], [0.1, -0.175], [0.125, -0.13], [0.13, -0.09], [0.12, -0.045], [0.09, -0.015], [0.04, 0.0], [0, 0.0]]), m.gold, bellG, 0.02);
  M(new THREE.TorusGeometry(0.122, 0.009, 8, 40), m.iron, bellG, 0.006, [0, -0.15, 0], [Math.PI / 2, 0, 0]);
  const bell = ropeGeo([[0, -0.2, 0], [0.005, -0.7, 0.005], [-0.005, -1.2, 0], [0, -1.45, 0.01]], { r: 0.032, strands: 3, groove: 0.3, colFn: (u, si, c) => c.set(si === 0 ? 0xc43a2a : si === 1 ? 0xf0ebe0 : 0x6a3a7a) });
  M(bell, m.rope, bellG, 0.012);
  M(paintRope(polyLathe(24, [[0, -1.75], [0.05, -1.75], [0.055, -1.6], [0.045, -1.5], [0.03, -1.45], [0, -1.45]], { lump: 0.006, lumpF: 25 }), 0xc43a2a, 0x9c2a20), m.rope, bellG, 0.01);
  // offering box
  const ob = new THREE.Group(); ob.position.set(0, FY, 1.38); g.add(ob);
  M(wbox(0.92, 0.42, 0.48, { axis: 'x', col: 0x7a552c, r: 0.02 }), m.woodX, ob, 0.025, [0, 0.25, 0]);
  for (let k = 0; k < 6; k++) M(wbox(0.86, 0.05, 0.05, { axis: 'x', col: 0x8f6a3a, r: 0.012 }), m.woodX, ob, 0.012, [0, 0.47, -0.19 + k * 0.076], [Math.PI / 4, 0, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(new THREE.BoxGeometry(0.06, 0.43, 0.06), m.iron, ob, 0.01, [sx * 0.445, 0.25, sz * 0.225]);
  const obTex = canvasT(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(245,238,220,0.95)'; c.font = `600 84px ${KFONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('奉納', w / 2, h / 2 + 4); });
  M(new THREE.PlaneGeometry(0.5, 0.25), Ink(0x7a552c, { face: obTex, vertexColors: false, texAmt: 0.06 }), ob, 0, [0, 0.26, 0.241]);
  for (const s of [-1, 1]) {
    const lg = new THREE.Group(); lg.name = s < 0 ? 'lanternL' : 'lanternR'; lg.position.set(s * 1.55, under(1.85) - 0.05, 1.85); g.add(lg);
    M(ropeGeo([[0, 0.06, 0], [0, -0.02, 0]], { r: 0.008, strands: 0, rs: 8, col: 0x2a2622 }), m.rope, lg, 0.005);
    lg.add(chochin());
  }
  g.add(shimenawa([-0.8, 2.72, zF + 0.2], [0.8, 2.72, zF + 0.2], { sag: 0.16, r: 0.05, shide: 4, fusa: 0, seed: 9 }));
  const update = (t) => {
    bellG.rotation.z = 0.025 * Math.sin(t * 1.3);
    bellG.rotation.x = 0.02 * Math.sin(t * 0.9 + 1);
    g.children.filter((o) => o.name.startsWith('lantern')).forEach((o, i) => { o.rotation.z = 0.03 * Math.sin(t * 1.1 + i * 2); o.rotation.x = 0.02 * Math.sin(t * 0.8 + i); });
  };
  g.update = update; g.userData.update = update;
  g.userData.seat = [[-0.4, 0.35, 2.4], [0.4, 0.35, 2.4]];
  return g;
}
// hanging paper lantern (chōchin): ribbed lit paper with 御神燈, black caps; origin at its hook
function chochin() {
  const m = archMats();
  const g = new THREE.Group();
  const tex = canvasT(512, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(190,40,30,0.9)'; c.fillRect(0, 0, w, 22); c.fillRect(0, h - 22, w, 22);
    drawColumn(c, '御神燈', w / 2, 62, 62, 'rgba(15,10,8,0.92)', 1.05);
  });
  const pts = [];
  const H = 0.46, Rm = 0.17;
  for (let i = 0; i <= 40; i++) {
    const v = i / 40;
    const r = Rm * Math.pow(Math.sin(Math.PI * (0.1 + 0.8 * v)), 0.7) * (1 + 0.012 * Math.cos(v * 42 * Math.PI));
    pts.push(new THREE.Vector2(r, -H + v * H));
  }
  const geo = new THREE.LatheGeometry(pts, 48, -Math.PI, TAU);
  M(geo, Ink(0xf6ead0, { face: tex, vertexColors: false, selfLit: 0.95, shadeAmt: 0.3, texAmt: 0.04, side: THREE.DoubleSide }), g, 0.012, [0, -0.08, 0]);
  M(polyLathe(32, prismProf(0.092, 0.05, 0.01)), m.black, g, 0.012, [0, -0.08 - 0.03, 0]);
  M(polyLathe(32, prismProf(0.092, 0.05, 0.01)), m.black, g, 0.012, [0, -0.08 - H - 0.02, 0]);
  M(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 8), m.iron, g, 0.004, [0, -0.04, 0]);
  const gl = M(new THREE.PlaneGeometry(1, 1), glowCard(radialTex(), new THREE.Color(1.0, 0.7, 0.35).multiplyScalar(0.3)), g, 0, [0, -0.08 - H / 2, 0], null, { cast: false, recv: false, layer: 1, s: 0.9 });
  gl.frustumCulled = false;
  return g;
}

// ───────────────────────────────── 7. altar + Spark ─────────────────────────────────
// Stone altar at the cliff edge: a low (~0.75 m) pedestal: chipped plinth, octagonal tier, octagonal
// shaft wrapped in a small shimenawa with shide, flared cap and a carved stone lotus (two petal rings).
// Origin: ground centre. userData.sparkY = 0.95 (the Spark's rest height above the origin, layout).
export function altar() {
  const m = archMats();
  const g = new THREE.Group(); g.name = 'altar';
  const S = 0x938e74;
  const P = (geo, line, pos = [0, 0, 0], extra = {}, rot) => M(paintStone(geo, { base: S, y0: 0, y1: 0.8, moss: 0.8, drips: 0.55, ...extra }), m.stone, g, line, pos, rot);
  P(blockGeo(0.98, 0.22, 0.98, { r: 0.05, lump: 0.016, chips: 8, chipD: [0.015, 0.045], seed: 1 }), 0.045, [0, 0.07, 0], { moss: 1.3, mossLo: 0.35, seed: 1 });
  P(polyLathe(8, prismProf(0.35, 0.11, 0.03, { y0: 0.17 }), { rc: 0.04, rot: Math.PI / 8, lump: 0.008, chips: 5, seed: 2 }), 0.035, [0, 0, 0], { seed: 2 });
  P(polyLathe(8, prismProf(0.225, 0.27, 0.025, { top: 0.21, step: 0.05, y0: 0.27 }), { rc: 0.03, rot: Math.PI / 8, lump: 0.006, chips: 4, seed: 3 }), 0.035, [0, 0, 0], { seed: 3, moss: 0.5 });
  P(polyLathe(8, [[0, 0.53], [0.2, 0.53], [0.22, 0.54], [0.28, 0.585], [0.31, 0.61], [0.322, 0.625], [0.322, 0.642], [0.306, 0.652], [0, 0.652]], { rc: 0.035, rot: Math.PI / 8, lump: 0.006, chips: 5, seed: 4 }), 0.035, [0, 0, 0], { seed: 4, moss: 1.1, mossLo: 0.3 });
  // lotus: dish + two petal rings (paler carved stone)
  const LS = 0x9f9a80;
  P(polyLathe(48, [[0, 0.645], [0.19, 0.645], [0.225, 0.66], [0.24, 0.683], [0.23, 0.708], [0.19, 0.72], [0, 0.72]], { lump: 0.004, seed: 5 }), 0.025, [0, 0, 0], { base: LS, moss: 0.4 });
  const petal = (len, wid, th, seed) => {
    let geo = new THREE.SphereGeometry(1, 24, 16);
    geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
    geo = mergeVertices(geo, 1e-6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const v = (y + 1) / 2;                            // 0 base → 1 tip
      const taper = Math.pow(Math.sin(Math.PI * Math.min(1, 0.15 + v * 0.95)), 0.6) * (1 - 0.55 * Math.pow(v, 3));
      x *= (wid / 2) * taper; z *= th / 2; y = v * len;
      z += -0.35 * th * ((x / (wid / 2)) ** 2) + 0.07 * len * Math.pow(v, 2.5);   // cupped, tip flicking out
      p.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return weather(geo, { lump: 0.003, lumpF: 12, seed });
  };
  const pets = [];
  for (const [n, len, wid, th, r0, tilt, y, off] of [[10, 0.135, 0.1, 0.034, 0.16, 1.0, 0.665, 0], [8, 0.115, 0.085, 0.03, 0.095, 0.5, 0.69, 0.5]]) {
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * TAU;
      const geo = petal(len, wid, th, i + n);
      bake(geo, [0, 0, 0], [tilt, 0, 0]);
      bake(geo, [Math.sin(a) * r0, y, Math.cos(a) * r0], [0, a, 0]);
      pets.push(geo);
    }
  }
  const pg = mergeAll(pets);
  paintStone(pg, { base: LS, y0: 0.62, y1: 0.8, moss: 0.35, mossLo: 0.6, drips: 0.2, damp: 0 });
  M(pg, m.stone, g, 0.018);
  // shimenawa ring round the shaft with shide, a knot at the front (−Z faces the approach)
  const ring = [];
  for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; ring.push(V(Math.cos(a) * 0.255, 0.43 + 0.008 * Math.sin(a * 3), Math.sin(a) * 0.255)); }
  M(ropeGeo(new THREE.CatmullRomCurve3(ring, true), { r: 0.028, closed: true, strands: 3, groove: 0.26, col: 0xd2b56c, col2: 0xb89a52 }), m.rope, g, 0.012);
  M(paintRope(blobGeo(0.055, 0.045, 0.04, { seed: 4 }), 0xd2b56c, 0xb89a52), m.rope, g, 0.01, [0, 0.43, -0.275]);
  for (const a of [-0.6, 0.6, Math.PI - 0.6, Math.PI + 0.6]) {
    const s = M(shideGeo(), m.paper, g, 0.01, [Math.sin(a) * 0.285, 0.405, -Math.cos(a) * 0.285], [0, -a, 0]);
    s.scale.setScalar(0.75);
  }
  for (const sx of [-1, 1]) M(fusaGeo(0.13, 0.026, sx + 5), m.rope, g, 0.008, [sx * 0.055, 0.4, -0.285]);
  // moss on the plinth corners
  const R = rng(9), mos = [];
  for (let i = 0; i < 5; i++) {
    const a = R() * TAU, r = 0.37 + R() * 0.08;
    mos.push(bake(blobGeo(0.09 + R() * 0.06, 0.035, 0.07, { seed: i * 2.7, flat: 0.25 }), [Math.cos(a) * r, 0.18, Math.sin(a) * r], [0, a, 0]));
  }
  M(mergeAll(mos), m.moss, g, 0.01);
  g.userData.sparkY = 0.95;
  return g;
}

// trace pattern for the chip (shared by the gold face map and the additive glow)
function chipTraces(c, w, h, glow) {
  c.clearRect(0, 0, w, h);
  if (glow) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); }
  const ink = glow ? 'rgba(255,255,255,1)' : 'rgba(255,236,170,0.95)';
  const dark = glow ? 'rgba(255,255,255,0.0)' : 'rgba(110,62,10,0.85)';
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (!glow) { c.strokeStyle = dark; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20); }
  c.strokeStyle = ink; c.fillStyle = ink;
  const S = w / 0.2, die0 = w / 2 - 0.055 * S;
  const R = rng(17);
  if (glow) { c.shadowColor = 'white'; c.shadowBlur = 10; }
  for (let side = 0; side < 4; side++) {
    c.save();
    c.translate(w / 2, h / 2); c.rotate((side * Math.PI) / 2); c.translate(-w / 2, -h / 2);
    for (let k = 0; k < 7; k++) {
      const pin = w / 2 + (k - 3) * 0.025 * S, inner = w / 2 + (k - 3) * 0.013 * S;
      const yDie = die0 - 4, yPad = 22, yBend = yDie - Math.abs(pin - inner) - 10;
      c.lineWidth = glow ? 5 : 4.5;
      c.beginPath(); c.moveTo(inner, yDie); c.lineTo(inner, yBend); c.lineTo(pin, yBend - Math.abs(pin - inner)); c.lineTo(pin, yPad); c.stroke();
      c.beginPath(); c.arc(pin, yPad, glow ? 7 : 7.5, 0, TAU); c.fill();
      if (k % 2 === 0) { c.beginPath(); c.arc(inner, yBend, 4.5, 0, TAU); c.fill(); }
    }
    // finer side traces with vias
    c.lineWidth = glow ? 2.5 : 2.2;
    for (let k = 0; k < 6; k++) {
      const x = 40 + R() * (w - 80), y = 45 + R() * 30;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 50, y + 18 + R() * 20); c.stroke();
      c.beginPath(); c.arc(x, y, 3.5, 0, TAU); c.fill();
    }
    c.restore();
  }
}
// The Spark: a ~0.28 m golden chip (QFP: gold substrate, raised heat-spreader die with an engraved
// spark, 28 gull-wing pins, glowing circuit traces on both faces) floating upright inside a halo of
// rings, a soft core glow, slowly turning rays and orbiting motes (FX on layer 1).
// Returns { root, update(t, energy=1), chip } — root origin = chip centre (place it at altar + 0.95).
// energy: 0 dull … 1 alive … 2+ flare. opts.light: index (0/1) of the Ink point-glow slot to drive.
export function spark(o = {}) {
  const m = archMats();
  const root = new THREE.Group(); root.name = 'spark';
  const body = new THREE.Group(); body.name = 'sparkChip'; root.add(body);
  const faceTex = canvasT(512, 512, (c, w, h) => chipTraces(c, w, h, false));
  const glowTex = canvasT(512, 512, (c, w, h) => chipTraces(c, w, h, true));
  const goldFace = Ink(0xd49a32, { face: faceTex, vertexColors: false, hi: 0.4, texAmt: 0.04, selfLit: 0.25, key: 'sparkFace' });
  const goldDie = Ink(0xf0c45a, { hi: 0.5, texAmt: 0.03, selfLit: 0.3 });
  const goldPin = Ink(0xf2cd6a, { hi: 0.45, texAmt: 0.0, selfLit: 0.3 });
  const engr = Ink(0x9a6418, { texAmt: 0, selfLit: 0.1 });
  M(new RoundedBoxGeometry(0.2, 0.2, 0.024, 3, 0.007), goldFace, body, 0.008);
  for (const s of [-1, 1]) {
    M(new RoundedBoxGeometry(0.105, 0.105, 0.012, 3, 0.004), goldDie, body, 0.006, [0, 0, s * 0.015]);
    // engraved 8-ray spark on the die
    for (let k = 0; k < 4; k++) M(new RoundedBoxGeometry(0.068 - (k % 2) * 0.016, 0.0075, 0.003, 2, 0.0012), engr, body, 0.0, [0, 0, s * 0.0215], [0, 0, (k * Math.PI) / 4]);
    M(new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20), goldDie, body, 0.0, [0, 0, s * 0.0225], [Math.PI / 2, 0, 0]);
  }
  // 28 gull-wing pins
  const pins = [];
  for (let side = 0; side < 4; side++) for (let k = 0; k < 7; k++) {
    const t = (k - 3) * 0.025;
    const geo = ropeGeo([[0.098, 0, 0], [0.112, 0, 0], [0.122, 0, -0.008], [0.13, 0, -0.014], [0.14, 0, -0.015]], { r: 0.0032, strands: 0, rs: 8, col: 0xf2cd6a, segLen: 0.004 });
    geo.scale(1, 1.6, 1);
    bake(geo, [0, 0, 0], [0, 0, 0]);
    geo.translate(0, t, 0);
    geo.rotateZ((side * Math.PI) / 2);
    pins.push(geo);
  }
  M(mergeAll(pins), goldPin, body, 0.005);
  // glowing traces (additive, both faces)
  const traceM = Wash(new THREE.Color(1.6, 1.15, 0.4), { transparent: true, depthWrite: false, map: glowTex });
  traceM.blending = THREE.AdditiveBlending;
  for (const s of [-1, 1]) M(new THREE.PlaneGeometry(0.2, 0.2), traceM, body, 0, [0, 0, s * 0.0128], [0, s < 0 ? Math.PI : 0, 0], { layer: 1, cast: false, recv: false });
  // halo rings
  const ringM = Wash(new THREE.Color(1.5, 1.1, 0.45), { transparent: true, depthWrite: false }); ringM.blending = THREE.AdditiveBlending;
  const ringM2 = Wash(new THREE.Color(0.7, 0.5, 0.2), { transparent: true, depthWrite: false }); ringM2.blending = THREE.AdditiveBlending;
  const ring1 = M(new THREE.TorusGeometry(0.3, 0.0045, 8, 128), ringM, root, 0, null, null, { layer: 1, cast: false, recv: false });
  M(new THREE.TorusGeometry(0.3, 0.016, 8, 128), ringM2, ring1, 0, null, null, { layer: 1, cast: false, recv: false });   // soft halo round ring 1
  const ring2 = M(new THREE.TorusGeometry(0.37, 0.003, 8, 128), ringM, root, 0, null, null, { layer: 1, cast: false, recv: false });
  // core glow + rays + motes (camera-facing cards)
  const coreM = glowCard(radialTex(), new THREE.Color(1, 0.75, 0.3));
  const core = M(new THREE.PlaneGeometry(1, 1), coreM, root, 0, null, null, { layer: 1, cast: false, recv: false, s: 1.1 });
  const rayTex = _texCache.rays ??= canvasT(512, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const R = rng(3);
    c.translate(w / 2, h / 2);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU + (R() - 0.5) * 0.2, len = (0.55 + R() * 0.45) * w / 2, wd = 4 + R() * 9;
      const gr = c.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(Math.cos(a + Math.PI / 2) * wd, Math.sin(a + Math.PI / 2) * wd); c.lineTo(Math.cos(a) * len, Math.sin(a) * len); c.lineTo(Math.cos(a - Math.PI / 2) * wd, Math.sin(a - Math.PI / 2) * wd); c.closePath(); c.fill();
    }
  });
  const raysM = glowCard(rayTex, new THREE.Color(1, 0.8, 0.4));
  const rays = M(new THREE.PlaneGeometry(1, 1), raysM, root, 0, null, null, { layer: 1, cast: false, recv: false, s: 2.0 });
  const moteM = glowCard(radialTex(), new THREE.Color(1.6, 1.25, 0.6));
  const motes = [];
  for (let k = 0; k < 9; k++) motes.push(M(new THREE.PlaneGeometry(1, 1), moteM, root, 0, null, null, { layer: 1, cast: false, recv: false, s: 0.05 }));
  for (const o2 of [core, rays, ...motes]) o2.frustumCulled = false;
  const wp = V();
  const update = (t, energy = 1) => {
    const e = Math.max(0, energy);
    const pulse = 1 + 0.12 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 7.3 + 1);
    body.position.y = 0.025 * Math.sin(t * 1.7);
    const u = t * 0.42; body.rotation.set(0.07 * Math.sin(t * 0.9), u - 0.42 * Math.sin(2 * u), 0.05 * Math.sin(t * 1.1 + 1));   // turns, lingering face-on
    const k = e * pulse;
    const kc = Math.min(k, 1.5);
    goldFace.userData.u.uSelfLit.value = 0.12 + 0.26 * kc;
    goldDie.userData.u.uSelfLit.value = 0.15 + 0.3 * kc;
    goldPin.userData.u.uSelfLit.value = 0.15 + 0.26 * kc;
    traceM.color.setRGB(1.6, 1.15, 0.4).multiplyScalar(0.25 + 0.8 * Math.min(k, 1.8));
    ring1.rotation.set(1.25 + 0.15 * Math.sin(t * 0.5), t * 0.35, 0.3 * Math.sin(t * 0.3));
    ring2.rotation.set(1.9 + 0.2 * Math.sin(t * 0.4 + 2), -t * 0.28, 0.4);
    ringM.color.setRGB(1.5, 1.1, 0.45).multiplyScalar(Math.min(1.6, 0.2 + 0.8 * k));
    ringM2.color.setRGB(0.7, 0.5, 0.2).multiplyScalar(Math.min(1.6, 0.2 + 0.8 * k));
    ring1.scale.setScalar(1 + 0.15 * Math.max(0, e - 1));
    ring2.scale.setScalar(1 + 0.25 * Math.max(0, e - 1));
    coreM.color.setRGB(1, 0.72, 0.3).multiplyScalar(0.36 * Math.min(k, 1.25));
    core.scale.setScalar(0.7 + 0.2 * Math.min(e, 2.5));
    raysM.color.setRGB(1, 0.8, 0.4).multiplyScalar(0.2 * Math.pow(Math.min(e, 2.5), 1.2) * (1 + 0.15 * Math.sin(t * 2.3)));
    rays.scale.setScalar(1.2 + 0.45 * Math.min(e, 3));
    raysM.userData.rot.value = t * 0.12;
    motes.forEach((mo, i) => {
      const ph = i * 2.39996, r = 0.24 + 0.18 * ((i * 0.618) % 1), sp = 0.6 + 0.25 * (i % 3);
      mo.position.set(Math.cos(t * sp + ph) * r, 0.12 * Math.sin(t * 1.3 + ph * 2) + 0.05 * Math.sin(t * 0.7 + i), Math.sin(t * sp + ph) * r);
      mo.scale.setScalar((0.03 + 0.03 * (0.5 + 0.5 * Math.sin(t * 4 + ph * 3))) * Math.min(1.5, e));
    });
    moteM.color.setRGB(1.6, 1.25, 0.6).multiplyScalar(Math.min(1.5, e));
    if (o.light !== undefined && o.light !== null) {
      root.updateWorldMatrix(true, false);
      root.getWorldPosition(wp);
      LIGHT.uGlowPos.value[o.light].copy(wp);
      LIGHT.uGlowCol.value[o.light].setRGB(1.0, 0.7, 0.28).multiplyScalar(0.3 * Math.min(k, 1.3));
      LIGHT.uGlowRad.value[o.light] = 1.6 + 0.7 * Math.min(e, 2);
    }
  };
  update(0, 1);
  return { root, update, chip: body };
}

// ───────────────────────────────── 8. fences / kerbs ─────────────────────────────────
// Rope fence: round stakes (end grain, a rope coil each) along a polyline of ground points (group
// space), a twisted rope sagging between them at 0.6 m, shide on alternate spans.
// opts: gap (stake spacing, 1.5), h (stake height 0.8), ropeY (0.6), gaps: [[i0,i1],…] skip spans
export function ropeFence(points, o = {}) {
  const m = archMats();
  const g = new THREE.Group(); g.name = 'ropeFence';
  const gap = o.gap ?? 1.5, H = o.h ?? 0.8, ry = o.ropeY ?? 0.6;
  const st = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = V(...points[i]), b = V(...points[i + 1]), n = Math.max(1, Math.round(a.distanceTo(b) / gap));
    for (let k = 0; k < n; k++) st.push(a.clone().lerp(b, k / n));
  }
  st.push(V(...points[points.length - 1]));
  const stakes = [], ropes = [], R = rng(o.seed ?? 21);
  st.forEach((p, i) => {
    const geo = polyLathe(20, (() => { const pr = prismProf(0.055, H + 0.35, 0.02, { top: 0.05, y0: -0.35 }); pr.splice(-2, 2, [0.03, H + 0.012], [0, H + 0.018]); return pr; })(), { lump: 0.005, seed: i + 1 });
    tintGeo(geo, [0x7a5a32, 0x6f5330, 0x84643a][i % 3], { axis: 'y', endK: 0.5, seed: i });
    bake(geo, [p.x, p.y, p.z], [(R() - 0.5) * 0.06, 0, (R() - 0.5) * 0.06]);
    stakes.push(geo);
    const coil = [];
    for (let k = 0; k <= 40; k++) { const a = (k / 16) * TAU; coil.push(V(p.x + Math.cos(a) * 0.072, p.y + ry - 0.03 + k * 0.0016, p.z + Math.sin(a) * 0.072)); }
    ropes.push(ropeGeo(coil, { r: 0.016, strands: 3, rs: 15, turns: 1 / (0.016 * 14), col: 0xd2b56c, col2: 0xb89a52 }));
  });
  const skip = (i) => (o.gaps ?? []).some(([a, b]) => i >= a && i < b);
  for (let i = 0; i < st.length - 1; i++) {
    if (skip(i)) continue;
    const a = st[i], b = st[i + 1], pts = [];
    for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(a.clone().lerp(b, u).add(V(0, ry - 0.07 * 4 * u * (1 - u), 0))); }
    ropes.push(ropeGeo(pts, { r: 0.018, strands: 3, rs: 15, turns: 1 / (0.018 * 14), col: 0xd2b56c, col2: 0xb89a52 }));
    if (i % 2 === 0) {
      const mid = a.clone().lerp(b, 0.5).add(V(0, ry - 0.07 - 0.015, 0));
      const s = M(shideGeo(), m.paper, g, 0.01, mid.toArray(), [0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, 0]);
      s.scale.setScalar(0.9);
    }
  }
  M(mergeAll(stakes), m.woodY, g, 0.025);
  M(mergeAll(ropes), m.rope, g, 0.01);
  g.userData.stakes = st;
  return g;
}
// The summit edge fence along layout.summit.z1 − 0.6, open in front of the altar / edge seat
// (opts.open = [x0, x1], default [−2.6, 2.6]). Origin: WORLD.
export function summitFence(o = {}) {
  const S = L.summit, z = o.z ?? S.z1 - 0.6, y = S.y, open = o.open ?? [-2.6, 2.6];
  const g = new THREE.Group(); g.name = 'summitFence';
  g.add(ropeFence([[S.x0 + 0.5, y, z - 0.3], [open[0], y, z]], { seed: 1 }));
  g.add(ropeFence([[open[1], y, z], [S.x1 - 0.5, y, z - 0.3]], { seed: 2 }));
  return g;
}
// A run of low kerb stones from p0 to p1 (ground points, group space): top o.h (0.16) above ground.
export function kerbRun(p0, p1, o = {}) {
  const m = archMats();
  const a = V(...p0), b = V(...p1), len = a.distanceTo(b), n = Math.max(1, Math.round(len / (o.seg ?? 0.7)));
  const yaw = Math.atan2(b.x - a.x, b.z - a.z), h = o.h ?? 0.16, w = o.w ?? 0.26, R = rng(o.seed ?? 33);
  const list = [];
  for (let k = 0; k < n; k++) {
    const p = a.clone().lerp(b, (k + 0.5) / n), sl = len / n - 0.03 - R() * 0.03, seed = (o.seed ?? 33) + k;
    const geo = stoneBlock(w, h + 0.25, sl, { r: 0.04, chips: 3, seed, paint: { base: 0x8d8a70, seed, moss: 1.2, mossLo: 0.35 } });
    bake(geo, [p.x + (R() - 0.5) * 0.03, p.y + h - (h + 0.25) / 2 + (R() - 0.5) * 0.02, p.z], [0, yaw + (R() - 0.5) * 0.04, (R() - 0.5) * 0.03]);
    list.push(geo);
  }
  const g = new THREE.Group(); g.name = 'kerbRun';
  M(mergeAll(list), m.stone, g, 0.03);
  return g;
}
