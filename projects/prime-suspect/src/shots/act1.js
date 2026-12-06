// Act 1 - the rumour: ledge, screaming screens, eyes, title, dive, run, landing.
import { block, boxGeo, cylGeo, light, look, planeGeo, put, stage, THREE, tube } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { city, glowSprite, instanced, motes } from '../sets/city.js';
import { canvasTex, rumorTexture, signTexture, wantedTexture } from '../sets/art.js';
import { custom, glow, neon, screen, setLight, toon, wetFloor } from '../gfx/materials.js';
import { bigText, burst, caption, rays, splatter, typeTag } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spring, TAU, wobble } from '../core/util.js';

// The wedge of rooftop that juts over the canyon (used at the start and the very end).
export function ledge(scene) {
  const g = new THREE.Group();
  const tri = new THREE.Shape();
  tri.moveTo(-17, -34); tri.lineTo(17, -34); tri.lineTo(2.2, 6.2); tri.lineTo(-2.2, 6.2); tri.closePath();
  const geo = new THREE.ExtrudeGeometry(tri, { depth: 3, bevelEnabled: true, bevelSize: .35, bevelThickness: .35, bevelSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -3.35, 0);
  put(g, geo, toon('#16103c', { rim: .5 }));
  // seams, cables, hatches along the roof
  for (const s of [-1, 1]) {
    light(g, [.14, .08, 36], s < 0 ? '#ff2bb0' : '#19e6ff', [s * 7.9, .08, 13], [0, s * .353, 0], .7);
    block(g, [.7, .5, 38], '#2b1d63', [s * 6.2, .2, 13], [0, s * .31, 0]);
    block(g, [.35, .35, 40], '#3a2a7a', [s * 3.0, .15, 14], [0, s * .18, 0]);
  }
  const r = rng(12);
  for (let i = 0; i < 24; i++) {
    const z = r.range(4, 30), w = 2 + z * .38;
    block(g, [r.range(.5, 1.8), r.range(.2, .8), r.range(.5, 2.2)], r.pick(['#241a58', '#35206a', '#1c1648']), [r.range(-w, w), .25, z], [0, r() * .6, 0]);
  }
  tube(g, [[-9, .3, 24], [-4, .4, 14], [-5, .3, 5], [-1.5, .3, -3], [-2.6, -7, -6.5]], .22, toon('#0d0826'));
  tube(g, [[8, .3, 28], [3, .35, 18], [3.6, .3, 6], [2.4, -3, -6.8], [3, -16, -6]], .18, toon('#2a1248'));
  block(g, [3.6, 400, 3.6], '#0c0a2a', [0, -203, 4]);
  scene.add(g);
  return g;
}

const CITY_TOP = { seed: 21, half: 250, cell: 32, baseY: -270, hMin: 70, hMax: 222, signs: 110, billboards: 18, lit: .42, boost: .92, wall: '#0c0b2e',
  clear: (x, z) => (Math.abs(x) < 46 && z > -58 && z < 60) ? 130 : (Math.abs(x) < 20 && z <= -58) ? 170 : null };

function rooftop() {
  const { scene, camera } = stage(52);
  const town = city(CITY_TOP);
  scene.add(town);
  ledge(scene);
  // big flat screens give the canyon readable shapes
  const huge = [
    ['SECURE?', '#19e6ff', true, [-52, -70, -44], 40, .55], ['RSA', '#ff2547', false, [48, -92, -50], 30, -.5],
    ['2048', '#19e6ff', true, [40, -52, -74], 34, -.3], ['KEYS', '#ff2bb0', false, [-34, -120, -78], 34, .25],
    ['LOCKED', '#ffd23c', true, [66, -120, -6], 30, -1.1], ['TRUST', '#6bff9e', false, [-66, -100, -2], 30, 1.1],
  ].map(([w, col, fill, pos, size, yaw], i) => {
    const m = put(scene, planeGeo(size, size * .5), screen(signTexture(w, col, { fill }), { intensity: 1.05, seed: i * 7 }), pos);
    m.rotation.set(-.55, yaw, 0, 'YXZ');
    m.rotation.order = 'YXZ'; m.rotation.set(-.62, yaw, 0);
    return m;
  });
  const hero = new Clawd({ glowLift: '#240a0c' }).addTo(scene);
  hero.root.scale.setScalar(1.12);
  const dust = motes(500, [40, 30, 40], ['#19e6ff', '#ff2bb0', '#ffd23c', '#ffffff'], .22, 9);
  dust.position.y = -4;
  scene.add(dust);
  const glows = [['#19e6ff', [-60, -190, -60], 190], ['#ff2bb0', [70, -200, -20], 170], ['#6b3bff', [0, -240, -110], 260]].map(([c, p, s]) => {
    const m = glowSprite(c, s, .35); m.position.set(...p); m.rotation.x = -Math.PI / 2; scene.add(m); return m;
  });
  return {
    scene, camera,
    frame(t, c) {
      setLight({
        key: '#5a4aa8', keyDir: [-.3, .9, .35], shade: '#2b1c70', rimA: '#ff1fb4', rimB: '#d6ff3c',
        rimDirA: [-1, .25, -.1], rimDirB: [1, .3, -.2], fog: '#0d0730', near: 70, far: 470, lowFog: '#2638c8', lowY: -140, lowH: 130,
        points: [[[0, 8, -22], '#19e6ff', 40, .6]],
      });
      town.userData.update(t);
      dust.userData.update(t, [1.4, 3.2, .4], .5);
      const k = ease.inOut(clamp(c.u));
      hero.reset();
      hero.root.position.set(0, 0, -1.6);
      // back to us, facing the drop - then a glance over the shoulder
      const turn = ease.outBack(invLerp(2.0, 2.45, c.tt), 1.6);
      hero.root.rotation.y = Math.PI - turn * 2.25;
      hero.breathe(c.tt, 1);
      hero.face({ glint: 1, tilt: .3 * turn, open: .9, lookX: .4 * turn });
      hero.squash(1 + wobble(c.tt - 2.0, 3, 6) * .08);
      hero.leg(0, 0, -.05); hero.leg(3, 0, .05);
      hero.flow.set(1.25 + Math.sin(t * 1.7) * .2, .42, .55);
      hero.flutter = 1.25;
      hero.update(c.tt);
      const sh = shake(t, .09, 1.4, 4);
      look(camera, [lerp(2.6, .4, k) + sh[0], lerp(33, 24, k), lerp(23, 18, k)], [lerp(-.8, 0, k), lerp(-15, -17, k), lerp(-17, -19, k)], lerp(-.12, .015, k));
      typeTag(c.g, t - .35, 'LATE NOVEMBER 2026', 84, 78, { size: 34 });
      caption(c.g, t - 1.35, 'A RUMOUR. NO PROOF.', 84, 900, { size: 66, rot: -.02 });
      return {
        focus: 32, range: 90, mis: 6.5, bloom: 1.05, bloomTh: .74, vig: .66, ca: .016, rimW: 6,
        black: 1 - smooth(0, .45, t), zoom: smooth(c.dur - .22, c.dur, t) * .9, speedC: [.5, .45],
      };
    },
  };
}

// ---------------------------------------------------------------- the rumour on every screen
function rumor() {
  const { scene, camera } = stage(46);
  const town = city({ seed: 33, half: 220, cell: 40, baseY: -60, hMin: 60, hMax: 200, signs: 80, billboards: 0, clutter: false,
    traffic: false, lit: .35, boost: .8, clear: (x, z) => (z > -95 && Math.abs(x) < 90) ? true : null });
  scene.add(town);
  const texes = [0, 1, 2, 3, 4, 5].map(rumorTexture);
  const layout = [
    // x, y, z, width, yaw, variant, appear (s)
    [0, 40, -62, 56, 0, 0, 0],
    [-47, 53, -52, 31, .5, 1, .22],
    [45, 62, -55, 34, -.46, 2, .44],
    [-40, 21, -44, 25, .6, 3, .72],
    [38, 25, -40, 28, -.55, 4, .97],
    [6, 72, -66, 36, .05, 5, 1.2],
    [-20, 79, -74, 28, .22, 0, 1.32],
    [64, 38, -62, 26, -.7, 1, 1.44],
    [-66, 33, -60, 27, .74, 2, 1.5],
    [17, 15, -54, 23, -.14, 5, 1.56],
  ];
  const boards = layout.map(([x, y, z, w, yaw, v, at], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = yaw;
    const mat = screen(texes[v], { intensity: 1.08, scan: .18, seed: i * 13 });
    const m = put(g, planeGeo(w, w * .5625), mat, [0, 0, 0]);
    put(g, boxGeo(w + 1.6, w * .5625 + 1.6, 1.2), toon('#120b30'), [0, 0, -.75]);
    light(g, [w + 1.6, .5, .5], ['#ff2bb0', '#19e6ff', '#ffd23c'][i % 3], [0, -w * .5625 / 2 - 1.2, 0]);
    block(g, [1.2, 120, 1.2], '#0c0824', [w * .3, -60 - w * .28, -1.5]);
    scene.add(g);
    return { g, mat, m, at, w };
  });
  const hero = new Clawd({ glowLift: '#14060f' }).addTo(scene);
  block(scene, [60, 3, 14], '#0b0722', [0, 5.2, 2]);
  light(scene, [60, .18, .2], '#19e6ff', [0, 6.75, -5], null, .9);
  const dust = motes(260, [50, 40, 30], ['#ff2bb0', '#19e6ff', '#ffffff'], .3, 5);
  dust.position.set(0, 30, -25);
  scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#4a3a90', keyDir: [0, .5, -1], shade: '#20145a', rimA: '#ff1f4f', rimB: '#19e6ff', fog: '#1a0b40', near: 110, far: 520,
        points: [[[0, 30, -30], '#ff2a60', 80, 1], [[-18, 14, -8], '#19e6ff', 36, .8]] });
      dust.userData.update(t, [0, -6, 2], .6);
      boards.forEach((b, i) => {
        const age = t - b.at;
        b.g.visible = age >= 0;
        const s = age < 0 ? 0 : .6 + .4 * ease.outBack(clamp(age / .18), 3);
        b.g.scale.set(s, s, 1);
        b.mat.uniforms.uGlitch.value = clamp(1 - age * 3.2) + (Math.floor(c.T * 12 + i * 3) % 11 === 0 ? .5 : 0);
        b.mat.uniforms.uInt.value = 1.08 + clamp(1 - age * 5) * 1.2;
      });
      hero.reset();
      hero.root.position.set(-13.2, 6.7, 1);
      hero.root.scale.setScalar(.72);
      hero.root.rotation.y = Math.PI + .5;
      const flinch = spring(t - .02, 2.4, 6);
      hero.squash(1 - .12 * Math.max(0, 1 - flinch));
      hero.breathe(c.tt);
      hero.flow.set(-1.3, .35, .35); hero.flutter = 1.4;
      hero.update(c.tt);
      const k = ease.out(clamp(c.u));
      const hit = boards.reduce((a, b) => a + (t >= b.at ? Math.exp(-(t - b.at) * 18) : 0), 0);
      const sh = shake(t, .45 * hit + .1, 20, 2);
      look(camera, [lerp(-5, -2, k) + sh[0], lerp(7.5, 10, k) + sh[1], lerp(36, 22, k)], [lerp(-1, 1, k), lerp(27, 34, k), -45], lerp(-.17, -.07, k));
      return { focus: 80, range: 70, mis: 12, bloom: 1.0, glitch: clamp(hit * .55) + smooth(c.dur - .2, c.dur, t), ca: .03, shake: [sh[2] * 20, 0] };
    },
  };
}

