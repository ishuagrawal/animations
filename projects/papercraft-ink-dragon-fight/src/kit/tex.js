// Painted-paper textures, generated once at load from fixed seeds (canvas 2D → THREE textures).
// Style target: clean printed shapes, soft gradients, hand-wobbled line work, faint paper mottling.
import * as THREE from 'three';
import { rng, lerp, clamp, noise2, fbm2, TAU } from '../core.js';

// ---------- colour helpers ----------
export const hex = h => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const C = h => (typeof h !== 'string' ? h : h[0] === '#' ? hex(h) : h.match(/[\d.]+/g).slice(0, 3).map(Number));
export const shade = (c, k) => (k >= 0 ? mixc(C(c), [255, 255, 255], k) : mixc(C(c), [0, 0, 0], -k));
export function hsl(c) {
  const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
export function fromHsl(h, s, l) {
  h = ((h % 1) + 1) % 1; s = clamp(s); l = clamp(l);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
// shift hue/sat/light: tone('#f08a78', {h:.02, s:-.1, l:.05})
export const tone = (c, { h = 0, s = 0, l = 0 } = {}) => { const [H, S, L] = hsl(C(c)); return fromHsl(H + h, S + s, L + l); };

// ---------- canvas helpers ----------
export function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.lineJoin = 'round'; x.lineCap = 'round'; return x; }
export function grad(x, x0, y0, x1, y1, stops) { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, c, a]) => g.addColorStop(p, css(C(c), a ?? 1))); return g; }
export function rgrad(x, cx, cy, r0, r1, stops) { const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach(([p, c, a]) => g.addColorStop(p, css(C(c), a ?? 1))); return g; }
export function rrect(x, px, py, w, h, r) { x.beginPath(); x.roundRect(px, py, w, h, r); }

const noiseTiles = new Map();
// small tileable grey noise tile (cached) used for mottling/grain via patterns
function noiseTile(size, seed, soft) {
  const k = size + ':' + seed + ':' + soft;
  if (noiseTiles.has(k)) return noiseTiles.get(k);
  const x = cv(size, size), im = x.createImageData(size, size), r = rng(seed);
  for (let i = 0; i < size * size; i++) { const v = soft ? 128 + (r() + r() + r() - 1.5) * 110 : r() * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0);
  noiseTiles.set(k, x.canvas);
  return x.canvas;
}
// Soft large-scale tonal variation (hand-painted unevenness). scale = pixels per noise cell.
export function mottle(x, w, h, { amt = 0.1, scale = 90, seed = 1, mode = 'soft-light' } = {}) {
  const n = Math.max(2, Math.round(w / scale)), m = Math.max(2, Math.round(h / scale));
  const tc = cv(n, m), im = tc.createImageData(n, m), r = rng(seed * 131 + n);
  for (let i = 0; i < n * m; i++) { const v = 128 + (r() + r() + r() - 1.5) * 120; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  tc.putImageData(im, 0, 0);
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = mode; x.globalAlpha = amt; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  const p = x.createPattern(tc.canvas, 'repeat'); p.setTransform(new DOMMatrix().scale(w / n, h / m));
  x.fillStyle = p; x.fillRect(0, 0, w, h); x.restore();
}
// Fine paper tooth
export function grain(x, w, h, { amt = 0.06, seed = 7, size = 1 } = {}) {
  const t = noiseTile(128, seed, false);
  x.save(); x.globalCompositeOperation = 'overlay'; x.globalAlpha = amt; x.imageSmoothingEnabled = size > 1;
  const p = x.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(size)); x.fillStyle = p; x.fillRect(0, 0, w, h); x.restore();
}
// hand-wobbled polyline through points
export function wline(x, pts, r, wob = 1.2, close = false) {
  x.beginPath();
  pts.forEach(([px, py], i) => { const qx = px + (r() - 0.5) * wob * 2, qy = py + (r() - 0.5) * wob * 2; i ? x.lineTo(qx, qy) : x.moveTo(qx, qy); });
  if (close) x.closePath();
}

