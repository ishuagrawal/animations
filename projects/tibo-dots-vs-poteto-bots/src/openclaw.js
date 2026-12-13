// OPENCLAW — "Molty", the OpenClaw mascot, as an easter-egg cameo in the crews' scale (refs/openclaw.png):
// a round red body (a diagonal paint gradient, light top-left → deep red bottom-right, a soft painted sheen),
// two thin curved antennae, two black eyes with cyan pupils set high, a big rounded claw on a stubby arm at each
// side at mid-height (mitten-shaped with a pincer notch), two short rectangular legs.
//
//   makeOpenClaw(seed = 1, opts) → { root, pose(p), H, halfW, depth, mats }
//     root   THREE.Group. Origin = on the ground under the body centre; faces +Z.
//     H      0.32 m to the top of the body (antennae rise ≈ 3 cm more) · body 0.27 wide × 0.245 deep,
//            claw to claw 0.37 m · halfW / depth = half extents for spacing
//     opts   { scale (1), color (body hex, default #e5423a family), tag (v5: a Temu-orange "FREE GIFT" sticker on its
//            belly — it came in Tibo's Temu parcel as the free gift) }
//   pose(p) — a pure function of p (random-access rendering); every field optional:
//     pos [x,y,z] ground point · yaw · pitch (+ = nod forward, about the base) · roll
//     lift (m above pos; the contact shadow stays on the ground) · squash (1 neutral, volume-preserving)
//     stretch (extra hop elongation) · lean (number = forward shear × H, or [side, forward])
//     look [x, y] −1..1 pupils slide (+x = toward +X, the viewer's right in a front view)
//     eye 'normal' | 'happy' (∩ arcs) | 'sad' (droopy lids, worried brows, pupils low) | 'wide' | 'closed' (◡ arcs)
//     blink 0..1 · clawL / clawR [raise, fwd, open] — raise lifts the arm sideways (rad), fwd swings it
//     forward (rad), open 0..1 opens the pincer notch. L = the claw on +X (its left), R = on −X.
//     wave 0..1 — the right claw rises and waves by itself (driven by t), the body sways with it
//     wobble (1) antenna wobble amount (always moving with t) · grey 0..1 usage-limit grey-out
//     t seconds (defaults to the film clock) · shadow 0..1 contact shadow
import * as THREE from 'three';
import { Ink, LIGHT } from './ink.js';
import { clamp, lerp, TAU, rboxGeo, canvasTex } from './kit.js';

// body: a superellipsoid of revolution, flattened a touch front-to-back (measured off the reference)
const A = 0.145, B = 0.136, KZ = 0.9, YC = 0.175, PE = 2.2;
const C_LIGHT = 0xec4a42, C_MID = 0xdb3d37, C_DARK = 0x9a1e1e;
const EYE = 0x050810, PUPIL = 0x00e5cc;
const sgn = (x) => (x < 0 ? -1 : 1);

// front surface point + outward normal at (x, y)
function surf(x, y, out = new THREE.Vector3(), nOut = new THREE.Vector3()) {
  const vy = Math.min(Math.abs(y - YC) / A, 0.9999);
  const rho = B * Math.pow(1 - Math.pow(vy, PE), 1 / PE);
  const z = KZ * Math.sqrt(Math.max(rho * rho - x * x, 1e-8));
  out.set(x, y, z);
  const r = Math.max(rho, 1e-6);
  const kx = Math.pow(r / B, PE - 1) / B / r;
  nOut.set(kx * x, (Math.pow(vy, PE - 1) / A) * sgn(y - YC), (kx * z) / (KZ * KZ)).normalize();
  return out;
}
// a frame on the surface: local +Z = normal, +X = up × N (toward +X / the viewer's right), +Y up-ish
function surfFrame(x, y, push = 0) {
  const P = new THREE.Vector3(), N = new THREE.Vector3();
  surf(x, y, P, N);
  const X = new THREE.Vector3(0, 1, 0).cross(N).normalize(), Y = new THREE.Vector3().crossVectors(N, X);
  const m = new THREE.Matrix4().makeBasis(X, Y, N).setPosition(P.addScaledVector(N, push));
  return m;
}
// gradient colour: light top-left (viewer's left = −X), deep red bottom-right
function gradCol(x, y, z, out) {
  const k = ((y - YC) / A) * 0.8 - (x / B) * 0.38 + (z / (B * KZ)) * 0.12;
  const t = clamp(0.5 + 0.5 * (k / 1.1));
  const c0 = new THREE.Color(C_DARK), c1 = new THREE.Color(C_MID), c2 = new THREE.Color(C_LIGHT);
  return t < 0.42 ? out.copy(c0).lerp(c1, Math.pow(t / 0.42, 0.8)) : out.copy(c1).lerp(c2, (t - 0.42) / 0.58);
}
function paintVerts(geo, f) {
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), c); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
function solid(geo, mat, parent, line, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = true; m.userData.line = line;
  if (parent) parent.add(m);
  return m;
}
// a round-capped tube along an arc of points (∩ / ◡ eyes)
function capArc(pts, r) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 24, r, 10, false);
  const parts = [tube];
  for (const k of [0, 1]) {
    const s = new THREE.SphereGeometry(r, 12, 8);
    const p = curve.getPoint(k); s.translate(p.x, p.y, p.z); parts.push(s);
  }
  return merge(parts);
}
function merge(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3);
    for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov;
    ov += g.attributes.position.count; oi += g.index.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
