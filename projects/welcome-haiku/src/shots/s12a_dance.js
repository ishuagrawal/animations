// s12a_dance · bars 26–28 (62.4–67.2 s) · the sunset dance, wide hero shot.
// Everyone is locked to the beat (BEAT = 0.6 s, beat k starts at B(bar, k)):
//   · one side-step per beat (x ± 0.18), arms flipping on every beat, a leg lift on each step
//   · a hop on beat 4 of each bar: crouch → snap-stretch → airborne → touchdown on the next downbeat
//   · an 8th-note bob and a joyful tilt. Haiku rides Opus's head and copies the arms, bouncing on the hops.
// Phase convention: s = beats since B(26,0). The sway and yaw are zero on the landings (integer s),
// so a cut on a downbeat lands in the same pose the next dance shot starts from.
import * as E from '../core/ease.js';
import { EV, B, BEAT } from '../core/timeline.js';

const T0 = EV.danceStart;                    // B(26,0): the dance floor starts (= shot start)
const T1 = B(28, 0);                         // shot end (the next downbeat)
const SWAY = 0.18;                           // side-step amplitude (m)
const HOP_A = [B(26, 3), B(27, 3)];          // beat 4 of each bar: take-off, landing on the next downbeat
const SPIN0 = B(27, 2), SPIN1 = B(28, 0);    // Sonnet's flourish: beats 3–4 of bar 27
const CAM_POS = E.track([                    // low, on the land side, with a slow push-in
  [T0, [0, 1.0, 6.6]],
  [T1, [0, 1.06, 6.2], 'inOutSine'],
]);
const CAM_TARGET = [0, 1.2, -2];             // a little above eye level: keeps Haiku's hat clear of the top edge

const STYLE = {
  opus:   { base: [-0.35, 0, 2.2], hop: 0.2,  k: 0.6, bob: 0.02,  tilt: 0.07, arm: { up: 1.4, rest: 0.1,  f: 2.4, z: 0.6 } },
  sonnet: { base: [0.95, 0, 2.35], hop: 0.27, k: 1.0, bob: 0.035, tilt: 0.11, arm: { up: 1.55, rest: 0.15, f: 3.2, z: 0.45 } },
  haiku:  {                        hop: 0.07, k: 1.6, bob: 0,     tilt: 0.14, arm: { up: 1.45, rest: 0.3, f: 3.6, z: 0.4 } },
};

/** Hop with squash: crouch → snap-stretch at take-off → airborne → touchdown squash → settle. */
function makeHop(a, height, k) {
  const L = a + BEAT;                        // landing on the next downbeat
  const sq = E.track([
    [a - 0.22, 0, 'linear'],
    [a, 0.16 * k, 'inOutSine'],              // anticipation crouch
    [a + 0.08, -0.2 * k, 'outQuad'],         // snap up into a stretch
    [a + BEAT * 0.5, -0.08 * k, 'inOutSine'],// stretched mid-air
    [L - 0.05, -0.02 * k, 'inQuad'],
    [L, 0.3 * k, 'outQuad'],                 // touchdown squash
    [L + 0.14, 0, 'outSine'],                // settle
  ]);
  return (t) => ({ y: E.hop(t, a, L, height), sq: sq(t) + 0.05 * k * E.wobble(t, L, 3, 7) });
}

const HOPS = {
  opus: HOP_A.map((a) => makeHop(a, STYLE.opus.hop, STYLE.opus.k)),
  sonnet: HOP_A.map((a) => makeHop(a, STYLE.sonnet.hop, STYLE.sonnet.k)),
  // Haiku's arc lags Opus's by 0.05 s, so it rides a small secondary bounce on top of the head.
  haiku: HOP_A.map((a) => makeHop(a + 0.05, STYLE.haiku.hop, STYLE.haiku.k)),
};

/** Squash pulse on every landing (integer beat). */
const beatSquash = (s, k) => k * 0.05 * Math.exp(-10 * (s - Math.floor(s)));
/** 8th-note bob: lands on every 8th, peaks between them. */
const bob8 = (s, amp) => amp * Math.pow(Math.sin(2 * Math.PI * s), 2);

