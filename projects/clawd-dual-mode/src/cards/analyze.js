// 05 ANALYZE — calm: lab coat, pointer, four tidy bars. Wild: goggles down, and the floor itself
// becomes the chart — a field of bars pumping to the beat, pies spinning past, a trend line
// climbing the wall, and Clawd riding the tallest bar into a lightning strike.
import * as THREE from 'three';
import { makeClawd, blinkAt } from '../clawd.js';
import { labcoat, safetySpecs, goggles } from '../costumes.js';
import { look } from '../stage.js';
import { iconTex } from '../icons.js';
import { L, PAL, CUES, SPB } from '../timeline.js';
import { flipFx, lettering, wipeIn, project, sparkle } from '../cardkit.js';
import { box, cyl, ball, cone, torus, tube, group, panel, M, glow, canvasTex, MONO, ROUND, DISPLAY, kf, seg, kick, pulse, pop, clamp, lerp, easeOut, o5, back, easeIn, smooth, rng, hash, noise1, mixCam, shakeCam, mixHex } from '../kit.js';
import { Flock, Puffs } from '../fxkit.js';

const P = PAL.analyze, Q = CUES.analyze;
const VALS = [0.34, 0.52, 0.45, 0.8], BARCOL = ['#4f86e8', '#f0b429', '#2a9d8f', '#e0218a'];