// ---------- texture wrapping ----------
let ANISO = 16;
export const setAniso = a => { ANISO = a; };
export function tex(canvas, { repeat = null, srgb = true, wrap = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(canvas.canvas || canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = ANISO; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}

// ---------- surface painters (opaque, tileable where it matters) ----------

// Painted stonework: coursed blocks of uneven width laid in flat gouache tones with thin, hand-wobbled ink joints
// and long soft brush drags across the wall. (Same options as before, so every wall picks it up.)
export function brick({ w = 1024, h = 1024, base = '#f1d48b', line = '#d6ab5a', hi = '#f8e6ae', lo = '#e3bd6c', rows = 9, cols = 5, seed = 3, topDark = 0.05, botDark = 0.12 } = {}) {
  const x = cv(w, h), r = rng(seed * 7 + 1), B = C(base), L = C(line);
  x.fillStyle = css(B); x.fillRect(0, 0, w, h);
  const bh = h / rows;
  for (let j = 0; j < rows; j++) {
    let px = -r() * (w / cols);
    while (px < w) {
      const bw = (w / cols) * (0.55 + r() * 0.9), pick = r(), tone = pick < 0.18 ? C(hi) : pick < 0.4 ? C(lo) : pick < 0.47 ? mixc(B, L, 0.5) : B;
      for (const dx of [0, -w, w]) { x.fillStyle = css(mixc(tone, B, r() * 0.5)); x.fillRect(px + dx, j * bh, bw + 1, bh + 1); }
      // vertical joint
      for (const dx of [0, -w, w]) { x.strokeStyle = css(shade(L, -0.12), 0.75); x.lineWidth = 2.2 + r() * 1.6; x.beginPath(); x.moveTo(px + dx + (r() - 0.5) * 3, j * bh + 2); x.lineTo(px + dx + (r() - 0.5) * 3, (j + 1) * bh - 2); x.stroke(); }
      // a chipped corner now and then
      if (r() < 0.12) { x.fillStyle = css(C(hi), 0.7); x.beginPath(); x.moveTo(px + 4, j * bh + 3); x.lineTo(px + 26 + r() * 20, j * bh + 3); x.lineTo(px + 4, j * bh + 18 + r() * 14); x.closePath(); x.fill(); }
      px += bw;
    }
    // course line, wobbled
    x.strokeStyle = css(shade(L, -0.12), 0.8); x.lineWidth = 2.6; x.beginPath();
    for (let k = 0; k <= 16; k++) { const X = (k / 16) * w, Y = j * bh + (k === 0 || k === 16 ? 0 : (r() - 0.5) * 3.5); k ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke();
    x.strokeStyle = css(C(hi), 0.4); x.lineWidth = 2; x.beginPath(); x.moveTo(0, j * bh + 4); x.lineTo(w, j * bh + 4); x.stroke();
  }
  // long brush drags
  x.filter = 'blur(6px)';
  for (let i = 0; i < 14; i++) { const py = r() * h, c = r() < 0.5 ? C(hi) : shade(L, -0.1); x.strokeStyle = css(c, 0.16 + r() * 0.12); x.lineWidth = 14 + r() * 40; x.beginPath(); x.moveTo(-20, py); x.bezierCurveTo(w * 0.3, py + (r() - 0.5) * 60, w * 0.7, py + (r() - 0.5) * 60, w + 20, py); x.stroke(); }
  x.filter = 'none';
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, '#000000', topDark], [0.18, '#000000', 0], [0.7, '#000000', 0], [1, '#4a2a10', botDark]]); x.fillRect(0, 0, w, h);
  mottle(x, w, h, { amt: 0.16, scale: 220, seed: seed + 9 }); grain(x, w, h, { amt: 0.06 });
  return x;
}

