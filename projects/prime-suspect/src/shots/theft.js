// Act 1 - the theft. A quiet night, something across the moon, and the light is gone.
import { THREE, allLit, cityLight, cityPost, faceYaw, lightFollows, look, perch, planeGeo, put, stage } from './common.js';
import { Clawd } from '../chars/clawd.js';
import { glowSprite, instanced, motes } from '../sets/city.js';
import { canvasTex } from '../sets/art.js';
import { nightCity } from '../sets/worlds.js';
import { Pip, cage, sparkTrail } from '../sets/pip.js';
import { route, wyrm } from '../sets/wyrm.js';
import { custom, glow, neon, setLight } from '../gfx/materials.js';
import { bigText, burst, rays, splatter } from '../gfx/overlay.js';
import { clamp, ease, invLerp, keys, lerp, rng, shake, smooth, spline, TAU, wobble } from '../core/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HEAD_TOP = V(0, 8.9, -6.5);          // where Pip sits on a perched Clawd

// the city's sky, which loses its warmth when Pip goes
function skyShift(world, k, to = { top: '#02010f', mid: '#0c0630', low: '#3a0c34', cloud: '#6a1038' }) {
  const u = world.userData.sky.material.uniforms;
  world.userData.calm ||= { top: u.uTop.value.clone(), mid: u.uMid.value.clone(), low: u.uLow.value.clone(), cloud: u.uCloud.value.clone() };
  const c = world.userData.calm;
  for (const [name, key] of [['uTop', 'top'], ['uMid', 'mid'], ['uLow', 'low'], ['uCloud', 'cloud']]) u[name].value.copy(c[key]).lerp(new THREE.Color(to[key]), k);
}
const darkCity = (k, points) => cityLight({
  key: '#' + new THREE.Color('#a890e8').lerp(new THREE.Color('#5a66c8'), k).getHexString(), shade: '#1a1458',
  rimA: k > .5 ? '#ff1f4f' : '#ff1fb4', fog: '#' + new THREE.Color('#3a1c6c').lerp(new THREE.Color('#120a3a'), k).getHexString(),
  lowFog: '#' + new THREE.Color('#a85a90').lerp(new THREE.Color('#2a1450'), k).getHexString(), points,
});

// ---------------------------------------------------------------- two friends above the city
function rooftop() {
  const { scene, camera } = stage(50, 1, 6000);
  const world = nightCity();
  scene.add(world);
  const hero = new Clawd({ glowLift: '#3c1404' }).addTo(scene);
  const pip = new Pip({ size: 2.4 }).addTo(scene);
  const sparks = sparkTrail(90);
  scene.add(sparks);
  const dust = motes(420, [50, 30, 50], ['#19e6ff', '#ff2bb0', '#ffd23c', '#ffffff'], .18, 9);
  scene.add(dust);
  const pipAt = t => {
    const a = t * 2.5 - .9;
    const orbit = V(Math.sin(a) * 12, 9.5 + Math.sin(t * 3.1) * 2.2, -6.5 + Math.cos(a) * 8);
    const land = ease.inOut(invLerp(3.1, 3.9, t));
    const hop = t > 3.9 ? Math.max(0, Math.sin((t - 3.9) * 8)) * Math.exp(-(t - 3.9) * 1.5) * 2.4 : 0;
    return orbit.lerp(HEAD_TOP, land).add(V(0, Math.sin(land * Math.PI) * 5 + hop, 0));
  };
  return {
    scene, camera,
    frame(t, c) {
      allLit();
      const tt = c.tt, p = pipAt(tt);
      cityLight({ points: [[[p.x, p.y + 1, p.z + 3], '#ffc050', 24, .6]] });
      world.userData.update(t);
      dust.userData.update(t, [1.2, 1.6, .3], .5);
      const k = ease.inOut(invLerp(.2, 4.3, t));
      perch(hero, tt);
      const turn = smooth(4.1, 4.7, tt);
      hero.root.rotation.y = Math.PI - turn * 2.55;
      if (tt < 3.7) hero.face({ glint: 1, lookX: clamp(-p.x / 10, -1, 1) * .7, lookY: .4 });
      else if (tt > 4.45) hero.face({ shape: 1 });
      else hero.face({ glint: 1, lookY: .9 });
      hero.squash(1 - Math.max(0, wobble(tt - 3.9, 3, 7)) * .13);
      const sweep = lerp(.41, -2.76, turn) + Math.sin(t * 1.4) * .12;
      hero.flow.set(Math.cos(sweep) * 1.35, .22, Math.sin(sweep) * 1.35); hero.flutter = .8;
      hero.update(tt);
      look(camera, [lerp(54, 13, k), lerp(80, 12.5, k), lerp(170, 25, k)], [lerp(8, -2.5, k), lerp(-12, 3, k), lerp(-270, -70, k)], lerp(-.045, 0, k), lerp(46, 52, k));
      pip.root.position.copy(p);
      faceYaw(pip.root, camera, Math.sin(t * 2.2) * .35 * (1 - turn));
      pip.root.rotation.z = Math.sin(tt * 5) * .16;
      pip.face(tt > 3.9 ? 'happy' : 'open');
      pip.update(camera, t, { rays: .6 + (1 - k) * .4 });
      sparks.userData.update(pipAt, tt, { size: .9, spread: .6 });
      return cityPost({ focus: camera.position.distanceTo(hero.root.position), range: 300, black: 1 - smooth(0, .9, t) });
    },
  };
}

