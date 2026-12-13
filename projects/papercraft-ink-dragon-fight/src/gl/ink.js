// The ink field: one set of shared uniforms that every town material reads, so the flood stains
// every surface consistently. Ink spreads along a baked "flow distance" map (it runs down streets
// and around buildings), pools up to a level, wicks up walls with a feathered edge, and drains the
// colour just ahead of its front. Later it dries (matte) and recedes, returning the colour.
import * as THREE from 'three';

const white = new THREE.DataTexture(new Float32Array([1]), 1, 1, THREE.RedFormat, THREE.FloatType); white.needsUpdate = true;
export const INK = {
  uInkMap: { value: white },                        // R: flow distance / uInkMax, over uInkRect
  uInkRect: { value: new THREE.Vector4(-60, -60, 120, 120) }, // minX, minZ, sizeX, sizeZ
  uInkMax: { value: 100 },
  uInkOrigin: { value: new THREE.Vector2(0, 0) },
  uInkFront: { value: -100 },                       // metres of flow distance reached
  uInkSlope: { value: 1.6 },                        // how quickly the pool reaches full depth behind the front
  uInkLevelMax: { value: 0.32 },                    // pool depth
  uInkWick: { value: 1.3 },                         // extra height soaked up walls above the pool
  uInkDrain: { value: 6 },                          // metres ahead of the front that lose colour
  uInkDry: { value: 0 },                            // 0 wet & glossy → 1 dry & matte
  uInkRecede: { value: -100 },                      // flow distance behind which ink is gone again
  uInkGrey: { value: 0 },                           // global desaturation (mood)
  uInkTime: { value: 0 },
  // wet paper wilts: 1 = soaked card slumps, leans and cockles; 0 = stiff. Boxes (minX, minZ, maxX, maxZ) that stay rigid.
  uWilt: { value: 0 }, uNoWiltA: { value: new THREE.Vector4(-11.6, -21.5, 11.6, -9.6) }, uNoWiltB: { value: new THREE.Vector4(26.8, -8.6, 48.6, 6.5) },
  // the stage is its own small pool (ink pours onto the boards at a chosen moment)
  uStageRect: { value: new THREE.Vector4(-9.4, -19.8, 9.4, -10.75) },   // minX, minZ, maxX, maxZ (world)
  uStageY: { value: 1.1 }, uInkFront2: { value: -100 }, uInkOrigin2: { value: new THREE.Vector2(5, -11) },
  uPage: { value: new THREE.Vector3(27.6, 0, 5.4) },   // the mural page: x of its plane, how far the ink has soaked up it (0..1), its height
};

export const INK_GLSL = /* glsl */`
uniform sampler2D uInkMap; uniform vec4 uInkRect; uniform float uInkMax; uniform vec2 uInkOrigin;
uniform float uInkFront, uInkSlope, uInkLevelMax, uInkWick, uInkDrain, uInkDry, uInkRecede, uInkGrey, uInkTime;
uniform vec4 uStageRect; uniform float uStageY, uInkFront2; uniform vec2 uInkOrigin2; uniform vec3 uPage;
float inStage(vec2 xz){ return step(uStageRect.x, xz.x) * step(xz.x, uStageRect.z) * step(uStageRect.y, xz.y) * step(xz.y, uStageRect.w); }
// height of the ground the ink lies on here (stage boards, else street level)
float inkBase(vec2 xz){ return uStageY * inStage(xz); }
float ih(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float in2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ih(i), ih(i + vec2(1, 0)), f.x), mix(ih(i + vec2(0, 1)), ih(i + vec2(1, 1)), f.x), f.y); }
float ifbm(vec2 p){ float a = 0.0, w = 0.5; for (int i = 0; i < 4; i++){ a += w * in2(p); p = p * 2.03 + 7.1; w *= 0.5; } return a; }
// flow distance (m) from the splash to this ground position
float inkDist(vec2 xz){
  vec2 uv = (xz - uInkRect.xy) / uInkRect.zw;
  float d = texture2D(uInkMap, uv).r * uInkMax;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return mix(length(xz - uInkOrigin), d, inside);
}
// signed reach: > 0 where the flood has arrived (metres behind the front, with a lobed edge)
float inkReach(vec2 xz){
  float d = inkDist(xz);
  float lobes = (ifbm(xz * 0.35 + 3.0) - 0.5) * 5.0 + (ifbm(xz * 1.7) - 0.5) * 1.2;
  float street = uInkFront - d + lobes;
  float boards = uInkFront2 - length(xz - uInkOrigin2) + lobes * 0.35;
  return mix(street, boards, inStage(xz));
}
float inkGone(vec2 xz){ return smoothstep(uInkRecede - 2.5, uInkRecede + 0.5, mix(inkDist(xz), 14.0, inStage(xz)) - (ifbm(xz * 0.5) - 0.5) * 3.0); }
float inkLevel(vec2 xz){ return mix(uInkLevelMax, min(uInkLevelMax, 0.14), inStage(xz)) * (1.0 - exp(-max(inkReach(xz), 0.0) * uInkSlope)) * inkGone(xz); }
// x: ink coverage, y: colour drain, z: damp halo (wet paper just above the stain)
vec3 inkAt(vec3 wp){
  float reach = inkReach(wp.xz), gone = inkGone(wp.xz);
  float st = inStage(wp.xz);
  float lvl = mix(uInkLevelMax, min(uInkLevelMax, 0.14), st) * (1.0 - exp(-max(reach, 0.0) * uInkSlope));
  wp.y -= uStageY * st;
  // capillary feathering: soft tongues with a fine fibrous fringe
  float along = dot(wp.xz, vec2(0.8, 0.6));
  float tongue = ifbm(vec2(along * 1.7, wp.y * 0.35 + 3.0));
  float fringe = ifbm(vec2(along * 14.0, wp.y * 2.2)) - 0.5;
  float wick = uInkWick * mix(1.0, 0.45, st) * smoothstep(0.0, 7.0, reach) * (0.25 + tongue * 1.25);
  float top = lvl + wick;
  float a = smoothstep(-0.1, 0.14, top - wp.y + fringe * 0.16) * step(0.001, reach) * gone;
  // the mural that was swung across the street soaks through from the bottom
  float pg = step(abs(wp.x - uPage.x), 0.4) * step(-3.7, wp.z) * step(wp.z, 5.5) * step(0.001, uPage.y);
  a = mix(a, smoothstep(-0.1, 0.14, uPage.y * uPage.z * (0.5 + tongue * 1.0) - wp.y + fringe * 0.22) * gone, pg);
  float damp = smoothstep(0.75, 0.0, wp.y - top) * step(0.001, reach) * gone;
  float drain = smoothstep(-uInkDrain, 0.5, reach) * (1.0 - smoothstep(top + 0.5, top + 5.0, wp.y)) * gone;
  return vec3(a, max(drain * 0.9, uInkGrey), damp);
}
`;