// contact shadow (same look as the crews')
const SHADOW_FS = /* glsl */ `
uniform float uA; varying vec2 vUv;
void main() { vec2 p = (vUv - 0.5) * 2.0; float r = length(p); float a = (1.0 - smoothstep(0.35, 1.0, r)) * (0.55 + 0.45 * (1.0 - smoothstep(0.0, 0.6, r))); gl_FragColor = vec4(0.06, 0.07, 0.03, a * uA); }`;
const SHADOW_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function contactShadow() {
  const mat = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0.4 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SHADOW_FS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = new THREE.Mesh(SHADOW_GEO, mat);
  m.layers.set(1); m.renderOrder = 1; m.userData.line = 0; m.castShadow = false; m.receiveShadow = false;
  return m;
}

// ============================================================================ the claw
// local frame (the +X claw): origin = claw centre, +X outward, +Y up, +Z forward. A plump palm with the lower
// jaw, and an upper pincer lobe hinged on its inner top edge; the notch between them opens with `open`.
function buildClaw(mat) {
  const g = new THREE.Group();
  const palmG = new THREE.SphereGeometry(1, 48, 32);
  {
    const p = palmG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // mitten: fuller toward the outer bottom, the top flattened where the pincer sits, a slight lower lip
      const s = 1 + 0.12 * Math.max(0, x) * (y < 0.2 ? 1 : 0.4) - 0.1 * Math.max(0, y - 0.35);
      x *= 0.036 * s; y *= 0.031 * (y > 0 ? 0.92 : 1.05); z *= 0.027;
      p.setXYZ(i, x, y - 0.004, z);
    }
    palmG.computeVertexNormals();
  }
  paintVerts(palmG, (x, y, z, c) => gradCol(x * 0.6 + 0.04, YC + y * 2.2 - 0.01, z, c));
  const palm = solid(palmG, mat, g, 0.0075);
  // the pincer lobe, hinged at the inner top
  const hinge = new THREE.Group(); hinge.position.set(-0.017, 0.017, 0.002); g.add(hinge);
  const lobeG = new THREE.SphereGeometry(1, 40, 24);
  {
    const p = lobeG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const taper = 1 - 0.28 * Math.max(0, x);          // thinner toward the tip (outer end)
      p.setXYZ(i, x * 0.027, y * 0.0165 * taper, z * 0.021 * taper);
    }
    lobeG.computeVertexNormals();
    lobeG.translate(0.022, 0.004, 0);
  }
  paintVerts(lobeG, (x, y, z, c) => gradCol(-0.03 + x * 0.6, YC + 0.06 + y * 2, z, c));
  const lobe = solid(lobeG, mat, hinge, 0.006);
  g.userData.hinge = hinge;
  return g;
}

