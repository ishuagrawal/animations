// s11_tada (bars 24-26): the payoff. Haiku zips in from frame right, brakes hard and flicks its hat up.
// Ta-da, one silent beat (the music is out, so everything holds), the cheer, then Opus scoops Haiku
// up onto its head. Continuity: Opus and Sonnet arrive 'wide'-eyed from the zoom shot.
import * as E from '../core/ease.js';
import { B, EV } from '../core/timeline.js';
import { walkPhase } from '../characters/clawd.js';

const SKID = EV.skid, TADA = EV.tada, HATL = EV.tada + 0.3, SIL = EV.silentBeat, CHEER = EV.cheer, SCOOP = EV.scoop;
const WALK0 = B(25, 1);          // Opus starts toward Haiku (60.6 s)
const HEAD = B(25, 3);           // Haiku lands on Opus's head (61.8 s)
const KICK = 57.92;              // Haiku's body passes the hat (x ~ 0.1) and flicks it up
const SKID_END = SKID + 0.45;    // hard stop
const SHOT_END = B(26, 0);
const HAT_CY = 0.548;            // hat centroid above Haiku's feet when worn (~9.97 u)
const HAT_HEAD_X = 0.0665;       // hat centre x when worn on the head (Haiku x + 0.3 u)

// Haiku's ground path: zip in from frame right, hard brake, and a swerve back toward the nest.
const skidX = E.track([[SKID, 2.2], [SKID_END, 0.05, 'outCubic']]);
const skidZ = E.track([[SKID, 1.95], [KICK, 1.9, 'linear'], [SKID_END + 0.1, 1.3, 'outQuad']]);
const groundPos = (t) => [skidX(t), 0, skidZ(t)];

// Squash: brake crouch -> stretch on ta-da -> pop -> settle. Impact squash when the hat lands.
const sqBase = E.track([
  [SKID, 0.12], [SKID + 0.3, 0.05, 'outQuad'], [TADA - 0.02, 0.02],
  [TADA, -0.15, 'outQuad'], [TADA + 0.12, 0.1, 'outBack'], [HATL, 0, 'inOutSine'],
]);
const impact = (t) => 0.12 * E.smoothstep(HATL - 0.08, HATL, t) * (1 - E.prog(t, HATL, HATL + 0.22))
  + 0.035 * E.wobble(t, HATL, 3.2, 7);
const skidSq = (t) => sqBase(t) + impact(t);

// Hop helper. list: [t0, dur, height, anticipation]. Crouch before, stretch on take-off, parabolic air,
// squash on landing. Returns the summed lift and squash.
function jumps(t, list) {
  let hop = 0, sq = 0;
  for (const [t0, dur, h, pre = 0.1] of list) {
    if (t >= t0 - pre && t < t0) sq += 0.18 * E.smoothstep(t0 - pre, t0, t);
    else if (t >= t0 && t < t0 + dur) {
      const k = (t - t0) / dur;
      hop += 4 * h * k * (1 - k);
      sq += -0.15 * (1 - E.smoothstep(0, 0.35, k));
    } else if (t >= t0 + dur && t < t0 + dur + 0.14) sq += 0.22 * (1 - (t - t0 - dur) / 0.14);
  }
  return { hop, sq };
}

// Haiku's feet: on the ground, then an arc up into Opus's hands and onto its head.
function haikuPos(t, head) {
  if (t < SCOOP) return groundPos(t);
  if (t >= HEAD) return head;
  const e = E.inOutSine(E.prog(t, SCOOP, HEAD));
  // The arc bulges toward the camera so Haiku stays in front of Opus's chest while it rises.
  return [E.lerp(0.05, head[0], e), E.lerp(0, head[1], e) + 1.2 * e * (1 - e), E.lerp(1.3, head[2], e) + 1.4 * e * (1 - e)];
}

