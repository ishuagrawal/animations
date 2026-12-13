// 6:40 PM — the ride home, golden and sleepy.
import * as THREE from 'three';
import { lights, moveCam, kf, seg, bump } from '../kit.js';
import { trainInterior } from '../transit.js';
import { makeClaude, blinkAt, briefcase, badge } from '../claude.js';
import { commuter } from '../people.js';

export function make() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a1c30);
  const L = lights(scene, { sun: 0xffa860, sunI: 3.0, dir: [3.5, 2.6, -6], sky: 0xffd9b8, ground: 0x8a6a8a, hemi: 1.25, area: 6 });
  const fill = new THREE.PointLight(0xffc890, 16, 10);
  fill.position.set(0, 1.6, 3.2);
  scene.add(fill);
  const car = trainInterior(scene, { evening: true, next: 'NEXT · CASTRO' });
  car.lamps.forEach((l) => (l.material = l.material.clone(), (l.material.emissiveIntensity = 0.5)));
  const cl = makeClaude();
  car.g.add(cl.root);
  badge(cl.hip);
  briefcase(cl.handR);
  const riders = [1, 4, 6].map((i) => { const p = commuter(i); car.g.add(p.root); return p; });
  riders[0].root.position.set(1.9, 0, 0.2);
  riders[1].root.position.set(-2.6, -0.2, -0.62);
  riders[1].legs.forEach((l) => (l.rotation.x = -1.45));
  riders[2].root.position.set(2.3, -0.2, -0.62);
  riders[2].legs.forEach((l) => (l.rotation.x = -1.45));

  return {
    scene,
    update(t, cam, ov) {
      car.update(t);
      const sway = Math.sin(t * 2.6) * 0.06;
      // nodding off against the pole… then the chime
      const doze = kf(t, [[0, 0.45], [2.4, 0.7], [3.7, 1], [3.95, 1], [4.05, 0]]);
      const jolt = bump(t, 3.98, 4.3);
      cl.root.position.set(-0.72, jolt * 0.1, 0.32);
      cl.pose({
        tilt: sway * 0.6 + (doze > 0.7 ? -0.08 * (doze - 0.7) / 0.3 : 0),
        lean: doze * 0.1 + Math.sin(t * 1.9) * 0.02 * doze,
        lid: doze * 0.75, blink: t > 3.3 && t < 3.98 ? 1 : blinkAt(t, 1.9), brow: 0.15 * doze,
        wide: jolt, armL: 0.5, fwdL: 0.2, sy: 1 - doze * 0.05 + jolt * 0.1,
        look: t > 4.05 ? [kf(t, [[4.1, -0.9], [4.4, 0.9], [4.7, 0]]), 0] : [0, 0.6 * doze],
      });
      riders[0].pose({ armR: 2.95, nod: 0.3 });
      riders[0].root.rotation.z = -sway * 0.4;
      riders[1].head.rotation.set(0.55, 0, 0.25);
      riders[2].arms.forEach((a) => (a.p.rotation.x = -1.2));
      riders[2].head.rotation.x = 0.4;
      let fx;
      if (t < 2.4) {
        moveCam(cam, { p: [0.3, 1.4, 5.5], t: [-0.2, 1.05, 0], fov: 30 }, { p: [-0.1, 1.3, 4.9], t: [-0.4, 1.0, 0], fov: 30 }, seg(t, 0, 2.4));
        fx = { focus: 0.55, band: 0.3, blur: 0.8 };
      } else {
        moveCam(cam, { p: [0.2, 0.7, 3.5], t: [-0.6, 0.6, 0.3], fov: 26 }, { p: [0.05, 0.66, 3.2], t: [-0.6, 0.6, 0.3], fov: 26 }, seg(t, 2.4, 4.8));
        fx = { focus: 0.5, band: 0.3, blur: 0.9 };
      }
      cam.position.y += Math.sin(t * 17) * 0.004;
      ov.chip('6:40 PM', 'Heading home', t - 0.4, 2.6);
      ov.sfx('z z z', 1150, 300, t - 2.7, { size: 120, hold: 1.2, burst: false, rot: -0.15, color: '#ffffff', color2: '#b69ae0', bounce: 0.5 });
      ov.sfx('DING-DONG', 1300, 240, t - 3.95, { size: 120, hold: 0.8, rot: 0.06, burstCol: '#ffe24a', burstDot: 'rgba(255,120,60,0.6)', color: '#ffffff', color2: '#bfe6ff' });
      ov.sfx('!', 700, 200, t - 4.02, { size: 220, hold: 0.5, burst: false, color: '#ffffff', color2: '#ff6ab0' });
      return { ...fx, bloom: 0.55, sat: 1.12, look: { shadow: 0x8a5ce0, shadowGain: 1.9, gain: 1.3, rim: 0xffb060, rimI: 1.4 } };
    },
  };
}
