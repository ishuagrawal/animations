// The battle's canvas: a hanging rice-paper scroll. Every blow leaves a mark on it — pigment and ink
// landing wet, blooming outward through the fibres with a feathered edge and a darker pooled rim,
// colours bleeding into one another (wet-in-wet). Up to 28 stains, each a closed-form function of its age.
import * as THREE from 'three';

const N = 28;
export function makeScroll({ w = 15, h = 6.6 } = {}) {
  const U = {
    uS: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, -1e3)) },   // x, y (metres on the sheet), radius, t0
    uC: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 0)) },      // rgb pigment (transmittance colour), strength
    uTime: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) }, uMud: { value: 0 }, uUnroll: { value: 1 }, uDry: { value: 0 }, uSize: { value: new THREE.Vector2(w, h) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      #define N ${N}
      uniform vec4 uS[N]; uniform vec4 uC[N]; uniform float uTime, uMud, uUnroll, uDry; uniform vec3 uLight; uniform vec2 uSize;
      varying vec2 vUv;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.0, w = 0.5; for (int i = 0; i < 5; i++){ a += w * n2(p); p = p * 2.03 + 5.3; w *= 0.5; } return a; }
      void main(){
        if (vUv.y < 1.0 - uUnroll) discard;
        vec2 p = (vUv - 0.5) * uSize;
        // rice paper: warm white, long fibres, cloudy formation
        float fib = fbm(p * vec2(1.4, 9.0)) * 0.5 + fbm(p.yx * vec2(2.0, 11.0) + 7.0) * 0.5;
        float flecks = smoothstep(0.78, 0.86, n2(p * 26.0)) * 0.05;
        vec3 paper = vec3(0.955, 0.93, 0.87) * (0.94 + 0.1 * fbm(p * 0.6)) + (fib - 0.5) * 0.06 - flecks;
        vec3 T = vec3(1.0);            // transmittance of everything painted so far
        float wetSum = 0.0;
        for (int i = 0; i < N; i++) {
          float age = uTime - uS[i].w; if (age < 0.0 || uC[i].a <= 0.0) continue;
          // a stain lands fast then creeps: radius grows ~ sqrt-like; ragged capillary edge fixed in paper space
          float grow = 1.0 - exp(-age * 5.0), creep = 1.0 + 0.5 * (1.0 - exp(-age * 0.6));
          float r = uS[i].z * grow * creep;
          vec2 d = p - uS[i].xy; float dist = length(d); float ang = atan(d.y, d.x);
          float seed = float(i) * 3.17;
          float rag = (fbm(vec2(ang * 2.2 + seed, dist * 0.6 + seed)) - 0.5) * 0.7 + (fbm(p * 2.6 + seed) - 0.5) * 0.45 + (n2(vec2(ang * 16.0 + seed, 1.3)) - 0.5) * 0.18;
          float e = dist / max(r, 1e-4) + rag * 0.55;
          float body = 1.0 - smoothstep(0.72, 1.0, e);
          float rim = smoothstep(0.62, 0.9, e) * (1.0 - smoothstep(0.9, 1.02, e));      // pigment pools at the edge as it dries
          float halo = (1.0 - smoothstep(0.95, 1.5, e)) * 0.16;                           // damp paper beyond the edge
          float gran = 0.9 + 0.2 * fbm(p * 7.0 + seed);                                   // granulation in the paper's tooth
          float k = clamp((body * (0.62 + 0.38 * gran) + rim * 0.5) * uC[i].a, 0.0, 1.0);
          vec3 pig = mix(uC[i].rgb, vec3(dot(uC[i].rgb, vec3(0.3, 0.59, 0.11))) * 0.45, uMud);
          T *= mix(vec3(1.0), pig, k);
          T *= 1.0 - halo * (1.0 - body) * 0.5;
          wetSum += body * exp(-age * 0.5);
        }
        vec3 col = paper * T;
        // wet sheen where the paint is fresh
        col += vec3(0.08) * clamp(wetSum, 0.0, 1.0) * smoothstep(0.55, 0.75, fbm(p * 3.0 + uTime * 0.15)) * (1.0 - uDry);
        gl_FragColor = vec4(col * uLight, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); mesh.position.y = -h / 2;
  const g = new THREE.Group(); g.add(mesh);
  // rods
  const rodM = new THREE.MeshStandardMaterial({ color: '#5a3320', roughness: 0.5 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, w + 0.8, 12), rodM); top.rotation.z = Math.PI / 2; g.add(top);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, w + 0.6, 12), rodM); bot.rotation.z = Math.PI / 2; g.add(bot);
  for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshStandardMaterial({ color: '#f0bd45', roughness: 0.3 })); k.position.set(sx * (w / 2 + 0.36), 0, 0); bot.add(k); k.position.set(0, sx * (w / 2 + 0.36), 0); }
  let n = 0;
  const S = {
    group: g, mesh, U, w, h,
    // k 0 rolled up … 1 fully down
    unroll(k) { U.uUnroll.value = k; bot.position.y = -h * k; g.visible = k > 0.001; },
    clear() { n = 0; for (let i = 0; i < N; i++) { U.uS.value[i].set(0, 0, 0, -1e3); U.uC.value[i].set(0, 0, 0, 0); } },
    // stain at sheet coords (x right, y up from the sheet centre), radius in metres, pigment colour, at time t0
    stain(x, y, r, color, t0, strength = 1) { if (n >= N) return; const c = new THREE.Color(color); U.uS.value[n].set(x, y, r, t0); U.uC.value[n].set(c.r, c.g, c.b, strength); n++; },
  };
  return S;
}
