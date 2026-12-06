// Procedural neon district: instanced towers, rooftop clutter, signs, billboards, traffic.
import * as THREE from 'three';
import { buildingMat, glow, neon, pointsMat, screen, toon } from '../gfx/materials.js';
import { rng, TAU } from '../core/util.js';
import { signTexture } from './art.js';

const UNIT = new THREE.BoxGeometry(1, 1, 1);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), vs = new THREE.Vector3(), vp = new THREE.Vector3(), cc = new THREE.Color();

export function instanced(geo, mat, items, info = false) {
  const g = info ? geo.clone() : geo;
  const mesh = new THREE.InstancedMesh(g, mat, items.length);
  const attr = info ? new Float32Array(items.length * 4) : null;
  items.forEach((it, i) => {
    vp.set(...it.p); vs.set(...it.s); q.setFromEuler(new THREE.Euler(...(it.r || [0, 0, 0])));
    mesh.setMatrixAt(i, m4.compose(vp, q, vs));
    if (it.c) mesh.setColorAt(i, cc.set(it.c));
    if (attr) attr.set(it.info || [i * 1.37, i % 4, 0, 0], i * 4);
  });
  if (attr) g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(attr, 4));
  mesh.frustumCulled = false;
  return mesh;
}

const NEONS = ['#19e6ff', '#ff2bb0', '#ff2547', '#6bff9e', '#ffd23c', '#8a5bff'];

