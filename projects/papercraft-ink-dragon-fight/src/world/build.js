// Buildings and greenery, built from cut card. Houses are tall harbour houses: painted fronts (plaster, timber
// frame, lit windows) on card walls, steep roofs of overlapping fish-scale paper tiles, shutters, flower boxes,
// awnings and swinging signs as separate cards. Greenery: vines of leaf cards, scalloped bushes, tufts, card trees.
import * as THREE from 'three';
import { rng, lerp, clamp, hash, TAU } from '../core.js';
import { tex, brick, tile, facade, wood, card, stripes, C, shade, tone, css } from '../kit/tex.js';
import { doorTex, signTex, leafTex, crownTex, tuftTex, cloudTex } from '../kit/decals.js';
import { paper, edgeMat, solid, slab, cut, archShape, roundRectShape, polyShape, lobeShape, rectShape, group, place, shadows } from '../kit/paper.js';

// ---------- shared, cached materials ----------
const M = new Map();
const memo = (k, f) => (M.has(k) ? M.get(k) : (M.set(k, f()), M.get(k)));

// stonework palettes (quay, tower, gate, arcade, stage shoulders)
export const WALLS = {
  cream: { base: '#e6dcc6', line: '#9c8a6c', hi: '#f6efdf', lo: '#d2c3a2' },
  peach: { base: '#ecc3a4', line: '#a9744e', hi: '#f8dcc4', lo: '#dba882' },
  white: { base: '#e9edee', line: '#93a0ab', hi: '#ffffff', lo: '#d0d8de' },
  ochre: { base: '#dba462', line: '#8f5d2a', hi: '#eec48c', lo: '#c48a48' },
  rose: { base: '#e8b3ae', line: '#a86d6a', hi: '#f6d2cc', lo: '#d89a96' },
  sky: { base: '#bcdbe6', line: '#6f9db3', hi: '#def0f5', lo: '#a2c8d8' },
};
export const ROOFS = { indigo: '#34508f', teal: '#2a9a94', terra: '#d7643c', plum: '#8a58aa', mustard: '#dfa233', moss: '#5c9a48' };
export const LIT = [];         // house-front materials whose windows glow after dark (the town sets emissiveIntensity)
const woodMat = (base = '#9a5e30', k = 'w') => memo('wood:' + base + k, () => paper({ map: tex(wood({ base, planks: 4, seed: 13 })), gloss: 0.35, nrep: 2 }));

