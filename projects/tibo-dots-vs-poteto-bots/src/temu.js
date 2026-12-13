// THE TEMU PARCEL — the cheap delivery Tibo's dots arrive in, vacuum-packed flat like compressed plush (a parody gag).
//
//   temuBox(opts) → THREE.Group
//       Origin = centre of the bottom face. FRONT (the big logo + shipping label) = +Z, UP = +Y.
//       Size 0.95 (X) × 0.52 (Y) × 0.62 (Z) m (opts.w / h / d override), 8 mm corrugated kraft board, built like a
//       real RSC carton: the long flaps (front/back) meet on a centre seam running along X, the short flaps (left/
//       right) fold underneath. Inside: 0.93 × 0.50 × 0.60 m → 8 flat-packed dots stack as 4 layers of 2.
//       Brand orange #FB7701 everywhere: tape, logos, a printed band "Shop like a billionaire" round the bottom.
//     userData.set({ flaps, burst, tape, squash, tapePull }) — a pure function of the values:
//       flaps   0..1  the four top flaps hinge open (long flaps first, then the short ones); 1 = wide open, hanging
//                     outward (≈ 205°)
//       burst   0..1  progress through the violent pop: every flap flings fully back (≈ 240°) with an overshoot that
//                     slaps against the walls, the walls bulge out and spring back, the carton jolts. Settles at 1
//                     (flaps stay flung back). Drive it 0 → 1 over ~0.6–0.8 s.
//       tape    0..1  the orange tape on the top seam peels from the −X end to the +X end. Unheld, the peeled part rolls
//                     up into a little scroll on the peel line; from 0.86 → 1 it lets go and flops over the +X edge
//                     (the +X side tab stays stuck), hanging down the side and lying on the grass. If the flaps open
//                     while it is still stuck, it splits along the seam (each half rides its flap) — "slit open" works.
//       tapePull [x,y,z] (box space, optional) the free end of the peeled strip is held there (Tibo's fingers) and the
//                     strip bows between the peel line and that point; without it the peeled strip curls up by itself.
//       squash  0..1  set-down thud (squats 9 %, the walls bulge)
//     userData.size [W, H, D] · userData.inner { w, d, floor } (interior, box space)
//     userData.mouth(out?) → world point at the centre of the top opening (for packingPeanuts' origin)
//     userData.tapeTip(out?) → world point of the peeled strip's free end (glue a hand to it)
//     userData.parts { flaps: {front, back, left, right} pivots, walls, tape }
//
//   cardboardScrap(opts) → THREE.Group — a torn ≈ 0.3 × 0.24 m piece of a flap: the corner of the orange logo
//       ("TE" + the dress / horse pictograms), a strip of orange TEMU tape along its folded edge, fluffy torn edges.
//       Origin = centre of the piece; it lies in the XY plane, printed side facing +Z (plain kraft on −Z).
//       userData.size [w, h, t]. opts.seed varies the tear.
//
//   packingPeanuts(n = 60) → { root, update(t, t0, origin, opts) }
//       n white S-shaped foam packing peanuts (≈ 4.5 cm, one InstancedMesh). Add root to the scene at identity.
//       update(t, t0, origin, opts): at t0 they burst up out of `origin` ([x,y,z], world — e.g. box.userData.mouth())
//       in an arc fountain (foam drag), tumble, land on the ground, bounce once and settle lying flat. Pure function
//       of t; hidden before t0. opts: ground (0) · spread (0.2 s of staggered launches) · power (1) ·
//       mouth [w, d] spawn area (0.7 × 0.45 m) · bias [x, z] m/s horizontal drift · drag (1.3).
//
// Everything is procedural (canvas textures, no image files). Ink outlines: walls 0.016, flaps 0.013, scrap 0.008,
// peanuts 0.005, tape 0.004.
import * as THREE from 'three';
import { Ink } from './ink.js';
import { clamp, lerp, smooth, hash, rng, TAU, canvasTex } from './kit.js';

export const TEMU_ORANGE = 0xfb7701;
const ORANGE = '#fb7701', HOTRED = '#ff4d00', CREAM = '#fff8f0';
const KRAFT = '#c49a62', KRAFT_IN = '#d2ab76';
const INKC = '#22170f';
const FONT = '"Arial Rounded MT Bold", "Helvetica Neue", Arial, sans-serif';
const FONT_H = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const FONT_C = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
const FONT_STAMP = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';
const FONT_MARKER = '"Marker Felt", "Chalkboard SE", "Comic Sans MS", cursive';
const FLUTE = 0.026;           // metres covered by one tile of the flute edge texture (4 flutes)

// ============================================================================ canvas drawing
function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
// kraft liner: mottled brown, corrugation show-through, fibres, scuffs, creases, grimy edges
function kraft(g, w, h, seed, o = {}) {
  const R = rng(seed * 7919 + 17);
  g.fillStyle = o.base ?? KRAFT; g.fillRect(0, 0, w, h);
  const S = Math.max(w, h);
  for (let i = 0; i < 30; i++) {
    const x = R() * w, y = R() * h, r = S * (0.04 + R() * 0.22), dark = R() < 0.55;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, dark ? `rgba(110,64,24,${0.05 + R() * 0.08})` : `rgba(240,206,150,${0.05 + R() * 0.08})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const pitch = o.pitch ?? 14;
  g.fillStyle = 'rgba(92,56,20,0.05)';
  if (o.horiz) for (let y = 0; y < h; y += pitch) g.fillRect(0, y, w, pitch * 0.42);
  else for (let x = 0; x < w; x += pitch) g.fillRect(x, 0, pitch * 0.42, h);
  const n = Math.floor((w * h) / 110);
  const cols = ['rgba(118,72,32,0.17)', 'rgba(236,204,152,0.2)', 'rgba(86,52,20,0.11)', 'rgba(252,228,186,0.13)'];
  g.lineCap = 'round';
  for (let c = 0; c < 4; c++) {
    g.strokeStyle = cols[c]; g.lineWidth = 1 + (c & 1) * 0.4; g.beginPath();
    for (let i = 0; i < n / 4; i++) {
      const x = R() * w, y = R() * h, a = R() * Math.PI, l = 3 + R() * 10;
      g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    g.stroke();
  }
  scuffs(g, w, h, R, o.scuffs ?? 7);
  for (let i = 0; i < (o.creases ?? 2); i++) {
    const x0 = R() * w, y0 = R() * h, a = R() * Math.PI, L = S * (0.15 + R() * 0.3);
    const pts = [];
    for (let k = 0; k <= 12; k++) { const u = k / 12; pts.push([x0 + Math.cos(a) * L * u + (R() - 0.5) * 4, y0 + Math.sin(a) * L * u + (R() - 0.5) * 4]); }
    for (const [col, off, lw] of [['rgba(70,40,14,0.32)', 0, 2.2], ['rgba(250,224,180,0.4)', 2.5, 1.6]]) {
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      pts.forEach(([x, y], k) => (k ? g.lineTo(x + off * Math.sin(a), y - off * Math.cos(a)) : g.moveTo(x + off * Math.sin(a), y - off * Math.cos(a))));
      g.stroke();
    }
  }
  const e = S * (o.grime ?? 0.04);
  const edges = [[0, 0, w, e, 0, 0, 0, e, 1], [0, h - e, w, e, 0, h, 0, h - e, o.dirtyBottom ? 2.2 : 1], [0, 0, e, h, 0, 0, e, 0, 1], [w - e, 0, e, h, w, 0, w - e, 0, 1]];
  for (const [x, y, ww, hh, x0, y0, x1, y1, k] of edges) {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, `rgba(70,42,15,${0.2 * k})`); gr.addColorStop(1, 'rgba(70,42,15,0)');
    g.fillStyle = gr; g.fillRect(x, y, ww, hh);
  }
}
function scuffs(g, w, h, R, n, col = [238, 212, 170]) {
  const S = Math.max(w, h);
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, a = R() * Math.PI, len = S * (0.02 + R() * 0.06);
    g.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.22 + R() * 0.25})`; g.lineWidth = 1 + R() * 2.2;
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const ox = (R() - 0.5) * len * 0.35, oy = (R() - 0.5) * len * 0.35, l = len * (0.4 + R() * 0.6);
      g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
    }
    g.stroke();
  }
}
// worn print: knock a few kraft-coloured scratches through whatever was printed in a rect
function wear(g, x, y, w, h, seed, n = 10) {
  const R = rng(seed);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.translate(x, y); scuffs(g, w, h, R, n, [205, 160, 104]);
  g.restore();
}

