// Wardrobe. Every piece is built in Clawd's hip space — body spans x ±0.4, y 0…0.6, z ±0.25,
// eyes at (±0.25, 0.45, 0.25), arm pivots at (±0.4, 0.3, 0) — and hung from the rig's anchors,
// so costumes follow squash, lean and arm poses for free. Builders return handles for the parts
// that get animated (hoods, visors, tassels, tails).
import * as THREE from 'three';
import { box, cyl, ball, cone, torus, tube, lathe, extr, group, panel, M, glow, canvasTex, uvBox, MONO, rng, C } from './kit.js';

// ---- patterned cloth ----------------------------------------------------------------------
const pat = new Map();
function cloth(name, kind, rep, draw, size = 256) {
  let m = pat.get(name);
  if (!m) {
    const t = canvasTex(size, size, draw);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    m = M(0xffffff, kind).clone();
    m.map = t;
    pat.set(name, m);
  }
  return m;
}
const plaid = () => cloth('plaid', 'weave', 3.2, (g, s) => {
  g.fillStyle = '#b08a55';
  g.fillRect(0, 0, s, s);
  const band = (x, w, c) => { g.fillStyle = c; g.fillRect(x, 0, w, s); g.fillRect(0, x, s, w); };
  band(20, 52, 'rgba(92,58,30,0.5)');
  band(150, 52, 'rgba(92,58,30,0.5)');
  band(40, 10, 'rgba(60,30,18,0.55)');
  band(170, 10, 'rgba(60,30,18,0.55)');
  band(104, 5, 'rgba(232,206,150,0.8)');
  band(232, 5, 'rgba(150,40,30,0.7)');
});
const breton = () => cloth('breton', 'knit', 1, (g, s) => {
  g.fillStyle = '#f4efe4';
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#243a6b';
  for (let i = 0; i < 12; i++) g.fillRect(0, i * (s / 12) + 3, s, s / 12 * 0.42);
});
const tweed = () => cloth('tweed', 'weave', 5, (g, s) => {
  g.fillStyle = '#7b5c3e';
  g.fillRect(0, 0, s, s);
  const R = rng(5);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = ['rgba(52,36,24,0.6)', 'rgba(170,132,90,0.6)', 'rgba(120,70,40,0.5)', 'rgba(210,180,130,0.45)'][i % 4];
    g.fillRect(R() * s, R() * s, 3, 3);
  }
  // herringbone hint
  g.strokeStyle = 'rgba(40,26,18,0.25)';
  g.lineWidth = 2;
  for (let y = -s; y < s * 2; y += 16) for (let x = 0; x < s; x += 32) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 16, y + 16);
    g.lineTo(x + 32, y);
    g.stroke();
  }
});
const smears = () => cloth('apron', 'weave', 1, (g, s) => {
  g.fillStyle = '#dccdb0';
  g.fillRect(0, 0, s, s);
  const R = rng(9);
  const cols = ['#e8455a', '#ffc93c', '#2ec4b6', '#5b5bd6', '#ff8a3d', '#ffffff', '#3aa655'];
  for (let i = 0; i < 26; i++) {
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = 0.85;
    g.beginPath();
    const x = R() * s, y = R() * s, r = 6 + R() * 22;
    g.ellipse(x, y, r, r * (0.4 + R() * 0.5), R() * 3, 0, 7);
    g.fill();
    if (R() > 0.5) g.fillRect(x - 2, y, 4 + R() * 3, 20 + R() * 40);
  }
}, 512);

// ---- shared pieces ------------------------------------------------------------------------------
// cloth around the body between y0 and y1
function shell(parent, y0, y1, mat, kind, t = 0.028, o = {}) {
  return box(parent, 0.8 + 2 * t, y1 - y0, 0.5 + 2 * t, mat, 0, (y0 + y1) / 2, 0, { kind, r: o.r ?? 0.05, seg: 4, ...o });
}
function sleeves(clawd, mat, kind, o = {}) {
  const len = o.len ?? 0.15;
  for (const a of clawd.arms) {
    const s = a.s;
    box(a.sleeve, len + 0.03, 0.25, 0.29, mat, s * (len / 2 - 0.005), 0, 0, { kind, r: 0.045, seg: 4 });
    if (o.cuff !== undefined) box(a.sleeve, 0.04, 0.262, 0.302, o.cuff, s * (len + 0.004), 0, 0, { kind: o.cuffKind ?? kind, r: 0.018 });
  }
}
// a feather: bent leaf with a spine. Lies along +Y from the quill tip at the origin.
export function feather(parent, len = 0.6, color = 0xfdfaf2, o = {}) {
  const g = group(parent);
  const w = o.w ?? len * 0.17;
  const sh = new THREE.Shape();
  const q0 = len * 0.22;
  sh.moveTo(0, q0);
  sh.bezierCurveTo(w * 1.5, q0 + len * 0.12, w * 1.25, len * 0.74, w * 0.32, len * 0.9);
  sh.lineTo(w * 0.42, len * 0.86); // notch
  sh.bezierCurveTo(w * 0.3, len * 0.95, w * 0.1, len, 0, len);
  sh.bezierCurveTo(-w * 0.5, len * 0.96, -w * 1.2, len * 0.74, -w * 1.1, len * 0.52);
  sh.lineTo(-w * 0.8, len * 0.5); // notch
  sh.bezierCurveTo(-w * 1.3, len * 0.42, -w * 1.2, q0 + len * 0.1, 0, q0);
  const geo = new THREE.ShapeGeometry(sh, 16);
  // subdivide by re-triangulating through an extrude with tiny depth is overkill; bend the verts we have
  const p = geo.attributes.position;
  const curl = o.curl ?? 0.22;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), k = y / len;
    p.setZ(i, -curl * len * k * k + Math.abs(x) * 0.5);
  }
  geo.computeVertexNormals();
  uvBox(geo);
  const vane = new THREE.Mesh(geo, M(color, 'paper', { side: THREE.DoubleSide }));
  vane.castShadow = true;
  g.add(vane);
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const k = i / 8;
    pts.push([0, k * len * 0.98, -curl * len * k * k + 0.004]);
  }
  tube(g, pts, len * 0.011, o.spine ?? 0xe9dfc8, { kind: 'plastic', rs: 6 });
  if (o.nib !== false) cone(g, len * 0.012, len * 0.07, 0x2a2420, 0, -len * 0.03, 0, { kind: 'gloss', rot: [Math.PI, 0, 0], segs: 8 });
  return g;
}

