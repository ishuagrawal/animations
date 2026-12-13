// Look-dev for src/toon.js (the cartoon-effects kit) on a grass disc under the flat Ōkami sky.
// floor(t) selects a view; frac(t) scrubs that view's little timeline:
//   0 the brawl at its peak, close: poteto (in the cardboard disguise) and Alfred tumbling inside
//   1 the same brawl from ~6.5 m (readability)        2 a dog-pile over three bots
//   3 an impact at a bot-vs-dot collision + dust       4 speed lines behind a flying chibi (Lauren)
//   5 emotes I (surprise question anger sweat heart note zzz)
//   6 emotes II (sparkle gloom steam shock laugh dizzy)
//   7 the lightning stare-down between a bot's and a dot's eyes
//   8 gallery: impact gold/cyan/red, flashes, a skid of dust     9 the brawl from a high angle
//   10–13 the brawl over its life (start → peak → clearing → reveal), for `render.mjs strip 10 13 …`
import * as THREE from 'three';
import { Ink } from './ink.js';
import { loadChar } from './chars.js';
import * as P from './poses.js';
import { makeCrew } from './crew.js';
import { buildToon } from './toon.js';
import { clamp, smooth, lerp } from './kit.js';

const X = (v) => v * 20;

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(260, 128), Ink(0x5e6d3a, { tex: 'leaf', texAmt: 0.25, texScale: 1.5, line: 0.0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.layers.set(2);
  scene.add(ground);
  const add = (n, s) => { const m = makeCrew(n, s); scene.add(m.root); return m; };
  const T = buildToon(scene);
  window.__toon = T;

  // the brawl cast, one pair per brawl view
  const pairs = [0, 1, 9, 10].map((v, i) => ({ v, pot: add('bot:poteto', 1 + i * 10), alf: add('alfred', 11 + i * 10) }));
  const pileBots = ['bot:blob:blue', 'bot:hex:red', 'bot:cloud:violet'].map((n, i) => add(n, 40 + i));
  const hitBot = add('bot:capsule:orange', 50), hitDot = add('todd', 51);
  const EM1 = ['surprise', 'question', 'anger', 'sweat', 'heart', 'note', 'zzz'];
  const EM2 = ['sparkle', 'gloom', 'steam', 'shock', 'laugh', 'dizzy'];
  const em1 = EM1.map((k, i) => add(i % 2 ? ['felipe', 'iggy', 'jojo'][i % 3] : ['bot:eggbot', 'bot:wedge:teal', 'bot:blob:blue', 'bot:sandcastle'][(i / 2) | 0], 60 + i));
  const em2 = EM2.map((k, i) => add(i % 2 ? ['dottie', 'todd', 'alfred'][i % 3] : ['bot:gem:magenta', 'bot:poteto', 'bot:squircle:violet'][(i / 2) | 0], 70 + i));
  const ltBot = add('bot:eggbot', 80), ltDot = add('felipe', 81);
  const L = await loadChar('lauren');
  scene.add(L.root);

  const HITS = [0.42, 0.78, 1.12, 1.38, 1.7, 2.0];
  const BITS = ['beret', 'glasses', 'bowtie', 'cardboard', 'star', 'cardboard', 'sock'];
  // the knockoff fight over its life: age 0 → 3.0 (k in 0–0.25, out 2.2–2.9)
  function brawlAt(age, x, list, pair, o = {}) {
    const dur = 3.0;
    const k = smooth(0, 0.22, age) * (1 - smooth(2.2, 2.85, age));
    const c = [x + (o.rollX ?? 0.25) * Math.min(age, 2.3), 0, 0];
    list.push({ type: 'brawl', c, r: 0.7, age, dur, k, hits: HITS, seed: o.seed ?? 3, roll: [o.rollX ?? 0.25, 0], bits: BITS });
    // the two inside, tumbling — then the reveal: poteto flattened & dizzy, Alfred standing proud
    const C = [c[0], 0, c[2]];
    const tum = smooth(0.1, 0.3, age) * (1 - smooth(2.3, 2.65, age));
    const rev = smooth(2.35, 2.75, age);
    const tumble = (m, ph, sx) => ({
      pos: [C[0] + 0.3 * Math.sin(age * 6.3 + ph) * tum + sx * lerp(0.12, 0.28, rev), 0, C[2] + (0.08 + 0.16 * Math.cos(age * 5.1 + ph)) * tum],
      lift: (0.16 + 0.26 * Math.abs(Math.sin(age * 7 + ph))) * tum,
      roll: (age * 7.5 + ph) * tum, pitch: (age * 5.2 + ph * 2) * tum, yaw: (age * 3 + ph) * tum + (1 - tum) * -sx * 0.4,
    });
    const a = tumble(pair.pot, 0, -1), b = tumble(pair.alf, 2.1, 1);
    pair.pot.pose({ t: age, ...a, eye: rev > 0.5 ? 'closed' : 'squeeze', squash: lerp(1 + 0.12 * Math.sin(age * 13), 0.42, rev), disguise: age < 0.8 ? 1 : 0, roll: a.roll + rev * 0.25, shadow: 1 });
    pair.alf.pose({ t: age, ...b, eye: rev > 0.5 ? 'happy' : 'squeeze', squash: 1 + 0.1 * Math.sin(age * 11 + 1) * tum, shadow: 1 });
    if (rev > 0.3) {
      list.push({ type: 'emote', c: [C[0] - 0.28, 0.17, 0], kind: 'dizzy', age: age - 2.45, size: 0.2, seed: 5 });
      list.push({ type: 'emote', c: [C[0] + 0.28, 0.36, 0], kind: 'sparkle', age: age - 2.55, size: 0.2, seed: 6 });
    }
    return c;
  }

  const views = [
    { p: [X(0) + 0.3, 0.85, 3.3], t: [X(0) + 0.3, 0.5, 0], fov: 30 },
    { p: [X(1) + 2.2, 1.7, 6.2], t: [X(1) + 0.3, 0.45, 0], fov: 35 },
    { p: [X(2), 0.95, 3.0], t: [X(2), 0.35, 0], fov: 30 },
    { p: [X(3) + 0.15, 0.42, 1.8], t: [X(3), 0.2, 0], fov: 30 },
    { p: [X(4) - 0.6, 1.25, 4.4], t: [X(4) - 0.6, 1.0, 0], fov: 35 },
    { p: [X(5), 0.62, 3.9], t: [X(5), 0.42, 0], fov: 30 },
    { p: [X(6), 0.62, 3.6], t: [X(6), 0.42, 0], fov: 30 },
    { p: [X(7), 0.45, 2.1], t: [X(7), 0.25, 0], fov: 30 },
    { p: [X(8), 0.6, 3.6], t: [X(8), 0.35, 0], fov: 30 },
    { p: [X(9) + 2.2, 3.0, 2.8], t: [X(9) + 0.3, 0.35, 0], fov: 30 },
    { p: [X(10) + 0.3, 0.85, 3.3], t: [X(10) + 0.3, 0.5, 0], fov: 30 },
  ];

  return {
    DUR: 14, FPS: 30,
    frame(t) {
      const v = Math.min(Math.floor(t), 10), u = t - Math.floor(t);
      const list = [];
      // brawls (views 0, 1, 9 frozen at good moments; 10+ the life strip)
      pairs.forEach((pr) => {
        const age = pr.v === 0 ? 1.08 + u * 0.12 : pr.v === 1 ? 1.4 + u * 0.1 : pr.v === 9 ? 1.2 + u * 0.1 : clamp(t - 10, 0, 3.99);
        brawlAt(age, X(pr.v), list, pr, { seed: 3 + pr.v });
      });
      // the dog-pile over three bots
      const pa = 1.0 + u * 0.4;
      list.push({ type: 'pile', c: [X(2), 0, 0], r: 0.62, age: pa, dur: 3, k: 1, hits: [0.5, 1.05, 1.3], seed: 8, roll: [0, 0], bits: ['card', 'star', 'scrap'] });
      pileBots.forEach((m, i) => m.pose({ t: pa, pos: [X(2) - 0.3 + i * 0.3, 0, 0.05 + 0.1 * (i % 2)], lift: 0.05 + 0.05 * Math.abs(Math.sin(pa * 9 + i)), roll: Math.sin(pa * 8 + i * 2) * 0.6, pitch: Math.sin(pa * 6 + i) * 0.4, eye: ['squeeze', 'scared', 'wide'][i], squash: 0.85 + 0.1 * Math.sin(pa * 12 + i) }));
      // bot vs dot collision
      const ia = 0.07 + u * 0.06;
      hitBot.pose({ t: 1, pos: [X(3) - 0.2, 0, 0], yaw: 1.2, lean: [0, 0.18], squash: 0.82, eye: 'squeeze' });
      hitDot.pose({ t: 1, pos: [X(3) + 0.2, 0, 0], yaw: -1.2, lean: [0, 0.18], squash: 0.84, eye: 'squeeze' });
      list.push({ type: 'impact', c: [X(3), 0.2, 0.02], age: ia, size: 0.42, seed: 4 });
      list.push({ type: 'dust', c: [X(3) - 0.18, 0, 0.05], age: 0.25 + u * 0.1, size: 0.22, dir: [-1, 0.2], seed: 1 });
      list.push({ type: 'dust', c: [X(3) + 0.18, 0, 0.05], age: 0.25 + u * 0.1, size: 0.22, dir: [1, 0.2], seed: 2 });
      // a flying chibi with speed lines
      const lp = P.fly(1, { eye: 'determined', mouth: 'grit' });
      lp.pos = [X(4) - 0.2, 0.75, 0]; lp.yaw = Math.PI / 2;
      L.pose(lp); L.root.rotation.set(1.15, Math.PI / 2, 0, 'YXZ');
      list.push({ type: 'speed', from: [X(4) - 2.7, 0.92, 0], to: [X(4) - 0.15, 0.92, 0], age: 0.3 + u * 0.1, k: 1, width: 0.6, n: 9, seed: 2 });
      list.push({ type: 'dust', c: [X(4) - 1.9, 0, 0.1], age: 0.3 + u * 0.1, size: 0.3, dir: [-1, 0], seed: 4 });
      // emotes
      const ea = 0.7 + u * 0.4;
      em1.forEach((m, i) => { m.pose({ t: ea, pos: [X(5) - 1.5 + i * 0.5, 0, 0], eye: ['surprised', 'wide', 'angry', 'worried', 'happy', 'happy', 'sleepy'][i] }); list.push({ type: 'emote', c: [X(5) - 1.5 + i * 0.5, m.H + 0.01, 0], kind: EM1[i], age: ea, size: 0.2, seed: i }); });
      em2.forEach((m, i) => { m.pose({ t: ea, pos: [X(6) - 1.25 + i * 0.5, 0, 0], eye: ['celebrate', 'sad', 'angry', 'scared', 'laughing', 'closed'][i] }); list.push({ type: 'emote', c: [X(6) - 1.25 + i * 0.5, m.H + 0.01, 0], kind: EM2[i], age: ea, size: 0.2, seed: 10 + i }); });
      // the stare-down
      ltBot.pose({ t: 1, pos: [X(7) - 0.5, 0, 0], yaw: Math.PI / 2 - 0.35, eye: 'angry', lean: [0, 0.08] });
      ltDot.pose({ t: 1, pos: [X(7) + 0.5, 0, 0], yaw: -Math.PI / 2 + 0.35, eye: 'squeeze', lean: [0, 0.08] });
      const eyeOf = (m, dir) => [m.root.position.x + dir * (m.depth ?? 0.08) * 0.9, (m.H ?? 0.3) * 0.56, 0.06];
      list.push({ type: 'lightning', a: eyeOf(ltBot, 1), b: eyeOf(ltDot, -1), age: 0.5 + u * 0.3, k: 1, seed: 9 });
      // gallery
      list.push({ type: 'impact', c: [X(8) - 1.3, 0.35, 0], age: 0.06 + u * 0.05, size: 0.4, color: 'gold', seed: 2 });
      list.push({ type: 'impact', c: [X(8) - 0.45, 0.35, 0], age: 0.12 + u * 0.05, size: 0.4, color: 'cyan', seed: 5 });
      list.push({ type: 'impact', c: [X(8) + 0.4, 0.35, 0], age: 0.2 + u * 0.05, size: 0.4, color: 'red', seed: 6 });
      list.push({ type: 'flash', c: [X(8) + 1.15, 0.45, 0], age: 0.06 + u * 0.05, size: 0.35, color: 'white' });
      list.push({ type: 'flash', c: [X(8) + 1.55, 0.25, 0], age: 0.1 + u * 0.05, size: 0.3, color: 'gold' });
      list.push({ type: 'flash', c: [X(8) + 1.5, 0.65, 0], age: 0.04 + u * 0.05, size: 0.25, color: 'cyan' });
      list.push({ type: 'dust', c: [X(8) - 0.5, 0, 0.5], age: 0.2 + u * 0.2, size: 0.35, dir: [1, 0], seed: 7 });
      T.update(t, list);
      const c = views[v];
      return { cam: c, sun: { dir: [0.5, 0.9, 0.7], target: [c.t[0], 0.3, 0], half: 4, dist: 20 }, fx: { hazeDen: 0.0 } };
    },
  };
}
