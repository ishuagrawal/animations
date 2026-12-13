// ABOVE THE CLOUDS: a whale made of light, big as a mountain, in a moonlit sea of cloud.
// Envelope-birds wheel around it. Far off, the RSA-896 monolith stands up through the weather.
import * as THREE from 'three';
import { instanced, motes } from './city.js';
import { mono896 } from './worlds.js';
import { custom, glow, neon, pointsMat, toon } from '../gfx/materials.js';
import { clamp, rng, smooth, spline, TAU } from '../core/util.js';

const add = (g, geo, mat, p = [0, 0, 0], r = null) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (r) m.rotation.set(...r); g.add(m); return m; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- sky with aurora
export function auroraSky() {
  const m = custom(/* glsl */`
    uniform float uHot;
    void main() {
      vec3 d = normalize(vW - cameraPosition);
      float y = d.y, az = atan(d.x, -d.z);
      vec3 c = mix(vec3(.93, .54, .66), vec3(.46, .25, .66), smoothstep(-.02, .13, y));
      c = mix(c, vec3(.15, .12, .45), smoothstep(.1, .3, y));
      c = mix(c, vec3(.025, .03, .17), smoothstep(.26, .72, y));
      // high streaked cloud, brushed sideways
      float n = vnoise(vec2(az * 5.0, y * 46.0)) * .6 + vnoise(vec2(az * 13.0 + 4.0, y * 120.0)) * .4;
      float band = smoothstep(.56, .8, n) * smoothstep(.0, .06, y) * (1.0 - smoothstep(.13, .3, y));
      c = mix(c, vec3(1.0, .72, .66), band * .7);
      c = mix(c, vec3(1.15, .85, .7), benday(smoothstep(.62, .9, n) * .55, 7.0, .3) * band * .6);
      // aurora curtains
      for (int k = 0; k < 2; k++) {
        float fk = float(k);
        float base = .2 + fk * .12 + .07 * sin(az * 2.1 + fk * 2.0) + .035 * sin(az * 5.3 - uTime * .12);
        float up = y - base;
        float rays = vnoise(vec2(az * (34.0 + fk * 17.0) + vnoise(vec2(az * 4.0, uTime * .1)) * 5.0, uTime * .22));
        float sheet = smoothstep(-.012, .012, up) * exp(-max(up, 0.0) * (9.0 - fk * 2.0));
        float span = smoothstep(.25, .7, vnoise(vec2(az * 1.7 + fk * 7.0, 2.0)));
        vec3 ac = mix(vec3(.2, 1.0, .72), vec3(.55, .35, 1.0), smoothstep(0.0, .14, up));
        c += ac * sheet * (.3 + .9 * rays * rays) * span * .62;
      }
      // stars, and a few that twinkle large
      vec2 sp = vec2(az, y) * 230.0;
      float s = step(.996, h21(floor(sp))) * smoothstep(.45, .1, length(fract(sp) - .5));
      c += s * smoothstep(.1, .35, y) * (.6 + h21(floor(sp) + 3.0));
      vec2 bp = vec2(az, y) * 30.0;
      vec2 f = fract(bp) - .5 - (vec2(h21(floor(bp)), h21(floor(bp) + 7.0)) - .5) * .7;
      float big = step(.9, h21(floor(bp) + 11.0)) * (exp(-abs(f.x) * 90.0 - abs(f.y) * 14.0) + exp(-abs(f.y) * 90.0 - abs(f.x) * 14.0));
      c += big * smoothstep(.16, .4, y) * (.6 + .4 * sin(uTime * 3.0 + h21(floor(bp)) * 40.0));
      // first light
      vec3 day = mix(vec3(1.18, .78, .42), vec3(1.0, .5, .55), smoothstep(-.02, .12, y));
      day = mix(day, vec3(.45, .4, .78), smoothstep(.1, .34, y));
      day = mix(day, vec3(.13, .2, .52), smoothstep(.3, .75, y));
      day = mix(day, vec3(1.25, .98, .72), band * .75);
      day += vec3(.5, .34, .14) * exp(-abs(y) * 9.0) * pow(max(dot(normalize(d.xz), normalize(vec2(.5, -1.0))), 0.0), 7.0);
      c = mix(c, day, uDawn);
      // the alarm: the same sky printed in reds
      float lum = dot(c, vec3(.3, .5, .2));
      c = mix(c, vec3(lum * 2.4, lum * .28, lum * .55), uHot);
      oColor = vec4(c, 0.0);
      oNormal = vec4(0.0, 0.0, 1.0, 5000.0);
    }`, { uHot: { value: 0 } }, { side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3200, 48, 24), m);
  sky.frustumCulled = false; sky.renderOrder = -10;
  return sky;
}

