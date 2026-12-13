// The painted sky: a dome shader in the CoMix-Wave manner — a deep gradient, a sun with a wide
// warm bloom, high cirrus strokes, stars once it is dark, and painted cumulus: a towering summer
// cumulonimbus, a few small cumulus and a low distant bank.
//
// The clouds (layouts in models/clouds.js) are 3D sphere "cauliflowers" painted as one surface.
// Per pixel the shader walks the few spheres binned in that pixel's grid cell and takes a smooth
// union of their height fields, so lobes melt into each other with soft creases instead of
// stacking as discs. Every sphere also carries a procedural ring of small bulges on its rim, which
// only show where the sphere is seen in profile: that is the crisp cauliflower outline, on the
// silhouette and on every lobe edge inside the mass. Shading is painted on three normals —
//   the mass   (core spheres only, inflated, blended wide): one terminator over the whole tower
//   the lobes  (cores + first lobes): the soft tonal bands and the shaded lobe undersides
//   the detail (everything, bulges included): outline, silver lining, sky fill in the shadows
// plus soft cast shadows from the big lobes, crease occlusion, a flat darker base, the earth's
// shadow climbing the tower at dusk, moonlight at night and aerial perspective near the horizon.
// Everything follows the time-of-day palette set in update(). uDbg (dev aid): 1 lit, 2 detail
// normal, 3 shading normal, 4 cast shadow.
import * as THREE from 'three';
import { colorTrack, track } from './kit.js';
import { buildClouds, packClouds } from './models/clouds.js';

const NCL = 8;
const BUMP = 0.22;           // rim bulge size as a fraction of the lobe radius
const EXT = (1 + 0.55 * BUMP * 1.4).toFixed(4); // how far the bulges can reach past a lobe

const vert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  vec4 p = projectionMatrix * viewMatrix * vec4((modelMatrix * vec4(position, 1.0)).xyz, 1.0);
  gl_Position = p.xyww;
}`;

const frag = /* glsl */ `
precision highp float;
precision highp int;
varying vec3 vDir;
uniform vec3 uSun;
uniform vec3 uZen, uMid, uHor, uGlow, uSunCol;
uniform vec3 uCLit, uCMid, uCShade, uCBase, uCRim, uCFill, uCBounce, uCTerm;
uniform float uStars, uTime, uCirrus, uSunSize, uShadowEl, uRimAmt, uFront;
uniform sampler2D tCells, tList;
uniform int uNcl;
uniform vec4 uClA[${NCL}];  // mode, cell offset, gx, gy
uniform vec4 uClB[${NCL}];  // u0, v0, 1/cell, base v
uniform vec4 uClD[${NCL}];  // core start, core count, haze, global-normal mix
uniform vec3 uClC[${NCL}], uClE1[${NCL}], uClE2[${NCL}], uClL[${NCL}];
uniform vec4 uClF[${NCL}];  // shadow-caster count
uniform int uDbg;
uniform float uBump, uMoon;

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float fbm3(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * n2(p); p = p * 2.07 + 11.3; a *= 0.5; } return s / 0.875; }

vec4 fetchL(int i) { return texelFetch(tList, ivec2(i & 1023, i >> 10), 0); }
vec2 fetchC(int i) { return texelFetch(tCells, ivec2(i & 255, i >> 8), 0).xy; }

