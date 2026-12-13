// s06_pov · bars 14–16 (33.6–38.4 s). Haiku's point of view from inside its bottom shell: two giant
// loving faces lean in over the nest and sway in sync when they go "aww" (EV.aww). At B(15,2) the
// shot cuts to a low reverse close-up of tiny Haiku standing in the shell, hat on, looking up, overwhelmed.
import { EV, B, BEAT } from '../core/timeline.js';
import { track, smoothstep, prog, wobble, noise1, autoBlink, inOutSine, TAU } from '../core/ease.js';

const T0 = B(14, 0);     // 33.6 s, shot start
const TCUT = B(15, 2);   // 37.2 s, cut to the reverse angle
const TEND = B(16, 0);   // 38.4 s

// Giants. Opus is slow and heavy; Sonnet is springy. They stand back beyond the nest (Sonnet clears the
// Fable egg footprint x 0.05..1.15, z -0.9..0.2) so that a 0.42 lean brings their faces to about 1.5 m,
// not into the lens. Opus is further back, so Sonnet's head stays below Opus's eyes on screen.
const OPUS_POS = [-0.75, 0, -2.3];
const OPUS_YAW = 0.17;   // both turned to face the camera
const SONNET_POS = [0.25, 0, -1.75];
const SONNET_YAW = -0.27;

// Tracks in global time. Keys are [t, value, easeIntoThisKey].
const leanO = track([[T0, 0.3], [B(14, 1.5), 0.42, 'outCubic'], [TCUT, 0.4, 'inOutSine']]);
const leanS = track([[T0, 0.26], [EV.aww, 0.42, 'outBack'], [TCUT, 0.4, 'inOutSine']]);
const upO = track([[T0, 0.15], [EV.aww, 0.95, 'outBack'], [TCUT, 0.8, 'inOutSine']]);
const fwdO = track([[T0, 0.0], [EV.aww, 0.55, 'outBack'], [TCUT, 0.45, 'inOutSine']]);
const upS = track([[T0, 0.1], [EV.aww, 0.35, 'outBack'], [TCUT, 0.3, 'inOutSine']]);
const fwdS = track([[T0, 0.2], [EV.aww, 0.95, 'outBack'], [TCUT, 0.85, 'inOutSine']]);
// lower target = faces ride up the frame; a slow tilt-up follows the swelling happiness
const tgtY = track([[T0, 0.56], [EV.aww + 0.9, 0.66, 'inOutSine'], [TCUT, 0.74, 'inOutSine']]);

// Sway amplitude grows in at aww. One swing per two beats (1.2 s), the same phase for both giants.
const amp = (t) => 0.4 + 0.6 * smoothstep(EV.aww, EV.aww + 0.9, t);
const swing = (t) => Math.sin(((t - EV.aww) / (2 * BEAT)) * TAU);
const melt = (t) => smoothstep(EV.aww, EV.aww + 0.25, t);

// Subtle handheld drift (noise, never random). Close shots stay within about 1 cm and 0.3 degrees.
const shake = (t, s, amt) => [
  noise1(t * 1.3, s) * amt,
  noise1(t * 1.1, s + 1) * amt * 0.8 + 0.004 * Math.sin(TAU * 0.45 * t),
  noise1(t * 0.9, s + 2) * amt,
];

