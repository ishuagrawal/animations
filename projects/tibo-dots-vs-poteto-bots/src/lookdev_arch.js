// Look-dev for src/arch.js: every set piece on a grass disc under the flat Ōkami sky, the leads for
// scale. t selects a view (floor(t)):
//   0 overview · 1 stone torii · 2 stone torii close (shimenawa) · 3 torii tunnel up the stairs ·
//   4 stairs close (steps, kerb, lantern) · 5 rope bridge · 6 shrine · 7 altar + Spark ·
//   8 stone lantern close · 9 bridge break close · 10 vermilion gate close · 11 Spark close (flare) ·
//   12 tunnel looking back down (inscriptions) · 13 stone torii from behind
import * as THREE from 'three';
import { Ink, LIGHT } from './ink.js';
import { loadChar } from './chars.js';
import * as P from './poses.js';
import { stoneTorii, vermilionTorii, toriiTunnel, stoneStairs, stoneLantern, ropeBridge, shrine, altar, spark, ropeFence, kerbRun } from './arch.js';

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 96), Ink(0x5e6d3a, { tex: 'leaf', texAmt: 0.25, texScale: 1.5, line: 0.0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.layers.set(2);
  ground.userData.line = 0;
  scene.add(ground);
  const dirt = Ink(0x966634, { tex: 'dirt', texAmt: 0.2, texScale: 3, texCol: 0x5a3a1a, line: 0 });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 30), dirt);
  path.rotation.x = -Math.PI / 2; path.position.set(0, 0.005, 2); path.layers.set(2); path.userData.line = 0; path.receiveShadow = true;
  scene.add(path);

  // stone torii + a pair of lanterns flanking the approach
  const st = stoneTorii();
  scene.add(st);
  for (const s of [-1, 1]) { const l = stoneLantern({ seed: s + 5 }); l.position.set(s * 2.7, 0, -2.6); l.rotation.y = s > 0 ? Math.PI : 0; scene.add(l); }
  // a lone vermilion gate
  const vt = vermilionTorii();
  vt.position.set(-6.5, 0, -1);
  scene.add(vt);
  // a short flight of the stairs with its tunnel of gates, on a mound
  const so = { z0: 8, z1: 20, y0: 0, y1: 5.6, N: 28, lanterns: [[-1, 0.3], [1, 0.72]] };
  const stairs = stoneStairs(so);
  stairs.position.x = 11;
  scene.add(stairs);
  const tun = toriiTunnel({ stairs: so, gates: 10 });
  tun.position.x = 11;
  scene.add(tun);
  const sh = new THREE.Shape();
  sh.moveTo(5, -0.2); sh.lineTo(7.9, -0.05); sh.lineTo(20.1, 5.45); sh.lineTo(26, 5.45); sh.lineTo(26, -0.2); sh.closePath();
  const mound = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 9, bevelEnabled: false }), Ink(0x56633a, { tex: 'leaf', texAmt: 0.25, texScale: 1.5, line: 0 }));
  mound.rotation.y = -Math.PI / 2; mound.position.set(11 + 4.5, 0, 0);
  mound.layers.set(2); mound.userData.line = 0; mound.receiveShadow = true;
  scene.add(mound);
  // the rope bridge between two cliff blocks (deck at y 6)
  const br = ropeBridge();
  br.position.set(-15, 1.8, -30);
  scene.add(br);
  const cliffM = Ink(0x77735a, { tex: 'stone', texAmt: 0.2, texScale: 0.8, texCol: 0x2a2a20 });
  for (const [z0, z1] of [[2, 11.75], [24.25, 34]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, 6, z1 - z0), cliffM);
    b.position.set(-15, 2.97, (z0 + z1) / 2); b.userData.line = 0.15; b.castShadow = b.receiveShadow = true;
    scene.add(b);
  }
  // shrine facing the torii, altar + Spark, a fence behind the altar
  const shr = shrine();
  shr.position.set(-1, 0, 15); shr.rotation.y = Math.PI;
  scene.add(shr);
  const alt = altar();
  alt.position.set(5, 0, 6);
  scene.add(alt);
  const sp = spark({ light: 0 });
  sp.root.position.set(5, 0.95, 6);
  scene.add(sp.root);
  scene.add(ropeFence([[2.2, 0, 8.6], [5, 0, 9.2], [8, 0, 8.6]]));
  scene.add(kerbRun([1.4, 0, -4], [1.4, 0, 8]), kerbRun([-1.4, 0, -4], [-1.4, 0, 8], { seed: 70 }));

  const Lc = await loadChar('lauren');
  const Tc = await loadChar('tibo');
  scene.add(Lc.root, Tc.root);
  const sH = (x, z) => stairs.userData.heightAt(x - 11, z);
  const views = [
    { cam: { p: [21, 13, -17], t: [-1, 2, 9], fov: 48 }, sun: { half: 32, target: [0, 2, 8] }, L: [-0.6, 0, -1.5], T: [0.6, 0, -1.4] },
    { cam: { p: [1.3, 1.25, -8.2], t: [0, 2.0, 0], fov: 38 }, L: [-0.55, 0, -1.6], T: [0.7, 0, -1.2], ly: 0.3, ty: -0.4 },
    { cam: { p: [-0.75, 2.05, -2.45], t: [-1.05, 2.5, 0], fov: 42 }, L: [-0.55, 0, -1.6], T: [0.7, 0, -1.2] },
    { cam: { p: [11, 1.45, 5.6], t: [11, 3.3, 13], fov: 44 }, sun: { target: [11, 3, 13], half: 9 }, L: [10.5, null, 9.4], T: [11.5, null, 10.3], run: true },
    { cam: { p: [7.4, 3.7, 8.7], t: [10.2, 2.3, 12.2], fov: 42 }, sun: { target: [10, 2.5, 12], half: 6 }, L: [11.3, null, 11.6], T: [10.5, null, 12.7] },
    { cam: { p: [-3.5, 7.2, 17.6], t: [-15, 4.6, 18], fov: 46 }, sun: { target: [-15, 5, 18], half: 10 }, L: [-15.3, null, 13.4], T: [-14.6, null, 22.6], ly: 0, ty: Math.PI, deck: true },
    { cam: { p: [2.6, 1.5, 6.4], t: [-0.6, 2.2, 13.5], fov: 46 }, sun: { target: [-1, 2, 14], half: 7 }, L: [-1.45, 0.35, 12.65], T: [-0.55, 0.35, 12.65], ly: Math.PI, ty: Math.PI, sit: true },
    { cam: { p: [6.1, 1.25, 3.85], t: [5, 0.85, 6], fov: 36 }, sun: { target: [5, 1, 6], half: 4 }, L: [4.0, 0, 5.3], T: [6.1, 0, 5.2], ly: 0.6, ty: -0.6 },
    { cam: { p: [3.75, 1.45, -4.35], t: [2.7, 1.0, -2.6], fov: 36 }, sun: { target: [2.7, 1, -2.6], half: 3 }, L: [-0.6, 0, -1.5], T: [0.6, 0, -1.4] },
    { cam: { p: [-13.2, 6.7, 14.6], t: [-15.1, 4.9, 17.6], fov: 46 }, sun: { target: [-15, 5, 17], half: 6 }, L: [-15.2, null, 15.4], T: [-14.6, 6.0, 25.0], ty: Math.PI, deck: true },
    { cam: { p: [-4.2, 1.45, 3.4], t: [-5.5, 1.75, -0.6], fov: 46 }, sun: { target: [-6.5, 1.5, -1], half: 4 }, L: [-6.6, 0, 0.8], T: [-7.4, 0, 1.5], ly: Math.PI, ty: Math.PI },
    { cam: { p: [5.62, 1.12, 5.05], t: [5, 0.92, 6], fov: 32 }, sun: { target: [5, 1, 6], half: 3 }, L: [4.0, 0, 5.3], T: [6.1, 0, 5.2], flare: true },
    { cam: { p: [11.2, 5.9, 18.6], t: [11, 2.4, 10.5], fov: 44 }, sun: { target: [11, 3, 13], half: 9 }, L: [10.6, null, 14.2], T: [11.5, null, 13.4], ly: Math.PI, ty: Math.PI, run: true },
    { cam: { p: [-1.6, 1.6, 6.8], t: [0, 2.0, 0], fov: 40 }, L: [-0.5, 0, 2.2], T: [0.7, 0, 1.6], ly: Math.PI, ty: Math.PI },
  ];
  return {
    DUR: views.length, FPS: 30,
    frame(t) {
      const v = views[Math.min(Math.floor(t), views.length - 1)];
      const place = (C, p, yaw, lead) => {
        let [x, y, z] = p;
        if (y === null) y = v.deck ? br.userData.deckY(z + 30) + 1.8 : sH(x, z);
        let pose = v.run ? P.run(lead ? 0.25 : 0.75, 1, { eye: 'determined', mouth: 'grit' }) : v.sit ? P.sitStep(0.35, { eye: 'smile', mouth: 'smile' }) : P.stand({ eye: 'smile', mouth: 'grin' });
        pose.pos = [x, v.sit ? y - 0.35 : y, z];
        pose.yaw = yaw ?? 0;
        C.pose(pose);
      };
      place(Lc, v.L, v.ly, true);
      place(Tc, v.T, v.ty, false);
      br.update(t);
      shr.update(t);
      sp.update(t, v.flare ? 1.8 : 1);
      const sun = { dir: [0.45, 0.85, -0.55], target: v.sun?.target ?? [0, 1.5, 0], half: v.sun?.half ?? 6, dist: 60 };
      return { cam: v.cam, sun, fx: { hazeDen: 0.002, hazeStart: 40 } };
    },
  };
}
