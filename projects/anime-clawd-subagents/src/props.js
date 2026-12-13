// Everything on the stand: laptop, strawberry plant, mint, slicer + board, aluminium ice tray,
// toy-block stairs, the little shaver, the glass bowl on its coaster, the syrup cradles,
// the wind chime, the 氷 flag, spoons, shiratama. State that changes over time (lid angle,
// screen, lever angles, cradle tilt, bowl position) is driven from world.js through `api.state`.
import * as THREE from 'three';
import { mesh, group, latheGeo } from './kit.js';
import { Glass } from './glass.js';
import { buildLaptop, buildSlicer } from './models/hard.js';
import { buildTray } from './models/tray.js';
import { buildBlocks } from './models/blocks.js';
import { buildShaver, buildBowl } from './models/shaver.js';
import { buildSyrups } from './models/syrup.js';
import { buildFurin, buildFlag, buildLanterns, buildWateringCan } from './models/deco.js';
import { buildStrawberry, buildSlices, buildMint, buildSucculent, buildMochi, buildSpoons } from './models/organic.js';

export const POS = {
  laptop: [-10.6, 0, 1.0],
  berryPot: [-3.6, 3.0, -2.6],
  berryHang: [-3.0, 1.22, -0.45],
  mintPot: [-7.8, 0, 2.3],
  mintLeaf: [-7.15, 0.95, 1.85],
  board: [-3.0, 0, 0.6],
  bladeZ: 0.95,
  tray: [0.5, 0, 0.0],
  stairs: { x: 2.75, z0: 1.6 },
  shaver: [5.4, 0, 0.4],
  pour: [[7.4, -1.15], [8.6, -1.15], [9.8, -1.15]],
  cradle: { y: 4.15, z: -1.75 },
  furin: [2.6, 21.6, -2.0],
  spoons: [11.6, 0, 2.2],
};

export function buildProps(scene) {
  const root = group(scene);
  const S = {}; // dynamic parts

  // ---------------- laptop (src/models/hard.js) ----------------
  buildLaptop(root, S, POS);

  // ---------------- strawberry plant, the hanging berry + its cut face, slices (src/models/organic.js) ----------------
  Object.assign(S, buildStrawberry(root, POS)); // runner, berry, berryBody, berryCalyx, berryCap, berryClip
  S.slices = buildSlices(root);

  // ---------------- mint (src/models/organic.js) ----------------
  S.mint = buildMint(root, POS).mint;

  // ---------------- cutting board + lever slicer (src/models/hard.js) ----------------
  buildSlicer(root, S, POS);

  // ---------------- aluminium ice tray with lever (src/models/tray.js) ----------------
  buildTray(root, S, POS);

  // ---------------- toy-block stairs + popsicle bridge (src/models/blocks.js) ----------------
  buildBlocks(root, POS);

  // ---------------- the shaver (src/models/shaver.js) ----------------
  buildShaver(root, S, POS);

  // ---------------- glass bowl on a rattan coaster (src/models/shaver.js) ----------------
  buildBowl(root, S, POS);

  // ---------------- syrup cradles on the upper shelf (src/models/syrup.js) ----------------
  buildSyrups(root, S, POS);

  // ---------------- wind chime (src/models/deco.js) ----------------
  buildFurin(root, S, POS);

  // ---------------- 氷 flag, spoons, shiratama, succulent ----------------
  {
    // the 氷 flag on its bamboo pole (src/models/deco.js)
    buildFlag(root, S);
    // spoons in a little cup (src/models/organic.js)
    S.spoons = buildSpoons(root);
    const cupM = Glass({ tint: 0xe0f2f6, fill: 0.12 });
    const cup = mesh(latheGeo([[0, 0], [0.4, 0], [0.43, 0.02], [0.49, 0.72], [0.5, 0.75], [0.47, 0.76], [0.45, 0.74], [0.39, 0.08], [0, 0.07]], 72), cupM, root, POS.spoons, [0, 0, 0], { cast: false, recv: false, noLine: true });
    cup.renderOrder = 3;
    // shiratama on their plate (src/models/organic.js)
    S.mochi = buildMochi(root);
    // succulent (src/models/organic.js) + a small watering can for life on the shelves
    buildSucculent(root);
    buildWateringCan(root); // (src/models/deco.js)
  }

  // ---------------- paper lanterns on a string under the slab (src/models/deco.js) ----------------
  buildLanterns(root, S);

  const api = { root, S, update: () => {} };
  return api;
}
