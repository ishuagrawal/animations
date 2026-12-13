// Act 2 - the chase: down the Data Falls after the thief, almost, and then up on the leviathan.
import { THREE, allLit, boxGeo, faceYaw, lightFollows, look, planeGeo, put, rbox, stage, trail } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { instanced, motes } from '../sets/city.js';
import { dataFalls, envelopeTexture, halfWidth } from '../sets/falls.js';
import { skinAt, skyOcean, whale } from '../sets/leviathan.js';
import { Pip, cage, sparkTrail } from '../sets/pip.js';
import { helix, route, wyrm } from '../sets/wyrm.js';
import { glow, neon, screen, setLight, toon } from '../gfx/materials.js';
import { burst } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spline, wobble } from '../core/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), ee = new THREE.Euler();

// the way the thief flew down the canyon
const CANYON = [[0, 60, 260], [0, 30, 150], [10, 0, 40], [-16, -20, -60], [18, -32, -150], [-18, -24, -240], [12, -8, -310], [-6, 8, -392], [16, -14, -470], [-10, -22, -560], [4, -8, -640], [0, 20, -720], [0, 80, -790], [0, 200, -830]];

const canyonLight = (p, cageAt) => setLight({
  key: '#c8c0f0', keyDir: [.45, .65, .6], shade: '#241c6c', amb: '#080a28', rimA: '#ffc050', rimB: '#ff3ab8', rimDirA: [-.2, -.7, -.5], rimDirB: [1, .4, -.3],
  fog: '#1c3478', near: 190, far: 1350, lowFog: '#a85a80', lowY: -130, lowH: 190,
  points: [[[p.x - 8, p.y - 9, p.z - 2], '#ff9a40', 30, .4], [[cageAt.x, cageAt.y, cageAt.z + 4], '#ffc040', 110, 1.15], [[0, 20, -800], '#ffd8a0', 520, .6], [[-60, -40, p.z - 60], '#3af0ff', 120, .5]],
});
const canyonPost = (o = {}) => ({
  focus: 60, range: 190, mis: 4, bloom: .7, bloomTh: .93, anam: .08, ca: .012, vig: .44, half: .17, oil: .55, oilNear: 190, oilFar: 600, oilRad: 6,
  sat: 1.16, contrast: 1.1, lift: [.008, .006, .038], rimW: 3, ...o,
});

// The envelope Clawd surfs on.
function packet() {
  const g = new THREE.Group();
  const tex = envelopeTexture();
  put(g, rbox(12.4, 1, 8.8, .4), toon('#ffd27a', { rim: 1.2, mask: 1, emissive: '#5a3000' }), [0, -.55, 0]);
  put(g, planeGeo(12, 8.4), screen(tex, { intensity: 1.05, scan: 0, mask: 1 }), [0, .02, 0], [-Math.PI / 2, 0, 0]);
  put(g, boxGeo(12.7, .22, 9.1), neon('#ff2bb0', 2, { mask: 1 }), [0, -.55, 0]);
  put(g, planeGeo(30, 20), glow('#ffb040', .26, { keep: 1 }), [0, -1.4, 0], [-Math.PI / 2, 0, 0]);
  return g;
}

