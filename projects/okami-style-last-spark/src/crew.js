// THE CREWS — Lauren's bots (Grok Bot: one flat-coloured head shape with two capsule eye cut-outs and
// nothing else) and Tibo's dots (OpenAI's plush mascots: Felipe, Alfred, Todd, Jojo, Iggy, Dottie).
// Both families are LIMBLESS: they get around by hopping, bouncing and sliding (squash / stretch / lean).
//
// ── Builders ─────────────────────────────────────────────────────────────────────────────────────
//   makeBot(shape, seed, { color, name, eyeDark, skin, eyeHole })  shape ∈ BOT_SHAPES · color: BOT_COLORS key
//                     (cyan/yellow/grey/purple/pink aliases) or hex · name: text on the paper tag ·
//                     eyeDark: black eye holes (poteto) · skin: 'potato' (speckled skin) ·
//                     eyeHole: 'through' = true see-through holes (tested; the default white floor reads better)
//   makeDot(kind, seed, { scale })                    kind ∈ DOT_KINDS
//   makeFelipeMount(seed)                             Felipe scaled to 1.1 m wide; m.seat = rider's feet
//   makeCrew(name, seed)    'bot:poteto' (yellow potato, black eyes) · 'bot:eggbot' (dr eggbot, red teardrop) ·
//                           'bot:sandcastle' (amber dome) · 'bot:<shape>[:<color>]' · '<dotkind>' ·
//                           'dot:<dotkind>' · 'felipeMount'                 BOT_ROSTER = a dozen good names
//   hopPose(u, height)      one springy hop, u ∈ [0,1): anticipation squash → stretch on take-off → arc →
//                           stretch into the landing → splat + recoil. Returns { lift, squash, stretch }.
//   Lists: BOT_SHAPES (26), BOT_COLORS (11), BOT_EYES, DOT_KINDS (6), DOT_EYES, BOT_ROSTER.
//
// ── Member ───────────────────────────────────────────────────────────────────────────────────────
//   { root, pose(p), H, halfW, depth, S, mats, kind, family, seat? }
//   root   THREE.Group. Origin = on the ground under the body centre; faces +Z.
//   H      top height in metres at rest (incl. beret / ears) · halfW, depth = half extents (m) · S scale
//   Sizes (H × width × thickness, m): bots 0.29–0.32 tall, 0.20–0.33 wide, 0.12–0.19 thick; wide shapes
//          (tablet, dome, potato, cloud) 0.23–0.28 tall × 0.35–0.37 wide. Dots: felipe 0.39 (beret) × 0.47,
//          alfred 0.35 × 0.37, todd 0.33 × 0.36, jojo 0.33 × 0.39, iggy 0.36 (ears) × 0.32, dottie 0.31 × 0.42.
//          Mount: 1.1 m wide, 0.85 m tall, seat ≈ 0.68 m up (body space follows squash/turn).
//   mats   every material (each member owns its own, so grey / glow are per member)
//
// ── pose(p) — a pure function of p (random-access rendering); every field optional ────────────────
//   pos [x,y,z] ground point · yaw (rad) · pitch (+ = nod forward, about the base) · roll (about the base)
//   squash   1 neutral; <1 flattened, >1 tall — volume-preserving, pivot at the ground contact
//   stretch  extra hop elongation (0.25 = 25 % taller & thinner) — multiplies squash
//   lift     metres above pos; the soft contact shadow stays on the ground, shrinks and fades
//   lean     jelly shear: the top shifts forward by lean×H (number) or [side, forward] (base stays put)
//   turn     −1..1 pseudo-3D head turn: the head yaws ~16°, the eyes slide to that side and the near
//            eye widens / the far eye narrows (bots), so the silhouette reshapes slightly
//   look     [x,y] −1..1 gaze. Bots: the eye pair slides, rolls, and each eye tilts "\ \" when looking
//            right — look [0.7,0.45] reproduces the official marketplace glance. Dots: beads/pupils slide
//            (Todd defaults to looking up a little, like the official art).
//   eye      bots (BOT_EYES): normal · happy (∩ arcs) · wide · squeeze (> <) · sleepy (lids half) · closed
//            (◡) · worried (/ \) · angry (\ / lids) · sad · suspicious (slits) · surprised · scared ·
//            laughing · drowsy · proud · celebrate · determined
//            dots (DOT_EYES, others alias to the nearest): see DOT_EYES below
//   eyeTo, eyeK  bots: morph from `eye` toward `eyeTo` by eyeK 0..1 (one parametric shape, any pair blends)
//   blink    0..1 (bots squash the eye holes to a dash; dots squash beads / swap to closed past 0.6)
//   grey 0..1 usage-limit grey-out · glow 0..1 gold supercharge (+ aura) · aura 0..1 aura alone
//   glowCol (hex) / auraCol ([r,g,b]) retint the supercharge (v5c: Claude clay for Clawd's charge)
//   gauge 0..1 ink-pot level · gaugeVis 0..1 (pops in, never smaller than ~3 % of screen height)
//   sweat 0..1 · zzz 0..1 · shake 0..1 trembling (pure function of t) · shadow 0..1 (contact shadow)
//   t        seconds (defaults to the film clock)
//   bots: disguise 0..1 — the cheap "dot" knockoff: crooked marker-blacked cardboard glasses, a taped
//         cardboard bow tie, a crumpled felt-paper beret (pops on with an overshoot) · tag 0..1 name tag
//   dots: beret · glasses · shades · phones 0..1 accessory toggles (default 1); Jojo's eyes show only
//         with shades < 0.5
//
// Bot eyes are not geometry: the body's Ink shader cuts two parametric capsule holes (recessed with
// parallax walls, a white floor like the flat avatars — or black with eyeDark) so they slide, tilt,
// blink and morph freely. Bot bodies are the official silhouettes (fitted SDFs) inflated into round-
// rimmed pillows. Dot fur: the body surface is displaced into combed tufts (a fuzzy ink silhouette)
// with darker roots; accessories are separate meshes.
import * as THREE from 'three';
import { Ink, Wash, LIGHT } from './ink.js';
import { clamp, lerp, smooth, TAU } from './kit.js';

// ================================================================== palette / lists
export const BOT_COLORS = {
  blue: 0x2a92fe, violet: 0xa97efe, amber: 0xffaf38, orange: 0xff781c, red: 0xff3e51, magenta: 0xff5eb1,
  teal: 0x1cc3b0, green: 0x00c972, gray: 0x959595, brown: 0x97683d, black: 0x101012,
};
const COLOR_ALIAS = { cyan: 'teal', yellow: 'amber', grey: 'gray', purple: 'violet', pink: 'magenta' };
export const DOT_KINDS = ['felipe', 'alfred', 'todd', 'jojo', 'iggy', 'dottie'];
export const BOT_EYES = ['normal', 'happy', 'wide', 'squeeze', 'sleepy', 'closed', 'worried', 'angry', 'sad', 'suspicious', 'surprised', 'scared', 'laughing', 'drowsy', 'proud', 'celebrate', 'determined'];
export const EYES = BOT_EYES;
export const DOT_EYES = {
  felipe: ['normal', 'wide', 'closed', 'happy', 'squeeze', 'sleepy'],
  alfred: ['closed', 'open', 'wide', 'happy', 'squeeze', 'sleepy'],          // default closed ◡ (normal = closed)
  todd: ['normal', 'wide', 'sleepy', 'closed', 'happy', 'squeeze', 'worried'],
  jojo: ['normal', 'wide', 'closed', 'happy', 'squeeze', 'sleepy'],           // visible only with shades off
  iggy: ['closed', 'open', 'wide', 'happy', 'squeeze', 'sleepy'],            // default closed ◡ (normal = closed)
  dottie: ['normal', 'wide', 'closed', 'happy', 'squeeze', 'sleepy'],        // sparkle eyes
};
export const BOT_ROSTER = ['bot:poteto', 'bot:eggbot', 'bot:sandcastle', 'bot:cloud:green', 'bot:wedge:teal', 'bot:blob:blue', 'bot:arch:gray', 'bot:hex:red', 'bot:bean:green', 'bot:gem:magenta', 'bot:capsule:orange', 'bot:squircle:violet'];

