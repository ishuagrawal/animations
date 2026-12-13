// World layout — one mountain, one continuous path, every set piece at a fixed address.
// Units: metres. Y up. The race runs toward +Z, climbing. East is +X (dawn sun), west −X (sunset).
// Characters are ~1.0 m (Lauren) and ~1.16 m (Tibo) tall; crew members ~0.3 m.
export const L = {
  // trailhead clearing, flat at y = 0
  trailhead: { c: [0, 0, 0], r: 9 },
  stoneTorii: { pos: [0, 0, 6.5], yaw: 0 },            // path passes through it toward +Z
  sitRock: { pos: [-2.3, 0, 1.2] },                      // Lauren sits here (top ≈ 0.45 m)
  standL: [-1.35, 0, 2.6], standT: [1.35, 0, 2.6],       // the standoff (facing each other along X)
  tiboEnter: [9, 0, 3.5],
  // forest path: through the stone torii, a gentle S, rising to y = 4 at z = 40
  forest: { z0: 7, z1: 41, y1: 4 },
  // the gorge: runs along X; the old rope bridge spans z 42 → 54 at deck height 4.2
  gorge: { z0: 42, z1: 54, deckY: 4.2, floorY: -22, width: 2.2, breakZ: null },   // v3: the old bridge is whole
  // approach to the cliff
  approach: { z0: 54, z1: 63, y1: 6 },
  // cliff wall (faces −Z) at z = 64 from y 6 to 24; waterfall at x = +7.5 into a pool at the foot
  cliff: { z: 64, y0: 6, y1: 24, climbX: 0.5, falls: { x: 7.5, w: 3.2 } },
  ledge: { z0: 64, z1: 70, y: 24 },
  // torii stairs: (0, 24, 70) → (0, 38, 100); 25 vermilion gates every 1.2 m; steps 2.6 m wide
  torii: { z0: 70, z1: 100, y0: 24, y1: 38, width: 2.6, gates: 25 },
  // summit plateau at y = 38; shrine behind the altar; the cliff edge at z = 116 drops to the cloud sea
  summit: { y: 38, z0: 100, z1: 116, x0: -10, x1: 10 },
  shrine: { pos: [7, 38, 107], yaw: -Math.PI / 2 },      // to the east of the plateau, its front (steps) facing −X toward the altar
  altar: { pos: [0, 38, 115.0] },                        // a low pedestal (~0.75 m); the Spark floats at y + 0.95
  cloudSea: { y: 24 },
  clawd: { pos: [-6.0, 36.0, 118.6], px: 1.2 },             // the giant crab's root (between its feet), pixel size in metres; it faces −Z
  edgeSeat: { z: 116.3, x: 0.9 },                       // at sunset they sit on the cliff edge either side of the altar, legs over the clouds
  sunsetSteps: { pos: [4.6, 38, 107] },                  // where they sit at the end: the shrine's front steps
};

// path centreline: [x, y, z] samples (Catmull-Rom'd by users); s ≈ metres along the path
export const PATH = [
  [0, 0, 2], [0, 0, 6.5], [0.6, 0.4, 12], [2.6, 1.2, 18], [3.2, 2.0, 24], [1.4, 2.8, 30], [-0.6, 3.5, 35], [0, 4.0, 40],
  [0, 4.2, 42], [0, 4.2, 48], [0, 4.2, 54], [0.8, 4.8, 58], [0.5, 5.6, 61.5], [0.5, 6.0, 63.2],
  // the climb is vertical; it resumes on the ledge
  [0.5, 24, 64.8], [0.3, 24, 67.5], [0, 24, 70], [0, 31, 85], [0, 38, 100], [0, 38, 106], [0, 38, 111],
];

// v3 marks for the trailhead gags
export const M = {
  box: { pos: [1.25, 0, 3.45], yaw: Math.PI + 0.42 },     // the Temu parcel, its logo face toward the camera and Lauren
  tiboBox: [1.95, 0, 3.45],                               // where he stands to set it down (facing −X)
  scrap: [-0.42, 0, 2.95],                               // where the torn flap lands
  mirrorBot: [-0.3, 0, 1.75], mirrorDot: [0.3, 0, 1.75], // the knockoff mirror, face to face along X
  potatoBotHome: [-1.55, 0, 0.55],                       // poteto-bot's spot at the foot of her rock
  behindRock: [-2.9, 0, 2.2],                            // where poteto-bot ducks to change into the costume
  heap: [0.12, 0, 47.55],                                // the sleeping dots' heap on the bridge
  // v5b: re-blocked for the broadside bridge camera (on the −X side of the gorge): he stops on the far half of the
  // deck, she comes up on the near half, a step behind him (screen-left), so neither hides the other
  tiboTrip: [0.22, 0, 46.75],                            // where he skids to a stop behind the heap (the ride starts here)
  laurenTaunt: [-0.3, 0, 49.0],                          // where she has sauntered to when he zooms past (her run starts here)
  laurenBeside: [-0.36, 0, 46.05],                       // beside him behind the heap, for the bite
};
