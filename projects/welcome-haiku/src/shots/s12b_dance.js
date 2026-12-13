// s12b_dance · bars 28–30 (67.2–72.0 s) · sunset
// Haiku leaps off Opus's head and lands on the beat, then copies the siblings' step-touch one beat late.
// At B(29,0) it spins four turns; the siblings go 'wide' and then copy Haiku's new side-hop phrase one
// beat late (role reversal). Camera: medium orbit from -0.5 to +0.3 rad, always framing all three.
import * as E from '../core/ease.js';
import { B, EV, BEAT } from '../core/timeline.js';

const TAU = Math.PI * 2;
const T0 = B(28, 0);        // 67.2  shot start; the siblings' step-touch routine
const LEAP = T0 + 0.1;      // Haiku leaves Opus's head after a short crouch
const LAND = B(28, 1);      // 67.8  Haiku lands on the beat and starts copying from here
const SPIN0 = EV.spinHaiku; // 69.6  B(29,0)
const SPIN1 = B(29, 1);     // 70.2  spin done, Haiku's phrase starts
const SIB_COPY = B(29, 2);  // 70.8  siblings copy the phrase one beat late
const END = B(30, 0);       // 72.0

const OPUS = [-0.35, 2.2], SONNET = [0.95, 2.35];  // [x, z] of each sibling's spot
const HAIKU_X = 0.3, HAIKU_Z = 2.95;               // Haiku's landing spot, in front of the trio
const HOME_X = 0.12;                               // Haiku's x after the step-left: spin and phrase centre
const STEP = [0.18, 0, -0.18, 0];                  // x per beat: step right, touch, step left, touch
const HEAD_Y = 1.28;                               // Opus head height (8u, u = 0.16)

const c01 = (x) => E.clamp(x, 0, 1);
// Arm pulse inside a beat: snap up with overshoot, hold, ease back down. 0 at both beat edges.
const pulse = (f) => (f < 0.3 ? E.outBack(f / 0.3) : f < 0.7 ? 1 : 1 - E.inOutSine((f - 0.7) / 0.3));

// Step-touch routine, tau = seconds since its first beat. Hop on the 4th beat of each bar.
function routine(tau) {
  const b = Math.max(0, tau) / BEAT, n = Math.floor(b), f = b - n, m = n & 3;
  const from = STEP[(m + 3) & 3], to = STEP[m];
  const x = from + (to - from) * E.inOutSine(f);
  const hopping = m === 3;
  const hop = hopping ? 0.1 * Math.sin(Math.PI * c01((f - 0.1) / 0.8)) : 0;
  const crouch = hopping ? 0.12 * Math.sin(Math.PI * c01(f / 0.2)) : 0;
  const L = Math.floor(tau / (4 * BEAT)) * 4 * BEAT;          // last bar-end landing
  const pop = L > 0 ? 0.2 * Math.exp(-(tau - L) / 0.08) : 0;   // landing squash
  const bob = 0.02 * Math.sin((TAU * tau) / (BEAT / 2));       // body bob on the 8ths
  const up = 0.15 + 1.05 * pulse(f);
  return { x, hop, sq: crouch + pop + bob, tilt: (-0.07 * x) / 0.18, arms: m & 1 ? [0.15, up] : [up, 0.15] };
}

// Haiku's new phrase, tau = seconds since it started: beat 1 side hop left (waving the left arm),
// beat 2 side hop right (waving the right arm), beat 3 back to centre with both arms up.
function phrase(tau) {
  const b = Math.max(0, tau) / BEAT, k = Math.min(2, Math.floor(b)), f = Math.min(1, b - k), e = E.inOutSine(f);
  const d = k === 0 ? -0.3 * e : k === 1 ? -0.3 + 0.6 * e : 0.3 - 0.3 * e;
  const wave = 0.15 + 0.9 * Math.sin(Math.PI * f) ** 2;
  const up = 0.15 + 1.05 * pulse(f);
  const arms = k === 0 ? [wave, 0.15] : k === 1 ? [0.15, wave] : [up, up];
  return { d, hop: 0.14 * Math.sin(Math.PI * f), sq: k > 0 ? 0.15 * Math.exp(-f * 7.5) : 0, tilt: (-0.1 * d) / 0.3, arms };
}

// Opus and Sonnet dance in unison: the routine, then the spin reaction, then copying Haiku's phrase.
function siblings(t) {
  if (t < SPIN0) {
    const r = routine(t - T0);
    return { x: r.x, hop: r.hop, sq: r.sq, tilt: r.tilt, arms: r.arms, eyes: 'happy', mouth: 'none', blush: 0.4, watch: 0 };
  }
  if (t < SIB_COPY) {
    const q = t - SPIN0, wide = q < 0.4;
    const up = 0.15 + 1.05 * E.outBack(c01(q / 0.18)) * (1 - E.smoothstep(0.4, 0.8, q));
    return {
      x: 0, hop: wide ? 0.08 * Math.sin((Math.PI * q) / 0.4) : 0, sq: 0.2 * Math.exp(-q / 0.08),
      tilt: 0.05 * Math.sin((TAU * q) / 0.6), arms: [up, up],
      eyes: wide ? 'wide' : 'happy', mouth: wide ? 'o' : 'none', blush: wide ? 0 : 0.8, watch: wide ? 0 : 1,
    };
  }
  const ph = phrase(t - SIB_COPY);
  return { x: ph.d, hop: ph.hop, sq: ph.sq, tilt: ph.tilt, arms: ph.arms, eyes: 'happy', mouth: 'smile', blush: 0.8, watch: 0 };
}

