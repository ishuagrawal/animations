// Ōkami nature kit — trees (sakura / pine / maple) and cheap instanced forests, mossy boulders,
// instanced meadow grass + wildflowers, the waterfall with its plunge pool, the gorge river, the
// "Bloom" restoration burst, flower patches and drifting sakura petals.
//
// The look (measured on Ōkami HD): canopies are many flat, card-like, rounded LOBED blobs, each with
// a thick black ink edge that sits low (a black backing card offset down) and a layer of small salmon
// dots behind them with no outline; trunks are gnarly tapered tubes with grain + black dot stipple;
// water is flat painted bands with white foam lines and scrolling ink streaks — no CG gradients.
//
// Everything animated exposes update(t, …) and is a pure function of its arguments.
// Origins (all builders return { root } or a THREE.Group, Y up, metres):
//   sakura / pine / maple  → root at the trunk's ground contact (trunk runs 0.3 m below y = 0)
//   forest / rocks / grassField / river / bloomBurst / petals → root at the world origin (positions are world)
//   boulder / flowerPatch  → group at the ground contact centre
//   waterfall → root at the foot of the falls on the cliff face (x, bottom, cliffZ); water falls toward −Z
//   pool      → root at the pool centre at water level
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Ink, Wash, LIGHT } from './ink.js';
import { rng, clamp, lerp, smooth, TAU } from './kit.js';
import { L } from './layout.js';

const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);
const col = (h) => new THREE.Color(h);
const WHITE = col(0xffffff);

// ============================================================ noise (deterministic, JS side)
function ih(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function n3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const a = ih(xi, yi, zi), b = ih(xi + 1, yi, zi), c = ih(xi, yi + 1, zi), d = ih(xi + 1, yi + 1, zi);
  const e = ih(xi, yi, zi + 1), f = ih(xi + 1, yi, zi + 1), g = ih(xi, yi + 1, zi + 1), k = ih(xi + 1, yi + 1, zi + 1);
  return lerp(lerp(lerp(a, b, u), lerp(c, d, u), v), lerp(lerp(e, f, u), lerp(g, k, u), v), w);
}
const fbm3 = (x, y, z) => n3(x, y, z) * 0.5 + n3(x * 2.03 + 5.1, y * 2.03, z * 2.03) * 0.3 + n3(x * 4.1, y * 4.1 + 3.3, z * 4.1) * 0.2;
const n2 = (x, z) => n3(x, 0.5, z);
const fbm2 = (x, z) => fbm3(x, 0.37, z);

// ============================================================ geometry core
function setColor(g, c = WHITE) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// rows × cols grid, wrapped around (closed). pos(i, j) → [x, y, z]. Winding is outward for a tube whose
// ring angle runs counter-clockwise about its axis (i increasing along the axis). Collapsed end rings
// ("poles") get one averaged normal so their tips shade smoothly (no star facets → no ink).
function gridGeo(rows, cols, pos, o = {}) {
  const closed = o.closed !== false;
  const cw = closed ? cols : cols + 1;
  const P = new Float32Array((rows + 1) * cw * 3);
  let k = 0;
  for (let i = 0; i <= rows; i++) for (let j = 0; j < cw; j++) { const p = pos(i, j); P[k++] = p[0]; P[k++] = p[1]; P[k++] = p[2]; }
  const idx = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const j1 = closed ? (j + 1) % cols : j + 1;
    const a = i * cw + j, b = i * cw + j1, c = (i + 1) * cw + j, d = (i + 1) * cw + j1;
    if (o.flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (const i of o.poles ?? []) {
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < cw; j++) { const v = i * cw + j; x += N.getX(v); y += N.getY(v); z += N.getZ(v); }
    const l = Math.hypot(x, y, z) || 1;
    for (let j = 0; j < cw; j++) N.setXYZ(i * cw + j, x / l, y / l, z / l);
  }
  if (o.rim) {
    const a = new Float32Array((rows + 1) * cw);
    for (let i = 0; i <= rows; i++) for (let j = 0; j < cw; j++) a[i * cw + j] = o.rim(i, j);
    g.setAttribute('aRim', new THREE.BufferAttribute(a, 1));
  }
  setColor(g, o.color ?? WHITE);
  return g;
}

// A rounded, LOBED, flattened spheroid ("card blob"): unit radius in XY, faces +Z, thickness 2·flat.
// The rim is scalloped with inward cusps like a painted cloud; pillow < 1 flattens the faces.
function blobGeo(o = {}) {
  const r = rng(o.seed ?? 1);
  const lobes = o.lobes ?? 5, amp = o.amp ?? 0.16, flat = o.flat ?? 0.3, pillow = o.pillow ?? 0.45;
  const segU = o.segU ?? 40, segV = o.segV ?? 12, back = o.back ?? 0.7;
  const ph = r() * TAU, ph2 = r() * TAU, ph3 = r() * TAU;
  const R = (th) => 1 + amp * (Math.pow(Math.abs(Math.sin((lobes * th) / 2 + ph)), 0.55) - 0.72) + 0.05 * Math.sin(2 * th + ph2) + 0.03 * Math.sin(3 * th + ph3);
  return gridGeo(segV, segU, (i, j) => {
    const phi = -Math.PI / 2 + (Math.PI * i) / segV, th = (TAU * j) / segU;
    const c = Math.cos(phi), s = Math.sin(phi);
    const rr = R(th) * Math.pow(Math.max(c, 0), pillow);
    return [rr * Math.cos(th), rr * Math.sin(th), flat * s * (s > 0 ? 1 : back)];
  }, { poles: [0, segV], rim: o.rimAttr ? (i) => Math.pow(Math.cos(-Math.PI / 2 + (Math.PI * i) / segV), 6) : null });
}

// a flat lobed disc facing +Y (ground splats, dots). aRim = 1 at the edge (watercolour lighter rim)
function discGeo(o = {}) {
  const r = rng(o.seed ?? 3);
  const lobes = o.lobes ?? 6, amp = o.amp ?? 0.18, segA = o.segA ?? 24, segR = o.segR ?? 3, dome = o.dome ?? 0.06;
  const ph = r() * TAU, ph2 = r() * TAU;
  const R = (th) => 1 + amp * (Math.pow(Math.abs(Math.sin((lobes * th) / 2 + ph)), 0.6) - 0.7) + 0.06 * Math.sin(2 * th + ph2);
  return gridGeo(segR, segA, (i, j) => {
    const rho = i / segR, th = (TAU * j) / segA, rr = rho * R(th);
    return [rr * Math.cos(th), dome * (1 - rho * rho), rr * Math.sin(th)];
  }, { poles: [0], rim: (i) => Math.pow(i / segR, o.rimPow ?? 3) });
}

// flower head facing +Y: notched petals, cupped, unit radius. aRim lightens the petal edges.
function flowerGeo(o = {}) {
  const petals = o.petals ?? 5, segR = o.segR ?? 5, segA = o.segA ?? 50, cup = o.cup ?? 0.3, notch = o.notch ?? 0.18;
  const R = (th) => {
    const p = (((petals * th) / TAU) % 1 + 1) % 1;
    return 0.32 + 0.68 * Math.pow(Math.sin(Math.PI * p), 0.6) - notch * Math.exp(-(((p - 0.5) * 12) ** 2));
  };
  const g = gridGeo(segR, segA, (i, j) => {
    const rho = i / segR, th = (TAU * j) / segA, rr = rho * R(th);
    return [rr * Math.cos(th), cup * rho * rho, rr * Math.sin(th)];
  }, { poles: [0], rim: (i) => smooth(0.5, 1, i / segR) });
  // a dark centre (stamens)
  const C = g.attributes.color, cw = segA;
  for (let i = 0; i <= 1; i++) for (let j = 0; j < cw; j++) C.setXYZ(i * cw + j, 0.55, 0.32, 0.25);
  return g;
}

// sakura petal: a notched teardrop, slightly cupped; ~1 unit long along +Y, facing +Z
function petalGeo() {
  return gridGeo(6, 8, (i, j) => {
    const u = i / 6, v = (j / 8) * 2 - 1;
    const w = Math.pow(Math.sin(Math.PI * Math.min(u * 0.92 + 0.04, 1)), 0.7) * 0.36;
    const notch = u > 0.75 ? 0.18 * (u - 0.75) / 0.25 * (1 - Math.abs(v)) : 0;
    return [v * w, u - notch, 0.12 * v * v + 0.08 * u * u];
  }, { closed: false, rim: (i, j) => Math.pow(Math.abs((j / 8) * 2 - 1), 3) * 0.8 + (i / 6) ** 4 * 0.5 });
}

// A tapered tube along points. rad(s, th) → radius at arc fraction s and ring angle th. The tip is
// closed with a dome (cap); the base stays open (it starts inside its parent or under the ground).
function tubeGeo(pts, rad, segL, segR, cap = true) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const F = curve.computeFrenetFrames(segL, false);
  const capN = cap ? Math.max(2, Math.round(segR / 4)) : 0;
  const C = [];
  for (let i = 0; i <= segL; i++) C.push(curve.getPointAt(i / segL));
  const end = C[segL], Te = F.tangents[segL];
  return gridGeo(segL + capN, segR, (i, j) => {
    const th = (TAU * j) / segR, ii = Math.min(i, segL);
    const N = F.normals[ii], B = F.binormals[ii];
    let r, c, e = 0;
    if (i <= segL) { r = rad(i / segL, th); c = C[i]; } else {
      const a = (((i - segL) / capN) * Math.PI) / 2, r1 = rad(1, th);
      r = r1 * Math.cos(a); e = r1 * Math.sin(a) * 0.9; c = end;
    }
    const cs = Math.cos(th) * r, sn = Math.sin(th) * r;
    return [c.x + N.x * cs + B.x * sn + Te.x * e, c.y + N.y * cs + B.y * sn + Te.y * e, c.z + N.z * cs + B.z * sn + Te.z * e];
  }, { poles: cap ? [segL + capN] : [] });
}

// orientation matrix: local +Z → n, rolled about n
function orient(n, roll) {
  const z = n.clone().normalize();
  const x = Math.abs(z.y) > 0.985 ? new V3(1, 0, 0) : new V3().crossVectors(UP, z).normalize();
  const y = new V3().crossVectors(z, x);
  const c = Math.cos(roll), s = Math.sin(roll);
  const x2 = x.clone().multiplyScalar(c).addScaledVector(y, s), y2 = y.clone().multiplyScalar(c).addScaledVector(x, -s);
  return new THREE.Matrix4().makeBasis(x2, y2, z);
}
function trs(p, n, roll, sx, sy = sx, sz = sx) {
  const m = orient(n, roll);
  m.scale(new V3(sx, sy, sz));
  m.setPosition(p);
  return m;
}
function bake(geo, m, c) { const g = geo.clone(); g.applyMatrix4(m); if (c) setColor(g, c); return g; }
function pick(r, pal) {
  let tot = 0;
  for (const p of pal) tot += Array.isArray(p) ? p[1] : 1;
  let x = r() * tot;
  for (const p of pal) { x -= Array.isArray(p) ? p[1] : 1; if (x <= 0) return col(Array.isArray(p) ? p[0] : p); }
  const l = pal[pal.length - 1];
  return col(Array.isArray(l) ? l[0] : l);
}
function randDir(r) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); return new V3(s * Math.cos(a), u, s * Math.sin(a)); }
function perp(T, r) {
  const a = Math.abs(T.y) < 0.9 ? UP : new V3(1, 0, 0);
  const u = new V3().crossVectors(T, a).normalize(), v = new V3().crossVectors(T, u);
  const g = r() * TAU;
  return u.multiplyScalar(Math.cos(g)).addScaledVector(v, Math.sin(g));
}
function inst(geo, mat, n, o = {}) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(n, 1));
  m.count = n;
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  m.userData.line = o.line ?? 0;
  if (o.layer !== undefined) m.layers.set(o.layer);
  if (o.dynamic) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; }
  return m;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3(), _c = new THREE.Color();

