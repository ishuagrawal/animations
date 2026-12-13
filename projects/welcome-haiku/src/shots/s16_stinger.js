// s16_stinger · bars 38–43 (91.2–103.2 s) · night. The post-credits tease: a new family member is coming.
// 91.2–93.0 fades up from black. The family sleeps in a heap by the nest: Opus reclines, Sonnet slumps
// against its side, tiny Haiku curls on Opus's belly. EV.leafLift: a breeze peels the palm-leaf blanket off
// the Fable egg and the wide pushes in. EV.glow: cut to a low shot, "FABLE 5.5" in the sand in the foreground
// with the glowing egg behind it. EV.haikuWakes: cut to Haiku opening its eyes. EV.crackLight: a golden
// zig-zag crack close-up with a sparkle burst. EV.blackout: hard cut to black. EV.soonText: "soon." fades in,
// holds, fades out by 103.0.
import * as E from '../core/ease.js';
import { EV } from '../core/timeline.js';

const { track, steps, prog, smoothstep, autoBlink, noise1, TAU } = E;

const HEART_GAP = 1.2;              // heartbeat period (s), synced to EV.glow
const GLOW_BURSTS = [0, 1, 2, 3, 4, 5].map((k) => ({ t0: EV.glow + k, seed: k + 3 }));
const ZZZ_T0 = [92.0, 94.2];        // zzz starts; each re-declared per frame while alive
const WRIT_C = [1.6, 0.02, 1.4];    // centre of "FABLE 5.5" in the sand (home.js, moved off the nest rim)
const CRACK_P = [0.6, 0.62, 0.22];  // a point on the zig-zag crack, on the Fable egg's front

// Camera. Four cuts: wide (to EV.glow), low FABLE shot (to EV.haikuWakes), medium (to EV.crackLight), close-up.
const wideP = track([[91.2, [2.2, 1.05, 6.2]], [EV.glow, [2.0, 1.0, 5.5], 'inOutSine']]);
const wideT = track([[91.2, [-0.7, 0.7, -0.1]], [EV.glow, [-0.5, 0.66, -0.1], 'inOutSine']]);
const fableP = track([[EV.glow, [2.3, 1.55, 3.35]], [EV.haikuWakes, [2.15, 1.45, 3.1], 'inOutSine']]);
const fableT = track([[EV.glow, [1.2, 0.3, 0.6]], [EV.haikuWakes, [1.15, 0.3, 0.55], 'inOutSine']]);
const medP = track([[EV.haikuWakes, [0.9, 1.0, 4.5]], [EV.crackLight, [0.8, 0.98, 4.1], 'inOutSine']]);
const medT = track([[EV.haikuWakes, [-0.75, 0.65, 0.75]], [EV.crackLight, [-0.65, 0.66, 0.65], 'inOutSine']]);
const closeP = track([[EV.crackLight, [0.9, 0.8, 1.95]], [EV.blackout, [0.87, 0.76, 1.7], 'inOutSine']]);
const closeT = track([[EV.crackLight, [0.6, 0.6, -0.25]], [EV.blackout, [0.6, 0.6, -0.2], 'inOutSine']]);

// Post: fade up from black, bloom (never above 0.4), black from the hard cut onward.
const fadeIn = track([[92.4, 1], [93.0, 0, 'inOutSine'], [EV.blackout, 0]]);
const bloom = track([[91.2, 0.3], [EV.blackout, 0.3]]);   // never above 0.4

// World drivers.
const gust = track([[92.6, 0], [93.8, 0.4, 'inOutSine'], [95.0, 0.4], [96.4, 0, 'inOutSine'], [100.8, 0]]);
const leafLift = track([[EV.leafLift, 0], [94.9, 1, 'inOutSine'], [103.2, 1]]);   // blanket fully gone by 94.9
const fEggGlow = track([[EV.glow, 0], [95.4, 0.45, 'outSine'], [96.8, 0.75, 'inOutSine'], [103.2, 0.75]]);
const fEggCrack = track([[EV.crackLight, 0], [98.7, 1, 'outSine'], [103.2, 1]]);

