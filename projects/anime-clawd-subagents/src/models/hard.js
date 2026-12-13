// Hard-surface props on the lower shelf: the laptop, and the cutting board with its lever slicer.
//   Laptop — a warm-silver ultrabook: rounded unibody with a diamond-cut chamfer, a keyboard well
//     with legend-printed keys (instanced by key width), side speaker grilles, a trackpad, ports,
//     a hinge barrel, a chamfered lid with a glass bezel, webcam and chin logo, stickers on the back.
//   Board — edge-grain maple/cherry strips with a routed juice groove and end grain on the ends.
//   Slicer — a cast pivot bracket screwed to the board, a through-bolt with nut and washers, a
//     steel arm and single-bevel blade with rivets, and a moulded red grip on a chrome ferrule.
import * as THREE from 'three';
import { Cel } from '../cel.js';
import { group, mesh, rng } from '../kit.js';
import { slabGeo, panelGeo, extrude, rrect, rbox, lathe, instanced, canvas, rr, JP, SANS, planarUV, Chrome } from './util.js';

const PI = Math.PI;

// ---------------------------------------------------------------- laptop
export function buildLaptop(root, S, POS) {
  const shell = Cel(0xe9e6e1, { spec: 0.4, specSize: 0.03, rim: 0.7, half: 0.08, shade: 0xe8eeff });
  const shellDk = Cel(0xd6d2cc, { spec: 0.35, specSize: 0.03, rim: 0.6, half: 0.07, shade: 0xe8eeff });
  const keyM = Cel(0x3b3741, { spec: 0.25, specSize: 0.03, rim: 0.25, half: 0.05 });
  const wellM = Cel(0x2a2730, { rim: 0.1, half: 0.02 });
  const g = group(root, ...POS.laptop);
  g.rotation.y = PI / 2; // screen faces +x

  // unibody: a softly rounded lower shell under a top case with a bright chamfer
  mesh(slabGeo(4.56, 3.36, 0.15, 0.27, 0.06, 4), shellDk, g, [0, 0, 0], [0, 0, 0], { line: 0.8 });
  mesh(slabGeo(4.6, 3.4, 0.07, 0.29, 0.022, 1), shell, g, [0, 0.13, 0], [0, 0, 0], { line: 0.8 });
  // keyboard well
  mesh(slabGeo(3.92, 1.74, 0.01, 0.07, 0.003, 1), wellM, g, [0, 0.199, -0.39], [0, 0, 0], { line: 0.3 });

  // ---- keys: rows of [label, units]; one 'flex' key fills each row ----
  const X0 = -1.9, X1 = 1.9, U = 3.8 / 14.6, GAP = 0.04;
  const rows = [
    { z: -1.13, d: 0.14, keys: [['esc', 1.5], ...[...Array(12)].map((_, i) => [`F${i + 1}`, 1]), ['⏻', 'flex']] },
    { z: -0.9, keys: [['`', 1], ...'1234567890-='.split('').map((c) => [c, 1]), ['delete', 'flex']] },
    { z: -0.6, keys: [['tab', 'flex'], ...'QWERTYUIOP[]\\'.split('').map((c) => [c, 1])] },
    { z: -0.3, keys: [['caps', 'flex'], ...'ASDFGHJKL;\''.split('').map((c) => [c, 1])], right: 1.26 },
    { z: 0.0, keys: [['shift', 'flex'], ...'ZXCVBNM,./'.split('').map((c) => [c, 1]), ['shift', 2.3]] },
    { z: 0.3, keys: [['fn', 1], ['control', 1], ['option', 1], ['⌘', 1.25], ['', 'flex'], ['⌘', 1.25], ['option', 1], ['◀', 1], ['▲▼', 1], ['▶', 1]] },
  ];
  const byW = new Map();
  const legends = [];
  for (const row of rows) {
    const d = row.d ?? 0.25;
    const right = row.right ?? X1;
    const fixed = row.keys.reduce((s, k) => s + (k[1] === 'flex' ? 0 : k[1]), 0);
    const flex = (right - X0 + GAP) / U - fixed;
    let x = X0;
    for (const [lab, uu] of row.keys) {
      const w = (uu === 'flex' ? flex : uu) * U - GAP;
      const cx = x + w / 2;
      const half = lab === '◀' || lab === '▶';
      if (lab === '▲▼') {
        for (const [dz, l2] of [[-0.064, '▲'], [0.064, '▼']]) {
          const k = `${w.toFixed(3)}|0.112`;
          if (!byW.has(k)) byW.set(k, []);
          byW.get(k).push({ p: [cx, 0.222, row.z + dz] });
          legends.push({ x: cx, z: row.z + dz, w, d: 0.112, lab: l2 });
        }
      } else {
        const dd = half ? 0.112 : d, zz = half ? row.z + 0.064 : row.z;
        const k = `${w.toFixed(3)}|${dd}`;
        if (!byW.has(k)) byW.set(k, []);
        byW.get(k).push({ p: [cx, 0.222, zz] });
        legends.push({ x: cx, z: zz, w, d: dd, lab });
      }
      x += w + GAP;
    }
  }
  for (const [k, xf] of byW) {
    const [w, d] = k.split('|').map(Number);
    instanced(rbox(w, 0.05, d, 0.028, 2), keyM, xf, g, { line: 0.4 });
  }
  // legends: one printed overlay over the whole keyboard (layer 1, so key outlines survive)
  const KX = 3.84, KZ0 = -1.23, KZ = 1.68;
  const legTex = canvas(2048, 896, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const sx = w / KX, sz = h / KZ;
    c.fillStyle = '#dcd6cf'; c.textBaseline = 'middle';
    for (const L of legends) {
      const px = (L.x + KX / 2) * sx, pz = (L.z - KZ0) * sz, kw = L.w * sx, kd = L.d * sz;
      if (!L.lab) continue;
      if (L.lab.length === 1 && !/[⌘◀▶▲▼⏻]/.test(L.lab)) {
        c.font = `500 ${kd * 0.42}px ${SANS}`; c.textAlign = 'center';
        c.fillText(L.lab, px, pz);
      } else if (/^F\d+$/.test(L.lab) || L.lab === 'esc') {
        c.font = `500 ${kd * 0.36}px ${SANS}`; c.textAlign = 'center';
        c.fillText(L.lab, px, pz + kd * 0.05);
      } else if (/[⌘◀▶▲▼⏻]/.test(L.lab)) {
        c.font = `500 ${Math.min(kd, 50) * 0.5}px ${SANS}`; c.textAlign = 'center';
        c.fillText(L.lab, px, pz);
      } else {
        c.font = `500 ${kd * 0.24}px ${SANS}`; c.textAlign = 'left';
        c.fillText(L.lab, px - kw / 2 + 10, pz + kd * 0.26);
      }
    }
  });
  const legM = Cel(0xffffff, { map: legTex, transparent: true, rim: 0.2, half: 0.04 });
  legM.depthWrite = false;
  const leg = mesh(new THREE.PlaneGeometry(KX, KZ), legM, g, [0, 0.2485, KZ0 + KZ / 2], [-PI / 2, 0, 0], { cast: false, recv: false, line: 0 });
  leg.layers.set(1);

  // Enter (Clawd's key) — keeps its own mesh and legend; world.js presses it
  S.enterKey = mesh(rbox(0.6, 0.07, 0.3, 0.034, 3), Cel(0xe58a6e, { rim: 0.4, spec: 0.35, specSize: 0.04, half: 0.06 }), g, [1.6, 0.225, -0.3], [0, 0, 0], { line: 0.5 });
  {
    const t = canvas(256, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#fff3ea'; c.font = `600 34px ${SANS}`; c.textAlign = 'right'; c.textBaseline = 'middle';
      c.fillText('return', w - 22, h * 0.68);
      c.lineWidth = 6; c.strokeStyle = '#fff3ea'; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(w - 28, 26); c.lineTo(w - 28, 48); c.lineTo(w - 70, 48); c.moveTo(w - 60, 38); c.lineTo(w - 70, 48); c.lineTo(w - 60, 58); c.stroke();
    });
    const m = Cel(0xffffff, { map: t, transparent: true, rim: 0.2 });
    m.depthWrite = false;
    const p = mesh(new THREE.PlaneGeometry(0.58, 0.29), m, S.enterKey, [0, 0.0352, 0], [-PI / 2, 0, 0], { cast: false, recv: false, line: 0 });
    p.layers.set(1);
  }

  // side speaker grilles (perforated)
  {
    const t = canvas(128, 1024, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = 'rgba(40,36,44,0.82)';
      const nx = 6, nz = 52;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = (i + 0.5 + (j % 2) * 0.5) * (w / (nx + 0.5)), y = (j + 0.5) * (h / nz);
        c.beginPath(); c.arc(x, y, 4.2, 0, PI * 2); c.fill();
      }
    });
    const m = Cel(0xffffff, { map: t, transparent: true, rim: 0.1 });
    m.depthWrite = false;
    for (const s of [-1, 1]) { const p = mesh(new THREE.PlaneGeometry(0.2, 1.6), m, g, [s * 2.13, 0.2008, -0.39], [-PI / 2, 0, 0], { cast: false, recv: false, line: 0 }); p.layers.set(1); }
  }
  // trackpad + a thumb notch at the front lip
  mesh(slabGeo(1.9, 1.02, 0.007, 0.1, 0.0025, 1), Cel(0xdcd8d2, { spec: 0.5, specSize: 0.04, rim: 0.3, half: 0.05 }), g, [0, 0.198, 1.08], [0, 0, 0], { line: 0.4 });
  mesh(slabGeo(0.6, 0.06, 0.03, 0.025, 0.008, 2), shellDk, g, [0, 0.175, 1.69], [0, 0, 0], { line: 0.3, cast: false });
  // ports on the left side (local −x), facing out
  {
    const portM = Cel(0x26232b, { rim: 0.1 });
    for (const z of [0.55, 0.9]) mesh(panelGeo(0.17, 0.055, 0.004, 0.027, 0.001, 1), portM, g, [-2.283, 0.085, z], [0, -PI / 2, 0], { cast: false, recv: false, line: 0.3 });
    mesh(new THREE.CircleGeometry(0.03, 32), portM, g, [-2.284, 0.085, -0.9], [0, -PI / 2, 0], { cast: false, recv: false, line: 0.3 });
    mesh(new THREE.CircleGeometry(0.012, 24), Cel(0x8fe0a0, { selfLit: 1.2, rim: 0 }), g, [-2.284, 0.085, 1.25], [0, -PI / 2, 0], { cast: false, recv: false, line: 0 });
  }
  // hinge barrel with end caps
  mesh(lathe([[0.0, -1.9], [0.07, -1.9], [0.075, -1.88, 0.02], [0.075, 1.88, 0.02], [0.07, 1.9], [0.0, 1.9]], 48, 0.015), Cel(0x6c6872, { spec: 0.6, specSize: 0.05, rim: 0.4, half: 0.08 }), g, [0, 0.2, -1.66], [0, 0, -PI / 2], { line: 0.5 });

  // ---- the lid ----
  const lid = group(g, 0, 0.2, -1.7);
  lid.rotation.x = -0.28;
  mesh(panelGeo(4.6, 3.1, 0.11, 0.29, 0.022, 1), shell, lid, [0, 1.56, -0.015], [0, 0, 0], { line: 0.8 });
  // glass bezel
  mesh(panelGeo(4.48, 2.98, 0.04, 0.22, 0.008, 2), Cel(0x1d1b21, { spec: 0.7, specSize: 0.06, rim: 0.3, half: 0.06 }), lid, [0, 1.57, 0.06], [0, 0, 0], { line: 0.6 });
  mesh(new THREE.CircleGeometry(0.026, 32), Cel(0x0d0c10, { spec: 1.0, specSize: 0.2, rim: 0 }), lid, [0, 3.025, 0.0805], [0, 0, 0], { cast: false, recv: false, line: 0 });
  mesh(new THREE.RingGeometry(0.026, 0.036, 32), Cel(0x3a3842, { rim: 0 }), lid, [0, 3.025, 0.0805], [0, 0, 0], { cast: false, recv: false, line: 0 });
  {
    const t = canvas(512, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#8a8590'; c.font = `500 34px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('kakigōri lab', w / 2, h / 2 + 2);
    });
    const m = Cel(0xffffff, { map: t, transparent: true, rim: 0 });
    m.depthWrite = false;
    const p = mesh(new THREE.PlaneGeometry(0.8, 0.1), m, lid, [0, 0.16, 0.0812], [0, 0, 0], { cast: false, recv: false, line: 0 });
    p.layers.set(1);
  }
  S.screenCanvas = document.createElement('canvas');
  S.screenCanvas.width = 768; S.screenCanvas.height = 512;
  S.screenTex = new THREE.CanvasTexture(S.screenCanvas);
  S.screenTex.colorSpace = THREE.SRGBColorSpace;
  S.screenMat = new THREE.MeshBasicMaterial({ map: S.screenTex });
  S.screen = mesh(new THREE.PlaneGeometry(4.2, 2.75), S.screenMat, lid, [0, 1.6, 0.085], [0, 0, 0], { cast: false, recv: false, line: 0 });
  // stickers on the lid back (die-cut, white border)
  {
    const sticker = (w, h, draw) => {
      const t = canvas(w, h, (c) => { c.clearRect(0, 0, w, h); draw(c, w, h); });
      const m = Cel(0xffffff, { map: t, transparent: true, rim: 0.4, spec: 0.3, specSize: 0.03, half: 0.05 });
      m.depthWrite = false;
      return m;
    };
    const crabM = sticker(256, 256, (c, w, h) => {
      c.fillStyle = '#ffffff'; rr(c, 6, 6, w - 12, h - 12, 46); c.fill();
      c.fillStyle = '#2d2730'; rr(c, 18, 18, w - 36, h - 36, 36); c.fill();
      const px = 18, ox = 38, oy = 70;
      ['.#......#.', '..#....#..', '.########.', '##.####.##', '.########.', '.#.#..#.#.'].forEach((r, j) => [...r].forEach((ch, k) => { if (ch === '#') { c.fillStyle = '#f08a76'; c.fillRect(ox + k * px, oy + j * px, px, px); } }));
    });
    const iceM = sticker(256, 256, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 4, 0, PI * 2); c.fill();
      c.fillStyle = '#e2343c'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 16, 0, PI * 2); c.fill();
      c.fillStyle = '#fff6ea'; c.font = `900 140px "Hiragino Mincho ProN", serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('氷', w / 2, h / 2 + 8);
    });
    const sunM = sticker(256, 160, (c, w, h) => {
      c.fillStyle = '#ffffff'; rr(c, 4, 4, w - 8, h - 8, 40); c.fill();
      const gr = c.createLinearGradient(0, 14, 0, h - 14); gr.addColorStop(0, '#ffb35c'); gr.addColorStop(1, '#ff7a6b');
      c.fillStyle = gr; rr(c, 14, 14, w - 28, h - 28, 32); c.fill();
      c.fillStyle = '#fff1c8'; c.beginPath(); c.arc(w / 2, h * 0.62, 38, PI, 0); c.fill();
      c.fillStyle = '#4f86c6'; for (let i = 0; i < 3; i++) { c.fillRect(30, h * 0.66 + i * 14, w - 60, 6); }
    });
    const back = (m, x, y, s, rot) => { const p = mesh(new THREE.PlaneGeometry(s * (m.map.image.width / m.map.image.height), s), m, lid, [x, y, -0.0712], [0, PI, rot], { cast: false, recv: false, line: 0 }); p.layers.set(1); };
    back(crabM, -0.9, 2.15, 0.62, 0.12);
    back(iceM, 1.15, 1.0, 0.5, -0.2);
    back(sunM, 0.7, 2.35, 0.42, 0.06);
  }
  S.lid = lid;
  S.laptop = g;
  return g;
}

// ---------------------------------------------------------------- board + slicer
function boardTextures() {
  const R = rng(31);
  const strips = 9;
  const tones = [];
  for (let i = 0; i < strips; i++) tones.push(i % 2 ? ['#dbb582', '#b98a56'] : ['#eccfa0', '#c9a06c']);
  const top = canvas(1536, 1152, (c, w, h) => {
    const sh = h / strips;
    for (let i = 0; i < strips; i++) {
      const [base, line] = tones[i];
      c.fillStyle = base; c.fillRect(0, i * sh, w, sh + 1);
      // long grain
      for (let k = 0; k < 14; k++) {
        const y0 = i * sh + R() * sh, a = 0.12 + R() * 0.22, ph = R() * 10, fr = 0.002 + R() * 0.004;
        c.strokeStyle = line; c.globalAlpha = a; c.lineWidth = 1 + R() * 2.2;
        c.beginPath();
        for (let x = 0; x <= w; x += 12) c.lineTo(x, y0 + Math.sin(x * fr + ph) * sh * 0.12 + Math.sin(x * 0.03 + ph) * 1.2);
        c.stroke();
      }
      c.globalAlpha = 1;
      // glue line between strips
      c.fillStyle = 'rgba(120,80,40,0.35)'; c.fillRect(0, i * sh - 1, w, 2);
    }
    // routed juice groove: shadowed wall, the groove floor, a catch-light on the far wall
    const m = 0.13 * w / 3.4, r = 0.16 * w / 3.4;
    c.lineWidth = 16; c.strokeStyle = 'rgba(130,86,44,0.55)'; rr(c, m + 2, m + 3, w - 2 * m, h - 2 * m, r); c.stroke();
    c.lineWidth = 7; c.strokeStyle = 'rgba(100,64,32,0.5)'; rr(c, m + 4, m + 5, w - 2 * m, h - 2 * m, r); c.stroke();
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,240,210,0.75)'; rr(c, m - 6, m - 6, w - 2 * m + 2, h - 2 * m + 2, r); c.stroke();
    // a few knife marks in the middle
    for (let k = 0; k < 18; k++) {
      const x = w * (0.3 + R() * 0.45), y = h * (0.25 + R() * 0.5), l = 30 + R() * 70, a = (R() - 0.5) * 0.5;
      c.strokeStyle = 'rgba(120,80,40,0.18)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      c.strokeStyle = 'rgba(255,245,225,0.25)'; c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x + Math.cos(a) * l, y + 2 + Math.sin(a) * l); c.stroke();
    }
  });
  // the board ends show every strip's end grain
  const end = canvas(1024, 128, (c, w, h) => {
    const sw = w / strips;
    for (let i = 0; i < strips; i++) {
      const [base, line] = tones[i];
      c.fillStyle = base; c.fillRect(i * sw, 0, sw + 1, h);
      c.save(); c.beginPath(); c.rect(i * sw, 0, sw, h); c.clip();
      const px = i * sw + sw * (R() < 0.5 ? -0.6 : 1.6), py = h * (R() < 0.5 ? -1.2 : 2.2);
      c.strokeStyle = line; c.globalAlpha = 0.35;
      for (let rr2 = 20; rr2 < 500; rr2 += 7 + R() * 5) { c.lineWidth = 1.2 + R() * 1.6; c.beginPath(); c.arc(px, py, rr2, 0, PI * 2); c.stroke(); }
      c.restore(); c.globalAlpha = 1;
      c.fillStyle = 'rgba(110,70,35,0.4)'; c.fillRect(i * sw - 1, 0, 2, h);
    }
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(90,60,30,0.1)'); gr.addColorStop(1, 'rgba(90,60,30,0.3)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const side = canvas(1024, 96, (c, w, h) => {
    c.fillStyle = tones[0][0]; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 10; k++) {
      const y0 = R() * h; c.strokeStyle = tones[0][1]; c.globalAlpha = 0.25; c.lineWidth = 1 + R() * 1.5;
      c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + Math.sin(x * 0.006 + k) * 6); c.stroke();
    }
    c.globalAlpha = 1;
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(90,60,30,0)'); gr.addColorStop(1, 'rgba(90,60,30,0.22)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  return { top, end, side };
}

export function buildSlicer(root, S, POS) {
  const g = group(root, ...POS.board);
  const T = boardTextures();
  const o = { rim: 0.5, half: 0.06, texAmt: 0.02 };
  const endM = Cel(0xffffff, { map: T.end, ...o }), topM = Cel(0xffffff, { map: T.top, spec: 0.1, specSize: 0.02, ...o }), sideM = Cel(0xffffff, { map: T.side, ...o });
  const board = new THREE.Mesh(rbox(3.4, 0.25, 2.5, 0.05, 4), [endM, endM, topM, sideM, sideM, sideM]);
  board.position.set(0, 0.125, 0);
  board.castShadow = board.receiveShadow = true; board.userData.line = 0.8;
  g.add(board);
  // little rubber feet peeking out
  instanced(lathe([[0, 0], [0.09, 0], [0.1, 0.01, 0.006], [0.09, 0.02], [0, 0.02]], 32, 0.005), Cel(0x3a3438, { rim: 0.2 }), [[-1.5, -1.05], [1.5, -1.05], [-1.5, 1.05], [1.5, 1.05]].map(([x, z]) => ({ p: [x, -0.015, z] })), g, { line: 0.3, cast: false });

  const steel = Chrome(0xd4dbe2, 0.85, { specSize: 0.06 });
  const edgeM = Chrome(0xffffff, 0.9, { specSize: 0.12, half: 0.22, side: THREE.DoubleSide });
  const cast = Cel(0x56606c, { spec: 0.45, specSize: 0.04, rim: 0.5, half: 0.07, shade: 0xe0e8ff });
  const red = Cel(0xd94b45, { spec: 0.7, specSize: 0.05, rim: 0.85, half: 0.09 });
  const bz = POS.bladeZ - POS.board[2];
  const PX = -1.5, PY = 0.6;

  // ---- the cast pivot bracket: a bolted flange and two arched cheeks ----
  mesh(slabGeo(0.6, 0.5, 0.05, 0.1, 0.018, 3), cast, g, [PX, 0.25, bz], [0, 0, 0], { line: 0.85 });
  const cheek = new THREE.Shape();
  cheek.moveTo(-0.24, -0.3); cheek.lineTo(0.24, -0.3);
  cheek.quadraticCurveTo(0.17, -0.26, 0.16, -0.17); cheek.lineTo(0.16, 0);
  cheek.absarc(0, 0, 0.16, 0, PI, false);
  cheek.lineTo(-0.16, -0.17); cheek.quadraticCurveTo(-0.17, -0.26, -0.24, -0.3);
  const chG = extrude(cheek, 0.06, 0.016, 3, 32);
  for (const s of [-1, 1]) mesh(chG, cast, g, [PX, PY, bz + s * 0.068], [0, 0, 0], { line: 0.9 });
  // screws in the flange (cross-head)
  {
    const t = canvas(64, 64, (c, w, h) => { c.fillStyle = '#b8c0c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a5058'; c.fillRect(w / 2 - 4, 10, 8, h - 20); c.fillRect(10, h / 2 - 4, w - 20, 8); });
    const sg = lathe([[0, 0], [0.05, 0], [0.05, 0.008, 0.004], [0.035, 0.022, 0.01], [0, 0.026]], 32, 0.006);
    planarUV(sg, 'x', 'z', [-0.05, -0.05], [0.05, 0.05]);
    instanced(sg, Cel(0xffffff, { map: t, spec: 0.9, specSize: 0.06, rim: 0.5 }), [[-0.22, -0.17], [0.22, 0.17], [-0.22, 0.17], [0.22, -0.17]].map(([x, z]) => ({ p: [PX + x, 0.3, bz + z] })), g, { line: 0.4, cast: false });
  }
  // the through-bolt: domed head one side, washer + hex nut the other
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 32), steel, g, [PX, PY, bz], [PI / 2, 0, 0], { line: 0.5 });
  mesh(lathe([[0, 0], [0.065, 0], [0.065, 0.012, 0.005], [0.0, 0.04]], 48, 0.012), steel, g, [PX, PY, bz - 0.098], [-PI / 2, 0, 0], { line: 0.6 });
  mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 48), steel, g, [PX, PY, bz + 0.104], [PI / 2, 0, 0], { line: 0.4 });
  mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 6), steel, g, [PX, PY, bz + 0.13], [PI / 2, PI / 6, 0], { line: 0.6 });

  // ---- the moving arm (S.slicer rotates about z at the pivot) ----
  const arm = group(g, PX, PY, bz);
  // tapered bar from the pivot boss to the grip
  {
    const s = new THREE.Shape();
    s.moveTo(0, -0.075); s.lineTo(2.6, -0.05); s.lineTo(2.62, 0.05); s.lineTo(0, 0.075); s.absarc(0, 0, 0.075, PI / 2, PI * 1.5, false);
    mesh(extrude(s, 0.07, 0.018, 3, 20), steel, arm, [0, 0, 0], [0, 0, 0], { line: 0.85 });
  }
  // blade: a flat-ground body and a single bevel on the far face, with an angled tip
  {
    const s = new THREE.Shape();
    s.moveTo(0.18, -0.03); s.lineTo(2.7, -0.03); s.lineTo(2.92, -0.24); s.lineTo(0.28, -0.24); s.quadraticCurveTo(0.18, -0.24, 0.18, -0.14); s.closePath();
    mesh(extrude(s, 0.022, 0.005, 1, 12), steel, arm, [0, 0, 0], [0, 0, 0], { line: 0.75 });
    // the bevel: a wedge strip below the body, flat on +z, ground on −z, catching the light
    const L0 = 0.28, L1 = 2.9;
    const pos = [], idx = [];
    const yTop = -0.24, yEdge = -0.315;
    // cross-section (z, y) along x: body face +0.011, bevel down to the edge at z = +0.009
    const sec = [[0.011, yTop], [0.009, yEdge], [-0.011, yTop]];
    for (const x of [L0, L1]) for (const [z, y] of sec) pos.push(x + (y - yTop) * (x > 1 ? -0.9 : 0.0), y, z);
    idx.push(0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5, 0, 1, 2, 3, 5, 4, 0, 2, 3, 2, 5, 3);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bg.setIndex(idx);
    const ng = bg.toNonIndexed(); ng.computeVertexNormals();
    mesh(ng, edgeM, arm, [0, 0, 0], [0, 0, 0], { line: 0.7 });
    // rivets
    instanced(new THREE.SphereGeometry(0.022, 16, 8, 0, PI * 2, 0, PI / 2), steel, [0.7, 1.45, 2.2].flatMap((x) => [{ p: [x, -0.105, 0.011], r: [PI / 2, 0, 0] }, { p: [x, -0.105, -0.011], r: [-PI / 2, 0, 0] }]), arm, { line: 0.4, cast: false });
  }
  // the moulded grip on a chrome ferrule (Clawd rides on top of it)
  {
    const fer = lathe([[0, 0], [0.072, 0], [0.078, 0.02, 0.008], [0.078, 0.1, 0.008], [0.07, 0.12], [0, 0.12]], 48, 0.008);
    fer.rotateZ(-PI / 2);
    mesh(fer, steel, arm, [2.5, 0, 0], [0, 0, 0], { line: 0.6 });
    const prof = [[0, 0], [0.085, 0], [0.105, 0.05, 0.03]];
    for (let i = 0; i < 3; i++) prof.push([0.1, 0.12 + i * 0.2, 0.06], [0.112, 0.22 + i * 0.2, 0.06]);
    prof.push([0.118, 0.76, 0.05], [0.125, 0.84, 0.05], [0.09, 0.9, 0.04], [0.0, 0.92]);
    const grip = lathe(prof, 64, 0.03, 4);
    grip.rotateZ(-PI / 2);
    mesh(grip, red, arm, [2.6, 0, 0], [0, 0, 0], { line: 0.9 });
  }
  arm.rotation.z = 0.36;
  S.slicer = arm;
  return g;
}
