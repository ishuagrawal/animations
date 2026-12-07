// Act 4: three alarms, three agents - computer use on the rockets, grep for the impostor,
// memory for the August patch - then home to one Clawd, and morning.
import { THREE, block, boxGeo, cylGeo, light, look, planeGeo, put, rbox, sky, stage, tube } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { glowSprite, instanced, motes } from '../sets/city.js';
import { canvasTex, labelTexture, patchTexture, signTexture } from '../sets/art.js';
import { nightCity } from '../sets/worlds.js';
import { birds, whale } from '../sets/leviathan.js';
import { custom, glow, neon, screen, setLight, toon, wetFloor } from '../gfx/materials.js';
import { bigText, chip, typeTag, FONT } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spline, TAU, wobble } from '../core/util.js';
import { cityLight, cityPost, perch } from './open.js';
import { trail } from './journey.js';

const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), ee = new THREE.Euler();

// one agent per alarm, told apart by the colour of the scarf
export const AGENTS = {
  cyan: { tint: ['#12a9c4', '#0d8ba6', '#c9fff6'], glow: '#19e6ff' },
  magenta: { tint: ['#e0288c', '#a81868', '#ffd0ee'], glow: '#ff2bb0' },
  gold: { tint: ['#e8a81c', '#b07808', '#fff2c0'], glow: '#ffc830' },
};
const agentClawd = (name, o = {}) => new Clawd({ glowLift: '#240a04', tint: AGENTS[name].tint, ...o });

// ---------------------------------------------------------------- fork
function fork() {
  const { scene, camera } = stage(52);
  const world = nightCity({ screens: false });
  scene.add(world);
  const ALARMS = [[-170, -62, -220], [96, -40, -410], [190, -58, -210]];
  const alarms = ALARMS.map((p, i) => {
    const beam = put(scene, planeGeo(52, 480), glow('#ff0a2c', .72, { shape: 2 }), [p[0], p[1] + 235, p[2]]);
    const ring = put(scene, planeGeo(1, 1), glow('#ff2a4a', 1.1, { shape: 3 }), p, [-1.25, 0, 0]);
    const core = put(scene, planeGeo(130, 130), glow('#ff0a30', .6), p);
    return { beam, ring, core, at: .08 + i * .16 };
  });
  const names = ['magenta', 'cyan', 'gold'];
  const agents = names.map(n => agentClawd(n).addTo(scene));
  const wakes = names.map(n => trail(scene, AGENTS[n].glow, 1.4));
  const flash = put(scene, planeGeo(1, 1), glow('#ffffff', 1.2, { shape: 3 }), [0, 5, -3]);
  const FORK = .78, JUMP = 1.55;
  const path = (i, t) => {
    const side = [-1, 0, 1][i];
    const apart = ease.outBack(invLerp(FORK, FORK + .3, t), 1.6);
    const base = new THREE.Vector3(side * 11.5 * apart, 0, -3 + (side ? .5 * apart : -apart * 2.5));
    const j = Math.max(0, t - JUMP - i * .05);
    if (j <= 0) return base;
    const to = new THREE.Vector3(...ALARMS[i]);
    const u = ease.in(clamp(j / 1.25)) * .62;
    const p = base.clone().lerp(to, u);
    p.x += side * Math.min(j, .5) * 24;
    p.y += Math.sin(Math.min(1, j / .9) * Math.PI) * 15 + (side ? 0 : Math.min(j, .6) * 12);
    return p;
  };
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      cityLight({ points: [[[0, 12, -20], '#ff3a5a', 46, .7], [[0, 6, 12], '#8ff4ff', 22, .4]] });
      world.userData.update(t);
      alarms.forEach(a => {
        const age = t - a.at;
        const on = age > 0 ? 1 : 0;
        a.beam.material.uniforms.uFade.value = on * (.7 + .3 * Math.sin(t * 14));
        a.core.material.uniforms.uFade.value = on * (.6 + .4 * Math.sin(t * 14));
        a.ring.visible = !!on;
        a.ring.scale.setScalar(20 + ((age * 1.4) % 1) * 130);
        a.ring.material.uniforms.uFade.value = 1 - (age * 1.4) % 1;
      });
      agents.forEach((hero, i) => {
        const side = [-1, 0, 1][i];
        hero.reset();
        const p = path(i, tt);
        hero.root.position.copy(p);
        hero.root.visible = tt >= FORK || i === 1;
        if (hero.tailGroup) hero.tailGroup.visible = hero.root.visible;
        const j = tt - JUMP - i * .05;
        if (j < 0) {
          hero.root.rotation.y = tt < FORK ? lerp(Math.PI, 0, smooth(.15, .6, tt)) : side * -.35;
          hero.squash(1 + wobble(tt - FORK, 3, 6) * .2 - smooth(JUMP - .25, JUMP, tt) * .25);
          if (tt > FORK + .35 && tt < JUMP - .2) hero.arm(side < 0 ? 0 : 1, .9);
          hero.face(tt > FORK + .3 && tt < JUMP - .15 ? { shape: 1 } : { glint: 1, tilt: .3, open: .86 });
          hero.flow.set(side * .9 - .5, .25, -1);
        } else {
          const v = path(i, tt + .05).sub(path(i, tt - .05)).normalize();
          hero.root.rotation.set(.35, Math.atan2(v.x, v.z), -side * .2);
          hero.arm(0, .6, -.4); hero.arm(1, .6, -.4); hero.leg(0, .8); hero.leg(1, .5); hero.leg(2, -.5); hero.leg(3, -.8);
          hero.face({ glint: 1, tilt: .35, brow: 1 });
          hero.flow.copy(v).multiplyScalar(-1.6);
        }
        hero.flutter = 1.2;
        hero.update(tt);
        const w = wakes[i];
        w.mesh.visible = j > .06;
        if (w.mesh.visible) w.update(s => path(i, Math.max(JUMP + i * .05, t - s)).add(new THREE.Vector3(0, 4, 0)), camera, .45, 2.6);
      });
      const k = invLerp(FORK, FORK + .5, t);
      flash.visible = k > 0 && k < 1;
      flash.scale.setScalar(6 + ease.out(k) * 60);
      flash.material.uniforms.uFade.value = 1 - k;
      flash.quaternion.copy(camera.quaternion);
      const out = ease.inOut(invLerp(JUMP - .1, c.dur, t));
      const hit = t > FORK ? Math.exp(-(t - FORK) * 10) : 0;
      const sh = shake(t, hit * .6, 24, 4);
      look(camera, [sh[0], lerp(12, 19, out) + sh[1], lerp(42, 54, out)], [0, lerp(3, -8, out), lerp(-30, -90, out)], 0);
      chip(c.g, t - FORK - .05, 'agents × 3', 960, 944, { align: 'center' });
      return cityPost({ focus: 40, range: 200, oil: .45, bloom: .8, flash: (t > FORK && t < FORK + .06) ? .6 : 0, zoom: smooth(c.dur - .3, c.dur, t) * .7 });
    },
  };
}

