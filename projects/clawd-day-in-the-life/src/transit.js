// Muni Metro pieces: the light-rail car (outside), the cutaway car interior, the station.
import * as THREE from 'three';
import { box, cyl, ball, group, mat, glow, panel, sign, C, FONT, rr, rng } from './kit.js';
import { tiles, flat, texMat } from './tex.js';
import { frame, art } from './props.js';

const RED = C.muniRed, GREY = 0xd9dee5;

// Exterior car. Local origin at track level, centre of the car; doors face +Z.
export function trainCar(parent) {
  const g = group(parent);
  const L = 13, H = 2.5, W = 2.3;
  box(g, L, H, W, GREY, 0, 0.45 + H / 2, 0, { r: 0.22 });
  box(g, L + 0.02, 0.55, W + 0.02, RED, 0, 0.75, 0, { r: 0.1 });
  box(g, L - 0.4, 0.14, W - 0.3, 0xaab2bc, 0, 0.5 + H, 0, { r: 0.05 });
  // window band
  const glass = mat(0x2b3a52, { rough: 0.2, emissive: 0xffd9a0, ei: 0.16 });
  box(g, L - 1.2, 0.95, W + 0.04, glass, 0, 2.05, 0, { r: 0.06, cast: false });
  for (let i = -5; i <= 5; i++) if (Math.abs(i) % 2 === 1 || i === 0) box(g, 0.12, 1.0, W + 0.06, GREY, i * 1.02 + (i > 0 ? 0.5 : i < 0 ? -0.5 : 0), 2.05, 0, { r: 0.02, cast: false });
  // nose: windshield, headlights, line sign
  for (const s of [-1, 1]) {
    box(g, 0.06, 1.0, W - 0.5, glass, s * (L / 2 + 0.005), 2.05, 0, { r: 0.02, cast: false });
    for (const z of [-0.75, 0.75]) ball(g, 0.1, glow(0xfff2c0, 4), s * (L / 2), 0.95, z, { cast: false });
  }
  // doors (two sliding leaves each)
  const doors = [];
  for (const x of [-3.6, 0, 3.6]) {
    box(g, 1.34, 2.0, 0.05, 0x8a929e, x, 1.62, W / 2 + 0.0, { r: 0.03, cast: false });
    box(g, 1.2, 1.9, 0.04, mat(0xffe2b0, { emissive: 0xffc880, ei: 1.3 }), x, 1.6, W / 2 - 0.02, { r: 0, cast: false });
    const leaves = [-1, 1].map((s) => {
      const l = group(g, x + s * 0.3, 1.6, W / 2 + 0.03);
      box(l, 0.6, 1.9, 0.05, RED, 0, 0, 0, { r: 0.03, cast: false });
      box(l, 0.4, 0.8, 0.055, glass, 0, 0.32, 0, { r: 0.03, cast: false });
      l.userData = { x: x + s * 0.3, s };
      return l;
    });
    doors.push(leaves);
  }
  for (const x of [-4.4, 4.4]) box(g, 2.2, 0.5, W - 0.5, 0x3a3f4a, x, 0.3, 0, { r: 0.08 });
  box(g, L - 0.6, 0.05, W + 0.03, 0xffffff, 0, 1.12, 0, { r: 0, cast: false });
  for (const x of [-5.6, -1.8, 1.8, 5.6]) sign(g, x < 0 ? '1418' : 'SF METRO', 0.2, { color: '#ffffff', weight: 700 }, x, 0.78, W / 2 + 0.025);
  for (const x of [-3, 0, 3]) box(g, 1.6, 0.3, 1.2, 0x9aa2ae, x, 0.72 + H, 0, { r: 0.05 });
  box(g, 0.06, 0.7, 0.06, 0x3a3f4a, 1.2, 1.1 + H, 0, { r: 0 }).rotation.z = 0.5;
  box(g, 1.4, 0.05, 0.9, 0x3a3f4a, 0.9, 1.42 + H, 0, { r: 0 });
  panel(g, 1.5, 0.3, 300, (c, w, h) => {
    c.fillStyle = '#16181d';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffb02e';
    c.font = `700 ${h * 0.7}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('K  DOWNTOWN', w / 2, h / 2 + 3);
  }, 5.2, 2.72, W / 2 + 0.03, { glow: 1.6 });
  return {
    g,
    // k: 0 closed → 1 open
    open(k) {
      for (const leaves of doors) for (const l of leaves) l.position.x = l.userData.x + l.userData.s * 0.58 * k;
    },
  };
}

// Underground platform. Platform top at y=0 (z from 0 to 4); track bed below at z<0.
export function station(scene, name) {
  const g = group(scene);
  box(g, 40, 0.9, 4.6, texMat(flat('#cfd3da', { seed: 5, n: 500, amp: 0.1, len: 30, th: 8, spread: 3, repeat: [6, 1] })), 0, -0.45, 2.3, { r: 0 });
  box(g, 40, 0.02, 0.45, 0xffd23f, 0, 0.012, 0.3, { r: 0, cast: false });
  for (let x = -19.5; x < 20; x += 0.5) box(g, 0.02, 0.022, 4.0, 0xb9bec8, x, 0.011, 2.6, { r: 0, cast: false, recv: false });
  box(g, 40, 0.2, 3.2, 0x3a3640, 0, -0.95, -1.6, { r: 0, cast: false });
  for (const z of [-0.9, -2.2]) box(g, 40, 0.1, 0.1, 0x9aa3ad, 0, -0.8, z, { r: 0, metal: 0.6, rough: 0.4, cast: false });
  for (let x = -19; x < 20; x += 0.8) box(g, 0.25, 0.06, 2.0, 0x5a4a42, x, -0.84, -1.55, { r: 0, cast: false });
  // far wall: tiles, colour band, name
  box(g, 40, 5, 0.3, texMat(tiles('#f2ead8', '#cdbfa8', 70, 10, { accent: '#e9a07a', seed: 3 })), 0, 1.6, -3.4, { r: 0, cast: false });
  const ADS = [art.burst('#19d3e0', '#ffe24a', 'FOG!', '100% chance, again'), art.burst('#ff3d8b', '#ffd24a', 'ASK!', 'stuck? just ask'), art.skyline('#3a3fa0', '#ff9858', '#5a2a80'), art.burst('#ffb347', '#e5564e', "O's", 'Token-O’s: crunchy context')];
  ADS.forEach((a, i) => frame(g, -13.5 + i * 9, 1.1, -3.2, 2.2, 1.3, a, { frame: 0x8a929e, glow: 0.5, px: 300 }));
  for (const y of [3.3, 3.5]) cyl(g, 0.06, 0.06, 40, y > 3.4 ? 0xe07a48 : 0x8a929e, 0, y, -2.9, { seg: 8, cast: false }).rotation.z = Math.PI / 2;
  // vending machine, exit sign, tunnel signals
  const vm = group(g, 6.2, 0, 4.15);
  box(vm, 1.0, 1.9, 0.7, 0xe5564e, 0, 0.95, 0, { r: 0.05 });
  box(vm, 0.6, 1.1, 0.03, mat(0xbfe6ff, { emissive: 0xbfe6ff, ei: 0.9 }), -0.12, 1.2, -0.36, { r: 0.02, cast: false });
  for (let i = 0; i < 12; i++) box(vm, 0.12, 0.2, 0.04, [0xffd166, 0x4fb3a6, 0xf08c55, 0xb69ae0][i % 4], -0.3 + (i % 4) * 0.16, 0.85 + Math.floor(i / 4) * 0.34, -0.38, { r: 0.02, cast: false });
  sign(g, 'EXIT  ↑', 0.3, { bg: '#1f7a4a', color: '#ffffff', radius: 6, glow: 1.2, weight: 700 }, -5.5, 3.0, 1.6);
  for (const s of [-1, 1]) { box(g, 3.4, 3.6, 3.0, 0x0e0c14, s * 21.5, 0.9, -1.6, { r: 0, cast: false }); ball(g, 0.12, glow(s < 0 ? 0x33ff66 : 0xff3322, 3), s * 19.6, 1.4, -0.2, { cast: false }); }
  box(g, 40, 0.5, 0.32, 0xe07a48, 0, 2.6, -3.39, { r: 0, cast: false });
  box(g, 40, 0.12, 0.32, 0x4fb3a6, 0, 2.2, -3.39, { r: 0, cast: false });
  for (let x = -18; x <= 18; x += 9) sign(g, name, 0.5, { bg: '#2a2233', color: '#ffffff', weight: 600, radius: 0, padX: 60 }, x, 1.5, -3.22);
  // back wall behind the platform + ceiling
  box(g, 40, 5, 0.3, texMat(tiles('#e6ddd0', '#c8bba6', 70, 10, { accent: '#4fb3a6', seed: 7 })), 0, 1.6, 4.7, { r: 0, cast: false });
  box(g, 40, 0.3, 8.6, 0x4a4652, 0, 3.95, 0.6, { r: 0, cast: false });
  const tubes = [];
  for (let x = -16; x <= 16; x += 4) tubes.push(box(g, 2.6, 0.08, 0.2, glow(0xfff4dc, 3.2), x, 3.76, 1.4, { r: 0.03, cast: false }));
  for (let x = -14; x <= 14; x += 7) {
    box(g, 0.5, 3.8, 0.5, 0xb9c2cc, x, 1.9, 3.6, { r: 0.06 });
    box(g, 0.52, 0.5, 0.52, 0xe07a48, x, 2.6, 3.6, { r: 0.06, cast: false });
  }
  // bench + bin + map
  const bench = group(g, -3.4, 0, 3.7);
  box(bench, 2.2, 0.08, 0.5, 0x6f8fd8, 0, 0.5, 0, { r: 0.03 });
  for (const x of [-0.9, 0.9]) box(bench, 0.08, 0.5, 0.4, 0x8a929e, x, 0.25, 0, { r: 0.02 });
  cyl(g, 0.22, 0.18, 0.7, 0x5a7a5a, 4.4, 0.35, 3.9, { seg: 14 });
  panel(g, 1.3, 1.5, 390, (c, w, h) => {
    c.fillStyle = '#fbf8f0';
    c.fillRect(0, 0, w, h);
    c.lineWidth = 12;
    c.lineCap = 'round';
    [['#d2413a', 0.2], ['#4fb3a6', 0.35], ['#ffb02e', 0.5], ['#6f8fd8', 0.65], ['#b69ae0', 0.8]].forEach(([col, y], i) => {
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(w * 0.1, h * y);
      c.bezierCurveTo(w * 0.4, h * (y + (i % 2 ? 0.12 : -0.1)), w * 0.6, h * (0.5 + (y - 0.5) * 0.2), w * 0.9, h * 0.5);
      c.stroke();
    });
    c.fillStyle = '#2a2233';
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w * (0.62 + i * 0.055), h * 0.5, 9, 0, 7); c.fill(); }
  }, 1.2, 1.7, 4.53).rotation.y = Math.PI;
  // overhead arrival board
  const board = group(g, 1.8, 3.0, 1.6);
  box(board, 2.6, 0.5, 0.14, 0x1d1f26, 0, 0, 0, { r: 0.03 });
  for (const x of [-1.0, 1.0]) box(board, 0.05, 0.6, 0.05, 0x1d1f26, x, 0.5, 0, { r: 0 });
  const draw = (txt) => (c, w, h) => {
    c.fillStyle = '#101216';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffb02e';
    c.font = `700 ${h * 0.5}px ${FONT}`;
    c.textBaseline = 'middle';
    c.fillText(txt, 24, h / 2 + 3);
  };
  const led = panel(board, 2.45, 0.38, 640, draw('K  Downtown      1 min'), 0, 0, 0.075, { glow: 1.5 });
  return { g, tubes, setBoard: (txt) => led.userData.tex.userData.redraw(draw(txt)) };
}

// Cutaway interior, seen from the +Z side. Floor at y=0, x from −4.6 to 4.6, far wall at z=−1.15.
export function trainInterior(scene, o = {}) {
  const g = group(scene);
  const L = 9.6;
  box(g, L, 0.2, 2.5, 0x6a7080, 0, -0.1, 0, { r: 0.02 });
  box(g, L, 0.012, 2.3, texMat(flat('#8a92a4', { seed: 2, n: 700, amp: 0.14, len: 10, th: 6, spread: 3 })), 0, 0.007, 0, { r: 0, cast: false });
  // strip map above the doors and a couple of stickers
  panel(g, 2.6, 0.2, 780, (c, w, h) => {
    c.fillStyle = '#fbf8f0'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d2413a'; c.lineWidth = 8; c.beginPath(); c.moveTo(30, h / 2); c.lineTo(w - 30, h / 2); c.stroke();
    ['West Portal', 'Castro', 'Church', 'Van Ness', 'Civic Ctr', 'Powell', 'Montgomery'].forEach((n2, i) => {
      const x = 40 + (i * (w - 80)) / 6;
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, h / 2, 9, 0, 7); c.fill(); c.strokeStyle = '#2a2233'; c.lineWidth = 3; c.stroke(); c.strokeStyle = '#d2413a';
      c.fillStyle = '#2a2233'; c.font = `600 15px ${FONT}`; c.textAlign = 'center'; c.fillText(n2, x, i % 2 ? h - 5 : 15);
    });
  }, -2.4, 1.98, -1.13);
  sign(g, 'PRIORITY SEATING', 0.11, { bg: '#4f6fb5', color: '#ffffff', radius: 4, weight: 700 }, -3.9, 1.3, -1.13);
  sign(g, 'HOLD ON', 0.1, { bg: '#ffd23f', color: '#2a2233', radius: 4, weight: 700 }, 3.9, 1.3, -1.13);
  for (const x of [-3.2, 0, 3.2]) box(g, 1.3, 0.014, 0.5, 0xffd23f, x, 0.008, 0.9, { r: 0, cast: false });
  // far wall with windows
  box(g, L, 0.95, 0.12, GREY, 0, 0.475, -1.2, { r: 0.02, cast: false });
  box(g, L, 0.55, 0.12, GREY, 0, 2.2, -1.2, { r: 0.02, cast: false });
  for (let x = -4.8; x <= 4.81; x += 1.6) box(g, 0.2, 1.1, 0.14, GREY, x, 1.45, -1.2, { r: 0.02, cast: false });
  box(g, L, 0.14, 2.5, 0xe9edf2, 0, 2.5, 0, { r: 0.02, cast: false });
  for (const s of [-1, 1]) box(g, 0.14, 2.5, 2.5, GREY, s * (L / 2 + 0.07), 1.25, 0, { r: 0.03, cast: false });
  const lamps = [];
  for (let x = -3.6; x <= 3.6; x += 2.4) lamps.push(box(g, 1.5, 0.05, 0.3, glow(0xfff4dc, 1.3), x, 2.41, 0, { r: 0.02, cast: false }));
  // seats along the far wall
  const SEAT = [0xd2413a, 0x4f6fb5];
  for (let i = 0; i < 10; i++) {
    const x = -4.1 + i * 0.9 + (i > 4 ? 0.1 : 0);
    const c = SEAT[Math.floor(i / 2) % 2];
    box(g, 0.78, 0.12, 0.62, c, x, 0.5, -0.78, { r: 0.04 });
    box(g, 0.78, 0.6, 0.12, c, x, 0.85, -1.06, { r: 0.04 });
    box(g, 0.7, 0.4, 0.5, 0x8a929e, x, 0.22, -0.82, { r: 0.03 });
  }
  // poles + grab rail + straps
  const POLE = mat(0xffd23f, { metal: 0.35, rough: 0.35 });
  for (const x of [-3.2, -1.0, 1.2, 3.4]) cyl(g, 0.035, 0.035, 2.44, POLE, x, 1.22, 0.05, { seg: 10 });
  box(g, L - 0.6, 0.04, 0.04, POLE, 0, 2.05, 0.05, { r: 0.015 });
  const straps = [];
  for (let x = -4; x <= 4; x += 0.8) {
    const s = group(g, x + 0.3, 2.05, 0.05);
    box(s, 0.03, 0.26, 0.02, 0x2a2233, 0, -0.13, 0, { r: 0, cast: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 14), mat(0xf4ede2));
    ring.position.y = -0.33;
    s.add(ring);
    straps.push(s);
  }
  // ad cards above the windows
  const ads = [
    ['#fff3e0', '#e07a48', 'Stuck? Just ask.'],
    ['#2a2233', '#ffd166', "TOKEN-O's"],
    ['#bfe3d0', '#27324f', 'Mind the gap'],
    ['#f5a9b8', '#5b3f6e', 'Fog: 100% chance'],
    ['#c5d8f2', '#27324f', 'Be kind, rewind'],
  ];
  ads.forEach(([bg, fg, txt], i) => sign(g, txt, 0.3, { bg, color: fg, radius: 14, weight: 600 }, -3.6 + i * 1.8, 2.2, -1.13));
  // next-stop display
  const draw = (txt) => (c, w, h) => {
    c.fillStyle = '#101216';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffb02e';
    c.font = `700 ${h * 0.56}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(txt, w / 2, h / 2 + 3);
  };
  box(g, 1.9, 0.3, 0.1, 0x1d1f26, 0.9, 2.3, 0.3, { r: 0.03 });
  const led = panel(g, 1.8, 0.22, 560, draw(o.next ?? 'NEXT · MONTGOMERY'), 0.9, 2.3, 0.355, { glow: 1.6 });

  // what's outside the windows: a dark tunnel with lights streaking by, or the evening city
  const outside = group(scene);
  const R = rng(5);
  const streaks = [];
  if (o.evening) {
    panel(outside, 60, 14, 64, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#5b4b9a');
      gr.addColorStop(0.45, '#f08a6a');
      gr.addColorStop(0.75, '#ffc978');
      gr.addColorStop(1, '#ffe9b0');
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
    }, 0, 3, -30, { glow: 1.25 });
    ball(outside, 1.6, glow(0xfff0c0, 4), 5, 1.9, -29, { cast: false });
    for (let i = 0; i < 46; i++) {
      const far = i % 2;
      const h = 1.5 + R() * (far ? 6 : 3.4);
      const m = box(outside, 1.2 + R() * 2, h, 1, far ? 0x7a4a6a : 0x3a2a4a, 0, h / 2 - 1.2, far ? -16 : -7, { r: 0.05, cast: false, recv: false });
      m.userData = { x: -40 + i * 1.8 + R(), sp: far ? 2.2 : 6.5 };
      streaks.push(m);
    }
  } else {
    box(outside, 60, 8, 0.2, 0x1a1820, 0, 1.5, -3.2, { r: 0, cast: false, recv: false });
    for (let i = 0; i < 16; i++) {
      const m = box(outside, 1.4, 0.07, 0.05, glow(i % 4 === 0 ? 0xffb060 : 0xcfe6ff, 5), 0, 1.35 + (i % 3) * 0.35, -2.6, { r: 0, cast: false });
      m.userData = { x: -30 + i * 3.8, sp: 26 };
      streaks.push(m);
    }
  }
  return {
    g, outside, straps, lamps,
    setNext: (txt) => led.userData.tex.userData.redraw(draw(txt)),
    update(t) {
      // train sway + the world sliding by
      g.position.y = Math.sin(t * 17) * 0.006 + Math.sin(t * 7.3) * 0.008;
      g.rotation.z = Math.sin(t * 2.6) * 0.006;
      straps.forEach((s, i) => (s.rotation.x = Math.sin(t * 3.1 + i * 0.7) * 0.22));
      for (const m of streaks) {
        const span = o.evening ? 84 : 60;
        m.position.x = ((((m.userData.x - t * m.userData.sp) % span) + span) % span) - span / 2;
      }
    },
  };
}
