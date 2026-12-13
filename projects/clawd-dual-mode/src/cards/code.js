// 01 CODE — calm: one tidy fix at a split keyboard. Wild: hood up, shades down, and a wall of
// twelve terminals, each with its own little subagent, lighting up four at a time.
import * as THREE from 'three';
import { makeClawd, blinkAt } from '../clawd.js';
import { hoodie, headphones, shades } from '../costumes.js';
import { look, mixLook } from '../stage.js';
import { iconTex } from '../icons.js';
import { L, PAL, CUES, SPB } from '../timeline.js';
import { flipFx, lettering, wipeIn, project, sparkle } from '../cardkit.js';
import { box, cyl, ball, cone, torus, tube, lathe, group, panel, M, glow, MONO, kf, seg, kick, pulse, pop, clamp, lerp, hold, easeOut, o5, back, easeIn, smooth, rng, mixCam, shakeCam, mixHex } from '../kit.js';
import { Flock, steam } from '../fxkit.js';

const P = PAL.code, Q = CUES.code;
const ACC = [0x39ff88, 0x3df0ff, 0xffd23d];

function buildDesk(parent) {
  const g = group(parent);
  box(g, 2.16, 0.045, 0.68, 0xb98a5a, 0, 0.3075, 0.6, { kind: 'wood', r: 0.012 });
  for (const sx of [-1, 1]) {
    for (const z of [0.31, 0.89]) box(g, 0.05, 0.285, 0.05, 0xf1ede4, 1.0 * sx, 0.1425, z, { kind: 'plastic', r: 0.012 });
    box(g, 0.04, 0.04, 0.58, 0xf1ede4, 1.0 * sx, 0.06, 0.6, { kind: 'plastic', r: 0.012 });
  }
  box(g, 2.0, 0.03, 0.03, 0xf1ede4, 0, 0.27, 0.9, { kind: 'plastic', r: 0.01 });
  const led = glow(P.accent, 0).clone();
  box(g, 2.04, 0.012, 0.012, led, 0, 0.283, 0.925, { r: 0, seg: 1, cast: false });
  return { g, led };
}
function buildKeyboard(parent) {
  const g = group(parent);
  const caps = new Flock(g, new THREE.BoxGeometry(0.046, 0.022, 0.04), M(0xffffff, 'plastic'), 48, { color: true });
  const R = rng(4);
  let n = 0;
  const under = [];
  for (const s of [-1, 1]) {
    const h = group(g, 0.43 * s, 0.335, 0.47, [0.07, -0.16 * s, 0]);
    box(h, 0.36, 0.022, 0.21, 0x24222c, 0, 0, 0, { kind: 'plastic', r: 0.01 });
    const um = glow(P.accent, 0).clone();
    box(h, 0.37, 0.006, 0.22, um, 0, -0.012, 0, { r: 0, seg: 1, cast: false });
    under.push(um);
    h.updateMatrixWorld(true);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const v = new THREE.Vector3(-0.142 + c * 0.057, 0.02, -0.075 + r * 0.05).applyMatrix4(h.matrixWorld);
      caps.set(n, v.x, v.y, v.z, 0.07, -0.16 * s, 0);
      const k = R();
      caps.color(n, k < 0.08 ? 0xd97757 : k < 0.16 ? 0x2fbfa8 : k < 0.5 ? 0xe9e6f0 : 0xcfcbdc);
      n++;
    }
    tube(g, [[0.25 * s, 0.34, 0.4], [0.1 * s, 0.335, 0.36], [0, 0.335, 0.37]], 0.006, 0x24222c, { kind: 'rubber', rs: 6 });
  }
  caps.commit(48);
  return { g, under };
}
function buildMonitor(parent) {
  const g = group(parent);
  // floor stand tucked behind the screen
  cyl(g, 0.17, 0.19, 0.03, 0x24222c, 1.02, 0.015, -0.16, { kind: 'plastic', segs: 32 });
  cyl(g, 0.022, 0.022, 0.72, 0xd9d6cf, 1.02, 0.39, -0.16, { kind: 'brushed', segs: 16 });
  tube(g, [[1.02, 0.74, -0.16], [1.0, 0.78, -0.1], [0.96, 0.77, -0.03]], 0.02, 0xd9d6cf, { kind: 'brushed', segs: 14 });
  const m = group(g, 0.93, 0.76, 0.02, [0, -0.47, 0]);
  box(m, 0.72, 0.46, 0.036, 0x1d1b24, 0, 0, 0, { kind: 'plastic', r: 0.016 });
  box(m, 0.3, 0.2, 0.05, 0x24222c, 0, 0, -0.035, { kind: 'plastic', r: 0.02 });
  const screen = panel(m, 0.68, 0.408, 680, () => {}, 0, 0.008, 0.0195, { glow: 1.15 });
  ball(m, 0.006, glow(P.accent, 4), 0.32, -0.213, 0.019, { cast: false });
  // sticky note on the bezel
  panel(m, 0.09, 0.09, 96, (c, w, h) => {
    c.fillStyle = '#ffe36e';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#5a4a10';
    c.font = `700 22px ${MONO}`;
    c.fillText('TODO', 10, 30);
    c.fillRect(10, 46, 70, 5);
    c.fillRect(10, 60, 50, 5);
  }, -0.3, 0.255, 0.022, { rot: [0, 0, 0.12], rough: 0.9 });
  return { g, m, screen };
}
function buildMug(parent, x, z) {
  const g = group(parent, x, 0.33, z);
  lathe(g, [[0.0, 0.005], [0.058, 0.005], [0.066, 0.02], [0.068, 0.15], [0.06, 0.15], [0.058, 0.03], [0, 0.03]], 0xfaf6ee, 0, 0, 0, { kind: 'ceramic' });
  cyl(g, 0.059, 0.059, 0.004, 0x3a2216, 0, 0.13, 0, { kind: 'gloss', segs: 28, wuv: false, cast: false });
  torus(g, 0.04, 0.012, 0xfaf6ee, -0.075, 0.085, 0, { kind: 'ceramic', arc: Math.PI, rot: [0, 0, Math.PI / 2] });
  panel(g, 0.07, 0.07, 96, (c, w) => {
    c.translate(w / 2, w / 2);
    c.strokeStyle = '#d97757';
    c.lineWidth = 9;
    c.lineCap = 'round';
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-30, 0); c.lineTo(30, 0); c.stroke(); }
  }, 0, 0.085, 0.0695, { alpha: true });
  return g;
}
function buildCactus(parent, x, z) {
  const g = group(parent, x, 0.33, z);
  lathe(g, [[0, 0], [0.06, 0], [0.075, 0.1], [0.082, 0.1], [0.082, 0.115], [0.066, 0.115], [0.062, 0.105], [0, 0.105]], 0xe07a52, 0, 0, 0, { kind: 'ceramic' });
  cyl(g, 0.062, 0.062, 0.006, 0x4a3524, 0, 0.1, 0, { kind: 'matte', segs: 20, wuv: false });
  const green = 0x4fa86b;
  cyl(g, 0.038, 0.042, 0.14, green, 0, 0.17, 0, { kind: 'rubber', segs: 14 });
  ball(g, 0.038, green, 0, 0.24, 0, { kind: 'rubber' });
  cyl(g, 0.018, 0.02, 0.06, green, 0.055, 0.2, 0, { kind: 'rubber', segs: 10 });
  ball(g, 0.018, green, 0.055, 0.23, 0, { kind: 'rubber' });
  cyl(g, 0.018, 0.018, 0.03, green, 0.04, 0.175, 0, { kind: 'rubber', segs: 10, rot: [0, 0, Math.PI / 2] });
  ball(g, 0.018, 0xff8fb0, 0, 0.283, 0, { kind: 'matte', sc: [1.2, 0.7, 1.2] });
  return g;
}
function buildDuck(parent, x, z) {
  const g = group(parent, x, 0.33, z, [0, -0.7, 0]);
  const y = 0xffd23d;
  ball(g, 0.06, y, 0, 0.05, 0, { kind: 'gloss', sc: [1.25, 0.9, 1] });
  ball(g, 0.04, y, 0.045, 0.115, 0, { kind: 'gloss' });
  cone(g, 0.02, 0.04, 0xff8a1f, 0.09, 0.11, 0, { kind: 'gloss', rot: [0, 0, -Math.PI / 2], segs: 12 }).scale.set(1, 1, 1.5);
  cone(g, 0.03, 0.06, y, -0.085, 0.075, 0, { kind: 'gloss', rot: [0, 0, 0.9], segs: 12 });
  for (const s of [-1, 1]) ball(g, 0.007, 0x15111c, 0.07, 0.127, 0.026 * s, { kind: 'gloss', cast: false });
  return g;
}