/**
 * Arm 'up' angle. Each arm flips on every beat (side 0 is up on even beats, side 1 on odd beats).
 * Each flip is a spring step, summed by superposition so earlier flips are not dropped. A small
 * wobble after the last flip gives the follow-through.
 */
function armUp(t, s, side, st) {
  const k = Math.floor(s);
  const tgt = (j) => (((j + side) % 2) === 0 ? st.up : st.rest);
  let v = st.rest, prev = st.rest, lastDelta = 0;
  for (let j = 0; j <= k; j++) {
    const cur = tgt(j);
    lastDelta = cur - prev;
    v += lastDelta * E.spring(t, T0 + j * BEAT, st.f, st.z);
    prev = cur;
  }
  // Anticipation: in the 0.12 s before the next flip the arm winds the other way (a small dip or lift).
  const tNext = T0 + (k + 1) * BEAT;
  const x = (t - (tNext - 0.12)) / 0.12;
  if (x > 0 && x < 1) v -= Math.sign(tgt(k + 1) - tgt(k)) * 0.12 * Math.sin(Math.PI * x);
  v += Math.sign(lastDelta) * 0.12 * E.wobble(t, T0 + k * BEAT + 0.05, 3, 5);
  return v;
}

export default {
  id: 's12a_dance',
  update(ctx) {
    const { t, cast, cam, emote, burst, post } = ctx;
    const s = Math.max(0, (t - T0) / BEAT);          // beats since the dance began
    const sw = Math.cos(Math.PI * s);                // +1 on the even beats (step right), −1 on the odd (step left)
    const yaw = -0.1 * Math.sin(Math.PI * s);        // hips turn into each step, zero on the landings

    const blink = { opus: E.autoBlink(t, 1), sonnet: E.autoBlink(t, 2), haiku: E.autoBlink(t, 3) };
    const eyes = (b) => (b > 0.5 ? 'closed' : 'happy');

    // ---- Opus: heavy, slow, weighty ----
    const O = STYLE.opus;
    const oHop = HOPS.opus[0](t), oHop2 = HOPS.opus[1](t);
    cast.opus.pose({
      pos: [O.base[0] + SWAY * sw, 0, O.base[2]],
      rotY: yaw * 0.8,
      tilt: -O.tilt * sw,
      lean: -0.05,
      hop: oHop.y + oHop2.y + bob8(s, O.bob),
      squash: oHop.sq + oHop2.sq + beatSquash(s, O.k),
      legs: { phase: s / 2, amount: 0.5 },
      armL: { up: armUp(t, s, 0, O.arm), fwd: 0.12 },
      armR: { up: armUp(t, s, 1, O.arm), fwd: 0.12 },
      eyes: eyes(blink.opus), blink: blink.opus, blush: 0.5, mouth: 'smile',
    });

    // ---- Sonnet: springy, with the spin flourish at the end of bar 27 ----
    const N = STYLE.sonnet;
    const nHop = HOPS.sonnet[0](t), nHop2 = HOPS.sonnet[1](t);
    const spin = 2 * Math.PI * E.inOutCubic(E.prog(t, SPIN0, SPIN1));
    cast.sonnet.pose({
      pos: [N.base[0] + SWAY * sw, 0, N.base[2]],
      rotY: spin + yaw * 1.2,
      tilt: -N.tilt * sw,
      lean: 0.02,
      hop: nHop.y + nHop2.y + bob8(s, N.bob),
      squash: nHop.sq + nHop2.sq + beatSquash(s, N.k),
      legs: { phase: s / 2, amount: 0.6 },
      armL: { up: armUp(t, s, 0, N.arm), fwd: 0.18 },
      armR: { up: armUp(t, s, 1, N.arm), fwd: 0.18 },
      eyes: eyes(blink.sonnet), blink: blink.sonnet, blush: 0.5, mouth: 'smile',
    });

    // ---- Haiku: rides Opus's head (pos follows the head anchor after Opus is posed) ----
    const H = STYLE.haiku;
    const hHop = HOPS.haiku[0](t), hHop2 = HOPS.haiku[1](t);
    const head = cast.opus.anchor('head');
    cast.haiku.pose({
      pos: head,
      rotY: yaw * 0.8,
      tilt: -H.tilt * sw,
      hop: hHop.y + hHop2.y,
      squash: hHop.sq + hHop2.sq + beatSquash(s, H.k),
      armL: { up: armUp(t, s, 0, H.arm), fwd: 0.1 },
      armR: { up: armUp(t, s, 1, H.arm), fwd: 0.1 },
      eyes: eyes(blink.haiku), blink: blink.haiku, blush: 0.5, mouth: 'smile',
    });

    // ---- Camera: low, land side, looking at the sea and the sun, slow push-in ----
    const cp = CAM_POS(t);
    const hx = 0.006 * E.noise1(t * 0.8, 4), hy = 0.004 * E.noise1(t * 0.6, 5);   // ≤ 0.6 cm drift
    const camPos = [cp[0] + hx, cp[1] + hy, cp[2]];
    const face = cast.opus.anchor('face');
    const focus = Math.hypot(face[0] - camPos[0], face[1] - camPos[1], face[2] - camPos[2]);
    cam({ pos: camPos, target: CAM_TARGET, fov: 34, focus });

    // A touch of golden warmth as the sun gets lower.
    post.grade.warmth = 0.12 + 0.1 * E.prog(t, T0, T1);
    post.grade.saturation = 1.12;

    // ---- Emotes: one 'note' per bar, alternating (Sonnet bar 26, Opus bar 27) ----
    const sHead = cast.sonnet.anchor('head');
    emote('note', B(26, 1), 1.1, [sHead[0] - 0.25, sHead[1] + 0.3, sHead[2]], 1.0, 1);
    emote('note', B(27, 1), 1.1, [head[0] - 0.45, head[1] + 0.3, head[2]], 1.4, 2);

    // ---- Sonnet's flourish sparkles at the spin start (fixed spot, so they do not drag with the body) ----
    burst({ type: 'sparkle', t0: SPIN0, pos: [N.base[0], 0.95, N.base[2]], count: 16, seed: 8, dur: 0.9, spread: 0.7, scale: 1.2 });

    // ---- Confetti: pop from both sides on danceStart, then steady drift from alternating sides ----
    burst({ type: 'confetti', t0: T0, pos: [-2.1, 0.1, 2.5], count: 70, seed: 1, dur: 3, dir: [1.6, 0, 0.3], spread: 1.1, scale: 1.2 });
    burst({ type: 'confetti', t0: T0, pos: [2.1, 0.1, 2.5], count: 70, seed: 2, dur: 3, dir: [-1.6, 0, 0.3], spread: 1.1, scale: 1.2 });
    burst({ type: 'confetti', t0: B(26, 2), pos: [-2.0, 0.1, 2.9], count: 34, seed: 3, dur: 3, dir: [1.2, 0, 0.2], spread: 0.9 });
    burst({ type: 'confetti', t0: B(27, 2), pos: [2.0, 0.1, 2.9], count: 34, seed: 4, dur: 3, dir: [-1.2, 0, 0.2], spread: 0.9 });

    // ---- A few sakura petals drifting down through the frame ----
    burst({ type: 'petals', t0: T0, pos: [-1.5, 1.3, 2.4], count: 12, seed: 5, dur: 6, scale: 1.6, spread: 3.0, dir: [0.1, 0, 0.05] });
    burst({ type: 'petals', t0: B(26, 2), pos: [1.6, 1.4, 3.2], count: 10, seed: 6, dur: 6, scale: 1.6, spread: 2.8, dir: [-0.12, 0, 0] });
    burst({ type: 'petals', t0: B(27, 0), pos: [0.2, 1.5, 1.2], count: 10, seed: 7, dur: 6, scale: 1.6, spread: 2.6, dir: [0.08, 0, 0] });
    burst({ type: 'petals', t0: B(27, 2), pos: [-2.2, 1.3, 2.2], count: 10, seed: 9, dur: 6, scale: 1.6, spread: 2.8, dir: [0.12, 0, 0] });
  },
};