const C = (hex) => new THREE.Color(hex);
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const outBack = (t) => { t = clamp(t); const c = 1.7, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const len = Math.hypot;

// ================================================================== SDF toolkit
function smin(a, b, k) { if (k <= 0) return Math.min(a, b); const h = sat(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); }
const smax = (a, b, k) => -smin(-a, -b, k);
const sdCircle = (x, y, r) => len(x, y) - r;
const sdSphere = (x, y, z, r) => Math.sqrt(x * x + y * y + z * z) - r;
function sdRBox(x, y, hx, hy, r) { const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r; return Math.min(Math.max(qx, qy), 0) + len(Math.max(qx, 0), Math.max(qy, 0)) - r; }
function sdSeg(x, y, ax, ay, bx, by) {
  const pax = x - ax, pay = y - ay, bax = bx - ax, bay = by - ay;
  const h = sat((pax * bax + pay * bay) / (bax * bax + bay * bay));
  return len(pax - bax * h, pay - bay * h);
}
function sdPoly(x, y, P) {   // exact signed distance to a polygon (iq)
  let d = (x - P[0][0]) ** 2 + (y - P[0][1]) ** 2, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i, i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1];
    const h = sat((wx * ex + wy * ey) / (ex * ex + ey * ey));
    const bx = wx - ex * h, by = wy - ey * h;
    d = Math.min(d, bx * bx + by * by);
    const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
function sdEll(x, y, a, b) { const k0 = len(x / a, y / b), k1 = len(x / (a * a), y / (b * b)); return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(a, b); }
function sdEllipsoid(x, y, z, a, b, c) {
  const k0 = Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2);
  const k1 = Math.sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2);
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(a, b, c);
}
// radial Fourier outline r(θ) = r0 (1 + Σ a_n cos nθ + b_n sin nθ), n = 2.., slope-corrected distance
function sdFourier(x, y, cx, cy, r0, A) {
  const dx = x - cx, dy = y - cy, t = Math.atan2(dy, dx);
  let r = 1, dr = 0;
  for (let n = 0; n < A.length / 2; n++) { const k = n + 2, a = A[2 * n], b = A[2 * n + 1]; r += a * Math.cos(k * t) + b * Math.sin(k * t); dr += k * (-a * Math.sin(k * t) + b * Math.cos(k * t)); }
  r *= r0; dr *= r0;
  return (len(dx, dy) - r) / Math.sqrt(1 + (dr / r) ** 2);
}
function sdUCap(x, y, r1, r2, h) {   // circle r1 at the origin → circle r2 at (0, h)
  x = Math.abs(x);
  const b = (r1 - r2) / h, a = Math.sqrt(1 - b * b), k = -b * x + a * y;
  if (k < 0) return len(x, y) - r1;
  if (k > a * h) return len(x, y - h) - r2;
  return x * a + y * b - r1;
}
function sdStar(x, y, r, n, m) {     // iq: n-point star, m ∈ [2, n] sets how deep the valleys are
  const an = Math.PI / n, en = Math.PI / m;
  const acx = Math.cos(an), acy = Math.sin(an), ecx = Math.cos(en), ecy = Math.sin(en);
  const bn = ((((Math.atan2(x, y) % (2 * an)) + 2 * an) % (2 * an)) - an);
  const l = len(x, y);
  let px = l * Math.cos(bn), py = l * Math.abs(Math.sin(bn));
  px -= r * acx; py -= r * acy;
  const h = clamp(-(px * ecx + py * ecy), 0, (r * acy) / ecy);
  px += ecx * h; py += ecy * h;
  return len(px, py) * Math.sign(px);
}
function sdHeart(x, y) {              // unit heart, tip at (0,0), lobes to y ≈ 1.1, x ≈ ±0.6
  x = Math.abs(x);
  if (y + x > 1) return len(x - 0.25, y - 0.75) - Math.SQRT2 / 4;
  const m = 0.5 * Math.max(x + y, 0);
  return Math.sqrt(Math.min(x * x + (y - 1) ** 2, (x - m) ** 2 + (y - m) ** 2)) * Math.sign(x - y);
}
// a 2D silhouette inflated into a pillow: half-thickness h, rim rounding r
function inflate(d2, z, h, r) {
  const wx = d2 + r, wy = Math.abs(z) - h + r;
  return Math.min(Math.max(wx, wy), 0) + len(Math.max(wx, 0), Math.max(wy, 0)) - r;
}
function grad(f, x, y, z, out = new THREE.Vector3(), e = 1.2e-4) {
  return out.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
}
// march from o + d·tMax back toward o; returns t of the outermost crossing
function rayIn(f, ox, oy, oz, dx, dy, dz, tMax) {
  let t = tMax, tp = tMax, v = f(ox + dx * t, oy + dy * t, oz + dz * t);
  for (let i = 0; i < 300 && v > 1e-5; i++) {
    tp = t;
    t -= Math.max(v * 0.8, 2e-5);
    if (t <= 0) return 0;
    v = f(ox + dx * t, oy + dy * t, oz + dz * t);
  }
  let lo = t, hi = Math.max(tp, t + 1e-4);
  for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; if (f(ox + dx * m, oy + dy * m, oz + dz * m) > 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}

// ================================================================== Grok Bot head shapes
// 2D SDFs in the official avatar frame: the 600 px marketplace avatar box is [-1,1]², y up.
// The marketplace ones were fitted to the official silhouettes (IoU 0.98–0.99).
const B2 = {
  blob: (x, y) => sdCircle(x, y, 0.9195),
  capsule: (x, y) => sdSeg(x, y, 0, -0.365, 0, 0.365) - 0.635,
  tablet: (x, y) => sdSeg(x, y, -0.35, 0, 0.35, 0) - 0.647,
  squircle: (x, y) => sdRBox(x, y, 0.836, 0.836, 0.441),
  square: (x, y) => sdRBox(x, y, 0.84, 0.84, 0.2),
  arch: (x, y) => Math.min(sdCircle(x, y - 0.3266, 0.6733), sdRBox(x, y + 1 - 0.711, 0.6733, 0.711, 0.0953)),
  hex: (() => { const P = [[0, 0.6501], [-0.5644, 0.3234], [-0.5644, -0.3234], [0, -0.6501], [0.5644, -0.3234], [0.5644, 0.3234]]; return (x, y) => sdPoly(x, y, P) - 0.2882; })(),
  crystal: (() => { const P = [[0, 0.7099], [-0.4329, 0.3452], [-0.4329, -0.3452], [0, -0.7099], [0.4329, -0.3452], [0.4329, 0.3452]]; return (x, y) => sdPoly(x, y, P) - 0.284; })(),
  wedge: (() => { const P = [[0, 0.5717], [-0.6651, -0.5841], [0.6651, -0.5841]]; return (x, y) => sdPoly(x, y, P) - 0.2759; })(),
  teardrop: (x, y) => sdUCap(x, y + 0.2012, 0.7965, 0.0476, 1.1893),
  leaf: (() => { const w = 0.7652, h = 0.9841, d = (h * h - w * w) / (2 * w), R = w + d; return (x, y) => len(Math.abs(x) + d, y) - R; })(),
  gem: (() => {
    const w = 1.0053, h = 1.0166, R = 1.563, el = len(w, h), nx = h / el, ny = w / el, off = Math.sqrt(R * R - (el / 2) ** 2);
    const cx = w / 2 - nx * off, cy = h / 2 - ny * off;
    return (x, y) => len(Math.abs(x) - cx, Math.abs(y) - cy) - R;
  })(),
  cylinder: (x, y) => Math.min(sdRBox(x, y, 0.8597, 0.6767, 0.01), sdEll(x, y - 0.6767, 0.8597, 0.325), sdEll(x, y + 0.6767, 0.8597, 0.325)),
  dome: (x, y) => smax(sdEll(x, y + 0.7196, 1.0552, 1.4449), -0.7196 - y, 0.2385),
  shield: (x, y) => smax(sdEll(x, y - 0.4236, 0.8646, 1.4553), y - 0.993, 0.4377),
  egg: (x, y) => sdFourier(x, y, -0.002, -0.0304, 0.8958, [-0.0951, 0, -0.0005, -0.0268, 0.0156, 0.0001]),
  pebble: (x, y) => sdFourier(x, y, 0.0215, -0.0063, 0.9111, [0.0498, -0.0205, -0.0266, -0.0139, 0.0009, -0.0001]),
  bean: (x, y) => sdFourier(x, y, -0.0472, 0.0016, 0.8806, [-0.1362, 0, 0.0701, 0, -0.0136, -0.0002, 0.0051, -0.0002]),
  cloud: (() => {
    const L = [[-0.1974, 0.2749, 0.5302], [0.3282, 0.2365, 0.4658], [-0.5234, -0.2032, 0.4783], [0.5328, -0.2016, 0.4645], [0.0072, -0.298, 0.5052]];
    return (x, y) => { let d = 1e9; for (const [cx, cy, r] of L) d = Math.min(d, sdCircle(x - cx, y - cy, r)); return d; };
  })(),
  // not on the marketplace sheet (drawn to match the family)
  horseshoe: (x, y) => {
    const outer = Math.min(sdCircle(x, y - 0.1, 0.86), sdRBox(x, y + 0.45, 0.86, 0.55, 0.12));
    const inner = Math.min(sdCircle(x, y - 0.1, 0.32), sdRBox(x, y + 0.7, 0.32, 0.8, 0.0));
    return smax(outer, -inner, 0.1);
  },
  clover: (x, y) => {
    const [u, v] = [x * Math.cos(0.3) + y * Math.sin(0.3), -x * Math.sin(0.3) + y * Math.cos(0.3)];
    let d = sdCircle(u, v, 0.5);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; d = smin(d, sdCircle(u - 0.45 * Math.cos(a), v - 0.45 * Math.sin(a), 0.47), 0.06); }
    return d;
  },
  heart: (x, y) => sdHeart(x / 1.56, (y + 0.8) / 1.56) * 1.56 - 0.07,
  house: (() => { const P = [[-0.7, -0.84], [0.7, -0.84], [0.7, 0.16], [0, 0.78], [-0.7, 0.16]]; return (x, y) => sdPoly(x, y, P) - 0.13; })(),
  sparkle: (x, y) => sdStar(x, y, 0.86, 4, 2.45) - 0.1,
  star6: (x, y) => sdStar(x, y, 0.86, 6, 3.4) - 0.11,
  potato: (x, y) => sdFourier(x, y, 0, 0, 0.78, [0.21, 0.04, 0.05, -0.04, 0.045, 0.03, 0.03, -0.03, 0.015, 0.018]),
};
// per shape: default colour, neutral eye-pair centre (avatar units), eye size factor
const BOTCFG = {
  blob: { c: 'blue', e: [0, 0.16] }, pebble: { c: 'orange', e: [0.02, 0.1] }, bean: { c: 'green', e: [0.08, 0.14] },
  egg: { c: 'orange', e: [0, 0.12] }, squircle: { c: 'violet', e: [0, 0.12] }, square: { c: 'black', e: [0, 0.12] },
  tablet: { c: 'teal', e: [0, 0.1] }, capsule: { c: 'orange', e: [0, 0.17] }, cylinder: { c: 'magenta', e: [0, 0.14] },
  hex: { c: 'red', e: [0, 0.14] }, gem: { c: 'magenta', e: [0, 0.14], k: 0.95 }, crystal: { c: 'blue', e: [0, 0.16], k: 0.95 },
  wedge: { c: 'teal', e: [0, -0.1] }, shield: { c: 'green', e: [0, 0.2] }, dome: { c: 'amber', e: [0, 0.02] },
  arch: { c: 'gray', e: [0, 0.17] }, horseshoe: { c: 'amber', e: [0, 0.48], k: 0.85 }, cloud: { c: 'green', e: [0, 0.06] },
  teardrop: { c: 'red', e: [0, -0.06] }, leaf: { c: 'green', e: [0, 0.1], k: 0.95 }, clover: { c: 'brown', e: [0, 0.04] },
  house: { c: 'blue', e: [0, -0.04] }, heart: { c: 'magenta', e: [0, 0.22] }, sparkle: { c: 'amber', e: [0, 0.02], k: 0.8 },
  star6: { c: 'violet', e: [0, 0.03], k: 0.85 }, potato: { c: 'amber', e: [0, 0.08] },
};
export const BOT_SHAPES = Object.keys(BOTCFG);
const NAMED = {
  poteto: { shape: 'potato', color: 0xffbd3a, eyeDark: true, name: 'poteto', skin: 'potato' },
  eggbot: { shape: 'teardrop', color: 'red', name: 'dr eggbot' },
  sandcastle: { shape: 'dome', color: 'amber', name: 'sandcastle' },
};

// ================================================================== meshing
const GEO = new Map();
const cached = (key, fn) => { if (!GEO.has(key)) GEO.set(key, fn()); return GEO.get(key); };

// Surface nets over an SDF (any topology). fGrid(x,y,z) may be a cheap approximation used only for the
// sign field; f is the exact function the vertices are projected onto (smooth analytic normals).
function surfaceNets(f, fGrid, bmin, bmax, cell) {
  const nx = Math.ceil((bmax[0] - bmin[0]) / cell) + 1, ny = Math.ceil((bmax[1] - bmin[1]) / cell) + 1, nz = Math.ceil((bmax[2] - bmin[2]) / cell) + 1;
  const V = new Float32Array(nx * ny * nz);
  const I = (i, j, k) => (k * ny + j) * nx + i;
  fGrid(V, nx, ny, nz, bmin, cell);
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cellV = new Int32Array(cx * cy * cz).fill(-1);
  const P = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const val = new Float32Array(8);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const v = V[I(i + corner[c][0], j + corner[c][1], k + corner[c][2])]; val[c] = v; if (v < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((val[a] < 0) === (val[b] < 0)) continue;
      const t = val[a] / (val[a] - val[b]);
      sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t; sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t; sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      n++;
    }
    cellV[(k * cy + j) * cx + i] = P.length / 3;
    P.push(bmin[0] + (i + sx / n) * cell, bmin[1] + (j + sy / n) * cell, bmin[2] + (k + sz / n) * cell);
  }
  const idx = [];
  const CV = (i, j, k) => cellV[(k * cy + j) * cx + i];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v0 = V[I(i, j, k)] < 0;
    if (i < cx && j > 0 && k > 0 && j < cy && k < cz && v0 !== (V[I(i + 1, j, k)] < 0)) quad(CV(i, j - 1, k - 1), CV(i, j, k - 1), CV(i, j, k), CV(i, j - 1, k), !v0);
    if (j < cy && i > 0 && k > 0 && i < cx && k < cz && v0 !== (V[I(i, j + 1, k)] < 0)) quad(CV(i - 1, j, k - 1), CV(i - 1, j, k), CV(i, j, k), CV(i, j, k - 1), !v0);
    if (k < cz && i > 0 && j > 0 && i < cx && j < cy && v0 !== (V[I(i, j, k + 1)] < 0)) quad(CV(i - 1, j - 1, k), CV(i, j - 1, k), CV(i, j, k), CV(i - 1, j, k), !v0);
  }
  // project onto the exact surface; analytic normals
  const nor = new Float32Array(P.length), g = new THREE.Vector3(), e = 1e-4;
  for (let q = 0; q < P.length; q += 3) {
    let x = P[q], y = P[q + 1], z = P[q + 2];
    for (let it = 0; it < 3; it++) {
      const d = f(x, y, z);
      const gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e), gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e);
      const g2 = gx * gx + gy * gy + gz * gz || 1;
      const s = clamp(d / g2, -cell, cell);
      x -= gx * s; y -= gy * s; z -= gz * s;
    }
    P[q] = x; P[q + 1] = y; P[q + 2] = z;
    grad(f, x, y, z, g);
    nor[q] = g.x; nor[q + 1] = g.y; nor[q + 2] = g.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

