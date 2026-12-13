// s12c_dance · bars 30–32 (72.0–76.8 s). The dance goes on; Opus tries Haiku's spin, ends dizzy;
// the three come together in a group hug while the camera pulls out to a sunset wide.
import { B, EV, BEAT } from '../core/timeline.js';
import { walkPhase } from '../characters/clawd.js';
import { track, prog, wobble, hop, noise1, autoBlink, outCubic, outQuad, outBack, inOutBack, lerp3 } from '../core/ease.js';

const TAU = Math.PI * 2;
const T0 = B(30, 0);            // 72.0  the dance goes on
const WIND = B(30, 1);          // 72.6  Opus winds up (anticipation)
const SPIN = EV.spinOpus;       // 73.2  the heavy spin (1.5 turns)
const DIZZY = EV.dizzy;         // 74.4  wobbling, dizzy
const TURN = DIZZY + 0.8;       // 75.2  Opus has staggered back round to face the camera
const APPROACH = EV.hug - 0.6;  // 75.0  Sonnet walks in
const HOP0 = EV.hug - 0.4;      // 75.2  Haiku hops in
const HUG = EV.hug;             // 75.6  the group hug
const HOP1 = HUG + 0.3;         // 75.9  Haiku lands in the middle
const T1 = B(32, 0);            // 76.8  end of shot

const OPUS = [-0.35, 0, 2.2];
const SONNET = { from: [0.95, 0, 2.35], to: [0.7, 0, 2.3] };
const HAIKU = { from: [0.3, 0, 2.95], to: [0.26, 0, 2.8] };

// ---- dance helpers (step-touch: one step per beat; every sway is 0 on the beats WIND, SPIN, ...) ----
const dancing = (t) => t < WIND;
const sway = (t) => Math.sin((TAU * (t - T0)) / (2 * BEAT));          // -1..1, a step per beat
const alt = (t) => 0.5 + 0.5 * Math.sin((TAU * (t - T0)) / (2 * BEAT)); // 0..1, arms alternate per beat
const alt2 = (t) => 0.5 + 0.5 * Math.sin((TAU * (t - T0)) / BEAT);      // 0..1, Haiku's quicker alternation
const bob = (t) => (dancing(t) ? Math.abs(Math.sin((Math.PI * (t - T0)) / BEAT)) : 0); // 8th-note bob
const happy = (t, seed) => (autoBlink(t, seed) > 0.5 ? 'closed' : 'happy');       // happy eyes still blink

// ---- Opus ----
const yawOpus = track([
  [T0, 0], [WIND, 0],
  [SPIN, -0.35, 'inOutSine'],                       // anticipation: rotY back a little
  [DIZZY, -0.35 + 3 * Math.PI, (k) => inOutBack(k, 0.8)], // 1.5 turns, slow and heavy, slight overshoot
  [TURN, TAU, outCubic],                           // staggers back round to the camera
  [T1 + 10, TAU],
]);
const upOpus = track([
  [WIND, 0.7], [SPIN, 0.9, 'inOutSine'], [SPIN + 0.4, 1.1, 'outBack'],
  [DIZZY + 0.2, 0.55, 'outCubic'], [HUG - 0.2, 0.5], [HUG + 0.5, 0.35, 'inOutSine'],
]);
const fwdOpus = track([
  [WIND, 0], [SPIN, -0.6, 'inOutSine'], [SPIN + 0.4, 0, 'outCubic'],
  [HUG - 0.2, 0.2], [HUG + 0.5, 1.5, (k) => outBack(k, 1.2)],
]);
const squashOpus = track([
  [WIND, 0], [SPIN, 0.15, 'inOutSine'], [SPIN + 0.3, -0.1, 'outQuad'], [SPIN + 0.9, 0, 'inOutSine'],
  [DIZZY + 0.12, 0.14, 'outQuad'], [DIZZY + 0.7, 0, 'inOutSine'],
  [HUG + 0.15, 0.1, 'outQuad'], [HUG + 1.2, 0.1, 'inOutSine'],
]);
const leanOpus = track([
  [WIND, 0], [SPIN, -0.12, 'inOutSine'], [SPIN + 0.4, 0, 'outCubic'], [HUG - 0.2, 0], [HUG + 0.5, 0.13, 'inOutSine'],
]);
const eyesOpus = (t) => {
  if (t < WIND) return happy(t, 1);
  if (t < SPIN) return 'focus';
  if (t < DIZZY) return 'wide';
  if (t < HUG) return 'dizzy';
  return 'closed';
};

// ---- Sonnet ----
const hideR = track([
  [SPIN, 0.75], [SPIN + 0.5, 1.25, 'outBack'], [DIZZY + 0.5, 1.25], [HUG - 0.2, 0.25, 'inOutSine'], [HUG + 0.6, 0.2],
]);
const hideRF = track([
  [SPIN, 0], [SPIN + 0.5, 1.0], [DIZZY + 0.5, 1.0], [HUG - 0.2, 0.2], [HUG + 0.5, 1.5, 'outBack'],
]);
const lupSon = track([[APPROACH, 0.75], [HUG - 0.2, 0.35], [HUG + 0.6, 0.3]]);
const lfwdSon = track([[APPROACH, 0], [HUG, 1.5, (k) => outBack(k, 1.2)]]);
const squashSon = track([[APPROACH, 0], [HUG, 0.1, 'outQuad'], [HUG + 0.5, 0.1, 'inOutSine']]);

