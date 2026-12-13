// s08_toosmall (bars 18-20, 43.2-48.0 s): the tiny one tries to be like the big ones.
// Haiku is in the foreground, facing the low camera. Opus and Sonnet heave the bunting up on the beat;
// Haiku copies a beat late, strains, teeters twice, topples backwards (the hat pops off and lands
// upside down), sits up, nods, and the hat hops back on.
import * as E from '../core/ease.js';
import { B, EV } from '../core/timeline.js';

const OP = [-2.2, 0, -1.1];
const SO = [2.6, 0, -1.3];
const HA = [-0.6, 0, 1.9];                     // foreground, centre-left, facing the camera
const LIFT = EV.liftString;                    // 43.5 rope creak, the heave starts
const COPY = EV.haikuCopy;                     // 44.4 Haiku copies (arms shoot up)
const PULL = [B(18, 2), B(18, 3), B(18, 4)];   // heave pulls on the beat: 44.4, 45.0, 45.6
const RISE = B(19, 0);                         // 45.6 rope fully up
const TOP = EV.haikuTopple;                    // 46.2 topple impact (boing, thud, oof)
const POP = 46.05;                             // hat pops off the head as Haiku goes over
const LAND = 46.75;                            // hat lands upside down beside the head
const UP = B(19, 3);                           // 47.4 Haiku starts to sit up, hat hops back
const HOME = 47.9;                             // hat seated on the head from here on
const HAT_LAND = [HA[0] + 0.5, 0.1, HA[2] - 0.5];   // beside the fallen head; dome down, rim up (centre 0.1 m)
const HAT_ON_HEAD = 0.11;                      // top-half centre above the head anchor

const pulse = (t, t0, a, dur = 0.3) => (t < t0 || t > t0 + dur ? 0 : a * Math.sin((Math.PI * (t - t0)) / dur));
const hopPulls = (t) => PULL.reduce((s, p) => s + E.hop(t, p, p + 0.3, 0.04), 0);
const trk = E.track;

// ---------------------------------------------------------------- Opus: heave, proud, glance
const opSquash = trk([[43.2, 0], [43.4, 0.1, 'inSine'], [43.55, -0.06, 'outBack'], [44.2, -0.1], [45.6, -0.1], [46.2, 0.02], [46.6, 0]]);
const opUp = trk([[43.2, 0], [43.5, 0.25, 'inOutSine'], [44.2, 1.0, 'outBack'], [44.6, 1.2], [45.6, 1.5], [46.0, 0.3, 'inOutSine'], [46.6, 0.25]]);
const opLean = trk([[43.5, 0], [44.2, -0.08], [45.6, -0.1], [46.2, -0.04], [46.6, 0], [47.5, 0], [47.75, 0.1, 'outSine'], [48, 0]]);
const opYaw = trk([[43.2, 0.2], [46.0, 0.2], [46.6, 0.5, 'inOutSine'], [47.9, 0.5]]);

function opusPose(t) {
  const squash = opSquash(t) + pulse(t, PULL[0], -0.06) + pulse(t, PULL[1], -0.06) + pulse(t, PULL[2], -0.04);
  const up = opUp(t) + (t > 46.0 ? E.wobble(t, 46.0, 2.2, 5) * 0.15 : 0);
  return {
    pos: OP,
    rotY: opYaw(t) + 0.02 * E.noise1(t * 0.4, 21),
    squash,
    lean: opLean(t),
    hop: hopPulls(t),
    armL: { up, fwd: 0.05 },
    armR: { up, fwd: 0.05 },
    eyes: t < 45.8 ? 'focus' : 'happy',
    mouth: t < 45.8 ? 'o' : 'smile',
    blush: E.prog(t, 46.2, 46.6) * 0.6,
    shiver: t >= LIFT && t < 45.7 ? 0.3 : 0,
    look: t < 46.0 ? [0, 0.9] : [0.6, -0.1],
    blink: E.autoBlink(t, 1),
  };
}