// A footbridge built from loose blocks, so the thief's tail can smash it.
function bridge(y, z, hitAt, hitX) {
  const r = rng(392);
  const hw = halfWidth(y) + 12;
  const pieces = [];
  const add = (p, s, c) => {
    const d = Math.abs(p[0] - hitX);
    pieces.push({
      p, s, c, loose: d < 52, delay: d / 520,
      v: [(p[0] - hitX) * r.range(.5, 1.1) + r.range(-6, 6), r.range(-14, 26) * (1 - d / 90), r.range(-12, 46)],
      spin: [r.range(-5, 5), r.range(-5, 5), r.range(-5, 5)],
    });
  };
  const arch = x => y - 3 - 20 * (x / hw) ** 2;
  for (let x = -hw; x < hw; x += 5.6) {
    for (const dz of [-1.8, 1.8]) add([x + 2.8, y, z + dz], [5.4, 1.5, 3.5], '#241c6a');
    for (const dz of [-2.8, 2.8]) {
      add([x + 2.8, arch(x + 2.8), z + dz], [6.2, 1.2, 1.2], '#1a1456');
      add([x, (arch(x) + y) / 2, z + dz], [.8, Math.max(.8, y - arch(x)), .8], '#1a1456');
      add([x + 2.8, y + 2.6, z + dz], [5.6, .4, .4], '#3a3090');
      add([x, y + 1.6, z + dz], [.5, 2.2, .5], '#3a3090');
    }
    add([x + 1, y - 1.6, z + 3.9], [1, 1.3, 1], r() < .5 ? '#ffc860' : '#ff6ac8');
  }
  const mesh = instanced(new THREE.BoxGeometry(1, 1, 1), toon('#ffffff', { rim: .9, mask: 1 }), pieces.map(q => ({ p: q.p, s: q.s, c: q.c })));
  mesh.userData.update = t => {
    pieces.forEach((q, i) => {
      const a = q.loose ? Math.max(0, t - hitAt - q.delay) : 0;
      const k = 1 - Math.exp(-a * 1.7);
      vv.set(q.p[0] + q.v[0] * k, q.p[1] + q.v[1] * k - a * a * 5, q.p[2] + q.v[2] * k);
      qq.setFromEuler(ee.set(q.spin[0] * k, q.spin[1] * k, q.spin[2] * k));
      mesh.setMatrixAt(i, m4.compose(vv, qq, ss.set(...q.s)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

function surfPose(hero, tt, bank, pitch) {
  hero.root.rotation.set(pitch * .6, Math.PI - .5, bank);
  hero.arm(0, .35 + Math.sin(tt * 3) * .12, -.3); hero.arm(1, .2 - Math.sin(tt * 3) * .12, .35);
  hero.leg(0, .1, -.3); hero.leg(1, -.1, -.1); hero.leg(2, .1, .1); hero.leg(3, -.1, .3);
}

// ---------------------------------------------------------------- down the Data Falls
function canyon() {
  const { scene, camera } = stage(62);
  const world = dataFalls({ without: -392 });
  scene.add(world);
  const SMASH = 4.85;
  const deck = bridge(-24, -392, SMASH, 0);
  scene.add(deck);
  const beast = wyrm({ n: 34, size: 12 });
  scene.add(beast);
  const trap = cage(7.5);
  scene.add(trap);
  const pip = new Pip({ size: 3.4 }).addTo(scene);
  const board = packet();
  board.scale.setScalar(.8);
  scene.add(board);
  const hero = new Clawd({ glowLift: '#2c0a06' }).addTo(scene);
  hero.root.scale.setScalar(.9);
  const wake = trail(scene, '#ffb858', .9), wake2 = trail(scene, '#ff2bb0', .8);
  const sparks = sparkTrail(130);
  scene.add(sparks);
  const path = route(CANYON);
  const tailS = t => keys(t, [[0, 322], [1.2, 402], [2.4, 488], [3.6, 578], [4.6, 668], [5.4, 728], [6.4, 815], [7.5, 925]].map(([a, b]) => [a, b, x => x]));
  const HERO = [[0, [6, -6, 8]], [1.2, [-10, -32, -72]], [2.4, [11, -40, -152]], [3.6, [-11, -34, -242]], [4.6, [6, -26, -318]], [5.4, [-3, -17, -392]], [6.3, [9, -32, -462]], [7.5, [-5, -26, -566]]];
  const heroAt = t => V(...spline(t, HERO));
  const smoke = motes(500, [70, 50, 30], ['#fff0d0', '#c89aff', '#7af0ff'], .5, 61);
  smoke.position.set(0, -20, -392); scene.add(smoke);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const p = heroAt(tt), vel = heroAt(tt + .05).sub(heroAt(tt - .05)).multiplyScalar(10);
      const lash = smooth(SMASH - .75, SMASH - .05, t) * (1 - smooth(SMASH + .1, SMASH + .8, t));
      beast.userData.update(path, tailS(t) + beast.userData.length - 6, t, { wave: 3.4, open: .35 + lash * .6, reach: { to: V(0, -22, -392), w: lash * .92, n: 15 } });
      const cageAt = beast.userData.grip(7.5);
      lightFollows(cageAt, 200);
      canyonLight(p, cageAt);
      world.userData.update(t);
      deck.userData.update(t);
      trap.position.copy(cageAt); trap.rotation.y = t * 1.1;

      const bank = clamp(-vel.x * .018, -.6, .6), pitch = clamp(vel.y * .006, -.45, .55);
      hero.reset();
      hero.root.position.copy(p);
      surfPose(hero, tt, bank, pitch);
      // jumps the board through the wreckage
      const hop = Math.sin(clamp(invLerp(5.05, 5.85, tt)) * Math.PI);
      hero.root.position.y += hop * 7;
      hero.root.rotation.z += hop * 1.1;
      hero.face(hop > .2 ? { shape: 3 } : { glint: 1, open: .9, tilt: .3, brow: 1 });
      hero.flow.set(-vel.x * .03 + .25, -vel.y * .03 + .1, -vel.z * .03 + .2);
      hero.flutter = 1.2;
      hero.update(tt);
      board.position.set(p.x, p.y - .7 + hop * 7, p.z);
      board.rotation.set(pitch * .6, Math.PI - .5 + hop * 1.4, hero.root.rotation.z);

      // behind Clawd, with Pip's cage always ahead
      const off = V(...keys(t, [[0, [14, 17, 34]], [1.6, [-16, 12, 29]], [3.2, [17, 19, 36]], [4.5, [-6, 15, 30]], [5.4, [13, 9, 25]], [6.4, [-18, 14, 30]], [7.5, [-10, 10, 25]]]));
      const cam = heroAt(t).add(off);
      const aim = heroAt(t).lerp(cageAt, .6).add(V(0, 1, 0));
      const hit = t > SMASH ? Math.exp(-(t - SMASH) * 5) : 0;
      const sh = shake(t, .12 + hit * 2.2, 18, 7);
      look(camera, [cam.x + sh[0], cam.y + sh[1], cam.z], aim.toArray(), bank * .24 + hop * .12, keys(t, [[0, 66], [1, 60], [5, 60], [5.5, 68], [7.5, 58]]));
      for (const [w, dz, wd] of [[wake, -2.2, 2.0], [wake2, 2.2, 1.2]]) w.update(s => heroAt(Math.max(0, t - s)).add(V(dz, -1.4, 3)), camera, .5, wd);
      pip.root.position.copy(cageAt);
      faceYaw(pip.root, camera);
      pip.root.rotation.z = Math.sin(t * 11) * .22;
      pip.face('sad');
      pip.update(camera, t, { halo: 1, rays: .7 });
      sparks.userData.update(s => path.at(tailS(s) - 10), tt, { size: 1.5, spread: 1.7, life: .8 });
      smoke.userData.update(t, [3, 2, 14], 2);
      smoke.material.uniforms.uFade.value = smooth(SMASH, SMASH + .1, t) * (1 - smooth(SMASH + 1, SMASH + 2, t));
      if (t > SMASH && t < SMASH + .25) burst(c.g, 960, 560, 300 * ease.outBack(clamp((t - SMASH) / .1)), 4, 'rgba(255,255,255,.9)', { n: 11, inner: .2 });
      return canyonPost({
        focus: camera.position.distanceTo(p), speed: .16 + hop * .3, speedC: [.5, .5], shake: [sh[2] * 12, 0], ca: .012 + hit * .05,
        zoom: clamp(1 - t * 2.6) * .8, flash: (t > SMASH && t < SMASH + .05) ? .5 : 0,
        impact: (t > SMASH + .05 && t < SMASH + .13) ? 1 : 0, impA: '#0a0420', impB: '#ff1f4f', impC: '#fff0b0',
      });
    },
  };
}

// ---------------------------------------------------------------- almost
function grab() {
  const { scene, camera } = stage(44);
  const world = dataFalls({ without: -392 });
  scene.add(world);
  const beast = wyrm({ n: 34, size: 12 });
  scene.add(beast);
  const trap = cage(7);
  scene.add(trap);
  const pip = new Pip({ size: 3.1 }).addTo(scene);
  const board = packet();
  board.scale.setScalar(.8);
  scene.add(board);
  const hero = new Clawd({ glowLift: '#2c0a06' }).addTo(scene);
  const touch = put(scene, planeGeo(14, 14), glow('#fff0b0', .7, { keep: 1, shape: 0 }), [0, 0, 0]);
  const ring = put(scene, planeGeo(1, 1), glow('#ffe090', 1.3, { keep: 1, shape: 3 }), [0, 0, 0]);
  const air = motes(500, [60, 40, 60], ['#fff0d0', '#ffffff', '#7ff0ff'], .3, 12);
  scene.add(air);
  const path = route(CANYON);
  const along = t => keys(t, [[0, 515], [.9, 575], [3.0, 640], [4.5, 775]].map(([a, b]) => [a, b, x => x]));
  const LATCH = .95, YANK = 3.85;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const back = smooth(2.7, 3.35, t);
      const headS = along(t) + beast.userData.length - 6;
      beast.userData.update(path, headS, t, { wave: 2.4, open: .2 + back * .8, aim: back > .1 ? path.at(headS + 20).lerp(path.at(along(t)).add(V(20, 0, 20)), back) : null });
      const base = beast.userData.grip(7);
      const whip = ease.in(invLerp(YANK, YANK + .35, t));
      const cageAt = base.clone().add(V(0, whip * 22, -whip * 10));
      lightFollows(cageAt, 200);
      canyonLight(cageAt.clone().add(V(0, 0, 14)), cageAt);
      world.userData.update(t);
      trap.position.copy(cageAt); trap.rotation.y = .3 + Math.sin(t * 2) * .12;

      // leaps from the board and hangs on to the bars
      const leapT = invLerp(.25, LATCH, tt);
      const rest = cageAt.clone().add(V(3, -9.5, 12.5));
      const from = base.clone().add(V(8, -20, 38));
      const p = tt < LATCH ? from.clone().lerp(rest, ease.out(leapT)).add(V(0, Math.sin(leapT * Math.PI) * 7, 0)) : rest.clone();
      hero.reset();
      hero.root.position.copy(p);
      const off = clamp((tt - YANK) / .5);
      if (tt < .25) { surfPose(hero, tt, 0, 0); hero.squash(1 - tt * .8); hero.face({ glint: 1, tilt: .3, brow: 1 }); }
      else if (tt < LATCH) {
        hero.root.rotation.set(-.2, 2.2, -.3 + leapT * .3);
        hero.arm(1, .7, .4, 1.6); hero.arm(0, .3, -.5); hero.leg(0, .7, -.3); hero.leg(3, -.7, .3);
        hero.face({ shape: 3 });
      } else {
        const sway = Math.sin(tt * 5) * .07;
        hero.root.rotation.set(-.08, 2.15 - smooth(3.1, 3.4, tt) * .9, sway);
        hero.squash(1 - Math.max(0, wobble(tt - LATCH, 3, 6)) * .18);
        hero.arm(1, .42, .15, 1.5 + (tt > 1.8 && tt < 3.0 ? smooth(1.8, 2.2, tt) * .7 : 0)); hero.arm(0, -.1, -.3);
        for (let i = 0; i < 4; i++) hero.leg(i, .5 + Math.sin(tt * 7 + i) * .22, 0);
        hero.face(tt < 1.5 ? { glint: 1, scale: 1.1, lookX: .5, lookY: .4 } : tt < 2.9 ? { shape: 1 } : { glint: 1, scale: 1.2, lookX: -.6, lookY: .5 });
      }
      if (off > 0) {
        hero.root.position.add(V(off * 4, -off * 3, off * 16));
        hero.root.rotation.z += off * 2.5;
        hero.face({ shape: 3 });
      }
      hero.flow.set(.2, .25, 1.4); hero.flutter = 1.5;
      hero.update(tt);
      board.position.copy(tt < .25 ? from.clone().add(V(0, -.7, 0)) : from.clone().add(V(0, -.7 - (tt - .25) * 26, (tt - .25) * 20)));
      board.rotation.set(0, Math.PI - .5 + Math.max(0, tt - .25) * 3, Math.max(0, tt - .25) * 2);
      board.visible = tt < 1.4;

      // Pip comes to the near side of the cage
      const meet = ease.inOut(invLerp(1.2, 1.9, tt));
      pip.root.position.copy(cageAt).add(V(meet * 1.2, -meet * 1.6, meet * 3.6));
      const touchAt = cageAt.clone().add(V(2.4, -3.2, 6.8));
      const k = invLerp(2.2, 3.0, t);
      touch.position.copy(touchAt); ring.position.copy(touchAt);
      touch.material.uniforms.uFade.value = k > 0 ? (1 - k) * .8 : 0;
      ring.scale.setScalar(2 + ease.out(k) * 22); ring.material.uniforms.uFade.value = k > 0 && k < 1 ? 1 - k : 0;

      const close = ease.inOut(invLerp(1.0, 2.4, t));
      const dist = lerp(lerp(52, 33, close), 56, back);
      const aim = cageAt.clone().add(V(0, -2.5 + back * 5, 6 - back * 14));
      const hit = t > LATCH ? Math.exp(-(t - LATCH) * 8) : 0;
      const yank = t > YANK ? Math.exp(-(t - YANK) * 6) : 0;
      const sh = shake(t, .15 + hit * 1 + back * .2 + yank * 2, 20, 8);
      look(camera, [aim.x + dist * .96 + sh[0], aim.y + 3 + sh[1] - back * 6, aim.z + dist * .2], aim.toArray(), lerp(-.08, .04, close) + back * .12, 44);
      faceYaw(pip.root, camera, -.35);
      pip.face(tt > 1.5 && tt < 3.0 ? 'happy' : 'sad');
      pip.update(camera, t, { halo: .8, rays: .5 + (k > 0 ? (1 - k) : 0) });
      touch.quaternion.copy(camera.quaternion); ring.quaternion.copy(camera.quaternion);
      air.position.copy(aim); air.userData.update(t, [0, 0, 46], 1);
      return canyonPost({ focus: camera.position.distanceTo(cageAt), range: 40, mis: 7, speed: tt < 1 ? .35 : .08 + yank * .6, speedC: [.2, .5], shake: [sh[2] * 10, 0], ca: .012 + (hit + yank) * .04, flash: (k > 0 && k < .1) ? .35 : 0, oilNear: 80, oilFar: 300 });
    },
  };
}

// ---------------------------------------------------------------- thrown
function fling() {
  const { scene, camera } = stage(58);
  const world = dataFalls({ without: -392 });
  scene.add(world);
  const beast = wyrm({ n: 34, size: 12 });
  scene.add(beast);
  const trap = cage(7);
  scene.add(trap);
  const pip = new Pip({ size: 3.1 }).addTo(scene);
  const hero = new Clawd({ glowLift: '#2c0a06' }).addTo(scene);
  const path = route(CANYON);
  const start = path.at(775).add(V(8, -4, 20));
  const air = motes(600, [40, 60, 40], ['#fff0d0', '#ffffff', '#c89aff'], .35, 22);
  scene.add(air);
  const flyAt = t => start.clone().add(V(t * 9 - t * t, t * 44 + t * t * 38, t * 6));
  const wake = trail(scene, '#ffb858', .8);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const p = flyAt(t);
      beast.userData.update(path, 790 + t * 95 + beast.userData.length, t, { wave: 4, open: .8 });
      const cageAt = beast.userData.grip(7);
      lightFollows(cageAt, 200);
      canyonLight(p, cageAt);
      world.userData.update(t);
      trap.position.copy(cageAt); trap.rotation.y = t * 3;
      pip.root.position.copy(cageAt);
      hero.reset();
      hero.root.position.copy(flyAt(tt));
      hero.root.rotation.set(tt * 6.5, tt * 3, tt * 4.2);
      hero.arm(0, .9, Math.sin(tt * 14) * .4); hero.arm(1, .9, -Math.sin(tt * 14) * .4);
      for (let i = 0; i < 4; i++) hero.leg(i, Math.sin(tt * 18 + i * 1.7) * .8);
      hero.face({ shape: 3 });
      hero.flow.set(0, -1, .2); hero.flutter = 1.6;
      hero.update(tt);
      // the camera goes up too, looking back down at what was lost
      look(camera, [p.x + 12 - t * 4, p.y + 24 + t * 6, p.z + 16], [p.x - 1, p.y - 8, p.z - 8], t * .5);
      faceYaw(pip.root, camera);
      pip.face('sad'); pip.update(camera, t, { halo: 1.2, rays: .8 });
      air.position.copy(camera.position); air.userData.update(t, [0, -60, 0], 1);
      wake.update(s => flyAt(Math.max(0, t - s)), camera, .45, 2.4);
      return canyonPost({ focus: camera.position.distanceTo(p), range: 60, speed: .55, speedC: [.5, .5], zoom: Math.exp(-t * 8) + smooth(1.5, 2, t) * .8, flash: ease.in(invLerp(c.dur - .35, c.dur, t)), flashCol: '#e9dcff' });
    },
  };
}

