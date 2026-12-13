// Reusable brand parts: spark, logo lockup, Clawd (flat sprite and flat-shaded 3D toy), icons, pointer.
import { C, TAU, clamp, lerp, mix, shade, alpha, rr, box, circle, text, shadowOn, shadowOff, floorShadow, ctmScale } from './kit.js';
import { SPARK, LOCKUP } from './logo.js';

const P2D = (d) => new globalThis.Path2D(d);
let sparkPath = null, lockSpark = null, lockWord = null;

// ---- spark ------------------------------------------------------------------------------
// size = side of the logo's 248-unit box. `rays` (array of 12 or a function) scales each ray's
// tip while leaving the hub alone, which is how the thinking wobble and the unfold are done.
export function spark(ctx, cx, cy, size, o = {}) {
  const { rot = 0, color = C.clay, a = 1, rays = null, grow = 1, colors = null } = o;
  if (a <= 0.003 || size <= 0.5 || grow <= 0.003) return;
  const s = size / 248;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(s * grow, s * grow);
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  if (!rays && !colors) {
    sparkPath ||= P2D(SPARK.path);
    ctx.translate(-SPARK.cx, -SPARK.cy); ctx.fillStyle = color; ctx.fill(sparkPath);
  } else {
    SPARK.rays.forEach((ray, i) => {
      const k = typeof rays === 'function' ? rays(i, ray) : rays ? rays[i] : 1;
      if (k <= 0.01) return;
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (const [x, y] of ray.pts) {
        const rho = Math.hypot(x, y), w = clamp((rho - 30) / (ray.len - 30));
        const f = 1 + (k - 1) * w * w * (3 - 2 * w);
        ctx.lineTo(x * f, y * f);
      }
      ctx.closePath(); ctx.fillStyle = colors ? colors[i % colors.length] : color; ctx.fill();
    });
  }
  ctx.globalAlpha = ga; ctx.restore();
}
export const SPARK_RAYS = SPARK.rays.map((r) => ({ ang: r.ang, len: r.len }));

// spark + "Claude" wordmark, centred on (cx, cy); h = cap height box (32 units tall in the source)
export function lockup(ctx, cx, cy, h, o = {}) {
  const { a = 1, ink = C.ink, sparkA = 1, wordA = 1 } = o;
  if (a <= 0.003) return;
  lockSpark ||= P2D(LOCKUP.spark); lockWord ||= P2D(LOCKUP.wordmark);
  const s = h / LOCKUP.h;
  ctx.save(); ctx.translate(cx - (LOCKUP.w * s) / 2, cy - h / 2); ctx.scale(s, s);
  const ga = ctx.globalAlpha;
  ctx.globalAlpha = ga * a * sparkA; ctx.fillStyle = C.clay; ctx.fill(lockSpark);
  ctx.globalAlpha = ga * a * wordA; ctx.fillStyle = ink; ctx.fill(lockWord);
  ctx.globalAlpha = ga; ctx.restore();
}
export const LOCK = { w: LOCKUP.w, h: LOCKUP.h, sparkCx: 16, sparkCy: 16 };