// ---- Temu pictograms (white silhouettes in a unit cell centred at cx, cy, size s)
function picDress(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx - 0.17 * s, cy - 0.5 * s); g.lineTo(cx - 0.08 * s, cy - 0.5 * s); g.lineTo(cx, cy - 0.36 * s);
  g.lineTo(cx + 0.08 * s, cy - 0.5 * s); g.lineTo(cx + 0.17 * s, cy - 0.5 * s);
  g.lineTo(cx + 0.15 * s, cy - 0.08 * s); g.lineTo(cx + 0.44 * s, cy + 0.46 * s);
  g.quadraticCurveTo(cx, cy + 0.58 * s, cx - 0.44 * s, cy + 0.46 * s);
  g.lineTo(cx - 0.15 * s, cy - 0.08 * s); g.closePath(); g.fill();
}
function picHorse(g, cx, cy, s) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = 0.1 * s;
  g.beginPath(); g.arc(cx, cy - 0.75 * s, 1.18 * s, Math.PI * 0.33, Math.PI * 0.67); g.stroke();   // rocker
  g.lineWidth = 0.09 * s;
  g.beginPath(); g.moveTo(cx - 0.2 * s, cy + 0.0 * s); g.lineTo(cx - 0.27 * s, cy + 0.38 * s);
  g.moveTo(cx + 0.18 * s, cy + 0.0 * s); g.lineTo(cx + 0.26 * s, cy + 0.38 * s); g.stroke();        // legs
  g.beginPath(); g.ellipse(cx - 0.02 * s, cy - 0.04 * s, 0.3 * s, 0.13 * s, 0, 0, TAU); g.fill();    // body
  g.beginPath(); g.moveTo(cx + 0.12 * s, cy - 0.12 * s); g.lineTo(cx + 0.26 * s, cy - 0.46 * s);
  g.lineTo(cx + 0.46 * s, cy - 0.34 * s); g.lineTo(cx + 0.42 * s, cy - 0.26 * s); g.lineTo(cx + 0.3 * s, cy - 0.3 * s);
  g.lineTo(cx + 0.27 * s, cy - 0.06 * s); g.closePath(); g.fill();                                  // neck + head
  g.lineWidth = 0.07 * s; g.beginPath(); g.moveTo(cx - 0.3 * s, cy - 0.08 * s); g.quadraticCurveTo(cx - 0.46 * s, cy - 0.12 * s, cx - 0.44 * s, cy + 0.12 * s); g.stroke(); // tail
  g.restore();
}
function picHeel(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx - 0.46 * s, cy + 0.2 * s);
  g.quadraticCurveTo(cx - 0.48 * s, cy - 0.02 * s, cx - 0.22 * s, cy + 0.0 * s);
  g.quadraticCurveTo(cx + 0.02 * s, cy + 0.02 * s, cx + 0.22 * s, cy - 0.38 * s);
  g.lineTo(cx + 0.44 * s, cy - 0.42 * s); g.lineTo(cx + 0.44 * s, cy - 0.18 * s);
  g.lineTo(cx + 0.38 * s, cy + 0.48 * s); g.lineTo(cx + 0.31 * s, cy + 0.48 * s);
  g.lineTo(cx + 0.28 * s, cy - 0.02 * s);
  g.quadraticCurveTo(cx, cy + 0.24 * s, cx - 0.3 * s, cy + 0.27 * s);
  g.closePath(); g.fill();
}
function picBag(g, cx, cy, s, bg) {
  g.save(); g.lineCap = 'round';
  rrect(g, cx - 0.4 * s, cy - 0.08 * s, 0.8 * s, 0.56 * s, 0.1 * s); g.fill();
  g.lineWidth = 0.09 * s; g.strokeStyle = g.fillStyle;
  g.beginPath(); g.arc(cx, cy - 0.08 * s, 0.24 * s, Math.PI, 0); g.stroke();
  g.fillStyle = bg; g.fillRect(cx - 0.4 * s, cy + 0.1 * s, 0.8 * s, 0.05 * s);
  g.restore();
}
// the Temu mark: orange rounded square, white rounded "TE / MU" stacked 2×2, a pictogram over each letter
function temuLogo(g, x, y, s, o = {}) {
  g.save();
  if (o.shadow) { g.fillStyle = 'rgba(60,30,8,0.18)'; rrect(g, x + s * 0.02, y + s * 0.025, s, s, s * 0.22); g.fill(); }
  rrect(g, x, y, s, s, s * 0.22); g.fillStyle = o.bg ?? ORANGE; g.fill();
  const fg = o.fg ?? '#ffffff';
  g.fillStyle = fg; g.strokeStyle = fg;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const icons = o.icons ?? s > 90;            // the pictograms only where they can read; tiny marks are just TE/MU
  g.font = `${(s * (icons ? 0.375 : 0.43)).toFixed(1)}px ${FONT}`;
  const cols = [x + s * 0.29, x + s * 0.71];
  const rows = icons ? [[y + s * 0.112, y + s * 0.468], [y + s * 0.548, y + s * 0.905]] : [[0, y + s * 0.455], [0, y + s * 0.885]];
  const letters = [['T', 'E'], ['M', 'U']];
  const pics = [[picDress, picHorse], [picHeel, picBag]];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    if (icons) pics[r][c](g, cols[c], rows[r][0], s * 0.1, o.bg ?? ORANGE);
    g.fillStyle = fg;
    g.fillText(letters[r][c], cols[c], rows[r][1]);
  }
  g.restore();
}
// a rubber stamp (drawn on its own canvas so the grunge knock-out only eats the ink)
function stamp(g, cx, cy, w, h, rot, text, col = '#c41d24', seed = 1, o = {}) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w + 8); c.height = Math.ceil(h + 8);
  const s = c.getContext('2d');
  s.translate(4, 4);
  s.strokeStyle = col; s.fillStyle = col;
  s.lineWidth = h * 0.075; s.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08);
  s.lineWidth = h * 0.028; s.strokeRect(h * 0.15, h * 0.15, w - h * 0.3, h - h * 0.3);
  s.font = `${(h * 0.56).toFixed(1)}px ${FONT_STAMP}`; s.textAlign = 'center'; s.textBaseline = 'middle';
  const tw = s.measureText(text).width, k = Math.min(1, (w - h * 0.5) / tw);
  s.save(); s.translate(w / 2, h * 0.53); s.scale(k * (o.stretch ?? 1), 1); s.fillText(text, 0, 0); s.restore();
  if (o.icon) { /* glass icon on the left */
    s.lineWidth = h * 0.05; s.beginPath(); s.moveTo(h * 0.3, h * 0.28); s.lineTo(h * 0.5, h * 0.28); s.quadraticCurveTo(h * 0.5, h * 0.55, h * 0.4, h * 0.56); s.quadraticCurveTo(h * 0.3, h * 0.55, h * 0.3, h * 0.28); s.stroke();
  }
  const R = rng(seed * 31 + 7);
  s.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (w * h) / 220; i++) { s.globalAlpha = 0.35 + R() * 0.65; s.beginPath(); s.arc(R() * w, R() * h, 0.6 + R() * 2.4, 0, TAU); s.fill(); }
  for (let i = 0; i < 5; i++) { s.globalAlpha = 0.5; s.fillRect(R() * w, 0, 2 + R() * 8, h); }
  g.save(); g.translate(cx, cy); g.rotate(rot); g.globalAlpha = o.alpha ?? 0.88; g.globalCompositeOperation = 'multiply';
  g.drawImage(c, -w / 2 - 4, -h / 2 - 4);
  g.restore();
}
function iconFrame(g, x, y, s, draw) {
  g.save(); g.strokeStyle = INKC; g.fillStyle = INKC; g.lineWidth = s * 0.06; g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeRect(x, y, s, s); draw(x + s / 2, y + s / 2, s); g.restore();
}
const icUmbrella = (g) => (cx, cy, s) => {
  g.beginPath(); g.arc(cx, cy, s * 0.32, Math.PI, 0); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + s * 0.28); g.arc(cx - s * 0.07, cy + s * 0.28, s * 0.07, 0, Math.PI); g.stroke();
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(cx - s * 0.22 + i * s * 0.2, cy - s * 0.42); g.lineTo(cx - s * 0.25 + i * s * 0.2, cy - s * 0.36); g.stroke(); }
};
const icGlass = (g) => (cx, cy, s) => {
  g.beginPath(); g.moveTo(cx - s * 0.18, cy - s * 0.36); g.lineTo(cx + s * 0.18, cy - s * 0.36);
  g.quadraticCurveTo(cx + s * 0.2, cy + s * 0.02, cx, cy + s * 0.04); g.quadraticCurveTo(cx - s * 0.2, cy + s * 0.02, cx - s * 0.18, cy - s * 0.36); g.fill();
  g.beginPath(); g.moveTo(cx, cy + s * 0.04); g.lineTo(cx, cy + s * 0.32); g.moveTo(cx - s * 0.14, cy + s * 0.34); g.lineTo(cx + s * 0.14, cy + s * 0.34); g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(cx + s * 0.02, cy - s * 0.36); g.lineTo(cx - s * 0.04, cy - s * 0.22); g.lineTo(cx + s * 0.04, cy - s * 0.14); g.lineTo(cx - s * 0.01, cy - s * 0.04); g.stroke();
};
const icArrows = (g) => (cx, cy, s) => {
  for (const dx of [-0.16, 0.16]) {
    const x = cx + dx * s;
    g.beginPath(); g.moveTo(x, cy - s * 0.38); g.lineTo(x - s * 0.13, cy - s * 0.18); g.lineTo(x + s * 0.13, cy - s * 0.18); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x, cy - s * 0.2); g.lineTo(x, cy + s * 0.26); g.stroke();
  }
  g.beginPath(); g.moveTo(cx - s * 0.34, cy + s * 0.36); g.lineTo(cx + s * 0.34, cy + s * 0.36); g.stroke();
};
function barcode(g, x, y, w, h, seed, digits) {
  const R = rng(seed);
  g.save(); g.fillStyle = '#111';
  let px = x;
  while (px < x + w) {
    const bw = [1, 1, 2, 3][Math.floor(R() * 4)] * (w / 190);
    if (R() < 0.55) g.fillRect(px, y, bw, h * (digits ? 0.82 : 1));
    px += bw + (w / 190) * (R() < 0.5 ? 1 : 2);
  }
  if (digits) { g.font = `600 ${(h * 0.16).toFixed(0)}px ${FONT_H}`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(digits, x + w / 2, y + h * 1.0); }
  g.restore();
}
// printed band round the bottom of every wall
function band(g, w, y0, h, P, seed, o = {}) {
  g.save();
  g.fillStyle = ORANGE; g.globalAlpha = 0.96; g.fillRect(0, y0, w, h);
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(0, y0 + h * 0.08, w, h * 0.035); g.fillRect(0, y0 + h * 0.885, w, h * 0.035);
  g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
  g.font = `${(h * 0.44).toFixed(0)}px ${FONT}`;
  const msg = o.msg ?? 'Shop like a billionaire';
  const unit = g.measureText(msg).width + h * 2.2;
  let x = (o.phase ?? 0.1) * unit - unit;
  while (x < w) {
    g.textAlign = 'left'; g.fillText(msg, x, y0 + h * 0.52);
    const lx = x + g.measureText(msg).width + h * 0.6;
    temuLogo(g, lx, y0 + h * 0.18, h * 0.64, { bg: '#ffffff', fg: ORANGE });
    x += unit;
  }
  g.restore();
  wear(g, 0, y0, w, h, seed, 12);
}

