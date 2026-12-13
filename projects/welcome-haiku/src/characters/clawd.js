// Clawd rig: the Claude mascot as a soft vinyl toy built from voxels. See docs/CONTRACTS.md §clawd.
// Rig-local space: feet at the origin, facing +Z, u = 0.1 * scale metres per voxel.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createAccessories } from './accessories.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sstep = (a, b, x) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

/** Gait phase (in cycles) covered by travelling `distance` metres at character scale `scale`. */
export function walkPhase(distance, scale) {
  return distance / (6 * 0.1 * scale);
}

// ---------------------------------------------------------------- cell maps
// Eye maps are drawn for the LEFT eye (screen-left, −x). Columns increase toward +x, rows downward.
// `#` dark, `o` white highlight, `r` heart red, `y` star yellow.
const EYE_MAPS = {
  open: ['.......', '.#####.', '.#o###.', '.#####.', '.#####.', '.#####.', '.......'],
  wide: ['.#####.', '.#oo###', '.#oo###', '.######', '.######', '.######', '.######'],
  happy: ['.......', '..###..', '.##.##.', '#.....#', '#.....#', '.......', '.......'],
  closed: ['.......', '.......', '.......', '#.....#', '##...##', '.#####.', '.......'],
  focus: ['.......', '.......', '.###...', '.####..', '.#####.', '.#####.', '.......'],
  squint: ['.#.....', '..##...', '....##.', '..##...', '.#.....', '.......', '.......'],
  sad: ['.......', '.......', '....##.', '..####.', '.#####.', '.#o###.', '.#####.'],
  heart: ['.......', '.rr.rr.', 'rorrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  star: ['...y...', '...y...', '..yyy..', 'yyyyyyy', '..yyy..', '...y...', '...y...'],
  sleep: ['.......', '.......', '.......', '.......', '#######', '.......', '.......'],
};
const EYE_SHAPES = Object.keys(EYE_MAPS);
const BLINKABLE = new Set(['open', 'wide', 'focus', 'sad']);

const MOUTH_MAPS = {
  o: ['###', '#.#', '###'],
  smile: ['#...#', '.###.'],
  open: ['.###.', '#####', '.###.'],
};

// Shared eye/mouth cell cache keys: anything built from `u` is cached per voxel size.
const ASSETS = new Map();
let BLUSH_TEX = null;

// ---------------------------------------------------------------- geometry helpers
/**
 * Solid pixel shape: one rounded box per contiguous run of `ch` cells in each row (cells touch, no gap).
 * A run reaches into the row above or below wherever that row shares columns, by one bevel, so the rounded
 * edges of neighbouring rows sit inside each other and the rows fuse into one flat, glossy face.
 */
function runs(map, { cell, depth, zc, ch, bevel, mirror = false, ox = 0, oy = 0 }) {
  const H = map.length, W = map[0].length;
  const at = (r, c) => r >= 0 && r < H && c >= 0 && c < W && map[r][c] === ch;
  const parts = [];
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; ) {
      if (!at(r, c)) { c++; continue; }
      const c0 = c;
      while (c < W && at(r, c)) c++;
      const c1 = c - 1;
      // Reach one bevel into a touching neighbour above/below, and sideways past a diagonal one (corner-touching cells).
      let up = 0, down = 0, left = 0, right = 0;
      for (let k = c0 - 1; k <= c1 + 1; k++) {
        if (at(r - 1, k)) up = bevel;
        if (at(r + 1, k)) down = bevel;
      }
      if (at(r - 1, c0 - 1) || at(r + 1, c0 - 1)) left = bevel;
      if (at(r - 1, c1 + 1) || at(r + 1, c1 + 1)) right = bevel;
      const g = new RoundedBoxGeometry((c1 - c0 + 1) * cell + left + right, cell + up + down, depth, 2, bevel);
      const s = mirror ? -1 : 1;
      const x = s * (((c0 + c1) / 2 - (W - 1) / 2) * cell + (right - left) / 2) + ox;
      const y = ((H - 1) / 2 - r) * cell + (up - down) / 2 + oy;
      g.translate(x, y, zc);
      parts.push(g);
    }
  }
  return parts;
}

/** One solid rounded box over the full extent of a map's filled cells (used for the 'open' and 'wide' eyes). */
function solidBox(map, { cell, depth, zc, bevel }) {
  const H = map.length, W = map[0].length;
  let r0 = H, r1 = -1, c0 = W, c1 = -1;
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      if (map[r][c] === '.') continue;
      r0 = Math.min(r0, r); r1 = Math.max(r1, r);
      c0 = Math.min(c0, c); c1 = Math.max(c1, c);
    }
  }
  if (r1 < 0) return null;
  const g = new RoundedBoxGeometry((c1 - c0 + 1) * cell, (r1 - r0 + 1) * cell, depth, 3, bevel);
  g.translate(((c0 + c1) / 2 - (W - 1) / 2) * cell, ((H - 1) / 2 - (r0 + r1) / 2) * cell, zc);
  return g;
}

