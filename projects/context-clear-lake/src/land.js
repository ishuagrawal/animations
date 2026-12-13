// The spit of land and the tree, drawn as vectors every frame (crisp at any zoom, sways in the wind).
// All geometry is generated once from fixed seeds. Units: metres on the plane Z = ZS (spit) / ZT (tree).
import { rng, lerp, clamp, TAU } from './core.js';
import { at } from './cam.js';
import { css, mixc } from './looks.js';

export const ZS = 14;          // depth of the shoreline cut-out
export const ZT = 15.6;        // tree
export const ZB = 17.5;        // back bank
export const TREE_X = 4.6;
export const XMAX = 30;

// ground height along the spit (x = 0 is the tip, land extends to +x)
export function ground(x) {
  if (x <= 0) return 0;
  const lip = 0.16 * (1 - Math.exp(-x / 0.22));
  return lip + 0.055 * x + 0.10 * Math.sin(x * 0.7 + 0.4) * Math.min(1, x / 2) + 0.05 * Math.sin(x * 2.1) * Math.min(1, x / 3) + 0.004 * x * x;
}
const groundBack = x => (x <= 1.2 ? 0 : 0.35 * (1 - Math.exp(-(x - 1.2) / 0.8)) + 0.09 * (x - 1.2) + 0.14 * Math.sin(x * 0.5 + 2) + 0.006 * (x - 1.2) ** 2);

// ---------------------------------------------------------------- generated geometry
const R = rng(20261109);
const blades = [];
for (let i = 0; i < 9000; i++) {
  const x = Math.pow(R(), 0.8) * XMAX * 0.62 + 0.04;
  const depth = R();                       // 0 = on the crest, 1 = low on the face
  blades.push({ x, drop: depth * depth * 0.42, h: lerp(0.06, 0.30, R() * R()) * (1.1 - depth * 0.5), lean: (R() - 0.5) * 0.9, w: lerp(0.0035, 0.009, R()), tone: R(), ph: R() * TAU, sel: R(), flower: R(), hue: R() });
}
blades.sort((a, b) => b.drop - a.drop);
const rocks = [];
for (let i = 0; i < 16; i++) {
  const x = i < 8 ? lerp(-0.12, 1.6, R()) : lerp(1.6, 14, R());
  rocks.push({ x, w: lerp(0.10, 0.34, R() * R() + 0.1), h: lerp(0.05, 0.16, R()), sk: (R() - 0.5) * 0.5, n: R() });
}
const reeds = [];
for (let i = 0; i < 26; i++) reeds.push({ x: lerp(-0.75, 0.55, R()) + (i > 18 ? 2.2 + R() * 3 : 0), h: lerp(0.35, 1.0, R()), lean: (R() - 0.6) * 0.5, ph: R() * TAU, head: R(), sel: R() });

// tree: recursive branches, leaf clusters at the ends
const tree = { segs: [], dabs: [], tips: [] };
(function gen() {
  const T = rng(77123);
  const branch = (x, y, ang, len, wid, depth) => {
    const n = 3;
    let cx = x, cy = y, a = ang, w = wid;
    for (let i = 0; i < n; i++) {
      a += (T() - 0.5) * 0.22 + (Math.PI / 2 - a) * 0.04;
      const nx = cx + Math.cos(a) * len / n, ny = cy + Math.sin(a) * len / n;
      const w1 = w * (1 - 0.34 / n);
      tree.segs.push({ x0: cx, y0: cy, x1: nx, y1: ny, w0: w, w1, depth });
      cx = nx; cy = ny; w = w1;
    }
    if (depth >= 6 || w < 0.012) { tree.tips.push({ x: cx, y: cy, depth }); return; }
    if (depth >= 3) tree.tips.push({ x: cx, y: cy, depth });
    const kids = depth === 0 ? 3 : T() < 0.35 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const spread = (k - (kids - 1) / 2) * lerp(0.55, 0.85, T()) + (T() - 0.5) * 0.3;
      branch(cx, cy, a + spread, len * lerp(0.66, 0.80, T()), w * lerp(0.60, 0.72, T()), depth + 1);
    }
  };
  branch(0, 0, Math.PI / 2 + 0.12, 1.55, 0.36, 0);
  for (const tip of tree.tips) {
    const cr = lerp(0.42, 0.78, T()) * (tip.depth >= 5 ? 1 : 0.8);
    const cz = T();
    const n = Math.round(lerp(64, 96, T()));
    for (let i = 0; i < n; i++) {
      const ra = Math.sqrt(T()) * cr, th = T() * TAU;
      const dx = Math.cos(th) * ra, dy = Math.sin(th) * ra * 0.8;
      tree.dabs.push({ x: tip.x + dx, y: tip.y + dy + 0.1, nx: dx / cr, ny: dy / cr, r: lerp(0.035, 0.10, T() * T() + 0.08), rot: T() * Math.PI, z: cz + T() * 0.2, k: T(), ph: T() * TAU, sel: T() });
    }
  }
  tree.dabs.sort((a, b) => a.z - b.z);
  let minx = 1e9, maxx = -1e9, maxy = 0;
  for (const d of tree.dabs) { minx = Math.min(minx, d.x); maxx = Math.max(maxx, d.x); maxy = Math.max(maxy, d.y); }
  tree.bounds = { minx, maxx, maxy };
})();
export const TREE = tree;