// One roof tile card (a fish-scale): glazed colour, darker where the row above covers it, a pale worn lip.
export function tile({ w = 128, h = 192, base = '#34508f', seed = 5 } = {}) {
  const x = cv(w, h), r = rng(seed), B = C(base);
  x.fillStyle = css(B); x.fillRect(0, 0, w, h);
  x.filter = 'blur(4px)';
  for (let i = 0; i < 5; i++) { const px = r() * w, ww = 8 + r() * 22, light = r() < 0.6; x.fillStyle = css(light ? shade(B, 0.22) : shade(B, -0.14), 0.5); x.fillRect(px, -8, ww, h + 16); }
  x.filter = 'none';
  // canvas y grows downward; the tile's lower (exposed) end is at the bottom of the texture
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, shade(B, -0.55), 0.6], [0.35, shade(B, -0.3), 0.12], [0.6, B, 0], [0.92, '#ffffff', 0.05], [1, '#ffffff', 0.34]]); x.fillRect(0, 0, w, h);
  x.fillStyle = rgrad(x, w * 0.5, h * 0.78, 0, w * 0.6, [[0, '#ffffff', 0.16], [1, '#ffffff', 0]]); x.fillRect(0, 0, w, h);
  mottle(x, w, h, { amt: 0.12, scale: 60, seed: seed + 2 }); grain(x, w, h, { amt: 0.05 });
  return x;
}

