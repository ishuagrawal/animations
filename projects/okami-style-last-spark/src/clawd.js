// Clawd v2 — Anthropic's pixel-crab mascot, built 1:1 from the 12 × 8 sprite (refs/clawd_ref.png):
//   ..########..   body 8 × 6 px (sprite cols 2–9, rows 0–5)
//   ..#o####o#..   1 × 1 px black eyes on row 1 at body cols 1 and 6
//   ############   arms 2 × 2 px on rows 2–3 (sprite cols 0–1 and 10–11)
//   ############
//   ..########..
//   ..########..
//   ..#.#..#.#..   four 1 × 2 px legs at body cols 0, 2, 5, 7
//   ..#.#..#.#..
// Clay #D97757. Every sprite pixel is a real block: one softly bevelled cube of P metres (default 3.5 →
// the body is 28 m wide, 21 m tall, 17.5 m deep, the whole crab 28 m tall). Body 8×6×5 blocks (interior
// included, so the break-up reveals more blocks), arms 2×2×2 cubes (flush with the front face; shoulder pivot
// at the body side, mid-height, 1.5 px forward), legs 1×2×3. 280 blocks in all.
// Each block is hand-painted: per-block tint drift, brush mottling, the game's dot stipple,
// hairline cracks, and a painted groove on the seams between blocks (no ink on seams).
//
// INK: the colour blocks live on layer 1 (no lines); an invisible "proxy" cube per block (layer 0,
// colorWrite off) feeds the post pass depth + normals, so ink is drawn on the outer silhouette and the
// big box folds only — exactly like a single hull — and still follows every chunk once it breaks off.
//
// Root sits between the feet (the bottom of the legs), facing local +Z. Film placement (film.js CL):
//   makeClawd(3.5) risen at pos [5, 26, 140], yaw π (faces −Z toward the summit): feet in the cloud sea,
//   body y 33–54, eyes y 48.75 at x −3.75 / 13.75, front face z 131.25. Gripping the lip: pos
//   [5, 17.4, 126.6] with cL = cR = [0.5, 1.75, 0.08] puts both claw tips on the plateau at z ≈ 113–116,
//   y ≈ 38.4 (x ≈ −12.8…−4.2 and 14.2…22.8); the face is then 1.4 m behind the lip. The arms are 2 px at
//   mid-height, so a claw can never reach more than ~3.5 m in front of the face or above the head's top.
//
// API  const C = makeClawd(P = 3.5, { color, seed })
//   C.root (Group) · C.hip · C.body (InstancedMesh of the body blocks) · C.eyes · C.arms · C.legs · C.P
//   C.gripL / C.gripR — Object3D at each claw tip between the jaws (unchanged contract)
//   C.pose(p) — p (all optional):
//     pos [x,y,z] · yaw · pitch · roll · sy (squash, volume kept) · crouch 0..1 · legs (walk phase, 0 = still)
//     cL / cR: [raise, fwd, open]  — raise lifts the arm sideways (rad), fwd swings it to the front (rad),
//               open 0..1 hinges the upper row of arm blocks up (the pincer jaw). Grip a ledge with
//               fwd ≈ 1.5, raise ≈ −0.45, open ≈ 0.15.
//     eye: 'normal' | 'wide' | 'happy' | 'squeeze' | 'closed' | 'sad' | 'menace'
//          (every eye is a 4 × 4 grid of black sub-pixels, so all expressions are pixel-stepped;
//          'menace' = half-height bars with the inner corner stepped down — a sinister glare)
//     blink 0..1 — pixel-stepped: whole sub-pixel rows drop out from the top (4 → 3 → 2 → 1 row)
//     look [x, y] — eyes slide within the face, quantised to 1/8 px
//     grey 0..1 + greyFrom [x,y,z] (world) — the death grey-out spreading over the blocks from the hit
//          point as an ink-wash front (grey = 1 covers everything)
//     crack 0..1 — gold light opening along the pixel grid: seams glow, blocks drift apart (gaps show
//          the glowing inner faces), slight loosening jitter. Spreads from greyFrom like the grey.
//     rim 0..1 — hot orange-white back-light rim on bevels facing the sun (directional light #0) and on
//          the silhouette edges; set rimCol [r,g,b] to retint (default hot orange-white, blooms)
//     glint 0..1 — a cold glint flashing on the eye bevels + a four-point star at the outer corner
//     seam 0..1 — painted groove strength (default 0.32)
//     dark 0..1 — backlit silhouette: the side away from the sun (and every seam) sinks to a dark wine
//     hold null | 'L' | 'R' — 'R' moves gripL onto the right claw too (so the gripL/gripR midpoint, which
//          dress.js uses for the Spark, sits IN that claw); 'L' likewise
//     shatterUp 0..1 — 0: the chunks fall (gravity); 1: they float up (after a splash into the clouds)
//     shatterMode 'burst' + shatterToward [x,y,z] (world) — a fountain: chunks launch up out of the sea and
//          over toward the target; the petals keep that momentum, drift on toward it and flutter down,
//          settling on the summit (groundY, default 38.05; seaY 26 beyond the lip) — they rain over it
//     shatterSec — physics seconds per unit of u (default 6; set it to the real duration of the dissolve)
//     greyPlane [nx,ny,nz] + greyR — the grey/crack fronts spread from the PLANE through greyFrom with this
//          normal (e.g. from the reset ring's belt up and down the body) instead of from a point
//   C.belt() — { c, n, r }: world centre / axis / radius of a belt round its waist (row 4) for the reset ring
//     shatter 0..1 — the dissolve (same as calling C.shatter(u) after pose)
//   C.shatter(u) — pure function of u (and the build seed): chunks of glued blocks detach from the
//     edges inward (eye blocks last), fall, each cube splits 1 → 4 → 16 smaller cubes with gold-white
//     emissive edges, and the smallest flip into ink-edged sakura petals (#F4B6C2) that spiral upward
//     and shrink away; nothing is left at u = 1. Fragments fly in the root's space, so keep the root
//     still (freeze the pose) while shattering. Call after pose() (pose calls it with p.shatter).
//   C.spillPoints(out?) — world anchors for cloud waterfalls: [{ p:[x,y,z], dir:[dx,dz], w }] at the
//     body's top front/back corners and the arm tops (for curse.js spillAnchors).
//   C.eyeWorld(i) — world position of eye i (0 = its left/−x eye).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Ink } from './ink.js';
import { clamp, lerp, smooth, rng } from './kit.js';

const V3 = THREE.Vector3;
const CLAY = 0xd97757;
const GAP = 0.055;                                       // crack expansion: gap = GAP × P between neighbours
const TD_MAX = 0.42, D0 = 0.15, D1 = 0.1, D2 = 0.08;     // shatter schedule (units of u)
const SEC = 6;                                           // physics seconds per unit of u (slow motion)

