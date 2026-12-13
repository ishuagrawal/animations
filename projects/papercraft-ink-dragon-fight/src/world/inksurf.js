// The body of the flood: a displaced sheet that rides the shared ink field. Thick rounded front,
// mirror-black surface (planar reflection + Fresnel), slow swells, sun glints; dries to matte.
import * as THREE from 'three';
import { INK, INK_GLSL } from '../gl/ink.js';

export function makeInkSurface(reflect, { size = 150, seg = 420 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const U = { ...INK, ...reflect.U, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#fff0d0') }, uSkyCol: { value: new THREE.Color('#9fc8f0') } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: true,
    vertexShader: /* glsl */`
      ${INK_GLSL}
      uniform mat4 uReflMatrix;
      varying vec3 vW; varying vec4 vRefl; varying float vLvl; varying vec3 vN; varying float vReach;
      // the ground the ink lies on: square/streets at 0, the harbour water below the quay, the stage boards
      float groundY(vec2 xz){
        float edge = xz.x > 17.4 ? 5.25 : 11.25;
        float g = mix(0.0, -1.22, smoothstep(edge - 0.05, edge + 0.9, xz.y));
        return mix(g, uStageY, inStage(xz));
      }
      float lvlAt(vec2 xz){ return inkLevel(xz); }
      void main(){
        vec3 p = position; float lvl = lvlAt(p.xz);
        float swell = (ifbm(p.xz * 0.6 + vec2(uInkTime * 0.35, uInkTime * 0.22)) - 0.5) * 0.09 + (ifbm(p.xz * 2.3 - uInkTime * 0.5) - 0.5) * 0.03;
        float wet = 1.0 - uInkDry;
        float h = lvl + swell * wet * smoothstep(0.02, 0.25, lvl);
        float e = 0.35;
        float hx = lvlAt(p.xz + vec2(e, 0.0)) - lvlAt(p.xz - vec2(e, 0.0)), hz = lvlAt(p.xz + vec2(0.0, e)) - lvlAt(p.xz - vec2(0.0, e));
        vN = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));
        p.y = groundY(p.xz) + h + 0.012;
        vLvl = lvl; vW = p; vReach = inkReach(p.xz); vRefl = uReflMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tRefl; uniform float uReflOn; uniform vec3 uSunDir, uSunCol, uSkyCol;
      uniform float uInkDry, uInkTime;
      varying vec3 vW; varying vec4 vRefl; varying float vLvl; varying vec3 vN; varying float vReach;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      void main(){
        if (vLvl < 0.003) discard;
        float wet = 1.0 - uInkDry;
        // fine ripples
        vec2 q = vW.xz * 1.6 + vec2(uInkTime * 0.6, -uInkTime * 0.4);
        vec3 rp = vec3(n2(q + vec2(0.31, 0.0)) - n2(q - vec2(0.31, 0.0)), 0.0, n2(q + vec2(0.0, 0.31)) - n2(q - vec2(0.0, 0.31)));
        vec3 N = normalize(vN + rp * 0.22 * wet);
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec2 uv = vRefl.xy / vRefl.w + N.xz * 0.045;
        // clamp: lamps reflected in the ink should read as bright, not blow out into bloom
        vec3 refl = min(mix(uSkyCol, texture2D(tRefl, uv).rgb, uReflOn), vec3(1.15));
        // ink is black first: only the bright parts of the world show in it, more at grazing angles
        vec3 col = vec3(0.006, 0.006, 0.01) + pow(max(refl, 0.0), vec3(1.7)) * mix(0.07, 0.62, fres) * wet;
        vec3 H = normalize(V + uSunDir);
        col += uSunCol * (pow(max(dot(N, H), 0.0), 380.0) * 5.0 + pow(max(dot(N, H), 0.0), 40.0) * 0.12) * wet;
        // dry ink: matte, slightly warm grey-black with paper tooth
        vec3 dry = vec3(0.045, 0.043, 0.047) * (0.85 + 0.3 * n2(vW.xz * 22.0));
        col = mix(col, dry, uInkDry);
        float a = smoothstep(0.003, 0.03, vLvl);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return { mesh, U };
}
