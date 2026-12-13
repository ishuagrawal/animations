// One city corner in Queens, built from boxes so it matches Clawd's pixel geometry.
//   Building A (red brick, 4 storeys) — Clawd's rooftop; front facade faces the street (+z)
//   the alley (x 0…3.6) — clothesline, fire escape with a long counterbalanced stair
//   Building B (cream, 5 storeys) — pizza shop, neon blade sign at the alley mouth
//   street with a parked taxi; stoop + boombox in front of A; skyline ring to the horizon
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, skyMaterial, U } from './materials.js';

export const L = {
  ROOF: 8.0,
  PARA: 8.4, // top of parapet coping — Clawd sits on this
  ALLEY: 3.6,
  LINE1_A: new THREE.Vector3(0, 6.4, -1.1),
  LINE1_B: new THREE.Vector3(3.6, 6.4, -1.1),
  P2Y: 4.0,
  STAIR_TOP: new THREE.Vector3(1.0, 4.0, -5.2),
  STAIR_BOT: new THREE.Vector3(1.0, 1.1, -0.4),
  KICK_END: new THREE.Vector3(1.0, 1.32, 0.12),
  SILL: (k) => 2 * k + 0.5, // top of front-facade sill on floor k
  CLIMB_X: -1.4,
  TAXI: new THREE.Vector3(1.6, 0, 3.55),
  TAXI_ROOF: 1.2,
  BOOMBOX: new THREE.Vector3(-3.95, 0.66, 0.32),
  SIDEWALK: 0.12,
};

const rng = (() => {
  let s = 1337;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
})();

class Batch {
  constructor() {
    this.map = new Map();
  }
  push(mat, geo, rand = 0) {
    const n = geo.attributes.position.count;
    geo.setAttribute('aRand', new THREE.BufferAttribute(new Float32Array(n).fill(rand), 1));
    if (!this.map.has(mat)) this.map.set(mat, []);
    this.map.get(mat).push(geo);
  }
  box(mat, x0, y0, z0, x1, y1, z1, rand = 0) {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.push(mat, g, rand);
  }
  // A box of cross-section t×t running from p to q.
  bar(mat, p, q, t = 0.04, t2 = t) {
    const d = new THREE.Vector3().subVectors(q, p);
    const g = new THREE.BoxGeometry(t, t2, d.length());
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), d, Math.abs(d.y) > 0.99 * d.length() ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
    m.setPosition(new THREE.Vector3().addVectors(p, q).multiplyScalar(0.5));
    g.applyMatrix4(m);
    this.push(mat, g);
  }
  cyl(mat, r0, r1, h, x, y, z, seg = 16, rand = 0) {
    const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1);
    g.translate(x, y + h / 2, z);
    this.push(mat, g, rand);
  }
  build(parent) {
    for (const [mat, geos] of this.map) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
  }
}

// Facade frame: o = origin on the wall plane, r = along-wall unit vector, n = outward normal.
// fb(u0,u1, v0,v1, w0,w1): u along the wall, v up, w out of the wall.
function facade(o, r, n) {
  return (B, mat, u0, u1, v0, v1, w0, w1, rand = 0) => {
    const pts = [];
    for (const u of [u0, u1]) for (const v of [v0, v1]) for (const w of [w0, w1]) pts.push([o[0] + r[0] * u + n[0] * w, o[1] + v, o[2] + r[2] * u + n[2] * w]);
    const mn = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])));
    const mx = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
    B.box(mat, mn[0], mn[1], mn[2], mx[0], mx[1], mx[2], rand);
  };
}

function windowOn(B, M, F, cu, v0, opt = {}) {
  const hw = opt.hw ?? 0.42, top = opt.top ?? 1.72, bot = opt.bot ?? 0.55;
  const rand = opt.rand ?? rng();
  F(B, M.glass, cu - hw, cu + hw, v0 + bot, v0 + top, 0.004, 0.02, rand);
  if (opt.simple) {
    F(B, M.trim, cu - hw - 0.1, cu + hw + 0.1, v0 + bot - 0.1, v0 + bot, 0, 0.14);
    F(B, M.trim, cu - hw - 0.08, cu + hw + 0.08, v0 + top, v0 + top + 0.14, 0, 0.08);
    return;
  }
  F(B, M.trim, cu - hw - 0.08, cu - hw, v0 + bot, v0 + top, 0, 0.08);
  F(B, M.trim, cu + hw, cu + hw + 0.08, v0 + bot, v0 + top, 0, 0.08);
  F(B, M.trim, cu - hw, cu + hw, v0 + (bot + top) / 2 - 0.02, v0 + (bot + top) / 2 + 0.02, 0, 0.04);
  F(B, M.trim, cu - hw - 0.16, cu + hw + 0.16, v0 + bot - 0.1, v0 + bot, 0, 0.2); // sill (climbable)
  F(B, M.trim, cu - hw - 0.14, cu + hw + 0.14, v0 + top, v0 + top + 0.16, 0, 0.1); // lintel
}

