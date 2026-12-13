// The classic Japanese aluminium ice tray (アルミ製氷皿) with its lever-release divider.
// A tapered pan with a rolled, frosted lip and a frost fringe down the walls; condensation beads
// below the frost line; a stamped divider (spine + slanted cross plates with stiffening ribs,
// rivets and rolled top edges); the hinged strap lever with a moulded blue grip; and the cubes —
// rounded, clear at the faces with a cloudy core and tiny trapped bubbles.
import * as THREE from 'three';
import { Cel } from '../cel.js';
import { Glass } from '../glass.js';
import { group, mesh, rng } from '../kit.js';
import { rrectLoop, rrect, rbox, slabGeo, instanced, canvas, Droplet, IceCore, Chrome } from './util.js';

const PI = Math.PI;

export function buildTray(root, S, POS) {
  const g = group(root, ...POS.tray);
  const W = 2.2, L = 4.4, H = 0.5;
  const alu = Chrome(0xd0d6dc, 0.4, { spec: 0.95, specSize: 0.05, rim: 0.7, half: 0.12, shade: 0xf6eee6, shadeAmt: 0.85 });
  const aluDk = Cel(0xa3adb9, { spec: 0.8, specSize: 0.045, rim: 0.6, half: 0.1, shade: 0xdde8ff, shadeAmt: 0.8 });
  const frostM = Cel(0xf1f7fb, { spec: 0.35, specSize: 0.03, rim: 0.9, half: 0.05, texAmt: 0.14, texScale: 16, shade: 0xe4ecff });

  // ---------- the pan: a lofted, flared wall between two rounded-rect loops ----------
  const NB = 10;
  const bot = rrectLoop(W - 0.14, L - 0.14, 0.12, NB), top = rrectLoop(W, L, 0.18, NB);
  const n = bot.length;
  // perimeter parameter for the wall texture
  const lens = [0];
  for (let i = 1; i <= n; i++) { const a = top[i - 1], b = top[i % n]; lens.push(lens[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const per = lens[n];
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const b = bot[i % n], t = top[i % n];
    const nn = new THREE.Vector3(t[2], -0.14, t[3]).normalize();
    pos.push(b[0], 0.0, b[1], t[0], H, t[1]);
    nor.push(nn.x, nn.y, nn.z, nn.x, nn.y, nn.z);
    uv.push(lens[i] / per, 0, lens[i] / per, 1);
  }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } // outward-facing
  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wallGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  wallGeo.setIndex(idx);
  // frost fringe + soft vertical sheen, painted around the perimeter
  const frostLine = (u) => 0.66 + 0.05 * Math.sin(u * PI * 2 * 7) + 0.03 * Math.sin(u * PI * 2 * 19 + 1) + 0.02 * Math.sin(u * PI * 2 * 41 + 2);
  const wallTex = canvas(4096, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0, '#aeb8c3'); gr.addColorStop(0.55, '#ccd4dc'); gr.addColorStop(1, '#dfe5eb');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    // faint pressing marks (vertical sheen bands)
    for (let i = 0; i < 60; i++) { const x = (i / 60) * w + Math.sin(i * 7.3) * 20; c.fillStyle = `rgba(255,255,255,${0.04 + 0.04 * Math.sin(i * 3.1) ** 2})`; c.fillRect(x, 0, 10 + 14 * Math.abs(Math.sin(i)), h); }
    // frost: a ragged white fringe from the rim down, with fern-like crystals on its edge
    const R = rng(4);
    c.fillStyle = '#eef5fa';
    c.beginPath(); c.moveTo(0, 0);
    for (let x = 0; x <= w; x += 8) c.lineTo(x, h * (1 - frostLine(x / w)));
    c.lineTo(w, 0); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(238,245,250,0.95)'; c.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const x = R() * w, y0 = h * (1 - frostLine(x / w)) - 2, len = 10 + R() * 34;
      c.lineWidth = 2 + R() * 2;
      c.beginPath(); c.moveTo(x, y0); c.lineTo(x + (R() - 0.5) * 8, y0 + len); c.stroke();
      c.lineWidth = 1.5;
      for (let k = 1; k < 4; k++) { const yy = y0 + (len * k) / 4; c.beginPath(); c.moveTo(x, yy); c.lineTo(x - 6 - R() * 5, yy + 5); c.moveTo(x, yy); c.lineTo(x + 6 + R() * 5, yy + 5); c.stroke(); }
    }
    // the frost's shaded underside and sparkle
    c.strokeStyle = 'rgba(150,175,200,0.35)'; c.lineWidth = 3;
    c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * (1 - frostLine(x / w)) + 3); c.stroke();
    for (let i = 0; i < 500; i++) { const x = R() * w, y = R() * h * (1 - frostLine(x / w)); c.fillStyle = `rgba(255,255,255,${0.5 + R() * 0.5})`; c.fillRect(x, y, 2 + R() * 2, 2 + R() * 2); }
    c.fillStyle = 'rgba(180,200,222,0.4)';
    for (let i = 0; i < 300; i++) { const x = R() * w, y = R() * h * (1 - frostLine(x / w)); c.fillRect(x, y, 2, 2); }
  });
  // the frost glows faintly so it still reads as frost on the shaded walls
  const frostMask = canvas(1024, 128, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(0, 0);
    for (let x = 0; x <= w; x += 4) c.lineTo(x, h * (1 - frostLine(x / w)));
    c.lineTo(w, 0); c.closePath(); c.fill();
  });
  const wallM = Chrome(0xffffff, 0.38, { map: wallTex, emissive: 0xc8dcf0, emissiveMap: frostMask, ei: 0.32, spec: 0.85, specSize: 0.05, rim: 0.7, half: 0.12, shade: 0xfbf1e8, shadeAmt: 0.85, side: THREE.DoubleSide });
  mesh(wallGeo, wallM, g, [0, 0, 0], [0, 0, 0], { line: 0.85 });
  // floor
  const floorShape = rrect(W - 0.14, L - 0.14, 0.12);
  const fg = new THREE.ShapeGeometry(floorShape, 10);
  fg.rotateX(-PI / 2);
  mesh(fg, aluDk, g, [0, 0.012, 0], [0, 0, 0], { line: 0.4 });
  // rolled lip (frosted)
  const lipPts = top.map(([x, z, nx, nz]) => new THREE.Vector3(x + nx * 0.028, H + 0.015, z + nz * 0.028));
  const lip = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lipPts, true, 'centripetal'), 260, 0.036, 12, true);
  mesh(lip, frostM, g, [0, 0, 0], [0, 0, 0], { line: 0.75 });
  // a stamped stiffening bead around the wall, just under the frost
  const beadPts = [];
  for (const [i, b] of bot.entries()) { const t = top[i], k = 0.36; beadPts.push(new THREE.Vector3(b[0] + (t[0] - b[0]) * k + t[2] * 0.006, H * k, b[1] + (t[1] - b[1]) * k + t[3] * 0.006)); }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beadPts, true, 'centripetal'), 260, 0.014, 8, true), alu, g, [0, 0, 0], [0, 0, 0], { line: 0.45, cast: false });

  // ---------- condensation beads below the frost line ----------
  {
    const R = rng(12);
    const xf = [];
    const up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let k = 0; k < 170; k++) {
      const u = R();
      // find the loop segment at u
      const s = u * per;
      let i = 0; while (i < n - 1 && lens[i + 1] < s) i++;
      const f = (s - lens[i]) / Math.max(lens[i + 1] - lens[i], 1e-6);
      const b0 = bot[i], b1 = bot[(i + 1) % n], t0 = top[i], t1 = top[(i + 1) % n];
      const v = 0.08 + R() * (frostLine(u) - 0.16);
      const bx = b0[0] + (b1[0] - b0[0]) * f, bz = b0[1] + (b1[1] - b0[1]) * f;
      const tx = t0[0] + (t1[0] - t0[0]) * f, tz = t0[1] + (t1[1] - t0[1]) * f;
      const nx = t0[2] + (t1[2] - t0[2]) * f, nz = t0[3] + (t1[3] - t0[3]) * f;
      const nrm = new THREE.Vector3(nx, -0.14, nz).normalize();
      const p = new THREE.Vector3(bx + (tx - bx) * v, H * v, bz + (tz - bz) * v).addScaledVector(nrm, 0.002);
      const vert = up.clone().addScaledVector(nrm, -nrm.dot(up)).normalize();
      const side = new THREE.Vector3().crossVectors(vert, nrm).normalize();
      m.makeBasis(vert, nrm, side);
      q.setFromRotationMatrix(m);
      const r = 0.011 + Math.pow(R(), 2.2) * 0.03;
      const drip = R() < 0.12 ? 1.9 : 1.0 + R() * 0.25;
      xf.push({ p: [p.x, p.y, p.z], q: q.clone(), s: [r * drip, r * 0.6, r] });
    }
    const dome = new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI / 2);
    instanced(dome, Droplet({ tint: 0x8fb6cc }), xf, g, { line: 0, cast: false, recv: false, layer: 1 }).renderOrder = 4;
  }

  // ---------- the cubes (2 × 6): rounded ice, cloudy cores ----------
  const ice = Glass({ tint: 0xcbe8f6, edge: 0x4f8fb0, fill: 0.36, frost: 0.4, streak: 1.0 });
  const coreM = IceCore({ amt: 0.72 }); // drawn after the glass body so its alpha doesn't hide the cloud
  const cubeG = group(g, 0, 0, 0);
  S.cubes = [];
  const cubeGeo = rbox(0.9, 0.42, 0.62, 0.07, 3), coreGeo = rbox(0.66, 0.26, 0.42, 0.11, 3);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) {
    const cu = mesh(cubeGeo, ice, cubeG, [-0.5 + c * 1.0, 0.27, -1.75 + r * 0.7], [0, 0, 0], { cast: false, recv: false, noLine: true });
    cu.renderOrder = 2;
    const core = mesh(coreGeo, coreM, cu, [0, 0.01, 0], [0, 0.3 * (r + c), 0], { cast: false, recv: false, line: 0 });
    core.layers.set(1); core.renderOrder = 3;
    S.cubes.push(cu);
  }

  // ---------- the divider (S.trayGrid): spine + slanted cross plates ----------
  const grid = group(g, 0, 0, 0);
  mesh(rbox(0.035, 0.46, L - 0.16, 0.012, 2), alu, grid, [0, 0.27, 0], [0, 0, 0], { line: 0.7 });
  mesh(new THREE.CylinderGeometry(0.022, 0.022, L - 0.16, 24), alu, grid, [0, 0.5, 0], [PI / 2, 0, 0], { line: 0.6 });
  // end hook over the far lip
  mesh(rbox(0.06, 0.05, 0.16, 0.02, 2), alu, grid, [0, 0.53, -(L / 2 - 0.04)], [0, 0, 0], { line: 0.6 });
  const rivets = [];
  for (let r = 0; r < 5; r++) {
    const z = -1.4 + r * 0.7;
    const pl = group(grid, 0, 0.26, z);
    pl.rotation.x = 0.08;
    mesh(rbox(W - 0.18, 0.44, 0.024, 0.01, 2), alu, pl, [0, 0, 0], [0, 0, 0], { line: 0.7 });
    mesh(new THREE.CylinderGeometry(0.016, 0.016, W - 0.18, 20), alu, pl, [0, 0.22, 0], [0, 0, PI / 2], { line: 0.5 });
    // stamped stiffening ribs on both faces
    for (const s of [-1, 1]) mesh(rbox(W - 0.5, 0.03, 0.02, 0.009, 2), aluDk, pl, [0, -0.04, s * 0.012], [0, 0, 0], { line: 0.35, cast: false });
    for (const s of [-1, 1]) rivets.push({ p: [s * 0.0175, 0.26 + 0.12, z + 0.01], r: [0, 0, -s * PI / 2] }, { p: [s * 0.0175, 0.26 - 0.12, z - 0.01], r: [0, 0, -s * PI / 2] });
  }
  instanced(new THREE.SphereGeometry(0.018, 12, 6, 0, PI * 2, 0, PI / 2), aluDk, rivets, grid, { line: 0.3, cast: false });
  // hinge knuckle at the lever end
  mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 32), aluDk, grid, [0, 0.55, L / 2 - 0.2], [0, 0, PI / 2], { line: 0.6 });

  // ---------- the lever (S.trayLever): stamped strap + moulded grip ----------
  const lever = group(g, 0, 0.55, L / 2 - 0.2);
  mesh(rbox(0.19, 0.045, 1.26, 0.02, 3), alu, lever, [0, 0, 0.5], [0, 0, 0], { line: 0.8 });
  mesh(rbox(0.07, 0.02, 1.0, 0.01, 2), aluDk, lever, [0, 0.028, 0.48], [0, 0, 0], { line: 0.4 });
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.27, 32), alu, lever, [0, 0, 0], [0, 0, PI / 2], { line: 0.5 });
  const blue = Cel(0x4f8fc8, { spec: 0.6, specSize: 0.045, rim: 0.8, half: 0.08 });
  const blueDk = Cel(0x3f7bb2, { spec: 0.5, specSize: 0.04, rim: 0.7, half: 0.07 });
  mesh(slabGeo(1.3, 0.44, 0.12, 0.17, 0.04, 3), blue, lever, [0, -0.04, 1.3], [0, 0, 0], { line: 0.85 });
  const ribs = [];
  for (let i = -3; i <= 3; i++) ribs.push({ p: [i * 0.15, 0.08, 1.3] });
  instanced(rbox(0.05, 0.02, 0.3, 0.009, 2), blueDk, ribs, lever, { line: 0.45, cast: false });
  lever.rotation.x = -0.32;
  S.trayLever = lever; S.trayGrid = grid; S.tray = g;

  // the cube Clawd carries (dynamic, in world space)
  S.carryCube = mesh(rbox(0.7, 0.4, 0.55, 0.065, 3), ice, root, [0, -50, 0], [0, 0, 0], { cast: false, recv: false, noLine: true });
  S.carryCube.renderOrder = 2;
  const cc = mesh(rbox(0.46, 0.2, 0.32, 0.08, 3), coreM, S.carryCube, [0, 0.01, 0], [0, 0.4, 0], { cast: false, recv: false, line: 0 });
  cc.layers.set(1); cc.renderOrder = 3;
  return g;
}
