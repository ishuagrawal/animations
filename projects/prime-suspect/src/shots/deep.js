// Act 3: the new lock (a lattice cathedral), extended thinking finding a way in, the thing
// that was not named, and the warning over the city.
import { THREE, block, light, look, planeGeo, put, rbox, stage } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { glowSprite, instanced, motes } from '../sets/city.js';
import { auroraSky, cloudPuffs, cloudSea, moon } from '../sets/leviathan.js';
import { canvasTex, labelTexture } from '../sets/art.js';
import { nightCity } from '../sets/worlds.js';
import { custom, glow, neon, pointsMat, screen, setLight, toon } from '../gfx/materials.js';
import { chip, typeTag, FONT } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spline, TAU, wobble } from '../core/util.js';
import { cityLight, cityPost } from './open.js';

const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const BOX = new THREE.BoxGeometry(1, 1, 1);

// ---------------------------------------------------------------- the lattice
const A = [17, 0, 0], B = [3, 15.5, 0], C = [4.5, 2.2, -18];          // a skewed basis, as lattices are
const at = (i, j, k) => [A[0] * i + B[0] * j + C[0] * k, A[1] * i + B[1] * j + C[1] * k, A[2] * i + B[2] * j + C[2] * k];

// nodes and struts filling the points for which keep(i, j, k) is true
function lattice(keep, range, thick = .2, bright = 1.5) {
  const nodes = [], edges = [];
  const cool = new THREE.Color('#19f0d0'), deep = new THREE.Color('#8a5bff'), tmp = new THREE.Color();
  const [ni, nj, nk] = range;
  for (let i = -ni; i <= ni; i++) for (let j = 0; j <= nj; j++) for (let k = 0; k <= nk; k++) {
    if (!keep(i, j, k)) continue;
    const p = at(i, j, k);
    tmp.copy(cool).lerp(deep, clamp(k / nk * .7 + j / nj * .55));
    const hex = '#' + tmp.getHexString();
    nodes.push({ p, s: [1, 1, 1], c: hex });
    for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
      if (i + di > ni || j + dj > nj || k + dk > nk || !keep(i + di, j + dj, k + dk)) continue;
      const a = new THREE.Vector3(...p), b = new THREE.Vector3(...at(i + di, j + dj, k + dk));
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
      edges.push({ p: a.clone().add(b).multiplyScalar(.5).toArray(), s: [thick, a.distanceTo(b), thick], r: [e.x, e.y, e.z], c: hex });
    }
  }
  const group = new THREE.Group();
  const nodeMesh = instanced(new THREE.OctahedronGeometry(1.05, 2), neon('#ffffff', bright, { fog: .7 }), nodes);
  const edgeMesh = instanced(BOX, neon('#ffffff', .68, { fog: .85 }), edges);
  group.add(nodeMesh, edgeMesh);
  return {
    group, nodes,
    // eye: camera position; nodes that would loom in front of the lens shrink away
    pulse(t, origin, front, eye = null) {
      nodes.forEach((n, i) => {
        const d = Math.hypot(n.p[0] - origin[0], n.p[1] - origin[1], n.p[2] - origin[2]);
        const ring = front > 0 ? Math.exp(-((d - front) ** 2) / 70) : 0;
        vv.set(...n.p);
        const clear = eye ? smooth(50, 170, vv.distanceTo(eye)) * .74 : 1;
        nodeMesh.setMatrixAt(i, m4.compose(vv, qq.identity(), ss.setScalar((1 + ring * 2.2 + Math.sin(t * 2.4 + d * .14) * .13) * clear)));
      });
      nodeMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// a pointed nave through a stepped wall of crystal: a cathedral made of arithmetic
const cathedral = (i, j, k) => j <= 15 - Math.abs(i) * 1.35 - (k % 2) && !(Math.abs(i) <= 2 && j <= 7 - Math.abs(i) * 2) && Math.abs(i) + k * .25 <= 8;

// panes of coloured glass set into the faces the visitor sees
function glass(keep, range) {
  const [ni, nj, nk] = range;
  const pos = [], uv = [], col = [], r = rng(8);
  const inks = ['#19f0d0', '#3a8cff', '#8a5bff', '#ff4ac0', '#19e6ff', '#ffc860'].map(c => new THREE.Color(c));
  for (let i = -ni; i < ni; i++) for (let j = 0; j < nj; j++) {
    const k = [...Array(nk + 1).keys()].find(k => keep(i, j, k) && keep(i + 1, j, k) && keep(i + 1, j + 1, k) && keep(i, j + 1, k));
    if (k === undefined || r() < .16) continue;
    const q = [at(i, j, k), at(i + 1, j, k), at(i + 1, j + 1, k), at(i, j + 1, k)];
    const c = inks[(Math.abs(i * 3 + j) + r.int(0, 2)) % inks.length];
    for (const n of [0, 1, 2, 0, 2, 3]) { pos.push(...q[n]); uv.push(n === 1 || n === 2 ? 1 : 0, n > 1 ? 1 : 0); col.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, n) => n % 3 === 2 ? 1 : 0), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = custom(/* glsl */`
    in vec3 vCol; uniform float uLit;
    void main() {
      vec2 p = vUv - .5;
      float lead = max(smoothstep(.03, .0, abs(abs(p.x) + abs(p.y) - .5)), smoothstep(.022, .0, min(abs(p.x), abs(p.y))));
      float edge = smoothstep(.40, .5, max(abs(p.x), abs(p.y)));
      float shard = h21(floor(vec2(p.x + p.y, p.x - p.y) * 3.0) + floor(vW.xy * .06));
      float shimmer = .55 + .45 * sin(uTime * 1.6 + vW.y * .07 + vW.x * .05 + shard * 6.0);
      vec3 c = vCol * (.2 + .52 * shard * shimmer) * uLit + vCol * (lead * .42 + edge * .5);
      oColor = vec4(fogged(c, vW, .8) * .9, 0.0);
      oNormal = vec4(0.0);
    }`, { uLit: { value: 1 } }, {
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
      out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec2 vUv; out vec3 vTint; out vec3 vCol;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normal; vL = position; vLN = normal; vUv = uv; vTint = vec3(1); vCol = color;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.renderOrder = 3;
  return m;
}

function latticeShot() {
  const { scene, camera } = stage(52, 1, 6000);
  scene.add(auroraSky());
  const mn = moon(120); mn.position.set(620, 460, -1700); scene.add(mn);
  scene.add(cloudSea());
  const puffs = [];
  const r = rng(61);
  for (let i = 0; i < 110; i++) {
    const a = r() * TAU, d = r.range(240, 1200);
    const x = Math.cos(a) * d, z = Math.sin(a) * d - 120;
    if (z > -40 && Math.abs(x) < 240) continue;
    puffs.push({ p: [x, -50 + r.range(-8, 6), z], s: Array(3).fill(r.range(16, 42)) });
  }
  scene.add(cloudPuffs(puffs));
  const lat = lattice(cathedral, [8, 15, 7], .7, 1.6);
  lat.group.position.set(-8, -34, -150); scene.add(lat.group);
  const panes = glass(cathedral, [8, 15, 7]);
  lat.group.add(panes);
  const heart = put(scene, planeGeo(150, 190), glow('#19f0d0', .3), [0, 50, -290]);
  put(scene, planeGeo(520, 420), glow('#6a4aff', .2), [0, 90, -320]);
  // the causeway of glass that leads in
  const planks = [], rails = [];
  for (let z = 70; z > -210; z -= 6) {
    planks.push({ p: [0, -1.2, z], s: [17, 1.2, 5.4], c: '#14407a' });
    for (const x of [-8.8, 8.8]) rails.push({ p: [x, -.3, z], s: [.34, .34, 5.6], c: '#6affe8' });
    if (z % 24 === 70 % 24) for (const x of [-9.4, 9.4]) rails.push({ p: [x, 2, z], s: [.5, 5, .5], c: '#8a7aff' });
  }
  scene.add(instanced(BOX, toon('#ffffff', { rim: .7 }), planks), instanced(BOX, neon('#ffffff', 1.5, { fog: .6 }), rails));
  const hero = new Clawd({ glowLift: '#240a08' }).addTo(scene);
  const touch = put(scene, planeGeo(1, 1), glow('#ffffff', 1.3), [0, 0, 0]);
  const ring = put(scene, planeGeo(1, 1), glow('#9affee', 1.2, { shape: 3 }), [0, 0, 0]);
  const node = put(scene, new THREE.OctahedronGeometry(2.4, 0), neon('#baffee', 1.7), [1, 8.6, -62]);
  const dust = motes(900, [120, 90, 160], ['#19f0d0', '#8a5bff', '#ffffff'], .4, 64);
  dust.position.set(0, 50, -90); scene.add(dust);
  const TOUCH = 3.2;
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#c8a8d8', keyDir: [-.3, .65, .65], shade: '#221a78', amb: '#08143a', rimA: '#19f0d0', rimB: '#8a5bff', rimDirA: [-.5, .5, -.6], rimDirB: [1, .3, -.3], fog: '#2a3a90', near: 420, far: 2200,
        points: [[[0, 14, -64], '#19f0d0', 40, .7]] });
      const tt = c.tt;
      dust.userData.update(t, [0, 2, 0], 1);
      const a = t - TOUCH;
      lat.pulse(t, [0, 40, 80], a > 0 ? a * 190 : -1);
      node.rotation.set(t * .7, t * 1.1, 0);
      node.scale.setScalar(1 + (a > 0 ? wobble(a, 3, 5) * .8 : Math.sin(t * 3) * .08));
      // he picks himself up and walks in
      const walk = invLerp(.5, 2.55, tt);
      hero.reset();
      hero.root.position.set(lerp(-4, -3, walk), 0, lerp(-14, -54, ease.inOut(walk)));
      const getUp = ease.outBack(invLerp(0, .45, tt), 1.5);
      hero.squash(.7 + .3 * getUp);
      hero.root.rotation.y = lerp(Math.PI - .15, 2.4, smooth(2.4, 2.9, tt));
      if (walk > 0 && walk < 1) hero.run(tt * 1.7, .55); else hero.breathe(tt, 1);
      const reach = ease.inOut(invLerp(2.65, TOUCH, tt));
      hero.arm(1, reach * .45, reach * .75, reach * 1.1);
      hero.face({ glint: 1, open: .95, lookX: reach * .5, lookY: reach * .35, scale: 1.08 });
      hero.flow.set(-.5, .05, 1); hero.flutter = .6;
      hero.update(tt);
      hero.arms[1].updateMatrixWorld(true);
      const tip = hero.arms[1].localToWorld(new THREE.Vector3(3.7, 0, 0));
      touch.position.copy(tip); touch.scale.setScalar(a < 0 ? 0 : 4 + Math.exp(-a * 5) * 20);
      ring.position.copy(tip); ring.scale.setScalar(a < 0 ? .001 : 3 + a * 70);
      ring.material.uniforms.uFade.value = a < 0 ? 0 : Math.exp(-a * 2.6);
      heart.material.uniforms.uInt.value = .26 + (a > 0 ? Math.exp(-a * 2) * .5 : 0);
      panes.material.uniforms.uLit.value = 1 + (a > 0 ? Math.exp(-a * 1.4) * 2.4 : 0);
      // low behind him, then rising to take in the whole thing, then close for the touch
      const rise = ease.inOut(invLerp(.4, 2.6, t)), near = ease.inOut(invLerp(2.5, 3.6, t));
      const cam = [lerp(lerp(12, 20, rise), 29, near), lerp(lerp(5, 16, rise), 12, near), lerp(lerp(8, 50, rise), -42, near)];
      const aim = [lerp(lerp(-3, 0, rise), -1, near), lerp(lerp(9, 62, rise), 10, near), lerp(lerp(-60, -170, rise), -64, near)];
      look(camera, cam, aim, lerp(.03, -.02, near), lerp(52, 56, rise) - near * 10);
      touch.quaternion.copy(camera.quaternion); ring.quaternion.copy(camera.quaternion);
      return { focus: camera.position.distanceTo(hero.root.position), range: 220, mis: 4.5, bloom: .8, bloomTh: .88, anam: .2, vig: .5, half: .17, oil: .45, oilNear: 420, oilFar: 1200,
        sat: 1.14, contrast: 1.07, lift: [0, .012, .04], rimW: 4, flash: Math.max(clamp(1 - t * 4) * .6, (a > 0 && a < .08) ? .55 : 0), flashCol: t < 1 ? '#ff5a74' : '#c8fff4' };
    },
  };
}