// Patch a MeshStandard/Physical material so it reads the ink field. Returns the material.
export function inkPatch(mat, { ink = true } = {}) {
  if (!ink) return mat;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, INK);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vInkW; uniform float uWilt; uniform vec4 uNoWiltA, uNoWiltB;\n' + INK_GLSL + `
        float inBoxXZ(vec2 p, vec4 b){ return step(b.x, p.x) * step(p.x, b.z) * step(b.y, p.y) * step(p.y, b.w); }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 iw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            iw = instanceMatrix * iw;
          #endif
          vec4 ww = modelMatrix * iw;
          vInkW = ww.xyz;                                   // stains are computed where the card stood
          // wet paper: soaked card slumps, leans and cockles; it stiffens again when the ink dries
          float hgt = max(ww.y - 0.05, 0.0);
          if (abs(uWilt) > 0.001 && hgt > 0.0) {
            float wet = smoothstep(0.0, 9.0, inkReach(ww.xz)) * inkGone(ww.xz) * uWilt * (1.0 - inBoxXZ(ww.xz, uNoWiltA)) * (1.0 - inBoxXZ(ww.xz, uNoWiltB));
            vec2 dir = vec2(ifbm(ww.xz * 0.09 + 3.1) - 0.5, ifbm(ww.xz * 0.09 + 9.7) - 0.5) * 2.0;
            ww.xz += dir * min(hgt * hgt * 0.03, 2.2) * wet;                      // curls more the higher it stands
            ww.xz += vec2(sin(ww.y * 2.6 + ww.z * 1.3), cos(ww.y * 2.3 + ww.x * 1.5)) * 0.07 * wet * smoothstep(0.0, 1.5, hgt);
            ww.y -= hgt * 0.12 * wet;
            mvPosition = viewMatrix * ww; gl_Position = projectionMatrix * mvPosition;
          } }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vInkW;\n' + INK_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 inkV = inkAt(vInkW);
        float inkL = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(inkL) * vec3(0.93, 0.95, 1.0), inkV.y);
        diffuseColor.rgb *= mix(1.0, 0.62, inkV.z * (1.0 - inkV.x));
        vec3 inkCol = mix(vec3(0.012, 0.012, 0.018), vec3(0.06, 0.058, 0.062), uInkDry);
        diffuseColor.rgb = mix(diffuseColor.rgb, inkCol, inkV.x);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, mix(0.13, 0.85, uInkDry), inkV.x);`)
      // lanterns and lit windows go dark as the flood passes beneath them (and relight when it recedes)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= 1.0 - smoothstep(-2.0, 2.0, inkReach(vInkW.xz)) * inkGone(vInkW.xz);`);
  };
  mat.customProgramCacheKey = () => 'ink6';
  return mat;
}
