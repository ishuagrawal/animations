// Act 3 - the lock that held, the hairline in the new one, the thing not named, the warning.
import { block, boxGeo, chain, cylGeo, light, look, planeGeo, put, rbox, sky, stage, THREE } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { city, glowSprite, instanced, motes } from '../sets/city.js';
import { canvasTex, labelTexture, numberStone } from '../sets/art.js';
import { custom, glow, neon, pointsMat, screen, setLight, toon, wetFloor } from '../gfx/materials.js';
import { bigText, burst, caption, rays, sfx, splatter, stamp, typeTag, FONT } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spring, TAU, wobble } from '../core/util.js';

const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3();

// Black stone ziggurat of digits, rim-lit red: RSA-2048.
function colossusSet(scene) {
  const tex = numberStone({ base: '#12040f', glyph: '#7a1030', hot: '#ff6a7a', seed: 2048, cell: 34 });
  const mat = custom(/* glsl */`
    uniform sampler2D uMap; uniform float uPulse;
    void main() {
      vec3 N = normalize(vN);
      vec2 uv = abs(vLN.z) > .5 ? vW.xy : vW.zy;
      uv /= vec2(46.0, 92.0);
      vec3 base = texture(uMap, uv).rgb;
      vec3 c = shadeToon(base, N, vW, .8, 0.0);
      float hot = smoothstep(.35, .75, base.r);
      c += base * hot * (.5 + .5 * sin(uTime * 2.0 + uv.y * 30.0)) * .9;
      float scan = exp(-pow(fract(vW.y / 120.0 - uTime * .22) - .5, 2.0) * 900.0);
      c += vec3(.8, .05, .2) * scan * (.25 + hot) * uPulse;
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      writeND(vW, N);
    }`, { uMap: { value: tex }, uPulse: { value: 1 } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const g = new THREE.Group();
  const tiers = [[150, 44, 56, 0], [118, 62, 48, 44], [86, 80, 40, 106], [56, 70, 32, 186], [30, 56, 22, 256]];
  for (const [w, h, d, y] of tiers) {
    put(g, boxGeo(w, h, d), mat, [0, y + h / 2, 0]);
    light(g, [w + 1, 1.1, 1], '#ff1f4f', [0, y + h, d / 2], null, 1.8);
    for (const s of [-1, 1]) {
      light(g, [.9, h, .9], '#c0103c', [s * w / 2, y + h / 2, d / 2], null, 1.2);
      block(g, [w * .08, h * 1.04, 3], '#10030c', [s * w * .27, y + h / 2, d / 2 + 1]);
    }
  }
  put(g, planeGeo(64, 17), screen(labelTexture('RSA-2048', { w: 1024, h: 272, color: '#ffe8ec', bg: '#2a0310', border: '#ff1f4f', glowCol: '#ff1f4f' }), { intensity: 1.15, scan: .15, fog: .3 }), [0, 58, 28.6]);
  scene.add(g);
  return { g, mat };
}

function colossus() {
  const { scene, camera } = stage(52);
  sky(scene, { top: '#14020e', mid: '#5a0622', low: '#c3103a', cloud: '#ff2a52', stars: .12, clouds: .75 });
  const { g, mat } = colossusSet(scene);
  g.position.z = -148;
  g.scale.set(1.35, 1.3, 1.0);
  put(scene, new THREE.PlaneGeometry(900, 900), wetFloor({ base: '#1c0612', streaks: [[0, -120, 14, '#ff1f4f'], [-50, -120, 5, '#a0103a'], [50, -120, 5, '#a0103a']] }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  // the broken little one lies at its feet, for scale
  const small = numberStone({ seed: 896, w: 256, h: 512 });
  for (const s of [-1, 1]) {
    put(scene, boxGeo(7, 20, 5), toon('#3a3a9c', { rim: 1.4 }), [s * 24, 6, -58], [0, s * .3, s * .85]);
    light(scene, [.4, 20, .4], s < 0 ? '#ff2bb0' : '#19e6ff', [s * 21.4, 8.2, -55.4], [0, 0, s * .85], 2);
  }
  for (const [x, z] of [[-78, -70], [80, -60], [-110, -140], [116, -150]]) {
    block(scene, [6, 150, 6], '#16040f', [x, 75, z]);
    chain(scene, [x, 150, z], [x * .35, 96, -130], 3.4, '#3a0a1c');
  }
  const hero = new Clawd({ glowLift: '#000000' }).addTo(scene);
  hero.skin.uniforms.uColor.value.set('#3a0c18');
  const embers = motes(700, [90, 70, 70], ['#ff2547', '#ff7a5a', '#ffd0a0'], .5, 44);
  embers.position.set(0, 60, -40);
  scene.add(embers);
  const beams = [-1, 1].map(s => {
    const b = put(scene, planeGeo(30, 340), glow('#ff2a5a', .28, { shape: 2 }), [s * 120, 170, -190]);
    return b;
  });
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#8a2040', keyDir: [0, .3, 1], shade: '#2a0620', amb: '#100208', rimA: '#ff1f4f', rimB: '#ff8a5a', rimDirA: [-.8, .6, -.2], rimDirB: [.8, .5, -.2], fog: '#4a0620', near: 160, far: 620,
        points: [[[0, 20, -100], '#ff1f4f', 90, .8], [[0, 8, -34], '#ff2bb0', 24, .5]] });
      const tt = c.tt;
      const tilt = ease.inOut(invLerp(.25, 2.5, t));
      mat.uniforms.uPulse.value = .4 + tilt;
      embers.userData.update(t, [1, 4, 0], 1.2);
      beams.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (.32 + Math.sin(t * .9 + i) * .12); });
      hero.reset();
      hero.root.position.set(0, 0, -16);
      hero.root.rotation.y = Math.PI;
      // the slow realisation: lean back to see the top
      hero.torso.rotation.x = -.34 * ease.inOut(invLerp(1.2, 2.2, tt));
      hero.breathe(tt, .8);
      hero.arm(1, -.45 * ease.out(invLerp(1.7, 2.3, tt)));
      hero.gaunt(true, 1, .2, tt);
      hero.flow.set(1.1, .25, .5); hero.flutter = 1.0;
      hero.update(tt);
      look(camera, [lerp(4, 0, tilt), lerp(11, 3, tilt), lerp(30, 56, tilt)], [0, lerp(6, 118, tilt), -120], lerp(-.03, .07, tilt), lerp(44, 62, tilt));
      typeTag(c.g, t - 1.35, 'RSA-2048  //  617 DIGITS', 86, 76, { size: 32, color: '#ff8aa0' });
      caption(c.g, t - 1.95, 'THEN CAME THE BIG ONE.', 1830, 930, { align: 'right', size: 62, fill: '#ff2f52', color: '#ffffff', shadow: '#0a0618', shadow2: '#ffe94a' });
      return { focus: 150, range: 160, mis: 8, bloom: 1.0, vig: .68, ca: .02, lift: [.03, 0, .01] };
    },
  };
}

