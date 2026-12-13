// 06 DESIGN — calm: beret, palette, three careful dabs on a tiny canvas. Wild: a roller the size
// of the artist, and the card itself becomes the canvas — one huge stroke per beat until the
// wall, the floor and the lens are all paint.
import * as THREE from 'three';
import { makeClawd, blinkAt } from '../clawd.js';
import { artist } from '../costumes.js';
import { look } from '../stage.js';
import { iconTex } from '../icons.js';
import { L, PAL, CUES, SPB } from '../timeline.js';
import { flipFx, lettering, wipeIn, project, sparkle } from '../cardkit.js';
import { box, cyl, ball, cone, torus, tube, lathe, extr, group, panel, M, glow, canvasTex, kf, seg, kick, pulse, pop, clamp, lerp, easeOut, o5, back, easeIn, smooth, rng, hash, mixCam, shakeCam, hexStr } from '../kit.js';
import { Flock } from '../fxkit.js';

const P = PAL.design, Q = CUES.design;
const INK = [0xff3d7f, 0xffc93c, 0x22c3f0, 0x7c5cff, 0x34d17c, 0xff7a3d];
const INKS = INK.map(hexStr);

// wall coordinates (x, s: s<0 on the floor toward camera, s>0 up the wall) → paint canvas pixels
const PX = (x) => (x / 20 + 0.5) * 2048;
const PY = (s) => (1 - (s + 12) / 19.5) * 1536;
// six strokes, one per beat, as polylines in wall space
function strokePath(i) {
  const pts = [];
  const N = 70;
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    let x, s;
    switch (i) {
      case 0: x = lerp(-7.5, 7.2, u); s = 1.2 + Math.sin(u * 3.0) * 1.4 + u * 1.0; break; // pink swoosh across
      case 1: { const a = lerp(0.2, 3.5, u); x = 3.6 + Math.cos(a) * 3.4; s = 3.3 + Math.sin(a) * 2.3; break; } // yellow arc, right
      case 2: x = -5.6 + Math.sin(u * 9) * 1.3; s = lerp(5.6, 0.2, u); break; // cyan zigzag, left
      case 3: { const a = lerp(-0.6, 4.4, u); x = -1.4 + Math.cos(a) * 2.2 * (1 + u * 0.5); s = 4.2 + Math.sin(a) * 1.5; break; } // violet loop, top
      case 4: x = lerp(8.5, -8.5, u); s = -5.4 + Math.sin(u * 5) * 1.3 - u * 2.2; break; // green across the floor, under Clawd
      default: x = lerp(-8.5, 8.5, u); s = 5.4 + Math.sin(u * 7) * 0.7; break; // orange ribbon along the top
    }
    pts.push([PX(x), PY(s)]);
  }
  return pts;
}
const PATHS = [0, 1, 2, 3, 4, 5].map(strokePath);
const BR = [0, 1, 2, 3, 4, 5].map((i) => { const R = rng(i * 9 + 4); return Array.from({ length: 22 }, () => [R(), R(), R()]); });
function drawPaint(c, w, h, lb) {
  c.clearRect(0, 0, w, h);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  Q.strokes.forEach((at, i) => {
    const k = easeOut(seg(lb, at, at + 0.75));
    if (k <= 0) return;
    const pts = PATHS[i], n = Math.max(2, Math.round(k * (pts.length - 1)));
    const W0 = i === 4 ? 150 : 170;
    // body, then bristle streaks that run dry toward the end
    const pass = (off, lw, alpha, col, dry) => {
      c.strokeStyle = col;
      c.globalAlpha = alpha;
      c.lineWidth = lw;
      c.beginPath();
      const end = Math.max(2, Math.round(n * dry));
      for (let j = 0; j <= end; j++) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const x = pts[j][0] - (dy / l) * off, y = pts[j][1] + (dx / l) * off;
        j ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    };
    pass(0, W0, 1, INKS[i], 1);
    for (const [a, b, d] of BR[i]) pass((a - 0.5) * W0 * 1.08, 5 + b * 14, 0.5 + b * 0.5, d > 0.5 ? 'rgba(255,255,255,0.28)' : INKS[i], 0.72 + d * 0.28);
    c.globalAlpha = 1;
    // drips
    c.strokeStyle = INKS[i];
    const R = rng(i * 31 + 7);
    for (let d = 0; d < 7; d++) {
      const j = Math.floor(R() * (pts.length - 1)), len = (60 + R() * 220) * clamp((lb - at - 0.3 - R() * 0.8) / 2.5), lw = 12 + R() * 16;
      if (j > n || len <= 0 || i === 4) continue;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(pts[j][0], pts[j][1] + W0 * 0.42);
      c.lineTo(pts[j][0], pts[j][1] + W0 * 0.42 + len);
      c.stroke();
    }
    // spatter
    c.fillStyle = INKS[i];
    for (let d = 0; d < 26; d++) {
      const j = Math.floor(R() * n), r = 5 + R() * 22, a = R() * 6.283, dist = W0 * (0.6 + R() * 1.3);
      c.beginPath();
      c.arc(pts[j][0] + Math.cos(a) * dist, pts[j][1] + Math.sin(a) * dist, r, 0, 7);
      c.fill();
    }
  });
}
function drawCanvas(c, w, h, lb) {
  c.fillStyle = '#fbf8f0';
  c.fillRect(0, 0, w, h);
  const u = w / 16, ox = w / 2 - u * 6, oy = h / 2 - u * 4.2;
  const R = (x, y, ww, hh) => c.fillRect(ox + x * u, oy + y * u, ww * u, hh * u);
  const k1 = seg(lb, Q.dabs[0], Q.dabs[0] + 0.3), k2 = seg(lb, Q.dabs[1], Q.dabs[1] + 0.3), k3 = seg(lb, Q.dabs[2], Q.dabs[2] + 0.3);
  const fin = lb >= Q.bow - 0.5;
  if (fin) {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#22c3f0');
    g.addColorStop(0.5, '#7c5cff');
    g.addColorStop(1, '#ff3d7f');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffc93c';
    c.beginPath();
    c.arc(w * 0.78, h * 0.24, u * 1.5, 0, 7);
    c.fill();
  }
  c.fillStyle = '#d97757';
  if (k1 > 0 || fin) { c.globalAlpha = fin ? 1 : k1; R(2, 0, 8, 6); R(0, 2, 2, 2); R(10, 2, 2, 2); }
  if (k3 > 0 || fin) { c.globalAlpha = fin ? 1 : k3; for (const x of [2, 4, 7, 9]) R(x, 6, 1, 2); }
  c.fillStyle = '#15111c';
  if (k2 > 0 || fin) { c.globalAlpha = fin ? 1 : k2; R(3, 1, 1, 1); R(8, 1, 1, 1); }
  c.globalAlpha = 1;
}
function buildEasel(parent) {
  const g = group(parent, -1.0, 0, 0.16, [0, 0.42, 0]);
  const wood = 0xc99562;
  for (const [x, z, rz, rx] of [[-0.3, 0.0, 0.16, 0.07], [0.3, 0.0, -0.16, 0.07], [0, -0.34, 0, -0.36]]) box(g, 0.045, 1.5, 0.045, wood, x, 0.72, z - 0.04, { kind: 'wood', r: 0.01, rot: [rx, 0, rz] });
  box(g, 0.72, 0.05, 0.1, wood, 0, 0.62, 0.02, { kind: 'wood', r: 0.012 });
  box(g, 0.05, 0.9, 0.04, wood, 0, 1.0, -0.02, { kind: 'wood', r: 0.01, rot: [0.07, 0, 0] });
  const cv = group(g, 0, 0.94, 0.04, [-0.07, 0, 0]);
  box(cv, 0.62, 0.52, 0.04, 0xf2ede0, 0, 0, 0, { kind: 'weave', r: 0.008 });
  const art = panel(cv, 0.6, 0.5, 480, () => {}, 0, 0, 0.0205, { rough: 0.9 });
  const frame = group(cv);
  for (const [x, y, w, h] of [[0, 0.285, 0.72, 0.06], [0, -0.285, 0.72, 0.06], [0.335, 0, 0.06, 0.63], [-0.335, 0, 0.06, 0.63]]) box(frame, w, h, 0.07, 0xd9a441, x, y, 0.005, { kind: 'gold', r: 0.014 });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) ball(frame, 0.045, 0xd9a441, 0.335 * sx, 0.285 * sy, 0.03, { kind: 'gold' });
  frame.visible = false;
  return { g, cv, art, frame };
}
function buildPalette(parent) {
  const g = group(parent);
  const sh = new THREE.Shape();
  sh.moveTo(-0.2, 0);
  sh.bezierCurveTo(-0.22, 0.16, 0.0, 0.2, 0.14, 0.14);
  sh.bezierCurveTo(0.26, 0.08, 0.24, -0.1, 0.1, -0.13);
  sh.bezierCurveTo(0.02, -0.15, 0.0, -0.06, -0.06, -0.08);
  sh.bezierCurveTo(-0.14, -0.12, -0.2, -0.08, -0.2, 0);
  const hole = new THREE.Path();
  hole.absellipse(0.12, -0.03, 0.035, 0.028, 0, Math.PI * 2);
  sh.holes.push(hole);
  extr(g, sh, 0.016, 0xc99562, 0, 0, 0, { kind: 'wood', bevel: 0.004, rot: [-Math.PI / 2, 0, 0] });
  INK.forEach((c, i) => {
    const a = 2.5 - i * 0.52;
    ball(g, 0.03, c, Math.cos(a) * 0.13 - 0.02, 0.014, -Math.sin(a) * 0.1 - 0.01, { kind: 'gloss', sc: [1, 0.45, 1] });
  });
  return g;
}
function buildBrush(parent) {
  const g = group(parent);
  cyl(g, 0.011, 0.007, 0.34, 0x7a4a24, 0, 0.17, 0, { kind: 'wood', segs: 10, wuv: false });
  cyl(g, 0.014, 0.014, 0.05, 0xb9bec8, 0, 0.36, 0, { kind: 'metal', segs: 10, wuv: false });
  const tipM = M(0xd97757, 'gloss').clone();
  cone(g, 0.018, 0.07, tipM, 0, 0.42, 0, { segs: 10 });
  return { g, tipM };
}
function buildRoller(parent) {
  const g = group(parent);
  cyl(g, 0.026, 0.03, 1.15, 0xc99562, 0, 0.575, 0, { kind: 'wood', segs: 14 });
  cyl(g, 0.034, 0.034, 0.22, 0xff3d7f, 0, 0.12, 0, { kind: 'rubber', segs: 14 });
  tube(g, [[0, 1.15, 0], [0, 1.28, 0], [0.12, 1.36, 0], [0.42, 1.36, 0], [0.42, 1.5, 0]], 0.016, 0xb9bec8, { kind: 'metal', segs: 24 });
  const coverM = M(0xffffff, 'felt').clone();
  cyl(g, 0.13, 0.13, 0.78, coverM, 0, 1.5, 0, { rot: [0, 0, Math.PI / 2], segs: 32 });
  for (const s of [-1, 1]) cyl(g, 0.1, 0.1, 0.02, 0x8d929c, 0.4 * s, 1.5, 0, { kind: 'metal', rot: [0, 0, Math.PI / 2], segs: 24, wuv: false });
  return { g, coverM };
}
function buildBucket(parent, x, z, col) {
  const g = group(parent, x, 0, z);
  lathe(g, [[0, 0.004], [0.14, 0.004], [0.17, 0.3], [0.178, 0.3], [0.178, 0.315], [0.16, 0.315], [0.134, 0.02], [0, 0.02]], 0xcfd3dc, 0, 0, 0, { kind: 'brushed' });
  cyl(g, 0.16, 0.156, 0.01, col, 0, 0.27, 0, { kind: 'gloss', segs: 28, wuv: false, cast: false });
  torus(g, 0.19, 0.008, 0x8d929c, 0, 0.3, 0, { kind: 'metal', arc: Math.PI, rot: [-0.9, 0, 0] });
  for (const [a, l] of [[0.5, 0.14], [2.2, 0.2], [4.0, 0.1]]) box(g, 0.04, l, 0.012, col, Math.cos(a) * 0.172, 0.31 - l / 2, Math.sin(a) * 0.172, { kind: 'gloss', r: 0.006, rot: [0, -a + Math.PI / 2, 0], cast: false });
  return g;
}

