// One clock for picture and sound.
// The reference (Apple, "Wonderful tools", 2019) runs at 72 BPM: a 3.33 s bar, one idea per half bar,
// a plucked intro with no bass, a drop, a breakdown, a return, then two quiet lines of text and a logo.
// This film keeps those proportions at a little over half the length.
export const FPS = 30;
export const BPM = 72;
export const BEAT = 60 / BPM;        // 0.8333 s
export const STEP = BEAT / 4;        // sixteenth, 0.2083 s
export const HALF = BEAT * 2;        // half bar, 1.6667 s — the unit one idea lasts
export const BAR = BEAT * 4;         // 3.3333 s
export const LEAD = 1.0;             // silence over the opening card, as in the reference (1.07 s)
export const BARS = 16;
export const TAIL = 3.4;             // logo hold after the last chord
export const DUR = LEAD + BARS * BAR + TAIL;

export const H = (i) => LEAD + i * HALF;                   // start of half-bar i
export const at = (bar, beat = 0) => LEAD + bar * BAR + beat * BEAT;
export const S = (i, step = 0) => H(i) + step * STEP;      // sixteenth `step` (0–7) inside half-bar i

// Half-bar index of every scene. Picture and score both read this.
export const SC = {
  hello: 0, send: 1, spark: 2, think: 3,
  reply: 4, artifact: 5, make: 6, research: 7, voice: 8, mobile: 9,
  prompt: 10, work: 11, tasks: 12, clawd: 13, laptop: 14, hop: 15,
  chrome: 16, sheet: 17, deck: 18, tag: 19,
  api: 20, connect: 21, models: 22, team: 23, team2: 24, hero: 25, icon: 26, spokes: 27,
  line1: 28, line2: 30, logo: 32,
};
export const SECTION = { intro: [0, 4], a: [4, 16], brk: [16, 20], b: [20, 28], out: [28, 32] };
