// Pose vocabulary. A pose is { pos, yaw, bob, hipZ, squash, j: {bone: [x,y,z] deg}, curlL, curlR,
// thumbL, thumbR, face: {...} }. Builders below return fresh objects; mix() blends two poses.
import { lerp, clamp, smooth } from './kit.js';

// which lead is being posed ('L' Lauren ~2.3 heads, 'T' Tibo ~2.7 heads): leads.js sets it on entry,
// so heights that depend on the rig (seats, knees, the reach of the arms) come out right for each
let WHO = 'L';
export function setWho(w) { WHO = w; }
const byWho = (l, t) => (WHO === 'T' ? t : l);

export function base() {
  return { pos: [0, 0, 0], yaw: 0, bob: 0, hipZ: 0, squash: 1, j: {}, curlL: 0.3, curlR: 0.3, face: {} };
}

const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'upper_armL', 'upper_armR', 'forearmL', 'forearmR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];

export function mix(a, b, u) {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const o = base();
  o.pos = a.pos.map((v, i) => lerp(v, b.pos[i], u));
  let dy = (b.yaw ?? 0) - (a.yaw ?? 0);
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  o.yaw = (a.yaw ?? 0) + dy * u;
  for (const k of ['bob', 'hipZ', 'squash', 'curlL', 'curlR', 'thumbL', 'thumbR', 'spreadL', 'spreadR']) {
    const va = a[k] ?? (k === 'squash' ? 1 : k.startsWith('curl') ? 0.3 : 0), vb = b[k] ?? (k === 'squash' ? 1 : k.startsWith('curl') ? 0.3 : 0);
    o[k] = lerp(va, vb, u);
  }
  const keys = new Set([...Object.keys(a.j), ...Object.keys(b.j)]);
  for (const k of keys) {
    const va = a.j[k] ?? [0, 0, 0], vb = b.j[k] ?? [0, 0, 0];
    o.j[k] = [0, 1, 2].map((i) => lerp(va[i] ?? 0, vb[i] ?? 0, u));
  }
  o.face = u < 0.5 ? a.face : b.face;
  return o;
}

// add joint rotations of `d` onto pose p (in place)
export function add(p, d, k = 1) {
  for (const [b, v] of Object.entries(d)) {
    const c = p.j[b] ?? [0, 0, 0];
    p.j[b] = [c[0] + (v[0] ?? 0) * k, c[1] + (v[1] ?? 0) * k, c[2] + (v[2] ?? 0) * k];
  }
  return p;
}

// ---------- building blocks ----------
// arms: side +1 = left. raise (sideways, deg), fwd (deg forward swing), bend (elbow, deg), twist
export function arm(side, raise = 0, fwd = 0, bend = 0, wrist = [0, 0, 0]) {
  const S = side > 0 ? 'L' : 'R';
  return {
    ['upper_arm' + S]: [-fwd, 0, raise * side],
    ['forearm' + S]: [-bend, 0, 0],
    ['hand' + S]: [wrist[0], wrist[1] * side, wrist[2] * side],
  };
}
export function leg(side, lift = 0, knee = 0, foot = 0, out = 0) {
  const S = side > 0 ? 'L' : 'R';
  return { ['thigh' + S]: [-lift, 0, out * side], ['shin' + S]: [knee, 0, 0], ['foot' + S]: [foot, 0, 0] };
}

export function stand(face = {}) {
  const p = base();
  add(p, arm(1, -6, 4, 12));
  add(p, arm(-1, -6, 4, 12));
  p.face = face;
  return p;
}

// lauren's avatar pose: hugging the split sweet potato up under her chin
export function hugPotato(face = { eye: 'happy', mouth: 'smile' }) {
  const p = base();
  add(p, { spine: [4, 0, 0], chest: [3, 0, 0], neck: [-4, 0, 0], head: [-2, 0, 4] });
  add(p, arm(1, -14, 52, 95, [10, 0, 0]));
  add(p, arm(-1, -14, 52, 95, [10, 0, 0]));
  p.curlL = 0.55; p.curlR = 0.55;
  p.face = face;
  return p;
}

