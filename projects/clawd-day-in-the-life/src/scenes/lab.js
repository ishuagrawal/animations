// 2:00 PM — the lab. Dario runs the day's experiments: the invisible watermark, the effort dial,
// the shrinking usage limit, a quick tour of the incident shelf, and finally the reset button.
import * as THREE from 'three';
import { box, cyl, ball, group, lights, moveCam, kf, seg, easeOut, easeIn, easeIO, back, bump, sign, panel, glow, mat, C, lerp, FONT, MONO, rr, rng, spring, burst, clamp } from '../kit.js';
import { studio } from '../sets.js';
import { makeClaude, blinkAt } from '../claude.js';
import { dario } from '../people.js';
import { tiles, texMat } from '../tex.js';
import { rack } from '../props.js';

const X1 = 16, X2 = 32, G1 = 48, G2 = 58, G3 = 68;
const STEEL = 0xaab4c4, DARK = 0x262a44;

export function make() {
  const scene = new THREE.Scene();
  studio(scene, 0x1f1c3c, 0x3b3668, { floor: 0x2d3560, near: 13, far: 40, y: 0 });
  const L = lights(scene, { sun: 0xfff0e0, sunI: 2.3, dir: [4, 9, 7], sky: 0xc4d2ff, ground: 0x565a8c, hemi: 1.15, area: 8 });
  const tealL = new THREE.PointLight(0x4fe0d0, 14, 12);
  const pinkL = new THREE.PointLight(0xff6ab0, 14, 12);
  scene.add(tealL, pinkL);
  const R = rng(41);

  // ---- the long back wall + repeating decor ----
  box(scene, 100, 4.6, 0.3, texMat(tiles('#4a5688', '#39446f', 12, 6, { repeat: [14, 1], accent: '#5f6cb0', seed: 4 })), 34, 2.3, -2.75, { r: 0, cast: false });
  const leds = [];
  for (const py of [0.75, 3.15]) cyl(scene, 0.07, 0.07, 100, py > 2 ? 0xff6ab0 : 0x5fe8d8, 34, py, -2.52, { seg: 8, cast: false }).rotation.z = Math.PI / 2;
  box(scene, 100, 0.5, 0.34, 0x39446f, 34, 0.25, -2.74, { r: 0, cast: false });
  box(scene, 100, 0.08, 0.06, glow(0x5fe8d8, 1.2), 34, 3.9, -2.58, { r: 0, cast: false });
  const FL = [0xff6ab0, 0x5fe8d8, 0xffd166, 0xb69ae0, 0x8fd0f0];
  function flasks(x, y, n = 5) {
    box(scene, n * 0.42 + 0.2, 0.06, 0.34, 0xe9edf5, x, y, -2.42, { r: 0.015 });
    for (let i = 0; i < n; i++) {
      const c = FL[Math.floor(R() * 5)], fx = x - (n - 1) * 0.21 + i * 0.42;
      if (R() < 0.5) {
        ball(scene, 0.13, mat(c, { emissive: c, ei: 1.1, rough: 0.2 }), fx, y + 0.16, -2.42, { cast: false });
        cyl(scene, 0.04, 0.04, 0.16, 0xdfe8f5, fx, y + 0.34, -2.42, { seg: 10, cast: false });
      } else cyl(scene, 0.07, 0.1, 0.3 + R() * 0.12, mat(c, { emissive: c, ei: 1.0, rough: 0.2 }), fx, y + 0.19, -2.42, { seg: 12, cast: false });
    }
  }
  for (const bx of [0, X1, X2, G1, G2, G3]) {
    flasks(bx - 3.6, 2.9, 4);
    flasks(bx + 3.9, 2.2, 3);
    cyl(scene, 1.9, 1.9, 0.02, 0x3a4578, bx, 0.012, 0.2, { seg: 40, cast: false });
    for (const px of [-5.6, 5.6]) cyl(scene, 0.09, 0.09, 4.6, 0x6a78a8, bx + px, 2.3, -2.5, { seg: 8 });
    for (const [rx, rh] of [[-4.9, 2.3], [5.0, 1.9]]) leds.push(...rack(scene, bx + rx, 0, -2.1, 0.9, rh, 0.6, bx + rx * 3).leds);
    // warning chevrons round the work area
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; const ch = box(scene, 0.5, 0.012, 0.16, k % 2 ? 0xffd23f : 0x1c1a34, bx + Math.cos(a) * 2.15, 0.02, 0.2 + Math.sin(a) * 2.15, { r: 0, cast: false }); ch.rotation.y = -a + Math.PI / 2; }
    // a coil that crackles in the corner
    const coil = group(scene, bx - 4.0, 0, -1.2);
    cyl(coil, 0.3, 0.36, 0.3, 0x6a78a8, 0, 0.15, 0, { seg: 14 });
    for (let k = 0; k < 6; k++) cyl(coil, 0.16, 0.16, 0.08, k % 2 ? 0xe07a48 : 0xb9c2cc, 0, 0.4 + k * 0.14, 0, { seg: 12 });
    const orb = ball(coil, 0.2, mat(0xbfe6ff, { emissive: 0x8fd0ff, ei: 2 }), 0, 1.45, 0, { cast: false });
    leds.push({ m: orb.material, ph: bx, sp: 23 });
  }
  for (const gx of [G1, G2, G3]) sign(scene, 'DAYS SINCE LAST INCIDENT:  0', 0.26, { bg: '#1c1a34', color: '#ff8a7a', radius: 10, glow: 0.8, weight: 700 }, gx + 0.6, 3.45, -2.57);
  const titles = [[0, 'LAB 3'], [X1, 'EXP. 01 — INVISIBLE WATERMARK'], [X2, 'EXP. 03 — USAGE LIMITS']];
  titles.forEach(([x, s]) => sign(scene, s, 0.34, { bg: '#1c1a34', color: '#7ff0e0', radius: 10, glow: 0.7, weight: 600 }, x + (x === 0 ? -3.2 : 0), 3.45, -2.57));

  // ---- cast ----
  const cl = makeClaude();
  cl.root.rotation.order = 'YXZ';
  scene.add(cl.root);
  const capG = group(cl.top);
  box(capG, 0.46, 0.06, 0.34, STEEL, 0, 0.03, 0, { r: 0.02, metal: 0.4, rough: 0.4 });
  const bulbs = [-0.14, 0, 0.14].map((x) => ball(capG, 0.035, mat(0x5fe8d8, { emissive: 0x5fe8d8, ei: 2 }), x, 0.085, 0, { cast: false }));
  box(capG, 0.02, 0.2, 0.02, 0x3a3f58, 0.2, 0.13, -0.1, { r: 0 });
  ball(capG, 0.03, 0xff6ab0, 0.2, 0.24, -0.1);
  const note = panel(cl.hip, 0.24, 0.2, 240, (g, w, h) => {
    g.fillStyle = '#ffe26a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a3320';
    g.font = `700 ${h * 0.34}px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('≤ 25', w / 2, h * 0.42);
    g.fillText('words', w / 2, h * 0.8);
  }, 0, 0.43, 0.245);
  note.rotation.z = 0.09;
  const wm = panel(cl.hip, 0.79, 0.49, 632, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#d7a8ff';
    g.font = `700 34px ${FONT}`;
    g.translate(w / 2, h / 2);
    g.rotate(-0.35);
    for (let j = -4; j <= 4; j++) for (let i = -3; i <= 3; i++) g.fillText('✳ CLAUDE', i * 230 + (j % 2) * 115 - 80, j * 62);
  }, 0, 0.25, 0.2325, { glow: 1.2, alpha: true });
  wm.material.opacity = 0;
  wm.material.depthWrite = false;

  const da = dario();
  scene.add(da.root);
  const clip = group(da.handL, 0, -0.02, 0.1);
  box(clip, 0.24, 0.32, 0.02, 0x8a6a4a, 0, 0, 0, { r: 0.01 });
  box(clip, 0.2, 0.26, 0.022, 0xffffff, 0, -0.01, 0.003, { r: 0, cast: false });
  box(clip, 0.1, 0.04, 0.03, STEEL, 0, 0.15, 0.005, { r: 0.01, metal: 0.5 });
  const place = (o, x, y, z, ry = 0) => { o.root.position.set(x, y, z); o.root.rotation.set(0, ry, 0); };

  // ---- BAY 0: pedestal, claw, dial, monitor ----
  cyl(scene, 0.85, 0.95, 0.8, 0xe9edf5, 0, 0.4, 0, { seg: 32 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.035, 8, 48), glow(0x5fe8d8, 1.3));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.81;
  scene.add(ring);
  const claw = group(scene, 0, 6, 0);
  box(claw, 0.06, 12, 0.06, 0x4a4652, 0, 6.3, 0, { r: 0, cast: false });
  cyl(claw, 0.22, 0.28, 0.3, 0xffd23f, 0, 0.3, 0, { seg: 16, metal: 0.3, rough: 0.4 });
  const prongs = [0, 1, 2].map((i) => {
    const pv = group(claw, 0, 0.18, 0);
    pv.rotation.y = (i / 3) * Math.PI * 2 + 0.5;
    const arm = group(pv, 0.2, 0, 0);
    box(arm, 0.1, 0.5, 0.12, 0x8a929e, 0.12, -0.2, 0, { r: 0.03, metal: 0.5, rough: 0.35 }).rotation.z = 0.5;
    box(arm, 0.1, 0.4, 0.12, 0x8a929e, 0.2, -0.56, 0, { r: 0.03, metal: 0.5, rough: 0.35 }).rotation.z = -0.45;
    return arm;
  });
  // whiteboard
  panel(scene, 2.2, 1.3, 660, (g, w, h) => {
    g.fillStyle = '#fbfbf6';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3a4a8a';
    g.lineWidth = 5;
    g.font = `600 44px ${FONT}`;
    g.fillStyle = '#3a4a8a';
    g.fillText('today:', 30, 60);
    g.font = `500 36px ${FONT}`;
    ['1. watermark', '2. effort dial', '3. limits', '4. be nice to Claude'].forEach((s, i) => g.fillText(s, 46, 120 + i * 52));
    g.strokeStyle = '#e5564e';
    g.beginPath();
    g.moveTo(400, 300); g.lineTo(440, 220); g.lineTo(490, 260); g.lineTo(540, 130); g.lineTo(610, 170);
    g.stroke();
    g.beginPath();
    g.arc(520, 80, 40, 0, 7);
    g.stroke();
  }, 3.6, 1.9, -2.58);
  box(scene, 2.3, 1.4, 0.04, 0xe9edf5, 3.6, 1.9, -2.6, { r: 0.02, cast: false });
  // effort dial
  const dial = group(scene, -2.5, 0, -0.5);
  box(dial, 0.3, 1.0, 0.3, 0x6a78a8, 0, 0.5, 0, { r: 0.04 });
  box(dial, 1.5, 1.3, 0.2, 0x8a96c4, 0, 1.55, 0, { r: 0.08 });
  panel(dial, 1.4, 1.2, 700, (g, w, h) => {
    g.fillStyle = '#1c1f3a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `700 54px ${FONT}`;
    g.fillText('REASONING EFFORT', w / 2, 74);
    const cx = w / 2, cy = h * 0.74, r = 250;
    [['#e5564e', Math.PI, Math.PI * 1.33], ['#ffd166', Math.PI * 1.33, Math.PI * 1.67], ['#5fc98a', Math.PI * 1.67, Math.PI * 2]].forEach(([c, a, b]) => {
      g.strokeStyle = c;
      g.lineWidth = 46;
      g.beginPath();
      g.arc(cx, cy, r, a + 0.02, b - 0.02);
      g.stroke();
    });
    g.font = `700 36px ${FONT}`;
    g.fillText('LOW', cx - 250, cy + 60);
    g.fillText('MEDIUM', cx, cy - 170);
    g.fillText('HIGH', cx + 250, cy + 60);
  }, 0, 1.55, 0.105);
  const needle = group(dial, 0, 1.25, 0.13);
  box(needle, 0.05, 0.5, 0.03, 0xffffff, 0, 0.25, 0, { r: 0.01, cast: false });
  cyl(needle, 0.12, 0.12, 0.08, 0xe5564e, 0, 0, 0.03, { seg: 20 }).rotation.x = Math.PI / 2;
  needle.rotation.z = -1.05;
  // quality monitor
  const qm = group(scene, 2.55, 0, -0.7);
  box(qm, 0.14, 1.2, 0.14, 0x6a78a8, 0, 0.6, 0, { r: 0.03 });
  box(qm, 1.9, 1.2, 0.1, DARK, 0, 1.75, 0, { r: 0.05 });
  const drawGraph = (k) => (g, w, h) => {
    g.fillStyle = '#14162a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7ff0e0';
    g.font = `700 40px ${FONT}`;
    g.fillText('QUALITY', 30, 56);
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 2;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(30, 80 + i * 60); g.lineTo(w - 30, 80 + i * 60); g.stroke(); }
    g.lineWidth = 9;
    g.lineJoin = 'round';
    g.strokeStyle = k > 0.45 ? '#ff6a5a' : '#7ff0e0';
    g.beginPath();
    const n = 60;
    for (let i = 0; i <= n * clamp(0.4 + k * 0.6); i++) {
      const u = i / n;
      const drop = u > 0.4 ? Math.min(1, (u - 0.4) * 4) : 0;
      const y = 150 + drop * 170 + Math.sin(u * 40) * 8;
      i ? g.lineTo(30 + u * (w - 60), y) : g.moveTo(30, y);
    }
    g.stroke();
  };
  const graph = panel(qm, 1.8, 1.1, 720, drawGraph(0), 0, 1.75, 0.055, { glow: 1.1 });
  let graphK = -1;
  const posts = ['did Claude get dumber?', 'is it nerfed??', 'it forgot what it just did'].map((s, i) =>
    sign(scene, s, 0.22, { bg: '#fffaf2', color: '#2a2233', radius: 40, weight: 500, glow: 0.35 }, [0.75, 2.35, 2.3][i], [2.9, 2.5, 0.95][i], 0.2));
  const pm = sign(scene, 'POSTMORTEM: 3 changes, all reverted', 0.2, { bg: '#5fc98a', color: '#12331f', radius: 40, weight: 600, glow: 0.4 }, 1.3, 2.7, 0.4);
  // thought gears over Claude's head
  const gearG = group(scene, 0.95, 2.55, -0.2);
  const cloud = box(gearG, 1.15, 0.8, 0.08, 0xffffff, 0, 0, -0.06, { r: 0.04, cast: false });
  ball(scene, 0.07, 0xffffff, 0.42, 1.92, -0.1, { cast: false });
  const dot2 = ball(scene, 0.11, 0xffffff, 0.56, 2.1, -0.15, { cast: false });
  const gears = [[-0.26, 0.05, 0.24, 0xffd166], [0.16, -0.1, 0.2, 0x5fe8d8], [0.3, 0.2, 0.14, 0xff6ab0]].map(([x, y, r, c], i) => {
    const g = group(gearG, x, y, 0);
    cyl(g, r, r, 0.05, c, 0, 0, 0, { seg: 20, cast: false }).rotation.x = Math.PI / 2;
    for (let k = 0; k < 8; k++) {
      const t = box(g, r * 0.36, r * 0.36, 0.05, c, Math.cos((k / 8) * 6.283) * r, Math.sin((k / 8) * 6.283) * r, 0, { r: 0.01, cast: false });
      t.rotation.z = (k / 8) * 6.283;
    }
    cyl(g, r * 0.3, r * 0.3, 0.06, 0xffffff, 0, 0, 0, { seg: 12, cast: false }).rotation.x = Math.PI / 2;
    return { g, dir: i % 2 ? -1 : 1, r };
  });
  let gearA = 0, lastT = 0;

  // ---- BAY 1: printer, belt, UV lamp ----
  const b1 = group(scene, X1, 0, 0);
  box(b1, 6.4, 0.7, 0.9, 0x6a78a8, 0, 0.35, -0.1, { r: 0.05 });
  box(b1, 6.4, 0.08, 0.8, 0x2a2e48, 0, 0.74, -0.1, { r: 0.02 });
  const rollers = [];
  for (let x = -3; x <= 3; x += 0.5) rollers.push(box(b1, 0.05, 0.09, 0.8, 0x3a4068, x, 0.745, -0.1, { r: 0, cast: false }));
  const printer = group(b1, -2.55, 0.78, -0.1);
  box(printer, 0.8, 0.5, 0.7, 0xe9edf5, 0, 0.25, 0, { r: 0.06 });
  box(printer, 0.1, 0.05, 0.5, DARK, 0.4, 0.14, 0, { r: 0, cast: false });
  ball(printer, 0.03, glow(0x5fc98a, 3), 0.25, 0.4, 0.36, { cast: false });
  box(b1, 0.56, 0.5, 0.44, 0x6f8fd8, -3.05, 1.03, -0.1, { r: 0.05 }); // booster seat
  const hood = group(b1, 1.0, 0.78, -0.1);
  for (const s of [-1, 1]) box(hood, 0.1, 1.25, 0.1, STEEL, s * 0.5, 0.62, -0.52, { r: 0.02, metal: 0.4 });
  box(hood, 1.2, 0.16, 1.2, STEEL, 0, 1.3, 0, { r: 0.05, metal: 0.4 });
  const uv = box(hood, 1.0, 0.05, 0.9, mat(0x3a2a5a, { emissive: 0xa050ff, ei: 0 }), 0, 1.2, 0, { r: 0.02, cast: false });
  const uvL = new THREE.PointLight(0xa050ff, 0, 5);
  uvL.position.set(X1 + 1.0, 1.7, 0.1);
  scene.add(uvL);
  const uvCone = box(hood, 1.0, 1.1, 0.9, new THREE.MeshBasicMaterial({ color: 0xa050ff, transparent: true, opacity: 0, depthWrite: false }), 0, 0.62, 0, { r: 0, cast: false, recv: false });
  const sw = group(b1, 2.2, 0.78, 0.25);
  box(sw, 0.3, 0.2, 0.2, 0xffd23f, 0, 0.1, 0, { r: 0.03 });
  const swL = box(sw, 0.05, 0.22, 0.05, 0xe5564e, 0, 0.26, 0, { r: 0.02 });
  const pages = [0, 1, 2, 3, 4, 5].map((i) => {
    const g = group(b1, 0, 0.795, -0.1);
    panel(g, 0.42, 0.56, 210, (c, w, h) => {
      c.fillStyle = '#fffdf7';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#b9b2c4';
      for (let k = 0; k < 9; k++) c.fillRect(22, 26 + k * 28, w - 44 - ((k * 37 + i * 13) % 60), 9);
    }).rotation.x = -Math.PI / 2;
    const mark = panel(g, 0.42, 0.56, 210, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#d7a8ff';
      c.font = `700 30px ${FONT}`;
      c.translate(w / 2, h / 2);
      c.rotate(-0.5);
      for (let j = -3; j <= 3; j++) c.fillText('✳ CLAUDE ✳ CLAUDE', -200 + (j % 2) * 50, j * 54);
    }, 0, 0.004, 0, { glow: 1.4, alpha: true });
    mark.rotation.x = -Math.PI / 2;
    mark.material.opacity = 0;
    mark.material.depthWrite = false;
    g.rotation.y = Math.PI / 2;
    return { g, mark };
  });

  // ---- BAY 2: treadmill, tank, lever, reset button, clock ----
  const b2 = group(scene, X2, 0, 0);
  const tm = group(b2, -1.3, 0, 0.2);
  box(tm, 1.9, 0.26, 0.9, 0x6a78a8, 0, 0.13, 0, { r: 0.06 });
  const belt = box(tm, 1.7, 0.03, 0.72, 0x2a2e48, 0, 0.27, 0, { r: 0.01, cast: false });
  const stripes = [0, 1, 2, 3, 4, 5].map(() => box(tm, 0.06, 0.032, 0.72, 0x4a5078, 0, 0.271, 0, { r: 0, cast: false }));
  for (const s of [-1, 1]) box(tm, 0.06, 0.9, 0.06, STEEL, 0.85, 0.7, s * 0.4, { r: 0.02, metal: 0.4 });
  box(tm, 0.08, 0.08, 0.9, STEEL, 0.85, 1.15, 0, { r: 0.03, metal: 0.4 });
  const cable = box(b2, 1.3, 0.05, 0.05, 0xffd23f, 0.3, 0.06, 0.2, { r: 0.02, cast: false });
  const tank = group(b2, 1.5, 0, -0.3);
  cyl(tank, 0.7, 0.75, 0.3, 0x6a78a8, 0, 0.15, 0, { seg: 28 });
  const TH = 2.1;
  const glassM = new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, TH, 28, 1, true), glassM);
  glass.position.y = 0.3 + TH / 2;
  tank.add(glass);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1, 28), mat(0xf08c55, { emissive: 0xf06a30, ei: 0.7, rough: 0.3 }));
  tank.add(liquid);
  const cap = group(tank, 0, 0.3 + TH, 0);
  cyl(cap, 0.66, 0.66, 0.12, DARK, 0, 0.06, 0, { seg: 28 });
  box(cap, 0.1, 3, 0.1, STEEL, 0, 1.6, 0, { r: 0.02, metal: 0.4 });
  const tag = sign(cap, '−17%', 0.26, { bg: '#e5564e', color: '#fff', radius: 12, weight: 700, glow: 0.6 }, 0.95, 0.1, 0.3);
  for (let i = 0; i <= 10; i++) box(tank, i % 5 ? 0.1 : 0.18, 0.02, 0.02, 0xffffff, 0.56, 0.3 + (i / 10) * TH, 0.3, { r: 0, cast: false });
  sign(tank, 'WEEKLY LIMIT', 0.2, { bg: '#262a44', color: '#fff', radius: 10, weight: 700 }, 0, 0.16, 0.76);
  const lever = group(b2, 3.0, 0, 0.5);
  box(lever, 0.4, 0.3, 0.4, 0xffd23f, 0, 0.15, 0, { r: 0.04 });
  const leverArm = group(lever, 0, 0.3, 0);
  box(leverArm, 0.06, 0.9, 0.06, STEEL, 0, 0.45, 0, { r: 0.02, metal: 0.4 });
  ball(leverArm, 0.09, 0xe5564e, 0, 0.92, 0);
  const drawAlarm = (ok) => (g, w, h) => {
    g.fillStyle = ok ? '#123a24' : '#3a1418';
    rr(g, 0, 0, w, h, 26);
    g.fill();
    g.textAlign = 'center';
    g.fillStyle = ok ? '#7dffb0' : '#ff6a5a';
    g.font = `700 ${h * 0.4}px ${FONT}`;
    g.fillText(ok ? 'LIMITS RESET ✓' : 'LIMIT REACHED', w / 2, h * 0.46);
    g.fillStyle = ok ? '#c8ffe0' : '#ffb0a6';
    g.font = `500 ${h * 0.24}px ${FONT}`;
    g.fillText(ok ? 'sorry about that' : 'resets in 4h 59m', w / 2, h * 0.8);
  };
  const alarm = panel(b2, 2.6, 0.9, 780, drawAlarm(false), -0.9, 2.12, 0.3, { glow: 1.5, alpha: true });
  let alarmOk = false;
  const reset = group(b2, 0.35, 0, 1.0);
  box(reset, 0.6, 0.75, 0.6, 0xffd23f, 0, 0.375, 0, { r: 0.05 });
  for (let i = 0; i < 4; i++) box(reset, 0.1, 0.752, 0.602, 0x262a44, -0.225 + i * 0.15, 0.375, 0, { r: 0, cast: false }).rotation.z = 0.0;
  const btn = cyl(reset, 0.22, 0.24, 0.14, mat(0xe5564e, { emissive: 0xff2a1a, ei: 0.5 }), 0, 0.82, 0, { seg: 24 });
  sign(reset, 'RESET', 0.13, { bg: '#262a44', color: '#fff', radius: 8, weight: 700 }, 0, 0.5, 0.305);
  const confetti = burst(scene, 90, [0xff6ab0, 0x5fe8d8, 0xffd166, 0xf08c55, 0xb69ae0, 0xffffff], 77, { size: 0.07, up: 5.2, spread: 2.3, gravity: 5, flat: true, stagger: 0.25 });
  const wallClock = panel(b2, 1.5, 0.6, 450, (g, w, h) => {
    g.fillStyle = '#14162a';
    rr(g, 0, 0, w, h, 20);
    g.fill();
    g.fillStyle = '#ffb02e';
    g.font = `700 ${h * 0.62}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('6:00 PM', w / 2, h / 2 + 4);
  }, -3.6, 2.2, -2.56, { glow: 1.3, alpha: true });

  // ---- incident shelf: three quick gags ----
  // 1) the source-map box
  box(scene, 2.4, 0.08, 0.6, 0xe9edf5, G1 - 0.6, 1.7, -2.3, { r: 0.02 });
  box(scene, 0.5, 0.4, 0.4, 0xb9905a, G1 - 1.4, 1.94, -2.3, { r: 0.02 });
  const smap = group(scene);
  box(smap, 0.7, 0.5, 0.5, 0xc9a06a, 0, 0, 0, { r: 0.02 });
  box(smap, 0.72, 0.1, 0.52, 0xb98a50, 0, 0.2, 0, { r: 0.01, cast: false });
  sign(smap, 'cli.js.map', 0.14, { bg: '#fffdf7', color: '#2a2233', radius: 6, font: MONO, weight: 700 }, 0, -0.03, 0.256);
  const papers = burst(scene, 44, [0xffffff, 0xfff6e0, 0xe9edf5], 5, { size: 0.16, up: 3.0, spread: 1.7, gravity: 6.5, flat: true });
  // 2) the unplugged lobster
  const lob = group(scene, G2 + 0.95, 0, 0.2);
  const lobBody = group(lob, 0, 0.22, 0);
  box(lobBody, 0.55, 0.3, 0.42, 0xe5463e, 0, 0.15, 0, { r: 0.08 });
  box(lobBody, 0.3, 0.2, 0.34, 0xd43a34, -0.36, 0.1, 0, { r: 0.06 });
  box(lobBody, 0.22, 0.06, 0.4, 0xd43a34, -0.56, 0.06, 0, { r: 0.02 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(lob, 0.05, 0.22, 0.05, 0xc2332e, -0.15 + i * 0.16, 0.11, s * 0.22, { r: 0.015 });
  const lobClaws = [-1, 1].map((s) => {
    const pv = group(lobBody, 0.2, 0.2, s * 0.24);
    box(pv, 0.3, 0.08, 0.08, 0xe5463e, 0.15, 0, 0, { r: 0.03 });
    box(pv, 0.22, 0.2, 0.14, 0xf0584e, 0.38, 0.03, 0, { r: 0.05 });
    return pv;
  });
  const lobEyes = [-1, 1].map((s) => {
    box(lobBody, 0.03, 0.14, 0.03, 0xc2332e, 0.2, 0.36, s * 0.1, { r: 0 });
    return ball(lobBody, 0.05, mat(0xffffff, { emissive: 0x7dffb0, ei: 2 }), 0.2, 0.45, s * 0.1, { cast: false });
  });
  const wire = box(scene, 1.0, 0.045, 0.045, 0x262a44, G2 + 0.1, 0.42, 0.2, { r: 0.02, cast: false });
  const plug = box(scene, 0.14, 0.12, 0.12, 0xffd23f, G2 + 0.1, 0.42, 0.2, { r: 0.03 });
  const hand = group(scene);
  box(hand, 0.2, 1.4, 0.22, 0xffffff, 0, 0.85, 0, { r: 0.05 });
  box(hand, 0.19, 0.2, 0.2, 0xedc09c, 0, 0.08, 0, { r: 0.06 });
  const sparks = burst(scene, 14, [0xffd166, 0xffffff], 12, { size: 0.04, up: 1.8, spread: 1.2, gravity: 7, mat: { emissive: 0xffd166, ei: 3 } });
  // 3) the stamped crate
  const crate = group(scene, G3, 0, 0);
  box(crate, 1.5, 1.0, 0.9, 0xc99562, 0, 0.5, 0, { r: 0.03 });
  for (let i = 0; i < 4; i++) box(crate, 1.52, 0.04, 0.92, 0x9a6a42, 0, 0.14 + i * 0.25, 0, { r: 0, cast: false });
  for (const s of [-1, 1]) box(crate, 0.1, 1.02, 0.92, 0xb07a4a, s * 0.7, 0.5, 0, { r: 0.01, cast: false });
  const stampMark = panel(crate, 1.25, 0.5, 750, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#d02a20';
    g.lineWidth = 14;
    rr(g, 12, 12, w - 24, h - 24, 22);
    g.stroke();
    g.fillStyle = '#d02a20';
    g.font = `700 ${h * 0.34}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.letterSpacing = '4px';
    g.fillText('SUPPLY CHAIN', w / 2, h * 0.33);
    g.fillText('RISK', w / 2, h * 0.69);
  }, 0, 0.52, 0.462, { alpha: true });
  stampMark.rotation.z = -0.1;
  const stamp = group(scene);
  box(stamp, 1.35, 0.6, 0.16, 0x4a3a2a, 0, 0, 0, { r: 0.03 });
  box(stamp, 1.2, 0.5, 0.06, 0xd02a20, 0, 0, -0.1, { r: 0.02, cast: false });
  cyl(stamp, 0.14, 0.16, 0.9, 0x5a6a3a, 0, 0, 0.5, { seg: 14 }).rotation.x = Math.PI / 2;
  box(stamp, 0.34, 0.34, 1.6, 0x5a6a3a, 0, 0, 1.7, { r: 0.08 });

  return {
    scene,
    update(t, cam, ov) {
      const dt = clamp(t - lastT, 0, 0.1);
      lastT = t;
      let bx = 0, fx = { focus: 0.5, band: 0.26, blur: 0.9 };
      const p = { blink: blinkAt(t, 2.6, 0.2), look: [0, 0] };
      const d = { armL: 0.9, outL: 0.1 }; // Dario: clipboard held up by default
      let effort = 1; // 1 = HIGH, 0.5 = MEDIUM
      let cpos = [0, 0.8, 0, 0], tip = 0;
      note.visible = false;
      wm.material.opacity = 0;
      claw.visible = t < 2.4;
      gearG.visible = dot2.visible = false;
      posts.forEach((s) => (s.visible = false));
      pm.visible = false;
      hand.visible = false;
      alarm.visible = false;
      cap.position.y = 0.3 + TH;

      if (t < 2.4) {
        // ---- arrival ----
        const drop = easeOut(seg(t, 0, 1.3)), rel = seg(t, 1.3, 1.6);
        const y = lerp(4.6, 0.8, drop);
        claw.position.set(0, y + 0.75 + easeIn(seg(t, 1.6, 2.4)) * 5, 0);
        prongs.forEach((pr) => (pr.rotation.z = lerp(-0.12, 0.55, rel)));
        cpos = [0, y, 0, 0];
        p.tilt = Math.sin(t * 5) * 0.1 * (1 - drop);
        p.sy = t > 1.3 ? lerp(0.82, 1, spring(seg(t, 1.3, 1.8), 1.6, 5)) : 1.05;
        p.wide = 0.6; p.look = [kf(t, [[1.5, 0], [1.9, 1]]), kf(t, [[1.5, 0], [1.9, -0.8]])];
        place(da, 2.1, 0, 0.5, kf(t, [[0.5, Math.PI * 0.9], [1.1, -0.75]]));
        d.armR = kf(t, [[1.5, 0], [1.75, 2.3], [2.0, 2.3], [2.3, 0]]); // adjusts his glasses
        d.outR = -0.25 * bump(t, 1.5, 2.3);
        d.nod = bump(t, 1.9, 2.3) * 0.2;
        moveCam(cam, { p: [1.2, 1.9, 7.2], t: [0.7, 1.5, 0], fov: 32 }, { p: [1.0, 1.7, 6.2], t: [0.7, 1.35, 0], fov: 32 }, easeIO(seg(t, 0, 2.4)));
        ov.chip('2:00 PM', 'The Lab', t - 0.4, 1.5);
      } else if (t < 7.2) {
        // ---- EXP 01: the invisible watermark ----
        bx = X1;
        const u = t - 2.4;
        const on = u > 1.1;
        const flick = on ? 1 : 0;
        uv.material.emissiveIntensity = flick * (1.8 + Math.sin(t * 40) * 0.2);
        uvL.intensity = flick * 2.5;
        uvCone.material.opacity = flick * 0.06;
        swL.rotation.z = on ? -0.6 : 0.6;
        const close = u > 2.2;
        pages.forEach((pg, i) => {
          const x = -2.1 + ((u * 1.5 + i * 1.0) % 6.0);
          pg.g.position.x = x;
          pg.g.visible = x < 3.0 && !close;
          pg.mark.material.opacity = flick * clamp(1 - Math.abs(x - 1.0) / 0.75);
        });
        rollers.forEach((r, i) => (r.position.x = -3 + ((i * 0.5 + u * 1.5) % 6.5)));
        if (!close) {
          cpos = [X1 - 3.05, 1.28, -0.1, Math.PI / 2 - 0.5];
          p.fwdL = 1.0 + Math.sin(t * 26) * 0.3; p.fwdR = 1.0 + Math.cos(t * 28) * 0.3;
          p.look = [0.5, 0.2];
          place(da, X1 + 2.75, 0, 0.75, -1.0);
          d.armR = kf(u, [[0.7, 0], [1.05, 1.5], [1.3, 1.2], [1.8, 0]]);
          d.turn = kf(u, [[0.5, 0.6], [1.4, 0.2]]);
          moveCam(cam, { p: [X1 + 0.6, 2.2, 6.3], t: [X1, 1.2, -0.2], fov: 32 }, { p: [X1 + 0.3, 2.0, 5.6], t: [X1, 1.15, -0.2], fov: 32 }, seg(u, 0, 2.2));
          fx = { focus: 0.5, band: 0.3, blur: 0.8 };
        } else {
          // he rides the belt under the lamp himself — and the mark is on him too
          const x = lerp(-0.4, 2.0, seg(u, 2.2, 4.8));
          cpos = [X1 + x, 0.79, -0.1, 0.25];
          const under = clamp(1 - Math.abs(x - 1.0) / 0.8);
          wm.material.opacity = under;
          p.look = [0, kf(u, [[2.9, 0], [3.2, 1], [4.0, 1], [4.3, 0]])];
          p.wide = kf(u, [[2.9, 0], [3.2, 1], [4.4, 0.6]]);
          p.sy = 1 - bump(u, 3.1, 3.4) * 0.08;
          p.armL = p.armR = kf(u, [[3.1, 0], [3.4, 0.8], [4.2, 0.8], [4.6, 0]]);
          p.blink = 0;
          place(da, X1 + 2.75, 0, 0.75, -1.0);
          d.armR = 1.3 + Math.sin(u * 22) * 0.12; // scribbling
          d.outR = -0.5;
          d.nod = 0.35;
          moveCam(cam, { p: [X1 + 0.2, 1.5, 3.3], t: [X1 + 0.85, 1.25, -0.1], fov: 30 }, { p: [X1 + 0.5, 1.45, 3.0], t: [X1 + 1.05, 1.25, -0.1], fov: 30 }, seg(u, 2.2, 4.8));
          fx = { focus: 0.5, band: 0.3, blur: 0.9, bloom: 0.4 };
        }
        ov.chip('EXP. 01', 'Invisible watermark', u - 0.3, 3.2);
      } else if (t < 12.0) {
        // ---- EXP 02: the effort dial ----
        const u = t - 7.2;
        const turn = easeIO(seg(u, 1.35, 1.75));
        effort = lerp(1, 0.5, turn);
        needle.rotation.z = lerp(-1.05, 0, back(seg(u, 1.35, 1.9)));
        gearG.visible = dot2.visible = true;
        cpos = [0, 0.8, 0, 0];
        const droop = seg(u, 1.7, 3.2);
        p.lid = droop * 0.62;
        p.brow = droop * 0.18;
        p.wide = (1 - seg(u, 1.4, 1.8)) * 0.5;
        p.sy = 1 - droop * 0.07;
        p.look = [kf(u, [[0, -0.8], [1.3, -0.8], [2.2, 0], [3.4, 0.7]]), u < 2 ? -0.3 : 0.2];
        note.visible = u > 3.1;
        note.scale.setScalar(back(seg(u, 3.1, 3.35)) + 0.001);
        if (u > 3.0 && u < 3.3) p.sy = 0.85;
        // Dario cranks the dial, then slaps on the brevity note
        if (u < 2.5) {
          place(da, -1.5, 0, -0.2, 0.25);
          d.outL = 0.1; d.armL = 0.9;
          d.outR = 0.06;
          da.arms[0].p.rotation.set(0, 0, -kf(u, [[0.7, 0.1], [1.2, 1.45], [1.8, 1.45], [2.3, 0.1]]));
          d.skipL = true;
          d.turn = kf(u, [[0.6, 0], [1.1, 0.9], [1.9, 0.9], [2.3, -0.4]]);
        } else {
          place(da, lerp(-1.5, -0.95, seg(u, 2.5, 3.0)), 0, lerp(-0.2, 0.55, seg(u, 2.5, 3.0)), 0.9);
          d.armR = kf(u, [[2.8, 0], [3.1, 1.9, easeIn], [3.5, 0.3]]);
          d.step = u * 9; d.stepAmt = u < 3.0 ? 0.7 : 0;
        }
        const k = seg(u, 1.8, 3.6);
        const gk = Math.round(k * 30) / 30;
        if (gk !== graphK) { graph.userData.tex.userData.redraw(drawGraph(gk)); graphK = gk; }
        posts.forEach((s, i) => {
          const a = seg(u, 2.5 + i * 0.4, 2.8 + i * 0.4);
          s.visible = a > 0;
          s.scale.setScalar(back(a) * (1 - seg(u, 4.3, 4.5)) + 0.001);
          s.quaternion.copy(cam.quaternion);
        });
        const pk = seg(u, 4.2, 4.5);
        pm.visible = pk > 0;
        pm.scale.setScalar(back(pk) + 0.001);
        pm.quaternion.copy(cam.quaternion);
        if (u > 4.25) { needle.rotation.z = lerp(0, -1.05, back(seg(u, 4.25, 4.6))); effort = 1; }
        if (u < 2.2) {
          moveCam(cam, { p: [-0.4, 1.9, 6.9], t: [-0.5, 1.6, 0], fov: 32 }, { p: [-0.6, 1.8, 6.2], t: [-0.6, 1.6, 0], fov: 32 }, seg(u, 0, 2.2));
        } else {
          moveCam(cam, { p: [1.0, 1.75, 5.6], t: [1.1, 1.7, 0], fov: 32 }, { p: [1.0, 1.7, 5.1], t: [1.1, 1.7, 0], fov: 32 }, seg(u, 2.2, 4.8));
        }
        fx = { focus: 0.5, band: 0.45, blur: 0.5 };
        ov.chip('EXP. 02', 'Effort: high → medium', u - 0.3, 3.4);
      } else if (t < 16.8 || t >= 20.4) {
        // ---- EXP 03: usage limits (and, at the end, the reset) ----
        bx = X2;
        const u = t - 12.0, v = t - 20.4; // v ≥ 0 → reset beat
        const pull = seg(u, 0.95, 1.2);
        leverArm.rotation.z = v >= 0 ? 0.5 : lerp(0.5, -0.5, easeOut(pull));
        const capK = v >= 0 ? 1 - easeOut(seg(v, 0.8, 1.3)) : back(seg(u, 1.1, 1.5));
        cap.position.y = 0.3 + TH - capK * 0.17 * TH;
        tag.visible = capK > 0.05;
        let level = v >= 0 ? easeOut(seg(v, 0.8, 1.9)) : Math.min(1 - seg(u, 0, 1.1) * 0.1 - 0.0, 1 - capK * 0.17) - seg(u, 1.4, 3.0) * 0.83;
        level = clamp(level, 0, 1);
        liquid.scale.y = Math.max(level * TH, 0.001);
        liquid.position.y = 0.3 + (level * TH) / 2;
        liquid.visible = level > 0.005;
        const out = v >= 0 ? v < 0.8 : u > 3.0;
        const running = !out && v < 0;
        stripes.forEach((s, i) => (s.position.x = 0.8 - ((i * 0.28 + (running ? u * 2.4 : 3.0 * 2.4)) % 1.68)));
        // alarm sign
        const ak = v >= 0 ? 1 : seg(u, 3.0, 3.25);
        alarm.visible = ak > 0;
        const ok = v >= 0.8;
        if (ok !== alarmOk) { alarm.userData.tex.userData.redraw(drawAlarm(ok)); alarmOk = ok; }
        alarm.scale.setScalar(back(ak) * (ok ? 1 + bump(v, 0.8, 1.1) * 0.15 : 1 + Math.sin(t * 12) * 0.02) + 0.001);
        alarm.quaternion.copy(cam.quaternion);
        btn.position.y = 0.82 - bump(v, 0.7, 1.0) * 0.07;
        btn.material.emissiveIntensity = v >= 0.75 ? 2.5 : 0.5 + Math.sin(t * 6) * 0.3;
        if (v >= 0.78) confetti.update(v - 0.78, [X2 + 0.35, 1.0, 1.0], 0.03); else confetti.update(-1, [0, 0, 0]);

        const TMX = X2 - 1.3;
        if (v < 0) {
          // running → the tank empties → he pitches forward, stiff as a board
          cpos = [TMX, 0.285, 0.2, Math.PI / 2];
          if (running) {
            const sp = 16 + seg(u, 1.4, 3.0) * 8;
            p.step = u * sp; p.stepAmt = 1;
            p.look = [0.6, 0];
            p.wide = seg(u, 1.2, 1.6) * 0.5 + seg(u, 2.3, 3.0) * 0.5;
            p.brow = seg(u, 1.6, 3.0) * 0.2;
            p.armL = p.armR = 0.3 + Math.sin(u * sp) * 0.3;
            cpos[0] = TMX + Math.sin(u * 3) * 0.06;
          } else {
            p.step = 3.0 * 24; p.stepAmt = 1 - seg(u, 3.5, 3.8);
            p.blink = seg(u, 3.4, 3.7);
            p.lid = 0.3;
            tip = easeIn(seg(u, 3.35, 3.75)) * (Math.PI / 2) * (1 - 0.06 * bump(u, 3.75, 3.95));
            cpos[0] = TMX + seg(u, 3.35, 3.75) * 0.25;
            cpos[1] = 0.285 + Math.sin(tip) * 0.2;
          }
          place(da, X2 + 3.3, 0, 0.9, -1.25);
          d.armR = kf(u, [[0.6, 0], [0.95, 1.2], [1.2, 0.5], [1.7, 0]]);
          d.turn = kf(u, [[0, 0], [2.6, 0], [3.2, 0.5]]);
          d.nod = u > 3.2 ? 0.15 : 0;
          if (u < 2.2) moveCam(cam, { p: [X2 + 0.9, 1.9, 7.2], t: [X2 + 0.45, 1.3, 0], fov: 32 }, { p: [X2 + 0.7, 1.8, 6.4], t: [X2 + 0.45, 1.3, 0], fov: 32 }, seg(u, 0, 2.2));
          else moveCam(cam, { p: [X2 - 0.7, 1.35, 4.9], t: [X2 - 0.5, 1.3, 0], fov: 32 }, { p: [X2 - 0.8, 1.3, 4.5], t: [X2 - 0.55, 1.3, 0], fov: 32 }, seg(u, 2.2, 4.8));
          fx = { focus: 0.5, band: 0.34, blur: 0.8 };
          ov.chip('EXP. 03', 'Weekly limit: −17%', u - 0.3, 3.4);
        } else {
          // Dario feels bad, walks over, and slaps the big red button
          const up = seg(v, 0.95, 1.3);
          tip = (1 - easeOut(up)) * (Math.PI / 2);
          cpos = [TMX + 0.25, 0.285 + Math.sin(tip) * 0.2 + bump(v, 0.95, 1.35) * 0.3, 0.2, lerp(Math.PI / 2, 0.35, up)];
          p.blink = v < 0.9 ? 1 : blinkAt(t, 2.6, 0.2);
          p.wide = kf(v, [[0.9, 0], [1.1, 1], [1.7, 0.3], [2.0, 0]]);
          p.armL = p.armR = kf(v, [[1.0, 0], [1.3, 1.3], [1.65, 0.3], [1.9, 0]]);
          p.lid = seg(v, 1.7, 2.1) * 0.4;
          p.look = [kf(v, [[1.3, 0], [1.8, 0.7], [3.0, 0.7], [3.3, 0]]), kf(v, [[1.3, 0], [1.8, -0.9], [3.0, -0.9], [3.3, 0]])];
          const pat = v > 1.75 ? Math.max(0, Math.sin((v - 1.75) * 15)) : 0;
          p.sy = 1 - pat * 0.07;
          const walk = seg(v, 0, 0.55), walk2 = seg(v, 1.15, 1.7);
          place(da, lerp(X2 + 2.4, X2 + 1.1, walk) - walk2 * 1.35, 0, lerp(0.9, 1.15, walk) - walk2 * 0.55, lerp(-1.3, -1.5, walk) - walk2 * 0.0);
          d.step = v * 10; d.stepAmt = (walk > 0 && walk < 1) || (walk2 > 0 && walk2 < 1) ? 0.8 : 0;
          d.armR = kf(v, [[0.5, 0.2], [0.68, 2.2], [0.78, 0.7, easeIn], [1.1, 0.2], [1.7, 0.2], [1.8, 1.05]]) + pat * 0.14;
          d.nod = seg(v, 1.7, 1.9) * 0.3;
          moveCam(cam, { p: [X2 + 0.5, 1.7, 6.6], t: [X2 + 0.2, 1.25, 0.2], fov: 32 }, { p: [X2 - 0.1, 1.5, 5.4], t: [X2 - 0.2, 1.2, 0.2], fov: 32 }, easeIO(seg(v, 0, 3.6)));
          fx = { focus: 0.5, band: 0.34, blur: 0.8, bloom: 0.4 + bump(v, 0.75, 1.3) * 0.4 };
          ov.chip('6:00 PM', 'Limits reset', v - 0.9, 2.2);
        }
      } else if (t < 18.0) {
        // ---- incident 1: the source map ----
        bx = G1;
        const u = (t - 16.8) / 1.5;
        const fall = easeIn(seg(u, 0.12, 0.42));
        smap.position.set(G1 - 0.25 + fall * 0.35, lerp(1.99, 0.26, fall), -2.2 + fall * 1.6);
        smap.rotation.set(fall * 1.9, 0, Math.sin(u * 30) * 0.08 * (1 - seg(u, 0.1, 0.2)) - fall * 0.6);
        if (u > 0.42) papers.update(u - 0.42, [G1 + 0.1, 0.3, -0.5], 0.02); else papers.update(-1, [0, 0, 0]);
        cpos = [G1 + 1.35, 0, 0.3, -0.5];
        p.wide = seg(u, 0.1, 0.25); p.look = [-0.9, u < 0.3 ? -0.8 : 0.5];
        p.armL = p.armR = seg(u, 0.4, 0.55) * 1.2;
        p.sy = 1 + bump(u, 0.42, 0.6) * 0.1;
        cpos[1] = bump(u, 0.42, 0.65) * 0.15;
        place(da, G1 - 2.2, 0, 0.3, 0.9);
        d.armR = seg(u, 0.4, 0.55) * 2.6; d.armL = 0.9 + seg(u, 0.4, 0.55) * 1.6;
        moveCam(cam, { p: [G1 + 0.2, 1.3, 5.2], t: [G1 - 0.1, 1.0, -0.3], fov: 32 }, { p: [G1 + 0.2, 1.25, 4.9], t: [G1 - 0.1, 0.95, -0.3], fov: 32 }, seg(u, 0, 0.8));
        ov.chip('MAR 31', '512,000 lines of source ship to npm', t - 16.8 - 0.1, 0.8);
      } else if (t < 19.2) {
        // ---- incident 2: the third-party harness gets unplugged ----
        bx = G2;
        const u = (t - 18.0) / 1.5;
        const yank = seg(u, 0.3, 0.42), away = easeOut(seg(u, 0.42, 0.75));
        hand.visible = true;
        const hy = lerp(2.2, 0.5, easeOut(seg(u, 0.05, 0.3))) + away * 2.2;
        hand.position.set(G2 + 0.1, hy, 0.2);
        plug.position.set(G2 + 0.1, 0.42 + (yank > 0 ? hy - 0.5 : 0), 0.2);
        wire.position.y = 0.42 + (yank > 0 ? hy - 0.5 : 0) * 0.5;
        wire.rotation.z = yank > 0 ? 0.0 : 0;
        wire.visible = plug.visible = u < 0.7;
        if (u > 0.36 && u < 0.8) sparks.update(u - 0.36, [G2 + 0.1, 0.5, 0.2], 0.02, 0.4); else sparks.update(-1, [0, 0, 0]);
        const dead = seg(u, 0.38, 0.6);
        lobEyes.forEach((e) => (e.material.emissiveIntensity = (1 - dead) * 2));
        lobEyes[0].material.emissive.set(dead > 0.5 ? 0x222222 : 0x7dffb0);
        lobClaws.forEach((c, i) => (c.rotation.z = lerp(0.7 + Math.sin(t * 14 + i * 2) * 0.25, -0.5, dead)));
        lobBody.position.y = 0.22 - dead * 0.1;
        lob.rotation.y = Math.PI;
        cpos = [G2 - 0.8, 0, 0.2, 0.35];
        p.look = [0.9, u > 0.4 ? 0.4 : 0]; p.brow = dead * 0.3; p.lid = dead * 0.25;
        p.wide = bump(u, 0.3, 0.55) * 0.8;
        p.armR = dead > 0.5 ? 0.9 + Math.sin(u * 18) * 0.3 : 0;
        da.root.position.set(G2, -10, 0);
        moveCam(cam, { p: [G2 + 0.15, 1.0, 4.3], t: [G2 + 0.05, 0.7, 0.2], fov: 30 }, { p: [G2 + 0.15, 0.95, 4.0], t: [G2 + 0.05, 0.68, 0.2], fov: 30 }, seg(u, 0, 0.8));
        ov.chip('APR 4', 'Third-party harnesses unplugged', t - 18.0 - 0.1, 0.8);
      } else {
        // ---- incident 3: the crate gets its stamp ----
        bx = G3;
        const u = (t - 19.2) / 1.5;
        const slam = easeIn(seg(u, 0.06, 0.26)), back2 = easeOut(seg(u, 0.34, 0.56));
        stamp.position.set(G3, 0.52, lerp(3.2, 0.62, slam) + back2 * 3.4);
        stamp.rotation.z = -0.1;
        const hit = u > 0.26;
        stampMark.visible = hit;
        stampMark.scale.setScalar(hit ? 1 + (1 - seg(u, 0.26, 0.4)) * 0.25 : 1);
        crate.scale.set(1 + bump(u, 0.26, 0.42) * 0.06, 1 - bump(u, 0.26, 0.42) * 0.08, 1);
        crate.position.z = -bump(u, 0.26, 0.4) * 0.08;
        const duck = bump(u, 0.1, 0.5);
        cpos = [G3 + 0.15, 0.62 - duck * 0.55, -0.62, 0];
        p.look = [0.4, 1]; p.wide = seg(u, 0.5, 0.6) * 0.7; p.brow = 0.25;
        da.root.position.set(G3, -10, 0);
        moveCam(cam, { p: [G3 + 2.3, 1.35, 4.2], t: [G3 + 0.1, 0.72, 0.2], fov: 30 }, { p: [G3 + 2.1, 1.3, 3.9], t: [G3 + 0.1, 0.72, 0.2], fov: 30 }, seg(u, 0, 0.8));
        if (u > 0.26 && u < 0.4) cam.position.y += Math.sin(u * 90) * 0.02;
        ov.chip('FEB 27', 'Labelled a “supply chain risk”', t - 19.2 - 0.1, 0.8);
      }
      if (t < 16.8 || t >= 18.0) { smap.position.set(G1 - 0.25, 1.99, -2.2); smap.rotation.set(0, 0, 0); papers.update(-1, [0, 0, 0]); }
      if (t < 19.2 || t >= 20.4) { stamp.position.set(G3, 0.52, 9); stampMark.visible = false; }

      // gears spin with the effort setting
      // integrate from the start of the experiment so the angle depends only on t (scrub/reload safe)
      gearA = 0;
      for (let q = 7.2; q < t; q += 1 / 60) {
        const uu = q - 7.2, e = uu > 4.25 ? 1 : 1 - 0.5 * easeIO(seg(uu, 1.35, 1.75));
        gearA += (0.6 + e * e * 7) / 60;
      }
      gears.forEach((g) => (g.g.rotation.z = gearA * g.dir * (0.2 / g.r)));
      bulbs.forEach((b, i) => (b.material.emissiveIntensity = 1.2 + Math.sin(t * (4 + effort * 10) + i * 2) * 1.2));

      cl.root.position.set(cpos[0], cpos[1], cpos[2]);
      cl.root.rotation.set(tip, cpos[3], 0);
      cl.pose(p);
      const skipL = d.skipL;
      delete d.skipL;
      const keepL = da.arms[0].p.rotation.z;
      da.pose(d);
      if (skipL) da.arms[0].p.rotation.set(0, 0, keepL);
      L.sun.position.set(bx + 4, 9, 7);
      L.sun.target.position.set(bx, 0, 0);
      tealL.position.set(bx - 3.6, 2.6, 0.6);
      pinkL.position.set(bx + 3.8, 2.4, 0.4);
      ring.material.emissiveIntensity = 1.2 + Math.sin(t * 5) * 0.3;
      leds.forEach((l) => (l.m.emissiveIntensity = Math.sin(t * l.sp + l.ph) > 0 ? 2.6 : 0.3));
      // ---- lettering and hits ----
      const S = (txt, x, y, at, o2) => ov.sfx(txt, x, y, t - at, o2);
      S('CLICK', 620, 300, 1.35, { size: 110, hold: 0.5, burst: false, rot: -0.1, color: '#ffffff', color2: '#ffd23f' });
      S('CLICK', 1480, 380, 3.5, { size: 100, hold: 0.45, burst: false, rot: 0.1, color: '#ffffff', color2: '#c89aff' });
      S('!?', 1330, 260, 5.6, { size: 230, hold: 0.7, burstCol: '#c89aff', burstDot: 'rgba(90,30,160,0.6)', color: '#ffffff', color2: '#ffe24a', rot: 0.1 });
      S('CLUNK', 420, 300, 8.75, { size: 140, hold: 0.55, rot: -0.12, color: '#ffffff', color2: '#b8c0d8' });
      S('womp womp', 1400, 900, 9.8, { size: 90, hold: 0.9, burst: false, rot: 0.05, color: '#d8c8ff', color2: '#7a5cf0', bounce: 0.35 });
      S('SLAP!', 640, 330, 10.3, { size: 150, hold: 0.5, rot: 0.1, burstCol: '#ffe24a', burstDot: 'rgba(255,120,60,0.6)', color: '#ffffff', color2: '#ffd9a0' });
      S('KA-CHUNK', 1420, 280, 13.0, { size: 130, hold: 0.6, rot: 0.08, color: '#ffffff', color2: '#ffd23f' });
      ov.speed(t - 15.0, 0.45, 960, 540, { color: '#ff3d5a', alpha: 0.75 });
      S('BZZZT!', 600, 600, 15.0, { size: 200, hold: 0.75, rot: -0.1, burstCol: '#ffe24a', burstDot: 'rgba(255,60,60,0.7)', color: '#ffffff', color2: '#ff5a4a' });
      S('THUD', 520, 840, 15.75, { size: 130, hold: 0.5, burst: false, rot: 0.06, color: '#ffffff', color2: '#b69ae0' });
      ov.speed(t - 17.43, 0.35, 960, 620, { color: '#ffffff', alpha: 0.7 });
      S('CRASH!', 900, 280, 17.43, { size: 200, hold: 0.55, rot: -0.08, burstCol: '#ffffff', color: '#ffe24a', color2: '#ff8a2a' });
      S('ZAP!', 980, 250, 18.5, { size: 210, hold: 0.6, rot: 0.1, burstCol: '#5fe8ff', burstDot: 'rgba(255,255,255,0.7)', color: '#ffffff', color2: '#ffe24a' });
      ov.speed(t - 19.59, 0.4, 1000, 600);
      S('THUNK!', 600, 250, 19.59, { size: 230, hold: 0.75, rot: -0.1, burstCol: '#ffffff', burstDot: 'rgba(255,60,60,0.7)', color: '#ff5a4a', color2: '#c01a1a' });
      ov.speed(t - 21.16, 0.5, 1050, 700, { color: '#fff3c0', alpha: 0.8 });
      ov.krackle(1050, 640, 460, t - 21.16, 0.9, ['#ff3d8b', '#19d3e0', '#ffe24a']);
      S('RESET!', 620, 290, 21.16, { size: 240, hold: 1.1, rot: -0.1, burstCol: '#7dffb0', burstDot: 'rgba(30,160,90,0.6)', color: '#ffffff', color2: '#ffe24a' });
      S('pat pat', 1320, 330, 22.3, { size: 100, hold: 1.0, burst: false, rot: 0.08, color: '#ffffff', color2: '#ffb0c8', bounce: 0.3 });
      const hit = (a, b) => t >= a && t < b;
      const impact = hit(15.0, 15.09) ? [0x2a0a14, 0xff5a4a] : hit(19.59, 19.68) ? [0x1a0f0a, 0xffe24a] : hit(17.43, 17.5) ? [0x150d1f, 0xffffff] : null;
      const glitch = bump(t, 15.0, 15.7) * 0.7 + bump(t, 18.45, 18.95) * 0.8 + bump(t, 5.55, 5.9) * 0.3;
      const flash = Math.max(0, 1 - (t - 21.16) / 0.28) * (t >= 21.16 ? 0.75 : 0);
      return { bloom: 0.34, sat: 1.08, ...fx, impact, glitch, flash, flashCol: 0xfff0c0, look: { shadow: 0x8a7cff, shadowGain: 1.9, gain: 1.35, rim: 0xff6ab0, rimI: 1.0 } };
    },
  };
}
