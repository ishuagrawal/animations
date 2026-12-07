// The thief: a long serpent of engraved cipher blocks, with key-tooth spines and a lantern jaw.
// It is posed along a path by arc length, so any frame can be rendered on its own.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { numberStone } from './art.js';
import { instanced } from './city.js';
import { custom, glow, neon, toon } from '../gfx/materials.js';
import { clamp, rng, smooth, TAU } from '../core/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// A smooth route through points, addressed by distance travelled (extends straight past both ends).
export function route(points, tension = .5) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p)), false, 'catmullrom', tension);
  curve.arcLengthDivisions = 800;
  const len = curve.getLength();
  const t0 = curve.getTangentAt(0), t1 = curve.getTangentAt(1);
  return {
    len,
    at(s, out = V()) {
      if (s <= 0) return curve.getPointAt(0, out).addScaledVector(t0, s);
      if (s >= len) return curve.getPointAt(1, out).addScaledVector(t1, s - len);
      return curve.getPointAt(s / len, out);
    },
  };
}

// A coil wound up around a tower. s = 0 at the bottom; radius, pitch and centre are fixed.
export function helix(o = {}) {
  const { cx = 0, cz = 0, y0 = 0, rx = 34, rz = 22, pitch = 26, phase = 0, dir = 1 } = o;
  const turn = TAU * Math.sqrt((rx * rx + rz * rz) / 2);
  const len = Math.hypot(turn, pitch);
  return {
    len,
    at(s, out = V()) {
      const k = s / len, a = phase + dir * k * TAU;
      return out.set(cx + Math.sin(a) * rx, y0 + k * pitch, cz + Math.cos(a) * rz);
    },
  };
}

let stone = null;
function skinMat() {
  stone ||= numberStone({ base: '#1c0a34', glyph: '#8a1c62', hot: '#ff5a72', seed: 6174, cell: 74, w: 1024, h: 1024 });
  const m = custom(/* glsl */`
    uniform sampler2D uMap; uniform float uCharge;
    void main() {
      vec3 N = normalize(vN);
      vec2 uv = abs(vLN.x) > .5 ? vL.zy : abs(vLN.y) > .5 ? vL.xz : vL.xy;
      uv = uv * .42 + vTint.rg;
      vec3 base = texture(uMap, fract(uv)).rgb;
      vec3 c = shadeToon(base, N, vW, .9, 1.0);
      float hot = smoothstep(.3, .75, base.r);
      c += base * hot * (.9 + .7 * sin(uTime * 6.0 + vTint.b * 40.0)) * uCharge;
      // pale belly plates
      float belly = smoothstep(-.25, -.42, vL.y) * step(abs(vLN.y), .7) + step(vLN.y, -.7);
      c = mix(c, vec3(.34, .12, .42) * (.8 + .3 * step(.5, fract(vL.z * 3.2))), clamp(belly, 0.0, 1.0) * .8);
      oColor = vec4(fogged(c, vW, .45), 1.0);
      writeND(vW, N);
    }`, { uMap: { value: stone }, uCharge: { value: 1 } });
  m.userData.keepTextures = true;
  return m;
}

