// Look-dev: both leads on a patch of grass under a flat Ōkami sky. t selects a view:
//   0 both front · 1 both 3/4 · 2 lauren face · 3 tibo face · 4 side · 5 back · 6 run pose
import * as THREE from 'three';
import { Ink, LIGHT } from './ink.js';
import { loadChar } from './chars.js';
import * as P from './poses.js';
import { sweetPotato, steam, bracelet } from './props.js';

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 64), Ink(0x5e6d3a, { tex: 'leaf', texAmt: 0.25, texScale: 1.5, line: 0.0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.layers.set(2);
  scene.add(ground);
  const L = await loadChar('lauren');
  const T = await loadChar('tibo');
  scene.add(L.root, T.root);
  const pot = sweetPotato();
  L.attach('potato', pot, null);
  const st = steam();
  pot.add(st);
  st.position.set(-0.07, 0.03, 0.02); st.scale.setScalar(0.8);
  const br = bracelet();
  T.attach('bracelet', br, 'forearmL');
  br.position.set(0, 0.12, 0);
  window.__chars = { L, T };
  const views = [
    { p: [0, 0.75, 4.2], t: [0, 0.55, 0], fov: 30 },
    { p: [2.6, 1.0, 3.3], t: [0, 0.55, 0], fov: 30 },
    { p: [-0.62, 0.86, 1.25], t: [-0.62, 0.78, 0], fov: 30 },
    { p: [0.62, 1.0, 1.35], t: [0.62, 0.92, 0], fov: 30 },
    { p: [4.2, 0.75, 0], t: [0, 0.55, 0], fov: 30 },
    { p: [0, 0.8, -4.2], t: [0, 0.55, 0], fov: 30 },
    { p: [2.2, 0.9, 3.4], t: [0, 0.55, 0], fov: 30 },
    { p: [0.62, 0.5, 0.75], t: [0.62, 0.45, 0], fov: 40 },
  ];
  return {
    DUR: 9, FPS: 30,
    frame(t) {
      const v = Math.floor(t);
      const lp = v === 6 ? P.run(0.25, 1, { eye: 'determined', mouth: 'grit' }) : P.hugPotato();
      lp.pos = [-0.62, 0, 0];
      const tp = v === 6 ? P.run(0.75, 1, { eye: 'determined', mouth: 'grin' }) : P.stand({ eye: 'smile', mouth: 'grin' });
      tp.pos = [0.62, 0, 0];
      if (v === 7) { tp.curlR = 1; tp.curlL = 0; tp.thumbR = 1; }
      L.pose(lp); T.pose(tp);
      // the potato sits in her hands under her chin
      L.root.updateMatrixWorld(true);
      const hl = L.boneWorld('handL'), hr = L.boneWorld('handR');
      pot.position.copy(hl).add(hr).multiplyScalar(0.5).sub(L.root.position);
      pot.position.y += 0.0; pot.position.z += 0.06;
      pot.rotation.set(0, 0, 0.5);
      pot.visible = v !== 6;
      st.userData.update(t, 1);
      br.userData.set(28);
      return {
        cam: views[Math.min(v, views.length - 1)],
        sun: { dir: [0.5, 0.9, 0.7], target: [0, 0.5, 0], half: 4, dist: 20 },
        fx: { hazeDen: 0.0 },
      };
    },
  };
}