// ---------------------------------------------------------------- tink
function tink() {
  const { scene, camera } = stage(38);
  sky(scene, { top: '#14020e', mid: '#4a0520', low: '#a80c34', cloud: '#e0224a', stars: .1, clouds: .6 });
  const tex = numberStone({ base: '#1a0512', glyph: '#8a1434', hot: '#ff6a7a', seed: 4096, cell: 48 });
  const wall = put(scene, boxGeo(40, 120, 70), custom(/* glsl */`
    uniform sampler2D uMap; uniform float uHit;
    void main() {
      vec3 N = normalize(vN);
      vec2 uv = (abs(vLN.x) > .5 ? vW.zy : vW.xy) / vec2(24.0, 48.0);
      vec3 base = texture(uMap, uv).rgb;
      vec3 c = shadeToon(base, N, vW, .8, 0.0) + base * smoothstep(.35, .75, base.r) * .8;
      float d = length(vW.zy - vec2(0.0, 8.6));
      c += vec3(1.0, .35, .45) * exp(-pow(d - uHit * 34.0, 2.0) * .6) * step(.001, uHit) * (1.0 - uHit) * 2.2;
      oColor = vec4(fogged(c, vW, 1.0), 0.0); writeND(vW, N);
    }`, { uMap: { value: tex }, uHit: { value: 0 } }), [32, 50, -12]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  light(scene, [1, 120, 1], '#ff1f4f', [12, 50, 23], null, 1.8);
  put(scene, new THREE.PlaneGeometry(400, 400), wetFloor({ base: '#250a1a', streaks: [[11, 4, 3, '#ff1f4f'], [-40, -60, 8, '#a0103a'], [-8, -70, 5, '#ff4a6a']] }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i++) block(scene, [6, 30 + (i % 3) * 18, 6], '#1c0512', [-60 + i * 11, 18, -80 - (i % 2) * 20]);
  const hero = new Clawd({ glowLift: '#14040a' }).addTo(scene);
  const shards = [1, -1].map(s => {
    const g = new THREE.Group();
    block(g, [4.2, .6, .34], '#d9ef8a', [0, 0, 0], null, { emissive: '#2a3008' });
    light(g, [2.8, .1, .1], s > 0 ? '#ff2bb0' : '#19e6ff', [0, 0, .22]);
    scene.add(g);
    return g;
  });
  const HIT = .9, BREAK = 1.27, LAND = 2.12;
  const path = t => {
    if (t < .55) return [lerp(-24, -9, ease.in(t / .55)), 0, 0];
    if (t < HIT) { const u = invLerp(.55, HIT, t); return [lerp(-9, 1.2, u), Math.sin(u * Math.PI * .62) * 4.6, 0]; }
    if (t < BREAK) return [1.2, Math.sin(Math.PI * .62) * 4.6, 0];
    const u = clamp((t - BREAK) / (LAND - BREAK));
    return [lerp(1.2, -12, u), lerp(4.37, 0, u) + Math.sin(u * Math.PI) * 10, u * 3];
  };
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#ffb0a8', keyDir: [-.4, .6, .7], shade: '#4a1050', rimA: '#ff1f4f', rimB: '#ffb08a', rimDirA: [1, .3, -.1], rimDirB: [-1, .4, -.1], fog: '#4a0620', near: 90, far: 300,
        points: [[[8, 9, 8], '#ff3a60', 26, .6]] });
      const tt = c.tt;
      const p = path(tt);
      hero.reset();
      hero.root.position.set(p[0], p[1], p[2]);
      hero.root.rotation.set(0, .75, 0);
      let eyes = { glint: 1, tilt: .42, open: .8, brow: 1 };
      if (tt < .55) { hero.run(tt * 3.4, 1.1); hero.torso.rotation.x = .3; hero.arm(1, .35, .6); }
      else if (tt < HIT) {
        hero.root.rotation.z = -.2;
        hero.arm(1, .15, .6, 1.2); hero.arm(0, .8, -.9);
        hero.leg(0, -.9, -.3); hero.leg(1, -.4); hero.leg(2, .5); hero.leg(3, 1.0, .3);
        eyes = { shape: 3 };
      } else if (tt < BREAK) {
        hero.root.rotation.z = -.1;
        hero.arm(1, .15, .6, 1.2); hero.arm(0, .1, 0);
        const buzz = Math.sin(t * 90) * Math.exp(-(t - HIT) * 3) * .22;
        hero.root.position.x += buzz;
        hero.squash(1 + buzz * .25);
        eyes = tt < 1.05 ? { shape: 0, scale: 1.0, glint: 1 } : { shape: 0, scale: .6, glint: 0 };
      } else if (tt < LAND) {
        const u = (tt - BREAK) / (LAND - BREAK);
        hero.root.position.y += BODY_PIVOT * (1 - Math.cos(u * Math.PI)) * .5;
        hero.root.rotation.set(0, .75 - u * .6, u * Math.PI);
        hero.arm(0, .9, Math.sin(tt * 20) * .3); hero.arm(1, .9, 0);
        for (let i = 0; i < 4; i++) hero.leg(i, Math.sin(tt * 24 + i * 1.7) * .7);
        eyes = { shape: 2 };
      } else {
        const a = tt - LAND;
        hero.root.position.set(-12, 7.9, 3);
        hero.root.rotation.set(0, .15, Math.PI);
        hero.squash(1 - Math.exp(-a * 9) * .3 + wobble(a, 3, 6) * .1);
        hero.leg(0, wobble(a, 4, 4) * .5, -.25); hero.leg(3, -wobble(a, 4, 4) * .5, .25);
        hero.arm(0, -.2); hero.arm(1, -.2);
        eyes = { shape: 2 };
      }
      hero.face(eyes);
      hero.gaunt(true, tt < BREAK ? 1 : .0, tt < HIT ? .8 : 0, tt);
      hero.flow.set(tt < HIT ? -1.5 : tt < BREAK ? .4 : 1.2, tt < BREAK ? .2 : .8, .1); hero.flutter = tt > HIT && tt < BREAK ? .25 : 1.2;
      hero.update(tt);
      wall.material.uniforms.uHit.value = invLerp(HIT, 1.8, t);
      shards.forEach((g, i) => {
        const a = tt - BREAK;
        g.visible = a >= 0;
        let y = 8.8 + (i ? -.7 : .7) + (13 - i * 3) * a - 24 * a * a;
        let x = 11 - (6 + i * 7) * a, spin = (i ? -13 : 17) * a;
        if (y < .4) { y = .4; spin = i ? .15 : -.1; x = 11 - (6 + i * 7) * .85; }
        g.position.set(x, y, 3 + i * 3);
        g.rotation.set(0, i * .4, spin);
      });
      const bang = t > HIT ? Math.exp(-(t - HIT) * 16) : 0;
      const thud = t > LAND ? Math.exp(-(t - LAND) * 10) : 0;
      const sh = shake(t, bang * .25 + thud * .9, 28, 2);
      const push = ease.out(invLerp(HIT, HIT + .08, t)) * (1 - ease.inOut(invLerp(BREAK - .02, BREAK + .3, t)));
      look(camera, [-7 + push * 12 + sh[0], 8 + push * 1.6 + sh[1], 46 - push * 26], [-3 + push * 11, 7 + push * 1.8, 0], -.04 + push * .09);
      if (t > HIT && t < BREAK + .15) {
        const g = c.g, a = t - HIT;
        burst(g, 1030, 500, 96 * ease.outBack(clamp(a / .1)), 4, '#ffffff', { n: 7, inner: .18 });
        bigText(g, 'tink.', 760, 300, { size: 120, fill: '#ffffff', face: FONT.marker, off: 5, rot: -.08, scale: spring(a, 4, 12) });
      }
      sfx(c.g, t - BREAK, 'SNAP', 1380, 330, { size: 120, back: '#19e6ff', dur: .55 });
      sfx(c.g, t - LAND, 'FWUMP', 760, 330, { size: 150, back: '#6b3bff', dur: .4, rot: .08 });
      // the instant of contact holds as a flat two-ink freeze
      const frozen = t > HIT && t < HIT + .09;
      return { focus: camera.position.distanceTo(hero.root.position), range: 22, mis: 9, bloom: .85, ca: .016 + bang * .04, impact: frozen ? 1 : 0, impA: '#14020e', impB: '#ff1f4f', impC: '#ffffff',
        speed: t < HIT ? .55 : 0, speedC: [.75, .5], shake: [sh[2] * 12, 0], vig: .6 };
    },
  };
}
const BODY_PIVOT = 8;

