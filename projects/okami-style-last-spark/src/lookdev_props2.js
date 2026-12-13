// Look-dev: the Temu parcel (temu.js) and the OpenClaw cameo (openclaw.js) on a grass disc under the flat sky.
// floor(t) selects a view:
//   0 the box, front 3/4, closed, Felipe + Todd beside it for scale     1 top view: tape + logo
//   2 opening (flaps 0.6, tape 1, burst 0.5) with packing peanuts mid-air
//   3 wide open + the torn scrap + settled peanuts                      4 OpenClaw front
//   5 OpenClaw 3/4 from its right, waving (happy)       6 OpenClaw with two Grok bots and two dots    7 OpenClaw sad + grey 0.5
//   8 shipping-label close-up           9 tape peel stages (curl 0.3, curl 0.75, pulled 0.5)
//  10 the burst in phases (0.06 / 0.15 / 0.29 / 1)   11 OpenClaw expressions + claw opens
//  12 OpenClaw side / back / 3/4 back  13 scrap close-up   14 box back 3/4 (back + left side print)
import * as THREE from 'three';
import { Ink } from './ink.js';
import { makeCrew } from './crew.js';
import { temuBox, cardboardScrap, packingPeanuts } from './temu.js';
import { makeOpenClaw } from './openclaw.js';

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(300, 128), Ink(0x5e6d3a, { tex: 'leaf', texAmt: 0.25, texScale: 1.5, line: 0.0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.layers.set(2);
  scene.add(ground);
  const X = (v) => v * 16;
  const put = (o, x, y = 0, z = 0, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); return o; };
  const add = (m) => { scene.add(m.root); return m; };

  // boxes
  const box0 = put(temuBox(), X(0), 0, 0, 0);
  const box1 = put(temuBox(), X(1), 0, 0, 0);
  const box2 = put(temuBox(), X(2), 0, 0, 0);
  const box3 = put(temuBox(), X(3), 0, 0, 0);
  const tapeBoxes = [-1.25, 0, 1.25].map((dx) => put(temuBox(), X(9) + dx, 0, 0, 0));
  const burstBoxes = [-1.65, -0.55, 0.55, 1.65].map((dx) => put(temuBox(), X(10) + dx, 0, 0, 0));
  const box14 = put(temuBox(), X(14), 0, 0, 0);
  const scrap = put(cardboardScrap(), X(3) + 0.78, 0.13, 0.55, -0.35);
  scrap.rotation.x = -1.05;
  const scrap13 = put(cardboardScrap({ seed: 2 }), X(13), 0.18, 0, 0);
  const pea2 = packingPeanuts(60); scene.add(pea2.root);
  const pea3 = packingPeanuts(60); scene.add(pea3.root);
  // crew for scale
  const fel0 = add(makeCrew('felipe', 3)), tod0 = add(makeCrew('todd', 4));
  // OpenClaw
  const oc4 = add(makeOpenClaw(1)), oc5 = add(makeOpenClaw(2)), oc6 = add(makeOpenClaw(3)), oc7 = add(makeOpenClaw(4));
  const lineup = [add(makeCrew('bot:poteto', 11)), add(makeCrew('felipe', 12)), oc6, add(makeCrew('bot:blob:blue', 13)), add(makeCrew('todd', 14))];
  const expr = [0, 1, 2, 3, 4, 5].map((i) => add(makeOpenClaw(20 + i)));
  const turn = [0, 1, 2].map((i) => add(makeOpenClaw(30 + i)));
  window.__props2 = { box0, box2, oc4 };

  const views = [
    { p: [X(0) + 1.75, 1.05, 2.55], t: [X(0) + 0.05, 0.3, 0], fov: 30 },
    { p: [X(1), 2.35, 0.85], t: [X(1), 0.45, 0.02], fov: 32 },
    { p: [X(2) + 1.7, 1.25, 3.3], t: [X(2), 0.78, 0], fov: 38 },
    { p: [X(3) + 1.35, 1.6, 2.3], t: [X(3) + 0.1, 0.3, 0.15], fov: 34 },
    { p: [X(4), 0.2, 1.25], t: [X(4), 0.18, 0], fov: 30 },
    { p: [X(5) - 0.7, 0.34, 1.05], t: [X(5), 0.2, 0], fov: 30 },
    { p: [X(6), 0.55, 2.5], t: [X(6), 0.2, 0], fov: 30 },
    { p: [X(7) + 0.35, 0.24, 1.2], t: [X(7), 0.18, 0], fov: 30 },
    { p: [X(0) + 0.3, 0.36, 1.0], t: [X(0) + 0.28, 0.34, 0.31], fov: 30 },
    { p: [X(9) + 0.3, 1.45, 2.4], t: [X(9) + 0.1, 0.5, 0], fov: 40 },
    { p: [X(10), 1.45, 4.5], t: [X(10), 0.42, 0], fov: 34 },
    { p: [X(11), 0.42, 2.6], t: [X(11), 0.19, 0], fov: 32 },
    { p: [X(12), 0.3, 1.6], t: [X(12), 0.19, 0], fov: 30 },
    { p: [X(13) + 0.1, 0.26, 0.62], t: [X(13), 0.18, 0], fov: 30 },
    { p: [X(14) - 1.7, 1.1, -2.3], t: [X(14), 0.3, 0], fov: 30 },
  ];

  return {
    DUR: views.length, FPS: 30,
    frame(t) {
      const v = Math.min(Math.floor(t), views.length - 1), tt = 1.0 + (t - Math.floor(t)) * 0.0;
      box0.userData.set({});
      box1.userData.set({});
      box2.userData.set({ flaps: 0.6, tape: 1, burst: 0.5 });
      box3.userData.set({ flaps: 1, tape: 1 });
      box14.userData.set({});
      tapeBoxes[0].userData.set({ tape: 0.3 });
      tapeBoxes[1].userData.set({ tape: 0.75 });
      tapeBoxes[2].userData.set({ tape: 0.5, tapePull: [-0.25, 0.95, 0.12] });
      [0.06, 0.15, 0.29, 1].forEach((b, i) => burstBoxes[i].userData.set({ burst: b, tape: 1 }));
      pea2.update(10.24, 10, box2.userData.mouth(), { ground: 0 });
      pea3.update(14, 10, box3.userData.mouth(), { ground: 0, power: 0.8 });
      fel0.pose({ t: tt, pos: [X(0) + 0.78, 0, 0.28], yaw: -0.3, eye: 'wide' });
      tod0.pose({ t: tt, pos: [X(0) - 0.74, 0, 0.32], yaw: 0.35 });
      oc4.pose({ t: tt, pos: [X(4), 0, 0] });
      oc5.pose({ t: tt, pos: [X(5), 0, 0], yaw: -0.3, eye: 'happy', wave: 1, clawL: [0.15, 0.1, 0.2] });
      lineup.forEach((m, i) => m.pose({ t: tt, pos: [X(6) - 0.84 + i * 0.42, 0, 0], yaw: (2 - i) * 0.12, look: [0.4 * (2 - i) / 2, 0], eye: i === 2 ? 'normal' : undefined }));
      oc7.pose({ t: tt, pos: [X(7), 0, 0], eye: 'sad', grey: 0.5, squash: 0.94, clawL: [-0.15, 0.2, 0], clawR: [-0.15, 0.2, 0], pitch: 0.08 });
      const ex = [{}, { eye: 'happy', clawL: [0.6, 0, 1], clawR: [0.6, 0, 1] }, { eye: 'sad' }, { eye: 'wide', look: [0.6, 0.4], clawL: [0.3, 0.3, 0.5] }, { eye: 'closed' }, { blink: 0.5, look: [-0.6, -0.3], clawR: [1.0, 0.4, 0.7] }];
      expr.forEach((m, i) => m.pose({ t: tt, pos: [X(11) - 1.05 + i * 0.42, 0, 0], ...ex[i] }));
      turn.forEach((m, i) => m.pose({ t: tt, pos: [X(12) - 0.42 + i * 0.42, 0, 0], yaw: [Math.PI / 2, Math.PI, -2.4][i] }));
      const c = views[v];
      return { cam: c, sun: { dir: [0.5, 0.9, 0.7], target: [c.t[0], 0.3, c.t[2]], half: 4, dist: 20 }, fx: { hazeDen: 0.0 } };
    },
  };
}