// run cycle — phase in cycles; k = intensity. Chibi run: big arm pump, forward lean, head bob.
export function run(phase, k = 1, face = {}) {
  const p = base();
  const a = phase * Math.PI * 2;
  const s = Math.sin(a), c = Math.cos(a);
  const lean = 14 * k;
  add(p, { hips: [lean * 0.4, 6 * s * k, 0], spine: [lean * 0.4, -8 * s * k, 0], chest: [lean * 0.3, -6 * s * k, 0], neck: [-lean * 0.5, 4 * s * k, 0], head: [-lean * 0.3, 3 * s * k, 0] });
  // legs: L leads at s>0
  const liftL = 38 * s * k + 10 * k, liftR = -38 * s * k + 10 * k;
  const kneeL = (s < 0 ? 75 * -s : 30 * (1 - c * 0.3)) * k, kneeR = (s > 0 ? 75 * s : 30 * (1 - c * 0.3)) * k;
  add(p, leg(1, liftL, kneeL, -10 * s * k));
  add(p, leg(-1, liftR, kneeR, 10 * s * k));
  add(p, arm(1, -10, -45 * s * k, 70 * k));
  add(p, arm(-1, -10, 45 * s * k, 70 * k));
  p.bob = (0.035 * Math.abs(Math.cos(a)) - 0.015) * k;
  p.curlL = 0.7; p.curlR = 0.7;
  p.face = face;
  return p;
}

