// The Ink Dragon: a living Sumi-e painting. Its body is one long brush stroke (a camera-facing ribbon
// following the head with a delay, like ink trailing a brush), with dorsal flicks, clawed feet,
// whiskers, and a head painted from brush marks. Wet and glossy while alive; when the seal lands it
// stops from the head back and dries to a matte painting.
import * as THREE from 'three';
import { rng, lerp, clamp, smooth, catmull, noise, TAU } from '../core.js';
import { cv } from '../kit/tex.js';
import { Ribbon, strokeMaterial, strip } from '../kit/strokes.js';

// ---------- painting brush marks into a density canvas (white = ink) ----------
// A loaded brush pressed and dragged: a wet body that thins out, individual bristle tracks that
// wander and skip as the brush dries, pressure swelling and easing along the way.
function brush(x, pts, { w0 = 6, w = 26, w1 = 3, dry = 0.4, seed = 1, dens = 1, taperIn = 0.12, taperOut = 0.4 } = {}) {
  const r = rng(seed * 4099 + 3), N = Math.max(30, Math.round(pts.length * 18)), P = [];
  const f1 = 1.5 + r() * 2.5, p1 = r() * TAU;
  for (let i = 0; i <= N; i++) { const u = i / N, p = catmull(pts, u), q = catmull(pts, Math.min(1, u + 0.01)), a = catmull(pts, Math.max(0, u - 0.01)); const tx = q[0] - a[0], ty = q[1] - a[1], l = Math.hypot(tx, ty) || 1; P.push([p[0], p[1], -ty / l, tx / l, u]); }
  const half = u => 0.5 * (u < taperIn ? lerp(w0, w, smooth(0, taperIn, u)) : lerp(w, w1, smooth(1 - taperOut, 1, u))) * (1 + 0.16 * Math.sin(u * TAU * f1 + p1) + 0.08 * noise(u * 9, seed));
  x.save(); x.globalCompositeOperation = 'lighten'; x.lineCap = 'round'; x.lineJoin = 'round';
  // wet body: solid while the brush is loaded, gone by the dry part of the stroke
  const wetEnd = clamp(1 - dry * 0.95, 0.08, 1);
  x.filter = 'blur(1.2px)';
  for (let i = 0; i < N; i++) {
    const [ax, ay, anx, any, u] = P[i], [bx, by, bnx, bny] = P[i + 1], k = (1 - smooth(wetEnd - 0.3, wetEnd, u)) * dens, ha = half(u) * 0.86, hb = half(P[i + 1][4]) * 0.86;
    if (k < 0.03) continue; const v = Math.round(255 * k * (0.9 + 0.1 * noise(u * 40, seed + 3)));
    x.fillStyle = x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 1; x.beginPath(); x.moveTo(ax + anx * ha, ay + any * ha); x.lineTo(bx + bnx * hb, by + bny * hb); x.lineTo(bx - bnx * hb, by - bny * hb); x.lineTo(ax - anx * ha, ay - any * ha); x.closePath(); x.fill(); x.stroke();
  }
  x.filter = 'none';
  // bristle tracks
  const M = clamp(Math.round(w / 2.2), 6, 52);
  for (let b = 0; b < M; b++) {
    const lane0 = (b + r()) / M * 2 - 1, str = (0.38 + r() * 0.62) * dens, dryAt = clamp(1 - dry * (0.15 + r() * 1.05) * (0.45 + Math.abs(lane0) * 1.0), 0.02, 1.3), fq = 5 + r() * 18, ph = r() * 40, bw = Math.max(1.1, w / M * (1.0 + r() * 0.5)), wn = r() * 50;
    let pen = false;
    for (let i = 0; i <= N; i++) {
      const [px, py, nx, ny, u] = P[i], h = half(u), dk = smooth(dryAt - 0.22, dryAt + 0.22, u), lane = lane0 + noise(u * 5 + wn, seed) * 0.06;
      const on = (0.5 + 0.5 * Math.sin(u * fq * TAU + ph) * Math.sin(u * fq * 2.3 * TAU + ph * 1.3)) > dk * 1.02 - 0.02;
      const X = px + nx * lane * h, Y = py + ny * lane * h;
      if (on && !pen) { x.beginPath(); x.moveTo(X, Y); pen = true; } else if (on) x.lineTo(X, Y);
      if ((!on || i === N) && pen) { const v = Math.round(255 * str * (1 - dk * 0.3)); x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = bw * (0.5 + h / (w * 0.5 + 1e-3) * 0.6); x.stroke(); pen = false; }
    }
  }
  x.restore();
}
let GRAN = null;
function granCanvas() { if (GRAN) return GRAN; const n = 256, c = cv(n, n), im = c.createImageData(n, n), r = rng(31337); const g = new Float32Array(33 * 33).map(() => r()), g2 = new Float32Array(97 * 97).map(() => r()); const sm = (G, m, u, v) => { const X = u * (m - 1), Y = v * (m - 1), xi = Math.floor(X), yi = Math.floor(Y), a = X - xi, b = Y - yi, q = (i, j) => G[Math.min(m - 1, j) * m + Math.min(m - 1, i)]; return lerp(lerp(q(xi, yi), q(xi + 1, yi), a), lerp(q(xi, yi + 1), q(xi + 1, yi + 1), a), b); }; for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) { const v = 150 + (sm(g, 33, xx / n, y / n) * 0.6 + sm(g2, 97, xx / n, y / n) * 0.4) * 105; const i = (y * n + xx) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 0; im.data[i + 3] = 255 - v; } c.putImageData(im, 0, 0); return (GRAN = c.canvas); }
// Ink wash: a rounded, soft-edged tone with a pooled (darker) rim and granulation.
function wash2(x, pts, v = 0.25, { blur = 7, rim = 0.12, seed = 1 } = {}) {
  const n = pts.length;
  const t = cv(x.canvas.width, x.canvas.height);
  t.filter = `blur(${blur}px)`; const g = Math.round(v * 255); t.fillStyle = `rgb(${g},${g},${g})`;
  // draw into a scratch layer so granulation only touches this wash
  const P = t; P.beginPath(); for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (!i) { const o = pts[n - 1]; P.moveTo((o[0] + p[0]) / 2, (o[1] + p[1]) / 2); } P.quadraticCurveTo(p[0], p[1], mx, my); } P.closePath(); P.fill();
  if (rim > 0) { P.filter = `blur(${Math.max(1.5, blur * 0.45)}px)`; P.globalCompositeOperation = 'lighten'; const g2 = Math.round((v + rim) * 255); P.strokeStyle = `rgb(${g2},${g2},${g2})`; P.lineWidth = 5; P.stroke(); }
  P.filter = 'none'; P.globalCompositeOperation = 'source-atop'; P.globalAlpha = 1; const pat = P.createPattern(granCanvas(), 'repeat'); pat.setTransform(new DOMMatrix().translate(seed * 37, seed * 53).scale(1.6)); P.fillStyle = pat; P.fillRect(0, 0, t.canvas.width, t.canvas.height);
  x.save(); x.globalCompositeOperation = 'lighten'; x.drawImage(t.canvas, 0, 0); x.restore();
}
const erase = (x, pts, blur = 3) => { x.save(); x.filter = `blur(${blur}px)`; x.fillStyle = '#000'; x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); x.fill(); x.restore(); };
function wash(x, pts, v = 0.3, blur = 6) { wash2(x, pts, v, { blur, rim: 0 }); }
// density canvas → stroke-shader texture (R dens, G solid, B 0, A halo = blurred density)
function inkTex(dens) {
  const w = dens.canvas.width, h = dens.canvas.height, hb = cv(w, h); hb.filter = 'blur(14px)'; hb.drawImage(dens.canvas, 0, 0);
  const a = dens.getImageData(0, 0, w, h).data, b = hb.getImageData(0, 0, w, h).data, out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { out[i * 4] = a[i * 4]; out[i * 4 + 1] = 255; out[i * 4 + 2] = 0; out[i * 4 + 3] = Math.min(255, b[i * 4] * 1.3); }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.flipY = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// Head in profile, facing +x. Canvas 1024×768; neck joins at (300, 450); jaw hinge at (430, 478).
const EYE = [582, 366];
function paintHead() {
  const x = cv(1024, 768); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 768);
  // washes: pale skin tone, a darker gradation over the crown and along the snout ridge
  wash2(x, [[292, 420], [330, 330], [420, 286], [520, 272], [600, 312], [690, 330], [780, 338], [862, 352], [928, 394], [948, 428], [922, 456], [886, 454], [820, 470], [740, 458], [660, 470], [580, 462], [500, 478], [440, 500], [380, 522], [322, 502], [288, 452]], 0.2, { blur: 5, rim: 0.14, seed: 1 });
  wash2(x, [[300, 400], [330, 330], [420, 286], [520, 272], [590, 300], [540, 330], [440, 350], [350, 400]], 0.46, { blur: 14, rim: 0, seed: 2 });
  wash2(x, [[610, 316], [700, 332], [800, 342], [880, 362], [860, 380], [760, 366], [660, 350]], 0.36, { blur: 10, rim: 0, seed: 3 });
  wash2(x, [[330, 430], [420, 440], [470, 480], [400, 516], [326, 498]], 0.36, { blur: 12, rim: 0, seed: 4 });
  // the eye stays bare paper
  erase(x, [[524, 376], [556, 344], [612, 342], [648, 372], [600, 394], [552, 392]], 2);
  // mane: dry flame-flicks sweeping back from the crown and the jaw
  [[[320, 352], [240, 300], [130, 300], [30, 350]], [[306, 392], [210, 372], [100, 396], [14, 462]], [[300, 432], [210, 442], [112, 492], [44, 580]], [[318, 478], [246, 520], [172, 590], [136, 680]], [[340, 318], [262, 246], [160, 220], [60, 236]], [[296, 410], [180, 420], [80, 432], [4, 420]], [[350, 510], [300, 570], [250, 650], [240, 730]]]
    .forEach((p, i) => brush(x, p, { w0: 34, w: 38 - i * 2, w1: 2, dry: 0.82, seed: 20 + i, taperIn: 0.04, taperOut: 0.8 }));
  // antlers
  brush(x, [[432, 292], [384, 204], [304, 124], [204, 74], [118, 62]], { w0: 34, w: 25, w1: 3, dry: 0.42, seed: 31, taperOut: 0.6 });
  brush(x, [[306, 126], [272, 66], [228, 22]], { w0: 15, w: 14, w1: 2, dry: 0.5, seed: 32, taperOut: 0.7 });
  brush(x, [[214, 78], [170, 44], [120, 26]], { w0: 12, w: 11, w1: 2, dry: 0.5, seed: 35, taperOut: 0.7 });
  brush(x, [[474, 284], [452, 192], [402, 102], [332, 42]], { w0: 34, w: 24, w1: 3, dry: 0.4, seed: 33, taperOut: 0.6 });
  brush(x, [[420, 134], [446, 84], [486, 52]], { w0: 14, w: 13, w1: 2, dry: 0.5, seed: 34, taperOut: 0.7 });
  // ear fin
  brush(x, [[404, 334], [362, 280], [322, 244]], { w0: 10, w: 30, w1: 3, dry: 0.5, seed: 36, taperOut: 0.6 });
  // crown → brow → snout ridge → nose: the one heavy, loaded stroke
  brush(x, [[284, 404], [318, 332], [420, 286], [520, 270], [598, 310], [690, 330], [780, 338], [860, 352], [926, 392]], { w0: 30, w: 50, w1: 24, dry: 0.1, seed: 41, taperOut: 0.2 });
  // bulb of the nose with a hooked nostril
  brush(x, [[924, 390], [952, 424], [928, 458], [888, 454], [878, 434]], { w0: 22, w: 26, w1: 6, dry: 0.12, seed: 42, taperOut: 0.45 });
  brush(x, [[906, 408], [916, 424], [902, 432]], { w0: 6, w: 12, w1: 3, dry: 0.1, seed: 48 });
  // upper lip: a wavy line back to a curled mouth corner
  brush(x, [[888, 454], [820, 472], [740, 458], [660, 472], [580, 462], [500, 480], [442, 502], [418, 484]], { w0: 10, w: 22, w1: 7, dry: 0.25, seed: 43 });
  // jawline / cheek
  brush(x, [[440, 502], [382, 524], [322, 502], [290, 452]], { w0: 10, w: 30, w1: 10, dry: 0.3, seed: 44 });
  // heavy upper lid, thin lower lid
  brush(x, [[516, 378], [552, 340], [612, 336], [654, 372]], { w0: 10, w: 30, w1: 5, dry: 0.05, seed: 45, taperOut: 0.45 });
  brush(x, [[530, 384], [586, 400], [646, 380]], { w0: 3, w: 9, w1: 2, dry: 0.3, seed: 49 });
  // brow tufts
  [[[544, 306], [510, 262], [468, 226]], [[504, 314], [462, 286], [424, 250]], [[584, 302], [570, 256], [542, 216]]].forEach((p, i) => brush(x, p, { w0: 22, w: 20, w1: 2, dry: 0.55, seed: 50 + i, taperIn: 0.05, taperOut: 0.8 }));
  // snout wrinkles and cheek spikes
  [[[690, 372], [712, 380], [734, 386]], [[722, 402], [748, 410], [772, 414]], [[792, 374], [812, 380], [832, 386]], [[360, 440], [392, 452], [420, 458]]].forEach((p, i) => brush(x, p, { w0: 3, w: 10, w1: 2, dry: 0.5, seed: 55 + i }));
  [[[352, 520], [316, 560], [296, 610]], [[400, 524], [384, 566], [382, 612]]].forEach((p, i) => brush(x, p, { w0: 18, w: 16, w1: 2, dry: 0.6, seed: 58 + i, taperOut: 0.8 }));
  // splatter
  const r = rng(909); x.fillStyle = 'rgb(230,230,230)'; for (let i = 0; i < 22; i++) { x.beginPath(); x.arc(60 + r() * 260, 120 + r() * 520, 1.5 + r() * 5, 0, TAU); x.fill(); }
  return x;
}
// Lower jaw, hinge at (70, 70) in a 640×400 canvas, pointing +x; beard flicks under the chin.
function paintJaw() {
  const x = cv(640, 400); x.fillStyle = '#000'; x.fillRect(0, 0, 640, 400);
  wash2(x, [[56, 62], [200, 94], [340, 110], [470, 108], [546, 90], [574, 100], [556, 132], [472, 162], [330, 174], [160, 152], [60, 96]], 0.24, { blur: 5, rim: 0.14, seed: 6 });
  brush(x, [[50, 64], [200, 94], [340, 110], [470, 108], [546, 90], [578, 96]], { w0: 14, w: 24, w1: 10, dry: 0.2, seed: 61, taperOut: 0.25 });
  brush(x, [[578, 96], [560, 132], [474, 162], [330, 174], [160, 152], [58, 98]], { w0: 10, w: 30, w1: 8, dry: 0.3, seed: 62 });
  [[[430, 166], [410, 240], [352, 318], [282, 376]], [[366, 172], [334, 240], [266, 298], [196, 336]], [[482, 152], [486, 222], [456, 300], [416, 366]], [[300, 172], [250, 220], [184, 256]], [[520, 136], [540, 200], [530, 270]]]
    .forEach((p, i) => brush(x, p, { w0: 24, w: 24 - i * 3, w1: 2, dry: 0.78, seed: 70 + i, taperIn: 0.05, taperOut: 0.8 }));
  return x;
}
// debug: both head pieces as black ink on paper
export function debugHead() {
  const o = cv(1024, 768), h = paintHead(), j = paintJaw(); o.fillStyle = '#efe6d2'; o.fillRect(0, 0, 1024, 768);
  const put = (src, dx, dy) => { const w = src.canvas.width, hh = src.canvas.height, d = src.getImageData(0, 0, w, hh), t = cv(w, hh), im = t.createImageData(w, hh); for (let i = 0; i < w * hh; i++) { const v = d.data[i * 4] / 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 10 + (1 - Math.min(1, v * 1.4)) * 70 * (v < 0.7 ? 1 : 0); im.data[i * 4 + 3] = Math.min(255, v * 330); } t.putImageData(im, 0, 0); o.drawImage(t.canvas, dx, dy); };
  put(j, 430 - 70, 478 - 70 + 8); put(h, 0, 0);
  o.fillStyle = '#fff'; o.beginPath(); o.ellipse(EYE[0] + 4, EYE[1] + 2, 52, 22, -0.08, 0, TAU); o.fill(); o.fillStyle = '#111'; o.beginPath(); o.ellipse(EYE[0] + 8, EYE[1] + 2, 8, 20, 0, 0, TAU); o.fill();
  return o.canvas.toDataURL('image/png');
}
if (typeof window !== 'undefined') window.DBG = { ...(window.DBG || {}), head: debugHead };