// A whole house front, painted like a storybook plate: brushed plaster, a stone plinth, a timber frame with grain
// and a lit edge, windows with glass, mullions and sills. Sizes in metres. Returns { albedo, glow } canvases; `glow`
// holds only the window light (for the emissive map, switched on at dusk).
//   wins: [{ x, y, w, h, round }]  (x = centre from the wall's centre, y = sill height)   gable: extra height of a
//   triangular gable above the wall (the canvas then covers w × (h + gable))
export function facade({ w = 6, h = 4.6, gable = 0, wall = '#f4e7c5', timber = '#6b4630', wins = [], floors = 1, braces = true, seed = 1, ppm = 150, plinth = 0.5, stone = '#b9ab95' } = {}) {
  const W = Math.round(w * ppm), Ht = Math.round((h + gable) * ppm), x = cv(W, Ht), g = cv(W, Ht), r = rng(seed * 131 + 17), P = C(wall), T = C(timber);
  const X = m => (m + w / 2) * ppm, Y = m => Ht - m * ppm, S = m => m * ppm;
  // plaster
  x.fillStyle = css(P); x.fillRect(0, 0, W, Ht);
  x.filter = 'blur(5px)';
  for (let i = 0; i < 40; i++) { const py = r() * Ht, c = r() < 0.55 ? shade(P, 0.18) : shade(tone(P, { h: 0.01 }), -0.1); x.strokeStyle = css(c, 0.2 + r() * 0.16); x.lineWidth = 10 + r() * 34; x.beginPath(); const x0 = r() * W, len = W * (0.2 + r() * 0.5); x.moveTo(x0, py); x.quadraticCurveTo(x0 + len / 2, py + (r() - 0.5) * 26, x0 + len, py + (r() - 0.5) * 18); x.stroke(); }
  x.filter = 'none';
  x.fillStyle = grad(x, 0, 0, 0, Ht, [[0, '#ffffff', 0.08], [0.5, '#ffffff', 0], [1, '#3a2408', 0.14]]); x.fillRect(0, 0, W, Ht);
  // stone plinth
  let px = -r() * 40;
  while (px < W) { const bw = S(0.34) * (0.7 + r() * 0.9), bh = S(plinth) * (0.82 + r() * 0.2); x.fillStyle = css(shade(tone(C(stone), { h: (r() - 0.5) * 0.03 }), (r() - 0.5) * 0.24)); x.beginPath(); x.roundRect(px + 3, Ht - bh, bw - 5, bh + 6, 12); x.fill(); x.strokeStyle = css(shade(C(stone), -0.45), 0.7); x.lineWidth = 3; x.stroke(); x.strokeStyle = css([255, 255, 255], 0.3); x.lineWidth = 2; x.beginPath(); x.moveTo(px + 12, Ht - bh + 6); x.lineTo(px + bw - 14, Ht - bh + 6); x.stroke(); px += bw; }
  // windows (glass + light)
  for (const wn of wins) {
    const wx = X(wn.x - wn.w / 2), wy = Y(wn.y + wn.h), ww = S(wn.w), wh = S(wn.h), path = c => { c.beginPath(); if (wn.round) c.ellipse(wx + ww / 2, wy + wh / 2, ww / 2, wh / 2, 0, 0, TAU); else c.roundRect(wx, wy, ww, wh, [ww * 0.5 * (wn.arch || 0), ww * 0.5 * (wn.arch || 0), 4, 4]); };
    // frame
    x.save(); x.lineJoin = 'round'; x.strokeStyle = css(shade(T, 0.05)); x.lineWidth = S(0.16); path(x); x.stroke(); x.strokeStyle = css(shade(T, 0.42), 0.8); x.lineWidth = S(0.03); path(x); x.stroke(); x.restore();
    x.save(); path(x); x.clip(); x.fillStyle = grad(x, 0, wy, 0, wy + wh, [[0, '#2f6f8a'], [1, '#17405c']]); x.fillRect(wx, wy, ww, wh);
    x.fillStyle = css([255, 255, 255], 0.2); x.beginPath(); x.moveTo(wx, wy + wh * 0.7); x.lineTo(wx + ww * 0.7, wy); x.lineTo(wx + ww, wy); x.lineTo(wx, wy + wh); x.closePath(); x.fill();
    // a curtain edge
    x.fillStyle = css(C(wn.curtain || '#f6e9c8'), 0.85); x.beginPath(); x.moveTo(wx, wy); x.quadraticCurveTo(wx + ww * 0.34, wy + wh * 0.3, wx + ww * 0.08, wy + wh); x.lineTo(wx, wy + wh); x.closePath(); x.fill();
    x.restore();
    g.save(); path(g); g.clip(); g.fillStyle = grad(g, 0, wy, 0, wy + wh, [[0, '#ffe2a0'], [1, '#ffab52']]); g.fillRect(wx, wy, ww, wh); g.fillStyle = 'rgba(120,60,10,.55)'; g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx + ww * 0.34, wy + wh * 0.3, wx + ww * 0.08, wy + wh); g.lineTo(wx, wy + wh); g.closePath(); g.fill(); g.restore();
    for (const c of [x, g]) { c.strokeStyle = c === x ? css(shade(T, 0.3)) : '#3a2208'; c.lineWidth = S(0.05); c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); if (!wn.round) { c.moveTo(wx, wy + wh * 0.45); c.lineTo(wx + ww, wy + wh * 0.45); } c.stroke(); }
    if (!wn.round) { x.fillStyle = css(shade(T, 0.2)); x.fillRect(wx - S(0.12), wy + wh, ww + S(0.24), S(0.1)); x.fillStyle = css([0, 0, 0], 0.18); x.fillRect(wx - S(0.1), wy + wh + S(0.1), ww + S(0.2), S(0.06)); }
  }
  // timber frame
  const beam = (x0, y0, x1, y1, th) => {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    x.save(); x.translate(x0, y0); x.rotate(a);
    x.fillStyle = css([0, 0, 0], 0.16); x.fillRect(-2, th * 0.3, len + 4, th * 0.55);                 // cast shade under the beam
    x.fillStyle = css(T); x.fillRect(0, -th / 2, len, th);
    for (let k = 0; k < 7; k++) { const gy = -th / 2 + r() * th; x.strokeStyle = css(shade(T, r() < 0.5 ? -0.3 : 0.22), 0.5); x.lineWidth = 1.5 + r() * 2.5; x.beginPath(); x.moveTo(0, gy); x.bezierCurveTo(len * 0.3, gy + (r() - 0.5) * 6, len * 0.7, gy + (r() - 0.5) * 6, len, gy + (r() - 0.5) * 4); x.stroke(); }
    x.fillStyle = css(shade(T, 0.42), 0.75); x.fillRect(0, -th / 2, len, 3); x.fillStyle = css(shade(T, -0.5), 0.6); x.fillRect(0, th / 2 - 3, len, 3);
    x.restore();
  };
  const th = S(0.2), top = Y(h);
  beam(0, top, W, top, th * 1.1); beam(th / 2, Ht, th / 2, top, th); beam(W - th / 2, Ht, W - th / 2, top, th);
  if (floors > 1) { const fy = Y(h / 2 + 0.1); beam(0, fy, W, fy, th); }
  beam(0, Ht - S(plinth), W, Ht - S(plinth), th * 0.8);
  if (braces) { const yb = Y(plinth), k = S(Math.min(1.1, w * 0.2)); beam(th, top + th / 2, th + k, top + k, th * 0.7); beam(W - th, top + th / 2, W - th - k, top + k, th * 0.7); void yb; }
  if (gable > 0) { beam(0, top, W / 2, 0, th); beam(W, top, W / 2, 0, th); beam(W / 2, top, W / 2, th, th * 0.8); }
  mottle(x, W, Ht, { amt: 0.12, scale: 260, seed: seed + 3 }); grain(x, W, Ht, { amt: 0.06 });
  return { albedo: x, glow: g };
}

