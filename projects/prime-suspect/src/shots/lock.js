// Act 2: the two locks above the clouds. The swarm opens the first; the second does not care.
import { THREE, block, light, look, planeGeo, put, stage } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { instanced, motes } from '../sets/city.js';
import { miniSwarm, summit } from '../sets/summit.js';
import { colossus, monolith } from '../sets/stone.js';
import { whale } from '../sets/leviathan.js';
import { labelTexture, numberStone } from '../sets/art.js';
import { custom, glow, neon, pointsMat, screen, setLight, toon } from '../gfx/materials.js';
import { bigText, burst, chip, rays, splatter, stamp, typeTag, FONT } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spline, spring, TAU, wobble } from '../core/util.js';

const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3();

export function summitLight(hot = 0, points = []) {
  setLight(hot > .5
    ? { key: '#ffb49c', keyDir: [-.35, .55, .75], shade: '#4a0c40', amb: '#14020e', rimA: '#ff1f4f', rimB: '#ff9a5a', rimDirA: [-1, .4, -.2], rimDirB: [1, .4, -.2], fog: '#6a0c30', near: 380, far: 2200, points }
    : { key: '#e8b4cc', keyDir: [-.45, .6, .65], shade: '#2c1c7c', amb: '#0e0a34', rimA: '#ff2bb0', rimB: '#5af4ff', rimDirA: [-1, .3, -.25], rimDirB: [1, .35, -.25], fog: '#8a54a4', near: 520, far: 2700, points });
}
const post = (o = {}) => ({ focus: 80, range: 200, mis: 4.5, bloom: .8, bloomTh: .9, anam: .1, ca: .012, vig: .44, half: .18, oil: .5, oilNear: 420, oilFar: 1200, oilRad: 6, sat: 1.14, contrast: 1.07, lift: [.012, .004, .035], rimW: 4, ...o });