function drawChart(c, w, h, lb) {
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#2a2440';
  c.font = `600 34px ${ROUND}`;
  c.textBaseline = 'middle';
  c.fillText('Weekly snacks', 44, 48);
  c.fillStyle = '#9a96ad';
  c.font = `500 20px ${MONO}`;
  c.fillText('n = 4', 44, 84);
  const x0 = 70, y0 = h - 70, cw = w - 120, ch = h - 190;
  c.strokeStyle = '#e4e1ee';
  c.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(x0, y0 - (ch * i) / 4); c.lineTo(x0 + cw, y0 - (ch * i) / 4); c.stroke(); }
  c.strokeStyle = '#2a2440';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x0, y0 - ch - 10);
  c.lineTo(x0, y0);
  c.lineTo(x0 + cw, y0);
  c.stroke();
  VALS.forEach((v, i) => {
    const k = easeOut(seg(lb, Q.taps[i], Q.taps[i] + 0.45)), bw = cw / 4 - 36, bx = x0 + 18 + i * (cw / 4);
    const bh = ch * v * (0.16 + 0.84 * k) * (1 + kick(lb, Q.taps[i], 7) * 0.08 * (lb >= Q.taps[i] ? 1 : 0));
    c.fillStyle = BARCOL[i];
    c.globalAlpha = 0.35 + 0.65 * k;
    c.beginPath();
    c.roundRect(bx, y0 - bh, bw, bh, [10, 10, 0, 0]);
    c.fill();
    c.globalAlpha = 1;
    if (k > 0.5) {
      c.fillStyle = '#2a2440';
      c.font = `700 24px ${MONO}`;
      c.textAlign = 'center';
      c.fillText(String(Math.round(v * 20)), bx + bw / 2, y0 - bh - 20);
      c.textAlign = 'left';
    }
    c.fillStyle = '#9a96ad';
    c.font = `500 20px ${MONO}`;
    c.textAlign = 'center';
    c.fillText(['Mon', 'Tue', 'Wed', 'Thu'][i], bx + bw / 2, y0 + 28);
    c.textAlign = 'left';
  });
  const a = (lb - L.stop) / 0.35;
  if (a > 0) {
    const e = back(clamp(a));
    c.save();
    c.translate(w - 190, 64);
    c.rotate(0.06);
    c.scale(e, e);
    c.fillStyle = '#ff3b4e';
    c.beginPath();
    c.roundRect(-170, -36, 340, 72, 36);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = `700 28px ${MONO}`;
    c.textAlign = 'center';
    c.fillText('+ 2,000,000 rows', 0, 2);
    c.restore();
  }
}
function buildBoard(parent) {
  const g = group(parent, 1.12, 0, 0.12, [0, -0.4, 0]);
  const b = group(g, 0, 0.98, 0, [-0.1, 0, 0]);
  box(b, 1.18, 0.86, 0.035, 0xf1eef8, 0, 0, 0, { kind: 'plastic', r: 0.016 });
  const scr = panel(b, 1.1, 0.78, 760, () => {}, 0, 0, 0.0185, { rough: 0.55 });
  box(b, 1.0, 0.035, 0.07, 0xcfcbe0, 0, -0.44, 0.03, { kind: 'plastic', r: 0.012 });
  for (const [x, c] of [[-0.3, 0xd7263d], [-0.18, 0x2952e3], [-0.06, 0x1c1b24]]) cyl(b, 0.014, 0.014, 0.1, c, x, -0.412, 0.04, { kind: 'gloss', rot: [0, 0, Math.PI / 2], segs: 10, wuv: false });
  // tripod
  const wood = 0xc99562;
  for (const [x, z, rz, rx] of [[-0.36, 0.0, 0.17, 0.06], [0.36, 0.0, -0.17, 0.06], [0, -0.3, 0, -0.33]]) box(g, 0.045, 1.5, 0.045, wood, x, 0.72, z - 0.04, { kind: 'wood', r: 0.01, rot: [rx, 0, rz] });
  box(g, 0.84, 0.04, 0.04, wood, 0, 0.5, -0.05, { kind: 'wood', r: 0.01 });
  return { g, b, scr };
}
// glowing bar: bright cap, body fading toward the floor
function barMat() {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vCol; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){
        vCol = instanceColor; vY = position.y + 0.5;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){
        float top = step(0.5, vN.y);
        float face = 0.55 + 0.45 * abs(vN.x) * 0.6 + 0.25 * max(vN.z, 0.0);
        vec3 c = vCol * mix(0.14 + 0.6 * pow(vY, 1.5), 0.95, top) * mix(face, 1.0, top);
        c += vCol * top * 0.35 + vCol * pow(1.0 - max(dot(vN, vV), 0.0), 3.0) * 0.25;
        c += vCol * smoothstep(0.965, 1.0, vY) * 0.8 * (1.0 - top);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
function pieTex(seed) {
  return canvasTex(256, 256, (c, w) => {
    const R = rng(seed), cols = ['#4df3ff', '#ff4fd8', '#ffe14d', '#7c5cff', '#39ff88'];
    let a = -Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const d = i === 3 ? Math.PI * 1.5 - a : 0.6 + R() * 1.5;
      c.fillStyle = cols[(i + seed) % cols.length];
      c.beginPath();
      c.moveTo(w / 2, w / 2);
      c.arc(w / 2, w / 2, w / 2 - 6, a, a + d);
      c.fill();
      a += d;
    }
    c.fillStyle = '#1d0b4f';
    c.beginPath();
    c.arc(w / 2, w / 2, w * 0.17, 0, 7);
    c.fill();
  });
}

