// The shot list. Each shot returns a frame description for scene.compose(): camera, the two looks,
// who stands where and how, water rings, cursor/text, finishing. All times come from the cue sheet.
import { clamp, lerp, ease, seg, key, TAU } from './core.js';
import { C } from './timeline.js';
import { cam } from './cam.js';
import { BARE, SUNRISE, SUMMER, SUNSET, NIGHT, mixLook, tweak, mixc, hex } from './looks.js';
import { POSES, mixPose } from './human.js';
import { CUR, CX } from './scene.js';
import { ZS } from './land.js';

const NIGHT_B = tweak(NIGHT, { u: { uLights: 1 } });
const GOLD = hex('#ffcf7a'), CYAN = hex('#bfe6ff');
const pulse = (t, t0, d) => (t < t0 || t > t0 + d ? 0 : Math.sin(Math.PI * (t - t0) / d));
const blinkAt = (t, ...ts) => Math.max(0, ...ts.map(b => pulse(t, b, 0.22)));
const breathe = t => 0.012 * Math.sin(t * 1.9);
// the terminal cursor: 530 ms on, 530 ms off
const caret = (t, t0 = 0) => (((t - t0) % 1.06 + 1.06) % 1.06 < 0.53 ? 1 : 0);
// a hop: returns { dy, squash }
function hop(t, t0, h = 0.16, d = 0.42) {
  const u = (t - t0) / d;
  if (u < -0.25 || u > 1.3) return { dy: 0, squash: 0 };
  if (u < 0) return { dy: 0, squash: 0.10 * Math.sin(Math.PI * (u + 0.25) / 0.25 * 0.5) };
  if (u <= 1) return { dy: h * 4 * u * (1 - u), squash: -0.07 * Math.sin(Math.PI * u) };
  return { dy: 0, squash: 0.09 * Math.sin(Math.PI * (u - 1) / 0.3) };
}
// Claude's wave: the same small gesture every time
function waveArm(t, t0, d = 1.5) {
  const u = (t - t0) / d;
  if (u <= 0 || u >= 1) return 0;
  const env = Math.min(1, u * 5) * Math.min(1, (1 - u) * 5);
  return env * (1.05 + 0.32 * Math.sin((t - t0) * TAU * 2.4));
}
// the human's hand swinging around the elbow (blended in by amt)
function humanWave(pose, amt, t, speed = 2.2, swing = 0.36) {
  if (amt <= 0) return pose;
  const a = 1.72 + Math.sin(t * TAU * speed) * swing;
  const L = 0.29;
  const hx = pose.elL[0] + Math.cos(a) * L, hy = pose.elL[1] + Math.sin(a) * L;
  return { ...pose, haL: [lerp(pose.haL[0], hx, amt), lerp(pose.haL[1], hy, amt)] };
}

// the drain: each family of colour leaves on its own cue; gold last
const NIGHT_KEYS = ['uStars', 'uMilky', 'uAurora', 'uMeteors', 'uZen', 'uMid', 'uHor', 'uMidEl'];
const CRIMSON_KEYS = ['uCuA', 'uCuLit', 'uCuMid', 'uCuSh', 'uCuRim', 'uCuRimAmt', 'uDeck', 'uDkLit', 'uDkSh', 'uCirrus'];
const GREEN_KEYS = ['uMtFar', 'uMtNear', 'uMtLit', 'uMtLitAmt', 'uHaze', 'uHazeAmt'];
const GOLD_KEYS = ['uBandCol', 'uBandAmt', 'uBandW', 'uGlowCol', 'uGlowAmt', 'uGlowW'];
function drain(t) {
  const kN = seg(t, C.drainNight, C.drainNight + 1.5, ease.inOut2);
  const kC = seg(t, C.drainCrimson, C.drainCrimson + 1.4, ease.inOut2);
  const kG = seg(t, C.drainGreen, C.drainGreen + 1.7, ease.inOut2);
  const kO = seg(t, C.drainGold, C.drainGold + 1.7, ease.inOut2);
  const u = { ...NIGHT.u };
  const mixk = (keys, k) => { for (const n of keys) { const a = NIGHT.u[n], b = n === 'uCuA' ? 0 : BARE.u[n]; u[n] = Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], k)) : lerp(a, b, k); } };
  mixk(NIGHT_KEYS, kN); mixk(CRIMSON_KEYS, kC); mixk(GREEN_KEYS, kG); mixk(GOLD_KEYS, kO);
  const p = { ...mixLook(NIGHT, BARE, kG).p };
  // Claude keeps a gold rim until the gold goes
  const cl = mixLook(NIGHT, BARE, Math.max(kG * 0.6, kO)).p.claude;
  p.claude = { ...cl, rim: mixc(mixc(NIGHT.p.claude.rim, GOLD, kN), BARE.p.claude.rim, kO) };
  p.leaf = NIGHT.p.leaf; p.leafAmt = 1;
  return { look: { u, w: NIGHT.w, p }, kN, kC, kG, kO };
}