// ============================================================ shared materials
// watercolour "lighter rim" (petals, flowers): aRim mixes the painted colour toward paper white
const rimPatch = (amt) => (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRim;\nvarying float vRim;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim = aRim;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRim;')
    .replace('#include <color_fragment>', `#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.9, 0.88), clamp(vRim, 0.0, 1.0) * ${amt.toFixed(3)});`);
};
// wind sway for instanced grass/flowers: world-space push ∝ height², phase from the instance position
const SWAY = { uSwayT: { value: 0 }, uWind: { value: 1 } };
const swayPatch = (k, extra) => (sh) => {
  sh.uniforms.uSwayT = SWAY.uSwayT; sh.uniforms.uWind = SWAY.uWind;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSwayT, uWind;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    {
      vec3 ip_ = instanceMatrix[3].xyz;
      float hh_ = max(position.y, 0.0);
      float ph_ = ip_.x * 0.37 + ip_.z * 0.23 + sin(ip_.x * 0.05 + ip_.z * 0.07) * 4.0;
      float w_ = (sin(uSwayT * 1.8 + ph_) * 0.55 + sin(uSwayT * 3.7 + ph_ * 1.9) * 0.2 + 0.3) * uWind;
      vec3 dw_ = vec3(0.85, 0.0, 0.3) * w_ * hh_ * hh_ * ${k.toFixed(3)};
      mat3 im_ = mat3(instanceMatrix);
      transformed += transpose(im_) * dw_ / max(dot(im_[0], im_[0]), 1e-4);
    }
    #endif`);
  extra?.(sh);
};
// boulders: crisp painted moss caps (aMoss thresholded per pixel with a ragged edge), vertical drip
// stains under the moss, and thin broken ink cracks in the bare stone
function stonePatch(sh) {
  Object.assign(sh.uniforms, { uMossA: { value: col(0x59664a) }, uMossB: { value: col(0x6e7c50) }, uMossC: { value: col(0x48543e) }, uCrack: { value: col(0x15140f) }, uStain: { value: col(0x6d6a55) } });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMoss;\nvarying float vMoss;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMoss = aMoss;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMoss;\nuniform vec3 uMossA, uMossB, uMossC, uCrack, uStain;')
    .replace('diffuseColor.rgb = paintTex(diffuseColor.rgb, P_, uvp_ * 1.000);', `diffuseColor.rgb = paintTex(diffuseColor.rgb, P_, uvp_ * 1.000);
      {
        float mk = vMoss + (iFbm(P_ * 3.0) - 0.5) * 0.3 + (iNoise(P_ * 11.0) - 0.5) * 0.08;
        float bare = step(mk, 0.5);
        float drip = iNoise(vec3(P_.x * 7.0 + P_.z * 5.0, P_.y * 0.7, 2.5));
        float dripLen = smoothstep(0.25, 0.48, vMoss);
        diffuseColor.rgb = mix(diffuseColor.rgb, uStain, step(0.64, drip) * dripLen * bare * 0.8);
        float cn = abs(iNoise(P_ * 2.4 + 7.0) - 0.5);
        float crack = smoothstep(0.028, 0.01, cn) * step(0.52, iNoise(P_ * 0.8 + 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, uCrack, crack * 0.9 * bare);
        float mb = iFbm(P_ * 4.0 + 1.0);
        vec3 mc = mb > 0.6 ? uMossB : (mb < 0.37 ? uMossC : uMossA);
        diffuseColor.rgb = mix(diffuseColor.rgb, mc, 1.0 - bare);
      }`);
}
// pine pads: the game's black dot stipple (jittered 3D cells, ~20 cm) + lighter painted needle tufts on top
function needlePatch(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('diffuseColor.rgb = paintTex(diffuseColor.rgb, P_, uvp_ * 1.000);', `diffuseColor.rgb = paintTex(diffuseColor.rgb, P_, uvp_ * 1.000);
      {
        float tuft = step(0.62, iFbm(P_ * vec3(2.6, 5.0, 2.6) + 4.0));
        diffuseColor.rgb *= 1.0 + 0.32 * tuft;
        vec3 q = P_ * 5.0;
        vec3 cell = floor(q), f = fract(q) - 0.5;
        f += (vec3(iHash(cell + 3.1), iHash(cell + 7.7), iHash(cell + 1.3)) - 0.5) * 0.5;
        f.y *= 1.6;
        float dm = smoothstep(0.2, 0.14, length(f)) * step(0.45, iHash(cell));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.006, 0.003), dm * 0.92);
      }`);
}
let _M = null;
function MAT() {
  if (_M) return _M;
  _M = {
    wood: Ink(0xffffff, { vertexColors: true, tex: 'wood', texAmt: 0.17, texScale: 2.4, texCol: 0x24160b, rag: 0.3, hi: 0.06, shade: 0xc8b0b8 }),
    canopy: Ink(0xffffff, { vertexColors: true, tex: 'paint', texAmt: 0.13, texScale: 1.7, shadeAmt: 0.62, shade: 0xe0a8c8, rag: 0.45, hi: 0.07, key: 'canopy' }),
    needles: Ink(0xffffff, { vertexColors: true, tex: 'leaf', texAmt: 0.16, texScale: 1.2, shadeAmt: 0.95, shade: 0xa8b8d8, rag: 0.4, hi: 0.1, key: 'needles', patch: needlePatch }),
    ink: Wash(0x000000),
    dots: Ink(0xffffff, { vertexColors: true, tex: 'paint', texAmt: 0.08, shadeAmt: 0.3, side: THREE.DoubleSide, key: 'dots' }),
    stone: Ink(0xffffff, { vertexColors: true, tex: 'stone', texAmt: 0.2, texScale: 1.5, texCol: 0x1d1c15, rag: 0.35, hi: 0.06, shade: 0xb0b0cc, key: 'stoneMoss', patch: stonePatch }),
    rope: Ink(0xc9c19a, { tex: 'hair', texAmt: 0.2, texScale: 6, rag: 0.3 }),
    paper: Ink(0xf1efe8, { tex: 'paint', texAmt: 0.05, shadeAmt: 0.5, side: THREE.DoubleSide }),
    grass: Ink(0xffffff, { vertexColors: true, tex: 'leaf', texAmt: 0.1, texScale: 3, shadeAmt: 0.55, rag: 0.3, side: THREE.DoubleSide, key: 'grassSway', patch: swayPatch(0.7) }),
    flowerHead: Ink(0xffffff, { vertexColors: true, tex: 'paint', texAmt: 0.1, texScale: 30, shadeAmt: 0.45, side: THREE.DoubleSide, selfLit: 0.06, key: 'flowerSway', patch: swayPatch(0.7, rimPatch(0.5)) }),
    bloom: Ink(0xffffff, { vertexColors: true, tex: 'paint', texAmt: 0.16, texScale: 9, shadeAmt: 0.4, side: THREE.DoubleSide, selfLit: 0.08, key: 'bloomRim', patch: rimPatch(0.55) }),
    splat: Ink(0xffffff, { vertexColors: true, tex: 'paint', texAmt: 0.18, texScale: 4, shadeAmt: 0.5, selfLit: 0.05, key: 'splatRim', patch: rimPatch(0.45) }),
    stem: Ink(0x4f6a2c, { tex: 'leaf', texAmt: 0.1, shadeAmt: 0.5, key: 'stemSway', patch: swayPatch(0.7) }),
    leaf: Ink(0x56702f, { tex: 'leaf', texAmt: 0.15, texScale: 20, shadeAmt: 0.6, side: THREE.DoubleSide }),
    foam: Ink(0xf3f4f1, { tex: 'paint', texAmt: 0.06, shade: 0x9cc0dc, shadeAmt: 0.85, selfLit: 0.1, rag: 0.4 }),
  };
  return _M;
}

// ============================================================ trees
const TYPES = {
  sakura: {
    h: 7, trunk: 0xa38758, mat: 'canopy', blobR: 0.04, dotR: 0.016, line: 0.08,
    pal: [[0xe48389, 6], [0xc5757c, 2], [0xf5909a, 2.5], [0xeea0a5, 1.2], [0xd97b84, 2]],
    dots: [[0xe9937f, 3], [0xf2a7a0, 2], [0xe07f7f, 2], [0xf6c8c2, 1.5], [0xdc6f6c, 1.5]],
    shapes: [{ lobes: 5, amp: 0.22, flat: 0.2, seed: 11 }, { lobes: 6, amp: 0.18, flat: 0.19, seed: 12 }, { lobes: 4, amp: 0.24, flat: 0.22, seed: 13 }],
  },
  maple: {
    h: 6, trunk: 0x6f5238, mat: 'canopy', blobR: 0.05, dotR: 0.019, line: 0.075,
    pal: [[0xc8502e, 6], [0xb8432a, 2], [0xd9653a, 2.5], [0xe07a36, 1.5], [0xa83c28, 1.2]],
    dots: [[0xe89a3a, 2], [0xd9653a, 2], [0xf0b04a, 1], [0xc8502e, 2]],
    shapes: [{ lobes: 5, amp: 0.38, flat: 0.2, seed: 21 }, { lobes: 7, amp: 0.3, flat: 0.19, seed: 22 }, { lobes: 5, amp: 0.34, flat: 0.22, seed: 23 }],
  },
  pine: {
    h: 9, trunk: 0x7d5838, mat: 'needles', blobR: 0.1, line: 0.09,
    pal: [[0x3f5a35, 6], [0x36502e, 2], [0x4a6640, 2], [0x445f37, 2]],
    dots: null,
    shapes: [{ lobes: 7, amp: 0.15, flat: 0.4, pillow: 0.62, seed: 31 }, { lobes: 8, amp: 0.12, flat: 0.38, pillow: 0.62, seed: 32 }, { lobes: 6, amp: 0.17, flat: 0.44, pillow: 0.62, seed: 33 }],
  },
};
const SHAPES = new Map();
// LOD tiers: 'h' hero cards (32×8), 'l' forest cards / hero backings (18×5), 'b' forest backings (12×4)
const LOD = { h: [32, 8], l: [18, 5], b: [12, 4] };
function shapeGeo(type, k, q) {
  q = q === true ? 'h' : q === false ? 'l' : q;
  const key = type + k + q;
  if (!SHAPES.has(key)) SHAPES.set(key, blobGeo({ ...TYPES[type].shapes[k], segU: LOD[q][0], segV: LOD[q][1] }));
  return SHAPES.get(key);
}
let _dotGeo = null;
const dotGeo = () => (_dotGeo ??= (() => { const g = discGeo({ lobes: 5, amp: 0.2, segA: 14, segR: 1, dome: 0.15, seed: 5 }); g.rotateX(Math.PI / 2); return g; })());

function gnarl(p0, dir, len, r, o = {}) {
  const n = o.n ?? 5, gn = o.gn ?? 0.3, bend = o.bend ?? 0;
  const d = dir.clone().normalize(), pts = [p0.clone()];
  let p = p0.clone();
  for (let i = 1; i <= n; i++) {
    d.x += (r() - 0.5) * gn; d.y += (r() - 0.5) * gn * 0.5 + bend; d.z += (r() - 0.5) * gn;
    d.normalize();
    p = p.clone().addScaledVector(d, len / n);
    pts.push(p);
  }
  return pts;
}

