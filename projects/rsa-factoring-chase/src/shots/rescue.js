// Act 4 - the rescue: both keys at once, the thief comes apart, the long fall, and morning.
import { THREE, cityPost, faceYaw, lightFollows, look, perch, planeGeo, put, stage, summitPost, trail } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { instanced, motes } from '../sets/city.js';
import { birds, skinAt, skyOcean, whale } from '../sets/leviathan.js';
import { miniSwarm } from '../sets/summit.js';
import { Pip, bigKey, sparkTrail } from '../sets/pip.js';
import { mono896, nightCity } from '../sets/worlds.js';
import { CAGE_AT, COIL, HOLE, MONO, vaultSet } from '../sets/vault.js';
import { route } from '../sets/wyrm.js';
import { G, glow, neon, setLight, toon } from '../gfx/materials.js';
import { burst, rays } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spline, TAU, wobble } from '../core/util.js';
import { CYAN, GOLD, PARTNER, onScreen, rubble, siegeLight } from './siege.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), ee = new THREE.Euler();
const UP = V(0, 1, 0);
const RED = '#ff1f4f';

const pair = scene => [
  new Clawd({ glowLift: '#180600' }).addTo(scene),
  new Clawd({ glowLift: '#180600', tint: PARTNER }).addTo(scene),
];

// ---------------------------------------------------------------- past the thief
function run() {
  const { scene, camera } = stage(52, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const heroes = pair(scene);
  const keyz = [bigKey(GOLD, 'p'), bigKey(CYAN, 'q')];
  scene.add(...keyz);
  const block = route([...COIL, [-12, 58, 36], [-3, 30, 50], [0, 9, 47]]);
  const SLAM = 1.55;
  const sw = miniSwarm(300);
  scene.add(sw.group);
  const r = rng(52);
  const pile = Array.from({ length: 190 }, () => ({ from: [r.sign() * r.range(24, 60), 0, r.range(20, 66)], at: r.range(1.15, 2.7), o: [r.range(-9, 9), r.range(-3, 9), r.range(-9, 8)], ph: r() * 9, s: r.range(.36, .46), yaw: r.range(-3, 3) }));
  const cheer = Array.from({ length: 110 }, () => ({ p: [r.sign() * r.range(27, 68), 0, r.range(-6, 52)], ph: r() * 9, s: r.range(.36, .44) }));
  const dust = rubble([0, 1, 48], SLAM, 120, 15, 1.1);
  scene.add(dust);
  const wakes = [trail(scene, GOLD, .8), trail(scene, CYAN, .8)];
  const zAt = t => keys(t, [[0, 56], [2.85, 6], [4, -3]].map(([a, b]) => [a, b, x => x]));
  const posAt = (s, t) => {
    const leap = ease.out(invLerp(2.75, 4.0, t));
    return V(s * lerp(15, 20, leap), leap * 12 + Math.sin(leap * Math.PI) * 5, zAt(t));
  };
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      siegeLight(CAGE_AT, .8, [[[0, 14, zAt(t) + 6], '#ffe0b0', 40, .35]]);
      v.world.userData.update(t);
      const headS = keys(t, [[0, v.rest.len], [.7, v.rest.len - 6], [SLAM, block.len, ease.in], [4, block.len - 1]]);
      const thrash = t > SLAM ? Math.sin(t * 17) * .5 + .5 : 1;
      v.beast.userData.update(block, headS, t, { wave: 1.4, open: t < SLAM - .1 ? 1 : thrash * .6, aim: t < SLAM - .25 ? V(0, 6, zAt(t)) : null });
      v.holes('#d89a00', '#00a8c8', .8);
      v.x.visible = true;
      const head = v.beast.userData.head;
      pile.forEach((m, i) => {
        const u = clamp((tt - m.at) / .45);
        if (u <= 0) { sw.set(i, [m.from[0], Math.max(0, Math.sin(c.T * 10 + m.ph)) * 1.4, m.from[2]], [0, Math.PI, 0], m.s, 0); return; }
        const to = head.clone().add(V(...m.o));
        const p = V(...m.from).lerp(to, ease.out(u));
        p.y += Math.sin(u * Math.PI) * 18 + (u >= 1 ? Math.max(0, Math.sin(c.T * 14 + m.ph)) * 1.4 : 0);
        sw.set(i, p.toArray(), [u < 1 ? u * TAU : 0, m.yaw, 0], m.s, Math.floor(c.T * 9 + m.ph) % 2);
      });
      cheer.forEach((m, i) => sw.set(190 + i, [m.p[0], Math.max(0, Math.sin(c.T * 9 + m.ph)) * 2.2, m.p[2]], [0, Math.PI + Math.sin(m.ph), 0], m.s, 0));
      sw.commit();
      dust.userData.update(t);
      heroes.forEach((h, i) => {
        const s = i ? 1 : -1;
        const p = posAt(s, tt);
        h.reset();
        h.root.position.copy(p);
        h.root.rotation.set(0, Math.PI + s * .08, 0);
        if (tt < 2.75) { h.run(tt * 3.2 + i * .5, 1.15); h.torso.rotation.x = .26; }
        else { h.leg(0, .7, -.3); h.leg(1, .3); h.leg(2, -.5); h.leg(3, -.9, .3); h.squash(1.08); }
        h.arm(i ? 0 : 1, 1.1, .4, .8);
        h.face({ glint: 1, tilt: .42, open: .84, brow: 1 });
        h.flow.set(s * .25, .25, 1.3); h.flutter = 1.4;
        h.update(tt);
        keyz[i].position.copy(p).add(V(-s * 4.5, 10.5, -9));
        keyz[i].rotation.set(Math.PI / 2, 0, 0);
        keyz[i].rotateY(s * .4);
        wakes[i].update(a => posAt(s, Math.max(0, t - a)).add(V(-s * 4.5, 10.5, -4)), camera, .4, 1.7);
      });
      const leap = ease.inOut(invLerp(2.6, 4.0, t));
      const hit = t > SLAM ? Math.exp(-(t - SLAM) * 5) : 0;
      const sh = shake(t, hit * 2.2 + .25, 20, 14);
      const CAM = [[0, [-30, 9, 20]], [1.55, [-36, 10, -2]], [2.7, [-42, 19, 8]], [3.4, [-30, 30, 22]], [4, [-5, 26, 31]]];
      const AIM = [[0, [0, 12, 58]], [1.55, [4, 12, 36]], [2.7, [0, 12, 8]], [3.4, [0, 13, -8]], [4, [0, 16, -18]]];
      const cp = spline(t, CAM);
      look(camera, [cp[0] + sh[0], cp[1] + sh[1], cp[2]], spline(t, AIM), lerp(.07, 0, leap) - hit * .08, lerp(54, 50, leap));
      faceYaw(v.pip.root, camera);
      v.pip.set(.85).face('happy'); v.pip.update(camera, t, { rays: .5 });
      return summitPost({ focus: camera.position.distanceTo(heroes[0].root.position), range: 90, mis: 5.5, speed: .3, speedC: [.5, .45], shake: [sh[2] * 12, sh[1] * 5], ca: .014 + hit * .04,
        impact: (t > SLAM && t < SLAM + .09) ? 1 : 0, impA: '#14020e', impB: RED, impC: '#fff0c0' });
    },
  };
}

