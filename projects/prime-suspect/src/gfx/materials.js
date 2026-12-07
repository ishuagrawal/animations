// Print-comic materials: banded light, Ben-Day dots in the terminator, hard neon rims.
// Every material writes colour (a = "gets a screen-space rim") and view normal + linear depth.
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;   // colours are authored as they should appear

export const col = hex => new THREE.Color(hex);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// One lighting rig shared by every material; each shot rewrites it.
export const G = {
  uTime: { value: 0 },
  uKeyDir: { value: v3(-.4, .7, .6).normalize() },
  uKeyCol: { value: col('#ffffff') },
  uShade: { value: col('#241b5c') },
  uAmb: { value: col('#0a0820') },
  uRimA: { value: col('#ff1fb4') },
  uRimB: { value: col('#19e6ff') },
  uRimDirA: { value: v3(-1, .35, -.2).normalize() },
  uRimDirB: { value: v3(1, .1, -.3).normalize() },
  uPLPos: { value: [v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0)] },
  uPLCol: { value: [col('#000000'), col('#000000'), col('#000000'), col('#000000')] },
  uPLRange: { value: [1, 1, 1, 1] },
  uFogCol: { value: col('#150b3a') },
  uFogNear: { value: 60 },
  uFogFar: { value: 600 },
  uFogLowCol: { value: col('#2a2a9a') },
  uFogLowY: { value: -1e5 },
  uFogLowH: { value: 80 },
};

// planar reflection shared by wet floors; the press renders it before the main pass
export const MIRROR = { tex: { value: null }, mat: { value: new THREE.Matrix4() } };

// Rain-slick surface that mirrors the real scene, smeared and rippled.
export function mirrorFloor(o = {}) {
  const { base = '#0c0a24', tint = '#ffffff', strength = 1, rough = 1, lanes = 0, laneColor = '#8a7ab8', curb = 0, tiles = 0 } = o;
  const m = custom(/* glsl */`
    uniform sampler2D uRefl; uniform mat4 uReflMat; uniform vec3 uBase, uTint, uLane;
    uniform float uStr, uRough, uLanes, uCurb, uTiles;
    void main() {
      vec2 q = vW.xz;
      float n = vnoise(q * .45) * .6 + vnoise(q * 1.9) * .4;
      float puddle = smoothstep(.36, .6, vnoise(q * .075 + 4.0) * .8 + vnoise(q * .27) * .25);
      vec4 pr = uReflMat * vec4(vW, 1.0);
      vec2 uv = pr.xy / pr.w;
      vec2 rip = vec2(vnoise(q * vec2(.9, 3.2) + uTime * .7) - .5, vnoise(q * vec2(1.3, 2.4) - uTime * .9) - .5);
      uv += rip * vec2(.006, .02) * uRough * (1.25 - puddle);
      vec3 acc = vec3(0.0); float ws = 0.0;
      float spread = mix(.0105, .0022, puddle) * uRough;
      for (int i = -5; i <= 5; i++) {
        float w = 1.0 - abs(float(i)) / 6.0;
        float jit = (h21(gl_FragCoord.xy + float(i)) - .5) * .6;
        acc += texture(uRefl, uv + vec2((h21(vec2(float(i), 3.0)) - .5) * .002, (float(i) + jit) * spread)).rgb * w;
        ws += w;
      }
      vec3 refl = acc / ws;
      vec3 V = normalize(cameraPosition - vW);
      float fres = .35 + .65 * pow(1.0 - max(V.y, 0.0), 3.0);
      vec3 c = uBase * (.65 + .7 * n);
      if (uLanes > 0.0) {
        float lane = step(abs(fract(q.y / uLanes) - .5), .016) * step(.42, fract(q.x / 9.0));
        float edge = step(abs(abs(q.y) - uLanes * 1.5), .22);
        c = mix(c, uLane, max(lane, edge) * (.75 - .3 * puddle));
      }
      if (uCurb > 0.0 && q.y < -uCurb) {
        vec2 t = abs(fract(q / 2.4) - .5);
        c = c * 1.5 + .015;
        c *= 1.0 - smoothstep(.46, .49, max(t.x, t.y)) * .55;
        c += vec3(.1, .09, .18) * step(abs(q.y + uCurb), .35);
      }
      if (uTiles > 0.0) {
        vec2 t = abs(fract(q / uTiles) - .5);
        c *= 1.0 - smoothstep(.47, .495, max(t.x, t.y)) * .5;
      }
      c = shadeToon(c, vec3(0.0, 1.0, 0.0), vW, .6, 0.0);
      c += refl * uTint * uStr * fres * (.38 + .72 * puddle);
      c *= 1.0 - .22 * smoothstep(.74, .8, vnoise(q * 1.3));
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      writeND(vW, vec3(0.0, 1.0, 0.0));
    }`, {
    uRefl: MIRROR.tex, uReflMat: MIRROR.mat, uBase: { value: col(base) }, uTint: { value: col(tint) }, uLane: { value: col(laneColor) },
    uStr: { value: strength }, uRough: { value: rough }, uLanes: { value: lanes }, uCurb: { value: curb }, uTiles: { value: tiles },
  });
  m.userData.keepTextures = true;
  return m;
}

