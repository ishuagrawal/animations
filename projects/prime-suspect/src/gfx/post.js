// The "print press": ink lines and rim light, bloom, then off-register colour,
// Ben-Day screen, glitch, speed lines, grain and the 2D lettering layer.
import * as THREE from 'three';
import { G, MIRROR } from './materials.js';

const VS = /* glsl */`
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const pass = (frag, uniforms) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: VS,
  fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;\n' + frag,
  uniforms, depthTest: false, depthWrite: false,
});

const INK = /* glsl */`
uniform sampler2D tColor, tND;
uniform vec2 uRes;
uniform float uInk, uRimW, uRimOn, uTime;
uniform vec3 uInkCol, uRimA, uRimB;
uniform vec2 uOffA, uOffB;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec2 px = 1.0 / uRes;
  vec4 c = texture(tColor, vUv);
  vec4 nd = texture(tND, vUv);
  float d = nd.a;
  // wobbling line weight, redrawn on twos
  vec2 cell = floor(vUv * uRes / 7.0);
  float j = h21(cell + floor(uTime * 12.0));
  float w = 1.15 + j * .7;
  float dd = 0.0, dn = 0.0;
  vec2 dirs[4] = vec2[](vec2(1, 0), vec2(0, 1), vec2(.7, .7), vec2(-.7, .7));
  for (int i = 0; i < 4; i++) {
    vec4 a = texture(tND, vUv + dirs[i] * px * w);
    vec4 b = texture(tND, vUv - dirs[i] * px * w);
    dd = max(dd, abs(a.a + b.a - 2.0 * d) / max(d, .1));
    dn = max(dn, 1.0 - dot(a.rgb, b.rgb));
  }
  float edge = max(smoothstep(.018, .05, dd), smoothstep(.35, .75, dn) * .8);
  edge *= step(d, 2500.0);
  edge *= clamp(dot(nd.rgb, nd.rgb), 0.0, 1.0);
  float lum = dot(c.rgb, vec3(.3, .55, .15));
  edge *= 1.0 - smoothstep(.8, 1.4, lum);
  edge *= 1.0 - smoothstep(220.0, 520.0, d) * .8;
  vec3 col = mix(c.rgb, uInkCol, edge * uInk);

  // graphic rim: where the neighbour toward the light is far behind us
  if (c.a > .5 && uRimOn > 0.0) {
    float wpx = uRimW;
    vec4 a = texture(tColor, vUv + uOffA * px * wpx);
    float ad = texture(tND, vUv + uOffA * px * wpx).a;
    vec4 b = texture(tColor, vUv + uOffB * px * wpx);
    float bd = texture(tND, vUv + uOffB * px * wpx).a;
    float ra = max(1.0 - step(.5, a.a), step(d * .035 + .6, ad - d));
    float rb = max(1.0 - step(.5, b.a), step(d * .035 + .6, bd - d));
    col = mix(col, uRimA * 1.55, ra * uRimOn);
    col = mix(col, uRimB * 1.55, rb * (1.0 - ra) * uRimOn);
    // thin second line inside the rim, like an inked highlight
    vec4 a2 = texture(tColor, vUv + uOffA * px * wpx * 2.1);
    col = mix(col, col + uRimA * .55, (1.0 - step(.5, a2.a)) * (1.0 - ra) * uRimOn * step(.5, fract((gl_FragCoord.x - gl_FragCoord.y) / 6.0)));
  }
  o = vec4(col, d <= 0.0 ? 5000.0 : d);
}`;

// Oil-paint pass for the far world: four-quadrant Kuwahara with a wandering brush angle.
const PAINT = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uRes; uniform float uAmt, uNear, uFar, uRad, uTime;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec4 src = texture(tSrc, vUv);
  float w = smoothstep(uNear, uFar, src.a) * uAmt;
  if (w < .01) { o = src; return; }
  float ang = -.5 + (vnoise(vUv * vec2(18.0, 11.0)) - .5) * 2.2;
  mat2 rot = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  vec2 px = 1.0 / uRes;
  vec3 m[4]; vec3 s[4];
  for (int k = 0; k < 4; k++) { m[k] = vec3(0.0); s[k] = vec3(0.0); }
  for (int j = 0; j <= 4; j++) for (int i = 0; i <= 4; i++) {
    vec2 d = vec2(float(i), float(j) * .55) * uRad / 4.0;
    for (int k = 0; k < 4; k++) {
      vec2 q = d * vec2((k == 1 || k == 3) ? -1.0 : 1.0, k >= 2 ? -1.0 : 1.0);
      vec3 c = texture(tSrc, vUv + rot * q * px).rgb;
      m[k] += c; s[k] += c * c;
    }
  }
  float best = 1e9; vec3 res = src.rgb;
  for (int k = 0; k < 4; k++) {
    m[k] /= 25.0;
    vec3 v = abs(s[k] / 25.0 - m[k] * m[k]);
    float sv = v.r + v.g + v.b;
    if (sv < best) { best = sv; res = m[k]; }
  }
  // dry-brush ridges
  float ridge = vnoise((rot * (vUv * uRes)) * vec2(.05, .45)) - .5;
  res *= 1.0 + ridge * .16;
  o = vec4(mix(src.rgb, res, w), src.a);
}`;

