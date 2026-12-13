// The great drop that gathers on the paper sky and falls into the square: a glossy black body that
// hangs from a drawn-out neck, lets go, wobbles as it falls. Also the vermilion puddle helper.
import * as THREE from 'three';
import { smooth } from '../core.js';

export function makeBigDrop() {
  // a black mirror: mostly reflection, so it reads against the black stain behind it
  const mat = new THREE.MeshPhysicalMaterial({ color: '#181822', metalness: 0.92, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 });
  const geo = new THREE.SphereGeometry(1, 56, 40), base = geo.attributes.position.array.slice();
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.frustumCulled = false;
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  // pos: centre of the bulb; R: radius; neck 0..1 draws the top out toward `toward` (unit vector); stretch/squash for wobble
  const set = (pos, R, { neck = 0, neckLen = 3, toward = [0, 1, 0], stretch = 1, squash = 1 } = {}) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2], u = Math.max(0, by), k = 1 - neck * smooth(0.0, 0.95, u) * 0.9;
      p.setXYZ(i, bx * k * squash, (by + neck * u * u * neckLen) * stretch, bz * k * squash);
    }
    p.needsUpdate = true; geo.computeVertexNormals();
    mesh.position.set(pos[0], pos[1], pos[2]); mesh.scale.setScalar(Math.max(1e-4, R)); mesh.visible = R > 1e-3;
    d.set(toward[0], toward[1], toward[2]).normalize(); q.setFromUnitVectors(up, d); mesh.quaternion.copy(q);
  };
  set([0, 0, 0], 0);
  return { mesh, set, mat };
}
