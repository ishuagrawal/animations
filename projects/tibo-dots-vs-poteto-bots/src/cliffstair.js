// The cliff stair (v3): one long, steep (45°) flight of worn stone steps carved along the waterfall
// escarpment, so the race goes UP the cliff on foot instead of scaling it. It starts at the cliff foot just
// left of the plunge pool (x ≈ 1.6, y 6) and climbs leftward (−X) along the face to the lip (x ≈ −16.6,
// y ≈ 24), where the ledge path runs back to the torii stairs. Each step is a chipped stone block that runs
// back into the rock; a sloped masonry stringer carries the outer edge; a rope handrail on posts.
//
//   CS                      the config ({ x0, y0, rise, run, z, w, n, xTop, yTop })
//   stairY(x)               tread-top height at x (continuous, slightly stepped), null off the stair
//   routePosCS(u, lateral)  a point on the walking route for u ∈ [0, 1]: foot → up the flight → along the
//                           ledge to the torii foot; lateral = metres toward the outer edge (−Z) on the flight /
//                           to the right of travel on the ledge. Returns { pos:[x,y,z], yaw, phase } (phase =
//                           metres walked, for gait cycles)
//   ROUTE_LEN               metres along the route
//   buildCliffStair()       THREE.Group in world coordinates
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { blockGeo, paintStone, archMats, ropeGeo, stoneLantern } from './arch.js';
import { cliffFaceZ, heightAt } from './terrain.js';
import { clamp, lerp, rng, smooth } from './kit.js';

const RISE = 0.25, RUN = 0.25;                 // 45°
export const CS = (() => {
  const x0 = 1.6, y0 = 6.0;
  // the flight ends where it meets the cliff top
  let n = 0;
  for (n = 1; n < 200; n++) { const x = x0 - n * RUN, y = y0 + n * RISE; if (y >= heightAt(x, 64.7) - 0.05) break; }
  const xTop = x0 - n * RUN, yTop = y0 + n * RISE;
  return { x0, y0, rise: RISE, run: RUN, n, xTop, yTop, z: 62.15, w: 1.3 };
})();
const OUT = CS.z - CS.w / 2, IN = CS.z + CS.w / 2;   // outer / inner edge of the treads

export function stairY(x) {
  if (x > CS.x0 + 0.05 || x < CS.xTop - 0.05) return null;
  const i = clamp(Math.floor((CS.x0 - x) / CS.run), 0, CS.n - 1);
  return CS.y0 + (i + 1) * CS.rise;
}
// the walking route: approach end (0.5, 6, 61.2) → stair foot → flight → lip → ledge → torii foot (0.1, 24, 69.6)
const LEDGE_Z = 65.6;
const P0 = [0.55, 6.0, 61.0], P1 = [CS.x0 + 0.5, CS.y0, CS.z], P2 = [CS.xTop - 0.2, CS.yTop, CS.z], P3 = [CS.xTop - 0.5, CS.yTop, 64.9], P4 = [-8, null, LEDGE_Z], P5 = [0.1, 24.0, 69.6];
const legs = [];
{
  const pts = [P0, P1, P2, P3, P4, P5].map((p) => [p[0], p[1] ?? heightAt(p[0], p[2]), p[2]]);
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; legs.push({ a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), flight: i === 1 }); }
}
export const ROUTE_LEN = legs.reduce((s, l) => s + l.len, 0);
export function routePosCS(u, lateral = 0) {
  let d = clamp(u) * ROUTE_LEN;
  let i = 0;
  while (i < legs.length - 1 && d > legs[i].len) { d -= legs[i].len; i++; }
  const L = legs[i], k = clamp(d / L.len);
  const x = lerp(L.a[0], L.b[0], k), z0 = lerp(L.a[2], L.b[2], k);
  const dx = L.b[0] - L.a[0], dz = L.b[2] - L.a[2], hl = Math.hypot(dx, dz) || 1;
  const yaw = Math.atan2(dx, dz);
  // lateral: to the right of travel (on the flight, travel is −X so right = +Z… keep the outer edge −Z free)
  const rx = -dz / hl, rz = dx / hl;
  const px = x + rx * lateral, pz = z0 + rz * lateral;
  let y;
  if (L.flight) y = stairY(px) ?? lerp(L.a[1], L.b[1], k);
  else if (i === 0) y = Math.max(heightAt(px, pz), CS.y0 - 0.1);
  else y = Math.max(heightAt(px, pz), i === 2 ? CS.yTop : -1e9);
  return { pos: [px, y, pz], yaw, phase: clamp(u) * ROUTE_LEN, onFlight: L.flight };
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function bake(g, p, r = [0, 0, 0]) { _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e); _m.compose(V(...p), _q, V(1, 1, 1)); return g.applyMatrix4(_m); }
const strip = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g.index ? g : mergeVertices(g, 1e-6); };
const mergeAll = (list) => mergeGeometries(list.map(strip), false);
function mesh(geo, mat, line, parent) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.userData.line = line; parent.add(m); return m; }

