// The sea of clouds beyond the summit's edge: thousands of instanced puffs (white, lavender-shaded,
// inked at near range) with a gently rolling top, drifting. Something big can push through it.
//
//   const sea = buildCloudSea(scene)
//   sea.update(t, d = null)       — a pure function of t and d. d (all optional):
//     c (Vector3 | [x,y,z]), r, lift, push, swell   the BULGE where the crab breaks the surface (unchanged):
//         puffs within ~r of c rise by `lift` m, are shoved outward by `push`, swell by `swell`
//     churn 0..1                  the bulge's puffs roll and boil (default 1 while lift > 0)
//     vortex { c, r, amt, sink }  a slow whirl: puffs rotate about c by `amt` radians at the centre, falling
//         off over r (gaussian); `sink` m pulls the eye of the whirl down. Pass amt as a function of time
//         (e.g. 0.04 × (t − t0)) — it is an angle, not a speed.
//     bank { c:[x,y,z], w, d, h, amt, flat }  a churning wall of big puffs rising out of the sea: x in c.x ± w/2,
//         z in c.z ± d/2, stacked from the sea (c.y) up to c.y + h·amt (amt 0 = sunk out of sight). Hides a body
//         surfacing behind the cliff lip; lower amt and the bank collapses back into the sea.
//     splash { c, age, r0, speed, h, width, spray }  the crab falling back in: a ring wave of radius
//         r0 + speed·age (h m tall, `width` m wide, decaying over ~3 s) rolls outward, a crater opens in
//         the middle then fills, and `spray` (0..1) throws ~300 big puffs up and out of the ring that arc
//         and fall back (age in seconds since impact; null/negative = none)
// Spray puffs are a second InstancedMesh (sea.spray). Defaults keep the old call sea.update(t, dist) working.
import * as THREE from 'three';
import { Ink } from './ink.js';
import { L } from './layout.js';
import { fbm } from './terrain.js';
import { clamp, smooth, lerp, rng } from './kit.js';

