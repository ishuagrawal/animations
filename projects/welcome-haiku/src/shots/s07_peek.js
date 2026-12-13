// s07_peek (bars 16-18, 38.4-43.2 s): Haiku ducks back into its shell and the lid shuts like a hat-egg.
// Opus kneels and offers a gift. The lid lifts, Haiku peeks out, spots the gift, hops out and takes it.
// Sonnet watches softly from the back left. Storyboard: docs/STORYBOARD.md (s07_peek).
import * as E from '../core/ease.js';
import { EV, B } from '../core/timeline.js';
import { walkPhase } from '../characters/clawd.js';

const { track, prog, lerp, lerp3, inOutSine, outQuad, outBack, lerpAngle, noise1, autoBlink, wobble } = E;
const PI = Math.PI;

// ---- staging (metres). After the pop the bottom shell sits at HATCH (defaultWorldState → HATCH_OFFSET). ----
const HATCH = [-0.2, 0, 0.3];          // the bottom shell
const LID_REST = [-0.2, 0.359, 0.3];   // closed lid centre: shell base + HAIKU_TOP_C
const LID_GAP = [-0.2, 0.439, 0.3];    // lid lifted 0.08 m: the seam (y ≈ 0.253) opens
const DUCK_Y = -0.12;                  // ducked: head sits under the rim
const PEEK_Y = 0.02;                   // popped up: eyes show over the rim (eye row ≈ 0.27 m at scale 0.72)
const HIDE_SCALE = 0.72;               // Haiku folds down to fit inside the 0.36 m shell
const LAND_SPOT = [-0.55, 0, 0.45];    // beside the shell, toward Opus
const HAIKU_ROT = 0.5;                 // faces the camera
const GIFT_SAND = [-1.05, 0, 0.55];    // left on the sand in s02
const GIFT_SAND_ROT = [0, 0.4, 0];
const GIFT_HELD_ROT = [0, 2.14, PI / 2]; // stood on its edge, dome (face) toward the camera at 3/4 front
const OPUS_0 = [-1.25, 0, -0.85];      // starts further back (keeps his head in frame), then steps in
const OPUS_K = [-1.5, 0, -0.25];       // kneel spot, left of the shell: its reaching arm lands ~0.35 m from the egg
const OPUS_ROT = 0.15;                 // near-front 3/4: its right arm reaches out in front of the egg, not behind it
const SONNET_Q = [-2.35, 0, -0.3];     // soft background, left of Opus; its 0.8 m body clears the castle footprint
const SONNET_ROT = 1.1;

// ---- timing (global seconds; event constants from timeline.js) ----
const WALK0 = 38.4, WALK1 = 38.9;      // Opus steps into his kneel spot
const KNEEL1 = 39.7;                   // kneel finished (squash 0.3, lean 0.4)
const HIDE = EV.hide;                  // 38.7 Haiku ducks
const DUCK1 = HIDE + 0.3;
const LID_ON = B(16, 1.33);            // 39.2 lid shut over the shell
const PICK0 = 39.9, PICK1 = 40.2;      // Opus scoops the gift from the sand
const OFFER = EV.offer;                // 40.2 gift held out toward the egg
const PEEK = EV.peek;                  // 41.4 lid lifts, Haiku peeks
const SPOT = PEEK + 0.7;               // 42.1 spots the gift
const COME = EV.comeOut;               // 42.3 hops out
const LAND = COME + 0.5;               // 42.8 lands beside the shell
const HANDOFF0 = COME + 0.1, HANDOFF1 = COME + 0.6;
const LID_HOME1 = LAND + 0.05;         // lid flies back onto the head as the hat

