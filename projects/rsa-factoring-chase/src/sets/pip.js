// Pip, the little star who keeps the city lit - and the things made to hold and free it:
// the thief's cage, the two-keyhole lock and the two keys.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { labelTexture } from './art.js';
import { custom, glow, neon, pointsMat, screen, toon } from '../gfx/materials.js';
import { clamp, lerp, rng, TAU } from '../core/util.js';
import { FONT } from '../gfx/overlay.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function starShape(R, r, n = 5) {
  const s = new THREE.Shape();
  const pt = (i, rad) => [Math.sin(i / (n * 2) * TAU) * rad, Math.cos(i / (n * 2) * TAU) * rad];
  s.moveTo(...pt(-.35, R * .9));
  for (let i = 0; i < n * 2; i += 2) {
    s.quadraticCurveTo(...pt(i, R * 1.07), ...pt(i + .35, R * .9));     // rounded tip
    s.lineTo(...pt(i + 1, r));
    s.lineTo(...pt(i + 1.65, R * .9));
  }
  return s;
}

export class Pip {
  constructor(o = {}) {
    const { size = 2.4 } = o;
    this.size = size;
    this.root = new THREE.Group();
    this.body = new THREE.Group(); this.root.add(this.body);
    this.skin = toon('#ffd23c', { unique: true, mask: 1, emissive: '#5a3400', rim: .5, dots: .5 });
    const geo = new THREE.ExtrudeGeometry(starShape(size, size * .56), { depth: size * .36, bevelEnabled: true, bevelThickness: size * .22, bevelSize: size * .16, bevelSegments: 3, curveSegments: 6 });
    geo.translate(0, 0, -size * .18);
    this.body.add(new THREE.Mesh(geo, this.skin));
    const ink = toon('#1a0a10', { mask: 1, rim: 0 }), shine = neon('#ffffff', 2.2, { mask: 1 });
    const face = size * .43;
    const add = (grp, geo2, mat, p, s = null) => { const m = new THREE.Mesh(geo2, mat); m.position.set(...p); if (s) m.scale.set(...s); grp.add(m); return m; };
    this.looks = { open: new THREE.Group(), happy: new THREE.Group(), sad: new THREE.Group() };
    for (const s of [-1, 1]) {
      add(this.looks.open, new THREE.SphereGeometry(size * .13, 12, 10), ink, [s * size * .26, size * .06, face], [1, 1.45, .5]);
      add(this.looks.open, new THREE.SphereGeometry(size * .045, 8, 6), shine, [s * size * .26 + size * .04, size * .13, face + size * .08]);
      const arc = add(this.looks.happy, new THREE.TorusGeometry(size * .13, size * .04, 6, 14, Math.PI), ink, [s * size * .27, size * .03, face + size * .04]);
      arc.rotation.z = 0;
      const sad = add(this.looks.sad, new THREE.BoxGeometry(size * .27, size * .06, size * .06), ink, [s * size * .27, size * .04, face + size * .06]);
      sad.rotation.z = -s * .35;
      add(this.body, new THREE.CircleGeometry(size * .11, 14), neon('#ff6a7a', 1.05, { mask: 1 }), [s * size * .46, -size * .13, face + size * .03], [1.3, .8, 1]);
    }
    this.body.add(this.looks.open, this.looks.happy, this.looks.sad);
    add(this.body, new THREE.TorusGeometry(size * .09, size * .035, 6, 12, Math.PI), ink, [0, -size * .15, face + size * .04]).rotation.z = Math.PI;
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow('#ffa020', .42, { keep: 1 }));
    this.core = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow('#ffd060', .16, { keep: 1 }));
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow('#ffc850', .5, { keep: 1, shape: 1 }));
    this.rays2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow('#ffc850', .34, { keep: 1, shape: 1 }));
    this.halo.position.z = -size * .6; this.core.position.z = -size * .5;
    this.lights = new THREE.Group();
    this.lights.add(this.halo, this.core, this.rays, this.rays2);
    this.root.add(this.lights);
    this.set(1);
    this.face('open');
  }

  addTo(parent) { parent.add(this.root); return this; }

  face(k) { for (const [n, g] of Object.entries(this.looks)) g.visible = n === k; return this; }

  // 1 = full shine, 0 = nearly out
  set(lum) {
    this.lum = lum;
    this.skin.uniforms.uColor.value.set('#b0a488').lerp(new THREE.Color('#ffd23c'), clamp(lum));
    this.skin.uniforms.uEmit.value.set('#201808').lerp(new THREE.Color('#5a3400'), clamp(lum));
    return this;
  }

  // call after placing: halo faces the camera and flickers
  update(camera, t, o = {}) {
    const { halo = 1, rays = 1 } = o;
    const s = this.size, lum = this.lum;
    this.root.updateMatrixWorld(true);
    const inv = this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.lights.quaternion.copy(inv.multiply(camera.quaternion));
    const flick = 1 + Math.sin(t * 9) * .05 + Math.sin(t * 23) * .03;
    this.halo.scale.setScalar(s * 8.5 * flick * (.4 + lum * .6));
    this.core.scale.setScalar(s * 4.2 * flick);
    this.rays.scale.set(s * 11 * flick, s * .55, 1); this.rays2.scale.set(s * 7 * flick, s * .4, 1);
    this.rays.rotation.z = t * .35; this.rays2.rotation.z = t * .35 + Math.PI / 2;
    this.halo.material.uniforms.uFade.value = halo * lum;
    this.core.material.uniforms.uFade.value = halo * lum;
    this.rays.material.uniforms.uFade.value = this.rays2.material.uniforms.uFade.value = rays * lum * lum;
  }
}

