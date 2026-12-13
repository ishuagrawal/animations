// Papercraft construction kit: every object in the world is cut card with real thickness, a pale
// cut edge, printed faces and a faint laminate sheen.
import * as THREE from 'three';
import { rng, lerp, TAU } from '../core.js';
import { inkPatch } from '../gl/ink.js';
import { tex, paperNormal, card, C, css, cv } from './tex.js';

let NORMAL = null;
const normalTex = () => (NORMAL ||= (() => { const t = tex(paperNormal(), { srgb: false }); return t; })());
const matCache = new Map();

// Printed card material. `gloss` 0 = matte craft paper … 1 = laminated/glossy.
export function paper({ map = null, color = '#ffffff', gloss = 0.35, env = 1, nrep = 3, nscale = 0.22, side = THREE.FrontSide, ink = true, alpha = false, emissive = null, emissiveMap = null, emissiveIntensity = 1, key = null, flat = false } = {}) {
  if (key && matCache.has(key)) return matCache.get(key);
  const n = normalTex().clone(); n.needsUpdate = true; n.repeat.set(nrep, nrep);
  const m = new THREE.MeshStandardMaterial({
    map, color: new THREE.Color(color), roughness: lerp(0.82, 0.3, gloss), metalness: 0, envMapIntensity: env,
    normalMap: n, normalScale: new THREE.Vector2(nscale, nscale), side, flatShading: flat,
  });
  if (alpha) { m.alphaTest = 0.5; m.alphaToCoverage = true; }
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emissiveIntensity; }
  if (emissiveMap) { m.emissiveMap = emissiveMap; m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = emissiveIntensity; }
  inkPatch(m, { ink });
  if (key) matCache.set(key, m);
  return m;
}
// The pale core you see on a cut edge.
export const edgeMat = (color = '#f6efdd', ink = true) => paper({ color, gloss: 0.1, nscale: 0.1, key: 'edge:' + color + ink, ink });
// Solid colour card with a soft painted gradient.
export const solid = (color, opts = {}) => paper({ map: tex(card({ base: color, ...opts.card })), key: opts.key ?? null, ...opts });

export function shadows(o, cast = true, receive = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; } }); return o; }

// ---------- geometry ----------

// A rectangular card standing in XY (centre at origin), thickness along Z. Faces take `face`
// (front +Z) / `back`; the four cut edges take `edge`. uvScale: metres per texture repeat, or null to fit 0..1.
export function slab(w, h, t, { face, back = null, edge = null, uvScale = null, uvOff = [0, 0] } = {}) {
  const g = new THREE.BoxGeometry(w, h, t);
  if (uvScale) {
    const uv = g.attributes.uv, pos = g.attributes.position, nor = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(nor.getZ(i)) > 0.5) uv.setXY(i, (pos.getX(i) * Math.sign(nor.getZ(i)) + w / 2) / uvScale + uvOff[0], (pos.getY(i) + h / 2) / uvScale + uvOff[1]);
    }
  }
  const e = edge || edgeMat();
  return new THREE.Mesh(g, [e, e, e, e, face, back || face]);
}

// Extruded outline (THREE.Shape in XY, metres) → card of thickness t centred on Z. Face UVs are
// fitted to the shape's bounding box (fit = true) or left in metres / uvScale.
export function cut(shape, t, { face, edge = null, fit = true, uvScale = 1, curve = 10 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: curve });
  g.translate(0, 0, -t / 2);
  g.computeBoundingBox();
  const b = g.boundingBox, uv = g.attributes.uv, pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(nor.getZ(i)) > 0.5) {
      const u = fit ? (pos.getX(i) - b.min.x) / (b.max.x - b.min.x) : pos.getX(i) / uvScale;
      const v = fit ? (pos.getY(i) - b.min.y) / (b.max.y - b.min.y) : pos.getY(i) / uvScale;
      uv.setXY(i, nor.getZ(i) > 0 ? u : (fit ? 1 - u : -u), v);
    }
  }
  return new THREE.Mesh(g, [face, edge || edgeMat()]);
}

// ---------- outline helpers (all return THREE.Shape, origin bottom-centre unless noted) ----------
export function rectShape(w, h, { wob = 0, seed = 1, y0 = 0 } = {}) {
  const r = rng(seed), j = () => (r() - 0.5) * 2 * wob, s = new THREE.Shape();
  s.moveTo(-w / 2 + j(), y0 + j()); s.lineTo(w / 2 + j(), y0 + j()); s.lineTo(w / 2 + j(), y0 + h + j()); s.lineTo(-w / 2 + j(), y0 + h + j()); s.closePath();
  return s;
}
export function archShape(w, h, round = 1) {
  const s = new THREE.Shape(), r = (w / 2) * round;
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - r);
  s.absellipse(0, h - r, w / 2, r, 0, Math.PI, false); s.lineTo(-w / 2, 0);
  return s;
}
export function roundRectShape(w, h, r, y0 = 0) {
  const s = new THREE.Shape(), x0 = -w / 2;
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + h - r);
  s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h); s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
// polygon from points [[x,y],...]
export function polyShape(pts) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }
// Scalloped blob (bushes, clouds, tree crowns): lobes around an ellipse, flat-ish bottom if `flat`.
export function lobeShape(w, h, { lobes = 7, depth = 0.22, seed = 1, flat = 0.0, jitter = 0.25 } = {}) {
  const r = rng(seed), s = new THREE.Shape(), pts = [];
  const a0 = flat ? -0.12 * Math.PI : 0, a1 = flat ? 1.12 * Math.PI : TAU;
  for (let i = 0; i <= lobes; i++) { const a = lerp(a0, a1, i / lobes) + (i > 0 && i < lobes ? (r() - 0.5) * jitter * (a1 - a0) / lobes : 0); pts.push([Math.cos(a) * w / 2, (flat ? 0 : h / 2) + Math.sin(a) * (flat ? h : h / 2)]); }
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const cx0 = flat ? 0 : 0, cy0 = flat ? h * 0.3 : h / 2, dx = mx - cx0, dy = my - cy0, l = Math.hypot(dx, dy) || 1, k = depth * Math.hypot(x1 - x0, y1 - y0) * (1.3 + r() * 0.5);
    s.quadraticCurveTo(mx + dx / l * k * 2, my + dy / l * k * 2, x1, y1);
  }
  if (flat) s.lineTo(pts[0][0], pts[0][1]);
  return s;
}

// ---------- small conveniences ----------
export const group = (...kids) => { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; };
export function place(o, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); if (s !== 1) o.scale.setScalar(s); return o; }
export { C, css, cv };