export default {
  id: 's06_pov',
  update(ctx) {
    const { t, cast, W, post } = ctx;
    const { opus, sonnet, haiku } = cast;

    if (t < TCUT) {
      // ---- POV: Haiku's eye height (0.33 m) inside the nest, looking up at the giants
      const a = amp(t), s = swing(t), m = melt(t);
      const eyes = t < EV.aww ? 'star' : 'happy';
      const mouth = t < EV.aww ? 'none' : 'smile';
      const arm = [upO(t - 0.1), fwdO(t - 0.1)]; // arms lag the body by 0.1 s

      opus.pose({
        pos: OPUS_POS, rotY: OPUS_YAW + 0.08 * a * s, tilt: 0.035 * a * s,
        lean: leanO(t), squash: 0.09 * wobble(t, EV.aww, 1.3, 3.5),
        armL: { up: arm[0], fwd: arm[1] }, armR: { up: arm[0], fwd: arm[1] },
        eyes, blush: m, mouth, look: [0, -0.25], blink: autoBlink(t, 1),
      });
      const sUp = [upS(t - 0.1), fwdS(t - 0.1)];
      sonnet.pose({
        pos: SONNET_POS, rotY: SONNET_YAW + 0.12 * a * s, tilt: 0.035 * a * s,
        hop: 0.03 * s * s * m, lean: leanS(t), squash: 0.08 * wobble(t, EV.aww, 2.2, 4),
        armL: { up: sUp[0], fwd: sUp[1] }, armR: { up: sUp[0], fwd: sUp[1] },
        eyes, blush: m, mouth, look: [0.15, -0.2], blink: autoBlink(t, 2),
      });

      // one heart cloud floats between the two faces, sparkles pop beside it at aww
      const oh = opus.anchor('head'), sh = sonnet.anchor('head');
      const mid = [(oh[0] + sh[0]) / 2, sh[1] + 0.25, (oh[2] + sh[2]) / 2];
      ctx.emote('hearts3', EV.aww, 1.8, mid, 1.0, 5);
      ctx.burst({ type: 'sparkle', t0: EV.aww, pos: [mid[0], mid[1] + 0.15, mid[2]], count: 12, seed: 7, dur: 1.0, spread: 0.6, scale: 1.2 });

      // camera: 0.12 m slow dolly toward the giants, tilting up a touch when they melt
      const k = inOutSine(prog(t, T0, TCUT));
      const sk = shake(t, 30, 0.008);
      const pos = [-0.3 - 0.03 * k + sk[0], 0.33 + sk[1], 0.25 - 0.12 * k + sk[2]];
      const tg = [-0.25 + noise1(t * 0.8, 40) * 0.006, tgtY(t) + noise1(t * 0.7, 41) * 0.004, -1.15];
      const fa = opus.anchor('face'), fs = sonnet.anchor('face');
      const mx = (fa[0] + fs[0]) / 2, my = (fa[1] + fs[1]) / 2, mz = (fa[2] + fs[2]) / 2;
      const focus = Math.hypot(mx - pos[0], my - pos[1], mz - pos[2]);
      const roll = 0.0025 * Math.sin(TAU * 0.3 * t) + 0.0012 * noise1(t * 0.9, 33);
      ctx.cam({ pos, target: tg, fov: 42, focus, roll });
      post.dof.aperture = 0.022;
      return;
    }

    // ---- Reverse: low close-up of tiny Haiku standing in its bottom shell (hat on), looking up
    const k = inOutSine(prog(t, TCUT, TEND)); // slow push-in
    const sink = inOutSine(prog(t, TCUT + 0.6, TEND)); // Haiku slowly scrunches down into the shell
    const sk = shake(t, 50, 0.006);
    const pos = [-0.15 + sk[0], 0.16 + sk[1], 1.05 - 0.08 * k + sk[2]];
    const tg = [-0.35, 0.46, 0.1];
    const e = W.ANCHORS.hEgg;

    haiku.pose({
      pos: e, rotY: 0.12, lean: -0.06 - 0.06 * sink, squash: 0.04 + 0.08 * sink, tilt: 0.03,
      hat: true, eyes: 'wide', look: [0.35 * Math.sin(TAU * 0.35 * (t - TCUT)), 0.6], blink: autoBlink(t, 3), mouth: 'o',
      shiver: 0.3, armL: { up: 0.45, fwd: 0.35 }, armR: { up: 0.45, fwd: 0.35 },
    });
    const hd = haiku.anchor('head');
    ctx.emote('sweat', TCUT + 0.2, 1.6, [hd[0] + 0.25, hd[1] + 0.08, hd[2] + 0.12], 0.6, 4); // beside the hat, clear of the body

    const fa = haiku.anchor('face');
    const focus = Math.hypot(fa[0] - pos[0], fa[1] - pos[1], fa[2] - pos[2]);
    ctx.cam({ pos, target: tg, fov: 28, focus });
    post.dof.aperture = 0.016;
  },
};
