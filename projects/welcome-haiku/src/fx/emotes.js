// Emotes: chunky voxel pixel-art icons. Each icon part is one merged geometry (one box per glyph cell),
// pooled as meshes. Everything is a pure function of t: pop 0 -> 1.1 -> 1.0, drift, bob, then shrink and
// fade over the last 0.2 s. Billboard yaw only, toward scene.userData.camera (falls back to facing +Z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smoothstep, outBack, outSine, wobble, TAU } from '../core/ease.js';

const CELL = 0.035;   // voxel size at scale 1 (m)
const VOX = 0.94;     // fill ratio: a thin groove between voxels reads as toy plastic
const POOL = 16;      // meshes per part; a part grows on demand if more icons are live at once
const POP = 0.2;      // pop-in time (s)
const FADE = 0.2;     // shrink and fade-out time (s)
const DRIFT = 0.12;   // rise over the life, m x scale
const ORIGIN = [0, 0, 0];

// Glyph legend: '#' main colour, 's' shade, 'w' glint, '.' empty. Row 0 is the top.
const HEART = [
  '.##.##.',
  '#w#####',
  '#######',
  '#######',
  '.#####.',
  '..#s#..',
  '...#...',
];
const SPARKLE = [
  '...s...',
  '...#...',
  '..###..',
  's##w##s',
  '..###..',
  '...#...',
  '...s...',
];
const BANG = [
  '.###.',
  '.w##.',
  '.###.',
  '.###s',
  '.....',
  '.###.',
  '.###.',
];
const QUESTION = [
  '.###.',
  '#w..#',
  '....#',
  '...#.',
  '..#..',
  '.....',
  '..#..',
];
const NOTE = [
  '...##',
  '...#.',
  '...#.',
  '...#.',
  '...#.',
  '.###.',
  '##s..',
];
const DROP = [
  '..#..',
  '..#..',
  '.###.',
  '.w##.',
  '#####',
  '#####',
  '.sss.',
];
const Z3 = ['###', '.#.', '###'];
const Z5 = ['#####', '...#.', '..#..', '.#...', '#####'];
const Z7 = ['#######', '.....##', '....##.', '...##..', '..##...', '.##....', '#######'];

const PARTS = {
  heart: { rows: HEART, main: '#FF4F7B', shade: '#C92A5C', glint: '#FFE3EC' },
  sparkle: { rows: SPARKLE, main: '#FFE27A', shade: '#E0A93A', glint: '#FFFBE0' },
  bang: { rows: BANG, main: '#FF6B4A', shade: '#C7412A', glint: '#FFC2B0' },
  question: { rows: QUESTION, main: '#6EA8FF', shade: '#3A74D6', glint: '#CFE2FF' },
  note: { rows: NOTE, main: '#7B6CF6', shade: '#4C3FCB', glint: '#D7D0FF' },
  sweat: { rows: DROP, main: '#8FD3FF', shade: '#4FA8E0', glint: '#FFFFFF' },
  zzzS: { rows: Z3, main: '#A9B8FF', shade: '#7F92E8', glint: '#E6EBFF' },
  zzzM: { rows: Z5, main: '#A9B8FF', shade: '#7F92E8', glint: '#E6EBFF' },
  zzzL: { rows: Z7, main: '#A9B8FF', shade: '#7F92E8', glint: '#E6EBFF' },
};

// One merged geometry per part: a box per glyph cell, vertex colours carry the palette roles.
function glyphGeometry({ rows, main, shade = main, glint = main }) {
  const H = rows.length, W = rows[0].length;
  const roles = { '#': new THREE.Color(main), s: new THREE.Color(shade), w: new THREE.Color(glint) };
  const cell = new THREE.BoxGeometry(CELL * VOX, CELL * VOX, CELL * VOX);
  const cells = [];
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const col = roles[rows[r][c]];
      if (!col) continue;
      const g = cell.clone();
      g.translate((c - (W - 1) / 2) * CELL, ((H - 1) / 2 - r) * CELL, 0);
      const rgb = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < rgb.length; i += 3) { rgb[i] = col.r; rgb[i + 1] = col.g; rgb[i + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      cells.push(g);
    }
  }
  const merged = mergeGeometries(cells, false);
  for (const g of cells) g.dispose();
  cell.dispose();
  return merged;
}