// ---------------------------------------------------------------- the swarm's choreography
const MONO = { w: 48, h: 250, d: 24, z: -34 };
const FACE = MONO.z + MONO.d / 2 + 1.7;
const N = 511, BORN = [0, 1.0, 1.42, 1.8, 2.14, 2.45, 2.74, 3.0, 3.24, 3.46];
const HOME = [-7, 0, 20];
const AGENTS = (() => {
  const r = rng(512);
  const grid = [];
  for (let row = 0; row < 37; row++) for (let col = 0; col < 11; col++) grid.push([-20 + col * 4 + (row % 2) * 1.2 - .6 + r.range(-.5, .5), 3 + row * 6.3 + r.range(-1, 1)]);
  // lower rows fill first, but not in tidy order
  grid.sort((a, b) => (a[1] + r.range(-34, 34)) - (b[1] + r.range(-34, 34)));
  let g = 0;
  const out = [];
  for (let i = 1; i <= N; i++) {
    const gen = Math.floor(Math.log2(i + 1));
    const parent = Math.floor((i - 1) / 2);
    const born = BORN[gen] + (r() * .14);
    let station, climb = false;
    if (gen <= 4) {
      const k = i - 1;
      const a = -.2 + (k * 2.39996) % TAU, rad = 7 + Math.sqrt(k) * 4.4;
      station = [HOME[0] + Math.cos(a) * rad * 1.4, 0, HOME[2] + Math.sin(a) * rad * .62];
    } else if (g < grid.length) {
      const [x, y] = grid[g++]; station = [x, y, FACE + r.range(0, .8)]; climb = true;
    } else {
      station = [r.sign() * r.range(8, 46), 0, r.range(-12, 34)];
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
  const dur = .25 + sy / 105;
  const u = clamp((age - run) / dur);
  return { p: [sx, sy * (1 - Math.pow(1 - u, 1.6)), sz], moving: u < 1, arrived: u >= 1 };
}

// pose the whole swarm; returns [born, arrived]
function poseSwarm(sw, t, T, extra = null) {
  let born = 0, home = 0;
  for (const a of AGENTS) {
    const age = t - a.born;
    if (age <= 0) { sw.set(a.i - 1, [0, -99, 0], [0, 0, 0], 0); continue; }
    born++;
    const st = agentAt(a.i, t);
    if (st.arrived) home++;
    const pop = ease.outBack(clamp(age / .22), 2.6);
    const step = Math.floor(T * 9 + a.ph) % 2;
    let p = st.p.slice();
    let rot = [0, a.climb ? a.yaw : Math.PI + a.yaw, st.moving ? Math.sin(T * 12 + a.ph) * .14 : 0];
    if (!st.moving) p[1] += Math.max(0, Math.sin(T * 6 + a.ph)) * .35;
    if (extra) ({ p, rot } = extra(a, p, rot));
    sw.set(a.i - 1, p, rot, a.size * pop, st.moving ? step : 0);
  }
  sw.commit();
  return [born, home];
}

function sparkField() {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N);
  const colors = ['#ffffff', '#8ff4ff', '#ffd890', '#ff9ae0'].map(c => new THREE.Color(c));
  for (let i = 0; i < N; i++) col.set(colors[i % 4].toArray(), i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const pts = new THREE.Points(g, pointsMat(1.7, { intensity: 1.5 }));
  pts.frustumCulled = false;
  pts.userData.update = (t, T) => {
    for (const a of AGENTS) {
      const k = a.i - 1;
      const st = agentAt(a.i, t);
      const on = t > a.born && st.arrived && a.climb;
      const tick = Math.floor(T * 10 + a.ph * 3);
      sz[k] = on && (tick * 7 + a.i) % 5 === 0 ? 1.2 : 0;
      pos.set([st.p[0] + Math.sin(tick + a.i) * 1.5, st.p[1] + 2 + Math.cos(tick * 2 + a.i) * 1.5, st.p[2] + 1.6], k * 3);
    }
    g.attributes.position.needsUpdate = g.attributes.aSize.needsUpdate = true;
  };
  return pts;
}

// ---------------------------------------------------------------- arrival
function arrive() {
  const { scene, camera } = stage(50, 1, 6000);
  const world = summit();
  scene.add(world);
  const mono = monolith(MONO.w, MONO.h, MONO.d);
  mono.g.position.set(0, 0, MONO.z); scene.add(mono.g);
  const beast = whale();
  beast.scale.setScalar(.8);
  scene.add(beast);
  const hero = new Clawd({ glowLift: '#180600' }).addTo(scene);
  const ring = put(scene, planeGeo(1, 1), glow('#8ff4ff', 1.2, { shape: 3 }), [HOME[0], .4, HOME[2]], [-Math.PI / 2, 0, 0]);
  const LAND = .78;
  return {
    scene, camera,
    frame(t, c) {
      summitLight(0, [[[0, 60, -6], '#ff4ac0', 90, .7]]);
      world.userData.update(t);
      const tt = c.tt;
      // the leviathan carries on without him
      beast.position.set(-165 - t * 22, 86 + t * 9, -230 - t * 18);
      beast.rotation.set(0, Math.PI + .18, -.08);
      beast.updateMatrixWorld(true);
      beast.userData.update(t + 7);
      beast.userData.eye(1, 0, 0);
      const fall = ease.in(invLerp(0, LAND, tt));
      hero.reset();
      hero.root.position.set(lerp(-34, HOME[0], invLerp(0, LAND, tt)), lerp(52, 0, fall), lerp(30, HOME[2], invLerp(0, LAND, tt)));
      hero.root.rotation.set(0, lerp(1.4, Math.PI - .45, smooth(.1, 1.3, tt)), 0);
      if (tt < LAND) {
        hero.arm(0, .9); hero.arm(1, .9); hero.leg(0, -.5, -.3); hero.leg(3, .5, .3); hero.squash(1.1);
        hero.face({ glint: 1 });
        hero.flow.set(-.4, 1, .3);
      } else {
        const a = tt - LAND;
        hero.squash(1 - Math.exp(-a * 7) * .34 + wobble(a, 2.6, 5) * .06);
        hero.breathe(tt);
        hero.torso.rotation.x = -.22 * smooth(1.2, 1.9, tt);
        hero.face({ glint: 1, tilt: .24 * smooth(1.6, 2.0, tt), open: .9 });
        hero.flow.set(1, .2, .6);
      }
      hero.flutter = 1.2;
      hero.update(tt);
      const k = invLerp(LAND, LAND + .8, t);
      ring.visible = k > 0 && k < 1;
      ring.scale.setScalar(4 + ease.out(k) * 44);
      ring.material.uniforms.uFade.value = 1 - k;
      const tilt = ease.inOut(invLerp(.9, c.dur + .1, t));
      const hit = t > LAND ? Math.exp(-(t - LAND) * 9) : 0;
      const sh = shake(t, hit * .9, 24, 3);
      look(camera, [lerp(26, 12, tilt) + sh[0], lerp(13, 5, tilt) + sh[1], lerp(76, 64, tilt)], [lerp(-8, -2, tilt), lerp(24, 104, tilt), MONO.z], lerp(-.05, .03, tilt), lerp(50, 62, tilt));
      return post({ focus: 70, range: 220, flash: clamp(1 - t * 6) * .6, flashCol: '#ffd0f0' });
    },
  };
}

// ---------------------------------------------------------------- subagents
function swarm() {
  const { scene, camera } = stage(52, 1, 6000);
  const world = summit();
  scene.add(world);
  const mono = monolith(MONO.w, MONO.h, MONO.d);
  mono.g.position.set(0, 0, MONO.z); scene.add(mono.g);
  const hero = new Clawd({ glowLift: '#180600' }).addTo(scene);
  const sw = miniSwarm(N);
  scene.add(sw.group);
  const sparks = sparkField();
  scene.add(sparks);
  const links = instanced(new THREE.BoxGeometry(1, 1, 1), neon('#7ae8ff', 1.35), Array.from({ length: 62 }, () => ({ p: [0, -99, 0], s: [0, 0, 0] })));
  scene.add(links);
  const pops = AGENTS.slice(0, 30).map(a => { const m = put(scene, planeGeo(1, 1), glow('#8fe8ff', .8, { shape: 3 }), [0, 0, 0]); return { m, a }; });
  const up = new THREE.Vector3(0, 1, 0);
  const CAM = [[0, [8, 8, 50]], [1.1, [15, 11, 50]], [2.5, [24, 22, 60]], [3.8, [-6, 46, 96]], [5.2, [-58, 80, 160]], [6.9, [-74, 100, 205]]];
  const AIM = [[0, [-6, 12, 6]], [1.1, [-6, 8, 10]], [2.5, [-4, 12, 0]], [3.8, [0, 50, -24]], [5.2, [0, 92, -34]], [6.9, [0, 104, -34]]];
  return {
    scene, camera,
    frame(t, c) {
      summitLight(0, [[[0, 40, -4], '#ff4ac0', 80, .3], [[HOME[0] - 8, 8, HOME[2] + 10], '#8ff4ff', 22, .18]]);
      world.userData.update(t);
      const tt = c.tt;
      hero.reset();
      hero.root.position.set(...HOME);
      const turn = smooth(.1, .55, tt);
      hero.root.rotation.y = lerp(Math.PI - .45, .5, turn);
      hero.breathe(tt);
      const send = ease.outBack(invLerp(.6, .95, tt), 2);
      const down = smooth(3.4, 4.0, tt);
      hero.arm(1, send * 1.1 * (1 - down), .2 * send);
      hero.squash(1 + wobble(tt - 1.0, 3, 6) * .12 + wobble(tt - 1.42, 3, 6) * .08);
      hero.face(tt > .62 && tt < 1.5 ? { wink: 1, glint: 1 } : tt > 5.6 ? { shape: 1 } : { glint: 1, tilt: .2, open: .92 });
      hero.flow.set(-1, .25, .4); hero.flutter = .9;
      hero.update(tt);
      const [born, home] = poseSwarm(sw, t, tt);
      sparks.userData.update(t, c.T);
      mono.mat.uniforms.uCharge.value = Math.pow(home / N, 1.2) * .9;
      for (let k = 0; k < 62; k++) {
        const a = AGENTS[k];
        const age = t - a.born;
        if (age <= 0 || age > .9) { links.setMatrixAt(k, m4.makeScale(0, 0, 0)); continue; }
        const p0 = new THREE.Vector3(...agentAt(a.parent, t).p).add(new THREE.Vector3(0, a.parent ? 2 : 5, 0));
        const p1 = new THREE.Vector3(...agentAt(a.i, t).p).add(new THREE.Vector3(0, 2, 0));
        const d = p1.clone().sub(p0);
        const th = .16 * (1 - age / .9);
        qq.setFromUnitVectors(up, d.clone().normalize());
        links.setMatrixAt(k, m4.compose(p0.addScaledVector(d, .5), qq, ss.set(th, d.length(), th)));
      }
      links.instanceMatrix.needsUpdate = true;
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
      look(camera, spline(t, CAM), spline(t, AIM), keys(t, [[0, 0], [2.5, -.04], [4.5, .05], [6.9, -.02]]), keys(t, [[0, 46], [2.5, 48], [5.2, 60], [6.9, 62]]));
      chip(c.g, t - .95, `subagents × ${born + 1}`, 84, 944);
      return post({ focus: camera.position.distanceTo(new THREE.Vector3(0, 40, -20)), range: 260, bloom: .75 });
    },
  };
}

// ---------------------------------------------------------------- everyone strikes at once
function impact() {
  const { scene, camera } = stage(44, 1, 6000);
  const world = summit();
  scene.add(world);
  const mono = monolith(MONO.w, MONO.h, MONO.d);
  mono.g.position.set(0, 0, MONO.z); scene.add(mono.g);
  mono.name.visible = false;
  const hero = new Clawd({ glowLift: '#180600' }).addTo(scene);
  const sw = miniSwarm(N);
  scene.add(sw.group);
  const HIT = .62;
  return {
    scene, camera,
    frame(t, c) {
      summitLight(0, [[[0, 60, -6], '#ff4ac0', 90, .9]]);
      const tt = c.tt;
      const wind = ease.out(invLerp(0, HIT - .12, tt)), strike = ease.in(invLerp(HIT - .12, HIT, tt));
      // every subagent rears back together, then lands the blow on the same frame
      poseSwarm(sw, 20, tt, (a, p, rot) => {
        if (!a.climb) return { p, rot };
        const q = p.slice();
        q[2] += wind * 5 * (1 - strike) - (t > HIT ? wobble(t - HIT, 5, 7) * 1.2 : 0);
        return { p: q, rot: [-.4 * wind * (1 - strike) + .35 * strike * (1 - smooth(HIT, HIT + .5, tt)), rot[1], rot[2]] };
      });
      mono.mat.uniforms.uCharge.value = .5 + invLerp(HIT, HIT + .5, t) * 1.4;
      const split = ease.out(invLerp(HIT + .2, c.dur, t));
      mono.L.position.x = -split * 2.4; mono.R.position.x = split * 2.4;
      hero.reset();
      hero.root.position.set(lerp(-30, -9.4, ease.in(invLerp(0, HIT, tt))) - wobble(t - HIT, 5, 8) * .8, 52 + Math.sin(invLerp(0, HIT, tt) * Math.PI) * 5, FACE + 8);
      hero.root.rotation.set(0, .85, -.2);
      hero.arm(1, .12, .75, 1.1); hero.arm(0, .7, -1.1);
      hero.leg(0, -.9, -.5); hero.leg(1, -.4, -.2); hero.leg(2, .6, .2); hero.leg(3, 1.1, .5);
      hero.gaunt(true, 1, 1, tt);
      hero.face(tt > HIT - .1 ? { shape: 3 } : { glint: 1, tilt: .45, open: .76, brow: 1, lookX: .6 });
      hero.squash(1 + wobble(t - HIT, 4, 6) * .16);
      hero.flow.set(-1.6, .2, .3); hero.flutter = 1.8;
      hero.update(tt);
      const sh = shake(t, t > HIT ? 2 * Math.exp(-(t - HIT) * 3) : .1, 30, 1);
      look(camera, [-6 + sh[0], 50 + sh[1], lerp(52, 40, ease.out(c.u))], [-2, 56, MONO.z], -.14 + c.u * .06);
      const framed = t > HIT && t < HIT + .42;
      const inks = [['#05030f', '#ff1f4f', '#ffffff'], ['#ffffff', '#19e6ff', '#05030f'], ['#05030f', '#ffe94a', '#ffffff'], ['#ff1fb4', '#05030f', '#ffffff']];
      const phase = Math.floor(c.f / 2);
      const ink = inks[phase % inks.length];
      if (t > HIT) {
        const g = c.g, cx = 1110, cy = 520, grow = ease.outExpo(invLerp(HIT, HIT + .24, t));
        g.globalAlpha = 1 - smooth(HIT + .35, HIT + .65, t);
        burst(g, cx, cy, 250 * grow, 5 + phase % 3, '#19e6ff', { n: 11, inner: .2, spin: t });
        burst(g, cx + 10, cy - 6, 205 * grow, 11 + phase % 3, '#ffffff', { n: 13, inner: .18, spin: -t * 2 });
        rays(g, cx, cy, 330 * grow, 1500 * grow, 30, 3 + phase, '#ffffff', 9);
        splatter(g, cx, cy, 520 * grow, 70, 21 + phase, '#05030f');
        g.globalAlpha = 1;
      }
      return post({ focus: 46, range: 40, mis: 8, bloom: .7, oil: 0, exposure: framed ? .55 : 1, impact: framed ? 1 : 0, impA: ink[0], impB: ink[1], impC: ink[2], speed: t > HIT ? .8 : .45, speedC: [.46, .5],
        speedCol: framed && phase % 2 ? '#05030f' : '#ffffff', ca: .04, zoom: t > HIT ? Math.exp(-(t - HIT) * 5) * 1.4 : .25, flash: (t > HIT - .02 && t < HIT + .03) ? 1 : 0, shake: [sh[2] * 18, sh[1] * 10] });
    },
  };
}

// ---------------------------------------------------------------- 896 bits become two primes, and behind them...
function split() {
  const { scene, camera } = stage(50, 1, 6000);
  const world = summit();
  scene.add(world);
  const mono = monolith(MONO.w, MONO.h, MONO.d);
  mono.g.position.set(0, 0, MONO.z); scene.add(mono.g);
  const big = colossus();
  big.g.position.set(0, -70, -620); big.g.scale.setScalar(1.35); scene.add(big.g);
  const glowBig = put(scene, planeGeo(700, 900), glow('#ff1f4f', 0), [0, 190, -700]);
  [mono.L, mono.R].forEach((half, i) => put(half, planeGeo(15, 10), screen(labelTexture(i ? 'q' : 'p', { w: 420, h: 280, face: FONT.heavy, size: 230, color: i ? '#7df9ff' : '#ff7ad0', bg: '#0a0626', border: i ? '#19e6ff' : '#ff2bb0' }), { intensity: 1, scan: 0, fog: 0 }), [i ? 12 : -12, 74, MONO.d / 2 + 1.5]));
  const plaques = [mono.L, mono.R].map(h => h.children[h.children.length - 1]);
  const core = put(scene, planeGeo(60, 330), glow('#ff8ae0', 1), [0, 120, MONO.z - 2]);
  const sw = miniSwarm(N);
  scene.add(sw.group);
  const r = rng(135);
  const fling = AGENTS.map(() => [r.range(8, 42), r.range(4, 34), r.range(-4, 30), r.range(-9, 9), r.range(-9, 9)]);
  const rubble = Array.from({ length: 220 }, () => ({ p: [r.range(-3, 3), r.range(4, 246), MONO.z + r.range(-8, 12)], v: [r.range(-30, 30), r.range(-4, 30), r.range(-6, 34)], s: Math.pow(r(), 2.2) * 4 + .5, spin: [r.range(-8, 8), r.range(-8, 8), r.range(-8, 8)] }));
  const rocks = instanced(new THREE.TetrahedronGeometry(1, 0), toon('#3a2c8c', { rim: 1.2, emissive: '#120a30' }), rubble.map(() => ({ p: [0, -9, 0], s: [0, 0, 0] })));
  scene.add(rocks);
  const hero = new Clawd({ glowLift: '#180600' }).addTo(scene);
  const e = new THREE.Euler();
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const alarm = smooth(1.6, 3.4, t);
      summitLight(alarm > .5 ? 1 : 0, [[[0, 60, -10], '#ff7ad8', 100, 1 - alarm * .5], [[0, 10, 20], '#ff1f4f', 60, alarm * .7]]);
      world.userData.hot(alarm);
      world.userData.update(t);
      const open = keys(t, [[0, 2.4], [.55, 24, ease.out], [1.8, 38, ease.inOut], [3.75, 47, ease.out]]);
      mono.L.position.set(-open, 0, 0); mono.R.position.set(open, 0, 0);
      mono.L.rotation.z = open * .0023; mono.R.rotation.z = -open * .0023;
      mono.mat.uniforms.uCharge.value = Math.exp(-t * 1.4) * 1.6 + .15;
      mono.name.position.y = MONO.w * .82 - ease.in(invLerp(.05, .8, t)) * 38;
      mono.name.rotation.z = ease.in(invLerp(.05, .8, t)) * -.7;
      mono.name.position.z = MONO.d / 2 + 1.2 + ease.out(invLerp(.05, .8, t)) * 14;
      mono.name.visible = t < 1.1;
      plaques.forEach((p, i) => p.scale.setScalar(Math.max(.001, ease.outBack(invLerp(.55 + i * .22, .85 + i * .22, t), 3))));
      core.material.uniforms.uFade.value = (.14 + 2 * Math.exp(-t * 2.6)) * (1 - alarm * .8);
      core.scale.x = .3 + open * .02;
      glowBig.material.uniforms.uInt.value = alarm * .42;
      big.mat.uniforms.uPulse.value = alarm;
      // the swarm is flung off, cheering
      poseSwarm(sw, 20, tt, (a, p, rot) => {
        const f = fling[a.i - 1], k = Math.min(t, .5) + Math.max(0, t - .5) * .55;
        if (!a.climb) return { p: [p[0], p[1] + Math.max(0, Math.sin(tt * 9 + a.ph)) * 3 * (1 - alarm), p[2]], rot: [0, lerp(.3 * Math.sin(a.ph), Math.PI, alarm), 0] };
        const side = Math.sign(p[0]) || 1;
        return { p: [p[0] + side * f[0] * k, Math.max(0, p[1] + f[1] * k - 17 * k * k), p[2] + f[2] * k], rot: p[1] + f[1] * k - 17 * k * k > 0 ? [f[3] * k * .5, rot[1], f[4] * k * .5] : [0, Math.PI, 0] };
      });
      rubble.forEach((q, i) => {
        const a = Math.min(t, .35) + Math.max(0, t - .35) * .3;
        vv.set(q.p[0] + q.v[0] * a, Math.max(.8, q.p[1] + q.v[1] * a - 13 * a * a), q.p[2] + q.v[2] * a);
        qq.setFromEuler(e.set(q.spin[0] * a, q.spin[1] * a, q.spin[2] * a));
        rocks.setMatrixAt(i, m4.compose(vv, qq, ss.setScalar(q.s)));
      });
      rocks.instanceMatrix.needsUpdate = true;
      const settle = ease.out(invLerp(0, .7, tt));
      hero.reset();
      hero.root.position.set(lerp(-18, -3, settle), lerp(36, 0, ease.in(invLerp(0, .7, tt))), lerp(8, 44, settle));
      const turn = ease.inOut(invLerp(2.1, 2.7, tt));
      hero.root.rotation.set(0, lerp(.2, Math.PI + .25, turn), 0);
      hero.squash(1 - (tt > .7 ? Math.exp(-(tt - .7) * 4) * .24 : 0) + wobble(tt - .7, 3, 7) * .06);
      hero.arm(1, tt < 2.1 ? .9 * smooth(.9, 1.2, tt) : -.2 * turn); hero.arm(0, tt < 2.1 ? .9 * smooth(.9, 1.2, tt) : 0);
      hero.gaunt(true, 1, .3, tt);
      hero.face(tt > 1.0 && tt < 2.1 ? { shape: 1 } : { glint: 1, open: .95, scale: 1.1 });
      hero.flow.set(-1, .2 + Math.exp(-t * 1.6), .2); hero.flutter = .8 + Math.exp(-t) * 1.2;
      hero.update(tt);
      const boom = Math.exp(-t * 4);
      const sh = shake(t, boom * 1.8, 22, 6);
      const push = ease.inOut(invLerp(1.5, c.dur + .2, t));
      look(camera, [lerp(-26, 3, ease.out(invLerp(0, 1.6, t))) + sh[0], lerp(36, 15, push) + sh[1], lerp(196, 100, push)], [lerp(0, 0, push), lerp(88, 92, push), -120], lerp(.07, -.01, ease.out(invLerp(0, 2, t))), lerp(54, 50, push));
      if (t > .9 && t < 2.5) typeTag(c.g, t - .9, 'RSA-896 FACTORED · SEPT 2026', 84, 78, { size: 30 });
      return post({ focus: 150, range: 260, bloom: .85, ca: .016 + boom * .06, zoom: boom * 1.1, speedC: [.5, .45], flash: clamp(1 - t * 6) * .72, shake: [sh[2] * 10, 0] });
    },
  };
}

// ---------------------------------------------------------------- the one that did not open
function colossusShot() {
  const { scene, camera } = stage(48, 1, 6000);
  const world = summit();
  scene.add(world);
  world.userData.hot(1);
  const big = colossus();
  big.g.position.set(0, -46, -270); big.g.scale.setScalar(1.7); scene.add(big.g);
  put(scene, planeGeo(760, 980), glow('#ff1f4f', .34), [0, 260, -380]);
  // the broken halves of the little one, for scale
  const mono = monolith(MONO.w, MONO.h, MONO.d);
  mono.g.position.set(0, 0, MONO.z); scene.add(mono.g);
  mono.name.visible = false;
  mono.L.position.set(-92, -184, -10); mono.L.rotation.z = .22;
  mono.R.position.set(98, -196, -20); mono.R.rotation.z = -.28;
  mono.mat.uniforms.uCharge.value = 0;
  const hero = new Clawd({ glowLift: '#240810' }).addTo(scene);
  const sw = miniSwarm(150);
  scene.add(sw.group);
  const r = rng(77);
  const crowd = Array.from({ length: 150 }, () => ({ p: [r.range(-44, 44), 0, r.range(-48, 6)], yaw: Math.PI + r.range(-.3, .3), s: r.range(.34, .44), ph: r() * 9 }));
  const embers = motes(900, [150, 120, 130], ['#ff2547', '#ff7a5a', '#ffd0a0'], .6, 44);
  embers.position.set(0, 90, -60); scene.add(embers);
  const beams = [-1, 1].map(s => put(scene, planeGeo(40, 520), glow('#ff2a5a', .24, { shape: 2 }), [s * 190, 250, -420]));
  return {
    scene, camera,
    frame(t, c) {
      summitLight(1, [[[0, 40, -260], '#ff1f4f', 220, .9], [[0, 8, 20], '#ff2bb0', 30, .5]]);
      world.userData.update(t);
      const tt = c.tt;
      const tilt = ease.inOut(invLerp(.35, 3.0, t));
      big.mat.uniforms.uPulse.value = .4 + tilt;
      embers.userData.update(t, [1, 5, 0], 1.4);
      beams.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (.3 + Math.sin(t * .9 + i) * .1); });
      // they all take one step back
      crowd.forEach((m, i) => {
        const back = ease.out(invLerp(1.9 + (m.ph % .3), 2.3 + (m.ph % .3), tt)) * 4;
        sw.set(i, [m.p[0], Math.max(0, Math.sin(back / 4 * Math.PI)) * 1.5, m.p[2] + back], [-.14 * tilt, m.yaw, 0], m.s, 0);
      });
      sw.commit();
      hero.reset();
      hero.root.position.set(0, 0, 28);
      hero.root.rotation.y = Math.PI + .12;
      hero.torso.rotation.x = -.34 * ease.inOut(invLerp(1.2, 2.3, tt));
      hero.breathe(tt, .8);
      hero.gaunt(true, 1, .2, tt);
      hero.flow.set(1.1, .25, .5); hero.flutter = 1.0;
      hero.update(tt);
      look(camera, [lerp(8, -2, tilt), lerp(15, 4.5, tilt), lerp(66, 78, tilt)], [0, lerp(24, 200, tilt), -300], lerp(-.03, .075, tilt), lerp(48, 66, tilt));
      return post({ focus: 200, range: 320, mis: 6, bloom: .95, vig: .64, ca: .018, lift: [.03, 0, .012], glitch: clamp(1 - t * 6) * .4 });
    },
  };
}