// ---- Haiku ----
const upHaiku = track([
  [HOP0, 0.75], [HOP0 + 0.25, 1.25, 'outBack'], [HUG - 0.1, 0.9], [HUG + 0.4, 0.25, 'inOutSine'],
]);
const fwdHaiku = track([[HUG - 0.1, 0], [HUG + 0.4, 1.4, (k) => outBack(k, 1.2)]]);
const squashHaiku = track([
  [HOP0 - 0.15, 0], [HOP0, 0.15, 'inOutSine'], [HOP0 + 0.2, -0.15, 'outQuad'],
  [HOP1, 0.25, 'outQuad'], [HOP1 + 0.45, 0.1, 'inOutSine'],
]);

// ---- petals and confetti: one item per burst, emitted every frame while alive ----
const PETALS = [{ t0: T0 - 2.0, seed: 11 }, { t0: T0 - 0.6, seed: 12 }, { t0: T0 + 1.0, seed: 13 }, { t0: B(31, 0), seed: 14 }];
const CONFETTI = [
  { t0: T0, n: 22, pos: [-0.35, 1.4, 2.2], dir: [0, 1.4, 0], sp: 1.4, seed: 21 },
  { t0: SPIN, n: 26, pos: [0.3, 1.5, 2.3], dir: [0, 1.4, 0], sp: 1.4, seed: 22 },
  { t0: DIZZY, n: 26, pos: [-0.35, 1.6, 2.2], dir: [0, 1.3, 0], sp: 1.4, seed: 23 },
  { t0: HUG, n: 90, pos: [0.15, 1.2, 2.5], dir: [0, 0.8, 0], sp: 2.2, seed: 24 },
  { t0: HUG + 1.2, n: 40, pos: [0.1, 2.2, 2.6], dir: [0.1, 0.3, 0], sp: 2.4, seed: 25 },
];

// ---- camera ----
const camPos = track([[T0, [1.35, 1.0, 5.95]], [TURN, [1.25, 1.03, 5.6]], [T1, [0.6, 1.05, 5.6], 'inOutSine']]);
const camTgt = track([[T0, [-0.05, 0.7, 2.35]], [TURN, [-0.05, 0.7, 2.35]], [T1, [-0.05, 0.75, -1.2], 'inOutSine']]);
const camFov = track([[T0, 28], [TURN, 28], [T1, 32, 'inOutSine']]);
const camFocus = track([[T0, 3.9], [TURN, 3.9], [T1, 3.3, 'inOutSine']]);