export function buildCloudSea(scene) {
  const Y = L.cloudSea.y;
  const R = rng(77);
  const items = [];
  // near field: dense, smaller puffs; far field: big
  const addField = (x0, x1, z0, z1, step, rMin, rMax) => {
    for (let z = z0; z < z1; z += step) for (let x = x0; x < x1; x += step) {
      const jx = x + (R() - 0.5) * step, jz = z + (R() - 0.5) * step;
      const top = (fbm(jx * 0.012, jz * 0.012) - 0.5) * 9 + (fbm(jx * 0.05, jz * 0.05) - 0.5) * 3;
      const r = lerp(rMin, rMax, R());
      items.push({ x: jx, y: Y + top - r * 0.25, z: jz, r, sq: 0.55 + 0.2 * R(), rot: R() * 6.28, ph: R() * 6.28 });
    }
  };
  addField(-90, 90, 114, 240, 5.5, 4, 8);
  addField(-500, 500, 240, 900, 26, 18, 34);
  addField(-500, -90, 60, 240, 22, 14, 26);
  addField(90, 500, 60, 240, 22, 14, 26);
  const geo = new THREE.SphereGeometry(1, 32, 18);
  const mat = Ink(0xf8f6f0, { shade: 0xc7c4ee, shadeAmt: 0.7, rag: 0.5, texAmt: 0.05, texScale: 0.05, selfLit: 0.06, castInk: 0.25, line: 0.3, soft: 0.06 });
  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  inst.castShadow = false;
  inst.receiveShadow = true;
  inst.userData.line = 0.3;
  inst.frustumCulled = false;
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(inst);
  // the splash spray: big puffs flung out of the ring
  const NS = 300;
  const spray = new THREE.InstancedMesh(geo, mat, NS);
  spray.castShadow = false; spray.receiveShadow = true; spray.userData.line = 0.25; spray.frustumCulled = false;
  spray.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(spray);
  // the bank: a wall of big churning puffs (sea.bank)
  const NB = 170;
  const bank = new THREE.InstancedMesh(geo, mat, NB);
  bank.castShadow = false; bank.receiveShadow = true; bank.userData.line = 0.28; bank.frustumCulled = false;
  bank.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(bank);
  const BK = [];
  for (let i = 0; i < NB; i++) BK.push({ x: R() - 0.5, z: R() - 0.5, hf: Math.pow(R(), 0.8), r: 3.2 + R() * 3.6, ph: R() * 6.28, sp: 0.5 + R() * 0.8, sq: 0.7 + R() * 0.25, rot: R() * 6.28, lag: R() * 0.25 });
  const SPR = [];
  for (let i = 0; i < NS; i++) SPR.push({ a: (i / NS) * Math.PI * 2 + (R() - 0.5) * 0.1, rf: 0.55 + R() * 0.55, vo: 5 + R() * 11, vu: 6 + R() * 9, r0: 2.5 + R() * 3.5, grow: 1.2 + R() * 1.4, delay: R() * 0.35, rot: R() * 6.28, sq: 0.6 + R() * 0.3 });

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const xz = (c) => (c ? (Array.isArray(c) ? [c[0], c[2]] : [c.x, c.z]) : [0, 0]);
  let dist = null;
  function write(t) {
    const d = dist;
    const hasBulge = d && d.c && ((d.lift ?? 0) !== 0 || (d.push ?? 0) !== 0);
    const [bx, bz] = hasBulge ? xz(d.c) : [0, 0];
    const churn = d ? (d.churn ?? 1) : 0;
    const vx = d?.vortex, sp = d?.splash && d.splash.age >= 0 ? d.splash : null;
    const [vcx, vcz] = vx ? xz(vx.c) : [0, 0];
    const [scx, scz] = sp ? xz(sp.c) : [0, 0];
    const sR = sp ? (sp.r0 ?? 12) + (sp.speed ?? 14) * sp.age : 0, sW = sp ? sp.width ?? 9 : 1;
    const sDecay = sp ? Math.exp(-sp.age / 3.2) : 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let x = it.x + t * 0.35, y = it.y + 0.35 * Math.sin(t * 0.4 + it.ph), z = it.z;
      let sc = it.r, rot = it.rot;
      // puffs tucked under the summit (z < the lip) must never be pushed up through the ground
      const lip = smooth(L.summit.z1 + 0.5, L.summit.z1 + 9, z);
      if (vx && vx.amt) {
        const dx = x - vcx, dz = z - vcz, dd = Math.hypot(dx, dz);
        const k = Math.exp(-((dd / (vx.r ?? 60)) ** 2));
        if (k > 0.002) {
          const a = vx.amt * k, ca = Math.cos(a), sa = Math.sin(a);
          x = vcx + dx * ca - dz * sa; z = vcz + dx * sa + dz * ca;
          y -= (vx.sink ?? 0) * Math.exp(-((dd / ((vx.r ?? 60) * 0.35)) ** 2));
          rot += a;
        }
      }
      if (hasBulge) {
        const dx = x - bx, dz = z - bz, dd = Math.hypot(dx, dz);
        const k = 1 - smooth(d.r * 0.6, d.r * 1.6, dd);
        if (k > 0) {
          y += (d.lift ?? 0) * k * lip;
          const push = (d.push ?? 0) * k * lip / Math.max(dd, 1);
          x += dx * push; z += dz * push;
          sc *= 1 + 0.25 * k * (d.swell ?? 1);
          if (churn > 0 && (d.lift ?? 0) > 0) {
            y += churn * k * lip * 0.9 * Math.sin(t * 1.3 + it.ph * 3.0);
            rot += churn * k * t * 0.25;
            sc *= 1 + churn * k * 0.08 * Math.sin(t * 0.9 + it.ph);
          }
        }
      }
      if (sp) {
        const dx = x - scx, dz = z - scz, dd = Math.hypot(dx, dz);
        // the wave rolls out to sea; toward the cliff it breaks against the wall
        const w = Math.exp(-(((dd - sR) / sW) ** 2)) * sDecay * smooth(-0.35, 0.45, dd > 0.5 ? dz / dd : 1);
        const h = (sp.h ?? 12) * w;
        // crater in the middle, filling back in
        const crater = (sp.h ?? 12) * 0.7 * Math.exp(-((dd / ((sp.r0 ?? 12) * 0.9)) ** 2)) * Math.exp(-sp.age / 1.2) * smooth(0, 0.25, sp.age);
        const lip2 = smooth(L.summit.z1 + 2, L.summit.z1 + 18, z);
        y += (h - crater) * lip2;
        const out = (dd > 0.5 ? 1 / dd : 0) * h * 0.7 * lip2;
        x += dx * out; z += dz * out;
        sc *= 1 + 0.45 * w;
        rot += w * 0.6;
      }
      p.set(x, y, z);
      q.setFromAxisAngle(up, rot);
      s.set(sc * 1.25, sc * it.sq, sc);
      m.compose(p, q, s);
      inst.setMatrixAt(i, m);
    }
    inst.instanceMatrix.needsUpdate = true;
    // spray
    const spr = sp ? clamp(sp.spray ?? 1) : 0;
    spray.visible = spr > 0.001;
    if (spray.visible) {
      const g = 9.0, r0 = sp.r0 ?? 12;
      for (let i = 0; i < NS; i++) {
        const P = SPR[i];
        const a = sp.age - P.delay;
        const ca = Math.cos(P.a), sa = Math.sin(P.a);
        if (a <= 0 || i >= NS * spr || sa < -0.15) { spray.setMatrixAt(i, ZERO); continue; }
        const drag = (1 - Math.exp(-1.2 * a)) / 1.2;
        const rr = r0 * P.rf + P.vo * drag;
        const yy = Y + 2 + P.vu * a - 0.5 * g * a * a;
        const r = P.r0 * (1 + P.grow * Math.min(a, 2.5) * 0.5);
        const fall = smooth(Y - 2, Y + 4, yy) * smooth(0, 0.15, a);
        if (fall <= 0.01) { spray.setMatrixAt(i, ZERO); continue; }
        p.set(scx + ca * rr, yy, scz + sa * rr);
        if (p.z < L.summit.z1 + 14) { spray.setMatrixAt(i, ZERO); continue; }
        q.setFromAxisAngle(up, P.rot + a * 0.4);
        s.set(r * 1.2 * fall, r * P.sq * fall, r * fall);
        m.compose(p, q, s);
        spray.setMatrixAt(i, m);
      }
      spray.instanceMatrix.needsUpdate = true;
    }
  }
  write(0);
  function writeBank(t, b) {
    bank.visible = !!b && (b.amt ?? 0) > 0.001;
    if (!bank.visible) return;
    const c = Array.isArray(b.c) ? b.c : [b.c.x, b.c.y, b.c.z];
    const W = b.w ?? 40, D = b.d ?? 8, H = b.h ?? 20, amt = clamp(b.amt);
    for (let i = 0; i < NB; i++) {
      const P = BK[i];
      const a = clamp((amt - P.lag * (1 - amt)) / (1 - P.lag * 0.5));
      // puffs higher in the stack rise later and sink first; the top of the wall boils
      const hk = P.hf * H * a;
      const yy = c[1] + hk + Math.sin(t * 0.9 * P.sp + P.ph) * 0.8 - (1 - a) * 6;
      const r = P.r * (0.75 + 0.5 * P.hf) * (0.4 + 0.6 * a) * (1 + 0.08 * Math.sin(t * 0.7 + P.ph));
      if (yy < c[1] - 4 || r < 0.3) { bank.setMatrixAt(i, ZERO); continue; }
      p.set(c[0] + P.x * W + Math.sin(t * 0.3 + P.ph) * 0.8, yy, c[2] + P.z * D);
      q.setFromAxisAngle(up, 0.25 * Math.sin(P.rot + t * 0.12 * P.sp));
      s.set(r * 1.2, r * P.sq, r * (b.flat ?? 1));
      m.compose(p, q, s);
      bank.setMatrixAt(i, m);
    }
    bank.instanceMatrix.needsUpdate = true;
  }
  writeBank(0, null);
  return {
    inst, spray, bank, mat,
    // d = { c, r, lift, push, swell, churn, vortex, splash } or null
    update(t, d = null) { dist = d; write(t); writeBank(t, d?.bank ?? null); },
  };
}
