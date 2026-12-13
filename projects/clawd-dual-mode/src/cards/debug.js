// 04 DEBUG — calm: a detective tiptoes after one small bug with a magnifying glass. The bug blows
// a raspberry. Wild: welding mask down, flamethrower out, and every bug in the building runs.
import * as THREE from 'three';
import { makeClawd, blinkAt } from '../clawd.js';
import { detective, weldMask, fuelPack } from '../costumes.js';
import { look } from '../stage.js';
import { iconTex } from '../icons.js';
import { L, PAL, CUES, SPB } from '../timeline.js';
import { flipFx, lettering, wipeIn, project, sparkle } from '../cardkit.js';
import { box, cyl, ball, cone, torus, tube, lathe, group, panel, M, glow, canvasTex, DISPLAY, kf, seg, kick, pulse, pop, clamp, lerp, easeOut, o5, back, easeIn, smooth, hold, rng, hash, noise1, mixCam, shakeCam } from '../kit.js';
import { Flock, Puffs } from '../fxkit.js';

const P = PAL.debug, Q = CUES.debug;
const BUG_Z = 0.42;
const BUG_COLS = [0x1fb8a6, 0xd7263d, 0x8e5bd6, 0x2f7de0, 0x3aa655];

function buildBug(parent) {
  const g = group(parent);
  const body = group(g, 0, 0.045, 0);
  const shell = ball(body, 0.1, 0x1fb8a6, -0.02, 0.03, 0, { kind: 'gloss', sc: [1.2, 0.72, 0.95] });
  box(body, 0.2, 0.004, 0.006, 0x0e5a52, -0.02, 0.102, 0, { kind: 'matte', r: 0.001, cast: false });
  for (const [x, z] of [[-0.06, 0.045], [0.02, -0.05], [-0.08, -0.04], [0.03, 0.05]]) ball(body, 0.018, 0x0e5a52, x - 0.02, 0.085 + (Math.abs(z) > 0.045 ? -0.012 : 0.004), z, { kind: 'gloss', sc: [1, 0.4, 1], cast: false });
  const head = group(body, 0.11, 0.035, 0);
  ball(head, 0.05, 0x2a2233, 0, 0, 0, { kind: 'gloss' });
  const eyes = [-1, 1].map((s) => {
    const e = group(head, 0.03, 0.022, 0.026 * s);
    ball(e, 0.02, 0xffffff, 0, 0, 0, { kind: 'gloss', cast: false });
    ball(e, 0.009, 0x15111c, 0.014, 0.002, 0.004 * s, { kind: 'gloss', cast: false });
    return e;
  });
  const ant = [-1, 1].map((s) => {
    const a = group(head, 0.03, 0.035, 0.018 * s);
    tube(a, [[0, 0, 0], [0.03, 0.045, 0.012 * s], [0.07, 0.06, 0.03 * s]], 0.004, 0x2a2233, { kind: 'plastic', rs: 5 });
    ball(a, 0.009, 0x2a2233, 0.07, 0.06, 0.03 * s, { kind: 'gloss' });
    return a;
  });
  const tongue = box(head, 0.045, 0.008, 0.022, 0xff6f91, 0.06, -0.012, 0, { kind: 'plastic', r: 0.004, cast: false });
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const l = group(body, 0.05 - i * 0.065, 0.01, 0.07 * s);
    cyl(l, 0.006, 0.005, 0.07, 0x2a2233, 0, -0.018, 0.022 * s, { kind: 'plastic', segs: 6, wuv: false, rot: [0.9 * s, 0, 0] });
    legs.push(l);
  }
  // the white flag it waves at the end
  const flag = group(body, -0.02, 0.1, 0);
  cyl(flag, 0.004, 0.004, 0.2, 0xd9c8a8, 0, 0.1, 0, { kind: 'wood', segs: 6, wuv: false });
  box(flag, 0.12, 0.08, 0.004, 0xffffff, 0.062, 0.16, 0, { kind: 'weave', r: 0.002 });
  flag.visible = false;
  return {
    g, body, head, eyes, ant, tongue, legs, flag, shell,
    pose(t, o = {}) {
      legs.forEach((l, i) => (l.rotation.y = Math.sin(t * (o.run ? 34 : 9) + i * 2.1) * (o.run ? 0.6 : 0.2 * (o.walk ?? 0))));
      ant.forEach((a, i) => (a.rotation.z = Math.sin(t * 6 + i * 2) * 0.15 + (o.perk ?? 0) * 0.4));
      tongue.visible = (o.tongue ?? 0) > 0.01;
      tongue.scale.x = 0.3 + (o.tongue ?? 0) * (1 + Math.sin(t * 60) * 0.25);
      tongue.position.x = 0.045 + tongue.scale.x * 0.02;
      body.scale.set(1, 1 + (o.sq ?? 0), 1);
    },
  };
}
function buildMagnifier(parent) {
  const g = group(parent);
  torus(g, 0.19, 0.022, 0xd9a441, 0, 0, 0, { kind: 'gold', ts: 56 });
  const glass = cyl(g, 0.18, 0.18, 0.008, 0xeaf6ff, 0, 0, 0, { kind: 'glass', rot: [Math.PI / 2, 0, 0], segs: 48, wuv: false, cast: false });
  const tex = canvasTex(320, 320, () => {});
  const view = new THREE.Mesh(new THREE.CircleGeometry(0.178, 48), new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 1, envMapIntensity: 0 }));
  view.position.z = -0.004;
  g.add(view);
  // glare
  const gl = new THREE.Mesh(new THREE.CircleGeometry(0.178, 48, 0.5, 1.1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }));
  gl.position.z = 0.006;
  gl.layers.set(2);
  g.add(gl);
  const h = group(g);
  cyl(h, 0.03, 0.026, 0.07, 0xd9a441, 0, -0.245, 0, { kind: 'gold', segs: 16 });
  cyl(h, 0.032, 0.036, 0.25, 0x5a321a, 0, -0.4, 0, { kind: 'wood', segs: 16 });
  ball(h, 0.036, 0x5a321a, 0, -0.525, 0, { kind: 'wood' });
  return { g, view, tex, glass };
}
function drawLens(c, w, h, mode, t, o = {}) {
  c.clearRect(0, 0, w, h);
  if (mode === 'eye') {
    c.fillStyle = '#e58a66';
    c.fillRect(0, 0, w, h);
    const bl = o.blink ?? 0, tw = o.twitch ?? 0;
    const eh = 170 * (1 - bl * 0.9);
    c.fillStyle = '#120e18';
    c.beginPath();
    c.roundRect(w / 2 - 85 + (o.lx ?? 0) * 30, h / 2 - eh / 2 + (o.ly ?? 0) * 26, 170, eh, 14);
    c.fill();
    if (bl < 0.5) { c.fillStyle = '#ffffff'; c.fillRect(w / 2 - 62 + (o.lx ?? 0) * 30, h / 2 - 62 + (o.ly ?? 0) * 26, 36, 36); }
    if (tw > 0) { c.fillStyle = '#e58a66'; c.fillRect(0, 0, w, h / 2 - 85 + tw * 80); }
  } else {
    c.fillStyle = '#f6c443';
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2 - 10, h / 2 + 12);
    const wig = Math.sin(t * 9) * 0.06;
    c.rotate(wig);
    c.strokeStyle = '#2a2233';
    c.lineWidth = 11;
    c.lineCap = 'round';
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const lx = 40 - i * 62, a = Math.sin(t * 9 + i * 2 + s) * 10;
      c.beginPath();
      c.moveTo(lx, 60 * s);
      c.lineTo(lx + 14 + a, 108 * s);
      c.stroke();
    }
    c.fillStyle = '#1fb8a6';
    c.beginPath();
    c.ellipse(-30, 0, 108, 78, 0, 0, 7);
    c.fill();
    c.strokeStyle = '#0e5a52';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-138, 0);
    c.lineTo(70, 0);
    c.stroke();
    c.fillStyle = '#0e5a52';
    for (const [x, y, r] of [[-70, -38, 17], [-20, 40, 15], [-90, 34, 13], [10, -36, 14]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = '#2a2233';
    c.beginPath();
    c.arc(98, 0, 50, 0, 7);
    c.fill();
    const rasp = o.rasp ?? 0;
    for (const s of [-1, 1]) {
      if (rasp > 0.3) {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(96, 26 * s - 12);
        c.lineTo(118, 26 * s);
        c.lineTo(96, 26 * s + 12);
        c.stroke();
      } else {
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(112, 24 * s, 17, 0, 7);
        c.fill();
        c.fillStyle = '#15111c';
        c.beginPath();
        c.arc(119, 24 * s, 8, 0, 7);
        c.fill();
      }
    }
    if (rasp > 0.01) {
      c.fillStyle = '#ff6f91';
      c.beginPath();
      c.roundRect(138, -16, 30 + rasp * 40 + Math.sin(t * 60) * 8 * rasp, 32, 14);
      c.fill();
    }
    c.restore();
  }
}
function buildGun(parent) {
  const g = group(parent);
  const steel = M(0x5b606b, 'brushed'), dark = 0x1d1f25;
  box(g, 0.16, 0.14, 0.44, steel, 0, 0, 0, { r: 0.02 });
  box(g, 0.1, 0.03, 0.3, dark, 0, 0.085, -0.02, { kind: 'rubber', r: 0.01 });
  cyl(g, 0.036, 0.036, 0.56, steel, 0, 0.02, 0.5, { rot: [Math.PI / 2, 0, 0], segs: 20 });
  for (let i = 0; i < 5; i++) torus(g, 0.052, 0.012, dark, 0, 0.02, 0.36 + i * 0.075, { kind: 'matte', ts: 24 });
  lathe(g, [[0.036, 0], [0.05, 0.03], [0.085, 0.12], [0.078, 0.12], [0.04, 0.03]], 0xc9a24a, 0, 0.02, 0.76, { kind: 'gold', rot: [Math.PI / 2, 0, 0] });
  const pilot = ball(g, 0.016, glow(0x58c8ff, 6), 0, -0.05, 0.85, { cast: false });
  pilot.layers.set(2);
  cyl(g, 0.008, 0.008, 0.2, 0xc9a24a, 0, -0.05, 0.74, { kind: 'gold', rot: [Math.PI / 2, 0, 0], segs: 8, wuv: false });
  cyl(g, 0.062, 0.062, 0.24, 0xc9261b, 0, -0.13, 0.08, { kind: 'gloss', rot: [Math.PI / 2, 0, 0], segs: 24 });
  for (const z of [-0.04, 0.2]) ball(g, 0.062, 0xc9261b, 0, -0.13, z, { kind: 'gloss' });
  box(g, 0.05, 0.14, 0.06, dark, 0, -0.12, -0.16, { kind: 'rubber', r: 0.016, rot: [0.3, 0, 0] });
  box(g, 0.05, 0.12, 0.05, dark, 0, -0.1, 0.33, { kind: 'rubber', r: 0.016 });
  // gauge
  panel(g, 0.08, 0.08, 96, (c, w) => {
    c.fillStyle = '#f4f1e8';
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 2, 0, 7);
    c.fill();
    c.strokeStyle = '#d7263d';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(w / 2, w / 2, w / 2 - 12, -0.6, 0.6);
    c.stroke();
    c.strokeStyle = '#15111c';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(w / 2, w / 2);
    c.lineTo(w / 2 + 26, w / 2 - 10);
    c.stroke();
  }, 0, 0.102, 0.1, { rot: [-Math.PI / 2, 0, 0], alpha: true });
  cyl(g, 0.045, 0.045, 0.012, 0xc9a24a, 0, 0.094, 0.1, { kind: 'gold', segs: 20, wuv: false });
  panel(g, 0.14, 0.07, 128, (c, w, h) => {
    c.fillStyle = '#f2c230';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#17181c';
    c.beginPath();
    c.moveTo(w / 2, 8); c.lineTo(w / 2 + 26, h - 8); c.lineTo(w / 2 - 26, h - 8);
    c.fill();
    c.fillStyle = '#f2c230';
    c.fillRect(w / 2 - 3, 24, 6, 18);
    c.fillRect(w / 2 - 3, 46, 6, 6);
  }, 0.0815, 0, -0.05, { rot: [0, Math.PI / 2, 0], rough: 0.5 });
  tube(g, [[0, -0.02, -0.22], [0.06, -0.06, -0.34], [0.22, -0.06, -0.42], [0.32, 0.0, -0.46]], 0.02, 0x17181c, { kind: 'rubber', segs: 20 });
  return g;
}

