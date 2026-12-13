// §home: sandcastle home, nest, Haiku egg, Fable egg, palm-leaf blanket, sand writings.
// createHome(scene) → { update(t, state, env) }. Built once in createHome; update() only moves transforms,
// uniforms, visibility and emissive levels. Deterministic: no Math.random, Date or accumulated state.

import * as THREE from 'three';
import { rng } from '../core/rand.js';
import { clamp, smoothstep } from '../core/ease.js';

// Copied from src/world/index.js ANCHORS. Imported values would be in a circular-import TDZ at module load.
const ANCHORS = {
  nest: [0, 0, 0],
  hEgg: [-0.35, 0, 0.1],
  fEgg: [0.6, 0, -0.35],
  writingHaiku: [-0.9, 0, 1.5],
  writingFable: [1.6, 0, 1.4],
  castle: [-4.5, 0, -1.5],
  buntingA: [-3.3, 2.55, -1.6],
};

const HAIKU_W = 0.36;
const HAIKU_H = 0.46;
const FABLE_W = 1.1;
const FABLE_H = 1.45;
const FABLE_SINK = 0.36; // bottom 25% of the Fable egg sits below the sand

const COL = {
  castle: '#f4cf8e',
  castleShade: '#d9a866',
  wood: 0xa8703e,
  woodDark: 0x6e4424,
  iron: 0x3d3a40,
  window: 0xffc46b,
  haiku: 0xfff6e5,
  fable: 0xf6e7c1,
  gold: 0xc99a2e,
  palmA: 0x4fa66b,
  palmB: 0x2f7a4e,
  rachis: 0x6fa35a,
  flag: [0xef476f, 0xff9f1c, 0xffd166, 0x06d6a0, 0x2ec4b6, 0x4cc9f0, 0x7b6cf6, 0xf28dab],
};

// ---------------------------------------------------------------- shared helpers

function canvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}

function hex(c) {
  return '#' + c.toString(16).padStart(6, '0');
}

// Egg meridian profile, s = 0 (bottom pole) .. 1 (top pole). Returns radius and height in unit space.
function eggRho(s) {
  return Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.62) * (1 - 0.16 * (s - 0.5));
}

// Outward unit normal of the meridian at s (in the (rho, y) plane).
function eggNormal(s, H, W) {
  const e = 1e-3;
  const a = s - e < 0 ? 0 : s - e;
  const b = s + e > 1 ? 1 : s + e;
  const drho = (eggRho(b) * W / 2 - eggRho(a) * W / 2) / (b - a);
  const dy = (b - a) * H / (b - a);
  const nx = dy;
  const ny = -drho;
  const len = Math.hypot(nx, ny) || 1;
  return [nx / len, ny / len];
}

// Sand-patterned canvas: base colour, stacked rings and drips (the drip-castle look).
function dripCanvas(seed, base, ringLight, dripDark) {
  const cv = canvas(512, 512);
  const g = cv.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  const r = rng(seed);
  for (let y = 0; y < 512; y += 22 + r() * 18) {
    g.fillStyle = ringLight;
    g.globalAlpha = 0.25 + r() * 0.2;
    g.fillRect(0, y, 512, 4 + r() * 5);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 26; i++) {
    const x = r() * 512;
    const len = 60 + r() * 220;
    g.strokeStyle = dripDark;
    g.lineWidth = 3 + r() * 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (r() - 0.5) * 8, len * 0.4, x + (r() - 0.5) * 8, len * 0.7, x, len);
    g.stroke();
    g.fillStyle = dripDark;
    g.beginPath();
    g.arc(x, len, 5 + r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,248,226,0.5)' : 'rgba(120,80,30,0.25)';
    g.fillRect(r() * 512, r() * 512, 1.6, 1.6);
  }
  return cv;
}

