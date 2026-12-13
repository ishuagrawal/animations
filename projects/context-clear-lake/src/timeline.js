// THE cue sheet: every event time in the film, shared by picture (src/shots.js) and sound
// (src/audio/score.js). 120 BPM, one bar = 2 s = 48 frames; the reference cuts on bars.
import { BEAT, BAR } from './core.js';

export const MUSIC = 1.0;                                   // bar 1, beat 1
export const bar = n => MUSIC + (n - 1) * BAR;              // start of bar n (1-based)
export const beat = (n, b = 1) => bar(n) + (b - 1) * BEAT;  // beat b of bar n

const C = {};
// 1 · Default: the bare world, the cursor, Claude waiting
C.s1 = 0;
C.fadeInEnd = 1.8;
// 2 · Hello
C.s2a = bar(3);                 // 5.0  medium: the lake wakes
C.wake = C.s2a + 0.5;           // warm light spreads under the surface
C.appear = C.s2a + 1.0;         // the human is where Claude's reflection was
C.startle = C.s2a + 1.5;
C.waveC = C.s2a + 2.1;          // Claude's small wave
C.waveH = C.s2a + 2.9;          // the human waves back
C.kneel = C.s2a + 3.9;          // the human kneels to the water, Claude leans
C.s2b = bar(6);                 // 11.0  close: two hands and the waterline
C.touch = C.s2b + 1.0;          // first touch: one gold ring
// 3 · The world fills
C.s3a = bar(7);                 // 13.0  wide: gold floods up, the first sunrise
C.sunUp = C.s3a + 0.3;
C.s3b = bar(9);                 // 17.0  summer
C.hop1 = C.s3b + 0.9; C.hop2 = C.s3b + 1.5;
C.s3c = beat(10, 3);            // 20.0  sunset
// 4 · Full context
C.s4 = bar(12);                 // 23.0  night with everything
// 5 · /clear
C.s5a = bar(15);                // 29.0  Claude looks down
C.cursorBack = C.s5a + 0.35;
C.lookDown = C.s5a + 0.9;
C.s5b = bar(16);                // 31.0  POV into the water
C.keys = [0.9, 1.28, 1.58, 1.83, 2.14, 2.42].map(d => C.s5b + d);   // "/clear", one key each
C.enter = C.s5b + 4.5;          // the pause, then enter
C.textGone = C.enter + 0.5;
// 6 · The tide goes out
C.s6a = bar(19);                // 37.0  wide: aurora, crimson, green
C.drainNight = C.s6a + 0.3;     // aurora + stars + meteors
C.drainCrimson = C.s6a + 1.5;   // clouds
C.drainGreen = C.s6a + 2.6;     // hills, leaves, grass
C.s6b = beat(21, 3);            // 42.0  close: the gold leaves its eyes
C.drainGold = C.s6b + 0.3;
C.blink = C.s6b + 2.1;
// 7 · After
C.s7 = bar(23);                 // 45.0  one long held shot
C.lookAround = C.s7 + 0.8;
C.notice = C.s7 + 2.4;
C.waveAgain = C.s7 + 3.1;       // the same small wave
C.waveBack = C.s7 + 6.3;        // ...a long beat later, while we are still close
C.craneUp = C.s7 + 8.6;         // only then does the camera leave
C.fadeOut = C.s7 + 10.8;
C.end = C.s7 + 13.5;            // 58.5
export { C };
