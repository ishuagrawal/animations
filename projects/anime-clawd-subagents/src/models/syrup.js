// The syrup station: three turned-wood tipping cradles, each holding a retro kakigōri syrup
// bottle (fluted shoulders, a chrome cap ring and pour spout, a printed paper label with art,
// the syrup with a meniscus). A paddle lever on each cradle tips it (world.js rotates `pivot`).
// Interface (unchanged): S.cradles = [{ pivot, cr, pad, mouth, col, liq }]; the paddle top is at
// cr-local (0.75, −0.015, 0.45); the mouth is at bottle-local z = 1.0.
import * as THREE from 'three';
import { Cel } from '../cel.js';
import { Glass } from '../glass.js';
import { group, mesh, rng } from '../kit.js';
import { slabGeo, splitCaps, lathe, tube, rbox, instanced, canvas, rr, JP, Chrome } from './util.js';

const PI = Math.PI;

function labelTex(kind, name, css) {
  // wraps round the bottle's underside: canvas x = around, canvas top = toward the mouth
  return canvas(1024, 600, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#fff8ec'; rr(c, 4, 4, w - 8, h - 8, 34); c.fill();
    c.strokeStyle = css; c.lineWidth = 9; rr(c, 20, 20, w - 40, h - 40, 24); c.stroke();
    // top band
    c.fillStyle = css; rr(c, 36, 36, w - 72, 84, 14); c.fill();
    c.fillStyle = '#fff8ec'; c.font = `800 54px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('かき氷シロップ', w / 2, 80);
    // art medallion
    const ax = 236, ay = 330, ar = 150;
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ax, ay, ar, 0, PI * 2); c.fill();
    c.strokeStyle = css; c.lineWidth = 7; c.beginPath(); c.arc(ax, ay, ar, 0, PI * 2); c.stroke();
    c.save(); c.beginPath(); c.arc(ax, ay, ar - 5, 0, PI * 2); c.clip();
    if (kind === 0) {
      c.fillStyle = '#e8202e';
      c.beginPath(); c.moveTo(ax, ay + 110); c.bezierCurveTo(ax - 140, ay + 10, ax - 110, ay - 90, ax - 30, ay - 70); c.quadraticCurveTo(ax, ay - 60, ax + 30, ay - 70);
      c.bezierCurveTo(ax + 110, ay - 90, ax + 140, ay + 10, ax, ay + 110); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(ax - 45, ay - 25, 16, 30, -0.5, 0, PI * 2); c.fill();
      c.fillStyle = '#ffe48a';
      for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 20 + (i % 6) * 13; c.beginPath(); c.ellipse(ax + Math.cos(a) * r * 0.9, ay + 15 + Math.sin(a) * r * 0.8, 4, 7, 0, 0, PI * 2); c.fill(); }
      c.fillStyle = '#3fae4a';
      for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i - 2.5) * 0.45; c.beginPath(); c.ellipse(ax + Math.cos(a) * 36, ay - 72 + Math.sin(a) * 14, 34, 11, a, 0, PI * 2); c.fill(); }
      c.fillRect(ax - 5, ay - 112, 10, 34);
    } else if (kind === 1) {
      c.fillStyle = '#9fd36a'; c.beginPath(); c.arc(ax - 15, ay - 5, 92, 0, PI * 2); c.fill();
      c.strokeStyle = '#e9f6cf'; c.lineWidth = 4;
      for (let i = -4; i <= 4; i++) { c.beginPath(); c.ellipse(ax - 15, ay - 5, 92, Math.abs(i) * 20 + 4, 0.6, 0, PI * 2); c.stroke(); }
      for (let i = -3; i <= 3; i++) { c.beginPath(); c.ellipse(ax - 15, ay - 5, Math.abs(i) * 24 + 4, 92, 0.6, 0, PI * 2); c.stroke(); }
      c.fillStyle = '#5a8a3a'; c.fillRect(ax - 20, ay - 112, 10, 26); c.fillRect(ax - 40, ay - 104, 50, 8);
      c.fillStyle = '#3fa84a'; c.beginPath(); c.moveTo(ax + 20, ay + 120); c.arc(ax + 20, ay + 120, 105, -PI * 0.42, -PI * 0.08); c.closePath(); c.fill();
      c.fillStyle = '#b8f08a'; c.beginPath(); c.moveTo(ax + 20, ay + 120); c.arc(ax + 20, ay + 120, 92, -PI * 0.42, -PI * 0.08); c.closePath(); c.fill();
      c.fillStyle = '#f6f2c8'; for (let i = 0; i < 5; i++) { const a = -PI * 0.38 + i * 0.07; c.beginPath(); c.ellipse(ax + 20 + Math.cos(a) * 52, ay + 120 + Math.sin(a) * 52, 3, 7, a, 0, PI * 2); c.fill(); }
    } else {
      const sky = c.createLinearGradient(0, ay - ar, 0, ay + ar); sky.addColorStop(0, '#bfe9ff'); sky.addColorStop(1, '#eaf8ff');
      c.fillStyle = sky; c.fillRect(ax - ar * 1.3, ay - ar * 1.3, ar * 2.6, ar * 2.6);
      c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(ax + 40, ay - 30, 46, 0, PI * 2); c.fill();
      c.fillStyle = '#2a7fd6'; c.fillRect(ax - ar * 1.3, ay + 30, ar * 2.6, ar * 1.3);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(ax - 160 + i * 62, ay + 34, 30, PI, 0); c.fill(); }
      c.fillStyle = '#2a7fd6';
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(ax - 152 + i * 62, ay + 40, 22, PI, 0); c.fill(); }
      c.strokeStyle = '#2f9a4a'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath(); c.moveTo(ax - 110, ay + 30); c.quadraticCurveTo(ax - 100, ay - 40, ax - 60, ay - 90); c.stroke();
      c.fillStyle = '#3fb85a';
      for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.55; c.beginPath(); c.ellipse(ax - 60 + Math.cos(a) * 40, ay - 90 + Math.sin(a) * 26, 44, 12, a, 0, PI * 2); c.fill(); }
    }
    c.restore();
    // the name
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const fs = name.length > 4 ? 100 : 150;
    c.font = `900 ${fs}px ${JP}`;
    c.lineJoin = 'round'; c.lineWidth = 18; c.strokeStyle = '#ffffff'; c.strokeText(name, 660, 300);
    c.fillStyle = css; c.fillText(name, 660, 300);
    c.fillStyle = '#6b5a4e'; c.font = `700 38px ${JP}`;
    c.fillText(['STRAWBERRY · 苺', 'MELON · 甜瓜', 'BLUE HAWAII'][kind], 660, 420);
    c.fillStyle = css;
    for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(70 + i * 34.5, h - 58, 8, 0, PI * 2); c.fill(); }
  });
}

function paddleTex(css) {
  return canvas(512, 352, (c, w, h) => {
    c.fillStyle = '#c8955f'; c.fillRect(0, 0, w, h);
    const R = rng(css.length * 7 + css.charCodeAt(1));
    for (let i = 0; i < 22; i++) {
      const y0 = R() * h; c.strokeStyle = `rgba(130,84,44,${0.18 + R() * 0.2})`; c.lineWidth = 1.5 + R() * 2;
      c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + Math.sin(x * 0.01 + i) * 6); c.stroke();
    }
    c.fillStyle = css; c.beginPath(); c.arc(w / 2, h / 2, 104, 0, PI * 2); c.fill();
    c.strokeStyle = '#fff6e8'; c.lineWidth = 8; c.beginPath(); c.arc(w / 2, h / 2, 88, 0, PI * 2); c.stroke();
    c.fillStyle = '#fff6e8'; c.font = `900 84px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('おす', w / 2, h / 2 + 4);
  });
}

