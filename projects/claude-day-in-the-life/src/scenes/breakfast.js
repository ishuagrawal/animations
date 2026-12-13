// 7:30 AM — toast, Token-O's, coffee, and out the door.
import * as THREE from 'three';
import { box, cyl, ball, group, lights, moveCam, kf, seg, easeOut, easeIn, bump, panel, glow, mat, C, lerp, FONT, rr, spring, burst } from '../kit.js';
import { studio, room, plant, windowFrame, steam } from '../sets.js';
import { makeClaude, blinkAt, briefcase, badge } from '../claude.js';
import { frame, art, clock as wallClock, pendant, shaft, rugTex, cactus } from '../props.js';
import { texMat, tiles as tileTex } from '../tex.js';

export function make() {
  const scene = new THREE.Scene();
  studio(scene, 0xffd9a0, 0xfff0d2);
  lights(scene, { sun: 0xfff0d8, sunI: 2.6, dir: [2.5, 5, 4.5], sky: 0xfff6e6, ground: 0xf2d2b0, hemi: 1.35, area: 5 });
  room(scene, { w: 5.2, d: 3.6, h: 2.7, floor: 0xfaf3e6, wall: 0xffdcae, wall2: 0xffc890, motif: 'dot' });
  // checker floor
  const tiles = panel(scene, 5.2, 3.6, 1040, (g, w, h) => {
    const n = 40;
    for (let i = 0; i < 26; i++) for (let j = 0; j < 18; j++) {
      g.fillStyle = (i + j) % 2 ? '#bfe6da' : '#fbf6ea';
      g.fillRect(i * n, j * n, n, n);
    }
  }, 0, 0.032, 0);
  tiles.rotation.x = -Math.PI / 2;
  windowFrame(scene, 0.35, 1.72, -1.77, 1.2, 0.85, 0xbfe6ff, 1.5, 0xff9a8a);
  panel(scene, 1.2, 0.85, 480, art.skyline('#7fc4f4', '#ffe6c0', '#f0a0a0'), 0.35, 1.72, -1.752, { glow: 1.1 });
  shaft(scene, 0.35, 2.1, -1.7, 1.15, 3.2, 0xfff0b0, { rx: -0.9, rz: -0.1, opacity: 0.13 });
  // backsplash, stove, sink, clutter
  box(scene, 3.9, 0.62, 0.02, texMat(tileTex('#fff8ec', '#e2c298', 16, 4, { accent: '#56b3a8', offset: true })), 0.62, 1.2, -1.785, { r: 0, cast: false });
  box(scene, 0.72, 0.02, 0.5, 0x2a2233, -0.17, 0.885, -1.45, { r: 0.01, cast: false });
  for (const [bx, bz] of [[-0.33, -1.56], [-0.01, -1.56], [-0.33, -1.33], [-0.01, -1.33]]) cyl(scene, 0.09, 0.09, 0.012, 0x5a5468, bx, 0.9, bz, { seg: 14, cast: false });
  box(scene, 0.6, 0.42, 0.025, mat(0x2a2233, { rough: 0.3 }), -0.17, 0.42, -1.148, { r: 0.02, cast: false });
  box(scene, 0.5, 0.03, 0.04, 0xe9edf5, -0.17, 0.68, -1.13, { r: 0.01 });
  const kettle = group(scene, -0.33, 0.91, -1.56);
  cyl(kettle, 0.08, 0.11, 0.16, 0xe5564e, 0, 0.08, 0, { seg: 14 });
  ball(kettle, 0.03, 0x2a2233, 0, 0.18, 0);
  box(kettle, 0.1, 0.03, 0.03, 0xe5564e, 0.12, 0.1, 0, { r: 0.01 }).rotation.z = 0.5;
  box(scene, 0.5, 0.012, 0.34, 0x8a929e, 0.62, 0.885, -1.45, { r: 0.01, cast: false });
  box(scene, 0.42, 0.01, 0.26, 0x4a5060, 0.62, 0.888, -1.45, { r: 0.01, cast: false });
  cyl(scene, 0.015, 0.015, 0.22, 0xc5ccd6, 0.62, 1.0, -1.66, { seg: 8, metal: 0.5, rough: 0.3 });
  box(scene, 0.03, 0.03, 0.14, 0xc5ccd6, 0.62, 1.1, -1.6, { r: 0.01, metal: 0.5, rough: 0.3 });
  cyl(scene, 0.06, 0.05, 0.14, 0xf2b8c6, 1.72, 0.95, -1.6, { seg: 12 });
  for (let i = 0; i < 3; i++) box(scene, 0.014, 0.2, 0.014, [0xc99562, 0xc5ccd6, 0x9a6a42][i], 1.7 + i * 0.02, 1.07, -1.6, { r: 0 }).rotation.z = (i - 1) * 0.22;
  box(scene, 0.36, 0.025, 0.24, 0xc99562, -1.05, 0.89, -1.42, { r: 0.008 });
  box(scene, 0.22, 0.1, 0.1, 0xd9a05a, -1.05, 0.95, -1.42, { r: 0.04 });
  wallClock(scene, -2.0, 2.32, -1.77, 0.2, 7.5, { rim: 0xe5564e });
  frame(scene, -2.52, 1.6, 0.4, 0.5, 0.6, art.note('#fffdf6', ['OCT', '2'], '#e5564e'), { ry: Math.PI / 2, frame: 0xffffff });
  frame(scene, -2.52, 1.7, -0.6, 0.5, 0.5, art.burst('#19d3e0', '#ffe24a', 'YUM', ''), { ry: Math.PI / 2 });
  pendant(scene, 0.25, 1.75, 0.25, 2.7, 0xe5564e, { r: 0.26, ei: 1.0 });
  // pans on a rail
  box(scene, 1.0, 0.02, 0.02, 0x8a929e, 1.75, 2.2, -1.74, { r: 0, cast: false });
  [[1.4, 0.13, 0x3a3440], [1.72, 0.1, 0xe5564e], [2.0, 0.12, 0x3a3440]].forEach(([px, pr, pc]) => { cyl(scene, pr, pr, 0.03, pc, px, 2.02, -1.72, { seg: 16 }).rotation.x = Math.PI / 2; box(scene, 0.025, 0.14, 0.02, pc, px, 2.14, -1.72, { r: 0 }); });
  cyl(scene, 0.85, 0.85, 0.012, texMat(rugTex('#bfe6da', '#fbf6ea', '#56b3a8')), 0.25, 0.04, 0.25, { seg: 36, cast: false });
  cyl(scene, 0.16, 0.13, 0.4, 0x8a96c4, 2.25, 0.2, -0.9, { seg: 12 }); // bin
  for (let i = 0; i < 3; i++) box(scene, 0.03, 0.03, 0.08, 0x9a6a42, 2.55, 1.6, -0.9 + i * 0.16, { r: 0.01 });
  box(scene, 0.03, 0.5, 0.12, 0xe86a7a, 2.52, 1.33, -0.74, { r: 0.02 }); // scarf

  // counter run
  const TEAL = 0x56b3a8;
  box(scene, 3.9, 0.8, 0.62, TEAL, 0.62, 0.4, -1.47, { r: 0.03 });
  box(scene, 3.96, 0.07, 0.68, 0xfff8ec, 0.62, 0.845, -1.45, { r: 0.02 });
  for (let i = 0; i < 5; i++) {
    box(scene, 0.68, 0.6, 0.02, 0x6cc4b8, -0.95 + i * 0.78, 0.42, -1.155, { r: 0.015, cast: false });
    ball(scene, 0.025, 0xfff8ec, -0.95 + i * 0.78 + 0.24, 0.6, -1.14);
  }
  // fridge
  const fr = group(scene, -2.0, 0, -1.4);
  box(fr, 0.95, 2.0, 0.72, 0xa8e0cf, 0, 1.0, 0, { r: 0.07 });
  box(fr, 0.96, 0.012, 0.73, 0x7fc4b0, 0, 1.32, 0, { r: 0, cast: false });
  box(fr, 0.05, 0.42, 0.05, 0xf8f8f8, 0.34, 1.62, 0.38, { r: 0.02 });
  box(fr, 0.05, 0.6, 0.05, 0xf8f8f8, 0.34, 0.92, 0.38, { r: 0.02 });
  [[-0.2, 1.7, 0xe86a7a], [0.0, 1.55, 0xffd166], [-0.28, 1.5, 0x6f8fd8]].forEach(([x, y, c]) => box(fr, 0.07, 0.07, 0.02, c, x, y, 0.37, { r: 0.02, cast: false }));
  panel(fr, 0.3, 0.3, 256, (g, w, h) => {
    g.fillStyle = '#fffdf6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2233';
    g.font = `600 ${h * 0.17}px ${FONT}`;
    g.textAlign = 'center';
    ['TO DO', '☐ be helpful', '☐ be honest', '☐ buy milk'].forEach((s, i) => g.fillText(s, w / 2, h * (0.22 + i * 0.22)));
  }, -0.12, 0.95, 0.366).rotation.z = 0.06;
  // shelf with mugs and jars
  box(scene, 1.5, 0.05, 0.26, 0xfff8ec, 1.75, 1.72, -1.66, { r: 0.015 });
  [[1.2, 0xe86a7a], [1.45, 0xffd166], [1.7, 0x6f8fd8], [1.95, 0xb69ae0], [2.25, 0x86c96a]].forEach(([x, c], i) => cyl(scene, 0.07, 0.07, i % 2 ? 0.2 : 0.13, c, x, 1.745 + (i % 2 ? 0.1 : 0.065), -1.66, { seg: 14 }));
  box(scene, 1.1, 0.05, 0.26, 0xfff8ec, -0.95, 1.72, -1.66, { r: 0.015 });
  plant(scene, -1.2, 1.745, -1.66, 0.8, 0xfff8ec);
  box(scene, 0.3, 0.2, 0.14, 0xe07a48, -0.75, 1.845, -1.66, { r: 0.02 });
  // fruit bowl, coffee machine
  cyl(scene, 0.2, 0.11, 0.1, 0xfff8ec, -0.6, 0.93, -1.42, { seg: 18 });
  ball(scene, 0.07, 0xf08c55, -0.66, 1.0, -1.42); ball(scene, 0.07, 0xe5564e, -0.55, 1.0, -1.38); ball(scene, 0.07, 0xffd166, -0.58, 1.02, -1.48);
  const cm = group(scene, 2.15, 0.88, -1.48);
  box(cm, 0.34, 0.46, 0.3, 0xe5564e, 0, 0.23, 0, { r: 0.04 });
  box(cm, 0.36, 0.1, 0.34, 0x2a2233, 0, 0.42, 0.02, { r: 0.03 });
  cyl(cm, 0.09, 0.08, 0.16, mat(0x4a2c18, { rough: 0.2 }), 0, 0.09, 0.2, { seg: 16 });
  ball(cm, 0.018, glow(0x9dffb0, 3), 0.11, 0.3, 0.155);

  // toaster
  const toaster = group(scene, 1.3, 0.88, -1.42);
  box(toaster, 0.4, 0.24, 0.22, mat(0xf2f5f8, { metal: 0.25, rough: 0.35 }), 0, 0.14, 0, { r: 0.06 });
  for (const x of [-0.17, 0.17]) for (const z of [-0.08, 0.08]) box(toaster, 0.04, 0.03, 0.04, 0x2a2233, x, 0.012, z, { r: 0.01 });
  const slots = [-0.045, 0.045].map((z) => box(toaster, 0.3, 0.02, 0.045, mat(0x2a1a14, { emissive: 0xff6a20, ei: 0 }), 0, 0.262, z, { r: 0.008, cast: false }));
  const lever = box(toaster, 0.035, 0.035, 0.07, 0x2a2233, 0.215, 0.1, 0, { r: 0.01 });
  cyl(toaster, 0.03, 0.03, 0.02, 0xe5564e, 0.2, 0.08, 0.09, { seg: 12 }).rotation.x = Math.PI / 2;
  const makeToast = () => {
    const g = group(scene);
    box(g, 0.2, 0.2, 0.035, 0xc58a45, 0, 0, 0, { r: 0.015 });
    box(g, 0.165, 0.165, 0.04, 0xf0c078, 0, 0, 0, { r: 0.012, cast: false });
    return g;
  };
  const toast = [makeToast(), makeToast()];
  // Claude's step stool at the counter
  box(scene, 0.7, 0.36, 0.5, 0xf2b8a0, 0.72, 0.18, -0.95, { r: 0.04 });

  // table
  const TB = [0.25, 0.25];
  cyl(scene, 0.62, 0.62, 0.05, 0xfff8ec, TB[0], 0.52, TB[1], { seg: 36 });
  cyl(scene, 0.07, 0.09, 0.5, 0xe9a38a, TB[0], 0.25, TB[1], { seg: 12 });
  cyl(scene, 0.3, 0.32, 0.03, 0xe9a38a, TB[0], 0.02, TB[1], { seg: 20 });
  box(scene, 0.62, 0.44, 0.42, 0xf2b8a0, TB[0], 0.22, TB[1] - 0.72, { r: 0.04 }); // his stool
  const plate = cyl(scene, 0.19, 0.14, 0.025, 0xffffff, TB[0], 0.557, TB[1] - 0.1, { seg: 24 });
  // cereal: TOKEN-O's
  const cer = group(scene, TB[0] - 0.38, 0.545, TB[1] - 0.12);
  cer.rotation.y = 0.35;
  box(cer, 0.24, 0.34, 0.09, 0xffb347, 0, 0.17, 0, { r: 0.012 });
  panel(cer, 0.24, 0.34, 360, (g, w, h) => {
    g.fillStyle = '#ffb347';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e5564e';
    rr(g, w * 0.06, h * 0.05, w * 0.88, h * 0.3, 20);
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = `700 ${h * 0.115}px ${FONT}`;
    g.fillText('TOKEN', w / 2, h * 0.175);
    g.fillText("O's", w / 2, h * 0.3);
    g.strokeStyle = '#fff3d0';
    g.lineWidth = 13;
    [[0.3, 0.52], [0.62, 0.5], [0.45, 0.68], [0.75, 0.72], [0.22, 0.75]].forEach(([x, y]) => { g.beginPath(); g.arc(w * x, h * y, 22, 0, 7); g.stroke(); });
    g.fillStyle = '#7a3a10';
    g.font = `600 ${h * 0.048}px ${FONT}`;
    g.fillText('part of a balanced', w / 2, h * 0.9);
    g.fillText('context window', w / 2, h * 0.955);
  }, 0, 0.17, 0.0465);
  const bowl = group(scene, TB[0] + 0.36, 0.545, TB[1] - 0.02);
  cyl(bowl, 0.15, 0.08, 0.1, 0x6f8fd8, 0, 0.05, 0, { seg: 20 });
  cyl(bowl, 0.135, 0.135, 0.01, 0xfffdf6, 0, 0.09, 0, { seg: 20, cast: false });
  for (let i = 0; i < 7; i++) {
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.009, 6, 12), mat(0xf0c078));
    o.position.set(Math.cos(i * 0.9) * 0.07, 0.1, Math.sin(i * 0.9) * 0.07);
    o.rotation.x = Math.PI / 2;
    bowl.add(o);
  }
  const mug = group(scene);
  cyl(mug, 0.065, 0.055, 0.12, 0xe86a7a, 0, 0.06, 0, { seg: 16 });
  cyl(mug, 0.055, 0.055, 0.01, 0x4a2c18, 0, 0.115, 0, { seg: 16, cast: false });
  box(mug, 0.03, 0.07, 0.02, 0xe86a7a, -0.08, 0.06, 0, { r: 0.008 });
  const st = steam(group(mug, 0, 0.12, 0));
  const crumbs = burst(scene, 16, [0xf0c078, 0xc58a45], 4, { size: 0.022, up: 1.2, spread: 0.6, gravity: 7 });

  // door on the right + briefcase waiting by it
  box(scene, 0.08, 2.05, 0.95, 0xe9a38a, 2.56, 1.02, 0.5, { r: 0.02 });
  ball(scene, 0.04, C.yellow, 2.5, 1.0, 0.85);
  box(scene, 0.7, 0.03, 0.5, 0xe86a7a, 2.1, 0.045, 0.5, { r: 0.01, cast: false }); // doormat
  const cl = makeClaude();
  scene.add(cl.root);
  const bc = briefcase(scene);
  const bdg = badge(cl.hip);

  const SEAT = [TB[0], 0.44, TB[1] - 0.72];
  return {
    scene,
    update(t, cam, ov) {
      const p = { look: [0, 0], blink: blinkAt(t, 2.9, 0.7) };
      let pos, ry = 0;
      // ---- toaster ----
      const POP = 1.05;
      const hot = t < POP ? 1 : 0;
      slots.forEach((s) => (s.material.emissiveIntensity = hot * (2.2 + Math.sin(t * 20) * 0.4)));
      lever.position.y = t < POP ? 0.1 : lerp(0.1, 0.2, spring(seg(t, POP, POP + 0.3), 2, 6));
      toaster.position.x = 1.3 + (t < POP ? Math.sin(t * 90) * 0.003 * seg(t, 0.4, POP) : 0);
      toaster.scale.y = 1 + bump(t, POP, POP + 0.18) * 0.12;
      toast.forEach((tg, i) => {
        const z = -1.42 + (i ? 0.045 : -0.045);
        const land = 2.2 + i * 0.3;
        const PL = [TB[0], 0.585 + i * 0.04, TB[1] - 0.1];
        if (t < POP) { tg.position.set(1.3, 1.1, z); tg.rotation.set(0, 0, 0); tg.scale.set(1, 1, 1); }
        else if (t < 1.8) { const u = t - POP; tg.position.set(1.3 + u * (i ? 0.25 : -0.2), 1.1 + 5.6 * u - 2.5 * u * u, z); tg.rotation.set(u * (i ? 7 : -6), 0, u * (i ? 3 : -4)); }
        else if (t < land) { const k = seg(t, land - 0.45, land); tg.visible = k > 0; tg.position.set(lerp(1.4, PL[0], k), lerp(2.6, PL[1], k * k), lerp(0.2, PL[2], k)); tg.rotation.set(Math.PI / 2 + (1 - k) * 9, 0, (1 - k) * 5); tg.scale.set(1, 1, 1); }
        else {
          // eaten in two bites each: top slice first
          const b0 = i ? 3.0 : 3.75, lift = seg(t, b0 - 0.22, b0);
          const bites = t < b0 ? 0 : t < b0 + 0.28 ? 1 : 2;
          const squashLand = 1 + bump(t, land, land + 0.2) * 0.2;
          tg.position.set(PL[0], lerp(PL[1], 0.98, easeOut(lift)), lerp(PL[2], SEAT[2] + 0.3, easeOut(lift)));
          tg.rotation.set(lerp(Math.PI / 2, 0, easeOut(lift)), 0, 0);
          tg.scale.set([1, 0.62, 0.001][bites] * squashLand, 1, 1);
          tg.position.x += [0, -0.04, 0][bites];
          tg.visible = bites < 2 || t < b0 + 0.56;
          if (bites === 2) tg.scale.set(0.3 * (1 - seg(t, b0 + 0.28, b0 + 0.5)) + 0.001, 0.8, 1);
        }
        if (t < 1.8) tg.visible = true;
      });

      // ---- Claude ----
      if (t < 1.8) {
        pos = [0.55, 0.36 + Math.abs(Math.sin(t * 9)) * 0.03 * (t < POP ? 1 : 0), -0.95];
        ry = 1.15;
        p.look = [0.3, t < POP ? 0 : -1];
        p.wide = t > POP ? 0.8 : 0;
        p.sy = 1 + bump(t, POP, POP + 0.3) * 0.15;
        p.armL = p.armR = t > POP ? 1.0 : 0.15 + Math.sin(t * 9) * 0.15;
        p.blink = 0;
      } else if (t < 5.0) {
        pos = [...SEAT];
        const chomp = bump(t, 3.0, 3.14) + bump(t, 3.28, 3.42) + bump(t, 3.75, 3.89) + bump(t, 4.03, 4.17);
        p.sy = 1 - chomp * 0.14 + bump(t, 2.2, 2.4) * 0.06;
        p.sx = 1 + chomp * 0.08;
        p.look = [kf(t, [[1.8, 0.7], [2.2, 0.1], [4.25, 0], [4.5, -0.6], [4.9, 0]]), kf(t, [[1.8, 1], [2.25, -0.8], [2.8, -0.6], [3.0, 0]])];
        p.wide = kf(t, [[1.8, 0.7], [2.6, 0]]);
        const hold = seg(t, 2.75, 3.0) * (1 - seg(t, 4.2, 4.35));
        p.fwdL = p.fwdR = hold * 1.25;
        p.armL = p.armR = kf(t, [[1.8, 1.1], [2.3, 0.2]]) ;
        // coffee
        const sip = kf(t, [[4.3, 0], [4.55, 1, easeOut], [4.85, 1], [5.0, 0.6]]);
        p.fwdL = Math.max(p.fwdL, sip * 1.3);
        p.blink = Math.max(p.blink, chomp * 0.7, sip > 0.9 ? 0.75 : 0);
        p.lean = -sip * 0.1;
        mug.position.set(lerp(TB[0] - 0.14, SEAT[0] - 0.2, sip), lerp(0.545, 0.84, sip), lerp(TB[1] + 0.12, SEAT[2] + 0.32, sip));
        mug.rotation.z = -sip * 0.5;
      } else {
        const F = [1.15, 0.03, 0.55];
        if (t < 5.5) {
          const k = seg(t, 5.0, 5.5);
          pos = [lerp(SEAT[0], F[0], k), lerp(SEAT[1], F[1], k) + Math.sin(k * Math.PI) * 0.45, lerp(SEAT[2], F[2], k)];
          p.armL = p.armR = 0.8; p.sy = 1.1;
          ry = k * Math.PI / 2;
        } else {
          const k = seg(t, 5.7, 7.2);
          pos = [F[0] + k * 2.3, F[1], F[2]];
          ry = Math.PI / 2;
          p.sy = lerp(0.78, 1, spring(seg(t, 5.5, 5.8), 1.6, 5));
          p.step = t * 14; p.stepAmt = k > 0 ? 1 : 0;
        }
        mug.position.set(TB[0] - 0.14, 0.545, TB[1] + 0.12);
        mug.rotation.z = 0;
      }
      if (t < 4.3) { mug.position.set(TB[0] - 0.14, 0.545, TB[1] + 0.12); mug.rotation.z = 0; }
      st.update(t, t < 4.4 ? 1 : 0.4);
      cl.root.position.set(pos[0], pos[1], pos[2]);
      cl.root.rotation.y = ry;
      cl.pose(p);
      for (const [bt, s] of [[3.0, 1], [3.28, 2], [3.75, 3], [4.03, 4]]) if (t >= bt && t < bt + 0.6) crumbs.update(t - bt, [SEAT[0] + (s % 2 ? -0.05 : 0.05), 0.98, SEAT[2] + 0.32], 0.55);
      if (t < 3.0 || t > 4.65) crumbs.update(-1, [0, 0, 0]);
      // briefcase: waits by the door, then rides in his hand
      const got = pos[0] > 1.7 && t > 5.5;
      if (got) { cl.handR.getWorldPosition(bc.position); bc.position.y -= 0.12; bc.rotation.y = Math.PI / 2; }
      else { bc.position.set(1.95, 0.14, 0.82); bc.rotation.y = 0.3; }
      bdg.visible = t > 5.0;

      let fx;
      if (t < 1.8) {
        moveCam(cam, { p: [2.35, 1.45, 0.9], t: [0.95, 1.05, -1.2], fov: 28 }, { p: [2.25, 1.43, 0.8], t: [0.95, 1.12, -1.2], fov: 28 }, seg(t, 0, 1.8));
        fx = { focus: 0.5, band: 0.22, blur: 1.1 };
      } else if (t < 5.0) {
        moveCam(cam, { p: [0.6, 1.5, 3.0], t: [0.22, 0.8, -0.3], fov: 24 }, { p: [0.48, 1.42, 2.7], t: [0.22, 0.8, -0.3], fov: 24 }, seg(t, 1.8, 5.0));
        fx = { focus: 0.5, band: 0.22, blur: 1.0 };
      } else {
        moveCam(cam, { p: [1.0, 2.2, 6.4], t: [0.5, 0.9, -0.4], fov: 28 }, { p: [1.5, 2.1, 6.2], t: [0.8, 0.9, -0.4], fov: 28 }, seg(t, 5.0, 7.2));
        fx = { focus: 0.45, band: 0.26, blur: 0.9 };
      }
      ov.chip('7:30 AM', 'Breakfast', t - 1.95, 2.8);
      if (t < 1.8) {
        ov.speed(t - POP, 0.3, 1150, 520, { color: '#fff3c0', alpha: 0.75 });
        ov.sfx('POP!', 1250, 250, t - POP, { size: 210, hold: 0.7, rot: -0.12, color: '#ffffff', color2: '#ffd24a', burstCol: '#ff5a3a', burstDot: 'rgba(255,220,80,0.8)' });
      } else if (t < 5.0) {
        ov.sfx('CRUNCH', 1470, 300, t - 3.0, { size: 130, hold: 0.5, rot: 0.1, color2: '#e07a48' });
        ov.sfx('MUNCH', 480, 330, t - 3.75, { size: 130, hold: 0.5, rot: -0.1, color2: '#e07a48' });
        ov.sfx('SLUUURP', 560, 240, t - 4.45, { size: 110, hold: 0.55, burst: false, rot: -0.06, color: '#fff3e0', color2: '#c58a45', bounce: 0.3 });
      } else ov.sfx('OFF TO WORK!', 700, 250, t - 5.6, { size: 110, hold: 1.2, rot: -0.05, burstCol: '#ffe24a', burstDot: 'rgba(255,120,60,0.6)', color: '#ffffff', color2: '#bfe6ff' });
      return { ...fx, bloom: 0.45, look: { shadow: 0xa878f0, shadowGain: 1.8, rim: 0xbfe6ff, rimI: 0.7 } };
    },
  };
}