// Wood planks with painted grain. dir: 'v' planks run vertically.
export function wood({ w = 1024, h = 1024, base = '#b0703a', planks = 6, dir = 'v', seed = 11, gap = '#6a3d1c', contrast = 1, gapW = 5 } = {}) {
  const x = cv(w, h), r = rng(seed), B = C(base);
  if (dir === 'h') { x.translate(w, 0); x.rotate(Math.PI / 2); [w, h] = [h, w]; }
  const pw = w / planks;
  for (let i = 0; i < planks; i++) {
    const tint = shade(tone(B, { h: (r() - 0.5) * 0.015, l: (r() - 0.5) * 0.07 * contrast }), 0);
    x.fillStyle = css(tint); x.fillRect(i * pw, 0, pw + 1, h);
    x.save(); x.beginPath(); x.rect(i * pw, 0, pw, h); x.clip();
    for (let k = 0; k < 9; k++) {
      const gx = i * pw + r() * pw, amp = 4 + r() * 10, ph = r() * TAU, f = 1 + r() * 2;
      x.strokeStyle = css(shade(tint, r() < 0.5 ? -0.16 * contrast : 0.12 * contrast), 0.35 + r() * 0.3); x.lineWidth = 1.5 + r() * 3.5;
      x.beginPath(); for (let y = 0; y <= h; y += 16) { const px = gx + Math.sin(y / h * TAU * f + ph) * amp; y ? x.lineTo(px, y) : x.moveTo(px, y); } x.stroke();
    }
    x.restore();
    x.fillStyle = css(C(gap), 0.85); x.fillRect(i * pw - gapW / 2, 0, gapW, h);
    x.fillStyle = css(shade(tint, 0.25), 0.4); x.fillRect(i * pw + gapW / 2, 0, 3, h);
  }
  mottle(x, w, h, { amt: 0.14, scale: 180, seed: seed + 4 }); grain(x, w, h, { amt: 0.05 });
  return x;
}

// Fan-laid cobbles (the reference's pale plaza): overlapping scallop tiles made of ring bands of stones.
export function cobbleFan({ w = 1024, h = 1024, base = '#d9cddd', hi = '#efe6f1', lo = '#b9a9c4', line = '#a492b3', fans = 4, seed = 21 } = {}) {
  const x = cv(w, h), r = rng(seed);
  x.fillStyle = css(C(line)); x.fillRect(0, 0, w, h);
  const R = w / fans / 2 * 1.06, rowH = R * 0.98, rings = 5;
  const rows = Math.round(h / (rowH / 2)) + 3;
  for (let j = rows; j >= -2; j--) {          // back to front so nearer fans overlap
    const cy = j * rowH / 2 + rowH * 0.5, off = (j & 1) * R;
    for (let i = -1; i <= fans; i++) {
      const cx = i * R * 2 + off;
      x.save(); x.beginPath(); x.arc(cx, cy, R * 1.01, Math.PI, TAU); x.closePath(); x.clip();
      x.fillStyle = css(C(line)); x.fill();
      for (let k = 0; k < rings; k++) {
        const r1 = R * (1 - k / rings), r0 = R * (1 - (k + 1) / rings), n = Math.max(2, Math.round((r1 + r0) / 2 * Math.PI / (R / rings * 1.25)));
        for (let s = 0; s < n; s++) {
          const a0 = Math.PI + (s / n) * Math.PI, a1 = Math.PI + ((s + 1) / n) * Math.PI, pad = 0.035 * R / ((r0 + r1) / 2 + 1);
          const v = r(); const col = v < 0.25 ? C(hi) : v < 0.45 ? C(lo) : C(base);
          x.fillStyle = css(mixc(col, C(base), r() * 0.5));
          x.beginPath(); x.arc(cx, cy, r1 - R * 0.016, a0 + pad, a1 - pad); x.arc(cx, cy, r0 + R * 0.016, a1 - pad, a0 + pad, true); x.closePath(); x.fill();
        }
      }
      x.restore();
    }
  }
  mottle(x, w, h, { amt: 0.14, scale: 260, seed: seed + 1 }); grain(x, w, h, { amt: 0.05 });
  return x;
}

