// The two leads: load the Blender-built rigs, dress them in ink materials, paint their faces, and
// pose them. Poses are written in CHARACTER space (x = their left, y = up, z = forward), in degrees,
// as rotations relative to the bind pose — so "thighL: [-60, 0, 0]" lifts the left knee forward
// whatever the bone's own roll is.
//   +X on an up-pointing bone leans it forward; on a down-pointing bone (legs, arms) it swings back.
//   +Z on the left arm raises it sideways; on the right arm use −Z.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Ink, Wash } from './ink.js';
import { FacePainter } from './face.js';
import { clamp, lerp, smooth, TAU, hash, canvasTex } from './kit.js';

// Knit maps. NB ink.js only feeds UVs to its 'knit' pattern when the material has a map, so the sweater and
// its ribbing carry these stitch textures (white = base colour; the stitches darken it).
let KNIT = null, RIB = null;
function knitMaps() {
  if (KNIT) return { KNIT, RIB };
  // one rib column × three rows of V stitches per UV tile (the GLB's UVs repeat it ~48 × 9 round the body)
  KNIT = canvasTex(64, 96, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 3; r++) {
      const y0 = r * 32;
      for (const [sx, col] of [[1, '#8e8e8e'], [-1, '#a6a6a6']]) {
        g.strokeStyle = col; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(w / 2 - sx * 26, y0 + 30); g.quadraticCurveTo(w / 2 - sx * 10, y0 + 16, w / 2 - sx * 1, y0 + 4); g.stroke();   // V points down on the body
      }
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(w / 2 - 14, y0 + 19, 6, 6); g.fillRect(w / 2 + 8, y0 + 19, 6, 6);
    }
    g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);   // the purl gap between ribs
  }, { repeat: true });
  RIB = canvasTex(32, 8, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 9, h); g.fillStyle = '#c4c4c4'; g.fillRect(9, 0, 3, h); }, { repeat: true });
  RIB.repeat.set(64, 1);
  return { KNIT, RIB };
}

// v2: the sweater body's cable-knit map — one wrap round the torso (u = 0.5 + θ/2π, θ = 0 at the centre front;
// v = 0 at the collar), cable columns matching blender/build_chars.py LCAB (centre braid, two rope cables each
// side, mirrored on the back) between purl channels, stockinette V stitches elsewhere. White = base colour.
let CABLE = null;
function cableMap() {
  if (CABLE) return CABLE;
  const W = 2048, H = 1024;
  const LCAB = [[0.0, 0.2, 3], [0.5, 0.13, 2], [-0.5, 0.13, 2], [0.9, 0.1, 2], [-0.9, 0.1, 2]];
  CABLE = canvasTex(W, H, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    // stockinette: columns of V stitches
    const cw = 21, rh = 20;
    g.lineCap = 'round';
    for (let x = 0; x < W + cw; x += cw) {
      g.fillStyle = 'rgba(70,70,70,0.55)'; g.fillRect(x - 1.5, 0, 3, H);           // the gap between columns
      for (let y = 0; y < H + rh; y += rh) {
        g.strokeStyle = 'rgba(80,80,80,0.75)'; g.lineWidth = 3.2;
        g.beginPath(); g.moveTo(x + 2, y + 1); g.lineTo(x + cw / 2, y + rh - 3); g.lineTo(x + cw - 2, y + 1); g.stroke();
      }
    }
    const lens = (x0, y0, x1, y1, w, hiCol) => {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * w / 2, ny = (dx / L) * w / 2;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + nx * 2, my + ny * 2, x1, y1); g.quadraticCurveTo(mx - nx * 2, my - ny * 2, x0, y0); g.closePath();
      const grd = g.createLinearGradient(mx + nx * 1.4, my + ny * 1.4, mx - nx * 1.4, my - ny * 1.4);
      grd.addColorStop(0, '#5a5a5a'); grd.addColorStop(0.35, hiCol); grd.addColorStop(0.65, hiCol); grd.addColorStop(1, '#4a4a4a');
      g.fillStyle = grd; g.fill();
      g.strokeStyle = 'rgba(30,30,30,0.9)'; g.lineWidth = 3; g.stroke();
    };
    for (const base of [0, Math.PI]) for (const [c, hw, n] of LCAB) {
      const xc = ((0.5 + (c + base) / (2 * Math.PI)) % 1 + 1) % 1 * W, hwp = hw / (2 * Math.PI) * W;
      const span = (x0, x1) => { for (const o of [-W, 0, W]) g.fillRect(x0 + o, 0, x1 - x0, H); };
      g.fillStyle = '#9a9a9a'; span(xc - hwp * 1.1, xc + hwp * 1.1);                  // the cable's ground
      g.fillStyle = '#3a3a3a'; span(xc - hwp * 1.32, xc - hwp * 1.1); span(xc + hwp * 1.1, xc + hwp * 1.32);   // purl channels
      const P = n === 3 ? 86 : 128;                                                   // one twist (≈ 4.4 cm / 2.9 cm)
      for (const o of [-W, 0, W]) {
        const X = xc + o;
        for (let y = -P; y < H + P; y += P) {
          if (n === 2) {        // rope: two strands, the same one always crossing over
            lens(X + hwp * 0.95, y + P * 0.05, X - hwp * 0.95, y + P * 0.95, hwp * 0.62, '#ffffff');
            lens(X - hwp * 0.9, y + P * 0.08, X - hwp * 0.25, y + P * 0.4, hwp * 0.3, '#c8c8c8');
            lens(X + hwp * 0.25, y + P * 0.6, X + hwp * 0.9, y + P * 0.92, hwp * 0.3, '#c8c8c8');
          } else {              // braid: left and right strands cross over the middle in turn
            lens(X - hwp * 0.95, y, X + hwp * 0.35, y + P * 0.95, hwp * 0.5, '#ffffff');
            lens(X + hwp * 0.95, y + P * 0.5, X - hwp * 0.35, y + P * 1.45, hwp * 0.5, '#f2f2f2');
          }
        }
      }
    }
  }, { repeat: false, linear: true });
  CABLE.flipY = false;
  return CABLE;
}