/** The white glint: one rounded square over the bounding box of the `o` cells, standing a touch proud of the dark. */
function glint(map, { cell, depth, zc, bevel, proud }) {
  const H = map.length, W = map[0].length;
  let r0 = H, r1 = -1, c0 = W, c1 = -1;
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      if (map[r][c] !== 'o') continue;
      r0 = Math.min(r0, r); r1 = Math.max(r1, r);
      c0 = Math.min(c0, c); c1 = Math.max(c1, c);
    }
  }
  if (r1 < 0) return null;
  const g = new RoundedBoxGeometry((c1 - c0 + 1) * cell, (r1 - r0 + 1) * cell, depth + 2 * proud, 3, bevel);
  g.translate(((c0 + c1) / 2 - (W - 1) / 2) * cell, ((H - 1) / 2 - (r0 + r1) / 2) * cell, zc + proud);
  return g;
}

function merge(parts) {
  const p = parts.filter(Boolean);
  if (!p.length) return null;
  return p.length === 1 ? p[0] : mergeGeometries(p, false);
}

/** Per-vertex colour multiplier, so the vinyl gets a little shade toward the bottom. */
function vertexShade(geom, fn) {
  const pos = geom.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const f = fn(pos.getY(i), pos.getX(i), pos.getZ(i));
    arr[i * 3] = f;
    arr[i * 3 + 1] = f;
    arr[i * 3 + 2] = f;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geom;
}

/** A spiral of little cells (for dizzy eyes). Spun per frame by rotating the mesh. */
function dizzyGeometry(u) {
  const parts = [];
  // Dense samples, each cell turned to the spiral's tangent, so neighbours overlap and the stroke reads as one band.
  const N = 120, turns = 2;
  const at = (k) => {
    const th = k * turns * TAU, r = (0.06 + 0.38 * k) * u;
    return [Math.cos(th) * r, Math.sin(th) * r];
  };
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const [x, y] = at(k);
    const [x0, y0] = at(Math.max(0, k - 1 / N));
    const [x1, y1] = at(Math.min(1, k + 1 / N));
    const g = new RoundedBoxGeometry(0.13 * u, 0.13 * u, 0.12 * u, 2, 0.025 * u);
    g.rotateZ(Math.atan2(y1 - y0, x1 - x0));
    g.translate(x, y, 0.05 * u);
    parts.push(g);
  }
  return merge(parts);
}

function blushTexture() {
  if (BLUSH_TEX) return BLUSH_TEX;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 32;
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 0.5, 0, 0);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  BLUSH_TEX = new THREE.CanvasTexture(cv);
  BLUSH_TEX.colorSpace = THREE.SRGBColorSpace;
  return BLUSH_TEX;
}

function buildAssets(u) {
  const cell = 0.2 * u, depth = 0.14 * u, zc = 0.05 * u;
  const bev = 0.025 * u;
  const eyes = {};
  for (const k of EYE_SHAPES) {
    const map = EYE_MAPS[k];
    // 'open' and 'wide' are one solid glossy box over their extent (blink reuses 'open', squashed); the rest are solid row-runs.
    const solid = k === 'open' || k === 'wide';
    eyes[k] = {
      dark: solid
        ? solidBox(map, { cell, depth, zc, bevel: 0.06 * u })
        : merge(runs(map, { cell, depth, zc, ch: '#', bevel: bev })),
      white: glint(map, { cell, depth, zc, bevel: 0.05 * u, proud: 0.01 * u }),
      accent: null,
    };
  }
  // Heart and star are drawn for both eyes in one mesh (absolute positions), since they carry no per-eye gloss.
  for (const [k, ch] of [['heart', 'r'], ['star', 'y']]) {
    eyes[k].accent = merge([
      ...runs(EYE_MAPS[k], { cell, depth, zc, ch, bevel: bev, ox: -2.5 * u }),
      ...runs(EYE_MAPS[k], { cell, depth, zc, ch, bevel: bev, ox: 2.5 * u, mirror: true }),
    ]);
  }
  eyes.dizzy = { dark: dizzyGeometry(u), white: null, accent: null };

  const mouth = {};
  for (const k of Object.keys(MOUTH_MAPS)) {
    mouth[k] = merge(runs(MOUTH_MAPS[k], { cell: 0.12 * u, depth: 0.1 * u, zc: 0.03 * u, ch: '#', bevel: 0.02 * u }));
  }

  const blushParts = [-1, 1].map((s) => {
    const g = new THREE.PlaneGeometry(1.2 * u, 0.5 * u);
    g.translate(s * 3.0 * u, 5.25 * u, 2.52 * u);
    return g;
  });

  return {
    body: vertexShade(new RoundedBoxGeometry(8 * u, 6 * u, 5 * u, 4, 0.3 * u), (y) => 0.86 + 0.14 * sstep(-3 * u, 0.6 * u, y)),
    arm: vertexShade(new RoundedBoxGeometry(2.3 * u, 2 * u, 2 * u, 4, 0.25 * u), () => 1),
    leg: vertexShade(new RoundedBoxGeometry(u, 2 * u, 1.6 * u, 3, 0.3 * u), (y) => 0.78 + 0.22 * sstep(-u, 0.2 * u, y)),
    eyes,
    mouth,
    blush: merge(blushParts),
  };
}