function tex(cv, srgb = true, repeat = null) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function mesh(geo, mat, parent, pos = null, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- sandcastle

function buildCastle(root) {
  const group = new THREE.Group();
  group.name = 'castle';
  group.position.set(...ANCHORS.castle);
  root.add(group);

  const sandMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex(dripCanvas(11, COL.castle, '#ffe7b5', '#b07c40'), true, [1, 1]),
    bumpMap: tex(dripCanvas(12, '#808080', '#c8c8c8', '#303030'), false),
    bumpScale: 2.2,
    roughness: 0.92,
    sheen: 0.3,
    sheenColor: new THREE.Color(0xffe6b8),
    sheenRoughness: 0.6,
  });
  const shadeMat = new THREE.MeshStandardMaterial({ color: COL.castleShade, roughness: 0.98 });
  const woodMat = new THREE.MeshPhysicalMaterial({ color: COL.wood, roughness: 0.78, clearcoat: 0.15, clearcoatRoughness: 0.5 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: COL.woodDark, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: COL.iron, roughness: 0.4, metalness: 0.7 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x5b3d25, roughness: 1, emissive: new THREE.Color(COL.window), emissiveIntensity: 0 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: new THREE.Color(COL.window), emissiveIntensity: 0, roughness: 0.3 });
  const shellMat = new THREE.MeshPhysicalMaterial({ color: 0xfff1e2, roughness: 0.32, sheen: 0.5, sheenColor: new THREE.Color(0xffd6e6), iridescence: 0.3, clearcoat: 0.3 });

  // Keep. Front slab (z 0.30..0.50) has an arched doorway hole, so the door swings inward into an empty cavity.
  const KW = 1.6;
  const KZ0 = -1.1;
  const KZ1 = 0.5;
  const KH = 1.7;
  const doorW = 0.5;
  const doorH = 0.92;
  const doorArch = (shape) => {
    shape.moveTo(-doorW / 2, 0);
    shape.lineTo(doorW / 2, 0);
    shape.lineTo(doorW / 2, doorH - doorW / 2);
    shape.absarc(0, doorH - doorW / 2, doorW / 2, 0, Math.PI, false);
    shape.lineTo(-doorW / 2, 0);
    return shape;
  };
  const front = new THREE.Shape();
  front.moveTo(-KW / 2, 0);
  front.lineTo(KW / 2, 0);
  front.lineTo(KW / 2, KH);
  front.lineTo(-KW / 2, KH);
  front.lineTo(-KW / 2, 0);
  front.holes.push(doorArch(new THREE.Path()));
  const slabGeo = new THREE.ExtrudeGeometry(front, { depth: 0.2, bevelEnabled: false, steps: 1, curveSegments: 24 });
  const slab = mesh(slabGeo, sandMat, group, [0, 0, 0.3]);
  slab.position.x = 0;
  slab.position.y = 0;
  // Shift: the shape spans x ±0.8 around the keep centre (x=0), z 0.3..0.5.

  const sideGeo = new THREE.BoxGeometry(0.12, KH, KZ1 - KZ0 - 0.2);
  mesh(sideGeo, sandMat, group, [-KW / 2 + 0.06, KH / 2, (KZ0 + 0.3) / 2]);
  mesh(sideGeo, sandMat, group, [KW / 2 - 0.06, KH / 2, (KZ0 + 0.3) / 2]);
  mesh(new THREE.BoxGeometry(KW, KH, 0.12), sandMat, group, [0, KH / 2, KZ0 + 0.06]);
  mesh(new THREE.BoxGeometry(KW, 0.08, KZ1 - KZ0), sandMat, group, [0, KH + 0.04, (KZ0 + KZ1) / 2]);
  // Interior: floor and warm back wall (visible through the open door).
  const interior = mesh(new THREE.PlaneGeometry(KW - 0.2, KH - 0.12), interiorMat, group, [0, KH / 2, KZ0 + 0.13], false, true);
  interior.rotation.y = 0;
  mesh(new THREE.BoxGeometry(KW - 0.14, 0.05, KZ1 - KZ0 - 0.2), sandMat, group, [0, 0.025, (KZ0 + 0.3) / 2]);

  // Plinth ring and keep crenellations
  mesh(new THREE.CylinderGeometry(1.52, 1.66, 0.22, 28), sandMat, group, [0, 0.11, -0.3]);
  for (let i = 0; i < 9; i++) {
    const x = -0.72 + i * 0.18;
    mesh(new THREE.BoxGeometry(0.1, 0.14, 0.1), sandMat, group, [x, KH + 0.11, KZ0 + 0.06]);
  }

  // Drip rings around the keep base
  for (let k = 0; k < 3; k++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5 - k * 0.02, 0.03, 8, 40), shadeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.24 + k * 0.1, -0.3);
    group.add(ring);
  }

  // Door (hinged on its left edge, swings inward through the doorway).
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorW / 2, 0, 0.3 + 0.2 * 0.5);
  group.add(doorPivot);
  const doorShape = doorArch(new THREE.Shape());
  const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, steps: 1, curveSegments: 24 });
  doorGeo.translate(0, 0, -0.02);
  const door = mesh(doorGeo, woodMat, doorPivot, [doorW / 2, 0, 0]);
  for (let p = 0; p < 3; p++) {
    mesh(new THREE.BoxGeometry(0.012, doorH - 0.12, 0.012), woodDarkMat, doorPivot, [0.12 + p * 0.13, doorH / 2 - 0.05, 0.03], false, false);
  }
  mesh(new THREE.BoxGeometry(0.46, 0.012, 0.012), woodDarkMat, doorPivot, [doorW / 2, 0.68, 0.03], false, false);
  mesh(new THREE.BoxGeometry(0.46, 0.012, 0.012), woodDarkMat, doorPivot, [doorW / 2, 0.22, 0.03], false, false);
  // Iron ring handle with a plate
  const ringHandle = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 10, 22), ironMat);
  ringHandle.position.set(doorW - 0.09, 0.46, 0.04);
  doorPivot.add(ringHandle);
  mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 14), ironMat, doorPivot, [doorW - 0.09, 0.46, 0.02], false, false).rotation.x = Math.PI / 2;

  // Arch rim around the doorway (sits on the slab front).
  const archRim = new THREE.Mesh(new THREE.TorusGeometry(doorW / 2 + 0.035, 0.03, 8, 28, Math.PI), shadeMat);
  archRim.position.set(0, doorH - doorW / 2, 0.5 + 0.01);
  group.add(archRim);

  // Round warm windows, [x, y, z] on the +Z faces.
  const windowAt = (x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 10, 24), shadeMat));
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.068, 20), winMat);
    glass.position.z = 0.004;
    g.add(glass);
    group.add(g);
  };
  windowAt(-0.5, 1.2, 0.51);
  windowAt(0.5, 1.2, 0.51);
  windowAt(-0.5, 0.52, 0.51);
  windowAt(0.5, 0.52, 0.51);
  windowAt(0.0, 1.48, 0.51);

  // Towers: [x, z, r, h]. The tallest (1.2, -0.1) carries the pennant; its top is the bunting anchor.
  const towers = [
    [-1.2, 0.6, 0.4, 1.15],
    [1.2, 0.85, 0.4, 1.35],
    [1.2, -0.1, 0.42, 2.43],
    [-1.2, -1.1, 0.4, 1.6],
  ];
  const towerTop = [];
  towers.forEach(([x, z, r, h], i) => {
    mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 30), sandMat, group, [x, h / 2, z]);
    mesh(new THREE.CylinderGeometry(r * 1.07, r * 1.04, 0.12, 30), sandMat, group, [x, h + 0.06, z]);
    for (let m = 0; m < 9; m++) {
      const a = (m / 9) * Math.PI * 2;
      const mb = mesh(new THREE.BoxGeometry(0.11, 0.15, 0.12), sandMat, group, [x + Math.cos(a) * r * 1.0, h + 0.2, z + Math.sin(a) * r * 1.0]);
      mb.rotation.y = -a;
    }
    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.99, 0.028, 8, 30), shadeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.2 + k * 0.32, z);
      group.add(ring);
    }
    // Tower window + shell
    const wz = z + r * 0.97;
    const wy = Math.min(h - 0.35, 0.75);
    const wg = new THREE.Group();
    wg.position.set(x, wy, wz);
    wg.add(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 20), shadeMat));
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), winMat);
    gl.position.z = 0.003;
    wg.add(gl);
    group.add(wg);
    const sh = mesh(new THREE.CircleGeometry(0.055, 10, 0, Math.PI), shellMat, group, [x - 0.2, 0.35 + i * 0.08, z + r * 0.99], false, false);
    sh.rotation.set(0, 0, -Math.PI / 2);
    towerTop.push({ x, y: h + 0.12, z });
  });

  // Shells pressed into the keep walls (fan scallops, with ridges).
  const scallopGeo = new THREE.CircleGeometry(0.05, 12, 0, Math.PI);
  [[-0.62, 0.36, 0.515], [0.62, 0.42, 0.515], [-0.38, 0.27, 0.515], [0.38, 0.22, 0.515], [-0.7, 1.45, 0.515], [0.7, 1.5, 0.515]].forEach(([x, y, z], i) => {
    const s = new THREE.Mesh(scallopGeo, shellMat);
    s.position.set(x, y, z);
    s.rotation.z = -Math.PI / 2 + (i % 2 ? 0.25 : -0.2);
    group.add(s);
  });

  // Pennant pole and waving pennant on the tallest tower.
  const tall = towers[2];
  const poleX = tall[0];
  const poleZ = tall[1];
  const poleBase = tall[3] + 0.12;
  mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.95, 8), woodDarkMat, group, [poleX, poleBase + 0.475, poleZ]);
  const pennantGeo = new THREE.PlaneGeometry(0.34, 0.2, 14, 4);
  pennantGeo.translate(0.17, 0, 0);
  const pcv = canvas(256, 64);
  const pg = pcv.getContext('2d');
  COL.flag.forEach((c, i) => {
    pg.fillStyle = hex(c);
    pg.fillRect(i * 32, 0, 32, 64);
  });
  const pennantMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(pcv), roughness: 0.7, side: THREE.DoubleSide });
  const pennant = mesh(pennantGeo, pennantMat, group, [poleX, poleBase + 0.9 - 0.12, poleZ]);
  const pennantBase = Float32Array.from(pennantGeo.attributes.position.array);

  return {
    group,
    door: doorPivot,
    winMat,
    interiorMat,
    pennant,
    pennantGeo,
    pennantBase,
    towerTop,
    bunting: { x: poleX + group.position.x, y: poleBase + 0.9, z: poleZ + group.position.z },
  };
}

// ---------------------------------------------------------------- nest (bowl, pebbles, shells, seagrass)