export function moon(radius) {
  return new THREE.Mesh(new THREE.CircleGeometry(radius, 96), custom(/* glsl */`
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float n = vnoise(p * 3.1 + 2.0) * .6 + vnoise(p * 8.0) * .3 + vnoise(p * 21.0) * .1;
      vec3 c = mix(vec3(1.0, .93, .9), vec3(.9, .66, .82), smoothstep(.45, .7, n));
      c *= 1.0 - smoothstep(.72, 1.0, length(p)) * .16;
      c = mix(c, vec3(.86, .6, .8), benday(smoothstep(-.2, .9, dot(p, vec2(.7, -.7))) * .5, 8.0, .3));
      oColor = vec4(c * 1.04, 0.0);
      writeND(vW, vec3(0.0, 0.0, 1.0));
    }`, {}));
}

// ---------------------------------------------------------------- cloud
const NOISE = /* glsl */`
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float billow(vec2 p) { float n = vn(p); n = 1.0 - abs(n * 2.0 - 1.0); return 1.0 - n * n; }
float seaH(vec2 p, float t) {
  vec2 q = p + vec2(t * 3.0, t * 1.2);
  float h = billow(q * .0058) * 34.0 + billow(q * .0155 + 7.0) * 15.0 + billow(q * .041 + 3.0) * 5.5 + vn(q * .11) * 1.5;
  return h - 66.0 + (vn(p * .0016 + 9.0) - .5) * 34.0;
}`;

const CLOUD = /* glsl */`
// four inks: shadow violet, mauve, rose, cream
uniform float uHot;
vec3 cloudInk(float l) {
  vec3 c = mix(vec3(.07, .05, .25), vec3(.17, .11, .43), smoothstep(.22, .29, l));
  c = mix(c, vec3(.36, .22, .6), smoothstep(.48, .55, l));
  c = mix(c, vec3(.68, .38, .66), smoothstep(.72, .78, l));
  c = mix(c, vec3(1.0, .72, .74), smoothstep(.9, .93, l));
  vec3 d = mix(vec3(.3, .15, .42), vec3(.55, .25, .52), smoothstep(.22, .29, l));
  d = mix(d, vec3(.9, .44, .5), smoothstep(.48, .55, l));
  d = mix(d, vec3(1.15, .72, .48), smoothstep(.72, .78, l));
  d = mix(d, vec3(1.3, 1.08, .78), smoothstep(.9, .93, l));
  c = mix(c, d, uDawn);
  float lum = dot(c, vec3(.3, .5, .2));
  return mix(c, vec3(lum * 1.9, lum * .26, lum * .52), uHot);
}`;

