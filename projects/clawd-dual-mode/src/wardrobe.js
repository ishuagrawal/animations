// Dev only: `ONLY=dev` — turn a costumed Clawd around to check the wardrobe.
// beat = costume index * 4 + view (0 front, 1 three-quarter, 2 side, 3 back)
import * as THREE from 'three';
import { makeClawd } from './clawd.js';
import { look } from './stage.js';
import * as W from './costumes.js';

const SETS = [
  (c) => { const h = W.hoodie(c); W.headphones(c.hip); return h; },
  (c) => { const h = W.hoodie(c); h.setHood(true); W.headphones(c.hip, { hw: 0.455, top: 0.665 }); W.shades(c.face); return h; },
  (c) => W.bard(c),
  (c) => { const h = W.headband(c); h.flap(0.3, 1); return h; },
  (c) => W.scholar(c),
  (c) => W.detective(c),
  (c) => { W.detective(c); c.top.visible = false; W.fuelPack(c.back); const m = W.weldMask(c.hip); m.set(0); return m; },
  (c) => { W.labcoat(c); return W.safetySpecs(c.face); },
  (c) => { W.labcoat(c); return W.goggles(c.face); },
  (c) => W.artist(c),
];
const WALLS = [0x2fbfa8, 0x0a2a20, 0xf2dfb9, 0x2536c4, 0x4f86e8, 0xf0b429, 0x5a100c, 0xf5a3bd, 0x2a1466, 0xe9e6f2];
export function make() {
  const group = new THREE.Group();
  const figs = SETS.map((fn, i) => {
    const c = makeClawd();
    try { fn(c); } catch (e) { console.error('costume', i, e); }
    c.root.visible = false;
    group.add(c.root);
    return c;
  });
  return {
    group,
    update(lb) {
      const i = Math.min(SETS.length - 1, Math.floor(lb / 4)), v = Math.floor(lb % 4);
      figs.forEach((f, j) => (f.root.visible = j === i));
      figs[i].pose({ yaw: [0, 0.6, 1.45, Math.PI * 0.86][v], aL: [0.15, 0.2, 0, 1], aR: [0.5, 0.5, 0, 1] });
      const w = WALLS[i];
      return {
        cam: { p: [0, 0.95, 3.5], t: [0, 0.52, 0], fov: 26 },
        look: look({ wall: w, wallTop: w, floor: w, hemi: { sky: 0xffffff, ground: w }, shadowCol: 0x101018 }),
        fx: {},
      };
    },
  };
}
