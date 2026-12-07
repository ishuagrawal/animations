// Small stage-building helpers used by every shot.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { neon, skyMat, toon } from '../gfx/materials.js';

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
export const cylGeo = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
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

