// s04_wiggle · bars 8–10 (19.2–24.0 s) · morning
// Two-shot over Haiku's egg. Opus (left) knocks on the shell twice, the egg wobbles back, both freeze
// with wide eyes and bangs, they turn to look at each other in wonder, then burst into joy.
import * as E from '../core/ease.js';
import { B, EV } from '../core/timeline.js';

const T0 = B(8, 0);             // shot start 19.2
const T1 = B(10, 0);            // shot end 24.0
const FREEZE = EV.eggWiggle;    // 21.0  egg answers, both freeze
const LOOK = EV.lookEachOther;  // 21.6  gasps, heads turn toward each other
const EXCITE = EV.excited;      // 22.8  burst of joy
const KNOCK2 = EV.tap + 0.22;   // second knock (matches the audio's tapTap spacing)

// Feet positions. Opus reaches right (+X) to the egg, Sonnet sits to the right of the egg.
const OPUS_AT = [-1.5, 0, 0.36];
const SONNET_AT = [0.46, 0, 0.74];
const EGG_TOP = [-0.3, 0.36, 0.12];

// ---- Opus (armR is on the +X side, the egg side) ----
const oRot = E.track([[T0, 0.2], [LOOK, 0.2], [22.4, 0.6], [EXCITE, 0.6], [23.2, 0.2, 'outBack']]);
const oLean = E.track([
  [T0, 0.04], [20.2, 0.16], [EV.tap, 0.22], [FREEZE, 0.22],
  [FREEZE + 0.22, -0.04, 'outQuad'], [LOOK, 0.0], [22.4, 0.1], [EXCITE, 0.1], [23.1, 0.0, 'outBack'],
]);
const oTilt = E.track([
  [T0, -0.06], [20.2, -0.14], [FREEZE, -0.14], [FREEZE + 0.2, -0.03, 'outBack'],
  [22.4, -0.12], [EXCITE, -0.12], [23.1, 0.05, 'outBack'], [23.7, 0.0],
]);
const oCrouch = E.track([[T0, 0], [20.1, 0.1], [FREEZE, 0.1], [FREEZE + 0.1, 0]]);
const oArmR = E.track([
  [T0, [-0.2, 0.2]],
  [EV.tap - 0.26, [0.05, -0.2], 'inOutSine'],   // windup
  [EV.tap, [-0.5, 0.55], 'inQuad'],              // knock 1
  [EV.tap + 0.1, [-0.2, 0.15], 'outQuad'],
  [KNOCK2, [-0.5, 0.55], 'inQuad'],              // knock 2
  [KNOCK2 + 0.12, [-0.2, 0.15], 'outQuad'],
  [FREEZE, [0.55, 0.25], 'outBack'],             // arm pops up, startled
  [EXCITE + 0.06, [0.55, 0.25]],
  [EXCITE + 0.36, [1.35, 0.0], 'outBack'],       // cheer
]);
const oArmL = E.track([
  [T0, [-0.2, 0.2]],
  [FREEZE + 0.07, [-0.2, 0.2]],
  [FREEZE + 0.25, [0.55, 0.25], 'outBack'],
  [EXCITE + 0.06, [0.55, 0.25]],
  [EXCITE + 0.36, [1.35, 0.0], 'outBack'],
]);
const oEyes = E.steps([[T0, 'focus'], [FREEZE, 'wide'], [EXCITE, 'happy']]);
const oMouth = E.steps([[T0, 'none'], [FREEZE, 'o'], [EXCITE, 'smile']]);
const oBlush = E.steps([[T0, 0], [EXCITE, 1]]);
const oLook = E.track([
  [T0, [0.55, -0.2]], [FREEZE, [0.5, -0.1]], [LOOK, [0.6, 0.0]],
  [22.4, [1, 0.05]], [EXCITE, [1, 0.05]], [EXCITE + 0.06, [0.1, 0.3]],
]);
const oBreathe = E.track([[T0, 1], [FREEZE - 0.1, 1], [FREEZE + 0.2, 0.25], [EXCITE, 0.25], [EXCITE + 0.2, 1]]);
const oShiver = E.track([[EXCITE, 0], [EXCITE + 0.2, 0.7]]);