const shots = [];
const add = (name, start, end, f) => shots.push({ name, start, end, state: f });

// ------------------------------------------------------------------ 1 · Default
add('default', C.s1, C.s2a, t => {
  const k = seg(t, C.s1, C.s2a, ease.inOutSine);
  const lookX = key(t, [[1.4, 0], [1.9, -0.7], [2.7, -0.7], [3.1, 0.6], [3.8, 0.6], [4.3, -0.5]]);
  const lookY = key(t, [[3.9, 0], [4.4, -0.8]]);
  return {
    t, cam: cam(-2.0, lerp(1.25, 1.02, k), lerp(0, 1.5, k), 0, 1500),
    A: BARE, B: BARE, ownRefl: 1, leafA: 0,
    claude: { pose: { lookX, lookY, blink: blinkAt(t, 2.75, 3.95), squash: breathe(t) } },
    cursor: { a: caret(t) },
    fin: { fade: seg(t, 0.15, C.fadeInEnd, ease.inOut2), bloom: 0.3 },
  };
});

// Claude leaning down the bank, one arm stretched to the water (its hand lands on CUR)
const REACH = { tilt: 0.33, sit: 0.6, armL: -0.95, armLLen: 2.2 };
const reachPose = (k, wv = 0) => ({ tilt: REACH.tilt * k, sit: REACH.sit * k, armL: lerp(wv, REACH.armL, k), armLLen: lerp(1, REACH.armLLen, k) });
// the human kneeling: hand held above the water by h metres
const KDX = -0.12;   // the kneeling human is this much closer to the tip
const kneelPose = h => ({ ...POSES.kneel, haL: [POSES.kneel.haL[0] - h * 0.1, POSES.kneel.haL[1] + h], elL: [POSES.kneel.elL[0] - h * 0.25, POSES.kneel.elL[1] + h * 0.55] });

// ------------------------------------------------------------------ 2a · Hello (medium)
add('hello', C.s2a, C.s2b, t => {
  const k = seg(t, C.s2a, C.s2b, ease.inOutSine);
  const wake = seg(t, C.wake, C.wake + 1.5, ease.inOut2);
  const st = hop(t, C.startle, 0.13, 0.36);
  const wv = waveArm(t, C.waveC, 1.6);
  const lean = seg(t, C.kneel + 0.5, C.kneel + 1.7, ease.inOut) * 0.72;
  // the human: appears, waves back, kneels to the water
  const hw = seg(t, C.waveH, C.waveH + 0.35) * (1 - seg(t, C.waveH + 1.25, C.waveH + 1.6));
  let pose = mixPose(POSES.stand, POSES.wave, hw);
  pose = humanWave(pose, hw, t - C.waveH);
  pose = mixPose(pose, kneelPose(0.2), seg(t, C.kneel, C.kneel + 1.3, ease.inOut));
  return {
    t, cam: cam(-0.2, 0.5, lerp(5.3, 5.8, k), 0, 1750),
    A: BARE, B: mixLook(BARE, SUNRISE, wake), leafA: 0,
    ownRefl: 1 - seg(t, C.appear - 0.4, C.appear + 0.4),
    human: { pose, alpha: seg(t, C.appear - 0.2, C.appear + 0.7), dx: KDX * seg(t, C.kneel, C.kneel + 1.3, ease.inOut) },
    claude: {
      dy: st.dy,
      pose: {
        squash: st.squash + breathe(t), lookX: lerp(-0.6, -0.8, lean), lookY: -0.85, blink: blinkAt(t, C.startle - 0.25, C.waveC + 1.9),
        happy: t > C.waveC - 0.1 && t < C.kneel + 0.2 ? 1 : 0, ...reachPose(lean, wv),
      },
    },
    cursor: { a: t < C.wake ? caret(t) : 1 },
    rings: [{ x: CUR.x, z: CUR.z, t0: C.wake, amt: 0.55, col: GOLD }],
    fin: { bloom: 0.36 },
  };
});