// ---------------------------------------------------------------- still standing
function standing() {
  const { scene, camera } = stage(36);
  put(scene, new THREE.PlaneGeometry(300, 300), custom(/* glsl */`
    void main() {
      vec2 p = vW.xz;
      vec3 base = vec3(.20, .045, .12);
      vec2 tile = abs(fract(p / 7.0) - .5);
      base *= .8 + .35 * h21(floor(p / 7.0));
      base *= 1.0 - smoothstep(.47, .495, max(tile.x, tile.y)) * .6;
      vec3 c = base + vec3(.9, .1, .22) * exp(-dot(p - vec2(8.0, -6.0), p - vec2(8.0, -6.0)) * .0016) * .5;
      c = mix(c, c * .5, benday(smoothstep(8.0, 40.0, length(p)) * .7, 10.0, .4));
      // spider-web fracture from the fall
      float r = length(p), a = atan(p.y, p.x);
      float radial = smoothstep(.05, .0, abs(fract(a * 1.75 + vnoise(vec2(r * .5, a * 3.0)) * .35) - .5) * r * .12) * smoothstep(17.0, 6.0, r);
      float rings = smoothstep(.12, .0, abs(fract((r + vnoise(vec2(a * 5.0, 1.0)) * 1.6) / 3.4) - .5) - .01) * smoothstep(14.0, 7.0, r) * step(5.0, r);
      c = mix(c, vec3(1.0, .45, .55), max(radial, rings * .6) * .8);
      oColor = vec4(c, 0.0); writeND(vW, vec3(0.0, 1.0, 0.0));
    }`, {}), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const hero = new Clawd({ glowLift: '#14060a' }).addTo(scene);
  const blade = new THREE.Group();
  block(blade, [5, .5, 1], '#d9ef8a', [0, 0, 0], null, { emissive: '#2a3008' });
  light(blade, [3.4, .14, .14], '#ff2bb0', [0, .32, 0]);
  scene.add(blade);
  const r = rng(6);
  for (let i = 0; i < 46; i++) put(scene, new THREE.TetrahedronGeometry(r.range(.2, .8)), toon('#6a1a38'), [r.range(-18, 18), .3, r.range(-11, 11)], [r() * 3, r() * 3, r() * 3]);
  const dust = motes(220, [20, 8, 14], ['#ff9aa8', '#ffffff'], .16, 21);
  dust.position.y = 8; scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#b87878', keyDir: [-.55, .6, .55], shade: '#561048', rimA: '#ff1f4f', rimB: '#19e6ff', rimDirA: [1, .3, -.4], rimDirB: [-1, .3, .3], near: 300, far: 600,
        points: [[[12, 10, -8], '#ff2a50', 40, .9]] });
      const tt = c.tt;
      dust.userData.update(t, [0, -.8, 0], .3);
      hero.reset();
      // lying on his back, face to the ceiling
      hero.root.rotation.set(-Math.PI / 2, 0, .12);
      hero.root.position.set(0, 2.5, 5.2);
      const twitch = (tt > .75 && tt < 1.0) || (tt > 1.45 && tt < 1.62) ? Math.sin(t * 40) * .45 : 0;
      hero.leg(0, -.5, -.3); hero.leg(1, -.25 + twitch, -.08); hero.leg(2, -.3, .1); hero.leg(3, -.55, .32);
      hero.arm(0, .35, .1); hero.arm(1, -.3, .2);
      const blink = tt > 1.2 && tt < 1.34 ? .05 : .5;
      hero.face({ open: blink, glint: .6, lookX: tt > 1.34 ? .35 : 0, lookY: .1 });
      hero.flow.set(-1, 0, .35); hero.flutter = .18;
      hero.update(tt);
      const fall = invLerp(0, .22, tt);
      blade.position.set(11.5, lerp(24, .35, ease.in(fall)) + Math.max(0, wobble(tt - .22, 3, 9)) * 2, 3);
      blade.rotation.set(0, .6, (1 - fall) * 5 + wobble(tt - .22, 5, 8) * .3);
      const slam = t > .52 ? Math.exp(-(t - .52) * 10) : 0;
      const sh = shake(t, slam * .8, 28, 4);
      look(camera, [sh[0], 44 - c.u * 5, 17 + sh[1]], [0, 0, -4.6], .05 - c.u * .08);
      sfx(c.g, t - .2, 'clink', 1560, 320, { size: 90, dur: .35, plate: false, fill: '#ffffff' });
      stamp(c.g, t - .42, ['RSA-2048', 'STILL STANDING'], 960, 168, { size: 98, rot: -.05 });
      caption(c.g, t - 1.05, 'NO PROOF OF A BREAK EVER APPEARED.', 960, 920, { align: 'center', size: 56 });
      return { focus: 46, range: 18, mis: 9, bloom: .55, bloomTh: .92, ca: .016 + slam * .06, shake: [sh[2] * 16, sh[0] * 10], vig: .62 };
    },
  };
}

