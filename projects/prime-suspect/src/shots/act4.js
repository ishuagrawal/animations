// Act 4 - the night shift: rockets, the impostor, the August patch, the billboard, the ledge again.
import { block, boxGeo, cylGeo, light, look, planeGeo, put, rbox, sky, stage, THREE, tube } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { city, glowSprite, instanced, motes } from '../sets/city.js';
import { canvasTex, labelTexture, patchTexture, signTexture } from '../sets/art.js';
import { custom, glow, neon, screen, setLight, toon, wetFloor } from '../gfx/materials.js';
import { bigText, caption, sfx, typeTag, FONT } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, TAU, wobble } from '../core/util.js';
import { ledge } from './act1.js';

const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), ee = new THREE.Euler();

// ---------------------------------------------------------------- WP Rocket
function rocket(color = '#e8e4ff', accent = '#ff2547') {
  const g = new THREE.Group();                         // points along +x
  const body = new THREE.Group(); body.rotation.z = -Math.PI / 2; g.add(body);
  put(body, cylGeo(1.7, 1.7, 7, 18), toon(color, { mask: 1, rim: .5 }), [0, 0, 0]);
  put(body, new THREE.ConeGeometry(1.7, 3.4, 18), toon(accent, { mask: 1, emissive: '#30040c' }), [0, 5.2, 0]);
  put(body, cylGeo(1.76, 1.76, .6, 18), toon('#20183c', { mask: 1 }), [0, 2.2, 0]);
  put(body, cylGeo(1.76, 1.76, .35, 18), neon('#19e6ff', 1.8, { mask: 1 }), [0, -2.4, 0]);
  put(body, new THREE.TorusGeometry(.75, .2, 8, 18), toon('#2a2058', { mask: 1 }), [0, .5, 1.68]);
  put(body, new THREE.CircleGeometry(.62, 18), neon(accent, 1.8, { mask: 1 }), [0, .5, 1.74]);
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
  g.userData = { flame };
  return g;
}

