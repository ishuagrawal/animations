// Prop kit: composite models merged to one geometry each so thousands can be instanced.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { custom, neon, toon } from '../gfx/materials.js';
import { instanced } from './city.js';
import { rng, TAU } from '../core/util.js';

const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return g;
};
const cyl = (r0, r1, h, x = 0, y = 0, z = 0, n = 12, rx = 0, rz = 0) => {
  const g = new THREE.CylinderGeometry(r0, r1, h, n);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};
export const merge = list => mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)), false);

// a beam between two points (for trusses, guy wires, braces)
export function strut(a, b, t = .2) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.BoxGeometry(t, d.length(), t);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
  return g;
}

const cache = new Map();
const once = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k); };

export const props = {
  // New York style timber water tank on a braced frame (about 8 m tall)
  waterTower: () => once('water', () => {
    const l = [cyl(2.1, 2.1, 3.6, 0, 5, 0, 16), new THREE.ConeGeometry(2.35, 1.6, 16).translate(0, 7.6, 0), cyl(.12, .12, 1, 0, 8.8, 0, 6)];
    for (const y of [3.7, 5, 6.3]) l.push(cyl(2.2, 2.2, .14, 0, y, 0, 16));
    for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) l.push(box(.22, 3.3, .22, x, 1.65, z));
    l.push(strut([-1.5, .2, 1.5], [1.5, 3, 1.5], .1), strut([1.5, .2, 1.5], [-1.5, 3, 1.5], .1), strut([-1.5, .2, -1.5], [1.5, 3, -1.5], .1), strut([1.5, .2, -1.5], [-1.5, 3, -1.5], .1));
    l.push(strut([-1.5, .2, -1.5], [-1.5, 3, 1.5], .1), strut([1.5, .2, 1.5], [1.5, 3, -1.5], .1));
    return merge(l);
  }),
  antenna: () => once('antenna', () => {
    const l = [];
    for (const s of [-1, 1]) for (const t of [-1, 1]) l.push(strut([s * .8, 0, t * .8], [s * .12, 14, t * .12], .1));
    for (let y = 1.5; y < 13; y += 2) { const w = .8 - y / 14 * .68; l.push(box(w * 2, .08, .08, 0, y, w), box(w * 2, .08, .08, 0, y, -w), box(.08, .08, w * 2, w, y, 0), box(.08, .08, w * 2, -w, y, 0), strut([-w, y, w], [w, y + 1.6, w], .06)); }
    l.push(cyl(.06, .06, 5, 0, 16, 0, 5), box(1.8, .08, .08, 0, 15, 0), box(1.1, .08, .08, 0, 16.4, 0));
    return merge(l);
  }),
  ac: () => once('ac', () => {
    const l = [box(2.6, 1.3, 1.8, 0, .75, 0), box(2.8, .18, 2, 0, 1.45, 0), box(.2, .2, 1.8, -1, .05, 0), box(.2, .2, 1.8, 1, .05, 0)];
    for (const x of [-.65, .65]) l.push(new THREE.TorusGeometry(.5, .08, 6, 16).rotateX(Math.PI / 2).translate(x, 1.58, 0), box(1, .06, .08, x, 1.56, 0), box(.08, .06, 1, x, 1.56, 0));
    for (let y = .3; y < 1.2; y += .18) l.push(box(2.4, .06, .04, 0, y, .92));
    return merge(l);
  }),
  dish: () => once('dish', () => merge([
    new THREE.SphereGeometry(1.4, 16, 8, 0, TAU, 0, .9).rotateX(Math.PI + .9).translate(0, 2.5, .9),
    cyl(.1, .14, 1.6, 0, .8, 0, 6), strut([0, 1.7, 0], [0, 2.4, 1.6], .07), box(.9, .12, .9, 0, .06, 0),
  ])),
  shed: () => once('shed', () => merge([
    box(3.4, 2.8, 3, 0, 1.4, 0), box(3.8, .22, 3.4, 0, 2.9, 0), box(1.1, 2, .1, -.6, 1, 1.52), box(.5, .5, .1, .9, 1.8, 1.52),
    cyl(.18, .18, 1.2, 1.1, 3.5, -.6, 8), cyl(.28, .28, .18, 1.1, 4.1, -.6, 8),
  ])),
  skylight: () => once('skylight', () => {
    const g = new THREE.ConeGeometry(3.2, 3, 4).rotateY(Math.PI / 4).translate(0, 1.8, 0);
    const l = [g, box(4.8, .4, 4.8, 0, .2, 0)];
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) l.push(strut([x * 2.26, .4, z * 2.26], [0, 3.35, 0], .14));
    return merge(l);
  }),
  vents: () => once('vents', () => merge([
    cyl(.35, .35, 1.4, -.9, .7, 0, 10), new THREE.SphereGeometry(.5, 10, 6, 0, TAU, 0, Math.PI / 2).translate(-.9, 1.4, 0),
    cyl(.28, .28, 2.2, .4, 1.1, .3, 10), cyl(.42, .42, .2, .4, 2.3, .3, 10), box(.8, .5, 1.6, 1.4, .25, -.2), cyl(.2, .2, 1.8, 1.4, .6, .5, 8, Math.PI / 2),
  ])),
  // 10 m of parapet railing
  railing: () => once('railing', () => {
    const l = [box(10, .12, .12, 0, 1.2, 0), box(10, .08, .08, 0, .7, 0)];
    for (let x = -5; x <= 5; x += .83) l.push(box(.09, 1.2, .09, x, .6, 0));
    return merge(l);
  }),
  // stacked cornice ring, unit square: scale by the tower footprint
  cornice: () => once('cornice', () => merge([box(1.06, .5, 1.06, 0, 0, 0), box(1.1, .16, 1.1, 0, .33, 0), box(1.03, .22, 1.03, 0, -.34, 0)])),
  rib: () => once('rib', () => merge([box(1, 1, 1), box(.45, 1, 1.7)])),
  fireEscape: () => once('fire', () => {
    const l = [];
    for (let k = 0; k < 4; k++) {
      const y = k * 3.2;
      l.push(box(4.2, .14, 1.3, 0, y, .65), box(4.2, .07, .07, 0, y + 1, 1.28));
      for (let x = -2.1; x <= 2.1; x += .52) l.push(box(.06, 1, .06, x, y + .5, 1.28));
      const s = k % 2 ? 1 : -1;
      l.push(strut([-1.5 * s, y, .9], [1.5 * s, y + 3.2, .9], .1), strut([-1.5 * s, y, .4], [1.5 * s, y + 3.2, .4], .1));
      for (let i = 1; i < 9; i++) l.push(box(.06, .06, .5, -1.5 * s + 3 * s * i / 9, y + 3.2 * i / 9, .65));
    }
    return merge(l);
  }),
  streetLamp: () => once('lamp', () => merge([cyl(.16, .24, 8, 0, 4, 0, 8), box(2, .16, .16, .9, 8, 0), box(.8, .26, .46, 1.8, 7.9, 0), cyl(.35, .4, .5, 0, .25, 0, 8)])),
};

