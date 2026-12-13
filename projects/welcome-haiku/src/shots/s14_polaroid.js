// s14_polaroid (bar 35, 84.0–86.4 s): the frozen s13 family photo becomes a polaroid with names written on the chin.
// Contract: docs/CONTRACTS.md §shots · storyboard: docs/STORYBOARD.md (s14_polaroid).
import s13 from './s13_photo.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const outCubic = (x) => {
  const u = 1 - clamp01(x);
  return 1 - u * u * u;
};
const inOutSine = (x) => -(Math.cos(Math.PI * clamp01(x)) - 1) / 2;

// Module-level constant so no per-frame allocation. x01 = fraction of the photo width (see polaroidGeom).
// Measured in the s13 frozen framing: Opus centre ≈ 0.30, Sonnet centre ≈ 0.62, Haiku (on Opus's head) ≈ 0.32.
// Haiku shares Opus's column, so the two names are split either side of Opus's centre to avoid overlap.
const LABELS = [
  { text: 'Opus 5.5', x01: 0.24 },
  { text: 'Sonnet 5.5', x01: 0.62 },
  { text: 'Haiku 5.5', x01: 0.38 },
];

const TILT_BASE = -0.045;
const TILT_FLOAT = 0.01;

export default {
  id: 's14_polaroid',
  update(ctx) {
    const { post, world, overlay, lt } = ctx;

    // 1. Re-create the frozen s13 photo framing. s13 freezes everything at EV.flash, so passing a time
    //    after the flash (local to s13's own start) holds the pose exactly.
    const s13Start = ctx.TL.SHOTS.find((s) => s.id === 's13_photo').start;
    const c = { ...ctx, t: ctx.TL.B(35, 0) - 0.01, lt: ctx.shot.start - s13Start - 0.01 };
    s13.update(c);

    // 2. Kill the flash and the tripod that s13 leaves behind.
    post.flash = 0;
    world.tripod.flash = 0;
    world.tripod.visible = false;

    // 3. Polaroid grows out of the frame (outCubic over 0.9 s). The warm grade eases in with it so
    //    the first frame of this shot still matches s13's last frame.
    const a = outCubic(lt / 0.9);
    const tilt = TILT_BASE + TILT_FLOAT * Math.sin(lt * 1.6); // gentle float, slow sine
    post.polaroid.amount = a;
    post.polaroid.tilt = tilt;

    // 4. Warm vintage grade on the photo.
    post.grade.warmth = 0.25 * a;
    post.grade.saturation = 1 + 0.15 * a;
    post.grade.vignette = 0.35 * a;

    // 5. Names are written on the chin, same tilt as the post, k rising 0→1 over lt 0.6–1.4.
    const k = inOutSine((lt - 0.6) / 0.8);
    overlay.polaroidLabels(k, tilt, LABELS);
  },
};
