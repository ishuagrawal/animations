// The balcony set, built with carpentry and concrete detail:
//   - an exposed-concrete parapet (打ち放し) with formwork panel seams, Pコン tie holes, rust
//     streaks under them and a drip groove on the street side;
//   - the stand: weathered cedar planks with grain, gaps and nail heads; chamfered (面取り) posts,
//     cross beams with through-tenons and wedges, a back rail, dowel pegs, bolts into the parapet;
//   - the apartment side: an aluminium sliding door with a screen panel and a crescent lock,
//     a sudare blind on its rod, a laundry pole on ceiling hangers with a towel and pegs, the
//     emergency partition boards with their printed notice, and an AC outdoor unit with a grille.
// 1 unit = 5 cm. Lower shelf top y = 0, upper shelf top y = 3.0.
import * as THREE from 'three';
import { Cel } from '../cel.js';
import { group, mesh, rng } from '../kit.js';
import { extrude, rbox, lathe, instanced, canvas, rr, JP } from './util.js';

const PI = Math.PI;

// ---------- textures ----------
function plankTex(seed, tint = [207, 159, 114]) {
  const R = rng(seed);
  const t = canvas(2048, 512, (c, w, h) => {
    const [r0, g0, b0] = tint;
    c.fillStyle = `rgb(${r0},${g0},${b0})`; c.fillRect(0, 0, w, h);
    // broad tonal bands along the board
    for (let k = 0; k < 6; k++) {
      const y = R() * h, hh = 30 + R() * 90, d = (R() - 0.5) * 22;
      c.fillStyle = `rgba(${d > 0 ? '255,230,200' : '120,70,35'},${Math.abs(d) / 110})`;
      c.fillRect(0, y, w, hh);
    }
    // grain: long wavy lines, periodic in x so the board tiles seamlessly
    for (let k = 0; k < 46; k++) {
      const y0 = R() * h, a = 3 + R() * 10, n = 1 + Math.floor(R() * 3), ph = R() * 6.28, n2 = 7 + Math.floor(R() * 8), ph2 = R() * 6.28;
      c.strokeStyle = `rgba(120,72,36,${0.12 + R() * 0.24})`; c.lineWidth = 1 + R() * 2.4;
      c.beginPath();
      for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + a * Math.sin((x / w) * PI * 2 * n + ph) + 1.5 * Math.sin((x / w) * PI * 2 * n2 + ph2));
      c.stroke();
    }
    // cathedral figure in the middle of the tile
    const cx = w * (0.3 + R() * 0.4), cy = h * (0.3 + R() * 0.4);
    // nested arches, each kept within a band around the figure's centre line
    for (let k = 0; k < 8; k++) {
      c.strokeStyle = `rgba(116,66,30,${0.14 + 0.08 * (k % 2)})`; c.lineWidth = 1.6 + (k % 3) * 0.7;
      c.beginPath();
      const half = 90 + k * 60, rise = 26 + k * 7; // half-length (px) and how far the arch climbs
      for (let x = -half; x <= half; x += 8) { const u = x / half; c.lineTo(cx + x, cy + k * 7 - rise * (1 - u * u) + Math.sin(x * 0.02 + k) * 2); }
      c.stroke();
    }
    // a knot
    const kx = (cx + w * 0.5) % w, ky = h * (0.2 + R() * 0.6);
    for (let k = 7; k >= 0; k--) { c.fillStyle = k ? `rgba(130,78,38,${0.12})` : 'rgba(90,50,22,0.75)'; c.beginPath(); c.ellipse(kx, ky, 10 + k * 9, 7 + k * 4, 0, 0, PI * 2); c.fill(); }
    // weathered long edges (they land on the plank's rounded edges)
    for (const [y0, y1] of [[0, 46], [h, h - 46]]) {
      const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(96,56,28,0.45)'); g.addColorStop(1, 'rgba(96,56,28,0)');
      c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), w, 46);
    }
    // sun-bleached sheen
    for (let k = 0; k < 10; k++) { c.fillStyle = `rgba(255,240,215,${0.05 + R() * 0.06})`; c.fillRect(0, R() * h, w, 2 + R() * 4); }
  }, { repeat: true });
  return t;
}