// A 2D field sampled on a grid, Gaussian-blurred (sigma, metres), read back with C1 bicubic interpolation
function blurField(fn, x0, y0, x1, y1, cell, sigma) {
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1;
  let A = new Float32Array(nx * ny), T = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) A[j * nx + i] = fn(x0 + i * cell, y0 + j * cell);
  const R = Math.ceil((sigma * 3) / cell), K = [];
  let ks = 0; for (let k = -R; k <= R; k++) { const w = Math.exp(-0.5 * ((k * cell) / sigma) ** 2); K.push(w); ks += w; }
  for (let k = 0; k < K.length; k++) K[k] /= ks;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let a = 0; for (let k = -R; k <= R; k++) a += K[k + R] * A[j * nx + clamp(i + k, 0, nx - 1)]; T[j * nx + i] = a; }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let a = 0; for (let k = -R; k <= R; k++) a += K[k + R] * T[clamp(j + k, 0, ny - 1) * nx + i]; A[j * nx + i] = a; }
  const at = (i, j) => A[clamp(j, 0, ny - 1) * nx + clamp(i, 0, nx - 1)];
  const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  return (x, y) => {
    const fx = (x - x0) / cell, fy = (y - y0) / cell, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
    const row = (jj) => cr(at(i - 1, jj), at(i, jj), at(i + 1, jj), at(i + 2, jj), tx);
    return cr(row(j - 1), row(j), row(j + 1), row(j + 2), ty);
  };
}
// Laplacian smoothing of the normal field (positions untouched): removes shading/ink creases that
// distance-based inflation leaves along a shape's medial axis. Seam duplicates are welded by position.
function smoothNormals(geo, iters = 4) {
  const N = geo.attributes.normal, P = geo.attributes.position, I = geo.index.array, n = N.count;
  const key = new Map(), weld = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`; if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); }
  let a = new Float32Array(N.array), b = new Float32Array(n * 3);
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n * 3; i++) b[i] = a[i] * 6;
    for (let t = 0; t < I.length; t += 3) {
      const i0 = weld[I[t]], i1 = weld[I[t + 1]], i2 = weld[I[t + 2]];
      for (const [x, y] of [[i0, i1], [i1, i2], [i2, i0]]) { for (let c = 0; c < 3; c++) { b[x * 3 + c] += a[y * 3 + c]; b[y * 3 + c] += a[x * 3 + c]; } }
    }
    for (let i = 0; i < n; i++) { const w = weld[i]; const x = b[w * 3], y = b[w * 3 + 1], z = b[w * 3 + 2], l = Math.hypot(x, y, z) || 1; a[i * 3] = x / l; a[i * 3 + 1] = y / l; a[i * 3 + 2] = z / l; }
  }
  N.array.set(a); N.needsUpdate = true;
}
// Star-shaped SDF meshed on a spherified cube around c (even sampling, no facets); optional
// fur displacement fur(p, n) → [dx,dy,dz, ao]. Returns geometry with an AO vertex colour.
function radialMesh(f, c, N, tMax, fur = null) {
  const box = new THREE.BoxGeometry(2, 2, 2, N, N, N);
  const BP = box.attributes.position, n = BP.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const g = new THREE.Vector3();
  let tPrev = tMax;
  for (let i = 0; i < n; i++) {
    const x = BP.getX(i), y = BP.getY(i), z = BP.getZ(i), x2 = x * x, y2 = y * y, z2 = z * z;
    let dx = x * Math.sqrt(1 - y2 / 2 - z2 / 2 + (y2 * z2) / 3), dy = y * Math.sqrt(1 - z2 / 2 - x2 / 2 + (z2 * x2) / 3), dz = z * Math.sqrt(1 - x2 / 2 - y2 / 2 + (x2 * y2) / 3);
    const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
    // warm start from the previous vertex (rows run along a face), always from outside
    let t = Math.min(tPrev * 1.25 + 0.01, tMax);
    let v = f(c[0] + dx * t, c[1] + dy * t, c[2] + dz * t);
    while (v < 0 && t < tMax) { t = Math.min(t * 1.4 + 0.02, tMax); v = f(c[0] + dx * t, c[1] + dy * t, c[2] + dz * t); }
    for (let k = 0; k < 200 && v > 2e-6; k++) { t -= Math.max(v * 0.85, 1e-6); if (t <= 0) { t = 0; break; } v = f(c[0] + dx * t, c[1] + dy * t, c[2] + dz * t); }
    tPrev = t;
    const px = c[0] + dx * t, py = c[1] + dy * t, pz = c[2] + dz * t;
    grad(f, px, py, pz, g);
    let ox = 0, oy = 0, oz = 0, ao = 1;
    if (fur) { const r = fur(px, py, pz, g); ox = r[0]; oy = r[1]; oz = r[2]; ao = r[3]; }
    pos[i * 3] = px + ox; pos[i * 3 + 1] = py + oy; pos[i * 3 + 2] = pz + oz;
    nor[i * 3] = g.x; nor[i * 3 + 1] = g.y; nor[i * 3 + 2] = g.z;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(box.index);
  geo.computeBoundingSphere();
  box.dispose();
  return geo;
}

// ---- fur: combed tufts (cellular), darker roots
const ih = (x, y, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function tufts(cell, len, seed, comb = 0.55, jag = 1) {
  const oct = [[cell, 1], [cell * 0.47, 0.45]];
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
      const F = Math.sqrt(best);
      hgt += a * Math.pow(Math.max(0, 1 - F / 0.95), 1.0 + 0.6 * jag) * (0.6 + 0.8 * bh);
    }
    hgt = Math.min(hgt, 1.3);
    const h = len * hgt;
    // comb: lean the tufts down the form
    let tx = n.x * n.y, ty = -1 + n.y * n.y, tz = n.z * n.y;
    const tl = Math.hypot(tx, ty, tz);
    if (tl > 1e-3) { tx /= tl; ty /= tl; tz /= tl; } else { tx = ty = tz = 0; }
    return [n.x * h + tx * h * comb, n.y * h + ty * h * comb, n.z * h + tz * h * comb, 0.84 + 0.16 * Math.min(hgt, 1)];
  };
}

// ================================================================== bot eye shader (Ink patch)
const EYE_VS_HEAD = /* glsl */ `
varying vec3 vObjCam; varying vec3 vObjN;`;
const EYE_FS_HEAD = /* glsl */ `
varying vec3 vObjCam; varying vec3 vObjN;
uniform vec4 uEP[4]; uniform vec4 uER[2]; uniform vec4 uEL[4]; uniform vec4 uEB[2]; uniform vec3 uEyeFloor; uniform vec4 uEyeK;`;
const EYE_FS_FUNCS = /* glsl */ `
float eSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-10), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float eSmax(float a, float b, float k) { float h = clamp(0.5 - 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) + k * h * (1.0 - h); }
float eOne(vec2 p, vec4 A, vec4 B, vec4 R, vec4 L1, vec4 L2) {
  float d = min(min(eSeg(p, A.xy, A.zw, R.x, R.y), eSeg(p, A.zw, B.xy, R.y, R.z)), eSeg(p, B.xy, B.zw, R.z, R.w));
  d = eSmax(d, dot(p, L1.xy) - L1.z, L1.w);
  d = eSmax(d, dot(p, L2.xy) - L2.z, L2.w);
  return d;
}
// blink: each eye is squashed vertically about its centre (uEB = centre.xy, 1/sy, sy)
float eyesD(vec2 p) {
  vec2 p0 = vec2(p.x, uEB[0].y + (p.y - uEB[0].y) * uEB[0].z), p1 = vec2(p.x, uEB[1].y + (p.y - uEB[1].y) * uEB[1].z);
  return min(eOne(p0, uEP[0], uEP[1], uER[0], uEL[0], uEL[1]) * uEB[0].w, eOne(p1, uEP[2], uEP[3], uER[1], uEL[2], uEL[3]) * uEB[1].w);
}
`;
const EYE_FS_MAIN = /* glsl */ `
{
  vec2 ep_ = vOPos.xy;
  float ed_ = eyesD(ep_);
  float aa_ = max(fwidth(ed_), 1e-5);
  vec3 V_ = normalize(vOPos - vObjCam);
  float df_ = eyesD(ep_ + V_.xy * (uEyeK.x / max(-V_.z, 0.3)));
  float on_ = uEyeK.z * smoothstep(0.0, 0.12, vObjN.z);
  float in_ = (1.0 - smoothstep(-aa_, aa_, ed_)) * on_;
  if (uEyeK.w > 0.5 && in_ > 0.5) discard;
  if (in_ > 0.0) {
    float fl_ = 1.0 - smoothstep(-aa_, aa_, df_);
    float lk_ = clamp(dot(outgoingLight, vec3(1.0)) / max(dot(diffuseColor.rgb, vec3(1.0)), 1e-3), 0.0, 1.0);
    vec3 flC_ = uEyeFloor * mix(0.84, 1.0, lk_);
    vec3 wC_ = outgoingLight * 0.42;
    vec3 ec_ = mix(wC_, flC_, fl_);
    float rim_ = smoothstep(-uEyeK.y - aa_, -uEyeK.y + aa_, ed_);
    ec_ = mix(ec_, vec3(0.012), rim_ * 0.92);
    float g_ = clamp(uGrey + uDesat, 0.0, 1.0);
    ec_ = mix(ec_, vec3(dot(ec_, vec3(0.299, 0.587, 0.114)) * 0.82 + 0.04), g_);
    outgoingLight = mix(outgoingLight, ec_, in_);
  }
}
#include <opaque_fragment>`;
function eyePatch(U) {
  return (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>' + EYE_VS_HEAD)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vObjN = objectNormal;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vObjCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + EYE_FS_HEAD)
      .replace('void main() {', EYE_FS_FUNCS + '\nvoid main() {')
      .replace('#include <opaque_fragment>', EYE_FS_MAIN);
  };
}

// ---- bot eye expressions, in eye units (eye length = 1), for the viewer-LEFT eye (+x = toward the
// other eye). P: 4 polyline points, R: radii at them, lt/lb: lid half-planes [nx, ny, c] (cut where
// n·p > c), rot: extra tilt (+ = CCW), dy: vertical offset, sc: scale.
const NOLID = [0, 1, 9], NOLIDB = [0, -1, 9];
const vcap = (h, r) => ({ P: [[0, h], [0, h / 3], [0, -h / 3], [0, -h]], R: [r, r, r, r] });
const arcPts = (cx, cy, rho, a0, a1) => [0, 1, 2, 3].map((i) => { const a = ((a0 + ((a1 - a0) * i) / 3) * Math.PI) / 180; return [cx + rho * Math.cos(a), cy + rho * Math.sin(a)]; });
const nrm = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
const EX = {
  normal: { ...vcap(0.27, 0.23), lt: NOLID, lb: NOLIDB, rot: 0, dy: 0, sc: 1 },
  wide: { ...vcap(0.32, 0.27), lt: NOLID, lb: NOLIDB, rot: 0, dy: 0.02, sc: 1.12 },
  happy: { P: arcPts(0, -0.34, 0.44, 158, 22), R: [0.13, 0.15, 0.15, 0.13], lt: NOLID, lb: NOLIDB, rot: 0, dy: 0.02, sc: 1.05 },
  closed: { P: arcPts(0, 0.46, 0.52, 216, 324), R: [0.1, 0.11, 0.11, 0.1], lt: NOLID, lb: NOLIDB, rot: 0, dy: -0.06, sc: 1 },
  squeeze: { P: [[-0.2, 0.3], [0.2, 0.01], [0.2, -0.01], [-0.2, -0.3]], R: [0.12, 0.13, 0.13, 0.12], lt: NOLID, lb: NOLIDB, rot: 0, dy: 0, sc: 1 },
  sleepy: { ...vcap(0.27, 0.23), lt: [...nrm(-0.25, 1), -0.02], lb: NOLIDB, rot: 0, dy: -0.04, sc: 1 },
  worried: { ...vcap(0.3, 0.22), lt: [...nrm(-0.5, 1), 0.22], lb: NOLIDB, rot: -0.4, dy: 0.02, sc: 1.0 },
  angry: { ...vcap(0.27, 0.23), lt: [...nrm(0.75, 1), 0.06], lb: NOLIDB, rot: 0.18, dy: -0.02, sc: 1 },
  sad: { ...vcap(0.24, 0.21), lt: [...nrm(-0.9, 1), 0.1], lb: NOLIDB, rot: -0.26, dy: -0.12, sc: 0.9 },
  suspicious: { ...vcap(0.27, 0.23), lt: [0, 1, 0.07], lb: [0, -1, 0.11], rot: 0.08, dy: 0, sc: 1 },
  determined: { ...vcap(0.27, 0.23), lt: [...nrm(0.45, 1), 0.14], lb: NOLIDB, rot: 0.06, dy: 0, sc: 1 },
  scared: { ...vcap(0.3, 0.24), lt: [...nrm(-0.4, 1), 0.3], lb: NOLIDB, rot: -0.18, dy: 0.04, sc: 0.95 },
};
const EX_ALIAS = { surprised: 'wide', laughing: 'squeeze', drowsy: 'sleepy', proud: 'happy', celebrate: 'happy', open: 'normal' };
const exOf = (n) => EX[n] ?? EX[EX_ALIAS[n]] ?? EX.normal;
const OPEN_EX = new Set(['normal', 'wide', 'worried', 'angry', 'sad', 'sleepy', 'suspicious', 'scared', 'surprised', 'determined']);
function lerpEx(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  const L = (x, y) => x + (y - x) * k;
  const lid = (p, q) => { const n = nrm(L(p[0], q[0]), L(p[1], q[1])); return [n[0], n[1], L(Math.min(p[2], 2), Math.min(q[2], 2))]; };
  return { P: a.P.map((p, i) => [L(p[0], b.P[i][0]), L(p[1], b.P[i][1])]), R: a.R.map((r, i) => L(r, b.R[i])), lt: lid(a.lt, b.lt), lb: lid(a.lb, b.lb), rot: L(a.rot, b.rot), dy: L(a.dy, b.dy), sc: L(a.sc, b.sc) };
}