// Haiku: crouch on Opus's head, leap to the sand, copy the routine (focus), spin, then lead the phrase.
function haikuState(t, head) {
  const h = { pos: null, rotY: 0, hop: 0, sq: 0, tilt: 0, arms: [0.15, 0.15], eyes: 'happy', mouth: 'none', blush: 0.4 };
  if (t < LEAP) {
    h.pos = [head[0], head[1], head[2]];
    h.sq = 0.2 * c01((t - T0) / (LEAP - T0));
    h.arms = [-0.25, -0.25];
  } else if (t < LAND) {
    const k = (t - LEAP) / (LAND - LEAP), e = E.outQuad(k);          // leaves the head quickly, forward first
    const x0 = OPUS[0] + routine(LEAP - T0).x;
    h.pos = [
      x0 + (HAIKU_X - x0) * e,
      HEAD_Y * (1 - k * k) + 0.12 * Math.sin(Math.PI * k),            // small arc up, then a falling landing
      OPUS[1] + (HAIKU_Z - OPUS[1]) * e,
    ];
    h.sq = -0.12 * Math.sin(Math.PI * c01(k / 0.5));                  // stretch on take-off
    const up = k < 0.85 ? -0.25 + 1.4 * E.smoothstep(0, 0.15, k) : 1.15 - E.smoothstep(0.85, 1, k);
    h.arms = [up, up];
    h.eyes = 'wide';
    h.mouth = k > 0.1 && k < 0.8 ? 'open' : 'none';
    h.blush = 0.2;
  } else if (t < SPIN0) {
    const r = routine(t - LAND);
    const crouch = t > SPIN0 - 0.1 ? 0.2 * c01((t - (SPIN0 - 0.1)) / 0.1) : 0;
    h.pos = [HAIKU_X + r.x, 0, HAIKU_Z];
    h.sq = r.sq + 0.28 * Math.exp(-(t - LAND) / 0.07) + crouch;   // landing squash, then crouch for the spin
    h.tilt = r.tilt;
    h.arms = r.arms;
    h.eyes = 'focus';
    h.blush = 0.3;
  } else if (t < SPIN1) {
    const f = c01((t - SPIN0) / BEAT);
    const up = 0.15 + 1.05 * E.smoothstep(0, 0.15, f) * (1 - E.smoothstep(0.75, 1, f));
    h.pos = [HOME_X, 0, HAIKU_Z];
    h.hop = 0.16 * Math.sin(Math.PI * f);
    h.rotY = 8 * Math.PI * f;                                         // four full turns in one beat
    h.sq = 0.2 * Math.exp(-(t - SPIN0) / 0.06) - 0.12 * Math.sin(Math.PI * f);
    h.arms = [up, up];
    h.eyes = 'star';
    h.mouth = 'open';
    h.blush = 0.9;
  } else {
    const ph = phrase(t - SPIN1);
    h.pos = [HOME_X + ph.d, 0, HAIKU_Z];
    h.hop = ph.hop;
    h.sq = ph.sq + 0.25 * Math.exp(-(t - SPIN1) / 0.08) + E.wobble(t, SPIN1, 3, 4) * 0.06;
    h.tilt = ph.tilt;
    h.arms = ph.arms;
    h.eyes = 'happy';
    h.mouth = 'smile';
    h.blush = 0.8;
  }
  return h;
}

// Precomputed once (no per-frame allocation): three confetti emitters above the trio, drifting down
// through the frame. Each burst lives 3.6 s, so the stream stays continuous across the shot.
const CONFETTI = [];
[[-1.3, 2.0, 2.1], [0.2, 2.15, 2.25], [1.5, 2.0, 2.1]].forEach((pos, e) => {
  for (let j = 0; j < 15; j++) {
    CONFETTI.push({ type: 'confetti', t0: 66.4 + j * 0.4 + e * 0.13, pos, count: 5, seed: 40 + e * 31 + j * 7,
      dur: 3.6, dir: [0.05, -3.0, 0], spread: 1.1, scale: 0.9 });
  }
});
// Static-position FX (declared every frame, drawn only inside their life).
const FX = [
  { type: 'speedlines', t0: SPIN0, pos: [HOME_X, 0.03, HAIKU_Z], dir: [0, 2.5, 0], count: 24, seed: 9, dur: 0.55, spread: 0.3, scale: 1.1 },
  { type: 'sparkle', t0: SPIN0, pos: [HOME_X, 0.3, HAIKU_Z], count: 16, seed: 5, dur: 0.7, spread: 0.55, scale: 1.2 },
  { type: 'sparkle', t0: SPIN1, pos: [HOME_X, 0.25, HAIKU_Z], count: 8, seed: 6, dur: 0.6, spread: 0.4, scale: 1.0 },
  { type: 'dust', t0: LAND, pos: [HAIKU_X, 0.02, HAIKU_Z], count: 10, seed: 7, dur: 0.9, dir: [0, 0.2, 0], spread: 0.35, scale: 1.3 },
  { type: 'sand', t0: LAND, pos: [HAIKU_X, 0.02, HAIKU_Z], count: 16, seed: 8, dur: 0.9, dir: [0, 0.4, 0], spread: 0.6, scale: 1.4 },
];

