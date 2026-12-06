// Act 2 - the lock that really did break: hideout, factor-fork, leap, impact, split.
import { block, boxGeo, chain, cylGeo, light, look, planeGeo, put, rbox, stage, THREE, tube } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { glowSprite, instanced, motes } from '../sets/city.js';
import { canvasTex, digitRows, labelTexture, numberStone, paintTerminal, terminalTexture } from '../sets/art.js';
import { custom, glow, neon, screen, setLight, toon, wetFloor } from '../gfx/materials.js';
import { bigText, burst, caption, rays, sfx, splatter, typeTag, FONT, font } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spring, TAU, wobble } from '../core/util.js';

const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), ee = new THREE.Euler();

// ---------------------------------------------------------------- the hideout
function den() {
  const { scene, camera } = stage(46);
  const wood = '#1c1840', steel = '#2a2c64', dark = '#120f2e';
  put(scene, new THREE.PlaneGeometry(300, 300), wetFloor({ base: '#15163a', rough: .6, streaks: [[-4, -46, 5, '#12b8e8'], [5, -46, 3, '#19e6ff'], [-26, 2, 4, '#ff1f4f'], [30, -20, 2, '#2f5bff']] }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  // back wall and brick courses
  block(scene, [180, 90, 2], '#161236', [0, 45, -54]);
  {
    const r = rng(2), bricks = [];
    for (let y = 1; y < 60; y += 2.4) for (let x = -80; x < 80; x += 6) if (r() < .35) bricks.push({ p: [x + (Math.floor(y) % 2) * 3, y, -52.8], s: [5.4, 1.9, .5], c: r.pick(['#1f1a48', '#2a1c50', '#17153c']) });
    scene.add(instanced(boxGeo(1, 1, 1), toon('#ffffff'), bricks));
  }
  // mezzanine on both sides with railings
  for (const side of [-1, 1]) {
    block(scene, [34, 1.4, 20], wood, [side * 29, 23, -42]);
    light(scene, [34, .2, .2], side < 0 ? '#2f5bff' : '#ff2547', [side * 29, 22.2, -31.9], null, 1.2);
    block(scene, [34, .5, .5], steel, [side * 29, 29.4, -32.2]);
    for (let i = 0; i < 17; i++) block(scene, [.28, 5.6, .28], steel, [side * 29 - 16 + i * 2, 26.5, -32.2]);
    for (const x of [13, 29, 44]) block(scene, [1.5, 23, 1.5], steel, [side * x, 11.5, -33]);
    // server racks underneath
    for (let k = 0; k < 4; k++) {
      const x = side * (16 + k * 7.5);
      block(scene, [6.4, 17, 4], dark, [x, 8.5, -46]);
      const r = rng(40 + k + side);
      for (let y = 1.4; y < 16; y += 1.5) {
        block(scene, [5.8, .3, .3], steel, [x, y + .7, -43.9]);
        for (let i = 0; i < 6; i++) if (r() < .45) light(scene, [.3, .22, .1], r.pick(['#19e6ff', '#6bff9e', '#ff2bb0', '#ffd23c']), [x - 2.3 + i * .9, y, -43.9], null, 1.7);
      }
    }
  }
  // stairs
  for (let i = 0; i < 14; i++) { block(scene, [9, .6, 2.2], wood, [-22 - i * .4, 1 + i * 1.6, -22 - i * 1.5]); light(scene, [9, .08, .08], '#4a3bb0', [-22 - i * .4, 1.35 + i * 1.6, -20.9 - i * 1.5], null, 1); }
  // red window high up
  put(scene, planeGeo(26, 26), neon('#a80c30', 1.0, { fog: .2 }), [3, 40, -52.4]);
  for (let i = -2; i <= 2; i++) { block(scene, [.7, 26, .6], '#1a0826', [3 + i * 5.2, 40, -52]); block(scene, [26, .7, .6], '#1a0826', [3, 40 + i * 5.2, -52]); }
  block(scene, [90, 2.2, 3], dark, [0, 56, -40]);
  tube(scene, [[-60, 50, -30], [-20, 44, -40], [10, 52, -44], [60, 46, -30]], 1.0, toon('#241a58'));
  // the big screen and speaker stacks either side
  const rows = digitRows(40, 64, 896);
  const term = terminalTexture('number field sieve', rows.slice(0, 15), { big: 'RSA-896' });
  put(scene, planeGeo(24, 15), screen(term, { intensity: 1.05, scan: .2, fog: 0 }), [0, 11.4, -46]);
  block(scene, [26, 17, 1.4], dark, [0, 11.4, -47]);
  for (const side of [-1, 1]) {
    block(scene, [6, 15, 5], '#17143a', [side * 17.6, 7.5, -40]);
    for (const [y, r] of [[3.6, 2.2], [8.4, 2.2], [12.6, 1.2]]) {
      put(scene, new THREE.TorusGeometry(r, .35, 10, 24), toon('#35357a'), [side * 17.6, y, -37.4]);
      put(scene, new THREE.ConeGeometry(r * .8, 1, 20), toon('#0c0a22'), [side * 17.6, y, -37.8], [Math.PI / 2, 0, 0]);
    }
  }
  for (const [x, z, h] of [[12, -34, 4], [18, -26, 6], [24, -30, 9]]) block(scene, [7, h, 6], '#241748', [x, h / 2, z], [0, .3, 0]);
  chain(scene, [10, 60, -18], [10, 22, -18], 1.4);
  put(scene, new THREE.TorusGeometry(1.6, .4, 8, 16, 4.4), toon('#34306a'), [10, 21, -18], [0, 0, .4]);
  // foreground: a hanging cocoon of salvaged GPUs lashed with red cable
  const cocoon = new THREE.Group(); cocoon.position.set(-16.5, 32, -4); scene.add(cocoon);
  chain(cocoon, [0, 14, 0], [0, -11, 0], 1.25, '#7a1430');
  const body = new THREE.Group(); body.position.y = -22; cocoon.add(body);
  {
    const r = rng(15);
    for (let i = 0; i < 9; i++) {
      const slab = new THREE.Group(); slab.position.set(r.range(-.8, .8), 9 - i * 2.3, r.range(-.6, .6)); slab.rotation.y = r.range(-.7, .7); body.add(slab);
      block(slab, [7.2, 2, 4.4], r.pick(['#4a1030', '#5c1634', '#3a0c2c']), [0, 0, 0]);
      for (const x of [-1.8, 1.8]) put(slab, new THREE.TorusGeometry(.72, .13, 6, 14), toon('#a82848'), [x, 0, 2.24]);
      light(slab, [.5, .18, .1], '#ff2547', [3, .5, 2.22], null, 2.2);
    }
    for (let i = 0; i < 16; i++) {
      const y = 9 - i * 1.25;
      put(body, new THREE.TorusGeometry(4.5 + r() * .4, .13, 5, 28), neon('#ff2547', .55 + r() * .5), [0, y, 0], [Math.PI / 2 + r.range(-.2, .2), r.range(-.2, .2), 0]);
    }
  }
  // foreground right: the dark back of a chair and a monitor edge
  put(scene, new THREE.SphereGeometry(9, 28, 20), toon('#141040', { rim: 1.4 }), [19, 5, 8], null, [1, 1.5, .8]);
  put(scene, new THREE.TorusGeometry(11, 3.2, 12, 36, Math.PI), toon('#181246', { rim: 1.4 }), [22, -3, 12], [0, -.4, .35]);
  const hero = new Clawd({ glowLift: '#000000' }).addTo(scene);
  hero.skin.uniforms.uColor.value.set('#3a1830');
  const dust = motes(380, [22, 16, 16], ['#7adcff', '#ffffff', '#ff6fa0'], .2, 71);
  dust.position.set(0, 14, -26);
  scene.add(dust);
  const beam = put(scene, planeGeo(30, 40), glow('#0f7fb8', .16, { shape: 2 }), [0, .5, -26], [-Math.PI / 2, 0, 0]);
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#3a3a8c', keyDir: [-.5, .7, .4], shade: '#1c1250', amb: '#060418', rimA: '#ff1f4f', rimB: '#19e6ff', rimDirA: [-1, .15, -.2], rimDirB: [1, .5, -.5], fog: '#0b0620', near: 80, far: 240,
        points: [[[0, 12, -38], '#14c8ff', 38, 1.1], [[-20, 12, 6], '#ff1f4f', 34, 1.2], [[3, 36, -42], '#ff1f40', 34, .9], [[22, 14, 4], '#2f5bff', 30, .8]] });
      dust.userData.update(t, [.2, -.5, .3], .6);
      cocoon.rotation.z = Math.sin(t * 1.7 + .5) * .028;
      const tt = c.tt;
      hero.reset();
      hero.root.position.set(0, 0, -32);
      const turn = ease.inOut(invLerp(1.5, 1.9, tt));
      hero.root.rotation.y = Math.PI * (1 - turn) + .05;          // studying the screen, then turns to us
      hero.breathe(tt, 1.2);
      hero.face({ glint: turn, tilt: .38 * turn, open: .82 });
      hero.flow.set(-.5, -.7, .3); hero.flutter = .5;
      hero.update(tt);
      const scroll = Math.floor(tt * 12) % 25;
      term.userData.repaint((g, w, h) => paintTerminal(g, w, h, 'number field sieve', rows.slice(scroll, scroll + 15), 'RSA-896'));
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(6, .8, k), lerp(17.5, 12, k), lerp(40, 17, k)], [lerp(-1, 0, k), lerp(13, 10, k), -40], lerp(-.05, 0, k));
      typeTag(c.g, t - .35, 'SEPTEMBER 2026', 86, 76, { size: 32 });
      caption(c.g, t - .8, 'ONE LOCK DID OPEN. CLAWD HELPED.', 1830, 930, { align: 'right', size: 54 });
      return { focus: 58, range: 24, mis: 11, bloom: 1.05, vig: .68, ca: .02, glitch: clamp(1 - t * 5) * .6 };
    },
  };
}