function postTex(seed) {
  const R = rng(seed);
  return canvas(256, 1024, (c, w, h) => {
    c.fillStyle = '#a8784e'; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 26; k++) {
      const x0 = R() * w, a = 2 + R() * 6, ph = R() * 6.28;
      c.strokeStyle = `rgba(92,54,26,${0.16 + R() * 0.26})`; c.lineWidth = 1 + R() * 2;
      c.beginPath();
      for (let y = 0; y <= h; y += 16) c.lineTo(x0 + a * Math.sin((y / h) * PI * 2 * (1 + (k % 2)) + ph), y);
      c.stroke();
    }
    for (let k = 0; k < 6; k++) { c.fillStyle = `rgba(255,225,190,${0.05 + R() * 0.05})`; c.fillRect(R() * w, 0, 3 + R() * 4, h); }
  }, { repeat: true });
}

// exposed concrete: one tile = 18 × 11 units (half a 900 × 1800 formwork panel)
function concreteTex(street) {
  const R = rng(street ? 41 : 42);
  return canvas(1024, 626, (c, w, h) => {
    c.fillStyle = '#d6d0c4'; c.fillRect(0, 0, w, h);
    // cloudy pour marks
    for (let k = 0; k < 40; k++) {
      const x = R() * w, y = R() * h, r = 30 + R() * 120, d = R() - 0.5;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${d > 0 ? '255,250,240' : '120,112,100'},${0.05 + Math.abs(d) * 0.08})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // fine speckle (kept coarse enough not to shimmer)
    for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(90,84,76,${0.08 + R() * 0.12})`; c.fillRect(R() * w, R() * h, 2.5, 2.5); }
    // formwork seams on the tile border
    c.fillStyle = 'rgba(110,104,94,0.55)'; c.fillRect(0, 0, w, 3); c.fillRect(0, 0, 3, h);
    c.fillStyle = 'rgba(250,246,238,0.5)'; c.fillRect(0, 3, w, 2); c.fillRect(3, 0, 2, h);
    // Pコン tie holes, with rust/water streaks below some on the street side
    const sx = w / 18, sy = h / 11;
    for (const [ux, uy] of [[4.5, 2.75], [13.5, 2.75], [4.5, 8.25], [13.5, 8.25]]) {
      const x = ux * sx, y = uy * sy, r = 0.32 * sx;
      if (street && R() < 0.8) {
        const g = c.createLinearGradient(0, y, 0, y + sy * 3.5); g.addColorStop(0, 'rgba(120,96,70,0.35)'); g.addColorStop(1, 'rgba(120,96,70,0)');
        c.fillStyle = g; c.fillRect(x - r * 0.6, y, r * 1.2, sy * 3.5);
      }
      c.fillStyle = '#a49c90'; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill();
      c.fillStyle = '#7d766c'; c.beginPath(); c.arc(x + r * 0.1, y + r * 0.12, r * 0.86, 0, PI * 2); c.fill();
      c.fillStyle = '#b9b2a6'; c.beginPath(); c.arc(x + r * 0.18, y + r * 0.22, r * 0.62, 0, PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,250,242,0.7)'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, r + 1.5, PI * 0.15, PI * 0.95); c.stroke();
    }
  }, { repeat: true });
}

function roomTexture() {
  return canvas(1024, 840, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#5d4a55'); gr.addColorStop(0.55, '#7a5f5a'); gr.addColorStop(1, '#3c3036');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const lg = g.createRadialGradient(w * 0.72, h * 0.38, 8, w * 0.72, h * 0.38, w * 0.45);
    lg.addColorStop(0, 'rgba(255,196,120,0.85)'); lg.addColorStop(1, 'rgba(255,196,120,0)');
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
    // shelves with books, a low table, a lamp, a hanging calendar — suggestions behind glass
    g.fillStyle = 'rgba(40,30,35,0.55)';
    g.fillRect(w * 0.08, h * 0.25, w * 0.22, h * 0.55);
    const R = rng(5);
    for (let s = 0; s < 4; s++) for (let b = 0; b < 9; b++) { g.fillStyle = `hsla(${R() * 360},30%,${40 + R() * 20}%,0.55)`; g.fillRect(w * 0.09 + b * w * 0.022, h * (0.28 + s * 0.13), w * 0.017, h * 0.1); }
    g.fillStyle = 'rgba(40,30,35,0.6)'; g.fillRect(w * 0.35, h * 0.7, w * 0.4, h * 0.06);
    g.fillStyle = 'rgba(255,220,170,0.6)'; g.fillRect(w * 0.7, h * 0.33, w * 0.04, h * 0.1);
    g.fillStyle = 'rgba(240,230,215,0.4)'; g.fillRect(w * 0.45, h * 0.12, w * 0.08, h * 0.12);
    g.fillStyle = 'rgba(200,220,255,0.18)';
    g.beginPath(); g.moveTo(w * 0.05, 0); g.lineTo(w * 0.22, 0); g.lineTo(w * 0.02, h); g.lineTo(0, h); g.fill();
    g.beginPath(); g.moveTo(w * 0.55, 0); g.lineTo(w * 0.6, 0); g.lineTo(w * 0.45, h); g.lineTo(w * 0.42, h); g.fill();
  });
}

function blindTexture() {
  const R = rng(3);
  return canvas(512, 1024, (g, w, h) => {
    g.fillStyle = '#d6b27a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) {
      const l = 150 + R() * 40;
      g.fillStyle = `rgb(${l + 40},${l + 4},${l - 50})`; g.fillRect(0, y, w, 4.5);
      g.fillStyle = `rgba(110,74,40,${0.35 + R() * 0.25})`; g.fillRect(0, y + 4.5, w, 1.5);
      if (R() < 0.2) { g.fillStyle = 'rgba(120,80,40,0.35)'; g.fillRect(R() * w, y + 1, 4 + R() * 10, 2.5); } // bamboo nodes
    }
    g.fillStyle = 'rgba(70,46,30,0.9)';
    for (const x of [0.1, 0.36, 0.64, 0.9]) { g.fillRect(w * x - 2, 0, 4, h); for (let y = 3; y < h; y += 12) g.fillRect(w * x - 4, y, 8, 3); }
    g.fillStyle = '#3f6a66'; g.fillRect(0, 0, w, 34);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 30, w, 3);
  });
}

function stripeTexture() {
  return canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7ab3d0';
    for (let y = 16; y < h; y += 52) g.fillRect(0, y, w, 20);
    g.fillStyle = '#f2b6a6'; g.fillRect(0, h - 20, w, 12);
    g.strokeStyle = 'rgba(160,190,210,0.6)'; g.lineWidth = 2;
    for (let x = 6; x < w; x += 8) { g.beginPath(); g.moveTo(x, h - 8); g.lineTo(x, h); g.stroke(); }
  });
}

function noticeTexture() {
  return canvas(512, 512, (c, w, h) => {
    c.fillStyle = '#f1ede3'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c8302c'; c.lineWidth = 8; rr(c, 60, 150, w - 120, 210, 10); c.stroke();
    c.fillStyle = '#c8302c'; c.font = `800 34px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('非常の際は、ここを', w / 2, 210); c.fillText('破って隣戸へ', w / 2, 255); c.fillText('避難できます。', w / 2, 300);
  });
}

