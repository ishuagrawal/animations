// s09_gust · bars 20–22 (48.0–52.8 s). The bunting is up and the trio stands proud beneath it.
// EV.gust: the wind rises (0.4 s), holds, and falls to 0 by EV.droop. The trio braces into it, and
// 'sand' gusts blow across frame. EV.flagsOff: the 14 flags tear off the string, staggered over 0.9 s.
// EV.droop: Opus and Sonnet look down at the flags and slump. The last beat is Haiku's thinking look.
import * as E from '../core/ease.js';
import { hash } from '../core/rand.js';
import { EV } from '../core/timeline.js';

const N_FLAGS = 14;
const FLAG_FLIGHT = 0.8;                                  // s per flag, inOutSine 1 → 0
const FLAG_START = Array.from({ length: N_FLAGS }, (_, i) => EV.flagsOff + 0.9 * hash(i, 73));
const FLAGS = new Array(N_FLAGS).fill(1);                 // reused each frame, every entry rewritten
const GUST_FALL = 50.0;                                   // the gust holds, then falls back to ~0 by EV.droop

// Sand gusts blowing toward +X (dir [3, 0.5, 0]). Three wind fronts, each a row of emitters stepping in from
// the left edge, so the sand sweeps across the frame. Each emitter lives 1.0 s and is emitted while alive.
const SAND = [];
[[EV.gust, 2.6], [49.25, 1.2], [50.0, 2.0]].forEach(([w0, zc], wi) => {
  [-3.8, -2.5, -1.2, 0.1].forEach((x, k) => {
    SAND.push({ t0: w0 + 0.13 * k, pos: [x, 0.03, zc - 0.5 * (k % 2) + 0.2 * wi], seed: 10 * wi + k + 1 });
  });
});

// Module-level tracks (built once, evaluated per frame).
const DOLLY = E.track([[48, 6.9], [52.8, 6.25, 'inOutSine']]);   // slow push toward the trio (frames the whole trio, arms in)

const OPUS = {
  anti: E.track([[48, 0], [48.36, -0.05, 'inOutSine'], [48.62, -0.02, 'inQuad'], [49.4, 0, 'outSine']]),
  rotY: E.track([[48, 0], [51.6, 0], [52.2, 0.15, 'inOutSine'], [52.8, 0.15]]),
  squash: E.track([[48, 0], [48.3, 0.05, 'inOutSine'], [48.6, 0.1, 'outQuad'], [51.6, 0.1], [52.2, 0.08, 'inOutSine'], [52.8, 0.08]]),
  lean: E.track([[51.6, 0], [52.2, 0.12, 'outSine'], [52.8, 0.12]]),
  look: E.track([[51.6, [0, 0]], [52.2, [0.5, -0.5], 'inOutSine'], [52.8, [0.5, -0.5]]]),
  eyes: [[0, 'open'], [48.6, 'squint'], [49.3, 'wide'], [50.4, 'open'], [51.6, 'sad']],
};

const SONNET = {
  anti: E.track([[48, 0], [48.36, -0.08, 'inOutSine'], [48.62, -0.03, 'inQuad'], [49.2, 0, 'outSine']]),
  rotY: E.track([[51.6, 0], [52.2, -0.14, 'inOutSine'], [52.8, -0.14]]),
  squash: E.track([[48, -0.03], [48.36, 0.12, 'outQuad'], [49.2, 0.1, 'inOutSine'], [51.6, 0.1], [52.3, 0.08, 'inOutSine']]),
  lean: E.track([[51.6, 0], [52.2, 0.13, 'outSine'], [52.8, 0.13]]),
  look: E.track([[51.6, [0, 0]], [52.2, [-0.5, -0.5], 'inOutSine'], [52.8, [-0.5, -0.5]]]),
  eyes: [[0, 'happy'], [48.6, 'squint'], [49.3, 'wide'], [50.3, 'open'], [51.6, 'sad']],
};

