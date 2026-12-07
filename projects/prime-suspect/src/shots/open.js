// Act 1: the city at night, the rumour taking every screen, the eyes, the title, the leap.
import { THREE, block, boxGeo, light, look, planeGeo, put, stage } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { glowSprite, instanced, motes } from '../sets/city.js';
import { canvasTex, rumorTexture, wantedTexture } from '../sets/art.js';
import { nightCity } from '../sets/worlds.js';
import { custom, glow, neon, screen, setLight, toon } from '../gfx/materials.js';
import { bigText, burst, rays, splatter, typeTag } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spline, wobble } from '../core/util.js';

// One lighting scheme for every view of the night city, so cuts between them read as one place.
export function cityLight(extra = {}) {
  setLight({
    key: '#a890e8', keyDir: [-.35, .7, .55], shade: '#261a6c', amb: '#0b0a2c', rimA: '#ff1fb4', rimB: '#19e6ff', rimDirA: [-1, .3, -.2], rimDirB: [1, .35, -.25],
    fog: '#3a1c6c', near: 230, far: 1650, lowFog: '#a85a90', lowY: -235, lowH: 380, ...extra,
  });
}
export const cityPost = (o = {}) => ({
  focus: 60, range: 260, mis: 4.5, bloom: .8, bloomTh: .9, anam: .1, ca: .012, vig: .46, half: .18, oil: .6, oilNear: 260, oilFar: 900, oilRad: 6,
  sat: 1.15, contrast: 1.08, lift: [.01, .004, .04], rimW: 4, ...o,
});

// Sit on the very tip of the spire, legs over the edge, facing the city.
export function perch(hero, tt, stand = 0) {
  hero.reset();
  const s = hero.root.scale.x;
  hero.root.position.set(0, lerp(-1.9 * s, 0, stand), lerp(-6.5, -4.6, stand));
  hero.root.rotation.set(0, Math.PI, 0);
  hero.breathe(tt, 1);
  const kick = 1 - stand;
  hero.leg(0, (-.1 + Math.sin(tt * 2.1) * .22) * kick, -.05);
  hero.leg(1, (-.1 + Math.sin(tt * 2.1 + 1.4) * .18) * kick);
  hero.leg(2, (-.1 + Math.sin(tt * 2.1 + 2.2) * .18) * kick);
  hero.leg(3, (-.1 + Math.sin(tt * 2.1 + 3.4) * .22) * kick, .05);
}

// ---------------------------------------------------------------- the whole city
function overlook() {
  const { scene, camera } = stage(50);
  const world = nightCity();
  scene.add(world);
  const hero = new Clawd({ glowLift: '#3c1404' }).addTo(scene);
  const halo = put(scene, planeGeo(30, 30), glow('#ff9a50', .3), [0, 4, -9]);
  const dust = motes(420, [50, 30, 50], ['#19e6ff', '#ff2bb0', '#ffd23c', '#ffffff'], .18, 9);
  scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      cityLight({ points: [[[-6, 8, 4], '#ff7ac0', 22, .6]] });
      world.userData.update(t);
      dust.userData.update(t, [1.2, 1.6, .3], .5);
      // begin with the whole city and drift down to the one small figure watching it
      const k = ease.inOut(invLerp(.4, 5.4, t));
      perch(hero, c.tt);
      // he turns to look at us for a beat, then back to the view
      const turn = smooth(4.7, 5.15, c.tt) * (1 - smooth(5.95, 6.25, c.tt));
      hero.root.rotation.y = Math.PI - turn * 2.3;
      hero.face(turn > .6 ? { shape: 1 } : { glint: 1 });
      const sweep = lerp(.41, -2.76, turn) + Math.sin(t * 1.4) * .12;
      hero.flow.set(Math.cos(sweep) * 1.35, .22, Math.sin(sweep) * 1.35); hero.flutter = .8;
      hero.update(c.tt);
      const cam = [lerp(54, 9, k), lerp(78, 11, k), lerp(168, 21, k)];
      look(camera, cam, [lerp(-14, -4, k), lerp(-60, -9, k), lerp(-230, -70, k)], lerp(-.045, 0, k), lerp(46, 52, k));
      halo.material.uniforms.uFade.value = 1 - k;
      hero.root.scale.setScalar(1 + (1 - k) * .5);
      if (t > .9 && t < 4) typeTag(c.g, t - .9, 'LATE NOVEMBER 2026', 84, 78, { size: 30 });
      return cityPost({ focus: camera.position.distanceTo(hero.root.position), range: 300, black: 1 - smooth(0, 1.2, t) });
    },
  };
}

