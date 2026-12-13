// Act 3 - the siege. Pip is behind a lock with two keyholes: RSA is two primes multiplied, and you need both.
import { THREE, look, planeGeo, put, stage, summitLight, summitPost, faceYaw } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { instanced, motes } from '../sets/city.js';
import { miniSwarm } from '../sets/summit.js';
import { bigKey } from '../sets/pip.js';
import { ARRIVE, CAGE_AT, COIL, FACE, HOLE, vaultSet } from '../sets/vault.js';
import { route } from '../sets/wyrm.js';
import { glow, neon, pointsMat, toon } from '../gfx/materials.js';
import { bigText, burst, chip, rays, splatter, FONT } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spline, spring, TAU, wobble } from '../core/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), ee = new THREE.Euler();
const RED = '#ff1f4f';
export const GOLD = '#ffc21c', CYAN = '#19e6ff';
export const PARTNER = ['#e0288c', '#a81c6c', '#ffd0ec'];   // the second pair of hands wears magenta

export const siegeLight = (cageAt, lum = .5, extra = [], hot = 0) => summitLight(hot, [
  [[cageAt.x, cageAt.y, cageAt.z + 8], '#ffc040', 62, .2 + lum * 1.2], [[0, 74, 16], RED, 100, .45], ...extra]);

// where a point lands on the 1920x1080 lettering layer
export function onScreen(p, camera) {
  const q = p.clone().project(camera);
  return [(q.x + 1) * 960, (1 - q.y) * 540];
}