// ---------------------------------------------------------------- drawing
function profile(ctx, g, x0, x1, step, below = -0.05) {
  ctx.beginPath();
  ctx.moveTo(x0, below);
  for (let x = x0; x <= x1 + 1e-6; x += step) ctx.lineTo(x, g(x));
  ctx.lineTo(x1, below);
  ctx.closePath();
}

// pal = look.p ; t = time (wind); o = { grow: 0..1 extra multiplier for grass/flowers }
export function drawBack(ctx, c, pal) {
  at(ctx, c, 0, 0, ZB, () => {
    profile(ctx, groundBack, 1.2, XMAX + 12, 0.25);
    const g = ctx.createLinearGradient(0, 0, 0, 2.6);
    g.addColorStop(0, css(pal.ground[0])); g.addColorStop(1, css(mixc(pal.ground[1], pal.ground[2], 0.25)));
    ctx.fillStyle = g; ctx.fill();
    // lit crest
    ctx.beginPath();
    for (let x = 1.2; x <= XMAX + 12; x += 0.25) ctx.lineTo(x, groundBack(x));
    ctx.lineWidth = 0.05; ctx.strokeStyle = css(mixc(pal.grass[1], pal.grass[2], 0.5), 0.55 * pal.grassAmt + 0.15); ctx.stroke();
  });
}

