// Through the city: the undercity street and the cyan rooftops.
import { THREE, boxGeo, look, planeGeo, put, stage } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { motes } from '../sets/city.js';
import { motorcycle } from '../sets/kit.js';
import { rooftops, street } from '../sets/worlds.js';
import { glow, neon, setLight, toon } from '../gfx/materials.js';
import { clamp, ease, invLerp, keys, lerp, shake, smooth, wobble } from '../core/util.js';

// ---------------------------------------------------------------- under the arches
function streetShot() {
  const { scene, camera } = stage(52);
  const world = street();
  scene.add(world);
  const bike = motorcycle({ accent: '#ff2547' });
  bike.scale.setScalar(1.25); scene.add(bike);
  const bike2 = motorcycle({ accent: '#19e6ff' });
  bike2.scale.setScalar(1.1); scene.add(bike2);
  const streak = put(scene, planeGeo(26, 1.3), glow('#ff1f3c', 1.5, { shape: 1 }), [0, 0, 0]);
  const beam = put(scene, planeGeo(22, 4), glow('#fff0c0', .55, { shape: 1 }), [0, 0, 0]);
  const hero = new Clawd({ glowLift: '#240a10' }).addTo(scene);
  hero.root.scale.setScalar(.72);
  const line = put(scene, boxGeo(1, .09, .09), neon('#eafcff', 1.8), [0, 0, 0]);
  const rain = motes(900, [50, 30, 70], ['#bfe8ff', '#ff9ae0', '#ffffff'], .13, 5);
  rain.position.set(0, 24, -50); scene.add(rain);
  const anchor = new THREE.Vector3(1, 43, -52);
  // a slow pendulum swing under the great arch
  const swingPos = t => {
    const a = keys(t, [[0, -1.18], [2.2, -.15, x => x * x], [4.4, .86, x => 1 - (1 - x) * (1 - x)], [5.6, 1.12]]);
    const len = 30;
    return new THREE.Vector3(anchor.x + Math.sin(a) * len, anchor.y - Math.cos(a) * len, anchor.z + keys(t, [[0, 14], [5.6, -16, x => x]]));
  };
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#a890e8', keyDir: [.35, .6, .7], shade: '#2a1670', amb: '#0c0a2a', rimA: '#ff3ab8', rimB: '#3af4ff', rimDirA: [1, .3, -.2], rimDirB: [-1, .4, -.3],
        fog: '#9a54b4', near: 80, far: 640,
        points: [[[-3, 30, -200], '#ffd8f0', 190, .85], [[-24, 12, -34], '#19f0d0', 62, .85], [[34, 14, -30], '#ff2bb0', 60, .75], [[14, 6, -6], '#ff2547', 34, .8]] });
      world.userData.update(t);
      rain.userData.update(t, [-1.5, -19, 3], .05);
      const tt = c.tt;
      const T = c.dur;
      // foreground rider sweeps in from the right and pulls away down the street
      const bx = keys(t, [[0, 33], [2.4, 15.5, ease.out], [5.4, 11.5], [T, 4, ease.in]]);
      const bz = keys(t, [[0, -7], [2.4, -17], [5.4, -24], [T, -92, ease.in]]);
      bike.position.set(bx, 0, bz);
      bike.rotation.y = keys(t, [[0, Math.PI - .3], [2.4, Math.PI - .12], [5.4, Math.PI * .86], [T, Math.PI * .56]]);
      bike.userData.spin(t * 14);
      const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(bike.quaternion);
      streak.position.copy(bike.position).addScaledVector(fwd, -16); streak.position.y = 3.5;
      streak.rotation.y = bike.rotation.y;
      beam.position.copy(bike.position).addScaledVector(fwd, 15); beam.position.y = 3.2; beam.rotation.y = bike.rotation.y;
      bike2.position.set(-6, 0, -250 + t * 24);
      bike2.rotation.y = -Math.PI / 2;
      bike2.userData.spin(t * 12);
      // Clawd on the line, tiny against the arches
      const p = swingPos(tt), q = swingPos(tt + .08);
      const vel = q.clone().sub(p);
      hero.reset();
      const hang = Math.atan2(anchor.x - p.x, anchor.y - p.y);
      hero.root.position.copy(p);
      hero.root.rotation.set(0, -.15, -hang * .8);
      hero.arm(1, 1.25, 0, .7); hero.arm(0, -.35, -.7);
      hero.leg(0, .35, -.35); hero.leg(1, -.2, -.1); hero.leg(2, .35, .12); hero.leg(3, -.4, .4);
      hero.face({ glint: 1, tilt: .2, open: .9 });
      hero.flow.set(-vel.x * 4 - .2, -vel.y * 4 + .15, -vel.z * 4); hero.flutter = 1.1;
      hero.update(tt);
      const hand = p.clone().add(new THREE.Vector3(2, 4.4, 0).applyEuler(hero.root.rotation));
      const d = anchor.clone().sub(hand);
      line.position.copy(hand).addScaledVector(d, .5);
      line.scale.x = d.length();
      line.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
      // a long slow crane: from street level rising and drifting toward the hoarding
      const k = ease.inOut(clamp(t / T));
      look(camera, [lerp(13, 3, k), lerp(4.2, 10.5, k), lerp(20, -2, k)], [lerp(-5, -3, k), lerp(17, 22, ease.inOut(invLerp(0, T * .8, t))), -90], lerp(-.05, .015, k));
      return { mirror: 0, focus: 60, range: 150, mis: 6, bloom: .85, bloomTh: .86, anam: .12, ca: .012, vig: .46, half: .16, oil: .72, oilNear: 70, oilFar: 210, oilRad: 7, paint: .13,
        sat: 1.16, lift: [.012, .004, .045], zoom: clamp(1 - t * 3) * .7, speedC: [.5, .1], rimW: 3 };
    },
  };
}

