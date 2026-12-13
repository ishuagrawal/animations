// Lantern Harbour: the town inside the book. One world, framed by every shot with its own camera.
// x = east, z = south (toward the default camera, which sits over the water looking north), y = up.
//
//   Lantern Square  x −17…17, z −11…11      festival stage (theatre) on its north side
//   Lantern Street  x  17…47, z  −3…5        houses on the north side, quay on the south
//   chase set: mural "page" hinged at (27.6, −3.3) · fold-out stairs in the alcove x 28.8…33 ·
//   arcade terrace x 33…42.2 (top y 3.8) · bell tower x 42.6…47 · gate wall across the street at x 47.6
import * as THREE from 'three';
import { rng, lerp, clamp, smooth, spring, TAU } from '../core.js';
import { makeSun } from '../gl/stage.js';
import { INK } from '../gl/ink.js';
import { tex, grass, cobbleFan, flagstone, water, card, brick, wood, C, css, shade } from '../kit/tex.js';
import { paper, edgeMat, solid, slab, cut, polyShape, roundRectShape, archShape, place, shadows } from '../kit/paper.js';
import { makeFoldStairs, makePage } from '../kit/fold.js';
import { house, vine, bush, tuft, tree, cloud, fence, kraftWall, tileRoof, memo, woodMat, WALLS, LIT } from './build.js';
import { lantern, lanternString, barrel, crate, bench, bollard, paperBoat, stall, hill, mountain, paperSun } from './props.js';
import { makeSky } from './sky.js';
import { buildTheatre, STAGE } from './theatre.js';
import { Reflect } from '../gl/reflect.js';
import { makeInkSurface } from './inksurf.js';

// ---------- time-of-day looks (interpolated by setLook) ----------
export const LOOKS = {
  gold: { // late golden afternoon
    sunDir: [-0.62, 0.5, 0.42], sunCol: '#ffe6b8', sunI: 2.7, hemiSky: '#cfe4ff', hemiGnd: '#f0d7a2', hemiI: 1.05, envI: 0.5,
    skyTop: '#2f86d6', skyMid: '#7cc9ea', skyHor: '#ffe7b6', glow: 0.55, glowCol: '#ffe0a0', fog: '#f6e6c4', fogFar: 520, lamps: 0, sunProp: 1,
    post: { exposure: 0.95, contrast: 1.1, saturation: 1.16, shadowTint: [0.47, 0.49, 0.56], highTint: [0.54, 0.51, 0.46] },
  },
  dusk: { // the ink has come: lavender-rose sky, soft orange key from low in the west
    sunDir: [-0.72, 0.34, 0.34], sunCol: '#ffc49a', sunI: 1.9, hemiSky: '#c3b4f2', hemiGnd: '#b08aa0', hemiI: 1.3, envI: 0.5,
    skyTop: '#3b3a8e', skyMid: '#9b6bb8', skyHor: '#ffad86', glow: 0.75, glowCol: '#ff9a66', fog: '#c9a2c4', fogFar: 440, lamps: 0.7, sunProp: 0.9,
    post: { exposure: 0.98, contrast: 1.1, saturation: 1.16, shadowTint: [0.47, 0.46, 0.58], highTint: [0.55, 0.5, 0.46] },
  },
  night: { // after: indigo night, lantern gold
    sunDir: [0.4, 0.75, 0.5], sunCol: '#aabfff', sunI: 0.9, hemiSky: '#6274d6', hemiGnd: '#4a4478', hemiI: 0.95, envI: 0.45,
    skyTop: '#0f1244', skyMid: '#252a7a', skyHor: '#5a4a9c', glow: 0.25, glowCol: '#8a7ad0', fog: '#2a2a66', fogFar: 480, lamps: 1, sunProp: 0,
    post: { exposure: 1.08, contrast: 1.06, saturation: 1.14, shadowTint: [0.45, 0.47, 0.6], highTint: [0.56, 0.52, 0.44], bloom: 0.24, bloomThreshold: 0.9 },
  },
};
const lerpLook = (A, B, k) => {
  const o = {}, col = (a, b) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  for (const key of Object.keys(A)) {
    const a = A[key], b = B[key];
    if (typeof a === 'number') o[key] = lerp(a, b, k);
    else if (typeof a === 'string') o[key] = col(a, b);
    else if (Array.isArray(a)) o[key] = a.map((v, i) => lerp(v, b[i], k));
    else if (key === 'post') { o.post = {}; for (const pk of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[pk], y = b[pk]; o.post[pk] = x === undefined ? y : y === undefined ? x : Array.isArray(x) ? x.map((v, i) => lerp(v, y[i], k)) : lerp(x, y, k); } }
  }
  return o;
};