const HAIKU = {
  anti: E.track([[48, 0], [48.3, -0.1, 'inOutSine'], [48.6, -0.05, 'inQuad'], [49.1, 0, 'outSine']]),
  squash: E.track([[48, 0], [48.1, -0.12, 'outQuad'], [48.4, 0.2, 'outQuad'], [48.6, 0.1, 'inOutSine'], [51.6, 0.1], [52.2, 0.04, 'inOutSine'], [52.8, 0.04]]),
  think: E.track([[51.9, 0], [52.3, 0.12, 'inOutSine'], [52.8, 0.12]]),      // head tilt, toward −X
  rotY: E.track([[51.9, 0], [52.15, 0.5, 'inOutSine'], [52.5, 0.5], [52.75, -0.3, 'inOutSine'], [52.8, -0.3]]),
  look: E.track([[51.9, [0, 0]], [52.15, [0.7, 0.5], 'inOutSine'], [52.5, [0.7, 0.5]], [52.75, [-0.8, 0], 'inOutSine'], [52.8, [-0.8, 0]]]),
  eyes: [[0, 'happy'], [48.6, 'wide'], [49.2, 'squint'], [50.4, 'open']],
};

/** Wind envelope: 0 → 1 over 0.4 s from EV.gust, gentle flutter while held, 0 by EV.droop. */
function gustEnv(t, n) {
  const rise = E.outSine(E.prog(t, EV.gust, EV.gust + 0.4));
  const fall = 1 - E.inOutSine(E.prog(t, GUST_FALL, EV.droop));
  return rise * fall * (0.88 + 0.12 * n(2.7, 7));
}

/** Flag k per flag: 1 on the string, 0 on the sand. Each flag's start is seeded within 0.9 s. */
function flagsAt(t) {
  for (let i = 0; i < N_FLAGS; i++) {
    const a = FLAG_START[i];
    FLAGS[i] = 1 - E.inOutSine(E.prog(t, a, a + FLAG_FLIGHT));
  }
  return FLAGS;
}

/** Discrete state: the value of the last [time, value] whose time <= t. */
function pick(t, list) {
  let v = list[0][1];
  for (const [t0, x] of list) if (t >= t0) v = x;
  return v;
}

