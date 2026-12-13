// The view off the balcony, painted like a Shinkai background: clear value masses, dense
// believable clutter.
//   near band (true scale, src/models/city_near.js): the street with its utility poles, wires and
//     LED lamps, then the hillside neighbourhood stepping down in terraces — tiled-roof houses,
//     a corner shop with vending machines, a small apartment block — and the tree line at the edge.
//   far city (1/10 scale, ten times closer — identical on screen for a camera that only moves a
//     metre — so the vista reaches kilometres without depth-buffer trouble; city_far.js): a sea of
//     roofs, slabs with balcony bands, schools, parks, the railway with the passing train
//     (city_train.js), the river where the fireworks go up, downtown towers, layered blue ridges.
// Foliage everywhere is clumped leaf-cluster cards (city_foliage.js).
import * as THREE from 'three';
import { track, smooth } from './kit.js';
import { LIGHT } from './cel.js';
import { keyDirAt } from './models/city_common.js';
import { buildNear } from './models/city_near.js';
import { buildFar, buildMountains, FAR_Y, RAIL_H } from './models/city_far.js';
import { buildTrain } from './models/city_train.js';

export { FAR_Y };

export function buildCity(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const U = {
    uSun: { value: new THREE.Vector3(0, 0.2, -1) }, uKey: { value: new THREE.Vector3(0, 0.3, -1) },
    uSunCol: { value: new THREE.Color() }, uSkyCol: { value: new THREE.Color() },
    uHaze: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() }, uZen: { value: new THREE.Color() },
    uWinLit: { value: new THREE.Color(1.0, 0.72, 0.4) },
    uWinCool: { value: new THREE.Color(0.85, 0.92, 1.0) },
    uLamp: { value: new THREE.Color(1.0, 0.75, 0.45) }, uFlash: LIGHT.uFlash,
    uHazeK: { value: 0.00052 }, uHazeMax: { value: 0.96 }, uFloorY: { value: FAR_Y }, uNight: { value: 0 },
    uTime: { value: 0 }, uFw: { value: new THREE.Color(0, 0, 0) }, uFwX: { value: new THREE.Vector2(0, 0) },
  };

  const far = buildFar(U, root);
  buildMountains(U, root);
  const train = buildTrain(U, root, FAR_Y + RAIL_H, -950);
  const near = buildNear(U, root);
  window.__cityStats = { near: near.stats, far: far.stats };

  const shadeAmt = (m, v) => { if (m?.userData?.u) m.userData.u.uShadeAmt.value = v; };
  return {
    root, U, train,
    update(t, sunDir, sky) {
      U.uSun.value.copy(sunDir);
      keyDirAt(t, sunDir, U.uKey.value);
      U.uSunCol.value.copy(LIGHT.uSunCol.value);
      U.uSkyCol.value.copy(LIGHT.uSkyCol.value);
      const S = sky.uniforms;
      U.uHor.value.copy(S.uHor.value);
      U.uGlow.value.copy(S.uGlow.value);
      U.uMid.value.copy(S.uMid.value);
      U.uZen.value.copy(S.uZen.value);
      U.uHaze.value.copy(S.uHor.value).lerp(S.uMid.value, 0.25);
      U.uTime.value = t;
      U.uNight.value = track([[50, 0], [56, 0.45], [62, 1]], t);
      // after dusk the near band's shadow tone goes all the way to the night sky colour
      const n = smooth(52, 60, t);
      shadeAmt(near.solid.material, 0.85 + 0.15 * n);
      shadeAmt(near.decal.material, 0.7 + 0.3 * n);
      near.update(t);
      // the train crosses the plain left → right
      train.position.x = track([[0, -3200], [6.6, -3200], [11.9, 2600], [69, 2600]], t, 'lin');
      train.visible = t > 6 && t < 12.5;
    },
  };
}