// ---------------------------------------------------------------- extreme close-up
function splitSkin() {
  return custom(/* glsl */`
    uniform float uShift;
    void main() {
      vec3 N = normalize(vN);
      float n = vnoise(vW.xy * vec2(.5, 2.2) + 3.0) * .7 + vnoise(vW.xy * vec2(2.0, 14.0)) * .3;
      float x = vW.x + (n - .5) * .55 + uShift;
      vec3 c = vec3(.855, .465, .345);                                   // Clawd orange
      c = mix(c, vec3(.45, .16, .36), smoothstep(-.7, -1.5, x));         // plum turn
      c = mix(c, vec3(.10, .24, .72), smoothstep(-1.6, -2.3, x));        // blue shadow side
      c = mix(c, vec3(.16, .80, 1.0), smoothstep(-3.0, -3.25, x));       // hard cyan light
      c = mix(c, vec3(.97, .36, .50), smoothstep(2.3, 2.45, x));         // pink bounce
      c = mix(c, vec3(1.0, .12, .70), smoothstep(3.35, 3.5, x));         // hard magenta light
      float edge = smoothstep(1.4, .0, abs(x + 1.25));
      c = mix(c, vec3(.12, .05, .26), benday(edge * .42, 13.0, .4));
      c = mix(c, c * 1.28 + .05, benday(smoothstep(.2, 2.3, x) * .3, 13.0, .4) * (1.0 - smoothstep(2.3, 2.4, x)));
      c *= .56 + .46 * smoothstep(3.2, 8.6, vW.y);
      c += (vnoise(vW.xy * vec2(1.6, 30.0)) - .5) * .06;
      vec3 V = normalize(cameraPosition - vW);
      float fres = 1.0 - max(dot(N, V), 0.0);
      c += mix(uRimB, uRimA, step(0.0, N.x)) * smoothstep(.25, .6, fres) * 1.3;
      oColor = vec4(c, 1.0);
      writeND(vW, N);
    }`, { uShift: { value: 0 } });
}