function buildNest(root) {
  const nest = new THREE.Group();
  nest.name = 'nest';
  nest.position.set(...ANCHORS.nest);
  root.add(nest);

  const sandMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex(dripCanvas(31, '#ebcb93', '#fff1cf', '#a77a45'), true, [2, 2]),
    roughness: 0.95,
    sheen: 0.2,
    sheenColor: new THREE.Color(0xffe6b8),
  });
  const bowlProfile = [
    new THREE.Vector2(0.0, -0.09),
    new THREE.Vector2(0.35, -0.072),
    new THREE.Vector2(0.7, -0.04),
    new THREE.Vector2(1.0, -0.008),
    new THREE.Vector2(1.18, 0.012),
    new THREE.Vector2(1.25, 0.02),
  ];
  const bowl = mesh(new THREE.LatheGeometry(bowlProfile, 48), sandMat, nest, null, false, true);
  bowl.material = sandMat.clone();
  bowl.material.side = THREE.DoubleSide;

  // Soft sand mound rim: a low cosine bump (about 0.08 m high, 0.35 m wide) centred on r = 1.25. It replaces the
  // thin torus hoop, so the nest reads as a sandy heap. Its base meets the bowl at height 0 (no step).
  const RIM_R = 1.25;
  const RIM_HW = 0.175;
  const RIM_H = 0.08;
  const rimH = (rr) => {
    const d = (rr - RIM_R) / RIM_HW;
    return Math.abs(d) >= 1 ? 0 : RIM_H * 0.5 * (1 + Math.cos(Math.PI * d));
  };
  const rimGeo = (() => {
    const NS = 120;
    const NR = 28;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let j = 0; j <= NR; j++) {
      const rr = RIM_R - RIM_HW + (2 * RIM_HW * j) / NR;
      const hh = rimH(rr);
      for (let i = 0; i <= NS; i++) {
        const a = (i / NS) * Math.PI * 2;
        pos.push(Math.cos(a) * rr, hh, Math.sin(a) * rr);
        uv.push((i / NS) * 6, j / NR);
      }
    }
    for (let j = 0; j < NR; j++) {
      for (let i = 0; i < NS; i++) {
        const a = j * (NS + 1) + i;
        const b = a + NS + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();
  const rimMat = sandMat.clone();
  rimMat.side = THREE.DoubleSide;
  mesh(rimGeo, rimMat, nest, null, false, true);

  // Pebbles, scattered irregularly over the mound (not on a neat circle), each resting on the surface.
  const r = rng(77);
  const pebbleCols = [0xd9d4cc, 0x9fd2c9, 0xf2a7b5, 0xb9b2d6, 0xe7c48a, 0x8ec5d6, 0xffffff];
  const pebbleMat = pebbleCols.map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.2 }));
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2;
    const d = RIM_R + (r() - 0.5) * 0.26;
    const sc = 0.03 + r() * 0.04;
    const p = mesh(new THREE.IcosahedronGeometry(sc, 1), pebbleMat[i % pebbleMat.length], nest, [Math.cos(a) * d, rimH(d) + sc * 0.3, Math.sin(a) * d]);
    p.scale.set(1, 0.6, 0.8 + r() * 0.3);
    p.rotation.set(r() * 3, r() * 3, r() * 3);
  }

  // Small shells pressed into the mound at random spots and angles.
  const shellCols = [0xffd6c4, 0xf7c0d4, 0xfff0d2, 0xbfe6e0, 0xffb3a1];
  const shellGeo = new THREE.CircleGeometry(0.055, 12, 0, Math.PI);
  for (let i = 0; i < 12; i++) {
    const a = r() * Math.PI * 2;
    const d = RIM_R + (r() - 0.5) * 0.22;
    const m = new THREE.MeshPhysicalMaterial({ color: shellCols[i % shellCols.length], roughness: 0.35, sheen: 0.4, iridescence: 0.3, side: THREE.DoubleSide });
    const s = mesh(shellGeo, m, nest, [Math.cos(a) * d, rimH(d) + 0.008, Math.sin(a) * d], false, true);
    s.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.4, 0, a + Math.PI / 2 + (r() - 0.5) * 0.8);
  }

  // Dry seagrass lying loosely across the mound: short blades that follow the surface, slanting at random.
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const d0 = 1.05 + r() * 0.3;
    const len = 0.16 + r() * 0.14;
    const dirA = a + Math.PI / 2 + (r() - 0.5) * 1.2;
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const u = k / 4;
      const x = Math.cos(a) * d0 + Math.cos(dirA) * len * u;
      const z = Math.sin(a) * d0 + Math.sin(dirA) * len * u;
      pts.push(new THREE.Vector3(x, rimH(Math.hypot(x, z)) + 0.004 + 0.012 * Math.sin(u * Math.PI), z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    mesh(new THREE.TubeGeometry(curve, 8, 0.0045, 4, false), grassMat, nest, null, false, true);
  }

  return { group: nest };
}

// ---------------------------------------------------------------- egg geometry