export function createEmotes(scene) {
  const root = new THREE.Group();
  root.name = 'emotes';
  scene.add(root);

  const pools = {};
  let cam = null;
  let camX = 0, camZ = 0;

  function addMesh(pool) {
    const m = new THREE.Mesh(pool.geometry, pool.template.clone());
    m.castShadow = true;
    m.receiveShadow = false;
    m.visible = false;
    root.add(m);
    pool.meshes.push(m);
  }

  for (const part of Object.keys(PARTS)) {
    const spec = PARTS[part];
    const template = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.5,
      clearcoat: 0.25,
      clearcoatRoughness: 0.45,
      emissive: new THREE.Color(spec.main),
      emissiveIntensity: 0.22,   // slight self-light so the icons read in dusk and night
      transparent: true,
    });
    pools[part] = { geometry: glyphGeometry(spec), template, meshes: [], used: 0 };
    for (let i = 0; i < POOL; i++) addMesh(pools[part]);
  }

  // Place one icon part at world position (x, y, z). Yaw is toward the camera; roll is in the icon plane.
  function put(part, x, y, z, sc, roll, opacity) {
    if (sc < 1e-3 || opacity < 1e-3) return;
    const pool = pools[part];
    if (pool.used === pool.meshes.length) addMesh(pool);
    const m = pool.meshes[pool.used++];
    const yaw = cam ? Math.atan2(camX - x, camZ - z) : 0;
    m.visible = true;
    m.position.set(x, y, z);
    m.rotation.set(0, yaw, roll);
    m.scale.setScalar(sc);
    m.material.opacity = opacity;
  }

  const pop = (τ) => (τ <= 0 ? 0 : τ >= POP ? 1 : outBack(τ / POP));
  const fadeOut = (τ, L) => 1 - smoothstep(L - FADE, L, τ);

  function heart(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN, seed = it.seed ?? 0;
    const lift = DRIFT * s * outSine(clamp(τ / L));
    const fade = fadeOut(τ, L);
    put('heart', x, y + lift + 0.01 * s * Math.sin(TAU * 1.2 * τ + seed), z,
      s * pop(τ) * fade, 0.14 * Math.sin(TAU * 0.6 * τ + seed * 2), fade);
  }

  // Three small hearts popping in sequence, arranged as a little cluster.
  const HEART3 = [[-0.11, 0.0, 0.62], [0.0, 0.07, 0.9], [0.11, 0.0, 0.62]];
  function hearts3(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN, seed = it.seed ?? 0;
    const lift = DRIFT * s * outSine(clamp(τ / L));
    const fade = fadeOut(τ, L);
    for (let i = 0; i < 3; i++) {
      const ti = τ - i * 0.16;
      if (ti < 0) continue;
      const [dx, dy, m] = HEART3[i];
      put('heart', x + dx * s, y + dy * s + lift + 0.01 * s * Math.sin(TAU * 1.2 * τ + seed + i), z,
        s * m * pop(ti) * fade, 0.14 * Math.sin(TAU * 0.6 * τ + seed + i), fade);
    }
  }

  function sparkle(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN, seed = it.seed ?? 0;
    const lift = DRIFT * s * outSine(clamp(τ / L));
    const fade = fadeOut(τ, L);
    const twinkle = 1 + 0.08 * Math.sin(TAU * 2 * τ + seed);
    put('sparkle', x, y + lift, z, s * pop(τ) * fade * twinkle, 0.5 * Math.sin(TAU * 0.4 * τ + seed), fade);
  }

  // Startled "!" that shakes on the pop and then drifts up.
  function bang(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN;
    const lift = DRIFT * s * outSine(clamp(τ / L));
    const fade = fadeOut(τ, L);
    put('bang', x, y + lift, z, s * pop(τ) * fade, 0.3 * wobble(τ, 0, 3, 3), fade);
  }

  function question(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN, seed = it.seed ?? 0;
    const lift = DRIFT * s * outSine(clamp(τ / L));
    const fade = fadeOut(τ, L);
    put('question', x, y + lift + 0.01 * s * Math.sin(TAU * 1.0 * τ + seed), z,
      s * pop(τ) * fade, 0.18 * Math.sin(TAU * 0.5 * τ + seed), fade);
  }

  // Note bounces on the beat.
  function note(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN, seed = it.seed ?? 0;
    const lift = DRIFT * s * outSine(clamp(τ / L));
    const fade = fadeOut(τ, L);
    put('note', x, y + lift + 0.025 * s * Math.abs(Math.sin(TAU * 1.0 * τ + seed)), z,
      s * pop(τ) * fade, 0.2 * Math.sin(TAU * 0.5 * τ + seed), fade);
  }

  // Sweat drop slides down instead of rising.
  function sweat(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN, seed = it.seed ?? 0;
    const slide = -DRIFT * s * outSine(clamp(τ / L));
    const fade = fadeOut(τ, L);
    put('sweat', x + 0.012 * s * Math.sin(TAU * 1.1 * τ + seed), y + slide, z,
      s * pop(τ) * fade, 0.12 * Math.sin(TAU * 0.9 * τ + seed), fade);
  }

  // Three Z's of growing size, popping in turn and drifting diagonally up and to the right.
  const ZS = [['zzzS', -0.06, 0.0], ['zzzM', 0.0, 0.11], ['zzzL', 0.07, 0.25]];
  function zzz(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN, seed = it.seed ?? 0;
    const o = outSine(clamp(τ / L));
    const fade = fadeOut(τ, L);
    for (let i = 0; i < 3; i++) {
      const ti = τ - i * 0.3;
      if (ti < 0) continue;
      const [part, dx, dy] = ZS[i];
      put(part, x + dx * s + 0.06 * s * o, y + dy * s + 0.12 * s * o, z,
        s * pop(ti) * fade, 0.12 * Math.sin(TAU * 0.5 * τ + i * 1.7 + seed), fade);
    }
  }

  // Three small stars orbiting pos horizontally at 1.5 rev/s, radius 0.12 m x scale.
  function dizzy(it, τ, L) {
    const s = it.scale ?? 1, [x, y, z] = it.pos ?? ORIGIN, seed = it.seed ?? 0;
    const p = pop(τ), fade = fadeOut(τ, L);
    const R = 0.12 * s, w = TAU * 1.5;
    for (let i = 0; i < 3; i++) {
      const a = seed + (i * TAU) / 3 + w * τ;
      put('sparkle', x + R * Math.cos(a), y, z + R * Math.sin(a), 0.5 * s * p * fade, 0, fade);
    }
  }

  const LAYOUT = { heart, sparkle, bang, question, note, sweat, zzz, dizzy, hearts3 };

  return {
    update(t, list) {
      cam = scene.userData.camera || cam;
      if (cam) { camX = cam.position.x; camZ = cam.position.z; }
      for (const k in pools) {
        const p = pools[k];
        p.used = 0;
        for (const m of p.meshes) m.visible = false;
      }
      if (!list) return;
      for (const it of list) {
        if (!it) continue;
        const fn = LAYOUT[it.type];
        if (!fn) continue;
        const L = it.dur ?? 1.5;
        const τ = t - (it.t0 ?? 0);
        if (τ < 0 || τ >= L) continue;
        fn(it, τ, L);
      }
    },
  };
}