// A clawed foot: three hooked talons from a short shin. 384×384, attaches at the top centre.
function paintFoot() {
  const x = cv(384, 384); x.fillStyle = '#000'; x.fillRect(0, 0, 384, 384);
  brush(x, [[192, 10], [200, 90], [180, 170]], { w0: 40, w: 44, w1: 26, dry: 0.3, seed: 81, taperOut: 0.3 });
  [[[180, 160], [120, 220], [70, 300], [60, 360]], [[186, 170], [190, 250], [200, 320], [230, 370]], [[196, 164], [260, 210], [320, 270], [350, 340]]].forEach((p, i) => brush(x, p, { w0: 26, w: 22, w1: 2, dry: 0.45, seed: 85 + i, taperOut: 0.7 }));
  return x;
}
// Body strip: heavy ink along the back, grey wash flank with dark scale arcs, pale plated belly.
// (V = 0 is the back.) Dry-brushed along its length so the paper shows through.
function bodyStrip() {
  const w = 2048, h = 256, x = cv(w, h), r = rng(77); x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  const band = (y0, y1, v) => { x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, y0 * h, w, (y1 - y0) * h); };
  band(0.07, 0.24, 250); band(0.24, 0.64, 196); band(0.64, 0.9, 128); band(0.9, 0.945, 230);
  // soften the band joins
  const g = x.createLinearGradient(0, 0.2 * h, 0, 0.3 * h); g.addColorStop(0, 'rgba(246,246,246,1)'); g.addColorStop(1, 'rgba(246,246,246,0)'); x.fillStyle = g; x.fillRect(0, 0.2 * h, w, 0.1 * h);
  // scales: staggered rows of dark arcs with a paler centre (wet-on-wet volume)
  x.lineCap = 'round';
  for (let row = 0; row < 4; row++) for (let i = 0; i < 64; i++) {
    const cx = i * 32 + (row % 2) * 16 + (r() - 0.5) * 4, cy = (0.26 + row * 0.095) * h;
    x.fillStyle = 'rgb(128,128,128)'; x.beginPath(); x.arc(cx, cy + 4, 11, 0, Math.PI); x.fill();
    x.strokeStyle = `rgb(${225 + Math.round(r() * 25)},0,0)`; x.strokeStyle = 'rgb(252,252,252)'; x.lineWidth = 5.5 - row * 0.6; x.beginPath(); x.arc(cx, cy, 15, 0.08 * Math.PI, 0.92 * Math.PI); x.stroke();
  }
  // belly plates
  x.strokeStyle = 'rgb(205,205,205)'; x.lineWidth = 4.5; for (let i = 0; i < 82; i++) { const px = i * 25 + (r() - 0.5) * 4; x.beginPath(); x.moveTo(px, 0.66 * h); x.quadraticCurveTo(px + 11, 0.78 * h, px - 2, 0.9 * h); x.stroke(); }
  // flying white: long dry streaks, mostly on the flank and belly
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
  for (let i = 0; i < 300; i++) { const py = (r() < 0.25 ? 0.08 + r() * 0.12 : 0.3 + r() * 0.62) * h, px = r() * w, len = 50 + r() * 320; x.globalAlpha = 0.25 + r() * 0.55; x.fillRect(px, py, len, 1.2 + r() * 2.6); if (px + len > w) x.fillRect(px - w, py, len, 1.2 + r() * 2.6); }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  const im = x.getImageData(0, 0, w, h).data, out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { const i = (y * w + xx) * 4, v = y / h, a = im[i + 3] / 255, d = im[i] * a, edge = Math.abs(v - 0.505) / 0.44; out[i] = d; out[i + 1] = 255 * (1 - smooth(0.75, 1, edge) * 0.5); out[i + 2] = 255 * smooth(0.8, 0.98, edge) * 0.5; out[i + 3] = 255 * (1 - smooth(0.95, 1.12, edge)) * 0.7; }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// An ink card: a quad drawn with the stroke shader (so it shares wet/dry/fade state with the strokes).