// ---------- the film's vocabulary ----------
export function walk(phase, k = 1, face = {}) {
  const p = base();
  const a = phase * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
  add(p, { hips: [2, 5 * s * k, 2 * s * k], spine: [2, -6 * s * k, 0], chest: [0, -4 * s * k, -2 * s * k], head: [-2, 3 * s * k, 0] });
  add(p, leg(1, 26 * s * k + 4, s < 0 ? 40 * -s * k : 8, -6 * s));
  add(p, leg(-1, -26 * s * k + 4, s > 0 ? 40 * s * k : 8, 6 * s));
  add(p, arm(1, -8, -26 * s * k, 22));
  add(p, arm(-1, -8, 26 * s * k, 22));
  p.bob = 0.016 * Math.abs(Math.cos(a)) * k - 0.006;
  p.face = face;
  return p;
}
// strut: Tibo's swagger walk — a bounce and a shoulder roll
export function strut(phase, face = {}) {
  const p = walk(phase, 1.1, face);
  const a = phase * Math.PI * 2;
  add(p, { chest: [-4, 6 * Math.sin(a), 4 * Math.sin(a)], head: [-3, -4 * Math.sin(a), 3 * Math.sin(a)] });
  p.bob += 0.012 * Math.abs(Math.sin(a));
  return p;
}
export function sit(rockH, face = {}) {
  const p = base();
  p.bob = rockH - byWho(0.252, 0.4);
  p.hipZ = -0.04;
  add(p, { hips: [-6, 0, 0], spine: [2, 0, 0], chest: [4, 0, 0] });
  add(p, leg(1, 84, 86, 4, 10));
  add(p, leg(-1, 84, 86, 4, 10));
  p.face = face;
  return p;
}
export function crouch(k = 1, face = {}) {
  const p = base();
  add(p, { hips: [18 * k, 0, 0], spine: [16 * k, 0, 0], chest: [8 * k, 0, 0], neck: [-14 * k, 0, 0], head: [-14 * k, 0, 0] });
  add(p, leg(1, 50 * k, 80 * k, -26 * k, 4));
  add(p, leg(-1, 20 * k, 50 * k, -20 * k, 4));
  add(p, arm(1, 8, -20 * k, 60 * k));
  add(p, arm(-1, 8, 40 * k, 70 * k));
  p.bob = -0.1 * k;
  p.curlL = 0.8; p.curlR = 0.8;
  p.face = face;
  return p;
}
export function dangle(sway = 0, face = {}) {
  const p = base();
  add(p, arm(1, 20, 170, 10));
  add(p, arm(-1, 20, 170, 10));
  add(p, leg(1, 10 + 20 * sway, 30, -10));
  add(p, leg(-1, -10 - 20 * sway, 20, -10));
  add(p, { spine: [-4, 0, 6 * sway], head: [-10, 0, 0] });
  p.curlL = 0.95; p.curlR = 0.95;
  p.face = face;
  return p;
}
// finger snap with the right hand held up beside the head (k: 0 down … 1 up), click 0..1 (thumb release)
export function snapPose(k = 1, click = 0, face = {}) {
  const p = base();
  add(p, { chest: [-4 * k, -8 * k, 0], head: [-6 * k, -10 * k, 0] });
  add(p, arm(-1, 40 * k, 60 * k, 100 * k, [0, 0, 0]));
  add(p, arm(1, -6, 6, 16));
  p.curlR = 0.6 - 0.2 * click; p.thumbR = 0.2 + 0.7 * click; p.spreadR = 0.2;
  p.face = face;
  return p;
}
export function dazed(sway = 0, face = { eye: 'closed', mouth: 'wobble' }) {
  const p = base();
  p.bob = byWho(-0.25, -0.395);
  add(p, leg(1, 80, 30, 0, 18));
  add(p, leg(-1, 80, 30, 0, 18));
  add(p, { spine: [-8, 0, 8 * Math.sin(sway)], head: [0, 10 * Math.sin(sway * 1.3), 12 * Math.sin(sway)] });
  add(p, arm(1, 30, 10, 20));
  add(p, arm(-1, 30, 10, 20));
  p.face = face;
  return p;
}
export function fly(k = 1, face = {}) {
  const p = base();
  add(p, arm(1, 120 * k, 30, 20));
  add(p, arm(-1, 120 * k, 30, 20));
  add(p, leg(1, 30, 70, -20, 10));
  add(p, leg(-1, -10, 40, -20, 10));
  add(p, { spine: [-10 * k, 0, 0], head: [-14 * k, 0, 0] });
  p.curlL = 0.1; p.curlR = 0.1; p.spreadL = 1; p.spreadR = 1;
  p.face = face;
  return p;
}
export function tug(heave = 0, side = 1, face = {}) {
  // pulling back on something held at chest height in front; heave -1..1
  const p = base();
  const h = heave;
  add(p, { hips: [-14 - 6 * h, 0, 0], spine: [-10 - 4 * h, 0, 0], chest: [-4, 0, 0], neck: [10, 0, 0], head: [8, 0, 0] });
  add(p, leg(1, 34 + 8 * h, 20, -14, 6));
  add(p, leg(-1, -18, 14, 18, 6));
  add(p, arm(1, -10, 92, 18 + 10 * h));
  add(p, arm(-1, -10, 92, 18 + 10 * h));
  p.bob = -0.05;
  p.hipZ = -0.04;
  p.curlL = 0.95; p.curlR = 0.95;
  p.face = face;
  return p;
}
export function sitGround(face = {}, lean = 0) {
  const p = base();
  p.bob = byWho(-0.25, -0.395);
  add(p, leg(1, 70, 20, 0, 20));
  add(p, leg(-1, 70, 20, 0, 20));
  add(p, { spine: [-10 + lean, 0, 0] });
  add(p, arm(1, 30, -30, 10));
  add(p, arm(-1, 30, -30, 10));
  p.curlL = 0.1; p.curlR = 0.1;
  p.face = face;
  return p;
}
export function sitStep(stepH, face = {}) {
  const p = sit(stepH, face);
  add(p, leg(1, -15, -10, 0), 1);
  add(p, leg(-1, -15, -10, 0), 1);
  return p;
}
// holding something in both hands in front of the chest (k: how high), lean toward partner
export function hold(k = 1, face = {}) {
  const p = base();
  add(p, arm(1, -12, byWho(50 + 20 * k, 42 + 12 * k), byWho(80, 64)));
  add(p, arm(-1, -12, byWho(50 + 20 * k, 42 + 12 * k), byWho(80, 64)));
  p.curlL = 0.6; p.curlR = 0.6;
  p.face = face;
  return p;
}
export function cheer(k = 1, face = {}) {
  const p = base();
  add(p, arm(1, 60 * k, 120 * k, 20));
  add(p, arm(-1, 60 * k, 120 * k, 20));
  add(p, { chest: [-6 * k, 0, 0], head: [-10 * k, 0, 0] });
  p.curlL = 0.9; p.curlR = 0.9;
  p.face = face;
  return p;
}