// Opus (lying back on the sand, belly up), Sonnet (slumped against Opus), Haiku (curled on Opus's belly).
const OPUS_POS = [-1.5, 0.05, 1.1];
const OPUS_YAW = 0.45;         // turned toward the camera so the sleeping face reads
const OPUS_LEAN = -0.3;        // slumped back into the sand, belly facing the sky
const SONNET_POS = [-0.6, 0, 0.75];

// Haiku's belly anchor from Opus's chest: its feet sit on the front face (tilt 21° from horizontal).
const haikuRotY = track([[91.2, 0], [95.9, 0], [96.9, 0.5, 'inOutSine'], [97.9, 2.0, 'inOutSine'], [100.8, 2.0]]);
const haikuLook = track([[EV.haikuWakes, [0, 0]], [97.2, [0.8, 0.2], 'inOutSine'], [100.8, [0.8, 0.2]]]);
const haikuLean = track([[91.2, 0.35], [95.9, 0.35], [96.9, 0.0, 'outSine'], [100.8, 0.0]]);
const haikuSquash = track([[91.2, 0.2], [95.9, 0.2], [96.9, -0.02, 'outBack'], [100.8, -0.02]]);
const haikuArmUp = track([[91.2, -0.6], [95.9, -0.6], [96.7, 1.0, 'outBack'], [97.6, 0.2, 'inOutSine'], [100.8, 0.2]]);
const haikuArmFwd = track([[91.2, 0.9], [95.9, 0.9], [96.7, 0.0, 'inOutSine'], [100.8, 0.0]]);
const haikuEyes = steps([[0, 'sleep'], [EV.haikuWakes - 0.04, 'open'], [96.3, 'wide'], [100.8, 'wide']]);
const haikuBlush = track([[91.2, 0.5], [96.3, 0.5], [97.2, 0.9, 'outSine'], [100.8, 0.9]]);

// Heartbeat: a soft double-thump every 1.2 s from EV.glow until the crack, slowly louder.
const bump = (x) => (x <= 0 ? 0 : (x / 0.06) * Math.exp(1 - x / 0.06));
function heartbeat(t) {
  if (t < EV.glow || t >= EV.crackLight) return 0;
  const tau = t - EV.glow;
  const p = tau % HEART_GAP;
  const amp = 0.55 + 0.45 * Math.min(1, tau / 3.6);
  return amp * Math.max(bump(p), 0.85 * bump(p - 0.18));
}

// Breathing: a slow, deep squash cycle (about 5 s), phase-offset per character.
const breath = (t, phase, amp) => amp * Math.sin((t / 5.0) * TAU + phase);

