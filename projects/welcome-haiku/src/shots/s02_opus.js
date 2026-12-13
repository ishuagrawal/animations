// s02_opus: Opus squeezes out of his tiny sandcastle door, carries the gift shell across the sand,
// bends to set it down by the nest, nudges up his glasses and beams. The camera trucks to follow him.
import { B, EV } from '../core/timeline.js';
import { walkPhase } from '../characters/clawd.js';
import { track, steps, wobble, prog, outCubic, noise1, autoBlink, smoothstep } from '../core/ease.js';

// ---- timing (global s). Footfalls are the cue-table steps B(4,2) … B(5,0.5), every 0.3 s.
const T_OUT = 10.35;                      // door fully open (door 0→1 over 9.9→10.4): Opus squeezes out
const T_PLACE = EV.giftPlace;             // 12.6: gift lands on the sand
const T_TAG_OUT = 14.0;                   // name tag starts to fall, ends at the shot end (14.4)
const STEPS = [0, 1, 2, 3, 4, 5].map((k) => B(4, 2) + 0.3 * k);
const SPEED = 1.6;                        // m/s = 0.96 m per gait cycle (walkPhase) over a 0.6 s cycle

// ---- path on the sand, (x, z). Straight out through the doorway, then a diagonal to the nest side.
const DOOR = [-4.5, -1.15];               // in the doorway, just inside the slab
const OUT = [-4.5, -0.75];                // clear of the slab, still on the plinth
const SPOT = [-1.6, 0.6];                 // where he stands to set the gift down
const L1 = OUT[1] - DOOR[1];              // 0.40 m
const L2 = Math.hypot(SPOT[0] - OUT[0], SPOT[1] - OUT[1]);   // ~3.20 m
const LT = L1 + L2;                       // ~3.60 m, so he arrives at T_OUT + LT / SPEED ~ 12.6
const T_ARRIVE = T_OUT + LT / SPEED;
const H2 = Math.atan2(SPOT[0] - OUT[0], SPOT[1] - OUT[1]);   // diagonal heading ~1.13 rad
const H_END = 0.95;                       // ends three-quarter to camera so the face reads (gift is off to his right)
const GIFT = [-1.05, 0, 0.55];            // the gift shell's resting place
const PLINTH = { x: -4.5, z: -1.8, r: 1.52, top: 0.22 };     // sandcastle plinth (home.js)

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, k) => a + (b - a) * k;

function pathAt(s) {
  if (s <= L1) return [DOOR[0], DOOR[1] + s];
  const f = Math.min(1, (s - L1) / L2);
  return [OUT[0] + (SPOT[0] - OUT[0]) * f, OUT[1] + (SPOT[1] - OUT[1]) * f];
}
const headingAt = (s) => H2 * smoothstep(L1 - 0.15, L1 + 0.15, s) + (H_END - H2) * smoothstep(LT - 0.9, LT, s);
// Feet rise onto the plinth top (0.22 m), dropping off its edge over 0.12 m.
const plinthAt = (x, z) => PLINTH.top * clamp((PLINTH.r + 0.04 - Math.hypot(x - PLINTH.x, z - PLINTH.z)) / 0.12);
// 1 while his body overlaps the doorway slab (body z in about [-1.6, -0.6]); he squeezes to fit the 0.5 m door.
const squeezeAt = (z) => smoothstep(-1.75, -1.45, z) * (1 - smoothstep(-0.85, -0.55, z));

