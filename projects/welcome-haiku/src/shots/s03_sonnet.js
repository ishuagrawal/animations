// s03_sonnet (bars 6-8, 14.4-19.2 s): Sonnet writes "HAIKU 5.5" in the sand with a driftwood stick,
// shuffling along the letters one glyph at a time, draws the heart, flourishes, steps back and poses
// proudly. Sonnet stands just behind the writing (sea side) facing the camera, so the letters are never
// hidden. Opus idles in the soft background by the nest, watching fondly.
import { EV } from '../core/timeline.js';
import { walkPhase } from '../characters/clawd.js';
import { track, prog, inOutSine, outBack, hop as hopArc, wobble, noise1, autoBlink, lerp, lerp3, window01 } from '../core/ease.js';

const TAU = Math.PI * 2;
const WS = EV.writeStart;            // 14.7 s: first pen-down
const WE = EV.writeEnd;              // 18.0 s: last glyph done
const HD = EV.heartDraw;             // 18.3 s: heart complete, sparkle, flourish
const SLOT = (WE - WS) / 9;          // one glyph of "HAIKU 5.5" ≈ 0.367 s (the 9 AUDIO scribbles)
const MOVE = 0.12;                   // shuffle step that lands just before each glyph
const STROKE = SLOT - MOVE;          // pen-down time per glyph
// Measured on the sand patch (x ∈ [-1.7, -0.1], uv.x = (x+1.7)/1.6): letters span x -1.49..-0.51 at z ≈ 1.49,
// heart centre (-0.375, 1.49). The reveal front is tied to the pen so letters appear under the stick.
const TX0 = -1.49, TX1 = -0.51;
const GW = (TX1 - TX0) / 9;         // one glyph slot of "HAIKU 5.5" ≈ 0.109 m
const GX = (i) => TX0 + (i + 0.5) * GW; // glyph centre x
const uvOf = (x) => Math.max(0, Math.min(1, (x + 1.7) / 1.6));
const HAND_DX = 0.42;                // writing hand sits this far in +x from the body centre
const BX = (i) => GX(i) - HAND_DX;   // body centre x while the hand writes glyph i
const sI = (i) => WS + i * SLOT;     // glyph i: shuffle over [sI-MOVE, sI], pen down over [sI, sI+STROKE]
const P0 = -1.9;                     // start x (body centre), per storyboard
const BODY_Z = 1.0;                  // just behind the writing (sea side), facing +Z (the camera)
const HEART_X = -0.375, HEART_Z = 1.49, HEART_S = 0.0039;
const HEART_T0 = 18.0;               // heart stroke runs over [18.0, HD]
const HEART_PX = HEART_X - 0.42;     // body centre while the hand draws the heart
const HOP0 = 18.45, HOP1 = 18.95;    // step back (away from the writing) with a small hop
const STEP_Z = 0.7;

const ROT_Y = track([[14.4, 0], [HOP1, 0.25, 'inOutSine']]);
const POS_Z = track([[14.4, BODY_Z], [HOP0, BODY_Z], [HOP1, STEP_Z, 'inOutSine']]);
const LEAN = track([[14.4, 0], [14.9, 0.12], [WE, 0.12], [HD, 0.02], [19.2, -0.05]]);
const CAM_POS = track([[14.4, [0.15, 0.55, 3.75]], [HD, [0.05, 0.6, 3.65], 'inOutSine'], [19.2, [0.2, 0.65, 3.7], 'inOutSine']]);
const CAM_TGT = track([[14.4, [-1.05, 0.25, 1.45]], [HD, [-0.7, 0.27, 1.35], 'inOutSine'], [19.2, [-0.35, 0.3, 1.2], 'inOutSine']]);

// Body x: a stepped walk along the letters, then a short slide to the heart and the step back.
function bodyX(t) {
  if (t < sI(0) - MOVE) return P0;
  for (let i = 0; i < 9; i++) {
    const a = sI(i) - MOVE, b = sI(i);
    const from = i === 0 ? P0 : BX(i - 1);
    if (t < a) return from;
    if (t < b) return from + (BX(i) - from) * inOutSine(prog(t, a, b));
  }
  if (t < 17.88) return BX(8);
  if (t < HEART_T0) return lerp(BX(8), HEART_PX, inOutSine(prog(t, 17.88, HEART_T0)));
  return HEART_PX;
}

// Heart outline (classic parametric curve) on the sand; from the bottom point around once.
function heartPt(k) {
  const th = Math.PI + TAU * k;
  const hx = 16 * Math.sin(th) ** 3;
  const hy = 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th);
  return [HEART_X + HEART_S * hx, -0.004, HEART_Z - HEART_S * (hy + 2.5)];
}

