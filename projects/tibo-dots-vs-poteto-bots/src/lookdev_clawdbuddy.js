// Look-dev: little Clawd (crew scale) beside Lauren and two of her bots on a grass disc under the flat Ōkami sky.
//   0 front three-shot · 1 3/4 · 2 Clawd close (waving, happy) · 3 arms up + a supercharged bot (clay aura)
import * as THREE from 'three';
import { Ink } from './ink.js';
import { loadChar } from './chars.js';
import * as P from './poses.js';
import { makeClawd } from './clawd.js';
import { makeCrew } from './crew.js';

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 64), Ink(0x5e6d3a, { tex: 'leaf', texAmt: 0.25, texScale: 1.5, line: 0.0 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.layers.set(2);
  scene.add(ground);
  const L = await loadChar('lauren');
  scene.add(L.root);
  const C = makeClawd(0.034);
  scene.add(C.root);
  const b1 = makeCrew('bot:poteto', 3), b2 = makeCrew('bot:blob:blue', 5);
  scene.add(b1.root, b2.root);
  const views = [
    { p: [0, 0.6, 2.6], t: [0, 0.35, 0], fov: 32 },
    { p: [1.7, 0.75, 2.0], t: [0, 0.3, 0], fov: 32 },
    { p: [0.25, 0.3, 0.95], t: [0.25, 0.16, 0], fov: 30 },
    { p: [0.4, 0.55, 1.9], t: [0.1, 0.25, 0], fov: 34 },
  ];
  return {
    DUR: 4, FPS: 30,
    frame(t) {
      const v = Math.floor(t);
      const lp = P.sitGround({ eye: 'happy', mouth: 'smile', blush: 1, look: [0.6, -0.6] }, 6);
      lp.pos = [-0.45, 0, -0.1];
      L.pose(lp);
      const up = v === 3 ? 1 : 0;
      const A = globalThis.__arm ?? [0.9, 0.0, 0.3];
      C.pose({ pos: [0.25, 0, 0.15], yaw: -0.25, eye: v >= 2 ? 'happy' : 'normal', cL: up ? A : [0.0, 0.0, 0.1], cR: v === 2 || up ? A : [0.0, 0.0, 0.1] });
      b1.pose({ pos: [0.75, 0, -0.35], yaw: -0.3, eye: v === 3 ? 'determined' : 'closed', glow: up, aura: up, auraCol: [0.85, 0.47, 0.34], glowCol: 0xe8875f, t });
      b2.pose({ pos: [-1.0, 0, -0.45], yaw: 0.3, eye: v === 3 ? 'determined' : 'closed', glow: up, aura: up, auraCol: [0.85, 0.47, 0.34], glowCol: 0xe8875f, t });
      return {
        cam: views[Math.min(v, views.length - 1)],
        sun: { dir: [0.5, 0.9, 0.7], target: [0, 0.3, 0], half: 3, dist: 20 },
        fx: { hazeDen: 0.0 },
      };
    },
  };
}