// ---------------------------------------------------------------- together
function turn() {
  const { scene, camera } = stage(44, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const heroes = pair(scene);
  const keyz = [bigKey(GOLD, 'p'), bigKey(CYAN, 'q')];
  scene.add(...keyz);
  const sparks = motes(500, [22, 12, 8], ['#ffffff', '#ffe090', '#a0f4ff'], .35, 81);
  sparks.position.set(0, 17, -17); scene.add(sparks);
  const flares = [-1, 1].map(s => put(scene, planeGeo(1, 1), glow(s < 0 ? GOLD : CYAN, 1, { keep: 1 }), HOLE(s).toArray()));
  const beams = [-1, 1].map(s => put(scene, planeGeo(1, 1), glow(s < 0 ? '#ffe090' : '#a0f4ff', 1.2, { keep: 1, shape: 1 }), HOLE(s).toArray()));
  const IN = .95, TURN = 1.45, DONE = 1.9;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const done = smooth(DONE, DONE + .5, t);
      siegeLight(CAGE_AT, .85, [[[-14, 18, -8], GOLD, 34, .35 + done], [[14, 18, -8], CYAN, 34, .35 + done]]);
      v.world.userData.update(t);
      v.beast.userData.update(v.rest, v.rest.len, t, { wave: 3, open: .9, aim: V(Math.sin(t * 5) * 20, 30, 40) });
      v.holes('#d89a00', '#00a8c8', .7 + done * 2);
      v.x.visible = true; v.x.scale.setScalar(1 + done * 1.2 + Math.sin(t * 40) * done * .12);
      heroes.forEach((h, i) => {
        const s = i ? 1 : -1;
        const dir = V(s * .55, -.06, .83).normalize();
        const depth = keys(tt, [[0, 9], [.55, 3], [IN, -.8, ease.in]]);
        const tip = HOLE(s).addScaledVector(dir, depth);
        const twist = ease.inOut(invLerp(TURN, DONE, tt)) * Math.PI / 2;
        keyz[i].position.copy(tip);
        keyz[i].quaternion.setFromUnitVectors(UP, dir);
        keyz[i].quaternion.premultiply(qq.setFromAxisAngle(dir, s * twist));
        const bow = tip.clone().addScaledVector(dir, 11);
        h.reset();
        h.root.position.copy(bow).add(V(s * 6.4, -7.5, 1.5));
        h.root.rotation.set(0, -s * .95, s * (.12 - twist * .2));
        h.arm(i ? 0 : 1, .35 + twist * .2, .2, 1.1);
        h.arm(i ? 1 : 0, -.2, -.5);
        h.leg(0, -.5, -.25); h.leg(1, -.2); h.leg(2, .3); h.leg(3, .6, .25);
        // a glance across to the other: now
        const nod = Math.sin(invLerp(1.05, 1.4, tt) * Math.PI);
        h.torso.rotation.x = nod * .16;
        h.face(tt > DONE ? { shape: 1 } : tt > TURN ? { shape: 3 } : tt > IN ? { glint: 1, open: .95, lookX: -s * .8 } : { glint: 1, tilt: .4, open: .82, brow: 1 });
        h.flow.set(s * 1.1, -.2, .5); h.flutter = 1 + done;
        h.update(tt);
        const flare = (t > IN ? Math.exp(-(t - IN) * 5) : 0) + done;
        flares[i].scale.setScalar(6 + flare * 22);
        flares[i].material.uniforms.uFade.value = Math.min(1, flare);
        beams[i].scale.set(done * 90 + .01, 2 + done * 2, 1);
        beams[i].material.uniforms.uFade.value = done;
        beams[i].position.copy(HOLE(s)).add(V(0, 0, 2));
      });
      sparks.userData.update(t, [0, 3, 6], 2);
      sparks.material.uniforms.uFade.value = t > IN ? .3 + done : 0;
      const click = t > IN ? Math.exp(-(t - IN) * 10) : 0;
      const bang = t > DONE ? Math.exp(-(t - DONE) * 5) : 0;
      const sh = shake(t, click * .5 + bang * 1.6 + smooth(TURN, DONE, t) * .12, 30, 21);
      const k = ease.inOut(invLerp(0, DONE, t));
      look(camera, [sh[0], lerp(27, 21, k) + sh[1], lerp(48, 36, k) + done * 6], [0, 16.5, -20], lerp(-.05, .02, k), 46);
      flares.forEach(f => f.quaternion.copy(camera.quaternion));
      faceYaw(v.pip.root, camera);
      v.pip.set(.85 + done * .15).face('happy'); v.pip.update(camera, t, { rays: .4 });
      if (t > DONE && t < DONE + .6) {
        const a = t - DONE;
        rays(c.g, 960, 540, 380 + a * 700, 1600, 40, 7 + Math.floor(a * 12), '#ffffff', 9);
      }
      return summitPost({ focus: 52, range: 40, mis: 7, bloom: .8, shake: [sh[2] * 12, sh[0] * 6], ca: .014 + (click + bang) * .05, vig: .54,
        impact: (t > DONE && t < DONE + .16) ? 1 : 0, impA: '#0a0420', impB: Math.floor(c.f / 2) % 2 ? '#ffc21c' : '#19e6ff', impC: '#ffffff',
        speed: smooth(DONE, DONE + .1, t) * .6, speedC: [.5, .55], flash: ease.in(invLerp(c.dur - .5, c.dur, t)) });
    },
  };
}