function assetsFor(u) {
  const key = u.toFixed(5);
  let a = ASSETS.get(key);
  if (!a) {
    a = buildAssets(u);
    ASSETS.set(key, a);
  }
  return a;
}

function makeMaterials(ghost) {
  if (ghost) {
    const g = new THREE.MeshBasicMaterial({ color: 0xffd9c8, transparent: true, depthWrite: false, opacity: 0.5 });
    return { body: g, eye: g, glint: g, heart: g, star: g, blush: g, solid: [] };
  }
  const body = new THREE.MeshPhysicalMaterial({
    color: 0xda7758, vertexColors: true, roughness: 0.5,
    sheen: 0.35, sheenColor: 0xffb89a, sheenRoughness: 0.6,
    clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5,
  });
  const eye = new THREE.MeshPhysicalMaterial({ color: 0x141210, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.35 });
  const glint = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.25 });
  const heart = new THREE.MeshStandardMaterial({ color: 0xff4f7b, emissive: 0xff4f7b, emissiveIntensity: 0.25, roughness: 0.35 });
  const star = new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffe27a, emissiveIntensity: 0.2, roughness: 0.35 });
  const blush = new THREE.MeshBasicMaterial({ map: blushTexture(), color: 0xff8fa3, transparent: true, opacity: 0, depthWrite: false });
  return { body, eye, glint, heart, star, blush, solid: [body, eye, glint, heart, star] };
}

function namePhase(name) {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return h * 0.37;
}

// Leg columns 0, 2, 5, 7 of the sprite. Pairs (0, 5) and (2, 7) alternate.
const LEG_X = [-3.5, -1.5, 1.5, 3.5];
const LEG_IN_PHASE_A = [true, false, true, false];