export function setLight(o = {}) {
  const d = {
    key: '#fff2e8', keyDir: [-.4, .7, .6], shade: '#2a1d66', amb: '#0a0820',
    rimA: '#ff1fb4', rimB: '#19e6ff', rimDirA: [-1, .35, -.2], rimDirB: [1, .1, -.3],
    fog: '#150b3a', near: 60, far: 600, lowFog: '#2a2a9a', lowY: -1e5, lowH: 80, points: [],
    ...o,
  };
  G.uKeyCol.value.set(d.key);
  G.uKeyDir.value.set(...d.keyDir).normalize();
  G.uShade.value.set(d.shade);
  G.uAmb.value.set(d.amb);
  G.uRimA.value.set(d.rimA);
  G.uRimB.value.set(d.rimB);
  G.uRimDirA.value.set(...d.rimDirA).normalize();
  G.uRimDirB.value.set(...d.rimDirB).normalize();
  G.uFogCol.value.set(d.fog);
  G.uFogNear.value = d.near;
  G.uFogFar.value = d.far;
  G.uFogLowCol.value.set(d.lowFog);
  G.uFogLowY.value = d.lowY;
  G.uFogLowH.value = d.lowH;
  for (let i = 0; i < 4; i++) setPoint(i, ...(d.points[i] || [[0, 0, 0], '#000000', 1]));
}
export function setPoint(i, pos, color, range, intensity = 1) {
  G.uPLPos.value[i].set(...pos);
  G.uPLCol.value[i].set(color).multiplyScalar(intensity);
  G.uPLRange.value[i] = range;
}

const VERT = /* glsl */`
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec2 vUv; out vec3 vTint;
#ifdef USE_AINFO
in vec4 aInfo; out vec4 vInfo; out vec3 vScale;
#endif
void main() {
  vec3 p = position; vec3 n = normal;
  mat4 m = modelMatrix;
  vTint = vec3(1.0);
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vTint = instanceColor;
  #endif
  #ifdef USE_AINFO
    vInfo = aInfo;
    vScale = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz));
  #endif
  vec4 w = m * vec4(p, 1.0);
  vW = w.xyz;
  mat3 nm = mat3(m);
  vec3 s2 = vec3(dot(nm[0], nm[0]), dot(nm[1], nm[1]), dot(nm[2], nm[2]));
  vN = normalize(nm * (n / s2));
  vL = p; vLN = n; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const COMMON = /* glsl */`
