// Particles: one InstancedMesh pool per type. Each particle is analytic in tau = t - t0 and depends only on
// (tau, item.seed, particle index, item fields), so frames can render in any order. Unused instances are
// skipped through mesh.count. Sprites are camera-facing quads with a per-instance alpha attribute.
import * as THREE from 'three';
import { clamp, prog, smoothstep, outBack, outQuad, TAU } from '../core/ease.js';

const CAP = 400;             // instances per type
const G = -9.8;              // gravity (m/s^2)
const PI = Math.PI;
const CONF_DRAG = 2.6;       // confetti air drag (1/s)
const CONF_G = -1.4;         // confetti gravity: terminal speed ~0.54 m/s, so it flutters
const LIFE = { confetti: 3.0, sand: 0.9, dust: 0.9, sparkle: 0.8, shards: 2.4, petals: 6.0, glowmotes: 3.0, speedlines: 0.45 };
const ORIGIN = [0, 0, 0];

const PALETTE = ['#EF476F', '#FF9F1C', '#FFD166', '#06D6A0', '#2EC4B6', '#4CC9F0', '#7B6CF6', '#F28DA8'].map((h) => new THREE.Color(h));
const SAND = new THREE.Color('#E9C98F');
const SPARK = new THREE.Color('#FFF2B0').multiplyScalar(2.8);   // HDR: blooms
const GOLD = new THREE.Color('#FFD27A').multiplyScalar(2.6);    // HDR: blooms
const SPEEDC = new THREE.Color('#FFF6E0').multiplyScalar(2.2);  // HDR: blooms
const PINK_A = new THREE.Color('#FFC3D3');
const PINK_B = new THREE.Color('#FF9FBD');
const CREAM = new THREE.Color('#FFF6E5');
const TAN = new THREE.Color('#D9C3A0');

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _qd = new THREE.Quaternion();
const _camQ = new THREE.Quaternion();
const _e = new THREE.Euler(), _c = new THREE.Color(), _n = new THREE.Vector3();
const AZ = new THREE.Vector3(0, 0, 1);

// Deterministic hash of (seed, index, channel) -> [0, 1). Integer mix, no Math.random.
function h01(seed, i, k) {
  let x = Math.imul((seed * 1000) | 0, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca77) ^ Math.imul(k + 7, 0xc2b2ae3d);
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function canvasTexture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  draw(c.getContext('2d'));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Lumpy soft puff (fixed blob layout, so it is deterministic).
const puffTex = canvasTexture((g) => {
  for (const [x, y, r] of [[64, 64, 44], [44, 58, 30], [84, 60, 30], [60, 44, 28], [70, 82, 26], [46, 84, 22]]) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
});

// Four-point twinkle: glow core plus two thin spikes.
const starTex = canvasTexture((g) => {
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 40);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  const spike = (horizontal) => {
    const gr = horizontal ? g.createLinearGradient(0, 0, 128, 0) : g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    if (horizontal) g.fillRect(0, 62, 128, 4); else g.fillRect(62, 0, 4, 128);
  };
  spike(true);
  spike(false);
});

const glowTex = canvasTexture((g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
});

function spriteMaterial(map, blending) {
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide });
  // Per-instance alpha from the aAlpha attribute (MeshBasic has no per-instance opacity).
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aAlpha;\nvarying float vAlpha;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvAlpha = aAlpha;');
    sh.fragmentShader = 'varying float vAlpha;\n' +
      sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.a *= vAlpha;');
  };
  mat.customProgramCacheKey = () => 'fx-alpha-sprite';
  return mat;
}

