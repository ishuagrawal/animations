// Effects kit: instanced flocks (pages, bars, bugs, confetti) and camera-facing puffs (steam,
// flame, smoke, sparks). Everything is posed from a time value, so frames are reproducible.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// A pool of instances of one mesh. set(i, …) each frame, then commit(count).
export class Flock {
  constructor(parent, geometry, material, n, o = {}) {
    this.n = n;
    this.mesh = new THREE.InstancedMesh(geometry, material, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = o.cast ?? true;
    this.mesh.receiveShadow = o.recv ?? true;
    this.mesh.frustumCulled = false;
    if (o.fx) this.mesh.layers.set(2);
    if (o.color) {
      this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.mesh.count = 0;
    parent.add(this.mesh);
  }
  set(i, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    _e.set(rx, ry, rz, 'YXZ');
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz));
    this.mesh.setMatrixAt(i, _m);
  }
  hide(i) {
    _m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(i, _m);
  }
  color(i, hex) {
    this.mesh.setColorAt(i, _c.set(hex));
  }
  commit(count = this.n) {
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// Soft camera-facing puffs with a colour ramp over life. kind: steam | fire | smoke | spark | dust
const PUFF_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv; varying float vAge, vSeed, vAlpha;
  uniform int uKind; uniform float uTime; uniform vec3 uTint;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
  void main(){
    vec2 q = vUv * 2.0 - 1.0;
    float r = length(q);
    float nz = n2(q * 2.2 + vSeed * 17.0 + vec2(0.0, -uTime * 1.5)) * 0.6 + n2(q * 5.0 + vSeed * 31.0) * 0.4;
    float body = smoothstep(1.0, 0.25, r + (nz - 0.5) * 0.7);
    vec3 col; float a;
    if (uKind == 1) { // fire: white-hot core → yellow → orange → deep red, fading
      float heat = (1.0 - vAge) * (0.55 + 0.6 * body);
      col = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.08), smoothstep(0.25, 0.6, heat));
      col = mix(col, vec3(1.0, 0.95, 0.7), smoothstep(0.7, 1.0, heat));
      col *= 0.95 * uTint;
      a = body * 0.42 * smoothstep(1.0, 0.7, vAge) * smoothstep(0.0, 0.06, vAge);
    } else if (uKind == 2) { // smoke
      col = uTint * (0.35 + 0.3 * nz);
      a = body * 0.55 * smoothstep(1.0, 0.4, vAge) * smoothstep(0.0, 0.15, vAge);
    } else if (uKind == 3) { // spark: tiny hot dot
      col = mix(vec3(1.0, 0.5, 0.1), vec3(1.0, 0.95, 0.75), 1.0 - vAge) * 5.0 * uTint;
      a = smoothstep(1.0, 0.0, r) * smoothstep(1.0, 0.6, vAge);
    } else { // steam / dust
      col = uTint;
      a = body * 0.42 * smoothstep(1.0, 0.3, vAge) * smoothstep(0.0, 0.25, vAge);
    }
    gl_FragColor = vec4(col, a * vAlpha);
  }`;
const PUFF_VERT = /* glsl */ `
  attribute vec3 aPos; attribute vec4 aData; // size, age, seed, alpha
  varying vec2 vUv; varying float vAge, vSeed, vAlpha;
  void main(){
    vUv = uv; vAge = aData.y; vSeed = aData.z; vAlpha = aData.w;
    float rot = aData.z * 6.28 + aData.y * (aData.z - 0.5) * 3.0;
    float c = cos(rot), s = sin(rot);
    vec2 corner = mat2(c, -s, s, c) * position.xy * aData.x;
    vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
    mv.xy += corner;
    gl_Position = projectionMatrix * mv;
  }`;
export class Puffs {
  constructor(parent, n, kind = 'steam', tint = 0xffffff) {
    this.n = n;
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    g.setAttribute('uv', base.attributes.uv);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.data.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', this.pos);
    g.setAttribute('aData', this.data);
    const K = { steam: 0, fire: 1, smoke: 2, spark: 3, dust: 0 }[kind];
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uKind: { value: K }, uTime: { value: 0 }, uTint: { value: new THREE.Color(tint) } },
      vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, transparent: true, depthWrite: false,
      blending: K === 1 || K === 3 ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(2);
    this.mesh.renderOrder = K === 2 ? 5 : 6;
    g.instanceCount = 0;
    parent.add(this.mesh);
  }
  set(i, x, y, z, size, age, seed, alpha = 1) {
    this.pos.setXYZ(i, x, y, z);
    this.data.setXYZW(i, size, age, seed, alpha);
  }
  commit(count, time = 0) {
    this.mesh.geometry.instanceCount = count;
    this.pos.needsUpdate = true;
    this.data.needsUpdate = true;
    this.mat.uniforms.uTime.value = time;
  }
}

// A lazy wisp of steam rising from a point (world-space parent). Call update(t) each frame.
export function steam(parent, x, y, z, n = 7, scale = 1) {
  const p = new Puffs(parent, n, 'steam', 0xffffff);
  return {
    puffs: p,
    update(t, amt = 1) {
      for (let i = 0; i < n; i++) {
        const life = 2.2, ph = (t / life + i / n) % 1;
        const sway = Math.sin(ph * 5 + i * 1.7 + t * 0.6) * 0.035 * scale * (0.4 + ph);
        p.set(i, x + sway, y + ph * 0.42 * scale, z + Math.cos(ph * 4 + i) * 0.02 * scale, (0.07 + ph * 0.13) * scale, ph, (i * 0.37) % 1, amt * 0.8);
      }
      p.commit(n, t);
    },
  };
}