// Parametric egg surface. Columns j = 0..N-1 around (theta), rows i = 0..M along the meridian. Each column spans
// s ∈ [sStart(theta), sEnd(theta)], so a zig-zag seam is just a per-column bound. uv = (theta/2π, s).
function eggGeo(W, H, N, M, sStart, sEnd, sink = 0) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= M; i++) {
    for (let j = 0; j < N; j++) {
      const th = (j / N) * Math.PI * 2;
      const a = sStart(th);
      const b = sEnd(th);
      const s = a + (b - a) * (i / M);
      const r = (W / 2) * eggRho(s);
      pos.push(Math.cos(th) * r, H * s - sink, Math.sin(th) * r);
      uv.push(j / N, s);
    }
  }
  for (let i = 0; i < M; i++) {
    for (let j = 0; j < N; j++) {
      const a = i * N + j;
      const b = i * N + ((j + 1) % N);
      const c = (i + 1) * N + j;
      const d = (i + 1) * N + ((j + 1) % N);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Haiku egg zig-zag seam: 55% height, six teeth around the shell.
const HAIKU_SEAM = 0.55;
const HAIKU_TOP_C = HAIKU_H * 0.78; // approximate centroid height of the top half, in egg space
const triWave = (x) => 4 * Math.abs(x - Math.floor(x + 0.5)) - 1;
const haikuSeam = (th) => HAIKU_SEAM + 0.035 * triWave((6 * th) / (Math.PI * 2));

// Speckled cream shell (uv: u around, v = s along the egg).
function haikuSpeckleCanvas() {
  const cv = canvas(512, 512);
  const g = cv.getContext('2d');
  g.fillStyle = hex(COL.haiku);
  g.fillRect(0, 0, 512, 512);
  const r = rng(21);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512;
    const y = r() * 512;
    const rad = 0.8 + r() * r() * 3.2;
    g.fillStyle = `rgba(${200 + (r() * 20) | 0},${170 + (r() * 20) | 0},${120 + (r() * 30) | 0},${0.45 + r() * 0.45})`;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  // soft tonal variation (sheen)
  for (let i = 0; i < 40; i++) {
    const x = r() * 512;
    const y = r() * 512;
    const grd = g.createRadialGradient(x, y, 0, x, y, 40 + r() * 60);
    grd.addColorStop(0, 'rgba(255,255,255,0.10)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(x - 100, y - 100, 200, 200);
  }
  return cv;
}

// Branching crack network. Each segment stores its birth time in R (0..1) and a line mask in G, so the shader
// reveals it with a single uniform and nothing is redrawn per frame.
function crackCanvas(seed) {
  const W = 512;
  const H = 512;
  const cv = canvas(W, H);
  const g = cv.getContext('2d');
  g.fillStyle = 'rgb(0,0,0)';
  g.fillRect(0, 0, W, H);
  const r = rng(seed);
  const segs = [];
  const grow = (x, y, ang, len, birth0, w, depth) => {
    const steps = Math.max(2, Math.floor(len / 5));
    let bx = x;
    let by = y;
    let a = ang;
    for (let k = 0; k < steps; k++) {
      a += (r() - 0.5) * 0.6;
      const nx = bx + Math.cos(a) * 5;
      const ny = by + Math.sin(a) * 5;
      const birth = Math.min(0.94, birth0 + (k / steps) * 0.3);
      segs.push([bx, by, nx, ny, birth, w]);
      bx = nx;
      by = ny;
      if (depth < 2 && r() < 0.06) {
        grow(bx, by, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7), len * (0.35 + r() * 0.3), birth, w * 0.6, depth + 1);
      }
    }
  };
  // Starts sit on the top half (canvas y grows downward and v = s points up, so y = (1 - s) H).
  for (let c = 0; c < 8; c++) {
    const x = 60 + r() * (W - 120);
    const s = 0.7 + r() * 0.26;
    const y = (1 - s) * H;
    grow(x, y, (r() - 0.5) * 2.6 + Math.PI / 2, 110 + r() * 150, 0.03 + (c / 8) * 0.5, 2.6, 0);
  }
  g.lineCap = 'round';
  for (const [x0, y0, x1, y1, birth, w] of segs) {
    g.strokeStyle = `rgb(${Math.round(birth * 255)},255,0)`;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  return cv;
}

// Dark crack lines that grow over a MeshPhysicalMaterial. uCracks reveals segments whose birth <= uCracks.
function addCrackShader(mat, crackTex, uniformsOut) {
  uniformsOut.uCrack = { value: crackTex };
  uniformsOut.uCracks = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniformsOut);
    sh.vertexShader = 'varying vec2 vCUv;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vCUv = uv;');
    sh.fragmentShader =
      'uniform sampler2D uCrack;\nuniform float uCracks;\nvarying vec2 vCUv;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         { vec4 cr = texture2D(uCrack, vCUv);
           float vis = step(cr.r, uCracks) * smoothstep(0.25, 0.75, cr.g);
           diffuseColor.rgb *= 1.0 - 0.86 * vis; }`,
      );
  };
  mat.customProgramCacheKey = () => 'home-crack-v1';
}

// ---------------------------------------------------------------- Haiku egg

function buildHaikuEgg(root) {
  const W = HAIKU_W;
  const H = HAIKU_H;
  const speck = tex(haikuSpeckleCanvas(), true, null);
  const crackTex = tex(crackCanvas(5), false);
  const bottomMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1dfc0,
    map: speck,
    roughness: 0.42,
    sheen: 0.3,
    sheenColor: new THREE.Color(0xfff8ee),
    sheenRoughness: 0.45,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    side: THREE.DoubleSide,
  });
  const topMat = bottomMat.clone();
  const crackUniforms = {};
  addCrackShader(topMat, crackTex, crackUniforms);

  const eggRoot = new THREE.Group();
  eggRoot.name = 'haikuEgg';
  eggRoot.matrixAutoUpdate = false;
  root.add(eggRoot);
  const bottomGeo = eggGeo(W, H, 72, 40, () => 0, (th) => haikuSeam(th));
  const bottom = mesh(bottomGeo, bottomMat, eggRoot, null);

  // Zig-zag seam: a thin darker groove where the two halves meet (same six-tooth profile as the split).
  const seamMat = new THREE.MeshStandardMaterial({ color: 0xa88459, roughness: 0.6 });
  const seamPts = [];
  for (let k = 0; k < 240; k++) {
    const th = (k / 240) * Math.PI * 2;
    const sm = haikuSeam(th);
    const rr = (W / 2) * eggRho(sm) + 0.001;
    seamPts.push(new THREE.Vector3(Math.cos(th) * rr, H * sm, Math.sin(th) * rr));
  }
  const seamCurve = new THREE.CatmullRomCurve3(seamPts, true);
  mesh(new THREE.TubeGeometry(seamCurve, 480, 0.0026, 5, true), seamMat, eggRoot, null, false, false);

  // Top half is a child of the scene root so it can be detached and placed freely.
  const topGroup = new THREE.Group();
  topGroup.name = 'haikuTop';
  topGroup.matrixAutoUpdate = false;
  root.add(topGroup);
  // The top half pivots on its own centroid, so a detached `pos` is the centre of the top half.
  const topGeo = eggGeo(W, H, 72, 40, (th) => haikuSeam(th), () => 1);
  topGeo.translate(0, -HAIKU_TOP_C, 0);
  const top = mesh(topGeo, topMat, topGroup, null);

  return { eggRoot, topGroup, bottom, top, crackUniforms, bottomMat, topMat };
}

// ---------------------------------------------------------------- Fable egg (gold filigree)

const FRONT = Math.PI / 2; // +Z, toward the readers

// Point on the Fable shell at (theta, s), pushed `off` metres along the outward normal.
function fablePt(th, s, off) {
  const n = eggNormal(s, FABLE_H, FABLE_W);
  const rho = (FABLE_W / 2) * eggRho(s) + off * n[0];
  const y = FABLE_H * s - FABLE_SINK + off * n[1];
  return new THREE.Vector3(Math.cos(th) * rho, y, Math.sin(th) * rho);
}

// Outward normal in 3D at (th, s).
function fableNormal3(th, s) {
  const n = eggNormal(s, FABLE_H, FABLE_W);
  return new THREE.Vector3(Math.cos(th) * n[0], n[1], Math.sin(th) * n[0]).normalize();
}

// Orientation that lays a flat (XY-plane) piece onto the shell at (th, s).
function surfaceQuat(th, s) {
  const q = new THREE.Quaternion();
  q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fableNormal3(th, s));
  return q;
}

// Feature flat piece placed on the shell at (th, s), with an in-plane rotation.
function placeOnShell(geo, mat, parent, th, s, off, spin = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(fablePt(th, s, off));
  const q = surfaceQuat(th, s);
  const qz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin);
  m.quaternion.copy(q.multiply(qz));
  m.castShadow = true;
  parent.add(m);
  return m;
}

function starShape(outer, inner, pts = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < pts * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / (pts * 2)) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

function buildFableEgg(root) {
  const eggRootG = new THREE.Group();
  eggRootG.name = 'fableEgg';
  eggRootG.position.set(...ANCHORS.fEgg);
  root.add(eggRootG);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: COL.fable,
    roughness: 0.3,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xfff3d6),
    sheenRoughness: 0.35,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    emissive: new THREE.Color(0xffcf7a),
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const shellGeo = eggGeo(FABLE_W, FABLE_H, 96, 56, () => 0, () => 1, FABLE_SINK);
  const shell = mesh(shellGeo, shellMat, eggRootG, null);

  // Gold filigree (raised, metallic, emissive with the inner glow).
  // Starts as a subtle matte tan line work (daylight); update() restores the rich metallic gold as the egg glows.
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b4c,
    metalness: 0.2,
    roughness: 0.62,
    emissive: new THREE.Color(0xffb347),
    emissiveIntensity: 0.02,
  });
  const filigree = new THREE.Group();
  filigree.name = 'filigree';
  eggRootG.add(filigree);

  const tubeRadius = 0.0095;
  // Two scalloped belts around the shell.
  [0.4, 0.78].forEach((s0, bi) => {
    const pts = [];
    const K = 140;
    for (let k = 0; k < K; k++) {
      const th = (k / K) * Math.PI * 2;
      pts.push(fablePt(th, s0 + 0.012 * Math.sin(9 * th + bi), 0.012));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    mesh(new THREE.TubeGeometry(curve, 280, tubeRadius, 6, true), goldMat, filigree, null);
  });

  // Swirls: spirals that wind inward, each with a dot at its heart.
  const swirlCenters = [
    [FRONT - 0.55, 0.52, 1], [FRONT + 0.55, 0.52, -1], [FRONT - 0.2, 0.86, -1], [FRONT + 0.2, 0.86, 1],
    [FRONT - 1.1, 0.3, 1], [FRONT + 1.1, 0.3, -1],
    [-Math.PI / 2, 0.55, 1], [-Math.PI / 2 - 0.9, 0.66, -1], [-Math.PI / 2 + 0.9, 0.66, 1], [0.2, 0.6, -1], [Math.PI, 0.46, 1],
  ];
  swirlCenters.forEach(([thc, sc, dir], si) => {
    const pts = [];
    const turns = 1.6;
    const R0 = 0.11;
    const K = 60;
    const rhoC = (FABLE_W / 2) * eggRho(sc);
    for (let k = 0; k <= K; k++) {
      const u = k / K;
      const phi = u * turns * Math.PI * 2 * dir;
      const rr = R0 * (1 - 0.82 * u);
      const dx = Math.cos(phi) * rr;
      const dy = Math.sin(phi) * rr;
      const th = thc + dx / Math.max(rhoC, 0.12);
      const s = sc + dy / FABLE_H;
      pts.push(fablePt(th, s, 0.011));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    mesh(new THREE.TubeGeometry(curve, 120, tubeRadius * 0.82, 6, false), goldMat, filigree, null);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), goldMat);
    dot.position.copy(fablePt(thc, sc, 0.012));
    dot.castShadow = true;
    filigree.add(dot);
    void si;
  });

  // Tiny stars scattered over the shell.
  const starGeo = new THREE.ExtrudeGeometry(starShape(0.03, 0.013), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 2, steps: 1 });
  const stars = [
    [FRONT - 0.95, 0.66, 0.3], [FRONT + 0.95, 0.7, -0.2], [FRONT - 0.36, 0.34, 0.1], [FRONT + 0.4, 0.36, 0.5],
    [FRONT - 0.7, 0.9, 0], [FRONT + 0.05, 0.94, 0.2], [0.9, 0.46, 0.1], [-0.6, 0.72, 0.4],
    [-1.8, 0.56, 0.1], [2.4, 0.72, 0.2], [FRONT + 1.6, 0.6, 0.2], [-FRONT + 0.4, 0.66, 0.1],
  ];
  stars.forEach(([th, s, spin], i) => {
    const size = 0.9 + (i % 3) * 0.15;
    placeOnShell(starGeo, goldMat, filigree, th, s, 0.01, spin).scale.setScalar(size);
  });

  // Open-book glyph on the front, drawn as raised gold line art only: two page outlines, a spine and a few text
  // strokes per page. No filled panel, so when the gold glows it reads as lit lines, never as a lit window.
  const BOOK_S = 0.58;
  const bookRho = (FABLE_W / 2) * eggRho(BOOK_S);
  const bookPt = (x, y) => fablePt(FRONT - (1.05 * x) / bookRho, BOOK_S + (1.05 * y) / FABLE_H, 0.014);
  const bookLine = (pts2, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(pts2.map(([x, y]) => bookPt(x, y)), closed);
    mesh(new THREE.TubeGeometry(curve, 64, 0.0052, 6, closed), goldMat, filigree, null);
  };
  bookLine([[0, 0.022], [-0.045, 0.07], [-0.1, 0.08], [-0.14, 0.05], [-0.14, -0.05], [-0.1, -0.075], [-0.045, -0.065], [0, -0.03]]);
  bookLine([[0, 0.022], [0.045, 0.07], [0.1, 0.08], [0.14, 0.05], [0.14, -0.05], [0.1, -0.075], [0.045, -0.065], [0, -0.03]]);
  bookLine([[0, 0.022], [0, -0.03]]);
  for (const y of [0.034, 0.011, -0.012]) {
    bookLine([[-0.12, y], [-0.06, y + 0.002]]);
    bookLine([[0.06, y + 0.002], [0.12, y]]);
  }

  // Inner light for the glow pass: a soft pale glow shell is emissive, filigree carries most of the bloom.

  // Zig-zag crack on the front. Built once, revealed with setDrawRange (grows along the path).
  const crackPts = [];
  const KC = 22;
  for (let k = 0; k <= KC; k++) {
    const u = k / KC;
    const th = FRONT + (k % 2 ? 0.075 : -0.075) + 0.02 * Math.sin(u * 9);
    const s = 0.42 + u * 0.5;
    crackPts.push(fablePt(th, s, 0.009));
  }
  const crackCurve = new THREE.CatmullRomCurve3(crackPts);
  const crackGeo = new THREE.TubeGeometry(crackCurve, 260, 0.0048, 5, false);
  const crackTotal = crackGeo.index.count;
  const crackMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d0,
    emissive: new THREE.Color(0xfff2c8),
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  const crack = mesh(crackGeo, crackMat, eggRootG, null, false, false);
  crack.geometry.setDrawRange(0, 0);

  // Inner glow light (one point light), placed in front of the shell at mid height.
  const light = new THREE.PointLight(0xffc86b, 0, 5, 1.6);
  light.position.set(ANCHORS.fEgg[0], 0.5, ANCHORS.fEgg[2] + 0.55);
  root.add(light);

  return { eggRoot: eggRootG, shell, shellMat, goldMat, crack, crackMat, crackTotal, light };
}

// ---------------------------------------------------------------- palm-frond heap (dry fronds leaning on the Fable egg)

const LEAF_JOINTS = 5;
const LEAF_OFF = 0.042; // hover above the shell so the fronds read as lying on it
const FE = ANCHORS.fEgg;
const LEAF_UP = new THREE.Vector3(0, 1, 0);
const STRAW = 0xd8be86;
const TAN = 0xc4a06a;
const LIGHT_BROWN = 0xa9834f;
const SAGE = 0x8faf7a;
const SAGE_PALE = 0xa9c29a;

// One entry per frond. az: azimuth round the Fable egg of the tip on the sand (0 = +X, PI/2 = +Z, the readers' side).
// sandAz: azimuth where the frond meets the shell (default az: a straight run on the sand). topAz: azimuth of the
// stem on the shell. endS: shell height where the stem rests (0 = sand line, 1 = pole); a low endS leaves the upper
// shell bare. tipR: tip distance from the egg axis. len: frond length (m), capped by the path. density: leaflets per
// side per joint (sparse, so the shell shows through the gaps). layer: stacking, 0 lowest. t0: lift at which the frond
// starts to fly. flight: direction it flies at lift 1 (toward -X/+Y). spin/tumble: how it turns in flight.
const FRONDS = [
  // Front-bottom frond: lies diagonally across the front, its tip past the far end of the FABLE writing, stem low on the shell.
  { az: 0.84, sandAz: 1.42, topAz: 1.5, endS: 0.3, tipR: 2.45, via: [[2.02, 1.07], [1.8, 1.35]], len: 3.2, density: 11, layer: 2, t0: 0.16, flight: [-3.8, 2.6, -0.6], spin: 2.6, tumble: 1, seed: 909, dry: true, col: [STRAW, TAN] },
  // Right-side lean: tip on the sand off the right, stem resting against the right shoulder.
  { az: -0.1, sandAz: -0.05, topAz: 0.35, endS: 0.5, tipR: 1.8, len: 2.1, density: 9, layer: 1, t0: 0.22, flight: [-3.4, 2.9, 0.5], spin: -2.2, tumble: -1, seed: 311, dry: true, col: [TAN, LIGHT_BROWN] },
  // Back-left lean: stem rests on the back-left shoulder.
  { az: 3.75, sandAz: 3.9, topAz: 4.2, endS: 0.55, tipR: 1.7, len: 2.2, density: 9, layer: 0, t0: 0.28, flight: [-3.1, 3.0, -0.2], spin: -2.4, tumble: -1, seed: 733, dry: true, col: [LIGHT_BROWN, TAN] },
  // Left-front lean: the one faded sage frond.
  { az: 2.5, sandAz: 2.85, topAz: 3.0, endS: 0.5, tipR: 1.45, len: 1.9, density: 6, layer: 1, t0: 0.34, flight: [-3.3, 2.9, 0.8], spin: -2.8, tumble: -1, seed: 457, faded: true, col: [SAGE, SAGE_PALE] },
  // Back-right small dry frond, tucked behind the shell.
  { az: 4.9, sandAz: 4.75, topAz: 4.5, endS: 0.45, tipR: 1.25, len: 1.5, density: 5, layer: 0, t0: 0.42, flight: [-3.5, 2.7, -0.9], spin: 1.9, tumble: 1, seed: 149, dry: true, col: [STRAW, TAN] },
];

// Frond path in world space, sampled from the tip (arc 0) along the sand, then up the shell to the stem.
// Profile samples are [rho (distance from the egg axis), height, azimuth].
function frondPath(spec) {
  const sC = FABLE_SINK / FABLE_H; // where the shell meets the sand
  const off = LEAF_OFF + 0.035 * spec.layer;
  const gy = 0.012 + 0.01 * spec.layer;
  const rhoC = (FABLE_W / 2) * eggRho(sC) + off;
  const sandAz = spec.sandAz ?? spec.az;
  const prof = [];
  // Sand run: straight in polar terms unless the spec gives via-points ([rho, az]) to bend it, e.g. to follow writing.
  const stops = [[spec.tipR, spec.az], ...(spec.via ?? []), [rhoC, sandAz]];
  for (let j = 0; j + 1 < stops.length; j++) {
    const [r0, a0] = stops[j];
    const [r1, a1] = stops[j + 1];
    for (let k = j === 0 ? 0 : 1; k <= 24; k++) prof.push([r0 + (r1 - r0) * (k / 24), gy, a0 + (a1 - a0) * (k / 24)]);
  }
  const N = 90;
  for (let k = 1; k <= N; k++) {
    const s = sC + (spec.endS - sC) * (k / N);
    const n = eggNormal(s, FABLE_H, FABLE_W);
    prof.push([(FABLE_W / 2) * eggRho(s) + off * n[0], FABLE_H * s - FABLE_SINK + off * n[1], sandAz + ((spec.topAz ?? sandAz) - sandAz) * Math.pow(k / N, 0.8)]);
  }
  const out = [];
  let arc = 0;
  let prev = null;
  for (const [rho, y, az] of prof) {
    const p = new THREE.Vector3(FE[0] + Math.cos(az) * rho, y, FE[2] + Math.sin(az) * rho);
    if (prev) arc += p.distanceTo(prev);
    out.push({ p, arc });
    prev = p;
    if (arc > spec.len + 0.2) break;
  }
  return out;
}

function sampleFrond(path, arc) {
  let i = 1;
  while (i < path.length - 1 && path[i].arc < arc) i++;
  const a = path[i - 1];
  const b = path[i];
  const k = b.arc - a.arc > 1e-9 ? (arc - a.arc) / (b.arc - a.arc) : 0;
  return new THREE.Vector3().lerpVectors(a.p, b.p, clamp(k));
}

function tangentAt(path, arc) {
  const e = 0.01;
  const a = sampleFrond(path, Math.max(0, arc - e));
  const b = sampleFrond(path, arc + e);
  return b.sub(a).normalize();
}

// One frond: five hinged joints along its path (the tip joint peels first), with sparse leaflets on every joint.
function buildFrondRig(root, spec, mats, idx) {
  const path = frondPath(spec);
  const frondLen = Math.min(spec.len, path[path.length - 1].arc);
  const seg = frondLen / LEAF_JOINTS;
  // Joint i pivots at arc A_i = L - i*seg (i = 0 at the stem end). Joint i owns arc [A_i - seg, A_i].
  const pivotArc = (i) => frondLen - i * seg;
  const pivots = [];
  for (let i = 0; i < LEAF_JOINTS; i++) pivots.push(sampleFrond(path, pivotArc(i)));
  pivots.push(sampleFrond(path, 0));

  const D = new THREE.Vector3(Math.cos(spec.az), 0, Math.sin(spec.az));
  const LAT = new THREE.Vector3().crossVectors(D, LEAF_UP).normalize(); // peel axis, lateral to the frond

  const wrapper = new THREE.Group();
  wrapper.name = `leafFlight${idx}`;
  wrapper.position.copy(pivots[0]);
  root.add(wrapper);

  const cols = spec.col.map((c) => new THREE.Color(c));
  const leafMat = spec.dry ? mats.dry : mats.green;
  const rachisMat = spec.dry || spec.faded ? mats.dryRachis : mats.rachis;
  const r = rng(spec.seed);
  const joints = [];
  let parent = wrapper;
  for (let i = 0; i < LEAF_JOINTS; i++) {
    const pivot = pivots[i];
    const joint = new THREE.Group();
    joint.name = `leafJoint${i}`;
    if (i === 0) joint.position.set(0, 0, 0);
    else joint.position.copy(pivots[i].clone().sub(pivots[i - 1]));
    parent.add(joint);
    parent = joint;
    joints.push(joint);

    // Rachis: this joint's tip-ward piece, in local coordinates (pivot at origin).
    const rachisPts = [];
    const K = 22;
    for (let k = 0; k <= K; k++) rachisPts.push(sampleFrond(path, pivotArc(i) - (seg * k) / K).sub(pivot));
    const rachis = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rachisPts), 24, spec.dry ? 0.012 : 0.016, 6, false), rachisMat);
    rachis.castShadow = true;
    joint.add(rachis);

    // Leaflets: a sparse set per side, sprouting laterally and angling toward the tip, drooping over the shell.
    const perSide = spec.density ?? 7;
    const count = perSide * 2;
    const inst = new THREE.InstancedMesh(mats.leafGeo, leafMat, count);
    inst.castShadow = true;
    inst.receiveShadow = true;
    const m4 = new THREE.Matrix4();
    const basis = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const col = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const side = k % 2 ? 1 : -1;
      const f = (Math.floor(k / 2) + 0.5) / perSide;
      const arc = pivotArc(i) - seg * f;
      const base = sampleFrond(path, arc);
      const T = tangentAt(path, arc); // points stem-ward
      const u = clamp(arc / frondLen); // 0 tip .. 1 stem
      const len = (spec.dry ? 0.46 : 0.54) * Math.pow(Math.max(0, Math.sin(Math.PI * (0.14 + 0.8 * u))), 0.6) + 0.06;
      const ang = 0.7 + 0.2 * r();
      const dir = new THREE.Vector3().addScaledVector(T, -Math.cos(ang)).addScaledVector(LAT, side * Math.sin(ang));
      dir.y -= (spec.dry ? 0.5 : 0.4) * (base.y > 0.2 ? 1 : 0.2);
      if (base.y < 0.18 && dir.y < 0) dir.y = 0.02;
      dir.normalize();
      const Yb = new THREE.Vector3().copy(LAT).addScaledVector(dir, -LAT.dot(dir)).normalize();
      const Zb = new THREE.Vector3().crossVectors(dir, Yb).normalize();
      basis.makeBasis(dir, Yb, Zb);
      q.setFromRotationMatrix(basis);
      scl.set(len, len * (spec.dry ? 0.6 : 0.95), 1);
      pos.copy(base).sub(pivot);
      m4.compose(pos, q, scl);
      inst.setMatrixAt(k, m4);
      col.copy(cols[Math.floor(r() * cols.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.05);
      inst.setColorAt(k, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    joint.add(inst);
  }

  return {
    wrapper,
    joints,
    lat: LAT,
    stemPivot: pivots[0].clone(),
    t0: spec.t0,
    flight: new THREE.Vector3(...spec.flight),
    spin: spec.spin,
    tumble: spec.tumble,
  };
}

function buildFrond(root) {
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.45, 0.16, 1, 0);
  leafShape.quadraticCurveTo(0.45, -0.1, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);
  // Slight curl: each leaflet bows out of its plane toward the tip, so the sparse leaflets catch the light.
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) lp.setZ(i, 0.1 * lp.getX(i) ** 2);
  leafGeo.computeVertexNormals();
  const mats = {
    leafGeo,
    green: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, side: THREE.DoubleSide }),
    dry: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }),
    rachis: new THREE.MeshStandardMaterial({ color: COL.rachis, roughness: 0.7 }),
    dryRachis: new THREE.MeshStandardMaterial({ color: 0xa88c55, roughness: 0.8 }),
  };
  return { rigs: FRONDS.map((spec, i) => buildFrondRig(root, spec, mats, i)) };
}

// ---------------------------------------------------------------- sand writing

const WRIT_W = 1536;
const WRIT_H = 384;

function heartPath(g, cx, cy, size) {
  g.beginPath();
  g.moveTo(cx, cy + size * 0.36);
  g.bezierCurveTo(cx - size * 0.62, cy - size * 0.1, cx - size * 0.52, cy - size * 0.72, cx, cy - size * 0.3);
  g.bezierCurveTo(cx + size * 0.52, cy - size * 0.72, cx + size * 0.62, cy - size * 0.1, cx, cy + size * 0.36);
  g.closePath();
}

// Lays out the text (+ optional heart) to fit the canvas and paints the three maps:
// colour (rim light + groove), alpha (coverage), bump (raised lip + groove).
function paintWriting(cvs, text, heart) {
  const W = WRIT_W;
  const H = WRIT_H;
  const measure = cvs.color.getContext('2d');
  measure.font = '600 200px "Caveat"';
  const tw = measure.measureText(text).width;
  const heartW = heart ? 0.62 * 200 : 0;
  const gap = heart ? 0.2 * 200 : 0;
  const total = tw + gap + heartW;
  const fs = Math.min((200 * W * 0.86) / total, H * 0.66);
  const scale = fs / 200;
  const x0 = (W - total * scale) / 2;
  const base = H * 0.7;
  const lw = fs * 0.045;

  const drawShape = (g) => {
    g.font = `600 ${fs}px "Caveat"`;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.fillText(text, x0, base);
    g.strokeText(text, x0, base);
    if (heart) {
      heartPath(g, x0 + (tw + gap + heartW * 0.5) * scale, base - fs * 0.32, fs * 0.5);
      g.fill();
      g.stroke();
    }
  };
  const setup = (g, fill, stroke, blur, dx, dy) => {
    g.setTransform(1, 0, 0, 1, dx, dy);
    g.filter = blur ? `blur(${blur}px)` : 'none';
    g.fillStyle = fill;
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.lineCap = 'round';
  };

  // alpha (coverage): the carved stroke plus a soft rim, so the decal shows only where there is ink
  {
    const g = cvs.alpha.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    setup(g, '#fff', '#fff', 1.2, 0, 0);
    drawShape(g);
    g.filter = 'none';
  }
  // colour: lighter rim along the lower-right lip, darker groove
  {
    const g = cvs.color.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    setup(g, '#fff3d2', '#fff3d2', 3, fs * 0.03, fs * 0.04);
    drawShape(g);
    setup(g, '#6e4219', '#6e4219', 1.2, 0, 0);
    drawShape(g);
    g.filter = 'none';
  }
  // bump: groove low (black), lip high (white)
  {
    const g = cvs.bump.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, W, H);
    setup(g, '#ffffff', '#ffffff', 4, fs * 0.04, fs * 0.05);
    drawShape(g);
    setup(g, '#000000', '#000000', 1.6, 0, 0);
    drawShape(g);
    g.filter = 'none';
  }
}

function makeWriting(text, heart, width, pos, rotY) {
  const cvs = { color: canvas(WRIT_W, WRIT_H), alpha: canvas(WRIT_W, WRIT_H), bump: canvas(WRIT_W, WRIT_H) };
  const colorTex = tex(cvs.color, true);
  const alphaTex = tex(cvs.alpha, false);
  const bumpTex = tex(cvs.bump, false);
  const paint = () => {
    paintWriting(cvs, text, heart);
    colorTex.needsUpdate = true;
    alphaTex.needsUpdate = true;
    bumpTex.needsUpdate = true;
  };
  paint();
  if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
    document.fonts.load('600 200px "Caveat"').then(paint).catch(() => {});
  }

  const reveal = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: colorTex,
    alphaMap: alphaTex,
    bumpMap: bumpTex,
    bumpScale: 2.2,
    transparent: true,
    depthWrite: false,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uReveal = reveal;
    sh.vertexShader = 'varying vec2 vRevUv;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vRevUv = uv;');
    sh.fragmentShader =
      'uniform float uReveal;\nvarying vec2 vRevUv;\n' +
      sh.fragmentShader.replace(
        'void main() {',
        'void main() {\n if (vRevUv.x > uReveal) discard;',
      ).replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         { float edge = smoothstep(uReveal - 0.025, uReveal, vRevUv.x);
           diffuseColor.rgb *= 1.0 + 0.25 * edge; }`,
      );
  };
  mat.customProgramCacheKey = () => 'home-writing-v1';

  const group = new THREE.Group();
  group.name = `writing-${text}`;
  group.position.set(pos[0], 0.003, pos[2]);
  group.rotation.y = rotY;
  const planeH = (width * WRIT_H) / WRIT_W;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, planeH), mat);
  plane.rotation.x = -Math.PI / 2; // local +y → −Z, so the text reads upright for readers at +Z
  plane.receiveShadow = true;
  group.add(plane);
  return { group, reveal, mat, paint };
}