// ---------- v2 vocabulary: the rivalry ----------
// pointing and laughing: leans back, one arm out pointing (side +1 = left arm), other hand on the belly
export function pointLaugh(side = -1, shake = 0, face = { eye: 'squeeze', mouth: 'smile', open: 1 }) {
  const p = base();
  add(p, { hips: [-4, 0, 0], spine: [-8, 0, 4 * side], chest: [-6 + 3 * shake, 6 * side, 0], neck: [-6, 0, 0], head: [-12 + 4 * shake, 8 * side, 6 * side] });
  add(p, arm(side, 10, 80, 6, [0, 0, 0]));
  add(p, arm(-side, -6, 30, 100, [0, 0, 0]));
  p['point' + (side > 0 ? 'L' : 'R')] = 1;
  p['curl' + (side > 0 ? 'L' : 'R')] = 0.9;
  p.face = face;
  return p;
}
// whispering to someone low beside her (side: which way she leans)
export function whisper(side = -1, face = { eye: 'smug', mouth: 'smirk' }) {
  const p = base();
  add(p, { spine: [16, 0, 0], chest: [6, -10 * side, 0], neck: [6, -14 * side, 0], head: [10, -18 * side, -12 * side] });
  add(p, arm(side, 14, 70, 128, [0, 0, -20]));
  p.face = face;
  return p;
}
// the theatrical sniff: chin up, chest swelling, eyes closed (k 0..1 inhale)
export function sniff(k = 1, face = { eye: 'closed', mouth: 'cat' }) {
  const p = base();
  add(p, { spine: [10 - 14 * k, 0, 0], chest: [-8 * k, 0, 0], neck: [-10 * k, 0, 0], head: [-16 * k, 0, 0] });
  add(p, arm(1, 8 + 10 * k, -10, 30));
  add(p, arm(-1, 8 + 10 * k, -10, 30));
  p.face = face;
  return p;
}
// leaning in close to something low in front (k 0..1)
export function leanIn(k = 1, face = {}) {
  const p = base();
  add(p, { hips: [14 * k, 0, 0], spine: [16 * k, 0, 0], chest: [8 * k, 0, 0], neck: [-6 * k, 0, 0], head: [-10 * k, 0, 0] });
  add(p, leg(1, 10 * k, 18 * k, -8 * k));
  add(p, leg(-1, 10 * k, 18 * k, -8 * k));
  add(p, arm(1, -4, -24 * k, 30));
  add(p, arm(-1, -4, -24 * k, 30));
  p.bob = -0.03 * k;
  p.face = face;
  return p;
}
// Tibo with his reset button in the left hand at chest height. raise 0..1 (right hand wound up high),
// slam 0..1 (the right palm comes down onto the dome), cover 0..1 (the right hand flips the cover)
export function buttonPose(raise = 0, slam = 0, cover = 0, face = {}) {
  const p = base();
  add(p, arm(1, -10, 48, 66, [6, 0, 0]));          // left: holds the box in front of the chest
  p.curlL = 0.7; p.thumbL = 0.5;
  // right arm: rest → flip the cover (reach in) → wind up high → slam down onto the box
  const r = clamp(raise) * (1 - clamp(slam));
  const reach = clamp(cover) * (1 - clamp(raise));
  add(p, arm(-1, -6 + 30 * r + 10 * reach, 30 + 120 * r + 40 * reach + 30 * slam, 40 + 70 * reach - 20 * r + 50 * slam, [0, 0, 0]));
  add(p, { chest: [-6 * r + 8 * slam, -6 * r, 0], head: [-6 * r + 10 * slam, 0, 0], spine: [-4 * r + 10 * slam, 0, 0] });
  p.curlR = lerp(0.3, 0.05, r);
  p.bob = -0.03 * slam;
  p.face = face;
  return p;
}
// serene: eyes closed, chin up a touch, a hand raised palm-up (side) — the "blissful" look
export function serene(sideUp = -1, k = 1, face = { eye: 'closed', mouth: 'smile' }) {
  const p = base();
  add(p, { chest: [-4 * k, 0, 0], head: [-8 * k, 0, 4 * k] });
  add(p, arm(sideUp, 24 * k, 60 * k, 70 * k, [0, 0, 30]));
  add(p, arm(-sideUp, -6, 6, 16));
  p['curl' + (sideUp > 0 ? 'L' : 'R')] = 0.2;
  p.face = face;
  return p;
}
// conducting both crews: eyes closed, the right index lifted, small looping beats
export function conduct(ph = 0, face = { eye: 'closed', mouth: 'smile' }) {
  const p = base();
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  add(p, { chest: [-4, 4 * s, 0], head: [-8, 6 * s, 4 * c] });
  add(p, arm(-1, 34 + 10 * s, 70 + 14 * c, 70 + 10 * s, [0, 0, 20 * s]));
  add(p, arm(1, 20 - 6 * s, 50 - 10 * c, 80, [0, 0, 0]));
  p.pointR = 1; p.curlR = 0.85;
  p.face = face;
  return p;
}
// fuming: fists down, shoulders up, leaning forward, one stomp (stomp 0..1)
export function fume(stomp = 0, face = { eye: 'angry', mouth: 'grit' }) {
  const p = base();
  add(p, { hips: [6, 0, 0], spine: [10, 0, 0], chest: [6, 0, 0], neck: [-8, 0, 0], head: [-6, 0, 0], shoulderL: [0, 0, 10], shoulderR: [0, 0, -10] });
  add(p, arm(1, 14, -16, 40));
  add(p, arm(-1, 14, -16, 40));
  add(p, leg(1, 40 * stomp, 50 * stomp, 0));
  p.curlL = 1; p.curlR = 1;
  p.face = face;
  return p;
}
// kneeling (both knees down), hands on thighs (slump 0..1 folds forward)
export function kneel(slump = 0, face = {}) {
  const p = base();
  p.bob = byWho(-0.14, -0.2);
  p.hipZ = -0.02;
  add(p, leg(1, 0, 100, 30, 6));
  add(p, leg(-1, 0, 100, 30, 6));
  add(p, { hips: [-6 + 20 * slump, 0, 0], spine: [6 + 16 * slump, 0, 0], neck: [6 * slump, 0, 0], head: [10 * slump, 0, 0] });
  add(p, arm(1, -2, 30, 40));
  add(p, arm(-1, -2, 30, 40));
  p.face = face;
  return p;
}
// patting someone shorter on the head (side arm; pat 0..1 dip)
export function patHead(side = -1, pat = 0, face = { eye: 'smile', mouth: 'grin' }) {
  const p = base();
  add(p, { chest: [6, 10 * side, 0], head: [10, 10 * side, 0] });
  add(p, arm(side, 18, 70 - 12 * pat, 20 + 10 * pat, [-20, 0, 0]));
  p['curl' + (side > 0 ? 'L' : 'R')] = 0.1;
  p.face = face;
  return p;
}
// a tease: holding something out at arm's length, wiggling it (side arm), leaning back
export function dangleOut(side = -1, wig = 0, face = { eye: 'smug', mouth: 'tongue' }) {
  const p = base();
  add(p, { spine: [-4, 0, 0], chest: [-4, -10 * side, 0], head: [6, -10 * side, 8 * side] });
  add(p, arm(side, 6, 86, 8, [20 * Math.sin(wig), 0, 0]));
  add(p, arm(-side, -8, 40, 90));
  p['curl' + (side > 0 ? 'L' : 'R')] = 0.75;
  p.face = face;
  return p;
}
// the mock yawn: one hand patting the open mouth, the other arm stretched up
export function yawn(k = 1, face = { eye: 'closed', mouth: 'yawn' }) {
  const p = base();
  add(p, { spine: [-6 * k, 0, 0], chest: [-8 * k, 0, 4 * k], head: [-12 * k, 0, 6 * k] });
  add(p, arm(1, 40 * k, 150 * k, 30));
  add(p, arm(-1, -4, 96 * k, 118 * k, [0, 0, 0]));
  p.curlL = 0.6; p.curlR = 0.2;
  p.face = face;
  return p;
}
// lying on her back on a moving crowd (crowd-surf); arms out, legs kicking (kick phase)
export function surf(kick = 0, face = { eye: 'happy', mouth: 'smile', open: 0.8 }) {
  const p = base();
  add(p, { hips: [-78, 0, 0], spine: [-6, 0, 0], neck: [24, 0, 0], head: [30, 0, 0] });
  add(p, arm(1, 70, 30, 20));
  add(p, arm(-1, 70, 30, 20));
  add(p, leg(1, 10 + 14 * Math.sin(kick), 20, 0));
  add(p, leg(-1, 10 - 14 * Math.sin(kick), 20, 0));
  p.curlL = 0.1; p.curlR = 0.1;
  p.face = face;
  return p;
}
// sitting slumped in a sagging hammock (the dot chain), button in the lap
export function hammock(face = {}) {
  const p = base();
  p.bob = -0.32;
  add(p, { hips: [-30, 0, 0], spine: [-6, 0, 0], neck: [14, 0, 0], head: [10, 0, 0] });
  add(p, leg(1, 60, 60, 0, 8));
  add(p, leg(-1, 60, 60, 0, 8));
  add(p, arm(1, -6, 36, 70));
  add(p, arm(-1, -6, 36, 70));
  p.face = face;
  return p;
}
// both arms raised high holding something overhead (k 0..1)
export function overhead(k = 1, face = {}) {
  const p = base();
  add(p, arm(1, 20 * k, 160 * k, 30 * k));
  add(p, arm(-1, 20 * k, 160 * k, 30 * k));
  add(p, { chest: [-6 * k, 0, 0], head: [-14 * k, 0, 0] });
  p.curlL = 0.7; p.curlR = 0.7;
  p.face = face;
  return p;
}
// hands-and-knees crawl (ph = crawl phase)
export function crawl(ph = 0, face = {}) {
  const p = base();
  const s = Math.sin(ph * Math.PI * 2);
  p.bob = byWho(-0.16, -0.24);
  add(p, { hips: [70, 0, 0], spine: [6, 0, 0], neck: [-40, 0, 0], head: [-30, 0, 0] });
  add(p, leg(1, -10 + 20 * s, 100, 30));
  add(p, leg(-1, -10 - 20 * s, 100, 30));
  add(p, arm(1, -6, 80 - 16 * s, 10));
  add(p, arm(-1, -6, 80 + 16 * s, 10));
  p.curlL = 0.1; p.curlR = 0.1;
  p.face = face;
  return p;
}

