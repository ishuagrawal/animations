// Small set dressing with designed detail: the Edo glass wind chime (furin), the 氷 flag on a
// bamboo pole, the paper lanterns, and the watering can.
// Interfaces kept for world.js: S.furin = { g, sw, stripG, strip, clap }; S.flag (a
// PlaneGeometry(1.6, 2, 10, 6) world.js deforms from S.flagBase); S.lanterns = [{ g, lm, col }].
import * as THREE from 'three';
import { Cel } from '../cel.js';
import { Glass } from '../glass.js';
import { group, mesh, rng } from '../kit.js';
import { lathe, tube, rbox, canvas, rr, JP, JPM, Chrome } from './util.js';

const PI = Math.PI;

// ---------------------------------------------------------------- furin
export function buildFurin(root, S, POS) {
  const g = group(root, ...POS.furin);
  const top = 27.6 - POS.furin[1];
  const strM = new THREE.MeshBasicMaterial({ color: 0xe8e2d8 });
  const s1 = mesh(new THREE.CylinderGeometry(0.028, 0.028, top, 6), strM, g, [0, top / 2 + 1.62, 0], [0, 0, 0], { cast: false, line: 0 });
  s1.layers.set(1);
  const sw = group(g, 0, 1.5, 0); // sways from the top of the bell

  // the bell: hand-blown, a little loop on top, an unground jagged mouth
  const outer = [[0.0, 0.1], [0.12, 0.09, 0.03], [0.2, 0.0, 0.04], [0.5, -0.12, 0.12], [0.95, -0.45, 0.2], [1.22, -0.9, 0.2], [1.34, -1.3, 0.1], [1.39, -1.53, 0.02], [1.33, -1.55, 0.0],
    [1.27, -1.3, 0.1], [1.16, -0.92, 0.2], [0.9, -0.5, 0.2], [0.46, -0.18, 0.12], [0.15, -0.06, 0.04], [0.0, -0.05]];
  const bellGeo = lathe(outer, 72, 0.02, 4);
  {
    const p = bellGeo.attributes.position, R = rng(17);
    const jag = [...Array(73)].map(() => (R() - 0.5) * 0.05);
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < -1.5) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = Math.round(((a + PI) / (2 * PI)) * 72) % 72; p.setY(i, p.getY(i) + jag[k]); }
    }
    bellGeo.computeVertexNormals();
  }
  const bell = mesh(bellGeo, Glass({ tint: 0xe6f7fb, edge: 0x5aa6bd, fill: 0.12 }), sw, [0, 0, 0], [0, 0, 0], { cast: false, recv: false, noLine: true });
  bell.renderOrder = 5;
  // the painting on the inside: goldfish, water weed, bubbles, a wave band
  const paintProf = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24; const y = -0.08 - u * 1.44; const r = 0.16 + 1.12 * Math.pow(Math.sin(u * PI * 0.5), 0.8); paintProf.push([r, y]); }
  const paintGeo = new THREE.LatheGeometry(paintProf.map(([r, y]) => new THREE.Vector2(r, y)), 72);
  const pat = canvas(1024, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    // canvas top = bell top (flipY off below)
    const wash = c.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, 'rgba(160,214,240,0.0)'); wash.addColorStop(0.55, 'rgba(160,214,240,0.0)'); wash.addColorStop(0.8, 'rgba(150,205,236,0.35)'); wash.addColorStop(1, 'rgba(120,186,228,0.5)');
    c.fillStyle = wash; c.fillRect(0, 0, w, h);
    // water weed
    c.strokeStyle = 'rgba(62,150,96,0.9)'; c.lineWidth = 7; c.lineCap = 'round';
    for (const x0 of [150, 520, 860]) for (let k = 0; k < 3; k++) {
      c.beginPath(); c.moveTo(x0 + k * 16, h - 20);
      c.bezierCurveTo(x0 + k * 16 - 30, h - 110, x0 + k * 16 + 30, h - 160, x0 + k * 16 - 10, h - 230 + k * 20); c.stroke();
    }
    // goldfish with double veil tails
    const fish = (x, y, s, dir, col) => {
      c.save(); c.translate(x, y); c.scale(dir * s, s);
      c.fillStyle = col;
      c.beginPath(); c.ellipse(0, 0, 34, 20, 0, 0, PI * 2); c.fill();
      c.globalAlpha = 0.85;
      c.beginPath(); c.moveTo(-26, -2); c.bezierCurveTo(-60, -40, -96, -30, -104, -6); c.bezierCurveTo(-84, -12, -66, 0, -26, 4); c.fill();
      c.beginPath(); c.moveTo(-26, 4); c.bezierCurveTo(-58, 30, -92, 40, -100, 22); c.bezierCurveTo(-80, 16, -62, 10, -26, 2); c.fill();
      c.beginPath(); c.moveTo(-4, -18); c.quadraticCurveTo(6, -40, 20, -16); c.fill();
      c.globalAlpha = 1;
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(18, -5, 6, 0, PI * 2); c.fill();
      c.fillStyle = '#1f1a22'; c.beginPath(); c.arc(19, -5, 3.5, 0, PI * 2); c.fill();
      c.fillStyle = 'rgba(255,240,200,0.6)'; c.beginPath(); c.ellipse(4, -8, 12, 4, -0.2, 0, PI * 2); c.fill();
      c.restore();
    };
    fish(300, h - 175, 1.75, 1, '#ef4a3c');
    fish(720, h - 130, 1.45, -1, '#f26a2e');
    fish(1010, h - 230, 1.3, 1, '#ef4a3c');
    fish(-14, h - 230, 1.3, 1, '#ef4a3c');
    // bubbles
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3;
    for (const [x, y, r] of [[380, h - 230, 9], [392, h - 262, 6], [404, h - 286, 4], [640, h - 190, 8], [652, h - 218, 5]]) { c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.stroke(); }
    // a wave band at the mouth
    c.strokeStyle = 'rgba(46,120,196,0.95)'; c.lineWidth = 8;
    for (let x = -20; x < w + 40; x += 64) { c.beginPath(); c.arc(x, h - 4, 30, PI, PI * 2); c.stroke(); }
    c.fillStyle = 'rgba(46,120,196,0.95)'; c.fillRect(0, h - 10, w, 10);
  });
  pat.flipY = false;
  const bellPaint = mesh(paintGeo, new THREE.MeshBasicMaterial({ map: pat, transparent: true, depthWrite: false, side: THREE.DoubleSide }), sw, [0, 0, 0], [0, 0, 0], { cast: false, recv: false, noLine: true });
  bellPaint.renderOrder = 4;
  // glass loop on top + a red cord knot
  mesh(new THREE.TorusGeometry(0.09, 0.03, 12, 32), Glass({ tint: 0xd8f0f6, fill: 0.25 }), sw, [0, 0.16, 0], [0, PI / 2, 0], { cast: false, recv: false, noLine: true }).renderOrder = 5;
  mesh(new THREE.TorusGeometry(0.06, 0.025, 10, 24), Cel(0xd8403c, { rim: 0.5 }), sw, [0, 0.28, 0], [PI / 2, 0, 0], { line: 0.4, cast: false });
  // the clapper (zetsu) and the cord down to the strip
  const str2 = mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.4, 6), strM, sw, [0, -1.2, 0], [0, 0, 0], { cast: false, line: 0 });
  str2.layers.set(1);
  const clap = mesh(lathe([[0, -0.25], [0.07, -0.24, 0.02], [0.08, -0.2, 0.02], [0.08, 0.2, 0.02], [0.07, 0.24, 0.02], [0, 0.25]], 32, 0.02), Glass({ tint: 0xbfe7f0, fill: 0.4 }), sw, [0, -1.05, 0], [0, 0, 0], { cast: false, recv: false, noLine: true });
  // the tanzaku: washi, a morning glory, 涼 in brush, a red seal
  const stripG = group(sw, 0, -2.4, 0);
  const tz = canvas(256, 1024, (c, w, h) => {
    c.fillStyle = '#f7f0e2'; c.fillRect(0, 0, w, h);
    const R = rng(8);
    for (let i = 0; i < 120; i++) { c.strokeStyle = `rgba(200,180,150,${0.12 + R() * 0.12})`; c.lineWidth = 1; c.beginPath(); const x = R() * w, y = R() * h; c.moveTo(x, y); c.quadraticCurveTo(x + (R() - 0.5) * 30, y + 10, x + (R() - 0.5) * 40, y + 20 + R() * 20); c.stroke(); }
    c.fillStyle = '#6aa6d6'; c.fillRect(0, 0, w, 26);
    c.fillStyle = '#3f7fb8'; c.fillRect(0, 26, w, 5);
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w / 2, 52, 9, 0, PI * 2); c.fill();
    c.strokeStyle = '#c9b89c'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#26232e'; c.font = `900 180px ${JPM}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('涼', w / 2, h * 0.3);
    c.fillStyle = '#d23c34'; rr(c, w / 2 + 40, h * 0.42, 44, 44, 6); c.fill();
    c.fillStyle = '#fff3e6'; c.font = `900 30px ${JPM}`; c.fillText('夏', w / 2 + 62, h * 0.42 + 23);
    // morning glory: trumpet flower, leaves, a curling vine
    c.strokeStyle = '#4f9a5a'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(w * 0.7, h * 0.58); c.bezierCurveTo(w * 0.2, h * 0.66, w * 0.85, h * 0.78, w * 0.4, h * 0.9); c.stroke();
    c.fillStyle = '#5aa868';
    for (const [x, y, a] of [[w * 0.62, h * 0.66, 0.6], [w * 0.38, h * 0.8, -0.5]]) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(30, -34, 60, -10, 46, 18); c.bezierCurveTo(30, 30, 10, 20, 0, 0); c.fill(); c.restore(); }
    const fx = w * 0.42, fy = h * 0.7;
    const gr = c.createRadialGradient(fx, fy, 6, fx, fy, 58); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, '#c9b6f2'); gr.addColorStop(1, '#5b54c8');
    c.fillStyle = gr; c.beginPath(); c.arc(fx, fy, 58, 0, PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 + 0.3; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.cos(a) * 56, fy + Math.sin(a) * 56); c.stroke(); }
  });
  const sg = new THREE.PlaneGeometry(1.15, 4.4, 1, 12);
  { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, 0.12 * Math.sin((y + 2.2) * 0.9) * ((2.2 - y) / 4.4)); } sg.computeVertexNormals(); }
  const strip = mesh(sg, Cel(0xffffff, { map: tz, rim: 0.4, side: THREE.DoubleSide, half: 0.04 }), stripG, [0, -2.2, 0], [0, 0, 0], { line: 0.6 });
  S.furin = { g, sw, stripG, strip, clap };
}

