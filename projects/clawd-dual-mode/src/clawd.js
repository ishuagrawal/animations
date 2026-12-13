// Clawd, built 1:1 from the pixel mascot — 8×6 body, 2×2 arms on rows 2–3, four 1×2 legs on
// columns 0/2/5/7, 1×1 eyes on row 1 — as a soft-touch vinyl figure. One pixel = 0.1 units.
// The root sits on the floor between the feet and faces +Z. Costumes hang off the anchors.
import * as THREE from 'three';
import { box, group, M, C, lerp, clamp } from './kit.js';

export const DEF = {
  pos: [0, 0, 0],
  yaw: 0, pitch: 0, roll: 0, // pitch + = lean toward the camera, roll + = tip to Clawd's left
  sy: 1, sx: null, // squash: sy on the body; sx defaults to volume-preserving
  crouch: 0, // 0..1 legs fold
  aL: [0, 0, 0, 1], // [raise, forward, twist, extend]
  aR: [0, 0, 0, 1],
  legs: [0, 0, 0, 0], // swing per leg, left → right
  splay: 0,
  eye: 'normal', // normal · happy · squeeze · wide · dot · closed
  blink: 0, lid: 0, brow: 0, // lid 0..1 lowers the upper lid; brow tilts it (+ angry, − worried)
  look: [0, 0], // −1..1
  glint: 1,
  wink: 0, // −1 / +1 closes that side's eye
};