// ───────────────────────── shader patches (on top of Ink) ─────────────────────────
const BLK_VS = `attribute vec4 aB;\nattribute vec3 aEp;\nattribute vec3 aEn;\nvarying vec4 vB;\nvarying vec3 vEp;\nvarying vec3 vEn;\nvarying vec3 vON;\n`;
const BLK_FS = `
varying vec4 vB; varying vec3 vEp; varying vec3 vEn; varying vec3 vON;
uniform float uCSize, uCGW, uCSeamK, uCDots, uCAllExt, uCEdge;
uniform float uCGrey, uCGreyR, uCCrack, uCRim, uCGlow, uCDark;
uniform vec3 uCGreyFrom, uCRimCol, uCGold, uCDarkCol, uCGreyN;
uniform float uCGreyPlane;
`;
const BLK_FN = /* glsl */ `
float cSegD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float cHash(float n) { return fract(sin(n) * 43758.5453); }
// a painted crack: a tapering jagged stroke running in from one edge of the face (about half the faces)
float cCrack(vec2 p, float sd, float w) {
  if (cHash(sd * 91.7) < 0.5) return 0.0;
  float side = floor(cHash(sd * 13.1) * 4.0);
  float t0 = (cHash(sd * 7.3) - 0.5) * 0.8;
  vec2 a = side < 1.0 ? vec2(-0.5, t0) : side < 2.0 ? vec2(0.5, t0) : side < 3.0 ? vec2(t0, -0.5) : vec2(t0, 0.5);
  vec2 dir = normalize(-a + (vec2(cHash(sd * 3.7), cHash(sd * 5.9)) - 0.5) * 0.9);
  float len = 0.1 + 0.09 * cHash(sd * 2.3);
  float d = 1e3;
  vec2 br = a;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 jit = (vec2(cHash(sd * (fi + 1.0) * 17.1), cHash(sd * (fi + 1.0) * 29.3)) - 0.5) * 1.1;
    vec2 b = a + normalize(dir + jit) * len;
    d = min(d, cSegD(p, a, b) / (1.0 - fi * 0.17));
    if (i == 1) br = b;
    a = b; len *= 0.85;
  }
  // one short branch
  vec2 bd = normalize(vec2(-dir.y, dir.x) * (cHash(sd * 4.4) < 0.5 ? 1.0 : -1.0) + dir * 0.4);
  d = min(d, cSegD(p, br, br + bd * 0.09) / 0.55);
  return smoothstep(w, w * 0.25, d);
}
`;
const BLK_PAINT = /* glsl */ `
  vec3 cbo = vOPos / (0.5 * uCSize);
  vec3 cab = abs(cbo);
  vec3 can = abs(vON);
  vec3 cfm = step(max(can.yzx, can.zxy), can);                       // one-hot: which face we are on
  vec3 cext = max(mix(vEn, vEp, step(0.0, cbo)), vec3(uCAllExt));    // 1 = that side is open air
  vec3 cprox = smoothstep(vec3(1.0 - uCGW), vec3(1.0), cab) * (1.0 - cfm);
  vec3 cproxN = smoothstep(vec3(1.0 - uCGW * 0.4), vec3(1.0), cab) * (1.0 - cfm);
  vec3 cs3 = cprox * (1.0 - cext), ce3 = cprox * cext, cn3 = cproxN * (1.0 - cext);
  float cSeam = max(cs3.x, max(cs3.y, cs3.z));
  float cSeamN = max(cn3.x, max(cn3.y, cn3.z));
  float cExtE = max(ce3.x, max(ce3.y, ce3.z));
  float cFaceInt = dot(cfm, 1.0 - cext);
  vec3 cq = vOPos / uCSize;
  vec2 cuv = cfm.x > 0.5 ? cq.yz : (cfm.y > 0.5 ? cq.xz : cq.xy);
  float cFaceId = vB.w + dot(cfm * sign(cbo), vec3(1.31, 2.17, 3.73));
  float cCr = cCrack(cuv, cFaceId, 0.011);
  {
    float sd = vB.w;
    vec3 q = cq;
    float h1 = fract(sin(sd * 12.9898 + 1.7) * 43758.5453), h2 = fract(sin(sd * 78.233 + 4.1) * 24634.6345), h3 = fract(sin(sd * 39.425 + 2.3) * 13579.1357);
    vec3 c = diffuseColor.rgb;
    c *= 0.92 + 0.16 * h1;                                           // each block mixed separately
    c = mix(c, c * vec3(1.05, 0.84, 0.78), h2 * 0.5);                // some redder
    c = mix(c, c * vec3(1.03, 1.08, 1.0), h3 * 0.4);                 // some more orange
    // brush strokes: long mottled streaks along one in-face axis per block
    vec3 sa = mix(vec3(9.0, 1.4, 1.4), vec3(1.4, 9.0, 1.4), step(0.5, h3));
    float st = iFbm(q * sa + sd * 5.0);
    c *= 0.91 + 0.18 * st;
    c *= 0.95 + 0.1 * iFbm(q * 3.0 + sd * 7.0);
    // the game's dot stipple
    vec3 sq = q * 8.0 + sd * 1.37;
    vec3 cell = floor(sq);
    vec3 f = fract(sq) - 0.5;
    float hh = iHash(cell + sd);
    f += (vec3(iHash(cell + 3.1), iHash(cell + 7.7), iHash(cell + 1.3)) - 0.5) * 0.45;
    float dotm = smoothstep(0.12, 0.075, length(f * (1.0 - cfm))) * step(0.8, hh);
    c = mix(c, c * 0.52, dotm * uCDots);
    // painted cracks and chipped corners
    c = mix(c, c * 0.38, cCr * uCDots);
    float corner = min(min(cprox.x + cprox.y, cprox.y + cprox.z), cprox.x + cprox.z);
    float chip = smoothstep(0.9, 1.5, corner + (iNoise(q * 11.0 + sd) - 0.5) * 1.2);
    c *= 1.0 - 0.28 * chip;
    // the painted groove between blocks + a lighter lip just inside it
    vec3 lp3 = (smoothstep(vec3(1.0 - 2.6 * uCGW), vec3(1.0 - uCGW), cab) - smoothstep(vec3(1.0 - uCGW), vec3(1.0 - 0.4 * uCGW), cab)) * (1.0 - cfm) * (1.0 - cext);
    float lip = max(lp3.x, max(lp3.y, lp3.z));
    float gn = 0.75 + 0.5 * iNoise(q * 14.0 + sd);
    c *= 1.0 - uCSeamK * cSeam * 0.62 * gn;
    c *= 1.0 + uCSeamK * lip * 0.1;
    diffuseColor.rgb = c;
  }
`;
const BLK_POST = /* glsl */ `
  {
    vec3 col = outgoingLight;
    vec3 Nv = normalize(normal);
    vec3 Vv = normalize(vViewPosition);
    #if NUM_DIR_LIGHTS > 0
      vec3 Ld = directionalLights[0].direction;
    #else
      vec3 Ld = vec3(0.0, 1.0, 0.0);
    #endif
    float nl = dot(Nv, Ld);
    // backlit: the side away from the light sinks toward a dark wine silhouette
    col *= mix(vec3(1.0), uCDarkCol, uCDark * max(smoothstep(0.2, -0.3, nl), cSeam * 0.9));
    // death grey-out: an ink-wash front running out from the hit point
    float gd = mix(distance(vWPos, uCGreyFrom), abs(dot(vWPos - uCGreyFrom, uCGreyN)), uCGreyPlane);
    float gn = iFbm(vWPos * 0.3) - 0.5;
    float gw = 0.14 * uCGreyR + 1.5;
    float front = uCGrey * (uCGreyR + gw);
    float gdd = gd + gn * gw * 1.3;
    float gk = (1.0 - smoothstep(front - gw, front, gdd)) * step(0.001, uCGrey);
    float band = smoothstep(gw * 0.45, 0.0, abs(gdd - front + gw * 0.35)) * step(0.001, uCGrey) * (1.0 - step(0.999, uCGrey));
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 grey = vec3(lum * 0.9 + 0.035) * vec3(0.95, 0.98, 1.05);
    col = mix(col, grey, gk);
    col *= 1.0 - 0.5 * band;
    // gold seams: the crack front lags the grey a little; thin lines, the inner faces lit through the gaps
    float cfront = uCCrack * (uCGreyR + gw);
    float ck = (1.0 - smoothstep(cfront - gw, cfront, gdd)) * step(0.001, uCCrack) * smoothstep(0.0, 0.3, uCCrack);
    float flick = 0.8 + 0.4 * iNoise(vWPos * 0.8 + vec3(0.0, uTime * 3.0, 0.0));
    float inner = 1.0 - step(0.01, uCEdge);
    col += uCGold * (cSeamN * 1.5 + cSeam * 0.25 + cFaceInt * 0.7 * inner + cCr * 0.9) * ck * flick;
    // emissive fragment edges (after the break)
    col += uCGold * cSeamN * uCEdge + uCGold * max(cSeamN, smoothstep(1.0 - uCGW * 0.4, 1.0, max(max(cab.x * (1.0 - cfm.x), cab.y * (1.0 - cfm.y)), cab.z * (1.0 - cfm.z)))) * uCEdge * 0.6;
    col += uCGold * uCGlow;
    // hot back-light rim: fresnel on the silhouette, the bevels of the outer edges, a whisper on the seams
    float fr = 1.0 - clamp(dot(Nv, Vv), 0.0, 1.0);
    float rimK = pow(fr, 2.6) * smoothstep(-0.5, 0.4, nl) * (1.0 - cSeam) * (1.0 - cFaceInt);
    float rimE = cExtE * smoothstep(-0.25, 0.5, nl) * (0.35 + 0.65 * fr);
    float rimS = cSeamN * smoothstep(0.35, 0.9, nl) * 0.05;
    col += uCRimCol * uCRim * (rimK * 1.3 + rimE * 0.9 + rimS);
    outgoingLight = col;
  }
`;
function blockPatch(U, own) {
  return (sh) => {
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = sh.vertexShader.replace('void main() {', BLK_VS + 'void main() {\n  vB = aB; vEp = aEp; vEn = aEn; vON = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', BLK_FS + BLK_FN + 'void main() {')
      .replace('#include <lights_toon_fragment>', BLK_PAINT + '\n#include <lights_toon_fragment>')
      .replace('#include <opaque_fragment>', BLK_POST + '\n#include <opaque_fragment>');
  };
}
const EYE_FS = `varying vec4 vB; varying vec4 vO; varying vec3 vON;\nuniform float uCGlint, uCSize, uCGrey;\n`;
const EYE_POST = /* glsl */ `
  {
    vec3 col = outgoingLight;
    vec3 n = normalize(vON);
    // the bevels on the eye's outer border only (vO = open sides −x, +x, top, bottom of this sub-pixel)
    float bev = (1.0 - smoothstep(0.55, 0.95, abs(n.z))) * clamp(vO.x * step(n.x, -0.3) + vO.y * step(0.3, n.x) + vO.z * step(0.3, n.y) + vO.w * step(n.y, -0.3), 0.0, 1.0);
    float sweep = smoothstep(0.7, 0.0, abs(vB.x - vB.y - (uCGlint * 9.0 - 4.5)));   // a gleam crossing the eye
    col += vec3(0.62, 0.84, 1.0) * uCGlint * (bev * 0.9 + sweep * (0.25 + bev * 0.9));
    outgoingLight = col;
  }
`;
function eyePatch(U) {
  return (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec4 aB;\nattribute vec4 aO;\nvarying vec4 vB;\nvarying vec4 vO;\nvarying vec3 vON;\nvoid main() {\n  vB = aB; vO = aO; vON = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', EYE_FS + 'void main() {')
      .replace('#include <opaque_fragment>', EYE_POST + '\n#include <opaque_fragment>');
  };
}

// ───────────────────────── small geometry helpers ─────────────────────────
function starTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.18);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff';
  for (const [a, l, w] of [[0, 0.5, 0.05], [Math.PI / 2, 0.5, 0.05], [Math.PI / 4, 0.26, 0.03], [-Math.PI / 4, 0.26, 0.03]]) {
    g.save(); g.translate(S / 2, S / 2); g.rotate(a);
    g.beginPath(); g.moveTo(-S * l, 0); g.quadraticCurveTo(0, -S * w, S * l, 0); g.quadraticCurveTo(0, S * w, -S * l, 0); g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a sakura petal: rounded, notched tip, gently cupped (unit length along +y, ~0.7 wide)
function petalGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(0.34, 0.12, 0.42, 0.62, 0.2, 0.96);
  sh.lineTo(0, 0.84);
  sh.lineTo(-0.2, 0.96);
  sh.bezierCurveTo(-0.42, 0.62, -0.34, 0.12, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.22 * x * x + 0.08 * Math.sin(y * 3.0)); }
  g.translate(0, -0.45, 0);
  g.computeVertexNormals();
  return g;
}