function rockets() {
  const { scene, camera } = stage(42);
  sky(scene, { top: '#0c0432', mid: '#2e0e66', low: '#a82c78', cloud: '#e04c94', stars: .5, clouds: .85 });
  const town = city({ seed: 808, half: 300, cell: 38, baseY: -200, hMin: 50, hMax: 165, signs: 100, billboards: 14, lit: .42,
    palette: ['#ff2bb0', '#ffb23c', '#19e6ff', '#ff5a7a'], wall: '#1c0c46', clear: (x, z) => z > -90 ? 130 : null });
  const world = new THREE.Group(); scene.add(world);     // scrolls past to sell the speed
  world.add(town);
  const r = rng(125);
  // the swarm
  const swarm = [
    { p: [18, 9, -22], s: .9 }, { p: [-24, 13, -34], s: .85 }, { p: [40, -2, -46], s: .8 }, { p: [-34, -7, -20], s: .75 },
    { p: [6, 20, -60], s: .9 }, { p: [-8, -12, -56], s: .8 }, { p: [56, 18, -70], s: .9 }, { p: [-58, 16, -66], s: .85 },
  ].map((o, i) => { const g = rocket(i % 2 ? '#d8d0ff' : '#ffe0e8'); g.position.set(...o.p); g.scale.setScalar(o.s); scene.add(g); return { g, ...o, ph: r() * 9 }; });
  const ride = rocket('#e8e4ff'); ride.scale.setScalar(1.55); scene.add(ride);
  const nextR = rocket('#ffe0e8'); nextR.scale.setScalar(1.35); scene.add(nextR);
  const smoke = Array.from({ length: 60 }, (_, i) => { const m = glowSprite(i % 3 ? '#c060c8' : '#ff9a70', 4, .5); scene.add(m); return { m, ph: r(), off: [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)] }; });
  const lines = motes(300, [50, 26, 20], ['#ffffff', '#ffb0d8', '#ffe0a0'], .35, 12);
  scene.add(lines);
  const hero = new Clawd({ glowLift: '#1c080a' }).addTo(scene);
  const confetti = Array.from({ length: 130 }, () => ({ v: [r.range(-18, 18), r.range(-8, 22), r.range(-6, 16)], s: [r.range(.4, 1.1), r.range(.2, .6), .1], spin: [r.range(-9, 9), r.range(-9, 9), r.range(-9, 9)], c: r.pick(['#6bffb0', '#ffffff', '#19e6ff', '#ffe94a', '#ff2bb0']) }));
  const bits = instanced(boxGeo(1, 1, 1), neon('#ffffff', 1.5), confetti.map(c => ({ p: [0, 0, 0], s: [0, 0, 0], c: c.c })));
  scene.add(bits);
  const CUT = 2.0;
  const rideAt = t => new THREE.Vector3(-3, -5 + Math.sin(t * 5) * .5 - ease.in(invLerp(1.35, 3.2, t)) * 22, 0);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      setLight({ key: '#e8b0a8', keyDir: [.5, .5, .7], shade: '#4a1478', rimA: '#ff1fb4', rimB: '#ffd27a', rimDirA: [-1, -.3, -.1], rimDirB: [.5, .9, -.1], fog: '#6a1c78', near: 160, far: 620, lowFog: '#b02c90', lowY: -110, lowH: 100 });
      world.position.x = -t * 60;
      town.userData.update(t);
      lines.userData.update(t, [-70, 0, 0], .1);
      ride.position.copy(rideAt(t));
      ride.rotation.z = .08 + Math.sin(t * 3.1) * .03 - invLerp(1.35, 3.2, t) * .5;
      ride.userData.flame.scale.set(1 + Math.sin(t * 43) * .18, 1 + Math.sin(t * 57) * .1, 1);
      nextR.position.set(keys(t, [[0, 40], [1.4, 24], [2.0, 17], [4, 14]]), keys(t, [[0, 6], [2.0, -1], [4, 0]]) + Math.sin(t * 4.2) * .5, 0);
      nextR.rotation.z = -.04;
      swarm.forEach((o, i) => {
        o.g.position.set(o.p[0] + Math.sin(t * 1.4 + o.ph) * 4 + (i % 2 ? t * 3 : -t * 1.5), o.p[1] + Math.sin(t * 2.3 + o.ph) * 1.6, o.p[2]);
        o.g.rotation.z = Math.sin(t * 2 + o.ph) * .12;
        o.g.userData.flame.scale.x = 1 + Math.sin(t * 40 + o.ph) * .2;
      });
      // hop, slash, land on the next rocket
      hero.reset();
      const landing = () => new THREE.Vector3(nextR.position.x - 1, nextR.position.y + 2.2, 0);
      let pos;
      if (tt < 1.35) {
        pos = new THREE.Vector3(-3.4, rideAt(tt).y + 2.5, 0);
        hero.squash(1 - .12 * smooth(1.05, 1.35, tt) + Math.sin(tt * 10) * .02);
        hero.arm(1, .1 + .5 * smooth(1.05, 1.35, tt), .5); hero.arm(0, .25, -.5);
        hero.leg(0, 0, -.25); hero.leg(3, 0, .25);
        hero.torso.rotation.z = -.08;
      } else if (tt < CUT + .3) {
        const u = invLerp(1.35, CUT + .3, tt);
        pos = new THREE.Vector3(-3.4, -2.5, 0).lerp(landing(), u);
        pos.y += Math.sin(u * Math.PI) * 11;
        hero.leg(0, -.9, -.3); hero.leg(1, -.5); hero.leg(2, .5); hero.leg(3, .9, .3);
        const slash = ease.out(invLerp(CUT - .22, CUT + .06, tt));
        hero.arm(1, lerp(1.5, -.9, slash), .35, .7); hero.arm(0, .8, -.4);
      } else {
        pos = landing();
        const a = tt - CUT - .3;
        hero.squash(1 - Math.exp(-a * 8) * .24 + wobble(a, 3, 6) * .07);
        hero.arm(1, -.3 + .6 * smooth(.3, .7, a), .3); hero.arm(0, -.2);
        hero.leg(0, 0, -.25); hero.leg(3, 0, .25);
      }
      hero.root.position.copy(pos);
      // a full somersault over the gap, turning about his middle
      const flip = tt > 1.35 && tt < CUT + .3 ? -ease.inOut(invLerp(1.35, CUT + .3, tt)) * TAU : 0;
      hero.root.rotation.set(0, .55, flip);
      if (flip) {
        const mid = new THREE.Vector3(0, 5, 0);
        hero.root.position.add(mid).sub(mid.clone().applyEuler(hero.root.rotation));
      }
      hero.gaunt(true, 1, tt > 1.4 && tt < 2.4 ? 1 : .4, tt);
      hero.face(tt > 2.7 ? { shape: 1 } : { glint: 1, tilt: .4, open: .8, brow: 1, lookX: .4 });
      hero.flow.set(-1.7, .15, 0); hero.flutter = 1.25;
      hero.update(tt);
      // the hijacked rocket bursts into patches
      const a = t - CUT;
      const boom = rideAt(CUT);
      ride.visible = a < 0;
      confetti.forEach((k, i) => {
        if (a < 0) { vv.set(0, 0, 0); ss.set(0, 0, 0); qq.identity(); }
        else {
          const e = (1 - Math.exp(-a * 3)) / 3;
          vv.set(boom.x + k.v[0] * e * 2.2 - a * 6, boom.y + k.v[1] * e * 2.2 - 6 * a * a, boom.z + k.v[2] * e * 2);
          qq.setFromEuler(ee.set(k.spin[0] * a, k.spin[1] * a, k.spin[2] * a));
          ss.set(...k.s);
        }
        bits.setMatrixAt(i, m4.compose(vv, qq, ss));
      });
      bits.instanceMatrix.needsUpdate = true;
      smoke.forEach((s, i) => {
        const u = (t * 1.5 + s.ph) % 1;
        const src = i % 2 && a < 0 ? ride.position : nextR.position;
        s.m.position.set(src.x - 9 - u * 36, src.y + s.off[1] * u * 5, src.z + s.off[2] * 2 - 1);
        s.m.scale.setScalar(2 + u * 9);
        s.m.material.uniforms.uFade.value = (1 - u) * .45;
      });
      const k = ease.inOut(clamp(c.u));
      const bang = a > 0 ? Math.exp(-a * 5) : 0;
      const sh = shake(t, .3 + bang * 1.2, 16, 3);
      look(camera, [lerp(-14, 12, k) + sh[0], lerp(2, 7, k) + sh[1], lerp(37, 46, k)], [lerp(-1, 7, k), lerp(0, -.5, k), 0], lerp(-.13, .09, k));
      sfx(c.g, t - CUT, 'SHRAK!', 640, 760, { size: 160, back: '#6b3bff', dur: .8 });
      typeTag(c.g, t - .2, 'WP ROCKET  //  CVE-2026-125812', 86, 76, { size: 32, color: '#ffd0e0' });
      caption(c.g, t - .6, ['HIJACKING SITES', 'SINCE NOV 25.'], 90, 835, { size: 62, out: 2.35 });
      caption(c.g, t - 2.5, 'UPDATE TO 3.24.2.', 1830, 920, { align: 'right', size: 84, fill: '#6bffb0' });
      return { focus: camera.position.distanceTo(hero.root.position), range: 24, mis: 10, bloom: .62, bloomTh: .92, exposure: .94, ca: .02 + bang * .05, speed: .35, speedC: [.85, .5], flash: (a > 0 && a < .07) ? .7 : 0, smear: bang * 24, smearDir: [1, .2] };
    },
  };
}

