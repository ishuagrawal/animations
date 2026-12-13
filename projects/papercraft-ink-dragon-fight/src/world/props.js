// Town dressing: lanterns and strings, barrels, crates, benches, boats, bollards, hills, sun disc, signposts.
import * as THREE from 'three';
import { rng, lerp, TAU } from '../core.js';
import { tex, wood, card, stripes, C, css, shade, tone, cv, grad, grain, mottle } from '../kit/tex.js';
import { hillTex } from '../kit/decals.js';
import { paper, edgeMat, solid, slab, cut, lobeShape, polyShape, roundRectShape, place, shadows } from '../kit/paper.js';
import { memo, woodMat } from './build.js';

// ---------- paper lantern ----------
// Ribbed paper globe with gold caps and a tassel. `uLit` (shared per colour) drives its glow.
const lanternU = new Map();
export function lanternUniform(col) { if (!lanternU.has(col)) lanternU.set(col, { value: 0 }); return lanternU.get(col); }
function lanternTex(col) {
  const x = cv(256, 256), B = C(col);
  x.fillStyle = grad(x, 0, 0, 0, 256, [[0, shade(B, 0.18)], [0.5, B], [1, shade(B, -0.22)]]); x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { x.fillStyle = css(shade(B, -0.3), 0.45); x.fillRect(i * 32 - 2, 0, 4, 256); x.fillStyle = css(shade(B, 0.35), 0.35); x.fillRect(i * 32 + 12, 0, 8, 256); }
  grain(x, 256, 256, { amt: 0.05 });
  return x;
}
const lanternGeo = memo('lanternGeo', () => { const g = new THREE.SphereGeometry(0.5, 16, 12); g.scale(1, 1.12, 1); return g; });
export function lantern({ color = '#ee3b24', s = 0.5, lit = true } = {}) {
  const key = color + (lit ? 'L' : 'N'), g = new THREE.Group();
  const m = memo('lantern:' + key, () => {
    const t = tex(lanternTex(color), { wrap: true });
    const mat = paper({ map: t, gloss: 0.55, ink: true, emissiveMap: t, emissiveIntensity: 0 });
    mat.userData.lit = lanternUniform(color);
    return mat;
  });
  const body = new THREE.Mesh(lanternGeo, m); body.scale.setScalar(s); g.add(body);
  const gold = memo('gold', () => paper({ color: '#f3c14b', gloss: 0.8, ink: true }));
  for (const y of [0.56, -0.56]) { const c = new THREE.Mesh(memo('capGeo', () => new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10)), gold); c.scale.setScalar(s); c.position.y = y * s; g.add(c); }
  const ts = new THREE.Mesh(memo('tasGeo', () => new THREE.BoxGeometry(0.05, 0.36, 0.02)), memo('tassel', () => paper({ color: '#f3c14b', gloss: 0.3 }))); ts.scale.setScalar(s); ts.position.y = -0.8 * s; g.add(ts);
  g.userData.mat = m;
  return shadows(g, true, false);
}
// A sagging string of lanterns between two points. Returns { group, lanterns:[{obj, p}] }.
export function lanternString(a, b, { n = 6, sag = 1.2, colors = ['#ee3b24', '#f6b93b', '#ee3b24', '#3fb6ad'], s = 0.5, seed = 1 } = {}) {
  const g = new THREE.Group(), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), pts = [], lanterns = [], r = rng(seed);
  const at = u => { const p = A.clone().lerp(B, u); p.y -= sag * 4 * u * (1 - u); return p; };
  for (let i = 0; i <= 24; i++) pts.push(at(i / 24));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.025, 5), memo('stringMat', () => paper({ color: '#5b4636', gloss: 0.2 }))); g.add(tube);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, p = at(u), l = lantern({ color: colors[i % colors.length], s: s * (0.92 + r() * 0.16) });
    l.position.copy(p); l.position.y -= 0.42 * s + 0.1; l.rotation.y = r() * TAU; g.add(l); lanterns.push({ obj: l, p: l.position.clone(), u, color: colors[i % colors.length] });
  }
  // little paper flags between lanterns
  const fm = c => memo('flag:' + c, () => paper({ color: c, gloss: 0.4, side: THREE.DoubleSide }));
  for (let i = 0; i < n * 2; i++) { const u = (i + 0.25) / (n * 2), p = at(u); if (i % 2) continue; const f = new THREE.Mesh(memo('flagGeo', () => new THREE.ShapeGeometry(polyShape([[-0.14, 0], [0.14, 0], [0, -0.3]]))), fm(['#fff3c9', '#8fd3e8', '#ffd0d9'][i % 3])); f.position.copy(p); f.position.y -= 0.03; f.rotation.y = Math.atan2(B.x - A.x, B.z - A.z) + Math.PI / 2; g.add(f); }
  return { group: g, lanterns };
}