export function make({ stage }) {
  const root = new THREE.Group();
  const clawd = makeClawd();
  root.add(clawd.root);
  labcoat(clawd);
  const specs = safetySpecs(clawd.face);
  const gog = goggles(clawd.face);
  const board = buildBoard(root);
  // pointer: a free prop the hand reaches for
  const ptr = group(root);
  cyl(ptr, 0.012, 0.008, 0.9, 0x2a2440, 0, 0.45, 0, { kind: 'plastic', segs: 10, wuv: false });
  cyl(ptr, 0.018, 0.018, 0.16, 0x15111c, 0, 0.08, 0, { kind: 'rubber', segs: 10, wuv: false });
  const tipM = glow(0xff3b4e, 1.5).clone();
  ball(ptr, 0.022, tipM, 0, 0.9, 0, { cast: false });
  // clipboard tucked under the other arm
  const clip = group(clawd.handL, -0.02, -0.04, 0.1, [0.5, 0.4, 0.2]);
  box(clip, 0.26, 0.34, 0.012, 0x9a6a3a, 0, 0, 0, { kind: 'wood', r: 0.008 });
  box(clip, 0.22, 0.28, 0.006, 0xffffff, 0, -0.012, 0.009, { kind: 'paper', r: 0.003 });
  box(clip, 0.1, 0.03, 0.02, 0xb9bec8, 0, 0.158, 0.012, { kind: 'metal', r: 0.006 });

  // the field
  const GX = 17, GZ = 11, CELL = 0.62, NB = GX * GZ;
  const bars = new Flock(root, new THREE.BoxGeometry(1, 1, 1), barMat(), NB, { color: true, cast: false, recv: false });
  const cells = [];
  for (let iz = 0; iz < GZ; iz++) for (let ix = 0; ix < GX; ix++) {
    const x = (ix - (GX - 1) / 2) * CELL, z = (iz - 5.4) * CELL;
    cells.push({ x, z, d: Math.hypot(x, z * 1.15), h1: hash(ix * 7.3 + iz * 3.1), h2: hash(ix * 1.7 + iz * 9.3), centre: ix === (GX - 1) / 2 && Math.abs(z) < CELL * 0.75 });
  }
  const colA = new THREE.Color(0x4df3ff), colB = new THREE.Color(0xff4fd8), colC = new THREE.Color(0xffe14d), tmp = new THREE.Color();
  // pies
  const pies = [0, 1, 2].map((i) => {
    const t = pieTex(i + 1);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 48), [M(0x2a1466, 'gloss'), new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.5 }), new THREE.MeshStandardMaterial({ color: 0x000000, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.5 })]);
    m.castShadow = true;
    root.add(m);
    return m;
  });
  // the trend line climbing the back wall
  const tpts = [];
  for (let i = 0; i <= 60; i++) { const k = i / 60; tpts.push(new THREE.Vector3(lerp(-5.2, 5.0, k), 0.7 + 0.5 * k + 3.6 * Math.pow(k, 3.2) + Math.sin(k * 26) * 0.14 * (0.3 + k), -3.4)); }
  const tcurve = new THREE.CatmullRomCurve3(tpts);
  const TS = 240;
  const trend = new THREE.Mesh(new THREE.TubeGeometry(tcurve, TS, 0.045, 8), glow(0x39ff88, 3.4).clone());
  trend.layers.set(2);
  root.add(trend);
  const arrow = cone(root, 0.14, 0.34, glow(0x39ff88, 3.4), 0, 0, 0, { cast: false, segs: 16 });
  arrow.layers.set(2);
  // scatter points
  const NP = 90;
  const dots = new Flock(root, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), NP, { color: true, cast: false, recv: false, fx: true });
  // lightning
  const bolt = new Flock(root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 7, 9) }), 28, { cast: false, recv: false, fx: true });

  const calm = look({
    wall: P.calm, wallTop: 0xee8fae, floor: 0xf8b5ca, shadowCol: 0x7a2444, shadowOp: 0.36, pool: 0.16,
    icon: iconTex('analyze'), iconPos: [-2.5, 2.0, 2.9], iconAmt: 0.2, iconRot: -0.05, grid: 0.22, patCol: 0xffffff,
    hemi: { sky: 0xffffff, ground: 0xf5a3bd }, rimA: { col: 0xfff0f5, i: 1.3 }, rimB: { col: 0xd8f6ff, i: 0.9 },
  });
  const wild = look({
    wall: P.wild, wallTop: 0x0c0428, floor: 0x1a0a44, shadowCol: 0x000000, shadowOp: 0.5, pool: 0.4, spot: [0, 1.6, 4, 0.5],
    grid: 0.55, floorGrid: 0.6, patCol: 0x5a35d6,
    key: { col: 0xfff4f0, i: 1.8, dir: [-2.5, 6, 5] }, hemi: { sky: 0xd8d0ff, ground: 0x2a1080, i: 0.5 },
    rimA: { col: 0x4df3ff, i: 2.4, dir: [-5, 2.5, -4] }, rimB: { col: 0xff4fd8, i: 2.2, dir: [5, 2.5, -4] }, env: 0.35,
  });
  const CAM = {
    calm0: { p: [0.35, 1.45, 5.6], t: [0.38, 0.72, 0.1], fov: 25 },
    calm1: { p: [0.35, 1.4, 5.1], t: [0.38, 0.73, 0.1], fov: 25 },
    face: { p: [-0.1, 0.95, 2.8], t: [-0.15, 0.68, 0.2], fov: 25 },
    hero: { p: [-1.9, 1.25, 4.2], t: [-0.3, 0.75, 0.0], fov: 32, roll: -0.07 },
    hero2: { p: [-1.7, 1.3, 4.6], t: [-0.3, 0.78, 0.0], fov: 32, roll: -0.05 },
    high: { p: [2.6, 4.2, 6.4], t: [0, 0.5, -0.3], fov: 33, roll: 0.05 },
    high2: { p: [2.2, 4.5, 6.8], t: [0, 0.5, -0.3], fov: 33, roll: 0.03 },
    rise: { p: [-2.9, 0.7, 5.0], t: [0, 1.0, 0.0], fov: 33, roll: -0.06 },
    rise2: { p: [-2.6, 1.3, 5.4], t: [0, 2.3, 0.0], fov: 33, roll: -0.03 },
    end: { p: [0.5, 0.9, 5.4], t: [0, 2.75, 0], fov: 34, roll: 0.03 },
    end2: { p: [0.4, 1.0, 5.0], t: [0, 2.8, 0], fov: 34, roll: 0.02 },
  };
  const RISE = 2.45;
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  const barTop = (i, k = 1) => board.scr.localToWorld(v0.set(-0.55 + (70 + 18 + i * 160 + 62) / 760 * 1.1, 0.39 - (540 - 70 - 350 * VALS[i] * k) / 540 * 0.78, 0.02));

  return {
    group: root,
    update(lb, env) {
      const t = lb * SPB;
      const F = flipFx(lb, 'analyze');
      const W = F.wild, since = F.since;
      const beatP = pulse(lb, 5);
      root.updateMatrixWorld(true);

      // ---- costume
      const down = lb >= Q.snap;
      specs.g.visible = !down;
      gog.g.visible = true;
      gog.set(down ? 0 : 1);
      const gs = 1 + (lb >= Q.snap ? kick(lb, Q.snap, 9) * 0.2 : 0);
      gog.g.scale.set(gs, gs, 1);
      gog.lens.emissive.set(0x7df9ff);
      gog.lens.emissiveIntensity = W ? 1.6 + beatP * 1.6 : 0;
      gog.lens.opacity = W ? 0.75 : 0.3;

      // ---- Clawd
      const riseK = W ? o5(seg(lb, Q.rise, Q.rise + 0.9)) : 0;
      const yTop = riseK * RISE;
      let pose;
      const X0 = -0.2;
      if (!W) {
        const which = Q.taps.reduce((a, s, i) => (lb >= s - 0.4 ? i : a), 0);
        const tapK = Q.taps.reduce((a, s) => Math.max(a, kick(lb, s, 8) * (lb >= s ? 1 : 0)), 0);
        const pointing = lb < L.stop - 0.5;
        const idle = smooth(seg(lb, 5.2, 5.6));
        pose = {
          pos: [X0, 0, 0], yaw: lerp(0.32, 0.0, smooth(seg(lb, 6.4, 6.8))), pitch: kick(lb, Q.nod, 5) * 0.1 * Math.cos((lb - Q.nod) * 9) * (lb >= Q.nod ? 1 : 0),
          sy: 1 + tapK * 0.04 + kick(lb, Q.snap, 8) * 0.1 * (lb >= Q.snap ? 1 : 0), crouch: kf(lb, [[7.5, 0], [7.9, 0.45, easeOut], [8, 0.45]]),
          look: kf(lb, [[0, [0.9, 0.3]], [5.2, [0.9, 0.3]], [5.5, [0, 0], o5], [6, [0, 0]], [6.15, [0.95, 0.5], o5], [6.5, [0.95, 0.5]], [6.8, [0, 0], o5], [8, [0, 0]]]),
          eye: lb >= Q.nod && lb < Q.nod + 0.9 ? 'happy' : lb >= L.stop && lb < 6.5 ? 'wide' : 'normal', blink: blinkAt(t, 2.5, 1.1),
          lid: kf(lb, [[L.glint, 0], [L.glint + 0.2, 0.5, o5], [8, 0.5]]), brow: kf(lb, [[L.glint, 0], [L.glint + 0.2, 0.3, o5], [8, 0.3]]),
          aL: [-0.3, 0.9, 0, 1],
        };
        clawd.pose(pose);
        // pointer tip on the bar, a little bounce on each tap
        const tip = barTop(which, 1).clone();
        tip.z += 0.03 + tapK * -0.02;
        tip.y += -0.03 + (1 - tapK) * 0.0;
        const rest = v1.set(X0 + 0.75, 1.1, 0.45);
        const T = pointing ? tip : tip.lerp(rest, idle);
        // slide between bars
        if (pointing && which > 0) { const k = smooth(seg(lb, Q.taps[which] - 0.4, Q.taps[which] - 0.05)); const prev = barTop(which - 1, 1).clone(); prev.z += 0.03; prev.y -= 0.03; T.copy(prev.lerp(barTop(which, 1).clone().add(v1.set(0, -0.03 + (1 - k) * 0.06, 0.03)), k)); }
        const sh = v1.set(X0 + 0.45, 0.52, 0.12);
        const dir = T.clone().sub(sh).normalize();
        const base = T.clone().addScaledVector(dir, -0.9);
        ptr.position.copy(base);
        ptr.quaternion.setFromUnitVectors(v0.set(0, 1, 0), dir);
        ptr.visible = true;
        const hp = base.clone().addScaledVector(dir, 0.08);
        pose.aR = clawd.reach(1, hp.x, hp.y, hp.z, 2.4);
        clawd.pose(pose);
        tipM.emissiveIntensity = 1.5 + tapK * 4;
      } else {
        const k = lb - Q.zap;
        const zap = lb >= Q.zap;
        pose = {
          pos: [0, yTop + (lb < Q.rise ? Math.abs(Math.sin(lb * Math.PI)) * 0.06 : 0), 0],
          yaw: lb < Q.rise ? Math.sin(lb * Math.PI * 0.5) * 0.35 : 0.0, pitch: zap ? -0.14 : 0.04 + beatP * 0.08, roll: lb < Q.rise ? Math.sin(lb * Math.PI) * 0.07 : 0,
          sy: 1 - beatP * 0.05 + kick(since, 0, 7) * 0.2 + (zap ? kick(k, 0, 5) * 0.16 : 0) - kick(lb, Q.rise, 6) * 0.2 * (lb >= Q.rise ? 1 : 0),
          aR: zap ? [1.35, 0.15, 0, 1.25] : [0.5 + Math.sin(lb * Math.PI * 2) * 0.5, 0.5, 0, 1.2],
          aL: zap ? [0.6, 0.3, 0, 1.1] : [0.5 + Math.sin(lb * Math.PI * 2 + Math.PI) * 0.5, 0.5, 0, 1.2],
          legs: [0, 1, 2, 3].map((i) => (lb < Q.rise ? Math.sin(lb * Math.PI * 2 + i * 1.6) * 0.16 : 0)), splay: lb >= Q.rise ? 0.14 : 0,
          eye: 'wide', lid: 0, glint: 1,
        };
        clawd.pose(pose);
        // pointer held aloft
        clawd.hand(1, v0);
        ptr.visible = true;
        ptr.position.copy(v0).add(v1.set(0, -0.05, 0));
        ptr.rotation.set(0, 0, zap ? -0.12 : Math.sin(lb * Math.PI * 2) * 0.5 - 0.3);
        tipM.emissiveIntensity = zap ? 9 : 2 + beatP * 3;
      }
      board.g.visible = !W;
      if (!W) board.scr.userData.tex.userData.redraw((c, w, h) => drawChart(c, w, h, lb));

      // ---- the field of bars
      let nb = 0;
      if (W) {
        const reach = since < 2 ? 2.6 : since < 4 ? 4.6 : 9;
        const amp = since < 2 ? 0.6 : since < 4 ? 0.95 : 1.35;
        for (const c of cells) {
          const erupt = clamp((since - c.d * 0.12) * 3) * (c.d < reach ? 1 : clamp((since - (c.d < 4.6 ? 2 : 4)) * 4));
          if (erupt <= 0.001 && !c.centre) continue;
          // spectrum: beat pulse rolling out from the centre + per-bar character
          const roll = Math.max(0, Math.sin((lb - c.d * 0.22) * Math.PI * 2)) ** 2;
          let h = (0.12 + c.h1 * 0.5 + roll * (0.5 + c.h2 * 0.9) + pulse(lb, 4, 0.5, c.h2) * 0.35) * amp * erupt;
          h *= (c.z > 0.5 ? lerp(1, 0.22, clamp((c.z - 0.5) / 1.6)) : 1 + clamp(-c.z * 0.16, 0, 0.7));
          if (lb >= Q.zap) h *= 1 + kick(lb, Q.zap, 2.5) * 0.9;
          let w = CELL * 0.62;
          if (c.centre) { h = Math.max(0.02, yTop); w = CELL * 1.5; if (!(c.z > -0.2 && c.z < 0.4)) continue; }
          else if (c.d < 1.25) continue;
          bars.set(nb, c.x, h / 2, c.centre ? 0 : c.z, 0, 0, 0, w, h, w);
          const k = clamp(h / 2.2);
          tmp.copy(colA).lerp(colB, k).lerp(colC, clamp((k - 0.6) * 2.2)).multiplyScalar(c.centre ? 1.15 : 0.7 + roll * 0.55);
          bars.mesh.setColorAt(nb, tmp);
          nb++;
        }
      }
      bars.commit(nb);
      // pies
      pies.forEach((m, i) => {
        const u = since - 0.6 - i * 1.3;
        m.visible = W && u > 0;
        if (!m.visible) return;
        const ph = (u * 0.21 + i * 0.37) % 1, dir = i % 2 ? -1 : 1;
        m.position.set(dir * lerp(-6.5, 6.5, ph), 2.3 + i * 0.7 + Math.sin(ph * Math.PI) * 0.9, -1.6 + i * 0.5);
        m.rotation.set(Math.PI / 2 + Math.sin(u * 2) * 0.35, 0, u * 7 * dir);
        m.scale.setScalar(0.8 + i * 0.25);
      });
      // trend line
      const tk = W ? clamp((since - 0.4) / 5.2) : 0;
      trend.visible = arrow.visible = tk > 0.005;
      if (trend.visible) {
        trend.geometry.setDrawRange(0, Math.floor(tk * TS) * 8 * 6);
        const p = tcurve.getPointAt(tk), tg = tcurve.getTangentAt(tk);
        arrow.position.copy(p).addScaledVector(tg, 0.12);
        arrow.quaternion.setFromUnitVectors(v0.set(0, 1, 0), tg);
        trend.material.emissiveIntensity = 2.6 + beatP * 2;
      }
      // scatter cloud drifting up
      let nd = 0;
      if (W) for (let i = 0; i < NP; i++) {
        const u = since * (0.1 + hash(i) * 0.1) + hash(i + 50);
        if (since < hash(i + 9) * 2) continue;
        const ph = u % 1, x = (hash(i + 3) * 2 - 1) * 5.4, z = -2.6 + hash(i + 4) * 3.4;
        const r = 0.03 + hash(i + 5) * 0.04;
        dots.set(nd, x + Math.sin(ph * 6 + i) * 0.2, 0.3 + ph * 4.4 + x * 0.12, z, 0, 0, 0, r * (1 + beatP * 0.6) * Math.sin(ph * Math.PI));
        dots.mesh.setColorAt(nd, tmp.set([0x4df3ff, 0xff4fd8, 0xffe14d, 0xffffff][i % 4]).multiplyScalar(2.2));
        nd++;
      }
      dots.commit(nd);
      // lightning into the pointer tip
      let nl = 0;
      const zk = lb - Q.zap;
      if (W && zk >= 0 && zk < 1.2 && Math.floor(zk * 12) % 3 !== 2) {
        clawd.hand(1, v0);
        const tx = v0.x - 0.1, ty = v0.y + 0.82, seedF = Math.floor(zk * 6);
        let px = tx, py = ty;
        for (let i = 0; i < 12; i++) {
          const ny = py + 0.42, nx = tx + (hash(i * 3.1 + seedF * 7) - 0.5) * 1.3 * (i / 12 + 0.15);
          const len = Math.hypot(nx - px, ny - py);
          bolt.set(nl++, (px + nx) / 2, (py + ny) / 2, 0.05, 0, 0, -Math.atan2(nx - px, ny - py), 0.05 * (1 - zk * 0.5), len, 0.05);
          if (i % 4 === 2) { const bx = nx + (hash(i + seedF) - 0.5) * 1.6, by = ny + 0.5; bolt.set(nl++, (nx + bx) / 2, (ny + by) / 2, 0.05, 0, 0, -Math.atan2(bx - nx, by - ny), 0.025, Math.hypot(bx - nx, by - ny), 0.025); }
          px = nx;
          py = ny;
        }
      }
      bolt.commit(nl);

      // ---- camera
      let cam;
      if (!W) cam = lb < L.stop ? mixCam(CAM.calm0, CAM.calm1, lb / L.stop) : mixCam(CAM.calm1, CAM.face, smooth(seg(lb, 6.3, 7.9)));
      else if (since < 2) cam = mixCam(CAM.hero, CAM.hero2, since / 2);
      else if (since < 4) cam = mixCam(CAM.high, CAM.high2, (since - 2) / 2);
      else if (since < 6) cam = mixCam(CAM.rise, CAM.rise2, o5(seg(since, 4, 5)));
      else cam = mixCam(CAM.end, CAM.end2, smooth(seg(since, 6, 8)));
      const hits = W ? Math.max(...Q.erupt.map((r) => kick(lb, r, 3)), kick(lb, Q.zap, 2.5) * 1.3 * (lb >= Q.zap ? 1 : 0)) : 0;
      cam = shakeCam(cam, t, Math.max(F.trauma, hits * 0.6) + (W ? beatP * 0.1 : 0), W ? 0.03 : 0.012);

      // ---- lettering
      wipeIn(env.ov, lb, 'analyze');
      if (!W && lb >= L.glint) {
        const [sx, sy] = project(cam, X0 + 0.27, 0.68, 0.3);
        sparkle(env.ov, sx, sy, seg(lb, L.glint, L.glint + 0.45), 130);
      }
      lettering(env.ov, lb, 'analyze', env);

      const zapF = W && zk >= 0 ? kick(zk, 0, 6) * 0.5 : 0;
      const lk = W ? { ...wild, pl: [{ col: 0x9fe8ff, i: zk >= 0 && zk < 1.2 ? 14 : 0, pos: [0, yTop + 1.6, 0.6], dist: 8 }, { col: 0x4df3ff, i: 2.5 + beatP * 2, pos: [-1.6, 0.6, 1.2], dist: 5 }, { col: 0xff4fd8, i: 2.5 + beatP * 2, pos: [1.6, 0.6, 1.2], dist: 5 }] } : calm;
      const fx = {
        ...F.fx, flash: Math.max(F.fx.flash ?? 0, zapF), bloom: W ? 0.4 : 0.3, aperture: W ? 1.6 : 3.2, focus: Math.hypot(cam.p[0], cam.p[1] - 0.6 - yTop, cam.p[2] - 0.2),
        vig: W ? 0.4 : 0.2, ca: W ? 1.4 + F.trauma * 3 + hits * 2 : 0.6, aoTint: W ? 0x0a0326 : 0x7a2444, sat: W ? 1.12 : 1.06,
      };
      return { cam, look: lk, fx, lightFocus: [0, 0.5 + yTop, 0] };
    },
  };
}