// ---------------------------------------------------------------- computer use: the hijacked rockets
function rocket(color = '#e8e4ff', accent = '#ff2547') {
  const g = new THREE.Group();                         // points along +x
  const body = new THREE.Group(); body.rotation.z = -Math.PI / 2; g.add(body);
  put(body, cylGeo(1.7, 1.7, 7, 18), toon(color, { mask: 1, rim: .5 }), [0, 0, 0]);
  put(body, new THREE.ConeGeometry(1.7, 3.4, 18), toon(accent, { mask: 1, emissive: '#30040c' }), [0, 5.2, 0]);
  put(body, cylGeo(1.76, 1.76, .6, 18), toon('#20183c', { mask: 1 }), [0, 2.2, 0]);
  put(body, cylGeo(1.76, 1.76, .35, 18), neon('#19e6ff', 1.8, { mask: 1 }), [0, -2.4, 0]);
  put(body, new THREE.TorusGeometry(.75, .2, 8, 18), toon('#2a2058', { mask: 1 }), [0, .5, 1.68]);
  const port = neon('#ff2547', 1.8, { mask: 1 });
  put(body, new THREE.CircleGeometry(.62, 18), port, [0, .5, 1.74]);
  put(body, cylGeo(1.15, 1.45, 1, 14), toon('#3a2c60', { mask: 1 }), [0, -4, 0]);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Group(); f.rotation.y = i / 3 * TAU + .5; body.add(f);
    const s = new THREE.Shape(); s.moveTo(1.5, -1.4); s.lineTo(3.5, -4.4); s.lineTo(3.2, -5); s.lineTo(1.5, -3.8); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }); geo.translate(0, 0, -.15);
    put(f, geo, toon(accent, { mask: 1 }));
  }
  const flame = new THREE.Group(); flame.position.x = -4.6; g.add(flame);
  put(flame, new THREE.ConeGeometry(1.2, 6, 12, 1, true), neon('#ff7a2c', 2.0, { side: THREE.DoubleSide }), [-3, 0, 0], [0, 0, Math.PI / 2]);
  put(flame, new THREE.ConeGeometry(.65, 3.8, 10), neon('#fff0a8', 2.4), [-1.9, 0, .05], [0, 0, Math.PI / 2]);
  put(flame, planeGeo(13, 7), glow('#ff5a30', .7), [-2.4, 0, 0]);
  g.userData = { flame, port };
  return g;
}

function pluginWindow(done) {
  return canvasTex(1024, 640, (g, W, H) => {
    g.fillStyle = '#10143a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#232a6a'; g.fillRect(0, 0, W, 92);
    ['#ff5a7a', '#ffc84a', '#4affa0'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(50 + i * 52, 46, 15, 0, TAU); g.fill(); });
    g.fillStyle = '#c8d4ff'; g.font = `bold 36px ${FONT.mono}`; g.textBaseline = 'middle'; g.fillText('wp-admin / plugins', 230, 48);
    g.fillStyle = '#ffffff'; g.font = `96px ${FONT.heavy}`; g.fillText('WP ROCKET', 70, 210);
    g.fillStyle = done ? '#4affa0' : '#ff5a7a'; g.font = `bold 40px ${FONT.mono}`; g.fillText(done ? '✓ up to date' : '! security update', 74, 298);
    g.fillStyle = '#2a3070'; for (let i = 0; i < 2; i++) g.fillRect(70, 344 + i * 34, 560 - i * 160, 14);
    g.fillStyle = done ? '#18b86a' : '#2f7bff';
    g.beginPath(); g.roundRect(240, 448, 544, 130, 26); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `74px ${FONT.heavy}`; g.fillText(done ? '✓ 3.24.2' : 'UPDATE', 512, 516);
  });
}

function cursorMesh() {
  const s = new THREE.Shape();
  const pts = [[0, 0], [0, -16], [3.8, -12.4], [6.6, -18.4], [9.6, -17], [6.8, -11], [11.6, -11]];
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new THREE.Group();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: true, bevelSize: .3, bevelThickness: .3, bevelSegments: 1 });
  put(g, geo, toon('#f4f4ff', { mask: 1, emissive: '#6a6a80', rim: .3 }), [0, 0, 0]);
  const back = new THREE.ExtrudeGeometry(s, { depth: .6, bevelEnabled: true, bevelSize: 1.1, bevelThickness: .3, bevelSegments: 1 });
  put(g, back, toon('#0c0820', { mask: 1 }), [0, 0, -.9]);
  return g;
}

