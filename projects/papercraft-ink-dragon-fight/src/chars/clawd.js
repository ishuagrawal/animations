// Clawd as a paper cut-out. Proportions measured from refs/claude-mascot.png (250×189):
//   grid unit ≈ 18.25 px · body 8u × 6u · arms 2u × 2u at rows 2–4 · four legs 1u × 2u at
//   columns 0, 2, 5, 7 · eyes 1u squares at columns 1 and 6, row 1 · coral #DA7758.
// Built the way the reference builds its characters: a white die-cut backing, a dark ink outline and
// flat colour on top, as stacked card layers — printed on both sides, so he can flip like paper.
import * as THREE from 'three';
import { clamp, lerp, TAU } from '../core.js';
import { paper } from '../kit/paper.js';

export const U = 0.15;                 // metres per grid unit → Clawd stands 1.2 m tall
const CORAL = '#DA7758', INKLINE = '#2a1512', WHITE = '#fffaf0', VERMILION = '#ee3b24';
const B = 0.5 * U, O = 0.22 * U;      // white border and outline widths
const TW = 0.014, TO = 0.006, TF = 0.008;

let MATS = null;
function mats() {
  if (MATS) return MATS;
  const stain = { uStain: { value: 0 }, uPaint: { value: 0 }, uFlash: { value: 0 } };
  const fill = paper({ color: CORAL, gloss: 0.3, nrep: 2, nscale: 0.3, ink: false });
  // body-space stain (ink soaking up from one corner) + vermilion paint rising from the feet + hit flash
  fill.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, stain);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj; uniform float uStain, uPaint, uFlash; uniform mat4 uClawdInv;
      float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(ch(i), ch(i+vec2(1,0)), f.x), mix(ch(i+vec2(0,1)), ch(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 lp = (uClawdInv * vec4(vObj, 1.0)).xy / ${U.toFixed(3)};
        float nz = cn(lp * 1.3) * 0.6 + cn(lp * 4.0) * 0.4;
        float st = smoothstep(0.0, 0.25, uStain * 1.5 - (lp.y * 0.09 + (lp.x + 6.0) * 0.045) - nz * 0.45 + 0.1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015, 0.014, 0.02), st * step(0.001, uStain));
        float pt = smoothstep(0.0, 0.12, uPaint * 9.6 - lp.y + (nz - 0.5) * 0.5) * step(0.001, uPaint);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.13, 0.07), pt);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uFlash);`);
    sh.uniforms.uClawdInv = stain.uClawdInv;
  };
  stain.uClawdInv = { value: new THREE.Matrix4() };
  MATS = {
    fill, stain,
    white: paper({ color: WHITE, gloss: 0.2, ink: false }),
    line: paper({ color: INKLINE, gloss: 0.3, ink: false }),
    eye: paper({ color: '#0d0b0c', gloss: 0.7, ink: false }),
  };
  return MATS;
}

const box = (w, h, t, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, t), m);
// One rectangular piece of the rig: white backing + outline + fill, mirrored on the back.
// (cx, cy) is the rectangle centre relative to the returned group's origin (the joint).
function piece(w, h, cx, cy, zEps = 0) {
  const M = mats(), g = new THREE.Group();
  const wh = box(w + 2 * B, h + 2 * B, TW, M.white); wh.position.set(cx, cy, 0); g.add(wh);
  for (const s of [1, -1]) {
    const ol = box(w + 2 * O, h + 2 * O, TO, M.line); ol.position.set(cx, cy, s * (TW / 2 + TO / 2)); g.add(ol);
    const fl = box(w, h, TF, M.fill); fl.position.set(cx, cy, s * (TW / 2 + TO + TF / 2 - zEps)); g.add(fl);
  }
  return g;
}

export function makeClawd() {
  const M = mats(), root = new THREE.Group(), rig = new THREE.Group(), u = U;
  root.add(rig);
  const zFace = TW / 2 + TO + TF + 0.001;
  // body: 8u × 6u, bottom edge at 2u
  const body = piece(8 * u, 6 * u, 0, 5 * u); rig.add(body);
  // legs: pivot at the hip line (y = 2u)
  const legX = [-3.5, -1.5, 1.5, 3.5].map(x => x * u), legs = legX.map(x => { const l = piece(u, 2.3 * u, 0, -0.85 * u, 0.0012); l.position.set(x, 2 * u, 0); rig.add(l); return l; });
  // arms: pivot at the shoulder (body side, mid arm height y = 5u)
  const arms = [-1, 1].map(s => { const a = piece(2.3 * u, 2 * u, s * 0.85 * u, 0, 0.0012); a.position.set(s * 4 * u, 5 * u, 0); rig.add(a); const hand = new THREE.Group(); hand.position.set(s * 1.7 * u, 0, 0); a.add(hand); a.userData.hand = hand; return a; });
  // eyes (both faces of the card)
  const eyes = [];
  for (const s of [1, -1]) for (const ex of [-2.5, 2.5]) {
    const e = new THREE.Group(); e.position.set(ex * u, 6.5 * u, s * zFace); rig.add(e);
    const sq = box(u, u, 0.003, M.eye); e.add(sq);
    // happy: an upside-down U of three bars
    const hp = new THREE.Group(); const top = box(u * 1.25, u * 0.38, 0.003, M.eye); top.position.y = u * 0.3; const l1 = box(u * 0.38, u * 0.7, 0.003, M.eye); l1.position.set(-u * 0.435, -u * 0.05, 0); const l2 = l1.clone(); l2.position.x = u * 0.435; hp.add(top, l1, l2); e.add(hp);
    // hurt: > <
    const ht = new THREE.Group(); for (const k of [1, -1]) { const b1 = box(u * 1.1, u * 0.3, 0.003, M.eye); b1.rotation.z = k * 0.5 * Math.sign(ex) * s; b1.position.y = k * u * 0.26; ht.add(b1); } e.add(ht);
    // brow wedge (determined / angry): a coral triangle that cuts the eye's upper inner corner
    const tri = new THREE.Shape(); tri.moveTo(-0.62 * u, 0.62 * u); tri.lineTo(0.62 * u, 0.62 * u); tri.lineTo(0.62 * u, 0.1 * u); tri.closePath();
    const bw = new THREE.Mesh(new THREE.ShapeGeometry(tri), M.fill); bw.position.z = s * 0.003; bw.scale.x = -Math.sign(ex) * s; e.add(bw);
    eyes.push({ g: e, sq, hp, ht, bw, side: s, sx: Math.sign(ex) });
  }
  root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  const api = {
    root, rig, arms, legs, hand: i => arms[i].userData.hand, mats: M,
    // P: { x,y,z, ry, rz, sx, sy, legs:[4 lifts 0..1], legRot:[4], arms:[rotL, rotR], armY:[…], eye:{expr,dx,dy,open,scale}, stain, paint, flash, visible }
    pose(P = {}) {
      root.visible = P.visible !== false;
      root.position.set(P.x || 0, P.y || 0, P.z || 0);
      root.rotation.set(P.rx || 0, P.ry || 0, 0, 'YXZ');
      rig.rotation.z = P.rz || 0;
      rig.scale.set(P.sx ?? 1, P.sy ?? 1, 1);
      const L = P.legs || [0, 0, 0, 0], LR = P.legRot || [0, 0, 0, 0];
      legs.forEach((l, i) => { l.position.y = 2 * u + clamp(L[i] || 0) * 0.9 * u; l.rotation.z = LR[i] || 0; });
      const A = P.arms || [0, 0], AY = P.armY || [0, 0];
      arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (A[i] || 0); a.position.y = 5 * u + (AY[i] || 0) * u; });
      const E = P.eye || {}, expr = E.expr || 'open', open = E.open ?? 1, sc = E.scale ?? 1;
      eyes.forEach(e => {
        e.g.position.x = (e.sx * 2.5 + (E.dx || 0) * e.side) * u; e.g.position.y = (6.5 + (E.dy || 0)) * u;
        e.sq.visible = expr === 'open' || expr === 'wide' || expr === 'brow'; e.hp.visible = expr === 'happy'; e.ht.visible = expr === 'hurt'; e.bw.visible = expr === 'brow';
        const w = expr === 'wide' ? 1.3 : 1; e.sq.scale.set(w * sc, Math.max(0.14, open) * w * sc, 1);
      });
      M.stain.uStain.value = P.stain || 0; M.stain.uPaint.value = P.paint || 0; M.stain.uFlash.value = P.flash || 0;
      root.updateMatrixWorld(true);
      M.stain.uClawdInv.value.copy(rig.matrixWorld).invert();
      return api;
    },
  };
  return api.pose({});
}

// Walk/run cycle: returns pose fields for a phase (in steps) and energy 0..1.
export function gait(phase, e = 1) {
  const s = Math.sin(phase * TAU), c = Math.cos(phase * TAU);
  const lift = x => Math.max(0, x) * e;
  return {
    legs: [lift(s), lift(-s), lift(-s * 0.9 + 0.1 * c), lift(s * 0.9 - 0.1 * c)],
    legRot: [s * 0.22 * e, -s * 0.22 * e, -s * 0.22 * e, s * 0.22 * e],
    y: Math.abs(c) * 0.07 * e, rz: s * 0.045 * e,
    arms: [0.12 + c * 0.2 * e, 0.12 - c * 0.2 * e],
  };
}
// natural blink: closes briefly every few seconds
export function blink(t, seed = 0) {
  const p = (t * 0.31 + seed * 0.37) % 1, q = (t * 0.173 + seed * 0.11) % 1;
  const d = Math.min(Math.abs(p - 0.5), Math.abs(q - 0.5) * 1.8);
  return lerp(0.1, 1, clamp(d / 0.012 - 0.4));
}
export { CORAL, VERMILION };