// ---------------------------------------------------------------- it comes apart
function shatter() {
  const { scene, camera } = stage(50, 1, 6000);
  const v = vaultSet();
  scene.add(v.group);
  const heroes = pair(scene);
  const core = put(scene, planeGeo(60, 330), glow('#ffd890', 1, { keep: 1 }), [0, 120, MONO.z - 2]);
  const r = rng(135);
  const stones = Array.from({ length: 240 }, () => ({ p: [r.range(-3, 3), r.range(4, 246), MONO.z + r.range(-8, 12)], v: [r.range(-34, 34), r.range(-4, 32), r.range(-6, 36)], s: Math.pow(r(), 2.2) * 4 + .5, spin: [r.range(-8, 8), r.range(-8, 8), r.range(-8, 8)] }));
  const rocks = instanced(new THREE.TetrahedronGeometry(1, 0), toon('#3a2c8c', { rim: 1.2, emissive: '#120a30' }), stones.map(() => ({ p: [0, -99, 0], s: [0, 0, 0] })));
  scene.add(rocks);
  const bars = Array.from({ length: 70 }, () => ({ d: V(r.range(-1, 1), r.range(-1, 1), r.range(-.4, 1)).normalize(), v: r.range(20, 60), spin: r.range(-12, 12), s: r.range(1, 3.4) }));
  const shards = instanced(new THREE.BoxGeometry(.3, 1, .3), neon('#ff3a6a', 1.8, { mask: 1 }), bars.map(() => ({ p: [0, -99, 0], s: [0, 0, 0] })));
  scene.add(shards);
  const sw = miniSwarm(300);
  scene.add(sw.group);
  const folk = Array.from({ length: 300 }, () => ({ p: [r.sign() * r.range(4, 68), 0, r.range(-6, 54)], ph: r() * 9, s: r.range(.36, .45) }));
  const sparks = sparkTrail(80);
  scene.add(sparks);
  const PIP = [[0, CAGE_AT.toArray()], [.8, [3, 54, 10]], [1.8, [6, 44, 46]], [2.7, [8, 24, 82]], [3.4, [10, 12, 98]], [4, [12, 0, 110]]];
  const pipAt = t => V(...spline(t, PIP));
  const CAM = [[0, [0, 24, 78]], [1.2, [-24, 32, 132]], [2.4, [-38, 30, 124]], [4, [-34, 26, 142]]];
  const AIM = [[0, [0, 26, -20]], [1.2, [0, 46, -20]], [2.4, [0, 26, 40]], [4, [8, 6, 100]]];
  const OFF = 3.35;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      siegeLight(pipAt(t), .3, [[[0, 60, -10], '#ffd890', 130, 1.2 * Math.exp(-t * .5)]]);
      v.world.userData.update(t);
      const open = keys(t, [[0, 0], [.12, 2.4, ease.in], [.8, 24, ease.out], [2, 38], [4, 47, ease.out]]);
      v.mono.L.position.set(-open, 0, 0); v.mono.R.position.set(open, 0, 0);
      v.mono.L.rotation.z = open * .0023; v.mono.R.rotation.z = -open * .0023;
      v.mono.mat.uniforms.uGlow.value.set('#ffc040');
      v.mono.mat.uniforms.uCharge.value = Math.exp(-t * 1.2) * 1.5 + .2;
      v.mono.name.position.y = 58 - ease.in(invLerp(.1, 1.4, t)) * 62;
      v.mono.name.rotation.z = ease.in(invLerp(.1, 1.4, t)) * -.9;
      v.mono.name.position.z = MONO.d / 2 + 1.4 + ease.out(invLerp(.1, 1.2, t)) * 18;
      v.holes('#d89a00', '#00a8c8', Math.max(0, 1.6 - t * 1.6));
      v.x.visible = t < .5; v.x.scale.setScalar(2.2 + t * 8);
      core.material.uniforms.uFade.value = (.2 + 1.8 * Math.exp(-t * 2.4));
      core.scale.x = .2 + open * .022;
      v.beast.userData.update(v.rest, v.rest.len, t, { wave: 3 + t * 3, open: 1, burst: Math.max(0, t - .2) * 1.0, aim: V(0, 90, 40) });
      v.trap.visible = t < .15;
      bars.forEach((b, i) => {
        const a = t - .15;
        if (a < 0) { shards.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }
        vv.copy(CAGE_AT).addScaledVector(b.d, 7 + b.v * (1 - Math.exp(-a * 2.4))).add(V(0, -a * a * 6, 0));
        qq.setFromEuler(ee.set(b.spin * a * .5, 0, b.spin * a));
        shards.setMatrixAt(i, m4.compose(vv, qq, ss.setScalar(b.s * clamp(2 - a))));
      });
      shards.instanceMatrix.needsUpdate = true;
      stones.forEach((q, i) => {
        const a = Math.min(t, .35) + Math.max(0, t - .35) * .34;
        vv.set(q.p[0] + q.v[0] * a, Math.max(.8, q.p[1] + q.v[1] * a - 13 * a * a), q.p[2] + q.v[2] * a);
        qq.setFromEuler(ee.set(q.spin[0] * a, q.spin[1] * a, q.spin[2] * a));
        rocks.setMatrixAt(i, m4.compose(vv, qq, ss.setScalar(t > .1 ? q.s : 0)));
      });
      rocks.instanceMatrix.needsUpdate = true;
      const cheer = smooth(.6, 1, t) * (1 - smooth(2.1, 2.6, t));
      folk.forEach((m, i) => sw.set(i, [m.p[0], Math.max(0, Math.sin(c.T * 9 + m.ph)) * cheer * 4, m.p[2]], [0, t > 2.3 ? Math.atan2(8 - m.p[0], 100 - m.p[2]) : Math.PI + Math.sin(m.ph), 0], m.s, 0));
      sw.commit();

      // thrown clear; then Clawd sees Pip going over the edge
      heroes.forEach((h, i) => {
        const s = i ? 1 : -1;
        const u = clamp(tt / 1.0);
        h.reset();
        const home = V(s * 16, 0, 38);
        let p = V(s * 20, 12, -3).lerp(home, ease.out(u)).add(V(0, Math.sin(u * Math.PI) * 14, 0));
        if (i === 0 && tt > 2.1) {
          const go = invLerp(2.1, OFF, tt);
          p = home.clone().lerp(V(0, 0, 70), ease.in(go));
          if (tt > OFF) { const a = tt - OFF; p = V(0, 0, 70).add(V(a * 12, a * 26 - a * a * 22, a * 44)); }
        }
        h.root.position.copy(p);
        h.root.rotation.set(tt < 1 ? -u * TAU : 0, s * -.3, 0);
        if (tt < 1) { h.arm(0, .9); h.arm(1, .9); h.face({ shape: 3 }); }
        else if (i === 0 && tt > 2.1) {
          h.root.rotation.y = .12;
          if (tt < OFF) { h.run(tt * 3.8, 1.2); h.torso.rotation.x = .34; h.face({ glint: 1, scale: 1.1, tilt: .3, brow: 1 }); }
          else { h.root.rotation.x = 1.5; h.arm(0, .6, 1.4, .8); h.arm(1, .6, 1.4, .8); h.face({ glint: 1, tilt: .3, brow: 1 }); }
        } else {
          h.squash(1 - Math.exp(-(tt - 1) * 7) * .3);
          const yay = 1 - smooth(1.9, 2.1, tt);
          h.arm(0, yay * .95); h.arm(1, yay * .95);
          h.face(tt < 2.0 ? { shape: 1 } : { glint: 1, scale: 1.18, lookX: -s * .5 });
        }
        h.flow.set(s * .4, .3, -1); h.flutter = 1.3;
        h.update(tt);
      });
      const boom = Math.exp(-t * 3.4);
      const sh = shake(t, boom * 2.4, 22, 6);
      const cp = spline(t, CAM);
      const follow = V(...spline(t, AIM)).lerp(pipAt(t).add(V(0, 7, -4)), smooth(1.9, 2.9, t));
      look(camera, [cp[0] + sh[0], cp[1] + sh[1], cp[2]], follow.toArray(), keys(t, [[0, .08], [1.4, -.02], [4, .06]]), keys(t, [[0, 50], [2.4, 50], [4, 44]]));
      v.pip.root.position.copy(pipAt(tt));
      faceYaw(v.pip.root, camera);
      v.pip.root.rotation.z = tt * 2.4;
      v.pip.root.scale.setScalar(1 + smooth(1.4, 3, t) * .5);
      v.pip.set(lerp(1, .26, smooth(.7, 2.8, t))).face(t < .9 ? 'happy' : 'sad');
      v.pip.update(camera, t, { rays: Math.max(0, 1 - t * .7), halo: 1 + smooth(1.4, 2.6, t) * .5 });
      sparks.userData.update(pipAt, tt, { size: 1.4, spread: 1, life: .8 });
      return summitPost({ focus: 150, range: 260, bloom: .85, ca: .016 + boom * .06, zoom: boom * 1.1, speedC: [.5, .45], flash: clamp(1 - t * 3) * .9, shake: [sh[2] * 12, 0] });
    },
  };
}

