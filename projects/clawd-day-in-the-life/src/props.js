// Set dressing: the small stuff that makes a room look lived in.
import * as THREE from 'three';
import { box, cyl, ball, group, mat, glow, panel, sign, rng, FONT, rr, C } from './kit.js';
import { T, strokes, dotFade, shade } from './tex.js';

const BOOKS = [0xe86a7a, 0x4fb3a6, 0xffd166, 0x6f8fd8, 0xb69ae0, 0xe07a48, 0x86c96a, 0xf5a9b8, 0x3a3f58];

// a row of books standing on a shelf (along +X from x)
export function books(parent, x, y, z, n, seed = 1, o = {}) {
  const R = rng(seed);
  let cx = x;
  for (let i = 0; i < n; i++) {
    const w = 0.035 + R() * 0.04, h = (o.h ?? 0.24) * (0.75 + R() * 0.35);
    const b = box(parent, w, h, o.d ?? 0.18, BOOKS[Math.floor(R() * BOOKS.length)], cx + w / 2, y + h / 2, z, { r: 0.006 });
    if (R() < 0.15) { b.rotation.z = -0.25; b.position.x += 0.03; cx += 0.04; }
    cx += w + 0.004;
  }
  return cx;
}
// framed picture; `draw` paints the art. Faces +Z.
export function frame(parent, x, y, z, w, h, draw, o = {}) {
  const g = group(parent, x, y, z);
  box(g, w + 0.08, h + 0.08, 0.035, o.frame ?? 0x2a2233, 0, 0, 0, { r: 0.008, cast: false });
  panel(g, w, h, Math.round((o.px ?? 360) * Math.max(1, w / h)), draw, 0, 0, 0.02, { glow: o.glow });
  if (o.ry) g.rotation.y = o.ry;
  if (o.rz) g.rotation.z = o.rz;
  return g;
}
// comic-poster art helpers
export const art = {
  burst: (bg, fg, text, sub) => (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 0.45); g.fillStyle = fg;
    for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * 0.08, -h); g.lineTo(w * 0.08, -h); g.fill(); }
    g.restore();
    dotFade(g, 0, h * 0.5, w, h * 0.5, 'rgba(20,10,40,0.35)', { cell: 9, dir: 'up' });
    g.font = `${h * 0.26}px Bangers`; g.textAlign = 'center'; g.lineJoin = 'round';
    g.strokeStyle = '#150d1f'; g.lineWidth = h * 0.05; g.strokeText(text, w / 2, h * 0.55); g.fillStyle = '#fff'; g.fillText(text, w / 2, h * 0.55);
    if (sub) { g.font = `700 ${h * 0.1}px ${FONT}`; g.fillStyle = '#150d1f'; g.fillText(sub, w / 2, h * 0.86); }
  },
  skyline: (top, bottom, bld) => (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,240,200,0.9)'; g.beginPath(); g.arc(w * 0.7, h * 0.62, h * 0.16, 0, 7); g.fill();
    const R = rng(4);
    for (const [col, base, amp] of [[shade(bld, 0.16), 0.52, 0.2], [bld, 0.64, 0.24]]) {
      g.fillStyle = col;
      for (let x = 0; x < w; ) { const bw = w * (0.05 + R() * 0.08), bh = h * (base - R() * amp); g.fillRect(x, bh, bw + 1, h); x += bw; }
    }
    g.fillStyle = '#ffe9a8';
    for (let i = 0; i < 60; i++) g.fillRect(R() * w, h * (0.6 + R() * 0.4), 3, 4);
    dotFade(g, 0, 0, w, h * 0.5, 'rgba(60,30,120,0.3)', { cell: 8, dir: 'down' });
  },
  note: (bg, lines, col = '#2a2233') => (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = col; g.font = `700 ${h / (lines.length + 1.4)}px ${FONT}`; g.textAlign = 'center';
    lines.forEach((s, i) => g.fillText(s, w / 2, (h * (i + 1.15)) / (lines.length + 0.6)));
  },
};
// wall clock showing a fixed time (hours as decimal)
export function clock(parent, x, y, z, r, hour, o = {}) {
  const g = group(parent, x, y, z);
  cyl(g, r, r, 0.05, o.rim ?? 0x2a2233, 0, 0, 0, { seg: 24 }).rotation.x = Math.PI / 2;
  cyl(g, r * 0.88, r * 0.88, 0.052, 0xfffaf0, 0, 0, 0.002, { seg: 24, cast: false }).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) box(g, r * 0.05, r * 0.14, 0.01, 0x2a2233, Math.sin((i / 12) * 6.283) * r * 0.74, Math.cos((i / 12) * 6.283) * r * 0.74, 0.03, { r: 0, cast: false }).rotation.z = -(i / 12) * 6.283;
  const hand = (len, ang, wd, col) => { const p = group(g, 0, 0, 0.035); p.rotation.z = -ang; box(p, wd, len, 0.012, col, 0, len / 2, 0, { r: 0, cast: false }); };
  hand(r * 0.48, ((hour % 12) / 12) * 6.283, r * 0.08, 0x2a2233);
  hand(r * 0.72, (hour % 1) * 6.283, r * 0.05, 0xe5564e);
  return g;
}
// hanging pendant lamp (cord from y up to the ceiling at yTop)
export function pendant(parent, x, y, z, yTop, col = 0xffd166, o = {}) {
  const g = group(parent, x, y, z);
  box(g, 0.015, yTop - y, 0.015, 0x2a2233, 0, (yTop - y) / 2, 0, { r: 0, cast: false });
  cyl(g, 0.05, o.r ?? 0.22, o.h ?? 0.16, col, 0, -0.02, 0, { seg: 18, cast: false });
  const bulb = ball(g, 0.06, mat(0xfff4dc, { emissive: 0xffe2a0, ei: o.ei ?? 1.6 }), 0, -0.1, 0, { cast: false });
  return { g, bulb };
}
// a slanted shaft of light: a flat, additive wedge — graphic, not volumetric
export function shaft(parent, x, y, z, w, len, col = 0xffe9a0, o = {}) {
  const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o.opacity ?? 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const geo = new THREE.PlaneGeometry(w, len);
  geo.translate(0, -len / 2, 0);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(o.rx ?? 0.9, o.ry ?? 0, o.rz ?? 0.35);
  parent.add(mesh);
  return mesh;
}
// potted cactus / succulent
export function cactus(parent, x, y, z, s = 1) {
  const g = group(parent, x, y, z);
  cyl(g, 0.09 * s, 0.07 * s, 0.12 * s, 0xf2b8c6, 0, 0.06 * s, 0, { seg: 12 });
  box(g, 0.07 * s, 0.22 * s, 0.07 * s, 0x5aa86a, 0, 0.22 * s, 0, { r: 0.03 * s });
  box(g, 0.05 * s, 0.1 * s, 0.05 * s, 0x6fbf73, 0.07 * s, 0.24 * s, 0, { r: 0.02 * s });
  ball(g, 0.02 * s, 0xff6ab0, 0, 0.35 * s, 0);
  return g;
}
// string of fairy lights between two points
export function fairy(parent, a, b, n = 12, sag = 0.2, cols = [0xffd166, 0xff6ab0, 0x5fe8d8, 0xb69ae0]) {
  const bulbs = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u];
    const c = cols[i % cols.length];
    bulbs.push(ball(parent, 0.03, mat(c, { emissive: c, ei: 1.8 }), p[0], p[1], p[2], { cast: false }));
    if (i < n) {
      const u2 = (i + 1) / n;
      const q = [a[0] + (b[0] - a[0]) * u2, a[1] + (b[1] - a[1]) * u2 - Math.sin(u2 * Math.PI) * sag, a[2] + (b[2] - a[2]) * u2];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const w = box(parent, len, 0.008, 0.008, 0x2a2233, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { r: 0, cast: false });
      w.rotation.z = Math.atan2(q[1] - p[1], q[0] - p[0]);
      w.rotation.y = -Math.atan2(q[2] - p[2], q[0] - p[0]);
    }
  }
  return bulbs;
}
// patterned round rug texture
export function rugTex(a, b, c2) {
  return T(512, 512, (g, W, H) => {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let r = 250, i = 0; r > 20; r -= 38, i++) { g.fillStyle = [a, b, c2][i % 3]; g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(W / 2 + Math.cos((i / 24) * 6.283) * 230, H / 2 + Math.sin((i / 24) * 6.283) * 230, 8, 0, 7); g.fill(); }
    strokes(g, W, H, a, rng(3), { n: 80, amp: 0.1 });
  });
}
// LED rack: a dark cabinet with rows of blinking lights (returns the LED material list to animate)
export function rack(parent, x, y, z, w, h, d, seed = 1) {
  const R = rng(seed);
  const g = group(parent, x, y, z);
  box(g, w, h, d, 0x22243c, 0, h / 2, 0, { r: 0.03 });
  const leds = [];
  const rows = Math.floor(h / 0.16);
  for (let j = 1; j < rows; j++) {
    box(g, w * 0.9, 0.015, 0.01, 0x3a3f60, 0, j * 0.16, d / 2 + 0.004, { r: 0, cast: false });
    for (let i = 0; i < 4; i++) if (R() < 0.6) {
      const c = [0x5fe8d8, 0xff6ab0, 0xffd166, 0x7dffb0][Math.floor(R() * 4)];
      const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 });
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.012), m);
      l.position.set(-w * 0.36 + i * w * 0.1, j * 0.16 + 0.07, d / 2 + 0.006);
      g.add(l);
      leds.push({ m, ph: R() * 6, sp: 2 + R() * 9 });
    }
  }
  return { g, leds };
}
export { BOOKS };