export function buildTown(stage) {
  const scene = new THREE.Scene(), T = { scene, pops: [], lanternMats: new Set(), litMats: [] };
  const r = rng(2026);
  const sky = makeSky(); scene.add(sky.mesh); T.sky = sky;
  T.envs = {
    gold: stage.makeEnv({ top: '#3b8fd8', horizon: '#ffe9c0', ground: '#b9a878', sun: '#ffe2b0', sunDir: LOOKS.gold.sunDir, sunPower: 16 }),
    dusk: stage.makeEnv({ top: '#4a47a0', horizon: '#ffb694', ground: '#7a6480', sun: '#ffc49a', sunDir: LOOKS.dusk.sunDir, sunPower: 10 }),
    night: stage.makeEnv({ top: '#10134a', horizon: '#4f4690', ground: '#2a2850', sun: '#9fb7ff', sunDir: LOOKS.night.sunDir, sunPower: 5 }),
  };
  scene.environment = T.envs.gold;
  scene.fog = new THREE.Fog('#f6e6c4', 60, 520);
  const sun = makeSun({ intensity: 2.6, radius: 4, mapSize: 4096 }); scene.add(sun, sun.target); T.sun = sun;
  const hemi = new THREE.HemisphereLight('#cfe4ff', '#f0d7a2', 1.05); scene.add(hemi); T.hemi = hemi;

  // add an object; `pop` registers it with the pop-up wave ('rise' buildings, 'flip' flats)
  T.loose = []; T.flex = [];
  // loose(): something the flood can pick up and carry; flex(): a standing card that sways a little in the air
  const loose = o => { T.loose.push({ o, p: o.position.clone(), rot: o.rotation.clone() }); return o; };
  const flex = (o, amp = 0.02) => { T.flex.push({ o, rz: o.rotation.z, amp, ph: T.flex.length * 1.7 }); return o; };
  const add = (o, pop = null, delay = null) => { scene.add(o); if (pop) T.pops.push({ o, pop, d: delay ?? Math.hypot(o.position.x, o.position.z), y: o.position.y, rx: o.rotation.x, s: o.scale.clone() }); return o; };

  // ---------- ground ----------
  const mats = {
    grass: paper({ map: tex(grass({ base: '#56ad4b' }), { repeat: [1, 1] }), gloss: 0.1, nrep: 1 }),
    cobble: paper({ map: tex(cobbleFan({ fans: 3 })), gloss: 0.42, nrep: 1 }),
    flag: paper({ map: tex(flagstone()), gloss: 0.34, nrep: 1 }),
    quay: paper({ map: tex(brick({ base: '#c79a62', line: '#8e6a3e', hi: '#dcb584', lo: '#b4844c', rows: 6, cols: 4, seed: 8 })), gloss: 0.25, nrep: 1 }),
    sand: solid('#f2dfae', { gloss: 0.15 }),
  };
  const plate = (x0, x1, z0, z1, y, th, m, uv) => {
    const g = new THREE.BoxGeometry(x1 - x0, th, z1 - z0), uvA = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < uvA.count; i++) { if (n.getY(i) > 0.5) uvA.setXY(i, (p.getX(i) + (x0 + x1) / 2) / uv, -(p.getZ(i) + (z0 + z1) / 2) / uv); else if (Math.abs(n.getZ(i)) > 0.5) uvA.setXY(i, (p.getX(i) + (x0 + x1) / 2) / 3, p.getY(i) / 3); else uvA.setXY(i, (p.getZ(i) + (z0 + z1) / 2) / 3, p.getY(i) / 3); }
    const me = new THREE.Mesh(g, [mats.quay, mats.quay, m, mats.quay, mats.quay, mats.quay]); me.position.set((x0 + x1) / 2, y - th / 2, (z0 + z1) / 2); me.receiveShadow = true; me.castShadow = true; scene.add(me); return me;
  };
  plate(-130, 17.4, -130, 11, -0.04, 3, mats.grass, 7);          // land (west + centre)
  plate(17.4, 130, -130, 5.1, -0.04, 3, mats.grass, 7);          // land (east, behind Lantern Street)
  // raised bank behind the town: a second tier for depth (retaining wall of stacked card blocks)
  plate(-130, 130, -130, -23.5, 2.2, 2.4, mats.grass, 7);
  plate(-17.5, 17.5, -11.5, 11.2, 0, 3, mats.cobble, 6.3);       // Lantern Square
  plate(17.4, 60, -3, 5.2, 0, 3, mats.flag, 5);                  // Lantern Street (east)
  plate(-60, -17.4, -2.4, 4.4, 0, 3, mats.flag, 5);              // west road
  plate(17.4, 130, 5.1, 11, -1.9, 2, mats.sand, 6);              // (below water, east) keeps the quay wall visible
  // water: one glossy sheet; the south of everything
  const wm = paper({ map: tex(water(), { repeat: [1, 1] }), gloss: 1.0, nrep: 1, nscale: 0.5, env: 1.3 });
  const wg = new THREE.PlaneGeometry(520, 300); { const uvA = wg.attributes.uv, p = wg.attributes.position; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, p.getX(i) / 9, p.getY(i) / 9); }
  const wat = new THREE.Mesh(wg, wm); wat.rotation.x = -Math.PI / 2; wat.position.set(0, -1.25, 150 + 4.9); wat.receiveShadow = true; scene.add(wat); T.water = wat;
  const wat2 = new THREE.Mesh(new THREE.PlaneGeometry(120, 6.2), wm); { const uvA = wat2.geometry.attributes.uv, p = wat2.geometry.attributes.position; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, p.getX(i) / 9, p.getY(i) / 9); }
  wat2.rotation.x = -Math.PI / 2; wat2.position.set(77.4, -1.25, 8.1); wat2.receiveShadow = true; scene.add(wat2);
  // white paper foam along the quay walls
  const foamM = paper({ color: '#ffffff', gloss: 0.3, ink: false });
  const foam = (x0, x1, z) => { const n = Math.round((x1 - x0) / 1.1), pts = [[x0, -0.2], [x0, 0]]; for (let i = 0; i < n; i++) { const xa = x0 + (i / n) * (x1 - x0), xb = x0 + ((i + 1) / n) * (x1 - x0); pts.push([(xa + xb) / 2, 0.42 + r() * 0.2], [xb, 0.05]); } pts.push([x1, -0.2]); const f = cut(polyShape(pts), 0.04, { face: foamM, edge: foamM }); f.rotation.x = -Math.PI / 2; f.position.set(0, -1.2, z); scene.add(f); };
  foam(-128, 17.3, 11.25); foam(17.3, 128, 5.25);

  // ---------- houses ----------
  const H = [];
  const putHouse = (x, z, ry, o, delay) => { const h = house(o); place(h, x, z < -23.5 ? 2.2 : 0, z, ry); add(h, 'rise', delay); H.push({ h, x, z, ry, w: o.w || 6, d: o.d || 5 }); return h; };
  // west side of the square, facing east
  putHouse(-21.2, -5.6, Math.PI / 2, { seed: 11, w: 6.4, d: 5.2, h: 4.6, roofH: 3.0, gable: 'front', wall: '#f4e7c5', roof: 'terra', door: { x: 1.3 }, shop: { color: '#2a9a94' }, sign: { icon: 'fish', x: -2.4, y: 3.1 } });
  putHouse(-21.6, 4.6, Math.PI / 2, { seed: 12, w: 5.6, d: 5.0, h: 3.3, roofH: 2.6, gable: 'side', wall: '#9fd6cb', timber: '#3b4a7a', roof: 'indigo', door: { x: -1.0, color: '#3d6c8e' } });
  // flanking the stage, facing south
  putHouse(-16.4, -16.2, 0, { seed: 13, w: 6.0, d: 5.2, h: 5.2, roofH: 3.0, gable: 'side', wall: '#f2a48f', roof: 'plum', door: { x: 1.2 } });
  putHouse(16.4, -16.2, 0, { seed: 14, w: 6.0, d: 5.2, h: 4.8, roofH: 3.2, gable: 'front', wall: '#f0c668', roof: 'teal', door: { x: -1.2, color: '#6d4a8e' } });
  // Lantern Street, north row facing south
  putHouse(22.6, -7.2, 0, { seed: 15, w: 6.4, d: 5.6, h: 4.5, roofH: 2.9, gable: 'side', wall: '#f6ecd0', roof: 'terra', door: { x: 1.5 }, shop: { color: '#d7643c' }, sign: { icon: 'brush', x: 2.7, y: 3.0, bg: '#f6c95a' } });
  putHouse(29.4, -11.8, 0, { seed: 16, w: 5.8, d: 5.4, h: 4.8, roofH: 3.0, gable: 'front', wall: '#bfe0ea', timber: '#3b4a7a', roof: 'indigo', door: { x: 1.0 }, sign: { icon: 'lantern', x: -2.0, y: 3.0 } });
  // second row / depth
  putHouse(-29, -16, 0.3, { seed: 17, w: 5.6, d: 5, h: 4.4, roofH: 2.8, gable: 'front', wall: '#cdb7ea', roof: 'moss' });
  putHouse(26.5, -17.5, -0.15, { seed: 18, w: 6, d: 5.2, h: 5.0, roofH: 2.8, gable: 'side', wall: '#f4f0e6', roof: 'plum' });
  putHouse(36, -18.5, 0.1, { seed: 19, w: 5.4, d: 5, h: 4.2, roofH: 3.0, gable: 'front', wall: '#f2a48f', roof: 'mustard' });
  putHouse(-30.5, 9.0, Math.PI / 2 + 0.15, { seed: 20, w: 5.4, d: 4.8, h: 3.3, roofH: 2.6, gable: 'side', wall: '#bfe0ea', roof: 'terra' });
  putHouse(-11.5, -29, 0.1, { seed: 21, w: 5.6, d: 5, h: 4.6, roofH: 2.8, gable: 'side', wall: '#f6ecd0', roof: 'teal' });
  putHouse(10.5, -30, -0.1, { seed: 22, w: 6, d: 5.2, h: 4.8, roofH: 3.0, gable: 'front', wall: '#f0c668', roof: 'indigo' });
  T.houses = H; T.litMats = LIT; T.sways = []; H.forEach(q => q.h.userData.sways.forEach(sw => T.sways.push(sw)));
  // vines up a few fronts
  [[0, -2.5, 1], [2, -2.2, 2], [4, -2.6, 3], [5, -2.2, 4]].forEach(([i, x, sd]) => { const v = vine({ w: 1.3, h: 3.4, n: 60, seed: sd }); H[i].h.userData.front(x, 0.1, v, 0.05); });

  // ---------- arcade terrace, gate wall, bell tower (the chase) ----------
  const arc = new THREE.Group(); {
    const bm = paper({ map: tex(brick({ ...WALLS.ochre, seed: 4 })), gloss: 0.28 }), em = edgeMat('#f6d9a2'), tm = solid('#fbf3dc', { gloss: 0.3 });
    const W2 = 9.2, D2 = 5.2, Hh = 3.6;
    const back = slab(W2, Hh, 0.14, { face: bm, edge: em, uvScale: 3.2 }); back.position.set(0, Hh / 2, -D2 / 2); arc.add(back);
    for (const sx of [-1, 1]) { const s2 = slab(D2, Hh, 0.14, { face: bm, edge: em, uvScale: 3.2 }); place(s2, sx * W2 / 2, Hh / 2, 0, Math.PI / 2); arc.add(s2); }
    // front: arches
    const sh = new THREE.Shape(); sh.moveTo(-W2 / 2, 0); sh.lineTo(W2 / 2, 0); sh.lineTo(W2 / 2, Hh); sh.lineTo(-W2 / 2, Hh); sh.closePath();
    for (let i = 0; i < 4; i++) { const cx = -W2 / 2 + (i + 0.5) * W2 / 4, hole = new THREE.Path(); hole.moveTo(cx - 0.95, 0); hole.lineTo(cx - 0.95, 1.7); hole.absarc(cx, 1.7, 0.95, Math.PI, 0, true); hole.lineTo(cx + 0.95, 0); hole.closePath(); sh.holes.push(hole); }
    const front = cut(sh, 0.14, { face: bm, edge: em, fit: false, uvScale: 3.2 }); front.position.set(0, 0, D2 / 2); arc.add(front);
    const top = new THREE.Mesh(new THREE.BoxGeometry(W2 + 0.5, 0.2, D2 + 0.5), [tm, tm, paper({ map: tex(flagstone({ base: '#e6d9bb', line: '#b9a887', seed: 5 }), { repeat: [2, 1] }), gloss: 0.3 }), tm, tm, tm]); top.position.y = Hh + 0.1; arc.add(top);
    // parapet
    for (let i = 0; i < 9; i++) { const p = slab(0.7, 0.5, 0.12, { face: tm, edge: em }); p.position.set(-W2 / 2 + 0.6 + i * (W2 - 1.2) / 8, Hh + 0.45, -D2 / 2 - 0.1); arc.add(p); }
    arc.userData.top = Hh + 0.2;
  }
  place(arc, 37.6, 0, -5.8); add(shadows(arc), 'rise'); T.arcade = arc;
  for (let i = 0; i < 3; i++) add(place(stall({ w: 2.2, color: ['#2a9a94', '#d7643c', '#dfa233'][i], seed: i + 1 }), 34.9 + i * 2.6, 0, -6.2, 0), 'rise');

  const gate = new THREE.Group(); {
    const bm = paper({ map: tex(brick({ ...WALLS.white, seed: 6 })), gloss: 0.28 }), em = edgeMat('#ffffff');
    const g1 = slab(9.4, 7.4, 0.5, { face: bm, back: bm, edge: em, uvScale: 3.2 }); g1.position.set(0, 3.7, 0); gate.add(g1);
    for (let i = 0; i < 6; i++) { const m = slab(0.9, 0.7, 0.5, { face: bm, edge: em, uvScale: 3.2 }); m.position.set(-4.25 + i * 1.7, 7.75, 0); gate.add(m); }
  }
  place(gate, 47.6, 0, 1.7, -Math.PI / 2); add(shadows(gate), 'rise'); T.gate = gate;

  const tower = new THREE.Group(); {
    const bm = paper({ map: tex(brick({ ...WALLS.cream, rows: 9, cols: 4, seed: 9 })), gloss: 0.28 }), em = edgeMat('#fff0c2'), tm = solid('#fbf3dc', { gloss: 0.3 });
    const s = 4.4, hh = 13;
    for (let i = 0; i < 4; i++) { const w = slab(s, hh, 0.14, { face: bm, edge: em, uvScale: 3.2 }); place(w, Math.sin(i * Math.PI / 2) * s / 2, hh / 2, Math.cos(i * Math.PI / 2) * s / 2, i * Math.PI / 2); tower.add(w); }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(s + 1.2, 0.3, s + 1.2), tm); deck.position.y = hh + 0.15; tower.add(deck);
    for (let i = 0; i < 4; i++) { const p = slab(0.4, 2.6, 0.4, { face: tm, edge: tm }); p.position.set((i % 2 ? 1 : -1) * (s / 2 + 0.2), hh + 1.6, (i < 2 ? 1 : -1) * (s / 2 + 0.2)); tower.add(p); }
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 1.1, 14), paper({ color: '#f3c14b', gloss: 0.9 })); bell.position.y = hh + 1.9; tower.add(bell); T.bell = bell;
    { const a2 = s / 2 + 1.0, y0 = hh + 2.6, ap = [0, hh + 6.4, 0]; const roof = tileRoof([[[-a2, y0, a2], [a2, y0, a2], ap, ap], [[a2, y0, a2], [a2, y0, -a2], ap, ap], [[a2, y0, -a2], [-a2, y0, -a2], ap, ap], [[-a2, y0, -a2], [-a2, y0, a2], ap, ap]], { color: '#34508f', seed: 77, centre: [0, hh + 3, 0] }); tower.add(roof); const fin = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), paper({ color: '#f3c14b', gloss: 0.9 })); fin.position.set(0, hh + 6.5, 0); tower.add(fin); }
    const clock = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), memo('clock', () => { const x = document.createElement('canvas'); x.width = x.height = 256; const c = x.getContext('2d'); c.fillStyle = '#fff7df'; c.beginPath(); c.arc(128, 128, 126, 0, TAU); c.fill(); c.strokeStyle = '#3f6fb4'; c.lineWidth = 16; c.beginPath(); c.arc(128, 128, 116, 0, TAU); c.stroke(); c.fillStyle = '#3d3a44'; for (let i = 0; i < 12; i++) { c.save(); c.translate(128, 128); c.rotate(i * TAU / 12); c.fillRect(-4, -100, 8, i % 3 ? 14 : 26); c.restore(); } c.lineCap = 'round'; c.strokeStyle = '#3d3a44'; c.lineWidth = 10; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 56); c.moveTo(128, 128); c.lineTo(176, 150); c.stroke(); return paper({ map: tex(x, { wrap: false }), gloss: 0.6 }); })); clock.position.set(0, hh - 2.2, s / 2 + 0.09); tower.add(clock);
    tower.userData.top = hh + 0.3;
  }
  // doorway onto the terrace (west face)
  { const dm = paper({ color: '#3a211a', gloss: 0.2 }); const dr = cut(archShape(1.3, 2.2), 0.06, { face: dm, edge: edgeMat('#fff0c2') }); place(dr, -2.28, 3.8, 0, -Math.PI / 2); tower.add(dr); }
  place(tower, 44.8, 0, -5.0); add(shadows(tower), 'rise'); T.tower = tower; T.towerTop = [44.8, 13.3, -5.0];

  // ---------- chase mechanisms ----------
  // the mural "page": a street-wide painted board hinged on its west edge; it stands along the north side
  // of the street and swings shut across it like a turning page
  { const mt = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#2f6fc0'); g.addColorStop(0.62, '#58a8e6'); g.addColorStop(0.63, '#2f9fb0'); g.addColorStop(1, '#1f7f96'); x.fillStyle = g; x.fillRect(0, 0, 1024, 640);
      x.fillStyle = '#ffd35a'; x.beginPath(); x.arc(760, 190, 96, 0, TAU); x.fill(); x.fillStyle = '#fff0a8'; x.beginPath(); x.arc(760, 190, 70, 0, TAU); x.fill();
      for (let i = 0; i < 9; i++) { const cx = 70 + i * 112, cy = 150 + (i % 3) * 46; x.strokeStyle = '#3d2a20'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx, cy - 50); x.stroke(); x.fillStyle = i % 2 ? '#ee3b24' : '#f6b93b'; x.beginPath(); x.ellipse(cx, cy, 34, 42, 0, 0, TAU); x.fill(); x.fillStyle = '#f3c14b'; x.fillRect(cx - 17, cy - 50, 34, 10); x.fillRect(cx - 17, cy + 40, 34, 10); }
      x.strokeStyle = '#eaf7ff'; x.lineWidth = 9; x.lineCap = 'round'; for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const cx = 60 + i * 120 + (j % 2) * 60, cy = 440 + j * 52; x.beginPath(); x.arc(cx, cy, 36, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); }
      x.strokeStyle = '#f3c14b'; x.lineWidth = 22; x.strokeRect(11, 11, 1002, 618); return c; })();
    const fm = paper({ map: tex(mt, { wrap: false }), gloss: 0.5 }), bk = paper({ map: tex(card({ base: '#d9b98a', streak: 16, seed: 9 })), gloss: 0.2 });
    const pg = makePage({ w: 8.2, h: 5.2, face: fm, back: bk, edge: edgeMat('#fff3d6'), t: 0.1 }); place(pg.group, 27.6, 0, -3.3); scene.add(pg.group); T.page = pg; T.pageHinge = [27.6, -3.3];
    const post = slab(0.3, 5.6, 0.3, { face: woodMat('#8a5a34', 'pole'), edge: woodMat('#8a5a34', 'pole'), uvScale: 2 }); post.position.set(27.45, 2.8, -3.45); add(shadows(post), 'rise'); }
  // fold-out stairs: a poster on the arcade's west wall becomes the way up to the terrace
  { const st = makeFoldStairs({ steps: 6, rise: 0.633, run: 0.7, width: 2.3 }); place(st.group, 32.95, 0, -4.45, -Math.PI / 2); scene.add(st.group); T.stairs = st;
    // world position of a climber on step i (0 = lowest)
    T.stairPos = i => { const [, y, z] = st.stepPos(i); return [32.95 - z, y, -4.45]; };
    const fr = slab(2.7, 1.0, 0.08, { face: woodMat('#8a5a34', 'pole'), edge: woodMat('#8a5a34', 'pole'), uvScale: 2 }); place(fr, 33.0, 3.3, -4.45, -Math.PI / 2); add(shadows(fr), 'rise'); }

  // ---------- the festival stage ----------
  const th = buildTheatre(); place(th.group, 0, 0, -11.4); add(th.group, 'rise', 12); T.theatre = th; T.STAGE = STAGE; T.stageZ = -11.4;

  // ---------- square dressing ----------
  // lantern pole with strings to the surrounding buildings
  const pole = new THREE.Group(); {
    const wm2 = woodMat('#8a5a34', 'pole'); const p = slab(0.26, 8.2, 0.26, { face: wm2, edge: wm2, uvScale: 2 }); p.position.y = 4.1; pole.add(p);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 0.5, 8), solid('#e9dcc0', { gloss: 0.3 })); base.position.y = 0.25; pole.add(base);
    const fin = lantern({ color: '#f6b93b', s: 1.0 }); fin.position.y = 8.6; pole.add(fin);
  }
  place(pole, -10.5, 0, 5.0); add(shadows(pole), 'rise'); T.pole = pole;      // off to the west, so the stage stays in clear view
  T.strings = [];
  const top = [-10.5, 8.0, 5.0];
  [[top, [-17.5, 6.2, -5.6]], [top, [-17.5, 6.0, 4.6]], [top, [-9.8, 8.0, -11.0]], [top, [-14, 5.2, 10.4]], [[-9.8, 8.1, -10.9], [9.8, 8.1, -10.9]], [[9.8, 8.0, -11.0], [17.8, 6.2, -6.0]], [[17.8, 6.2, -6.0], [14, 5.2, 10.4]]].forEach(([top, b], i) => { const s = lanternString(top, b, { n: i === 4 ? 9 : 6, sag: i === 4 ? 0.7 : 1.4, seed: i + 1, colors: i % 2 ? ['#ee3b24', '#f6b93b', '#ee3b24', '#3fb6ad'] : ['#f6b93b', '#ee3b24', '#ff8fb1', '#ee3b24'] }); add(s.group, 'flip'); T.strings.push(s); });
  // posts for the two southern strings
  for (const x of [-14, 14]) { const p = slab(0.2, 5.4, 0.2, { face: woodMat('#8a5a34', 'pole'), edge: woodMat('#8a5a34', 'pole'), uvScale: 2 }); p.position.set(x, 2.7, 10.4); add(shadows(p), 'rise'); }
  // street lantern strings
  [[[18.5, 5.6, -4.4], [26.6, 5.6, -4.4]], [[26.6, 5.6, -4.4], [34.2, 5.6, -4.5]]].forEach(([a, b], i) => { const s = lanternString(a, b, { n: 5, sag: 0.9, seed: 20 + i }); add(s.group, 'flip'); T.strings.push(s); });
  // the low string by Clawd's stool, with one empty place on it (the last lantern's)
  { const wm3 = woodMat('#8a5a34', 'pole'); for (const [x, z] of [[1.2, 2.2], [8.3, 3.2]]) { const p = slab(0.16, 3.1, 0.16, { face: wm3, edge: wm3, uvScale: 2 }); p.position.set(x, 1.55, z); add(shadows(p), 'rise'); }
    const ws = lanternString([1.2, 3.0, 2.2], [8.3, 3.0, 3.2], { n: 5, sag: 0.55, seed: 31, s: 0.44, colors: ['#f6b93b', '#ee3b24', '#ee3b24', '#3fb6ad', '#ff8fb1'] }); add(ws.group, 'flip'); T.strings.push(ws);
    ws.lanterns[2].obj.visible = false; T.slot = ws.lanterns[2].p.toArray(); }
  // benches facing the stage
  T.benches = [];
  for (let row = 0; row < 3; row++) for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { const b = bench({ len: 3.2 }); place(b, sx * (2.4 + k * 3.8), 0, -6.6 + row * 1.6); add(loose(b), 'rise'); T.benches.push(b); }
  // quay furniture
  for (let i = 0; i < 9; i++) add(loose(place(bollard(), -15 + i * 3.75, 0, 10.6)), 'rise');
  for (let i = 0; i < 9; i++) add(loose(place(bollard(), 19 + i * 3.4, 0, 4.7)), 'rise');
  [[-13.2, 8.6, 1], [-12.2, 9.2, 0.9], [-13.0, 9.5, 1.1]].forEach(([x, z, h], i) => add(loose(place(barrel({ h }), x, 0, z, i)), 'rise'));
  [[12.6, 8.8, 0.9, 0.3], [13.6, 9.2, 0.7, 0.9], [12.9, 9.0, 0.6, 0.1]].forEach(([x, z, s, ry], i) => { const c = crate({ s }); place(c, x, i === 2 ? 0.9 : 0, z, ry); add(loose(c), 'rise'); });
  [[20.6, 3.9, 1], [21.5, 4.1, 0.85]].forEach(([x, z, h], i) => add(loose(place(barrel({ h }), x, 0, z, i)), 'rise'));
  add(loose(place(crate({ s: 0.8 }), 33.6, 0, 3.9, 0.4)), 'rise');
  // more quay clutter (all of it loose): crates, barrels, a fish cart
  [[24.5, 4.0, 0.7, 0.2], [25.3, 4.2, 0.55, 0.8], [30.2, 3.8, 0.75, 0.5], [-15.6, 8.9, 0.8, 0.4], [15.4, 7.6, 0.7, 0.2], [-9.5, 9.6, 0.6, 1.0]].forEach(([x, z, sz, ry]) => add(loose(place(crate({ s: sz, base: '#c98a45' }), x, 0, z, ry)), 'rise'));
  [[28.8, 4.1, 0.9], [-16.6, 6.6, 1.0], [16.3, 9.6, 0.9]].forEach(([x, z, h], i) => add(loose(place(barrel({ h }), x, 0, z, i)), 'rise'));
  // boats
  T.boats = [];
  [[-6, 15.5, 0.3, 1.5, '#ffffff', '#ee3b24'], [7.5, 17, -0.4, 1.2, '#fff3c9', '#3fb6ad'], [27, 8.4, 0.1, 1.3, '#ffffff', '#f6b93b'], [-22, 19, 0.8, 1.7, '#e8f6ff', '#9a6fc0']].forEach(([x, z, ry, s, c1, c2]) => { const b = paperBoat({ s, color: c1, sail: c2 }); place(b, x, -1.22, z, ry); scene.add(b); T.boats.push(b); });

  // ---------- greenery ----------
  const trees = [[-26, -9, 6.2, 4.2], [-33, -3.5, 5.4, 3.6], [-25.5, 12.5, 5, 3.4, '#59c86a'], [24, -13.5, 5.6, 3.8], [33.5, -13, 6.4, 4.2, '#59c86a'], [44, -15, 5.6, 3.8], [-8, -36, 6, 4], [5, -37, 6.6, 4.4, '#45b85e'], [-22, -24, 6, 4], [20, -26, 5.6, 3.8, '#59c86a'], [-38, -19, 6.8, 4.6], [50, -22, 6.2, 4.2], [-44, 6, 6, 4], [60, -12, 6, 4, '#59c86a']];
  trees.forEach(([x, z, h, w, base], i) => add(flex(place(tree({ h, w, seed: i + 3, base: base || '#4cc063' }), x, z < -23.5 ? 2.2 : 0, z, i * 0.9), 0.025), 'flip'));
  const bushes = [[-17.8, -10.6, 2.2, 1.4, 0, 4], [-18.4, 9.4, 2.4, 1.5, 1.2, 0], [17.9, -11.0, 2.2, 1.4, 0, 5], [-25.2, 0.8, 2.0, 1.2, 1.4, 3], [19.0, -3.6, 1.6, 1.0, 0, 3], [26.4, -3.7, 1.6, 1.0, 0, 0], [34.2, -3.9, 1.8, 1.1, 0, 4], [-12.8, -12.2, 1.8, 1.1, 0, 0], [12.8, -12.2, 1.8, 1.1, 0, 3]];
  bushes.forEach(([x, z, w, h, ry, fl], i) => add(flex(place(bush({ w, h, seed: i + 7, flowers: fl, flowerCol: i % 2 ? '#ff9fc4' : '#fff1a8', base: i % 3 ? '#4ec165' : '#3fb061' }), x, 0, z, ry), 0.03), 'flip'));
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 20 + r() * 26, x = Math.cos(a) * d * 1.3, z = -Math.abs(Math.sin(a)) * d - 6; if (Math.abs(x) < 18 && z > -11.5) continue; if (x > 17 && x < 60 && z > -3.2) continue; add(place(tuft({ s: 0.5 + r() * 0.4, seed: i + 1 }), x, z < -23.5 ? 2.2 : 0, z, r() * 3), 'flip'); }
  add(place(fence({ len: 5.2, seed: 3 }), -26.4, 0, -1.4, 0.05), 'flip'); add(place(fence({ len: 4.2, seed: 4 }), -32.5, 0, 5.2, 0), 'flip');
  add(place(kraftWall({ len: 6, h: 0.8, seed: 3 }), -25, 0, 10.4, 0.02), 'flip');

  // ---------- backdrop: hills, mountains, sun, clouds ----------
  [['#57b59c', -34, -52, 60, 15, 1], ['#57b59c', 36, -56, 70, 17, 2], ['#7fcaa8', -4, -46, 54, 11, 3], ['#3f9d94', -78, -70, 80, 22, 4], ['#3f9d94', 84, -74, 90, 24, 5], ['#89d0b0', 62, -40, 40, 9, 6], ['#89d0b0', -66, -36, 44, 9, 7]].forEach(([c, x, z, w, h, sd]) => add(place(hill({ w, h, seed: sd, color: c }), x, 0, z), 'flip', 60 + Math.abs(x) * 0.2));
  [[-70, -150, 150, 62, 1, '#8fa2dc'], [60, -165, 180, 74, 2, '#9aaae2'], [-10, -190, 200, 54, 3, '#b3bdec']].forEach(([x, z, w, h, sd, c]) => { const m = mountain({ w, h, seed: sd, color: c }); place(m, x, 0, z); scene.add(m); });
  const sunP = paperSun({ r: 13 }); place(sunP, -150, 58, -230, 0.5); scene.add(sunP); T.sunProp = sunP;
  T.clouds = [];
  [[-40, 30, -90, 22, 7, 1], [26, 38, -110, 28, 9, 2], [70, 26, -80, 18, 6, 3], [-86, 22, -70, 20, 6.5, 4], [-6, 46, -140, 32, 10, 5], [110, 34, -120, 26, 8, 6], [-120, 40, -130, 30, 9, 7], [40, 20, -60, 13, 4.4, 8]].forEach(([x, y, z, w, h, sd]) => { const c = cloud({ w, h, seed: sd }); place(c, x, y, z); scene.add(c); T.clouds.push({ c, x, y }); });

  // ---------- the paper sea: rows of scalloped wave strips that slide against each other ----------
  T.waves = [];
  { const wave = (len, h, sd, col) => { const rr2 = rng(sd * 31 + 5), n = Math.round(len / 1.7), sh = new THREE.Shape(); sh.moveTo(-len / 2, -1.2); sh.lineTo(len / 2, -1.2); sh.lineTo(len / 2, 0);
      for (let i = n; i > 0; i--) { const xa = -len / 2 + (i / n) * len, xb = -len / 2 + ((i - 1) / n) * len; sh.quadraticCurveTo((xa + xb) / 2 + 0.25, h * (1.5 + rr2() * 0.7), xb, 0); }
      sh.closePath(); const m = memo('wave:' + col, () => paper({ map: tex(card({ base: col, top: 0.2, bottom: -0.1, streak: 8, seed: 7 })), gloss: 0.75, nrep: 2, env: 1.2 })); return cut(sh, 0.07, { face: m, edge: edgeMat('#f4fbff'), fit: false, uvScale: 4 }); };
    const rows = [[12.4, 0.38, '#4f8df0', 240, 0], [13.9, 0.42, '#3f7be6', 240, 0], [15.8, 0.46, '#5a97f4', 240, 0], [18.3, 0.5, '#4384ea', 240, 0], [21.6, 0.56, '#5a97f4', 240, 0], [26, 0.62, '#3f7be6', 240, 0], [32, 0.7, '#4f8df0', 240, 0], [6.6, 0.36, '#4f8df0', 108, 73], [8.2, 0.4, '#3f7be6', 108, 73], [10.2, 0.44, '#5a97f4', 108, 73]];
    rows.forEach(([z, h, col, len, cx], i) => { const w2 = wave(len, h, i + 1, col); w2.position.set(cx, -1.2, z); w2.rotation.x = -0.3; w2.receiveShadow = true; scene.add(w2); T.waves.push({ o: w2, x: cx, y: -1.2, i }); }); }
  // ---------- ambient motion: the paper world is never quite still ----------
  T.animate = t => {
    for (const q of T.flex) q.o.rotation.z = q.rz + Math.sin(t * 1.3 + q.ph) * q.amp + Math.sin(t * 2.9 + q.ph * 2) * q.amp * 0.4;
    for (const q of T.sways) q.o.rotation[q.axis] = Math.sin(t * q.f * TAU * 0.5 + q.ph) * q.amp;
    T.strings.forEach((st, k) => st.lanterns.forEach((l, i) => { l.obj.rotation.z = Math.sin(t * 1.6 + i * 0.9 + k) * 0.14; l.obj.rotation.x = Math.sin(t * 1.1 + i * 1.3 + k * 2) * 0.08; }));
    T.boats.forEach((b, i) => { b.position.y = -1.16 + Math.sin(t * 1.5 + i * 2) * 0.09; b.rotation.z = Math.sin(t * 1.2 + i) * 0.1; b.rotation.x = Math.sin(t * 0.9 + i * 1.7) * 0.06; });
    T.clouds.forEach((c, i) => { c.c.position.x = c.x + Math.sin(t * 0.11 + i * 1.9) * 4; c.c.position.y = c.y + Math.sin(t * 0.37 + i) * 0.5; });
    T.waves.forEach(w2 => { w2.o.position.x = w2.x + Math.sin(t * 0.9 + w2.i * 1.9) * 1.3; w2.o.position.y = w2.y + Math.sin(t * 1.3 + w2.i * 0.8) * 0.07; });
    T.sunProp.children[0].rotation.z = t * 0.06;
  };

  // ---------- ink flow map: flow distance from the splash, around the buildings ----------
  bakeInkMap(T);

  // ---------- the flood surface (mirror-black, rides the ink field) ----------
  T.reflect = new Reflect(Math.round(stage.w * 0.6), Math.round(stage.h * 0.6));
  T.inkSurf = makeInkSurface(T.reflect); scene.add(T.inkSurf.mesh);
  // call from a shot's hooks.pre when a mirror is on screen (y = mirror height)
  T.mirror = (renderer, camera, y = 0.2) => T.reflect.update(renderer, scene, camera, y, [T.inkSurf.mesh]);

  // ---------- practical lights ----------
  // stage lighting (off until the show) and the warm pool of lantern light after dark
  T.stageLight = new THREE.SpotLight('#fff0d8', 0, 0, 0.78, 0.55, 2); T.stageLight.position.set(-2, 6.6, 9); T.stageLight.target.position.set(0, 3.4, -15.4); T.stageLight.angle = 0.5;
  T.stageLight.castShadow = true; T.stageLight.shadow.mapSize.set(2048, 2048); T.stageLight.shadow.radius = 4; T.stageLight.shadow.bias = -0.0005; T.stageLight.shadow.normalBias = 0.03; T.stageLight.shadow.camera.near = 3; T.stageLight.shadow.camera.far = 40; scene.add(T.stageLight, T.stageLight.target);
  T.glow = [[-2, 4.0, 7.5], [5.2, 3.0, 7.0], [0, 4.5, -4.5], [26, 4, 3]].map(([x, y, z]) => { const l = new THREE.PointLight('#ffbf78', 0, 0, 2); l.position.set(x, y, z); scene.add(l); return l; });

  // ---------- look control ----------
  let cur = null;
  T.setLook = (a, b = a, k = 0) => {
    const L = k <= 0 ? LOOKS[a] : k >= 1 ? LOOKS[b] : lerpLook(LOOKS[a], LOOKS[b], k);
    sun.color.set(L.sunCol); sun.intensity = L.sunI; hemi.color.set(L.hemiSky); hemi.groundColor.set(L.hemiGnd); hemi.intensity = L.hemiI;
    scene.environment = T.envs[k < 0.5 ? a : b]; scene.environmentIntensity = L.envI * (a === b ? 1 : 0.55 + 0.45 * Math.abs(1 - 2 * k));
    sky.U.uTop.value.set(L.skyTop); sky.U.uMid.value.set(L.skyMid); sky.U.uHor.value.set(L.skyHor); sky.U.uGlow.value = L.glow; sky.U.uGlowCol.value.set(L.glowCol);
    sky.U.uGlowDir.value.set(L.sunDir[0], L.sunDir[1] * 0.4, -Math.abs(L.sunDir[2]) - 0.6).normalize();
    scene.fog.color.set(L.fog); scene.fog.far = L.fogFar; scene.fog.near = 70;
    T.sunDir = L.sunDir; cur = L;
    T.inkSurf.U.uSunDir.value.set(...L.sunDir).normalize(); T.inkSurf.U.uSunCol.value.set(L.sunCol); T.inkSurf.U.uSkyCol.value.set(L.skyMid);
    T.sunProp.visible = L.sunProp > 0.02; T.sunProp.userData.mats.forEach(m => { m.opacity = L.sunProp; m.transparent = L.sunProp < 1; });
    for (const m of T.lanternMats) m.emissiveIntensity = L.lamps * 1.9;
    T.glow.forEach(g => (g.intensity = L.lamps * 46));
    for (const m of T.litMats) m.emissiveIntensity = L.lamps * 1.5;
    return L;
  };
  scene.traverse(o => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.emissiveMap && m.map === m.emissiveMap) T.lanternMats.add(m); } });
  T.look = () => cur;
  // shadow box follows the shot
  T.fitSun = (center, extent = 34) => sun.fit(center, T.sunDir, extent, 260);
  // pop-up wave: p = metres of radius reached (objects stand up as it passes), Infinity = all up
  T.setPop = (p, t = 0) => {
    for (const q of T.pops) {
      const k = p === Infinity ? 1 : spring((p - q.d) / 16, 2.0, q.pop === 'rise' ? 0.5 : 0.36), kk = clamp(k, 0, 1.6);
      q.o.rotation.x = q.rx - (1 - kk) * Math.PI / 2 * (q.pop === 'rise' ? 0.98 : 1); q.o.visible = p === Infinity || p > q.d - 1;
    }
    void t;
  };
  T.setLook('gold'); T.setPop(Infinity); T.fitSun([0, 0, 0]);
  return T;
}

