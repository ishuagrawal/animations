// Hand props.
//   sweetPotato(len, rad) — Lauren's yaki-imo from her avatar: a big plump teardrop with deep maroon skin, broken
//       open at the top into a jagged, crumbly golden crown. Group origin = where her hands hold it.
//       FRAME: the group keeps the old contract (film.js rotates it as if its length ran along +X with the
//       open side at +Y); inside, the body is tilted so that under the film's hug placement
//       (rotation (0, yaw + π/2, 0.55)) the potato stands UPRIGHT, crown up and a little forward-out, bottom
//       toward her right — the avatar's hold. Other placements (z 0.3 … 1.1) keep it roughly upright.
//       userData.flesh = the flesh mesh. userData.body = the tilted inner group.
//   steam() — the avatar's grey curly steam line (three wisps); userData.update(t, amt).
//   bracelet(r) — Tibo's 28-bead reset bracelet (kept; superseded by the reset button). userData.set(count, glow).
//   resetButton() — Tibo's reset box: brushed-steel box, flip cover, big orange dome, 28 lamp beads.
//       userData.set({ count, coverOpen, press, glow }).
//   miniResetButton() — a ~3.5 cm version for the advent chest (same set() API, no lamps).
//   adventChest() — a 0.55 m kusuri-dansu with 4 × 7 = 28 numbered drawers. userData.set({ open }),
//       userData.drawerFront(i, out?).
import * as THREE from 'three';
import { Ink, Wash } from './ink.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash, TAU, lerp, clamp, rboxGeo, canvasTex } from './kit.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function geoFrom(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function finish(m, line) { m.castShadow = true; m.receiveShadow = true; m.userData.line = line; return m; }
const vnoise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u); };