// ---------- tiled roofs ----------
// Fish-scale paper tiles laid in overlapping, staggered rows over flat faces. faces: [[A, B, C, D], …] with A→B the
// eave (left to right seen from outside) and D→C the ridge above it (D above A). One InstancedMesh per roof;
// userData.base keeps every tile's rest transform so a roof can be blown apart and fly home again.
const tileGeo = memo('tileGeo', () => {
  const s = new THREE.Shape(); s.moveTo(-0.5, 1); s.lineTo(-0.5, 0.5); s.absarc(0, 0.5, 0.5, Math.PI, TAU, false); s.lineTo(0.5, 1); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 7 });
  const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) if (Math.abs(n.getZ(i)) > 0.5) uv.setXY(i, p.getX(i) + 0.5, p.getY(i));
  return g;
});
export function tileRoof(faces, { color = ROOFS.indigo, size = 1, seed = 1, centre = [0, 0, 0] } = {}) {
  const r = rng(seed * 53 + 11), g = new THREE.Group(), tw = 0.54 * size, expo = 0.4 * size, len = expo * 2.0, thick = 0.035;
  const V = a => new THREE.Vector3(a[0], a[1], a[2]), items = [], core = [], cidx = [], cen = V(centre);
  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), up = new THREE.Vector3(), n = new THREE.Vector3(), P = new THREE.Vector3(), pb = new THREE.Vector3(), pt = new THREE.Vector3();
  for (const f of faces) {
    const [A, B, Cc, D] = f.map(V), mid = A.clone().add(B).add(Cc).add(D).multiplyScalar(0.25);
    n.crossVectors(B.clone().sub(A), D.clone().sub(A)); if (n.lengthSq() < 1e-8) n.crossVectors(B.clone().sub(A), Cc.clone().sub(A)); n.normalize(); if (n.dot(mid.clone().sub(cen)) < 0) n.negate();
    const Ls = D.clone().add(Cc).multiplyScalar(0.5).distanceTo(A.clone().add(B).multiplyScalar(0.5)), nr = Math.max(2, Math.round(Ls / expo));
    const b0 = core.length / 3; for (const q of [A, B, Cc, D]) core.push(q.x - n.x * 0.05, q.y - n.y * 0.05, q.z - n.z * 0.05); cidx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
    X.subVectors(B, A).normalize(); up.subVectors(D, A).add(Cc.clone().sub(B)).normalize(); up.addScaledVector(X, -up.dot(X)).normalize();
    for (let k = 0; k < nr; k++) {
      const v = k / nr; pA.lerpVectors(A, D, v); pB.lerpVectors(B, Cc, v);
      const wid = pA.distanceTo(pB); if (wid < tw * 0.35) continue;
      const cnt = Math.max(1, Math.round(wid / tw)), tw2 = wid / cnt, stag = (k % 2) * 0.5, lenK = Math.min(len, (1 - v) * Ls + 0.1);
      for (let i = -1; i < cnt; i++) {
        const u = (i + 0.5 + stag) / cnt; if (u < -0.01 || u > 1.01) continue;
        P.lerpVectors(pA, pB, clamp(u));
        pb.copy(P).addScaledVector(n, 0.05 + r() * 0.03); pt.copy(P).addScaledVector(up, lenK * (0.97 + r() * 0.08)).addScaledVector(n, 0.012);
        Y.subVectors(pt, pb); const Xv = X.clone().addScaledVector(up, (r() - 0.5) * 0.07).normalize().multiplyScalar(tw2 * 1.12); Z.crossVectors(Xv, Y).normalize(); if (Z.dot(n) < 0) { Xv.negate(); Z.negate(); } Z.multiplyScalar(thick);
        const m = new THREE.Matrix4().makeBasis(Xv, Y.clone(), Z); m.setPosition(pb);
        const sv = 0.84 + r() * 0.3, hs = (r() - 0.5) * 0.1; items.push([m, new THREE.Color(sv * (1 + hs), sv, sv * (1 - hs))]);
      }
    }
  }
  const coreG = new THREE.BufferGeometry(); coreG.setAttribute('position', new THREE.Float32BufferAttribute(core, 3)); coreG.setIndex(cidx); coreG.computeVertexNormals();
  const coreM = memo('roofcore:' + color, () => paper({ color: css(shade(color, -0.45)), gloss: 0.1, side: THREE.DoubleSide })); g.add(new THREE.Mesh(coreG, coreM));
  const face = memo('tile:' + color, () => paper({ map: tex(tile({ base: color, seed: 5 }), { wrap: false }), gloss: 0.62, nrep: 1 })), edge = memo('tileedge:' + color, () => paper({ color: css(shade(color, 0.4)), gloss: 0.2 }));
  const im = new THREE.InstancedMesh(tileGeo, [face, edge], items.length);
  const base = items.map(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c); const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); m.decompose(p, q, sc); return { p, q, s: sc }; });
  im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im);
  g.userData.tiles = im; g.userData.base = base;
  return g;
}
// Blow a roof's tiles off: e = seconds since the burst at `origin` (in the roof's local space); back 0→1 flies them home.
const _bm = new THREE.Matrix4(), _bp = new THREE.Vector3(), _bq = new THREE.Quaternion(), _ba = new THREE.Vector3(), _bq2 = new THREE.Quaternion();
export function burstTiles(roof, e, origin, { radius = 8, back = 0, power = 1, front = 0.2 } = {}) {
  const im = roof.userData.tiles, base = roof.userData.base, home = e <= 0 || back >= 1;
  if (home && roof.userData.atHome) return; roof.userData.atHome = home;
  const kb = back <= 0 ? 0 : back * back * (3 - 2 * back);
  for (let i = 0; i < base.length; i++) {
    const b = base[i]; _bp.copy(b.p); _bq.copy(b.q);
    if (!home) {
      const dx = b.p.x - origin[0], dy = b.p.y - origin[1], dz = b.p.z - origin[2], d = Math.hypot(dx, dy, dz);
      if (d < radius) {
        const te = Math.max(0, e - d * 0.035), h1 = hash(i * 7 + 1), h2 = hash(i * 13 + 5), f = (1 - d / radius * 0.55) * power, sp = (5 + h1 * 7) * f, inv = 1 / (d + 0.4);
        _bp.x += dx * inv * sp * te + (h2 - 0.5) * 2 * te; _bp.z += (dz > 0 ? front : 1) * dz * inv * sp * te + (h1 - 0.7) * 2 * te;      // little is thrown toward the house (+z) _bp.y += (6 + h2 * 9) * f * te - 6.5 * te * te + Math.sin(te * (2 + h1 * 3) + i) * 0.4 * Math.min(1, te);
        _ba.set(h1 - 0.5, h2 - 0.5, hash(i * 3) - 0.5).normalize(); _bq2.setFromAxisAngle(_ba, te * (3 + h1 * 7)); _bq.premultiply(_bq2);
        if (kb > 0) { _bp.lerp(b.p, kb); _bq.slerp(b.q, kb); }
      }
    }
    _bm.compose(_bp, _bq, b.s); im.setMatrixAt(i, _bm);
  }
  im.instanceMatrix.needsUpdate = true;
}