// sub-pixel eye patterns (4 rows top→bottom, cols −x→+x) for the LEFT eye (−x); mirrored for the right
const EYES = {
  normal: ['####', '####', '####', '####'],
  wide: ['####', '####', '####', '####'],
  menace: ['....', '....', '###.', '####'],
  happy: ['....', '.##.', '#..#', '....'],
  squeeze: ['##..', '..##', '##..', '....'],
  sad: ['....', '..##', '##..', '....'],
  closed: ['....', '....', '####', '....'],
};

export function makeClawd(P = 3.5, o = {}) {
  const seed = o.seed ?? 7;
  // ---------- shared uniforms ----------
  const U = {
    uCGW: { value: 0.085 }, uCSeamK: { value: 0.32 }, uCDots: { value: 1 },
    uCGrey: { value: 0 }, uCGreyR: { value: P * 15 }, uCGreyFrom: { value: new V3() }, uCGreyN: { value: new V3(0, 1, 0) }, uCGreyPlane: { value: 0 }, uCCrack: { value: 0 },
    uCDark: { value: 0 }, uCDarkCol: { value: new THREE.Color(0.24, 0.13, 0.15) }, uCRim: { value: 0 }, uCRimCol: { value: new THREE.Color(2.1, 1.05, 0.5) }, uCGold: { value: new THREE.Color(1.6, 1.05, 0.38) },
  };
  const matOpts = { curseK: 0, tex: 'paint', texAmt: 0.08, texScale: 0.5 / P, shade: 0xffc9a8, shadeAmt: 0.8, rag: 0.28, castInk: 0.5, hi: 0.07, line: 0 };
  const blockMat = (size, own = {}) => Ink(o.color ?? CLAY, {
    ...matOpts, key: 'clawdBlk',
    patch: blockPatch(U, { uCSize: { value: size }, uCAllExt: { value: own.allExt ?? 0 }, uCEdge: { value: own.edge ?? 0 }, uCGlow: { value: 0 } }),
  });
  const clay = blockMat(P);
  const debrisMat0 = blockMat(P, { edge: 0.6 });
  const debrisMat1 = blockMat(P / 2, { allExt: 1, edge: 0.7 });
  const debrisMat2 = blockMat(P / 4, { allExt: 1, edge: 0.8 });
  const EU = { uCGlint: { value: 0 }, uCSize: { value: P / 4 }, uCGrey: { value: 0 } };
  const eyeMat = Ink(0x0b0806, { curseK: 0, shadeAmt: 0.25, texAmt: 0, line: 0, hi: 0.0, key: 'clawdEye', patch: eyePatch(EU) });
  const petalMat = Ink(0xf4b6c2, { curseK: 0, tex: 'paint', texAmt: 0.1, texScale: 3, shade: 0xffc4d4, shadeAmt: 0.45, selfLit: 0.22, rag: 0.2, castInk: 0.2, line: 0.02, side: THREE.DoubleSide });
  const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  proxyMat.userData.line = P * 0.06;

  const G = {
    blk: new RoundedBoxGeometry(P, P, P, 3, P * 0.1),
    proxy: new THREE.BoxGeometry(P, P, P),
    blk1: new RoundedBoxGeometry(P / 2, P / 2, P / 2, 2, P * 0.06),
    blk2: new RoundedBoxGeometry(P / 4, P / 4, P / 4, 1, P * 0.035),
    sub: new RoundedBoxGeometry(P / 4, P / 4, P * 0.1, 2, P * 0.028),
    petal: petalGeo(),
  };
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const hip = grp(root, 0, 2 * P, 0);
  hip.rotation.order = 'YXZ';
  const bodyG = grp(hip);

  // ---------- the sprite as a block grid ----------
  // global cell coords: c (x, sprite col − 2), r (row, 0 = top), k (z, 0 = back, 4 = front)
  const cells = [];
  for (let c = 0; c < 8; c++) for (let r = 0; r < 6; r++) for (let k = 0; k < 5; k++)
    cells.push({ part: 0, c, r, k, lp: new V3((c - 3.5) * P, (5.5 - r) * P, (k - 2) * P), eye: r === 1 && k === 4 ? (c === 1 ? 0 : c === 6 ? 1 : -1) : -1 });
  [-1, 1].forEach((s, ai) => {
    for (let j = 0; j < 2; j++) for (let r = 2; r < 4; r++) for (let k = 0; k < 2; k++)
      cells.push({ part: 1 + ai, c: s < 0 ? -1 - j : 8 + j, r, k: k + 3, lp: new V3((0.5 + j) * P * s, r === 2 ? 0.5 * P : -0.5 * P, (k - 0.5) * P), jaw: r === 2, eye: -1 });
  });
  [0, 2, 5, 7].forEach((cx, li) => {
    for (let r = 6; r < 8; r++) for (let k = 0; k < 3; k++)
      cells.push({ part: 3 + li, c: cx, r, k: k + 1, lp: new V3(0, r === 6 ? -0.5 * P : -1.5 * P, (k - 1) * P), eye: -1 });
  });
  const occ = new Set(cells.map((b) => `${b.c},${b.r},${b.k}`));
  const has = (c, r, k) => (occ.has(`${c},${r},${k}`) ? 0 : 1);
  const NB = cells.length;
  const R0 = rng(seed * 977 + 13);
  cells.forEach((b, i) => {
    b.i = i;
    b.seed = R0() * 97.0 + 1.0;
    b.ep = [has(b.c + 1, b.r, b.k), has(b.c, b.r - 1, b.k), has(b.c, b.r, b.k + 1)];
    b.en = [has(b.c - 1, b.r, b.k), has(b.c, b.r + 1, b.k), has(b.c, b.r, b.k - 1)];
    b.hipPos = new V3((b.c - 3.5) * P, (5.5 - b.r) * P, (b.k - 2) * P);   // rest position in hip space
  });
  const parts = [];
  const addAttrs = (geo, list) => {
    const aB = new Float32Array(list.length * 4), aEp = new Float32Array(list.length * 3), aEn = new Float32Array(list.length * 3);
    list.forEach((b, j) => { aB.set([b.c, b.r, b.k, b.seed], j * 4); aEp.set(b.ep, j * 3); aEn.set(b.en, j * 3); });
    geo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
    geo.setAttribute('aEp', new THREE.InstancedBufferAttribute(aEp, 3));
    geo.setAttribute('aEn', new THREE.InstancedBufferAttribute(aEn, 3));
  };
  const mkIM = (geo, mat, n, layer, line, cast = true) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.layers.set(layer);
    m.castShadow = cast; m.receiveShadow = true;
    m.userData.line = line;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return m;
  };
  const makePart = (container, list) => {
    const g = G.blk.clone();
    addAttrs(g, list);
    const colour = mkIM(g, clay, list.length, 1, 0, true);
    const proxy = mkIM(G.proxy, proxyMat, list.length, 0, P * 0.06, false);
    container.add(colour, proxy);
    list.forEach((b, j) => { b.j = j; });
    const pc = list.reduce((a, b) => a.add(b.lp), new V3()).multiplyScalar(1 / list.length);
    const part = { container, list, colour, proxy, pc };
    parts.push(part);
    return part;
  };
  const bodyPart = makePart(bodyG, cells.filter((b) => b.part === 0));

  // ---------- eyes: 4 × 4 black sub-pixels on the front face ----------
  const FZ = 2.5 * P;
  const eyes = [-1, 1].map((s, ei) => {
    const g = grp(hip, 2.5 * P * s, 4.5 * P, FZ);
    const geo = G.sub.clone();
    const aB = new Float32Array(16 * 4);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) aB.set([i, j, 0, 0], (j * 4 + i) * 4);
    geo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
    const aO = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4); aO.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aO', aO);
    const im = new THREE.InstancedMesh(geo, eyeMat, 16);
    im.position.z = 0.05 * P;
    im.castShadow = false; im.receiveShadow = true;
    im.userData.line = P * 0.02;
    im.frustumCulled = false;
    g.add(im);
    const star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: starTexture(), color: new THREE.Color(1.6, 2.0, 2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    star.layers.set(1);
    star.renderOrder = 5;
    g.add(star);
    return { g, im, star, s, aO, block: cells.find((b) => b.eye === ei) };
  });

  // ---------- arms & legs ----------
  const arms = [-1, 1].map((s, ai) => {
    const sh = grp(hip, 4 * P * s, 3 * P, 1.5 * P);
    sh.rotation.order = 'YZX';
    const part = makePart(sh, cells.filter((b) => b.part === 1 + ai));
    const grip = grp(sh, 2.1 * P * s, 0, 0);
    return { sh, part, grip, s, jawM: new THREE.Matrix4() };
  });
  const legs = [-3.5, -1.5, 1.5, 3.5].map((x, i) => {
    const p = grp(root, x * P, 2 * P, 0);
    const part = makePart(p, cells.filter((b) => b.part === 3 + i));
    return { p, x: x * P, i, part };
  });

  // ---------- chunks (glued groups) and the shatter schedule ----------
  const RS = rng(seed * 131 + 7);
  const chunks = [];
  {
    const byKey = new Map(cells.map((b) => [`${b.c},${b.r},${b.k}`, b]));
    const order = cells.map((b) => b).sort(() => RS() - 0.5);
    for (const b of order) {
      if (b.chunk !== undefined) continue;
      const ch = { id: chunks.length, members: [b] };
      b.chunk = ch.id;
      const target = b.eye >= 0 ? 1 : RS() < 0.15 ? 1 : 2 + Math.floor(RS() * 4);
      const queue = [b];
      while (queue.length && ch.members.length < target) {
        const cur = queue.shift();
        for (const [dc, dr, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].sort(() => RS() - 0.5)) {
          const nb = byKey.get(`${cur.c + dc},${cur.r + dr},${cur.k + dk}`);
          if (!nb || nb.chunk !== undefined || nb.part !== b.part || nb.eye >= 0) continue;
          nb.chunk = ch.id; ch.members.push(nb); queue.push(nb);
          if (ch.members.length >= target) break;
        }
      }
      chunks.push(ch);
    }
    const BC = new V3(0, 2.5 * P, 0.5 * P);
    let dmax = 0;
    for (const ch of chunks) { ch.rc = ch.members.reduce((a, m) => a.add(m.hipPos), new V3()).multiplyScalar(1 / ch.members.length); dmax = Math.max(dmax, ch.rc.distanceTo(BC)); }
    for (const ch of chunks) {
      const dn = ch.rc.distanceTo(BC) / dmax;
      const isEye = ch.members.some((m) => m.eye >= 0);
      ch.td = isEye ? TD_MAX : clamp(TD_MAX * 0.9 * Math.pow(1 - dn, 1.15) + (RS() - 0.5) * 0.07, 0, TD_MAX * 0.92);
      ch.jit = new V3(RS() - 0.5, RS() - 0.3, RS() - 0.5).multiplyScalar(0.9);
      ch.speed = (2.0 + RS() * 3.0) * (P / 3.5);
      ch.up = (0.5 + RS() * 2.0) * (P / 3.5);
      ch.axis = new V3(RS() - 0.5, RS() - 0.5, RS() - 0.5).normalize();
      ch.spin = 0.25 + RS() * 0.9;
      ch.c0 = new V3(); ch.v0 = new V3(); ch.W = new THREE.Matrix4(); ch.Wend = new THREE.Matrix4(); ch.vEnd = new V3();
    }
  }
  // per-fragment randoms: L1 (4 per block), L2 (16 per block)
  const OCT = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => new V3(...v));
  const F1 = [], F2 = [];
  for (let i = 0; i < NB * 4; i++) F1.push({ axis: new V3(RS() - 0.5, RS() - 0.5, RS() - 0.5).normalize(), spin: 0.6 + RS() * 1.6, sep: (0.8 + RS() * 1.4) * (P / 3.5), dt: RS() * 0.03 });
  for (let i = 0; i < NB * 16; i++) F2.push({ axis: new V3(RS() - 0.5, RS() - 0.5, RS() - 0.5).normalize(), spin: 1 + RS() * 2.5, sep: (0.5 + RS() * 1.0) * (P / 3.5), dt: RS() * 0.025, w: 0.5 + RS() * 0.7, rise: (2.5 + RS() * 3.0) * (P / 3.5), ph: RS() * 6.283, tum: new V3(RS() * 4, RS() * 4, RS() * 4), life: 0.2 + RS() * 0.12, sc: 0.75 + RS() * 0.5 });

  // debris meshes (children of the root; matrices in root space)
  const debris = new THREE.Group();
  debris.name = 'clawdDebris';
  root.add(debris);
  const dGeo0 = G.blk.clone(); addAttrs(dGeo0, cells);
  const deb0 = mkIM(dGeo0, debrisMat0, NB, 1, 0, true);
  const deb0p = mkIM(G.proxy, proxyMat, NB, 0, P * 0.05, false);
  const fragAttrs = (geo, n, per) => {
    const aB = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const b = cells[Math.floor(i / per)]; aB.set([b.c, b.r, b.k, b.seed + (i % per) * 13.1], i * 4); }
    geo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
  };
  const g1 = G.blk1.clone(); fragAttrs(g1, NB * 4, 4);
  const g2 = G.blk2.clone(); fragAttrs(g2, NB * 16, 16);
  const deb1 = mkIM(g1, debrisMat1, NB * 4, 0, P * 0.03, true);
  const deb2 = mkIM(g2, debrisMat2, NB * 16, 0, P * 0.016, true);
  const pet = mkIM(G.petal, petalMat, NB * 16, 0, Math.min(0.02 + P * 0.004, 0.05), false);
  const white = new THREE.Color(1, 1, 1), inkC = new THREE.Color(0.06, 0.045, 0.04);
  const pal = [0xf4b6c2, 0xf5a8b6, 0xf8c9d0, 0xe48389, 0xf7d6dc].map((h) => new THREE.Color(h));
  for (let i = 0; i < NB * 4; i++) deb1.setColorAt(i, cells[i >> 2].eye >= 0 ? inkC : white);
  for (let i = 0; i < NB * 16; i++) { deb2.setColorAt(i, cells[i >> 4].eye >= 0 ? inkC : white); pet.setColorAt(i, pal[Math.floor(RS() * pal.length)]); }
  debris.add(deb0, deb0p, deb1, deb2, pet);
  debris.visible = false;

  // ---------- per-frame scratch ----------
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _r = new THREE.Matrix4();
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new V3(), _v2 = new V3(), _v3 = new V3(), _s = new V3(1, 1, 1);
  const restRoot = cells.map(() => new THREE.Matrix4());
  const partRel = new Map();
  const rootInv = new THREE.Matrix4();
  const hipRel = new THREE.Matrix4();
  const state = { crack: 0, u: 0, open: [0, 0], up: 0 };
  const G0 = new V3(0, -7 * (P / 3.5), 0), G1 = new V3(0, -2.5, 0), G2 = new V3(0, 1.6, 0);
  const setUp = (up) => { state.up = up; G0.set(0, lerp(-7, 0.9, up) * (P / 3.5), 0); G1.set(0, lerp(-2.5, 1.4, up), 0); G2.set(0, 1.6 + 0.8 * up, 0); };
  const setBurst = () => { G0.set(0, -9.8, 0); G1.set(0, -7.5, 0); G2.set(0, -3.5, 0); };
  let SECv = SEC;
  const tgtL = new V3(), _w = new V3();
  let groundW = 38.05, seaW = 26;

  // block matrix in its container's space (jaw hinge, crack gap + loosening jitter)
  function localMatrix(b, out, withGap) {
    const part = parts[b.part];
    _v.copy(b.lp);
    if (withGap && state.crack > 0) {
      _v2.copy(b.lp).sub(part.pc).multiplyScalar(GAP * state.crack);
      _v.add(_v2);
      const h = b.seed;
      _e.set(Math.sin(h * 3.1) * 0.035 * state.crack, Math.sin(h * 5.7) * 0.035 * state.crack, Math.sin(h * 7.3) * 0.035 * state.crack);
      _q.setFromEuler(_e);
    } else _q.identity();
    out.compose(_v, _q, _s);
    if (b.jaw) out.premultiply(arms[b.part - 1].jawM);
    return out;
  }

  function placeBlocks() {
    const u = state.u;
    for (const part of parts) {
      for (const b of part.list) {
        const gone = u > 0 && chunks[b.chunk].td < u;
        if (gone) { part.colour.setMatrixAt(b.j, ZERO); part.proxy.setMatrixAt(b.j, ZERO); continue; }
        part.colour.setMatrixAt(b.j, localMatrix(b, _m, true));
        part.proxy.setMatrixAt(b.j, localMatrix(b, _m, false));
      }
      part.colour.instanceMatrix.needsUpdate = true;
      part.proxy.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------- the shatter (pure function of u) ----------
  function chunkAt(ch, tau, outW, outV) {
    // rigid flight of a chunk about its own centre: W = T(c0 + d) R T(−c0)
    const ts = tau * SECv;
    _v.copy(ch.v0).multiplyScalar(ts).addScaledVector(G0, 0.5 * ts * ts);
    _q.setFromAxisAngle(ch.axis, ch.spin * ts);
    outW.makeTranslation(-ch.c0.x, -ch.c0.y, -ch.c0.z);
    _r.makeRotationFromQuaternion(_q); outW.premultiply(_r);
    _r.makeTranslation(ch.c0.x + _v.x, ch.c0.y + _v.y, ch.c0.z + _v.z); outW.premultiply(_r);
    if (outV) outV.copy(ch.v0).addScaledVector(G0, ts);
    return outW;
  }
  // a fragment born with matrix B (root space) at velocity v, flying for ts seconds with gravity g
  function fragAt(B, v, g, axis, spin, ts, out) {
    _v3.setFromMatrixPosition(B);
    _v.copy(v).multiplyScalar(ts).addScaledVector(g, 0.5 * ts * ts);
    _q.setFromAxisAngle(axis, spin * ts);
    out.makeTranslation(-_v3.x, -_v3.y, -_v3.z);
    _r.makeRotationFromQuaternion(_q); out.premultiply(_r);
    _r.makeTranslation(_v3.x + _v.x, _v3.y + _v.y, _v3.z + _v.z); out.premultiply(_r);
    return out.multiply(B);
  }
  const B1 = new THREE.Matrix4(), B2 = new THREE.Matrix4(), M1 = new THREE.Matrix4(), M1end = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  const v1 = new V3(), v2 = new V3(), d1 = new V3(), axisC = new V3();
  function shatter(u, o = {}) {
    state.mode = o.mode ?? (o.up ? 'up' : 'fall');
    if (state.mode === 'burst') setBurst(); else setUp(clamp(o.up ?? 0));
    SECv = o.sec ?? SEC;
    if (o.groundY !== undefined) groundW = o.groundY;
    if (o.seaY !== undefined) seaW = o.seaY;
    u = clamp(u);
    state.u = u;
    placeBlocks();
    debris.visible = u > 0;
    for (const e of eyes) { e.g.matrixAutoUpdate = true; }
    if (u <= 0) return;
    root.updateMatrixWorld(true);
    rootInv.copy(root.matrixWorld).invert();
    for (const part of parts) partRel.set(part, _m.multiplyMatrices(rootInv, part.container.matrixWorld).clone());
    hipRel.multiplyMatrices(rootInv, hip.matrixWorld);
    const BCr = _v2.set(0, 2.5 * P, 0.5 * P).applyMatrix4(hipRel).clone();
    axisC.set(BCr.x, 0, BCr.z);
    for (const b of cells) restRoot[b.i].multiplyMatrices(partRel.get(parts[b.part]), localMatrix(b, _m, true));
    if (o.toward) tgtL.set(...o.toward).applyMatrix4(rootInv); else tgtL.set(0, 0, 40);
    for (const ch of chunks) {
      ch.c0.set(0, 0, 0);
      for (const m of ch.members) ch.c0.add(_v.setFromMatrixPosition(restRoot[m.i]));
      ch.c0.multiplyScalar(1 / ch.members.length);
      if (state.mode === 'burst') {
        // out of the sea, up and over toward the target (the summit): a fountain of cubes
        _v.copy(tgtL).sub(ch.c0); _v.y = 0; _v.normalize();
        _v.x += ch.jit.x * 0.7; _v.z += ch.jit.z * 0.7; _v.normalize();
        ch.v0.copy(_v).multiplyScalar((7 + 2.2 * ch.speed) * (P / 3.5));
        ch.v0.y = (17 + 3.2 * ch.up) * (P / 3.5);
        continue;
      }
      _v.copy(ch.c0).sub(BCr); _v.y *= 0.4;
      _v.normalize().add(ch.jit).normalize();
      ch.v0.copy(_v).multiplyScalar(ch.speed * (1 - 0.35 * state.up)); ch.v0.y += ch.up + 2.2 * state.up * (P / 3.5);
    }
    const PS = P * 0.24;
    for (const b of cells) {
      const ch = chunks[b.chunk];
      const tau = u - ch.td;
      const i = b.i;
      // stage 0: the glued chunk flies
      if (tau <= 0 || tau >= D0) { deb0.setMatrixAt(i, ZERO); deb0p.setMatrixAt(i, ZERO); }
      if (tau <= 0) {
        for (let k = 0; k < 4; k++) deb1.setMatrixAt(i * 4 + k, ZERO);
        for (let k = 0; k < 16; k++) { deb2.setMatrixAt(i * 16 + k, ZERO); pet.setMatrixAt(i * 16 + k, ZERO); }
        continue;
      }
      if (tau < D0) {
        chunkAt(ch, tau, _m2, null);
        _m.multiplyMatrices(_m2, restRoot[i]);
        deb0.setMatrixAt(i, _m); deb0p.setMatrixAt(i, _m);
        if (b.eye >= 0) placeEye(b.eye, _m);
        for (let k = 0; k < 4; k++) deb1.setMatrixAt(i * 4 + k, ZERO);
        for (let k = 0; k < 16; k++) { deb2.setMatrixAt(i * 16 + k, ZERO); pet.setMatrixAt(i * 16 + k, ZERO); }
        continue;
      }
      if (b.eye >= 0) eyes[b.eye].g.visible = false;
      chunkAt(ch, D0, _m2, ch.vEnd);
      _m3.multiplyMatrices(_m2, restRoot[i]);                    // the block at the moment it splits
      for (let k = 0; k < 4; k++) {
        const f = F1[i * 4 + k];
        const t1 = tau - D0;
        B1.copy(_m3).multiply(_m.makeTranslation(OCT[k].x * P / 4, OCT[k].y * P / 4, OCT[k].z * P / 4));
        d1.copy(OCT[k]).transformDirection(_m3);
        v1.copy(ch.vEnd).addScaledVector(d1, f.sep);
        if (t1 < D1 + f.dt) {
          fragAt(B1, v1, G1, f.axis, f.spin, t1 * SECv, M1);
          deb1.setMatrixAt(i * 4 + k, M1);
          for (let m = 0; m < 4; m++) { deb2.setMatrixAt((i * 4 + k) * 4 + m, ZERO); pet.setMatrixAt((i * 4 + k) * 4 + m, ZERO); }
          continue;
        }
        deb1.setMatrixAt(i * 4 + k, ZERO);
        const T1 = (D1 + f.dt) * SECv;
        fragAt(B1, v1, G1, f.axis, f.spin, T1, M1end);
        const v1e = _v2.copy(v1).addScaledVector(G1, T1).clone();
        for (let m = 0; m < 4; m++) {
          const idx = (i * 4 + k) * 4 + m, g = F2[idx];
          const t2 = tau - D0 - D1 - f.dt;
          B2.copy(M1end).multiply(_m.makeTranslation(OCT[m].x * P / 8, OCT[m].y * P / 8, OCT[m].z * P / 8));
          d1.copy(OCT[m]).transformDirection(M1end);
          v2.copy(v1e).addScaledVector(d1, g.sep);
          const end2 = D2 + g.dt;
          if (t2 < end2) {
            fragAt(B2, v2, G2, g.axis, g.spin, t2 * SECv, M2);
            const shrink = smooth(end2, end2 - 0.025, t2);
            if (shrink < 1) M2.multiply(_m.makeScale(shrink, shrink, shrink));
            deb2.setMatrixAt(idx, M2);
            if (t2 > end2 - 0.025) petal(idx, g, M2, t2 - (end2 - 0.025), PS, u, _v3.copy(v2).addScaledVector(G2, t2 * SECv));
            else pet.setMatrixAt(idx, ZERO);
            continue;
          }
          deb2.setMatrixAt(idx, ZERO);
          fragAt(B2, v2, G2, g.axis, g.spin, end2 * SECv, M2);
          petal(idx, g, M2, t2 - (end2 - 0.025), PS, u, _v3.copy(v2).addScaledVector(G2, end2 * SECv));
        }
      }
    }
    for (const m of [deb0, deb0p, deb1, deb2, pet]) m.instanceMatrix.needsUpdate = true;
  }
  // petals: born where a smallest cube vanished, spiralling up around the crab's axis, then shrinking away
  const _pp = new V3();
  const _pv = new V3();
  function petal(idx, g, Mb, tp, PS, u, vel) {
    _pp.setFromMatrixPosition(Mb);
    if (state.mode === 'burst') return petalRain(idx, g, tp, PS, u, vel);
    const ts = Math.max(tp, 0) * SECv;
    const dx = _pp.x - axisC.x, dz = _pp.z - axisC.z;
    const rho0 = Math.hypot(dx, dz), th0 = Math.atan2(dz, dx);
    const rho = rho0 + 0.5 * ts * (P / 3.5);
    const th = th0 + g.w * ts * (1.2 / (1 + rho0 / (P * 4)));
    const y = _pp.y + g.rise * ts + 0.25 * ts * ts;
    const born = smooth(0, 0.03, tp);
    const life = Math.min(g.life, Math.max(0.04, 1 - (u - tp)));
    const fade = smooth(life, life * 0.55, tp) * smooth(1.0, 0.985, u);
    const sc = PS * g.sc * born * fade;
    if (sc <= 1e-4) { pet.setMatrixAt(idx, ZERO); return; }
    _v.set(axisC.x + Math.cos(th) * rho + Math.sin(ts * 1.7 + g.ph) * 0.4, y, axisC.z + Math.sin(th) * rho + Math.cos(ts * 1.3 + g.ph) * 0.4);
    _e.set(g.tum.x * ts + g.ph + (1 - born) * 3.0, g.tum.y * ts, g.tum.z * ts + g.ph);
    _q.setFromEuler(_e);
    _m.compose(_v, _q, _v2.setScalar(sc));
    pet.setMatrixAt(idx, _m);
  }
  // burst mode: the petal keeps the cube's momentum, then drag takes over — it drifts toward the target and
  // flutters down at ~1.3 m/s; it settles on the summit (or sinks into the clouds) and fades
  function petalRain(idx, g, tp, PS, u, vel) {
    if (idx & 1) { pet.setMatrixAt(idx, ZERO); return; }     // half as many, and smaller: a rain, not a wall
    PS *= 0.45;
    const ts = Math.max(tp, 0) * SECv, k = 1.5, vt = 1.3 * (0.8 + 0.4 * g.sc);
    const e = (1 - Math.exp(-k * ts)) / k;
    _pv.copy(tgtL).sub(_pp); _pv.y = 0; _pv.normalize().multiplyScalar(g.rise * 0.9);
    const x = _pp.x + _pv.x * ts + (vel.x - _pv.x) * e + Math.sin(ts * 1.9 + g.ph) * 0.5;
    const z = _pp.z + _pv.z * ts + (vel.z - _pv.z) * e + Math.cos(ts * 1.5 + g.ph) * 0.5;
    let y = _pp.y - vt * ts + (vel.y + vt) * e + Math.sin(ts * 2.6 + g.ph) * 0.25;
    // where is it in the world? the summit (z < 116.4) or the sea
    _w.set(x, y, z).applyMatrix4(root.matrixWorld);
    const floor = (_w.z < 116.4 ? groundW + 0.03 : seaW) - root.matrixWorld.elements[13];
    const below = floor - y;
    const land = below > 0 ? 1 - smooth(0, 1.1, below) : 1;
    if (below > 0) y = floor;
    const born = smooth(0, 0.03, tp);
    const sc = PS * g.sc * born * land * smooth(1.0, 0.975, u);
    if (sc <= 1e-4) { pet.setMatrixAt(idx, ZERO); return; }
    _v.set(x, y, z);
    if (below > 0) _e.set(-Math.PI / 2 + 0.2 * Math.sin(g.ph), g.ph, 0);
    else _e.set(g.tum.x * ts * 0.6 + g.ph + (1 - born) * 3.0, g.tum.y * ts * 0.6, g.tum.z * ts * 0.6 + g.ph);
    _q.setFromEuler(_e);
    _m.compose(_v, _q, _v2.setScalar(sc));
    pet.setMatrixAt(idx, _m);
  }
  // the eye rides its block while that block flies as part of a chunk
  function placeEye(ei, Mblock) {
    const e = eyes[ei];
    _m2.copy(hipRel).invert().multiply(Mblock).multiply(_r.makeTranslation(0, 0, 0.5 * P));
    e.g.matrixAutoUpdate = false;
    e.g.matrix.copy(_m2);
    e.g.matrixWorldNeedsUpdate = true;
  }

  // ---------- eyes ----------
  function setEyes(q) {
    const blink = clamp(q.blink);
    const shape = EYES[q.eye] ? q.eye : 'normal';
    for (const e of eyes) {
      e.g.visible = true;
      const k = state.crack * GAP;
      const lx = Math.round(q.look[0] * 0.3 * 8) / 8, ly = Math.round(q.look[1] * 0.22 * 8) / 8;
      e.g.position.set(2.5 * P * e.s * (1 + k) + lx * P, 4.5 * P + 1.5 * P * k + ly * P, FZ + 2 * P * k);
      const w = shape === 'wide' ? 1.25 : 1;
      e.g.scale.set(w, w, 1);
      let rows = EYES[shape];
      // blink drops whole rows from the top (normal / wide / menace)
      const hide = (shape === 'normal' || shape === 'wide' || shape === 'menace') ? Math.min(3, Math.floor(blink * 3.999)) : 0;
      let top = -1;
      const lit = (i, j) => {
        if (i < 0 || i > 3 || j < 0 || j > 3) return false;
        const col = e.s < 0 ? i : 3 - i;
        if (j < hide || rows[j][col] !== '#') return false;
        return !(shape === 'menace' && blink > 0.5 && j === 2);
      };
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const on = lit(i, j);
        if (on && top < 0) top = j;
        _m.makeTranslation((i - 1.5) * P / 4, (1.5 - j) * P / 4, 0);
        e.im.setMatrixAt(j * 4 + i, on ? _m : ZERO);
        e.aO.setXYZW(j * 4 + i, lit(i - 1, j) ? 0 : 1, lit(i + 1, j) ? 0 : 1, lit(i, j - 1) ? 0 : 1, lit(i, j + 1) ? 0 : 1);
      }
      e.im.instanceMatrix.needsUpdate = true;
      e.aO.needsUpdate = true;
      // the star sits on the upper outer corner of the highest lit row
      const g = clamp(q.glint);
      e.star.visible = g > 0.01;
      if (e.star.visible) {
        const oc = e.s < 0 ? 0 : 3;
        e.star.position.set((oc - 1.5) * P / 4 + e.s * -0.12 * P, (1.5 - Math.max(top, 0)) * P / 4 + 0.12 * P, 0.25 * P);
        const sc = P * 1.05 * g * (0.85 + 0.15 * Math.sin(g * 9));
        e.star.scale.set(sc, sc, 1);
        e.star.rotation.z = g * 0.6;
      }
    }
    EU.uCGlint.value = clamp(q.glint);
  }

  function setFx(q) {
    U.uCGrey.value = clamp(q.grey ?? 0);
    if (q.greyFrom) U.uCGreyFrom.value.set(...q.greyFrom);
    U.uCGreyPlane.value = q.greyPlane ? 1 : 0;
    if (q.greyPlane) U.uCGreyN.value.set(...q.greyPlane).normalize();
    U.uCGreyR.value = q.greyR ?? P * 15;
    U.uCCrack.value = clamp(q.crack ?? 0);
    U.uCRim.value = Math.max(0, q.rim ?? 0);
    if (q.rimCol) U.uCRimCol.value.setRGB(...q.rimCol);
    U.uCSeamK.value = q.seam ?? 0.32;
    U.uCDark.value = clamp(q.dark ?? 0);
    state.crack = clamp(q.crack ?? 0);
  }

  const api = {
    root, hip, body: bodyPart.colour, eyes, arms, legs, P, clay, debris, parts, cells, chunks, uniforms: U,
    gripL: arms[0].grip, gripR: arms[1].grip,
    pose(p = {}) {
      const q = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, sy: 1, crouch: 0, cL: [0, 0, 0], cR: [0, 0, 0], legs: 0, eye: 'normal', blink: 0, look: [0, 0], glint: 0, shatter: 0, hold: null, ...p };
      root.position.set(...q.pos);
      root.rotation.set(0, q.yaw, 0);
      const cr = clamp(q.crouch);
      const legLen = 1 - 0.5 * cr;
      const walking = q.legs !== 0;
      hip.position.y = 2 * P * legLen + (walking ? 0.12 * P * Math.abs(Math.cos(q.legs)) : 0);
      hip.rotation.set(q.pitch, 0, q.roll);
      const sx = 1 / Math.sqrt(q.sy);
      hip.scale.set(sx, q.sy, sx);
      setFx(q);
      [q.cL, q.cR].forEach((v, i) => {
        const a = arms[i];
        a.sh.rotation.set(0, -a.s * (v[1] ?? 0), a.s * (v[0] ?? 0));
        const open = clamp(v[2] ?? 0);
        a.jawM.makeRotationZ(a.s * open * 0.6);
      });
      for (const l of legs) {
        const ph = q.legs + (l.i % 2 ? Math.PI : 0);
        l.p.position.set(l.x * sx, hip.position.y, 0);
        l.p.rotation.x = walking ? 0.4 * Math.sin(ph) : 0;
        l.p.scale.y = legLen;
      }
      setEyes(q);
      shatter(q.shatter, { up: q.shatterUp ?? 0, mode: q.shatterMode, toward: q.shatterToward, sec: q.shatterSec, groundY: q.groundY, seaY: q.seaY });
      // grips: each at its own claw tip, or both on one claw (hold 'L' | 'R') so their midpoint is that claw
      arms[0].grip.position.set(-2.1 * P, 0, 0); arms[1].grip.position.set(2.1 * P, 0, 0);
      if (q.hold === 'L' || q.hold === 'R') {
        root.updateMatrixWorld(true);
        const src = q.hold === 'L' ? arms[0] : arms[1], dst = q.hold === 'L' ? arms[1] : arms[0];
        src.grip.getWorldPosition(_v);
        dst.grip.position.copy(dst.sh.worldToLocal(_v));
      }
      return api;
    },
    shatter,
    fx(q) { setFx(q); placeBlocks(); return api; },
    spillPoints(out = []) {
      root.updateMatrixWorld(true);
      const pts = [[-4, 6, 2.5, -0.6, -0.8], [4, 6, 2.5, 0.6, -0.8], [-4, 6, -2.5, -0.6, 0.8], [4, 6, -2.5, 0.6, 0.8], [0, 6, 2.5, 0, -1], [0, 6, -2.5, 0, 1]];
      out.length = 0;
      for (const [x, y, z, dx, dz] of pts) {
        const p = new V3(x * P, y * P, z * P).applyMatrix4(hip.matrixWorld);
        const d = new V3(dx, 0, dz).transformDirection(hip.matrixWorld);
        out.push({ p: p.toArray(), dir: [d.x, d.z], w: P * 2.5 });
      }
      for (const a of arms) {
        const p = new V3(a.s * P, 1.0 * P, 0).applyMatrix4(a.sh.matrixWorld);
        const d = new V3(a.s, 0, 0).transformDirection(a.sh.matrixWorld);
        out.push({ p: p.toArray(), dir: [d.x, d.z], w: P * 1.6 });
      }
      return out;
    },
    // the belt round its waist (row 4, below the arms): world centre + axis, for the reset ring
    belt(out = {}) {
      hip.updateWorldMatrix(true, false);
      out.c = new V3(0, 1.4 * P, 0).applyMatrix4(hip.matrixWorld).toArray();
      out.n = new V3(0, 1, 0).transformDirection(hip.matrixWorld).toArray();
      out.r = Math.hypot(4 * P, 2.5 * P) + 0.9;
      return out;
    },
    eyeWorld(i, out = new V3()) { eyes[i].g.updateWorldMatrix(true, false); return out.setFromMatrixPosition(eyes[i].g.matrixWorld); },
  };
  api.pose();
  return api;
}

// the little stinger claw: a whole (small) Clawd peeking up
export function makeClaw(P = 0.6) {
  return makeClawd(P);
}