export function drawSpit(ctx, c, pal, t, o = {}) {
  const grow = o.grow ?? 1;
  at(ctx, c, 0, 0, ZS, (_, p) => {
    const px = 1 / p.s;                                   // one pixel in metres
    const visL = (-p.x) * px - 0.6, visR = (1920 - p.x) * px + 0.6;
    const x1 = Math.min(XMAX, visR);
    // body
    profile(ctx, ground, 0, x1, 0.04, -0.03);
    const g = ctx.createLinearGradient(0, -0.03, 0, 1.3);
    g.addColorStop(0, css(pal.ground[0])); g.addColorStop(0.35, css(pal.ground[1])); g.addColorStop(1, css(mixc(pal.ground[1], pal.ground[2], 0.6)));
    ctx.fillStyle = g; ctx.fill();
    // strata on the face of the bank
    ctx.save(); profile(ctx, ground, 0, x1, 0.04, -0.03); ctx.clip();
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      for (let x = 0; x <= x1; x += 0.12) ctx.lineTo(x, ground(x) * (0.2 + i * 0.16) + 0.012 * Math.sin(x * (5 + i) + i * 2));
      ctx.lineWidth = 0.014 + 0.006 * i; ctx.strokeStyle = css(i % 2 ? pal.ground[2] : pal.ground[0], i % 2 ? 0.22 : 0.4); ctx.stroke();
    }
    ctx.restore();
    // wet edge
    ctx.fillStyle = css(pal.ground[0], 0.75);
    ctx.fillRect(0, -0.03, x1, 0.05);
    // rocks
    for (const r of rocks) {
      if (r.x < visL || r.x > visR) continue;
      const gy = -0.012;
      ctx.beginPath();
      ctx.moveTo(r.x - r.w * 0.5, gy - 0.01);
      ctx.lineTo(r.x - r.w * 0.42 + r.sk * 0.05, gy + r.h * 0.6);
      ctx.lineTo(r.x - r.w * 0.1 + r.sk * 0.1, gy + r.h);
      ctx.lineTo(r.x + r.w * 0.28 + r.sk * 0.1, gy + r.h * 0.86);
      ctx.lineTo(r.x + r.w * 0.5, gy + r.h * 0.3);
      ctx.lineTo(r.x + r.w * 0.52, gy - 0.01);
      ctx.closePath();
      ctx.fillStyle = css(pal.rock[0]); ctx.fill();
      // top facet catching the light
      ctx.beginPath();
      const s = pal.side;
      ctx.moveTo(r.x - r.w * 0.42 + r.sk * 0.05, gy + r.h * 0.6);
      ctx.lineTo(r.x - r.w * 0.1 + r.sk * 0.1, gy + r.h);
      ctx.lineTo(r.x + r.w * 0.28 + r.sk * 0.1, gy + r.h * 0.86);
      ctx.lineTo(r.x + r.w * (0.05 + 0.12 * s), gy + r.h * 0.5);
      ctx.closePath();
      ctx.fillStyle = css(mixc(pal.rock[0], pal.rock[1], 0.45 + 0.4 * r.n)); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r.x - r.w * 0.42 + r.sk * 0.05, gy + r.h * 0.6);
      ctx.lineTo(r.x - r.w * 0.1 + r.sk * 0.1, gy + r.h);
      ctx.lineTo(r.x + r.w * 0.28 + r.sk * 0.1, gy + r.h * 0.86);
      ctx.lineWidth = Math.max(1.2 * px, 0.008); ctx.strokeStyle = css(pal.rock[2], 0.8 * pal.rimAmt + 0.1); ctx.stroke();
    }
    // reeds at the tip
    for (const r of reeds) {
      if (r.x < visL || r.x > visR) continue;
      const base = Math.max(0, ground(r.x)) - 0.01;
      const sway = Math.sin(t * 0.9 + r.ph) * 0.05 + Math.sin(t * 2.3 + r.ph * 2) * 0.015;
      const tx = r.x + (r.lean + sway) * r.h, ty = base + r.h;
      ctx.beginPath();
      ctx.moveTo(r.x, base);
      ctx.quadraticCurveTo(r.x + r.lean * r.h * 0.2, base + r.h * 0.6, tx, ty);
      ctx.lineWidth = Math.max(1.3 * px, 0.011); ctx.lineCap = 'round';
      ctx.strokeStyle = css(mixc(pal.grass[0], pal.grass[1], 0.35 + 0.4 * r.head)); ctx.stroke();
      if (r.head > 0.45) {
        ctx.beginPath();
        ctx.ellipse(tx, ty - 0.02, 0.016, 0.06, -(r.lean + sway) * 0.8, 0, TAU);
        ctx.fillStyle = css(mixc(pal.ground[1], pal.grass[2], 0.3 * pal.rimAmt)); ctx.fill();
      }
    }
    // grass, back to front (low on the face first), three tones + lit tips, a few flowers
    const amt = pal.grassAmt * grow;
    const wind = x => Math.sin(t * 1.1 + x * 0.9) * 0.10 + Math.sin(t * 2.7 + x * 2.3) * 0.04;
    for (const b of blades) {
      if (b.sel > amt * 1.05 || b.x < visL || b.x > visR) continue;
      const gy = ground(b.x) - b.drop * Math.min(1, ground(b.x) / 0.2);
      if (gy < 0.01) continue;
      const h = b.h * (0.55 + 0.45 * Math.min(1, amt)) * (0.5 + 0.5 * Math.min(1, b.x / 0.5));
      const lean = (b.lean * 0.35 + wind(b.x) * (0.6 + b.tone)) * h;
      const tx = b.x + lean, ty = gy + h;
      const lit = clamp(b.tone * 0.7 + (1 - b.drop / 0.42) * 0.55 - 0.15);
      const col = lit < 0.5 ? mixc(pal.grass[0], pal.grass[1], lit * 2) : mixc(pal.grass[1], pal.grass[2], (lit - 0.5) * 2);
      const bw = Math.max(b.w, 0.9 * px);
      ctx.beginPath();
      ctx.moveTo(b.x - bw, gy - 0.01);
      ctx.quadraticCurveTo(b.x - bw * 0.4 + lean * 0.3, gy + h * 0.6, tx, ty);
      ctx.quadraticCurveTo(b.x + bw * 0.6 + lean * 0.35, gy + h * 0.55, b.x + bw, gy - 0.01);
      ctx.closePath();
      ctx.fillStyle = css(col); ctx.fill();
      if (b.flower < 0.075 * pal.flower * grow && b.drop < 0.2 && b.x > 0.3) {
        const fc = b.hue < 0.4 ? [1, 0.98, 0.9] : b.hue < 0.7 ? [1, 0.86, 0.4] : b.hue < 0.88 ? [1, 0.62, 0.72] : [0.75, 0.8, 1];
        const lc = [fc[0] * lerp(pal.amb[0], 1, 0.45), fc[1] * lerp(pal.amb[1], 1, 0.45), fc[2] * lerp(pal.amb[2], 1, 0.45)];
        ctx.beginPath(); ctx.arc(tx, ty, Math.max(0.018, 1.2 * px), 0, TAU); ctx.fillStyle = css(lc); ctx.fill();
      }
    }
    // rim light along the crest facing the light
    ctx.beginPath();
    for (let x = 0.02; x <= Math.min(x1, 4); x += 0.04) ctx.lineTo(x, ground(x));
    ctx.lineWidth = Math.max(1.2 * px, 0.01); ctx.strokeStyle = css(pal.rim, 0.35 * pal.rimAmt); ctx.stroke();
  });
}