function inkCard(tex, w, h, pivot, seed) {
  const g = new THREE.PlaneGeometry(w, h); g.translate(w / 2 - pivot[0] * w, h / 2 - (1 - pivot[1]) * h, 0);
  const uv = g.attributes.uv, aU = new Float32Array(uv.count), aS = new Float32Array(uv.count);
  for (let i = 0; i < uv.count; i++) { aU[i] = uv.getX(i); aS[i] = uv.getY(i) * 2 - 1; }
  g.setAttribute('aU', new THREE.BufferAttribute(aU, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(aS, 1));
  const m = strokeMaterial({ map: tex, seed, halo: 0.35 }); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

export function makeDragon({ scale = 1 } = {}) {
  const D = { group: new THREE.Group() }, S0 = scale, g = D.group; let S = scale;
  const NB = 150;
  // body
  const bodyMat = strokeMaterial({ map: bodyStrip(), seed: 5, halo: 0.25 }); bodyMat.uniforms.uU1.value = 1;
  const body = new Ribbon(NB, bodyMat); body.mesh.renderOrder = 10; g.add(body.mesh);
  // head pieces (billboarded as one group)
  const head = new THREE.Group(); head.renderOrder = 12; g.add(head);
  const HW = 3.9 * S, HH = HW * 0.75;
  const skull = inkCard(inkTex(paintHead()), HW, HH, [300 / 1024, 450 / 768], 11); skull.renderOrder = 13; head.add(skull);
  // (sub-groups share the head's renderOrder: three sorts by the nearest Group's order first)
  const jawPivot = new THREE.Group(); jawPivot.renderOrder = 12; jawPivot.position.set((430 - 300) / 1024 * HW, -(478 - 450) / 768 * HH, 0.002); head.add(jawPivot);
  const jaw = inkCard(inkTex(paintJaw()), HW * 0.625, HW * 0.625 * 0.625, [70 / 640, 70 / 400], 12); jaw.renderOrder = 12; jawPivot.add(jaw);
  // eye: a white almond with a slit pupil, glows on demand (unlit)
  const eye = new THREE.Group(); eye.renderOrder = 12; eye.position.set((EYE[0] + 4 - 300) / 1024 * HW, -(EYE[1] + 2 - 450) / 768 * HH, 0.01); eye.rotation.z = 0.08;
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.2), transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  const ew = new THREE.Mesh(new THREE.CircleGeometry(1, 28), eyeM); ew.scale.set(52 / 1024 * HW, 22 / 1024 * HW, 1); ew.renderOrder = 14; eye.add(ew);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ color: '#050505', transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); pupil.scale.set(8 / 1024 * HW, 20 / 1024 * HW, 1); pupil.position.set(4 / 1024 * HW, 0, 0.002); pupil.renderOrder = 15; eye.add(pupil);
  head.add(eye);
  // the seal: Clawd's own print, pressed onto the brow (appears when the stamp lands)
  const sealG = new THREE.Group(); sealG.renderOrder = 12; const sealM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.08, 0.04), transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  { const u = 0.085 * S0, bx = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * u, h * u), sealM); m.position.set(x * u, y * u, 0); m.renderOrder = 17; sealG.add(m); };
    bx(8, 6, 0, 1); bx(12, 2, 0, 1); for (const lx of [-3.5, -1.5, 1.5, 3.5]) bx(1, 2, lx, -3);
    const em = new THREE.MeshBasicMaterial({ color: '#d8d2c6', transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }); for (const ex of [-2.5, 2.5]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(u, u), em); e.position.set(ex * u, 2.5 * u, 0.001); e.renderOrder = 18; sealG.add(e); } D.sealEyeMat = em; }
  sealG.position.set((432 - 300) / 1024 * HW, -(392 - 450) / 768 * HH, 0.012); sealG.rotation.z = 0.2; sealG.visible = false; head.add(sealG); D.sealMark = sealG; D.sealMat = sealM;
  // teeth: white wedges along the upper lip and jaw
  const toothM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.22, 1.15), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const tooth = (px, py, s, down, parent, ox, oy, sc) => { const sh = new THREE.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(0.5, 0); sh.lineTo(0.12, down ? -1.5 : 1.5); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), toothM); m.scale.setScalar(s * S * 0.1); m.position.set((px - ox) * sc, -(py - oy) * sc, 0.006); m.renderOrder = 14; parent.add(m); };
  [[858, 464, 1.7], [800, 474, 1.0], [745, 464, 1.2], [690, 470, 0.9], [630, 470, 1.0], [570, 468, 0.8], [515, 480, 0.7]].forEach(([px, py, s]) => tooth(px, py, s, true, head, 300, 450, HW / 1024));
  [[520, 92, 1.5], [450, 104, 0.9], [385, 106, 1.0], [315, 102, 0.8], [245, 96, 0.8]].forEach(([px, py, s]) => tooth(px, py, s, false, jawPivot, 70, 70, HW * 0.625 / 640));
  // whiskers: two long thin strokes from the snout
  const whisk = [0, 1].map(i => { const m = strokeMaterial({ map: strip('whisk' + i, { seed: 90 + i, dry: 0.25, taper: 0.7, body: 0.5 }), seed: 30 + i, halo: 0.2 }); const rb = new Ribbon(40, m); rb.mesh.renderOrder = 13; g.add(rb.mesh); return rb; });
  // dorsal flicks: small strokes along the spine (one buffer of quads)
  const NF = 46, fPos = new Float32Array(NF * 4 * 3), fU = new Float32Array(NF * 4), fS = new Float32Array(NF * 4), fIdx = [];
  for (let i = 0; i < NF; i++) { const a = i * 4; fU.set([0, 0, 1, 1], a); fS.set([-1, 1, -1, 1], a); fIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const fGeo = new THREE.BufferGeometry(); fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3)); fGeo.setAttribute('aU', new THREE.BufferAttribute(fU, 1)); fGeo.setAttribute('aSide', new THREE.BufferAttribute(fS, 1)); fGeo.setIndex(fIdx);
  const flickMat = strokeMaterial({ map: strip('flick', { seed: 15, dry: 0.75, taper: 0.8, body: 0.7 }), seed: 21, halo: 0.25 });
  const flicks = new THREE.Mesh(fGeo, flickMat); flicks.frustumCulled = false; flicks.renderOrder = 9; g.add(flicks);
  // feet
  const footTex = inkTex(paintFoot());
  const feet = [0.2, 0.2, 0.52, 0.52].map((s, i) => { const f = inkCard(footTex, 1.15 * S, 1.15 * S, [0.5, 0.03], 40 + i); f.renderOrder = i % 2 ? 8 : 11; g.add(f); return { f, s, side: i % 2 ? -1 : 1 }; });

  const mats = [bodyMat, skull.material, jaw.material, flickMat, ...whisk.map(w => w.mesh.material), ...feet.map(f => f.f.material)];
  D.mats = mats; D.eyeMat = eyeM; D.toothMat = toothM; D.head = head;
  const width = s => S * (0.95 + 0.75 * Math.sin(Math.PI * Math.pow(clamp(s * 1.02), 0.55)) * (1 - 0.3 * s)) * (1 - smooth(0.6, 1, s) * 0.9);
  const P = new Float32Array((NB + 1) * 3), tmp = new THREE.Vector3(), tA = new THREE.Vector3(), tB = new THREE.Vector3(), vr = new THREE.Vector3(), vu = new THREE.Vector3(), vf = new THREE.Vector3();
  D.len = 0;
  // o: { headAt(τ) → [x,y,z], lag (s of path the body spans), reveal 0..1, seal: time the seal landed (or null),
  //      jaw 0..1, eye 0..2 glow, wet 0..1, fade 0..1, flat: z plane to flatten onto (with flatK 0..1) }
  D.update = (t, camera, o) => {
    const lag = o.lag ?? 2.4, seal = o.seal ?? null, wav = o.wave ?? 1, size = o.size ?? 1; S = S0 * size;
    const te = s => (seal === null ? t : Math.min(t, seal + 0.15 + s * 1.5));
    for (let i = 0; i <= NB; i++) {
      const s = i / NB, tt = te(s), c = o.headAt(tt - s * lag), a = o.headAt(tt - s * lag - 0.02);
      // undulation perpendicular to travel, growing toward the tail
      tA.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); const sp = tA.length(); if (sp > 1e-6) tA.multiplyScalar(1 / sp); else tA.set(1, 0, 0);
      tB.set(0, 1, 0).addScaledVector(tA, -tA.y).normalize();                           // "up" perpendicular to travel
      const amp = S * wav * (0.12 + 0.55 * s) * smooth(0, 0.08, s), ph = s * 2.6 * TAU - tt * 2.4;
      P[i * 3] = c[0] + tB.x * Math.sin(ph) * amp; P[i * 3 + 1] = c[1] + tB.y * Math.sin(ph) * amp + Math.sin(ph * 0.5 + 1.3) * amp * 0.3; P[i * 3 + 2] = c[2] + tB.z * Math.sin(ph) * amp + Math.cos(ph * 0.7) * amp * 0.5;
      if (o.flatK) { P[i * 3 + 2] = lerp(P[i * 3 + 2], o.flat, clamp(o.flatK * 2 - s)); }
    }
    const pt = u => { const x = clamp(u) * NB, i = Math.min(NB - 1, Math.floor(x)), f = x - i; return [lerp(P[i * 3], P[i * 3 + 3], f), lerp(P[i * 3 + 1], P[i * 3 + 4], f), lerp(P[i * 3 + 2], P[i * 3 + 5], f)]; };
    D.point = pt;
    body.set(pt, width, camera);
    // which ribbon side is the back (up)? keep the scales on top
    const bp = body.pos, sy = bp[4 * 6 + 4] - bp[4 * 6 + 1]; bodyMat.uniforms.uFlip.value = sy >= 0 ? 0 : 1;
    const sgn = sy >= 0 ? 1 : -1;
    // texture scroll so scales keep their size along the body
    bodyMat.uniforms.uU0.value = 0; bodyMat.uniforms.uU1.value = 2.0;
    // camera basis
    vr.setFromMatrixColumn(camera.matrixWorld, 0); vu.setFromMatrixColumn(camera.matrixWorld, 1); vf.setFromMatrixColumn(camera.matrixWorld, 2);
    // head: billboard, rotated to the travel direction on screen, mirrored so it is never upside down
    const h0 = pt(0), h1 = pt(0.035), dx = (h0[0] - h1[0]) * vr.x + (h0[1] - h1[1]) * vr.y + (h0[2] - h1[2]) * vr.z, dy = (h0[0] - h1[0]) * vu.x + (h0[1] - h1[1]) * vu.y + (h0[2] - h1[2]) * vu.z;
    const facing = o.face ?? (dx >= 0 ? 1 : -1), ang = Math.atan2(dy, Math.abs(dx) + 1e-5) * (o.headTilt ?? 0.8) + (o.headRot || 0);
    head.position.set(h0[0], h0[1], h0[2]); head.quaternion.copy(camera.quaternion); head.rotateZ(facing > 0 ? ang : -ang); head.scale.set(facing * size, size, 1);
    head.translateX(-0.25 * S * facing); D.facing = facing; D.headPos = h0;
    jawPivot.rotation.z = -(0.08 + (o.jaw || 0) * 0.62);
    eyeM.color.setRGB(1.3 + (o.eye || 0) * 3, 1.25 + (o.eye || 0) * 2.2, 1.1 + (o.eye || 0) * 0.6);
    // snout point in world space for the whiskers
    head.updateMatrixWorld(true); tmp.set((905 - 300) / 1024 * HW, -(446 - 450) / 768 * HH, 0).applyMatrix4(head.matrixWorld);
    const sn = [tmp.x, tmp.y, tmp.z], back = [h1[0] - h0[0], h1[1] - h0[1], h1[2] - h0[2]], bl = Math.hypot(...back) || 1;
    whisk.forEach((wb, i) => {
      const k = i ? 1 : -1, L = 3.6 * S;
      wb.set(u => { const wv = Math.sin(u * 5 - te(0) * 3.2 + i * 1.7) * 0.32 * u * S + noise(te(0) * 1.3 + i * 9, 3) * 0.25 * u * S;
        return [sn[0] + back[0] / bl * L * u * 0.85 + vu.x * (k * 0.5 * u * S * 1.4 + wv - u * u * 0.6 * S) + vr.x * 0, sn[1] + back[1] / bl * L * u * 0.85 + vu.y * (k * 0.5 * u * S * 1.4 + wv - u * u * 0.6 * S), sn[2] + back[2] / bl * L * u * 0.85 + vu.z * (k * 0.5 * u * S * 1.4 + wv) + 0.02]; }, u => S * (0.2 * (1 - u * 0.7)), camera);
    });
    // dorsal flicks
    for (let i = 0; i < NF; i++) {
      const s = 0.03 + (i / NF) * 0.9, k = Math.round(s * NB), cx = (bp[k * 6] + bp[k * 6 + 3]) / 2, cy = (bp[k * 6 + 1] + bp[k * 6 + 4]) / 2, cz = (bp[k * 6 + 2] + bp[k * 6 + 5]) / 2;
      let sx = (bp[k * 6 + 3] - bp[k * 6]) * sgn, syy = (bp[k * 6 + 4] - bp[k * 6 + 1]) * sgn, sz = (bp[k * 6 + 5] - bp[k * 6 + 2]) * sgn; const sl = Math.hypot(sx, syy, sz) || 1; sx /= sl; syy /= sl; sz /= sl;
      const k2 = Math.min(NB, k + 2), tx = (bp[k2 * 6] + bp[k2 * 6 + 3]) / 2 - cx, ty = (bp[k2 * 6 + 1] + bp[k2 * 6 + 4]) / 2 - cy, tz = (bp[k2 * 6 + 2] + bp[k2 * 6 + 5]) / 2 - cz, tl = Math.hypot(tx, ty, tz) || 1;
      const w2 = width(s) * 0.5, flick = (0.5 + 0.5 * Math.sin(i * 2.4)) * 0.45 + 0.6, len = S * flick * (1.5 - s * 0.95) * (1 + 0.14 * Math.sin(te(s) * 5 + i)), fw = S * 0.5 * (1 - s * 0.45);
      const dxx = sx * 0.6 + tx / tl * 0.85, dyy = syy * 0.6 + ty / tl * 0.85, dzz = sz * 0.6 + tz / tl * 0.85, dl = Math.hypot(dxx, dyy, dzz) || 1;
      const bx = cx + sx * w2 * 0.82, by = cy + syy * w2 * 0.82, bz = cz + sz * w2 * 0.82, ex = bx + dxx / dl * len, ey = by + dyy / dl * len, ez = bz + dzz / dl * len;
      const px = tx / tl * fw * 0.5, py = ty / tl * fw * 0.5, pz = tz / tl * fw * 0.5, a = i * 12;
      fPos[a] = bx - px; fPos[a + 1] = by - py; fPos[a + 2] = bz - pz; fPos[a + 3] = bx + px; fPos[a + 4] = by + py; fPos[a + 5] = bz + pz;
      fPos[a + 6] = ex - px * 0.2; fPos[a + 7] = ey - py * 0.2; fPos[a + 8] = ez - pz * 0.2; fPos[a + 9] = ex + px * 0.2; fPos[a + 10] = ey + py * 0.2; fPos[a + 11] = ez + pz * 0.2;
    }
    fGeo.attributes.position.needsUpdate = true;
    // feet hang from the belly side and paddle
    feet.forEach(({ f, s, side }, i) => {
      const k = Math.round(s * NB), cx = (bp[k * 6] + bp[k * 6 + 3]) / 2, cy = (bp[k * 6 + 1] + bp[k * 6 + 4]) / 2, cz = (bp[k * 6 + 2] + bp[k * 6 + 5]) / 2;
      const sx = (bp[k * 6 + 3] - bp[k * 6]) * sgn, syy = (bp[k * 6 + 4] - bp[k * 6 + 1]) * sgn, sz = (bp[k * 6 + 5] - bp[k * 6 + 2]) * sgn, sl = Math.hypot(sx, syy, sz) || 1, w2 = width(s) * 0.36;
      f.position.set(cx - sx / sl * w2 + vf.x * side * 0.05, cy - syy / sl * w2, cz - sz / sl * w2 + vf.z * side * 0.05);
      // the shin points away from the back (belly side), seen on screen, and paddles
      const bx = -sx / sl, by2 = -syy / sl, bz = -sz / sl, ax = bx * vr.x + by2 * vr.y + bz * vr.z, ay = bx * vu.x + by2 * vu.y + bz * vu.z;
      f.quaternion.copy(camera.quaternion); f.rotateZ(Math.atan2(ay, ax) + Math.PI / 2 + Math.sin(te(s) * 3 + i * 1.6) * 0.3 + side * 0.35 * D.facing);
      f.scale.set(side * D.facing * size, size, 1);
    });
    // shared state
    const reveal = o.reveal ?? 1, dryU = seal === null ? -1 : clamp((t - seal - 0.15) / 1.5);
    // wash: diluted by the wave. silver: after dark the dried painting shows pale against the night, like chalk on indigo
    const wash = o.wash ?? 0, sv = o.silver ?? 0;
    for (const m of mats) { m.uniforms.uTime.value = t; m.uniforms.uWet.value = o.wet ?? 1; m.uniforms.uFade.value = o.fade ?? 0; m.uniforms.uDry.value = o.dry ?? 0; m.uniforms.uCol.value.setRGB(lerp(lerp(0.004, 0.2, wash), 0.86, sv), lerp(lerp(0.004, 0.22, wash), 0.9, sv), lerp(lerp(0.006, 0.3, wash), 1.1, sv)); m.uniforms.uPale.value.setRGB(lerp(lerp(0.36, 0.62, wash), 0.3, sv), lerp(lerp(0.36, 0.68, wash), 0.36, sv), lerp(lerp(0.37, 0.8, wash), 0.7, sv)); }
    D.sealMark.visible = !!o.sealShown; D.sealMat.opacity = o.sealShown ?? 0; D.sealEyeMat.opacity = o.sealShown ?? 0;
    bodyMat.uniforms.uReveal.value = reveal <= 0 ? 0 : 1; bodyMat.uniforms.uTail.value = 1 - reveal; bodyMat.uniforms.uDryU.value = dryU;
    flickMat.uniforms.uDry.value = Math.max(o.dry ?? 0, seal === null ? 0 : clamp((t - seal - 0.6) / 1.2));
    [skull.material, jaw.material, ...whisk.map(w => w.mesh.material)].forEach(m => (m.uniforms.uDry.value = Math.max(o.dry ?? 0, seal === null ? 0 : clamp((t - seal) / 0.35))));
    feet.forEach(({ f, s }) => { f.material.uniforms.uDry.value = Math.max(o.dry ?? 0, seal === null ? 0 : clamp((t - seal - 0.15 - s * 1.5) / 0.4)); f.visible = reveal > s + 0.05; });
    flicks.visible = reveal > 0.3; head.visible = reveal > 0.01; whisk.forEach(w => (w.mesh.visible = reveal > 0.05));
    const eyeA = clamp(reveal * 6) * (1 - (o.fade ?? 0)); eyeM.opacity = eyeA; toothM.opacity = eyeA; pupil.material.opacity = eyeA;
    g.visible = o.visible !== false && reveal > 0;
  };
  return D;
}