const _gc = new THREE.Color();
// ================================================================== billboards (gauge, sweat, zzz, aura) + contact shadow
const QUAD = new THREE.PlaneGeometry(1, 1);
const BB_VS = /* glsl */ `
uniform vec2 uSize; uniform float uPush, uMin;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float L = length(mv.xyz);
  float k = max(L - uPush, 0.05) / L;
  mv.xyz *= k;
  float s = uSize.y * k;
  float sMin = uMin * (-mv.z) / projectionMatrix[1][1];      // keep at least uMin of the screen height
  float g = max(s, sMin) / max(s, 1e-6);
  mv.y += (g - 1.0) * s * 0.5;
  mv.xy += position.xy * uSize * k * g;
  gl_Position = projectionMatrix * mv;
}`;
const SDF_GLSL = /* glsl */ `
float sdRB(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r; }
float sminG(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdSegG(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
`;
// Ōkami ink pot: a squat paper jar with a thick brushed black rim, a paper wall band, ink inside
// (glossy surface line), all on a soft paper halo so it reads over any background. Low → red pulse.
const GAUGE_FS = /* glsl */ `
uniform float uLevel, uVis, uLow, uT;
uniform vec3 uPaper, uInk, uRed;
varying vec2 vUv;
${SDF_GLSL}
float sdEll(vec2 p, vec2 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
void main() {
  vec2 p = (vUv - 0.5) * 2.0 * 1.12;
  vec2 bc = vec2(0.0, -0.2); vec2 BR = vec2(0.8, 0.66);
  float body = sdEll(p - bc, BR);
  float neck = sdRB(p - vec2(0.0, 0.47), vec2(0.4, 0.12), 0.04);
  float lip = sdRB(p - vec2(0.0, 0.64), vec2(0.6, 0.11), 0.1);
  float d = min(sminG(body, neck, 0.12), lip);
  float aa = max(fwidth(d), 1e-4);
  float ang = atan(p.y - bc.y, p.x);
  float th = 0.17 * (0.82 + 0.3 * (0.5 + 0.5 * sin(ang * 2.0 + 0.9)) + 0.08 * sin(ang * 7.0 + 2.0));
  float shape = 1.0 - smoothstep(-aa, aa, d);
  float halo = 1.0 - smoothstep(-aa, aa, d - 0.09);
  float rim = smoothstep(-th - aa, -th + aa, d);
  float cav = sdEll(p - bc, BR - vec2(th + 0.09));
  float lv = clamp(uLevel, 0.0, 1.0);
  float y0 = bc.y - (BR.y - th - 0.09), y1 = bc.y + (BR.y - th - 0.09) * 0.66;
  float lvlY = mix(y0, y1, lv);
  float wave = 0.035 * sin(p.x * 5.0 + uT * 4.0) * step(0.03, lv);
  float fillA = (1.0 - smoothstep(-aa, aa, p.y - lvlY - wave)) * (1.0 - smoothstep(-aa, aa, cav)) * step(0.001, lv);
  vec3 inkC = mix(uInk, uRed * 0.85, uLow * 0.9);
  vec3 col = uPaper;
  float sh = smoothstep(0.45, 0.95, length((p - bc - vec2(-0.3, 0.26)) / BR));
  col *= mix(vec3(1.0), vec3(0.84, 0.82, 0.8), sh);
  col = mix(col, inkC, fillA);
  float surf = (1.0 - smoothstep(0.0, 0.07, abs(p.y - lvlY - wave + 0.05))) * fillA * step(lv, 0.999);
  col = mix(col, mix(inkC, uPaper, 0.4), surf * 0.7);
  float gl = 1.0 - smoothstep(-aa, aa, length((p - vec2(-0.38, bc.y - 0.02)) * vec2(1.0, 0.55)) - 0.09);
  col = mix(col, uPaper, gl * fillA * 0.9);
  float seam = (1.0 - smoothstep(0.0, aa * 1.5, abs(p.y - 0.55) - 0.035)) * step(abs(p.x), 0.6);
  vec3 rimC = mix(vec3(0.0), uRed * 0.9, uLow);
  col = mix(col, rimC, max(rim, seam * shape));
  col = mix(uPaper * 0.97, col, shape);
  gl_FragColor = vec4(col, max(shape, halo * 0.8) * uVis);
}`;
const SWEAT_FS = /* glsl */ `
uniform float uA; uniform vec3 uFill, uPaper;
varying vec2 vUv;
float sdUC(vec2 p, float r1, float r2, float h) {
  p.x = abs(p.x);
  float b = (r1 - r2) / h, a = sqrt(1.0 - b * b), k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - r1;
  if (k > a * h) return length(p - vec2(0.0, h)) - r2;
  return dot(p, vec2(a, b)) - r1;
}
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float d = sdUC(p - vec2(0.0, -0.42), 0.44, 0.03, 1.12);
  float aa = max(fwidth(d), 1e-4);
  float inside = 1.0 - smoothstep(-aa, aa, d);
  float rim = smoothstep(-0.13 - aa, -0.13 + aa, d);
  vec3 col = mix(uFill, uFill * 0.72, smoothstep(-0.6, 0.2, p.x - p.y * 0.3));
  float hl = 1.0 - smoothstep(-aa, aa, length((p - vec2(-0.14, -0.33)) * vec2(1.7, 1.0)) - 0.13);
  col = mix(col, uPaper, hl);
  col = mix(col, vec3(0.0), rim);
  gl_FragColor = vec4(col, inside * uA);
}`;
const ZZZ_FS = /* glsl */ `
uniform float uA, uT; uniform vec3 uPaper;
varying vec2 vUv;
${SDF_GLSL}
float zg(vec2 p) { return min(min(sdSegG(p, vec2(-0.5, 0.5), vec2(0.5, 0.5)), sdSegG(p, vec2(0.5, 0.5), vec2(-0.5, -0.5))), sdSegG(p, vec2(-0.5, -0.5), vec2(0.5, -0.5))); }
void main() {
  vec2 p = vUv;
  float ink = 0.0, halo = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ph = fract(uT * 0.4 + fi / 3.0);
    vec2 c = vec2(0.2 + 0.52 * ph + 0.05 * sin(ph * 7.0 + fi), 0.16 + 0.66 * ph);
    float s = 0.10 + 0.13 * ph;
    float a = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.72, 1.0, ph));
    vec2 q = (p - c) / s;
    q.x += q.y * 0.18;
    float w = 0.13 + 0.05 * sin(q.x * 3.0 + fi);
    float d = (zg(q) - w) * s;
    float aa = max(fwidth(d), 1e-5);
    ink = max(ink, (1.0 - smoothstep(-aa, aa, d)) * a);
    halo = max(halo, (1.0 - smoothstep(-aa, aa, d - 0.018)) * a);
  }
  gl_FragColor = vec4(mix(uPaper, vec3(0.0), ink / max(halo, 1e-3)), halo * uA);
}`;
const AURA_FS = /* glsl */ `
uniform float uA, uT; uniform vec3 uGold;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float g = pow(max(1.0 - r, 0.0), 2.2) * 0.9;
  float ang = atan(p.y, p.x);
  float rays = pow(max(0.0, sin(ang * 7.0 + uT * 1.3)), 8.0) * pow(max(1.0 - r, 0.0), 1.5) * 0.6;
  float sp = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float ph = fract(uT * 0.7 + fi * 0.173);
    float a = fi * 2.39996 + uT * 0.6;
    vec2 c = vec2(cos(a), sin(a)) * (0.3 + 0.45 * ph);
    vec2 q = abs(p - c);
    float s = 0.09 * (1.0 - ph * 0.6);
    sp += max(0.0, 1.0 - (q.x * q.y * 900.0 + (q.x + q.y) / s)) * sin(ph * 3.14159);
  }
  vec3 col = uGold * (g + rays) + vec3(1.0, 0.92, 0.6) * sp * 1.6;
  gl_FragColor = vec4(col * uA, 1.0);
}`;
function billboard(fs, uniforms, size, push, o = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: new THREE.Vector2(size, size) }, uPush: { value: push }, uMin: { value: o.min ?? 0 }, ...uniforms },
    vertexShader: BB_VS, fragmentShader: fs, transparent: true, depthWrite: false,
    blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const m = new THREE.Mesh(QUAD, mat);
  m.layers.set(1);
  m.frustumCulled = false;
  m.castShadow = false; m.receiveShadow = false;
  m.renderOrder = o.order ?? 5;
  m.userData.line = 0;
  m.userData.size = size;
  return m;
}
const SHADOW_FS = /* glsl */ `
uniform float uA; varying vec2 vUv;
void main() { vec2 p = (vUv - 0.5) * 2.0; float r = length(p); float a = (1.0 - smoothstep(0.35, 1.0, r)) * (0.55 + 0.45 * (1.0 - smoothstep(0.0, 0.6, r))); gl_FragColor = vec4(0.06, 0.07, 0.03, a * uA); }`;
const SHADOW_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function contactShadow() {
  const mat = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0.4 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SHADOW_FS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = new THREE.Mesh(SHADOW_GEO, mat);
  m.layers.set(1); m.renderOrder = 1; m.userData.line = 0; m.castShadow = false; m.receiveShadow = false;
  return m;
}

// ================================================================== shared geometry helpers
const SPH = new THREE.SphereGeometry(1, 40, 28);
const SPH_S = new THREE.SphereGeometry(1, 20, 14);
const tube = (pts, r, seg = 24, rs = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)))), seg, r, rs, false);
function lathe(keys, seg = 48, n = 32) {
  const curve = new THREE.SplineCurve(keys.map(([r, y]) => new THREE.Vector2(r, y)));
  return new THREE.LatheGeometry(curve.getPoints(n).map((p) => new THREE.Vector2(Math.max(p.x, 1e-4), p.y)), seg);
}
// a round-capped tube along pts (closed eyes, glasses temples): tube + two sphere caps, merged
function capTube(pts, r, seg = 24) {
  const tg = tube(pts, r, seg, 12);
  const a = pts[0], b = pts[pts.length - 1];
  const s1 = SPH_S.clone().scale(r, r, r).translate(a.x, a.y, a.z), s2 = SPH_S.clone().scale(r, r, r).translate(b.x, b.y, b.z);
  return mergeGeos([tg, s1, s2]);
}
function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    const P = g.attributes.position, N = g.attributes.normal;
    pos.set(P.array.subarray(0, P.count * 3), ov * 3); nor.set(N.array.subarray(0, P.count * 3), ov * 3);
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov; oi += g.index.count; }
    else { for (let i = 0; i < P.count; i++) idx[oi + i] = i + ov; oi += P.count; }
    ov += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
function solid(geo, mat, parent, line, p = [0, 0, 0], cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(p[0], p[1], p[2]);
  m.castShadow = cast; m.receiveShadow = true;
  m.userData.line = line;
  if (parent) parent.add(m);
  return m;
}
// Ink shade tint that lands base's shadow on the given shade colour
function tintFor(base, shade) {
  const b = C(base), s = C(shade), sc = LIGHT.uShadeCol.value;
  const k = (x, y, z) => clamp(y / Math.max(x, 1e-3) / z, 0.3, 1.5);
  return new THREE.Color(k(b.r, s.r, sc.r), k(b.g, s.g, sc.g), k(b.b, s.b, sc.b));
}
const GOLD = C(0xffd04a);

// ================================================================== the member
class Member {
  constructor(kind, family, seed, S) {
    this.kind = kind; this.family = family; this.seed = seed; this.S = S;
    this.mats = []; this.toggles = {};
    this.root = new THREE.Group(); this.root.name = `${family}:${kind}`;
    this.liftG = new THREE.Group(); this.root.add(this.liftG);
    this.scaleG = new THREE.Group(); this.scaleG.scale.setScalar(S); this.liftG.add(this.scaleG);
    this.tilt = new THREE.Group(); this.scaleG.add(this.tilt);
    this.deform = new THREE.Group(); this.deform.matrixAutoUpdate = false; this.tilt.add(this.deform);
    this.turnG = new THREE.Group(); this.deform.add(this.turnG);
    this.fx = new THREE.Group(); this.root.add(this.fx);
    this.turnYaw = 0.3;
    this.eyeSets = null;
  }
  ink(col, o = {}, glow = false) {
    const m = Ink(col, { objSpace: true, ...o });
    m.userData.base = m.color.clone();
    m.userData.glow = glow;
    m.userData.self0 = o.selfLit ?? 0;
    this.mats.push(m);
    return m;
  }
  fxBuild() {
    const t = { value: 0 };
    this.gauge = billboard(GAUGE_FS, { uLevel: { value: 1 }, uVis: { value: 1 }, uLow: { value: 0 }, uT: t, uPaper: { value: C(0xf4efe2) }, uInk: { value: C(0x0c0d12) }, uRed: { value: C(0xd8402c) } }, 0.1, 0, { order: 6, min: 0.06 });
    this.sweat = billboard(SWEAT_FS, { uA: { value: 1 }, uFill: { value: C(0x9fd3ff) }, uPaper: { value: C(0xffffff) } }, 0.055, 0.12, { order: 7, min: 0.025 });
    this.zzz = billboard(ZZZ_FS, { uA: { value: 1 }, uT: t, uPaper: { value: C(0xf6f1e4) } }, 0.2, 0.1, { order: 7, min: 0.06 });
    this.aura = billboard(AURA_FS, { uA: { value: 1 }, uT: t, uGold: { value: C(0xffc83a) } }, 0.75, -0.25, { additive: true, order: 1 });
    this.shadow = contactShadow();
    this.fxT = t;
    this.fx.add(this.gauge, this.sweat, this.zzz, this.aura);
    this.root.add(this.shadow);
  }
  finish() {
    this.fxBuild();
    this.pose({});
    return this;
  }

  // ------------------------------------------------------------ pose (pure function of p)
  pose(p = {}) {
    const S = this.S, t = p.t ?? LIGHT.uTime.value;
    const pos = p.pos ?? [0, 0, 0];
    // trembling: deterministic jitter from t
    const sh = clamp(p.shake ?? 0, 0, 2);
    let jx = 0, jz = 0, jr = 0;
    if (sh > 0) {
      const q = t * 29 + this.seed * 3.7;
      jx = sh * 0.005 * S * (Math.sin(q * 1.9) * 0.6 + Math.sin(q * 3.7 + 1.3) * 0.4);
      jz = sh * 0.003 * S * Math.sin(q * 2.3 + 0.4);
      jr = sh * 0.05 * Math.sin(q * 2.9 + 2.1);
    }
    this.root.position.set(pos[0], pos[1], pos[2]);
    this.root.rotation.set(0, p.yaw ?? 0, 0);
    const lift = Math.max(0, p.lift ?? 0);
    this.liftG.position.set(jx, lift, jz);
    this.tilt.rotation.set(p.pitch ?? 0, 0, (p.roll ?? 0) + jr, 'YXZ');
    // squash & stretch + jelly lean about the ground contact
    const sy = clamp((p.squash ?? 1) * (1 + (p.stretch ?? 0)), 0.3, 2.5), sxz = 1 / Math.sqrt(sy);
    const ln = p.lean ?? 0, lx = Array.isArray(ln) ? ln[0] : 0, lz = Array.isArray(ln) ? ln[1] : ln;
    this.deform.matrix.set(sxz, lx * sy, 0, 0, 0, sy, 0, 0, 0, lz * sy, sxz, 0, 0, 0, 0, 1);
    this.deform.matrixWorldNeedsUpdate = true;
    const turn = clamp(p.turn ?? 0, -1, 1);
    this.turnG.rotation.y = turn * this.turnYaw;
    // eyes
    this.poseEyes(p, t, turn);
    // accessory toggles (pop with an overshoot)
    for (const [k, o] of Object.entries(this.toggles)) {
      const v = clamp(p[k] ?? o.userData.def ?? 1);
      o.visible = v > 0.001;
      if (o.visible) o.scale.setScalar(o.userData.pop ? Math.max(0.001, outBack(v)) : 1);
    }
    this.poseExtra?.(p, t);
    // grey-out and golden supercharge
    const g = clamp(p.glow ?? 0), gr = clamp(p.grey ?? 0);
    for (const m of this.mats) {
      const u = m.userData.u;
      u.uGrey.value = gr;
      if (m.userData.glow) {
        m.color.copy(m.userData.base).lerp(p.glowCol != null ? _gc.set(p.glowCol) : GOLD, g * 0.45).multiplyScalar(1 - 0.12 * gr);
        u.uSelfLit.value = m.userData.self0 + g * 0.5;
      }
    }
    // fx (root space, metres)
    this.fxT.value = t;
    const topY = lift + this.H * sy * Math.cos(p.pitch ?? 0);
    const fwd = Math.sin(p.pitch ?? 0) * this.H * sy * 0.8 + lz * this.H * sy;
    const gv = clamp(p.gaugeVis ?? 0);
    this.gauge.visible = gv > 0.001;
    if (this.gauge.visible) {
      const gs = this.gauge.userData.size * Math.min(Math.max(S, 1), 2.2) * (0.35 + 0.65 * outBack(gv));
      this.gauge.material.uniforms.uSize.value.set(gs, gs);
      this.gauge.position.set(lx * this.H * sy, topY + 0.07 + gs * 0.5, fwd);
      const lv = clamp(p.gauge ?? 1), U = this.gauge.material.uniforms;
      U.uLevel.value = lv; U.uVis.value = clamp(gv * 3);
      U.uLow.value = lv > 0 && lv < 0.2 ? smooth(-0.2, 0.2, Math.sin(t * TAU * 2.4)) : 0;
    }
    const swv = clamp(p.sweat ?? 0);
    this.sweat.visible = swv > 0.001;
    if (this.sweat.visible) {
      const ss = 0.06 * Math.sqrt(S) * (0.5 + 0.5 * swv);
      this.sweat.material.uniforms.uSize.value.set(ss, ss);
      this.sweat.material.uniforms.uA.value = clamp(swv * 2);
      this.sweat.position.set(this.halfW * 0.78, topY - this.H * 0.25 - 0.012 * ((t * 1.3) % 1), fwd + 0.07 * S);
    }
    const zv = clamp(p.zzz ?? 0);
    this.zzz.visible = zv > 0.001;
    if (this.zzz.visible) { this.zzz.material.uniforms.uA.value = zv; this.zzz.position.set(this.halfW * 0.9, topY + 0.02, fwd); }
    const av = Math.max(g, clamp(p.aura ?? 0));
    this.aura.visible = av > 0.001;
    if (this.aura.visible) {
      this.aura.material.uniforms.uA.value = av;
      if (p.auraCol) this.aura.material.uniforms.uGold.value.setRGB(...p.auraCol); else this.aura.material.uniforms.uGold.value.set(0xffc83a);
      const as = Math.max(0.75, this.H * 2.3) * (0.9 + 0.1 * Math.sin(t * 5));
      this.aura.material.uniforms.uSize.value.set(as, as);
      this.aura.position.set(0, lift + this.H * 0.5, 0);
    }
    // contact shadow: stays on the ground, shrinks and fades with lift, spreads with squash
    const shv = clamp(p.shadow ?? 1) * Math.exp(-lift / (0.22 * S)) * (1 - 0.5 * gr * 0);
    this.shadow.visible = shv > 0.01;
    if (this.shadow.visible) {
      const w = this.halfW * 2.3 * sxz * (1 + lift / S * 0.6);
      this.shadow.scale.set(w, 1, this.depth * 2.0 * sxz * (1 + lift / S * 0.6));
      this.shadow.position.set(jx + lx * 0, 0.003, jz);
      this.shadow.material.uniforms.uA.value = 0.42 * shv;
    }
    return this;
  }
  poseEyes() {}
}