// leaf: 0..1 share of leaves present (the drain removes them); returns nothing
export function drawTree(ctx, c, pal, t, o = {}) {
  const leaf = (o.leaf ?? 1) * pal.leafAmt;
  at(ctx, c, TREE_X, ground(TREE_X) * 0.8, ZT, (_, p) => {
    const px = 1 / p.s;
    const s = pal.side;
    const sway = (x, y, ph) => Math.sin(t * 0.8 + ph + y * 0.5) * 0.012 * y;
    // branches: dark body, lit strip on the light side
    ctx.lineCap = 'round';
    for (const g of tree.segs) {
      const wv0 = sway(g.x0, g.y0, 0), wv1 = sway(g.x1, g.y1, 0);
      ctx.beginPath(); ctx.moveTo(g.x0 + wv0, g.y0); ctx.lineTo(g.x1 + wv1, g.y1);
      ctx.lineWidth = Math.max((g.w0 + g.w1) / 2, 1.1 * px); ctx.strokeStyle = css(pal.trunk[0]); ctx.stroke();
      if (g.depth < 4) {
        const off = s * (g.w0 + g.w1) / 4 * 0.6;
        ctx.beginPath(); ctx.moveTo(g.x0 + wv0 + off, g.y0); ctx.lineTo(g.x1 + wv1 + off, g.y1);
        ctx.lineWidth = Math.max((g.w0 + g.w1) / 2 * 0.3, 0.8 * px); ctx.strokeStyle = css(pal.trunk[1], 0.3 + 0.6 * pal.rimAmt); ctx.stroke();
      }
    }
    if (leaf <= 0.002 || !pal.leaf) return;
    const L = pal.leaf;
    const lx = -s * 0.75, ly = 0.66;                      // light direction in the picture plane (towards the light)
    for (const d of tree.dabs) {
      if (d.sel > leaf) continue;
      const lit = clamp((d.nx * lx + d.ny * ly) * 0.55 + 0.42 + (d.k - 0.5) * 0.45);
      let col = lit < 0.38 ? mixc(L[0], L[1], lit / 0.38) : lit < 0.72 ? mixc(L[1], L[2], (lit - 0.38) / 0.34) : mixc(L[2], L[3], (lit - 0.72) / 0.28);
      if (pal.blossom > 0 && d.k > 1 - 0.16 * pal.blossom) col = mixc(col, [1.0, 0.62, 0.78], 0.75 * lerp(0.6, 1, lit));
      const wx = sway(d.x, d.y, d.ph) + Math.sin(t * 1.9 + d.ph) * 0.006;
      ctx.beginPath();
      ctx.ellipse(d.x + wx, d.y, d.r, d.r * 0.62, d.rot, 0, TAU);
      ctx.fillStyle = css(col); ctx.fill();
    }
  });
}

// world-space positions of leaves (for the drain's rising motes)
export function leafPoints() { return tree.dabs; }
