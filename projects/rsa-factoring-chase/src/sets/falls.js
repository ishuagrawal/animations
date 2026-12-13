// THE DATA FALLS: a bottomless chasm in the middle of the city where the internet's traffic
// pours down as waterfalls of light. Terraced cliff towns, lantern bridges, keys as tall as
// towers, and at the far end a keyhole the size of a mountain.
import * as THREE from 'three';
import { instanced, motes } from './city.js';
import { facadeMat } from './facade.js';
import { cables, crowd, haze, props, scatter, strut, merge } from './kit.js';
import { metropolis } from './metropolis.js';
import { skyDome } from './worlds.js';
import { canvasTex } from './art.js';
import { custom, glow, neon, screen, toon } from '../gfx/materials.js';
import { clamp, rng, TAU } from '../core/util.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const add = (g, geo, mat, p = [0, 0, 0], r = null) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (r) m.rotation.set(...r); g.add(m); return m; };

export const FLOOR = -300;
export const WALL_Z = -830;
// half-width of the chasm at height y: a deep V that opens toward the city above
export const halfWidth = y => 46 + 104 * Math.pow(clamp((y - FLOOR) / 390), 1.35);

// ---------------------------------------------------------------- falling light
const FLOW = /* glsl */`
uniform vec3 uDeep, uHot; uniform float uW, uDrop, uSpeed, uSeed, uInt;
void main() {
  float u = vUv.x, v = vUv.y;
  float y = v * uDrop - uTime * uSpeed;
  float x = u * uW;
  float s1 = vnoise(vec2(x * .55 + uSeed, y * .045));
  float s2 = vnoise(vec2(x * 1.7 + uSeed * 3.0, y * .11));
  float s3 = vnoise(vec2(x * 4.2, y * .3 + uSeed));
  float body = smoothstep(.28, .85, s1 * .55 + s2 * .3 + s3 * .15);
  // packets: bright little parcels riding the stream
  vec2 cell = vec2(floor(x / 2.2 + uSeed), floor(y / 7.0));
  vec2 f = vec2(fract(x / 2.2 + uSeed), fract(y / 7.0));
  float on = step(.8, h21(cell));
  float pk = on * step(.18, f.x) * step(f.x, .82) * step(.25, f.y) * step(f.y, .62);
  float flap = on * smoothstep(.07, .0, abs(f.y - .62 + abs(f.x - .5) * .62)) * step(.18, f.x) * step(f.x, .82);
  float edge = smoothstep(0.0, .18 + .12 * s2, u) * smoothstep(0.0, .18 + .12 * s1, 1.0 - u);
  float lip = 1.0 - smoothstep(0.0, .025, v);
  float die = 1.0 - smoothstep(.55, 1.0, v + (s1 - .5) * .3);
  float a = clamp((.42 + body * .6) * edge * die, 0.0, 1.0);
  vec3 c = mix(uDeep, uHot, body * body);
  vec3 add = uHot * (lip * 1.2 + pow(max(s3 - .55, 0.0) * 2.2, 2.0)) * edge * die;
  add += mix(vec3(1.35), uHot * 1.6, flap) * pk * edge * die * .85;
  vec3 col = fogged(c * uInt, vW, .75);
  oColor = vec4(col * a * .95 + add * uInt * .75, a * .92);
  oNormal = vec4(0.0);
}`;

const flowMat = (o) => custom(FLOW, {
  uDeep: { value: new THREE.Color(o.deep) }, uHot: { value: new THREE.Color(o.hot) }, uW: { value: o.w }, uDrop: { value: o.drop },
  uSpeed: { value: o.speed }, uSeed: { value: o.seed }, uInt: { value: o.int ?? 1 },
}, {
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
});

// A sheet of water leaving a ledge: arcs out by `reach` along `out`, then drops.
export function sheet(top, across, out, w, drop, reach, o) {
  const nu = 10, nv = 48;
  const pos = [], uv = [], idx = [];
  const a = new THREE.Vector3(...across).normalize(), n = new THREE.Vector3(...out).normalize();
  const at = (u, v) => new THREE.Vector3(...top)
    .addScaledVector(a, (u - .5) * w * (1 + v * .55))
    .addScaledVector(n, reach * (1 - Math.exp(-v * 8)) + Math.sin(u * 11 + v * 23) * .5 * v)
    .add(new THREE.Vector3(0, -drop * v, 0));
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
    const p = at(j / nu, i / nv);
    pos.push(p.x, p.y, p.z); uv.push(j / nu, i / nv);
  }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
    const k = i * (nu + 1) + j;
    idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, flowMat({ ...o, w, drop }));
  m.frustumCulled = false;
  m.renderOrder = 2;
  return { mesh: m, at };
}

