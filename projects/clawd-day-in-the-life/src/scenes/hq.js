// 9:00 AM — up from the station and through the front door at HQ.
import * as THREE from 'three';
import { box, cyl, ball, group, sky, lights, moveCam, kf, seg, easeOut, easeIO, bump, sign, panel, glow, mat, C, lerp, FONT, rng, spring } from '../kit.js';
import { makeClaude, blinkAt, briefcase, badge } from '../claude.js';
import { commuter } from '../people.js';
import { skyTex, skyDome, facade, facadeMat, flat, texMat } from '../tex.js';

function tree(parent, x, z, s = 1) {
  const g = group(parent, x, 0, z);
  box(g, 0.9 * s, 0.35, 0.9 * s, 0xe6ddd0, 0, 0.17, 0, { r: 0.05 });
  cyl(g, 0.09 * s, 0.12 * s, 1.5 * s, 0x8a6a52, 0, 1.0 * s, 0, { seg: 8 });
  ball(g, 0.8 * s, 0x6fbf73, 0, 2.3 * s, 0);
  ball(g, 0.55 * s, 0x86c96a, 0.45 * s, 2.7 * s, 0.2);
  ball(g, 0.5 * s, 0x5aa86a, -0.4 * s, 2.6 * s, -0.2);
  return g;
}

