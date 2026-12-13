// Planar reflection for one horizontal mirror per shot (wet ink on the ground, or the glossy stage floor).
// update() renders the scene from the mirrored camera into `rt`; materials sample it with `matrix`.
import * as THREE from 'three';

export class Reflect {
  constructor(w, h) {
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 2 });
    this.cam = new THREE.PerspectiveCamera();
    this.U = { tRefl: { value: this.rt.texture }, uReflMatrix: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
    this.clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._p = new THREE.Vector3(); this._t = new THREE.Vector3(); this._u = new THREE.Vector3();
  }
  // y: mirror height. hide: objects not to draw into the mirror (the mirror itself).
  update(renderer, scene, camera, y, hide = []) {
    const cam = this.cam, p = this._p, t = this._t, u = this._u;
    camera.updateMatrixWorld();
    p.setFromMatrixPosition(camera.matrixWorld);
    t.set(0, 0, -1).transformDirection(camera.matrixWorld).add(p);
    u.set(0, 1, 0).transformDirection(camera.matrixWorld);
    p.y = 2 * y - p.y; t.y = 2 * y - t.y; u.y = -u.y;
    cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = camera.far;
    cam.position.copy(p); cam.up.copy(u); cam.lookAt(t); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.U.uReflMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const vis = hide.map(o => o.visible); hide.forEach(o => (o.visible = false));
    this.clip.constant = -(y + 0.02);
    const prevClip = renderer.clippingPlanes; renderer.clippingPlanes = [this.clip];
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, cam);
    renderer.clippingPlanes = prevClip; renderer.setRenderTarget(null);
    hide.forEach((o, i) => (o.visible = vis[i]));
    this.U.uReflOn.value = 1;
  }
}
