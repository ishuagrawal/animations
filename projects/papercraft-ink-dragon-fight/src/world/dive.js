// Inside the page. For a few seconds the camera travels through the paper itself: layers of tangled
// fibres rushing past, lamp-light glowing amber through them, ink racing ahead along each strand
// (capillary action), then the cool light of the world on the other side.
import * as THREE from 'three';

export function buildDive() {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const U = { uT: { value: 0 }, uK: { value: 0 }, uAspect: { value: 16 / 9 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      precision highp float; varying vec2 vUv; uniform float uT, uK, uAspect;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.0, w = 0.5; for (int i = 0; i < 5; i++){ a += w * n2(p); p = p * 2.02 + 9.7; w *= 0.5; } return a; }
      // one sheet of fibres: long wandering strands = ridges of warped noise, in two crossing directions
      vec2 fibres(vec2 p, float seed){
        vec2 w = p + vec2(fbm(p * 0.7 + seed), fbm(p * 0.7 - seed)) * 1.6;
        float a = abs(fbm(w * vec2(0.55, 3.2) + seed) - 0.5), b = abs(fbm(w.yx * vec2(0.6, 3.6) - seed * 1.7) - 0.5);
        float d = min(a, b);
        return vec2(1.0 - smoothstep(0.0, 0.035, d), 1.0 - smoothstep(0.0, 0.11, d));     // strand core, soft body
      }
      void main(){
        vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
        float k = uK;                                   // 0 → 1 through the sheet
        vec3 col = vec3(0.0); float cover = 0.0;
        // light: lamp amber behind us early, sky light ahead later
        vec3 amber = vec3(1.0, 0.62, 0.26), sky = vec3(0.62, 0.86, 1.0);
        float ahead = smoothstep(0.35, 0.95, k);
        vec3 glow = mix(amber * (0.26 - 0.16 * k), sky * 1.6, ahead) * exp(-dot(q, q) * mix(2.6, 0.5, ahead));
        const int LAY = 7;
        for (int i = LAY - 1; i >= 0; i--) {
          float fi = float(i);
          float z = fract(fi / float(LAY) - uT * 0.42);            // 1 far … 0 at the lens
          float sc = mix(7.0, 0.35, pow(1.0 - z, 1.6));            // layers swell as they pass
          vec2 p = q * sc + vec2(fi * 13.1, fi * 7.3) + q * 0.0;
          vec2 f = fibres(p, fi * 3.1 + floor(fi / float(LAY) - uT * 0.42) * 17.0);
          float fade = smoothstep(0.0, 0.12, z) * smoothstep(1.0, 0.8, z);
          // ink runs along strands: a front that is further along in the far layers (it outruns us)
          float inkFront = fbm(p * 0.35 + fi) * 0.7 + (1.0 - k) * 1.1 - z * 0.25;
          float inked = smoothstep(0.62, 0.5, inkFront);
          vec3 strand = mix(vec3(0.93, 0.86, 0.7), vec3(0.015, 0.014, 0.02), inked);
          strand *= mix(0.3, 0.8, z) * mix(0.55, 1.3, ahead) + glow * 0.9;
          float a = (f.x * 0.95 + f.y * 0.4) * fade * mix(1.0, 0.35, ahead * (1.0 - z));
          // bead of wet ink at the advancing tip on each strand
          float tip = smoothstep(0.08, 0.0, abs(inkFront - 0.56)) * f.y;
          strand = mix(strand, vec3(0.0), tip * 0.8) + vec3(0.9, 0.95, 1.0) * tip * 0.25 * f.x;
          col = mix(col, strand, a); cover = max(cover, a);
        }
        // the void between fibres: lit paper haze
        vec3 haze = glow + mix(vec3(0.06, 0.035, 0.02), sky * 0.5, ahead);
        col = mix(haze, col, clamp(cover, 0.0, 1.0));
        // enter from black (we came through the blot), leave into light
        col *= smoothstep(0.0, 0.08, k);
        col = mix(col, sky * 1.9, smoothstep(0.86, 1.0, k));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return { scene, camera, U };
}