// one cloud: returns colour + coverage
vec4 cloud(int ci, vec3 d, float az, float el, float pxA, vec3 skyHere) {
  vec4 A = uClA[ci], B = uClB[ci], D = uClD[ci];
  vec2 uv; vec3 L;
  if (A.x < 0.5) {
    float dc = dot(d, uClC[ci]);
    if (dc < 0.3) return vec4(0.0);
    uv = vec2(dot(d, uClE1[ci]), dot(d, uClE2[ci])) / dc;
    L = uClL[ci];
  } else {
    uv = vec2(az, el);
    float sAz = atan(uSun.x, -uSun.z);
    vec2 l2 = normalize(vec2(clamp(sAz - az, -1.0, 1.0), 0.55));
    L = normalize(vec3(l2 * sqrt(1.0 - uFront * uFront), uFront));
  }
  vec2 g = (uv - B.xy) * B.z;
  if (g.x < 0.0 || g.y < 0.0 || g.x >= A.z || g.y >= A.w) return vec4(0.0);
  int cell = int(A.y) + int(g.y) * int(A.z) + int(g.x);
  vec2 se = fetchC(cell);
  int st = int(se.x), cnt = int(se.y);
  if (cnt == 0) return vec4(0.0);

  // smooth union of sphere height fields (scale-aware polynomial smooth max), the union's
  // outline distance, and the two highest surfaces for the crease term
  float H = -1e3, sd = 1e3, h1 = -1e3, h2 = -1e3, r1 = 1.0, Hp = -1e3;
  vec3 N = vec3(0.0, 0.0, 1.0), Np = vec3(0.0);
  for (int j = 0; j < 400; j++) {
    if (j >= cnt) break;
    vec4 S = fetchL(st + j);
    vec2 q = uv - S.xy;
    float len = length(q), R = S.z;
    if (len >= R * ${EXT}) continue;
    // the lobe itself
    float dP = len - R;
    sd = min(sd, dP);
    if (dP < 0.0) {
      vec2 rel = q / R;
      float nz = sqrt(max(1.0 - dot(rel, rel), 0.0));
      float h = S.w + R * nz;
      float k = 0.35 * R;
      float t = clamp(0.5 + 0.5 * (h - H) / k, 0.0, 1.0);
      H = mix(H, h, t) + k * t * (1.0 - t);
      N = mix(N, vec3(rel, nz), t);
      if (h > h1) { h2 = h1; h1 = h; r1 = R; } else if (h > h2) { h2 = h; }
      // the same union without the rim bulges: the lobes' own smooth form
      float t2 = clamp(0.5 + 0.5 * (h - Hp) / k, 0.0, 1.0);
      Hp = mix(Hp, h, t2) + k * t2 * (1.0 - t2);
      Np = mix(Np, vec3(rel, nz), t2);
    }
    // a ring of small bulges sitting on its rim: they only show where the lobe is seen in profile,
    // which is what makes the outline (and every lobe edge inside the mass) read as cauliflower
    if (len > R * (1.0 - 2.2 * uBump)) {
      float hs = h21(S.xy * 97.0 + R * 13.0);
      float m = floor(6.2832 * (1.0 - 0.5 * uBump) / (1.75 * uBump)) + floor(hs * 3.0);
      float u = atan(q.y, q.x) * m / 6.2832 + hs * 7.0;
      float k0 = floor(u);
      for (int bI = 0; bI < 2; bI++) {
        float kk = k0 + float(bI);
        float hb = h21(vec2(mod(kk, m), hs * 31.7));
        float ang = (kk - hs * 7.0 + (hb - 0.5) * 0.3) * 6.2832 / m;
        vec2 dir = vec2(cos(ang), sin(ang));
        float rb = R * uBump * (0.6 + 0.8 * hb * hb) * mix(0.35, 1.0, smoothstep(-0.95, 0.15, dir.y));
        vec2 qb = q - dir * (R - 0.45 * rb);
        float lb = length(qb), db = lb - rb;
        sd = min(sd, db);
        if (db >= 0.0) continue;
        vec2 rel = qb / rb;
        float nz = sqrt(max(1.0 - dot(rel, rel), 0.0));
        float h = S.w + rb * nz;
        float k = 0.3 * rb;
        float t = clamp(0.5 + 0.5 * (h - H) / k, 0.0, 1.0);
        H = mix(H, h, t) + k * t * (1.0 - t);
        N = mix(N, vec3(rel, nz), t);
        if (h > h1) { h2 = h1; h1 = h; r1 = rb; } else if (h > h2) { h2 = h; }
      }
    }
  }
  // flat base
  float baseV = B.w + (fbm3(vec2(uv.x * 30.0, float(ci))) - 0.5) * 0.008;
  sd = max(sd, baseV - uv.y);
  float alpha = 1.0 - smoothstep(-pxA, pxA, sd);
  if (alpha <= 0.0) return vec4(0.0);

  // the mass: the core spheres alone, inflated and blended wide → one big rounded form
  vec3 Ng = vec3(0.0); float Hg = -1e3;
  int c0 = int(D.x), cc = int(D.y), cn = int(uClF[ci].x);
  for (int j = 0; j < 32; j++) {
    if (j >= cc) break;
    vec4 S = fetchL(c0 + j);
    float R = S.z * 1.8;
    vec2 rel = (uv - S.xy) / R;
    float rr = dot(rel, rel);
    if (rr >= 1.0) continue;
    float nz = sqrt(1.0 - rr);
    float h = S.w + R * nz;
    float k = 1.0 * R;
    float t = clamp(0.5 + 0.5 * (h - Hg) / k, 0.0, 1.0);
    Hg = mix(Hg, h, t) + k * t * (1.0 - t);
    Ng = mix(Ng, vec3(rel, nz), t);
  }
  vec3 Nl = normalize(N);
  Ng = dot(Ng, Ng) > 1e-6 ? normalize(Ng) : (cc == 0 ? normalize(vec3(0.0, 0.55, 0.85)) : Nl);

  // one pass over the big spheres (cores + first lobes): their soft cast shadows, and the "lobe"
  // normal from them alone — the form the tones are painted on (small lobes and rim bulges only
  // show at the edges and in soft modelling)
  vec3 P = vec3(uv, H);
  float sh = 1.0, Hm = -1e3;
  vec3 Nm = vec3(0.0);
  for (int j = 0; j < 256; j++) {
    if (j >= cn) break;
    vec4 S = fetchL(c0 + j);
    vec2 rel = (uv - S.xy) / (S.z * 1.04);
    float rr = dot(rel, rel);
    if (rr < 1.0) {
      float nz = sqrt(1.0 - rr);
      float h = S.w + S.z * 1.04 * nz;
      float k = 0.3 * S.z;
      float t = clamp(0.5 + 0.5 * (h - Hm) / k, 0.0, 1.0);
      Hm = mix(Hm, h, t) + k * t * (1.0 - t);
      Nm = mix(Nm, vec3(rel, nz), t);
    }
    vec3 oc = P - S.xyw;
    float b = dot(oc, L);
    if (b >= 0.0) continue;
    float r = S.z * 0.88;
    float dist = sqrt(max(dot(oc, oc) - b * b, 0.0));
    float w = 0.0015 + 0.06 * -b;
    // long shadows fade out: light scatters back in through the cloud
    float occ = (1.0 - smoothstep(r - w * 0.5, r + w * 0.5, dist)) * exp(b / (0.35 * S.z + 0.02));
    sh = min(sh, 1.0 - occ);
  }
  Nm = dot(Nm, Nm) > 1e-6 ? normalize(Nm) : Nl;
  vec3 Nq = dot(Np, Np) > 1e-6 ? normalize(Np) : Nl;
  Nm = normalize(mix(Nm, Nq, 0.2 + 0.8 * smoothstep(0.0, 0.02, H - Hm)));   // small lobes sticking out
  vec3 Ns = normalize(mix(Nm, Ng, D.w));

  // light
  float br = fbm3(uv * 24.0 + float(ci) * 7.31) - 0.5;      // brush breakup of the terminator
  float l = dot(Ns, L) + br * 0.14;
  float lit = smoothstep(-0.03, 0.04, l) * smoothstep(0.25, 0.75, sh);
  lit *= smoothstep(uShadowEl - 0.012, uShadowEl + 0.012, el + br * 0.015);  // earth's shadow at dusk
  // after dark: a high moon picks out the tops
  if (uMoon > 0.0) lit = mix(lit, smoothstep(-0.1, 0.2, dot(Ns, normalize(vec3(0.25, 0.9, 0.45))) + br * 0.2), uMoon);
  float ll = dot(Nq, L) * 0.65 + dot(Nm, L) * 0.35;
  // the lit side in a few soft, deliberate tones (painted, not a smooth render): a mid-tone where
  // the surface turns away, the lit fill, and the brightest cap where lobes face the sun
  float tone = ll * 0.6 + l * 0.4 + br * 0.08;
  vec3 litC = mix(uCMid, mix(uCMid, uCLit, 0.78), smoothstep(0.1, 0.2, tone));
  litC = mix(litC, uCLit, smoothstep(0.42, 0.54, tone));
  // higher is brighter: the lower tower sits in thicker air
  litC = mix(litC, uCMid, (1.0 - smoothstep(0.0, 0.45, uv.y - baseV)) * 0.2);
  // every lobe's underside turns away from the sky: a soft mid-tone that shapes the lit side
  litC = mix(litC, mix(uCMid, uCShade, 0.3), smoothstep(-0.3, -0.5, Nm.y * 0.4 + Nq.y * 0.6 + br * 0.1) * 0.6);
  float up = (Nq.y * 0.45 + Nl.y * 0.55) * 0.5 + 0.5;
  float hb = clamp((uv.y - baseV) / 0.12, 0.0, 1.0);          // height above the base
  vec3 shC = mix(uCShade, uCFill, smoothstep(0.35, 0.95, up) * 0.7);
  shC = mix(shC, uCBase, smoothstep(0.35, 0.0, up) * 0.35);
  shC = mix(shC, uCBounce, (1.0 - up) * (1.0 - hb) * 0.4);
  vec3 c = mix(shC, litC, lit);
  c += uCTerm * lit * (1.0 - lit) * 0.6;
  // flat, darker base
  float base = (1.0 - smoothstep(0.0, 0.022, uv.y - baseV)) * smoothstep(0.65, 0.3, up);
  c = mix(c, uCBase, base * 0.75);
  // soft occlusion in the crevices between lobes
  float crease = exp(-(h1 - h2) / (0.12 * r1)) * step(-1e2, h2);
  c = mix(c, uCShade * mix(0.82, 0.95, lit), crease * mix(0.35, 0.1, lit));
  // silver lining where the outline faces the sun
  vec2 n2d = Nl.xy / max(length(Nl.xy), 1e-4);
  vec2 Ld = normalize(L.xy + 1e-5);
  float face = dot(n2d, Ld);
  float edge = 1.0 - smoothstep(0.0, 0.004 + 0.1 * r1, -sd);
  float rim = pow(1.0 - Nl.z, 2.5) * smoothstep(-0.1, 0.6, face);
  rim = max(rim * mix(0.35, 1.0, edge), edge * smoothstep(0.2, 0.8, face) * 0.6);
  // close to the sun the thin outer fringe glows through (forward scattering)
  float nearSun = exp(-acos(clamp(dot(d, normalize(uSun)), -1.0, 1.0)) * 5.0);
  float fringe = 1.0 - smoothstep(0.0, 0.012, -sd);
  rim = max(rim, fringe * nearSun * 0.9);
  c = mix(c, uCRim, clamp(rim * uRimAmt * (1.0 + nearSun), 0.0, 1.0));
  c += uCRim * fringe * nearSun * 0.3 * uRimAmt;
  // the sun-facing outline runs a touch hotter than the lit face, so the bloom finds it
  c += uCRim * edge * smoothstep(0.3, 0.9, face) * 0.16 * uRimAmt * (1.0 - uMoon);
  if (uDbg == 1) c = vec3(lit);
  if (uDbg == 2) c = Nl * 0.5 + 0.5;
  if (uDbg == 3) c = Ns * 0.5 + 0.5;
  if (uDbg == 4) c = vec3(sh);
  // aerial perspective: the lower the cloud, the more it sinks into the horizon haze
  float haze = D.z * (1.0 - smoothstep(0.0, 0.2, el)) + 0.03;
  if (uDbg == 0) c = mix(c, skyHere, clamp(haze, 0.0, 0.85));
  return vec4(c, alpha);
}