// ---------------------------------------------------------------- the long fall
function fallingSky(scene) {
  const world = skyOcean();
  scene.add(world);
  world.userData.mono.visible = false;
  const tower = mono896({ broken: true });
  tower.position.set(430, -330, -900); tower.scale.setScalar(1.5);
  scene.add(tower);
  return world;
}

function catchShot() {
  const { scene, camera } = stage(48, 1, 6000);
  const world = fallingSky(scene);
  const hero = new Clawd({ glowLift: '#240c06' }).addTo(scene);
  const pip = new Pip({ size: 3.1 }).addTo(scene);
  const wind = motes(900, [60, 90, 60], ['#fff0d0', '#ffffff', '#bff0ff'], .35, 33);
  scene.add(wind);
  const sparks = sparkTrail(70);
  scene.add(sparks);
  const CATCH = 2.75;
  const yAt = t => keys(t, [[0, 330], [CATCH, 170, x => x], [5, 96, ease.out]]);
  const pipFree = t => V(Math.sin(t * 1.6) * 3, yAt(t), Math.cos(t * 1.2) * 2);
  const wake = trail(scene, '#ffb858', .7);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const near = ease.inOut(invLerp(0, CATCH, tt));
      const gap = lerp(30, 0, Math.pow(near, 1.6));
      const pf = pipFree(tt);
      const body = pf.clone().add(V(-gap * .34, gap - 6.5 * (1 - near * .3), -3.5 - gap * .1));
      const held = smooth(CATCH - .12, CATCH + .12, tt);
      const curl = ease.inOut(invLerp(CATCH, CATCH + .8, tt));
      hero.reset();
      hero.root.position.copy(body).add(V(0, -curl * 1, 0));
      // head first after Pip, then curling round
      hero.root.rotation.set(lerp(2.3, -.12, curl), lerp(.25, .45, curl) + Math.sin(tt * 2) * .05, lerp(.25, .08, curl));
      if (tt < CATCH) {
        const reach = smooth(1.2, 2.4, tt);
        hero.arm(0, .5 + reach * .3, .5 + reach * .9, reach * 1.8); hero.arm(1, .5 + reach * .3, .5 + reach * .9, reach * 1.8);
        for (let i = 0; i < 4; i++) hero.leg(i, -.3 + Math.sin(tt * 14 + i * 1.8) * .2, (i - 1.5) * .18);
        hero.face(tt < 1.9 ? { glint: 1, tilt: .36, brow: 1, open: .86 } : { glint: 1, scale: 1.18 });
      } else {
        hero.arm(0, -.1, 1.3, .6); hero.arm(1, -.1, 1.3, .6);
        for (let i = 0; i < 4; i++) hero.leg(i, -.7 * curl, (i - 1.5) * .1);
        hero.squash(1 - Math.max(0, wobble(tt - CATCH, 3, 6)) * .12);
        hero.face(tt < 3.5 ? { shape: 1 } : { glint: .8, open: .62, lookY: -.8 });
      }
      hero.flow.set(.1, 1, .15); hero.flutter = 1.5 - curl * .6;
      hero.update(tt);
      hero.root.updateMatrixWorld(true);
      const arms = hero.root.localToWorld(V(0, 3.6, 5.4));
      const p = pf.clone().lerp(arms, held);

      const close = ease.inOut(invLerp(CATCH - .4, CATCH + 1.4, t));
      const aim = pf.clone().lerp(body, .5).lerp(arms, close);
      const off = V(...keys(t, [[0, [34, 22, 44]], [CATCH - .3, [30, 6, 34]], [CATCH + 1.4, [8, 6, 27]], [5, [4, 5, 25]]]));
      const hit = t > CATCH ? Math.exp(-(t - CATCH) * 7) : 0;
      const sh = shake(t, .3 * (1 - close) + hit * 1.2, 14, 17);
      const cam = aim.clone().add(off);
      look(camera, [cam.x + sh[0], cam.y + sh[1], cam.z], aim.toArray(), keys(t, [[0, -.25], [CATCH, .1], [5, 0]]), keys(t, [[0, 52], [CATCH, 46], [5, 40]]));
      pip.root.position.copy(p);
      faceYaw(pip.root, camera, -.2);
      pip.root.rotation.z = (1 - held) * tt * 2.4;
      pip.set(lerp(.26, .16, close)).face('sad');
      pip.update(camera, t, { rays: 0 });
      sparks.userData.update(pipFree, Math.min(tt, CATCH), { size: .9, spread: .8, life: .7 });
      sparks.visible = tt < CATCH + .5;
      wake.update(a => pipFree(Math.max(0, t - a)), camera, .5, 1.6);
      wake.mesh.visible = t < CATCH;
      wind.position.copy(aim); wind.userData.update(t, [0, lerp(80, 24, close), 0], .6);
      setLight({ key: '#b8c0ff', keyDir: [-.5, .55, .5], shade: '#2c2080', amb: '#0e0c3a', rimA: '#ff8ac8', rimB: '#5af4ff', rimDirA: [.8, -.3, -.3], rimDirB: [-.9, .35, -.3], fog: '#9a64b0', near: 700, far: 3100,
        points: [[[p.x + 2, p.y + 1, p.z + 5], '#ffc040', 24, .25]] });
      world.userData.update(t);
      return { focus: camera.position.distanceTo(arms), range: 40, mis: 5, bloom: .7, bloomTh: .93, anam: .1, ca: .012 + hit * .04, vig: .46, half: .17, sat: 1.05, contrast: 1.07, lift: [.01, .006, .045], rimW: 3,
        speed: (1 - close) * .35, speedC: [.5, .6], flash: clamp(1 - t * 3) * .5 };
    },
  };
}

