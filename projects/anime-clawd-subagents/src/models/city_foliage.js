// Anime foliage. A tree is a few big masses split into clumps; each clump is a cloud of
// camera-facing cards that carry a painted leaf-cluster sprite (alpha-tested, alpha-to-coverage).
// Lighting reads the MASS: the normal comes from the clump/tree centre (or a rounded box for
// hedges), bent per leaf by a normal painted into the sprite, so the cel terminator breaks
// along leaf shapes instead of a smooth sphere. Interior cards go deep blue-green (the gaps
// where branches show), sunlit tops go yellow-green, backlit silhouettes glow.
// Cards live on layer 1, so the outline/depth pass never sees their quads.
import * as THREE from 'three';
import { rng } from '../kit.js';
import { Cel } from '../cel.js';
import { Builder, GLSL_HAZE } from './city_common.js';

const ATLAS = 1024, CELL = 512;
// atlas cells: 0 broadleaf small (zelkova/hedge), 1 broadleaf big (camphor/cherry), 2 cypress sprays, 3 fine (clipped hedge / far groves)
let leafTex = null;
function leafAtlas() {
  if (leafTex) return leafTex;
  const ca = document.createElement('canvas'); ca.width = ca.height = ATLAS;
  const cd = document.createElement('canvas'); cd.width = cd.height = ATLAS;
  const ga = ca.getContext('2d'), gd = cd.getContext('2d');
  ga.fillStyle = '#000'; ga.fillRect(0, 0, ATLAS, ATLAS);
  gd.fillStyle = 'rgb(128,128,128)'; gd.fillRect(0, 0, ATLAS, ATLAS);
  const R = rng(5);
  const leafPath = (g, x, y, ang, len, wid) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    const P = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    g.beginPath();
    g.moveTo(...P(-len * 0.5, 0));
    g.quadraticCurveTo(...P(-len * 0.1, wid), ...P(len * 0.5, 0));
    g.quadraticCurveTo(...P(-len * 0.1, -wid), ...P(-len * 0.5, 0));
    g.fill();
  };
  const sprite = (cell, o) => {
    const ox = (cell % 2) * CELL + CELL / 2, oy = Math.floor(cell / 2) * CELL + CELL / 2;
    const rad = CELL * 0.4;
    const leaves = [];
    for (let i = 0; i < o.n; i++) {
      // denser toward the middle; the rim leaves point outward and make the scalloped edge
      const r = Math.pow(R(), o.pow ?? 0.62) * rad;
      const a = R() * Math.PI * 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      const rr = r / rad;
      const z = Math.sqrt(Math.max(0, 1 - rr * rr)) * (0.55 + R() * 0.45);
      const out = Math.atan2(y, x);
      const ang = rr > 0.45 ? out + (R() - 0.5) * 1.1 : R() * Math.PI * 2;
      const len = o.len * CELL * (0.75 + R() * 0.5) * (1 - 0.25 * rr);
      // per-leaf facet normal: the sprite is a little sphere of leaves, each leaf tilted at random
      let nx = x / rad + (R() - 0.5) * o.jit, ny = y / rad + (R() - 0.5) * o.jit;
      const l = Math.hypot(nx, ny); if (l > 0.95) { nx *= 0.95 / l; ny *= 0.95 / l; }
      leaves.push({ x, y, z, ang, len, nx, ny, b: R() });
    }
    leaves.sort((p, q) => p.z - q.z);
    for (const L of leaves) {
      const px = ox + L.x, py = oy - L.y;
      ga.fillStyle = '#fff';
      gd.fillStyle = `rgb(${Math.round(128 + 127 * L.nx)},${Math.round(128 + 127 * L.ny)},${Math.round(40 + 215 * L.b)})`;
      if (o.kind === 'spray') {
        // cypress: flat fans of tiny scales along forked twigs
        for (const g of [ga, gd]) {
          const c = Math.cos(L.ang), s = Math.sin(L.ang);
          for (let k = 0; k < 7; k++) {
            const u = (k / 6 - 0.5) * L.len * 1.6;
            const sx = px + c * u, sy = py - s * u;
            const w = L.len * 0.22 * (1 - Math.abs(k / 6 - 0.5));
            g.beginPath(); g.ellipse(sx, sy, w * 1.25, w * 0.75, -L.ang, 0, Math.PI * 2); g.fill();
            if (k % 2 === 0) { g.beginPath(); g.ellipse(sx - s * w * 1.4, sy - c * w * 1.4, w * 0.7, w * 0.5, -L.ang + 0.7, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(sx + s * w * 1.4, sy + c * w * 1.4, w * 0.7, w * 0.5, -L.ang - 0.7, 0, Math.PI * 2); g.fill(); }
          }
        }
      } else {
        leafPath(ga, px, py, -L.ang, L.len, L.len * o.wid);
        leafPath(gd, px, py, -L.ang, L.len, L.len * o.wid);
        // a sprig: a couple of extra leaves on the rim give the silhouette its twiggy break-up
        if (o.sprig && Math.hypot(L.x, L.y) > rad * 0.7 && R() < 0.5) {
          const a2 = -L.ang + (R() - 0.5) * 1.2, d2 = L.len * 0.8;
          const sx = px + Math.cos(-L.ang) * d2 * 0.6, sy = py + Math.sin(-L.ang) * d2 * 0.6;
          leafPath(ga, sx, sy, a2, L.len * 0.8, L.len * 0.8 * o.wid);
          leafPath(gd, sx, sy, a2, L.len * 0.8, L.len * 0.8 * o.wid);
        }
      }
    }
  };
  sprite(0, { n: 230, len: 0.09, wid: 0.36, jit: 0.9, sprig: true });
  sprite(1, { n: 120, len: 0.15, wid: 0.42, jit: 0.8, sprig: true, pow: 0.55 });
  sprite(2, { n: 80, len: 0.16, wid: 0.3, jit: 0.7, kind: 'spray', pow: 0.6 });
  sprite(3, { n: 420, len: 0.055, wid: 0.45, jit: 1.0, pow: 0.7 });
  const A = ga.getImageData(0, 0, ATLAS, ATLAS).data, D = gd.getImageData(0, 0, ATLAS, ATLAS).data;
  const out = new Uint8Array(ATLAS * ATLAS * 4);
  for (let i = 0; i < ATLAS * ATLAS; i++) { out[i * 4] = D[i * 4]; out[i * 4 + 1] = D[i * 4 + 1]; out[i * 4 + 2] = D[i * 4 + 2]; out[i * 4 + 3] = A[i * 4]; }
  const t = new THREE.DataTexture(out, ATLAS, ATLAS, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  leafTex = t;
  return t;
}

const VERT = /* glsl */ `
attribute vec4 iPos;   // card centre xyz, size
attribute vec4 iCen;   // clump centre xyz, clump radius
attribute vec4 iTree;  // mass centre xyz, mix toward mass normal
attribute vec4 iExt;   // mass core half-extents xyz (0 = sphere), leaf bend
attribute vec4 iMisc;  // rotation, atlas cell, radial depth 0..1, random
attribute vec4 iCol;   // base colour rgb, shade lift
varying vec2 vUv; varying vec3 vW; varying vec3 vNm; varying vec4 vCol; varying vec4 vMisc; varying vec3 vR; varying vec3 vU; varying float vBend;
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float c = cos(iMisc.x), s = sin(iMisc.x);
  vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iPos.w;
  vec3 w = iPos.xyz + right * q.x + up * q.y;
  vW = w;
  float cell = iMisc.y;
  vUv = (vec2(mod(cell, 2.0), floor(cell / 2.0)) + uv) * 0.5;
  // mass normal at the corner: blend of the clump sphere and the whole mass (rounded box core)
  vec3 nc = normalize(w - iCen.xyz + vec3(0.0, 0.15, 0.0) * iCen.w);
  vec3 core = clamp(w, iTree.xyz - iExt.xyz, iTree.xyz + iExt.xyz);
  vec3 dm = w - core;
  vec3 nt = length(dm) > 1e-3 ? normalize(dm) : vec3(0.0, 1.0, 0.0);
  vNm = normalize(mix(nc, nt, iTree.w));
  vCol = iCol; vMisc = iMisc; vR = right; vU = up; vBend = iExt.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tLeaf;
uniform vec3 uKey, uSun, uSunCol, uSkyCol, uHaze, uGlow, uFlash;
uniform float uRim;
uniform float uNight, uHazeScale, uHazeK, uHazeMax, uLitBoost;
varying vec2 vUv; varying vec3 vW; varying vec3 vNm; varying vec4 vCol; varying vec4 vMisc; varying vec3 vR; varying vec3 vU; varying float vBend;
${GLSL_HAZE}
void main() {
  vec4 tx = texture2D(tLeaf, vUv);
  float a = (tx.a - 0.5) / max(fwidth(tx.a), 1e-4) + 0.5;
  if (a < 0.02) discard;
  vec3 toCam = normalize(cameraPosition - vW);
  float c = cos(vMisc.x), s = sin(vMisc.x);
  vec2 ln = tx.rg * 2.0 - 1.0;
  ln = vec2(c * ln.x - s * ln.y, s * ln.x + c * ln.y);
  vec3 Nl = vR * ln.x + vU * ln.y + toCam * sqrt(max(0.1, 1.0 - dot(ln, ln)));
  vec3 Nm = normalize(vNm);
  vec3 N = normalize(Nm + Nl * vBend);
  // light a touch higher than the real key so crowns read sunlit on top even with a low sun
  vec3 L = normalize(uKey + vec3(0.0, 0.35, 0.0));
  float ndl = dot(N, L) + (tx.b - 0.5) * 0.18;
  float fw = max(fwidth(ndl), 0.02);
  float lit = smoothstep(-fw, fw, ndl - 0.08);
  float hi = smoothstep(-fw, fw, ndl - 0.55);
  vec3 base = vCol.rgb;
  float depth = vMisc.z;                         // 1 = outer shell, 0 = deep inside
  float ao = clamp(0.55 + 0.45 * Nm.y, 0.0, 1.0); // undersides darker
  vec3 shade = base * uSkyCol * (0.62 + vCol.a) * mix(0.72, 1.0, ao);
  shade = mix(vec3(dot(shade, vec3(0.3, 0.59, 0.11))), shade, 1.25);
  vec3 litc = base * uSunCol * (1.12 + uLitBoost) * vec3(1.06, 1.04, 0.86);
  vec3 col = mix(shade, litc, lit);
  col += base * uSunCol * hi * 0.28 * vec3(1.1, 1.1, 0.7);
  // the deep interior: where the branches show
  float deep = smoothstep(0.72, 0.38, depth);
  col = mix(col, base * uSkyCol * 0.26 * vec3(0.8, 0.95, 1.1), deep * 0.85);
  // backlit silhouettes: light through the leaves at the edge of the mass
  float rim = 1.0 - abs(dot(Nm, toCam));
  float back = clamp(dot(-toCam, normalize(uKey)), 0.0, 1.0);
  col += base * uSunCol * uRim * vec3(1.15, 1.2, 0.55) * pow(rim, 3.0) * back * back * 1.1 * (1.0 - deep) * (1.0 - uNight);
  // night: the masses sink to blue-green silhouettes, keeping a little of their moonlit tops
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, mix(vec3(lum), col, 0.55) * vec3(0.62, 0.8, 1.15), uNight * 0.8) * mix(1.0, 0.48, uNight);
  col += base * uFlash * 0.5;
  col = aerial(col, vW, length(vW.xz) * uHazeScale, uHazeK, uHazeMax);
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}`;

// ---------------------------------------------------------------------------------------------
export class Foliage {
  // U: the city uniforms (uKey, uSun, uSunCol, uSkyCol, uHaze, uGlow, uNight, uFlash)
  constructor(U, o = {}) {
    this.U = U;
    this.R = rng(o.seed ?? 21);
    this.cards = []; // flat arrays of 24 floats per card
    this.wood = new Builder();
    this.hazeScale = o.hazeScale ?? 0.1;
    this.lod = o.lod ?? 1; // card density multiplier
    this.cardScale = o.cardScale ?? 1;
  }
  card(px, py, pz, size, C, r, T, mixT, E, bend, rot, cell, depth, col, lift) {
    this.cards.push(px, py, pz, size, C[0], C[1], C[2], r, T[0], T[1], T[2], mixT, E[0], E[1], E[2], bend, rot, cell, depth, this.R(), col[0], col[1], col[2], lift);
  }
  // a clump: a ball (or squashed ball) of cards
  clump(C, r, T, o) {
    const R = this.R;
    const n = Math.max(4, Math.round((o.n ?? 30) * this.lod));
    const sq = o.squash ?? 0.8;
    for (let i = 0; i < n; i++) {
      // fibonacci-ish shell with jitter; a fraction sits deep inside for the dark gaps
      const yk = 1 - 2 * ((i + R() * 0.8) / n), rk = Math.sqrt(Math.max(0, 1 - yk * yk)), th = i * 2.39996 + R() * 0.6;
      const inner = R() < (o.inner ?? 0.22);
      const rad = r * (inner ? 0.25 + R() * 0.35 : 0.68 + R() * 0.3);
      const p = [C[0] + Math.cos(th) * rk * rad, C[1] + yk * rad * sq, C[2] + Math.sin(th) * rk * rad];
      const depth = inner ? 0.2 + R() * 0.3 : 0.75 + R() * 0.25;
      const size = r * (o.cs ?? 0.95) * (0.75 + R() * 0.5) * this.cardScale;
      const tint = 0.9 + R() * 0.2;
      const col = [o.col[0] * tint, o.col[1] * tint, o.col[2] * (0.92 + R() * 0.16)];
      this.card(p[0], p[1], p[2], size, C, r, T, o.mixT ?? 0.45, o.E ?? [0, 0, 0], o.bend ?? 0.7, R() * Math.PI * 2, o.cell ?? 0, depth, col, o.lift ?? 0);
    }
  }
  // tree types (true-scale units, 1 = 5 cm). col: base leaf colour (linear rgb)
  tree(x, y, z, o = {}) {
    const R = this.R, B = this.wood;
    const type = o.type ?? 'zelkova';
    const H = o.h ?? 300;
    const col = o.col ?? [0.16, 0.3, 0.09];
    const bark = o.bark ?? 0x5a4a40;
    B.at(0, 0, 0).color(bark);
    const clumps = [];
    let T, trunkTop, trunkR = H * 0.022;
    if (type === 'cypress') {
      // narrow cone of stacked sprays (hinoki / kaizuka)
      trunkTop = [x, y + H * 0.92, z];
      T = [x, y + H * 0.55, z];
      const nC = o.clumps ? o.clumps + 2 : Math.round(9 + H / 40);
      for (let i = 0; i < nC; i++) {
        const u = i / (nC - 1);
        const hy = y + H * (0.12 + 0.86 * u);
        const rr = H * (0.13 * (1 - u) + 0.045) * (0.85 + R() * 0.3);
        const a = R() * Math.PI * 2, off = rr * 0.55 * (1 - u * 0.5);
        clumps.push({ C: [x + Math.cos(a) * off, hy, z + Math.sin(a) * off], r: rr });
      }
      for (const cl of clumps) this.clump(cl.C, cl.r, T, { col, cell: 2, n: 22, mixT: 0.55, E: [0, H * 0.35, 0], squash: 0.75, cs: 1.0, bend: 0.8 });
      if (o.noWood) return;
      B.cyl([x, y - 5, z], trunkTop, trunkR * 1.1, trunkR * 0.3, 6);
      return;
    }
    // broadleaf: crown ellipsoid (cx, cy, rx, ry), trunk height, limbs to clumps
    const shape = {
      zelkova: { cy: 0.66, rx: 0.44, ry: 0.3, trunk: 0.32, n: [11, 15], rc: [0.12, 0.17], cell: 0, spread: 1 },
      camphor: { cy: 0.58, rx: 0.46, ry: 0.36, trunk: 0.24, n: [13, 18], rc: [0.14, 0.2], cell: 1, spread: 0.8 },
      cherry: { cy: 0.62, rx: 0.58, ry: 0.26, trunk: 0.3, n: [10, 14], rc: [0.13, 0.18], cell: 1, spread: 1.2 },
      maple: { cy: 0.62, rx: 0.4, ry: 0.32, trunk: 0.3, n: [9, 12], rc: [0.12, 0.17], cell: 0, spread: 1 },
    }[type];
    const cx = x, cy = y + H * shape.cy, rx = H * shape.rx * (o.wide ?? 1), ry = H * shape.ry;
    T = [cx, cy, z];
    trunkTop = [x + (R() - 0.5) * H * 0.04, y + H * shape.trunk, z + (R() - 0.5) * H * 0.04];
    const n = o.clumps ?? shape.n[0] + Math.floor(R() * (shape.n[1] - shape.n[0] + 1));
    for (let i = 0; i < n; i++) {
      // upper-weighted points on the crown shell
      const a = (i / n) * Math.PI * 2 + R() * 0.7;
      const el = (R() * 1.25 - 0.3) * (Math.PI / 2);
      const sh = 0.7 + R() * 0.3;
      const C = [cx + Math.cos(a) * Math.cos(el) * rx * sh, cy + Math.sin(el) * ry * sh, z + Math.sin(a) * Math.cos(el) * rx * sh * 0.85];
      clumps.push({ C, r: H * (shape.rc[0] + R() * (shape.rc[1] - shape.rc[0])) });
    }
    // a crown cap so the top reads as one mass
    clumps.push({ C: [cx, cy + ry * 0.55, z], r: H * shape.rc[1] * 1.1 });
    for (const cl of clumps) this.clump(cl.C, cl.r, T, { col, cell: shape.cell, n: 30, mixT: 0.5, E: [rx * 0.35, ry * 0.25, rx * 0.3], squash: 0.78 });
    if (o.noWood) return;
    // trunk + limbs (visible through the gaps)
    B.cyl([x, y - 5, z], trunkTop, trunkR * 1.25, trunkR, 7);
    for (const cl of clumps) {
      if (R() < 0.25) continue;
      const end = [cl.C[0] * 0.75 + cx * 0.25, cl.C[1] - cl.r * 0.2, cl.C[2] * 0.75 + z * 0.25];
      const mid = [(trunkTop[0] + end[0]) / 2 + (R() - 0.5) * H * 0.05, (trunkTop[1] + end[1]) / 2 + H * 0.03, (trunkTop[2] + end[2]) / 2];
      B.cyl(trunkTop, mid, trunkR * 0.62, trunkR * 0.42, 5);
      B.cyl(mid, end, trunkR * 0.42, trunkR * 0.18, 5);
    }
  }
  // a clipped hedge along a line (true scale): a row of overlapping squashed clumps on a box core
  hedge(x0, z0, x1, z1, y, h, w, o = {}) {
    const R = this.R;
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(L / (h * 0.7)));
    const col = o.col ?? [0.13, 0.26, 0.09];
    const T = [(x0 + x1) / 2, y + h * 0.5, (z0 + z1) / 2];
    const ax = (x1 - x0) / L, az = (z1 - z0) / L;
    const E = [Math.abs(ax) * L * 0.5 + Math.abs(az) * w * 0.3, h * 0.25, Math.abs(az) * L * 0.5 + Math.abs(ax) * w * 0.3];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const C = [x0 + (x1 - x0) * u, y + h * 0.55, z0 + (z1 - z0) * u];
      this.clump(C, h * 0.55, T, { col, cell: o.cell ?? 3, n: o.n ?? 22, mixT: 0.75, E, squash: 0.9, cs: 0.85, inner: 0.1, bend: 0.6 });
    }
  }
  // a continuous wooded band: columns of stacked clumps from y0 up to top(x), lit as one long mass
  canopy(x0, x1, z, y0, top, o = {}) {
    const R = this.R, step = o.step ?? 55;
    for (let x = x0; x < x1; x += step * (0.8 + R() * 0.4)) {
      const t = top(x);
      const T = [x, (y0 + t) / 2, z], E = [step * 1.5, (t - y0) * 0.32, 26];
      const col = o.cols ? o.cols[Math.floor(R() * o.cols.length)] : o.col;
      for (let y = y0 + 45; y < t + 10; y += 62) {
        const r = (o.r ?? 50) * (0.85 + R() * 0.35);
        this.clump([x + (R() - 0.5) * 30, Math.min(y, t - r * 0.55), z + (R() - 0.5) * 36], r, T, { col, cell: o.cell ?? 0, n: o.n ?? 22, mixT: 0.6, E, squash: 0.85, inner: 0.14, bend: 0.75 });
      }
    }
  }
  bush(x, y, z, r, o = {}) {
    const R = this.R;
    const col = o.col ?? [0.14, 0.28, 0.09];
    const k = o.k ?? 3;
    for (let i = 0; i < k; i++) {
      const a = R() * Math.PI * 2, d = r * 0.5 * R();
      this.clump([x + Math.cos(a) * d, y + r * 0.7, z + Math.sin(a) * d], r * (0.7 + R() * 0.3), [x, y + r * 0.5, z], { col, cell: o.cell ?? 0, n: o.n ?? 22, mixT: 0.55, squash: 0.8, inner: 0.15 });
    }
  }
  build(parent, o = {}) {
    const U = this.U;
    const N = this.cards.length / 24;
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    g.setAttribute('uv', quad.attributes.uv);
    const data = new Float32Array(this.cards);
    const ib = new THREE.InstancedInterleavedBuffer(data, 24, 1);
    const names = ['iPos', 'iCen', 'iTree', 'iExt', 'iMisc', 'iCol'];
    names.forEach((nm, i) => g.setAttribute(nm, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
    g.instanceCount = N;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tLeaf: { value: leafAtlas() },
        uKey: U.uKey, uSun: U.uSun, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uHaze: U.uHaze, uGlow: U.uGlow, uFlash: U.uFlash, uNight: U.uNight,
        uRim: { value: o.rim ?? 1 }, uHazeScale: { value: this.hazeScale }, uHazeK: { value: o.hazeK ?? 0.00058 }, uHazeMax: { value: o.hazeMax ?? 0.96 },
        uLitBoost: { value: o.litBoost ?? 0 },
      },
      vertexShader: VERT, fragmentShader: FRAG,
      alphaToCoverage: true, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.layers.set(1);
    m.userData.line = 0;
    parent.add(m);
    let w = null;
    if (this.wood.count) {
      w = new THREE.Mesh(this.wood.geometry(), Cel(0xffffff, { vertexColors: true, rim: 0.3, texAmt: 0.06, texScale: 0.05, half: 0.03, shadeAmt: 0.8 }));
      w.userData.line = 0; w.castShadow = false; w.receiveShadow = false;
      parent.add(w);
    }
    return { cards: m, wood: w, count: N };
  }
}