export function buildSyrups(root, S, POS) {
  const woodM = Cel(0xbc8c5c, { tex: 'wood', texAmt: 0.07, texScale: 5, rim: 0.6, half: 0.07, spec: 0.25, specSize: 0.03 });
  const woodLt = Cel(0xd2a674, { tex: 'wood', texAmt: 0.06, texScale: 5, rim: 0.6, half: 0.07, spec: 0.3, specSize: 0.03 });
  const chrome = Chrome(0xe2e8ee, 1.0, { specSize: 0.07 });
  const syrups = [[0xe8202e, 'いちご', '#e8202e'], [0x3fc45a, 'メロン', '#2ea84a'], [0x2f8fe8, 'ブルーハワイ', '#2a7fd6']];

  const post = lathe([
    [0, 0], [0.11, 0], [0.112, 0.035, 0.01], [0.085, 0.07, 0.02], [0.068, 0.11, 0.02], [0.09, 0.16, 0.02], [0.07, 0.21, 0.02],
    [0.06, 0.32, 0.08], [0.056, 0.82, 0.08], [0.082, 0.87, 0.02], [0.082, 0.92, 0.02], [0.064, 0.96, 0.02], [0.064, 1.08], [0, 1.08],
  ], 48, 0.015, 3);
  const ear = slabGeo(0.16, 0.46, 0.18, 0.07, 0.025, 3);
  const pegHead = lathe([[0, 0], [0.05, 0], [0.052, 0.012, 0.008], [0.03, 0.03, 0.015], [0, 0.034]], 32, 0.01);
  const hoopGeo = new THREE.TorusGeometry(0.44, 0.034, 14, 96);
  const railGeo = rbox(0.07, 0.07, 1.0, 0.024, 3);

  // bottle profile: base → body → fluted shoulder → neck → bead under the cap
  const outer = [[0, -1.0], [0.3, -1.0, 0.02], [0.385, -0.985, 0.02], [0.405, -0.93, 0.03], [0.405, 0.16, 0.06], [0.385, 0.3, 0.08], [0.3, 0.46, 0.08],
    [0.17, 0.57, 0.06], [0.125, 0.64, 0.04], [0.12, 0.72, 0.02], [0.12, 0.84], [0.14, 0.85, 0.008], [0.14, 0.88, 0.008], [0.11, 0.89], [0.1, 0.89]];
  const bgeo = lathe(outer, 72, 0.02, 4);
  {
    // embossed flutes on the shoulder
    const p = bgeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const w = Math.max(0, Math.min(1, (y - 0.12) / 0.12)) * Math.max(0, Math.min(1, (0.54 - y) / 0.08));
      if (w <= 0) continue;
      const a = Math.atan2(z, x), r = Math.hypot(x, z);
      const k = 1 + (0.03 * w * Math.pow(Math.max(0, Math.cos(a * 16)), 3)) / Math.max(r, 0.1) * 0.4;
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    bgeo.computeVertexNormals();
  }
  bgeo.rotateX(PI / 2);
  const lgeo = lathe([[0, -0.955], [0.35, -0.955, 0.02], [0.378, -0.93, 0.02], [0.385, -0.88, 0.03], [0.385, 0.15, 0.06], [0.366, 0.29, 0.08], [0.28, 0.44, 0.08], [0.165, 0.535, 0.03], [0.128, 0.565, 0.01], [0.09, 0.556, 0.01], [0, 0.552]], 64, 0.02, 4);
  lgeo.rotateX(PI / 2);
  const capGeo = lathe([[0.118, 0.826], [0.152, 0.83, 0.01], [0.162, 0.85, 0.008], [0.162, 0.866], [0.152, 0.872], [0.162, 0.878], [0.162, 0.895, 0.008], [0.15, 0.912, 0.01],
    [0.075, 0.918, 0.02], [0.056, 0.95, 0.03], [0.04, 0.99, 0.01], [0.04, 1.0, 0.005], [0.028, 1.0], [0.026, 0.97]], 64, 0.01, 3);
  capGeo.rotateX(PI / 2);
  // front + back labels on the two sides, between the hoops
  // the label wraps the underside (what the low cameras see), text up toward the mouth
  const LBL = 2.5;
  const labGeo = new THREE.CylinderGeometry(0.412, 0.412, 0.6, 72, 1, true, -LBL / 2, LBL);
  labGeo.rotateX(PI / 2);

  // ---- one continuous stand: four turned posts shared between neighbouring cradles, set
  // back from the pivot line (the helpers wait between the cradles), each with an ear that
  // reaches forward to carry the axle ends, locked by a peg through the top ----
  {
    const xs = [POS.pour[0][0] - 0.6, ...POS.pour.map((p) => p[0] + 0.6)];
    const PZ = POS.cradle.z - 0.3;
    const lock = [];
    for (const x of xs) {
      mesh(post, woodM, root, [x, 3.0, PZ], [0, 0, 0], { line: 0.8 });
      mesh(ear, woodLt, root, [x, 4.06, PZ + 0.16], [0, 0, 0], { line: 0.8 }); // z −2.12..−1.66: clear of the paddle's swing
      lock.push({ p: [x, 4.24, POS.cradle.z] });
    }
    instanced(pegHead, woodLt, lock, root, { line: 0.5, cast: false });
  }

  S.cradles = [];
  syrups.forEach(([col, label, css], i) => {
    const x = POS.pour[i][0];
    // ---- the tipping cradle ----
    const pivot = group(root, x, POS.cradle.y, POS.cradle.z);
    pivot.rotation.order = 'XYZ';
    const cr = group(pivot, 0, 0, 0);
    for (const z of [-0.95, -0.15]) mesh(hoopGeo, woodLt, cr, [0, 0.1, z], [0, 0, 0], { line: 0.75 });
    for (const s of [-1, 1]) {
      mesh(railGeo, woodM, cr, [s * 0.48, 0.02, -0.55], [0, 0, 0], { line: 0.75 });
      // axle stub from the bracing block into the shared post's ear
      mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.18, 32), woodLt, cr, [s * 0.51, 0, 0], [0, 0, PI / 2], { line: 0.6 });
    }
    // dowel pegs: rail/hoop joints and the axle ends
    // a bracing block on the front hoop that takes each axle stub
    for (const s of [-1, 1]) mesh(rbox(0.1, 0.14, 0.14, 0.03, 3), woodM, cr, [s * 0.47, 0.0, -0.06], [0, 0, 0], { line: 0.6 });
    const pegs = [];
    // pegs where the rails meet the hoops
    for (const s of [-1, 1]) for (const z of [-0.95, -0.15]) pegs.push({ p: [s * 0.515, 0.02, z], r: [0, 0, -s * PI / 2], s: 0.9 });
    instanced(pegHead, woodLt, pegs, cr, { line: 0.5, cast: false });
    // neck collar + lever arm out to the paddle
    mesh(new THREE.TorusGeometry(0.15, 0.028, 12, 64), woodLt, cr, [0, 0.1, 0.43], [0, 0, 0], { line: 0.7 });
    mesh(tube([[0.16, 0.08, 0.43], [0.26, 0.0, 0.44], [0.4, -0.05, 0.45]], 0.028, 24, 12), woodM, cr, [0, 0, 0], [0, 0, 0], { line: 0.7 });
    // the paddle Clawd jumps on (top at y = −0.015)
    const pt = paddleTex(css);
    pt.repeat.set(1 / 0.8, 1 / 0.55); pt.offset.set(0.5, 0.5);
    const pad = new THREE.Mesh(splitCaps(slabGeo(0.8, 0.55, 0.07, 0.12, 0.022, 3)), [Cel(0xffffff, { map: pt, rim: 0.6, half: 0.07, spec: 0.2, specSize: 0.03 }), woodM, woodM]);
    pad.position.set(0.75, -0.085, 0.45);
    pad.castShadow = pad.receiveShadow = true; pad.userData.line = 0.8;
    cr.add(pad);

    // ---- the bottle (axis along +z, mouth toward the shelf edge) ----
    const bg = group(cr, 0, 0.1, -0.35);
    const liqM = Cel(col, { spec: 0.4, specSize: 0.06, rim: 1.4, half: 0.14, selfLit: 0.25, shade: 0xffffff, shadeAmt: 0.55 });
    mesh(lgeo, liqM, bg, [0, 0, 0], [0, 0, 0], { line: 0.5 });
    const men = mesh(new THREE.TorusGeometry(0.13, 0.008, 8, 64), Cel(new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.55), { selfLit: 0.4, rim: 0.4 }), bg, [0, 0, 0.562], [0, 0, 0], { line: 0, cast: false });
    void men;
    const bottle = mesh(bgeo, Glass({ tint: 0xe9f6f8, edge: 0x6aa9ba, fill: 0.06 }), bg, [0, 0, 0], [0, 0, 0], { cast: false, recv: false, noLine: true });
    bottle.renderOrder = 3;
    mesh(capGeo, chrome, bg, [0, 0, 0], [0, 0, 0], { line: 0.6 });
    const lm = Cel(0xffffff, { map: labelTex(i, label, css), rim: 0.5, half: 0.05, side: THREE.DoubleSide });
    lm.alphaTest = 0.5;
    mesh(labGeo, lm, bg, [0, 0, -0.22], [0, 0, 0], { line: 0.35, cast: false });
    const mouth = group(bg, 0, 0, 1.0);
    S.cradles.push({ pivot, cr, pad, mouth, col: new THREE.Color(col), liq: liqM });
    pivot.rotation.x = -0.35;
  });
}