// ---------------------------------------------------------------- TeamCity: the fake build agent
function agent(color = '#3a6cd8') {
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
  sky(scene, { top: '#06102c', mid: '#14306a', low: '#2a8c9c', cloud: '#7a3aa8', stars: .1, clouds: .9 });
  put(scene, new THREE.PlaneGeometry(600, 600), wetFloor({ base: '#10343e', streaks: [[-30, -50, 6, '#19e6ff'], [0, -70, 9, '#ff6ac0'], [32, -50, 6, '#8a5bff'], [-60, -30, 3, '#6bffb0'], [58, -24, 3, '#ff2bb0']] }), [0, -.1, 0], [-Math.PI / 2, 0, 0]);
  // elevated-rail arches marching into the haze
  const iron = toon('#1a2468', { rim: .6 });
  for (let i = 0; i < 6; i++) {
    const z = -20 - i * 34;
    put(scene, new THREE.TorusGeometry(40, 3, 8, 40, Math.PI), iron, [0, 4, z]);
    for (const x of [-40, 40]) { block(scene, [7, 14, 7], '#162058', [x, 5, z]); light(scene, [.5, 12, .5], i % 2 ? '#19e6ff' : '#ff2bb0', [x - Math.sign(x) * 3.7, 6, z + 3], null, 1.5); }
    block(scene, [96, 5, 9], '#141a50', [0, 48, z]);
    for (let k = -4; k <= 4; k++) {
      const h = 46 - Math.sqrt(Math.max(0, 1600 - (k * 9) ** 2)) - 3;
      if (h > 1) block(scene, [.9, h, .9], '#1a2468', [k * 9, 46 - h / 2, z]);
    }
  }
  [['BUILD', -22, '#19e6ff'], ['DEPLOY', 24, '#ff2bb0']].forEach(([w, x, col], i) => put(scene, planeGeo(22, 11), screen(signTexture(w, col, { fill: i === 0 }), { intensity: .9, seed: i }), [x, 22, -86]));
  // the conveyor
  block(scene, [200, 2, 9], '#1c1c50', [0, .6, 0]);
  light(scene, [200, .22, .2], '#19e6ff', [0, 1.5, 4.6], null, 1.7);
  const rollers = Array.from({ length: 48 }, (_, i) => put(scene, cylGeo(.7, .7, .6, 10), toon('#3a3a8c'), [-94 + i * 4, .4, 4.5], [Math.PI / 2, 0, 0]));
  const bots = Array.from({ length: 9 }, () => { const a = agent(); scene.add(a); return a; });
  const fake = agent(); scene.add(fake);
  const redEye = neon('#ff2547', 2.8);
  const mask = new THREE.Group(); fake.add(mask);
  put(mask, planeGeo(4.6, 3.4), screen(canvasTex(512, 378, (g) => {
    g.fillStyle = '#f2ead8'; g.fillRect(0, 0, 512, 378);
    g.strokeStyle = '#10102a'; g.lineWidth = 14; g.strokeRect(10, 10, 492, 358);
    g.fillStyle = '#10102a'; g.font = `70px ${FONT.marker}`; g.textAlign = 'center';
    g.beginPath(); g.arc(158, 118, 36, 0, TAU); g.arc(354, 118, 36, 0, TAU); g.fill();
    g.fillText('AGENT', 256, 252); g.fillText('ID: 1', 256, 338);
  }), { intensity: .95, scan: 0, fog: 0, side: THREE.DoubleSide }), [0, 0, 0]);
  // what is underneath
  const horror = new THREE.Group(); fake.add(horror);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU;
    put(horror, new THREE.ConeGeometry(.8, 4.6, 5), toon('#c0144c', { emissive: '#50040f' }), [Math.cos(a) * 3.9, 4 + Math.sin(a) * 3.4, -.4], [0, 0, a - Math.PI / 2]);
  }
  const hero = new Clawd({ glowLift: '#1c0808' }).addTo(scene);
  const arc = put(scene, new THREE.RingGeometry(7, 8.6, 40, 1, -1.1, 2.4), neon('#ffffff', 2.2, { side: THREE.DoubleSide }), [-1, 7, 4.5]);
  const steam = motes(260, [50, 18, 22], ['#7ac8d8', '#c890d8'], .8, 55, { intensity: .4 });
  steam.position.set(0, 14, -22); scene.add(steam);
  const RIP = 2.0, KICK = 2.75, GAP = 8.4;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const alarm = t > RIP ? 1 : 0;
      setLight({ key: '#a8c0e8', keyDir: [-.4, .65, .6], shade: '#2a1c78', rimA: alarm ? '#ff2547' : '#19e6ff', rimB: '#ff2bb0', rimDirA: [-1, .3, -.2], rimDirB: [1, .4, -.4], fog: '#1c3a78', near: 50, far: 230,
        points: [[[-26, 16, -20], '#19e6ff', 46, .7], [[26, 18, -26], '#ff2bb0', 46, .7], [[2, 8, 10], alarm ? '#ff2547' : '#6bffd0', 22, alarm * .9]] });
      steam.userData.update(t, [-1, .9, 0], .8);
      // the line advances one place per beat, then halts when the mask comes off
      const beats = Math.min(tt, 1.5) * 2;
      const roll = (Math.floor(beats) + ease.inOut(clamp((beats % 1) * 2.2))) * GAP;
      const hop = Math.abs(wobble((beats % 1) / 2, 4, 9)) * .7;
      rollers.forEach(m => { m.rotation.y = roll * .9; });
      const scare = ease.out(invLerp(RIP, RIP + .3, tt));
      bots.forEach((b, i) => {
        const slot = i - 6 + (i >= 3 ? 1 : 0);                 // leave a gap in the line for the impostor
        let x = 2 + slot * GAP + roll - GAP * 3;
        x += (x < 2 ? -1 : 1) * scare * 1.4;
        b.position.set(x, 1.6 + hop, 0);
        b.rotation.y = (x < 2 ? .55 : -.55) * scare;
        b.userData.eyes.forEach(e => e.scale.set(1, 1 + scare * .7, 1));
      });
      const k = tt - KICK;
      const fx = 2 + roll - GAP * 3;
      fake.position.set(k > 0 ? fx + k * 26 : fx, 1.6 + (k > 0 ? k * 34 - k * k * 20 : hop), 0);
      fake.rotation.set(0, 0, k > 0 ? -k * 11 : 0);
      const evil = tt >= RIP + .08;
      horror.visible = evil;
      if (evil) {
        horror.scale.setScalar(ease.outBack(invLerp(RIP + .08, RIP + .32, tt), 3));
        horror.rotation.z = Math.sin(tt * 19) * .08;
      }
      fake.userData.eyes.forEach((e, i) => {
        e.material = evil ? redEye : fake.userData.calm;
        e.rotation.z = evil ? (i ? .55 : -.55) : 0;
        e.scale.set(evil ? 1.7 : 1, evil ? .7 : 1, 1);
      });
      const off = tt - RIP;
      mask.position.set(off > 0 ? -off * 16 : 0, 4.4 + (off > 0 ? off * 18 - off * off * 20 : 0), 2.2 + (off > 0 ? off * 9 : 0));
      mask.rotation.set(off > 0 ? off * 5 : 0, off > 0 ? off * 7 : 0, off > 0 ? off * 9 : Math.sin(tt * 6) * .05);
      mask.visible = off < 1.2;
      // Clawd drops in from the girders
      hero.reset();
      const drop = ease.in(invLerp(1.2, 1.7, tt));
      hero.root.visible = tt > 1.15;
      hero.tailGroup.visible = tt > 1.15;
      hero.root.position.set(-10.8, lerp(36, 1.6, drop), 2.2);
      hero.root.rotation.y = .62;
      const swipe = ease.out(invLerp(RIP - .14, RIP + .08, tt));
      const kick = ease.out(invLerp(KICK - .16, KICK + .05, tt));
      hero.squash(tt > 1.7 ? 1 - Math.exp(-(tt - 1.7) * 8) * .28 : 1.12);
      hero.arm(1, lerp(1.2, -.35, swipe), lerp(-.2, .6, swipe), swipe * (1 - kick) * 1.4);
      hero.arm(0, -.2 + kick * .9, -.4);
      hero.leg(3, -kick * 1.4, kick * .55, 1 + kick * .35); hero.leg(0, 0, -.2);
      if (kick > 0) hero.root.rotation.z = kick * .18 * (1 - invLerp(KICK + .2, KICK + .6, tt));
      hero.face(tt > 3.35 ? { shape: 1 } : { glint: 1, tilt: .44, open: .76, brow: 1, lookX: .5 });
      hero.gaunt(true, 1, tt > RIP - .2 && tt < KICK + .3 ? 1 : .3, tt);
      hero.flow.set(-1.2, tt < 1.7 ? 1.4 : .15, -.1); hero.flutter = 1;
      hero.update(tt);
      const sl = t - (RIP - .06);
      arc.visible = sl > 0 && sl < .17;
      arc.rotation.z = .5 - sl * 9; arc.scale.setScalar(.7 + sl * 3);
      const hit = (t > RIP ? Math.exp(-(t - RIP) * 9) : 0) + (t > KICK ? Math.exp(-(t - KICK) * 9) : 0);
      const sh = shake(t, hit * .8, 26, 5);
      const push = ease.inOut(invLerp(1.2, 2.1, t));
      look(camera, [lerp(-16, 2, push) + sh[0], lerp(17, 9, push) + sh[1], lerp(46, 35, push) + invLerp(2.6, 4, t) * 5], [lerp(-3, -2, push), lerp(6, 7, push), 0], lerp(.07, -.06, push));
      sfx(c.g, t - RIP, 'RIP!', 1420, 330, { size: 170, dur: .6 });
      sfx(c.g, t - KICK, 'WHAM!', 1380, 330, { size: 170, back: '#ff2547', dur: .65 });
      typeTag(c.g, t - .2, 'TEAMCITY  //  CVE-2026-136858', 86, 76, { size: 32 });
      caption(c.g, t - .55, ['GUESS AN AGENT’S ID,', 'AND YOU CAN POSE AS IT.'], 90, 835, { size: 54, out: 2.7 });
      caption(c.g, t - 3.0, 'PATCH: 2026.3', 1830, 920, { align: 'right', size: 84, fill: '#6bffb0' });
      return { focus: camera.position.distanceTo(fake.position), range: 20, mis: 11, bloom: .8, bloomTh: .86, paint: .45, ca: .02 + hit * .04, shake: [sh[2] * 10, 0], flash: (t > KICK && t < KICK + .05) ? .5 : 0, glitch: (t > RIP + .05 && t < RIP + .3) ? .45 : 0 };
    },
  };
}