// Skeleton + canopy layout for one tree. Returns limbs (tube specs), blobs, backs, dots, rope height.
function growTree(type, seed, h, hi) {
  const T = TYPES[type];
  const r = rng((seed + 1) * 9301 + (type === 'pine' ? 77 : type === 'maple' ? 151 : 3));
  const limbs = [], clusters = [];
  const add = (pts, r0, r1, o = {}) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const Lb = { pts, r0, r1, curve, len: curve.getLength(), lvl: o.lvl ?? 1, flare: o.flare ?? 0, ph: r() * TAU };
    limbs.push(Lb);
    return Lb;
  };
  const rAt = (Lb, s) => lerp(Lb.r0, Lb.r1, Math.pow(s, 0.85));
  const yaw0 = r() * TAU;
  const ld = new V3(Math.cos(yaw0), 0, Math.sin(yaw0)), sd = new V3(-ld.z, 0, ld.x);
  let trunk;
  if (type === 'pine') {
    // tall leaning S-trunk, tiers of near-horizontal limbs ending in cloud pads (niwaki matsu)
    const top = h * 0.95, lean = 0.05 + r() * 0.05, ph = r() * TAU;
    const tp = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, y = -0.3 + (top + 0.3) * u;
      const a = Math.sin(u * Math.PI * 0.8) * lean * h * 0.6 + u * u * lean * h * 0.3;
      const b = Math.sin(u * TAU * 0.9 + ph) * 0.035 * h;
      tp.push(new V3(ld.x * a + sd.x * b, y, ld.z * a + sd.z * b));
    }
    trunk = add(tp, 0.034 * h, 0.009 * h, { lvl: 0, flare: 0.45 });
    const nT = 5 + (r() < 0.5 ? 1 : 0);
    for (let k = 0; k < nT; k++) {
      const f = 0.34 + (0.52 * k) / (nT - 1) + (r() - 0.5) * 0.04;
      const s = clamp((f * h + 0.3) / (top + 0.3), 0, 0.97);
      const p0 = trunk.curve.getPointAt(s);
      const yaw = yaw0 + k * 2.4 + (r() - 0.5) * 0.7;
      const el = 0.04 + r() * 0.18;
      const dir = new V3(Math.cos(yaw) * Math.cos(el), Math.sin(el), Math.sin(yaw) * Math.cos(el));
      const len = h * (0.3 - 0.2 * f + r() * 0.05);
      const B = add(gnarl(p0, dir, len, r, { n: 4, gn: 0.25, bend: 0.03 }), Math.min(rAt(trunk, s) * 0.62, 0.012 * h), 0.003 * h);
      const tip = B.pts[B.pts.length - 1];
      const R = h * (0.12 - 0.045 * f) + 0.02 * h * r();
      clusters.push({ c: tip.clone().add(new V3(0, 0.02 * h, 0)), R, kind: 'pad' });
      if (f < 0.6) { // a smaller second pad part-way along the big low limbs
        const q = B.curve.getPointAt(0.55), side = perp(B.curve.getTangentAt(0.55), r);
        side.y = 0; side.normalize();
        clusters.push({ c: q.clone().addScaledVector(side, R * 0.35).add(new V3(0, 0.03 * h, 0)), R: R * 0.62, kind: 'pad' });
      }
    }
    clusters.push({ c: tp[8].clone().add(new V3(0, -0.01 * h, 0)), R: 0.085 * h, kind: 'pad' });
    clusters.push({ c: trunk.curve.getPointAt(0.9).add(new V3(0.02 * h, 0, 0.0)), R: 0.07 * h, kind: 'pad' });
  } else {
    const P = type === 'maple'
      ? { fork: [0.34, 0.08], lean: 0.06, r0: 0.05, rf: 0.032, nMain: [3, 4], el: [0.75, 0.4], len: [0.32, 0.1], bend: -0.035, subLen: [0.18, 0.07], cl: 0.15, clT: 0.1 }
      : { fork: [0.3, 0.08], lean: 0.12, r0: 0.056, rf: 0.036, nMain: [3, 4], el: [0.48, 0.36], len: [0.36, 0.12], bend: -0.085, subLen: [0.22, 0.08], cl: 0.13, clT: 0.095 };
    const forkH = h * (P.fork[0] + r() * P.fork[1]), lean = P.lean * (0.6 + 0.8 * r()), ph = r() * TAU;
    const tp = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6, y = -0.3 + (forkH + 0.3) * u;
      const a = Math.sin(u * Math.PI) * lean * h * 0.3 + u * u * lean * h * 0.45;
      const b = Math.sin(u * TAU * 0.8 + ph) * 0.022 * h;
      tp.push(new V3(ld.x * a + sd.x * b, y, ld.z * a + sd.z * b));
    }
    trunk = add(tp, P.r0 * h, P.rf * h, { lvl: 0, flare: 0.6 });
    const top = tp[6];
    const nMain = P.nMain[0] + Math.floor(r() * (P.nMain[1] - P.nMain[0] + 1));
    for (let k = 0; k < nMain; k++) {
      const yaw = yaw0 + ((k + 0.5) / nMain) * TAU + (r() - 0.5) * 0.9;
      const el = P.el[0] + r() * P.el[1];
      const dir = new V3(Math.cos(yaw) * Math.cos(el), Math.sin(el), Math.sin(yaw) * Math.cos(el));
      const len = h * (P.len[0] + r() * P.len[1]);
      const s0 = k === 0 ? 1 : 0.84 + r() * 0.16;
      const p0 = k === 0 ? top.clone() : trunk.curve.getPointAt(s0);
      const M = add(gnarl(p0, dir, len, r, { n: 5, gn: 0.35, bend: P.bend }), P.rf * h * 0.78, 0.01 * h);
      clusters.push({ c: M.pts[5].clone(), R: P.cl * h, kind: 'puff' });
      clusters.push({ c: M.curve.getPointAt(0.62).add(new V3(0, 0.05 * h, 0)), R: P.clT * h, kind: 'puff' });
      const nSub = (type === 'sakura' ? 3 : 2) + (r() < 0.5 ? 1 : 0);
      for (let m = 0; m < nSub; m++) {
        const s = 0.38 + (0.55 * (m + r() * 0.8)) / nSub;
        const q = M.curve.getPointAt(s), Tg = M.curve.getTangentAt(s);
        const d = Tg.clone().multiplyScalar(Math.cos(0.75)).addScaledVector(perp(Tg, r), Math.sin(0.75 + r() * 0.3));
        d.y = d.y * 0.6 + 0.14; d.normalize();
        const sl = h * (P.subLen[0] + r() * P.subLen[1]);
        const S = add(gnarl(q, d, sl, r, { n: 4, gn: 0.45, bend: P.bend * 0.8 }), Math.min(rAt(M, s) * 0.7, 0.015 * h), 0.0035 * h, { lvl: 2 });
        clusters.push({ c: S.pts[4].clone(), R: P.cl * h * 0.92, kind: 'puff' });
        if (hi) { // twigs
          const nt = 1 + (r() < 0.6 ? 1 : 0);
          for (let w = 0; w < nt; w++) {
            const st = 0.45 + r() * 0.4;
            const q2 = S.curve.getPointAt(st), T2 = S.curve.getTangentAt(st);
            const d2 = T2.clone().multiplyScalar(Math.cos(0.7)).addScaledVector(perp(T2, r), Math.sin(0.7));
            d2.y = d2.y * 0.5 + 0.1; d2.normalize();
            const Tw = add(gnarl(q2, d2, h * (0.09 + r() * 0.05), r, { n: 3, gn: 0.5, bend: -0.02 }), Math.min(rAt(S, st) * 0.7, 0.006 * h), 0.0018 * h, { lvl: 3 });
            clusters.push({ c: Tw.pts[3].clone(), R: P.clT * h * 0.9, kind: 'puff' });
          }
        }
      }
    }
  }
  // canopy centre → each cluster's outward direction
  const cc = new V3();
  for (const c of clusters) cc.add(c.c);
  cc.multiplyScalar(1 / clusters.length);
  cc.y -= 0.12 * h;
  const blobs = [], dots = [];
  for (const c of clusters) {
    const out = c.c.clone().sub(cc); out.y *= 0.5; out.normalize();
    if (c.kind === 'pad') {
      const R = c.R, sh = () => Math.floor(r() * 3);
      blobs.push({ p: c.c.clone(), n: UP.clone().addScaledVector(out, 0.18), s: R * 0.85, roll: r() * TAU, k: sh(), cl: c });
      const m = hi ? 6 + Math.floor(r() * 2) : 4 + Math.floor(r() * 2);
      for (let i = 0; i < m; i++) {
        const a = (i / m) * TAU + r() * 0.5;
        const dv = new V3(Math.cos(a), 0, Math.sin(a));
        blobs.push({ p: c.c.clone().addScaledVector(dv, R * (0.55 + r() * 0.15)).add(new V3(0, -R * (0.06 + r() * 0.08), 0)),
          n: UP.clone().addScaledVector(dv, 0.5 + r() * 0.2), s: R * (0.42 + r() * 0.16), roll: r() * TAU, k: sh(), cl: c });
      }
      const tn = hi ? 2 : 1;
      for (let i = 0; i < tn; i++) blobs.push({ p: c.c.clone().add(new V3((r() - 0.5) * R * 0.5, R * 0.24, (r() - 0.5) * R * 0.5)), n: UP.clone().addScaledVector(randDir(r), 0.2), s: R * (0.38 + r() * 0.1), roll: r() * TAU, k: sh(), cl: c });
    } else {
      const n = Math.round((hi ? 15 + r() * 5 : 6 + r() * 3) * (c.R / (0.13 * h)) ** 1.5);
      for (let i = 0; i < n; i++) {
        const u = randDir(r).addScaledVector(out, 0.7).add(new V3(0, 0.12, 0)).normalize();
        const p = c.c.clone().add(new V3(u.x * c.R, u.y * c.R * 0.75, u.z * c.R).multiplyScalar(0.45 + 0.55 * Math.sqrt(r())));
        const nn = u.clone().addScaledVector(out, 0.3).normalize();
        blobs.push({ p, n: nn, s: T.blobR * h * (0.7 + 0.55 * r()), roll: r() * TAU, k: Math.floor(r() * 3), cl: c });
      }
      if (T.dots) {
        const nd = hi ? 22 : 8;
        for (let i = 0; i < nd; i++) {
          const u = randDir(r);
          const p = c.c.clone().add(new V3(u.x, u.y * 0.7, u.z).multiplyScalar(c.R * (0.25 + 0.8 * Math.cbrt(r())))).lerp(cc, 0.12);
          dots.push({ p, n: randDir(r), s: T.dotR * h * (0.6 + 0.8 * r()), roll: r() * TAU, c: pick(r, T.dots) });
        }
      }
    }
  }
  for (const b of blobs) b.c = pick(r, T.pal);
  return { limbs, blobs, dots, trunk, cc };
}

// the black ink card behind a blob: pushed back along its normal and slid toward world-down inside its
// plane, so the ink shows as a thick edge along the blob's lower side (the game's offset outline)
function backTRS(b) {
  const n = b.n.clone().normalize();
  const down = new V3(0, -1, 0).addScaledVector(n, n.y), dl = down.length();
  const p = b.p.clone().addScaledVector(n, -0.12 * b.s);
  if (dl > 1e-3) p.addScaledVector(down, ((0.2 * b.s) / dl) * Math.min(1, dl * 1.4));
  return trs(p, n, b.roll, b.s * 1.1, b.s * 1.1, b.s * 0.55);
}

// tubes for every limb, merged; bark ridges twist along the grain; the trunk flares into root buttresses
function limbsGeo(S, h, hi, tcol) {
  const geos = [];
  for (const Lb of S.limbs) {
    const big = Lb.lvl === 0;
    const segR = big ? (hi ? 32 : 14) : Lb.lvl === 1 ? (hi ? 18 : 9) : (hi ? 10 : 6);
    const segL = big ? (hi ? 30 : 12) : Lb.lvl === 1 ? (hi ? 18 : 8) : (hi ? 10 : 5);
    const Lh = Lb.len, ph = Lb.ph;
    const rad = (s, th) => {
      let r = lerp(Lb.r0, Lb.r1, Math.pow(s, 0.85));
      if (Lb.flare) {
        const d = Math.max(0, s * Lh - 0.3);
        r *= 1 + Lb.flare * Math.exp(-d / (0.07 * h)) * (0.55 + 0.45 * Math.pow(Math.max(0, Math.cos(5 * th + ph)), 2));
      }
      r *= 1 + 0.05 * Math.sin(6 * th + s * Lh * 1.3 + ph) + 0.06 * (n3(s * Lh * 2.2, Math.cos(th) * 1.5 + ph, Math.sin(th) * 1.5) - 0.5);
      return r;
    };
    geos.push(tubeGeo(Lb.pts, rad, segL, segR, true));
  }
  const g = mergeGeometries(geos, false);
  setColor(g, col(tcol));
  return g;
}

// the shimenawa: a thick twisted straw rope with zigzag paper shide and straw tassels
function shimenawa(S, h, y = 1.25) {
  const g = new THREE.Group();
  const M = MAT();
  const s = clamp((y + 0.3) / S.trunk.curve.points[S.trunk.curve.points.length - 1].y, 0, 1);
  const c = S.trunk.curve.getPointAt(Math.min(s, 0.9));
  const R = lerp(S.trunk.r0, S.trunk.r1, s) * 1.12 + 0.06;
  for (let k = 0; k < 2; k++) {
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU, tw = a * 9 + k * Math.PI;
      const rr = R + 0.032 * Math.cos(tw), yy = c.y + 0.032 * Math.sin(tw) - 0.06 * (0.5 + 0.5 * Math.sin(a));
      pts.push(new V3(c.x + Math.cos(a) * rr, yy, c.z + Math.sin(a) * rr));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.036, 10, true), M.rope);
    m.castShadow = m.receiveShadow = true; m.userData.line = 0.012;
    g.add(m);
  }
  // tassels + shide around the front half
  for (let i = 0; i < 5; i++) {
    const a = 0.3 + i * 0.62, x = c.x + Math.cos(a) * (R + 0.02), z = c.z + Math.sin(a) * (R + 0.02), y0 = c.y - 0.06 * (0.5 + 0.5 * Math.sin(a)) - 0.05;
    if (i % 2 === 0) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.034, 0.26, 10, 1), M.rope);
      t.position.set(x, y0 - 0.13, z); t.castShadow = true; t.userData.line = 0.01;
      g.add(t);
    } else {
      const zz = new THREE.Group();
      const steps = [[0, 0], [0.05, -0.09], [-0.01, -0.18], [0.05, -0.27]];
      for (let k = 0; k < 4; k++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.085, 0.006), M.paper);
        b.position.set(steps[k][0], steps[k][1] - 0.04, 0); b.userData.line = 0.006; b.castShadow = true;
        zz.add(b);
      }
      zz.position.set(x, y0, z); zz.rotation.y = -a + Math.PI / 2;
      g.add(zz);
    }
  }
  return g;
}

