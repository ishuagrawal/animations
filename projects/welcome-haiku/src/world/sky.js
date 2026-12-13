// Sky dome, sun disc and glow, moon, stars, clouds, fog and every scene light.
// Pure function of (t, state.time): palettes are keyed at 0..5 (dawn, morning, golden, sunset, dusk, night)
// and interpolated with a smoothstep per segment. Nothing accumulates between frames.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/rand.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => x * x * (3 - 2 * x);
const DEG = Math.PI / 180;

// ---------------------------------------------------------------------------------------------
// Palettes. Index = time of day: 0 dawn · 1 morning · 2 golden · 3 sunset · 4 dusk · 5 night.
// ---------------------------------------------------------------------------------------------
const HEX = {
  skyTop:     ['#9FC9EE', '#7EC8F2', '#7AA9E6', '#6E62B8', '#3B3F86', '#0F1838'],
  skyMid:     ['#BFD9F1', '#A9DAF5', '#B9D4EE', '#F59E7A', '#A65FA0', '#1B2652'],
  horizon:    ['#FFD9C2', '#E9F6FF', '#FFE0A8', '#FFD08A', '#C77BA0', '#2E3F7E'],
  haze:       ['#FFE6D2', '#F4FBFF', '#FFEBC0', '#FFE6A8', '#F0A6B8', '#3A4F92'],
  fog:        ['#FBE3D2', '#DDF0FA', '#F2CDAE', '#E9A38C', '#B685A8', '#26356E'],
  sun:        ['#FFE3B8', '#FFF4DE', '#FFE2A8', '#FFE7A8', '#FFB4A0', '#FFF3C7'],
  hemiSky:    ['#BFD8F0', '#CFE8FF', '#C4DDF5', '#B9A6E0', '#5C6AB0', '#2A3F7A'],
  hemiGround: ['#F5C9A8', '#F2D3A0', '#F2C98C', '#E8A77F', '#9C6F94', '#4A3F6C'],
  key:        ['#FFD6B8', '#FFF4E0', '#FFD9A0', '#FFB38A', '#E7A0B0', '#8EA8FF'],
  rim:        ['#FFC8A0', '#FFF0D0', '#FFD08A', '#FFC070', '#E08AB0', '#9FB8FF'],
  cloudTop:   ['#FFE6D8', '#FFFFFF', '#FFDDC0', '#FFC9A8', '#C58FB0', '#3E4C86'],
  cloudUnder: ['#E8B8D0', '#CDBEEB', '#D9B9E0', '#A07BC8', '#5A5C9E', '#1C2452'],
  seaShallow: ['#7ACFD0', '#5FD3C9', '#57C2BE', '#F28B66', '#3E5F92', '#1F4A70'],
  seaDeep:    ['#3E8FB0', '#1F8FA8', '#2F7FA0', '#3D4B8C', '#26406E', '#16324F'],
  foam:       ['#FFF4EC', '#FFFFFF', '#FFF6E0', '#FFD8C2', '#C9B6E0', '#A9C8E8'],
  sand:       ['#F0D3A8', '#F2D9A2', '#F0CC8E', '#E8B56B', '#C49484', '#8E7F8C'],
};
// Scalars (HDR multipliers where > 1 so they bloom).
const NUM = {
  night:     [0, 0, 0, 0, 0.45, 1],
  sunPow:    [2.4, 3.0, 1.6, 1.3, 0.4, 0],    // sunset disc was 4.2: blew out and bloomed the whole top half
  sunGlow:   [0.9, 0.7, 0.4, 0.3, 0.5, 0],    // sunset glow was 1.2; the disc must outshine its own glow
  sunR:      [8, 8, 6, 4.2, 4.2, 4.2],        // disc radius in degrees (was 8 everywhere)
  sunCore:   [0, 0, 0.2, 0.8, 0.2, 0],        // white-hot centre of the disc
  glowFall:  [0, 0, 3, 6, 0, 0],              // glow fades up from the horizon (0 = no fade, as before)
  hazeAmt:   [0.3, 0.14, 0.06, 0.12, 0.35, 0.18],
  moonAmt:   [0, 0, 0, 0, 0.3, 1],
  hemiI:     [0.62, 0.7, 0.62, 0.46, 0.5, 0.55],
  keyI:      [1.9, 2.15, 2.3, 2.4, 1.4, 1.0],
  rimI:      [0.9, 0.8, 1.4, 2.2, 1.3, 0.55],
  envI:      [0.16, 0.18, 0.16, 0.10, 0.1, 0.06],
  cloudGlow: [0.35, 0.2, 0.4, 0.6, 0.6, 0.12],
  cloudFog:  [1, 1, 0.5, 0.35, 1, 1],         // share of scene fog the clouds take (clouds were fully fogged to cream)
  topLo:     [0.2, 0.2, 0.2, 0.08, 0.2, 0.2], // where the dome's top colour starts (lower = lavender reaches the frame)
  topHi:     [0.8, 0.8, 0.8, 0.5, 0.8, 0.8],
};
// Directions (normalised after interpolation). sunDir = toward the sun, keyDir/rimDir = toward the light.
const VEC = {
  sunDir: [[-0.7, 0.2, -0.68], [-0.3, 0.8, -0.5], [0.15, 0.36, -0.92], [0.06, 0.035, -1], [0.06, -0.13, -1], [0.06, -0.22, -1]],
  keyDir: [[-0.6, 0.45, 0.66], [-0.5, 0.8, 0.6], [-0.62, 0.55, 0.56], [-0.62, 0.42, 0.66], [-0.6, 0.38, 0.7], [-0.5, 0.7, 0.5]],
  rimDir: [[-0.45, 0.3, -0.84], [-0.1, 0.6, -0.8], [0.1, 0.4, -0.91], [0.08, 0.3, -0.95], [0.1, 0.28, -0.95], [0.3, 0.4, -0.87]],
};
const MOON_DIR = [0.3, 0.34, -0.89];
const MOON_COL = '#FFF3C7';
const NIGHT_TINT = '#3A4F92';
const SAND_BASE = '#F2D9A2'; // morning sand: the beach canvas is painted near this, env.sandTint multiplies it