// ---- Opus: step to the kneel spot, kneel, scoop the gift, hold it out ----
const oS = (t) => inOutSine(prog(t, WALK0, WALK1));
const oLen = Math.hypot(OPUS_K[0] - OPUS_0[0], OPUS_K[2] - OPUS_0[2]);
const opusSquash = track([[WALK0, 0], [KNEEL1, 0.3, 'inOutSine']]);   // starts bending as he steps in, so his face stays in frame
const opusLean = track([[WALK0, 0], [KNEEL1, 0.4, 'inOutSine']]);
const opusArmR = track([
  [38.4, [0, 0]], [39.4, [0, 0]],
  [PICK0, [-0.7, 0.9], 'inOutSine'],        // reach down to the sand
  [PICK1, [-0.1, 0.9], 'inOutSine'],        // scoop up
  [40.5, [0.3, 1.2], 'outBack'],            // hold the gift out toward the egg
  [42.4, [0.3, 1.2]],
  [42.9, [0.2, 0.3], 'inOutSine'],          // hand the gift over, then relax
  [43.2, [0.15, 0.2]],
]);
const opusArmL = track([[38.4, [0, 0.1]], [40.2, [-0.1, 0.9], 'inOutSine'], [42.9, [-0.1, 0.9]], [43.2, [0, 0.3]]]);   // left arm folds forward (keeps the silhouette narrow)
const opusBlush = track([[38.4, 0.2], [40.2, 0.6, 'inOutSine'], [42.9, 1, 'inOutSine']]);
const opusLegs = track([[WALK0, 1], [WALK1 - 0.1, 1], [WALK1, 0, 'linear']]);

// ---- Sonnet: stands in the background, arms forward, watching the egg ----
const sonnetArm = track([[38.4, [0, 0]], [39.4, [0.25, 1.0], 'outBack']]);
const sonnetBlush = track([[OFFER, 0], [OFFER + 0.5, 0.5, 'inOutSine']]);

// ---- Haiku ----
const haikuY = track([
  [38.4, 0], [HIDE, 0],
  [DUCK1, DUCK_Y, 'inQuad'],                // ducks down into the shell
  [PEEK - 0.05, DUCK_Y],
  [PEEK + 0.35, PEEK_Y, 'outBack'],         // pushes up to peek over the rim
]);
const haikuSq = track([[38.4, 0], [38.62, 0.22, 'inQuad'], [HIDE + 0.12, -0.05, 'outQuad'], [DUCK1, 0, 'inOutSine']]);
const haikuSqHop = track([[COME, 0], [COME + 0.15, -0.3, 'outQuad'], [LAND, 0.22, 'inQuad'], [LAND + 0.35, 0, 'outQuad']]);
const haikuArmL = track([
  [38.4, [0.3, 0]], [38.62, [1.0, 0.3], 'outQuad'], [38.95, [0.3, 0], 'inOutSine'],
  [41.2, [0.1, 0]], [PEEK + 0.15, [0.25, 1.2], 'outBack'],   // hands come up onto the rim while peeking
  [SPOT, [1.1, 0.35], 'outBack'],          // spots the gift, arm up
  [COME + 0.05, [1.3, 0.3], 'outQuad'],    // hop
  [LAND, [1.0, 0.8], 'inOutSine'],         // presents the gift forward, in front of the chest
  [43.2, [1.0, 0.85]],
]);
const haikuArmR = track([
  [38.4, [0.3, 0]], [38.62, [1.0, 0.3], 'outQuad'], [38.95, [0.3, 0], 'inOutSine'],
  [41.2, [0.1, 0]], [PEEK + 0.15, [0.25, 1.2], 'outBack'],
  [SPOT, [1.1, 0.2], 'outBack'],
  [COME + 0.05, [1.3, 0.2], 'outQuad'],
  [LAND, [1.1, 0.2], 'inOutSine'],
  [43.2, [1.0, 0.1]],
]);
const haikuYaw = track([
  [PEEK, 0], [41.65, -0.5, 'inOutSine'], [41.95, 0.5, 'inOutSine'],
  [SPOT, -0.35, 'inOutSine'], [COME, -0.35], [COME + 0.5, 0, 'inOutSine'],
]);
const haikuLook = track([[PEEK, 0], [41.65, -0.9, 'inOutSine'], [41.95, 0.9, 'inOutSine'], [SPOT, -0.6, 'inOutSine'], [COME, -0.6], [COME + 0.4, 0, 'inOutSine']]);
const haikuBlush = track([[COME + 0.2, 0], [COME + 0.6, 1, 'inOutSine']]);