// ---------------------------------------------------------------- the patch that sat since August
function august() {
  const { scene, camera } = stage(40);
  put(scene, planeGeo(300, 160), custom(/* glsl */`
    void main() {
      vec2 p = vUv - vec2(.5, .5);
      vec3 c = mix(vec3(.01, .05, .06), vec3(.02, .17, .15), smoothstep(.65, .05, length(p * vec2(1.0, 1.4))));
      float rack = step(.86, fract(vUv.x * 38.0)) + step(.9, fract(vUv.y * 30.0));
      c *= 1.0 - rack * .3;
      vec2 id = floor(vUv * vec2(150.0, 90.0));
      c += step(.985, h21(id)) * mix(vec3(.2, 1.0, .6), vec3(1.0, .7, .2), step(.5, h21(id + 4.0))) * (.5 + .5 * sin(uTime * 5.0 + h21(id) * 30.0));
      c = mix(c, c * .4, benday(smoothstep(.15, .6, length(p)) * .55, 10.0, .35));
      oColor = vec4(c, 0.0); oNormal = vec4(0.0, 0.0, 1.0, 150.0);
    }`, {}), [0, 10, -55]);
  put(scene, new THREE.PlaneGeometry(300, 300), wetFloor({ base: '#0a2c2a', streaks: [[9, -8, 4, '#6bffd0'], [-18, -20, 3, '#ff2547'], [24, -30, 3, '#ffd23c']] }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  // the backup vault with its empty slot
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
  // the parcel, gathering dust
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
  for (let i = 0; i < 6; i++) {
    const a = -.15 - i * .27;
    tube(webs, [corner, [corner[0] + Math.cos(a) * 5.6, corner[1] + Math.sin(a) * 5.6, 4.4]], .025, webMat, 2);
  }
  for (let ringR = 1.4; ringR < 5.5; ringR += 1.1) tube(webs, Array.from({ length: 6 }, (_, i) => { const a = -.15 - i * .27; return [corner[0] + Math.cos(a) * ringR * (1 - (i % 2) * .07), corner[1] + Math.sin(a) * ringR, 4.4]; }), .022, webMat, 20);
  // something is reaching for the vault: a torn red glitch hand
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
  const hero = new Clawd({ glowLift: '#1c0808' }).addTo(scene);
  const dust = motes(300, [24, 12, 10], ['#b8ffe0', '#ffe8b0'], .15, 59);
  dust.position.set(0, 10, 0); scene.add(dust);
  const GRAB = 1.35, SLAM = 2.2;
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const done = t > SLAM;
      setLight({ key: '#a8e8c8', keyDir: [-.35, .75, .55], shade: '#14306a', rimA: done ? '#6bffd0' : '#ff2547', rimB: '#ffd23c', rimDirA: [1, .2, -.2], rimDirB: [-1, .5, -.1], fog: '#06202a', near: 80, far: 220,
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
      // grab the parcel, run it across, slam it home
      const u = ease.inOut(invLerp(GRAB, SLAM, tt));
      hero.reset();
      const enter = ease.out(invLerp(.45, GRAB, tt));
      const x = tt < GRAB ? lerp(-34, -12, enter) : lerp(-12, 1.2, u) - ease.out(invLerp(SLAM + .1, SLAM + .5, tt)) * 3;
      const y = tt < GRAB ? 5 * smooth(.9, GRAB, tt) : lerp(5, 0, u) + Math.sin(u * Math.PI) * 4;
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
        const home = new THREE.Vector3(10, 4, -1.5);
        const carry = new THREE.Vector3(x + 4.6, y + 7.4, 7);
        parcel.position.copy(carry).lerp(home, ease.in(invLerp(SLAM - .24, SLAM, tt)));
        parcel.rotation.set(0, .12 * (1 - u), Math.sin(u * 9) * .06 * (1 - push));
      }
      webs.visible = tt < GRAB + .08;
      const slam = t > SLAM ? Math.exp(-(t - SLAM) * 7) : 0;
      const sh = shake(t, slam * 1.2, 28, 8);
      const k = ease.inOut(invLerp(0, SLAM, t));
      look(camera, [lerp(-17, 6, k) + sh[0], lerp(9, 11, k) + sh[1], lerp(27, 41, k) - invLerp(SLAM, 3.5, t) * 5], [lerp(-11, 7, k), lerp(7, 8.6, k), 0], lerp(-.09, .035, k));
      sfx(c.g, t - SLAM, 'KA-CHUNK!', 640, 300, { size: 160, back: '#12b890', dur: .75 });
      typeTag(c.g, t - .15, 'VEEAM VSPC  //  CVE-2026-58072 + 58073', 86, 76, { size: 32, color: '#b8ffd8' });
      caption(c.g, t - .4, 'PATCHED IN AUGUST.', 90, 830, { size: 66 });
      caption(c.g, t - 1.1, 'EXPLOITED NOW.', 150, 940, { size: 72, fill: '#ff2f52', color: '#ffffff', shadow: '#0a0618', shadow2: '#ffe94a' });
      return { focus: camera.position.distanceTo(hero.root.position), range: 18, mis: 10, bloom: .8, bloomTh: .86, ca: .02 + slam * .07, glitch: !done && Math.floor(t * 8) % 5 === 0 ? .22 : 0,
        zoom: slam * .8, speedC: [.68, .55], flash: (t > SLAM && t < SLAM + .05) ? .7 : 0, flashCol: '#d8fff0', shake: [sh[2] * 14, 0] };
    },
  };
}

// ---------------------------------------------------------------- patch tonight
function billboard() {
  const { scene, camera } = stage(36);
  sky(scene, { top: '#040a24', mid: '#0e2058', low: '#2a3c8c', cloud: '#3a2a8c', stars: .6, clouds: .8 });
  const town = city({ seed: 5150, half: 340, cell: 38, baseY: -90, hMin: 30, hMax: 130, signs: 120, billboards: 16, lit: .45, boost: .85,
    clear: (x, z) => (z > -90 && Math.abs(x) < 115) ? 80 : null });
  town.position.z = -170;
  scene.add(town);
  // the tower that carries the board
  block(scene, [52, 120, 12], '#1c1048', [0, 0, -66]);
  for (const x of [-26, 26]) light(scene, [.5, 120, .5], '#ff2bb0', [x, 0, -59.8], null, 1.3);
  for (let y = -20; y < 56; y += 4.4) for (const x of [-23.4, 23.4]) light(scene, [2, 1.6, .3], (Math.abs(Math.floor(y * 7 + x)) % 3) ? '#2a2060' : '#ffd890', [x, y, -59.8], null, 1.1);
  put(scene, planeGeo(40, 50), screen(patchTexture(), { intensity: .95, scan: .14, fog: .2 }), [0, 30, -59.5]);
  for (const x of [-12, 0, 12]) {
    light(scene, [1.6, .8, 1.2], '#c8fff0', [x, 56.4, -57.5], null, 2.4);
    const beam = put(scene, planeGeo(15, 22), glow('#7adfd0', .14, { shape: 2 }), [x, 56, -58], [0, 0, Math.PI]);
    beam.geometry.translate(0, 11, 0);
  }
  // foreground rooftops, washing lines, vents
  const r = rng(61);
  for (let i = 0; i < 30; i++) {
    const x = -70 + i * 4.9 + r.range(-2, 2), h = r.range(3, 11);
    block(scene, [r.range(5, 9), h, 8], r.pick(['#140c34', '#1c1040', '#100a2c']), [x, -14 + h / 2, -8]);
    if (r() < .5) light(scene, [r.range(1, 3), .3, .2], r.pick(['#ff2bb0', '#19e6ff', '#8a5bff']), [x, -14 + h - .8, -3.9], null, 1.2);
    if (r() < .35) block(scene, [.25, r.range(3, 7), .25], '#0c0824', [x + 2, -14 + h + 2, -7]);
  }
  tube(scene, [[-40, 0, -6], [-22, -2.2, -6], [-6, .5, -6]], .08, toon('#2a1c58'));
  for (let i = 0; i < 6; i++) put(scene, planeGeo(2.4, 3.2), toon(i % 2 ? '#4a1c68' : '#1c4a68', { side: THREE.DoubleSide }), [-34 + i * 4.4, -3 + Math.abs(i - 3) * .35, -6], [0, 0, Math.sin(i) * .1]);
  block(scene, [34, 3, 10], '#0b0722', [-20, -9.5, 6]);
  light(scene, [34, .18, .2], '#8a5bff', [-20, -8, 11.1], null, 1.4);
  // two people on the near roof, watching
  const folk = new THREE.Group(); folk.position.set(-20, -8, 7); folk.scale.setScalar(1.55); scene.add(folk);
  put(scene, planeGeo(20, 14), glow('#3ac8e8', .55), [-18, -3.5, 3]);
  const person = (x, h, col) => {
    const p = new THREE.Group(); p.position.x = x; folk.add(p);
    put(p, new THREE.CapsuleGeometry(.75, h * .45, 4, 10), toon(col, { rim: 1.4, mask: 1 }), [0, h * .56, 0]);
    put(p, new THREE.SphereGeometry(.56, 14, 10), toon(col, { rim: 1.4, mask: 1 }), [0, h * .98, 0]);
    for (const s of [-.36, .36]) block(p, [.4, h * .34, .4], '#0a0820', [s, h * .17, 0], null, { mask: 1 });
    return p;
  };
  person(0, 5.2, '#18102c'); const kid = person(2.4, 3.9, '#1a1838');
  const hero = new Clawd({ glowLift: '#3a140c' }).addTo(scene);
  const line = put(scene, boxGeo(1, .1, .1), neon('#ff6fd0', 2.2), [0, 0, -20]);
  const trail = put(scene, planeGeo(1, 1), glow('#ff1f9a', .9, { shape: 1 }), [0, 0, -20]);
  const rain = motes(500, [60, 40, 30], ['#8ac8ff', '#c8e8ff'], .14, 62);
  rain.position.set(0, 14, -14); scene.add(rain);
  // a long, slow swing across the face of the board
  const swing = t => {
    const u = invLerp(-.5, 4.3, t);
    return new THREE.Vector3(lerp(48, -46, u), -5.5 + Math.pow(u - .55, 2) * 96, -14);
  };
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      setLight({ key: '#5a6ad0', keyDir: [-.3, .6, .7], shade: '#1c1258', rimA: '#19e6ff', rimB: '#ff2bb0', rimDirA: [0, .5, -.9], rimDirB: [1, .1, -.3], fog: '#101a54', near: 160, far: 640, lowFog: '#38207a', lowY: -30, lowH: 60,
        points: [[[0, 24, -40], '#8adfd0', 36, .5]] });
      town.userData.update(t);
      rain.userData.update(t, [-2, -16, 0], .1);
      const p = swing(tt), p2 = swing(tt + .05);
      const slope = Math.atan2(p2.y - p.y, p.x - p2.x);
      hero.reset();
      hero.root.scale.setScalar(1.2);
      hero.root.position.copy(p);
      hero.root.rotation.set(0, -.6, -slope * .7);
      hero.arm(0, .95, .2, .3); hero.arm(1, -.3, -.7);
      hero.leg(0, .5, -.5); hero.leg(1, -.3, -.1); hero.leg(2, .5, .15); hero.leg(3, -.6, .5);
      hero.face({ shape: 1 });
      hero.flow.set(1.5, .35, 0); hero.flutter = 1.2;
      hero.update(tt);
      const len = 20;
      const back = new THREE.Vector3(p.x - p2.x, p.y - p2.y, 0).normalize();
      line.position.set(p.x + back.x * len * .6, p.y + 5.8 + back.y * len * .6, -14);
      line.scale.x = len; line.rotation.z = Math.atan2(back.y, back.x);
      trail.position.copy(line.position); trail.rotation.z = line.rotation.z; trail.scale.set(len * 1.2, 3, 1);
      kid.rotation.z = Math.sin(t * 2.2) * .03;
      kid.position.y = Math.max(0, Math.sin(clamp((t - 1.9) * 2.4) * Math.PI)) * 1.1;
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(-9, 3, k), lerp(2, 5, k), lerp(90, 74, k)], [lerp(-3, 0, k), lerp(14, 19, k), -40], 0);
      caption(c.g, t - 1.5, 'ALL THREE HAVE A FIX.', 1830, 900, { align: 'right', size: 62 });
      return { focus: camera.position.distanceTo(hero.root.position), range: 40, mis: 8, bloom: .95, anam: .15, vig: .6 };
    },
  };
}

