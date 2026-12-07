// The big places.
import * as THREE from 'three';
import { metropolis } from './metropolis.js';
import { instanced } from './city.js';
import { cables, crowd, haze, merge, motorcycle, props, scatter, strut, traffic } from './kit.js';
import { canvasTex, signTexture } from './art.js';
import { custom, glow, mirrorFloor, neon, screen, skyMat, toon } from '../gfx/materials.js';
import { FONT, burst, splatter } from '../gfx/overlay.js';
import { rng, TAU } from '../core/util.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const add = (g, geo, mat, p = [0, 0, 0], r = null) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (r) m.rotation.set(...r); g.add(m); return m; };

export function skyDome(group, o) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(2600, 40, 20), skyMat(o));
  m.frustumCulled = false; m.renderOrder = -10;
  group.add(m);
  return m;
}

// Big abstract hoarding: shards of colour around a padlock.
function hoardingTex(seed, word) {
  const r = rng(seed);
  return canvasTex(1024, 704, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#6af6ff'); gr.addColorStop(.35, '#f8f4d0'); gr.addColorStop(.62, '#ff8ac8'); gr.addColorStop(1, '#7a4bff');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) {
      g.fillStyle = r.pick(['rgba(255,255,255,.75)', 'rgba(0,214,230,.75)', 'rgba(255,60,150,.7)', 'rgba(255,214,60,.75)', 'rgba(90,60,230,.6)', 'rgba(60,240,170,.6)']);
      g.beginPath();
      const x = r() * W, y = r() * H;
      g.moveTo(x, y);
      g.lineTo(x + r.range(-60, 340), y + r.range(-80, 80));
      g.lineTo(x + r.range(-120, 160), y + r.range(40, 260));
      g.closePath(); g.fill();
    }
    burst(g, W * .68, H * .45, 330, 3, 'rgba(255,255,255,.55)', { n: 17, inner: .42 });
    g.save(); g.translate(W * .68, H * .5);
    g.strokeStyle = '#2a1266'; g.lineWidth = 46; g.beginPath(); g.arc(0, -86, 82, Math.PI, 0); g.lineTo(82, -10); g.moveTo(-82, -86); g.lineTo(-82, -10); g.stroke();
    g.fillStyle = '#2a1266'; g.fillRect(-130, -20, 260, 200);
    g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(0, 54, 34, 0, TAU); g.fill(); g.fillRect(-14, 60, 28, 66);
    g.restore();
    g.fillStyle = '#17083e'; g.font = `150px ${FONT.heavy}`; g.fillText(word, 54, H - 60);
    splatter(g, W * .1, H * .2, 260, 80, seed + 1, 'rgba(255,255,255,.8)');
  });
}