// ------------------------------------------------------------------ 2b · Touch (close)
add('touch', C.s2b, C.s3a, t => {
  const k = seg(t, C.s2b, C.s3a, ease.inOutSine);
  const reach = seg(t, C.s2b - 0.3, C.touch, ease.out2);
  const warm = seg(t, C.touch, C.touch + 1.6, ease.inOut2);
  const A = mixLook(BARE, SUNRISE, warm * 0.3);
  // the gold runs up Claude's arm first
  const Ap = { ...A.p, claude: { ...A.p.claude, rim: mixc(A.p.claude.rim, GOLD, warm), base: mixc(A.p.claude.base, SUNRISE.p.claude.base, warm * 0.5) }, rimAmt: lerp(A.p.rimAmt, 1, warm) };
  return {
    t, cam: cam(0.1, 0.2, lerp(9.9, 10.15, k), -0.055, 2000),
    A: { ...A, p: Ap }, B: SUNRISE, leafA: 0,
    human: { pose: kneelPose(0.2 * (1 - reach)), alpha: 1, dx: KDX },
    claude: { pose: { lookX: -0.8, lookY: -0.9, happy: t > C.touch + 0.25 ? 1 : 0, squash: breathe(t), blink: blinkAt(t, C.touch + 0.05), ...reachPose(lerp(0.72, 1, reach)) } },
    cursor: { a: 1 - seg(t, C.touch - 0.05, C.touch + 0.12) },
    rings: [{ x: CUR.x, z: CUR.z, t0: C.touch, amt: 1.25, col: GOLD }, { x: CUR.x, z: CUR.z, t0: C.touch + 0.45, amt: 0.7, col: GOLD }],
    water: { uRipple: 0.5 },
    fin: { bloom: 0.36 + 0.25 * pulse(t, C.touch, 0.9), white: 0.08 * pulse(t, C.touch, 0.5) },
  };
});

// ------------------------------------------------------------------ 3a · The first sunrise (wide)
add('sunrise', C.s3a, C.s3b, t => {
  const k = seg(t, C.s3a, C.s3b, ease.inOutSine);
  const rise = seg(t, C.sunUp, C.sunUp + 2.6, ease.inOut2);
  const A0 = mixLook(BARE, SUNRISE, clamp(0.3 + rise * 0.7));
  // the sun climbs out of the gap; clouds arrive with the light
  const A = tweak(A0, { u: { uSun: [SUNRISE.u.uSun[0], lerp(-0.012, SUNRISE.u.uSun[1], rise)], uSunAmt: seg(t, C.sunUp, C.sunUp + 1.2), uCuA: seg(t, C.sunUp + 0.3, C.sunUp + 2.2), uCu: SUNRISE.u.uCu, uCuBig: SUNRISE.u.uCuBig, uDeck: SUNRISE.u.uDeck, uDrift: (t - C.s3a) * 0.006 } });
  const B = tweak(SUNRISE, { u: { uDrift: (t - C.s3a) * 0.006 } });
  return {
    t, cam: cam(-2.5, lerp(1.0, 1.35, k), 0.4, lerp(0.0, 0.085, k), 1300),
    A, B, leafA: 0, growA: 0.3 + 0.7 * rise,
    human: { pose: POSES.stand, alpha: 1, back: true },
    claude: { pose: { lookX: -0.75, lookY: 0.55, squash: breathe(t), tilt: -0.03 * rise, blink: blinkAt(t, C.s3a + 2.2), happy: 0 } },
    rings: [{ x: CUR.x, z: CUR.z, t0: C.touch, amt: 1.0, col: GOLD }],
    flareA: rise,
    fin: { bloom: 0.34 + 0.08 * rise, rays: 0.3 * rise },
  };
});