// ---------------------------------------------------------------- envelopes
export function envelopeTexture() {
  return canvasTex(256, 168, (g, W, H) => {
    g.fillStyle = '#fff3d6'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffe0a0'; g.beginPath(); g.moveTo(0, H); g.lineTo(W / 2, H * .42); g.lineTo(W, H); g.fill();
    g.strokeStyle = '#ff2b9a'; g.lineWidth = 15; g.lineJoin = 'miter';
    g.beginPath(); g.moveTo(8, 10); g.lineTo(W / 2, H * .62); g.lineTo(W - 8, 10); g.stroke();
    g.strokeStyle = '#ffb020'; g.lineWidth = 16; g.strokeRect(8, 8, W - 16, H - 16);
  });
}

// ---------------------------------------------------------------- the great key
function giantKey(h, mat, trim) {
  const g = new THREE.Group();                       // origin at the foot, bow at the top
  const R = h * .085;
  const parts = [new THREE.CylinderGeometry(R * .26, R * .26, h, 10).translate(0, h / 2, 0)];
  for (const [y, w] of [[.06, 1.5], [.115, 1.1], [.17, 1.75]]) parts.push(new THREE.BoxGeometry(R * w, h * .033, R * .46).translate(R * w / 2, h * y, 0));
  for (const y of [.3, .62, .8]) parts.push(new THREE.CylinderGeometry(R * .38, R * .38, h * .012, 10).translate(0, h * y, 0));
  parts.push(new THREE.TorusGeometry(R, R * .24, 10, 40).translate(0, h + R * .9, 0), new THREE.TorusGeometry(R * .46, R * .09, 8, 28).translate(0, h + R * .9, 0));
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + Math.PI / 4;
    parts.push(strut([Math.cos(a) * R * .46, h + R * .9 + Math.sin(a) * R * .46, 0], [Math.cos(a) * R, h + R * .9 + Math.sin(a) * R, 0], R * .11));
  }
  g.add(new THREE.Mesh(merge(parts), mat));
  const lights = [];
  for (let y = .22; y < .96; y += .055) lights.push(new THREE.TorusGeometry(R * .29, R * .028, 5, 20).rotateX(Math.PI / 2).translate(0, h * y, 0));
  lights.push(new THREE.TorusGeometry(R, R * .035, 6, 48).translate(0, h + R * .9, R * .26), new THREE.TorusGeometry(R * .2, R * .05, 6, 20).translate(0, h + R * .9, 0));
  g.add(new THREE.Mesh(merge(lights), trim));
  return g;
}