// Shadow box for the key light (world metres). Centre and extents follow the spec.
const SH_CENTER = new THREE.Vector3(0, 0.6, 1);
const SH_MIN = [-9, 0, -7];
const SH_MAX = [9, 6, 9];
const SH_DIST = 30;
const STAR_R = 280;
const DOME_R = 300;
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const _eye = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _d = new THREE.Vector3();
const _px = new THREE.Vector2();
const SH_CORNERS = [];
for (const x of [SH_MIN[0], SH_MAX[0]]) for (const y of [SH_MIN[1], SH_MAX[1]]) for (const z of [SH_MIN[2], SH_MAX[2]]) SH_CORNERS.push(new THREE.Vector3(x, y, z));

// Orient a directional light's orthographic shadow camera so it encloses the shadow box exactly.
function fitKeyShadow(light, dir) {
  _eye.copy(SH_CENTER).addScaledVector(dir, SH_DIST);
  light.position.copy(_eye);
  _fwd.copy(SH_CENTER).sub(_eye).normalize();
  _right.crossVectors(_fwd, WORLD_UP).normalize();
  _up.crossVectors(_right, _fwd);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const c of SH_CORNERS) {
    _d.copy(c).sub(_eye);
    const x = _d.dot(_right), y = _d.dot(_up), z = _d.dot(_fwd);
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const cam = light.shadow.camera;
  cam.left = x0 - 0.2; cam.right = x1 + 0.2;
  cam.bottom = y0 - 0.2; cam.top = y1 + 0.2;
  cam.near = Math.max(0.1, z0 - 0.5); cam.far = z1 + 0.5;
  cam.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------------------------
const NOISE_GLSL = /* glsl */ `
  float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vn(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    float a = mix(mix(h31(i), h31(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 0.0)), h31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
    float b = mix(mix(h31(i + vec3(0.0, 0.0, 1.0)), h31(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 1.0)), h31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
    return mix(a, b, f.z);
  }
`;

const DOME_VS = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DOME_FS = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uHaze; uniform float uHazeAmt;
  uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunPow; uniform float uSunGlow;
  uniform float uSunRad; uniform float uSunCore; uniform float uGlowFall; uniform float uTopLo; uniform float uTopHi;
  uniform vec3 uMoonDir; uniform vec3 uMoonCol; uniform float uMoonAmt; uniform float uNight; uniform vec3 uNightTint;
  varying vec3 vDir;
  ${NOISE_GLSL}
  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    // vertical gradient: horizon -> mid -> top
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.26, y));
    col = mix(col, uTop, smoothstep(uTopLo, uTopHi, y));
    // soft haze band hugging the sea horizon
    float haze = exp(-max(y, 0.0) * 13.0) * uHazeAmt;
    col = mix(col, uHaze, clamp(haze, 0.0, 1.0));
    // faint night nebula wisps
    float neb = smoothstep(0.4, 0.95, vn(d * 2.6) * 0.65 + vn(d * 6.5) * 0.35);
    col += uNightTint * neb * uNight * 0.09 * smoothstep(0.05, 0.6, y);
    // sun: wide warm glow, then a big soft disc (about 8 degrees across the edge)
    float cs = dot(d, uSunDir);
    float sc = max(cs, 0.0);
    float low = exp(-max(y, 0.0) * uGlowFall); // glow hugs the horizon instead of filling the sky
    col += uSunCol * uSunGlow * (0.22 * pow(sc, 3.0) + 0.5 * pow(sc, 16.0)) * low;
    col += uSunCol * uSunGlow * 0.6 * pow(sc, 140.0);
    // disc: radius uSunRad degrees, soft edge about 1 degree wide, brighter centre
    float rad = uSunRad * 0.01745329;
    float disc = smoothstep(cos(rad + 0.004), cos(rad - 0.004), cs);
    float core = pow(sc, 900.0);
    col = mix(col, uSunCol * uSunPow * (0.92 + uSunCore * core), disc);
    // moon: cool halo, then a mottled disc
    float cm = max(dot(d, uMoonDir), 0.0);
    col += uMoonCol * uMoonAmt * (0.1 * pow(cm, 5.0) + 0.5 * pow(cm, 48.0));
    float craters = 0.9 + 0.12 * vn(d * 48.0) + 0.08 * vn(d * 130.0);
    float mdisc = smoothstep(0.9975, 0.9983, dot(d, uMoonDir));
    col = mix(col, uMoonCol * craters * 1.3 * uMoonAmt, mdisc * uMoonAmt);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VS = /* glsl */ `
  attribute float aSize; attribute float aPhase; attribute float aSpeed; attribute float aBright; attribute vec3 aColor;
  uniform float uTime; uniform float uNight; uniform float uScale;
  varying vec3 vColor; varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float tw = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
    float tw2 = 0.5 + 0.5 * sin(uTime * aSpeed * 2.3 + aPhase * 1.7);
    float twinkle = 0.6 * tw * tw + 0.4 * tw2 * tw2;
    vA = uNight * aBright * (0.25 + 0.75 * twinkle);
    vColor = aColor;
    gl_PointSize = aSize * uScale * (0.8 + 0.4 * twinkle);
    gl_Position = projectionMatrix * mv;
  }
`;