// ---------------------------------------------------------------- something crosses the moon
function shadow() {
  const { scene, camera } = stage(40, 1, 6000);
  const world = nightCity();
  scene.add(world);
  const hero = new Clawd({ glowLift: '#2c0e04' }).addTo(scene);
  const pip = new Pip({ size: 2.4 }).addTo(scene);
  const beast = wyrm({ n: 40, size: 13 });
  scene.add(beast);
  const path = route([[-430, 30, -250], [-190, 58, -200], [-40, 36, -170], [62, 40, -172], [118, 72, -150], [84, 80, -94], [26, 50, -66], [10, 25, -42]]);
  return {
    scene, camera,
    frame(t, c) {
      allLit();
      const tt = c.tt;
      const fear = smooth(.5, 1.8, t);
      skyShift(world, fear);
      darkCity(fear, [[[0, 11, -3], '#ffc050', 22, .5], [[10, 30, -40], '#ff1f4f', 80, smooth(1.8, 2.4, t) * .8]]);
      world.userData.update(t);
      const headS = keys(t, [[0, 130], [.5, 240, ease.in], [1.9, path.len - 90], [3.0, path.len, ease.out]]);
      beast.userData.update(path, headS, t, { wave: 3, open: smooth(2.1, 2.5, t) * .9, aim: t > 2.0 ? V(0, 6, -6) : null });
      perch(hero, tt);
      const turn = ease.inOut(invLerp(1.25, 1.75, tt));
      hero.root.rotation.y = .3 + turn * 2.35;
      hero.torso.rotation.x = -.18 * smooth(2.0, 2.4, tt);
      hero.face(tt < .7 ? { shape: 1 } : tt < 1.3 ? { glint: 1, scale: .9, lookX: -.5 } : { glint: 1, scale: 1.12, lookY: .5 });
      hero.flow.set(1.1, .25 + fear * .3, .6); hero.flutter = .8 + fear * 1.1;
      hero.update(tt);
      const k = ease.inOut(invLerp(1.2, 3.0, t));
      look(camera, [lerp(3, 17, k), lerp(8, 6, k), lerp(27, 30, k)], [lerp(0, 2, k), lerp(10, 17, k), lerp(-20, -40, k)], lerp(0, .05, k), lerp(40, 48, k));
      // Pip ducks down behind Clawd
      const shiver = tt > 1.1 ? Math.sin(t * 40) * .18 : 0;
      pip.root.position.copy(HEAD_TOP).add(V(shiver - turn * 1.2, -turn * .4, turn * 1.4));
      faceYaw(pip.root, camera, -.3);
      pip.face(tt < .7 ? 'happy' : tt < 1.2 ? 'open' : 'sad');
      pip.update(camera, t, { rays: .6 * (1 - fear) });
      const sh = shake(t, smooth(1.9, 2.4, t) * .35, 16, 3);
      camera.position.x += sh[0]; camera.position.y += sh[1];
      return cityPost({ focus: camera.position.distanceTo(hero.root.position), range: 200, vig: .46 + fear * .2, mis: 4.5 + fear * 2, ca: .012 + smooth(2.3, 2.5, t) * .02 });
    },
  };
}

