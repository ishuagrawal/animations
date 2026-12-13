// Compositing ("satsuei"): coloured cel outlines, lens depth of field with bokeh, bloom, the
// soft diffusion glow, sun flare and parallel-light leaks, chromatic fringe, grain, grading.
import * as THREE from 'three';
import { makeNormalMaterial } from './cel.js';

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

const LINES = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCol, tNorm;
uniform vec2 uTexel;
uniform float uLineW, uLineDark;
${DEPTH_FN}
float edgeAt(vec2 uv, float d0, vec3 N0, float s) {
  float e = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 o = (k == 0 ? vec2(1, 0) : k == 1 ? vec2(0, 1) : k == 2 ? vec2(0.7, 0.7) : vec2(0.7, -0.7)) * uTexel * s;
    for (int j = 0; j < 2; j++) {
      vec2 q = uv + (j == 0 ? o : -o);
      float d = linD(q);
      vec4 nn = texture2D(tNorm, q);
      // silhouette: the neighbour is clearly farther (we are the near side)
      float rel = (d - d0) / d0;
      e = max(e, smoothstep(0.012, 0.03, rel - 0.0015 / d0 * 4.0));
      // crease: a sharp change of surface direction on the same object
      float crease = (1.0 - dot(N0, nn.rgb * 2.0 - 1.0)) * step(0.001, nn.a) * step(abs(rel), 0.06);
      e = max(e, smoothstep(0.32, 0.55, crease));
    }
  }
  return e;
}
void main() {
  vec3 c = texture2D(tCol, vUv).rgb;
  vec4 n0 = texture2D(tNorm, vUv);
  if (n0.a > 0.001) {
    float d0 = linD(vUv);
    vec3 N0 = n0.rgb * 2.0 - 1.0;
    float e = max(edgeAt(vUv, d0, N0, uLineW), edgeAt(vUv, d0, N0, uLineW * 0.5) * 0.85);
    // line colour: the fill pushed darker and richer (brown on clay, crimson on red, teal on glass)
    vec3 lc = pow(max(c, 0.0), vec3(1.45)) * uLineDark;
    lc = mix(lc, lc * vec3(0.95, 0.75, 0.8), 0.4);
    c = mix(c, lc, e * clamp(n0.a, 0.0, 1.0));
  }
  gl_FragColor = vec4(c, 1.0);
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
  float tot = 1.0;
  float radius = 0.6;
  float ang = 0.0;
  for (int i = 0; i < 160; i++) {
    if (radius >= uMaxCoc) break;
    vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uTexel * radius;
    vec3 sc = texture2D(tCol, tc).rgb;
    float sdp = linD(tc);
    float ss = coc(sdp);
    if (sdp > cd) ss = clamp(ss, 0.0, cs * 2.0);
    float m = smoothstep(radius - 0.5, radius + 0.5, ss);
    acc += mix(acc / tot, sc, m);
    tot += 1.0;
    radius += 0.9 / radius;
    ang += 2.39996;
  }
  gl_FragColor = vec4(acc / tot, cs);
}`;

const DOFMIX = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCol, tBlur;
uniform float uFocus, uAper, uMaxCoc, uHalfScale;
${DEPTH_FN}
void main() {
  vec3 c = texture2D(tCol, vUv).rgb;
  vec4 b = texture2D(tBlur, vUv);
  float d = linD(vUv);
  float cs = clamp(uAper * abs(d - uFocus) / d, 0.0, uMaxCoc) * uHalfScale;
  float m = smoothstep(0.6, 2.2, cs);
  gl_FragColor = vec4(mix(c, b.rgb, m), 1.0);
}`;