// "soon.": fades in over 0.6 s from EV.soonText, holds, fades out 102.4 → 103.0 (black until the shot ends).
const soonK = (t) => smoothstep(EV.soonText, EV.soonText + 0.6, t) * (1 - smoothstep(102.4, 103.0, t));

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export default {
  id: 's16_stinger',
  update(ctx) {
    const { t, world, post, cast, overlay, cam, emote, burst } = ctx;

    // ---- world: night, dim bunting, no lanterns, dim castle windows ----
    world.lanterns = 0;
    world.bunting.lights = 0.35;
    world.castle.windows = 0.4;
    world.gust = gust(t);
    world.leaf.lift = leafLift(t);
    world.fEgg.glow = fEggGlow(t);
    world.fEgg.crack = fEggCrack(t);
    world.fEgg.pulse = heartbeat(t);

    // ---- post: fade, bloom, exposure, cut to black ----
    post.fade.amount = t >= EV.blackout ? 1 : fadeIn(t);
    post.bloom.strength = bloom(t);
    post.exposure = t >= EV.crackLight ? 0.95 : 1.0;
    if (t >= EV.crackLight) { post.grade.saturation = 1.22; post.grade.contrast = 1.12; }   // gold reads as gold, not haze
    post.grade.vignette = 0.36;

    // ---- camera ----
    const drift = (k) => [noise1(t * 1.7, 11 + k) * 0.008, noise1(t * 1.3, 21 + k) * 0.006, noise1(t * 1.5, 31 + k) * 0.006];
    let P, T, fov, k, focus = null;
    if (t < EV.glow) {
      P = wideP(t); T = wideT(t); fov = 34; k = 0;
    } else if (t < EV.haikuWakes) {
      // low FABLE shot: the sand writing in the foreground, the egg glowing behind it; focused on the letters
      P = fableP(t); T = fableT(t); fov = 40; k = 1;
      focus = dist(P, WRIT_C);
      post.dof.aperture = 0.007;
    } else if (t < EV.crackLight) {
      P = medP(t); T = medT(t); fov = 28; k = 3;
    } else {
      // close-up on the crack: a little further back so the curve and filigree read; focused on the crack
      P = closeP(t); T = closeT(t); fov = 30; k = 5;
      focus = dist(P, CRACK_P);
      post.dof.aperture = 0.012;
    }
    const d = drift(k);
    cam({ pos: [P[0] + d[0], P[1] + d[1], P[2] + d[2]], target: T, fov, focus });

    // ---- Opus: reclined on its back, asleep ----
    const br = breath(t, 0, 0.05);
    cast.opus.pose({
      pos: OPUS_POS, rotY: OPUS_YAW, lean: OPUS_LEAN, squash: br,
      eyes: 'sleep', blink: 0, blush: 0.6, mouth: 'none',
      armL: { up: -0.15, fwd: 0.15 }, armR: { up: -0.15, fwd: 0.15 },
    });

    // ---- Sonnet: slumped against Opus's side, asleep ----
    cast.sonnet.pose({
      pos: SONNET_POS, rotY: 1.4, tilt: 0.2, lean: 0.05, squash: 0.12 + breath(t, 1.3, 0.05),
      eyes: 'sleep', blink: 0, blush: 0.4,
      armL: { up: -0.5, fwd: 0.4 }, armR: { up: -0.2, fwd: 0.6 },
    });

    // ---- Haiku: curled on Opus's belly; wakes at EV.haikuWakes and turns to the egg ----
    const belly = cast.opus.anchor('chest');
    const awake = t >= EV.haikuWakes;
    const haikuBlinkAmt = awake && t >= 96.3 ? autoBlink(t, 3) : t >= EV.haikuWakes ? 0.7 * (1 - prog(t, EV.haikuWakes, 96.3)) : 0;
    cast.haiku.pose({
      pos: [belly[0] - 0.02, belly[1] - 0.42, belly[2] + 0.1],   // lap, below Opus's face
      rotY: haikuRotY(t), lean: haikuLean(t), squash: haikuSquash(t) + breath(t, 2.1, 0.05),
      armL: { up: haikuArmUp(t), fwd: haikuArmFwd(t) }, armR: { up: haikuArmUp(t), fwd: haikuArmFwd(t) },
      eyes: haikuEyes(t), blink: haikuBlinkAmt, blush: haikuBlush(t), look: haikuLook(t),
      hat: true,
    });

    // ---- emotes and bursts (declared every frame while alive) ----
    const oHead = cast.opus.anchor('head');
    for (const t0 of ZZZ_T0) {
      if (t >= t0 && t < t0 + 2.6 && t < 96.2) emote('zzz', t0, 2.6, [oHead[0] + 0.18, oHead[1] + 0.3, oHead[2]], 1.4, 2);
    }
    if (t >= 96.3 && t < 97.2) emote('sparkle', 96.3, 0.9, [cast.haiku.anchor('head')[0] + 0.1, cast.haiku.anchor('head')[1] + 0.2, cast.haiku.anchor('head')[2]], 0.6, 4);
    if (t >= 96.6 && t < 97.8) emote('question', 96.6, 1.2, [cast.haiku.anchor('head')[0] + 0.1, cast.haiku.anchor('head')[1] + 0.22, cast.haiku.anchor('head')[2]], 0.8, 0);
    for (const g of GLOW_BURSTS) {
      if (t >= g.t0 && t < g.t0 + 3.2) {
        burst({ type: 'glowmotes', t0: g.t0, pos: [0.6, 0.05, -0.35], count: 36, seed: g.seed, dur: 3.2, dir: [0, 1, 0], spread: 0.55, scale: 1 });
      }
    }
    if (t >= EV.crackLight && t < EV.crackLight + 1.2) {
      burst({ type: 'sparkle', t0: EV.crackLight, pos: CRACK_P, count: 24, seed: 7, dur: 1.2, dir: [0, 0.35, 0.2], spread: 0.3, scale: 0.9 });
    }

    // ---- caption ----
    if (t >= EV.soonText) overlay.caption('soon.', soonK(t));
  },
};
