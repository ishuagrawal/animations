// THE cue sheet: every event time in the film, shared by picture (src/shots) and sound (src/audio).
// Shots never contain literal absolute times; re-pacing is a one-file change. Seconds.
const seq = (start, list) => { const o = {}; let t = start; for (const [name, dur] of list) { o[name] = t; t += dur; } o._end = t; return o; };

// ---------- shot boundaries ----------
export const S = seq(0, [
  // ACT 0 · the desk
  ['deskA', 5.2],        // closed book under the lamp, slow push-in
  ['deskOpen', 4.6],     // the book opens itself to the illustrated spread
  ['deskNib', 4.2],      // rack to the pen: a drop swells at the nib
  ['deskFall', 3.6],     // it lets go, falls, hits the page, blooms; we push into the blot
  // ACT 1 · the dive
  ['fibres', 2.6],       // inside the paper: ink racing along the fibres
  ['descent', 6.0],      // out through the paper sky; the town stands up below as we come down
  // ACT 2 · the town
  ['townWide', 6.4],     // Lantern Square, golden hour: Clawd paints lanterns
  ['townClose', 4.4],    // close on the brush, the pot of vermilion
  ['drip', 4.0],         // one black drip on the cobbles; he looks up
  ['skyStain', 4.6],     // the stain spreads on the paper sky; a great drop gathers
  ['skyFall', 3.4],      // it falls
  // ACT 3 · the spread and the chase
  ['flood', 4.4],        // ink runs out across the square; colour drains; the folk scatter
  ['run', 4.8],          // Lantern Street, side-on: Clawd runs, the flood behind him
  ['page', 4.4],         // dead end; the mural swings shut across the street like a page
  ['stairs', 5.4],       // it soaks through; a poster folds itself into stairs; up he goes
  ['terrace', 3.6],      // along the terrace as the ink rises; into the tower
  ['tower', 5.2],        // the bell deck: spin, card, dart
  ['glide', 6.0],        // over the drowned town at dusk, down toward the stage
  // ACT 4 · the battle
  ['land', 3.6],         // the dart lands on the stage and unfolds into Clawd
  ['rise', 7.4],         // ink pours onto the boards, gathers, rises: the dragon. Backdrop → blank scroll
  ['ready', 3.6],        // the festival brush, the pots of colour
  ['clash1', 5.2],       // lunge, paper-flip dodge, vermilion slash
  ['clash2', 5.0],       // ink torrent against a gold arc
  ['clash3', 6.2],       // the cobalt wave; a jade ramp; the strike
  ['turn', 7.0],         // the dragon drinks the colours; Clawd is thrown, stained, the brush soaked
  ['last', 6.4],         // it rears into the sky; only the vermilion is left; he steps in
  ['leap', 4.6],         // up, flat as a stamp —
  ['seal', 3.4],         // the seal
  // ACT 5 · after
  ['dry', 7.0],          // it dries from the seal outward: a painting on the sky; the ink sets and recedes
  ['night', 6.0],        // colour back, night, lanterns relight; the folk return
  ['lantern', 6.4],      // Clawd, red feet, hangs the last lantern
  ['riseOut', 6.6],      // up through the paper sky and out of the page
  ['deskEnd', 7.0],      // the desk; the page as it is now. Hold.
]);
export const DURATION = S._end;