function rockets() {
  const { scene, camera } = stage(44);
  const world = nightCity({ screens: false });
  scene.add(world);
  const sk = world.userData.sky.material.uniforms;
  sk.uLow.value.set('#d83c8c'); sk.uCloud.value.set('#ff7a94');
  const r = rng(125);
  const swarm = [
    { p: [22, 60, -40], s: 1.1 }, { p: [-34, 66, -46], s: 1.0 }, { p: [58, 42, -62], s: 1.0 }, { p: [-48, 36, -30], s: .9 }, { p: [6, 80, -78], s: 1.1 }, { p: [-70, 62, -84], s: 1.0 },
  ].map((o, i) => { const g = rocket(i % 2 ? '#d8d0ff' : '#ffe0e8'); g.position.set(...o.p); g.scale.setScalar(o.s); scene.add(g); return { g, ...o, ph: r() * 9, warn: put(g, planeGeo(15, 15), glow('#ff2547', .8), [0, 0, 2]) }; });
  const ride = rocket('#e8e4ff', '#19b8e0'); ride.scale.setScalar(1.5); scene.add(ride);
  const lines = motes(300, [60, 30, 24], ['#ffffff', '#ffb0d8', '#ffe0a0'], .35, 12);
  lines.position.y = 50; scene.add(lines);
  const hero = agentClawd('cyan').addTo(scene);
  const texBefore = pluginWindow(false), texAfter = pluginWindow(true);
  const panel = new THREE.Group(); panel.position.set(19, 52, -6); panel.rotation.y = -.34; scene.add(panel);
  const screenMat = screen(texBefore, { intensity: 1.0, scan: .08, fog: 0 });
  put(panel, planeGeo(32, 20), screenMat, [0, 0, 0]);
  put(panel, rbox(33.4, 21.4, 1, .5), toon('#2a2468', { rim: 1.2 }), [0, 0, -.7]);
  put(panel, planeGeo(80, 60), glow('#4a8cff', .28), [0, 0, -3]);
  const cursor = cursorMesh();
  cursor.scale.setScalar(.5); scene.add(cursor);
  const ripple = put(panel, planeGeo(1, 1), glow('#ffffff', 1.3, { shape: 3 }), [0, -6.1, 1]);
  const confetti = Array.from({ length: 170 }, () => ({ v: [r.range(-26, 26), r.range(-12, 30), r.range(-8, 20)], s: [r.range(.5, 1.4), r.range(.25, .7), .1], spin: [r.range(-9, 9), r.range(-9, 9), r.range(-9, 9)], c: r.pick(['#6bffb0', '#ffffff', '#19e6ff', '#ffe94a', '#6bffb0']), from: r.int(0, 5) }));
  const bits = instanced(boxGeo(1, 1, 1), neon('#ffffff', 1.5), confetti.map(c => ({ p: [0, 0, 0], s: [0, 0, 0], c: c.c })));
  scene.add(bits);
  const CLICK = 2.35;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt, a = t - CLICK;
      cityLight({ rimB: '#ffd27a', points: [[[16, 50, 4], '#4a9cff', 40, .6], [[-20, 56, 10], a > 0 ? '#6bffb0' : '#ff2547', 44, .6]] });
      world.position.x = 190 - t * 64;
      world.userData.update(t);
      lines.userData.update(t, [-70, 0, 0], .1);
      const ry = 41 + Math.sin(t * 4) * .6;
      ride.position.set(keys(t, [[0, -46], [1.1, -17, ease.out], [4.4, -12]]), ry, 4);
      ride.rotation.z = .08 + Math.sin(t * 3.1) * .03;
      ride.userData.flame.scale.set(1 + Math.sin(t * 43) * .18, 1 + Math.sin(t * 57) * .1, 1);
      swarm.forEach((o, i) => {
        const calm = ease.inOut(invLerp(CLICK + .1 + i * .08, CLICK + .9 + i * .08, t));
        o.g.position.set(o.p[0] + Math.sin(t * 1.4 + o.ph) * 4 + t * (i % 2 ? 3 : -2) + calm * 24, o.p[1] + Math.sin(t * 2.3 + o.ph) * 1.6 + calm * calm * 36, o.p[2]);
        o.g.rotation.z = Math.sin(t * 7 + o.ph) * .22 * (1 - calm) + calm * .8;
        o.g.userData.flame.scale.x = 1 + Math.sin(t * 40 + o.ph) * .2;
        o.g.userData.port.uniforms.uColor.value.set(calm > .3 ? '#4affa0' : '#ff2547');
        o.warn.material.uniforms.uColor.value.set(calm > .3 ? '#4affa0' : '#ff2547');
        o.warn.material.uniforms.uFade.value = calm > .3 ? .5 : (Math.floor(t * 8 + i) % 2 ? 1 : .35);
      });
      // the pointer glides from his hand to the button and presses it
      const go = ease.inOut(invLerp(.9, CLICK - .12, t));
      const press = Math.sin(invLerp(CLICK - .08, CLICK + .14, t) * Math.PI);
      const from = new THREE.Vector3(ride.position.x + 9, ry + 12, 8);
      const to = new THREE.Vector3(0, -6.4, 2.4).applyEuler(panel.rotation).add(panel.position);
      cursor.visible = t > .75;
      cursor.position.copy(from).lerp(to, go);
      cursor.position.y += Math.sin(go * Math.PI) * 9;
      cursor.position.z -= press * 1.6;
      cursor.rotation.set(0, -.34, (1 - go) * .3);
      cursor.scale.setScalar(.5 * (1 - press * .14) * ease.outBack(invLerp(.75, 1.05, t), 2));
      screenMat.uniforms.uMap.value = a > 0 ? texAfter : texBefore;
      screenMat.uniforms.uGlitch.value = a > 0 && a < .2 ? .6 : 0;
      panel.scale.setScalar(ease.outBack(invLerp(.2, .55, t), 1.5) * (1 - press * .03));
      const rk = clamp(a / .55);
      ripple.visible = a > 0 && a < .55;
      ripple.scale.setScalar(4 + rk * 46);
      ripple.material.uniforms.uFade.value = 1 - rk;
      hero.reset();
      hero.root.position.set(ride.position.x - .4, ry + 2.4, 4);
      hero.root.rotation.y = .62;
      hero.squash(1 - Math.exp(-Math.max(0, tt - 1.1) * 7) * (tt > 1.1 ? .1 : 0) + Math.sin(tt * 10) * .015);
      const aim = smooth(.7, 1.0, tt) * (1 - smooth(CLICK + .3, CLICK + .7, tt));
      hero.arm(1, aim * .55 + press * .2, aim * .4, aim * .8); hero.arm(0, .2, -.4);
      hero.leg(0, 0, -.25); hero.leg(3, 0, .25);
      hero.face(a > .5 ? { shape: 1 } : { glint: 1, tilt: .3, open: .84, lookX: .6, lookY: .15 });
      hero.flow.set(-1.7, .15, 0); hero.flutter = 1.25;
      hero.update(tt);
      confetti.forEach((k, i) => {
        if (a < 0) { ss.set(0, 0, 0); vv.set(0, 0, 0); qq.identity(); }
        else {
          const e = (1 - Math.exp(-a * 3)) / 3;
          const o = swarm[k.from];
          vv.set(o.p[0] + k.v[0] * e * 2, o.p[1] + k.v[1] * e * 2 - 5 * a * a, o.p[2] + k.v[2] * e);
          qq.setFromEuler(ee.set(k.spin[0] * a, k.spin[1] * a, k.spin[2] * a));
          ss.set(...k.s);
        }
        bits.setMatrixAt(i, m4.compose(vv, qq, ss));
      });
      bits.instanceMatrix.needsUpdate = true;
      const bang = a > 0 ? Math.exp(-a * 6) : 0;
      const sh = shake(t, .25 + bang * .8, 16, 3);
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(-24, 4, k) + sh[0], lerp(52, 56, k) + sh[1], lerp(52, 62, k)], [lerp(-8, 4, k), lerp(46, 49, k), -4], lerp(-.12, .05, k));
      chip(c.g, t - .8, 'computer use', 84, 944);
      if (t > .3 && t < 2.9) typeTag(c.g, t - .3, 'WP ROCKET · UNDER ATTACK SINCE NOV 25', 84, 78, { size: 28, color: '#ffd0e0' });
      return cityPost({ focus: camera.position.distanceTo(panel.position), range: 60, mis: 6, oil: .5, oilNear: 180, oilFar: 600, speed: .3 * (1 - smooth(CLICK, CLICK + .5, t)), speedC: [.85, .5],
        flash: (a > 0 && a < .07) ? .6 : 0, zoom: bang * .5, ca: .014 + bang * .04 });
    },
  };
}

// ---------------------------------------------------------------- grep: the forged build agent
function worker(color = '#3a6cd8') {
  const g = new THREE.Group();
  const skin = toon(color, { rim: .7 });
  put(g, rbox(5, 4.2, 3.6, .8), skin, [0, 4, 0]);
  put(g, rbox(3.6, 2.4, 1, .4), toon('#0c1030'), [0, 4.3, 1.5]);
  const calm = neon('#6bffd0', 2.0);
  const eyes = [-.8, .8].map(x => put(g, planeGeo(.6, .6), calm, [x, 4.4, 2.02]));
  put(g, cylGeo(.14, .14, 1.4, 8), toon('#1c2a60'), [0, 6.8, 0]);
  put(g, new THREE.SphereGeometry(.38, 10, 8), calm, [0, 7.6, 0]);
  for (const x of [-1.3, 1.3]) put(g, rbox(1.1, 2, 1.4, .3), skin, [x, 1, 0]);
  for (const x of [-3, 3]) put(g, rbox(.9, 2.4, 1.1, .35), skin, [x, 3.6, 0]);
  g.userData = { eyes, calm };
  return g;
}