// ---------- quay / market props ----------
export function barrel({ h = 1.0, r = 0.42 } = {}) {
  const m = memo('barrelMat', () => { const x = cv(512, 256), B = C('#b9772f'); for (let i = 0; i < 12; i++) { x.fillStyle = css(tone(B, { l: (i % 3 - 1) * 0.03 })); x.fillRect(i * 512 / 12, 0, 512 / 12 + 1, 256); x.fillStyle = css(shade(B, -0.4)); x.fillRect(i * 512 / 12 - 1.5, 0, 3, 256); } for (const y of [40, 200]) { x.fillStyle = '#3d3a44'; x.fillRect(0, y, 512, 22); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, y + 3, 512, 4); } grain(x, 512, 256, { amt: 0.05 }); return paper({ map: tex(x), gloss: 0.4 }); });
  const g = new THREE.CylinderGeometry(r * 0.86, r * 0.86, h, 12, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h, k = 1 + 0.16 * (1 - 4 * y * y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals();
  const b = new THREE.Mesh(g, m); b.position.y = h / 2; const o = new THREE.Group(); o.add(b);
  const top = new THREE.Mesh(new THREE.CircleGeometry(r * 0.84, 12), woodMat('#c98a45', 'bt')); top.rotation.x = -Math.PI / 2; top.position.y = h - 0.03; o.add(top);
  return shadows(o);
}
export function crate({ s = 0.9, base = '#c98a45' } = {}) {
  const m = memo('crate:' + base, () => { const x = cv(256, 256), B = C(base); x.fillStyle = css(B); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { x.fillStyle = css(tone(B, { l: (i % 2) * 0.04 - 0.02 })); x.fillRect(0, i * 64, 256, 64); x.fillStyle = css(shade(B, -0.4)); x.fillRect(0, i * 64 - 1.5, 256, 3); } x.strokeStyle = css(shade(B, -0.28)); x.lineWidth = 30; x.strokeRect(15, 15, 226, 226); x.beginPath(); x.moveTo(20, 20); x.lineTo(236, 236); x.stroke(); grain(x, 256, 256, { amt: 0.06 }); return paper({ map: tex(x), gloss: 0.3 }); });
  const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), m); b.position.y = s / 2; const o = new THREE.Group(); o.add(b); return shadows(o);
}
export function bench({ len = 2.4 } = {}) {
  const g = new THREE.Group(), wm = woodMat('#a8693a', 'bn'), em = edgeMat('#d9b48a');
  const seat = slab(len, 0.1, 0.5, { face: wm, edge: wm }); seat.position.y = 0.5; g.add(seat);
  for (const x of [-len / 2 + 0.25, len / 2 - 0.25]) { const l = slab(0.1, 0.5, 0.44, { face: wm, edge: em }); l.position.set(x, 0.25, 0); g.add(l); }
  return shadows(g);
}
export function bollard() {
  const g = new THREE.Group(), m = memo('bollard', () => paper({ color: '#3b4a7a', gloss: 0.6 }));
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 10), m); a.position.y = 0.3; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 10), m); b.position.y = 0.66; g.add(a, b);
  return shadows(g);
}
// Folded paper boat (the classic origami hull) with a little sail card.
export function paperBoat({ s = 1, color = '#ffffff', sail = '#ee3b24' } = {}) {
  const g = new THREE.Group(), m = memo('boat:' + color, () => paper({ color, gloss: 0.45, side: THREE.DoubleSide })), sm = memo('sail:' + sail, () => paper({ color: sail, gloss: 0.45, side: THREE.DoubleSide }));
  const hull = new THREE.BufferGeometry(); const L = 1.5, Wd = 0.5, H = 0.55;
  const v = [-L, H, 0, 0, 0, Wd, 0, 0, -Wd, L, H, 0, 0, H * 0.9, Wd * 0.75, 0, H * 0.9, -Wd * 0.75, 0, -0.02, 0];
  hull.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); hull.setIndex([0, 6, 4, 4, 6, 3, 0, 5, 6, 5, 3, 6, 0, 4, 1, 1, 4, 3, 0, 2, 5, 2, 3, 5]); hull.computeVertexNormals();
  const hm = new THREE.Mesh(hull, m); hm.material.flatShading = true; g.add(hm);
  const sl = new THREE.Mesh(new THREE.ShapeGeometry(polyShape([[0, 0.4], [0.75, 0.5], [0, 1.9]])), sm); g.add(sl);
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.6, 0.04), woodMat('#8a5a34', 'm')); mast.position.set(0, 1.1, 0); g.add(mast);
  g.scale.setScalar(s);
  return shadows(g);
}
// Market stall: striped awning on posts with a counter.
export function stall({ w = 3, color = '#3fb6ad', seed = 1 } = {}) {
  const g = new THREE.Group(), wm = woodMat('#a8693a', 'st'), em = edgeMat('#d9b48a');
  const am = memo('stallAwn:' + color, () => paper({ map: tex(stripes({ a: '#fff8ea', b: color, n: 8 })), gloss: 0.45, side: THREE.DoubleSide }));
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.6, 0.6]) { const p = slab(0.1, z < 0 ? 2.5 : 2.1, 0.1, { face: wm, edge: wm }); p.position.set(x, (z < 0 ? 2.5 : 2.1) / 2, z); g.add(p); }
  const aw = slab(w + 0.4, 0.05, 1.7, { face: am, edge: am }); aw.position.set(0, 2.32, 0); aw.rotation.x = 0.3; g.add(aw);
  const counter = slab(w, 0.9, 0.9, { face: wm, edge: em, uvScale: 2 }); counter.position.set(0, 0.45, 0.1); g.add(counter);
  const r = rng(seed), cols = ['#ee3b24', '#f6b93b', '#6cc55a', '#ff9fc4', '#5b8fe0'];
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), memo('fruit:' + cols[i], () => paper({ color: cols[i], gloss: 0.7 }))); f.position.set(-w / 2 + 0.4 + i * (w - 0.8) / 4, 1.02, 0.1 + (r() - 0.5) * 0.3); g.add(f); }
  return shadows(g);
}

