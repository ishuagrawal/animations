// The townsfolk of Lantern Harbour are lantern folk: a ribbed paper lantern for a head (it glows after dark), a
// brass cap on top, a bell-shaped body. Same construction as Clawd (white die-cut backing, ink outline, flat colour),
// printed on both sides so they can flip, tumble and be flung like the cut-outs they are.
import * as THREE from 'three';
import { rng, clamp, lerp, TAU } from '../core.js';
import { paper } from '../kit/paper.js';

const WHITE = '#fffaf0', LINE = '#2a1512';
const PAL = [
  { body: '#2a9a94', head: '#ffe7b0', rib: '#e9b866' }, { body: '#e8745a', head: '#fff1cf', rib: '#e6c38a' }, { body: '#34508f', head: '#ffd9a8', rib: '#e9a86a' },
  { body: '#8a58aa', head: '#ffe9c2', rib: '#e6bd80' }, { body: '#5c9a48', head: '#ffdfd0', rib: '#eaa893' }, { body: '#dfa233', head: '#fff3d8', rib: '#e3c79a' },
  { body: '#d7643c', head: '#e9f7ea', rib: '#a9d6b3' }, { body: '#3f7fb8', head: '#ffe7b0', rib: '#e9b866' },
];

export const FOLK_GLOW = [];      // head materials; the film sets their emissiveIntensity at dusk
const mats = new Map();
const mat = c => (mats.has(c) ? mats.get(c) : (mats.set(c, paper({ color: c, gloss: 0.3, ink: false, side: THREE.DoubleSide, nrep: 2 })), mats.get(c)));
const B = 0.07, O = 0.032;

// ellipse / bell / triangle outlines, grown by `e` for the outline and backing layers
const ell = (rx, ry, e = 0) => { const s = new THREE.Shape(); s.absellipse(0, 0, rx + e, ry + e, 0, TAU); return s; };
function bell(w, h, e = 0) { const s = new THREE.Shape(), a = w * 0.5 + e, t = w * 0.3 + e; s.moveTo(-a, -e); s.lineTo(a, -e); s.quadraticCurveTo(a, h * 0.6, t, h + e); s.lineTo(-t, h + e); s.quadraticCurveTo(-a, h * 0.6, -a, -e); return s; }
function tri(w, h, e = 0) { const s = new THREE.Shape(); s.moveTo(-w / 2 - e, -e * 0.6); s.lineTo(w / 2 + e, -e * 0.6); s.lineTo(0, h + e * 1.6); s.closePath(); return s; }
// a three-layer piece: backing (z 0), outline, fill — fill/outline mirrored on the back
function piece(shapeFn, color, zEps = 0) {
  const g = new THREE.Group();
  const w = new THREE.Mesh(new THREE.ShapeGeometry(shapeFn(B), 16), mat(WHITE)); g.add(w);
  for (const s of [1, -1]) {
    const o = new THREE.Mesh(new THREE.ShapeGeometry(shapeFn(O), 16), mat(LINE)); o.position.z = s * 0.005; g.add(o);
    const f = new THREE.Mesh(new THREE.ShapeGeometry(shapeFn(0), 16), mat(color)); f.position.z = s * (0.01 - zEps); g.add(f);
  }
  return g;
}