function impostor() {
  const { scene, camera } = stage(40);
  sky(scene, { top: '#06102c', mid: '#14306a', low: '#2a8c9c', cloud: '#7a3aa8', stars: .2, clouds: .9 });
  put(scene, new THREE.PlaneGeometry(600, 600), wetFloor({ base: '#10343e', streaks: [[-30, -50, 6, '#19e6ff'], [0, -70, 9, '#ff6ac0'], [32, -50, 6, '#8a5bff'], [-60, -30, 3, '#6bffb0'], [58, -24, 3, '#ff2bb0']] }), [0, -.1, 0], [-Math.PI / 2, 0, 0]);
  // an iron viaduct marching away, windows in every pier
  const iron = toon('#1a2468', { rim: .6 });
  const wins = [];
  const r = rng(51);
  for (let i = 0; i < 9; i++) {
    const z = -20 - i * 34;
    put(scene, new THREE.TorusGeometry(40, 3, 8, 40, Math.PI), iron, [0, 4, z]);
    put(scene, new THREE.TorusGeometry(35, .7, 6, 40, Math.PI), iron, [0, 4, z]);
    for (let k = 1; k < 20; k++) { const an = k / 20 * Math.PI; block(scene, [.8, 5.4, .8], '#1a2468', [-Math.cos(an) * 37.5, 4 + Math.sin(an) * 37.5, z], [0, 0, an + Math.PI / 2]); }
    for (const x of [-40, 40]) { block(scene, [7, 14, 7], '#162058', [x, 5, z]); light(scene, [.5, 12, .5], i % 2 ? '#19e6ff' : '#ff2bb0', [x - Math.sign(x) * 3.7, 6, z + 3], null, 1.5); }
    block(scene, [96, 5, 9], '#141a50', [0, 48, z]);
    for (let k = -4; k <= 4; k++) {
      const h = 46 - Math.sqrt(Math.max(0, 1600 - (k * 9) ** 2)) - 3;
      if (h > 1) block(scene, [.9, h, .9], '#1a2468', [k * 9, 46 - h / 2, z]);
    }
    for (const side of [-1, 1]) for (let n = 0; n < 24; n++) wins.push({ p: [side * (52 + r.range(0, 40)), r.range(2, 62), z + r.range(-14, 14)], s: [r.range(1, 3), r.range(1, 2.4), .4], c: r.pick(['#ffd27a', '#7af0ff', '#ff7ac8', '#8a7aff']) });
  }
  scene.add(instanced(boxGeo(1, 1, 1), neon('#ffffff', 1.4, { fog: .85 }), wins));
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) block(scene, [26, 70 + (i % 3) * 16, 22], '#101a52', [side * 72, 30, -40 - i * 56]);
  [['BUILD', -22, '#19e6ff'], ['DEPLOY', 24, '#ff2bb0']].forEach(([w, x, col], i) => put(scene, planeGeo(22, 11), screen(signTexture(w, col, { fill: i === 0 }), { intensity: .9, seed: i }), [x, 22, -86]));
  block(scene, [200, 2, 9], '#1c1c50', [0, .6, 0]);
  light(scene, [200, .22, .2], '#19e6ff', [0, 1.5, 4.6], null, 1.7);
  const rollers = Array.from({ length: 48 }, (_, i) => put(scene, cylGeo(.7, .7, .6, 10), toon('#3a3a8c'), [-94 + i * 4, .4, 4.5], [Math.PI / 2, 0, 0]));
  const bots = Array.from({ length: 9 }, () => { const a = worker(); scene.add(a); return a; });
  const fake = worker(); scene.add(fake);
  const redEye = neon('#ff2547', 2.8);
  const mask = new THREE.Group(); fake.add(mask);
  put(mask, planeGeo(4.6, 3.4), screen(canvasTex(512, 378, g => {
    g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 512, 378);
    g.strokeStyle = '#10102a'; g.lineWidth = 14; g.strokeRect(10, 10, 492, 358);
    g.fillStyle = '#10102a'; g.font = `70px ${FONT.marker}`; g.textAlign = 'center';
    g.beginPath(); g.arc(158, 118, 36, 0, TAU); g.arc(354, 118, 36, 0, TAU); g.fill();
    g.fillText('AGENT', 256, 268);
  }), { intensity: .95, scan: 0, fog: 0, side: THREE.DoubleSide }), [0, 0, 0]);
  const horror = new THREE.Group(); fake.add(horror);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU;
    put(horror, new THREE.ConeGeometry(.8, 4.6, 5), toon('#c0144c', { emissive: '#50040f' }), [Math.cos(a) * 3.9, 4 + Math.sin(a) * 3.4, -.4], [0, 0, a - Math.PI / 2]);
  }
  const hero = agentClawd('magenta').addTo(scene);
  hero.root.scale.setScalar(.82);
  // the search beam
  const beam = put(scene, planeGeo(1, 1), glow('#8ff4ff', .68, { shape: 2 }), [0, 0, 0]);
  beam.geometry.translate(0, .5, 0);
  const spot = put(scene, planeGeo(19, 19), glow('#bff8ff', 1.4, { shape: 3 }), [0, 1.8, 2], [-Math.PI / 2, 0, 0]);
  const steam = motes(260, [50, 18, 22], ['#7ac8d8', '#c890d8'], .8, 55, { intensity: .4 });
  steam.position.set(0, 14, -22); scene.add(steam);
  const FOUND = 2.0, KICK = 2.95, GAP = 8.4;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const alarm = t > FOUND ? 1 : 0;
      setLight({ key: '#a8c0e8', keyDir: [-.4, .65, .6], shade: '#2a1c78', rimA: alarm ? '#ff2547' : '#19e6ff', rimB: '#ff2bb0', rimDirA: [-1, .3, -.2], rimDirB: [1, .4, -.4], fog: '#1c3a78', near: 70, far: 320,
        points: [[[-26, 16, -20], '#19e6ff', 46, .7], [[26, 18, -26], '#ff2bb0', 46, .7], [[2, 8, 10], alarm ? '#ff2547' : '#6bffd0', 22, alarm * .9]] });
      steam.userData.update(t, [-1, .9, 0], .8);
      const beats = Math.min(tt, 1.25) * 1.6;
      const roll = (Math.floor(beats) + ease.inOut(clamp((beats % 1) * 2.2))) * GAP;
      const hop = Math.abs(wobble((beats % 1) / 2, 4, 9)) * .7;
      rollers.forEach(m => { m.rotation.y = roll * .9; });
      const scare = ease.out(invLerp(FOUND + .2, FOUND + .5, tt));
      bots.forEach((b, i) => {
        const slot = i - 6 + (i >= 3 ? 1 : 0);
        let x = 2 + slot * GAP + roll - GAP * 2;
        x += (x < 2 ? -1 : 1) * scare * 1.4;
        b.position.set(x, 1.6 + hop, 0);
        b.rotation.y = (x < 2 ? .55 : -.55) * scare;
        b.userData.eyes.forEach(e => e.scale.set(1, 1 + scare * .7, 1));
      });
      const k = tt - KICK;
      const fx = 2 + roll - GAP * 2;
      fake.position.set(k > 0 ? fx + k * 30 : fx, 1.6 + (k > 0 ? k * 38 - k * k * 22 : hop), 0);
      fake.rotation.set(0, 0, k > 0 ? -k * 11 : 0);
      const evil = tt >= FOUND + .1;
      horror.visible = evil;
      if (evil) { horror.scale.setScalar(ease.outBack(invLerp(FOUND + .1, FOUND + .34, tt), 3)); horror.rotation.z = Math.sin(tt * 19) * .08; }
      fake.userData.eyes.forEach((e, i) => {
        e.material = evil ? redEye : fake.userData.calm;
        e.rotation.z = evil ? (i ? .55 : -.55) : 0;
        e.scale.set(evil ? 1.7 : 1, evil ? .7 : 1, 1);
      });
      const off = tt - FOUND;
      mask.position.set(off > 0 ? -off * 16 : 0, 4.4 + (off > 0 ? off * 18 - off * off * 20 : 0), 2.2 + (off > 0 ? off * 9 : 0));
      mask.rotation.set(off > 0 ? off * 5 : 0, off > 0 ? off * 7 : 0, off > 0 ? off * 9 : Math.sin(tt * 6) * .05);
      mask.visible = off < 1.2;
      // he sweeps the line with the beam until it matches
      const sweep = keys(t, [[0, -38], [.7, 26], [1.4, -22], [FOUND - .08, fx]]);
      const matched = t > FOUND - .08;
      const lamp = new THREE.Vector3(-15, 17, 6);
      const target = new THREE.Vector3(matched ? fake.position.x : sweep, 1.8, 1);
      const dir = target.clone().sub(lamp);
      beam.position.copy(lamp);
      beam.scale.set(matched ? 16 : 11, dir.length(), 1);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      beam.material.uniforms.uColor.value.set(matched ? '#ff3a60' : '#8ff4ff');
      spot.material.uniforms.uColor.value.set(matched ? '#ff3a60' : '#bff8ff');
      spot.position.set(target.x, 2, 2);
      beam.visible = spot.visible = t > .15 && k < 0;
      hero.reset();
      const leap = invLerp(KICK - .42, KICK, tt);
      hero.root.position.set(lerp(-16.5, fx - 8.6, ease.in(leap)), 7.4 - 5.8 * leap + Math.sin(leap * Math.PI) * 6, lerp(6, 2.2, leap));
      if (k > 0) hero.root.position.set(fx - 8.6, 1.6, 2.2);
      hero.root.rotation.y = .62;
      const kick = ease.out(invLerp(KICK - .16, KICK + .05, tt));
      hero.squash(k > 0 ? 1 - Math.exp(-k * 8) * .2 : 1);
      hero.arm(1, lerp(.35, -.35, kick), .45, .8 * (1 - leap)); hero.arm(0, -.2 + kick * .9, -.4);
      hero.leg(3, -kick * 1.4 * (k < .35 ? 1 : 0), kick * .55 * (k < .35 ? 1 : 0), 1 + kick * .35 * (k < .35 ? 1 : 0)); hero.leg(0, 0, -.2);
      hero.face(tt > 3.55 ? { shape: 1 } : { glint: 1, tilt: matched ? .44 : .15, open: matched ? .76 : .9, brow: matched ? 1 : 0, lookX: .5 });
      hero.flow.set(-1.2, .15, -.1); hero.flutter = 1;
      hero.update(tt);
      const hit = (t > FOUND ? Math.exp(-(t - FOUND) * 9) : 0) + (t > KICK ? Math.exp(-(t - KICK) * 9) : 0);
      const sh = shake(t, hit * .8, 26, 5);
      const push = ease.inOut(invLerp(1.2, 2.2, t));
      look(camera, [lerp(-14, 2, push) + sh[0], lerp(19, 11, push) + sh[1], lerp(54, 44, push) + invLerp(2.7, 4.4, t) * 5], [lerp(-3, -2, push), lerp(6, 8, push), 0], lerp(.07, -.05, push));
      chip(c.g, t - .2, '$ grep -r "forged agent id"', 84, 944);
      if (t > .3) typeTag(c.g, t - .3, 'TEAMCITY · FIX: 2026.3', 84, 78, { size: 28 });
      return { focus: camera.position.distanceTo(fake.position), range: 24, mis: 8, bloom: .8, bloomTh: .88, paint: .3, ca: .016 + hit * .04, half: .2, shake: [sh[2] * 10, 0],
        flash: (t > KICK && t < KICK + .05) ? .5 : 0, glitch: (t > FOUND + .05 && t < FOUND + .3) ? .45 : 0 };
    },
  };
}

