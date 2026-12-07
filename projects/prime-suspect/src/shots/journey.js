// The journey: down the Data Falls, then up into the clouds on the back of the leviathan.
import { THREE, boxGeo, look, planeGeo, put, rbox, stage } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { motes } from '../sets/city.js';
import { dataFalls, envelopeTexture } from '../sets/falls.js';
import { skinAt, skyOcean, whale } from '../sets/leviathan.js';
import { glow, neon, screen, setLight, toon } from '../gfx/materials.js';
import { clamp, ease, invLerp, lerp, smooth, spline } from '../core/util.js';

// A ribbon of light behind anything with an analytic path.
export function trail(parent, color, intensity, n = 30) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = [];
  for (let i = 0; i <= n; i++) uv.set([.5 + i / n * .5, 0, .5 + i / n * .5, 1], i * 4);
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, glow(color, intensity, { shape: 1 }));
  m.frustumCulled = false;
  parent.add(m);
  const side = new THREE.Vector3(), tan = new THREE.Vector3(), view = new THREE.Vector3();
  return {
    mesh: m,
    // at(s) -> position s seconds ago
    update(at, camera, seconds, width) {
      let prev = at(0);
      for (let i = 0; i <= n; i++) {
        const s = i / n * seconds;
        const p = at(s), q = at(s + seconds / n);
        tan.subVectors(p, q);
        view.subVectors(camera.position, p);
        side.crossVectors(tan, view).normalize().multiplyScalar(width * (1 - i / n * .7));
        pos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6);
        prev = p;
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}

// The envelope Clawd surfs on.
function packet() {
  const g = new THREE.Group();
  const tex = envelopeTexture();
  put(g, rbox(12.4, 1, 8.8, .4), toon('#ffd27a', { rim: 1.2, mask: 1, emissive: '#5a3000' }), [0, -.55, 0]);
  put(g, planeGeo(12, 8.4), screen(tex, { intensity: 1.05, scan: 0, mask: 1 }), [0, .02, 0], [-Math.PI / 2, 0, 0]);
  put(g, boxGeo(12.7, .22, 9.1), neon('#ff2bb0', 2, { mask: 1 }), [0, -.55, 0]);
  put(g, planeGeo(30, 20), glow('#ffb040', .26), [0, -1.4, 0], [-Math.PI / 2, 0, 0]);
  return g;
}

// ---------------------------------------------------------------- the Data Falls
function fallsShot() {
  const { scene, camera } = stage(62);
  const world = dataFalls();
  scene.add(world);
  const board = packet();
  board.scale.setScalar(.8);
  scene.add(board);
  const hero = new Clawd({ glowLift: '#200806' }).addTo(scene);
  hero.root.scale.setScalar(.86);
  const wake = trail(scene, '#ffb858', .9), wake2 = trail(scene, '#ff2bb0', .8);

  const HERO = [[0, [5, 134, 12]], [.9, [2, 88, -6]], [1.7, [-4, 14, -24]], [2.7, [-11, -22, -40]], [4.0, [8, -36, -96]], [5.3, [-9, -44, -178]], [6.4, [-2, -24, -252]], [7.1, [2, 36, -300]], [7.5, [3, 88, -325]]];
  const CAM = [[0, [10, 182, 52]], [1.3, [9, 90, 30]], [2.5, [9, 0, 10]], [3.8, [8, -16, -48]], [5.3, [-4, -28, -134]], [6.4, [3, -30, -208]], [7.5, [3, -6, -252]]];
  const AIM = [[0, [0, -30, -40]], [1.3, [-3, -26, -100]], [2.5, [-5, -24, -250]], [3.8, [1, -24, -400]], [5.3, [-1, -22, -520]], [6.4, [0, 22, -440]], [7.5, [3, 150, -380]]];
  const heroAt = t => new THREE.Vector3(...spline(t, HERO));

  return {
    scene, camera,
    frame(t, c) {
      const T = c.dur, tt = c.tt;
      const p = heroAt(tt), vel = heroAt(tt + .05).sub(heroAt(tt - .05)).multiplyScalar(10);
      setLight({
        key: '#f4d8c8', keyDir: [.45, .65, .6], shade: '#2c2478', amb: '#0a0c30', rimA: '#ffc050', rimB: '#ff3ab8', rimDirA: [-.2, -.7, -.5], rimDirB: [1, .4, -.3],
        fog: '#2e4a8e', near: 190, far: 1350, lowFog: '#c87084', lowY: -130, lowH: 190,
        points: [[[p.x - 8, p.y - 9, p.z - 2], '#ff9a40', 30, .35], [[0, 20, -800], '#ffd8a0', 520, .7], [[-60, -40, -120], '#3af0ff', 120, .55], [[70, -20, -200], '#ff2bb0', 130, .55]],
      });
      world.userData.update(t);

      const ride = smooth(1.35, 1.8, tt);           // the packet swoops up to catch him
      const bank = clamp(-vel.x * .018, -.6, .6);
      const pitch = clamp(vel.y * .006, -.45, .55);
      hero.reset();
      hero.root.position.copy(p);
      if (tt < 1.55) {
        // head first, arms out, falling past the lip of the chasm
        const k = smooth(.9, 1.55, tt);
        hero.root.rotation.set(lerp(1.95, .1, k), lerp(.2, .75, k), Math.sin(tt * 5) * .12 * (1 - k));
        hero.arm(0, .7, -.2); hero.arm(1, .7, -.2);
        hero.leg(0, -.4, -.35); hero.leg(1, -.2, -.15); hero.leg(2, .3, .15); hero.leg(3, .45, .35);
        hero.face({ glint: 1, open: 1, scale: 1.08 });
      } else {
        const land = Math.exp(-(tt - 1.55) * 6);
        hero.root.rotation.set(pitch * .6, .75, bank);
        hero.squash(1 - land * .22);
        hero.arm(0, .35 + Math.sin(tt * 3) * .12, .3); hero.arm(1, .2 - Math.sin(tt * 3) * .12, -.35);
        hero.leg(0, .1, -.3); hero.leg(1, -.1, -.1); hero.leg(2, .1, .1); hero.leg(3, -.1, .3);
        const joy = smooth(3.0, 3.2, tt) * (1 - smooth(4.4, 4.5, tt));
        hero.face(joy > .5 ? { shape: 1 } : { glint: 1, open: .95, tilt: .12, lookX: -.2 });
      }
      hero.flow.set(-vel.x * .03 + .25, -vel.y * .03 + .1, -vel.z * .03 + .2);
      if (tt < 1.4) hero.flow.set(.15, 1, .3);
      hero.flutter = 1.15;
      hero.update(tt);

      const arrive = ease.out(invLerp(.5, 1.6, tt));
      board.visible = tt > .5;
      board.position.set(p.x + (1 - arrive) * 70, p.y - .7 - (1 - arrive) * 26, p.z - (1 - arrive) * 40);
      board.rotation.set(pitch * .6, .75 + (1 - arrive) * 2.2, bank);

      const cp = spline(t, CAM), aim = spline(t, AIM);
      look(camera, cp, aim, bank * .22 * smooth(1.8, 2.6, t), lerp(70, 60, ease.inOut(invLerp(.6, 3, t))));
      for (const [w, dz, wd] of [[wake, -2.2, 2.1], [wake2, 2.2, 1.2]]) {
        w.mesh.visible = tt > 1.6;
        if (w.mesh.visible) w.update(s => heroAt(Math.max(1.55, t - s)).add(new THREE.Vector3(dz, -1.4, 3)), camera, .55, wd);
      }
      const dist = camera.position.distanceTo(p);
      return {
        focus: dist, range: 190, mis: 3.8, bloom: .66, bloomTh: .95, anam: .08, ca: .012, vig: .4, half: .17, oil: .6, oilNear: 190, oilFar: 600, oilRad: 6,
        sat: 1.16, contrast: 1.1, lift: [.008, .006, .038], rimW: 3,
        zoom: clamp(1 - t * 2.6) * .8, speedC: [.5, .55], speed: clamp(1 - t * .9) * .35,
        flash: ease.in(invLerp(T - .28, T, t)), flashCol: '#e9dcff',
      };
    },
  };
}

// ---------------------------------------------------------------- the leviathan
function leviathanShot() {
  const { scene, camera } = stage(40, 1, 6000);
  const world = skyOcean();
  scene.add(world);
  world.userData.mono.position.set(500, -470, -880);
  world.userData.mono.scale.setScalar(2.3);
  put(scene, planeGeo(420, 760), glow('#ff2bb0', .34), [500, 130, -900]);
  const beast = whale();
  scene.add(beast);
  const hero = new Clawd({ glowLift: '#2a0c08' }).addTo(scene);
  hero.root.scale.setScalar(.82);
  const ring = put(scene, planeGeo(1, 1), glow('#8ff4ff', 1.3, { shape: 3 }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const halo = put(scene, planeGeo(1, 1), glow('#ffb060', .8), [0, 0, 0]);
  const wisps = motes(260, [30, 18, 30], ['#f0e4ff', '#ffd8ec', '#bff0ff'], .5, 9);
  scene.add(wisps);

  return {
    scene, camera,
    frame(t, c) {
      const T = c.dur, tt = c.tt;
      const rise = ease.out(invLerp(0, 5.6, t));
      const breach = ease.inOut(invLerp(2.8, 6.8, t));
      beast.position.set(lerp(-24, 22, t / T), lerp(-48, -12, rise) + breach * 46, 0);
      beast.rotation.set(0, 0, lerp(.2, .11, ease.inOut(invLerp(1.5, 6.5, t))) + Math.sin(breach * Math.PI) * .07);
      beast.updateMatrixWorld(true);
      const swim = t * 1.0;
      beast.userData.update(swim);
      beast.userData.eye(ease.outBack(invLerp(2.0, 2.55, tt), 1.2) * (1 - .93 * Math.sin(clamp((tt - 3.35) / .34) * Math.PI)), -.06, .1 * smooth(2.4, 2.9, tt));
      beast.userData.life(1 + Math.exp(-Math.max(0, t - .8) * 2.2) * (t > .8 ? 1.2 : 0));

      const feet = beast.localToWorld(skinAt(.07, 0, swim));
      const fall = 1 - ease.in(invLerp(0, .8, tt));
      const land = tt > .8 ? Math.exp(-(tt - .8) * 7) : 0;
      hero.reset();
      hero.root.position.copy(feet).add(new THREE.Vector3(0, fall * 19 - .2, 0));
      hero.root.rotation.set(fall * .5, .5, beast.rotation.z * .6 - fall * .35);
      hero.squash(1 - land * .28 + fall * .1);
      if (tt < .8) {
        hero.arm(0, .9); hero.arm(1, .9);
        hero.leg(0, -.5, -.2); hero.leg(3, .5, .2);
        hero.face({ glint: 1, scale: 1.1 });
      } else if (tt < 2.15) {
        hero.breathe(tt);
        const peek = smooth(1.0, 1.35, tt);
        hero.torso.rotation.x = peek * .2;
        hero.face({ glint: 1, scale: 1.12, lookY: -peek, lookX: Math.sin(tt * 3) * .4 });
      } else if (tt < 3.0) {
        hero.root.rotation.y = lerp(.5, -.2, smooth(2.15, 2.5, tt));
        hero.torso.rotation.x = .24;
        hero.squash(1.04);
        hero.arm(0, .5); hero.arm(1, .5);
        hero.face({ glint: 1, scale: 1.22, lookY: -.9, lookX: .2 });
      } else {
        hero.breathe(tt);
        hero.root.rotation.y = lerp(-.2, .4, smooth(3.0, 3.4, tt));
        const wave = smooth(3.0, 3.2, tt) * (1 - smooth(4.4, 4.7, tt));
        hero.arm(1, wave * (.85 + Math.sin(tt * 11) * .3), wave * .2);
        hero.face(tt < 5.0 ? { shape: 1 } : { glint: 1, tilt: .18, open: .9, lookX: .35 });
      }
      const gust = smooth(2.6, 4.5, t);
      hero.flow.set(-1 - gust, .16 + fall * 2, -.1);
      hero.flutter = .55 + gust * .5;
      hero.update(tt);

      const k = invLerp(.8, 2.1, t);
      ring.visible = t > .8 && k < 1;
      ring.position.copy(feet).add(new THREE.Vector3(0, .5, 0));
      ring.scale.setScalar(6 + ease.out(k) * 52);
      ring.material.uniforms.uFade.value = 1 - k;

      // close on him, drop to meet the eye, then the long pull back
      const H = feet.clone().add(new THREE.Vector3(0, 3.4, 0));
      const A = { aim: H.clone(), off: new THREE.Vector3(9, 4.2, 26 - t * 1.2) };
      const B = { aim: H.clone().add(new THREE.Vector3(-9, -17, 16)), off: new THREE.Vector3(26, 6, 80) };
      const C = { aim: new THREE.Vector3(-22, 34, 0), off: new THREE.Vector3(170, 4, 430) };
      const D = { aim: new THREE.Vector3(70, 52, -70), off: new THREE.Vector3(40, 20, 540) };
      const blend = (a, b, u) => {
        const d = Math.exp(lerp(Math.log(a.off.length()), Math.log(b.off.length()), u));
        return { aim: a.aim.clone().lerp(b.aim, u), off: a.off.clone().normalize().lerp(b.off.clone().normalize(), u).normalize().multiplyScalar(d) };
      };
      let shot = blend(A, B, ease.inOut(invLerp(1.55, 2.7, t)));
      if (t > 3.0) shot = blend(B, C, ease.inOut(invLerp(3.0, 6.3, t)));
      if (t > 6.0) shot = blend(shot, D, ease.inOut(invLerp(6.0, T + .6, t)));
      const cam = shot.aim.clone().add(shot.off);
      look(camera, cam.toArray(), shot.aim.toArray(), lerp(-.03, 0, invLerp(0, 6, t)), 40);

      const far = camera.position.distanceTo(feet);
      halo.position.copy(feet).add(new THREE.Vector3(0, 3, -2));
      halo.quaternion.copy(camera.quaternion);
      halo.scale.setScalar(10 + far * .085);
      halo.material.uniforms.uFade.value = smooth(60, 300, far) * .9;
      hero.root.scale.setScalar(.82 * (1 + smooth(120, 480, far) * .9));
      hero.update(tt);

      wisps.position.copy(feet);
      wisps.userData.update(t, [-26, -2, 0], 1);
      wisps.material.uniforms.uFade.value = 1 - smooth(1.0, 2.4, t);

      setLight({
        key: '#ffd8ea', keyDir: [-.5, .55, .5], shade: '#2c2080', amb: '#0e0c3a', rimA: '#ffb060', rimB: '#5af4ff', rimDirA: [.2, -1, -.3], rimDirB: [-.9, .35, -.3],
        fog: '#9a64b0', near: 700, far: 3100,
        points: [[[feet.x - 4, feet.y + 2, feet.z + 8], '#8ff4ff', 22, .3], [[40, -90, 90], '#ffa850', 250, .8], [[-160, -50, 60], '#ff4ab0', 200, .6]],
      });
      world.userData.update(t);

      return {
        focus: far, range: Math.max(60, far * .9), mis: 3.6, bloom: .82, bloomTh: .93, anam: .1, ca: .01, vig: .36, half: .17,
        oil: .55 * smooth(3.0, 5.0, t), oilNear: 520, oilFar: 1300, oilRad: 7, sat: 1.15, contrast: 1.07, lift: [.01, .004, .04], rimW: 3,
        flash: 1 - smooth(0, .36, t), flashCol: '#e9dcff',
      };
    },
  };
}

export const journey = { falls: fallsShot, leviathan: leviathanShot };