// ---------------------------------------------------------------- tink
function tinkSet() {
  const { scene, camera } = stage(38, 1, 6000);
  const world = summit();
  scene.add(world);
  world.userData.hot(1);
  const tex = numberStone({ base: '#1a0512', glyph: '#8a1434', hot: '#ff6a7a', seed: 4096, cell: 48 });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const wall = put(scene, new THREE.BoxGeometry(40, 220, 90), custom(/* glsl */`
    uniform sampler2D uMap; uniform float uHit, uBig;
    void main() {
      vec3 N = normalize(vN);
      vec2 uv = (abs(vLN.x) > .5 ? vW.zy : vW.xy) / vec2(24.0, 48.0);
      vec3 base = texture(uMap, uv).rgb;
      vec3 c = shadeToon(base, N, vW, .8, 0.0) + base * smoothstep(.35, .75, base.r) * .8;
      float d = length(vW.zy - vec2(0.0, 8.6));
      float R = uHit * mix(34.0, 90.0, uBig);
      c += vec3(1.0, .3, .42) * exp(-pow(d - R, 2.0) * mix(.9, .1, uBig)) * step(.001, uHit) * (1.0 - uHit) * 1.4;
      oColor = vec4(fogged(c, vW, 1.0), 0.0); writeND(vW, N);
    }`, { uMap: { value: tex }, uHit: { value: 0 }, uBig: { value: 0 } }), [32, 90, -12]);
  light(scene, [1, 220, 1], '#ff1f4f', [12, 90, 33], null, 1.8);
  light(scene, [1, 220, 1], '#ff1f4f', [12, 90, -57], null, 1.8);
  const hero = new Clawd({ glowLift: '#240810' }).addTo(scene);
  const shards = [1, -1].map(s => {
    const g = new THREE.Group();
    block(g, [4.2, .6, .34], '#d9ef8a', [0, 0, 0], null, { emissive: '#2a3008' });
    light(g, [2.8, .1, .1], s > 0 ? '#ff2bb0' : '#19e6ff', [0, 0, .22]);
    scene.add(g);
    return g;
  });
  return { scene, camera, world, wall, hero, shards };
}

