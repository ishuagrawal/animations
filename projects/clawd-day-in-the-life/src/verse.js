// Comic-print shading for every lit surface: light is quantised into a lit tone and a coloured
// shadow tone, the boundary between them breaks into halftone dots, deep shadow picks up hatch
// lines, and a painted-on wobble keeps flat colours from looking computer-clean.
import * as THREE from 'three';

export const VU = {
  uVerse: { value: new THREE.Vector4(0.5, 0, 1, 1) }, // x: pattern scale (1080 / render height) · y: stepped time · z: hatch · w: dots
  uVShadow: { value: new THREE.Color(0.72, 0.62, 1.2) },
  uVRim: { value: new THREE.Color(0, 0, 0) },
  uVGain: { value: 1.2 },
  uVDot: { value: 7 }, // halftone cell size in 1080p pixels
  uVRimT: { value: 0.8 }, // how grazing a surface must be before the rim light catches it
};

const PARS = /* glsl */ `
  uniform vec4 uVerse; uniform vec3 uVShadow; uniform vec3 uVRim; uniform float uVGain; uniform float uVDot; uniform float uVRimT;
  varying vec3 vVersePos;
  float vH3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vN3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(vH3(i), vH3(i + vec3(1,0,0)), f.x), mix(vH3(i + vec3(0,1,0)), vH3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(vH3(i + vec3(0,0,1)), vH3(i + vec3(1,0,1)), f.x), mix(vH3(i + vec3(0,1,1)), vH3(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
const BODY = /* glsl */ `
  // ---- verse shading ----
  float vAlbL = max(dot(diffuseColor.rgb, vec3(0.3333)), 0.03);
  float vK = dot(reflectedLight.directDiffuse, vec3(0.3333)) / vAlbL * uVGain;
  float vN1 = vN3(vVersePos * 2.3), vN2 = vN3(vVersePos * vec3(11.0, 2.6, 11.0) + 7.0);
  float vPaint = (vN1 - 0.5) * 0.11 + (vN2 - 0.5) * 0.07;
  vec3 vAmb = reflectedLight.indirectDiffuse;
  vec3 vDir = reflectedLight.directDiffuse / clamp(vK, 0.2, 1.0) * (uVGain / 1.2);
  vec2 vSp = gl_FragCoord.xy * uVerse.x;
  float vCs = cos(0.55), vSn = sin(0.55);
  vec2 vQ = mat2(vCs, -vSn, vSn, vCs) * vSp / uVDot;
  float vHt = length(fract(vQ) - 0.5) * 1.414;
  float vTone = smoothstep(0.2, 0.52, vK + (vN1 - 0.5) * 0.14);
  float vLit = mix(step(0.5, vTone), smoothstep(vHt - 0.14, vHt + 0.14, vTone * 1.3 - 0.15), uVerse.w);
  vec3 vLitC = (vAmb + vDir) * 0.8;
  vec3 vShC = vAmb * uVShadow;
  vec2 vHq = mat2(0.707, 0.707, -0.707, 0.707) * vSp;
  float vHl = smoothstep(0.5, 0.72, abs(fract(vHq.x / 6.5 + (vN2 - 0.5) * 0.5) - 0.5) * 2.0);
  vShC *= 1.0 - vHl * (1.0 - vLit) * smoothstep(0.16, 0.03, vK) * 0.3 * uVerse.z;
  vec3 vOut = mix(vShC, vLitC, vLit) * (1.0 + vPaint);
  #ifdef VERSE_RIM
    float vFr = 1.0 - saturate(dot(normal, geometryViewDir));
    vOut += uVRim * smoothstep(uVRimT, uVRimT + 0.08, vFr + (vHt - 0.5) * 0.2) * (0.3 + 0.7 * vLit);
  #endif
  vec3 outgoingLight = vOut + totalSpecular * 0.35 + totalEmissiveRadiance;
`;

export function verse(m) {
  if (!m || !m.isMeshStandardMaterial || m.userData.verse) return m;
  m.userData.verse = true;
  const rim = !!m.userData.rim;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, VU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vVersePos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVersePos = transformed;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + (rim ? '#define VERSE_RIM\n' : '') + PARS)
      .replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', BODY);
  };
  m.customProgramCacheKey = () => 'verse' + (rim ? 'R' : '');
  m.needsUpdate = true;
  return m;
}
export function verseScene(scene) {
  scene.traverse((o) => {
    if (!o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(verse);
  });
}
// per-shot look: shadow tint, rim colour, how much dotting/hatching
export function setLook(o = {}) {
  VU.uVShadow.value.set(o.shadow ?? 0xb09cff);
  if (o.shadowGain) VU.uVShadow.value.multiplyScalar(o.shadowGain);
  VU.uVRim.value.set(o.rim ?? 0x000000).multiplyScalar(o.rimI ?? 1);
  VU.uVGain.value = o.gain ?? 1.2;
  VU.uVerse.value.z = o.hatch ?? 1;
  VU.uVerse.value.w = o.dots ?? 1;
  VU.uVDot.value = o.dot ?? 7;
  VU.uVRimT.value = o.rimT ?? 0.8;
}