// A hero tree. Canopy blobs are instanced per blob shape so they can sway cheaply in update().
function heroTree(type, seed, h, opts = {}) {
  const T = TYPES[type], M = MAT();
  const S = growTree(type, seed, h, true);
  const root = new THREE.Group();
  root.name = type;
  const sway = new THREE.Group();
  root.add(sway);
  const k = h / T.h;
  const trunk = new THREE.Mesh(limbsGeo(S, h, true, opts.trunk ?? T.trunk), M.wood);
  trunk.castShadow = trunk.receiveShadow = true;
  trunk.userData.line = clamp(0.1 * k, 0.05, 0.16);
  sway.add(trunk);
  const cmat = M[T.mat];
  const parts = [];
  for (let sk = 0; sk < 3; sk++) {
    const list = S.blobs.filter((b) => b.k === sk);
    const fr = inst(shapeGeo(type, sk, 'h'), cmat, list.length, { line: T.line * k, dynamic: true });
    const bk = inst(shapeGeo(type, sk, 'l'), M.ink, list.length, { line: T.line * k, dynamic: true });
    const base = [], back = [], amp = [], ph = [];
    list.forEach((b, i) => {
      base.push(trs(b.p, b.n, b.roll, b.s));
      back.push(backTRS(b));
      fr.setColorAt(i, b.c);
      amp.push(clamp(b.p.y / h, 0.2, 1.2) * 0.035 * h / 7);
      ph.push(b.cl.c.x * 0.7 + b.cl.c.z * 0.9 + b.cl.c.y * 0.3);
      fr.setMatrixAt(i, base[i]); bk.setMatrixAt(i, back[i]);
    });
    sway.add(bk, fr);
    parts.push({ fr, bk, base, back, amp, ph, n: list.length });
  }
  let dots = null;
  if (S.dots.length) {
    dots = inst(dotGeo(), M.dots, S.dots.length, { line: 0, layer: 2, cast: false });
    S.dots.forEach((d, i) => { dots.setMatrixAt(i, trs(d.p, d.n, d.roll, d.s)); dots.setColorAt(i, d.c); });
    sway.add(dots);
  }
  if (opts.rope) sway.add(shimenawa(S, h, opts.ropeY ?? 1.3 * k));
  return {
    root, skeleton: S,
    // t seconds, wind 0..2; flash 0..1 (the Bloom wave passing: canopy glows pink-white)
    update(t, wind = 1, flash = 0) {
      sway.rotation.z = wind * 0.006 * Math.sin(t * 0.9 + seed);
      sway.rotation.x = wind * 0.004 * Math.sin(t * 0.7 + seed * 2.1);
      for (const P of parts) {
        for (let i = 0; i < P.n; i++) {
          const a = P.amp[i] * wind, f = P.ph[i];
          const dx = a * (Math.sin(1.7 * t + f) + 0.4 * Math.sin(3.1 * t + 2 * f)), dz = a * 0.6 * Math.sin(1.3 * t + f * 1.3), dy = a * 0.25 * Math.sin(2.2 * t + f);
          _m.copy(P.base[i]); _m.elements[12] += dx; _m.elements[13] += dy; _m.elements[14] += dz; P.fr.setMatrixAt(i, _m);
          _m.copy(P.back[i]); _m.elements[12] += dx; _m.elements[13] += dy; _m.elements[14] += dz; P.bk.setMatrixAt(i, _m);
        }
        P.fr.instanceMatrix.needsUpdate = true; P.bk.instanceMatrix.needsUpdate = true;
      }
      const fl = clamp(flash);
      const fm = fl > 0.01 ? flashMat(T.mat, fl) : M[T.mat];
      for (const P of parts) if (P.fr.material !== fm) P.fr.material = fm;
    },
  };
}
// a per-amount clone of a canopy material with a pink-white glow (used only while a Bloom passes)
const _flash = new Map();
function flashMat(name, f) {
  const q = Math.round(f * 8) / 8;
  const key = name + q;
  if (!_flash.has(key)) {
    const base = name === 'needles'
      ? Ink(0xffffff, { vertexColors: true, tex: 'leaf', texAmt: 0.16, texScale: 1.2, shadeAmt: 0.95, shade: 0xa8b8d8, rag: 0.4, hi: 0.1, key: 'needles', patch: needlePatch, selfLit: 0.9 * q })
      : Ink(0xffffff, { vertexColors: true, tex: 'paint', texAmt: 0.13, texScale: 1.7, shadeAmt: 0.62, shade: 0xe0a8c8, rag: 0.45, hi: 0.07, key: 'canopy', selfLit: 0.9 * q });
    _flash.set(key, base);
  }
  return _flash.get(key);
}

// sakura(seed, h = 7, { rope, ropeY, trunk }) → { root, update(t, wind = 1, flash = 0) }
// A gnarly leaning trunk forking into 3–4 limbs, umbrella canopy of ~250 pink lobed cards with black
// low-offset backings and salmon dots inside. Canopy ≈ 1.3·h wide; root at the trunk's ground contact.
export function sakura(seed = 1, h = 7, opts = {}) { return heroTree('sakura', seed, h, opts); }
// pine(seed, h = 9) — niwaki-style matsu: leaning S-trunk, 5–6 tiers of horizontal limbs carrying
// flat lobed cloud pads (#3f5a35, black-dot stipple), crown pad on top. Spread ≈ 0.6·h.
export function pine(seed = 1, h = 9, opts = {}) { return heroTree('pine', seed, h, opts); }
// maple(seed, h = 6) — rounder crown of red-orange pointed-lobe clumps (#c8502e), spread ≈ 1.1·h.
export function maple(seed = 1, h = 6, opts = {}) { return heroTree('maple', seed, h, opts); }

// ---- forest: a few low-poly variants per type, each part merged into one geometry and instanced ----
const LIB = new Map();
function variant(type, k) {
  const key = type + k;
  if (LIB.has(key)) return LIB.get(key);
  const T = TYPES[type], h = T.h;
  const S = growTree(type, 1000 + k * 17, h, false);
  const trunk = limbsGeo(S, h, false, T.trunk);
  const fr = [], bk = [], dt = [];
  for (const b of S.blobs) {
    fr.push(bake(shapeGeo(type, b.k, 'l'), trs(b.p, b.n, b.roll, b.s), b.c));
    bk.push(bake(shapeGeo(type, b.k, 'b'), backTRS(b)));
  }
  for (const d of S.dots) dt.push(bake(dotGeo(), trs(d.p, d.n, d.roll, d.s), d.c));
  const v = { type, trunk, canopy: mergeGeometries(fr), back: mergeGeometries(bk), dots: dt.length ? mergeGeometries(dt) : null, h };
  for (const g of [v.trunk, v.canopy, v.back, v.dots]) g?.computeBoundingSphere();
  LIB.set(key, v);
  return v;
}

// The Bloom wave as a pure function: arrival time at (x, z), the pink flash and a springy bounce.
// speed defaults to radius / 1.6 (the wave crosses the whole radius in 1.6 s).
export function bloomWave(t, t0, center, radius, x, z, speed) {
  const cx = center.x ?? center[0], cz = center.z ?? center[2];
  const d = Math.hypot(x - cx, z - cz);
  if (t0 == null || d > radius * 1.05) return { arrive: Infinity, pop: 0, flash: 0, bounce: 0 };
  const ta = t0 + d / (speed ?? radius / 1.6);
  const tau = t - ta;
  if (tau <= 0) return { arrive: ta, pop: 0, flash: 0, bounce: 0 };
  return { arrive: ta, pop: spring(tau), flash: Math.exp(-tau * 1.8) * Math.min(1, tau * 10), bounce: Math.exp(-tau * 4) * Math.sin(tau * 11) };
}
// 0 → 1 with a ~27 % overshoot, zero initial slope
export function spring(tau, k = 5, w = 12) { if (tau <= 0) return 0; return 1 - Math.exp(-k * tau) * (Math.cos(w * tau) + (k / w) * Math.sin(w * tau)); }

// forest(points, opts) → { root, update(t, wind = 1, bloom), trees }
//  points: an array of [x, y, z] / [x, z] / {x, y?, z, type?, s?} tree positions, OR an area {x0, x1, z0, z1}
//          (scattered by dart-throwing with opts.count and opts.minDist).
//  opts: heightAt(x, z) (ground y), avoid(x, z) → true skips a spot (keep the path clear), mix {sakura, pine, maple}
//        weights, scale [min, max] (× the type's nominal height: sakura 7, pine 9, maple 6), seed, variants (per type, ≤ 4).
//  bloom (optional, per frame): { t0, center: [x, y, z], radius, speed? } → canopies flash and bounce as the wave passes.
// Cost: (types × variants × 4) instanced draws regardless of tree count; ≈ 10–25 k verts per tree.
export function forest(points, opts = {}) {
  const r = rng(opts.seed ?? 7);
  const heightAt = opts.heightAt ?? (() => 0), avoid = opts.avoid ?? (() => false);
  const mix = opts.mix ?? { sakura: 0.3, pine: 0.45, maple: 0.25 };
  const nVar = clamp(opts.variants ?? 3, 1, 4);
  const sc = opts.scale ?? [0.8, 1.2];
  const pos = [];
  if (Array.isArray(points)) {
    for (const p of points) {
      if (Array.isArray(p)) pos.push(p.length === 2 ? { x: p[0], z: p[1] } : { x: p[0], y: p[1], z: p[2] });
      else pos.push({ ...p });
    }
  } else {
    const { x0, x1, z0, z1 } = points, count = opts.count ?? 80, md = opts.minDist ?? 4.5;
    let tries = 0;
    while (pos.length < count && tries < count * 80) {
      tries++;
      const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
      if (avoid(x, z)) continue;
      if (pos.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < md * md)) continue;
      pos.push({ x, z });
    }
  }
  const types = Object.keys(mix).filter((k) => mix[k] > 0), wsum = types.reduce((a, k) => a + mix[k], 0);
  const trees = [];
  for (const p of pos) {
    if (!Array.isArray(points) || !p.type) { if (avoid(p.x, p.z)) continue; }
    let type = p.type;
    if (!type) { let x = r() * wsum; type = types.find((k) => (x -= mix[k]) <= 0) ?? types[0]; }
    trees.push({ x: p.x, y: p.y ?? heightAt(p.x, p.z) - 0.05, z: p.z, type, v: Math.floor(r() * nVar), s: p.s ?? lerp(sc[0], sc[1], r()), yaw: r() * TAU, ph: r() * TAU });
  }
  const M = MAT();
  const root = new THREE.Group();
  root.name = 'forest';
  const groups = [];
  for (const type of Object.keys(TYPES)) for (let v = 0; v < nVar; v++) {
    const list = trees.filter((t) => t.type === type && t.v === v);
    if (!list.length) continue;
    const V = variant(type, v), T = TYPES[type];
    const g = { list, meshes: [], canopy: null };
    const add = (geo, mat, line, o = {}) => { if (!geo) return null; const m = inst(geo, mat, list.length, { line, ...o }); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.meshes.push(m); root.add(m); return m; };
    add(V.trunk, M.wood, 0.09);
    g.canopy = add(V.canopy, M[T.mat], T.line);
    add(V.back, M.ink, T.line);
    add(V.dots, M.dots, 0, { layer: 2, cast: false });
    list.forEach((t, i) => g.canopy.setColorAt(i, WHITE));
    groups.push(g);
  }
  const tilt = new THREE.Quaternion(), yawQ = new THREE.Quaternion(), ax = new V3();
  const out = {
    root, trees,
    update(t, wind = 1, bloom = null) {
      for (const g of groups) {
        g.list.forEach((tr, i) => {
          const a = wind * 0.01 * (Math.sin(0.9 * t + tr.ph) + 0.35 * Math.sin(2.3 * t + 1.7 * tr.ph));
          let s = tr.s, fl = 0;
          if (bloom) {
            const w = bloomWave(t, bloom.t0, bloom.center, bloom.radius, tr.x, tr.z, bloom.speed);
            s *= 1 + 0.08 * w.bounce; fl = w.flash;
          }
          ax.set(Math.cos(tr.ph * 3), 0, Math.sin(tr.ph * 3));
          tilt.setFromAxisAngle(ax, a);
          yawQ.setFromAxisAngle(UP, tr.yaw);
          _q.copy(tilt).multiply(yawQ);
          _m.compose(_p.set(tr.x, tr.y, tr.z), _q, _s.set(s, s, s));
          for (const m of g.meshes) m.setMatrixAt(i, _m);
          g.canopy.setColorAt(i, _c.setRGB(1 + 0.9 * fl, 1 + 0.45 * fl, 1 + 0.6 * fl));
        });
        for (const m of g.meshes) m.instanceMatrix.needsUpdate = true;
        g.canopy.instanceColor.needsUpdate = true;
      }
    },
  };
  out.update(0, 0);
  return out;
}

