// s13_photo (bars 32–35, 76.8–84.0 s): the family photo with a self-timer. Sonnet sprints from the hug to the
// tripod, presses the button and scuttles back to the lineup. Haiku hops on every beep, then leaps onto
// Opus's head. From EV.flash on, every pose is evaluated at ta = EV.flash (and ctx.freeze), so the frame is a
// still that s14 reuses by calling this update() again with t = B(35,0) − 0.01.
import * as E from '../core/ease.js';
import { B, EV } from '../core/timeline.js';
import { walkPhase } from '../characters/clawd.js';

const T_SETUP = B(32, 0);          // 76.8  the hug from s12c ends; Sonnet sprints to the tripod
const T_PRESS = EV.tripodPress;    // 78.0  button press
const T_CUT = B(33, 0);            // 79.2  cut to the tripod's own view (the photo framing)
const T_LEAP = EV.haikuHop;        // 82.8  Haiku's big leap starts
const T_LAND = EV.flash - 0.1;     // 83.3  Haiku lands on Opus's head
const T_FREEZE = EV.flash;         // 83.4  the still photo; the flash fades from here

// Start positions match the end of s12c (the hug): Opus (−0.35, 2.2), Sonnet (0.7, 2.3), Haiku (0.26, 2.8).
const P_OPUS = [-0.75, 0, 1.6];    // photo spots
const P_SONNET = [0.45, 0, 1.75];
const P_HAIKU = [-0.15, 0, 2.2];   // in front of the gap between Opus and Sonnet (not behind Sonnet)
const LEAP_CTRL = [-0.45, 2.6, 1.4]; // Bezier control (x, z, y): the arc passes in front of Opus's face

// Photo framing: the tripod's own view. Fov 34 (not 30) so Haiku's hat on Opus's head stays in frame.
const PHOTO = { pos: [0, 0.75, 5.35], target: [0, 0.9, 1.7], fov: 34, focus: 3.4 };

// Camera: over Sonnet's shoulder at the tripod, dollying in a little.
const setupPos = E.track([[T_SETUP, [2.1, 1.5, 9.2]], [T_CUT, [1.5, 1.3, 8.6], 'inOutSine']]);
const setupTgt = E.track([[T_SETUP, [0.1, 0.8, 5.5]], [T_CUT, [0.05, 0.8, 5.3], 'inOutSine']]);

// Sonnet: sprints around Haiku to the tripod (76.8–77.8), turns to face it (77.8–78.0), presses (78.0),
// scuttles around the tripod's far side (78.3–79.0), then slides into the lineup (79.0–79.9) and turns to camera.
// Keys are path points in XZ. Legs use cumulative path length / 0.6 m per cycle (walkPhase at scale 1).
const sonX = E.track([[T_SETUP, 0.7], [77.2, 1.15, 'linear'], [77.6, 0.95, 'linear'], [77.8, 0.4, 'inOutSine'], [78.0, 0.4, 'linear'], [78.3, 0.85, 'inQuad'], [79.0, 0.65, 'linear'], [79.9, P_SONNET[0], 'outCubic']]);
const sonZ = E.track([[T_SETUP, 2.3], [77.2, 3.8, 'linear'], [77.6, 5.5, 'linear'], [77.8, 5.95, 'inOutSine'], [78.0, 5.95, 'linear'], [78.3, 5.55, 'inQuad'], [79.0, 3.4, 'linear'], [79.9, P_SONNET[2], 'outCubic']]);
const sonYaw = E.track([[T_SETUP, 0.15], [77.6, 0, 'linear'], [77.8, 0, 'linear'], [78.0, Math.PI, 'inOutSine'], [78.3, 2.3, 'inOutSine'], [79.0, 3.2, 'linear'], [79.2, 3.2, 'linear'], [79.7, Math.PI * 2, 'inOutSine'], [80.5, Math.PI * 2, 'linear']]);
const sonLean = E.track([[T_SETUP, 0.12], [78.0, 0.25, 'inOutSine'], [78.3, 0.2, 'linear'], [79.0, 0.22, 'linear'], [79.6, -0.14, 'outSine'], [80.2, 0, 'outSine']]);
const sonLegs = E.track([[T_SETUP, 0], [77.2, walkPhase(1.57, 1), 'linear'], [77.6, walkPhase(3.28, 1), 'linear'], [77.8, walkPhase(3.99, 1), 'linear'], [78.0, walkPhase(3.99, 1), 'linear'], [78.3, walkPhase(4.59, 1), 'linear'], [79.0, walkPhase(6.75, 1), 'linear'], [79.9, walkPhase(8.41, 1), 'outCubic']]);
const sonUpR = E.track([[T_SETUP, -0.2], [77.6, -0.2, 'linear'], [77.9, -0.05, 'linear'], [78.02, 0.55, 'outCubic'], [78.3, 0.5, 'linear'], [78.8, -0.1, 'inOutSine'], [79.9, 0.2, 'outSine'], [80.6, 1.25, 'outBack']]);
const sonFwdR = E.track([[T_SETUP, 0.5], [77.6, 0.5, 'linear'], [77.9, 0.9, 'linear'], [78.02, 1.7, 'outCubic'], [78.3, 1.5, 'linear'], [78.8, 0.2, 'inOutSine'], [80.6, 0.3, 'linear']]);
const sonFwdL = E.track([[T_SETUP, 0.5], [77.6, 0.5, 'linear'], [77.9, 0.9, 'linear'], [78.8, 0.8, 'linear'], [79.9, 0.15, 'outSine']]);
const sonBlush = E.track([[79.9, 0], [80.6, 0.6, 'outSine']]);