// ---------------------------------------------------------------- flag
export function buildFlag(root, S) {
  const flagT = canvas(512, 640, (c, w, h) => {
    c.fillStyle = '#fbf7ef'; c.fillRect(0, 0, w, h);
    // cloth weave
    c.fillStyle = 'rgba(200,190,170,0.12)';
    for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
    for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h);
    // hem along the pole side
    c.fillStyle = 'rgba(190,175,150,0.35)'; c.fillRect(0, 0, 18, h);
    // waves: two rows of seigaiha arcs
    for (const [y, col] of [[h - 70, '#3e8ed0'], [h - 30, '#2f74b8']]) {
      for (let x = -40; x < w + 60; x += 64) {
        for (const [r, cc] of [[40, col], [30, '#fbf7ef'], [22, col], [13, '#fbf7ef']]) { c.fillStyle = cc; c.beginPath(); c.arc(x + (y > h - 50 ? 32 : 0), y, r, PI, 0); c.fill(); }
      }
    }
    c.fillStyle = '#2f74b8'; c.fillRect(0, h - 30, w, 30);
    // plover over the waves
    c.fillStyle = '#e2343c';
    c.save(); c.translate(w * 0.74, h * 0.73); c.rotate(-0.2);
    c.beginPath(); c.ellipse(0, 0, 22, 14, 0, 0, PI * 2); c.fill();
    c.beginPath(); c.moveTo(-6, -6); c.quadraticCurveTo(-30, -44, -64, -36); c.quadraticCurveTo(-34, -24, -12, 4); c.fill();
    c.beginPath(); c.moveTo(6, -8); c.quadraticCurveTo(20, -46, 50, -48); c.quadraticCurveTo(30, -26, 14, 2); c.fill();
    c.beginPath(); c.moveTo(20, -2); c.lineTo(34, 2); c.lineTo(20, 6); c.fill();
    c.restore();
    // 氷 in a brushy red, with dry-brush streaks
    c.fillStyle = '#e2343c'; c.font = `900 360px ${JPM}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('氷', w / 2 + 6, h * 0.4);
    const R = rng(3);
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(0,0,0,${0.3 + R() * 0.5})`; const y = h * 0.15 + R() * h * 0.5; c.fillRect(w * 0.15 + R() * w * 0.7, y, 20 + R() * 70, 1.5 + R() * 2); }
    c.globalCompositeOperation = 'source-over';
  });
  const fg = group(root, 11.8, 3.0, -2.9);
  // a weighted cast base and a bamboo pole with nodes and a ball finial
  const baseM = Cel(0x4e5a5c, { spec: 0.4, specSize: 0.04, rim: 0.5, half: 0.06 });
  mesh(lathe([[0, 0], [0.34, 0], [0.35, 0.03, 0.015], [0.3, 0.1, 0.05], [0.13, 0.16, 0.04], [0.1, 0.32, 0.02], [0.12, 0.35, 0.01], [0.0, 0.36]], 64, 0.02), baseM, fg, [0, 0, 0], [0, 0, 0], { line: 0.7 });
  const bam = [[0, 0.3], [0.052, 0.3]];
  for (let k = 0; k < 5; k++) { const y0 = 0.36 + k * 0.82; bam.push([0.05, y0 + 0.04, 0.02], [0.058, y0 + 0.06, 0.01], [0.05, y0 + 0.08, 0.02]); }
  bam.push([0.048, 4.3], [0.0, 4.3]);
  mesh(lathe(bam, 48, 0.01, 2), Cel(0xc8ad6a, { spec: 0.5, specSize: 0.04, rim: 0.6, half: 0.07 }), fg, [0, 0, 0], [0, 0, 0], { line: 0.6 });
  mesh(new THREE.SphereGeometry(0.085, 32, 16), Cel(0xd8403c, { spec: 0.8, specSize: 0.05, rim: 0.8 }), fg, [0, 4.36, 0], [0, 0, 0], { line: 0.6 });
  // cloth ties holding the flag's edge to the pole
  for (const y of [2.15, 3.0, 3.85]) mesh(new THREE.TorusGeometry(0.075, 0.016, 8, 32), Cel(0xf3ece0, { rim: 0.4 }), fg, [0.02, y, 0], [PI / 2, 0, 0], { line: 0.4, cast: false });
  const flag = mesh(new THREE.PlaneGeometry(1.6, 2.0, 10, 6), Cel(0xffffff, { map: flagT, rim: 0.6, side: THREE.DoubleSide, half: 0.05 }), fg, [0.85, 3.0, 0], [0, 0.25, 0], { line: 0.6 });
  S.flag = flag;
  S.flagBase = flag.geometry.attributes.position.array.slice();
}

