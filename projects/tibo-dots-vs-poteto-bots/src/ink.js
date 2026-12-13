// The Ōkami look, surface side. MeshToonMaterial keeps three's plumbing (skinning, shadows,
// instancing, maps); its lighting function is replaced by a painted two-tone model:
//   lit   = base × sun colour
//   shade = base × a warm/cool painted shade tint (never plain grey)
// The terminator is ragged — perturbed by a brush-noise field — so shadow edges read as a
// brush that ran along the form, not a CG cut. Cast shadows arrive as the same shade tone.
// A world/UV-space "paint" field gives every surface its hand texture: wood with grain and the
// dotted stipple the game paints on beams, stone, plaster, knit, denim, hair streaks, foliage,
// dirt speckle. Line work and paper are added in post.js.
import * as THREE from 'three';

export const LIGHT = {
  uSunCol: { value: new THREE.Color(1, 0.98, 0.94) },
  uShadeCol: { value: new THREE.Color(0.8, 0.78, 0.8) },
  uAmbCol: { value: new THREE.Color(0.0, 0.0, 0.0) },
  uFlash: { value: new THREE.Color(0, 0, 0) },
  uGlowPos: { value: [new THREE.Vector3(0, -999, 0), new THREE.Vector3(0, -999, 0)] },
  uGlowCol: { value: [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)] },
  uGlowRad: { value: [1, 1] },
  uTime: { value: 0 },
  uDesat: { value: 0 },       // the "limit hit" grey-out, per-material override via uGrey
  // the curse (v2): colour drains out of the world into Clawd. A drain front spreads from uDrainC to
  // radius uDrainR; the restoration front (a gold edge, then full colour) spreads from uRestC to uRestR.
  // uCurse scales it all; a material opts out with curseK: 0 (Clawd keeps its clay).
  uCurse: { value: 0 },
  uDrainC: { value: new THREE.Vector3(0, 0, 0) }, uDrainR: { value: 1e4 },
  uRestC: { value: new THREE.Vector3(0, 0, 0) }, uRestR: { value: -10 },
  uCurseTint: { value: new THREE.Color(0.92, 0.84, 0.78) }, uBlightCol: { value: new THREE.Color(0.62, 0.45, 0.72) },
};

const NOISE = /* glsl */ `
float iHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float iNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(iHash(i), iHash(i + vec3(1,0,0)), f.x), mix(iHash(i + vec3(0,1,0)), iHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(iHash(i + vec3(0,0,1)), iHash(i + vec3(1,0,1)), f.x), mix(iHash(i + vec3(0,1,1)), iHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float iFbm(vec3 p) { return iNoise(p) * 0.5 + iNoise(p * 2.03) * 0.3 + iNoise(p * 4.11) * 0.2; }
`;

