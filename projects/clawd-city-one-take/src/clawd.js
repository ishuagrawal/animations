// Clawd, built 1:1 from the pixel mascot: 8×6 body, 2×2 arms on rows 2–3, four 1×2 legs on
// columns 0/2/5/7, 1×1 eyes on row 1. One pixel = 0.1 world units; depth is 5 pixels.
// The root sits at the body's centre so flips and spins pivot naturally; squash pivots at the
// bottom of the body. Eyes are a pixel decal so expressions stay true to the mascot.
import * as THREE from 'three';
import { toon } from './materials.js';

export const ORANGE = 0xd97757;
export const CLAWD_DEF = {
  pos: [0, 0, 0],
  rot: [0, 0, 0], // yaw, pitch (+ = nose down), roll
  sc: [1, 1, 1], // squash/stretch on the body (pivot at the body's base)
  aL: [0, 0, 1], // raise (+ up), swing (+ forward), extend
  aR: [0, 0, 1],
  lg: [0, 0, 0, 0], // leg swing (+ forward), left → right as seen from the front
  ls: 0, // leg splay
  ey: 'normal',
  lk: [0, 0], // eye look offset in face pixels (+x = Clawd's left / screen right from the front, +y = down)
  mult: 0, // number of "multiples" (smear copies) drawn behind the pose
};

let sharedMat = null;
const materials = () =>
  (sharedMat ||= {
    body: toon(ORANGE, { shade: 0xb5543f, hatch: 0.6, kick: 1.1, keyTint: 0.3, hero: true }),
  });

// ---- eye decal -------------------------------------------------------------------------
const FW = 64, FH = 48; // face canvas: 8 px per body pixel
function drawEyes(g, ey, lx, ly) {
  g.clearRect(0, 0, FW, FH);
  g.fillStyle = '#100c14';
  const R = (x, y, w, h) => g.fillRect(Math.round(x), Math.round(y), w, h);
  for (const side of [-1, 1]) {
    const cx = (side < 0 ? 12 : 52) + lx, cy = 12 + ly;
    const inner = -side; // direction toward the face centre
    switch (ey) {
      case 'blink':
        R(cx - 4, cy + 1, 8, 2);
        break;
      case 'wide':
        R(cx - 5, cy - 6, 10, 11);
        g.fillStyle = '#ffffff';
        R(cx + (side < 0 ? 0 : 0) + 1, cy - 4, 3, 3);
        g.fillStyle = '#100c14';
        break;
      case 'dot':
        R(cx - 2, cy - 2, 4, 4);
        break;
      case 'happy':
        for (let k = 0; k < 4; k++) {
          R(cx - 4 + k, cy + 1 - k, 2, 2);
          R(cx + 2 - k, cy + 1 - k, 2, 2);
        }
        break;
      case 'angry':
      case 'worried': {
        const down = ey === 'angry' ? 1 : -1; // inner corner lower (angry) or higher (worried)
        for (let x = -4; x < 4; x++) {
          const t = (x + 0.5) * inner; // +3.5 at the inner edge
          const top = cy - 3 + Math.round((t + 3.5) * 0.45 * down + (down < 0 ? 3 : 0));
          R(cx + x, top, 1, cy + 4 - top);
        }
        break;
      }
      case 'smug':
        R(cx - 4, cy, 8, 4);
        break;
      case 'squeeze': // > <
        for (let k = 0; k < 4; k++) {
          const x = side < 0 ? cx - 4 + k * 2 : cx + 2 - k * 2;
          R(x, cy - 4 + k, 2, 2);
          R(x, cy + 2 - k, 2, 2);
        }
        break;
      case 'heart':
        R(cx - 4, cy - 3, 3, 2);
        R(cx + 1, cy - 3, 3, 2);
        R(cx - 5, cy - 2, 10, 3);
        R(cx - 4, cy + 1, 8, 1);
        R(cx - 3, cy + 2, 6, 1);
        R(cx - 2, cy + 3, 4, 1);
        R(cx - 1, cy + 4, 2, 1);
        break;
      default:
        R(cx - 4, cy - 4, 8, 8);
    }
  }
}

export function makeClawd() {
  const M = materials();
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const sq = new THREE.Group();
  sq.position.y = -0.3;
  root.add(sq);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.5), M.body);
  body.position.y = 0.3;
  sq.add(body);

  const canvas = document.createElement('canvas');
  canvas.width = FW;
  canvas.height = FH;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
  face.position.set(0, 0.3, 0.2515);
  face.layers.set(1);
  sq.add(face);

  const arm = (s) => {
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YZX';
    pivot.position.set(0.4 * s, 0.3, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.26), M.body);
    m.position.x = 0.1 * s;
    pivot.add(m);
    sq.add(pivot);
    return pivot;
  };
  const arms = [arm(-1), arm(1)];
  const legs = [-0.35, -0.15, 0.15, 0.35].map((x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.005, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.205, 0.14), M.body);
    m.position.y = -0.1;
    pivot.add(m);
    sq.add(pivot);
    return pivot;
  });

  let faceKey = '';
  const tmp = new THREE.Vector3();
  const api = {
    root,
    sq,
    body,
    face,
    arms,
    legs,
    apply(p) {
      root.position.set(p.pos[0], p.pos[1], p.pos[2]);
      root.rotation.set(p.rot[1], p.rot[0], p.rot[2]);
      sq.scale.set(p.sc[0], p.sc[1], p.sc[2]);
      arms[0].rotation.set(0, p.aL[1], -p.aL[0]);
      arms[0].scale.set(Math.max(p.aL[2], 0.01), 1, 1);
      arms[1].rotation.set(0, -p.aR[1], p.aR[0]);
      arms[1].scale.set(Math.max(p.aR[2], 0.01), 1, 1);
      legs.forEach((l, i) => {
        l.rotation.set(-p.lg[i], 0, (i < 2 ? -1 : 1) * p.ls * (i === 0 || i === 3 ? 1 : 0.5));
      });
      const key = p.ey + Math.round(p.lk[0]) + ',' + Math.round(p.lk[1]);
      if (key !== faceKey) {
        drawEyes(ctx, p.ey, Math.round(p.lk[0]), Math.round(p.lk[1]));
        tex.needsUpdate = true;
        faceKey = key;
      }
    },
    // world position of a claw tip (side -1 = left arm, +1 = right arm)
    hand(side, out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return arms[side < 0 ? 0 : 1].localToWorld(out.set(0.2 * side, 0, 0));
    },
    local(x, y, z, out = new THREE.Vector3()) {
      root.updateMatrixWorld(true);
      return root.localToWorld(out.set(x, y, z));
    },
    set visible(v) {
      root.visible = v;
    },
  };
  return api;
}