// ============================================================================ sweet potato
// the world direction the crown should point under the film's hug placement (yaw 0): up, a touch to her
// left and forward (away from her chin)
const HUG_EULER = new THREE.Euler(0, Math.PI / 2, 0.55);
const CROWN_DIR = V3(0.3, 0.92, 0.25).normalize();
export function sweetPotato(len = 0.2, rad = 0.05) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  // orient: inner +Y (crown) = hugRot⁻¹ · CROWN_DIR
  const qh = new THREE.Quaternion().setFromEuler(HUG_EULER);
  const a = CROWN_DIR.clone().applyQuaternion(qh.clone().invert());
  body.quaternion.setFromUnitVectors(V3(0, 1, 0), a);
  const H = len * 1.1;           // overall height (the avatar's potato is big: ≈ 0.3 m for the film's 0.27)
  const R = rad * 1.35;          // plump
  const yRim = H * 0.86;         // the broken top edge of the skin
  const y0 = -H * 0.62;          // the hands hold it a little above the middle: origin sits 62% up
  // ---- skin: a knobbly teardrop, widest near the top, a rounded point at the bottom, jagged broken rim
  const NU = 72, NV = 46;
  const prof = (v) => { // v 0 (bottom tip) → 1 (rim)
    const lo = Math.pow(Math.sin(Math.min(1, v / 0.74) * Math.PI / 2), 0.78);
    return lo * (1 - 0.06 * Math.max(0, (v - 0.74) / 0.26)) * (1 + 0.035 * Math.sin(v * 13.0 + 1.0));
  };
  const rimY = (th) => { const u = (th / TAU) * 13, f = u - Math.floor(u); return yRim + H * (0.05 * Math.abs(f - 0.5) * 2 - 0.02 + 0.02 * (hash(Math.floor(u) + 3) - 0.5)); };
  const sp = [], si = [];
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    for (let i = 0; i <= NU; i++) {
      const th = (i / NU) * TAU;
      const top = rimY(th);
      const y = lerp(0, top, v);
      const r = R * prof(y / yRim) * (1 + 0.045 * (vnoise(th * 3.1 + y * 40) - 0.5) + 0.03 * Math.sin(th * 3 + y * 9));
      sp.push(Math.cos(th) * r, y + y0, Math.sin(th) * r * 0.93);
    }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const p = j * (NU + 1) + i, q = p + NU + 1; si.push(p, q, p + 1, q, q + 1, p + 1); }
  const skin = finish(new THREE.Mesh(geoFrom(sp, si), Ink(0x8a2c42, { tex: 'wood', texAmt: 0.13, texScale: 30, texCol: 0x4a1222, side: THREE.DoubleSide, hi: 0.12, shade: 0xd8b8d8 })), 0.006);
  body.add(skin);
  // root scars: short dark hatch marks on the skin (the avatar's little ink dashes)
  const scarM = Ink(0x5a1a2a, { line: 0 });
  const scarG = new THREE.CapsuleGeometry(0.0012, 0.008, 2, 6);
  for (let k = 0; k < 16; k++) {
    const th = hash(k * 7.3) * TAU, v = 0.12 + 0.6 * hash(k * 3.1 + 1);
    const y = v * yRim, r = R * prof(v) * 1.005;
    const m = new THREE.Mesh(scarG, scarM);
    m.position.set(Math.cos(th) * r, y + y0, Math.sin(th) * r * 0.93);
    m.lookAt(m.position.clone().multiplyScalar(2).setY(m.position.y));
    m.rotateZ(hash(k) * 3);
    m.scale.setScalar(H / 0.27);
    m.layers.set(2);
    body.add(m);
  }
  // ---- flesh: a low crumbly dome filling the broken top, crowned by faceted golden shards (each gets its
  // own ink edges, like the avatar's jagged crown)
  const NR = 14, NT = 72;
  const fp = [], fi = [];
  const rimR = (th) => R * prof(1) * 0.95;
  const domeH = (rho) => H * 0.05 * (1 - rho * rho);
  for (let j = 0; j <= NR; j++) {
    const rho = j / NR;
    for (let i = 0; i <= NT; i++) {
      const th = (i / NT) * TAU;
      const rr = rimR(th) * rho;
      const crumb = 1 + 0.05 * (hash(i * 13.1 + j * 7.7) - 0.5) * rho;
      fp.push(Math.cos(th) * rr * crumb, rimY(th) - H * 0.012 + domeH(rho) + y0, Math.sin(th) * rr * 0.93 * crumb);
    }
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NT; i++) { const p = j * (NT + 1) + i, q = p + NT + 1; fi.push(p, p + 1, q, q, p + 1, q + 1); }
  const dome = geoFrom(fp, fi).toNonIndexed();
  const parts = [dome];
  const shardSpec = [];
  for (let k = 0; k < 12; k++) shardSpec.push([((k + 0.35 * hash(k + 9)) / 12) * TAU, 0.76 + 0.1 * hash(k * 2.7), 0.085 + 0.045 * hash(k * 5.1), 0.24 + 0.05 * hash(k * 3.3), 0.3]);
  for (let k = 0; k < 6; k++) shardSpec.push([((k + 0.5) / 6) * TAU + 0.4, 0.3 + 0.18 * hash(k * 1.3), 0.11 + 0.05 * hash(k * 8.1), 0.28, 0.12]);
  const jit = (x, y, z, s) => hash(Math.round(x * 1e4) * 0.37 + Math.round(y * 1e4) * 1.13 + Math.round(z * 1e4) * 2.71 + s) - 0.5;
  shardSpec.forEach(([th, rho, hk, rk, tilt], k) => {
    const sg = new THREE.ConeGeometry(R * rk, H * hk, 5, 1);
    const pa = sg.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      pa.setXYZ(i, x + R * 0.06 * jit(x, y, z, k), y + H * 0.012 * jit(z, x, y, k + 5), z + R * 0.06 * jit(y, z, x, k + 9));
    }
    sg.rotateY(hash(k * 4.1) * TAU);
    sg.translate(0, H * hk * 0.5, 0);
    sg.rotateX(tilt * (0.6 + 0.4 * hash(k)));      // lean outward
    sg.rotateY(-th + Math.PI / 2);
    const rr = rimR(th) * rho;
    sg.translate(Math.cos(th) * rr, rimY(th) - H * 0.02 + domeH(rho) + y0, Math.sin(th) * rr * 0.93);
    const ng = sg.toNonIndexed();
    ng.deleteAttribute('uv'); ng.deleteAttribute('normal');
    parts.push(ng);
  });
  for (const q of parts) { if (q.attributes.uv) q.deleteAttribute('uv'); if (q.attributes.normal) q.deleteAttribute('normal'); }
  // per-part colour: golden, a few deeper amber shards
  const cols = [];
  parts.forEach((q, k) => {
    const c = new THREE.Color(k === 0 ? 0xf3c23c : [0xf8d24c, 0xf5c63a, 0xfbd95a, 0xf0b52e][k % 4]);
    for (let i = 0; i < q.attributes.position.count; i++) cols.push(c.r, c.g, c.b);
  });
  const fg = mergeGeometries(parts);
  fg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  fg.computeVertexNormals();
  const flesh = finish(new THREE.Mesh(fg, Ink(0xffffff, { vertexColors: true, tex: 'stone', texAmt: 0.12, texScale: 70, texCol: 0xe08a24, side: THREE.DoubleSide, hi: 0.18, selfLit: 0.14, shade: 0xffd090, shadeAmt: 0.55 })), 0.0035);
  body.add(flesh);
  // orange crumbs scattered on the crown
  const crumbG = new THREE.IcosahedronGeometry(1, 0);
  const crumbM = Ink(0xf09a2c, { line: 0, selfLit: 0.1 });
  for (let k = 0; k < 18; k++) {
    const th = hash(k * 4.7 + 1) * TAU, rho = Math.sqrt(hash(k * 2.3 + 5)) * 0.9;
    const m = new THREE.Mesh(crumbG, crumbM);
    m.position.set(Math.cos(th) * rimR(th) * rho, rimY(th) - H * 0.01 + domeH(rho) + y0 + 0.002, Math.sin(th) * rimR(th) * rho * 0.93);
    m.scale.setScalar(H * (0.008 + 0.008 * hash(k)));
    m.rotation.set(k, k * 2, k * 3);
    m.layers.set(2);
    body.add(m);
  }
  g.userData.flesh = flesh;
  g.userData.body = body;
  g.userData.crownTop = V3(0, yRim + H * 0.12 + y0, 0);
  return g;
}