function head(size, skin) {
  const g = new THREE.Group();
  const add = (geo, mat, p, r = null, s = null, to = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(p[0] * size, p[1] * size, p[2] * size);
    if (r) m.rotation.set(...r);
    if (s) m.scale.set(...s);
    to.add(m);
    return m;
  };
  const box = (w, h, d, r = .12) => new RoundedBoxGeometry(w * size, h * size, d * size, 2, r * size);
  const bone = toon('#f2e6ff', { mask: 1, emissive: '#3a2048', rim: .4 });
  const dark = toon('#26104c', { mask: 1, emissive: '#0c0420', rim: 1.1 });
  const trim = neon('#ff1f4f', 2.1, { mask: 1, fog: .3 });
  add(box(1.35, .9, 1.2, .2), skin, [0, .05, 0]);                       // skull
  add(box(1.12, .46, 1.15, .14), skin, [0, .08, .98]);                  // snout
  add(box(.8, .2, .5, .08), dark, [0, .34, 1.22]);
  add(box(1.5, .22, .5, .08), dark, [0, .52, .3], [.22, 0, 0]);         // brow
  for (const s of [-1, 1]) {
    add(box(.16, .12, .1, .03), trim, [s * .3, .26, 1.57]);             // nostrils
    const eye = add(new THREE.PlaneGeometry(.5 * size, .2 * size), neon('#ffd23c', 2.6, { mask: 1, side: THREE.DoubleSide }), [s * .69, .28, .46], [0, s * Math.PI / 2, 0]);
    eye.rotation.set(0, s * 1.15, s * .34);
    const pupil = add(new THREE.PlaneGeometry(.07 * size, .2 * size), neon('#2a0010', 1, { mask: 1, side: THREE.DoubleSide }), [s * .71, .28, .49]);
    pupil.rotation.copy(eye.rotation);
    add(new THREE.PlaneGeometry(1.4 * size, 1.0 * size), glow('#ff2a4a', .8, { keep: 1 }), [s * .74, .28, .52], [0, s * 1.2, 0]);
    add(new THREE.ConeGeometry(.17 * size, 1.5 * size, 5), dark, [s * .5, .8, -.5], [-1.05, 0, -s * .35]);   // horns
    add(new THREE.ConeGeometry(.07 * size, .5 * size, 5), trim, [s * .73, 1.05, -1.1], [-1.05, 0, -s * .35]);
    for (let k = 0; k < 4; k++) add(new THREE.ConeGeometry(.085 * size, .3 * size, 4), bone, [s * (.47 - k * .015), -.24, .6 + k * .27], [Math.PI, 0, 0]);
    // whiskers streaming back
    const pts = [[s * .5, 0, 1.45], [s * 1.2, .15, .9], [s * 1.5, .5, -.1], [s * 1.35, .55, -1.2]].map(p => V(p[0] * size, p[1] * size, p[2] * size));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .045 * size, 5), trim));
  }
  for (let i = 0; i < 4; i++) add(box(.14, .5 - i * .07, .22, .03), dark, [0, .74 - i * .04, .5 - i * .38]);  // key-tooth crest
  const jaw = new THREE.Group();
  jaw.position.set(0, -.28 * size, .12 * size);
  g.add(jaw);
  add(box(.98, .24, 1.5, .1), dark, [0, -.14, .72], null, null, jaw);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) add(new THREE.ConeGeometry(.07 * size, .26 * size, 4), bone, [s * .4, .08, .5 + k * .27], null, null, jaw);
  add(new THREE.ConeGeometry(.12 * size, .36 * size, 4), bone, [0, .1, 1.4], null, null, jaw);
  const throat = add(new THREE.PlaneGeometry(1.9 * size, 1.5 * size), glow('#ff1f6a', 1.1, { keep: 1 }), [0, -.24, .8]);
  return { g, jaw, throat };
}