// Pen tip in world space: pen down on the sand while writing, lifted between glyphs and before the heart.
function tipAt(t) {
  if (t < WS) return [bodyX(t) + HAND_DX, 0.12, HEART_Z];
  for (let i = 0; i < 9; i++) {
    const s = sI(i);
    if (t >= s && t < s + STROKE) {
      const tau = t - s;
      return [GX(i) + 0.028 * Math.sin(TAU * 1.6 * tau), -0.004, HEART_Z + 0.02 * Math.sin(TAU * 2.2 * tau + i)];
    }
    if (t >= s - MOVE && t < s) {
      const k = prog(t, s - MOVE, s);
      return [bodyX(t) + HAND_DX, 0.08 * Math.sin(Math.PI * k), HEART_Z];
    }
  }
  if (t >= HEART_T0 && t < HD) return heartPt(prog(t, HEART_T0, HD));
  if (t >= HD) return heartPt(1);
  // pen-up travel from the last glyph over to the heart's start point
  const k = prog(t, 17.88, HEART_T0);
  const p0 = heartPt(0);
  return [lerp(GX(8), p0[0], inOutSine(k)), 0.1 * Math.sin(Math.PI * k), lerp(HEART_Z, p0[2], inOutSine(k))];
}

// Sand patch reveal 0..1 (uv.x front): each glyph's pen-down sweeps its own slot, so letters appear under the stick.
function revealAt(t) {
  if (t < WS) return 0;
  if (t >= HD) return 1;
  for (let i = 0; i < 9; i++) {
    const s = sI(i);
    if (t < s) return uvOf(GX(i - 1) + GW / 2) * (i > 0 ? 1 : 0);
    if (t < s + STROKE) return lerp(uvOf(GX(i) - GW / 2), uvOf(GX(i) + GW / 2), inOutSine(prog(t, s, s + STROKE)));
  }
  if (t < HEART_T0) return uvOf(GX(8) + GW / 2);
  // heart: the front follows the pen's x along the outline
  return Math.max(uvOf(GX(8) + GW / 2), uvOf(tipAt(t)[0]));
}

function inStroke(t) {
  for (let i = 0; i < 9; i++) if (t >= sI(i) && t < sI(i) + STROKE) return true;
  return t >= HEART_T0 && t < HD;
}

function moveLift(t) {
  for (let i = 0; i < 9; i++) {
    const a = sI(i) - MOVE, b = sI(i);
    if (t >= a && t < b) return Math.sin(Math.PI * prog(t, a, b));
  }
  return 0;
}

function inShuffle(t) {
  for (let i = 0; i < 9; i++) if (t >= sI(i) - MOVE && t < sI(i)) return true;
  return (t >= 17.88 && t < HEART_T0) || (t >= HOP0 && t < HOP1);
}

// Squash on every landing (each shuffle step and the hop back).
function squashAt(t) {
  let s = 0;
  for (let i = 1; i < 9; i++) s += 0.035 * wobble(t, sI(i), 3.2, 7);
  s += 0.12 * wobble(t, HOP1, 2.6, 5);
  s -= 0.08 * inOutSine(prog(t, HOP1, 19.2));   // chest out, proud stretch
  return Math.max(-0.5, Math.min(0.5, s));
}

function hopAt(t) {
  let h = hopArc(t, HOP0, HOP1, 0.12);
  for (let i = 0; i < 9; i++) {
    const a = sI(i) - MOVE, b = sI(i);
    if (t >= a && t < b) h += 0.025 * Math.sin(Math.PI * prog(t, a, b));
  }
  return h;
}

function armRUp(t) {
  if (t < HD) {
    const jig = inStroke(t) ? 0.05 * Math.sin(TAU * 2.2 * t) : 0;
    return -0.45 + 0.1 * moveLift(t) + jig;
  }
  if (t < 18.65) return lerp(-0.3, 1.25, outBack(prog(t, HD, 18.65)));
  return 1.25 + 0.06 * wobble(t, 18.65, 1.3, 3.2);
}

function armRFwd(t) {
  if (t < HD) return 1.35 + (inStroke(t) ? 0.08 * Math.sin(TAU * 1.6 * t) : 0);
  return lerp(1.35, 0.0, inOutSine(prog(t, HD, HD + 0.35)));
}

function armLUp(t) {
  const idle = -0.55 + 0.05 * Math.sin(TAU * 0.4 * t);
  return lerp(idle, 1.25, outBack(prog(t, 18.7, 19.0)));
}

function eyesAt(t) {
  if (t >= HD) return 'happy';
  if (t >= 16.8 && t < 17.2) return 'happy';            // glance up at the camera on the name card
  if (t >= sI(4) && t < sI(4) + 0.25) return 'squint';  // concentrating on one glyph
  return 'focus';
}

function lookAt(t) {
  if (t >= HD) return [0, 0.35];
  if (t >= 16.8 && t < 17.2) return [0.25, 0.15];
  return [0, -0.55];                                    // eyes on the sand
}

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

const UP = norm([0.2, 1, 0]);