// ---- Sonnet ----
const sRot = E.track([[T0, -0.9], [LOOK, -0.9], [22.4, -1.25], [EXCITE, -1.25], [23.2, -0.9, 'outBack']]);
const sLean = E.track([
  [T0, 0.16], [FREEZE, 0.16], [FREEZE + 0.2, 0.0, 'outQuad'], [LOOK, 0.04],
  [22.4, 0.1], [EXCITE, 0.1], [22.9, -0.1, 'outBack'], [23.4, 0.0],
]);
const sTilt = E.track([
  [T0, 0.08], [EV.tap, 0.12], [FREEZE, 0.14], [LOOK, 0.14],
  [22.4, 0.22], [EXCITE, 0.22], [23.2, -0.05, 'outBack'], [23.7, 0.0],
]);
const sCrouch = E.track([[T0, 0], [20.3, 0.04], [FREEZE, 0.04], [FREEZE + 0.1, 0]]);
const sArmR = E.track([
  [T0, [-0.1, 0.35]], [FREEZE, [-0.1, 0.35]], [FREEZE + 0.07, [0.6, 0.3], 'outBack'],
  [EXCITE + 0.06, [0.6, 0.3]], [EXCITE + 0.4, [1.15, 0.0], 'outBack'],
]);
const sArmL = E.track([
  [T0, [-0.1, 0.35]], [FREEZE + 0.1, [-0.1, 0.35]], [FREEZE + 0.2, [0.6, 0.3], 'outBack'],
  [EXCITE + 0.06, [0.6, 0.3]], [EXCITE + 0.4, [1.15, 0.0], 'outBack'],
]);
const sEyes = E.steps([[T0, 'open'], [FREEZE, 'wide'], [EXCITE, 'happy']]);
const sMouth = E.steps([[T0, 'none'], [FREEZE, 'o'], [EXCITE, 'open']]);
const sBlush = E.steps([[T0, 0], [EXCITE, 1]]);
const sLook = E.track([
  [T0, [-0.6, -0.2]], [FREEZE, [-0.6, -0.1]], [LOOK, [-0.7, 0.0]],
  [22.4, [-1, 0.05]], [EXCITE, [-1, 0.05]], [EXCITE + 0.06, [0, 0.3]],
]);
const sBreathe = E.track([[T0, 1], [FREEZE - 0.1, 1], [FREEZE + 0.2, 0.25], [EXCITE, 0.25], [EXCITE + 0.2, 1]]);
const sShiver = E.track([[EXCITE, 0], [EXCITE + 0.15, 1]]);

// Camera: slow push-in, eased, with a tiny handheld drift.
const CAM_POS = E.track([[T0, [-0.62, 1.0, 4.5]], [T1, [-0.62, 0.95, 4.2], 'inOutSine']]);
const CAM_TGT = E.track([[T0, [-0.6, 0.6, 0.1]], [T1, [-0.58, 0.56, 0.08], 'inOutSine']]);

// Tiny springy hops: a crouch before take-off, a stretch in the air, and a landing squash that recovers.
function hopper(t, t0, period, count, height, air = 0.7) {
  let lift = 0, sq = 0;
  for (let i = 0; i < count; i++) {
    const a = t0 + i * period, b = a + period * air;
    if (t >= a - 0.08 && t < a) sq += 0.14 * E.smoothstep(a - 0.08, a, t);
    if (t >= a && t < b) {
      lift += E.hop(t, a, b, height);
      sq -= 0.12 * Math.sin((Math.PI * (t - a)) / (b - a));
    }
    if (t >= b && t < b + 0.14) sq += 0.25 * (1 - E.smoothstep(b, b + 0.14, t));
  }
  return { lift, sq };
}
const kick = (t, t0, amp) => amp * E.wobble(t, t0, 2.5, 6);
const knockSquash = (t, t0) => 0.14 * E.wobble(t, t0, 4, 9);