const HIT = .9, BREAK = 1.27, LAND = 2.12;
const tinkPath = t => {
  if (t < .55) return [lerp(-24, -9, ease.in(clamp(t / .55))), 0, 0];
  if (t < HIT) { const u = invLerp(.55, HIT, t); return [lerp(-9, 1.2, u), Math.sin(u * Math.PI * .62) * 4.6, 0]; }
  if (t < BREAK) return [1.2, Math.sin(Math.PI * .62) * 4.6, 0];
  const u = clamp((t - BREAK) / (LAND - BREAK));
  return [lerp(1.2, -12, u), lerp(4.37, 0, u) + Math.sin(u * Math.PI) * 10, u * 3];
};

// pose hero and broken blade at "tink time" tt (so the next shot can run it backwards)
function tinkPose(set, tt, smoothT) {
  const { hero, shards, wall } = set;
  const p = tinkPath(tt);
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
    const buzz = Math.sin(smoothT * 90) * Math.exp(-(smoothT - HIT) * 3) * .22;
    hero.root.position.x += buzz;
    hero.squash(1 + buzz * .25);
    eyes = tt < 1.05 ? { scale: 1.0, glint: 1 } : { scale: .6, glint: 0 };
  } else if (tt < LAND) {
    const u = (tt - BREAK) / (LAND - BREAK);
    hero.root.position.y += 4 * (1 - Math.cos(u * Math.PI));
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
  wall.material.uniforms.uHit.value = invLerp(HIT, 1.8, smoothT);
  shards.forEach((g, i) => {
    const a = tt - BREAK;
    g.visible = a >= 0;
    let y = 8.8 + (i ? -.7 : .7) + (13 - i * 3) * a - 24 * a * a;
    let x = 11 - (6 + i * 7) * a, spin = (i ? -13 : 17) * a;
    if (y < .4) { y = .4; spin = i ? .15 : -.1; x = 11 - (6 + i * 7) * .85; }
    g.position.set(x, y, 3 + i * 3);
    g.rotation.set(0, i * .4, spin);
  });
}

