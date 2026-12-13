// Look-dev: the crews on a grass disc under the flat Ōkami sky. floor(t) selects a view:
//   0 (a) the 33 official marketplace avatars as bots, floating in the sheet's 6-column order (glance look)
//   1 (b) the dots art card replicated (Felipe, Todd, Alfred, Jojo stepping back to the right) + Iggy + Dottie
//   2 (c) fur close-ups at 1.5 m (Felipe, Iggy, Todd)
//   3 (d) bot expressions grid (all BOT_EYES) + a row of dot expressions
//   4 (e) poteto in the cardboard knockoff disguise next to the real Alfred
//   5 (f) gauges / grey-out / glow / sweat / zzz states
//   6 (g) a hop broken into phases (squash → stretch → apex → landing splat)
//   7 (h) Tibo (1.16 m) riding the Felipe mount
//   8 named bots (poteto, dr eggbot, sandcastle, with name tags) + the extra shapes + the roster, ~3 m
//   9 close-ups at 1.5 m: Alfred (eyes open), Jojo, Dottie
//  10 turn / look / blink / eye-morph tests on bots
//  11 the art card alone, framed like the official image (for the side-by-side)
import * as THREE from 'three';
import { Ink } from './ink.js';
import { loadChar } from './chars.js';
import * as P from './poses.js';
import { makeBot, makeDot, makeFelipeMount, makeCrew, hopPose, BOT_EYES, BOT_ROSTER } from './crew.js';