// Sparkles shed along a path given as a function of time.
export function sparkTrail(count = 80, color = '#ffd878', seed = 5) {
  const r = rng(seed);
  const items = Array.from({ length: count }, (_, i) => ({ age: i / count, off: V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)), ph: r() * 9 }));
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sz = new Float32Array(count);
  const c = new THREE.Color(color), w = new THREE.Color('#ffffff');
  items.forEach((_, i) => col.set((i % 3 ? c : w).toArray(), i * 3));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const pts = new THREE.Points(g, pointsMat(1, { intensity: 1.8 }));
  pts.frustumCulled = false;
  pts.userData.update = (at, t, o = {}) => {
    const { life = .7, size = 1, spread = 1.5, from = -1e9 } = o;
    items.forEach((it, i) => {
      const age = ((it.age + t / life) % 1) * life;
      const born = t - age;
      if (born < from) { sz[i] = 0; return; }
      const p = at(born);
      pos.set([p.x + it.off.x * age * spread * 3, p.y + it.off.y * age * spread * 3 - age * age * 2, p.z + it.off.z * age * spread * 3], i * 3);
      sz[i] = size * (1 - age / life) * (.5 + .5 * Math.abs(Math.sin(it.ph + t * 14)));
    });
    g.attributes.position.needsUpdate = g.attributes.aSize.needsUpdate = true;
  };
  return pts;
}

// A round cage of cipher bars, held in the thief's tail.
export function cage(R = 5) {
  const g = new THREE.Group();
  const bar = toon('#34104e', { mask: 1, emissive: '#16042a', rim: 1.2 });
  const hot = neon('#ff1f4f', 2.0, { mask: 1, fog: .3 });
  const bars = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI;
    const t1 = new THREE.Mesh(new THREE.TorusGeometry(R, R * .06, 6, 48), bar); t1.rotation.y = a; bars.add(t1);
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(R * 1.01, R * .014, 5, 48), hot); t2.rotation.y = a; bars.add(t2);
  }
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(R * .28, R * .36, R * .24, 8), bar); cap.position.y = s * R * .98; bars.add(cap);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R * .36, R * .035, 5, 24), hot); rim.position.y = s * R * .9; rim.rotation.x = Math.PI / 2; bars.add(rim);
  }
  g.add(bars);
  g.userData = { bars };
  return g;
}

// ---------------------------------------------------------------- the lock: one half per half of the monolith
export const KEYHOLE = { x: 8.6, y: 17 };       // from the monolith's foot
export const STAR_Y = 36;