// Irregular outlined flagstones (the reference's harbour paving).
export function flagstone({ w = 1024, h = 1024, base = '#cdbb9c', line = '#8f7d63', hi = '#e2d4b6', lo = '#b6a283', cells = 6, seed = 31 } = {}) {
  const x = cv(w, h), r = rng(seed);
  x.fillStyle = css(C(line)); x.fillRect(0, 0, w, h);
  const cw = w / cells, ch = h / cells, pts = [];
  for (let j = 0; j <= cells; j++) { pts.push([]); for (let i = 0; i <= cells; i++) { const jx = (i % cells === 0 ? 0 : (r() - 0.5)) * cw * 0.5, jy = (j % cells === 0 ? 0 : (r() - 0.5)) * ch * 0.5; pts[j].push([i * cw + jx, j * ch + jy]); } }
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const q = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]];
    const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    const v = r(), col = v < 0.3 ? C(hi) : v < 0.5 ? C(lo) : C(base);
    x.fillStyle = css(mixc(col, C(base), r() * 0.4));
    x.beginPath(); q.forEach((p, k) => { const px = lerp(p[0], cx, 0.07), py = lerp(p[1], cy, 0.07); k ? x.lineTo(px, py) : x.moveTo(px, py); }); x.closePath();
    x.lineJoin = 'round'; x.lineWidth = cw * 0.1; x.strokeStyle = x.fillStyle; x.stroke(); x.fill();
    x.strokeStyle = css(C(hi), 0.5); x.lineWidth = 3; x.beginPath(); x.moveTo(lerp(q[0][0], cx, 0.2), lerp(q[0][1], cy, 0.2)); x.lineTo(lerp(q[1][0], cx, 0.2), lerp(q[1][1], cy, 0.2)); x.stroke();
  }
  mottle(x, w, h, { amt: 0.14, scale: 240, seed: seed + 1 }); grain(x, w, h, { amt: 0.05 });
  return x;
}

// Lawn: saturated green, soft patches, sprinkled blade ticks.
export function grass({ w = 1024, h = 1024, base = '#63c356', seed = 41 } = {}) {
  const x = cv(w, h), r = rng(seed), B = C(base);
  x.fillStyle = css(B); x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const px = r() * w, py = r() * h, rr = 60 + r() * 150, c = r() < 0.5 ? shade(B, 0.14) : tone(B, { h: 0.03, l: -0.06 }); for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { x.fillStyle = rgrad(x, px + dx, py + dy, 0, rr, [[0, c, 0.45], [1, c, 0]]); x.fillRect(px + dx - rr, py + dy - rr, rr * 2, rr * 2); } }
  for (let i = 0; i < 2600; i++) { const px = r() * w, py = r() * h, l = 5 + r() * 9; x.strokeStyle = css(r() < 0.6 ? shade(B, 0.22) : shade(B, -0.18), 0.35 + r() * 0.3); x.lineWidth = 1.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 4, py - l); x.stroke(); }
  grain(x, w, h, { amt: 0.09 });
  return x;
}

