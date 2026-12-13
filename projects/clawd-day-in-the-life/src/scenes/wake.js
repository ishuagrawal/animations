// 7:00 AM — the alarm, the bonk, the stretch.
import * as THREE from 'three';
import { box, cyl, ball, group, lights, setCam, moveCam, kf, seg, easeOut, easeIn, bump, sign, panel, glow, mat, C, lerp, FONT, rr, spring } from '../kit.js';
import { studio, room, plant, windowFrame } from '../sets.js';
import { makeClaude, nightcap, blinkAt } from '../claude.js';
import { books, frame, art, clock as wallClock, pendant, shaft, cactus, fairy, rugTex } from '../props.js';
import { texMat } from '../tex.js';

export function make() {
  const scene = new THREE.Scene();
  studio(scene, 0xb9c4f2, 0xe9dff5);
  const L = lights(scene, { sun: 0xffe2c0, sunI: 2.5, dir: [2.2, 5, 5], sky: 0xe6ecff, ground: 0xe8cfc0, hemi: 1.35, area: 5 });
  room(scene, { w: 5.2, d: 4, h: 2.7, floor: 0xd9a877, planks: 0.42, plankCol: 0xc0905f, wall: 0xcfd8f6, wall2: 0xbcc6f0, motif: 'diamond' });
  const win = windowFrame(scene, 1.25, 1.55, -1.97, 1.3, 1.1, 0xffd0a0, 1.2, 0xf5a9b8);
  const view = panel(scene, 1.3, 1.1, 520, art.skyline('#8fa0f0', '#ffc9a0', '#b070b8'), 1.25, 1.55, -1.952, { glow: 1.0 });
  const beam = shaft(scene, 1.25, 2.1, -1.9, 1.25, 3.4, 0xffe6a8, { rx: -0.95, rz: 0.12, opacity: 0.0 });
  // dressing
  pendant(scene, 0.6, 2.15, 0.2, 2.7, 0xf5a9b8, { ei: 0.2 });
  fairy(scene, [-1.75, 2.3, -1.93], [-0.05, 2.3, -1.93], 12, 0.22);
  frame(scene, -1.9, 1.7, -1.97, 0.5, 0.68, art.burst('#ff3d8b', '#ffd24a', 'THINK!', 'step by step'), { frame: 0xffffff });
  frame(scene, -0.15, 1.75, -1.97, 0.36, 0.36, art.note('#ffe26a', ['be', 'kind']), { frame: 0x2a2233, rz: 0.06 });
  wallClock(scene, -2.52, 1.9, -0.9, 0.24, 7.0).rotation.y = Math.PI / 2;
  frame(scene, -2.52, 1.75, 1.35, 0.6, 0.44, art.skyline('#3a3fa0', '#ff9858', '#5a2a80'), { ry: Math.PI / 2, frame: 0xffffff });
  books(scene, 0.88, 0.65, -1.82, 5, 4, { h: 0.2, d: 0.14 });
  cyl(scene, 0.045, 0.04, 0.1, 0x4fb3a6, 1.62, 0.7, -1.8, { seg: 10 });
  for (let i = 0; i < 3; i++) box(scene, 0.012, 0.14, 0.012, [0xffd166, 0xe86a7a, 0x6f8fd8][i], 1.6 + i * 0.02, 0.8, -1.8 + (i - 1) * 0.015, { r: 0 }).rotation.z = (i - 1) * 0.2;
  cactus(scene, -2.4, 1.5, 0.85, 1.1);
  box(scene, 0.16, 0.2, 0.12, 0x8a96c4, -2.42, 1.6, 1.0, { r: 0.03 }); // toy robot
  for (const s of [-1, 1]) ball(scene, 0.02, glow(0x7dffb0, 2), -2.35, 1.63, 1.0 + s * 0.03, { cast: false });
  const basket = group(scene, -1.95, 0, 1.25);
  cyl(basket, 0.26, 0.2, 0.42, 0xf2d8a0, 0, 0.21, 0, { seg: 14 });
  ball(basket, 0.14, 0x6f8fd8, -0.06, 0.45, 0); ball(basket, 0.12, 0xe86a7a, 0.1, 0.44, 0.05); ball(basket, 0.1, 0xffffff, 0, 0.5, -0.08);
  box(scene, 0.2, 0.03, 0.15, 0xe86a7a, 0.38, 0.515, -1.55, { r: 0.005 }).rotation.y = 0.3; // bedside book

  // bed
  const bed = group(scene, -0.9, 0, -1.0);
  box(bed, 1.5, 0.2, 1.75, 0xc99562, 0, 0.18, 0, { r: 0.04 });
  for (const x of [-0.68, 0.68]) for (const z of [-0.8, 0.8]) box(bed, 0.1, 0.12, 0.1, 0x9a6a42, x, 0.06, z, { r: 0.02 });
  box(bed, 1.56, 0.85, 0.1, 0xf2b8a0, 0, 0.55, -0.9, { r: 0.05 });
  box(bed, 1.4, 0.15, 1.64, 0xffffff, 0, 0.345, 0, { r: 0.05 });
  box(bed, 1.0, 0.13, 0.36, 0xfff6e8, 0, 0.47, -0.58, { r: 0.06 });
  box(bed, 1.44, 0.1, 0.98, 0x7fb8d8, 0, 0.44, 0.34, { r: 0.045 });
  box(bed, 1.44, 0.105, 0.16, 0xffffff, 0, 0.445, -0.16, { r: 0.045 });
  const lump = box(bed, 1.02, 0.34, 0.52, 0x7fb8d8, 0, 0.56, 0.04, { r: 0.12 });
  for (let i = 0; i < 5; i++) box(bed, 0.07, 0.102, 0.9, 0xa8d4ea, -0.56 + i * 0.28, 0.442, 0.36, { r: 0.03, cast: false });

  // nightstand + alarm clock + lamp
  const ns = group(scene, 0.2, 0, -1.68);
  box(ns, 0.56, 0.5, 0.44, 0xf4ede2, 0, 0.25, 0, { r: 0.04 });
  box(ns, 0.46, 0.16, 0.02, 0xe2d6c6, 0, 0.34, 0.22, { r: 0.01, cast: false });
  ball(ns, 0.025, C.yellow, 0, 0.34, 0.24);
  const clock = group(ns, -0.12, 0.5, 0.06);
  const cbody = group(clock, 0, 0, 0);
  box(cbody, 0.26, 0.17, 0.1, 0xe5564e, 0, 0.11, 0, { r: 0.035 });
  for (const s of [-1, 1]) {
    ball(cbody, 0.045, 0xffd166, 0.075 * s, 0.215, 0, { metal: 0.4, rough: 0.35 });
    box(cbody, 0.03, 0.04, 0.05, 0x2a2233, 0.08 * s, 0.012, 0, { r: 0.008 });
  }
  box(cbody, 0.03, 0.03, 0.03, 0x2a2233, 0, 0.225, 0, { r: 0.008 });
  const drawClock = (txt) => (g, w, h) => {
    g.fillStyle = '#1d2a22';
    rr(g, 0, 0, w, h, 14);
    g.fill();
    g.fillStyle = '#9dffb0';
    g.font = `700 ${h * 0.78}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(txt, w / 2, h / 2 + 4);
  };
  const face = panel(cbody, 0.2, 0.1, 256, drawClock('6:59'), 0, 0.11, 0.052, { glow: 1.3 });
  let shown = '6:59';
  const lamp = group(ns, 0.14, 0.5, -0.06);
  cyl(lamp, 0.06, 0.07, 0.03, 0x8a7f92, 0, 0.015, 0);
  cyl(lamp, 0.012, 0.012, 0.22, 0x8a7f92, 0, 0.13, 0);
  const shade = cyl(lamp, 0.08, 0.13, 0.16, mat(0xfff0c8, { emissive: 0xffc070, ei: 0 }), 0, 0.3, 0, { cast: false });

  // the rest of the room
  const rug = cyl(scene, 1.05, 1.05, 0.025, texMat(rugTex('#f2b8c6', '#fbe0e6', '#e88aa8')), 0.7, 0.025, 0.35, { seg: 40, cast: false });
  [[-0.02, -0.55], [0.12, -0.55], [0.3, -0.5], [0.44, -0.5]].forEach(([x, z], i) => {
    const s = box(scene, 0.11, 0.06, 0.16, 0x6f8fd8, x, 0.05, z, { r: 0.025 });
    s.rotation.y = i * 0.15 - 0.2;
  });
  const shelf = group(scene, -2.42, 0, 0.5);
  box(shelf, 0.32, 1.5, 1.3, 0xf4ede2, 0, 0.75, 0, { r: 0.03 });
  const BOOKS = [0xe86a7a, 0x4fb3a6, 0xffd166, 0x6f8fd8, 0xb69ae0, 0xe07a48, 0x86c96a];
  for (let r = 0; r < 3; r++) {
    box(shelf, 0.3, 0.36, 1.18, 0xd8cdbf, 0.03, 0.3 + r * 0.45, 0, { r: 0.01, cast: false });
    for (let i = 0; i < 9; i++) box(shelf, 0.22, 0.24 + ((i * 7 + r * 3) % 5) * 0.02, 0.09, BOOKS[(i + r * 2) % 7], 0.07, 0.27 + r * 0.45, -0.5 + i * 0.12, { r: 0.012 });
  }
  plant(scene, -2.4, 1.5, 0.2, 0.9, 0xf2b8c6);
  plant(scene, 2.25, 0, -1.6, 1.5, 0xf4ede2);
  // desk with a little laptop
  box(scene, 1.0, 0.06, 0.5, 0xc99562, 1.25, 0.62, -1.68, { r: 0.02 });
  for (const x of [0.8, 1.7]) box(scene, 0.06, 0.62, 0.4, 0xf4ede2, x, 0.31, -1.68, { r: 0.02 });
  box(scene, 0.34, 0.02, 0.24, 0xc5ccd6, 1.2, 0.66, -1.62, { r: 0.008 });
  const lid = box(scene, 0.34, 0.24, 0.015, 0xc5ccd6, 1.2, 0.77, -1.76, { r: 0.008 });
  lid.rotation.x = -0.2;
  box(scene, 0.3, 0.34, 0.3, 0xf2b8a0, 1.2, 0.2, -1.25, { r: 0.05 }); // stool
  // wall art
  panel(scene, 0.9, 0.6, 512, (g, w, h) => {
    g.fillStyle = '#fff6ea';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e07a48';
    g.font = `700 ${h * 0.24}px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('hello,', w / 2, h * 0.42);
    g.fillStyle = '#2a2233';
    g.fillText('world', w / 2, h * 0.72);
  }, -0.9, 1.85, -1.972);
  box(scene, 0.98, 0.68, 0.03, 0xffffff, -0.9, 1.85, -1.995, { r: 0.01, cast: false });
  panel(scene, 0.5, 0.5, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffd0a0');
    gr.addColorStop(1, '#f2a9c0');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#6fa7c9';
    g.fillRect(0, h * 0.7, w, h * 0.3);
    g.strokeStyle = '#d9482b';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, h * 0.7); g.lineTo(w, h * 0.7);
    g.moveTo(w * 0.3, h * 0.25); g.lineTo(w * 0.3, h * 0.8);
    g.moveTo(w * 0.7, h * 0.25); g.lineTo(w * 0.7, h * 0.8);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, h * 0.5); g.quadraticCurveTo(w * 0.15, h * 0.45, w * 0.3, h * 0.27);
    g.quadraticCurveTo(w * 0.5, h * 0.85, w * 0.7, h * 0.27); g.quadraticCurveTo(w * 0.85, h * 0.45, w, h * 0.5);
    g.stroke();
  }, 2.25, 1.75, -1.972);
  box(scene, 0.58, 0.58, 0.03, 0xffffff, 2.25, 1.75, -1.995, { r: 0.01, cast: false });

  // Claude + nightcap + z's
  const cl = makeClaude();
  scene.add(cl.root);
  const cap = nightcap(scene);
  const zs = [0.09, 0.12, 0.16].map((s) => sign(scene, 'z', s, { color: '#6f8fd8', weight: 700 }));
  const BED = [-0.9, 0.42, -1.27], RUG = [0.55, 0.03, 0.3];

  return {
    scene,
    update(t, cam, ov) {
      // alarm clock
      const ringing = t > 0.35 && t < 3.05;
      const want = t > 0.35 ? '7:00' : '6:59';
      if (want !== shown) { face.userData.tex.userData.redraw(drawClock(want)); shown = want; }
      const hit = seg(t, 3.05, 3.35);
      cbody.rotation.z = ringing ? Math.sin(t * 70) * 0.13 : 0;
      cbody.position.y = ringing ? Math.abs(Math.sin(t * 35)) * 0.025 : 0;
      cbody.scale.set(1 + bump(t, 3.05, 3.3) * 0.25, t > 3.05 ? lerp(0.55, 1, spring(hit, 2, 5)) : 1, 1);
      shade.material.emissiveIntensity = t > 3.9 ? 2.2 : 0;

      // Claude
      const p = { look: [0, 0] };
      let pos = BED, ry = 0;
      if (t < 4.6) {
        const breathe = Math.sin(t * 2.2) * 0.02;
        p.sy = 1 + breathe;
        p.blink = kf(t, [[2.0, 1], [2.35, 0.25], [3.25, 0.25], [3.6, 1], [3.8, 1], [3.86, 0]]);
        p.lid = kf(t, [[2.0, 0], [2.35, 0.55], [3.6, 0.55], [3.86, 0]]);
        p.brow = t < 3.7 ? -0.22 : 0;
        p.look = [kf(t, [[2.3, 0], [2.6, 1], [3.3, 1], [3.6, 0]]), 0];
        p.armR = kf(t, [[2.5, 0], [2.9, 1.25, easeOut], [3.05, -0.25, easeIn], [3.5, 0]]);
        p.tilt = kf(t, [[2.5, 0], [3.05, -0.18], [3.5, 0]]);
        p.wide = kf(t, [[3.8, 0], [3.9, 1], [4.4, 0.5]]);
        if (t > 3.8) { p.sy = 1 + bump(t, 3.8, 4.1) * 0.14; pos = [BED[0], BED[1] + bump(t, 3.8, 4.15) * 0.12, BED[2]]; }
        if (t > 4.4) { p.sy = 0.8; p.sx = 1.1; }
        cl.arms[1].p.scale.x = 1 + bump(t, 2.6, 3.4) * 1.6;
      } else if (t < 5.15) {
        const k = seg(t, 4.6, 5.15);
        pos = [lerp(BED[0], RUG[0], k), lerp(BED[1], RUG[1], k) + Math.sin(k * Math.PI) * 0.75, lerp(BED[2], RUG[2], k)];
        p.sy = 1.15; p.sx = 0.93; p.armL = 0.9; p.armR = 0.9; p.wide = 0.4;
        cl.arms[1].p.scale.x = 1;
      } else {
        pos = RUG;
        const land = seg(t, 5.15, 5.5);
        p.sy = lerp(0.72, 1, spring(land, 1.6, 5));
        p.sx = lerp(1.14, 1, spring(land, 1.6, 5));
        const st = bump(t, 5.5, 6.3);
        p.armL = p.armR = st * 1.35;
        p.sy *= 1 + st * 0.13;
        p.blink = st > 0.2 ? 0.8 : blinkAt(t);
        if (t > 6.3) {
          const k = seg(t, 6.3, 7.2);
          ry = Math.min(1, seg(t, 6.3, 6.55)) * Math.PI / 2;
          pos = [RUG[0] + easeIn(k) * 2.6, RUG[1], RUG[2]];
          p.step = t * 14; p.stepAmt = 1;
        }
      }
      cl.root.position.set(pos[0], pos[1], pos[2]);
      cl.root.rotation.y = ry;
      cl.pose(p);
      lump.scale.y = t < 4.6 ? 1 : lerp(1, 0.25, easeOut(seg(t, 4.6, 4.9)));
      lump.position.y = 0.56 - (1 - lump.scale.y) * 0.17;

      // nightcap: rides his head, then flutters back onto the pillow
      if (t < 4.6) {
        cap.position.set(pos[0] + 0.1, pos[1] + 0.15 + 0.5 * (p.sy ?? 1), pos[2]);
        cap.rotation.set(0, 0, (p.tilt ?? 0));
      } else {
        const k = seg(t, 4.6, 5.5);
        cap.position.set(lerp(BED[0] + 0.1, -1.0, k), lerp(BED[1] + 0.9, 0.55, k) + Math.sin(k * Math.PI) * 0.5, lerp(BED[2], -1.7, k));
        cap.rotation.set(0, 0, k * 2.6);
      }
      zs.forEach((z, i) => {
        const u = (t * 0.55 + i / 3) % 1;
        z.visible = t < 2.05;
        z.position.set(BED[0] + 0.42 + u * 0.3 + Math.sin(u * 6) * 0.04, BED[1] + 0.75 + u * 0.6, BED[2] + 0.1);
        z.scale.setScalar(Math.sin(u * Math.PI) * 1.2 + 0.01);
      });

      // sun creeping in
      view.material.emissiveIntensity = 0.9 + seg(t, 3.8, 6) * 0.8;
      beam.material.opacity = 0.05 + seg(t, 3.8, 6) * 0.14;
      L.sun.intensity = 2.0 + seg(t, 3.8, 6) * 0.9;

      // camera: clock close-up → Claude in bed → the whole room
      let fx;
      if (t < 1.6) {
        moveCam(cam, { p: [1.25, 0.86, -0.5], t: [0.02, 0.63, -1.62], fov: 20 }, { p: [1.12, 0.84, -0.6], t: [0.02, 0.63, -1.62], fov: 20 }, seg(t, 0, 1.6));
        fx = { focus: 0.5, band: 0.2, blur: 1.3 };
      } else if (t < 4.4) {
        moveCam(cam, { p: [0.75, 1.08, 1.75], t: [-0.42, 0.74, -1.5], fov: 24 }, { p: [0.62, 1.05, 1.5], t: [-0.42, 0.74, -1.5], fov: 24 }, seg(t, 1.6, 4.4));
        fx = { focus: 0.5, band: 0.24, blur: 1.0 };
      } else {
        moveCam(cam, { p: [1.9, 2.3, 6.6], t: [0.1, 0.95, -0.5], fov: 28 }, { p: [2.3, 2.15, 6.3], t: [0.3, 0.95, -0.5], fov: 28 }, seg(t, 4.4, 7.2));
        fx = { focus: 0.45, band: 0.26, blur: 0.9 };
      }
      ov.chip('7:00 AM', 'Rise and shine', t - 0.5, 3.2);
      // lettering
      if (t < 1.6) ov.sfx('BEEP! BEEP!', 600, 250, t - 0.38, { size: 160, hold: 1.2, rot: -0.09, color2: '#ff5a3a' });
      else if (t < 4.4) {
        ov.sfx('BEEP!', 1560, 470, t - 1.7, { size: 90, hold: 0.5, burst: false, rot: 0.1 });
        ov.sfx('BEEP!', 1660, 420, t - 2.3, { size: 90, hold: 0.5, burst: false, rot: -0.12 });
        ov.speed(t - 3.05, 0.3, 1500, 620);
        ov.sfx('BONK!', 1420, 330, t - 3.05, { size: 200, hold: 0.7, rot: 0.08, color: '#ffffff', color2: '#ffd24a', burstCol: '#ff3d8b', burstDot: 'rgba(255,220,80,0.8)' });
        ov.sfx('!!', 1000, 170, t - 3.82, { size: 190, hold: 0.5, burst: false, color: '#ffffff', color2: '#19d3e0' });
      } else {
        ov.sfx('HUP!', 620, 300, t - 4.6, { size: 120, hold: 0.5, burst: false, rot: -0.2 });
        ov.sfx('THUMP', 1230, 860, t - 5.15, { size: 110, hold: 0.45, burst: false, rot: 0.06, color: '#ffffff', color2: '#b69ae0' });
        ov.sfx('YAAAWN', 980, 230, t - 5.55, { size: 130, hold: 0.8, rot: -0.05, color: '#bfe6ff', color2: '#6f8fd8', burst: false, bounce: 0.3 });
      }
      return { ...fx, bloom: 0.5, impact: t >= 3.05 && t < 3.14 ? [0x1a0f2a, 0xffe24a] : null, look: { shadow: 0x8676ff, shadowGain: 1.8, rim: 0xffc890, rimI: 0.9 } };
    },
  };
}