// stone thrown up where something heavy lands
export function rubble(at, hitAt, count = 90, seed = 4, power = 1) {
  const r = rng(seed);
  const list = Array.from({ length: count }, () => ({ v: [r.range(-30, 30) * power, r.range(10, 44) * power, r.range(-20, 34) * power], s: Math.pow(r(), 2) * 2.6 + .4, spin: [r.range(-8, 8), r.range(-8, 8), r.range(-8, 8)] }));
  const mesh = instanced(new THREE.TetrahedronGeometry(1, 0), toon('#4a3a9c', { rim: 1.2, emissive: '#160c38', mask: 1 }), list.map(() => ({ p: [0, -99, 0], s: [0, 0, 0] })));
  mesh.userData.update = t => {
    const a = t - hitAt;
    list.forEach((q, i) => {
      if (a < 0) { mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }
      vv.set(at[0] + q.v[0] * a, Math.max(.6, at[1] + q.v[1] * a - 34 * a * a), at[2] + q.v[2] * a);
      qq.setFromEuler(ee.set(q.spin[0] * a, q.spin[1] * a, q.spin[2] * a));
      mesh.setMatrixAt(i, m4.compose(vv, qq, ss.setScalar(q.s * clamp(2.2 - a))));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

// ---------------------------------------------------------------- locked away
function coil() {
  const { scene, camera } = stage(52, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const way = route(ARRIVE);
  const CLANK = 2.8;
  const ring = put(scene, planeGeo(1, 1), glow('#ff4a6a', 1.4, { shape: 3, keep: 1 }), [0, 0, 0]);
  const embers = motes(700, [90, 70, 60], ['#ff2547', '#ff7a5a', '#ffd0a0'], .45, 44);
  embers.position.set(0, 50, -20); scene.add(embers);
  const CAM = [[0, [40, 6, 78]], [2.3, [12, 16, 72]], [5, [0, 19, 58]]], AIM = [[0, [-36, 68, -30]], [2.3, [0, 35, -24]], [5, [0, 29, -22]]];
  return {
    scene, camera,
    frame(t, c) {
      const k = ease.inOut(invLerp(0, CLANK, t));
      const roar = smooth(3.45, 3.8, t) * (1 - smooth(4.5, 4.85, t));
      v.beast.userData.update(way, lerp(way.len - 215, way.len, k), t, { wave: lerp(4.5, 1.2, k), open: .15 + roar * .9, aim: t > 3.2 ? V(8, 34, 60) : null });
      const slam = ease.in(invLerp(CLANK - .45, CLANK, t));
      const cageAt = v.beast.userData.grip(7.5).lerp(CAGE_AT, slam);
      const lum = lerp(1, .42, smooth(CLANK, 4.4, t));
      v.trap.position.copy(cageAt); v.trap.rotation.y = (1 - slam) * t * 3;
      v.pip.root.position.copy(cageAt);
      siegeLight(cageAt, lum);
      v.world.userData.update(t);
      embers.userData.update(t, [1, 5, 0], 1.4);
      const lit = t > CLANK ? 1 : 0;
      v.holes(lit ? RED : '#3a1c5a', lit ? RED : '#3a1c5a', lit * (.55 + Math.exp(-(t - CLANK) * 4) * 1.6));
      v.x.visible = t > CLANK + .2;
      v.x.scale.setScalar(Math.max(.001, ease.outBack(invLerp(CLANK + .2, CLANK + .5, t), 3)));
      const a = invLerp(CLANK, CLANK + .7, t);
      ring.visible = a > 0 && a < 1;
      ring.position.copy(CAGE_AT); ring.scale.setScalar(12 + ease.out(a) * 90); ring.material.uniforms.uFade.value = 1 - a;
      const hit = t > CLANK ? Math.exp(-(t - CLANK) * 6) : 0;
      const sh = shake(t, hit * 1.6 + roar * .5, 26, 3);
      const cp = spline(t, CAM);
      look(camera, [cp[0] + sh[0], cp[1] + sh[1], cp[2]], spline(t, AIM), keys(t, [[0, -.07], [2.3, .02], [5, 0]]), keys(t, [[0, 60], [2.3, 52], [5, 50]]));
      ring.quaternion.copy(camera.quaternion);
      faceYaw(v.pip.root, camera);
      v.pip.set(lum).face('sad');
      v.pip.update(camera, t, { rays: .5 * lum });
      return summitPost({ focus: 80, range: 200, bloom: .85, shake: [sh[2] * 12, 0], ca: .012 + hit * .05, vig: .52,
        flash: (t > CLANK && t < CLANK + .06) ? .6 : 0, impact: (t > CLANK + .06 && t < CLANK + .14) ? 1 : 0, impA: '#14020e', impB: RED, impC: '#fff0c0' });
    },
  };
}

// ---------------------------------------------------------------- one fist is not enough
function strike() {
  const { scene, camera } = stage(44, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const hero = new Clawd({ glowLift: '#240810' }).addTo(scene);
  const HIT = 1.5, PUNCH = V(12.6, 11.9, -13.6);
  const dust = rubble([20, 0, 28], 2.5, 40, 8, .6);
  scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      siegeLight(CAGE_AT, .42, [[[9, 17, -8], RED, 26, tt > HIT ? Math.exp(-(tt - HIT) * 3) * 1.4 : 0]]);
      v.world.userData.update(t);
      v.beast.userData.update(v.rest, v.rest.len, t, { wave: 1.2, open: .15 + (t > 2.3 ? .55 + Math.abs(Math.sin(t * 11)) * .35 : 0), aim: hero.root.position.clone().add(V(0, 6, 0)) });
      v.holes(RED, RED, .55, .55 + (t > HIT ? Math.exp(-(t - HIT) * 3) * 2 : 0));
      v.x.visible = true; v.x.scale.setScalar(1);
      hero.reset();
      if (tt < .45) {
        const u = tt / .45;
        hero.root.position.set(24, lerp(22, 0, u * u), 30);
        hero.root.rotation.set(0, lerp(1, Math.PI - .5, u), 0);
        hero.arm(0, .9); hero.arm(1, .9); hero.squash(1.12);
        hero.face({ glint: 1, tilt: .3 });
      } else if (tt < 1.05) {
        const u = invLerp(.62, 1.05, tt);
        hero.root.position.set(lerp(24, 15, ease.in(u)), 0, lerp(30, 2, ease.in(u)));
        hero.root.rotation.set(0, Math.PI - .28, 0);
        if (tt < .62) { hero.squash(1 - Math.sin(invLerp(.45, .62, tt) * Math.PI) * .3); }
        else { hero.run(tt * 3.6, 1.15); hero.torso.rotation.x = .3; }
        hero.face({ glint: 1, tilt: .42, open: .82, brow: 1 });
      } else if (tt < HIT) {
        const u = ease.out(invLerp(1.05, HIT, tt));
        hero.root.position.set(lerp(15, PUNCH.x, u), lerp(0, PUNCH.y, u) + Math.sin(u * Math.PI) * 4, lerp(2, PUNCH.z, u));
        hero.root.rotation.set(0, Math.PI - .15, -.15);
        hero.arm(1, .12, 1.45, u * 1.7); hero.arm(0, .7, -.9);
        hero.leg(0, .9, -.4); hero.leg(1, .4); hero.leg(2, -.5); hero.leg(3, -1, .4);
        hero.squash(1.08);
        hero.face({ shape: 3 });
      } else if (tt < 1.85) {
        const buzz = Math.sin(t * 90) * Math.exp(-(t - HIT) * 5) * .35;
        hero.root.position.copy(PUNCH).add(V(buzz, 0, 0));
        hero.root.rotation.set(0, Math.PI - .15, -.08);
        hero.arm(1, .12, 1.45, 1.7); hero.arm(0, .1, 0);
        hero.squash(1 + buzz * .2);
        hero.face(tt < 1.66 ? { scale: 1, glint: 1 } : { scale: .6 });
      } else if (tt < 2.5) {
        const u = invLerp(1.85, 2.5, tt);
        hero.root.position.set(lerp(PUNCH.x, 20, u), lerp(PUNCH.y, 0, u) + Math.sin(u * Math.PI) * 11, lerp(PUNCH.z, 26, u));
        hero.root.rotation.set(-u * TAU, Math.PI - .15 - u * 1.4, 0);
        hero.arm(0, .9, Math.sin(tt * 20) * .3); hero.arm(1, .9);
        for (let i = 0; i < 4; i++) hero.leg(i, Math.sin(tt * 24 + i * 1.7) * .7);
        hero.face({ shape: 2 });
      } else {
        const a = tt - 2.5;
        hero.root.position.set(20, 0, 26);
        hero.root.rotation.set(0, .2, 0);
        hero.squash(1 - Math.exp(-a * 8) * .32 + wobble(a, 3, 5) * .08);
        hero.arm(0, -.25); hero.arm(1, -.25);
        hero.face(a < .5 ? { shape: 2 } : { open: .6, glint: .6, lookX: Math.sin(a * 9) * .5 });
      }
      hero.flow.set(tt < HIT ? .3 : -.3, .3, tt < HIT ? 1.4 : -1); hero.flutter = tt > HIT && tt < 1.85 ? .25 : 1.2;
      hero.update(tt);
      dust.userData.update(t);
      const push = ease.out(invLerp(HIT, HIT + .08, t)) * (1 - ease.inOut(invLerp(1.82, 2.2, t)));
      const wide = ease.inOut(invLerp(1.85, 2.5, t));
      const early = 1 - ease.inOut(invLerp(.7, 1.4, t));      // framed on the run-up first
      const bang = t > HIT ? Math.exp(-(t - HIT) * 12) : 0;
      const thud = t > 2.5 ? Math.exp(-(t - 2.5) * 9) : 0;
      const sh = shake(t, bang * .5 + thud * 1.1, 28, 2);
      look(camera, [lerp(-32, -20, wide) + push * 26 + sh[0], lerp(13, 13, wide) + push * 4 + sh[1], lerp(34, 62, wide) - push * 24],
        [lerp(6, 9, wide) + push * 4 + early * 9, lerp(13, 14, wide) + push * 3, lerp(-8, -4, wide) - push * 10 + early * 15], -.04 + push * .1, 44);
      faceYaw(v.pip.root, camera);
      v.pip.set(.42).face('sad'); v.pip.update(camera, t, { rays: .2 });
      if (t > HIT && t < 2.15) {
        const a = t - HIT;
        const [x, y] = onScreen(HOLE(1), camera);
        burst(c.g, x, y, 120 * ease.outBack(clamp(a / .1)) * (1 - smooth(.3, .6, a)), 4, '#ffffff', { n: 8, inner: .18 });
        bigText(c.g, 'TINK.', 560, 280, { size: 230, fill: '#ffffff', face: FONT.marker, off: 10, rot: -.09, scale: spring(a, 4, 12), alpha: 1 - smooth(.45, .65, a) });
      }
      return summitPost({ focus: camera.position.distanceTo(hero.root.position), range: 40, mis: 7, ca: .016 + bang * .05, shake: [sh[2] * 12, 0], vig: .56,
        impact: (t > HIT && t < HIT + .1) ? 1 : 0, impA: '#14020e', impB: RED, impC: '#ffffff', speed: tt > .62 && tt < HIT ? .45 : 0, speedC: [.68, .5] });
    },
  };
}

// ---------------------------------------------------------------- the thief strikes back - and the idea
function lash() {
  const { scene, camera } = stage(48, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const hero = new Clawd({ glowLift: '#240810' }).addTo(scene);
  const SLAM = 1.2;
  const lunge = route([...COIL, [-4, 52, 24], [15, 32, 36], [21, 7, 28]]);
  const dust = rubble([21, 1, 29], SLAM, 130, 5, 1.1);
  scene.add(dust);
  const ring = put(scene, planeGeo(1, 1), glow('#ff6a5a', 1.2, { shape: 3, keep: 1 }), [21, .6, 29], [-Math.PI / 2, 0, 0]);
  const CAM = [[0, [-26, 20, 70]], [SLAM, [-18, 15, 68]], [2.1, [-12, 14, 66]], [2.9, [3, 15, 62]], [4, [2, 14, 55]]];
  const AIM = [[0, [8, 15, 12]], [SLAM, [10, 11, 22]], [2.1, [4, 15, 6]], [2.9, [0, 15, -20]], [4, [0, 14, -20]]];
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      siegeLight(CAGE_AT, .42);
      v.world.userData.update(t);
      const headS = keys(t, [[0, v.rest.len], [.5, v.rest.len - 6], [SLAM, lunge.len, ease.in], [1.7, lunge.len - 1], [2.5, v.rest.len]]);
      v.beast.userData.update(t < 2.5 ? lunge : v.rest, headS, t, { wave: 1.2, open: keys(t, [[0, .3], [.6, 1], [SLAM, .1], [2.2, .2]]), aim: t < SLAM - .15 ? V(20, 5, 28) : t > 2.7 ? V(0, 26, 40) : null });
      // roll clear, stand, look at the lock, and understand
      const roll = ease.inOut(invLerp(.65, 1.2, tt));
      const walk = ease.inOut(invLerp(1.9, 2.6, tt));
      hero.reset();
      hero.root.position.set(lerp(lerp(20, 3, roll), 0, walk), Math.sin(roll * Math.PI) * 5, lerp(lerp(26, 36, roll), 22, walk));
      const turnBack = ease.inOut(invLerp(3.38, 3.7, tt));
      const yaw = tt < 1.9 ? .2 : lerp(lerp(.2, Math.PI, walk), TAU + .08, turnBack);
      hero.root.rotation.set(0, yaw, tt < 1.2 ? roll * TAU : 0);
      if (tt < .65) { hero.face({ glint: 1, scale: 1.2, lookY: .9 }); hero.torso.rotation.x = -.2; hero.arm(0, .3); hero.arm(1, .3); }
      else if (tt < 1.2) hero.face({ shape: 3 });
      else if (tt < 1.9) { hero.squash(1 - Math.exp(-(tt - 1.2) * 7) * .25); hero.face({ glint: 1, scale: 1.1, lookX: -.8 }); }
      else {
        hero.breathe(tt);
        const spread = smooth(2.85, 3.05, tt) * (1 - smooth(3.3, 3.45, tt));
        hero.arm(0, spread * .6, 0, spread * 2.2); hero.arm(1, spread * .6, 0, spread * 2.2);
        const idea = smooth(3.7, 3.82, tt);
        hero.arm(1, spread * .6 + idea * .9, 0, spread * 2.2);
        hero.face(turnBack > .5 ? { glint: 1, tilt: .38 * idea, open: .9, brow: idea > .5 ? 1 : 0 } : { glint: 1 });
        hero.squash(1 + wobble(tt - 3.72, 3, 6) * .14);
      }
      hero.flow.set(1, .2, .5); hero.flutter = 1.1;
      hero.update(tt);
      dust.userData.update(t);
      const a = invLerp(SLAM, SLAM + .7, t);
      ring.visible = a > 0 && a < 1; ring.scale.setScalar(8 + ease.out(a) * 70); ring.material.uniforms.uFade.value = 1 - a;
      // first one keyhole, then the other, then both at once
      const beat = (at, len = .22) => t > at && t < at + len ? 1 : 0;
      v.holes(RED, RED, .3 + beat(2.75) * .9 + beat(3.15) * .8, .3 + beat(2.95) * .9 + beat(3.15) * .8);
      v.x.visible = true; v.x.scale.setScalar(1 + (beat(2.75) + beat(2.95)) * .2 + beat(3.15) * .35);
      const hit = t > SLAM ? Math.exp(-(t - SLAM) * 5) : 0;
      const sh = shake(t, hit * 2.4, 26, 9);
      const cp = spline(t, CAM);
      look(camera, [cp[0] + sh[0], cp[1] + sh[1], cp[2]], spline(t, AIM), keys(t, [[0, .03], [SLAM, -.06], [2.9, 0]]), keys(t, [[0, 48], [2.1, 48], [4, 46]]));
      faceYaw(v.pip.root, camera);
      v.pip.set(.42).face(t > 3.75 ? 'open' : 'sad'); v.pip.update(camera, t, { rays: .2 });
      return summitPost({ focus: 52, range: 80, mis: 6, shake: [sh[2] * 16, sh[1] * 6], ca: .014 + hit * .05, vig: .54,
        impact: (t > SLAM && t < SLAM + .1) ? 1 : 0, impA: '#14020e', impB: RED, impC: '#ffffff', speed: t > .7 && t < SLAM ? .5 : 0, speedC: [.62, .6] });
    },
  };
}

// ---------------------------------------------------------------- subagents
const N = 511, BORN = [0, 1.0, 1.42, 1.8, 2.14, 2.45, 2.74, 3.0, 3.24, 3.46];
const HOME = [0, 0, 22];
const AGENTS = (() => {
  const r = rng(512);
  const grid = [];
  for (let row = 0; row < 30; row++) for (let col = 0; col < 11; col++) grid.push([-20 + col * 4 + (row % 2) * 1.2 - .6 + r.range(-.5, .5), 68 + row * 6.2 + r.range(-1, 1)]);
  grid.sort((a, b) => (a[1] + r.range(-34, 34)) - (b[1] + r.range(-34, 34)));     // lower rows first, not tidily
  let g = 0;
  const out = [];
  for (let i = 1; i <= N; i++) {
    const gen = Math.floor(Math.log2(i + 1));
    const parent = Math.floor((i - 1) / 2);
    const born = BORN[gen] + (r() * .14);
    let station, climb = false;
    if (gen <= 4) {
      const k = i - 1;
      const a = -.2 + (k * 2.39996) % TAU, rad = 8 + Math.sqrt(k) * 4.4;
      station = [HOME[0] + Math.cos(a) * rad * 1.5, 0, HOME[2] + Math.sin(a) * rad * .58];
    } else if (g < grid.length && i % 3) {
      const [x, y] = grid[g++]; station = [x, y, FACE + 1.7 + r.range(0, .8)]; climb = true;
    } else {
      station = [r.sign() * r.range(16, 62), 0, r.range(-6, 48)];
    }
    out.push({ i, gen, parent, born, station, climb, yaw: r.range(-.5, .5), ph: r() * 9, size: r.range(.36, .44) });
  }
  return out;
})();

// where agent i is at time t (pure function of both)
function agentAt(i, t) {
  if (i === 0) return { p: HOME, moving: false, arrived: true };
  const a = AGENTS[i - 1];
  const from = agentAt(a.parent, Math.min(t, a.born)).p;
  const age = t - a.born;
  if (age <= 0) return { p: from, moving: false, arrived: false };
  const [sx, sy, sz] = a.station;
  if (!a.climb) {
    const u = ease.out(clamp(age / .5));
    return { p: [lerp(from[0], sx, u), lerp(from[1], sy, u) + Math.sin(u * Math.PI) * 3.5, lerp(from[2], sz, u)], moving: u < 1, arrived: u >= 1 };
  }
  const run = .5;
  if (age < run) {
    const u = ease.inOut(age / run);
    return { p: [lerp(from[0], sx, u), lerp(from[1], 0, u) + Math.sin(u * Math.PI) * 4, lerp(from[2], sz + 1, u)], moving: true, arrived: false };
  }
  const dur = .25 + sy / 130;
  const u = clamp((age - run) / dur);
  return { p: [sx, sy * (1 - Math.pow(1 - u, 1.6)), sz], moving: u < 1, arrived: u >= 1 };
}

function sparkField(spots, seed = 3) {
  const n = spots.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n);
  const colors = ['#ffffff', '#8ff4ff', '#ffd890', '#ff9ae0'].map(c => new THREE.Color(c));
  for (let i = 0; i < n; i++) col.set(colors[i % 4].toArray(), i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const pts = new THREE.Points(g, pointsMat(1.7, { intensity: 1.5 }));
  pts.frustumCulled = false;
  pts.userData.update = (T, on = () => true) => {
    spots.forEach((p, i) => {
      const tick = Math.floor(T * 10 + i * .37);
      sz[i] = on(i) && (tick * 7 + i + seed) % 5 === 0 ? 1.3 : 0;
      pos.set([p[0] + Math.sin(tick + i) * 1.5, p[1] + 2 + Math.cos(tick * 2 + i) * 1.5, p[2] + 1.8], i * 3);
    });
    g.attributes.position.needsUpdate = g.attributes.aSize.needsUpdate = true;
  };
  return pts;
}

function swarm() {
  const { scene, camera } = stage(48, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const hero = new Clawd({ glowLift: '#180600' }).addTo(scene);
  const sw = miniSwarm(N);
  scene.add(sw.group);
  const sparks = sparkField(AGENTS.map(a => a.station));
  scene.add(sparks);
  const links = instanced(new THREE.BoxGeometry(1, 1, 1), neon('#7ae8ff', 1.35, { mask: 1 }), Array.from({ length: 62 }, () => ({ p: [0, -99, 0], s: [0, 0, 0] })));
  scene.add(links);
  const pops = AGENTS.slice(0, 30).map(a => ({ m: put(scene, planeGeo(1, 1), glow('#8fe8ff', .8, { shape: 3, keep: 1 }), [0, 0, 0]), a }));
  const up = V(0, 1, 0);
  const CAM = [[0, [2, 14, 55]], [1.1, [6, 13, 64]], [2.5, [24, 24, 88]], [3.9, [-8, 54, 126]], [5.5, [-46, 78, 172]]];
  const AIM = [[0, [0, 14, -20]], [1.1, [0, 9, 8]], [2.5, [-2, 16, -4]], [3.9, [0, 52, -24]], [5.5, [0, 74, -34]]];
  return {
    scene, camera,
    frame(t, c) {
      siegeLight(CAGE_AT, .5, [[[-8, 8, 44], '#8ff4ff', 24, .2]]);
      v.world.userData.update(t);
      const tt = c.tt;
      v.beast.userData.update(v.rest, v.rest.len, t, { wave: 1.2 + smooth(3, 4.5, t) * 2, open: .2 + smooth(2.6, 3.4, t) * .6, aim: t < 2.8 ? V(0, 8, 22) : V(30 * Math.sin(t * 3), 24, 60) });
      v.holes(RED, RED, .5);
      hero.reset();
      hero.root.position.set(...HOME);
      hero.root.rotation.y = .08 + smooth(.1, .5, tt) * .35;
      hero.breathe(tt);
      const send = ease.outBack(invLerp(.55, .9, tt), 2);
      const down = smooth(3.4, 4.0, tt);
      hero.arm(1, send * 1.1 * (1 - down), .2 * send);
      hero.squash(1 + wobble(tt - 1.0, 3, 6) * .12 + wobble(tt - 1.42, 3, 6) * .08);
      hero.face(tt > .55 && tt < 1.5 ? { wink: 1, glint: 1 } : tt > 4.4 ? { shape: 1 } : { glint: 1, tilt: .24, open: .92, brow: 1 });
      hero.flow.set(-1, .25, .4); hero.flutter = .9;
      hero.update(tt);
      let born = 0;
      for (const a of AGENTS) {
        const age = t - a.born;
        if (age <= 0) { sw.set(a.i - 1, [0, -99, 0], [0, 0, 0], 0); continue; }
        born++;
        const st = agentAt(a.i, t);
        const pop = ease.outBack(clamp(age / .22), 2.6);
        const p = st.p.slice();
        if (!st.moving) p[1] += Math.max(0, Math.sin(c.T * 6 + a.ph)) * .35;
        sw.set(a.i - 1, p, [0, a.climb ? a.yaw : Math.PI + a.yaw, st.moving ? Math.sin(c.T * 12 + a.ph) * .14 : 0], a.size * pop, st.moving ? Math.floor(c.T * 9 + a.ph) % 2 : 0);
      }
      sw.commit();
      sparks.userData.update(c.T, i => AGENTS[i].climb && t > AGENTS[i].born && agentAt(i + 1, t).arrived);
      for (let k = 0; k < 62; k++) {
        const a = AGENTS[k];
        const age = t - a.born;
        if (age <= 0 || age > .9) { links.setMatrixAt(k, m4.makeScale(0, 0, 0)); continue; }
        const p0 = V(...agentAt(a.parent, t).p).add(V(0, a.parent ? 2 : 5, 0));
        const p1 = V(...agentAt(a.i, t).p).add(V(0, 2, 0));
        const d = p1.clone().sub(p0);
        const th = .16 * (1 - age / .9);
        qq.setFromUnitVectors(up, d.clone().normalize());
        links.setMatrixAt(k, m4.compose(p0.addScaledVector(d, .5), qq, ss.set(th, d.length(), th)));
      }
      links.instanceMatrix.needsUpdate = true;
      look(camera, spline(t, CAM), spline(t, AIM), keys(t, [[0, 0], [2.5, -.04], [4.5, .05], [5.5, -.02]]), keys(t, [[0, 46], [2.5, 48], [3.9, 60], [5.5, 62]]));
      for (const { m, a } of pops) {
        const k = invLerp(a.born, a.born + .4, t);
        m.visible = k > 0 && k < 1;
        if (!m.visible) continue;
        const p = agentAt(a.parent, a.born).p;
        m.position.set(p[0], p[1] + 2.4, p[2]);
        m.quaternion.copy(camera.quaternion);
        m.scale.setScalar(2 + k * 9);
        m.material.uniforms.uFade.value = 1 - k;
      }
      faceYaw(v.pip.root, camera);
      v.pip.set(.5 + smooth(2, 4, t) * .15).face(t > 1.6 ? 'open' : 'sad'); v.pip.update(camera, t, { rays: .3 });
      chip(c.g, t - .95, `subagents × ${born}`, 84, 944);
      return summitPost({ focus: camera.position.distanceTo(V(0, 30, -10)), range: 260, bloom: .75 });
    },
  };
}

// ---------------------------------------------------------------- all over the thief
function battle() {
  const { scene, camera } = stage(52, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const sweep = route([...COIL, [-38, 46, 20], [-36, 8, 38], [0, 7, 46], [32, 8, 36], [42, 24, 12]]);
  const headS = t => keys(t, [[0, v.rest.len], [.9, v.rest.len + 28], [2.7, sweep.len, x => x], [3.4, sweep.len - 4], [4.5, v.rest.len + 46], [5.5, v.rest.len + 30]]);
  const RUN = 300, BOARD = 240, WALL = 150;
  const sw = miniSwarm(RUN + BOARD + WALL);
  scene.add(sw.group);
  const r = rng(88);
  // runners charge the tower; the ones the head sweeps through are thrown
  const runners = Array.from({ length: RUN }, () => {
    const o = { x: r.range(-64, 64), z0: r.range(26, 92), speed: r.range(12, 26), ph: r() * 9, s: r.range(.36, .46), v: [r.range(-26, 26), r.range(18, 44), r.range(-4, 34)], spin: [r.range(-9, 9), r.range(-9, 9)], hit: 1e9 };
    for (let t = .8; t < 3.2; t += .06) {
      const z = Math.max(-16, o.z0 - o.speed * t);
      const h = sweep.at(headS(t));
      if (h.y < 22 && Math.hypot(h.x - o.x, h.z - z) < 13) { o.hit = t; break; }
    }
    return o;
  });
  const boarders = Array.from({ length: BOARD }, (_, k) => ({ seg: 1 + (k * 7) % 34, at: .5 + r() * 3.6 + (k % 34) * .02, x: r.range(-56, 56), z: r.range(14, 76), o: [r.range(-.5, .5), r.range(-.4, .4)], ph: r() * 9, s: r.range(.36, .46), yaw: r.range(-3, 3) }));
  const wall = Array.from({ length: WALL }, (_, i) => [-20 + (i % 11) * 4 + r.range(-.6, .6), 70 + Math.floor(i / 11) * 9 + r.range(-2, 2), FACE + 2]);
  const sparks = sparkField(wall);
  scene.add(sparks);
  const dust = rubble([-30, 1, 40], 1.55, 110, 6, 1);
  const dust2 = rubble([28, 1, 38], 2.35, 110, 7, 1);
  scene.add(dust, dust2);
  const CAM = [[0, [52, 22, 90]], [1.6, [24, 13, 98]], [2.8, [-42, 16, 86]], [4.2, [-32, 36, 80]], [5.5, [4, 27, 84]]];
  const AIM = [[0, [-10, 30, -10]], [1.6, [-12, 14, 20]], [2.8, [8, 15, 22]], [4.2, [0, 32, -10]], [5.5, [0, 29, -18]]];
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      siegeLight(CAGE_AT, .65, [[[0, 14, 50], '#8ff4ff', 60, .35]]);
      v.world.userData.update(t);
      v.beast.userData.update(sweep, headS(t), t, { wave: 1.6 + smooth(3.2, 4, t) * 2.6, open: .55 + Math.sin(t * 7) * .4 });
      v.holes(RED, RED, .5);
      runners.forEach((m, i) => {
        const z = Math.max(-16, m.z0 - m.speed * Math.min(tt, m.hit));
        const a = tt - m.hit;
        if (a < 0) {
          const there = z <= -15.9;
          const climb = there ? Math.min(26, (tt - (m.z0 + 16) / m.speed) * 14) : 0;
          sw.set(i, [m.x, Math.abs(Math.sin(c.T * 11 + m.ph)) * (there ? .4 : 1.3) + climb, z], [0, Math.PI, there ? 0 : Math.sin(c.T * 12 + m.ph) * .12], m.s, Math.floor(c.T * 10 + m.ph) % 2);
        } else {
          const y = m.v[1] * a - 30 * a * a;
          sw.set(i, [m.x + m.v[0] * a, Math.max(0, y), z + m.v[2] * a], y > 0 ? [m.spin[0] * a, m.ph, m.spin[1] * a] : [0, m.ph, 0], m.s, 0);
        }
      });
      const where = v.beast.userData.where, sizes = v.beast.userData.sizes;
      boarders.forEach((m, k) => {
        const u = clamp((tt - m.at) / .45);
        const ground = V(m.x, Math.abs(Math.sin(c.T * 10 + m.ph)) * 1.2, Math.max(-6, m.z - tt * 7));
        if (u <= 0) { sw.set(RUN + k, ground.toArray(), [0, Math.PI, 0], m.s, Math.floor(c.T * 10 + m.ph) % 2); return; }
        const perch = where[m.seg].clone().add(V(m.o[0] * sizes[m.seg], sizes[m.seg] * .46, m.o[1] * sizes[m.seg]));
        const p = ground.lerp(perch, ease.out(u));
        p.y += Math.sin(u * Math.PI) * 14 + (u >= 1 ? Math.max(0, Math.sin(c.T * 13 + m.ph)) * 1.1 : 0);
        sw.set(RUN + k, p.toArray(), [u < 1 ? u * TAU : 0, m.yaw, 0], m.s, u < 1 ? 0 : Math.floor(c.T * 9 + m.ph) % 2);
      });
      wall.forEach((p, k) => sw.set(RUN + BOARD + k, [p[0], p[1] + Math.max(0, Math.sin(c.T * 7 + k)) * .4, p[2]], [0, Math.sin(k) * .4, 0], .4, Math.floor(c.T * 8 + k) % 2));
      sw.commit();
      sparks.userData.update(c.T);
      dust.userData.update(t); dust2.userData.update(t);
      const near = (at) => t > at ? Math.exp(-(t - at) * 5) : 0;
      const hit = near(1.55) + near(2.35);
      const sh = shake(t, hit * 1.8 + .12, 22, 4);
      const cp = spline(t, CAM);
      look(camera, [cp[0] + sh[0], cp[1] + sh[1], cp[2]], spline(t, AIM), keys(t, [[0, .06], [1.6, -.1], [2.8, .11], [4.2, -.04], [5.5, 0]]), 52);
      faceYaw(v.pip.root, camera);
      v.pip.set(.65).face('open'); v.pip.update(camera, t, { rays: .35 });
      return summitPost({ focus: 80, range: 130, mis: 5.5, shake: [sh[2] * 14, sh[1] * 6], ca: .014 + hit * .04, speed: t > 1.2 && t < 2.7 ? .25 : 0, speedC: [.5, .6] });
    },
  };
}

// ---------------------------------------------------------------- two primes
function found() {
  const { scene, camera } = stage(48, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const AT = [V(-17, 27, 0), V(17, 27, 0)];
  const BORNK = [1.25, 1.75];
  const keyz = [bigKey(GOLD, 'p'), bigKey(CYAN, 'q')];
  scene.add(...keyz);
  const hero = new Clawd({ glowLift: '#180600' }).addTo(scene);
  const mate = new Clawd({ glowLift: '#180600', tint: PARTNER }).addTo(scene);
  const r = rng(61);
  // everything the little ones worked out, streaming into two places
  const M = 1100;
  const flow = Array.from({ length: M }, (_, i) => {
    const side = i % 2;
    const wallish = r() < .5;
    const from = wallish ? V((side ? 1 : -1) * r.range(0, 22), r.range(55, 120), FACE + 2) : V((side ? 1 : -1) * r.range(8, 66), r.range(2, 6), r.range(-4, 52));
    const mid = from.clone().lerp(AT[side], .5).add(V((side ? 1 : -1) * r.range(0, 26), r.range(4, 34), r.range(-6, 22)));
    return { side, from, mid, ph: r(), speed: r.range(.8, 1.3) };
  });
  const pos = new Float32Array(M * 3), col = new Float32Array(M * 3), sz = new Float32Array(M);
  flow.forEach((f, i) => col.set(new THREE.Color(i % 7 === 0 ? '#ffffff' : f.side ? CYAN : GOLD).toArray(), i * 3));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const stream = new THREE.Points(g, pointsMat(.85, { intensity: 1.05 }));
  stream.frustumCulled = false;
  scene.add(stream);
  const flashes = AT.map((p, i) => put(scene, planeGeo(1, 1), glow(i ? CYAN : GOLD, .7, { shape: 3, keep: 1 }), p.toArray()));
  const crowd = miniSwarm(220);
  scene.add(crowd.group);
  const folk = Array.from({ length: 220 }, () => ({ p: [r.sign() * r.range(6, 66), 0, r.range(-8, 50)], ph: r() * 9, s: r.range(.36, .45) }));
  const CATCH = 3.25;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const both = smooth(BORNK[1], BORNK[1] + .4, t);
      siegeLight(CAGE_AT, .7, [[[AT[0].x, 24, 10], GOLD, 40, t > BORNK[0] ? .3 : 0], [[AT[1].x, 24, 10], CYAN, 40, t > BORNK[1] ? .3 : 0]]);
      v.world.userData.update(t);
      v.beast.userData.update(v.rest, v.rest.len, t, { wave: 2.4, open: .8, aim: V(Math.sin(t * 2.4) * 30, 22, 50) });
      v.holes(t > BORNK[0] ? '#d89a00' : RED, t > BORNK[1] ? '#00a8c8' : RED, t > BORNK[0] ? .6 : .5, t > BORNK[1] ? .6 : .5);
      v.x.visible = true; v.x.scale.setScalar(1 + wobble(t - BORNK[1], 3, 6) * .4);
      flow.forEach((f, i) => {
        const u = (f.ph + t * f.speed) % 1;
        const live = t - (u / f.speed) > 0 && t < BORNK[f.side] + .25;
        const a = f.from.clone().lerp(f.mid, u), b = f.mid.clone().lerp(AT[f.side], u);
        const p = a.lerp(b, u);
        pos.set([p.x, p.y, p.z], i * 3);
        sz[i] = live ? .5 + u * .8 : 0;
      });
      g.attributes.position.needsUpdate = g.attributes.aSize.needsUpdate = true;
      folk.forEach((m, i) => crowd.set(i, [m.p[0], Math.max(0, Math.sin(c.T * 9 + m.ph)) * (both * 2.6 + .3), m.p[2]], [0, Math.PI + Math.sin(m.ph) * .4, 0], m.s, 0));
      crowd.commit();

      // the two catch one each
      const jump = ease.out(invLerp(2.55, CATCH, tt));
      [hero, mate].forEach((h, i) => {
        const s = i ? 1 : -1;
        h.reset();
        h.root.position.set(s * lerp(24, 18.5, jump), lerp(-6, 13, jump) + Math.sin(jump * Math.PI) * 6 - (tt > CATCH ? (tt - CATCH) * 6 : 0), lerp(16, 3, jump));
        h.root.rotation.set(0, -s * .35, s * (1 - jump) * .5);
        h.arm(i ? 0 : 1, 1.1 * jump, .2, 1.4 * jump); h.arm(i ? 1 : 0, -.2, -.3);
        h.leg(0, -.5, -.2); h.leg(3, .5, .2);
        h.face(tt > CATCH ? { glint: 1, tilt: .36, brow: 1, open: .86 } : { glint: 1, lookY: .8 });
        h.flow.set(s * .5, -.8, .4); h.flutter = 1.3;
        h.root.visible = tt > 2.5;
        h.tailGroup.visible = tt > 2.5;
        h.update(tt);
      });
      keyz.forEach((k, i) => {
        const s = i ? 1 : -1;
        const born = ease.outBack(invLerp(BORNK[i], BORNK[i] + .35, t), 2.4);
        k.visible = born > 0;
        const hand = (i ? mate : hero).root.position.clone().add(V(-s * 4, 11, 1));
        const grab = smooth(CATCH - .3, CATCH, tt);
        k.position.copy(AT[i]).add(V(0, -7 + Math.sin(t * 3 + i * 2) * .8, 0)).lerp(hand.sub(V(0, 8, 0)), grab);
        k.rotation.set(0, Math.sin(t * 2.2 + i * 3) * .55 * (1 - grab), s * .12 + s * grab * .35);
        k.scale.setScalar(Math.max(.001, born) * 1.15);
        k.userData.letter.rotation.z = -k.rotation.z;
        const a = invLerp(BORNK[i], BORNK[i] + .5, t);
        flashes[i].visible = a > 0 && a < 1;
        flashes[i].scale.setScalar(6 + ease.out(a) * 44);
        flashes[i].material.uniforms.uFade.value = 1 - a;
      });
      const pop = (at) => t > at ? Math.exp(-(t - at) * 7) : 0;
      const sh = shake(t, (pop(BORNK[0]) + pop(BORNK[1])) * .8, 24, 12);
      const k = ease.inOut(clamp(t / 4));
      look(camera, [sh[0], lerp(17, 23, k) + sh[1], lerp(66, 56, k)], [0, 26, -14], lerp(-.04, .03, k), 48);
      flashes.forEach(f => f.quaternion.copy(camera.quaternion));
      faceYaw(v.pip.root, camera);
      v.pip.set(.7 + both * .2).face(t > BORNK[1] ? 'happy' : 'open'); v.pip.update(camera, t, { rays: .3 + both * .3 });
      return summitPost({ focus: 58, range: 90, mis: 5, bloom: .85, shake: [sh[2] * 8, 0], flash: (pop(BORNK[0]) + pop(BORNK[1])) * .08, speed: tt > 2.6 && tt < CATCH ? .3 : 0 });
    },
  };
}

export const siege = { coil, strike, lash, swarm, battle, found };
