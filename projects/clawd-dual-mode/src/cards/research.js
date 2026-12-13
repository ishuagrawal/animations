// 03 RESEARCH — calm: a scholar with one good book and a reading lamp. Wild: the glasses flare,
// browser windows cascade open three at a time, towers of books thud down around him, and the
// bibliography unrolls off the desk and across the floor.
import * as THREE from 'three';
import { makeClawd, blinkAt } from '../clawd.js';
import { scholar } from '../costumes.js';
import { look } from '../stage.js';
import { iconTex } from '../icons.js';
import { L, PAL, CUES, SPB } from '../timeline.js';
import { flipFx, lettering, wipeIn, project, sparkle } from '../cardkit.js';
import { box, cyl, ball, cone, torus, tube, lathe, group, panel, M, glow, canvasTex, MONO, ROUND, DISPLAY, kf, seg, kick, pulse, pop, clamp, lerp, easeOut, o5, back, easeIn, smooth, rng, hash, mixCam, shakeCam, uvBox } from '../kit.js';
import { Flock, Puffs } from '../fxkit.js';

const P = PAL.research, Q = CUES.research;

function buildDesk(parent) {
  const g = group(parent);
  box(g, 1.9, 0.05, 0.66, 0xd9b27c, 0, 0.305, 0.6, { kind: 'wood', r: 0.014 });
  box(g, 1.76, 0.07, 0.54, 0xb98a5a, 0, 0.245, 0.6, { kind: 'wood', r: 0.012 });
  for (const sx of [-1, 1]) for (const z of [0.34, 0.86]) box(g, 0.07, 0.24, 0.07, 0xb98a5a, 0.84 * sx, 0.12, z, { kind: 'wood', r: 0.014 });
  return g;
}
function buildLamp(parent, x, z) {
  const g = group(parent, x, 0.33, z);
  lathe(g, [[0, 0], [0.11, 0], [0.115, 0.012], [0.05, 0.03], [0.02, 0.045], [0.016, 0.3], [0, 0.3]], 0xd9a441, 0, 0, 0, { kind: 'gold' });
  tube(g, [[0, 0.3, 0], [0, 0.36, 0], [-0.04, 0.4, 0.02]], 0.014, 0xd9a441, { kind: 'gold', rs: 8 });
  const sh = group(g, -0.05, 0.4, 0.03, [0, 0.35, 0]);
  const shade = cyl(sh, 0.085, 0.085, 0.36, 0x1f7a52, 0, 0, 0, { kind: 'gloss', rot: [0, 0, Math.PI / 2], segs: 28, open: true, th0: -Math.PI / 2, th: Math.PI, mat: { side: THREE.DoubleSide } });
  for (const s of [-1, 1]) cyl(sh, 0.085, 0.085, 0.008, 0x1f7a52, 0.18 * s, 0, 0, { kind: 'gloss', rot: [0, 0, Math.PI / 2], segs: 28, th0: -Math.PI / 2, th: Math.PI });
  const bulb = glow(0xffe9b0, 2.6).clone();
  cyl(sh, 0.022, 0.022, 0.26, bulb, 0, -0.02, 0, { rot: [0, 0, Math.PI / 2], segs: 12, wuv: false, cast: false }).layers.set(2);
  ball(g, 0.012, 0xd9a441, 0.06, 0.25, 0.02, { kind: 'gold' });
  cyl(g, 0.002, 0.002, 0.09, 0xd9a441, 0.06, 0.295, 0.02, { kind: 'gold', segs: 6, wuv: false });
  return { g, bulb };
}
function buildGlobe(parent, x, z) {
  const g = group(parent, x, 0.33, z);
  lathe(g, [[0, 0], [0.08, 0], [0.085, 0.012], [0.03, 0.03], [0.014, 0.05], [0.014, 0.07], [0, 0.07]], 0x5a3a22, 0, 0, 0, { kind: 'wood' });
  torus(g, 0.135, 0.007, 0xd9a441, 0, 0.2, 0, { kind: 'gold', arc: Math.PI * 1.1, rot: [0, 0, -Math.PI / 2 - 0.5] });
  const tex = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#2f6fd0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#7fc27a';
    const R = rng(77);
    for (let i = 0; i < 9; i++) {
      const x0 = R() * w, y0 = 40 + R() * (h - 80);
      c.beginPath();
      for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283, r = 22 + R() * 46; c.lineTo(x0 + Math.cos(a) * r * 1.4, y0 + Math.sin(a) * r * 0.8); }
      c.fill();
    }
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 2;
    for (let y = 32; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    for (let x1 = 0; x1 < w; x1 += 43) { c.beginPath(); c.moveTo(x1, 0); c.lineTo(x1, h); c.stroke(); }
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 36, 24), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 0.5 }));
  m.position.y = 0.2;
  m.rotation.z = 0.4;
  m.castShadow = true;
  g.add(m);
  return { g, ball: m };
}
function drawPages(c, w, h, spread) {
  c.fillStyle = '#fbf5e6';
  c.fillRect(0, 0, w, h);
  const R = rng(40 + spread * 9);
  for (const side of [0, 1]) {
    const x0 = side * (w / 2) + 34, x1 = (side + 1) * (w / 2) - 34;
    let y = 40;
    if (side === (spread % 2)) {
      c.fillStyle = ['#e8a23a', '#4f86e8', '#d7263d'][spread % 3];
      c.globalAlpha = 0.85;
      c.fillRect(x0, y, x1 - x0, 120);
      c.globalAlpha = 1;
      c.fillStyle = '#fbf5e6';
      c.beginPath();
      c.arc((x0 + x1) / 2, y + 60, 36, 0, 7);
      c.fill();
      y += 144;
    } else {
      c.fillStyle = '#2a2440';
      c.fillRect(x0, y, (x1 - x0) * 0.6, 16);
      y += 40;
    }
    c.fillStyle = 'rgba(42,36,64,0.6)';
    for (; y < h - 30; y += 17) {
      let x = x0;
      const end = x1 - (R() > 0.8 ? R() * 80 : 0);
      while (x < end) { const len = 12 + R() * 40; c.fillRect(x, y, Math.min(len, end - x), 5); x += len + 7; }
    }
  }
  const gr = c.createLinearGradient(w / 2 - 40, 0, w / 2 + 40, 0);
  gr.addColorStop(0, 'rgba(90,70,40,0)');
  gr.addColorStop(0.5, 'rgba(90,70,40,0.35)');
  gr.addColorStop(1, 'rgba(90,70,40,0)');
  c.fillStyle = gr;
  c.fillRect(w / 2 - 40, 0, 80, h);
}
function buildBook(parent) {
  const g = group(parent, 0, 0.335, 0.56, [0, 0.0, 0]);
  box(g, 0.84, 0.014, 0.54, 0x7a1f2e, 0, 0.007, 0, { kind: 'leather', r: 0.005 });
  for (const s of [-1, 1]) box(g, 0.39, 0.04, 0.5, 0xf6efdc, 0.2 * s, 0.032, 0, { kind: 'paper', r: 0.012, rot: [0, 0, -0.035 * s] });
  const pages = panel(g, 0.78, 0.49, 780, () => {}, 0, 0.0565, 0, { rot: [-Math.PI / 2, 0, 0], rough: 0.95 });
  pages.receiveShadow = true;
  box(g, 0.022, 0.004, 0.3, 0xd7263d, 0.05, 0.058, 0.2, { kind: 'weave', r: 0.001, rot: [0, 0.15, 0] });
  // the turning leaf, hinged on the spine
  const hinge = group(g, 0, 0.058, 0);
  const lg = new THREE.PlaneGeometry(0.38, 0.48, 8, 1);
  lg.rotateX(-Math.PI / 2);
  lg.translate(0.19, 0, 0);
  const leaf = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0xfbf5e6, side: THREE.DoubleSide, roughness: 0.95 }));
  leaf.castShadow = true;
  hinge.add(leaf);
  const base = lg.attributes.position.array.slice();
  return {
    g, pages, hinge,
    turn(k) {
      hinge.visible = k > 0.001 && k < 0.999;
      hinge.rotation.z = k * Math.PI;
      const p = lg.attributes.position, bend = Math.sin(k * Math.PI) * 0.12;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setY(i, Math.sin((x / 0.38) * Math.PI) * bend); }
      p.needsUpdate = true;
      lg.computeVertexNormals();
    },
  };
}
// six kinds of browser window
function winTex(kind) {
  return canvasTex(360, 240, (c, w, h) => {
    const R = rng(kind * 31 + 2);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e9e6f2';
    c.fillRect(0, 0, w, 40);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(16 + i * 16, 13, 5, 0, 7); c.fill(); });
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(70, 4, 110, 22, [8, 8, 0, 0]);
    c.fill();
    c.fillStyle = '#cfcbe0';
    c.beginPath();
    c.roundRect(186, 6, 80, 18, [8, 8, 0, 0]);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(10, 26, w - 20, 12, 6);
    c.fill();
    const lines = (x0, y0, x1, y1, col = 'rgba(42,36,64,0.5)') => {
      c.fillStyle = col;
      for (let y = y0; y < y1; y += 11) { let x = x0; const end = x1 - (R() > 0.75 ? R() * 60 : 0); while (x < end) { const len = 10 + R() * 34; c.fillRect(x, y, Math.min(len, end - x), 4); x += len + 5; } }
    };
    if (kind === 0) {
      ['#4f86e8', '#d7263d', '#f0b429', '#4f86e8', '#28c840', '#d7263d'].forEach((col, i) => { c.fillStyle = col; c.fillRect(120 + i * 20, 54, 16, 22); });
      c.strokeStyle = '#b9b4d0';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(60, 86, 240, 22, 11);
      c.stroke();
      for (let i = 0; i < 3; i++) { c.fillStyle = '#2952e3'; c.fillRect(30, 124 + i * 38, 150 + R() * 100, 7); lines(30, 137 + i * 38, 320, 150 + i * 38); }
    } else if (kind === 1) {
      c.fillStyle = '#2a2440';
      c.fillRect(22, 54, 190, 14);
      c.fillStyle = '#f0b429';
      c.fillRect(232, 54, 106, 80);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(250, 124); c.lineTo(282, 84); c.lineTo(300, 108); c.lineTo(314, 96); c.lineTo(330, 124);
      c.fill();
      lines(22, 82, 220, 140);
      lines(22, 150, 338, 228);
    } else if (kind === 2) {
      c.fillStyle = '#d7263d';
      c.fillRect(22, 52, 44, 16);
      c.fillStyle = '#2a2440';
      c.fillRect(74, 54, 210, 12);
      lines(22, 82, 172, 228);
      lines(188, 82, 338, 150);
      c.strokeStyle = '#4f86e8';
      c.lineWidth = 3;
      c.strokeRect(188, 160, 150, 64);
      c.beginPath();
      c.moveTo(194, 214); c.lineTo(226, 190); c.lineTo(258, 200); c.lineTo(294, 172); c.lineTo(330, 168);
      c.stroke();
    } else if (kind === 3) {
      c.fillStyle = '#2a2440';
      c.fillRect(22, 54, 150, 12);
      const cols = ['#4f86e8', '#e0218a', '#f0b429', '#28c840', '#8e7cf0', '#ff7a1a', '#4f86e8'];
      for (let i = 0; i < 7; i++) { const bh = 30 + R() * 110; c.fillStyle = cols[i]; c.fillRect(34 + i * 44, 216 - bh, 30, bh); }
      c.fillStyle = '#2a2440';
      c.fillRect(22, 216, 316, 3);
    } else if (kind === 4) {
      c.fillStyle = '#17131f';
      c.fillRect(14, 48, w - 28, 150);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(160, 96); c.lineTo(210, 123); c.lineTo(160, 150);
      c.fill();
      c.fillStyle = '#d7263d';
      c.fillRect(14, 194, 190, 4);
      c.fillStyle = '#2a2440';
      c.fillRect(14, 208, 220, 10);
      lines(14, 224, 300, 236);
    } else {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ['#e0218a', '#4f86e8', '#28c840', '#f0b429'][i];
        c.beginPath();
        c.arc(32, 68 + i * 44, 13, 0, 7);
        c.fill();
        c.fillStyle = '#2a2440';
        c.fillRect(54, 58 + i * 44, 70 + R() * 60, 7);
        lines(54, 71 + i * 44, 330, 90 + i * 44);
      }
    }
  });
}
const BOOK_COLS = [0x8a1f3d, 0x1f5a4a, 0x2b3a8a, 0xd9a441, 0x5a3a8a, 0xc8552b, 0x2a7a8a, 0x3a3a44, 0xb03060];