// ---------------------------------------------------------------- the undercity street
export function street() {
  const group = new THREE.Group();
  const r = rng(44);
  const updates = [];
  skyDome(group, { top: '#1a0a52', mid: '#5a1c8c', low: '#d85ab0', cloud: '#ff8ac0', stars: .2, clouds: .9 });

  const floor = add(group, new THREE.PlaneGeometry(500, 900), mirrorFloor({ base: '#120c30', strength: 1.15, rough: 1, lanes: 9, curb: 21 }), [0, 0, -380], [-Math.PI / 2, 0, 0]);
  floor.userData.noReflect = true;

  // one riveted arch bay, spanning the road from x = -24 to 34
  const bay = (() => {
    const parts = [];
    const cx = 5, rx = 29, ry = 27, y0 = 17;
    const pt = (a, k) => [cx - Math.cos(a) * (rx + k), y0 + Math.sin(a) * (ry + k * .9), 0];
    const N = 30;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI, b = (i + 1) / N * Math.PI;
      for (const z of [-1.3, 1.3]) {
        for (const k of [0, 3.6]) { const p = pt(a, k), q = pt(b, k); parts.push(strut([p[0], p[1], z], [q[0], q[1], z], 1.05)); }
        const p = pt(a, 0), q = pt(i % 2 ? a : b, 3.6), s = pt(i % 2 ? b : a, 0);
        parts.push(strut([p[0], p[1], z], [pt(a, 3.6)[0], pt(a, 3.6)[1], z], .5), strut([s[0], s[1], z], [q[0], q[1], z], .34));
      }
      if (i % 2 === 0) { const p = pt(a, 0), q = pt(a, 3.6); parts.push(strut([p[0], p[1], -1.3], [p[0], p[1], 1.3], .4), strut([q[0], q[1], -1.3], [q[0], q[1], 1.3], .4)); }
    }
    for (const x of [-24, 34]) {
      parts.push(new THREE.BoxGeometry(3.4, 22, 4).translate(x, 11, 0), new THREE.BoxGeometry(4.6, 2.2, 5.2).translate(x, 1.1, 0), new THREE.BoxGeometry(4.4, 1.2, 5).translate(x, 22, 0));
      for (const z of [-1.6, 1.6]) for (let y = 3; y < 20; y += 3.4) parts.push(strut([x - 1.9, y, z * 1.3], [x + 1.9, y + 3.4, z * 1.3], .22), strut([x + 1.9, y, z * 1.3], [x - 1.9, y + 3.4, z * 1.3], .22));
    }
    return merge(parts);
  })();
  const bays = [];
  for (let i = 0; i < 13; i++) bays.push({ p: [0, 0, -22 - i * 36], s: [1, 1, 1], c: i % 2 ? '#14527a' : '#17627a' });
  group.add(instanced(bay, toon('#ffffff', { rim: .55 }), bays));
  // arch soffit lights and the rail deck they carry
  const soffit = [], deck = [];
  for (let i = 0; i < 13; i++) {
    const z = -22 - i * 36;
    for (let k = 2; k < 29; k += 1.5) {
      const a = k / 30 * Math.PI;
      soffit.push({ p: [5 - Math.cos(a) * 28.2, 17 + Math.sin(a) * 26.2, z + 1.9], s: [.32, .32, .32], c: i % 3 === 0 ? '#ff6ad0' : '#6af0ff' });
    }
    for (const x of [-15, 5, 25]) deck.push({ p: [x, 49.4, z - 18], s: [1.2, 2.2, 38], c: '#101a52' });
    for (let k = 0; k < 6; k++) deck.push({ p: [5, 50.8, z - k * 6], s: [42, .5, 1.1], c: '#1c2470' });
  }
  group.add(instanced(BOX, neon('#ffffff', 2.2), soffit));
  group.add(instanced(BOX, toon('#ffffff', { rim: .4 }), deck));
  // a train sliding along the deck
  const train = new THREE.Group(); group.add(train);
  for (let i = 0; i < 6; i++) {
    const car = new THREE.Group(); car.position.z = -i * 26; train.add(car);
    add(car, new THREE.BoxGeometry(9, 8, 24), toon('#2a3a9a', { rim: 1 }), [0, 0, 0]);
    for (const x of [-4.55, 4.55]) for (let k = -9; k <= 9; k += 3.6) add(car, new THREE.BoxGeometry(.1, 2.4, 2.4), neon(k % 2 ? '#fff0b0' : '#bfefff', 1.9), [x, .8, k]);
    add(car, new THREE.BoxGeometry(9.2, .4, 24.2), neon('#ff2bb0', 1.8), [0, -2.4, 0]);
  }
  train.position.set(-8, 55.5, -80);
  updates.push(t => { train.position.z = -260 + t * 46; });

  // the street walls: towers behind the pillars, both sides
  const night = { light: '#4a3aa0', dark: '#171250', line: '#08061e', windows: ['#19e6ff', '#ff4ab8', '#ffc45a', '#9ab8ff'], lit: .5, boost: 1.05 };
  const left = metropolis({ seed: 5, x: [-92, -44], z: [-440, 10], cell: 24, h: [34, 92], look: { ...night, light: '#2a6aa0', dark: '#10205a', sunX: 1 }, signs: .7, detail: (x) => x > -50 ? 2 : 1, trim: '#1c3a78' });
  const right = metropolis({ seed: 9, x: [48, 96], z: [-440, 0], cell: 24, h: [38, 100], look: { ...night, light: '#8a2a8c', dark: '#30104a', sunX: -1 }, signs: .7, detail: (x) => x < 54 ? 2 : 1, trim: '#5a1c68' });
  const far = metropolis({ seed: 13, x: [-130, 150], z: [-760, -500], cell: 34, h: [60, 190], look: { ...night, light: '#8a5ab8', dark: '#4a2a80', lit: .55 }, signs: 0, detail: () => 1, trim: '#4a2a80' });
  group.add(left, right, far);

  // shopfronts glowing at pavement level
  const glass = [], awn = [], bars = [];
  for (let z = -6; z > -420; z -= 8.5) {
    for (const [x, s] of [[-33.5, 1], [41, -1]]) {
      const c = r.pick(['#ffd27a', '#7af0ff', '#ff7ac8', '#b0ffd8', '#ffb070']);
      glass.push({ p: [x, 3.1, z], s: [.4, 5.2, 7.2], c });
      for (let k = -3; k <= 3; k += 1.8) bars.push({ p: [x + s * .26, 3.1, z + k], s: [.12, 5.2, .22], c: '#120a2c' });
      bars.push({ p: [x + s * .26, 4, z], s: [.12, .2, 7.2], c: '#120a2c' });
      for (let k = 0; k < 3; k++) bars.push({ p: [x + s * .5, 1.4, z + r.range(-3, 3)], s: [.4, r.range(1.4, 3.4), r.range(.7, 1.6)], c: '#180c36' });
      awn.push({ p: [x + s * 1.2, 6.4, z], s: [2.6, .35, 7.8], r: [0, 0, -s * .22], c: r.pick(['#b8246a', '#1c8a9a', '#6a32b8', '#c87a1c']) });
    }
  }
  group.add(instanced(BOX, neon('#ffffff', .95), glass), instanced(BOX, toon('#ffffff', { rim: .5 }), awn), instanced(BOX, toon('#ffffff'), bars));
  const words = ['NOODLES', 'KEYS CUT', 'OPEN 24H', 'RADIO', 'ARCADE', 'LOCKS', 'BODEGA', 'REPAIR'];
  const colors = ['#ff2bb0', '#19e6ff', '#ffd23c', '#6bff9e'];
  for (let i = 0; i < 44; i++) {
    const side = i % 2 ? 1 : -1;
    const vertical = r() < .5;
    const m = add(group, new THREE.PlaneGeometry(vertical ? 2.6 : 9, vertical ? 10 : 4.2),
      screen(signTexture(words[i % 8], colors[i % 4], { vertical, fill: r() < .3 }), { intensity: 1.15, seed: i }),
      [side < 0 ? -30.5 : 38, r.range(8, 17), -14 - i * 9.4 - r() * 5]);
    m.rotation.y = r() < .5 ? -side * .35 : -side * 1.2;
  }

  // the great hoarding at the end of the street, and two smaller ones
  const hb = add(group, new THREE.PlaneGeometry(62, 42), screen(hoardingTex(3, 'TRUST'), { intensity: .9, scan: .08, fog: .12 }), [-3, 30, -196]);
  add(group, new THREE.BoxGeometry(66, 46, 3), toon('#1a0c40'), [-3, 30, -198]);
  for (let x = -30; x <= 24; x += 6) add(group, new THREE.BoxGeometry(1.4, .9, 1.4), neon('#fff6e0', 3), [x, 54, -195]);
  for (const x of [-26, 20]) add(group, new THREE.BoxGeometry(2.4, 12, 2.4), toon('#241050'), [x, 4, -198]);
  add(group, new THREE.PlaneGeometry(26, 40), screen(hoardingTex(11, 'VAULT'), { intensity: 1.0, fog: .35 }), [-40, 38, -150], [0, .55, 0]);
  add(group, new THREE.PlaneGeometry(30, 20), screen(hoardingTex(21, 'LOCKED'), { intensity: 1.0, fog: .35 }), [52, 36, -170], [0, -.6, 0]);
  add(group, new THREE.PlaneGeometry(260, 180), glow('#ff9ad8', .3), [-3, 24, -202]);
  add(group, new THREE.PlaneGeometry(110, 80), glow('#d8fff8', .14), [-3, 28, -190]);

  // life on the pavements
  const folk = [];
  for (let i = 0; i < 210; i++) {
    const side = r() < .62 ? -1 : 1;
    const x = side < 0 ? r.range(-31, -19) : r.range(27, 39);
    folk.push({ p: [x, 0, -r.range(8, 330)], h: r.range(3.3, 4.3), speed: r() < .2 ? 0 : r.range(1, 2.6) * r.sign() });
  }
  const people = crowd(folk, { span: 360, axis: 'z', rim: '#7af4ff' });
  group.add(people);
  updates.push(t => people.userData.update(t));

  const lamps = [];
  for (let z = -12; z > -380; z -= 30) lamps.push({ k: 'streetLamp', p: [-18.5, 0, z], c: '#1a1450' }, { k: 'streetLamp', p: [26.5, 0, z - 15], ry: Math.PI, c: '#2a1048' });
  scatter(group, lamps);
  for (let z = -12; z > -380; z -= 30) {
    add(group, new THREE.PlaneGeometry(5, 5), glow('#ffe0a8', 1.1), [-16.7, 7.9, z]);
    add(group, new THREE.PlaneGeometry(5, 5), glow('#ff9ae0', 1.0), [24.7, 7.9, z - 15]);
  }

  // overhead wires and lanterns
  const spans = [];
  for (let z = -30; z > -300; z -= 23) spans.push([[-30, r.range(17, 26), z], [38, r.range(17, 26), z - r.range(-9, 9)], r.range(1.5, 4)]);
  group.add(cables(spans, { lanterns: 7, seed: 12 }));

  // distant cars
  const cars = [];
  for (let i = 0; i < 9; i++) {
    const car = new THREE.Group();
    add(car, new THREE.BoxGeometry(4.6, 2, 9), toon(r.pick(['#241464', '#102a6a', '#4a0c48']), { rim: 1 }), [0, 1.6, 0]);
    add(car, new THREE.BoxGeometry(4, 1.6, 4.6), toon('#1a1050', { rim: 1.2 }), [0, 3.2, -.4]);
    for (const x of [-1.5, 1.5]) { add(car, new THREE.BoxGeometry(.9, .5, .2), neon('#fff4c8', 3), [x, 1.7, 4.55]); add(car, new THREE.BoxGeometry(.9, .45, .2), neon('#ff2040', 3), [x, 1.7, -4.55]); }
    group.add(car);
    cars.push({ car, x: [-9, 0, 9, 18][i % 4], z: -70 - i * 33, v: (i % 4 < 2 ? 1 : -1) * r.range(14, 26) });
  }
  updates.push(t => cars.forEach(c => { c.car.position.set(c.x, 0, ((c.z + c.v * t + 430) % 380 + 380) % 380 - 430); c.car.rotation.y = c.v > 0 ? 0 : Math.PI; }));

  // shafts of light falling between the arches, and low steam
  for (let i = 0; i < 9; i++) {
    const m = add(group, new THREE.PlaneGeometry(9, 52), glow(i % 2 ? '#6ae8ff' : '#ff8ad8', .13, { shape: 2 }), [-22 + r.range(0, 48), 23, -40 - i * 36], [0, r.range(-.4, .4), Math.PI + r.range(-.25, .25)]);
    m.userData.noReflect = false;
  }
  for (const [z, c, dnst] of [[-60, '#6a3ac8', .42], [-120, '#c05ac0', .5], [-185, '#ffb0d8', .5]]) {
    group.add(haze({ color: c, w: 120, h: 26, p: [2, 9, z], density: dnst, scale: 3, speed: .05, seed: z }));
  }
  group.userData = { update: t => updates.forEach(u => u(t)), hoarding: hb };
  return group;
}