// Opus: walks (76.8–78.4) to his photo spot, eyes closed→open→happy. His right arm (+X, the side facing Sonnet)
// drapes over Sonnet's shoulder between 81.0 and 81.8. A small head tilt toward Sonnet.
const opuX = E.track([[T_SETUP, -0.35], [78.4, P_OPUS[0], 'inOutSine'], [T_FREEZE, P_OPUS[0], 'linear']]);
const opuZ = E.track([[T_SETUP, 2.2], [78.4, P_OPUS[2], 'inOutSine'], [T_FREEZE, P_OPUS[2], 'linear']]);
const opuLegs = E.track([[T_SETUP, 0], [78.4, walkPhase(0.72, 1.6), 'inOutSine'], [T_FREEZE, walkPhase(0.72, 1.6), 'linear']]);
const opuLegsAmt = E.track([[T_SETUP, 0.6], [78.4, 0.6, 'linear'], [78.5, 0, 'linear']]);
const opuUpR = E.track([[T_SETUP, -0.25], [81.0, -0.25, 'linear'], [81.8, 0.3, 'inOutSine'], [T_FREEZE, 0.3, 'linear']]);
const opuFwdR = E.track([[T_SETUP, 0], [81.0, 0, 'linear'], [81.8, 0.5, 'inOutSine'], [T_FREEZE, 0.5, 'linear']]);
const opuTilt = E.track([[80.4, 0], [81.8, -0.03, 'inOutSine'], [T_FREEZE, -0.03, 'linear']]);
const opuBlush = E.track([[80.0, 0], [80.6, 0.6, 'outSine']]);
const hBlush = E.track([[T_LEAP + 0.2, 0], [T_LAND + 0.1, 0.6, 'outSine']]);

// Haiku's beep hops: crouch, hop, landing squash. Beeps 6 and 7 are quick; the 8th beep is the big leap.
const BH = { lift: 0, sq: 0, arm: 0 };
function beepHop(t) {
  BH.lift = 0; BH.sq = 0; BH.arm = 0;
  for (let i = 0; i < 7; i++) {
    const b = EV.timerBeeps[i];
    const d = i >= 6 ? 0.26 : 0.3;
    const h = i >= 6 ? 0.12 : 0.16;
    if (t >= b - 0.08 && t < b) BH.sq += 0.18 * E.prog(t, b - 0.08, b);      // anticipation crouch
    if (t >= b && t < b + d) {
      BH.lift = Math.max(BH.lift, E.hop(t, b, b + d, h));
      BH.arm = Math.max(BH.arm, Math.sin(Math.PI * E.prog(t, b, b + d)));
    }
    BH.sq += 0.2 * E.wobble(t, b + d, 3, 8);                                 // landing squash
  }
  if (t >= T_LEAP - 0.1 && t < T_LEAP) BH.sq += 0.22 * E.prog(t, T_LEAP - 0.1, T_LEAP); // crouch for the leap
  return BH;
}

// Lamp on the tripod: steady red after the press, and a short full blink at each beep.
function lampAt(t) {
  let lamp = t >= T_PRESS && t < T_CUT ? 0.35 : 0;
  for (const b of EV.timerBeeps) if (t >= b && t < b + 0.15) lamp = 1;
  return lamp;
}

const legsAmt = (t) => (t < 77.5 ? 1 : t < 77.7 ? 1 - E.prog(t, 77.5, 77.7) : t < 78.0 ? 0 : t < 79.6 ? E.prog(t, 78.0, 78.15) : 1 - E.prog(t, 79.6, 80.0));
const addY = (p, dy) => [p[0], p[1] + dy, p[2]];