// ---- keyframes (global s)
const doorK = track([[EV.doorOpen, 0], [EV.doorOpen + 0.5, 1]]);
const lean = track([[T_OUT, 0.04], [11.8, 0.04], [T_PLACE, 0.14, 'inOutSine'], [13.2, 0.14], [13.6, -0.03, 'outSine'], [14.1, 0]]);
const bend = track([[11.8, 0], [T_PLACE, 0.3, 'inOutSine'], [13.2, 0.3], [13.6, 0, 'outSine']]);
const armUpL = track([[T_OUT, 0.2], [12.0, 0.2], [T_PLACE, -0.2, 'inOutSine'], [13.3, -0.2], [13.7, 0.6, 'outCubic'], [14.3, -0.05]]);
const armFwdL = track([[T_OUT, 1.15], [12.0, 1.15], [T_PLACE, 1.4, 'inOutSine'], [13.3, 1.4], [13.7, 0.3, 'outSine'], [14.3, 0.1]]);
const armUpR = track([[T_OUT, 0.2], [12.0, 0.2], [T_PLACE, -0.2, 'inOutSine'], [13.1, -0.2], [13.5, 1.35, 'outCubic'], [13.85, 1.3], [14.3, -0.05, 'inOutSine']]);
const armFwdR = track([[T_OUT, 1.15], [12.0, 1.15], [T_PLACE, 1.4, 'inOutSine'], [13.1, 1.4], [13.5, 0.75, 'outCubic'], [13.85, 0.7], [14.3, 0.1]]);
const pleasedTilt = track([[13.2, 0], [13.9, 0.07, 'inOutSine'], [14.4, 0.07]]);   // a happy head-roll after the glasses
const blush = track([[10.5, 0], [11.2, 0.35], [T_PLACE, 0.35], [13.3, 0.7], [14.4, 0.7]]);
const eyes = steps([[0, 'open'], [T_OUT, 'wide'], [10.75, 'happy'], [12.0, 'focus'], [13.2, 'happy']]);
const mouth = steps([[0, 'none'], [T_OUT, 'o'], [10.75, 'smile'], [12.0, 'none'], [13.2, 'smile']]);
const look = track([[T_OUT, [0.5, 0.1]], [12.0, [0.5, 0.1]], [12.3, [0, -0.6]], [13.2, [0, -0.6]], [13.8, [0.35, 0.15]]]);
const camPos = track([[9.6, [-2.9, 1.0, 5.2]], [T_OUT, [-2.7, 1.0, 5.0]], [T_PLACE, [-1.6, 1.05, 5.0]], [14.4, [-1.1, 1.1, 4.9]]]);
const camTgt = track([[9.6, [-4.5, 0.62, -0.9]], [T_OUT, [-4.2, 0.65, -0.5]], [T_PLACE, [-2.6, 0.65, 0.2]], [14.4, [-2.1, 0.62, 0.3]]]);