// ---------- house ----------
const SHUT = ['#2f9d95', '#d7643c', '#5c9a48', '#34508f', '#b9433a', '#8a58aa'];
export function house(o = {}) {
  const { w = 6, d = 5, h = 4.4, roofH = 2.8, gable = 'side', wall = '#f4e7c5', timber = '#6b4630', roof = 'indigo', seed = 1, door = { x: 0.9 }, shop = null, sign = null, chimney = true, flowers = true } = o;
  const r = rng(seed * 97 + 5), g = new THREE.Group(), th = 0.12, floors = h > 3.4 ? 2 : 1, top = h + roofH, ov = 0.55, em = edgeMat(css(shade(wall, 0.35)));
  const sways = g.userData.sways = [];
  // windows of the front
  const dx = door ? door.x : 99, y2 = h / 2 + 0.55, wins = [];
  if (floors === 2) { const n = w > 6.4 ? 3 : 2; for (let i = 0; i < n; i++) wins.push({ x: (i - (n - 1) / 2) * (w * 0.62 / (n - 1 || 1)), y: y2, w: 0.82, h: 1.05, arch: 0.5 }); }
  if (shop) wins.push({ x: -Math.sign(dx || 1) * w * 0.2, y: 0.95, w: Math.min(2.0, w * 0.34), h: 1.25 }); else wins.push({ x: -Math.sign(dx || 1) * w * 0.24, y: 1.0, w: 0.9, h: 1.1, arch: 0.5 });
  const frontGable = gable === 'front' ? roofH : 0;
  if (frontGable) wins.push({ x: 0, y: h + roofH * 0.26, w: 0.8, h: 0.8, round: true });
  const mk = (ww, hh, gab, win, sd) => { const f = facade({ w: ww, h: hh, gable: gab, wall, timber, wins: win, floors, seed: sd, ppm: 120 }); const m = paper({ map: tex(f.albedo, { wrap: false }), emissiveMap: tex(f.glow, { wrap: false }), emissiveIntensity: 0, gloss: 0.22, nrep: 2 }); LIT.push(m); return m; };
  const wallCard = (ww, hh, gab, mat) => (gab ? cut(polyShape([[-ww / 2, 0], [ww / 2, 0], [ww / 2, hh], [0, hh + gab], [-ww / 2, hh]]), th, { face: mat, edge: em }) : (() => { const sl = slab(ww, hh, th, { face: mat, back: mat, edge: em }); sl.geometry.translate(0, hh / 2, 0); return sl; })());
  const sideGable = gable === 'side' ? roofH : 0;
  const front = wallCard(w, h, frontGable, mk(w, h, frontGable, wins, seed * 7 + 1)); front.position.z = d / 2 - th / 2; g.add(front);
  const back = wallCard(w, h, frontGable, mk(w, h, frontGable, [{ x: w * 0.2, y: y2 > h - 1.2 ? 1.0 : y2, w: 0.8, h: 1.0, arch: 0.5 }], seed * 7 + 2)); back.position.z = -d / 2 + th / 2; back.rotation.y = Math.PI; g.add(back);
  for (const sx of [-1, 1]) { const sd = wallCard(d - th, h, sideGable, mk(d, h, sideGable, [{ x: 0, y: floors === 2 ? y2 : 1.0, w: 0.8, h: 1.0, arch: 0.5 }].concat(sideGable ? [{ x: 0, y: h + roofH * 0.3, w: 0.7, h: 0.7, round: true }] : []), seed * 7 + 3 + sx)); sd.position.x = sx * (w / 2 - th / 2); sd.rotation.y = sx * Math.PI / 2; g.add(sd); }
  // roof
  const e = h - 0.35, faces = gable === 'side'
    ? [[[-w / 2 - ov, e, d / 2 + ov], [w / 2 + ov, e, d / 2 + ov], [w / 2 + ov, top, 0], [-w / 2 - ov, top, 0]], [[w / 2 + ov, e, -d / 2 - ov], [-w / 2 - ov, e, -d / 2 - ov], [-w / 2 - ov, top, 0], [w / 2 + ov, top, 0]]]
    : [[[w / 2 + ov, e, d / 2 + ov], [w / 2 + ov, e, -d / 2 - ov], [0, top, -d / 2 - ov], [0, top, d / 2 + ov]], [[-w / 2 - ov, e, -d / 2 - ov], [-w / 2 - ov, e, d / 2 + ov], [0, top, d / 2 + ov], [0, top, -d / 2 - ov]]];
  const rf = tileRoof(faces, { color: ROOFS[roof], seed: seed + 3, centre: [0, h * 0.6, 0] }); g.add(rf); g.userData.roof = rf;
  const capM = memo('cap:' + roof, () => paper({ color: css(shade(ROOFS[roof], 0.28)), gloss: 0.5 }));
  const cap = new THREE.Mesh(new THREE.BoxGeometry(gable === 'side' ? w + ov * 2 + 0.1 : 0.34, 0.14, gable === 'side' ? 0.34 : d + ov * 2 + 0.1), capM); cap.position.y = top + 0.06; g.add(cap);
  if (chimney) { const cm = memo('chim', () => paper({ map: tex(brick({ ...WALLS.rose, rows: 5, cols: 2, seed: 4 })), gloss: 0.25 })); const c = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.7, 0.62), cm); c.position.set(gable === 'side' ? w * 0.26 : w * 0.2, top - 0.5, gable === 'side' ? -d * 0.2 : -d * 0.22); g.add(c); const lip = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), capM); lip.position.set(c.position.x, top + 0.38, c.position.z); g.add(lip); }
  // cards on the front
  const zf = d / 2 + 0.01, onFront = (x, y, obj, out = 0.05) => { obj.position.set(x, y, zf + out); g.add(obj); return obj; };
  g.userData.front = onFront; g.userData.size = { w, d, h, top };
  const tm = memo('trim', () => solid('#fbf3dc', { gloss: 0.3 }));
  if (door) {
    const dw = 1.1, dh = 2.05, dm = memo('door:' + (door.color || 'a'), () => paper({ map: tex(doorTex({ base: door.color || '#8a4f2a' }), { wrap: false }), gloss: 0.4 }));
    onFront(dx, 0, cut(archShape(dw + 0.3, dh + 0.16), 0.07, { face: memo('tim:' + timber, () => paper({ color: timber, gloss: 0.3 })) }), 0.02);
    onFront(dx, 0, cut(archShape(dw, dh), 0.06, { face: dm, edge: edgeMat('#5b3219') }), 0.08);
    const st = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.7, 0.16, 0.6), tm); onFront(dx, 0.08, st, 0.3);
  }
  const acc = SHUT[seed % SHUT.length], sm = memo('shut:' + acc, () => paper({ map: tex(card({ base: acc, streak: 6, seed: 3 })), gloss: 0.4, side: THREE.DoubleSide }));
  wins.forEach((wn, i) => {
    if (wn.round || wn.w > 1.2) return;
    for (const sx of [-1, 1]) { const sh = slab(0.36, wn.h, 0.035, { face: sm, back: sm, edge: em }), piv = new THREE.Group(); sh.position.x = sx * 0.18; piv.add(sh); piv.rotation.y = -sx * (0.5 + r() * 0.35); onFront(wn.x + sx * (wn.w / 2 + 0.06), wn.y + wn.h / 2, piv, 0.03); }
    if (flowers && wn.y > 2 && i % 2 === 0) {
      const bx = slab(wn.w + 0.25, 0.22, 0.24, { face: woodMat('#9a6238', 'box'), edge: woodMat('#9a6238', 'box'), uvScale: 1 }); onFront(wn.x, wn.y - 0.16, bx, 0.13);
      for (let k = 0; k < 4; k++) { const lf = cut(lobeShape(0.34, 0.26, { lobes: 4, flat: 1, seed: seed * 9 + k, depth: 0.25 }), 0.03, { face: memo('boxleaf', () => paper({ map: tex(crownTex({ base: '#4ec165', seed: 3, dots: 20 }), { wrap: false }), gloss: 0.4 })) }); onFront(wn.x + (k - 1.5) * 0.24, wn.y - 0.06, lf, 0.16 + (k % 2) * 0.05); const fl = flower(['#ff9fc4', '#fff1a8', '#ff7a5c'][(seed + k) % 3], 0.11); onFront(wn.x + (k - 1.5) * 0.24 + 0.04, wn.y + 0.14, fl, 0.24); }
    }
  });
  if (shop) {
    const am = memo('awn:' + shop.color, () => paper({ map: tex(stripes({ a: '#fff8ea', b: shop.color, n: 7 })), gloss: 0.45, side: THREE.DoubleSide }));
    const sw = wins[wins.length - (frontGable ? 2 : 1)], aw = slab(sw.w + 0.7, 0.04, 1.25, { face: am, back: am, edge: am }); aw.rotation.x = 0.42; onFront(sw.x, sw.y + sw.h + 0.42, aw, 0.6);
  }
  if (sign) {
    const sgm = memo('sign:' + sign.icon, () => paper({ map: tex(signTex({ icon: sign.icon, bg: sign.bg || '#f6e3b0', frame: sign.frame || '#6b4630' }), { wrap: false }), gloss: 0.5 }));
    const arm = slab(0.9, 0.07, 0.07, { face: woodMat('#6b4630', 'arm'), edge: woodMat('#6b4630', 'arm') }); onFront(sign.x ?? dx + 1.0, sign.y ?? 2.9, arm, 0.45); arm.rotation.y = Math.PI / 2;
    const piv = new THREE.Group(), bd = slab(0.74, 0.74, 0.05, { face: sgm, back: sgm }); bd.position.y = -0.45; bd.rotation.y = Math.PI / 2; piv.add(bd); onFront(sign.x ?? dx + 1.0, (sign.y ?? 2.9) - 0.02, piv, 0.75); sways.push({ o: piv, axis: 'x', amp: 0.16, f: 0.9 + r() * 0.4, ph: r() * 6 });
  }
  return shadows(g);
}

