// Small stage-building helpers used by every shot.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G, glow, neon, setLight, skyMat, toon } from '../gfx/materials.js';

export { THREE };

export function stage(fov = 40, near = .5, far = 4000) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, near, far);
  return { scene, camera };
}

export function look(camera, pos, target, roll = 0, fov = null) {
  camera.position.set(...pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(...target);
  if (roll) camera.rotateZ(roll);
  if (fov !== null && fov !== camera.fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(true);
}

export function put(parent, geo, mat, pos = [0, 0, 0], rot = null, scale = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale !== null) Array.isArray(scale) ? m.scale.set(...scale) : m.scale.setScalar(scale);
  parent.add(m);
  return m;
}

const boxCache = new Map();
export function boxGeo(w, h, d) {
  const k = `${w}|${h}|${d}`;
  if (!boxCache.has(k)) boxCache.set(k, new THREE.BoxGeometry(w, h, d));
  return boxCache.get(k);
}
export const rbox = (w, h, d, r = .2) => new RoundedBoxGeometry(w, h, d, 3, r);
export const planeGeo = (w = 1, h = 1) => new THREE.PlaneGeometry(w, h);

export function block(parent, size, color, pos, rot = null, o = {}) {
  return put(parent, boxGeo(...size), toon(color, o), pos, rot);
}
export function light(parent, size, color, pos, rot = null, intensity = 1.8) {
  return put(parent, boxGeo(...size), neon(color, intensity), pos, rot);
}

export function sky(scene, o = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1800, 40, 20), skyMat(o));
  m.frustumCulled = false;
  m.renderOrder = -10;
  scene.add(m);
  return m;
}

// A tube following a list of points: cables, chains, pipes.
export function tube(parent, pts, radius, mat, segs = 48) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  return put(parent, new THREE.TubeGeometry(curve, segs, radius, 8, false), mat);
}


// ---------------------------------------------------------------- shared lighting and print looks
// One lighting scheme for every view of the night city, so cuts between them read as one place.
export function cityLight(extra = {}) {
  setLight({
    key: '#a890e8', keyDir: [-.35, .7, .55], shade: '#261a6c', amb: '#0b0a2c', rimA: '#ff1fb4', rimB: '#19e6ff', rimDirA: [-1, .3, -.2], rimDirB: [1, .35, -.25],
    fog: '#3a1c6c', near: 230, far: 1650, lowFog: '#a85a90', lowY: -235, lowH: 380, ...extra,
  });
}
export const cityPost = (o = {}) => ({
  focus: 60, range: 260, mis: 4.5, bloom: .8, bloomTh: .9, anam: .1, ca: .012, vig: .46, half: .18, oil: .6, oilNear: 260, oilFar: 900, oilRad: 6,
  sat: 1.15, contrast: 1.08, lift: [.01, .004, .04], rimW: 4, ...o,
});
export function summitLight(hot = 0, points = []) {
  setLight(hot > .5
    ? { key: '#ffb49c', keyDir: [-.35, .55, .75], shade: '#4a0c40', amb: '#14020e', rimA: '#ff1f4f', rimB: '#ff9a5a', rimDirA: [-1, .4, -.2], rimDirB: [1, .4, -.2], fog: '#6a0c30', near: 380, far: 2200, points }
    : { key: '#e8b4cc', keyDir: [-.45, .6, .65], shade: '#2c1c7c', amb: '#0e0a34', rimA: '#ff2bb0', rimB: '#5af4ff', rimDirA: [-1, .3, -.25], rimDirB: [1, .35, -.25], fog: '#8a54a4', near: 520, far: 2700, points });
}
export const summitPost = (o = {}) => ({ focus: 80, range: 200, mis: 4.5, bloom: .8, bloomTh: .9, anam: .1, ca: .012, vig: .44, half: .18, oil: .5, oilNear: 420, oilFar: 1200, oilRad: 6, sat: 1.14, contrast: 1.07, lift: [.012, .004, .035], rimW: 4, ...o });

// The city keeps its light only within `radius` of the little star.
export function lightFollows(p, radius) { G.uOut.value.set(p.x, p.z, 1e5, radius); }
export function allLit() { G.uOut.value.set(0, 0, -1000, -2000); }

// turn something about the vertical so its front (+z) faces the camera
export function faceYaw(obj, camera, extra = 0) {
  obj.rotation.set(0, Math.atan2(camera.position.x - obj.position.x, camera.position.z - obj.position.z) + extra, 0);
}

// Sit on the very tip of the spire, legs over the edge.
export function perch(hero, tt, stand = 0, yaw = Math.PI) {
  hero.reset();
  const s = hero.root.scale.x;
  hero.root.position.set(0, -1.9 * s * (1 - stand), -6.5 + stand * 1.9);
  hero.root.rotation.set(0, yaw, 0);
  hero.breathe(tt, 1);
  const kick = 1 - stand;
  hero.leg(0, (-.1 + Math.sin(tt * 2.1) * .22) * kick, -.05);
  hero.leg(1, (-.1 + Math.sin(tt * 2.1 + 1.4) * .18) * kick);
  hero.leg(2, (-.1 + Math.sin(tt * 2.1 + 2.2) * .18) * kick);
  hero.leg(3, (-.1 + Math.sin(tt * 2.1 + 3.4) * .22) * kick, .05);
}

// A ribbon of light behind anything with an analytic path.
export function trail(parent, color, intensity, n = 30) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = [];
  for (let i = 0; i <= n; i++) uv.set([.5 + i / n * .5, 0, .5 + i / n * .5, 1], i * 4);
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, glow(color, intensity, { shape: 1, keep: 1 }));
  m.frustumCulled = false;
  parent.add(m);
  const side = new THREE.Vector3(), tan = new THREE.Vector3(), view = new THREE.Vector3();
  return {
    mesh: m,
    // at(s) -> position s seconds ago
    update(at, camera, seconds, width) {
      for (let i = 0; i <= n; i++) {
        const s = i / n * seconds;
        const p = at(s), q = at(s + seconds / n);
        tan.subVectors(p, q);
        view.subVectors(camera.position, p);
        side.crossVectors(tan, view).normalize().multiplyScalar(width * (1 - i / n * .7));
        pos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6);
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}
