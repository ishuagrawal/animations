// The mountain: one heightfield for every walkable slope, plus displaced wall strips for the
// vertical faces (the gorge, the waterfall escarpment, the summit's drop to the cloud sea).
// Painted like the game: grass with lighter blotches, a worn dirt path, mossy rock, and on the
// walls watercolour strata with vertical drip stains. Ink comes from post (ridges, wall edges).
import * as THREE from 'three';
import { Ink } from './ink.js';
import { L, PATH } from './layout.js';
import { clamp, lerp, smooth, hash } from './kit.js';

// ---------- noise ----------
function h2(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(h2(xi, zi), h2(xi + 1, zi), u), lerp(h2(xi, zi + 1), h2(xi + 1, zi + 1), u), v);
}
export function fbm(x, z, o = 4) { let a = 0, f = 1, w = 0.5, t = 0; for (let i = 0; i < o; i++) { a += vnoise(x * f, z * f) * w; t += w; f *= 2.03; w *= 0.5; } return a / t; }

// ---------- the path centreline ----------
const curve = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
const PS = [];
for (let i = 0; i <= 2000; i++) PS.push(curve.getPoint(i / 2000));
export const pathCurve = curve;
// path x at a given z (for the walkable stretches; monotone in z except the climb)
export function pathXAt(z) {
  let best = PS[0], bd = 1e9;
  for (const p of PS) { const d = Math.abs(p.z - z); if (d < bd) { bd = d; best = p; } }
  return best.x;
}
const PX = new Float32Array(1400), PY = new Float32Array(1400); // per 0.1 m of z, from z = −10
for (let i = 0; i < 1400; i++) {
  const z = -10 + i * 0.1;
  let bx = 0, by = 0, bd = 1e9;
  for (const p of PS) { const d = Math.abs(p.z - z); if (d < bd && !(p.y > 6.2 && p.y < 23.8)) { bd = d; bx = p.x; by = p.y; } }
  PX[i] = bx; PY[i] = by;
}
const pidx = (z) => clamp(Math.round((z + 10) / 0.1), 0, 1399);
export const pathX = (z) => PX[pidx(z)];

// ---------- the walkable base height along the route (by z) ----------
export function baseY(z) {
  if (z < 6.5) return 0;
  if (z < 41) return 4 * smooth(6.5, 41, z) ** 1.1;
  if (z < 55) return 4.1;
  if (z < 64.25) return lerp(4.1, 6.0, smooth(55, 63.6, z));
  if (z < 70) return 24;
  if (z < 100) return lerp(24, 38, (z - 70) / 30);
  if (z < 116.5) return 38;
  return 38;
}
const GORGE = L.gorge, CLIFF = L.cliff;
export const inGorge = (x, z) => z > GORGE.z0 + 0.5 && z < GORGE.z1 - 0.5;

// ground height (the heightfield): a ridge-top route — a flat worn path, wooded banks either side,
// then the mountainside falling away into the haze (the race runs along the mountain's spine)
export function heightAt(x, z) {
  const px = pathX(z);
  const dx = Math.abs(x - px);
  const y0 = baseY(z);
  const cw = z < 6.5 ? 8.0 : z > 100 ? 9.5 : 2.5;
  const bankH = z < 6.5 ? 1.2 : z > 100 ? 0.5 : 2.2;
  let h = bankH * smooth(cw, cw + 5, dx) * (0.6 + 0.8 * fbm(x * 0.05, z * 0.05));
  h += (fbm(x * 0.09 + 3, z * 0.09) - 0.5) * 2.0 * smooth(cw, cw + 4, dx);
  if (z > 70 && z < 100) h += 1.4 * smooth(1.8, 3.8, dx);
  const edge = z < 6.5 ? 14 : z > 100 ? 13 : 11.5;
  h -= 40 * Math.pow(smooth(edge, edge + 28, dx), 1.3);
  // the trailhead is the spur's southern tip: the land drops away behind it too
  h -= 34 * Math.pow(smooth(-9, -40, z), 1.3);
  const fine = (fbm(x * 0.45, z * 0.45) - 0.5) * 0.14 * smooth(1.0, 2.2, dx);
  let y = y0 + h + fine;
  // the plunge pool's basin under the waterfall
  const fb = Math.hypot((x - CLIFF.falls.x) / 1.15, z - 61.6);
  if (fb < 5.5) y = lerp(5.75 + 0.25 * smooth(2.2, 3.4, fb), y, smooth(3.2, 5.5, fb));
  return y;
}

// ---------- colour field ----------
const C = (h) => new THREE.Color(h);
const GRASS = C(0x5e6d3a), GRASS_DK = C(0x45522a), GRASS_LT = C(0x7f8f48), DIRT = C(0x966634), DIRT_LT = C(0xb08048), MOSS = C(0x59664a), ROCK = C(0x8d896e);
function groundColor(x, z, y, slope, out) {
  const px = pathX(z), dx = Math.abs(x - px);
  const blot = fbm(x * 0.18 + 7, z * 0.18);
  out.copy(GRASS).lerp(GRASS_DK, smooth(0.35, 0.7, fbm(x * 0.05, z * 0.05)) * 0.7);
  out.lerp(GRASS_LT, smooth(0.62, 0.75, blot) * 0.6);
  // worn path (wider at the clearing and the summit)
  const pw = z < 6.5 ? 1.2 : z > 100 ? 1.6 : 1.05;
  let path = 1 - smooth(pw, pw + 0.5 + 0.4 * fbm(x * 0.6, z * 0.6), dx);
  if (z < 6.5) path = Math.max(path, 1 - smooth(3.5, 5.5 + fbm(x * 0.3, z * 0.3) * 2, Math.hypot(x, z - 2)));
  if (z > 100 && z < 116) path = Math.max(path, 1 - smooth(4, 6.5 + fbm(x * 0.3, z * 0.3) * 2, Math.hypot(x, z - 108)));
  out.lerp(DIRT, path * 0.35);
  // steep → mossy rock
  out.lerp(MOSS, smooth(0.45, 0.75, slope) * 0.75);
  out.lerp(ROCK, smooth(0.85, 1.0, slope) * 0.45 * smooth(0.4, 0.7, fbm(x * 0.07, z * 0.07)));
  return out;
}

function heightfield(x0, x1, z0, z1, step, skip) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array((nx + 1) * (nz + 1) * 3);
  const keep = new Uint8Array((nx + 1) * (nz + 1));
  const c = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * step, z = z0 + j * step;
    const y = heightAt(x, z);
    const k = j * (nx + 1) + i;
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    const sx = heightAt(x + 0.5, z) - heightAt(x - 0.5, z), sz = heightAt(x, z + 0.5) - heightAt(x, z - 0.5);
    const slope = clamp(Math.hypot(sx, sz) * 0.8);
    groundColor(x, z, y, slope, c);
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    keep[k] = skip(x, z) ? 0 : 1;
  }
  const idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, cc = a + nx + 1, d = cc + 1;
    if (!(keep[a] && keep[b] && keep[cc] && keep[d])) continue;
    idx.push(a, cc, b, b, cc, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const CLIMB_FLAT = true; // the climbing strip of the escarpment is smoother so climbers can hug it
// wall displacement (always ≥ 0 into the void side, easing to 0 at the top so the face meets the rim)
export function wallD(u, y, top, amp, seed, bias) {
  let d = (fbm(u * 0.15 + seed, y * 0.15) - 0.5) * amp * 2 + (fbm(u * 0.5 + seed, y * 0.9) - 0.5) * amp * 0.5;
  d += Math.sin(y * 0.9 + fbm(u * 0.1, y * 0.1) * 3) * 0.18 * amp;
  d = Math.max(0, d + bias);
  return d * (1 - smooth(top - 2.2, top - 0.05, y)) * (CLIMB_FLAT && seed === 5 ? 0.3 + 0.7 * smooth(1.4, 4.0, Math.abs(u - 0.2)) : 1);
}
// a displaced vertical wall strip: u along `axis` from a0 to a1, v from yTop down to yBot,
// pushed out along `n` by noise; painted strata + drip stains (vertex colour)
function wall({ a0, a1, yTop, yBot, at, axis = 'x', n = 1, step = 0.6, amp = 1.6, seed = 0, notch = null, topFn = null, bias = 1.3 }) {
  const nu = Math.round((a1 - a0) / step), nv = Math.round((yTop - yBot) / (step * 0.8));
  const pos = [], col = [], idx = [];
  const c = new THREE.Color(), STRATA = [C(0x8d896e), C(0x7a7660), C(0x9b9478), C(0x6e6a55)];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = a0 + i * step;
    const top = topFn ? topFn(u) : yTop;
    const y = lerp(top, yBot, j / nv);
    let d = wallD(u, y, top, amp, seed, bias);
    if (notch) d += notch(u, y);
    const off = at + d * n;
    if (axis === 'x') pos.push(u, y, off); else pos.push(off, y, u);
    const band = Math.floor((y + fbm(u * 0.08, y * 0.05) * 6) / 2.2) & 3;
    c.copy(STRATA[band]);
    const drip = smooth(0.55, 0.8, vnoise(u * 2.2, y * 0.08 + seed)) * smooth(top - 6, top, y);
    c.lerp(C(0x4e4d3c), drip * 0.55);
    c.lerp(C(0x59664a), smooth(top - 1.2, top - 0.2, y) * 0.8);
    c.multiplyScalar(0.92 + 0.16 * fbm(u * 0.7, y * 0.7));
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, cc = a + nu + 1, dd = cc + 1;
    if ((axis === 'x') === (n > 0)) idx.push(a, cc, b, b, cc, dd); else idx.push(a, b, cc, b, dd, cc);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// the worn dirt path: a ribbon draped on the ground with ragged painted edges, plus the two clearings
function pathRibbon() {
  const pos = [], idx = [], uv = [];
  const strips = [[-1.5, 41.6], [54.4, 63.4], [64.6, 69.6], [100.3, 116.0]];
  const NW = 14;
  for (const [z0, z1] of strips) {
    const base = pos.length / 3;
    const n = Math.round((z1 - z0) / 0.25);
    for (let j = 0; j <= n; j++) {
      const z = z0 + (z1 - z0) * (j / n);
      const px = pathX(z);
      const hw = (z > 70 && z < 100 ? 1.45 : 1.0) + 0.18 * (fbm(z * 0.35, 3.1) - 0.5) * 2;
      for (let i = 0; i <= NW; i++) {
        const u = i / NW * 2 - 1;
        const edge = Math.abs(u) > 0.85 ? (fbm(z * 1.7 + (u > 0 ? 7 : 0), u * 3) - 0.5) * 0.45 : 0;
        const x = px + u * (hw + edge);
        pos.push(x, heightAt(x, z) + 0.025, z);
        uv.push(u, z);
      }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < NW; i++) {
      const a = base + j * (NW + 1) + i, b = a + 1, c = a + NW + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  // clearings: ragged discs at the trailhead and the summit
  for (const [cx, cz, r] of [[0, 2, 4.6], [0, 108.5, 6.2]]) {
    const base = pos.length / 3;
    const NR = 10, NA = 96;
    pos.push(cx, heightAt(cx, cz) + 0.024, cz); uv.push(0, 0);
    for (let j = 1; j <= NR; j++) for (let i = 0; i < NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      const rr = r * (j / NR) * (j === NR ? 1 + (fbm(Math.cos(a) * 2 + cx, Math.sin(a) * 2 + cz) - 0.5) * 0.5 : 1);
      const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr * 0.85;
      pos.push(x, heightAt(x, z) + 0.024, z); uv.push(j / NR, a);
    }
    for (let i = 0; i < NA; i++) idx.push(base, base + 1 + ((i + 1) % NA), base + 1 + i);
    for (let j = 1; j < NR; j++) for (let i = 0; i < NA; i++) {
      const a = base + 1 + (j - 1) * NA + i, b = base + 1 + (j - 1) * NA + ((i + 1) % NA), c = a + NA, d = b + NA;
      idx.push(a, d, c, a, b, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = Ink(0x9a6a38, { tex: 'dirt', texAmt: 0.22, texScale: 2.2, texCol: 0x6a4424, rag: 0.12, castInk: 0.55, line: 0 });
  mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.layers.set(2);
  return m;
}

// the escarpment's surface z at (x, y) — the same displacement wall() applies (n = −1, seed 5, amp 1.2)
export function cliffFaceZ(x, y) {
  const top = heightAt(x, CLIFF.z + 0.4);
  let d = wallD(x, y, top, 0.9, 5, 0.9);
  const falls = CLIFF.falls;
  d += -Math.min(1.6, 2.2 * Math.exp(-(((x - falls.x) / (falls.w * 0.7)) ** 2))) * smooth(5, 9, y);
  return CLIFF.z + 0.25 - d;
}

export function buildTerrain(scene) {
  const root = new THREE.Group();
  root.name = 'terrain';
  const groundMat = Ink(0xffffff, { vertexColors: true, tex: 'leaf', texAmt: 0.16, texScale: 0.9, rag: 0.15, castInk: 0.55, line: 0.14 });
  const rockMat = Ink(0xffffff, { vertexColors: true, tex: 'cliff', texAmt: 0.25, texScale: 1.0, texCol: 0x1c1a14, rag: 0.3, castInk: 0.6, line: 0.22 });
  // lower slopes: trailhead → cliff foot (skip the gorge)
  const g1 = heightfield(-48, 48, -48, 64.0, 0.5, (x, z) => inGorge(x, z));
  const m1 = new THREE.Mesh(g1, groundMat);
  // upper: ledge, stairs slope, summit (stop at the summit edge)
  const g2 = heightfield(-48, 48, 64.5, 116.5, 0.5, () => false);
  const m2 = new THREE.Mesh(g2, groundMat);
  for (const m of [m1, m2]) { m.receiveShadow = true; m.castShadow = false; m.userData.line = 0.14; root.add(m); }
  // gorge walls (the north face of the south rim and the south face of the north rim) + floor
  const gs = wall({ a0: -48, a1: 48, yTop: 4.1, yBot: GORGE.floorY - 2, at: GORGE.z0 + 0.55, n: 1, seed: 3, amp: 1.2, bias: 0.9, topFn: (u) => heightAt(u, GORGE.z0 + 0.5) });
  const gn = wall({ a0: -48, a1: 48, yTop: 4.1, yBot: GORGE.floorY - 2, at: GORGE.z1 - 0.55, n: -1, seed: 9, amp: 1.2, bias: 0.9, topFn: (u) => heightAt(u, GORGE.z1 - 0.5) });
  // the escarpment with the waterfall notch
  const falls = CLIFF.falls;
  const cw = wall({ a0: -48, a1: 48, yTop: 24.2, yBot: -20, at: CLIFF.z + 0.25, n: -1, seed: 5, amp: 0.9, bias: 0.9, topFn: (u) => heightAt(u, CLIFF.z + 0.4),
    notch: (u, y) => -Math.min(1.6, 2.2 * Math.exp(-(((u - falls.x) / (falls.w * 0.7)) ** 2))) * smooth(5, 9, y) });
  // the summit's drop toward the cloud sea
  const sw = wall({ a0: -48, a1: 48, yTop: 38, yBot: 0, at: 116.45, n: 1, seed: 11, amp: 1.4, bias: 1.0, topFn: (u) => heightAt(u, 116.4) });
  for (const g of [gs, gn, cw, sw]) {
    const m = new THREE.Mesh(g, rockMat);
    m.receiveShadow = true; m.castShadow = false; m.userData.line = 0.16;
    root.add(m);
  }
  // the gorge floor: a rocky bed either side of the river
  const gf = heightfield(-48, 48, GORGE.z0, GORGE.z1, 0.75, () => false);
  {
    const pos = gf.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const mid = (GORGE.z0 + GORGE.z1) / 2;
      pos.setY(i, GORGE.floorY - 0.35 + 1.8 * smooth(2.6, 5.5, Math.abs(z - mid)) + (fbm(x * 0.2, z * 0.2) - 0.5) * 1.6 * smooth(2.6, 4.5, Math.abs(z - mid)));
    }
    gf.computeVertexNormals();
    const cols = gf.attributes.color;
    for (let i = 0; i < cols.count; i++) { cols.setXYZ(i, 0.55, 0.53, 0.42); }
    const m = new THREE.Mesh(gf, rockMat);
    m.receiveShadow = true; m.layers.set(2);
    root.add(m);
  }
  root.add(pathRibbon());
  scene.add(root);
  return { root, heightAt };
}