// The hat: lying on the sand, kicked up in a high tumbling arc, then worn (world top hidden).
function hatTop(t) {
  if (t < KICK) return { attached: false, pos: [0.1, 0.1, 1.9], rot: [0, 0.6, 0] };
  if (t < HATL) {
    const k = E.prog(t, KICK, HATL);
    const endY = HAT_CY * (1 - skidSq(HATL));
    const y = E.lerp(0.1, endY, k) + 4 * 0.6 * k * (1 - k);
    return {
      attached: false,
      pos: [E.lerp(0.1, HAT_HEAD_X, k), y, E.lerp(1.9, 1.3, k)],
      rot: [-E.TAU * k, 0.6 * (1 - k), -0.17 * k],
    };
  }
  return { attached: false, pos: null, rot: [0, 0, 0] };
}

// ---- per-character curves (all keyed in global time) ----
const oPos = E.track([[WALK0, [-0.75, 0, 0.75]], [SCOOP, [-0.55, 0, 0.95], 'inOutSine']]);
const oDist = E.track([[WALK0, 0], [SCOOP, 0.283, 'inOutSine']]);
const oLegs = E.track([[WALK0, 0], [WALK0 + 0.1, 1], [SCOOP - 0.1, 1], [SCOOP, 0]]);
const oRot = E.track([
  [SKID, 0.5], [SKID + 0.15, 1.0, 'outQuad'], [CHEER - 0.001, 1.0], [CHEER + 0.2, 0, 'outBack'],
  [WALK0, 0], [SCOOP - 0.2, 0.9, 'inOutSine'], [HEAD + 0.1, 0.9], [SHOT_END, 0, 'inOutSine'],
]);
const oUp = E.track([
  [SKID, 0.3], [CHEER, 0.3], [CHEER + 0.1, 1.3, 'outBack'], [SCOOP - 0.2, 1.3],
  [SCOOP, -0.95, 'inOutSine'], [HEAD - 0.2, 1.2, 'outBack'],
]);
const oFwd = E.track([[SCOOP - 0.2, 0], [SCOOP, 1.2, 'outQuad'], [HEAD - 0.2, 0.35, 'inOutSine']]);
const oLean = E.track([[WALK0, 0], [SCOOP, 0.15, 'outQuad'], [HEAD, 0, 'inOutSine']]);
const oCrouch = E.track([[WALK0, 0], [SCOOP, 0.25, 'outQuad'], [HEAD - 0.3, -0.05, 'outBack'], [HEAD, 0, 'inOutSine']]);
const oLook = E.track([[SKID, [0.6, 0.1]], [CHEER, [0.6, 0.1]], [CHEER + 0.2, [0, 0.3], 'outQuad']]);
const oBlush = E.track([[CHEER, 0], [CHEER + 0.25, 1]]);
const oEyes = E.steps([[SKID, 'wide'], [CHEER, 'happy']]);
const oMouth = E.steps([[SKID, 'none'], [SIL, 'o'], [CHEER, 'open'], [CHEER + 0.9, 'smile']]);

const sRot = E.track([[SKID, 0.8], [SKID + 0.12, -0.6, 'outQuad'], [CHEER - 0.001, -0.6], [CHEER + 0.2, 0, 'outBack']]);
const sUp = E.track([[SKID, 0.3], [CHEER, 0.3], [CHEER + 0.1, 1.3, 'outBack']]);
const sBlush = E.track([[CHEER, 0], [CHEER + 0.25, 1]]);
const sEyes = E.steps([[SKID, 'wide'], [CHEER, 'happy']]);
const sMouth = E.steps([[SKID, 'none'], [SIL, 'o'], [CHEER, 'open'], [CHEER + 0.9, 'smile']]);

