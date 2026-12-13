// The far city at 1/10 scale (1 unit = 50 cm), ten times closer than it really is so the depth
// buffer stays happy. From the foot of the hill to the haze: a sea of pitched-roof houses, then
// mid-rise slabs with balcony bands, schools with their sports grounds, parks and shrine groves,
// the railway with its catenary, the river between grassy levees with two bridges, and the
// downtown towers. Every building type is one InstancedMesh sharing one facade shader: windows
// that reflect the sky by day and light up (warm homes, cool offices) at night. Rooftops carry
// parapets, penthouses, water tanks, AC units, aerials and billboards.
import * as THREE from 'three';
import { rng } from '../kit.js';
import { Builder, GLSL_HASH, GLSL_HAZE, glowLayer } from './city_common.js';
import { Foliage } from './city_foliage.js';

export const FAR_Y = -70;
export const RAIL_H = 5;          // the railway runs on a low grassy embankment
const GRID_A = 0.12;            // the street grid is turned a little off the view axis
const BX = 70, BZ = 58, RW = 5; // block pitch and minor road width
const MAJ = 6;                  // every 6th road is an avenue

// ---------------------------------------------------------------------------------------------
// unit geometries (x,z in ±0.5, y in 0..1); aFac.x = part: 0 wall, 1 roof, 2 parapet rim, 3 eave/fascia
function geoHouse(hip) {
  const B = new Builder();
  const W = 0.62, e = 0.09, yE = 0.585, P = (x, y, z) => [x, y, z];
  B.fac = [0, 0, 0, 0];
  // walls
  B.qn(P(-0.5, 0, 0.5), P(0.5, 0, 0.5), P(0.5, W, 0.5), P(-0.5, W, 0.5), [0, 0, 1]);
  B.qn(P(0.5, 0, -0.5), P(-0.5, 0, -0.5), P(-0.5, W, -0.5), P(0.5, W, -0.5), [0, 0, -1]);
  B.qn(P(0.5, 0, 0.5), P(0.5, 0, -0.5), P(0.5, W, -0.5), P(0.5, W, 0.5), [1, 0, 0]);
  B.qn(P(-0.5, 0, -0.5), P(-0.5, 0, 0.5), P(-0.5, W, 0.5), P(-0.5, W, -0.5), [-1, 0, 0]);
  const X0 = -0.5 - e, X1 = 0.5 + e, Z0 = -0.5 - e, Z1 = 0.5 + e;
  B.fac = [1, 0, 0, 0];
  if (!hip) {
    B.qn(P(X0, yE, Z1), P(X1, yE, Z1), P(X1, 1, 0), P(X0, 1, 0), [0, 1, 1]);
    B.qn(P(X1, yE, Z0), P(X0, yE, Z0), P(X0, 1, 0), P(X1, 1, 0), [0, 1, -1]);
    B.fac = [0, 0, 0, 0];
    for (const s of [-1, 1]) B.tn(P(s * 0.5, W, -0.5), P(s * 0.5, W, 0.5), P(s * 0.5, 0.99, 0), [s, 0, 0]);
    B.fac = [3, 0, 0, 0];
    for (const X of [X0, X1]) { B.qn(P(X, yE - 0.04, Z1), P(X, yE, Z1), P(X, 1, 0), P(X, 0.96, 0), [Math.sign(X), 0, 0]); B.qn(P(X, yE - 0.04, Z0), P(X, yE, Z0), P(X, 1, 0), P(X, 0.96, 0), [Math.sign(X), 0, 0]); }
  } else {
    const r0 = -0.22, r1 = 0.22;
    B.qn(P(X0, yE, Z1), P(X1, yE, Z1), P(r1, 1, 0), P(r0, 1, 0), [0, 1, 1]);
    B.qn(P(X1, yE, Z0), P(X0, yE, Z0), P(r0, 1, 0), P(r1, 1, 0), [0, 1, -1]);
    B.tn(P(X1, yE, Z1), P(X1, yE, Z0), P(r1, 1, 0), [1, 1, 0]);
    B.tn(P(X0, yE, Z0), P(X0, yE, Z1), P(r0, 1, 0), [-1, 1, 0]);
    B.fac = [3, 0, 0, 0];
    B.qn(P(X1, yE - 0.04, Z0), P(X1, yE - 0.04, Z1), P(X1, yE, Z1), P(X1, yE, Z0), [1, 0, 0]);
    B.qn(P(X0, yE - 0.04, Z0), P(X0, yE - 0.04, Z1), P(X0, yE, Z1), P(X0, yE, Z0), [-1, 0, 0]);
  }
  B.fac = [3, 0, 0, 0];
  B.qn(P(X0, yE - 0.04, Z1), P(X1, yE - 0.04, Z1), P(X1, yE, Z1), P(X0, yE, Z1), [0, 0, 1]);
  B.qn(P(X0, yE - 0.04, Z0), P(X1, yE - 0.04, Z0), P(X1, yE, Z0), P(X0, yE, Z0), [0, 0, -1]);
  B.qn(P(X0, yE - 0.04, Z1), P(X1, yE - 0.04, Z1), P(X1, yE - 0.04, Z0), P(X0, yE - 0.04, Z0), [0, -1, 0]);
  return B.geometry();
}
function geoSlab() {
  const B = new Builder();
  const i = 0.035, yd = 0.975, P = (x, y, z) => [x, y, z];
  B.fac = [0, 0, 0, 0];
  B.qn(P(-0.5, 0, 0.5), P(0.5, 0, 0.5), P(0.5, 1, 0.5), P(-0.5, 1, 0.5), [0, 0, 1]);
  B.qn(P(0.5, 0, -0.5), P(-0.5, 0, -0.5), P(-0.5, 1, -0.5), P(0.5, 1, -0.5), [0, 0, -1]);
  B.qn(P(0.5, 0, 0.5), P(0.5, 0, -0.5), P(0.5, 1, -0.5), P(0.5, 1, 0.5), [1, 0, 0]);
  B.qn(P(-0.5, 0, -0.5), P(-0.5, 0, 0.5), P(-0.5, 1, 0.5), P(-0.5, 1, -0.5), [-1, 0, 0]);
  // parapet rim + inner faces, deck
  const o = 0.5, n = 0.5 - i;
  B.fac = [2, 0, 0, 0];
  B.qn(P(-o, 1, o), P(o, 1, o), P(n, 1, n), P(-n, 1, n), [0, 1, 0]);
  B.qn(P(o, 1, -o), P(-o, 1, -o), P(-n, 1, -n), P(n, 1, -n), [0, 1, 0]);
  B.qn(P(o, 1, o), P(o, 1, -o), P(n, 1, -n), P(n, 1, n), [0, 1, 0]);
  B.qn(P(-o, 1, -o), P(-o, 1, o), P(-n, 1, n), P(-n, 1, -n), [0, 1, 0]);
  B.fac = [3, 0, 0, 0];
  B.qn(P(-n, yd, n), P(n, yd, n), P(n, 1, n), P(-n, 1, n), [0, 0, -1]);
  B.qn(P(-n, yd, -n), P(n, yd, -n), P(n, 1, -n), P(-n, 1, -n), [0, 0, 1]);
  B.qn(P(n, yd, -n), P(n, yd, n), P(n, 1, n), P(n, 1, -n), [-1, 0, 0]);
  B.qn(P(-n, yd, -n), P(-n, yd, n), P(-n, 1, n), P(-n, 1, -n), [1, 0, 0]);
  B.fac = [1, 0, 0, 0];
  B.qn(P(-n, yd, n), P(n, yd, n), P(n, yd, -n), P(-n, yd, -n), [0, 1, 0]);
  return B.geometry();
}
function geoBox() {
  const B = new Builder();
  const P = (x, y, z) => [x, y, z];
  B.fac = [0, 0, 0, 0];
  B.qn(P(-0.5, 0, 0.5), P(0.5, 0, 0.5), P(0.5, 1, 0.5), P(-0.5, 1, 0.5), [0, 0, 1]);
  B.qn(P(0.5, 0, -0.5), P(-0.5, 0, -0.5), P(-0.5, 1, -0.5), P(0.5, 1, -0.5), [0, 0, -1]);
  B.qn(P(0.5, 0, 0.5), P(0.5, 0, -0.5), P(0.5, 1, -0.5), P(0.5, 1, 0.5), [1, 0, 0]);
  B.qn(P(-0.5, 0, -0.5), P(-0.5, 0, 0.5), P(-0.5, 1, 0.5), P(-0.5, 1, -0.5), [-1, 0, 0]);
  B.fac = [1, 0, 0, 0];
  B.qn([-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5], [0, 1, 0]);
  return B.geometry();
}
function geoCyl() {
  const B = new Builder();
  B.fac = [0, 0, 0, 0];
  B.cyl([0, 0, 0], [0, 1, 0], 0.5, 0.5, 10);
  B.fac = [1, 0, 0, 0];
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, b = ((k + 1) / 10) * Math.PI * 2; B.tn([0, 1, 0], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], [Math.cos(b) * 0.5, 1, Math.sin(b) * 0.5], [0, 1, 0]); }
  return B.geometry();
}