// ============================================================ boulders
const ROCKGEO = new Map();
// unit boulder (~1 m across, ~0.7 m tall), base at y = 0 with a 0.15 m skirt below; moss cap in vertex colours
function boulderGeo(seed, hi = true) {
  const key = seed + (hi ? 'h' : 'l');
  if (ROCKGEO.has(key)) return ROCKGEO.get(key);
  const r = rng(seed * 131 + 7);
  const segU = hi ? 56 : 28, segV = hi ? 36 : 18;
  const o1 = r() * 50, o2 = r() * 50, sq = 0.62 + r() * 0.2, stretch = 0.85 + r() * 0.35;
  const cuts = [];
  for (let i = 0, n = 3 + Math.floor(r() * 3); i < n; i++) { const d = randDir(r); d.y = d.y * 0.5 + 0.2; d.normalize(); cuts.push({ n: d, d: 0.66 + r() * 0.16 }); }
  const g = gridGeo(segV, segU, (i, j) => {
    const phi = -Math.PI / 2 + (Math.PI * i) / segV, th = (TAU * j) / segU;
    const d = new V3(Math.cos(phi) * Math.cos(th), Math.cos(phi) * Math.sin(th), Math.sin(phi)); // z-up here
    let rr = 1 + 0.42 * (fbm3(d.x * 1.2 + o1, d.y * 1.2, d.z * 1.2) - 0.5) + 0.12 * (n3(d.x * 4 + o2, d.y * 4, d.z * 4) - 0.5);
    const p = d.multiplyScalar(rr);
    p.x *= stretch; p.z *= sq;
    for (const c of cuts) { const q = new V3(c.n.x, c.n.z, c.n.y); const k = p.dot(q) - c.d; if (k > 0) p.addScaledVector(q, -k * 0.92); }
    if (p.z < -0.28) p.z = -0.28 + (p.z + 0.28) * 0.15;
    return [p.x * 0.5, p.y * 0.5, (p.z + 0.16) * 0.55];
  }, { poles: [0, segV] });
  g.rotateX(-Math.PI / 2);
  // paint: stone value variation in vertex colours; the moss cap amount goes to aMoss (thresholded in the
  // shader so its edge is crisp and ragged), dripping down in streaks
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
  const stone = col(0x8d896e), stone2 = col(0x9a9679), dark = col(0x6b6852);
  const moss = new Float32Array(P.count);
  const c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ny = N.getY(i);
    const th = Math.atan2(z, x);
    const drip = 0.3 * Math.max(0, Math.sin(th * 7 + o1) * 0.6 + n3(th * 3 + o2, 0, 0) - 0.5) * 2;
    moss[i] = ny + 0.3 * (n3(x * 4 + o1, y * 4, z * 4) - 0.5) + drip + (y > 0.3 ? 0.08 : 0) - 0.72 + 0.5;
    c.copy(n3(x * 2.2 + o2, y * 2.2, z * 2.2) > 0.58 ? stone2 : stone);
    if (y < 0.06) c.copy(dark);
    C.setXYZ(i, c.r, c.g, c.b);
  }
  g.setAttribute('aMoss', new THREE.BufferAttribute(moss, 1));
  g.computeBoundingSphere();
  ROCKGEO.set(key, g);
  return g;
}
// boulder(seed, size = 1) → THREE.Group; origin at the ground contact centre, ~size m across, ~0.65·size tall
export function boulder(seed = 1, size = 1) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(boulderGeo(seed % 12, true), MAT().stone);
  m.scale.setScalar(size);
  m.castShadow = m.receiveShadow = true;
  m.userData.line = clamp(0.065 * size, 0.025, 0.25);
  m.rotation.y = seed * 1.7;
  g.add(m);
  return g;
}
// rocks(points, opts) → THREE.Group of instanced boulders (6 shapes). points: [x, y, z, size?, yaw?] or {x, y, z, s, yaw}
export function rocks(points, opts = {}) {
  const g = new THREE.Group();
  g.name = 'rocks';
  const nShape = opts.shapes ?? 6;
  const items = points.map((p, i) => Array.isArray(p) ? { x: p[0], y: p[1], z: p[2], s: p[3] ?? 1, yaw: p[4] ?? i * 2.39 } : { s: 1, yaw: i * 2.39, ...p });
  for (let k = 0; k < nShape; k++) {
    const list = items.filter((_, i) => i % nShape === k);
    if (!list.length) continue;
    const ms = list.reduce((a, b) => a + b.s, 0) / list.length;
    const m = inst(boulderGeo(k, opts.hi ?? true), MAT().stone, list.length, { line: clamp(0.065 * ms, 0.025, 0.25) });
    list.forEach((it, i) => { _m.compose(_p.set(it.x, it.y, it.z), _q.setFromAxisAngle(UP, it.yaw), _s.setScalar(it.s)); m.setMatrixAt(i, _m); });
    m.computeBoundingSphere();
    g.add(m);
  }
  return g;
}

// ============================================================ grass + wildflowers
const GRASS_PAL = [[0x36411f, 2], [0x45522a, 3], [0x4f5d2e, 3], [0x5e6d3a, 2.5], [0x6f7f45, 1.2]];
let _tufts = null;
function tuftGeos() {
  if (_tufts) return _tufts;
  _tufts = [0, 1, 2].map((v) => {
    const r = rng(500 + v * 31);
    const P = [], N = [], C = [], I = [];
    const nb = 7 + v;
    for (let b = 0; b < nb; b++) {
      const a = (b / nb) * TAU + r() * 0.7, lean = 0.2 + r() * 0.5;
      const hgt = 0.14 + r() * 0.2, w = 0.016 + r() * 0.012;
      const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
      const bx = dx * r() * 0.05, bz = dz * r() * 0.05;
      const c0 = pick(r, GRASS_PAL), cTip = c0.clone().lerp(col(0x8a9a52), 0.25 + r() * 0.2), cRoot = c0.clone().multiplyScalar(0.62);
      const base = P.length / 3;
      for (let k = 0; k <= 3; k++) {
        const u = k / 3, y = hgt * u * (1 - 0.18 * lean * u), o = lean * hgt * u * u * 0.7;
        const hw = k === 3 ? 0 : w * Math.pow(1 - u, 0.7);
        const cx = bx + dx * o, cz = bz + dz * o;
        const cc = k === 0 ? cRoot : k >= 2 ? cTip : c0;
        for (const sgn of k === 3 ? [0] : [-1, 1]) {
          P.push(cx + px * hw * sgn, y, cz + pz * hw * sgn);
          N.push(dx * 0.3, 0.95, dz * 0.3);
          C.push(cc.r, cc.g, cc.b);
        }
      }
      // rows: 0:(0,1) 1:(2,3) 2:(4,5) tip:6
      for (let k = 0; k < 2; k++) { const a0 = base + k * 2; I.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
      I.push(base + 4, base + 5, base + 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    g.normalizeNormals();
    return g;
  });
  return _tufts;
}
let _wild = null;
function wildGeos() {
  if (_wild) return _wild;
  const head = flowerGeo({ petals: 5, cup: 0.25, notch: 0.05, segR: 3, segA: 30 });
  _wild = [0.16, 0.26].map((hh) => {
    const stem = new THREE.CylinderGeometry(0.0035, 0.005, hh, 5, 3, true);
    stem.translate(0, hh / 2, 0);
    const lf = discGeo({ lobes: 2, amp: 0.9, segA: 12, segR: 1, dome: 0.1, seed: 9 });
    lf.scale(0.05, 1, 0.018); lf.rotateZ(0.5); lf.translate(0.03, hh * 0.3, 0);
    stem.deleteAttribute('uv');
    setColor(stem); setColor(lf);
    lf.deleteAttribute('aRim');
    const s = mergeGeometries([stem, lf]);
    const hd = head.clone(); hd.scale(0.032, 0.032, 0.032); hd.translate(0, hh, 0);
    return { stem: s, head: hd };
  });
  return _wild;
}
const WILD_PAL = [[0xefeeec, 4], [0xe8c547, 2.5], [0xe48389, 2], [0xa08ac8, 1.2], [0xe0763a, 1]];

// grassField(opts) → { root, update(t, wind = 1), count }
//  opts.area: {x0, x1, z0, z1} or {cx, cz, r}; density (tufts / m², default 5, ~8 blades per tuft);
//  heightAt(x, z); avoid(x, z) → skip; flowers (wildflowers per tuft, default 0.05); seed; scale (height ×).
//  Layer 2 (no ink), no shadow casting; sway runs in the vertex shader (one InstancedMesh per tuft shape).
export function grassField(opts = {}) {
  const r = rng(opts.seed ?? 11);
  const heightAt = opts.heightAt ?? (() => 0), avoid = opts.avoid ?? (() => false);
  const A = opts.area ?? { cx: 0, cz: 0, r: 8 };
  const circ = A.r !== undefined;
  const x0 = circ ? A.cx - A.r : A.x0, x1 = circ ? A.cx + A.r : A.x1, z0 = circ ? A.cz - A.r : A.z0, z1 = circ ? A.cz + A.r : A.z1;
  const density = opts.density ?? 5, cell = 1 / Math.sqrt(density), hs = opts.scale ?? 1;
  const tufts = [[], [], []], flowers = [[], []];
  for (let gx = x0; gx < x1; gx += cell) for (let gz = z0; gz < z1; gz += cell) {
    const x = gx + r() * cell, z = gz + r() * cell;
    if (circ && (x - A.cx) ** 2 + (z - A.cz) ** 2 > A.r * A.r) continue;
    if (avoid(x, z)) continue;
    const n = fbm2(x * 0.16 + 3, z * 0.16);
    const s = (0.75 + 0.6 * n2(x * 0.35, z * 0.35) + r() * 0.2) * hs;
    // painted clumps: a lighter blotch / a darker blotch, hard-edged
    const tint = n > 0.6 ? [1.3, 1.24, 1.08] : n < 0.38 ? [0.8, 0.84, 0.82] : [1, 1, 1];
    const j = 0.92 + r() * 0.16;
    tufts[Math.floor(r() * 3)].push({ x, z, y: heightAt(x, z) - 0.02, s, yaw: r() * TAU, c: tint.map((v) => v * j) });
    if (r() < (opts.flowers ?? 0.05) * (n > 0.5 ? 1.6 : 0.6)) flowers[r() < 0.5 ? 0 : 1].push({ x: x + 0.05, z, y: heightAt(x, z) - 0.01, s: 0.8 + r() * 0.5, yaw: r() * TAU, c: pick(r, WILD_PAL) });
  }
  const root = new THREE.Group();
  root.name = 'grass';
  const M = MAT(), G = tuftGeos(), W = wildGeos();
  let count = 0;
  tufts.forEach((list, k) => {
    if (!list.length) return;
    const m = inst(G[k], M.grass, list.length, { line: 0, layer: 2, cast: false });
    list.forEach((t, i) => {
      _m.compose(_p.set(t.x, t.y, t.z), _q.setFromAxisAngle(UP, t.yaw), _s.set(1, t.s, 1).multiplyScalar(0.85 + 0.3 * (t.s - 0.75)));
      m.setMatrixAt(i, _m); m.setColorAt(i, _c.setRGB(...t.c));
    });
    m.computeBoundingSphere();
    root.add(m); count += list.length;
  });
  flowers.forEach((list, k) => {
    if (!list.length) return;
    const st = inst(W[k].stem, M.stem, list.length, { line: 0, layer: 2, cast: false });
    const hd = inst(W[k].head, M.flowerHead, list.length, { line: 0, layer: 2, cast: false });
    list.forEach((f, i) => {
      _m.compose(_p.set(f.x, f.y, f.z), _q.setFromEuler(_e.set((hash1(i) - 0.5) * 0.3, f.yaw, (hash1(i + 9) - 0.5) * 0.3)), _s.setScalar(f.s));
      st.setMatrixAt(i, _m); hd.setMatrixAt(i, _m); hd.setColorAt(i, f.c);
    });
    st.computeBoundingSphere(); hd.computeBoundingSphere();
    root.add(st, hd);
  });
  return {
    root, count,
    update(t, wind = 1) { SWAY.uSwayT.value = t; SWAY.uWind.value = wind; },
  };
}
function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

// flowerPatch(seed, { count = 9, radius = 0.45, colors, lines = true }) → THREE.Group (origin at the ground centre)
// A small static cluster of watercolour flowers on stems with a few leaves; thin ink when lines is on.
export function flowerPatch(seed = 1, opts = {}) {
  const r = rng(seed * 71 + 5);
  const n = opts.count ?? 9, R = opts.radius ?? 0.45, pal = opts.colors ?? [[0xe0676d, 2], [0xdf6d82, 2], [0xefeeec, 2], [0xcd8597, 1.5], [0xe8c547, 1]];
  const g = new THREE.Group();
  const M = MAT();
  const head = flowerGeo({ petals: 5, cup: 0.35, notch: 0.14 });
  const stemG = new THREE.CylinderGeometry(0.005, 0.008, 1, 6, 4, true); stemG.translate(0, 0.5, 0);
  const leafG = blobGeo({ lobes: 2, amp: 0.5, flat: 0.08, segU: 20, segV: 4, seed: 4 });
  const hd = inst(head, M.bloom, n, { line: opts.lines === false ? 0 : 0.012 });
  const st = inst(stemG, M.leaf, n, { line: opts.lines === false ? 0 : 0.006 });
  const lv = inst(leafG, M.leaf, n * 2, { line: opts.lines === false ? 0 : 0.01 });
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = R * Math.sqrt(r()), hh = 0.12 + r() * 0.22;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const lean = new V3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize();
    _m.compose(_p.set(x, 0, z), _q.setFromUnitVectors(UP, lean), _s.set(1, hh, 1)); st.setMatrixAt(i, _m);
    const top = new V3(x, 0, z).addScaledVector(lean, hh);
    const s = 0.045 + r() * 0.04;
    _m.compose(top, _q.setFromEuler(_e.set((r() - 0.5) * 0.7, r() * TAU, (r() - 0.5) * 0.7)), _s.setScalar(s)); hd.setMatrixAt(i, _m);
    hd.setColorAt(i, pick(r, pal));
    for (let k = 0; k < 2; k++) {
      const la = a + (k ? 2.2 : -1.4) + r();
      const ln = new V3(Math.cos(la) * 0.8, 0.6, Math.sin(la) * 0.8).normalize();
      lv.setMatrixAt(i * 2 + k, trs(new V3(x + Math.cos(la) * 0.07, 0.03 + r() * 0.04, z + Math.sin(la) * 0.07), ln, la, 0.07 + r() * 0.03));
    }
  }
  for (const m of [hd, st, lv]) { m.computeBoundingSphere(); g.add(m); }
  return g;
}

// ============================================================ water (painted shader materials)
const GLSL_N = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * 0.5 + vn(p * 2.03 + 1.7) * 0.3 + vn(p * 4.11 + 3.1) * 0.2; }
vec3 finishCol(vec3 c, vec3 sun, float desat) {
  c *= mix(vec3(1.0), sun, 0.85);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  return mix(c, vec3(l * 0.82 + 0.04), clamp(desat, 0.0, 1.0));
}`;
const VS_UV = /* glsl */ `
varying vec2 vUv; varying vec3 vP;
void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const wcol = (h) => ({ value: col(h) });

// the falling sheets: painted bands of blue → white flowing down, scrolling ink streaks, inked edges.
// uv.x across (0..1), uv.y = metres from the lip. uMode 0 = opaque sheet, 1 = streak overlay (alpha)
function fallMat(o) {
  return new THREE.ShaderMaterial({
    transparent: o.mode === 1, depthWrite: o.mode !== 1, side: THREE.DoubleSide,
    uniforms: {
      uT: { value: 0 }, uSpeed: { value: o.speed ?? 5 }, uLen: { value: o.len }, uW: { value: o.w }, uSeed: { value: o.seed ?? 0 }, uMode: { value: o.mode ?? 0 },
      uDeep: wcol(0x3f7a95), uMid: wcol(0x5f9cb6), uLite: wcol(0x9fd0e2), uFoam: wcol(0xf3f6f4), uInk: wcol(0x0b1820),
      uSunCol: LIGHT.uSunCol, uDesat: LIGHT.uDesat,
    },
    vertexShader: VS_UV,
    fragmentShader: /* glsl */ `
      uniform float uT, uSpeed, uLen, uW, uSeed, uMode, uDesat;
      uniform vec3 uDeep, uMid, uLite, uFoam, uInk, uSunCol;
      varying vec2 vUv; varying vec3 vP;
      ${GLSL_N}
      void main() {
        float u = vUv.x, s = vUv.y, v = s / uLen;
        float X = u * uW;
        float fl = s - uT * uSpeed;
        float wob = (vn(vec2(X * 0.6 + uSeed, fl * 0.1)) - 0.5) * 0.5;
        float f = vn(vec2(X * 1.5 + wob * 2.0 + uSeed, fl * 0.2)) * 0.62 + vn(vec2(X * 4.6 + uSeed * 2.0, fl * 0.55)) * 0.38;
        vec3 c = uDeep;
        c = mix(c, uMid, step(0.4, f));
        c = mix(c, uLite, step(0.56, f));
        float ft = 0.69 - 0.4 * smoothstep(0.72, 1.0, v) - 0.3 * (1.0 - smoothstep(0.0, 0.07, v));
        float foam = step(ft, f + (vn(vec2(X * 10.0, fl * 1.6)) - 0.5) * 0.14);
        c = mix(c, uFoam, foam);
        // scrolling ink streaks: thin dashes in lanes, a little faster than the water
        float lane = X * 2.3 + (vn(vec2(fl * 0.12, X * 0.4 + uSeed)) - 0.5) * 0.8;
        float li = floor(lane), lf = fract(lane);
        float on = step(0.5, h21(vec2(li, uSeed + 3.0)));
        float dash = step(0.52, vn(vec2(li * 3.1, (s - uT * uSpeed * 1.2) * 0.32 + li)));
        float ln = smoothstep(0.11, 0.04, abs(lf - 0.5)) * on * dash * smoothstep(0.02, 0.1, v);
        c = mix(c, uInk, ln * 0.9);
        // painted ink edges (the outline of the fall), wobbling with the flow
        float e = min(u, 1.0 - u) * uW + (vn(vec2(fl * 0.7, u * 7.0 + uSeed)) - 0.5) * 0.16 + (vn(vec2(fl * 2.3, u * 3.0)) - 0.5) * 0.05 - 0.06;
        if (uMode < 0.5 && e < 0.0) discard;
        float edge = smoothstep(0.065, 0.04, e);
        float a = 1.0;
        if (uMode > 0.5) { a = max(foam, ln) * smoothstep(0.05, 0.2, e); c = mix(uFoam, uInk, ln); }
        else c = mix(c, uInk, edge);
        if (a < 0.03) discard;
        gl_FragColor = vec4(finishCol(c, uSunCol, uDesat), a);
      }`,
  });
}
// soft camera-facing mist puffs (layer 1); per-instance alpha in aA
function mistMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uCol: wcol(0xf4f7f6), uRim: wcol(0xc4dbe6), uSunCol: LIGHT.uSunCol, uDesat: LIGHT.uDesat },
    vertexShader: /* glsl */ `
      attribute float aA; varying vec2 vUv; varying float vA; varying float vS;
      void main() {
        vUv = uv; vA = aA; vS = float(gl_InstanceID) * 7.31;
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float s = length(instanceMatrix[0].xyz);
        c.xy += position.xy * s;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol, uRim, uSunCol; uniform float uDesat;
      varying vec2 vUv; varying float vA; varying float vS;
      ${GLSL_N}
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        float r = length(q), th = atan(q.y, q.x);
        float R = 0.8 + 0.1 * sin(th * 5.0 + vS) + 0.07 * sin(th * 3.0 - vS * 1.3) + (vn(vec2(th * 4.0, vS)) - 0.5) * 0.08;
        float rimB = smoothstep(R - 0.22, R - 0.04, r);
        float a = smoothstep(R, R - 0.07, r) * (0.62 + 0.38 * rimB) * (0.85 + 0.15 * fbm(q * 2.5 + vS));
        vec3 c = mix(uCol, uRim, rimB * 0.75);
        a *= vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(finishCol(c, uSunCol, uDesat), a);
      }`,
  });
}