export default {
  id: 's02_opus',
  update(ctx) {
    const { t, cast, world, overlay, burst, emote } = ctx;
    const opus = cast.opus;
    world.castle.door = doorK(t);

    const posed = t >= T_OUT;
    const s = clamp((t - T_OUT) * SPEED, 0, LT);
    const [px, pz] = pathAt(s);
    const legAmt = posed ? 1 - smoothstep(T_ARRIVE, T_ARRIVE + 0.4, t) : 0;
    const phase = walkPhase(s, opus.scale);       // feet stay planted: gait is driven by distance
    const sway = Math.sin(Math.PI * phase) * legAmt; // flips sign at every footfall
    const sq = squeezeAt(pz);
    const footBump = STEPS.reduce((a, f) => a + 0.03 * wobble(t, f, 2.5, 7), 0);
    const landing = 0.12 * wobble(t, T_PLACE, 2.2, 5);

    if (posed) {
      // Squeezed in the doorway, then a "boing" stretch once he is clear of it.
      const boing = wobble(t, 10.7, 2.2, 4.5);
      opus.root.scale.set(1 - 0.6 * sq - 0.03 * boing, 1 - 0.45 * sq + 0.07 * boing, 1 + 0.3 * sq - 0.03 * boing);
      opus.pose({
        pos: [px, plinthAt(px, pz), pz],
        rotY: headingAt(s) + 0.03 * sway,
        lean: lean(t),
        tilt: 0.04 * sway + 0.02 * noise1(t * 0.7, 4) + pleasedTilt(t),
        squash: bend(t) + landing + footBump,
        legs: { phase, amount: legAmt },
        armL: { up: armUpL(t), fwd: armFwdL(t) + 0.06 * sway },
        armR: { up: armUpR(t), fwd: armFwdR(t) - 0.06 * sway },
        eyes: eyes(t),
        look: look(t),
        mouth: mouth(t),
        blush: blush(t),
        blink: autoBlink(t, 1),
      });

      // The gift rides in front of his chest, then is lowered onto the sand as he bends.
      const ch = opus.anchor('chest');
      const fx = Math.sin(headingAt(s)), fz = Math.cos(headingAt(s));
      const carried = [ch[0] + fx * 0.22, ch[1] - 0.06, ch[2] + fz * 0.22];
      const k = smoothstep(11.9, T_PLACE, t);
      const shellPos = t >= T_PLACE ? GIFT : [lerp(carried[0], GIFT[0], k), lerp(carried[1], GIFT[1], k), lerp(carried[2], GIFT[2], k)];
      // Carried: turns with him. Set down: a little settle into the sand, then rests.
      const shellRot = t >= T_PLACE ? [0.05 * wobble(t, T_PLACE, 3, 7), 0.4, 0] : [0, headingAt(s) + 0.03 * sway, 0];
      world.props.giftShell = { pos: shellPos, rot: shellRot, scale: 1 };
    }

    // Sand puff as he pops out of the doorway, a puff on every footfall, and sparkles where the gift lands.
    if (t >= T_OUT && t < T_OUT + 0.9) {
      burst({ type: 'sand', t0: T_OUT, pos: [-4.5, 0.25, -1.0], count: 26, seed: 2, dur: 0.9, scale: 1.4, spread: 1.2, dir: [0, 0.6, 0.6] });
    }
    if (posed) {
      for (let i = 0; i < STEPS.length; i++) {
        const f = STEPS[i];
        if (t >= f && t < f + 0.9) {
          const [x, z] = pathAt(clamp((f - T_OUT) * SPEED, 0, LT));
          burst({ type: 'sand', t0: f, pos: [x, 0.02, z], count: 10, seed: 10 + i, dur: 0.9, scale: 1.3, spread: 0.6, dir: [0, 0.5, 0] });
        }
      }
    }
    if (t >= T_PLACE && t < T_PLACE + 0.9) {
      burst({ type: 'sparkle', t0: T_PLACE, pos: [GIFT[0], 0.12, GIFT[2]], count: 16, seed: 3, dur: 0.9, scale: 1.2, spread: 0.6 });
    }
    // Pleased little heart once he has straightened up and adjusted his glasses.
    if (posed && t >= 13.4 && t < 14.4) {
      const hd = opus.anchor('head');
      emote('heart', 13.4, 1.0, [hd[0], hd[1] + 0.2, hd[2]], 1.4, 5);
    }

    // Name tag: pops in with his entrance, falls away over the last 0.4 s.
    const kIn = outCubic(prog(t, EV.tagOpus, EV.tagOpus + 0.25));
    const kOut = 1 - prog(t, T_TAG_OUT, 14.4);
    overlay.nameTag('Opus 5.5', 110, 930, kIn * kOut, { accent: '#6E4AA8' });

    // Camera: a wide on the door that pans and trucks after him, with a 1 cm handheld drift.
    const cp = camPos(t), ct = camTgt(t);
    const pos3 = [cp[0] + 0.01 * noise1(t * 0.8, 21), cp[1] + 0.008 * noise1(t * 0.9, 22), cp[2]];
    let focus = null;
    if (posed) {
      const f = opus.anchor('face');
      focus = Math.hypot(f[0] - pos3[0], f[1] - pos3[1], f[2] - pos3[2]);
    }
    ctx.cam({ pos: pos3, target: ct, fov: 35, focus });
  },
};