// ================================================================== bots
const BOT_S = 0.16;            // metres per avatar unit for a full-height shape (→ 0.32 m tall)
const EYE_L = 0.37;           // eye length in avatar units (official: 103 px of the 600 px avatar)
const shapeInfo = (shape) => cached('info:' + shape, () => {
  const d = B2[shape];
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (let i = 0; i <= 200; i++) for (let j = 0; j <= 200; j++) {
    const x = -1.3 + (2.6 * i) / 200, y = -1.3 + (2.6 * j) / 200;
    if (d(x, y) < 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  const spanY = y1 - y0, spanX = x1 - x0;
  let s = BOT_S * clamp(Math.pow(2 / spanY, 0.4), 1, 1.22);
  s = Math.min(s, 0.37 / spanX);
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2, s };
});
// metric 2D distance in body space (x right, y up from the bottom)
function bot2D(shape) {
  const d = B2[shape], { cx, y0, s } = shapeInfo(shape);
  return (x, y) => d(x / s + cx, y / s + y0) * s;
}
function botBody(shape) {
  return cached('botgeo:' + shape, () => {
    const info = shapeInfo(shape), d2 = bot2D(shape);
    const W = (info.x1 - info.x0) * info.s, Hh = (info.y1 - info.y0) * info.s, m = Math.min(W, Hh);
    const h0 = 0.17 * m + 0.008, hb = 0.1 * m, Db = 0.32 * m, r = h0 * 0.96;
    const cell = 0.0042, pad = 0.012, hz = h0 + hb + pad;
    const bmin = [-W / 2 - pad, -pad, -hz], bmax = [W / 2 + pad, Hh + pad, hz];
    // the face's dome: a blurred interior-distance field (no medial-axis ridges), round at the rim
    // a round-rimmed slab, then the face domes out by a smooth (blurred, C1) field that is zero at the rim
    const bulge = blurField((x, y) => smooth(r * 0.85, r + Db, -d2(x, y)), bmin[0], bmin[1], bmax[0], bmax[1], 0.0025, 0.012);
    const f = (x, y, z) => inflate(d2(x, y), z, h0, r) - hb * bulge(x, y);
    const fGrid = (V, nx, ny, nz, b, c) => {
      const D = new Float32Array(nx * ny), Bz = new Float32Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = b[0] + i * c, y = b[1] + j * c; D[j * nx + i] = d2(x, y); Bz[j * nx + i] = hb * bulge(x, y); }
      for (let k = 0; k < nz; k++) { const z = b[2] + k * c; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i; V[(k * ny + j) * nx + i] = inflate(D[q], z, h0, r) - Bz[q]; } }
    };
    const geo = surfaceNets(f, fGrid, bmin, bmax, cell);
    smoothNormals(geo, 6);
    return { geo, f, d2, W, H: Hh, depth: h0 + hb, info, r };
  });
}

export function makeBot(shape = 'blob', seed = 1, opts = {}) {
  if (!B2[shape]) shape = BOT_SHAPES[Math.abs(seed | 0) % BOT_SHAPES.length];
  const cfg = BOTCFG[shape];
  const m = new Member(shape, 'bot', seed, 1);
  const B = botBody(shape);
  m.H = B.H; m.halfW = B.W / 2; m.depth = B.depth; m.f = B.f; m.rimR = B.r;
  let col = opts.color ?? cfg.c;
  if (typeof col === 'string') col = BOT_COLORS[COLOR_ALIAS[col] ?? col] ?? BOT_COLORS.blue;
  m.color = col;
  const dark = C(col).getHSL({}).l < 0.12;
  // the eye uniforms
  const U = {
    uEP: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    uER: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uEL: { value: [new THREE.Vector4(0, 1, 9, 0.002), new THREE.Vector4(0, -1, 9, 0.002), new THREE.Vector4(0, 1, 9, 0.002), new THREE.Vector4(0, -1, 9, 0.002)] },
    uEB: { value: [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(0, 0, 1, 1)] },
    uEyeFloor: { value: C(opts.eyeDark ? 0x131316 : 0xf7f6f2) },
    uEyeK: { value: new THREE.Vector4(0.011, 0.0004, 1, opts.eyeHole === 'through' ? 1 : 0) },
  };
  m.eyeU = U;
  const skin = opts.skin === 'potato' ? { tex: 'dirt', texAmt: 0.07, texScale: 24, texCol: 0x9a6430 } : { tex: 'paint', texAmt: dark ? 0.0 : 0.045, texScale: 14 };
  const bodyMat = m.ink(col, {
    ...skin, rag: 0.16, hi: dark ? 0.1 : 0.05, soft: 0.02, rim: dark ? 0.25 : 0,
    line: 0.0095, key: 'boteye', patch: eyePatch(U),
  }, true);
  m.body = solid(B.geo, bodyMat, m.turnG, 0.0095);
  // eye layout (body space, metres)
  const info = B.info, s = info.s, k = cfg.k ?? 1;
  m.eyeHome = [(cfg.e[0] - info.cx) * s, (cfg.e[1] - info.y0) * s];
  m.eyeL = EYE_L * BOT_S * k;
  m.eyeSlide = [0.44 * s, 0.17 * s];
  m.turnYaw = 0.28;
  m.poseEyes = botEyes;
  buildDisguise(m, B);
  buildTag(m, B, opts.name ?? opts.label ?? null);
  m.finish();
  return m;
}

// per-frame eye uniforms from the expression + look/turn/blink
function botEyes(p, t, turn) {
  const U = this.eyeU, L = this.eyeL, d2 = bot2D(this.kind);
  let ex = exOf(p.eye ?? 'normal');
  if (p.eyeTo) ex = lerpEx(ex, exOf(p.eyeTo), clamp(p.eyeK ?? 0));
  const name = p.eye ?? 'normal';
  const bl = OPEN_EX.has(EX[name] ? name : EX_ALIAS[name] ?? 'normal') ? clamp(p.blink ?? 0) : 0;
  const lk = p.look ?? [0, 0], lx = clamp(lk[0], -1, 1), ly = clamp(lk[1], -1, 1);
  // pair centre slides with gaze + turn; the pair rolls and each eye tilts "\ \" when looking right
  const cx = this.eyeHome[0] + this.eyeSlide[0] * clamp(lx + 0.65 * turn, -1.2, 1.2);
  const cy = this.eyeHome[1] + this.eyeSlide[1] * ly;
  const pairRoll = 0.2 * lx + 0.08 * turn, tiltAll = 0.47 * lx + 0.14 * turn;
  const nearK = clamp(0.75 * lx + turn, -1, 1);
  const sep = L * (1.15 + 0.45 * Math.abs(lx)) * (1 - 0.12 * Math.abs(turn));
  const cr = Math.cos(pairRoll), sr = Math.sin(pairRoll);
  for (let e = 0; e < 2; e++) {
    const side = e === 0 ? -1 : 1, mir = -side;      // viewer-left eye is the template (mir = +1)
    const ws = 1 + 0.17 * nearK * mir;               // near eye wider, far eye narrower
    const sc = ex.sc * L;
    let ecx = cx + cr * side * sep * 0.5, ecy = cy + sr * side * sep * 0.5 + ex.dy * L;
    // keep the eye on the face: push it back inside the silhouette
    const margin = this.rimR * 0.7 + L * 0.34 * ex.sc;
    for (let it = 0; it < 3; it++) {
      const dd = d2(ecx, ecy);
      if (dd <= -margin) break;
      const ee = 1e-4, gx = (d2(ecx + ee, ecy) - d2(ecx - ee, ecy)) / (2 * ee), gy = (d2(ecx, ecy + ee) - d2(ecx, ecy - ee)) / (2 * ee), gl = Math.hypot(gx, gy) || 1;
      ecx -= (gx / gl) * (dd + margin); ecy -= (gy / gl) * (dd + margin);
    }
    const a = tiltAll + ex.rot * mir, ca = Math.cos(a), sa = Math.sin(a);
    const tr = (u, v) => { u *= mir * ws * sc; v *= sc; return [ecx + ca * u - sa * v, ecy + sa * u + ca * v]; };
    const P = ex.P.map(([u, v]) => tr(u, v));
    U.uEP.value[e * 2].set(P[0][0], P[0][1], P[1][0], P[1][1]);
    U.uEP.value[e * 2 + 1].set(P[2][0], P[2][1], P[3][0], P[3][1]);
    U.uER.value[e].set(ex.R[0] * sc * ws, ex.R[1] * sc * ws, ex.R[2] * sc * ws, ex.R[3] * sc * ws);
    // lids (blink closes both toward a slit)
    const lids = [ex.lt, ex.lb].map((ld, j) => {
      const nx = ld[0] * mir, ny = ld[1], c = ld[2];
      const wx = ca * nx - sa * ny, wy = sa * nx + ca * ny;
      return [wx, wy, c * sc + wx * ecx + wy * ecy];
    });
    U.uEL.value[e * 2].set(lids[0][0], lids[0][1], lids[0][2], 0.045 * sc);
    U.uEL.value[e * 2 + 1].set(lids[1][0], lids[1][1], lids[1][2], 0.045 * sc);
    const sy = 1 - 0.9 * smooth(0, 1, bl);
    U.uEB.value[e].set(ecx, ecy, 1 / sy, sy);
  }
}