// ---------------------------------------------------------------- rig
export function createClawd({ name, scale = 1, ghost = false }) {
  const u = 0.1 * scale;
  const A = assetsFor(u);
  const M = makeMaterials(ghost);
  const phase = namePhase(name);

  const shadowOn = !ghost;
  const mesh = (geom, mat, { cast = shadowOn, receive = false } = {}) => {
    const m = new THREE.Mesh(geom, mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  };

  // Hierarchy: root (feet, facing) > lean (tilt, hop) > sq (squash about the feet) > { legs, bodyG (bob) }
  const root = new THREE.Group();
  root.name = `clawd-${name}`;
  const lean = new THREE.Group();
  const sq = new THREE.Group();
  const bodyG = new THREE.Group();
  root.add(lean);
  lean.add(sq);
  sq.add(bodyG);

  // Legs hang from hip pivots at y = 2u (+ bob). Each leg mesh is stretched to reach the ground.
  const legPivots = [], legMeshes = [];
  for (let i = 0; i < 4; i++) {
    const pv = new THREE.Group();
    pv.position.set(LEG_X[i] * u, 2 * u, 0);
    const lm = mesh(A.leg, M.body, { receive: true });
    lm.position.y = -u;
    pv.add(lm);
    sq.add(pv);
    legPivots.push(pv);
    legMeshes.push(lm);
  }

  // Body block: 8u × 6u × 5u with rounded bevels; its centre sits at y = 5u.
  const bodyMesh = mesh(A.body, M.body, { receive: true });
  bodyMesh.position.set(0, 5 * u, 0);
  bodyG.add(bodyMesh);

  // Arms: pivot at the shoulder (±4u, 5u, 0). Arm mesh extends outward from the pivot.
  const armR = new THREE.Group(), armL = new THREE.Group();
  armR.position.set(4 * u, 5 * u, 0);
  armL.position.set(-4 * u, 5 * u, 0);
  armR.rotation.order = 'YZX';
  armL.rotation.order = 'YZX';
  const armRMesh = mesh(A.arm, M.body, { receive: true });
  armRMesh.position.set(0.85 * u, 0, 0);
  const armLMesh = mesh(A.arm, M.body, { receive: true });
  armLMesh.position.set(-0.85 * u, 0, 0);
  armR.add(armRMesh);
  armL.add(armLMesh);
  bodyG.add(armR, armL);

  // Eyes: left and right groups share the shape cells. The right eye is the mirror (scale.x = −1).
  const eyesG = new THREE.Group();
  eyesG.position.set(0, 6.5 * u, 2.5 * u);
  const eyeL = new THREE.Group(), eyeR = new THREE.Group();
  eyeL.position.set(-2.5 * u, 0, 0);
  eyeR.position.set(2.5 * u, 0, 0);
  eyesG.add(eyeL, eyeR);
  const darkL = mesh(A.eyes.open.dark, M.eye);
  const darkR = mesh(A.eyes.open.dark, M.eye);
  const glintL = mesh(A.eyes.open.white, M.glint, { cast: false });
  const glintR = mesh(A.eyes.open.white, M.glint, { cast: false });
  eyeL.add(darkL, glintL);
  eyeR.add(darkR, glintR);
  const accent = mesh(A.eyes.heart.accent, M.heart);
  eyesG.add(accent);
  bodyG.add(eyesG);

  // Mouth and blush (both on the front face).
  const mouth = mesh(A.mouth.smile, M.eye);
  mouth.position.set(0, 5.6 * u, 2.5 * u);
  bodyG.add(mouth);
  const blush = mesh(A.blush, M.blush, { cast: false });
  bodyG.add(blush);

  const acc = createAccessories(name, u, { ghost });
  if (acc && acc.group) bodyG.add(acc.group);

  // Materials that take part in fading for non-ghost rigs.
  let lastOpacity = 1;

  const BUILTIN = {
    t: 0, pos: [0, 0, 0], rotY: 0, hop: 0,
    squash: 0, lean: 0, tilt: 0,
    armL: { up: 0, fwd: 0 }, armR: { up: 0, fwd: 0 },
    legs: { phase: 0, amount: 0 },
    eyes: 'open', look: [0, 0], blink: 0, sparkle: 1,
    blush: 0, mouth: 'none', shiver: 0, breathe: 1,
    hat: false, opacity: ghost ? 0.5 : 1, visible: true,
  };

  function setGeom(m, g) {
    if (g) {
      if (m.geometry !== g) m.geometry = g;
      m.visible = true;
    } else {
      m.visible = false;
    }
  }

  const rig = {
    name, scale, u, root,
    height: 8 * u,
    defaults: {},
    hide() { root.visible = false; },
    pose(p = {}) {
      const q = { ...BUILTIN, ...rig.defaults, ...p };
      const t = q.t ?? 0;

      root.visible = q.visible !== false;
      const [px, py, pz] = q.pos || [0, 0, 0];
      root.position.set(px, py, pz);
      root.rotation.set(0, q.rotY || 0, 0);

      // Walk: legs in two alternating groups; the body bobs at twice the gait frequency.
      const legs = q.legs || {};
      const amt = clamp(legs.amount ?? 0, 0, 1);
      const thA = TAU * (legs.phase ?? 0);
      const sA = Math.sin(thA);
      const bob = 0.3 * u * amt * sA * sA;

      // Squash (volume-preserving, pivot at feet) plus a slow breathing squash.
      const br = (q.breathe ?? 1) * 0.015 * Math.sin(TAU * 0.45 * t + phase);
      const s = clamp((q.squash ?? 0) + br, -0.6, 0.6);
      const sy = 1 - s;
      const sxz = 1 / Math.sqrt(sy);
      sq.scale.set(sxz, sy, sxz);

      // Lean (about X at the feet), tilt (about Z), hop, and the shiver wiggle at 12 Hz.
      const sh = clamp(q.shiver ?? 0, 0, 1);
      lean.position.set(0, q.hop || 0, 0);
      lean.rotation.set(
        (q.lean || 0) + 0.03 * sh * Math.cos(TAU * 12 * t),
        0,
        (q.tilt || 0) + 0.07 * sh * Math.sin(TAU * 12 * t),
      );
      bodyG.position.set(0, bob, 0);

      // Legs: lift up to 0.8u and swing ±0.6u fore/aft on an ellipse, feet kept on the ground.
      for (let i = 0; i < 4; i++) {
        const th = LEG_IN_PHASE_A[i] ? thA : thA + Math.PI;
        const sn = Math.sin(th), cs = Math.cos(th);
        const lift = 0.8 * u * amt * Math.max(0, sn);
        const dz = -0.6 * u * amt * cs;
        const L = 2 * u + bob - lift;
        legPivots[i].position.set(LEG_X[i] * u, 2 * u + bob, 0);
        legPivots[i].rotation.set(-Math.asin(clamp(dz / L, -0.99, 0.99)), 0, 0);
        legMeshes[i].scale.set(1, L / (2 * u), 1);
        legMeshes[i].position.y = -L / 2;
      }

      // Arms: 'up' raises in the frontal plane (0 = out to the side), 'fwd' swings toward +Z.
      const aR = q.armR || {}, aL = q.armL || {};
      armR.rotation.set(0, -(aR.fwd || 0), aR.up || 0, 'YZX');
      armL.rotation.set(0, aL.fwd || 0, -(aL.up || 0), 'YZX');

      // Eyes: shape cells, blink squash, look offset, sparkle and dizzy spin.
      const eyeKey = q.eyes || 'open';
      const shape = eyeKey === 'blink' ? 'open' : eyeKey;
      const E = A.eyes[shape] || A.eyes.open;
      setGeom(darkL, E.dark);
      setGeom(darkR, E.dark);
      setGeom(glintL, E.white);
      setGeom(glintR, E.white);
      if (E.accent) {
        if (accent.geometry !== E.accent) accent.geometry = E.accent;
        accent.material = shape === 'heart' ? M.heart : M.star;
        accent.visible = true;
      } else {
        accent.visible = false;
      }
      const look = q.look || [0, 0];
      const lx = clamp(look[0] ?? 0, -1, 1) * 0.35 * u;
      const ly = clamp(look[1] ?? 0, -1, 1) * 0.25 * u;
      eyesG.position.set(lx, 6.5 * u + ly, 2.5 * u);
      const blink = clamp(q.blink ?? 0, 0, 1);
      const ey = eyeKey === 'blink' ? 0.12 : BLINKABLE.has(shape) ? 1 - 0.88 * blink : 1;
      eyeL.scale.set(1, ey, 1);
      eyeR.scale.set(-1, ey, 1);
      const sp = q.sparkle ?? 1;
      glintL.scale.setScalar(sp);
      glintR.scale.setScalar(sp);
      const spin = eyeKey === 'dizzy' ? t * TAU * 1.5 : 0;
      darkL.rotation.z = spin;
      darkR.rotation.z = -spin; // mirrored eye: counter-rotate so both spin the same way on screen

      // Mouth and blush.
      const mo = q.mouth || 'none';
      if (mo !== 'none' && A.mouth[mo]) {
        if (mouth.geometry !== A.mouth[mo]) mouth.geometry = A.mouth[mo];
        mouth.visible = true;
      } else {
        mouth.visible = false;
      }
      const bl = clamp(q.blush ?? 0, 0, 1);
      blush.visible = !ghost && bl > 0.001;
      M.blush.opacity = bl;

      // Opacity: ghosts always; other rigs can fade too (materials go transparent only when needed).
      if (ghost) {
        M.body.opacity = q.opacity ?? 0.5;
      } else {
        const op = clamp(q.opacity ?? 1, 0, 1);
        if (op !== lastOpacity) {
          lastOpacity = op;
          for (const m of M.solid) {
            m.transparent = op < 1;
            m.opacity = op;
            m.depthWrite = op >= 1;
            m.needsUpdate = true;
          }
        }
      }

      if (acc) acc.set(q);
    },
    anchor(n) {
      root.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      switch (n) {
        case 'head': v.set(0, 8 * u, 0); bodyG.localToWorld(v); break;
        case 'face': v.set(0, 6.5 * u, 2.62 * u); bodyG.localToWorld(v); break;
        case 'chest': v.set(0, 4.5 * u, 2.5 * u); bodyG.localToWorld(v); break;
        case 'handL': v.set(-2 * u, 0, 0); armL.localToWorld(v); break;
        case 'handR': v.set(2 * u, 0, 0); armR.localToWorld(v); break;
        default: v.set(0, 0, 0); lean.localToWorld(v); break; // 'feet'
      }
      return [v.x, v.y, v.z];
    },
  };

  // Ghost rigs have only the flat pale material; apply it to every part.
  if (ghost) {
    for (const m of [bodyMesh, armRMesh, armLMesh, darkL, darkR, glintL, glintR, accent, mouth]) {
      m.material = M.body;
    }
  }

  return rig;
}