// ---------------------------------------------------------------- the snatch
function snatch() {
  const { scene, camera } = stage(48, 1, 6000);
  const world = nightCity();
  scene.add(world);
  const beast = wyrm({ n: 40, size: 13 });
  scene.add(beast);
  const trap = cage(6);
  scene.add(trap);
  const hero = new Clawd({ glowLift: '#2c0e04' }).addTo(scene);
  const pip = new Pip({ size: 2.4 }).addTo(scene);
  const sparks = sparkTrail(110);
  scene.add(sparks);
  const path = route([[-200, 62, -130], [-80, 32, -62], [-40, 25, -38], [0, 29, -47], [36, 34, -40], [60, 52, -80], [58, 90, -200], [48, 150, -420], [40, 170, -700]]);
  const GRAB = 2.15;
  const stages = t => keys(t, [[0, 215], [1.2, 265, ease.out], [GRAB, 440, ease.in], [3.25, 462, ease.out], [4.5, 930, ease.in]]);
  return {
    scene, camera,
    frame(t, c) {
      allLit();
      const tt = c.tt;
      skyShift(world, .9);
      const headS = stages(t);
      const target = V(10.5, 19, -15), root = V(15, 22.5, -19);
      const w = smooth(1.35, GRAB, t) * (1 - smooth(3.15, 3.7, t));
      beast.userData.update(path, headS, t, { wave: 3 * (1 - w * .6), open: keys(t, [[0, .6], [1.0, 1], [1.6, .2]]), aim: t < 1.15 ? V(0, 7, -6) : null, reach: { to: root, w, n: 18 } });
      const jaw = beast.userData.grip(6);
      trap.position.copy(jaw);
      const shut = ease.outBack(invLerp(GRAB - .08, GRAB + .14, t), 2.4);
      trap.scale.setScalar(lerp(1.55, .95, clamp(shut, 0, 1.15)));
      trap.rotation.y = lerp(2.2, .5, clamp(shut)) + t * .4;

      const held = t >= GRAB;
      const knock = ease.out(invLerp(1.5, GRAB, tt));
      const p = held ? jaw.clone() : HEAD_TOP.clone().lerp(target, knock).add(V(0, Math.sin(knock * Math.PI) * 2, 0));
      darkCity(smooth(GRAB, 3.8, t), [[[p.x, p.y, p.z + 3], '#ffc050', 30, .75], [[0, 30, -44], '#ff1f4f', 70, .7]]);
      world.userData.update(t);

      // Clawd: flinch, then up off the spire after Pip, and fall short
      hero.reset();
      const up = Math.sin(clamp(invLerp(GRAB + .05, 3.75, tt)) * Math.PI);
      perch(hero, tt, smooth(GRAB - .15, GRAB + .1, tt) * (1 - smooth(3.9, 4.2, tt) * .0), .85);
      hero.root.position.add(V(up * 2.2, up * 5.5, up * -2.4));
      if (tt < 1.15) { hero.torso.rotation.x = -.2; hero.face({ glint: 1, scale: 1.15, lookX: -.4, lookY: .6 }); hero.arm(0, .4); hero.arm(1, .4); }
      else if (tt < GRAB) { hero.face({ glint: 1, scale: 1.1, lookY: .9 }); hero.squash(1 - wobble(tt - 1.5, 3, 6) * .12); }
      else if (tt < 3.75) {
        hero.root.rotation.set(-.1, .72, -.3);
        hero.arm(1, .9, .3, ease.out(invLerp(GRAB, 2.5, tt)) * 1.9); hero.arm(0, -.2, -.6);
        hero.leg(0, .6, -.3); hero.leg(1, .3); hero.leg(2, -.3); hero.leg(3, -.7, .3);
        hero.squash(1.1);
        hero.face(tt < 3.3 ? { glint: 1, scale: 1.18, lookX: .2, lookY: .5 } : { shape: 3 });
      } else {
        hero.squash(1 - Math.exp(-(tt - 3.75) * 8) * .3);
        hero.root.rotation.y = lerp(.85, 2.6, smooth(3.8, 4.3, tt));
        hero.face({ glint: 1, scale: 1.1, lookY: .4 });
      }
      hero.flow.set(.6, tt > GRAB && tt < 3.6 ? -.9 : .3, 1.1); hero.flutter = 1.4;
      hero.update(tt);

      const follow = smooth(3.2, 4.3, t);
      const push = ease.inOut(invLerp(.9, GRAB, t));
      look(camera, [lerp(30, 25, push), lerp(11, 13, push), lerp(30, 24, push)],
        [lerp(-4, -1, push), lerp(13, 11.5, push), lerp(-12, -6, push)], lerp(.03, -.07, push), 48);
      const aim = V(2.5, 12.5, -9).lerp(jaw, follow * .85);
      camera.lookAt(aim);
      pip.root.position.copy(p);
      faceYaw(pip.root, camera, held ? -.2 : 0);
      pip.root.rotation.z = held ? Math.sin(t * 14) * .2 : knock * 3.0;
      pip.face(t > 1.4 ? 'sad' : 'open');
      pip.update(camera, t, { halo: held ? .8 : 1, rays: .5 });
      sparks.userData.update(s => (s >= GRAB ? target.clone().lerp(jaw, clamp((s - 3.1) * 2)) : HEAD_TOP), tt, { size: 1, spread: 1.1, from: 1.5 });

      const hit = t > GRAB ? Math.exp(-(t - GRAB) * 7) : 0;
      const sh = shake(t, hit * 1.2 + smooth(.2, 1.0, t) * (1 - smooth(1.2, 1.6, t)) * .5, 24, 5);
      camera.position.x += sh[0]; camera.position.y += sh[1];
      const frozen = t > GRAB && t < GRAB + .1;
      if (t > GRAB && t < GRAB + .4) {
        const a = t - GRAB;
        rays(c.g, 960, 470, 320 + a * 500, 1500, 34, 4 + Math.floor(a * 12), '#ffffff', 8);
      }
      return cityPost({ focus: camera.position.distanceTo(hero.root.position), range: 90, mis: 5 + hit * 5, ca: .016 + hit * .05, vig: .6, oil: .35,
        impact: frozen ? 1 : 0, impA: '#0a0420', impB: '#ff1f4f', impC: '#fff0b0', speed: t < 1.2 ? .35 : t > 3.4 ? .45 : 0, speedC: [.5, .4] });
    },
  };
}