const D2R = Math.PI / 180;
const PALETTE = {
  lauren: {
    skin: [0xf9e1d0, { tex: 'paint', texAmt: 0.03, line: 0.014 }],
    hand: [0xf9e1d0, { tex: 'paint', texAmt: 0.02, line: 0.0045, soft: 0.15 }],
    face: [0xf9e1d0, { line: 0.03, rag: 0.04, soft: 0.3, shadeAmt: 0.3, castInk: 0.1 }],
    hair: [0x4a362b, { tex: 'hair', texAmt: 0.12, texScale: 3, vertexColors: true, line: 0.016, objSpace: true }],   // v5b: a touch lighter so the clump ink reads
    hairHi: [0x77594a, { tex: 'hair', texAmt: 0.1, texScale: 3, line: 0.0 }],   // light strand lines on the long hair (no ink)
    hairDark: [0x241a17, { line: 0.0 }],
    gold: [0xd9a94e, { hi: 0.35, line: 0.0032, selfLit: 0.08 }],
    sweater: [0x2b2a2f, { tex: 'knit', texAmt: 0.22, line: 0.03, objSpace: true, shade: 0xd0d0e0, knit: 'KNIT' }],
    sweaterBody: [0x343338, { tex: 'paint', texAmt: 0.05, line: 0.03, objSpace: true, shade: 0xd0d0e0, knit: 'CABLE' }],
    rib: [0x29282c, { tex: 'knit', texAmt: 0.2, line: 0.022, objSpace: true, knit: 'RIB' }],
    legs: [0x2b292e, { line: 0.026 }],
    under: [0x262529, { line: 0.0 }],
    boot: [0x95603c, { tex: 'paint', texAmt: 0.08, line: 0.022 }],
    bootSole: [0x4c2f1f, { line: 0.018 }],
    bootCuff: [0xeee2cc, { tex: 'paint', texAmt: 0.12, line: 0.016 }],
  },
  tibo: {
    // illustrated skin — one crisp warm shadow tone. v5b: face, skin and hands share exactly the same base colour and
    // cel response (no paler "plate"); the face adds painted cel-shadow shapes (FacePainter.shadeTex, see faceShadePatch)
    skin: [0xe9b38c, { tex: 'paint', texAmt: 0.03, line: 0.016, shade: 0xf2c2b4, shadeAmt: 0.72, soft: 0.03, rag: 0.08 }],
    hand: [0xe9b38c, { tex: 'paint', texAmt: 0.03, line: 0.005, shade: 0xf2c2b4, shadeAmt: 0.72, soft: 0.03, rag: 0.08 }],
    face: [0xe9b38c, { tex: 'paint', texAmt: 0.03, line: 0.026, shade: 0xf2c2b4, shadeAmt: 0.72, soft: 0.03, rag: 0.08, faceShade: true }],
    hair: [0x6a3826, { tex: 'hair', texAmt: 0.12, texScale: 3, vertexColors: true, line: 0.014, objSpace: true, shade: 0xc8b0c0 }],   // v5: ×vertex colours (dark roots, warm highlights)
    tee: [0x2a2a30, { tex: 'paint', texAmt: 0.06, line: 0.032, objSpace: true, shade: 0xc8c8e8 }],
    teeRib: [0x232328, { line: 0.02 }],
    denim: [0x3f5d8e, { tex: 'denim', texAmt: 0.14, line: 0.03, objSpace: true }],
    legs: [0x3f5d8e, { line: 0.03 }],
    under: [0x26262c, { line: 0.0 }],
    sneaker: [0xf3f0e8, { tex: 'paint', texAmt: 0.05, line: 0.022 }],
    sneakerSole: [0xcbc7bf, { line: 0.02 }],
    sneakerTrim: [0x55565e, { line: 0.006 }],
    denimSeam: [0x2a3d5e, { line: 0.0 }],
    lace: [0xffffff, { line: 0.0 }],
    beads: [0x3b2216, { tex: 'wood', texAmt: 0.1, texScale: 120, texCol: 0x1a0c06, hi: 0.4, line: 0.004 }],
  },
};

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();