// ---------------------------------------------------------------- memory: the patch that sat since August
function vaultShot() {
  const { scene, camera } = stage(40);
  put(scene, planeGeo(300, 160), custom(/* glsl */`
    void main() {
      vec2 p = vUv - vec2(.5, .5);
      vec3 c = mix(vec3(.01, .05, .07), vec3(.02, .19, .17), smoothstep(.65, .05, length(p * vec2(1.0, 1.4))));
      float rack = step(.86, fract(vUv.x * 38.0)) + step(.9, fract(vUv.y * 30.0));
      c *= 1.0 - rack * .3;
      vec2 id = floor(vUv * vec2(150.0, 90.0));
      c += step(.975, h21(id)) * mix(vec3(.2, 1.0, .6), vec3(1.0, .7, .2), step(.5, h21(id + 4.0))) * (.5 + .5 * sin(uTime * 5.0 + h21(id) * 30.0));
      c = mix(c, c * .4, benday(smoothstep(.15, .6, length(p)) * .55, 10.0, .35));
      oColor = vec4(c, 0.0); oNormal = vec4(0.0, 0.0, 1.0, 150.0);
    }`, {}), [0, 10, -55]);
  put(scene, new THREE.PlaneGeometry(300, 300), wetFloor({ base: '#0a2c2a', streaks: [[9, -8, 4, '#6bffd0'], [-18, -20, 3, '#ff2547'], [24, -30, 3, '#ffd23c']] }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  // aisles of tape racks receding on both sides
  const racks = [], leds = [];
  const rr = rng(23);
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = side * (30 + i * 3.5), z = -8 - i * 8;
    racks.push({ p: [x, 16, z], s: [9, 32, 6], c: i % 2 ? '#123c4a' : '#0f3040' });
    for (let y = 3; y < 31; y += 2.6) for (let k = 0; k < 4; k++) if (rr() < .5) leds.push({ p: [x - 2.8 + k * 1.9, y, z + 3.1], s: [.7, .35, .1], c: rr.pick(['#6bffd0', '#6bffd0', '#ffd23c', '#19e6ff']) });
  }
  scene.add(instanced(boxGeo(1, 1, 1), toon('#ffffff', { rim: .6 }), racks), instanced(boxGeo(1, 1, 1), neon('#ffffff', 1.8), leds));
  const vault = new THREE.Group(); vault.position.set(10, 11, -6); scene.add(vault);
  put(vault, rbox(17, 21, 8, 1), toon('#1f4a58', { rim: .6 }), [0, 0, 0]);
  put(vault, new THREE.TorusGeometry(6, .8, 10, 36), toon('#2c6c74'), [0, 2, 4.2]);
  const wheel = new THREE.Group(); wheel.position.set(0, 2, 4.8); vault.add(wheel);
  for (let i = 0; i < 6; i++) block(wheel, [10, .7, .7], '#3a8c90', [0, 0, 0], [0, 0, i * Math.PI / 6]);
  put(wheel, cylGeo(1.6, 1.6, 1.4, 20), toon('#1a3c48'), [0, 0, .2], [Math.PI / 2, 0, 0]);
  const slotMat = neon('#ff2547', 1.2);
  put(vault, boxGeo(8, 3.4, .4), slotMat, [0, -7, 4.15]);
  put(vault, boxGeo(7.4, 2.8, .5), toon('#0a141c'), [0, -7, 4.2]);
  for (const x of [-7.4, 7.4]) for (const y of [-9, -3, 3, 9]) put(vault, cylGeo(.4, .4, .6, 8), toon('#5aaaa8'), [x, y, 4.1], [Math.PI / 2, 0, 0]);
  put(vault, planeGeo(11, 2.6), screen(labelTexture('BACKUPS', { w: 840, h: 200, color: '#d8fff0', bg: '#08242c', border: '#6bffd0' }), { intensity: .95, scan: .2 }), [0, 9.2, 4.25]);
  const parcel = new THREE.Group(); scene.add(parcel);
  put(parcel, rbox(7, 2.5, 4.6, .25), toon('#c89858', { mask: 1, emissive: '#1c0c00' }), [0, 0, 0]);
  block(parcel, [.9, 2.56, 4.66], '#8a5c2c', [0, 0, 0], null, { mask: 1 });
  put(parcel, planeGeo(5.4, 1.9), screen(canvasTex(640, 226, g => {
    g.fillStyle = '#f4ead4'; g.fillRect(0, 0, 640, 226);
    g.fillStyle = '#b01830'; g.font = `96px ${FONT.heavy}`; g.textAlign = 'center'; g.fillText('PATCH', 320, 106);
    g.fillStyle = '#201830'; g.font = `bold 46px ${FONT.mono}`; g.fillText('SHIPPED: AUGUST', 320, 188);
  }), { intensity: .9, scan: 0, fog: 0, mask: 1 }), [0, 0, 2.34]);
  block(scene, [10, 5, 7], '#2a2050', [-10, 2.5, 2]);
  light(scene, [10.1, .16, .1], '#8a5bff', [-10, 4.2, 5.56], null, 1.3);
  const webs = new THREE.Group(); scene.add(webs);
  const webMat = neon('#b8e8e0', .5);
  const corner = [-13.6, 8.6, 4.4];
  for (let i = 0; i < 6; i++) { const a = -.15 - i * .27; tube(webs, [corner, [corner[0] + Math.cos(a) * 5.6, corner[1] + Math.sin(a) * 5.6, 4.4]], .025, webMat, 2); }
  for (let ringR = 1.4; ringR < 5.5; ringR += 1.1) tube(webs, Array.from({ length: 6 }, (_, i) => { const a = -.15 - i * .27; return [corner[0] + Math.cos(a) * ringR * (1 - (i % 2) * .07), corner[1] + Math.sin(a) * ringR, 4.4]; }), .022, webMat, 20);
  // something is reaching for the vault
  const claw = new THREE.Group(); scene.add(claw);
  const flesh = toon('#7a1040', { rim: 1.0, emissive: '#30020e' });
  const r = rng(58);
  for (let i = 0; i < 9; i++) block(claw, [r.range(2, 4.4), r.range(1.6, 3), r.range(1.6, 2.6)], '#5a0a2e', [i * 3.1, r.range(-.8, .8), r.range(-.6, .6)], [r() * .5, r() * .5, r() * .4], { emissive: '#2a020c', rim: 1.0 });
  for (let f = 0; f < 4; f++) {
    const fg = new THREE.Group(); fg.position.set(-1, (f - 1.5) * 1.5, 0); fg.rotation.z = (f - 1.5) * .16; claw.add(fg);
    put(fg, boxGeo(3.6, .8, .9), flesh, [-1.6, 0, 0]);
    put(fg, new THREE.ConeGeometry(.55, 2.8, 4), toon('#ff2547', { emissive: '#50060f' }), [-4.6, -.15, 0], [0, 0, Math.PI / 2 + .12]);
  }
  const noise = instanced(boxGeo(1, 1, 1), neon('#ff2547', 1.9), Array.from({ length: 50 }, () => ({ p: [0, 0, 0], s: [0, 0, 0] })));
  scene.add(noise);
  const hero = agentClawd('gold').addTo(scene);
  const dust = motes(300, [24, 12, 10], ['#b8ffe0', '#ffe8b0'], .15, 59);
  dust.position.set(0, 10, 0); scene.add(dust);
  const GRAB = 1.45, SLAM = 2.45;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const done = t > SLAM;
      setLight({ key: '#a8e8c8', keyDir: [-.35, .75, .55], shade: '#14306a', rimA: done ? '#6bffd0' : '#ff2547', rimB: '#ffd23c', rimDirA: [1, .2, -.2], rimDirB: [-1, .5, -.1], fog: '#06202a', near: 80, far: 240,
        points: [[[10, 5, 6], done ? '#6bffd0' : '#ff2547', 24, .8], [[-12, 14, 8], '#ffd890', 28, .6]] });
      dust.userData.update(t, [.3, -.4, 0], .4);
      const hx = t < SLAM ? lerp(46, 21, ease.inOut(invLerp(.1, SLAM, t))) : lerp(21, 70, ease.in(invLerp(SLAM, SLAM + .5, t)));
      claw.position.set(hx + 2, 8.5 + Math.sin(tt * 9) * .35, 2);
      claw.rotation.z = Math.sin(tt * 13) * .04 + (t > SLAM ? (t - SLAM) * 1.2 : 0);
      const nr = rng(Math.floor(c.T * 12) + 9);
      for (let i = 0; i < 50; i++) {
        vv.set(claw.position.x + nr.range(-6, 24), claw.position.y + nr.range(-5, 5), nr.range(0, 5));
        ss.set(nr.range(.2, 2), nr.range(.1, .5), .1).multiplyScalar(nr() < .6 ? 1 : 0);
        noise.setMatrixAt(i, m4.compose(vv, qq.identity(), ss));
      }
      noise.instanceMatrix.needsUpdate = true;
      slotMat.uniforms.uColor.value.set(done ? '#6bffd0' : '#ff2547');
      slotMat.uniforms.uInt.value = done ? 2.2 : (Math.floor(t * 4) % 2 ? 1.8 : .7);
      wheel.rotation.z = done ? ease.outBack(invLerp(SLAM, SLAM + .45, t), 2) * 2.2 : 0;
      const u = ease.inOut(invLerp(GRAB, SLAM, tt));
      hero.reset();
      const enter = ease.out(invLerp(.5, GRAB, tt));
      const x = tt < GRAB ? lerp(-34, -12, enter) : lerp(-12, 1.2, u) - ease.out(invLerp(SLAM + .1, SLAM + .5, tt)) * 3;
      const y = tt < GRAB ? 5 * smooth(1.0, GRAB, tt) : lerp(5, 0, u) + Math.sin(u * Math.PI) * 4;
      hero.root.position.set(x, y, 6);
      hero.root.rotation.y = .5;
      if (tt < GRAB - .1) hero.run(tt * 3, 1);
      else { hero.leg(0, -.5 * (1 - u), -.2); hero.leg(3, .5 * (1 - u), .2); }
      const push = ease.out(invLerp(SLAM - .2, SLAM, tt));
      hero.arm(1, .1, .55, push * 1.8 * (1 - invLerp(SLAM + .1, SLAM + .4, tt))); hero.arm(0, .3, .9, push * .5);
      hero.squash(1 + (tt > SLAM ? wobble(tt - SLAM, 4, 6) * .16 : 0));
      hero.face(tt > SLAM + .35 ? { shape: 1 } : { glint: 1, tilt: .42, open: .8, brow: 1, lookX: .6 });
      hero.flow.set(-1.5, .15, .1); hero.flutter = tt < SLAM ? 1.2 : .6;
      hero.update(tt);
      const rest = new THREE.Vector3(-10, 6.3, 3);
      if (tt < GRAB) { parcel.position.copy(rest); parcel.rotation.set(0, .12, 0); }
      else {
        const home = new THREE.Vector3(10, 4, -1.5), carry = new THREE.Vector3(x + 4.6, y + 7.4, 7);
        parcel.position.copy(carry).lerp(home, ease.in(invLerp(SLAM - .24, SLAM, tt)));
        parcel.rotation.set(0, .12 * (1 - u), Math.sin(u * 9) * .06 * (1 - push));
      }
      webs.visible = tt < GRAB + .08;
      const slam = t > SLAM ? Math.exp(-(t - SLAM) * 7) : 0;
      const sh = shake(t, slam * 1.2, 28, 8);
      const k = ease.inOut(invLerp(0, SLAM, t));
      look(camera, [lerp(-17, 6, k) + sh[0], lerp(9, 11, k) + sh[1], lerp(27, 41, k) - invLerp(SLAM, 3.75, t) * 5], [lerp(-11, 7, k), lerp(7, 8.6, k), 0], lerp(-.09, .035, k));
      chip(c.g, t - .3, 'memory: August patch still waiting', 84, 944);
      if (t > .5) typeTag(c.g, t - .5, 'VEEAM · PATCHED IN AUGUST · EXPLOITED NOW', 84, 78, { size: 28, color: '#b8ffd8' });
      return { focus: camera.position.distanceTo(hero.root.position), range: 20, mis: 8, bloom: .8, bloomTh: .88, ca: .016 + slam * .07, glitch: !done && Math.floor(t * 8) % 5 === 0 ? .2 : 0, half: .2,
        zoom: slam * .8, speedC: [.68, .55], flash: (t > SLAM && t < SLAM + .05) ? .7 : 0, flashCol: '#d8fff0', shake: [sh[2] * 14, 0] };
    },
  };
}

