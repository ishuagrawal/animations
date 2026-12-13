// The Ōkami look, compositing side: thick black brush outlines whose width breathes along the
// stroke and thins with distance, a soft ink-wash haze into the distance, a gentle bloom on the
// bright things (sun, Spark, the reset ripple), washi paper grain multiplied over the whole frame,
// burnt-paper edges, an optional sepia "freeze" wash, and overlay cards (name cards, title).
import * as THREE from 'three';
import { makeNormalMaterial } from './ink.js';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
function pass(frag, uniforms) {
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: frag, depthTest: false, depthWrite: false });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  const s = new THREE.Scene();
  s.add(q);
  return { m, s, u: uniforms };
}
const DEPTH_FN = `
uniform sampler2D tDepth; uniform float uNear, uFar;
float linD(vec2 uv) { float z = texture2D(tDepth, uv).r; return (uNear * uFar) / (uFar - z * (uFar - uNear)); }
`;
const HASH = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm2(vec2 p) { return vn(p) * 0.5 + vn(p * 2.07) * 0.3 + vn(p * 4.13) * 0.2; }
`;

// ---- outlines: measured on Ōkami HD — pure black, ~3% of a character's height, set in WORLD units
// (so they thin with distance and vanish on far ranges), thick on the shadow side / underside and
// thin or broken on lit tops, 20–30% gaps, tapered ends, and a 12 Hz boil. Alpha out = ink mask.
const LINES = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCol, tNorm;
uniform vec2 uTexel, uRes;
uniform float uFocal, uMaxPx, uInkA, uBoil, uGap, uCreaseK;
uniform vec3 uInk, uLightV;
${DEPTH_FN}
${HASH}
float sil(vec2 uv, float d0, float r) {
  // planar test on reciprocal depth (linear in screen space for any plane): only a neighbour that is
  // FARTHER than our own surface's plane predicts counts — grazing ground never self-inks
  float w0 = 1.0 / d0;
  float e = 0.0;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.7853982 + 0.39;
    vec2 o = vec2(cos(a), sin(a)) * uTexel * r;
    float wp = 1.0 / linD(uv + o);
    float wm = 1.0 / linD(uv - o);
    float pred = 2.0 * w0 - wm;
    float rel = (pred - wp) / w0;
    e = max(e, smoothstep(0.05, 0.14, rel));
  }
  return e;
}
float crease(vec2 uv, float d0, vec3 N0, float r) {
  float e = 0.0;
  for (int k = 0; k < 4; k++) {
    float a = float(k) * 1.5708;
    vec2 q = uv + vec2(cos(a), sin(a)) * uTexel * r;
    vec4 nn = texture2D(tNorm, q);
    float rel = abs(linD(q) - d0) / d0;
    float cr = (1.0 - dot(N0, nn.rgb * 2.0 - 1.0)) * step(0.001, nn.a) * step(rel, 0.05);
    e = max(e, smoothstep(0.55, 0.95, cr));
  }
  return e;
}
void main() {
  vec4 sc = texture2D(tCol, vUv);
  vec3 c = sc.rgb;
  vec4 n0 = texture2D(tNorm, vUv);
  float ink = 0.0;
  if (n0.a > 0.001) {
    float d0 = linD(vUv);
    vec3 N0 = normalize(n0.rgb * 2.0 - 1.0);
    vec2 sp = vUv * uRes / uRes.y;
    float boil = floor(uBoil);
    vec2 bo = vec2(fract(boil * 0.6180339), fract(boil * 0.7548777)) * 9.0;
    // world width (alpha encodes metres / 0.3) → pixels
    float wpx = n0.a * 0.3 * uFocal / d0;
    // thick on the side away from the light and on undersides; thin on lit tops
    float away = smoothstep(-0.35, 0.75, -dot(N0, uLightV));
    float under = smoothstep(-0.2, -0.9, N0.y);
    float side = 0.3 + 0.7 * max(away, under);
    // brush pressure along the stroke + boil
    float pres = 0.55 + 0.9 * fbm2(sp * 9.0 + bo);
    float w = min(wpx * side * pres, uMaxPx);
    float fade = smoothstep(0.5, 1.6, w);
    if (fade > 0.0) {
      float e = max(max(sil(vUv, d0, w), sil(vUv, d0, w * 0.6)), sil(vUv, d0, max(w * 0.25, 1.0)));
      // gaps: a coarse noise knocks out 20–30% of the run
      float gap = smoothstep(uGap - 0.06, uGap + 0.06, fbm2(sp * 5.0 + bo * 0.3));
      e *= mix(gap, 1.0, 0.15 + 0.6 * under);
      // creases (form lines inside the silhouette): thinner, only where the form folds hard
      float cr = crease(vUv, d0, N0, max(w * 0.35, 1.0)) * uCreaseK * gap;
      e = max(e, cr * 0.9);
      // dry-brush breakup
      float dry = smoothstep(0.1, 0.35, vn(sp * 380.0 + bo) * 0.6 + fbm2(sp * 36.0) * 0.6);
      e *= mix(1.0, dry, 0.3);
      ink = clamp(e * fade, 0.0, 1.0) * uInkA;
    }
    c = mix(c, uInk, ink);
  }
  gl_FragColor = vec4(c, ink);
}`;
const BLUR = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uDir; uniform float uFromAlpha;
void main() {
  float w[5]; w[0] = 0.227; w[1] = 0.1945; w[2] = 0.1216; w[3] = 0.054; w[4] = 0.0162;
  vec4 s0 = texture2D(tSrc, vUv);
  float a = (uFromAlpha > 0.5 ? s0.a : s0.r) * w[0];
  for (int i = 1; i < 5; i++) {
    vec4 p = texture2D(tSrc, vUv + uDir * float(i)), m = texture2D(tSrc, vUv - uDir * float(i));
    a += ((uFromAlpha > 0.5 ? p.a : p.r) + (uFromAlpha > 0.5 ? m.a : m.r)) * w[i];
  }
  gl_FragColor = vec4(a, a, a, 1.0);
}`;

// ---- distance: ink-wash haze toward a paper-sky tone (the sky itself is untouched) ----
const HAZE = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCol;
uniform vec3 uHazeCol, uHazeLow;
uniform float uHazeStart, uHazeDen, uHazeMax;
${DEPTH_FN}
void main() {
  vec3 c = texture2D(tCol, vUv).rgb;
  float z = texture2D(tDepth, vUv).r;
  if (z < 0.99999) {
    float d = linD(vUv);
    float f = (1.0 - exp(-max(d - uHazeStart, 0.0) * uHazeDen)) * uHazeMax;
    vec3 hc = mix(uHazeLow, uHazeCol, smoothstep(0.2, 0.75, vUv.y));
    c = mix(c, hc, f);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const DOWN = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh, uKnee;
void main() {
  vec3 c = (texture2D(tSrc, vUv + uTexel * vec2(-1, -1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, -1)).rgb
          + texture2D(tSrc, vUv + uTexel * vec2(-1, 1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, 1)).rgb) * 0.25;
  if (uThresh > 0.0) {
    float l = max(c.r, max(c.g, c.b));
    float s = clamp(l - uThresh + uKnee, 0.0, 2.0 * uKnee);
    s = s * s / (4.0 * uKnee + 1e-4);
    c *= max(s, l - uThresh) / max(l, 1e-4);
  }
  gl_FragColor = vec4(c, 1.0);
}`;
const UP = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc, tPrev; uniform vec2 uTexel;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tSrc, vUv + uTexel * vec2(-1, 0)).rgb * 2.0 + texture2D(tSrc, vUv + uTexel * vec2(1, 0)).rgb * 2.0;
  c += texture2D(tSrc, vUv + uTexel * vec2(0, -1)).rgb * 2.0 + texture2D(tSrc, vUv + uTexel * vec2(0, 1)).rgb * 2.0;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1, -1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, -1)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1, 1)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1, 1)).rgb;
  gl_FragColor = vec4(c / 12.0 + texture2D(tPrev, vUv).rgb, 1.0);
}`;

const DOF = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCol;
uniform vec2 uTexel;
uniform float uFocus, uAper, uMaxCoc;
${DEPTH_FN}
float coc(float d) { return clamp(uAper * abs(d - uFocus) / d, 0.0, uMaxCoc); }
void main() {
  float cd = linD(vUv);
  float cs = coc(cd);
  vec3 acc = texture2D(tCol, vUv).rgb;
  float tot = 1.0, radius = 0.6, ang = 0.0;
  for (int i = 0; i < 120; i++) {
    if (radius >= uMaxCoc) break;
    vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uTexel * radius;
    vec3 sc = texture2D(tCol, tc).rgb;
    float sdp = linD(tc);
    float ss = coc(sdp);
    if (sdp > cd) ss = clamp(ss, 0.0, cs * 2.0);
    float m = smoothstep(radius - 0.5, radius + 0.5, ss);
    acc += mix(acc / tot, sc, m);
    tot += 1.0; radius += 0.9 / radius; ang += 2.39996;
  }
  gl_FragColor = vec4(acc / tot, cs);
}`;
const DOFMIX = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCol, tBlur;
uniform float uFocus, uAper, uMaxCoc;
${DEPTH_FN}
void main() {
  vec3 c = texture2D(tCol, vUv).rgb;
  vec4 b = texture2D(tBlur, vUv);
  float d = linD(vUv);
  float cs = clamp(uAper * abs(d - uFocus) / d, 0.0, uMaxCoc) * 2.0;
  gl_FragColor = vec4(mix(c, b.rgb, smoothstep(0.8, 2.6, cs)), 1.0);
}`;

const FINAL = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCol, tBloom, tCard, tInk, tBleed;
uniform vec2 uRes;
uniform float uBloom, uFade, uTime, uVig, uCardA, uSat, uExpo, uPaper, uSepia, uFlashW, uGrain, uBleed, uInvert, uMono;
uniform vec3 uLift, uGain, uPaperCol, uBurnCol, uSepiaCol, uFadeCol, uMonoCol;
${HASH}
// washi, fixed to the screen: fine value-noise mottling (2.5 px / 7 px at 1080p) + sparse fibres
float washi(vec2 q) {
  float m = vn(q / 2.5) * 0.6 + vn(q / 7.0) * 0.4;
  float fib = 0.0;
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 2.1 + 0.3;
    vec2 d = vec2(cos(a), sin(a));
    vec2 r = vec2(dot(q, d), dot(q, vec2(-d.y, d.x)));
    float f = vn(vec2(r.x / 45.0, r.y / 1.1) + float(i) * 13.7);
    fib += smoothstep(0.86, 0.97, f) * smoothstep(0.3, 0.6, vn(r / 60.0 + 3.0));
  }
  return (m - 0.5) * 0.9 + fib * 0.8 + (fbm2(q / 160.0) - 0.5) * 0.5;
}
void main() {
  vec2 uv = vUv;
  vec3 c = texture2D(tCol, uv).rgb * uExpo;
  // ink bleed: the paper darkens softly around every line (measured ~20% at 4 px → 0 by 30 px)
  float inkM = texture2D(tInk, uv).a;
  float bl = texture2D(tBleed, uv).r;
  c *= 1.0 - uBleed * bl * (1.0 - inkM);
  c += texture2D(tBloom, uv).rgb * uBloom;
  vec3 k = vec3(0.86);
  c = mix(c, k + (1.0 - k) * (1.0 - exp(-(c - k) / (1.0 - k))), step(k, c));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = c * uGain + uLift * (1.0 - c);
  if (uSepia > 0.0) {   // Celestial-Brush sepia (measured: ink #000, darks #362d1f, mids #746450, paper #a08569)
    float sl = dot(c, vec3(0.3, 0.55, 0.15));
    vec3 sep = sl < 0.25 ? mix(vec3(0.0), vec3(0.212, 0.176, 0.122), sl / 0.25) : sl < 0.6 ? mix(vec3(0.212, 0.176, 0.122), vec3(0.455, 0.392, 0.314), (sl - 0.25) / 0.35) : mix(vec3(0.455, 0.392, 0.314), vec3(0.75, 0.66, 0.53), (sl - 0.6) / 0.4);
    sep = pow(sep, vec3(2.2));
    c = mix(c, sep, uSepia);
  }
  c = clamp(c, 0.0, 1.0);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  vec2 q = uv * uRes * (1080.0 / uRes.y);
  float w = washi(q);
  c += w * uPaper * 0.035 * (0.4 + 0.6 * c);
  c = mix(c, c * uPaperCol, uSepia * 0.0);
  vec2 dc = uv - 0.5;
  float r = length(dc * vec2(1.0, 0.82));
  c = mix(c, c * uBurnCol, smoothstep(0.45, 0.8, r) * uVig);
  c += (h21(uv * uRes + fract(uTime * 7.31) * 100.0) - 0.5) * uGrain;
  c = mix(c, vec3(1.0, 0.98, 0.93), uFlashW);
  // impact frames: an inverted frame, and a monochrome frame (black silhouettes on a hot colour)
  c = mix(c, 1.0 - c, uInvert);
  if (uMono > 0.0) { float ml = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(c, mix(vec3(0.015, 0.01, 0.01), uMonoCol, smoothstep(0.28, 0.36, ml)), uMono); }
  c = mix(c, uFadeCol, uFade);
  vec4 cd = texture2D(tCard, uv);
  c = mix(c, cd.rgb, cd.a * uCardA);
  gl_FragColor = vec4(c, 1.0);
}`;
// supersample resolve: a 4-tap bilinear box (2× → 1×)
const RESOLVE = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uTexel;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.5, -0.5)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  gl_FragColor = vec4(c * 0.25, 1.0);
}`;

export class Post {
  constructor(renderer, w, h, ss = 1) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.normalMat = makeNormalMaterial();
    const nm = this.normalMat;
    // per-object outline width in metres → alpha (width / 0.3)
    this.lineHook = function (r, s, c, g, mat) {
      if (mat === nm) { const lw = (this.layers.mask & 1) ? (this.userData.line ?? this.material?.userData?.line ?? 0.03) : 0; nm.uniforms.uLine.value = Math.min(1, lw / 0.3); nm.uniformsNeedUpdate = true; }
    };
    const depthU = () => ({ tDepth: { value: null }, uNear: { value: 0.1 }, uFar: { value: 1000 } });
    this.lines = pass(LINES, { tCol: { value: null }, tNorm: { value: null }, uTexel: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() }, uFocal: { value: 1000 }, uMaxPx: { value: 24 }, uInkA: { value: 1 }, uBoil: { value: 0 }, uGap: { value: 0.3 }, uCreaseK: { value: 0.8 }, uInk: { value: new THREE.Color(0x020202) }, uLightV: { value: new THREE.Vector3(0, 1, 0) }, ...depthU() });
    this.haze = pass(HAZE, { tCol: { value: null }, uHazeCol: { value: new THREE.Color(0xdfe6ee) }, uHazeLow: { value: new THREE.Color(0xe8e2d4) }, uHazeStart: { value: 40 }, uHazeDen: { value: 0.004 }, uHazeMax: { value: 0.85 }, ...depthU() });
    this.dof = pass(DOF, { tCol: { value: null }, uTexel: { value: new THREE.Vector2() }, uFocus: { value: 10 }, uAper: { value: 0 }, uMaxCoc: { value: 10 }, ...depthU() });
    this.dofmix = pass(DOFMIX, { tCol: { value: null }, tBlur: { value: null }, uFocus: { value: 10 }, uAper: { value: 0 }, uMaxCoc: { value: 10 }, ...depthU() });
    this.down = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 0 }, uKnee: { value: 0.3 } });
    this.up = pass(UP, { tSrc: { value: null }, tPrev: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.blur = pass(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() }, uFromAlpha: { value: 1 } });
    this.resolve = pass(RESOLVE, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.final = pass(FINAL, {
      tCol: { value: null }, tBloom: { value: null }, tCard: { value: null }, tInk: { value: null }, tBleed: { value: null }, uRes: { value: new THREE.Vector2() },
      uBloom: { value: 0.25 }, uFade: { value: 0 }, uTime: { value: 0 }, uVig: { value: 0 }, uCardA: { value: 0 }, uSat: { value: 1.04 }, uExpo: { value: 1 },
      uPaper: { value: 1 }, uSepia: { value: 0 }, uFlashW: { value: 0 }, uGrain: { value: 0.006 }, uBleed: { value: 0.35 }, uInvert: { value: 0 }, uMono: { value: 0 }, uMonoCol: { value: new THREE.Color(0.98, 0.72, 0.25) },
      uLift: { value: new THREE.Color(0, 0, 0) }, uGain: { value: new THREE.Color(1, 1, 1) },
      uPaperCol: { value: new THREE.Color(1.0, 0.95, 0.85) }, uBurnCol: { value: new THREE.Color(0.55, 0.38, 0.22) },
      uSepiaCol: { value: new THREE.Color(0.35, 0.22, 0.12) }, uFadeCol: { value: new THREE.Color(0, 0, 0) },
    });
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    blank.needsUpdate = true;
    this.final.u.tCard.value = blank;
    this.ss = ss;
    this.setSize(w, h, ss);
  }
  setSize(w, h, ss = this.ss) {
    this.ow = w; this.oh = h; this.ss = ss;
    w = Math.round(w * ss); h = Math.round(h * ss);
    this.w = w; this.h = h;
    const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    for (const k of ['sceneRT', 'normRT', 'lineRT', 'hazeRT', 'dofRT', 'mixRT', 'finRT', 'inkA', 'inkB']) this[k]?.dispose();
    (this.bl || []).forEach((t) => t.dispose());
    (this.bu || []).forEach((t) => t.dispose());
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: ss > 1 ? 2 : 4 });
    this.normRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.normRT.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.lineRT = new THREE.WebGLRenderTarget(w, h, HF);
    this.hazeRT = new THREE.WebGLRenderTarget(w, h, HF);
    this.dofRT = new THREE.WebGLRenderTarget(w >> 1, h >> 1, HF);
    this.mixRT = new THREE.WebGLRenderTarget(w, h, HF);
    this.finRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.inkA = new THREE.WebGLRenderTarget(w >> 2, h >> 2, HF);
    this.inkB = new THREE.WebGLRenderTarget(w >> 2, h >> 2, HF);
    this.bl = []; this.bu = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 6; i++) {
      this.bl.push(new THREE.WebGLRenderTarget(bw, bh, HF));
      this.bu.push(new THREE.WebGLRenderTarget(bw, bh, HF));
      bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1);
    }
  }
  run(p, target) { this.r.setRenderTarget(target ?? null); this.r.render(p.s, this.cam); }
  render(scene, camera, fx, t) {
    const r = this.r, w = this.w, h = this.h, k = h / 1080;
    // 1. colour (all layers)
    camera.layers.enable(0); camera.layers.enable(1); camera.layers.enable(2);
    r.setRenderTarget(this.sceneRT);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, true);
    r.render(scene, camera);
    // 2. normals + line widths + depth: layer 0 (lined) and layer 2 (depth only)
    scene.traverse((o) => { if (o.isMesh && o.onBeforeRender !== this.lineHook) o.onBeforeRender = this.lineHook; });
    const bg = scene.background;
    scene.background = null;
    scene.overrideMaterial = this.normalMat;
    camera.layers.set(0);
    camera.layers.enable(2);
    r.setRenderTarget(this.normRT);
    r.setClearColor(0x8080ff, 0);
    r.clear(true, true, true);
    r.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = bg;
    camera.layers.enable(0); camera.layers.enable(1); camera.layers.enable(2);
    r.setClearColor(0x000000, 1);
    const dt = this.normRT.depthTexture;
    for (const p of [this.lines, this.haze, this.dof, this.dofmix]) { p.u.tDepth.value = dt; p.u.uNear.value = camera.near; p.u.uFar.value = camera.far; }
    // 3. ink lines
    const L = this.lines.u;
    L.tCol.value = this.sceneRT.texture; L.tNorm.value = this.normRT.texture;
    L.uTexel.value.set(1 / w, 1 / h); L.uRes.value.set(w, h);
    L.uFocal.value = (h / 2) / Math.tan((camera.fov * Math.PI) / 360) * (fx.lineK ?? 1);
    L.uMaxPx.value = (fx.maxPx ?? 26) * k; L.uInkA.value = fx.inkA ?? 1; L.uGap.value = fx.gap ?? 0.3; L.uCreaseK.value = fx.creaseK ?? 0.8;
    L.uBoil.value = Math.floor(t * 12);
    if (fx.lightV) L.uLightV.value.copy(fx.lightV);
    this.run(this.lines, this.lineRT);
    // 3b. bleed mask: quarter-res gaussian of the ink alpha (σ ≈ 8 px at 1080p)
    const B = this.blur.u;
    B.tSrc.value = this.lineRT.texture; B.uFromAlpha.value = 1; B.uDir.value.set(4 / w * 0.9, 0);
    this.run(this.blur, this.inkA);
    B.tSrc.value = this.inkA.texture; B.uFromAlpha.value = 0; B.uDir.value.set(0, 4 / h * 0.9);
    this.run(this.blur, this.inkB);
    // 4. haze
    const Hz = this.haze.u;
    Hz.tCol.value = this.lineRT.texture;
    if (fx.hazeCol) Hz.uHazeCol.value.copy(fx.hazeCol);
    if (fx.hazeLow) Hz.uHazeLow.value.copy(fx.hazeLow);
    Hz.uHazeStart.value = fx.hazeStart ?? 30; Hz.uHazeDen.value = fx.hazeDen ?? 0.006; Hz.uHazeMax.value = fx.hazeMax ?? 0.8;
    this.run(this.haze, this.hazeRT);
    let src = this.hazeRT;
    // 5. optional depth of field
    if ((fx.aper ?? 0) > 0) {
      const D = this.dof.u, scale = k * 0.5;
      D.tCol.value = src.texture; D.uTexel.value.set(2 / w, 2 / h);
      D.uFocus.value = fx.focus ?? 10; D.uAper.value = fx.aper * scale; D.uMaxCoc.value = (fx.maxCoc ?? 10) * scale;
      this.run(this.dof, this.dofRT);
      const M = this.dofmix.u;
      M.tCol.value = src.texture; M.tBlur.value = this.dofRT.texture;
      M.uFocus.value = D.uFocus.value; M.uAper.value = D.uAper.value; M.uMaxCoc.value = D.uMaxCoc.value;
      this.run(this.dofmix, this.mixRT);
      src = this.mixRT;
    }
    // 6. bloom
    const Dn = this.down.u, Up = this.up.u;
    let prev = src;
    for (let i = 0; i < this.bl.length; i++) {
      Dn.tSrc.value = prev.texture; Dn.uTexel.value.set(1 / prev.width, 1 / prev.height);
      Dn.uThresh.value = i === 0 ? (fx.thresh ?? 1.0) : 0; Dn.uKnee.value = 0.3;
      this.run(this.down, this.bl[i]);
      prev = this.bl[i];
    }
    let acc = this.bl[this.bl.length - 1];
    for (let i = this.bl.length - 2; i >= 0; i--) {
      Up.tSrc.value = acc.texture; Up.tPrev.value = this.bl[i].texture; Up.uTexel.value.set(1 / acc.width, 1 / acc.height);
      this.run(this.up, this.bu[i]);
      acc = this.bu[i];
    }
    // 7. final
    const F = this.final.u;
    F.tCol.value = src.texture; F.tBloom.value = acc.texture; F.tInk.value = this.lineRT.texture; F.tBleed.value = this.inkB.texture;
    F.uRes.value.set(w, h); F.uTime.value = t;
    F.uBloom.value = fx.bloom ?? 0.25; F.uFade.value = fx.fade ?? 0; F.uVig.value = fx.vig ?? 0; F.uSat.value = fx.sat ?? 1.04; F.uExpo.value = fx.expo ?? 1;
    F.uPaper.value = fx.paper ?? 1; F.uSepia.value = fx.sepia ?? 0; F.uFlashW.value = fx.flashW ?? 0; F.uGrain.value = fx.grain ?? 0.006; F.uBleed.value = fx.bleed ?? 0.35;
    F.uInvert.value = fx.invert ?? 0; F.uMono.value = fx.mono ?? 0; if (fx.monoCol) F.uMonoCol.value.copy(fx.monoCol);
    F.uLift.value.copy(fx.lift ?? new THREE.Color(0, 0, 0));
    F.uGain.value.copy(fx.gain ?? new THREE.Color(1, 1, 1));
    if (fx.fadeCol) F.uFadeCol.value.copy(fx.fadeCol);
    F.uCardA.value = fx.cardA ?? 0;
    if (fx.card) F.tCard.value = fx.card;
    if (this.ss > 1) {
      this.run(this.final, this.finRT);
      const R = this.resolve.u;
      R.tSrc.value = this.finRT.texture; R.uTexel.value.set(1 / w, 1 / h);
      this.run(this.resolve, null);
    } else this.run(this.final, null);
  }
}