export function dataFalls(o = {}) {
  const group = new THREE.Group();
  const r = rng(515);
  const updates = [];
  skyDome(group, { top: '#04052a', mid: '#10206c', low: '#2a5a9c', cloud: '#4ab4d8', stars: .9, clouds: .7 });

  // ---------- terraced cliffs on both sides
  const looks = [
    { light: '#11486e', dark: '#071836', line: '#020a1c', windows: ['#ffb450', '#2ad0e8', '#e03a9c', '#ffd890'], lit: .3, boost: .92, tile: 17, sunX: .9, farWin: .34 },
    { light: '#2e2672', dark: '#0e0a38', line: '#05031c', windows: ['#ffb450', '#e03a9c', '#2ad0e8', '#ffd890'], lit: .3, boost: .92, tile: 17, sunX: -.9, farWin: .34 },
  ];
  const ledges = [];                                   // places water can leave from
  for (const side of [-1, 1]) {
    const blocks = [], cornices = [], strips = [], items = [], lamps = [], folk = [];
    const trim = side < 0 ? '#1b4a80' : '#33287a';
    for (let z = 110; z > WALL_Z - 20;) {
      const len = r.range(20, 40);
      const cz = z - len / 2;
      const rim = 66 + r.range(0, 46);
      let y = FLOOR - 10, prev = halfWidth(FLOOR);
      while (y < rim) {
        const h = Math.min(rim - y + 6, r.range(15, 40));
        const face = halfWidth(y + h * .5) + r.range(-9, 12);
        const depth = 70;
        blocks.push({ p: [side * (face + depth / 2), y + h / 2, cz], s: [depth, h, len * r.range(.9, .99)], info: [r() * 99, r.pick([0, 1, 2, 3, 4, 5, 7]), r.int(0, 3), 0] });
        const top = y + h;
        cornices.push({ p: [side * (face + 4), top, cz], s: [10, 1.6, len], c: trim });
        if (r() < .55) strips.push({ p: [side * (face - 1.1), top - .5, cz], s: [.3, .45, len * r.range(.5, .96)], c: r.pick(['#19e6ff', '#ff2bb0', '#ffc860', '#19e6ff']) });
        if (top > -150 && z > -520) {
          items.push({ k: 'railing', p: [side * (face - .6), top + 1, cz], ry: Math.PI / 2, s: [len / 10, 1.1, 1], c: trim });
          for (let i = r.int(0, 3); i > 0; i--) items.push({ k: r.pick(['ac', 'shed', 'waterTower', 'antenna', 'vents', 'dish', 'skylight']), p: [side * (face + r.range(3, 9)), top + .8, cz + r.range(-.4, .4) * len], ry: r.int(0, 3) * 1.57, s: r.range(.5, 1), c: r.pick([trim, '#10305e', '#2a2470']) });
          for (let i = r.int(0, 4); i > 0; i--) folk.push({ p: [side * (face + r.range(.2, 2.4)), top + .9, cz + r.range(-.45, .45) * len], h: r.range(3, 3.8), speed: r() < .7 ? 0 : r.range(.6, 1.6) * r.sign(), c: '#050620' });
        }
        if (r() < .7) for (let k = -len / 2 + 3; k < len / 2; k += 6) lamps.push({ p: [side * (face - .2), top + 1.9, cz + k], s: [.34, .34, .34], c: r.pick(['#ffd27a', '#ffd27a', '#7af0ff', '#ff7ac8']) });
        ledges.push({ side, x: side * (face - 1), y: top, z: cz, len });
        prev = face;
        y += h;
      }
      z -= len + r.range(0, 2);
    }
    const facade = facadeMat(looks[side < 0 ? 0 : 1]);
    group.add(instanced(BOX, facade, blocks, true));
    group.add(instanced(BOX, toon('#ffffff', { rim: .35 }), cornices));
    group.add(instanced(BOX, neon('#ffffff', 1.7, { fog: .55 }), strips));
    group.add(instanced(new THREE.SphereGeometry(1, 6, 4), neon('#ffffff', 2.2, { fog: .55 }), lamps));
    scatter(group, items);
    const people = crowd(folk, { span: 3000, axis: 'z', rim: side < 0 ? '#ffc860' : '#ff7ac8' });
    group.add(people);
    updates.push(t => people.userData.update(t));
    // signs hung off the terraces
    // the city that stands on the rim
    group.add(metropolis({
      seed: 60 + side, x: side < 0 ? [-300, -190] : [190, 300], z: [-780, 40], cell: 40, base: 20, h: [70, 190], signs: 0, detail: () => 1,
      look: { ...looks[side < 0 ? 0 : 1], tile: 18 }, trim, styles: [0, 1, 2, 5],
    }));
  }

  // ---------- the falls
  const falls = [];
  const spouts = [], lips = [];
  const spout = (x, y, z, side, w) => {
    spouts.push({ p: [x + side * (w * .7 + 8), y - 1.6, z - 2.5], s: [w * 1.6 + 18, 3.2, 8], c: side < 0 ? '#12305c' : '#221a5e' });
    lips.push({ p: [x, y - .1, z + 1.7], s: [w, .7, .7], c: '#fff0c0' });
  };
  const pick = ledges.filter(l => l.y > -90 && l.y < 80 && l.z < -40 && l.z > WALL_Z + 60);
  const used = [];
  const gold = { deep: '#c8641c', hot: '#ffe9a8' }, cyan = { deep: '#0c78c0', hot: '#b8fff4' }, rose = { deep: '#a01c80', hot: '#ffc0ec' };
  for (let i = 0; i < 400 && falls.length < 26; i++) {
    const l = pick[Math.floor(r() * pick.length)];
    if (used.some(u => u.side === l.side && Math.abs(u.z - l.z) < 44)) continue;
    used.push(l);
    const ink = falls.length % 5 === 3 ? cyan : falls.length % 7 === 5 ? rose : gold;
    const w = r.range(9, 24);
    const x = l.x - l.side * w * .62;
    spout(x, l.y, l.z, l.side, w);
    const f = sheet([x, l.y, l.z], [1, 0, l.side * .22], [-l.side * .25, 0, 1], w, r.range(170, 300), r.range(5, 12), { ...ink, speed: r.range(34, 56), seed: r() * 40, int: 1.12 });
    falls.push(f);
  }
  // two great near falls that frame the entrance
  spout(-78, 38, -128, -1, 38); spout(80, 8, -214, 1, 34);
  falls.push(sheet([-78, 38, -128], [1, 0, -.2], [.2, 0, 1], 38, 330, 16, { ...gold, speed: 52, seed: 7, int: .98 }));
  falls.push(sheet([80, 8, -214], [1, 0, .2], [-.2, 0, 1], 34, 300, 14, { ...gold, speed: 48, seed: 13, int: 1.0 }));
  falls.forEach(f => group.add(f.mesh));
  group.add(instanced(BOX, toon('#ffffff', { rim: .6 }), spouts), instanced(BOX, neon('#ffffff', 1.6, { fog: .45 }), lips));

  // ---------- envelopes tumbling down with the water
  const env = envelopeTexture();
  const flying = [];
  for (let i = 0; i < 620; i++) {
    const f = i < 130 ? falls[falls.length - 1 - (i % 2)] : falls[i % falls.length];
    flying.push({ f, u: r.range(.05, .95), ph: r(), v: r.range(.1, .22), s: r.range(.7, 1.9), spin: r.range(-3, 3), off: [r.range(-3, 3), r.range(-3, 3), r.range(-3, 3)] });
  }
  const envMesh = instanced(new THREE.PlaneGeometry(1.5, 1), screen(env, { intensity: 1.25, scan: 0, fog: .45, side: THREE.DoubleSide }), flying.map(() => ({ p: [0, 0, 0], s: [1, 1, 1] })));
  group.add(envMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  updates.push(t => {
    flying.forEach((o, i) => {
      const k = (o.ph + t * o.v) % 1;
      v.copy(o.f.at(o.u, k)).add(new THREE.Vector3(o.off[0] * (1 + k * 2), o.off[1], o.off[2] * (1 + k * 2)));
      e.set(t * o.spin, t * o.spin * .6 + i, Math.sin(t * 2 + i) * .6);
      s.setScalar(o.s * (1.3 - k * .5));
      envMesh.setMatrixAt(i, m4.compose(v, q.setFromEuler(e), s));
    });
    envMesh.instanceMatrix.needsUpdate = true;
  });

  // ---------- bridges strung with lanterns, people crossing
  const stone = toon('#191452', { rim: .7 });
  const bridges = [[-124, 6], [-236, -72], [-392, -24], [-548, 38], [-668, -86]];
  bridges.forEach(([z, y], bi) => {
    if (z === o.without) return;
    const hw = halfWidth(y) + 12;
    const parts = [new THREE.BoxGeometry(hw * 2, 1.5, 7).translate(0, y, z)];
    const N = 22, sag = 20;
    const arch = x => y - 3 - sag * (x / hw) ** 2;
    for (let i = 0; i < N; i++) {
      const x0 = -hw + i * 2 * hw / N, x1 = x0 + 2 * hw / N;
      for (const dz of [-2.6, 2.6]) {
        parts.push(strut([x0, arch(x0), z + dz], [x1, arch(x1), z + dz], 1.2), strut([x0, arch(x0), z + dz], [x0, y, z + dz], .7), strut([x0, arch(x0), z + dz], [x1, y, z + dz], .35));
      }
    }
    group.add(new THREE.Mesh(merge(parts), stone));
    const rails = [], glows = [];
    for (let x = -hw + 5; x < hw; x += 10) rails.push({ k: 'railing', p: [x, y + 1.3, z + 3.3], s: [1, 1.1, 1], c: '#2c2470' }, { k: 'railing', p: [x, y + 1.3, z - 3.3], s: [1, 1.1, 1], c: '#2c2470' });
    scatter(group, rails);
    for (let x = -hw + 6; x < hw; x += 9) glows.push({ p: [x, y - 1.2, z + 3.7], s: [.55, .75, .55], c: bi % 2 ? '#ff6ac8' : '#ffc860' });
    group.add(instanced(new THREE.SphereGeometry(1, 8, 6), neon('#ffffff', 2.4, { fog: .45 }), glows));
    group.add(cables([[[-hw, y + 20, z], [hw, y + 22, z], 9]], { lanterns: 18, seed: bi + 5, lanternColors: ['#ffc860', '#ff6ac8', '#7af0ff'], radius: .12 }));
    const walkers = [];
    for (let i = 0; i < hw * .55; i++) walkers.push({ p: [r.range(-hw, hw), y + .8, z + r.range(-2, 2)], h: r.range(3.2, 4.2), speed: r() < .25 ? 0 : r.range(1, 2.8) * r.sign(), c: '#060520' });
    const people = crowd(walkers, { span: hw, axis: 'x', rim: bi % 2 ? '#ff8ad0' : '#ffd27a' });
    group.add(people);
    updates.push(t => people.userData.update(t));
  });

  // ---------- keys as tall as towers, standing in the abyss
  const brass = toon('#2c2066', { rim: .9, emissive: '#0a0628', fog: .55 });
  [[-84, -300, 296, '#ffc860', .5], [94, -430, 336, '#3af0ff', -.6], [-90, -640, 340, '#ff6ac8', .4]].forEach(([x, z, h, c, ry]) => {
    const k = giantKey(h, brass, neon(c, 1.6, { fog: .45 }));
    k.position.set(x, FLOOR, z); k.rotation.y = ry; group.add(k);
    add(group, new THREE.PlaneGeometry(90, 90), glow(c, .32), [x, FLOOR + h + 26, z - 4]);
  });

  // ---------- the keyhole at the end of the world
  const wall = [];
  for (let x = -330; x <= 330; x += 30) for (let y = FLOOR; y < 300;) {
    const h = r.range(30, 70);
    const inner = Math.abs(x) < 150 && y < 220;
    wall.push({ p: [x, y + h / 2, WALL_Z - 40 - (inner ? 12 : r.range(0, 26))], s: [29, h, 40], info: [r() * 99, r.pick([0, 2, 5, 6]), r.int(0, 3), 0] });
    y += h;
  }
  group.add(instanced(BOX, facadeMat({ light: '#4a2a80', dark: '#241060', line: '#0c0630', windows: ['#ffc860', '#ff6ac8', '#c0a0ff', '#ffe8b0'], lit: .4, boost: 1, tile: 26, sunX: .3 }), wall, true));
  const hole = new THREE.Shape();
  const CY = 76, R = 78;
  hole.moveTo(-30, CY - R * .9);
  hole.lineTo(-62, -128); hole.lineTo(62, -128); hole.lineTo(30, CY - R * .9);
  hole.absarc(0, CY, R, -Math.PI / 2 + .395, Math.PI * 1.5 - .395, false);
  const molten = custom(/* glsl */`
    void main() {
      float h = clamp((vW.y + 128.0) / 284.0, 0.0, 1.0);
      vec3 c = mix(vec3(.96, .42, .3), vec3(1.0, .86, .55), smoothstep(0.0, .55, h));
      c = mix(c, vec3(.86, .5, .8), smoothstep(.62, 1.0, h));
      float s = vnoise(vec2(vW.x * .09, vW.y * .012 + uTime * .9)) * .65 + vnoise(vec2(vW.x * .31, vW.y * .04 + uTime * 1.7)) * .35;
      c *= .8 + .42 * s;
      c += smoothstep(.72, .9, s) * .22;
      oColor = vec4(fogged(c, vW, .15), 0.0);
      writeND(vW, vec3(0.0, 0.0, 1.0));
    }`, {});
  add(group, new THREE.ShapeGeometry(hole, 48), molten, [0, 0, WALL_Z - 6]);
  const rimPts = hole.getPoints(60).map(p => new THREE.Vector3(p.x, p.y, 0));
  const rimCurve = new THREE.CatmullRomCurve3(rimPts, true, 'catmullrom', .02);
  add(group, new THREE.TubeGeometry(rimCurve, 400, 7, 8, true), toon('#2a1060', { rim: 1, fog: .3 }), [0, 0, WALL_Z - 2]);
  add(group, new THREE.TubeGeometry(rimCurve, 400, 1.5, 6, true), neon('#ff3ab0', 1.9, { fog: .15 }), [0, 0, WALL_Z + 7]);
  const dial = new THREE.Group(); dial.position.set(0, CY - 24, WALL_Z - 4); group.add(dial);
  for (const [rad, tube, c] of [[152, 2.4, '#3af0ff'], [176, 1.1, '#ff6ac8'], [204, 3.2, '#ffc860']]) add(dial, new THREE.TorusGeometry(rad, tube, 6, 160), neon(c, 1.35, { fog: .35 }));
  const ticks = [];
  for (let i = 0; i < 96; i++) {
    const a = i / 96 * TAU, len = i % 8 ? 9 : 20;
    ticks.push({ p: [Math.cos(a) * (190 - len * .1), Math.sin(a) * (190 - len * .1), 0], s: [len, 2.2, 2], r: [0, 0, a], c: i % 8 ? '#c89aff' : '#fff0c0' });
  }
  const tickMesh = instanced(BOX, neon('#ffffff', 1.4, { fog: .35 }), ticks);
  dial.add(tickMesh);
  updates.push(t => { tickMesh.rotation.z = Math.floor(t * 6) / 6 * .05; });
  add(group, new THREE.PlaneGeometry(430, 480), glow('#ffb870', .2), [0, 20, WALL_Z + 14]);
  add(group, new THREE.PlaneGeometry(1000, 900), glow('#9a4ac0', .14), [0, 0, WALL_Z + 20]);
  const mouth = sheet([0, -126, WALL_Z], [1, 0, 0], [0, 0, 1], 118, 180, 46, { deep: '#e08a2c', hot: '#fff2c0', speed: 60, seed: 2, int: 1.15 });
  group.add(mouth.mesh);

  // ---------- the light at the bottom
  const pool = custom(/* glsl */`
    void main() {
      vec2 q = vW.xz * .018;
      vec2 w = q + vec2(vnoise(q * 1.3 + uTime * .12), vnoise(q * 1.7 - uTime * .1)) * 2.6;
      float n = vnoise(w * 2.0) * .6 + vnoise(w * 5.0) * .3 + vnoise(w * 11.0) * .1;
      vec3 c = mix(vec3(.2, .04, .34), vec3(.92, .3, .55), smoothstep(.3, .62, n));
      c = mix(c, vec3(1.25, .86, .45), smoothstep(.62, .8, n));
      c += smoothstep(.012, .0, abs(fract(n * 9.0) - .5) * .1) * .4;
      oColor = vec4(fogged(c, vW, .35), 0.0);
      writeND(vW, vec3(0.0, 1.0, 0.0));
    }`, {});
  add(group, new THREE.PlaneGeometry(360, 1100), pool, [0, FLOOR, -400], [-Math.PI / 2, 0, 0]);
  for (const [z, y, c, d, hh] of [[-90, -235, '#ffb06a', .62, 120], [-210, -190, '#c05ab0', .5, 130], [-330, -240, '#ffc27a', .7, 150], [-450, -150, '#6a4ac8', .45, 170], [-600, -210, '#ffb890', .68, 190], [-760, -150, '#e090c0', .55, 220]])
    group.add(haze({ color: c, w: 330, h: hh, p: [0, y, z], density: d, scale: 3.4, speed: .035, seed: z }));
  const spray = motes(2600, [80, 90, 440], ['#ffe0a0', '#ffffff', '#7ff0ff', '#ff9ae0'], .55, 33);
  spray.position.set(0, -170, -380); group.add(spray);
  updates.push(t => spray.userData.update(t, [0, 9, 0], 1.4));
  const glints = motes(700, [60, 80, 200], ['#fff2c0', '#ffffff', '#bff8ff'], .16, 35);
  glints.position.set(0, -20, -150); group.add(glints);
  updates.push(t => glints.userData.update(t, [0, -6, 0], .6));

  // long shafts of light across the gap
  for (let i = 0; i < 8; i++) {
    const g2 = new THREE.PlaneGeometry(30, 330);
    add(group, g2, glow(i % 2 ? '#ffd890' : '#7ae0ff', .09, { shape: 2 }), [r.range(-60, 60), -120, -130 - i * 85], [0, 0, r.range(-.35, .35)]);
  }

  group.userData = { update: t => updates.forEach(u => u(t)) };
  return group;
}
