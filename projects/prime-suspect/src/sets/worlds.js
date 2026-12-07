// The big places.
import * as THREE from 'three';
import { metropolis } from './metropolis.js';
import { instanced } from './city.js';
import { haze, traffic } from './kit.js';
import { facadeMat } from './facade.js';
import { sheet } from './falls.js';
import { canvasTex, signTexture } from './art.js';
import { custom, glow, neon, screen, skyMat, toon } from '../gfx/materials.js';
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

// ---------------------------------------------------------------- the night city (one geography for the whole film)
// The spire we stand on is at the origin (its tip at y = 0). Far left stands RSA-2048, far right the
// lattice cathedral, between them the RSA-896 monolith. Screens can all be flipped at once.
// The great cut in the middle of the city: the same Data Falls we later fly down.
export const CHASM = { w: 52, z0: -545, z1: -42 };
function chasm(group, updates) {
  const r = rng(909);
  const { w, z0, z1 } = CHASM;
  // streets at the foot of the city, split down the middle
  const streets = custom(/* glsl */`
    void main() {
      vec2 q = vW.xz;
      vec2 g = abs(fract(q / 38.0 + .5) - .5) * 38.0;
      float road = 1.0 - smoothstep(2.2, 3.0, min(g.x, g.y));
      float line = 1.0 - smoothstep(.25, .6, min(g.x, g.y));
      vec3 c = mix(vec3(.035, .03, .13), vec3(.09, .08, .26), road);
      float flow = step(.55, vnoise(vec2((q.x + q.y) * .09 - uTime * 3.0, floor((q.x - q.y) / 38.0))));
      c += line * mix(vec3(.9, .55, .25), vec3(.2, .75, 1.0), step(g.x, g.y)) * (.35 + flow);
      float edge = smoothstep(%EDGE%, 0.0, abs(abs(q.x) - %W%)) * step(q.y, %Z1%) * step(%Z0%, q.y);
      c += vec3(1.2, .72, .45) * edge;
      oColor = vec4(fogged(c, vW, .85), 0.0);
      writeND(vW, vec3(0.0, 1.0, 0.0));
    }`.replace('%EDGE%', '7.0').replace('%W%', w.toFixed(1)).replace('%Z1%', z1.toFixed(1)).replace('%Z0%', z0.toFixed(1)), {});
  const slab = (x0, x1, a, b) => add(group, new THREE.PlaneGeometry(x1 - x0, b - a), streets, [(x0 + x1) / 2, -260, (a + b) / 2], [-Math.PI / 2, 0, 0]);
  slab(-900, -w, -1300, 340); slab(w, 900, -1300, 340); slab(-w, w, -1300, z0); slab(-w, w, z1, 340);
  // walls going down into it
  const blocks = [], strips = [];
  const place = (x, z, sx, sz) => {
    for (let y = -520; y < -262;) {
      const h = Math.min(-261 - y, r.range(18, 44));
      const j = r.range(0, 7);
      blocks.push({ p: [x + Math.sign(x) * j * (sx > sz ? 1 : 0), y + h / 2, z], s: [sx, h, sz], info: [r() * 99, r.pick([0, 1, 2, 5, 7]), r.int(0, 3), 0] });
      y += h;
      if (r() < .45) strips.push({ p: [x - Math.sign(x) * (sx / 2 - j * 0 + .4), y, z], s: [.5, .6, sz * .9], c: r.pick(['#19e6ff', '#ff2bb0', '#ffc860']) });
    }
  };
  for (const side of [-1, 1]) for (let z = z0; z < z1; z += 26) place(side * (w + 20), z + 13, 40, 25);
  for (let x = -w; x < w; x += 26) { place(x + 13, z0 - 20, 25, 40); place(x + 13, z1 + 20, 25, 40); }
  group.add(instanced(new THREE.BoxGeometry(1, 1, 1), facadeMat({ light: '#2a3a90', dark: '#10164a', line: '#04061e', windows: ['#ffb450', '#2ad0e8', '#e03a9c', '#ffd890'], lit: .42, boost: 1, tile: 17, farWin: .4 }), blocks, true));
  group.add(instanced(new THREE.BoxGeometry(1, 1, 1), neon('#ffffff', 1.7, { fog: .4 }), strips));
  // light pouring over the lip
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1;
    const z = z0 + 30 + (i / 18) * (z1 - z0 - 60) + r.range(-8, 8);
    const wd = r.range(10, 22);
    group.add(sheet([side * (w - 1.5), -261, z], [side * .25, 0, 1], [-side, 0, .1], wd, r.range(130, 230), r.range(5, 11), { deep: i % 5 === 2 ? '#0c78c0' : '#c8641c', hot: i % 5 === 2 ? '#b8fff4' : '#ffe9a8', speed: r.range(34, 52), seed: i * 3.1, int: 1.05 }).mesh);
  }
  const pool = custom(/* glsl */`
    void main() {
      vec2 q = vW.xz * .018;
      vec2 s = q + vec2(vnoise(q * 1.3 + uTime * .12), vnoise(q * 1.7 - uTime * .1)) * 2.6;
      float n = vnoise(s * 2.0) * .6 + vnoise(s * 5.0) * .3 + vnoise(s * 11.0) * .1;
      vec3 c = mix(vec3(.3, .06, .42), vec3(1.0, .36, .55), smoothstep(.3, .62, n));
      c = mix(c, vec3(1.35, .95, .5), smoothstep(.62, .8, n));
      oColor = vec4(fogged(c, vW, .2), 0.0);
      writeND(vW, vec3(0.0, 1.0, 0.0));
    }`, {});
  add(group, new THREE.PlaneGeometry(w * 2, z1 - z0), pool, [0, -500, (z0 + z1) / 2], [-Math.PI / 2, 0, 0]);
  group.add(haze({ color: '#ffb078', w: w * 2.2, h: 130, p: [0, -400, -200], density: .5, scale: 3, speed: .03, seed: 4 }));
  group.add(haze({ color: '#c060c0', w: w * 2.2, h: 150, p: [0, -380, -420], density: .5, scale: 3, speed: .03, seed: 8 }));
  // a curtain of warm air standing over the whole cut
  for (const [z, k] of [[-120, .2], [-250, .18], [-390, .16]]) add(group, new THREE.PlaneGeometry(w * 3, 210), glow('#ffa468', k), [0, -255, z]);
}