// ---------------------------------------------------------------- the light leaves with Pip
function blackout() {
  const { scene, camera } = stage(48, 1, 6000);
  const world = nightCity();
  scene.add(world);
  const beast = wyrm({ n: 40, size: 14 });
  scene.add(beast);
  const trap = cage(8);
  scene.add(trap);
  const pip = new Pip({ size: 3.6 }).addTo(scene);
  const hero = new Clawd({ glowLift: '#2c0e04' }).addTo(scene);
  const sparks = sparkTrail(130);
  scene.add(sparks);
  const path = route([[-90, 4, 90], [-30, 24, -20], [34, 40, -110], [-16, 52, -230], [66, 70, -330], [12, 96, -460], [56, 120, -580], [40, 122, -672]]);
  const headAt = t => keys(t, [[0, 360], [4.0, path.len + 40, x => x]]);
  const tailOf = s => path.at(headAt(s) - beast.userData.length + 6);
  return {
    scene, camera,
    frame(t, c) {
      const tt = c.tt;
      beast.userData.update(path, headAt(t), t, { wave: 5, open: .2 });
      const p = beast.userData.grip(8);
      lightFollows(p, keys(t, [[0, 1900], [.3, 1100], [1.6, 420], [3.3, 130], [4, 100]]));
      skyShift(world, 1);
      darkCity(1, [[[p.x, p.y + 4, p.z + 6], '#ffc050', 150, 1.2], [[0, 6, 6], '#6a8aff', 26, .35]]);
      world.userData.update(t);
      trap.position.copy(p); trap.rotation.y = t * 1.4;
      hero.reset();
      const stand = ease.outBack(invLerp(.2, .6, tt), 1.4);
      perch(hero, tt, stand);
      hero.root.position.z -= ease.out(invLerp(.7, 1.4, tt)) * 1.1;
      const reach = smooth(.7, 1.1, tt) * (1 - smooth(2.3, 3.0, tt));
      hero.arm(1, reach * .9, reach * .5, reach * 1.2);
      hero.torso.rotation.x = .1 * reach + smooth(2.8, 3.4, tt) * .06;
      hero.flow.set(.9, .15, 1.2); hero.flutter = 1.0;
      hero.update(tt);
      const k = ease.inOut(clamp(t / 4));
      look(camera, [lerp(-20, -30, k), lerp(20, 38, k), lerp(38, 74, k)], [lerp(10, 26, k), lerp(26, 36, k), -480], lerp(.04, 0, k), lerp(52, 48, k));
      pip.root.position.copy(p);
      faceYaw(pip.root, camera);
      pip.face('sad');
      pip.update(camera, t, { halo: 1.3, rays: .9 });
      sparks.userData.update(tailOf, tt, { size: 2.4, spread: 3, life: 1.1 });
      return cityPost({ focus: 300, range: 600, mis: 4, vig: .55, bloom: .95, oil: .55, lift: [.006, .006, .045] });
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
      c = mix(c, vec3(.99, .62, .30), smoothstep(2.3, 2.45, x));         // gold bounce
      c = mix(c, vec3(1.0, .82, .25), smoothstep(3.35, 3.5, x));         // hard gold light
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

// reflected in the eyes: Pip's light, far off, with the thief around it
function reflection(far) {
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#0a0628'; g.fillRect(0, 0, W, H);
    const r = rng(8);
    for (let i = 0; i < 26; i++) { g.fillStyle = r.pick(['#19305a', '#2a1a60', '#143a70']); g.fillRect(r.range(0, W), r.range(H * .6, H), r.range(8, 40), r.range(20, 90)); }
    const s = lerp(1.35, .6, far), x = W * (.52 + far * .08), y = H * (.46 - far * .08);
    g.strokeStyle = '#ff1f4f'; g.lineWidth = 30 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - 200 * s, y + 130 * s); g.bezierCurveTo(x - 150 * s, y - 120 * s, x + 160 * s, y + 150 * s, x + 130 * s, y - 90 * s); g.stroke();
    const gr = g.createRadialGradient(x, y, 0, x, y, 150 * s);
    gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(.35, 'rgba(255,190,60,.75)'); gr.addColorStop(1, 'rgba(255,160,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6c8';
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rad = (i % 2 ? 40 : 94) * s; i ? g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad) : g.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    g.fill();
  });
}