// ---------------------------------------------------------------- the cyan rooftops
export function rooftops() {
  const group = new THREE.Group();
  const r = rng(71);
  const updates = [];
  skyDome(group, { top: '#030636', mid: '#0a1470', low: '#1a3ac8', cloud: '#2a5ae8', stars: .5, clouds: .6 });

  // four bands of architecture, each printed in its own pair of inks
  const near = metropolis({
    seed: 3, x: [-190, 250], z: [-96, -52], cell: 22, base: -60, h: [52, 74], signs: 0, detail: () => 2, styles: [0, 1, 2, 3, 5],
    look: { duo: 1, light: '#1cb0ff', dark: '#1c30e8', line: '#0c0e7c', windows: ['#f4ffff', '#9adcff', '#1cb0ff', '#ffffff'], lit: .16, tile: 14, glow: .55, sunX: -.8 },
    trim: '#22b4ff', prop: ['#2ee0ff', '#1a50f0', '#0c9cff', '#102cc0'], lamps: ['#ff2547', '#ffffff', '#ff2bb0'],
  });
  const mid = metropolis({
    seed: 8, x: [-260, 330], z: [-210, -128], cell: 28, base: -80, h: [76, 132], signs: 0, detail: () => 2, styles: [0, 1, 2, 5, 6],
    look: { duo: 1, light: '#1e78ff', dark: '#1228a8', line: '#08104c', windows: ['#3af0ff', '#8ad8ff', '#ff3ab0', '#3af0ff'], lit: .2, tile: 17, glow: .8, sunX: -.8 },
    trim: '#2a8cff', prop: ['#2468f0', '#1634b8', '#1a48d0', '#10248a'],
  });
  const back = metropolis({
    seed: 15, x: [-360, 440], z: [-390, -260], cell: 36, base: -90, h: [120, 236], signs: 0, detail: () => 1, styles: [0, 2, 5],
    clear: (x, z) => (x > 150 && x < 240 && z > -330) ? 40 : null,
    look: { light: '#2430b0', dark: '#101666', line: '#070a34', windows: ['#ff2a6a', '#ff2bb0', '#3ad0ff', '#6a5aff'], lit: .3, boost: 1.15, tile: 20 }, trim: '#2030a0', prop: ['#182488', '#0e1660'],
  });
  const horizon = metropolis({
    seed: 23, x: [-520, 600], z: [-660, -470], cell: 46, base: -100, h: [130, 300], signs: 0, detail: () => 0,
    look: { light: '#141c70', dark: '#0a0e46', line: '#05072a', windows: ['#c02080', '#6a2ad0', '#2a6ad0', '#c03a5a'], lit: .28, boost: .95, tile: 30 },
  });
  group.add(near, mid, back, horizon);

  // the one landmark roof from the reference's lower left: a great stepped skylight
  const hero = new THREE.Group(); hero.position.set(-34, 0, -48); group.add(hero);
  add(hero, new THREE.BoxGeometry(30, 60, 18), neon('#1cb0ff', .98, { fog: .2 }), [0, -32, 0]);
  add(hero, new THREE.ConeGeometry(12, 17, 4).rotateY(Math.PI / 4), neon('#1c30e8', 1, { fog: .2 }), [0, 6.5, 0]);
  for (let k = 1; k < 8; k++) add(hero, new THREE.BoxGeometry(17 - k * 2.1, .35, .4), neon('#7affff', 1.1), [0, -2 + k * 2.1, 8.6 - k * 1.05]);
  for (let k = -13; k <= 13; k += 3.2) add(hero, new THREE.BoxGeometry(1.4, 9, .4), toon('#08187c'), [k, -9, 9.1]);
  add(hero, new THREE.BoxGeometry(31, 1.2, 19), neon('#7adcff', 1, { fog: .2 }), [0, -1.8, 0]);
  add(hero, new THREE.BoxGeometry(8, 60, .5), neon('#1c30e8', 1, { fog: .2 }), [11, -32, 9.1]);
  const extra = [];
  for (let i = 0; i < 46; i++) extra.push({ k: r.pick(['ac', 'vents', 'shed', 'dish', 'antenna', 'waterTower', 'skylight']), p: [r.range(-150, 190), -2 - r.range(0, 9), r.range(-60, -44)], ry: r.int(0, 3) * 1.57, s: r.range(.5, .95), c: r.pick(['#12d8ff', '#1a5af0', '#10a8ff', '#1436c8', '#08187c']) });
  scatter(group, extra);
  const skirt = [];
  for (let x = -190; x < 240; x += 11) skirt.push({ p: [x + r.range(-3, 3), -24 - r.range(0, 8), -44], s: [r.range(7, 13), 26, 8], info: [r() * 90, r.pick([0, 1, 3, 5]), r.int(0, 3), 0] });
  group.add(instanced(BOX, near.children[0].material, skirt, true));

  // red and magenta light spines on the far towers
  const spines = [];
  for (const t of back.userData.list) {
    if (r() < .45) {
      const n = r.int(1, 4);
      for (let k = 0; k < n; k++) spines.push({ p: [t.x - t.w / 2 + (k + .5) * t.w / n, -90 + t.h * r.range(.35, .65), t.z + t.d / 2 + .6], s: [.7, t.h * r.range(.2, .55), .4], c: r.pick(['#ff2547', '#ff2bb0', '#ff2bb0', '#7a3aff']) });
    }
  }
  group.add(instanced(BOX, neon('#ffffff', 1.5, { fog: .5 }), spines));

  // blue air between the bands
  for (const [z, y, c, d, hh] of [[-112, -8, '#1a8aff', .6, 60], [-235, 10, '#2a4ae0', .6, 110], [-430, 20, '#3a1a9a', .55, 170]])
    group.add(haze({ color: c, w: 900, h: hh, p: [30, y, z], density: d, scale: 7, speed: .012, seed: z }));

  // printed-glitch dashes hanging in the sky
  const dashes = [];
  for (let i = 0; i < 260; i++) dashes.push({ p: [r.range(-220, 280), r.range(6, 110), r.range(-250, -110)], s: [Math.pow(r(), 3) * 24 + 1.5, r.range(.16, .5), .2], c: r.pick(['#ff2bb0', '#19e6ff', '#3a8aff', '#ff2547', '#6bffb0']) });
  const dm = instanced(BOX, neon('#ffffff', 1.25, { fog: .4 }), dashes);
  group.add(dm);
  updates.push(t => { dm.position.x = Math.floor(t * 8) % 3 * .9 - .9; });

  const fly = traffic([
    [[-260, 46, -118], [320, 52, -118], 22, 60, '#ff2bb0', 6], [[320, 30, -116], [-260, 26, -116], 18, 72, '#7affff', 5],
    [[-360, 96, -250], [440, 88, -250], 30, 52, '#ff4a6a', 5], [[440, 128, -420], [-360, 140, -420], 26, 44, '#8a7aff', 6],
  ]);
  group.add(fly);
  updates.push(t => fly.userData.update(t));
  group.userData = { update: t => updates.forEach(u => u(t)) };
  return group;
}