// ---------------------------------------------------------------- light
function dawnShot() {
  const { scene, camera } = stage(42, 1, 6000);
  const world = fallingSky(scene);
  const beast = whale();
  scene.add(beast);
  const hero = new Clawd({ glowLift: '#240c06' }).addTo(scene);
  const pip = new Pip({ size: 3.1 }).addTo(scene);
  const sparks = sparkTrail(120);
  scene.add(sparks);
  const sun = put(scene, planeGeo(1, 1), glow('#ff9a40', .3, { keep: 1 }), [560, 10, -1700]);
  const bloomRing = put(scene, planeGeo(1, 1), glow('#fff0c0', 1.2, { keep: 1, shape: 3 }), [0, 0, 0]);
  const dust = motes(500, [60, 30, 60], ['#fff0c0', '#ffd0a0', '#ffffff'], .35, 91);
  scene.add(dust);
  const LAND = .8, WAKE = 1.7, RISE = 2.75;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const dawn = smooth(RISE - .1, 4.3, t);
      G.uDawn.value = dawn;
      beast.position.set(t * 4, keys(t, [[0, -74], [LAND + .2, -24], [4.5, -6]].map(([a, b]) => [a, b, ease.out])), 0);
      beast.rotation.set(0, .1, .1);
      beast.updateMatrixWorld(true);
      const swim = t * 1.1;
      beast.userData.update(swim);
      beast.userData.eye(smooth(.9, 1.4, t), -.1, .1);
      beast.userData.life(1 + dawn);
      const feet = beast.localToWorld(skinAt(.075, 0, swim));
      const fall = 1 - ease.out(invLerp(0, LAND, tt));
      hero.reset();
      hero.root.position.copy(feet).add(V(-fall * 3, fall * 24 - .2, 0));
      hero.root.rotation.set(0, .45, .08);
      hero.squash(1 - (tt > LAND ? Math.exp(-(tt - LAND) * 7) * .2 : 0));
      const up = smooth(RISE, RISE + .5, tt);
      hero.arm(0, -.1 + up * .9, 1.3 * (1 - up), .6 * (1 - up)); hero.arm(1, -.1 + up * .9, 1.3 * (1 - up), .6 * (1 - up));
      hero.torso.rotation.x = .1 * (1 - up) - up * .16;
      hero.face(tt < WAKE + .3 ? { glint: .8, open: .62, lookY: -.8 } : tt < RISE ? { glint: 1, scale: 1.2, lookY: -.6 } : tt < 3.5 ? { glint: 1, scale: 1.15, lookY: .9 } : { shape: 1 });
      hero.flow.set(-1, .2, -.1); hero.flutter = .6 + up * .5;
      hero.update(tt);
      hero.root.updateMatrixWorld(true);
      const arms = hero.root.localToWorld(V(0, 3.6, 5.4));
      const riseAt = s => arms.clone().add(V(0, ease.inOut(invLerp(RISE, 4.5, s)) * 30, 0)).add(V(Math.sin(s * 6) * smooth(RISE, RISE + .4, s) * 3, 0, 0));
      const p = riseAt(tt);
      const lum = keys(t, [[0, .16], [WAKE, .18], [WAKE + .25, .55], [WAKE + .45, .4], [RISE, 1]]);

      const wide = ease.inOut(invLerp(RISE, 4.5, t));
      const aim = arms.clone().add(V(0, 1 + wide * 17, 0));
      const k = ease.inOut(invLerp(.2, RISE, t));
      const dist = lerp(lerp(62, 24, k), 112, wide);
      look(camera, [aim.x + dist * .28, aim.y + lerp(7, 2, k) - wide * 6, aim.z + dist * .96], aim.toArray(), 0, 42);
      pip.root.position.copy(p);
      faceYaw(pip.root, camera, -.15);
      pip.root.rotation.z = wide * Math.sin(t * 5) * .3;
      pip.root.scale.setScalar(1 + wide * .45);
      pip.set(lum).face(t < WAKE ? 'sad' : t < RISE - .3 ? 'open' : 'happy');
      pip.update(camera, t, { halo: lerp(.4, .7, wide), rays: dawn * .6 });
      sparks.userData.update(riseAt, tt, { size: 1.2, spread: 2, life: 1, from: RISE });
      const a = invLerp(RISE, RISE + 1.1, t);
      bloomRing.visible = a > 0 && a < 1;
      bloomRing.position.copy(p); bloomRing.quaternion.copy(camera.quaternion);
      bloomRing.scale.setScalar(8 + ease.out(a) * 220); bloomRing.material.uniforms.uFade.value = 1 - a;
      sun.quaternion.copy(camera.quaternion);
      sun.scale.setScalar(200 + dawn * 700); sun.material.uniforms.uFade.value = dawn;
      dust.position.copy(aim); dust.userData.update(t, [-4, 2, 0], 1);
      dust.material.uniforms.uFade.value = dawn;
      const mix = (a1, b) => '#' + new THREE.Color(a1).lerp(new THREE.Color(b), dawn).getHexString();
      setLight({ key: mix('#b8c0ff', '#ffe0c0'), keyDir: [-.4, .5, .7], shade: mix('#2c2080', '#6a3478'), amb: mix('#0e0c3a', '#3a1c40'), rimA: mix('#ff8ac8', '#ffc060'), rimB: mix('#5af4ff', '#ffe0a0'), rimDirA: [.8, -.3, -.3], rimDirB: [-.9, .35, -.3], fog: mix('#9a64b0', '#f0a890'), near: 700, far: 3100,
        points: [[[p.x, p.y + 1, p.z + 4], '#ffc040', 20 + lum * 40, lum * .28]] });
      world.userData.update(t);
      const burstNow = t > RISE ? Math.exp(-(t - RISE) * 4) : 0;
      return { focus: camera.position.distanceTo(p), range: 60 + wide * 300, mis: 4, bloom: .6 + burstNow * .2, bloomTh: .92, anam: .14, ca: .01, vig: .36, half: .17, sat: 1.14, contrast: 1.05, lift: [.02 + dawn * .02, .01, .04], rimW: 3,
        flash: burstNow * .3 + ease.in(invLerp(c.dur - .35, c.dur, t)) * .9, flashCol: '#fff0d0' };
    },
  };
}

