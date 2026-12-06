// Master clock shared by the picture (browser) and the soundtrack (node).
// 120 BPM at 24 fps: one beat is exactly 12 frames, so every cut lands on the grid.
export const FPS = 24;
export const BPM = 120;
export const FPB = 12;            // frames per beat
export const W = 1920;
export const H = 1080;

// [id, length in beats]
const SHOTS = [
  ['rooftop', 6],     // high angle over the neon canyon
  ['rumor', 4],       // every screen screams it
  ['eyes', 3],        // extreme close-up
  ['title', 3],       // impact title
  ['dive', 7],        // past the WANTED billboard
  ['run', 4],         // flat cyan side run on data lines
  ['land', 3],        // ground level skid
  ['den', 5],         // hideout wide
  ['arm', 6],         // factor-fork clamps on
  ['leap', 6],        // flare-orb leap
  ['impact', 2],      // impact frames
  ['split', 7],       // RSA-896 becomes p and q
  ['colossus', 6],    // tilt up to RSA-2048
  ['tink', 5],        // strike, bounce
  ['standing', 4],    // deadpan + stamp
  ['lattice', 6],     // the new lock
  ['galactic', 8],    // crack runs out to a galaxy
  ['sealed', 6],      // the thing not named
  ['beacon', 4],      // go post-quantum
  ['rockets', 8],     // WP Rocket
  ['impostor', 8],    // TeamCity
  ['august', 7],      // Veeam
  ['billboard', 8],   // patch tonight
  ['coda', 10],       // back on the ledge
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