// ------------------------------------------------------------------ 3b · Summer (low, wide, tracking)
add('summer', C.s3b, C.s3c, t => {
  const k = seg(t, C.s3b, C.s3c, ease.lin);
  const h1 = hop(t, C.hop1, 0.2, 0.44), h2 = hop(t, C.hop2, 0.14, 0.38);
  const L = tweak(SUMMER, { u: { uDrift: (t - C.s3b) * 0.012 } });
  const sway = Math.sin((t - C.s3b) * 1.4) * 0.02;
  const pose = { ...POSES.sit, head: [sway, 0.80], neck: [sway * 0.4, 0.66] };
  return {
    t, cam: cam(lerp(-1.2, -1.75, k), 0.5, 3.2, 0.10, 1150),
    A: L, B: L,
    human: { pose, alpha: 1 },
    claude: { dy: h1.dy + h2.dy, pose: { squash: h1.squash + h2.squash + breathe(t), happy: 1, lookY: -0.5, lookX: -0.2, armL: 0.5 * pulse(t, C.hop1, 0.5) + 0.4 * pulse(t, C.hop2, 0.45), armR: 0.5 * pulse(t, C.hop1, 0.5) + 0.4 * pulse(t, C.hop2, 0.45) } },
    fg: { amt: 1, spread: 0.2 },
    fin: { bloom: 0.26, diffuse: 0.05 },
  };
});

// ------------------------------------------------------------------ 3c · Sunset (long lens, silhouettes against the sun)
add('sunset', C.s3c, C.s4, t => {
  const k = seg(t, C.s3c, C.s4, ease.inOutSine);
  const c = cam(-0.7, 0.42, lerp(-3.6, -2.4, k), 0.014, 2300);
  // orbit the background so the sunset gap opens right beside the two of them
  const sx = Math.atan((CX + 0.7) / (ZS - c.z)) + 0.052;
  const L = tweak(SUNSET, { u: { uAzOff: SUNSET.u.uSun[0] - sx, uSun: [SUNSET.u.uSun[0], lerp(0.024, 0.017, k)], uDrift: (t - C.s3c) * 0.004 } });
  return {
    t, cam: c, A: L, B: L,
    human: { pose: POSES.stand, alpha: 1, back: true },
    claude: { pose: { lookX: 0.7, lookY: 0.5, squash: breathe(t), blink: blinkAt(t, C.s3c + 1.6) } },
    birds: { az: sx + lerp(0.10, -0.06, k), el: lerp(0.050, 0.064, k), amt: 1, size: 15 },
    flareA: 0.55, flareB: 0.25,
    fin: { bloom: 0.36, rays: 0.32 },
  };
});

// ------------------------------------------------------------------ 4 · Full context (very wide, tilting up)
const cam4 = k => cam(-1.6, lerp(0.8, 1.25, k), 2.5, lerp(0.12, 0.2, k), 1000);
add('night', C.s4, C.s5a, t => {
  const k = seg(t, C.s4, C.s5a - 0.5, ease.inOutSine);
  const tt = t - C.s4;
  const A = tweak(NIGHT, { u: { uDrift: tt * 0.002 } });
  const B = tweak(NIGHT_B, { u: { uDrift: tt * 0.002 } });
  return {
    t, cam: cam4(k), A, B,
    human: { pose: POSES.sitUp, alpha: 1 },
    claude: { pose: { lookY: 1, lookX: lerp(-0.4, 0.3, k), tilt: -0.10, squash: breathe(t), blink: blinkAt(t, C.s4 + 2.4, C.s4 + 4.6), glint: [0.5, 1, 0.85], glintAmt: 1 } },
    fliesA: 0.9, fliesB: 0.9,
    fin: { bloom: 0.44, diffuse: 0.08 },
  };
});

// ------------------------------------------------------------------ 5a · Claude looks down (medium, low)
add('lookdown', C.s5a, C.s5b, t => {
  const k = seg(t, C.s5a, C.s5b, ease.inOutSine);
  const down = seg(t, C.lookDown, C.lookDown + 0.45, ease.inOut);
  const hp = mixPose(POSES.sitUp, POSES.kneel, seg(t, C.cursorBack, C.s5b, ease.inOut));
  return {
    t, cam: cam(0.05, 0.42, lerp(7.6, 7.9, k), -0.035, 1800),
    A: NIGHT, B: NIGHT_B,
    human: { pose: hp, alpha: 1, dx: KDX * seg(t, C.cursorBack, C.s5b, ease.inOut) },
    claude: { pose: { lookY: lerp(0.95, -0.9, down), lookX: lerp(0.1, -0.7, down), tilt: lerp(-0.07, 0.05, down), blink: blinkAt(t, C.lookDown - 0.12), squash: breathe(t), glint: mixc([0.35, 1, 0.8], [0.8, 0.5, 1], 0.5 + 0.5 * Math.sin(t * 1.3)), glintAmt: 1 - down * 0.4 } },
    cursor: { a: t > C.cursorBack ? caret(t, C.cursorBack) : 0 },
    fliesA: 0.9, fliesB: 0.9,
    fin: { bloom: 0.44, diffuse: 0.08 },
  };
});