// ---------------------------------------------------------------- the factor-fork clamps on
function arm() {
  const { scene, camera } = stage(34);
  const backdrop = put(scene, planeGeo(260, 150), custom(/* glsl */`
    uniform float uPow;
    void main() {
      vec2 p = vUv;
      vec3 c = mix(vec3(.02, .10, .14), vec3(.24, .08, .46), smoothstep(.2, .85, p.x + (p.y - .5) * .5));
      c = mix(c, vec3(.55, .30, .75), smoothstep(.72, 1.0, p.y) * smoothstep(.5, .9, p.x));
      float slats = step(.5, fract(p.y * 34.0)) * smoothstep(.55, .9, p.x);
      c *= 1.0 - slats * .18;
      float boxes = step(.62, h21(floor(p * vec2(18.0, 7.0)))) * step(p.x, .45);
      c = mix(c, c * 1.9 + vec3(0.0, .05, .03), boxes * .5);
      c += vec3(.5, .05, .45) * uPow * exp(-length((p - vec2(.42, .45)) * vec2(1.7, 1.0)) * 5.0);
      oColor = vec4(c, 0.0); oNormal = vec4(0.0, 0.0, 1.0, 140.0);
    }`, { uPow: { value: 0 } }), [0, 0, -80]);
  const hero = new Clawd({ glowLift: '#000000' }).addTo(scene);
  hero.skin.uniforms.uColor.value.set('#c0603e');
  const gears = motes(160, [24, 16, 10], ['#ff2bb0', '#ff9ade', '#19e6ff'], .26, 13);
  scene.add(gears);
  const arcs = Array.from({ length: 7 }, () => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), neon('#ffb8f0', 3.2));
    m.frustumCulled = false; scene.add(m); return m;
  });
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      const charge = ease.in(invLerp(1.25, 2.9, t));
      setLight({ key: '#6a78ff', keyDir: [-.7, .6, .4], shade: '#2c1260', rimA: '#ff1fb4', rimB: '#2f7bff', rimDirA: [.5, .8, -.2], rimDirB: [-1, .1, -.2], near: 300, far: 600,
        points: [[[5, 4.5, 8], '#ff1fb4', 18, .35 + charge * 1.5], [[-12, 12, 8], '#19c8ff', 30, .8]] });
      backdrop.material.uniforms.uPow.value = .25 + charge * .8;
      gears.position.set(5, 6, 3);
      gears.userData.update(t, [-3 - charge * 14, 2, 0], .4);
      const cuffIn = ease.in(invLerp(0, .42, tt));
      const snap = invLerp(1.0, 1.18, tt);
      hero.reset();
      hero.root.rotation.set(0, -.36, 0);
      hero.arm(1, lerp(-.2, .42, ease.out(invLerp(0, .5, tt))), .06 + wobble(tt - .42, 3, 7) * .1);
      hero.arm(0, -.3, .5);
      hero.gaunt(true, ease.outBack(snap, 3.2), charge, tt);
      hero.gauntlet.position.x = .9 + (1 - cuffIn) * 13;
      hero.face({ glint: 1, tilt: .4, open: .75, brow: 1, lookX: .9, lookY: .25 });
      hero.flow.set(-1, .1 + charge * .6, -.2); hero.flutter = .6 + charge;
      hero.update(tt);
      // crackling arcs across the coils
      hero.gauntlet.updateMatrixWorld(true);
      const r = rng(Math.floor(c.T * 12) + 5);
      arcs.forEach((a, i) => {
        a.visible = charge > .12 && r() < charge + .15;
        if (!a.visible) return;
        const ang = r() * TAU, pts = [];
        for (let k = 0; k <= 6; k++) {
          const x = .4 + k * .45 + r.range(-.2, .2), an = ang + k * .35 + r.range(-.35, .35), rad = 1.9 + r.range(-.2, 1.0) * Math.sin(k / 6 * Math.PI);
          pts.push(hero.gauntlet.localToWorld(new THREE.Vector3(x, Math.cos(an) * rad, Math.sin(an) * rad)));
        }
        a.geometry.dispose();
        a.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 18, .035, 4, false);
      });
      const clunk = (tt > .42 ? Math.exp(-(t - .42) * 10) : 0) + (t > 1.12 ? Math.exp(-(t - 1.12) * 10) : 0);
      const sh = shake(t, clunk * .35 + charge * .07, 28, 8);
      const k = ease.inOut(clamp(c.u));
      // frame the gauntlet itself, from just below and to the side of the blades
      const mid = hero.arms[1].localToWorld(new THREE.Vector3(4.6, 0, 0));
      look(camera, [mid.x + lerp(-.5, 3.2, k) + sh[0], mid.y + lerp(-2.6, -1.0, k) + sh[1], mid.z + lerp(18.5, 15.5, k)], [mid.x - lerp(1.2, .4, k), mid.y + lerp(-.3, .3, k), mid.z], lerp(-.14, -.05, k), 36);
      // counter
      const n = Math.max(1, Math.round(Math.pow(2048, ease.inOut(invLerp(1.2, 2.55, t)))));
      if (t > 1.15) {
        const g = c.g;
        g.save(); g.translate(1500, 868); g.rotate(-.035);
        bigText(g, String(n).padStart(4, '0'), 0, 0, { size: 190, face: FONT.heavy, fill: '#ffffff', off: 8 + (n === 2048 ? wobble(t - 2.55, 6, 8) * 40 : 0), skew: -.12 });
        bigText(g, 'GPUs', 0, 130, { size: 76, fill: '#ffe94a', off: 5 });
        bigText(g, 'UP TO', 0, -124, { size: 62, fill: '#19e6ff', off: 4 });
        g.restore();
      }
      sfx(c.g, t - .42, 'CLUNK', 1500, 270, { size: 130, back: '#19e6ff', dur: .5 });
      sfx(c.g, t - 1.1, 'SHNK!', 1440, 300, { size: 150, dur: .55 });
      typeTag(c.g, t - .55, 'CLAUDE PORTED THE SIEVE TO GPUs', 86, 960, { size: 32 });
      return { focus: 16, range: 8, mis: 13, bloom: .62 + charge * .22, bloomTh: .9, exposure: .94, ca: .018 + clunk * .05, zoom: smooth(2.8, 3, t), speedC: [.55, .5], speed: charge * .3 };
    },
  };
}

