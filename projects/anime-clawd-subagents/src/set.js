// The balcony: concrete parapet with a two-tier wooden stand on top (Clawd's world), the
// balcony floor, the apartment wall with a sliding door and a bamboo blind, the slab above,
// the partition boards, a laundry pole, the AC unit. 1 unit = 5 cm. The lower shelf top is
// y = 0; the city is toward −z, the apartment toward +z. Built in src/models/balcony.js.
import { buildBalcony } from './models/balcony.js';

export const LOWER = { x0: -13, x1: 13, z0: -3.0, z1: 3.4, y: 0 };
export const UPPER = { x0: -13, x1: 13, z0: -3.6, z1: -1.4, y: 3.0 };
export const FLOOR_Y = -22.4;
export const CEIL_Y = 27.6;

export function buildSet(scene) {
  return buildBalcony(scene); // { root, wood, doorGlass }
}