export function makeFolk(seed = 1) {
  const r = rng(seed * 733 + 9), P = PAL[seed % PAL.length], root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const hgt = 0.92 + r() * 0.2;
  const feet = [-1, 1].map(sx => { const f = piece(e => ell(0.11, 0.07, e), '#4a342c', 0.002); f.position.set(sx * 0.15, 0.07, 0); rig.add(f); return f; });
  const body = piece(e => bell(0.62, 0.56, e), P.body); body.position.y = 0.1; rig.add(body);
  const arms = [-1, 1].map(sx => { const a = new THREE.Group(); const p = piece(e => ell(0.075, 0.15, e), P.body, 0.003); p.position.y = -0.12; a.add(p); a.position.set(sx * 0.27, 0.5, 0); a.rotation.z = sx * 0.5; rig.add(a); return a; });
  const head = new THREE.Group(); head.position.y = 0.1 + 0.56 + 0.2; rig.add(head);
  // lantern head: its own glowing material, darker ribs, brass caps
  const hm = paper({ color: P.head, gloss: 0.3, ink: false, side: THREE.DoubleSide, nrep: 2, emissive: P.head, emissiveIntensity: 0 }); FOLK_GLOW.push(hm);
  { const g2 = new THREE.Group(), rx = 0.3, ry = 0.28;
    g2.add(new THREE.Mesh(new THREE.ShapeGeometry(ell(rx, ry, B), 20), mat(WHITE)));
    for (const sd of [1, -1]) {
      const o = new THREE.Mesh(new THREE.ShapeGeometry(ell(rx, ry, O), 20), mat(LINE)); o.position.z = sd * 0.005; g2.add(o);
      const f = new THREE.Mesh(new THREE.ShapeGeometry(ell(rx, ry, 0), 20), hm); f.position.z = sd * 0.012; g2.add(f);
      for (const yy of [-0.15, -0.05, 0.05, 0.15]) { const wd = 2 * rx * Math.sqrt(1 - (yy / ry) ** 2) - 0.02, rib = new THREE.Mesh(new THREE.PlaneGeometry(wd, 0.012), mat(P.rib)); rib.position.set(0, yy, sd * 0.0135); g2.add(rib); }
    }
    head.add(g2);
    const cap = piece(e => { const sh = new THREE.Shape(); sh.moveTo(-0.11 - e, -e); sh.lineTo(0.11 + e, -e); sh.lineTo(0.09 + e, 0.09 + e); sh.lineTo(-0.09 - e, 0.09 + e); sh.closePath(); return sh; }, '#f0bd45', -0.004); cap.position.y = ry - 0.02; head.add(cap);
    const loop = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.055, 12), mat('#5b4636')); loop.position.y = ry + 0.11; head.add(loop); }
  // face (both sides)
  const eyes = [];
  for (const s of [1, -1]) {
    for (const ex of [-0.11, 0.11]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), mat('#1a1010')); e.position.set(ex, 0.0, s * 0.016); head.add(e); eyes.push(e); }
    for (const ex of [-0.19, 0.19]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.045, 10), mat('#ff9aa8')); c.position.set(ex, -0.08, s * 0.014); head.add(c); }
  }
  root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  root.scale.setScalar(hgt / 0.92);
  const api = {
    root, seed,
    // P: { x,y,z, ry, rz, walk (phase), hop, arms 0..1 (raised), scared 0..1, visible }
    pose(p = {}) {
      root.visible = p.visible !== false;
      root.position.set(p.x || 0, (p.y || 0) + B * 0.8, p.z || 0); root.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ');
      const w = p.walk ?? null, s = w === null ? 0 : Math.sin(w * TAU), hop = p.hop || 0;
      rig.position.y = hop + (w === null ? 0 : Math.abs(Math.cos(w * TAU)) * 0.05); rig.rotation.z = s * 0.06 + (p.lean || 0);
      feet[0].position.y = 0.07 + Math.max(0, s) * 0.1; feet[1].position.y = 0.07 + Math.max(0, -s) * 0.1;
      const up = p.arms || 0; arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * lerp(0.5, 2.7, up) + s * 0.25; });
      head.rotation.z = -s * 0.04 + (p.headTilt || 0); head.position.y = 0.86 + (p.scared ? Math.sin((p.t || 0) * 40 + seed) * 0.012 * p.scared : 0);
      const es = 1 + (p.scared || 0) * 0.9; eyes.forEach(e => e.scale.set(es, es * (p.blink ?? 1), 1));
      return api;
    },
  };
  return api.pose({});
}
void clamp;