function tinkCamera(camera, t) {
  const bang = t > HIT ? Math.exp(-(t - HIT) * 16) : 0;
  const thud = t > LAND ? Math.exp(-(t - LAND) * 10) : 0;
  const sh = shake(t, bang * .25 + thud * .9, 28, 2);
  const push = ease.out(invLerp(HIT, HIT + .08, t)) * (1 - ease.inOut(invLerp(BREAK - .02, BREAK + .3, t)));
  look(camera, [-7 + push * 12 + sh[0], 8 + push * 1.6 + sh[1], 46 - push * 26], [-3 + push * 11, 7 + push * 1.8, 0], -.04 + push * .09);
  return { bang, sh };
}

function tink() {
  const set = tinkSet();
  const { scene, camera } = set;
  return {
    scene, camera,
    frame(t, c) {
      summitLight(1, [[[8, 9, 8], '#ff3a60', 26, .6]]);
      set.world.userData.update(t);
      tinkPose(set, c.tt, t);
      const { bang, sh } = tinkCamera(camera, t);
      if (t > HIT && t < BREAK + .2) {
        const a = t - HIT;
        burst(c.g, 1030, 500, 96 * ease.outBack(clamp(a / .1)), 4, '#ffffff', { n: 7, inner: .18 });
        bigText(c.g, 'tink.', 760, 300, { size: 120, fill: '#ffffff', face: FONT.marker, off: 5, rot: -.08, scale: spring(a, 4, 12) });
      }
      // the instant of contact holds as a flat two-ink freeze
      const frozen = t > HIT && t < HIT + .09;
      return post({ focus: camera.position.distanceTo(set.hero.root.position), range: 30, mis: 8, ca: .016 + bang * .04, impact: frozen ? 1 : 0, impA: '#14020e', impB: '#ff1f4f', impC: '#ffffff',
        speed: t < HIT ? .55 : 0, speedC: [.75, .5], shake: [sh[2] * 12, 0], vig: .6 });
    },
  };
}

