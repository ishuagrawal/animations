// The commuter train on the embankment (far city, 1/10 scale): ten stainless cars with a
// chamfered roof, a green line stripe, door pairs and window bands painted in the shader,
// dark bogies, roof AC units and pantographs. The windows reflect the sky like the buildings.
import * as THREE from 'three';
import { Builder, GLSL_HAZE } from './city_common.js';

export const CARS = 10, CAR_L = 40, GAP = 1.2;

function carGeo() {
  const B = new Builder();
  // cross-section (z, y), extruded along x
  const S = [[-2.9, 1.15], [2.9, 1.15], [2.9, 6.3], [2.35, 7.35], [-2.35, 7.35], [-2.9, 6.3]];
  const x0 = -CAR_L / 2, x1 = CAR_L / 2;
  B.fac = [0, 0, 0, 0];
  for (let i = 0; i < S.length; i++) {
    const [za, ya] = S[i], [zb, yb] = S[(i + 1) % S.length];
    B.qn([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], [0, (ya + yb) / 2 - 4.25, (za + zb) / 2]);
  }
  // end caps
  for (const [x, s] of [[x0, -1], [x1, 1]]) for (let i = 1; i < S.length - 1; i++) B.tn([x, S[0][1], S[0][0]], [x, S[i][1], S[i][0]], [x, S[i + 1][1], S[i + 1][0]], [s, 0, 0]);
  // bogies / underfloor (part 3 → dark)
  B.fac = [3, 0, 0, 0];
  B.cube(0, 0.2, 0, CAR_L - 6, 1.0, 4.6, false);
  for (const bx of [-CAR_L / 2 + 5, CAR_L / 2 - 5]) B.cube(bx, 0, 0, 6, 1.2, 5.2);
  // roof equipment (part 2 → light grey)
  B.fac = [2, 0, 0, 0];
  for (const bx of [-9, 9]) B.cube(bx, 7.3, 0, 7, 0.9, 3.2);
  return B.geometry();
}

const VERT = /* glsl */ `
attribute vec4 aFac;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vPart;
void main() {
  vL = position; vPart = aFac.x;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
precision highp float;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vPart;
uniform vec3 uSun, uKey, uSunCol, uSkyCol, uHaze, uGlow, uHor, uZen;
uniform float uNight, uHazeK, uHazeMax, uLead;
${GLSL_HAZE}
float bx(vec2 p, vec2 a, vec2 b) { vec2 w = fwidth(p) * 0.5; vec2 s = smoothstep(a - w, a + w, p) * (1.0 - smoothstep(b - w, b + w, p)); return s.x * s.y; }
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float part = floor(vPart + 0.5);
  vec3 alb = part == 3.0 ? vec3(0.16, 0.16, 0.18) : part == 2.0 ? vec3(0.62, 0.64, 0.66) : vec3(0.78, 0.8, 0.82);
  float lit = smoothstep(0.0, 0.05, dot(N, normalize(uKey)));
  vec3 col = mix(alb * uSkyCol * 0.95, alb * uSunCol, lit);
  vec3 sky = mix(uHor, uZen, smoothstep(-0.05, 0.55, reflect(-V, N).y));
  // stainless sheen: a soft band of sky reflected along the side
  if (part == 0.0 && abs(N.z) > 0.6) {
    vec2 f = vec2(vL.x, vL.y);
    float ax = abs(f.x);
    // door pairs at ±5, ±15
    float dc = abs(mod(f.x + 5.0, 10.0) - 5.0);
    float door = bx(vec2(dc, f.y), vec2(-1.0, 1.35), vec2(1.3, 6.0));
    float doorWin = bx(vec2(dc, f.y), vec2(0.25, 3.6), vec2(1.05, 5.6));
    float win = bx(vec2(dc, f.y), vec2(2.0, 3.35), vec2(4.6, 5.55)) * step(ax, 19.0);
    col = mix(col, sky * 0.9 + 0.03, 0.18 * smoothstep(3.0, 6.0, f.y));
    col = mix(col, col * 0.86, door * (1.0 - doorWin));
    col = mix(col, col * 0.7, bx(vec2(dc, f.y), vec2(1.25, 1.35), vec2(1.4, 6.0)));
    vec3 glass = mix(sky * 0.55, vec3(0.08, 0.1, 0.13), 0.45);
    col = mix(col, glass, max(win, doorWin));
    // the line colour: a green band under the roof line and above the skirt
    vec3 lineC = vec3(0.2, 0.62, 0.32) * mix(uSkyCol, uSunCol, lit * 0.8 + 0.2);
    col = mix(col, lineC, bx(f, vec2(-30.0, 5.85), vec2(30.0, 6.25)) * (1.0 - door));
    col = mix(col, lineC, bx(f, vec2(-30.0, 1.5), vec2(30.0, 1.95)));
  }
  // cab ends on the first and last car
  if (part == 0.0 && abs(N.x) > 0.6 && uLead > 0.5) {
    float cab = bx(vec2(vL.z, vL.y), vec2(-2.4, 3.4), vec2(2.4, 6.0));
    col = mix(col, mix(sky * 0.5, vec3(0.05), 0.5), cab);
    col = mix(col, vec3(0.2, 0.62, 0.32) * uSunCol, bx(vec2(vL.z, vL.y), vec2(-2.9, 2.0), vec2(2.9, 2.8)));
  }
  col = aerial(col, vW, length(vW.xz), uHazeK, uHazeMax);
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildTrain(U, parent, y, z) {
  const train = new THREE.Group();
  train.position.set(0, y, z);
  parent.add(train);
  const g = carGeo();
  const mk = (lead) => new THREE.ShaderMaterial({ uniforms: { ...U, uLead: { value: lead } }, vertexShader: VERT, fragmentShader: FRAG });
  // share the live uniform objects (spread copies references, so updates to U propagate)
  const mBody = mk(0), mLead = mk(1);
  for (let i = 0; i < CARS; i++) {
    const m = new THREE.Mesh(g, i === 0 || i === CARS - 1 ? mLead : mBody);
    m.position.set(i * (CAR_L + GAP), 0, 0);
    m.layers.set(1); m.frustumCulled = false;
    train.add(m);
  }
  // pantographs: a diamond of thin bars on cars 2, 5, 8
  const pm = new THREE.MeshBasicMaterial({ color: 0x3a3c40 });
  for (const i of [2, 5, 8]) {
    const pg = new THREE.Group();
    pg.position.set(i * (CAR_L + GAP) - 12, 7.4, 0);
    for (const [a, b] of [[[-1.6, 0, 0], [0, 2.4, 0]], [[1.6, 0, 0], [0, 2.4, 0]], [[0, 2.4, -1.8], [0, 2.4, 1.8]]]) {
      const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, A.distanceTo(Bv), 4), pm);
      bar.position.copy(A).add(Bv).multiplyScalar(0.5);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
      bar.layers.set(1);
      pg.add(bar);
    }
    train.add(pg);
  }
  return train;
}