// ---------------------------------------------------------------- the post-quantum lattice
const A = [11, 0, 0], B = [2.6, 10, 0], C = [3.4, 1.6, -11.4];       // skewed basis
const latticePoint = (i, j, k) => [A[0] * i + B[0] * j + C[0] * k, A[1] * i + B[1] * j + C[1] * k, A[2] * i + B[2] * j + C[2] * k];

function lattice(scene, ni, nj, nk, thick = .13, bright = 1.5) {
  const nodes = [], edges = [];
  const cool = new THREE.Color('#19f0d0'), deep = new THREE.Color('#8a5bff'), tmp = new THREE.Color();
  for (let i = -ni; i <= ni; i++) for (let j = 0; j <= nj; j++) for (let k = 0; k <= nk; k++) {
    const p = latticePoint(i, j, k);
    tmp.copy(cool).lerp(deep, clamp(k / nk * .85 + j / nj * .35));
    const hex = '#' + tmp.getHexString();
    nodes.push({ p, s: [1, 1, 1], c: hex, ijk: [i, j, k] });
    for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
      if (i + di > ni || j + dj > nj || k + dk > nk) continue;
      const q = latticePoint(i + di, j + dj, k + dk);
      const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q);
      const mid = a.clone().add(b).multiplyScalar(.5);
      const len = a.distanceTo(b);
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      const e = new THREE.Euler().setFromQuaternion(quat);
      edges.push({ p: [mid.x, mid.y, mid.z], s: [thick, len, thick], r: [e.x, e.y, e.z], c: hex });
    }
  }
  const nodeMesh = instanced(new THREE.OctahedronGeometry(.78, 1), neon('#ffffff', bright, { fog: .8 }), nodes);
  const edgeMesh = instanced(boxGeo(1, 1, 1), neon('#ffffff', .62, { fog: .9 }), edges);
  scene.add(nodeMesh, edgeMesh);
  return {
    nodes, nodeMesh, edgeMesh,
    pulse(t, origin, front) {
      nodes.forEach((n, i) => {
        const d = Math.hypot(n.p[0] - origin[0], n.p[1] - origin[1], n.p[2] - origin[2]);
        const ring = front > 0 ? Math.exp(-((d - front) ** 2) / 30) : 0;
        const s = 1 + ring * 1.5 + Math.sin(t * 2.4 + d * .22) * .12;
        vv.set(...n.p); ss.setScalar(s);
        nodeMesh.setMatrixAt(i, m4.compose(vv, qq.identity(), ss));
      });
      nodeMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function latticeShot() {
  const { scene, camera } = stage(46);
  sky(scene, { top: '#02041a', mid: '#0a1450', low: '#0c4a6a', cloud: '#1a7a8c', stars: .9, clouds: .45 });
  const group = new THREE.Group(); scene.add(group);
  const lat = lattice(group, 5, 4, 8);
  group.position.set(0, 0, -22);
  put(scene, new THREE.PlaneGeometry(500, 500), wetFloor({ base: '#082236', streaks: [[0, -22, 2, '#19f0d0'], [11, -22, 2, '#19f0d0'], [-11, -22, 2, '#19c8ff'], [22, -33, 3, '#8a5bff'], [-22, -33, 3, '#8a5bff']], rough: .5 }), [0, -.9, 0], [-Math.PI / 2, 0, 0]);
  const signs = [['ML-KEM', -17, 17], ['ML-DSA', 17, 20]].map(([w, x, y], i) => put(scene, planeGeo(13, 3.6), screen(labelTexture(w, { w: 1024, h: 284, color: '#eafffb', bg: '#04283a', border: '#19f0d0', glowCol: '#19f0d0' }), { intensity: 1.0, scan: .25, fog: 0, seed: i }), [x, y, -14]));
  const hero = new Clawd({ glowLift: '#1a0808' }).addTo(scene);
  const touch = put(scene, planeGeo(1, 1), glow('#ffffff', 1.6), [0, 0, 0]);
  const ring = put(scene, planeGeo(1, 1), glow('#9affee', 1.4, { shape: 3 }), [0, 0, 0]);
  const dust = motes(420, [40, 24, 34], ['#19f0d0', '#8a5bff', '#ffffff'], .22, 64);
  dust.position.set(0, 18, -20); scene.add(dust);
  const TOUCH = 2.05;
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#9a8a98', keyDir: [-.3, .7, .6], shade: '#2a1a78', rimA: '#19f0d0', rimB: '#8a5bff', rimDirA: [-.4, .5, -.7], rimDirB: [1, .3, -.3], fog: '#082448', near: 60, far: 190,
        points: [[[0, 6, -18], '#19f0d0', 26, .8]] });
      const tt = c.tt;
      dust.userData.update(t, [0, 1.1, 0], .7);
      lat.pulse(t, [0, 10, 0], (t - TOUCH) * 75);
      const walk = invLerp(0, 1.45, tt);
      hero.reset();
      hero.root.position.set(lerp(-15, -5.5, ease.out(walk)), 0, lerp(-5, -17.4, ease.out(walk)));
      const face = ease.inOut(invLerp(1.2, 1.65, tt));
      hero.root.rotation.y = lerp(2.4, .75, face);
      if (walk < 1) hero.run(tt * 1.5, .5 * (1 - walk * .6)); else hero.breathe(tt, 1);
      const reach = ease.inOut(invLerp(1.5, TOUCH, tt));
      hero.arm(1, reach * .38, reach * .95, reach * .9);
      hero.face({ glint: 1, open: .95, lookX: reach * .5, lookY: reach * .35, scale: 1.08 });
      hero.flow.set(-.9, -.2, .5); hero.flutter = .55;
      hero.update(tt);
      hero.arms[1].updateMatrixWorld(true);
      const tip = hero.arms[1].localToWorld(new THREE.Vector3(3.6, 0, 0));
      const a = t - TOUCH;
      touch.position.copy(tip); touch.scale.setScalar(a < 0 ? 0 : 3 + Math.exp(-a * 5) * 14);
      ring.position.copy(tip); ring.scale.setScalar(a < 0 ? .001 : 2 + a * 40);
      ring.material.uniforms.uFade.value = a < 0 ? 0 : Math.exp(-a * 3);
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(17, 4, k), lerp(6, 9, k), lerp(26, 17, k)], [lerp(-3, -1, k), lerp(11, 8, k), -24], lerp(.06, -.02, k));
      touch.lookAt(camera.position); ring.lookAt(camera.position);
      typeTag(c.g, t - .3, 'THE NEW POST-QUANTUM LOCKS', 86, 76, { size: 32 });
      caption(c.g, t - .9, 'SO CLAWD TRIED THE NEXT ONE.', 90, 920, { size: 60, fill: '#9affee' });
      return { focus: camera.position.distanceTo(hero.root.position), range: 28, mis: 11, bloom: .8, bloomTh: .86, anam: .2, vig: .55, lift: [0, .012, .04],
        flash: (a > 0 && a < .08) ? .5 : 0, flashCol: '#c8fff4', black: 1 - smooth(0, .25, t) };
    },
  };
}