// a ribbon following a (y, z) profile; width(v) across X; bulge pushes the middle outward (−Z)
function ribbonGeo(prof, width, segV, segU, zoff, bulge) {
  const curve = new THREE.CatmullRomCurve3(prof.map(([y, z]) => new V3(0, y, z)), false, 'centripetal');
  const len = curve.getLength();
  const P = [], UV = [], I = [];
  for (let i = 0; i <= segV; i++) {
    const v = i / segV, c = curve.getPointAt(v);
    for (let j = 0; j <= segU; j++) {
      const u = j / segU, w = width(v);
      P.push((u - 0.5) * w, c.y, c.z + zoff - bulge * (1 - (2 * u - 1) ** 2));
      UV.push(u, v * len);
    }
  }
  for (let i = 0; i < segV; i++) for (let j = 0; j < segU; j++) {
    const a = i * (segU + 1) + j, b = a + 1, c = a + segU + 1, d = c + 1;
    I.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return { g, len };
}
// Ōkami splash curl: a log-spiral tube in the local XY plane (curls toward −X), base at the origin
let _curl = null;
function curlGeo() {
  if (_curl) return _curl;
  const pts = [], r0 = 0.32;
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * 1.7 * Math.PI, rr = r0 * Math.exp(-0.33 * a);
    pts.push(new V3(rr * Math.sin(a), r0 - rr * Math.cos(a), 0));
  }
  _curl = tubeGeo(pts, (s) => lerp(0.055, 0.016, s), 40, 12, true);
  return _curl;
}

// waterfall(opts) → { root, update(t) }
//  opts: x, z (cliff face), top, bottom, width — default layout.cliff.falls (x 7.5, z 64, y 24 → 6, w 3.2); seed;
//        faceZ(x, y) → world z of the actual cliff surface (e.g. terrain.cliffFaceZ) so the sheets hug its notch.
//  root at (x, bottom, z). The water rolls over the lip (arriving from +Z along the ledge), falls in front of
//  the face drifting to local z ≈ −1, and lands at local y = 0 (the pool surface); `impact` = world landing point
//  (put the pool at [impact.x, bottom + 0.03, impact.z − 1.3]).
//  Parts: opaque back sheet (layer 2) + two streak overlays (layer 1), a churning white foam ring of inked
//  puffs, Ōkami splash curls, inner churn, and mist puffs.
export function waterfall(opts = {}) {
  const F = L.cliff.falls;
  const x = opts.x ?? F.x, z = opts.z ?? L.cliff.z, top = opts.top ?? L.cliff.y1, bot = opts.bottom ?? L.cliff.y0, W = opts.width ?? F.w;
  const H = top - bot, seed = opts.seed ?? 3, r = rng(seed * 13 + 1);
  const root = new THREE.Group();
  root.name = 'waterfall';
  root.position.set(x, bot, z);
  let prof = [[H + 0.3, 1.6], [H + 0.26, 0.6], [H + 0.08, -0.12], [H - 0.7, -0.5], [H - 2.2, -0.72], [H * 0.5, -0.88], [0.8, -1.0], [-0.15, -1.04]];
  if (opts.faceZ) {
    // follow the real cliff surface: stay in front of its most protruding point across the fall's width
    const fz = (y) => { let m = Infinity; for (let k = -2; k <= 2; k++) m = Math.min(m, opts.faceZ(x + k * W * 0.25, bot + y)); return m - z; };
    const lip = fz(H - 0.15);
    prof = [[H + 0.3, lip + 1.6], [H + 0.26, lip + 0.6], [H + 0.08, lip - 0.12]];
    for (const y of [H - 0.7, H - 2.2, H * 0.62, H * 0.38, H * 0.18, 0.8, -0.15]) {
      const want = fz(Math.max(y, 0.4)) - 0.45 - 0.5 * (1 - y / H);
      prof.push([y, Math.min(want, prof[prof.length - 1][1] + 0.05)]);
    }
  }
  const wfn = (v) => W * (0.9 + 0.18 * v);
  const segV = Math.max(40, Math.round(H * 3));
  const back = ribbonGeo(prof, wfn, segV, 24, 0.06, 0.2);
  const sheets = [];
  const mk = (geo, mode, speed, sd, layer) => {
    const m = new THREE.Mesh(geo, fallMat({ mode, speed, len: back.len, w: W, seed: sd }));
    m.layers.set(layer); m.userData.line = 0; m.castShadow = false; m.receiveShadow = false;
    m.renderOrder = mode === 1 ? 2 : 0;
    root.add(m); sheets.push(m);
    return m;
  };
  mk(back.g, 0, 5.2, seed, 2);
  mk(ribbonGeo(prof, (v) => wfn(v) * 0.86, segV, 20, -0.1, 0.28).g, 1, 6.6, seed + 7.7, 1);
  mk(ribbonGeo(prof, (v) => wfn(v) * 0.6, segV, 14, -0.2, 0.32).g, 1, 8.0, seed + 15.1, 1);
  const M = MAT();
  const imp = new V3(0, 0, prof[prof.length - 1][1] - 0.01);
  // foam ring: inked white puffs churning around the impact
  const puffG = blobGeo({ lobes: 6, amp: 0.14, flat: 0.62, pillow: 0.7, segU: 28, segV: 10, seed: 41 });
  const NP = 30, ring = inst(puffG, M.foam, NP, { line: 0.035, dynamic: true, cast: false });
  const pp = [];
  for (let i = 0; i < NP; i++) pp.push({ a: (i / NP) * TAU + r() * 0.2, rr: 0.8 + r() * 0.35, s: 0.28 + r() * 0.3, ph: r() * TAU, sp: (r() < 0.5 ? -1 : 1) * (0.15 + r() * 0.2), roll: r() * TAU });
  root.add(ring);
  // inner churn: puffs boiling up out of the impact
  const NC = 12, churn = inst(puffG, M.foam, NC, { line: 0.03, dynamic: true, cast: false });
  const cp = [];
  for (let i = 0; i < NC; i++) cp.push({ a: r() * TAU, rr: r() * 0.7, s: 0.22 + r() * 0.25, ph: i / NC + r() * 0.05, roll: r() * TAU });
  root.add(churn);
  // splash curls
  const NK = 9, curls = inst(curlGeo(), M.foam, NK, { line: 0.018, dynamic: true, cast: false });
  const kp = [];
  for (let i = 0; i < NK; i++) kp.push({ a: Math.PI * 0.08 + (i / NK) * Math.PI * 0.84 + (r() - 0.5) * 0.2 + Math.PI, s: 1.2 + r() * 0.8, ph: r(), per: 1.3 + r() * 0.5 });
  root.add(curls);
  // mist
  const NM = 26;
  const quad = new THREE.PlaneGeometry(1, 1);
  const mist = new THREE.InstancedMesh(quad, mistMat(), NM);
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(NM), 1);
  mist.geometry = quad.clone(); mist.geometry.setAttribute('aA', aA);
  mist.layers.set(1); mist.frustumCulled = false; mist.renderOrder = 3;
  const mp = [];
  for (let i = 0; i < NM; i++) mp.push({ a: Math.PI * (1.05 + 0.9 * r()), ph: r(), per: 2.8 + r() * 1.6, s: 0.6 + r() * 0.7, up: 1.2 + r() * 2.4, out: 0.8 + r() * 1.8 });
  root.add(mist);
  const nrm = new V3();
  return {
    root, impact: imp.clone().add(root.position), height: H,
    update(t) {
      for (const m of sheets) m.material.uniforms.uT.value = t;
      for (let i = 0; i < NP; i++) {
        const p = pp[i], a = p.a + p.sp * t;
        const bx = Math.cos(a) * p.rr * W * 0.55, bz = Math.sin(a) * p.rr * 0.95;
        const sc = p.s * (0.82 + 0.22 * Math.sin(4.1 * t + p.ph));
        nrm.set(Math.cos(a), 0.9, Math.sin(a));
        ring.setMatrixAt(i, trs(_p.set(imp.x + bx, 0.06 + 0.07 * Math.sin(3.3 * t + p.ph), imp.z + bz), nrm, p.roll + t * 0.4, sc));
      }
      ring.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NC; i++) {
        const p = cp[i], u = ((t * 0.9 + p.ph) % 1 + 1) % 1;
        const sc = p.s * Math.sin(Math.PI * u) ** 0.7;
        nrm.set(Math.cos(p.a), 1.2, Math.sin(p.a));
        churn.setMatrixAt(i, trs(_p.set(imp.x + Math.cos(p.a) * p.rr * W * 0.4, 0.05 + u * 0.75, imp.z + Math.sin(p.a) * p.rr * 0.5), nrm, p.roll + u, Math.max(sc, 1e-4)));
      }
      churn.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NK; i++) {
        const p = kp[i], u = ((t / p.per + p.ph) % 1 + 1) % 1;
        const rad = (0.95 + 0.6 * u) * W * 0.45;
        const dx = Math.cos(p.a), dz = Math.sin(p.a);
        const sc = Math.max(p.s * Math.pow(Math.sin(Math.PI * u), 0.6) * (0.6 + 0.6 * u), 1e-4);
        // curl plane: local X → outward, Y → up
        _m.makeBasis(_p.set(dx, 0, dz), UP, new V3(-dz, 0, dx));
        _m.scale(_s.setScalar(sc));
        _m.setPosition(imp.x + dx * rad, 0.02 + u * 0.35, imp.z + dz * rad * 0.7);
        curls.setMatrixAt(i, _m);
      }
      curls.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NM; i++) {
        const p = mp[i], u = ((t / p.per + p.ph) % 1 + 1) % 1;
        const rad = 0.6 + p.out * u;
        const s = p.s * (0.7 + 1.1 * u);
        _m.compose(_p.set(imp.x + Math.cos(p.a) * rad * 1.2, 0.3 + p.up * u, imp.z + Math.sin(p.a) * rad * 0.6), _q.identity(), _s.setScalar(s));
        mist.setMatrixAt(i, _m);
        aA.array[i] = Math.pow(Math.sin(Math.PI * u), 1.3) * 0.42;
      }
      mist.instanceMatrix.needsUpdate = true; aA.needsUpdate = true;
    },
  };
}