// ---------- v3 vocabulary: the team rounds ----------
// facepalm: the right palm over the eyes, head down (k 0..1)
export function facepalm(k = 1, face = { eye: 'closed', mouth: 'flat' }) {
  const p = base();
  add(p, { spine: [8 * k, 0, 0], neck: [10 * k, 0, 0], head: [16 * k, 0, 0] });
  add(p, arm(-1, 10 * k, byWho(118, 104) * k, byWho(138, 124) * k, [0, 0, -10 * k]));
  add(p, arm(1, -6, 6, 16));
  p.curlR = 0.15;
  p.face = face;
  return p;
}
// the two-finger whistle: right hand to the mouth, chin up, chest swelling
export function whistle(k = 1, face = { eye: 'closed', mouth: 'o', open: 0.5 }) {
  const p = base();
  add(p, { chest: [-8 * k, 0, 0], neck: [-6 * k, 0, 0], head: [-10 * k, 0, 0] });
  add(p, arm(-1, 6 * k, byWho(98, 92) * k, byWho(142, 132) * k, [0, 0, 0]));
  p.curlR = 0.8; p.pointR = 1; p.thumbR = 0.3;
  p.face = face;
  return p;
}
// arms folded across the chest, weight back, chin up (smug)
export function crossArms(face = { eye: 'smug', mouth: 'grin' }) {
  const p = base();
  add(p, { spine: [-4, 0, 0], chest: [-4, 0, 0], head: [-6, 0, 0] });
  // folded across the chest: upper arms hang, elbows bent ~100°, twisted inward so the forearms
  // stack across the chest (positive twist swings them out — a flex, not a fold)
  add(p, arm(1, -10, 24, 100, [0, 0, -10]));
  add(p, arm(-1, -10, 20, 106, [0, 0, -10]));
  add(p, { upper_armL: [0, -90, 0], upper_armR: [0, 90, 0] });
  p.curlL = 0.7; p.curlR = 0.7;
  p.face = face;
  return p;
}
// dusting off the hands: palms brushing past each other in front (ph = brush phase)
export function dustHands(ph = 0, face = { eye: 'smug', mouth: 'grin' }) {
  const p = base();
  const s = Math.sin(ph * Math.PI * 2);
  add(p, arm(1, -8, 46 + 8 * s, 82, [0, 0, 20]));
  add(p, arm(-1, -8, 46 - 8 * s, 82, [0, 0, 20]));
  add(p, { head: [-4, 0, 0] });
  p.curlL = 0.05; p.curlR = 0.05;
  p.face = face;
  return p;
}
// both hands on the cheeks (shock), elbows out (k 0..1)
export function cheeks(k = 1, face = { eye: 'shock', mouth: 'o', open: 1 }) {
  const p = base();
  add(p, { spine: [-4 * k, 0, 0], head: [-4 * k, 0, 0] });
  add(p, arm(1, 24 * k, byWho(96, 92) * k, byWho(140, 128) * k, [0, 0, 20 * k]));
  add(p, arm(-1, 24 * k, byWho(96, 92) * k, byWho(140, 128) * k, [0, 0, 20 * k]));
  p.curlL = 0.1; p.curlR = 0.1;
  p.face = face;
  return p;
}
// "bring it": the right hand up, palm in, fingers beckoning (ph = curl phase)
export function beckon(ph = 0, face = { eye: 'smug', mouth: 'grin' }) {
  const p = base();
  add(p, arm(-1, 10, 70, 70, [0, 0, -30]));
  add(p, { chest: [-3, 0, 0], head: [-4, -6, 0] });
  p.curlR = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(ph * Math.PI * 2));
  p.face = face;
  return p;
}
// fist pump (side: which arm; k 0..1 up)
export function fistPump(side = -1, k = 1, face = { eye: 'happy', mouth: 'grin', open: 1 }) {
  const p = base();
  add(p, arm(side, 30 * k, 150 * k, 50 * k));
  add(p, arm(-side, 10, 40, 100));
  add(p, { chest: [-6 * k, 0, 0], head: [-8 * k, 0, 0] });
  p['curl' + (side > 0 ? 'L' : 'R')] = 1;
  p.face = face;
  return p;
}