// ---------------------------------------------------------------- /rewind, then everyone at once
function rewind() {
  const set = tinkSet();
  const { scene, camera, hero, shards, wall } = set;
  const sw = miniSwarm(150);
  scene.add(sw.group);
  const r = rng(31);
  const mob = Array.from({ length: 150 }, (_, i) => {
    const row = i % 10, depth = Math.floor(i / 10);
    return { x: -14 - depth * 3.6 - r.range(0, 3), z: -26 + row * 5 + r.range(-1.4, 1.4), s: r.range(.36, .46), ph: r() * 9, hop: r.range(2, 22), back: r.range(8, 34), spin: r.range(-7, 7), vz: r.range(-8, 8), vy: r.range(8, 30) };
  });
  const TURN = 1.35, GO = 1.7, BANG = 2.7;
  return {
    scene, camera,
    frame(t, c) {
      summitLight(1, [[[8, 9, 8], '#ff3a60', 30, .6], [[-20, 10, 20], '#8ff4ff', 40, t > TURN ? .5 : 0]]);
      set.world.userData.update(t);
      const tt = c.tt;
      let focusOn = hero.root.position;
      if (t < TURN) {
        // run the last shot backwards, fast
        const back = keys(tt, [[0, 3.1], [.18, 2.9], [TURN, .12, x => x]]);
        tinkPose(set, back, back);
        tinkCamera(camera, back);
        sw.group.visible = false;
        chip(c.g, t - .08, '/rewind', 960, 90, { align: 'center', size: 52, blink: false });
        const g = c.g;
        g.save(); g.fillStyle = 'rgba(230,240,255,.20)';
        for (let i = 0; i < 9; i++) g.fillRect(0, (i * 131 + Math.floor(c.T * 24) * 83) % 1080, 1920, 3 + (i % 3) * 6);
        bigText(g, '◀◀', 960, 940, { size: 110, face: FONT.heavy, fill: '#ffffff', off: 14, skew: 0, alpha: Math.floor(t * 6) % 2 ? 1 : .35 });
        g.restore();
        return post({ focus: 46, range: 30, mis: 10, oil: 0, sat: .35, glitch: .3 + .3 * (Math.floor(t * 12) % 3 === 0 ? 1 : 0), ca: .05, smear: 16, smearDir: [1, 0] });
      }
      sw.group.visible = true;
      shards.forEach(s => { s.visible = false; });
      const run = invLerp(GO, BANG, tt);
      const a = tt - BANG;
      mob.forEach((m, i) => {
        const x0 = m.x - 14, x1 = 8 - Math.floor(i / 10) * 2.6;
        let p, rot, stride = Math.floor(tt * 10 + m.ph) % 2;
        if (a < 0) {
          const u = ease.in(run);
          const leap = Math.sin(clamp((run - .6) / .4) * Math.PI * .5) * m.hop * .55;
          p = [lerp(x0, Math.min(10.5, x1), u), (run < .6 ? Math.abs(Math.sin(tt * 12 + m.ph)) * .8 * (run > 0 ? 1 : 0) : leap), m.z];
          rot = [0, Math.PI / 2 - .5, run > .6 ? -.25 : 0];
          if (run <= 0) { rot = [0, .5, 0]; stride = 0; p[1] = Math.max(0, Math.sin((tt - TURN) * 9 + m.ph)) * 1.2; }
        } else {
          const k = Math.min(a, .12) + Math.max(0, a - .12);
          const y = Math.sin(clamp(.4) * Math.PI * .5) * m.hop * .55 + m.vy * k - 22 * k * k;
          p = [Math.min(10.5, x1) - m.back * k, Math.max(0, y), m.z + m.vz * k];
          rot = y > 0 ? [m.spin * k * .5, .6, m.spin * k] : [0, .4 + m.ph, Math.PI];
          if (y <= 0) p[1] = 3.4;
          stride = 0;
        }
        sw.set(i, p, rot, m.s, stride);
      });
      sw.commit();
      hero.reset();
      const hp = a < 0 ? [lerp(-22, 1.2, ease.in(run)), Math.sin(clamp((run - .6) / .4) * Math.PI * .62) * 4.6, 6] : [lerp(1.2, -16, ease.out(clamp(a / 1.1))), Math.max(0, 4.4 + 22 * a - 24 * a * a), 6];
      hero.root.position.set(...hp);
      hero.root.rotation.set(0, .75, a > 0 ? Math.min(a * 5, Math.PI) : (run > .6 ? -.2 : 0));
      if (a < 0) {
        if (run <= 0) {
          // "all together this time"
          hero.root.rotation.y = .4;
          hero.arm(1, ease.outBack(invLerp(TURN, TURN + .2, tt), 2) * 1.1); hero.breathe(tt);
        } else if (run < .6) { hero.run(tt * 3.4, 1.1); hero.torso.rotation.x = .3; hero.arm(1, .35, .6); }
        else { hero.arm(1, .15, .6, 1.2); hero.arm(0, .8, -.9); hero.leg(0, -.9, -.3); hero.leg(3, 1, .3); }
        hero.face(run > .6 ? { shape: 3 } : { glint: 1, tilt: .42, open: .82, brow: 1 });
      } else {
        if (hp[1] <= 0) { hero.root.position.y = 7.9; hero.root.rotation.z = Math.PI; }
        hero.face({ shape: 2 });
      }
      hero.gaunt(true, a < 0 ? 1 : 0, .8, tt);
      hero.flow.set(a < 0 ? -1.4 : 1.2, .3, .1); hero.flutter = 1.3;
      hero.update(tt);
      wall.material.uniforms.uBig.value = 1;
      wall.material.uniforms.uHit.value = invLerp(BANG, BANG + 1.1, t);
      const bang = a > 0 ? Math.exp(-(t - BANG) * 7) : 0;
      const sh = shake(t, bang * 1.1, 28, 2);
      const wide = ease.inOut(invLerp(TURN, GO + .5, t)), fall = ease.inOut(invLerp(BANG + .2, c.dur, t));
      look(camera, [lerp(-12, -22, wide) + fall * 8 + sh[0], lerp(10, 20, wide) - fall * 5 + sh[1], lerp(52, 76, wide) - fall * 12], [lerp(-6, -6, wide) - fall * 4, lerp(8, 10, wide) - fall * 3, 0], lerp(0, -.05, wide));
      if (a > 0 && a < .9) {
        burst(c.g, 1250, 470, 260 * ease.outBack(clamp(a / .1)), 4, '#ffffff', { n: 9, inner: .16 });
        bigText(c.g, 'TINK.', 780, 290, { size: 300, fill: '#ffffff', face: FONT.marker, off: 12, rot: -.07, scale: spring(a, 4, 12), alpha: 1 - smooth(.6, .9, a) });
      }
      const frozen = a > 0 && a < .1;
      return post({ focus: camera.position.distanceTo(hero.root.position), range: 40, mis: 7, ca: .016 + bang * .05, impact: frozen ? 1 : 0, impA: '#14020e', impB: '#ff1f4f', impC: '#ffffff',
        speed: a < 0 && run > 0 ? .5 : 0, speedC: [.72, .5], shake: [sh[2] * 12, 0], vig: .58, flash: clamp(1 - (t - TURN) * 8) * .8, flashCol: '#ffffff' });
    },
  };
}