// ---------------------------------------------------------------- extended thinking
// Many paths are tried along the lattice; most go dark. One keeps going, out past the galaxy.
function branches() {
  const r = rng(2030);
  const key = p => p.join();
  const step = (p, bias) => {
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, 1]];
    const d = r() < .45 ? bias : r.pick(dirs);
    const q = [clamp(p[0] + d[0], -5, 5), clamp(p[1] + d[1], 0, 8), clamp(p[2] + d[2], 0, 9)];
    return key(q) === key(p) ? [p[0], p[1], Math.min(9, p[2] + 1)] : q;
  };
  const walk = (from, len, bias, start) => {
    const pts = [from];
    for (let i = 0; i < len; i++) pts.push(step(pts[pts.length - 1], bias));
    return { pts, start };
  };
  const root = [0, 4, 0];
  const win = walk(root, 17, [0, 0, 1], .15);
  win.win = true; win.speed = 5.6;
  const list = [win];
  const biases = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]];
  for (let i = 0; i < 34; i++) {
    const parent = list[r.int(0, Math.min(list.length - 1, 12))];
    const k = r.int(0, Math.min(parent.pts.length - 2, 7));
    const b = walk(parent.pts[k], r.int(3, 8), biases[i % 6], parent.start + k / (parent.speed || 7) + r.range(0, .35));
    b.speed = r.range(6, 10);
    list.push(b);
  }
  return list;
}