export function buildCliffStair() {
  const m = archMats();
  const g = new THREE.Group(); g.name = 'cliffStair';
  const R = rng(7171);
  const steps = [], stringers = [], posts = [], moss = [];
  for (let i = 0; i < CS.n; i++) {
    const xc = CS.x0 - (i + 0.5) * CS.run, top = CS.y0 + (i + 1) * CS.rise;
    // run each block back into the rock (the face wanders ±0.6 m)
    const face = Math.max(cliffFaceZ(xc, top), cliffFaceZ(xc, top - 0.6)) + 0.35;
    const zIn = Math.max(IN, face), zOut = OUT + (R() - 0.5) * 0.04;
    const d = zIn - zOut, H = 0.42, seed = 4000 + i;
    const geo = blockGeo(CS.run + 0.05, H, d, { r: 0.035, step: 0.08, k: 3, lump: 0.006, lumpF: 4, seed, chips: 2 + (i % 3), chipD: [0.012, 0.035], chipR: [0.05, 0.12], chipPick: (p, n) => n.y > 0.25 && n.x > 0.25 });
    paintStone(geo, { base: 0x948e76, seed, moss: 0.9, mossLo: 0.5, drips: 0.25, y0: -H / 2, y1: H / 2, mossMask: (p) => smooth(0.25, 0.6, (p.z + d / 2) / d) });
    bake(geo, [xc + (R() - 0.5) * 0.01, top - H / 2 + (R() - 0.5) * 0.012, (zIn + zOut) / 2], [0, (R() - 0.5) * 0.02, (R() - 0.5) * 0.015]);
    steps.push(geo);
    // moss in the joint
    if (R() < 0.55) {
      const geoM = new THREE.SphereGeometry(1, 10, 6); geoM.scale(0.08 + R() * 0.12, 0.03, 0.05);
      bake(geoM, [xc + CS.run * 0.45, top - CS.rise + 0.01, lerp(OUT + 0.15, IN - 0.1, R())]);
      moss.push(geoM);
    }
  }
  // the outer stringer: sloped masonry blocks under the nosing line, carrying the outer edge
  const alpha = Math.PI / 4, segL = 1.4, len = Math.hypot(CS.x0 - CS.xTop, CS.yTop - CS.y0) + 0.6, nk = Math.ceil(len / segL);
  for (let k = 0; k < nk; k++) {
    const s = (k + 0.5) * (len / nk) - 0.3;
    const x = CS.x0 - s * Math.cos(alpha), y = CS.y0 + s * Math.sin(alpha) - 0.55;
    const H = 1.05, D = 0.5, seed = 5000 + k;
    const geo = blockGeo(len / nk - 0.03, H, D, { r: 0.045, step: 0.12, lump: 0.012, chips: 5, seed });
    paintStone(geo, { base: 0x86826a, seed, moss: 1.1, mossLo: 0.4, drips: 0.6, y0: -H / 2, y1: H / 2 });
    bake(geo, [x, y, OUT + D / 2 - 0.08], [0, 0, -alpha]);
    stringers.push(geo);
  }
  // a buttress at the foot
  {
    const geo = blockGeo(0.9, 0.9, CS.w + 0.3, { r: 0.05, lump: 0.015, chips: 6, seed: 5900 });
    paintStone(geo, { base: 0x8a866d, seed: 59, moss: 1.2, mossLo: 0.35, drips: 0.5 });
    bake(geo, [CS.x0 + 0.35, CS.y0 - 0.1, CS.z]);
    stringers.push(geo);
  }
  mesh(mergeAll(steps), m.stone, 0.035, g);
  mesh(mergeAll(stringers), m.stone, 0.05, g);
  if (moss.length) { const mm = new THREE.Mesh(mergeAll(moss), m.moss); mm.userData.line = 0.006; g.add(mm); }
  // rope handrail on posts along the outer edge
  const railPts = [];
  const nP = Math.ceil((CS.x0 - CS.xTop) / 1.6) + 1;
  for (let k = 0; k < nP; k++) {
    const x = lerp(CS.x0 - 0.1, CS.xTop + 0.15, k / (nP - 1));
    const y = (stairY(x) ?? CS.y0) + 0.02;
    const geo = new THREE.CylinderGeometry(0.045, 0.055, 0.95, 14, 1);
    const col = new THREE.Color(0x7a5a32).multiplyScalar(0.9 + 0.2 * R());
    const cols = new Float32Array(geo.attributes.position.count * 3);
    for (let v = 0; v < geo.attributes.position.count; v++) { cols[v * 3] = col.r; cols[v * 3 + 1] = col.g; cols[v * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    bake(geo, [x, y + 0.45, OUT + 0.12], [(R() - 0.5) * 0.06, 0, (R() - 0.5) * 0.06]);
    posts.push(geo);
    railPts.push([x, y + 0.82, OUT + 0.12]);
  }
  mesh(mergeAll(posts), m.woodY, 0.02, g);
  // sagging rope between the posts
  const rp = [];
  for (let k = 0; k < railPts.length - 1; k++) {
    const a = railPts[k], b = railPts[k + 1];
    for (let j = 0; j < 6; j++) { const u = j / 6; rp.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) - 0.08 * Math.sin(Math.PI * u), lerp(a[2], b[2], u)]); }
  }
  rp.push(railPts[railPts.length - 1]);
  mesh(ropeGeo(rp, { r: 0.022, strands: 3, col: 0x9b7f4e, col2: 0x7f6740, twist: 13 }), m.rope, 0.01, g);
  // a little lantern at the foot
  const lan = stoneLantern({ seed: 31 });
  lan.scale.setScalar(0.7);
  lan.position.set(CS.x0 + 1.25, heightAt(CS.x0 + 1.25, CS.z - 0.6), CS.z - 0.6);
  lan.rotation.y = -0.4;
  g.add(lan);
  return g;
}