// ---------- greenery ----------
const leafGeo = memo('leafGeo', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.2, 0.06, 0.2, 0.3, 0, 0.44); s.bezierCurveTo(-0.2, 0.3, -0.2, 0.06, 0, 0); const g = new THREE.ShapeGeometry(s, 5); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 0.4 + 0.5, p.getY(i) / 0.44); return g; });
// A sheet of overlapping leaf cards on a wall (local XY plane, facing +Z).
export function vine({ w = 1.6, h = 2.6, n = 46, seed = 1, base = '#52c24f', size = 1 } = {}) {
  const r = rng(seed * 31 + 7), mat = memo('leaf:' + base, () => paper({ map: tex(leafTex({ base }), { wrap: false }), side: THREE.DoubleSide, gloss: 0.55, nrep: 1 }));
  const im = new THREE.InstancedMesh(leafGeo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = r(), v = Math.pow(r(), 0.8), x = (u - 0.5) * w * (1 - v * 0.35), y = v * h, s = size * (0.75 + r() * 0.7);
    e.set((r() - 0.5) * 0.7 - 0.25, (r() - 0.5) * 0.8, (r() - 0.5) * 2.4 + Math.PI); q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, y, 0.04 + r() * 0.16), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, m);
    const k = 0.5 + Math.pow(r(), 0.7) * 0.6; c.setRGB(k * (0.85 + r() * 0.25), k, k * (0.8 + r() * 0.25)); im.setColorAt(i, c);
  }
  im.castShadow = true; im.receiveShadow = true;
  return im;
}
// Scalloped bush made of a few stacked crown cards (+ optional flowers).
export function bush({ w = 2, h = 1.3, seed = 1, base = '#4ec165', flowers = 0, flowerCol = '#ff9fc4', layers = 3 } = {}) {
  const r = rng(seed * 17 + 3), g = new THREE.Group();
  for (let i = 0; i < layers; i++) {
    const k = i / Math.max(1, layers - 1), col = css(shade(tone(base, { h: (r() - 0.5) * 0.03 }), lerp(-0.18, 0.1, k)));
    const mat = memo('crown:' + col, () => paper({ map: tex(crownTex({ base: col, seed: 4 + i }), { wrap: false }), gloss: 0.4, nrep: 2 }));
    const c = cut(lobeShape(w * lerp(1, 0.7, k), h * lerp(1, 0.72, k), { lobes: 6 + Math.round(r() * 2), flat: 1, seed: seed * 5 + i, depth: 0.2 }), 0.05, { face: mat, edge: edgeMat('#bfe6b4') });
    place(c, (r() - 0.5) * w * 0.25, 0, i * 0.13 - 0.1, (r() - 0.5) * 0.3); g.add(c);
  }
  for (let i = 0; i < flowers; i++) { const f = flower(flowerCol, 0.2 + r() * 0.08); place(f, (r() - 0.5) * w * 0.7, 0.25 + r() * h * 0.6, 0.36, (r() - 0.5) * 0.6, 0, r() * 3); g.add(f); }
  return shadows(g);
}
export function flower(color = '#ff9fc4', s = 0.22) {
  const sh = new THREE.Shape(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; sh.absellipse(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42, s * 0.5, s * 0.34, 0, TAU, false, a); }
  const f = new THREE.Mesh(new THREE.ShapeGeometry(sh, 6), memo('fl:' + color, () => paper({ color, gloss: 0.4, side: THREE.DoubleSide })));
  const cn = new THREE.Mesh(new THREE.CircleGeometry(s * 0.2, 10), memo('flc', () => paper({ color: '#fff3a8', gloss: 0.4 }))); cn.position.z = 0.01; f.add(cn);
  return f;
}
// Spiky grass tuft: two crossed cards.
export function tuft({ s = 0.6, seed = 1, base = '#52c842' } = {}) {
  const r = rng(seed * 13 + 1), g = new THREE.Group(), mat = memo('tuft:' + base, () => paper({ map: tex(tuftTex({ base }), { wrap: false }), gloss: 0.5, side: THREE.DoubleSide, nrep: 1 }));
  for (let k = 0; k < 2; k++) {
    const pts = [[-0.5, 0]], n = 5; for (let i = 0; i < n; i++) { const x0 = -0.5 + i / n, x1 = -0.5 + (i + 1) / n, tipX = (x0 + x1) / 2 + (r() - 0.5) * 0.18 + (i - (n - 1) / 2) * 0.09, tipY = 0.55 + r() * 0.5 - Math.abs(i - (n - 1) / 2) * 0.08; pts.push([tipX, tipY], [x1, i === n - 1 ? 0 : 0.14 + r() * 0.08]); }
    const m = new THREE.Mesh(new THREE.ShapeGeometry(polyShape(pts)), mat); const uv = m.geometry.attributes.uv, p = m.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + 0.5, p.getY(i));
    m.scale.setScalar(s); m.rotation.y = k * 1.3 + (r() - 0.5) * 0.5; m.position.z = k * 0.03; g.add(m);
  }
  return shadows(g, true, true);
}
// Interlocking card tree: three crown cards through a trunk + two horizontal tiers, readable from any angle.
export function tree({ h = 5, w = 3.4, seed = 1, base = '#4cc063', trunk = '#8a5a34' } = {}) {
  const r = rng(seed * 23 + 9), g = new THREE.Group();
  const tm = memo('trunk:' + trunk, () => paper({ map: tex(wood({ base: trunk, planks: 2, seed: 3 })), gloss: 0.3, nrep: 1 }));
  for (let k = 0; k < 2; k++) { const t = slab(w * 0.14, h * 0.5, 0.06, { face: tm, edge: edgeMat('#c79a6e') }); place(t, 0, h * 0.25, 0, k * Math.PI / 2); g.add(t); }
  for (let k = 0; k < 3; k++) {
    const col = css(shade(tone(base, { h: (r() - 0.5) * 0.03 }), [-0.08, 0.04, -0.16][k]));
    const mat = memo('crown:' + col, () => paper({ map: tex(crownTex({ base: col, seed: 7 + k }), { wrap: false }), gloss: 0.4, nrep: 2 }));
    const c = cut(lobeShape(w * (0.95 + r() * 0.12), h * 0.62, { lobes: 7 + (k % 2), seed: seed * 3 + k, depth: 0.22 }), 0.06, { face: mat, edge: edgeMat('#bfe6b4') });
    place(c, 0, h * 0.36, 0, k * Math.PI / 3 + r() * 0.2); g.add(c);
  }
  for (let k = 0; k < 2; k++) {
    const col = css(shade(base, k ? 0.12 : -0.05));
    const mat = memo('crown:' + col, () => paper({ map: tex(crownTex({ base: col, seed: 11 + k }), { wrap: false }), gloss: 0.4, nrep: 2 }));
    const c = cut(lobeShape(w * (k ? 0.62 : 0.9), w * (k ? 0.62 : 0.9), { lobes: 8, seed: seed * 7 + k, depth: 0.2 }), 0.06, { face: mat, edge: edgeMat('#bfe6b4') });
    c.rotation.x = -Math.PI / 2; c.position.set(0, h * (k ? 0.82 : 0.56), w * (k ? 0.31 : 0.45)); g.add(c);
  }
  return shadows(g);
}
// Paper cloud: a white scalloped card (two layers).
export function cloud({ w = 8, h = 3, seed = 1, tint = '#bcd7f2' } = {}) {
  const mat = memo('cloud:' + tint, () => paper({ map: tex(cloudTex({ tint }), { wrap: false }), gloss: 0.15, ink: false, emissive: '#ffffff', emissiveIntensity: 0.25 }));
  const g = new THREE.Group();
  const c1 = cut(lobeShape(w, h, { lobes: 6, flat: 1, seed, depth: 0.26, jitter: 0.5 }), 0.12, { face: mat, edge: edgeMat('#ffffff', false) }); g.add(c1);
  const c2 = cut(lobeShape(w * 0.6, h * 0.7, { lobes: 4, flat: 1, seed: seed + 9, depth: 0.26 }), 0.12, { face: mat, edge: edgeMat('#ffffff', false) }); place(c2, w * 0.16, -h * 0.02, 0.3); g.add(c2);
  return g;
}
// Picket fence run along +X.
export function fence({ len = 4, h = 1.1, seed = 1, base = '#8a5a34' } = {}) {
  const r = rng(seed * 11 + 2), g = new THREE.Group(), wm = woodMat(base, 'f'), em = edgeMat('#c9a179');
  const n = Math.max(2, Math.round(len / 0.62));
  for (let i = 0; i < n; i++) {
    const ph = h * (0.9 + r() * 0.25), pw = 0.3 + r() * 0.06;
    const p = cut(polyShape([[-pw / 2, 0], [pw / 2, 0], [pw / 2, ph - 0.12], [0, ph], [-pw / 2, ph - 0.12]]), 0.06, { face: wm, edge: em, fit: false, uvScale: 1.2 });
    place(p, -len / 2 + (i + 0.5) * len / n, 0, 0, (r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.09); g.add(p);
  }
  for (const y of [0.35, 0.72]) { const rail = slab(len, 0.16, 0.05, { face: wm, edge: em, uvScale: 1.2 }); place(rail, 0, h * y, -0.06, 0, 0, (r() - 0.5) * 0.02); g.add(rail); }
  return shadows(g);
}
// Low kraft-card wall with a hand-cut wavy top.
export function kraftWall({ len = 5, h = 0.9, seed = 1, base = '#dba872' } = {}) {
  const r = rng(seed * 19 + 4), pts = [[-len / 2, 0], [len / 2, 0]], n = 9;
  for (let i = n; i >= 0; i--) pts.push([-len / 2 + (i / n) * len, h * (0.82 + r() * 0.3)]);
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); sh.lineTo(pts[1][0], pts[1][1]); sh.lineTo(pts[2][0], pts[2][1]);
  for (let i = 3; i < pts.length; i++) { const p = pts[i - 1], q = pts[i]; sh.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  sh.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); sh.closePath();
  const mat = memo('kraft:' + base, () => paper({ map: tex(card({ base, streak: 14, seed: 5 })), gloss: 0.2, nrep: 2 }));
  return shadows(cut(sh, 0.09, { face: mat, edge: edgeMat('#f1d3a6'), fit: false, uvScale: 3 }));
}
export { memo, woodMat };
void rectShape; void group; void roundRectShape; void lerp;