function haikuScale(t) {
  if (t < HIDE) return 1;
  if (t < DUCK1) return lerp(1, HIDE_SCALE, inOutSine(prog(t, HIDE, DUCK1)));
  if (t < COME) return HIDE_SCALE;
  return lerp(HIDE_SCALE, 1, outBack(prog(t, COME, COME + 0.45)));   // springs back to full size
}

export default {
  id: 's07_peek',
  update(ctx) {
    const { t, cast, world, emote, cam } = ctx;

    // ---- Opus ----
    const s = oS(t);
    const oPos = lerp3(OPUS_0, OPUS_K, s);
    const oRot = lerpAngle(0, OPUS_ROT, s);
    const oArmR = opusArmR(t), oArmL = opusArmL(t);
    cast.opus.pose({
      pos: oPos, rotY: oRot,
      squash: opusSquash(t), lean: opusLean(t),
      armL: { up: oArmL[0], fwd: oArmL[1] }, armR: { up: oArmR[0], fwd: oArmR[1] },
      legs: { phase: walkPhase(s * oLen, cast.opus.scale), amount: clamp01(opusLegs(t)) },
      eyes: 'happy', blink: autoBlink(t, 1), blush: opusBlush(t), mouth: 'none',
    });
    const handR = cast.opus.anchor('handR');
    const opusHead = cast.opus.anchor('head');

    // ---- Sonnet ----
    const sa = sonnetArm(t);
    cast.sonnet.pose({
      pos: SONNET_Q, rotY: SONNET_ROT,
      armL: { up: sa[0], fwd: sa[1] }, armR: { up: sa[0], fwd: sa[1] },
      eyes: t < OFFER ? 'open' : 'happy', blink: autoBlink(t, 2),
      blush: sonnetBlush(t), tilt: t < OFFER ? 0 : 0.05 * Math.sin((t - OFFER) * 3),
    });

    // ---- Haiku: stands in the shell, ducks, peeks, hops out ----
    const hk = prog(t, COME, LAND);
    let hx = HATCH[0], hz = HATCH[2];
    let hy = haikuY(t);
    if (t >= COME) {
      hy = lerp(PEEK_Y, 0, hk) + 4 * 0.25 * hk * (1 - hk);     // 0.25 m arc out of the gap
      hx = lerp(HATCH[0], LAND_SPOT[0], inOutSine(hk));
      hz = lerp(HATCH[2], LAND_SPOT[2], outQuad(hk));
    }
    const squash = t < COME ? haikuSq(t) : haikuSqHop(t);
    const hatOn = t < HIDE || t >= LID_HOME1;
    const aL = haikuArmL(t), aR = haikuArmR(t);
    const eyes = t < HIDE ? 'wide' : t < PEEK ? 'closed' : t < 41.7 ? 'wide' : t < SPOT ? 'open' : t < COME + 0.3 ? 'star' : 'happy';
    const mouth = (t >= HIDE && t < HIDE + 0.25) || (t >= PEEK && t < PEEK + 0.3) ? 'o' : t >= COME + 0.3 ? 'smile' : 'none';
    const shiver = t < HIDE ? 0.25 : t >= SPOT && t < COME ? 0.5 : 0;
    cast.haiku.pose({
      pos: [hx, hy, hz], rotY: HAIKU_ROT + haikuYaw(t), squash, tilt: 0,
      armL: { up: aL[0], fwd: aL[1] }, armR: { up: aR[0], fwd: aR[1] },
      eyes, look: [haikuLook(t), 0], blink: autoBlink(t, 3), blush: haikuBlush(t),
      mouth, shiver, hat: hatOn,
    });
    cast.haiku.root.scale.setScalar(haikuScale(t));          // after pose: the director resets scale each frame
    const headNow = cast.haiku.anchor('head');
    const headTop = [headNow[0], headNow[1] + 0.1, headNow[2]];
    const handL = cast.haiku.anchor('handL');

    // ---- the lid (world.hEgg.top): flies off the head and shuts, lifts for the peek, flies back as the hat ----
    const h = world.hEgg;
    if (t >= HIDE && t < LID_ON) {
      const k = inOutSine(prog(t, HIDE, LID_ON));
      const p = lerp3(headTop, LID_REST, k);
      p[1] += 0.15 * Math.sin(PI * k);
      h.top = { attached: false, pos: p, rot: [0, 0, lerp(0.17, 0, k)] };
    } else if (t >= LID_ON && t < PEEK) {
      h.top = { attached: true, pos: null, rot: [0, 0, 0] };    // shut: the egg is closed
      h.wobble = 0.05 * wobble(t, LID_ON, 6, 3.5) + 0.03 * wobble(t, PICK0, 5, 3.5);   // trembles, then Opus's reach bumps it
    } else if (t >= PEEK && t < COME) {
      const k = inOutSine(prog(t, PEEK, PEEK + 0.3));
      h.top = { attached: false, pos: lerp3(LID_REST, LID_GAP, k), rot: [0, 0, 0.08 * k] };
      h.wobble = 0.03 * wobble(t, PEEK, 4, 3);
    } else if (t >= COME && t < LID_HOME1) {
      const k = inOutSine(prog(t, COME, LID_HOME1));
      const p = lerp3(LID_GAP, headTop, k);
      p[1] += 0.12 * Math.sin(PI * k);
      h.top = { attached: false, pos: p, rot: [0, 0, lerp(0.06, 0.17, k)] };
      h.wobble = 0.08 * wobble(t, COME, 4, 3);
    } else if (t >= LID_HOME1) {
      h.top = { attached: false, pos: null, rot: [0, 0, 0] };   // the lid is the hat again
    }

    // ---- the gift: sand -> Opus's paw -> held out -> Haiku's hands ----
    let gift;
    if (t < PICK0) {
      gift = { pos: GIFT_SAND, rot: GIFT_SAND_ROT, scale: 1 };
    } else if (t < OFFER) {
      const k = inOutSine(prog(t, PICK0, PICK1));
      const p = lerp3(GIFT_SAND, handR, k);
      p[1] += 0.3 * Math.sin(PI * k);
      gift = { pos: p, rot: lerp3(GIFT_SAND_ROT, GIFT_HELD_ROT, k), scale: lerp(1, 1.8, k) };
    } else if (t < HANDOFF0) {
      gift = { pos: [handR[0] - 0.05, handR[1] + 0.03, handR[2] + 0.06], rot: GIFT_HELD_ROT, scale: 1.8 };
    } else if (t < HANDOFF1) {
      const k = inOutSine(prog(t, HANDOFF0, HANDOFF1));
      const p = lerp3(handR, handL, k);
      p[1] += 0.15 * Math.sin(PI * k);
      gift = { pos: p, rot: GIFT_HELD_ROT, scale: lerp(1.8, 1.6, k) };
    } else {
      gift = { pos: [handL[0] + 0.08, handL[1], handL[2] + 0.12], rot: GIFT_HELD_ROT, scale: 1.6 };   // presented in front of the chest
    }
    world.props.giftShell = gift;

    // ---- emotes (declared every frame; the FX layer draws the live ones) ----
    const above = [HATCH[0], 0.78, HATCH[2]];
    emote('bang', 38.4, 0.5, above, 0.8, 1);
    emote('question', PEEK + 0.1, 0.9, above, 0.8, 2);
    emote('sparkle', SPOT, 0.8, [-0.5, 0.6, 0.45], 0.9, 3);
    emote('heart', COME + 0.4, 1.2, [opusHead[0], opusHead[1] + 0.25, opusHead[2]], 1.2, 5);
    emote('hearts3', LAND + 0.05, 1.6, [LAND_SPOT[0], 0.72, LAND_SPOT[2]], 0.8, 4);

    // ---- camera: low front 3/4 from the right at Haiku's height, slow handheld drift ----
    const drift = [0.008 * noise1(t * 0.7, 5), 0.006 * noise1(t * 0.6, 6), 0.008 * noise1(t * 0.5, 7)];
    const pos = [1.3 + drift[0], 0.42 + drift[1], 2.8 + drift[2]];
    const target = [-0.6, 0.34, 0.15];
    const focus = Math.hypot(pos[0] - HATCH[0], pos[1] - 0.3, pos[2] - HATCH[2]);
    cam({ pos, target, fov: 30, focus });
  },
};

function clamp01(a) { return Math.max(0, Math.min(1, a)); }