// ---------- events inside shots ----------
export const C = {
  // desk
  open0: S.deskOpen + 0.3, open1: S.deskOpen + 4.0,
  swell0: S.deskNib + 0.6, release: S.deskFall + 0.5, impact: S.deskFall + 1.75, pushIn: S.deskFall + 2.0,
  // dive
  veil0: S.descent + 0.2, popWave0: S.descent + 1.4, popWave1: S.descent + 5.2,
  // town
  line1: S.townWide + 1.6, line1End: S.townWide + 6.0,
  dab: S.townClose + 1.2,
  drip: S.drip + 1.0, lookUp: S.drip + 2.4,
  stain0: S.skyStain - 14.0, stainBig: S.skyStain + 0.4, gather: S.skyStain + 2.4, letGo: S.skyFall + 0.5, splash: S.skyFall + 2.3,
  // chase
  pageSwing: S.page + 1.5, pageSlam: S.page + 2.15, soak0: S.page + 2.6,
  unfold: S.stairs + 0.9, stairsUp: S.stairs + 2.5, climb0: S.stairs + 2.7, climb1: S.stairs + 4.8,
  spin: S.tower + 1.1, card: S.tower + 1.75, fold: S.tower + 2.2, dart: S.tower + 2.85, launch: S.tower + 3.3,
  // battle
  touchdown: S.land + 1.3, unfoldBack: S.land + 1.7,
  pour: S.rise + 0.4, emerge: S.rise + 2.2, flats: S.rise + 2.6, scroll: S.rise + 3.2, roar: S.rise + 4.8, banner: S.rise + 4.6, bannerDur: 2.7,
  grab: S.ready + 0.9, dip: S.ready + 2.0, hudIn: S.ready + 2.4,
  lunge1: S.clash1 + 0.9, dodge: S.clash1 + 1.3, slash: S.clash1 + 2.7, slashHit: S.clash1 + 3.05,
  spit: S.clash2 + 0.9, shield: S.clash2 + 0.7, shieldHit: S.clash2 + 1.6, shieldBreak: S.clash2 + 3.6,
  wave: S.clash3 + 0.6, waveHit: S.clash3 + 2.0, ramp: S.clash3 + 3.0, strike: S.clash3 + 5.0,
  drink: S.turn + 0.8, whip: S.turn + 3.4, thrown: S.turn + 3.5, crash: S.turn + 4.5,
  rear: S.last + 0.4, look: S.last + 3.2, stepIn: S.last + 4.6,
  jump: S.leap + 0.7, flat: S.leap + 3.2,
  stamp: S.seal + 0.25,
  // after
  setDone: S.dry + 3.2, recede0: S.dry + 3.4, recede1: S.night + 4.2, relight0: S.night + 1.2,
  hang: S.lantern + 3.0, lit: S.lantern + 3.6,
  outOfPage: S.riseOut + 4.2,
  fadeOut: S.deskEnd + 5.4,
};

// ---------- pacing: story time (everything above) → screen time ----------
// Shots are animated in story time. PACE gives each shot its screen seconds; SPANS pin the screen time of a
// stretch inside one shot (so a mechanism or a held beat keeps the tempo it needs while the rest runs faster).
const PACE = {
  deskA: 2.4, deskOpen: 2.6, deskNib: 2.2, deskFall: 2.6, fibres: 1.3, descent: 3.4,
  townWide: 3.4, townClose: 1.8, drip: 2.2, skyStain: 2.4, skyFall: 2.2,
  flood: 2.6, run: 2.8, page: 2.8, stairs: 3.4, terrace: 1.6, tower: 3.2, glide: 3.2,
  land: 2.0, rise: 4.4, ready: 1.8, clash1: 3.2, clash2: 3.0, clash3: 4.0, turn: 4.2, last: 4.4, leap: 2.8, seal: 2.4,
  dry: 3.8, night: 3.2, lantern: 4.0, riseOut: 3.4, deskEnd: 5.0,
};
const SPANS = [
  [C.release, C.impact, 0.9],             // the drop falls in slow motion
  [C.unfold, C.stairsUp, 1.2],            // the poster folds itself into stairs
  [C.card, C.launch, 1.2],                // card → dart
  [S.last, S.last + 2.0, 1.2],            // the dragon leaves for the sky
];
const names = Object.keys(S).filter(k => k !== '_end');
const ST = [0], OT = [0];                 // matching breakpoints: story seconds, screen seconds
names.forEach((n, i) => {
  const a = S[n], b = i + 1 < names.length ? S[names[i + 1]] : S._end, spans = SPANS.filter(s => s[0] >= a - 1e-6 && s[1] <= b + 1e-6).sort((p, q) => p[0] - q[0]);
  const pinned = spans.reduce((s, x) => s + x[2], 0), free = (b - a) - spans.reduce((s, x) => s + (x[1] - x[0]), 0), rate = (PACE[n] - pinned) / Math.max(1e-6, free);
  let t = a; const push = (to, out) => { if (to - t > 1e-6) { ST.push(to); OT.push(OT[OT.length - 1] + out); t = to; } };
  for (const [sa, sb, d] of spans) { push(sa, (sa - t) * rate); push(sb, d); }
  push(b, (b - t) * rate);
});
const seek = (X, Y, x) => { if (x <= X[0]) return Y[0]; const n = X.length - 1; if (x >= X[n]) return Y[n] + (x - X[n]); let i = 1; while (X[i] < x) i++; return Y[i - 1] + (x - X[i - 1]) / (X[i] - X[i - 1]) * (Y[i] - Y[i - 1]); };
export const warp = t => seek(OT, ST, t);      // screen → story
export const unwarp = s => seek(ST, OT, s);    // story → screen
export const OUT_DURATION = OT[OT.length - 1];
// cue sheet in screen time (for the review script)
export const CUES_OUT = Object.fromEntries(Object.entries(C).filter(([k]) => k !== 'bannerDur').map(([k, v]) => [k, +unwarp(v).toFixed(3)]));