// Many props from one list of {k, p, ry, s, c}
export function scatter(group, items, mat = null) {
  const by = new Map();
  for (const it of items) { if (!by.has(it.k)) by.set(it.k, []); by.get(it.k).push(it); }
  for (const [k, list] of by) {
    const mesh = instanced(props[k](), mat || toon('#ffffff', { rim: .25 }), list.map(it => ({
      p: it.p, s: Array.isArray(it.s) ? it.s : [it.s || 1, it.s || 1, it.s || 1], r: [0, it.ry || 0, 0], c: it.c || '#2a2660',
    })));
    group.add(mesh);
  }
}

// ---------------------------------------------------------------- tiny people
let crowdTex = null;
function silhouettes() {
  if (crowdTex) return crowdTex;
  const c = document.createElement('canvas'); c.width = 128 * 8; c.height = 256 * 2;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  const r = rng(4);
  for (let i = 0; i < 8; i++) for (let f = 0; f < 2; f++) {
    g.save(); g.translate(i * 128 + 64, f * 256);
    const stride = (f ? 1 : -1) * (i % 3 === 0 ? 4 : 20);
    const head = 20 + r() * 5, wide = 24 + r() * 12;
    g.beginPath(); g.arc(0, 40, head, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-wide, 74); g.quadraticCurveTo(0, 58, wide, 74); g.lineTo(wide * (i === 2 ? 1.5 : .85), 168); g.lineTo(-wide * (i === 2 ? 1.5 : .85), 168); g.closePath(); g.fill();
    g.lineWidth = 17; g.strokeStyle = '#fff'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-10, 160); g.lineTo(-10 - stride, 245); g.moveTo(10, 160); g.lineTo(10 + stride, 245); g.stroke();
    g.lineWidth = 10;
    g.beginPath(); g.moveTo(-wide + 4, 80); g.lineTo(-wide - 6 + stride * .4, 150); g.moveTo(wide - 4, 80); g.lineTo(wide + 6 - stride * .4, 150); g.stroke();
    if (i === 1 || i === 6) { g.beginPath(); g.arc(0, 30, 62, Math.PI, 0); g.fill(); g.fillRect(-3, 26, 6, 70); }
    if (i === 3) g.fillRect(-wide - 16, 84, 20, 56);
    if (i === 4) { g.beginPath(); g.arc(0, 30, 30, Math.PI, 0); g.fill(); g.fillRect(-34, 30, 68, 8); }
    if (i === 5) { g.beginPath(); g.moveTo(-head, 36); g.lineTo(-head - 12, 92); g.lineTo(head + 12, 92); g.lineTo(head, 36); g.fill(); }
    g.restore();
  }
  crowdTex = new THREE.CanvasTexture(c);
  crowdTex.anisotropy = 4;
  return crowdTex;
}