// ---------------------------------------------------------------- Sonnet: springy heave, happy hop, chuckle
const soSquash = trk([[43.2, 0], [43.4, 0.14, 'inSine'], [43.6, -0.12, 'outBack'], [44.2, -0.06], [45.6, -0.06], [45.85, -0.1, 'inSine'], [46.25, 0.22, 'outCubic'], [46.6, 0]]);
const soUp = trk([[43.2, 0], [43.5, 0.3, 'inOutSine'], [44.1, 1.1, 'outBack'], [44.6, 1.25], [45.6, 1.45], [45.9, 1.55, 'outBack'], [46.3, 0.45, 'inOutSine'], [47.0, 0.35]]);
const soLean = trk([[43.5, 0], [44.1, -0.07], [45.6, -0.08], [46.1, 0], [46.7, 0.06], [47.2, 0]]);
const soYaw = trk([[43.2, -0.2], [46.1, -0.2], [46.6, -0.7, 'inOutSine'], [47.9, -0.6]]);
const soHop = (t) => E.hop(t, 45.85, 46.25, 0.12) + hopPulls(t) * 0.5;

function sonnetPose(t) {
  const chuckle = t >= 46.7 && t < 47.3;
  const squash = soSquash(t) + pulse(t, PULL[0], -0.08, 0.2) + pulse(t, PULL[1], -0.08, 0.2)
    + pulse(t, 46.8, 0.06, 0.18) + pulse(t, 47.0, 0.06, 0.18) + pulse(t, 47.2, 0.06, 0.18);
  const up = soUp(t) + (t > 44.1 ? E.wobble(t, 44.1, 2.5, 4) * 0.2 : 0);
  return {
    pos: SO,
    rotY: soYaw(t),
    squash,
    lean: soLean(t),
    hop: soHop(t),
    armL: { up, fwd: 0 },
    armR: { up, fwd: 0 },
    eyes: t < 45.8 ? 'focus' : 'happy',
    mouth: chuckle ? 'open' : t < 45.8 ? 'o' : 'smile',
    blush: E.prog(t, 46.2, 46.6) * 0.5,
    shiver: chuckle ? 0.35 : t >= LIFT && t < 45.7 ? 0.3 : 0,
    look: t < 46.0 ? [0, 0.9] : [-0.7, -0.1],
    blink: E.autoBlink(t, 2),
  };
}

// ---------------------------------------------------------------- Haiku: copy, strain, teeter, topple, sit up, nod
// squash < 0 = taller/thinner (the stretch of straining); the landing squashes it flat.
const hSquash = trk([[43.0, 0], [44.3, 0, 'inSine'], [44.4, -0.15, 'outCubic'], [45.8, -0.15], [45.95, 0.1, 'inSine'], [46.2, 0.28, 'outCubic'], [46.55, 0, 'outBack']]);
// arms: shoot up on the copy, flail through the fall, flop, then push up as it sits
const hUp = trk([[43.0, 0], [44.2, 0], [44.4, -0.1, 'inSine'], [44.75, 1.3, 'outBack'], [45.8, 1.3], [46.25, 1.0], [46.8, 0, 'outCubic'], [47.0, -0.5, 'outSine'], [47.35, 0.4], [47.6, 0.9, 'outBack'], [47.95, 0.8]]);
// lean: teeter back-forth-back-forth (two cycles, growing), then a backward fall (0.3 s), a small
// bounce on landing, then sit up with an overshoot (the nod)
const hTeeter = trk([[45.4, 0], [45.54, 0.18], [45.66, -0.22], [45.78, 0.26], [45.9, -0.3], [46.2, -1.35, 'inQuad'],
  [46.32, -1.2, 'outSine'], [46.45, -1.36, 'inOutSine'], [46.9, -1.36], [47.4, -1.36], [47.8, 0.16, 'inOutSine'], [47.95, 0, 'outSine']]);