function makeMaterials() {
  return {
    brickA: toon(0xb4553f, { pattern: 1, ground: 1 }),
    brickB: toon(0xe0bd8e, { ground: 1 }),
    brickC: toon(0x80566e, { pattern: 1, ground: 1 }),
    brickD: toon(0x6a7fa8, { pattern: 1, ground: 1 }),
    brickE: toon(0x8f5f8a, { ground: 1 }),
    back: [0x7d6a8c, 0x9a6b5c, 0x5f6f8f, 0xa68560, 0x6f5a7a].map((c) => toon(c, { pattern: 1, hatch: 0.6 })),
    across: [0x3f8f8c, 0xd8a541, 0x8a5bb0, 0xc76b4a, 0x5a7fb8, 0xb94d5b, 0x6b9a5a].map((c, i) => toon(c, { pattern: i % 2 ? 1 : 0, ground: 1 })),
    sky: [0x6e5a90, 0x7c6698, 0x5c4f86, 0x8a6d9a].map((c) => toon(c, { pattern: 6, hatch: 0.0, dots: 0.6, kick: 0.4 })),
    trim: toon(0xf1e6d0, { hatch: 0.8 }),
    trimDark: toon(0x8f7f74),
    glass: toon(0x22304f, { pattern: 2, color2: 0x7f9fd8 }),
    roof: toon(0x5f5868, { hatch: 0.5 }),
    coping: toon(0xd6c9b4),
    iron: toon(0x2c2838, { shade: 0x161220, hatch: 0.3, kick: 0.9 }),
    sidewalk: toon(0xbab3aa, { pattern: 4, hatch: 0.6 }),
    curb: toon(0x9d958c),
    asphalt: toon(0x3d3a4c, { hatch: 0.4, dots: 0.5 }),
    alleyGround: toon(0x4a4452, { hatch: 0.6 }),
    yellowLine: toon(0xe8c547, { hatch: 0.2 }),
    white: toon(0xf3efe6),
    wood: toon(0x9c6a43, { pattern: 5, color2: 0 }),
    taxi: toon(0xf2c12e),
    taxiDark: toon(0x2a2733),
    taxiGlass: toon(0x2a3c66, { pattern: 2, color2: 0x8fb0e8 }),
    tire: toon(0x1c1a22, { hatch: 0.2 }),
    chrome: toon(0xc9c9d6),
    green: toon(0x2f7a5a),
    red: toon(0xd2433b),
    blue: toon(0x3a5fb0),
    bag: toon(0x2c2a3a, { kick: 0.9 }),
    awning: toon(0xc93a3a, { pattern: 3, color2: 0xf4efe6 }),
    awningG: toon(0x2f7a5a, { pattern: 3, color2: 0xf4efe6 }),
    pole: toon(0x2f3d3a, { kick: 0.9 }),
    boom: toon(0x34344a),
    speaker: toon(0x15151c, { hatch: 0.2 }),
    neonPink: toon(0xff4fa3, { emit: true }),
    neonCyan: toon(0x47e3ff, { emit: true }),
    tail: toon(0xff3030, { emit: true }),
    head: toon(0xfff2c0, { emit: true }),
    lampOff: toon(0x8d8a9a),
    lampOn: toon(0xfff0b0, { emit: true }),
    shirt: toon(0x4f8fd6),
    sock: toon(0xf3efe6, { color2: 0xd94848 }),
    boxers: toon(0xf28fb5),
    towel: toon(0x58c49a),
    pants: toon(0x3e4f86),
    dress: toon(0xf2c94c),
    door: toon(0x6e3b2c),
  };
}

function textTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

