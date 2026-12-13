// Wooden toy-block stairs (積み木) and the popsicle-stick bridge.
// Each block is a big-bevel beech cube: four painted faces with a raised frame and an embossed
// hiragana, number or animal, paint worn off the edges back to bare wood, and natural end grain
// on the top and bottom. All 42 blocks share one atlas texture and are merged into one mesh.
import * as THREE from 'three';
import { Cel } from '../cel.js';
import { rbox, mergeGeometries, canvas, rr, JP, extrude, rrect } from './util.js';
import { rng } from '../kit.js';

const CELL = 256, GRID = 8;
const PAINTS = [
  { paint: '#e45a4b', ink: '#fff1dc' }, // tomato
  { paint: '#f2bd45', ink: '#d4473a' }, // mustard
  { paint: '#4f91d4', ink: '#fff1dc' }, // cobalt
  { paint: '#6cba70', ink: '#fff6e4' }, // leaf
  { paint: '#f4ead4', ink: '#4a82c4' }, // cream
  { paint: '#ec94b3', ink: '#fff4e6' }, // pink
];
const SYMS = ['あ', '1', 'fish', 'い', '2', 'cat', 'う', '3', 'bird', 'か', '4', 'crab', 'き', '5', 'え', '6', 'く', 'お', 'さ'];
const PER = 9; // symbols per colour in the atlas

function shade(hex, k) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * (k < 1 ? 1.08 : 0.9)), Math.min(1, Math.max(0, hsl.l * k)));
  return '#' + c.getHexString();
}