// lobed rim of the pool (shared by geometry, shader and rock ring)
const poolRim = (th, R, ph) => R * (1 + 0.07 * Math.sin(3 * th + ph) + 0.045 * Math.sin(5 * th + ph * 1.7));
// pool(opts) → { root, update(t) } — a small rock-ringed plunge pool. root at the pool centre, water level.
//  opts: pos [x, y, z] (default under the falls: (7.5, 6.03, 61.7)), radius (2.9), impact [x, z] local
//  (where the falls land; default [0, 1.3] toward the cliff), rocks (true), avoid(x, z) for rock spots (world).
export function pool(opts = {}) {
  const F = L.cliff.falls;
  const pos = opts.pos ?? [F.x, L.cliff.y0 + 0.03, L.cliff.z - 2.35];
  const R = opts.radius ?? 2.9, ph = opts.seed ?? 1.3, imp = opts.impact ?? [0, 1.3];
  const root = new THREE.Group();
  root.name = 'pool';
  root.position.set(...pos);
  const g = gridGeo(10, 72, (i, j) => { const th = (TAU * j) / 72, rr = poolRim(th, R, ph) * (i / 10); return [rr * Math.cos(th), 0, rr * Math.sin(th)]; }, { poles: [0] });
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 }, uR: { value: R }, uPh: { value: ph }, uImp: { value: new THREE.Vector2(...imp) },
      uBase: wcol(0x4c859f), uDeep: wcol(0x3d6f88), uLite: wcol(0x77aec4), uFoam: wcol(0xf2f5f3), uInk: wcol(0x0c161c),
      uSunCol: LIGHT.uSunCol, uDesat: LIGHT.uDesat,
    },
    vertexShader: VS_UV,
    fragmentShader: /* glsl */ `
      uniform float uT, uR, uPh, uDesat; uniform vec2 uImp;
      uniform vec3 uBase, uDeep, uLite, uFoam, uInk, uSunCol;
      varying vec2 vUv; varying vec3 vP;
      ${GLSL_N}
      void main() {
        vec2 p = vP.xz;
        float r = length(p), th = atan(p.y, p.x);
        float rim = uR * (1.0 + 0.07 * sin(3.0 * th + uPh) + 0.045 * sin(5.0 * th + uPh * 1.7));
        float d = rim - r;
        vec3 c = uBase;
        c = mix(c, uDeep, step(0.56, fbm(p * 0.7 + 3.0)) * step(0.5, d));
        c = mix(c, uLite, step(0.72, fbm(vec2(p.x * 0.8, p.y * 2.4) + uT * 0.05)) * 0.8);
        vec2 q = p - uImp;
        float ri = length(q), ai = atan(q.y, q.x);
        float foam = 0.0;
        for (int k = 0; k < 3; k++) {
          float fk = float(k);
          float cyc = uT * 0.42 + fk / 3.0;
          float phs = fract(cyc);
          float rr = 0.9 + phs * uR * 1.15;
          float wv = (vn(vec2(ai * 3.0, fk * 7.0 + floor(cyc) * 3.1)) - 0.5) * 0.25;
          float ringL = smoothstep(0.07, 0.0, abs(ri - rr - wv)) * (1.0 - phs);
          foam = max(foam, ringL * step(0.32, vn(vec2(ai * 5.0 + fk, floor(cyc)))));
        }
        float sw = vn(vec2(ri * 3.2 - uT * 2.2, ai * 2.0 + uT * 0.5));
        foam = max(foam, step(0.48, sw) * smoothstep(1.35, 0.95, ri));
        foam = max(foam, smoothstep(0.75, 0.55, ri));
        float bl = smoothstep(0.045, 0.0, abs(d - 0.24 - 0.05 * sin(th * 9.0 + uT * 1.4)));
        foam = max(foam, bl * step(0.3, vn(vec2(th * 8.0, 2.0))));
        c = mix(c, uFoam, foam);
        c = mix(c, uInk, smoothstep(0.07, 0.025, d));
        gl_FragColor = vec4(finishCol(c, uSunCol, uDesat), 1.0);
      }`,
  });
  const water = new THREE.Mesh(g, mat);
  water.layers.set(2); water.userData.line = 0; water.receiveShadow = false;
  root.add(water);
  if (opts.rocks !== false) {
    const r = rng(17), pts = [];
    const avoid = opts.avoid ?? (() => false);
    for (let i = 0; i < 18; i++) {
      const th = (i / 18) * TAU + (r() - 0.5) * 0.2;
      const s = 0.45 + r() * 0.65;
      const rr = poolRim(th, R, ph) + s * 0.22;
      const px = Math.cos(th) * rr, pz = Math.sin(th) * rr;
      if (pz > R * 0.55 && Math.abs(px) < R * 0.7) continue; // the falls' side stays open
      if (avoid(px + pos[0], pz + pos[2])) continue;
      pts.push([px, -0.18 * s, pz, s, r() * TAU]);
    }
    root.add(rocks(pts));
  }
  return { root, update(t) { mat.uniforms.uT.value = t; } };
}

// river(opts) → { root, update(t), zAt(x) } — the gorge-floor river running along X.
//  opts: x0, x1 (−48 … 48, the terrain's gorge walls), z (gorge middle, 48), y (gorge floorY + 0.3), width (3.6),
//  amp (0.7 m meander), speed (+2.4 m/s toward +X), stones (mid-stream rocks with foam collars, 6),
//  banks (painted shingle strips + bank rocks, true), bankWidth (1.4).
//  root at the world origin; the water is a layer-2 ribbon painted with white foam lines parallel to the banks.
export function river(opts = {}) {
  const x0 = opts.x0 ?? -48, x1 = opts.x1 ?? 48, zc = opts.z ?? (L.gorge.z0 + L.gorge.z1) / 2;
  const y = opts.y ?? L.gorge.floorY + 0.3, W = opts.width ?? 3.6, amp = opts.amp ?? 0.7, ph = opts.seed ?? 0.7;
  const zAt = (x) => zc + amp * Math.sin(x * 0.085 + ph) + amp * 0.4 * Math.sin(x * 0.21 + ph * 2.3);
  const wAt = (x) => W * (1 + 0.12 * Math.sin(x * 0.13 + ph * 3.1));
  const root = new THREE.Group();
  root.name = 'river';
  const segX = Math.ceil((x1 - x0) / 0.5), segU = 16;
  const P = [], UV = [], I = [];
  for (let i = 0; i <= segX; i++) {
    const x = lerp(x0, x1, i / segX), zz = zAt(x), w = wAt(x);
    const dzdx = (zAt(x + 0.05) - zAt(x - 0.05)) / 0.1, nl = Math.hypot(1, dzdx), nx = -dzdx / nl, nz = 1 / nl;
    for (let j = 0; j <= segU; j++) { const v = j / segU, o = (v - 0.5) * w; P.push(x + nx * o, y, zz + nz * o); UV.push(x - x0, v); }
  }
  for (let i = 0; i < segX; i++) for (let j = 0; j < segU; j++) { const a = i * (segU + 1) + j, b = a + 1, c = a + segU + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const r = rng(29);
  const stones = [];
  for (let i = 0; i < (opts.stones ?? 6); i++) { const sx = lerp(x0 + 6, x1 - 6, (i + 0.5) / (opts.stones ?? 6)) + (r() - 0.5) * 4; stones.push(new THREE.Vector3(sx, zAt(sx) + (r() - 0.5) * W * 0.5, 0.35 + r() * 0.4)); }
  while (stones.length < 8) stones.push(new THREE.Vector3(1e5, 1e5, 0));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 }, uSpeed: { value: opts.speed ?? 2.4 }, uW: { value: W }, uX0: { value: x0 }, uRocks: { value: stones },
      uBase: wcol(0x4c859f), uDeep: wcol(0x3b6c85), uLite: wcol(0x6ea6bd), uFoam: wcol(0xf1f4f2), uInk: wcol(0x0c161c),
      uSunCol: LIGHT.uSunCol, uDesat: LIGHT.uDesat,
    },
    vertexShader: VS_UV,
    fragmentShader: /* glsl */ `
      uniform float uT, uSpeed, uW, uX0, uDesat; uniform vec3 uRocks[8];
      uniform vec3 uBase, uDeep, uLite, uFoam, uInk, uSunCol;
      varying vec2 vUv; varying vec3 vP;
      ${GLSL_N}
      void main() {
        float s = vUv.x, v = vUv.y, fl = s - uT * uSpeed;
        float m = (v - 0.5) * uW;                 // metres from the centre line
        float e = (0.5 - abs(v - 0.5)) * uW;      // metres to the nearer bank
        vec3 c = uBase;
        // painted deep channel (hard wobbly edge) and long lighter glints stretched along the flow
        float ch = abs(m + (vn(vec2(s * 0.07, 1.0)) - 0.5) * uW * 0.45);
        c = mix(c, uDeep, step(ch, uW * 0.17 + (vn(vec2(s * 0.25, 4.0)) - 0.5) * 0.5));
        float gl = fbm(vec2(fl * 0.18, m * 1.6 + 2.0));
        c = mix(c, uLite, step(0.66, gl) * 0.9);
        float foam = 0.0;
        // bank lines: a broken, swelling line hugging each bank, a fainter second one further out
        float side = sign(m);
        float w1 = (vn(vec2(fl * 0.35, 2.0 + side)) - 0.5) * 0.22;
        float th1 = 0.012 + 0.035 * vn(vec2(fl * 0.6, 5.0 + side));
        foam = max(foam, smoothstep(th1, th1 * 0.4, abs(e - 0.24 - w1)) * step(0.22, vn(vec2(fl * 0.5, 7.0 + side))));
        float w2 = (vn(vec2(fl * 0.25, 12.0 + side)) - 0.5) * 0.3;
        foam = max(foam, smoothstep(0.025, 0.008, abs(e - 0.62 - w2)) * step(0.5, vn(vec2(fl * 0.33, 9.0 + side))));
        // brush strokes in the stream: tapered dashes that ride the current, parallel to the banks
        for (int k = 0; k < 7; k++) {
          float fk = float(k);
          float lv = (-0.36 + fk * 0.12 + (h21(vec2(fk, 3.0)) - 0.5) * 0.06) * uW;
          float per = 2.4 + 2.2 * h21(vec2(fk, 7.0));
          float q = (fl + h21(vec2(fk, 1.0)) * 9.0) / per;
          float cell = floor(q), f = fract(q);
          float duty = 0.25 + 0.4 * h21(vec2(cell, fk));
          float on = step(0.3, h21(vec2(cell * 1.7, fk + 4.0)));
          float taper = sin(3.14159 * clamp(f / duty, 0.0, 1.0)) * step(f, duty);
          float wv = sin(fl * 0.9 + fk * 2.1) * 0.08 + (vn(vec2(fl * 0.4, fk * 3.0)) - 0.5) * 0.25 + (h21(vec2(cell, fk + 9.0)) - 0.5) * 0.2;
          float wd = 0.035 * taper;
          foam = max(foam, smoothstep(wd, wd * 0.35, abs(m - lv - wv)) * on);
        }
        // foam collars + wakes around mid-stream stones
        for (int k = 0; k < 8; k++) {
          vec3 R = uRocks[k];
          vec2 d = vec2(vP.x - R.x, vP.z - R.y);
          float rr = length(d);
          float col = smoothstep(0.08, 0.0, abs(rr - R.z * 1.25 - (vn(vec2(atan(d.y, d.x) * 3.0, uT * 2.0)) - 0.5) * 0.12));
          float wake = smoothstep(0.05, 0.0, abs(abs(d.y) - R.z * (0.9 + 0.25 * max(d.x, 0.0)))) * step(0.0, d.x) * step(d.x, 3.0 + R.z * 4.0) * step(0.45, vn(vec2((d.x - uT * uSpeed) * 0.9, float(k))));
          foam = max(foam, max(col, wake));
        }
        c = mix(c, uFoam, foam);
        c = mix(c, uInk, smoothstep(0.07, 0.025, e));
        gl_FragColor = vec4(finishCol(c, uSunCol, uDesat), 1.0);
      }`,
  });
  const water = new THREE.Mesh(g, mat);
  water.layers.set(2); water.userData.line = 0;
  root.add(water);
  const rp = [];
  for (const s of stones) if (s.x < 1e4) rp.push([s.x, y - 0.2 * s.z, s.y, s.z * 1.6, r() * TAU]);
  if (opts.banks !== false) {
    // painted shingle banks: a wet dark band at the waterline, then dry stone with sandy patches
    const bp = [], bc = [], bi = [];
    const wet = col(0x5f5c49), dry = col(0x8d896e), sand = col(0xa89c76);
    for (const side of [-1, 1]) {
      const base = bp.length / 3;
      for (let i = 0; i <= segX; i++) {
        const x = lerp(x0, x1, i / segX), zz = zAt(x), w = wAt(x);
        const dzdx = (zAt(x + 0.05) - zAt(x - 0.05)) / 0.1, nl = Math.hypot(1, dzdx), nx = -dzdx / nl, nz = 1 / nl;
        const bw = (opts.bankWidth ?? 1.4) * (0.35 + 0.8 * n2(x * 0.15, side * 3 + 1) + 0.45 * n2(x * 0.6, side * 7 + 2));
        const offs = [-0.03, 0.28 + 0.1 * n2(x * 0.8, side), 0.34 + 0.1 * n2(x * 0.8, side), bw * 0.65, bw];
        offs.forEach((o, j) => {
          const oo = side * (w * 0.5 + o);
          bp.push(x + nx * oo, y - 0.02 + 0.08 * clamp(o / bw), zz + nz * oo);
          const cc = j <= 1 ? wet : n2(x * 0.6, j + side * 5) > 0.58 ? sand : dry;
          bc.push(cc.r, cc.g, cc.b);
        });
      }
      for (let i = 0; i < segX; i++) for (let j = 0; j < 4; j++) { const a = base + i * 5 + j, b = a + 1, c = a + 5, d = c + 1; bi.push(a, c, b, b, c, d); }
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
    bg.setIndex(bi);
    bg.computeVertexNormals();
    const bank = new THREE.Mesh(bg, Ink(0xffffff, { vertexColors: true, tex: 'dirt', texAmt: 0.3, texScale: 4, texCol: 0x3a372c, side: THREE.DoubleSide, rag: 0.3 }));
    bank.layers.set(2); bank.userData.line = 0; bank.receiveShadow = true;
    root.add(bank);
    for (let x = x0 + 1; x < x1; x += 1.8 + r() * 2.5) for (const side of [-1, 1]) {
      if (r() < 0.35) continue;
      const w = wAt(x), zz = zAt(x) + side * (w * 0.5 + 0.15 + r() * 0.4);
      rp.push([x + (r() - 0.5), y - 0.12, zz, 0.35 + r() * 0.6, r() * TAU]);
    }
  }
  root.add(rocks(rp));
  return { root, zAt, update(t) { mat.uniforms.uT.value = t; } };
}