export default {
  id: 's12c_dance',
  update(ctx) {
    const { t, cast, emote, burst, cam, post } = ctx;
    const { opus, sonnet, haiku } = cast;
    const dance = dancing(t);
    const laughing = t >= SPIN && t < HUG;

    // Opus: dance -> wind-up -> 1.5-turn spin -> dizzy stagger -> hug
    const k = prog(t, DIZZY, TURN);
    const dz = t >= DIZZY ? 0.3 * wobble(t, DIZZY, 1.5, 2.2) : 0;
    const yaw = yawOpus(t) + 0.3 * wobble(t, DIZZY, 1.4, 2.5) * (1 - k);
    const tilt = t >= SPIN && t < DIZZY ? 0.2 * Math.sin(Math.PI * prog(t, SPIN, DIZZY))
      : t >= DIZZY ? 0.22 * wobble(t, DIZZY, 1.2, 2.2) * (1 - prog(t, TURN, HUG)) : 0;
    opus.pose({
      pos: [OPUS[0] + (dance ? 0.18 * sway(t) : 0), 0, OPUS[2] - 0.1 * Math.sin(Math.PI * k)],
      rotY: yaw,
      hop: 0.02 * bob(t),
      squash: squashOpus(t),
      lean: leanOpus(t),
      tilt,
      armL: { up: (dance ? 0.25 + 0.9 * (1 - alt(t)) : upOpus(t)) + dz, fwd: dance ? 0 : fwdOpus(t) },
      armR: { up: (dance ? 0.25 + 0.9 * alt(t) : upOpus(t)) + dz, fwd: dance ? 0 : fwdOpus(t) },
      legs: { phase: 0.5 * k, amount: 0.6 * Math.sin(Math.PI * k) },
      eyes: eyesOpus(t),
      blink: autoBlink(t, 1),
      blush: t >= HUG ? 1 : 0,
    });

    // Sonnet: springy dance (opposite sway), laughs and hides its face, walks in for the hug
    const walk = outCubic(prog(t, APPROACH, HUG));
    const sBob = dance ? 0.05 * bob(t) : laughing && t < APPROACH ? 0.04 * Math.abs(Math.sin((Math.PI * (t - SPIN)) / BEAT)) : 0;
    const sx = SONNET.from[0] + (SONNET.to[0] - SONNET.from[0]) * walk + (dance ? -0.18 * sway(t) : 0);
    const sz = SONNET.from[2] + (SONNET.to[2] - SONNET.from[2]) * walk;
    const flap = 0.75 + 0.25 * Math.sin(TAU * 2.5 * (t - SPIN));
    sonnet.pose({
      pos: [sx, 0, sz],
      rotY: laughing ? 0.08 * Math.sin(TAU * 1.5 * (t - SPIN)) : 0,
      hop: sBob,
      squash: t >= APPROACH ? squashSon(t) + 0.08 * wobble(t, HUG, 2.5, 4) : 0,
      legs: { phase: walkPhase(0.29 * walk, 1.0), amount: t >= APPROACH && t < HUG ? 1 : 0 },
      armR: { up: t < SPIN ? 0.3 + 0.9 * (1 - alt(t)) : hideR(t), fwd: t < SPIN ? 0 : hideRF(t) },
      armL: {
        up: t < SPIN ? 0.3 + 0.9 * alt(t) : t < APPROACH ? flap : lupSon(t),
        fwd: t < APPROACH ? 0 : lfwdSon(t),
      },
      eyes: t < HUG ? 'happy' : 'closed',
      blink: 0,
      blush: t >= SPIN ? 1 : 0,
      mouth: t >= HUG ? 'smile' : laughing ? 'open' : 'none',
      shiver: laughing ? 0.6 : 0,
    });

    // Haiku: quick dance bursts, giggles, then hops into the middle of the hug
    const hk = prog(t, HOP0, HOP1);
    const hPos = t < HOP0 ? [HAIKU.from[0] + (dance ? 0.18 * sway(t) : 0), 0, HAIKU.from[2]]
      : lerp3(HAIKU.from, HAIKU.to, outCubic(hk));
    const hArm = t < SPIN ? 0.3 + 0.9 * alt2(t) : t < HOP0 ? 0.75 + 0.25 * Math.sin(TAU * 2.5 * (t - SPIN)) : upHaiku(t);
    const hArmL = t < SPIN ? 0.3 + 0.9 * (1 - alt2(t)) : t < HOP0 ? 0.75 - 0.25 * Math.sin(TAU * 2.5 * (t - SPIN)) : upHaiku(t);
    haiku.pose({
      pos: hPos,
      rotY: laughing ? 0.14 * Math.sin(TAU * 2 * (t - SPIN)) : 0,
      hop: (dance ? 0.05 * bob(t) : 0) + hop(t, HOP0, HOP1, 0.18),
      squash: t >= HOP0 - 0.15 ? squashHaiku(t) + 0.05 * wobble(t, HOP1, 2.5, 4) : 0,
      armR: { up: hArm, fwd: t < HUG - 0.1 ? 0 : fwdHaiku(t) },
      armL: { up: hArmL, fwd: t < HUG - 0.1 ? 0 : fwdHaiku(t) },
      eyes: t < HUG ? 'happy' : 'closed',
      blink: 0,
      blush: t >= HUG ? 1 : 0,
      mouth: t >= HUG ? 'smile' : laughing ? 'open' : 'none',
      shiver: t >= SPIN && t < HUG + 0.2 ? 0.6 : 0,
    });

    // FX: dizzy stars over Opus, a sparkle and hearts at the hug, petals and confetti in the air
    const oh = opus.anchor('head');
    emote('dizzy', DIZZY, 1.2, [oh[0], oh[1] + 0.14, oh[2]], 1.4, 0);
    emote('sparkle', HUG, 0.9, haiku.anchor('head'), 1.0, 3);
    emote('hearts3', HUG, 1.6, [0.2, 1.25, 3.0], 0.6, 5);
    for (const p of PETALS) {
      if (t >= p.t0 && t < p.t0 + 6.0) {
        burst({ type: 'petals', t0: p.t0, pos: [0.2, 0.3, 2.2], count: 40, seed: p.seed, dir: [0.12, 0, 0.04], spread: 1.6, scale: 1.2 });
      }
    }
    for (const c of CONFETTI) {
      if (t >= c.t0 && t < c.t0 + 3.0) {
        burst({ type: 'confetti', t0: c.t0, pos: c.pos, count: c.n, seed: c.seed, dir: c.dir, spread: c.sp, scale: 1.8 });
      }
    }

    // Camera: close two-shot on Opus, slow push, then an eased pull-out to the sunset wide
    const hh = 1 - prog(t, TURN, T1); // handheld drift fades out as the wide takes over
    const p = camPos(t);
    cam({
      pos: [p[0] + 0.012 * hh * noise1(t * 0.9, 31), p[1] + 0.009 * hh * noise1(t * 0.7, 32), p[2] + 0.006 * hh * noise1(t * 0.6, 33)],
      target: camTgt(t),
      fov: camFov(t),
      roll: 0.004 * hh * noise1(t * 0.5, 34),
      focus: camFocus(t),
    });
    post.grade.warmth = 0.08;
  },
};
