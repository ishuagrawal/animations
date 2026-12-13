// Cloud layouts for the painted sky. Each cloud is a little 3D cauliflower: hand-placed "core"
// spheres give the big designed shape, then every sphere sprouts smaller spheres on its surface
// (the second generation mostly around its outline), two generations deep; the sky shader adds a
// third, finer scale as a ring of bulges on every sphere's rim. The shader treats the spheres as
// one height field (a smooth union), so the result reads as one mass with lobes on lobes, not a
// stack of discs. Spheres that can never be seen are culled, then everything is binned into a
// coarse grid so a pixel only visits the few spheres that can touch it.
//
// Units: a cloud lives on a flat card at infinity. x/y are angular offsets (radians) from the
// card's centre direction, z points toward the viewer (only used for occlusion between lobes).
import { rng, noise1 } from '../kit.js';

const TAU = Math.PI * 2;

// grow(seed, cores, P) → [{x,y,z,r,l}] — l is the generation (0 = core)
function grow(seed, cores, P) {
  const R = rng(seed);
  const all = cores.map(([x, y, z, r]) => ({ x, y, z, r, l: 0 }));
  let gen = all.slice();
  for (let l = 0; l < P.kids.length; l++) {
    const next = [];
    for (const p of gen) {
      const n = Math.max(1, Math.round(P.kids[l] * (0.75 + 0.5 * R())));
      for (let k = 0; k < n; k++) {
        let dx = 0, dy = 1, dz = 0;
        for (let tries = 0; tries < 60; tries++) {
          const a = R() * TAU, cz = R() * 2 - 1, s = Math.sqrt(1 - cz * cz);
          dx = Math.cos(a) * s; dy = Math.sin(a) * s; dz = cz;
          if (dz >= P.zMin[l] && dz <= P.zMax[l] && dy >= P.yMin[l]) break;
        }
        // optional sideways squash (wide, flat clouds) and a lean
        dx *= P.wide ?? 1;
        const r = p.r * P.ratio[l] * (0.72 + 0.56 * R());
        const o = p.r * P.out[l] * (0.9 + 0.2 * R());
        const c = { x: p.x + dx * o, y: p.y + dy * o * (P.flat ?? 1), z: p.z + dz * o, r, l: l + 1 };
        if (c.y - c.r * (P.baseSink ?? 0.15) < P.base) continue; // keep the base flat
        if (P.keep && !P.keep(c)) continue;
        next.push(c);
      }
    }
    all.push(...next);
    gen = next;
  }
  return all;
}

// height of sphere s at (x,y) or -Infinity
const hAt = (s, x, y) => {
  const dx = (x - s.x) / s.r, dy = (y - s.y) / s.r, q = dx * dx + dy * dy;
  return q >= 1 ? -Infinity : s.z + s.r * Math.sqrt(1 - q);
};

// drop spheres that are hidden behind others everywhere on their disc
function cull(S) {
  const cs = 0.02, bins = new Map();
  const key = (i, j) => i * 73856093 ^ j * 19349663;
  S.forEach((s, idx) => {
    for (let i = Math.floor((s.x - s.r) / cs); i <= Math.floor((s.x + s.r) / cs); i++)
      for (let j = Math.floor((s.y - s.r) / cs); j <= Math.floor((s.y + s.r) / cs); j++) {
        const k = key(i, j);
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(idx);
      }
  });
  const pts = [[0, 0]];
  for (let a = 0; a < 6; a++) pts.push([0.55 * Math.cos(a * TAU / 6), 0.55 * Math.sin(a * TAU / 6)]);
  for (let a = 0; a < 14; a++) pts.push([0.9 * Math.cos((a + 0.5) * TAU / 14), 0.9 * Math.sin((a + 0.5) * TAU / 14)]);
  return S.filter((s, idx) => {
    if (s.l === 0) return true;
    for (const [px, py] of pts) {
      const x = s.x + px * s.r, y = s.y + py * s.r, h = hAt(s, x, y);
      let top = true;
      for (const j of bins.get(key(Math.floor(x / cs), Math.floor(y / cs))) || []) {
        if (j !== idx && hAt(S[j], x, y) > h + 1e-5) { top = false; break; }
      }
      if (top) return true;
    }
    return false;
  });
}