export function cloudSea() {
  const mat = custom(CLOUD + NOISE + /* glsl */`
    void main() {
      vec2 p = vW.xz;
      float e = 2.4;
      float h = seaH(p, uTime);
      vec3 N = normalize(vec3(h - seaH(p + vec2(e, 0), uTime), e, h - seaH(p + vec2(0, e), uTime)));
      float l = dot(N, normalize(vec3(-.55, .42, -.3))) * .62 + .33 + (h + 28.0) * .0066;
      l += (vn(p * .09) - .5) * .1;
      vec3 c = cloudInk(l);
      c = mix(c, c * .74, benday(smoothstep(.55, .2, l) * .6, 7.0, .35));
      // the city's gold coming up through the thin places
      float low = smoothstep(-16.0, -40.0, h);
      float city = smoothstep(.52, .72, vn(p * .0042 + 3.0));
      c = mix(c, vec3(1.05, .52, .22), low * city * .8);
      c += vec3(1.2, .9, .5) * step(.93, h2(floor(p / 5.0))) * low * city * .55;
      c = mix(c, vec3(.2, .85, .9), low * smoothstep(.62, .8, vn(p * .0031 + 40.0)) * .5);
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      oNormal = vec4(0.0, 0.0, .45, -(viewMatrix * vec4(vW, 1.0)).z);
    }`, { uHot: { value: 0 } }, {
    vertexShader: NOISE + /* glsl */`
      out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec2 vUv; out vec3 vTint;
      uniform float uTime;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += seaH(w.xz, uTime);
        vW = w.xyz; vN = vec3(0, 1, 0); vL = position; vLN = normal; vUv = uv; vTint = vec3(1);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
  });
  // dense near the middle, stretched toward the horizon
  const g = new THREE.PlaneGeometry(2, 2, 420, 420).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const warp = v => Math.sign(v) * (Math.abs(v) * 520 + Math.pow(Math.abs(v), 4) * 2400);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, warp(p.getX(i)), 0, warp(p.getZ(i)));
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

// Rounded cumulus heads: displaced spheres in the same four inks.
export function cloudPuffs(items) {
  const mat = custom(CLOUD + /* glsl */`
    void main() {
      vec3 N = normalize(vN);
      float l = dot(N, normalize(vec3(-.55, .5, .1))) * .54 + .4;
      l += (vnoise(vW.xy * .13) - .5) * .12;
      vec3 c = cloudInk(l);
      c = mix(c, c * .76, benday(smoothstep(.6, .25, l) * .55, 7.0, .35));
      c = mix(c, vec3(1.1, .62, .42), smoothstep(-.35, -.95, N.y) * .75);
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      oNormal = vec4(0.0, 0.0, .45, -(viewMatrix * vec4(vW, 1.0)).z);
    }`, { uHot: { value: 0 } }, {
    vertexShader: /* glsl */`
      out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec2 vUv; out vec3 vTint;
      float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      float lump(vec3 d, float seed) {
        float a = 1.0 - abs(n3(d * 2.3 + seed) * 2.0 - 1.0);
        float b = 1.0 - abs(n3(d * 5.1 + seed * 1.7) * 2.0 - 1.0);
        return 1.0 + (1.0 - a * a) * .42 + (1.0 - b * b) * .16;
      }
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        float seed = instanceMatrix[3].x * .013 + instanceMatrix[3].z * .029;
        vec3 d = normalize(position);
        vec3 t = normalize(cross(d, abs(d.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), b = cross(d, t);
        vec3 p = d * lump(d, seed);
        vec3 d1 = normalize(d + t * .07), d2 = normalize(d + b * .07);
        vec3 n = normalize(cross(d1 * lump(d1, seed) - p, d2 * lump(d2, seed) - p));
        if (dot(n, d) < 0.0) n = -n;
        vec4 w = m * vec4(p, 1.0);
        mat3 nm = mat3(m);
        vec3 s2 = vec3(dot(nm[0], nm[0]), dot(nm[1], nm[1]), dot(nm[2], nm[2]));
        vW = w.xyz; vN = normalize(nm * (n / s2)); vL = position; vLN = d; vUv = uv; vTint = vec3(1);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
  });
  return instanced(new THREE.IcosahedronGeometry(1, 20), mat, items);
}

// ---------------------------------------------------------------- the whale
const L = 330, R = 42;
const RADIUS = [[0, .05], [.012, .28], [.04, .5], [.1, .73], [.22, .97], [.33, 1.0], [.47, .9], [.62, .62], [.76, .34], [.87, .16], [.95, .095], [1, .075]].map(([s, r]) => [s, [r]]);
const radius = s => spline(s, RADIUS)[0] * R;

export function spineAt(s, t) {
  return V(L * (.45 - s), Math.sin(s * Math.PI) * 5 + Math.sin(s * 4.6 - t * 1.55) * 15 * Math.pow(s, 1.8), 0);
}

// point on the skin: theta 0 = top of the back, PI/2 = the near (+z) flank
export function skinAt(s, th, t, out = V()) {
  const c = spineAt(s, t), r = radius(s);
  const cy = Math.cos(th), sz = Math.sin(th);
  const wide = 1.14 - .46 * smooth(.5, .9, s);
  const top = .72 + .3 * smooth(.35, .8, s);
  const throat = cy < 0 ? 1 + .14 * Math.sin(clamp((s - .02) / .42) * Math.PI) * -cy : 1;
  const jaw = 1 - .045 * Math.exp(-Math.pow((Math.abs(((th + Math.PI) % TAU) - Math.PI) - 2.02 - s * .6) * 14, 2)) * (1 - smooth(.14, .22, s));
  return out.set(c.x, c.y + r * cy * (cy > 0 ? top : throat) * jaw, r * wide * sz * jaw);
}

export function skinNormal(s, th, t) {
  const a = skinAt(Math.min(1, s + .004), th, t).sub(skinAt(Math.max(0, s - .004), th, t));
  const b = skinAt(s, th + .03, t).sub(skinAt(s, th - .03, t));
  const n = a.cross(b).normalize();
  const out = skinAt(s, th, t).sub(spineAt(s, t));
  return n.dot(out) < 0 ? n.negate() : n;
}

const SKIN = /* glsl */`
uniform float uLife;
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(cameraPosition - vW);
  float s = vUv.x, a = 1.0 - abs(fract(vUv.y) - .5) * 2.0;   // a: 0 belly, 1 spine
  float belly = 1.0 - smoothstep(.24, .4, a + (vnoise(vec2(s * 40.0, vUv.y * 20.0)) - .5) * .08);
  float mott = vnoise(vec2(s * 22.0, vUv.y * 13.0)) * .65 + vnoise(vec2(s * 70.0, vUv.y * 40.0)) * .35;
  vec3 base = mix(vec3(.07, .09, .33), vec3(.1, .22, .55), smoothstep(.4, .7, mott));
  base = mix(base, vec3(.55, .55, .92), belly);
  vec3 c = shadeToon(base, N, vW, 1.0, 0.0);
  // throat pleats
  float pleat = smoothstep(.2, .34, abs(fract(vUv.y * 84.0) - .5)) * belly * (1.0 - smoothstep(.36, .5, s));
  c *= 1.0 - pleat * .34;
  c += vec3(.35, .5, 1.0) * pleat * .09;
  // constellations in the skin
  vec2 g = vec2(s * 120.0, vUv.y * 56.0);
  vec2 id = floor(g); float h = h21(id);
  vec2 o = (vec2(h21(id + 3.0), h21(id + 9.0)) - .5) * .5;
  float d = length((fract(g) - .5 - o) * vec2(2.75, 4.5));
  float star = step(.84, h) * (1.0 - smoothstep(.28, .28 + h * .5, d)) * (1.0 - belly);
  float tw = .65 + .35 * sin(uTime * 3.0 + h * 80.0);
  c += mix(vec3(.45, 1.0, 1.0), vec3(1.0, .82, .45), step(.95, h)) * star * tw * 1.35 * uLife;
  // currents of light running nose to tail
  float lines = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float at = .4 + k * .15 + .035 * sin(s * (17.0 + k * 5.0) + k * 2.0);
    float w = .0045 + .002 * sin(s * 60.0 + k);
    float line = 1.0 - smoothstep(w, w + fwidth(a) * 1.5, abs(a - at));
    float pulse = pow(fract(s * 2.2 - uTime * .42 + k * .27), 5.0);
    lines += line * (.18 + pulse * 1.5) * smoothstep(.06, .16, s);
  }
  c += vec3(.35, .95, 1.0) * lines * uLife;
  float fr = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 2.4);
  c += mix(vec3(1.0, .42, .45), vec3(.16, .55, .95), smoothstep(-.4, .4, N.y)) * fr * .85;
  oColor = vec4(fogged(c, vW, .8), 0.0);
  writeND(vW, N);
}`;

// a (nu x nv) parametric sheet whose points are rewritten each frame
function surface(nu, nv, uv, mat) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uvs = new Float32Array((nu + 1) * (nv + 1) * 2), idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) uvs.set(uv(i / nu, j / nv), (i * (nv + 1) + j) * 2);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const k = i * (nv + 1) + j;
    idx.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  const v = V();
  mesh.userData.shape = fn => {
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      fn(i / nu, j / nv, v);
      pos.set([v.x, v.y, v.z], (i * (nv + 1) + j) * 3);
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  };
  return mesh;
}

