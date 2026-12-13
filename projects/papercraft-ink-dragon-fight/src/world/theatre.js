// The festival stage on the north side of Lantern Square: a timber frame hung with indigo-dyed cloth, a glossy
// plank floor, painted backdrop flats on floor hinges, paper box lamps along the lip, a hanging rice-paper
// scroll (the battle's canvas), and a tiled roof with a signboard. Origin = centre of the stage front.
import * as THREE from 'three';
import { rng, lerp, clamp, smooth, spring, TAU } from '../core.js';
import { tex, wood, card, brick, stripes, C, css, shade, tone, cv, grad, rgrad, grain, mottle } from '../kit/tex.js';
import { hillTex, crownTex } from '../kit/decals.js';
import { paper, edgeMat, solid, slab, cut, polyShape, roundRectShape, lobeShape, place, shadows } from '../kit/paper.js';
import { tileRoof, memo, WALLS } from './build.js';

export const STAGE = { x0: -8, x1: 8, y: 1.1, depth: 8, top: 7.7, w: 16 };   // local coords (z from 0 back to −8)

// Indigo-dyed stage cloth with a resist-printed wave pattern (seigaiha) and tie-dye specks.
function curtainTex({ w = 512, h = 512, base = '#243c86' } = {}) {
  const x = cv(w, h), B = C(base), r = rng(77);
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, shade(B, 0.08)], [1, shade(B, -0.12)]]); x.fillRect(0, 0, w, h);
  const R = w / 8; x.lineCap = 'round';
  for (let j = 17; j >= -1; j--) for (let i = -1; i <= 8; i++) {
    const cx = i * R + (j % 2 ? R / 2 : 0), cy = j * R / 2;
    x.fillStyle = css(B); x.beginPath(); x.arc(cx, cy, R * 0.5, Math.PI, TAU); x.fill();
    for (let k = 0; k < 3; k++) { x.strokeStyle = css(shade(B, 0.5 - k * 0.1), 0.55 - k * 0.1); x.lineWidth = 3.2; x.beginPath(); x.arc(cx, cy, R * (0.47 - k * 0.14), Math.PI, TAU); x.stroke(); }
  }
  for (let i = 0; i < 260; i++) { x.fillStyle = css([255, 255, 255], 0.05 + r() * 0.12); x.beginPath(); x.arc(r() * w, r() * h, 1 + r() * 2.4, 0, TAU); x.fill(); }
  mottle(x, w, h, { amt: 0.16, scale: 150, seed: 4 }); grain(x, w, h, { amt: 0.07 });
  return x;
}
// hem band: undyed cloth with a row of indigo stitches
function fringeTex() {
  const x = cv(512, 64); x.fillStyle = '#f1e7cf'; x.fillRect(0, 0, 512, 64);
  x.fillStyle = '#2f478f'; for (let i = 0; i < 32; i++) x.fillRect(i * 16 + 3, 26, 9, 5);
  x.fillStyle = 'rgba(120,90,40,.25)'; x.fillRect(0, 0, 512, 5); grain(x, 512, 64, { amt: 0.06 });
  return x;
}
function planksTex() { return wood({ base: '#d8853a', planks: 8, dir: 'v', seed: 21, gap: '#7a3f14', contrast: 0.9, gapW: 6 }); }
// lacquered timber for posts and beams
function timberTex(base = '#5b2f22') { return wood({ base, planks: 2, dir: 'v', seed: 9, gap: '#2a130c', contrast: 1.5, gapW: 4 }); }
// the hanging signboard: indigo board, undyed border, brushed lettering
function marqueeTex(text) {
  const x = cv(2048, 384); x.fillStyle = grad(x, 0, 0, 0, 384, [[0, '#2c4592'], [1, '#1f3170']]); x.fillRect(0, 0, 2048, 384);
  x.strokeStyle = '#f1e7cf'; x.lineWidth = 14; x.strokeRect(26, 26, 1996, 332); x.lineWidth = 4; x.strokeRect(48, 48, 1952, 288);
  x.font = '150px "Marker Felt", "Chalkboard SE", "Arial Rounded MT Bold", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; if (x.letterSpacing !== undefined) x.letterSpacing = '14px';
  x.fillStyle = 'rgba(10,16,50,.5)'; x.fillText(text, 1030, 204); x.fillStyle = '#f6efdc'; x.fillText(text, 1024, 196);
  for (const cx of [150, 1898]) { x.fillStyle = '#ee3b24'; x.beginPath(); x.ellipse(cx, 192, 44, 54, 0, 0, TAU); x.fill(); x.fillStyle = '#f3c14b'; x.fillRect(cx - 22, 130, 44, 12); x.fillRect(cx - 22, 242, 44, 12); }
  grain(x, 2048, 384, { amt: 0.06 });
  return x;
}
// One painted backdrop flat (rolling hills with a blank kraft back).
function flatShape(w, h, seed) { return lobeShape(w, h, { lobes: 4, flat: 1, seed, depth: 0.12, jitter: 0.6 }); }