// ---- the cheap cardboard "dot" disguise (Temu Alfred/Felipe): crooked paper glasses, a cardboard
// bow tie, a felt-paper beret, all held on with masking tape
function buildDisguise(m, B) {
  const f = B.f, dis = new THREE.Group();
  const card = m.ink(0xb98a55, { tex: 'paint', texAmt: 0.22, texScale: 160, rag: 0.12, hi: 0.04, line: 0.004 });
  const marker = m.ink(0x17130f, { tex: 'paint', texAmt: 0.45, texScale: 260, texCol: 0x6a4a2a, rag: 0.1, hi: 0.03, line: 0.004 });
  const tape = m.ink(0xfb7701, { tex: 'paint', texAmt: 0.12, texScale: 200, rag: 0.1, hi: 0.08, line: 0.003 });   // v3: Temu-orange tape (the costume is made from the Temu box)
  const felt = m.ink(0x1a1a1c, { tex: 'paint', texAmt: 0.35, texScale: 140, rag: 0.15, hi: 0.03, line: 0.006 });
  const front = (x, y) => { const z = rayIn(f, x, y, 0, 0, 0, 1, 0.5); const P = new THREE.Vector3(x, y, z); return { P, N: grad(f, x, y, z) }; };
  // glasses: two flat marker-blacked cardboard rings, different sizes, tilted; bent paper-clip bridge
  const [ex, ey] = m.eyeHome, L = m.eyeL;
  const g = new THREE.Group();
  const rings = [[-1, 0.044, 0.0125], [1, 0.038, 0.0115]];
  const ringPos = [];
  for (const [side, R, w] of rings) {
    const sp = front(ex + side * L * 0.86, ey + side * 0.006);
    const shp = new THREE.Shape(); shp.absarc(0, 0, R, 0, TAU, false);
    const hole = new THREE.Path(); hole.absarc(0.0015 * side, 0.001, R - w, 0, TAU, true); shp.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shp, { depth: 0.0045, bevelEnabled: false, curveSegments: 40 });
    const ring = new THREE.Group();
    ring.position.copy(sp.P).addScaledVector(sp.N, 0.009);
    ring.lookAt(ring.position.clone().add(sp.N));
    ring.rotateZ(side * 0.05);
    solid(geo, card, ring, 0.004, [0, 0, -0.0005]);
    const face = solid(new THREE.RingGeometry(R - w + 0.0008, R - 0.0009, 40, 1), marker, ring, 0, [0, 0, 0.0042]);
    face.userData.line = 0;
    g.add(ring);
    ringPos.push({ c: ring.position.clone(), R, side, N: sp.N });
  }
  // bridge: a bent strip + a piece of masking tape
  const [rl, rr] = ringPos;
  const a = rl.c.clone().add(new THREE.Vector3(rl.R * 0.96, 0.004, 0)), b = rr.c.clone().add(new THREE.Vector3(-rr.R * 0.96, 0.002, 0));
  const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += 0.008; mid.z += 0.004;
  solid(tube([a, mid, b], 0.0022, 12, 6), card, g, 0.003);
  const tp = solid(new THREE.BoxGeometry(0.02, 0.009, 0.0012), tape, g, 0.002, [mid.x, mid.y - 0.001, mid.z + 0.0025]);
  tp.rotation.z = 0.35;
  // temples: paper strips running back over the flanks, one bent
  for (const q of ringPos) {
    const o = q.c.clone().add(new THREE.Vector3(q.side * q.R, 0.002, -0.002));
    const sx = rayIn(f, 0, o.y, 0, q.side, 0, 0, 0.4);
    solid(tube([o, new THREE.Vector3(q.side * (sx + 0.004), o.y + (q.side > 0 ? 0.006 : 0), o.z * 0.4), new THREE.Vector3(q.side * (sx - 0.005), o.y + (q.side > 0 ? -0.004 : 0.003), -0.02)], 0.0017, 14, 5), card, g, 0.003);
  }
  g.rotation.z = 0.06;
  dis.add(g);
  // bow tie: a cardboard cut-out, marker-blacked unevenly, taped on crooked
  const bt = new THREE.Group();
  const bsp = front(0, Math.min(B.H * 0.16, 0.05));
  bt.position.copy(bsp.P).addScaledVector(bsp.N, 0.004);
  bt.lookAt(bt.position.clone().add(bsp.N));
  bt.rotateZ(-0.16);
  bt.scale.setScalar(1.75);
  const bow = new THREE.Shape();
  bow.moveTo(0, 0.006); bow.lineTo(0.034, 0.02); bow.lineTo(0.031, -0.002); bow.lineTo(0.036, -0.019); bow.lineTo(0, -0.006);
  bow.lineTo(-0.032, -0.021); bow.lineTo(-0.029, 0.001); bow.lineTo(-0.033, 0.018); bow.closePath();
  solid(new THREE.ExtrudeGeometry(bow, { depth: 0.003, bevelEnabled: false }), card, bt, 0.004, [0, 0, 0]);
  const inner = new THREE.Shape();
  inner.moveTo(0, 0.004); inner.lineTo(0.03, 0.016); inner.lineTo(0.027, -0.001); inner.lineTo(0.031, -0.015); inner.lineTo(0, -0.004);
  inner.lineTo(-0.027, -0.017); inner.lineTo(-0.025, 0.0); inner.lineTo(-0.029, 0.014); inner.closePath();
  const ink2 = solid(new THREE.ShapeGeometry(inner), marker, bt, 0, [0.0008, 0.0006, 0.0031]); ink2.userData.line = 0;
  const knot = solid(new THREE.BoxGeometry(0.011, 0.014, 0.004), card, bt, 0.003, [0, 0, 0.003]); knot.rotation.z = 0.1;
  solid(new THREE.BoxGeometry(0.024, 0.008, 0.001), tape, bt, 0.002, [-0.004, 0.009, 0.0055]).rotation.z = -0.5;
  dis.add(bt);
  // beret: a crumpled black felt-paper disc with a twisted nub, perched askew
  const top = new THREE.Vector3(-0.012, 0, 0.004);
  top.y = rayIn(f, top.x, 0.02, top.z, 0, 1, 0, 0.5) + 0.02;
  const br = new THREE.Group();
  br.position.set(top.x - 0.01, top.y + 0.002, top.z + 0.012);
  br.rotation.set(0.42, 0.2, 0.34, 'XYZ');
  const disc = new THREE.CylinderGeometry(0.1, 0.1, 0.009, 56, 2);
  const P = disc.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z) / 0.1, a2 = Math.atan2(z, x); P.setY(i, P.getY(i) + 0.008 * Math.sin(a2 * 5 + 1.3) * r - 0.018 * r * r + 0.0025 * Math.sin(a2 * 11) * r); }
  disc.computeVertexNormals();
  solid(disc, felt, br, 0.005);
  const nub = solid(new THREE.ConeGeometry(0.011, 0.022, 7, 2), felt, br, 0.003, [0.004, 0.014, 0]); nub.rotation.z = 0.4;
  solid(new THREE.BoxGeometry(0.034, 0.01, 0.0012), tape, br, 0.002, [0.07, -0.016, 0.03]).rotation.set(0.2, -0.4, 1.1);
  dis.add(br);
  // scale about the face centre so it pops on
  const pop = new THREE.Group();
  const fc = new THREE.Vector3(ex, ey, 0.05);
  pop.position.copy(fc); dis.position.copy(fc).negate();
  pop.add(dis);
  m.turnG.add(pop);
  pop.userData.def = 0; pop.userData.pop = true;
  m.toggles.disguise = pop;
}

// ---- paper name tag on a red string, hung from the upper-right flank
function buildTag(m, B, name) {
  const f = B.f;
  const y = B.H * 0.72;
  const sx = rayIn(f, 0, y, 0, -1, 0, 0, 0.5);
  const A = new THREE.Vector3(-sx * 0.8, y, 0); A.z = rayIn(f, A.x, A.y, 0, 0, 0, 1, 0.5) + 0.002;
  const tag = new THREE.Group(); tag.position.copy(A);
  const swing = new THREE.Group(); tag.add(swing);
  const paper = m.ink(0xf0e4c6, { tex: 'paint', texAmt: 0.1, texScale: 120, rag: 0.08, hi: 0.06, line: 0.004 });
  const red = m.ink(0xb0491d, { rag: 0, line: 0 });
  solid(tube([[0, 0, 0], [-0.004, -0.012, 0.004], [-0.002, -0.026, 0.006]], 0.0011, 16, 5), red, swing, 0);
  const W = 0.068, Hh = 0.034;
  const sh = new THREE.Shape();
  sh.moveTo(-W / 2, -Hh / 2); sh.lineTo(W / 2 - 0.007, -Hh / 2); sh.lineTo(W / 2, 0); sh.lineTo(W / 2 - 0.007, Hh / 2); sh.lineTo(-W / 2, Hh / 2); sh.closePath();
  const card = new THREE.Group(); card.position.set(-0.002, -0.026 - Hh / 2 + 0.003, 0.008); card.rotation.set(-0.08, -0.2, 0.08);
  swing.add(card);
  solid(new THREE.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false }), paper, card, 0.004);
  if (name && typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#16120e'; g.font = 'italic 600 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, 118, 66, 220);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const lm = Wash(0xffffff, { map: tex, transparent: true, depthWrite: false });
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.92, Hh * 0.92), lm);
    lab.position.set(-0.003, 0, 0.0014); lab.layers.set(1); lab.userData.line = 0;
    card.add(lab);
  }
  m.turnG.add(tag);
  tag.userData.def = 0; tag.userData.pop = true;
  m.toggles.tag = tag;
  m.tagSwing = swing;
}

// ================================================================== dots
// bodies in metres (origin on the ground under the body centre, facing +Z)
const DOTS = {
  felipe: {
    // a lumpy cloud: big crown lobe (under the beret), shoulder lobes, a fat lower rim of lobes
    col: 0x0f9bfb, shade: 0x0270c0, H: 0.31,
    f: (x, y, z) => {
      let d = sdEllipsoid(x, y - 0.17, z, 0.14, 0.14, 0.13);
      for (const [cx, cy, cz, r] of [[-0.03, 0.245, -0.01, 0.105], [0.105, 0.215, 0.0, 0.09], [0.155, 0.118, 0.005, 0.078], [0.08, 0.066, 0.03, 0.068],
        [-0.06, 0.066, 0.03, 0.07], [-0.15, 0.115, 0.0, 0.08], [-0.125, 0.21, -0.01, 0.078]]) d = smin(d, sdSphere(x - cx, y - cy, z - cz, r), 0.014);
      return smax(d, 0.006 - y, 0.035);
    },
    c: [0, 0.15, 0], tMax: 0.36,
  },
  alfred: {
    // a gumdrop / rounded pyramid: broad flat base, straight-ish flanks, soft apex a touch left
    col: 0xfccc21, shade: 0xc78f0e, H: 0.34,
    f: (x, y, z) => {
      const u = x + 0.045 * (y / 0.34);
      const d = sdRoundConeY(u, y - 0.09, z / 0.84, 0.17, 0.056, 0.2) * 0.84;
      return smax(d, 0.006 - y, 0.045);
    },
    c: [0, 0.13, 0], tMax: 0.36,
  },
  todd: {
    col: 0xa6ca12, shade: 0x6d8c06, H: 0.33,
    f: (x, y, z) => {
      let d = sdEllipsoid(x, y - 0.115, z, 0.158, 0.12, 0.14);
      d = smin(d, sdEllipsoid(x, y - 0.08, z - 0.01, 0.17, 0.08, 0.14), 0.04);
      d = smin(d, sdSphere(x - 0.092, y - 0.25, z - 0.022, 0.074), 0.045);
      d = smin(d, sdSphere(x + 0.092, y - 0.25, z - 0.022, 0.074), 0.045);
      return smax(d, 0.006 - y, 0.035);
    },
    c: [0, 0.14, 0.01], tMax: 0.34,
  },
  jojo: {
    // a puffy heart: two lobes tapering into a soft, rounded point
    col: 0xf61ba7, shade: 0xb40d79, H: 0.33,
    f: (x, y, z) => {
      const zz = z / 0.72;
      const L = sdRoundCone3(x, y, zz, -0.086, 0.215, 0, 0.0, 0.04, 0, 0.106, 0.036);
      const R = sdRoundCone3(x, y, zz, 0.086, 0.215, 0, 0.0, 0.04, 0, 0.106, 0.036);
      return smax(smin(L, R, 0.03) * 0.75, 0.006 - y, 0.03);
    },
    c: [0, 0.17, 0], tMax: 0.36,
  },
  iggy: {
    col: 0xfa7593, shade: 0xc9425b, H: 0.36,
    f: (x, y, z) => smax(sdEllipsoid(x, y - 0.15, z, 0.153, 0.148, 0.148), 0.006 - y, 0.03),
    c: [0, 0.15, 0], tMax: 0.3,
  },
  dottie: {
    col: 0x14c08e, shade: 0x078a62, H: 0.3,
    f: (x, y, z) => {
      const zz = z / 0.72;
      let d = sdEllipsoid(x, y - 0.15, zz, 0.115, 0.1, 0.12);
      for (const [sx, sy, r] of [[-0.11, 0.212, 0.093], [0.11, 0.212, 0.093], [-0.115, 0.088, 0.088], [0.115, 0.088, 0.088]]) d = smin(d, sdSphere(x - sx, y - sy, zz, r), 0.024);
      return smax(d * 0.75, 0.006 - y, 0.03);
    },
    c: [0, 0.15, 0], tMax: 0.34,
  },
};
const FUR = [0.006, 0.0046];      // tuft cell, tuft length (m)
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
function sdRoundConeY(x, y, z, r1, r2, h) {
  const b = (r1 - r2) / h, a = Math.sqrt(1 - b * b);
  const qx = Math.hypot(x, z), qy = y;
  const k = -b * qx + a * qy;
  if (k < 0) return Math.hypot(qx, qy) - r1;
  if (k > a * h) return Math.hypot(qx, qy - h) - r2;
  return qx * a + qy * b - r1;
}
function dotBody(kind) {
  return cached('dotgeo:' + kind, () => {
    const D = DOTS[kind];
    const geo = radialMesh(D.f, D.c, 104, D.tMax, tufts(FUR[0], FUR[1], kind.length * 31 + 7));
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    return { geo, H: bb.max.y, halfW: Math.max(-bb.min.x, bb.max.x), depth: Math.max(-bb.min.z, bb.max.z) };
  });
}
// front surface (base, no fur) at body-space (x, y)
function frontAt(f, x, y, z0 = 0) {
  const z = rayIn(f, x, y, z0, 0, 0, 1, 0.5) + z0;
  const P = new THREE.Vector3(x, y, z), N = grad(f, x, y, z);
  return { P, N };
}
function orient(obj, P, N, up = new THREE.Vector3(0, 1, 0)) {
  const X = new THREE.Vector3().crossVectors(up, N).normalize();
  const Y = new THREE.Vector3().crossVectors(N, X).normalize();
  obj.position.copy(P);
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, N));
  return obj;
}

// a bow tie (soft black, velvet-ish) — a pair of puffy wings + a knot
const bowGeo = () => cached('bow', () => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.007);
  sh.bezierCurveTo(0.014, 0.012, 0.03, 0.026, 0.04, 0.022);
  sh.bezierCurveTo(0.05, 0.018, 0.05, -0.018, 0.04, -0.022);
  sh.bezierCurveTo(0.03, -0.026, 0.014, -0.012, 0, -0.007);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.0045, bevelSegments: 6, curveSegments: 24 });
  g.translate(0, 0, -0.004);
  g.computeVertexNormals();
  return g;
});
function bowTie(m, parent, P, N, k, mat) {
  const g = orient(new THREE.Group(), P, N);
  for (const side of [-1, 1]) {
    const w = solid(bowGeo(), mat, g, 0.005 * k, [side * 0.004 * k, 0, 0.006 * k]);
    w.scale.set(side * k, k, k);
    w.rotation.set(0, side * -0.18, side * 0.05);
  }
  const knot = solid(SPH, mat, g, 0.004 * k, [0, 0, 0.011 * k]);
  knot.scale.set(0.011 * k, 0.012 * k, 0.008 * k);
  parent.add(g);
  return g;
}