function eyeMesh() {
  return new THREE.Mesh(new THREE.CircleGeometry(7.4, 64), custom(/* glsl */`
    uniform float uOpen; uniform vec2 uLook;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float lidTop = uOpen * .8 * (1.0 - p.x * p.x * .85), lidBot = -uOpen * .62 * (1.0 - p.x * p.x * .8);
      float inside = step(p.y, lidTop) * step(lidBot, p.y) * step(abs(p.x), .92);
      vec3 skin = vec3(.09, .1, .36) * (.8 + .3 * vnoise(p * 7.0));
      // creases around the lid
      float cr = smoothstep(.05, .0, abs(length(p * vec2(.92, 1.18)) - .98)) + smoothstep(.04, .0, abs(p.y - lidTop - .13)) * step(abs(p.x), .8);
      skin = mix(skin, vec3(.35, .65, 1.0), cr * .55);
      skin += vec3(.4, .9, 1.0) * smoothstep(.045, .0, abs(p.y - (p.y > 0.0 ? lidTop : lidBot))) * step(abs(p.x), .93) * .8;
      vec2 q = p - uLook;
      float r = length(q);
      vec3 iris = mix(vec3(1.25, .72, .22), vec3(.5, .16, .3), smoothstep(.16, .56, r));
      iris += vec3(.35, .3, .1) * step(.62, vnoise(vec2(atan(q.y, q.x) * 18.0, r * 7.0))) * smoothstep(.56, .2, r);
      vec3 c = mix(iris, vec3(.1, .08, .26), smoothstep(.54, .6, r));
      c = mix(c, vec3(.02, .01, .07), 1.0 - smoothstep(.22, .26, r));
      c = mix(c, vec3(1.45), 1.0 - smoothstep(.1, .12, length(q - vec2(.17, .2))));
      c = mix(c, vec3(1.2), 1.0 - smoothstep(.045, .06, length(q + vec2(.19, .12))));
      c *= 1.0 - smoothstep(lidTop - .3, lidTop, p.y) * .45;
      oColor = vec4(mix(skin, c, inside), 0.0);
      writeND(vW, normalize(vN));
    }`, { uOpen: { value: 0 }, uLook: { value: new THREE.Vector2(0, 0) } }));
}

