// Party set dressing: bunting (twine rope, 14 felt flags, string bulbs), a tripod box camera,
// the gift shell and writing stick props, and six paper lanterns on bamboo poles.
// Pure function of (t, state): rope and flags are re-posed from pre-allocated buffers each frame.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from '../core/rand.js';

const PI = Math.PI;
const TAU = PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease01 = (k) => 0.5 - 0.5 * Math.cos(PI * clamp01(k));
const hexRGB = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// ---------------------------------------------------------------- bunting layout
const A_PT = new THREE.Vector3(-3.3, 2.55, -1.6);  // castle tower attach
const B_PT = new THREE.Vector3(4.25, 2.7, -1.9);   // palm trunk attach
const SAG = 0.9;
const CHORD = A_PT.distanceTo(B_PT);

/** Solve a * (cosh(L / 2a) - 1) = sag so the rope is a true catenary of length-chord L. */
function solveCatenary(L, sag) {
  let lo = 0.05, hi = 500;
  for (let n = 0; n < 80; n++) {
    const m = 0.5 * (lo + hi);
    if (m * (Math.cosh(L / (2 * m)) - 1) > sag) lo = m; else hi = m;
  }
  return 0.5 * (lo + hi);
}
const CAT_A = solveCatenary(CHORD, SAG);
const CAT_HALF = Math.cosh(CHORD / (2 * CAT_A));
const ROPE_Y = 0.014;   // rope centre height when it lies on the sand
const ROPE_R = 0.012;
const RS = 72;          // rope segments along its length
const RR = 9;           // rope radial segments

const N_FLAGS = 14;
const N_BULBS = N_FLAGS - 1;
const FLAG_W = 0.28, FLAG_H = 0.34, FLAG_BULGE = 0.035;
const FLAG_STEP = 0.53; // spacing along the chord, about 0.5 m
const FLAG_COLORS = ['#EF476F', '#FF9F1C', '#FFD166', '#06D6A0', '#2EC4B6', '#4CC9F0', '#7B6CF6', '#F28DA8'];

const FLAG_S = [], FLAG_YAW = [], GROUND_YAW = [], FLAG_SPIN = [], FLAG_SIDE = [], GROUND_XZ = [];
function halton(i, base) { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; }
for (let i = 0; i < N_FLAGS; i++) {
  FLAG_S.push(0.5 + ((i - (N_FLAGS - 1) / 2) * FLAG_STEP) / CHORD);
  FLAG_YAW.push((hash(i, 31) - 0.5) * 0.9);
  GROUND_YAW.push(hash(i, 23) * TAU);
  FLAG_SPIN.push(TAU * (0.8 + 0.4 * hash(i, 41)) * (hash(i, 43) < 0.5 ? -1 : 1));
  FLAG_SIDE.push(hash(i, 47) < 0.5 ? -1 : 1);
  // scattered spots: low-discrepancy over x in [-5, 5], z in [-1, 5], with a little jitter
  GROUND_XZ.push([
    -5 + 10 * halton(i + 1, 2) + 0.3 * (hash(i, 11) - 0.5),
    -1 + 6 * halton(i + 1, 3) + 0.3 * (hash(i, 17) - 0.5),
  ]);
}

// ---------------------------------------------------------------- rope maths (shared by update and flagSlot)
const _rs = new THREE.Vector3(), _rc = new THREE.Vector3();
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _tan = new THREE.Vector3();

/** Lazy slack curve lying on the sand (raise 0). Endpoints sit under A and B. */
function ropeSlack(s, o) {
  const sn = Math.sin(PI * s);
  return o.set(
    A_PT.x + (B_PT.x - A_PT.x) * s,
    ROPE_Y + 0.02 * Math.sin(3.1 * PI * s) * sn,
    A_PT.z + (B_PT.z - A_PT.z) * s + sn * (1.0 + 0.3 * Math.sin(2.5 * PI * s + 0.7)),
  );
}

/** True catenary between A and B (raise 1). */
function ropeCatenary(s, o) {
  const u = (s - 0.5) * CHORD;
  const v = CAT_A * (Math.cosh(u / CAT_A) - CAT_HALF); // 0 at the ends, -SAG at mid span
  return o.set(
    A_PT.x + (B_PT.x - A_PT.x) * s,
    A_PT.y + (B_PT.y - A_PT.y) * s + v,
    A_PT.z + (B_PT.z - A_PT.z) * s,
  );
}