const DOWN = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh, uKnee;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tSrc, vUv + uTexel * vec2(-1, -1)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(1, -1)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1, 1)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(1, 1)).rgb;
  c = c * 0.25;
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
uniform sampler2D tSrc, tPrev; uniform vec2 uTexel; uniform float uMix;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tSrc, vUv + uTexel * vec2(-1, 0)).rgb * 2.0;
  c += texture2D(tSrc, vUv + uTexel * vec2(1, 0)).rgb * 2.0;
  c += texture2D(tSrc, vUv + uTexel * vec2(0, -1)).rgb * 2.0;
  c += texture2D(tSrc, vUv + uTexel * vec2(0, 1)).rgb * 2.0;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1, -1)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(1, -1)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1, 1)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(1, 1)).rgb;
  c /= 12.0;
  gl_FragColor = vec4(c + texture2D(tPrev, vUv).rgb * uMix, 1.0);
}`;

const FINAL = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tCol, tBloom, tDiff, tTitle, tNorm;
uniform vec2 uTexel, uSunUV, uRes;
uniform float uBloom, uDiff, uFade, uGrain, uTime, uCA, uVig, uTitleA, uSunVis, uFlare, uSat, uExpo, uLeakAmt;
uniform vec3 uFlareCol, uLift, uGain, uLeakCol;
uniform vec2 uLeakDir;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 shoulder(vec3 c) {
  vec3 k = vec3(0.78);
  vec3 o = k + (1.0 - k) * (1.0 - exp(-(c - k) / (1.0 - k)));
  return mix(c, o, step(k, c));
}
void main() {
  vec2 uv = vUv;
  vec2 dc = uv - 0.5;
  vec3 c;
  c.r = texture2D(tCol, uv + dc * uCA).r;
  c.g = texture2D(tCol, uv).g;
  c.b = texture2D(tCol, uv - dc * uCA).b;
  vec3 bl = texture2D(tBloom, uv).rgb;
  vec3 df = texture2D(tDiff, uv).rgb;
  c *= uExpo;
  c += bl * uBloom;
  // diffusion: a soft screen of the blurred frame — the dreamy glow over everything bright
  vec3 dfl = df * uExpo * uDiff;
  c = 1.0 - (1.0 - clamp(c, 0.0, 4.0)) * (1.0 - clamp(dfl * smoothstep(0.15, 0.9, dot(df, vec3(0.333))), 0.0, 1.0));
  // parallel light: a broad warm wash raking in from the sun's side
  float lk = clamp(dot(uv - 0.5, normalize(uLeakDir)) + 0.5, 0.0, 1.0);
  c += uLeakCol * uLeakAmt * pow(lk, 2.2);
  // sun flare: glow, streak and ghosts mirrored through the centre
  if (uSunVis > 0.001) {
    vec2 a = vec2(uRes.x / uRes.y, 1.0);
    vec2 sp = (uv - uSunUV) * a;
    float g = exp(-length(sp) * 3.6) * 0.35 + exp(-length(sp) * 14.0) * 0.45;
    float streak = exp(-abs(sp.y) * 70.0) * exp(-abs(sp.x) * 1.4) * 0.5;
    vec3 fl = uFlareCol * (g + streak);
    for (int i = 1; i <= 4; i++) {
      float fi = float(i);
      vec2 gp = mix(uSunUV, vec2(0.5), 0.45 * fi);
      gp = 0.5 + (gp - 0.5) * (1.0 - 0.55 * fi);
      float r = 0.025 + 0.02 * fi;
      float ring = smoothstep(r, r * 0.8, length((uv - gp) * a)) * 0.035;
      fl += ring * (fi == 2.0 ? vec3(0.5, 1.0, 0.7) : fi == 3.0 ? vec3(0.6, 0.7, 1.0) : vec3(1.0, 0.7, 0.5));
    }
    c += fl * uSunVis * uFlare;
  }
  c = shoulder(c);
  // grade: lifted, tinted shadows; warm gain; a touch more saturation
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = c * uGain + uLift * (1.0 - c);
  // vignette
  float v = smoothstep(0.95, 0.25, length(dc * vec2(1.0, 0.8)));
  c *= mix(1.0 - uVig, 1.0, v);
  // to display
  c = clamp(c, 0.0, 1.0);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (h(uv * uRes + fract(uTime * 7.31) * 100.0) - 0.5) * uGrain;
  c *= 1.0 - uFade;
  vec4 tt = texture2D(tTitle, uv);
  c = mix(c, tt.rgb, tt.a * uTitleA);
  gl_FragColor = vec4(c, 1.0);
}`;