export default {
  id: 's13_photo',
  update(ctx) {
    const { cast, post, world, t } = ctx;
    if (t >= T_FREEZE) ctx.freeze(T_FREEZE);       // freeze-frame: world, FX and breathing hold at the flash
    const ta = Math.min(t, T_FREEZE);              // every animated value is evaluated at ta

    // ---- camera: over-the-shoulder during setup, then the locked-off tripod view (a tripod has no handheld)
    if (ta < T_CUT) {
      ctx.cam({ pos: setupPos(ta), target: setupTgt(ta), fov: 30 });
    } else {
      ctx.cam({ pos: PHOTO.pos, target: PHOTO.target, fov: PHOTO.fov, focus: PHOTO.focus });
    }

    // ---- tripod: visible during setup; from the cut the camera IS the tripod, so hide it
    world.tripod.visible = ta < T_CUT;
    world.tripod.blink = lampAt(ta);
    world.tripod.flash = t >= T_FREEZE ? 1 - E.prog(t, T_FREEZE, T_FREEZE + 0.25) : 0;
    post.flash = t >= T_FREEZE ? 1 - E.prog(t, T_FREEZE, T_FREEZE + 0.25) : 0;

    // ---- Opus (his head is Haiku's anchor, so pose him first)
    const opuSq = 0.04 * E.wobble(ta, T_LAND, 2.5, 5);   // a small dip when Haiku lands
    cast.opus.pose({
      pos: [opuX(ta), 0, opuZ(ta)],
      rotY: 0.05 * E.noise1(ta * 0.5, 1),
      squash: opuSq,
      tilt: opuTilt(ta) + 0.012 * E.noise1(ta * 0.4, 5),
      legs: { phase: opuLegs(ta), amount: opuLegsAmt(ta) },
      armR: { up: opuUpR(ta), fwd: opuFwdR(ta) },
      armL: { up: -0.2, fwd: 0.1 },
      eyes: ta < 77.0 ? 'closed' : ta < 80.4 ? 'open' : 'happy',
      blink: E.autoBlink(ta, 1),
      blush: opuBlush(ta),
    });
    const headL = cast.opus.anchor('head');

    // ---- Sonnet: sprints, fiddles, presses the timer, scuttles, slides in, turns, then waves
    const hopS = E.hop(ta, 79.9, 80.4, 0.07);
    const wave = 0.2 * E.prog(ta, 80.6, 81.0) * Math.sin((ta - 80.6) * 6.5);
    cast.sonnet.pose({
      pos: [sonX(ta), hopS, sonZ(ta)],
      rotY: sonYaw(ta),
      lean: sonLean(ta),
      squash: 0.15 * E.wobble(ta, 79.9, 3, 6),
      tilt: 0.02 * E.noise1(ta * 0.6, 2),
      armR: { up: sonUpR(ta) + wave, fwd: sonFwdR(ta) },
      armL: { up: -0.15, fwd: sonFwdL(ta) },
      legs: { phase: sonLegs(ta), amount: legsAmt(ta) },
      eyes: ta < 77.0 ? 'closed' : ta < 78.3 ? 'open' : ta < 80.0 ? 'wide' : 'happy',
      blink: E.autoBlink(ta, 2),
      blush: sonBlush(ta),
    });
    if (ta >= 80.2) ctx.emote('heart', 80.2, 1.0, addY(cast.sonnet.anchor('head'), 0.15), 1.0, 2);

    // ---- Haiku: scoots in front of the family, beep hops, then the leap onto Opus's head
    const bh = beepHop(ta);
    const bhArm = beepHop(ta - 0.07).arm;            // arms lag the body by ~2 frames
    let hx = P_HAIKU[0], hz = P_HAIKU[2], hy = bh.lift;
    if (ta < 78.9) {                                 // scoot from the hug spot to the lineup (78.2–78.9 hop)
      const sc = E.prog(ta, 78.2, 78.9);
      hx = E.lerp(0.26, P_HAIKU[0], sc);
      hz = E.lerp(2.8, P_HAIKU[2], sc);
      hy = E.hop(ta, 78.2, 78.9, 0.25);
    }
    let hsq = bh.sq, hyaw = 0, harm = 0.15 + 1.2 * bhArm;
    if (ta >= T_LEAP) {
      const k = E.prog(ta, T_LEAP, T_LAND);
      const a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k;
      hx = a * P_HAIKU[0] + b * LEAP_CTRL[0] + c * headL[0];
      hz = a * P_HAIKU[2] + b * LEAP_CTRL[1] + c * headL[2];
      hy = b * LEAP_CTRL[2] + c * headL[1];
      hsq = -0.18 * Math.sin(Math.PI * k) + 0.28 * E.wobble(ta, T_LAND, 3, 6); // stretch in the air, squash on landing
      hyaw = 2 * Math.PI * E.inOutSine(k);                                     // one full flip
      harm = 0.2 + 1.15 * E.outSine(k);                                        // arms up through the leap
    }
    const haikuEyes = ta < 77.2 ? 'closed' : ta < T_LEAP + 0.2 ? (ta < T_CUT ? 'open' : 'focus') : 'happy';
    cast.haiku.pose({
      pos: [hx, hy, hz],
      rotY: hyaw,
      squash: hsq,
      armR: { up: harm, fwd: 0.05 },
      armL: { up: harm, fwd: 0.05 },
      eyes: haikuEyes,
      blink: E.autoBlink(ta, 3),
      blush: hBlush(ta),
    });
    if (ta >= T_LAND) ctx.emote('sparkle', T_LAND, 0.9, addY(cast.haiku.anchor('head'), 0.15), 0.9, 4);
  },
};