export function make({ stage }) {
  const root = new THREE.Group();
  const clawd = makeClawd();
  root.add(clawd.root);
  const cos = artist(clawd);
  const easel = buildEasel(root);
  const palette = buildPalette(clawd.handR);
  palette.position.set(0.1, 0.06, 0.06);
  palette.rotation.set(0.3, -0.2, -0.25);
  const brush = buildBrush(root);
  const roller = buildRoller(root);
  const buckets = [[0.95, 0.75, INK[0]], [1.35, 0.35, INK[2]], [-1.55, 0.95, INK[1]]].map(([x, z, c]) => buildBucket(root, x, z, c));
  // stool with a jar of brushes
  const stool = group(root, -1.75, 0, 0.75);
  cyl(stool, 0.2, 0.2, 0.04, 0xc99562, 0, 0.42, 0, { kind: 'wood', segs: 28 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; box(stool, 0.035, 0.42, 0.035, 0xb98a5a, Math.cos(a) * 0.13, 0.21, Math.sin(a) * 0.13, { kind: 'wood', r: 0.008, rot: [Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14] }); }
  cyl(stool, 0.065, 0.06, 0.15, 0xcfeaff, 0, 0.515, 0, { kind: 'glass', segs: 20, open: true, mat: { side: THREE.DoubleSide } });
  [[0.02, 0x7a4a24, 0.12], [-0.02, 0x2e2a36, -0.1], [0.0, 0x9a6a3a, 0.02]].forEach(([x, c, r], i) => cyl(stool, 0.008, 0.008, 0.26, c, x, 0.57, (i - 1) * 0.02, { kind: 'wood', segs: 8, wuv: false, rot: [0, 0, r] }));
  // flying paint
  const ND = 80;
  const drops = new Flock(root, new THREE.SphereGeometry(1, 12, 9), M(0xffffff, 'gloss'), ND, { color: true });

  const calm = look({
    wall: P.calm, wallTop: 0xddd9ea, floor: 0xf1eff8, shadowCol: 0x4a4468, shadowOp: 0.3, pool: 0.08, spot: [0, 1.2, 3.2, 0.06],
    icon: iconTex('design'), iconPos: [2.5, 2.1, 3.0], iconAmt: 0.55, iconCol: 0xf4f2fa, iconRot: 0.06, dots: 0.35, dotDir: 0.7, patCol: 0xf4f2fa,
    hemi: { sky: 0xffffff, ground: 0xe9e6f2, i: 0.66 }, key: { col: 0xfff6ea, i: 2.0 }, rimA: { col: 0xffffff, i: 0.9 }, rimB: { col: 0xffe8f0, i: 0.7 },
  });
  const wild = look({
    wall: P.wild, wallTop: 0xeceaf6, floor: 0xfbfaff, shadowCol: 0x2a2440, shadowOp: 0.34, pool: 0.05, spot: [0, 1.2, 3.2, 0.0],
    paint: 1, hemi: { sky: 0xffffff, ground: 0xf0e8ff, i: 0.66 }, key: { col: 0xfff6ea, i: 2.0 },
    rimA: { col: 0xff3d7f, i: 1.8, dir: [-5, 2.5, -4] }, rimB: { col: 0x22c3f0, i: 1.8, dir: [5, 3, -4] },
  });
  const CAM = {
    calm0: { p: [-0.35, 1.4, 5.5], t: [-0.35, 0.74, 0.15], fov: 25 },
    calm1: { p: [-0.35, 1.36, 5.05], t: [-0.35, 0.75, 0.15], fov: 25 },
    face: { p: [0.25, 0.95, 2.8], t: [0.28, 0.7, 0.2], fov: 25 },
    hero: { p: [1.9, 0.5, 4.4], t: [-0.9, 1.25, 0.0], fov: 34, roll: 0.08 },
    hero2: { p: [1.7, 0.55, 4.9], t: [-0.9, 1.35, 0.0], fov: 34, roll: 0.05 },
    left: { p: [-2.4, 0.9, 6.0], t: [0.3, 1.7, -0.5], fov: 34, roll: -0.06 },
    left2: { p: [-2.1, 0.95, 6.5], t: [0.3, 1.8, -0.5], fov: 34, roll: -0.04 },
    wide: { p: [0, 1.9, 9.2], t: [0, 2.0, -1], fov: 34 },
    wide2: { p: [0, 1.9, 9.8], t: [0, 2.1, -1], fov: 34 },
    end: { p: [-0.3, 1.2, 6.2], t: [-0.3, 1.0, 0], fov: 30, roll: 0.02 },
    end2: { p: [-0.3, 1.15, 5.6], t: [-0.3, 0.95, 0], fov: 30, roll: 0.01 },
  };
  const X0 = 0.3;
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const SPL = [[0.16, 0.2, 150, 0], [0.84, 0.16, 190, 2], [0.9, 0.7, 130, 1], [0.1, 0.78, 120, 4], [0.52, 0.08, 100, 3]];

  return {
    group: root,
    update(lb, env) {
      const t = lb * SPB;
      const F = flipFx(lb, 'design', { dark: 0x1c1730 });
      const W = F.wild, since = F.since;
      const beatP = pulse(lb, 5);
      root.updateMatrixWorld(true);

      // ---- canvas & card
      easel.art.userData.tex.userData.redraw((c, w, h) => drawCanvas(c, w, h, lb));
      easel.frame.visible = lb >= Q.bow - 0.5;
      easel.frame.scale.setScalar(clamp(back(seg(lb, Q.bow - 0.5, Q.bow - 0.15)), 0.001, 2));
      if (W) stage.paint.userData.redraw((c, w, h) => drawPaint(c, w, h, lb));

      // ---- Clawd
      let pose;
      const strokeI = W ? Q.strokes.filter((s) => lb >= s).length - 1 : -1;
      const sk = strokeI >= 0 ? seg(lb, Q.strokes[strokeI], Q.strokes[strokeI] + 0.75) : 0;
      const bow = lb >= Q.bow;
      if (!W) {
        const dab = Q.dabs.reduce((a, s) => Math.max(a, Math.sin(seg(lb, s - 0.3, s + 0.25) * Math.PI) * (lb < s + 0.25 ? 1 : 0)), 0);
        const squint = lb >= Q.squint - 0.3 && lb < Q.toss - 0.3;
        const back2 = smooth(seg(lb, 3.9, Q.squint - 0.1)) * (1 - smooth(seg(lb, 6.3, 6.8)));
        const toss = seg(lb, Q.toss - 0.25, Q.toss + 0.1);
        pose = {
          pos: [X0 + back2 * 0.22, 0, -back2 * 0.05], yaw: lerp(-0.34, 0, smooth(seg(lb, 6.4, 6.8))), pitch: back2 * -0.06,
          sy: 1 + kick(lb, Q.heft, 8) * 0.12 * (lb >= Q.heft ? 1 : 0), crouch: kf(lb, [[7.5, 0], [7.9, 0.45, easeOut], [8, 0.45]]),
          look: kf(lb, [[0, [-0.9, 0.5]], [6.2, [-0.9, 0.5]], [6.6, [0, 0], o5], [8, [0, 0]]]),
          wink: squint ? 1 : 0, blink: blinkAt(t, 2.6, 0.7),
          lid: kf(lb, [[L.glint, 0], [L.glint + 0.2, 0.5, o5], [8, 0.5]]), brow: kf(lb, [[L.glint, 0], [L.glint + 0.2, 0.3, o5], [8, 0.3]]),
        };
        clawd.pose(pose);
        // the fine brush: tip dabs the canvas, then measures at arm's length, then gets tossed
        const spot = easel.art.localToWorld(v0.set(0.05 + Math.sin(lb * 2.2) * 0.05, -0.02, 0.01)).clone();
        const hold = v1.set(X0 - 0.62 + back2 * 0.25, 0.86 + back2 * 0.22, 0.42);
        const tip = hold.clone().lerp(spot, dab * (1 - back2));
        const sh = v2.set(X0 + back2 * 0.22 - 0.42, 0.55, 0.15);
        const dir = tip.clone().sub(sh).normalize();
        if (squint) dir.set(0.0, 1, 0.05).normalize();
        const base = tip.clone().addScaledVector(dir, -0.45);
        if (toss > 0) { base.x += toss * 3.2; base.y += toss * 2.6 - toss * toss * 0.8; base.z -= toss * 2.0; }
        brush.g.position.copy(base);
        brush.g.quaternion.setFromUnitVectors(v0.set(0, 1, 0), dir);
        if (toss > 0) brush.g.rotateZ(toss * 14);
        brush.g.visible = lb < Q.toss + 0.4;
        const hp = base.clone().addScaledVector(dir, 0.1);
        pose.aL = toss > 0 ? [kf(toss, [[0, 0.2], [0.5, 1.3], [1, 0.4]]), 0.6, 0, 1] : clawd.reach(-1, hp.x, hp.y, hp.z, 2.4);
        pose.aR = [-0.15, 0.75, 0, 1];
        clawd.pose(pose);
      } else if (!bow) {
        // swing with every stroke, alternating sides
        const dirS = strokeI % 2 ? -1 : 1;
        const sw = Math.sin(clamp(sk * 1.3) * Math.PI) * dirS;
        pose = {
          pos: [X0, Math.abs(Math.sin(lb * Math.PI)) * 0.07, 0], yaw: sw * 0.45, pitch: -0.05 + beatP * 0.06, roll: sw * 0.12,
          sy: 1 - beatP * 0.05 + kick(since, 0, 7) * 0.2,
          aL: [0.75 + sw * 0.5, 0.8, 0, 1.2], aR: [0.75 - sw * 0.5, 0.8, 0, 1.2],
          legs: [0, 1, 2, 3].map((i) => Math.sin(lb * Math.PI * 2 + i * 1.6) * 0.2), splay: 0.1, eye: sk > 0.2 && sk < 0.7 ? 'squeeze' : 'normal', lid: 0.3, brow: 0.2,
        };
        clawd.pose(pose);
      } else {
        const k = lb - Q.bow, d = smooth(seg(k, 0.25, 0.7)) * (1 - smooth(seg(k, 1.15, 1.5)));
        pose = { pos: [X0, 0, 0], yaw: -0.15, pitch: d * 0.55, sy: 1 + kick(k, 0, 6) * 0.1, aL: [0.2 + d * 0.5, 0.4, 0, 1], aR: [-0.2 - d * 0.3, 0.9 + d * 0.3, 0, 1], eye: 'happy' };
        clawd.pose(pose);
      }
      // beret comes off for the bow
      const bk = bow ? smooth(seg(lb - Q.bow, 0.15, 0.6)) * (1 - smooth(seg(lb - Q.bow, 1.2, 1.5))) : 0;
      cos.hat.g.position.set(bk * 0.62, bk * -0.2, bk * 0.25);
      cos.hat.g.rotation.set(0.04 + bk * 0.9, 0, 0.16 - bk * 0.8);
      palette.visible = !W;

      // ---- the roller
      const heft = lb >= Q.heft;
      roller.g.visible = heft && !bow;
      buckets.forEach((b, i) => { const k = pop(lb, Q.heft + i * 0.12, 0.35, 2.4); b.visible = k > 0.001; b.scale.setScalar(Math.max(0.001, k)); b.position.y = (1 - clamp(k)) * 0.5; });
      if (roller.g.visible) {
        const dirS = strokeI % 2 ? -1 : 1;
        const sw = W ? Math.sin(clamp(sk * 1.3) * Math.PI * 0.5 + (sk > 0.385 ? 0 : 0)) : 0;
        const ang = W ? lerp(-1.25, 1.25, smooth(clamp(sk * 1.4))) * dirS : 0.0;
        const hs = clamp(back(seg(lb, Q.heft, Q.heft + 0.35)), 0.001, 2);
        roller.g.position.set(X0 + (W ? Math.sin(ang) * 0.1 : 0.55), 0.42 + (W ? 0 : -0.42 + kick(lb, Q.heft, 5) * 0.2), W ? 0.42 : 0.45);
        roller.g.rotation.set(W ? -0.25 : 0, 0, W ? -ang : -0.1);
        roller.g.scale.setScalar(hs);
        if (strokeI >= 0) roller.coverM.color.set(INK[strokeI]);
        else roller.coverM.color.set(0xffffff);
      }
      // ---- flying paint
      let nd = 0;
      if (W && !bow) for (let i = 0; i < ND; i++) {
        const si = i % 6, at = Q.strokes[si];
        const u = (lb - at - hash(i) * 0.3) * SPB;
        if (u < 0 || u > 1.3) continue;
        const a = hash(i + 3) * Math.PI * 2, sp = 1.5 + hash(i + 5) * 3.5;
        const x = X0 + Math.cos(a) * sp * u, y = 1.6 + (1.5 + hash(i + 7) * 3) * u - 5.5 * u * u, z = 0.5 + Math.sin(a) * sp * u * 0.7;
        if (y < 0.02) continue;
        const r = 0.03 + hash(i + 9) * 0.05;
        drops.set(nd, x, y, z, 0, 0, 0, r, r * 1.3, r);
        drops.color(nd, INK[si]);
        nd++;
      }
      drops.commit(nd);

      // ---- camera
      let cam;
      if (!W) cam = lb < L.stop ? mixCam(CAM.calm0, CAM.calm1, lb / L.stop) : mixCam(CAM.calm1, CAM.face, smooth(seg(lb, 6.3, 7.9)));
      else if (since < 2) cam = mixCam(CAM.hero, CAM.hero2, since / 2);
      else if (since < 4) cam = mixCam(CAM.left, CAM.left2, (since - 2) / 2);
      else if (since < 6) cam = mixCam(CAM.wide, CAM.wide2, (since - 4) / 2);
      else cam = mixCam(CAM.end, CAM.end2, smooth(seg(since, 6, 8)));
      const hits = W && !bow ? Q.strokes.reduce((a, s) => Math.max(a, kick(lb, s, 4)), 0) : 0;
      cam = shakeCam(cam, t, Math.max(F.trauma * 0.9, hits * 0.5), W ? 0.03 : 0.012);

      // ---- lettering + paint on the lens
      wipeIn(env.ov, lb, 'design');
      if (!W && lb >= L.glint) {
        const [sx, sy] = project(cam, X0 + 0.27, 0.68, 0.3);
        sparkle(env.ov, sx, sy, seg(lb, L.glint, L.glint + 0.45), 130, '#ffffff');
      }
      if (W && lb >= Q.splat && !env.flash) {
        const g = env.ov.g;
        env.ov.used = true;
        SPL.forEach(([x, y, r, ci], i) => {
          const k = lb - Q.splat - i * 0.12;
          if (k <= 0) return;
          const e = back(clamp(k / 0.25)), R = rng(i * 17 + 3);
          g.fillStyle = INKS[ci];
          g.globalAlpha = 1 - seg(lb, L.out, L.out + 0.3);
          g.beginPath();
          for (let j = 0; j <= 28; j++) {
            const a = (j / 28) * 6.283, rr = r * e * (0.8 + 0.16 * Math.sin(a * 3 + i * 2) + 0.1 * Math.sin(a * 7 + i * 5) + R() * 0.1);
            const px = x * 1920 + Math.cos(a) * rr, py = y * 1080 + Math.sin(a) * rr * 0.9;
            j ? g.lineTo(px, py) : g.moveTo(px, py);
          }
          g.fill();
          for (let d = 0; d < 3; d++) {
            const dx = x * 1920 + (R() - 0.5) * r * 1.2, len = clamp(k / 2.5) * (80 + R() * 200), lw = 12 + R() * 16;
            g.beginPath();
            g.roundRect(dx - lw / 2, y * 1080, lw, r * 0.6 + len, lw / 2);
            g.fill();
          }
          for (let d = 0; d < 6; d++) {
            const a = R() * 6.283, dist = r * (1.25 + R() * 0.9) * e;
            g.beginPath();
            g.arc(x * 1920 + Math.cos(a) * dist, y * 1080 + Math.sin(a) * dist, 6 + R() * 16, 0, 7);
            g.fill();
          }
          g.globalAlpha = 1;
        });
      }
      lettering(env.ov, lb, 'design', env);

      const fx = {
        ...F.fx, bloom: 0.25, bloomT: 2.4, aperture: W ? 1.2 : 3.2, focus: Math.hypot(cam.p[0] - X0, cam.p[1] - 0.6, cam.p[2] - 0.2),
        vig: W ? 0.16 : 0.14, ca: W ? 1.0 + F.trauma * 3 + hits : 0.6, aoTint: 0x4a4468, sat: W ? 1.12 : 1.04, exposure: 0.96,
      };
      return { cam, look: W ? wild : calm, fx, lightFocus: [X0, 0.5, 0] };
    },
  };
}