// ---------------------------------------------------------------- the cloudscape
// mode 0: a card facing the viewer at (az, el); mode 1: the horizon band in (az, el) itself
export function buildClouds() {
  const C = [];

  // 1. the far horizon bank: a long, low wall of heaped cumulus on one flat base, rising into a
  // few distant towers and dipping into gaps here and there
  {
    const R = rng(31);
    const cores = [];
    const env = (az) => {
      const n = noise1(az * 3.1 + 4.0) * 0.65 + noise1(az * 7.3 + 1.0) * 0.35;
      return Math.max(0, n - 0.3) / 0.7;
    };
    for (let az = -1.8; az < 1.8; ) {
      const e = env(az);
      const r = 0.008 + 0.034 * Math.pow(e, 1.6) * (0.8 + 0.4 * R());
      if (e > 0.08) cores.push([az, -0.004 + r * (0.35 + 0.25 * R()), R() * 0.01, r]);
      az += Math.max(0.006, r * (0.55 + 0.3 * R()));
    }
    const S = cull(grow(32, cores, { kids: [5, 3], ratio: [0.5, 0.48], out: [0.75, 0.8], zMin: [-0.2, -0.25], zMax: [0.7, 0.4], yMin: [-0.15, -0.3], base: -0.004, wide: 1.3 }));
    C.push({ name: 'bank', mode: 1, az: 0, el: 0, S, cell: 0.01, base: -0.004, haze: 0.6, gmix: 0.5, noCores: true });
  }

  // 2. small fair-weather cumulus scattered low in the sky
  const puff = (seed, az, el, w, h, n, haze) => {
    const R = rng(seed);
    const cores = [];
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1) - 0.5;
      const r = h * (0.55 + 0.45 * Math.cos(u * Math.PI)) * (0.85 + R() * 0.3);
      cores.push([u * w + (R() - 0.5) * w * 0.15, -h * 0.35 + r * 0.55, R() * 0.01, r]);
    }
    const S = cull(grow(seed + 1, cores, { kids: [7, 5], ratio: [0.52, 0.48], out: [0.72, 0.78], zMin: [-0.3, -0.3], zMax: [0.75, 0.45], yMin: [-0.35, -0.45], base: -h * 0.45 }));
    C.push({ name: 'puff' + seed, mode: 0, az, el, S, cell: Math.max(0.006, h * 0.12), base: -h * 0.45, haze, gmix: 0.55 });
  };
  puff(41, 0.66, 0.11, 0.2, 0.05, 4, 0.3);   // right of the sun, frames the right edge
  puff(51, 0.08, 0.175, 0.15, 0.036, 4, 0.25); // a small one between the tower and the sun
  puff(61, -1.0, 0.09, 0.22, 0.045, 4, 0.3);  // far left
  puff(71, 0.25, 0.062, 0.17, 0.024, 5, 0.4); // low, near the sun

  // 3. the hero: a towering summer cumulonimbus rising from behind the horizon — a wide boiling
  // body, a narrower neck and a broad cauliflower head that overhangs it on both sides
  {
    const cores = [
      // body, on a flat base, spreading a little at the foot
      [-0.34, -0.29, -0.08, 0.06], [0.33, -0.29, -0.07, 0.065],
      [-0.22, -0.25, -0.05, 0.085], [-0.08, -0.245, 0.02, 0.115], [0.07, -0.24, 0.03, 0.12], [0.21, -0.255, -0.03, 0.095],
      // lower tower
      [-0.11, -0.12, 0.0, 0.115], [0.06, -0.11, 0.02, 0.125], [0.2, -0.14, -0.05, 0.075],
      // neck
      [-0.03, 0.01, 0.02, 0.12], [0.11, 0.02, -0.02, 0.095], [-0.15, 0.0, -0.06, 0.07],
      // head: broad, overhanging both sides
      [-0.13, 0.14, 0.0, 0.115], [0.04, 0.135, 0.03, 0.135], [0.2, 0.15, -0.02, 0.105], [-0.26, 0.11, -0.06, 0.07], [0.31, 0.11, -0.06, 0.065],
      // crown
      [-0.07, 0.26, 0.0, 0.115], [0.1, 0.27, -0.01, 0.1], [-0.2, 0.235, -0.04, 0.075], [0.22, 0.25, -0.05, 0.065],
      // top
      [0.0, 0.355, -0.03, 0.085], [-0.13, 0.33, -0.05, 0.06],
    ].map(([x, y, z, r]) => [x * 1.1, y, z, r * 0.95]);
    const S = cull(grow(9, cores, { kids: [7, 5], ratio: [0.48, 0.45], out: [0.72, 0.78], zMin: [-0.3, -0.35], zMax: [0.75, 0.4], yMin: [-0.55, -0.6], base: -0.31 }));
    C.push({ name: 'hero', mode: 0, az: -0.42, el: 0.30, S, cell: 0.012, base: -0.31, haze: 0.32, gmix: 0.5 });
  }
  return C;
}