function reflection() {
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#150a3a'; g.fillRect(0, 0, W, H);
    const r = rng(8);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = r.pick(['#19e6ff', '#ff2bb0', '#ffd23c', '#ffffff', '#ff2547']);
      const w = r.range(8, 60), h = r.range(6, 90);
      g.globalAlpha = r.range(.35, 1);
      g.fillRect(r.range(0, W), r.range(H * .45, H), w * .6, h);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#ff1f4f'; g.fillRect(40, 70, 432, 200);
    g.fillStyle = '#fff'; g.font = '104px "Bangers"'; g.textAlign = 'center';
    g.fillText('AI BROKE', 256, 160); g.fillText('RSA?!', 256, 255);
  });
}

function eyes() {
  const { scene, camera } = stage(20);
  const hero = new Clawd({ scarf: true }).addTo(scene);
  const skin = splitSkin();
  hero.body.material = skin;
  hero.arms.forEach(a => { a.userData.mesh.material = skin; });
  const tex = reflection();
  const bokeh = [];
  const r = rng(3);
  for (let i = 0; i < 60; i++) {
    const m = glowSprite(r.pick(['#19e6ff', '#ff2bb0', '#ffd23c', '#6b3bff']), r.range(2, 8), r.range(.25, .8));
    m.position.set(r.range(-30, 30), r.range(-8, 24), r.range(-60, -25));
    scene.add(m); bokeh.push(m);
  }
  put(scene, planeGeo(300, 200), neon('#0b0526', 1, { fog: 0 }), [0, 0, -90]);
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#8fa8ff', keyDir: [-.7, .3, .6], rimA: '#ff1fb4', rimB: '#19e6ff', rimDirA: [1, .3, -.1], rimDirB: [-1, .2, -.1], near: 500, far: 900 });
      const tt = c.tt;
      // wide with alarm, then the lids come down
      const narrow = ease.out(invLerp(.58, .78, tt));
      hero.reset();
      hero.face({
        scale: 1.34 - narrow * .06 + wide(tt), open: 1 - narrow * .2, tilt: narrow * .4, squint: narrow * .2,
        glint: 1, refl: .9, brow: narrow > .3 ? 1 : 0, reflTex: tex, lookX: keys(tt, [[0, -.25], [.35, .25], [.6, 0]]), lookY: .05,
      });
      skin.uniforms.uShift.value = Math.sin(t * 1.4) * .35;
      hero.flow.set(-1, .3, -.4);
      hero.update(tt);
      const k = ease.out(clamp(c.u));
      const sh = shake(t, .05, 3, 7);
      look(camera, [lerp(.6, .1, k) + sh[0], 6.5 + sh[1], lerp(15.8, 13.6, k)], [0, 6.35, 2.3], lerp(.04, 0, k));
      bokeh.forEach((m, i) => { m.position.x += 0; m.material.uniforms.uFade.value = .7 + .3 * Math.sin(t * 9 + i); });
      return { focus: 11.4, range: 6, mis: 15, bloom: .45, bloomTh: .95, half: .3, ca: .03, vig: .66, flash: clamp(1 - t * 9) * .8,
        speed: smooth(.6, .85, t) * .55, speedC: [.5, .5], speedCol: '#0a0420' };
    },
  };
  function wide(tt) { return tt < .2 ? (.2 - tt) * .6 : 0; }
}