// ---- animal glyphs: fill = feature colour, punch = paint colour (null on the emboss passes) ----
function fish(g, cx, cy, s, fill, punch) {
  g.fillStyle = fill;
  g.beginPath(); g.ellipse(cx - 0.06 * s, cy, 0.36 * s, 0.22 * s, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(cx + 0.24 * s, cy); g.quadraticCurveTo(cx + 0.4 * s, cy - 0.05 * s, cx + 0.5 * s, cy - 0.22 * s);
  g.quadraticCurveTo(cx + 0.44 * s, cy, cx + 0.5 * s, cy + 0.22 * s); g.quadraticCurveTo(cx + 0.4 * s, cy + 0.05 * s, cx + 0.24 * s, cy); g.fill();
  g.beginPath(); g.moveTo(cx - 0.12 * s, cy - 0.2 * s); g.quadraticCurveTo(cx, cy - 0.36 * s, cx + 0.12 * s, cy - 0.18 * s); g.fill();
  if (punch) {
    g.fillStyle = punch;
    g.beginPath(); g.arc(cx - 0.26 * s, cy - 0.05 * s, 0.045 * s, 0, Math.PI * 2); g.fill();
    g.strokeStyle = punch; g.lineWidth = 0.035 * s; g.lineCap = 'round';
    g.beginPath(); g.arc(cx - 0.12 * s, cy, 0.14 * s, -0.9, 0.9); g.stroke();
  }
}
function cat(g, cx, cy, s, fill, punch) {
  g.fillStyle = fill;
  g.beginPath(); g.ellipse(cx, cy + 0.06 * s, 0.34 * s, 0.29 * s, 0, 0, Math.PI * 2); g.fill();
  for (const k of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + k * 0.3 * s, cy - 0.06 * s); g.lineTo(cx + k * 0.3 * s, cy - 0.38 * s); g.lineTo(cx + k * 0.08 * s, cy - 0.2 * s); g.closePath(); g.fill();
  }
  g.strokeStyle = fill; g.lineWidth = 0.035 * s; g.lineCap = 'round';
  for (const k of [-1, 1]) for (const a of [-0.12, 0.08]) { g.beginPath(); g.moveTo(cx + k * 0.22 * s, cy + 0.12 * s); g.lineTo(cx + k * 0.48 * s, cy + (0.1 + a) * s); g.stroke(); }
  if (punch) {
    g.fillStyle = punch;
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(cx + k * 0.13 * s, cy + 0.0 * s, 0.045 * s, 0.07 * s, 0, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.moveTo(cx - 0.04 * s, cy + 0.1 * s); g.lineTo(cx + 0.04 * s, cy + 0.1 * s); g.lineTo(cx, cy + 0.15 * s); g.closePath(); g.fill();
  }
}
function bird(g, cx, cy, s, fill, punch) {
  g.fillStyle = fill;
  g.beginPath(); g.ellipse(cx + 0.06 * s, cy + 0.1 * s, 0.32 * s, 0.26 * s, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx - 0.16 * s, cy - 0.14 * s, 0.19 * s, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(cx - 0.33 * s, cy - 0.18 * s); g.lineTo(cx - 0.48 * s, cy - 0.11 * s); g.lineTo(cx - 0.33 * s, cy - 0.06 * s); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(cx + 0.34 * s, cy + 0.02 * s); g.lineTo(cx + 0.5 * s, cy - 0.12 * s); g.lineTo(cx + 0.42 * s, cy + 0.14 * s); g.closePath(); g.fill();
  g.strokeStyle = fill; g.lineWidth = 0.04 * s; g.lineCap = 'round';
  for (const k of [-0.06, 0.12]) { g.beginPath(); g.moveTo(cx + k * s, cy + 0.34 * s); g.lineTo(cx + k * s, cy + 0.44 * s); g.stroke(); }
  if (punch) {
    g.fillStyle = punch;
    g.beginPath(); g.arc(cx - 0.2 * s, cy - 0.17 * s, 0.04 * s, 0, Math.PI * 2); g.fill();
    g.strokeStyle = punch; g.lineWidth = 0.035 * s;
    g.beginPath(); g.arc(cx + 0.1 * s, cy + 0.02 * s, 0.15 * s, 0.3, 2.4); g.stroke();
  }
}
function crab(g, cx, cy, s, fill, punch) {
  g.fillStyle = fill; g.strokeStyle = fill; g.lineCap = 'round';
  g.beginPath(); g.ellipse(cx, cy + 0.1 * s, 0.3 * s, 0.2 * s, 0, 0, Math.PI * 2); g.fill();
  g.lineWidth = 0.05 * s;
  for (const k of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + k * 0.08 * s, cy - 0.05 * s); g.lineTo(cx + k * 0.1 * s, cy - 0.2 * s); g.stroke();
    g.beginPath(); g.arc(cx + k * 0.1 * s, cy - 0.24 * s, 0.065 * s, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(cx + k * 0.24 * s, cy + 0.0 * s); g.lineTo(cx + k * 0.36 * s, cy - 0.12 * s); g.stroke();
    g.beginPath(); g.arc(cx + k * 0.4 * s, cy - 0.2 * s, 0.11 * s, 0, Math.PI * 2); g.fill();
    for (const j of [0, 1, 2]) { g.beginPath(); g.moveTo(cx + k * 0.24 * s, cy + (0.16 + j * 0.06) * s); g.lineTo(cx + k * 0.42 * s, cy + (0.24 + j * 0.09) * s); g.stroke(); }
  }
  if (punch) {
    g.fillStyle = punch;
    for (const k of [-1, 1]) {
      g.beginPath(); g.moveTo(cx + k * 0.4 * s, cy - 0.2 * s); g.lineTo(cx + k * 0.52 * s, cy - 0.3 * s); g.lineTo(cx + k * 0.52 * s, cy - 0.16 * s); g.closePath(); g.fill();
      g.beginPath(); g.arc(cx + k * 0.1 * s, cy - 0.24 * s, 0.025 * s, 0, Math.PI * 2); g.fill();
    }
    g.lineWidth = 0.03 * s; g.strokeStyle = punch;
    g.beginPath(); g.arc(cx, cy + 0.06 * s, 0.1 * s, 0.4, Math.PI - 0.4); g.stroke();
  }
}
const ANIMALS = { fish, cat, bird, crab };

function glyph(g, sym, cx, cy, fill, punch) {
  if (ANIMALS[sym]) { ANIMALS[sym](g, cx, cy, 170, fill, punch); return; }
  g.fillStyle = fill;
  g.font = `800 ${/\d/.test(sym) ? 150 : 140}px ${JP}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(sym, cx, cy + 8);
}

function paintedCell(g, x0, y0, P, sym, R) {
  const S = CELL, wood = '#e6c697';
  g.fillStyle = wood; g.fillRect(x0, y0, S, S);
  // paint
  g.fillStyle = P.paint; rr(g, x0 + 3, y0 + 3, S - 6, S - 6, 14); g.fill();
  // raised frame: a thin groove then a lit bevel
  const dark = shade(P.paint, 0.8), lite = shade(P.paint, 1.14);
  g.lineWidth = 6;
  g.strokeStyle = dark; rr(g, x0 + 33, y0 + 34, S - 64, S - 64, 18); g.stroke();
  g.strokeStyle = lite; rr(g, x0 + 30, y0 + 30, S - 64, S - 64, 18); g.stroke();
  g.strokeStyle = P.paint; g.lineWidth = 4; rr(g, x0 + 31.5, y0 + 32, S - 64, S - 64, 18); g.stroke();
  // embossed glyph: shadow, highlight, then the ink
  const cx = x0 + S / 2, cy = y0 + S / 2 + 2;
  glyph(g, sym, cx + 5, cy + 6, dark, null);
  glyph(g, sym, cx - 3, cy - 3, lite, null);
  glyph(g, sym, cx, cy, P.ink, P.paint);
  // worn paint along the bevels (the outer ~9% of the face) and at the corners
  const chip = (x, y, r) => {
    g.fillStyle = shade(P.paint, 0.72);
    g.beginPath();
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, rr2 = r * (0.65 + R() * 0.55); g.lineTo(x + Math.cos(a) * rr2 + 1, y + Math.sin(a) * rr2 + 1.5); }
    g.closePath(); g.fill();
    g.fillStyle = wood;
    g.beginPath();
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, rr2 = r * (0.6 + R() * 0.5); g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    g.closePath(); g.fill();
  };
  for (let k = 0; k < 4; k++) if (R() < 0.55) chip(x0 + (k & 1 ? S - 8 : 8), y0 + (k & 2 ? S - 8 : 8), 10 + R() * 12);
  for (let k = 0; k < 4; k++) {
    if (R() < 0.5) continue;
    const t = 0.2 + R() * 0.6, side = Math.floor(R() * 4);
    const x = side === 0 ? x0 + 6 : side === 1 ? x0 + S - 6 : x0 + S * t;
    const y = side === 2 ? y0 + 6 : side === 3 ? y0 + S - 6 : y0 + S * t;
    chip(x, y, 5 + R() * 8);
  }
}

function endGrainCell(g, x0, y0, seed) {
  const S = CELL, R = rng(seed);
  g.save();
  g.beginPath(); g.rect(x0, y0, S, S); g.clip();
  g.fillStyle = '#e2c18f'; g.fillRect(x0, y0, S, S);
  // growth rings around a pith that sits off the block
  const px = x0 + S * (-0.35 + R() * 1.7), py = y0 + S * (R() < 0.5 ? -0.5 - R() * 0.6 : 1.5 + R() * 0.6);
  for (let r = 18; r < 900; r += 9 + R() * 7) {
    g.strokeStyle = `rgba(160, 104, 52, ${0.16 + R() * 0.2})`;
    g.lineWidth = 2 + R() * 3;
    g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.stroke();
  }
  // medullary rays
  g.strokeStyle = 'rgba(255, 236, 200, 0.35)'; g.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    const a = Math.atan2(y0 + S / 2 - py, x0 + S / 2 - px) + (R() - 0.5) * 0.5;
    const r0 = Math.hypot(x0 + S / 2 - px, y0 + S / 2 - py) - 120 + R() * 200;
    g.beginPath(); g.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0); g.lineTo(px + Math.cos(a) * (r0 + 30 + R() * 30), py + Math.sin(a) * (r0 + 30 + R() * 30)); g.stroke();
  }
  // darker, slightly crushed end-grain bevel
  const gr = g.createLinearGradient(x0, 0, x0 + 24, 0);
  for (const [a, b] of [[0, 1], [1, 0]]) {
    const gg = g.createLinearGradient(a ? x0 + S : x0, 0, a ? x0 + S - 22 : x0 + 22, 0);
    gg.addColorStop(0, 'rgba(150,100,50,0.35)'); gg.addColorStop(1, 'rgba(150,100,50,0)');
    g.fillStyle = gg; g.fillRect(x0, y0, S, S);
    const gv = g.createLinearGradient(0, a ? y0 + S : y0, 0, a ? y0 + S - 22 : y0 + 22);
    gv.addColorStop(0, 'rgba(150,100,50,0.35)'); gv.addColorStop(1, 'rgba(150,100,50,0)');
    g.fillStyle = gv; g.fillRect(x0, y0, S, S);
  }
  void gr;
  g.restore();
}

function atlas() {
  const R = rng(77);
  return canvas(CELL * GRID, CELL * GRID, (g) => {
    let n = 0;
    PAINTS.forEach((P, ci) => {
      for (let k = 0; k < PER; k++) {
        const sym = SYMS[(ci * 4 + k * 2 + (k > 4 ? 1 : 0)) % SYMS.length];
        paintedCell(g, (n % GRID) * CELL, Math.floor(n / GRID) * CELL, P, sym, R);
        n++;
      }
    });
    for (let k = 0; k < 6; k++, n++) endGrainCell(g, (n % GRID) * CELL, Math.floor(n / GRID) * CELL, 300 + k * 17);
  });
}
const cellUV = (n) => [n % GRID, Math.floor(n / GRID)];

// remap one face (vertex range) of a non-indexed rounded box into atlas cell n, rotated q quarter turns
function mapFace(uv, f, per, n, q = 0) {
  const [cx, cy] = cellUV(n);
  const ins = 4 / CELL;
  for (let i = f * per; i < (f + 1) * per; i++) {
    let u = uv.getX(i), v = uv.getY(i);
    for (let r = 0; r < q; r++) { const t = u; u = 1 - v; v = t; }
    uv.setXY(i, (cx + ins + u * (1 - 2 * ins)) / GRID, 1 - (cy + 1 - ins - v * (1 - 2 * ins)) / GRID);
  }
}

export function buildBlocks(root, POS) {
  const tex = atlas();
  const mat = Cel(0xffffff, { map: tex, spec: 0.3, specSize: 0.035, rim: 0.7, half: 0.07, texAmt: 0.025 });
  const base = rbox(0.488, 0.5, 0.488, 0.06, 4);
  const per = base.attributes.position.count / 6;
  const R = rng(11);
  const geos = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let n = 0;
  for (let k = 0; k < 6; k++) {
    const z = POS.stairs.z0 - 0.25 - k * 0.5;
    for (let h = 0; h <= k; h++) for (const dx of [-0.25, 0.25]) {
      const ci = (n * 7 + k) % PAINTS.length;
      const g = base.clone();
      const uv = g.attributes.uv;
      const s0 = Math.floor(R() * PER);
      [0, 1, 4, 5].forEach((f, j) => mapFace(uv, f, per, ci * PER + ((s0 + j * 2) % PER)));
      mapFace(uv, 2, per, PAINTS.length * PER + Math.floor(R() * 6), Math.floor(R() * 4));
      mapFace(uv, 3, per, PAINTS.length * PER + Math.floor(R() * 6));
      uv.needsUpdate = true;
      e.set(0, (R() - 0.5) * 0.07, 0);
      p.set(POS.stairs.x + dx + (R() - 0.5) * 0.012, 0.25 + h * 0.5, z + (R() - 0.5) * 0.012);
      g.applyMatrix4(m4.compose(p, q.setFromEuler(e), one));
      geos.push(g);
      n++;
    }
  }
  const merged = mergeGeometries(geos);
  const m = new THREE.Mesh(merged, mat);
  m.castShadow = true; m.receiveShadow = true; m.userData.line = 0.8;
  root.add(m);

  // ---- popsicle-stick bridge from the upper shelf to the shaver deck: two sticks, one a winner ----
  const stickTex = (win) => canvas(128, 640, (g, w, h) => {
    g.fillStyle = '#efd8aa'; g.fillRect(0, 0, w, h);
    const R2 = rng(win ? 5 : 9);
    for (let i = 0; i < 26; i++) {
      const x = R2() * w, a = 0.2 + R2() * 0.25;
      g.strokeStyle = `rgba(176, 128, 72, ${a})`; g.lineWidth = 0.8 + R2() * 1.6;
      g.beginPath();
      for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * 0.012 + i) * 3 + Math.sin(y * 0.05 + i * 2) * 0.8, y);
      g.stroke();
    }
    if (win) {
      g.save(); g.translate(w / 2, h * 0.5); g.rotate(-Math.PI / 2);
      g.fillStyle = 'rgba(176, 52, 40, 0.82)'; g.font = `800 44px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('あたり', 0, 2);
      g.strokeStyle = 'rgba(176, 52, 40, 0.7)'; g.lineWidth = 3; rr(g, -88, -30, 176, 60, 12); g.stroke();
      g.restore();
    }
  });
  const sideM = Cel(0xe3c58f, { tex: 'wood', texAmt: 0.05, texScale: 6, rim: 0.5 });
  [[-0.142, 0.03, false], [0.142, -0.04, true]].forEach(([dx, rot, win]) => {
    const t = stickTex(win);
    t.repeat.set(1 / 0.27, 1 / 1.42); t.offset.set(0.5, 0.5);
    const topM = Cel(0xffffff, { map: t, rim: 0.5, half: 0.06, spec: 0.12, specSize: 0.03 });
    const geo = extrude(rrect(0.27, 1.42, 0.134), 0.08, 0.022, 3, 16);
    const s = new THREE.Mesh(geo, [topM, sideM]);
    s.rotation.set(-Math.PI / 2, 0, rot);
    s.position.set(5.4 + dx, 3.04, -1.15 + (win ? 0.04 : -0.03));
    s.castShadow = s.receiveShadow = true; s.userData.line = 0.8;
    root.add(s);
  });
  return m;
}