// ------------------------------------------------------------------ 5b · /clear (Claude's point of view, into the water)
const CMD = '/clear';
add('clear', C.s5b, C.s6a, t => {
  const k = seg(t, C.s5b, C.s6a, ease.inOutSine);
  let n = 0; for (const kt of C.keys) if (t >= kt) n++;
  const last = n ? C.keys[n - 1] : -9;
  const pop = Math.max(0, 1 - (t - last) / 0.14);
  const gone = seg(t, C.enter + 0.08, C.textGone, ease.in2);
  const flash = pulse(t, C.enter, 0.3);
  const typing = t < C.keys[C.keys.length - 1] + 0.2;
  const glow = 0.22 + 0.11 * n + 0.10 * pop + 0.5 * flash - 0.5 * seg(t, C.enter + 0.2, C.enter + 1.4);
  const dip = seg(t, C.keys[5] + 0.5, C.keys[5] + 1.8, ease.inOut) * 0.5 + seg(t, C.enter + 0.1, C.enter + 1.2, ease.inOut) * 0.5;
  const B = tweak(NIGHT_B, { u: { uAurEl: 0.20, uCu: 0.3, uCuBig: 0, uDeck: 0.15, uMtH: 0.8, uDrift: (t - C.s5b) * 0.002 } });
  const c = cam(CUR.x + 0.1, 0.75, ZS - 0.6, -0.95, 1100);
  const cSky = cam(0, -1, 0, 0.47, 1250);
  // where the command sits on the water (world), for the ring that enter sends out
  const ty = 846, sy = 540 - ty, cs = Math.cos(c.pitch), sn = Math.sin(c.pitch);
  const ry = sy * cs + c.f * sn, rz = -sy * sn + c.f * cs, th = c.y / -ry;
  return {
    t, time: t, cam: c, camB: cSky, A: NIGHT, B, noLand: true,
    pov: {
      bust: { glow: clamp(glow, 0.12, 1), dip, bob: Math.sin(t * 1.1) * 4 - (typing ? pop * 3 : 0), rim: [0.45, 1, 0.85], rim2: [0.95, 0.55, 0.85] },
      arms: { dy: 26 * seg(t, C.enter, C.enter + 0.5, ease.out) + 6 * Math.sin(t * 1.3), x: lerp(905, 885, k) },
    },
    text: { str: CMD, n, x: 960, y: ty, a: (1 - gone) * (1 + 0.6 * flash), pop, caret: t > C.enter ? 0 : typing ? 1 : caret(t, C.keys[5]) },
    rings: C.keys.map((kt, i) => ({ x: c.x + (i - 2.5) * 0.05, z: c.z + rz * th, t0: kt, amt: 0.22, col: CYAN })).filter(r => t >= r.t0).slice(-5)
      .concat([{ x: c.x, z: c.z + rz * th, t0: C.enter, amt: 0.8, col: CYAN }]),
    water: { uRipple: 0.36, uDeepAmt: 0.22, uGlit: 0, uDash: 0, uMistAmt: 0 },
    fin: { bloom: 0.5, diffuse: 0.1, white: 0.07 * flash },
    post: { vig: 0.3 },
  };
});