// ---------------------------------------------------------------- title slam
function title() {
  const { scene, camera } = stage(40);
  look(camera, [0, 0, 20], [0, 0, 0]);
  return {
    scene, camera,
    frame(t, c) {
      setLight({});
      const g = c.g;
      const tt = c.tt;
      const step = Math.floor(c.t * 12);
      g.fillStyle = '#05020f'; g.fillRect(0, 0, 1920, 1080);
      splatter(g, 960, 540, 1100, 420, 3 + (step % 3), '#2a1670');
      const grow = ease.outExpo(clamp(tt / .22)) * (1 + t * .09);
      const x = 960, y = 540;
      rays(g, x, y, 260, 1300, 70, 40 + step % 4, '#19e6ff', 9);
      rays(g, x, y, 300, 1200, 40, 90 + step % 3, '#ff2bb0', 12);
      burst(g, x - 26, y + 10, 800 * grow, 17, '#19e6ff', { n: 15, inner: .44, sy: .72, spin: t * .15 });
      burst(g, x + 28, y - 12, 780 * grow, 23, '#ff2bb0', { n: 14, inner: .44, sy: .74, spin: -t * .12 });
      burst(g, x, y, 720 * grow, 29, '#f4f8ff', { n: 16, inner: .46, sy: .7, spin: t * .08 });
      burst(g, x, y, 330 * grow, 31 + step % 3, '#ffe94a', { n: 18, inner: .62, sy: .6 });
      splatter(g, x, y, 900, 160, 11 + step % 3, '#0a0618');
      const slam = (at, text, yy, size, fill, dir) => {
        const k = tt - at;
        if (k < 0) return;
        const s = 1 + (1 - ease.out(clamp(k / .12))) * 2.4;
        bigText(g, text, 960 + dir * (1 - ease.out(clamp(k / .16))) * 500, yy, { size, fill, scale: s * (1 + k * .04), rot: -.055, off: 15 + (k < .15 ? 30 : 0), a: '#ff1fb4', b: '#19e6ff' });
      };
      slam(.12, 'PRIME', 405, 330, '#ffffff', -1);
      slam(.38, 'SUSPECT', 690, 345, '#ffe94a', 1);
      const hits = [.12, .38].reduce((a, h) => a + (t >= h ? Math.exp(-(t - h) * 14) : 0), 0);
      const sh = shake(t, hits * 28, 30, 5);
      return { mis: 0, bloom: .25, ca: .02 + hits * .1, half: .12, shake: [sh[0], sh[1]], overCA: 4 + hits * 14, vig: .4,
        invert: (t > .12 && t < .17) ? 1 : 0, flash: clamp(1 - t * 12), glitch: smooth(c.dur - .17, c.dur, t) };
    },
  };
}