// ---------------------------------------------------------------- back on the ledge
function coda() {
  const { scene, camera } = stage(50);
  sky(scene, { top: '#02041a', mid: '#1a1458', low: '#7a2a8c', cloud: '#c04a98', stars: .8, clouds: .7 });
  const town = city({ seed: 21, half: 250, cell: 32, baseY: -270, hMin: 70, hMax: 215, signs: 120, billboards: 20, lit: .46, boost: .95, wall: '#0c0b2e',
    clear: (x, z) => (Math.abs(x) < 46 && z > -58 && z < 60) ? 130 : null });
  scene.add(town);
  ledge(scene);
  const hero = new Clawd({ glowLift: '#2c1004' }).addTo(scene);
  hero.root.scale.setScalar(.94);
  const dust = motes(400, [40, 28, 40], ['#19e6ff', '#ff2bb0', '#ffd23c', '#ffffff'], .2, 99);
  scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const dawn = smooth(1.0, 4.6, t);
      setLight({ key: '#8a70c8', keyDir: [-.3, .7, .6], shade: '#2b1c70', rimA: '#ff1fb4', rimB: dawn > .5 ? '#ffc07a' : '#d6ff3c', rimDirA: [-1, .25, -.1], rimDirB: [.9, .5, -.2], fog: '#1c0e48', near: 110, far: 640, lowFog: '#2c3cc0', lowY: -140, lowH: 130,
        points: [[[6, 9, 6], '#ff9a8a', 26, dawn * .35]] });
      town.userData.update(t);
      dust.userData.update(t, [1.0, 1.6, .2], .5);
      hero.reset();
      hero.root.position.set(0, 0, -1.6);
      // looks out, turns round to us, sits
      const turn = ease.inOut(invLerp(1.1, 2.0, tt));
      hero.root.rotation.y = Math.PI * (1 - turn) + .12 * turn;
      const sit = ease.outBack(invLerp(2.2, 2.7, tt), 1.4);
      hero.breathe(tt, 1);
      hero.core.position.y = -1.5 * sit;
      for (let i = 0; i < 4; i++) hero.leg(i, -1.15 * sit * (i % 2 ? .9 : 1), (i - 1.5) * .06 * sit);
      const blink = (tt > 3.0 && tt < 3.12) ? .05 : 1;
      hero.face(tt > 3.55 ? { shape: 1 } : { glint: 1, open: blink, lookY: -.1 });
      hero.flow.set(1.25 + Math.sin(t * 1.4) * .2, .22, .45); hero.flutter = .9;
      hero.update(tt);
      const k = ease.inOut(invLerp(0, 4.2, t));
      look(camera, [lerp(.4, -1.2, k), lerp(26, 11.5, k), lerp(14, 30, k)], [lerp(0, -.6, k), lerp(-19, 7.5, k), lerp(-19, -12, k)], lerp(.015, 0, k));
      const g = c.g;
      const a = t - 2.9;
      if (a > 0) {
        const al = smooth(0, .5, a);
        bigText(g, 'PRIME SUSPECT', 960, 190 - (1 - ease.out(clamp(a / .6))) * 34, { size: 168, fill: '#ffffff', off: 9, rot: -.02, alpha: al });
        typeTag(g, a - .55, 'NEWS AS OF DECEMBER 6, 2026', 960, 300, { size: 30, align: 'center' });
      }
      return { focus: 28, range: 80, mis: 6, bloom: .95, vig: .6, black: smooth(4.45, 5.0, t) };
    },
  };
}

export const act4 = { rockets, impostor, august, billboard, coda };
