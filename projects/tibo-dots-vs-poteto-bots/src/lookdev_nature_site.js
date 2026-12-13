// On-site check for src/nature.js against the real terrain (terrain.js): the waterfall fitted to the
// escarpment notch via cliffFaceZ, its plunge pool, the gorge river, a forest flanking the path.
// t: 0 falls from the approach · 1 pool close · 2 river from the bridge deck · 3 forest along the path
import * as THREE from 'three';
import { L } from './layout.js';
import { buildTerrain, cliffFaceZ, pathX, heightAt } from './terrain.js';
import { waterfall, pool, river, forest, grassField } from './nature.js';

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  buildTerrain(scene);
  const F = L.cliff.falls;
  const WF = waterfall({ faceZ: cliffFaceZ });
  scene.add(WF.root);
  const PO = pool({ pos: [WF.impact.x, L.cliff.y0 + 0.03, WF.impact.z - 1.3], avoid: (x, z) => Math.abs(x - pathX(z)) < 1.6 });
  scene.add(PO.root);
  const RV = river();
  scene.add(RV.root);
  const FO = forest({ x0: -40, x1: 40, z0: 8, z1: 40 }, { count: 70, minDist: 4.5, heightAt, avoid: (x, z) => Math.abs(x - pathX(z)) < 4 });
  scene.add(FO.root);
  const GR = grassField({ area: { x0: -12, x1: 12, z0: 8, z1: 30 }, density: 4, heightAt, avoid: (x, z) => Math.abs(x - pathX(z)) < 1.8 });
  scene.add(GR.root);
  const views = [
    { p: [1.5, 7.5, 52], t: [F.x, 14, 64], fov: 50, sun: [0.4, 0.8, -0.5] },
    { p: [3.5, 7.2, 57], t: [F.x, 6.8, 62.5], fov: 45, sun: [0.4, 0.8, -0.5] },
    { p: [0.3, 4.6, 45], t: [6, -22, 48.5], fov: 50, sun: [0.4, 0.85, 0.3] },
    { p: [0.5, 2.0, 9], t: [2.5, 2.5, 26], fov: 50, sun: [0.5, 0.8, -0.5] },
  ];
  return {
    DUR: 4, FPS: 30,
    frame(t) {
      const v = views[Math.min(Math.floor(t), views.length - 1)];
      WF.update(t); PO.update(t); RV.update(t); FO.update(t, 1); GR.update(t, 1);
      return { cam: { p: v.p, t: v.t, fov: v.fov }, sun: { dir: v.sun, target: v.t, half: 30, dist: 100 }, fx: {} };
    },
  };
}