// ---------------------------------------------------------------- the leviathan
function whaleShot() {
  const { scene, camera } = stage(40, 1, 6000);
  const world = skyOcean();
  scene.add(world);
  const TOWER = V(330, -470, -600);
  world.userData.mono.position.copy(TOWER);
  world.userData.mono.scale.setScalar(2.3);
  put(scene, planeGeo(420, 760), glow('#ff2bb0', .3, { keep: 1 }), [TOWER.x, 130, TOWER.z - 40]);
  // the thief winding around it, and the little light it brought
  const coilPath = helix({ cx: TOWER.x, cz: TOWER.z, y0: 40, rx: 82, rz: 66, pitch: 96, phase: -1.2 });
  const coil = wyrm({ n: 36, size: 28 });
  scene.add(coil);
  const gold = put(scene, planeGeo(150, 150), glow('#ffc040', 1.2, { keep: 1 }), [TOWER.x, 118, TOWER.z + 46]);
  const spot = put(scene, planeGeo(44, 44), glow('#fff4c0', 1.6, { keep: 1 }), [TOWER.x, 118, TOWER.z + 48]);
  const beast = whale();
  scene.add(beast);
  const hero = new Clawd({ glowLift: '#2a0c08' }).addTo(scene);
  hero.root.scale.setScalar(.82);
  const ring = put(scene, planeGeo(1, 1), glow('#8ff4ff', 1.3, { shape: 3 }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const halo = put(scene, planeGeo(1, 1), glow('#ffb060', .8), [0, 0, 0]);
  const wisps = motes(260, [30, 18, 30], ['#f0e4ff', '#ffd8ec', '#bff0ff'], .5, 9);
  scene.add(wisps);
  const LAND = .7;
  return {
    scene, camera,
    frame(t, c) {
      allLit();
      const T = c.dur, tt = c.tt;
      const rise = ease.out(invLerp(0, 4.2, t));
      const breach = ease.inOut(invLerp(1.9, 4.8, t));
      beast.position.set(lerp(-24, 34, t / T), lerp(-46, -12, rise) + breach * 46, 0);
      beast.rotation.set(0, lerp(.08, .42, ease.inOut(invLerp(1.8, 4.6, t))), lerp(.2, .11, ease.inOut(invLerp(1, 4, t))) + Math.sin(breach * Math.PI) * .08);
      beast.updateMatrixWorld(true);
      const swim = t * 1.35;
      beast.userData.update(swim);
      beast.userData.eye(ease.outBack(invLerp(1.2, 1.7, tt), 1.2), -.06, .1 * smooth(1.6, 2.1, tt));
      beast.userData.life(1 + (t > LAND ? Math.exp(-(t - LAND) * 2.2) * 1.2 : 0) + breach * .6);
      coil.userData.update(coilPath, 470 + t * 26, t, { wave: 5, open: .5 });

      const feet = beast.localToWorld(skinAt(.07, 0, swim));
      const fall = 1 - ease.in(invLerp(0, LAND, tt));
      const land = tt > LAND ? Math.exp(-(tt - LAND) * 7) : 0;
      hero.reset();
      hero.root.position.copy(feet).add(new THREE.Vector3(0, fall * 12 - .2, 0));
      hero.root.rotation.set(fall * 1.4, .5 + fall * 3, beast.rotation.z * .6 - fall * .8);
      hero.squash(1 - land * .3 + fall * .1);
      if (tt < LAND) {
        hero.arm(0, .9); hero.arm(1, .9);
        hero.leg(0, -.5, -.2); hero.leg(3, .5, .2);
        hero.face({ shape: 3 });
      } else if (tt < 2.0) {
        hero.breathe(tt);
        const peek = smooth(.95, 1.3, tt);
        hero.torso.rotation.x = peek * .2;
        hero.face({ glint: 1, scale: 1.14, lookY: -peek, lookX: Math.sin(tt * 3) * .4 });
      } else if (tt < 3.3) {
        // looks up: there it is
        hero.root.rotation.y = lerp(.5, 1.35, smooth(2.0, 2.4, tt));
        hero.breathe(tt);
        hero.face({ glint: 1, tilt: .3, open: .9, brow: 1, lookX: .2 });
      } else {
        hero.root.rotation.y = lerp(1.35, 1.0, smooth(3.3, 3.6, tt));
        const point = ease.outBack(invLerp(3.3, 3.65, tt), 1.8);
        hero.arm(1, point * .25, point * .3, point * 1.8);
        hero.squash(1.03);
        hero.face({ glint: 1, tilt: .36, open: .86, brow: 1 });
      }
      const gust = smooth(1.8, 3.4, t);
      hero.flow.set(-1 - gust, .16 + fall * 2, -.1);
      hero.flutter = .55 + gust * .6;
      hero.update(tt);

      const k = invLerp(LAND, LAND + 1.2, t);
      ring.visible = t > LAND && k < 1;
      ring.position.copy(feet).add(new THREE.Vector3(0, .5, 0));
      ring.scale.setScalar(6 + ease.out(k) * 52);
      ring.material.uniforms.uFade.value = 1 - k;

      // close on Clawd, drop to meet the eye, then the long pull back to where they are going
      const H = feet.clone().add(new THREE.Vector3(0, 3.4 + fall * 5, 0));
      const A = { aim: H.clone(), off: new THREE.Vector3(9, 4.2, 28 - t * 1.4) };
      const B = { aim: H.clone().add(new THREE.Vector3(-9, -17, 16)), off: new THREE.Vector3(26, 6, 80) };
      const C = { aim: new THREE.Vector3(-14, 34, 0), off: new THREE.Vector3(60, 10, 420) };
      const D = { aim: new THREE.Vector3(150, 66, -210), off: new THREE.Vector3(-270, 16, 460) };
      const blend = (a, b, u) => {
        const d = Math.exp(lerp(Math.log(a.off.length()), Math.log(b.off.length()), u));
        return { aim: a.aim.clone().lerp(b.aim, u), off: a.off.clone().normalize().lerp(b.off.clone().normalize(), u).normalize().multiplyScalar(d) };
      };
      let view = blend(A, B, ease.inOut(invLerp(1.0, 1.9, t)));
      if (t > 2.1) view = blend(B, C, ease.inOut(invLerp(2.1, 4.2, t)));
      if (t > 3.9) view = blend(view, D, ease.inOut(invLerp(3.9, T + .4, t)));
      const cam = view.aim.clone().add(view.off);
      look(camera, cam.toArray(), view.aim.toArray(), lerp(-.03, 0, invLerp(0, 5, t)), 40);

      const far = camera.position.distanceTo(feet);
      halo.position.copy(feet).add(new THREE.Vector3(0, 3, -2));
      halo.quaternion.copy(camera.quaternion);
      halo.scale.setScalar(10 + far * .085);
      halo.material.uniforms.uFade.value = smooth(60, 300, far) * .9;
      hero.root.scale.setScalar(.82 * (1 + smooth(120, 480, far) * 1.0));
      hero.update(tt);
      const flick = 1 + Math.sin(t * 9) * .12;
      gold.scale.setScalar(flick); spot.scale.setScalar(flick);
      gold.quaternion.copy(camera.quaternion); spot.quaternion.copy(camera.quaternion);

      wisps.position.copy(feet);
      wisps.userData.update(t, [-26, -2, 0], 1);
      wisps.material.uniforms.uFade.value = 1 - smooth(1.0, 2.4, t);

      setLight({
        key: '#ffd8ea', keyDir: [-.5, .55, .5], shade: '#2c2080', amb: '#0e0c3a', rimA: '#ffb060', rimB: '#5af4ff', rimDirA: [.2, -1, -.3], rimDirB: [-.9, .35, -.3],
        fog: '#9a64b0', near: 700, far: 3100,
        points: [[[feet.x - 4, feet.y + 2, feet.z + 8], '#8ff4ff', 22, .3], [[40, -90, 90], '#ffa850', 250, .8], [[TOWER.x, 120, TOWER.z + 90], '#ffc040', 300, 1]],
      });
      world.userData.update(t);

      return {
        focus: far, range: Math.max(60, far * .9), mis: 3.6, bloom: .82, bloomTh: .93, anam: .1, ca: .01, vig: .36, half: .17,
        oil: .55 * smooth(2.2, 3.6, t), oilNear: 520, oilFar: 1300, oilRad: 7, sat: 1.15, contrast: 1.07, lift: [.01, .004, .04], rimW: 3,
        flash: 1 - smooth(0, .36, t), flashCol: '#e9dcff', zoom: ease.in(invLerp(T - .3, T, t)) * .9, speedC: [.68, .45],
      };
    },
  };
}

export const chase = { canyon, grab, fling, whale: whaleShot };
