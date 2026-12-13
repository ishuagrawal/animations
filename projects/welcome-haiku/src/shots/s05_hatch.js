// s05_hatch — bars 10–14 (24.0–33.6 s). Haiku hatches: three cracks on the beat, four legs pop out,
// a four-step toddle to the HATCH spot, the POP, the eggshell hat lands, and Haiku's first look around.
// HARD RULE: the egg (then Haiku) is never occluded and stays inside the central third of the frame.
// The siblings are background reaction faces, further from the camera than the egg, peeking in at the sides.
import * as E from '../core/ease.js';
import { EV } from '../core/timeline.js';
import { HATCH_OFFSET } from '../world/index.js';

const EX = -0.35, EZ = 0.1;                       // egg rest position (ANCHORS.hEgg)
const LIFT = 0.08;                                // egg lift that shows Haiku's legs under the shell
const K_IN = 0.6;                                 // Haiku's root scale while tucked in the shell (springs to 1 on the POP); narrower than the shell's bowl
const STEP = 0.3;                                 // seconds per toddle step
const STEP_XZ = [HATCH_OFFSET[0] / 4, HATCH_OFFSET[2] / 4]; // four steps carry the egg from rest to the HATCH spot
const TOP_C = 0.36;                               // top-half centroid above the egg base (0.46 m egg * 0.78)
const HAT_C = 0.54;                               // top-half centroid once it sits on Haiku's head
const CR = [EV.crack1, EV.crack2, EV.crack3];
const LEGS = [0, 1, 2, 3].map((i) => EV.legsOut + i * 0.06); // four pips, 60 ms apart
const TD = EV.toddle;
const POP = EV.pop, HATCH = EV.hatLand, LAND = POP + 0.42;
const SIGN = [1, -1, 1, -1];
const CAM_CUT_B = EV.legsOut;                     // hard cut: cracks -> legs and toddle
const CAM_C0 = POP + 0.3;                         // camera leaves (b) after the pop has started
const CAM_C1 = 32.3;                              // close-up reached

// Siblings: crouched, leaning in, behind the egg (-z of it) at the left and right of the frame.
const OP = [-1.2, -1.2], OP_ROT = 0.6, OP_SQ = 0.4;   // eyes sit at the left edge, beside the egg
const SO = [0.25, -1.5], SO_ROT = -0.35, SO_SQ = 0.5; // crouched: eyes sit at the right edge, beside the egg

const sm = (a, b, t) => E.smoothstep(a, b, t);
const pulse = (t, a, d) => Math.sin(Math.PI * E.prog(t, a, a + d)); // 0 outside [a, a+d], peaks mid-way
const kick = (t, t0, amp, decay) => (t < t0 ? 0 : amp * Math.exp(-decay * (t - t0)));
const stepsTaken = (t) => { let s = 0; for (const t0 of TD) s += sm(t0, t0 + STEP, t); return s; }; // 0..4

function crackLevel(t) {
  return 0.33 * sm(CR[0], CR[0] + 0.1, t) + 0.33 * sm(CR[1], CR[1] + 0.1, t) + 0.34 * sm(CR[2], CR[2] + 0.1, t);
}
function flinchLevel(t) { let f = 0; for (const c of CR) f += pulse(t, c, 0.3); return Math.min(1, f); }
function bounce(t) { let b = 0; for (const t0 of TD) b += pulse(t, t0, STEP); return b; } // siblings bob on each step
// Egg lift: four pips reveal the legs, a tiny hop per pip, a small bounce per toddle step, then the POP drops it.
function eggLift(t) {
  let f = 0, h = 0;
  for (const t0 of LEGS) { f += sm(t0, t0 + 0.05, t) / 4; h += E.hop(t, t0, t0 + 0.2, 0.02); }
  for (const t0 of TD) h += E.hop(t, t0, t0 + STEP, 0.012);
  return (LIFT * f + h) * (1 - sm(POP, POP + 0.2, t));
}
// Side-to-side rocking on each step (alternating sides), and a little forward lean into each step.
function rock(t) { let r = 0; TD.forEach((t0, i) => { r += SIGN[i] * 0.12 * pulse(t, t0, STEP); }); return r; }
function stepLean(t) { let r = 0; for (const t0 of TD) r += 0.07 * pulse(t, t0, STEP); return r; }
function eggWobble(t) {
  let w = (0.006 + 0.01 * crackLevel(t)) * Math.sin(E.TAU * 2.6 * t); // trembles between cracks
  w += 0.06 * sm(TD[3] + STEP, POP, t) * Math.sin(E.TAU * 6 * t);     // rattles before the POP
  for (const c of CR) w += 0.12 * E.wobble(t, c, 14, 9);              // crack shake (~0.08 s)
  return w + rock(t) + 0.18 * E.wobble(t, POP, 5, 5);                  // pop kick
}