// Stylised water: flat saturated blue with lighter painted swirls.
export function water({ w = 1024, h = 1024, base = '#4f86ee', hi = '#7fb1ff', lo = '#3a67cf', seed = 51 } = {}) {
  const x = cv(w, h), r = rng(seed);
  x.fillStyle = css(C(base)); x.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) {
    const px = r() * w, py = r() * h, len = 180 + r() * 320, amp = 14 + r() * 26, th = 10 + r() * 22, c = r() < 0.65 ? C(hi) : C(lo);
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      x.fillStyle = css(c, 0.55 + r() * 0.25); x.beginPath();
      for (let s = 0; s <= 24; s++) { const u = s / 24, X = px + dx + (u - 0.5) * len, Y = py + dy + Math.sin(u * TAU) * amp - Math.sin(u * Math.PI) * th * 0.5; s ? x.lineTo(X, Y) : x.moveTo(X, Y); }
      for (let s = 24; s >= 0; s--) { const u = s / 24, X = px + dx + (u - 0.5) * len, Y = py + dy + Math.sin(u * TAU) * amp + Math.sin(u * Math.PI) * th * 0.5; x.lineTo(X, Y); }
      x.closePath(); x.fill();
    }
  }
  mottle(x, w, h, { amt: 0.1, scale: 260, seed: seed + 1 });
  return x;
}

// Plain painted card: flat colour with a soft gradient and paper tooth (plaster, cream steps, trim, kraft).
export function card({ w = 512, h = 512, base = '#f3e3b3', top = 0.06, bottom = -0.08, seed = 61, streak = 0, mot = 0.14 } = {}) {
  const x = cv(w, h), r = rng(seed), B = C(base);
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, shade(B, top)], [1, shade(B, bottom)]]); x.fillRect(0, 0, w, h);
  for (let i = 0; i < streak; i++) { const py = r() * h; x.strokeStyle = css(shade(B, r() < 0.5 ? 0.18 : -0.14), 0.25); x.lineWidth = 2 + r() * 6; x.beginPath(); x.moveTo(0, py); x.bezierCurveTo(w * 0.3, py + (r() - 0.5) * 30, w * 0.7, py + (r() - 0.5) * 30, w, py); x.stroke(); }
  mottle(x, w, h, { amt: mot, scale: 140, seed: seed + 1 }); grain(x, w, h, { amt: 0.06 });
  return x;
}

// Awning / candy stripes
export function stripes({ w = 512, h = 512, a = '#ffffff', b = '#e8574a', n = 6, seed = 71, vertical = true } = {}) {
  const x = cv(w, h);
  for (let i = 0; i < n; i++) { x.fillStyle = css(C(i % 2 ? b : a)); vertical ? x.fillRect(i * w / n, 0, w / n + 1, h) : x.fillRect(0, i * h / n, w, h / n + 1); }
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, '#000000', 0.1], [0.5, '#000000', 0], [1, '#ffffff', 0.12]]); x.fillRect(0, 0, w, h);
  mottle(x, w, h, { amt: 0.1, scale: 120, seed }); grain(x, w, h, { amt: 0.05 });
  return x;
}

// Tileable paper-fibre normal map (tangent space) for subtle specular breakup on every card.
export function paperNormal({ size = 512, seed = 81, strength = 1.6 } = {}) {
  const hgt = new Float32Array(size * size), r = rng(seed);
  // periodic fbm via tiled value noise lattice
  const lat = (n, s) => { const g = new Float32Array(n * n); const rr = rng(s); for (let i = 0; i < n * n; i++) g[i] = rr(); return (u, v) => { const X = u * n, Y = v * n, xi = Math.floor(X), yi = Math.floor(Y), xf = X - xi, yf = Y - yi, a = xf * xf * (3 - 2 * xf), b = yf * yf * (3 - 2 * yf); const G = (i, j) => g[((j % n + n) % n) * n + ((i % n + n) % n)]; return lerp(lerp(G(xi, yi), G(xi + 1, yi), a), lerp(G(xi, yi + 1), G(xi + 1, yi + 1), a), b); }; };
  const l1 = lat(6, seed), l2 = lat(24, seed + 1), l3 = lat(96, seed + 2), l4 = lat(256, seed + 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size, v = y / size; hgt[y * size + x] = l1(u, v) * 0.9 + l2(u, v) * 0.35 + l3(u, v) * 0.16 + l4(u, v) * 0.1; }
  // a few long fibres
  const c = cv(size, size), im = c.createImageData(size, size);
  const H = (x, y) => hgt[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    im.data[i] = (-dx / l * 0.5 + 0.5) * 255; im.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; im.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0); void r;
  return c;
}