const BRIGHT = /* glsl */`
uniform sampler2D tSrc; uniform float uTh;
void main() {
  vec3 c = texture(tSrc, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(uTh, uTh + .55, l), 1.0);
}`;

const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uPx;
void main() {
  vec3 s = texture(tSrc, vUv).rgb * .25;
  s += (texture(tSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(tSrc, vUv + uPx * vec2(1, -1)).rgb +
        texture(tSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(tSrc, vUv + uPx * vec2(1, 1)).rgb) * .1875;
  o = vec4(s, 1.0);
}`;

const UP = /* glsl */`
uniform sampler2D tSrc, tAdd; uniform vec2 uPx;
void main() {
  vec3 s = texture(tSrc, vUv).rgb * 4.0;
  s += (texture(tSrc, vUv + uPx * vec2(-1, 0)).rgb + texture(tSrc, vUv + uPx * vec2(1, 0)).rgb +
        texture(tSrc, vUv + uPx * vec2(0, -1)).rgb + texture(tSrc, vUv + uPx * vec2(0, 1)).rgb) * 2.0;
  s += texture(tSrc, vUv + uPx * vec2(-1, -1)).rgb + texture(tSrc, vUv + uPx * vec2(1, -1)).rgb +
       texture(tSrc, vUv + uPx * vec2(-1, 1)).rgb + texture(tSrc, vUv + uPx * vec2(1, 1)).rgb;
  o = vec4(texture(tAdd, vUv).rgb + s / 16.0, 1.0);
}`;

const FINAL = /* glsl */`
uniform sampler2D tScene, tBloom, tOver;
uniform vec2 uRes, uSpeedC, uShake;
uniform float uTime, uFocus, uRange, uMis, uCA, uBloom, uAnam, uExposure, uSat, uContrast, uHalf, uGrain, uVig;
uniform float uGlitch, uSpeed, uZoom, uPaint, uImpact, uInvert, uFlash, uBlack, uSmear, uOverCA, uLetter;
uniform vec3 uLift, uFlashCol, uSpeedCol, uImpA, uImpB, uImpC;
uniform vec2 uSmearDir;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float lumf(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }

void main() {
  vec2 px = 1.0 / uRes;
  float t12 = floor(uTime * 12.0);
  vec2 uv = vUv + uShake * px;
  float aspect = uRes.x / uRes.y;

  // glitch: torn rows and displaced blocks
  float torn = 0.0;
  if (uGlitch > 0.0) {
    float row = floor(uv.y * mix(9.0, 38.0, h21(vec2(t12, 2.0))));
    float on = step(1.0 - uGlitch * .55, h21(vec2(row, t12)));
    uv.x += on * (h21(vec2(row, t12 + 7.0)) - .5) * .16 * uGlitch;
    vec2 bl = floor(uv * vec2(22.0, 13.0));
    float b = step(1.0 - uGlitch * .14, h21(bl + t12 * 1.7));
    uv += b * (vec2(h21(bl + 3.0), h21(bl + 9.0)) - .5) * .09;
    torn = max(on, b);
  }
  // painterly drag: strokes pull the picture along a diagonal
  if (uPaint > 0.0) {
    vec2 q = mat2(.94, -.34, .34, .94) * (uv * vec2(aspect, 1.0));
    float n1 = vnoise(q * vec2(14.0, 85.0));
    float n2 = vnoise(q * vec2(9.0, 52.0) + 7.0);
    uv += vec2(n1 - .5, (n2 - .5) * .35) * uPaint * .016;
  }

  vec4 s = texture(tScene, uv);
  // off-register printing grows with distance from the focal plane
  float coc = clamp((abs(s.a - uFocus) - uRange * .35) / max(uRange, .01), 0.0, 1.0);
  float nearD = min(texture(tScene, uv + vec2(18, 0) * px).a, texture(tScene, uv - vec2(18, 0) * px).a);
  float cocN = clamp((uFocus - nearD - uRange * .35) / max(uRange, .01), 0.0, 1.0);
  coc = max(coc, cocN * .8);
  vec2 off = vec2(1.0, .35) * coc * uMis * px;
  vec2 rad = (uv - .5) * dot(uv - .5, uv - .5) * uCA;
  vec2 gOff = vec2(torn * .018 * uGlitch, 0.0);
  vec3 c;
  c.r = texture(tScene, uv + off + rad + gOff).r;
  c.g = s.g;
  c.b = texture(tScene, uv - off - rad - gOff).b;
  if (coc > .02 && uMis > 0.0) {
    vec2 o2 = off * 1.9;
    vec3 ghost = vec3(0.0);
    ghost += texture(tScene, uv + o2).rgb + texture(tScene, uv - o2).rgb;
    ghost += texture(tScene, uv + vec2(-o2.y, o2.x) * 1.6).rgb + texture(tScene, uv - vec2(-o2.y, o2.x) * 1.6).rgb;
    c = mix(c, ghost * .25, coc * .34);
  }
  if (uZoom > 0.0) {
    vec3 acc = c; float wsum = 1.0;
    vec2 dir = (uSpeedC - uv) * uZoom;
    for (int i = 1; i <= 10; i++) {
      float k = float(i) / 10.0;
      float jit = h21(gl_FragCoord.xy + t12) * .08;
      vec3 sm = texture(tScene, uv + dir * (k + jit) * .12).rgb;
      float w = 1.0 - k * .6;
      acc += sm * w; wsum += w;
    }
    float r = smoothstep(.08, .55, length((uv - uSpeedC) * vec2(aspect, 1.0)));
    c = mix(c, acc / wsum, r);
  }
  if (uSmear > 0.0) {
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 9; i++) acc += texture(tScene, uv + uSmearDir * (float(i) / 8.0 - .5) * uSmear * px).rgb;
    c = mix(c, acc / 9.0, .85);
  }

  // bloom with its own colour fringe, plus a horizontal anamorphic streak
  vec2 bo = (uv - .5) * .012;
  vec3 bl = vec3(texture(tBloom, uv + bo).r, texture(tBloom, uv).g, texture(tBloom, uv - bo).b);
  c += bl * uBloom;
  if (uAnam > 0.0) {
    vec3 a = vec3(0.0);
    for (int i = -12; i <= 12; i++) {
      float k = float(i);
      a += texture(tBloom, uv + vec2(k * 17.0 * px.x, 0.0)).rgb * exp(-abs(k) * .22);
    }
    c += a * vec3(.35, .6, 1.0) * uAnam * .11;
  }

  c *= uExposure;
  // soft shoulder that keeps neon saturated
  vec3 over = max(c - .82, 0.0);
  c = min(c, vec3(.82)) + (1.0 - exp(-over * 1.7)) * .2;
  c += max(max(over.r, max(over.g, over.b)) - .7, 0.0) * .09;
  float l = lumf(c);
  c = mix(vec3(l), c, uSat);
  c = (c - .5) * uContrast + .5;
  c = max(c, 0.0);
  c += uLift * (1.0 - smoothstep(0.0, .42, l));

  // Ben-Day screen across the midtones
  if (uHalf > 0.0) {
    float ang = .35;
    vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * gl_FragCoord.xy / 6.0;
    float dotd = length(fract(q) - .5);
    float L = lumf(c);
    float band = smoothstep(.04, .2, L) * (1.0 - smoothstep(.5, .85, L));
    float r = mix(.46, .18, smoothstep(.1, .7, L));
    float dm = 1.0 - smoothstep(r - .1, r + .1, dotd);
    c *= 1.0 + (dm - .42) * uHalf * band;
  }

  // speed lines
  if (uSpeed > 0.0) {
    vec2 p = (vUv - uSpeedC) * vec2(aspect, 1.0);
    float ang = atan(p.y, p.x) / 6.2831853;
    float bins = 190.0;
    float id = floor(ang * bins);
    float seed = h21(vec2(id, t12));
    float f = abs(fract(ang * bins) - .5) * 2.0;
    float thin = 1.0 - smoothstep(.1, .1 + seed * .8, f);
    float r = length(p);
    float start = .32 + h21(vec2(id, t12 + 3.0)) * .5;
    float line = thin * smoothstep(start, start + .25, r) * step(.55, seed);
    c = mix(c, uSpeedCol, line * uSpeed);
  }

  // impact frame: slam the picture into three inks
  if (uImpact > 0.0) {
    float L = lumf(c) + (h21(floor(gl_FragCoord.xy / 3.0) + t12) - .5) * .09;
    vec3 flat3 = L < .17 ? uImpA : (L < .46 ? uImpB : uImpC);
    c = mix(c, flat3, uImpact);
  }
  c = mix(c, 1.0 - c, uInvert);
  c = mix(c, uFlashCol, uFlash);

  // lettering layer, printed slightly off-register too
  vec2 oo = vec2(uOverCA * px.x, 0.0);
  vec4 ov = texture(tOver, vUv + uShake * px * .4);
  vec4 ovr = texture(tOver, vUv + uShake * px * .4 + oo);
  vec4 ovb = texture(tOver, vUv + uShake * px * .4 - oo);
  c = c * (1.0 - ov.a) + vec3(ovr.r * ovr.a, ov.g * ov.a, ovb.b * ovb.a);
  c += vec3(ovr.a * ovr.r * (1.0 - ov.a), 0.0, ovb.a * ovb.b * (1.0 - ov.a)) * .6;

  float v = length((vUv - .5) * vec2(1.05, 1.2));
  c *= 1.0 - smoothstep(.42, .95, v) * uVig;
  float g = h21(gl_FragCoord.xy + floor(uTime * 24.0) * 17.0) - .5;
  float paper = vnoise(gl_FragCoord.xy / 2.6) - .5;
  c += (g * .7 + paper * .5) * uGrain;
  c *= 1.0 - uBlack;
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export const POST_DEFAULTS = {
  focus: 40, range: 40, mis: 9, ca: .012, bloom: .85, bloomTh: .78, anam: 0, exposure: 1, sat: 1.12, contrast: 1.06,
  lift: [.012, .004, .035], half: .22, grain: .042, vig: .5, glitch: 0, speed: 0, speedC: [.5, .5], speedCol: '#ffffff',
  zoom: 0, paint: 0, impact: 0, impA: '#05030f', impB: '#ff1f5a', impC: '#ffffff', invert: 0, flash: 0, flashCol: '#ffffff',
  black: 0, shake: [0, 0], smear: 0, smearDir: [1, 0], overCA: 2.2, ink: .9, inkCol: '#07041a', rim: 1, rimW: 5,
  oil: 0, oilNear: 40, oilFar: 140, oilRad: 7, mirror: null,
};

export class Press {
  constructor(renderer, w, h, overlayCanvas) {
    this.r = renderer;
    this.w = w; this.h = h;
    const half = THREE.HalfFloatType;
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { count: 2, samples: 4, type: half });
    this.rtInk = new THREE.WebGLRenderTarget(w, h, { type: half, depthBuffer: false });
    this.mips = []; this.ups = [];
    let mw = w >> 1, mh = h >> 1;
    for (let i = 0; i < 6; i++) {
      this.mips.push(new THREE.WebGLRenderTarget(mw, mh, { type: half, depthBuffer: false }));
      this.ups.push(new THREE.WebGLRenderTarget(mw, mh, { type: half, depthBuffer: false }));
      mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1);
    }
    this.overTex = new THREE.CanvasTexture(overlayCanvas);
    this.overTex.minFilter = THREE.LinearFilter;
    this.overTex.generateMipmaps = false;

    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene = new THREE.Scene(); this.scene.add(this.quad);

    const V2 = (x = 0, y = 0) => ({ value: new THREE.Vector2(x, y) });
    const F = (x = 0) => ({ value: x });
    const C = () => ({ value: new THREE.Color() });
    this.ink = pass(INK, {
      tColor: { value: this.rtScene.textures[0] }, tND: { value: this.rtScene.textures[1] }, uRes: V2(w, h),
      uInk: F(.9), uRimW: F(5), uRimOn: F(1), uTime: G.uTime, uInkCol: C(), uRimA: G.uRimA, uRimB: G.uRimB,
      uOffA: V2(), uOffB: V2(),
    });
    this.rtPaint = new THREE.WebGLRenderTarget(w, h, { type: half, depthBuffer: false });
    this.paint = pass(PAINT, { tSrc: { value: this.rtInk.texture }, uRes: V2(w, h), uAmt: F(0), uNear: F(40), uFar: F(140), uRad: F(7), uTime: G.uTime });
    this.rtMirror = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: half, samples: 2 });
    MIRROR.tex.value = this.rtMirror.texture;
    this.mirrorCam = new THREE.PerspectiveCamera();
    this.bright = pass(BRIGHT, { tSrc: { value: this.rtInk.texture }, uTh: F(.8) });
    this.down = pass(DOWN, { tSrc: { value: null }, uPx: V2() });
    this.up = pass(UP, { tSrc: { value: null }, tAdd: { value: null }, uPx: V2() });
    const u = {
      tScene: { value: this.rtInk.texture }, tBloom: { value: this.ups[0].texture }, tOver: { value: this.overTex },
      uRes: V2(w, h), uSpeedC: V2(), uShake: V2(), uSmearDir: V2(), uTime: G.uTime,
      uLift: { value: new THREE.Vector3() }, uFlashCol: C(), uSpeedCol: C(), uImpA: C(), uImpB: C(), uImpC: C(),
    };
    for (const n of ['uFocus', 'uRange', 'uMis', 'uCA', 'uBloom', 'uAnam', 'uExposure', 'uSat', 'uContrast', 'uHalf', 'uGrain',
      'uVig', 'uGlitch', 'uSpeed', 'uZoom', 'uPaint', 'uImpact', 'uInvert', 'uFlash', 'uBlack', 'uSmear', 'uOverCA', 'uLetter']) u[n] = F(0);
    this.final = pass(FINAL, u);
  }

  draw(mat, target) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }

  // the scene as seen from under the floor, for wet reflections
  reflect(scene, camera, y) {
    const vc = this.mirrorCam;
    camera.updateMatrixWorld(true);
    const pos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const fwd = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    const flip = v => { v.y = 2 * y - v.y; return v; };
    const target = flip(pos.clone().add(fwd));
    vc.position.copy(flip(pos.clone()));
    vc.up.set(up.x, -up.y, up.z);
    vc.lookAt(target);
    vc.near = camera.near; vc.far = camera.far;
    vc.updateMatrixWorld(true);
    vc.projectionMatrix.copy(camera.projectionMatrix);
    MIRROR.mat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
      .multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    const hidden = [];
    scene.traverse(o => { if (o.userData.noReflect && o.visible) { o.visible = false; hidden.push(o); } });
    this.r.setRenderTarget(this.rtMirror);
    this.r.setClearColor(0x000000, 0);
    this.r.clear();
    this.r.render(scene, vc);
    hidden.forEach(o => { o.visible = true; });
  }

  render(scene, camera, p) {
    const r = this.r;
    if (p.mirror !== null) this.reflect(scene, camera, p.mirror);
    r.setRenderTarget(this.rtScene);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, camera);

    const ik = this.ink.uniforms;
    ik.uInk.value = p.ink;
    ik.uInkCol.value.set(p.inkCol);
    ik.uRimOn.value = p.rim;
    ik.uRimW.value = p.rimW;
    // screen-space directions of the two rim lights
    const toScreen = (d, out) => {
      const v = d.clone().transformDirection(camera.matrixWorldInverse);
      out.set(v.x, v.y);
      if (out.lengthSq() < .04) out.set(v.x < 0 ? -1 : 1, .4);
      out.normalize();
    };
    toScreen(G.uRimDirA.value, ik.uOffA.value);
    toScreen(G.uRimDirB.value, ik.uOffB.value);
    this.draw(this.ink, this.rtInk);

    let scenePic = this.rtInk.texture;
    if (p.oil > 0) {
      const u2 = this.paint.uniforms;
      u2.uAmt.value = p.oil; u2.uNear.value = p.oilNear; u2.uFar.value = p.oilFar; u2.uRad.value = p.oilRad;
      this.draw(this.paint, this.rtPaint);
      scenePic = this.rtPaint.texture;
    }
    this.bright.uniforms.tSrc.value = scenePic;
    this.final.uniforms.tScene.value = scenePic;
    this.bright.uniforms.uTh.value = p.bloomTh;
    this.draw(this.bright, this.mips[0]);
    for (let i = 1; i < this.mips.length; i++) {
      this.down.uniforms.tSrc.value = this.mips[i - 1].texture;
      this.down.uniforms.uPx.value.set(1 / this.mips[i - 1].width, 1 / this.mips[i - 1].height);
      this.draw(this.down, this.mips[i]);
    }
    let src = this.mips[this.mips.length - 1].texture;
    for (let i = this.mips.length - 2; i >= 0; i--) {
      this.up.uniforms.tSrc.value = src;
      this.up.uniforms.tAdd.value = this.mips[i].texture;
      this.up.uniforms.uPx.value.set(1.4 / this.mips[i].width, 1.4 / this.mips[i].height);
      this.draw(this.up, this.ups[i]);
      src = this.ups[i].texture;
    }

    this.overTex.needsUpdate = true;
    const u = this.final.uniforms;
    u.uFocus.value = p.focus; u.uRange.value = p.range; u.uMis.value = p.mis; u.uCA.value = p.ca;
    u.uBloom.value = p.bloom * .42; u.uAnam.value = p.anam; u.uExposure.value = p.exposure; u.uSat.value = p.sat;
    u.uContrast.value = p.contrast; u.uHalf.value = p.half; u.uGrain.value = p.grain; u.uVig.value = p.vig;
    u.uGlitch.value = p.glitch; u.uSpeed.value = p.speed; u.uZoom.value = p.zoom; u.uPaint.value = p.paint;
    u.uImpact.value = p.impact; u.uInvert.value = p.invert; u.uFlash.value = p.flash; u.uBlack.value = p.black;
    u.uSmear.value = p.smear; u.uOverCA.value = p.overCA;
    u.uSmearDir.value.set(...p.smearDir);
    u.uSpeedC.value.set(...p.speedC);
    u.uShake.value.set(...p.shake);
    u.uLift.value.set(...p.lift);
    u.uFlashCol.value.set(p.flashCol); u.uSpeedCol.value.set(p.speedCol);
    u.uImpA.value.set(p.impA); u.uImpB.value.set(p.impB); u.uImpC.value.set(p.impC);
    this.draw(this.final, null);
  }
}