const STAR_FS = /* glsl */ `
  varying vec3 vColor; varying float vA;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float a = exp(-dot(c, c) * 1.6) * vA * 2.2;
    if (a < 0.002) discard;
    gl_FragColor = vec4(vColor * a, 1.0);
  }
`;

const CLOUD_VS = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec3 vWN; varying vec3 vWP;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWP = wp.xyz;
    vWN = normalize(mat3(modelMatrix) * normal);
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const CLOUD_FS = /* glsl */ `
  #include <fog_pars_fragment>
  uniform vec3 uTop; uniform vec3 uUnder; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmb;
  uniform float uGlow; uniform vec3 uGlowCol; uniform float uCloudFog;
  varying vec3 vWN; varying vec3 vWP;
  void main() {
    vec3 n = normalize(vWN);
    vec3 v = normalize(cameraPosition - vWP);
    float up = smoothstep(-0.35, 0.85, n.y);
    vec3 base = mix(uUnder, uTop, up);
    float lit = clamp(dot(n, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = base * (uAmb + uSunCol * (0.25 + 0.75 * lit));
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
    col += uGlowCol * uGlow * (0.35 * rim + 0.25 * pow(max(dot(v, uSunDir), 0.0), 6.0));
    gl_FragColor = vec4(col, 1.0);
    vec3 preFog = col;
    #include <fog_fragment>
    // scale how much of the fog reaches the clouds (1 = full fog, as before)
    gl_FragColor.rgb = mix(preFog, gl_FragColor.rgb, uCloudFog);
  }
`;