// ---- Clawd, flat ------------------------------------------------------------------------
// The official sprite (read from the desktop app's clawd-laptop animation): 12×8 square pixels.
export const CLAWD_ROWS = ['..XXXXXXXX..', '..XEXXXXEX..', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', '..XXXXXXXX..', '..XXXXXXXX..', '..X.X..X.X..', '..X.X..X.X..'];
export const CLAWD_CELLS = [];
CLAWD_ROWS.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') CLAWD_CELLS.push({ i, j, eye: ch === 'E' }); }));
// px = size of one sprite pixel. Drawn from merged rectangles so scaling never shows seams.
export function clawd(ctx, cx, cy, px, o = {}) {
  const { color = C.clay, a = 1, blink = 0, armL = 0, armR = 0, legs = [0, 0, 0, 0], eyeDx = 0, eyeH = 1, squash = 1 } = o;
  if (a <= 0.003 || px <= 0.05) return;
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  ctx.save(); ctx.translate(cx, cy + 4 * px); ctx.scale(1 / Math.sqrt(squash) , squash); ctx.translate(0, -4 * px);
  const X = (i) => (i - 6) * px, Y = (j) => (j - 4) * px, e = 0.4;
  ctx.fillStyle = color;
  ctx.fillRect(X(2), Y(0), 8 * px, 6 * px);
  ctx.fillRect(X(0), Y(2) + armL * px, 2 * px + e, 2 * px);
  ctx.fillRect(X(10) - e, Y(2) + armR * px, 2 * px + e, 2 * px);
  [2, 4, 7, 9].forEach((c, k) => { const h = 2 - legs[k]; if (h > 0) ctx.fillRect(X(c), Y(6) - e, px, h * px + e); });
  const eh = px * eyeH * (1 - 0.86 * blink);
  ctx.fillStyle = '#0E0E0D';
  ctx.fillRect(X(3) + eyeDx * px, Y(1) + (px * eyeH - eh) / 2 - (eyeH - 1) * px * 0.5, px, eh);
  ctx.fillRect(X(8) + eyeDx * px, Y(1) + (px * eyeH - eh) / 2 - (eyeH - 1) * px * 0.5, px, eh);
  ctx.restore(); ctx.globalAlpha = ga;
}

// ---- Clawd, 3D toy ----------------------------------------------------------------------
// Orthographic, flat-shaded boxes (the official turned sprite is flat-shaded too: face #D97757,
// side #BD674B). Units are sprite pixels; yaw spins about the vertical axis, pitch tips the camera down.
const DEPTH = 4.4;
function toyBoxes(pose) {
  const { armL = 0, armR = 0, legs = [0, 0, 0, 0] } = pose;
  const B = [];
  B.push({ x0: -4, x1: 4, y0: -3, y1: 3, z0: -DEPTH / 2, z1: DEPTH / 2, body: true });
  B.push({ x0: -6, x1: -4, y0: -1 - armL, y1: 1 - armL, z0: -1.1, z1: 1.1 });
  B.push({ x0: 4, x1: 6, y0: -1 - armR, y1: 1 - armR, z0: -1.1, z1: 1.1 });
  [[-4, -3], [-2, -1], [1, 2], [3, 4]].forEach(([a, b], k) => {
    const lift = legs[k] || 0;
    B.push({ x0: a, x1: b, y0: -5 + lift, y1: -3, z0: DEPTH / 2 - 1.15, z1: DEPTH / 2 });
    B.push({ x0: a, x1: b, y0: -5 + (legs[3 - k] || 0), y1: -3, z0: -DEPTH / 2, z1: -DEPTH / 2 + 1.15 });
  });
  return B;
}
const FACES = [
  { n: [0, 0, 1], k: 1, v: (b) => [[b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]] },
  { n: [0, 0, -1], k: 0.9, v: (b) => [[b.x1, b.y0, b.z0], [b.x0, b.y0, b.z0], [b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0]] },
  { n: [1, 0, 0], k: 0.87, v: (b) => [[b.x1, b.y0, b.z1], [b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1]] },
  { n: [-1, 0, 0], k: 0.87, v: (b) => [[b.x0, b.y0, b.z0], [b.x0, b.y0, b.z1], [b.x0, b.y1, b.z1], [b.x0, b.y1, b.z0]] },
  { n: [0, 1, 0], k: 1.07, v: (b) => [[b.x0, b.y1, b.z1], [b.x1, b.y1, b.z1], [b.x1, b.y1, b.z0], [b.x0, b.y1, b.z0]] },
  { n: [0, -1, 0], k: 0.72, v: (b) => [[b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x0, b.y0, b.z1]] },
];
export function clawd3d(ctx, cx, cy, px, o = {}) {
  const { yaw = 0, pitch = 0, color = C.clay, a = 1, blink = 0, eyeH = 1, shadow = 0, floorY = 5, lift = 0 } = o;
  if (a <= 0.003 || px <= 0.05) return;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const proj = ([x, y, z]) => { const X = x * cyw + z * syw, Z = -x * syw + z * cyw; return [cx + X * px, cy - (y * cp - Z * sp) * px - lift * px, y * sp + Z * cp]; };
  const rot = ([x, y, z]) => { const X = x * cyw + z * syw, Z = -x * syw + z * cyw; return [X, y * cp - Z * sp, y * sp + Z * cp]; };
  if (shadow > 0.003) {
    // shadow sits on the floor plane under the feet; it flattens to a line when the camera is level
    const fy = cy - (-floorY * cp) * px + 0.2 * px;
    const wHalf = (Math.abs(cyw) * 6 + Math.abs(syw) * (DEPTH / 2 + 0.6)) * px * (1 + lift * 0.04);
    floorShadow(ctx, cx, fy, wHalf * 1.25, Math.max(px * 0.5, (Math.abs(syw) * 6 + Math.abs(cyw) * DEPTH * 0.9) * px * sp * 1.3 + px * 0.5), shadow * 0.42 / (1 + lift * 0.12));
  }
  const boxes = toyBoxes(o);
  // view direction (towards camera) in model space, for back-to-front ordering of disjoint boxes
  const vdir = [syw * cp, sp, cyw * cp];
  const behind = (A, B) => {
    if (A.x1 <= B.x0 + 1e-6) return vdir[0] > 0; if (B.x1 <= A.x0 + 1e-6) return vdir[0] < 0;
    if (A.y1 <= B.y0 + 1e-6) return vdir[1] > 0; if (B.y1 <= A.y0 + 1e-6) return vdir[1] < 0;
    if (A.z1 <= B.z0 + 1e-6) return vdir[2] > 0; if (B.z1 <= A.z0 + 1e-6) return vdir[2] < 0;
    return false;
  };
  const order = []; const left = boxes.slice();
  while (left.length) {
    let k = left.findIndex((A) => !left.some((B) => B !== A && behind(B, A)));
    if (k < 0) k = 0;
    order.push(left.splice(k, 1)[0]);
  }
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  ctx.lineJoin = 'round';
  for (const b of order) {
    for (const f of FACES) {
      const n = rot(f.n); if (n[2] <= 0.0005) continue;
      const col = f.k === 1 ? color : shade(color, f.k);   // cel shading, as in the official turned sprite
      const q = f.v(b).map(proj);
      ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 0.9; ctx.stroke();
      if (b.body && f.n[2] === 1) {
        ctx.fillStyle = '#0E0E0D';
        for (const ex of [-3, 2]) {
          const eh = eyeH * (1 - 0.86 * blink), ey = 1.5 - eh / 2;
          const e = [[ex, ey, b.z1], [ex + 1, ey, b.z1], [ex + 1, ey + eh, b.z1], [ex, ey + eh, b.z1]].map(proj);
          ctx.beginPath(); ctx.moveTo(e[0][0], e[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(e[i][0], e[i][1]); ctx.closePath(); ctx.fill();
        }
      }
    }
  }
  ctx.globalAlpha = ga;
}

// ---- icons (20-unit box, 1.2 stroke, round joins — the app's own icon style) -------------
const ICONS = {
  // these four are the desktop app's own glyphs
  terminal: ['M5.5 7.5L8 10L5.5 12.5', 'M9.5 12.5L14.5 12.5', 'M3.5 4.5L16.5 4.5C17.052 4.5 17.5 4.948 17.5 5.5L17.5 14.5C17.5 15.052 17.052 15.5 16.5 15.5L3.5 15.5C2.948 15.5 2.5 15.052 2.5 14.5L2.5 5.5C2.5 4.948 2.948 4.5 3.5 4.5Z'],
  code: ['M13.75 13.5L17.25 10L13.75 6.5', 'M9 16L11 4', 'M6.25 13.5L2.75 10L6.25 6.5'],
  tasks: ['M9.5 15.5L16.5 15.5', 'M9.5 10L16.5 10', 'M9.5 4.5L16.5 4.5', 'M3.032 4.5L4.282 5.75L7 3.032', 'M4 8.5H6C6.276 8.5 6.5 8.724 6.5 9V11C6.5 11.276 6.276 11.5 6 11.5H4C3.724 11.5 3.5 11.276 3.5 11V9C3.5 8.724 3.724 8.5 4 8.5Z', 'M4 14H6C6.276 14 6.5 14.224 6.5 14.5V16.5C6.5 16.776 6.276 17 6 17H4C3.724 17 3.5 16.776 3.5 16.5V14.5C3.5 14.224 3.724 14 4 14Z'],
  design: ['M3 10C3 6.134 6.134 3 10 3C13.866 3 17 6.134 17 10C17 11 16.712 11.608 16.257 11.974C15.803 12.34 15.183 12.463 14.52 12.493C13.857 12.524 13.15 12.461 12.522 12.454C12.209 12.45 11.915 12.461 11.656 12.504C11.397 12.547 11.173 12.623 11 12.75C10.625 13.025 10.469 13.46 10.398 13.946C10.363 14.19 10.35 14.446 10.341 14.702C10.332 14.958 10.328 15.213 10.313 15.455C10.281 15.939 10.203 16.367 9.945 16.634C9.688 16.9 9.25 17 8.5 16.839C8.157 16.763 7.823 16.663 7.5 16.539C4.87 15.529 3 12.985 3 10Z', 'M11 5.5A0.5 0.5 0 1 0 11.01 5.5', 'M14 8.5A0.5 0.5 0 1 0 14.01 8.5', 'M7 6.5A0.5 0.5 0 1 0 7.01 6.5', 'M6 10.5A0.5 0.5 0 1 0 6.01 10.5'],
  // drawn to match
  arrowUp: ['M10 15.5L10 4.5', 'M5.5 9L10 4.5L14.5 9'],
  plus: ['M10 4.5L10 15.5', 'M4.5 10L15.5 10'],
  chev: ['M6 8L10 12L14 8'],
  check: ['M4.5 10.5L8.3 14.2L15.5 6.2'],
  search: ['M8.8 14.1A5.3 5.3 0 1 0 8.8 3.5A5.3 5.3 0 1 0 8.8 14.1Z', 'M12.7 12.7L16.6 16.6'],
  globe: ['M10 17A7 7 0 1 0 10 3A7 7 0 1 0 10 17Z', 'M3 10L17 10', 'M10 3C12.2 5 13 7.4 13 10C13 12.6 12.2 15 10 17', 'M10 3C7.8 5 7 7.4 7 10C7 12.6 7.8 15 10 17'],
  mic: ['M10 3A2.2 2.2 0 0 0 7.8 5.2L7.8 9.6A2.2 2.2 0 0 0 12.2 9.6L12.2 5.2A2.2 2.2 0 0 0 10 3Z', 'M5 9.6A5 5 0 0 0 15 9.6', 'M10 14.6L10 17'],
  doc: ['M5.5 3.5L11.5 3.5L15 7L15 16A0.6 0.6 0 0 1 14.4 16.5L5.6 16.5A0.6 0.6 0 0 1 5 16L5 4A0.5 0.5 0 0 1 5.5 3.5Z', 'M11.5 3.5L11.5 7L15 7', 'M7.5 10.5L12.5 10.5', 'M7.5 13.3L11 13.3'],
  db: ['M4 6C4 4.6 6.7 3.5 10 3.5C13.3 3.5 16 4.6 16 6C16 7.4 13.3 8.5 10 8.5C6.7 8.5 4 7.4 4 6Z', 'M4 6L4 14C4 15.4 6.7 16.5 10 16.5C13.3 16.5 16 15.4 16 14L16 6', 'M4 10C4 11.4 6.7 12.5 10 12.5C13.3 12.5 16 11.4 16 10'],
  calendar: ['M4.5 5L15.5 5A1 1 0 0 1 16.5 6L16.5 15.5A1 1 0 0 1 15.5 16.5L4.5 16.5A1 1 0 0 1 3.5 15.5L3.5 6A1 1 0 0 1 4.5 5Z', 'M3.5 8.5L16.5 8.5', 'M7 3.2L7 6.2', 'M13 3.2L13 6.2'],
  mail: ['M4.5 5L15.5 5A1 1 0 0 1 16.5 6L16.5 14A1 1 0 0 1 15.5 15L4.5 15A1 1 0 0 1 3.5 14L3.5 6A1 1 0 0 1 4.5 5Z', 'M3.8 5.8L10 10.6L16.2 5.8'],
  branch: ['M6 4.5A1.5 1.5 0 1 0 6.01 4.5', 'M6 13.5A1.5 1.5 0 1 0 6.01 13.5', 'M14 6A1.5 1.5 0 1 0 14.01 6', 'M6 7.5L6 13.5', 'M14 9C14 11.2 12.2 11.5 10 11.5C7.8 11.5 6 12 6 13.5'],
  shield: ['M10 3L15.5 5L15.5 9.8C15.5 13.2 13.2 15.6 10 17C6.8 15.6 4.5 13.2 4.5 9.8L4.5 5Z', 'M7.6 10L9.4 11.8L12.6 8.2'],
  flask: ['M8 3.5L12 3.5', 'M8.7 3.5L8.7 8L4.6 15A1 1 0 0 0 5.5 16.5L14.5 16.5A1 1 0 0 0 15.4 15L11.3 8L11.3 3.5', 'M6.6 12L13.4 12'],
  puzzle: ['M4 7L7.2 7C7.2 5.4 7.9 4.5 9 4.5C10.1 4.5 10.8 5.4 10.8 7L14 7L14 10.2C15.6 10.2 16.5 10.9 16.5 12C16.5 13.1 15.6 13.8 14 13.8L14 16.5L4 16.5Z'],
  clock: ['M10 17A7 7 0 1 0 10 3A7 7 0 1 0 10 17Z', 'M10 6.2L10 10L12.8 11.8'],
  book: ['M10 5.5C8.6 4.5 6.4 4.2 3.8 4.5L3.8 14.8C6.4 14.5 8.6 14.8 10 15.8C11.4 14.8 13.6 14.5 16.2 14.8L16.2 4.5C13.6 4.2 11.4 4.5 10 5.5Z', 'M10 5.5L10 15.8'],
  folder: ['M3.5 6A1 1 0 0 1 4.5 5L8 5L9.6 6.8L15.5 6.8A1 1 0 0 1 16.5 7.8L16.5 14.5A1 1 0 0 1 15.5 15.5L4.5 15.5A1 1 0 0 1 3.5 14.5Z'],
  wave: ['M4 8L4 12', 'M7 5.5L7 14.5', 'M10 3.5L10 16.5', 'M13 6.5L13 13.5', 'M16 8.5L16 11.5'],
  sliders: ['M3.5 6.5L16.5 6.5', 'M3.5 13.5L16.5 13.5', 'M7.5 4.7A1.8 1.8 0 1 0 7.51 4.7', 'M12.5 11.7A1.8 1.8 0 1 0 12.51 11.7'],
  chat: ['M4.5 4.5L15.5 4.5A1 1 0 0 1 16.5 5.5L16.5 12.5A1 1 0 0 1 15.5 13.5L9 13.5L5.8 16.2L5.8 13.5L4.5 13.5A1 1 0 0 1 3.5 12.5L3.5 5.5A1 1 0 0 1 4.5 4.5Z'],
  grid: ['M4.5 4.5L15.5 4.5A1 1 0 0 1 16.5 5.5L16.5 14.5A1 1 0 0 1 15.5 15.5L4.5 15.5A1 1 0 0 1 3.5 14.5L3.5 5.5A1 1 0 0 1 4.5 4.5Z', 'M3.5 8.2L16.5 8.2', 'M3.5 11.8L16.5 11.8', 'M8 4.5L8 15.5'],
  slides: ['M4 4.5L16 4.5A0.8 0.8 0 0 1 16.8 5.3L16.8 12.7A0.8 0.8 0 0 1 16 13.5L4 13.5A0.8 0.8 0 0 1 3.2 12.7L3.2 5.3A0.8 0.8 0 0 1 4 4.5Z', 'M10 13.5L10 16.5', 'M7 16.5L13 16.5'],
};
const iconCache = {};
// draw: 0…1 trims every stroke for a draw-on (approximate, via dashes)
export function icon(ctx, name, cx, cy, size, o = {}) {
  const { color = C.ink2, lw = 1.2, a = 1, draw = 1 } = o;
  if (a <= 0.003 || size <= 0.5 || draw <= 0.003) return;
  const paths = (iconCache[name] ||= ICONS[name].map(P2D));
  const s = size / 20;
  ctx.save(); ctx.translate(cx - size / 2, cy - size / 2); ctx.scale(s, s);
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (draw < 1) ctx.setLineDash([60 * draw, 80]);
  for (const p of paths) ctx.stroke(p);
  ctx.setLineDash([]);
  ctx.globalAlpha = ga; ctx.restore();
}

// ---- pointer: the clay cursor Claude drives a page with, plus its name tag ----------------
const POINTER = 'M2.94 8.77L0.5 2.25C0.16 1.36 0 0.92 0.09 0.63C0.18 0.39 0.37 0.19 0.62 0.11C0.91 0.02 1.35 0.19 2.23 0.54L8.79 3.13C10.11 3.64 10.76 3.9 10.9 4.21C11.02 4.48 10.99 4.79 10.82 5.03C10.62 5.31 9.93 5.43 8.54 5.68L6.96 5.96C6.65 6.01 6.5 6.04 6.37 6.11C6.26 6.18 6.16 6.26 6.09 6.37C6.01 6.49 5.97 6.64 5.9 6.95L5.48 8.62C5.17 9.87 5.01 10.5 4.73 10.68C4.48 10.83 4.18 10.85 3.92 10.73C3.62 10.58 3.39 9.98 2.94 8.77Z';
let pointerPath = null;
// (x, y) is the tip. size = arrow height.
export function pointer(ctx, x, y, size, o = {}) {
  const { a = 1, label = 0, press = 0, color = C.clay } = o;
  if (a <= 0.003 || size <= 0.5) return;
  pointerPath ||= P2D(POINTER);
  const s = (size / 11) * (1 - 0.12 * press);
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  shadowOn(ctx, 5, 2, 0.22); ctx.fillStyle = color; ctx.fill(pointerPath); shadowOff(ctx);
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 0.9; ctx.lineJoin = 'round'; ctx.stroke(pointerPath); ctx.fill(pointerPath);
  ctx.restore();
  if (label > 0.003) {
    const lw = size * 3.25, lh = size * 1.45, lx = x + size * 0.9, ly = y + size * 0.88;
    ctx.save(); ctx.translate(lx, ly); ctx.scale(lerp(0.5, 1, label), lerp(0.5, 1, label));
    ctx.globalAlpha = ga * a * label;
    rr(ctx, 0, 0, lw, lh, lh * 0.32); ctx.fillStyle = color; ctx.fill();
    text(ctx, 'Claude', lw / 2, lh * 0.54, { size: lh * 0.56, wght: 500, color: '#FFFFFF', align: 'center', base: 'middle' });
    ctx.restore();
  }
  ctx.globalAlpha = ga;
}

// macOS-style window dots
export function trafficLights(ctx, x, y, r, a = 1, mono = null) {
  [C.tlRed, C.tlYellow, C.tlGreen].forEach((c, i) => circle(ctx, x + i * r * 3.2, y, r, { fill: mono || c, a }));
}
