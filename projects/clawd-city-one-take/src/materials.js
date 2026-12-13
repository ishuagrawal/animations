// The comic-print surface model shared by everything in the world.
//   lit side  → flat albedo tinted by the key, halftone dots across the terminator
//   shade     → a cooler, darker artist colour + hand-hatching that re-draws on twos ("boil")
//   kick      → a hard coloured rim on the shadow side (Spider-Verse's magenta/cyan two-tone)
//   neon      → point lights quantised to two bands with a halftone fringe
// Patterns are drawn in screen space (dots, hatch) or world space (bricks, slabs) so nothing needs UVs.
import * as THREE from 'three';

THREE.ColorManagement.enabled = false; // colours are authored as display values; no conversions anywhere

export const NPL = 8;
export const U = {
  uKeyDir: { value: new THREE.Vector3(-0.8, 0.32, 0.5).normalize() },
  uKeyCol: { value: new THREE.Color(1.0, 0.86, 0.7) },
  uKickDir: { value: new THREE.Vector3(0.7, 0.2, -0.6).normalize() },
  uKickCol: { value: new THREE.Color(0.95, 0.35, 0.65) },
  uAmb: { value: new THREE.Color(0.95, 0.9, 1.05) },
  uCamPos: { value: new THREE.Vector3() },
  uRes: { value: 1 },
  uBoil: { value: 0 },
  uFogCol: { value: new THREE.Color(0.9, 0.6, 0.6) },
  uFog: { value: new THREE.Vector2(30, 160) },
  uShadowMap: { value: null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowOn: { value: 1 },
  uShadowTexel: { value: new THREE.Vector2(1 / 2048, 1 / 2048) },
  uPLpos: { value: Array.from({ length: NPL }, () => new THREE.Vector4(0, -100, 0, 1)) },
  uPLcol: { value: Array.from({ length: NPL }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uNight: { value: 0 },
  uLitAll: { value: 1 }, // global key multiplier (slow-mo "moment" lighting dips it)
  uMom: { value: 0 }, // the slow-mo moment: heroes ignore cast shadows
};

const GLSL_COMMON = /* glsl */ `
  uniform float uRes, uBoil;
  float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
  // Rotated dot screen. amt 0..1 → dot coverage. cell in 1080p pixels.
  float halftone(vec2 fc, float amt, float cell, float ang){
    float c = cos(ang), s = sin(ang);
    vec2 p = mat2(c, -s, s, c) * fc;
    vec2 g = fract(p / cell) - 0.5;
    float r = sqrt(clamp(amt, 0., 1.)) * 0.74;
    float aa = 1.1 / cell;
    return (1. - smoothstep(r - aa, r + aa, length(g))) * smoothstep(0.0, 0.06, amt);
  }
  // Parallel ink strokes; amt 0..1 → stroke weight. Jitters every two frames like redrawn lines.
  float hatch(vec2 fc, float amt, float spacing, float ang){
    fc += vec2(uBoil * 1.7, uBoil * 0.9);
    float c = cos(ang), s = sin(ang);
    float u = (c * fc.x + s * fc.y) / spacing;
    float wob = vnoise(vec2(u * 0.35, (c * fc.y - s * fc.x) / 60. + uBoil)) * 0.35;
    float d = abs(fract(u + wob) - 0.5) * 2.;           // 0 at stroke centre … 1 between strokes
    float w = clamp(amt, 0., 1.) * 0.55;
    float aa = 1.6 / spacing;
    // strokes break up along their length, like a pen lifting
    float gaps = smoothstep(0.25, 0.45, vnoise(vec2(floor(u + wob) * 3.1, (c * fc.y - s * fc.x) / 26.)));
    return (1. - smoothstep(w - aa, w + aa, d)) * gaps * smoothstep(0.0, 0.08, amt);
  }
`;

const VERT = /* glsl */ `
  attribute float aRand;
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vRand;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz; vUv = uv; vRand = aRand;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const FRAG = /* glsl */ `
  #define NPL ${NPL}
  ${GLSL_COMMON}
  uniform vec3 uKeyDir, uKeyCol, uKickDir, uKickCol, uAmb, uCamPos, uFogCol;
  uniform vec2 uFog;
  uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowOn; uniform vec2 uShadowTexel;
  uniform vec4 uPLpos[NPL]; uniform vec4 uPLcol[NPL];
  uniform float uNight, uLitAll, uMom;
  uniform vec3 uColor, uShade, uColor2;
  uniform float uHatch, uDots, uKick, uPattern, uEmit, uFogAmt, uGround, uRecv, uKeyTint, uHero;
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vRand;

  float shadowAt(vec3 p, vec3 n){
    if (uShadowOn < 0.5 || uRecv < 0.5) return 1.;
    vec4 s = uShadowMat * vec4(p + n * 0.035, 1.);
    vec3 q = s.xyz / s.w * 0.5 + 0.5;
    if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.;
    float bias = 0.0012, acc = 0.;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(i == 0 ? -.5 : i == 1 ? .5 : i == 2 ? -.5 : .5, i < 2 ? -.5 : .5) * uShadowTexel;
      acc += step(q.z - bias, texture2D(uShadowMap, q.xy + o).r);
    }
    return acc * 0.25;
  }

  vec2 faceUV(vec3 n, vec3 w){
    vec3 a = abs(n);
    if (a.x > a.y && a.x > a.z) return w.zy;
    if (a.z > a.y) return w.xy;
    return w.xz;
  }

  void main(){
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    vec2 fc = gl_FragCoord.xy / uRes;

    if (uEmit > 0.5) {                               // neon tubes, lamps, tail-lights
      vec3 c = mix(uColor, vec3(1.), 0.35);
      gl_FragColor = vec4(c, 1.);
      return;
    }

    vec3 base = uColor, shade = uShade;

    // ---- world-space surface patterns -------------------------------------------------
    if (uPattern > 0.5 && uPattern < 1.5) {          // brick: drawn only in patches, like an inker would
      vec2 p = faceUV(N, vW) * vec2(4.2, 11.0);
      float row = floor(p.y);
      p.x += mod(row, 2.) * 0.5;
      vec2 f = fract(p);
      float mortar = max(step(f.y, 0.12), step(f.x, 0.05));
      float brickPatch = smoothstep(0.55, 0.7, vnoise(faceUV(N, vW) * 0.55 + vRand * 7.));
      base = mix(base, shade, mortar * brickPatch * 0.85);
      base *= 0.94 + 0.12 * hash12(floor(p) + vRand);
    } else if (uPattern > 1.5 && uPattern < 2.5) {   // window glass: lit rooms come on as night falls
      float lit = step(vRand, mix(0.18, 0.72, uNight));
      vec3 room = mix(vec3(1.0, 0.78, 0.38), vec3(1.0, 0.92, 0.62), step(0.5, fract(vRand * 13.)));
      float grad = halftone(fc, 1. - vUv.y * 0.9, 6.0, 0.6);
      vec3 litc = mix(room, room * vec3(0.85, 0.55, 0.4), grad * 0.7);
      float d = vUv.x + vUv.y * 0.7;
      float streak = step(0.42, d) * step(d, 0.56) + step(0.62, d) * step(d, 0.68);
      vec3 dark = mix(uColor, uColor2, streak * 0.85);
      gl_FragColor = vec4(mix(dark, litc, lit), 1.);
      return;
    } else if (uPattern > 2.5 && uPattern < 3.5) {   // awning stripes
      float s = step(0.5, fract(vUv.x * 4.0));
      base = mix(base, uColor2, s); shade = mix(shade, uColor2 * 0.55 + vec3(0.05, 0., 0.12), s);
    } else if (uPattern > 3.5 && uPattern < 4.5) {   // sidewalk slabs
      vec2 p = vW.xz / 1.25;
      vec2 f = abs(fract(p) - 0.5);
      float seam = step(0.47, max(f.x, f.y));
      base = mix(base, shade, seam * 0.8);
    } else if (uPattern > 4.5 && uPattern < 5.5) {   // vertical planks (water tower, crates)
      float a = atan(vW.z - uColor2.z, vW.x - uColor2.x);
      float s = step(0.9, fract(a * 6.0 + vW.y * 0.0)) + step(0.9, fract(vW.y * 1.6)) * 0.0;
      base = mix(base, shade, s * 0.7);
    }

    // ---- key light ---------------------------------------------------------------------
    float ndl = dot(N, uKeyDir);
    float sh = shadowAt(vW, N);
    float lit = smoothstep(-0.03, 0.05, ndl) * mix(sh * mix(uLitAll, 1., uHero), 1., uHero * uMom);
    // halftone across the terminator (soft edge between lit and shade)
    float term = (1. - smoothstep(0.05, 0.42, ndl)) * lit;
    float dots = halftone(fc, term * uDots, 7.0, 0.785);
    // ground-level gradient: walls get a dotted darkening near the street
    float gnd = (1. - smoothstep(0., 2.6, vW.y)) * uGround;
    float gdots = halftone(fc, gnd * 0.8, 7.0, 0.785);

    vec3 litc = base * mix(vec3(1.), uKeyCol, uKeyTint);
    vec3 shdc = shade * uAmb;
    vec3 col = mix(shdc, litc, lit);
    col = mix(col, shdc, dots * 0.9);
    col = mix(col, shdc * 0.9, gdots * 0.75);

    // specular-ish halftone highlight on faces turned square to the key
    float hi = smoothstep(0.82, 0.98, ndl) * lit;
    col = mix(col, min(litc * 1.22 + 0.04, vec3(1.)), halftone(fc + 3.5, hi * 0.55, 7.0, 0.785) * 0.8);

    // ---- kick / rim on the shadow side ---------------------------------------------------
    // a rim, not a fill: only faces turned edge-on to the camera catch it
    vec3 Vd = normalize(uCamPos - vW);
    float edgeOn = smoothstep(0.3, 0.75, 1. - abs(dot(N, Vd)));
    float kick = smoothstep(0.3, 0.45, dot(N, uKickDir)) * (1. - lit) * uKick * mix(edgeOn, 1., uHero * 0.35);
    col = mix(col, mix(shdc, uKickCol, 0.85), kick);

    // ---- hatching in shade -------------------------------------------------------------
    float dark = (1. - lit) * (1. - kick * 0.8);
    float deep = dark * smoothstep(0.1, -0.5, ndl);
    float h1 = hatch(fc, dark * 0.55 * uHatch, 7.0, 0.95);
    float h2 = hatch(fc, deep * 0.5 * uHatch, 9.0, -0.75);
    vec3 ink = shdc * vec3(0.42, 0.38, 0.55);
    col = mix(col, ink, max(h1, h2) * 0.85);

    // ---- neon / practical lights ---------------------------------------------------------
    vec3 glow = vec3(0.);
    for (int i = 0; i < NPL; i++) {
      vec4 lp = uPLpos[i]; vec4 lc = uPLcol[i];
      if (lc.w <= 0.001) continue;
      vec3 L = lp.xyz - vW; float d = length(L);
      float att = clamp(1. - d / lp.w, 0., 1.); att *= att;
      float nd = max(dot(N, L / max(d, 1e-3)), 0.) * 0.75 + 0.25;
      float a = att * nd * lc.w;
      float band = smoothstep(0.30, 0.34, a);
      float fringe = halftone(fc + 2.0, clamp((a - 0.04) / 0.3, 0., 1.), 6.0, 0.3) * (1. - band);
      glow += lc.rgb * (band * 0.85 + fringe * 0.55);
    }
    col += glow * (base * 0.75 + 0.25);

    // ---- atmospheric depth -------------------------------------------------------------
    float dist = length(vW - uCamPos);
    float fog = smoothstep(uFog.x, uFog.y, dist) * uFogAmt;
    col = mix(col, uFogCol, fog);

    if (uPattern > 5.5 && uPattern < 6.5) {          // distant skyline: window dots light up after dark
      vec2 p = faceUV(N, vW) * vec2(0.9, 0.75);
      vec2 f = fract(p), id = floor(p);
      float win = step(0.3, f.x) * step(f.x, 0.7) * step(0.3, f.y) * step(f.y, 0.72) * step(abs(N.y), 0.5);
      float on = step(hash12(id + vRand * 31.), 0.12 + uNight * 0.45);
      col = mix(col, vec3(1.0, 0.84, 0.52), win * on * (1. - fog * 0.35));
    }

    gl_FragColor = vec4(col, 1.);
  }
`;

function autoShade(c) {
  // Shadows lean cool and saturated rather than grey: blend toward a deep violet.
  const s = c.clone().multiplyScalar(0.52);
  return s.lerp(new THREE.Color(0.12, 0.15, 0.38), 0.4);
}

export function toon(color, o = {}) {
  const c = new THREE.Color(color);
  const u = {
    ...U,
    uColor: { value: c },
    uColor2: { value: new THREE.Color(o.color2 ?? 0xffffff) },
    uShade: { value: o.shade !== undefined ? new THREE.Color(o.shade) : autoShade(c) },
    uHatch: { value: o.hatch ?? 1 },
    uDots: { value: o.dots ?? 1 },
    uKick: { value: o.kick ?? 0.45 },
    uKeyTint: { value: o.keyTint ?? 1 },
    uHero: { value: o.hero ? 1 : 0 },
    uPattern: { value: o.pattern ?? 0 },
    uEmit: { value: o.emit ? 1 : 0 },
    uFogAmt: { value: o.fog ?? 1 },
    uGround: { value: o.ground ?? 0 },
    uRecv: { value: o.recv ?? 1 },
  };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: o.side ?? THREE.FrontSide });
  m.userData.toon = true;
  return m;
}

// ---- sky: banded comic gradient, halftone sun, stars and a moon that arrive with the night ----
const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.); vDir = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const SKY_FRAG = /* glsl */ `
  ${GLSL_COMMON}
  uniform vec3 uSunDir, uMoonDir;
  uniform float uNightS, uMoment;
  varying vec3 vDir;
  vec3 band4(float t, vec3 a, vec3 b, vec3 c, vec3 d, vec2 fc){
    // four flat colour bands; each boundary is a strip of halftone dots instead of a blend
    vec3 col = a;
    float e1 = 0.10, e2 = 0.28, e3 = 0.55;
    float w = 0.07;
    col = mix(col, b, step(e1, t));
    col = mix(col, c, step(e2, t));
    col = mix(col, d, step(e3, t));
    float k1 = clamp((t - (e1 - w)) / w, 0., 1.) * step(t, e1);
    float k2 = clamp((t - (e2 - w)) / w, 0., 1.) * step(t, e2);
    float k3 = clamp((t - (e3 - w)) / w, 0., 1.) * step(t, e3);
    col = mix(col, b, halftone(fc, k1, 7., 0.785));
    col = mix(col, c, halftone(fc, k2, 7., 0.785));
    col = mix(col, d, halftone(fc, k3, 7., 0.785));
    return col;
  }
  void main(){
    vec3 d = normalize(vDir);
    vec2 fc = gl_FragCoord.xy / uRes;
    float el = d.y;
    float t = clamp(el * 1.6 + 0.05, 0., 1.);
    // dusk palette → night palette
    vec3 dA = vec3(1.00, 0.72, 0.42), dB = vec3(0.98, 0.50, 0.46), dC = vec3(0.70, 0.36, 0.62), dD = vec3(0.30, 0.22, 0.55);
    vec3 nA = vec3(0.42, 0.24, 0.52), nB = vec3(0.24, 0.16, 0.44), nC = vec3(0.13, 0.10, 0.32), nD = vec3(0.06, 0.05, 0.18);
    float n = uNightS;
    vec3 col = band4(t, mix(dA, nA, n), mix(dB, nB, n), mix(dC, nC, n), mix(dD, nD, n), fc);
    // sun: solid disc with concentric halftone rings
    float sd = dot(d, normalize(uSunDir));
    float sunA = (1. - n);
    col = mix(col, vec3(1.0, 0.93, 0.7), step(0.9988, sd) * sunA);
    col = mix(col, vec3(1.0, 0.85, 0.55), halftone(fc, smoothstep(0.985, 0.9988, sd) * 0.8, 7., 0.785) * sunA);
    // streaky dusk clouds near the horizon
    float az = atan(d.z, d.x);
    float cl = vnoise(vec2(az * 5.0, el * 22.0)) * vnoise(vec2(az * 13.0, el * 6.0));
    float cloudBand = smoothstep(0.02, 0.1, el) * (1. - smoothstep(0.18, 0.3, el));
    float cloud = step(0.33, cl) * cloudBand;
    vec3 cloudCol = mix(mix(vec3(1.0, 0.62, 0.62), vec3(0.62, 0.36, 0.66), smoothstep(0.08, 0.22, el)), vec3(0.2, 0.14, 0.38), n);
    col = mix(col, cloudCol, cloud);
    col = mix(col, cloudCol * 1.18, cloud * step(0.42, cl) * (1. - n) * halftone(fc + 2., 0.6, 5., 0.4));
    // stars & moon
    vec2 sp = vec2(az * 140., el * 140.);
    float star = step(0.985, hash12(floor(sp))) * step(0.15, el) * smoothstep(0.3, 1., n);
    float tw = step(0.4, fract(hash12(floor(sp) + 7.) + uBoil * 0.13));
    col = mix(col, vec3(1.0, 0.95, 0.8), star * tw);
    float md = dot(d, normalize(uMoonDir));
    float moon = step(0.9991, md);
    vec3 mt = normalize(cross(uMoonDir, vec3(0., 1., 0.)));
    vec2 mp = vec2(dot(d, mt), dot(d, cross(mt, uMoonDir))) * 300.;
    float crater = step(0.62, vnoise(mp * 1.3 + 4.)) * 0.6;
    vec3 moonCol = mix(vec3(1.0, 0.96, 0.82), vec3(0.86, 0.8, 0.86), crater * halftone(fc, 0.8, 5., 0.785));
    col = mix(col, moonCol, moon * smoothstep(0.2, 0.9, n));
    col = mix(col, vec3(0.75, 0.75, 0.95), halftone(fc, smoothstep(0.990, 0.9993, md) * 0.5 * n, 6., 0.785) * (1. - moon));
    // moment lighting: the world darkens toward deep violet
    col = mix(col, vec3(0.16, 0.08, 0.3), uMoment * 0.6);
    gl_FragColor = vec4(col, 1.);
  }
`;
export const SKY_U = {
  uSunDir: { value: new THREE.Vector3(-0.85, 0.08, -0.52).normalize() },
  uMoonDir: { value: new THREE.Vector3(0.45, 0.42, -0.79).normalize() },
  uNightS: { value: 0 },
  uMoment: { value: 0 },
};
export function skyMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...SKY_U }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false });
}

// Flat unlit colour (decals, sparks, debris) — still a ShaderMaterial so it shares the pipeline.
export function flat(color, o = {}) {
  return new THREE.MeshBasicMaterial({ color, transparent: !!o.transparent, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true, alphaTest: o.alphaTest ?? 0, map: o.map ?? null });
}
