// 02 WRITE — calm: a bard with one quill, a cup of tea and a single line of prose. Wild: the
// deadline headband goes on, a second quill comes out, and the manuscript erupts into a vortex
// of pages while finished stacks slam down on the beat.
import * as THREE from 'three';
import { makeClawd, blinkAt } from '../clawd.js';
import { bard, headband, feather } from '../costumes.js';
import { look } from '../stage.js';
import { iconTex } from '../icons.js';
import { L, PAL, CUES, SPB } from '../timeline.js';
import { flipFx, lettering, wipeIn, project, sparkle } from '../cardkit.js';
import { box, cyl, ball, cone, torus, lathe, group, panel, M, glow, canvasTex, HAND, kf, seg, kick, pulse, pop, clamp, lerp, easeOut, o5, back, easeIn, smooth, bounce, rng, hash, mixCam, shakeCam } from '../kit.js';
import { Flock, Puffs, steam } from '../fxkit.js';

const P = PAL.write, Q = CUES.write;
const PAPER = new THREE.Vector3(0.2, 0.338, 0.5);

function pageTex() {
  const t = canvasTex(256, 340, (c, w, h) => {
    c.fillStyle = '#fffaf0';
    c.fillRect(0, 0, w, h);
    const R = rng(21);
    c.fillStyle = 'rgba(40,36,60,0.62)';
    for (let y = 34; y < h - 24; y += 17) {
      let x = 26 + (R() > 0.82 ? 24 : 0);
      const end = w - 26 - (R() > 0.7 ? R() * 90 : 0);
      while (x < end) { const len = 10 + R() * 34; c.fillRect(x, y, Math.min(len, end - x), 4); x += len + 7; }
    }
  });
  return t;
}
function edgeMat() {
  const t = canvasTex(8, 64, (c, w, h) => {
    c.fillStyle = '#fff8ea';
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { c.fillStyle = y % 8 ? 'rgba(120,104,80,0.35)' : 'rgba(120,104,80,0.16)'; c.fillRect(0, y, w, 1); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 2.6);
  const m = M(0xffffff, 'paper').clone();
  m.map = t;
  return m;
}
function buildDesk(parent) {
  const g = group(parent);
  const walnut = 0x7a4a2a, dark = 0x5a321a;
  box(g, 1.86, 0.05, 0.64, walnut, 0, 0.305, 0.59, { kind: 'wood', r: 0.014 });
  box(g, 1.7, 0.1, 0.52, dark, 0, 0.235, 0.59, { kind: 'wood', r: 0.012 });
  box(g, 0.5, 0.07, 0.02, walnut, 0, 0.235, 0.855, { kind: 'wood', r: 0.008 });
  ball(g, 0.02, 0xd9a441, 0, 0.235, 0.875, { kind: 'gold' });
  for (const sx of [-1, 1]) for (const z of [0.34, 0.84]) {
    lathe(g, [[0.03, 0], [0.04, 0.02], [0.022, 0.05], [0.034, 0.1], [0.022, 0.15], [0.036, 0.185], [0.036, 0.2]], dark, 0.8 * sx, 0, z, { kind: 'wood', segs: 16 });
  }
  return g;
}
function buildInkwell(parent, x, z) {
  const g = group(parent, x, 0.33, z);
  lathe(g, [[0, 0], [0.07, 0], [0.078, 0.02], [0.07, 0.085], [0.035, 0.105], [0.035, 0.125], [0.045, 0.13], [0.045, 0.14], [0.026, 0.14], [0.026, 0.11], [0, 0.11]], 0x1c2a6b, 0, 0, 0, { kind: 'gloss' });
  torus(g, 0.04, 0.008, 0xd9a441, 0, 0.128, 0, { kind: 'gold', rot: [Math.PI / 2, 0, 0] });
  cyl(g, 0.025, 0.025, 0.004, 0x0a0a18, 0, 0.136, 0, { kind: 'gloss', segs: 16, wuv: false, cast: false });
  return g;
}
function buildCandle(parent, x, z) {
  const g = group(parent, x, 0.33, z);
  lathe(g, [[0, 0], [0.075, 0], [0.08, 0.012], [0.03, 0.022], [0.022, 0.05], [0.04, 0.062], [0.04, 0.07], [0, 0.07]], 0xd9a441, 0, 0, 0, { kind: 'gold' });
  torus(g, 0.03, 0.007, 0xd9a441, 0.085, 0.03, 0, { kind: 'gold' });
  cyl(g, 0.026, 0.028, 0.17, 0xfff1d6, 0, 0.155, 0, { kind: 'plastic', segs: 16, mat: { roughness: 0.6 } });
  ball(g, 0.012, 0xfff1d6, 0.02, 0.2, 0.012, { kind: 'plastic', sc: [1, 2.2, 1] });
  cyl(g, 0.003, 0.003, 0.025, 0x2a2420, 0, 0.25, 0, { kind: 'matte', segs: 6, wuv: false });
  const fm = glow(0xffb347, 5).clone();
  const flame = ball(g, 0.017, fm, 0, 0.285, 0, { sc: [1, 2.1, 1], cast: false });
  flame.layers.set(2);
  return { g, flame, fm };
}
function buildBooks(parent, x, z) {
  const g = group(parent, x, 0.33, z, [0, 0.25, 0]);
  [[0x8a1f3d, 0.3, 0.05, 0.22, 0], [0x1f5a4a, 0.27, 0.045, 0.2, 0.14], [0x2b3a8a, 0.24, 0.04, 0.18, -0.2]].reduce((y, [c, w, h, d, r]) => {
    const b = group(g, 0, y + h / 2, 0, [0, r, 0]);
    box(b, w, h, d, c, 0, 0, 0, { kind: 'leather', r: 0.006 });
    box(b, w - 0.02, h - 0.014, d - 0.006, 0xfff8ea, 0.008, 0, 0, { kind: 'paper', r: 0.002 });
    for (const bx of [-0.3, 0.3]) box(b, 0.012, h + 0.002, d + 0.002, 0xd9a441, -w / 2 + 0.03 + (bx > 0 ? 0.04 : 0), 0, 0, { kind: 'gold', r: 0.001 });
    return y + h;
  }, 0);
  return g;
}
function buildCup(parent) {
  const saucer = group(parent, -0.58, 0.33, 0.4);
  lathe(saucer, [[0, 0.004], [0.05, 0.004], [0.1, 0.02], [0.102, 0.026], [0.05, 0.012], [0, 0.012]], 0xfdfaf2, 0, 0, 0, { kind: 'ceramic' });
  torus(saucer, 0.099, 0.004, 0xd9a441, 0, 0.024, 0, { kind: 'gold', rot: [Math.PI / 2, 0, 0] });
  const cup = group(parent);
  lathe(cup, [[0, 0], [0.03, 0], [0.036, 0.012], [0.06, 0.05], [0.07, 0.095], [0.064, 0.095], [0.054, 0.05], [0.03, 0.018], [0, 0.018]], 0xfdfaf2, 0, 0, 0, { kind: 'ceramic' });
  torus(cup, 0.067, 0.004, 0xd9a441, 0, 0.094, 0, { kind: 'gold', rot: [Math.PI / 2, 0, 0] });
  cyl(cup, 0.058, 0.05, 0.004, 0x9a5a22, 0, 0.078, 0, { kind: 'gloss', segs: 24, wuv: false, cast: false });
  torus(cup, 0.03, 0.008, 0xfdfaf2, -0.078, 0.055, 0, { kind: 'ceramic', arc: Math.PI * 1.2, rot: [0, 0, Math.PI * 0.4] });
  return { saucer, cup, home: new THREE.Vector3(-0.58, 0.345, 0.4) };
}

export function make({ stage }) {
  const root = new THREE.Group();
  const clawd = makeClawd();
  root.add(clawd.root);
  const cos = bard(clawd);
  const band = headband(clawd);
  buildDesk(root);
  const ink = buildInkwell(root, 0.66, 0.5);
  const candle = buildCandle(root, 0.72, 0.76);
  buildBooks(root, -0.68, 0.72);
  const tea = buildCup(root);
  const teaSteam = steam(root, 0, 0, 0, 6, 0.75);
  // the parchment, written a line at a time
  const sheet = panel(root, 0.5, 0.36, 500, () => {}, PAPER.x, 0.3345, PAPER.z, { rot: [-Math.PI / 2, 0, 0.06], rough: 0.95 });
  sheet.receiveShadow = true;
  const LINES = ['Dear reader,', 'it was a calm and', 'gentle morning —'];
  const drawSheet = (k) => sheet.userData.tex.userData.redraw((c, w, h) => {
    c.fillStyle = '#fbf3dc';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,90,50,0.25)';
    c.lineWidth = 6;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#28204a';
    c.font = `700 66px ${HAND}`;
    c.textBaseline = 'alphabetic';
    const total = LINES.join('').length;
    let left = Math.round(total * k);
    LINES.forEach((ln, i) => {
      const n = Math.min(ln.length, left);
      left -= n;
      if (n > 0) c.fillText(ln.slice(0, n), 40, 100 + i * 92);
    });
  });
  drawSheet(0);

  // quills: fitted to the writing pose so the nib sits on the page
  const WRITE_R = [0.0, 1.45, 0, 1];
  clawd.pose({ aR: WRITE_R, aL: WRITE_R, pitch: 0.05 });
  root.updateMatrixWorld(true);
  const quills = [1, -1].map((side) => {
    const hand = side > 0 ? clawd.handR : clawd.handL;
    const q = feather(hand, 0.78, 0xfffaf0, { curl: 0.2, w: 0.1 });
    const H = hand.getWorldPosition(new THREE.Vector3());
    const T = new THREE.Vector3(0.36 * side, 0.338, 0.35);
    const d = H.clone().sub(T).normalize();
    // twist so the vane faces the camera
    const zc = new THREE.Vector3(0, 0.3, 1).addScaledVector(d, -d.dot(new THREE.Vector3(0, 0.3, 1))).normalize();
    const xc = new THREE.Vector3().crossVectors(d, zc);
    const Qw = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xc, d, zc));
    q.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(Qw));
    q.position.copy(hand.worldToLocal(H.clone().addScaledVector(d, -H.distanceTo(T))));
    return q;
  });

  // pages
  const NP = 190;
  const pg = new THREE.PlaneGeometry(0.24, 0.32, 1, 4);
  {
    const p = pg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getY(i) / 0.32 + 0.5) * Math.PI) * 0.022);
    pg.computeVertexNormals();
  }
  const pages = new Flock(root, pg, new THREE.MeshStandardMaterial({ map: pageTex(), side: THREE.DoubleSide, roughness: 0.9 }), NP, { color: true });
  const seeds = Array.from({ length: NP }, (_, i) => { const R = rng(i * 13 + 5); return [R(), R(), R(), R(), R(), R()]; });
  // ink drops
  const NI = 26;
  const drops = new Flock(root, new THREE.SphereGeometry(1, 10, 8), M(0x0c0a1c, 'gloss'), NI, { cast: false });
  // manuscript stacks
  const EM = edgeMat();
  const stacks = [[-1.55, 0.2, 0.58, Q.stacks[0], 0.12], [1.5, -0.1, 0.98, Q.stacks[1], -0.08]].map(([x, z, h, at, rot]) => {
    const g = group(root, x, 0, z, [0, rot, 0]);
    const nb = Math.round(h / 0.1);
    for (let i = 0; i < nb; i++) {
      const hh = h / nb;
      box(g, 0.56, hh - 0.004, 0.72, EM, (hash(i * 3 + h) - 0.5) * 0.045, hh * (i + 0.5), (hash(i * 5 + h) - 0.5) * 0.045, { r: 0.003, seg: 1, rot: [0, (hash(i * 7 + h) - 0.5) * 0.2, 0] });
    }
    const top = panel(g, 0.56, 0.72, 256, (c, w, hh) => { c.drawImage(pageTex().image, 0, 0, w, hh); }, 0, h + 0.001, 0, { rot: [-Math.PI / 2, 0, 0.06], rough: 0.95 });
    top.receiveShadow = true;
    g.visible = false;
    return { g, x, z, h, at };
  });
  const dust = new Puffs(root, 40, 'dust', 0xdfe6ff);
  // "THE END" stamped on the page that Clawd holds up at the end
  const finis = panel(root, 0.62, 0.8, 512, (c, w, h) => {
    c.fillStyle = '#fffaf0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(40,36,60,0.5)';
    const R = rng(8);
    for (let y = 60; y < h * 0.52; y += 30) { let x = 50; while (x < w - 60) { const len = 20 + R() * 70; c.fillRect(x, y, Math.min(len, w - 50 - x), 8); x += len + 14; } }
    c.save();
    c.translate(w / 2, h * 0.75);
    c.rotate(-0.12);
    c.strokeStyle = c.fillStyle = '#d7263d';
    c.lineWidth = 10;
    c.strokeRect(-190, -62, 380, 124);
    c.font = `400 96px Anton`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('THE END', 0, 6);
    c.restore();
  }, 0, 0, 0, { side: THREE.DoubleSide, cast: true });

  const calm = look({
    wall: P.calm, wallTop: 0xe9d0a2, floor: 0xf7e8c8, shadowCol: 0x6a4a22, shadowOp: 0.36, pool: 0.12, spot: [0, 1.2, 3.2, 0.1],
    icon: iconTex('write'), iconPos: [-2.5, 2.05, 3.0], iconAmt: 0.5, iconCol: 0xf8ebcd, iconRot: 0.05, stripes: 0.0, dots: 0.2, dotDir: 2.5, patCol: 0xf9ecd0,
    hemi: { sky: 0xffffff, ground: 0xf2dfb9 }, key: { col: 0xfff0d8, i: 2.2 }, rimA: { col: 0xffe2b8, i: 1.1 }, rimB: { col: 0xffd0d8, i: 0.8 },
    pl: [{ col: 0xffb347, i: 0.9, pos: [0.72, 0.72, 0.76], dist: 1.6 }],
  });
  const wild = look({
    wall: P.wild, wallTop: 0x1626a0, floor: 0x2c42dc, shadowCol: 0x070c44, shadowOp: 0.5, pool: 0.3, spot: [0, 1.3, 3.6, 0.3],
    rays: 0.55, patCol: 0x3550ee, ray: [0, 1.0, 0],
    key: { col: 0xfff4e6, i: 2.3, dir: [-3, 6, 5.5] }, hemi: { sky: 0xdfe6ff, ground: 0x2233c8, i: 0.7 },
    rimA: { col: 0xff4f8b, i: 2.4, dir: [-5, 2.5, -4] }, rimB: { col: 0x8fd8ff, i: 1.8, dir: [5, 3, -4] }, env: 0.4,
  });
  const CAM = {
    calm0: { p: [0, 1.5, 5.0], t: [0, 0.52, 0.38], fov: 25 },
    calm1: { p: [0, 1.44, 4.55], t: [0, 0.53, 0.38], fov: 25 },
    face: { p: [0.0, 0.98, 2.75], t: [0, 0.7, 0.2], fov: 25 },
    hero: { p: [1.25, 0.4, 3.1], t: [-0.25, 0.8, 0.0], fov: 33, roll: 0.1 },
    hero2: { p: [1.0, 0.45, 3.5], t: [-0.25, 0.84, 0.0], fov: 33, roll: 0.07 },
    left: { p: [-2.6, 1.0, 5.2], t: [-0.4, 0.95, 0.1], fov: 31, roll: -0.05 },
    left2: { p: [-2.3, 1.05, 5.6], t: [-0.3, 1.0, 0.1], fov: 31, roll: -0.03 },
    wide: { p: [0.6, 1.2, 7.0], t: [0, 1.15, 0], fov: 31, roll: 0.03 },
    wide2: { p: [0.4, 1.2, 7.4], t: [0, 1.2, 0], fov: 31, roll: 0.02 },
    end: { p: [0, 0.95, 5.4], t: [0, 0.95, 0], fov: 29 },
    end2: { p: [0, 0.95, 4.9], t: [0, 0.95, 0], fov: 29 },
  };
  const hv = new THREE.Vector3();

  return {
    group: root, quills, clawd,
    update(lb, env) {
      const t = lb * SPB;
      const F = flipFx(lb, 'write');
      const W = F.wild, since = F.since;
      const beatP = pulse(lb, 5);

      // ---- costume: the cap is knocked off as the headband snaps on
      const capFly = seg(lb, Q.tie, Q.tie + 0.8);
      cos.cap.g.visible = lb < Q.tie + 0.8;
      cos.cap.g.position.set(0.04 + capFly * 1.6, capFly * 2.2 - capFly * capFly * 0.9, -0.02 - capFly * 1.2);
      cos.cap.g.rotation.set(-0.06 - capFly * 3, capFly * 2, -0.2 - capFly * 4);
      cos.cap.plume.rotation.z = -0.75 + Math.sin(t * 2.2) * 0.05;
      band.g.visible = lb >= Q.tie;
      const bs = lb >= Q.tie ? 1 + kick(lb, Q.tie, 7) * 0.16 : 1;
      band.g.scale.set(bs, 1, bs);
      band.flap(t, W ? 1 : 0.25 + kick(lb, Q.tie, 2) * 0.75);
      quills[1].visible = W;

      // ---- Clawd
      let pose;
      if (!W) {
        // scribble on each cue: the nib skates right, then returns
        let stroke = 0;
        for (const s of Q.scratch) stroke += seg(lb, s, s + 0.7) * (lb < s + 0.95 ? 1 : 0) * (lb >= s ? 1 : 0);
        const strokeK = Q.scratch.reduce((a, s) => Math.max(a, lb >= s && lb < s + 0.75 ? 1 : 0), 0);
        const wob = strokeK * Math.sin(lb * Math.PI * 12) * 0.035;
        const sweep = Q.scratch.reduce((a, s) => (lb >= s && lb < s + 1 ? smooth(seg(lb, s, s + 0.7)) - smooth(seg(lb, s + 0.72, s + 1)) : a), 0);
        const dip = kf(lb, [[3.2, 0], [Q.dip, 1, easeOut], [3.75, 1], [4.1, 0, smooth]]);
        const sipUp = kf(lb, [[3.9, 0], [4.25, 0.35, easeOut], [Q.sip, 1, easeOut], [5.15, 1], [Q.clink, 0, smooth], [6, 0]]);
        const reach = kf(lb, [[3.9, 0], [4.25, 1, easeOut], [4.4, 0.2], [5.2, 0.2], [Q.clink, 1, smooth], [5.8, 0, easeOut]]);
        const idle = smooth(seg(lb, L.stop, L.stop + 0.3));
        const lookAt = kf(lb, [[0, [0.25, -0.75]], [3.3, [0.25, -0.75]], [Q.dip, [0.9, -0.6]], [4.1, [-0.6, -0.5]], [5.5, [-0.6, -0.4]], [5.9, [0.2, -0.75]], [6.5, [0.2, -0.75]], [6.8, [0, 0], o5], [8, [0, 0]]]);
        const eye = lb > Q.sip - 0.1 && lb < 5.3 ? 'happy' : 'normal';
        pose = {
          pitch: 0.07 - sipUp * 0.14 + kick(lb, Q.tie, 6) * 0.1, roll: sipUp * -0.03, yaw: dip * 0.1 - reach * 0.06,
          sy: 1 + kick(lb, Q.tie, 8) * 0.12, crouch: kf(lb, [[7.5, 0], [7.9, 0.45, easeOut], [8, 0.45]]),
          aR: [lerp(WRITE_R[0] + wob * 0.6 + dip * 0.12, 0.1, idle), lerp(WRITE_R[1] - sweep * 0.22 + wob - dip * 0.9, 0.6, idle), 0, 1],
          aL: [lerp(-0.25 + sipUp * 0.75 - reach * 0.3, 0.1, idle), lerp(0.5 + reach * 0.75 - sipUp * 0.1, 0.6, idle), 0, 1 + reach * 0.95],
          eye, look: lookAt, blink: eye === 'normal' ? blinkAt(t, 2.4, 0.3) : 0,
          lid: kf(lb, [[6.8, 0], [L.glint, 0.3], [L.glint + 0.2, 0.55, o5], [8, 0.55]]), brow: kf(lb, [[L.glint, 0], [L.glint + 0.2, 0.3, o5], [8, 0.3]]),
        };
        drawSheet(clamp((Q.scratch.reduce((a, s) => a + smooth(seg(lb, s, s + 0.7)), 0)) / 4) * 0.9);
      } else if (lb < L.pose) {
        const sl = (ph) => Math.sin((lb + ph) * Math.PI * 4);
        pose = {
          pos: [0, Math.abs(Math.sin(lb * Math.PI)) * 0.05, 0], yaw: Math.sin(lb * Math.PI) * 0.2, pitch: 0.16 + beatP * 0.1, roll: Math.sin(lb * Math.PI) * 0.08,
          sy: 1 - beatP * 0.06 + kick(since, 0, 7) * 0.2,
          aR: [0.15 + sl(0) * 0.75, 0.95 + sl(0.13) * 0.5, 0, 1], aL: [0.15 + sl(0.25) * 0.75, 0.95 + sl(0.38) * 0.5, 0, 1],
          legs: [0, 1, 2, 3].map((i) => Math.sin(lb * Math.PI * 2 + i * 1.6) * 0.2), eye: 'normal', lid: 0.55, brow: 0.32, look: [Math.sin(lb * Math.PI) * 0.5, -0.4],
        };
      } else {
        const k = lb - L.pose, up = back(seg(k, 0, 0.3));
        pose = {
          pos: [0, Math.max(0, Math.sin(seg(k, -0.25, 0.35) * Math.PI)) * 0.25, 0], pitch: -0.1 * up, sy: 1 + kick(k, 0, 6) * 0.14,
          aR: [1.25 * up, 0.5, 0, 1], aL: [0.95 * up, 0.9, 0, 1.3], eye: k > 0.4 ? 'happy' : 'normal', lid: 0.4, brow: 0.2, splay: 0.1,
        };
      }
      clawd.pose(pose);
      // the finished page, thrust overhead
      finis.visible = W && lb >= L.pose - 0.1;
      if (finis.visible) {
        clawd.hand(-1, hv);
        const k = lb - L.pose;
        finis.position.set(hv.x + 0.36, hv.y + 0.42 + kick(k, 0, 7) * 0.12, hv.z + 0.12);
        finis.rotation.set(-0.12, 0, 0.07 + Math.sin(t * 6) * 0.02);
        finis.scale.setScalar(clamp(back(seg(k, -0.1, 0.25)), 0.001, 2));
      }

      // ---- props
      const held = lb > 4.25 && lb < Q.clink;
      if (held) {
        clawd.hand(-1, hv);
        const tilt = kf(lb, [[4.3, 0], [Q.sip, 0.75, easeOut], [5.15, 0.75], [5.45, 0]]);
        tea.cup.position.set(hv.x + 0.06, hv.y - 0.04, hv.z + 0.07);
        tea.cup.rotation.set(-tilt * 0.6, 0, tilt * 0.5);
      } else {
        tea.cup.position.copy(tea.home).setY(tea.home.y + kick(lb, Q.clink, 12) * 0.012 * (lb >= Q.clink ? 1 : 0));
        tea.cup.rotation.set(0, 0, 0);
      }
      tea.cup.visible = tea.saucer.visible = !W || since < 0.02;
      teaSteam.puffs.mesh.visible = !W;
      teaSteam.puffs.mesh.position.copy(tea.cup.position).setY(tea.cup.position.y + 0.1);
      teaSteam.update(t, held ? 0.4 : 1);
      const fl = 1 + Math.sin(t * 13) * 0.1 + Math.sin(t * 7.3) * 0.08;
      candle.flame.scale.set(1 * fl, 2.1 * (W ? 0.01 : fl), 1 * fl);
      candle.flame.position.x = Math.sin(t * 9) * 0.004;
      sheet.visible = !W;

      // pages: a burst on the flip, then the vortex
      let n = 0;
      if (W) {
        for (let i = 0; i < NP; i++) {
          const [a, b, c, d, e, f] = seeds[i];
          let x, y, z, rx, ry, rz, sc = 1;
          if (i < 46) {
            // burst from the desk
            const u = since - a * 0.12;
            if (u < 0) { continue; }
            const ang = b * Math.PI * 2, sp = 1.2 + c * 2.6, vy = 3.2 + d * 3.4;
            const drag = 1 - Math.exp(-u * 1.6);
            x = PAPER.x * 0 + Math.cos(ang) * sp * drag * 0.9;
            z = 0.45 + Math.sin(ang) * sp * drag * 0.6;
            y = 0.4 + vy * drag * 0.62 - 0.5 * 1.5 * u * u * 0.6 + Math.sin(u * 5 + i) * 0.08;
            if (y < 0.012 + i * 0.0006) { y = 0.012 + i * 0.0006; rx = Math.PI / 2; ry = 0; rz = b * 6; }
            else { rx = u * (2 + e * 5) + i; ry = u * (1 + f * 3); rz = u * 2 * (c - 0.5); }
          } else {
            const speed = 0.16 + a * 0.12, delay = b * 5.4;
            const u = since - delay;
            if (u < 0) continue;
            const p = (u * speed + c) % 1;
            const born = clamp(u * 3);
            const rad = lerp(0.75, 3.0 + d * 1.2, Math.pow(p, 0.8));
            const ang = e * Math.PI * 2 + since * (1.4 + f * 1.2) * (1.4 - p * 0.6) + p * 5;
            x = Math.cos(ang) * rad;
            z = Math.sin(ang) * rad * 0.72 - 0.2;
            y = 0.5 + 3.6 * Math.pow(p, 0.85) + Math.sin(since * 3 + i) * 0.12;
            rx = since * (2 + a * 4) + i;
            ry = -ang + Math.PI / 2;
            rz = Math.sin(since * 3 + i * 2) * 0.8;
            sc = born * (1 - smooth(seg(p, 0.9, 1)));
            if (lb >= L.pose) { const s2 = lb - L.pose; y -= s2 * 0.25; rx = rx * 0.35; }
          }
          pages.set(n, x, y, z, rx, ry, rz, sc);
          pages.color(n, [0xffffff, 0xfff6e4, 0xf4ecff][i % 3]);
          n++;
        }
      }
      pages.commit(n);
      // ink flicked off the nibs
      let ni = 0;
      if (W && lb < L.pose + 1) {
        for (let i = 0; i < NI; i++) {
          const period = 1, ph = hash(i * 3.7);
          const u = ((since + ph * period) % period) / period;
          if (since < ph * 0.3) continue;
          const side = i % 2 ? 1 : -1, ang = hash(i) * 2.4 - 1.2, sp = 1.4 + hash(i + 9) * 2.2;
          const tt = u * 0.75;
          const x = side * 0.5 + Math.sin(ang) * sp * tt * side, y = 0.75 + Math.cos(ang) * sp * tt - 4.5 * tt * tt, z = 0.3 + (hash(i + 4) - 0.3) * 1.6 * tt;
          if (y < 0) continue;
          const r = (0.008 + hash(i + 2) * 0.013) * (1 - u * 0.5);
          drops.set(ni++, x, y, z, 0, 0, Math.sin(ang) * -side, r, r * 2.6, r);
        }
      }
      drops.commit(ni);
      // stacks drop in on the beat
      let nd = 0;
      for (const [si, s] of stacks.entries()) {
        const u = lb - s.at;
        s.g.visible = u > -0.5 && W;
        if (!s.g.visible) continue;
        const fall = u < 0 ? lerp(7, 0, easeIn(seg(u, -0.5, 0))) : 0;
        const sq = u >= 0 ? 1 - kick(u, 0, 7) * 0.16 * Math.cos(u * 14) : 1;
        s.g.position.y = fall;
        s.g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
        if (u >= 0 && u < 2) for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2, r = 0.45 + u * (0.9 + hash(i + si * 20) * 0.5);
          dust.set(nd++, s.x + Math.cos(a) * r, 0.08 + u * 0.12 * hash(i), s.z + Math.sin(a) * r * 0.8, 0.3 + u * 0.5, clamp(u / 2), hash(i * 5 + si), 0.9);
        }
      }
      dust.commit(nd, t);

      // ---- camera
      let cam;
      if (!W) cam = lb < L.stop ? mixCam(CAM.calm0, CAM.calm1, lb / L.stop) : mixCam(CAM.calm1, CAM.face, smooth(seg(lb, L.stop, 7.9)));
      else if (since < 2) cam = mixCam(CAM.hero, CAM.hero2, since / 2);
      else if (since < 4) cam = mixCam(CAM.left, CAM.left2, (since - 2) / 2);
      else if (since < 6) cam = mixCam(CAM.wide, CAM.wide2, (since - 4) / 2);
      else cam = mixCam(CAM.end, CAM.end2, smooth(seg(since, 6, 8)));
      const hits = W ? Math.max(kick(lb, Q.stacks[0], 3.5), kick(lb, Q.stacks[1], 3.2) * 1.15, kick(lb, Q.stamp, 5) * 0.6) : 0;
      cam = shakeCam(cam, t, Math.max(F.trauma * 0.9, hits * 0.9) + (W ? beatP * 0.1 : 0), W ? 0.03 : 0.012);

      // ---- lettering
      wipeIn(env.ov, lb, 'write');
      if (!W && lb >= L.glint) {
        const [sx, sy] = project(cam, 0.27, 0.68, 0.3);
        sparkle(env.ov, sx, sy, seg(lb, L.glint, L.glint + 0.45), 130);
      }
      lettering(env.ov, lb, 'write', env);

      const fx = {
        ...F.fx, bloom: W ? 0.4 : 0.3, aperture: W ? 2.4 : 3.2, focus: Math.hypot(cam.p[0], cam.p[1] - 0.6, cam.p[2] - 0.2),
        vig: W ? 0.3 : 0.18, ca: W ? 1.2 + F.trauma * 3 + hits * 2 : 0.6, aoTint: W ? 0x0a104a : 0x6a4a22,
      };
      return { cam, look: W ? wild : calm, fx };
    },
  };
}