// ---------------------------------------------------------------- the dive past the WANTED screen
function dive() {
  const { scene, camera } = stage(44);
  const wall = new THREE.Group();
  wall.rotation.set(-.2, -.42, -.34, 'YXZ');
  wall.rotation.order = 'YXZ'; wall.rotation.set(-.24, -.4, -.3);
  const bbMat = screen(wantedTexture(), { intensity: .96, scan: .1, fog: 0 });
  put(wall, new THREE.PlaneGeometry(150, 75, 1, 1), bbMat, [0, 0, 0]);
  block(wall, [158, 83, 5], '#120b34', [0, 0, -3]);
  for (let i = 0; i < 60; i++) {
    const x = -75 + (i % 30) * 5.2, y = i < 30 ? 39.5 : -39.5;
    put(wall, boxGeo(1.3, 1.3, 1), neon(i % 3 ? '#ffffff' : '#ffd23c', 2.4), [x, y, .4]);
  }
  light(wall, [200, 1.6, 1], '#ffd23c', [10, 49, -2], [0, 0, .03], 1.8);
  light(wall, [200, .8, 1], '#19e6ff', [-10, 54, -4], [0, 0, .01], 1.8);
  light(wall, [200, 1.1, 1], '#2f5bff', [0, -52, -4], [0, 0, -.02], 1.8);
  scene.add(wall);
  const town = city({ seed: 61, half: 260, cell: 44, baseY: -330, hMin: 80, hMax: 250, signs: 90, billboards: 10, traffic: true, lit: .5,
    clear: (x, z) => (z > -130 && Math.abs(x) < 160) ? 150 : null });
  town.position.z = -30;
  scene.add(town);
  const hero = new Clawd({ glowLift: '#000000' }).addTo(scene);
  hero.root.scale.setScalar(1.5);
  const cast = put(wall, planeGeo(20, 15), custom(/* glsl */`
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float a = 1.0 - smoothstep(.15, 1.0, length(p));
      if (benday(a * .55, 9.0, .5) < .5) discard;
      oColor = vec4(.07, .02, .2, 0.0); writeND(vW, normalize(vN));
    }`, {}), [0, 0, .25]);
  // datamosh shards torn off the picture along the fall
  const r = rng(77);
  const shards = Array.from({ length: 170 }, (_, i) => ({
    at: r.range(.2, 3.2), off: [r.range(-5, 5), r.range(-4, 4), r.range(-5, 3)], size: [r.range(.4, 4.2), r.range(.3, 1.6)],
    vel: [r.range(-3, 3), r.range(2, 11), r.range(-2, 2)], c: r.pick(['#19e6ff', '#ff2bb0', '#ffffff', '#ffe94a', '#2f5bff']),
  }));
  const shardMesh = instanced(planeGeo(1, 1), neon('#ffffff', 1.25, { side: THREE.DoubleSide, fog: 0 }), shards.map(s => ({ p: [0, 0, 0], s: [0, 0, 0], c: s.c })));
  scene.add(shardMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const path = t => [keys(t, [[0, -52], [.9, -27, ease.out], [2.5, 17, u => u * .6 + ease.inOut(u) * .4], [3.5, 52, ease.in]]), keys(t, [[0, 36], [.9, 17, ease.out], [2.5, -7, u => u], [3.5, -36, ease.in]]), keys(t, [[0, 46], [.9, 32], [2.5, 34], [3.5, 46]])];
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#7a60d0', keyDir: [.2, .6, .7], rimA: '#ff1fb4', rimB: '#19e6ff', fog: '#140a3e', near: 220, far: 700, lowFog: '#233ac0', lowY: -200, lowH: 150 });
      town.userData.update(t);
      const tt = c.tt, p = path(tt);
      hero.reset();
      hero.root.position.set(p[0], p[1], p[2]);
      hero.root.rotation.set(.35 + Math.sin(tt * 2.2) * .2, -.5 + tt * .55, -.55 + Math.sin(tt * 3) * .12);
      const flail = Math.sin(tt * 11);
      hero.arm(0, .75 + flail * .12, .25); hero.arm(1, .55 - flail * .12, .45);
      hero.leg(0, .5 + flail * .15, -.35); hero.leg(1, -.2, -.14); hero.leg(2, .25, .14); hero.leg(3, -.55 - flail * .15, .35);
      hero.face({ glint: 1, tilt: .34, open: .86, brow: 1 });
      hero.flow.set(-.55, .95, .1); hero.flutter = 1.7;
      hero.update(tt);
      shards.forEach((s, i) => {
        const age = tt - s.at;
        const o = path(s.at);
        if (age < 0) sc.set(0, 0, 0);
        else {
          v.set(o[0] + s.off[0] + s.vel[0] * age, o[1] + s.off[1] + 3 + s.vel[1] * age * .55, o[2] + s.off[2] + s.vel[2] * age);
          const blink = ((Math.floor(c.T * 12) + i) % 5 === 0) ? 0 : 1;
          const life = clamp(1.5 - age) * blink;
          sc.set(s.size[0] * life, s.size[1] * life, 1);
        }
        shardMesh.setMatrixAt(i, m4.compose(v, q.identity(), sc));
      });
      shardMesh.instanceMatrix.needsUpdate = true;
      const late = smooth(2.7, 3.45, t);
      bbMat.uniforms.uGlitch.value = (Math.floor(t * 12) % 13 === 3 ? .4 : 0) + late;
      cast.position.copy(wall.worldToLocal(hero.root.position.clone()));
      cast.position.z = .25; cast.position.x += 7; cast.position.y -= 3;
      const k = clamp(c.u);
      const sh = shake(t, .35, 6, 9);
      look(camera, [lerp(-2, 9, ease.inOut(k)) + sh[0], lerp(7, -2, k) + sh[1], lerp(150, 116, ease.out(k))], [lerp(4, 9, k), lerp(2, -3, k), 0], lerp(.07, -.11, ease.inOut(k)));
      caption(c.g, t - .45, ['THE INTERNET', 'PICKED A SUSPECT.'], 90, 760, { size: 70, out: 3.4 });
      return { focus: camera.position.distanceTo(hero.root.position), range: 46, mis: 6.5, bloom: .75, ca: .012 + late * .05, glitch: late * .9 + (t > 1.28 && t < 1.42 ? .45 : 0),
        zoom: clamp(1 - t * 4) * .9, speed: .18, speedC: [.55, .5], flash: (t > 1.28 && t < 1.33) ? .5 : 0, flashCol: '#ff1f6a' };
    },
  };
}