// a chamfered (面取り) square timber of section s × s, chamfer ch, along +Y from 0 to L
function timberGeo(sx, sz, L, ch = 0.05) {
  const s = new THREE.Shape();
  const x = sx / 2, z = sz / 2;
  s.moveTo(-x + ch, -z); s.lineTo(x - ch, -z); s.lineTo(x, -z + ch); s.lineTo(x, z - ch); s.lineTo(x - ch, z); s.lineTo(-x + ch, z); s.lineTo(-x, z - ch); s.lineTo(-x, -z + ch); s.closePath();
  const g = extrude(s, L, 0.012, 1, 1);
  g.rotateX(-PI / 2);
  g.translate(0, L / 2, 0);
  return g;
}

export function buildBalcony(scene) {
  const root = group(scene);
  // ---------- materials ----------
  const concTex = concreteTex(false), concStreet = concreteTex(true);
  concTex.repeat.set(64 / 18, 22 / 11); concStreet.repeat.set(64 / 18, 22 / 11);
  const concIn = Cel(0xffffff, { map: concTex, tex: 'concrete', texAmt: 0.025, texScale: 0.35, rim: 0.2, half: 0.05 });
  const concOut = Cel(0xffffff, { map: concStreet, tex: 'concrete', texAmt: 0.025, texScale: 0.35, rim: 0.2, half: 0.05 });
  const conc = Cel(0xd9d3c7, { tex: 'concrete', texAmt: 0.05, texScale: 0.35, rim: 0.2, half: 0.05 });
  const wall = Cel(0xeee4d2, { tex: 'paint', texAmt: 0.03, texScale: 0.3, rim: 0 });
  const ceil = Cel(0xe3dccf, { texAmt: 0.02, texScale: 0.08, rim: 0 });
  const floorM = Cel(0xb9b7ae, { tex: 'concrete', texAmt: 0.04, texScale: 0.2, rim: 0 });
  const alu = Cel(0xc3c8cc, { spec: 0.6, specSize: 0.04, rim: 0.3, half: 0.08 });
  const aluDk = Cel(0x9ea4aa, { spec: 0.5, specSize: 0.04, rim: 0.3, half: 0.06 });
  const panel = Cel(0xf1ede3, { texAmt: 0.015, texScale: 0.1, rim: 0 });
  const iron = Cel(0x5b5552, { spec: 0.6, specSize: 0.05, rim: 0.4, half: 0.06 });
  const plankMats = [0, 1, 2].map((i) => {
    const t = plankTex(100 + i * 13, [[207, 159, 114], [201, 152, 106], [212, 166, 120]][i]);
    t.repeat.set(26 / 6.5, 1);
    t.offset.set(i * 0.37, 0);
    return Cel(0xffffff, { map: t, tex: 'wood', texAmt: 0.03, texScale: 1.1, spec: 0.05, specSize: 0.02, rim: 0.5, half: 0.06 });
  });
  const wood = plankMats[0];
  const pt = postTex(7); pt.repeat.set(1 / 1.6, 1 / 4);
  const postM = Cel(0xffffff, { map: pt, rim: 0.4, half: 0.06, spec: 0.05 });
  const pt2 = postTex(9); pt2.repeat.set(1 / 1.6, 1 / 6);
  const beamM = Cel(0xffffff, { map: pt2, rim: 0.4, half: 0.06, spec: 0.05 });
  const endGrain = Cel(0x8e623e, { rim: 0.3, half: 0.04 });

  // ---------- parapet ----------
  const par = new THREE.Mesh(rbox(64, 22.0, 6.0, 0.25, 3), [conc, conc, conc, conc, concIn, concOut]);
  par.position.set(0, -0.4 - 11.0, 0); par.castShadow = par.receiveShadow = true; par.userData.line = 0;
  root.add(par);
  const concStreet2 = concStreet.clone(); concStreet2.needsUpdate = true; concStreet2.repeat.set(64 / 18, 60 / 11);
  mesh(new THREE.BoxGeometry(64, 60, 3.0), [conc, conc, conc, conc, conc, Cel(0xffffff, { map: concStreet2, tex: 'concrete', texAmt: 0.025, texScale: 0.35, rim: 0.2, half: 0.05 })], root, [0, -0.4 - 22 - 30, -1.5], [0, 0, 0], { line: 0, cast: false });
  // drip groove on the street face, just under the top
  mesh(new THREE.BoxGeometry(64, 0.1, 0.06), Cel(0x8e887e, { rim: 0 }), root, [0, -1.15, -3.02], [0, 0, 0], { line: 0, cast: false });

  // ---------- lower shelf: three planks with gaps, nailed down ----------
  const planks = [[-3.0, -0.95], [-0.85, 1.2], [1.3, 3.4]];
  planks.forEach(([z0, z1], i) => mesh(rbox(26, 0.4, z1 - z0, 0.08, 4), plankMats[i], root, [0, -0.2, (z0 + z1) / 2], [0, 0, 0], { line: 0.7 }));
  // ---------- upper shelf: two planks ----------
  [[-3.6, -2.52], [-2.48, -1.4]].forEach(([z0, z1], i) => mesh(rbox(26, 0.36, z1 - z0, 0.07, 4), plankMats[(i + 1) % 3], root, [0, 3.0 - 0.18, (z0 + z1) / 2], [0, 0, 0], { line: 0.7 }));
  // nail heads over the battens / beams
  {
    const xf = [];
    const xs = [-12.6, -9.45, -6.3, -3.15, 0.0, 3.15, 6.3, 9.45, 12.6];
    for (const x of xs) {
      for (const [z0, z1] of planks) for (const k of [0.3, 0.7]) xf.push({ p: [x + 0.08, 0.0, z0 + (z1 - z0) * k] });
    }
    for (const x of [-12.6, -4.2, 4.2, 12.6]) for (const z of [-3.3, -2.8, -2.2, -1.7]) xf.push({ p: [x, 3.0, z] });
    const head = lathe([[0, 0], [0.052, 0], [0.052, 0.006, 0.004], [0.032, 0.016, 0.01], [0, 0.02]], 24, 0.006);
    instanced(head, Cel(0x8a8178, { spec: 0.7, specSize: 0.06, rim: 0.5, half: 0.1 }), xf, root, { line: 0.15, cast: false });
  }

  // ---------- posts, beams, rail, joinery ----------
  const postsX = [-12.6, -4.2, 4.2, 12.6];
  const ZF = -1.6, ZB = -3.2;
  const frontPost = timberGeo(0.4, 0.4, 2.64), backPost = timberGeo(0.4, 0.4, 2.64 + 2.2);
  const tenon = timberGeo(0.16, 0.24, 0.2, 0.025), wedge = rbox(0.05, 0.3, 0.1, 0.015, 2);
  const beam = timberGeo(0.24, 0.28, 2.0, 0.04);
  const pegs = [], bolts = [];
  for (const x of postsX) {
    mesh(frontPost, postM, root, [x, 0, ZF], [0, 0, 0], { line: 0.7 });
    mesh(backPost, postM, root, [x, -2.2, ZB], [0, 0, 0], { line: 0.7 });
    // cross beam under the upper shelf, through both posts (the shelf rests on it)
    mesh(beam, beamM, root, [x, 2.5, ZB - 0.2], [PI / 2, 0, 0], { line: 0.7 });
    // through-tenon ends with wedges, proud of the post faces
    mesh(tenon, endGrain, root, [x, 2.5, ZF + 0.2], [PI / 2, 0, 0], { line: 0.6 });
    mesh(wedge, beamM, root, [x, 2.5, ZF + 0.33], [0, 0, 0], { line: 0.5 });
    mesh(tenon, endGrain, root, [x, 2.5, ZB - 0.4], [PI / 2, 0, 0], { line: 0.6 });
    mesh(wedge, beamM, root, [x, 2.5, ZB - 0.33], [0, 0, 0], { line: 0.5 });
    // pegs through the joints (visible on the post sides)
    for (const s of [-1, 1]) { for (const z of [ZF, ZB]) pegs.push({ p: [x + s * 0.2, 2.5, z], r: [0, 0, -s * PI / 2] }); pegs.push({ p: [x + s * 0.2, 1.2, ZB], r: [0, 0, -s * PI / 2] }); }
    // carriage bolts into the parapet
    for (const y of [-0.9, -1.75]) bolts.push({ p: [x, y, ZB - 0.2], r: [-PI / 2, 0, 0] });
  }
  // the back rail along the posts
  mesh(timberGeo(0.25, 0.3, 26, 0.04), beamM, root, [-13, 1.2, ZB], [0, 0, -PI / 2], { line: 0.6 });
  instanced(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), endGrain, pegs.map((p) => ({ ...p, p: [p.p[0] + Math.sign(p.r[2]) * -0.012, p.p[1], p.p[2]] })), root, { line: 0.3, cast: false });
  {
    const head = lathe([[0, 0], [0.09, 0], [0.09, 0.01, 0.005], [0.06, 0.035, 0.02], [0, 0.04]], 32, 0.01);
    instanced(head, iron, bolts, root, { line: 0.4, cast: false });
    instanced(new THREE.BoxGeometry(0.22, 0.015, 0.22), iron, bolts, root, { line: 0.3, cast: false });
  }

  // ---------- balcony floor, back wall, slab above ----------
  mesh(new THREE.BoxGeometry(64, 1.0, 30), floorM, root, [0, -22.9, 18], [0, 0, 0], { line: 0, cast: false });
  mesh(rbox(64, 0.6, 1.4, 0.15, 2), Cel(0x9c9a92, { rim: 0 }), root, [0, -22.7, 3.8], [0, 0, 0], { line: 0.2, cast: false }); // gutter
  mesh(new THREE.BoxGeometry(64, 52, 1.0), wall, root, [0, 2.6, 33.5], [0, 0, 0], { line: 0, cast: false });
  mesh(rbox(64, 4, 37, 0.2, 2), ceil, root, [0, 29.6, 15], [0, 0, 0], { line: 0 });
  mesh(rbox(64, 0.8, 0.8, 0.2, 2), Cel(0xd2cabd, { rim: 0 }), root, [0, 27.2, -3.1], [0, 0, 0], { line: 0.3, cast: false }); // slab drip edge
  // emergency partition boards with their frame and notice
  for (const s of [-1, 1]) {
    mesh(rbox(0.6, 50, 30, 0.1, 2), panel, root, [31 * s, 2.6, 18], [0, 0, 0], { line: 0 });
    mesh(rbox(0.8, 50.4, 0.8, 0.15, 2), alu, root, [31 * s, 2.6, 3.4], [0, 0, 0], { line: 0.3 });
    mesh(new THREE.PlaneGeometry(10, 10), Cel(0xffffff, { map: noticeTexture(), rim: 0 }), root, [31 * s - 0.31 * s, 4, 16], [0, -PI / 2 * s, 0], { line: 0, cast: false });
  }

  // ---------- sliding door: frame, two panels, screen, lock ----------
  const doorGlass = new THREE.MeshBasicMaterial({ map: roomTexture() });
  const dg = mesh(new THREE.PlaneGeometry(46, 38), doorGlass, root, [0, -3.0, 32.96], [0, PI, 0], { cast: false, recv: false, line: 0 });
  dg.userData.room = true;
  mesh(rbox(49.6, 1.4, 1.8, 0.2, 2), alu, root, [0, 16.6, 32.6], [0, 0, 0], { line: 0.4 });
  mesh(rbox(49.6, 0.9, 2.2, 0.2, 2), alu, root, [0, -22.25, 32.4], [0, 0, 0], { line: 0.4 });
  for (const s of [-1, 1]) mesh(rbox(1.2, 39, 1.8, 0.2, 2), alu, root, [24.2 * s, -3, 32.6], [0, 0, 0], { line: 0.4 });
  for (const [x0, x1, z] of [[-23.6, 0.7, 32.5], [-0.7, 23.6, 32.85]]) {
    const cx = (x0 + x1) / 2, w = x1 - x0;
    mesh(rbox(w, 1.1, 0.7, 0.12, 2), aluDk, root, [cx, 15.4, z], [0, 0, 0], { line: 0.4 });
    mesh(rbox(w, 1.6, 0.7, 0.12, 2), aluDk, root, [cx, -21.2, z], [0, 0, 0], { line: 0.4 });
    for (const x of [x0 + 0.55, x1 - 0.55]) mesh(rbox(1.1, 37.2, 0.7, 0.12, 2), aluDk, root, [x, -2.9, z], [0, 0, 0], { line: 0.4 });
    // recessed pull handle
    mesh(rbox(0.35, 2.4, 0.2, 0.1, 2), iron, root, [x0 < 0 ? x0 + 0.55 : x1 - 0.55, -3.5, z - 0.4], [0, 0, 0], { line: 0.3, cast: false });
  }
  // crescent lock on the meeting stiles
  mesh(rbox(0.6, 1.0, 0.25, 0.1, 2), alu, root, [0.15, -2.4, 32.05], [0, 0, 0], { line: 0.4, cast: false });
  mesh(new THREE.TorusGeometry(0.35, 0.09, 10, 32, PI), Cel(0xdfe3e6, { spec: 0.9, rim: 0.4 }), root, [0.2, -2.1, 31.92], [0, 0, -0.4], { line: 0.4, cast: false });
  // screen panel (網戸) on the outer track over the right half
  {
    const sx0 = 0.9, sx1 = 23.4, z = 32.15;
    const scr = new THREE.MeshBasicMaterial({ color: 0x2c2a30, transparent: true, opacity: 0.32, depthWrite: false });
    const sp = mesh(new THREE.PlaneGeometry(sx1 - sx0 - 1.0, 36.5), scr, root, [(sx0 + sx1) / 2, -3.0, z], [0, PI, 0], { cast: false, recv: false, line: 0 });
    sp.layers.set(1);
    for (const x of [sx0 + 0.3, sx1 - 0.3]) mesh(rbox(0.6, 37.4, 0.35, 0.1, 2), alu, root, [x, -3.0, z], [0, 0, 0], { line: 0.3 });
    for (const y of [15.0, -21.0]) mesh(rbox(sx1 - sx0, 0.6, 0.35, 0.1, 2), alu, root, [(sx0 + sx1) / 2, y, z], [0, 0, 0], { line: 0.3 });
  }

  // ---------- sudare: half-down on its rod, rolled at the top, with cords ----------
  {
    const sud = Cel(0xffffff, { map: blindTexture(), rim: 0.2, half: 0.04, side: THREE.DoubleSide });
    mesh(new THREE.PlaneGeometry(40, 20, 1, 1), sud, root, [-3, 5.6, 31.6], [0, PI, 0], { line: 0.3 });
    const bambooM = Cel(0xc59a5c, { spec: 0.3, specSize: 0.04, rim: 0.4, half: 0.06 });
    mesh(new THREE.CylinderGeometry(0.75, 0.75, 40.4, 48), Cel(0xcfa66a, { rim: 0.3, half: 0.05 }), root, [-3, 15.75, 31.6], [0, 0, PI / 2], { line: 0.4 });
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 40.6, 32), bambooM, root, [-3, -4.4, 31.6], [0, 0, PI / 2], { line: 0.4 });
    for (const x of [-18, 12]) {
      mesh(new THREE.TorusGeometry(0.5, 0.08, 8, 24), iron, root, [x, 16.9, 31.6], [0, PI / 2, 0], { line: 0.3, cast: false });
      mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 8), Cel(0x8a6a4a, { rim: 0 }), root, [x + 0.6, 12.5, 31.4], [0, 0, 0], { line: 0.2, cast: false });
      mesh(lathe([[0, -0.6], [0.22, -0.55, 0.05], [0.12, 0], [0, 0.05]], 24, 0.03), Cel(0xb8463c, { rim: 0.3 }), root, [x + 0.6, 9.3, 31.4], [0, 0, 0], { line: 0.3, cast: false });
    }
  }

  // ---------- laundry pole on ceiling hangers, a towel with pegs ----------
  {
    for (const x of [-26, 26]) {
      mesh(rbox(0.5, 5.2, 0.7, 0.15, 2), alu, root, [x, 25.0, 8], [0, 0, 0], { line: 0.4 });
      mesh(new THREE.TorusGeometry(0.55, 0.16, 10, 32, PI), alu, root, [x, 22.2, 8], [0, PI / 2, PI], { line: 0.4 });
      mesh(rbox(1.6, 0.5, 1.6, 0.15, 2), aluDk, root, [x, 27.45, 8], [0, 0, 0], { line: 0.3 });
    }
    mesh(new THREE.CylinderGeometry(0.35, 0.35, 56, 48), alu, root, [0, 21.6, 8], [0, 0, PI / 2], { line: 0.4 });
    for (const s of [-1, 1]) mesh(lathe([[0, 0], [0.38, 0], [0.38, 0.4, 0.1], [0, 0.48]], 32, 0.08), Cel(0xf2f0ea, { rim: 0.2 }), root, [28 * s, 21.6, 8], [0, 0, -s * PI / 2], { line: 0.3 });
    const towel = Cel(0xffffff, { map: stripeTexture(), rim: 0.4, side: THREE.DoubleSide });
    const tw = mesh(new THREE.PlaneGeometry(9, 14, 10, 12), towel, root, [-14, 14.6, 8.3], [0, 0.15, 0], { line: 0.5 });
    const pos = tw.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getY(i) * 0.4) * 0.4 + Math.sin(pos.getX(i) * 0.7) * 0.2);
    tw.geometry.computeVertexNormals();
    // clothes pegs over the pole
    const pegCols = [0xf08a9a, 0x8ac6f0, 0xf6d36a];
    [-17.5, -14, -10.5].forEach((x, i) => mesh(rbox(0.5, 1.6, 0.7, 0.18, 2), Cel(pegCols[i], { spec: 0.4, rim: 0.5 }), root, [x, 21.3, 8.0 + 0.45 * Math.sin(x)], [0, 0.15, 0], { line: 0.5 }));
  }

  // ---------- AC outdoor unit: louvred body, fan behind a ring grille, a stand ----------
  {
    const acM = Cel(0xe9e7df, { rim: 0.3, half: 0.05 });
    const ac = group(root, 18, -22.4, 26);
    mesh(rbox(16, 11, 5.5, 0.4, 3), acM, ac, [0, 6.4, 0], [0, 0, 0], { line: 0.4 });
    for (const x of [-6.5, 6.5]) mesh(rbox(1.2, 0.9, 6.2, 0.2, 2), Cel(0x6c6a66, { rim: 0 }), ac, [x, 0.45, 0], [0, 0, 0], { line: 0.3 });
    const fanC = [-2.6, 6.6, -2.76];
    const fanBack = mesh(new THREE.CircleGeometry(3.7, 64), Cel(0x3d4044, { rim: 0 }), ac, [fanC[0], fanC[1], fanC[2] - 0.01], [0, PI, 0], { line: 0.2, cast: false });
    void fanBack;
    const fan = group(ac, fanC[0], fanC[1], fanC[2] - 0.2);
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Shape(); s.moveTo(0.3, -0.2); s.quadraticCurveTo(2.2, -1.2, 3.3, 0.3); s.quadraticCurveTo(2.0, 0.5, 0.3, 0.3); s.closePath();
      const b = mesh(extrude(s, 0.12, 0.03, 2, 12), Cel(0x7c8288, { rim: 0.2, spec: 0.4 }), fan, [0, 0, 0], [0, 0, (i / 3) * PI * 2], { line: 0.3, cast: false });
      void b;
    }
    mesh(new THREE.CircleGeometry(0.6, 32), Cel(0x9aa0a6, { spec: 0.5 }), fan, [0, 0, -0.1], [0, PI, 0], { line: 0.3, cast: false });
    const grille = group(ac, fanC[0], fanC[1], fanC[2] - 0.42);
    for (const r of [0.9, 1.6, 2.3, 3.0, 3.6]) mesh(new THREE.TorusGeometry(r, 0.06, 6, 96), Cel(0x55595e, { rim: 0.2 }), grille, [0, 0, 0], [0, 0, 0], { line: 0.25, cast: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6), Cel(0x55595e, { rim: 0.2 }), grille, [Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0], [0, 0, a + PI / 2], { line: 0.2, cast: false }); }
    mesh(new THREE.CircleGeometry(0.75, 32), acM, grille, [0, 0, -0.05], [0, PI, 0], { line: 0.3, cast: false });
    // louvred side panel
    const lv = canvas(256, 512, (c, w, h) => { c.fillStyle = '#e4e2da'; c.fillRect(0, 0, w, h); for (let y = 10; y < h; y += 26) { c.fillStyle = 'rgba(90,92,96,0.55)'; c.fillRect(14, y, w - 28, 10); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(14, y + 10, w - 28, 3); } });
    mesh(new THREE.PlaneGeometry(4.4, 8.6), Cel(0xffffff, { map: lv, rim: 0 }), ac, [5.0, 6.4, -2.77], [0, PI, 0], { line: 0, cast: false });
    // insulated pipes in a cream duct up the wall
    mesh(rbox(1.0, 30, 0.9, 0.3, 2), Cel(0xefe8d6, { rim: 0.2 }), ac, [7.2, 20, 6.5], [0, 0, 0], { line: 0.3 });
    mesh(rbox(1.0, 1.0, 4.4, 0.3, 2), Cel(0xefe8d6, { rim: 0.2 }), ac, [7.2, 5.6, 4.4], [0, 0, 0], { line: 0.3 });
  }
  return { root, wood, doorGlass };
}