export function whale() {
  const group = new THREE.Group();
  const mat = custom(SKIN, { uLife: { value: 1 } }, { side: THREE.DoubleSide });
  const r = rng(91);

  const body = surface(190, 100, (a, b) => [a, b], mat);
  const pecs = [1, -1].map(side => surface(36, 10, (a, b) => [.24 + a * .55, .28 + b * .2], mat));
  const fluke = surface(44, 12, (a, b) => [.55 + b * .4, .1 + a * .8], mat);
  const dorsal = surface(14, 8, (a, b) => [.6 + a * .1, .45 + b * .1], mat);
  group.add(body, ...pecs, fluke, dorsal);

  const eyes = [1, -1].map(() => { const e = eyeMesh(); group.add(e); return e; });
  const crystals = [];
  for (let i = 0; i < 90; i++) {
    const s = r.range(.34, .76), th = r.sign() * Math.pow(r(), 2) * .5;
    crystals.push({ s, th, h: r.range(.3, 1.9) * (1 - s * .5) });
  }
  const gems = instanced(new THREE.OctahedronGeometry(1, 0), neon('#ffffff', 1.6, { fog: .5 }),
    crystals.map((c, i) => ({ p: [0, 0, 0], s: [1, 1, 1], c: i % 9 === 0 ? '#ffc86a' : i % 4 === 0 ? '#c89aff' : '#6af4ff' })));
  group.add(gems);

  // stardust shed from the flanks and the flukes
  const N = 1900;
  const dust = Array.from({ length: N }, () => ({ s: r() < .45 ? r.range(.88, 1) : r.range(.22, .95), th: r.sign() * r.range(.9, Math.PI), ph: r(), v: r.range(.12, .34), out: r.range(4, 26), z: r.range(-1, 1) }));
  const dpos = new Float32Array(N * 3), dcol = new Float32Array(N * 3), dsz = new Float32Array(N);
  dust.forEach((d, i) => {
    const c = new THREE.Color(r.pick(['#8ff4ff', '#ffffff', '#ffd890', '#c8a8ff']));
    dcol.set([c.r, c.g, c.b], i * 3); dsz[i] = r.range(.2, 1) ** 2 + .12;
  });
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dg.setAttribute('color', new THREE.BufferAttribute(dcol, 3));
  dg.setAttribute('aSize', new THREE.BufferAttribute(dsz, 1));
  const points = new THREE.Points(dg, pointsMat(1.1, { intensity: .9 }));
  points.frustumCulled = false;
  group.add(points);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), sc = V(), up = V(0, 1, 0);
  group.userData = {
    eyes,
    life(v) { mat.uniforms.uLife.value = v; },
    eye(open, lx = 0, ly = 0) { eyes.forEach(e => { e.material.uniforms.uOpen.value = open; e.material.uniforms.uLook.value.set(lx, ly); }); },
    update(t) {
      body.userData.shape((a, b, v) => skinAt(a, (b - .5) * TAU + Math.PI * 0, t, v));
      // long pectoral fins, rowing slowly
      pecs.forEach((fin, i) => {
        const side = i ? -1 : 1;
        const root = skinAt(.27, side * 2.05, t);
        const flap = Math.sin(t * 1.15 - .6) * .22;
        fin.userData.shape((u, w, v) => {
          const chord = 30 * Math.pow(Math.sin(Math.PI * (u * .84 + .1)), .8) * (1 - u * .45) + 1.5;
          const bend = flap * u + Math.sin(t * 1.15 - u * 2.2) * .1 * u * u;
          const reach = u * 112;
          v.set(root.x - u * u * 62 + (w - .5) * chord * -1 + 6,
            root.y - Math.sin(.42 - bend) * reach + Math.sin(w * Math.PI) * 1.8 * (1 - u),
            root.z + side * Math.cos(.42 - bend) * reach - side * 3);
        });
      });
      const tail = spineAt(1, t), before = spineAt(.94, t);
      const slope = (tail.y - before.y) / Math.max(1, before.x - tail.x);
      fluke.userData.shape((u, w, v) => {
        const k = u * 2 - 1, ak = Math.abs(k);
        const chord = 40 * Math.pow(1 - ak, .55) + 3;
        const back = w * chord + ak * ak * 34 - (1 - ak) * (1 - ak) * w * w * 11 - 12;
        v.set(tail.x - back, tail.y + slope * back + Math.sin(t * 1.55 - 4.4 - w * 1.6) * 5 * w + Math.sin(w * Math.PI) * 1.2, k * 62);
      });
      dorsal.userData.shape((u, w, v) => {
        const base = skinAt(.6 + u * .09, 0, t);
        const h = Math.pow(w, 1) * 15 * Math.pow(1 - u, .5) * Math.min(1, u * 4);
        v.set(base.x - w * w * 11, base.y - 1 + h, (u - .5) * 0);
      });
      eyes.forEach((e, i) => {
        const side = i ? -1 : 1, s = .137, th = side * 1.78;
        const n = skinNormal(s, th, t);
        e.position.copy(skinAt(s, th, t)).addScaledVector(n, 1.5);
        e.quaternion.setFromUnitVectors(V(0, 0, 1), n);
      });
      crystals.forEach((c, i) => {
        const n = skinNormal(c.s, c.th, t);
        skinAt(c.s, c.th, t, p).addScaledVector(n, c.h * .6);
        q.setFromUnitVectors(up, n);
        sc.set(.45, c.h, .45);
        gems.setMatrixAt(i, m4.compose(p, q, sc));
      });
      gems.instanceMatrix.needsUpdate = true;
      dust.forEach((d, i) => {
        const k = (d.ph + t * d.v) % 1;
        skinAt(d.s, d.th, t, p);
        const c = spineAt(d.s, t);
        const dir = p.clone().sub(c).normalize();
        dpos[i * 3] = p.x - k * k * 70 + dir.x * k * d.out;
        dpos[i * 3 + 1] = p.y + dir.y * k * d.out + k * 5;
        dpos[i * 3 + 2] = p.z + dir.z * k * d.out + d.z * k * 8;
      });
      dg.attributes.position.needsUpdate = true;
    },
  };
  return group;
}