// a graphics card: slab, two fans, a lit edge
function gpuCard() {
  const g = new THREE.Group();
  block(g, [2.8, 1.25, .35], '#1d4a52', [0, 0, 0]);
  for (const x of [-.68, .68]) { put(g, new THREE.TorusGeometry(.46, .09, 5, 14), toon('#0a1c24'), [x, 0, .2]); light(g, [.8, .09, .06], '#6bffd0', [x, 0, .22], [0, 0, .8], 1.4); light(g, [.8, .09, .06], '#6bffd0', [x, 0, .22], [0, 0, -.8], 1.4); }
  light(g, [2.8, .09, .4], '#19e6ff', [0, .66, 0], null, 2);
  return g;
}

function flareOrb(scene, pos, size, color) {
  const g = new THREE.Group(); g.position.set(...pos);
  const halo = glowSprite(color, size * 1.5, .75); g.add(halo);
  const core = glowSprite('#eafff6', size * .34, 1.7); g.add(core);
  const rings = [glowSprite(color, size * 1.15, .55, 3), glowSprite('#c02bff', size * 1.22, .22, 3)];
  rings.forEach(r => g.add(r));
  const s1 = glowSprite('#d6fff4', 1, 1.2, 1); s1.scale.set(size * 1.5, size * .09, 1); g.add(s1);
  const s2 = glowSprite('#d6fff4', 1, .8, 1); s2.scale.set(size * 1.0, size * .06, 1); s2.rotation.z = 1.18; g.add(s2);
  scene.add(g);
  return { g, parts: [halo, core, ...rings, s1, s2], s2 };
}