// Billboard crowd: list of {p:[x,y,z], h, speed, dir, c}. Walks along x and wraps within `span`.
export function crowd(list, o = {}) {
  const { span = 80, axis = 'x', rim = '#19e6ff' } = o;
  const geo = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(.5, 1).translate(0, .5, 0);
  geo.index = plane.index;
  geo.setAttribute('position', plane.attributes.position);
  geo.setAttribute('normal', plane.attributes.normal);
  geo.setAttribute('uv', plane.attributes.uv);
  const n = list.length;
  const base = new Float32Array(n * 4), info = new Float32Array(n * 4), tint = new Float32Array(n * 3);
  const r = rng(77);
  list.forEach((p, i) => {
    base.set([p.p[0], p.p[1], p.p[2], p.h || 3.4], i * 4);
    info.set([r.int(0, 7), p.speed ?? r.range(.8, 2.2) * r.sign(), r() * 9, 0], i * 4);
    const col = new THREE.Color(p.c || '#0c0826');
    tint.set([col.r, col.g, col.b], i * 3);
  });
  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 4));
  geo.setAttribute('aWalk', new THREE.InstancedBufferAttribute(info, 4));
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uMap: { value: silhouettes() }, uT: { value: 0 }, uSpan: { value: span }, uAxis: { value: axis === 'x' ? 0 : 1 }, uRim: { value: new THREE.Color(rim) } },
    vertexShader: /* glsl */`
      in vec4 aBase; in vec4 aWalk; in vec3 aTint;
      out vec2 vUv2; out vec3 vTint; out float vDepth;
      uniform float uT, uSpan; uniform int uAxis;
      void main() {
        vec3 p = aBase.xyz;
        float moved = aWalk.y * uT;
        if (uAxis == 0) p.x = mod(p.x + moved + uSpan, uSpan * 2.0) - uSpan;
        else p.z = mod(p.z + moved + uSpan, uSpan * 2.0) - uSpan;
        vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
        float bob = abs(sin(uT * 6.0 * abs(aWalk.y) * .6 + aWalk.z)) * .05;
        vec3 w = p + right * position.x * aBase.w + vec3(0.0, (position.y + bob) * aBase.w, 0.0);
        float frame = mod(floor(uT * 3.2 * abs(aWalk.y) + aWalk.z), 2.0);
        float flip = aWalk.y < 0.0 ? 1.0 - uv.x : uv.x;
        vUv2 = vec2((flip + aWalk.x) / 8.0, (uv.y + (1.0 - frame)) / 2.0);
        vTint = aTint;
        vec4 mv = viewMatrix * vec4(w, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oNormal;
      in vec2 vUv2; in vec3 vTint; in float vDepth;
      uniform sampler2D uMap; uniform vec3 uRim;
      void main() {
        float a = texture(uMap, vUv2).a;
        if (a < .5) discard;
        float edge = 1.0 - texture(uMap, vUv2 + vec2(.0022, .004)).a;
        oColor = vec4(mix(vTint, uRim, edge * .85), 0.0);
        oNormal = vec4(0.0, 0.0, 1.0, vDepth);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.userData.update = t => { mat.uniforms.uT.value = t; };
  return mesh;
}

// ---------------------------------------------------------------- vehicles
export function motorcycle(o = {}) {
  const { body = '#1a1030', accent = '#ff2547', rider = true, light = '#fff0c8' } = o;
  const g = new THREE.Group();                   // points along +x, about 9 long
  const dark = toon('#0e0a1e', { rim: .9, mask: 1 }), paint = toon(body, { rim: 1, mask: 1 }), steel = toon('#4a4c80', { rim: .8, mask: 1 });
  const wheels = [-3, 3].map((x, i) => {
    const w = new THREE.Group(); w.position.set(x, 1.55, 0); g.add(w);
    w.add(new THREE.Mesh(new THREE.TorusGeometry(1.25, .34, 12, 32), dark));
    w.add(new THREE.Mesh(new THREE.TorusGeometry(.9, .1, 6, 32), neon(accent, 1.7, { mask: 1 })));
    for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, .1, .12), steel); s.rotation.z = k * Math.PI / 6; w.add(s); }
    w.add(new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .7, 12).rotateX(Math.PI / 2), steel));
    return w;
  });
  const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const slab = (pts, depth, mat, z = 0) => {
    const geo = new THREE.ExtrudeGeometry(shape(pts), { depth, bevelEnabled: true, bevelSize: .14, bevelThickness: .14, bevelSegments: 2 });
    geo.translate(0, 0, -depth / 2 + z);
    const m = new THREE.Mesh(geo, mat); g.add(m); return m;
  };
  slab([[-3.8, 2.9], [-1.6, 3.35], [.2, 3.2], [1.2, 3.9], [2.7, 3.7], [4, 2.8], [3.2, 2.35], [2, 2.5], [1.4, 1.3], [-1, 1.15], [-1.8, 2.2], [-3.4, 2.4]], .95, paint);
  slab([[-1, 1.3], [1.2, 1.4], [.9, .75], [-.8, .7]], .8, steel);
  slab([[2.5, 3.75], [3.4, 4.5], [3.75, 3.3]], .5, toon('#3a5aa8', { rim: 1.2, mask: 1 }));
  for (const z of [-.62, .62]) {
    g.add(new THREE.Mesh(strut([2.2, 3.4, z * .7], [3, 1.55, z], .2), steel));
    g.add(new THREE.Mesh(strut([-1.4, 1.9, z * .7], [-3, 1.55, z], .22), steel));
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, 3.2, 10), steel); pipe.rotation.z = 1.43; pipe.position.set(-2.2, 1.25, z); g.add(pipe);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.6, .09, .06), neon(accent, 2.2, { mask: 1 })); trim.position.set(.1, 2.55, z * .95); trim.rotation.z = .06; g.add(trim);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 8), neon(light, 3, { mask: 1 })); head.position.set(3.95, 2.75, 0); g.add(head);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.2, .26, .9), neon('#ff1f3c', 3, { mask: 1 })); tail.position.set(-3.95, 2.75, 0); g.add(tail);
  if (rider) {
    const suit = toon('#150c2c', { rim: 1.2, mask: 1 });
    const part = (geo, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, suit); m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m; };
    part(new THREE.CapsuleGeometry(.68, 1.7, 6, 12), -.45, 4.45, 0, -.72);
    part(new THREE.SphereGeometry(.68, 16, 12), .62, 5.65, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(.5, .22, 1.1), neon('#19e6ff', 2.2, { mask: 1 })); visor.position.set(1.05, 5.65, 0); g.add(visor);
    for (const z of [-.55, .55]) {
      g.add(new THREE.Mesh(strut([.2, 4.9, z], [2, 3.8, z], .34), suit));
      g.add(new THREE.Mesh(strut([-1.2, 3.55, z], [.3, 2.8, z * 1.5], .5), suit));
      g.add(new THREE.Mesh(strut([.3, 2.8, z * 1.5], [-.3, 1.4, z * 1.4], .38), suit));
    }
  }
  g.userData = { spin(a) { wheels.forEach(w => { w.rotation.z = -a; }); } };
  return g;
}

// Streams of flying traffic: lanes are [from, to, count, speed, color, length]
export function traffic(lanes, seed = 8) {
  const r = rng(seed);
  const cars = [];
  for (const [from, to, count, speed, color, len = 3] of lanes) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    for (let i = 0; i < count; i++) cars.push({ a, b, u: r(), v: speed * r.range(.7, 1.3) / a.distanceTo(b), color, len: len * r.range(.6, 1.6), off: new THREE.Vector3(r.range(-2, 2), r.range(-1.5, 1.5), r.range(-2, 2)) });
  }
  const mesh = instanced(new THREE.BoxGeometry(1, 1, 1), neon('#ffffff', 2.1, { fog: .5 }), cars.map(c => ({ p: [0, 0, 0], s: [1, 1, 1], c: c.color })));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), x = new THREE.Vector3(1, 0, 0);
  mesh.userData.update = t => {
    cars.forEach((c, i) => {
      const u = ((c.u + c.v * t) % 1 + 1) % 1;
      p.lerpVectors(c.a, c.b, u).add(c.off);
      q.setFromUnitVectors(x, c.b.clone().sub(c.a).normalize());
      s.set(c.len, .28, .28);
      mesh.setMatrixAt(i, m4.compose(p, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// Sagging cables, optionally strung with lanterns.
export function cables(spans, o = {}) {
  const { color = '#0a0724', radius = .09, lanterns = 0, lanternColors = ['#ffb23c', '#ff2bb0', '#19e6ff'], seed = 3 } = o;
  const g = new THREE.Group();
  const r = rng(seed);
  const mat = toon(color, { rim: .3 });
  const lamps = [];
  for (const [a, b, sag] of spans) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const mid = va.clone().add(vb).multiplyScalar(.5); mid.y -= sag * 2;
    const curve = new THREE.QuadraticBezierCurve3(va, mid, vb);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 5, false), mat));
    for (let i = 1; i <= lanterns; i++) {
      const p = curve.getPoint(i / (lanterns + 1));
      lamps.push({ p: [p.x, p.y - .6, p.z], s: [.5, .75, .5], c: r.pick(lanternColors) });
    }
  }
  if (lamps.length) g.add(instanced(new THREE.SphereGeometry(1, 8, 6), neon('#ffffff', 2.2), lamps));
  return g;
}

// Soft haze and steam cards that sit between depth layers.
export function haze(o = {}) {
  const { color = '#3a4ad0', w = 200, h = 60, p = [0, 0, 0], density = .6, scale = 3, speed = .02, seed = 0 } = o;
  const mat = custom(/* glsl */`
    uniform vec3 uColor; uniform float uDen, uScale, uSpeed, uSeed;
    void main() {
      vec2 q = vUv * vec2(uScale * 2.0, uScale) + vec2(uTime * uSpeed + uSeed, 0.0);
      float n = vnoise(q) * .55 + vnoise(q * 2.3 + 5.0) * .3 + vnoise(q * 5.1) * .15;
      float edge = smoothstep(0.0, .35, vUv.y) * (1.0 - smoothstep(.45, 1.0, vUv.y)) * smoothstep(0.0, .15, vUv.x) * (1.0 - smoothstep(.85, 1.0, vUv.x));
      float a = clamp(smoothstep(.28, .78, n) * edge * uDen, 0.0, 1.0);
      oColor = vec4(uColor, a);
      oNormal = vec4(0.0);
    }`, { uColor: { value: new THREE.Color(color) }, uDen: { value: density }, uScale: { value: scale }, uSpeed: { value: speed }, uSeed: { value: seed } }, {
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(...p);
  return m;
}