/** Rope centreline point at parameter s for raise r. A small lift bulge sells the motion. */
function ropeAt(s, r, o) {
  ropeSlack(s, _rs);
  ropeCatenary(s, _rc);
  const e = ease01(r);
  o.lerpVectors(_rs, _rc, e);
  o.y += 0.22 * Math.sin(PI * e) * Math.sin(PI * s);
  return o;
}

function tangentAt(s, r, o) {
  const d = 0.002;
  ropeAt(clamp01(s + d), r, _t1);
  ropeAt(clamp01(s - d), r, _t2);
  return o.subVectors(_t1, _t2).normalize();
}

function flagS(i) { return FLAG_S[i]; }

/** Scatter spot for flag i: the flag's top-edge anchor on the sand (y = 0.01). */
function groundSpot(i, o) {
  return o.set(GROUND_XZ[i][0], 0.01, GROUND_XZ[i][1]);
}

// ---------------------------------------------------------------- flag frames
const _P = new THREE.Vector3(), _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();
const _tmpY = new THREE.Vector3(), _d0 = new THREE.Vector3(), _M = new THREE.Matrix4();

/** Anchor (top-edge centre) and orientation of a flag hanging from the rope at parameter s. */
function attachFrame(i, s, r, outPos, outQ) {
  ropeAt(s, r, outPos);
  tangentAt(s, r, _X);
  // horizontal direction perpendicular to the rope; a lying flag points its apex along it
  _Z.crossVectors(_X, UP).normalize();
  _tmpY.crossVectors(UP, _Z);
  const yaw = FLAG_YAW[i];
  _d0.copy(_Z).multiplyScalar(Math.cos(yaw)).addScaledVector(_tmpY, Math.sin(yaw));
  // flag +Y points from apex to top edge. Lying: +Y = -d0 (horizontal). Hanging: +Y = UP.
  _Y.copy(_d0).negate().lerp(UP, ease01(r)).normalize();
  _Y.addScaledVector(_X, -_Y.dot(_X)).normalize();
  _Z.crossVectors(_X, _Y);
  _M.makeBasis(_X, _Y, _Z);
  return outQ.setFromRotationMatrix(_M);
}

/** Flat lying frame on the sand for flag i, anchored at its scatter spot. */
function groundFrame(i, outPos, outQ) {
  groundSpot(i, outPos);
  const psi = GROUND_YAW[i];
  _Y.set(Math.sin(psi), 0, Math.cos(psi)).negate();   // apex direction = -Y = (sin, 0, cos)
  _Z.copy(UP);
  _X.crossVectors(_Y, _Z).normalize();
  _M.makeBasis(_X, _Y, _Z);
  return outQ.setFromRotationMatrix(_M);
}

const _aP = new THREE.Vector3(), _aQ = new THREE.Quaternion();
const _gP = new THREE.Vector3(), _gQ = new THREE.Quaternion();
const _q = new THREE.Quaternion(), _qs = new THREE.Quaternion();
const _dir = new THREE.Vector3(), _lat = new THREE.Vector3();

/**
 * Pose of flag i for k (0 = scattered on the sand, 1 = on the string) at raise r.
 * In between: a high tumbling arc (sin(pi k) lift and spin), with a sideways wobble.
 */
function flagPose(i, k, r, outPos, outQ) {
  attachFrame(i, flagS(i), r, _aP, _aQ);
  if (k >= 1) { outPos.copy(_aP); outQ.copy(_aQ); return; }
  groundFrame(i, _gP, _gQ);
  if (k <= 0) { outPos.copy(_gP); outQ.copy(_gQ); return; }

  const e = ease01(k), sk = Math.sin(PI * k);
  _dir.subVectors(_aP, _gP); _dir.y = 0;
  const dist = _dir.length();
  if (dist > 1e-4) _dir.divideScalar(dist); else _dir.set(1, 0, 0);
  const lift = Math.min(2.3, Math.max(0.9, 0.9 + 0.16 * dist));
  _lat.crossVectors(UP, _dir).normalize();

  outPos.lerpVectors(_gP, _aP, e);
  outPos.y += lift * sk;
  outPos.addScaledVector(_lat, 0.22 * FLAG_SIDE[i] * Math.sin(TAU * k) * sk);

  _q.copy(_gQ).slerp(_aQ, e);
  _qs.setFromAxisAngle(_lat, FLAG_SPIN[i] * sk);   // end-over-end tumble about the horizontal
  outQ.copy(_qs).multiply(_q);
}

/** Exposed for shots: where flag i hangs on the string (raise 1) and where it lies on the sand. */
export function flagSlot(i) {
  const p = ropeAt(flagS(i), 1, new THREE.Vector3());
  const g = groundSpot(i, new THREE.Vector3());
  return { stringPos: [p.x, p.y, p.z], groundPos: [g.x, g.y, g.z] };
}

