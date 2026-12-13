// Master clock shared by the picture (browser) and the soundtrack (node).
// 120 BPM at 24 fps: one beat is exactly 12 frames, so every cut lands on the grid.
export const FPS = 24;
export const BPM = 120;
export const FPB = 12;            // frames per beat
export const W = 1920;
export const H = 1080;

// [id, length in beats] - one story: a thief takes the little star, and Clawd goes to get it back.
// Every shot happens because of the one before it.
const SHOTS = [
  // the theft
  ['rooftop', 12],    // Clawd and Pip above the city; far off, the vault tower
  ['shadow', 6],      // something crosses the moon
  ['snatch', 9],      // the serpent takes Pip
  ['blackout', 8],    // the light leaves with Pip, toward the tower
  ['eyes', 3],
  ['title', 4],
  // the chase
  ['leap', 6],
  ['canyon', 15],     // down the Data Falls after the thief
  ['grab', 9],        // almost
  ['fling', 4],
  ['whale', 11],      // caught by the leviathan, carried to the tower
  // the siege
  ['coil', 10],       // Pip is locked behind RSA-896: two keyholes
  ['strike', 7],      // one fist is not enough
  ['lash', 8],        // two keyholes need two keys
  ['swarm', 11],      // subagents
  ['battle', 11],
  ['found', 8],       // p and q
  ['run', 8],
  ['turn', 6],        // together
  // the rescue
  ['shatter', 8],
  ['catch', 10],
  ['dawn', 9],
  ['home', 14],
];

let beat = 0;
export const TIMELINE = SHOTS.map(([id, beats]) => {
  const s = { id, beats, beat, start: beat * FPB, frames: beats * FPB, t0: beat * 60 / BPM, dur: beats * 60 / BPM };
  beat += beats;
  return s;
});
export const TOTAL_BEATS = beat;
export const TOTAL_FRAMES = beat * FPB;
export const DURATION = TOTAL_FRAMES / FPS;
export const shot = id => TIMELINE.find(s => s.id === id);
export const shotAtFrame = f => TIMELINE.find(s => f >= s.start && f < s.start + s.frames) || TIMELINE[TIMELINE.length - 1];