export function makeClawd(o = {}) {
  const color = o.color ?? 0xd2704f; // a shade under the brand orange, so the lit faces land on it
  const bodyMat = M(color, 'vinyl');
  const eyeMat = M(0x120e18, 'gloss');
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const hip = group(root, 0, 0.2, 0);
  hip.rotation.order = 'YXZ';
  const body = box(hip, 0.8, 0.6, 0.5, bodyMat, 0, 0.3, 0, { r: 0.035, seg: 4 });

  const eyes = [-1, 1].map((s) => {
    const g = group(hip, 0.25 * s, 0.45, 0.25);
    const sq = box(g, 0.1, 0.1, 0.03, eyeMat, 0, 0, 0.006, { r: 0.008, cast: false });
    const glint = box(sq, 0.02, 0.02, 0.004, M(0xffffff, 'matte', { emissive: 0xffffff, ei: 0.25 }), -0.024, 0.024, 0.0155, { r: 0.002, cast: false, recv: false });
    const lid = box(g, 0.135, 0.1, 0.026, bodyMat, 0, 0.1, 0.024, { r: 0.008, cast: false });
    // alternate shapes
    const happy = group(g, 0, 0, 0.006);
    for (const d of [-1, 1]) box(happy, 0.075, 0.032, 0.03, eyeMat, 0.022 * d, 0, 0, { r: 0.008, cast: false, rot: [0, 0, -0.7 * d] });
    const squeeze = group(g, 0, 0, 0.006);
    for (const d of [-1, 1]) box(squeeze, 0.085, 0.03, 0.03, eyeMat, 0, 0.022 * d, 0, { r: 0.008, cast: false, rot: [0, 0, 0.42 * d * s] });
    return { g, sq, glint, lid, happy, squeeze, s };
  });

  const arms = [-1, 1].map((s) => {
    const p = group(hip, 0.4 * s, 0.3, 0);
    p.rotation.order = 'YZX';
    const mesh = box(p, 0.2, 0.2, 0.24, bodyMat, 0.1 * s, 0, 0, { r: 0.028 });
    const sleeve = group(p, 0, 0, 0);
    const hand = group(p, 0.2 * s, 0, 0);
    return { p, mesh, sleeve, hand, s };
  });
  const legs = [-0.35, -0.15, 0.15, 0.35].map((x) => {
    const p = group(root, x, 0.2, 0);
    const mesh = box(p, 0.1, 0.22, 0.2, bodyMat, 0, -0.1, 0, { r: 0.02 });
    return { p, mesh };
  });

  const anchors = {
    top: group(hip, 0, 0.6, 0),
    face: group(hip, 0, 0.45, 0.25),
    chest: group(hip, 0, 0.2, 0.25),
    back: group(hip, 0, 0.3, -0.25),
    torso: group(hip, 0, 0, 0),
  };

  const api = {
    root, hip, body, eyes, arms, legs, ...anchors,
    handL: arms[0].hand, handR: arms[1].hand,
    sleeveL: arms[0].sleeve, sleeveR: arms[1].sleeve,
    bodyMat,
    pose(p = {}) {
      const q = { ...DEF, ...p };
      root.position.set(q.pos[0], q.pos[1], q.pos[2]);
      root.rotation.set(0, q.yaw, 0);
      const cr = clamp(q.crouch);
      hip.position.y = 0.2 * (1 - 0.62 * cr);
      hip.rotation.set(q.pitch, 0, q.roll);
      const sx = q.sx ?? 1 / Math.sqrt(q.sy);
      hip.scale.set(sx, q.sy, sx);
      for (const e of eyes) {
        e.g.position.x = 0.25 * e.s + q.look[0] * 0.03;
        e.g.position.y = 0.45 + q.look[1] * 0.025;
        const shape = q.eye;
        e.happy.visible = shape === 'happy';
        e.squeeze.visible = shape === 'squeeze';
        const sqOn = !e.happy.visible && !e.squeeze.visible;
        e.sq.visible = sqOn;
        let w = 1, h = 1;
        if (shape === 'wide') { w = 1.3; h = 1.35; }
        if (shape === 'dot') { w = 0.55; h = 0.55; }
        if (shape === 'closed') h = 0.14;
        h *= lerp(1, 0.12, clamp(q.wink === e.s ? 1 : q.blink));
        e.sq.scale.set(w, h, 1);
        e.glint.visible = q.glint > 0.5 && h > 0.5;
        e.glint.scale.set(1 / w, 1 / h, 1);
        e.lid.visible = q.lid > 0.01 && sqOn;
        e.lid.position.y = lerp(0.105, 0.045, clamp(q.lid));
        e.lid.rotation.z = -q.brow * e.s;
      }
      const A = [q.aL, q.aR];
      arms.forEach((a, i) => {
        const v = A[i];
        a.p.rotation.set(v[2] ?? 0, -a.s * v[1], a.s * v[0]);
        a.p.scale.set(Math.max(v[3] ?? 1, 0.01), 1, 1);
      });
      legs.forEach((l, i) => {
        l.p.position.y = 0.2 * (1 - 0.62 * cr);
        l.p.scale.y = 1 - 0.62 * cr;
        l.p.rotation.set(-q.legs[i], 0, (i < 2 ? -1 : 1) * q.splay * (i === 0 || i === 3 ? 1 : 0.5));
      });
      return api;
    },
    // Arm pose [raise, forward, twist, extend] that puts a hand on a world point (stretchy arms).
    // Uses the root's position and yaw; ignores lean, so it is exact for an upright body.
    reach(side, x, y, z, max = 2.6) {
      const yaw = root.rotation.y, c = Math.cos(yaw), sn = Math.sin(yaw);
      const dx0 = x - root.position.x, dz0 = z - root.position.z;
      const lx = dx0 * c - dz0 * sn, lz = dx0 * sn + dz0 * c; // into root space
      const dx = (lx - 0.4 * side) * side, dy = y - root.position.y - hip.position.y - 0.3 * hip.scale.y, dz = lz;
      const len = Math.hypot(dx, dy, dz);
      return [Math.asin(clamp(dy / len, -1, 1)), Math.atan2(dz, dx), 0, clamp(len / 0.2, 0.6, max)];
    },
    // world position of a hand (side −1 = Clawd's right arm on screen-left… i.e. arms[0])
    hand(side, out = new THREE.Vector3()) {
      root.updateWorldMatrix(true, true);
      return (side < 0 ? arms[0].hand : arms[1].hand).getWorldPosition(out);
    },
  };
  api.pose();
  return api;
}

// natural blink: 0..1 closedness at time t (deterministic)
export function blinkAt(t, every = 2.9, off = 0) {
  const x = (((t + off) % every) + every) % every;
  return x < 0.13 ? Math.sin((x / 0.13) * Math.PI) : 0;
}