precision highp float;
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oNormal;
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vLN; in vec2 vUv; in vec3 vTint;
uniform float uTime;
uniform vec3 uKeyDir, uKeyCol, uShade, uAmb, uRimA, uRimB, uRimDirA, uRimDirB;
uniform vec3 uPLPos[4]; uniform vec3 uPLCol[4]; uniform float uPLRange[4];
uniform vec3 uFogCol, uFogLowCol; uniform float uFogNear, uFogFar, uFogLowY, uFogLowH;

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// screen-space Ben-Day dot: 1 inside a dot of the given coverage
float benday(float coverage, float cell, float ang) {
  float c = cos(ang), s = sin(ang);
  vec2 q = mat2(c, -s, s, c) * gl_FragCoord.xy / cell;
  float d = length(fract(q) - .5);
  float r = sqrt(clamp(coverage, 0.0, 1.0)) * .62;
  return 1.0 - smoothstep(r - .09, r + .09, d);
}
vec3 fogged(vec3 c, vec3 P, float amt) {
  float d = length(P - cameraPosition);
  float f = smoothstep(uFogNear, uFogFar, d);
  float low = clamp((uFogLowY - P.y) / uFogLowH, 0.0, 1.0);
  c = mix(c, uFogLowCol, low * .85 * amt);
  return mix(c, uFogCol, f * amt);
}
void writeND(vec3 P, vec3 N) {
  vec4 vp = viewMatrix * vec4(P, 1.0);
  oNormal = vec4(normalize(mat3(viewMatrix) * N), -vp.z);
}
// banded comic lighting shared by solid materials
vec3 shadeToon(vec3 base, vec3 N, vec3 P, float dots, float rimAmt) {
  vec3 V = normalize(cameraPosition - P);
  float ndl = dot(N, uKeyDir);
  float lit = smoothstep(.02, .10, ndl);
  float hi = smoothstep(.70, .76, ndl);
  vec3 shadow = base * uShade * 1.25 + uAmb * .6;
  vec3 c = mix(shadow, base * uKeyCol, lit);
  c += base * uKeyCol * hi * .18;
  // dot gradation across the terminator
  float term = 1.0 - smoothstep(0.0, .55, abs(ndl - .12));
  c = mix(c, shadow * .8, benday(term * .55, 7.0, .38) * (1.0 - hi) * dots);
  // cross-hatching deep in the shadows
  float deep = smoothstep(.05, -.45, ndl);
  float hatch = smoothstep(.62, .8, abs(fract((gl_FragCoord.x + gl_FragCoord.y) / 9.0) - .5) * 2.0);
  c *= 1.0 - deep * hatch * .28 * dots;
  for (int i = 0; i < 4; i++) {
    vec3 L = uPLPos[i] - P; float d = length(L);
    float att = clamp(1.0 - d / uPLRange[i], 0.0, 1.0); att *= att;
    float k = dot(N, L / max(d, .001));
    float band = smoothstep(.04, .14, k) * .75 + smoothstep(.62, .7, k) * .35;
    c += (base * .8 + .12) * uPLCol[i] * band * att;
  }
  float fres = 1.0 - max(dot(N, V), 0.0);
  float edge = smoothstep(.62, .7, fres) * (1.0 - smoothstep(.8, .97, abs(N.y)));
  c += uRimA * edge * smoothstep(.05, .5, dot(N, uRimDirA)) * rimAmt;
  c += uRimB * edge * smoothstep(.05, .5, dot(N, uRimDirB)) * rimAmt;
  return c;
}
`;

function make(frag, uniforms = {}, extra = {}) {
  const { defines, ...rest } = extra;
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: COMMON + frag,
    uniforms: { ...G, ...uniforms },
    defines: defines || {},
    ...rest,
  });
}

const toonCache = new Map();
// `emissive` lifts the surface above the scene's shadow colour (used to keep Clawd orange in the dark).
export function toon(color, o = {}) {
  const { dots = 1, rim = .85, mask = 0, emissive = '#000000', fog = 1, side = THREE.FrontSide } = o;
  const k = [color, dots, rim, mask, emissive, fog, side].join('|');
  if (!o.unique && toonCache.has(k)) return toonCache.get(k);
  const m = make(/* glsl */`
    uniform vec3 uColor, uEmit; uniform float uDots, uRim, uMask, uFogAmt;
    void main() {
      vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 c = shadeToon(uColor * vTint, N, vW, uDots, uRim) + uEmit;
      oColor = vec4(fogged(c, vW, uFogAmt), uMask);
      writeND(vW, N);
    }`, {
    uColor: { value: col(color) }, uEmit: { value: col(emissive) },
    uDots: { value: dots }, uRim: { value: rim }, uMask: { value: mask }, uFogAmt: { value: fog },
  }, { side });
  toonCache.set(k, m);
  return m;
}

export function neon(color, intensity = 1.6, o = {}) {
  const { fog = .6, mask = 0, side = THREE.FrontSide } = o;
  return make(/* glsl */`
    uniform vec3 uColor; uniform float uInt, uFogAmt, uMask;
    void main() {
      oColor = vec4(fogged(uColor * vTint * uInt, vW, uFogAmt), uMask);
      writeND(vW, normalize(vN));
    }`, {
    uColor: { value: col(color) }, uInt: { value: intensity }, uFogAmt: { value: fog }, uMask: { value: mask },
  }, { side });
}

// Light that adds on top: glows, beams, streaks. Leaves the normal buffer alone.
export function glow(color, intensity = 1, o = {}) {
  const { shape = 0, depthTest = true, side = THREE.DoubleSide } = o;
  return make(/* glsl */`
    uniform vec3 uColor; uniform float uInt, uFade; uniform int uShape;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float a = 1.0;
      if (uShape == 0) a = exp(-dot(p, p) * 3.5) * (1.0 - smoothstep(.8, 1.0, length(p)));      // soft disc
      else if (uShape == 1) a = pow(max(0.0, 1.0 - abs(p.y)), 2.5) * pow(max(0.0, 1.0 - abs(p.x)), .6);  // streak
      else if (uShape == 2) a = pow(max(0.0, 1.0 - vUv.y), 1.6) * (1.0 - smoothstep(.55, 1.0, abs(p.x)));  // beam
      else if (uShape == 3) { float r = length(p); a = exp(-pow((r - .82) * 22.0, 2.0)) + exp(-pow((r - .6) * 40.0, 2.0)) * .35; } // ring
      oColor = vec4(uColor * vTint * uInt * a * uFade, 0.0);
      oNormal = vec4(0.0);
    }`, {
    uColor: { value: col(color) }, uInt: { value: intensity }, uShape: { value: shape }, uFade: { value: 1 },
  }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, depthTest, side });
}

// Instanced towers: the windows, ledges and neon trims are drawn in the shader,
// so a whole district costs one draw call and never runs out of detail.
export function buildingMat(o = {}) {
  const { palette = ['#19e6ff', '#ff2bb0', '#ffb23c', '#8fb4ff'], wall = '#101036', lit = .55, win = [2.4, 3.2], boost = 1 } = o;
  return make(/* glsl */`
    in vec4 vInfo; in vec3 vScale;
    uniform vec3 uPal[4]; uniform vec3 uWall; uniform float uLit, uBoost; uniform vec2 uWin;
    void main() {
      vec3 N = normalize(vN);
      vec3 ln = vLN;
      float seed = vInfo.x;
      int pi = int(mod(vInfo.y, 4.0));
      vec3 accent = uPal[pi];
      vec3 base = uWall * (0.75 + 0.6 * h21(vec2(seed, 3.1)));
      vec3 c = shadeToon(base, N, vW, 1.0, .35);
      vec3 q = (vL + .5) * vScale;               // metres from the tower's low corner
      float px = length(fwidth(vW));
      if (abs(ln.y) < .5) {
        float u = abs(ln.x) > .5 ? q.z : q.x;
        float wdt = abs(ln.x) > .5 ? vScale.z : vScale.x;
        float v = q.y;
        float style = floor(h21(vec2(seed, 9.7)) * 4.0);
        vec2 cell = uWin * (0.8 + 0.6 * h21(vec2(seed, 1.7)));
        if (style == 1.0) cell.x *= 3.2;         // ribbon windows
        if (style == 2.0) cell.y *= 2.6;         // tall slots
        vec2 id = floor(vec2(u, v) / cell);
        vec2 f = fract(vec2(u, v) / cell);
        vec2 fw = fwidth(vec2(u, v) / cell) + 1e-4;
        vec2 m = style == 1.0 ? vec2(.04, .3) : style == 2.0 ? vec2(.34, .06) : vec2(.2, .22);
        float wx = smoothstep(m.x - fw.x, m.x + fw.x, f.x) * (1.0 - smoothstep(1.0 - m.x - fw.x, 1.0 - m.x + fw.x, f.x));
        float wy = smoothstep(m.y - fw.y, m.y + fw.y, f.y) * (1.0 - smoothstep(1.0 - m.y - fw.y, 1.0 - m.y + fw.y, f.y));
        float r = h31(vec3(id, seed + abs(ln.x) * 13.0 + ln.z * 7.0));
        float floorOn = step(.9, h21(vec2(id.y, seed * 1.3)));
        float on = max(step(1.0 - uLit * (.5 + h21(vec2(seed, 5.0))), r), floorOn);
        vec3 wc = h31(vec3(id * 1.7, seed)) < .72 ? accent : uPal[int(mod(r * 97.0, 4.0))];
        float flick = 1.0 - step(.985, h31(vec3(id, floor(uTime * 6.0)))) * .7;
        float mask = wx * wy;
        float far = clamp(max(fw.x, fw.y) * 1.6 - .5, 0.0, 1.0);   // melt to average when tiny
        float amount = mix(mask * on, (1.0 - 2.0 * m.x) * (1.0 - 2.0 * m.y) * uLit, far);
        float gradeDown = .55 + .45 * smoothstep(0.0, 1.0, f.y);
        c = mix(c, c * .45, mask * (1.0 - on) * (1.0 - far));
        c += wc * amount * flick * gradeDown * (.55 + .8 * h31(vec3(id, 4.0))) * uBoost;
        // mullions, floor slabs
        c *= 1.0 - (1.0 - smoothstep(.0, .05 + fw.y, f.y)) * .5 * (1.0 - far);
        // corner neon and crown band
        float edge = min(u, wdt - u);
        float hasTrim = step(.62, h21(vec2(seed, 21.0)));
        float trim = (1.0 - smoothstep(.18, .18 + px * 1.5, edge)) * hasTrim;
        float crown = (1.0 - smoothstep(.5, .5 + px * 1.5, vScale.y - v)) * step(.5, h21(vec2(seed, 33.0)));
        c += uPal[int(mod(vInfo.y + 1.0, 4.0))] * (trim + crown) * 1.7 * uBoost;
        float band = step(.8, h21(vec2(seed, 41.0))) * (1.0 - smoothstep(.35, .35 + px, abs(mod(v, 23.0) - 11.0)));
        c += accent * band * 1.3 * uBoost;
      } else {
        vec2 r = q.xz;
        float edge = min(min(r.x, vScale.x - r.x), min(r.y, vScale.z - r.y));
        c *= .8 + .3 * step(.5, h21(floor(r / 3.0) + seed));
        c += accent * (1.0 - smoothstep(.25, .25 + px * 1.5, abs(edge - .7))) * step(.45, h21(vec2(seed, 51.0))) * 1.5 * uBoost;
        float vent = step(.86, h21(floor(r / 2.0) + seed * 3.0));
        c = mix(c, c * 1.8 + accent * .04, vent);
      }
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      writeND(vW, N);
    }`, {
    uPal: { value: palette.map(col) }, uWall: { value: col(wall) }, uLit: { value: lit },
    uBoost: { value: boost }, uWin: { value: new THREE.Vector2(...win) },
  }, { defines: { USE_AINFO: '' } });
}

// A screen: canvas art with scanlines, flicker and slice glitching.
export function screen(tex, o = {}) {
  const { intensity = 1.15, scan = .22, glitch = 0, fog = .5, mask = 0, side = THREE.FrontSide } = o;
  return make(/* glsl */`
    uniform sampler2D uMap; uniform float uInt, uScan, uGlitch, uFogAmt, uMask, uSeed;
    void main() {
      vec2 uv = vUv;
      float step12 = floor(uTime * 12.0) + uSeed;
      float row = floor(uv.y * 18.0);
      float g = step(1.0 - uGlitch * .8, h21(vec2(row, step12)));
      uv.x += g * (h21(vec2(row * 3.0, step12)) - .5) * .35 * uGlitch;
      float split = .004 + uGlitch * .03 * g;
      vec3 c = vec3(texture(uMap, uv + vec2(split, 0)).r, texture(uMap, uv).g, texture(uMap, uv - vec2(split, 0)).b);
      float blk = step(1.0 - uGlitch * .25, h21(floor(vUv * vec2(14, 9)) + step12));
      c = mix(c, c.brg * 1.4, blk);
      c *= 1.0 - uScan * step(.5, fract(vUv.y * 160.0));
      c *= .96 + .08 * h21(vec2(floor(uTime * 24.0), uSeed));
      oColor = vec4(fogged(c * uInt, vW, uFogAmt), uMask);
      writeND(vW, normalize(vN));
    }`, {
    uMap: { value: tex }, uInt: { value: intensity }, uScan: { value: scan }, uGlitch: { value: glitch },
    uFogAmt: { value: fog }, uMask: { value: mask }, uSeed: { value: o.seed || 0 },
  }, { side });
}

export function skyMat(o = {}) {
  const { top = '#05021a', mid = '#1b0f55', low = '#4a1a86', cloud = '#6b2bb8', stars = .5, clouds = .6 } = o;
  return make(/* glsl */`
    uniform vec3 uTop, uMid, uLow, uCloud; uniform float uStars, uClouds;
    void main() {
      vec3 d = normalize(vW - cameraPosition);
      float y = d.y;
      vec3 c = mix(uLow, uMid, smoothstep(-.05, .18, y));
      c = mix(c, uTop, smoothstep(.15, .7, y));
      vec2 p = vec2(atan(d.x, d.z) * 3.0, y * 9.0);
      float n = vnoise(p + vec2(uTime * .03, 0)) * .6 + vnoise(p * 2.7) * .28 + vnoise(p * 7.0) * .12;
      float band = smoothstep(.48, .78, n) * smoothstep(-.1, .1, y) * (1.0 - smoothstep(.25, .6, y));
      c = mix(c, uCloud, band * uClouds);
      c = mix(c, uCloud * 1.35, benday(smoothstep(.55, .9, n) * .6, 8.0, .3) * band * uClouds * .7);
      vec2 sp = vec2(atan(d.x, d.z), y) * 220.0;
      float s = step(.9965, h21(floor(sp))) * smoothstep(.45, .1, length(fract(sp) - .5));
      c += s * uStars * (.5 + h21(floor(sp) + 3.0));
      oColor = vec4(c, 0.0);
      oNormal = vec4(0.0, 0.0, 1.0, 5000.0);
    }`, {
    uTop: { value: col(top) }, uMid: { value: col(mid) }, uLow: { value: col(low) }, uCloud: { value: col(cloud) },
    uStars: { value: stars }, uClouds: { value: clouds },
  }, { side: THREE.BackSide, depthWrite: false });
}

// Rain-slick floor: neon "reflections" smeared vertically toward the camera.
export function wetFloor(o = {}) {
  const { base = '#0b2a33', streaks = [], rough = 1 } = o;
  const x = [], c = [];
  for (let i = 0; i < 6; i++) {
    const s = streaks[i] || [0, 0, 1, '#000000'];
    x.push(new THREE.Vector3(s[0], s[1], s[2])); c.push(col(s[3]));
  }
  return make(/* glsl */`
    uniform vec3 uBase; uniform vec3 uSX[6]; uniform vec3 uSC[6]; uniform float uRough;
    void main() {
      vec3 N = vec3(0, 1, 0);
      float n = vnoise(vW.xz * .55) * .6 + vnoise(vW.xz * 2.3) * .4;
      vec3 c = shadeToon(uBase * (.7 + .6 * n), N, vW, 1.0, 0.0);
      float puddle = smoothstep(.42, .62, vnoise(vW.xz * .09 + 4.0) + .15 * vnoise(vW.xz * .4));
      for (int i = 0; i < 6; i++) {
        vec2 src = uSX[i].xy;                    // light position on the floor plane (x, z)
        float w = uSX[i].z;
        vec2 toCam = normalize(cameraPosition.xz - src);
        vec2 rel = vW.xz - src;
        float along = dot(rel, toCam);
        float across = dot(rel, vec2(-toCam.y, toCam.x)) + (vnoise(vec2(along * 1.6, float(i)) + uTime * .8) - .5) * w * 1.4 * uRough;
        float s = exp(-across * across / (w * w)) * smoothstep(-2.0, 1.0, along) * exp(-max(along, 0.0) * .03);
        s *= .35 + .65 * step(.35, vnoise(vec2(along * 3.0, across * .6)));
        c += uSC[i] * s * (.25 + .9 * puddle);
      }
      c *= 1.0 - .35 * smoothstep(.75, .8, vnoise(vW.xz * 1.4));   // grime blots
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      writeND(vW, N);
    }`, { uBase: { value: col(base) }, uSX: { value: x }, uSC: { value: c }, uRough: { value: rough } });
}

// Soft round particles (sparks, dust, rain glints) driven from a Points buffer.
export function pointsMat(size = 1, o = {}) {
  const { intensity = 1.5, square = 0 } = o;
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uSize: { value: size }, uInt: { value: intensity }, uSquare: { value: square }, uFade: { value: 1 } },
    vertexShader: /* glsl */`
      in vec3 color; in float aSize; out vec3 vC;
      uniform float uSize;
      void main() {
        vC = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize * aSize * 900.0 / -mv.z, 0.0, 160.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oNormal;
      in vec3 vC; uniform float uInt, uSquare, uFade;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float a = uSquare > .5 ? 1.0 : smoothstep(1.0, .15, length(p));
        oColor = vec4(vC * uInt * a * uFade, 0.0);
        oNormal = vec4(0.0);
      }`,
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}

// Raw escape hatch for set-specific surfaces.
export const custom = (frag, uniforms, extra) => make(frag, uniforms, extra);