export function lockHalf(side) {
  const g = new THREE.Group();                  // origin on the seam, at the monolith's foot
  const R = 18, cy = KEYHOLE.y + 4;
  const start = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  const plate = toon('#2a1058', { rim: .8, emissive: '#0c0426' });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 48, start, Math.PI), plate);
  disc.position.set(0, cy, 0); g.add(disc);
  const ring = (r, tube, mat, z = .4) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 64, Math.PI), mat); m.position.set(0, cy, z); m.rotation.z = start; g.add(m); return m; };
  const edge = neon('#ff2a6a', 1.8, { fog: .2 });
  ring(R, .8, toon('#5a2a90', { rim: 1.2, emissive: '#160a30' }), .3);
  ring(R + 1.3, .22, edge);
  ring(R * .8, .16, neon('#c89aff', 1.4, { fog: .2 }));
  for (let i = 1; i < 12; i++) {
    const a = start + i / 12 * Math.PI;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(i % 3 ? 1.2 : 2.4, .34, .4), edge);
    tick.position.set(Math.cos(a) * R * .9, cy + Math.sin(a) * R * .9, .5); tick.rotation.z = a; g.add(tick);
  }
  // the keyhole itself
  const hole = new THREE.Group();
  hole.position.set(side * KEYHOLE.x, KEYHOLE.y, 1);
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.8, 1.2, 24), toon('#4a2284', { rim: 1.2, emissive: '#120830' }));
  boss.rotation.x = Math.PI / 2; hole.add(boss);
  const glowMat = neon('#ff1f4f', 2.2, { mask: 1, fog: .1 });
  const rimT = new THREE.Mesh(new THREE.TorusGeometry(5.2, .3, 8, 48), glowMat); rimT.position.z = .7; hole.add(rimT);
  const shape = new THREE.Shape();
  shape.absarc(0, 1.1, 1.7, -Math.PI / 2 + .6, Math.PI * 1.5 - .6, false);
  shape.lineTo(-1.5, -3.2); shape.lineTo(1.5, -3.2);
  const void_ = new THREE.Mesh(new THREE.ShapeGeometry(shape), neon('#05010c', 1, { mask: 1, fog: 0 })); void_.position.z = .9; hole.add(void_);
  const lip = new THREE.Mesh(new THREE.ShapeGeometry(shape), glowMat); lip.position.z = .8; lip.scale.set(1.24, 1.16, 1); hole.add(lip);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), glow('#ff1f4f', .5, { keep: 1 })); halo.position.z = 1.4; hole.add(halo);
  g.add(hole);
  g.userData = {
    hole,
    color(c) { glowMat.uniforms.uColor.value.set(c); halo.material.uniforms.uColor.value.set(c); },
    glow(v) { halo.material.uniforms.uFade.value = v; },
  };
  return g;
}

// a giant "x" that sits between the keyholes
export function times() {
  const g = new THREE.Group();
  const mat = neon('#ffffff', 1.7, { mask: 1, fog: 0 });
  for (const r of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(4.6, .8, .5), mat); m.rotation.z = r * Math.PI / 4; g.add(m); }
  return g;
}

// ---------------------------------------------------------------- the two keys: one for each prime
// Origin at the tip; the shaft runs toward +y, teeth on +x.
export function bigKey(color, letter) {
  const g = new THREE.Group();
  const mat = toon(color, { unique: true, mask: 1, emissive: color === '#19e6ff' ? '#043a46' : '#4a2c00', rim: 1 });
  const lit = neon(color, 1.15, { mask: 1, fog: .1 });
  const add = (geo, m, p, r = null) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); if (r) o.rotation.set(...r); g.add(o); return o; };
  add(new THREE.CylinderGeometry(.55, .55, 8.4, 12), mat, [0, 4.2, 0]);
  add(new THREE.SphereGeometry(.7, 12, 10), mat, [0, .2, 0]);
  add(new RoundedBoxGeometry(2.2, .85, .8, 2, .16), mat, [1.2, 1.0, 0]);
  add(new RoundedBoxGeometry(1.5, .8, .8, 2, .16), mat, [.9, 2.4, 0]);
  for (const y of [4.2, 7.6]) add(new THREE.TorusGeometry(.66, .2, 8, 20), lit, [0, y, 0], [Math.PI / 2, 0, 0]);
  add(new THREE.TorusGeometry(2.5, .6, 12, 36), mat, [0, 11, 0]);
  add(new THREE.TorusGeometry(2.5, .16, 8, 36), lit, [0, 11, .62]);
  const tex = labelTexture(letter, { w: 256, h: 256, face: FONT.heavy, size: 220, color: '#ffffff' });
  const m = screen(tex, { intensity: 1.05, scan: 0, fog: 0, mask: 1, side: THREE.DoubleSide });
  m.fragmentShader = m.fragmentShader.replace('vec2 uv = vUv;', 'vec2 uv = vUv; if (texture(uMap, uv).a < .5) discard;');
  const letterMesh = add(new THREE.PlaneGeometry(3.4, 3.4), m, [0, 11, .2]);
  const halo = add(new THREE.PlaneGeometry(26, 26), glow(color, .2, { keep: 1 }), [0, 6, -1]);
  g.userData = { halo, letter: letterMesh };
  return g;
}
