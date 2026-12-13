// Claude, the blocky orange mascot: a wide body, two stub arms, four little legs and two tall eyes.
// Origin is on the floor between the feet. Facing +Z.
import * as THREE from 'three';
import { box, group, mat, C, lerp, rimify } from './kit.js';

export function makeClaude(o = {}) {
  const color = o.color ?? C.claude;
  const root = new THREE.Group();
  const hip = group(root, 0, 0.15, 0); // squash pivot at the bottom of the body
  const body = box(hip, 0.8, 0.5, 0.46, color, 0, 0.25, 0, { r: 0.02 });

  const eyes = [-1, 1].map((s) => {
    const g = group(hip, 0.2 * s, 0.33, 0.231);
    const e = box(g, 0.075, 0.15, 0.02, 0x1d1a22, 0, 0, 0, { r: 0.004, cast: false, rough: 0.4 });
    // an eyelid that slides down over the eye (same colour as the body)
    const lid = box(g, 0.115, 0.1, 0.03, color, 0, 0.14, 0.004, { r: 0.004, cast: false });
    return { g, e, lid };
  });
  const arms = [-1, 1].map((s) => {
    const p = group(hip, 0.4 * s, 0.2, 0);
    box(p, 0.11, 0.15, 0.24, color, 0.055 * s, 0, 0, { r: 0.015 });
    const hand = group(p, 0.12 * s, 0, 0);
    return { p, hand };
  });
  const legs = [-0.31, -0.17, 0.17, 0.31].map((x) => {
    const p = group(root, x, 0.16, 0);
    box(p, 0.085, 0.17, 0.2, color, 0, -0.08, 0, { r: 0.012 });
    return p;
  });
  const top = group(hip, 0, 0.5, 0); // hats etc.

  const def = { blink: 0, lid: 0, brow: 0, look: [0, 0], armL: 0, armR: 0, fwdL: 0, fwdR: 0, step: 0, stepAmt: 0, sx: 1, sy: 1, tilt: 0, lean: 0, wide: 0 };
  const api = {
    root, hip, body, eyes, arms, legs, top,
    handL: arms[0].hand, handR: arms[1].hand,
    // blink 0..1 closed · lid 0..1 droopy · brow tilt (+ sad, − angry) · look [x,y] in −1..1
    // armL/armR raise (rad) · fwdL/fwdR swing forward · step phase + stepAmt · sx/sy squash · tilt roll · lean pitch
    pose(p = {}) {
      const q = { ...def, ...p };
      hip.scale.set(q.sx, q.sy, q.sx);
      hip.rotation.set(q.lean, 0, q.tilt);
      const bob = Math.abs(Math.sin(q.step)) * 0.035 * q.stepAmt;
      hip.position.y = 0.15 + bob;
      eyes.forEach(({ g, e, lid }, i) => {
        const s = i ? 1 : -1;
        g.position.x = 0.2 * s + q.look[0] * 0.035;
        g.position.y = 0.33 + q.look[1] * 0.03;
        e.scale.set(1 + q.wide * 0.25, Math.max(0.08, (1 - q.blink) * (1 + q.wide * 0.2)), 1);
        lid.position.y = lerp(0.135, 0.062, q.lid);
        lid.rotation.z = -q.brow * s;
        lid.visible = q.lid > 0.01;
      });
      arms[0].p.rotation.set(0, q.fwdL, -q.armL);
      arms[1].p.rotation.set(0, -q.fwdR, q.armR);
      legs.forEach((l, i) => {
        l.rotation.x = Math.sin(q.step + (i % 2 ? Math.PI : 0)) * 0.7 * q.stepAmt;
        l.position.y = 0.16 + Math.max(0, Math.sin(q.step + (i % 2 ? Math.PI : 0))) * 0.03 * q.stepAmt;
      });
      return api;
    },
  };
  rimify(root);
  api.pose();
  return api;
}

// natural blink: returns 0..1 closedness for time t (period-ish, deterministic)
export function blinkAt(t, every = 2.7, off = 0) {
  const x = (t + off) % every;
  return x < 0.12 ? Math.sin((x / 0.12) * Math.PI) : 0;
}

// accessories ---------------------------------------------------------------------------------
export function nightcap(parent) {
  const g = group(parent, 0.12, 0, 0);
  box(g, 0.5, 0.07, 0.4, 0xffffff, 0, 0.03, 0, { r: 0.03 });
  const a = box(g, 0.42, 0.16, 0.34, 0x6f8fd8, 0, 0.13, 0, { r: 0.05 });
  const b = box(g, 0.26, 0.14, 0.24, 0x6f8fd8, 0.1, 0.24, 0, { r: 0.05 });
  b.rotation.z = -0.5;
  const c = box(g, 0.14, 0.14, 0.14, 0x6f8fd8, 0.24, 0.25, 0, { r: 0.04 });
  c.rotation.z = -1.1;
  box(g, 0.11, 0.11, 0.11, 0xffffff, 0.33, 0.19, 0, { r: 0.05 });
  return g;
}
export function badge(parent) {
  const g = group(parent, 0.27, 0.1, 0.236);
  box(g, 0.075, 0.095, 0.012, 0xffffff, 0, 0, 0, { r: 0.005, cast: false });
  box(g, 0.04, 0.035, 0.014, 0x6f8fd8, 0, 0.014, 0.002, { r: 0.004, cast: false });
  box(g, 0.048, 0.01, 0.014, 0x9aa3ad, 0, -0.026, 0.002, { r: 0, cast: false });
  return g;
}
export function briefcase(parent) {
  const g = group(parent, 0, -0.14, 0);
  box(g, 0.26, 0.18, 0.08, 0x7a4b2c, 0, 0, 0, { r: 0.02 });
  box(g, 0.1, 0.03, 0.03, 0x4a2c18, 0, 0.1, 0, { r: 0.01 });
  box(g, 0.05, 0.04, 0.085, C.yellow, 0, 0.03, 0, { r: 0.005, metal: 0.5, rough: 0.4 });
  return g;
}
export { mat };