// pack the clouds into two float textures: a cell table (start, count) per grid cell, and the
// per-cell sphere lists (x, y, r, z). Each cloud's cores, then its first-generation lobes, are
// also listed once more: the cores alone give the "mass" normal, cores + lobes the cast shadows
// and the "lobe" normal. ext = how far past its radius a sphere's rim bulges can reach.
export function packClouds(C, ext = 1) {
  const LW = 1024, CW = 256;
  const cells = [], list = [];
  for (const c of C) {
    c.S.sort((a, b) => a.l - b.l);
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const s of c.S) { const r = s.r * ext; u0 = Math.min(u0, s.x - r); v0 = Math.min(v0, s.y - r); u1 = Math.max(u1, s.x + r); v1 = Math.max(v1, s.y + r); }
    v0 = Math.max(v0, c.base - 0.01);
    const cs = c.cell, gx = Math.ceil((u1 - u0) / cs), gy = Math.ceil((v1 - v0) / cs);
    const bucket = Array.from({ length: gx * gy }, () => []);
    for (const s of c.S) {
      const r = s.r * ext;
      const i0 = Math.max(0, Math.floor((s.x - r - u0) / cs)), i1 = Math.min(gx - 1, Math.floor((s.x + r - u0) / cs));
      const j0 = Math.max(0, Math.floor((s.y - r - v0) / cs)), j1 = Math.min(gy - 1, Math.floor((s.y + r - v0) / cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        // circle vs cell rectangle
        const cx = Math.max(u0 + i * cs, Math.min(s.x, u0 + (i + 1) * cs)), cy = Math.max(v0 + j * cs, Math.min(s.y, v0 + (j + 1) * cs));
        if ((cx - s.x) ** 2 + (cy - s.y) ** 2 < r * r) bucket[j * gx + i].push(s);
      }
    }
    c.cellOff = cells.length;
    c.gx = gx; c.gy = gy; c.u0 = u0; c.v0 = v0; c.u1 = u1; c.v1 = v1;
    let maxN = 0;
    for (const b of bucket) {
      cells.push([list.length, b.length]);
      maxN = Math.max(maxN, b.length);
      for (const s of b) list.push([s.x, s.y, s.r, s.z]);
    }
    // cores (the global form) followed by the first-generation lobes: together, the shadow casters
    c.coreStart = list.length;
    const cores = c.S.filter((s) => s.l === 0), lobes = c.S.filter((s) => s.l === 1);
    c.coreCount = c.noCores ? 0 : Math.min(32, cores.length);
    c.castCount = c.noCores ? 0 : Math.min(256, cores.length + lobes.length);
    if (!c.noCores) for (const s of [...cores, ...lobes]) list.push([s.x, s.y, s.r, s.z]);
    c.maxN = maxN;
  }
  const LH = Math.ceil(list.length / LW), CH = Math.ceil(cells.length / CW);
  const L = new Float32Array(LW * LH * 4), CE = new Float32Array(CW * CH * 4);
  list.forEach((e, i) => L.set(e, i * 4));
  cells.forEach((e, i) => { CE[i * 4] = e[0]; CE[i * 4 + 1] = e[1]; });
  return { list: L, LW, LH, cells: CE, CW, CH, entries: list.length };
}
