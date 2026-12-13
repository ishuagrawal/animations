// 8:15 AM — Muni Metro: platform, a crowded car, and the escalator up to Montgomery St.
import * as THREE from 'three';
import { box, group, lights, moveCam, kf, seg, easeOut, easeIO, bump, sign, glow, mat, lerp, panel, FONT } from '../kit.js';
import { trainCar, station, trainInterior } from '../transit.js';
import { makeClaude, blinkAt, briefcase, badge } from '../claude.js';
import { commuter } from '../people.js';
import { texMat, tiles } from '../tex.js';

function seat(p, x, z) {
  p.root.position.set(x, -0.2, z);
  p.legs.forEach((l) => (l.rotation.x = -1.45));
}

export function make() {
  // ---------- A: platform ----------
  const A = new THREE.Scene();
  A.background = new THREE.Color(0x24222c);
  A.fog = new THREE.Fog(0x24222c, 14, 34);
  lights(A, { sun: 0xfff2e0, sunI: 1.7, dir: [3, 9, 6], sky: 0xe6ecff, ground: 0x8a8490, hemi: 1.25, area: 13 });
  const st = station(A, 'CASTRO');
  const cars = [trainCar(A), trainCar(A)];
  const clA = makeClaude();
  A.add(clA.root);
  badge(clA.hip);
  briefcase(clA.handR);
  const ppl = [0, 1, 2, 3, 4].map((i) => { const p = commuter(i); A.add(p.root); return p; });
  const SPOT = [[-2.6, 1.5], [2.6, 1.1], [-0.9, 2.5], [4.2, 2.2], [-5.2, 1.3]];

  // ---------- B: inside the car ----------
  const B = new THREE.Scene();
  B.background = new THREE.Color(0x16141c);
  lights(B, { sun: 0xfff4e6, sunI: 1.5, dir: [1.5, 6, 4.5], sky: 0xfff6ea, ground: 0x9a94a8, hemi: 1.5, area: 6 });
  const car = trainInterior(B, { next: 'NEXT · MONTGOMERY' });
  const clB = makeClaude();
  car.g.add(clB.root);
  badge(clB.hip);
  briefcase(clB.handR);
  const riders = [0, 1, 2, 3, 4, 5, 6].map((i) => { const p = commuter(i + 2); car.g.add(p.root); return p; });
  riders[0].root.position.set(-2.1, 0, 0.15);
  riders[1].root.position.set(0.35, 0, 0.3);
  riders[2].root.position.set(2.5, 0, 0.1);
  riders[3].root.position.set(3.7, 0, 0.35);
  seat(riders[4], -3.2, -0.62);
  seat(riders[5], -1.4, -0.62);
  seat(riders[6], 1.4, -0.62);
  riders[1].root.rotation.y = -0.5;
  riders[2].root.rotation.y = 0.4;
  riders[3].root.rotation.y = -2.2;

  // ---------- C: escalator up to the street ----------
  const Cs = new THREE.Scene();
  Cs.background = new THREE.Color(0x2a2833);
  lights(Cs, { sun: 0xfff6e8, sunI: 2.2, dir: [1.5, 5, 6], sky: 0xeaf2ff, ground: 0xa8a0b0, hemi: 1.25, area: 8 });
  const fill = new THREE.PointLight(0xffe6c8, 7, 12);
  fill.position.set(0.3, 2.2, 3.2);
  Cs.add(fill);
  const RISE = 0.24, RUN = 0.34, N = 22;
  const steps = [];
  for (let i = 0; i < N; i++) steps.push(box(Cs, 1.3, 0.24, RUN + 0.02, i % 2 ? 0x8a929e : 0x7b8390, 0, 0, 0, { r: 0.02 }));
  const slope = Math.atan2(RISE, RUN), len = N * Math.hypot(RISE, RUN);
  for (const s of [-1, 1]) {
    const rail = box(Cs, 0.1, 0.9, len, mat(0xbfe0ea, { opacity: 0.35, rough: 0.1 }), s * 0.75, (N * RISE) / 2 + 0.35, (-N * RUN) / 2, { r: 0, cast: false });
    rail.rotation.x = slope;
    const hand = box(Cs, 0.13, 0.09, len, 0x1d1a22, s * 0.75, (N * RISE) / 2 + 0.83, (-N * RUN) / 2, { r: 0.03 });
    hand.rotation.x = slope;
    box(Cs, 1.6, 9, len + 4, texMat(tiles('#e2d8c6', '#bfb09a', 30, 20, { accent: '#e07a48', seed: 9 + s })), s * 1.65, 3, (-N * RUN) / 2, { r: 0, cast: false });
  }
  box(Cs, 5, 0.3, 12, 0x3a3640, 0, 6.6, -3, { r: 0, cast: false });
  box(Cs, 5, 0.4, 5, 0xcfd3da, 0, -0.2, 2, { r: 0, cast: false });
  // daylight at the top
  panel(Cs, 6, 5, 64, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#8fd0f0');
    gr.addColorStop(1, '#fff6e0');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
  }, 0, N * RISE + 1.0, -N * RUN - 1.5, { glow: 2.6 });
  sign(Cs, 'MONTGOMERY ST  ↑', 0.42, { bg: '#2a2233', color: '#ffffff', radius: 10, glow: 0.9 }, 0, N * RISE + 2.4, -N * RUN + 2.2);
  const clC = makeClaude();
  Cs.add(clC.root);
  briefcase(clC.handR);
  const upA = commuter(3), upB = commuter(5);
  Cs.add(upA.root, upB.root);

  let cur = A;
  return {
    get scene() { return cur; },
    scenes: [A, B, Cs],
    update(t, cam, ov) {
      let fx;
      if (t < 3.6) {
        cur = A;
        // train glides in, doors open
        const k = easeOut(seg(t, 0.15, 2.5));
        const tx = lerp(-34, -1.0, k);
        cars[0].g.position.set(tx, -0.85, -1.55);
        cars[1].g.position.set(tx - 13.5, -0.85, -1.55);
        const open = easeIO(seg(t, 2.6, 3.0));
        cars.forEach((c) => c.open(open));
        st.setBoard && (t > 2.4 ? this._b !== 2 && (st.setBoard('K  Downtown      Arriving'), (this._b = 2)) : this._b !== 1 && (st.setBoard('K  Downtown      1 min'), (this._b = 1)));
        // Claude: waiting, turns to watch it arrive, hops aboard
        const board = seg(t, 3.0, 3.6);
        const turn = kf(t, [[0.5, 0.5], [1.2, 2.2], [2.6, Math.PI]]);
        clA.root.position.set(lerp(0.4, -1.0, board), Math.sin(board * Math.PI * 2) ** 2 * 0.12, lerp(1.35, -0.25, board));
        clA.root.rotation.y = turn;
        const gust = bump(t, 0.8, 2.4);
        clA.pose({ blink: blinkAt(t, 2.3), look: [t < 0.6 ? -0.8 : 0, 0], tilt: gust * 0.07 * Math.sin(t * 9), wide: bump(t, 0.6, 1.6) * 0.6, step: t * 14, stepAmt: board > 0 ? 1 : 0, sy: 1 + Math.sin(t * 5) * 0.015 });
        ppl.forEach((p, i) => {
          const [x, z] = SPOT[i];
          const go = seg(t, 2.9 + i * 0.08, 3.6);
          const doorX = [-4.6, 2.6, -1.0, 2.6, -4.6][i];
          p.root.position.set(lerp(x, doorX + (i % 2 ? 0.3 : -0.3), go), 0, lerp(z, 0.25, go));
          p.root.rotation.y = Math.PI + (i === 2 ? 0.3 : 0);
          p.pose({ armL: i === 0 ? 1.2 : 0, nod: i === 0 ? 0.35 : 0, turn: i === 1 ? kf(t, [[0.4, 0], [1.0, 1.0], [2.4, 0.2]]) : 0, step: t * 9, stepAmt: go > 0 && go < 1 ? 0.8 : 0 });
        });
        moveCam(cam, { p: [5.4, 1.7, 4.1], t: [-0.6, 1.0, 0.3], fov: 32 }, { p: [4.5, 1.5, 3.8], t: [-0.8, 0.95, 0.1], fov: 32 }, easeIO(seg(t, 0, 3.6)));
        ov.chip('8:15 AM', 'Castro Station', t - 0.4, 2.6);
        ov.sfx('SCREEEEE', 820, 250, t - 1.4, { size: 150, hold: 1.0, burst: false, rot: -0.07, color: '#ffffff', color2: '#19d3e0', bounce: 0.25 });
        ov.sfx('DING-DONG', 1280, 200, t - 2.55, { size: 110, hold: 0.8, rot: 0.05, burstCol: '#ffe24a', burstDot: 'rgba(255,120,60,0.6)', color: '#ffffff', color2: '#bfe6ff' });
        fx = { focus: 0.52, band: 0.22, blur: 1.0, bloom: 0.6, look: { shadow: 0x9a8cff, shadowGain: 2.1, gain: 2.0, rim: 0xffe2b0, rimI: 0.9 } };
      } else if (t < 7.8) {
        cur = B;
        const u = t - 3.6;
        car.update(t);
        const sway = Math.sin(t * 2.6) * 0.07;
        const close = u > 2.3;
        clB.root.position.set(-0.72, 0, 0.32);
        clB.pose({
          tilt: sway, armL: 0.5, fwdL: 0.2,
          blink: close && u > 3.3 ? 0.7 : blinkAt(t, 2.1, 0.5),
          look: close ? [kf(u, [[2.3, 0], [2.7, 0.9], [3.6, 0.9], [3.9, 0]]), kf(u, [[2.3, 0], [2.7, -1], [3.6, -1], [3.9, 0]])] : [Math.sin(t * 0.9) * 0.6, 0],
          wide: close ? bump(u, 2.6, 3.3) * 0.7 : 0,
          sy: 1 + (close ? bump(u, 3.3, 3.7) * 0.08 : 0),
        });
        riders[0].pose({ armR: 2.95, turn: 0.3 });
        riders[0].root.rotation.z = sway * 0.4;
        // the tall neighbour notices him and waves
        riders[1].pose({ armL: 2.95, nod: close ? kf(u, [[2.5, 0], [2.9, 0.45]]) : 0, turn: close ? kf(u, [[2.5, 0], [2.9, -0.5]]) : 0.2, armR: close ? kf(u, [[2.9, 0], [3.2, 1.6]]) + Math.sin(u * 16) * 0.25 * seg(u, 3.1, 3.3) : 0, outR: 0.3 });
        riders[1].root.rotation.z = -sway * 0.4;
        riders[2].pose({ armL: 1.25, armR: 1.25, nod: 0.4 });
        riders[3].pose({ armR: 2.95 });
        riders[4].arms[0].p.rotation.x = -1.2; riders[4].arms[1].p.rotation.x = -1.2; riders[4].head.rotation.x = 0.4;
        riders[5].head.rotation.set(0.5 + Math.sin(t * 1.3) * 0.04, 0, 0.2);
        riders[6].head.rotation.y = Math.sin(t * 0.7) * 0.5;
        if (!close) {
          moveCam(cam, { p: [0.9, 1.45, 5.6], t: [-0.2, 1.05, 0], fov: 30 }, { p: [0.3, 1.35, 5.0], t: [-0.4, 1.0, 0], fov: 30 }, seg(u, 0, 2.3));
          ov.sfx('CLACK-CLACK', 1480, 900, u - 0.3, { size: 90, hold: 0.6, burst: false, rot: -0.05, color: '#ffffff', color2: '#b69ae0' });
          ov.sfx('CLACK-CLACK', 1420, 880, u - 1.5, { size: 90, hold: 0.6, burst: false, rot: 0.04, color: '#ffffff', color2: '#b69ae0' });
          fx = { focus: 0.55, band: 0.3, blur: 0.8, bloom: 0.45, look: { shadow: 0xa494ff, shadowGain: 2.1, gain: 2.3, rim: 0x8fe8ff, rimI: 0.8 } };
        } else {
          moveCam(cam, { p: [0.35, 0.5, 3.4], t: [-0.25, 0.78, 0.3], fov: 30 }, { p: [0.25, 0.48, 3.1], t: [-0.25, 0.8, 0.3], fov: 30 }, seg(u, 2.3, 4.2));
          ov.bubble('Morning, little guy!', 1330, 230, u - 2.95, { hold: 1.2, tx: -150, ty: 150 });
          fx = { focus: 0.4, band: 0.3, blur: 0.9, bloom: 0.45, look: { shadow: 0xa494ff, shadowGain: 2.1, gain: 2.3, rim: 0x8fe8ff, rimI: 0.8 } };
        }
        cam.position.y += Math.sin(t * 17) * 0.004;
      } else {
        cur = Cs;
        const u = t - 7.8;
        const off = (u * 1.5) % 1; // steps crawl up the incline
        steps.forEach((s, i) => s.position.set(0, (i + off) * RISE - 0.12, -(i + off) * RUN));
        const ride = (n, m, ph) => { const sI = n + u * 1.5; m.root.position.set(ph, sI * RISE, -sI * RUN); m.root.rotation.y = Math.PI; };
        ride(5.2, clC, 0.05);
        ride(10.2, upA, -0.28);
        upB.root.visible = false;
        clC.pose({ sy: 1 + bump(u, 0.9, 1.25) * 0.12, armL: bump(u, 0.9, 1.4) * 1.2, armR: 0 });
        clC.root.position.y += bump(u, 0.9, 1.25) * 0.14;
        upA.pose({ armR: 0.5 });
        upB.pose({ armL: 1.2, nod: 0.3 });
        moveCam(cam, { p: [0.4, 1.0, 3.3], t: [0, 2.3, -2.5], fov: 36 }, { p: [0.3, 1.4, 2.7], t: [0, 3.0, -3.2], fov: 36 }, easeIO(seg(u, 0, 1.8)));
        fx = { focus: 0.5, band: 0.3, blur: 0.8, bloom: 0.5 + seg(u, 1.0, 1.8) * 0.6, fade: easeIO(seg(u, 1.45, 1.8)), fadeCol: 0xfff6e6, look: { shadow: 0xa494ff, shadowGain: 2.0, gain: 1.5, rim: 0xfff0c0, rimI: 1.0 } };
      }
      return fx;
    },
  };
}