export default {
  id: 's09_gust',
  update(ctx) {
    const { t, cast, world } = ctx;
    const n = (k, s) => E.noise1(t * k, s);
    const wob = (t0, f, d) => E.wobble(t, t0, f, d);
    const G = gustEnv(t, n);                                                    // 0..1 wind strength
    const brace = E.smoothstep(48.2, 48.6, t) * (1 - E.smoothstep(50.6, 51.4, t));
    const droop = E.smoothstep(51.6, 52.2, t);                                  // 0 → 1 as the trio slumps

    // ---- world: wind, gust, flags, sand
    world.gust = G;
    world.wind = 0.25 + 0.45 * G;
    world.bunting.flags = flagsAt(t);
    for (const s of SAND) {
      if (t >= s.t0 && t < s.t0 + 1.0) {
        ctx.burst({ type: 'sand', t0: s.t0, pos: s.pos, count: 60, seed: s.seed, dur: 1.0, dir: [3, 0.5, 0], spread: 1.2, scale: 1.8 });
        ctx.burst({ type: 'dust', t0: s.t0, pos: [s.pos[0], 0.15, s.pos[2]], count: 30, seed: s.seed + 20, dur: 1.0, dir: [3, 0.3, 0], spread: 1.0, scale: 1.3 });
      }
    }

    // ---- Opus: heavy and slow. Braces wide, leans into the wind (+tilt = toward −X), then slumps.
    const oUpGust = -0.05 + 0.25 * brace + 0.35 * G + 0.12 * wob(EV.gust + 0.02, 2.0, 3.0) + 0.08 * G * n(5.5, 81);
    cast.opus.pose({
      pos: [-1.6, 0, 0.9],
      rotY: OPUS.rotY(t),
      squash: OPUS.squash(t),
      lean: OPUS.lean(t),
      tilt: OPUS.anti(t) + 0.15 * G + 0.012 * n(2.1, 61),
      armL: { up: oUpGust + (-0.62 - oUpGust) * droop, fwd: 0 },
      armR: { up: oUpGust + (-0.62 - oUpGust) * droop, fwd: 0 },
      eyes: pick(t, OPUS.eyes),
      look: OPUS.look(t),
      blink: E.autoBlink(t, 1),
    });

    // ---- Sonnet: springy. Lighter, so it rocks further, with a little overshoot kick on each gust.
    const sUpGust = -0.05 + 0.3 * brace + 0.45 * G + 0.25 * wob(EV.gust + 0.02, 2.6, 2.8);
    cast.sonnet.pose({
      pos: [1.5, 0, 1.0],
      rotY: SONNET.rotY(t),
      squash: SONNET.squash(t) + 0.03 * wob(51.6, 2.2, 3.5),
      lean: SONNET.lean(t),
      tilt: SONNET.anti(t) + 0.26 * G + 0.05 * wob(EV.gust + 0.35, 2.2, 2.4) + 0.03 * n(4, 2),
      armL: { up: sUpGust + (-0.6 - sUpGust) * droop, fwd: 0 },
      armR: { up: sUpGust + (-0.6 - sUpGust) * droop, fwd: 0 },
      eyes: pick(t, SONNET.eyes),
      look: SONNET.look(t),
      blink: E.autoBlink(t, 2),
    });

    // ---- Haiku: a proud bounce, a startled brace, then the hat wobbles in the wind. Last beat: thinking.
    const hHop = E.hop(t, 48.1, 48.4, 0.05);
    const hUpGust = 0.1 + 0.6 * G + 0.3 * wob(EV.gust + 0.02, 2.5, 2.2);
    cast.haiku.pose({
      pos: [0.1, 0, 1.9],
      hop: hHop,
      rotY: HAIKU.rotY(t),
      squash: HAIKU.squash(t),
      tilt: HAIKU.anti(t) + 0.3 * G + 0.06 * wob(EV.gust + 0.02, 3.0, 2.6) + 0.04 * G * n(3.7, 91) + HAIKU.think(t),
      shiver: 0.2 * G,
      armL: { up: hUpGust + 0.15 * G * n(4.3, 95), fwd: 0 },
      armR: { up: hUpGust + 0.15 * G * n(4.3, 96), fwd: 0 },
      eyes: pick(t, HAIKU.eyes),
      look: HAIKU.look(t),
      blink: E.autoBlink(t, 3),
      hat: true,
    });

    // ---- emotes: a 'bang' over each character at the gust; Sonnet sweats when the flags are lost.
    const heads = { opus: cast.opus.anchor('head'), sonnet: cast.sonnet.anchor('head'), haiku: cast.haiku.anchor('head') };
    if (t >= EV.gust && t < EV.gust + 0.9) {
      ctx.emote('bang', EV.gust, 0.9, [heads.opus[0], heads.opus[1] + 0.22, heads.opus[2]], 2.0, 1);
      ctx.emote('bang', EV.gust, 0.9, [heads.sonnet[0], heads.sonnet[1] + 0.2, heads.sonnet[2]], 1.5, 2);
      ctx.emote('bang', EV.gust, 0.9, [heads.haiku[0], heads.haiku[1] + 0.15, heads.haiku[2]], 1.2, 3);
    }
    if (t >= EV.droop && t < EV.droop + 1.4) {
      const s = heads.sonnet;
      ctx.emote('sweat', EV.droop, 1.4, [s[0] + 0.2, s[1] + 0.1, s[2] + 0.02], 1.7, 4);
    }

    // ---- camera: a slow push, with handheld drift and a gust shake (about 1–2 cm, under 0.2°)
    const camPos = [
      0.3 + 0.008 * n(0.9, 101) + 0.018 * G * n(7.3, 102),
      1.25 + 0.006 * n(0.8, 103) + 0.012 * G * n(6.1, 104),
      DOLLY(t),
    ];
    const hf = cast.haiku.anchor('face'); // focus on the hero's face: eyes sharp, bunting and far beach soft
    const focus = Math.hypot(hf[0] - camPos[0], hf[1] - camPos[1], hf[2] - camPos[2]);
    ctx.cam({ pos: camPos, target: [0, 0.75, -1.0], fov: 36, roll: 0.0035 * G * n(5.3, 105), focus });
  },
};