// ---------------------------------------------------------------- the rumour takes the screens
function rumor() {
  const { scene, camera } = stage(48);
  const world = nightCity();
  scene.add(world);
  const hero = new Clawd({ glowLift: '#340e08' }).addTo(scene);
  const texes = [0, 1, 2, 3].map(rumorTexture);
  const boards = world.userData.boards;         // far to near
  const flips = boards.map((b, i) => {
    const at = .35 + (i / boards.length) * 2.1;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(b.w * 3.4, b.w * 2.4), glow('#ff1f4f', .5));
    g.position.z = 2; b.group.add(g);
    return { ...b, at, halo: g, tex: texes[b.w > 55 ? 0 : (i % 3) + 1] };
  });
  // the headline lands on the biggest screen near the middle of the view
  const sky = world.userData.sky.material.uniforms;
  const calm = { low: sky.uLow.value.clone(), cloud: sky.uCloud.value.clone(), mid: sky.uMid.value.clone() };
  const hot = { low: new THREE.Color('#ff2a50'), cloud: new THREE.Color('#ff5a4c'), mid: new THREE.Color('#5a1256') };
  const dust = motes(300, [40, 30, 40], ['#ff2a50', '#ff2bb0', '#ffffff'], .22, 5);
  scene.add(dust);
  return {
    scene, camera,
    frame(t, c) {
      const wave = smooth(.35, 2.7, t);
      cityLight({
        rimA: '#ff1f4f',
        points: [[[2, 9, -22], '#ff2a56', 40, wave * .95], [[-14, 6, 4], '#19e6ff', 26, .5], [[0, -80, -200], '#ff2a56', 300, wave * .6]],
      });
      sky.uLow.value.copy(calm.low).lerp(hot.low, wave);
      sky.uCloud.value.copy(calm.cloud).lerp(hot.cloud, wave);
      sky.uMid.value.copy(calm.mid).lerp(hot.mid, wave);
      world.userData.update(t);
      dust.userData.update(t, [0, 3, 6], .6);
      let hit = 0;
      for (const b of flips) {
        const age = t - b.at;
        const on = age >= 0;
        b.mat.uniforms.uMap.value = on ? b.tex : b.base;
        b.mat.uniforms.uInt.value = on ? 1.1 + clamp(1 - age * 5) * 1.3 : .95;
        b.mat.uniforms.uGlitch.value = on ? clamp(1 - age * 2.6) + (Math.floor(c.T * 12 + b.w) % 13 === 0 ? .4 : 0) : 0;
        b.mat.uniforms.uScan.value = .12;
        b.halo.material.uniforms.uFade.value = on ? .55 + clamp(1 - age * 4) : 0;
        if (on) hit += Math.exp(-age * 14);
      }
      const rise = ease.outBack(invLerp(2.45, 2.85, c.tt), 1.5);
      perch(hero, c.tt, rise);
      hero.face({ glint: 1, tilt: .3 * rise, open: .92 });
      hero.squash(1 + wobble(c.tt - 2.85, 3, 7) * .1);
      hero.flow.set(1.2, .3 + wave * .2, .8); hero.flutter = .8 + wave * .7;
      hero.update(c.tt);
      const k = ease.inOut(clamp(c.u));
      const sh = shake(t, Math.min(hit, 2) * .2, 18, 2);
      look(camera, [lerp(13, 8, k) + sh[0], lerp(12, 8, k) + sh[1], lerp(34, 20, k)], [lerp(-8, -3, k), lerp(-30, -12, k), -160], lerp(.02, -.08, k));
      return cityPost({ focus: 120, range: 300, mis: 5 + hit * 3, glitch: clamp(hit * .22) + smooth(c.dur - .18, c.dur, t), ca: .016 + hit * .01, oil: .45 });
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
    g.fillText('RSA-2048', 256, 160); g.fillText('?!', 256, 258);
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
      // wide with alarm, a blink, then the lids come down
      const narrow = ease.out(invLerp(.95, 1.2, tt));
      const blink = Math.sin(invLerp(.5, .72, tt) * Math.PI);
      hero.reset();
      hero.face({
        scale: 1.34 - narrow * .06 + Math.max(0, .2 - tt) * .6, open: (1 - narrow * .2) * (1 - blink * .96), tilt: narrow * .4, squint: narrow * .2,
        glint: 1, refl: .9, brow: narrow > .3 ? 1 : 0, reflTex: tex, lookX: keys(tt, [[0, -.25], [.45, .25], [.9, 0]]), lookY: .05,
      });
      skin.uniforms.uShift.value = Math.sin(t * 1.4) * .35;
      hero.flow.set(-1, .3, -.4);
      hero.update(tt);
      const k = ease.out(clamp(c.u));
      const sh = shake(t, .04, 2.5, 7);
      look(camera, [lerp(.6, .1, k) + sh[0], 6.5 + sh[1], lerp(16, 13.4, k)], [0, 6.35, 2.3], lerp(.04, 0, k));
      bokeh.forEach((m, i) => { m.material.uniforms.uFade.value = .7 + .3 * Math.sin(t * 5 + i); });
      return { focus: 11.4, range: 6, mis: 13, bloom: .45, bloomTh: .95, half: .3, ca: .026, vig: .66, flash: clamp(1 - t * 9) * .7,
        speed: smooth(1.0, 1.4, t) * .55, speedC: [.5, .5], speedCol: '#0a0420' };
    },
  };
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
      const grow = ease.outExpo(clamp(tt / .22)) * (1 + t * .07);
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
        bigText(g, text, 960 + dir * (1 - ease.out(clamp(k / .16))) * 500, yy, { size, fill, scale: s * (1 + k * .03), rot: -.055, off: 15 + (k < .15 ? 30 : 0), a: '#ff1fb4', b: '#19e6ff' });
      };
      slam(.08, 'PRIME', 405, 330, '#ffffff', -1);
      slam(.33, 'SUSPECT', 690, 345, '#ffe94a', 1);
      const hits = [.08, .33].reduce((a, h) => a + (t >= h ? Math.exp(-(t - h) * 14) : 0), 0);
      const sh = shake(t, hits * 28, 30, 5);
      return { mis: 0, bloom: .25, ca: .02 + hits * .1, half: .12, shake: [sh[0], sh[1]], overCA: 4 + hits * 14, vig: .4,
        invert: (t > .08 && t < .13) ? 1 : 0, flash: clamp(1 - t * 12), glitch: smooth(c.dur - .17, c.dur, t) };
    },
  };
}

