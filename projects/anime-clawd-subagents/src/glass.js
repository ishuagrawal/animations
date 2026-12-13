// Anime glass: nearly clear fill, a pale cyan body tint, a bright fresnel edge that doubles as
// its outline, and two hard vertical highlight streaks — the way cel glass is drawn. Sits on
// layer 1 so it does not hide the outlines of what is inside it.
import * as THREE from 'three';
import { LIGHT } from './cel.js';

export function Glass(o = {}) {
  const u = {
    uTint: { value: new THREE.Color(o.tint ?? 0xcfeef5) },
    uEdge: { value: new THREE.Color(o.edge ?? 0x6fb3c8) },
    uFill: { value: o.fill ?? 0.1 },
    uStreak: { value: o.streak ?? 1 },
    uFrost: { value: o.frost ?? 0 },
    uSunCol: LIGHT.uSunCol, uSkyCol: LIGHT.uSkyCol, uFlash: LIGHT.uFlash,
    uGlowPos: LIGHT.uGlowPos, uGlowCol: LIGHT.uGlowCol, uGlowRad: LIGHT.uGlowRad,
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: o.side ?? THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vObj;
      void main() {
        vObj = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mv = viewMatrix * w;
        vV = -mv.xyz;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vObj;
      uniform vec3 uTint, uEdge, uSunCol, uSkyCol, uFlash;
      uniform vec3 uGlowPos[3]; uniform vec3 uGlowCol[3]; uniform float uGlowRad[3];
      uniform float uFill, uStreak, uFrost;
      float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 V = normalize(vV);
        float ndv = abs(dot(N, V));
        float fres = 1.0 - ndv;
        vec3 light = mix(uSkyCol, uSunCol, 0.55);
        vec3 col = uTint * light;
        float a = uFill + uFrost * 0.45;
        // bright edge then a thin darker outline at the very silhouette
        float fw = fwidth(fres);
        float edge = smoothstep(0.55, 0.75, fres);
        col = mix(col, vec3(1.0) * light * 1.1, edge * 0.6);
        a = max(a, edge * 0.55);
        float sil = smoothstep(0.86 - fw, 0.9 + fw, fres);
        col = mix(col, uEdge * light * 0.7, sil);
        a = max(a, sil * 0.9);
        // hard highlight streaks (view-space normal bands)
        float s1 = smoothstep(0.50 - fw * 4.0, 0.52, N.x) * smoothstep(0.66, 0.64 - fw * 4.0, N.x);
        float s2 = smoothstep(-0.40, -0.38, N.x) * smoothstep(-0.32, -0.34, N.x);
        float st = max(s1, s2 * 0.7) * uStreak * smoothstep(-0.2, 0.2, N.y + 0.6);
        col = mix(col, vec3(1.0) * max(light, vec3(0.8)) * 1.25, st);
        a = max(a, st * 0.95);
        // frost speckle (for the ice cube)
        if (uFrost > 0.0) {
          float sp = step(0.86, h(floor(vObj * 60.0)));
          col = mix(col, vec3(1.0) * light, sp * uFrost * 0.6);
          a = max(a, sp * uFrost * 0.5);
        }
        for (int i = 0; i < 3; i++) {
          float d = length(uGlowPos[i] - vW);
          col += uGlowCol[i] * (1.0 - smoothstep(uGlowRad[i] * 0.3, uGlowRad[i], d)) * (0.3 + edge);
        }
        col += uFlash * (0.3 + edge);
        gl_FragColor = vec4(col, a);
      }`,
  });
  m.userData.u = u;
  m.userData.glass = true;
  return m;
}