// ---------------------------------------------------------------------------------------------
// Clouds: merged squashed spheres with a flat, lilac-tinted underside. Built once.
// ---------------------------------------------------------------------------------------------
function cloudGeometry(seed) {
  const r = rng(seed);
  const W = 15 + r() * 12;
  const n = 7 + Math.floor(r() * 5);
  const parts = [];
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    const bell = 1 - Math.abs(u - 0.5) * 2; // 0 at the ends, 1 in the middle
    const rad = (2.2 + 2.6 * bell) * (0.8 + 0.4 * r());
    const x = (u - 0.5) * W + (r() - 0.5) * 2;
    const y = rad * (0.25 + 0.65 * r()) + bell * 2.2;
    const z = (r() - 0.5) * 3;
    const g = new THREE.SphereGeometry(rad, 20, 14);
    g.translate(x, y, z);
    parts.push(g);
  }
  const geo = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  // flatten everything below the base line so each cloud sits on a soft flat floor
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const y = pos.getY(k);
    if (y < 0) pos.setY(k, y * 0.12);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// ---------------------------------------------------------------------------------------------
export function createSky(scene, renderer) {
  // ---- pre-built palette tracks (lerped in place every frame) ----
  const CK = {}, OUT = {};
  for (const k in HEX) {
    CK[k] = HEX[k].map((h) => new THREE.Color(h));
    OUT[k] = new THREE.Color();
  }
  const NOUT = {};
  for (const k in NUM) NOUT[k] = 0;
  const VK = {}, VOUT = {};
  for (const k in VEC) {
    VK[k] = VEC[k].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
    VOUT[k] = new THREE.Vector3();
  }
  const sandBase = new THREE.Color(SAND_BASE);
  const SAND_R = CK.sand.map((c) => new THREE.Color(c.r / sandBase.r, c.g / sandBase.g, c.b / sandBase.b));
  const sandTint = new THREE.Color(1, 1, 1);
  const cMoon = new THREE.Color(MOON_COL);
  const cNightTint = new THREE.Color(NIGHT_TINT);
  const cAmb = new THREE.Color();
  const moonV = new THREE.Vector3(...MOON_DIR).normalize();
  const sunV = new THREE.Vector3(0, 1, 0); // pure sun direction (dome and sun disc)

  const env = {
    time: 0,
    night: 0,
    sunDir: new THREE.Vector3(0, 1, 0),
    sunColor: new THREE.Color(),
    skyTop: OUT.skyTop,
    skyHorizon: OUT.horizon,
    fogColor: OUT.fog,
    seaShallow: OUT.seaShallow,
    seaDeep: OUT.seaDeep,
    foam: OUT.foam,
    sandTint,
    keyDir: new THREE.Vector3(-0.5, 0.7, 0.5).normalize(),
    // extras beyond the contract
    skyMid: OUT.skyMid,
    rimDir: new THREE.Vector3(0, 0.4, -1).normalize(),
    rimColor: OUT.rim,
    moonDir: moonV,
  };

  // ---- fog ----
  scene.fog = new THREE.Fog(OUT.fog.getHex(), 30, 220);
  const bg = new THREE.Color();
  scene.background = bg;

  // ---- lights ----
  const hemi = new THREE.HemisphereLight(0xbfd8f0, 0xf5c9a8, 1.0);
  const key = new THREE.DirectionalLight(0xffd6b8, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 4;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.target.position.copy(SH_CENTER);
  const rim = new THREE.DirectionalLight(0xffc8a0, 1.0);
  rim.target.position.copy(SH_CENTER);
  scene.add(hemi, key, key.target, rim, rim.target);
  fitKeyShadow(key, env.keyDir);

  // ---- sky dome ----
  const domeMat = new THREE.ShaderMaterial({
    vertexShader: DOME_VS,
    fragmentShader: DOME_FS,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: OUT.skyTop },
      uMid: { value: OUT.skyMid },
      uHorizon: { value: OUT.horizon },
      uHaze: { value: OUT.haze },
      uHazeAmt: { value: 0 },
      uSunDir: { value: sunV },
      uSunCol: { value: OUT.sun },
      uSunPow: { value: 0 },
      uSunGlow: { value: 0 },
      uSunRad: { value: 8 },
      uSunCore: { value: 0 },
      uGlowFall: { value: 0 },
      uTopLo: { value: 0.2 },
      uTopHi: { value: 0.8 },
      uMoonDir: { value: moonV },
      uMoonCol: { value: cMoon },
      uMoonAmt: { value: 0 },
      uNight: { value: 0 },
      uNightTint: { value: cNightTint },
    },
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 48, 32), domeMat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  // ---- stars: fixed positions, deterministic twinkle ----
  const sr = rng(7);
  const NS = 2400;
  const sPos = new Float32Array(NS * 3);
  const sSize = new Float32Array(NS);
  const sPhase = new Float32Array(NS);
  const sSpeed = new Float32Array(NS);
  const sBright = new Float32Array(NS);
  const sCol = new Float32Array(NS * 3);
  const STAR_TINTS = [[1, 1, 1], [0.75, 0.9, 1.0], [1.0, 0.92, 0.7]];
  for (let k = 0; k < NS; k++) {
    const y = 0.02 + sr() * 0.98;
    const a = sr() * Math.PI * 2;
    const rr = Math.sqrt(1 - y * y);
    sPos[k * 3] = Math.cos(a) * rr * STAR_R;
    sPos[k * 3 + 1] = y * STAR_R;
    sPos[k * 3 + 2] = Math.sin(a) * rr * STAR_R;
    const big = sr();
    sSize[k] = big > 0.988 ? 7.0 + sr() * 2.5 : big > 0.93 ? 3.6 + sr() * 1.6 : 2.2 + sr() * 1.0;
    sBright[k] = big > 0.988 ? 1.2 : 0.45 + 0.55 * sr();
    sPhase[k] = sr() * Math.PI * 2;
    sSpeed[k] = 0.8 + sr() * 3.2;
    const tint = STAR_TINTS[Math.floor(sr() * STAR_TINTS.length) % 3];
    sCol[k * 3] = tint[0]; sCol[k * 3 + 1] = tint[1]; sCol[k * 3 + 2] = tint[2];
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  starGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sSize, 1));
  starGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(sPhase, 1));
  starGeo.setAttribute('aSpeed', new THREE.Float32BufferAttribute(sSpeed, 1));
  starGeo.setAttribute('aBright', new THREE.Float32BufferAttribute(sBright, 1));
  starGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(sCol, 3));
  const starMat = new THREE.ShaderMaterial({
    vertexShader: STAR_VS,
    fragmentShader: STAR_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uScale: { value: 1 } },
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  stars.visible = false;
  scene.add(stars);

  // ---- clouds ----
  const cloudMat = new THREE.ShaderMaterial({
    vertexShader: CLOUD_VS,
    fragmentShader: CLOUD_FS,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
  });
  Object.assign(cloudMat.uniforms, {
    uTop: { value: OUT.cloudTop },
    uUnder: { value: OUT.cloudUnder },
    uSunDir: { value: env.sunDir },
    uSunCol: { value: OUT.sun },
    uAmb: { value: cAmb },
    uGlow: { value: 0 },
    uGlowCol: { value: OUT.sun },
    uCloudFog: { value: 1 },
  });
  const cloudGeos = [0, 1, 2, 3].map((k) => cloudGeometry(101 + k * 17));
  const cr = rng(31);
  const clouds = [];
  for (let k = 0; k < 12; k++) {
    const sea = k < 7; // seven over the sea (-Z), five behind the dunes (+Z)
    const dist = 60 + cr() * 120;
    const ang = (cr() - 0.5) * 100 * DEG;
    const mesh = new THREE.Mesh(cloudGeos[k % cloudGeos.length], cloudMat);
    const s = 0.9 + (dist / 180) * 0.6;
    mesh.scale.setScalar(s);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    const x0 = Math.sin(ang) * dist;
    const z = (sea ? -1 : 1) * Math.cos(ang) * dist;
    const y = 1.5 + dist * 0.035 + cr() * 3 + (cr() < 0.25 ? 5 : 0);
    const v = (0.25 + cr() * 0.35) * (cr() < 0.5 ? -1 : 1);
    const R = dist * 1.2;
    mesh.position.set(x0, y, z);
    scene.add(mesh);
    clouds.push({ mesh, x0, y, z, v, R });
  }

  // ---- renderer size (stars scale with the frame height) ----
  const drawScale = () => {
    if (renderer && renderer.getDrawingBufferSize) {
      renderer.getDrawingBufferSize(_px);
      return Math.max(0.5, _px.y / 540);
    }
    return 1;
  };

  // ---- per-frame update ----
  return {
    update(t, state) {
      const T = clamp(state && Number.isFinite(state.time) ? state.time : 0, 0, 5);
      const i = Math.min(4, Math.floor(T));
      const j = i + 1;
      const f = smooth(T - i);

      for (const k in CK) OUT[k].copy(CK[k][i]).lerp(CK[k][j], f);
      for (const k in NUM) NOUT[k] = NUM[k][i] + (NUM[k][j] - NUM[k][i]) * f;
      for (const k in VK) VOUT[k].copy(VK[k][i]).lerp(VK[k][j], f).normalize();
      sandTint.copy(SAND_R[i]).lerp(SAND_R[j], f);

      sunV.copy(VOUT.sunDir);
      const night = NOUT.night;
      const nightMix = smooth(clamp((night - 0.25) / 0.6, 0, 1));
      env.time = T;
      env.night = night;
      env.sunDir.copy(sunV).lerp(moonV, nightMix).normalize();
      env.sunColor.copy(OUT.sun).lerp(cMoon, nightMix);
      env.keyDir.copy(VOUT.keyDir);
      env.rimDir.copy(VOUT.rimDir);
      env.rimColor.copy(OUT.rim);

      // lights
      hemi.color.copy(OUT.hemiSky);
      hemi.groundColor.copy(OUT.hemiGround);
      hemi.intensity = NOUT.hemiI;
      key.color.copy(OUT.key);
      key.intensity = NOUT.keyI;
      fitKeyShadow(key, env.keyDir);
      rim.color.copy(OUT.rim);
      rim.intensity = NOUT.rimI;
      rim.position.copy(env.rimDir).multiplyScalar(SH_DIST).add(SH_CENTER);
      scene.environmentIntensity = NOUT.envI;

      // fog and background
      scene.fog.color.copy(OUT.fog);
      bg.copy(OUT.horizon);

      // dome
      const du = domeMat.uniforms;
      du.uHazeAmt.value = NOUT.hazeAmt;
      du.uSunPow.value = NOUT.sunPow;
      du.uSunGlow.value = NOUT.sunGlow;
      du.uSunRad.value = NOUT.sunR;
      du.uSunCore.value = NOUT.sunCore;
      du.uGlowFall.value = NOUT.glowFall;
      du.uTopLo.value = NOUT.topLo;
      du.uTopHi.value = NOUT.topHi;
      du.uMoonAmt.value = NOUT.moonAmt;
      du.uNight.value = night;

      // stars
      stars.visible = night > 0.01;
      starMat.uniforms.uTime.value = t;
      starMat.uniforms.uNight.value = night;
      starMat.uniforms.uScale.value = drawScale();

      // clouds: no shadows, slow drift that wraps out of frame
      cAmb.copy(OUT.hemiSky).multiplyScalar(0.55);
      cAmb.r += OUT.hemiGround.r * 0.3;
      cAmb.g += OUT.hemiGround.g * 0.3;
      cAmb.b += OUT.hemiGround.b * 0.3;
      cloudMat.uniforms.uGlow.value = NOUT.cloudGlow;
      cloudMat.uniforms.uCloudFog.value = NOUT.cloudFog;
      for (const c of clouds) {
        const w = 2 * c.R;
        let x = (c.x0 + c.v * t + c.R) % w;
        if (x < 0) x += w;
        c.mesh.position.x = x - c.R;
      }

      return env;
    },
  };
}