// ============================================================================ steam
// the avatar's steam: soft grey curly lines rising, looping once, fading. The wisps stand up in the WORLD
// whatever the potato's tilt (update() counter-rotates against the parent; yaw follows the holder: parent
// rotation.y − π/2, as film.js sets it) and drift up beside the potato, on the holder's right.
const _qp = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0);
export function steam() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xbdbab5, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const ink = new THREE.MeshBasicMaterial({ color: 0x6f6b66, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  const curls = [];
  // a tapered tube (thick at the base, thin at the tip) along a curve
  const taperTube = (curve, r0, r1, seg = 96, rs = 8) => {
    const pos = [], idx = [];
    const frames = curve.computeFrenetFrames(seg, false);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, P = curve.getPointAt(u), N = frames.normals[i], Bn = frames.binormals[i];
      const r = lerp(r0, r1, u) * Math.min(1, u * 12 + 0.25);
      for (let j = 0; j <= rs; j++) {
        const a = (j / rs) * TAU;
        pos.push(P.x + (N.x * Math.cos(a) + Bn.x * Math.sin(a)) * r, P.y + (N.y * Math.cos(a) + Bn.y * Math.sin(a)) * r, P.z + (N.z * Math.cos(a) + Bn.z * Math.sin(a)) * r);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return geoFrom(pos, idx);
  };
  for (let k = 0; k < 2; k++) {
    const pts = [];
    for (let i = 0; i <= 70; i++) {
      const u = i / 70;
      // the avatar's steam: a wavy line rising and drifting outward, one small curl two-thirds up
      const loop = Math.exp(-(((u - 0.62) / 0.09) ** 2));
      const a = (u - 0.62) * TAU * 5.5;
      const x = 0.014 * Math.sin(u * TAU * 1.4 + k * 1.7) - 0.03 * u + 0.011 * loop * Math.sin(a);
      const y = u * 0.13 + 0.009 * loop * (Math.cos(a) - 1);
      pts.push(V3(x + k * 0.026 - 0.15, y - 0.01, 0.005 * Math.sin(u * 9 + k) + 0.01));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(taperTube(curve, 0.0075, 0.0022), mat);
    const tube2 = new THREE.Mesh(taperTube(curve, 0.0092, 0.0034), ink);
    tube.layers.set(1); tube2.layers.set(1);
    tube2.renderOrder = 1; tube.renderOrder = 2;
    const c = new THREE.Group(); c.add(tube2, tube);
    g.add(c);
    curls.push(c);
  }
  g.userData.update = (t, amt = 1) => {
    const par = g.parent;
    if (par) {
      _qy.setFromAxisAngle(_Y, par.rotation.y - Math.PI / 2);
      g.quaternion.copy(_qp.copy(par.quaternion).invert()).multiply(_qy);
    }
    curls.forEach((c, k) => {
      const ph = (t * 0.45 + k / 2) % 1;
      c.position.y = ph * 0.05;
      c.scale.setScalar((0.75 + ph * 0.5) * amt);
      c.rotation.y = 0.4 * Math.sin(t * 0.7 + k);
      const f = Math.sin(Math.PI * ph) * amt;
      c.children[0].material.opacity = 0.7 * f; c.children[1].material.opacity = 0.9 * f;
    });
  };
  return g;
}

// ============================================================================ bracelet (kept, unused by the film now)
// 28 polished dark-wood beads on a red cord with one gold reset bead; each bead can be spent
export function bracelet(r = 0.034) {
  const g = new THREE.Group();
  const N = 28;
  const br = Math.min(0.0055, (Math.PI * r / N) * 0.96);
  const beadMat = Ink(0x5a3420, { tex: 'wood', texAmt: 0.12, texScale: 120, texCol: 0x2a140a, hi: 0.45, selfLit: 0.04 });
  const goldMat = Ink(0xe0b04a, { hi: 0.5, selfLit: 0.15 });
  const geo = new THREE.SphereGeometry(br, 16, 12);
  const beads = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const m = new THREE.Mesh(geo, i === 0 ? goldMat : beadMat);
    m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    if (i === 0) m.scale.setScalar(1.25);
    finish(m, 0.003);
    g.add(m);
    beads.push(m);
  }
  const cord = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0014, 6, 96), Ink(0x8a2a1a, { line: 0.0 }));
  cord.rotation.x = Math.PI / 2;
  cord.layers.set(2);
  g.add(cord);
  g.userData.beads = beads;
  g.userData.set = (count, glow = 0) => {
    beads.forEach((b, i) => { b.visible = i < count; });
    beadMat.userData.u.uSelfLit.value = 0.04 + glow;
    goldMat.userData.u.uSelfLit.value = 0.15 + glow;
  };
  return g;
}