void main() {
  vec3 d = normalize(vDir);
  float pxA = length(fwidth(d)) * 0.75 + 1e-5;
  float el = asin(clamp(d.y, -1.0, 1.0));
  float az = atan(d.x, -d.z);
  vec2 p = vec2(az, el);
  float sEl = asin(clamp(uSun.y, -1.0, 1.0));
  float sAz = atan(uSun.x, -uSun.z);

  // gradient: horizon → mid → zenith, with the sun's side warmer
  float e = clamp(el, 0.0, 1.6);
  vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.22, e));
  col = mix(col, uZen, smoothstep(0.18, 1.1, e));
  float sd = acos(clamp(dot(d, normalize(uSun)), -1.0, 1.0));
  float sideWarm = exp(-abs(az - sAz) * 1.1) * (1.0 - smoothstep(0.0, 0.7, e));
  col = mix(col, uGlow, sideWarm * 0.55);
  vec3 glow = uGlow * exp(-sd * 7.0) * 0.55 + uSunCol * exp(-sd * 28.0) * 0.6;
  vec3 haze = mix(uHor, col, 0.5);
  col += glow;
  // sun disc
  float disc = 1.0 - smoothstep(uSunSize * 0.85, uSunSize, sd);
  col = mix(col, uSunCol * 2.6 + 0.4, disc * step(-0.01, sEl + 0.02));
  // below the horizon: warm haze
  if (el < 0.0) col = mix(uHor, uHor * 0.8, smoothstep(0.0, -0.1, el));

  // stars
  if (uStars > 0.0) {
    vec2 sp = p * vec2(180.0, 180.0);
    float s = h21(floor(sp));
    float tw = 0.6 + 0.4 * sin(uTime * 3.0 + s * 40.0);
    float star = step(0.9965, s) * smoothstep(0.45, 0.0, length(fract(sp) - 0.5)) * tw;
    col += vec3(0.9, 0.92, 1.0) * star * uStars * smoothstep(0.05, 0.3, el);
  }

  // cirrus: thin, combed brush strokes high up, in loose groups, catching the warm light on the
  // sun's side
  if (uCirrus > 0.0 && el > 0.1) {
    vec2 cq = vec2(p.x * 0.97 + p.y * 0.26, p.y * 0.97 - p.x * 0.26);   // strokes lean a little
    float warp = fbm3(cq * vec2(1.8, 4.0) + 1.7) - 0.5;
    vec2 wq = cq + vec2(0.0, warp * 0.06);
    float group = smoothstep(0.42, 0.62, fbm3(cq * vec2(1.3, 2.6) + 7.0));
    float band = fbm(wq * vec2(1.5, 13.0) + vec2(3.0, 0.0));
    float body = smoothstep(0.5, 0.68, band) * group;
    float fib = n2(vec2(wq.x * 5.0, wq.y * 230.0)) * 0.6 + n2(vec2(wq.x * 11.0, wq.y * 470.0)) * 0.4;
    float streak = smoothstep(0.3, 0.62, body * (0.45 + 0.55 * fib) + body * 0.25);
    streak *= smoothstep(0.12, 0.3, el) * (1.0 - smoothstep(0.65, 1.0, el));
    float toSun = exp(-abs(az - sAz) * 0.9);
    vec3 cc = mix(mix(uCFill, uCLit, 0.6), uCLit, toSun * 0.6) + uGlow * 0.12 * toSun;
    col = mix(col, cc, clamp(streak * uCirrus * 0.7, 0.0, 1.0));
  }

  // painted cumulus, far to near
  if (el > -0.02) {
    float cov = 0.0;
    for (int i = 0; i < ${NCL}; i++) {
      if (i >= uNcl) break;
      vec4 c = cloud(i, d, az, el, pxA, haze);
      col = mix(col, c.rgb, c.a);
      cov = max(cov, c.a);
    }
    // the sun's glow sits in the air in front of the clouds too
    col += glow * cov * 0.35;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export class Sky {
  constructor() {
    const clouds = buildClouds();
    const pk = packClouds(clouds, +EXT);
    const tex = (data, w, h) => {
      const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
      return t;
    };
    const V4 = () => Array.from({ length: NCL }, () => new THREE.Vector4());
    const V3 = () => Array.from({ length: NCL }, () => new THREE.Vector3());
    this.clouds = clouds;
    this.uniforms = {
      uSun: { value: new THREE.Vector3(0, 0.2, -1) },
      uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() },
      uCLit: { value: new THREE.Color() }, uCMid: { value: new THREE.Color() }, uCShade: { value: new THREE.Color() },
      uCBase: { value: new THREE.Color() }, uCRim: { value: new THREE.Color() }, uCFill: { value: new THREE.Color() },
      uCBounce: { value: new THREE.Color() }, uCTerm: { value: new THREE.Color() },
      uStars: { value: 0 }, uTime: { value: 0 }, uCirrus: { value: 1 }, uSunSize: { value: 0.03 },
      uShadowEl: { value: -1 }, uRimAmt: { value: 1 }, uFront: { value: 0.5 },
      tCells: { value: tex(pk.cells, pk.CW, pk.CH) }, tList: { value: tex(pk.list, pk.LW, pk.LH) },
      uNcl: { value: clouds.length },
      uClA: { value: V4() }, uClB: { value: V4() }, uClD: { value: V4() },
      uClF: { value: V4() }, uDbg: { value: 0 }, uBump: { value: BUMP }, uMoon: { value: 0 },
      uClC: { value: V3() }, uClE1: { value: V3() }, uClE2: { value: V3() }, uClL: { value: V3() },
    };
    clouds.forEach((c, i) => {
      const U = this.uniforms;
      U.uClA.value[i].set(c.mode, c.cellOff, c.gx, c.gy);
      U.uClB.value[i].set(c.u0, c.v0, 1 / c.cell, c.base);
      U.uClD.value[i].set(c.coreStart, c.coreCount, c.haze, c.gmix);
      U.uClF.value[i].set(c.castCount, 0, 0, 0);
      // the card's frame: centre direction, right, up
      const ca = new THREE.Vector3(Math.sin(c.az) * Math.cos(c.el), Math.sin(c.el), -Math.cos(c.az) * Math.cos(c.el));
      const e1 = new THREE.Vector3(Math.cos(c.az), 0, Math.sin(c.az));
      const e2 = new THREE.Vector3().crossVectors(e1, ca).normalize();
      U.uClC.value[i].copy(ca); U.uClE1.value[i].copy(e1); U.uClE2.value[i].copy(e2);
    });
    this.stats = { spheres: clouds.map((c) => `${c.name}:${c.S.length}/${c.maxN}`).join(' '), entries: pk.entries };
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(5000, 64, 32),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.mesh.layers.set(1);
  }
  update(t, sunDir, camPos) {
    const U = this.uniforms;
    U.uSun.value.copy(sunDir);
    U.uTime.value = t;
    this.mesh.position.copy(camPos);
    // the evening: afternoon blue → gold → sunset → dusk → night
    colorTrack([[0, 0x2a68d6], [36, 0x2f62c4], [48, 0x37549f], [54, 0x2b3a7c], [58, 0x1b2357], [63, 0x0b1033]], t, U.uZen.value);
    colorTrack([[0, 0x76aeea], [36, 0x8eaee0], [48, 0x9a8ec0], [54, 0x8a6ea8], [58, 0x4b3f7c], [63, 0x1d1a45]], t, U.uMid.value);
    colorTrack([[0, 0xf2e6cf], [36, 0xffd9a8], [48, 0xffb07a], [54, 0xf2846e], [58, 0xb85f78], [63, 0x3a2a55]], t, U.uHor.value);
    colorTrack([[0, 0xffe2b0], [36, 0xffc283], [48, 0xff9a52], [54, 0xff7a4a], [58, 0xc0507a], [63, 0x2a2048]], t, U.uGlow.value);
    colorTrack([[0, 0xfff1d6], [36, 0xffd79c], [48, 0xffb36a], [54, 0xff8a4e], [58, 0x80405a]], t, U.uSunCol.value);
    // cloud paints: lit, terminator, shadow, sky-fill, ground bounce, base, rim
    colorTrack([[0, 0xfffaf0], [36, 0xfff0d8], [48, 0xffd2a2], [54, 0xffa98e], [58, 0xc77d9a], [63, 0x2a2c5c]], t, U.uCLit.value);
    colorTrack([[0, 0xdedae6], [36, 0xead4cc], [48, 0xf0b49e], [54, 0xdc848c], [58, 0x7a5c92], [63, 0x212350]], t, U.uCMid.value);
    colorTrack([[0, 0x8090c8], [36, 0x8a86bc], [48, 0x8a78b2], [54, 0x6c5a9a], [58, 0x403a74], [63, 0x131738]], t, U.uCShade.value);
    colorTrack([[0, 0x9cacdf], [36, 0xa3a2d6], [48, 0x9f8fc6], [54, 0x7f6cac], [58, 0x4c4484], [63, 0x1a1e46]], t, U.uCFill.value);
    colorTrack([[0, 0xb4a6c6], [36, 0xc2a0b0], [48, 0xb88a98], [54, 0x9a6a90], [58, 0x553a68], [63, 0x3a2444]], t, U.uCBounce.value);
    colorTrack([[0, 0x7381b6], [36, 0x7c76a8], [48, 0x6c5c92], [54, 0x52457c], [58, 0x2e2858], [63, 0x0d1030]], t, U.uCBase.value);
    colorTrack([[0, 0xffffff], [36, 0xfff3d8], [48, 0xffe2ae], [54, 0xffbe90], [58, 0xc06a80], [63, 0x464a7c]], t, U.uCRim.value);
    colorTrack([[0, 0x1a0c10], [36, 0x2a1008], [48, 0x3a1206], [54, 0x40100c], [58, 0x100410], [63, 0x000000]], t, U.uCTerm.value);
    U.uStars.value = track([[57, 0], [64, 1]], t);
    U.uMoon.value = track([[57.5, 0], [61, 1]], t);
    U.uCirrus.value = track([[0, 0.7], [50, 1], [62, 0.4]], t);
    U.uShadowEl.value = track([[50, -0.3], [53, -0.02], [55, 0.06], [57, 0.3], [59, 0.9]], t);
    U.uRimAmt.value = track([[0, 0.85], [48, 1.0], [56, 0.8], [60, 0.35]], t);
    U.uFront.value = track([[0, 0.18], [40, 0.17], [52, 0.12], [58, 0.3]], t);
    // painted light per cloud card: from the sun's side of the card, but always raised to a
    // designed angle (tops lit, undersides shaded) rather than the grazing physical one, with some
    // frontal fill so the faces never go fully dark
    const s = U.uSun.value, rise = track([[0, 0.66], [46, 0.62], [54, 0.5]], t);
    for (let i = 0; i < U.uNcl.value; i++) {
      const lx = s.dot(U.uClE1.value[i]), ly = s.dot(U.uClE2.value[i]);
      const side = Math.abs(lx) < 0.15 ? lx / 0.15 : Math.sign(lx);
      const a = Math.max(Math.atan2(ly, Math.abs(lx)), rise);
      const f = U.uFront.value, k = Math.sqrt(1 - f * f);
      U.uClL.value[i].set(Math.cos(a) * side * k, Math.sin(a) * k, f);
    }
  }
}