// ---------------------------------------------------------------- the three come home
function merge() {
  const { scene, camera } = stage(48);
  const world = nightCity({ screens: false });
  scene.add(world);
  const names = ['magenta', 'cyan', 'gold'];
  const agents = names.map(n => agentClawd(n).addTo(scene));
  const wakes = names.map(n => trail(scene, AGENTS[n].glow, 1.5));
  const one = new Clawd({ glowLift: '#2a0c04' }).addTo(scene);
  const ring = put(scene, planeGeo(1, 1), glow('#ffffff', 1.3, { shape: 3 }), [0, 5, -3]);
  const JOIN = 1.45;
  const path = (i, t) => {
    const side = [-1, 0, 1][i];
    const slot = new THREE.Vector3(side * 12.5, 0, -3 - (side ? 0 : 2));
    const from = [new THREE.Vector3(-150, -60, -180), new THREE.Vector3(20, 40, -330), new THREE.Vector3(170, -40, -150)][i];
    const u = ease.out(clamp(t / (.95 + i * .06)));
    const p = from.clone().lerp(slot, u);
    p.y += Math.sin(u * Math.PI) * 34;
    const g = ease.in(invLerp(JOIN - .22, JOIN, t));
    return p.lerp(new THREE.Vector3(0, 0, -3), g);
  };
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      cityLight({ points: [[[0, 9, 4], '#fff0d0', 30, .5]] });
      world.userData.update(t);
      agents.forEach((hero, i) => {
        const side = [-1, 0, 1][i];
        hero.reset();
        const p = path(i, tt);
        hero.root.position.copy(p);
        hero.root.visible = tt < JOIN;
        if (hero.tailGroup) hero.tailGroup.visible = tt < JOIN;
        const landed = tt > .95 + i * .06;
        hero.root.rotation.y = landed ? side * -.3 : 0;
        hero.squash(landed ? 1 - Math.exp(-(tt - .95 - i * .06) * 8) * .28 : 1.08);
        if (landed) { hero.arm(side < 0 ? 1 : 0, .85); if (!side) hero.arm(1, .85); hero.face({ shape: 1 }); }
        else { hero.arm(0, .7, -.3); hero.arm(1, .7, -.3); hero.face({ glint: 1 }); }
        const v = path(i, tt + .05).sub(path(i, tt - .05));
        hero.flow.copy(landed ? new THREE.Vector3(side * .9 - .5, .25, -1) : v.normalize().multiplyScalar(-1.6));
        hero.flutter = 1.2;
        hero.update(tt);
        const w = wakes[i];
        w.mesh.visible = t < 1.15;
        if (w.mesh.visible) w.update(s => path(i, Math.max(0, t - s)).add(new THREE.Vector3(0, 4, 0)), camera, .35, 2.4);
      });
      one.reset();
      one.root.visible = tt >= JOIN;
      one.tailGroup.visible = tt >= JOIN;
      one.root.position.set(0, 0, -3);
      one.squash(1 + wobble(tt - JOIN, 3, 5) * .26);
      one.face(tt > JOIN + .2 ? { shape: 1 } : { glint: 1 });
      one.flow.set(-1.1, .3, -.8); one.flutter = 1;
      one.update(tt);
      const k = invLerp(JOIN, JOIN + .7, t);
      ring.visible = k > 0 && k < 1;
      ring.scale.setScalar(6 + ease.out(k) * 80);
      ring.material.uniforms.uFade.value = 1 - k;
      ring.quaternion.copy(camera.quaternion);
      const z = ease.inOut(clamp(c.u));
      look(camera, [lerp(-6, 2, z), lerp(17, 11, z), lerp(58, 34, z)], [0, lerp(8, 4, z), -20], lerp(-.05, 0, z));
      chip(c.g, t - JOIN - .1, '3 agents done ✓', 960, 944, { align: 'center', blink: false, dot: '#4affa0' });
      return cityPost({ focus: camera.position.distanceTo(one.root.position), range: 80, oil: .5, bloom: .8, flash: (t > JOIN && t < JOIN + .07) ? .7 : clamp(1 - t * 5) * .5 });
    },
  };
}