// ---------------------------------------------------------------- lanterns
export function buildLanterns(root, S) {
  S.lanterns = [];
  const lx = [-6, -2.5, 1, 4.5, 8, 11.5];
  const strM = new THREE.MeshBasicMaterial({ color: 0x3a3036 });
  const pts = lx.map((x, i) => [x, 9.6 - 0.5 * Math.sin((i / (lx.length - 1)) * PI), -2.2]);
  const st = mesh(tube([[-8, 10.2, -2.2], ...pts, [13.5, 10.2, -2.2]], 0.03, 96, 5), strM, root, [0, 0, 0], [0, 0, 0], { cast: false, recv: false, line: 0 });
  st.layers.set(1);
  const prof = [];
  // bottom → top so the faces point outward (lathe winding follows the profile direction)
  for (let i = 40; i >= 0; i--) { const u = i / 40; prof.push(new THREE.Vector2(0.55 * Math.sin(PI * (0.08 + 0.84 * u)), -1.2 * u)); }
  const lg = new THREE.LatheGeometry(prof, 64);
  const tex = (col, ch) => {
    const t = canvas(1024, 512, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      // bamboo ribs + paper seams
      for (let y = 10; y < h; y += 24) { c.fillStyle = 'rgba(120,50,40,0.28)'; c.fillRect(0, y, w, 4); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, y + 4, w, 2); }
      for (let x = 0; x < w; x += w / 8) { c.fillStyle = 'rgba(120,60,50,0.1)'; c.fillRect(x, 0, 3, h); }
      // top/bottom shade bands
      for (const [y0, y1] of [[0, 46], [h - 46, h]]) { c.fillStyle = 'rgba(60,20,20,0.18)'; c.fillRect(0, y0, w, y1 - y0); }
      // a character in a circle, twice around
      for (const cx of [0, w * 0.5, w]) { // u = 0 faces the balcony (+z), 0.5 the city
        c.fillStyle = col === 0xe5484d ? 'rgba(255,240,226,0.95)' : 'rgba(214,60,56,0.95)';
        c.beginPath(); c.arc(cx, h / 2, 128, 0, PI * 2); c.fill();
        c.fillStyle = col === 0xe5484d ? '#c2302e' : '#fff6ea';
        c.font = `900 170px ${JPM}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(ch, cx, h / 2 + 8);
      }
    });
    return t;
  };
  const capM = Cel(0x2f2a30, { spec: 0.6, specSize: 0.04, rim: 0.4, half: 0.05 });
  const capTop = lathe([[0, 0.0], [0.31, 0.0, 0.02], [0.31, 0.1, 0.02], [0.26, 0.13, 0.02], [0.0, 0.13]], 48, 0.015);
  const capBot = lathe([[0, -0.13], [0.27, -0.13, 0.02], [0.3, -0.1, 0.02], [0.3, 0.0, 0.02], [0.0, 0.0]], 48, 0.015);
  const tassel = new THREE.CylinderGeometry(0.02, 0.07, 0.36, 24, 1);
  pts.forEach(([x, y, z], i) => {
    const col = i % 2 ? 0xf3e8d6 : 0xe5484d;
    const map = tex(col, i % 2 ? '氷' : '祭');
    const lm = Cel(col, { map, emissive: col, emissiveMap: map, ei: 0, rim: 0.6, half: 0.06 });
    const g = group(root, x, y - 0.25, z);
    mesh(lg, lm, g, [0, 0, 0], [0, 0, 0], { line: 0.6, cast: false });
    mesh(capTop, capM, g, [0, -0.04, 0], [0, 0, 0], { line: 0.6, cast: false });
    mesh(capBot, capM, g, [0, -1.17, 0], [0, 0, 0], { line: 0.6, cast: false });
    mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 24), capM, g, [0, 0.14, 0], [0, 0, 0], { line: 0.4, cast: false });
    mesh(tassel, Cel(i % 2 ? 0xd8403c : 0xf2c14e, { rim: 0.5 }), g, [0, -1.48, 0], [0, 0, 0], { line: 0.5, cast: false });
    S.lanterns.push({ g, lm, col: new THREE.Color(col) });
  });
}

// ---------------------------------------------------------------- watering can
export function buildWateringCan(root) {
  const can = group(root, -4.7, 0, 3.0);
  const tin = Cel(0xa9c9c4, { spec: 0.8, specSize: 0.045, rim: 0.7, half: 0.08 });
  const tinDk = Cel(0x8fb5af, { spec: 0.7, specSize: 0.04, rim: 0.6, half: 0.07 });
  const brass = Chrome(0xe2bb66, 0.7, { specSize: 0.05, warm: 0xfff0d0 });
  // body with rolled beads top and bottom, a domed shoulder and a filler collar
  mesh(lathe([[0, 0], [0.79, 0], [0.82, 0.03, 0.02], [0.79, 0.07, 0.02], [0.76, 0.12, 0.02], [0.74, 1.18, 0.04], [0.78, 1.22, 0.02], [0.76, 1.27, 0.02], [0.6, 1.36, 0.08], [0.36, 1.42, 0.05], [0.33, 1.42], [0.33, 1.5, 0.015], [0.3, 1.52, 0.01], [0.27, 1.45], [0.0, 1.45]], 64, 0.02, 3), tin, can, [0, 0, 0], [0, 0, 0], { line: 0.8 });
  // a soldered seam down the back
  mesh(rbox(0.06, 1.08, 0.03, 0.012, 2), tinDk, can, [0.745, 0.65, 0], [0, 0, 0.03], { line: 0.4 });
  mesh(rbox(0.06, 1.08, 0.03, 0.012, 2), tinDk, can, [0.75, 0.65, 0], [0, PI / 2, 0.03], { line: 0.4 });
  // the spout: a tapered cone from low on the body up and out, braced, with a brass rose
  const a = new THREE.Vector3(-0.62, 0.35, 0), b = new THREE.Vector3(-1.62, 1.62, 0);
  const d = b.clone().sub(a), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const sp = mesh(new THREE.CylinderGeometry(0.055, 0.11, L, 48, 1, true), tin, can, a.clone().addScaledVector(d, 0.5).toArray(), [0, 0, 0], { line: 0.8 });
  sp.quaternion.copy(q);
  const rose = mesh(lathe([[0.0, -0.02], [0.06, -0.02], [0.065, 0.0, 0.01], [0.2, 0.17, 0.03], [0.205, 0.2, 0.01], [0.17, 0.215, 0.02], [0.0, 0.225]], 64, 0.015), brass, can, b.toArray(), [0, 0, 0], { line: 0.8 });
  rose.quaternion.copy(q);
  const holes = canvas(256, 256, (c, w, h) => {
    c.fillStyle = '#e2bd6a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#5a4120';
    for (let r = 0; r < 5; r++) { const n = r ? r * 7 : 1; for (let k = 0; k < n; k++) { const ang = (k / n) * PI * 2, rad = r * 22; c.beginPath(); c.arc(w / 2 + Math.cos(ang) * rad, h / 2 + Math.sin(ang) * rad, 4.5, 0, PI * 2); c.fill(); } }
  });
  const face = mesh(new THREE.CircleGeometry(0.168, 48), Cel(0xffffff, { map: holes, spec: 0.6, rim: 0.4 }), rose, [0, 0.226, 0], [-PI / 2, 0, 0], { line: 0.3, cast: false });
  void face;
  mesh(rbox(0.05, 0.5, 0.04, 0.015, 2), tinDk, can, [-0.86, 1.12, 0], [0, 0, -0.75], { line: 0.5 });
  // handles: a top strap arching front-to-back and a rear grip
  mesh(tube([[-0.38, 1.4, 0], [-0.25, 1.95, 0], [0.25, 2.05, 0], [0.55, 1.6, 0], [0.62, 1.32, 0]], 0.055, 48, 12), tin, can, [0, 0, 0], [0, 0, 0], { line: 0.8 });
  mesh(tube([[0.74, 1.05, 0], [1.02, 0.95, 0], [1.05, 0.65, 0], [0.76, 0.42, 0]], 0.05, 40, 12), tin, can, [0, 0, 0], [0, 0, 0], { line: 0.8 });
}