export function buildWorld(scene) {
  const M = makeMaterials();
  const B = new Batch();
  const world = new THREE.Group();
  scene.add(world);
  const dyn = {};

  // ---------------- ground ----------------
  B.box(M.asphalt, -400, -0.06, -400, 400, -0.03, 400);
  B.box(M.asphalt, -90, -0.03, 2.4, 90, 0, 11.0);
  B.box(M.sidewalk, -90, 0, 0, 90, L.SIDEWALK, 2.3);
  B.box(M.curb, -90, 0, 2.3, 90, L.SIDEWALK, 2.4);
  B.box(M.sidewalk, -90, 0, 11.1, 90, L.SIDEWALK, 13.4);
  B.box(M.curb, -90, 0, 11.0, 90, L.SIDEWALK, 11.1);
  B.box(M.alleyGround, 0, -0.03, -10.6, L.ALLEY, 0.02, 0);
  for (const z of [6.62, 6.82]) B.box(M.yellowLine, -90, 0, z, 90, 0.006, z + 0.1);
  for (let x = -60; x < 60; x += 4) B.box(M.white, x, 0, 4.6, x + 2, 0.006, 4.68); // parking lane dashes
  B.cyl(M.iron, 0.42, 0.42, 0.012, -3.2, 0, 7.8, 20);
  B.cyl(M.iron, 0.42, 0.42, 0.012, 8.5, 0, 8.6, 20);

  // ---------------- Building A ----------------
  B.box(M.brickA, -12, 0, -10, 0, L.ROOF, 0, 0.1);
  B.box(M.roof, -12, L.ROOF, -10, 0, L.ROOF + 0.02, 0);
  // parapet + coping along the front and the alley side
  B.box(M.brickA, -12, L.ROOF, -0.3, 0, L.PARA - 0.06, 0, 0.1);
  B.box(M.brickA, -0.3, L.ROOF, -10, 0, L.PARA - 0.06, -0.3, 0.1);
  B.box(M.coping, -12, L.PARA - 0.06, -0.34, 0.04, L.PARA, 0.04);
  B.box(M.coping, -0.34, L.PARA - 0.06, -10, 0.04, L.PARA, -0.3);
  // cornice band under the parapet and a belt course between ground and upper floors
  B.box(M.trim, -12, 7.62, 0, 0.12, 7.92, 0.26);
  B.box(M.trim, 0, 7.62, -10, 0.26, 7.92, 0.12);
  for (let x = -11.6; x < 0; x += 0.8) B.box(M.trim, x, 7.48, 0, x + 0.18, 7.62, 0.16); // dentils
  B.box(M.trimDark, -12, 1.92, 0, 0, 2.02, 0.08);
  const Afront = facade([0, 0, 0], [1, 0, 0], [0, 0, 1]);
  const Aalley = facade([0, 0, 0], [0, 0, -1], [1, 0, 0]);
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 6; i++) {
      const cx = -1.4 - 2 * i;
      if (k === 0 && (i === 1 || i === 2)) continue; // stoop + door
      windowOn(B, M, Afront, cx, 2 * k);
    }
  for (let k = 0; k < 4; k++) for (const u of [1.6, 3.6, 6.2, 8.4]) windowOn(B, M, Aalley, u, 2 * k);
  // stoop, door, railings
  B.box(M.door, -4.85, L.SIDEWALK, -0.02, -3.95, 2.55, 0.02);
  B.box(M.trim, -5.05, 0.66, 0, -3.75, 2.75, 0.06);
  B.box(M.door, -4.75, 0.66, 0.02, -4.05, 2.5, 0.07);
  B.box(M.glass, -4.65, 1.75, 0.07, -4.15, 2.35, 0.08, 0.05);
  const stepTop = [0.66, 0.48, 0.3];
  const stepZ = [[0, 0.62], [0.62, 0.92], [0.92, 1.22]];
  for (let s = 0; s < 3; s++) B.box(M.coping, -5.2, 0, stepZ[s][0], -3.6, stepTop[s], stepZ[s][1]);
  for (const x of [-5.2, -3.6]) {
    B.bar(M.iron, new THREE.Vector3(x, 0.3, 1.22), new THREE.Vector3(x, 1.25, 1.22), 0.05);
    B.bar(M.iron, new THREE.Vector3(x, 1.25, 1.22), new THREE.Vector3(x, 1.6, 0.0), 0.05);
    B.bar(M.iron, new THREE.Vector3(x, 0.66, 0.3), new THREE.Vector3(x, 1.5, 0.3), 0.04);
  }
  // roof furniture: water tower, bulkhead, vents, AC units, antenna
  const wt = new THREE.Vector3(-6.2, L.ROOF, -5.6);
  for (const [dx, dz] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) B.box(M.iron, wt.x + dx - 0.07, wt.y, wt.z + dz - 0.07, wt.x + dx + 0.07, wt.y + 1.5, wt.z + dz + 0.07);
  B.bar(M.iron, new THREE.Vector3(wt.x - 0.75, wt.y + 0.2, wt.z - 0.75), new THREE.Vector3(wt.x + 0.75, wt.y + 1.3, wt.z + 0.75), 0.04);
  B.bar(M.iron, new THREE.Vector3(wt.x + 0.75, wt.y + 0.2, wt.z - 0.75), new THREE.Vector3(wt.x - 0.75, wt.y + 1.3, wt.z + 0.75), 0.04);
  B.box(M.iron, wt.x - 1.1, wt.y + 1.5, wt.z - 1.1, wt.x + 1.1, wt.y + 1.6, wt.z + 1.1);
  M.wood.uniforms.uColor2.value.set(wt.x, 0, wt.z);
  B.cyl(M.wood, 1.0, 1.0, 1.9, wt.x, wt.y + 1.6, wt.z, 24);
  for (const h of [0.35, 1.0, 1.6]) B.cyl(M.iron, 1.03, 1.03, 0.06, wt.x, wt.y + 1.6 + h, wt.z, 24);
  {
    const g = new THREE.ConeGeometry(1.1, 0.8, 24, 1);
    g.translate(wt.x, wt.y + 3.5 + 0.4, wt.z);
    B.push(M.roof, g);
  }
  B.box(M.brickA, -10.4, L.ROOF, -3.2, -8.4, L.ROOF + 2.3, -1.4, 0.3);
  B.box(M.roof, -10.5, L.ROOF + 2.3, -3.3, -8.3, L.ROOF + 2.4, -1.3);
  B.box(M.door, -9.8, L.ROOF, -1.39, -9.0, L.ROOF + 1.9, -1.36);
  B.bar(M.iron, new THREE.Vector3(-9.0, L.ROOF + 2.4, -2.4), new THREE.Vector3(-9.0, L.ROOF + 4.6, -2.4), 0.04);
  B.bar(M.iron, new THREE.Vector3(-9.6, L.ROOF + 4.2, -2.4), new THREE.Vector3(-8.4, L.ROOF + 4.2, -2.4), 0.03);
  B.bar(M.iron, new THREE.Vector3(-9.4, L.ROOF + 3.8, -2.4), new THREE.Vector3(-8.6, L.ROOF + 3.8, -2.4), 0.03);
  B.box(M.chrome, -3.6, L.ROOF, -3.6, -2.4, L.ROOF + 0.8, -2.6);
  B.box(M.speaker, -3.5, L.ROOF + 0.2, -2.59, -2.5, L.ROOF + 0.7, -2.56);
  B.box(M.chrome, -5.2, L.ROOF, -2.0, -4.4, L.ROOF + 0.6, -1.4);
  B.cyl(M.chrome, 0.12, 0.12, 1.0, -1.6, L.ROOF, -4.5, 10);
  B.cyl(M.chrome, 0.18, 0.18, 0.12, -1.6, L.ROOF + 1.0, -4.5, 10);
  B.cyl(M.chrome, 0.09, 0.09, 0.7, -2.4, L.ROOF, -6.8, 10);

  // ---------------- alley + Building B + C ----------------
  B.box(M.brickB, L.ALLEY, 0, -10, 15, 10, 0, 0.2);
  B.box(M.roof, L.ALLEY, 10, -10, 15, 10.02, 0);
  B.box(M.coping, L.ALLEY - 0.04, 10.0, -10, 15, 10.35, 0.04);
  B.box(M.trim, L.ALLEY - 0.12, 9.5, 0, 15, 9.8, 0.3);
  B.box(M.trim, L.ALLEY - 0.3, 9.5, -10, L.ALLEY, 9.8, 0.0);
  const Bfront = facade([0, 0, 0], [1, 0, 0], [0, 0, 1]);
  const Balley = facade([L.ALLEY, 0, 0], [0, 0, -1], [-1, 0, 0]);
  for (let k = 1; k < 5; k++) for (const x of [5.0, 7.0, 9.0, 11.0, 13.0]) windowOn(B, M, Bfront, x, 2 * k);
  for (let k = 0; k < 5; k++) for (const u of [1.8, 3.8, 7.6, 9.2]) windowOn(B, M, Balley, u, 2 * k, { simple: true });
  // pizza shop storefront
  B.box(M.glass, 4.3, 0.5, 0.0, 9.6, 1.9, 0.03, 0.02);
  B.box(M.trimDark, 4.1, 0.0, 0.0, 9.8, 0.5, 0.12);
  for (const x of [4.1, 6.0, 7.9, 9.7]) B.box(M.trimDark, x - 0.06, 0.5, 0, x + 0.06, 1.95, 0.1);
  B.box(M.door, 10.1, 0, 0, 11.1, 1.95, 0.05);
  {
    const g = new THREE.BoxGeometry(6.0, 0.06, 1.25);
    const m = new THREE.Matrix4().makeRotationX(0.42);
    m.setPosition(6.95, 2.32, 0.55);
    g.applyMatrix4(m);
    B.push(M.awning, g);
    B.box(M.awning, 3.95, 2.02, 1.12, 9.95, 2.2, 1.16);
  }
  const shopSign = textTexture(1024, 128, (g, w, h) => {
    g.fillStyle = '#1b1830';
    g.fillRect(0, 0, w, h);
    g.font = 'bold 92px Bangers, Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd34d';
    g.fillText('NICE SLICE  ·  PIZZA  ·  SINCE 1974', w / 2, h / 2 + 6);
  });
  {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 0.62), new THREE.MeshBasicMaterial({ map: shopSign }));
    sign.position.set(6.95, 2.95, 0.04);
    world.add(sign);
  }
  // neon blade sign at the alley mouth
  const neonTex = textTexture(160, 560, (g, w, h) => {
    g.fillStyle = '#16122a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff4fa3';
    g.lineWidth = 7;
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = 18;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.font = '96px Bangers, Impact, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 5;
    'PIZZA'.split('').forEach((ch, i) => {
      g.strokeStyle = '#ff6fb8';
      g.strokeText(ch, w / 2, 112 + i * 98);
      g.fillStyle = '#ffe6f3';
      g.fillText(ch, w / 2, 112 + i * 98);
    });
  });
  {
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 3.3), new THREE.MeshBasicMaterial({ map: neonTex, side: THREE.DoubleSide }));
    blade.rotation.y = Math.PI / 2;
    blade.position.set(3.95, 4.6, 0.75);
    world.add(blade);
    B.bar(M.iron, new THREE.Vector3(3.6, 6.2, 0.0), new THREE.Vector3(3.95, 6.2, 1.25), 0.05);
    B.bar(M.iron, new THREE.Vector3(3.6, 3.0, 0.0), new THREE.Vector3(3.95, 3.0, 1.25), 0.05);
  }
  B.box(M.brickC, 0, 0, -10.8, L.ALLEY, 9.2, -10, 0.4);
  const Cback = facade([0, 0, -10], [1, 0, 0], [0, 0, 1]);
  for (let k = 1; k < 4; k++) windowOn(B, M, Cback, 1.8, 2 * k + 0.3, { simple: true });
  // alley clutter
  B.box(M.green, 2.2, 0, -7.9, 3.5, 1.15, -6.3);
  B.box(M.green, 2.15, 1.15, -7.95, 3.55, 1.25, -6.25);
  for (const [x, z, s] of [[2.0, -5.9, 0.42], [2.4, -5.5, 0.36], [0.5, -8.6, 0.4], [3.1, -2.4, 0.34]]) B.box(M.bag, x - s / 2, 0, z - s / 2, x + s / 2, s * 0.9, z + s / 2);
  B.box(M.wood, 0.3, 0, -9.6, 1.1, 0.6, -8.9);
  B.box(M.wood, 0.4, 0.6, -9.5, 1.0, 1.1, -9.0);
  // caged bulb over B's side door
  B.box(M.door, L.ALLEY - 0.05, 0, -3.9, L.ALLEY, 1.9, -3.0);
  B.box(M.iron, L.ALLEY - 0.3, 2.2, -3.55, L.ALLEY, 2.3, -3.35);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), M.head);
  bulb.position.set(L.ALLEY - 0.25, 2.1, -3.45);
  world.add(bulb);

  // ---------------- fire escape (on A's alley wall) ----------------
  const P = { x0: 0, x1: 1.3, z0: -7.2, z1: -5.2, y: L.P2Y };
  B.box(M.iron, P.x0, P.y - 0.08, P.z0, P.x1, P.y - 0.03, P.z0 + 0.05);
  B.box(M.iron, P.x0, P.y - 0.08, P.z1 - 0.05, P.x1, P.y - 0.03, P.z1);
  B.box(M.iron, P.x1 - 0.05, P.y - 0.08, P.z0, P.x1, P.y - 0.03, P.z1);
  for (let x = 0.06; x < P.x1; x += 0.11) B.box(M.iron, x, P.y - 0.05, P.z0, x + 0.05, P.y, P.z1);
  for (const z of [P.z0, P.z1]) B.bar(M.iron, new THREE.Vector3(P.x1 - 0.02, P.y, z), new THREE.Vector3(P.x1 - 0.02, P.y + 0.92, z), 0.04);
  B.bar(M.iron, new THREE.Vector3(P.x1 - 0.02, P.y + 0.92, P.z0), new THREE.Vector3(P.x1 - 0.02, P.y + 0.92, P.z1), 0.05);
  for (const x of [0.02, 0.35, 0.68]) B.bar(M.iron, new THREE.Vector3(x, P.y, P.z0 + 0.02), new THREE.Vector3(x, P.y + 0.92, P.z0 + 0.02), 0.04);
  B.bar(M.iron, new THREE.Vector3(0, P.y + 0.92, P.z0 + 0.02), new THREE.Vector3(P.x1, P.y + 0.92, P.z0 + 0.02), 0.05);
  B.bar(M.iron, new THREE.Vector3(0, P.y + 0.92, P.z1 - 0.02), new THREE.Vector3(0.68, P.y + 0.92, P.z1 - 0.02), 0.05);
  B.bar(M.iron, new THREE.Vector3(0.02, P.y, P.z1 - 0.02), new THREE.Vector3(0.02, P.y + 0.92, P.z1 - 0.02), 0.04);
  B.bar(M.iron, new THREE.Vector3(0.68, P.y, P.z1 - 0.02), new THREE.Vector3(0.68, P.y + 0.92, P.z1 - 0.02), 0.04);
  for (const z of [P.z0 + 0.2, P.z1 - 0.2]) B.bar(M.iron, new THREE.Vector3(0, P.y - 0.9, z), new THREE.Vector3(P.x1 - 0.05, P.y - 0.06, z), 0.05);
  // gooseneck ladder up to the roof
  for (const z of [-7.0, -6.6]) B.bar(M.iron, new THREE.Vector3(0.12, P.y, z), new THREE.Vector3(0.12, L.PARA + 0.6, z), 0.04);
  for (let y = P.y + 0.3; y < L.PARA + 0.5; y += 0.3) B.bar(M.iron, new THREE.Vector3(0.12, y, -7.0), new THREE.Vector3(0.12, y, -6.6), 0.025);
  // the long counterbalanced stair down to the alley mouth (+ the kicker at its foot)
  const st = L.STAIR_TOP, sb = L.STAIR_BOT, ke = L.KICK_END;
  for (const dx of [-0.29, 0.29]) {
    const o = new THREE.Vector3(dx, 0, 0);
    B.bar(M.iron, st.clone().add(o).setY(st.y - 0.05), sb.clone().add(o).setY(sb.y - 0.05), 0.04, 0.16);
    B.bar(M.iron, sb.clone().add(o).setY(sb.y - 0.05), ke.clone().add(o).setY(ke.y - 0.05), 0.04, 0.16);
    B.bar(M.iron, st.clone().add(o).setY(st.y + 0.85), sb.clone().add(o).setY(sb.y + 0.85), 0.035);
  }
  for (let i = 0; i <= 14; i++) {
    const p = st.clone().lerp(sb, i / 14);
    B.box(M.iron, p.x - 0.27, p.y - 0.02, p.z - 0.12, p.x + 0.27, p.y + 0.01, p.z + 0.12);
    if (i % 3 === 0) for (const dx of [-0.29, 0.29]) B.bar(M.iron, new THREE.Vector3(p.x + dx, p.y, p.z), new THREE.Vector3(p.x + dx, p.y + 0.85, p.z), 0.03);
  }
  B.bar(M.iron, new THREE.Vector3(0, 2.6, -2.6), sb.clone().lerp(st, 0.45), 0.05); // support strut

  // breakable railing gate across the stair head — it becomes the sled
  const gate = new THREE.Group();
  {
    const gb = new Batch();
    const w = 0.56, h = 0.9;
    gb.box(M.iron, -w / 2, 0, -0.025, w / 2, 0.05, 0.025);
    gb.box(M.iron, -w / 2, h - 0.05, -0.025, w / 2, h, 0.025);
    gb.box(M.iron, -w / 2, 0, -0.025, -w / 2 + 0.05, h, 0.025);
    gb.box(M.iron, w / 2 - 0.05, 0, -0.025, w / 2, h, 0.025);
    for (let x = -w / 2 + 0.12; x < w / 2 - 0.08; x += 0.1) gb.box(M.iron, x - 0.015, 0, -0.015, x + 0.015, h, 0.015);
    gb.build(gate);
  }
  gate.position.set(1.0, L.P2Y, -5.2);
  world.add(gate);
  dyn.gate = gate;

  // ---------------- clotheslines ----------------
  const lineMat = M.white;
  const seg = new THREE.BoxGeometry(1, 1, 1);
  const line1 = { segs: [], n: 18 };
  for (let i = 0; i < line1.n; i++) {
    const s = new THREE.Mesh(seg, lineMat);
    world.add(s);
    line1.segs.push(s);
  }
  const garment = (mat, w, h, kind) => {
    const g = new THREE.Group();
    const gb = new Batch();
    if (kind === 'shirt') {
      gb.box(mat, -w / 2, -h, -0.015, w / 2, 0, 0.015);
      gb.box(mat, -w / 2 - 0.16, -0.22, -0.015, -w / 2, 0, 0.015);
      gb.box(mat, w / 2, -0.22, -0.015, w / 2 + 0.16, 0, 0.015);
    } else if (kind === 'sock') {
      gb.box(mat, -0.05, -h, -0.015, 0.05, 0, 0.015);
      gb.box(mat, -0.05, -h, -0.015, 0.12, -h + 0.08, 0.015);
      gb.box(M.red, -0.052, -0.08, -0.017, 0.052, -0.05, 0.017);
    } else {
      gb.box(mat, -w / 2, -h, -0.015, w / 2, 0, 0.015);
    }
    gb.build(g);
    for (const [x, s] of [[-w / 2 + 0.03, 1], [w / 2 - 0.03, 1]]) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.04), M.wood);
      pin.position.set(kind === 'sock' ? 0 : x, 0, 0);
      g.add(pin);
      if (kind === 'sock') break;
    }
    world.add(g);
    return g;
  };
  line1.clothes = [
    { u: 0.14, g: garment(M.shirt, 0.42, 0.5, 'shirt') },
    { u: 0.47, g: garment(M.sock, 0.1, 0.32, 'sock') },
    { u: 0.55, g: garment(M.sock, 0.1, 0.3, 'sock') },
    { u: 0.78, g: garment(M.boxers, 0.36, 0.3, 'box') },
  ];
  dyn.line1 = line1;
  // a second, static line deeper in the alley
  {
    const a = new THREE.Vector3(0, 7.5, -3.7), b = new THREE.Vector3(L.ALLEY, 7.5, -3.7);
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      pts.push(a.clone().lerp(b, u).add(new THREE.Vector3(0, -0.3 * 4 * u * (1 - u), 0)));
    }
    for (let i = 0; i < 12; i++) B.bar(lineMat, pts[i], pts[i + 1], 0.022);
    const hang = (u, mat, w, h, kind) => {
      const g = garment(mat, w, h, kind);
      g.position.copy(a.clone().lerp(b, u).add(new THREE.Vector3(0, -0.3 * 4 * u * (1 - u), 0)));
      return g;
    };
    dyn.line2 = [hang(0.2, M.towel, 0.5, 0.7), hang(0.45, M.dress, 0.4, 0.8, 'shirt'), hang(0.7, M.pants, 0.36, 0.75), hang(0.86, M.sock, 0.1, 0.3, 'sock')];
  }
  for (const [p, q] of [[L.LINE1_A, L.LINE1_B]]) {
    for (const end of [p, q]) {
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), M.iron);
      hook.position.copy(end);
      world.add(hook);
    }
  }

  // ---------------- street furniture ----------------
  const lampSpots = [
    { x: -7.0, z: 2.05, dir: 1 },
    { x: 6.4, z: 2.05, dir: 1 },
    { x: -1.5, z: 11.35, dir: -1 },
    { x: 14.0, z: 11.35, dir: -1 },
    { x: -18.0, z: 2.05, dir: 1 },
  ];
  dyn.lamps = lampSpots.map((s) => {
    B.box(M.pole, s.x - 0.08, 0, s.z - 0.08, s.x + 0.08, 4.3, s.z + 0.08);
    B.box(M.pole, s.x - 0.14, 0, s.z - 0.14, s.x + 0.14, 0.5, s.z + 0.14);
    B.bar(M.pole, new THREE.Vector3(s.x, 4.25, s.z), new THREE.Vector3(s.x, 4.3, s.z + s.dir * 1.1), 0.08);
    B.box(M.pole, s.x - 0.22, 4.18, s.z + s.dir * 1.0 - 0.32, s.x + 0.22, 4.34, s.z + s.dir * 1.0 + 0.32);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.52), M.lampOff);
    head.position.set(s.x, 4.15, s.z + s.dir * 1.0);
    world.add(head);
    return { head, pos: new THREE.Vector3(s.x, 3.6, s.z + s.dir * 1.0) };
  });
  // hydrant, bin, mailbox, signpost
  B.cyl(M.red, 0.16, 0.18, 0.55, -0.9, L.SIDEWALK, 1.85, 12);
  B.cyl(M.red, 0.19, 0.19, 0.1, -0.9, L.SIDEWALK + 0.4, 1.85, 12);
  B.box(M.red, -1.12, L.SIDEWALK + 0.28, 1.8, -0.68, L.SIDEWALK + 0.38, 1.9);
  B.cyl(M.green, 0.26, 0.22, 0.85, -6.3, L.SIDEWALK, 1.95, 12);
  B.box(M.blue, 11.6, L.SIDEWALK, 1.6, 12.2, 1.15, 2.1);
  B.box(M.pole, 3.75, 0, 2.0, 3.85, 3.1, 2.1);
  B.box(M.green, 3.3, 2.8, 2.0, 4.3, 3.0, 2.12);
  B.box(M.green, 3.75, 2.5, 1.55, 3.86, 2.7, 2.55);

  // ---------------- taxi ----------------
  const taxi = new THREE.Group();
  {
    const tb = new Batch();
    tb.box(M.taxi, -1.7, 0.28, -0.72, 1.7, 0.78, 0.72);
    tb.box(M.taxi, -0.75, 0.78, -0.66, 0.75, 1.2, 0.66);
    tb.box(M.taxiGlass, -0.7, 0.82, -0.67, 0.7, 1.15, 0.67, 0.9);
    tb.box(M.taxi, -0.05, 0.82, -0.68, 0.05, 1.18, 0.68);
    tb.box(M.taxiGlass, 0.75, 0.82, -0.6, 0.76, 1.16, 0.6, 0.9);
    tb.box(M.taxiGlass, -0.76, 0.82, -0.6, -0.75, 1.16, 0.6, 0.9);
    for (let i = 0; i < 14; i++) tb.box(i % 2 ? M.white : M.taxiDark, -1.4 + i * 0.2, 0.48, -0.73, -1.2 + i * 0.2, 0.58, 0.73);
    tb.box(M.taxiDark, -1.75, 0.2, -0.74, -1.62, 0.42, 0.74);
    tb.box(M.taxiDark, 1.62, 0.2, -0.74, 1.75, 0.42, 0.74);
    for (const [x, z] of [[-1.05, -0.7], [1.05, -0.7], [-1.05, 0.7], [1.05, 0.7]]) {
      const g = new THREE.CylinderGeometry(0.29, 0.29, 0.24, 14);
      g.rotateX(Math.PI / 2);
      g.translate(x, 0.29, z);
      tb.push(M.tire, g);
      const h = new THREE.CylinderGeometry(0.12, 0.12, 0.26, 10);
      h.rotateX(Math.PI / 2);
      h.translate(x, 0.29, z);
      tb.push(M.chrome, h);
    }
    tb.box(M.head, 1.7, 0.55, -0.6, 1.73, 0.68, -0.38);
    tb.box(M.head, 1.7, 0.55, 0.38, 1.73, 0.68, 0.6);
    tb.box(M.tail, -1.73, 0.55, -0.62, -1.7, 0.68, -0.42);
    tb.box(M.tail, -1.73, 0.55, 0.42, -1.7, 0.68, 0.62);
    tb.build(taxi);
    const sign = textTexture(256, 96, (g, w, h) => {
      g.fillStyle = '#fff6d8';
      g.fillRect(0, 0, w, h);
      g.font = '78px Bangers, Impact, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#1b1830';
      g.fillText('TAXI', w / 2, h / 2 + 4);
    });
    const topper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.2), [M.white, M.white, M.white, M.white, new THREE.MeshBasicMaterial({ map: sign }), new THREE.MeshBasicMaterial({ map: sign })]);
    topper.position.set(0.25, 1.32, 0);
    topper.rotation.y = Math.PI / 2;
    taxi.add(topper);
    dyn.topper = topper;
  }
  taxi.position.copy(L.TAXI);
  world.add(taxi);
  dyn.taxi = taxi;

  // ---------------- boombox on the stoop ----------------
  const boom = new THREE.Group();
  {
    const bb = new Batch();
    bb.box(M.boom, -0.42, 0, -0.13, 0.42, 0.42, 0.13);
    bb.box(M.chrome, -0.44, 0.38, -0.14, 0.44, 0.44, 0.14);
    bb.box(M.chrome, -0.3, 0.44, -0.03, -0.26, 0.6, 0.03);
    bb.box(M.chrome, 0.26, 0.44, -0.03, 0.3, 0.6, 0.03);
    bb.box(M.chrome, -0.3, 0.57, -0.03, 0.3, 0.61, 0.03);
    bb.box(M.chrome, -0.12, 0.08, 0.13, 0.12, 0.3, 0.15);
    bb.box(M.speaker, -0.09, 0.11, 0.15, 0.09, 0.22, 0.16);
    bb.build(boom);
    const cone = (x) => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 18), M.chrome);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 18), M.speaker);
      c.rotation.x = Math.PI / 2;
      c.position.z = 0.005;
      g.add(c);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10), M.chrome);
      cap.rotation.x = Math.PI / 2;
      cap.position.z = 0.02;
      g.add(cap);
      g.position.set(x, 0.2, 0.14);
      boom.add(g);
      return g;
    };
    dyn.cones = [cone(-0.26), cone(0.26)];
    dyn.eq = [];
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.01), M.neonCyan);
      bar.position.set(-0.08 + i * 0.04, 0.33, 0.135);
      boom.add(bar);
      dyn.eq.push(bar);
    }
  }
  boom.position.copy(L.BOOMBOX);
  world.add(boom);
  dyn.boom = boom;

  // ---------------- the rest of the block ----------------
  B.box(M.brickD, -24, 0, -10, -12, 11, 0, 0.5);
  B.box(M.roof, -24, 11, -10, -12, 11.02, 0);
  B.box(M.coping, -24, 11, -0.3, -12, 11.4, 0.04);
  const Dfront = facade([0, 0, 0], [1, 0, 0], [0, 0, 1]);
  for (let k = 0; k < 5; k++) for (let x = -22.5; x < -12.5; x += 2) windowOn(B, M, Dfront, x, 2.1 * k + 0.1);
  B.box(M.brickE, 15, 0, -10, 27, 7.5, 0, 0.6);
  B.box(M.coping, 15, 7.5, -0.3, 27, 7.8, 0.04);
  for (let k = 1; k < 4; k++) for (let x = 16.5; x < 26.5; x += 2.2) windowOn(B, M, Bfront, x, 2 * k - 0.4);
  B.box(M.glass, 16, 0.4, 0, 25.5, 1.8, 0.03, 0.03);
  {
    const g = new THREE.BoxGeometry(10.0, 0.06, 1.1);
    const m = new THREE.Matrix4().makeRotationX(0.4);
    m.setPosition(20.8, 2.1, 0.5);
    g.applyMatrix4(m);
    B.push(M.awningG, g);
  }
  // rooftops behind the block
  for (let i = 0; i < 26; i++) {
    const x0 = -40 + (i % 13) * 6.2 + rng() * 1.5, z0 = -12 - Math.floor(i / 13) * 9 - rng() * 2;
    const h = 7 + rng() * 9;
    const m = M.back[i % M.back.length];
    B.box(m, x0, 0, z0 - 7, x0 + 5.6 + rng() * 1.5, h, z0, rng());
    if (rng() < 0.3) {
      const cx = x0 + 2.5, cz = z0 - 3;
      B.cyl(M.wood, 0.7, 0.7, 1.3, cx, h + 1.0, cz, 14);
      const g = new THREE.ConeGeometry(0.78, 0.55, 14);
      g.translate(cx, h + 2.6, cz);
      B.push(M.roof, g);
      for (const [dx, dz] of [[-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5]]) B.box(M.iron, cx + dx - 0.05, h, cz + dz - 0.05, cx + dx + 0.05, h + 1.0, cz + dz + 0.05);
    }
  }
  // across the street
  let x = -44;
  let idx = 0;
  while (x < 44) {
    const w = 6 + Math.floor(rng() * 4) * 1.2, h = 7 + Math.floor(rng() * 5) * 1.6;
    const m = M.across[idx++ % M.across.length];
    B.box(m, x, 0, 13.4, x + w - 0.05, h, 26, rng());
    B.box(M.coping, x, h, 13.3, x + w - 0.05, h + 0.3, 13.6);
    const F = facade([0, 0, 13.4], [1, 0, 0], [0, 0, -1]);
    const cols = Math.floor((w - 0.8) / 1.9);
    for (let k = 1; k * 2 + 1.8 < h; k++) for (let c = 0; c < cols; c++) windowOn(B, M, F, x + 1.2 + c * 1.9, 2 * k, { simple: true });
    B.box(M.glass, x + 0.6, 0.4, 13.37, x + w - 0.7, 1.8, 13.4, 0.01 + rng() * 0.3);
    if (rng() < 0.6) {
      const g = new THREE.BoxGeometry(w - 1.2, 0.06, 1.0);
      const mm = new THREE.Matrix4().makeRotationX(-0.4);
      mm.setPosition(x + w / 2, 2.1, 12.95);
      g.applyMatrix4(mm);
      B.push(idx % 2 ? M.awning : M.awningG, g);
    }
    x += w;
  }
  // skyline ring + a Manhattan cluster out past the river (behind the sunset)
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 + rng() * 0.05;
    const r = 70 + rng() * 70;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const w = 6 + rng() * 12, h = 10 + rng() * 26;
    B.box(M.sky[i % 4], cx - w / 2, 0, cz - w / 2, cx + w / 2, h, cz + w / 2, rng());
  }
  for (let i = 0; i < 34; i++) {
    const a = -2.2 + (i / 34) * 1.3 + rng() * 0.04;
    const r = 170 + rng() * 60;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const w = 8 + rng() * 10, h = 30 + rng() * 75 * (1 - Math.abs(i / 34 - 0.55));
    B.box(M.sky[(i + 2) % 4], cx - w / 2, 0, cz - w / 2, cx + w / 2, h, cz + w / 2, rng());
    if (rng() < 0.3) B.box(M.sky[(i + 1) % 4], cx - w / 4, h, cz - w / 4, cx + w / 4, h + 10 + rng() * 14, cz + w / 4, rng());
    if (rng() < 0.15) B.box(M.sky[i % 4], cx - 0.5, h, cz - 0.5, cx + 0.5, h + 22, cz + 0.5);
  }

  B.build(world);

  // sky dome (follows the camera; never in the ink/shadow passes)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMaterial());
  sky.layers.set(1);
  sky.frustumCulled = false;
  scene.add(sky);

  // ---------------- dynamic updaters ----------------
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function setSeg(m, p, q, t = 0.024) {
    const d = tmpA.subVectors(q, p);
    m.position.addVectors(p, q).multiplyScalar(0.5);
    m.scale.set(t, t, Math.max(d.length(), 1e-4));
    m.lookAt(tmpB.copy(q));
  }
  // Clothesline 1: sagging catenary, a V when grabbed, a decaying wobble once released.
  dyn.updateLine = (grab, w, wobble) => {
    const a = L.LINE1_A, b = L.LINE1_B;
    const pts = [];
    const n = line1.n;
    const gu = grab ? (grab.x - a.x) / (b.x - a.x) : 0.5;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = a.clone().lerp(b, u);
      const rest = -0.22 * 4 * u * (1 - u) + wobble * Math.sin(Math.PI * u);
      p.y += rest;
      if (grab && w > 0) {
        const tri = u < gu ? u / gu : (1 - u) / (1 - gu);
        const v = tmpA.copy(a).lerp(b, gu);
        v.y += -0.22 * 4 * gu * (1 - gu);
        const off = new THREE.Vector3().subVectors(grab, v).multiplyScalar(tri * w);
        p.add(off);
      }
      pts.push(p);
    }
    for (let i = 0; i < n; i++) setSeg(line1.segs[i], pts[i], pts[i + 1]);
    line1.pts = pts;
    return pts;
  };
  dyn.lineAt = (u) => {
    const pts = line1.pts;
    const f = u * line1.n, i = Math.min(line1.n - 1, Math.floor(f));
    return pts[i].clone().lerp(pts[i + 1], f - i);
  };
  dyn.updateLine(null, 0, 0);

  dyn.M = M;
  dyn.world = world;
  dyn.sky = sky;
  dyn.bulb = bulb;
  return dyn;
}