// ---------- backdrop ----------
export function hill({ w = 40, h = 10, seed = 1, color = '#58b39a', lobes = 3, marks = 26 } = {}) {
  const m = memo('hill:' + color + seed, () => paper({ map: tex(hillTex({ base: color, seed, marks }), { wrap: false }), gloss: 0.08, ink: false, nscale: 0.1 }));
  return cut(lobeShape(w, h, { lobes, flat: 1, seed: seed * 3, depth: 0.1, jitter: 0.6 }), 0.2, { face: m, edge: edgeMat(css(shade(color, 0.45)), false) });
}
export function mountain({ w = 60, h = 26, seed = 1, color = '#8f9fd6', snow = '#f4f7ff' } = {}) {
  const r = rng(seed * 7), pts = [[-w / 2, 0]], n = 5;
  for (let i = 0; i < n; i++) { const x0 = -w / 2 + (i / n) * w, x1 = -w / 2 + ((i + 1) / n) * w, ph = h * (0.5 + r() * 0.5) * (1 - Math.abs(i - (n - 1) / 2) / n * 0.8); pts.push([(x0 + x1) / 2 + (r() - 0.5) * w / n * 0.4, ph], [x1, i === n - 1 ? 0 : ph * (0.3 + r() * 0.25)]); }
  const tx = memo('mtn:' + color + seed, () => { const x = cv(512, 512), B = C(color); x.fillStyle = grad(x, 0, 0, 0, 512, [[0, snow], [0.22, shade(B, 0.25)], [0.5, B], [1, shade(B, -0.12)]]); x.fillRect(0, 0, 512, 512); for (let i = 0; i < 40; i++) { x.strokeStyle = css(shade(B, r() < 0.5 ? 0.2 : -0.15), 0.3); x.lineWidth = 3 + r() * 6; x.beginPath(); const px = r() * 512, py = 120 + r() * 380; x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 80, py + 40 + r() * 80); x.stroke(); } mottle(x, 512, 512, { amt: 0.12, scale: 120, seed }); return paper({ map: tex(x, { wrap: false }), gloss: 0.05, ink: false, nscale: 0.1 }); });
  return cut(polyShape(pts), 0.2, { face: tx, edge: edgeMat(css(shade(color, 0.5)), false) });
}
// The sun is a paper prop: a gold disc with cut rays.
export function paperSun({ r = 9, color = '#ffd35a' } = {}) {
  const g = new THREE.Group(), sh = new THREE.Shape(), n = 16;
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, rr = i % 2 ? r * 1.0 : r * 1.38; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const ray = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb53d').multiplyScalar(1.15), fog: false })); ray.position.z = -0.3; g.add(ray);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5), fog: false })); g.add(disc);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(r * 0.78, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0a8').multiplyScalar(1.7), fog: false })); inner.position.z = 0.1; g.add(inner);
  g.userData.mats = [ray.material, disc.material, inner.material];
  return g;
}
void lerp; void card; void solid; void roundRectShape;