// ---------------------------------------------------------------- the crack runs out to a galaxy
function galaxy(count, radius, seed) {
  const r = rng(seed);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sz = new Float32Array(count);
  const inner = new THREE.Color('#fff0d8'), mid = new THREE.Color('#ff4ac0'), outer = new THREE.Color('#2a8cff'), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const d = Math.pow(r(), .75) * radius;
    const arm = r.int(0, 3);
    const a = arm / 4 * TAU + d / radius * 5.2 + r.range(-.32, .32) * (1.4 - d / radius);
    const spread = r.range(-1, 1) * radius * .05;
    pos.set([Math.cos(a) * d + spread, r.range(-1, 1) * radius * .035 * (1 - d / radius + .2), Math.sin(a) * d + r.range(-1, 1) * radius * .05], i * 3);
    const u = d / radius;
    c.copy(inner).lerp(mid, clamp(u * 2.4)).lerp(outer, clamp(u * 2 - .8));
    col.set([c.r, c.g, c.b], i * 3);
    sz[i] = Math.pow(r(), 5) * 7 + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const pts = new THREE.Points(g, pointsMat(2.2, { intensity: 1.0 }));
  pts.frustumCulled = false;
  return pts;
}

function galactic() {
  const { scene, camera } = stage(50, 1, 9000);
  put(scene, new THREE.SphereGeometry(4000, 24, 12), custom(/* glsl */`
    void main() {
      vec3 d = normalize(vW - cameraPosition);
      float n = vnoise(d.xy * 3.0 + d.z * 2.0) * .6 + vnoise(d.yz * 9.0) * .4;
      vec3 c = mix(vec3(.008, .006, .05), vec3(.07, .02, .18), smoothstep(.45, .8, n));
      c = mix(c, vec3(.02, .1, .2), smoothstep(.6, .85, vnoise(d.zx * 4.0 + 7.0)));
      c = mix(c, c * 2.2, benday(smoothstep(.55, .85, n) * .5, 9.0, .3));
      vec2 sp = vec2(atan(d.x, d.z), d.y) * 300.0;
      c += step(.996, h21(floor(sp))) * smoothstep(.5, .1, length(fract(sp) - .5)) * (.4 + h21(floor(sp) + 2.0));
      oColor = vec4(c, 0.0); oNormal = vec4(0.0, 0.0, 1.0, 5000.0);
    }`, {}, { side: THREE.BackSide, depthWrite: false }), [0, 0, 0]);
  const group = new THREE.Group(); scene.add(group);
  const lat = lattice(group, 3, 6, 6, .16, .95);
  group.position.set(0, -30, 34);
  const gal = galaxy(26000, 1250, 77);
  gal.position.y = -60; scene.add(gal);
  const core = glowSprite('#ffd8f0', 380, .6); core.position.y = -60; scene.add(core);
  // the crack: a zig-zag walking lattice edges, then leaping off into the dark
  const r = rng(31);
  let ijk = [0, 3, 6];
  const path = [new THREE.Vector3(...latticePoint(...ijk)).add(group.position)];
  for (let n = 0; n < 15; n++) {
    const ax = [0, 1, 2, 2][r.int(0, 3)];
    const next = ijk.slice();
    next[ax] += ax === 2 ? -1 : r.sign();
    next[0] = clamp(next[0], -3, 3); next[1] = clamp(next[1], 0, 6); next[2] = clamp(next[2], 0, 6);
    if (next.join() === ijk.join()) continue;
    ijk = next;
    path.push(new THREE.Vector3(...latticePoint(...ijk)).add(group.position));
  }
  let p = path[path.length - 1].clone();
  for (let n = 1; n <= 40; n++) {
    const u = n / 40;
    const ang = -1.2 + u * 5.4, rad = 60 + u * u * 1150;
    p = new THREE.Vector3(Math.cos(ang) * rad + r.range(-1, 1) * rad * .09, -30 + Math.sin(u * 7) * 40 + r.range(-1, 1) * rad * .05, Math.sin(ang) * rad + r.range(-1, 1) * rad * .09);
    path.push(p);
  }
  const segs = path.slice(1).map((b, i) => {
    const a = path[i];
    const mid = a.clone().add(b).multiplyScalar(.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return { mid, q, len: a.distanceTo(b), a, b };
  });
  const crack = instanced(boxGeo(1, 1, 1), neon('#ffffff', 1.7, { fog: 0 }), segs.map(() => ({ p: [0, 0, 0], s: [0, 0, 0] })));
  const halo = instanced(boxGeo(1, 1, 1), glow('#ff2bb0', .42), segs.map(() => ({ p: [0, 0, 0], s: [0, 0, 0] })));
  scene.add(crack, halo);
  const head = glowSprite('#ffffff', 10, 1.1); scene.add(head);
  return {
    scene, camera,
    frame(t, c) {
      setLight({ fog: '#04041c', near: 700, far: 3600 });
      const pull = ease.inOut(invLerp(.25, 3.3, t));
      const dist = Math.exp(lerp(Math.log(46), Math.log(2100), pull));
      gal.rotation.y = -.5 - t * .06;
      // the galaxy only appears once the camera has backed far enough off
      gal.material.uniforms.uFade.value = smooth(.3, .68, pull);
      core.material.uniforms.uFade.value = smooth(.4, .8, pull);
      lat.pulse(t, [0, 30, -68], (t % 1.2) * 90);
      const front = keys(t, [[0, 0], [1.1, 15, ease.inOut], [3.2, segs.length, ease.inOut]]);
      const thick = Math.max(.24, dist * .0024);
      let tipPos = path[0];
      segs.forEach((s, i) => {
        const f = clamp(front - i);
        if (f <= 0) { ss.set(0, 0, 0); vv.copy(s.mid); crack.setMatrixAt(i, m4.compose(vv, s.q, ss)); halo.setMatrixAt(i, m4.compose(vv, s.q, ss)); return; }
        const end = s.a.clone().lerp(s.b, f);
        tipPos = end;
        vv.copy(s.a).add(end).multiplyScalar(.5);
        const flick = 1 + .35 * Math.sin(t * 40 + i * 2.7);
        ss.set(thick * flick, s.len * f, thick * flick);
        crack.setMatrixAt(i, m4.compose(vv, s.q, ss));
        ss.set(thick * 5, s.len * f, thick * 5);
        halo.setMatrixAt(i, m4.compose(vv, s.q, ss));
      });
      crack.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true;
      head.position.copy(tipPos); head.scale.setScalar(thick * 9);
      const ang = .35 + pull * .9;
      const el = lerp(.12, .86, pull);
      const aim = new THREE.Vector3(0, lerp(0, -60, pull), lerp(-34, 0, pull));
      look(camera, [aim.x + Math.sin(ang) * Math.cos(el) * dist, aim.y + Math.sin(el) * dist, aim.z + Math.cos(ang) * Math.cos(el) * dist], [aim.x, aim.y, aim.z], pull * -.16);
      head.lookAt(camera.position); core.lookAt(camera.position);
      typeTag(c.g, t - .25, 'NOV 30  //  FOUND BY AN INTERNAL CLAUDE MODEL', 86, 76, { size: 32 });
      caption(c.g, t - 1.0, 'A REAL ATTACK. ON PAPER.', 90, 800, { size: 66, fill: '#9affee' });
      caption(c.g, t - 2.3, 'QUANTUM-ONLY. COST: GALACTIC.', 90, 910, { size: 76 });
      return { focus: dist, range: dist * 1.2, mis: 6, bloom: .75, bloomTh: .9, anam: .15, vig: .5, zoom: smooth(.2, .9, t) * (1 - smooth(1.4, 2.6, t)) * .25 };
    },
  };
}

// ---------------------------------------------------------------- the thing not named
function sealed() {
  const { scene, camera } = stage(38);
  put(scene, planeGeo(240, 140), custom(/* glsl */`
    void main() {
      vec2 p = vUv - vec2(.5, .56);
      vec3 c = vec3(.055, .008, .035);
      float cone = smoothstep(.2, .0, abs(p.x) - (.52 - vUv.y) * .34 - .02);
      c += vec3(.55, .02, .12) * exp(-length(p * vec2(2.4, 1.6)) * 3.0);
      c += vec3(.16, .0, .05) * cone;
      float slat = step(.55, fract(vUv.y * 26.0)) * smoothstep(.2, .45, abs(p.x));
      c += vec3(.12, .0, .05) * slat;
      c = mix(c, c * .45, benday(smoothstep(.1, .5, length(p)) * .6, 10.0, .35));
      oColor = vec4(c, 0.0); oNormal = vec4(0.0, 0.0, 1.0, 140.0);
    }`, {}), [0, 10, -46]);
  put(scene, new THREE.PlaneGeometry(200, 200), wetFloor({ base: '#1a0512', streaks: [[0, -4, 4, '#ff1f4f'], [-20, -30, 3, '#6b3bff'], [20, -30, 3, '#6b3bff']] }), [0, -.05, 0], [-Math.PI / 2, 0, 0]);
  const lamp = new THREE.Group(); lamp.position.set(0, 30, 0); scene.add(lamp);
  chain(lamp, [0, 14, 0], [0, -6, 0], 1);
  put(lamp, new THREE.ConeGeometry(3.6, 3, 20, 1, true), toon('#2a0a20', { side: THREE.DoubleSide, rim: 1.4 }), [0, -7, 0]);
  put(lamp, new THREE.SphereGeometry(1, 16, 10), neon('#ffe0c8', 3), [0, -8.2, 0]);
  put(lamp, planeGeo(26, 30), glow('#ff3a58', .2, { shape: 2 }), [0, -23, -1]);
  const hero = new Clawd({ glowLift: '#16040a' }).addTo(scene);
  // the sealed case
  const caseG = new THREE.Group(); scene.add(caseG);
  put(caseG, rbox(7.6, 4.6, 3.4, .3), toon('#12081c', { rim: 1.6 }), [0, 0, 0]);
  for (const x of [-2.4, 2.4]) block(caseG, [.55, 4.8, 3.6], '#3a1c48', [x, 0, 0]);
  light(caseG, [7.7, .12, .1], '#fff0a8', [0, .7, 1.74], null, 2.6);
  const seal = put(caseG, cylGeo(1.25, 1.25, .4, 20), toon('#d01838', { emissive: '#30040c' }), [0, -.2, 1.9], [Math.PI / 2, 0, 0]);
  put(caseG, planeGeo(1.7, 1.7), custom(/* glsl */`
    uniform sampler2D uMap;
    void main() { vec4 t = texture(uMap, vUv); if (t.a < .5) discard; oColor = vec4(1.1, .8, .8, 0.0); writeND(vW, normalize(vN)); }`,
    { uMap: { value: canvasTex(128, 128, g => { g.font = `100px ${FONT.heavy}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('?', 64, 70); }) } }), [0, -.2, 2.12]);
  const leaks = Array.from({ length: 7 }, (_, i) => {
    const m = put(caseG, planeGeo(1, 11), glow('#ffe28a', .3, { shape: 2 }), [0, .7, -1.9]);
    m.geometry.translate(0, 5.5, 0);
    m.rotation.set(0, 0, -1.2 + i * .4);
    m.scale.x = .5 + (i % 3) * .35;
    return m;
  });
  const dust = motes(300, [16, 14, 8], ['#ffb0a0', '#ffffff'], .15, 88);
  dust.position.y = 12; scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      setLight({ key: '#c07078', keyDir: [-.35, .8, .5], shade: '#3a0a44', rimA: '#ff1f4f', rimB: '#8a5bff', rimDirA: [-1, .5, -.2], rimDirB: [1, .5, -.2], near: 300, far: 600,
        points: [[[0, 6, 8], '#ffd070', 13, .3], [[0, 22, 2], '#ff5a60', 30, .35]] });
      dust.userData.update(t, [0, -.7, 0], .35);
      lamp.rotation.z = Math.sin(t * 2.1) * .06;
      hero.reset();
      hero.root.position.set(0, 0, 0);
      const drop = ease.outBack(invLerp(0, .35, tt), 1.4);
      hero.squash(1 + wobble(tt - .3, 3, 7) * .07);
      hero.arm(0, -.38 * drop, 1.25 * drop, .15); hero.arm(1, -.38 * drop, 1.25 * drop, .15);
      const wink = tt > 2.25 ? 1 : null;
      hero.face({ glint: 1, open: keys(tt, [[0, .9], [1.2, .9], [1.4, .55], [2.1, .55], [2.2, .85]]), tilt: tt > 1.2 && tt < 2.2 ? .25 : 0, lookX: keys(tt, [[0, 0], [.7, -.8], [1.1, .8], [1.5, 0]]), wink });
      hero.flow.set(-1, -.3, -.2); hero.flutter = .3;
      hero.update(tt);
      caseG.position.set(0, 3.3 + Math.sin(t * 2.6) * .1, 5.4);
      caseG.rotation.z = Math.sin(t * 31) * .012 * smooth(.9, 2, t);
      leaks.forEach((m, i) => { m.material.uniforms.uFade.value = (.4 + .6 * smooth(.2, 2, t)) * (.7 + .3 * Math.sin(t * 13 + i * 2)); });
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(-7, 2, k), lerp(14, 9, k), lerp(37, 27, k)], [0, lerp(7, 6, k), 0], lerp(-.08, .03, k));
      typeTag(c.g, t - .25, 'DEC 5  //  ANTHROPIC + OPENAI', 86, 76, { size: 32, color: '#ffc0a0' });
      caption(c.g, t - .6, ['WEAKNESSES FOUND IN CRYPTO', 'THE INTERNET USES TODAY.'], 90, 800, { size: 56 });
      stamp(c.g, t - 1.7, 'NOT NAMED', 1420, 300, { size: 128, rot: .09, color: '#ffe94a' });
      const slam = t > 1.82 ? Math.exp(-(t - 1.82) * 12) : 0;
      const sh = shake(t, slam, 28, 4);
      return { focus: camera.position.distanceTo(caseG.position), range: 14, mis: 10, bloom: .75, bloomTh: .9, vig: .72, ca: .018 + slam * .05, shake: [sh[0] * 14, sh[1] * 14] };
    },
  };
}

// ---------------------------------------------------------------- the warning in the sky
function beacon() {
  const { scene, camera } = stage(46);
  sky(scene, { top: '#03071e', mid: '#10205a', low: '#2a3a9a', cloud: '#2f58b8', stars: .35, clouds: 1 });
  const town = city({ seed: 404, half: 300, cell: 36, baseY: -70, hMin: 30, hMax: 105, signs: 110, billboards: 16, lit: .45, boost: .9,
    clear: (x, z) => (Math.abs(x) < 24 && z > -20 && z < 90) ? true : (z > -30 && z <= 90 && Math.abs(x) < 80) ? 62 : null });
  scene.add(town);
  const emblem = canvasTex(1024, 1024, (g) => {
    g.translate(512, 512);
    g.fillStyle = 'rgba(190,235,255,.95)';
    g.beginPath(); g.ellipse(0, 0, 500, 330, 0, 0, TAU); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.ellipse(0, 0, 462, 296, 0, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(40,110,220,.2)'; g.beginPath(); g.ellipse(0, 0, 455, 290, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `150px ${FONT.heavy}`; g.fillText('GO', 0, -150);
    g.font = `138px ${FONT.heavy}`; g.fillText('POST-QUANTUM', 0, 20);
    g.font = `150px ${FONT.heavy}`; g.fillText('NOW', 0, 175);
  });
  const sign = put(scene, planeGeo(150, 150), custom(/* glsl */`
    uniform sampler2D uMap; uniform float uFade;
    void main() {
      vec4 t = texture(uMap, vUv);
      float n = vnoise(vUv * vec2(9.0, 14.0) + uTime * .35);
      float a = t.a * (.72 + .38 * n) * uFade;
      oColor = vec4(t.rgb * a * .72, 0.0); oNormal = vec4(0.0);
    }`, { uMap: { value: emblem }, uFade: { value: 1 } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), [10, 146, -230]);
  const beam = put(scene, planeGeo(1, 1), glow('#8ac8ff', .32, { shape: 2 }), [0, 0, 0]);
  beam.geometry.translate(0, .5, 0);
  const others = [[-120, '#8a5bff'], [150, '#19e6ff']].map(([x, col]) => {
    const b = put(scene, planeGeo(16, 260), glow(col, .22, { shape: 2 }), [x, 40, -210]);
    return b;
  });
  const perch = new THREE.Group(); scene.add(perch);
  block(perch, [22, 70, 14], '#0a0a26', [-17, -31, 22]);
  light(perch, [22, .25, .3], '#19e6ff', [-17, 4.1, 29.2], null, 1.6);
  block(perch, [.5, 12, .5], '#0a0a26', [-26, 10, 20]);
  light(perch, [.7, .7, .7], '#ff2547', [-26, 16.2, 20], null, 2.4);
  const hero = new Clawd({ glowLift: '#000000' }).addTo(scene);
  hero.skin.uniforms.uColor.value.set('#4a1c30');
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#4a68c8', keyDir: [-.3, .6, .5], shade: '#161260', rimA: '#8ad8ff', rimB: '#ff1fb4', rimDirA: [.6, .7, -.4], rimDirB: [-1, .1, -.1], fog: '#101e5a', near: 150, far: 640, lowFog: '#2438a8', lowY: -35, lowH: 40 });
      town.userData.update(t);
      const on = Math.min(1, t < .25 ? (Math.floor(t * 24) % 3 === 0 ? .2 : t * 4) : 1);
      sign.material.uniforms.uFade.value = on;
      const from = new THREE.Vector3(52, -2, -60), to = sign.position.clone().add(new THREE.Vector3(0, -34, 0));
      beam.position.copy(from);
      const dir = to.clone().sub(from);
      beam.scale.set(62, dir.length(), 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      beam.geometry.attributes.uv.needsUpdate = false;
      beam.material.uniforms.uFade.value = on;
      others.forEach((b, i) => { b.rotation.z = Math.sin(t * 1.3 + i * 3) * .35; });
      hero.reset();
      hero.root.position.set(-15, 4, 24);
      hero.root.rotation.y = Math.PI - .5;
      hero.torso.rotation.x = -.18;
      hero.breathe(c.tt, 1);
      hero.flow.set(-1.3, .35, .4); hero.flutter = 1.25;
      hero.update(c.tt);
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(-6, -2, k), lerp(5, 8, k), lerp(70, 60, k)], [lerp(0, 3, k), lerp(42, 53, k), -100], lerp(.04, -.015, k), 48);
      typeTag(c.g, t - .2, 'DEC 2  //  NSA + CISA + ONCD', 86, 76, { size: 32 });
      caption(c.g, t - .7, 'THE WARNING WENT UP.', 1830, 940, { align: 'right', size: 60 });
      return { focus: 100, range: 90, mis: 7, bloom: .65, bloomTh: .95, anam: .2, vig: .55, flash: clamp(1 - t * 10) * .6, flashCol: '#cfe8ff' };
    },
  };
}

export const act3 = { colossus, tink, standing, lattice: latticeShot, galactic, sealed, beacon };
