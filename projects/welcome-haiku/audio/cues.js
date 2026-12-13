// audio/cues.js — every row of the SFX cue table in docs/AUDIO.md. Times come from EV / B() / BEAT.
// Each cue: { t (s), sfx (recipe name in sfx.js), vel, pan (−1..1), opts }.
import { B, EV, BEAT } from '../src/core/timeline.js';

export const CUES = [];
const add = (t, sfx, vel = 0.8, pan = 0, opts = {}) => CUES.push({ t, sfx, vel, pan, opts });

// stage placement for the three Clawds (rough, only used for voice/tag panning)
const OPUS = -0.2, SONNET = 0.2, HAIKU = 0;

// ambience bed: surf, breeze, dance dip, night stinger (see sfx.js ambience())
add(0, 'ambience', 1, 0, { dur: 102.8 });

// s01 — dawn
add(3.2, 'gull', 0.5, -0.35);
add(6.9, 'gull', 0.45, 0.35);
add(8.4, 'twinkle', 0.6, 0.1);

// s02 — Opus steps out, places the gift
add(EV.doorOpen, 'doorCreak', 0.7, -0.2);
for (let k = 0; k < 6; k++) add(B(4, 2) + k * 0.3, 'stepHeavy', 0.6, k % 2 ? 0.15 : -0.15);
add(EV.giftPlace, 'shellClink', 0.7, 0.25);
add(EV.giftPlace, 'sparkle', 0.5, 0.25);

// s03 — name cards and sand writing
add(EV.tagOpus, 'tagChime', 0.6, OPUS, { who: 'opus' });
add(EV.writeStart, 'sandScribble', 0.7, 0, { dur: EV.writeEnd - EV.writeStart });
add(EV.tagSonnet, 'tagChime', 0.6, SONNET, { who: 'sonnet' });
add(EV.heartDraw, 'sparkle', 0.6, 0);
add(EV.heartDraw, 'bloop', 0.7, 0);
add(EV.tagHaiku, 'tagChime', 0.6, HAIKU, { who: 'haiku' });

// s04 — tap and wiggle
add(EV.tap, 'tapTap', 0.7, 0);
add(EV.eggWiggle, 'eggWobble', 0.7, 0);
add(EV.lookEachOther, 'voice', 0.8, OPUS, { who: 'opus', kind: 'gasp' });
add(EV.lookEachOther + 0.1, 'voice', 0.8, SONNET, { who: 'sonnet', kind: 'gasp' });
add(EV.excited, 'voice', 0.8, SONNET, { who: 'sonnet', kind: 'giggle' });
add(EV.excited, 'voice', 0.7, OPUS, { who: 'opus', kind: 'hmm', happy: true });

// s05 — hatch
add(EV.crack1, 'crack', 0.6, 0);
add(EV.crack2, 'crack', 0.8, 0);
add(EV.crack3, 'crack', 1.0, 0);
for (let k = 0; k < 4; k++) add(EV.legsOut + k * 0.06, 'pip', 0.6, [-0.6, -0.2, 0.2, 0.6][k]);
EV.toddle.forEach((t, i) => add(t, 'scuttle', 0.6, i % 2 ? 0.3 : -0.3));
add(EV.pop, 'eggPop', 1.0, 0);
add(EV.pop, 'sparkle', 0.7, 0);
add(EV.hatLand, 'hatClink', 0.7, 0);
add(EV.firstBlink + 0.3, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'question' });

// s06 — Haiku's POV
add(EV.aww, 'voice', 0.8, OPUS, { who: 'opus', kind: 'aww' });
add(EV.aww + 0.15, 'voice', 0.8, SONNET, { who: 'sonnet', kind: 'aww' });

// s07 — hide, peek, come out
add(EV.hide, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'gasp' });
add(EV.hide, 'shellClack', 0.7, 0);
add(EV.offer, 'voice', 0.8, OPUS, { who: 'opus', kind: 'hmm' });
add(EV.peek, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'question' });
add(EV.comeOut, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'giggle' });
add(EV.comeOut, 'sparkle', 0.5, 0);

// s08 — too small, copies a beat late, topples
add(EV.liftString, 'ropeCreak', 0.7, 0);
add(EV.liftString, 'flagFlutter', 0.6, 0.3);
add(EV.haikuCopy, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'strain' });
add(EV.haikuTopple, 'boing', 0.8, 0);
add(EV.haikuTopple, 'softThud', 0.7, 0);
add(EV.haikuTopple, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'oof' });