export function make({ stage }) {
  const root = new THREE.Group();
  const clawd = makeClawd();
  root.add(clawd.root);
  const cos = scholar(clawd);
  buildDesk(root);
  const lamp = buildLamp(root, 0.68, 0.46);
  const globe = buildGlobe(root, -0.7, 0.5);
  const book = buildBook(root);
  let spreadDrawn = -1;
  const setSpread = (n) => { if (n !== spreadDrawn) { spreadDrawn = n; book.pages.userData.tex.userData.redraw((c, w, h) => drawPages(c, w, h, n)); } };
  // a short stack and a mug of pencils for scale
  [[0x2b3a8a, 0.3, 0.05, 0.22], [0xd9a441, 0.26, 0.04, 0.2]].reduce((y, [c, w, h, d], i) => {
    box(root, w, h, d, c, -0.66, 0.33 + y + h / 2, 0.78, { kind: 'leather', r: 0.006, rot: [0, 0.3 - i * 0.4, 0] });
    return y + h;
  }, 0);

  // browser windows
  const texs = [0, 1, 2, 3, 4, 5].map(winTex);
  const mats = texs.map((t) => new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.95, roughness: 0.5 }));
  const frameM = M(0xffffff, 'plastic');
  const wins = [];
  const R = rng(99);
  Q.tabs.forEach((cue, ci) => {
    // a cascade of three from a seeded anchor, keeping clear of Clawd's face
    let ax, ay, az;
    do { ax = (R() * 2 - 1) * 4.3; ay = 0.9 + R() * 2.9; az = -2.6 + R() * 3.4; } while (Math.abs(ax) < 1.25 && ay < 2.0 && az > -1.2);
    for (let k = 0; k < 3; k++) {
      const g = group(root, ax + k * 0.2 * Math.sign(ax || 1), ay - k * 0.14, az + k * 0.14, [(R() - 0.5) * 0.12, -ax * 0.07 + (R() - 0.5) * 0.2, (R() - 0.5) * 0.1]);
      const sc = 0.85 + R() * 0.5;
      box(g, 0.96, 0.66, 0.024, frameM, 0, 0, 0, { r: 0.012, seg: 2 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.613), mats[(ci + k * 2 + Math.floor(R() * 3)) % 6]);
      m.position.z = 0.0135;
      g.add(m);
      g.visible = false;
      wins.push({ g, at: cue + k * 0.07, sc, y: g.position.y, ph: R() * 6 });
    }
  });

  // book towers
  const towers = [[-1.6, 0.4, 8, Q.towers[0]], [1.7, 0.3, 6, Q.towers[0] + 0.5], [-2.7, -0.8, 12, Q.towers[1]], [2.6, -0.7, 10, Q.towers[1] + 0.25], [1.0, -1.7, 14, Q.towers[1] + 0.5], [-0.9, -1.8, 13, Q.towers[1] + 0.75]];
  const books = [];
  const TR = rng(31);
  for (const [ti, [x, z, n, at]] of towers.entries()) {
    let y = 0;
    for (let i = 0; i < n; i++) {
      const w = 0.46 + TR() * 0.16, h = 0.07 + TR() * 0.055, d = 0.33 + TR() * 0.1;
      books.push({ x: x + (TR() - 0.5) * 0.06, z: z + (TR() - 0.5) * 0.06, y: y + h / 2, w, h, d, rot: (TR() - 0.5) * 0.5, at: at + i * (1.4 / n) * 0.45, col: BOOK_COLS[Math.floor(TR() * BOOK_COLS.length)], ti, i });
      y += h;
    }
  }
  const covers = new Flock(root, uvBox(new THREE.BoxGeometry(1, 1, 1)), M(0xffffff, 'plastic', { roughness: 0.6 }), books.length, { color: true });
  const leaves = new Flock(root, new THREE.BoxGeometry(1, 1, 1), M(0xf6efdc, 'matte'), books.length);
  const dust = new Puffs(root, 48, 'dust', 0xffd9ee);

  // the bibliography: one long strip laid along a path from Clawd's hands to the camera
  const path = [[0, 0.56, 0.22], [0, 0.36, 0.33], [0, 0.345, 0.5], [0, 0.345, 0.9], [0.02, 0.2, 0.97], [0.03, 0.012, 1.08], [0.12, 0.012, 2.0], [-0.1, 0.012, 3.0], [0.1, 0.012, 4.2]];
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2);
  const SN = 160, SW = 0.5, total = curve.getLength();
  const sg = new THREE.BufferGeometry();
  {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= SN; i++) {
      const p = curve.getPointAt(i / SN);
      pos.push(p.x - SW / 2, p.y, p.z, p.x + SW / 2, p.y, p.z);
      uv.push(0, (i / SN) * total / 1.0, 1, (i / SN) * total / 1.0);
      if (i < SN) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sg.setIndex(idx);
    sg.computeVertexNormals();
  }
  const stex = canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = '#fffaf0';
    c.fillRect(0, 0, w, h);
    const RR = rng(5);
    for (let i = 0; i < 14; i++) {
      const y = 14 + i * 36;
      c.fillStyle = '#d7263d';
      c.font = `700 17px ${MONO}`;
      c.fillText(`[${String(1 + ((i * 61) % 847)).padStart(3, '0')}]`, 12, y + 12);
      c.fillStyle = 'rgba(42,36,64,0.65)';
      c.fillRect(74, y, 80 + RR() * 90, 6);
      c.fillRect(74, y + 12, 50 + RR() * 110, 5);
    }
  });
  stex.wrapT = THREE.RepeatWrapping;
  const strip = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: stex, side: THREE.DoubleSide, roughness: 0.95 }));
  strip.castShadow = strip.receiveShadow = true;
  root.add(strip);
  const dowel = group(root);
  cyl(dowel, 0.022, 0.022, 0.64, 0x7a4a2a, 0, 0, 0, { kind: 'wood', rot: [0, 0, Math.PI / 2], segs: 14, wuv: false });
  for (const s of [-1, 1]) ball(dowel, 0.034, 0xd9a441, 0.33 * s, 0, 0, { kind: 'gold' });
  const roll = cyl(root, 0.07, 0.07, SW + 0.02, 0xfffaf0, 0, 0, 0, { kind: 'paper', rot: [0, 0, Math.PI / 2], segs: 20 });

  const calm = look({
    wall: P.calm, wallTop: 0x3f73d6, floor: 0x6397f0, shadowCol: 0x12286a, shadowOp: 0.42, pool: 0.18,
    icon: iconTex('research'), iconPos: [-2.45, 2.0, 3.0], iconAmt: 0.15, iconRot: -0.06, grid: 0.0, dots: 0.1, dotDir: 2.4, patCol: 0xffffff,
    hemi: { sky: 0xffffff, ground: 0x4f86e8 }, rimA: { col: 0xd8e6ff, i: 1.3 }, rimB: { col: 0xfff0c8, i: 0.9 },
    pl: [{ col: 0xffe2a0, i: 1.1, pos: [0.55, 0.62, 0.52], dist: 1.9 }],
  });
  const wild = look({
    wall: P.wild, wallTop: 0xb8126e, floor: 0xea3a9b, shadowCol: 0x4a0630, shadowOp: 0.5, pool: 0.25, spot: [0, 1.3, 3.6, 0.22],
    stripes: 0.35, patCol: 0xea3a9b, dots: 0,
    key: { col: 0xfff4e6, i: 2.3 }, hemi: { sky: 0xffe0f0, ground: 0xe0218a, i: 0.7 },
    rimA: { col: 0xffe14d, i: 2.2, dir: [-5, 2.5, -4] }, rimB: { col: 0xffffff, i: 1.4, dir: [5, 3, -4] }, env: 0.4,
    pl: [{ col: 0xffffff, i: 1.2, pos: [0, 1.6, 1.4], dist: 5 }],
  });
  const CAM = {
    calm0: { p: [0, 1.52, 5.0], t: [0, 0.52, 0.38], fov: 25 },
    calm1: { p: [0, 1.46, 4.55], t: [0, 0.53, 0.38], fov: 25 },
    face: { p: [0.0, 0.95, 2.7], t: [0, 0.68, 0.2], fov: 25 },
    hero: { p: [-1.5, 0.5, 3.0], t: [-0.45, 0.82, 0.0], fov: 33, roll: -0.09 },
    hero2: { p: [-1.3, 0.55, 3.4], t: [-0.45, 0.86, 0.0], fov: 33, roll: -0.06 },
    right: { p: [2.6, 1.2, 5.6], t: [0.2, 1.1, -0.3], fov: 32, roll: 0.05 },
    right2: { p: [2.3, 1.25, 6.1], t: [0.2, 1.15, -0.3], fov: 32, roll: 0.03 },
    wide: { p: [-0.3, 1.5, 6.6], t: [-0.2, 1.25, -0.4], fov: 32, roll: -0.02 },
    wide2: { p: [-0.3, 1.5, 7.1], t: [-0.2, 1.3, -0.4], fov: 32, roll: -0.01 },
    end: { p: [0.5, 1.9, 6.6], t: [0, 0.75, 0.6], fov: 31, roll: 0.03 },
    end2: { p: [0.4, 2.0, 6.9], t: [0, 0.7, 0.8], fov: 31, roll: 0.02 },
  };
  const hv = new THREE.Vector3(), hv2 = new THREE.Vector3();

  return {
    group: root,
    update(lb, env) {
      const t = lb * SPB;
      const F = flipFx(lb, 'research');
      const W = F.wild, since = F.since;
      const beatP = pulse(lb, 5);

      // ---- reading: two page turns
      const turn = Q.turns.reduce((a, s) => Math.max(a, lb >= s - 0.3 && lb < s + 0.3 ? smooth(seg(lb, s - 0.3, s + 0.3)) : 0), 0);
      const nTurn = Q.turns.filter((s) => lb >= s + 0.3).length;
      const mid = Q.turns.some((s) => lb >= s - 0.3 && lb < s + 0.3);
      setSpread(nTurn + (mid ? 1 : 0));
      book.turn(turn);
      globe.ball.rotation.y = t * 0.25;
      cos.cap.tassel.rotation.z = Math.sin(t * (W ? 9 : 2.2)) * (W ? 0.5 : 0.08) + (W ? 0 : kick(lb, Q.push, 4) * 0.3);
      const glint = W ? (lb < L.pose ? 0.92 : 1) : clamp(seg(lb, L.glint, L.glint + 0.15) - seg(lb, L.glint + 0.5, L.glint + 0.8)) * 1 + seg(lb, 7.8, 8);
      cos.specs.setGlint(clamp(glint));

      // ---- Clawd
      let pose;
      const open = W && lb < L.pose ? Q.tabs.reduce((a, c) => Math.max(a, kick(lb, c, 7)), 0) : 0;
      const side = W ? Q.tabs.filter((c) => lb >= c).length % 2 : 0;
      if (!W) {
        const scan = ((lb % 1) * 2 - 1) * 0.55;
        const lift = Q.turns.reduce((a, s) => Math.max(a, lb >= s - 0.45 && lb < s + 0.4 ? Math.sin(seg(lb, s - 0.45, s + 0.4) * Math.PI) : 0), 0);
        const push = kf(lb, [[6.2, 0], [Q.push, 1, easeOut], [7.0, 1], [7.3, 0.2, smooth], [8, 0.2]]);
        const up = lb >= L.stop;
        pose = {
          pitch: lerp(0.12, 0.02, smooth(seg(lb, L.stop, 6.4))) + kick(lb, Q.hmm, 5) * 0.08 * Math.cos((lb - Q.hmm) * 9),
          yaw: 0, sy: 1 + kick(lb, L.glint, 8) * 0.08, crouch: kf(lb, [[7.5, 0], [7.9, 0.45, easeOut], [8, 0.45]]),
          aR: [-0.25 + lift * 0.45 + push * 0.0, 0.85 + lift * 0.5, 0, 1 + lift * 0.5],
          aL: [-0.25 + push * 0.85, 0.85 + push * 0.5, 0, 1],
          look: up ? kf(lb, [[6, [0, -0.7]], [6.3, [0, 0], o5], [8, [0, 0]]]) : [scan, -0.75],
          blink: blinkAt(t, 2.3, 0.5), eye: lb >= Q.hmm && lb < Q.hmm + 0.8 ? 'happy' : 'normal',
          lid: kf(lb, [[L.glint, 0], [L.glint + 0.2, 0.5, o5], [8, 0.5]]), brow: kf(lb, [[L.glint, 0], [L.glint + 0.2, 0.28, o5], [8, 0.28]]),
        };
      } else if (lb < L.pose) {
        pose = {
          yaw: Math.sin(lb * Math.PI * 0.5) * 0.3, pitch: 0.05 + beatP * 0.08, roll: Math.sin(lb * Math.PI) * 0.06,
          sy: 1 - beatP * 0.05 + kick(since, 0, 7) * 0.2, pos: [0, Math.abs(Math.sin(lb * Math.PI)) * 0.04, 0],
          aR: [side ? 0.2 + open * 0.7 : 0.1, side ? 0.9 : 0.4, 0, side ? 1 + open * 0.9 : 1],
          aL: [!side ? 0.2 + open * 0.7 : 0.1, !side ? 0.9 : 0.4, 0, !side ? 1 + open * 0.9 : 1],
          legs: [0, 1, 2, 3].map((i) => Math.sin(lb * Math.PI * 2 + i * 1.6) * 0.14), lid: 0.4, brow: 0.25,
        };
      } else {
        const k = lb - L.pose, up = back(seg(k, 0, 0.3));
        pose = { pitch: -0.06 * up, sy: 1 + kick(k, 0, 6) * 0.14, aR: [0.25 * up, 1.2, 0, 1], aL: [0.25 * up, 1.2, 0, 1], lid: 0.4, brow: 0.2, pos: [0, Math.max(0, Math.sin(seg(k, 0, 0.5) * Math.PI)) * 0.12, 0] };
      }
      clawd.pose(pose);

      // ---- windows
      for (const w of wins) {
        const k = W ? pop(lb, w.at, 0.36, 2.6) : 0;
        w.g.visible = k > 0.001;
        if (!w.g.visible) continue;
        w.g.scale.setScalar(Math.max(0.001, k) * w.sc);
        w.g.position.y = w.y + Math.sin(t * 1.5 + w.ph) * 0.04;
      }
      for (const m of mats) m.emissiveIntensity = 0.92 + beatP * 0.12;
      // ---- towers
      let nb = 0, nd = 0;
      if (W) for (const b of books) {
        const u = lb - b.at;
        if (u < -0.35) continue;
        const fall = u < 0 ? lerp(3.2, 0, easeIn(seg(u, -0.35, 0))) : 0;
        const sq = u >= 0 ? 1 - kick(u, 0, 9) * 0.3 : 1;
        const sway = Math.sin(t * 2.6 + b.ti * 1.7) * 0.012 * b.i * clamp(u);
        covers.set(nb, b.x + sway, b.y * 1 + fall, b.z, 0, b.rot, sway * 0.4, b.w, b.h * sq, b.d);
        covers.color(nb, b.col);
        leaves.set(nb, b.x + sway + Math.cos(b.rot) * 0.012, b.y + fall, b.z - Math.sin(b.rot) * 0.012, 0, b.rot, sway * 0.4, b.w - 0.012, b.h * sq * 0.72, b.d + 0.004);
        nb++;
        if (b.i === 0 && u >= 0 && u < 1.6) for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          dust.set(nd++, b.x + Math.cos(a) * (0.35 + u * 0.7), 0.07 + u * 0.1, b.z + Math.sin(a) * (0.3 + u * 0.5), 0.26 + u * 0.4, clamp(u / 1.6), hash(i + b.ti * 9), 0.8);
        }
      }
      covers.commit(nb);
      leaves.commit(nb);
      dust.commit(nd, t);

      // ---- the scroll
      const un = W ? easeOut(seg(lb, Q.sheet, Q.sheet + 1.5)) : 0;
      strip.visible = dowel.visible = roll.visible = W && lb >= Q.sheet - 0.02;
      if (strip.visible) {
        clawd.hand(-1, hv);
        clawd.hand(1, hv2);
        const hy = (hv.y + hv2.y) / 2, hz = (hv.z + hv2.z) / 2 + 0.04;
        dowel.position.set(0, hy, hz);
        strip.position.set(0, hy - 0.56, hz - 0.22);
        const segs = Math.max(1, Math.round(un * SN));
        sg.setDrawRange(0, segs * 6);
        const tip = curve.getPointAt(Math.min(1, segs / SN));
        const rr = lerp(0.085, 0.022, un);
        roll.position.set(tip.x, tip.y + strip.position.y + rr, tip.z + strip.position.z);
        roll.scale.set(rr / 0.07, 1, rr / 0.07);
        roll.rotation.x = un * 40;
      }

      // ---- camera
      let cam;
      if (!W) cam = lb < L.stop ? mixCam(CAM.calm0, CAM.calm1, lb / L.stop) : mixCam(CAM.calm1, CAM.face, smooth(seg(lb, L.stop, 7.9)));
      else if (since < 2) cam = mixCam(CAM.hero, CAM.hero2, since / 2);
      else if (since < 4) cam = mixCam(CAM.right, CAM.right2, (since - 2) / 2);
      else if (since < 6) cam = mixCam(CAM.wide, CAM.wide2, (since - 4) / 2);
      else cam = mixCam(CAM.end, CAM.end2, smooth(seg(since, 6, 8)));
      const thud = W ? books.reduce((a, b) => (b.i === 0 ? Math.max(a, kick(lb, b.at, 4)) : a), 0) : 0;
      cam = shakeCam(cam, t, Math.max(F.trauma * 0.9, thud * 0.75, open * 0.25), W ? 0.03 : 0.012);

      // ---- lettering
      wipeIn(env.ov, lb, 'research');
      if (!W && lb >= L.glint) {
        const [sx, sy] = project(cam, 0.27, 0.66, 0.3);
        sparkle(env.ov, sx, sy, seg(lb, L.glint, L.glint + 0.5), 150);
      }
      lettering(env.ov, lb, 'research', env);
      if (W && !env.flash && lb < L.out + 0.2) {
        // the tab counter
        const n = lb >= Q.sheet ? 847 : Math.min(846, Math.round(Math.pow(clamp(since / 6), 2.2) * 846) + 1 + Q.tabs.filter((c) => lb >= c).length);
        const g = env.ov.g;
        env.ov.used = true;
        g.save();
        g.globalAlpha = clamp(since * 4) * (1 - seg(lb, L.out, L.out + 0.2));
        g.translate(1920 - 96, 96 + kick(lb, Q.tabs.filter((c) => lb >= c).pop() ?? 0, 9) * -8);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.roundRect(-330, -38, 330, 76, 38);
        g.fill();
        g.fillStyle = '#e0218a';
        g.font = `700 40px ${MONO}`;
        g.textAlign = 'right';
        g.textBaseline = 'middle';
        g.fillText(`tabs: ${String(n).padStart(3, '0')}`, -34, 3);
        g.restore();
      }

      const fx = {
        ...F.fx, bloom: W ? 0.35 : 0.3, aperture: W ? 2.0 : 3.2, focus: Math.hypot(cam.p[0], cam.p[1] - 0.6, cam.p[2] - 0.2),
        vig: W ? 0.28 : 0.2, ca: W ? 1.2 + F.trauma * 3 + thud * 1.5 : 0.6, aoTint: W ? 0x4a0630 : 0x12286a,
      };
      return { cam, look: W ? wild : calm, fx };
    },
  };
}
