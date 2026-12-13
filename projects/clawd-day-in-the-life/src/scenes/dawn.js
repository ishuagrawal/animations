// Dawn over the city: crane up to the top-floor apartment as the title lands.
import * as THREE from 'three';
import { lights, moveCam, easeIO, seg, back } from '../kit.js';
import { buildCity, buildBalcony } from '../city.js';
import { skyTex, skyDome } from '../tex.js';

export function make() {
  const scene = new THREE.Scene();
  skyDome(scene, skyTex({
    seed: 3, sunAz: 0.25, sunEl: 0.02, clouds: 34,
    stops: [[0, '#5f74d6'], [0.22, '#b88ae0'], [0.38, '#ff9aa0'], [0.47, '#ffc58a'], [0.5, '#ffe6b0']],
    wash: ['#ffb0a8', '#ffd0a0', '#d898e0', '#ff90b0'], cloud: ['#fff0d0', '#f08aa0', '#b05aa8'], ground: '#f0b0a0',
  }));
  scene.fog = new THREE.Fog(0xf8b8a8, 90, 560);
  const L = lights(scene, { sun: 0xffd2a8, sunI: 2.5, dir: [-22, 13, 20], sky: 0xcfd6ff, ground: 0xe6b8c8, hemi: 1.6, area: 34 });
  L.sun.shadow.camera.far = 140;
  const city = buildCity(scene);
  const bal = buildBalcony(city.g);
  city.setNight(0.55);

  const A = { p: [-20, 10.4, -25], t: [-4.6, 9.4, -2], fov: 36 };
  const B = { p: [-10.5, 11.9, -15.5], t: [-2.2, 10.5, -3], fov: 30 };
  return {
    scene,
    update(t, cam, ov) {
      city.update(t);
      moveCam(cam, A, B, easeIO(seg(t, 0, 4.8)));
      // the bedroom light snaps on just before the cut
      bal.roomGlow.emissiveIntensity = t > 4.05 ? 2.2 : 0.12;
      if (t < 4.0) {
        const tq = Math.floor(t * 12) / 12;
        ov.box('A day in the life of', 1330, 300, t - 0.5, { rot: -0.03 });
        if (t > 0.9) ov.word('CLAUDE', 1340, 500, 300, { rot: -0.04, scale: back(seg(tq, 0.9, 1.2)), color: '#ffd24a', color2: '#f0703a', seed: 4 });
      }
      ov.fill('#1a1420', 1 - seg(t, 0, 0.7));
      return { focus: 0.52, band: 0.24, blur: 0.9, bloom: 0.5, sat: 1.15, look: { shadow: 0x8f7fff, shadowGain: 1.7, dot: 6 } };
    },
  };
}