// v5b: painted cel shadows on a face. The painter's second canvas (white = shadow, on the face UVs) forces the cel
// terminator to "shadow" there, so the painted shapes take exactly the shade colour the 3D shading gives the rest of
// the skin in every scene (no colour to keep in sync, no visible boundary between painted and real shadow).
function faceShadePatch(tex) {
  return (sh) => {
    sh.uniforms.uFaceShade = { value: tex };
    sh.fragmentShader = sh.fragmentShader
      .replace('void RE_Direct_Ink(', 'uniform sampler2D uFaceShade;\nvoid RE_Direct_Ink(')
      .replace('float lit = lam * sh;', `
  #ifdef USE_MAP
    float fsh_ = texture2D(uFaceShade, vMapUv).r;
    #ifdef USE_COLOR
      fsh_ *= clamp(vColor.r, 0.0, 1.0);
    #endif
    lam = min(lam, 1.0 - fsh_);
  #endif
  float lit = lam * sh;`);
  };
}

export async function loadChar(who) {
  const dir = globalThis.LS_CHAR_DIR ?? (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('chardir') : null) ?? '/assets/';
  const gltf = await new GLTFLoader().loadAsync(`${dir}${who}.glb`);   // LS_CHAR_DIR / ?chardir=: look-dev override (e.g. SS='1&chardir=/out/x/')
  const root = new THREE.Group();
  root.name = who;
  const model = gltf.scene;
  root.add(model);
  const pal = PALETTE[who];
  const painter = new FacePainter(who);
  const mats = {};
  const meshes = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    meshes.push(o);
    o.castShadow = !/^ear[LR]$/.test(o.name);   // small ears would throw blotchy shadow-map smears onto the jaw
    o.receiveShadow = true;
    o.frustumCulled = false;
    const name = o.material?.name ?? '';
    if (name === 'lens') {
      o.material = new THREE.MeshBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.07, depthWrite: false });
      o.layers.set(1);
      o.castShadow = false;
      return;
    }
    const spec = pal[name] ?? [0xff00ff, {}];
    const key = who + name;
    if (!mats[key]) {
      const opts = { castInk: 0.25, ...spec[1], key };
      if (name === 'face') opts.face = painter.tex;
      if (opts.faceShade) { delete opts.faceShade; if (painter.shadeTex) opts.patch = faceShadePatch(painter.shadeTex); }
      if (opts.knit) { opts.map = opts.knit === 'CABLE' ? cableMap() : knitMaps()[opts.knit]; delete opts.knit; }
      mats[key] = Ink(spec[0], opts);
    }
    o.material = mats[key];
    o.userData.line = spec[1].line ?? 0.03;
    if (spec[1].line === 0) o.layers.set(2); // depth only (no ink)
  });
  const bones = {};
  model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  model.updateMatrixWorld(true);
  // bind-pose orientation of every bone in character space
  const rootInv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  for (const b of Object.values(bones)) {
    b.userData.rest = b.quaternion.clone();
    const m = new THREE.Matrix4().multiplyMatrices(rootInv, b.matrixWorld);
    const q = new THREE.Quaternion();
    m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    b.userData.restW = q;
    b.userData.restWInv = q.clone().invert();
    b.userData.restPos = b.position.clone();
  }
  const c = new Character(who, root, model, bones, painter, mats, meshes);
  return c;
}