// ---------------------------------------------------------------- the night city (one geography for the whole film)
// The spire we stand on is at the origin (its tip at y = 0). Far left stands RSA-2048, far right the
// lattice cathedral, between them the RSA-896 monolith. Screens can all be flipped at once.
export const LANDMARKS = { colossus: [-430, -260, -900], mono: [150, -260, -520], lattice: [470, -140, -820], beacon: [-170, -260, -330] };

export function nightCity(o = {}) {
  const { screens = true } = o;
  const group = new THREE.Group();
  const r = rng(2026);
  const updates = [];
  const sky = skyDome(group, { top: '#07052c', mid: '#241468', low: '#a8348c', cloud: '#e0549c', stars: .85, clouds: .85 });
  const look = { light: '#3a3c9c', dark: '#12124a', line: '#070620', windows: ['#19e6ff', '#ff3ab0', '#ffc050', '#8ab0ff'], lit: .46, boost: 1.05 };
  const keepOut = (x, z) => {
    if (Math.hypot(x, z) < 26) return true;
    for (const k of ['colossus', 'mono', 'lattice', 'beacon']) { const p = LANDMARKS[k]; if (Math.hypot(x - p[0], z - p[2]) < (k === 'colossus' ? 120 : 52)) return true; }
    return null;
  };
  const near = metropolis({ seed: 31, x: [-140, 140], z: [-190, 90], cell: 31, base: -260, h: [80, 190], look, signs: .6,
    clear: (x, z) => keepOut(x, z) || (Math.hypot(x, z) < 80 ? -105 : null), detail: () => 2, trim: '#2c2a80' });
  const midL = metropolis({ seed: 32, x: [-520, -165], z: [-560, 80], cell: 38, base: -260, h: [60, 200], look: { ...look, light: '#2a58b0', dark: '#0e1c5a' }, signs: 0, clear: keepOut, detail: (x, z) => z > -330 && x > -330 ? 2 : 1, trim: '#1c3c90' });
  const midR = metropolis({ seed: 33, x: [165, 520], z: [-560, 80], cell: 38, base: -260, h: [60, 200], look: { ...look, light: '#6a2c9c', dark: '#26104c' }, signs: 0, clear: keepOut, detail: (x, z) => z > -330 && x < 330 ? 2 : 1, trim: '#4a2084' });
  const midC = metropolis({ seed: 34, x: [-140, 140], z: [-570, -220], cell: 36, base: -260, h: [60, 180], look, signs: 0, clear: keepOut, detail: () => 1, trim: '#2c2a80' });
  const far = metropolis({ seed: 35, x: [-760, 760], z: [-1060, -610], cell: 50, base: -260, h: [90, 260], signs: 0, clear: keepOut, detail: () => 1,
    look: { light: '#4a2c8c', dark: '#1c1458', line: '#0c0a34', windows: ['#ff4a9c', '#6a8aff', '#ffb060', '#4ad8ff'], lit: .36, boost: 1, tile: 22 }, trim: '#2c1c70' });
  group.add(near, midL, midR, midC, far);

  // our spire
  const spire = new THREE.Group(); group.add(spire);
  const stone = toon('#1c1650', { rim: .6 }), trim = toon('#2e2878', { rim: .8 });
  add(spire, new THREE.CylinderGeometry(7, 11, 220, 8), stone, [0, -124, 0]);
  add(spire, new THREE.CylinderGeometry(9.5, 8, 3, 8), trim, [0, -13, 0]);
  add(spire, new THREE.CylinderGeometry(4.2, 6.4, 11, 8), stone, [0, -7, 0]);
  add(spire, new THREE.CylinderGeometry(6.6, 6, 1.4, 8), trim, [0, -.7, 0]);
  add(spire, new THREE.TorusGeometry(6.4, .16, 6, 8), neon('#19e6ff', 1.7), [0, .05, 0], [Math.PI / 2, 0, Math.PI / 8]);
  add(spire, new THREE.TorusGeometry(9.4, .18, 6, 8), neon('#ff2bb0', 1.6), [0, -11.6, 0], [Math.PI / 2, 0, Math.PI / 8]);
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * TAU;
    add(spire, new THREE.ConeGeometry(.6, 5, 4), trim, [Math.cos(a) * 9, -9.4, Math.sin(a) * 9], [0, -a, 0]);
    for (let y = -22; y > -120; y -= 9) add(spire, BOX, neon(i % 2 ? '#ffc86a' : '#7ae8ff', 1.5), [Math.cos(a + .39) * (8.2 - y * .016), y, Math.sin(a + .39) * (8.2 - y * .016)]).scale.set(.7, 2.6, .7);
  }

  // RSA-2048: the black ziggurat on the horizon
  const colossus = new THREE.Group(); colossus.position.set(...LANDMARKS.colossus); group.add(colossus);
  let y = 0;
  for (const [w, hh] of [[190, 110], [150, 120], [112, 130], [76, 110], [42, 100]]) {
    add(colossus, new THREE.BoxGeometry(w, hh, w * .4), toon('#1c0618', { rim: .2, fog: .35 }), [0, y + hh / 2, 0]);
    add(colossus, new THREE.BoxGeometry(w + 3, 3, w * .4 + 3), neon('#ff1f4f', 1.7, { fog: .25 }), [0, y + hh, 0]);
    for (let k = -w / 2 + 6; k < w / 2; k += 11) if (r() < .75) add(colossus, new THREE.BoxGeometry(2.4, hh * r.range(.4, .9), .6), neon('#c0103c', 1.25, { fog: .3 }), [k, y + hh / 2, w * .2 + .8]);
    y += hh;
  }
  add(colossus, new THREE.PlaneGeometry(130, 34), screen(signTexture('RSA-2048', '#ff2f55'), { intensity: 1.25, fog: .15 }), [0, 190, 38]);
  add(colossus, new THREE.PlaneGeometry(620, 900), glow('#ff1f5a', .42, { }), [0, 300, -60]);

  // RSA-896: the smaller magenta monolith
  const mono = new THREE.Group(); mono.position.set(...LANDMARKS.mono); group.add(mono);
  add(mono, new THREE.BoxGeometry(34, 330, 18), toon('#34106c', { rim: .6, emissive: '#180638', fog: .4 }), [0, 165, 0]);
  for (let k = 20; k < 330; k += 9) add(mono, new THREE.BoxGeometry(35, 1.1, 19), neon(k % 4 ? '#ff2bb0' : '#c89aff', 1.8, { fog: .2 }), [0, k, 0]);
  add(mono, new THREE.PlaneGeometry(150, 380), glow('#ff2bb0', .4), [0, 180, -12]);
  add(mono, new THREE.PlaneGeometry(60, 16), screen(signTexture('RSA-896', '#ff7ad0'), { intensity: 1.2, fog: .1 }), [0, 286, 12]);

  // the lattice cathedral: a skewed crystal frame of light
  const lat = new THREE.Group(); lat.position.set(...LANDMARKS.lattice); group.add(lat);
  const nodes = [], edges = [];
  const P = (i, j, k) => [i * 46 + k * 14, j * 52 + k * 6, k * 40 - i * 8];
  for (let i = -3; i <= 3; i++) for (let k = -1; k <= 1; k++) {
    const top = 7 - Math.abs(i) * 1.4 - Math.abs(k);
    for (let j = 0; j <= top; j++) {
      nodes.push({ p: P(i, j, k), s: [4.2, 4.2, 4.2], c: j % 2 ? '#6affe0' : '#8a9aff' });
      for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0]]) {
        const t2 = 7 - Math.abs(i + di) * 1.4 - Math.abs(k + dk);
        if (i + di > 3 || k + dk > 1 || j + dj > t2 || (di && dj && (j + i) % 2)) continue;
        const a = new THREE.Vector3(...P(i, j, k)), b = new THREE.Vector3(...P(i + di, j + dj, k + dk));
        const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
        edges.push({ p: a.clone().add(b).multiplyScalar(.5).toArray(), s: [1.1, a.distanceTo(b), 1.1], r: [e.x, e.y, e.z], c: j % 2 ? '#2ac8c0' : '#5a6ae0' });
      }
    }
  }
  lat.add(instanced(new THREE.OctahedronGeometry(1, 1), neon('#ffffff', 1.7, { fog: .25 }), nodes));
  lat.add(instanced(BOX, neon('#ffffff', 1.05, { fog: .3 }), edges));
  add(lat, new THREE.PlaneGeometry(700, 620), glow('#19e0c8', .34), [0, 200, -80]);

  // moon and searchlights
  add(group, new THREE.CircleGeometry(62, 48), neon('#ffd8ee', 1.05, { fog: 0 }), [200, 330, -1500]);
  add(group, new THREE.PlaneGeometry(420, 420), glow('#ff8ac8', .45), [200, 330, -1505]);
  const beams = [];
  for (let i = 0; i < 7; i++) {
    const g2 = new THREE.PlaneGeometry(34, 620); g2.translate(0, 310, 0);
    const b = add(group, g2, glow(i % 2 ? '#6ac8ff' : '#ff6ac0', .12, { shape: 2 }), [r.range(-500, 500), -260, r.range(-800, -380)]);
    beams.push({ b, ph: r() * 9, base: r.range(-.4, .4) });
  }
  updates.push(t => beams.forEach(x => { x.b.rotation.z = x.base + Math.sin(t * .5 + x.ph) * .3; }));

  // two curved sky-rails with trains, and bridges
  for (const [yy, rad, cz, col, speed] of [[-96, 150, -150, '#19e6ff', .09], [-150, 250, -230, '#ff2bb0', -.06]]) {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (.06 + i * .11); return new THREE.Vector3(Math.cos(a) * rad * 1.8, yy + Math.sin(i * .8) * 6, cz + Math.sin(a) * rad * -.7 + 60); }));
    add(group, new THREE.TubeGeometry(curve, 120, 2.2, 6), toon('#201a66', { rim: .8 }));
    add(group, new THREE.TubeGeometry(curve, 120, .35, 5), neon(col, 1.6), [0, 2.6, 0]);
    const cars = [];
    for (let i = 0; i < 9; i++) cars.push({ p: [0, 0, 0], s: [1, 1, 1] });
    const train = instanced(new THREE.BoxGeometry(9, 4, 4), neon('#ffe8b0', 1.5), cars);
    group.add(train);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    updates.push(t => {
      for (let i = 0; i < 9; i++) {
        const u = (((t * speed + i * .021 + .4) % 1) + 1) % 1;
        curve.getPoint(u, v); v.y += 4.4;
        q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), curve.getTangent(u));
        train.setMatrixAt(i, m4.compose(v, q, s));
      }
      train.instanceMatrix.needsUpdate = true;
    });
  }
  const fly = traffic([
    [[-420, -70, -90], [420, -50, -190], 60, 42, '#ffd23c', 4], [[420, -90, -140], [-420, -100, -60], 55, 48, '#ff2bb0', 4],
    [[-600, 0, -420], [600, 30, -520], 80, 55, '#7ae8ff', 6], [[600, -40, -380], [-600, -20, -300], 70, 50, '#ff4a6a', 5],
    [[-90, -190, 120], [-40, -190, -600], 40, 60, '#fff0c0', 5], [[70, -200, -600], [40, -200, 120], 40, 60, '#ff2040', 5],
  ], 17);
  group.add(fly);
  updates.push(t => fly.userData.update(t));

  for (const [z, yy, c, d, hh, w] of [[-190, -190, '#3a4ae0', .55, 120, 700], [-420, -170, '#7a3ac0', .55, 180, 1300], [-640, -120, '#c04aa8', .5, 240, 1800]])
    group.add(haze({ color: c, w, h: hh, p: [0, yy, z], density: d, scale: 8, speed: .01, seed: z }));

  // public screens: dressed with adverts until the rumour takes them over
  const boards = [];
  if (screens) {
    const ads = [hoardingTex(3, 'TRUST'), hoardingTex(11, 'VAULT'), hoardingTex(21, 'LOCKED'), hoardingTex(41, 'SAFE')];
    const spots = [[-74, -92, -96, 30], [66, -80, -112, 34], [-18, -128, -150, 38], [112, -60, -60, 26], [-124, -66, -176, 34], [18, -92, -240, 40], [-60, -40, -330, 46], [96, -48, -300, 40],
      [-220, -80, -230, 52], [230, -60, -270, 50], [40, -20, -420, 56], [-120, -10, -470, 60], [300, -20, -430, 66], [-300, 0, -520, 70], [180, 20, -640, 70], [-30, 10, -690, 84]];
    spots.forEach(([x, yy, z, w], i) => {
      const g2 = new THREE.Group(); g2.position.set(x, yy, z); g2.lookAt(0, yy + 10, 120); group.add(g2);
      const mat = screen(ads[i % 4], { intensity: .95, scan: .14, fog: .35, seed: i * 3 });
      add(g2, new THREE.PlaneGeometry(w, w * .58), mat, [0, 0, .8]);
      add(g2, new THREE.BoxGeometry(w + 2.4, w * .58 + 2.4, 1.2), toon('#100a30'), [0, 0, 0]);
      add(g2, new THREE.BoxGeometry(w + 2.4, .7, 1), neon(i % 2 ? '#19e6ff' : '#ff2bb0', 1.7, { fog: .3 }), [0, -w * .29 - 1.8, .6]);
      add(g2, new THREE.BoxGeometry(2, 90, 2), toon('#0e0a2a'), [0, -w * .29 - 46, -1]);
      boards.push({ mat, dist: Math.hypot(x, z), base: ads[i % 4], w, group: g2 });
    });
    boards.sort((a, b) => b.dist - a.dist);
  }
  group.userData = { update: t => updates.forEach(u => u(t)), boards, sky };
  return group;
}
