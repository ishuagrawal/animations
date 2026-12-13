// Shared shot helpers: keyed camera moves, screen projection for overlay anchors, small utilities.
import * as THREE from 'three';
import { lerp, clamp, ease, inv, drift, W, H } from '../core.js';

const _v = new THREE.Vector3();
// keys: [[time, { p:[x,y,z], l:[x,y,z], fov, roll }, easeIntoThisKey], …] → interpolated state at t
export function camKey(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, b, e] = keys[i];
    if (t <= t1) {
      const [t0, a] = keys[i - 1], k = (e || ease.inOut)(inv(t0, t1, t));
      return { p: a.p.map((v, j) => lerp(v, b.p[j], k)), l: a.l.map((v, j) => lerp(v, b.l[j], k)), fov: lerp(a.fov ?? 30, b.fov ?? 30, k), roll: lerp(a.roll || 0, b.roll || 0, k) };
    }
  }
  return keys[keys.length - 1][1];
}
// apply a state to a camera, with optional breathing (amp in world units) and shake offset
export function setCam(camera, s, { t = 0, breathe = 0, seed = 1, shake = [0, 0, 0] } = {}) {
  camera.fov = s.fov ?? 30;
  camera.position.set(s.p[0] + drift(t, seed) * breathe + shake[0], s.p[1] + drift(t, seed + 20) * breathe * 0.7 + shake[1], s.p[2] + drift(t, seed + 40) * breathe + shake[2]);
  camera.up.set(0, 1, 0); camera.lookAt(s.l[0] + shake[0] * 0.5, s.l[1] + shake[1] * 0.5, s.l[2]);
  if (s.roll) camera.rotateZ(s.roll);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  return camera;
}
// world → overlay pixels (1920×1080); z < 1 means in front of the camera
export function screenOf(camera, x, y, z) { _v.set(x, y, z).project(camera); return [(_v.x * 0.5 + 0.5) * W, (-_v.y * 0.5 + 0.5) * H, _v.z]; }
// distance from the camera to a point (for focus pulls)
export function distTo(camera, x, y, z) { return _v.set(x, y, z).sub(camera.position).length(); }
// piecewise helper: value of the first [t0, t1, fn] window containing t
export const within = (t, a, b) => t >= a && t < b;
export const u01 = (t, a, b) => clamp((t - a) / (b - a));