const hUpR = E.track([[SKID, 0.5], [TADA - 0.1, 0.5], [TADA, 1.3, 'outBack']]);
const hUpL = E.track([[SKID, 0.5], [TADA - 0.1, 0.5], [TADA + 0.067, 1.3, 'outBack']]);
const hLean = E.track([[SKID, -0.4], [SKID_END + 0.1, -0.45], [TADA + 0.1, 0, 'inOutSine']]);
const hBlush = E.track([[TADA, 0], [TADA + 0.3, 0.9]]);
const hShiver = E.track([[CHEER, 0], [CHEER + 0.05, 0.5], [HEAD, 0.5], [HEAD + 0.4, 0.2]]);
const hEyes = E.steps([[SKID, 'squint'], [TADA, 'happy']]);
const hMouth = E.steps([[SKID, 'open'], [CHEER + 0.5, 'smile']]);
const satTrack = E.track([[SKID, 1.1], [SIL, 1.1], [SIL + 0.02, 0.8], [CHEER, 0.8], [CHEER + 0.1, 1.3, 'outBack'], [CHEER + 0.8, 1.1]]);

export default {
  id: 's11_tada',
  update(ctx) {
    const { t, cast, world, post } = ctx;
    // The held beat: everything reads one frozen time, so nothing moves and no blink or breath.
    const silent = t >= SIL && t < CHEER;
    const tp = silent ? SIL : t;
    if (silent) ctx.freeze(SIL);
    const still = silent ? 0 : 1;
    const blink = (seed) => (silent ? 0 : E.autoBlink(t, seed));

    // ---- Opus: turns to Haiku, cheers, walks over and scoops ----
    const opus = cast.opus;
    const oj = jumps(tp, [[CHEER, 0.55, 0.24, 0], [CHEER + 0.6, 0.55, 0.24, 0.1]]);
    const oArms = { up: oUp(tp), fwd: oFwd(tp) };
    opus.pose({
      t: tp, pos: oPos(tp), rotY: oRot(tp), hop: oj.hop, squash: oj.sq + oCrouch(tp), lean: oLean(tp),
      armL: oArms, armR: oArms,
      legs: { phase: walkPhase(oDist(tp), opus.scale), amount: oLegs(tp) },
      eyes: oEyes(tp), look: oLook(tp), blink: blink(1), blush: oBlush(tp), mouth: oMouth(tp), breathe: still,
    });
    const head = opus.anchor('head');

    // ---- Sonnet: whips round to Haiku, springs up for every beat of the cheer ----
    const sonnet = cast.sonnet;
    const sj = jumps(tp, [
      [CHEER, 0.42, 0.36, 0], [CHEER + 0.6, 0.42, 0.36, 0.08], [SCOOP, 0.42, 0.3, 0.1],
      [HEAD, 0.42, 0.3, 0.1], [SHOT_END - 0.35, 0.5, 0.3, 0.1],
    ]);
    const sArms = { up: sUp(tp) };
    sonnet.pose({
      t: tp, pos: [0.85, 0, 0.9], rotY: sRot(tp), hop: sj.hop, squash: sj.sq,
      armL: sArms, armR: sArms, eyes: sEyes(tp), mouth: sMouth(tp), blush: sBlush(tp), blink: blink(2), breathe: still,
    });

    // ---- Haiku: ta-da, held, cheer, scooped up onto Opus's head ----
    const haiku = cast.haiku;
    const hj = jumps(tp, [[CHEER, 0.3, 0.14, 0], [CHEER + 0.6, 0.3, 0.14, 0.08]]);
    const hp = haikuPos(tp, head);
    const e = E.inOutSine(E.prog(tp, SCOOP, HEAD));
    let hs;
    if (tp < SCOOP) hs = skidSq(tp) + hj.sq;
    else if (tp < HEAD) hs = -0.12 * Math.sin(Math.PI * e);
    else hs = 0.15 * (1 - E.prog(tp, HEAD, HEAD + 0.25));
    haiku.pose({
      t: tp, pos: hp, hop: hj.hop, squash: hs, lean: hLean(tp),
      rotY: tp > SCOOP && tp < HEAD ? E.TAU * e : 0,
      armL: { up: hUpL(tp) }, armR: { up: hUpR(tp) },
      eyes: hEyes(tp), mouth: hMouth(tp), blush: hBlush(tp), shiver: hShiver(tp),
      blink: blink(3), breathe: still, hat: tp >= HATL,
    });

    // World: the hat in flight, then worn.
    world.hEgg.top = hatTop(tp);

    // ---- FX (declared every frame while alive) ----
    // Skid trail: dust and sand laid down along the path, then a puff at the stop.
    const trailEnd = Math.min(tp, SKID_END);
    for (let k = 0; SKID + k / 15 <= trailEnd; k++) {
      const s = SKID + k / 15, p = groundPos(s);
      ctx.burst({ type: 'dust', t0: s, pos: [p[0], 0.03, p[2]], count: 5, dur: 0.6, dir: [0.5, 0.3, 0], spread: 0.6, scale: 1.4, seed: k });
      ctx.burst({ type: 'sand', t0: s, pos: [p[0], 0.02, p[2]], count: 9, dur: 0.9, dir: [0.8, 0.9, 0.1], spread: 1.0, scale: 1.4, seed: k + 40 });
    }
    ctx.burst({ type: 'dust', t0: SKID_END, pos: [0.05, 0.03, 1.3], count: 14, dur: 0.7, dir: [0, 0.3, 0], spread: 0.8, scale: 1.8, seed: 99 });
    if (t >= TADA && t < TADA + 0.5) {
      ctx.burst({ type: 'sparkle', t0: TADA, pos: [0.05, 0.42, 1.3], count: 26, dur: 0.5, dir: [0, 0.6, 0], spread: 1.4, scale: 1.3, seed: 5 });
    }
    if (t >= CHEER && t < CHEER + 2.6) {
      ctx.burst({ type: 'confetti', t0: CHEER, pos: [-1.1, 0.9, 0.9], dir: [-1.3, 2.2, 0.2], count: 70, dur: 2.6, spread: 1.2, scale: 1.2, seed: 11 });
      ctx.burst({ type: 'confetti', t0: CHEER, pos: [1.2, 0.9, 0.9], dir: [1.3, 2.2, 0.2], count: 70, dur: 2.6, spread: 1.2, scale: 1.2, seed: 12 });
    }
    if (t >= HEAD && t < HEAD + 1.6) {
      ctx.burst({ type: 'confetti', t0: HEAD, pos: [head[0], head[1] + 0.5, head[2]], dir: [0, 2.0, 0], count: 36, dur: 1.6, spread: 0.8, scale: 1.0, seed: 13 });
    }
    if (t >= CHEER && t < CHEER + 1.6) ctx.emote('hearts3', CHEER, 1.6, [head[0], head[1] + 0.2, head[2]], 1.4, 1);
    if (t >= CHEER && t < CHEER + 1.0) {
      const sh = sonnet.anchor('head');
      ctx.emote('sparkle', CHEER, 1.0, [sh[0], sh[1] + 0.15, sh[2]], 1.0, 2);
    }
    if (t >= HEAD && t < HEAD + 1.2) {
      ctx.emote('heart', HEAD, 1.2, [hp[0], hp[1] + 0.2, hp[2]], 0.8, 3);
    }

    // ---- Post: the music drops out and the colour drains; the cheer pops it back with a flash ----
    post.grade.saturation = satTrack(t);
    post.flash = t >= CHEER ? 0.14 * (1 - E.prog(t, CHEER, CHEER + 0.2)) : 0;

    // ---- Camera: medium on the trio, slow push-in, and a tilt up to follow the scoop ----
    const push = E.inOutSine(E.prog(tp, SKID, SHOT_END));
    const tilt = E.inOutSine(E.prog(tp, WALK0, HEAD));
    const drift = [E.noise1(tp * 0.9, 31) * 0.008, E.noise1(tp * 0.7, 32) * 0.006];
    ctx.cam({
      pos: [0.2 + drift[0], 0.75 + 0.3 * tilt + drift[1], 5.3 - 0.3 * push],
      target: [-0.3 * tilt, 0.5 + 0.56 * tilt, 0.9],
      fov: 30,
    });
  },
};