// ---------------------------------------------------------------- across the cyan rooftops
function rideShot() {
  const { scene, camera } = stage(30);
  const world = rooftops();
  scene.add(world);
  const hero = new Clawd({ glowLift: '#2c0e08' }).addTo(scene);
  hero.root.scale.setScalar(.9);
  const lines = [0, 1].map(i => ({
    core: put(scene, boxGeo(150, .2, .2), neon(i ? '#ff1f9a' : '#ff5ac8', 2.2), [0, 0, 0]),
    halo: put(scene, planeGeo(156, 3.2), glow('#ff1f9a', .75, { shape: 1 }), [0, 0, 0]),
  }));
  // the monolith we are headed for, rising over the far towers
  const mono = new THREE.Group(); mono.position.set(196, 0, -250); scene.add(mono);
  put(mono, boxGeo(30, 330, 18), toon('#3a0c78', { rim: .6, emissive: '#240a4a' }), [0, 40, 0]);
  for (let y = -60; y < 200; y += 6) put(mono, boxGeo(31, .9, 19), neon(y % 4 ? '#ff2bb0' : '#c89aff', 1.8, { fog: .2 }), [0, y, 0]);
  put(mono, planeGeo(140, 420), glow('#ff2bb0', .55), [0, 70, -12]);
  put(mono, planeGeo(60, 60), glow('#ffd8f4', 1.1), [0, 150, 12]);
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#ffc8b0', keyDir: [-.5, .65, .6], shade: '#3a22a0', amb: '#0a1050', rimA: '#ffffff', rimB: '#ff2bb0', rimDirA: [-.3, 1, .1], rimDirB: [-1, -.2, -.2],
        fog: '#101c90', near: 150, far: 900 });
      world.userData.update(t);
      const tt = c.tt, T = c.dur;
      const x = -56 + t * 17.5;
      const hop = Math.max(0, Math.sin(clamp((tt - 2.1) / 1.0) * Math.PI)) + Math.max(0, Math.sin(clamp((tt - 4.3) / .8) * Math.PI)) * .6;
      const rise = (1 - ease.out(invLerp(0, .8, tt))) * -16;
      const leave = ease.in(invLerp(T - .7, T, tt)) * 12;
      const y = 17 + rise + hop * 9 + leave;
      hero.reset();
      hero.root.position.set(x, y, 0);
      hero.root.rotation.set(0, 1.05, 0);
      if (hop > .05 || rise < -.5 || leave > .5) {
        hero.leg(0, -1.0); hero.leg(1, -.65); hero.leg(2, .8); hero.leg(3, 1.05);
        hero.arm(0, .65, -.9); hero.arm(1, .95, 1.0);
        hero.squash(1.07);
      } else {
        hero.run(tt * 2.2, 1);
      }
      hero.torso.rotation.x = .24;
      hero.face({ glint: 1, tilt: .3, open: .86, lookX: .3 });
      hero.flow.set(-1.7, .1 - hop * .3, 0); hero.flutter = 1.0;
      hero.update(tt);
      lines.forEach((l, i) => {
        const wig = Math.sin(t * 24 + i * 2) * .07;
        l.core.position.set(x - 76, 16.2 + wig, i ? -1.8 : 1.8);
        l.halo.position.set(x - 78, 16.2 + wig, i ? -1.9 : 2);
      });
      const k = ease.inOut(clamp(t / T));
      // wide and calm: the city does the talking while he crosses it
      look(camera, [lerp(-22, 30, k), lerp(46, 52, k), lerp(164, 140, k)], [lerp(-6, 58, k), lerp(11, 19, k), -60], 0);
      return { focus: 150, range: 260, mis: 6.5, bloom: .7, bloomTh: .93, ca: .014, vig: .34, half: .26, sat: 1.15, contrast: 1.08, grain: .036,
        lift: [0, .008, .05], smear: 3, smearDir: [1, 0], rimW: 3, ink: .8, inkCol: '#04083c', zoom: clamp(1 - t * 3) * .5, speedC: [.5, .9] };
    },
  };
}

export const journey = { street: streetShot, ride: rideShot };