function buildWriting(root) {
  const haiku = makeWriting('HAIKU 5.5', true, 1.6, ANCHORS.writingHaiku, 0);
  const fable = makeWriting('FABLE 5.5', false, 1.2, ANCHORS.writingFable, -0.21);
  root.add(haiku.group);
  root.add(fable.group);
  return { haiku, fable };
}

// ---------------------------------------------------------------- assembly

export function createHome(scene) {
  const root = new THREE.Group();
  root.name = 'home';
  scene.add(root);

  const castle = buildCastle(root);
  buildNest(root);
  const haiku = buildHaikuEgg(root);
  const fable = buildFableEgg(root);
  const frond = buildFrond(root);
  const writing = buildWriting(root);

  const pennantBase = castle.pennantBase;
  const pennantPos = castle.pennantGeo.attributes.position;
  const eggM = new THREE.Matrix4();
  const tmpM = new THREE.Matrix4();
  const eggQ = new THREE.Quaternion();
  const eggE = new THREE.Euler();
  const eggP = new THREE.Vector3();
  const UNIT = new THREE.Vector3(1, 1, 1);

  const filDay = new THREE.Color(0x9c7b4c); // matte tan line work in daylight
  const filGold = new THREE.Color(COL.gold); // the rich metallic gold of the glowing egg
  const update = (t, s = {}, env = null) => {
    void env;
    // ---- castle
    const doorOpen = clamp(s.castle?.door ?? 0);
    castle.door.rotation.y = doorOpen * 1.75; // swings inward (into the empty keep cavity)
    const lit = clamp(s.castle?.windows ?? 0);
    castle.winMat.emissiveIntensity = lit * 2.6;
    castle.interiorMat.emissiveIntensity = lit * 0.5;

    // pennant: waves along its length, stronger with wind and gusts
    const wind = s.wind ?? 0.25;
    const gust = s.gust ?? 0;
    const amp = 0.012 + 0.03 * wind + 0.05 * gust;
    for (let i = 0; i < pennantPos.count; i++) {
      const bx = pennantBase[i * 3];
      const k = bx / 0.34;
      const w = Math.sin(bx * 11 - t * (6 + 4 * wind)) * amp * k;
      pennantPos.setXYZ(i, bx, pennantBase[i * 3 + 1] - 0.012 * k * k, pennantBase[i * 3 + 2] + w);
    }
    pennantPos.needsUpdate = true;

    // ---- Haiku egg
    const h = s.hEgg ?? {};
    haiku.eggRoot.visible = h.visible !== false;
    const hOff = h.offset ?? [0, 0, 0];
    eggP.set(ANCHORS.hEgg[0] + hOff[0], ANCHORS.hEgg[1] + hOff[1], ANCHORS.hEgg[2] + hOff[2]);
    eggE.set(h.lean ?? 0, 0, h.wobble ?? 0);
    eggQ.setFromEuler(eggE);
    eggM.compose(eggP, eggQ, UNIT);
    haiku.eggRoot.matrix.copy(eggM);
    haiku.eggRoot.matrixAutoUpdate = false;
    haiku.bottom.visible = h.bottomVisible !== false;
    haiku.crackUniforms.uCracks.value = clamp(h.cracks ?? 0);
    const top = h.top ?? { attached: true };
    const topVisible = h.visible !== false && (top.attached || !!top.pos);
    haiku.topGroup.visible = topVisible;
    if (topVisible) {
      if (top.attached) {
        tmpM.makeTranslation(0, HAIKU_TOP_C, 0);
        haiku.topGroup.matrix.multiplyMatrices(eggM, tmpM);
      } else {
        eggE.set(top.rot?.[0] ?? 0, top.rot?.[1] ?? 0, top.rot?.[2] ?? 0);
        eggQ.setFromEuler(eggE);
        eggP.set(top.pos[0], top.pos[1], top.pos[2]);
        haiku.topGroup.matrix.compose(eggP, eggQ, UNIT);
      }
      haiku.topGroup.matrixAutoUpdate = false;
    }

    // ---- Fable egg
    const fe = s.fEgg ?? {};
    const glow = clamp(fe.glow ?? 0);
    const pulse = clamp(fe.pulse ?? 0);
    const crackAmt = clamp(fe.crack ?? 0);
    // filigree: matte tan by day; the rich metallic gold returns as the egg glows, and at night
    const gk = smoothstep(0, 0.3, Math.max(glow, clamp(env?.night ?? 0)));
    fable.goldMat.color.copy(filDay).lerp(filGold, gk);
    fable.goldMat.metalness = 0.2 + 0.8 * gk;
    fable.goldMat.roughness = 0.62 - 0.4 * gk;
    fable.goldMat.emissiveIntensity = 0.02 + 0.13 * gk + glow * 2.2 * (1 + 0.8 * pulse);
    fable.shellMat.emissiveIntensity = glow * 0.18 + pulse * 0.08;
    fable.light.intensity = glow * 3.2 * (1 + 0.3 * pulse);
    fable.crackMat.emissiveIntensity = crackAmt * 4.5;
    fable.crack.visible = crackAmt > 0;
    fable.crack.geometry.setDrawRange(0, Math.floor(fable.crackTotal * crackAmt));

    // ---- palm-frond mound: each frond peels up from its tip, then flies off on its own arc toward -X/+Y
    const lift = clamp(s.leaf?.lift ?? 0);
    for (const rig of frond.rigs) {
      const K = rig.joints.length;
      rig.joints.forEach((joint, i) => {
        const delay = ((K - 1 - i) / (K - 1)) * 0.35;
        const p = clamp((lift - delay) / 0.65);
        joint.quaternion.setFromAxisAngle(rig.lat, 0.25 * smoothstep(0, 1, p));
      });
      const f = clamp((lift - rig.t0) / (1 - rig.t0));
      const fl = Math.pow(smoothstep(0, 1, f), 1.35);
      const sp = rig.stemPivot;
      rig.wrapper.position.set(
        sp.x + rig.flight.x * fl,
        sp.y + rig.flight.y * fl + 0.9 * Math.sin(Math.PI * fl), // bows up: an arc, not a straight line
        sp.z + rig.flight.z * fl,
      );
      rig.wrapper.rotation.set(0.3 * fl, rig.spin * fl, 0.5 * rig.tumble * fl);
    }

    // ---- sand writing: left-to-right reveal (like a pen stroke)
    writing.haiku.reveal.value = clamp(s.writing?.haiku ?? 0);
    writing.fable.reveal.value = clamp(s.writing?.fable ?? 1);
  };

  return { update };
}