// ---------------------------------------------------------------- morning
function home() {
  const { scene, camera } = stage(48, 1, 6000);
  const world = nightCity({ broken: true });
  scene.add(world);
  const sk = world.userData.sky.material.uniforms;
  const C = h => new THREE.Color(h);
  const night = { top: sk.uTop.value.clone(), mid: sk.uMid.value.clone(), low: sk.uLow.value.clone(), cloud: sk.uCloud.value.clone() };
  const day = { top: C('#2c3c9c'), mid: C('#b0609c'), low: C('#ffb06c'), cloud: C('#ffd89a') };
  const hero = new Clawd({ glowLift: '#1c0600' }).addTo(scene);
  const pip = new Pip({ size: 2.4 }).addTo(scene);
  const sparks = sparkTrail(90);
  scene.add(sparks);
  const beast = whale();
  beast.scale.setScalar(.62);
  scene.add(beast);
  const flock = birds(300, [{ c: [-40, 70, -420], r: 130, a: 0, w: .2 }, { c: [90, 40, -380], r: 90, a: 2.5, w: -.26 }, { c: [-160, 100, -520], r: 180, a: 4, w: .15 }], 33);
  scene.add(flock);
  const sun = put(scene, planeGeo(1000, 1000), glow('#ff9a40', .34, { keep: 1 }), [60, -40, -1480]);
  const dust = motes(520, [60, 34, 60], ['#ffe0a0', '#ffffff', '#ffb0d0'], .2, 99);
  scene.add(dust);
  const HEAD = V(0, 8.9, -6.5);
  const pipAt = t => {
    const land = ease.inOut(invLerp(.2, 2.3, t));
    const a = (1 - land) * 7;
    const hop = t > 2.3 ? Math.max(0, Math.sin((t - 2.3) * 7)) * Math.exp(-(t - 2.3) * 1.6) * 2 : 0;
    return HEAD.clone().add(V(Math.sin(a) * 16 * (1 - land), (1 - land) * 22 + hop, Math.cos(a) * 10 * (1 - land) - 10 * (1 - land)));
  };
  const CAM = [[0, [13, 12.5, 25]], [2.8, [15, 14, 31]], [5.4, [36, 46, 112]], [7, [40, 52, 124]]];
  const AIM = [[0, [-2.5, 4, -70]], [2.8, [-5, 5, -90]], [5.4, [6, -2, -250]], [7, [8, -3, -260]]];
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const dawn = smooth(0, 4.2, t);
      // the light comes back, outward from the two of them
      lightFollows(V(0, 0, -6), keys(t, [[0, 40], [.4, 90], [3.4, 1900]]));
      for (const k of ['Top', 'Mid', 'Low', 'Cloud']) sk['u' + k].value.copy(night[k.toLowerCase()]).lerp(day[k.toLowerCase()], .25 + dawn * .75);
      sk.uStars.value = .6 * (1 - dawn);
      const mix = (a, b) => '#' + C(a).lerp(C(b), dawn).getHexString();
      const p = pipAt(tt);
      setLight({ key: mix('#a890e8', '#e8a888'), keyDir: [lerp(-.35, .55, dawn), lerp(.7, .35, dawn), .6], shade: mix('#261a6c', '#4a2c84'), amb: mix('#0b0a2c', '#2a1840'),
        rimA: '#ff1fb4', rimB: mix('#19e6ff', '#ffb060'), rimDirA: [-1, .3, -.2], rimDirB: [1, .35, -.25], fog: mix('#3a1c6c', '#d8849c'), near: 230, far: lerp(1650, 1350, dawn), lowFog: mix('#a85a90', '#ffc08a'), lowY: -235 + dawn * 80, lowH: 380,
        points: [[[p.x, p.y + 1, p.z + 3], '#ffc050', 24, .4]] });
      world.userData.update(t);
      sun.position.y = lerp(-220, 60, dawn);
      world.userData.moon(clamp(1 - dawn * 1.5));
      sun.material.uniforms.uFade.value = dawn;
      beast.position.set(lerp(-330, 90, t / c.dur), lerp(10, 44, ease.inOut(t / c.dur)), -520);
      beast.rotation.set(0, .22, .05);
      beast.updateMatrixWorld(true);
      beast.userData.update(t + 3);
      beast.userData.eye(1, 0, 0);
      flock.userData.update(t);
      dust.userData.update(t, [1, 1.4, .2], .5);
      perch(hero, tt);
      const turn = smooth(2.9, 3.5, tt);
      hero.root.rotation.y = Math.PI - turn * 2.5;
      hero.squash(1 - Math.max(0, wobble(tt - 2.3, 3, 7)) * .13);
      hero.face(tt < 2.3 ? { glint: 1, lookY: .8 } : { shape: 1 });
      const sweep = lerp(.41, -2.76, turn) + Math.sin(t * 1.4) * .12;
      hero.flow.set(Math.cos(sweep) * 1.35, .2, Math.sin(sweep) * 1.35); hero.flutter = .7;
      hero.update(tt);
      look(camera, spline(t, CAM), spline(t, AIM), 0, keys(t, [[0, 50], [7, 52]]));
      pip.root.position.copy(p);
      faceYaw(pip.root, camera, Math.sin(t * 2) * .2);
      pip.root.rotation.z = Math.sin(tt * 3) * .1;
      pip.face('happy');
      pip.update(camera, t, { halo: 1 - smooth(2.3, 3.4, t) * .2, rays: .5 });
      sparks.userData.update(pipAt, tt, { size: .9, spread: .7 });
      sparks.material.uniforms.uFade.value = 1 - smooth(2.4, 3.2, t);
      return cityPost({ focus: camera.position.distanceTo(hero.root.position), range: 260, bloom: .82, oil: .55, mis: 4, vig: .4,
        flash: clamp(1 - t * 2.2) * .8, flashCol: '#fff0d0', black: smooth(c.dur - 1.0, c.dur - .05, t), lift: [.012 + dawn * .03, .004 + dawn * .01, .04] });
    },
  };
}

export const rescue = { run, turn, shatter, catch: catchShot, dawn: dawnShot, home };