const PARS = /* glsl */ `
varying vec3 vViewPosition;
varying vec3 vWPos;
varying vec3 vOPos;
uniform vec3 uSunCol, uShadeCol, uAmbCol, uFlash;
uniform vec3 uGlowPos[2];
uniform vec3 uGlowCol[2];
uniform float uGlowRad[2];
uniform float uTime, uDesat, uCurse, uDrainR, uRestR, uCurseK;
uniform vec3 uDrainC, uRestC, uCurseTint, uBlightCol;
uniform float uTexAmt, uTexScale, uTexMode, uShadeAmt, uRag, uSelfLit, uHi, uGrey, uRim, uSoft, uObjSpace, uCastInk;
uniform vec3 uShadeTint, uTexCol;
${NOISE}
struct ToonMaterial { vec3 diffuseColor; };

vec3 paintTex(vec3 base, vec3 P, vec2 uv) {
  if (uTexAmt <= 0.0) return base;
  vec3 p = P * uTexScale;
  float n = 0.5;
  vec3 col = base;
  if (uTexMode < 0.5) {                       // painted mottling (plaster, cloth, skin)
    n = iFbm(p);
    col = base * (1.0 + uTexAmt * (n - 0.5) * 2.0);
  } else if (uTexMode < 1.5) {                // wood: long grain + the game's dotted stipple
    float g = sin(p.y * 2.0 + iNoise(p * vec3(3.0, 0.3, 3.0)) * 5.0 + iNoise(p * 4.0) * 1.2);
    float grain = 0.5 + 0.3 * g + 0.2 * (iNoise(p * vec3(8.0, 0.6, 8.0)) - 0.5) * 2.0;
    vec3 q = p * 2.4;
    vec3 cell = floor(q);
    vec3 f = fract(q) - 0.5;
    float h = iHash(cell);
    f += (vec3(iHash(cell + 3.1), iHash(cell + 7.7), iHash(cell + 1.3)) - 0.5) * 0.5;
    float dot_ = smoothstep(0.12, 0.08, length(f.xz + f.y * 0.3)) * step(0.45, h);
    col = base * (1.0 + uTexAmt * (grain - 0.5) * 2.0);
    col = mix(col, uTexCol, dot_ * 0.85 * uTexAmt * 3.0);
  } else if (uTexMode < 2.5) {                // stone: blotches + dark cracks
    n = iFbm(p);
    float c = abs(iNoise(p * 1.7) - 0.5);
    float crack = smoothstep(0.035, 0.0, c) * step(0.55, iNoise(p * 0.6));
    col = base * (1.0 + uTexAmt * (n - 0.5) * 2.4);
    col = mix(col, uTexCol, crack * 0.8);
  } else if (uTexMode < 3.5) {                // knit: vertical ribs in UV + a little fuzz
    float rib = 0.5 + 0.5 * sin(uv.x * 6.2832);
    float row = 0.5 + 0.5 * sin(uv.y * 6.2832 * 3.0 + rib * 1.5);
    n = rib * 0.7 + row * 0.3 + (iNoise(p * 9.0) - 0.5) * 0.3;
    col = base * (1.0 + uTexAmt * (n - 0.5) * 2.0);
  } else if (uTexMode < 4.5) {                // denim twill
    float tw = 0.5 + 0.5 * sin((uv.x + uv.y) * 6.2832 * 18.0);
    n = tw * 0.5 + iNoise(p * 6.0) * 0.5;
    col = base * (1.0 + uTexAmt * (n - 0.5) * 2.0);
    col = mix(col, base * 1.35, smoothstep(0.62, 0.9, iNoise(p * 1.3)) * 0.35);  // fades
  } else if (uTexMode < 5.5) {                // hair: streaks along the strands (object space)
    float s = iNoise(vec3(p.x * 40.0, p.y * 3.0, p.z * 40.0));
    col = base * (1.0 + uTexAmt * (s - 0.5) * 2.0);
  } else if (uTexMode < 6.5) {                // grass/foliage: painted patches with defined edges + short strokes
    n = iFbm(p * 1.0);
    float lite = smoothstep(0.58, 0.62, iFbm(p * 0.55 + 11.0));
    float dark = smoothstep(0.6, 0.64, iFbm(p * 0.9 + 37.0));
    float strokes = smoothstep(0.7, 0.78, iNoise(vec3(p.x * 9.0, p.y * 9.0, p.z * 2.2)));
    col = base * (1.0 + uTexAmt * (n - 0.5) * 0.8);
    col = mix(col, col * 1.28 + vec3(0.02, 0.025, 0.0), lite * 0.8);
    col = mix(col, col * 0.72, dark * 0.7);
    col = mix(col, col * 1.18, strokes * 0.35 * uTexAmt * 4.0);
  } else if (uTexMode > 7.5) {                // cliff: watercolour strata, vertical drip stains, sparse crack strokes
    float strata = iNoise(vec3(p.x * 0.15, p.y * 1.1, p.z * 0.15));
    float band = smoothstep(0.45, 0.55, fract(p.y * 0.42 + iNoise(p * 0.3) * 0.6));
    float drip = smoothstep(0.62, 0.8, iNoise(vec3(p.x * 2.4, p.y * 0.12, p.z * 2.4))) * smoothstep(0.2, 0.7, iNoise(vec3(p.x * 0.7, p.y * 0.4, p.z * 0.7)));
    float wash = iFbm(p * 0.5);
    col = base * (0.92 + 0.16 * wash) * (1.0 + uTexAmt * (strata - 0.5) * 1.5);
    col = mix(col, col * 0.86, band * 0.35);
    col = mix(col, col * 0.62 + vec3(0.02, 0.025, 0.0), drip * 0.55);
    float ck = abs(iNoise(vec3(p.x * 1.3, p.y * 0.45, p.z * 1.3)) - 0.5);
    float crack = smoothstep(0.018, 0.0, ck) * step(0.72, iNoise(p * 0.35 + 9.0));
    col = mix(col, uTexCol, crack * 0.85);
  } else {                                    // dirt / path speckle
    n = iFbm(p);
    float sp = step(0.86, iNoise(p * 7.0));
    col = base * (1.0 + uTexAmt * (n - 0.5) * 2.0);
    col = mix(col, uTexCol, sp * 0.5);
  }
  return col;
}

void RE_Direct_Ink(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight) {
  vec3 N = geometryNormal, L = directLight.direction, V = geometryViewDir;
  vec3 base = material.diffuseColor;
  float ndl = dot(N, L);
  // ragged brush terminator
  float rag = (iFbm(vWPos * 3.1 + vec3(0.0, uTime * 0.0, 0.0)) - 0.5) * uRag;
  float fw = max(fwidth(ndl), 0.002) + uSoft;
  float lam = smoothstep(-fw, fw, ndl - 0.04 + rag);
  float sh = smoothstep(0.35, 0.65, directLight.color.r);
  float lit = lam * sh;
  vec3 shade = base * mix(vec3(1.0), uShadeCol * uShadeTint, uShadeAmt);
  float sl = dot(shade, vec3(0.299, 0.587, 0.114));
  shade = mix(vec3(sl), shade, 1.12);
  vec3 litc = base * uSunCol;
  vec3 col = mix(shade, max(litc, shade), lit);
  // cast shadows go further, toward an ink wash (the game paints them near-black)
  col = mix(col * mix(1.0, 0.42, uCastInk), col, sh);
  // a soft painted highlight where the light is square on
  float hi = smoothstep(0.55, 0.95, ndl + rag * 0.5) * sh;
  col += base * uSunCol * uHi * hi;
  // a thin warm rim on the shadow side (the game's paper glow on silhouettes)
  float fres = 1.0 - clamp(dot(N, V), 0.0, 1.0);
  col += uSunCol * base * uRim * smoothstep(0.62, 0.8, fres) * (1.0 - lit) * 0.6;
  // point glows (the Spark, the reset ripple)
  vec3 Nw = normalize((vec4(N, 0.0) * viewMatrix).xyz);
  for (int i = 0; i < 2; i++) {
    vec3 d = uGlowPos[i] - vWPos;
    float dist = length(d);
    float att = 1.0 - smoothstep(uGlowRad[i] * 0.25, uGlowRad[i], dist);
    float f = dot(Nw, d / max(dist, 1e-4));
    col += base * uGlowCol[i] * att * (0.35 + 0.65 * smoothstep(-0.05, 0.1, f));
  }
  col += base * (uFlash + uAmbCol);
  col += base * uSelfLit;
  // usage-limit grey-out: ink wash grey, a touch darker
  float g = clamp(uGrey + uDesat, 0.0, 1.0);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(lum * 0.82 + 0.04), g);
  // the curse: ash-sepia, desaturated, a purple blight on up-facing ground; the gold restoration edge
  if (uCurse > 0.0) {
    float dd = distance(vWPos, uDrainC), dr = distance(vWPos, uRestC);
    float inD = 1.0 - smoothstep(uDrainR - 4.0, uDrainR, dd);
    float inR = 1.0 - smoothstep(uRestR - 2.5, uRestR, dr);
    float k = uCurse * uCurseK * inD * (1.0 - inR);
    float l2 = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 ash = mix(vec3(l2), col, 0.32) * 0.8 * uCurseTint;
    float up = smoothstep(0.55, 0.9, Nw.y);
    ash = mix(ash, vec3(l2 * 0.9) * uBlightCol, up * 0.55);
    col = mix(col, ash, k);
    float edge = (smoothstep(uRestR - 3.0, uRestR - 1.0, dr) - smoothstep(uRestR - 1.0, uRestR + 0.2, dr)) * step(0.0, uRestR) * uCurse * uCurseK;
    col += base * vec3(1.0, 0.72, 0.28) * edge * 1.1;
  }
  reflectedLight.directDiffuse += col;
}
void RE_IndirectDiffuse_Ink(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight) {}
#define RE_Direct RE_Direct_Ink
#define RE_IndirectDiffuse RE_IndirectDiffuse_Ink
`;