// ------------------------------------------------------------------ 6a · The tide goes out (wide)
add('drain', C.s6a, C.s6b, t => {
  const k = seg(t, C.s6a, C.s6b, ease.inOutSine);
  const d = drain(t);
  return {
    t, cam: cam(-1.6, 1.25, lerp(2.5, 3.1, k), lerp(0.2, 0.16, k), 1000),
    A: d.look, B: NIGHT_B,
    leafA: 1 - d.kG, growA: 1, motes: { t0: C.drainGreen, t1: C.drainGreen + 1.7 }, motePal: NIGHT.p,
    human: { pose: POSES.kneel, alpha: 1, dx: KDX },
    claude: { pose: { lookY: lerp(1, 0.6, d.kG), lookX: key(t, [[C.s6a, 0.2], [C.drainNight + 0.8, -0.5], [C.drainCrimson + 0.7, 0.6], [C.drainGreen + 0.9, 0.75]]), tilt: lerp(-0.10, 0, seg(t, C.drainCrimson, C.s6b)), squash: breathe(t), blink: blinkAt(t, C.drainCrimson + 0.2), glint: mixc([0.5, 1, 0.85], GOLD, d.kN), glintAmt: 1, bounce: BOUNCE, bounceAmt: 0.45 * d.kN } },
    fliesA: 0.9 * (1 - d.kN), fliesB: 0.9,
    fin: { bloom: 0.44 - 0.1 * d.kN, diffuse: 0.08 },
  };
});

// ------------------------------------------------------------------ 6b · The gold goes last (close on Claude)
const BOUNCE = hex('#58c8e8');
add('eyes', C.s6b, C.s7, t => {
  const k = seg(t, C.s6b, C.s7, ease.inOutSine);
  const d = drain(t);
  const bl = pulse(t, C.blink, 0.42);
  const after = t > C.blink + 0.21 ? 1 : 0;
  return {
    t, cam: cam(CX - 0.02, 0.66, lerp(8.6, 8.95, k), 0.035, 3000),
    A: d.look, B: NIGHT_B, leafA: 0,
    human: { pose: POSES.kneel, alpha: 1, dx: KDX },
    claude: { pose: { lookY: after ? 0 : lerp(0.75, 0.2, d.kO), lookX: after ? 0 : -0.15, blink: bl, squash: breathe(t), glint: GOLD, glintAmt: (1 - d.kO) * (1 - after), bounce: BOUNCE, bounceAmt: 0.5 } },
    fin: { bloom: 0.34 },
  };
});

// ------------------------------------------------------------------ 7 · After (one long held shot)
add('after', C.s7, C.end, t => {
  const up = seg(t, C.craneUp, C.end, ease.inOutSine);
  const lookX = key(t, [[C.s7 + 0.6, 0], [C.lookAround, 0.7], [C.lookAround + 0.9, 0.7], [C.lookAround + 1.4, -0.6], [C.notice, -0.6], [C.notice + 0.3, -0.7]]);
  const lookY = key(t, [[C.notice - 0.2, 0], [C.notice + 0.25, -0.85]]);
  const st = hop(t, C.notice + 0.25, 0.09, 0.32);
  const wv = waveArm(t, C.waveAgain, 1.6);
  // the human: gets up, stands very still, and only then lifts a hand
  const stand = seg(t, C.s7 + 0.4, C.s7 + 2.6, ease.inOut);
  const back = seg(t, C.waveBack, C.waveBack + 1.5, ease.inOut);
  let pose = mixPose(POSES.kneel, POSES.stand, stand);
  pose = mixPose(pose, POSES.wave, back * 0.85);
  pose = humanWave(pose, back * seg(t, C.waveBack + 1.3, C.waveBack + 1.9), t - C.waveBack, 0.75, 0.2);
  return {
    t, cam: cam(lerp(-0.75, -2.0, up), lerp(0.75, 2.6, up), lerp(6.6, -2.4, up), lerp(-0.10, -0.03, up), lerp(1700, 1500, up)),
    A: BARE, B: NIGHT_B, leafA: 0,
    human: { pose, alpha: 1, dx: KDX * (1 - stand) },
    claude: {
      dy: st.dy,
      pose: { lookX, lookY, squash: st.squash + breathe(t), blink: blinkAt(t, C.s7 + 0.5, C.lookAround + 1.15, C.notice + 0.1, C.waveAgain + 2.6, C.waveBack + 0.3), happy: t > C.waveAgain - 0.1 && t < C.waveAgain + 2.4 ? 1 : 0, armL: wv, bounce: BOUNCE, bounceAmt: 0.45 },
    },
    cursor: { a: t > C.s7 + 1.6 ? caret(t, C.s7 + 1.6) : 0 },
    fliesB: 0.9,
    fin: { bloom: 0.34, fade: 1 - seg(t, C.fadeOut, C.fadeOut + 2.3, ease.inOut2) },
  };
});

shots.sort((a, b) => a.start - b.start);
export { shots };
