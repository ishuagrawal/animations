// The anime cel look. MeshToonMaterial keeps three's plumbing (shadows, instancing, maps); the
// lighting function is replaced by a two-tone cel model:
//   lit tone   = base × sun colour            (warm)
//   shade tone = base × sky colour            (cool, hue-shifted — never just "darker")
// with a crisp terminator, crisp cast shadows, a hard white specular shape, a hard warm rim
// when the light is behind the object, a soft warm bounce from below, and up to three
// stepped point "glows" (laptop screen, fireworks). A world-space paint noise breaks up flat fills.
import * as THREE from 'three';

export const LIGHT = {
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uSkyCol: { value: new THREE.Color(0.55, 0.62, 0.85) },
  uBounceCol: { value: new THREE.Color(0.25, 0.18, 0.12) },
  uRimCol: { value: new THREE.Color(1, 0.85, 0.6) },
  uFlash: { value: new THREE.Color(0, 0, 0) },
  uGlowPos: { value: [new THREE.Vector3(0, -999, 0), new THREE.Vector3(0, -999, 0), new THREE.Vector3(0, -999, 0)] },
  uGlowCol: { value: [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)] },
  uGlowRad: { value: [1, 1, 1] },
  uTime: { value: 0 },
};

const PARS = /* glsl */ `
varying vec3 vViewPosition;
varying vec3 vWPos;
uniform vec3 uSunCol, uSkyCol, uBounceCol, uRimCol, uFlash;
uniform vec3 uGlowPos[3];
uniform vec3 uGlowCol[3];
uniform float uGlowRad[3];
uniform float uTime;
uniform float uSpec, uSpecSize, uRim, uTexAmt, uTexScale, uTexMode, uShadeAmt, uHalf, uSelfLit, uBounceAmt;
uniform vec3 uShadeTint;

struct ToonMaterial { vec3 diffuseColor; };

float cHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cHash(i), cHash(i + vec3(1,0,0)), f.x), mix(cHash(i + vec3(0,1,0)), cHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(cHash(i + vec3(0,0,1)), cHash(i + vec3(1,0,1)), f.x), mix(cHash(i + vec3(0,1,1)), cHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

vec3 paint(vec3 base) {
  if (uTexAmt <= 0.0) return base;
  vec3 p = vWPos * uTexScale;
  float n;
  if (uTexMode < 0.5) {               // soft painted mottling
    n = cNoise(p) * 0.6 + cNoise(p * 2.7) * 0.4;
  } else if (uTexMode < 1.5) {        // wood grain along x
    float g = sin(p.z * 9.0 + cNoise(p * vec3(0.4, 2.0, 2.0)) * 6.0 + cNoise(p * 3.0) * 1.5);
    n = 0.5 + 0.35 * g + 0.15 * (cNoise(p * vec3(0.3, 6.0, 6.0)) - 0.5) * 2.0;
  } else {                            // concrete speckle
    n = cNoise(p) * 0.5 + cNoise(p * 5.3) * 0.3 + step(0.93, cNoise(p * 23.0)) * 0.4;
  }
  return base * (1.0 + uTexAmt * (n - 0.5) * 2.0);
}

void RE_Direct_Toon(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight) {
  vec3 N = geometryNormal, L = directLight.direction, V = geometryViewDir;
  vec3 base = paint(material.diffuseColor);
  float ndl = dot(N, L);
  float fw = max(fwidth(ndl), 0.002);
  float lam = smoothstep(-fw, fw, ndl - 0.03);
  float sh = smoothstep(0.42, 0.58, directLight.color.r);
  float lit = lam * sh;
  vec3 Nw = normalize((vec4(N, 0.0) * viewMatrix).xyz);
  vec3 shade = base * mix(vec3(1.0), uSkyCol * uShadeTint, uShadeAmt);
  // anime shadows read richer, not greyer: push saturation a touch
  float sl = dot(shade, vec3(0.299, 0.587, 0.114));
  shade = mix(vec3(sl), shade, 1.18);
  vec3 litc = base * uSunCol;
  vec3 col = mix(shade, max(litc, shade), lit);
  // a second, brighter band where the light hits square on (the "high" cel)
  float hi = smoothstep(0.62 - fw, 0.62 + fw, ndl) * sh;
  col += base * uSunCol * uHalf * hi;
  // warm bounce from the wooden shelf into down-facing shadow
  col += base * uBounceCol * clamp(-Nw.y * 0.6 + 0.25, 0.0, 1.0) * (1.0 - lit) * uBounceAmt;
  // hard specular shape
  vec3 H = normalize(L + V);
  float sp = dot(N, H);
  float spw = max(fwidth(sp), 0.001);
  col += uSunCol * uSpec * smoothstep(1.0 - uSpecSize - spw, 1.0 - uSpecSize + spw, sp) * lit;
  // hard rim when back-lit
  float fres = 1.0 - clamp(dot(N, V), 0.0, 1.0);
  float back = clamp(dot(-V, L), 0.0, 1.0);
  float rf = fwidth(fres);
  float rim = smoothstep(0.6 - rf, 0.6 + rf, fres) * smoothstep(0.15, 0.6, back) * smoothstep(-0.35, -0.05, ndl) * sh;
  col += uRimCol * uSunCol * uRim * rim * (0.35 + 0.65 * base);
  // stepped point glows
  for (int i = 0; i < 3; i++) {
    vec3 d = uGlowPos[i] - vWPos;
    float dist = length(d);
    float att = 1.0 - smoothstep(uGlowRad[i] * 0.35, uGlowRad[i], dist);
    float f = dot(Nw, d / max(dist, 1e-4));
    float fwg = max(fwidth(f), 0.002);
    col += base * uGlowCol[i] * att * (0.35 + 0.65 * smoothstep(-fwg, fwg, f - 0.05));
  }
  col += base * uFlash;
  col += base * uSelfLit;
  reflectedLight.directDiffuse += col;
}
void RE_IndirectDiffuse_Toon(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight) {}
#define RE_Direct RE_Direct_Toon
#define RE_IndirectDiffuse RE_IndirectDiffuse_Toon
`;

