// Stylised animated ocean with a lacy shoreline (contract §sea).
// Two meshes: the water (transparent, so the sand shows through the shallows) and a
// shore decal (foam + wet sand) that sits on the sand where the foam washes up.
// Everything is a pure function of t; update() only writes uniforms.
import * as THREE from 'three';
import * as BEACH from './beach.js';

const WATER_Y = -0.08;

// ---- shoreline model: the same formula lives in GLSL (shoreW / shoreWd) ----
function shoreWJS(x) {
  return 0.13 * Math.sin(0.55 * x + 0.6) + 0.07 * Math.sin(1.37 * x + 2.1) + 0.03 * Math.sin(3.1 * x + 0.3);
}

// Fallback slope if beach.js is missing (matches the contract: -0.6 at z=-8, -2 at z=-20).
function fallbackGround(z) {
  if (z >= -4.2) return 0;
  if (z >= -8) return (-0.6 * (-4.2 - z)) / 3.8;
  if (z >= -20) return -0.6 - (1.4 * (-8 - z)) / 12;
  return -2 - 0.05 * (-20 - z);
}
// Ground the shoreline is measured against. Uses beach.js groundHeight when it actually
// crosses the water plane (x = 0, z in [-7, -3]), otherwise the contract's profile.
function resolveGround() {
  const g = BEACH.groundHeight;
  const ok = (v) => Number.isFinite(v);
  if (typeof g === 'function') {
    const a = g(0, -7), b = g(0, -3);
    if (ok(a) && ok(b) && a < WATER_Y && b > WATER_Y) return (x, z) => g(x, z);
  }
  return (x, z) => fallbackGround(z);
}
function measureShore(ground) {
  let lo = -7, hi = -3;
  for (let i = 0; i < 40; i++) {
    const m = 0.5 * (lo + hi);
    if (ground(0, m) < WATER_Y) lo = m; else hi = m;
  }
  const s0 = 0.5 * (lo + hi);
  const slope = (ground(0, s0 + 0.05) - ground(0, s0 - 0.05)) / 0.1;
  return { s0, slope: Math.min(0.6, Math.max(0.05, Number.isFinite(slope) ? slope : 0.16)) };
}

// ---- wave table (shared by both shaders) ----
const WDIRS = [[0.22, 1], [-0.45, 1], [0.7, 1], [-0.2, 1]].map(([x, z]) => {
  const l = Math.hypot(x, z);
  return [x / l, z / l];
});
const WK = [0.628, 1.366, 2.856, 5.71];
const WW = [1.2, 2.0, 2.8, 3.8];
const WA = [0.045, 0.022, 0.01, 0.004];
const WPH = [0.0, 1.7, 3.1, 4.4];
const f4 = (v) => v.toFixed(5);
const WAVE_CONST = /* glsl */ `
const vec2 WDIR[4] = vec2[4](${WDIRS.map(([x, z]) => `vec2(${f4(x)},${f4(z)})`).join(', ')});
const float WK[4] = float[4](${WK.map(f4).join(', ')});
const float WW[4] = float[4](${WW.map(f4).join(', ')});
const float WA[4] = float[4](${WA.map(f4).join(', ')});
const float WPH[4] = float[4](${WPH.map(f4).join(', ')});
`;

// Uniforms and helpers used by both stages (declared once per stage).
const COMMON = /* glsl */ `
uniform float uTime;
uniform float uChop;
uniform float uSlope;
uniform float uS0;
uniform float uWater;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uFoam;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform vec3 uSand;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
${WAVE_CONST}
float shoreW(float x) { return 0.13 * sin(0.55 * x + 0.6) + 0.07 * sin(1.37 * x + 2.1) + 0.03 * sin(3.1 * x + 0.3); }
float shoreWd(float x) { return 0.0715 * cos(0.55 * x + 0.6) + 0.0959 * cos(1.37 * x + 2.1) + 0.093 * cos(3.1 * x + 0.3); }
// Swell grows a little far out and stays gentle at the beach.
float ampF(float z) { return mix(1.25, 0.4, smoothstep(-70.0, -7.0, z)) * uChop; }
// returns (height, dh/dx, dh/dz); p = (x, z)
vec3 waveField(vec2 p) {
  float A = ampF(p.y);
  vec3 r = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 d = WDIR[i];
    float k = WK[i];
    float a = WA[i] * A;
    float ph = dot(d, p) * k - WW[i] * uTime + WPH[i];
    float s = sin(ph), c = cos(ph);
    r.x += a * s;
    r.y += a * k * d.x * c;
    r.z += a * k * d.y * c;
  }
  return r;
}
float h12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
`;