// opts: area (half width), cell, baseY, heights, keepClear(x,z) => true to skip
export function city(opts = {}) {
  const {
    seed = 5, half = 260, cell = 34, baseY = -220, hMin = 60, hMax = 190, clear = null, palette, wall, lit = .55,
    signs = 90, billboards = 14, clutter = true, traffic = true, boost = 1, texts = null,
  } = opts;
  const r = rng(seed);
  const group = new THREE.Group();
  const towers = [], roofs = [], caps = [], lamps = [], antennas = [];
  const list = [];
  for (let x = -half; x <= half; x += cell) {
    for (let z = -half; z <= half; z += cell) {
      const cx = x + r.range(-4, 4), cz = z + r.range(-4, 4);
      const w = r.range(cell * .42, cell * .68), d = r.range(cell * .42, cell * .68);
      let h = r.range(hMin, hMax) * (r() < .08 ? 1.35 : 1);
      const lim = clear ? clear(cx, cz, w, d) : null;
      if (lim === true) continue;
      if (typeof lim === 'number') h = Math.min(h, lim);
      const info = [r() * 100, r.int(0, 3), 0, 0];
      towers.push({ p: [cx, baseY + h / 2, cz], s: [w, h, d], info });
      list.push({ x: cx, z: cz, w, d, h, top: baseY + h });
      if (r() < .55) {  // stepped crown
        const w2 = w * r.range(.45, .75), d2 = d * r.range(.45, .75), h2 = r.range(6, 22);
        towers.push({ p: [cx, baseY + h + h2 / 2, cz], s: [w2, h2, d2], info: [info[0] + 3, info[1], 0, 0] });
      }
      if (clutter) {
        for (let k = 0; k < r.int(2, 7); k++) {
          const s = [r.range(1.2, 5), r.range(.8, 3), r.range(1.2, 5)];
          roofs.push({ p: [cx + r.range(-w / 2.4, w / 2.4), baseY + h + s[1] / 2, cz + r.range(-d / 2.4, d / 2.4)], s, c: r.pick(['#232258', '#2f2a6a', '#1a1842', '#3a2058']) });
        }
        if (r() < .5) caps.push({ p: [cx + r.range(-w / 3, w / 3), baseY + h + 3.4, cz + r.range(-d / 3, d / 3)], s: [r.range(1.4, 2.6), r.range(3, 5), r.range(1.4, 2.6)] });
        if (r() < .45) {
          const ah = r.range(8, 24), ax = cx + r.range(-w / 3, w / 3), az = cz + r.range(-d / 3, d / 3);
          antennas.push({ p: [ax, baseY + h + ah / 2, az], s: [.22, ah, .22] });
          lamps.push({ p: [ax, baseY + h + ah, az], s: [.55, .55, .55], c: r.pick(['#ff2547', '#19e6ff', '#ffffff']) });
        }
      }
    }
  }
  group.add(instanced(UNIT, buildingMat({ palette, wall, lit, boost }), towers, true));
  if (clutter) {
    group.add(instanced(UNIT, toon('#ffffff', { rim: .2 }), roofs));
    const cyl = new THREE.CylinderGeometry(.5, .5, 1, 10);
    group.add(instanced(cyl, toon('#332a66', { rim: .6 }), caps));
    group.add(instanced(UNIT, toon('#0e0b28'), antennas));
    group.add(instanced(UNIT, neon('#ffffff', 2.4), lamps));
  }

  // vertical blade signs hugging tower faces
  const words = texts?.signs || ['RSA', 'TLS', 'SSH', 'KEYS', '443', 'VAULT', 'HTTPS', 'AES', 'ROOT', 'PKI', 'ECDSA', 'HASH', 'SUDO', 'PGP'];
  const signMats = words.map((w, i) => screen(signTexture(w, NEONS[i % NEONS.length], { vertical: true }), { intensity: 1.35, scan: .15 }));
  const plane = new THREE.PlaneGeometry(1, 1);
  const tall = list.slice().sort((a, b) => b.h - a.h);
  for (let i = 0; i < signs && tall.length; i++) {
    const t = tall[Math.floor(r() * tall.length)];
    const face = r.int(0, 3);
    const wid = r.range(2.4, 4.6), hei = wid * r.range(3.2, 5);
    const m = new THREE.Mesh(plane, signMats[r.int(0, signMats.length - 1)]);
    m.scale.set(wid, hei, 1);
    const y = t.top - r.range(hei * .6, Math.min(90, t.h * .7));
    const e = .35;
    if (face === 0) m.position.set(t.x + r.range(-t.w / 2.6, t.w / 2.6), y, t.z + t.d / 2 + e);
    else if (face === 1) { m.position.set(t.x + r.range(-t.w / 2.6, t.w / 2.6), y, t.z - t.d / 2 - e); m.rotation.y = Math.PI; }
    else if (face === 2) { m.position.set(t.x + t.w / 2 + e, y, t.z + r.range(-t.d / 2.6, t.d / 2.6)); m.rotation.y = Math.PI / 2; }
    else { m.position.set(t.x - t.w / 2 - e, y, t.z + r.range(-t.d / 2.6, t.d / 2.6)); m.rotation.y = -Math.PI / 2; }
    group.add(m);
  }
  const boards = texts?.boards || ['ENCRYPTED', 'TRUST NO KEY', 'ZERO DAY', 'PATCH NOW', '2048-BIT', 'ACCESS', 'FIREWALL', 'p × q = N'];
  const boardMats = boards.map((w, i) => screen(signTexture(w, NEONS[(i + 1) % NEONS.length], { vertical: false, fill: i % 2 === 0 }), { intensity: 1.2 }));
  const bbs = [];
  for (let i = 0; i < billboards && tall.length; i++) {
    const t = tall[Math.floor(r() * Math.min(tall.length, 80))];
    const face = r.int(0, 3);
    const wid = Math.min(face < 2 ? t.w : t.d, r.range(12, 22)), hei = wid * r.range(.42, .62);
    const m = new THREE.Mesh(plane, boardMats[i % boardMats.length]);
    m.scale.set(wid, hei, 1);
    const y = t.top - r.range(hei, 55);
    if (face === 0) m.position.set(t.x, y, t.z + t.d / 2 + .5);
    else if (face === 1) { m.position.set(t.x, y, t.z - t.d / 2 - .5); m.rotation.y = Math.PI; }
    else if (face === 2) { m.position.set(t.x + t.w / 2 + .5, y, t.z); m.rotation.y = Math.PI / 2; }
    else { m.position.set(t.x - t.w / 2 - .5, y, t.z); m.rotation.y = -Math.PI / 2; }
    group.add(m); bbs.push(m);
  }

  // street level: glowing road grid and light-trail traffic
  const cars = [];
  let carMesh = null;
  if (traffic) {
    const roads = [];
    for (let x = -half - cell / 2; x <= half + cell; x += cell) {
      roads.push({ p: [x, baseY + .2, 0], s: [3.4, .1, half * 2.4], c: '#123a8c' });
      roads.push({ p: [0, baseY + .1, x], s: [half * 2.4, .1, 3.4], c: '#1b2a72' });
      for (let k = 0; k < 16; k++) {
        const along = r() < .5;
        cars.push({
          along, lane: x + (r() < .5 ? -.8 : .8), off: r.range(-half, half), speed: r.range(25, 80) * r.sign(),
          len: r.range(3, 14), c: r.pick(['#ff2547', '#ffd23c', '#ffffff', '#19e6ff', '#ff2bb0']),
        });
      }
    }
    group.add(instanced(UNIT, neon('#ffffff', .7), roads));
    carMesh = instanced(UNIT, neon('#ffffff', 2.2), cars.map(c => ({ p: [0, 0, 0], s: [1, 1, 1], c: c.c })));
    group.add(carMesh);
  }

  group.userData = {
    list, boards: bbs, boardMats,
    update(t) {
      if (!carMesh) return;
      cars.forEach((c, i) => {
        let u = ((c.off + c.speed * t + half) % (half * 2) + half * 2) % (half * 2) - half;
        if (c.along) { vp.set(c.lane, baseY + 1, u); vs.set(.55, .35, c.len); }
        else { vp.set(u, baseY + 1, c.lane); vs.set(c.len, .35, .55); }
        carMesh.setMatrixAt(i, m4.compose(vp, q.identity(), vs));
      });
      carMesh.instanceMatrix.needsUpdate = true;
    },
  };
  return group;
}

// Drifting motes, rain glints, data sparks inside a box volume.
export function motes(count, box, colors, size = .6, seed = 3, o = {}) {
  const r = rng(seed);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sz = new Float32Array(count), base = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const p = [r.range(-box[0], box[0]), r.range(-box[1], box[1]), r.range(-box[2], box[2])];
    base.set([...p, r() * TAU], i * 4);
    pos.set(p, i * 3);
    const c = new THREE.Color(r.pick(colors));
    col.set([c.r, c.g, c.b], i * 3);
    sz[i] = r.range(.25, 1) ** 2 * 1.4 + .15;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const pts = new THREE.Points(g, pointsMat(size, o));
  pts.frustumCulled = false;
  pts.userData.update = (t, vel = [0, 1.2, 0], sway = .8) => {
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        let v = base[i * 4 + k] + vel[k] * t * (.5 + sz[i]) + Math.sin(t * 1.3 + base[i * 4 + 3] + k * 2) * sway;
        const b = box[k];
        v = ((v + b) % (2 * b) + 2 * b) % (2 * b) - b;
        pos[i * 3 + k] = v;
      }
    }
    g.attributes.position.needsUpdate = true;
  };
  return pts;
}

export function glowSprite(color, size, intensity = 1, shape = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow(color, intensity, { shape }));
  m.scale.setScalar(size);
  return m;
}