function eyes() {
  const { scene, camera } = stage(20);
  const hero = new Clawd({ scarf: true }).addTo(scene);
  const skin = splitSkin();
  hero.body.material = skin;
  hero.arms.forEach(a => { a.userData.mesh.material = skin; });
  const texes = [0, .25, .5, .75, 1].map(reflection);
  const bokeh = [];
  const r = rng(3);
  for (let i = 0; i < 60; i++) {
    const m = glowSprite(r.pick(['#19e6ff', '#3a4ae0', '#ffd23c', '#6b3bff']), r.range(2, 8), r.range(.25, .8));
    m.position.set(r.range(-30, 30), r.range(-8, 24), r.range(-60, -25));
    scene.add(m); bokeh.push(m);
  }
  put(scene, planeGeo(300, 200), neon('#0b0526', 1, { fog: 0 }), [0, 0, -90]);
  return {
    scene, camera,
    frame(t, c) {
      allLit();
      setLight({ key: '#8fa8ff', keyDir: [-.7, .3, .6], rimA: '#ffb030', rimB: '#19e6ff', rimDirA: [1, .3, -.1], rimDirB: [-1, .2, -.1], near: 500, far: 900 });
      const tt = c.tt;
      // wide with loss, a blink, then the lids come down
      const narrow = ease.out(invLerp(.8, 1.05, tt));
      const blink = Math.sin(invLerp(.5, .72, tt) * Math.PI);
      hero.reset();
      hero.face({
        scale: 1.34 - narrow * .06, open: (1 - narrow * .2) * (1 - blink * .96), tilt: narrow * .4, squint: narrow * .2,
        glint: 1, refl: 1.15, brow: narrow > .3 ? 1 : 0, reflTex: texes[Math.min(4, Math.floor(tt * 3.6))], lookX: .15, lookY: .05,
      });
      skin.uniforms.uShift.value = Math.sin(t * 1.4) * .35;
      hero.flow.set(-1, .3, -.4);
      hero.update(tt);
      const k = ease.out(clamp(c.u));
      const sh = shake(t, .04, 2.5, 7);
      look(camera, [lerp(.6, .1, k) + sh[0], 6.5 + sh[1], lerp(16, 13.4, k)], [0, 6.35, 2.3], lerp(.04, 0, k));
      bokeh.forEach((m, i) => { m.material.uniforms.uFade.value = .7 + .3 * Math.sin(t * 5 + i); });
      return { focus: 11.4, range: 6, mis: 13, bloom: .45, bloomTh: .95, half: .3, ca: .026, vig: .66, speed: smooth(.95, 1.35, t) * .55, speedC: [.5, .5], speedCol: '#0a0420' };
    },
  };
}