// ---------- painter's kit ----------
// Squat glazed pot of paint: the surface is a glossy disc of pure pigment, with drips down the lip.
export function paintPot({ color = '#ee3b24', s = 1 } = {}) {
  const g = new THREE.Group(), glaze = memo('potGlaze', () => paper({ color: '#f1e6cf', gloss: 0.85 })), band = memo('potBand', () => paper({ color: '#2f6fc0', gloss: 0.8 }));
  const pm = paper({ color, gloss: 1.0, env: 1.4, ink: false }); pm.roughness = 0.12;
  const body = new THREE.Mesh(memo('potGeo', () => { const pts = [[0, 0], [0.2, 0], [0.27, 0.08], [0.285, 0.2], [0.27, 0.29], [0.25, 0.32], [0.225, 0.32], [0.225, 0.26]].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(pts, 24); }), glaze); g.add(body);
  const b = new THREE.Mesh(memo('potBandGeo', () => new THREE.CylinderGeometry(0.272, 0.268, 0.05, 24, 1, true)), band); b.position.y = 0.18; g.add(b);
  const top = new THREE.Mesh(memo('potTopGeo', () => new THREE.CircleGeometry(0.227, 24)), pm); top.rotation.x = -Math.PI / 2; top.position.y = 0.285; g.add(top);
  for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(memo('dripGeo', () => { const sh = new THREE.Shape(); sh.moveTo(-0.025, 0); sh.lineTo(0.025, 0); sh.quadraticCurveTo(0.03, -0.1, 0, -0.13); sh.quadraticCurveTo(-0.03, -0.1, -0.025, 0); return new THREE.ShapeGeometry(sh, 6); }), pm); const a = i * 2.1 + 0.4; d.position.set(Math.sin(a) * 0.252, 0.32, Math.cos(a) * 0.252); d.rotation.y = a; d.scale.y = 0.7 + i * 0.3; g.add(d); }
  g.scale.setScalar(s); g.userData.paint = pm;
  return shadows(g);
}
// A brush as a cut-out prop: lacquered handle, gold ferrule, a leaf-shaped tuft loaded with colour.
// Local +Y runs from the grip toward the tuft tip. setColor(), setDroop() for the soaked state.
export function makeBrush({ len = 0.9, w = 0.07, tuft = 0.3 } = {}) {
  const g = new THREE.Group(), white = memo('cwhite', () => paper({ color: '#fffaf0', gloss: 0.2, ink: false, side: THREE.DoubleSide })), line = memo('cline', () => paper({ color: '#2a1512', gloss: 0.3, ink: false, side: THREE.DoubleSide }));
  const hM = paper({ color: '#7a2f22', gloss: 0.8, ink: false, side: THREE.DoubleSide }), fM = paper({ color: '#f3c14b', gloss: 0.9, ink: false, side: THREE.DoubleSide }), bM = paper({ color: '#efe2c4', gloss: 0.3, ink: false, side: THREE.DoubleSide }), tipM = paper({ color: '#ee3b24', gloss: 0.9, ink: false, side: THREE.DoubleSide, emissive: '#ee3b24', emissiveIntensity: 0.25 });
  const rect = (ww, hh, y0, m, z, e = 0) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(ww + e * 2, hh + e * 2), m); me.position.set(0, y0 + hh / 2, z); return me; };
  const B = w * 0.55, O = w * 0.26;
  g.add(rect(w, len, 0, white, 0, B), rect(w, len, 0, line, 0.003, O), rect(w, len, 0, hM, 0.006), rect(w * 1.25, len * 0.1, len, fM, 0.008));
  g.add(rect(w, len, 0, line, -0.003, O), rect(w, len, 0, hM, -0.006), rect(w * 1.25, len * 0.1, len, fM, -0.008));
  const tg = new THREE.Group(); tg.position.y = len * 1.08; g.add(tg);
  const leaf = e => { const sh = new THREE.Shape(), a = tuft * 0.36 + e; sh.moveTo(-w * 0.6 - e, -e); sh.bezierCurveTo(-a, tuft * 0.3, -a * 0.8, tuft * 0.7, 0, tuft + e * 1.5); sh.bezierCurveTo(a * 0.8, tuft * 0.7, a, tuft * 0.3, w * 0.6 + e, -e); sh.closePath(); return new THREE.ShapeGeometry(sh, 10); };
  const tipShape = () => { const sh = new THREE.Shape(), a = tuft * 0.36; sh.moveTo(-a * 0.86, tuft * 0.42); sh.bezierCurveTo(-a * 0.8, tuft * 0.7, -a * 0.4, tuft * 0.9, 0, tuft); sh.bezierCurveTo(a * 0.4, tuft * 0.9, a * 0.8, tuft * 0.7, a * 0.86, tuft * 0.42); sh.quadraticCurveTo(0, tuft * 0.3, -a * 0.86, tuft * 0.42); return new THREE.ShapeGeometry(sh, 10); };
  tg.add(new THREE.Mesh(leaf(B), white)); for (const s of [1, -1]) { const o = new THREE.Mesh(leaf(O), line); o.position.z = s * 0.003; const f = new THREE.Mesh(leaf(0), bM); f.position.z = s * 0.006; const tp = new THREE.Mesh(tipShape(), tipM); tp.position.z = s * 0.009; tg.add(o, f, tp); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; } });
  return { group: g, tuft: tg, len: len * 1.08 + tuft, setColor(c, glow = 0.25) { tipM.color.set(c); tipM.emissive.set(c); tipM.emissiveIntensity = glow; }, setSoak(k) { bM.color.set('#efe2c4').lerp(new THREE.Color('#0a0a0e'), k); tg.rotation.z = k * 0.9; tg.scale.set(1 + k * 0.1, 1 - k * 0.15, 1); }, tipM };
}
export function stool({ h = 0.5 } = {}) {
  const g = new THREE.Group(), wm = woodMat('#b9772f', 'stool'), em = edgeMat('#e3c193');
  const seat = slab(0.9, 0.08, 0.6, { face: wm, edge: wm }); seat.position.y = h; g.add(seat);
  for (const x of [-0.36, 0.36]) { const l = slab(0.08, h, 0.5, { face: wm, edge: em }); l.position.set(x, h / 2, 0); g.add(l); }
  return shadows(g);
}
// A rack of lanterns waiting to be hung: some still bare white paper, some already painted.
export function lanternRack({ n = 5, painted = 2 } = {}) {
  const g = new THREE.Group(), wm = woodMat('#8a5a34', 'pole');
  for (const x of [-1.3, 1.3]) { const p = slab(0.12, 1.9, 0.12, { face: wm, edge: wm }); p.position.set(x, 0.95, 0); g.add(p); }
  const bar = slab(2.8, 0.1, 0.1, { face: wm, edge: wm }); bar.position.y = 1.85; g.add(bar);
  const items = [];
  for (let i = 0; i < n; i++) { const l = lantern({ color: i < painted ? '#ee3b24' : '#fbf4e4', s: 0.46 }); l.position.set(-1.0 + i * 0.5, 1.42, 0); g.add(l); items.push(l); }
  g.userData.items = items;
  return shadows(g);
}