// ---------------------------------------------------------------------------------------------
const BVERT = /* glsl */ `
attribute vec4 aInfo;   // wall rgb, seed
attribute vec4 aInfo2;  // roof rgb, type
attribute vec4 aFac;    // part
varying vec3 vN; varying vec3 vW; varying vec3 vLocal; varying vec3 vLN; varying vec4 vInfo; varying vec4 vInfo2; varying vec3 vScale; varying float vPart;
void main() {
  vInfo = aInfo; vInfo2 = aInfo2; vPart = aFac.x;
  vLocal = position; vLN = normal;
  vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (normal / (vScale * vScale)));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const BFRAG = /* glsl */ `
precision highp float;
varying vec3 vN; varying vec3 vW; varying vec3 vLocal; varying vec3 vLN; varying vec4 vInfo; varying vec4 vInfo2; varying vec3 vScale; varying float vPart;
uniform vec3 uSun, uKey, uSunCol, uSkyCol, uHaze, uGlow, uHor, uZen, uWinLit, uWinCool, uFlash;
uniform float uNight, uHazeK, uHazeMax, uTime, uFloorY;
${GLSL_HASH}
${GLSL_HAZE}
float box2(vec2 p, vec2 a, vec2 b) { vec2 w = fwidth(p) * 0.5; vec2 s = smoothstep(a - w, a + w, p) * (1.0 - smoothstep(b - w, b + w, p)); return s.x * s.y; }
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float type = floor(vInfo2.a + 0.5);
  float seed = vInfo.a;
  vec3 wall = vInfo.rgb, roof = vInfo2.rgb;
  vec3 L = normalize(uKey);
  float ndl = dot(N, L);
  float lit = smoothstep(0.0, 0.05, ndl);
  float part = floor(vPart + 0.5);
  vec3 alb = wall;
  if (part == 1.0) alb = roof;
  else if (part == 2.0) alb = mix(wall, vec3(0.95), 0.3);
  else if (part == 3.0) alb = (type == 0.0 ? roof * 0.6 : wall * 0.62);
  if (type == 8.0) alb = roof;
  vec3 shadeC = alb * uSkyCol * 0.92;
  shadeC = mix(vec3(dot(shadeC, vec3(0.3, 0.59, 0.11))), shadeC, 1.2);
  vec3 col = mix(shadeC, alb * uSunCol, lit);
  float hAbove = vW.y - uFloorY;
  vec3 Rf = reflect(-V, N);
  vec3 sky = mix(mix(uHor, uZen, 0.35), uZen, smoothstep(-0.25, 0.4, Rf.y)) * vec3(0.92, 0.97, 1.05);
  float glint = pow(max(dot(Rf, normalize(uSun)), 0.0), 48.0) * (1.0 - uNight);
  // roofs: tile courses on pitched roofs, the odd solar panel, concrete decks
  if (part == 1.0 && type == 0.0) {
    float v = vLocal.y * vScale.y;
    col *= 0.9 + 0.1 * step(0.35, fract(v * 1.6));
    if (fract(seed * 13.7) > 0.78) {
      vec2 q = vec2(vLocal.x, vLocal.z);
      float pnl = box2(abs(q), vec2(-1.0, 0.12), vec2(0.28, 0.4));
      col = mix(col, mix(vec3(0.05, 0.07, 0.13), sky * 0.6, 0.35), pnl * 0.9);
    }
  } else if (part == 1.0 && type < 6.0) {
    col *= 0.92 + 0.12 * h2(floor(vLocal.xz * vScale.xz / 3.0) + seed);
  }
  // after dusk the walls sink toward the night so the windows carry the city
  col *= mix(1.0, 0.5, uNight);
  // facades
  float isWall = (part == 0.0 && abs(vLN.y) < 0.5 && type < 6.0) ? 1.0 : 0.0;
  if (isWall > 0.5) {
    bool sideX = abs(vLN.x) > 0.5;
    float faceW = sideX ? vScale.z : vScale.x;
    vec2 f = vec2((sideX ? vLocal.z * sign(vLN.x) * -1.0 : vLocal.x * sign(vLN.z)) * faceW + faceW * 0.5, vLocal.y * vScale.y);
    float faceId = sideX ? (vLN.x > 0.0 ? 1.0 : 3.0) : (vLN.z > 0.0 ? 0.0 : 2.0);
    float fh = type == 0.0 ? 5.4 : type == 2.0 ? 7.4 : type == 3.0 ? 7.8 : type == 5.0 ? 7.2 : 5.8;
    float top = type == 0.0 ? 0.6 * vScale.y : vScale.y * 0.975;
    float fl = floor(f.y / fh), fv = fract(f.y / fh);
    float win = 0.0, on = 0.0, lightK = 1.0;
    vec3 gl = sky * 0.82;
    vec3 lc = uWinLit;
    float rnd;
    if (type == 0.0) {                     // house: one or two sashes per bay
      float n = max(1.0, floor(faceW / 6.5)), bw = faceW / n;
      float b = floor(f.x / bw), fu = fract(f.x / bw);
      rnd = h2(vec2(b + faceId * 17.0, fl) + seed * 91.0);
      vec2 lo = rnd > 0.82 ? vec2(0.36, 0.55) : vec2(0.2, 0.3), hi = rnd > 0.82 ? vec2(0.64, 0.8) : vec2(0.8, 0.74);
      win = rnd > 0.22 ? box2(vec2(fu, fv), lo, hi) : 0.0;
      win *= step(f.y, top - 0.6);
      gl = mix(gl, mix(vec3(0.92, 0.88, 0.8), gl, 0.5), step(0.6, fract(rnd * 7.0)) * 0.6);
      on = step(h2(vec2(b, fl) + seed * 31.0 + faceId), 0.55);
      lc = mix(uWinLit, vec3(1.0, 0.9, 0.7), fract(rnd * 3.0));
    } else if (type == 1.0 && faceId == 0.0) { // residential slab, balcony side
      float uw = 12.0, n = max(1.0, floor(faceW / uw)), bw = faceW / n;
      float b = floor(f.x / bw), fu = fract(f.x / bw);
      rnd = h2(vec2(b, fl) + seed * 53.0);
      float rail = box2(vec2(fu, fv), vec2(-1.0, 0.0), vec2(2.0, 0.36));
      float slabE = box2(vec2(fu, fv), vec2(-1.0, -0.01), vec2(2.0, 0.07));
      vec3 railC = fract(seed * 5.1) > 0.5 ? mix(wall, vec3(0.97), 0.45) : mix(sky, vec3(0.9, 0.93, 0.96), 0.55);
      vec3 rec = alb * uSkyCol * 0.55;
      vec3 c2 = rec;
      float door = box2(vec2(fu, fv), vec2(0.1, 0.38), vec2(0.66, 0.97));
      c2 = mix(c2, sky * 0.62, door);
      c2 = mix(c2, railC * mix(uSkyCol, uSunCol, lit * 0.6 + 0.25), rail);
      c2 = mix(c2, mix(wall, vec3(1.0), 0.4) * mix(uSkyCol, uSunCol, 0.7), slabE);
      // partitions and the odd bit of laundry
      c2 = mix(c2, wall * uSkyCol * 0.85, box2(vec2(fu, fv), vec2(0.965, 0.07), vec2(1.01, 1.0)));
      float laundry = step(0.72, rnd) * box2(vec2(fract(fu * 5.0), fv), vec2(0.15, 0.3), vec2(0.75, 0.62)) * step(0.15, fu) * step(fu, 0.6);
      c2 = mix(c2, mix(vec3(0.95), vec3(0.95, 0.75, 0.7), fract(rnd * 9.0)) * mix(uSkyCol, uSunCol, 0.6), laundry);
      col = mix(col, c2, step(fh * 0.999, f.y) * step(f.y, top));
      win = 0.0;
      on = step(rnd, 0.5) * door * step(fh, f.y);
      lightK = 0.0;
      col += mix(uWinLit, vec3(1.0, 0.92, 0.75), fract(rnd * 3.0)) * on * uNight * 1.25;
      col = mix(col, rec * 0.6, box2(vec2(fu, fv), vec2(-1.0, 0.07), vec2(2.0, 0.36)) * uNight * 0.3);
    } else if (type == 2.0 || type == 5.0) { // office / school: ribbon windows with mullions
      win = box2(vec2(0.5, fv), vec2(0.0, type == 5.0 ? 0.3 : 0.3), vec2(1.0, 0.9));
      float mul = 1.0 - (1.0 - smoothstep(0.0, fwidth(f.x) * 1.5, abs(fract(f.x / 3.2) - 0.5) * 3.2 - 0.12));
      win *= mul;
      win *= step(fh * (type == 5.0 ? 0.0 : 1.0), f.y) * step(f.y, top - 1.0);
      rnd = h2(vec2(floor(f.x / 16.0) + faceId * 7.0, fl) + seed * 17.0);
      gl = mix(sky * 0.8, sky * vec3(0.7, 0.85, 0.85), fract(seed * 3.3));
      on = step(rnd, type == 5.0 ? 0.2 : 0.42);
      lc = mix(uWinCool, uWinLit, step(0.8, fract(rnd * 5.0)));
    } else if (type == 3.0) {              // glass tower: curtain wall
      float mul = 1.0 - (1.0 - smoothstep(0.0, fwidth(f.x) * 1.5, abs(fract(f.x / 3.0) - 0.5) * 3.0 - 0.1));
      float spandrel = box2(vec2(0.5, fv), vec2(0.0, 0.0), vec2(1.0, 0.16));
      win = mul * (1.0 - spandrel * 0.85) * step(f.y, top - 1.0);
      rnd = h2(vec2(floor(f.x / 12.0) + faceId * 7.0, fl) + seed * 17.0);
      gl = sky * mix(vec3(0.72, 0.84, 0.9), vec3(0.85, 0.82, 0.78), fract(seed * 7.7)) * (0.92 + 0.12 * rnd);
      on = step(rnd, 0.45);
      lc = mix(uWinCool, uWinLit, step(0.75, fract(rnd * 5.0))) * 0.85;
    } else {                               // slab back/sides, mixed blocks: punched windows
      float n = max(1.0, floor(faceW / 6.0)), bw = faceW / n;
      float b = floor(f.x / bw), fu = fract(f.x / bw);
      rnd = h2(vec2(b + faceId * 17.0, fl) + seed * 71.0);
      win = box2(vec2(fu, fv), vec2(0.24, 0.3), vec2(0.76, 0.82)) * step(fh, f.y) * step(f.y, top - 0.5);
      on = step(rnd, 0.48);
      lc = mix(uWinLit, mix(uWinCool, uWinLit, 0.6), step(0.7, fract(rnd * 3.0)));
      gl = mix(gl, mix(vec3(0.9, 0.86, 0.78), gl, 0.5), step(0.65, fract(rnd * 7.0)) * 0.5);
    }
    // shop fronts at street level for mixed blocks
    if (type == 4.0 && f.y < fh) {
      float sg = h2(vec2(floor(f.x / 7.0), faceId) + seed * 11.0);
      vec3 signC = sg < 0.25 ? vec3(0.85, 0.2, 0.18) : sg < 0.5 ? vec3(0.95, 0.75, 0.2) : sg < 0.75 ? vec3(0.15, 0.4, 0.75) : vec3(0.95, 0.95, 0.9);
      float band = box2(vec2(0.5, fv), vec2(0.0, 0.66), vec2(1.0, 0.92));
      float glass = box2(vec2(fract(f.x / 7.0), fv), vec2(0.06, 0.0), vec2(0.94, 0.62));
      col = mix(col, signC * mix(uSkyCol, uSunCol, 0.7), band);
      col = mix(col, sky * 0.55, glass);
      col += (signC * band * 1.1 + vec3(1.0, 0.85, 0.6) * glass * 0.9) * uNight;
    }
    col = mix(col, gl, win);
    col += uSunCol * glint * win * 1.6;
    col += lc * on * win * uNight * lightK * (0.9 + 0.5 * fract(rnd * 11.0));
    col = mix(col, gl * 0.35, win * (1.0 - on) * uNight * 0.5);
    // a little grime and ground shadow at the foot of the walls
    col *= mix(0.72, 1.0, smoothstep(0.0, 3.5, hAbove));
  }
  // billboards: bright printed panels, lit at night
  if (type == 7.0) {
    vec2 q = vLocal.xy + 0.5;
    float stripe = step(0.5, fract(q.x * 3.0 + seed * 3.0));
    vec3 bc = mix(wall, roof, stripe * step(0.3, q.y) * step(q.y, 0.75));
    col = mix(bc * mix(uSkyCol, uSunCol, 0.75), col, part);
    col += bc * uNight * 1.3 * (1.0 - part);
  }
  if (type == 9.0) col += vec3(1.0, 0.86, 0.6) * uNight * 2.0;  // lamps on the bridges
  col += alb * uFlash * 0.25;
  col = aerial(col, vW, length(vW.xz), uHazeK, uHazeMax);
  gl_FragColor = vec4(col, 1.0);
}`;

const GVERT = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

// the ground: streets on the turned grid, avenues, the rail bed, street lamps and traffic at night
const GFRAG = /* glsl */ `
precision highp float;
varying vec3 vW;
uniform vec3 uSun, uKey, uSunCol, uSkyCol, uHaze, uGlow, uLamp;
uniform float uHazeK, uHazeMax, uNight, uTime;
${GLSL_HASH}
${GLSL_HAZE}
void main() {
  vec2 p = vW.xz;
  float ca = cos(${GRID_A.toFixed(4)}), sa = sin(${GRID_A.toFixed(4)});
  vec2 g = vec2(ca * p.x + sa * p.y, -sa * p.x + ca * p.y);
  float n = n2(p * 0.004) * 0.6 + n2(p * 0.02) * 0.4;
  vec3 col = mix(vec3(0.5, 0.5, 0.5), vec3(0.56, 0.54, 0.5), n);
  col = mix(col, vec3(0.3, 0.4, 0.26), smoothstep(0.62, 0.75, n2(p * 0.0025 + 7.0)) * 0.7);
  // streets (minor every block, avenues every ${MAJ})
  vec2 cell = g / vec2(${BX.toFixed(1)}, ${BZ.toFixed(1)});
  vec2 dd = abs(fract(cell + 0.5) - 0.5) * vec2(${BX.toFixed(1)}, ${BZ.toFixed(1)});
  vec2 ci = floor(cell + 0.5);
  vec2 major = step(abs(mod(ci, ${MAJ.toFixed(1)})), vec2(0.5));
  vec2 rw = mix(vec2(${(RW / 2).toFixed(1)}), vec2(7.0), major);
  vec2 aw = fwidth(g);
  vec2 road = 1.0 - smoothstep(rw - aw, rw + aw, dd);
  float rd = max(road.x, road.y);
  col = mix(col, vec3(0.36, 0.37, 0.4), rd);
  // the rail bed
  float rail = 1.0 - smoothstep(9.0, 10.0, abs(p.y + 950.0));
  col = mix(col, vec3(0.45, 0.42, 0.4), rail);
  col *= mix(uSkyCol, uSunCol, 0.55 + 0.45 * smoothstep(0.0, 0.2, normalize(uKey).y));
  // night: lamp dots along the streets, the warm glow of a city, car lights on the avenues
  if (uNight > 0.0) {
    vec2 lp = abs(fract(g / 12.0) - 0.5) * 12.0;
    float lampX = road.x * (1.0 - smoothstep(0.4, 1.2, lp.y)) * (1.0 - smoothstep(rw.x - 1.0, rw.x, dd.x)) * step(rw.x - 1.6, dd.x);
    float lampZ = road.y * (1.0 - smoothstep(0.4, 1.2, lp.x)) * (1.0 - smoothstep(rw.y - 1.0, rw.y, dd.y)) * step(rw.y - 1.6, dd.y);
    col = col * mix(1.0, 0.55, uNight) + uLamp * (lampX + lampZ) * uNight * 1.6;
    col += uLamp * rd * 0.06 * uNight;
    float car = step(0.82, h2(floor(vec2(g.y / 3.0 + uTime * 4.0, ci.x)))) * major.x * road.x * step(0.5, fract(g.x / 3.0));
    float car2 = step(0.82, h2(floor(vec2(g.x / 3.0 - uTime * 4.0, ci.y)))) * major.y * road.y;
    col += mix(vec3(1.0, 0.9, 0.7), vec3(1.0, 0.25, 0.2), step(0.5, fract(g.x / 7.0))) * (car + car2) * uNight * 1.5;
  }
  col = aerial(col, vW, length(vW.xz), uHazeK, uHazeMax);
  gl_FragColor = vec4(col, 1.0);
}`;

// the river: sky reflected, wind ripples, the sun's glitter path, lights and fireworks mirrored
const RFRAG = /* glsl */ `
precision highp float;
varying vec3 vW;
uniform vec3 uSun, uSunCol, uHaze, uHor, uZen, uGlow, uFw, uLamp, uWinLit;
uniform float uHazeK, uHazeMax, uTime, uNight;
uniform vec2 uFwX;
${GLSL_HASH}
${GLSL_HAZE}
void main() {
  vec2 p = vW.xz;
  vec3 V = normalize(cameraPosition - vW);
  float rip = n2(vec2(p.x * 0.04, p.y * 0.5 + uTime * 0.6)) * 0.6 + n2(vec2(p.x * 0.12 - uTime * 0.3, p.y * 1.4)) * 0.4;
  vec3 Nw = normalize(vec3((rip - 0.5) * 0.12, 1.0, (n2(vec2(p.x * 0.07, p.y * 0.9 - uTime)) - 0.5) * 0.25));
  vec3 R = reflect(-V, Nw);
  vec3 col = mix(uHor, uZen, smoothstep(0.0, 0.3, R.y)) * 0.86;
  col = mix(col, uGlow, 0.25 * (1.0 - uNight));
  // the sun's glitter path: broken horizontal dashes under the sun
  vec2 sd = normalize(uSun.xz);
  vec3 toP = normalize(vW - cameraPosition);
  float az = dot(normalize(toP.xz), sd);
  float path = pow(max(az, 0.0), 900.0);
  float dash = step(0.55, n2(vec2(p.x * 0.2, p.y * 2.2 + uTime * 1.5)));
  vec3 em = uSunCol * path * dash * 2.2 * smoothstep(-0.05, 0.05, uSun.y) * (1.0 - uNight);
  // banks' lights mirrored as vertical smears at night
  float bankL = step(0.6, h2(vec2(floor(p.x / 9.0), 3.0))) * (0.5 + 0.5 * rip);
  float nearBank = smoothstep(50.0, 0.0, abs(p.y + 2925.0)) + smoothstep(70.0, 0.0, abs(p.y + 3175.0));
  col *= mix(1.0, 0.7, uNight);
  em += mix(uWinLit, uLamp, 0.5) * bankL * (0.35 + nearBank) * uNight * 0.7;
  // fireworks: a smear of coloured light under the burst, broken by the ripples
  float fx = exp(-abs(p.x - uFwX.x) * 0.018) * (0.45 + 0.55 * rip);
  em += uFw * fx * 1.8;
  col = aerial(col, vW, length(vW.xz), uHazeK, uHazeMax * 0.7);
  // light on the water cuts through the haze more than the water itself does
  col += em * 0.75;
  gl_FragColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------------------------------------
export function buildFar(U, root) {
  const R = rng(11);
  const far = new THREE.Group();
  root.add(far);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const C = (hex) => new THREE.Color(hex);
  const ca = Math.cos(GRID_A), sa = Math.sin(GRID_A);
  const toWorld = (gx, gz) => [ca * gx - sa * gz, sa * gx + ca * gz];
  const toGrid = (x, z) => [ca * x + sa * z, -sa * x + ca * z];

  // palettes
  const HOUSE_WALL = [0xf2ede3, 0xebe4d6, 0xe2e0da, 0xf6f2ea, 0xe3d8c4, 0xd6dbe0, 0xece2d4, 0xcfc5b6, 0xdbe2e0].map(C);
  const HOUSE_ROOF = [0x6b7686, 0x8a919a, 0x5c6b80, 0x9a6a55, 0xa77d63, 0x6f8072, 0x7d6a62, 0x575e68, 0xb07a5e, 0x6d8aa0, 0x8c8f88, 0x7a8796].map(C);
  const SLAB_WALL = [0xeee9df, 0xe2ddd2, 0xd6d3cc, 0xe8dccb, 0xcfd5d8, 0xddd0bd, 0xc4b6a4, 0xf3f0ea, 0xbfc7c9].map(C);
  const DECK = [0xa9a8a3, 0x9fa29e, 0x8f9a8e, 0xb5b2aa, 0x7f8f84, 0xa1a7ae].map(C);
  const OFFICE_WALL = [0xd5d8da, 0xc3c8cc, 0xb8bec4, 0xdedbd4, 0x9fa8b0].map(C);
  const SIGN = [0xd8443a, 0xf0c03a, 0x2f6fb5, 0x3a9a5c, 0xffffff, 0xe0703a].map(C);

  const lists = { house: [], hip: [], slab: [], box: [], cyl: [], patch: [] };
  const lamps = [];
  const push = (k, x, y, z, w, h, d, ry, wall, seed, roof, type) => lists[type === 8 ? 'patch' : k].push([x, y, z, w, h, d, ry, wall.r, wall.g, wall.b, seed, roof.r, roof.g, roof.b, type]);
  const FO = new Foliage(U, { hazeScale: 1, seed: 77, lod: 0.32, cardScale: 1.25 });
  const leafCols = [[0.12, 0.25, 0.09], [0.15, 0.28, 0.09], [0.11, 0.23, 0.1], [0.17, 0.29, 0.08]];
  const farTree = (x, z, h, type = 'camphor') => {
    const t = type === 'cypress' ? 'cypress' : type;
    FO.tree(x, FAR_Y, z, { type: t, h, col: pick(leafCols), clumps: 5, noWood: true });
  };
  // rooftop clutter on a flat roof at height top, footprint w × d, turned ry
  const clutter = (x, z, top, w, d, ry, rich) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (u, v) => [x + c * u + s * v, z - s * u + c * v];
    const k = rich ? 3 + Math.floor(R() * 3) : 1 + Math.floor(R() * 2);
    for (let i = 0; i < k; i++) {
      const u = (R() - 0.5) * w * 0.6, v = (R() - 0.5) * d * 0.6;
      const [px, pz] = at(u, v);
      const r = R();
      if (r < 0.35) push('box', px, top, pz, 4 + R() * 5, 2.5 + R() * 2, 3 + R() * 4, ry, pick(SLAB_WALL), R(), pick(DECK), 6);
      else if (r < 0.55) { push('cyl', px, top + 1.2, pz, 2.6 + R() * 1.6, 2.4, 2.6 + R() * 1.6, 0, pick([C(0xe8e4da), C(0xd9e2ea), C(0xc9d4c8)]), R(), C(0xb0b4b0), 6); push('box', px, top, pz, 2.4, 1.2, 2.4, ry, C(0x707478), R(), C(0x707478), 6); }
      else if (r < 0.8) { for (let j = 0; j < 2 + Math.floor(R() * 3); j++) { const [qx, qz] = at(u + j * 1.9, v); push('box', qx, top, qz, 1.5, 1.1, 1.1, ry, C(0xdedcd6), R(), C(0xcfcdc6), 6); } }
      else if (r < 0.9) push('box', px, top, pz, 0.18, 4 + R() * 5, 0.18, 0, C(0x55595e), R(), C(0x55595e), 6);
      else if (rich) { push('box', px, top + 1.5, pz, 9 + R() * 5, 4 + R() * 2, 0.4, ry, pick(SIGN), R(), pick(SIGN), 7); push('box', px, top, pz, 8, 1.5, 0.3, ry, C(0x6a6e72), R(), C(0x6a6e72), 6); }
    }
  };

  // ---------------- blocks on the turned grid ----------------
  const ZMIN = -8400, ZMAX = -700; // the near band (true scale) owns everything in front of z ≈ −690
  const spreadL = (z) => 260 + -z * 1.0, spreadR = (z) => 260 + -z * 0.9;
  // an open strip (frontage road, fence, gravel) in front of the railway keeps the train in view
  const blocked = (x, z) => (z < -878 && z > -968) || (z < -2560 && z > -3285) || z > ZMAX;
  // downtown: a cluster around (-700, -4700), tallest in the middle
  const dtK = (x, z) => Math.exp(-(((x + 700) / 950) ** 2 + ((z + 4750) / 1250) ** 2));
  // keep the railway and the river in view from the balcony (eye ≈ 74 units above the plain):
  // only roofs in front of the rail, and heights under the sight line to the water before the river
  const lowZone = (z) => z > -945 || (z < -2300 && z > -2560);
  const losCap = (z) => (z < -950 && z > -2925 ? Math.max(7, 72 - 0.0254 * -z) : 1e9);
  // grid range covering the visible fan
  const gx0 = -Math.ceil(9000 / BX), gx1 = Math.ceil(9000 / BX), gz0 = -Math.ceil(9200 / BZ), gz1 = 2;
  let nb = 0;
  for (let i = gx0; i <= gx1; i++) for (let j = gz0; j <= gz1; j++) {
    // block interior in grid space
    const majX = Math.abs(i % MAJ) === 0 ? 4.5 : 0, majZ = Math.abs(j % MAJ) === 0 ? 4.5 : 0;
    const bx0 = (i - 0.5) * BX + RW / 2 + majX, bx1 = (i + 0.5) * BX - RW / 2, bz0 = (j - 0.5) * BZ + RW / 2 + majZ, bz1 = (j + 0.5) * BZ - RW / 2;
    const [cx, cz] = toWorld((bx0 + bx1) / 2, (bz0 + bz1) / 2);
    if (cz > ZMAX + 20 || cz < ZMIN) continue;
    if (cx < -spreadL(cz) || cx > spreadR(cz)) continue;
    const dist = -cz;
    const bw = bx1 - bx0, bd = bz1 - bz0;
    if (dist < 3000 && !blocked(cx, cz)) {
      // street lamps at the block corners and along its long side
      for (const [lx, lz] of [[bx0 - 1.5, bz1 + 1.5], [(bx0 + bx1) / 2, bz1 + 1.5], [bx1 + 1.5, bz1 + 1.5], [bx0 - 1.5, (bz0 + bz1) / 2]]) {
        if (R() < 0.35) continue;
        const [wx, wz] = toWorld(lx, lz);
        const warm = R() < 0.3;
        lamps.push({ p: [wx, FAR_Y + 3.2, wz], s: 3.4 + dist * 0.0012, c: warm ? [1.0, 0.72, 0.4] : [0.8, 0.9, 1.0], k: 1 });
      }
      // a lit porch or a vending machine somewhere along the block
      if (R() < 0.5) { const [wx, wz] = toWorld(bx0 + R() * bw, bz1 - 1); lamps.push({ p: [wx, FAR_Y + 1.6, wz], s: 2.6, c: R() < 0.3 ? [0.75, 0.9, 1.0] : [1.0, 0.8, 0.5], k: 1 }); }
    }
    const zoneN = Math.sin(cx * 0.0031 + 1.3) * Math.sin(cz * 0.0027 + 0.4) + (R() - 0.5) * 0.5;
    const dk = dtK(cx, cz);
    const dt = dk > 0.14 && cz < -3300;
    const low = lowZone(cz);
    const nearRail = Math.abs(cz + 950) < 260;
    const r = R();
    nb++;
    // place a building given grid-space centre (gx,gz), footprint, height, type
    const put = (gx, gz, w, d, h, kind, type, wall, roof, ryJ = 0) => {
      const [x, z] = toWorld(gx, gz);
      if (blocked(x, z)) return false;
      if (R() < 0.85) h = Math.min(h, losCap(z));
      const rr = GRID_A + ryJ;
      push(kind, x, FAR_Y, z, w, h, d, -rr, wall, R(), roof, type);
      return h;
    };
    if (dist > 5600 && !dt) {
      // far: one mass per block, mostly low; the haze does the rest
      const h = 8 + R() * 18 + (R() < 0.08 ? 20 : 0);
      put((bx0 + bx1) / 2, (bz0 + bz1) / 2, bw * (0.7 + R() * 0.25), bd * (0.7 + R() * 0.25), h, 'slab', R() < 0.5 ? 1 : 4, pick(SLAB_WALL), pick(DECK));
      continue;
    }
    if (dt) {
      // downtown: a few towers in the middle, offices stepping down around them
      const n = R() < 0.55 ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const w = bw * (n === 1 ? 0.7 : 0.42) * (0.8 + R() * 0.3), d = bd * (0.6 + R() * 0.3);
        const gx = n === 1 ? (bx0 + bx1) / 2 : bx0 + bw * (k ? 0.74 : 0.26);
        const tower = R() < dk * 0.3;
        const spike = tower && R() < 0.12 * dk;
        const h = tower ? (spike ? 230 + R() * 90 : (45 + 140 * dk) * (0.45 + R() * 0.7)) : (14 + 30 * dk) * (0.55 + R() * 0.8);
        const hh = put(gx, (bz0 + bz1) / 2, w, d, h, 'slab', tower ? 3 : 2, pick(OFFICE_WALL), pick(DECK));
        if (hh) {
          const [x, z] = toWorld(gx, (bz0 + bz1) / 2);
          if (hh > 110) lamps.push({ p: [x, FAR_Y + hh + 2, z], s: 10 + hh * 0.03, c: [1.0, 0.16, 0.1], k: 1 });
          if (tower && R() < 0.6) {
            const ch = 6 + R() * 10;
            push('slab', x, FAR_Y + hh, z, w * 0.62, ch, d * 0.62, -GRID_A, pick(OFFICE_WALL), R(), pick(DECK), 3);
            if (R() < 0.5) push('box', x, FAR_Y + hh + ch, z, 0.4, 8 + R() * 10, 0.4, 0, C(0x8a8e92), R(), C(0x8a8e92), 6);
          } else clutter(x, z, FAR_Y + hh, w, d, -GRID_A, true);
        }
      }
      continue;
    }
    if (zoneN > 0.75 && r < 0.5 && dist < 4200) {
      // a park or a shrine grove
      const [x, z] = toWorld((bx0 + bx1) / 2, (bz0 + bz1) / 2);
      if (blocked(x, z)) continue;
      push('box', x, FAR_Y - 0.9, z, bw * 0.96, 1, bd * 0.96, -GRID_A, C(0x6b7c52), R(), C(0x5f7448), 8);
      const nt = dist < 1500 ? 10 : 6;
      for (let k = 0; k < nt; k++) {
        const [tx, tz] = toWorld(bx0 + R() * bw, bz0 + R() * bd);
        farTree(tx, tz, 9 + R() * 12, R() < 0.25 ? 'cypress' : R() < 0.5 ? 'zelkova' : 'camphor');
      }
      continue;
    }
    if (zoneN < -0.85 && r < 0.22 && dist < 4500 && !low) {
      // a school: an L of long blocks and a dirt sports ground
      const [x, z] = toWorld((bx0 + bx1) / 2, (bz0 + bz1) / 2);
      if (blocked(x, z)) continue;
      push('box', x, FAR_Y - 0.9, z, bw * 0.96, 1, bd * 0.96, -GRID_A, C(0xb59a78), R(), C(0xb89c78), 8);
      put(bx0 + bw * 0.5, bz0 + bd * 0.12, bw * 0.92, bd * 0.2, 15 + R() * 4, 'slab', 5, C(0xeceae4), pick(DECK));
      put(bx0 + bw * 0.1, bz0 + bd * 0.55, bw * 0.16, bd * 0.6, 12, 'slab', 5, C(0xe4e2dc), pick(DECK));
      for (let k = 0; k < 6; k++) { const [tx, tz] = toWorld(bx1 - 2, bz0 + bd * (0.3 + k * 0.12)); farTree(tx, tz, 8 + R() * 4, 'cherry'); }
      continue;
    }
    // mid-rise share rises toward the rail line, the avenues and the city centre
    const midP = low ? 0 : (cz < -950 && cz > -1250 ? 0.35 : 0.12) + (majX || majZ ? 0.2 : 0) + Math.max(0, (dist - 1200) / 6000) * 0.35;
    if (r < midP) {
      // one or two slabs, a mixed block on the corner
      const two = bw > 50 && R() < 0.5;
      for (let k = 0; k < (two ? 2 : 1); k++) {
        const w = bw * (two ? 0.44 : 0.8) * (0.85 + R() * 0.15), d = bd * (0.35 + R() * 0.25);
        const gx = two ? bx0 + bw * (k ? 0.75 : 0.25) : (bx0 + bx1) / 2, gz = bz0 + bd * (0.3 + R() * 0.35);
        const mixed = majX || majZ ? R() < 0.6 : R() < 0.2;
        const h = (mixed ? 12 : 16) + R() * (mixed ? 18 : 34);
        const hh = put(gx, gz, w, d, h, 'slab', mixed ? 4 : 1, pick(SLAB_WALL), pick(DECK));
        if (hh) {
          const [x, z] = toWorld(gx, gz);
          clutter(x, z, FAR_Y + hh, w, d, -GRID_A, mixed);
        }
      }
      // houses fill the rest of the block (near only)
      if (dist < 2600) for (let k = 0; k < 3; k++) {
        const w = 13 + R() * 5, d = 11 + R() * 4;
        put(bx0 + (k + 0.5) * bw / 3, bz1 - 8, w * 0.95, d, 11 + R() * 3, R() < 0.5 ? 'house' : 'hip', 0, pick(HOUSE_WALL), pick(HOUSE_ROOF), (R() - 0.5) * 0.1);
      }
      continue;
    }
    // a block of houses: lots of uneven width along each side, set back by different amounts,
    // ridges either way, one to three storeys, the odd gap (parking, garden) or small apartment
    const rows = dist < 2200 ? (bd > 50 ? 3 : 2) : 2;
    for (let b = 0; b < rows; b++) {
      let u = bx0 + R() * 3;
      const cd = bd / rows;
      while (u < bx1 - 8) {
        const lw = Math.min(bx1 - u, (dist < 2200 ? 12 : 16) + R() * (dist < 2200 ? 10 : 12));
        const gx = u + lw / 2, gz = bz0 + (b + 0.5) * cd + (R() - 0.5) * cd * 0.22;
        u += lw + R() * 2.5;
        const rr = R();
        if (rr < 0.07) { if (dist < 2400 && R() < 0.5) { const [tx, tz] = toWorld(gx, gz); if (!blocked(tx, tz)) farTree(tx, tz, 6 + R() * 5, R() < 0.3 ? 'cypress' : 'maple'); } continue; }
        if (rr < 0.12 && !low) {
          const h = 12 + R() * 8;
          const hh = put(gx, gz, lw * 0.9, cd * 0.8, h, 'slab', 1, pick(SLAB_WALL), pick(DECK));
          if (hh) { const [x, z] = toWorld(gx, gz); clutter(x, z, FAR_Y + hh, lw, cd, -GRID_A, false); }
          continue;
        }
        let w = lw * (0.78 + R() * 0.17), d = cd * (0.55 + R() * 0.32);
        let ry = (R() - 0.5) * 0.1;
        if (d > w || R() < 0.2) { const t = w; w = d; d = t; ry += Math.PI / 2; }
        const storeys = R() < 0.15 ? 1 : R() < 0.9 ? 2 : 3;
        const h = [8.5, 12.5, 16][storeys - 1] + R() * 1.8 + Math.min(w, d) * 0.08;
        const capH = cz < -2300 && cz > -2560 ? 9 : cz < -790 && cz > -945 ? 12.5 : 17;
        const hh = put(gx, gz, w, d, Math.min(h, capH), R() < 0.55 ? 'house' : 'hip', 0, pick(HOUSE_WALL), pick(HOUSE_ROOF), ry);
        // a lit window under the eaves, seen over the roofs at night
        if (hh && dist < 2600 && R() < 0.4) {
          const [x, z] = toWorld(gx, gz + d * 0.5 + 0.4);
          lamps.push({ p: [x, FAR_Y + hh * 0.42, z], s: 2.2 + dist * 0.0008, c: R() < 0.8 ? [1.0, 0.74, 0.42] : [0.85, 0.9, 1.0], k: 1 });
        }
      }
    }
    // a garden tree or two
    if (dist < 2600 && R() < 0.55 && !(cz < -2300 && cz > -2560)) { const [tx, tz] = toWorld(bx0 + R() * bw, bz0 + R() * bd); if (!blocked(tx, tz)) farTree(tx, tz, 6 + R() * 6, R() < 0.3 ? 'cypress' : 'maple'); }
  }
  // the wooded foot of the hill, the street trees on the avenue toward the river
  for (let i = 0; i < 120; i++) {
    const x = (R() * 2 - 1) * 950, z = ZMAX - 4 - R() * 40;
    farTree(x, z, 10 + R() * 10, R() < 0.3 ? 'cypress' : 'camphor');
  }
  // cherry trees along the far levee, a sparse row on the near one
  for (let x = -2800; x < 2800; x += 22 + R() * 10) farTree(x, -3278 + (R() - 0.5) * 4, 7 + R() * 3, 'cherry');

  // ---------------- river, levees, bridges ----------------
  const rmat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: GVERT, fragmentShader: RFRAG, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 });
  // the water is tilted a few degrees toward the camera (its far bank sits on a low terrace)
  // so a river three kilometres off still reads as a band rather than a hairline
  const RZ0 = -2925, RZ1 = -3175, RY1 = 6;
  const rg = new THREE.PlaneGeometry(30000, RZ0 - RZ1);
  rg.rotateX(-Math.PI / 2 + Math.atan2(RY1, RZ0 - RZ1));
  const river = new THREE.Mesh(rg, rmat);
  river.position.set(0, FAR_Y + 0.3 + RY1 / 2, (RZ0 + RZ1) / 2);
  far.add(river);
  // floodplains (grass, a few ball fields), levees with a road on top, the far terrace
  push('box', 0, FAR_Y - 0.6, (RZ0 - 2770) / 2 - 2, 30000, 1, -2770 - RZ0 + 6, 0, C(0x6f8452), 0.3, C(0x6c7f4e), 8);
  push('box', 0, FAR_Y - 0.65, -2665, 30000, 1, 210, 0, C(0x66784c), 0.35, C(0x627548), 8);
  for (let x = -2600; x < 2600; x += 300 + R() * 260) push('box', x, FAR_Y - 0.5, R() < 0.5 ? -2850 : -2640, 70, 1, 60, 0.3, C(0xb59a78), 0.3, C(0xb39874), 8);
  push('box', 0, FAR_Y, -2760, 30000, 4, 20, 0, C(0x62744a), 0.4, C(0x5d7046), 8);
  push('box', 0, FAR_Y + 3.8, -2760, 30000, 0.3, 5, 0, C(0x7a7a7c), 0.5, C(0x77787c), 8);
  push('box', 0, FAR_Y - 0.5, -3230, 30000, RY1 + 0.6, 110, 0, C(0x6f8452), 0.3, C(0x6c7f4e), 8);
  push('box', 0, FAR_Y, -3280, 30000, RY1 + 4, 16, 0, C(0x62744a), 0.4, C(0x5d7046), 8);
  push('box', 0, FAR_Y + RY1 + 3.8, -3280, 30000, 0.3, 5, 0, C(0x7a7a7c), 0.5, C(0x77787c), 8);
  for (const bx of [-500, 700]) {
    push('box', bx, FAR_Y + 7.5, -3025, 22, 2.2, 540, 0, C(0xbfc3c4), 0.2, C(0x8e9092), 6);
    for (const s of [-1, 1]) push('box', bx + s * 10.5, FAR_Y + 9.7, -3025, 0.6, 1.4, 540, 0, C(0xd9dcdc), 0.2, C(0xd9dcdc), 6);
    for (let k = -4; k <= 4; k++) push('box', bx, FAR_Y - 1, -3025 + k * 56, 6, 8.5, 4, 0, C(0xa3a6a6), 0.2, C(0xa3a6a6), 6);
    for (let k = -11; k <= 11; k++) for (const s of [-1, 1]) {
      push('box', bx + s * 10, FAR_Y + 9.7, -3025 + k * 24, 0.25, 6, 0.25, 0, C(0x5c6064), 0.1, C(0x5c6064), 6);
      push('box', bx + s * 9.4, FAR_Y + 15.5, -3025 + k * 24, 0.8, 0.5, 0.8, 0, C(0xf0ede4), 0.1, C(0xf0ede4), 9);
      lamps.push({ p: [bx + s * 9.4, FAR_Y + 15.2, -3025 + k * 24], s: 5, c: [1.0, 0.82, 0.55], k: 1 });
    }
  }
  // ---------------- railway: embankment, catenary masts ----------------
  push('box', 0, FAR_Y, -950, 30000, RAIL_H - 0.6, 26, 0, C(0x7d8a5e), 0.6, C(0x7a8a5c), 6);
  push('box', 0, FAR_Y + RAIL_H - 0.6, -950, 30000, 0.6, 14, 0, C(0x8d8780), 0.6, C(0x948d84), 6);
  for (const s of [-1, 1]) push('box', 0, FAR_Y + RAIL_H, -950 + s * 2.6, 30000, 0.25, 0.3, 0, C(0x5a5552), 0.6, C(0x8a8580), 6);
  for (let x = -6000; x < 6000; x += 32) {
    for (const s of [-1, 1]) push('box', x, FAR_Y + RAIL_H, -950 + s * 6.5, 0.35, 12, 0.35, 0, C(0x77797a), 0.1, C(0x77797a), 6);
    push('box', x, FAR_Y + RAIL_H + 11.5, -950, 0.3, 0.4, 14, 0, C(0x77797a), 0.1, C(0x77797a), 6);
  }
  for (const s of [-1, 1]) push('box', 0, FAR_Y + RAIL_H + 10.6, -950 + s * 2.6, 30000, 0.12, 0.12, 0, C(0x3a3c40), 0.1, C(0x3a3c40), 6);
  push('box', 0, FAR_Y - 0.6, -905, 30000, 1, 54, 0, C(0x8e8d88), 0.3, C(0x8c8b86), 8);
  push('box', 0, FAR_Y, -936, 30000, 2.2, 0.25, 0, C(0x8a9096), 0.2, C(0x8a9096), 6);

  // ---------------- instanced meshes ----------------
  const bmat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: BVERT, fragmentShader: BFRAG });
  // ground overlays (parks, fields, levees, the rail bed) sit almost on the ground plane: at 3 km
  // the depth buffer only resolves ~10 units, so they are pulled forward with polygon offset
  const pmat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: BVERT, fragmentShader: BFRAG, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const geos = { house: geoHouse(false), hip: geoHouse(true), slab: geoSlab(), box: geoBox(), cyl: geoCyl(), patch: geoBox() };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const meshes = {};
  let total = 0;
  for (const k of Object.keys(lists)) {
    const L = lists[k];
    if (!L.length) continue;
    const g = geos[k];
    const im = new THREE.InstancedMesh(g, k === 'patch' ? pmat : bmat, L.length);
    const a1 = new Float32Array(L.length * 4), a2 = new Float32Array(L.length * 4);
    L.forEach((e, i) => {
      p.set(e[0], e[1], e[2]); s.set(e[3], e[4], e[5]); q.setFromAxisAngle(up, e[6]);
      m4.compose(p, q, s); im.setMatrixAt(i, m4);
      a1.set([e[7], e[8], e[9], e[10]], i * 4); a2.set([e[11], e[12], e[13], e[14]], i * 4);
    });
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(a1, 4));
    g.setAttribute('aInfo2', new THREE.InstancedBufferAttribute(a2, 4));
    im.frustumCulled = false;
    im.layers.set(1);
    far.add(im);
    meshes[k] = im;
    total += L.length;
  }
  // ground
  const gmat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: GVERT, fragmentShader: GFRAG });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40000, 19000), gmat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, FAR_Y, -690 - 9500);
  ground.layers.set(1); ground.frustumCulled = false;
  far.add(ground);
  river.layers.set(1); river.frustumCulled = false;
  const fol = FO.build(far, { hazeK: U.uHazeK.value, rim: 0.8 });
  far.add(glowLayer(lamps, U, { gain: 0.8 }));
  fol.cards.material.uniforms.uHazeK = U.uHazeK;
  return { group: far, meshes, stats: { blocks: nb, instances: total, cards: fol.count, lamps: lamps.length, ...Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])) } };
}