// ============================================================ the Bloom
const BLOOM_PAL = [[0xe0676d, 3], [0xdf6d82, 3], [0xcc696d, 2], [0xcd8597, 2], [0xb48284, 1], [0xf3a1a8, 1.2], [0xefeeec, 0.8]];
// bloomBurst(opts) → { root, update(t, t0, center, radius) }
//  After t0 a wave runs out from center ([x, y, z]) across `radius` metres of ground (speed opts.speed or
//  radius/1.6): watercolour flowers spring up on stems with an overshoot, painted petal splats pop onto the
//  ground, and petal blobs burst up from the wave front, flutter and drift down. Before t0 it is hidden.
//  opts: heightAt(x, z), avoid(x, z) (no flower there), flowers (1000), splats (600), petals (500), seed, wind [x, z].
//  Pair with forest.update(t, wind, { t0, center, radius }) / tree.update(t, wind, flash) for the pink tree flash.
export function bloomBurst(opts = {}) {
  const r = rng(opts.seed ?? 91);
  const heightAt = opts.heightAt ?? (() => 0), avoid = opts.avoid ?? (() => false);
  const NF = opts.flowers ?? 1300, NS = opts.splats ?? 500, NPt = opts.petals ?? 900;
  const wind = opts.wind ?? [0.5, 0.15];
  const M = MAT();
  const root = new THREE.Group();
  root.name = 'bloom';
  const head = flowerGeo({ petals: 5, cup: 0.32, notch: 0.16, segR: 4, segA: 30 });
  const stemG = new THREE.CylinderGeometry(0.006, 0.01, 1, 6, 2, true); stemG.translate(0, 0.5, 0);
  const splatG = discGeo({ lobes: 7, amp: 0.22, segA: 28, segR: 6, dome: 0.02, seed: 8, rimPow: 8 });
  const pet = petalGeo();
  const fl = inst(head, M.bloom, NF, { line: 0.012, dynamic: true, cast: false });
  const st = inst(stemG, M.leaf, NF, { line: 0.006, dynamic: true, cast: false });
  const sp = inst(splatG, M.splat, NS, { line: 0, dynamic: true, cast: false, layer: 2 });
  const pt = inst(pet, M.bloom, NPt, { line: 0, dynamic: true, cast: false, layer: 1 });
  root.add(sp, st, fl, pt);
  const F = [], S = [], P = [];
  for (let i = 0; i < NF; i++) F.push({ a: r() * TAU, u: Math.sqrt(r()), j: r(), s: 0.12 + r() * 0.13, hh: 0.16 + r() * 0.34, tilt: (r() - 0.5) * 1.1, yaw: r() * TAU, c: pick(r, BLOOM_PAL) });
  for (let i = 0; i < NS; i++) S.push({ a: r() * TAU, u: Math.sqrt(r()), j: r(), s: 0.1 + r() * 0.24, yaw: r() * TAU, c: pick(r, BLOOM_PAL) });
  for (let i = 0; i < NPt; i++) P.push({ a: r() * TAU, u: Math.pow(r(), 0.7), j: r(), s: 0.08 + r() * 0.09, vh: 1.2 + r() * 3.5, vy: 3 + r() * 5, life: 3 + r() * 2.5, w: [r() * 6, r() * 6, r() * 6], ph: r() * TAU, c: pick(r, BLOOM_PAL) });
  F.forEach((f, i) => fl.setColorAt(i, f.c));
  S.forEach((f, i) => sp.setColorAt(i, f.c));
  P.forEach((f, i) => pt.setColorAt(i, f.c));
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const n = new V3(), q2 = new THREE.Quaternion();
  return {
    root,
    update(t, t0, center, radius) {
      const tau = t - t0;
      root.visible = tau > 0;
      if (!root.visible) return;
      const cx = center.x ?? center[0], cz = center.z ?? center[2];
      const speed = opts.speed ?? radius / 1.6;
      F.forEach((f, i) => {
        const d = f.u * radius, x = cx + Math.cos(f.a) * d, z = cz + Math.sin(f.a) * d;
        const ti = tau - d / speed - f.j * 0.25;
        if (ti <= 0 || avoid(x, z)) { fl.setMatrixAt(i, ZERO); st.setMatrixAt(i, ZERO); return; }
        const k = spring(ti, 5, 13), y = heightAt(x, z);
        const hh = f.hh * Math.max(k, 0.001);
        _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_s.set(Math.cos(f.yaw), 0, Math.sin(f.yaw)), f.tilt * 0.3), _s.set(1, hh, 1));
        st.setMatrixAt(i, _m);
        n.set(Math.cos(f.yaw) * f.tilt, 1, Math.sin(f.yaw) * f.tilt).normalize();
        q2.setFromUnitVectors(UP, n);
        _q.setFromAxisAngle(UP, f.yaw + ti * 0.4 * Math.exp(-ti));
        _m.compose(_p.set(x + Math.cos(f.yaw) * f.tilt * 0.3 * hh, y + hh, z + Math.sin(f.yaw) * f.tilt * 0.3 * hh), q2.multiply(_q), _s.setScalar(f.s * Math.max(k, 0)));
        fl.setMatrixAt(i, _m);
      });
      S.forEach((f, i) => {
        const d = f.u * radius, x = cx + Math.cos(f.a) * d, z = cz + Math.sin(f.a) * d;
        const ti = tau - d / speed - f.j * 0.15;
        if (ti <= 0) { sp.setMatrixAt(i, ZERO); return; }
        const k = spring(ti, 6, 10);
        _m.compose(_p.set(x, heightAt(x, z) + 0.012 + i * 0.00002, z), _q.setFromAxisAngle(UP, f.yaw), _s.set(f.s * k, 1, f.s * k));
        sp.setMatrixAt(i, _m);
      });
      P.forEach((f, i) => {
        const d = f.u * radius, ti = tau - d / speed - f.j * 0.2;
        if (ti <= 0 || ti > f.life) { pt.setMatrixAt(i, ZERO); return; }
        // drag-limited ballistic flight: up and outward, then a slow fluttering fall downwind
        const kd = 2.2, g = 1.6, e = (1 - Math.exp(-kd * ti)) / kd;
        const ox = Math.cos(f.a), oz = Math.sin(f.a);
        const hor = f.vh * e;
        const x = cx + ox * (d + hor) + wind[0] * ti + Math.sin(ti * 2.6 + f.ph) * 0.15;
        const z = cz + oz * (d + hor) + wind[1] * ti + Math.cos(ti * 2.1 + f.ph) * 0.15;
        const gy = heightAt(x, z);
        const y = Math.max(gy + 0.02, gy + (f.vy + g / kd) * e - (g / kd) * ti);
        const fade = Math.min(1, ti * 8) * Math.min(1, (f.life - ti) * 2.5);
        _q.setFromEuler(_e.set(f.w[0] * ti + f.ph, f.w[1] * ti, f.w[2] * ti));
        _m.compose(_p.set(x, y, z), _q, _s.setScalar(f.s * fade));
        pt.setMatrixAt(i, _m);
      });
      for (const m of [fl, st, sp, pt]) m.instanceMatrix.needsUpdate = true;
    },
  };
}

// petals(opts) → { root, update(t) } — drifting sakura petals in a box (instanced, layer 1: colour only).
//  opts: center [x, y, z], size [sx, sy, sz] (12, 6, 12), count (300), wind [x, z] m/s ([0.7, 0.25]), fall (0.45 m/s), seed.
//  Positions wrap inside the box (pure function of t); petals shrink to nothing near the box faces.
export function petals(opts = {}) {
  const r = rng(opts.seed ?? 5);
  const C = opts.center ?? [0, 3, 0], S = opts.size ?? [12, 6, 12], N = opts.count ?? 300;
  const wind = opts.wind ?? [0.7, 0.25], fall = opts.fall ?? 0.45;
  const pal = [[0xf5b8bd, 3], [0xe48389, 2], [0xf5909a, 2], [0xf7d2d2, 1.5], [0xefeeec, 0.6]];
  const m = inst(petalGeo(), MAT().bloom, N, { line: 0, dynamic: true, cast: false, layer: 1 });
  const D = [];
  for (let i = 0; i < N; i++) { D.push({ p: [r(), r(), r()], s: 0.035 + r() * 0.025, sp: 0.7 + r() * 0.6, w: [1 + r() * 3, 1 + r() * 3, 1 + r() * 3], ph: r() * TAU }); m.setColorAt(i, pick(r, pal)); }
  const root = new THREE.Group();
  root.name = 'petals';
  root.add(m);
  const wrap = (v) => ((v % 1) + 1) % 1;
  return {
    root,
    update(t) {
      D.forEach((d, i) => {
        const fx = wrap(d.p[0] + (wind[0] * t * d.sp + Math.sin(t * 1.3 + d.ph) * 0.25) / S[0]);
        const fy = wrap(d.p[1] - (fall * t * d.sp + Math.sin(t * 2.1 + d.ph) * 0.12) / S[1]);
        const fz = wrap(d.p[2] + (wind[1] * t * d.sp + Math.cos(t * 1.1 + d.ph) * 0.25) / S[2]);
        const edge = Math.min(fx, 1 - fx, fy, 1 - fy, fz, 1 - fz);
        const sc = d.s * smooth(0, 0.06, edge);
        _q.setFromEuler(_e.set(d.w[0] * t + d.ph, d.w[1] * t, d.w[2] * t + d.ph * 0.5));
        _m.compose(_p.set(C[0] + (fx - 0.5) * S[0], C[1] + (fy - 0.5) * S[1], C[2] + (fz - 0.5) * S[2]), _q, _s.setScalar(Math.max(sc, 1e-5)));
        m.setMatrixAt(i, _m);
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}