// ============================================================================ reset button
// Tibo's reset box. Origin = bottom centre of the box. UP = +Y (the dome), FRONT = +Z (the RESET plate;
// the flip cover hinges at the back edge, −Z, and opens up and back). Size 0.11 (x) × 0.05 (y) × 0.09 (z).
function resetLabelTex() {
  return canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = '#f1e7cf'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#1a1210'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = '#1a1210'; c.font = '700 44px "Hiragino Sans", "Helvetica Neue", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('RESET', w / 2, h / 2 + 2);
  });
}
function buildReset(o = {}) {
  const S = o.scale ?? 1, lamps = o.lamps ?? true, N = 28;
  const g = new THREE.Group();
  const W = 0.11 * S, Hh = 0.05 * S, D = 0.09 * S;
  const steel = Ink(0xbfc4ca, { tex: 'paint', texAmt: 0.04, texScale: 60, hi: 0.55, shade: 0xb0b8d0, selfLit: 0.03 });
  const steelDark = Ink(0x7d838b, { hi: 0.3 });
  const orange = Ink(0xff6a1a, { hi: 0.55, selfLit: 0.12, shade: 0xffb080, shadeAmt: 0.7 });
  const L = (x) => x * (S < 0.5 ? 0.6 : 1);
  // box with bevels
  const boxM = finish(new THREE.Mesh(rboxGeo(W, Hh, D, 0.008 * S, 4), steel), L(0.006));
  boxM.position.y = Hh / 2; g.add(boxM);
  // a raised top plate
  const plate = finish(new THREE.Mesh(rboxGeo(W * 0.9, 0.006 * S, D * 0.86, 0.003 * S, 3), steelDark), L(0.004));
  plate.position.y = Hh + 0.002 * S; g.add(plate);
  // screws at the corners
  if (S > 0.5) {
    const sg = new THREE.SphereGeometry(0.0042 * S, 12, 8, 0, TAU, 0, Math.PI / 2);
    const slot = new THREE.BoxGeometry(0.006 * S, 0.0012 * S, 0.0011 * S);
    const slotM = Ink(0x2a2a2c, { line: 0 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const m = finish(new THREE.Mesh(sg, steel), 0.003);
      m.position.set(sx * W * 0.4, Hh + 0.005 * S, sz * D * 0.37); g.add(m);
      const s = new THREE.Mesh(slot, slotM); s.position.copy(m.position).y += 0.0038 * S; s.rotation.y = sx * sz * 0.7; s.layers.set(2); g.add(s);
    }
    // front label
    const lab = finish(new THREE.Mesh(new THREE.PlaneGeometry(W * 0.62, 0.016 * S), Ink(0xffffff, { map: resetLabelTex(), line: 0.002 })), 0.002);
    lab.position.set(0, Hh * 0.5, D / 2 + 0.0006); g.add(lab);
  }
  // collar + dome
  const top = Hh + 0.005 * S;
  const collar = finish(new THREE.Mesh(new THREE.CylinderGeometry(0.029 * S, 0.031 * S, 0.008 * S, 48), steelDark), L(0.004));
  collar.position.y = top + 0.004 * S; g.add(collar);
  const domeG = new THREE.SphereGeometry(0.025 * S, 48, 20, 0, TAU, 0, Math.PI / 2);
  domeG.scale(1, 0.72, 1);
  const dome = finish(new THREE.Mesh(domeG, orange), L(0.005));
  const domeBase = top + 0.007 * S;
  dome.position.y = domeBase; g.add(dome);
  // a painted highlight on the dome
  const hl = new THREE.Mesh(new THREE.CircleGeometry(0.006 * S, 20), new THREE.MeshBasicMaterial({ color: 0xfff1df, transparent: true, opacity: 0.9, depthWrite: false }));
  hl.scale.set(1.4, 0.7, 1); hl.layers.set(1);
  const hlPivot = new THREE.Group(); dome.add(hlPivot);
  hl.position.set(-0.009 * S, 0.0152 * S, 0.006 * S); hl.lookAt(V3(-0.04, 0.06, 0.04).multiplyScalar(S)); hlPivot.add(hl);
  // lamps: a ring of 28 beads around the dome
  const lampsArr = [];
  let litM, offM;
  if (lamps) {
    litM = Ink(0xffe7a8, { hi: 0.3, selfLit: 0.75 });
    offM = Ink(0x3a3a3c, { hi: 0.2 });
    const lg = new THREE.SphereGeometry(0.0033 * S, 12, 8);
    for (let i = 0; i < N; i++) {
      const a = Math.PI / 2 - (i / N) * TAU;      // lamp 0 at the front centre, counting clockwise seen from above
      const m = finish(new THREE.Mesh(lg, litM), 0.0025);
      m.position.set(Math.cos(a) * 0.0385 * S, top + 0.0012 * S, Math.sin(a) * 0.0385 * S * 0.92);
      g.add(m); lampsArr.push(m);
    }
  }
  // flip cover: a silver frame with a clear top, hinged at the back edge
  const hinge = new THREE.Group();
  hinge.position.set(0, top + 0.002 * S, -0.036 * S);
  g.add(hinge);
  const cw = 0.07 * S, ch = 0.03 * S, cd = 0.072 * S;
  const frameM = Ink(0xd2d6db, { hi: 0.55 });
  const bars = [[cw, 0.0035 * S, 0.0035 * S, 0, ch, 0], [cw, 0.0035 * S, 0.0035 * S, 0, ch, cd], [0.0035 * S, 0.0035 * S, cd, -cw / 2, ch, cd / 2], [0.0035 * S, 0.0035 * S, cd, cw / 2, ch, cd / 2],
    [0.0035 * S, ch, 0.0035 * S, -cw / 2, ch / 2, cd], [0.0035 * S, ch, 0.0035 * S, cw / 2, ch / 2, cd], [0.0035 * S, ch, 0.0035 * S, -cw / 2, ch / 2, 0], [0.0035 * S, ch, 0.0035 * S, cw / 2, ch / 2, 0]];
  for (const [bw, bh, bd, x, y, z] of bars) {
    const m = finish(new THREE.Mesh(rboxGeo(bw, bh, bd, Math.min(bw, bh, bd) * 0.45, 2), frameM), L(0.003));
    m.position.set(x, y, z); hinge.add(m);
  }
  const glassM = new THREE.MeshBasicMaterial({ color: 0xdff0ff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
  for (const [pw, ph, x, y, z, rx, ry] of [[cw, cd, 0, ch, cd / 2, -Math.PI / 2, 0], [cw, ch, 0, ch / 2, cd, 0, 0], [cd, ch, -cw / 2, ch / 2, cd / 2, 0, Math.PI / 2], [cd, ch, cw / 2, ch / 2, cd / 2, 0, Math.PI / 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), glassM);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.layers.set(1); hinge.add(m);
  }
  const pin = finish(new THREE.Mesh(new THREE.CylinderGeometry(0.003 * S, 0.003 * S, cw + 0.008 * S, 12), steelDark), 0.003);
  pin.rotation.z = Math.PI / 2; pin.position.y = 0.0015 * S; hinge.add(pin);
  g.userData.set = ({ count = N, coverOpen = 0, press = 0, glow = 0 } = {}) => {
    hinge.rotation.x = -clamp(coverOpen) * 1.95;
    dome.position.y = domeBase - clamp(press) * 0.006 * S;
    dome.scale.y = 1 - 0.12 * clamp(press);
    orange.userData.u.uSelfLit.value = 0.12 + 0.9 * glow;
    if (lamps) {
      lampsArr.forEach((m, i) => { m.material = i < count ? litM : offM; });
      litM.userData.u.uSelfLit.value = 0.75 + 0.8 * glow;
    }
  };
  g.userData.set({});
  g.userData.dome = dome;
  g.userData.size = [W, Hh, D];
  return g;
}
export function resetButton() { return buildReset({ scale: 1, lamps: true }); }
export function miniResetButton() { return buildReset({ scale: 0.32, lamps: false }); }

// ============================================================================ advent chest
// A kusuri-dansu (medicine chest), 0.55 m tall: 4 columns × 7 rows of drawers, dark lacquered wood with the
// game's black stipple, iron ring pulls and corner irons, little paper number labels 1–28.
// Origin = bottom centre; FRONT = +Z; UP = +Y. Drawer i (0-based) = number i+1, reading order from the top
// left (row = floor(i / 4) from the top, column = i % 4 from her left… i.e. from −X to +X).
// userData.set({ open: Float32Array(28) }) slides each drawer out 0..1 (≈ 0.17 m); userData.drawerFront(i, out)
// returns the world position of drawer i's front face centre (call after updateMatrixWorld).
export function adventChest() {
  const g = new THREE.Group();
  const Wd = 0.44, Ht = 0.55, Dp = 0.26, base = 0.045, topT = 0.022, side = 0.022, div = 0.01;
  const COLS = 4, ROWS = 7;
  const wood = Ink(0x4a2a18, { tex: 'wood', texAmt: 0.16, texScale: 9, texCol: 0x120804, hi: 0.08 });
  const woodFront = Ink(0x5e3720, { tex: 'wood', texAmt: 0.14, texScale: 11, texCol: 0x140904, hi: 0.1 });
  const inner = Ink(0x8a6a48, { tex: 'wood', texAmt: 0.1, texScale: 14, texCol: 0x3a2412 });
  const iron = Ink(0x1d1b1a, { hi: 0.25 });
  const add = (geo, m, x, y, z, line = 0.006, rot) => { const mm = finish(new THREE.Mesh(geo, m), line); mm.position.set(x, y, z); if (rot) mm.rotation.set(...rot); g.add(mm); return mm; };
  // carcass
  add(rboxGeo(Wd + 0.02, topT, Dp + 0.02, 0.006, 3), wood, 0, Ht - topT / 2, 0, 0.012);
  add(rboxGeo(Wd, base, Dp, 0.006, 3), wood, 0, base / 2, 0, 0.012);
  for (const sx of [-1, 1]) add(rboxGeo(side, Ht - topT - base, Dp, 0.004, 2), wood, sx * (Wd / 2 - side / 2), base + (Ht - topT - base) / 2, 0, 0.01);
  add(new THREE.BoxGeometry(Wd - 2 * side, Ht - topT - base, 0.01), wood, 0, base + (Ht - topT - base) / 2, -Dp / 2 + 0.005, 0.008);
  const iw = Wd - 2 * side, ih = Ht - topT - base;
  const cw = (iw - (COLS - 1) * div) / COLS, rh = (ih - (ROWS - 1) * div) / ROWS;
  // dividers (the face frame)
  for (let c = 1; c < COLS; c++) add(new THREE.BoxGeometry(div, ih, Dp - 0.01), wood, -iw / 2 + c * (cw + div) - div / 2, base + ih / 2, 0.005, 0.005);
  for (let r = 1; r < ROWS; r++) add(new THREE.BoxGeometry(iw, div, Dp - 0.01), wood, 0, base + r * (rh + div) - div / 2, 0.005, 0.005);
  // corner irons on the carcass front
  for (const sx of [-1, 1]) for (const sy of [0, 1]) {
    const m = add(new THREE.BoxGeometry(0.05, 0.004, 0.003), iron, sx * (Wd / 2 - 0.025), sy ? Ht - topT - 0.002 : base + 0.002, Dp / 2 + 0.003, 0.003);
    const m2 = add(new THREE.BoxGeometry(0.004, 0.05, 0.003), iron, sx * (Wd / 2 - 0.002), sy ? Ht - topT - 0.025 : base + 0.025, Dp / 2 + 0.003, 0.003);
  }
  // number labels atlas
  const labels = canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = '#efe4c8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1c120c'; c.font = '700 40px "Hiragino Mincho ProN", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 28; i++) { const cx = (i % 7) * (w / 7) + w / 14, cy = Math.floor(i / 7) * (h / 4) + h / 8; c.fillText(String(i + 1), cx, cy + 2); c.strokeStyle = '#8a3a22'; c.lineWidth = 3; c.strokeRect(cx - w / 14 + 6, cy - h / 8 + 6, w / 7 - 12, h / 4 - 12); }
  });
  const labelMat = Ink(0xffffff, { map: labels, line: 0 });
  const ringG = new THREE.TorusGeometry(0.0085, 0.0018, 8, 28);
  const plateG = new THREE.CylinderGeometry(0.008, 0.008, 0.002, 18);
  const drawers = [];
  const dd = Dp - 0.03;
  for (let i = 0; i < 28; i++) {
    const r = Math.floor(i / COLS), c = i % COLS;
    const x = -iw / 2 + c * (cw + div) + cw / 2;
    const y = base + ih - r * (rh + div) - rh / 2;
    const dr = new THREE.Group();
    dr.position.set(x, y, 0);
    g.add(dr);
    const fw = cw - 0.004, fh = rh - 0.004;
    const front = finish(new THREE.Mesh(rboxGeo(fw, fh, 0.014, 0.0025, 2), woodFront), 0.005);
    front.position.z = Dp / 2 - 0.007; dr.add(front);
    // the drawer box behind its front
    for (const [w, h, d, px, py, pz] of [[fw - 0.004, 0.005, dd, 0, -fh / 2 + 0.0025, Dp / 2 - 0.014 - dd / 2], [0.005, fh * 0.7, dd, -fw / 2 + 0.0045, -fh * 0.15, Dp / 2 - 0.014 - dd / 2], [0.005, fh * 0.7, dd, fw / 2 - 0.0045, -fh * 0.15, Dp / 2 - 0.014 - dd / 2], [fw - 0.004, fh * 0.7, 0.005, 0, -fh * 0.15, Dp / 2 - 0.014 - dd]]) {
      const m = finish(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), inner), 0.004); m.position.set(px, py, pz); dr.add(m);
    }
    // iron pull: a round plate with a hanging ring
    const pl = finish(new THREE.Mesh(plateG, iron), 0.003); pl.rotation.x = Math.PI / 2; pl.position.set(0, fh * 0.08, Dp / 2 + 0.001); dr.add(pl);
    const ring = finish(new THREE.Mesh(ringG, iron), 0.003); ring.position.set(0, fh * 0.08 - 0.0075, Dp / 2 + 0.003); ring.rotation.x = 0.25; dr.add(ring);
    // paper number label (upper left of the front)
    const lg = new THREE.PlaneGeometry(0.022, 0.013);
    const uv = lg.attributes.uv;
    const u0 = (i % 7) / 7, v0 = 1 - (Math.floor(i / 7) + 1) / 4;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / 7, v0 + uv.getY(k) / 4);
    const lab = new THREE.Mesh(lg, labelMat); lab.position.set(-fw / 2 + 0.016, fh / 2 - 0.011, Dp / 2 + 0.0005); lab.layers.set(2); dr.add(lab);
    dr.userData.frontLocal = V3(0, 0, Dp / 2);
    drawers.push(dr);
  }
  const OUT = 0.17;
  g.userData.drawers = drawers;
  g.userData.set = ({ open } = {}) => { drawers.forEach((d, i) => { d.position.z = clamp(open?.[i] ?? 0) * OUT; }); };
  g.userData.drawerFront = (i, out = new THREE.Vector3()) => { const d = drawers[i]; d.updateWorldMatrix(true, false); return out.copy(d.userData.frontLocal).applyMatrix4(d.matrixWorld); };
  g.userData.drawerInside = (i, out = new THREE.Vector3()) => { const d = drawers[i]; d.updateWorldMatrix(true, false); return out.set(0, -rh / 2 + 0.006, Dp / 2 - 0.014 - dd * 0.35).applyMatrix4(d.matrixWorld); };
  g.userData.size = [Wd + 0.02, Ht, Dp + 0.02];
  return g;
}