export default {
  id: 's12b_dance',
  update(ctx) {
    const { t, cast, emote, burst, cam } = ctx;
    const s = siblings(t);
    const weave = (TAU * (t - T0)) / 2.4;

    cast.opus.pose({
      pos: [OPUS[0] + s.x, 0, OPUS[1]], rotY: 0.04 * Math.sin(weave), hop: s.hop, squash: s.sq, tilt: s.tilt,
      armL: { up: s.arms[0], fwd: 0 }, armR: { up: s.arms[1], fwd: 0 }, eyes: s.eyes, mouth: s.mouth, blush: s.blush,
      look: [0.5 * s.watch, -0.1 * s.watch], blink: E.autoBlink(t, 1),
    });
    cast.sonnet.pose({
      pos: [SONNET[0] + s.x, 0, SONNET[1]], rotY: -0.05 * Math.sin(weave + 1), hop: s.hop, squash: s.sq, tilt: s.tilt,
      armL: { up: s.arms[0], fwd: 0 }, armR: { up: s.arms[1], fwd: 0 }, eyes: s.eyes, mouth: s.mouth, blush: s.blush,
      look: [-0.5 * s.watch, -0.1 * s.watch], blink: E.autoBlink(t, 2),
    });

    const h = haikuState(t, cast.opus.anchor('head'));
    cast.haiku.pose({
      pos: h.pos, rotY: h.rotY, hop: h.hop, squash: h.sq, tilt: h.tilt,
      armL: { up: h.arms[0], fwd: 0 }, armR: { up: h.arms[1], fwd: 0 }, eyes: h.eyes, mouth: h.mouth, blush: h.blush,
      blink: E.autoBlink(t, 3),
    });

    // Afterimage ghosts trail the spin.
    if (t >= SPIN0 && t < SPIN1) {
      for (let i = 0; i < 3; i++) {
        cast.ghosts[i].pose({
          pos: h.pos, rotY: h.rotY - (i + 1) * 0.55, hop: h.hop, squash: h.sq,
          armL: { up: h.arms[0], fwd: 0 }, armR: { up: h.arms[1], fwd: 0 },
          eyes: 'happy', hat: true, opacity: 0.3 - i * 0.1,
        });
      }
    }

    // Emotes and bursts: declared every frame, drawn only inside their life.
    const hh = cast.haiku.anchor('head'), oh = cast.opus.anchor('head'), sh = cast.sonnet.anchor('head');
    emote('note', SPIN1, 1.8, [hh[0] + 0.08, hh[1] + 0.12, hh[2]], 0.8, 4);
    emote('bang', SPIN0, 0.6, [oh[0] + 0.85, 1.36, OPUS[1] + 0.25], 1.2, 1);       // beside Opus's head, clear of the body
    emote('bang', SPIN0, 0.6, [sh[0] + 0.5, sh[1] + 0.3, SONNET[1] + 0.15], 1.0, 2);
    for (const fx of FX) burst(fx);
    for (const c of CONFETTI) burst(c);

    // Medium orbit: angle sweeps -0.5 -> +0.3 rad. Radius dollies from 4.2 (Haiku still on Opus's head, leap)
    // to 3.4; the target eases down from above the hat to the group's middle.
    const u = c01((t - T0) / (END - T0));
    const a = E.lerp(-0.5, 0.3, E.inOutSine(u));
    const R = 3.4 + 0.8 * (1 - E.outQuad(c01((t - T0) / 1.2)));
    const ty = E.lerp(1.0, 0.62, E.inOutSine(c01((t - T0) / 1.2)));
    const gx = (OPUS[0] + s.x + SONNET[0] + s.x + h.pos[0]) / 3;         // trio centroid (tracks the phrase)
    const tx = 0.5 * gx;
    const px = tx + R * Math.sin(a) + 0.012 * E.noise1(t * 1.7, 31);   // handheld drift, about 1 cm
    const py = 0.8 + 0.008 * E.noise1(t * 1.3, 32);
    const pz = 2.2 + R * Math.cos(a);
    const fc = cast.haiku.anchor('face');
    const focus = Math.hypot(fc[0] - px, fc[1] - py, fc[2] - pz);
    cam({ pos: [px, py, pz], target: [tx + 0.01 * E.noise1(t * 0.9, 33), ty, 2.2], fov: 34, focus });
  },
};