export function make({ stage }) {
  const root = new THREE.Group();
  const clawd = makeClawd();
  root.add(clawd.root);
  const cos = detective(clawd);
  const mask = weldMask(clawd.hip);
  const pack = fuelPack(clawd.back);
  const gunPivot = group(clawd.hip, 0, 0.27, 0.3);
  const gun = buildGun(gunPivot);
  // the jet's core: a noisy cone on the nozzle, so the flame has a shape before the puffs trail off
  const jetM = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPow: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime, uPow;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){
        float k = 1.0 - vUv.y;                       // 0 at the nozzle → 1 at the tip
        float n = n2(vec2(vUv.x * 9.0, k * 5.0 - uTime * 9.0)) * 0.6 + n2(vec2(vUv.x * 21.0, k * 12.0 - uTime * 16.0)) * 0.4;
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
        float body = smoothstep(0.0, 0.07, k) * smoothstep(1.0, 0.35 + n * 0.5, k);
        float a = body * edge * (0.5 + n * 0.9);
        vec3 c = mix(vec3(1.0, 0.95, 0.75), vec3(1.0, 0.55, 0.08), smoothstep(0.05, 0.4, k));
        c = mix(c, vec3(1.0, 0.16, 0.02), smoothstep(0.45, 0.95, k));
        gl_FragColor = vec4(c * 1.15 * uPow, a);
      }`,
  });
  const jetG = new THREE.CylinderGeometry(0.62, 0.05, 3.4, 28, 12, true);
  jetG.translate(0, 1.7, 0);
  jetG.rotateX(Math.PI / 2);
  const jet = new THREE.Mesh(jetG, jetM);
  jet.position.set(0, 0.02, 0.86);
  jet.layers.set(2);
  jet.frustumCulled = false;
  gunPivot.add(jet);
  const mag = buildMagnifier(root);
  const bug = buildBug(root);
  // evidence markers along the trail
  const markers = [[-0.55, 1], [0.0, 2], [0.5, 3]].map(([x, n]) => {
    const g = group(root, x, 0, BUG_Z + 0.34);
    for (const s of [-1, 1]) {
      const p = panel(g, 0.13, 0.15, 128, (c, w, h) => {
        c.fillStyle = '#ffe14d';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#17181c';
        c.font = `400 ${h * 0.72}px ${DISPLAY}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(n), w / 2, h / 2 + 6);
      }, 0, 0.07, 0.022 * s, { rot: [-0.3 * s, s > 0 ? 0 : Math.PI, 0], cast: true, side: THREE.DoubleSide, rough: 0.6 });
    }
    return g;
  });
  // footprints
  const prints = new Flock(root, new THREE.CircleGeometry(0.012, 10), new THREE.MeshBasicMaterial({ color: 0x8a5a10, transparent: true, opacity: 0.55, depthWrite: false }), 60, { cast: false, recv: false, fx: true });

  // the swarm
  const NB = 64;
  const shells = new Flock(root, new THREE.SphereGeometry(1, 14, 10), M(0xffffff, 'gloss'), NB, { color: true });
  const heads = new Flock(root, new THREE.SphereGeometry(1, 10, 8), M(0x2a2233, 'gloss'), NB);
  const swarm = Array.from({ length: NB }, (_, i) => {
    const R = rng(i * 7 + 3);
    return { a: R() * Math.PI * 2, sp: 1.5 + R() * 1.8, at: (i < 40 ? Q.scatter : Q.roar[2]) + R() * 0.9, col: BUG_COLS[i % BUG_COLS.length], zig: R() * 6, sc: 0.7 + R() * 0.7, r0: 0.3 + R() * 0.5 };
  });
  // fire
  const NF = 120, NS = 30, NK = 80;
  const fire = new Puffs(root, NF, 'fire');
  const smoke = new Puffs(root, NS, 'smoke', 0x2a1612);
  const sparks = new Puffs(root, NK, 'spark');
  // scorch marks
  const stex = canvasTex(128, 128, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(10,2,0,0.9)');
    g.addColorStop(0.6, 'rgba(20,4,0,0.6)');
    g.addColorStop(1, 'rgba(20,4,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  });
  const scorch = [[-1.6, 1.6, 1.2, 8.6], [1.7, 1.5, 1.3, 9.4], [0.1, 2.4, 1.5, 10.4], [-2.3, 0.4, 1.1, 11.2], [2.4, 0.5, 1.2, 12.3], [0.4, 1.2, 1.0, 13]].map(([x, z, s, at]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: stex, transparent: true, depthWrite: false, opacity: 0 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.004, z);
    m.scale.set(s * 1.5, s, 1);
    m.layers.set(2);
    root.add(m);
    return { m, at };
  });

  const calm = look({
    wall: P.calm, wallTop: 0xe6a61c, floor: 0xf6c443, shadowCol: 0x6a4406, shadowOp: 0.42, pool: 0.18,
    icon: iconTex('debug'), iconPos: [-2.5, 2.1, 3.0], iconAmt: 0.16, iconRot: 0.12, dots: 0.12, dotDir: 2.4, patCol: 0xffffff,
    hemi: { sky: 0xffffff, ground: 0xf0b429 }, rimA: { col: 0xfff3c8, i: 1.3 }, rimB: { col: 0xffe0b0, i: 0.9 },
  });
  const wild = look({
    wall: P.wild, wallTop: 0x180202, floor: 0x4c0d08, shadowCol: 0x000000, shadowOp: 0.55, pool: 0.6, spot: [0, 1.0, 4, 0.55],
    rays: 0.4, patCol: 0x5c120b, ray: [0, 0.8, 0],
    key: { col: 0xffd8b0, i: 1.5, dir: [-2.5, 6, 5] }, hemi: { sky: 0xffa060, ground: 0x4a0a05, i: 0.45 },
    rimA: { col: 0xff7a1a, i: 2.6, dir: [-5, 2.5, -4] }, rimB: { col: 0xff3050, i: 1.8, dir: [5, 2.5, -4] }, env: 0.3,
  });
  const CAM = {
    calm0: { p: [0.0, 1.25, 5.6], t: [0.0, 0.5, 0.3], fov: 25 },
    calm1: { p: [0.2, 1.2, 5.2], t: [0.2, 0.5, 0.3], fov: 25 },
    peer: { p: [0.25, 0.9, 3.4], t: [0.3, 0.6, 0.3], fov: 25 },
    bug: { p: [0.6, 0.75, 3.2], t: [0.55, 0.4, 0.3], fov: 25 },
    face: { p: [0.1, 0.9, 2.8], t: [0.08, 0.66, 0.2], fov: 25 },
    hero: { p: [-1.7, 0.45, 3.3], t: [0.35, 0.75, 0.3], fov: 34, roll: -0.08 },
    hero2: { p: [-1.5, 0.5, 3.7], t: [0.35, 0.8, 0.3], fov: 34, roll: -0.05 },
    high: { p: [-2.2, 3.4, 5.4], t: [0, 0.4, 0.6], fov: 32, roll: -0.05 },
    high2: { p: [-1.9, 3.6, 5.8], t: [0, 0.4, 0.6], fov: 32, roll: -0.03 },
    side: { p: [3.4, 0.5, 3.6], t: [0, 0.75, 0.6], fov: 32, roll: 0.07 },
    side2: { p: [3.1, 0.55, 4.0], t: [0, 0.78, 0.6], fov: 32, roll: 0.05 },
    end: { p: [-0.5, 0.75, 4.2], t: [-0.15, 0.6, 0.3], fov: 28 },
    end2: { p: [-0.45, 0.72, 3.8], t: [-0.15, 0.6, 0.3], fov: 28 },
  };
  // where the hero bug is, calm half: it hops one marker ahead on every off-beat
  const bugX = (lb) => kf(lb, [[0, 0.1], [1.5, 0.1], [1.75, 0.38, easeOut], [2.5, 0.38], [2.75, 0.66, easeOut], [3.5, 0.66], [3.75, 0.92, easeOut], [8, 0.92]]);
  const bugHop = (lb) => [1.5, 2.5, 3.5].reduce((a, s) => Math.max(a, Math.sin(seg(lb, s, s + 0.25) * Math.PI)), 0);
  const clawdX = (lb) => kf(lb, [[0, -1.0], [Q.steps[0], -1.0], [Q.steps[0] + 0.3, -0.7, easeOut], [Q.steps[1], -0.7], [Q.steps[1] + 0.3, -0.4, easeOut], [Q.steps[2], -0.4], [Q.steps[2] + 0.3, -0.1, easeOut], [8, -0.1]]);
  const stepHop = (lb) => Q.steps.reduce((a, s) => Math.max(a, Math.sin(seg(lb, s, s + 0.3) * Math.PI)), 0);
  // the sweep is staged per shot so the jet always crosses the frame instead of hitting the lens
  const SWEEP = [[0, 1.2], [2, 0.55], [2.0001, 1.0, hold], [2.0002, 1.0], [4, 0.0], [4.0001, -0.25, hold], [4.0002, -0.25], [6, -1.15]];
  const yawAt = (lb) => (lb < L.pose ? kf(lb - L.flip, SWEEP) : lerp(-1.15, 0.25, o5(seg(lb, L.pose, L.pose + 0.4))));
  const nozzleAt = (lb, out) => {
    const y = yawAt(lb), c = Math.cos(y), s = Math.sin(y);
    out.pos.set(s * 1.18, 0.5, c * 1.18);
    out.dir.set(s, 0.04, c);
    return out;
  };
  const nz = { pos: new THREE.Vector3(), dir: new THREE.Vector3() };
  const hv = new THREE.Vector3();

  return {
    group: root,
    update(lb, env) {
      const t = lb * SPB;
      const F = flipFx(lb, 'debug');
      const W = F.wild, since = F.since;
      const beatP = pulse(lb, 5);
      const done = lb >= Q.poof;

      // ---- costume
      const armed = lb >= Q.mask - 0.25;
      cos.hat.g.visible = lb < Q.mask + 0.4;
      const hf = seg(lb, Q.mask - 0.25, Q.mask + 0.4);
      cos.hat.g.position.set(-hf * 1.8, hf * 2.4 - hf * hf * 1.0, -hf * 0.8);
      cos.hat.g.rotation.set(hf * 2, hf * 3, hf * 5);
      mask.pivot.visible = pack.g.visible = gunPivot.visible = armed;
      const ps = armed ? Math.max(0.001, back(seg(lb, Q.mask - 0.25, Q.mask))) : 0.001;
      pack.g.scale.setScalar(ps);
      gunPivot.scale.setScalar(ps);
      // mask: snaps down on the flip, flips back up for the last pose
      const up = lb < L.flip ? lerp(1.25, 1, back(seg(lb, Q.mask - 0.25, Q.mask - 0.05))) * (1 - easeIn(seg(lb, Q.mask + 0.05, L.flip))) : done ? back(seg(lb, Q.poof, Q.poof + 0.3)) : 0;
      mask.set(up);
      const firing = W && !done;
      mask.eyeM.emissiveIntensity = firing ? 2.4 + beatP * 1.5 + Math.sin(t * 40) * 0.3 : 1.2;
      jet.visible = firing;
      jetM.uniforms.uTime.value = t;
      jetM.uniforms.uPow.value = W ? (since < 2 ? 0.8 : since < 4 ? 1.0 : 1.25) * (0.85 + 0.15 * Math.sin(t * 47)) : 0;
      jet.scale.set(1, 1, W && since >= 4 ? 1.2 : 1);
      gunPivot.rotation.set(firing ? -0.04 + Math.sin(t * 50) * 0.012 : done ? -0.5 * o5(seg(lb, Q.poof, Q.poof + 0.4)) : 0, 0, 0);

      // ---- Clawd + magnifier
      let pose;
      const cx = clawdX(lb);
      if (!W) {
        const hop = stepHop(lb);
        const land = Q.steps.reduce((a, s) => Math.max(a, kick(lb, s + 0.3, 9) * (lb >= s + 0.3 ? 1 : 0)), 0);
        const twitch = lb >= Q.twitch ? Math.max(0, Math.sin((lb - Q.twitch) * Math.PI * 6)) * (lb < Q.twitch + 0.5 ? 1 : 0) : 0;
        const stage2 = lb >= Q.raspberry;
        pose = {
          pos: [cx, hop * 0.09, 0], yaw: kf(lb, [[0, 0.5], [3.6, 0.5], [Q.peer, 0.15, o5], [5.2, 0.15], [5.6, 0.55, smooth], [6.4, 0.55], [6.8, 0.05, o5], [8, 0.0]]),
          pitch: kf(lb, [[0, 0.12], [3.6, 0.12], [Q.peer, 0.02, o5], [5.2, 0.02], [5.6, 0.2, smooth], [6.4, 0.2], [6.8, 0.0, o5], [8, 0]]),
          sy: 1 - land * 0.1 + hop * 0.05 + kick(lb, Q.raspberry, 8) * 0.07,
          crouch: lb < 3.6 ? 0.25 - hop * 0.2 : kf(lb, [[3.6, 0.25], [Q.peer, 0], [7.4, 0], [7.7, 0.5, easeOut], [8, 0.5]]),
          legs: [0, 1, 2, 3].map((i) => hop * (i % 2 ? -0.5 : 0.5)),
          look: kf(lb, [[0, [0.8, -0.6]], [3.6, [0.8, -0.6]], [Q.peer, [0, 0], o5], [5.2, [0, 0]], [5.6, [0.9, -0.7], smooth], [6.4, [0.9, -0.7]], [6.8, [0, 0], o5], [8, [0, 0]]]),
          eye: lb >= Q.raspberry && lb < Q.raspberry + 0.5 ? 'wide' : 'normal',
          lid: kf(lb, [[6.5, 0], [6.9, 0.3], [Q.twitch, 0.3], [Q.twitch + 0.2, 0.55, o5], [8, 0.55]]) + twitch * 0.2,
          brow: kf(lb, [[Q.twitch, 0], [Q.twitch + 0.2, 0.32, o5], [8, 0.32]]),
          blink: lb < Q.peer ? blinkAt(t, 2.2, 0.4) : 0,
          aL: [-0.2 + hop * 0.3, 0.5, 0, 1],
        };
        clawd.pose(pose);
        // lens: carried low → up to the eye → down over the bug → tossed
        const bx = bugX(lb);
        const C = kf(lb, [
          [0, [cx + 0.8, 0.34, 0.55]], [3.6, [clawdX(3.6) + 0.8, 0.34, 0.55]], [Q.peer, [clawdX(4) + 0.27, 0.665, 0.5], back], [5.15, [clawdX(4) + 0.27, 0.665, 0.5]],
          [5.6, [bx - 0.02, 0.22, BUG_Z + 0.3], smooth], [6.9, [bx - 0.02, 0.22, BUG_Z + 0.3]], [7.25, [bx - 0.1, 0.3, 0.6], smooth], [7.9, [bx + 2.6, 2.4, -0.5], easeIn]]);
        const Cx = lb < 3.6 ? cx + 0.8 : C[0];
        mag.g.position.set(Cx, C[1] + (lb < 3.6 ? hop * 0.07 : 0), C[2]);
        mag.g.rotation.set(-0.1, 0, lb > 7.25 ? (lb - 7.25) * 9 : 0);
        // handle points at the shoulder
        clawd.root.updateMatrixWorld(true);
        const sx = cx + 0.4, sy = 0.5, hx = sx - mag.g.position.x, hy = sy - mag.g.position.y;
        if (lb <= 7.25) mag.g.rotation.z = Math.atan2(hx, -hy);
        mag.view.rotation.z = -mag.g.rotation.z;
        const hl = 0.42, hd = Math.hypot(hx, hy) || 1;
        mag.g.visible = lb < 7.95;
        if (lb < 7.25) pose.aR = clawd.reach(1, mag.g.position.x + (hx / hd) * hl, mag.g.position.y + (hy / hd) * hl, mag.g.position.z - 0.02, 2.2);
        else pose.aR = [kf(lb, [[7.25, 0.9], [7.5, -0.2]]), 0.6, 0, 1];
        clawd.pose(pose);
        const mode = lb >= Q.peer - 0.15 && lb < 5.3 ? 'eye' : lb >= 5.45 && lb < 7.1 ? 'bug' : 'none';
        mag.view.visible = mode !== 'none';
        mag.glass.visible = mode === 'none';
        if (mode !== 'none') mag.tex.userData.redraw((c, w, h) => drawLens(c, w, h, mode, t, {
          blink: blinkAt(t, 1.3, 0.25), lx: Math.sin(lb * Math.PI) * 0.4, ly: 0.1, rasp: seg(lb, Q.raspberry, Q.raspberry + 0.12) * (1 - seg(lb, Q.raspberry + 0.75, Q.raspberry + 0.9)),
        }));
      } else {
        const yaw = yawAt(lb);
        const k = lb - Q.poof;
        pose = firing
          ? { yaw, pitch: -0.07 + Math.sin(t * 46) * 0.012, roll: Math.sin(lb * Math.PI * 0.5 + 1.2) * 0.07, sy: 1 - beatP * 0.05 + kick(since, 0, 7) * 0.2, crouch: 0.18,
              aR: [-0.35, 1.3, 0, 1.2], aL: [-0.35, 1.3, 0, 1.2], legs: [0.3, -0.2, 0.2, -0.3], splay: 0.18 }
          : { yaw, pitch: -0.05, sy: 1 + kick(k, 0, 6) * 0.12, aR: [-0.1 + seg(k, 0, 0.4) * 0.5, 1.2, 0, 1.2], aL: [-0.5, 0.9, 0, 1], eye: k > 0.3 ? 'happy' : 'normal', look: [-0.6, -0.5] };
        clawd.pose(pose);
        mag.g.visible = false;
      }

      // ---- the hero bug
      const bx = bugX(lb);
      let np = 0;
      if (!W) {
        const hop = bugHop(lb);
        const turn = kf(lb, [[5.6, 0], [5.95, Math.PI, smooth], [8, Math.PI]]);
        bug.g.visible = true;
        bug.g.position.set(bx, hop * 0.12, BUG_Z);
        bug.g.rotation.y = turn + (lb > 7 ? Math.sin(t * 30) * 0.06 : 0);
        bug.g.scale.setScalar(1.25);
        bug.pose(t, { walk: hop > 0 ? 1 : 0.4, tongue: seg(lb, Q.raspberry, Q.raspberry + 0.12) * (1 - seg(lb, Q.raspberry + 0.75, Q.raspberry + 0.9)), perk: lb > 7.4 ? 1 : 0, sq: kick(lb, Q.raspberry, 8) * 0.25 });
        bug.flag.visible = false;
        for (let i = 0; i < 30; i++) {
          const px = -0.9 + i * 0.062;
          if (px > bx - 0.08) break;
          prints.set(np++, px, 0.004, BUG_Z + (i % 2 ? 0.035 : -0.035), -Math.PI / 2, 0, 0, 1);
        }
      } else if (!done) {
        // it runs rings round Clawd, just ahead of the flame
        const a = yawAt(lb) + 0.9 + Math.sin(lb * 2.7) * 0.4, r = 1.9 + Math.sin(lb * 3.1) * 0.3;
        bug.g.visible = true;
        bug.g.position.set(Math.sin(a) * r, Math.abs(Math.sin(lb * Math.PI * 4)) * 0.06, Math.cos(a) * r);
        bug.g.rotation.y = a - Math.PI / 2 * Math.sign(Math.sin((lb - L.flip) * Math.PI * 0.5) || 1);
        bug.g.scale.setScalar(1.25);
        bug.pose(t, { run: true, perk: 1 });
        bug.flag.visible = false;
      } else {
        const k = lb - Q.poof;
        bug.g.visible = true;
        bug.g.position.set(-0.95, 0, 1.25);
        bug.g.rotation.y = -0.5;
        bug.g.scale.setScalar(1.4);
        bug.pose(t, { perk: 0.3 });
        bug.flag.visible = true;
        bug.flag.scale.setScalar(Math.max(0.001, back(seg(k, 0.1, 0.45))));
        bug.flag.rotation.z = Math.sin(t * 9) * 0.35;
      }
      prints.commit(np);
      markers.forEach((m) => (m.visible = !W));
      // ---- swarm
      let ns = 0;
      if (W) for (const b of swarm) {
        const u = lb - b.at;
        if (u < 0) continue;
        const d = b.r0 + u * b.sp;
        if (d > 9) continue;
        const a = b.a + Math.sin(u * 3 + b.zig) * 0.35;
        const x = Math.sin(a) * d, z = 0.2 + Math.cos(a) * d * 0.8, y = Math.abs(Math.sin(u * 9 + b.zig)) * 0.07;
        const s = 0.085 * b.sc * clamp(u * 6);
        shells.set(ns, x, y + s * 0.62, z, 0, a + Math.PI / 2, 0, s * 1.25, s * 0.75, s);
        shells.color(ns, b.col);
        heads.set(ns, x + Math.sin(a) * s * 1.2, y + s * 0.5, z + Math.cos(a) * s * 1.2, 0, 0, 0, s * 0.5);
        ns++;
      }
      shells.commit(ns);
      heads.commit(ns);

      // ---- fire
      let nf = 0, nsm = 0, nk = 0;
      const power = firing ? (since < 2 ? 0.8 : since < 4 ? 1.0 : 1.3) : 0;
      if (firing) {
        const life = 0.55;
        for (let i = 0; i < NF; i++) {
          const age = (((t / life + i / NF) % 1) + 1) % 1, te = t - age * life;
          if (te < L.flip * SPB) continue;
          nozzleAt(te / SPB, nz);
          const sp = (7.5 + hash(i) * 3) * power, dist = sp * age * life * (1 - age * 0.25);
          const spread = age * 0.9 * power;
          fire.set(nf++, nz.pos.x + nz.dir.x * dist + (hash(i + 1) - 0.5) * spread, nz.pos.y + dist * 0.05 + (hash(i + 2) - 0.5) * spread * 0.8 + age * age * 0.9, nz.pos.z + nz.dir.z * dist + (hash(i + 3) - 0.5) * spread,
            (0.14 + age * 1.15) * power, age, hash(i + 4), 1);
        }
        for (let i = 0; i < NS; i++) {
          const life2 = 1.6, age = (((t / life2 + i / NS) % 1) + 1) % 1, te = t - age * life2;
          if (te < L.flip * SPB) continue;
          nozzleAt(te / SPB, nz);
          const d = 3.0 + hash(i + 20) * 2.2;
          smoke.set(nsm++, nz.pos.x + nz.dir.x * d + (hash(i + 5) - 0.5) * 1.2, 0.8 + age * 3.2, nz.pos.z + nz.dir.z * d + (hash(i + 6) - 0.5), 0.6 + age * 1.6, age, hash(i + 7), 0.5);
        }
        for (let i = 0; i < NK; i++) {
          const life3 = 0.9, age = (((t / life3 + i / NK) % 1) + 1) % 1, te = t - age * life3;
          if (te < L.flip * SPB) continue;
          nozzleAt(te / SPB, nz);
          const d = (2 + hash(i + 30) * 5) * age * 2.2;
          sparks.set(nk++, nz.pos.x + nz.dir.x * d + (hash(i + 8) - 0.5) * 2.2 * age, nz.pos.y + (hash(i + 9) * 2.6 - 0.3) * age - 1.2 * age * age, nz.pos.z + nz.dir.z * d + (hash(i + 10) - 0.5) * 2.2 * age, 0.05 + hash(i + 11) * 0.05, age, hash(i), 1);
        }
      } else if (done) {
        // a last curl of smoke from the nozzle
        const k = lb - Q.poof;
        nozzleAt(lb, nz);
        for (let i = 0; i < 10; i++) {
          const age = ((k * 0.5 + i / 10) % 1);
          smoke.set(nsm++, nz.pos.x * 0.92 + Math.sin(age * 6 + i) * 0.05, 0.75 + age * 0.9, nz.pos.z * 0.92, 0.12 + age * 0.3, age, i * 0.37, 0.7 * (1 + kick(lb, Q.blow, 3)));
        }
      }
      fire.commit(nf, t);
      smoke.commit(nsm, t);
      sparks.commit(nk, t);
      for (const s of scorch) s.m.material.opacity = W ? clamp((lb - s.at) * 1.5) * 0.85 : 0;

      // ---- look: firelight
      nozzleAt(lb, nz);
      const flick = 0.75 + 0.25 * noise1(t * 19, 3) + beatP * 0.3;
      const lk = W ? { ...wild, pl: [
        { col: 0xff8a30, i: firing ? 5 * flick * power : 0.6, pos: [nz.pos.x + nz.dir.x * 0.7, 0.75, nz.pos.z + nz.dir.z * 0.7], dist: 6 },
        { col: 0xff5a10, i: firing ? 4 * flick * power : 0, pos: [nz.pos.x + nz.dir.x * 2.6, 0.9, nz.pos.z + nz.dir.z * 2.6], dist: 7 },
        { col: 0xff8a30, i: 0, pos: [0, 1, 1], dist: 5 }] } : calm;

      // ---- camera
      let cam;
      if (!W) {
        cam = kf(lb, [[0, 0], [3.5, 1]]) < 1 ? mixCam(CAM.calm0, CAM.calm1, lb / 3.5) : lb < 5.2 ? mixCam(CAM.calm1, CAM.peer, o5(seg(lb, 3.6, 4.05)))
          : lb < 6.5 ? mixCam(CAM.peer, CAM.bug, smooth(seg(lb, 5.2, 5.7))) : mixCam(CAM.bug, CAM.face, smooth(seg(lb, 6.5, 7.2)));
      } else if (since < 2) cam = mixCam(CAM.hero, CAM.hero2, since / 2);
      else if (since < 4) cam = mixCam(CAM.high, CAM.high2, (since - 2) / 2);
      else if (since < 6) cam = mixCam(CAM.side, CAM.side2, (since - 4) / 2);
      else cam = mixCam(CAM.end, CAM.end2, smooth(seg(since, 6, 8)));
      const roar = W ? Q.roar.reduce((a, r) => Math.max(a, kick(lb, r, 2.2)), 0) : 0;
      cam = shakeCam(cam, t, Math.max(F.trauma, firing ? 0.32 + roar * 0.4 : 0, !W ? kick(lb, Q.mask, 6) * 0.4 * (lb >= Q.mask ? 1 : 0) : 0), W ? 0.03 : 0.012);

      // ---- lettering
      wipeIn(env.ov, lb, 'debug');
      if (!W && lb >= L.glint) {
        const [sx, sy] = project(cam, cx + 0.27, 0.68, 0.3);
        sparkle(env.ov, sx, sy, seg(lb, L.glint, L.glint + 0.45), 130, '#fff3c8');
      }
      lettering(env.ov, lb, 'debug', env, { size: 140 });

      const fx = {
        ...F.fx, bloom: W ? 0.32 : 0.3, aperture: W ? 2.0 : 3.4, focus: Math.hypot(cam.p[0] - (W ? 0 : cx), cam.p[1] - 0.6, cam.p[2] - 0.3),
        vig: W ? 0.42 : 0.2, ca: W ? 1.4 + F.trauma * 3 + roar * 2 : 0.6, aoTint: W ? 0x120100 : 0x6a4406, sat: W ? 1.12 : 1.06,
      };
      return { cam, look: lk, fx, lightFocus: [W ? 0 : cx, 0.5, 0] };
    },
  };
}