// Camera: three set-ups. A (cracks) and B (legs, toddle) are cut; C (pop, first look) eases in.
const CAM_A_POS = E.track([[24.0, [-0.2, 0.36, 1.5]], [28.8, [-0.24, 0.34, 1.35], 'inOutSine']]);
const CAM_A_TGT = [-0.35, 0.25, 0.1];
const CAM_B_POS = E.track([[28.8, [0.3, 0.26, 1.55]], [31.5, [0.27, 0.28, 1.5], 'inOutSine']]);
const CAM_B_TGT = E.track([[28.8, [-0.25, 0.22, 0.2]], [31.5, [-0.25, 0.26, 0.2], 'inOutSine']]);
const CAM_C_POS = E.track([
  [CAM_C0, [0.27, 0.28, 1.5]], [CAM_C1, [-0.1, 0.4, 1.5], 'inOutSine'], [33.6, [-0.1, 0.42, 1.45], 'linear'],
]);
const CAM_C_TGT = E.track([
  [CAM_C0, [-0.25, 0.22, 0.2]], [CAM_C1, [-0.2, 0.33, 0.3], 'inOutSine'], [33.6, [-0.2, 0.34, 0.3], 'linear'],
]);
const CAM_C_FOV = E.track([[CAM_C0, 32], [CAM_C1, 34, 'inOutSine'], [33.6, 34, 'linear']]);

// Haiku.
const LOOK = E.track([
  [32.6, [0, 0]], [32.8, [-1, 0.1], 'outSine'], [33.0, [-1, 0.1], 'linear'], [33.2, [1, 0.1], 'inOutSine'],
  [33.4, [1, 0.1], 'linear'], [33.55, [0, 0.9], 'outSine'],
]);
const BLUSH = E.track([[POP, 0], [POP + 0.3, 0.6, 'outQuad']]);
const SPARK = E.track([[POP, 1.0], [32.4, 1.7, 'outQuad']]);
// Siblings lean in between cracks; the flinch on each crack snaps them back.
const LEAN_OP = E.track([[24.0, 0.3], [25.2, 0.36, 'linear'], [26.4, 0.44, 'linear'], [27.6, 0.52, 'linear'], [28.8, 0.6, 'linear']]);
const LEAN_SO = E.track([[24.0, 0.25], [25.2, 0.3, 'linear'], [26.4, 0.38, 'linear'], [27.6, 0.46, 'linear'], [28.8, 0.54, 'linear']]);