function thinking() {
  const { scene, camera } = stage(52, 1, 9000);
  put(scene, new THREE.SphereGeometry(4500, 32, 16), custom(/* glsl */`
    void main() {
      vec3 d = normalize(vW - cameraPosition);
      float n = vnoise(d.xy * 3.0 + d.z * 2.0) * .6 + vnoise(d.yz * 9.0) * .4;
      vec3 c = mix(vec3(.006, .012, .06), vec3(.05, .03, .17), smoothstep(.45, .8, n));
      c = mix(c, vec3(.01, .11, .17), smoothstep(.55, .85, vnoise(d.zx * 4.0 + 7.0)));
      c = mix(c, c * 2.2, benday(smoothstep(.55, .85, n) * .5, 9.0, .3));
      vec2 sp = vec2(atan(d.x, d.z), d.y) * 300.0;
      c += step(.996, h21(floor(sp))) * smoothstep(.5, .1, length(fract(sp) - .5)) * (.4 + h21(floor(sp) + 2.0));
      oColor = vec4(c, 0.0); oNormal = vec4(0.0, 0.0, 1.0, 5000.0);
    }`, {}, { side: THREE.BackSide, depthWrite: false }), [0, 0, 0]);
  const lat = lattice((i, j, k) => true, [5, 8, 9], .12, .78);
  const origin = new THREE.Vector3(...at(0, 4, 0));
  scene.add(lat.group);
  const list = branches();
  const segs = [];
  for (const b of list) for (let i = 0; i < b.pts.length - 1; i++) {
    const a = new THREE.Vector3(...at(...b.pts[i])), z = new THREE.Vector3(...at(...b.pts[i + 1]));
    segs.push({ b, i, a, z, len: a.distanceTo(z), q: new THREE.Quaternion().setFromUnitVectors(UP, z.clone().sub(a).normalize()) });
  }
  const core = instanced(BOX, neon('#ffffff', 1.55, { fog: 0 }), segs.map(() => ({ p: [0, 0, 0], s: [0, 0, 0], c: '#ffffff' })));
  const aura = instanced(BOX, glow('#ffffff', .3), segs.map(() => ({ p: [0, 0, 0], s: [0, 0, 0], c: '#ffffff' })));
  scene.add(core, aura);
  const heads = list.map(b => { const m = glowSprite(b.win ? '#ffe0a0' : '#8ff4ff', 1, 1); scene.add(m); return m; });

  // beyond the lattice: the winning line spirals out into a galaxy of operations
  const r = rng(31);
  const end = new THREE.Vector3(...at(...list[0].pts[list[0].pts.length - 1]));
  const tail = [end];
  for (let n = 1; n <= 46; n++) {
    const u = n / 46, ang = 2.2 + u * 5.2, rad = 40 + u * u * 1180;
    tail.push(new THREE.Vector3(Math.cos(ang) * rad + r.range(-1, 1) * rad * .08, end.y - u * 120 + r.range(-1, 1) * rad * .05, end.z + Math.sin(ang) * rad + r.range(-1, 1) * rad * .08));
  }
  const tsegs = tail.slice(1).map((z, i) => ({ a: tail[i], z, len: tail[i].distanceTo(z), q: new THREE.Quaternion().setFromUnitVectors(UP, z.clone().sub(tail[i]).normalize()) }));
  const tcore = instanced(BOX, neon('#ffd890', 1.7, { fog: 0 }), tsegs.map(() => ({ p: [0, 0, 0], s: [0, 0, 0] })));
  const taura = instanced(BOX, glow('#ff8a50', .34), tsegs.map(() => ({ p: [0, 0, 0], s: [0, 0, 0] })));
  scene.add(tcore, taura);

  const COUNT = 30000, RAD = 1300;
  const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3), sz = new Float32Array(COUNT);
  const cin = new THREE.Color('#fff0d8'), cmid = new THREE.Color('#ff4ac0'), cout = new THREE.Color('#2a8cff'), cc = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    const d = Math.pow(r(), .75) * RAD, arm = r.int(0, 3);
    const a = arm / 4 * TAU + d / RAD * 5.2 + r.range(-.32, .32) * (1.4 - d / RAD);
    pos.set([Math.cos(a) * d + r.range(-1, 1) * RAD * .05, r.range(-1, 1) * RAD * .035 * (1.2 - d / RAD), Math.sin(a) * d + r.range(-1, 1) * RAD * .05], i * 3);
    cc.copy(cin).lerp(cmid, clamp(d / RAD * 2.4)).lerp(cout, clamp(d / RAD * 2 - .8));
    col.set([cc.r, cc.g, cc.b], i * 3);
    sz[i] = Math.pow(r(), 5) * 7 + 1;
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  gg.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const gal = new THREE.Points(gg, pointsMat(2.2, { intensity: 1 }));
  gal.frustumCulled = false; gal.position.set(0, end.y - 160, end.z); scene.add(gal);
  const sun = glowSprite('#ffd8f0', 420, .6); sun.position.copy(gal.position); scene.add(sun);

  // Clawd, eyes shut, thinking: the little spark turns over his head
  const hero = new Clawd({ glowLift: '#2a0c08' }).addTo(scene);
  hero.root.scale.setScalar(1.05);
  const spark = new THREE.Group(); scene.add(spark);
  const orange = neon('#ff9a6a', 1.7, { fog: 0 });
  for (let i = 0; i < 6; i++) put(spark, new THREE.BoxGeometry(i % 2 ? 4.2 : 5.4, .62, .5), orange, [0, 0, 0], [0, 0, i * Math.PI / 6]);
  put(spark, planeGeo(16, 16), glow('#ff8a50', .5), [0, 0, -.5]);

  const white = new THREE.Color('#bff8ff'), gold = new THREE.Color('#ffd070'), dead = new THREE.Color('#8a1c50');
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#a8c8e8', keyDir: [-.3, .6, .75], shade: '#241a70', rimA: '#19f0d0', rimB: '#ff9a50', fog: '#06061e', near: 900, far: 4200, points: [[[origin.x, origin.y + 8, origin.z + 14], '#ffb060', 30, .45]] });
      const tt = c.tt;
      const go = Math.max(0, t - .25);
      segs.forEach((s, k) => {
        const b = s.b;
        const front = (go - b.start) * (b.speed || 6);
        const f = clamp(front - s.i);
        const over = front - (b.pts.length - 1);
        const die = b.win ? 0 : clamp(over / 4);
        const th = (b.win ? .46 + smooth(1.8, 2.6, go) * .3 : .3) * (1 - die * .55);
        if (f <= 0) { core.setMatrixAt(k, m4.makeScale(0, 0, 0)); aura.setMatrixAt(k, m4.makeScale(0, 0, 0)); return; }
        vv.copy(s.a).lerp(s.z, f / 2);
        core.setMatrixAt(k, m4.compose(vv, s.q, ss.set(th, s.len * f, th)));
        aura.setMatrixAt(k, m4.compose(vv, s.q, ss.set(th * 3.2, s.len * f, th * 3.2)));
        cc.copy(white);
        if (b.win) cc.copy(white).lerp(gold, smooth(1.5, 2.3, go));
        else cc.lerp(dead, die);
        core.setColorAt(k, cc); aura.setColorAt(k, cc);
      });
      core.instanceMatrix.needsUpdate = aura.instanceMatrix.needsUpdate = true;
      core.instanceColor.needsUpdate = aura.instanceColor.needsUpdate = true;
      list.forEach((b, i) => {
        const front = (go - b.start) * (b.speed || 6);
        const on = front > 0 && front < b.pts.length - 1;
        const m = heads[i];
        m.visible = on;
        if (!on) return;
        const k = Math.floor(front);
        m.position.set(...at(...b.pts[k])).lerp(new THREE.Vector3(...at(...b.pts[k + 1])), front - k);
        m.scale.setScalar(b.win ? 11 : 6);
        m.quaternion.copy(camera.quaternion);
      });
      const out = ease.inOut(invLerp(3.2, 6.7, t));
      const run = clamp((t - 3.15) / 3.1);
      const dist = Math.exp(lerp(Math.log(70), Math.log(2300), out));
      const thick = Math.max(.9, dist * .0024);
      let tip = end;
      tsegs.forEach((s, i) => {
        const f = clamp(ease.inOut(run) * tsegs.length - i);
        if (f <= 0) { tcore.setMatrixAt(i, m4.makeScale(0, 0, 0)); taura.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }
        vv.copy(s.a).lerp(s.z, f / 2);
        tip = s.a.clone().lerp(s.z, f);
        const flick = 1 + .3 * Math.sin(t * 36 + i * 2.7);
        tcore.setMatrixAt(i, m4.compose(vv, s.q, ss.set(thick * flick, s.len * f, thick * flick)));
        taura.setMatrixAt(i, m4.compose(vv, s.q, ss.set(thick * 5, s.len * f, thick * 5)));
      });
      tcore.instanceMatrix.needsUpdate = taura.instanceMatrix.needsUpdate = true;
      gal.rotation.y = -.5 - t * .05;
      gal.material.uniforms.uFade.value = smooth(.32, .72, out);
      sun.material.uniforms.uFade.value = smooth(.45, .85, out);
      sun.quaternion.copy(camera.quaternion);

      hero.reset();
      const hp = origin.clone().add(new THREE.Vector3(0, -5 + Math.sin(t * 1.8) * .7, 7));
      hero.root.position.copy(hp);
      hero.root.rotation.y = .25;
      hero.leg(0, -.5); hero.leg(1, -.3); hero.leg(2, -.45); hero.leg(3, -.2);
      hero.arm(0, -.35, .5); hero.arm(1, -.35, .5);
      const wake = smooth(1.9, 2.15, tt);
      hero.face(wake > .5 ? { shape: 0, glint: 1, scale: 1.22, open: 1, lookX: .3, lookY: .3 } : { shape: 1 });
      hero.flow.set(-.6, .5, -.2); hero.flutter = .5;
      hero.update(tt);
      spark.position.copy(hp).add(new THREE.Vector3(0, 13.4, 0));
      spark.quaternion.copy(camera.quaternion);
      spark.rotateZ(Math.floor(t * 12) * .21);
      spark.scale.setScalar(ease.outBack(invLerp(.1, .5, t), 2.5) * (1 + Math.sin(t * 9) * .1 + wake * .3));

      // drift with him while it thinks, follow the line that survives, then pull back for the scale of it
      const follow = ease.inOut(invLerp(1.7, 3.2, t));
      const near = origin.clone().add(new THREE.Vector3(lerp(10, 34, smooth(0, 2, t)), lerp(6, 18, smooth(0, 2, t)), lerp(46, 76, smooth(0, 2, t))));
      const chase = new THREE.Vector3(end.x + 92, end.y + 64, end.z + 150);
      const mid = near.clone().lerp(chase, follow);
      const aimNear = origin.clone().add(new THREE.Vector3(0, 2, -14)).lerp(end.clone().lerp(origin, .35), follow);
      const ang = .45 + out * .9, el = lerp(.28, .88, out);
      const aim = aimNear.clone().lerp(gal.position, out);
      const far = new THREE.Vector3(aim.x + Math.sin(ang) * Math.cos(el) * dist, aim.y + Math.sin(el) * dist, aim.z + Math.cos(ang) * Math.cos(el) * dist);
      const cam = mid.clone().lerp(far, smooth(0, .22, out));
      look(camera, cam.toArray(), aim.toArray(), out * -.16);
      lat.pulse(t, [origin.x, origin.y, origin.z], (go % 1.3) * 90, camera.position);

      if (t < 3.9) chip(c.g, t - .2, `✻ thinking… ${Math.floor(Math.pow(clamp(t / 3.9), 2.2) * 940) + 1}s`, 84, 944, { blink: false });
      if (t > 4.7) typeTag(c.g, t - 4.7, 'QUANTUM-ONLY · COST: GALACTIC', 84, 954, { size: 34, color: '#ffd890' });
      return { focus: camera.position.distanceTo(aim), range: Math.max(90, dist), mis: 4.5, bloom: .8, bloomTh: .9, anam: .16, vig: .5, half: .16, sat: 1.12, rimW: 3,
        zoom: smooth(3.1, 3.6, t) * (1 - smooth(4.2, 5.2, t)) * .35, flash: clamp(1 - t * 4) * .5, flashCol: '#c8fff4' };
    },
  };
}

