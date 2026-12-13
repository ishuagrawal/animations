// Instancing and particle helpers shared by the sets.
import * as THREE from 'three';
import { glow, pointsMat } from '../gfx/materials.js';
import { rng, TAU } from '../core/util.js';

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