// ---------------------------------------------------------------- title slam
function drawKey(g, x, y, len, rot, color) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const [stroke, w] of [['#0a0618', 66], [color, 38]]) {
    g.strokeStyle = stroke; g.lineWidth = w;
    g.beginPath(); g.arc(-len / 2, 0, 78, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(-len / 2 + 78, 0); g.lineTo(len / 2, 0); g.moveTo(len / 2 - 20, 0); g.lineTo(len / 2 - 20, 74); g.moveTo(len / 2 - 120, 0); g.lineTo(len / 2 - 120, 52); g.stroke();
  }
  g.restore();
}
function title() {
  const { scene, camera } = stage(40);
  look(camera, [0, 0, 20], [0, 0, 0]);
  return {
    scene, camera,
    frame(t, c) {
      allLit();
      setLight({});
      const g = c.g;
      const tt = c.tt;
      const step = Math.floor(c.t * 12);
      g.fillStyle = '#05020f'; g.fillRect(0, 0, 1920, 1080);
      splatter(g, 960, 540, 1100, 420, 3 + (step % 3), '#2a1670');
      const grow = ease.outExpo(clamp(tt / .22)) * (1 + t * .05);
      const x = 960, y = 540;
      rays(g, x, y, 260, 1300, 70, 40 + step % 4, '#19e6ff', 9);
      rays(g, x, y, 300, 1200, 40, 90 + step % 3, '#ff2bb0', 12);
      burst(g, x - 26, y + 10, 800 * grow, 17, '#19e6ff', { n: 15, inner: .44, sy: .72, spin: t * .15 });
      burst(g, x + 28, y - 12, 780 * grow, 23, '#ff2bb0', { n: 14, inner: .44, sy: .74, spin: -t * .12 });
      burst(g, x, y, 720 * grow, 29, '#f4f8ff', { n: 16, inner: .46, sy: .7, spin: t * .08 });
      burst(g, x, y, 330 * grow, 31 + step % 3, '#ffe94a', { n: 18, inner: .62, sy: .6 });
      splatter(g, x, y, 900, 160, 11 + step % 3, '#0a0618');
      const cross = ease.outBack(invLerp(.45, .8, tt), 1.6);
      if (cross > 0) {
        drawKey(g, x - (1 - cross) * 900, y + 6, 1180, .3, '#ffc21c');
        drawKey(g, x + (1 - cross) * 900, y + 6, 1180, Math.PI - .3, '#19e6ff');
      }
      const slam = (at, text, yy, size, fill, dir) => {
        const k = tt - at;
        if (k < 0) return;
        const s = 1 + (1 - ease.out(clamp(k / .12))) * 2.4;
        bigText(g, text, 960 + dir * (1 - ease.out(clamp(k / .16))) * 500, yy, { size, fill, scale: s * (1 + k * .03), rot: -.055, off: 15 + (k < .15 ? 30 : 0), a: '#ff1fb4', b: '#19e6ff' });
      };
      slam(.08, 'TWO', 400, 340, '#ffffff', -1);
      slam(.5, 'KEYS', 690, 390, '#ffe94a', 1);
      const hits = [.08, .5].reduce((a, h) => a + (t >= h ? Math.exp(-(t - h) * 14) : 0), 0);
      const sh = shake(t, hits * 28, 30, 5);
      return { mis: 0, bloom: .25, ca: .02 + hits * .1, half: .12, shake: [sh[0], sh[1]], overCA: 4 + hits * 14, vig: .4,
        invert: (t > .08 && t < .13) ? 1 : 0, flash: clamp(1 - t * 12), glitch: smooth(c.dur - .17, c.dur, t) };
    },
  };
}