// ---------------------------------------------------------------- flare-orb leap
function leap() {
  const { scene, camera } = stage(40);
  put(scene, planeGeo(600, 340), neon('#02080c', 1, { fog: 0 }), [0, 0, -120]);
  const orbs = [
    flareOrb(scene, [-9, 14, -26], 17, '#18d89a'),
    flareOrb(scene, [-27, -1, -34], 13, '#15b8a8'),
    flareOrb(scene, [12, -11, -22], 12, '#1fe0a0'),
    flareOrb(scene, [25, 2, -30], 11, '#17c890'),
  ];
  const hero = new Clawd({ glowLift: '#000000' }).addTo(scene);
  hero.skin.uniforms.uColor.value.set('#d0704e');
  const r = rng(2048);
  const cards = Array.from({ length: 42 }, () => {
    const g = gpuCard(); scene.add(g);
    return { g, x: r.range(-46, 28), y: r.range(-20, 24), z: r.range(-40, -6), spin: [r.range(-2, 2), r.range(-3, 3), r.range(-1, 1)], sp: r.range(10, 26), ph: r.range(0, 9) };
  });
  const dust = motes(500, [36, 22, 20], ['#7affd8', '#d8fff4', '#ff6fd0'], .22, 90);
  scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      setLight({ key: '#b08878', keyDir: [-.5, .8, -.1], shade: '#1a1050', amb: '#04101a', rimA: '#e8fff8', rimB: '#ff1fb4', rimDirA: [-.6, .8, -.2], rimDirB: [.9, -.1, -.1], near: 300, far: 600,
        points: [[[10, 2, 8], '#ff1fb4', 22, 1.1], [[-8, 12, -10], '#3affc0', 34, 1.1]] });
      dust.userData.update(t, [-6, 1, 3], .6);
      cards.forEach(k => {
        const x = ((k.x + k.sp * t + 50) % 90) - 46;
        k.g.position.set(x, k.y + Math.sin(t * 3 + k.ph) * .8, k.z);
        k.g.rotation.set(k.spin[0] * t * .6 + k.ph, k.spin[1] * t * .5, k.spin[2] * t * .4);
      });
      const arrive = ease.out(invLerp(0, .9, tt));
      hero.reset();
      hero.root.position.set(lerp(-15, -1, arrive) + tt * .7, lerp(-13, -5.5, arrive) + tt * .3, lerp(-16, 0, arrive) + tt * 1.6);
      hero.root.rotation.set(-.16, -.5 + tt * .08, -.3 + Math.sin(tt * 2) * .04);
      hero.arm(1, .2, .75, .5); hero.arm(0, .95, -.55);
      hero.leg(0, -.55, -.55, 1.15); hero.leg(1, .75, -.2); hero.leg(2, -.35, .25); hero.leg(3, .9, .75, 1.1);
      hero.gaunt(true, 1, .8 + .2 * Math.sin(t * 20), tt);
      hero.face({ glint: 1, tilt: .46, open: .74, brow: 1 });
      hero.flow.set(-1.4, .45, -.3); hero.flutter = 1.3;
      hero.update(tt);
      orbs.forEach((o, i) => {
        const pulse = 1 + .12 * Math.sin(t * 7 + i * 2) + (i === 0 ? clamp(1 - t * 2.5) * 3.5 : clamp(1 - t * 2.5));
        o.parts.forEach(p => { p.material.uniforms.uFade.value = pulse; });
        o.g.scale.setScalar(1 + (i === 0 ? clamp(1 - t * 2.2) * 1.6 : 0) + t * .03);
        o.s2.rotation.z = 1.18 + t * .22;
      });
      const k = ease.inOut(clamp(c.u));
      const sh = shake(t, .12, 5, 14);
      look(camera, [lerp(4, 1, k) + sh[0], lerp(-2.5, .2, k) + sh[1], lerp(37, 28, k)], [lerp(-1, 1.6, k), lerp(.2, 1.2, k), 0], lerp(-.12, .08, k));
      caption(c.g, t - .85, '~30 GPU-YEARS OF WORK.', 90, 850, { size: 58, fill: '#8cffd8' });
      caption(c.g, t - 1.5, 'DONE IN ABOUT 10 DAYS.', 150, 950, { size: 58, rot: .018 });
      return { focus: camera.position.distanceTo(hero.root.position), range: 16, mis: 13, bloom: 1.25, anam: .35, ca: .03, exposure: 1 + clamp(1 - t * 3) * .5,
        flash: clamp(1 - t * 7), flashCol: '#9affe0', zoom: smooth(2.72, 3, t) * 1.2, speedC: [.58, .5], speed: smooth(2.4, 3, t) * .7 };
    },
  };
}