const SHEET = [
  ['arch', 'gray'], ['bean', 'green'], ['blob', 'blue'], ['blob', 'magenta'], ['capsule', 'teal'], ['capsule', 'orange'],
  ['cloud', 'green'], ['cloud', 'violet'], ['crystal', 'blue'], ['crystal', 'violet'], ['cylinder', 'magenta'], ['dome', 'blue'],
  ['dome', 'amber'], ['egg', 'orange'], ['egg', 'violet'], ['gem', 'magenta'], ['gem', 'violet'], ['hex', 'green'],
  ['hex', 'red'], ['leaf', 'blue'], ['leaf', 'green'], ['pebble', 'magenta'], ['pebble', 'orange'], ['shield', 'green'],
  ['shield', 'orange'], ['squircle', 'black'], ['squircle', 'violet'], ['tablet', 'teal'], ['tablet', 'violet'], ['teardrop', 'orange'],
  ['teardrop', 'red'], ['wedge', 'teal'], ['wedge', 'teal'],
];

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(220, 128), Ink(0x5e6d3a, { tex: 'leaf', texAmt: 0.25, texScale: 1.5, line: 0.0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.layers.set(2);
  scene.add(ground);
  const add = (m) => { scene.add(m.root); return m; };
  const X = (v) => v * 16;          // each view's set lives at x = 16·v

  // (a) the sheet grid
  const grid = SHEET.map(([s, c], i) => add(makeBot(s, i + 1, { color: c })));
  // (b) the art card + Iggy + Dottie
  const card = ['felipe', 'todd', 'alfred', 'jojo', 'iggy', 'dottie'].map((k, i) => add(makeDot(k, 10 + i)));
  // (c) fur close-ups
  const close = ['felipe', 'iggy', 'todd'].map((k, i) => add(makeDot(k, 20 + i)));
  // (d) expressions
  const exprBots = BOT_EYES.map((e, i) => add(makeBot(['blob', 'tablet', 'teardrop', 'squircle', 'cloud', 'wedge', 'egg', 'hex'][i % 8], 30 + i, { color: ['blue', 'teal', 'red', 'violet', 'green', 'teal', 'orange', 'red'][i % 8] })));
  const exprDots = ['felipe', 'alfred', 'todd', 'iggy', 'dottie', 'jojo'].map((k, i) => add(makeDot(k, 50 + i)));
  // (e) the knockoff
  const pot = add(makeCrew('bot:poteto', 60)), alf = add(makeDot('alfred', 61)), fel = add(makeDot('felipe', 62));
  // (f) states
  const states = [0, 1, 2, 3, 4, 5].map((i) => add(i % 2 ? makeDot(['todd', 'jojo', 'felipe'][i >> 1], 70 + i) : makeCrew(['bot:eggbot', 'bot:cloud:green', 'bot:hex:red'][i >> 1], 70 + i)));
  // (g) hop
  const hops = [0, 1, 2, 3, 4, 5, 6].map((i) => add(i < 4 ? makeCrew('bot:capsule:orange', 80 + i) : makeDot('iggy', 80 + i)));
  // (h) mount
  const mount = add(makeFelipeMount(90));
  const T = await loadChar('tibo');
  scene.add(T.root);
  // extras
  const named = ['bot:poteto', 'bot:eggbot', 'bot:sandcastle'].map((n, i) => add(makeCrew(n, 100 + i)));
  const extras = ['horseshoe', 'clover', 'heart', 'house', 'sparkle', 'star6', 'square', 'potato'].map((s, i) => add(makeBot(s, 110 + i)));
  const roster = BOT_ROSTER.slice(3).map((n, i) => add(makeCrew(n, 120 + i)));
  const holeTest = add(makeBot('blob', 130, { color: 'violet', eyeHole: 'through' }));
  const close2 = ['alfred', 'jojo', 'dottie'].map((k, i) => add(makeDot(k, 140 + i)));
  const motion = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => add(makeBot(i < 6 ? 'blob' : 'tablet', 150 + i, { color: i < 6 ? 'blue' : 'violet' })));
  const card4 = ['felipe', 'todd', 'alfred', 'jojo'].map((k, i) => add(makeDot(k, 170 + i)));
  window.__crew = { grid, card, close, exprBots, exprDots, states, hops, mount, named, extras, roster, close2, motion };

  const views = [
    { p: [X(0), 1.68, 14], t: [X(0), 1.68, 0], fov: 12.5 },
    { p: [X(1) + 0.3, 0.2, 3.7], t: [X(1) + 0.3, 0.19, 0], fov: 19 },
    { p: [X(2), 0.2, 1.5], t: [X(2), 0.17, 0], fov: 30 },
    { p: [X(3), 1.3, 4.1], t: [X(3), 0.62, 0], fov: 30 },
    { p: [X(4) + 0.2, 0.3, 1.45], t: [X(4), 0.17, 0], fov: 30 },
    { p: [X(5), 0.75, 2.6], t: [X(5), 0.3, 0], fov: 30 },
    { p: [X(6), 0.42, 2.9], t: [X(6), 0.22, 0], fov: 30 },
    { p: [X(7) + 2.9, 1.5, 2.0], t: [X(7), 0.95, 0], fov: 30 },
    { p: [X(8) + 0.4, 1.25, 4.2], t: [X(8), 0.18, 0.2], fov: 32 },
    { p: [X(9), 0.2, 1.5], t: [X(9), 0.17, 0], fov: 30 },
    { p: [X(10), 0.55, 3.3], t: [X(10), 0.42, 0], fov: 30 },
    { p: [X(11), 0.17, 3.2], t: [X(11), 0.2, 0], fov: 15 },
  ];

  return {
    DUR: views.length, FPS: 30,
    frame(t) {
      const v = Math.min(Math.floor(t), views.length - 1), tt = 1.0;
      const glance = { look: [0.7, 0.45], t: tt };
      // (a) 6 columns, floating rows
      grid.forEach((m, i) => { const r = Math.floor(i / 6), c = i % 6; m.pose({ ...glance, pos: [X(0) - 1.25 + c * 0.5, 0, 0], lift: 2.7 - r * 0.47, shadow: 0 }); });
      // (b) the art card's staircase, continued by Iggy and Dottie
      const bx = [-0.39, -0.09, 0.165, 0.43, 0.74, 1.08], bz = [0.12, 0.02, -0.06, -0.14, -0.2, -0.26], by = [0.08, 0.0, -0.06, -0.12, -0.18, -0.24];
      card.forEach((m, i) => m.pose({ t: tt, pos: [X(1) + bx[i], 0, bz[i]], yaw: by[i] }));
      card4.forEach((m, i) => m.pose({ t: tt, pos: [X(11) + bx[i], 0, bz[i]], yaw: by[i] }));
      // (c)
      close.forEach((m, i) => m.pose({ t: tt, pos: [X(2) - 0.36 + i * 0.36, 0, 0], yaw: [0.35, 0, -0.35][i] }));
      // (d) bots: 16 expressions in a 6-column floating grid; dots below on the ground
      exprBots.forEach((m, i) => { const r = Math.floor(i / 6), c = i % 6; m.pose({ t: tt, eye: BOT_EYES[i], pos: [X(3) - 1.15 + c * 0.46, 0, 0], lift: 1.25 - r * 0.42, shadow: 0, look: [0, 0] }); });
      const de = [['happy'], ['open', [-0.4, 0.6]], ['sleepy'], ['open'], ['happy'], ['normal']];
      exprDots.forEach((m, i) => m.pose({ t: tt, pos: [X(3) - 1.15 + i * 0.46, 0, 0.6], eye: de[i][0], look: de[i][1], shades: i === 5 ? 0 : 1 }));
      // (e)
      pot.pose({ t: tt, pos: [X(4) - 0.2, 0, 0], disguise: 1, eye: 'happy', yaw: 0.2, roll: -0.06 });
      alf.pose({ t: tt, pos: [X(4) + 0.2, 0, -0.02], yaw: -0.25, eye: 'open', look: [-0.6, 0.3] });
      fel.pose({ t: tt, pos: [X(4) + 0.05, 0, -0.6], yaw: 0.0, eye: 'wide', look: [-0.3, 0] });
      // (f) gauges / states
      const st = [
        { gauge: 1, gaugeVis: 1, eye: 'happy' }, { gauge: 0.55, gaugeVis: 1 },
        { gauge: 0.12, gaugeVis: 1, eye: 'worried', sweat: 1, shake: 1 }, { gauge: 0, gaugeVis: 1, grey: 1, eye: 'sleepy', zzz: 1, squash: 0.86 },
        { gauge: 1, gaugeVis: 1, glow: 1, eye: 'celebrate' }, { gauge: 1, gaugeVis: 1, glow: 1, eye: 'happy' },
      ];
      states.forEach((m, i) => m.pose({ t: tt, pos: [X(5) - 1.0 + i * 0.4, 0, 0], ...st[i] }));
      // (g) a hop broken into phases (bots), and dots bouncing
      const us = [0.08, 0.2, 0.5, 0.9, 0.12, 0.35, 0.93];
      hops.forEach((m, i) => m.pose({ t: tt, pos: [X(6) - 0.9 + i * 0.3, 0, 0], ...hopPose(us[i], 0.16), eye: us[i] > 0.85 ? 'squeeze' : us[i] < 0.16 ? 'normal' : 'happy', lean: i === 2 ? 0.12 : 0 }));
      // (h) Tibo on the mount
      mount.pose({ t: tt, pos: [X(7), 0, 0], yaw: 0.35, eye: 'normal' });
      mount.root.updateMatrixWorld(true);
      const seat = mount.seat.getWorldPosition(new THREE.Vector3());
      const tp = P.stand({ eye: 'smile', mouth: 'grin' });
      tp.pos = [seat.x, seat.y, seat.z]; tp.yaw = 0.35;
      T.pose(tp);
      // extras
      named.forEach((m, i) => m.pose({ ...glance, look: [0.2, 0.2], pos: [X(8) - 0.9 + i * 0.45, 0, 0.9], tag: 1 }));
      extras.forEach((m, i) => m.pose({ t: tt, pos: [X(8) - 1.55 + i * 0.44, 0, 0.25], look: [(i % 3 - 1) * 0.5, 0.1] }));
      roster.forEach((m, i) => m.pose({ t: tt, pos: [X(8) - 1.6 + i * 0.4, 0, -0.45], turn: (i % 3 - 1) * 0.6, look: [(i % 3 - 1) * 0.6, 0] }));
      holeTest.pose({ ...glance, pos: [X(8) + 0.55, 0, 0.9] });
      close2.forEach((m, i) => m.pose({ t: tt, pos: [X(9) - 0.38 + i * 0.38, 0, 0], yaw: [0.3, 0, -0.3][i], eye: i === 0 ? 'open' : undefined, look: i === 0 ? [-0.5, 0.45] : undefined }));
      const mp = [
        { turn: -1, look: [-0.7, 0.3] }, { turn: -0.5, look: [-0.3, 0] }, { turn: 0 }, { turn: 0.5, look: [0.3, 0] }, { turn: 1, look: [0.7, 0.3] }, { look: [0, -1] },
        { eye: 'normal', eyeTo: 'happy', eyeK: 0.5 }, { eye: 'normal', eyeTo: 'squeeze', eyeK: 0.5 }, { eye: 'wide', eyeTo: 'closed', eyeK: 0.5 }, { blink: 0.5 }, { blink: 1 }, { eye: 'angry', look: [0.5, 0.2], turn: 0.4 },
      ];
      motion.forEach((m, i) => m.pose({ t: tt, pos: [X(10) - 1.1 + (i % 6) * 0.44, 0, 0], lift: i < 6 ? 0.45 : 0, shadow: i < 6 ? 0 : 1, ...mp[i] }));
      const c = views[v];
      return { cam: c, sun: { dir: [0.5, 0.9, 0.7], target: [c.t[0], 0.3, 0], half: 4, dist: 20 }, fx: { hazeDen: 0.0 } };
    },
  };
}