// ---------------------------------------------------------------- morning
function finale() {
  const { scene, camera } = stage(48, 1, 6000);
  const world = nightCity();
  scene.add(world);
  const sk = world.userData.sky.material.uniforms;
  const C = h => new THREE.Color(h);
  const night = { top: sk.uTop.value.clone(), mid: sk.uMid.value.clone(), low: sk.uLow.value.clone(), cloud: sk.uCloud.value.clone() };
  const day = { top: C('#2c3c9c'), mid: C('#b0609c'), low: C('#ffb06c'), cloud: C('#ffd89a') };
  // every screen turns calm
  const calm = canvasTex(1024, 576, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0c8c78'); gr.addColorStop(1, '#2a4ac0');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#eafff6'; g.lineWidth = 62; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(330, 300); g.lineTo(470, 430); g.lineTo(720, 160); g.stroke();
  });
  const boards = world.userData.boards;
  const hero = new Clawd({ glowLift: '#1c0600' }).addTo(scene);
  // the great billboard: the one thing it wants said
  const sign = new THREE.Group(); sign.position.set(-84, -42, -92); sign.rotation.y = .5; scene.add(sign);
  put(sign, planeGeo(34, 42), screen(patchTexture(), { intensity: .96, scan: .12, fog: .12 }), [0, 0, 1]);
  put(sign, boxGeo(37, 45, 1.6), toon('#120a30'), [0, 0, 0]);
  block(sign, [3, 220, 3], '#0e0a2a', [0, -132, -2]);
  for (const x of [-12, 0, 12]) light(sign, [1.8, .9, 1.4], '#c8fff0', [x, 23.6, 2.4], null, 2.4);
  // the leviathan passing over at first light, with its birds
  const beast = whale();
  beast.scale.setScalar(.62);
  scene.add(beast);
  const flock = birds(300, [{ c: [-40, 70, -420], r: 130, a: 0, w: .2 }, { c: [90, 40, -380], r: 90, a: 2.5, w: -.26 }, { c: [-160, 100, -520], r: 180, a: 4, w: .15 }], 33);
  scene.add(flock);
  const dust = motes(520, [60, 34, 60], ['#ffe0a0', '#ffffff', '#ffb0d0'], .2, 99);
  scene.add(dust);
  const CAM = [[0, [11, 9, 24]], [2.4, [16, 13, 36]], [4.6, [20, 18, 48]], [7.5, [22, 22, 62]]];
  const AIM = [[0, [-3, 3, -20]], [2.4, [-13, 5, -70]], [4.6, [-18, 3, -130]], [7.5, [-14, 12, -190]]];
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const dawn = smooth(.3, 5.2, t);
      for (const k of ['Top', 'Mid', 'Low', 'Cloud']) sk['u' + k].value.copy(night[k.toLowerCase()]).lerp(day[k.toLowerCase()], dawn);
      sk.uStars.value = .85 * (1 - dawn);
      const mix = (a, b) => '#' + C(a).lerp(C(b), dawn).getHexString();
      setLight({ key: mix('#a890e8', '#e8a888'), keyDir: [lerp(-.35, .55, dawn), lerp(.7, .35, dawn), .6], shade: mix('#261a6c', '#4a2c84'), amb: mix('#0b0a2c', '#2a1840'),
        rimA: '#ff1fb4', rimB: mix('#19e6ff', '#ffb060'), rimDirA: [-1, .3, -.2], rimDirB: [1, .35, -.25], fog: mix('#3a1c6c', '#d8849c'), near: 230, far: lerp(1650, 1350, dawn), lowFog: mix('#a85a90', '#ffc08a'), lowY: -235 + dawn * 80, lowH: 380,
        points: [[[10, 9, 6], '#ffb080', 30, dawn * .12]] });
      world.userData.update(t);
      boards.forEach((b, i) => {
        const at = .5 + (1 - i / boards.length) * 1.9;
        const on = t > at;
        b.mat.uniforms.uMap.value = on ? calm : b.base;
        b.mat.uniforms.uInt.value = on ? .92 + clamp(1 - (t - at) * 4) : .9;
      });
      beast.position.set(lerp(-360, 120, t / c.dur), lerp(6, 40, ease.inOut(t / c.dur)), -520);
      beast.rotation.set(0, .22, .05);
      beast.updateMatrixWorld(true);
      beast.userData.update(t + 3);
      beast.userData.eye(1 - .95 * Math.sin(clamp((t - 5.2) / .45) * Math.PI), 0, 0);
      flock.userData.update(t);
      dust.userData.update(t, [1, 1.4, .2], .5);
      // sitting where it began; he sees the whale, then turns to us
      perch(hero, tt);
      const turn = smooth(4.5, 5.1, tt);
      hero.root.rotation.y = Math.PI - turn * 2.35;
      hero.torso.rotation.x = -.12 * (1 - turn);
      const wave = smooth(2.3, 2.6, tt) * (1 - smooth(3.7, 4.0, tt));
      hero.arm(0, wave * (.9 + Math.sin(tt * 10) * .3), 0);
      hero.face(turn > .6 ? { shape: 1 } : { glint: 1, open: tt > 1.6 && tt < 1.73 ? .05 : 1 });
      const sweep = lerp(.41, -2.76, turn) + Math.sin(t * 1.4) * .12;
      hero.flow.set(Math.cos(sweep) * 1.35, .2, Math.sin(sweep) * 1.35); hero.flutter = .8;
      hero.update(tt);
      look(camera, spline(t, CAM), spline(t, AIM), 0, keys(t, [[0, 50], [7.5, 52]]));
      const g = c.g;
      const a = t - 5.4;
      if (a > 0) {
        const al = smooth(0, .6, a);
        bigText(g, 'PRIME SUSPECT', 960, 176 - (1 - ease.out(clamp(a / .7))) * 30, { size: 150, fill: '#ffffff', off: 8, rot: -.02, alpha: al });
        typeTag(g, a - .6, 'NEWS AS OF DECEMBER 6, 2026', 960, 270, { size: 28, align: 'center' });
      }
      return cityPost({ focus: camera.position.distanceTo(hero.root.position), range: 260, bloom: .82, oil: .55, mis: 4, vig: .4,
        flash: clamp(1 - t * 4) * .35, black: smooth(c.dur - .9, c.dur - .05, t), lift: [.012 + dawn * .03, .004 + dawn * .01, .04] });
    },
  };
}

export const night = { fork, rockets, impostor, vault: vaultShot, merge, finale };