// ---- dot eye sets: name → Group (both eyes); pose picks one
function addEyeSet(m, name, g) { m.eyeSets[name] = g; m.turnG.add(g); g.visible = false; return g; }
// glossy black bead (felt-mascot eye) with a white highlight
function bead(m, rx, ry, rz) {
  const g = new THREE.Group();
  const b = solid(SPH, m.beadMat, g, 0.0, [0, 0, 0], false); b.scale.set(rx, ry, rz);
  const h = solid(SPH_S, m.glintMat, g, 0, [-rx * 0.35, ry * 0.42, rz * 0.62], false); h.scale.set(rx * 0.24, ry * 0.2, rz * 0.2);
  g.userData.bead = b;
  return g;
}
// a glossy black pupil: a spherical cap hugging an eyeball of radius r (cap half-angle a), + glint
function pupilCap(m, parent, r, a) {
  const geo = cached('cap:' + r.toFixed(4) + ':' + a.toFixed(3), () => new THREE.SphereGeometry(r * 1.012, 40, 12, 0, TAU, 0, a).rotateX(Math.PI / 2));
  const cap = solid(geo, m.beadMat, parent, 0, [0, 0, 0], false);
  const gl = solid(SPH_S, m.glintMat, parent, 0, [0, 0, 0], false);
  const ga = a * 0.45;
  gl.position.set(-Math.sin(ga) * r * 0.7, Math.sin(ga) * r * 0.75, Math.cos(ga) * r * 1.02);
  gl.scale.set(r * 0.13, r * 0.11, r * 0.05);
  cap.userData.bead = true;
  return cap;
}
// closed / happy arcs as round black rubber tubes lying on the fur surface
function arcEye(m, f, cx, cy, w, sag, r, off, rot = 0) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const u = -1 + (2 * i) / 10;
    let x = u * w, y = -sag * (1 - u * u);
    [x, y] = [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)];
    const s = frontAt(f, cx + x, cy + y);
    pts.push(s.P.addScaledVector(s.N, off));
  }
  return solid(capTube(pts, r, 28), m.inkMat, null, 0.0, [0, 0, 0], false);
}
function chevEye(m, f, cx, cy, w, h, r, off, dir) {
  const raw = [[-w * dir, h], [w * dir * 0.9, 0], [-w * dir, -h]];
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, seg = u < 0.5 ? 0 : 1, v = (u - seg * 0.5) * 2;
    const a = raw[seg], b = raw[seg + 1];
    const s = frontAt(f, cx + a[0] + (b[0] - a[0]) * v, cy + a[1] + (b[1] - a[1]) * v);
    pts.push(s.P.addScaledVector(s.N, off));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.1);
  const tg = new THREE.TubeGeometry(curve, 36, r, 10, false);
  const c1 = SPH_S.clone().scale(r, r, r).translate(pts[0].x, pts[0].y, pts[0].z), c2 = SPH_S.clone().scale(r, r, r).translate(pts[12].x, pts[12].y, pts[12].z);
  return solid(mergeGeos([tg, c1, c2]), m.inkMat, null, 0, [0, 0, 0], false);
}
// a standard set of stroke expressions for a dot at eye centres (±ex, ey)
function strokeEyes(m, f, ex, ey, w, r, off, cx = 0, which = ['closed', 'happy', 'squeeze', 'sleepy']) {
  const make = (fn) => { const g = new THREE.Group(); for (const side of [-1, 1]) g.add(fn(side)); return g; };
  if (which.includes('closed')) addEyeSet(m, 'closed', make((s) => arcEye(m, f, cx + s * ex, ey, w, w * 0.45, r, off)));
  if (which.includes('happy')) addEyeSet(m, 'happy', make((s) => arcEye(m, f, cx + s * ex, ey + w * 0.2, w, -w * 0.55, r, off)));
  if (which.includes('squeeze')) addEyeSet(m, 'squeeze', make((s) => chevEye(m, f, cx + s * ex, ey, w * 0.62, w * 0.7, r, off, -s)));
  if (which.includes('sleepy')) addEyeSet(m, 'sleepy', make((s) => arcEye(m, f, cx + s * ex, ey - w * 0.1, w * 0.9, w * 0.12, r * 0.95, off)));
}

export function makeDot(kind = 'felipe', seed = 1, opts = {}) {
  if (!DOTS[kind]) kind = DOT_KINDS[Math.abs(seed | 0) % DOT_KINDS.length];
  const D = DOTS[kind], S = opts.scale ?? 1;
  const m = new Member(kind, 'dot', seed, S);
  const B = dotBody(kind), f = D.f;
  m.f = f; m.H = B.H * S; m.halfW = B.halfW * S; m.depth = B.depth * S;
  const shade = tintFor(D.col, D.shade);
  const furMat = { tex: 'paint', texAmt: 0.1, texScale: 38, shade, rag: 0.3, hi: 0.02, soft: 0.12, vertexColors: true };
  m.bodyMat = m.ink(D.col, { ...furMat, line: 0.009 * S }, true);
  m.body = solid(B.geo, m.bodyMat, m.turnG, 0.009 * S);
  m.inkMat = m.ink(0x0b0b0c, { shadeAmt: 0.25, rag: 0, hi: 0.18, line: 0 });
  m.beadMat = m.ink(0x050506, { shadeAmt: 0.0, rag: 0, hi: 0.0, line: 0 });
  m.glintMat = m.ink(0xffffff, { shadeAmt: 0.0, rag: 0, selfLit: 0.35, line: 0 });
  m.whiteMat = m.ink(0xfbfaf6, { shadeAmt: 0.55, rag: 0.05, hi: 0.12, line: 0 });
  const blackSoft = (o = {}) => m.ink(0x141416, { tex: 'paint', texAmt: 0.2, texScale: 90, rag: 0.12, hi: 0.1, ...o });
  const furOff = FUR[1] * 0.75;
  m.eyeSets = {};
  m.turnYaw = 0.32;
  m.lookPivot = [];
  const H = B.H;
  if (kind === 'felipe') {
    // small glossy black vertical ovals, close together, right of centre
    const ex = 0.043, ey = 0.178, cx = 0.034;
    const make = (sx, sy) => {
      const g = new THREE.Group();
      for (const side of [-1, 1]) { const s = frontAt(f, cx + side * ex, ey); const b = orient(bead(m, 0.0148 * sx, 0.027 * sy, 0.0095), s.P.addScaledVector(s.N, furOff + 0.0035), s.N); g.add(b); m.lookPivot.push(b); b.userData.home = b.position.clone(); }
      return g;
    };
    addEyeSet(m, 'normal', make(1, 1));
    addEyeSet(m, 'wide', make(1.25, 1.2));
    strokeEyes(m, f, ex, ey, 0.017, 0.0042, furOff + 0.002, cx);
    m.eyeDefault = 'normal';
    buildBeret(m, f, B, opts.mount);
    if (opts.mount) {
      const sx = 0.05, sz = -0.065;
      const sy = rayIn(f, sx, 0.05, sz, 0, 1, 0, 0.4) + 0.05;
      m.seat = new THREE.Object3D(); m.seat.position.set(sx, sy + FUR[1] * 0.4, sz);
      m.turnG.add(m.seat);
    }
  } else if (kind === 'alfred') {
    const ex = 0.054, ey = 0.17, cx = -0.008;
    // big round black glasses, temples sticking out past the body
    const gl = new THREE.Group();
    const R = 0.047, tr = 0.0055;
    const lens = [];
    for (const side of [-1, 1]) {
      const s = frontAt(f, cx + side * ex, ey);
      const ring = orient(new THREE.Group(), s.P.addScaledVector(s.N, furOff + 0.012), new THREE.Vector3(0, 0, 1));
      solid(new THREE.TorusGeometry(R, tr, 14, 72), m.inkMat, ring, 0.004, [0, 0, 0], false);
      gl.add(ring);
      lens.push({ c: ring.position.clone(), side });
    }
    const [l0, l1] = lens;
    const a = l0.c.clone().add(new THREE.Vector3(R, 0.004, 0)), b = l1.c.clone().add(new THREE.Vector3(-R, 0.004, 0));
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += 0.009;
    solid(capTube([a, mid, b], tr * 0.85, 12), m.inkMat, gl, 0.003, [0, 0, 0], false);
    for (const q of lens) {
      const o = q.c.clone().add(new THREE.Vector3(q.side * R, 0.004, -0.002));
      const sx = rayIn(f, 0, o.y, 0, q.side, 0, 0, 0.4);
      const tip = new THREE.Vector3(q.side * (sx + 0.03), o.y + 0.002, o.z - 0.02);
      solid(capTube([o, o.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, 0.001, 0)), tip], tr * 0.85, 10), m.inkMat, gl, 0.003, [0, 0, 0], false);
    }
    m.turnG.add(gl); m.toggles.glasses = gl; gl.userData.def = 1;
    m.glassLens = lens;
    // closed ◡ arcs (default), happy ∩, squeeze, sleepy; open eyeballs for a double-take
    strokeEyes(m, f, ex, ey - 0.004, 0.018, 0.0043, furOff + 0.002, cx);
    const open = new THREE.Group();
    for (const q of lens) {
      const er = R * 0.97, ec = new THREE.Vector3(q.c.x, q.c.y, q.c.z - er * 0.8);
      const eb = solid(SPH, m.whiteMat, open, 0.0, [ec.x, ec.y, ec.z], false); eb.scale.setScalar(er);
      const pv = new THREE.Group(); pv.position.copy(ec); open.add(pv);
      pupilCap(m, pv, er, 0.42);
      pv.userData.rot = true; pv.userData.rotK = 0.7;
      m.lookPivot.push(pv);
    }
    addEyeSet(m, 'open', open);
    m.eyeSets.wide = open; m.eyeSets.normal = m.eyeSets.closed;
    m.eyeDefault = 'closed';
    const bs = frontAt(f, 0, 0.05);
    bowTie(m, m.turnG, bs.P.addScaledVector(bs.N, furOff + 0.005), bs.N, 1.4, blackSoft({ line: 0.004 }));
  } else if (kind === 'todd') {
    // eyeballs set into the two bumps: white glossy balls, big black pupils (look up by default)
    const ER = 0.056;
    const balls = [];
    const pupils = { normal: [], wide: [] };
    const lidMat = m.ink(D.col, { ...furMat, vertexColors: false, line: 0.004 }, true);
    for (const side of [-1, 1]) {
      const c = new THREE.Vector3(side * 0.092, 0.268, 0.072);
      const eb = solid(SPH, m.whiteMat, m.turnG, 0.004, [c.x, c.y, c.z]); eb.scale.set(ER, ER, ER * 0.92);
      const hl = solid(SPH_S, m.glintMat, m.turnG, 0, [c.x - 0.017, c.y + 0.021, c.z + ER * 0.8], false); hl.scale.set(0.007, 0.006, 0.002);
      balls.push({ c, side });
    }
    const pupilSet = (k) => {
      k *= 1.08;
      const g = new THREE.Group();
      for (const q of balls) {
        const pv = new THREE.Group(); pv.position.copy(q.c); g.add(pv);
        pupilCap(m, pv, ER * 0.925, 0.72 * k);
        pv.userData.rot = true; m.lookPivot.push(pv);
      }
      return g;
    };
    addEyeSet(m, 'normal', pupilSet(1));
    addEyeSet(m, 'wide', pupilSet(0.72));
    // lids: furry caps that close down over the eyeballs
    // lidY: where the lid's edge crosses the eyeball seen from the front (1 open … −1 shut); tilt rolls it
    const lidSet = (lidY, line, tilt = 0) => {
      const g = new THREE.Group();
      for (const q of balls) {
        const th = Math.acos(clamp(lidY, -1, 1));
        const lg = cached('lid:' + th.toFixed(3), () => new THREE.SphereGeometry(ER * 1.07, 40, 20, 0, TAU, 0, th));
        const lid = solid(lg, lidMat, g, 0.004, [q.c.x, q.c.y, q.c.z]);
        lid.rotation.set(0.1, 0, -q.side * tilt);
        if (line) {
          const pts = []; for (let i = 0; i <= 10; i++) { const a = -0.9 + 1.8 * (i / 10); pts.push(new THREE.Vector3(q.c.x + Math.sin(a) * ER * 0.9, q.c.y + line * (1 - Math.cos(a)) * ER * 0.4 - 0.002, q.c.z + Math.cos(a) * ER * 1.02)); }
          solid(capTube(pts, 0.0032, 20), m.inkMat, g, 0, [0, 0, 0], false);
        }
      }
      return g;
    };
    const sl = lidSet(0.08, 0); sl.add(pupilSet(1)); addEyeSet(m, 'sleepy', sl);
    addEyeSet(m, 'closed', lidSet(-1, 0.25));
    addEyeSet(m, 'happy', lidSet(-1, -0.6));
    const sq = lidSet(-1, 0);
    for (const q of balls) {
      const dir = -q.side, pts = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8, a = (u < 0.5 ? 1 - 2 * u : 2 * u - 1); pts.push(new THREE.Vector3(q.c.x + dir * (0.5 - a) * 0.034 - dir * 0.0, q.c.y + (u - 0.5) * 0.045, q.c.z + ER * 1.04 - a * 0.004)); }
      solid(capTube(pts, 0.0034, 16), m.inkMat, sq, 0, [0, 0, 0], false);
    }
    addEyeSet(m, 'squeeze', sq);
    const wo = lidSet(0.42, 0, 0.45); wo.add(pupilSet(0.85));
    addEyeSet(m, 'worried', wo);
    m.eyeDefault = 'normal';
    const bs = frontAt(f, 0, 0.045);
    bowTie(m, m.turnG, bs.P.addScaledVector(bs.N, furOff + 0.005), bs.N, 1.35, blackSoft({ line: 0.004 }));
  } else if (kind === 'jojo') {
    // opaque round black sunglasses on a thin arched wire; eyes behind them (shades off)
    const ex = 0.064, ey = 0.135;
    const shades = new THREE.Group();
    const lensMat = m.ink(0x09090b, { shadeAmt: 0.0, rag: 0, hi: 0.06, line: 0.004 });
    const sheen = m.ink(0x55555c, { shadeAmt: 0.0, rag: 0, line: 0 });
    const lensG = cached('jojolens', () => lathe([[0.0001, -0.003], [0.037, -0.003], [0.0418, -0.0016], [0.043, 0.0], [0.0418, 0.0016], [0.037, 0.0032], [0.0001, 0.0038]], 56, 20));
    const cs = [];
    for (const side of [-1, 1]) {
      const s = frontAt(f, side * ex, ey);
      const P = s.P.addScaledVector(s.N, furOff + 0.0095);
      const l = solid(lensG, lensMat, shades, 0.004, [P.x, P.y, P.z], false);
      l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(side * 0.12, 0, 1).normalize());
      const gl = solid(SPH_S, sheen, shades, 0, [P.x - 0.014, P.y + 0.018, P.z + 0.0042], false); gl.scale.set(0.011, 0.0022, 0.0008); gl.rotation.z = 0.55;
      cs.push({ P, side });
    }
    const wire = m.ink(0x1b1b1e, { shadeAmt: 0.3, rag: 0, hi: 0.2, line: 0 });
    const a = cs[0].P.clone().add(new THREE.Vector3(0.04, 0.004, 0)), b = cs[1].P.clone().add(new THREE.Vector3(-0.04, 0.004, 0));
    const q1 = a.clone().lerp(b, 0.25), q2 = a.clone().lerp(b, 0.5), q3 = a.clone().lerp(b, 0.75);
    q1.y += 0.006; q2.y += 0.011; q3.y += 0.006; q2.z += 0.003;
    solid(capTube([a, q1, q2, q3, b], 0.0022, 24), wire, shades, 0);
    for (const q of cs) {
      const o = q.P.clone().add(new THREE.Vector3(q.side * 0.042, 0.003, -0.004));
      const sx = rayIn(f, 0, o.y, 0, q.side, 0, 0, 0.4);
      solid(capTube([o, new THREE.Vector3(q.side * (sx + 0.012), o.y + 0.001, o.z * 0.5), new THREE.Vector3(q.side * (sx + 0.006), o.y, -0.02)], 0.0022, 12), wire, shades, 0);
    }
    m.turnG.add(shades); m.toggles.shades = shades; shades.userData.def = 1;
    const make = (sx, sy) => { const g = new THREE.Group(); for (const side of [-1, 1]) { const s = frontAt(f, side * ex * 0.8, ey); const b2 = orient(bead(m, 0.012 * sx, 0.02 * sy, 0.008), s.P.addScaledVector(s.N, furOff * 0.7), s.N); g.add(b2); b2.userData.home = b2.position.clone(); m.lookPivot.push(b2); } return g; };
    addEyeSet(m, 'normal', make(1, 1)); addEyeSet(m, 'wide', make(1.25, 1.2));
    strokeEyes(m, f, ex * 0.8, ey, 0.016, 0.0042, furOff + 0.002);
    m.eyeDefault = 'normal';
    m.eyesNeedShadesOff = true;
  } else if (kind === 'iggy') {
    const ex = 0.058, ey = 0.14;
    strokeEyes(m, f, ex, ey, 0.03, 0.0062, furOff + 0.002);
    const make = (sx, sy) => { const g = new THREE.Group(); for (const side of [-1, 1]) { const s = frontAt(f, side * ex, ey + 0.005); const b2 = orient(bead(m, 0.012 * sx, 0.019 * sy, 0.008), s.P.addScaledVector(s.N, furOff * 0.7), s.N); g.add(b2); b2.userData.home = b2.position.clone(); m.lookPivot.push(b2); } return g; };
    addEyeSet(m, 'open', make(1, 1)); addEyeSet(m, 'wide', make(1.25, 1.2));
    m.eyeSets.normal = m.eyeSets.closed;
    m.eyeDefault = 'closed';
    const pomGeo = cached('pom', () => radialMesh((x, y, z) => sdSphere(x, y, z, 0.056), [0, 0, 0], 56, 0.1, tufts(0.0062, 0.0075, 313, 0.15)));
    const pomMat = m.ink(0xfb8aa3, { ...furMat, line: 0.007 }, true);
    for (const [px, py, pz, k] of [[-0.052, 0.292, -0.062, 1.05], [0.058, 0.286, -0.078, 1.0]]) { const pm = solid(pomGeo, pomMat, m.turnG, 0.007, [px, py, pz]); pm.scale.setScalar(k); }
    m.topExtra = 0.355;
    buildHeadphones(m, f, B);
  } else if (kind === 'dottie') {
    // big black vertical ovals with a white four-point sparkle and a small white dot
    const ex = 0.05, ey = 0.155;
    const spark = cached('sparkle', () => {
      const sh = new THREE.Shape(); const n = 4, R = 1, r = 0.3;
      for (let i = 0; i <= n * 2; i++) { const a = (i * Math.PI) / n + Math.PI / 2, rr = i % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i === 0) sh.moveTo(x, y); else sh.quadraticCurveTo(Math.cos(a - Math.PI / n / 2) * rr * 0.55, Math.sin(a - Math.PI / n / 2) * rr * 0.55, x, y); }
      return new THREE.ShapeGeometry(sh, 6);
    });
    const make = (sx, sy) => {
      const g = new THREE.Group();
      for (const side of [-1, 1]) {
        const s = frontAt(f, side * ex, ey);
        const e = orient(new THREE.Group(), s.P.addScaledVector(s.N, furOff * 0.6), s.N);
        const ov = solid(SPH, m.beadMat, e, 0.0, [0, 0, 0], false); ov.scale.set(0.037 * sx, 0.056 * sy, 0.011); e.userData.bead = true;
        const sp = solid(spark, m.glintMat, e, 0, [-0.005 * sx, 0.015 * sy, 0.0112], false); sp.scale.setScalar(0.019 * sx);
        const dt = solid(SPH_S, m.glintMat, e, 0, [0.014 * sx, -0.009 * sy, 0.0102], false); dt.scale.set(0.0058 * sx, 0.0058 * sy, 0.001);
        g.add(e); e.userData.home = e.position.clone(); m.lookPivot.push(e);
      }
      return g;
    };
    addEyeSet(m, 'normal', make(1, 1)); addEyeSet(m, 'wide', make(1.12, 1.1));
    strokeEyes(m, f, ex, ey, 0.026, 0.0055, furOff + 0.002);
    m.eyeDefault = 'normal';
  }
  m.poseEyes = dotEyes;
  m.finish();
  m.H = Math.max(m.H, (m.topExtra ?? 0) * S);
  m.pose({});
  return m;
}
const DOT_ALIAS = { surprised: 'wide', scared: 'wide', laughing: 'squeeze', drowsy: 'sleepy', proud: 'happy', celebrate: 'happy', worried: 'normal', angry: 'squeeze', sad: 'sleepy', suspicious: 'sleepy', open: 'normal', determined: 'normal' };
function dotEyes(p, t, turn) {
  let e = p.eye ?? this.eyeDefault;
  if (!this.eyeSets[e]) e = this.eyeSets[DOT_ALIAS[e]] ? DOT_ALIAS[e] : this.eyeDefault;
  if (this.kind === 'todd' && e === 'worried') e = 'worried';
  const bl = clamp(p.blink ?? 0);
  const shadesOn = this.eyesNeedShadesOff ? clamp(p.shades ?? 1) > 0.5 : false;
  if (bl > 0.6 && this.eyeSets.closed && (e === 'normal' || e === 'wide' || e === 'open') && this.kind !== 'iggy') e = 'closed';
  const sel = this.eyeSets[e];
  for (const g of new Set(Object.values(this.eyeSets))) g.visible = false;
  if (sel && !shadesOn) {
    sel.visible = true;
    const k = bl > 0 && bl <= 0.6 ? 1 - bl * 1.1 : 1;
    sel.scale.set(1, 1, 1);
    // squash the beads vertically while blinking (about their own centres)
    for (const c of this.lookPivot) if (c.userData.bead || c.children[0]?.userData?.bead) c.scale.set(1, Math.max(0.15, k), 1);
  }
  const lk = p.look ?? (this.kind === 'todd' ? [0.15, 0.22] : [0, 0]);
  const lx = clamp(lk[0], -1, 1), ly = clamp(lk[1], -1, 1);
  for (const pv of this.lookPivot) {
    if (pv.userData.rot) { const rk = pv.userData.rotK ?? 1; pv.rotation.set(-ly * 0.5 * rk, lx * 0.55 * rk, 0); }
    else if (pv.userData.range) pv.position.set(pv.userData.home.x + lx * pv.userData.range[0], pv.userData.home.y + ly * pv.userData.range[1], pv.userData.home.z);
    else if (pv.userData.home) pv.position.set(pv.userData.home.x + lx * 0.008, pv.userData.home.y + ly * 0.006, pv.userData.home.z);
  }
}

