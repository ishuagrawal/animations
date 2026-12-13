// One clock for picture and score. 100 BPM → a bar is 2.4 s; every cut lands on a bar line.
export const BPM = 100;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const FPS = 30;

const bars = [
  ['dawn', 2],
  ['wake', 3],
  ['breakfast', 3],
  ['commute', 4],
  ['hq', 2],
  ['work', 5],
  ['lab', 10],
  ['home', 2],
  ['balcony', 7],
];
export const SCENES = [];
let at = 0;
for (const [name, n] of bars) {
  SCENES.push({ name, start: at * BAR, end: (at + n) * BAR, bar: at, bars: n });
  at += n;
}
export const DUR = at * BAR;
export const S = Object.fromEntries(SCENES.map((s) => [s.name, s]));
export function sceneAt(t) {
  for (const s of SCENES) if (t < s.end) return s;
  return SCENES[SCENES.length - 1];
}
