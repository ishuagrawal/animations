// Billboard sprite batches for FX that are flat by nature in this world: ink droplets and blots,
// wash blooms, paper dust puffs (little cut clouds), sparks and stars, confetti.
// Everything is analytic: callers set each sprite from closed-form motion of (t − t0).
import * as THREE from 'three';
import { rng, TAU, clamp, lerp } from '../core.js';
import { cv, css, C } from './tex.js';

// 2×2 atlas painters (each cell 256²)
function atlas(draw) {
  const x = cv(512, 512);
  for (let i = 0; i < 4; i++) { x.save(); x.translate((i % 2) * 256 + 128, Math.floor(i / 2) * 256 + 128); draw(x, i); x.restore(); }
  const t = new THREE.CanvasTexture(x.canvas); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}
// ink blots: irregular wet blobs with satellite drops (alpha = shape, drawn white)
export const blotAtlas = () => atlas((x, i) => {
  const r = rng(101 + i * 7); x.fillStyle = '#fff';
  x.beginPath(); const n = 16; for (let k = 0; k <= n; k++) { const a = (k / n) * TAU, rr = 70 + (r() - 0.5) * 30 + (i === 3 ? Math.max(0, Math.cos(a * 3)) * 26 : 0), px = Math.cos(a) * rr, py = Math.sin(a) * rr * (i === 1 ? 1.25 : 1); k ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath();
  x.filter = 'blur(2px)'; x.fill();
  for (let k = 0; k < 5 + i * 2; k++) { const a = r() * TAU, d = 86 + r() * 30, s = 3 + r() * 9; x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, s, 0, TAU); x.fill(); }
  x.filter = 'none';
});
// teardrop droplets (tail points −y) and round beads
export const dropAtlas = () => atlas((x, i) => {
  x.fillStyle = '#fff'; x.beginPath();
  if (i < 2) { const s = i ? 0.8 : 1; x.moveTo(0, -100 * s); x.bezierCurveTo(26 * s, -40 * s, 60 * s, 10 * s, 60 * s, 46 * s); x.arc(0, 46 * s, 60 * s, 0, Math.PI); x.bezierCurveTo(-60 * s, 10 * s, -26 * s, -40 * s, 0, -100 * s); }
  else x.arc(0, 0, i === 2 ? 70 : 46, 0, TAU);
  x.fill();
  // tiny specular bead
  x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 0.0; x.fillRect(0, 0, 1, 1); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
});
// soft wash bloom with a feathered fringe
export const bloomAtlas = () => atlas((x, i) => {
  const r = rng(303 + i * 5), g = x.createRadialGradient(0, 0, 8, 0, 0, 118); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.85)'); g.addColorStop(0.8, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); const n = 40; for (let k = 0; k <= n; k++) { const a = (k / n) * TAU, rr = 96 + (r() - 0.5) * 34 + Math.sin(a * (5 + i)) * 10; k ? x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.filter = 'blur(5px)'; x.fill(); x.filter = 'none';
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; for (let k = 0; k < 26; k++) { const a = r() * TAU, d0 = 80 + r() * 14, d1 = d0 + 10 + r() * 22; x.beginPath(); x.moveTo(Math.cos(a) * d0, Math.sin(a) * d0); x.lineTo(Math.cos(a + 0.03) * d1, Math.sin(a + 0.03) * d1); x.stroke(); }
});
// paper dust puff (a little cut cloud with a pale-blue underside) — RGB carries the art
export function puffAtlas() {
  const x = cv(512, 512);
  for (let i = 0; i < 4; i++) {
    x.save(); x.translate((i % 2) * 256 + 128, Math.floor(i / 2) * 256 + 128); const r = rng(55 + i * 3);
    const path = () => { x.beginPath(); const n = 5 + i % 2; for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r() * 0.3, d = 44 + r() * 14; x.moveTo(Math.cos(a) * d + 36, Math.sin(a) * d); x.arc(Math.cos(a) * d, Math.sin(a) * d, 34 + r() * 10, 0, TAU); } x.moveTo(40, 0); x.arc(0, 0, 44, 0, TAU); };
    x.fillStyle = '#b9c9dc'; path(); x.fill(); x.save(); path(); x.clip(); const g = x.createLinearGradient(0, -90, 0, 90); g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f7fbff'); g.addColorStop(1, '#c5d6ea'); x.fillStyle = g; x.fillRect(-128, -128, 256, 250); x.restore();
    x.restore();
  }
  const t = new THREE.CanvasTexture(x.canvas); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