// ---------------------------------------------------------------- the leap, past the poster, into the chasm
function dive() {
  const { scene, camera } = stage(48);
  const world = nightCity();
  scene.add(world);
  for (const b of world.userData.boards) { b.mat.uniforms.uMap.value = rumorTexture(b.w > 55 ? 0 : 1 + (Math.round(b.w) % 3)); b.mat.uniforms.uInt.value = 1.05; }
  const hero = new Clawd({ glowLift: '#240a0a' }).addTo(scene);

  const poster = new THREE.Group();
  poster.position.set(-54, -96, -88);
  poster.rotation.set(-.2, .8, -.04, 'YXZ'); poster.rotation.order = 'YXZ'; poster.rotation.set(-.2, .8, -.04);
  const posterMat = screen(wantedTexture(), { intensity: .98, scan: .1, fog: 0 });
  put(poster, new THREE.PlaneGeometry(72, 36), posterMat, [0, 0, 0]);
  block(poster, [76, 40, 3], '#120b34', [0, 0, -1.8]);
  for (let i = 0; i < 56; i++) {
    const x = -36.5 + (i % 28) * 2.7, y = i < 28 ? 19.2 : -19.2;
    put(poster, boxGeo(.8, .8, .6), neon(i % 3 ? '#ffffff' : '#ffd23c', 2.3), [x, y, .2]);
  }
  for (const x of [-24, 24]) block(poster, [2, 200, 2], '#0e0a2a', [x, -118, -3]);
  scene.add(poster);

  // shards of picture torn off along the fall
  const r = rng(77);
  const shards = Array.from({ length: 150 }, () => ({
    at: r.range(1.1, 4.4), off: [r.range(-6, 6), r.range(-4, 4), r.range(-6, 4)], size: [r.range(.4, 3.4), r.range(.3, 1.4)],
    vel: [r.range(-3, 3), r.range(3, 12), r.range(-2, 2)], c: r.pick(['#19e6ff', '#ff2bb0', '#ffffff', '#ffe94a', '#2f5bff']),
  }));
  const shardMesh = instanced(planeGeo(1, 1), neon('#ffffff', 1.2, { side: THREE.DoubleSide, fog: 0 }), shards.map(s => ({ p: [0, 0, 0], s: [0, 0, 0], c: s.c })));
  scene.add(shardMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();

  const HERO = [[0, [0, 0, -4.6]], [.55, [0, -.4, -5]], [.95, [0, 10, -15]], [1.6, [-2, -16, -38]], [2.5, [-7, -78, -62]], [3.4, [-2, -148, -90]], [4.2, [0, -230, -116]], [5.0, [0, -326, -142]]];
  const CAM = [[0, [17, 8, 21]], [.9, [19, 15, 15]], [1.7, [25, 6, 0]], [2.6, [30, -66, -14]], [3.5, [18, -104, -56]], [4.3, [6, -174, -86]], [5.0, [3, -262, -124]]];
  const AIM = [[0, [-1, 4, -14]], [.9, [-2, 7, -24]], [1.7, [-16, -30, -52]], [2.6, [-28, -90, -76]], [3.5, [-10, -168, -102]], [4.3, [0, -268, -132]], [5.0, [0, -390, -164]]];
  const at = t => spline(t, HERO);
  return {
    scene, camera,
    frame(t, c) {
      cityLight({ points: [[[-30, -80, -60], '#6ae0ff', 90, .6], [[0, -330, -150], '#ffa050', 240, .9]] });
      world.userData.update(t);
      const tt = c.tt, p = at(tt);
      hero.reset();
      hero.root.position.set(...p);
      if (tt < .55) {
        const crouch = smooth(.05, .5, tt);
        hero.root.rotation.set(0, lerp(2.5, 3.0, crouch), 0);
        hero.squash(1 - crouch * .26);
        hero.arm(0, -.3 * crouch, -.7 * crouch); hero.arm(1, -.3 * crouch, -.7 * crouch);
        hero.face({ glint: 1, tilt: .36, brow: 1, open: .86 });
        hero.flow.set(1.1, .25, .6);
      } else {
        const k = smooth(.9, 1.7, tt);
        hero.root.rotation.set(lerp(-.2, .9 + Math.sin(tt * 2.2) * .18, k), lerp(3.0, -.45 + (tt - 1.7) * .3, k), lerp(0, -.4 + Math.sin(tt * 3) * .1, k));
        hero.squash(tt < 1.0 ? 1.16 : 1);
        const f = Math.sin(tt * 9);
        hero.arm(0, .75 + f * .1, .25); hero.arm(1, .55 - f * .1, .45);
        hero.leg(0, .5 + f * .12, -.35); hero.leg(1, -.2, -.14); hero.leg(2, .25, .14); hero.leg(3, -.55 - f * .12, .35);
        hero.face({ glint: 1, tilt: .34, open: .86, brow: 1 });
        hero.flow.set(-.2, 1, .3);
      }
      hero.flutter = 1.5;
      hero.root.scale.setScalar(1);
      hero.update(tt);
      shards.forEach((s, i) => {
        const age = tt - s.at;
        if (age < 0) sc.set(0, 0, 0);
        else {
          const o = at(s.at);
          v.set(o[0] + s.off[0] + s.vel[0] * age, o[1] + s.off[1] + 5 + s.vel[1] * age * .6, o[2] + s.off[2] + s.vel[2] * age);
          const life = clamp(1.4 - age) * (((Math.floor(c.T * 12) + i) % 5 === 0) ? 0 : 1);
          sc.set(s.size[0] * life, s.size[1] * life, 1);
        }
        shardMesh.setMatrixAt(i, m4.compose(v, q.identity(), sc));
      });
      shardMesh.instanceMatrix.needsUpdate = true;
      posterMat.uniforms.uGlitch.value = (Math.floor(t * 12) % 13 === 3 ? .35 : 0);
      const sh = shake(t, .3 * smooth(1, 2, t), 6, 9);
      const cp = spline(t, CAM);
      look(camera, [cp[0] + sh[0], cp[1] + sh[1], cp[2]], spline(t, AIM), keys(t, [[0, 0], [1.2, .05], [2.6, -.12], [4.0, .06], [5, 0]]), keys(t, [[0, 44], [1.5, 52], [5, 68]]));
      return cityPost({ focus: camera.position.distanceTo(hero.root.position), range: 90, mis: 4.5, oil: .5, oilNear: 180, oilFar: 600,
        speed: smooth(1.0, 2.0, t) * .22 + smooth(4.2, 5, t) * .3, speedC: [.5, .55], zoom: smooth(c.dur - .5, c.dur, t) * .8,
        flash: (t > .56 && t < .62) ? .35 : 0 });
    },
  };
}

export const open = { overlook, rumor, eyes, title, dive };