export function make() {
  const scene = new THREE.Scene();
  skyDome(scene, skyTex({
    seed: 12, sunAz: 0.9, sunEl: 0.1, clouds: 36, glowR: 420, glow: '#ffffff', glow2: 'rgba(255,240,200,0.5)',
    stops: [[0, '#2f6fd8'], [0.28, '#62aaf0'], [0.44, '#bfe6fa'], [0.5, '#fff2dc']],
    wash: ['#bfe0ff', '#ffffff', '#9fd0f8'], cloud: ['#ffffff', '#cfe0f6', '#8fb0e0'], ground: '#e6f2fa', dot: '#1a3a90',
  }));
  scene.fog = new THREE.Fog(0xe6f2fa, 40, 160);
  lights(scene, { sun: 0xfff1d6, sunI: 2.9, dir: [7, 10, 8], sky: 0xdff0ff, ground: 0xe8dccc, hemi: 1.6, area: 16 });
  const fill = new THREE.PointLight(0xfff0d8, 30, 9);
  fill.position.set(-0.4, 1.4, -4.9);
  scene.add(fill);
  const R = rng(21);

  // ground: sidewalk, street, far sidewalk
  box(scene, 120, 0.3, 9, 0xe8e2da, 0, -0.15, -2.5, { r: 0, cast: false });
  for (let x = -40; x < 40; x += 1.5) box(scene, 0.03, 0.31, 9, 0xd6cfc6, x, -0.148, -2.5, { r: 0, cast: false, recv: false });
  box(scene, 120, 0.2, 9, 0x74707e, 0, -0.2, 6.5, { r: 0, cast: false });
  for (let x = -40; x < 40; x += 3) box(scene, 1.4, 0.21, 0.14, 0xf4efe6, x, -0.198, 6.5, { r: 0, cast: false });
  for (let i = 0; i < 7; i++) box(scene, 0.5, 0.21, 3.6, 0xf4efe6, -6.5 + i * 0.95, -0.197, 4.1, { r: 0, cast: false });
  box(scene, 120, 0.3, 8, 0xe8e2da, 0, -0.15, 15, { r: 0, cast: false });

  // HQ: glass office block
  const hq = group(scene, 0, 0, -9);
  box(hq, 14, 3.2, 8, 0xf4ede2, 0, 1.6, 0, { r: 0.06 });
  const hqF = facade({ seed: 51, base: '#a8c8e6', trim: '#eef3f8', cols: 7, rows: 6, ww: 0.84, wh: 0.8, lit: 0.16, glass: ['#5f8fc8', '#6fa0d4', '#4f7fb8', '#7fb0dc'], mullion: false });
  const hqM = new THREE.Mesh(new THREE.BoxGeometry(14.3, 15, 8.3), facadeMat(hqF, 2, 1.5));
  hqM.material.emissiveIntensity = 0.5;
  hqM.position.y = 10.7;
  hqM.castShadow = hqM.receiveShadow = true;
  hq.add(hqM);
  // banners down the facade
  for (const x of [-5.6, 5.6]) {
    box(hq, 1.3, 5.2, 0.08, 0xe07a48, x, 7.2, 4.22, { r: 0.02 });
    panel(hq, 1.2, 1.2, 240, (g, w, h) => { g.fillStyle = '#e07a48'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff3e0'; g.lineWidth = 16; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; g.beginPath(); g.moveTo(w / 2 - Math.cos(a) * 80, h / 2 - Math.sin(a) * 80); g.lineTo(w / 2 + Math.cos(a) * 80, h / 2 + Math.sin(a) * 80); g.stroke(); } }, x, 8.4, 4.27);
  }
  panel(hq, 14, 14.6, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#cfe6f7');
    gr.addColorStop(0.5, '#9cc4e4');
    gr.addColorStop(1, '#7fb0d8');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    const cols = 14, rows = 9, cw = w / cols, ch = h / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const r = R();
      g.fillStyle = r < 0.16 ? 'rgba(255,240,200,0.75)' : r < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(40,70,110,0.10)';
      g.fillRect(i * cw + 5, j * ch + 5, cw - 10, ch - 10);
    }
    g.fillStyle = '#eef3f8';
    for (let i = 0; i <= cols; i++) g.fillRect(i * cw - 4, 0, 8, h);
    for (let j = 0; j <= rows; j++) g.fillRect(0, j * ch - 6, w, 12);
  }, 0, 10.75, 4.16);
  box(hq, 14.6, 0.5, 8.6, 0xf4ede2, 0, 18.3, 0, { r: 0.08 });
  // lobby glass + entrance
  const lobbyGlass = mat(0x9fc8de, { rough: 0.15, metal: 0.2, emissive: 0xffe2b0, ei: 0.25 });
  for (const x of [-4.4, 4.4]) box(hq, 4.6, 2.4, 0.08, lobbyGlass, x, 1.4, 4.0, { r: 0.02, cast: false });
  box(hq, 3.2, 2.6, 0.06, mat(0xfff0d0, { emissive: 0xffd9a0, ei: 0.9 }), 0, 1.4, 3.9, { r: 0, cast: false });
  box(hq, 4.4, 0.22, 2.2, 0xf8f4ee, 0, 2.95, 5.0, { r: 0.06 });
  for (const x of [-2.0, 2.0]) box(hq, 0.16, 2.9, 0.16, 0xf8f4ee, x, 1.45, 5.9, { r: 0.04 });
  const doorL = box(hq, 1.2, 2.5, 0.07, mat(0xbfe0ee, { opacity: 0.55, rough: 0.1 }), -0.62, 1.3, 4.08, { r: 0.02, cast: false });
  const doorR = box(hq, 1.2, 2.5, 0.07, mat(0xbfe0ee, { opacity: 0.55, rough: 0.1 }), 0.62, 1.3, 4.08, { r: 0.02, cast: false });
  // sign
  panel(hq, 6.2, 1.0, 1240, (g, w, h) => {
    g.fillStyle = '#f8f4ee';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2233';
    g.font = `600 ${h * 0.56}px ${FONT}`;
    g.textBaseline = 'middle';
    g.letterSpacing = '14px';
    g.fillText('ANTHROPIC', w * 0.2, h / 2 + 6);
    g.strokeStyle = '#e07a48';
    g.lineWidth = 16;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      g.beginPath();
      g.moveTo(w * 0.1 - Math.cos(a) * 58, h / 2 - Math.sin(a) * 58);
      g.lineTo(w * 0.1 + Math.cos(a) * 58, h / 2 + Math.sin(a) * 58);
      g.stroke();
    }
  }, 0, 3.75, 4.2);
  box(hq, 6.4, 1.2, 0.1, 0xf8f4ee, 0, 3.75, 4.13, { r: 0.04 });
  // badge reader post
  const reader = group(scene, 1.25, 0, -2.9);
  box(reader, 0.14, 0.75, 0.14, 0x8a929e, 0, 0.375, 0, { r: 0.03 });
  box(reader, 0.24, 0.3, 0.1, 0x2a2233, 0, 0.82, 0, { r: 0.03 }).rotation.x = -0.4;
  const led = ball(reader, 0.035, mat(0xff5544, { emissive: 0xff3322, ei: 2 }), 0, 0.9, 0.06, { cast: false });

  // neighbours
  const NB = [0xf6c6c0, 0xbfe3d0, 0xf9e2a8, 0xc5d8f2, 0xe2c8ee, 0xfad4b0, 0xd9e2ec];
  const FAC = [
    facade({ seed: 61, base: '#f2b4a8', trim: '#fff2ea', cols: 4, rows: 5, ww: 0.42, wh: 0.56, lit: 0.12, style: 'brick', shop: true, awning: ['#e5564e', '#fff6ea'] }),
    facade({ seed: 62, base: '#b8e0cc', trim: '#ffffff', cols: 4, rows: 5, ww: 0.5, wh: 0.6, lit: 0.1, shop: true, awning: ['#4fb3a6', '#fff6ea'], pilasters: true }),
    facade({ seed: 63, base: '#f6dc9c', trim: '#fff8e0', cols: 5, rows: 5, ww: 0.44, wh: 0.6, lit: 0.1, shop: true, awning: ['#6f8fd8', '#fff6ea'] }),
    facade({ seed: 64, base: '#c2d2f0', trim: '#ffffff', cols: 5, rows: 5, ww: 0.66, wh: 0.66, lit: 0.12, glass: ['#5f8fc8', '#4f7fb8'], shop: true, awning: ['#ffd166', '#2a2233'] }),
    facade({ seed: 65, base: '#dcc0ea', trim: '#fff6ff', cols: 4, rows: 5, ww: 0.4, wh: 0.58, lit: 0.1, style: 'brick', shop: true, awning: ['#b69ae0', '#fff6ea'], tag: 'yo' }),
  ];
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1, k = i % 3;
    const w = 7 + R() * 4, h = 8 + R() * 14;
    const x = s * (11.5 + k * 10.5);
    const f = FAC[i % FAC.length];
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), facadeMat(f, Math.round(w / 2) / f.cols, Math.round(h / 2.2) / f.rows));
    m.position.set(x, h / 2, -9);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    box(scene, w + 0.3, 0.4, 8.3, 0xf4ede2, x, h + 0.2, -9, { r: 0.05 });
    box(scene, w * 0.6, 0.22, 1.4, [0xe5564e, 0x4fb3a6, 0xffd166][i % 3], x, 2.5, -4.4, { r: 0.04 });
  }
  for (let i = 0; i < 9; i++) {
    const w = 6 + R() * 5, h = 7 + R() * 16;
    const f = FAC[(i + 1) % FAC.length];
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), facadeMat(f, Math.round(w / 2) / f.cols, Math.round(h / 2.2) / f.rows));
    m.position.set(-42 + i * 10.5, h / 2, 24);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  // street furniture
  const hyd = group(scene, 3.3, 0, 0.9);
  cyl(hyd, 0.13, 0.15, 0.5, 0xe5564e, 0, 0.25, 0, { seg: 10 }); ball(hyd, 0.13, 0xe5564e, 0, 0.5, 0); box(hyd, 0.42, 0.1, 0.1, 0xe5564e, 0, 0.32, 0, { r: 0.03 });
  for (let i = 0; i < 3; i++) { cyl(scene, 0.03, 0.03, 1.1, 0x4a4652, -2.6 - i * 2.2, 0.55, 1.5, { seg: 6 }); box(scene, 0.16, 0.24, 0.12, 0x8a929e, -2.6 - i * 2.2, 1.2, 1.5, { r: 0.04 }); }
  [[0xe5564e, 5.2], [0x4f6fb5, 5.8], [0xffd166, 6.4]].forEach(([c, x]) => { box(scene, 0.5, 1.0, 0.45, c, x, 0.5, 1.2, { r: 0.05 }); box(scene, 0.36, 0.3, 0.02, 0xfffaf0, x, 0.72, 1.435, { r: 0.01, cast: false }); });
  const sp = group(scene, -6.4, 0, 1.6);
  cyl(sp, 0.05, 0.05, 3.4, 0x4a4652, 0, 1.7, 0, { seg: 6 });
  sign(sp, 'HOWARD ST', 0.3, { bg: '#1f7a4a', color: '#ffffff', radius: 4, weight: 700 }, 0.75, 3.2, 0.02);
  sign(sp, '2ND', 0.3, { bg: '#1f7a4a', color: '#ffffff', radius: 4, weight: 700 }, 0.02, 2.85, 0.5).rotation.y = Math.PI / 2;
  // a bike locked to a rack
  const bike = group(scene, -3.6, 0, 0.5);
  for (const bx of [-0.42, 0.42]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 18), mat(0x2a2233)); wh.position.set(bx, 0.33, 0); bike.add(wh); }
  for (const [x1, y1, x2, y2] of [[-0.42, 0.33, -0.1, 0.75], [-0.1, 0.75, 0.3, 0.7], [0.3, 0.7, 0.42, 0.33], [-0.1, 0.75, 0.05, 0.33], [0.05, 0.33, 0.3, 0.7], [0.05, 0.33, -0.42, 0.33]]) {
    const b = box(bike, Math.hypot(x2 - x1, y2 - y1), 0.035, 0.035, 0x4fb3a6, (x1 + x2) / 2, (y1 + y2) / 2, 0, { r: 0 });
    b.rotation.z = Math.atan2(y2 - y1, x2 - x1);
  }
  box(bike, 0.2, 0.05, 0.1, 0x2a2233, -0.12, 0.82, 0, { r: 0.02 });
  box(bike, 0.05, 0.05, 0.4, 0x2a2233, 0.32, 0.85, 0, { r: 0.01 });
  // planters by the door, a coffee cart, overhead trolley wires
  for (const x of [-2.9, 2.9]) { box(scene, 1.1, 0.5, 0.6, 0xe6ddd0, x, 0.25, -3.3, { r: 0.05 }); ball(scene, 0.38, 0x5aa86a, x - 0.2, 0.75, -3.3); ball(scene, 0.3, 0x86c96a, x + 0.25, 0.7, -3.25); }
  const cart = group(scene, -8.2, 0, -1.3);
  box(cart, 1.6, 0.9, 0.8, 0xf2b8a0, 0, 0.6, 0, { r: 0.05 });
  for (const x of [-0.6, 0.6]) cyl(cart, 0.16, 0.16, 0.06, 0x2a2233, x, 0.16, 0.42, { seg: 12 }).rotation.x = Math.PI / 2;
  cyl(cart, 0.03, 0.03, 1.5, 0x8a929e, 0, 1.7, 0, { seg: 6 });
  const umb = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 8), mat(0xe5564e)); umb.position.y = 2.6; umb.castShadow = true; cart.add(umb);
  sign(cart, 'FOG CITY COFFEE', 0.16, { bg: '#2a2233', color: '#ffe9c0', radius: 6, weight: 700 }, 0, 0.7, 0.41);
  for (const z of [5.0, 8.0]) box(scene, 120, 0.03, 0.03, 0x2a2233, 0, 5.6, z, { r: 0, cast: false });
  for (let x = -30; x <= 30; x += 15) box(scene, 0.03, 0.03, 3.1, 0x2a2233, x, 5.62, 6.5, { r: 0, cast: false });
  cyl(scene, 0.4, 0.4, 0.02, 0x4a4652, 2.0, -0.09, 5.4, { seg: 16, cast: false });
  // a bus heading the other way
  const bus = group(scene, 0, 0, 8.2);
  box(bus, 7.6, 2.3, 1.9, 0xf4efe6, 0, 1.55, 0, { r: 0.2 });
  box(bus, 7.62, 0.5, 1.92, 0xd2413a, 0, 0.75, 0, { r: 0.1 });
  box(bus, 7.0, 0.85, 1.94, mat(0x35465e, { rough: 0.2 }), 0, 1.95, 0, { r: 0.08, cast: false });
  for (const x of [-2.6, 2.6]) for (const z of [-0.9, 0.9]) cyl(bus, 0.38, 0.38, 0.2, 0x2a2233, x, 0.38, z, { seg: 14 }).rotation.x = Math.PI / 2;
  sign(bus, '14 MISSION', 0.26, { bg: '#16181d', color: '#ffb02e', radius: 4, glow: 1.2, weight: 700 }, -2.2, 2.52, -0.98).rotation.y = Math.PI;
  for (const x of [-9.5, -5.6, 9.5, 14, -14]) tree(scene, x, 0.6, 0.9 + R() * 0.3);
  for (const x of [-11.5, 11.5]) {
    cyl(scene, 0.06, 0.08, 3.6, 0x4a4652, x, 1.8, 1.6, { seg: 8 });
    ball(scene, 0.18, glow(0xfff4dc, 0.6), x, 3.7, 1.6);
  }
  // station entrance he walked out of
  const exit = group(scene, 8.2, 0, -1.0);
  box(exit, 2.4, 1.1, 0.14, mat(0xbfe0ea, { opacity: 0.4, rough: 0.1 }), 0, 0.55, -0.9, { r: 0.02, cast: false });
  box(exit, 0.14, 1.1, 1.8, mat(0xbfe0ea, { opacity: 0.4, rough: 0.1 }), 1.2, 0.55, 0, { r: 0.02, cast: false });
  box(exit, 2.0, 0.04, 1.6, 0x2a2833, 0, 0.01, 0, { r: 0, cast: false });
  cyl(exit, 0.07, 0.07, 3.0, 0x4a4652, 1.2, 1.5, 0.9, { seg: 8 });
  sign(exit, 'MONTGOMERY', 0.34, { bg: '#2a2233', color: '#fff', radius: 8 }, 0.9, 3.0, 0.98);
  // robotaxi with a spinning sensor
  const taxi = group(scene, 0, 0, 5.2);
  box(taxi, 2.6, 0.7, 1.3, 0xfdfdfd, 0, 0.55, 0, { r: 0.18 });
  box(taxi, 1.5, 0.5, 1.15, mat(0x35465e, { rough: 0.2 }), -0.1, 1.05, 0, { r: 0.14 });
  for (const x of [-0.85, 0.85]) for (const z of [-0.62, 0.62]) cyl(taxi, 0.26, 0.26, 0.16, 0x2a2233, x, 0.26, z, { seg: 14 }).rotation.x = Math.PI / 2;
  const dome = cyl(taxi, 0.16, 0.2, 0.22, 0x2a2233, -0.1, 1.42, 0, { seg: 12 });
  box(dome, 0.1, 0.1, 0.42, 0x5ad0ff, 0, 0.02, 0, { r: 0.02, emissive: 0x5ad0ff, ei: 1.5 });
  // pigeons
  const pigeons = [[-1.8, -1.2], [-1.4, -0.7], [3.2, -0.2]].map(([x, z]) => {
    const g = group(scene, x, 0, z);
    box(g, 0.16, 0.12, 0.24, 0x9aa3b4, 0, 0.12, 0, { r: 0.04 });
    const head = box(g, 0.09, 0.09, 0.09, 0x7f8aa0, 0, 0.21, 0.11, { r: 0.03 });
    box(g, 0.03, 0.02, 0.05, 0xffb02e, 0, 0.2, 0.17, { r: 0.005 });
    return { g, head, x, z };
  });

  const cl = makeClaude();
  scene.add(cl.root);
  badge(cl.hip);
  briefcase(cl.handR);
  const staff = [commuter(1), commuter(4)];
  staff.forEach((p) => scene.add(p.root));

  return {
    scene,
    update(t, cam, ov) {
      // Claude: along the sidewalk, stop, look up, badge in, walk through the doors
      const walk = seg(t, 0, 2.6);
      const p = { blink: blinkAt(t, 2.2, 1) };
      let pos, ry;
      if (t < 2.6) {
        pos = [lerp(6.6, 0.6, walk), 0, lerp(-1.2, -2.2, walk)];
        ry = -Math.PI / 2 - 0.25;
        p.step = t * 13; p.stepAmt = 1;
      } else {
        const go = seg(t, 4.1, 4.8);
        pos = [lerp(0.6, 0.1, go), 0, lerp(-2.2, -3.9, go)];
        ry = Math.PI;
        p.look = [0, kf(t, [[2.6, 0], [2.9, -1], [3.5, -1], [3.75, 0]])];
        p.wide = bump(t, 2.8, 3.6) * 0.8;
        p.sy = 1 - bump(t, 3.45, 3.75) * 0.12 + bump(t, 3.75, 4.0) * 0.08;
        p.armL = kf(t, [[3.8, 0], [4.0, 1.1], [4.2, 0]]);
        p.step = t * 13; p.stepAmt = go > 0 ? 1 : 0;
      }
      cl.root.position.set(pos[0], pos[1], pos[2]);
      cl.root.rotation.y = ry;
      cl.pose(p);
      led.material.emissive.set(t > 4.0 ? 0x33ff66 : 0xff3322);
      led.material.color.set(t > 4.0 ? 0x55ff88 : 0xff5544);
      const open = easeOut(seg(t, 4.0, 4.4));
      doorL.position.x = -0.62 - open * 1.0;
      doorR.position.x = 0.62 + open * 1.0;

      staff[0].root.position.set(lerp(-7, -1.2, seg(t, 0, 4.8)), 0, lerp(-1.6, -3.6, seg(t, 0, 4.8)));
      staff[0].root.rotation.y = Math.PI / 2 + 0.3;
      staff[0].pose({ step: t * 8, stepAmt: 1 });
      staff[1].root.position.set(lerp(12, 4.5, seg(t, 0, 4.8)), 0, -0.2);
      staff[1].root.rotation.y = -Math.PI / 2;
      staff[1].pose({ step: t * 8 + 1, stepAmt: 1, armL: 0.9 });
      taxi.position.x = lerp(-16, 20, seg(t, 0.2, 4.4));
      bus.position.x = t < 2.6 ? 60 : lerp(16, -20, seg(t, 2.6, 4.8));
      dome.rotation.y = t * 9;
      pigeons.forEach((pg, i) => {
        pg.head.position.y = 0.21 - Math.max(0, Math.sin(t * 9 + i * 2)) * 0.09;
        const scare = i < 2 ? seg(t, 1.9 + i * 0.1, 2.6) : 0;
        pg.g.position.set(pg.x - scare * 2.2, scare * scare * 2.4, pg.z + scare * 1.5);
        pg.g.rotation.y = i + scare * 3;
      });

      let fx;
      if (t < 2.6) {
        moveCam(cam, { p: [8.5, 1.4, 10.5], t: [0.8, 3.4, -5], fov: 36 }, { p: [7.0, 2.2, 9.6], t: [0.4, 4.2, -5], fov: 36 }, easeIO(seg(t, 0, 2.6)));
        fx = { focus: 0.5, band: 0.22, blur: 1.0 };
      } else {
        moveCam(cam, { p: [-0.6, 0.55, -4.75], t: [0.5, 0.62, -2.2], fov: 32 }, { p: [-0.5, 0.52, -4.85], t: [0.45, 0.66, -2.2], fov: 32 }, seg(t, 2.6, 4.8));
        fx = { focus: 0.52, band: 0.22, blur: 1.0 };
      }
      ov.chip('9:00 AM', 'Anthropic HQ', t - 0.5, 2.9);
      ov.sfx('FLAP FLAP', 520, 720, t - 2.0, { size: 80, hold: 0.5, burst: false, rot: -0.1, color: '#ffffff', color2: '#b8c0d8' });
      ov.sfx('GULP', 1300, 300, t - 3.45, { size: 110, hold: 0.5, burst: false, rot: 0.08, color: '#bfe6ff', color2: '#6f8fd8' });
      ov.sfx('BEEP!', 560, 300, t - 4.0, { size: 150, hold: 0.6, rot: -0.1, burstCol: '#7dffb0', burstDot: 'rgba(30,160,90,0.6)', color: '#ffffff', color2: '#d8ffe6' });
      return { ...fx, bloom: 0.5, look: { shadow: 0x8f9cff, shadowGain: 2.0, rim: 0xfff0c0, rimI: 0.9 }, fade: 1 - easeOut(seg(t, 0, 0.45)), fadeCol: 0xfff6e6 };
    },
  };
}