// ---- Felipe's black fuzzy felt beret (tilted left, pom nub on top)
function buildBeret(m, f, B, mount) {
  const beret = new THREE.Group();
  const geo = cached('beretGeo', () => {
    const sdB = (x, y, z) => {
      let d = sdEllipsoid(x, y, z, 0.17, 0.064, 0.156);
      d = smax(d, -0.02 - y, 0.026);
      d = smin(d, sdSphere(x - 0.008, y - 0.078, z, 0.028), 0.012);
      return d;
    };
    return radialMesh(sdB, [0, 0.012, 0], 72, 0.24, tufts(0.0062, 0.0042, 99, 0.25));
  });
  const felt = m.ink(0x161618, { tex: 'paint', texAmt: 0.25, texScale: 70, rag: 0.25, hi: 0.06, soft: 0.1, vertexColors: true, line: 0.007 });
  const top = new THREE.Vector3(-0.035, 0, 0.0);
  top.y = rayIn(f, top.x, 0.05, top.z, 0, 1, 0, 0.4) + 0.05;
  beret.position.set(top.x - (mount ? 0.03 : 0.012), top.y - (mount ? 0.075 : 0.05), top.z + (mount ? 0.06 : 0.006));
  beret.rotation.set(mount ? 0.42 : 0.16, 0.25, mount ? 0.3 : 0.44, 'XYZ');
  solid(geo, felt, beret, 0.007);
  m.turnG.add(beret);
  beret.userData.def = 1; m.toggles.beret = beret;
  beret.updateMatrix();
  const tip = new THREE.Vector3(0, 0.105, 0).applyMatrix4(beret.matrix);
  m.topExtra = tip.y;
}

// ---- Iggy's over-ear headphones: band over the crown (in front of the pom-pom ears), big cups
function buildHeadphones(m, f, B) {
  const ph = new THREE.Group();
  const mat = m.ink(0x141416, { tex: 'paint', texAmt: 0.05, texScale: 40, rag: 0.12, hi: 0.14, line: 0.006 });
  const cush = m.ink(0x232327, { tex: 'paint', texAmt: 0.2, texScale: 120, rag: 0.12, hi: 0.05, line: 0.004 });
  const cy = 0.15, bz = 0.012;
  const sxC = rayIn(f, 0, cy, bz, 1, 0, 0, 0.4);
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * (i / 20);
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const tt = rayIn(f, 0, cy, bz, dir.x, dir.y, dir.z, 0.4);
    pts.push(new THREE.Vector3(0, cy, bz).addScaledVector(dir, tt + 0.016));
  }
  solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.008, 12, false), mat, ph, 0.006);
  const cupG = cached('cup', () => lathe([[0.0001, -0.022], [0.034, -0.022], [0.05, -0.016], [0.055, 0.0], [0.051, 0.015], [0.036, 0.022], [0.0001, 0.024]], 48, 24));
  for (const side of [-1, 1]) {
    const cup = solid(cupG, mat, ph, 0.006, [side * (sxC + 0.018), cy, bz]);
    cup.rotation.set(0, 0, side * Math.PI / 2);
    const cu = solid(new THREE.TorusGeometry(0.043, 0.011, 12, 40), cush, ph, 0.004, [side * (sxC - 0.002), cy, bz]);
    cu.rotation.set(0, Math.PI / 2, 0);
  }
  m.turnG.add(ph); m.toggles.phones = ph; ph.userData.def = 1;
}

// Felipe at ~1.1 m wide: a 1.16 m character can stand on him. m.seat sits on top (follows the
// squash/turn); read its world position after pose() to place the rider's feet.
export function makeFelipeMount(seed = 1) {
  const B = dotBody('felipe');
  const S = 1.1 / (B.halfW * 2);
  const m = makeDot('felipe', seed, { scale: S, mount: true });
  m.kind = 'felipeMount';
  return m;
}

// convenience: 'bot:poteto' · 'bot:cloud:green' · 'cloud' · 'todd' · 'dot:todd' · 'felipeMount'
export function makeCrew(name, seed = 1) {
  const parts = name.split(':');
  if (parts[0] === 'felipeMount') return makeFelipeMount(seed);
  if (parts[0] === 'dot') return parts[1] === 'felipeMount' ? makeFelipeMount(seed) : makeDot(parts[1], seed);
  if (DOTS[parts[0]]) return makeDot(parts[0], seed);
  const rest = parts[0] === 'bot' ? parts.slice(1) : parts;
  const N = NAMED[rest[0]];
  if (N) return makeBot(N.shape, seed, { color: N.color, eyeDark: N.eyeDark, name: N.name, skin: N.skin });
  return makeBot(rest[0], seed, { color: rest[1] });
}

// A springy hop: u ∈ [0,1) over one hop. Anticipation squash → stretch on take-off → airborne →
// stretch into the landing → splat → recoil. Spread into pose(): m.pose({ ...hopPose(u, 0.12), pos, … })
export function hopPose(u, height = 0.12) {
  u = ((u % 1) + 1) % 1;
  const a0 = 0.16, a1 = 0.84;
  if (u < a0) { const k = u / a0; return { lift: 0, squash: 1 - 0.22 * Math.sin(k * Math.PI * 0.5) * (1 - k * 0.2), stretch: 0 }; }
  if (u < a1) {
    const k = (u - a0) / (a1 - a0), y = 4 * k * (1 - k);
    const v = Math.abs(1 - 2 * k);
    return { lift: height * y, squash: 1, stretch: 0.22 * v * v - 0.03 * y };
  }
  const k = (u - a1) / (1 - a1);
  const sq = 1 - 0.28 * Math.sin(k * Math.PI) * Math.exp(-k * 1.5) + 0.06 * Math.sin(k * Math.PI * 2.2) * k;
  return { lift: 0, squash: sq, stretch: 0 };
}