const WPOS = /* glsl */ `
#include <worldpos_vertex>
{
  vec4 wp_ = vec4(transformed, 1.0);
  vOPos = transformed;
  #ifdef USE_INSTANCING
  wp_ = instanceMatrix * wp_;
  #endif
  vWPos = (modelMatrix * wp_).xyz;
}
`;

const TEXMODES = { paint: 0, wood: 1, stone: 2, knit: 3, denim: 4, hair: 5, leaf: 6, dirt: 7, cliff: 8 };

// Ink(color, { tex, texAmt, texScale, texCol, shade (tint), shadeAmt, rag, hi, rim, selfLit, soft,
//              objSpace (texture in object space, for skinned/animated things), face (canvas texture),
//              vertexColors, map, side, transparent, opacity, line (outline weight), key })
export function Ink(color, o = {}) {
  const m = new THREE.MeshToonMaterial({
    color,
    side: o.side ?? THREE.FrontSide,
    map: o.face ?? o.map ?? null,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
    vertexColors: o.vertexColors ?? !!o.face,
    depthWrite: o.depthWrite ?? true,
  });
  const u = {
    uTexAmt: { value: o.texAmt ?? (o.tex ? 0.12 : 0.04) },
    uTexScale: { value: o.texScale ?? 2.0 },
    uTexMode: { value: TEXMODES[o.tex ?? 'paint'] },
    uTexCol: { value: new THREE.Color(o.texCol ?? 0x2a1a10) },
    uShadeAmt: { value: o.shadeAmt ?? 1 },
    uShadeTint: { value: new THREE.Color(o.shade ?? 0xffffff) },
    uRag: { value: o.rag ?? 0.22 },
    uHi: { value: o.hi ?? 0.04 },
    uRim: { value: o.rim ?? 0.0 },
    uSelfLit: { value: o.selfLit ?? 0 },
    uSoft: { value: o.soft ?? 0.0 },
    uGrey: { value: 0 },
    uCurseK: { value: o.curseK ?? 1 },
    uCastInk: { value: o.castInk ?? 0.6 },
    uObjSpace: { value: o.objSpace ? 1 : 0 },
  };
  m.userData.u = u;
  m.userData.line = o.line ?? 0.03;
  const face = !!o.face;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, LIGHT, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vOPos;')
      .replace('#include <worldpos_vertex>', WPOS);
    let fs = sh.fragmentShader
      .replace('#include <lights_toon_pars_fragment>', PARS)
      .replace('#include <gradientmap_pars_fragment>', '');
    // texture field: world space for the set, object (bind-pose) space for skinned/animated meshes
    fs = fs.replace('#include <color_fragment>', face ? '' : `#include <color_fragment>`);
    fs = fs.replace('#include <map_fragment>', face
      ? `
        #ifdef USE_COLOR
          float fmask_ = vColor.r;
        #else
          float fmask_ = 1.0;
        #endif
        #ifdef USE_MAP
          vec4 fc_ = texture2D(map, vMapUv);
          diffuseColor.rgb = mix(diffuseColor.rgb, fc_.rgb, fc_.a * fmask_);
        #endif`
      : `#include <map_fragment>`);
    fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        #if defined(USE_MAP) || defined(USE_UV)
          vec2 uvp_ = vec2(0.0);
        #else
          vec2 uvp_ = vec2(0.0);
        #endif
        #ifdef USE_MAP
          uvp_ = vMapUv;
        #endif
        vec3 P_ = mix(vWPos, vOPos, uObjSpace);
        diffuseColor.rgb = paintTex(diffuseColor.rgb, P_, uvp_ * ${(o.uvRep ?? 1).toFixed(3)});
      }`);
    sh.fragmentShader = fs;
    o.patch?.(sh);
  };
  m.customProgramCacheKey = () => 'ink2' + (face ? 'F' : '') + (o.key ?? '');
  return m;
}

// Line pass material: view-space normal in rgb, outline weight in alpha. Skinning aware.
export function makeNormalMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uLine: { value: 1 } },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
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

// Simple unlit ink-wash material for painted backdrops (mountain layers, clouds, ribbons).
export function Wash(color, o = {}) {
  return new THREE.MeshBasicMaterial({ color, transparent: o.transparent ?? false, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true, map: o.map ?? null, vertexColors: o.vertexColors ?? false, fog: false });
}