// ---------------------------------------------------------------- canvas helpers
function pixelTexture(W, H, fn) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [r, gg, b] = fn(x, y);
    const k = (y * W + x) * 4;
    d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function twineTexture() {
  return pixelTexture(128, 128, (x, y) => {
    const band = 0.5 + 0.5 * Math.cos((2 * PI * (x + y)) / 32);
    const fibre = hash(x + y * 131, 7);
    const v = 0.78 + 0.16 * band + 0.08 * fibre;
    return [226 * v, 186 * v, 124 * v];
  });
}

function barkTexture() {
  return pixelTexture(128, 256, (x, y) => {
    const streak = hash(Math.floor(x / 4), 3);
    const n = hash(x + y * 131, 9);
    const v = 0.55 + 0.25 * streak + 0.2 * n;
    return [150 * v, 100 * v, 66 * v];
  });
}

function feltBumpTexture() {
  return pixelTexture(256, 256, (x, y) => {
    const v = 128 + 90 * (hash(x + y * 257, 5) - 0.5);
    return [v, v, v];
  });
}

/** Felt triangle with a lighter stitched inner border, a darker fold band at the top and a little star. */
function feltTexture(hex) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = hex;
  g.fillRect(0, 0, S, S);
  const tri = [[0, 0], [S, 0], [S / 2, S]];
  const trace = (pts) => {
    g.beginPath();
    pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, 'rgba(255,255,255,0.10)');
  grad.addColorStop(1, 'rgba(0,0,0,0.10)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);

  g.save();
  trace(tri); g.clip();
  g.fillStyle = 'rgba(0,0,0,0.16)';
  g.fillRect(0, 0, S, S * 0.08);
  g.restore();

  const cx = S / 2, cy = S / 3, f = 0.8;
  trace(tri.map(([x, y]) => [cx + f * (x - cx), cy + f * (y - cy)]));
  g.setLineDash([16, 11]);
  g.lineWidth = 8;
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(255,246,229,0.92)';
  g.stroke();
  g.setLineDash([]);

  g.fillStyle = 'rgba(255,246,229,0.88)';
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 ? 22 : 54, a = -PI / 2 + (k * PI) / 5;
    const x = S / 2 + rad * Math.cos(a), y = S * 0.42 + rad * Math.sin(a);
    k ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
  g.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- geometry builders
/** Flag: triangle, top edge at y = 0 (the anchor), apex at y = -FLAG_H, cloth bulge along +Z. */
function flagGeometry() {
  const NS = 12, NT = 14;
  const p = [], uv = [], idx = [];
  for (let j = 0; j <= NT; j++) for (let i = 0; i <= NS; i++) {
    const a = i / NS, b = j / NT;
    p.push((a - 0.5) * FLAG_W * (1 - b), -b * FLAG_H, FLAG_BULGE * Math.sin(PI * a) * Math.pow(1 - b, 0.8));
    uv.push(a, 1 - b);
  }
  for (let j = 0; j < NT; j++) for (let i = 0; i < NS; i++) {
    const a = j * (NS + 1) + i, b = a + NS + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Pink scallop: hinge at the origin, fan toward +Z, ribs along the fan, dome toward +Y. */
function scallopGeometry(R = 0.06, ribs = 9) {
  const NA = 40, NR = 12, th0 = -0.95, th1 = 0.95;
  const p = [], idx = [];
  for (let ia = 0; ia <= NA; ia++) {
    const th = th0 + ((th1 - th0) * ia) / NA;
    const scal = 0.5 + 0.5 * Math.cos(2 * ribs * th);
    const edgeR = R * (0.9 + 0.1 * scal);
    for (let ir = 0; ir <= NR; ir++) {
      const rho = ir / NR;
      const rr = rho * edgeR;
      const dome = 0.34 * R * Math.pow(rho, 0.8) * (1 - 0.5 * rho) * (1 - 0.3 * (th / th1) ** 2);
      const rib = 0.04 * R * rho * scal;
      p.push(rr * Math.sin(th), dome + rib, rr * Math.cos(th));
    }
  }
  for (let ia = 0; ia < NA; ia++) for (let ir = 0; ir < NR; ir++) {
    const a = ia * (NR + 1) + ir, b = (ia + 1) * (NR + 1) + ir;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function colorize(g, hex) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const POLE_H = 1.6;
function bambooGeometry() {
  const body = new THREE.CylinderGeometry(0.017, 0.019, POLE_H, 12, 1, false);
  body.translate(0, POLE_H / 2, 0);
  const parts = [colorize(body, '#CFC684')];
  for (const y of [0.32, 0.66, 0.98, 1.3, 1.5]) {
    const n = new THREE.CylinderGeometry(0.0215, 0.0215, 0.014, 12);
    n.translate(0, y, 0);
    parts.push(colorize(n, '#9C9150'));
  }
  return mergeGeometries(parts);
}

/** Ribbed paper lantern: a squashed sphere whose meridians bulge; colour and glow maps follow the ribs. */
function lanternGeometry() {
  const geo = new THREE.SphereGeometry(0.14, 40, 24);
  geo.scale(1, 1.12, 1);
  const P = geo.attributes.position, UV = geo.attributes.uv;
  for (let k = 0; k < P.count; k++) {
    const rib = 1 + 0.035 * Math.pow(Math.abs(Math.cos(12 * PI * UV.getX(k))), 3);
    P.setX(k, P.getX(k) * rib);
    P.setZ(k, P.getZ(k) * rib);
  }
  P.needsUpdate = true;
  return geo;
}

function paperTextures(hex) {
  const [br, bg, bb] = hexRGB(hex);
  const map = pixelTexture(256, 128, (x, y) => {
    const u = x / 256, v = y / 128;
    const rib = Math.pow(Math.abs(Math.cos(12 * PI * u)), 4);
    const f = 0.84 + 0.16 * rib - 0.08 * Math.pow(Math.abs(2 * v - 1), 3);
    return [br * f, bg * f, bb * f];
  });
  const emissiveMap = pixelTexture(256, 128, (x, y) => {
    const u = x / 256, v = y / 128;
    const rib = Math.pow(Math.abs(Math.cos(12 * PI * u)), 4);
    const e = (0.6 + 0.4 * rib) * (1 - 0.25 * Math.pow(Math.abs(2 * v - 1), 3));
    const b = 255 * e;
    return [b, b, b];
  });
  return { map, emissiveMap };
}

// ---------------------------------------------------------------- flag material (vertex-shader flutter)
function makeFlagMaterial(map, bumpMap, seed, u) {
  const m = new THREE.MeshPhysicalMaterial({
    map, bumpMap, bumpScale: 0.5,
    roughness: 0.92, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color('#FFE9E4'),
    side: THREE.DoubleSide, shadowSide: THREE.DoubleSide,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = u.uTime;
    sh.uniforms.uAmp = u.uAmp;
    sh.uniforms.uW1 = u.uW1;
    sh.uniforms.uW2 = u.uW2;
    sh.uniforms.uSeed = { value: seed };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uTime; uniform float uAmp; uniform float uW1; uniform float uW2; uniform float uSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float fa = position.x / ${FLAG_W.toFixed(4)} + 0.5;
float fb = clamp(-position.y / ${FLAG_H.toFixed(4)}, 0.0, 1.0);
float w1 = sin(uTime * uW1 + fa * 5.0 + uSeed);
float w2 = sin(uTime * uW2 - fa * 3.0 + fb * 6.0 + uSeed * 1.7);
transformed.z += uAmp * (0.03 * w1 + 0.014 * w2) * (0.25 + fb);
transformed.x += uAmp * 0.012 * sin(uTime * uW2 * 0.8 + fb * 4.0 + uSeed * 2.3) * fb;
transformed.y -= uAmp * 0.008 * (1.0 - cos(uTime * uW1 + fa * 3.0)) * fb;`);
  };
  m.customProgramCacheKey = () => 'party-flag-flutter-v1';
  return m;
}

// ---------------------------------------------------------------- factory
export function createParty(scene) {
  const root = new THREE.Group();
  root.name = 'party';
  scene.add(root);

  // ------------------------------------------------------------ bunting
  const bunting = new THREE.Group();
  bunting.name = 'bunting';
  root.add(bunting);

  // rope: a tube whose ring positions are rewritten each frame (no allocation)
  const ropeGeo = new THREE.BufferGeometry();
  const ropePos = new Float32Array((RS + 1) * (RR + 1) * 3);
  const ropeNor = new Float32Array((RS + 1) * (RR + 1) * 3);
  const ropeUv = new Float32Array((RS + 1) * (RR + 1) * 2);
  const ropeIdx = [];
  for (let i = 0; i <= RS; i++) for (let j = 0; j <= RR; j++) {
    const k = i * (RR + 1) + j;
    ropeUv[2 * k] = i / RS;
    ropeUv[2 * k + 1] = j / RR;
  }
  for (let i = 0; i < RS; i++) for (let j = 0; j < RR; j++) {
    const a = i * (RR + 1) + j, b = (i + 1) * (RR + 1) + j;
    ropeIdx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  ropeGeo.setAttribute('position', new THREE.BufferAttribute(ropePos, 3));
  ropeGeo.setAttribute('normal', new THREE.BufferAttribute(ropeNor, 3));
  ropeGeo.setAttribute('uv', new THREE.BufferAttribute(ropeUv, 2));
  ropeGeo.setIndex(ropeIdx);
  const twine = twineTexture();
  twine.repeat.set(24, 2);
  const ropeMat = new THREE.MeshPhysicalMaterial({
    map: twine, roughness: 0.84, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#FFE6B5'),
  });
  const rope = new THREE.Mesh(ropeGeo, ropeMat);
  rope.castShadow = true;
  rope.receiveShadow = true;
  rope.frustumCulled = false;
  bunting.add(rope);

  const knotGeo = new THREE.SphereGeometry(0.024, 14, 10);
  const knots = [0, 1].map(() => {
    const m = new THREE.Mesh(knotGeo, ropeMat);
    m.castShadow = true;
    bunting.add(m);
    return m;
  });

  const _cen = new THREE.Vector3(), _tn = new THREE.Vector3(), _side = new THREE.Vector3(), _bin = new THREE.Vector3();
  function updateRope(r) {
    for (let i = 0; i <= RS; i++) {
      const s = i / RS;
      ropeAt(s, r, _cen);
      tangentAt(s, r, _tn);
      _side.crossVectors(_tn, UP).normalize();
      _bin.crossVectors(_side, _tn).normalize();
      for (let j = 0; j <= RR; j++) {
        const ph = (j / RR) * TAU, c = Math.cos(ph), sn = Math.sin(ph);
        const nx = c * _bin.x + sn * _side.x, ny = c * _bin.y + sn * _side.y, nz = c * _bin.z + sn * _side.z;
        const k = (i * (RR + 1) + j) * 3;
        ropeNor[k] = nx; ropeNor[k + 1] = ny; ropeNor[k + 2] = nz;
        ropePos[k] = _cen.x + nx * ROPE_R;
        ropePos[k + 1] = _cen.y + ny * ROPE_R;
        ropePos[k + 2] = _cen.z + nz * ROPE_R;
      }
    }
    ropeGeo.attributes.position.needsUpdate = true;
    ropeGeo.attributes.normal.needsUpdate = true;
  }

  // flags
  const flagGeo = flagGeometry();
  const feltBump = feltBumpTexture();
  const flagUniforms = [];
  const flagMeshes = [];
  for (let i = 0; i < N_FLAGS; i++) {
    const u = {
      uTime: { value: 0 }, uAmp: { value: 0 }, uW1: { value: 6 }, uW2: { value: 10 },
    };
    flagUniforms.push(u);
    const mat = makeFlagMaterial(feltTexture(FLAG_COLORS[i % FLAG_COLORS.length]), feltBump, i * 1.3, u);
    const mesh = new THREE.Mesh(flagGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `flag${i}`;
    bunting.add(mesh);
    flagMeshes.push(mesh);
  }

  // string bulbs: one warm glass bulb with a brass socket between each pair of flags
  const bulbMat = new THREE.MeshPhysicalMaterial({
    color: '#FFF4DC', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1,
    emissive: '#FFC46B', emissiveIntensity: 0,
  });
  const bulbGeo = new THREE.SphereGeometry(0.03, 16, 12);
  const socketGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.022, 10);
  const socketMat = new THREE.MeshPhysicalMaterial({ color: '#E2AE55', metalness: 1, roughness: 0.3 });
  const bulbs = [];
  for (let i = 0; i < N_BULBS; i++) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(bulbGeo, bulbMat);
    const so = new THREE.Mesh(socketGeo, socketMat);
    so.position.y = 0.035;
    g.add(b, so);
    g.userData.socket = so;
    bunting.add(g);
    bulbs.push(g);
  }

  // ------------------------------------------------------------ tripod camera
  const tripod = new THREE.Group();
  tripod.name = 'tripod';
  root.add(tripod);
  const woodMat = new THREE.MeshPhysicalMaterial({ map: barkTexture(), roughness: 0.82, color: '#FFFFFF' });
  const brassMat = new THREE.MeshPhysicalMaterial({ color: '#E2AE55', metalness: 1, roughness: 0.28, envMapIntensity: 1.2 });
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: '#F6BBB5', roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.22,
    sheen: 0.35, sheenColor: new THREE.Color('#FFE6DF'), sheenRoughness: 0.5,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({ color: '#1B2A44', roughness: 0.05, clearcoat: 1, metalness: 0.2 });
  const lampMat = new THREE.MeshPhysicalMaterial({ color: '#B3202A', roughness: 0.2, emissive: '#FF3030', emissiveIntensity: 0 });
  const flashBulbMat = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.1, emissive: '#FFFFFF', emissiveIntensity: 0 });
  const silverMat = new THREE.MeshPhysicalMaterial({ color: '#D9DEE6', metalness: 1, roughness: 0.2, side: THREE.DoubleSide });

  const HEAD = new THREE.Vector3(0, 0.74, 0);
  for (const phi of [PI / 2, (7 * PI) / 6, (11 * PI) / 6]) {
    const F = new THREE.Vector3(0.34 * Math.cos(phi), 0, 0.34 * Math.sin(phi));
    const dirL = F.clone().sub(HEAD);
    const len = dirL.length();
    const dir = dirL.clone().normalize();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0115, len, 8), woodMat);
    leg.position.copy(HEAD).add(F).multiplyScalar(0.5);
    leg.quaternion.setFromUnitVectors(UP, dir);
    leg.castShadow = true;
    leg.receiveShadow = true;
    tripod.add(leg);
    // one forked twig stub per leg
    const perp = new THREE.Vector3().crossVectors(dir, UP).normalize();
    const stubDir = dir.clone().multiplyScalar(Math.cos(0.66)).addScaledVector(perp, Math.sin(0.66));
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0045, 0.06, 6), woodMat);
    stub.position.copy(HEAD).addScaledVector(dir, len * 0.42).addScaledVector(stubDir, 0.03);
    stub.quaternion.setFromUnitVectors(UP, stubDir);
    stub.castShadow = true;
    tripod.add(stub);
  }
  const headKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), woodMat);
  headKnob.position.copy(HEAD);
  headKnob.castShadow = true;
  tripod.add(headKnob);

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 20), brassMat);
  plate.position.set(0, 0.746, 0);
  plate.castShadow = true;
  tripod.add(plate);

  const body = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.13, 0.12, 4, 0.03), shellMat);
  body.position.set(0, 0.817, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  tripod.add(body);

  const barrelGeo = new THREE.CylinderGeometry(0.034, 0.038, 0.05, 28);
  barrelGeo.rotateX(PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, brassMat);
  barrel.position.set(0, 0.817, 0.085);
  barrel.castShadow = true;
  tripod.add(barrel);
  const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 10, 28), brassMat);
  lensRing.position.set(0, 0.817, 0.11);
  tripod.add(lensRing);
  const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.03, 28), lensMat);
  lensGlass.position.set(0, 0.817, 0.112);
  tripod.add(lensGlass);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.002), brassMat);
  plaque.position.set(0, 0.79, 0.061);
  tripod.add(plaque);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 10), lampMat);
  lamp.position.set(-0.07, 0.848, 0.063);
  tripod.add(lamp);

  const finder = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.03, 0.036, 2, 0.008), shellMat);
  finder.position.set(-0.035, 0.897, 0.02);
  finder.castShadow = true;
  tripod.add(finder);
  const finderGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.016), lensMat);
  finderGlass.position.set(-0.035, 0.897, 0.039);
  tripod.add(finderGlass);

  const reflector = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.022, 20, 1, true), silverMat);
  reflector.position.set(0.058, 0.893, -0.01);
  reflector.castShadow = true;
  tripod.add(reflector);
  const flashBulb = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 10), flashBulbMat);
  flashBulb.position.set(0.058, 0.906, -0.01);
  tripod.add(flashBulb);

  const winder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 18), brassMat);
  winder.geometry.rotateZ(PI / 2);
  winder.position.set(0.106, 0.817, 0);
  tripod.add(winder);

  const flashLight = new THREE.PointLight('#FFF6E8', 0, 2.5, 2);
  flashLight.position.set(0.058, 0.95, 0.02);
  tripod.add(flashLight);

  // ------------------------------------------------------------ props
  const giftShell = new THREE.Group();
  giftShell.name = 'giftShell';
  const shellPinkMat = new THREE.MeshPhysicalMaterial({
    color: '#FFB3C6', roughness: 0.3, iridescence: 0.3, iridescenceIOR: 1.3,
    sheen: 0.4, sheenColor: new THREE.Color('#FFFFFF'), clearcoat: 0.5, side: THREE.DoubleSide,
  });
  const scallop = new THREE.Mesh(scallopGeometry(0.06, 9), shellPinkMat);
  scallop.castShadow = true;
  scallop.receiveShadow = true;
  giftShell.add(scallop);
  const satin = new THREE.MeshPhysicalMaterial({ color: '#FF7FA8', roughness: 0.35, sheen: 1, sheenColor: new THREE.Color('#FFD1E0'), sheenRoughness: 0.4 });
  const loopGeo = new THREE.TorusGeometry(0.011, 0.0035, 8, 18);
  for (const sx of [-1, 1]) {
    const loop = new THREE.Mesh(loopGeo, satin);
    loop.rotation.x = PI / 2;
    loop.scale.set(1, 1, 1.35);
    loop.position.set(sx * 0.012, 0.014, 0.004);
    loop.castShadow = true;
    giftShell.add(loop);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.0012, 0.03), satin);
    tail.position.set(sx * 0.008, 0.012, 0.024);
    tail.rotation.y = sx * 0.35;
    giftShell.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 10, 8), satin);
  knot.position.set(0, 0.016, 0.004);
  giftShell.add(knot);
  giftShell.visible = false;
  root.add(giftShell);

  const stick = new THREE.Group();
  stick.name = 'stick';
  const stickProfile = [[0.0, 0.0], [0.0095, 0.0], [0.0105, 0.01], [0.0112, 0.03], [0.0108, 0.06], [0.0095, 0.12],
    [0.0082, 0.22], [0.0074, 0.32], [0.0062, 0.4], [0.0045, 0.43], [0.0022, 0.445], [0.0, 0.455]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const driftMat = new THREE.MeshPhysicalMaterial({ color: '#E2CBA8', roughness: 0.72, sheen: 0.3, sheenColor: new THREE.Color('#FFF2DA') });
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(stickProfile, 14), driftMat);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  stick.add(shaft);
  const wrapMat = new THREE.MeshPhysicalMaterial({ color: '#B98B4F', roughness: 0.9 });
  for (const y of [0.014, 0.03, 0.046]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.0118, 0.0025, 6, 14), wrapMat);
    w.rotation.x = PI / 2;
    w.position.y = y;
    stick.add(w);
  }
  const driftKnot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), driftMat);
  driftKnot.position.set(0.0095, 0.2, 0);
  stick.add(driftKnot);
  stick.visible = false;
  root.add(stick);

  // ------------------------------------------------------------ lanterns
  const lanterns = new THREE.Group();
  lanterns.name = 'lanterns';
  root.add(lanterns);
  const LANTERN_SPECS = [
    { x: -3.5, z: 2.2, col: '#FFB3C7', tassel: '#E0505A' },   // 180 deg
    { x: -3.17, z: 3.68, col: '#B9F0D8', tassel: '#F2B84B' }, // 155 deg
    { x: -3.29, z: 1.0, col: '#FFF0A0', tassel: '#E0505A' },  // 200 deg
    { x: 3.29, z: 1.0, col: '#CDB8FF', tassel: '#F2B84B' },   // 340 deg
    { x: 3.5, z: 2.2, col: '#FFCBA4', tassel: '#E0505A' },    // 0 deg
    { x: 3.17, z: 3.68, col: '#A8DDFF', tassel: '#F2B84B' },  // 25 deg
  ];
  const LANTERN_Y = 1.36;
  const poleGeo = bambooGeometry();
  const poleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const crossGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.3, 10);
  crossGeo.rotateZ(PI / 2);
  const cordMat = new THREE.MeshStandardMaterial({ color: '#8B6B4A', roughness: 0.9 });
  const cordGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.086, 4);
  const lanternGeo = lanternGeometry();
  const capGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20);
  const tasselGeo = new THREE.CylinderGeometry(0.01, 0.006, 0.06, 8);
  const beadGeo = new THREE.SphereGeometry(0.013, 10, 8);
  const lanternMats = [];
  const lanternLights = [];
  for (const spec of LANTERN_SPECS) {
    const g = new THREE.Group();
    g.position.set(spec.x, 0, spec.z);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.castShadow = true;
    pole.receiveShadow = true;
    g.add(pole);
    const cross = new THREE.Mesh(crossGeo, poleMat);
    cross.position.y = POLE_H - 0.01;
    cross.castShadow = true;
    g.add(cross);
    const cord = new THREE.Mesh(cordGeo, cordMat);
    cord.position.y = POLE_H - 0.043;
    g.add(cord);

    const tex = paperTextures(spec.col);
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map, emissive: '#FFC46B', emissiveMap: tex.emissiveMap, emissiveIntensity: 0,
      roughness: 0.8, metalness: 0, side: THREE.DoubleSide,
    });
    lanternMats.push(mat);
    const paper = new THREE.Mesh(lanternGeo, mat);
    paper.position.y = LANTERN_Y;
    paper.castShadow = true;
    g.add(paper);
    for (const sy of [1, -1]) {
      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.y = LANTERN_Y + sy * 0.155;
      g.add(cap);
    }
    const tMat = new THREE.MeshStandardMaterial({ color: spec.tassel, roughness: 0.6 });
    const tassel = new THREE.Mesh(tasselGeo, tMat);
    tassel.position.y = LANTERN_Y - 0.19;
    g.add(tassel);
    const bead = new THREE.Mesh(beadGeo, tMat);
    bead.position.y = LANTERN_Y - 0.233;
    g.add(bead);

    lanterns.add(g);
    if (spec.x === -3.5 || spec.x === 3.5) {
      const L = new THREE.PointLight('#FFC46B', 0, 6, 2);
      L.position.set(spec.x, LANTERN_Y, spec.z);
      lanterns.add(L);
      lanternLights.push(L);
    }
  }

  // ------------------------------------------------------------ update
  const _tmp = new THREE.Vector3();

  return {
    update(t, s) {
      // --- bunting
      const bu = s.bunting || {};
      bunting.visible = bu.visible !== false;
      const raise = clamp01(bu.raise ?? 1);
      const lights = clamp01(bu.lights ?? 0);
      const flags = bu.flags || null;
      const wind = s.wind ?? 0.25;
      const gust = s.gust ?? 0;
      const windAmp = 0.45 + 1.1 * wind + 0.9 * gust;
      const eR = ease01(raise);

      updateRope(raise);
      ropeAt(0, raise, _tmp);
      knots[0].position.copy(_tmp);
      ropeAt(1, raise, _tmp);
      knots[1].position.copy(_tmp);

      for (let i = 0; i < N_FLAGS; i++) {
        const k = flags ? clamp01(flags[i] ?? 1) : 1;
        const mesh = flagMeshes[i];
        flagPose(i, k, raise, mesh.position, mesh.quaternion);
        const air = Math.min(1.3, Math.sin(PI * k) + k * eR);
        const u = flagUniforms[i];
        u.uTime.value = t;
        u.uAmp.value = windAmp * air;
        u.uW1.value = 5 + 3.5 * wind;
        u.uW2.value = 9 + 5 * wind;
      }

      for (let i = 0; i < N_BULBS; i++) {
        const sm = 0.5 * (FLAG_S[i] + FLAG_S[i + 1]);
        ropeAt(sm, raise, _tmp);
        const g = bulbs[i];
        g.position.set(_tmp.x, _tmp.y + 0.03 - 0.085 * raise, _tmp.z);
        g.userData.socket.visible = raise > 0.5;
      }
      bulbMat.emissiveIntensity = 4 * lights;

      // --- tripod camera
      const tp = s.tripod || {};
      tripod.visible = !!tp.visible;
      if (tripod.visible) {
        tripod.position.fromArray(tp.pos ?? [0, 0, 5.5]);
        tripod.rotation.set(0, tp.rotY ?? PI, 0);
        const blink = clamp01(tp.blink ?? 0);
        const flash = clamp01(tp.flash ?? 0);
        lampMat.emissiveIntensity = 6 * blink;
        flashBulbMat.emissiveIntensity = 4.5 * flash;
        flashLight.intensity = 1.4 * flash;
      }

      // --- props
      const gs = s.props?.giftShell ?? null;
      giftShell.visible = !!gs;
      if (gs) {
        giftShell.position.fromArray(gs.pos);
        giftShell.rotation.fromArray(gs.rot ?? [0, 0, 0]);
        giftShell.scale.setScalar(gs.scale ?? 1);
      }
      const st = s.props?.stick ?? null;
      stick.visible = !!st;
      if (st) {
        stick.position.fromArray(st.pos);
        stick.rotation.fromArray(st.rot ?? [0, 0, 0]);
        stick.scale.setScalar(st.scale ?? 1);
      }

      // --- lanterns
      const L = clamp01(s.lanterns ?? 0);
      lanterns.visible = (s.lanterns ?? 0) > 0; // only exist once the party is set up (s12+)
      for (const m of lanternMats) m.emissiveIntensity = 1.5 * L;
      for (const l of lanternLights) l.intensity = 3.5 * L;
    },
  };
}