// Eggshell fragment: an icosahedron flattened into a shallow shard. Cream on the outside, tan underneath.
// Jitter depends only on each vertex's position, so duplicated corners stay welded.
function shardGeometry() {
  const g = new THREE.IcosahedronGeometry(0.024, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = (Math.round(x * 1e4) * 73856093) ^ (Math.round(y * 1e4) * 19349663) ^ (Math.round(z * 1e4) * 83492791);
    const j = (k) => (h01(11, key, k) - 0.5) * 0.008;
    p.setXYZ(i, x + j(0), y * 0.38 + j(1), z + j(2));
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  const n = flat.attributes.normal;
  const rgb = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const col = n.getY(i) > 0 ? CREAM : TAN;
    rgb[i * 3] = col.r; rgb[i * 3 + 1] = col.g; rgb[i * 3 + 2] = col.b;
  }
  flat.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  g.dispose();
  return flat;
}

// Sakura petal: two lobes and a small notch at the top, centred on its origin.
function petalGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-0.024, 0.008, -0.022, 0.040, -0.006, 0.036);
  s.quadraticCurveTo(0, 0.029, 0.006, 0.036);
  s.bezierCurveTo(0.022, 0.040, 0.024, 0.008, 0, 0);
  const g = new THREE.ShapeGeometry(s, 8);
  g.center();
  return g;
}