// ============================================================================ the mascot
export function makeOpenClaw(seed = 1, opts = {}) {
  const S = opts.scale ?? 1;
  const mats = [];
  const ink = (col, o = {}) => { const m = Ink(col, { objSpace: true, ...o }); mats.push(m); return m; };
  const root = new THREE.Group(); root.name = 'openclaw';
  const liftG = new THREE.Group(); root.add(liftG);
  const scaleG = new THREE.Group(); scaleG.scale.setScalar(S); liftG.add(scaleG);
  const tilt = new THREE.Group(); scaleG.add(tilt);
  const deform = new THREE.Group(); deform.matrixAutoUpdate = false; tilt.add(deform);

  const shadeTint = 0xd2a6c0;
  const bodyM = ink(0xffffff, { vertexColors: true, tex: 'paint', texAmt: 0.1, texScale: 30, hi: 0.1, rim: 0.1, shade: shadeTint, rag: 0.18 });
  const legM = ink(0xa52424, { tex: 'paint', texAmt: 0.06, texScale: 26, hi: 0.08, shade: shadeTint });
  const eyeM = ink(EYE, { hi: 0.3, shadeAmt: 0.4 });
  const pupilM = ink(PUPIL, { hi: 0.35, selfLit: 0.32, shadeAmt: 0.45 });
  const antM = ink(0xff4d4d, { hi: 0.2, selfLit: 0.1, shade: 0xe8c0c8 });

  // ---- body
  const prof = [];
  const NP = 72;
  for (let i = 0; i <= NP; i++) {
    const th = -Math.PI / 2 + (i / NP) * Math.PI;
    const c = Math.cos(th), s = Math.sin(th);
    prof.push(new THREE.Vector2(Math.max(B * Math.pow(Math.abs(c), 2 / PE), 1e-4), YC + A * sgn(s) * Math.pow(Math.abs(s), 2 / PE)));
  }
  const bodyG = new THREE.LatheGeometry(prof, 96);
  bodyG.scale(1, 1, KZ);
  bodyG.computeVertexNormals();
  paintVerts(bodyG, gradCol);
  const body = solid(bodyG, bodyM, deform, 0.0095);
  body.receiveShadow = false;      // self-shadow acne at the underside; the painted terminator does the shading

  // ---- v5: the Temu "FREE GIFT" sticker, slapped a little crooked on its belly (a decal wrapped onto the body)
  if (opts.tag) {
    const tagTex = canvasTex(512, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const r = 46;
      g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r + 6); g.fill();          // the white die-cut edge
      g.fillStyle = '#fb7701'; g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, r); g.fill();              // Temu orange
      // a little gift box icon
      g.fillStyle = '#ffffff';
      g.fillRect(52, 100, 84, 74); g.fillRect(44, 82, 100, 24);
      g.fillStyle = '#fb7701'; g.fillRect(88, 82, 12, 92);
      g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.lineCap = 'round';
      g.beginPath(); g.moveTo(94, 80); g.quadraticCurveTo(66, 44, 62, 74); g.stroke();
      g.beginPath(); g.moveTo(94, 80); g.quadraticCurveTo(122, 44, 126, 74); g.stroke();
      g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
      g.font = '900 76px "Helvetica Neue", Arial, sans-serif'; g.fillText('FREE', 168, 96);
      g.font = '900 76px "Helvetica Neue", Arial, sans-serif'; g.fillText('GIFT', 168, 170);
    });
    const tagM = ink(0xffffff, { map: tagTex, hi: 0.1, selfLit: 0.18, shadeAmt: 0.5 });
    tagM.alphaTest = 0.5;
    const NU = 16, NV = 8, TW = 0.13, TH = 0.065, TX = 0.012, TY = 0.118, ROT = -0.12;
    const pos = [], uv = [], idx = [];
    const P = new THREE.Vector3(), N = new THREE.Vector3();
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = i / NU, v = j / NV;
      const lx = (u - 0.5) * TW, ly = (v - 0.5) * TH;
      const x = TX + lx * Math.cos(ROT) - ly * Math.sin(ROT), y = TY + lx * Math.sin(ROT) + ly * Math.cos(ROT);
      surf(x, y, P, N); P.addScaledVector(N, 0.0016);
      pos.push(P.x, P.y, P.z); uv.push(u, v);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    tg.setIndex(idx); tg.computeVertexNormals();
    const tag = solid(tg, tagM, deform, 0.0, false);
    tag.receiveShadow = false;
    tag.layers.set(2);   // no ink outline round the sticker's quad (depth only)
  }

  // ---- legs: two short rounded stubs
  for (const sx of [-1, 1]) {
    const l = solid(rboxGeo(0.033, 0.06, 0.031, 0.009, 4), legM, deform, 0.006);
    l.position.set(sx * 0.033, 0.03, 0.006);
  }

  // ---- eyes (on the body surface, high)
  const EX = 0.049, EYY = 0.241, RE = 0.0186, RP = 0.0085;
  const eyes = [];
  const sph = new THREE.SphereGeometry(1, 36, 18);
  const halfSph = new THREE.SphereGeometry(1, 36, 12, 0, TAU, 0, Math.PI / 2);
  for (const sx of [-1, 1]) {
    const fr = new THREE.Group();
    fr.matrixAutoUpdate = false; fr.matrix.copy(surfFrame(sx * EX, EYY, 0)); deform.add(fr);
    const open = new THREE.Group(); fr.add(open);
    const disc = solid(sph, eyeM, open, 0.003, false); disc.scale.set(RE, RE, RE * 0.28); disc.position.z = -0.0012;
    const pupil = solid(sph, pupilM, open, 0.0, false); pupil.scale.set(RP, RP, RP * 0.3); pupil.position.z = RE * 0.22;
    // lids (body colour) for sad / blink
    const lidCol = gradCol(sx * EX, EYY + 0.01, 0.1, new THREE.Color());
    const lidM = ink(0xffffff, { hi: 0.17, rim: 0.12, shade: shadeTint });
    lidM.color.copy(lidCol);
    const lidPiv = new THREE.Group(); fr.add(lidPiv);
    const lid = solid(halfSph, lidM, lidPiv, 0, false); lid.scale.set(RE * 1.22, RE * 1.3, RE * 0.2); lid.position.z = 0.0014;
    // ∩ happy and ◡ closed strokes
    const curv = (x) => 0.0022 - (x * x) / (2 * 0.14);
    const happy = solid(capArc([-0.017, -0.005, 0.0, 0.0, 0.01, 0.0, 0.017, -0.005].reduce((a, v, i, arr) => (i % 2 ? a : [...a, new THREE.Vector3(arr[i], arr[i + 1], curv(arr[i]))]), []), 0.0052), eyeM, fr, 0.003, false);
    const closed = solid(capArc([-0.017, 0.004, 0.0, 0.0, -0.005, 0.0, 0.017, 0.004].reduce((a, v, i, arr) => (i % 2 ? a : [...a, new THREE.Vector3(arr[i], arr[i + 1], curv(arr[i]))]), []), 0.004), eyeM, fr, 0.003, false);
    // worried brows (sad only): short ink strokes, inner ends raised
    const brow = solid(capArc([new THREE.Vector3(-0.012, -0.001, curv(0.012) + 0.001), new THREE.Vector3(0, 0.0015, 0.0032), new THREE.Vector3(0.012, -0.001, curv(0.012) + 0.001)], 0.0026), eyeM, fr, 0.002, false);
    brow.position.set(-sx * 0.002, RE * 1.62, 0.0006); brow.rotation.z = -sx * 0.42;
    eyes.push({ sx, fr, open, disc, pupil, lidPiv, lid, happy, closed, brow });
  }

  // ---- arms + claws (L = +X, R = −X mirrored)
  const arms = [];
  for (const sx of [1, -1]) {
    const mir = new THREE.Group(); mir.scale.x = sx; deform.add(mir);
    const sh = new THREE.Group(); sh.position.set(0.116, 0.176, 0.01); sh.rotation.order = 'ZYX'; mir.add(sh);
    const armG = new THREE.CapsuleGeometry(0.0145, 0.03, 8, 20); armG.rotateZ(Math.PI / 2); armG.translate(0.012, 0, 0);
    paintVerts(armG, (x, y, z, c) => gradCol(0.11, YC - 0.01 + y, z, c));
    solid(armG, bodyM, sh, 0.006);
    const claw = buildClaw(bodyM); claw.position.set(0.046, 0.0, 0.0); claw.scale.setScalar(1.2); sh.add(claw);
    arms.push({ sx, sh, claw });
  }

  // ---- antennae: CPU-bent tapered tubes (wobble with t)
  const NS = 22, RS = 10;
  const ants = [];
  for (const sx of [-1, 1]) {
    const pos = new Float32Array((NS + 1) * (RS + 1) * 3), nor = new Float32Array((NS + 1) * (RS + 1) * 3), idx = [];
    for (let i = 0; i < NS; i++) for (let j = 0; j < RS; j++) { const a = i * (RS + 1) + j, b = a + RS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(idx);
    const m = solid(g, antM, deform, 0.0018); m.frustumCulled = false;
    const tip = solid(new THREE.SphereGeometry(0.0037, 16, 10), antM, deform, 0.0018);
    const bp = new THREE.Vector3(), bn = new THREE.Vector3();
    surf(sx * 0.046, YC + A * 0.94, bp, bn);
    // walk up to the actual surface at that x (top region): solve y on the silhouette at z ≈ 0.01
    const yTop = YC + A * Math.pow(1 - Math.pow(0.046 / B, PE), 1 / PE);
    bp.set(sx * 0.046, yTop - 0.005, 0.008);
    ants.push({ sx, g, m, tip, base: bp });
  }
  const _c = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const cl = [];
  for (let i = 0; i <= NS; i++) cl.push(new THREE.Vector3());
  function layAntenna(a, w, sway) {
    // centre line in the (out, up) plane, bending more toward the tip
    for (let i = 0; i <= NS; i++) {
      const u = i / NS;
      let out = 0.054 * Math.pow(u, 0.88);
      let up = 0.035 * Math.sin(Math.min(u / 0.6, 1) * Math.PI / 2) - 0.016 * Math.pow(Math.max(0, (u - 0.62) / 0.38), 2);
      const th = w * Math.pow(u, 1.5);
      const co = Math.cos(th), si = Math.sin(th);
      const o2 = out * co - up * si, u2 = out * si + up * co;
      cl[i].set(a.base.x + a.sx * o2, a.base.y + u2, a.base.z - 0.006 * u + sway * u * u);
    }
    const pos = a.g.attributes.position, nor = a.g.attributes.normal;
    for (let i = 0; i <= NS; i++) {
      const u = i / NS;
      _t.subVectors(cl[Math.min(i + 1, NS)], cl[Math.max(i - 1, 0)]).normalize();
      _n.crossVectors(_t, Z).normalize(); _b.crossVectors(_t, _n);
      const r = lerp(0.0047, 0.0037, u);
      for (let j = 0; j <= RS; j++) {
        const ph = (j / RS) * TAU, c = Math.cos(ph), s = Math.sin(ph);
        const nx = _n.x * c + _b.x * s, ny = _n.y * c + _b.y * s, nz = _n.z * c + _b.z * s;
        const k = (i * (RS + 1) + j);
        pos.setXYZ(k, cl[i].x + nx * r, cl[i].y + ny * r, cl[i].z + nz * r);
        nor.setXYZ(k, nx, ny, nz);
      }
    }
    pos.needsUpdate = true; nor.needsUpdate = true;
    a.g.computeBoundingSphere();
    a.tip.position.copy(cl[NS]);
  }

  const shadow = contactShadow();
  root.add(shadow);
  const H = 0.32 * S, halfW = 0.185 * S, depth = 0.125 * S;

  const outBack = (t) => { t = clamp(t); const c = 1.7, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
  function pose(p = {}) {
    const t = p.t ?? LIGHT.uTime.value;
    const pos = p.pos ?? [0, 0, 0];
    root.position.set(pos[0], pos[1], pos[2]);
    root.rotation.set(0, p.yaw ?? 0, 0);
    const lift = Math.max(0, p.lift ?? 0);
    liftG.position.set(0, lift, 0);
    const wave = clamp(p.wave ?? 0);
    const wph = t * TAU * 1.7 + seed;
    tilt.rotation.set(p.pitch ?? 0, 0, (p.roll ?? 0) + wave * 0.035 * Math.sin(wph), 'YXZ');
    const sy = clamp((p.squash ?? 1) * (1 + (p.stretch ?? 0)), 0.3, 2.5), sxz = 1 / Math.sqrt(sy);
    const ln = p.lean ?? 0, lx = Array.isArray(ln) ? ln[0] : 0, lz = Array.isArray(ln) ? ln[1] : ln;
    deform.matrix.set(sxz, lx * sy, 0, 0, 0, sy, 0, 0, 0, lz * sy, sxz, 0, 0, 0, 0, 1);
    deform.matrixWorldNeedsUpdate = true;

    // eyes
    const eye = p.eye ?? 'normal', blink = clamp(p.blink ?? 0);
    const look = p.look ?? (eye === 'sad' ? [-0.15, -1] : [0, 0]);
    const strokes = eye === 'happy' ? 'happy' : (eye === 'closed' || blink > 0.6) ? 'closed' : null;
    for (const e of eyes) {
      e.happy.visible = strokes === 'happy';
      e.closed.visible = strokes === 'closed';
      e.open.visible = !strokes;
      const wide = eye === 'wide' ? 1 : 0;
      e.open.scale.set(1 + 0.16 * wide, (1 + 0.16 * wide) * Math.max(0.12, 1 - blink * 1.1), 1);
      const ps = 1 - 0.3 * wide;
      e.pupil.scale.set(RP * ps, RP * ps, RP * 0.3);
      const lxk = clamp(look[0], -1, 1), lyk = clamp(look[1], -1, 1);
      e.pupil.position.set(0.0038 + lxk * 0.0068, 0.003 + lyk * 0.0064, RE * 0.22);
      // lids: sad droops the outer corners; otherwise parked above the eye
      const sad = eye === 'sad' && !strokes ? 1 : 0;
      e.lid.visible = sad > 0;
      e.brow.visible = eye === 'sad';
      e.lidPiv.position.set(e.sx * RE * 0.15, RE * 0.5, 0);
      e.lidPiv.rotation.z = e.sx * -0.45;
    }

    // claws
    const cL = p.clawL ?? [0, 0, 0], cR = p.clawR ?? [0, 0, 0];
    for (const a of arms) {
      const c = a.sx > 0 ? cL : cR;
      let raise = c[0] ?? 0, fwd = c[1] ?? 0, open = c[2] ?? 0;
      if (a.sx < 0 && wave > 0) {
        raise = lerp(raise, 1.2, wave) + wave * 0.32 * Math.sin(wph);
        fwd = lerp(fwd, 0.5, wave);
        open = lerp(open, 0.45 + 0.4 * Math.sin(wph * 2 + 1), wave);
      }
      a.sh.rotation.set(0, -fwd - 0.08, raise - 0.1, 'ZYX');
      a.claw.position.x = 0.046 + 0.012 * clamp(raise / 1.2, 0, 1.3);
      a.claw.rotation.set(0, 0.15, -raise * 0.45 + 0.08);
      a.claw.userData.hinge.rotation.z = 0.3 + clamp(open) * 0.75;
    }

    // antennae
    const wob = p.wobble ?? 1;
    for (const a of ants) {
      const ph = seed * 1.7 + (a.sx > 0 ? 0 : 2.1);
      const w = wob * (0.12 * Math.sin(t * 5.3 + ph) + 0.05 * Math.sin(t * 11.7 + ph * 2)) - 0.25 * (sy - 1) + wave * 0.08 * Math.sin(wph + ph);
      const sway = wob * 0.006 * Math.sin(t * 3.7 + ph);
      layAntenna(a, a.sx > 0 ? -w : w, sway);
    }

    // grey-out
    const gr = clamp(p.grey ?? 0);
    for (const m of mats) m.userData.u.uGrey.value = gr;

    // contact shadow
    const shv = clamp(p.shadow ?? 1) * Math.exp(-lift / (0.22 * S));
    shadow.visible = shv > 0.01;
    if (shadow.visible) {
      const k = sxz * (1 + (lift / S) * 0.6);
      shadow.scale.set(0.16 * 2.3 * S * k, 1, depth * 2.0 * k);
      shadow.position.set(0, 0.003, 0);
      shadow.material.uniforms.uA.value = 0.42 * shv;
    }
    return api;
  }
  const api = { root, pose, H, halfW, depth, mats, kind: 'openclaw', family: 'cameo' };
  pose({});
  return api;
}