export function wyrm(o = {}) {
  const { n = 44, size = 9, gap = .66, seed = 13 } = o;
  const group = new THREE.Group();
  const r = rng(seed);
  const skin = skinMat();
  const sizes = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    return size * (i < 4 ? .76 + i * .06 : 1 - Math.pow(u, 1.7) * .74);
  });
  const offsets = [];
  let acc = size * .95;
  for (let i = 0; i < n; i++) { offsets.push(acc); acc += sizes[i] * gap; }
  const length = acc;
  const blank = () => Array.from({ length: n }, () => ({ p: [0, -9999, 0], s: [0, 0, 0] }));

  const body = instanced(new RoundedBoxGeometry(1, 1, 1, 2, .18), skin, blank());
  for (let i = 0; i < n; i++) body.setColorAt(i, new THREE.Color(r(), r(), r()));
  const collar = instanced(new THREE.BoxGeometry(1, 1, 1), neon('#ff1f4f', 1.7, { mask: 1, fog: .35 }), blank());
  const spine = instanced(new THREE.BoxGeometry(1, 1, 1), toon('#2c1258', { mask: 1, emissive: '#10062a', rim: 1.2 }), blank());
  const tip = instanced(new THREE.BoxGeometry(1, 1, 1), neon('#ff5a8a', 1.9, { mask: 1, fog: .35 }), blank());
  group.add(body, collar, spine, tip);
  const H = head(size, skin);
  group.add(H.g);

  // the digits it falls apart into
  const M = 900;
  const shard = Array.from({ length: M }, (_, k) => ({
    i: k % n, off: V(r.range(-.5, .5), r.range(-.5, .5), r.range(-.5, .5)),
    vel: V(r.range(-1, 1), r.range(-.5, 1.4), r.range(-1, 1)).normalize().multiplyScalar(r.range(10, 70)),
    s: r.range(.5, 1.9), spin: V(r.range(-6, 6), r.range(-6, 6), r.range(-6, 6)), c: r.pick(['#ff2a50', '#ff6ac8', '#ffd0a0', '#ffffff', '#c89aff']),
  }));
  const dust = instanced(new THREE.BoxGeometry(1, 1, .3), neon('#ffffff', 1.8, { mask: 1, fog: .2 }), shard.map(s => ({ p: [0, -9999, 0], s: [0, 0, 0], c: s.c })));
  group.add(dust);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), e = new THREE.Euler();
  const p = V(), a = V(), b = V(), fw = V(), side = V(), up = V(), pos = V(), scl = V(), basis = new THREE.Matrix4();
  const where = Array.from({ length: n }, () => V());
  const frames = Array.from({ length: n }, () => new THREE.Quaternion());

  const frameAt = (path, s, t, wave, ramp, out, rot) => {
    path.at(s, out);
    path.at(s + 2, a); path.at(s - 2, b);
    fw.subVectors(a, b).normalize();
    side.crossVectors(UP, fw);
    if (side.lengthSq() < .02) side.set(1, 0, 0);
    side.normalize();
    up.crossVectors(fw, side).normalize();
    out.addScaledVector(side, Math.sin(s * .075 - t * 5.4) * wave * ramp).addScaledVector(up, Math.cos(s * .052 - t * 4.1) * wave * .5 * ramp);
    rot.setFromRotationMatrix(basis.makeBasis(side, up, fw));
  };

  group.userData = {
    length, n, skin,
    head: V(), tail: V(), tailDir: V(0, 0, 1), where, offsets, sizes,
    // where a cage of radius R sits in the tip of the tail
    grip(R) { return group.userData.tail.clone().addScaledVector(group.userData.tailDir, R * .95); },
    // headS: how far along the path the nose is
    update(path, headS, t, opt = {}) {
      const { wave = 2, open = .3, burst = 0, charge = 1, aim = null, glare = 1, reach = null } = opt;
      skin.uniforms.uCharge.value = charge;
      for (let i = 0; i < n; i++) {
        const s = headS - offsets[i];
        frameAt(path, s, t, wave, smooth(0, 7, i), p, frames[i]);
        // bend the last stretch of tail toward something it wants
        if (reach && i >= n - reach.n) p.lerp(reach.to, reach.w * Math.pow((i - n + reach.n + 1) / reach.n, 1.3));
        where[i].copy(p);
        const sz = sizes[i];
        // a chain breaks from the head down
        const age = Math.max(0, burst - i * .018);
        const live = burst > 0 ? clamp(1 - age * 3.2) : 1;
        const sc = sz * live;
        q.copy(frames[i]);
        body.setMatrixAt(i, m4.compose(p, q, scl.set(sc * 1.02, sc * .94, sc * .8)));
        pos.set(0, 0, -sz * .36).applyQuaternion(q).add(p);
        collar.setMatrixAt(i, m4.compose(pos, q, scl.set(sc * 1.08, sc, sc * .09)));
        const tall = (i % 5 === 2 ? 1.0 : .46) * sc;
        pos.set(0, sz * .45 + tall * .4, 0).applyQuaternion(q).add(p);
        qs.setFromEuler(e.set(-.55, 0, 0)).premultiply(q);
        spine.setMatrixAt(i, m4.compose(pos, qs, scl.set(sc * .13, tall, sc * .3)));
        pos.set(0, sz * .45 + tall * .86, -tall * .28).applyQuaternion(q).add(p);
        tip.setMatrixAt(i, m4.compose(pos, qs, scl.set(sc * .15, sc * .1, sc * .22)));
      }
      body.instanceMatrix.needsUpdate = collar.instanceMatrix.needsUpdate = spine.instanceMatrix.needsUpdate = tip.instanceMatrix.needsUpdate = true;

      frameAt(path, headS - size * .2, t, wave, 0, p, q);
      H.g.position.copy(p);
      if (aim) {
        fw.subVectors(aim, p).normalize();
        side.crossVectors(UP, fw).normalize();
        up.crossVectors(fw, side);
        q.setFromRotationMatrix(basis.makeBasis(side, up, fw));
      }
      H.g.quaternion.copy(q);
      H.g.scale.setScalar(burst > 0 ? clamp(1 - burst * 2.4) : 1);
      H.jaw.rotation.x = open * .85;
      H.throat.material.uniforms.uFade.value = clamp(open * 1.3) * glare;
      group.userData.head.copy(p);
      group.userData.tail.copy(where[n - 1]);
      group.userData.tailDir.subVectors(where[n - 1], where[n - 6]).normalize();

      for (let k = 0; k < M; k++) {
        const s = shard[k];
        const age = burst - s.i * .018;
        if (age <= 0) { dust.setMatrixAt(k, m4.makeScale(0, 0, 0)); continue; }
        const drag = 1 - Math.exp(-age * 2.2);
        pos.copy(s.off).multiplyScalar(sizes[s.i]).add(where[s.i]).addScaledVector(s.vel, drag).add(V(0, -age * age * 3, 0));
        qs.setFromEuler(e.set(s.spin.x * age, s.spin.y * age, s.spin.z * age));
        dust.setMatrixAt(k, m4.compose(pos, qs, scl.setScalar(s.s * clamp(1.6 - age * .55))));
      }
      dust.instanceMatrix.needsUpdate = true;
    },
  };
  return group;
}