// s09 — gust
add(EV.gust, 'gust', 0.9, 0);
for (let k = 0; k < 6; k++) {
  const jitter = [0.00, 0.05, -0.03, 0.07, 0.02, -0.05][k];
  add(EV.flagsOff + k * 0.16 + jitter, 'flagFlutter', 0.6, [-0.8, 0.5, -0.3, 0.8, -0.5, 0.2][k]);
}
add(EV.droop, 'voice', 0.8, SONNET, { who: 'sonnet', kind: 'aww' });
add(EV.droop, 'voice', 0.8, OPUS, { who: 'opus', kind: 'aww' });

// s10 — super speed zoom, flags snap back
add(EV.determined, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'hmm', mul: 1.2 });
add(EV.determined, 'tick', 0.6, 0);
add(EV.zipStart, 'zipLaunch', 0.7, 0);
EV.flagAttach.forEach((t, i) => {
  const pan = i % 2 ? 0.6 : -0.6;
  add(t - 0.2, 'zip', 0.7, pan);   // whoosh ends on the snap
  add(t, 'thwip', 0.6, pan);       // flag snap
});

// s11 — skid, ta-da, silent beat, cheer
add(EV.skid, 'skid', 0.7, 0);
add(EV.skid, 'dustPuff', 0.5, 0);
add(EV.tada, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'tada' });
add(EV.cheer, 'voice', 0.8, OPUS, { who: 'opus', kind: 'yay' });
add(EV.cheer, 'voice', 0.8, SONNET, { who: 'sonnet', kind: 'yay' });
add(EV.cheer, 'popper', 0.9, 0);
add(EV.cheer, 'confetti', 0.6, 0);
add(EV.scoop, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'wheee' });

// s12 — sunset dance
add(EV.danceStart, 'popper', 0.7, -0.6);
add(EV.danceStart, 'popper', 0.7, 0.6);
for (let t = B(26, 0); t <= B(31, 2) + 1e-6; t += BEAT) add(t, 'danceTap', 0.3, Math.round(t / BEAT) % 2 ? 0.2 : -0.2);
add(EV.spinHaiku, 'spinWhoosh', 0.7, HAIKU, { size: 'small' });
add(EV.spinOpus, 'spinWhoosh', 0.8, OPUS, { size: 'big' });
add(EV.dizzy, 'woozyBoing', 0.8, 0);
add(EV.dizzy, 'voice', 0.8, OPUS, { who: 'opus', kind: 'woah' });
add(EV.hug, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'giggle' });
add(EV.hug, 'voice', 0.7, SONNET, { who: 'sonnet', kind: 'aww' });
add(EV.hug, 'voice', 0.7, OPUS, { who: 'opus', kind: 'aww', len: 1.0 });
add(EV.hug, 'squish', 0.7, 0);

// s13 — photo: timer, hop, flash
add(EV.tripodPress, 'click', 0.6, 0);
EV.timerBeeps.forEach((t, i) => add(t, 'beep', i >= 6 ? 0.7 : 0.55, 0, { quick: i >= 6 }));
add(B(34, 1.5), 'flashCharge', 0.8, 0);
add(EV.haikuHop, 'boing', 0.55, 0, { small: true });
add(EV.haikuHop, 'voice', 0.8, HAIKU, { who: 'haiku', kind: 'yay' });
add(EV.flash, 'shutter', 0.8, 0);
add(EV.flash, 'flashPop', 0.8, 0);

// s14 — polaroid
add(EV.polaroid, 'polaroidPrint', 0.7, 0);

// s15 — end card
add(EV.endcard, 'uiPop', 0.7, 0);
add(EV.endcard + 1.3, 'blinkTick', 0.5, 0);
add(EV.endcard + 2.2, 'boing', 0.45, 0, { small: true });

// s16 — night stinger
add(EV.leafLift, 'leafRustle', 0.6, 0);
add(EV.leafLift, 'breeze', 0.5, 0);
add(EV.glow, 'magicSwell', 0.6, 0);
for (let k = 0, t = EV.glow; t < EV.crackLight - 1e-6; k++, t = EV.glow + k * 1.2) {
  add(t, 'heartbeat', 0.45 + 0.15 * k, 0);   // slowly louder, stops before the crack
}
add(EV.haikuWakes, 'voice', 0.55, HAIKU, { who: 'haiku', kind: 'question', sleepy: true, soft: true });
add(EV.crackLight, 'magicCrack', 1.0, 0);
add(EV.crackLight, 'pageTurn', 0.8, 0);
add(EV.crackLight, 'shimmerBurst', 0.9, 0);
// EV.blackout: no cue; the bed and the SFX bus cut out (see sfx.js)

CUES.sort((a, b) => a.t - b.t);