export default {
  id: 's03_sonnet',
  update(ctx) {
    const { t, cast, world, post, overlay, cam, emote, burst } = ctx;
    const sonnet = cast.sonnet;
    const x = bodyX(t);

    // ---- Sonnet ----
    sonnet.pose({
      pos: [x, hopAt(t), POS_Z(t)],
      rotY: ROT_Y(t),
      squash: squashAt(t),
      lean: LEAN(t),
      tilt: 0.02 * noise1(t * 0.5, 7),
      legs: { phase: walkPhase(x - P0, 1), amount: inShuffle(t) ? 1 : 0 },
      armL: { up: armLUp(t), fwd: 0.1 + 0.05 * Math.sin(TAU * 0.5 * t) },
      armR: { up: armRUp(t), fwd: armRFwd(t) },
      eyes: eyesAt(t),
      look: lookAt(t),
      blink: autoBlink(t, 2),
      blush: t < HD ? 0 : 0.7 * inOutSine(prog(t, HD, HD + 0.4)),
      mouth: t >= HD + 0.1 ? 'smile' : 'none',
    });

    // ---- Opus, soft background by the nest, watching fondly ----
    cast.opus.pose({
      pos: [-1.6, 0, -2.6],
      rotY: 0.3 + 0.03 * noise1(t * 0.35, 21),
      tilt: 0.02 * noise1(t * 0.3, 22),
      lean: 0.05 * wobble(t, HD, 1.6, 3.5),
      eyes: t < 17.0 || t >= HD ? 'happy' : 'open',
      look: [0.35, -0.1],
      blink: autoBlink(t, 1),
      blush: t >= HD ? 0.8 : 0.3,
      mouth: 'smile',
      armL: { up: -0.35, fwd: 0.5 },
      armR: { up: -0.35, fwd: 0.5 },
    });

    // ---- stick: grip at the hand, tip on the sand at the pen point; rises up in the flourish ----
    const H = sonnet.anchor('handR');
    const pen = tipAt(t);
    const toTip = [pen[0] - H[0], pen[1] - H[1], pen[2] - H[2]];
    const L = Math.hypot(toTip[0], toTip[1], toTip[2]);
    const dPen = norm(toTip);
    const gPen = [H[0] + (L - 0.455) * dPen[0], H[1] + (L - 0.455) * dPen[1], H[2] + (L - 0.455) * dPen[2]];
    const kUp = inOutSine(prog(t, HD, HD + 0.35));
    const d = norm(lerp3(dPen, UP, kUp));
    const g = lerp3(gPen, H, kUp);
    world.props.stick = { pos: g, rot: [Math.atan2(d[2], d[1]), 0, Math.asin(-d[0])], scale: 1 };

    // ---- writing reveal ----
    world.writing.haiku = revealAt(t);

    // ---- camera: low 3/4 on the writing, slow push, handheld drift ----
    const cp = CAM_POS(t), ct = CAM_TGT(t);
    cam({
      pos: [cp[0] + 0.012 * noise1(t * 0.9, 31), cp[1] + 0.008 * noise1(t * 0.7, 32), cp[2] + 0.012 * noise1(t * 0.8, 33)],
      target: [ct[0] + 0.004 * noise1(t * 0.6, 34), ct[1], ct[2] + 0.004 * noise1(t * 0.6, 35)],
      fov: 30,
    });
    post.dof.aperture = 0.012;

    // ---- name card ----
    const tagK = window01(t, EV.tagSonnet, 19.2, 0.3, 0.4);
    if (tagK > 0.001) overlay.nameTag('Sonnet 5.5', 110, 930, tagK, { accent: '#2EC4B6' });

    // ---- FX (declared every frame with fixed t0) ----
    const head = sonnet.anchor('head');
    emote('sparkle', 16.8, 0.5, [head[0] + 0.1, head[1] + 0.25, head[2]], 0.8, 11);
    emote('hearts3', HD + 0.1, 1.4, [head[0] - 0.2, head[1] + 0.02, head[2]], 0.75, 4);
    burst({ type: 'sparkle', t0: HD, pos: [HEART_X, 0.06, HEART_Z], count: 8, seed: 5, dur: 0.7, dir: [0, 0.25, 0], spread: 0.3, scale: 0.8 });
    for (let i = 1; i < 9; i++) {
      burst({ type: 'sand', t0: sI(i), pos: [GX(i) - HAND_DX, 0.02, BODY_Z - 0.2], count: 6, seed: 40 + i, dur: 0.5, dir: [-0.4, 0.5, 0.6], spread: 0.25, scale: 1.3 });
    }
    burst({ type: 'sand', t0: HOP1, pos: [HEART_PX, 0.02, STEP_Z + 0.2], count: 10, seed: 60, dur: 0.6, dir: [0, 0.6, -0.3], spread: 0.3, scale: 1.3 });
  },
};