export default {
  id: 's05_hatch',
  update(ctx) {
    const { t, cast, world, post, overlay } = ctx;
    const n = stepsTaken(t);
    const ox = n * STEP_XZ[0], oz = n * STEP_XZ[1];   // egg travel so far (reaches HATCH_OFFSET exactly at n = 4)
    const ex = EX + ox, ez = EZ + oz;                 // egg base x/z (and Haiku's feet) right now
    const lift = eggLift(t);
    const afterPop = t >= POP;
    const hop = E.hop(t, POP, LAND, 0.14);            // Haiku shoots up out of the shell (apex kept inside the wide frame), lands at LAND

    // ---- world: the egg
    const eg = world.hEgg;
    eg.visible = true;
    eg.offset = afterPop ? [HATCH_OFFSET[0], 0, HATCH_OFFSET[2]] : [ox, lift, oz];
    eg.wobble = eggWobble(t);
    eg.lean = stepLean(t);
    eg.cracks = afterPop ? 1 : crackLevel(t);
    eg.bottomVisible = true;
    if (!afterPop) {
      eg.top = { attached: true, pos: null, rot: [0, 0, 0] };
    } else if (t < HATCH) {
      // The top half launches on a high arc, spinning once, and comes down onto Haiku's head.
      const k = E.prog(t, POP, HATCH);
      const y0 = LIFT + TOP_C;
      const y = y0 + (HAT_C - y0) * k + 0.6 * 4 * k * (1 - k);
      eg.top = { attached: false, pos: [ex, y, ez - 0.1 * Math.sin(Math.PI * k)], rot: [0, E.TAU * k, 0.17 * k] };
    } else {
      eg.top = { attached: false, pos: null, rot: [0, 0, 0] }; // now the hat on Haiku's head
    }

    // ---- Haiku: tucked inside the shell, legs showing below it, then the POP.
    const fl = flinchLevel(t);
    const walking = sm(TD[0] - 0.1, TD[0], t) * (1 - sm(TD[3] + STEP, TD[3] + STEP + 0.15, t));
    const stretch = afterPop ? -0.3 * (1 - E.outQuad(E.prog(t, POP, POP + 0.25))) : 0;
    const squash = stretch + kick(t, LAND, 0.2, 6) + kick(t, HATCH, 0.15, 7) + 0.04 * E.wobble(t, LAND, 3, 5);
    const blink = afterPop ? Math.min(1, pulse(t, 32.4, 0.14) + pulse(t, 32.62, 0.14)) : 0;
    if (t >= LEGS[0]) {
      cast.haiku.pose({
        pos: [ex, 0, ez], rotY: 0, hop, squash,
        tilt: afterPop ? 0.09 * E.wobble(t, LAND, 2.8, 4) + 0.06 * E.wobble(t, HATCH, 2.5, 5) : eg.wobble,
        legs: { amount: walking, phase: 0.5 * n },
        armL: { up: afterPop ? 0.25 + 0.9 * sm(POP, POP + 0.25, t) : -0.5, fwd: 0 },
        armR: { up: afterPop ? 0.25 + 0.9 * sm(POP, POP + 0.25, t + 0.05) : -0.5, fwd: 0 },
        eyes: 'wide', look: LOOK(t), sparkle: SPARK(t), blink, blush: BLUSH(t),
        mouth: (t >= POP && t < POP + 0.4) || (t >= 32.7 && t < 33.1) ? 'o' : 'smile',
        shiver: afterPop ? 0.25 * (1 - sm(POP + 0.4, POP + 1.0, t)) : 0,
        hat: t >= HATCH, t,
      });
      // Scale is set after posing (the director resets it each frame): tucked small, then springs to full size.
      cast.haiku.root.scale.setScalar(K_IN + (1 - K_IN) * E.spring(t, POP, 2.5, 0.45));
      ctx.emote('sparkle', POP, 0.9, [ex, 0.6 + hop, ez], 0.8, 5);
      ctx.emote('sparkle', 32.4, 0.6, [ex, 0.62, ez], 0.9, 7);
    }

    // ---- siblings: crouched, leaning in, behind the egg. Flinch and hop back on each crack, bob with each step.
    const reactWide = t >= LEGS[0] && t < TD[0] + 0.6;   // 'wide' and 'o' when the egg starts to move
    const opAway = norm2([OP[0] - EX, OP[1] - EZ]);
    const soAway = norm2([SO[0] - EX, SO[1] - EZ]);
    const opPos = [OP[0] + opAway[0] * 0.04 * fl, 0, OP[1] + opAway[1] * 0.04 * fl];
    const soPos = [SO[0] + soAway[0] * 0.04 * fl, 0, SO[1] + soAway[1] * 0.04 * fl];
    const opEyes = afterPop ? 'happy' : reactWide || fl > 0.3 ? 'wide' : t < CR[0] ? 'star' : 'happy';
    const soEyes = afterPop ? 'heart' : reactWide || fl > 0.3 ? 'wide' : t < CR[0] ? 'star' : 'happy';
    const sibMouth = reactWide ? 'o' : afterPop || t > TD[0] + 0.6 ? 'smile' : 'none';
    const opHop = 0.05 * fl + 0.03 * bounce(t) + E.hop(t, POP, POP + 0.5, 0.12);
    const soHop = 0.05 * fl + 0.03 * bounce(t) + E.hop(t, POP + 0.05, POP + 0.45, 0.14);
    cast.opus.pose({
      pos: opPos, rotY: OP_ROT, squash: OP_SQ, lean: LEAN_OP(t) - 0.12 * fl, hop: opHop,
      armL: { up: afterPop ? 0.4 + 0.9 * sm(POP, POP + 0.25, t) : -0.5, fwd: 0 },
      armR: { up: afterPop ? 0.4 + 0.9 * sm(POP, POP + 0.25, t + 0.1) : -0.5, fwd: 0 },
      eyes: opEyes, mouth: sibMouth, look: [-0.4, 0.2],
      blush: afterPop ? 1 : 0.5, shiver: t < POP ? 0.15 + 0.2 * crackLevel(t) : 0,
      blink: E.autoBlink(t, 1), t,
    });
    cast.sonnet.pose({
      pos: soPos, rotY: SO_ROT, squash: SO_SQ, lean: LEAN_SO(t) - 0.12 * fl, hop: soHop,
      armL: { up: afterPop ? 0.3 + 0.9 * sm(POP + 0.05, POP + 0.3, t) : -0.5, fwd: 0 },
      armR: { up: afterPop ? 0.3 + 0.9 * sm(POP + 0.05, POP + 0.3, t + 0.05) : -0.5, fwd: 0 },
      eyes: soEyes, mouth: sibMouth, look: [-0.3, 0.1],
      blush: afterPop ? 1 : 0.3, shiver: afterPop ? 0.3 * (1 - sm(POP + 0.8, POP + 1.5, t)) : 0.2,
      blink: E.autoBlink(t, 2), t,
    });
    if (afterPop) {
      const of = cast.opus.anchor('face'), sh = cast.sonnet.anchor('head');
      ctx.emote('hearts3', POP + 0.05, 1.3, [of[0] + 0.1, of[1] + 0.15, of[2]], 1.4, 2);
      ctx.emote('hearts3', POP + 0.1, 1.3, [sh[0], sh[1] + 0.12, sh[2]], 1.0, 3);
    }

    // ---- FX: declared every frame with fixed t0 values
    for (let i = 0; i < 3; i++) {
      ctx.burst({ type: 'shards', t0: CR[i], pos: [EX, 0.16, EZ + 0.05], count: 14 + 4 * i, seed: 11 + i, dur: 1.3, dir: [0, 0.8, 0.3], spread: 0.7, scale: 1.3 });
    }
    ctx.burst({ type: 'sand', t0: LEGS[0], pos: [EX, 0, EZ], count: 18, seed: 21, dur: 0.8, dir: [0, 1, 0], spread: 0.6, scale: 1.3 });
    TD.forEach((t0, i) => {
      const k = stepsTaken(t0);
      ctx.burst({ type: 'dust', t0, pos: [EX + k * STEP_XZ[0], 0.02, EZ + k * STEP_XZ[1]], count: 6, seed: 31 + i, dur: 0.7, dir: [0.3, 0.5, 0.3], spread: 0.3, scale: 1.0 });
    });
    ctx.burst({ type: 'shards', t0: POP, pos: [ex, 0.25, ez], count: 40, seed: 41, dur: 1.6, dir: [0, 1, 0], spread: 0.9, scale: 1.3 });
    ctx.burst({ type: 'sparkle', t0: POP, pos: [ex, 0.35, ez], count: 24, seed: 42, dur: 1.0, dir: [0, 1, 0], spread: 0.8, scale: 1.2 });
    ctx.burst({ type: 'dust', t0: LAND, pos: [ex, 0.01, ez], count: 12, seed: 43, dur: 0.8, dir: [0, 0.4, 0], spread: 0.5, scale: 1.0 });

    // ---- camera: cut to A, cut to B, then ease to the close-up. Subtle handheld drift on top.
    let p, q, fov;
    if (t < CAM_CUT_B) { p = CAM_A_POS(t); q = CAM_A_TGT; fov = 28; }
    else if (t < CAM_C0) { p = CAM_B_POS(t); q = CAM_B_TGT(t); fov = 36; }
    else { p = CAM_C_POS(t); q = CAM_C_TGT(t); fov = CAM_C_FOV(t); }
    ctx.cam({
      pos: [p[0] + 0.006 * E.noise1(t * 0.7, 21), p[1] + 0.005 * E.noise1(t * 0.9, 22), p[2] + 0.006 * E.noise1(t * 0.6, 23)],
      target: q, fov, roll: 0.004 * E.noise1(t * 0.5, 24),
    });

    // ---- post: shallow focus on the egg (siblings go soft), a warm grade, a tiny flash on the POP
    post.dof.aperture = 0.022;
    post.grade.warmth = 0.12;
    post.flash = t >= POP && t < POP + 0.15 ? 0.3 * (1 - E.prog(t, POP, POP + 0.15)) : 0;

    // ---- name card
    const tagK = sm(EV.tagHaiku, EV.tagHaiku + 0.25, t);
    if (tagK > 0) overlay.nameTag('Haiku 5.5', 110, 930, tagK, { accent: '#FF8FAB' });
  },
};

function norm2(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }
