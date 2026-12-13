// MUSE — the villain: a giant fluffy plush mascot (refs/muse_front.png, refs/muse_back.png), same plush family
// as the dots in crew.js, just 32 m tall. One continuous pear/egg body with no neck: a rounded fur hood (≈ 0.82 of
// the belly width), widening to a full round belly (max width 0.64 H at ≈ 0.38 H); a smooth peach face (#F6E2CC)
// recessed in a thick fur rim; two glossy black bead eyes with a white glint, pink blush, a thin black smile;
// stubby mitten arms hanging slightly away from the sides; two short stubby legs; from behind, two big round butt
// cheeks (y ≈ 0.18–0.45 H, sticking out 0.11 H past the back) with a clear vertical cleft.
//
// Built in UNIT space (H = 1) and scaled by H, so every Muse shares one geometry (cached per seed; ~1.1 s to build,
// later instances are instant). The body is ONE fur mesh: an SDF meshed with narrow-band surface nets, displaced
// into combed tufts like the dots (→ a fuzzy ink silhouette), skinned with two bones so the upper body can bow
// (`bend`). Arms (pivoted at the shoulders) and legs are separate fur meshes. Smooth invisible proxies under the
// fur cast the shadows (the fur would speckle itself). Face: the bead eyes are meshes; blush, mouth, stroke-eyes and
// the face's painted edge are drawn by the body shader in bind-pose face coordinates, so they stay crisp and placed.
// ~193k vertices in all (body 127k, arms 2×18k, legs 2×16k); shatter debris: 880 puffs → 2640 petals (instanced).
//
// Root origin = ground point between the feet; faces local +Z. "L" = its −x side (as clawd.js: eyeWorld(0) = −x).
// Unit measurements: eyes (±0.0975, 0.773) · face centre (0, 0.768), 0.384 × 0.26, floor z ≈ 0.234 (tilted back
//   9°) · mouth y 0.731 · blush (±0.14, 0.722) · shoulder pivots (±0.24, 0.585, 0.035) · paws centred ≈ (±0.37,
//   0.243) at rest · legs x ±0.135, 0.11 tall · cheeks centred (±0.112, 0.31, −0.205), outermost z −0.35 ·
//   hood top 1.005 · belly front z 0.30 · body width 0.64 (0.85 with the arms) · depth ≈ 0.66.
// Film placement (H 32, risen root [5, 26, 140], yaw π): eyes y 50.74 at x 8.12 / 1.88, z 132.9 · face centre
//   [5, 50.6, 132.5] · hood top y 58.2 · belly front z ≈ 130.4 · belt c [5, 38.8, 139.5] r 11.8 · butt cheeks
//   [8.6 / 1.4, 35.9, 151.2] · paws at rest y ≈ 33.8.
//
// API  const M = makeMuse(H = 32, { seed })
//   M.root, M.H, M.W (max body width, m), M.Wtotal (with the arms), M.stats { verts, tris, puffs, petals, buildMs }
//   M.gripL / M.gripR   Object3D on each paw's palm side (where a held object sits; it faces up when fwd ≈ 1.6)
//   M.pose(p) — a pure function of p; every field optional:
//     pos [x,y,z] · yaw · pitch (about the feet; + tips the top toward local +Z = bowing forward) · roll (about the
//       forward axis, applied after the pitch; + tips the top toward −x) · sy (squash, volume kept)
//     bend    the upper body bows about the waist (y 0.47 H), on top of the pitch. Default: automatic, 0.45 rad
//             once pitch ≥ 1.4 (so pitch alone gives "bent over, butt up"); pass a number to override (0 = rigid).
//     armL / armR [raise, fwd, inward?]  raise lifts the arm sideways (rad), fwd swings it forward (rad); inward
//             (optional) turns a forward-swung arm in toward the chest — default automatic (0.5 rad at fwd ≥ 1.4,
//             fading out as raise grows), so [0.3, 1.6] holds the paw up in front of the chest, [1.2, 0.3] is wide.
//     eye 'normal' | 'closed' (◡) | 'happy' (∩) | 'wide' | 'squeeze' (> <) | 'sad' (beads + worried brows) |
//         'menace' (beads cut by a slanted lid, inner corners dipping, + a painted lid line)
//     blink 0..1 (beads squash; > 0.75 → ◡) · look [x,y] −1..1 (beads/strokes slide) · blush 0..1 (default 1)
//     mouth 'smile' (default) | 'grin' (wide dark crescent) | 'o' | 'flat' | 'wobble'
//     glint 0..1   cold sheen sweeping the beads + a four-point star at its left (−x) eye
//     rim 0..1 (+ rimCol [r,g,b], default hot orange-white) — back-light rim on edges facing directional light #0
//     dark 0..1    the side away from the light sinks to a dark warm brown (backlit silhouette)
//     sunK 0..1    THE FAKE SUN: unlit gradient, white centre → pale warm-cream rim, fur barely there,
//                  a soft additive corona behind the butt (the body/clouds hide its middle), ink thins to 55 %.
//                  Crossfades linearly to normal fur. Stage it with M.cheekTop(i) (see below).
//     grey 0..1 + greyFrom [x,y,z] | greyPlane [nx,ny,nz] (+ greyFrom as a point on it) + greyR (default 0.7 H)
//                  death grey-out spreading as an ink-wash front (clawd.js semantics)
//     seam 0..1    gold light through the plush seams (front centre, round the face, the side seams over the hood,
//                  the back centre, arm/leg joints), splitting to show white stuffing + stuffing tufts popping out;
//                  spreads from greyFrom / greyPlane like the grey (lags with a lower value)
//     hold null | 'L' | 'R'   'R' moves gripL into the right paw too (the grip midpoint is then IN that paw)
//     shatter 0..1 + shatterMode 'burst' (default) | 'up' | 'explode' + shatterToward [x,y,z] + shatterSec (default 6)
//       ('explode': the whole plush goes in one frame — every puff blasts radially out of its belly with drag,
//        swells and hangs in the air for ~2.6 s, then pops into petals)
//       + groundY (38.05) · seaY (26) · lipZ (116.4)  — the body vanishes patch by patch (extremities first)
//       into 880 fluffy fur/stuffing puffs that burst up toward shatterToward; each pops into 3 ink-edged sakura
//       petals that drift on, flutter down and settle (summit at groundY for z < lipZ, else the sea). Eyes pop
//       into a sparkle last (u ≈ 0.43–0.5). Nothing left at u = 1. Debris lives in root space: freeze the root.
//   M.spillPoints(out?) [{ p, dir:[dx,dz], w }] hood top front/back, hood sides, shoulders, arm tops
//   M.belt() { c, n, r } round the belly (y 0.4 H)   · M.eyeWorld(i) · M.faceWorld()
//   M.cheekWorld(i) outermost (backmost) point of butt cheek i · M.cheekTop(i) its highest world point
//   M.shatter(u, o) · M.uniforms · M.mats
import * as THREE from 'three';
import { Ink, LIGHT } from './ink.js';
import { clamp, lerp, smooth, rng } from './kit.js';

const V3 = THREE.Vector3;
const COL = { fur: 0xeadcc6, shade: 0xcbb093, face: 0xf6e2cc, blush: 0xf2a3a0, ink: 0x0c0907, stuff: 0xfbf7ee, mouthIn: 0x3a1512 };
const WAIST = 0.47;
const EYE = { x: 0.0975, y: 0.773, r: 0.0205, rz: 0.0115 };
const MOUTH_Y = 0.731;
const BLUSH = { x: 0.14, y: 0.722, rx: 0.04, ry: 0.025 };
const FUR = { cell: 0.0125, len: 0.0088, jag: 0.55 };
const CELL = 0.0045;
const TD_MAX = 0.4, D0 = 0.14, TD_EYE = 0.43;      // shatter schedule (units of u)
const SEC = 6;

// ───────────────────────── SDF toolkit (unit space) ─────────────────────────
const len = Math.hypot;
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
function smin(a, b, k) { if (k <= 0) return Math.min(a, b); const h = sat(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); }
const smax = (a, b, k) => -smin(-a, -b, k);
function sdEllipsoid(x, y, z, a, b, c) {
  const k0 = Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2);
  const k1 = Math.sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2);
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(a, b, c);
}
function sdRBox(x, y, hx, hy, r) { const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r; return Math.min(Math.max(qx, qy), 0) + len(Math.max(qx, 0), Math.max(qy, 0)) - r; }
function sdRoundCone3(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {   // iq: round cone from a (r1) to b (r2)
  const bax = bx - ax, bay = by - ay, baz = bz - az, l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const yv = pax * bax + pay * bay + paz * baz, z = yv - l2;
  const qx = pax * l2 - bax * yv, qy = pay * l2 - bay * yv, qz = paz * l2 - baz * yv;
  const x2 = qx * qx + qy * qy + qz * qz, y2 = yv * yv * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1;
}

// the face: a rounded-rectangle opening (0.384 × 0.26) whose floor is a gentle dome
const F = { cy: 0.768, hx: 0.192, hy: 0.13, r: 0.115, z0: 0.234, ax: 0.042, ay: 0.022, tilt: 0.16 };
const faceD = (x, y) => sdRBox(x, y - F.cy, F.hx, F.hy, F.r);
const faceZ = (x, y) => { const nx = x / F.hx, ny = (y - F.cy) / F.hy; return F.z0 - F.ax * nx * nx - F.ay * ny * ny - F.tilt * (y - F.cy); };
const faceZE = (x, y) => { let nx = x / F.hx, ny = (y - F.cy) / F.hy; const q = Math.max(1, Math.hypot(nx, ny)); nx /= q; ny /= q; return F.z0 - F.ax * nx * nx - F.ay * ny * ny - F.tilt * ny * F.hy; };
const faceN = (x, y, out = new V3()) => out.set((2 * F.ax * x) / (F.hx * F.hx), (2 * F.ay * (y - F.cy)) / (F.hy * F.hy) + F.tilt, 1).normalize();

const CHEEK = { x: 0.112, y: 0.31, z: -0.205, rx: 0.145, ry: 0.135, rz: 0.145 };
function bodyF(x, y, z) {
  let d = sdEllipsoid(x, y - 0.762, z, 0.255, 0.232, 0.232);                       // hood
  d = smin(d, sdEllipsoid(x, y - 0.75, z - 0.075, 0.252, 0.2, 0.18), 0.06);       // hood front (face pad)
  d = smin(d, sdEllipsoid(x, y - 0.6, z, 0.27, 0.27, 0.24), 0.07);                 // chest
  d = smin(d, sdEllipsoid(x, y - 0.385, z - 0.015, 0.31, 0.27, 0.272), 0.08);      // belly
  d = smin(d, sdEllipsoid(x, y - 0.24, z + 0.005, 0.262, 0.14, 0.24), 0.07);       // hips
  // the butt: two cheeks, hard-unioned with each other (the cleft), blended into the body
  const ch = Math.min(sdEllipsoid(x - CHEEK.x, y - CHEEK.y, z - CHEEK.z, CHEEK.rx, CHEEK.ry, CHEEK.rz), sdEllipsoid(x + CHEEK.x, y - CHEEK.y, z - CHEEK.z, CHEEK.rx, CHEEK.ry, CHEEK.rz));
  d = smin(d, ch, 0.03);
  // the fur rim round the face, the face's floor, and the pocket in front of it
  const fd = faceD(x, y);
  const rimT = clamp((y - F.cy) / F.hy, 0, 1);
  d = smin(d, len(fd - 0.042 * (1 - 0.45 * rimT), z - (faceZE(x, y) - 0.028 - 0.03 * rimT)) - 0.044 * (1 - 0.7 * rimT), 0.07);
  const fz = faceZ(x, y);
  d = Math.min(d, Math.max(fd, z - fz, 0.02 - z));
  return smax(d, -Math.max(fd, fz - z), 0.012);
}
// right arm (+x), local to its shoulder pivot; the left arm is the mirror
const ARM = { px: 0.24, py: 0.585, pz: 0.035, hx: 0.13, hy: -0.342, r1: 0.072, r2: 0.074 };
function armF(x, y, z) {
  const d1 = sdRoundCone3(x, y, z, 0, 0, 0, ARM.hx, ARM.hy, 0, ARM.r1, ARM.r2);
  return smin(d1, sdEllipsoid(x - ARM.hx, y - ARM.hy + 0.006, z - 0.004, 0.077, 0.078, 0.07), 0.03);
}
const LEG = { x: 0.135 };
function legF(x, y, z) {
  const t = Math.max(0.07, Math.min(0.3, y));
  return smax(smin(len(x, y - t, z) - 0.085, sdEllipsoid(x, y - 0.064, z - 0.014, 0.093, 0.066, 0.104), 0.05), -y, 0.02);
}

// ───────────────────────── meshing: narrow-band surface nets ─────────────────────────
function grad(f, x, y, z, out, e = 1e-4) {
  return out.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
}
function nets(f, bmin, bmax, cell) {
  const nx = Math.ceil((bmax[0] - bmin[0]) / cell) + 1, ny = Math.ceil((bmax[1] - bmin[1]) / cell) + 1, nz = Math.ceil((bmax[2] - bmin[2]) / cell) + 1;
  const C = 4, cc = cell * C;
  const mx = Math.ceil((nx - 1) / C) + 1, my = Math.ceil((ny - 1) / C) + 1, mz = Math.ceil((nz - 1) / C) + 1;
  const CV = new Float32Array(mx * my * mz);
  for (let k = 0; k < mz; k++) for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) CV[(k * my + j) * mx + i] = f(bmin[0] + i * cc, bmin[1] + j * cc, bmin[2] + k * cc);
  const V = new Float32Array(nx * ny * nz).fill(1);
  const done = new Uint8Array(nx * ny * nz);
  const ncx = mx - 1, ncy = my - 1, ncz = mz - 1;
  const state = new Uint8Array(ncx * ncy * ncz);     // 0 outside, 1 near, 2 inside
  const band = cc * 2.6;
  const I = (i, j, k) => (k * ny + j) * nx + i;
  for (let ck = 0; ck < ncz; ck++) for (let cj = 0; cj < ncy; cj++) for (let ci = 0; ci < ncx; ci++) {
    let lo = Infinity, hi = -Infinity;
    for (let c = 0; c < 8; c++) { const v = CV[((ck + (c >> 2)) * my + cj + ((c >> 1) & 1)) * mx + ci + (c & 1)]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const s = (ck * ncy + cj) * ncx + ci;
    if (lo > band) continue;
    if (hi < -band) { state[s] = 2; continue; }
    state[s] = 1;
    const i1 = Math.min(ci * C + C, nx - 1), j1 = Math.min(cj * C + C, ny - 1), k1 = Math.min(ck * C + C, nz - 1);
    for (let k = ck * C; k <= k1; k++) for (let j = cj * C; j <= j1; j++) for (let i = ci * C; i <= i1; i++) {
      const q = I(i, j, k);
      if (done[q]) continue;
      done[q] = 1;
      V[q] = f(bmin[0] + i * cell, bmin[1] + j * cell, bmin[2] + k * cell);
    }
  }
  for (let ck = 0; ck < ncz; ck++) for (let cj = 0; cj < ncy; cj++) for (let ci = 0; ci < ncx; ci++) {
    if (state[(ck * ncy + cj) * ncx + ci] !== 2) continue;
    const i1 = Math.min(ci * C + C, nx - 1), j1 = Math.min(cj * C + C, ny - 1), k1 = Math.min(ck * C + C, nz - 1);
    for (let k = ck * C; k <= k1; k++) for (let j = cj * C; j <= j1; j++) for (let i = ci * C; i <= i1; i++) { const q = I(i, j, k); if (!done[q]) V[q] = -1; }
  }
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cellV = new Int32Array(cx * cy * cz).fill(-1);
  const P = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const val = new Float32Array(8);
  const forNear = (fn) => {
    for (let ck = 0; ck < ncz; ck++) for (let cj = 0; cj < ncy; cj++) for (let ci = 0; ci < ncx; ci++) {
      if (state[(ck * ncy + cj) * ncx + ci] !== 1) continue;
      const i1 = Math.min(ci * C + C, nx), j1 = Math.min(cj * C + C, ny), k1 = Math.min(ck * C + C, nz);
      for (let k = ck * C; k < k1; k++) for (let j = cj * C; j < j1; j++) for (let i = ci * C; i < i1; i++) fn(i, j, k);
    }
  };
  forNear((i, j, k) => {
    if (i >= cx || j >= cy || k >= cz) return;
    let mask = 0;
    for (let c = 0; c < 8; c++) { const v = V[I(i + corner[c][0], j + corner[c][1], k + corner[c][2])]; val[c] = v; if (v < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) return;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((val[a] < 0) === (val[b] < 0)) continue;
      const t = val[a] / (val[a] - val[b]);
      sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t; sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t; sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      n++;
    }
    cellV[(k * cy + j) * cx + i] = P.length / 3;
    P.push(bmin[0] + (i + sx / n) * cell, bmin[1] + (j + sy / n) * cell, bmin[2] + (k + sz / n) * cell);
  });
  const idx = [];
  const CVi = (i, j, k) => cellV[(k * cy + j) * cx + i];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  forNear((i, j, k) => {
    const v0 = V[I(i, j, k)] < 0;
    if (i < cx && j > 0 && k > 0 && j < cy && k < cz && v0 !== (V[I(i + 1, j, k)] < 0)) quad(CVi(i, j - 1, k - 1), CVi(i, j, k - 1), CVi(i, j, k), CVi(i, j - 1, k), !v0);
    if (j < cy && i > 0 && k > 0 && i < cx && k < cz && v0 !== (V[I(i, j + 1, k)] < 0)) quad(CVi(i - 1, j, k - 1), CVi(i - 1, j, k), CVi(i, j, k), CVi(i, j, k - 1), !v0);
    if (k < cz && i > 0 && j > 0 && i < cx && j < cy && v0 !== (V[I(i, j, k + 1)] < 0)) quad(CVi(i - 1, j - 1, k), CVi(i, j - 1, k), CVi(i, j, k), CVi(i - 1, j, k), !v0);
  });
  // project onto the exact surface; analytic normals
  const pos = new Float32Array(P), nor = new Float32Array(P.length), g = new V3(), e = 1e-4;
  for (let q = 0; q < pos.length; q += 3) {
    let x = pos[q], y = pos[q + 1], z = pos[q + 2];
    for (let it = 0; it < 2; it++) {
      const d = f(x, y, z);
      const gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e), gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e);
      const g2 = gx * gx + gy * gy + gz * gz || 1;
      const s = clamp(d / g2, -cell, cell);
      x -= gx * s; y -= gy * s; z -= gz * s;
    }
    pos[q] = x; pos[q + 1] = y; pos[q + 2] = z;
    grad(f, x, y, z, g);
    nor[q] = g.x; nor[q + 1] = g.y; nor[q + 2] = g.z;
  }
  return { pos, nor, idx: new Uint32Array(idx) };
}

// ---- fur: combed tufts (cellular), darker roots (as crew.js dots)
const ih = (x, y, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function tufts(cell, flen, seed, comb = 0.55, jag = 1) {
  const oct = [[cell, 1], [cell * 0.47, 0.45]];
  const out = [0, 0, 0, 1];
  return (x, y, z, n) => {
    let hgt = 0;
    for (let o = 0; o < 2; o++) {
      const [c, a] = oct[o], fx = x / c, fy = y / c, fz = z / c, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
      let best = 9, bh = 0;
      for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = ix + i, cy = iy + j, cz = iz + k, s = seed + o * 977;
        const qx = cx + ih(cx, cy, cz, s), qy = cy + ih(cx, cy, cz, s + 1), qz = cz + ih(cx, cy, cz, s + 2);
        const d = (fx - qx) ** 2 + (fy - qy) ** 2 + (fz - qz) ** 2;
        if (d < best) { best = d; bh = ih(cx, cy, cz, s + 3); }
      }
      const Fd = Math.sqrt(best);
      hgt += a * Math.pow(Math.max(0, 1 - Fd / 0.95), 1.0 + 0.6 * jag) * (0.6 + 0.8 * bh);
    }
    hgt = Math.min(hgt, 1.3);
    const h = flen * hgt;
    let tx = n.x * n.y, ty = -1 + n.y * n.y, tz = n.z * n.y;
    const tl = Math.hypot(tx, ty, tz);
    if (tl > 1e-3) { tx /= tl; ty /= tl; tz /= tl; } else { tx = ty = tz = 0; }
    out[0] = n.x * h + tx * h * comb; out[1] = n.y * h + ty * h * comb; out[2] = n.z * h + tz * h * comb; out[3] = 0.88 + 0.12 * Math.min(hgt, 1);
    return out;
  };
}

// one fur part: mesh the SDF, displace into tufts, AO colour, shatter patches (triangles sorted by dissolve time)
function furPart(f, bmin, bmax, o) {
  const { pos: base, nor, idx } = nets(f, bmin, bmax, CELL);
  const n = base.length / 3, nt = idx.length / 3;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), face = new Float32Array(n);
  const fur = tufts(FUR.cell, FUR.len, o.seed, 0.6, FUR.jag);
  const N = new V3();
  for (let i = 0; i < n; i++) {
    const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
    N.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
    let fk = 1, fm = 0, ao = 1;
    if (o.face) {
      const fd = faceD(x, y), dz = z - faceZ(x, y);
      fm = smooth(0.0, -0.006, fd) * smooth(0.02, 0.006, Math.abs(dz));          // on the face's floor
      fk = 1 - smooth(0.012, -0.002, fd) * (dz < 0.03 ? 1 : 0);                   // no fur on the face / lower wall
    }
    fk *= 1 - smooth(-0.5, -0.85, N.y) * smooth(0.06, 0.0, y);                  // soles
    const r = fur(x, y, z, N);
    pos[i * 3] = x + r[0] * fk; pos[i * 3 + 1] = y + r[1] * fk; pos[i * 3 + 2] = z + r[2] * fk;
    ao = lerp(1, r[3], fk);
    if (fm > 0) ao = lerp(ao, 1 - 0.13 * smooth(-0.035, 0.0, faceD(x, y)), fm);   // the inset's soft shadow
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
    face[i] = fm;
  }
  // patches: jittered-grid seeds over the surface, each triangle to the nearest seed
  const R = rng(o.seed * 31 + 5);
  const S = o.patch;
  const seeds = [], grid = new Map();
  const key = (a, b, c) => `${a},${b},${c}`;
  const order = Array.from({ length: n }, (_, i) => i).sort(() => R() - 0.5);
  for (const i of order) {
    const gx = Math.floor(base[i * 3] / S), gy = Math.floor(base[i * 3 + 1] / S), gz = Math.floor(base[i * 3 + 2] / S);
    const k = key(gx, gy, gz);
    if (grid.has(k)) continue;
    grid.set(k, seeds.length);
    seeds.push(i);
  }
  const np = seeds.length;
  const triP = new Int32Array(nt);
  const pc = new Float32Array(np * 3), pn = new Float32Array(np * 3), pa = new Float32Array(np);
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const x = (base[a * 3] + base[b * 3] + base[c * 3]) / 3, y = (base[a * 3 + 1] + base[b * 3 + 1] + base[c * 3 + 1]) / 3, z = (base[a * 3 + 2] + base[b * 3 + 2] + base[c * 3 + 2]) / 3;
    const gx = Math.floor(x / S), gy = Math.floor(y / S), gz = Math.floor(z / S);
    let best = 1e9, bp = 0;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const s = grid.get(key(gx + i, gy + j, gz + k));
      if (s === undefined) continue;
      const v = seeds[s], d = (base[v * 3] - x) ** 2 + (base[v * 3 + 1] - y) ** 2 + (base[v * 3 + 2] - z) ** 2;
      if (d < best) { best = d; bp = s; }
    }
    triP[t] = bp;
    pc[bp * 3] += x; pc[bp * 3 + 1] += y; pc[bp * 3 + 2] += z; pa[bp] += 1;
    pn[bp * 3] += nor[a * 3] + nor[b * 3] + nor[c * 3]; pn[bp * 3 + 1] += nor[a * 3 + 1] + nor[b * 3 + 1] + nor[c * 3 + 1]; pn[bp * 3 + 2] += nor[a * 3 + 2] + nor[b * 3 + 2] + nor[c * 3 + 2];
  }
  const ptd = new Float32Array(np), pr = new Float32Array(np);
  let lo = Infinity, hi = -Infinity;
  for (let p = 0; p < np; p++) {
    const m = Math.max(pa[p], 1);
    pc[p * 3] /= m; pc[p * 3 + 1] /= m; pc[p * 3 + 2] /= m;
    const l = Math.hypot(pn[p * 3], pn[p * 3 + 1], pn[p * 3 + 2]) || 1;
    pn[p * 3] /= l; pn[p * 3 + 1] /= l; pn[p * 3 + 2] /= l;
    pr[p] = Math.sqrt(m) * CELL * 0.55;
    ptd[p] = o.td(pc[p * 3], pc[p * 3 + 1], pc[p * 3 + 2], R());
    lo = Math.min(lo, ptd[p]); hi = Math.max(hi, ptd[p]);
  }
  // normalise the dissolve order into this part's window of u
  for (let p = 0; p < np; p++) ptd[p] = lerp(o.tdRange[0], o.tdRange[1], (ptd[p] - lo) / Math.max(hi - lo, 1e-6));
  // sort triangles by their patch's dissolve time → the visible part is always a suffix (setDrawRange)
  const tOrder = Array.from({ length: nt }, (_, t) => t).sort((a, b) => ptd[triP[a]] - ptd[triP[b]]);
  const sIdx = new Uint32Array(nt * 3), triTd = new Float32Array(nt);
  tOrder.forEach((t, j) => { sIdx[j * 3] = idx[t * 3]; sIdx[j * 3 + 1] = idx[t * 3 + 1]; sIdx[j * 3 + 2] = idx[t * 3 + 2]; triTd[j] = ptd[triP[t]]; });
  const attrs = {
    position: new THREE.BufferAttribute(pos, 3), basePos: new THREE.BufferAttribute(base, 3), normal: new THREE.BufferAttribute(nor, 3), color: new THREE.BufferAttribute(col, 3),
    aFace: new THREE.BufferAttribute(face, 1), index: new THREE.BufferAttribute(sIdx, 1),
  };
  if (o.skin) {
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const w = smooth(WAIST - 0.09, WAIST + 0.09, base[i * 3 + 1]); si[i * 4] = 0; si[i * 4 + 1] = 1; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
    attrs.skinIndex = new THREE.BufferAttribute(si, 4); attrs.skinWeight = new THREE.BufferAttribute(sw, 4);
  }
  return { attrs, base, nor, verts: n, tris: nt, patches: { n: np, c: pc, nrm: pn, r: pr, td: ptd }, triTd };
}
// a light geometry referencing shared attributes (its own drawRange)
// (proxy: the smooth surface under the fur, for shadow casting only — fur would speckle itself with shadow)
function geoFrom(part, proxy = false) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(part.attrs)) {
    if (k === 'index' || k === 'basePos' || (proxy && k === 'position')) continue;
    if (proxy && !['normal', 'skinIndex', 'skinWeight'].includes(k)) continue;
    g.setAttribute(k, a);
  }
  if (proxy) g.setAttribute('position', part.attrs.basePos);
  g.setIndex(part.attrs.index);
  g.boundingSphere = new THREE.Sphere(new V3(0, 0.5, 0), 1.2);
  return g;
}

// seam field (unit, bind pose) — mirrors the shader's mSeamD for the body
function seamD(x, y, z) {
  let d = 1e3;
  if (z > 0.06 && y > 0.1 && y < 0.64) d = Math.min(d, Math.abs(x));
  if (z < -0.06) d = Math.min(d, Math.abs(x));
  if (Math.abs(x) > 0.02 || y > 0.9) d = Math.min(d, Math.abs(z));
  if (z > 0.12) d = Math.min(d, Math.abs(faceD(x, y) - 0.012));
  return d;
}

const CACHE = new Map();
export function museGeometry(seed = 3) { return buildGeometry(seed); }
export const museSDF = { bodyF, armF, legF, ARM, LEG };
function buildGeometry(seed) {
  const k = 'muse:' + seed;
  if (CACHE.has(k)) return CACHE.get(k);
  const t0 = performance.now();
  // dissolve order ("earliness" → normalised per part): extremities first, the belly and face last
  const body = furPart(bodyF, [-0.36, 0.06, -0.4], [0.36, 1.03, 0.34], { seed: seed * 7 + 1, face: true, skin: true, patch: 0.07, tdRange: [0.05, TD_MAX],
    td: (x, y, z, r) => -Math.hypot(x, (y - 0.47) * 0.8, z * 1.1) + (r - 0.5) * 0.12 });
  const arm = furPart(armF, [-0.09, -0.45, -0.1], [0.22, 0.09, 0.1], { seed: seed * 7 + 2, patch: 0.06, tdRange: [0.01, 0.24], td: (x, y, z, r) => y + (r - 0.5) * 0.12 });
  const leg = furPart(legF, [-0.12, -0.012, -0.12], [0.12, 0.39, 0.14], { seed: seed * 7 + 3, patch: 0.06, tdRange: [0.0, 0.2], td: (x, y, z, r) => y + (r - 0.5) * 0.1 });
  for (const p of [arm, leg]) p.attrs.aFace = new THREE.BufferAttribute(new Float32Array(p.verts), 1);
  // seam stuffing anchors: body vertices on the seam lines, spaced apart
  const R = rng(seed * 17 + 3), anchors = [], taken = new Set();
  for (let i = 0; i < body.verts; i += 1) {
    const x = body.base[i * 3], y = body.base[i * 3 + 1], z = body.base[i * 3 + 2];
    if (seamD(x, y, z) > 0.003 || y < 0.12) continue;
    const kk = `${Math.floor(x / 0.06)},${Math.floor(y / 0.06)},${Math.floor(z / 0.06)}`;
    if (taken.has(kk) || R() < 0.35) continue;
    taken.add(kk);
    anchors.push({ p: new V3(x, y, z), n: new V3(body.nor[i * 3], body.nor[i * 3 + 1], body.nor[i * 3 + 2]), s: 0.0055 + 0.0065 * R(), up: y > WAIST });
  }
  const G = { body, arm, leg, anchors, ms: performance.now() - t0 };
  CACHE.set(k, G);
  return G;
}

// ───────────────────────── shaders (patched on top of Ink) ─────────────────────────
const MU_VS = /* glsl */ `
attribute float aFace;
varying float vFace;
varying vec3 vBP;
`;
const MU_FS = /* glsl */ `
varying float vFace;
varying vec3 vBP;
uniform float uMFaceOn, uMBlush, uMEyeM, uMMouth, uMGrey, uMGreyR, uMGreyPlane, uMSeam, uMRim, uMDark, uMSun;
uniform vec3 uMFaceCol, uMBlushCol, uMInkCol, uMMouthCol, uMStuffCol, uMGreyFrom, uMGreyN, uMRimCol, uMGold, uMDarkCol, uMSunA, uMSunB;
uniform vec4 uMEyeC, uMRing;
uniform vec3 uMArmA[2], uMArmB[2];
float mSeg3(vec3 p, vec3 a, vec3 b) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float mFaceD(vec2 p) { vec2 q = abs(p - vec2(0.0, ${F.cy.toFixed(4)})) - vec2(${F.hx.toFixed(4)}, ${F.hy.toFixed(4)}) + ${F.r.toFixed(4)}; return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - ${F.r.toFixed(4)}; }
float mSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// distance to the stroke y = c + k (x − x0)² over |x − x0| ≤ w (round caps)
float mArc(vec2 p, float x0, float c, float k, float w) {
  float xc = clamp(p.x, x0 - w, x0 + w), dx = xc - x0, yc = c + k * dx * dx, sl = 2.0 * k * dx;
  return abs(p.x - x0) <= w ? abs(p.y - yc) / sqrt(1.0 + sl * sl) : length(p - vec2(xc, yc));
}
float mInk(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }
float mSeamD(vec3 P) {
  if (uMFaceOn < 0.5) return abs(dot(P, uMRing.xyz) - uMRing.w);
  float d = 1e3;
  if (P.z > 0.06 && P.y > 0.1 && P.y < 0.64) d = min(d, abs(P.x));
  if (P.z < -0.06) d = min(d, abs(P.x));
  if (abs(P.x) > 0.02 || P.y > 0.9) d = min(d, abs(P.z));
  if (P.z > 0.12) d = min(d, abs(mFaceD(P.xy) - 0.012));
  return d;
}
`;
const MU_PAINT = /* glsl */ `
  vec3 mP = vBP;
  float mFur = iNoise(vec3(mP.x * 120.0, mP.y * 30.0, mP.z * 120.0));
  float mClump = iFbm(mP * vec3(16.0, 7.0, 16.0));
  float mFace = smoothstep(0.42, 0.58, vFace) * uMFaceOn;
  float mSeam = mSeamD(mP);
  // fronts (grey / seams) shared with the post stage
  float mGd = mix(distance(vWPos, uMGreyFrom), abs(dot(vWPos - uMGreyFrom, uMGreyN)), uMGreyPlane);
  float mGw = 0.14 * uMGreyR + 1.5;
  float mGdd = mGd + (iFbm(vWPos * 0.3) - 0.5) * mGw * 1.3;
  float mSf = uMSeam * (uMGreyR + mGw);
  float mSk = (1.0 - smoothstep(mSf - mGw, mSf, mGdd)) * step(0.001, uMSeam) * smoothstep(0.0, 0.25, uMSeam);
  float mSw = 0.0022 + 0.0055 * mSk;
  {
    vec3 c = diffuseColor.rgb;
    c *= 0.92 + 0.11 * mFur + 0.08 * (mClump - 0.5);
    // painted contact shading where an arm presses against the body
    if (uMFaceOn > 0.5) {
      float da = min(mSeg3(mP, uMArmA[0], uMArmB[0]), mSeg3(mP, uMArmA[1], uMArmB[1])) - 0.074;
      c *= mix(0.74, 1.0, smoothstep(-0.01, 0.045, da));
    }
    if (mFace > 0.0) {
      vec3 fc = uMFaceCol * (0.975 + 0.05 * iFbm(mP * 24.0));
      vec2 q = mP.xy;
      // the inset: a soft warm shadow just inside the fur rim, and a fine painted edge
      float fdq = mFaceD(q);
      fc *= 1.0 - 0.1 * smoothstep(-0.03, 0.0, fdq);
      fc = mix(fc, fc * vec3(0.78, 0.68, 0.62), smoothstep(-0.0065, -0.0015, fdq) * (0.75 + 0.25 * iNoise(vec3(q * 300.0, 2.0))));
      // blush: soft painted ovals with a ragged edge
      for (int i = 0; i < 2; i++) {
        float s = i == 0 ? -1.0 : 1.0;
        vec2 b = (q - vec2(s * ${BLUSH.x.toFixed(4)}, ${BLUSH.y.toFixed(4)})) / vec2(${BLUSH.rx.toFixed(4)}, ${BLUSH.ry.toFixed(4)});
        float bk = exp(-dot(b, b) * 1.7) * (0.85 + 0.3 * iNoise(vec3(q * 160.0, 1.0)));
        fc = mix(fc, uMBlushCol, clamp(bk * uMBlush * 0.62, 0.0, 1.0));
      }
      float aa = max(fwidth(q.x), fwidth(q.y)) * 1.2 + 1e-5;
      float ink = 0.0, fill = 0.0;
      // mouth
      float my = ${MOUTH_Y.toFixed(4)};
      if (uMMouth < 0.5) {
        ink = mInk(mArc(q, 0.0, my - 0.0105, 0.0105 / (0.03 * 0.03), 0.03) - 0.0024, aa);
      } else if (uMMouth < 1.5) {
        float w = 0.058, kx = q.x / w;
        float yU = my - 0.003 + 0.016 * kx * kx, yL = my - 0.024 + 0.037 * kx * kx;
        float dU = mArc(q, 0.0, my - 0.003, 0.016 / (w * w), w), dL = mArc(q, 0.0, my - 0.024, 0.037 / (w * w), w);
        float inside = step(abs(q.x), w) * step(q.y, yU) * step(yL, q.y);
        fill = inside;
        ink = mInk(min(dU, dL) - 0.0021, aa);
      } else if (uMMouth < 2.5) {
        vec2 o = (q - vec2(0.0, my - 0.006)) / vec2(0.011, 0.0135);
        float d = (length(o) - 1.0) * 0.011;
        fill = 1.0 - smoothstep(-aa, aa, d);
        ink = mInk(abs(d) - 0.0021, aa);
      } else if (uMMouth < 3.5) {
        ink = mInk(mSeg(q, vec2(-0.024, my - 0.004), vec2(0.024, my - 0.004)) - 0.0023, aa);
      } else {
        float w = 0.032, xc = clamp(q.x, -w, w), ph = xc / w * 9.4248;
        float yc = my - 0.005 + 0.0035 * sin(ph), sl = 0.0035 * cos(ph) * 9.4248 / w;
        float d = abs(q.x) <= w ? abs(q.y - yc) / sqrt(1.0 + sl * sl) : length(q - vec2(xc, yc));
        ink = mInk(d - 0.0023, aa);
      }
      // painted eye strokes: 1 closed ◡ · 2 happy ∩ · 3 squeeze > < · 4 sad brows · 5 menace lids
      if (uMEyeM > 0.5) {
        for (int i = 0; i < 2; i++) {
          float s = i == 0 ? -1.0 : 1.0;
          vec2 e = vec2(s * uMEyeC.x + uMEyeC.z, uMEyeC.y + uMEyeC.w);
          float d = 1e3;
          if (uMEyeM < 1.5) d = mArc(q, e.x, e.y - 0.0075, 0.0145 / (0.022 * 0.022), 0.022) - 0.0032;
          else if (uMEyeM < 2.5) d = mArc(q, e.x, e.y + 0.0065, -0.0155 / (0.022 * 0.022), 0.022) - 0.0032;
          else if (uMEyeM < 3.5) {
            vec2 tip = vec2(e.x - s * 0.012, e.y);
            d = min(mSeg(q, vec2(e.x + s * 0.016, e.y + 0.014), tip), mSeg(q, vec2(e.x + s * 0.016, e.y - 0.014), tip)) - 0.0031;
          } else if (uMEyeM < 4.5) {
            d = mSeg(q, vec2(e.x - s * 0.021, e.y + 0.041), vec2(e.x + s * 0.025, e.y + 0.029)) - 0.0028;
          } else {
            float r = ${EYE.r.toFixed(4)} * 1.04;
            d = mSeg(q, vec2(e.x - s * 1.4 * r, e.y - 0.45 * r), vec2(e.x + s * 1.35 * r, e.y + 0.56 * r)) - 0.0034;
          }
          ink = max(ink, mInk(d, aa));
        }
      }
      fc = mix(fc, uMMouthCol, fill);
      fc = mix(fc, uMInkCol, ink);
      c = mix(c, fc, mFace);
    }
    // a split seam shows white stuffing
    c = mix(c, uMStuffCol, smoothstep(mSw * 2.6, mSw * 1.3, mSeam) * mSk);
    if (!gl_FrontFacing) c = uMStuffCol * (0.9 + 0.1 * mClump);
    diffuseColor.rgb = c;
  }
`;
const MU_POST = /* glsl */ `
  {
    vec3 col = outgoingLight;
    vec3 Nv = normalize(normal);
    vec3 Vv = normalize(vViewPosition);
    #if NUM_DIR_LIGHTS > 0
      vec3 Ld = directionalLights[0].direction;
    #else
      vec3 Ld = vec3(0.0, 1.0, 0.0);
    #endif
    float nl = dot(Nv, Ld);
    float fr = 1.0 - clamp(dot(Nv, Vv), 0.0, 1.0);
    // backlit: the side away from the light sinks to a dark warm brown
    col *= mix(vec3(1.0), uMDarkCol, uMDark * smoothstep(0.25, -0.35, nl) * (1.0 - 0.35 * mFace));
    // death grey-out: an ink-wash front from the hit point (or plane)
    float front = uMGrey * (uMGreyR + mGw);
    float gk = (1.0 - smoothstep(front - mGw, front, mGdd)) * step(0.001, uMGrey);
    float band = smoothstep(mGw * 0.45, 0.0, abs(mGdd - front + mGw * 0.35)) * step(0.001, uMGrey) * (1.0 - step(0.999, uMGrey));
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(lum * 0.9 + 0.035) * vec3(0.95, 0.98, 1.05), gk);
    col *= 1.0 - 0.5 * band;
    // gold light through the seams (+ a soft spill on the fur)
    float flick = 0.8 + 0.4 * iNoise(vWPos * 0.8 + vec3(0.0, uTime * 3.0, 0.0));
    col += uMGold * smoothstep(mSw, mSw * 0.25, mSeam) * mSk * flick * 1.7;
    col += uMGold * smoothstep(mSw * 5.0, mSw, mSeam) * mSk * flick * 0.22;
    // hot back-light rim on the edges facing the sun
    col += uMRimCol * uMRim * pow(fr, 2.6) * smoothstep(-0.5, 0.4, nl) * 1.3;
    // THE FAKE SUN: unlit, pale gold centre → Ōkami orange rim, the fur only faintly there
    if (uMSun > 0.001) {
      vec3 sc = mix(uMSunA, uMSunB, smoothstep(0.0, 0.9, pow(fr, 0.85)));
      sc *= 0.95 + 0.08 * mFur + 0.04 * (mClump - 0.5);
      col = mix(col, sc, uMSun);
    }
    outgoingLight = col;
  }
`;
function musePatch(U, own) {
  return (sh) => {
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = sh.vertexShader.replace('void main() {', MU_VS + 'void main() {\n  vFace = aFace; vBP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', MU_FS + 'void main() {')
      .replace('#include <lights_toon_fragment>', MU_PAINT + '\n#include <lights_toon_fragment>')
      .replace('#include <opaque_fragment>', MU_POST + '\n#include <opaque_fragment>');
  };
}
const BEAD_POST = /* glsl */ `
  {
    vec3 col = outgoingLight;
    vec3 Nv = normalize(normal), Vv = normalize(vViewPosition);
    float fr = 1.0 - clamp(dot(Nv, Vv), 0.0, 1.0);
    float sweep = smoothstep(0.42, 0.0, abs(vOPos.x + vOPos.y - (uMGlint * 4.4 - 2.2)));
    col += vec3(0.6, 0.82, 1.0) * uMGlint * (pow(fr, 1.6) * 0.9 + sweep * 0.8);
    col += vec3(0.08, 0.07, 0.07) * pow(fr, 3.0) * (1.0 - uMGlint);
    col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))), uMGrey * 0.6);
    outgoingLight = col;
  }
`;
function beadPatch(U) {
  return (sh) => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uMGlint, uMGrey;\nvoid main() {')
      .replace('#include <opaque_fragment>', BEAD_POST + '\n#include <opaque_fragment>');
  };
}

// ───────────────────────── small helpers ─────────────────────────
function starTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.18);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff';
  for (const [a, l, w] of [[0, 0.5, 0.05], [Math.PI / 2, 0.5, 0.05], [Math.PI / 4, 0.26, 0.03], [-Math.PI / 4, 0.26, 0.03]]) {
    g.save(); g.translate(S / 2, S / 2); g.rotate(a);
    g.beginPath(); g.moveTo(-S * l, 0); g.quadraticCurveTo(0, -S * w, S * l, 0); g.quadraticCurveTo(0, S * w, -S * l, 0); g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function petalGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(0.34, 0.12, 0.42, 0.62, 0.2, 0.96);
  sh.lineTo(0, 0.84);
  sh.lineTo(-0.2, 0.96);
  sh.bezierCurveTo(-0.42, 0.62, -0.34, 0.12, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.22 * x * x + 0.08 * Math.sin(y * 3.0)); }
  g.translate(0, -0.45, 0);
  g.computeVertexNormals();
  return g;
}
// a fluffy ball of unit radius (puffs of stuffing / fur)
function puffGeo() {
  const g = new THREE.IcosahedronGeometry(1, 4);
  const p = g.attributes.position, n = new V3();
  const fur = tufts(0.19, 0.15, 11, 0.3, 0.6);
  for (let i = 0; i < p.count; i++) {
    n.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    const r = fur(n.x, n.y, n.z, n);
    // a soft lumpy cloud of fluff: two low lobes + fine tufts
    const lump = 1 + 0.06 * Math.sin(n.x * 3.1 + 1.3) * Math.sin(n.y * 2.7 + 0.4) + 0.05 * Math.sin(n.z * 3.7 + n.x * 1.9);
    p.setXYZ(i, n.x * 0.86 * lump + r[0], n.y * 0.86 * lump + r[1], n.z * 0.86 * lump + r[2]);
  }
  g.computeVertexNormals();
  const nn = g.attributes.normal;
  for (let i = 0; i < nn.count; i++) { n.set(p.getX(i), p.getY(i), p.getZ(i)).normalize(); nn.setXYZ(i, n.x, n.y, n.z); }
  return g;
}
const QUAD = new THREE.PlaneGeometry(1, 1);
const CORONA_VS = /* glsl */ `
uniform float uSize; varying vec2 vUv;
void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }`;
const CORONA_FS = /* glsl */ `
uniform float uA; uniform vec3 uCol; varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
  float a = (1.0 - smoothstep(0.25, 1.0, r)); a = a * a * (0.6 + 0.4 * (1.0 - smoothstep(0.0, 0.5, r)));
  float ang = atan(p.y, p.x);
  a *= 0.85 + 0.15 * sin(ang * 16.0);
  gl_FragColor = vec4(uCol * a * uA, 1.0);
}`;
function tintFor(base, shade) {
  const b = new THREE.Color(base), s = new THREE.Color(shade), sc = LIGHT.uShadeCol.value;
  const k = (x, y, z) => clamp(y / Math.max(x, 1e-3) / z, 0.3, 1.5);
  return new THREE.Color(k(b.r, s.r, sc.r), k(b.g, s.g, sc.g), k(b.b, s.b, sc.b));
}
const EYE_MODES = { closed: 1, happy: 2, squeeze: 3, sad: 4, menace: 5 };
const MOUTHS = { smile: 0, grin: 1, o: 2, flat: 3, wobble: 4 };

// ───────────────────────── the creature ─────────────────────────
export function makeMuse(H = 32, o = {}) {
  const seed = o.seed ?? 3;
  const G = buildGeometry(seed);
  const t0 = performance.now();
  const lineW = Math.min(0.3, 0.0068 * H);
  const kS = Math.sqrt(H / 32);

  // ---------- uniforms ----------
  const C3 = (h) => new THREE.Color(h);
  const U = {
    uMBlush: { value: 1 }, uMEyeM: { value: 0 }, uMMouth: { value: 0 }, uMEyeC: { value: new THREE.Vector4(EYE.x, EYE.y, 0, 0) },
    uMGrey: { value: 0 }, uMGreyR: { value: H * 0.7 }, uMGreyPlane: { value: 0 }, uMGreyFrom: { value: new V3() }, uMGreyN: { value: new V3(0, 1, 0) },
    uMSeam: { value: 0 }, uMRim: { value: 0 }, uMDark: { value: 0 }, uMSun: { value: 0 },
    uMArmA: { value: [new V3(), new V3()] }, uMArmB: { value: [new V3(), new V3()] },
    uMFaceCol: { value: C3(COL.face) }, uMBlushCol: { value: C3(COL.blush) }, uMInkCol: { value: C3(COL.ink) }, uMMouthCol: { value: C3(COL.mouthIn) }, uMStuffCol: { value: C3(COL.stuff) },
    uMRimCol: { value: new THREE.Color(2.1, 1.05, 0.5) }, uMGold: { value: new THREE.Color(1.6, 1.05, 0.38) }, uMDarkCol: { value: new THREE.Color(0.3, 0.19, 0.14) },
    uMSunA: { value: new THREE.Color(1.42, 1.38, 1.26) }, uMSunB: { value: new THREE.Color(1.22, 1.06, 0.84) },   // a pale white sun (cream plush)
  };
  const shade = tintFor(COL.fur, COL.shade);
  const furMat = (own) => Ink(COL.fur, {
    objSpace: true, tex: 'paint', texAmt: 0.05, texScale: 7, shade, shadeAmt: 0.92, rag: 0.3, hi: 0.035, soft: 0.06, vertexColors: true,
    side: THREE.DoubleSide, curseK: 0, castInk: 0.3, line: lineW, key: 'muse', patch: musePatch(U, own),
  });
  const ad = new V3(ARM.hx, ARM.hy, 0).normalize();
  const bodyMat = furMat({ uMFaceOn: { value: 1 }, uMRing: { value: new THREE.Vector4(0, 1, 0, 0) } });
  const armMats = [-1, 1].map((s) => furMat({ uMFaceOn: { value: 0 }, uMRing: { value: new THREE.Vector4(ad.x * s, ad.y, 0, 0.13) } }));
  const legMat = furMat({ uMFaceOn: { value: 0 }, uMRing: { value: new THREE.Vector4(0, 1, 0, 0.118) } });
  const BU = { uMGlint: { value: 0 }, uMGrey: { value: 0 } };
  const beadMat = Ink(0x060505, { shadeAmt: 0.18, rag: 0, hi: 0.22, line: 0, curseK: 0, castInk: 0.2, key: 'museBead', patch: beadPatch(BU) });
  const hiMat = Ink(0xffffff, { shadeAmt: 0, rag: 0, selfLit: 0.5, line: 0, curseK: 0 });
  const puffMat = Ink(0xffffff, { tex: 'paint', texAmt: 0.08, texScale: 2, shade: 0xe8d2c0, shadeAmt: 0.55, rag: 0.25, selfLit: 0.12, hi: 0.05, castInk: 0.3, curseK: 0, line: 0.05 * kS });
  const petalMat = Ink(0xf4b6c2, { curseK: 0, tex: 'paint', texAmt: 0.1, texScale: 3, shade: 0xffc4d4, shadeAmt: 0.45, selfLit: 0.22, rag: 0.2, castInk: 0.2, line: 0.02, side: THREE.DoubleSide });
  const mats = [bodyMat, ...armMats, legMat, beadMat, hiMat, puffMat, petalMat];

  // ---------- hierarchy ----------
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const root = new THREE.Group(); root.name = 'muse';
  const tilt = grp(root); tilt.rotation.order = 'ZXY';
  const squash = grp(tilt);
  const unit = grp(squash); unit.scale.setScalar(H);
  const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  proxyMat.userData.line = 0;
  const proxyOf = (geo, Ctor = THREE.Mesh) => { const m = new Ctor(geo, proxyMat); m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; m.userData.line = 0; return m; };
  const body = new THREE.SkinnedMesh(geoFrom(G.body), bodyMat);
  body.castShadow = false; body.receiveShadow = true; body.frustumCulled = false; body.userData.line = lineW;
  unit.add(body);
  const bodyProxy = proxyOf(geoFrom(G.body, true), THREE.SkinnedMesh);
  unit.add(bodyProxy);
  const b0 = new THREE.Bone(), b1 = new THREE.Bone();
  b1.position.set(0, WAIST, 0);
  b0.add(b1); body.add(b0);
  unit.updateMatrixWorld(true);
  const skel = new THREE.Skeleton([b0, b1]);
  body.bind(skel);
  bodyProxy.bind(skel, body.bindMatrix);
  body.userData.proxy = bodyProxy;
  const upper = grp(b1, 0, -WAIST, 0);          // bind-pose unit coordinates riding the upper bone
  const lower = grp(b0);
  // arms
  const arms = [-1, 1].map((s, i) => {
    const piv = grp(upper, ARM.px * s, ARM.py, ARM.pz);
    const m = new THREE.Mesh(geoFrom(G.arm), armMats[i]);
    m.scale.x = s;
    m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.userData.line = lineW;
    piv.add(m);
    const px = proxyOf(geoFrom(G.arm, true)); px.scale.x = s; piv.add(px); m.userData.proxy = px;
    const grip = grp(piv, ARM.hx * s, ARM.hy, 0.086);
    return { s, piv, m, grip, home: grip.position.clone() };
  });
  // legs
  const legs = [-1, 1].map((s) => {
    const m = new THREE.Mesh(geoFrom(G.leg), legMat);
    m.position.set(LEG.x * s, 0, 0);
    m.scale.x = s;
    m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.userData.line = lineW;
    unit.add(m);
    const px = proxyOf(geoFrom(G.leg, true)); px.position.copy(m.position); px.scale.x = s; unit.add(px); m.userData.proxy = px;
    return { s, m };
  });
  // bead eyes (+ menace variant clipped by a slanted lid), highlight, star
  const sphere = new THREE.SphereGeometry(1, 36, 24);
  const menaceGeo = (s) => {
    const g = sphere.clone(), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), yl = 0.05 + 0.35 * x * s;
      if (y > yl) { p.setY(i, yl); n.setXYZ(i, -0.35 * s * 0.944, 0.944, 0.0); }
    }
    return g;
  };
  const starTex = starTexture();
  const eyes = [-1, 1].map((s) => {
    const g = grp(upper);
    const bead = new THREE.Mesh(sphere, beadMat);
    const men = new THREE.Mesh(menaceGeo(s), beadMat);
    const hi = new THREE.Mesh(sphere, hiMat);
    for (const m of [bead, men, hi]) { m.castShadow = false; m.receiveShadow = true; m.userData.line = 0; g.add(m); }
    const star = new THREE.Mesh(QUAD, new THREE.MeshBasicMaterial({ map: starTex, color: new THREE.Color(1.6, 2.0, 2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    star.layers.set(1); star.renderOrder = 5; star.userData.line = 0;
    g.add(star);
    return { s, g, bead, men, hi, star };
  });
  // seam stuffing (white puffs poking out of the split seams)
  const pGeo = puffGeo();
  const stuffing = [false, true].map((up) => {
    const list = G.anchors.filter((a) => a.up === up);
    const im = new THREE.InstancedMesh(pGeo, puffMat, Math.max(1, list.length));
    im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; im.userData.line = 0.035 * kS;
    for (let i = 0; i < list.length; i++) im.setColorAt(i, new THREE.Color(COL.stuff));
    (up ? upper : lower).add(im);
    return { im, list };
  });
  // the fake sun's corona (behind the butt: the body hides its middle)
  const corona = new THREE.Mesh(QUAD, new THREE.ShaderMaterial({ uniforms: { uSize: { value: H * 0.62 }, uA: { value: 0 }, uCol: { value: new THREE.Color(1.1, 1.0, 0.82) } }, vertexShader: CORONA_VS, fragmentShader: CORONA_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  corona.layers.set(1); corona.renderOrder = 2; corona.frustumCulled = false; corona.userData.line = 0;
  corona.position.set(0, CHEEK.y + 0.01, CHEEK.z + 0.03);
  lower.add(corona);

  // ---------- shatter: puffs → petals (root space) ----------
  const parts = [
    { key: 'body', mesh: body, P: G.body.patches, triTd: G.body.triTd, skin: true },
    { key: 'armL', mesh: arms[0].m, P: G.arm.patches, triTd: G.arm.triTd },
    { key: 'armR', mesh: arms[1].m, P: G.arm.patches, triTd: G.arm.triTd },
    { key: 'legL', mesh: legs[0].m, P: G.leg.patches, triTd: G.leg.triTd },
    { key: 'legR', mesh: legs[1].m, P: G.leg.patches, triTd: G.leg.triTd },
  ];
  let NP = 0;
  for (const pt of parts) { pt.off = NP; NP += pt.P.n; }
  const PET = 3;
  const RS = rng(seed * 131 + 7);
  const puffR = [], petR = [];
  for (let i = 0; i < NP; i++) puffR.push({ jit: new V3(RS() - 0.5, RS() - 0.3, RS() - 0.5), speed: RS(), up: RS(), axis: new V3(RS() - 0.5, RS() - 0.5, RS() - 0.5).normalize(), spin: 1 + RS() * 3, sc: 0.8 + RS() * 0.5, stuff: RS() < 0.45 });
  for (let i = 0; i < NP * PET; i++) petR.push({ spread: new V3(RS() - 0.5, RS() * 0.8, RS() - 0.5), rise: 2.5 + RS() * 3.0, ph: RS() * 6.283, tum: new V3(RS() * 4, RS() * 4, RS() * 4), sc: 0.75 + RS() * 0.5, w: 0.5 + RS() * 0.7 });
  const debris = new THREE.Group(); debris.name = 'museDebris';
  root.add(debris);
  const puffs = new THREE.InstancedMesh(pGeo, puffMat, NP);
  const pets = new THREE.InstancedMesh(petalGeo(), petalMat, NP * PET);
  for (const m of [puffs, pets]) { m.frustumCulled = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  puffs.castShadow = true; pets.castShadow = false;
  puffs.userData.line = 0.06 * kS; pets.userData.line = 0.03 * kS;
  const furC = new THREE.Color(COL.fur), stuffC = new THREE.Color(COL.stuff);
  const pal = [0xf4b6c2, 0xf5a8b6, 0xf8c9d0, 0xe48389, 0xf7d6dc].map((h) => new THREE.Color(h));
  for (let i = 0; i < NP; i++) puffs.setColorAt(i, puffR[i].stuff ? stuffC : furC);
  for (let i = 0; i < NP * PET; i++) pets.setColorAt(i, pal[Math.floor(RS() * pal.length)]);
  debris.add(puffs, pets);
  debris.visible = false;

  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new V3(), _v2 = new V3(), _v3 = new V3(), _s = new V3();
  const rootInv = new THREE.Matrix4(), relLo = new THREE.Matrix4(), relUp = new THREE.Matrix4(), relW = new THREE.Matrix4();
  const tgtL = new V3(), _w = new V3(), Gv = new V3();
  const st = { u: 0, mode: 'burst', sec: SEC, groundY: 38.05, seaY: 26, lipZ: 116.4 };

  function setRanges(u) {
    for (const pt of parts) {
      const T = pt.triTd;
      let lo = 0, hi = T.length;
      if (u > 0) { while (lo < hi) { const mid = (lo + hi) >> 1; if (T[mid] < u) lo = mid + 1; else hi = mid; } } else lo = 0;
      pt.mesh.geometry.setDrawRange(lo * 3, u > 0 ? (T.length - lo) * 3 : Infinity);
      pt.mesh.visible = lo < T.length;
      const px = pt.mesh.userData.proxy;
      if (px) { px.geometry.setDrawRange(lo * 3, u > 0 ? (T.length - lo) * 3 : Infinity); px.visible = pt.mesh.visible; }
    }
  }
  // patch centre (unit, bind) → root space, through its part (and the bend for the body)
  function patchToRoot(pt, p, out, nOut) {
    const c = pt.P.c, n = pt.P.nrm;
    out.set(c[p * 3], c[p * 3 + 1], c[p * 3 + 2]);
    nOut.set(n[p * 3], n[p * 3 + 1], n[p * 3 + 2]);
    if (pt.skin) {
      const w = smooth(WAIST - 0.09, WAIST + 0.09, out.y);
      _v3.copy(out).applyMatrix4(relLo); out.applyMatrix4(relUp).lerp(_v3, 1 - w);
      _v3.copy(nOut).transformDirection(relLo); nOut.transformDirection(relUp).lerp(_v3, 1 - w).normalize();
    } else { out.applyMatrix4(pt.rel); nOut.transformDirection(pt.rel); }
    return out;
  }
  function petalRain(idx, g, tp, PS, u, p0, vel) {
    const ts = Math.max(tp, 0) * st.sec, k = 1.5, vt = 1.3 * (0.8 + 0.4 * g.sc) * kS;
    const e = (1 - Math.exp(-k * ts)) / k;
    _w.copy(tgtL).sub(p0); _w.y = 0;
    if (st.mode === 'up') _w.set(0, 0, 0); else _w.normalize().multiplyScalar(g.rise * 0.9 * kS);
    const x = p0.x + _w.x * ts + (vel.x - _w.x) * e + Math.sin(ts * 1.9 + g.ph) * 0.5 * kS;
    const z = p0.z + _w.z * ts + (vel.z - _w.z) * e + Math.cos(ts * 1.5 + g.ph) * 0.5 * kS;
    let y;
    if (st.mode === 'up') y = p0.y + vel.y * e + g.rise * ts * 0.6 * kS + Math.sin(ts * 2.6 + g.ph) * 0.25;
    else y = p0.y - vt * ts + (vel.y + vt) * e + Math.sin(ts * 2.6 + g.ph) * 0.25 * kS;
    _v.set(x, y, z).applyMatrix4(root.matrixWorld);
    const floor = (_v.z < st.lipZ ? st.groundY + 0.03 : st.seaY) - root.matrixWorld.elements[13];
    const below = floor - y;
    const land = below > 0 ? 1 - smooth(0, 1.1, below) : 1;
    if (below > 0) y = floor;
    const born = smooth(0, 0.03, tp);
    const sc = PS * g.sc * born * land * smooth(1.0, 0.975, u) * (st.mode === 'up' ? smooth(0.5, 0.2, tp) : 1);
    if (sc <= 1e-4) { pets.setMatrixAt(idx, ZERO); return; }
    _v.set(x, y, z);
    if (below > 0) _e.set(-Math.PI / 2 + 0.2 * Math.sin(g.ph), g.ph, 0);
    else _e.set(g.tum.x * ts * 0.6 + g.ph + (1 - born) * 3.0, g.tum.y * ts * 0.6, g.tum.z * ts * 0.6 + g.ph);
    _q.setFromEuler(_e);
    _m.compose(_v, _q, _s.setScalar(sc));
    pets.setMatrixAt(idx, _m);
  }
  const p0 = new V3(), n0 = new V3(), v0 = new V3(), pB = new V3(), vB = new V3(), cEx = new V3();
  // v5 'explode': the puffs blast out, hang for a beat, then GRAVITY takes them — they tumble down past the
  // summit's lip into the cloud sea and sink out of sight (no fading, no popping into petals)
  const EX_LIFE = 6.0, EX_DRAG = 2.0, EX_G = 9.8;
  function shatter(u, so = {}) {
    u = clamp(u);
    st.u = u;
    st.mode = so.mode ?? 'burst';
    st.sec = so.sec ?? SEC;
    st.groundY = so.groundY ?? 38.05; st.seaY = so.seaY ?? 26; st.lipZ = so.lipZ ?? 116.4;
    const ex = st.mode === 'explode';
    setRanges(ex ? (u > 0 ? 2 : 0) : u);      // explode: the whole plush goes at once
    debris.visible = u > 0;
    if (u <= 0) return;
    cEx.set(0, 0.48 * H, 0);
    const D0x = ex ? EX_LIFE / st.sec : D0, SHR = ex ? 0.35 / st.sec : 0.025;
    const gL = EX_G * kS / Math.max(0.2, root.scale.y);     // root space (the root carries the swell)
    root.updateMatrixWorld(true);
    rootInv.copy(root.matrixWorld).invert();
    relLo.multiplyMatrices(rootInv, body.matrixWorld);
    relUp.multiplyMatrices(rootInv, upper.matrixWorld);
    for (const pt of parts) if (!pt.skin) pt.rel = (pt.rel ?? new THREE.Matrix4()).multiplyMatrices(rootInv, pt.mesh.matrixWorld);
    if (so.toward) tgtL.set(...so.toward).applyMatrix4(rootInv); else tgtL.set(0, 0, 40);
    const up = st.mode === 'up';
    Gv.set(0, up ? 1.2 * kS : -9.8 * kS, 0);
    const PS = 0.42 * kS;
    for (const pt of parts) {
      const P = pt.P;
      for (let p = 0; p < P.n; p++) {
        const i = pt.off + p, r = puffR[i];
        const tau = u - (ex ? P.td[p] * 0.03 : P.td[p]);
        if (tau <= 0) { puffs.setMatrixAt(i, ZERO); for (let k = 0; k < PET; k++) pets.setMatrixAt(i * PET + k, ZERO); continue; }
        patchToRoot(pt, p, p0, n0);
        if (ex) {
          // radially out of its belly (a little upward), fast, then the drag holds them hanging in the air
          _v.copy(p0).sub(cEx).normalize();
          _v.x += r.jit.x * 0.6; _v.y += r.jit.y * 0.6 + 0.3; _v.z += r.jit.z * 0.6; _v.normalize();
          v0.copy(_v).multiplyScalar((5 + 7 * r.speed) * kS).addScaledVector(n0, 1.5 * kS);
        } else if (up) v0.copy(n0).multiplyScalar(2.5 * kS).add(_v.set(r.jit.x, 2 + r.up * 2, r.jit.z).multiplyScalar(kS));
        else {
          _v.copy(tgtL).sub(p0); _v.y = 0; _v.normalize();
          _v.x += r.jit.x * 0.8; _v.z += r.jit.z * 0.8; _v.normalize();
          v0.copy(_v).multiplyScalar((6 + 4 * r.speed) * kS).addScaledVector(n0, 3 * kS);
          v0.y += (13 + 6 * r.up) * kS;
        }
        const sz = H * P.r[p] * r.sc * 1.15;
        // where a puff is t seconds after it leaves the body (explode: drag, a short hang, then a free fall;
        // else ballistic). The fall starts with zero speed (C1), the hang varies per puff.
        const th = 0.3 + 0.45 * r.up;
        const at = (t, out) => {
          if (!ex) return out.copy(p0).addScaledVector(v0, t).addScaledVector(Gv, 0.5 * t * t);
          out.copy(p0).addScaledVector(v0, (1 - Math.exp(-EX_DRAG * t)) / EX_DRAG);
          const tf = Math.max(0, t - th);
          out.y -= 0.5 * gL * tf * tf;
          return out;
        };
        if (tau < D0x) {
          const t = tau * st.sec;
          at(t, _v);
          let grow = ex ? 0.7 * (0.6 + 0.4 * smooth(0, 0.01, tau)) * (1 + 0.35 * smooth(0, 0.9, t)) : 0.55 + 0.45 * smooth(0, 0.02, tau);
          if (ex) {
            // sinking into the cloud sea: gone a few metres under its surface
            _v2.copy(_v).applyMatrix4(root.matrixWorld);
            grow *= smooth(st.seaY - 7, st.seaY - 1, _v2.y);
          }
          const shrink = ex ? 1 : smooth(D0x, D0x - SHR, tau);
          // tumbling faster as it falls
          _q.setFromAxisAngle(r.axis, r.spin * (ex ? 0.25 * t + 0.35 * Math.max(0, t - th) ** 2 : t));
          if (grow * shrink > 1e-4) { _m.compose(_v, _q, _s.setScalar(sz * grow * shrink)); puffs.setMatrixAt(i, _m); } else puffs.setMatrixAt(i, ZERO);
        } else puffs.setMatrixAt(i, ZERO);
        const tb = D0x - SHR;
        if (ex || tau <= tb) { for (let k = 0; k < PET; k++) pets.setMatrixAt(i * PET + k, ZERO); continue; }
        const T = tb * st.sec;
        at(T, pB);
        for (let k = 0; k < PET; k++) {
          const g = petR[i * PET + k];
          if (ex) vB.copy(v0).multiplyScalar(Math.exp(-EX_DRAG * T)).addScaledVector(g.spread, 4 * kS);
          else vB.copy(v0).addScaledVector(Gv, T).addScaledVector(g.spread, 4 * kS);
          _v2.copy(pB).addScaledVector(g.spread, sz * 0.8);
          petalRain(i * PET + k, g, tau - tb, PS, u, _v2, vB);
        }
      }
    }
    puffs.instanceMatrix.needsUpdate = true;
    pets.instanceMatrix.needsUpdate = true;
  }

  // ---------- eyes / face ----------
  const _n = new V3();
  function placeBead(e, q, shape, blink) {
    const lx = clamp(q.look[0], -1, 1) * 0.012, ly = clamp(q.look[1], -1, 1) * 0.009;
    const x = e.s * EYE.x + lx, y = EYE.y + ly;
    faceN(x, y, _n);
    e.g.position.set(x, y, faceZ(x, y) + EYE.rz * 0.05);
    e.g.quaternion.setFromUnitVectors(_v.set(0, 0, 1), _n);
    const wide = shape === 'wide' ? 1.28 : shape === 'sad' ? 0.92 : shape === 'menace' ? 1.06 : 1;
    const by = Math.max(0.06, 1 - blink * 1.15);
    const r = EYE.r * wide;
    for (const m of [e.bead, e.men]) { m.scale.set(r, r * 1.05 * by, EYE.rz * wide); m.position.set(0, -r * 0.35 * (1 - by), 0); }
    e.bead.visible = shape !== 'menace';
    e.men.visible = shape === 'menace';
    e.hi.visible = by > 0.45;
    const hx = shape === 'menace' ? 0.3 * e.s * -1 : 0.36, hy = shape === 'menace' ? -0.28 : 0.4;
    e.hi.position.set(r * hx, r * hy * by, EYE.rz * wide * 0.78);
    e.hi.scale.set(r * 0.27, r * 0.23 * by, r * 0.12);
    return { lx, ly };
  }
  function setFace(q) {
    const blink = clamp(q.blink);
    let shape = q.eye in EYE_MODES || q.eye === 'wide' || q.eye === 'normal' ? q.eye : 'normal';
    const beadShape = shape === 'normal' || shape === 'wide' || shape === 'menace' || shape === 'sad';
    let mode = EYE_MODES[shape] ?? 0;
    if (beadShape && blink > 0.75) mode = 1;
    let look = { lx: 0, ly: 0 };
    for (const e of eyes) {
      e.g.visible = beadShape && blink <= 0.75;
      if (e.g.visible) look = placeBead(e, q, shape, blink);
      else { const lx = clamp(q.look[0], -1, 1) * 0.012, ly = clamp(q.look[1], -1, 1) * 0.009; look = { lx, ly }; e.g.position.set(e.s * EYE.x + lx, EYE.y + ly, faceZ(e.s * EYE.x, EYE.y)); }
      if (shape === 'sad' && mode === 4 && blink > 0.75) mode = 1;
    }
    if (shape === 'menace' && blink > 0.75) mode = 1;
    U.uMEyeM.value = mode === 5 && blink > 0.75 ? 1 : mode;
    U.uMEyeC.value.set(EYE.x, EYE.y, look.lx, look.ly);
    U.uMMouth.value = MOUTHS[q.mouth] ?? 0;
    U.uMBlush.value = clamp(q.blush ?? 1, 0, 1.5);
    // glint: the cold sheen + a four-point star at its left eye's outer upper corner
    const g = clamp(q.glint);
    BU.uMGlint.value = g;
    for (const e of eyes) {
      const on = e.s < 0 && g > 0.01;
      e.star.visible = on;
      if (on) {
        const sc = EYE.r * 3.6 * g * (0.85 + 0.15 * Math.sin(g * 9));
        e.star.position.set(e.s * EYE.r * 0.55, EYE.r * 0.6, EYE.rz * 1.6);
        e.star.scale.set(sc, sc, 1);
        e.star.rotation.z = g * 0.6;
      }
    }
  }
  function setFx(q) {
    U.uMGrey.value = clamp(q.grey ?? 0);
    if (q.greyFrom) U.uMGreyFrom.value.set(...q.greyFrom);
    U.uMGreyPlane.value = q.greyPlane ? 1 : 0;
    if (q.greyPlane) U.uMGreyN.value.set(...q.greyPlane).normalize();
    U.uMGreyR.value = q.greyR ?? H * 0.7;
    U.uMSeam.value = clamp(q.seam ?? 0);
    U.uMRim.value = Math.max(0, q.rim ?? 0);
    U.uMRimCol.value.setRGB(...(q.rimCol ?? [2.1, 1.05, 0.5]));
    U.uMDark.value = clamp(q.dark ?? 0);
    const sk = clamp(q.sunK ?? 0);
    U.uMSun.value = sk;
    // v5d: retint the "sun" gradient (e.g. to the cloud sea's white → lavender, so it passes for a cloud) and scale the corona
    if (q.sunA) U.uMSunA.value.setRGB(...q.sunA); else U.uMSunA.value.setRGB(1.42, 1.38, 1.26);
    if (q.sunB) U.uMSunB.value.setRGB(...q.sunB); else U.uMSunB.value.setRGB(1.22, 1.06, 0.84);
    BU.uMGrey.value = U.uMGrey.value;
    // the ink thins a little on the fake sun (it is still the game's black-rimmed sun)
    const lw = lineW * (1 - 0.45 * sk) * (q.lineK ?? 1);   // v5d: lineK thins the ink (as a cloud: the cloud sea's weight)
    body.userData.line = lw; for (const a of arms) a.m.userData.line = lw; for (const l of legs) l.m.userData.line = lw;
    const ck = sk * (q.corona ?? 1);
    corona.visible = ck > 0.005;
    corona.material.uniforms.uA.value = ck * 1.3;
    corona.material.uniforms.uSize.value = H * 0.72 * (0.9 + 0.1 * sk);
  }
  // seam stuffing pops out where the seam front has passed
  const _sp = new V3();
  function setStuffing(q) {
    const sv = clamp(q.seam ?? 0);
    for (const S of stuffing) {
      S.im.visible = sv > 0.001;
      if (!S.im.visible) continue;
      S.im.parent.updateWorldMatrix(true, false);
      const Mw = S.im.parent.matrixWorld;
      const gw = 0.14 * U.uMGreyR.value + 1.5, front = sv * (U.uMGreyR.value + gw);
      S.list.forEach((a, i) => {
        _sp.copy(a.p).applyMatrix4(Mw);
        const gd = q.greyPlane ? Math.abs(_sp.clone().sub(U.uMGreyFrom.value).dot(U.uMGreyN.value)) : _sp.distanceTo(U.uMGreyFrom.value);
        const k = (1 - smooth(front - gw * 1.4, front - gw * 0.2, gd)) * smooth(0.1, 0.5, sv);
        const s = a.s * Math.max(0.0001, k) * (1 + 0.15 * Math.sin(i * 1.7));
        _v.copy(a.p).addScaledVector(a.n, 0.004 + 0.006 * k);
        _q.setFromUnitVectors(_v2.set(0, 1, 0), a.n);
        _m.compose(_v, _q, _s.set(s, s * 0.8, s));
        S.im.setMatrixAt(i, k > 0.01 ? _m : ZERO);
      });
      S.im.instanceMatrix.needsUpdate = true;
    }
  }

  const api = {
    root, H, W: 0.644 * H, Wtotal: 0.85 * H, body, arms, legs, eyes, unit, upper, lower, tilt, uniforms: U, mats, debris, puffs, petals: pets, corona,
    gripL: arms[0].grip, gripR: arms[1].grip,
    stats: { verts: G.body.verts + 2 * G.arm.verts + 2 * G.leg.verts, tris: G.body.tris + 2 * G.arm.tris + 2 * G.leg.tris, puffs: NP, petals: NP * PET, geoMs: G.ms, buildMs: 0 },
    pose(p = {}) {
      const q = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, sy: 1, armL: [0, 0], armR: [0, 0], eye: 'normal', blink: 0, look: [0, 0], mouth: 'smile', blush: 1, glint: 0, shatter: 0, hold: null, ...p };
      root.position.set(...q.pos);
      root.rotation.set(0, q.yaw, 0);
      root.scale.setScalar(1 + (q.swell ?? 0));          // v4: it swells up before it explodes
      tilt.rotation.set(q.pitch, 0, q.roll, 'ZXY');
      const sy = clamp(q.sy, 0.3, 3), sx = 1 / Math.sqrt(sy);
      squash.scale.set(sx, sy, sx);
      b1.rotation.set(q.bend ?? 0.45 * smooth(0.5, 1.4, q.pitch), 0, 0);   // auto waist bow as it pitches forward
      [q.armL, q.armR].forEach((v, i) => {
        const a = arms[i], raise = v?.[0] ?? 0, fwd = v?.[1] ?? 0;
        const inward = v?.[2] ?? 0.5 * smooth(0.2, 1.4, fwd) * (1 - smooth(0.6, 1.3, raise));
        a.piv.rotation.set(-fwd, -a.s * inward, a.s * raise, 'YXZ');
        // contact shading on the body: the arm's segment in the upper frame
        a.piv.updateMatrix();
        _v.set(ARM.hx * a.s, ARM.hy, 0).applyMatrix4(a.piv.matrix);
        U.uMArmB.value[i].copy(_v); U.uMArmA.value[i].copy(a.piv.position);
      });
      setFx(q);
      setFace(q);
      const sh = clamp(q.shatter);
      setStuffing(sh > 0 ? { ...q, seam: 0 } : q);
      if (sh > 0) corona.visible = false;
      // grips: each in its own paw, or both in one paw (hold 'L' | 'R') so their midpoint sits in that paw
      arms[0].grip.position.copy(arms[0].home); arms[1].grip.position.copy(arms[1].home);
      if (q.hold === 'L' || q.hold === 'R') {
        root.updateMatrixWorld(true);
        const src = q.hold === 'L' ? arms[0] : arms[1], dst = q.hold === 'L' ? arms[1] : arms[0];
        src.grip.getWorldPosition(_v);
        dst.grip.position.copy(dst.piv.worldToLocal(_v));
      }
      shatter(sh, { mode: q.shatterMode, toward: q.shatterToward, sec: q.shatterSec, groundY: q.groundY, seaY: q.seaY, lipZ: q.lipZ });
      // the eyes go last: they shrink and pop into a sparkle
      if (sh > 0) {
        for (const e of eyes) {
          const te = TD_EYE + (e.s > 0 ? 0.012 : 0);
          const k = smooth(te, te + 0.02, sh);
          e.g.visible = sh < te + 0.07;
          e.g.scale.setScalar(1 - k);
          if (e.g.visible && sh > te - 0.01) {
            const f = smooth(te - 0.01, te + 0.015, sh) * smooth(te + 0.07, te + 0.03, sh);
            e.g.scale.setScalar(Math.max(1 - k, 0.0001));
            e.star.visible = f > 0.01;
            const s0 = EYE.r * 7 * f / Math.max(1 - k, 0.05);
            e.star.scale.set(s0, s0, 1); e.star.position.set(0, 0, EYE.rz * 2); e.star.rotation.z = sh * 4;
          }
        }
      } else for (const e of eyes) e.g.scale.setScalar(1);
      return api;
    },
    shatter(u, so) { shatter(u, so); return api; },
    spillPoints(out = []) {
      root.updateMatrixWorld(true);
      out.length = 0;
      const push = (obj, x, y, z, dx, dz, w) => {
        const p = new V3(x, y, z).applyMatrix4(obj.matrixWorld);
        const d = new V3(dx, 0, dz).transformDirection(obj.matrixWorld);
        out.push({ p: p.toArray(), dir: [d.x, d.z], w: w * H });
      };
      push(upper, 0, 0.985, 0.08, 0, 1, 0.2); push(upper, 0, 0.985, -0.08, 0, -1, 0.2);
      push(upper, -0.2, 0.93, 0, -1, 0, 0.14); push(upper, 0.2, 0.93, 0, 1, 0, 0.14);
      push(upper, -0.27, 0.66, 0.02, -1, 0.2, 0.15); push(upper, 0.27, 0.66, 0.02, 1, 0.2, 0.15);
      for (const a of arms) push(a.piv, a.s * 0.06, 0.03, 0, a.s, 0, 0.08);
      return out;
    },
    belt(out = {}) {
      lower.updateWorldMatrix(true, false);
      const c = new V3(0, 0.4, 0.015).applyMatrix4(lower.matrixWorld);
      out.c = c.toArray();
      out.n = new V3(0, 1, 0).transformDirection(lower.matrixWorld).toArray();
      out.r = new V3(0.37, 0.4, 0.015).applyMatrix4(lower.matrixWorld).distanceTo(c);
      return out;
    },
    eyeWorld(i, out = new V3()) { eyes[i].g.updateWorldMatrix(true, false); return out.setFromMatrixPosition(eyes[i].g.matrixWorld); },
    // the highest world point of butt cheek i (for staging the fake sun: put the root so this sits just above the clouds)
    cheekTop(i, out = new V3()) {
      lower.updateWorldMatrix(true, false);
      const e = lower.matrixWorld.elements, r = [CHEEK.rx, CHEEK.ry, CHEEK.rz];
      const k = Math.hypot(e[1] * r[0], e[5] * r[1], e[9] * r[2]);
      out.set(i === 0 ? -CHEEK.x : CHEEK.x, CHEEK.y, CHEEK.z).applyMatrix4(lower.matrixWorld);
      // the support point in +y: c + A·(r² ∘ Aᵀŷ)/|r ∘ Aᵀŷ|
      const ax = e[1] * r[0] * r[0] / k, ay = e[5] * r[1] * r[1] / k, az = e[9] * r[2] * r[2] / k;
      return out.add(new V3(ax, ay, az).applyMatrix3(new THREE.Matrix3().setFromMatrix4(lower.matrixWorld)));
    },
    cheekWorld(i, out = new V3()) { lower.updateWorldMatrix(true, false); return out.set(i === 0 ? -CHEEK.x : CHEEK.x, CHEEK.y, CHEEK.z - CHEEK.rz).applyMatrix4(lower.matrixWorld); },
    faceWorld(out = new V3()) { upper.updateWorldMatrix(true, false); return out.set(0, F.cy, F.z0).applyMatrix4(upper.matrixWorld); },
  };
  api.pose();
  api.stats.buildMs = performance.now() - t0 + G.ms;
  return api;
}
