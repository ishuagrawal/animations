// Accessories: the identity props that make each Clawd a family member (see docs/CONTRACTS.md §accessories).
// createAccessories(name, u, { ghost }) builds everything once. All geometry is authored in u-units inside a
// child group scaled by u, so the coordinates below are rig voxels (feet at origin, front face z = 2.5u,
// top of head y = 8u, eyes at (±2.5u, 6.5u)). set(pose) only toggles visibility and moves a few transforms.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/rand.js';

const TAU = Math.PI * 2;
const GHOST_COLOR = '#FFD9C8';

// ---------- shape helpers (all in u-units) ----------

// Sakura petal: notched outer edge (the notch sits at the top centre), cupped so the edges lift toward the viewer.
function petalGeometry() {
  // two rounded lobes at the outer edge with a deep notch between them (the notch is what makes it a sakura)
  const s = new THREE.Shape();
  s.moveTo(0, 0.05);
  s.bezierCurveTo(0.3, 0.0, 0.62, 0.3, 0.56, 0.68);
  s.bezierCurveTo(0.58, 0.9, 0.36, 0.98, 0.16, 0.84);
  s.quadraticCurveTo(0.08, 0.66, 0.0, 0.54);
  s.quadraticCurveTo(-0.08, 0.66, -0.16, 0.84);
  s.bezierCurveTo(-0.36, 0.98, -0.58, 0.9, -0.56, 0.68);
  s.bezierCurveTo(-0.62, 0.3, -0.3, 0.0, 0, 0.05);
  const g = new THREE.ShapeGeometry(s, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, 0.22 * x * x + 0.08 * y * y);
  }
  g.computeVertexNormals();
  return g;
}

// Leaf: pointed vesica in the XY plane, base at the origin, tip at y = 0.9.
function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.36, 0.45, 0, 0.9);
  s.quadraticCurveTo(-0.36, 0.45, 0, 0);
  return new THREE.ShapeGeometry(s, 10);
}

// Eggshell cap: the top 45% of an egg (outer + inner wall) with a zig-zag broken rim of six teeth.
// Azimuth th uses x = cos, z = sin, so the front (+z) is th = π/2. Egg-local origin is the egg centre.
function eggShellGeometry() {
  const A = 3.3, B = 4.0, C = 2.9;     // semi-axes (x, y, z); top 45% spans y ∈ [CUT, B]
  const CUT = 0.4;                     // rim height (notches) in egg-local y
  const TOOTH = 0.6;                   // zig-zag amplitude; teeth hang TOOTH below the notches
  const WALL = 0.955;                  // inner surface scale
  const LIP = 0.14;                    // the inner rim sits a little higher, giving the broken edge some thickness
  const N = 144, M = 28;               // azimuth and polar resolution
  const tri = (th) => {                // 0 at notches, 1 at teeth tips; 6 teeth around the circle
    const f = ((6 * th) / TAU) % 1;
    return f < 0.5 ? 2 * f : 2 * (1 - f);
  };
  const surf = (th, ph, k) => {
    const a = A * k, b = B * k, c = C * k;
    const sq = 1 - 0.1 * Math.cos(ph);  // narrower top, so the cap reads as an egg rather than a ball
    const sp = Math.sin(ph);
    return [a * sq * sp * Math.cos(th), b * Math.cos(ph), c * sq * sp * Math.sin(th)];
  };
  const pos = [], uv = [];
  const rimOuter = [], rimInner = [];
  const phiMax = (y, k) => Math.acos(Math.min(1, Math.max(-1, y / (B * k))));
  const grid = (k, lift) => {
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * TAU;
      const yb = CUT - TOOTH * tri(th) + lift;
      const pm = phiMax(yb, k);
      for (let j = 0; j <= M; j++) {
        const ph = (pm * j) / M;
        const p = surf(th, ph, k);
        pos.push(p[0], p[1], p[2]);
        uv.push(i / N, j / M);
      }
    }
  };
  grid(1, 0);
  const innerBase = (N + 1) * (M + 1);
  grid(WALL, LIP);
  const o = (i, j) => i * (M + 1) + j;
  const q = (i, j) => innerBase + i * (M + 1) + j;
  const idx = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      idx.push(o(i, j), o(i + 1, j), o(i + 1, j + 1));
      idx.push(o(i, j), o(i + 1, j + 1), o(i, j + 1));
      idx.push(q(i, j), q(i + 1, j + 1), q(i + 1, j));
      idx.push(q(i, j), q(i, j + 1), q(i + 1, j + 1));
    }
    // broken rim: a thin band joining the outer and inner rims
    idx.push(o(i, M), o(i + 1, M), q(i, M));
    idx.push(o(i + 1, M), q(i + 1, M), q(i, M));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Deterministic speckle texture for the eggshell (cream base, tan flecks).
function speckleTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, c.width, c.height);
  const r = rng(7);
  for (let k = 0; k < 300; k++) {
    g.globalAlpha = 0.45 + r() * 0.55;
    g.fillStyle = k % 9 === 0 ? '#BFA37A' : '#D9C3A0';
    g.beginPath();
    g.arc(r() * c.width, r() * c.height, 0.9 + r() * 2.8, 0, TAU);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- public API ----------

export function createAccessories(name, u, { ghost = false } = {}) {
  const group = new THREE.Group();
  group.name = `accessories-${name}`;
  const S = new THREE.Group();          // u-unit space
  S.scale.setScalar(u);
  group.add(S);

  const ghostMat = ghost
    ? new THREE.MeshBasicMaterial({ color: GHOST_COLOR, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })
    : null;
  const mat = (p) => (ghost ? ghostMat : new THREE.MeshPhysicalMaterial(p));
  const add = (geo, m, x = 0, y = 0, z = 0, parent = S) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = !ghost;
    mesh.receiveShadow = !ghost;
    parent.add(mesh);
    return mesh;
  };
  // straight rod between two points (u-units), used for glasses temples and pencil-free wire
  const seg = (a, b, r, m) => {
    const A = new THREE.Vector3(a[0], a[1], a[2]);
    const B = new THREE.Vector3(b[0], b[1], b[2]);
    const d = B.clone().sub(A);
    const mesh = add(new THREE.CylinderGeometry(r, r, d.length(), 10), m);
    mesh.position.copy(A).add(B).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return mesh;
  };

  let set = () => {};

  // ----- opus: round gold wire glasses + plum polka-dot bow tie -----
  if (name === 'opus' && !ghost) {
    const gold = mat({ color: '#D9A940', metalness: 1, roughness: 0.3 });
    const plum = mat({ color: '#6E4AA8', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: '#B79BE6' });
    const dotM = mat({ color: '#FFFFFF', roughness: 0.3, clearcoat: 0.6 });
    const EY = 6.5, ZG = 2.75;
    // rings: hole radius ≈ 0.78u so the eyes (half-width 0.5u) sit inside without touching the wire
    const ringGeo = new THREE.TorusGeometry(0.87, 0.09, 14, 48);
    for (const sx of [-1, 1]) add(ringGeo, gold, sx * 2.5, EY, ZG);
    // nose bridge: a gentle arch between the nasal points of the two rings
    const bridge = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-1.63, EY + 0.02, ZG),
      new THREE.Vector3(0, EY + 0.45, ZG + 0.12),
      new THREE.Vector3(1.63, EY + 0.02, ZG),
    );
    add(new THREE.TubeGeometry(bridge, 24, 0.06, 8, false), gold);
    // temple arms: out past the body's side wall, then back to z = −1u
    for (const sx of [-1, 1]) {
      seg([sx * 3.4, EY, ZG], [sx * 4.2, EY, ZG], 0.07, gold);
      seg([sx * 4.2, EY, ZG], [sx * 4.2, EY, -1.0], 0.07, gold);
      add(new THREE.SphereGeometry(0.075, 10, 8), gold, sx * 4.2, EY, ZG);
    }
    // bow tie: two bulging wings meeting at a knot, centred at (0, 4.5u, 2.6u), 2.6u wide × 1.3u tall
    const wingShape = (sg) => {
      const v = (x, y) => [sg * x, y];
      const s = new THREE.Shape();
      s.moveTo(...v(0.12, 0.1));
      s.bezierCurveTo(...v(0.5, 0.24), ...v(0.92, 0.5), ...v(1.3, 0.62));
      s.quadraticCurveTo(...v(1.44, 0), ...v(1.3, -0.62));
      s.bezierCurveTo(...v(0.92, -0.5), ...v(0.5, -0.24), ...v(0.12, -0.1));
      s.closePath();
      return s;
    };
    const wingOpts = { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 10 };
    for (const sg of [-1, 1]) {
      const g = new THREE.ExtrudeGeometry(wingShape(sg), wingOpts);
      g.translate(0, 0, -0.11);
      add(g, plum, 0, 4.5, 2.6);
      for (const [dx, dy] of [[0.62, 0.0], [0.98, 0.26], [0.98, -0.26]]) {
        const dot = add(new THREE.SphereGeometry(0.11, 12, 8), dotM, sg * dx, 4.5 + dy, 2.74);
        dot.scale.z = 0.4;
      }
    }
    add(new RoundedBoxGeometry(0.6, 0.52, 0.42, 2, 0.14), plum, 0, 4.5, 2.66);
  }

  // ----- sonnet: teal felt beret (puffy cap + band + stem) + yellow pencil tucked into its left side -----
  if (name === 'sonnet' && !ghost) {
    const felt = mat({ color: '#22A99B', roughness: 0.9, sheen: 0.6, sheenColor: '#9FF0E6', sheenRoughness: 0.5 });
    const bandM = mat({ color: '#17867B', roughness: 0.9, sheen: 0.6, sheenColor: '#9FF0E6', sheenRoughness: 0.5 });
    // The beret sits on the flat head top (y = 8u), centred just right of the head's middle and overhanging the right edge a little.
    const BERET = new THREE.Vector3(0.6, 8, -0.2);
    // Felt leans rather than floats: the underside stays flat on the head (weight 0 at y = 0) while the top
    // rises toward −x and dips toward +x (14°), with the front lifted a few degrees ("pushed back").
    const TOP = 1.7, LEAN_X = Math.tan(0.24), LEAN_Z = 0.07;
    const lean = (geo) => {
      geo.deleteAttribute('normal');
      geo.deleteAttribute('uv');
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const w = Math.min(1, Math.max(0, y / TOP));
        p.setY(i, y - LEAN_X * x * w + LEAN_Z * z * w);
      }
      const merged = mergeVertices(geo);
      merged.computeVertexNormals();
      return merged;
    };
    // cap profile (radius, height) from the underside centre, out over a shallow cup, around a rounded rim, to the domed top
    const capProfile = [
      [0.0, 0.0], [1.6, 0.0], [2.6, 0.03], [3.0, 0.14], [3.24, 0.34], [3.36, 0.56], [3.4, 0.8],
      [3.32, 1.06], [3.0, 1.34], [2.4, 1.55], [1.4, 1.66], [0.0, 1.7],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    add(lean(new THREE.LatheGeometry(capProfile, 40)), felt, BERET.x, BERET.y, BERET.z);
    // darker band ring sewn at the base of the cap, just proud of the skirt
    const bandProfile = [[2.9, 0], [3.28, 0], [3.34, 0.08], [3.34, 0.26], [3.2, 0.3], [2.9, 0.3]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    add(lean(new THREE.LatheGeometry(bandProfile, 40)), bandM, BERET.x, BERET.y, BERET.z);
    // short stem nub on the crown (radius 0.25, height 0.35), sunk 0.05 into the dome
    const stemProfile = [[0, 0], [0.25, 0], [0.25, 0.22], [0.22, 0.31], [0.12, 0.35], [0, 0.35]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    add(new THREE.LatheGeometry(stemProfile, 14), felt, BERET.x, BERET.y + TOP - 0.05, BERET.z);

    // pencil: same parts as before, now pushed into the left side of the beret, eraser poking out up-left at ~25° from vertical.
    // Its tip is hidden inside the head/beret gap; the 5u length is kept (eraser → tip).
    const yellow = mat({ color: '#FFD166', roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.2 });
    const wood = mat({ color: '#F2C99A', roughness: 0.7 });
    const graphite = mat({ color: '#333333', roughness: 0.6 });
    const eraserM = mat({ color: '#F28DA8', roughness: 0.5, clearcoat: 0.3 });
    const silver = mat({ color: '#C9CED6', metalness: 1, roughness: 0.25 });
    const TIP = new THREE.Vector3(-0.2, 7.3, 0.3);
    const ERASER = new THREE.Vector3(TIP.x - 5 * Math.sin(0.44), TIP.y + 5 * Math.cos(0.44), TIP.z);
    const axis = TIP.clone().sub(ERASER);
    const P = new THREE.Group();          // local +Y runs eraser → tip; rotated so it lies along +X
    P.rotation.z = -Math.PI / 2;
    const pencil = new THREE.Group();     // local +X runs eraser → tip
    pencil.position.copy(ERASER).add(TIP).multiplyScalar(0.5);
    pencil.rotation.set(0, 0, Math.atan2(axis.y, axis.x));
    pencil.add(P);
    S.add(pencil);
    // eraser (lathe with rounded end), y ∈ [−2.5, −2.0]
    const eraserProfile = [[0, 0], [0.32, 0], [0.34, 0.04], [0.345, 0.1], [0.345, 0.42], [0.33, 0.48], [0.2, 0.5], [0, 0.5]]
      .map((p) => new THREE.Vector2(p[0], p[1]));
    add(new THREE.LatheGeometry(eraserProfile, 20), eraserM, 0, -2.5, 0, P);
    // ferrule with two crimp rings, y ∈ [−2.0, −1.6]
    add(new THREE.CylinderGeometry(0.345, 0.345, 0.4, 16), silver, 0, -1.8, 0, P);
    for (const yy of [-1.95, -1.65]) {
      const ring = new THREE.TorusGeometry(0.35, 0.03, 6, 20);
      ring.rotateX(Math.PI / 2);
      add(ring, silver, 0, yy, 0, P);
    }
    // hexagonal body, y ∈ [−1.6, 1.6]
    add(new THREE.CylinderGeometry(0.32, 0.32, 3.2, 6), yellow, 0, 0, 0, P);
    // wood cone (6 facets), y ∈ [1.6, 2.25]
    add(new THREE.CylinderGeometry(0.1, 0.32, 0.65, 6), wood, 0, 1.925, 0, P);
    // graphite point, y ∈ [2.25, 2.5]
    add(new THREE.CylinderGeometry(0.035, 0.1, 0.25, 12), graphite, 0, 2.375, 0, P);
  }

  // ----- haiku: sakura blossom (always) + eggshell hat (when pose.hat) -----
  if (name === 'haiku') {
    const blossom = new THREE.Group();
    S.add(blossom);
    const petalMat = mat({
      color: '#FFC3D3', roughness: 0.42, sheen: 0.5, sheenColor: '#FFE6EE', sheenRoughness: 0.4,
      clearcoat: 0.25, clearcoatRoughness: 0.35, side: THREE.DoubleSide,
    });
    const petalGeo = petalGeometry();
    for (let k = 0; k < 5; k++) {
      const p = add(petalGeo, petalMat, 0, 0, 0, blossom);
      p.rotation.z = (k * TAU) / 5;
    }
    // centre and five tiny stamens between the petals
    const centreGeo = new THREE.SphereGeometry(0.2, 14, 10);
    centreGeo.scale(1, 1, 0.45);
    add(centreGeo, mat({ color: '#FF8FAB', roughness: 0.4, clearcoat: 0.4 }), 0, 0, 0.05, blossom);
    const stamenM = mat({ color: '#FFE08A', roughness: 0.35, emissive: '#FFD27A', emissiveIntensity: 0.15 });
    const stemGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.26, 6);
    const tipGeo = new THREE.SphereGeometry(0.075, 10, 8);
    for (let k = 0; k < 5; k++) {
      const g = new THREE.Group();
      g.rotation.z = ((k + 0.5) * TAU) / 5;
      g.position.z = 0.06;
      blossom.add(g);
      add(stemGeo, stamenM, 0, 0.2, 0, g);
      add(tipGeo, stamenM, 0, 0.36, 0, g);
    }
    // one small green leaf tucked behind the bottom-right of the blossom
    const leafG = new THREE.Group();
    leafG.position.set(0.25, -0.7, -0.05);
    leafG.rotation.z = -2.21;
    blossom.add(leafG);
    add(leafGeometry(), mat({ color: '#7BC47F', roughness: 0.5, side: THREE.DoubleSide }), 0, 0, 0, leafG);
    add(new THREE.BoxGeometry(0.03, 0.6, 0.02), mat({ color: '#5FAE6A', roughness: 0.5 }), 0, 0.45, 0.01, leafG);

    // at rest the flower tilts forward-up; its lowest petals (±144° from the top) hang ~0.75u below the centre,
    // so the centre sits just above the head top and no petal sinks into the body
    const REST = { pos: new THREE.Vector3(-2.5, 8.8, 1.1), rot: new THREE.Euler(-0.42, 0, 0) };
    // with the hat on, the blossom is pinned to the hat's left flank, facing out and forward
    const SIDE = { pos: new THREE.Vector3(-3.45, 9.3, 0.85), rot: new THREE.Euler(-0.3, -0.75, 0) };

    if (!ghost) {
      // eggshell hat, tilted about 10 degrees, sitting on the head top
      // egg-local origin is the egg centre; the teeth tips (CUT − TOOTH = −0.2u) rest on the head top at y = 8u
      const hatGroup = new THREE.Group();
      hatGroup.position.set(0, 8.2, 0);
      hatGroup.rotation.z = -0.17;
      S.add(hatGroup);
      const speckle = speckleTexture();
      const hatMat = mat({
        color: '#FFF6E5', map: speckle, roughness: 0.35, sheen: 0.4, sheenColor: '#FFFFFF', sheenRoughness: 0.5,
        clearcoat: 0.2, clearcoatRoughness: 0.4, side: THREE.DoubleSide,
      });
      add(eggShellGeometry(), hatMat, 0, 0, 0, hatGroup);
      set = (pose = {}) => {
        const hat = !!pose.hat;
        hatGroup.visible = hat;
        const q = hat ? SIDE : REST;
        blossom.position.copy(q.pos);
        blossom.rotation.copy(q.rot);
      };
    } else {
      set = (pose = {}) => {
        ghostMat.opacity = pose.opacity ?? 0.5;
        blossom.position.copy(REST.pos);
        blossom.rotation.copy(REST.rot);
      };
    }
  }

  if (ghost) {
    // only the haiku blossom silhouette, drawn with the body's ghost material
    if (name !== 'haiku') set = (pose = {}) => { ghostMat.opacity = pose.opacity ?? 0.5; };
  }

  return { group, set };
}