// side roll (Z): the teeter swings side to side so it reads from the front camera, then rolls as it falls
const hTeeterSide = trk([[45.4, 0], [45.54, -0.2], [45.66, 0.22], [45.78, -0.22], [45.9, 0.2], [46.1, 0.22], [46.25, 0.12], [46.7, 0.1]]);

// wobble that grows on each beat of the copy, then fades out as the teeter takes over
const hWobAmp = (t) => 0.04 + 0.16 * E.smoothstep(COPY, 45.4, t);
const hWobFade = (t) => (t < COPY ? 0 : 1 - E.smoothstep(45.3, 45.45, t));
const hWob = (t) => hWobAmp(t) * Math.sin(2 * Math.PI * 1.6 * (t - COPY)) * hWobFade(t);
const hWobSide = (t) => hWobAmp(t) * Math.cos(2 * Math.PI * 1.6 * (t - COPY)) * hWobFade(t);
const hLean = (t) => hTeeter(t) + hWob(t) + 0.02 * E.noise1(t * 0.6, 31);
const hTilt = (t) => hTeeterSide(t) + hWobSide(t);

// fast alternating arm whirl while it teeters and falls
const hWhirlAmp = (t) => 0.5 * E.smoothstep(45.45, 45.75, t) * (t < TOP ? 1 : Math.exp(-4.5 * (t - TOP)));
const hShiver = (t) => (t >= COPY && t < 45.8 ? 0.6 : t >= 45.8 && t < TOP ? 0.9 : 0);
const hEyes = (t) => (t < COPY ? 'open' : t < 45.8 ? 'focus' : t < TOP ? 'wide' : t < 47.45 ? 'dizzy' : t < 47.7 ? 'open' : 'focus');
const hMouth = (t) => (t < COPY ? 'none' : t < 45.8 ? 'o' : t < TOP ? 'open' : t < 47.45 ? 'o' : t < 47.7 ? 'open' : 'smile');
const hLook = (t) => (t < COPY ? [0, 0.6] : t < TOP ? [0, 0.8] : [0, 0]);
// tiptoes on the copy (a little hop), gone by the teeter
const hTiptoe = (t) => 0.02 * E.smoothstep(COPY, COPY + 0.15, t) * (1 - E.smoothstep(45.7, 45.85, t));

function haikuPose(t, hatOn) {
  const w = hWhirlAmp(t);
  const th = 2 * Math.PI * 3 * (t - 45.45);
  const blinkSit = pulse(t, 47.5, 1, 0.16);
  return {
    pos: HA,
    rotY: 0.04 * E.noise1(t * 0.5, 33),
    squash: hSquash(t) + pulse(t, 45.0, -0.04, 0.2) + pulse(t, 45.6, -0.04, 0.2),
    lean: hLean(t),
    tilt: hTilt(t) + (t >= UP ? E.wobble(t, UP, 2.2, 4) * 0.12 : 0),
    hop: hTiptoe(t) + E.hop(t, TOP, TOP + 0.26, 0.07),
    armL: { up: hUp(t) + w * Math.cos(th), fwd: 0.8 * w * Math.sin(th) },
    armR: { up: hUp(t) + w * Math.cos(th + Math.PI), fwd: 0.8 * w * Math.sin(th + Math.PI) },
    eyes: hEyes(t),
    mouth: hMouth(t),
    look: hLook(t),
    blush: E.prog(t, 47.75, 47.98) * 0.7,
    shiver: hShiver(t),
    blink: Math.max(E.autoBlink(t, 3), blinkSit),
    hat: hatOn,
  };
}

