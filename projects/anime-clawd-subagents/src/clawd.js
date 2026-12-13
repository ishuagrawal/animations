// Clawd — Anthropic's pixel-crab mascot, built 1:1 from the 12 × 8 sprite and drawn as an anime cel.
//   body 8 × 6 px · arms 2 × 2 px on rows 2–3 · four 1 × 2 px legs on body columns 0/2/5/7 ·
//   1 × 1 px black eyes on row 1, columns 1 and 6 · clay #D97757.
// One pixel = 0.1 units (5 mm), so Clawd is 4 cm across the body and 4 cm tall. The body is 5 px
// deep. Every block is a softly bevelled solid so the flat cel fills keep the sprite's read while the
// bevels catch a thin highlight and a warm rim. The arms are pincers: closed, each is the sprite's
// solid 2 × 2 block; opened, its upper jaw hinges up. The eyes swap to pixel strokes for
// expressions: happy ^ ^, squeezed > <, closed —, wide.
// The root sits on the floor between the feet and faces +Z. Mini helpers use scale ≈ 0.6.
import * as THREE from 'three';
import { mesh, group, rboxGeo, lerp, clamp } from './kit.js';
import { Cel } from './cel.js';

export const CLAY = 0xd97757;
const P = 0.1; // one sprite pixel

export const DEF = {
  pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0,
  sy: 1, sx: null, crouch: 0,
  cL: [0, 0, 0], cR: [0, 0, 0], // arm: [raise (rad, up), forward (rad, toward the face side), open 0..1]
  legs: 0, // walk-cycle phase (radians); 0 = standing
  eye: 'normal', // normal · happy · squeeze · wide · closed
  blink: 0, look: [0, 0], stalk: 0, // stalk: −1 droop … +1 perk (eyes ride up or down a touch)
  scale: 1, visible: true,
};

const mats = new Map();
function palette(color) {
  if (!mats.has(color)) {
    mats.set(color, {
      // shade aims at the sprite's own side shade (#BD674B): a warm step down, only lightly sky-tinted,
      // so the back-lit faces stay clay rather than going maroon
      body: Cel(color, { spec: 0.32, specSize: 0.022, rim: 1.05, half: 0.07, texAmt: 0, shade: 0xffe0a0, shadeAmt: 0.66, key: 'clawd' }),
    });
  }
  return mats.get(color);
}
const inkMat = Cel(0x120d12, { spec: 0.55, specSize: 0.035, rim: 0, half: 0, shadeAmt: 0.15, texAmt: 0, bounce: 0, key: 'clawdInk' });
const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

// geometry, shared by every Clawd
const G = {
  body: rboxGeo(8 * P, 6 * P, 5 * P, 0.045, 6),
  arm: rboxGeo(2 * P, 2 * P, 2.4 * P, 0.032, 5),
  jaw: rboxGeo(2 * P, 0.96 * P, 2.4 * P, 0.026, 4),
  leg: rboxGeo(1 * P, 2.15 * P, 2 * P, 0.022, 4),
  eye: rboxGeo(1 * P, 1 * P, 0.24 * P, 0.012, 3),
  glint: rboxGeo(0.26 * P, 0.26 * P, 0.06 * P, 0.006, 2),
  stroke: rboxGeo(0.68 * P, 0.3 * P, 0.24 * P, 0.013, 3),
  bar: rboxGeo(1.1 * P, 0.3 * P, 0.24 * P, 0.013, 3),
};