// ---- textures (cached per size; several boxes share them)
const TEX = new Map();
function cached(k, f) { if (!TEX.has(k)) TEX.set(k, f()); return TEX.get(k); }
const PPM = 2150;     // texels per metre on the printed faces
function faceTex(wm, hm, draw, ppm = PPM) {
  return canvasTex(Math.round(wm * ppm), Math.round(hm * ppm), (g, w, h) => draw(g, w, h, (m) => m * ppm));
}
function fluteTex() {
  return cached('flute', () => canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#d3ab74'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3e2610'; g.fillRect(0, 13, w, 38);
    g.strokeStyle = '#c99d63'; g.lineWidth = 6;
    g.beginPath();
    for (let x = 0; x <= w; x++) { const y = 32 - 16.5 * Math.cos((x / w) * TAU * 4); x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    g.fillStyle = 'rgba(80,48,18,0.5)'; g.fillRect(0, 11, w, 3); g.fillRect(0, 50, w, 3);
    g.fillStyle = 'rgba(255,240,210,0.25)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
  }, { repeat: true }));
}
function innerTex() {
  return cached('inner', () => {
    const t = canvasTex(1024, 1024, (g, w, h) => kraft(g, w, h, 41, { base: KRAFT_IN, scuffs: 3, creases: 0, grime: 0.0 }), { repeat: true });
    return t;
  });
}
function tapeTex() {
  return cached('tape', () => canvasTex(1040, 160, (g, w, h) => {
    g.fillStyle = ORANGE; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(160,60,0,0.35)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
    g.fillStyle = 'rgba(255,190,120,0.25)'; g.fillRect(0, 7, w, 3); g.fillRect(0, h - 10, w, 3);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = `${92}px ${FONT}`;
    for (let k = 0; k < 2; k++) {
      const x0 = k * w / 2;
      temuLogo(g, x0 + 34, h / 2 - 40, 80, { bg: '#ffffff', fg: ORANGE });
      g.fillStyle = '#ffffff';
      g.fillText('TEMU', x0 + 270, h / 2 + 6);
      g.font = `${30}px ${FONT}`; g.fillText('★', x0 + 470, h / 2 + 2); g.font = `${92}px ${FONT}`;
    }
  }, { repeat: true }));
}
function labelTex() {
  return cached('label', () => canvasTex(1240, 920, (g, w, h) => {
    g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, w, h);
    const R = rng(77);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,110,90,${0.03 + R() * 0.05})`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); }
    g.fillStyle = '#111'; g.strokeStyle = '#111';
    g.lineWidth = 7; g.strokeRect(16, 16, w - 32, h - 32);
    const hl = (y) => { g.lineWidth = 5; g.beginPath(); g.moveTo(16, y); g.lineTo(w - 16, y); g.stroke(); };
    // header
    temuLogo(g, 36, 34, 128, {});
    g.fillStyle = '#111'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = `800 66px ${FONT_H}`; g.fillText('TEMU EXPRESS', 190, 98);
    g.font = `600 30px ${FONT_H}`; g.fillText('ULTRA ECONOMY  ·  SHIPS FROM: FAR, FAR AWAY', 192, 146);
    g.lineWidth = 6; g.strokeRect(w - 150, 34, 116, 128);
    g.font = `900 96px ${FONT_H}`; g.textAlign = 'center'; g.fillText('E', w - 92, 134);
    hl(186);
    // ship to
    g.textAlign = 'left';
    g.font = `700 32px ${FONT_H}`; g.fillText('SHIP TO:', 40, 232);
    g.font = `900 104px ${FONT_H}`; g.fillText('TIBO', 40, 340);
    g.font = `500 34px ${FONT_H}`; g.fillText('The Forest Clearing, Lot 28', 44, 390);
    g.fillText('Past the big torii, keep going', 44, 430);
    g.font = `500 22px ${FONT_H}`;
    ['WT  0.21 kg (COMPRESSED)', 'DIM 95 × 52 × 62 cm', 'REF  TM-00000008-DOT', 'PKG  1 / 1   SVC  SLOWPOST', 'RTN  NO RETURNS (SORRY)'].forEach((s, i) => g.fillText(s, 780, 236 + i * 38));
    hl(456);
    // contents (key line 1)
    g.font = `700 32px ${FONT_H}`; g.fillText('CONTENTS:', 40, 502);
    g.font = `900 132px ${FONT_H}`; g.fillText('dots × 8', 40, 628);
    g.lineWidth = 5; g.strokeRect(w - 300, 482, 262, 150);
    g.font = `800 30px ${FONT_H}`; g.textAlign = 'center';
    g.fillText('VACUUM', w - 169, 528); g.fillText('PACKED', w - 169, 566); g.font = `600 24px ${FONT_H}`; g.fillText('do not puncture', w - 169, 606);
    g.textAlign = 'left';
    hl(652);
    // delivery (key line 2)
    g.font = `800 66px ${FONT_H}`; g.fillText('Est. delivery: 6 months', 40, 728);
    hl(752);
    barcode(g, 46, 768, w - 92, 132, 9, '7 77777 00008 8   TM 0000 0000 0008');
    // tiny text, nobody reads it
    g.save(); g.translate(w - 24, h - 30); g.rotate(-Math.PI / 2); g.font = `500 14px ${FONT_H}`; g.fillText('Terms apply. Delivery estimates are estimates. Dots may arrive flatter than pictured.', 0, 0); g.restore();
  }));
}
function stickerTex() {
  return cached('sticker', () => canvasTex(512, 512, (g, w, h) => {
    const c = w / 2;
    const star = (r0, r1, n) => { g.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU - Math.PI / 2, r = i % 2 ? r1 : r0; i ? g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) : g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.closePath(); };
    star(250, 212, 18); g.fillStyle = '#16100a'; g.fill();
    star(240, 203, 18); g.fillStyle = '#ffe11b'; g.fill();
    g.beginPath(); g.arc(c, c, 180, 0, TAU); g.lineWidth = 6; g.strokeStyle = '#e8170f'; g.stroke();
    g.fillStyle = '#e8170f'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `900 150px ${FONT_H}`; g.fillText('-90%', c, c + 18);
    g.fillStyle = '#16100a'; g.font = `900 96px ${FONT_H}`; g.fillText('$1.99', c, c + 118);
    g.font = `800 40px ${FONT_H}`; g.fillText('HOT DEAL', c, c - 118);
  }));
}
function frontTex(Wb, Hf, back) {
  return cached(`front${back ? 'B' : ''}:${Wb}:${Hf}`, () => faceTex(Wb, Hf, (g, w, h, P) => {
    kraft(g, w, h, back ? 3 : 1, { dirtyBottom: true, creases: back ? 2 : 1 });
    const bh = P(0.085);
    band(g, w, h - bh, bh, P, back ? 5 : 4, { phase: back ? 0.55 : 0.12 });
    if (!back) {
      g.globalAlpha = 0.97; temuLogo(g, P(0.055), P(0.06), P(0.315)); g.globalAlpha = 1;
      wear(g, P(0.055), P(0.06), P(0.315), P(0.315), 12, 9);
      g.fillStyle = ORANGE; g.font = `${P(0.024).toFixed(0)}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText('Team up, price down', P(0.06), P(0.408));
      stamp(g, P(0.475), P(0.355), P(0.22), P(0.07), -0.11, 'FRAGILE', '#c41d24', 3);
      const s = P(0.052);
      iconFrame(g, P(0.665), P(0.322), s, icUmbrella(g));
      iconFrame(g, P(0.665) + s * 1.25, P(0.322), s, icGlass(g));
      iconFrame(g, P(0.665) + s * 2.5, P(0.322), s, icArrows(g));
      g.fillStyle = INKC; g.font = `700 ${P(0.02).toFixed(0)}px ${FONT_H}`; g.textAlign = 'left'; g.fillText('CTN 1/1', P(0.665) + s * 3.85, P(0.36));
    } else {
      g.globalAlpha = 0.97; temuLogo(g, P(0.06), P(0.07), P(0.22)); g.globalAlpha = 1;
      g.fillStyle = INKC; g.globalCompositeOperation = 'multiply'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.font = `800 ${P(0.03).toFixed(0)}px ${FONT_H}`;
      g.fillText('CONTENTS: PLUSH × 8 (VACUUM-PACKED)', P(0.31), P(0.115));
      g.font = `700 ${P(0.024).toFixed(0)}px ${FONT_H}`;
      g.fillText('⚠ CONTENTS UNDER PRESSURE — MAY EXPAND RAPIDLY', P(0.31), P(0.16));
      g.fillText('Do not puncture.  Do not hug before opening.', P(0.31), P(0.198));
      g.fillText('Open away from face.', P(0.31), P(0.236));
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#f7f5ee'; g.fillRect(P(0.62), P(0.27), P(0.25), P(0.1));
      barcode(g, P(0.635), P(0.28), P(0.22), P(0.08), 21, '0 12345 67890 5');
      stamp(g, P(0.2), P(0.34), P(0.24), P(0.07), 0.06, 'FRAGILE', '#c41d24', 8);
    }
  }));
}
function sideTex(Ds, Hs, which) {
  return cached(`side${which}:${Ds}:${Hs}`, () => faceTex(Ds, Hs, (g, w, h, P) => {
    kraft(g, w, h, which === 'L' ? 6 : 7, { dirtyBottom: true, creases: 1 });
    band(g, w, h - P(0.085), P(0.085), P, which === 'L' ? 9 : 10, { phase: which === 'L' ? 0.8 : 0.35 });
    if (which === 'L') {
      stamp(g, P(0.17), P(0.33), P(0.24), P(0.08), -0.16, 'FRAGILE', '#c41d24', 11);
      g.fillStyle = INKC; g.globalCompositeOperation = 'multiply';
      g.font = `800 ${P(0.03).toFixed(0)}px ${FONT_H}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillText('THIS SIDE UP', P(0.45), P(0.3));
      g.globalCompositeOperation = 'source-over';
      iconFrame(g, P(0.39), P(0.19), P(0.06), icArrows(g));
      iconFrame(g, P(0.39) + P(0.07), P(0.19), P(0.06), icGlass(g));
    } else {
      g.globalAlpha = 0.97; temuLogo(g, P(0.05), P(0.2), P(0.17)); g.globalAlpha = 1;
      // a yellow warning label
      const x = P(0.27), y = P(0.22), lw = P(0.28), lh = P(0.15);
      g.fillStyle = '#ffd21a'; g.fillRect(x, y, lw, lh); g.strokeStyle = '#111'; g.lineWidth = P(0.004); g.strokeRect(x + P(0.004), y + P(0.004), lw - P(0.008), lh - P(0.008));
      g.fillStyle = '#111'; g.beginPath(); g.moveTo(x + P(0.045), y + P(0.03)); g.lineTo(x + P(0.08), y + P(0.09)); g.lineTo(x + P(0.01), y + P(0.09)); g.closePath(); g.fill();
      g.fillStyle = '#ffd21a'; g.font = `900 ${P(0.04).toFixed(0)}px ${FONT_H}`; g.textAlign = 'center'; g.fillText('!', x + P(0.045), y + P(0.086));
      g.fillStyle = '#111'; g.textAlign = 'left'; g.font = `900 ${P(0.024).toFixed(0)}px ${FONT_H}`;
      g.fillText('COMPRESSED', x + P(0.095), y + P(0.05)); g.fillText('CONTENTS', x + P(0.095), y + P(0.08));
      g.font = `700 ${P(0.017).toFixed(0)}px ${FONT_H}`; g.fillText('May expand when opened.', x + P(0.014), y + P(0.118)); g.fillText('Stand well back.', x + P(0.014), y + P(0.14));
    }
  }));
}
function topTex(Wb, Db) {
  return cached(`top:${Wb}:${Db}`, () => faceTex(Wb, Db, (g, w, h, P) => {
    kraft(g, w, h, 13, { creases: 2, scuffs: 9 });
    const z0 = Db / 2;            // canvas y of the seam (canvas top = −Z, the back)
    // front flap: logo + wordmark
    g.globalAlpha = 0.97; temuLogo(g, P(0.075), P(z0 + 0.075), P(0.2)); g.globalAlpha = 1;
    g.fillStyle = ORANGE; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = `${P(0.13).toFixed(0)}px ${FONT}`; g.fillText('TEMU', P(0.31), P(z0 + 0.205));
    g.font = `${P(0.031).toFixed(0)}px ${FONT}`; g.fillText('Shop like a billionaire', P(0.315), P(z0 + 0.255));
    wear(g, P(0.07), P(z0 + 0.07), P(0.6), P(0.2), 14, 10);
    // back flap: fragile, this side up, a marker scrawl
    stamp(g, P(0.24), P(z0 - 0.16), P(0.26), P(0.08), 0.09, 'FRAGILE', '#c41d24', 15);
    iconFrame(g, P(0.43), P(z0 - 0.2), P(0.075), icArrows(g));
    g.save(); g.translate(P(0.72), P(z0 - 0.15)); g.rotate(-0.08);
    g.fillStyle = 'rgba(25,20,30,0.9)'; g.font = `${P(0.05).toFixed(0)}px ${FONT_MARKER}`; g.textAlign = 'center';
    g.fillText('8 dots!!', 0, 0);
    g.lineWidth = P(0.004); g.strokeStyle = 'rgba(25,20,30,0.9)'; g.beginPath(); g.moveTo(-P(0.1), P(0.018)); g.quadraticCurveTo(0, P(0.03), P(0.11), P(0.012)); g.stroke();
    g.restore();
  }));
}
function flapInnerTex(Wb, L, which) {
  return cached(`flapIn${which}:${Wb}:${L}`, () => faceTex(Wb, L, (g, w, h, P) => {
    kraft(g, w, h, which === 'F' ? 21 : 22, { base: KRAFT_IN, creases: 1, scuffs: 4, grime: 0.02 });
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (which === 'F') {
      g.globalAlpha = 0.97; temuLogo(g, P(0.07), P(0.055), P(0.19)); g.globalAlpha = 1;
      const cx = P(0.6);
      g.fillStyle = ORANGE; g.font = `${P(0.05).toFixed(0)}px ${FONT}`;
      g.fillText('Thank you for your order!', cx, P(0.11));
      g.font = `${P(0.045).toFixed(0)}px ${FONT}`; g.fillText('★ ★ ★ ★ ★', cx, P(0.175));
      g.font = `${P(0.024).toFixed(0)}px ${FONT}`; g.fillText('Rate us 5 stars to unlock another -90%', cx, P(0.222));
    } else {
      g.globalAlpha = 0.95; temuLogo(g, w / 2 - P(0.07), P(0.06), P(0.14)); g.globalAlpha = 1;
      g.fillStyle = ORANGE; g.font = `${P(0.028).toFixed(0)}px ${FONT}`; g.fillText('Spin the wheel for a FREE gift!', w / 2, P(0.25));
    }
  }));
}

// ============================================================================ geometry helpers
// a board panel: BoxGeometry(w, h, t) (thickness along local z), placed by M into box space; faceUV[i](p) → [u, v]
// for each BoxGeometry face group i (0 +x, 1 −x, 2 +y, 3 −y, 4 +z outer, 5 −z inner)
const _p = new THREE.Vector3();
function boardGeo(w, h, t, sw, sh, M, faceUV) {
  const g = new THREE.BoxGeometry(w, h, t, sw, sh, 1);
  g.applyMatrix4(M);
  const pos = g.attributes.position, uv = g.attributes.uv, idx = g.index;
  for (const { start, count, materialIndex } of g.groups) {
    const f = faceUV[materialIndex];
    for (let k = start; k < start + count; k++) {
      const v = idx.getX(k);
      _p.fromBufferAttribute(pos, v);
      const [a, b] = f(_p);
      uv.setXY(v, a, b);
    }
  }
  return g;
}
function finish(m, line, cast = true) { m.castShadow = cast; m.receiveShadow = true; m.userData.line = line; return m; }
const mtx = (x, y, z, ry = 0, rx = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(rx));

// the pop: flap swing 0 → 1 with an overshoot; wall bulge pulse (+ then a little suck-in, ringing out)
const fling = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) * Math.exp(-5 * u) * Math.cos(3.4 * Math.PI * u));
const bulgeK = (u) => (u <= 0 || u >= 1 ? 0 : ((1 - u) * Math.exp(-4 * u) * Math.sin((Math.PI * u) / 0.11)) / 0.756);

// ============================================================================ the box
export function temuBox(opts = {}) {
  const Wb = opts.w ?? 0.95, Hb = opts.h ?? 0.52, Db = opts.d ?? 0.62, T = opts.t ?? 0.008;
  const Hf = Hb - T, Hs = Hb - 2 * T, Ds = Db - 2 * T;
  const root = new THREE.Group(); root.name = 'temuBox';
  const body = new THREE.Group(); root.add(body);

  // materials
  const mats = [];
  const M = (m) => { mats.push(m); return m; };
  const flute = fluteTex(), inner = innerTex();
  const edgeM = M(Ink(0xffffff, { map: flute, line: 0.016, texAmt: 0.02 }));
  const innerM = M(Ink(0xffffff, { map: inner, line: 0.016, texAmt: 0.03, shade: 0xe8d8e8 }));
  const printM = (tex) => M(Ink(0xffffff, { map: tex, line: 0.016, tex: 'paint', texAmt: 0.05, texScale: 7, hi: 0.03 }));
  const frontM = printM(frontTex(Wb, Hf, false)), backM = printM(frontTex(Wb, Hf, true));
  const sideLM = printM(sideTex(Ds, Hs, 'L')), sideRM = printM(sideTex(Ds, Hs, 'R'));
  const topM = printM(topTex(Wb, Db));
  const L = Db / 2 - T / 2 - 0.003;                              // long flap reach, hinge → seam
  const flapFM = printM(flapInnerTex(Wb, Db / 2, 'F')), flapBM = printM(flapInnerTex(Wb, Db / 2, 'B'));

  const fluteU = (a) => a / FLUTE;
  const inUV = (a, b) => [a / 0.5, b / 0.5];

  // ---- walls (deformable: dents baked in, bulge driven by burst / squash)
  const walls = [];
  const wallDef = (name, mesh, n, uvOf, dents, du, dv) => {
    const pos = mesh.geometry.attributes.position;
    const base = Float32Array.from(pos.array);
    const uvw = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { const [u, v] = uvOf(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]); uvw[i * 2] = u; uvw[i * 2 + 1] = v; }
    const w = { name, mesh, n, base, uvw, dents, conform: [], amp: -1, uvOf, du, dv };
    applyWall(w, 0, true);
    walls.push(w);
    return w;
  };
  const dentAt = (dents, u, v, du, dv) => {     // inward displacement (m); du, dv = metres per unit u, v
    let d = 0;
    for (const [cu, cv, r, k] of dents) { const x = (u - cu) * du, y = (v - cv) * dv; d += k * Math.exp(-(x * x + y * y) / (r * r)); }
    return d;
  };
  function wallDisp(w, u, v, amp) {
    const s = Math.sin(Math.PI * clamp(u)) * Math.sin(Math.PI * clamp(v));
    return amp * s * (0.8 + 0.2 * s) - dentAt(w.dents, u, v, w.du, w.dv);
  }
  function applyWall(w, amp, force = false) {
    if (!force && Math.abs(amp - w.amp) < 1e-6) return;
    w.amp = amp;
    const list = [{ mesh: w.mesh, base: w.base, uvw: w.uvw, off: 0 }, ...w.conform];
    for (const c of list) {
      const pos = c.mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const d = wallDisp(w, c.uvw[i * 2], c.uvw[i * 2 + 1], amp) + (c.extra ? c.extra[i] : 0);
        pos.setXYZ(i, c.base[i * 3] + w.n.x * d, c.base[i * 3 + 1] + w.n.y * d, c.base[i * 3 + 2] + w.n.z * d);
      }
      pos.needsUpdate = true;
      c.mesh.geometry.computeVertexNormals();
      c.mesh.geometry.computeBoundingSphere();
    }
  }
  // front
  {
    const fUV = [(p) => [p.x > 0 ? 0.998 : 0.002, p.y / Hf], (p) => [p.x > 0 ? 0.998 : 0.002, p.y / Hf], (p) => [fluteU(p.x), (p.z - (Db / 2 - T)) / T], (p) => [fluteU(p.x), (p.z - (Db / 2 - T)) / T], (p) => [(p.x + Wb / 2) / Wb, p.y / Hf], (p) => inUV(p.x, p.y)];
    const g = boardGeo(Wb, Hf, T, 28, 16, mtx(0, Hf / 2, Db / 2 - T / 2), fUV);
    const m = finish(new THREE.Mesh(g, [frontM, frontM, edgeM, edgeM, frontM, innerM]), 0.016); body.add(m);
    const w = wallDef('front', m, new THREE.Vector3(0, 0, 1), (x, y) => [(x + Wb / 2) / Wb, y / Hf], [[0.12, 0.2, 0.05, 0.004], [0.5, 0.86, 0.04, 0.003], [0.94, 0.55, 0.035, 0.0035]], Wb, Hf);
  }
  // back
  {
    const fUV = [(p) => [p.x < 0 ? 0.998 : 0.002, p.y / Hf], (p) => [p.x < 0 ? 0.998 : 0.002, p.y / Hf], (p) => [fluteU(p.x), (p.z + Db / 2) / T], (p) => [fluteU(p.x), (p.z + Db / 2) / T], (p) => [(Wb / 2 - p.x) / Wb, p.y / Hf], (p) => inUV(p.x, p.y)];
    const g = boardGeo(Wb, Hf, T, 28, 16, mtx(0, Hf / 2, -Db / 2 + T / 2, Math.PI), fUV);
    const m = finish(new THREE.Mesh(g, [backM, backM, edgeM, edgeM, backM, innerM]), 0.016); body.add(m);
    const w = wallDef('back', m, new THREE.Vector3(0, 0, -1), (x, y) => [(Wb / 2 - x) / Wb, y / Hf], [[0.3, 0.6, 0.06, 0.004], [0.8, 0.15, 0.04, 0.003]], Wb, Hf);
  }
  // sides
  for (const sx of [-1, 1]) {
    const tex = sx < 0 ? sideLM : sideRM;
    const uOf = (z) => (sx < 0 ? (z + Ds / 2) / Ds : (Ds / 2 - z) / Ds);
    const fUV = [(p) => [uOf(p.z) > 0.5 ? 0.998 : 0.002, p.y / Hs], (p) => [uOf(p.z) > 0.5 ? 0.998 : 0.002, p.y / Hs], (p) => [fluteU(p.z), (Math.abs(p.x) - (Wb / 2 - T)) / T], (p) => [fluteU(p.z), (Math.abs(p.x) - (Wb / 2 - T)) / T], (p) => [uOf(p.z), p.y / Hs], (p) => inUV(p.z, p.y)];
    const g = boardGeo(Ds, Hs, T, 18, 16, mtx(sx * (Wb / 2 - T / 2), Hs / 2, 0, sx * Math.PI / 2), fUV);
    const m = finish(new THREE.Mesh(g, [tex, tex, edgeM, edgeM, tex, innerM]), 0.016); body.add(m);
    const w = wallDef(sx < 0 ? 'left' : 'right', m, new THREE.Vector3(sx, 0, 0), (x, y, z) => [uOf(z), y / Hs], sx < 0 ? [[0.15, 0.75, 0.04, 0.0035], [0.85, 0.3, 0.05, 0.003]] : [[0.75, 0.82, 0.045, 0.004]], Ds, Hs);
  }
  // bottom
  {
    const fUV = [(p) => [fluteU(p.z), 0.5], (p) => [fluteU(p.z), 0.5], (p) => [fluteU(p.x), 0.5], (p) => [fluteU(p.x), 0.5], (p) => inUV(p.x, p.z), (p) => inUV(p.x, p.z)];
    const g = boardGeo(Wb - 2 * T, Ds, T, 1, 1, mtx(0, T / 2, 0, 0, -Math.PI / 2), fUV);
    body.add(finish(new THREE.Mesh(g, [edgeM, edgeM, edgeM, edgeM, innerM, innerM]), 0.012));
  }

  // ---- shipping label, price sticker (conform to the front wall)
  const front = walls[0];
  const conformTo = (w, mesh, extra) => {
    const pos = mesh.geometry.attributes.position;
    mesh.updateMatrix();
    const base = new Float32Array(pos.count * 3), uvw = new Float32Array(pos.count * 2);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix);
      base[i * 3] = v.x; base[i * 3 + 1] = v.y; base[i * 3 + 2] = v.z;
      const [a, b] = w.uvOf(v.x, v.y, v.z); uvw[i * 2] = a; uvw[i * 2 + 1] = b;
    }
    mesh.position.set(0, 0, 0); mesh.rotation.set(0, 0, 0); mesh.scale.set(1, 1, 1);
    const ex = extra ? Float32Array.from({ length: pos.count }, (_, i) => extra(base[i * 3], base[i * 3 + 1], base[i * 3 + 2])) : null;
    w.conform.push({ mesh, base, uvw, extra: ex });
  };
  const labelW = 0.31, labelH = 0.23;
  const lab = finish(new THREE.Mesh(new THREE.PlaneGeometry(labelW, labelH, 14, 10), M(Ink(0xffffff, { map: labelTex(), line: 0.004, texAmt: 0.02, hi: 0.05 }))), 0.004, false);
  const lx = 0.755 - Wb / 2, ly = Hf - 0.175;
  lab.position.set(lx, ly, Db / 2 + 0.0016); lab.rotation.z = 0.022;
  body.add(lab);
  // the top-right corner of the cheap label has come unstuck
  conformTo(front, lab, (x, y) => { const dx = x - (lx + labelW / 2), dy = y - (ly + labelH / 2); const r = Math.max(0, 0.07 - Math.hypot(dx, dy)); return r * r * 2.4; });
  // starburst price sticker on the logo's corner
  {
    const N = 72, RING = 5, pos = [], uv = [], idx = [];
    const R0 = 0.072;
    pos.push(0, 0, 0); uv.push(0.5, 0.5);
    for (let r = 1; r <= RING; r++) for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU - Math.PI / 2, f = r / RING;
      const spike = i % 4 === 0 ? 1 : i % 4 === 2 ? 0.848 : 0.924;
      const rr = R0 * f * (r === RING ? spike : 1);
      pos.push(Math.cos(a) * rr, -Math.sin(a) * rr, 0);
      const ur = (rr / R0) * 0.49;
      uv.push(0.5 + Math.cos(a) * ur, 0.5 - Math.sin(a) * ur);
    }
    for (let i = 0; i < N; i++) idx.push(0, 1 + ((i + 1) % N), 1 + i);
    for (let r = 1; r < RING; r++) for (let i = 0; i < N; i++) {
      const a = 1 + (r - 1) * N + i, b = 1 + (r - 1) * N + ((i + 1) % N), c = a + N, d = b + N;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const st = finish(new THREE.Mesh(g, M(Ink(0xffffff, { map: stickerTex(), line: 0.003, texAmt: 0.0, hi: 0.12, selfLit: 0.06 }))), 0.003, false);
    st.position.set(0.372 - Wb / 2, Hf - 0.088, Db / 2 + 0.0024); st.rotation.z = 0.2;
    body.add(st);
    conformTo(front, st);
  }
  applyWall(front, 0, true);

  // ---- flaps (pivot groups at the fold; geometry in pivot space)
  const flaps = {};
  const flapMesh = (geo, mats, pivot, line) => {
    geo.translate(-pivot.x, -pivot.y, -pivot.z);
    const piv = new THREE.Group(); piv.position.copy(pivot); body.add(piv);
    const m = finish(new THREE.Mesh(geo, mats), line); piv.add(m);
    return piv;
  };
  const e = 0.002, gap = 0.003;
  {   // front long flap: closed it spans z ∈ [gap, D/2] at y ∈ [H−T, H]; outer = top
    const pv = new THREE.Vector3(0, Hb - T / 2, Db / 2 - T / 2);
    const len = Db / 2 - gap;
    const topUV = (p) => [(p.x + Wb / 2) / Wb, 1 - (p.z + Db / 2) / Db];
    const fUV = [(p) => [fluteU(p.z), (p.y - (Hb - T)) / T], (p) => [fluteU(p.z), (p.y - (Hb - T)) / T],
      (p) => [(p.x + Wb / 2) / Wb, 0.999], (p) => [fluteU(p.x), (p.y - (Hb - T)) / T], topUV, (p) => [(p.x + Wb / 2) / Wb, p.z / (Db / 2)]];
    // BoxGeometry(w, len, t) rotated −π/2 about X: local +z → +Y (outer = top), local +y → −Z; +y face = the hinge side
    const g = boardGeo(Wb - 2 * e, len, T, 2, 2, mtx(0, Hb - T / 2, gap + len / 2, 0, -Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(Math.PI)), fUV);
    flaps.front = flapMesh(g, [edgeM, edgeM, frontM, edgeM, topM, flapFM], pv, 0.013);
  }
  {   // back long flap
    const pv = new THREE.Vector3(0, Hb - T / 2, -Db / 2 + T / 2);
    const len = Db / 2 - gap;
    const topUV = (p) => [(p.x + Wb / 2) / Wb, 1 - (p.z + Db / 2) / Db];
    const fUV = [(p) => [fluteU(p.z), (p.y - (Hb - T)) / T], (p) => [fluteU(p.z), (p.y - (Hb - T)) / T],
      (p) => [(Wb / 2 - p.x) / Wb, 0.999], (p) => [fluteU(p.x), (p.y - (Hb - T)) / T], topUV, (p) => [(Wb / 2 - p.x) / Wb, -p.z / (Db / 2)]];
    const g = boardGeo(Wb - 2 * e, len, T, 2, 2, mtx(0, Hb - T / 2, -gap - len / 2, 0, -Math.PI / 2), fUV);
    flaps.back = flapMesh(g, [edgeM, edgeM, backM, edgeM, topM, flapBM], pv, 0.013);
  }
  const Ls = Math.min(Db / 2 - 0.01, Wb / 2 - 0.02);
  for (const sx of [-1, 1]) {   // short flaps (under the long ones), closed at y ∈ [H−2T, H−T]
    const pv = new THREE.Vector3(sx * (Wb / 2 - T / 2), Hb - 1.5 * T, 0);
    const side = sx < 0 ? sideLM : sideRM;
    const vT = (p) => (p.y - (Hb - 2 * T)) / T;
    const fUV = [(p) => [fluteU(p.x), vT(p)], (p) => [fluteU(p.x), vT(p)], (p) => [0.5, 0.999], (p) => [fluteU(p.z), vT(p)], (p) => inUV(p.x, p.z), (p) => inUV(p.x, p.z)];
    // local +y → toward the box centre (hinge side = −y after the Z flip for sx < 0)
    const geoM = mtx(sx * (Wb / 2 - Ls / 2), Hb - 1.5 * T, 0, 0, -Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(sx < 0 ? Math.PI / 2 : -Math.PI / 2));
    const g = boardGeo(Ds - 2 * e, Ls, T, 2, 2, geoM, fUV);
    flaps[sx < 0 ? 'left' : 'right'] = flapMesh(g, [edgeM, edgeM, side, edgeM, innerM, innerM], pv, 0.012);
  }

  // ---- tape: two half-width strips (split on the seam), path: −X tab ↑, over the top along X, ↓ +X tab
  const tw = 0.064, off = 0.0013, S1 = 0.15, rc = 0.004;
  const ra = rc + off;
  const segA = S1 - rc, segArc = (Math.PI / 2) * ra, segB = Wb - 2 * rc;
  const Ltot = 2 * segA + 2 * segArc + segB;
  const sPeelEnd = Ltot - segA;
  const NR = 300;
  const tapeMat = M(Ink(0xffffff, { map: tapeTex(), line: 0.004, side: THREE.DoubleSide, texAmt: 0.0, hi: 0.18, selfLit: 0.04 }));
  tapeMat.polygonOffset = true; tapeMat.polygonOffsetFactor = -1; tapeMat.polygonOffsetUnits = -2;
  const tapeRepeat = 0.42;
  const strips = [0, 1].map((half) => {
    const pos = new Float32Array((NR + 1) * 2 * 3), uv = new Float32Array((NR + 1) * 2 * 2), idx = [];
    for (let i = 0; i <= NR; i++) {
      const s = (i / NR) * Ltot;
      for (let j = 0; j < 2; j++) { uv[(i * 2 + j) * 2] = s / tapeRepeat; uv[(i * 2 + j) * 2 + 1] = half ? (j ? 0 : 0.5) : (j ? 0.5 : 1); }
      if (i < NR) { const a = i * 2, b = a + 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = finish(new THREE.Mesh(g, tapeMat), 0.004, true);
    m.frustumCulled = false;
    body.add(m);
    return { mesh: m, half, zs: half ? [0, tw / 2] : [-tw / 2, 0] };
  });
  // the stuck tape's surface path in box space (closed flaps): point, normal, tangent (increasing s), section
  const pathAt = (s, P, N, Tn) => {
    if (s < segA) { P.set(-Wb / 2 - off, Hb - S1 + s, 0); N.set(-1, 0, 0); Tn.set(0, 1, 0); return 0; }
    s -= segA;
    if (s < segArc) { const a = Math.PI - s / ra; P.set(-Wb / 2 + rc + Math.cos(a) * ra, Hb - rc + Math.sin(a) * ra, 0); N.set(Math.cos(a), Math.sin(a), 0); Tn.set(Math.sin(a), -Math.cos(a), 0); return 1; }
    s -= segArc;
    if (s < segB) { P.set(-Wb / 2 + rc + s, Hb + off, 0); N.set(0, 1, 0); Tn.set(1, 0, 0); return 1; }
    s -= segB;
    if (s < segArc) { const a = Math.PI / 2 - s / ra; P.set(Wb / 2 - rc + Math.cos(a) * ra, Hb - rc + Math.sin(a) * ra, 0); N.set(Math.cos(a), Math.sin(a), 0); Tn.set(Math.sin(a), -Math.cos(a), 0); return 1; }
    s -= segArc;
    P.set(Wb / 2 + off, Hb - rc - s, 0); N.set(1, 0, 0); Tn.set(0, -1, 0); return 2;
  };
  const wallL = walls.find((w) => w.name === 'left'), wallR = walls.find((w) => w.name === 'right');
  const _P = new THREE.Vector3(), _N = new THREE.Vector3(), _T = new THREE.Vector3(), _B = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  // stuck point (s, z across the width) honouring flap rotation (top sections) and wall bulge (tabs)
  const stuck = (s, z, half, out, nOut, tOut) => {
    const sec = pathAt(s, out, nOut, tOut);
    out.z = z;
    if (sec === 1) {
      const piv = half ? flaps.front : flaps.back;
      if (piv.rotation.x !== 0) {
        _q.setFromEuler(piv.rotation);
        out.sub(piv.position).applyQuaternion(_q).add(piv.position);
        nOut.applyQuaternion(_q); tOut.applyQuaternion(_q);
      }
    } else {
      const w = sec === 0 ? wallL : wallR;
      const [u, v] = w.uvOf(out.x, out.y, out.z);
      const d = wallDisp(w, u, v, w.amp);
      out.x += w.n.x * d;
    }
    return sec;
  };
  // push a point out of the closed carton (the free strip must not sink into it)
  const pushOut = (p, topClosed) => {
    const dx = Wb / 2 + off - Math.abs(p.x), dz = Db / 2 + off - Math.abs(p.z), dy = Hb + off - p.y;
    if (dx > 0 && dz > 0 && dy > 0 && p.y > 0) {
      if (topClosed && dy < dx && dy < dz) p.y = Hb + off;
      else if (dx < dz && (dx < dy || !topClosed)) p.x = Math.sign(p.x) * (Wb / 2 + off);
      else if (dz < dy || !topClosed) p.z = Math.sign(p.z) * (Db / 2 + off);
    }
    if (p.y < 0.002) p.y = 0.002;
  };
  const tipW = new THREE.Vector3();
  let tipLocal = new THREE.Vector3();
  const freePts = [];     // scratch polyline for the pull bezier
  function layTape(tape, pull, topClosed) {
    const sp = clamp(tape) * sPeelEnd;
    for (const st of strips) {
      const pos = st.mesh.geometry.attributes.position;
      // frame at the peel front (centre line of this half)
      const zc = 0;
      const P0 = new THREE.Vector3(), N0 = new THREE.Vector3(), T0 = new THREE.Vector3();
      stuck(sp, zc, st.half, P0, N0, T0);
      const B0 = new THREE.Vector3().crossVectors(T0, N0).normalize();   // across the width (≈ +Z)
      const Lp = sp;
      // free strip centre line X(d), d = 0 at the front … Lp at the free end
      let freeAt;
      if (Lp > 1e-5) {
        if (pull) {
          const Hh = new THREE.Vector3(...pull);
          const th0 = 1.2;
          const D0 = new THREE.Vector3().copy(T0).multiplyScalar(-Math.cos(th0)).addScaledVector(N0, Math.sin(th0));
          const dist = P0.distanceTo(Hh);
          const C = new THREE.Vector3();
          const bez = (lam, out) => {
            C.copy(P0).addScaledVector(D0, lam);
            out.length = 0;
            let acc = 0, prev = null;
            for (let k = 0; k <= 48; k++) {
              const u = k / 48, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
              const q = new THREE.Vector3(P0.x * a + C.x * b + Hh.x * c, P0.y * a + C.y * b + Hh.y * c, P0.z * a + C.z * b + Hh.z * c);
              if (prev) acc += q.distanceTo(prev);
              out.push([q, acc]); prev = q;
            }
            return acc;
          };
          if (dist >= Lp) {
            freeAt = (d, out) => out.copy(P0).lerp(Hh, d / dist);
          } else {
            let lo = 0, hi = Lp * 2;
            for (let k = 0; k < 22; k++) { const mid = (lo + hi) / 2; if (bez(mid, freePts) < Lp) lo = mid; else hi = mid; }
            const total = bez((lo + hi) / 2, freePts);
            const pts = freePts.slice();
            freeAt = (d, out) => {
              const dd = (d / Lp) * total;
              let k = 1; while (k < pts.length - 1 && pts[k][1] < dd) k++;
              const [qa, la] = pts[k - 1], [qb, lb] = pts[k];
              return out.copy(qa).lerp(qb, clamp((dd - la) / Math.max(lb - la, 1e-9)));
            };
          }
        } else {
          // self-curl: an Archimedean scroll rolling up from the free end, sitting on the peel line
          const Re = 0.009, c = 0.0075 / Math.PI, th0 = 0.95;
          const Rof = (d) => Math.sqrt(Re * Re + c * Math.max(0, Lp - d));
          const R0 = Rof(0);
          const thOf = (d) => th0 + (2 / c) * (R0 - Rof(d));
          const step = 0.002;
          const cache = [[0, P0.clone()]];
          const X = P0.clone(), dir = new THREE.Vector3();
          for (let d = 0; d < Lp; d += step) {
            const h = Math.min(step, Lp - d), th = thOf(d + h / 2);
            dir.copy(T0).multiplyScalar(-Math.cos(th)).addScaledVector(N0, Math.sin(th));
            X.addScaledVector(dir, h);
            cache.push([d + h, X.clone()]);
          }
          const scrollAt = (d, out) => {
            const k = clamp(Math.floor(d / step), 0, cache.length - 2);
            const [da, pa] = cache[k], [db, pb] = cache[k + 1];
            return out.copy(pa).lerp(pb, clamp((d - da) / Math.max(db - da, 1e-9)));
          };
          // near the end of the peel the scroll lets go: the strip flops over the +X edge, hangs down the side
          // and lies on the ground with a curl at its end
          const kd = smooth(0.86, 1.0, tape);
          if (kd <= 0) freeAt = scrollAt;
          else {
            const zc0 = P0.z;
            const keys = [P0.clone(), P0.clone().add(new THREE.Vector3(0.004, 0.014, 0)), new THREE.Vector3(Math.max(P0.x + 0.02, Wb / 2 - 0.01), Hb + 0.012, zc0),
              new THREE.Vector3(Wb / 2 + 0.016, Hb - 0.02, zc0), new THREE.Vector3(Wb / 2 + 0.014, Hb * 0.5, zc0 + 0.01), new THREE.Vector3(Wb / 2 + 0.02, 0.03, zc0 + 0.02),
              new THREE.Vector3(Wb / 2 + 0.07, 0.004, zc0 + 0.03)];
            let run = 0;
            for (let k = 1; k < keys.length; k++) run += keys[k].distanceTo(keys[k - 1]);
            const rest = Math.max(0.02, Lp - run);
            const curlL = Math.min(0.06, rest * 0.5);
            const flat = rest - curlL;
            const end = keys[keys.length - 1];
            keys.push(new THREE.Vector3(end.x + flat * 0.97, 0.004, end.z + flat * 0.24));
            const crv = new THREE.CatmullRomCurve3(keys, false, 'centripetal');
            const pts = crv.getSpacedPoints(160);
            const acc = [0];
            for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + pts[k].distanceTo(pts[k - 1]));
            const totalD = acc[acc.length - 1];
            const dirEnd = new THREE.Vector3(0.97, 0, 0.24).normalize();
            const drapeAt = (d, out) => {
              if (d <= totalD) {
                let k = 1; while (k < acc.length - 1 && acc[k] < d) k++;
                return out.copy(pts[k - 1]).lerp(pts[k], clamp((d - acc[k - 1]) / Math.max(acc[k] - acc[k - 1], 1e-9)));
              }
              const e = d - totalD, a = (e / 0.012);          // the end curls up into a little roll
              const r = 0.012 * Math.exp(-e * 8);
              return out.copy(pts[pts.length - 1]).addScaledVector(dirEnd, Math.sin(a) * r).add(_B.set(0, r - Math.cos(a) * r, 0));
            };
            const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
            freeAt = (d, out) => (kd >= 1 ? drapeAt(d, out) : out.copy(scrollAt(d, tmpA)).lerp(drapeAt(d, tmpB), kd));
          }
        }
      }
      for (let i = 0; i <= NR; i++) {
        const s = (i / NR) * Ltot;
        for (let j = 0; j < 2; j++) {
          const z = st.zs[j];
          if (s >= sp || !freeAt) {
            stuck(s, z, st.half, _P, _N, _T);
          } else {
            freeAt(sp - s, _P);
            _P.addScaledVector(B0, z - zc);
            if (!pull) pushOut(_P, topClosed);
          }
          pos.setXYZ(i * 2 + j, _P.x, _P.y, _P.z);
        }
      }
      pos.needsUpdate = true;
      st.mesh.geometry.computeVertexNormals();
      if (st.half === 1) { if (freeAt) freeAt(Lp, tipLocal); else stuck(0, 0, 1, tipLocal, _N, _T); }
    }
  }

  // ---- state
  const OPEN_L = 3.45, OPEN_S = 3.75, FULL_L = 3.88, FULL_S = 4.25, WALL = 4.6;
  const jit = { front: 0.05, back: -0.04, left: 0.07, right: -0.06 };
  function set(o = {}) {
    const state = { flaps: 0, burst: 0, tape: 0, squash: 0, tapePull: null, ...o };
    const fl = clamp(state.flaps), bu = clamp(state.burst), sq = clamp(state.squash);
    const eio = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
    const aL = OPEN_L * eio(fl / 0.62), aS = OPEN_S * eio((fl - 0.32) / 0.68);
    const fLong = fling(bu), fShort = fling(bu - 0.035);
    const bounce = (a) => (a > WALL ? WALL - (a - WALL) * 0.6 : a);
    const A = (a0, full, f, j) => bounce(a0 + (full + j - a0) * f) + j * Math.min(1, a0 / 2);
    flaps.front.rotation.x = A(aL, FULL_L, fLong, jit.front);
    flaps.back.rotation.x = -A(aL, FULL_L, fLong, jit.back);
    flaps.left.rotation.z = A(aS, FULL_S, fShort, jit.left);
    flaps.right.rotation.z = -A(aS, FULL_S, fShort, jit.right);
    // walls: bulge pulse + squash
    const bk = bulgeK(bu);
    const amp = 0.05 * bk + 0.014 * sq;
    for (const w of walls) applyWall(w, amp * (w.name === 'front' || w.name === 'back' ? 1 : 0.85));
    // whole-carton jolt: squat on set-down; on the pop a quick stretch + hop
    const sy = 1 - 0.09 * sq + 0.05 * bk, sxz = 1 / Math.sqrt(sy);
    body.scale.set(sxz, sy, sxz);
    body.position.y = 0.035 * Math.max(0, Math.sin(Math.PI * clamp(bu / 0.14))) * (bu < 0.14 ? 1 : 0);
    body.rotation.z = 0.025 * bk * Math.sin(bu * 40);
    layTape(state.tape, state.tapePull, fl < 0.02 && bu <= 0);
    body.updateMatrix();
  }
  set({});
  root.userData.set = set;
  root.userData.size = [Wb, Hb, Db];
  root.userData.inner = { w: Wb - 2 * T, d: Db - 2 * T, floor: T, h: Hb - 2 * T };
  root.userData.mouth = (out = new THREE.Vector3()) => { root.updateWorldMatrix(true, true); return out.set(0, Hb, 0).applyMatrix4(body.matrixWorld); };
  root.userData.tapeTip = (out = new THREE.Vector3()) => { root.updateWorldMatrix(true, true); return out.copy(tipLocal).applyMatrix4(body.matrixWorld); };
  root.userData.parts = { flaps, walls: walls.map((w) => w.mesh), tape: strips.map((s) => s.mesh), body };
  root.userData.mats = mats;
  return root;
}

// ============================================================================ torn scrap
export function cardboardScrap(opts = {}) {
  const seed = opts.seed ?? 1, T = 0.008;
  const R = rng(seed * 97 + 5);
  const w = opts.w ?? 0.3, h = opts.h ?? 0.24;
  // outline: a clean folded edge on top (where it tore off along the score), ragged tears elsewhere
  const pts = [];
  const tear = (ax, ay, bx, by, n, amp) => {
    const nx = -(by - ay), ny = bx - ax, L = Math.hypot(nx, ny);
    const ph = R() * 10;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const j = amp * (0.55 * Math.sin(u * 9.0 + ph) * 0.4 + (R() - 0.5) * 0.9 + 0.35 * Math.sin(u * 23 + ph * 2)) * Math.sin(Math.PI * u) ** 0.3;
      pts.push([lerp(ax, bx, u) + (nx / L) * j, lerp(ay, by, u) + (ny / L) * j]);
    }
  };
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  for (let i = 0; i < 8; i++) pts.push([lerp(x0 + 0.01, x1 - 0.02, i / 8), y1 + (R() - 0.5) * 0.002]);   // folded edge (top)
  tear(x1 - 0.02, y1, x1 + 0.01, y0 + 0.06, 22, 0.012);
  tear(x1 + 0.01, y0 + 0.06, x0 + 0.05, y0 - 0.005, 34, 0.016);
  tear(x0 + 0.05, y0 - 0.005, x0 + 0.01, y1, 26, 0.012);
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -T / 2);
  // split the caps group into back (−z) and front (+z) for separate materials; recompute UVs
  const g0 = geo.groups[0], g1 = geo.groups[1];
  const half = g0.count / 2;
  geo.clearGroups();
  geo.addGroup(g0.start, half, 1);           // back cap (z = −T/2) → plain kraft
  geo.addGroup(g0.start + half, half, 0);    // front cap → printed
  geo.addGroup(g1.start, g1.count, 2);       // torn edges → flutes
  const pa = geo.attributes.position, ua = geo.attributes.uv;
  const bx0 = x0 - 0.02, by0 = y0 - 0.02, bw = w + 0.04, bh = h + 0.04;
  const sideStart = g1.start;
  let acc = 0;
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    if (i < sideStart) ua.setXY(i, (x - bx0) / bw, (y - by0) / bh);
    else { ua.setXY(i, (Math.atan2(y, x) + Math.PI) * 0.15 / FLUTE * 1.0, (z + T / 2) / T); }
  }
  // print: corner of the logo (TE + pictograms) and a strip of tape along the folded edge; fluffy torn rims
  const tex = canvasTex(Math.round(bw * 2400), Math.round(bh * 2400), (g, W, H) => {
    const P = (m) => m * 2400;
    kraft(g, W, H, 50 + seed, { creases: 1, scuffs: 5 });
    // the logo square continues off the piece (bottom-right)
    g.save();
    g.beginPath(); pts.forEach(([x, y], i) => { const X = P(x - bx0), Y = P(by0 + bh - y); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.clip();
    temuLogo(g, P(0.065), P(0.075), P(0.3));
    wear(g, P(0.065), P(0.075), P(0.28), P(0.2), 60 + seed, 6);
    // tape strip along the fold, torn off at the right
    const ty = P(0.012), th = P(0.05);
    g.fillStyle = ORANGE; g.fillRect(0, ty, P(0.26), th);
    g.fillStyle = 'rgba(160,60,0,0.4)'; g.fillRect(0, ty, P(0.26), 3); g.fillRect(0, ty + th - 3, P(0.26), 3);
    g.fillStyle = '#ffffff'; g.font = `${P(0.034).toFixed(0)}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText('TEMU  ★  TEMU', P(0.02), ty + th * 0.55);
    g.restore();
    // torn rims: exposed pale fibres just inside the ragged outline
    g.save(); g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => { const X = P(x - bx0), Y = P(by0 + bh - y); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath();
    g.clip();
    g.strokeStyle = 'rgba(236,214,176,0.95)'; g.lineWidth = P(0.012);
    g.beginPath(); pts.slice(8).forEach(([x, y], i) => { const X = P(x - bx0), Y = P(by0 + bh - y); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
    const Rf = rng(seed + 3);
    g.strokeStyle = 'rgba(245,228,196,0.8)'; g.lineWidth = 1.5; g.beginPath();
    for (let k = 8; k < pts.length; k++) for (let m = 0; m < 6; m++) {
      const [x, y] = pts[k], X = P(x - bx0), Y = P(by0 + bh - y), a = Rf() * TAU, l = P(0.004 + Rf() * 0.01);
      g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l);
    }
    g.stroke();
    g.restore();
  });
  const grp = new THREE.Group(); grp.name = 'cardboardScrap';
  const frontM = Ink(0xffffff, { map: tex, line: 0.008, tex: 'paint', texAmt: 0.05, texScale: 9 });
  const backM = Ink(0xffffff, { map: innerTex(), line: 0.008 });
  const edgeM = Ink(0xffffff, { map: fluteTex(), line: 0.008 });
  const m = finish(new THREE.Mesh(geo, [frontM, backM, edgeM]), 0.008);
  grp.add(m);
  grp.userData.size = [w, h, T];
  grp.userData.mats = [frontM, backM, edgeM];
  return grp;
}

// ============================================================================ packing peanuts
function peanutGeo() {
  const curve = new THREE.CatmullRomCurve3([[-0.019, -0.006, 0], [-0.011, 0.006, 0], [0, 0.001, 0], [0.011, -0.005, 0], [0.019, 0.007, 0]].map((p) => new THREE.Vector3(...p)));
  const r = 0.0068;
  const tube = new THREE.TubeGeometry(curve, 28, r, 12, false);
  const caps = [0, 1].map((k) => {
    const p = curve.getPoint(k), tn = curve.getTangent(k);
    const s = new THREE.SphereGeometry(r, 12, 8, 0, TAU, 0, Math.PI / 2);
    s.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), k ? tn : tn.clone().negate()));
    s.translate(p.x, p.y, p.z);
    return s;
  });
  const parts = [tube, ...caps].map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; });
  let nv = 0; for (const p of parts) nv += p.attributes.position.count;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
  let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.scale(1.1, 1.1, 0.8);
  return g;
}
export function packingPeanuts(n = 60) {
  const root = new THREE.Group(); root.name = 'packingPeanuts';
  const mat = Ink(0xf1efe6, { line: 0.005, tex: 'stone', texAmt: 0.05, texScale: 180, texCol: 0xd8d4c8, hi: 0.12, shade: 0xc8d0f0 });
  const im = new THREE.InstancedMesh(peanutGeo(), mat, n);
  im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.userData.line = 0.005;
  root.add(im);
  const G = 9.8;
  const P = [];
  for (let i = 0; i < n; i++) {
    const h = (k) => hash(i * 13.37 + k * 7.13 + 1.1);
    P.push({
      delay: h(1) * h(1),                         // 0..1 of the spread, front-loaded
      sx: h(2) - 0.5, sz: h(3) - 0.5,
      az: h(4) * TAU, vh: 0.45 + 1.35 * h(5), vy: 3.2 + 2.4 * h(6),
      ax: new THREE.Vector3(h(7) - 0.5, h(8) - 0.5, h(9) - 0.5).normalize(), w: 9 + 16 * h(10),
      yaw: h(11) * TAU, flip: h(12) < 0.5 ? 0 : Math.PI, bounce: 0.025 + 0.035 * h(13), slide: 0.03 + 0.06 * h(14),
      s: 0.85 + 0.35 * h(15),
    });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const e = new THREE.Euler();
  function update(t, t0 = 0, origin = [0, 0.5, 0], o = {}) {
    const ground = o.ground ?? 0, spread = o.spread ?? 0.2, power = o.power ?? 1, k = o.drag ?? 1.3;
    const mw = o.mouth?.[0] ?? 0.7, md = o.mouth?.[1] ?? 0.45, bias = o.bias ?? [0, 0];
    const O = origin.isVector3 ? [origin.x, origin.y, origin.z] : origin;
    const rest = 0.006;
    for (let i = 0; i < n; i++) {
      const p = P[i];
      const tau = t - t0 - p.delay * spread;
      if (tau < 0) { m4.makeScale(1e-5, 1e-5, 1e-5); m4.setPosition(O[0], O[1] - 0.2, O[2]); im.setMatrixAt(i, m4); continue; }
      const vx = (Math.cos(p.az) * p.vh + bias[0]) * power, vz = (Math.sin(p.az) * p.vh + bias[1]) * power, vy = p.vy * power * 0.88;
      const x0 = O[0] + p.sx * mw, z0 = O[2] + p.sz * md, y0 = O[1];
      const yAt = (tt) => y0 + ((vy + G / k) / k) * (1 - Math.exp(-k * tt)) - (G / k) * tt;
      const hAt = (tt) => (1 - Math.exp(-k * tt)) / k;
      // landing time (after the apex)
      const tApex = Math.log((vy + G / k) / (G / k)) / k;
      let lo = tApex, hi = tApex + 6;
      for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (yAt(mid) > ground + rest) lo = mid; else hi = mid; }
      const tL = (lo + hi) / 2;
      let x, y, z;
      const qf = (tt) => q.setFromAxisAngle(p.ax, p.w * hAt(tt) + i);
      if (tau < tL) {
        const hh = hAt(tau);
        x = x0 + vx * hh; z = z0 + vz * hh; y = yAt(tau);
        qf(tau);
      } else {
        const s = tau - tL, hl = hAt(tL);
        const dirx = vx, dirz = vz, dl = Math.hypot(dirx, dirz) || 1;
        const sl = p.slide * (1 - Math.exp(-7 * s));
        x = x0 + vx * hl + (dirx / dl) * sl; z = z0 + vz * hl + (dirz / dl) * sl;
        const b1 = s < 0.2 ? Math.sin((Math.PI * s) / 0.2) * p.bounce : s < 0.31 ? Math.sin((Math.PI * (s - 0.2)) / 0.11) * p.bounce * 0.25 : 0;
        y = ground + rest + b1;
        qf(tL);
        qr.setFromEuler(e.set(Math.PI / 2 + p.flip, p.yaw, 0, 'YXZ'));
        q.slerp(qr, clamp(s / 0.28) ** 0.7);
      }
      sc.setScalar(p.s);
      m4.compose(v.set(x, y, z), q, sc);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  }
  update(-1, 0);
  return { root, update, mesh: im, mat };
}