// ---------------------------------------------------------------- still standing
function standing() {
  const { scene, camera } = stage(36, 1, 6000);
  const world = summit();
  scene.add(world);
  world.userData.hot(1);
  put(scene, new THREE.CircleGeometry(30, 64), custom(/* glsl */`
    void main() {
      vec2 p = vW.xz;
      float r = length(p), a = atan(p.y, p.x);
      float radial = smoothstep(.05, .0, abs(fract(a * 1.75 + vnoise(vec2(r * .5, a * 3.0)) * .35) - .5) * r * .12) * smoothstep(19.0, 6.0, r);
      float rings = smoothstep(.12, .0, abs(fract((r + vnoise(vec2(a * 5.0, 1.0)) * 1.6) / 3.4) - .5) - .01) * smoothstep(15.0, 7.0, r) * step(5.0, r);
      float k = max(radial, rings * .6);
      if (k < .25) discard;
      oColor = vec4(vec3(1.0, .5, .6) * .95, 0.0); writeND(vW, vec3(0.0, 1.0, 0.0));
    }`, {}), [0, .12, 0], [-Math.PI / 2, 0, 0]);
  const hero = new Clawd({ glowLift: '#240810' }).addTo(scene);
  const sw = miniSwarm(60);
  scene.add(sw.group);
  const r = rng(6);
  for (let i = 0; i < 60; i++) {
    const a = r() * TAU, d = r.range(10, 34);
    sw.set(i, [Math.cos(a) * d * 1.3, 1.1, Math.sin(a) * d * .75 - 3], [-Math.PI / 2, 0, r() * TAU], r.range(.36, .46), r.int(0, 1));
  }
  sw.commit();
  const blade = new THREE.Group();
  block(blade, [5, .5, 1], '#d9ef8a', [0, 0, 0], null, { emissive: '#2a3008' });
  light(blade, [3.4, .14, .14], '#ff2bb0', [0, .32, 0]);
  scene.add(blade);
  const dust = motes(220, [20, 8, 14], ['#ff9aa8', '#ffffff'], .16, 21);
  dust.position.y = 8; scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      summitLight(1, [[[12, 10, -8], '#ff2a50', 40, .9]]);
      const tt = c.tt;
      dust.userData.update(t, [0, -.8, 0], .3);
      hero.reset();
      hero.root.rotation.set(-Math.PI / 2, 0, .12);
      hero.root.position.set(0, 2.5, 5.2);
      const twitch = (tt > .9 && tt < 1.15) || (tt > 1.65 && tt < 1.82) ? Math.sin(t * 40) * .45 : 0;
      hero.leg(0, -.5, -.3); hero.leg(1, -.25 + twitch, -.08); hero.leg(2, -.3, .1); hero.leg(3, -.55, .32);
      hero.arm(0, .35, .1); hero.arm(1, -.3, .2);
      hero.face({ open: tt > 1.4 && tt < 1.54 ? .05 : .5, glint: .6, lookX: tt > 1.54 ? .35 : 0, lookY: .1 });
      hero.flow.set(-1, 0, .35); hero.flutter = .18;
      hero.update(tt);
      const fall = invLerp(0, .22, tt);
      blade.position.set(11.5, lerp(24, .5, ease.in(fall)) + Math.max(0, wobble(tt - .22, 3, 9)) * 2, 3);
      blade.rotation.set(0, .6, (1 - fall) * 5 + wobble(tt - .22, 5, 8) * .3);
      const slam = t > .55 ? Math.exp(-(t - .55) * 10) : 0;
      const sh = shake(t, slam * .8, 28, 4);
      look(camera, [sh[0], 46 - c.u * 5, 19 + sh[1]], [0, 0, -4.2], .05 - c.u * .08);
      stamp(c.g, t - .45, ['RSA-2048', 'STILL STANDING'], 960, 180, { size: 98, rot: -.05 });
      return post({ focus: 46, range: 18, mis: 8, bloom: .55, bloomTh: .92, ca: .016 + slam * .06, shake: [sh[2] * 16, sh[0] * 10], vig: .62, oil: 0 });
    },
  };
}

export const lock = { arrive, swarm, impact, split, colossus: colossusShot, tink, rewind, standing };
