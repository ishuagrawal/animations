// Sumi-e brushwork in 3D. A stroke is a camera-facing ribbon along a curve, textured with a painted
// brush-mark strip (loaded start, bristle streaks, dry "flying white" toward the end) and shaded like
// ink or pigment on wet paper: dense core, darker pooled edge, pale wash where thin, a soft bleed halo.
import * as THREE from 'three';
import { rng, lerp, clamp, smooth, catmull, TAU } from '../core.js';
import { cv } from './tex.js';

// ---------- brush-mark strips ----------
// R = ink density, G = bristle/dry mask (1 = solid), B = edge pooling, A = soft halo extent.
export function strokeStrip({ w = 2048, h = 256, seed = 1, dry = 0.5, taper = 0.35, load = 1, blobStart = true, body = 0.62 } = {}) {
  const r = rng(seed * 7919 + 13), data = new Uint8ClampedArray(w * h * 4);
  // per-bristle tracks: each bristle has a lane, a pressure, and a point where it runs dry
  const NB = 90, br = [];
  for (let i = 0; i < NB; i++) { const lane = (i + r()) / NB, edge = Math.abs(lane - 0.5) * 2; br.push({ lane, wd: 0.6 + r() * 1.3, dryAt: clamp(1 - dry * (0.25 + r() * 0.95) * (0.55 + edge * 0.9), 0.05, 1.2), skip: r() * 40, freq: 3 + r() * 14, amp: 0.2 + r() * 0.6 * dry, str: 0.55 + r() * 0.45 }); }
  const lanes = new Float32Array(h);
  for (let x = 0; x < w; x++) {
    const u = x / (w - 1);
    // stroke half-width over its length: pressed start, steady body, tapered lift-off
    const press = blobStart ? smooth(0, 0.035, u) * (1 + 0.18 * Math.exp(-u * 30)) : smooth(0, 0.12, u);
    const lift = 1 - smooth(1 - taper, 1, u) * 0.82;
    const half = body * 0.5 * press * lift * (1 + 0.06 * Math.sin(u * 23 + seed) + 0.04 * Math.sin(u * 61 + seed * 2));
    lanes.fill(0);
    for (const b of br) {
      // a bristle skips when dry: on/off pattern that gets sparser after dryAt
      const dryK = smooth(b.dryAt - 0.18, b.dryAt + 0.25, u);
      const tex = 0.5 + 0.5 * Math.sin(u * b.freq * TAU + b.skip) * Math.sin(u * b.freq * 2.7 * TAU + b.skip * 1.7);
      const on = clamp((tex - dryK * (0.9 + b.amp)) * 4 + 1 - dryK * 1.35);
      const cy = (0.5 + (b.lane - 0.5) * 2 * half) * h, wd = b.wd * h / NB * 1.5 * (0.6 + half);
      const y0 = Math.max(0, Math.floor(cy - wd * 2)), y1 = Math.min(h - 1, Math.ceil(cy + wd * 2));
      for (let y = y0; y <= y1; y++) { const d = (y - cy) / wd; lanes[y] = Math.max(lanes[y], on * b.str * Math.exp(-d * d)); }
    }
    for (let y = 0; y < h; y++) {
      const v = y / (h - 1), dv = Math.abs(v - 0.5), edge = half > 0.001 ? dv / half : 9, i = (y * w + x) * 4;
      const inside = 1 - smooth(0.86, 1.04, edge);
      // wet core fills between bristles early in the stroke; later only the bristles mark the paper
      const wetFill = (1 - smooth(0.15, 0.75 - dry * 0.3, u)) * load * (1 - smooth(0.55, 1.0, edge) * 0.5);
      const br2 = lanes[y];
      const dens = inside * clamp(Math.max(br2, wetFill) * (0.75 + 0.25 * load) + wetFill * br2 * 0.3);
      const pool = inside * smooth(0.6, 0.98, edge) * (0.3 + wetFill * 0.7);
      const halo = (1 - smooth(0.9, 1.75, edge)) * (0.35 + wetFill * 0.65) * press;
      data[i] = dens * 255; data[i + 1] = br2 * inside * 255; data[i + 2] = pool * 255; data[i + 3] = halo * 255;
    }
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
const strips = new Map();
export const strip = (key, opts) => (strips.has(key) ? strips.get(key) : (strips.set(key, strokeStrip(opts)), strips.get(key)));

// ---------- stroke material ----------
const VS = /* glsl */`
  attribute float aU; attribute float aSide; varying vec2 vUv; varying vec3 vW;
  void main(){ vUv = vec2(aU, aSide * 0.5 + 0.5); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
const FS = /* glsl */`
  uniform sampler2D uMap; uniform vec3 uCol, uPale; uniform float uReveal, uFade, uGlow, uWet, uTime, uSeed, uDry, uU0, uU1, uHaloK, uFlip, uTail, uDryU;
  varying vec2 vUv; varying vec3 vW;
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
  void main(){
    float u = mix(uU0, uU1, vUv.x);
    vec4 m = texture2D(uMap, vec2(u, mix(vUv.y, 1.0 - vUv.y, uFlip)));
    // the stroke is laid down up to uReveal; its leading edge is a wet, heavier bead
    float lead = uReveal - vUv.x;
    float shown = smoothstep(0.0, 0.012, lead) * smoothstep(0.0, 0.03, (1.0 - uTail) - vUv.x + 0.0001);
    float uDryL = max(uDry, smoothstep(uDryU + 0.03, uDryU - 0.03, vUv.x) * step(-0.5, uDryU));
    float bead = smoothstep(0.05, 0.0, lead) * shown * uWet;
    float grain = n2(vW.xy * 9.0 + uSeed) * 0.5 + n2(vW.xy * 31.0 + uSeed) * 0.5;      // paper tooth / pigment granulation
    float dens = clamp(m.r * (1.0 + bead * 0.6) - (1.0 - m.g) * grain * 0.35, 0.0, 1.0);
    // fading: dry strokes break up from their thin parts first
    float fade = smoothstep(uFade * 1.25 - 0.25, uFade * 1.25, dens * 0.8 + grain * 0.2 + 0.001);
    float a = smoothstep(0.06, 0.34, dens) * shown * fade;
    float halo = m.a * uHaloK * shown * fade * (0.55 + 0.45 * grain) * (1.0 - a);
    // pigment: pale wash where thin → saturated core → darker pooled rim
    // bristle-to-bristle variation in pigment load, so the stroke never reads as a flat tube
    float lane = n2(vec2(vUv.y * 46.0 + uSeed, u * 3.0)) * 0.6 + n2(vec2(vUv.y * 120.0 + uSeed * 2.0, u * 7.0)) * 0.4;
    vec3 col = mix(uPale, uCol, smoothstep(0.1, 0.75, dens) * (0.72 + 0.28 * lane));
    col *= 1.0 - m.b * 0.42;
    col = mix(col, uCol * 0.5, bead * 0.5);
    // a wet sheen that slides along the stroke while it is fresh
    // a soft wet sheen (broken by the bristle tracks) that slides along the stroke while it is fresh
    float sheen = smoothstep(0.5, 0.95, m.g) * smoothstep(0.16, 0.0, abs(vUv.y - 0.36 + 0.05 * sin(vUv.x * 30.0 + uTime * 2.0))) * (0.4 + 0.6 * n2(vec2(vUv.x * 90.0, vUv.y * 5.0))) * uWet * (1.0 - uDryL);
    col += vec3(sheen) * 0.2;
    // dry ink: matte, a touch warmer and greyer, paper tooth showing through
    col = mix(col, (mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))), 0.3) + vec3(0.035, 0.03, 0.028)) * (0.9 + 0.2 * grain), uDryL);
    vec3 outc = col * (1.0 + uGlow * smoothstep(0.3, 0.9, dens)) * a + mix(uPale, uCol, 0.35) * halo;
    float oa = a + halo;
    if (oa < 0.004) discard;
    gl_FragColor = vec4(outc, oa);       // premultiplied
  }`;
export function strokeMaterial({ map, color = '#0b0a0d', pale = null, glow = 0, wet = 1, seed = 1, halo = 0.4 } = {}) {
  const c = new THREE.Color(color), p = pale ? new THREE.Color(pale) : c.clone().lerp(new THREE.Color('#ffffff'), 0.62);
  return new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uMap: { value: map }, uCol: { value: c }, uPale: { value: p }, uReveal: { value: 1 }, uFade: { value: 0 }, uGlow: { value: glow }, uWet: { value: wet }, uTime: { value: 0 }, uSeed: { value: seed * 3.7 }, uDry: { value: 0 }, uU0: { value: 0 }, uU1: { value: 1 }, uHaloK: { value: halo }, uFlip: { value: 0 }, uTail: { value: 0 }, uDryU: { value: -1 } },
  });
}

// ---------- ribbon ----------
// A strip of N segments whose centre line and width are set every frame; it always faces the camera.
export class Ribbon {
  constructor(n, material) {
    this.n = n; const vc = (n + 1) * 2;
    this.pos = new Float32Array(vc * 3); const aU = new Float32Array(vc), aSide = new Float32Array(vc), idx = [];
    for (let i = 0; i <= n; i++) { aU[i * 2] = aU[i * 2 + 1] = i / n; aSide[i * 2] = -1; aSide[i * 2 + 1] = 1; if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aU', new THREE.BufferAttribute(aU, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false;
    this._t = new THREE.Vector3(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._q = new THREE.Vector3(); this._lastS = new THREE.Vector3(1, 0, 0);
  }
  // point(i/n) → [x,y,z]; width(i/n) → full width in metres; camera for facing; up: optional preferred side vector
  set(point, width, camera, { flat = null } = {}) {
    const n = this.n, P = this.pos, t = this._t, v = this._v, s = this._s, p = this._p, q = this._q;
    const cp = camera.position; let prevS = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = point(Math.max(0, u - 0.5 / n)), b = point(Math.min(1, u + 0.5 / n)), c = point(u);
      p.set(c[0], c[1], c[2]); t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (t.lengthSq() < 1e-10) t.set(1, 0, 0); t.normalize();
      if (flat) v.set(flat[0], flat[1], flat[2]); else v.subVectors(cp, p).normalize();
      s.crossVectors(t, v); if (s.lengthSq() < 1e-8) s.copy(this._lastS); s.normalize();
      if (prevS && s.dot(prevS) < 0) s.negate();          // never let the ribbon flip over
      prevS = q.copy(s); this._lastS.copy(s);
      const w = width(u) * 0.5;
      P[i * 6] = p.x - s.x * w; P[i * 6 + 1] = p.y - s.y * w; P[i * 6 + 2] = p.z - s.z * w;
      P[i * 6 + 3] = p.x + s.x * w; P[i * 6 + 4] = p.y + s.y * w; P[i * 6 + 5] = p.z + s.z * w;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// A painted stroke through fixed control points (world space), revealed over time.
export function makeStroke({ pts, width = 0.5, color = '#0b0a0d', pale = null, seed = 1, dry = 0.5, taper = 0.35, glow = 0, n = 48, halo = 0.4, widthFn = null, load = 1 } = {}) {
  const map = strip(`s${seed}:${dry}:${taper}:${load}`, { seed, dry, taper, load });
  const mat = strokeMaterial({ map, color, pale, glow, seed, halo }), rib = new Ribbon(n, mat);
  const point = u => catmull(pts, u), wf = widthFn || (() => width);
  return { mesh: rib.mesh, mat, rib, pts, update(camera, opts) { rib.set(point, wf, camera, opts); }, point };
}
void lerp;
