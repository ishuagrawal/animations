// The retro hand-crank kakigōri shaver, and the footed glass bowl on its rattan coaster.
// Shaver: a cast frame painted mint, two turned columns on bolted plinths, a shallow arched apron
// with a red enamel 氷 plate, scroll brackets carrying the head, a moulded head with a flat deck
// (Clawd walks the crank round on it), a chrome ice chamber with a slotted blade disc below, a
// coil-spring presser on the spindle, and a red crank with a turned wooden knob.
// Local frame: origin on the shelf under the spindle; the deck top is y = 3.0, the bowl sits
// at the origin between the columns and leaves toward −z.
import * as THREE from 'three';
import { Cel } from '../cel.js';
import { Glass } from '../glass.js';
import { group, mesh } from '../kit.js';
import { slabGeo, panelGeo, extrude, rrect, rrectPath, lathe, helix, tube, instanced, canvas, rr, JP, JPM, ellipseShape, planarUV, Chrome } from './util.js';

const PI = Math.PI;

export function buildShaver(root, S, POS) {
  const mint = Cel(0x9fd8c8, { spec: 0.55, specSize: 0.035, rim: 0.9, half: 0.08, shade: 0xe8f0ff });
  const mintDk = Cel(0x82c6b4, { spec: 0.45, specSize: 0.03, rim: 0.8, half: 0.07, shade: 0xe8f0ff });
  const red = Cel(0xe2574c, { spec: 0.75, specSize: 0.045, rim: 0.9, half: 0.08 });
  const chrome = Chrome(0xdfe5ea, 1.0, { specSize: 0.07 });
  const steelDk = Chrome(0xa9b2bc, 0.7, { specSize: 0.05 });
  const knobWood = Cel(0xb4703c, { tex: 'wood', texAmt: 0.06, texScale: 9, spec: 0.7, specSize: 0.05, rim: 0.8, half: 0.08 });
  const brass = Chrome(0xe8c070, 0.75, { specSize: 0.05, warm: 0xfff0d0 });
  const g = group(root, ...POS.shaver);

  // ---------- plinths (bolted, ogee-edged) ----------
  const bolts = [];
  for (const s of [-1, 1]) {
    mesh(slabGeo(0.56, 0.9, 0.12, 0.13, 0.04, 3), mintDk, g, [s * 1.35, 0, 0.87], [0, 0, 0], { line: 0.9 });
    mesh(slabGeo(0.46, 0.78, 0.07, 0.11, 0.03, 3), mint, g, [s * 1.35, 0.11, 0.87], [0, 0, 0], { line: 0.8 });
    for (const z of [0.56, 1.18]) bolts.push({ p: [s * 1.35, 0.18, z] });
  }

  // ---------- turned columns ----------
  const colGeo = lathe([
    [0.0, 0.0], [0.27, 0.0], [0.27, 0.05, 0.02], [0.24, 0.1, 0.03], [0.205, 0.13, 0.01], [0.215, 0.165, 0.02], [0.2, 0.2, 0.02],
    [0.17, 0.3, 0.06], [0.155, 0.5, 0.2], [0.15, 1.2, 0.4], [0.142, 1.82, 0.05], [0.175, 1.86, 0.02], [0.175, 1.92, 0.02], [0.148, 1.96, 0.02],
    [0.15, 2.04, 0.04], [0.23, 2.2, 0.06], [0.26, 2.26, 0.02], [0.26, 2.34, 0.02], [0.0, 2.34],
  ], 64, 0.02, 4);
  for (const s of [-1, 1]) {
    mesh(colGeo, mint, g, [s * 1.35, 0.18, 0.87], [0, 0, 0], { line: 0.9 });
    // the impost block between the capital and the head
    mesh(slabGeo(0.5, 0.5, 0.1, 0.06, 0.025, 3), mintDk, g, [s * 1.35, 2.52, 0.87], [0, 0, 0], { line: 0.8 });
    // a cast ring band on the shaft with a snowflake boss facing the front
    mesh(lathe([[0.0, 0], [0.17, 0], [0.18, 0.03, 0.01], [0.17, 0.06], [0, 0.06]], 64, 0.01), mintDk, g, [s * 1.35, 1.38, 0.87], [0, 0, 0], { line: 0.6 });
  }
  // snowflake bosses on the column fronts
  const flakeTex = canvas(256, 256, (c, w, h) => {
    c.fillStyle = '#e2574c'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, PI * 2); c.fill();
    c.strokeStyle = '#f4d58a'; c.lineWidth = 12; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 12, 0, PI * 2); c.stroke();
    c.strokeStyle = '#fff6ea'; c.lineWidth = 13; c.lineCap = 'round';
    c.translate(w / 2, h / 2);
    for (let i = 0; i < 6; i++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -82); c.moveTo(0, -48); c.lineTo(-20, -68); c.moveTo(0, -48); c.lineTo(20, -68); c.moveTo(0, -22); c.lineTo(-12, -34); c.moveTo(0, -22); c.lineTo(12, -34); c.stroke(); }
  });
  const bossGeo = lathe([[0.0, 0.0], [0.12, 0.0], [0.118, 0.025, 0.01], [0.1, 0.035], [0, 0.035]], 64, 0.012);
  bossGeo.rotateX(PI / 2);
  planarUV(bossGeo, 'x', 'y', [-0.12, -0.12], [0.12, 0.12]);
  const bossM = Cel(0xffffff, { map: flakeTex, spec: 0.8, specSize: 0.05, rim: 0.8, half: 0.08 });
  for (const s of [-1, 1]) mesh(bossGeo, bossM, g, [s * 1.35, 1.6, 0.87 + 0.135], [0, 0, 0], { line: 0.7 });

  // ---------- the head: deck, bead, cove (all flat-topped mouldings) ----------
  const deckTex = canvas(1024, 820, (c, w, h) => {
    c.fillStyle = '#9fd8c8'; c.fillRect(0, 0, w, h);
    // an inset panel groove, painted as shadow + catch-light
    const ix = 40, iy = 40;
    c.lineWidth = 7; c.strokeStyle = 'rgba(70,140,124,0.65)'; rr(c, ix + 3, iy + 3, w - 2 * ix, h - 2 * iy, 46); c.stroke();
    c.lineWidth = 4; c.strokeStyle = 'rgba(232,255,248,0.75)'; rr(c, ix - 2, iy - 2, w - 2 * ix, h - 2 * iy, 46); c.stroke();
    // a raised maker's mark near the front edge
    c.save(); c.translate(w / 2, h - 82);
    c.font = `800 46px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(70,140,124,0.55)'; c.fillText('ゆきかに  SNOW CRAB', 3, 4);
    c.fillStyle = 'rgba(236,255,250,0.85)'; c.fillText('ゆきかに  SNOW CRAB', 0, 0);
    c.restore();
    // a turned boss ring around the spindle
    c.strokeStyle = 'rgba(70,140,124,0.5)'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, h / 2, 128, 0, PI * 2); c.stroke();
    c.strokeStyle = 'rgba(236,255,250,0.7)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2 - 2, h / 2 - 2, 132, 0, PI * 2); c.stroke();
  });
  deckTex.repeat.set(1 / 3.0, 1 / 2.4); deckTex.offset.set(0.5, 0.5);
  const deckTop = Cel(0xffffff, { map: deckTex, spec: 0.55, specSize: 0.035, rim: 0.9, half: 0.08, shade: 0xe8f0ff });
  // the deck, with the hopper opening cut through it under the hatch (shape y = −world z)
  const deckShape = rrect(3.0, 2.4, 0.22);
  deckShape.holes.push(rrectPath(0.6, 0.48, 0.08, -0.6, 0.55));
  const deckGeo = extrude(deckShape, 0.13, 0.035, 3, 10);
  deckGeo.rotateX(-PI / 2); deckGeo.translate(0, 0.065, 0);
  const deck = new THREE.Mesh(deckGeo, [deckTop, mint]);
  deck.position.set(0, 2.87, 0); deck.castShadow = deck.receiveShadow = true; deck.userData.line = 0.9;
  g.add(deck);
  mesh(slabGeo(3.08, 2.48, 0.07, 0.26, 0.032, 4), mintDk, g, [0, 2.81, 0], [0, 0, 0], { line: 0.8 });
  mesh(slabGeo(2.86, 2.26, 0.08, 0.2, 0.04, 4), mint, g, [0, 2.74, 0], [0, 0, 0], { line: 0.8 });
  // corner bolts on the deck (outside Clawd's walking circle)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bolts.push({ p: [sx * 1.28, 3.0, sz * 0.98] });

  // ---------- the arched apron between the columns ----------
  {
    const s = new THREE.Shape();
    const W = 1.2, top = 2.74, spring = 2.32, crown = 2.56;
    s.moveTo(-W, top); s.lineTo(W, top); s.lineTo(W, spring);
    // a three-centred arch with two little cusps
    s.bezierCurveTo(W - 0.18, spring, W - 0.3, crown - 0.02, 0.42, crown);
    s.quadraticCurveTo(0.3, crown - 0.07, 0.2, crown + 0.0);
    s.quadraticCurveTo(0, crown + 0.06, -0.2, crown);
    s.quadraticCurveTo(-0.3, crown - 0.07, -0.42, crown);
    s.bezierCurveTo(-(W - 0.3), crown - 0.02, -(W - 0.18), spring, -W, spring);
    s.closePath();
    const ap = extrude(s, 0.09, 0.025, 3, 48);
    mesh(ap, mint, g, [0, 0, 1.06], [0, 0, 0], { line: 0.9 });
    // the 氷 plate at the crown
    const plateTex = canvas(512, 320, (c, w, h) => {
      c.fillStyle = '#d6463c'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#f2cf7e'; c.lineWidth = 14; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 16, h / 2 - 16, 0, 0, PI * 2); c.stroke();
      c.strokeStyle = '#a8322b'; c.lineWidth = 3; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 30, h / 2 - 30, 0, 0, PI * 2); c.stroke();
      c.fillStyle = '#8f2a24'; c.font = `900 200px ${JPM}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('氷', w / 2 + 5, h / 2 + 12);
      c.fillStyle = '#fff4e2'; c.fillText('氷', w / 2, h / 2 + 6);
      c.fillStyle = '#f2cf7e';
      for (const k of [-1, 1]) { c.save(); c.translate(w / 2 + k * 170, h / 2); for (let i = 0; i < 6; i++) { c.rotate(PI / 3); c.fillRect(-3, -26, 6, 26); } c.restore(); }
    });
    const pg = extrude(ellipseShape(0.25, 0.155), 0.03, 0.01, 3, 64);
    planarUV(pg, 'x', 'y', [-0.25, -0.155], [0.25, 0.155]);
    mesh(pg, [Cel(0xffffff, { map: plateTex, spec: 0.9, specSize: 0.06, rim: 0.8, half: 0.1 }), brass], g, [0, 2.6, 1.06 + 0.06], [0, 0, 0], { line: 0.8 });
    for (const k of [-1, 1]) bolts.push({ p: [k * 0.34, 2.64, 1.105], r: [PI / 2, 0, 0], s: 0.7 });
  }

  // ---------- scroll brackets carrying the head back over the bowl ----------
  {
    const s = new THREE.Shape();
    // profile in (z, y): top runs under the head from the column back to z = −0.95
    s.moveTo(0.7, 2.74); s.lineTo(-0.95, 2.74);
    s.quadraticCurveTo(-1.02, 2.74, -1.02, 2.66);
    s.absarc(-0.94, 2.62, 0.08, PI, PI * 2.0 - 0.3, false);
    s.bezierCurveTo(-0.5, 2.55, 0.25, 2.62, 0.55, 2.3);
    s.lineTo(0.7, 2.3);
    s.closePath();
    const bg = extrude(s, 0.12, 0.03, 3, 40);
    bg.rotateY(-PI / 2); // profile x → world z, thickness along x
    for (const sx of [-1, 1]) mesh(bg, mint, g, [sx * 1.35, 0, 0], [0, 0, 0], { line: 0.9 });
  }

  // ---------- chrome ice chamber + flanges under the head ----------
  // (lathe profiles run bottom-centre → out → up → in, so the faces point outward)
  const chamberGeo = lathe([
    [0.0, 2.74], [0.74, 2.74], [0.74, 2.68, 0.01], [0.62, 2.68, 0.01], [0.62, 2.62], [0.635, 2.6, 0.008], [0.635, 2.57, 0.008], [0.62, 2.55],
    [0.62, 2.42], [0.635, 2.4, 0.008], [0.635, 2.37, 0.008], [0.62, 2.35], [0.62, 2.31, 0.01], [0.72, 2.31, 0.01], [0.72, 2.25, 0.01], [0.5, 2.25], [0.5, 2.28], [0.0, 2.28],
  ].reverse(), 72, 0.012, 3);
  mesh(chamberGeo, chrome, g, [0, 0, 0], [0, 0, 0], { line: 0.75 });
  // rivets around the chamber band
  const rivetGeo = new THREE.SphereGeometry(0.022, 16, 8, 0, PI * 2, 0, PI / 2);
  const rv = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; rv.push({ p: [Math.cos(a) * 0.632, 2.485, Math.sin(a) * 0.632], r: [0, 0, 0], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a))) }); }
  instanced(rivetGeo, chrome, rv, g, { line: 0.4, cast: false });

  // ---------- spindle, spring presser, crank (rotates as S.crank) ----------
  const crank = group(g, 0, 3.0, 0);
  // the slotted blade disc rides the spindle below the chamber
  {
    const disc = new THREE.Shape();
    disc.absarc(0, 0, 0.75, 0, PI * 2, false);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + 0.4;
      const hole = new THREE.Path();
      const pts = [];
      for (let k = 0; k <= 16; k++) { const t = -PI / 2 + (k / 16) * PI; pts.push([0.6 + Math.cos(t) * 0.045, Math.sin(t) * 0.045]); }
      for (let k = 0; k <= 16; k++) { const t = PI / 2 + (k / 16) * PI; pts.push([0.24 + Math.cos(t) * 0.045, Math.sin(t) * 0.045]); }
      const rot = (p) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
      pts.map(rot).forEach((p, k) => (k ? hole.lineTo(...p) : hole.moveTo(...p)));
      hole.closePath();
      disc.holes.push(hole);
    }
    const dg = extrude(disc, 0.065, 0.015, 2, 72);
    dg.rotateX(PI / 2);
    mesh(dg, chrome, crank, [0, 2.195 - 3.0, 0], [0, 0, 0], { line: 0.8 });
    // the blades, each a raised steel lip along one slot
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + 0.4;
      const bl = mesh(extrude(rrect(0.4, 0.05, 0.02), 0.03, 0.008, 1, 6), steelDk, crank, [Math.cos(a) * 0.42, 2.155 - 3.0, -Math.sin(a) * 0.42], [0, a, 0], { line: 0.6 });
      bl.rotation.set(0.5, a, 0, 'YXZ');
    }
    // hub nut under the disc
    mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.06, 6), chrome, crank, [0, 2.13 - 3.0, 0], [0, 0, 0], { line: 0.6 });
    mesh(lathe([[0.0, -0.06], [0.06, -0.03, 0.02], [0.06, 0], [0, 0]], 48, 0.02), chrome, crank, [0, 2.1 - 3.0, 0], [0, 0, 0], { line: 0.5 });
  }
  // the boss on the deck, the spindle and the presser spring
  mesh(lathe([[0, 0], [0.3, 0], [0.3, 0.025, 0.012], [0.22, 0.06, 0.02], [0.12, 0.07, 0.01], [0.0, 0.07]], 72, 0.015), chrome, g, [0, 3.0, 0], [0, 0, 0], { line: 0.7 });
  mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 32), chrome, crank, [0, 0.36, 0], [0, 0, 0], { line: 0.6 });
  mesh(helix(0.13, 0.021, 0.07, 0.44, 5.25, 220, 12), chrome, crank, [0, 0, 0], [0, 0, 0], { line: 0.5 });
  mesh(lathe([[0, 0.44], [0.17, 0.44], [0.175, 0.47, 0.01], [0.12, 0.48], [0.0, 0.48]], 64, 0.01), chrome, crank, [0, 0, 0], [0, 0, 0], { line: 0.6 });
  // crank hub + domed nut
  mesh(lathe([[0, 0.53], [0.13, 0.53], [0.14, 0.56, 0.015], [0.14, 0.64, 0.015], [0.12, 0.67], [0.0, 0.67]], 64, 0.015), red, crank, [0, 0, 0], [0, 0, 0], { line: 0.8 });
  mesh(lathe([[0, 0.67], [0.07, 0.67], [0.065, 0.7, 0.01], [0.04, 0.735, 0.02], [0.0, 0.745]], 48, 0.01), chrome, crank, [0, 0, 0], [0, 0, 0], { line: 0.6 });
  // the arm: a tapered cast bar with a gentle swan-neck rise to the knob
  {
    const s = new THREE.Shape();
    s.moveTo(0.0, -0.075); s.lineTo(0.95, -0.05); s.absarc(1.05, 0, 0.1, -PI / 2, PI / 2, false); s.lineTo(0.0, 0.075); s.absarc(0, 0, 0.075, PI / 2, PI * 1.5, false);
    const ag = extrude(s, 0.08, 0.03, 3, 24);
    ag.rotateX(PI / 2);
    mesh(ag, red, crank, [0, 0.6, 0], [0, 0, 0], { line: 0.9 });
    // the turned wooden knob on a brass ferrule
    mesh(lathe([[0, 0], [0.06, 0], [0.065, 0.02, 0.01], [0.065, 0.05, 0.01], [0.0, 0.05]], 48, 0.008), brass, crank, [1.05, 0.64, 0], [0, 0, 0], { line: 0.6 });
    mesh(lathe([[0, 0], [0.07, 0.0], [0.06, 0.05, 0.03], [0.085, 0.14, 0.06], [0.11, 0.24, 0.06], [0.09, 0.3, 0.04], [0.0, 0.33]], 64, 0.03, 5), knobWood, crank, [1.05, 0.69, 0], [0, 0, 0], { line: 0.9 });
  }
  S.crank = crank;

  // ---------- hopper hatch (S.hatch rotates about its centre) ----------
  {
    // the hopper opening: a chrome frame round a dark chute
    const fr = rrect(0.84, 0.72, 0.15);
    fr.holes.push(rrectPath(0.6, 0.48, 0.08));
    const fg = extrude(fr, 0.045, 0.014, 3, 16);
    fg.rotateX(-PI / 2);
    mesh(fg, chrome, g, [-0.6, 3.0 + 0.0225, -0.55], [0, 0, 0], { line: 0.7 });
    const chute = new THREE.Mesh(slabGeo(0.62, 0.5, 0.02, 0.08, 0.005, 1), Cel(0x2b2f38, { rim: 0, half: 0 }));
    chute.position.set(-0.6, 2.885, -0.55); chute.userData.line = 0.2;
    g.add(chute);
  }
  {
    const hatch = group(g, -0.6, 3.07, -0.55);
    const hTex = canvas(256, 220, (c, w, h) => {
      c.fillStyle = '#e2574c'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(150,40,35,0.55)'; c.lineWidth = 6; rr(c, 22, 22, w - 44, h - 44, 26); c.stroke();
      c.strokeStyle = 'rgba(255,200,190,0.55)'; c.lineWidth = 3; rr(c, 19, 19, w - 44, h - 44, 26); c.stroke();
      c.fillStyle = 'rgba(150,40,35,0.6)'; c.font = `800 56px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('こおり', w / 2 + 2, h / 2 + 3);
      c.fillStyle = 'rgba(255,240,230,0.9)'; c.fillText('こおり', w / 2, h / 2);
    });
    hTex.repeat.set(1 / 0.72, 1 / 0.6); hTex.offset.set(0.5, 0.5);
    const lid = new THREE.Mesh(extrude(rrect(0.72, 0.6, 0.12), 0.05, 0.016, 3, 12), [Cel(0xffffff, { map: hTex, spec: 0.75, specSize: 0.045, rim: 0.9, half: 0.08 }), red]);
    lid.rotation.x = -PI / 2; lid.castShadow = lid.receiveShadow = true; lid.userData.line = 0.8;
    hatch.add(lid);
    // a little lift tab
    mesh(lathe([[0, 0], [0.05, 0], [0.05, 0.02, 0.01], [0.035, 0.05, 0.015], [0.0, 0.055]], 48, 0.01), chrome, hatch, [0, 0.025, 0.24], [0, 0, 0], { line: 0.6 });
    S.hatch = hatch;
  }

  // ---------- bolts (one instanced draw) ----------
  const hex = new THREE.CylinderGeometry(0.036, 0.042, 0.03, 6);
  hex.translate(0, 0.015, 0);
  const washer = new THREE.CylinderGeometry(0.058, 0.058, 0.01, 32);
  washer.translate(0, 0.005, 0);
  instanced(washer, steelDk, bolts.map((b) => ({ ...b })), g, { line: 0.3, cast: false });
  instanced(hex, chrome, bolts.map((b) => ({ ...b, p: [b.p[0], b.p[1] + (b.r ? 0 : 0.009), b.p[2] + (b.r ? 0.009 * (b.s ?? 1) : 0)] })), g, { line: 0.5, cast: false });

  S.shaver = g;
  return g;
}

// ---------- the footed glass bowl on a coiled-rattan coaster ----------
export function buildBowl(root, S, POS) {
  const g = group(root, POS.shaver[0], 0, POS.shaver[2]);
  // coaster: coiled rattan with stitched spokes and a wrapped rim
  const cTex = canvas(1024, 1024, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    c.fillStyle = '#c99a62'; c.fillRect(0, 0, w, h);
    // coils
    for (let r = 26; r < w * 0.47; r += 15) {
      c.strokeStyle = '#d9ae74'; c.lineWidth = 11; c.beginPath(); c.arc(cx, cy, r, 0, PI * 2); c.stroke();
      c.strokeStyle = 'rgba(255,236,196,0.45)'; c.lineWidth = 2.5; c.beginPath(); c.arc(cx - 1, cy - 2, r - 2, PI * 0.9, PI * 1.9); c.stroke();
      c.strokeStyle = 'rgba(128,84,42,0.55)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r + 6.5, 0, PI * 2); c.stroke();
    }
    // stitched spokes, staggered every other coil
    for (let ring = 0; ring < 30; ring++) {
      const r0 = 26 + ring * 15, n = Math.max(6, Math.round(r0 / 14));
      for (let i = 0; i < n; i++) {
        const a = ((i + (ring % 2) * 0.5) / n) * PI * 2;
        const x0 = cx + Math.cos(a) * (r0 - 6), y0 = cy + Math.sin(a) * (r0 - 6), x1 = cx + Math.cos(a) * (r0 + 9), y1 = cy + Math.sin(a) * (r0 + 9);
        c.strokeStyle = '#a8743f'; c.lineWidth = 5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        c.strokeStyle = 'rgba(255,230,180,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0 - 1.5, y0 - 1.5); c.lineTo(x1 - 1.5, y1 - 1.5); c.stroke();
      }
    }
    // centre rosette
    c.fillStyle = '#b5824b'; c.beginPath(); c.arc(cx, cy, 22, 0, PI * 2); c.fill();
    // wrapped rim band (also wraps the edge)
    c.strokeStyle = '#8d5c2e'; c.lineWidth = 46; c.beginPath(); c.arc(cx, cy, w * 0.478, 0, PI * 2); c.stroke();
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * PI * 2;
      c.strokeStyle = 'rgba(206,150,92,0.85)'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * w * 0.457, cy + Math.sin(a) * w * 0.457); c.lineTo(cx + Math.cos(a + 0.03) * w * 0.5, cy + Math.sin(a + 0.03) * w * 0.5); c.stroke();
    }
  });
  const coastGeo = lathe([[0, 0], [1.1, 0], [1.15, 0.03, 0.03], [1.15, 0.09, 0.03], [1.1, 0.12, 0.03], [0, 0.12]], 96, 0.03, 3);
  planarUV(coastGeo, 'x', 'z', [-1.16, -1.16], [1.16, 1.16]);
  mesh(coastGeo, Cel(0xffffff, { map: cTex, rim: 0.5, half: 0.06, spec: 0.1, texAmt: 0.02 }), g, [0, 0, 0], [0, 0, 0], { line: 0.8 });

  const glass = Glass({ tint: 0xd6f1f6, edge: 0x5aa6bd, fill: 0.08 });
  // outer: domed foot with a thick rounded edge, a knopped stem, the bowl, a beaded rim;
  // inner profile (rim → centre) is the one ice.js fills
  const prof = [
    [0.0, 0.12], [0.5, 0.12], [0.56, 0.14, 0.03], [0.53, 0.18, 0.02], [0.3, 0.2, 0.04], [0.17, 0.25, 0.04], [0.13, 0.31, 0.02], [0.17, 0.37, 0.03], [0.13, 0.43, 0.02],
    [0.18, 0.48, 0.03], [0.3, 0.52, 0.05], [0.75, 0.68, 0.1], [1.0, 0.95, 0.06], [1.065, 1.1, 0.03], [1.06, 1.15, 0.02], [1.02, 1.14, 0.0],
    [0.95, 0.98, 0.06], [0.7, 0.74, 0.1], [0.3, 0.56, 0.05], [0.0, 0.55],
  ];
  const bowlGeo = lathe(prof, 96, 0.02, 4);
  const pa = bowlGeo.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const y = pa.getY(i);
    if (y > 1.0) {
      const a = Math.atan2(pa.getZ(i), pa.getX(i));
      const sc = Math.pow(Math.abs(Math.sin(a * 6)), 0.7); // 12 soft petals
      const k = (y - 1.0) / 0.15;
      pa.setY(i, y + (sc - 0.5) * 0.07 * k);
    }
  }
  bowlGeo.computeVertexNormals();
  const bowl = mesh(bowlGeo, glass, g, [0, 0, 0], [0, 0, 0], { cast: false, recv: false, noLine: true });
  bowl.renderOrder = 3;
  S.bowlG = g;
  S.bowlRim = 1.17;
  return g;
}