export default {
  id: 's04_wiggle',
  update(ctx) {
    const { t, cast, world } = ctx;
    const frozen = E.window01(t, FREEZE, EXCITE, 0.12, 0.05);
    const calm = 1 - frozen;

    // The egg answers the knocks with a rattle
    world.hEgg.wobble = 0.18 * E.wobble(t, FREEZE, 5, 4);

    // Opus: crouches to reach, knocks twice, freezes, then hops with the excitement
    const oHop = hopper(t, 22.9, 0.6, 2, 0.1, 0.6);
    const oPos = [
      OPUS_AT[0] + 0.01 * calm * E.noise1(t * 0.5, 3),
      0,
      OPUS_AT[2] + 0.012 * calm * E.noise1(t * 0.4, 4),
    ];
    const oKnock = 0.04 * E.wobble(t, EV.tap, 3, 5) + 0.04 * E.wobble(t, KNOCK2, 3, 5);
    const oR = oArmR(t), oL = oArmL(t);
    const oPose = {
      pos: oPos,
      rotY: oRot(t) + 0.025 * calm * E.noise1(t * 0.35, 9),
      lean: oLean(t) + oKnock,
      tilt: oTilt(t),
      squash: oCrouch(t) + kick(t, FREEZE, -0.22) + kick(t, LOOK, -0.12) + oHop.sq,
      hop: oHop.lift,
      armR: { up: oR[0], fwd: oR[1] },
      armL: { up: oL[0], fwd: oL[1] },
      legs: { phase: 0, amount: 0 },
      eyes: oEyes(t),
      look: oLook(t),
      mouth: oMouth(t),
      blush: oBlush(t),
      shiver: oShiver(t),
      breathe: oBreathe(t),
      blink: E.autoBlink(t, 1),
    };
    cast.opus.pose(oPose);

    // Sonnet: springy bobs, flinches on each knock, startled, then a happy bounce
    const sHopA = hopper(t, T0, 0.6, 2, 0.035, 0.6);
    const sHopB = hopper(t, FREEZE, 0.3, 1, 0.06, 0.7);
    const sHopC = hopper(t, EXCITE, 0.3, 4, 0.12, 0.7);
    const sR = sArmR(t), sL = sArmL(t);
    const sPos = [
      SONNET_AT[0] + 0.01 * calm * E.noise1(t * 0.9, 5),
      0,
      SONNET_AT[2],
    ];
    cast.sonnet.pose({
      pos: sPos,
      rotY: sRot(t) + 0.02 * calm * E.noise1(t * 0.6, 6),
      lean: sLean(t),
      tilt: sTilt(t),
      squash: sCrouch(t) + knockSquash(t, EV.tap) + knockSquash(t, KNOCK2)
        + kick(t, FREEZE, -0.2) + kick(t, LOOK + 0.1, -0.12) + sHopA.sq + sHopB.sq + sHopC.sq,
      hop: sHopA.lift + sHopB.lift + sHopC.lift,
      armR: { up: sR[0], fwd: sR[1] },
      armL: { up: sL[0], fwd: sL[1] },
      legs: { phase: 0, amount: 0 },
      eyes: sEyes(t),
      look: sLook(t),
      mouth: sMouth(t),
      blush: sBlush(t),
      sparkle: 1.3,
      shiver: sShiver(t),
      breathe: sBreathe(t),
      blink: E.autoBlink(t, 2),
    });

    // Emotes: bangs over both heads at the freeze, hearts over Sonnet at the burst
    if (t >= FREEZE && t < FREEZE + 1.0) {
      const hO = cast.opus.anchor('head');
      const hS = cast.sonnet.anchor('head');
      ctx.emote('bang', FREEZE, 1.0, [hO[0] + 0.1, hO[1] - 0.02, hO[2]], 2.0, 1);
      ctx.emote('bang', FREEZE, 1.0, [hS[0], hS[1] + 0.1, hS[2]], 1.6, 2);
    }
    if (t >= EXCITE && t < T1) {
      const hS = cast.sonnet.anchor('head');
      ctx.emote('hearts3', EXCITE, 1.2, [hS[0], hS[1] + 0.2, hS[2]], 1.0, 3);
    }

    // Sparkle puffs off the shell on each knock (declared while alive, same t0 every frame)
    for (const k of [EV.tap, KNOCK2]) {
      if (t >= k && t < k + 0.6) {
        ctx.burst({ type: 'sparkle', t0: k, pos: EGG_TOP, count: 10, seed: 11, dur: 0.6, spread: 0.35, scale: 1.1 });
      }
    }

    // Camera
    const cp = CAM_POS(t).slice();
    const ct = CAM_TGT(t).slice();
    const drift = 0.006;
    cp[0] += drift * E.noise1(t * 0.8, 31);
    cp[1] += drift * 0.8 * E.noise1(t * 0.7, 32);
    ct[0] += drift * 0.5 * E.noise1(t * 0.8, 33);
    ctx.cam({ pos: cp, target: ct, fov: 30, focus: 4.1 });
  },
};