// The engraved monolith, cut along a jagged seam so it can come apart.
export function monolith(w, h, d, tex, o = {}) {
  const { seed = 3, glowCol = '#ff2bb0' } = o;
  const r = rng(seed);
  const seam = [];
  const n = 16;
  for (let i = 0; i <= n; i++) seam.push([i === 0 || i === n ? 0 : r.range(-w * .12, w * .12) + (i % 2 ? w * .05 : -w * .05), h * i / n]);
  const mat = custom(/* glsl */`
    uniform sampler2D uMap; uniform vec3 uSize, uGlow; uniform float uOpen, uHalf, uCharge;
    void main() {
      vec3 N = normalize(vN);
      vec2 uv = abs(vLN.z) > .5 ? vec2((vL.x / uSize.x) + .5, vL.y / uSize.y) : vec2(vL.z / uSize.z * (uSize.z / uSize.x) + .5, vL.y / uSize.y);
      vec3 base = texture(uMap, uv).rgb;
      vec3 c = shadeToon(base, N, vW, .8, .9);
      float bright = smoothstep(.45, .8, max(base.g, base.b));
      c += base * bright * (.55 + .45 * sin(uTime * 3.0 + uv.y * 40.0)) * .8;
      c += base * smoothstep(.06, .0, abs(fract(uv.y - uTime * .25) - .5)) * 1.2 * uCharge;
      float inner = step(abs(vL.x), uSize.x * .24) * step(abs(vLN.z), .5) * step(abs(vLN.y), .97);
      vec3 hot = mix(uGlow, vec3(1.0, .95, .9), smoothstep(.55, .9, vnoise(vW.zy * .5)));
      c = mix(c, hot * 2.1, inner);
      float seamD = abs(vL.x) / uSize.x;
      c += uGlow * uCharge * exp(-seamD * 22.0) * (.7 + .6 * vnoise(vec2(vL.y * 1.5, uTime * 8.0))) * step(.5, abs(vLN.z));
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      writeND(vW, N);
    }`, { uMap: { value: tex }, uSize: { value: new THREE.Vector3(w, h, d) }, uGlow: { value: new THREE.Color(glowCol) }, uOpen: { value: 0 }, uHalf: { value: 0 }, uCharge: { value: 0 } });
  const half = side => {
    const s = new THREE.Shape();
    s.moveTo(side * w / 2, 0);
    for (const [x, y] of seam) s.lineTo(x, y);
    s.lineTo(side * w / 2, h);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    geo.translate(0, 0, -d / 2);
    geo.computeVertexNormals();
    const g = new THREE.Group();
    put(g, geo, mat);
    return g;
  };
  const g = new THREE.Group();
  const L = half(-1), R = half(1);
  g.add(L, R);
  return { g, L, R, mat, seam };
}