// ---------------------------------------------------------------------------------------------
// layered mountain ridges: each a strip along an arc, a soft vertical haze gradient, the
// farthest palest. Ridge profiles are summed sines + value noise, with a saddle under the sun.
export function buildMountains(U, root) {
  const layers = [
    { dist: 9700, amp: 560, seed: 3, k: 0.0 },
    { dist: 8800, amp: 400, seed: 9, k: 0.33 },
    { dist: 7700, amp: 270, seed: 5, k: 0.66 },
    { dist: 6600, amp: 160, seed: 12, k: 1.0 },
  ];
  const mats = [];
  for (const Lr of layers) {
    const Rm = rng(Lr.seed);
    const n = 360, v = [], hv = [];
    const noise = [];
    for (let i = 0; i <= n + 4; i++) noise.push(Rm());
    for (let i = 0; i <= n; i++) {
      const a = -1.5 + (i / n) * 3.0;
      const sm = (u) => { const f = u - Math.floor(u), i0 = Math.floor(u); const t = f * f * (3 - 2 * f); return noise[i0 % n] * (1 - t) + noise[(i0 + 1) % n] * t; };
      let h = 0.45 * Math.abs(Math.sin(a * 2.3 + Lr.seed)) + 0.3 * Math.sin(a * 5.1 + Lr.seed * 2) * 0.5 + 0.5 * 0.3 + 0.18 * sm(i * 0.18) + 0.08 * sm(i * 0.7) + 0.03 * sm(i * 2.3);
      // a saddle where the sun goes down (azimuth ≈ 22°)
      h *= 1 - 0.55 * Math.exp(-Math.pow((a - 0.384) / 0.12, 2));
      const x = Math.sin(a) * Lr.dist, z = -Math.cos(a) * Lr.dist;
      v.push(x, FAR_Y - 20, z, x, FAR_Y + Lr.amp * (0.25 + 0.75 * h), z);
      hv.push(0, 1);
    }
    const idx = [];
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('aTop', new THREE.Float32BufferAttribute(hv, 1));
    g.setIndex(idx);
    const mu = { uK: { value: Lr.k }, uAmp: { value: Lr.amp } };
    const mm = new THREE.ShaderMaterial({
      uniforms: Object.assign(mu, { uHaze: U.uHaze, uSkyCol: U.uSkyCol, uMid: U.uMid, uHor: U.uHor, uGlow: U.uGlow, uSun: U.uSun, uSunCol: U.uSunCol, uNight: U.uNight }),
      side: THREE.DoubleSide,
      vertexShader: `attribute float aTop; varying float vTop; varying vec3 vW; void main(){ vTop = aTop; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uHaze, uSkyCol, uMid, uHor, uGlow, uSun, uSunCol; uniform float uK, uNight, uAmp; varying float vTop; varying vec3 vW;
        void main(){
          // nearer ridges a deeper blue, the farthest almost sky; each fades into mist at its foot
          vec3 body = mix(uSkyCol * 0.55 + uMid * 0.2, uSkyCol * 0.36 + uMid * 0.12, uK);
          float foot = smoothstep(${(FAR_Y - 20).toFixed(1)}, ${FAR_Y.toFixed(1)} + uAmp * 0.8, vW.y);
          float mist = mix(0.5, 0.2, uK) + (1.0 - foot) * 0.5;
          vec2 sd = normalize(uSun.xz); float toSun = max(dot(normalize(vW.xz), sd), 0.0);
          vec3 hz = mix(uHaze, uGlow, pow(toSun, 8.0) * 0.6 * (1.0 - uNight));
          vec3 col = mix(body, hz, clamp(mist, 0.0, 0.97));
          col += uSunCol * pow(toSun, 30.0) * 0.12 * smoothstep(0.85, 1.0, vTop) * (1.0 - uNight);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const me = new THREE.Mesh(g, mm);
    me.layers.set(1); me.frustumCulled = false;
    root.add(me);
    mats.push(mm);
  }
  return mats;
}
