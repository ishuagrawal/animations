// World composer: one beach diorama shared by every shot. Each sub-module owns its own meshes and
// reads only its slice of the per-frame world state. Layout (metres, Y up, sea toward -Z):
//
//            sea (z < -5)  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~  sunset sun sits over the sea, -Z
//   shoreline z ≈ -5 ............................................................
//   castle (-4.5,0,-1.5)      nest (0,0,0)  [Haiku egg, Fable egg under leaf]     palm (4.5,0,-2)
//            bunting strung castle tower → palm trunk, sagging over z ≈ -1.7
//                     "HAIKU 5.5" sand writing (-0.9,0,1.5)   "FABLE 5.5" (1.25,0,1.0) under leaf tip
//                     dance floor / lineup ≈ (0,0,2.2)          tripod (0,0,5.5)
//   dunes rise for z > 8

import { EV, B } from '../core/timeline.js';
import { createSky } from './sky.js';
import { createSea } from './sea.js';
import { createBeach, groundHeight } from './beach.js';
import { createHome } from './home.js';
import { createParty } from './party.js';

export { groundHeight };

export const ANCHORS = {
  nest: [0, 0, 0],
  hEgg: [-0.35, 0, 0.1],       // Haiku's small egg (rest position, bottom of egg on the sand)
  fEgg: [0.6, 0, -0.35],       // Fable's big egg (bottom ~25% buried)
  writingHaiku: [-0.9, 0, 1.5],
  writingFable: [1.25, 0, 1.0],
  castle: [-4.5, 0, -1.5],
  castleDoor: [-4.5, 0, 0.0],  // in front of the door, on the sand
  palm: [4.5, 0, -2.0],
  buntingA: [-3.3, 2.55, -1.6], // castle tower attach point
  buntingB: [4.25, 2.7, -1.9],  // palm trunk attach point
  dance: [0, 0, 2.2],
  tripod: [0, 0, 5.5],
  sea: [0, 0, -5],
};

/** Where the egg toddles to before hatching (offset from ANCHORS.hEgg). The bottom shell stays here afterwards. */
export const HATCH_OFFSET = [0.15, 0, 0.2]; // → shell at (-0.2, 0, 0.3)

/** Time-of-day key: 0 dawn · 1 morning · 2 golden hour · 3 sunset · 4 dusk · 5 night. */
function timeOfDayFor(t) {
  if (t < B(4)) return 0.25 + 0.5 * (t / B(4));      // dawn warming into morning across s01
  if (t < B(18)) return 1.0;                          // morning
  if (t < B(26)) return 1.0 + 0.9 * ((t - B(18)) / (B(26) - B(18))); // drifting toward golden
  if (t < B(32)) return 2.0 + 0.9 * ((t - B(26)) / (B(32) - B(26))); // golden → sunset during the dance
  if (t < B(38)) return 3.0;                          // sunset photo + polaroid
  return 5.0;                                         // night stinger
}

/**
 * Continuity defaults for global time t. Shots override what they animate; everything else is already
 * correct for that moment of the story (egg hatched or not, bunting up or not, lights on or not...).
 */
export function defaultWorldState(t) {
  const hatched = t >= EV.pop;
  return {
    time: timeOfDayFor(t),
    wind: 0.25,
    gust: 0,
    castle: { door: 0, windows: t >= B(28) ? 1 : 0 },
    hEgg: {
      visible: true,
      offset: hatched ? [...HATCH_OFFSET] : [0, 0, 0], // after the pop the bottom shell stays where s05's toddle ended
      wobble: 0,
      lean: 0,
      cracks: hatched ? 1 : 0,
      top: hatched ? { attached: false, pos: null, rot: [0, 0, 0] } : { attached: true, pos: null, rot: [0, 0, 0] },
      bottomVisible: true,
    },
    fEgg: { glow: 0, pulse: 0, crack: 0 },
    leaf: { lift: 0 },
    writing: { haiku: t >= EV.writeEnd ? 1 : 0, fable: 1 },
    bunting: {
      visible: t >= B(18),
      raise: 1,
      flags: null,
      lights: t >= B(26) ? Math.min(1, (t - B(26)) / B(0, 4)) : 0,
    },
    tripod: { visible: t >= B(32) && t < B(36), pos: [0, 0, 5.5], rotY: Math.PI, blink: 0, flash: 0 },
    props: { giftShell: t >= EV.giftPlace && t < EV.offer ? { pos: [-1.05, 0, 0.55], rot: [0, 0.4, 0], scale: 1 } : null, stick: null },
    lanterns: t >= B(26) ? 1 : 0,
  };
}

export function createWorld(scene, renderer) {
  const sky = createSky(scene, renderer);
  const sea = createSea(scene, renderer);
  const beach = createBeach(scene);
  const home = createHome(scene);
  const party = createParty(scene);
  return {
    groundHeight,
    update(t, state) {
      const env = sky.update(t, state); // lights + sky; returns the palette other modules tint with
      sea.update(t, state, env);
      beach.update(t, state, env);
      home.update(t, state, env);
      party.update(t, state, env);
    },
  };
}
