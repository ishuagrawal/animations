// Master clock shared by the picture (browser) and the soundtrack (node).
// 96 BPM at 24 fps: one beat is exactly 15 frames, so every cut lands on the grid.
export const FPS = 24;
export const BPM = 96;
export const FPB = 15;            // frames per beat
export const W = 1920;
export const H = 1080;

// [id, length in beats] - one continuous night, each place visible from the one before
const SHOTS = [
  ['overlook', 10],   // the whole city; far off, the great lock and the lattice
  ['rumor', 6],       // every screen turns red, from the horizon to us
  ['eyes', 3],
  ['title', 3],
  ['dive', 8],        // leap: down past the WANTED screen, into the chasm
  ['falls', 12],      // the Data Falls
  ['leviathan', 13],  // up through the clouds: a whale of light carries us there
  ['arrive', 4],      // the RSA-896 monolith
  ['swarm', 11],      // subagents
  ['impact', 3],
  ['split', 6],       // p and q - and through the gap, the big one
  ['colossus', 6],
  ['tink', 5],
  ['rewind', 7],      // /rewind, then everyone at once
  ['standing', 4],
  ['lattice', 7],     // the new lock
  ['thinking', 11],   // extended thinking finds a hairline
  ['sealed', 5],      // the thing not named
  ['beacon', 6],      // go post-quantum
  ['fork', 4],        // three alarms, three agents
  ['rockets', 7],
  ['impostor', 7],
  ['vault', 6],
  ['merge', 4],       // results come home
  ['finale', 12],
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
