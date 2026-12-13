// 9:05 AM — one session, then thousands. Then the claw comes for him.
import * as THREE from 'three';
import { box, cyl, ball, group, lights, moveCam, kf, seg, easeOut, easeIn, easeIO, back, bump, sign, panel, glow, mat, C, lerp, FONT, MONO, rr, rng, spring, burst, clamp } from '../kit.js';
import { studio, plant } from '../sets.js';
import { makeClaude, blinkAt, briefcase, badge } from '../claude.js';
import { T, texMat } from '../tex.js';

const PROMPTS = ['fix this bug pls', 'center a div', 'write a haiku about fog', 'why is prod down??', 'explain it like I’m five', 'make the logo bigger', 'refactor everything', 'is this a good name for a cat?', 'regex for emails', 'write my wedding toast', 'how many r’s in strawberry', 'plan a trip to Lisbon', 'summarize this 400-page PDF', 'make it pop', 'what’s for dinner?', 'rename all the variables', 'one more tiny change…', 'translate to pirate', 'help me quit vim', 'review my PR'];
const SX = 2.0, SZ = 1.8;

export function make() {
  const scene = new THREE.Scene();
  studio(scene, 0x3a1fb0, 0xff4f9a, { floor: 0x241a5a, near: 18, far: 60, y: -0.02 });
  // floor grid, one cell per desk
  const gridTex = T(256, 256, (g, W, H) => {
    g.fillStyle = '#2a1e6a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#34268a'; g.fillRect(8, 8, W - 16, H - 16);
    g.strokeStyle = '#5fe8ff'; g.lineWidth = 5; g.strokeRect(0, 0, W, H);
    g.fillStyle = '#ff5aa8'; for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) { g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }
  }, { repeat: [70, 78] });
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), texMat(gridTex));
  grid.rotation.x = -Math.PI / 2;
  grid.position.set(0, 0.004, -22.5 + 0.9);
  grid.receiveShadow = true;
  scene.add(grid);
  // hanging status screens
  const screens = [[-9, 5.2, -13, 'TOKENS / SEC', '#5fe8ff'], [10, 6, -19, 'QUEUE DEPTH', '#ff6ab0'], [-16, 7, -27, 'LATENCY', '#ffd166']].map(([x, y, z, label, col2]) => {
    const sg = group(scene, x, y, z);
    box(sg, 5.2, 2.6, 0.2, 0x1c1440, 0, 0, 0, { r: 0.08, cast: false });
    for (const s of [-2, 2]) box(sg, 0.06, 8, 0.06, 0x1c1440, s, 5.2, 0, { r: 0, cast: false });
    panel(sg, 4.9, 2.3, 490, (g, w, h) => {
      g.fillStyle = '#140e30'; g.fillRect(0, 0, w, h);
      g.fillStyle = col2; g.font = `700 34px ${FONT}`; g.fillText(label, 20, 44);
      g.strokeStyle = col2; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath();
      for (let i = 0; i <= 40; i++) { const u = i / 40, yv = h * 0.85 - Math.pow(u, 2.2) * h * 0.6 - Math.sin(i * 1.7) * 8; i ? g.lineTo(20 + u * (w - 40), yv) : g.moveTo(20, yv); }
      g.stroke();
    }, 0, 0, 0.11, { glow: 1.2 });
    return sg;
  });
  lights(scene, { sun: 0xfff2dc, sunI: 2.5, dir: [5, 9, 7], sky: 0xfff6ea, ground: 0xcfe6dc, hemi: 1.4, area: 13 });
  const R = rng(31);

  // ---- the hero desk ----
  const desk = group(scene);
  box(desk, 1.5, 0.06, 0.62, 0xfffaf2, 0.05, 0.6, 0.3, { r: 0.02 });
  for (const x of [-0.62, 0.72]) box(desk, 0.06, 0.6, 0.5, 0xe9a38a, x, 0.3, 0.3, { r: 0.02 });
  box(desk, 0.56, 0.34, 0.44, 0x6f8fd8, -0.2, 0.17, -0.02, { r: 0.05 }); // seat
  const mon = group(desk, 0.48, 0.63, 0.36);
  mon.rotation.y = 0.5;
  box(mon, 0.2, 0.03, 0.14, 0x8a929e, 0, 0.015, 0, { r: 0.01 });
  box(mon, 0.05, 0.14, 0.04, 0x8a929e, 0, 0.09, 0, { r: 0.01 });
  box(mon, 0.62, 0.4, 0.04, 0x2a2233, 0, 0.34, 0, { r: 0.02 });
  const drawScreen = (lines, big) => (g, w, h) => {
    g.fillStyle = '#fbf7f0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e07a48';
    g.fillRect(0, 0, w, 34);
    g.font = `500 22px ${MONO}`;
    g.textBaseline = 'middle';
    lines.forEach(([me, txt], i) => {
      const y = (big ? 150 : 62) + i * 46;
      g.font = `500 22px ${FONT}`;
      const tw = g.measureText(txt).width + 28;
      g.fillStyle = me ? '#e07a48' : '#e9e2d6';
      rr(g, me ? 18 : w - tw - 18, y - 18, tw, 36, 14);
      g.fill();
      g.fillStyle = me ? '#fff' : '#2a2233';
      g.fillText(txt, (me ? 18 : w - tw - 18) + 14, y + 2);
    });
    if (big) {
      g.fillStyle = '#e07a48';
      rr(g, 18, 44, w - 36, 76, 18);
      g.fill();
      g.fillStyle = '#fff';
      g.font = `600 36px ${FONT}`;
      g.fillText(big, 36, 84);
    }
  };
  const screen = panel(mon, 0.57, 0.35, 570, drawScreen([]), 0, 0.34, -0.022, { glow: 0.55 });
  screen.rotation.y = Math.PI;
  let screenKey = '';
  box(mon, 0.12, 0.12, 0.005, C.claude, 0.15, 0.3, 0.022, { r: 0.02, cast: false }); // sticker
  box(desk, 0.5, 0.02, 0.16, 0xe6e0d8, -0.2, 0.64, 0.34, { r: 0.006 }); // keyboard
  const keys = box(desk, 0.44, 0.012, 0.11, 0xcfc8be, -0.2, 0.655, 0.34, { r: 0.003, cast: false });
  const mugs = [0, 1, 2, 3].map((i) => {
    const m = group(desk, -0.58 + (i % 2) * 0.13, 0.63 + Math.floor(i / 2) * 0.0, 0.2 + Math.floor(i / 2) * 0.16);
    cyl(m, 0.05, 0.045, 0.1, [0xe86a7a, 0xffd166, 0x4fb3a6, 0xb69ae0][i], 0, 0.05, 0, { seg: 14 });
    return m;
  });
  plant(desk, 0.7, 0.63, 0.54, 0.5, 0xfffaf2);
  sign(desk, 'CLAUDE', 0.07, { bg: '#2a2233', color: '#fff', radius: 8, weight: 700 }, -0.2, 0.675, 0.585).rotation.x = -0.3;

  const cl = makeClaude();
  scene.add(cl.root);
  badge(cl.hip);
  const bcase = briefcase(scene);
  bcase.position.set(-0.75, 0.14, 0.05);
  bcase.rotation.y = 0.4;
  const HOME = [-0.2, 0.34, -0.02];
  const sweat = burst(scene, 5, [0x8fd0f0], 9, { size: 0.035, up: 1.5, spread: 0.7, gravity: 6 });

  // ---- the rest of the floor: instanced desks and clones ----
  const cells = [];
  for (let j = 0; j < 26; j++) for (let i = -14; i <= 14; i++) if (i || j) cells.push({ i, j, d: Math.hypot(i, j * 0.9), ph: R() * 6.28 });
  const N = cells.length;
  const mk = (geo, material) => {
    const m = new THREE.InstancedMesh(geo, material, N);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const iDesk = mk(new THREE.BoxGeometry(1.5, 0.06, 0.62), mat(0xfffaf2));
  const iLegs = mk(new THREE.BoxGeometry(1.3, 0.6, 0.06), mat(0xe9a38a));
  const iSeat = mk(new THREE.BoxGeometry(0.56, 0.34, 0.44), mat(0x6f8fd8));
  const iMon = mk(new THREE.BoxGeometry(0.62, 0.4, 0.04), mat(0x2a2233));
  const iGlow = mk(new THREE.BoxGeometry(0.56, 0.34, 0.01), mat(0xfbf7f0, { emissive: 0xfff0d8, ei: 0.8 }));
  const iBody = mk(new THREE.BoxGeometry(0.8, 0.5, 0.46), new THREE.MeshStandardMaterial({ roughness: 0.82 }));
  const iArms = mk(new THREE.BoxGeometry(1.02, 0.15, 0.24), new THREE.MeshStandardMaterial({ roughness: 0.82 }));
  const iLegsC = mk(new THREE.BoxGeometry(0.7, 0.17, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.82 }));
  // a multiverse of Claudes: mostly orange, with variants from elsewhere
  const VAR = [0xff6ab0, 0x4fd0e0, 0x9ae060, 0xa07af0, 0xffd166, 0xe6e6f0, 0xe5564e, 0x3a3f58];
  const tint = new THREE.Color();
  cells.forEach((c, k) => {
    tint.set(R() < 0.72 ? C.claude : VAR[Math.floor(R() * VAR.length)]);
    iBody.setColorAt(k, tint); iArms.setColorAt(k, tint); iLegsC.setColorAt(k, tint);
  });
  const iEyes = [mk(new THREE.BoxGeometry(0.075, 0.15, 0.02), mat(0x1d1a22, { rough: 0.4 })), mk(new THREE.BoxGeometry(0.075, 0.15, 0.02), mat(0x1d1a22, { rough: 0.4 }))];
  const D = new THREE.Object3D();
  const put = (im, k, x, y, z, s = 1, ry = 0, sy = 1) => {
    D.position.set(x, y, z);
    D.rotation.set(0, ry, 0);
    D.scale.set(s, s * sy, s);
    D.updateMatrix();
    im.setMatrixAt(k, D.matrix);
  };

  // prompt bubbles that pop up over the floor
  const bubbles = [];
  for (let k = 0; k < 44; k++) {
    const c = cells[Math.floor(R() * Math.min(N, 320))];
    const m = sign(scene, PROMPTS[k % PROMPTS.length], 0.5 + c.d * 0.035, { bg: k % 3 === 0 ? '#e07a48' : '#fffaf2', color: k % 3 === 0 ? '#fff' : '#2a2233', radius: 44, glow: 0.35, weight: 500 }, c.i * SX + 0.3, 1.7, -c.j * SZ);
    m.visible = false;
    bubbles.push({ m, at: 3.0 + c.d * 0.105 + R() * 2.4, y: 1.5 + R() * 0.5 });
  }
  const heroBub = [
    sign(scene, 'hi Claude!', 0.2, { bg: '#2a2233', color: '#ffffff', radius: 44, weight: 500 }, 0.6, 1.42, 0.3),
    sign(scene, 'Hi! How can I help?', 0.2, { bg: '#e07a48', color: '#fff', radius: 44, weight: 500 }, -0.2, 1.72, 0.3),
  ];
  const right = sign(scene, 'You’re absolutely right!', 0.26, { bg: '#e07a48', color: '#fff', radius: 44, weight: 600, glow: 0.4 }, -0.2, 1.5, 0.2);

  // hanging counter board
  const board = group(scene, 0, 5.4, -9);
  box(board, 10.4, 2.2, 0.3, 0x2a2233, 0, 0, 0, { r: 0.12 });
  for (const x of [-4.4, 4.4]) box(board, 0.08, 8, 0.08, 0x2a2233, x, 5, 0, { r: 0 });
  const drawBoard = (label, value, alert) => (g, w, h) => {
    g.fillStyle = alert ? '#3a1418' : '#16141c';
    g.fillRect(0, 0, w, h);
    g.textBaseline = 'middle';
    g.fillStyle = alert ? '#ff8a7a' : '#8a7f92';
    g.font = `600 ${h * 0.2}px ${FONT}`;
    g.letterSpacing = '6px';
    g.fillText(label, 40, h * 0.24);
    g.letterSpacing = '0px';
    g.fillStyle = alert ? '#ff5a4a' : '#ffb02e';
    g.font = `700 ${h * 0.56}px ${alert ? FONT : MONO}`;
    g.fillText(value, 40, h * 0.66);
  };
  const led = panel(board, 10, 1.9, 1000, drawBoard('ACTIVE SESSIONS', '0'), 0, 0, 0.16, { glow: 1.5 });
  board.traverse((o) => (o.castShadow = false));
  const beacon = ball(board, 0.3, mat(0xff5544, { emissive: 0xff2211, ei: 0 }), 4.4, 1.4, 0, { cast: false });
  let boardKey = '';

  // the claw
  const claw = group(scene, HOME[0], 9, HOME[2]);
  box(claw, 0.06, 12, 0.06, 0x4a4652, 0, 6.3, 0, { r: 0 });
  cyl(claw, 0.22, 0.28, 0.3, 0xffd23f, 0, 0.3, 0, { seg: 16, metal: 0.3, rough: 0.4 });
  for (let i = 0; i < 4; i++) box(claw, 0.44, 0.05, 0.05, 0x2a2233, 0, 0.2 + i * 0.07, 0.24, { r: 0, cast: false }).rotation.y = i;
  const prongs = [0, 1, 2].map((i) => {
    const pv = group(claw, 0, 0.18, 0);
    pv.rotation.y = (i / 3) * Math.PI * 2 + 0.5;
    const arm = group(pv, 0.2, 0, 0);
    box(arm, 0.1, 0.5, 0.12, 0x8a929e, 0.12, -0.2, 0, { r: 0.03, metal: 0.5, rough: 0.35 }).rotation.z = 0.5;
    box(arm, 0.1, 0.4, 0.12, 0x8a929e, 0.2, -0.56, 0, { r: 0.03, metal: 0.5, rough: 0.35 }).rotation.z = -0.45;
    return arm;
  });

  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  return {
    scene,
    update(t, cam, ov) {
      // ---- counter ----
      const count = t < 0.9 ? 0 : t < 2.9 ? 1 : Math.min(48213, 1 + Math.pow((t - 2.9) / 3.4, 2.6) * 48212);
      const alert = t > 9.5;
      const key = alert ? 'A' + (Math.floor(t * 4) % 2) : fmt(count);
      if (key !== boardKey) {
        led.userData.tex.userData.redraw(alert ? drawBoard('ATTENTION', 'CLAUDE → LAB', true) : drawBoard('ACTIVE SESSIONS', fmt(count)));
        boardKey = key;
      }
      beacon.material.emissiveIntensity = alert ? 2 + Math.sin(t * 14) * 2 : 0;

      // ---- clones ----
      cells.forEach((c, k) => {
        const s = back(seg(t, 2.95 + c.d * 0.105, 3.3 + c.d * 0.105));
        const x = c.i * SX, z = -c.j * SZ;
        const bob = Math.abs(Math.sin(t * 13 + c.ph)) * 0.03;
        const lookUp = alert ? 0.04 : 0;
        put(iDesk, k, x + 0.05, 0.6 * s, z + 0.3, s);
        put(iLegs, k, x + 0.05, 0.3 * s, z + 0.5, s);
        put(iSeat, k, x - 0.2, 0.17 * s, z - 0.02, s);
        put(iMon, k, x + 0.48, 0.97 * s, z + 0.36, s, 0.5);
        put(iGlow, k, x + 0.468, 0.97 * s, z + 0.338, s, 0.5);
        put(iBody, k, x - 0.2, (0.34 + 0.4 + bob) * s, z - 0.02, s);
        put(iArms, k, x - 0.2, (0.34 + 0.36 + bob) * s, z + 0.06, s, Math.sin(t * 26 + c.ph) * 0.1);
        put(iLegsC, k, x - 0.2, (0.34 + 0.08) * s, z - 0.02, s);
        const blink = (t * 0.4 + c.ph) % 1 < 0.04 ? 0.15 : 1;
        put(iEyes[0], k, x - 0.4, (0.34 + 0.48 + bob + lookUp) * s, z + 0.211, s, 0, blink);
        put(iEyes[1], k, x, (0.34 + 0.48 + bob + lookUp) * s, z + 0.211, s, 0, blink);
      });
      for (const im of [iDesk, iLegs, iSeat, iMon, iGlow, iBody, iArms, iLegsC, ...iEyes]) im.instanceMatrix.needsUpdate = true;
      bubbles.forEach((b) => {
        const u = (t - b.at) / 1.7;
        b.m.visible = u > 0 && u < 1 && t < 9.4;
        if (!b.m.visible) return;
        b.m.position.y = b.y + easeOut(u) * 0.9;
        b.m.scale.setScalar(back(clamp(u * 5)) * (1 - easeIn(seg(u, 0.75, 1))) + 0.001);
        b.m.quaternion.copy(cam.quaternion);
      });

      // ---- hero ----
      const p = { blink: blinkAt(t, 2.4, 0.3) };
      let pos = [...HOME];
      const typing = (t > 1.55 && t < 2.5) || (t > 2.9 && t < 9.9);
      const frantic = seg(t, 3.0, 7.5);
      if (t < 0.7) {
        // hop onto the seat
        const k = seg(t, 0.1, 0.7);
        pos = [lerp(-1.3, HOME[0], k), lerp(0.03, HOME[1], k) + Math.sin(k * Math.PI) * 0.5, HOME[2]];
        p.armL = p.armR = 0.7;
      } else if (t < 1.5) {
        p.sy = lerp(0.8, 1, spring(seg(t, 0.7, 1.1), 1.6, 5));
        p.armL = p.armR = bump(t, 0.85, 1.5) * 1.3; // crack the claws
        p.tilt = Math.sin(t * 16) * 0.05 * bump(t, 0.9, 1.5);
      }
      if (typing) {
        const sp = 24 + frantic * 16;
        p.fwdL = 1.0 + Math.sin(t * sp) * 0.3;
        p.fwdR = 1.0 + Math.cos(t * sp * 1.1) * 0.3;
        p.sy = 1 + Math.sin(t * sp * 0.5) * 0.015;
        p.look = [0.45 + Math.sin(t * (3 + frantic * 9)) * 0.4 * frantic, 0.3];
        p.lid = frantic * 0.35;
        p.brow = 0.12 * frantic;
        keys.position.y = 0.655 + Math.sin(t * sp) * 0.003;
      }
      // "You're absolutely right!"
      const yr = seg(t, 7.7, 8.0) * (1 - seg(t, 9.0, 9.3));
      right.visible = false;
      right.scale.setScalar(back(yr) + 0.001);
      right.quaternion.copy(cam.quaternion);
      if (t > 7.6 && t < 8.3) { p.blink = 0.75; p.armL = bump(t, 7.6, 8.3) * 1.2; }
      // sweat
      const sw = (t - 4.2) % 0.9;
      if (t > 4.2 && t < 9.4) sweat.update(sw, [HOME[0] + 0.25, HOME[1] + 0.68, HOME[2] + 0.1], -1, 0.7); else sweat.update(-1, [0, 0, 0]);
      heroBub.forEach((b, i) => {
        const at = [0.95, 2.3][i];
        const k = seg(t, at, at + 0.3) * (1 - seg(t, 3.3, 3.6));
        b.visible = k > 0;
        b.scale.setScalar(back(clamp(k)) + 0.001);
        b.quaternion.copy(cam.quaternion);
      });
      mugs.forEach((m, i) => (m.visible = i === 0 || t > 3.6 + i * 1.3));
      // screen
      const big = t > 7.7 ? 'You’re absolutely right!'.slice(0, Math.floor((t - 7.7) * 60)) : '';
      const nLines = t < 6.6 ? 0 : Math.min(6, Math.floor((t - 6.6) * 5));
      const sk = nLines + '|' + big + '|' + Math.floor(t * 6);
      if (t > 6.5 && t < 9.5 && sk !== screenKey) {
        const off = Math.floor(t * 6);
        screen.userData.tex.userData.redraw(drawScreen(Array.from({ length: 6 }, (_, i) => [(i + off) % 2 === 0, PROMPTS[(i + off) % PROMPTS.length]]), big));
        screenKey = sk;
      }

      // ---- the claw ----
      const drop = easeIO(seg(t, 9.7, 10.5)), grip = seg(t, 10.5, 10.75), lift = easeIn(seg(t, 10.9, 12.0));
      const seatTop = HOME[1] + 0.65;
      claw.position.y = lerp(9, seatTop + 0.1, drop) + lift * 7;
      prongs.forEach((pr) => (pr.rotation.z = lerp(0.55, -0.12, easeOut(grip))));
      if (t > 9.5) {
        p.fwdL = p.fwdR = 0;
        p.look = [0, -1];
        p.wide = kf(t, [[9.5, 0], [9.8, 1], [11.0, 1], [11.6, 0.2]]);
        p.lid = seg(t, 11.2, 11.8) * 0.5;
        p.brow = seg(t, 11.2, 11.8) * 0.2;
        if (t > 10.9) {
          pos[1] = HOME[1] + lift * 7;
          p.tilt = Math.sin(t * 5) * 0.12;
          p.step = t * 6; p.stepAmt = 0.5;
          p.armL = p.armR = -0.3;
          p.sy = 1.06;
        } else p.sy = 1 - bump(t, 10.5, 10.9) * 0.1;
      }
      cl.root.position.set(pos[0], pos[1], pos[2]);
      cl.pose(p);

      // ---- camera ----
      let fx;
      if (t < 2.9) {
        moveCam(cam, { p: [1.1, 1.4, 4.7], t: [0.1, 1.12, 0.1], fov: 26 }, { p: [0.9, 1.35, 4.3], t: [0.1, 1.14, 0.1], fov: 26 }, seg(t, 0, 2.9));
        fx = { focus: 0.5, band: 0.42, blur: 0.8 };
        ov.chip('9:05 AM', 'First session of the day', t - 0.5, 2.0);
        ov.sfx('TAP TAP TAP', 520, 300, t - 1.6, { size: 100, hold: 0.8, burst: false, rot: -0.08, color: '#ffffff', color2: '#5fe8ff', bounce: 0.3 });
      } else if (t < 6.6) {
        const k = easeIO(seg(t, 2.9, 6.4));
        moveCam(cam, { p: [0.9, 1.35, 4.3], t: [0.1, 1.14, 0.1], fov: 26 }, { p: [5.5, 9.5, 13], t: [0, 1.2, -10], fov: 38 }, k);
        fx = { focus: lerp(0.5, 0.42, k), band: 0.22, blur: 1.1, glitch: bump(t, 2.95, 3.5) * 0.5 + bump(t, 5.9, 6.5) * 0.35 };
        [[3.0, 1340, 300, 170], [3.3, 520, 420, 130], [3.6, 1520, 640, 120], [3.9, 380, 250, 150], [4.25, 1180, 200, 130], [4.6, 700, 180, 150]].forEach(([at, x, y, sz], i) =>
          ov.sfx(i % 3 === 2 ? 'POP! POP!' : 'POP!', x, y, t - at, { size: sz, hold: 0.42, rot: (i % 2 ? 1 : -1) * 0.12, burstCol: ['#ffe24a', '#ffffff', '#5fe8ff'][i % 3], burstDot: 'rgba(255,60,140,0.6)', color: '#ffffff', color2: '#ff6ab0', seed: i + 2 }));
        ov.krackle(960, 600, 520, t - 5.4, 1.1);
        ov.sfx('48,213 SESSIONS!', 960, 870, t - 5.5, { size: 150, hold: 1.05, rot: -0.03, burstCol: '#ff3d8b', burstDot: 'rgba(255,220,80,0.8)', color: '#ffffff', color2: '#ffe24a' });
      } else if (t < 9.4) {
        moveCam(cam, { p: [-0.62, 1.42, -1.25], t: [0.36, 0.96, 0.38], fov: 30 }, { p: [-0.55, 1.36, -1.1], t: [0.36, 0.96, 0.38], fov: 30 }, seg(t, 6.6, 9.4));
        fx = { focus: 0.5, band: 0.4, blur: 0.8, bloom: 0.25 };
        ov.chip('1:59 PM', 'Session 48,213', t - 6.8, 2.0);
        ov.sfx('TAPTAPTAPTAP', 560, 250, t - 6.9, { size: 100, hold: 1.0, burst: false, rot: -0.06, color: '#ffffff', color2: '#5fe8ff', bounce: 0.45 });
      } else {
        moveCam(cam, { p: [3.9, 1.3, 6.0], t: [0.3, 1.7, -0.6], fov: 36 }, { p: [3.5, 1.2, 5.6], t: [0.3, 2.9, -0.6], fov: 36 }, easeIO(seg(t, 9.4, 12)));
        fx = { focus: 0.5, band: 0.24, blur: 1.0 };
        ov.chip('2:00 PM', 'Summoned', t - 9.7, 2.0);
        ov.speed(t - 9.5, 0.5, 960, 540, { color: '#ff3d5a', alpha: 0.7 });
        ov.sfx('ATTENTION!', 560, 280, t - 9.5, { size: 150, hold: 0.8, rot: -0.1, burstCol: '#ffe24a', burstDot: 'rgba(255,60,60,0.7)', color: '#ffffff', color2: '#ff5a4a' });
        ov.sfx('CLANK!', 700, 480, t - 10.55, { size: 140, hold: 0.5, rot: 0.1, color: '#ffffff', color2: '#b8c0d8' });
        ov.sfx('WHIRRRR', 1340, 300, t - 11.0, { size: 100, hold: 0.9, burst: false, rot: -0.3, color: '#ffffff', color2: '#ffd23f', bounce: 0.3 });
        fx.glitch = bump(t, 9.5, 9.9) * 0.6;
      }
      claw.visible = t > 9.4;
      return { bloom: 0.5, look: { shadow: 0x8a6cff, shadowGain: 2.0, rim: 0x5fe8ff, rimI: 1.1 }, ...fx };
    },
  };
}