// ---------------------------------------------------------------- flat cyan side run
function skylineTex(seed, body, shade, win, o = {}) {
  const { hMin = .25, hMax = .8, detail = true } = o;
  return canvasTex(4096, 1024, (g, W, H) => {
    const r = rng(seed);
    let x = 0;
    while (x < W) {
      const w = Math.min(r.range(90, 260), W - x), h = H * r.range(hMin, hMax), y = H - h;
      g.fillStyle = body; g.fillRect(x, y, w + 1, h);
      g.fillStyle = shade;
      g.fillRect(x + w * r.range(.55, .8), y, w * .45, h);
      const kind = r.int(0, 4);
      if (kind === 0) { g.fillStyle = body; g.fillRect(x + w * .45, y - r.range(40, 160), 8, 170); }
      if (kind === 1) { g.fillStyle = body; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x + w / 2, y - r.range(60, 130)); g.lineTo(x + w, y + 2); g.fill();
        g.fillStyle = shade; g.beginPath(); g.moveTo(x + w / 2, y - 50); g.lineTo(x + w * .8, y + 2); g.lineTo(x + w * .35, y + 2); g.fill(); }
      if (kind === 2) { g.fillStyle = body; g.fillRect(x + w * .15, y - 50, w * .5, 52); g.fillStyle = shade; for (let i = 0; i < 6; i++) g.fillRect(x + w * .18 + i * w * .075, y - 42, w * .035, 34); }
      if (detail) {
        g.fillStyle = win;
        const mode = r.int(0, 2);
        if (mode === 0) for (let yy = y + 22; yy < H; yy += 24) g.fillRect(x + 10, yy, w * .5, 7);
        else if (mode === 1) for (let xx = x + 12; xx < x + w * .55; xx += 18) g.fillRect(xx, y + 20, 6, h);
        else for (let yy = y + 20; yy < H; yy += 26) for (let xx = x + 12; xx < x + w - 14; xx += 22) if (r() < .5) g.fillRect(xx, yy, 10, 12);
        g.fillStyle = shade; g.fillRect(x, y, w, 8);
      }
      x += w + r.range(-20, 14);
    }
  });
}

function run() {
  const { scene, camera } = stage(24);
  const layers = [
    { z: -90, y: 5, tex: skylineTex(4, '#10135e', '#080a38', '#3a2bd0', { hMin: .4, hMax: .98 }), speed: 6, scale: 1.9 },
    { z: -55, y: -9, tex: skylineTex(9, '#1a2bb8', '#0d1470', '#ff2bb0', { hMin: .3, hMax: .92 }), speed: 12, scale: 1.35 },
    { z: -25, y: -17, tex: skylineTex(14, '#2457f0', '#14249c', '#19e6ff', { hMin: .2, hMax: .7 }), speed: 24, scale: 1.0 },
    { z: -4, y: -23, tex: skylineTex(23, '#12eaff', '#1536d8', '#1750e0', { hMin: .18, hMax: .55 }), speed: 46, scale: .82 },
  ];
  const sky = put(scene, planeGeo(600, 340), custom(/* glsl */`
    void main() {
      vec3 c = mix(vec3(.04, .12, .62), vec3(.02, .01, .16), smoothstep(.35, .75, vUv.y));
      c = mix(vec3(.06, .72, .95), c, smoothstep(.28, .48, vUv.y));
      c = mix(c, c * 1.5 + vec3(.1, 0.0, .15), benday(smoothstep(.6, .3, vUv.y) * .5, 10.0, .3));
      vec2 id = floor(vUv * vec2(420.0, 240.0));
      c += step(.992, h21(id)) * step(.55, vUv.y) * mix(vec3(.2, .9, 1.0), vec3(1.0, .2, .8), h21(id + 5.0));
      oColor = vec4(c, 0.0); oNormal = vec4(0.0, 0.0, 1.0, 5000.0);
    }`, {}), [0, 10, -130]);
  const strips = layers.map(L => {
    const w = 230 * L.scale, h = w / 4;
    const mat = custom(/* glsl */`
      uniform sampler2D uMap; uniform float uOff;
      void main() {
        vec4 c = texture(uMap, vec2(fract(vUv.x + uOff), vUv.y));
        if (c.a < .5) discard;
        oColor = vec4(c.rgb, 0.0); writeND(vW, vec3(0.0, 0.0, 1.0));
      }`, { uMap: { value: L.tex }, uOff: { value: 0 } });
    L.tex.generateMipmaps = true;
    put(scene, planeGeo(w, h), mat, [0, L.y, L.z]);
    return { ...L, mat, w };
  });
  const hero = new Clawd({ glowLift: '#1c0806' }).addTo(scene);
  hero.root.scale.setScalar(.92);
  const near = new THREE.Group(); scene.add(near);
  {
    const r = rng(44);
    for (let i = 0; i < 9; i++) {
      const g2 = new THREE.Group(); g2.position.set(i * 34 - 90, r.range(-16, -10), r.range(9, 17));
      block(g2, [r.range(.5, 1.1), r.range(10, 17), .8], '#050522', [0, 0, 0]);
      block(g2, [r.range(3, 6), .5, .8], '#050522', [0, r.range(3, 6), 0]);
      light(g2, [.5, .5, .5], r.pick(['#ff2547', '#19e6ff']), [0, 8.4, .5], null, 2.4);
      near.add(g2);
    }
  }
  const lines = [0, 1].map(i => {
    const core = put(scene, boxGeo(120, .22, .22), neon(i ? '#ff2bb0' : '#ff6fd0', 2.4), [-52, 0, i ? -2.4 : 2.4]);
    const halo = put(scene, planeGeo(124, 3.4), glow('#ff1f9a', .8, { shape: 1 }), [-52, 0, i ? -2.5 : 2.6]);
    return [core, halo];
  });
  const sparks = motes(240, [40, 14, 6], ['#ffffff', '#ff6fd0', '#19e6ff'], .3, 31);
  scene.add(sparks);
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#ffd9c6', keyDir: [.2, .55, .8], shade: '#6a2a9c', rimA: '#19e6ff', rimB: '#ffffff', rimDirA: [-1, -.1, .1], rimDirB: [.7, .9, .1], near: 400, far: 900 });
      strips.forEach((L, i) => { L.mat.uniforms.uOff.value = (t * L.speed / L.w) % 1; });
      sparks.userData.update(t, [-46, 0, 0], .2);
      near.position.x = 60 - t * 92;
      const tt = c.tt;
      // one hop on the third beat
      const hop = Math.max(0, Math.sin(clamp((tt - .92) / .66) * Math.PI));
      hero.reset();
      hero.root.position.set(5 + Math.sin(tt * 2) * .8 + tt * 1.4, -.2 + hop * 6.2, 0);
      hero.root.rotation.set(0, 1.0, 0);
      if (hop > .05) {
        hero.leg(0, -1.0); hero.leg(1, -.7); hero.leg(2, .8); hero.leg(3, 1.05);
        hero.arm(0, .6, -.9); hero.arm(1, .9, 1.0);
        hero.squash(1 + hop * .08);
      } else {
        hero.run(tt * 2.5, 1);
        hero.squash(1 - wobble(tt - 1.58, 3, 7) * .18);
      }
      hero.torso.rotation.x = .24;
      hero.face({ glint: 1, tilt: .36, open: .82, brow: 1, lookX: .3 });
      hero.flow.set(-1.6, .1 - hop * .5, 0); hero.flutter = 1.1;
      hero.update(tt);
      lines.forEach(([core, halo], i) => {
        const wig = Math.sin(t * 30 + i * 2) * .09;
        core.position.y = -.35 + wig; halo.position.y = -.35 + wig;
      });
      const sh = shake(t, .22, 11, 12);
      look(camera, [lerp(-3, 4, c.u) + sh[0], 5 + sh[1] + hop * 1.6, lerp(66, 56, ease.out(c.u))], [lerp(-1, 4, c.u), 2.2 + hop * 1.4, 0], .02);
      return { focus: 60, range: 30, mis: 8, bloom: .55, bloomTh: .95, exposure: .96, sat: 1.18, half: .3, ca: .018, smear: 5, smearDir: [1, 0], glitch: clamp(1 - t * 6) * .7, lift: [.0, .01, .05] };
    },
  };
}