export function createParticles(scene) {
  const root = new THREE.Group();
  root.name = 'particles';
  scene.add(root);

  function makePool(geometry, material, { alpha = false, receive = false } = {}) {
    const mesh = new THREE.InstancedMesh(geometry, material, CAP);
    mesh.count = 0;
    mesh.frustumCulled = false;   // instances spread over the whole stage
    mesh.castShadow = false;      // particles never cast shadows
    mesh.receiveShadow = receive;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instance colour starts white so pools that never set colours (shards) render with their vertex colours.
    const col = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3);
    col.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = col;
    let aAlpha = null;
    if (alpha) {
      aAlpha = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1);
      aAlpha.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aAlpha', aAlpha);
    }
    root.add(mesh);
    return { mesh, aAlpha, used: 0 };
  }

  const P = {
    confetti: makePool(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, metalness: 0 }), { receive: true }),
    sand: makePool(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), { receive: true }),
    dust: makePool(new THREE.PlaneGeometry(1, 1),
      spriteMaterial(puffTex, THREE.NormalBlending), { alpha: true }),
    sparkle: makePool(new THREE.PlaneGeometry(1, 1),
      spriteMaterial(starTex, THREE.AdditiveBlending), { alpha: true }),
    shards: makePool(shardGeometry(),
      new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#FFFFFF'), side: THREE.DoubleSide }),
      { receive: true }),
    petals: makePool(petalGeometry(),
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, metalness: 0 }), { receive: true }),
    glowmotes: makePool(new THREE.PlaneGeometry(1, 1),
      spriteMaterial(glowTex, THREE.AdditiveBlending), { alpha: true }),
    speedlines: makePool(new THREE.BoxGeometry(1, 1, 1),
      spriteMaterial(null, THREE.AdditiveBlending), { alpha: true }),
  };

  const slot = (pool) => (pool.used < CAP ? pool.used++ : -1);
  // Writes the instance matrix from position, the current _q and scale.
  function setInst(pool, i, x, y, z, sx, sy, sz) {
    _p.set(x, y, z);
    _s.set(sx, sy, sz);
    pool.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
  }
  // Camera-facing orientation, rolled by `roll` in the screen plane.
  function billboard(roll) {
    _q.copy(_camQ).multiply(_qr.setFromAxisAngle(AZ, roll));
  }

  function emitConfetti(it, τ, dur) {
    const pool = P.confetti, s = it.scale ?? 1, seed = it.seed ?? 0, n = it.count ?? 60, sp = it.spread ?? 1;
    const [px, py, pz] = it.pos ?? ORIGIN, [dx, dy, dz] = it.dir ?? ORIGIN;
    for (let i = 0; i < n; i++) {
      const h = (k) => h01(seed, i, k);
      const ti = τ - h(9) * 0.12;
      if (ti < 0) continue;
      const idx = slot(pool);
      if (idx < 0) break;
      const a = h(0) * TAU, v = (0.5 + 0.9 * h(1)) * sp * s;
      const vx = Math.cos(a) * v + dx, vz = Math.sin(a) * v + dz, vy = (2.4 + 1.6 * h(2)) * s + dy;
      // Analytic linear drag with gravity: v(t) = g/c + (v0 - g/c)e^{-ct}
      const e = Math.exp(-CONF_DRAG * ti), kD = (1 - e) / CONF_DRAG, gk = CONF_G / CONF_DRAG;
      let x = px + vx * kD, y = py + gk * ti + (vy - gk) * kD, z = pz + vz * kD;
      const sway = smoothstep(0, 0.6, ti), ph = h(3) * TAU, fr = 0.8 + 0.6 * h(4);
      x += 0.06 * s * Math.sin(TAU * fr * ti + ph) * sway;
      z += 0.05 * s * Math.cos(TAU * fr * 0.8 * ti + ph) * sway;
      const settle = clamp(-y / 0.04);   // 0 in the air, 1 once it has sunk 4 cm into the sand
      y = Math.max(y, 0.003 * s);
      const sgn = h(5) < 0.5 ? 1 : -1;
      const wx = TAU * (1.2 + 1.6 * h(6)) * sgn, wy = TAU * (0.6 + 0.8 * h(7)), wz = -TAU * (0.8 + 1.0 * h(8)) * sgn;
      const free = 1 - settle;
      _q.setFromEuler(_e.set(wx * ti * free - (PI / 2) * settle, wy * ti * free, wz * ti * free, 'XYZ'));
      const fade = 1 - smoothstep(dur - 0.5, dur, τ);
      const w = (0.035 + 0.02 * h(10)) * s * fade, hh = w * (0.6 + 0.5 * h(11));
      setInst(pool, idx, x, y, z, w, hh, 1);
      pool.mesh.setColorAt(idx, PALETTE[Math.floor(h(12) * PALETTE.length)]);
    }
  }

  function emitSand(it, τ, dur) {
    const pool = P.sand, s = it.scale ?? 1, seed = it.seed ?? 0, n = it.count ?? 22, sp = it.spread ?? 1;
    const [px, py, pz] = it.pos ?? ORIGIN, [dx, dy, dz] = it.dir ?? ORIGIN;
    for (let i = 0; i < n; i++) {
      const h = (k) => h01(seed, i, k);
      const ti = τ - h(9) * 0.04;
      if (ti < 0) continue;
      const a = h(0) * TAU, v = (0.5 + 0.7 * h(1)) * sp * s;
      const vx = Math.cos(a) * v + dx, vz = Math.sin(a) * v + dz;
      const vy = Math.max(0.3 * s, (1.1 + 1.0 * h(2)) * s + dy);
      const tL = (-vy - Math.sqrt(vy * vy - 2 * G * py)) / G;   // landing time
      if (ti > tL + 0.3) continue;
      const idx = slot(pool);
      if (idx < 0) break;
      const te = Math.min(ti, tL);   // grains freeze where they land
      const x = px + vx * te, y = py + vy * te + 0.5 * G * te * te, z = pz + vz * te;
      const rad = (0.010 + 0.006 * h(3)) * s * (1 - prog(ti, tL, tL + 0.3));   // sink away after landing
      _q.setFromEuler(_e.set(h(4) * TAU + 6 * te, h(5) * TAU + 5 * te, 0, 'XYZ'));
      setInst(pool, idx, x, Math.max(y, 0) + rad * 0.5, z, rad, rad, rad);
      pool.mesh.setColorAt(idx, _c.copy(SAND).multiplyScalar(0.9 + 0.15 * h(6)));
    }
  }

  function emitDust(it, τ, dur) {
    const pool = P.dust, s = it.scale ?? 1, seed = it.seed ?? 0, n = it.count ?? 9, sp = it.spread ?? 0.25;
    const [px, py, pz] = it.pos ?? ORIGIN, [dx, dy, dz] = it.dir ?? ORIGIN;
    for (let i = 0; i < n; i++) {
      const h = (k) => h01(seed, i, k);
      const ti = τ - h(9) * 0.05;
      if (ti < 0) continue;
      const idx = slot(pool);
      if (idx < 0) break;
      const a = h(0) * TAU, r0 = sp * s * (0.3 + 0.7 * h(1)), v = (0.25 + 0.4 * h(2)) * s;
      const kD = (1 - Math.exp(-3 * ti)) / 3;   // drag-limited spread
      const rr = r0 + v * kD;
      const k = Math.min(1, ti / dur);
      const size0 = (0.045 + 0.025 * h(4)) * s, size = size0 * (1 + 1.1 * outQuad(k));
      const x = px + Math.cos(a) * rr + dx * kD;
      const z = pz + Math.sin(a) * rr + dz * kD;
      const y = py + size * 0.5 + (0.03 + 0.05 * h(3)) * s * (1 - Math.exp(-2 * ti)) + dy * kD;
      billboard(h(5) * TAU + 0.4 * ti);
      setInst(pool, idx, x, y, z, size, size, 1);
      pool.aAlpha.array[idx] = smoothstep(0, 0.08, ti) * Math.pow(1 - k, 1.2) * 0.8;
      pool.mesh.setColorAt(idx, _c.copy(SAND).multiplyScalar(0.96 + 0.08 * h(6)));
    }
  }

  function emitSparkle(it, τ, dur) {
    const pool = P.sparkle, s = it.scale ?? 1, seed = it.seed ?? 0, n = it.count ?? 8, sp = it.spread ?? 0.5;
    const [px, py, pz] = it.pos ?? ORIGIN;
    for (let i = 0; i < n; i++) {
      const h = (k) => h01(seed, i, k);
      const ti = τ - h(9) * 0.3;
      if (ti < 0) continue;
      const L = Math.min(dur, 0.45 + 0.3 * h(8));   // each twinkle's own life
      if (ti >= L) continue;
      const idx = slot(pool);
      if (idx < 0) break;
      const x = px + (h(1) - 0.5) * 2 * sp * s, y = py + (0.3 + h(2)) * sp * s, z = pz + (h(3) - 0.5) * 2 * sp * s;
      const k = clamp(ti / L);
      const size = (0.10 + 0.08 * h(4)) * s * outBack(clamp(ti / 0.16)) * (1 - smoothstep(0.5, 1, k));
      billboard(h(5) * TAU + ti * TAU * 0.4);
      setInst(pool, idx, x, y, z, size, size, 1);
      pool.aAlpha.array[idx] = 1;
      pool.mesh.setColorAt(idx, SPARK);
    }
  }

  function emitShards(it, τ, dur) {
    const pool = P.shards, s = it.scale ?? 1, seed = it.seed ?? 0, n = it.count ?? 14, sp = it.spread ?? 1;
    const [px, py, pz] = it.pos ?? ORIGIN, [dx, dy, dz] = it.dir ?? ORIGIN;
    const fadeAll = 1 - smoothstep(dur - 0.25, dur, τ);
    for (let i = 0; i < n; i++) {
      const h = (k) => h01(seed, i, k);
      const ti = τ - h(9) * 0.02;
      if (ti < 0) continue;
      const idx = slot(pool);
      if (idx < 0) break;
      const a = h(0) * TAU, v = (0.7 + 0.9 * h(1)) * sp * s;
      const vx = Math.cos(a) * v + dx, vz = Math.sin(a) * v + dz;
      const vy = Math.max(0.5 * s, (1.8 + 1.3 * h(2)) * s + dy);
      const tL = (-vy - Math.sqrt(vy * vy - 2 * G * py)) / G;   // landing time
      const te = Math.min(ti, tL);   // stays put once landed
      const x = px + vx * te, y = py + vy * te + 0.5 * G * te * te, z = pz + vz * te;
      const f = prog(ti, tL - 0.12, tL);   // 0 in the air, 1 landed: spin flattens out
      const sgn = h(3) < 0.5 ? 1 : -1;
      _q.setFromEuler(_e.set(sgn * (6 + 8 * h(4)) * te * (1 - f), (4 + 8 * h(5)) * te * sgn, sgn * (5 + 8 * h(6)) * te * (1 - f), 'XYZ'));
      const sc = (0.8 + 0.5 * h(7)) * s * fadeAll;
      setInst(pool, idx, x, y + 0.004 * s, z, sc * (0.85 + 0.4 * h(10)), sc * (0.9 + 0.3 * h(11)), sc * (0.85 + 0.4 * h(12)));
    }
  }

  function emitPetals(it, τ, dur) {
    const pool = P.petals, s = it.scale ?? 1, seed = it.seed ?? 0, n = it.count ?? 26, sp = it.spread ?? 1.5;
    const [px, py, pz] = it.pos ?? ORIGIN, [dx, , dz] = it.dir ?? ORIGIN;   // dir: wind drift in x and z
    for (let i = 0; i < n; i++) {
      const h = (k) => h01(seed, i, k);
      const ti = τ - h(9) * 0.7;
      if (ti < 0) continue;
      const idx = slot(pool);
      if (idx < 0) break;
      const x0 = px + (h(0) - 0.5) * 2 * sp * s, y0 = py + (1.0 + 0.8 * h(1)) * s, z0 = pz + (h(2) - 0.5) * 2 * sp * s;
      const vf = 0.32 + 0.2 * h(3);
      const A = (0.10 + 0.07 * h(4)) * s, f = 0.35 + 0.3 * h(5), ph0 = h(6) * TAU;
      const tL = Math.max(0.05, (y0 - py) / vf);   // landing time
      const te = Math.min(ti, tL);
      const ph = TAU * f * te + ph0;
      const x = x0 + dx * te + A * Math.sin(ph), z = z0 + dz * te + 0.6 * A * Math.cos(ph);
      const y = y0 - vf * te;
      const fl = prog(ti, tL - 0.25, tL);   // lies flat once it touches down
      _q.setFromEuler(_e.set(0.9 * Math.sin(ph) * (1 - fl) - (PI / 2) * fl, TAU * 0.22 * te + h(7) * TAU, 0.6 * Math.cos(ph) * (1 - fl), 'YXZ'));
      const fade = 1 - smoothstep(dur - 0.4, dur, ti);
      const sz = (0.9 + 0.6 * h(8)) * s * fade;
      setInst(pool, idx, x, y + 0.003 * s, z, sz, sz, sz);
      pool.mesh.setColorAt(idx, _c.copy(PINK_A).lerp(PINK_B, h(10) * 0.6));
    }
  }

  function emitGlow(it, τ, dur) {
    const pool = P.glowmotes, s = it.scale ?? 1, seed = it.seed ?? 0, n = it.count ?? 16, sp = it.spread ?? 0.35;
    const [px, py, pz] = it.pos ?? ORIGIN;
    for (let i = 0; i < n; i++) {
      const h = (k) => h01(seed, i, k);
      const ti = τ - h(9) * 0.9;
      if (ti < 0 || ti > dur) continue;
      const idx = slot(pool);
      if (idx < 0) break;
      const r0 = sp * s * (0.35 + 0.65 * h(1));
      const w = TAU * (0.05 + 0.07 * h(2)) * (h(3) < 0.5 ? 1 : -1);
      const th = h(0) * TAU + w * ti;
      const x = px + r0 * Math.cos(th), z = pz + r0 * Math.sin(th);
      const y = py + h(4) * sp * s * 0.8 + (0.1 + 0.1 * h(5)) * s * ti + 0.03 * s * Math.sin(TAU * 0.4 * ti + h(6) * TAU);
      const sz = (0.03 + 0.02 * h(7)) * s * (0.85 + 0.15 * Math.sin(TAU * 1.5 * ti + h(8) * TAU));
      billboard(0);
      setInst(pool, idx, x, y, z, sz, sz, 1);
      pool.aAlpha.array[idx] = smoothstep(0, 0.4, ti) * (1 - smoothstep(dur * 0.5, dur, ti));
      pool.mesh.setColorAt(idx, GOLD);
    }
  }

  function emitSpeed(it, τ, dur) {
    const pool = P.speedlines, s = it.scale ?? 1, seed = it.seed ?? 0, n = it.count ?? 14, sp = it.spread ?? 0.3;
    const [px, py, pz] = it.pos ?? ORIGIN;
    let [dx, dy, dz] = it.dir ?? [0, 0, -6];
    let dl = Math.hypot(dx, dy, dz);
    if (dl < 1e-6) { dx = 0; dy = 0; dz = -6; dl = 6; }
    const nx = dx / dl, ny = dy / dl, nz = dz / dl;
    // Perpendicular basis u, v to the streak direction n.
    let ux = -nz, uz = nx, ul = Math.hypot(ux, uz);
    if (ul < 1e-3) { ux = 1; uz = 0; ul = 1; }
    ux /= ul; uz /= ul;
    const vx = ny * uz, vy = nz * ux - nx * uz, vz = -ny * ux;
    _qd.setFromUnitVectors(AZ, _n.set(nx, ny, nz));   // box local +Z runs along the streak
    const lenScale = Math.min(2, Math.max(0.5, dl / 6));
    for (let i = 0; i < n; i++) {
      const h = (k) => h01(seed, i, k);
      const ti = τ - h(9) * 0.2;
      if (ti < 0 || ti > dur) continue;
      const idx = slot(pool);
      if (idx < 0) break;
      const a = h(0) * TAU, r = sp * s * (0.3 + 0.7 * h(1));
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      const hx = px + ux * ca + vx * sa + dx * ti;   // streak head
      const hy = py + vy * sa + dy * ti;
      const hz = pz + uz * ca + vz * sa + dz * ti;
      const len = (0.25 + 0.5 * h(2)) * s * lenScale;
      const th = (0.008 + 0.01 * h(3)) * s;
      _q.copy(_qd);
      setInst(pool, idx, hx - nx * len * 0.5, hy - ny * len * 0.5, hz - nz * len * 0.5, th, th, len);
      pool.aAlpha.array[idx] = smoothstep(0, 0.05, ti) * (1 - smoothstep(dur * 0.3, dur, ti));
      pool.mesh.setColorAt(idx, SPEEDC);
    }
  }

  const EMIT = {
    confetti: emitConfetti,
    sand: emitSand,
    dust: emitDust,
    sparkle: emitSparkle,
    shards: emitShards,
    petals: emitPetals,
    glowmotes: emitGlow,
    speedlines: emitSpeed,
  };

  return {
    update(t, list, camera) {
      if (camera) _camQ.copy(camera.quaternion); else _camQ.identity();
      for (const k in P) P[k].used = 0;
      if (list) {
        for (const it of list) {
          if (!it) continue;
          const fn = EMIT[it.type];
          if (!fn) continue;
          const dur = it.dur ?? LIFE[it.type];
          const τ = t - (it.t0 ?? 0);
          if (τ < 0 || τ >= dur) continue;
          fn(it, τ, dur);
        }
      }
      for (const k in P) {
        const p = P[k];
        p.mesh.count = p.used;
        if (!p.used) continue;
        p.mesh.instanceMatrix.needsUpdate = true;
        p.mesh.instanceColor.needsUpdate = true;
        if (p.aAlpha) p.aAlpha.needsUpdate = true;
      }
    },
  };
}