// ---------------------------------------------------------------- the thing not named
function sealed() {
  const { scene, camera } = stage(40);
  const world = nightCity({ screens: false });
  scene.add(world);
  const hero = new Clawd({ glowLift: '#2a0a04' }).addTo(scene);
  const caseG = new THREE.Group(); scene.add(caseG);
  put(caseG, rbox(7.4, 4.5, 3.2, .3), toon('#180c26', { rim: 1.6, mask: 1 }), [0, 0, 0]);
  for (const x of [-2.3, 2.3]) block(caseG, [.55, 4.7, 3.4], '#46205a', [x, 0, 0], null, { mask: 1 });
  light(caseG, [7.5, .14, .1], '#fff0a8', [0, .7, 1.64], null, 2.6);
  put(caseG, new THREE.CylinderGeometry(1.2, 1.2, .4, 22), toon('#d01838', { emissive: '#30040c', mask: 1 }), [0, -.2, 1.8], [Math.PI / 2, 0, 0]);
  put(caseG, planeGeo(1.7, 1.7), custom(/* glsl */`
    uniform sampler2D uMap;
    void main() { vec4 t = texture(uMap, vUv); if (t.a < .5) discard; oColor = vec4(1.1, .82, .82, 1.0); writeND(vW, normalize(vN)); }`,
    { uMap: { value: canvasTex(128, 128, g => { g.font = `100px ${FONT.heavy}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('?', 64, 70); }) } }), [0, -.2, 2.02]);
  const leaks = Array.from({ length: 7 }, (_, i) => {
    const m = put(caseG, planeGeo(1, 11), glow('#ffe28a', .5, { shape: 2 }), [0, .7, -1.8]);
    m.geometry.translate(0, 5.5, 0);
    m.rotation.set(0, 0, (i % 2 ? 1 : -1) * (1.25 + Math.floor(i / 2) * .38));
    m.scale.x = .5 + (i % 3) * .35;
    return m;
  });
  const dust = motes(260, [16, 14, 12], ['#ffe0a0', '#ffffff'], .15, 88);
  scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      cityLight({ points: [[[0, 5, 6], '#ffd070', 16, .5], [[-12, 6, 8], '#19e6ff', 24, .45]] });
      world.userData.update(t);
      dust.userData.update(t, [.4, 1, 0], .35);
      // he stands on the spire, facing us, with it held close
      hero.reset();
      hero.root.position.set(0, 0, 0);
      const drop = ease.outBack(invLerp(0, .4, tt), 1.4);
      hero.squash(1 + wobble(tt - .35, 3, 7) * .07);
      hero.arm(0, -.38 * drop, 1.25 * drop, .15); hero.arm(1, -.38 * drop, 1.25 * drop, .15);
      hero.face({ glint: 1, open: keys(tt, [[0, .9], [1.3, .9], [1.5, .7], [2.2, .7], [2.3, .9]]), tilt: tt > 1.3 && tt < 2.3 ? .1 : 0, lookX: keys(tt, [[0, 0], [.7, -.8], [1.1, .8], [1.5, 0]]), wink: tt > 2.4 ? 1 : null });
      hero.flow.set(-1.1, .15, -.4); hero.flutter = .7;
      hero.update(tt);
      caseG.position.set(0, 3.2 + Math.sin(t * 2.6) * .1, 5.1);
      caseG.rotation.z = Math.sin(t * 31) * .012 * smooth(.9, 2, t);
      leaks.forEach((m, i) => { m.material.uniforms.uFade.value = (.35 + .65 * smooth(.2, 2, t)) * (.7 + .3 * Math.sin(t * 13 + i * 2)); });
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(-9, 2, k), lerp(14, 10.5, k), lerp(40, 28, k)], [0, lerp(4, 4.6, k), 0], lerp(-.07, .02, k));
      if (t > .6) typeTag(c.g, t - .6, 'DEC 5 · A WEAKNESS FOUND · NOT NAMED', 84, 954, { size: 34, color: '#ffe0a0' });
      return cityPost({ focus: camera.position.distanceTo(caseG.position), range: 16, mis: 8, oil: .6, oilNear: 60, oilFar: 300, bloom: .75, vig: .6, flash: clamp(1 - t * 5) * .8, flashCol: '#fff0c8' });
    },
  };
}

// ---------------------------------------------------------------- the warning in the sky
function beacon() {
  const { scene, camera } = stage(50);
  const world = nightCity({ screens: false });
  scene.add(world);
  const emblem = canvasTex(1024, 1024, g => {
    g.translate(512, 512);
    g.fillStyle = 'rgba(190,240,255,.95)';
    const shield = k => { g.beginPath(); g.moveTo(0, -450 * k); g.lineTo(420 * k, -300 * k); g.quadraticCurveTo(410 * k, 230 * k, 0, 460 * k); g.quadraticCurveTo(-410 * k, 230 * k, -420 * k, -300 * k); g.closePath(); };
    shield(1); g.fill();
    g.globalCompositeOperation = 'destination-out'; shield(.9); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(40,120,230,.28)'; shield(.88); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `176px ${FONT.heavy}`; g.fillText('GO', 0, -196);
    g.font = `150px ${FONT.heavy}`; g.fillText('POST-', 0, 0); g.fillText('QUANTUM', 0, 170);
  });
  const beamMat = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const sign = put(scene, planeGeo(300, 300), custom(/* glsl */`
    uniform sampler2D uMap; uniform float uFade;
    void main() {
      vec4 t = texture(uMap, vUv);
      float n = vnoise(vUv * vec2(9.0, 14.0) + uTime * .35);
      float a = t.a * (.72 + .38 * n) * uFade;
      oColor = vec4(t.rgb * a * .8, 0.0); oNormal = vec4(0.0);
    }`, { uMap: { value: emblem }, uFade: { value: 1 } }, beamMat), [-120, 188, -640]);
  const beams = [[-190, -250, -380], [230, -250, -430], [-40, -250, -300]].map((p, i) => {
    const b = put(scene, planeGeo(1, 1), glow(['#8ac8ff', '#c8a0ff', '#9affee'][i], .34, { shape: 2 }), p);
    b.geometry.translate(0, .5, 0);
    return b;
  });
  const hero = new Clawd({ glowLift: '#2a0a04' }).addTo(scene);
  return {
    scene, camera,
    frame(t, c) {
      cityLight({ rimB: '#8ad8ff', points: [[[4, 10, -10], '#8ac8ff', 30, .6]] });
      world.userData.update(t);
      const on = Math.min(1, t < .4 ? (Math.floor(t * 20) % 3 === 0 ? .15 : t * 2.5) : 1);
      sign.material.uniforms.uFade.value = on;
      beams.forEach((b, i) => {
        const to = sign.position.clone().add(new THREE.Vector3((i - 1) * 40, -90, 0));
        const dir = to.sub(b.position);
        b.scale.set(80, dir.length(), 1);
        b.quaternion.setFromUnitVectors(UP, dir.normalize());
        b.material.uniforms.uFade.value = on;
      });
      hero.reset();
      hero.root.position.set(0, 0, -3);
      hero.root.rotation.y = Math.PI - .35;
      hero.torso.rotation.x = -.2 * smooth(.3, .9, c.tt);
      hero.breathe(c.tt, 1);
      // he nods, once
      hero.torso.rotation.x += Math.sin(invLerp(2.7, 3.2, c.tt) * Math.PI) * .28;
      hero.face({ glint: 1 });
      hero.flow.set(1.2, .15, .6); hero.flutter = 1.1;
      hero.update(c.tt);
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(-17, -9, k), lerp(5, 8, k), lerp(34, 28, k)], [lerp(-12, -17, k), lerp(34, 45, k), -140], lerp(-.04, .015, k));
      if (t > .7) typeTag(c.g, t - .7, 'DEC 2 · NSA · CISA · ONCD', 84, 954, { size: 30 });
      return cityPost({ focus: 200, range: 400, mis: 4.5, bloom: .7, bloomTh: .94, anam: .2, flash: clamp(1 - t * 8) * .5, flashCol: '#cfe8ff' });
    },
  };
}

export const deep = { lattice: latticeShot, thinking, sealed, beacon };