const WATER_VERT = /* glsl */ `
${COMMON}
varying vec3 vW;
varying float vVD;
void main() {
  vec3 wf = waveField(position.xz);
  vec3 p = vec3(position.x, uWater + uSlope * shoreW(position.x) + wf.x, position.z);
  vW = p;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vVD = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const WATER_FRAG = /* glsl */ `
${COMMON}
varying vec3 vW;
varying float vVD;
void main() {
  vec2 xz = vW.xz;
  float q = xz.y - (uS0 + shoreW(xz.x));   // landward (toward +z) is positive
  float seaD = max(-q, 0.0);               // distance from the waterline, seaward

  vec3 wf = waveField(xz);
  vec3 N = normalize(vec3(-(wf.y + uSlope * shoreWd(xz.x)), 1.0, -wf.z));
  vec3 V = normalize(cameraPosition - vW);
  vec3 L = normalize(uSunDir);
  vec3 R = reflect(-V, N);

  // Toon depth bands: four crisp colour steps, anti-aliased.
  float gs = sqrt(clamp(seaD / 34.0, 0.0, 1.0)) * 4.0;
  float e0 = floor(gs);
  float aa = fwidth(gs) * 0.8 + 0.01;
  float band = e0 + smoothstep(1.0 - aa, 1.0, gs - e0);
  vec3 col = mix(uShallow, uDeep, min(band, 3.0) / 3.0);
  col *= 1.0 + 0.04 * sin(xz.x * 0.9 + sin(xz.y * 0.37 + uTime * 0.3) * 1.7);

  // Sand seen through the shallows.
  float shallow = 1.0 - smoothstep(0.0, 2.8, seaD);
  col = mix(col, mix(uShallow, uSand, 0.3) * 1.05, shallow * 0.7);

  // Stylised crests: light ridges where the swell is high, slightly deeper troughs.
  float hn = wf.x / (0.081 * ampF(xz.y));
  float crest = smoothstep(0.5, 0.85, hn);
  col = mix(col, uShallow * 1.25 + 0.05, crest * 0.45 * (1.0 - shallow * 0.5));
  col *= mix(0.97, 1.0, smoothstep(-0.6, 0.0, hn));

  // Cel light on the wave facets.
  float ndl = dot(N, L);
  col *= mix(0.94, 1.05, smoothstep(0.42, 0.47, ndl));

  // Fresnel sky reflection.
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 skyC = mix(uSkyHorizon, uSkyTop, smoothstep(0.0, 0.55, R.y));
  col = mix(col, skyC, clamp(fres * 0.5, 0.0, 0.32));

  // Sun / moon glints.
  float sd = max(dot(R, L), 0.0);
  col += uSunColor * (pow(sd, 90.0) * 2.5 + pow(sd, 10.0) * 0.08);

  // Sparkly glitter path toward the sun (or moon). Emissive > 1 so it blooms.
  vec2 Lh = length(L.xz) > 0.02 ? normalize(L.xz) : vec2(0.0, -1.0);
  vec2 rel = xz - cameraPosition.xz;
  float al = dot(rel, Lh);
  float lat = dot(rel, vec2(-Lh.y, Lh.x));
  float hw = 0.22 + 0.06 * max(al, 0.0);
  float path = exp(-(lat * lat) / (2.0 * hw * hw)) * smoothstep(1.0, 6.0, al) * (1.0 - smoothstep(150.0, 260.0, al));
  float cellS = 0.07 + 0.012 * max(al, 0.0);
  float tw = h12(floor(xz / cellS) + floor(uTime * 4.0) * vec2(7.1, 3.3));
  float spark = smoothstep(0.86, 0.98, tw);
  col += uSunColor * path * (0.06 + spark) * mix(3.0, 2.0, uNight);

  // Swell sheen travelling in toward the shore: soft, wavy, continuous along its length
  // (low-frequency intensity, never on/off), faint, and gone before the shore foam.
  float rip = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ph = fract(uTime / 3.4 + fi * 0.37);
    float qi = mix(-2.8, -0.5, ph)
      + 0.14 * sin(xz.x * 0.45 + fi * 2.3 + uTime * 0.35)
      + 0.04 * sin(xz.x * 1.9 - fi * 1.1 + uTime * 0.5);
    float dq = (q - qi) / 0.055;
    float line = exp(-dq * dq);
    float swell = 0.6 + 0.4 * sin(xz.x * 0.31 + fi * 1.7 + sin(xz.x * 0.13 + uTime * 0.25) * 1.5);
    float life = smoothstep(0.0, 0.18, ph) * (1.0 - smoothstep(0.7, 1.0, ph)) * (1.0 - smoothstep(-0.95, -0.6, qi));
    rip += line * swell * life;
  }
  rip *= 1.0 - smoothstep(12.0, 34.0, vVD);
  col = mix(col, uFoam, clamp(rip * 0.2, 0.0, 0.16));

  // Scene fog (same near/far as the scene; colour from env.fogColor).
  float alpha = mix(0.55, 1.0, smoothstep(0.0, 3.5, seaD));
  float fogF = smoothstep(uFogNear, uFogFar, vVD);
  col = mix(col, uFogColor, fogF);
  alpha = max(alpha, fogF);
  gl_FragColor = vec4(col, alpha);
}
`;

const DECAL_VERT = /* glsl */ `
${COMMON}
varying vec3 vW;
varying float vVD;
void main() {
  vec3 wf = waveField(position.xz);
  float qv = position.z - (uS0 + shoreW(position.x));
  float waterF = 1.0 - smoothstep(-0.12, 0.02, qv);   // waves only where there is water
  vec3 p = position + vec3(0.0, wf.x * waterF, 0.0);
  vW = p;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vVD = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const DECAL_FRAG = /* glsl */ `
${COMMON}
varying vec3 vW;
varying float vVD;
float h22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// Voronoi F1 and F2 with slowly drifting cell points.
vec2 voronoiF(vec2 p, float t) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = vec2(h22(n + g), h22(n + g + 17.3));
      o = 0.5 + 0.5 * sin(t * 0.9 + 6.2831 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return vec2(sqrt(d1), sqrt(d2));
}
// 0 at the start of the 6 s cycle, rises fast (swash), then drains slowly; periodic.
float riseFall(float p) {
  if (p < 0.4) { float a = p / 0.4; return 1.0 - pow(1.0 - a, 3.0); }
  float b = (p - 0.4) / 0.6;
  return 0.5 + 0.5 * cos(3.14159265 * b);
}
void main() {
  vec2 xz = vW.xz;
  float t = uTime;
  float q = xz.y - (uS0 + shoreW(xz.x));   // landward positive
  float ph = fract(t / 6.0);
  float a = riseFall(ph);
  float aLag = riseFall(fract(ph + 0.86)); // wet sand trails the foam by ~0.8 s
  float reach = 0.62 * a;
  float wetReach = 0.06 + 0.5 * aLag;

  // Domain-warped Voronoi: irregular lace instead of a tile grid.
  vec2 wp = xz + vec2(0.12 * sin(xz.y * 3.1 + t * 0.4) + 0.05 * sin(xz.x * 7.0 - t * 0.6),
                      0.10 * sin(xz.x * 2.7 + t * 0.5));
  vec2 F = voronoiF(wp * vec2(6.5, 8.0) + vec2(0.0, t * 0.3), t);
  // Frothy bubbles: round blobs around each cell point, with a little web between them.
  float bub = 1.0 - smoothstep(0.3, 0.46, F.x);
  float lace = clamp(bub + 0.3 * smoothstep(0.04, 0.26, F.y - F.x) * (1.0 - bub), 0.0, 1.0);
  float jit = 0.09 * sin(xz.x * 2.1 + t * 0.7) + 0.05 * sin(xz.x * 5.3 - t * 1.1) + 0.03 * sin(xz.x * 11.0 + t * 2.0);
  float front = reach + jit * (0.35 + 0.65 * a);
  float band = (1.0 - smoothstep(front - 0.07, front + 0.03, q)) * smoothstep(-0.5, -0.22, q);
  float core = 1.0 - smoothstep(-0.02, 0.1 + 0.22 * a, q);
  float foam = clamp(band * mix(0.15 + 0.85 * lace, 1.0, core), 0.0, 1.0);
  float wet = (1.0 - smoothstep(wetReach - 0.05, wetReach + 0.03, q)) * smoothstep(-0.03, 0.02, q);

  vec3 wetCol = uSand * 0.5;
  vec3 col = mix(wetCol, uFoam, foam);
  float alpha = max(foam * 0.96, wet * 0.82);

  float fogF = smoothstep(uFogNear, uFogFar, vVD);
  col = mix(col, uFogColor, fogF);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createSea(scene, renderer) {
  const ground = resolveGround();
  const { s0, slope } = measureShore(ground);

  const U = {
    uTime: { value: 0 },
    uChop: { value: 1 },
    uSlope: { value: slope },
    uS0: { value: s0 },
    uWater: { value: WATER_Y },
    uShallow: { value: new THREE.Color('#5FD3C9') },
    uDeep: { value: new THREE.Color('#1F8FA8') },
    uSkyTop: { value: new THREE.Color('#7EC8F2') },
    uSkyHorizon: { value: new THREE.Color('#E9F6FF') },
    uFoam: { value: new THREE.Color('#FFFFFF') },
    uSunDir: { value: new THREE.Vector3(0.3, 0.5, -0.8).normalize() },
    uSunColor: { value: new THREE.Color('#FFF4DE') },
    uNight: { value: 0 },
    uSand: { value: new THREE.Color('#F2D9A2') },
    uFogColor: { value: new THREE.Color('#FBE3D2') },
    uFogNear: { value: 30 },
    uFogFar: { value: 220 },
  };

  // Water grid: dense near the shore, coarse toward the horizon. Covers x in [-300, 300], z in [-4.4, -300].
  const axis = (segs) => {
    const out = [];
    for (const [a, b, step] of segs) {
      const n = Math.max(1, Math.round((b - a) / step));
      for (let i = 0; i < n; i++) out.push(a + ((b - a) * i) / n);
    }
    out.push(segs[segs.length - 1][1]);
    return out;
  };
  const xsW = axis([[-300, -70, 4.6], [-70, -20, 0.6], [-20, 20, 0.15], [20, 70, 0.6], [70, 300, 4.6]]);
  const zsW = axis([[-4.4, -12, 0.1], [-12, -40, 0.5]]);
  for (let i = 1; i <= 40; i++) zsW.push(-40 - 260 * (i / 40) ** 2);

  // Shore decal grid: covers the wash zone on both sides of the waterline.
  const xsD = axis([[-300, -30, 1.5], [-30, 30, 0.25], [30, 300, 1.5]]);
  const zsD = axis([[-5.8, -3.8, 0.04]]);

  const buildGrid = (xs, zs, yOf) => {
    const nx = xs.length, nz = zs.length;
    const pos = new Float32Array(nx * nz * 3);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const k = (j * nx + i) * 3;
        const x = xs[i], z = zs[j];
        pos[k] = x;
        pos[k + 1] = yOf ? yOf(x, z) : 0;
        pos[k + 2] = z;
      }
    }
    const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    let n = 0;
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
        idx[n++] = a; idx[n++] = c; idx[n++] = b;
        idx[n++] = b; idx[n++] = c; idx[n++] = d;
      }
    }
    // Up normals: the post-process AO pass reads normals, and a missing attribute reads as zero.
    const nrm = new Float32Array(nx * nz * 3);
    for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g;
  };

  // Static base height (waves are added in the shader; the AO prepass sees this flat base).
  const waterGeo = buildGrid(xsW, zsW, (x) => WATER_Y + slope * shoreWJS(x));
  // Decal sits on the sand (or the water surface) plus a hair, so it never z-fights.
  const decalGeo = buildGrid(xsD, zsD, (x, z) => Math.max(WATER_Y + slope * shoreWJS(x), ground(x, z)) + 0.012);

  const waterMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const decalMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: DECAL_VERT,
    fragmentShader: DECAL_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const water = new THREE.Mesh(waterGeo, waterMat);
  water.frustumCulled = false;
  water.renderOrder = 0;
  scene.add(water);

  const decal = new THREE.Mesh(decalGeo, decalMat);
  decal.frustumCulled = false;
  decal.renderOrder = 1;
  scene.add(decal);

  const DEF_SUN = new THREE.Vector3(0.3, 0.5, -0.8);
  const DEF_WHITE = new THREE.Color(1, 1, 1);
  const SAND_BASE = new THREE.Color('#F2D9A2');
  const setCol = (u, c, fb) => {
    const s = c && Number.isFinite(c.r) ? c : fb;
    u.value.setRGB(s.r, s.g, s.b);
  };

  return {
    update(t, state, env) {
      const e = env || {};
      U.uTime.value = t;
      const gust = state && Number.isFinite(state.gust) ? Math.min(1, Math.max(0, state.gust)) : 0;
      U.uChop.value = 1 + 0.35 * gust;

      setCol(U.uShallow, e.seaShallow, U.uShallow.value);
      setCol(U.uDeep, e.seaDeep, U.uDeep.value);
      setCol(U.uSkyTop, e.skyTop, U.uSkyTop.value);
      setCol(U.uSkyHorizon, e.skyHorizon, U.uSkyHorizon.value);
      setCol(U.uFoam, e.foam, DEF_WHITE);
      setCol(U.uSunColor, e.sunColor, U.uSunColor.value);
      setCol(U.uFogColor, e.fogColor, U.uFogColor.value);
      const sd = e.sunDir && Number.isFinite(e.sunDir.x) ? e.sunDir : DEF_SUN;
      U.uSunDir.value.set(sd.x, sd.y, sd.z).normalize();
      U.uNight.value = Number.isFinite(e.night) ? Math.min(1, Math.max(0, e.night)) : 0;

      const tint = e.sandTint && Number.isFinite(e.sandTint.r) ? e.sandTint : DEF_WHITE;
      U.uSand.value.setRGB(SAND_BASE.r * tint.r, SAND_BASE.g * tint.g, SAND_BASE.b * tint.b);

      const fog = scene.fog;
      if (fog && Number.isFinite(fog.near)) U.uFogNear.value = fog.near;
      if (fog && Number.isFinite(fog.far)) U.uFogFar.value = fog.far;
    },
  };
}