// four-point star / spark shapes
export const starAtlas = () => atlas((x, i) => {
  x.fillStyle = '#fff'; x.beginPath();
  const pts = i === 0 ? 4 : i === 1 ? 5 : i === 2 ? 8 : 4, inner = i === 3 ? 0.18 : i === 1 ? 0.45 : 0.3;
  for (let k = 0; k < pts * 2; k++) { const a = (k / (pts * 2)) * TAU - Math.PI / 2, rr = k % 2 ? 100 * inner : 100; k ? x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  x.closePath(); x.fill();
});

const QUAD = new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]);
// mode 'ink' (alpha-blended, tinted, premultiplied), 'art' (texture RGB, e.g. puffs), 'add' (glow)
export class Sprites {
  constructor(n, map, { mode = 'ink', depthTest = true, order = 20 } = {}) {
    this.n = n; const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('aQ', new THREE.BufferAttribute(QUAD, 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new Float32Array(n * 3); this.aSz = new Float32Array(n * 4); this.aCol = new Float32Array(n * 4);
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(this.aPos, 3)); g.setAttribute('iSz', new THREE.InstancedBufferAttribute(this.aSz, 4)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(this.aCol, 4));
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: mode === 'add' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      uniforms: { uMap: { value: map }, uArt: { value: mode === 'art' ? 1 : 0 } },
      vertexShader: /* glsl */`attribute vec2 aQ; attribute vec3 iPos; attribute vec4 iSz, iCol; varying vec2 vUv; varying vec4 vCol;
        void main(){ float c = cos(iSz.z), s = sin(iSz.z); vec2 q = vec2(aQ.x * iSz.x, aQ.y * iSz.y); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
          vec4 mv = viewMatrix * vec4(iPos, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv;
          float cell = iSz.w; vUv = (aQ + 0.5) * 0.5 + vec2(mod(cell, 2.0), floor(cell / 2.0)) * 0.5; vUv.y = 1.0 - vUv.y; vCol = iCol; }`,
      fragmentShader: /* glsl */`uniform sampler2D uMap; uniform float uArt; varying vec2 vUv; varying vec4 vCol;
        void main(){ vec4 m = texture2D(uMap, vUv); float a = (uArt > 0.5 ? m.a : m.r) * vCol.a; if (a < 0.004) discard;
          vec3 c = uArt > 0.5 ? m.rgb * vCol.rgb : vCol.rgb; gl_FragColor = vec4(c * a, a); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.k = 0;
  }
  begin() { this.k = 0; }
  // col: [r,g,b] linear-ish 0..1 (may exceed 1 for glow)
  put(x, y, z, sx, sy, rot, cell, col, a) {
    if (this.k >= this.n || a <= 0.003) return;
    const k = this.k++; this.aPos[k * 3] = x; this.aPos[k * 3 + 1] = y; this.aPos[k * 3 + 2] = z;
    this.aSz[k * 4] = sx; this.aSz[k * 4 + 1] = sy; this.aSz[k * 4 + 2] = rot; this.aSz[k * 4 + 3] = cell;
    this.aCol[k * 4] = col[0]; this.aCol[k * 4 + 1] = col[1]; this.aCol[k * 4 + 2] = col[2]; this.aCol[k * 4 + 3] = a;
  }
  end() { const g = this.geo; g.instanceCount = this.k; g.attributes.iPos.needsUpdate = true; g.attributes.iSz.needsUpdate = true; g.attributes.iCol.needsUpdate = true; this.mesh.visible = this.k > 0; }
}
export const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// ---------- ready-made emitters (all pure functions of time) ----------
// Paper dust: n puffs burst from (x,y,z) at t0, drift outward/up, grow and fade over `dur`.
export function puffBurst(sp, t, t0, x, y, z, { n = 7, spread = 1.2, rise = 0.9, size = 0.7, dur = 0.7, seed = 1, dir = [0, 0, 0] } = {}) {
  const e = t - t0; if (e < 0 || e > dur) return; const r = rng(seed * 733 + 1), k = e / dur;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = spread * (0.4 + r() * 0.6), ez = 1 - Math.pow(1 - k, 2.4), s = size * (0.5 + r() * 0.7) * (0.45 + 0.75 * ez) * (1 - Math.pow(k, 3) * 0.3);
    sp.put(x + Math.cos(a) * d * ez + dir[0] * ez, y + (0.15 + r() * rise) * ez + dir[1] * ez, z + Math.sin(a) * d * 0.5 * ez + dir[2] * ez, s, s, (r() - 0.5) * 0.8 + (r() - 0.5) * k, i % 4, [1, 1, 1], clamp(1 - Math.pow(k, 2.2)) * clamp(e * 30));
  }
}
// Ink splash: droplets thrown on ballistic arcs from a point (velocity cone around `up`).
export function inkSplash(sp, t, t0, x, y, z, { n = 40, speed = 7, up = 6, g = 16, size = 0.22, dur = 1.4, seed = 1, floor = null, col = [0.012, 0.012, 0.018], bias = [0, 0, 0] } = {}) {
  const e = t - t0; if (e < 0 || e > dur) return; const r = rng(seed * 991 + 7);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, sp0 = speed * (0.25 + r() * 0.9), vy = up * (0.35 + r() * 0.9), vx = Math.cos(a) * sp0 + bias[0], vz = Math.sin(a) * sp0 * 0.7 + bias[2], d = (r() * 0.12);
    const te = e - d; if (te < 0) { r(); r(); continue; }
    const px = x + vx * te, py = y + vy * te - 0.5 * g * te * te, pz = z + vz * te, s = size * (0.35 + r() * 1.0), kind = r();
    if (floor !== null && py < floor) continue;
    const ang = Math.atan2(-(vy - g * te), -vx) + Math.PI / 2, sv = Math.hypot(vx, vy - g * te), stretch = 1 + Math.min(1.6, sv * 0.09);
    sp.put(px, py, pz, s, s * stretch, kind < 0.7 ? ang + Math.PI : 0, kind < 0.7 ? (i % 2) : 2 + (i % 2), col, clamp(1 - Math.pow(te / (dur - d), 6)));
  }
}
void lerp; void css; void C;

// ---------- paper scraps ----------
// Torn bits of card: squares, slivers, triangles, a ragged chip (white; tinted per sprite).
export const scrapAtlas = () => atlas((x, i) => {
  const r = rng(707 + i * 9); x.fillStyle = '#fff'; x.beginPath();
  if (i === 0) { x.moveTo(-70, -60); x.lineTo(74, -66); x.lineTo(66, 70); x.lineTo(-76, 62); }
  else if (i === 1) { x.moveTo(-96, -22); x.lineTo(98, -30); x.lineTo(92, 26); x.lineTo(-90, 30); }
  else if (i === 2) { x.moveTo(-80, 66); x.lineTo(4, -84); x.lineTo(84, 60); }
  else { const n = 9; for (let k = 0; k < n; k++) { const a = (k / n) * TAU, rr = 58 + r() * 34; k ? x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } }
  x.closePath(); x.fill();
});
// A burst of scraps: thrown out, then they flutter down, turning over as they fall. cols: list of [r,g,b].
export function scrapBurst(sp, t, t0, x, y, z, { n = 30, speed = 5, up = 5, g = 5, size = 0.22, dur = 2.2, seed = 1, cols = [[1, 1, 1]], spread = 1, floor = null, bias = [0, 0, 0] } = {}) {
  const e = t - t0; if (e < 0 || e > dur) return; const r = rng(seed * 419 + 11);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, sp0 = speed * (0.2 + r() * 0.9), vy = up * (0.3 + r() * 0.9), d = r() * 0.15, te = e - d, s = size * (0.5 + r() * 1.0), ph = r() * 9, fl = 1.5 + r() * 2.5, c = cols[Math.floor(r() * cols.length)], cell = Math.floor(r() * 4);
    if (te < 0) continue;
    const drag = (1 - Math.exp(-te * 1.6)) / 1.6;                       // air stops the throw quickly
    const px = x + (Math.cos(a) * sp0 * spread + bias[0]) * drag + Math.sin(te * fl + ph) * 0.35 * Math.min(1, te), pz = z + (Math.sin(a) * sp0 * 0.7 * spread + bias[2]) * drag;
    let py = y + (vy + bias[1]) * drag - g * Math.max(0, te - 0.25) * 0.42 * Math.min(2.2, te);
    if (floor !== null && py < floor) py = floor + 0.02;
    const turn = Math.cos(te * (5 + fl * 2) + ph);
    sp.put(px, py, pz, s * (0.15 + 0.85 * Math.abs(turn)), s, te * fl * 0.8 + ph, cell, turn > 0 ? c : [c[0] * 0.78, c[1] * 0.78, c[2] * 0.8], clamp((dur - d - te) * 3));
  }
}