// ---- 01 CODE: hoodie, headphones, shades ---------------------------------------------------------
export function hoodie(clawd, color = 0x3f3b82) {
  const T = clawd.torso, dark = 0x2d2a63;
  shell(T, 0, 0.345, color, 'knit');
  shell(T, -0.004, 0.05, dark, 'rib', 0.034, { r: 0.022 });
  // kangaroo pocket
  extr(T, [[-0.2, 0], [0.2, 0], [0.14, 0.135], [-0.14, 0.135]], 0.016, color, 0, 0.062, 0.286, { kind: 'knit', bevel: 0.006 });
  for (const s of [-1, 1]) box(T, 0.012, 0.13, 0.012, dark, 0.172 * s, 0.128, 0.297, { kind: 'rib', r: 0.004, rot: [0, 0, 0.42 * s], cast: false });
  // neck seam and drawstrings
  box(T, 0.56, 0.05, 0.045, dark, 0, 0.34, 0.268, { kind: 'rib', r: 0.02 });
  const strings = [-1, 1].map((s) => {
    const g = group(T, 0.075 * s, 0.325, 0.295);
    cyl(g, 0.007, 0.007, 0.12, 0xf3efe6, 0, -0.06, 0, { kind: 'weave', segs: 8, wuv: false });
    cyl(g, 0.011, 0.011, 0.03, 0xffffff, 0, -0.13, 0, { kind: 'plastic', segs: 10, wuv: false });
    ball(g, 0.014, 0xc9c5d6, 0, 0, 0, { kind: 'metal' });
    return g;
  });
  // chest print
  panel(T, 0.2, 0.075, 256, (g, w, h) => {
    g.font = `700 ${h * 0.92}px ${MONO}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#7ef0d4';
    g.fillText('</>', w / 2, h / 2 + 3);
  }, 0, 0.262, 0.2792, { alpha: true });
  sleeves(clawd, color, 'knit', { cuff: dark, cuffKind: 'rib' });
  // hood, down: bunched behind the shoulders
  const hoodDown = group(T);
  box(hoodDown, 0.74, 0.17, 0.18, color, 0, 0.385, -0.3, { kind: 'knit', r: 0.08 });
  box(hoodDown, 0.5, 0.12, 0.13, color, 0, 0.47, -0.325, { kind: 'knit', r: 0.06 });
  // hood, up: a soft box framing the face
  const hoodUp = group(T);
  const t = 0.05;
  box(hoodUp, 0.9, t + 0.02, 0.6, color, 0, 0.632, -0.01, { kind: 'knit', r: 0.032 });
  box(hoodUp, 0.9, 0.36, t + 0.02, color, 0, 0.485, -0.28, { kind: 'knit', r: 0.032 });
  for (const s of [-1, 1]) {
    box(hoodUp, t + 0.012, 0.36, 0.58, color, 0.424 * s, 0.485, -0.005, { kind: 'knit', r: 0.03 });
    box(hoodUp, 0.075, 0.3, 0.06, dark, 0.412 * s, 0.49, 0.275, { kind: 'rib', r: 0.026 });
  }
  box(hoodUp, 0.9, 0.075, 0.06, dark, 0, 0.628, 0.275, { kind: 'rib', r: 0.026 });
  box(hoodUp, 0.3, 0.1, 0.16, color, 0, 0.66, -0.26, { kind: 'knit', r: 0.05, rot: [0.5, 0, 0] });
  hoodUp.visible = false;
  return { strings, hoodDown, hoodUp, setHood(up) { hoodUp.visible = up; hoodDown.visible = !up; } };
}

// Over-ear headphones with a boom mic. hw = half-width they clamp to; top = height they sit on.
export function headphones(parent, o = {}) {
  const hw = o.hw ?? 0.4, top = o.top ?? 0.6, shellC = o.color ?? 0xf1ede4, accent = o.accent ?? 0x39e6c4;
  const g = group(parent);
  const rings = [];
  for (const s of [-1, 1]) {
    const c = group(g, s * (hw + 0.04), 0.485, 0);
    cyl(c, 0.105, 0.112, 0.07, shellC, 0, 0, 0, { kind: 'plastic', rot: [0, 0, Math.PI / 2], segs: 40, wuv: false });
    torus(c, 0.082, 0.03, 0x2b2733, -0.03 * s, 0, 0, { kind: 'leather', rot: [0, Math.PI / 2, 0] });
    cyl(c, 0.078, 0.078, 0.012, 0x2b2733, 0.038 * s, 0, 0, { kind: 'plastic', rot: [0, 0, Math.PI / 2], segs: 40, wuv: false });
    const ringMat = glow(accent, 4.5).clone();
    const ring = torus(c, 0.062, 0.008, ringMat, 0.045 * s, 0, 0, { rot: [0, Math.PI / 2, 0], cast: false });
    rings.push(ringMat);
    cyl(c, 0.03, 0.03, 0.01, 0xd97757, 0.046 * s, 0, 0, { kind: 'gloss', rot: [0, 0, Math.PI / 2], segs: 24, wuv: false });
    // yoke up to the band
    box(c, 0.03, 0.12, 0.05, 0x2b2733, 0.012 * s, 0.11, 0, { kind: 'plastic', r: 0.012 });
    ring.name = 'ring';
  }
  const x = hw + 0.05;
  tube(g, [[-x, 0.58, 0], [-x + 0.005, top + 0.02, 0], [-x * 0.72, top + 0.105, 0], [0, top + 0.13, 0], [x * 0.72, top + 0.105, 0], [x - 0.005, top + 0.02, 0], [x, 0.58, 0]], 0.02, shellC, { kind: 'plastic', segs: 48 });
  tube(g, [[-x * 0.5, top + 0.1, 0], [0, top + 0.118, 0], [x * 0.5, top + 0.1, 0]], 0.034, 0x2b2733, { kind: 'leather', segs: 20 }).scale.set(1, 1, 1.6);
  if (o.mic !== false) {
    tube(g, [[-(hw + 0.07), 0.44, 0.02], [-(hw + 0.06), 0.34, 0.16], [-(hw - 0.08), 0.31, 0.31], [-0.17, 0.31, 0.345]], 0.008, 0x2b2733, { kind: 'plastic', segs: 24 });
    ball(g, 0.026, 0x1c1a22, -0.155, 0.31, 0.347, { kind: 'felt', sc: [1.25, 1, 1] });
  }
  return { g, rings };
}

// Pixel shades. Built around the face anchor (origin on the eye line, on the face).
export function shades(parent) {
  const g = group(parent);
  const lensM = M(0x08090c, 'gloss');
  const lenses = [];
  for (const s of [-1, 1]) {
    box(g, 0.32, 0.05, 0.026, lensM, 0.215 * s, 0.035, 0.03, { r: 0.004, seg: 1 });
    box(g, 0.27, 0.05, 0.026, lensM, 0.225 * s, -0.012, 0.03, { r: 0.004, seg: 1 });
    box(g, 0.2, 0.045, 0.026, lensM, 0.235 * s, -0.056, 0.03, { r: 0.004, seg: 1 });
    // temple
    box(g, 0.022, 0.035, 0.34, lensM, 0.412 * s, 0.04, -0.14, { r: 0.004, seg: 1 });
    // code reflected in the lens
    const p = panel(g, 0.25, 0.1, 256, () => {}, 0.222 * s, -0.008, 0.0445, { glow: 3.2, alpha: true });
    p.layers.set(2);
    lenses.push(p);
    // glint
    const gl = box(g, 0.012, 0.11, 0.004, glow(0xffffff, 2.6), 0.3 * s - 0.04, 0.0, 0.046, { r: 0, seg: 1, rot: [0, 0, -0.6], cast: false });
    gl.layers.set(2);
  }
  box(g, 0.14, 0.04, 0.026, lensM, 0, 0.04, 0.03, { r: 0.004, seg: 1 });
  const draw = (t) => {
    lenses.forEach((p, i) => p.userData.tex.userData.redraw((c, w, h) => {
      c.fillStyle = '#39ff88';
      const R = rng(7 + i);
      for (let r = 0; r < 9; r++) {
        const y = ((r * 14 + t * 60) % (h + 14)) - 7;
        let x = 8 + (R() * 30) | 0;
        for (let k = 0; k < 4 && x < w - 10; k++) {
          const len = 10 + R() * 46;
          c.globalAlpha = 0.35 + R() * 0.65;
          c.fillRect(x, h - y, Math.min(len, w - 10 - x), 6);
          x += len + 8;
        }
      }
    }));
  };
  draw(0);
  return { g, draw };
}

// ---- 02 WRITE: the bard — doublet, ruff, feathered cap; then the deadline headband ----------------
function ruffGeo(hw, hd, cr, out, amp, pleats) {
  // perimeter of a rounded rectangle, by arc length
  const segs = [];
  const sx = hw - cr, sz = hd - cr;
  const per = 4 * (sx + sz) + 2 * Math.PI * cr;
  const at = (d) => {
    d = ((d % per) + per) % per;
    const L = [2 * sx, (Math.PI / 2) * cr, 2 * sz, (Math.PI / 2) * cr, 2 * sx, (Math.PI / 2) * cr, 2 * sz, (Math.PI / 2) * cr];
    const corner = (cx, cz, a0, k) => { const a = a0 + (k * Math.PI) / 2; return [cx + Math.cos(a) * cr, cz + Math.sin(a) * cr, Math.cos(a), Math.sin(a)]; };
    let i = 0;
    while (d > L[i]) d -= L[i++];
    const k = d / L[i];
    switch (i) {
      case 0: return [-sx + 2 * sx * k, hd, 0, 1];
      case 1: return corner(sx, sz, Math.PI / 2, -k);
      case 2: return [hw, sz - 2 * sz * k, 1, 0];
      case 3: return corner(sx, -sz, 0, -k);
      case 4: return [sx - 2 * sx * k, -hd, 0, -1];
      case 5: return corner(-sx, -sz, -Math.PI / 2, -k);
      case 6: return [-hw, -sz + 2 * sz * k, -1, 0];
      default: return corner(-sx, sz, Math.PI, -k);
    }
  };
  const N = pleats * 8, pos = [], idx = [];
  for (let layer = 0; layer < 2; layer++) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const [x, z, nx, nz] = at((i / N) * per);
      const wave = Math.sin((i / N) * pleats * Math.PI * 2) * (layer ? -1 : 1);
      for (let j = 0; j <= 4; j++) {
        const k = j / 4, bell = Math.sin(k * Math.PI * 0.5);
        pos.push(x + nx * out * k, wave * amp * bell + (k - 0.5) * 0.004, z + nz * out * k);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) {
      const a = base + i * 5 + j, b = a + 5;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  uvBox(g);
  return g;
}
export function bardCap(parent, color = 0x8a1f3d) {
  const g = group(parent, 0.04, 0.0, -0.02, [-0.06, 0, -0.2]);
  cyl(g, 0.33, 0.34, 0.035, color, 0, 0.02, 0, { kind: 'felt', segs: 44 }).scale.set(1, 1, 0.82);
  ball(g, 0.3, color, -0.04, 0.06, 0, { kind: 'felt', sc: [1.08, 0.46, 0.9] });
  torus(g, 0.275, 0.014, 0xd9a441, 0, 0.045, 0, { kind: 'gold', rot: [Math.PI / 2, 0, 0] }).scale.set(1, 0.82, 1);
  ball(g, 0.03, 0xd9a441, 0.2, 0.07, 0.17, { kind: 'gold' });
  const plume = group(g, 0.2, 0.06, 0.16, [0.35, 0.5, -0.75]);
  feather(plume, 0.72, 0xfffaf0, { curl: 0.3, nib: false, w: 0.15 });
  return { g, plume };
}
export function bard(clawd) {
  const T = clawd.torso, wine = 0x8a1f3d, deep = 0x5d1229;
  shell(T, 0, 0.33, wine, 'felt');
  box(T, 0.07, 0.3, 0.014, deep, 0, 0.16, 0.2815, { kind: 'felt', r: 0.005 });
  for (const y of [0.07, 0.15, 0.23]) ball(T, 0.02, 0xd9a441, 0, y, 0.29, { kind: 'gold' });
  for (const s of [-1, 1]) for (const x of [0.16, 0.27]) box(T, 0.022, 0.24, 0.01, 0xd9a441, x * s, 0.15, 0.2805, { kind: 'gold', r: 0.004, cast: false });
  shell(T, -0.004, 0.035, deep, 'felt', 0.033, { r: 0.016 });
  // puffed, slashed sleeves
  for (const a of clawd.arms) {
    const s = a.s;
    box(a.sleeve, 0.19, 0.275, 0.315, wine, s * 0.075, 0, 0, { kind: 'felt', r: 0.095, seg: 5 });
    for (const z of [-0.08, 0, 0.08]) box(a.sleeve, 0.13, 0.02, 0.022, 0xf4d7a1, s * 0.075, 0.133, z, { kind: 'weave', r: 0.008, cast: false });
    box(a.sleeve, 0.035, 0.24, 0.28, 0xfffaf0, s * 0.172, 0, 0, { kind: 'weave', r: 0.016 });
  }
  const ruff = new THREE.Mesh(ruffGeo(0.415, 0.265, 0.07, 0.13, 0.036, 9), M(0xfffaf2, 'weave', { side: THREE.DoubleSide, rep: 2 }));
  ruff.position.y = 0.356;
  ruff.castShadow = ruff.receiveShadow = true;
  T.add(ruff);
  const cap = bardCap(clawd.top);
  return { ruff, cap };
}
// hachimaki: tied headband with two tails that whip
export function headband(clawd) {
  const g = group(clawd.torso);
  const white = 0xfffdf5, y = 0.556;
  for (const z of [-1, 1]) box(g, 0.835, 0.066, 0.016, white, 0, y, 0.257 * z, { kind: 'weave', r: 0.006 });
  for (const s of [-1, 1]) box(g, 0.016, 0.066, 0.53, white, 0.4085 * s, y, 0, { kind: 'weave', r: 0.006 });
  cyl(g, 0.027, 0.027, 0.006, 0xd7263d, 0, y, 0.267, { kind: 'matte', rot: [Math.PI / 2, 0, 0], segs: 24, wuv: false, cast: false });
  box(g, 0.075, 0.085, 0.05, white, 0.22, y, -0.285, { kind: 'weave', r: 0.02 });
  const tails = [0, 1].map((i) => {
    const segs = [];
    let parent = group(g, 0.22, y + (i ? -0.012 : 0.012), -0.3, [0, 0, 0]);
    for (let j = 0; j < 6; j++) {
      const sg = group(parent, j ? 0 : 0, 0, j ? -0.1 : 0);
      box(sg, 0.058 - j * 0.003, 0.008, 0.108, white, 0, 0, -0.05, { kind: 'weave', r: 0.003 });
      segs.push(sg);
      parent = sg;
    }
    return segs;
  });
  return {
    g, tails,
    // t seconds, wind 0..1
    flap(t, wind = 1) {
      tails.forEach((segs, i) => segs.forEach((sg, j) => {
        const ph = t * 13 - j * 0.9 + i * 1.3;
        sg.rotation.set(Math.sin(ph) * 0.34 * wind * (j ? 1 : 0.5) + (j === 0 ? (1 - wind) * -1.2 + 0.1 : (1 - wind) * -0.08), Math.cos(ph * 0.8 + i) * 0.22 * wind + (j === 0 ? (i ? 0.5 : 0.2) : 0), 0);
      }));
    },
  };
}

// ---- 03 RESEARCH: the scholar — tweed, bow tie, round glasses, mortarboard ------------------------
export function mortarboard(parent) {
  const g = group(parent, 0, 0, 0, [0.03, 0.42, -0.05]);
  const felt = 0x0f0e15;
  box(g, 0.54, 0.12, 0.44, felt, 0, 0.05, 0, { kind: 'felt', r: 0.04 });
  box(g, 0.7, 0.03, 0.7, felt, 0, 0.122, 0, { kind: 'felt', r: 0.01 });
  ball(g, 0.032, 0xd9a441, 0, 0.14, 0, { kind: 'gold', sc: [1, 0.5, 1] });
  tube(g, [[0, 0.142, 0], [0.16, 0.144, 0.08], [0.33, 0.14, 0.17]], 0.007, 0xd9a441, { kind: 'weave', rs: 6 });
  const tassel = group(g, 0.335, 0.136, 0.172);
  cyl(tassel, 0.006, 0.006, 0.15, 0xd9a441, 0, -0.075, 0, { kind: 'weave', segs: 8, wuv: false });
  ball(tassel, 0.022, 0xd9a441, 0, -0.16, 0, { kind: 'gold' });
  cone(tassel, 0.03, 0.11, 0xe2b04a, 0, -0.225, 0, { kind: 'weave', segs: 14 });
  return { g, tassel };
}
export function glasses(parent, rim = 0x2a2018) {
  const g = group(parent, 0, 0, 0.024);
  const glint = [];
  for (const s of [-1, 1]) {
    torus(g, 0.092, 0.011, rim, 0.25 * s, 0, 0, { kind: 'gloss', ts: 48 });
    cyl(g, 0.086, 0.086, 0.006, 0xdff2ff, 0.25 * s, 0, 0, { kind: 'glass', rot: [Math.PI / 2, 0, 0], segs: 40, wuv: false, cast: false });
    const gm = glow(0xffffff, 1.7).clone();
    gm.transparent = true;
    gm.opacity = 0;
    const d = cyl(g, 0.086, 0.086, 0.008, gm, 0.25 * s, 0, 0.002, { rot: [Math.PI / 2, 0, 0], segs: 40, wuv: false, cast: false });
    d.visible = false;
    glint.push(d);
    tube(g, [[0.342 * s, 0, 0], [0.4 * s, 0.01, -0.02], [0.418 * s, 0.012, -0.12], [0.418 * s, 0.0, -0.3]], 0.008, rim, { kind: 'gloss', rs: 6 });
  }
  tube(g, [[-0.158, 0.015, 0], [0, 0.04, 0.006], [0.158, 0.015, 0]], 0.009, rim, { kind: 'gloss', rs: 6 });
  return { g, setGlint(k) { glint.forEach((d) => { d.visible = k > 0.01; d.material.opacity = k; }); } };
}
function lapels(T, mat, kind, shirt, z = 0.2805) {
  extr(T, [[-0.12, 0.345], [0.12, 0.345], [0, 0.12]], 0.012, shirt, 0, 0, z, { kind: 'weave' });
  for (const s of [-1, 1]) {
    const m = extr(T, [[0.008, 0.115], [0.125, 0.348], [0.25, 0.348], [0.2, 0.262], [0.235, 0.235]], 0.018, mat, 0, 0, z + 0.008, { kind, bevel: 0.004 });
    m.scale.x = s;
  }
}
export function scholar(clawd) {
  const T = clawd.torso, tw = tweed(), cream = 0xf3ead6;
  shell(T, 0, 0.345, tw);
  lapels(T, tw, 'weave', cream);
  // bow tie
  for (const s of [-1, 1]) cone(T, 0.05, 0.085, 0xc8334a, 0.048 * s, 0.318, 0.3, { kind: 'felt', rot: [0, 0, (Math.PI / 2) * s], segs: 4 }).scale.z = 0.5;
  box(T, 0.036, 0.046, 0.034, 0xa82439, 0, 0.318, 0.302, { kind: 'felt', r: 0.012 });
  for (const y of [0.075, 0.03]) ball(T, 0.018, 0x3a2a1c, 0.012, y, 0.288, { kind: 'leather', sc: [1, 1, 0.5] });
  box(T, 0.13, 0.012, 0.014, 0x5d452e, 0.24, 0.13, 0.2805, { kind: 'weave', r: 0.004 });
  extr(T, [[-0.045, 0], [0.045, 0], [0.02, 0.05], [-0.01, 0.035], [-0.03, 0.055]], 0.008, 0xfffaf0, -0.25, 0.262, 0.2815, { kind: 'weave' });
  for (const a of clawd.arms) {
    const s = a.s;
    box(a.sleeve, 0.18, 0.25, 0.29, tw, s * 0.07, 0, 0, { r: 0.045, seg: 4 });
    box(a.sleeve, 0.035, 0.24, 0.28, cream, s * 0.168, 0, 0, { kind: 'weave', r: 0.016 });
    box(a.sleeve, 0.1, 0.012, 0.13, 0x6a4326, s * 0.08, 0.126, -0.01, { kind: 'leather', r: 0.005 });
  }
  const cap = mortarboard(clawd.top);
  const specs = glasses(clawd.face);
  return { cap, specs };
}

// ---- 04 DEBUG: the detective — deerstalker and Inverness cape; then the welder -------------------
export function deerstalker(parent) {
  const g = group(parent);
  const P = plaid(), brown = 0x4a2c18;
  box(g, 0.72, 0.2, 0.5, P, 0, 0.075, 0, { r: 0.095, seg: 5 });
  for (const s of [-1, 1]) {
    cyl(g, 0.25, 0.25, 0.024, P, 0, 0.014, 0.25 * s, { segs: 44, rot: [0.2 * s, 0, 0] }).scale.set(1.12, 1, 0.92);
    box(g, 0.028, 0.2, 0.32, P, 0.352 * s, 0.085, 0, { r: 0.012, rot: [0, 0, 0.14 * s] });
    torus(g, 0.035, 0.012, brown, 0.045 * s, 0.19, 0, { kind: 'weave', rot: [Math.PI / 2, 0, 0], ts: 20 }).scale.set(1.3, 1, 1);
  }
  box(g, 0.035, 0.035, 0.035, brown, 0, 0.19, 0, { kind: 'weave', r: 0.012 });
  tube(g, [[-0.34, 0.17, 0], [-0.15, 0.185, 0], [0, 0.19, 0], [0.15, 0.185, 0], [0.34, 0.17, 0]], 0.008, brown, { kind: 'weave', rs: 6 });
  return { g };
}
export function detective(clawd) {
  const T = clawd.torso, P = plaid(), brown = 0x4a2c18;
  shell(T, 0, 0.345, P);
  shell(T, -0.004, 0.03, brown, 'weave', 0.033, { r: 0.014 });
  for (const s of [-1, 1]) box(T, 0.395, 0.21, 0.03, P, 0.215 * s, 0.25, 0.295, { r: 0.014, rot: [-0.14, 0, 0.02 * s] });
  box(T, 0.87, 0.23, 0.03, P, 0, 0.24, -0.295, { r: 0.014, rot: [0.14, 0, 0] });
  box(T, 0.52, 0.055, 0.05, brown, 0, 0.343, 0.274, { kind: 'weave', r: 0.02 });
  for (const y of [0.1, 0.2, 0.3]) ball(T, 0.017, brown, 0, y, 0.292 + (y > 0.15 ? 0.016 : 0), { kind: 'leather', sc: [1, 1, 0.5] });
  for (const a of clawd.arms) {
    const s = a.s;
    box(a.sleeve, 0.2, 0.275, 0.33, P, s * 0.07, 0.012, 0, { r: 0.05, seg: 4 });
    box(a.sleeve, 0.2, 0.09, 0.345, P, s * 0.075, -0.115, 0, { r: 0.03, rot: [0, 0, -0.12 * s] });
  }
  const hat = deerstalker(clawd.top);
  return { hat };
}
export function weldMask(hip) {
  const pivot = group(hip, 0, 0.5, 0);
  const g = group(pivot, 0, -0.5, 0);
  const steel = M(0x565b66, 'brushed'), dark = 0x1d1f25;
  box(g, 0.9, 0.36, 0.05, steel, 0, 0.455, 0.3, { r: 0.02 });
  box(g, 0.74, 0.16, 0.05, steel, 0, 0.215, 0.277, { r: 0.02, rot: [0.42, 0, 0] });
  for (const s of [-1, 1]) {
    box(g, 0.05, 0.36, 0.34, steel, 0.43 * s, 0.455, 0.14, { r: 0.02 });
    ball(g, 0.03, 0xb9bec8, 0.46 * s, 0.5, 0.0, { kind: 'metal' });
    for (const y of [0.31, 0.6]) ball(g, 0.012, 0xb9bec8, 0.36 * s, y, 0.327, { kind: 'metal' });
  }
  box(g, 0.9, 0.05, 0.36, steel, 0, 0.635, 0.14, { r: 0.02 });
  box(g, 0.62, 0.2, 0.03, dark, 0, 0.455, 0.325, { kind: 'plastic', r: 0.02 });
  const glassM = M(0x06080a, 'gloss').clone();
  box(g, 0.54, 0.13, 0.02, glassM, 0, 0.455, 0.337, { r: 0.01 });
  // hazard stripe
  panel(g, 0.88, 0.06, 512, (c, w, h) => {
    c.fillStyle = '#f2c230';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#17181c';
    for (let x = -h; x < w; x += h * 1.4) {
      c.beginPath();
      c.moveTo(x, h);
      c.lineTo(x + h * 0.7, h);
      c.lineTo(x + h * 1.7, 0);
      c.lineTo(x + h, 0);
      c.fill();
    }
  }, 0, 0.6, 0.3262, { rough: 0.5 });
  // eyes burning through the glass
  const eyeM = glow(0xff5a00, 3).clone();
  const eyes = [-1, 1].map((s) => {
    const e = box(g, 0.11, 0.04, 0.004, eyeM, 0.18 * s, 0.455, 0.3485, { r: 0.002, seg: 1, rot: [0, 0, -0.32 * s], cast: false });
    e.layers.set(2);
    return e;
  });
  return { pivot, glassM, eyeM, eyes, set(up) { pivot.rotation.x = -up * 1.72; } };
}
export function fuelPack(back) {
  const g = group(back, 0, 0, 0);
  box(g, 0.4, 0.42, 0.04, 0x2a2c33, 0, 0.02, -0.03, { kind: 'rubber', r: 0.015 });
  [[-0.115, 0xc9261b], [0.115, 0xf2a71b]].forEach(([x, c]) => {
    cyl(g, 0.1, 0.1, 0.36, c, x, 0.02, -0.15, { kind: 'gloss', segs: 36 });
    ball(g, 0.1, c, x, 0.2, -0.15, { kind: 'gloss', ph: Math.PI / 2 });
    ball(g, 0.1, c, x, -0.16, -0.15, { kind: 'gloss', rot: [Math.PI, 0, 0], ph: Math.PI / 2 });
    cyl(g, 0.03, 0.035, 0.06, 0xc9a24a, x, 0.32, -0.15, { kind: 'gold', segs: 16 });
    cyl(g, 0.05, 0.05, 0.016, 0x2a2c33, x, 0.36, -0.15, { kind: 'rubber', segs: 16 });
    box(g, 0.21, 0.035, 0.012, 0x17181c, x, 0.05, -0.252, { kind: 'matte', r: 0.004 });
  });
  for (const y of [0.14, -0.1]) box(g, 0.45, 0.03, 0.24, 0x8d929c, 0, y, -0.14, { kind: 'brushed', r: 0.012 });
  tube(g, [[0.115, 0.36, -0.15], [0.2, 0.44, -0.13], [0.33, 0.4, -0.05], [0.38, 0.25, 0.02]], 0.022, 0x17181c, { kind: 'rubber', segs: 24 });
  for (const s of [-1, 1]) box(g, 0.05, 0.02, 0.58, 0x17181c, 0.2 * s, 0.312, 0.23, { kind: 'rubber', r: 0.008 });
  return { g };
}

// ---- 05 ANALYZE: lab coat, safety specs; then the goggles come down ------------------------------
export function labcoat(clawd) {
  const T = clawd.torso, white = 0xf4f5fa, teal = 0x2a9d8f;
  shell(T, 0, 0.348, white, 'weave');
  box(T, 0.18, 0.33, 0.012, teal, 0, 0.172, 0.2805, { kind: 'knit', r: 0.004 });
  // tie
  extr(T, [[-0.022, 0.335], [0.022, 0.335], [0.03, 0.305], [0.04, 0.12], [0, 0.075], [-0.04, 0.12], [-0.03, 0.305]], 0.012, 0xd7263d, 0, 0, 0.29, { kind: 'weave', bevel: 0.003 });
  for (const s of [-1, 1]) {
    const m = extr(T, [[0.09, 0.0], [0.09, 0.348], [0.25, 0.348], [0.19, 0.25], [0.225, 0.225], [0.11, 0.1], [0.11, 0.0]], 0.018, white, 0, 0, 0.2885, { kind: 'weave', bevel: 0.004 });
    m.scale.x = s;
    box(T, 0.2, 0.1, 0.014, white, 0.26 * s, 0.065, 0.283, { kind: 'weave', r: 0.006 });
    box(T, 0.2, 0.012, 0.016, 0xdfe2ea, 0.26 * s, 0.108, 0.2835, { kind: 'weave', r: 0.004, cast: false });
  }
  for (const y of [0.05, 0.11]) ball(T, 0.014, 0xcfd3dc, 0.14, y, 0.3, { kind: 'plastic', sc: [1, 1, 0.5] });
  // chest pocket with pens
  box(T, 0.15, 0.09, 0.014, white, 0.27, 0.215, 0.283, { kind: 'weave', r: 0.006 });
  [[0.225, 0x2952e3], [0.262, 0xd7263d], [0.3, 0x1c1b24]].forEach(([x, c]) => {
    cyl(T, 0.011, 0.011, 0.085, c, x, 0.262, 0.296, { kind: 'gloss', segs: 12, wuv: false });
    box(T, 0.006, 0.05, 0.006, 0xd6d9e0, x, 0.268, 0.308, { kind: 'metal', r: 0.002 });
  });
  // badge
  box(T, 0.03, 0.024, 0.012, 0x8d929c, -0.27, 0.285, 0.289, { kind: 'metal', r: 0.004 });
  panel(T, 0.1, 0.13, 200, (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a9d8f';
    c.fillRect(0, 0, w, h * 0.2);
    c.fillStyle = '#d97757';
    const u = w / 14;
    c.fillRect(u * 3, h * 0.3, u * 8, u * 6);
    c.fillRect(u * 1, h * 0.3 + u * 2, u * 12, u * 2);
    c.fillStyle = '#15111c';
    c.fillRect(u * 4, h * 0.3 + u, u, u);
    c.fillRect(u * 9, h * 0.3 + u, u, u);
    c.fillStyle = '#9aa0ad';
    c.fillRect(u * 2, h * 0.8, u * 10, u * 0.8);
    c.fillRect(u * 2, h * 0.9, u * 7, u * 0.8);
  }, -0.27, 0.2, 0.2835, { rough: 0.4 });
  sleeves(clawd, white, 'weave', { cuff: 0xe6e8ef });
  return {};
}
export function safetySpecs(parent) {
  const g = group(parent, 0, 0, 0.03);
  box(g, 0.76, 0.14, 0.014, 0xcfeaff, 0, 0, 0, { kind: 'glass', r: 0.02, cast: false });
  box(g, 0.78, 0.022, 0.03, 0x2a9d8f, 0, 0.072, 0, { kind: 'plastic', r: 0.008 });
  for (const s of [-1, 1]) box(g, 0.02, 0.1, 0.2, 0x2a9d8f, 0.4 * s + 0.012 * s, 0.02, -0.1, { kind: 'plastic', r: 0.006 });
  return { g };
}
// Chunky lab goggles. Hung on the face anchor; set(up) slides them to the forehead.
export function goggles(parent) {
  const g = group(parent, 0, 0, 0);
  const rubber = 0x26262e;
  const lens = glow(0x7df9ff, 0.0).clone();
  lens.color.set(0x9fe8ff);
  lens.transparent = true;
  lens.opacity = 0.3;
  lens.roughness = 0.05;
  lens.depthWrite = false;
  for (const s of [-1, 1]) {
    cyl(g, 0.1, 0.115, 0.075, rubber, 0.25 * s, 0, 0.048, { kind: 'rubber', rot: [Math.PI / 2, 0, 0], segs: 36, open: true, mat: { side: THREE.DoubleSide } });
    torus(g, 0.1, 0.014, 0xd9a441, 0.25 * s, 0, 0.086, { kind: 'gold', ts: 40 });
    cyl(g, 0.094, 0.094, 0.006, lens, 0.25 * s, 0, 0.082, { rot: [Math.PI / 2, 0, 0], segs: 36, wuv: false, cast: false });
    box(g, 0.02, 0.075, 0.5, rubber, 0.412 * s, 0, -0.24, { kind: 'rubber', r: 0.006 });
    for (const y of [-1, 1]) ball(g, 0.011, 0xd9a441, 0.25 * s + 0.105 * s, 0.03 * y, 0.05, { kind: 'gold' });
  }
  box(g, 0.1, 0.03, 0.03, rubber, 0, 0.01, 0.05, { kind: 'rubber', r: 0.01 });
  box(g, 0.84, 0.075, 0.02, rubber, 0, 0, -0.5, { kind: 'rubber', r: 0.006 });
  return { g, lens, set(up) { g.position.y = up * 0.205; g.rotation.x = -up * 0.42; g.position.z = -up * 0.05; } };
}

// ---- 06 DESIGN: the artist — beret, Breton stripes, apron, neckerchief ----------------------------
export function beret(parent, color = 0x1e1c26) {
  const g = group(parent, 0, 0, 0, [0.04, 0, 0.16]);
  cyl(g, 0.3, 0.31, 0.04, color, 0, 0.015, 0, { kind: 'felt', segs: 40 }).scale.set(1, 1, 0.8);
  ball(g, 0.36, color, -0.07, 0.07, 0.01, { kind: 'felt', sc: [1.02, 0.3, 0.86] });
  cyl(g, 0.011, 0.014, 0.06, color, -0.07, 0.19, 0.01, { kind: 'felt', segs: 10, rot: [0, 0, 0.25] });
  return { g };
}
export function artist(clawd) {
  const T = clawd.torso, B = breton(), red = 0xd7263d;
  shell(T, 0, 0.345, B);
  box(T, 0.6, 0.29, 0.014, smears(), 0, 0.15, 0.284, { r: 0.006 });
  box(T, 0.28, 0.1, 0.014, 0xd2c2a2, 0, 0.075, 0.2945, { kind: 'weave', r: 0.006 });
  [[-0.07, 0x7a4a24, 0.2], [0.02, 0x2e2a36, -0.12], [0.085, 0x9a6a3a, 0.05]].forEach(([x, c, r]) => {
    cyl(T, 0.009, 0.009, 0.12, c, x, 0.155, 0.302, { kind: 'wood', segs: 8, wuv: false, rot: [0, 0, r] });
  });
  shell(T, 0.19, 0.215, 0xd2c2a2, 'weave', 0.031, { r: 0.008 });
  // neckerchief
  box(T, 0.83, 0.045, 0.53, red, 0, 0.338, 0, { kind: 'weave', r: 0.02 });
  ball(T, 0.034, red, -0.2, 0.33, 0.28, { kind: 'weave' });
  for (const r of [-0.5, 0.25]) extr(T, [[-0.035, 0], [0.035, 0], [0.012, -0.13]], 0.008, red, -0.2, 0.32, 0.285, { kind: 'weave', rot: [0, 0, r] });
  for (const a of clawd.arms) {
    const s = a.s;
    box(a.sleeve, 0.18, 0.25, 0.29, B, s * 0.07, 0, 0, { r: 0.045, seg: 4 });
  }
  const hat = beret(clawd.top);
  return { hat };
}