const CODE_LINES = [
  ['1', [['function ', '#c792ea'], ['greet', '#82aaff'], ['(name) {', '#d6deeb']]],
  ['2', [['  const ', '#c792ea'], ['msg ', '#d6deeb'], ['= ', '#89ddff'], ['"Hello, "', '#c3e88d']]],
  ['3', null],
  ['4', [['}', '#d6deeb']]],
];
function drawScreen(c, w, h, s) {
  c.fillStyle = '#0f1420';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#1a2133';
  c.fillRect(0, 0, w, 44);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(26 + i * 26, 22, 8, 0, 7); c.fill(); });
  c.font = `500 20px ${MONO}`;
  c.textBaseline = 'middle';
  c.fillStyle = '#8f9bb3';
  c.fillText(s.wild ? 'orchestrator — 12 agents' : 'greet.js', 110, 23);
  if (!s.wild) {
    c.font = `500 25px ${MONO}`;
    CODE_LINES.forEach(([n, toks], i) => {
      const y = 84 + i * 40 + (i > 2 ? 40 : 0);
      c.fillStyle = '#4b5672';
      c.fillText(n, 22, y);
      if (!toks) {
        // the one small fix: a typo on a red line, corrected on a green one
        c.fillStyle = s.fixed ? 'rgba(255,95,87,0.10)' : 'rgba(255,95,87,0.26)';
        c.fillRect(54, y - 19, w - 70, 38);
        c.fillStyle = '#ff8a80';
        c.fillText('-   return msg + nmae;', 62, y);
        if (s.typed > 0) {
          c.fillStyle = 'rgba(40,200,64,0.24)';
          c.fillRect(54, y + 21, w - 70, 38);
          c.fillStyle = '#b9f6ca';
          const full = '+   return msg + name;';
          c.fillText(full.slice(0, Math.round(full.length * s.typed)), 62, y + 40);
          if (s.blink) c.fillRect(62 + c.measureText(full.slice(0, Math.round(full.length * s.typed))).width + 2, y + 27, 12, 26);
        }
        return;
      }
      let x = 62;
      for (const [t, col] of toks) { c.fillStyle = col; c.fillText(t, x, y); x += c.measureText(t).width; }
    });
    c.fillStyle = s.fixed ? '#1e7a46' : '#1a2133';
    c.fillRect(0, h - 44, w, 44);
    c.fillStyle = '#e6fff1';
    c.font = `700 21px ${MONO}`;
    c.fillText(s.fixed ? '✓ 1 line changed · tests pass' : '● editing', 20, h - 21);
    if (s.alert > 0) {
      const e = back(clamp(s.alert));
      c.save();
      c.translate(w / 2, h / 2 - 6);
      c.scale(e, e);
      c.fillStyle = '#ff3b4e';
      c.beginPath();
      c.roundRect(-250, -70, 500, 140, 18);
      c.fill();
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.font = `700 58px ${MONO}`;
      c.fillText('847 ISSUES', 0, -10);
      c.font = `500 24px ${MONO}`;
      c.fillText('▲ assigned to you', 0, 40);
      c.restore();
    }
  } else {
    const R = rng(3);
    c.font = `500 20px ${MONO}`;
    const cols = ['#39ff88', '#3df0ff', '#ffd23d', '#d6deeb'];
    const off = s.t * 9;
    for (let i = 0; i < 9; i++) {
      const row = Math.floor(off) + i, rr = rng(row * 31 + 5);
      const y = 70 + (i - (off % 1)) * 30;
      c.fillStyle = cols[row % 4];
      c.globalAlpha = 0.9;
      const a = String(1 + (row % 12)).padStart(2, '0');
      c.fillText(`agent-${a}`, 18, y);
      let x = 150;
      for (let k = 0; k < 4; k++) { const len = 30 + rr() * 110; c.globalAlpha = 0.35 + rr() * 0.5; c.fillRect(x, y - 7, len, 12); x += len + 12; }
    }
    c.globalAlpha = 1;
    c.fillStyle = s.pass ? '#1e7a46' : '#122019';
    c.fillRect(0, h - 64, w, 64);
    c.fillStyle = '#39ff88';
    c.fillRect(0, h - 64, w * clamp(s.n / 12), 8);
    c.fillStyle = '#e6fff1';
    c.font = `700 30px ${MONO}`;
    c.fillText(s.pass ? '✓ ALL 847 CLOSED' : `agents ${String(s.n).padStart(2, '0')}/12  ▸ running`, 20, h - 26);
  }
}
function drawTerm(c, w, h, i, t, pass, acc) {
  c.fillStyle = pass > 0 ? '#06301c' : '#060d0a';
  c.fillRect(0, 0, w, h);
  c.fillStyle = acc;
  c.globalAlpha = 0.22;
  c.fillRect(0, 0, w, 30);
  c.globalAlpha = 1;
  c.font = `700 18px ${MONO}`;
  c.textBaseline = 'middle';
  c.fillText(`agent-${String(i + 1).padStart(2, '0')}`, 12, 16);
  if (pass > 0) {
    const e = back(clamp(pass));
    c.save();
    c.translate(w / 2, h / 2 + 12);
    c.scale(e, e);
    c.strokeStyle = '#39ff88';
    c.lineWidth = 20;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-60, 0);
    c.lineTo(-18, 40);
    c.lineTo(64, -46);
    c.stroke();
    c.restore();
    return;
  }
  const off = t * (5 + (i % 4) * 1.7);
  for (let r = 0; r < 8; r++) {
    const row = Math.floor(off) + r, rr = rng(row * 17 + i * 101);
    const y = 48 + (r - (off % 1)) * 20;
    let x = 12 + Math.floor(rr() * 3) * 16;
    for (let k = 0; k < 3; k++) {
      const len = 16 + rr() * 90;
      c.globalAlpha = 0.3 + rr() * 0.7;
      c.fillStyle = rr() > 0.82 ? '#ffffff' : acc;
      c.fillRect(x, y - 5, len, 9);
      x += len + 10;
      if (x > w - 40) break;
    }
  }
  c.globalAlpha = 1;
  c.fillStyle = '#060d0a';
  c.fillRect(0, 30, w, 6);
}

