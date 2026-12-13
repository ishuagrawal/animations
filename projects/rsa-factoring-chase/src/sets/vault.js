// The end of the road: the vault tower on the summit, its two-keyhole lock, and the thief wound round it.
import * as THREE from 'three';
import { summit } from './summit.js';
import { monolith } from './stone.js';
import { KEYHOLE, STAR_Y, Pip, cage, lockHalf, times } from './pip.js';
import { route, wyrm } from './wyrm.js';

export const MONO = { w: 48, h: 250, d: 24, z: -34 };
export const FACE = MONO.z + MONO.d / 2;                                  // the front of the tower
export const CAGE_AT = new THREE.Vector3(0, STAR_Y + 1, FACE + 7.5);
export const HOLE = s => new THREE.Vector3(s * KEYHOLE.x, KEYHOLE.y, FACE + 2.4);

// where the thief settles: from the cage, once round the tower, its head hanging out over the lock
export const COIL = [[1, 46, -13], [22, 50, -9], [39, 58, -30], [24, 66, -59], [-12, 74, -61], [-39, 80, -38], [-33, 79, -8], [-14, 68, 8]];
// ...and the way it came in
export const ARRIVE = [[-270, 130, 30], [-130, 96, 56], [-52, 60, 30], [-12, 48, -2], ...COIL];

export function vaultSet(o = {}) {
  const { n = 40, size = 11 } = o;
  const group = new THREE.Group();
  const world = summit();
  group.add(world);
  const mono = monolith(MONO.w, MONO.h, MONO.d, { bands: 66 });
  mono.g.position.set(0, 0, MONO.z);
  group.add(mono.g);
  mono.name.position.set(0, 58, MONO.d / 2 + 1.4);
  const lock = [-1, 1].map(s => {
    const h = lockHalf(s);
    h.position.set(0, 0, MONO.d / 2 + .7);
    (s < 0 ? mono.L : mono.R).add(h);
    return h;
  });
  const x = times();
  x.position.set(0, KEYHOLE.y, FACE + 3.4);
  group.add(x);
  const trap = cage(7.5);
  trap.position.copy(CAGE_AT);
  group.add(trap);
  const pip = new Pip({ size: 3.3 }).addTo(group);
  pip.root.position.copy(CAGE_AT);
  const beast = wyrm({ n, size });
  group.add(beast);
  const rest = route(COIL);
  return {
    group, world, mono, lock, x, trap, pip, beast, rest,
    // left and right keyhole colours and how hard they glow
    holes(l, r, g = .6, gr = g) {
      lock[0].userData.color(l); lock[1].userData.color(r);
      lock[0].userData.glow(g); lock[1].userData.glow(gr);
    },
  };
}