// ---------------------------------------------------------------- hat (world-space top half)
const arc = (a, b, k, H) => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k + 4 * H * k * (1 - k),
  a[2] + (b[2] - a[2]) * k,
];
const hatTopFor = (t, cast) => {
  if (t >= POP && t < LAND) {
    cast.haiku.pose(haikuPose(POP, false));
    const h = cast.haiku.anchor('head');
    const k = E.prog(t, POP, LAND);
    return { attached: false, pos: arc([h[0], h[1] + HAT_ON_HEAD, h[2]], HAT_LAND, k, 0.55), rot: [Math.PI * k, 0, -0.17 + 0.32 * k + 0.5 * Math.sin(Math.PI * k)] };
  }
  if (t >= LAND && t < UP) {
    const bounce = 0.03 * Math.abs(E.wobble(t, LAND, 3, 6));
    return { attached: false, pos: [HAT_LAND[0], HAT_LAND[1] + bounce, HAT_LAND[2]], rot: [Math.PI, 0, 0.15] };
  }
  if (t >= UP && t < HOME) {
    cast.haiku.pose(haikuPose(t, false));
    const h = cast.haiku.anchor('head');
    const k = E.prog(t, UP, HOME);
    return { attached: false, pos: arc(HAT_LAND, [h[0], h[1] + HAT_ON_HEAD, h[2]], k, 0.3), rot: [Math.PI * (1 - k), 0, 0.15 - 0.32 * k + 0.4 * Math.sin(Math.PI * k)] };
  }
  return null;
};

// ---------------------------------------------------------------- camera: low, near Haiku's height, looking up
// a slow push toward Haiku through the topple and sit-up
const camPos = trk([[43.2, [-0.35, 0.36, 3.2]], [46.0, [-0.35, 0.36, 3.2]], [47.6, [-0.42, 0.34, 2.8], 'inOutSine'], [48.0, [-0.42, 0.34, 2.75]]]);
const camTgt = trk([[43.2, [-0.1, 0.7, -0.8]], [46.0, [-0.1, 0.7, -0.8]], [47.6, [-0.2, 0.62, 0.0], 'inOutSine'], [48.0, [-0.2, 0.62, 0.0]]]);
const ropeRaise = trk([[LIFT, 0], [COPY, 0.35, 'inOutSine'], [PULL[1], 0.72, 'inOutSine'], [RISE, 1, 'outSine']]);

export default {
  id: 's08_toosmall',
  update(ctx) {
    const { t, cast, world, cam, emote, burst, post } = ctx;

    world.bunting.visible = true;
    world.bunting.raise = ropeRaise(t);

    cast.opus.pose(opusPose(t));
    cast.sonnet.pose(sonnetPose(t));

    // hat: on the head, or flying / lying in the world (world.hEgg.top takes over while it is off)
    const hatOn = t < POP || t >= HOME;
    const top = hatTopFor(t, cast);
    world.hEgg.top = top ?? { attached: false, pos: null, rot: [0, 0, 0] };

    cast.haiku.pose(haikuPose(t, hatOn));
    const hd = cast.haiku.anchor('head');
    const fc = cast.haiku.anchor('face');

    const cp = camPos(t);
    const ct = camTgt(t);
    const drift = 0.012 * E.noise1(t * 0.7, 41);
    const pos = [cp[0] + drift, cp[1] + 0.008 * E.noise1(t * 0.6, 42), cp[2]];
    const focus = Math.hypot(fc[0] - pos[0], fc[1] - pos[1], fc[2] - pos[2]);
    cam({
      pos,
      target: [ct[0] + 0.01 * E.noise1(t * 0.5, 43), ct[1], ct[2]],
      fov: 46,
      focus,
    });
    post.dof.aperture = 0.03;
    post.dof.maxBlur = 0.01;

    emote('sweat', 45.2, 1.0, [hd[0] + 0.09, hd[1] + 0.06, hd[2]], 0.8, 5);
    emote('dizzy', TOP + 0.05, 1.2, [hd[0], hd[1] + 0.12, hd[2]], 0.8, 3);
    const oh = cast.opus.anchor('head');
    emote('heart', 46.6, 1.0, [oh[0] + 0.2, oh[1] + 0.25, oh[2]], 1.4, 2);

    burst({ type: 'dust', t0: TOP, pos: [HA[0] + 0.05, 0.03, HA[2] - 0.45], count: 26, seed: 7, dur: 0.9, dir: [0, 0.6, -0.5], spread: 0.9, scale: 1.2 });
  },
};