export function make({ stage }) {
  const root = new THREE.Group();
  const clawd = makeClawd();
  root.add(clawd.root);
  const hood = hoodie(clawd);
  const phones = headphones(clawd.hip);
  const phonesWide = headphones(clawd.hip, { hw: 0.455, top: 0.665 });
  const glasses = shades(clawd.face);
  const desk = buildDesk(root);
  const kb = buildKeyboard(root);
  const mon = buildMonitor(root);
  buildMug(root, -0.72, 0.56);
  buildCactus(root, -0.93, 0.42);
  buildDuck(root, 0.66, 0.74);
  // sticky pad
  box(root, 0.11, 0.02, 0.11, 0xffe36e, -0.5, 0.34, 0.78, { kind: 'paper', r: 0.003, rot: [0, 0.2, 0] });
  const mugSteam = steam(root, -0.72, 0.47, 0.56, 7, 0.9);

  // the swarm: twelve floating units = hover disc + subagent + terminal
  const units = [];
  const ANG = [-63, -38, -13, 13, 38, 63].map((d) => (d * Math.PI) / 180), RAD = 3.3;
  for (let i = 0; i < 12; i++) {
    const colIdx = i % 6, row = Math.floor(i / 6), a = ANG[colIdx];
    const wave = [2, 1, 0, 0, 1, 2][colIdx];
    const acc = ACC[(colIdx + row) % 3];
    const u = group(root, RAD * Math.sin(a), row ? 1.62 : 0.56, 1.0 - RAD * Math.cos(a), [0, -a, 0]);
    const inner = group(u);
    const ring = glow(acc, 3.2).clone();
    cyl(inner, 0.3, 0.26, 0.035, 0x10141a, 0, -0.02, 0.06, { kind: 'plastic', segs: 32, wuv: false });
    torus(inner, 0.3, 0.012, ring, 0, -0.005, 0.06, { rot: [Math.PI / 2, 0, 0], cast: false });
    const mini = makeClawd();
    mini.root.scale.setScalar(0.44);
    mini.root.position.set(0, 0, 0.06);
    headphones(mini.hip, { mic: false, accent: acc });
    inner.add(mini.root);
    box(inner, 0.26, 0.012, 0.09, 0x24222c, 0, 0.012, 0.23, { kind: 'plastic', r: 0.005 });
    const t = group(inner, 0, 0.78, -0.16, [-0.06, 0, 0]);
    box(t, 0.94, 0.58, 0.02, 0x0b1210, 0, 0, 0, { kind: 'gloss', r: 0.02 });
    const scr = panel(t, 0.88, 0.52, 320, () => {}, 0, 0, 0.0115, { glow: 1.7 });
    const edge = glow(acc, 3).clone();
    for (const s of [-1, 1]) {
      box(t, 0.95, 0.012, 0.024, edge, 0, 0.294 * s, 0, { r: 0, seg: 1, cast: false });
      box(t, 0.012, 0.6, 0.024, edge, 0.474 * s, 0, 0, { r: 0, seg: 1, cast: false });
    }
    u.visible = false;
    units.push({ u, inner, mini, scr, ring, edge, wave, order: wave * 4 + row * 2 + (colIdx < 3 ? 0 : 1), acc, i, baseY: u.position.y });
  }

  const calm = look({
    wall: P.calm, wallTop: 0x27a894, floor: 0x49d2bb, shadowCol: 0x0c4a44, shadowOp: 0.4, pool: 0.2,
    icon: iconTex('code'), iconPos: [-2.35, 2.0, 3.0], iconAmt: 0.15, iconRot: -0.08, dots: 0.1, dotDir: 2.4, patCol: 0xffffff,
    hemi: { sky: 0xffffff, ground: 0x2fbfa8 }, rimA: { col: 0xc8fff4, i: 1.4 }, rimB: { col: 0xfff0c8, i: 0.9 },
    pl: [{ col: 0xbfe8ff, i: 1.3, pos: [0.62, 0.8, 0.5], dist: 2.4 }],
  });
  const wild = look({
    wall: P.wild, wallTop: 0x020a06, floor: 0x07231a, shadowCol: 0x000000, shadowOp: 0.6, pool: 0.5, spot: [0, 1.4, 4, 0.5],
    rain: 1, rainCol: P.accent, floorGrid: 0.5, patCol: 0x1fae66,
    key: { col: 0xfff0e0, i: 1.75, dir: [-2.5, 6, 5] }, hemi: { sky: 0xd8ffe8, ground: 0x0a4a2c, i: 0.42 },
    rimA: { col: 0x39ff88, i: 2.3, dir: [-5, 2.5, -4] }, rimB: { col: 0x3df0ff, i: 1.9, dir: [5, 2.5, -4] }, env: 0.3,
    pl: [{ col: 0xcfffe6, i: 1.4, pos: [0.62, 0.8, 0.5], dist: 2.6 }, { col: 0x39ff88, i: 3.2, pos: [0, 1.5, -1.3], dist: 9 }, { col: 0x39ff88, i: 1.2, pos: [0, 0.2, 1.0], dist: 2.5 }],
  });

  const CAM = {
    calm0: { p: [0.1, 1.42, 5.2], t: [0.08, 0.55, 0.3], fov: 25 },
    calm1: { p: [0.1, 1.36, 4.7], t: [0.08, 0.56, 0.3], fov: 25 },
    face: { p: [0.0, 0.92, 2.7], t: [0, 0.66, 0.2], fov: 25 },
    hero: { p: [-1.05, 0.48, 2.9], t: [0.05, 0.84, 0.0], fov: 32, roll: -0.09 },
    hero2: { p: [-0.9, 0.5, 3.3], t: [0.05, 0.88, 0.0], fov: 32, roll: -0.07 },
    mid: { p: [1.9, 1.15, 5.4], t: [0, 1.05, -0.5], fov: 32, roll: 0.06 },
    mid2: { p: [1.6, 1.2, 5.9], t: [0, 1.08, -0.5], fov: 32, roll: 0.04 },
    wide: { p: [0, 1.5, 8.9], t: [0, 1.3, -0.6], fov: 31 },
    wide2: { p: [0, 1.45, 8.2], t: [0, 1.3, -0.6], fov: 31 },
  };

  return {
    group: root,
    update(lb, env) {
      const t = lb * SPB;
      const F = flipFx(lb, 'code');
      const W = F.wild;
      const since = F.since;
      // ---- costume state
      const hoodUp = lb >= Q.hood;
      hood.setHood(hoodUp);
      phones.g.visible = !hoodUp;
      phonesWide.g.visible = hoodUp;
      glasses.g.visible = lb >= Q.hood;
      glasses.g.position.y = lerp(1.5, 0, easeIn(seg(lb, Q.hood, L.flip))) + kick(since, 0, 9) * -0.03 * (W ? 1 : 0);
      glasses.g.rotation.z = lerp(0.5, 0, seg(lb, Q.hood, L.flip));
      if (W) glasses.draw(t);
      const beatP = pulse(lb, 5);
      for (const m of [...phones.rings, ...phonesWide.rings]) m.emissiveIntensity = W ? 3 + 5 * beatP : 3.4;
      hood.strings.forEach((s, i) => (s.rotation.z = Math.sin(t * 5 + i) * (W ? 0.25 : 0.04)));

      // ---- Clawd
      let pose;
      if (!W) {
        // one key per cue, alternating hands; a flourish on Enter
        let l = 0, r = 0;
        Q.keys.forEach((kb, i) => { const k = kick(lb, kb, 9) * (lb < L.stop ? 1 : 0); if (i % 2) r = Math.max(r, k); else l = Math.max(l, k); });
        const lift = kf(lb, [[3.45, 0], [3.8, 1, easeOut], [Q.enter, 0, easeIn], [5, 0]]);
        const ent = kick(lb, Q.enter, 6);
        const lookX = kf(lb, [[0, 0.9], [Q.alert, 0.9], [Q.alert + 0.01, 1], [Q.look, 1], [Q.look + 0.25, 0, o5], [8, 0]]);
        const eye = lb >= Q.ding && lb < 5.5 ? 'happy' : lb >= Q.alert && lb < Q.look ? 'wide' : 'normal';
        const lid = kf(lb, [[Q.look, 0], [Q.look + 0.3, 0.32], [L.glint, 0.32], [L.glint + 0.2, 0.56, o5], [8, 0.56]]);
        const brow = kf(lb, [[L.glint, 0], [L.glint + 0.2, 0.3, o5], [8, 0.3]]);
        const crouch = kf(lb, [[Q.hood, 0], [7.85, 0.5, easeOut], [8, 0.5]]);
        const idle = lb >= L.stop ? 1 : 0;
        pose = {
          yaw: kf(lb, [[0, 0.13], [Q.look, 0.13], [Q.look + 0.3, 0, o5], [8, 0]]),
          pitch: 0.05 + r * 0.02 + l * 0.02 + ent * 0.06,
          sy: 1 - ent * 0.07 - kick(lb, Q.alert, 7) * -0.09 + kick(lb, Q.hood, 8) * 0.05,
          crouch,
          aL: [lerp(-0.42 - l * 0.26, -0.2, idle * smooth(seg(lb, Q.alert, Q.alert + 0.3))), lerp(1.25, 0.7, idle * smooth(seg(lb, Q.alert, Q.alert + 0.3))), 0, 1.12],
          aR: [lerp(-0.42 - r * 0.26 + lift * 1.15 - ent * 0.22, -0.2, idle * smooth(seg(lb, Q.alert, Q.alert + 0.3))), lerp(1.25, 0.7, idle * smooth(seg(lb, Q.alert, Q.alert + 0.3))), 0, 1.12],
          eye, lid, brow, look: [lookX, lb < Q.alert ? -0.25 : 0.05], blink: eye === 'normal' && lb < Q.alert ? blinkAt(t, 2.1, 0.9) : 0,
        };
      } else if (lb < L.pose) {
        const tap = (ph) => Math.max(0, Math.sin((lb * 2 + ph) * Math.PI * 2)) ** 2;
        const bang = pulse(lb, 4.5);
        pose = {
          yaw: Math.sin(lb * Math.PI) * 0.06, pitch: 0.1 + bang * 0.16, roll: Math.sin(lb * Math.PI * 0.5) * 0.05,
          sy: 1 - bang * 0.07 + kick(since, 0, 7) * 0.2,
          aL: [-0.5 + tap(0) * 0.42, 1.3, 0, 1.15], aR: [-0.5 + tap(0.5) * 0.42, 1.3, 0, 1.15],
          legs: [0, 0, 0, 0].map((_, i) => Math.sin(lb * Math.PI * 2 + i * 1.6) * 0.12), eye: 'normal', lid: 0.5, brow: 0.3,
        };
      } else {
        const k = lb - L.pose, up = back(seg(k, 0, 0.35));
        const hop = Math.max(0, Math.sin(seg(k, 0, 0.6) * Math.PI)) * 0.2 + Math.abs(Math.sin(k * Math.PI)) * 0.03;
        pose = {
          pos: [0, hop, 0], pitch: -0.14 * up, sy: 1 + kick(k, 0, 6) * 0.14 - kick(k, 0.6, 8) * 0.1 * (k > 0.6 ? 1 : 0),
          aL: [1.15 * up, 0.25, 0, 1.2], aR: [1.15 * up, 0.25, 0, 1.2], splay: 0.12 * up, eye: 'normal', lid: 0.5, brow: 0.3,
        };
      }
      clawd.pose(pose);

      // ---- set
      mugSteam.update(t, W ? 0.5 : 1);
      desk.led.emissiveIntensity = W ? 2.5 + 4 * beatP : 0;
      kb.under.forEach((m, i) => (m.emissiveIntensity = W ? 2 + 3 * pulse(lb, 6, 0.5, i * 0.25) : 0));
      const n = W ? (since >= 4 ? 12 : since >= 2 ? 8 : 4) : 0;
      const pass = lb >= Q.pass;
      mon.screen.userData.tex.userData.redraw((c, w, h) => drawScreen(c, w, h, {
        wild: W, t, n, pass, typed: seg(lb, 0, 3.6), blink: Math.floor(lb * 2) % 2 === 0, fixed: lb >= Q.ding && lb < Q.alert, alert: (lb - Q.alert) / 0.35,
      }));
      mon.screen.material.emissiveIntensity = W ? 1.5 + beatP * 0.5 : 1.15 + kick(lb, Q.ding, 4) * 0.5 + kick(lb, Q.alert, 3) * 0.6;
      for (const u of units) {
        const at = L.flip + u.wave * 2 + (u.order % 4) * 0.09;
        const k = pop(lb, at, 0.42, 2.4);
        u.u.visible = k > 0.001;
        if (!u.u.visible) continue;
        u.u.scale.setScalar(Math.max(0.001, k));
        const pk = lb - Q.pass - (u.order % 6) * 0.06 - Math.floor(u.order / 6) * 0.1;
        u.u.position.y = u.baseY + Math.sin(t * 1.4 + u.i * 1.3) * 0.035 + (1 - k) * 0.5 + (pk > 0 ? Math.max(0, Math.sin(seg(pk, 0, 0.5) * Math.PI)) * 0.12 : 0);
        u.scr.userData.tex.userData.redraw((c, w, h) => drawTerm(c, w, h, u.i, t, pk / 0.3, '#' + u.acc.toString(16).padStart(6, '0')));
        const bp = pulse(lb, 5, 1, (u.order % 4) * 0.25);
        u.scr.material.emissiveIntensity = 1.5 + bp * 0.9 + (pk > 0 ? kick(pk, 0, 4) * 2.5 : 0);
        u.edge.emissiveIntensity = 2.4 + bp * 3;
        u.ring.emissiveIntensity = 2.6 + bp * 3;
        const tp = (ph) => Math.max(0, Math.sin((lb * 2 + ph + u.i * 0.13) * Math.PI * 2)) ** 2;
        u.mini.pose(pk > 0
          ? { aL: [1.2, 0.2, 0, 1.15], aR: [1.2, 0.2, 0, 1.15], eye: 'happy', sy: 1 + kick(pk, 0, 6) * 0.15, pos: [0, 0, 0.06] }
          : { aL: [-0.45 + tp(0) * 0.4, 1.25, 0, 1.12], aR: [-0.45 + tp(0.5) * 0.4, 1.25, 0, 1.12], pitch: 0.1 + bp * 0.08, look: [0, -0.2], lid: 0.2, blink: blinkAt(t, 1.7, u.i * 0.37), pos: [0, 0, 0.06] });
        u.mini.root.scale.setScalar(0.44);
      }

      // ---- camera
      let cam;
      if (!W) cam = lb < L.stop ? mixCam(CAM.calm0, CAM.calm1, lb / L.stop) : mixCam(CAM.calm1, CAM.face, easeIO2(seg(lb, L.stop, 7.9)));
      else if (since < 2) cam = mixCam(CAM.hero, CAM.hero2, since / 2);
      else if (since < 4) cam = mixCam(CAM.mid, CAM.mid2, (since - 2) / 2);
      else cam = mixCam(CAM.wide, CAM.wide2, smooth(seg(since, 4, 8)));
      const cutKick = W ? Math.max(kick(since, 2, 5), kick(since, 4, 5), kick(since, 6, 4)) * 0.45 : 0;
      cam = shakeCam(cam, t, Math.max(F.trauma * 0.9, cutKick) + (W ? beatP * 0.12 : 0), W ? 0.03 : 0.012);

      // ---- lettering
      wipeIn(env.ov, lb, 'code');
      if (!W && lb >= L.glint) {
        const [sx, sy] = project(cam, 0.27, 0.68, 0.3);
        sparkle(env.ov, sx, sy, seg(lb, L.glint, L.glint + 0.45), 130, '#ffffff');
      }
      lettering(env.ov, lb, 'code', env);
      if (W) env.ov.speed(kick(since, 0.25, 5) * 0.5, 'rgba(57,255,136,0.5)', 0.5, 0.5, Math.floor(lb * 6));

      const lk = W ? wild : calm;
      const fx = {
        ...F.fx, bloom: W ? 0.5 : 0.3, aperture: W ? 2.2 : 3.2, focus: Math.hypot(cam.p[0], cam.p[1] - 0.6, cam.p[2] - 0.2),
        vig: W ? 0.42 : 0.2, ca: W ? 1.4 + F.trauma * 3 : 0.6, aoTint: W ? 0x01140a : 0x0f4a44, sat: W ? 1.12 : 1.06,
      };
      return { cam, look: lk, fx };
    },
  };
}
const easeIO2 = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