// ---------------------------------------------------------------- impact frames
function impact() {
  const { scene, camera } = stage(40);
  const tex = numberStone({ seed: 896 });
  const mono = monolith(24, 56, 12, tex);
  mono.g.position.set(5, -26, -6);
  scene.add(mono.g);
  put(scene, planeGeo(500, 300), neon('#12062e', 1, { fog: 0 }), [0, 0, -80]);
  const hero = new Clawd({ glowLift: '#1a0608' }).addTo(scene);
  return {
    scene, camera,
    frame(t, c) {
      setLight({ key: '#ffffff', keyDir: [-.6, .5, .6], rimA: '#ff1f4f', rimB: '#ffffff', near: 300, far: 600 });
      const tt = c.tt;
      const hit = invLerp(0, .16, t);
      mono.mat.uniforms.uCharge.value = invLerp(.15, 1, t);
      mono.L.position.x = -ease.out(invLerp(.55, 1, t)) * 1.4;
      mono.R.position.x = ease.out(invLerp(.55, 1, t)) * 1.4;
      hero.reset();
      hero.root.position.set(lerp(-26, -8.2, ease.in(hit)) - wobble(t - .16, 5, 8) * .7, -7.5, 5);
      hero.root.rotation.set(0, .7, -.16);
      hero.arm(1, .12, .62, 1.1); hero.arm(0, .6, -1.1);
      hero.leg(0, -.9, -.5); hero.leg(1, -.4, -.2); hero.leg(2, .6, .2); hero.leg(3, 1.1, .5);
      hero.gaunt(true, 1, 1, tt);
      hero.face({ shape: 3 });
      hero.squash(1 + wobble(t - .16, 4, 6) * .16);
      hero.flow.set(-1.6, .2, -.2); hero.flutter = 1.8;
      hero.update(tt);
      const sh = shake(t, t > .16 ? 1.4 * Math.exp(-(t - .16) * 3) : 0, 30, 1);
      look(camera, [-2 + sh[0], -1 + sh[1], 42 - ease.out(c.u) * 9], [0, -1.5, 0], -.16 + c.u * .05);
      // alternate inks every two frames for the first half second
      const phase = Math.floor(c.f / 2);
      const inks = [['#05030f', '#ff1f4f', '#ffffff'], ['#ffffff', '#19e6ff', '#05030f'], ['#05030f', '#ffe94a', '#ffffff'], ['#ff1fb4', '#05030f', '#ffffff']];
      const framed = t > .16 && t < .68;
      const ink = inks[phase % inks.length];
      const g = c.g;
      const cx = 790, cy = 590;
      if (t > .16) {
        const grow = ease.outExpo(invLerp(.16, .4, t));
        g.globalAlpha = 1 - smooth(.55, .8, t);
        burst(g, cx, cy, 420 * grow, 5 + phase % 3, '#19e6ff', { n: 11, inner: .2, spin: t });
        burst(g, cx + 10, cy - 6, 360 * grow, 11 + phase % 3, '#ffffff', { n: 13, inner: .18, spin: -t * 2 });
        rays(g, cx, cy, 240 * grow, 1500 * grow, 36, 3 + phase, '#ffffff', 9);
        splatter(g, cx, cy, 700 * grow, 120, 21 + phase, '#05030f');
        g.globalAlpha = 1;
      }
      sfx(g, t - .2, 'KRA-KOOM!', 980, 250, { size: 230, dur: .85, back: '#ff1f4f', rot: -.1 });
      return { focus: 40, range: 40, mis: 8, bloom: .7, impact: framed ? 1 : 0, impA: ink[0], impB: ink[1], impC: ink[2], speed: t > .16 ? .9 : .4, speedC: [.41, .45], speedCol: framed && phase % 2 ? '#05030f' : '#ffffff',
        ca: .05, zoom: t > .16 ? Math.exp(-(t - .16) * 5) * 1.4 : .6, flash: (t > .15 && t < .2) ? 1 : 0, shake: [sh[2] * 18, sh[1] * 10] };
    },
  };
}

