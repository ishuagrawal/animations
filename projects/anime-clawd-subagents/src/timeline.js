// The single clock. Picture (world.js, shots.js) and sound (audio.mjs) both read these numbers,
// so a chop on screen and a chop in the mix are the same value. No three.js here: Node imports it.
export const FPS = 24;
export const BPM = 80;
export const SPB = 60 / BPM; // 0.75 s
export const TRIP = SPB / 3; // 0.25 s — the triplet grid the rhythmic foley sits on
export const DUR = 69.0;

// [start, id, description] — each shot ends where the next begins
export const SHOTS = [
  [0.0, 'sky', 'Summer sky, the big cloud, power lines; cicadas'],
  [1.6, 'furin', 'Wind chime close-up — ting'],
  [2.8, 'berry', 'Strawberry on the runner, a dew drop slides off'],
  [3.9, 'tray', 'Frosted ice tray, condensation drips'],
  [5.0, 'laptop', 'The laptop finishes a task and goes to sleep'],
  [6.0, 'wide', 'The breather: Clawd on the top shelf against the giant sky; a train passes'],
  [12.0, 'spawn', 'Clawd taps Enter — three mini Clawds pop out of the screen'],
  [14.2, 'pick', 'Helper 1 headbutts the dangling strawberry loose'],
  [16.4, 'slice', 'Clawd bounces on the slicer — chop, chop, chop'],
  [18.8, 'mint', 'Helper 2 tugs a mint leaf free and sits down hard'],
  [20.4, 'leaf', 'Quiet: the leaf floats down beside the slices'],
  [21.4, 'crack', 'Clawd and helper 3 jump on the ice-tray lever — crack'],
  [24.0, 'climb', 'Clawd carries a cube up the toy-block stairs'],
  [26.6, 'crank', 'On top of the shaver, Clawd walks the crank round'],
  [29.6, 'snow', 'Shaved ice falls through the light into the glass'],
  [32.6, 'cap', 'Helper 2 gets a frost cap and shakes it off'],
  [35.0, 'push', 'Two helpers slide the glass out to the syrup station'],
  [37.4, 'slices', 'Clawd nudges strawberry slices off the top shelf onto the snow'],
  [39.6, 'mochi', 'A helper rolls shiratama off the edge — boing'],
  [42.0, 'look', 'All four look up at the three syrups glowing in the low sun'],
  [45.0, 'drop', 'Near-silence: a bead of red at the bottle mouth'],
  [46.6, 'red', 'Strawberry syrup pours — the brightest frame'],
  [49.6, 'green', 'Melon: two helpers on the lever'],
  [51.6, 'blue', 'Blue Hawaii: all four on the lever'],
  [53.6, 'hero', 'The finished rainbow kakigōri, cold mist, sun gone'],
  [56.0, 'bow', 'Dusk: spoons up — itadakimasu'],
  [58.4, 'freeze', 'First bite: brain freeze in unison'],
  [60.6, 'fireworks', 'Night: four in a row on the top shelf, the first firework'],
  [64.0, 'faces', 'Their faces lit by fireworks; fade'],
  [66.2, 'card', 'Title card'],
];
export const shotIndexAt = (t) => { let i = 0; while (i < SHOTS.length - 1 && t >= SHOTS[i + 1][0]) i++; return i; };
export const shotStart = (i) => SHOTS[i][0];
export const shotEnd = (i) => (i < SHOTS.length - 1 ? SHOTS[i + 1][0] : DUR);

// cue times — the exact moments sounds and actions share
export const CUE = {
  furinTing: [1.95, 2.42],
  dewDrop: 3.55,
  trayDrip: [4.35, 4.8],
  laptopSleep: 5.35,
  trainIn: 7.4, trainOut: 11.6,
  crossing: [6.6, 11.8],
  stretch: 7.6,
  hopDown: 10.9,
  keyTap: 12.5,
  spawn: [12.75, 13.0, 13.25], // three helpers, on the triplet grid
  land: [13.25, 13.5, 13.75],
  headbutt: [14.75, 15.25],
  stemSnap: 15.3,
  berryThud: 15.72,
  berryRoll: [15.75, 16.3],
  chop: [17.0, 17.5, 18.0, 18.5], // each landing on the handle is a chop, on the triplet grid
  mintTug: [19.25, 19.5],
  mintSnap: 19.75,
  sitDown: 20.0,
  leafLand: 21.05,
  trayHop: 22.0,
  trayCrack: 22.5,
  cubePop: [22.75, 22.875, 23.0],
  stairs: [24.5, 24.75, 25.0, 25.25, 25.5, 25.75],
  hopperClunk: 26.3,
  crankClicks: { from: 27.0, to: 29.5, step: 0.25 },
  shaveFrom: 27.1, shaveTo: 34.0,
  frostLand: 33.15,
  shakeOff: 34.15,
  pushFrom: 35.25, pushTo: 37.1,
  slicePlop: [38.25, 38.75],
  mochiRoll: 40.0, mochiBoing: [40.75, 41.0, 41.25],
  gaze: 43.0,
  silenceFrom: 45.0, silenceTo: 46.9,
  drip: 45.95,
  redLever: 46.75, redFrom: 46.95, redTo: 49.3,
  musicReturn: 48.0,
  greenSlide: [49.6, 50.1], greenLever: 50.25, greenFrom: 50.45, greenTo: 51.5,
  blueSlide: [51.6, 52.0], blueLever: 52.15, blueFrom: 52.35, blueTo: 53.5,
  sunset: 55.2,
  bow: 57.0, bowChime: 57.15,
  scoop: [58.75, 58.85, 58.95, 59.05],
  freeze: 59.5,
  chirpChord: 59.6,
  fireworkLaunch: 61.15, fireworkBurst: 62.25, fireworkBoom: 62.75,
  firework2: 64.1, firework2Boom: 64.5,
  firework3: 65.2, firework3Boom: 65.55,
  fadeFrom: 65.7, fadeTo: 66.2,
  titleIn: 66.6, titleOut: 68.6,
};