// ---------------------------------------------------------------- the leap
function leap() {
  const { scene, camera } = stage(48, 1, 6000);
  const world = nightCity();
  scene.add(world);
  const hero = new Clawd({ glowLift: '#340e08' }).addTo(scene);
  // Pip's light, far down the chasm: the way to go
  const beacon = glowSprite('#ffc040', 120, 1.2);
  const spot = glowSprite('#fff0b0', 34, 1.6);
  beacon.material.uniforms.uKeep.value = spot.material.uniforms.uKeep.value = 1;
  scene.add(beacon, spot);
  const r = rng(77);
  const shards = Array.from({ length: 140 }, () => ({
    at: r.range(.9, 2.7), off: [r.range(-6, 6), r.range(-4, 4), r.range(-6, 4)], size: [r.range(.4, 3.4), r.range(.3, 1.2)],
    vel: [r.range(-3, 3), r.range(3, 12), r.range(-2, 2)], c: r.pick(['#19e6ff', '#ff2bb0', '#ffffff', '#ffe94a', '#2f5bff']),
  }));
  const shardMesh = instanced(planeGeo(1, 1), neon('#ffffff', 1.2, { side: THREE.DoubleSide, fog: 0, mask: 1 }), shards.map(s => ({ p: [0, 0, 0], s: [0, 0, 0], c: s.c })));
  scene.add(shardMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const HERO = [[0, [0, 0, -4.6]], [.5, [0, -.4, -5]], [.9, [0, 10, -15]], [1.5, [-2, -14, -40]], [2.2, [-5, -62, -66]], [3.0, [0, -156, -104]]];
  const CAM = [[0, [17, 8, 18]], [.9, [19, 15, 12]], [1.6, [22, 2, -4]], [2.3, [19, -42, -28]], [3.0, [7, -108, -62]]];
  const AIM = [[0, [-1, 4, -14]], [.9, [-2, 7, -30]], [1.6, [-8, -30, -72]], [2.3, [-8, -96, -118]], [3.0, [0, -196, -160]]];
  const at = t => spline(t, HERO);
  return {
    scene, camera,
    frame(t, c) {
      lightFollows(V(14, 0, -520), 170);
      skyShift(world, 1);
      darkCity(1, [[[0, -120, -420], '#ffc050', 420, 1.1], [[-30, -60, -40], '#6ae0ff', 90, .5]]);
      world.userData.update(t);
      const tt = c.tt, p = at(tt);
      beacon.position.set(14, -150, -520); spot.position.copy(beacon.position);
      beacon.quaternion.copy(camera.quaternion); spot.quaternion.copy(camera.quaternion);
      hero.reset();
      hero.root.position.set(...p);
      if (tt < .5) {
        const crouch = smooth(.02, .45, tt);
        hero.root.rotation.set(0, lerp(2.5, 3.0, crouch), 0);
        hero.squash(1 - crouch * .26);
        hero.arm(0, -.3 * crouch, -.7 * crouch); hero.arm(1, -.3 * crouch, -.7 * crouch);
        hero.face({ glint: 1, tilt: .36, brow: 1, open: .86 });
        hero.flow.set(1.1, .25, .6);
      } else {
        const k = smooth(.8, 1.6, tt);
        hero.root.rotation.set(lerp(-.2, .9 + Math.sin(tt * 2.2) * .18, k), lerp(3.0, -.45 + (tt - 1.6) * .3, k), lerp(0, -.4 + Math.sin(tt * 3) * .1, k));
        hero.squash(tt < .95 ? 1.16 : 1);
        const f = Math.sin(tt * 9);
        hero.arm(0, .75 + f * .1, .25); hero.arm(1, .55 - f * .1, .45);
        hero.leg(0, .5 + f * .12, -.35); hero.leg(1, -.2, -.14); hero.leg(2, .25, .14); hero.leg(3, -.55 - f * .12, .35);
        hero.face({ glint: 1, tilt: .34, open: .86, brow: 1 });
        hero.flow.set(-.2, 1, .3);
      }
      hero.flutter = 1.5;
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
      const sh = shake(t, .3 * smooth(.9, 1.8, t), 6, 9);
      const cp = spline(t, CAM);
      look(camera, [cp[0] + sh[0], cp[1] + sh[1], cp[2]], spline(t, AIM), keys(t, [[0, 0], [1.1, .05], [2.2, -.12], [3, 0]]), keys(t, [[0, 44], [1.4, 52], [3, 68]]));
      return cityPost({ focus: camera.position.distanceTo(hero.root.position), range: 90, mis: 4.5, oil: .5, oilNear: 180, oilFar: 600,
        speed: smooth(.9, 1.7, t) * .24 + smooth(2.4, 3, t) * .3, speedC: [.5, .55], zoom: smooth(c.dur - .4, c.dur, t) * .8,
        flash: (t > .5 && t < .57) ? .35 : 0 });
    },
  };
}

export const theft = { rooftop, shadow, snatch, blackout, eyes, title, leap };