// ---------------------------------------------------------------- envelope birds
export function birds(count, flocks, seed) {
  const r = rng(seed);
  // two swept wings and a little envelope body, modelled flying toward +x
  const tri = [
    [.5, 0, 0], [-.45, 0, .16], [-.75, 0, 1.5],  [.5, 0, 0], [-.75, 0, 1.5], [-.2, 0, 1.0],
    [.5, 0, 0], [-.75, 0, -1.5], [-.45, 0, -.16],  [.5, 0, 0], [-.2, 0, -1.0], [-.75, 0, -1.5],
    [.55, .02, 0], [-.4, .02, -.2], [-.4, .02, .2],
  ].flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(tri.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tri.length / 3 * 2), 2));
  const mat = custom(/* glsl */`
    void main() {
      vec3 c = mix(vec3(1.2, 1.1, .95), vTint * 1.3, smoothstep(.35, 1.3, abs(vL.z)));
      oColor = vec4(fogged(c, vW, .55), 0.0);
      writeND(vW, vec3(0.0, 0.0, 1.0));
    }`, {}, {
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec2 vUv; out vec3 vTint;
      uniform float uTime;
      void main() {
        vec3 p = position;
        float ph = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .11;
        p.y += abs(p.z) * sin(floor(uTime * 12.0) / 12.0 * 7.0 + float(gl_InstanceID) * 1.7) * .62;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vW = w.xyz; vN = vec3(0, 1, 0); vL = position; vLN = normal; vUv = uv; vTint = instanceColor;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
  });
  const cols = ['#ffc860', '#ff7ac8', '#7af0ff', '#c8a0ff'];
  const list = Array.from({ length: count }, (_, i) => {
    const f = flocks[i % flocks.length];
    const k = Math.floor(i / flocks.length);
    const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1;
    return { f, off: [-row * r.range(3.4, 4.6) + r.range(-2, 2), r.range(-3, 3) + row * .2, side * row * r.range(2.6, 3.8) + r.range(-2, 2)], s: r.range(2, 3.6), c: cols[i % flocks.length % 4] };
  });
  const mesh = instanced(g, mat, list.map(b => ({ p: [0, 0, 0], s: [1, 1, 1], c: b.c })));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), s = V(), x = V(1, 0, 0), d = V(), y = V(0, 1, 0);
  mesh.userData.update = t => {
    list.forEach((b, i) => {
      const { f } = b;
      const a = f.a + t * f.w;
      p.set(f.c[0] + Math.cos(a) * f.r, f.c[1] + Math.sin(a * 2 + f.a) * 8, f.c[2] + Math.sin(a) * f.r * .6);
      d.set(-Math.sin(a) * Math.sign(f.w), 0, Math.cos(a) * .6 * Math.sign(f.w)).normalize();
      q.setFromAxisAngle(y, Math.atan2(-d.z, d.x));
      p.add(V(...b.off).applyQuaternion(q));
      s.setScalar(b.s);
      mesh.setMatrixAt(i, m4.compose(p, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

export function skyOcean() {
  const group = new THREE.Group();
  const r = rng(808);
  const updates = [];
  group.add(auroraSky());
  const mn = moon(150);
  mn.position.set(-560, 330, -1800); group.add(mn);
  add(group, new THREE.PlaneGeometry(1100, 1100), glow('#ff9ad0', .34), [-560, 330, -1810]);
  group.add(cloudSea());

  // cumulus towers standing out of the sea, framing the distance
  const puffs = [];
  const bank = (x, y, z, s, n) => {
    for (let i = 0; i < n; i++) {
      const k = i / n;
      puffs.push({ p: [x + r.range(-s, s) * (1.6 - k), y + k * s * 1.7 + r.range(-6, 6), z + r.range(-s, s) * .6], s: Array(3).fill(s * r.range(.45, .85) * (1.15 - k * .65)) });
    }
  };
  bank(-760, -50, -900, 120, 12); bank(-420, -60, -1300, 150, 14); bank(260, -60, -1500, 130, 11); bank(980, -40, -640, 150, 13);
  bank(-900, -50, -200, 90, 8); bank(1250, -50, -1300, 190, 14); bank(120, -80, -950, 70, 6); bank(-300, -70, -520, 46, 6); bank(560, -70, -380, 52, 6);
  for (let i = 0; i < 130; i++) {
    const a = r() * TAU, d = r.range(240, 1400);
    const x = Math.cos(a) * d, z = Math.sin(a) * d - 100;
    if (z > 120 && x > -300 && x < 420) continue;          // keep the view of the whale open
    puffs.push({ p: [x, -46 + r.range(-8, 4), z], s: Array(3).fill(r.range(14, 36)) });
  }
  group.add(cloudPuffs(puffs));

  const mono = mono896();
  mono.position.set(760, -340, -860); mono.scale.setScalar(1.5); group.add(mono);

  const flock = birds(520, [
    { c: [20, 40, -60], r: 150, a: 0, w: .19 }, { c: [-60, 70, -140], r: 210, a: 2.1, w: -.14 }, { c: [120, 26, 40], r: 100, a: 4.0, w: .26 },
    { c: [-200, 110, -300], r: 240, a: 1.0, w: .1 }, { c: [320, 90, -420], r: 190, a: 5.2, w: -.12 }, { c: [-40, 20, 90], r: 130, a: 3.1, w: .2 },
  ], 12);
  group.add(flock);
  updates.push(t => flock.userData.update(t));

  const dust = motes(1500, [420, 90, 300], ['#fff0d0', '#bff8ff', '#ffb0e0'], .9, 71);
  dust.position.set(0, 50, -60); group.add(dust);
  updates.push(t => dust.userData.update(t, [-6, 2.4, 0], 2));

  group.userData = { update: t => updates.forEach(u => u(t)), mono };
  return group;
}