export const LANDMARKS = { colossus: [-430, -260, -900], mono: [150, -260, -520], lattice: [470, -140, -820], beacon: [-170, -260, -330] };

// The first lock: RSA-896, seen from across the city and from above the clouds (origin at its foot).
export function mono896() {
  const mono = new THREE.Group();
  add(mono, new THREE.BoxGeometry(34, 330, 18), toon('#34106c', { rim: .6, emissive: '#180638', fog: .4 }), [0, 165, 0]);
  for (let k = 20; k < 330; k += 9) add(mono, new THREE.BoxGeometry(35, 1.1, 19), neon(k % 4 ? '#ff2bb0' : '#c89aff', 1.8, { fog: .2 }), [0, k, 0]);
  add(mono, new THREE.PlaneGeometry(150, 380), glow('#ff2bb0', .4), [0, 180, -12]);
  add(mono, new THREE.PlaneGeometry(60, 16), screen(signTexture('RSA-896', '#ff7ad0'), { intensity: 1.2, fog: .1 }), [0, 286, 12]);
  return mono;
}

export function nightCity(o = {}) {
  const { screens = true } = o;
  const group = new THREE.Group();
  const r = rng(2026);
  const updates = [];
  const sky = skyDome(group, { top: '#07052c', mid: '#241468', low: '#a8348c', cloud: '#e0549c', stars: .85, clouds: .85 });
  const look = { light: '#3a3c9c', dark: '#12124a', line: '#070620', windows: ['#19e6ff', '#ff3ab0', '#ffc050', '#8ab0ff'], lit: .46, boost: 1.05 };
  const keepOut = (x, z) => {
    if (Math.hypot(x, z) < 26) return true;
    if (Math.abs(x) < CHASM.w + 16 && z < CHASM.z1 + 8 && z > CHASM.z0 - 8) return true;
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

  chasm(group, updates);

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
  const mono = mono896();
  mono.position.set(...LANDMARKS.mono); group.add(mono);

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
    const ads = [hoardingTex(3, ''), hoardingTex(11, 'VAULT'), hoardingTex(21, ''), hoardingTex(41, '')];
    const spots = [[-74, -92, -96, 30], [66, -80, -112, 34], [-96, -128, -150, 38], [112, -60, -60, 26], [-124, -66, -176, 34], [86, -92, -240, 40], [-60, -40, -330, 46], [96, -48, -300, 40],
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
