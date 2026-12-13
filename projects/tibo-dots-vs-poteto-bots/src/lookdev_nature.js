// Look-dev for src/nature.js — every piece on a painted grass disc under the flat Ōkami sky.
// t selects a view (floor(t)):
//   0 forest strip flanking a path · 1 hero lineup (sakura w/ shimenawa, pine, maple) · 2 boulders, grass, flowers
//   3 waterfall + pool (10 m placeholder cliff) · 4 gorge river · 5 bloom early (τ 0.5) · 6 bloom late (τ 1.5)
//   7 sakura close-up · 8 pine + maple close-up · 9 waterfall foot close-up
import * as THREE from 'three';
import { Ink } from './ink.js';
import { sakura, pine, maple, forest, boulder, rocks, grassField, waterfall, pool, river, bloomBurst, bloomWave, flowerPatch, petals } from './nature.js';

// painted ground: grass base + hard-edged lighter / darker blotches (world space)
function groundMat() {
  return Ink(0x4f5d2e, {
    tex: 'leaf', texAmt: 0.22, texScale: 0.5, rag: 0.3, key: 'lookGround',
    patch: (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('diffuseColor.rgb = paintTex(diffuseColor.rgb, P_, uvp_ * 1.000);', `diffuseColor.rgb = paintTex(diffuseColor.rgb, P_, uvp_ * 1.000);
        {
          float b = iFbm(vec3(P_.x * 0.16, 0.0, P_.z * 0.16));
          float b2 = iFbm(vec3(P_.x * 0.8 + 7.0, 1.0, P_.z * 0.8));
          float k = b + (b2 - 0.5) * 0.3;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.2, 0.06) * (0.9 + 0.2 * b2), smoothstep(0.6, 0.615, k) * 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.036, 0.052, 0.015), smoothstep(0.37, 0.355, k) * 0.75);
        }`);
    },
  });
}

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 96), groundMat());
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.layers.set(2);
  ground.userData.line = 0;
  scene.add(ground);

  // ---- forest strip with a winding dirt path (view 0) ----
  const px = (z) => 2.5 * Math.sin(z * 0.07);
  const pathPts = [], pathIdx = [];
  for (let i = 0; i <= 120; i++) {
    const z = -6 - i, x = px(z), w = 1.3 + 0.15 * Math.sin(z * 0.4);
    pathPts.push(x - w, 0.02, z, x + w, 0.02, z);
    if (i < 120) { const a = i * 2; pathIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pathPts, 3));
  pg.setIndex(pathIdx);
  pg.computeVertexNormals();
  const pmat = Ink(0x966634, { tex: 'dirt', texAmt: 0.25, texScale: 1.5, texCol: 0x6b4522, side: THREE.DoubleSide });
  pmat.polygonOffset = true; pmat.polygonOffsetFactor = -2; pmat.polygonOffsetUnits = -2;
  const path = new THREE.Mesh(pg, pmat);
  path.layers.set(2); path.receiveShadow = true; path.userData.line = 0;
  scene.add(path);
  const F = forest({ x0: -34, x1: 34, z0: -110, z1: -13 }, { count: 115, minDist: 4.3, seed: 4, avoid: (x, z) => Math.abs(x - px(z)) < 3.6 });
  scene.add(F.root);
  const G0 = grassField({ area: { x0: -12, x1: 12, z0: -40, z1: -8 }, density: 3, seed: 2, avoid: (x, z) => Math.abs(x - px(z)) < 1.6 });
  scene.add(G0.root);

  // ---- hero lineup (views 1, 7, 8) ----
  const S = sakura(3, 7, { rope: true }); S.root.position.set(-9, 0, 0); scene.add(S.root);
  const P = pine(2, 9); P.root.position.set(0.5, 0, -3); scene.add(P.root);
  const M = maple(5, 6); M.root.position.set(8.5, 0, 0); scene.add(M.root);
  const G1 = grassField({ area: { cx: 0, cz: 3, r: 17 }, density: 5, seed: 3, avoid: (x, z) => z < -5 && Math.abs(x - px(z)) < 1.7 });
  scene.add(G1.root);
  const PT = petals({ center: [-8, 3.5, 3], size: [16, 7, 14], count: 450 });
  scene.add(PT.root);
  scene.add(rocks([[-5.5, 0, 2.5, 0.7], [-4.8, 0, 3.2, 0.4], [4, 0, 2, 0.9], [11, 0, 3, 0.6]]));
  for (const [x, z, s] of [[-6.5, 4.5, 1], [3, 5, 2], [10, 4, 3]]) { const f = flowerPatch(s); f.position.set(x, 0, z); scene.add(f); }

  // ---- boulders (view 2) ----
  const BX = 45;
  for (const [s, size, x, z] of [[1, 1.5, -2.2, 0], [2, 0.9, 0.4, 1.0], [3, 2.2, 2.6, -1.8], [4, 0.6, -0.6, 2.4], [5, 1.1, 4.2, 1.2], [6, 0.45, 1.5, 2.8]]) {
    const b = boulder(s, size); b.position.set(BX + x, 0, z); scene.add(b);
  }
  scene.add(rocks([[BX - 3.6, 0, 1.6, 0.35], [BX - 0.2, 0, 3.4, 0.25], [BX + 3, 0, 3.2, 0.3], [BX + 5.6, 0, -0.5, 0.5]]));
  const G2 = grassField({ area: { cx: BX, cz: 1, r: 10 }, density: 6, seed: 5, flowers: 0.08 });
  scene.add(G2.root);
  for (const [x, z, s] of [[-1.4, 3.3, 4], [3.4, 2.9, 5]]) { const f = flowerPatch(s, { count: 7 }); f.position.set(BX + x, 0, z); scene.add(f); }

  // ---- waterfall + pool against a 10 m placeholder cliff (views 3, 9) ----
  const WX = -50, WZ = 20;
  const cliffMat = Ink(0x8d896e, { tex: 'stone', texAmt: 0.2, texScale: 0.5, texCol: 0x3a382c });
  const cliff = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 8), cliffMat);
  cliff.position.set(WX, 5, WZ + 4); cliff.castShadow = cliff.receiveShadow = true; cliff.userData.line = 0.18;
  scene.add(cliff);
  const moss = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.6, 8.4), Ink(0x59664a, { tex: 'leaf', texAmt: 0.25, texScale: 0.8 }));
  moss.position.set(WX, 10.1, WZ + 4); moss.castShadow = moss.receiveShadow = true; moss.userData.line = 0.15;
  scene.add(moss);
  const WF = waterfall({ x: WX, z: WZ, top: 10, bottom: 0, width: 3.2, faceZ: () => WZ });
  scene.add(WF.root);
  const PO = pool({ pos: [WF.impact.x, 0.03, WF.impact.z - 1.3] });
  scene.add(PO.root);
  const G3 = grassField({ area: { x0: WX - 14, x1: WX + 14, z0: WZ - 14, z1: WZ - 0.5 }, density: 4, seed: 6, avoid: (x, z) => Math.hypot(x - WX, z - (WZ - 2.35)) < 3.9 });
  scene.add(G3.root);
  const MW = maple(9, 5.5); MW.root.position.set(WX + 7, 0, WZ - 3); scene.add(MW.root);

  // ---- river (view 4) ----
  const RV = river({ x0: 20, x1: 115, z: 62, y: 0.03, width: 4.4 });
  scene.add(RV.root);
  const G4 = grassField({ area: { x0: 40, x1: 90, z0: 52, z1: 72 }, density: 3, seed: 7, avoid: (x, z) => Math.abs(z - RV.zAt(x)) < 3.2 });
  scene.add(G4.root);

  // ---- bloom (views 5, 6) ----
  const BC = [-55, 0, -30], BR = 12, BT0 = 5.0;
  const BL = bloomBurst({});
  scene.add(BL.root);
  const G5 = grassField({ area: { cx: BC[0], cz: BC[2], r: 16 }, density: 4, seed: 8, flowers: 0.0 });
  scene.add(G5.root);
  const BT = [maple(12, 6), pine(7, 8), sakura(8, 6.5)];
  const btPos = [[-63, -40], [-46, -42], [-66, -26]];
  BT.forEach((t, i) => { t.root.position.set(btPos[i][0], 0, btPos[i][1]); scene.add(t.root); });

  const views = [
    { p: [0.6, 2.0, -6], t: [0, 3, -40], fov: 50, sun: [0.5, 0.8, 0.45] },
    { p: [0, 2.0, 13], t: [0, 4.4, -1], fov: 60, sun: [0.5, 0.85, 0.55] },
    { p: [BX + 0.5, 1.7, 8], t: [BX + 0.8, 0.6, 0], fov: 42, sun: [0.55, 0.8, 0.5] },
    { p: [WX + 6, 2.6, WZ - 15], t: [WX, 4.6, WZ], fov: 50, sun: [0.4, 0.8, -0.6] },
    { p: [58, 6.5, 50], t: [66, 0, 62], fov: 45, sun: [0.35, 0.8, -0.5] },
    { p: [BC[0] + 2, 3.0, BC[2] + 14], t: [BC[0], 1.0, BC[2] - 2], fov: 55, sun: [0.5, 0.8, 0.55] },
    { p: [BC[0] + 2, 3.0, BC[2] + 14], t: [BC[0], 1.0, BC[2] - 2], fov: 55, sun: [0.5, 0.8, 0.55] },
    { p: [-4.5, 1.5, 7.5], t: [-9, 4.3, 0], fov: 55, sun: [0.5, 0.85, 0.55] },
    { p: [4.8, 1.8, 9.5], t: [4.4, 4, -1.5], fov: 55, sun: [0.5, 0.85, 0.55] },
    { p: [WX + 3, 1.4, WZ - 9.5], t: [WX, 1.4, WZ - 1], fov: 45, sun: [0.4, 0.8, -0.6] },
  ];
  return {
    DUR: 10, FPS: 30,
    frame(t) {
      const v = views[Math.min(Math.floor(t), views.length - 1)];
      F.update(t, 1);
      for (const tr of [S, P, M, MW]) tr.update(t, 1);
      BT.forEach((tr, i) => tr.update(t, 1, bloomWave(t, BT0, BC, BR, btPos[i][0], btPos[i][1]).flash));
      for (const g of [G0, G1, G2, G3, G4, G5]) g.update(t, 1);
      WF.update(t); PO.update(t); RV.update(t);
      BL.update(t, BT0, BC, BR);
      PT.update(t);
      return {
        cam: { p: v.p, t: v.t, fov: v.fov },
        sun: { dir: v.sun, target: v.t, half: 26, dist: 90 },
        fx: { hazeStart: 30, hazeDen: 0.004 },
      };
    },
  };
}