export function makeClawd(o = {}) {
  const M = palette(o.color ?? CLAY);
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  // the hip is the bottom of the body; legs hang from it, the body squashes up from it
  const hip = group(root, 0, 2 * P, 0);
  hip.rotation.order = 'YXZ';
  const body = mesh(G.body, M.body, hip, [0, 3 * P, 0]);

  // eyes: a face group per eye so `look` can slide them across the front
  const FZ = 2.5 * P; // front face
  const eyes = [-1, 1].map((s) => {
    const g = group(hip, 2.5 * P * s, 4.5 * P, FZ);
    const sq = mesh(G.eye, inkMat, g, [0, 0, 0.004], [0, 0, 0], { cast: false, line: 0 });
    const glint = mesh(G.glint, glintMat, sq, [-0.024, 0.024, 0.014], [0, 0, 0], { cast: false, recv: false, line: 0 });
    // ^ — two strokes meeting at the top
    const happy = group(g, 0, -0.008, 0.006);
    for (const d of [-1, 1]) mesh(G.stroke, inkMat, happy, [0.021 * d, 0, 0], [0, 0, -0.78 * d], { cast: false, line: 0 });
    // > < — a chevron pointing at the middle of the face
    const squeeze = group(g, 0, 0, 0.006);
    for (const d of [-1, 1]) mesh(G.stroke, inkMat, squeeze, [0, 0.019 * d, 0], [0, 0, 0.62 * d * s], { cast: false, line: 0 });
    squeeze.position.x = -0.012 * s;
    // — closed
    const closed = mesh(G.bar, inkMat, g, [0, -0.012, 0.006], [0, 0, 0], { cast: false, line: 0 });
    return { g, sq, glint, happy, squeeze, closed, s };
  });

  // arms: a shoulder pivot on the body side at rows 2–3; the pincer reaches 2 px out
  const arms = [-1, 1].map((s) => {
    const sh = group(hip, 4 * P * s, 3 * P, 0);
    sh.rotation.order = 'YZX';
    const solid = mesh(G.arm, M.body, sh, [P * s, 0, 0]);
    // the opened pincer: a lower jaw and an upper jaw hinged at the shoulder end
    const pincer = group(sh, 0, 0, 0);
    mesh(G.jaw, M.body, pincer, [P * s, -0.52 * P, 0]);
    const jaw = group(pincer, 0, 0, 0);
    mesh(G.jaw, M.body, jaw, [P * s, 0.52 * P, 0]);
    pincer.visible = false;
    const grip = group(sh, 2 * P * s, 0, 0);
    return { sh, solid, pincer, jaw, grip, s };
  });

  // four legs on body columns 0, 2, 5, 7; they hang from the root (not the squashing hip) so the
  // feet stay planted whatever the body does
  const legs = [-3.5, -1.5, 1.5, 3.5].map((x, i) => {
    const p = group(root, x * P, 2 * P, 0);
    mesh(G.leg, M.body, p, [0, -0.925 * P, 0]);
    return { p, x: x * P, i };
  });

  const top = group(hip, 0, 6 * P, 0);
  const api = {
    root, hip, body, eyes, arms, legs, top,
    gripL: arms[0].grip, gripR: arms[1].grip,
    pose(p = {}) {
      const q = { ...DEF, ...p };
      root.visible = q.visible;
      root.position.set(q.pos[0], q.pos[1], q.pos[2]);
      root.rotation.set(0, q.yaw, 0);
      root.scale.setScalar(q.scale);
      const cr = clamp(q.crouch);
      const walking = q.legs !== 0;
      const bob = walking ? 0.012 * Math.abs(Math.cos(q.legs)) : 0;
      const legLen = 1 - 0.55 * cr;
      hip.position.y = 2 * P * legLen + bob;
      hip.rotation.set(q.pitch, 0, q.roll);
      const sx = q.sx ?? 1 / Math.sqrt(q.sy);
      hip.scale.set(sx, q.sy, sx);
      // eyes
      for (const e of eyes) {
        e.g.position.x = 2.5 * P * e.s + q.look[0] * 0.03;
        e.g.position.y = 4.5 * P + q.look[1] * 0.022 + clamp(q.stalk, -1, 1) * 0.012;
        const shape = q.eye;
        e.happy.visible = shape === 'happy';
        e.squeeze.visible = shape === 'squeeze';
        const blink = clamp(q.blink);
        const isClosed = shape === 'closed' || ((shape === 'normal' || shape === 'wide') && blink > 0.7);
        e.closed.visible = isClosed;
        const open = (shape === 'normal' || shape === 'wide') && !isClosed;
        e.sq.visible = open;
        const w = shape === 'wide' ? 1.28 : 1;
        e.sq.scale.set(w, w * lerp(1, 0.25, blink / 0.7), 1);
        e.glint.visible = open && blink < 0.3;
      }
      // arms: raise about z (up), then swing about y (toward the face side)
      [q.cL, q.cR].forEach((v, i) => {
        const a = arms[i];
        a.sh.rotation.set(0, -a.s * (v[1] ?? 0), a.s * (v[0] ?? 0));
        const open = clamp(v[2] ?? 0);
        a.solid.visible = open < 0.08;
        a.pincer.visible = !a.solid.visible;
        a.jaw.rotation.z = a.s * open * 0.55;
      });
      // legs: alternate pairs swing fore and aft while walking; they shorten in a crouch
      for (const l of legs) {
        const ph = q.legs + (l.i % 2 ? Math.PI : 0);
        l.p.position.set(l.x * sx, hip.position.y, 0);
        l.p.rotation.x = walking ? 0.42 * Math.sin(ph) : 0;
        l.p.rotation.z = cr * 0.18 * (l.i < 2 ? -1 : 1);
        l.p.scale.y = legLen;
      }
      return api;
    },
  };
  api.pose();
  return api;
}

export function blinkAt(t, every = 3.1, off = 0) {
  const x = (((t + off) % every) + every) % every;
  return x < 0.12 ? Math.sin((x / 0.12) * Math.PI) : 0;
}