// ---------------------------------------------------------------- feet hit the floor
function land() {
  const { scene, camera } = stage(38);
  put(scene, new THREE.PlaneGeometry(400, 400), wetFloor({ base: '#14505a', streaks: [[-26, -40, 3, '#ff2547'], [18, -52, 5, '#ff7a2c'], [34, -30, 2.2, '#ff2bb0'], [-48, -20, 2.5, '#19e6ff'], [0, -70, 7, '#c01830']] }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  put(scene, planeGeo(400, 200), neon('#10061e', 1, { fog: 0 }), [0, 90, -90]);
  block(scene, [200, 9, 4], '#1c0d30', [0, 4.5, -60]);
  light(scene, [34, 5.2, .5], '#ff5a30', [30, 15, -62], null, 1.25);
  light(scene, [18, .5, .5], '#ff2547', [-34, 10, -58], null, 2);
  const pipe = toon('#1f5a4a', { rim: 1 });
  for (const [x, h] of [[-40, 30], [-35, 22], [44, 34], [51, 18]]) put(scene, cylGeo(1.3, 1.3, h, 14), pipe, [x, h / 2, -52]);
  tube(scene, [[-90, 16, -55], [-30, 12, -55], [10, 14, -56], [90, 11, -55]], .7, toon('#2a1448'));
  tube(scene, [[-90, 22, -57], [-40, 20, -57], [20, 24, -58], [90, 19, -57]], .45, toon('#12303a'));
  {
    const r = rng(91);
    for (let i = 0; i < 26; i++) {   // crates, drums and cable reels stacked along the back wall
      const x = r.range(-70, 70), z = r.range(-52, -34);
      if (Math.abs(x) < 9) continue;
      if (r() < .5) block(scene, [r.range(4, 9), r.range(3, 8), r.range(3, 6)], r.pick(['#2c1650', '#143848', '#401632']), [x, 2.5, z], [0, r.range(-.4, .4), 0]);
      else {
        const h = r.range(4, 7);
        put(scene, cylGeo(2, 2, h, 14), toon(r.pick(['#1c4a58', '#4a1c58', '#58281c'])), [x, h / 2, z]);
        light(scene, [3.4, .22, .1], r.pick(['#19e6ff', '#ff2bb0', '#ffd23c']), [x, h * .7, z + 2.02], null, 1.3);
      }
    }
    for (let x = -80; x <= 80; x += 5) block(scene, [.35, 40, .35], '#170a2c', [x, 20, -64]);
    for (let y = 8; y <= 40; y += 8) block(scene, [180, .35, .35], '#170a2c', [0, y, -64]);
    for (const [x, y, col, word] of [[-44, 30, '#19e6ff', 'KEYS'], [12, 34, '#ff2bb0', 'SERVER ROOM'], [52, 28, '#ffd23c', 'B-2']])
      put(scene, planeGeo(18, 9), screen(signTexture(word, col), { intensity: .85, seed: x }), [x, y, -62]);
  }
  const hero = new Clawd({ glowLift: '#1c0608' }).addTo(scene);
  const r = rng(5);
  const sparkGeo = boxGeo(1, 1, 1);
  const sparks = Array.from({ length: 150 }, () => ({ v: [r.range(2, 34), r.range(3, 22), r.range(-8, 14)], x: r.range(-5, 5), z: r.range(-1.5, 2.5), at: r.range(.3, .66), size: r.range(.05, .17), c: r.pick(['#ffd23c', '#ff7a2c', '#ffffff', '#ffd23c']) }));
  const sparkMesh = instanced(sparkGeo, neon('#ffffff', 1.7), sparks.map(s => ({ p: [0, -5, 0], s: [0, 0, 0], c: s.c })));
  scene.add(sparkMesh);
  const dust = Array.from({ length: 22 }, (_, i) => {
    const m = glowSprite(i % 3 ? '#3a9c8c' : '#c06050', 4, .5); scene.add(m);
    return { m, a: r.range(0, TAU), sp: r.range(6, 22), y: r.range(.3, 1.8) };
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(1, 0, 0);
  const HIT = .25;
  const heroX = t => t < HIT ? -7 : -7 + 11 * ease.out(invLerp(HIT, .95, t));
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#e8b0c0', keyDir: [.15, .7, .65], shade: '#46186a', amb: '#0a1420', rimA: '#ff1fb4', rimB: '#ff7a2c', rimDirA: [-1, .2, -.1], rimDirB: [1, .4, -.4], fog: '#16081e', near: 60, far: 220,
        points: [[[26, 14, -30], '#ff5a30', 70, .9], [[-24, 8, 6], '#ff1fb4', 40, .7]] });
      const tt = c.tt;
      const fall = ease.in(invLerp(0, HIT, tt));
      hero.reset();
      hero.root.position.set(heroX(tt), lerp(17, 0, fall), 0);
      hero.root.rotation.set(0, .32, 0);
      const after = tt - HIT;
      if (after < 0) { hero.squash(1.14); hero.leg(0, .2, -.3); hero.leg(3, -.2, .3); hero.arm(0, .9); hero.arm(1, .9); }
      else {
        hero.squash(1 - Math.exp(-after * 7) * .34 + wobble(after, 2.6, 5) * .06);
        hero.torso.rotation.z = .16 * Math.exp(-after * 2);
        hero.leg(0, .0, -.42); hero.leg(1, .1, -.2); hero.leg(2, -.1, .04); hero.leg(3, 0, .18);
        hero.arm(0, -.42, .5); hero.arm(1, .45 * Math.exp(-after * 3) - .1, -.4);
      }
      hero.face({ glint: 1, tilt: .4, open: .72, brow: 1 });
      hero.flow.set(-1.1, after < .12 ? 1.4 : .25, -.2); hero.flutter = 1.5;
      hero.update(tt);
      sparks.forEach((s, i) => {
        const age = t - s.at;
        if (age < 0 || age > .75) { sc.set(0, 0, 0); v.set(0, -5, 0); }
        else {
          const x = heroX(s.at) - 3.5 + s.x * .4 + s.v[0] * age * -.8;
          let y = s.v[1] * age - 34 * age * age;
          if (y < 0) y = -y * .35;
          v.set(x, y + .1, s.z + s.v[2] * age);
          const dir = new THREE.Vector3(-s.v[0] * .8, s.v[1] - 68 * age, s.v[2]).normalize();
          q.setFromUnitVectors(up, dir);
          sc.set(s.size * 12 * (1 - age), s.size, s.size);
        }
        sparkMesh.setMatrixAt(i, m4.compose(v, q, sc));
      });
      sparkMesh.instanceMatrix.needsUpdate = true;
      dust.forEach(d => {
        const age = t - HIT;
        const reach = d.sp * (1 - Math.exp(-Math.max(0, age) * 3.5)) * .6;
        d.m.position.set(-7 + Math.cos(d.a) * reach, d.y + Math.max(0, age) * 1.8, Math.sin(d.a) * reach * .5 + 1);
        d.m.scale.setScalar(2 + reach * .6);
        d.m.material.uniforms.uFade.value = age < 0 ? 0 : Math.exp(-age * 3);
      });
      const hit = t > HIT ? Math.exp(-(t - HIT) * 9) : 0;
      const sh = shake(t, hit * 1.2, 26, 3);
      look(camera, [5 + sh[0], 1.5 + sh[1], 19.5 - c.u * 2.5], [heroX(t) * .55 + 1, 4.6, 0], -.09, 40);
      return { focus: 18, range: 10, mis: 12, bloom: .8, paint: .35, zoom: hit * .5, speedC: [.4, .75], flash: (t > HIT && t < HIT + .045) ? .6 : 0, shake: [sh[2] * 12, 0] };
    },
  };
}

export const act1 = { rooftop, rumor, eyes, title, dive, run, land };