const WPOS = /* glsl */ `
#include <worldpos_vertex>
{
  vec4 wp_ = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  wp_ = instanceMatrix * wp_;
  #endif
  vWPos = (modelMatrix * wp_).xyz;
}
`;

// Cel(color, { spec, specSize, rim, tex: 'paint'|'wood'|'concrete', texAmt, texScale, shade (tint), shadeAmt, half, selfLit, side, map, emissive... })
export function Cel(color, o = {}) {
  const m = new THREE.MeshToonMaterial({
    color,
    side: o.side ?? THREE.FrontSide,
    map: o.map ?? null,
    emissive: o.emissive ?? 0x000000,
    emissiveMap: o.emissiveMap ?? null,
    emissiveIntensity: o.ei ?? 1,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
    vertexColors: o.vertexColors ?? false,
  });
  const u = {
    uSpec: { value: o.spec ?? 0.0 },
    uSpecSize: { value: o.specSize ?? 0.02 },
    uRim: { value: o.rim ?? 0.8 },
    uTexAmt: { value: o.texAmt ?? (o.tex ? 0.08 : 0.035) },
    uTexScale: { value: o.texScale ?? 1.4 },
    uTexMode: { value: { paint: 0, wood: 1, concrete: 2 }[o.tex ?? 'paint'] },
    uShadeAmt: { value: o.shadeAmt ?? 1 },
    uShadeTint: { value: new THREE.Color(o.shade ?? 0xffffff) },
    uHalf: { value: o.half ?? 0.08 },
    uSelfLit: { value: o.selfLit ?? 0 },
    uBounceAmt: { value: o.bounce ?? 1 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, LIGHT, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', WPOS);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_toon_pars_fragment>', PARS)
      .replace('#include <gradientmap_pars_fragment>', '');
    o.patch?.(sh);
  };
  m.customProgramCacheKey = () => 'cel1' + (o.key ?? '');
  return m;
}

// Line pass material: view-space normal in rgb, outline weight in alpha. One shared instance;
// each object's weight is pushed in onBeforeRender.
export function makeNormalMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uLine: { value: 1 } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      varying vec3 vN;
      void main() {
        vec3 objectNormal = normal;
        vec3 transformed = position;
        #ifdef USE_INSTANCING
          objectNormal = mat3(instanceMatrix) * objectNormal;
          transformed = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        vN = normalize(normalMatrix * objectNormal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLine;
      varying vec3 vN;
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        gl_FragColor = vec4(n * 0.5 + 0.5, uLine);
      }`,
  });
}