export function buildTheatre() {
  const g = new THREE.Group(), S = STAGE, r = rng(404), TH = { group: g };
  const em = edgeMat('#fff5d6'), cream = solid('#f6ecd0', { gloss: 0.35 }), gold = paper({ color: '#f0bd45', gloss: 0.85, ink: false }), dark = paper({ color: '#3a211a', gloss: 0.2 });
  const brickM = paper({ map: tex(brick({ ...WALLS.cream, seed: 12 })), gloss: 0.28 });
  // ----- platform -----
  const floorM = paper({ map: tex(planksTex(), { repeat: [1, 1] }), gloss: 0.92, nrep: 2, nscale: 0.12, env: 1.2 }); TH.floorMat = floorM;
  const fg = new THREE.BoxGeometry(S.w + 2.4, 0.2, S.depth + 0.6); { const uv = fg.attributes.uv, p = fg.attributes.position, n = fg.attributes.normal; for (let i = 0; i < uv.count; i++) if (n.getY(i) > 0.5) uv.setXY(i, p.getX(i) / 5.2, -p.getZ(i) / 5.2); }
  const floor = new THREE.Mesh(fg, [dark, dark, floorM, dark, dark, dark]); floor.position.set(0, S.y - 0.1, -S.depth / 2 + 0.3); g.add(floor); TH.floor = floor;
  const timberM = paper({ map: tex(timberTex(), { repeat: [1, 1] }), gloss: 0.55, nrep: 2 });
  const apronM = paper({ map: tex(wood({ base: '#7a4a2e', planks: 10, dir: 'v', seed: 15, gap: '#33180d', contrast: 1.2 }), { repeat: [1, 1] }), gloss: 0.4 });
  const apron = slab(S.w + 2.4, S.y - 0.2, 0.2, { face: apronM, edge: em, uvScale: 6 }); { const uv = apron.geometry.attributes.uv; void uv; }
  apron.position.set(0, (S.y - 0.2) / 2, 0.5); g.add(apron);
  // footlights: gold shells along the front lip
  const flM = paper({ color: '#fff0c4', gloss: 0.2, emissive: '#ffcf7a', emissiveIntensity: 0, ink: false }); TH.footMat = flM;
  // a row of little paper box lamps along the lip
  { const fr = paper({ color: '#3a211a', gloss: 0.3, ink: false }); for (let i = 0; i < 9; i++) { const lamp = new THREE.Mesh(memo('andonGeo', () => new THREE.BoxGeometry(0.3, 0.34, 0.3)), [flM, flM, fr, fr, flM, flM]); lamp.position.set(-7.2 + i * 1.8, S.y + 0.19, 0.3); g.add(lamp); const lid = new THREE.Mesh(memo('andonLid', () => new THREE.BoxGeometry(0.4, 0.05, 0.4)), fr); lid.position.set(-7.2 + i * 1.8, S.y + 0.38, 0.3); g.add(lid); } }
  // side steps
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.26, 0.5), cream); st.position.set(sx * 10.0, 0.13 + i * 0.26, 1.2 - i * 0.5); g.add(st); }
  // ----- proscenium -----
  const panelM = timberM;
  for (const sx of [-1, 1]) {
    const pil = slab(1.5, S.top + 0.6, 0.7, { face: panelM, back: panelM, edge: panelM, uvScale: 3 }); pil.position.set(sx * (S.x1 + 1.05), (S.top + 0.6) / 2, 0.15); g.add(pil);
    const cap = slab(2.1, 0.4, 0.9, { face: gold, edge: gold }); cap.position.set(sx * (S.x1 + 1.05), S.top + 0.5, 0.15); g.add(cap);
    const foot = slab(1.9, 0.5, 0.9, { face: gold, edge: gold }); foot.position.set(sx * (S.x1 + 1.05), 0.25, 0.15); g.add(foot);
  }
  // header with a scalloped lower edge
  const hw = S.w + 4.2, head = slab(hw, 1.5, 0.7, { face: timberM, back: timberM, edge: timberM, uvScale: 3 }); head.position.set(0, S.top + 1.25, 0.15); g.add(head);
  const goldBand = slab(hw + 0.5, 0.18, 0.8, { face: gold, edge: gold }); goldBand.position.set(0, S.top + 0.45, 0.15); g.add(goldBand);
  // crest: a lantern medallion
  const crest = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.16, 32), gold); disc.rotation.x = Math.PI / 2; crest.add(disc);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.2, 32), paper({ color: '#2f6fc0', gloss: 0.6 })); inner.rotation.x = Math.PI / 2; crest.add(inner);
  const lan = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), paper({ color: '#ee3b24', gloss: 0.6 })); lan.scale.set(1, 1.15, 0.4); lan.position.z = 0.12; crest.add(lan);
  crest.position.set(0, S.top + 1.9, 0.55); g.add(crest);
  // ----- drapes -----
  const curM = paper({ map: tex(curtainTex(), { repeat: [1, 1] }), gloss: 0.45, side: THREE.DoubleSide, nrep: 3 }); TH.curtainMat = curM;
  const frM = paper({ map: tex(fringeTex(), { repeat: [1, 1] }), gloss: 0.7, side: THREE.DoubleSide });
  // valance: three scalloped swags
  const vs = new THREE.Shape(); vs.moveTo(-S.w / 2 - 0.4, 0); vs.lineTo(S.w / 2 + 0.4, 0); vs.lineTo(S.w / 2 + 0.4, -1.0);
  for (let i = 6; i >= 0; i--) { const xa = -S.w / 2 - 0.4 + ((i + 1) / 7) * (S.w + 0.8), xb = -S.w / 2 - 0.4 + (i / 7) * (S.w + 0.8); vs.quadraticCurveTo((xa + xb) / 2, -2.0, xb, -1.0); }
  const val = cut(vs, 0.08, { face: curM, edge: frM, fit: false, uvScale: 2.6 }); val.position.set(0, S.top + 0.55, -0.3); g.add(val);
  const valFr = new THREE.Group(); for (let i = 0; i < 7; i++) { const xa = -S.w / 2 - 0.4 + ((i + 0.5) / 7) * (S.w + 0.8); const f = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.3), frM); f.position.set(xa, S.top + 0.55 - 1.56, -0.24); valFr.add(f); } g.add(valFr);
  // side legs (gathered curtains)
  for (const sx of [-1, 1]) {
    const ls = new THREE.Shape(); ls.moveTo(-1.3, 0); ls.lineTo(1.3, 0); ls.lineTo(1.0, 3.2); ls.quadraticCurveTo(0.4, 3.6, 1.2, 6.8); ls.lineTo(-1.3, 6.8); ls.closePath();
    const leg = cut(ls, 0.08, { face: curM, edge: frM, fit: false, uvScale: 2.6 }); leg.scale.x = -sx; leg.position.set(sx * (S.x1 - 0.5), S.y, -0.5); g.add(leg);
  }
  // main curtain: pleated sheet that gathers upward when raised
  const mcG = new THREE.PlaneGeometry(S.w + 0.4, S.top - S.y, 64, 24); TH.curtainGeo = mcG; TH.curtainBase = mcG.attributes.position.array.slice();
  const mc = new THREE.Mesh(mcG, curM); mc.position.set(0, (S.top + S.y) / 2, -0.75); g.add(mc); TH.curtain = mc;
  const mcF = new THREE.Mesh(new THREE.PlaneGeometry(S.w + 0.4, 0.42), frM); mcF.material.map.repeat.set(6, 1); g.add(mcF); TH.curtainFringe = mcF;
  TH.setCurtain = k => { // 0 closed … 1 raised
    const p = mcG.attributes.position, b = TH.curtainBase, Hh = S.top - S.y, lift = clamp(k) * (Hh - 0.9);
    for (let i = 0; i < p.count; i++) {
      const x = b[i * 3], y = b[i * 3 + 1], v = (y + Hh / 2) / Hh;                 // v: 0 bottom … 1 top
      const ny = lerp(-Hh / 2 + lift, Hh / 2, v);
      const fold = Math.sin(x * 2.6) * 0.16 + Math.sin(x * 7.1 + 1.3) * 0.05, gather = Math.sin(v * Math.PI * (2 + k * 9)) * 0.22 * k;
      p.setXYZ(i, x, ny, fold * (1 - v * 0.6) + gather);
    }
    p.needsUpdate = true; mcG.computeVertexNormals();
    mcF.position.set(0, S.y + lift + 0.12, -0.6); mc.visible = k < 0.999; mcF.visible = k < 0.999;
  };
  // ----- interior shell -----
  const wallIn = paper({ color: '#4b2418', gloss: 0.15 });
  const back = slab(S.w + 3, S.top + 2.2, 0.2, { face: wallIn, edge: wallIn }); back.position.set(0, (S.top + 2.2) / 2, -S.depth - 0.2); g.add(back);
  for (const sx of [-1, 1]) { const sw = slab(S.depth + 1, S.top + 2.2, 0.2, { face: wallIn, back: brickM, edge: em, uvScale: 3.2 }); place(sw, sx * (S.x1 + 1.6), (S.top + 2.2) / 2, -S.depth / 2, sx * Math.PI / 2); g.add(sw); }
  const ceil = slab(S.w + 3.4, 0.2, S.depth + 1, { face: wallIn, edge: wallIn }); ceil.position.set(0, S.top + 2.1, -S.depth / 2); g.add(ceil);
  // wing flats inside (dark red legs to mask the sides)
  for (const sx of [-1, 1]) for (const z of [-2.6, -5.2]) { const w2 = slab(1.6, S.top - S.y, 0.06, { face: curM, edge: frM, uvScale: 2.6 }); w2.position.set(sx * (S.x1 + 0.2), (S.top + S.y) / 2, z); g.add(w2); }
  // ----- painted backdrop (flats hinged at the floor) -----
  TH.flats = [];
  const skyBD = slab(S.w + 1.2, S.top - S.y - 0.2, 0.06, { face: paper({ map: tex((() => { const x = cv(1024, 512); x.fillStyle = grad(x, 0, 0, 0, 512, [[0, '#3f9be6'], [0.7, '#8fd6f2'], [1, '#d8f3f4']]); x.fillRect(0, 0, 1024, 512); const rr = rng(8); for (let i = 0; i < 5; i++) { const cx = 100 + i * 200 + rr() * 60, cy = 90 + rr() * 150; x.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(cx + (k - 2) * 34, cy + Math.abs(k - 2) * 8, 40, 30, 0, 0, TAU); x.fill(); } x.fillStyle = 'rgba(190,220,245,.6)'; x.fillRect(cx - 100, cy + 22, 200, 10); } grain(x, 1024, 512, { amt: 0.05 }); return x; })(), { wrap: false }), gloss: 0.3 }), edge: em });
  skyBD.position.set(0, (S.top + S.y) / 2, -S.depth + 0.05); g.add(skyBD); TH.skyBD = skyBD;
  const blank = paper({ map: tex(card({ base: '#d9c3a2', streak: 10, seed: 3 })), gloss: 0.15 });
  [['#4fae93', 15, 3.6, -7.2, 1], ['#62bd86', 13.5, 2.8, -6.6, 2], ['#78cc7a', 15, 1.9, -6.0, 3]].forEach(([col, w, h, z, sd], i) => {
    const m = paper({ map: tex(hillTex({ base: col, seed: sd + 20, marks: 18 }), { wrap: false }), gloss: 0.3 });
    const f = cut(flatShape(w, h, sd * 5), 0.06, { face: m, edge: em }); f.material = [m, em]; const hinge = new THREE.Group(); hinge.position.set((i - 1) * 0.6, S.y, z); hinge.add(f); g.add(hinge);
    // blank kraft back so a flipped flat shows bare card
    const bk = cut(flatShape(w, h, sd * 5), 0.02, { face: blank, edge: em }); bk.position.z = -0.045; hinge.add(bk);
    TH.flats.push({ hinge, i });
  });
  // two card trees
  [[-4.6, -5.4, 3.6, 1], [4.2, -5.0, 4.2, 2]].forEach(([x, z, h, sd]) => {
    const t = new THREE.Group(), cm = paper({ map: tex(crownTex({ base: '#4cc063', seed: sd + 30 }), { wrap: false }), gloss: 0.35 }), tm = paper({ map: tex(wood({ base: '#9a6238', planks: 2, seed: 5 })), gloss: 0.3 });
    const tr = slab(0.5, h * 0.55, 0.05, { face: tm, edge: em }); tr.position.y = h * 0.27; t.add(tr);
    const cr = cut(lobeShape(h * 0.8, h * 0.66, { lobes: 7, seed: sd * 9, depth: 0.22 }), 0.06, { face: cm, edge: em }); cr.position.y = h * 0.42; cr.position.z = 0.04; t.add(cr);
    const bk = cut(lobeShape(h * 0.8, h * 0.66, { lobes: 7, seed: sd * 9, depth: 0.22 }), 0.02, { face: blank, edge: em }); bk.position.set(0, h * 0.42, -0.02); t.add(bk);
    const hinge = new THREE.Group(); hinge.position.set(x, S.y, z); hinge.add(t); g.add(hinge); TH.flats.push({ hinge, tree: true, i: 3 + sd });
  });
  // k: 0 standing … 1 laid flat on the floor (blank side up), staggered front to back
  TH.setFlats = (k, t = 0) => { TH.flats.forEach((f, n) => { const kk = clamp(k * 1.6 - (TH.flats.length - 1 - n) * 0.12); f.hinge.rotation.x = -(Math.PI / 2 - 0.02) * (1 - Math.pow(1 - kk, 2)) - (kk > 0 && kk < 1 ? 0 : 0); f.hinge.visible = kk < 0.999; }); TH.skyBD.visible = k < 0.5; void t; };
  // ----- the scroll (battle canvas): assigned by the battle module -----
  TH.scrollAnchor = new THREE.Group(); TH.scrollAnchor.position.set(0, S.top - 0.1, -S.depth + 0.5); g.add(TH.scrollAnchor);
  // ----- roof and marquee -----
  // hipped roof of big paper tiles (it can be blown open: see burstTiles)
  { const a = S.w / 2 + 3.4, b = S.depth / 2 + 2.0, y0 = S.top + 1.9, y1 = S.top + 5.6, rl = a - b * 0.9;
    const roof = tileRoof([[[-a, y0, b], [a, y0, b], [rl, y1, 0], [-rl, y1, 0]], [[a, y0, b], [a, y0, -b], [rl, y1, 0], [rl, y1, 0]], [[a, y0, -b], [-a, y0, -b], [-rl, y1, 0], [rl, y1, 0]], [[-a, y0, -b], [-a, y0, b], [-rl, y1, 0], [-rl, y1, 0]]], { color: '#2a9a94', size: 1.5, seed: 31, centre: [0, S.top + 2.5, 0] });
    roof.position.set(0, 0, -S.depth / 2 + 0.2); g.add(roof); TH.roof = roof; TH.roofZ = -S.depth / 2 + 0.2; }
  const mqM = paper({ map: tex(marqueeTex('LANTERN FESTIVAL'), { wrap: false }), gloss: 0.5 });
  const mq = slab(11.5, 2.15, 0.16, { face: mqM, back: timberM, edge: timberM }); mq.position.set(0, S.top + 3.6, 1.05); mq.rotation.x = -0.08; g.add(mq);
  for (const sx of [-1, 1]) { const st = slab(0.2, 1.4, 0.2, { face: dark, edge: dark }); st.position.set(sx * 4.6, S.top + 2.5, 0.9); g.add(st); }
  // outer brick shoulders
  for (const sx of [-1, 1]) { const sh = slab(2.2, S.top + 1.6, 0.3, { face: brickM, edge: em, uvScale: 3.2 }); sh.position.set(sx * (S.x1 + 2.9), (S.top + 1.6) / 2, -0.2); g.add(sh); }
  shadows(g);
  mc.castShadow = false;
  TH.setCurtain(0); TH.setFlats(0);
  void r; void smooth; void spring; void stripes; void tone; void polyShape; void roundRectShape;
  return TH;
}