export class Post {
  constructor(renderer, w, h) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.normalMat = makeNormalMaterial();
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    const nm = this.normalMat;
    this.lineHook = function (r, s, c, g, mat) {
      if (mat === nm) { nm.uniforms.uLine.value = this.userData.line ?? 0; nm.clippingPlanes = this.material?.clippingPlanes ?? null; nm.uniformsNeedUpdate = true; }
    };
    const depthU = () => ({ tDepth: { value: null }, uNear: { value: 0.1 }, uFar: { value: 1000 } });
    this.lines = pass(LINES, { tCol: { value: null }, tNorm: { value: null }, uTexel: { value: new THREE.Vector2() }, uLineW: { value: 1.6 }, uLineDark: { value: 0.5 }, ...depthU() });
    this.dof = pass(DOF, { tCol: { value: null }, uTexel: { value: new THREE.Vector2() }, uFocus: { value: 10 }, uAper: { value: 0 }, uMaxCoc: { value: 12 }, ...depthU() });
    this.dofmix = pass(DOFMIX, { tCol: { value: null }, tBlur: { value: null }, uFocus: { value: 10 }, uAper: { value: 0 }, uMaxCoc: { value: 12 }, uHalfScale: { value: 2 }, ...depthU() });
    this.down = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 0 }, uKnee: { value: 0.3 } });
    this.up = pass(UP, { tSrc: { value: null }, tPrev: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 1 } });
    this.final = pass(FINAL, {
      tCol: { value: null }, tBloom: { value: null }, tDiff: { value: null }, tTitle: { value: null }, tNorm: { value: null },
      uTexel: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() }, uSunUV: { value: new THREE.Vector2() },
      uBloom: { value: 0.5 }, uDiff: { value: 0.35 }, uFade: { value: 0 }, uGrain: { value: 0.018 }, uTime: { value: 0 }, uCA: { value: 0.0025 },
      uVig: { value: 0.22 }, uTitleA: { value: 0 }, uSunVis: { value: 0 }, uFlare: { value: 1 }, uSat: { value: 1.1 }, uExpo: { value: 1 },
      uFlareCol: { value: new THREE.Color(1, 0.8, 0.55) }, uLift: { value: new THREE.Color(0.03, 0.02, 0.06) }, uGain: { value: new THREE.Color(1, 1, 1) },
      uLeakCol: { value: new THREE.Color(1, 0.6, 0.3) }, uLeakDir: { value: new THREE.Vector2(1, 0.3) }, uLeakAmt: { value: 0 },
    });
    const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    blank.needsUpdate = true;
    this.final.u.tTitle.value = blank;
    this.setSize(w, h);
  }
  setSize(w, h) {
    this.w = w; this.h = h;
    const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    for (const k of ['sceneRT', 'normRT', 'lineRT', 'dofRT', 'mixRT']) this[k]?.dispose();
    (this.bl || []).forEach((t) => t.dispose());
    (this.bu || []).forEach((t) => t.dispose());
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.normRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.normRT.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.lineRT = new THREE.WebGLRenderTarget(w, h, HF);
    this.dofRT = new THREE.WebGLRenderTarget(w >> 1, h >> 1, HF);
    this.mixRT = new THREE.WebGLRenderTarget(w, h, HF);
    this.bl = []; this.bu = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 6; i++) {
      this.bl.push(new THREE.WebGLRenderTarget(bw, bh, HF));
      this.bu.push(new THREE.WebGLRenderTarget(bw, bh, HF));
      bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1);
    }
    this.dl = [new THREE.WebGLRenderTarget(w >> 2, h >> 2, HF), new THREE.WebGLRenderTarget(w >> 3, h >> 3, HF), new THREE.WebGLRenderTarget(w >> 4, h >> 4, HF)];
  }
  run(p, target) {
    this.r.setRenderTarget(target ?? null);
    this.r.render(p.s, this.cam);
  }
  // fx: { focus, aper, maxCoc, bloom, diff, fade, grain, ca, vig, sunUV, sunVis, flare, flareCol, lift, gain, sat, expo, leakAmt, leakCol, leakDir, lineW, title }
  render(scene, camera, fx, t) {
    const r = this.r, w = this.w, h = this.h;
    // 1. colour
    camera.layers.enable(0); camera.layers.enable(1); camera.layers.enable(2);
    r.setRenderTarget(this.sceneRT);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, true);
    r.render(scene, camera);
    // 2. normals + outline weights (layer 0 only — sky, particles and glows sit on layer 1)
    scene.traverse((o) => { if (o.isMesh && o.onBeforeRender !== this.lineHook) o.onBeforeRender = this.lineHook; });
    const bg = scene.background;
    scene.background = null;
    scene.overrideMaterial = this.normalMat;
    camera.layers.set(0);
    r.setRenderTarget(this.normRT);
    r.setClearColor(0x8080ff, 0);
    r.clear(true, true, true);
    r.render(scene, camera);
    // glass writes depth only (focus sees it; outlines inside it survive in the normals)
    scene.overrideMaterial = this.depthMat;
    camera.layers.set(2);
    r.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = bg;
    camera.layers.enable(0); camera.layers.enable(1);
    r.setClearColor(0x000000, 1);
    const near = camera.near, far = camera.far, dt = this.normRT.depthTexture;
    for (const p of [this.lines, this.dof, this.dofmix]) { p.u.tDepth.value = dt; p.u.uNear.value = near; p.u.uFar.value = far; }
    // 3. outlines
    const L = this.lines.u;
    L.tCol.value = this.sceneRT.texture; L.tNorm.value = this.normRT.texture;
    L.uTexel.value.set(1 / w, 1 / h); L.uLineW.value = (fx.lineW ?? 1.6) * (h / 1080); L.uLineDark.value = fx.lineDark ?? 0.5;
    this.run(this.lines, this.lineRT);
    // 4. depth of field (half-res gather, mixed back by circle of confusion)
    let src = this.lineRT;
    if ((fx.aper ?? 0) > 0) {
      const D = this.dof.u, scale = (h / 1080) * 0.5;
      D.tCol.value = this.lineRT.texture; D.uTexel.value.set(2 / w, 2 / h);
      D.uFocus.value = fx.focus ?? 10; D.uAper.value = fx.aper * scale; D.uMaxCoc.value = (fx.maxCoc ?? 14) * scale;
      this.run(this.dof, this.dofRT);
      const M = this.dofmix.u;
      M.tCol.value = this.lineRT.texture; M.tBlur.value = this.dofRT.texture;
      M.uFocus.value = D.uFocus.value; M.uAper.value = D.uAper.value; M.uMaxCoc.value = D.uMaxCoc.value; M.uHalfScale.value = 2;
      this.run(this.dofmix, this.mixRT);
      src = this.mixRT;
    }
    // 5. bloom (thresholded) and diffusion (whole frame) chains
    const Dn = this.down.u, Up = this.up.u;
    let prev = src;
    for (let i = 0; i < this.bl.length; i++) {
      Dn.tSrc.value = prev.texture; Dn.uTexel.value.set(1 / prev.width, 1 / prev.height);
      Dn.uThresh.value = i === 0 ? (fx.thresh ?? 1.0) : 0; Dn.uKnee.value = 0.35;
      this.run(this.down, this.bl[i]);
      prev = this.bl[i];
    }
    let acc = this.bl[this.bl.length - 1];
    for (let i = this.bl.length - 2; i >= 0; i--) {
      Up.tSrc.value = acc.texture; Up.tPrev.value = this.bl[i].texture; Up.uTexel.value.set(1 / acc.width, 1 / acc.height); Up.uMix.value = 1;
      this.run(this.up, this.bu[i]);
      acc = this.bu[i];
    }
    prev = src;
    for (let i = 0; i < this.dl.length; i++) {
      Dn.tSrc.value = prev.texture; Dn.uTexel.value.set(1.5 / prev.width, 1.5 / prev.height); Dn.uThresh.value = 0;
      this.run(this.down, this.dl[i]);
      prev = this.dl[i];
    }
    // 6. final
    const F = this.final.u;
    F.tCol.value = src.texture; F.tBloom.value = acc.texture; F.tDiff.value = this.dl[1].texture; F.tNorm.value = this.normRT.texture;
    F.uTexel.value.set(1 / w, 1 / h); F.uRes.value.set(w, h); F.uTime.value = t;
    F.uBloom.value = fx.bloom ?? 0.45; F.uDiff.value = fx.diff ?? 0.3; F.uFade.value = fx.fade ?? 0; F.uGrain.value = fx.grain ?? 0.016;
    F.uCA.value = fx.ca ?? 0.0022; F.uVig.value = fx.vig ?? 0.2; F.uSat.value = fx.sat ?? 1.16; F.uExpo.value = fx.expo ?? 1;
    F.uSunVis.value = fx.sunVis ?? 0; F.uFlare.value = fx.flare ?? 1;
    if (fx.sunUV) F.uSunUV.value.set(fx.sunUV[0], fx.sunUV[1]);
    if (fx.flareCol) F.uFlareCol.value.copy(fx.flareCol);
    if (fx.lift) F.uLift.value.copy(fx.lift);
    if (fx.gain) F.uGain.value.copy(fx.gain);
    if (fx.leakCol) F.uLeakCol.value.copy(fx.leakCol);
    if (fx.leakDir) F.uLeakDir.value.set(fx.leakDir[0], fx.leakDir[1]);
    F.uLeakAmt.value = fx.leakAmt ?? 0;
    F.uTitleA.value = fx.titleA ?? 0;
    if (fx.title) F.tTitle.value = fx.title;
    this.run(this.final, null);
  }
}