// ---------------------------------------------------------------- 896 bits become two primes
function split() {
  const { scene, camera } = stage(44);
  const tex = numberStone({ seed: 896 });
  const mono = monolith(24, 56, 12, tex);
  mono.g.position.set(0, 0, -26);
  scene.add(mono.g);
  const plaques = [mono.L, mono.R].map((halfG, i) => {
    const p = put(halfG, planeGeo(13, 8), screen(labelTexture(i ? 'q' : 'p', { w: 420, h: 256, face: FONT.heavy, size: 200, color: i ? '#7df9ff' : '#ff7ad0', bg: '#0a0626', border: i ? '#19e6ff' : '#ff2bb0' }), { intensity: .92, scan: 0, fog: 0 }), [i ? 5.6 : -5.6, 27, 6.4]);
    return p;
  });
  const nameplate = put(scene, planeGeo(18, 4.6), screen(labelTexture('RSA-896', { w: 1024, h: 262, color: '#ffffff', bg: '#0b0830', border: '#19e6ff', glowCol: '#19e6ff' }), { intensity: 1.2, scan: .1, fog: 0 }), [0, 14, -19]);
  put(scene, new THREE.PlaneGeometry(300, 300), wetFloor({ base: '#1a1246', streaks: [[-14, -26, 4, '#ff2bb0'], [14, -26, 4, '#19e6ff'], [0, -26, 2.4, '#ffffff'], [-40, -40, 3, '#6b3bff'], [42, -34, 3, '#6b3bff']] }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1, z = -20 - Math.floor(i / 2) * 12;
    block(scene, [4, 70, 4], '#171040', [s * (38 + Math.floor(i / 2) * 3), 35, z]);
    light(scene, [.4, 70, .4], i % 4 < 2 ? '#6b3bff' : '#2f5bff', [s * (36 + Math.floor(i / 2) * 3), 35, z + 2], null, 1.2);
  }
  put(scene, planeGeo(400, 260), neon('#0d0626', 1, { fog: 0 }), [0, 60, -95]);
  const core = put(scene, planeGeo(34, 90), glow('#ff8ae0', 1, { shape: 0 }), [0, 28, -27]);
  // rubble and flying digits
  const r = rng(135);
  const rubble = Array.from({ length: 160 }, () => ({
    p: [r.range(-2, 2), r.range(2, 54), -26 + r.range(-6, 6)], v: [r.range(-20, 20), r.range(-2, 24), r.range(-6, 26)],
    s: Math.pow(r(), 2.2) * 2.4 + .25, spin: [r.range(-8, 8), r.range(-8, 8), r.range(-8, 8)],
  }));
  const rocks = instanced(new THREE.TetrahedronGeometry(1, 0), toon('#3a2c8c', { rim: 1.2, emissive: '#120a30' }), rubble.map(() => ({ p: [0, -9, 0], s: [0, 0, 0] })));
  scene.add(rocks);
  const digits = Array.from({ length: 10 }, (_, d) => {
    const t = canvasTex(64, 64, g => { g.font = `bold 58px ${FONT.mono}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(d), 32, 34); });
    const mat = custom(/* glsl */`
      uniform sampler2D uMap; uniform vec3 uColor;
      void main() { if (texture(uMap, vUv).a < .5) discard; oColor = vec4(uColor * 1.8, 0.0); writeND(vW, normalize(vN)); }`,
      { uMap: { value: t }, uColor: { value: new THREE.Color(d % 2 ? '#7df9ff' : '#ff9ae4') } }, { side: THREE.DoubleSide });
    const parts = Array.from({ length: 26 }, () => ({ p: [r.range(-3, 3), r.range(0, 56), -24], v: [r.range(-24, 24), r.range(-4, 22), r.range(-4, 30)], s: r.range(.8, 2.4), spin: [r.range(-3, 3), r.range(-5, 5), r.range(-3, 3)] }));
    const mesh = instanced(planeGeo(1, 1), mat, parts.map(() => ({ p: [0, -9, 0], s: [0, 0, 0] })));
    scene.add(mesh);
    return { mesh, parts };
  });
  const hero = new Clawd({ glowLift: '#14060a' }).addTo(scene);
  const smoke = Array.from({ length: 14 }, () => { const m = glowSprite('#8a6ad0', 2, .35); scene.add(m); return { m, ph: r(), x: r.range(-.6, .6) }; });
  const fly = (items, mesh, age, damp) => {
    items.forEach((p, i) => {
      // ballistic with drag, slowed to bullet time after the first instant
      const a = Math.min(age, .3) + Math.max(0, age - .3) * damp;
      let y = p.p[1] + p.v[1] * a - 9 * a * a;
      if (y < .6) y = .6;
      vv.set(p.p[0] + p.v[0] * a, y, p.p[2] + p.v[2] * a * .8);
      ee.set(p.spin[0] * a, p.spin[1] * a, p.spin[2] * a); qq.setFromEuler(ee);
      ss.setScalar(age < 0 ? 0 : p.s);
      mesh.setMatrixAt(i, m4.compose(vv, qq, ss));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      setLight({ key: '#8878ff', keyDir: [-.2, .6, .7], shade: '#241466', rimA: '#ff1fb4', rimB: '#19e6ff', fog: '#10062a', near: 80, far: 220,
        points: [[[0, 22, -18], '#ff7ad8', 50, 1.1], [[-18, 8, 6], '#ff1fb4', 28, .7], [[18, 8, 6], '#19e6ff', 28, .7]] });
      const open = keys(t, [[0, .1], [.5, 10, ease.out], [1.4, 15, ease.inOut], [3.5, 17.5, ease.out]]);
      mono.L.position.set(-open, 0, 0); mono.R.position.set(open, 0, 0);
      mono.L.rotation.z = open * .0065; mono.R.rotation.z = -open * .0065;
      mono.mat.uniforms.uCharge.value = Math.exp(-t * 1.2) + .12;
      plaques.forEach((p, i) => { const s = ease.outBack(invLerp(.7 + i * .3, .95 + i * .3, t), 3); p.scale.setScalar(Math.max(.001, s)); });
      core.material.uniforms.uFade.value = .16 + 2.2 * Math.exp(-t * 2.5);
      core.scale.x = .3 + open * .03;
      nameplate.position.y = 14 - ease.in(invLerp(.1, .9, t)) * 15;
      nameplate.rotation.z = ease.in(invLerp(.1, .9, t)) * -.5;
      nameplate.position.z = -19 + ease.out(invLerp(.1, .9, t)) * 8;
      nameplate.visible = t < 1.5;
      fly(rubble, rocks, t, .18);
      digits.forEach(d => fly(d.parts, d.mesh, t, .14));
      // the hero skids in, plants, and straightens
      const settle = ease.out(invLerp(0, .55, tt));
      hero.reset();
      hero.root.position.set(lerp(-14, 0, settle), Math.sin(settle * Math.PI) * 5, lerp(14, 12, settle));
      const turn = ease.inOut(invLerp(1.9, 2.35, tt));
      hero.root.rotation.set(0, lerp(2.5, .22, turn), 0);
      const crouch = tt > .55 ? Math.exp(-(tt - .55) * 3) : 0;
      hero.squash(1 - crouch * .2 + wobble(tt - .55, 3, 7) * .06);
      hero.arm(1, lerp(-.1, .55, turn), lerp(.7, .1, turn)); hero.arm(0, -.25, .2);
      hero.leg(0, 0, -.2 - crouch * .3); hero.leg(3, 0, .2 + crouch * .3);
      hero.gaunt(true, 1, .35, tt);
      hero.face({ glint: 1, shape: tt > 2.55 ? 1 : 0, tilt: .2, open: .85 });
      hero.flow.set(-1, .1 + Math.exp(-t * 1.6), .1); hero.flutter = .8 + Math.exp(-t) * 1.2;
      hero.update(tt);
      hero.gauntlet.updateMatrixWorld(true);
      const tip = hero.gauntlet.localToWorld(new THREE.Vector3(6.8, 0, 0));
      smoke.forEach(s => {
        const a = (t * .9 + s.ph) % 1;
        s.m.position.set(tip.x + s.x + Math.sin(a * 6 + s.ph * 9) * .7, tip.y + a * 6, tip.z);
        s.m.scale.setScalar(.8 + a * 3.4);
        s.m.material.uniforms.uFade.value = (1 - a) * smooth(.5, 1, t) * .8;
      });
      const boom = Math.exp(-t * 4);
      const sh = shake(t, boom * 1.3, 24, 6);
      const k = ease.inOut(clamp(c.u));
      look(camera, [lerp(-11, 3, k) + sh[0], lerp(5, 11, k) + sh[1], lerp(66, 54, k)], [0, lerp(20, 17, k), -22], lerp(.1, -.015, k));
      typeTag(c.g, t - 1.0, 'TWO PRIMES, 135 DIGITS EACH', 86, 76, { size: 32 });
      caption(c.g, t - 1.55, 'RSA-896: FACTORED.', 960, 900, { align: 'center', size: 92, rot: -.03 });
      return { focus: 56, range: 40, mis: 10, bloom: .95, ca: .02 + boom * .06, zoom: boom * 1.2, speedC: [.5, .45], flash: clamp(1 - t * 6), shake: [sh[2] * 10, 0] };
    },
  };
}

export const act2 = { den, arm, leap, impact, split };
