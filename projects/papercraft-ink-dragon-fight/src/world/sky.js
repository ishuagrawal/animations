// The sky is a sheet of paper too: a painted gradient dome with faint fibres and fold creases.
// Ink from the page above soaks through it as a feathered stain (uStain*), which the story uses.
import * as THREE from 'three';

export function makeSky({ radius = 420 } = {}) {
  const U = {
    uTop: { value: new THREE.Color('#2f8fdc') }, uMid: { value: new THREE.Color('#6fc3ee') }, uHor: { value: new THREE.Color('#d8f1f4') },
    uGlowDir: { value: new THREE.Vector3(-0.5, 0.25, -0.8).normalize() }, uGlowCol: { value: new THREE.Color('#fff0c8') }, uGlow: { value: 0.35 },
    uStainDir: { value: new THREE.Vector3(0.1, 0.9, -0.3).normalize() }, uStainR: { value: 0 }, uStainDrip: { value: 0 },
    uPaper: { value: 1 }, uGain: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vD; uniform vec3 uTop, uMid, uHor, uGlowDir, uGlowCol, uStainDir; uniform float uGlow, uStainR, uStainDrip, uPaper, uGain;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.0, w = 0.5; for (int i = 0; i < 5; i++){ a += w * n2(p); p = p * 2.03 + 3.7; w *= 0.5; } return a; }
      void main(){
        vec3 d = normalize(vD); float y = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.16, y)); c = mix(c, uTop, smoothstep(0.1, 0.62, y));
        c += uGlowCol * uGlow * pow(max(dot(d, uGlowDir), 0.0), 5.0);
        // paper: fibres + two faint fold creases
        vec2 sp = vec2(atan(d.x, -d.z), d.y) * vec2(60.0, 90.0);
        float fib = fbm(sp * vec2(1.0, 0.25)) - 0.5;
        float crease = smoothstep(0.012, 0.0, abs(d.y - 0.42 + 0.01 * sin(d.x * 9.0))) + smoothstep(0.01, 0.0, abs(d.x * 0.6 + d.z * 0.2 - 0.18));
        c *= 1.0 + uPaper * (fib * 0.05 + crease * 0.035);
        // the stain: a wet blot with feathered capillary edges
        float ang = acos(clamp(dot(d, uStainDir), -1.0, 1.0));
        vec2 q = d.xz * 14.0;
        float feather = (fbm(q * 0.6) - 0.5) * 0.45 + (fbm(q * 3.0) - 0.5) * 0.14 + (fbm(q * 11.0) - 0.5) * 0.05;
        float blot = smoothstep(0.0, 0.03 + uStainR * 0.08, uStainR * (1.0 + feather * 1.4) - ang);
        float halo = smoothstep(0.0, 0.22, uStainR * (1.25 + feather * 2.2) - ang);     // damp, darker paper around it
        c = mix(c, c * vec3(0.62, 0.66, 0.78), halo * 0.75 * step(0.0001, uStainR));
        c = mix(c, vec3(0.012, 0.012, 0.02), blot * step(0.0001, uStainR));
        gl_FragColor = vec4(c * uGain, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, U };
}