export class Character {
  constructor(who, root, model, bones, painter, mats, meshes) {
    Object.assign(this, { who, root, model, bones, painter, mats, meshes });
    this.height = who === 'lauren' ? 1.0 : 1.16;
    this.props = {};
  }
  // rotate a bone by a character-space euler (degrees) relative to its bind pose
  rot(name, e) {
    const b = this.bones[name];
    if (!b) return;
    if (!e) { b.quaternion.copy(b.userData.rest); return; }
    _e.set((e[0] ?? 0) * D2R, (e[1] ?? 0) * D2R, (e[2] ?? 0) * D2R, 'YXZ');
    _q.setFromEuler(_e);
    // local delta = restW^-1 * qd * restW
    _q2.copy(b.userData.restWInv).multiply(_q).multiply(b.userData.restW);
    b.quaternion.copy(b.userData.rest).multiply(_q2);
  }
  // apply a full pose object (see DEF_POSE in poses.js)
  pose(P) {
    const r = this.root;
    r.position.set(P.pos[0], P.pos[1], P.pos[2]);
    r.rotation.set(0, P.yaw ?? 0, 0, 'YXZ');
    // squash & stretch about the feet, volume preserving
    const s = P.squash ?? 1;
    this.model.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    for (const b of Object.keys(this.bones)) this.bones[b].quaternion.copy(this.bones[b].userData.rest);
    // the hips carry the lift/bob; whole-body pitch/roll (lean) go on the hips too
    const hips = this.bones.hips;
    hips.position.copy(hips.userData.restPos);
    hips.position.y += P.bob ?? 0;
    hips.position.z += P.hipZ ?? 0;
    for (const [k, v] of Object.entries(P.j)) this.rot(k, v);
    // fingers: curl (0 open … 1 fist), per hand. pointL/R (0..1) straightens the index finger out of
    // whatever curl the hand has (a fist + point 1 = pointing); thumbUpL/R (0..1) straightens the thumb
    // and swings it away from the palm (a fist + thumbUp 1 = thumbs-up).
    for (const side of ['L', 'R']) {
      const c = P['curl' + side] ?? 0.25;
      const sp = P['spread' + side] ?? 0;
      const pt = clamp(P['point' + side] ?? 0, 0, 1);
      const tu = clamp(P['thumbUp' + side] ?? 0, 0, 1);
      const mir = side === 'L' ? -1 : 1;
      for (const f of ['index', 'middle', 'ring', 'pinky']) {
        const fi = { index: -1, middle: -0.3, ring: 0.4, pinky: 1 }[f];
        const cf = f === 'index' ? lerp(c, -0.06, pt) : c;
        for (let k = 1; k <= 3; k++) {
          const a = cf * (k === 1 ? 70 : k === 2 ? 85 : 60);
          // finger bones are rolled so local X is the knuckle hinge (+ curls toward the palm) and local Z the
          // palm normal; the two hands are mirror images, so spread flips sign on the left
          this.rotLocalCurl(`${f}${k}${side}`, a, k === 1 ? (sp * fi * 12 - (f === 'index' ? 4 * pt : 0)) * mir : 0, side);
        }
      }
      const tc = lerp(P['thumb' + side] ?? c * 0.6, -0.25, tu);
      for (let k = 1; k <= 3; k++) this.rotLocalCurl(`thumb${k}${side}`, tc * (k === 1 ? 25 : 45), k === 1 ? 28 * tu * mir : 0, side);
    }
    // long hair (Lauren): the chains stream back with speed, bounce with the stride, sway at rest
    if (this.who === 'lauren') {
      const H = P.hair ?? {};
      const flow = H.flow ?? 0, lift = H.lift ?? 0, side = H.side ?? 0, t = H.t ?? 0, fall = H.fall ?? 0;
      for (let k = 0; k < 5; k++) {
        for (let i = 0; i < 3; i++) {
          const sway = 3 * Math.sin(t * 1.4 + k * 0.9 + i * 0.6) + 5 * Math.sin(t * 9 + k + i) * flow * 0.4;
          const back = flow * (16 + 5 * i) + lift * 7 * (i + 1) - fall * (14 + 6 * i);
          this.rot(`hairB${k}_${i}`, [back + sway * 0.4, 0, side * (6 + 4 * i) + sway * 0.3]);
        }
      }
      for (const S of ['L', 'R']) for (let i = 0; i < 3; i++) {
        const sway = 2.5 * Math.sin(t * 1.7 + i * 0.7 + (S === 'L' ? 0 : 1.3));
        this.rot(`hairS${S}_${i}`, [flow * (18 + 6 * i) + lift * 6 * (i + 1) - fall * 10 + sway, 0, side * 6 + (S === 'L' ? 1 : -1) * flow * 8]);
      }
    }
    // the face
    this.painter.draw(P.face ?? {});
  }
  // finger curl: rotate about the bone's own local X (the hinge across the knuckles)
  rotLocalCurl(name, deg, spread, side) {
    const b = this.bones[name];
    if (!b) return;
    _e.set(deg * D2R, 0, spread * D2R);
    _q.setFromEuler(_e);
    b.quaternion.copy(b.userData.rest).multiply(_q);
  }
  boneWorld(name, out = new THREE.Vector3()) {
    const b = this.bones[name];
    b.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(b.matrixWorld);
  }
  attach(name, obj, bone) {
    this.props[name] = obj;
    (this.bones[bone] ?? this.root).add(obj);
  }
}