// Dijkstra over a coarse grid: ink can't pass through building footprints, so it runs down streets.
function bakeInkMap(T) {
  const N = 256, X0 = -70, Z0 = -70, S = 140, cell = S / N, block = new Uint8Array(N * N);
  const mark = (cx, cz, w, d, ry) => { const c = Math.cos(ry), s = Math.sin(ry); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + 0.5) * cell - cx, z = Z0 + (j + 0.5) * cell - cz, lx = x * c - z * s, lz = x * s + z * c; if (Math.abs(lx) < w / 2 && Math.abs(lz) < d / 2) block[j * N + i] = 1; } };
  T.houses.forEach(h => mark(h.x, h.z, h.w - 0.4, h.d - 0.4, h.ry));
  mark(0, -17.5, 21, 12, 0);          // theatre
  mark(37.6, -5.8, 9.2, 5.2, 0); mark(44.8, -5.0, 4.4, 4.4, 0); mark(47.6, 1.7, 0.6, 9.4, 0);
  // water is a sink the ink doesn't cross quickly: treat as slow
  const cost = new Float32Array(N * N).fill(1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + (i + 0.5) * cell, z = Z0 + (j + 0.5) * cell; if (z > 11.3 || (x > 17.4 && z > 5.3)) cost[j * N + i] = 3; }
  const dist = new Float64Array(N * N).fill(1e9), ox = Math.round((0 - X0) / cell), oz = Math.round((1 - Z0) / cell);
  // simple bucketed Dijkstra (8-neighbour)
  const heap = [[0, oz * N + ox]]; dist[oz * N + ox] = 0;
  const push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = i * 2 + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  while (heap.length) {
    const [d, k] = pop(); if (d > dist[k]) continue; const i = k % N, j = (k / N) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const nk = nj * N + ni; if (block[nk]) continue; const nd = d + cell * Math.hypot(di, dj) * cost[nk]; if (nd < dist[nk]) { dist[nk] = nd; push(nd, nk); } }
  }
  const MAX = 160, data = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) data[k] = Math.min(1, (block[k] ? 1e9 : dist[k]) / MAX);
  // let blocked cells borrow their nearest open neighbour's distance (+2 m) so walls stain from the street side
  for (let pass = 0; pass < 6; pass++) { const src = data.slice(); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (!block[k]) continue; let m = src[k]; for (const o of [-1, 1, -N, N]) m = Math.min(m, src[k + o] + cell * 1.0 / MAX); data[k] = m; } }
  const t = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  INK.uInkMap.value = t; INK.uInkRect.value.set(X0, Z0, S, S); INK.uInkMax.value = MAX; INK.uInkOrigin.value.set(0, 1);
  T.inkDist = (x, z) => { const i = clamp(Math.round((x - X0) / cell - 0.5), 0, N - 1), j = clamp(Math.round((z - Z0) / cell - 0.5), 0, N - 1); return data[j * N + i] * MAX; };
}
void smooth; void lantern; void bench; void roundRectShape; void wood; void card; void C; void css; void shade; void kraftWall;
