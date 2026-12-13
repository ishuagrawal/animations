// The one-take. Clawd, the pigeon, the camera, the lights and every prop are keyed in beats on
// the shared grid; poses SNAP onto beats (hold → hit → settle) so the picture lands on the music.
// Characters are evaluated on twos (12 fps); the camera on ones.
import * as THREE from 'three';
import { Track, EASE, hash, noise1, clamp, smooth } from './keys.js';
import { CLAWD_DEF } from './clawd.js';
import { PIGEON_DEF } from './pigeon.js';
import { L } from './world.js';
import { SPB, HITS, CAPTIONS, t2b, b2t } from './timeline.js';
import { U, SKY_U, NPL } from './materials.js';

const PI = Math.PI, TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- geometry helpers
const SIT = [-0.95, L.PARA + 0.3, -0.12];
const STAND_Y = L.PARA + 0.5;
const PIG_SEAT = [-0.3, L.PARA, -0.15];
const ST = L.STAIR_TOP, SB = L.STAIR_BOT, KE = L.KICK_END;
const SLOPE = Math.atan2(ST.y - SB.y, SB.z - ST.z);
const KSLOPE = -Math.atan2(KE.y - SB.y, KE.z - SB.z);
const STAIR_LEN = ST.distanceTo(SB), KICK_LEN = SB.distanceTo(KE);
const KR = KICK_LEN / STAIR_LEN;
const SLED_A = (1 + KR - 0.04) / 36; // u(b) = 0.04 + A (b-24)^2 reaches the kicker's lip at b30
const sledU = (b) => 0.04 + SLED_A * Math.max(0, b - 24) ** 2;
function sledFrame(u) {
  // point on the stair/kicker centreline + surface normal + pitch (nose-down positive)
  if (u <= 1) {
    const p = ST.clone().lerp(SB, u);
    return { p, n: V(0, Math.cos(SLOPE), Math.sin(SLOPE)), pitch: SLOPE };
  }
  const k = Math.min(1, (u - 1) / KR);
  const p = SB.clone().lerp(KE, k);
  const pitch = THREE.MathUtils.lerp(SLOPE, KSLOPE, smooth(0, 0.6, k));
  return { p, n: V(0, Math.cos(pitch), Math.sin(pitch)), pitch };
}
function sledClawd(b) {
  const u = sledU(b);
  const f = sledFrame(u + 0.05);
  const bump = 0.03 * (1 - ((u * 15) % 1)) ** 5 * (u < 1 ? 1 : 0);
  return { pos: f.p.clone().addScaledVector(f.n, 0.36 + bump), pitch: f.pitch, u };
}
const climbY = (k) => L.SILL(k) + 0.5;
const CLIMB_YAW = PI / 2 - 0.35;

// ---------------------------------------------------------------- Clawd
function clawdTrack() {
  const C = new Track(CLAWD_DEF);
  const HOLD = { aL: [0.15, 1.25, 1], aR: [0.15, 1.25, 1] };
  const SITLEGS = [1.45, 1.45, 1.45, 1.45];

  // A. rooftop, munching (b0–9)
  C.at(0, { pos: SIT, rot: [0, 0, 0], sc: [1, 1, 1], ...HOLD, lg: SITLEGS, ls: 0, ey: 'happy', lk: [0, 0], mult: 0 });
  C.snap(2, { sc: [1.1, 0.86, 1.1] }, 0.12);
  C.at(2.35, { sc: [1, 1, 1] }, 'o');
  C.at(3, { ey: 'normal' }).at(3.75, { ey: 'happy' });
  C.snap(5, { sc: [1.1, 0.86, 1.1] }, 0.12);
  C.at(5.35, { sc: [1, 1, 1] }, 'o');
  C.at(7.0, { ey: 'normal', lk: [0, 0] }, 'step');
  C.snap(7.5, { lk: [3, 0] }, 0.08);
  C.snap(8.0, { lk: [0, 0], ey: 'happy' }, 0.08);
  C.mod(0, 9, (b, p) => {
    const ph = b % 1;
    p.sc[1] *= 1 - 0.05 * Math.exp(-ph * 5);
    p.pos[1] -= 0.012 * Math.exp(-ph * 5);
    for (let i = 0; i < 4; i++) p.lg[i] += 0.24 * Math.sin(TAU * b + (i % 2) * PI);
  });

  // B. the snatch and the take (b9–11)
  C.at(9.0, { ey: 'normal', lk: [0, 0] }, 'step');
  C.snap(9.5, { lk: [0, 3], ey: 'dot' }, 0.08);
  C.snap(10, { sc: [0.88, 1.28, 0.88], pos: [SIT[0], SIT[1] + 0.12, SIT[2]], aL: [1.3, 0.3, 1.15], aR: [1.3, 0.3, 1.15], ey: 'wide', lk: [3, -1], lg: [0.6, 0.9, 0.9, 0.6] }, 0.1);
  C.at(10.3, { sc: [1.04, 0.96, 1.04] }, 'o');
  C.at(10.92, { sc: [1.2, 0.78, 1.2], pos: [SIT[0] - 0.1, SIT[1] - 0.04, SIT[2]], rot: [0, 0, 0.28], ey: 'angry', lk: [3, 0], aL: [0.5, -0.4, 1], aR: [0.5, -0.4, 1], lg: [1.2, 1.2, 1.2, 1.2] }, 'o');
  // C. LUNGE on b11
  C.at(11.0, { mult: 0 }, 'step');
  C.at(11.18, { pos: [-0.28, STAND_Y - 0.02, -0.15], rot: [0, 0, -0.42], sc: [1.55, 0.74, 0.92], aR: [0.25, 0, 1.9], aL: [0.6, -0.6, 1], lg: [-0.9, -0.6, -0.6, -0.9], mult: 3 }, 'o5');
  C.at(11.5, { pos: [-0.12, STAND_Y + 0.05, -0.15], rot: [0, 0, -0.2], sc: [0.92, 1.18, 0.92], aR: [1.2, 0, 1.6], aL: [0.4, 0, 1], lg: [0, 0, 0, 0], ey: 'wide', lk: [2, -3], mult: 0 }, 'o');
  // D. teetering on the corner (b12–13), then standing on thin air (b13–14)
  C.at(12, { pos: [-0.02, STAND_Y, -0.15], rot: [0, 0, -0.38], sc: [1, 1, 1], ey: 'squeeze', lk: [0, 0], lg: [0.0, 0.0, 0.4, 1.3] }, 'o');
  C.mod(12, 12.9, (b, p) => {
    p.aL[0] = Math.sin(TAU * 2.5 * b) * 1.4;
    p.aR[0] = Math.sin(TAU * 2.5 * b + PI) * 1.4;
    p.rot[2] += 0.22 * Math.sin(TAU * 1.5 * b);
  });
  C.at(12.75, { aL: [0.9, 0, 1], aR: [0.9, 0, 1] });
  C.snap(13, { pos: [0.42, STAND_Y - 0.04, -0.22], rot: [0, 0, 0], ey: 'dot', lk: [0, 0], aL: [0.15, 0, 1], aR: [0.15, 0, 1], lg: [0, 0, 0, 0] }, 0.2, 'o5');
  C.snap(13.35, { lk: [0, 4] }, 0.06);
  C.snap(13.7, { lk: [0, 0], ey: 'worried', sc: [0.96, 1.04, 0.96] }, 0.06);
  // E. the fall (b14–16): accelerate straight into the clothesline
  const GRAB = [1.15, 5.95, -1.1];
  C.at(14, { pos: [0.42, STAND_Y - 0.04, -0.22], sc: [0.92, 1.12, 0.92], ey: 'squeeze', aL: [1.1, 0, 1.1], aR: [1.1, 0, 1.1], rot: [0, -0.3, 0], mult: 2 }, 'o5');
  C.at(16, { pos: GRAB }, 'i');
  C.mod(14, 16, (b, p) => {
    p.aL[0] = 1.1 + 0.5 * Math.sin(TAU * 4 * b);
    p.aR[0] = 1.1 + 0.5 * Math.sin(TAU * 4 * b + PI);
    for (let i = 0; i < 4; i++) p.lg[i] = 0.5 * Math.sin(TAU * 4 * b + i * 1.6);
  });
  // F. SNAG on b16, stretch the line, slingshot on b18
  C.at(16, { sc: [0.82, 1.28, 0.82], aL: [1.45, 0, 1.3], aR: [1.45, 0, 1.3], rot: [0, 0, 0], lg: [0, 0, 0, 0], ls: 0.25, mult: 0 }, 'step');
  C.at(16.75, { pos: [GRAB[0], 5.05, GRAB[2]], sc: [1.08, 0.9, 1.08], ey: 'squeeze' }, 'o');
  C.mod(16.75, 17.75, (b, p) => {
    p.pos[1] += 0.05 * Math.sin(TAU * 3 * b);
    p.sc[1] *= 1 + 0.04 * Math.sin(TAU * 3 * b + 1);
  });
  C.at(17.75, { pos: [GRAB[0], 5.0, GRAB[2]], sc: [1.15, 0.85, 1.15], ey: 'angry' });
  C.at(18, { pos: [1.1, 6.55, -1.35], sc: [0.8, 1.35, 0.8], aL: [1.5, 0, 1.2], aR: [1.5, 0, 1.2], ls: 0, mult: 2 }, 'i');
  C.at(19, { pos: [0.75, 7.55, -3.3], sc: [0.95, 0.95, 0.95], aL: [-0.2, 1.0, 0.9], aR: [-0.2, 1.0, 0.9], lg: [1.3, 1.3, 1.3, 1.3], ey: 'squeeze', mult: 0 }, 'o');
  C.at(18, { rot: [0, 0, 0] }, 'step');
  C.at(19.6, { rot: [PI / 2, -TAU, 0] }, 'io');
  // G. CLANK — hero landing on the fire escape (b20)
  const LAND = [0.45, L.P2Y + 0.42, -6.2];
  C.at(20, { pos: LAND, rot: [PI / 2, 0.35 - TAU, 0], sc: [1.22, 0.72, 1.22], aR: [-1.3, 0.2, 1.1], aL: [0.7, -0.6, 1], lg: [0.3, -0.3, 0.3, -0.3], ls: 0.5, ey: 'angry', lk: [0, 0] }, 'i');
  C.at(20.01, { rot: [PI / 2, 0.35, 0] }, 'step');
  C.at(20.6, { sc: [1.25, 0.7, 1.25], pos: [LAND[0], LAND[1] - 0.02, LAND[2]] }, 'o');
  // stand proud (b21), lean on the gate (b22), KRAK (b23)
  C.snap(21, { pos: [0.45, L.P2Y + 0.5, -6.2], rot: [PI / 2, -0.12, 0], sc: [0.94, 1.1, 0.94], aL: [-0.6, -0.5, 0.9], aR: [-0.6, -0.5, 0.9], lg: [0, 0, 0, 0], ls: 0.1, ey: 'smug' }, 0.15);
  C.at(21.3, { sc: [1, 1, 1] }, 'o');
  C.snap(22, { pos: [0.5, L.P2Y + 0.5, -5.62], rot: [PI / 2, 0, 0.34], aL: [0.55, 0, 0.9], aR: [-0.5, -0.3, 0.9], lg: [0.35, -0.2, 0.0, 0.25], ey: 'smug', lk: [-1, 0] }, 0.25, 'o3');
  C.mod(22.5, 23, (b, p) => (p.rot[2] += 0.04 * Math.sin(TAU * 6 * b)));
  C.snap(23, { pos: [0.75, L.P2Y + 0.42, -5.35], rot: [PI / 2, 0, 0.75], ey: 'wide', lk: [0, 0], aL: [1.3, 0, 1.1], aR: [1.3, 0, 1.1], lg: [0.6, 0.6, -0.4, -0.4], mult: 1 }, 0.06);
  // H. the sled ride (b24–30) — procedural along the stair
  const s24 = sledClawd(24);
  C.at(24, { pos: s24.pos.toArray(), rot: [0, s24.pitch, 0], sc: [1.12, 0.86, 1.12], ey: 'squeeze', aL: [0.4, 0.6, 1], aR: [0.4, 0.6, 1], lg: SITLEGS, ls: 0, mult: 0 }, 'i');
  C.snap(25, { ey: 'happy', aL: [1.2, 0.2, 1.05], aR: [1.2, 0.2, 1.05], sc: [1, 1, 1] }, 0.15);
  C.snap(28, { ey: 'wide', lk: [0, 0], aL: [1.35, -0.3, 1.0], aR: [1.35, -0.3, 1.0] }, 0.1);
  C.snap(29.5, { ey: 'angry' }, 0.05);
  C.mod(24, 30, (b, p) => {
    const s = sledClawd(b);
    p.pos = s.pos.toArray();
    const surf = 0.55 * smooth(24.3, 25, b);
    p.rot = [surf, s.pitch * Math.cos(surf), -s.pitch * Math.sin(surf) * 0.6];
    const e = b % 0.5;
    p.sc[1] *= 1 - 0.07 * Math.exp(-e * 14);
    p.mult = b > 28 ? 2 : 0;
  });
  // I. off the kicker (b30) → BWOMP on the taxi roof (b32)
  const s30 = sledClawd(30);
  const TAXI_HIT = [1.6, L.TAXI_ROOF + 0.27, L.TAXI.z];
  C.at(30, { pos: s30.pos.toArray(), rot: [0, s30.pitch, 0], sc: [0.85, 1.2, 0.85], ey: 'wide', aL: [1.3, -0.2, 1.1], aR: [1.3, -0.2, 1.1], lg: [-0.4, -0.4, -0.4, -0.4], mult: 2 }, 'step');
  C.at(31, { pos: [1.35, 2.85, 1.9], sc: [1, 1, 1], lg: [1.0, 1.0, 1.0, 1.0], ey: 'squeeze' }, 'o');
  C.at(31.85, { rot: [0, TAU, 0] }, 'io');
  C.at(32, { pos: TAXI_HIT, sc: [1.45, 0.55, 1.45], aL: [0.2, 0, 1.2], aR: [0.2, 0, 1.2], lg: [0, 0, 0, 0], ls: 0.6, mult: 0 }, 'i');
  C.at(32.01, { rot: [0, 0, 0] }, 'step');
  // J. slow motion: up, upside down at the top (b35), barrel roll, down
  C.at(32.4, { pos: [1.15, 2.7, 3.35], sc: [0.82, 1.3, 0.82], ey: 'wide', aL: [1.4, 0, 1.1], aR: [1.4, 0, 1.1], ls: 0 }, 'o');
  C.at(33, { pos: [0.75, 3.55, 3.1], sc: [1, 1, 1] }, 'cr');
  C.at(35, { pos: [-0.5, 4.35, 2.5] }, 'cr');
  C.at(37.2, { pos: [-2.25, 2.5, 1.35] }, 'cr');
  C.at(33, { rot: [0, 0, 0] }, 'step');
  C.at(35, { rot: [0.2, 0, PI] }, 'io');
  C.at(37.3, { rot: [0, 0.2, TAU] }, 'io');
  C.at(33.5, { ey: 'wide', aL: [0.7, -0.3, 1], aR: [0.7, -0.3, 1], lg: [0.3, -0.2, 0.2, -0.3] }, 'io');
  C.snap(34, { ey: 'normal', lk: [-3, 0] }, 0.1);
  C.snap(34.5, { lk: [3, -1] }, 0.1);
  C.snap(35, { ey: 'blink' }, 0.05).snap(35.25, { ey: 'happy', lk: [0, 0] }, 0.05);
  C.at(36, { aL: [1.0, 0.2, 1.05], aR: [0.4, -0.4, 1.0], lg: [-0.2, 0.3, -0.3, 0.2] }, 'io');
  C.snap(36.5, { ey: 'normal' }, 0.05);
  C.snap(37, { ey: 'angry' }, 0.05);
  C.mod(33, 37.3, (b, p) => {
    p.aL[0] += 0.12 * Math.sin(b * 2.1);
    p.aR[0] += 0.12 * Math.sin(b * 1.7 + 1);
  });
  // K. THUD (b38) superhero landing on the sidewalk; CLICK the boombox on b39
  const DANCE = [-2.85, L.SIDEWALK + 0.5, 1.05];
  C.at(38, { pos: [DANCE[0], L.SIDEWALK + 0.42, DANCE[2]], rot: [0, 0.35, TAU], sc: [1.3, 0.66, 1.3], aR: [-1.3, 0.2, 1.1], aL: [0.7, -0.6, 1], ls: 0.5, lg: [0.3, -0.3, 0.3, -0.3], ey: 'angry', lk: [0, 0] }, 'i');
  C.at(38.01, { rot: [0, 0.35, 0] }, 'step');
  C.at(38.5, { sc: [1.25, 0.7, 1.25] }, 'o');
  C.snap(38.6, { lk: [-3, 0], ey: 'normal' }, 0.05);
  C.snap(39, { pos: [DANCE[0] - 0.05, L.SIDEWALK + 0.47, DANCE[2]], rot: [0.25, 0.1, 0.1], sc: [1.05, 0.95, 1.05], aL: [0.45, -0.75, 1.75], aR: [0, 0, 1], ls: 0.2, lg: [0, 0, 0, 0], ey: 'smug', lk: [-3, 1] }, 0.12);
  // L. the dance — one pose per beat, b40 … b47
  const P = (o) => ({ pos: DANCE, rot: [0, 0, 0], sc: [1, 1, 1], aL: [0, 0, 1], aR: [0, 0, 1], lg: [0, 0, 0, 0], ls: 0, lk: [0, 0], ...o });
  C.snap(40, P({ pos: [DANCE[0], DANCE[1] + 0.2, DANCE[2]], sc: [0.86, 1.22, 0.86], aL: [1.2, 0.3, 1.45], aR: [1.2, 0.3, 1.45], ls: 0.45, ey: 'happy' }), 0.12, 'back');
  C.snap(41, P({ pos: [DANCE[0] - 0.18, DANCE[1], DANCE[2]], rot: [0.2, 0, 0.42], aL: [1.0, 0, 1.7], aR: [-1.0, 0, 1.1], lg: [0.6, 0, 0, -0.4], ls: 0.2, ey: 'normal', lk: [-3, -2] }), 0.12, 'back');
  C.snap(42, P({ pos: [DANCE[0] + 0.18, DANCE[1], DANCE[2]], rot: [-0.2, 0, -0.42], aR: [1.0, 0, 1.7], aL: [-1.0, 0, 1.1], lg: [-0.4, 0, 0, 0.6], ls: 0.2, ey: 'normal', lk: [3, -2] }), 0.12, 'back');
  C.snap(43, P({ pos: [DANCE[0], DANCE[1] - 0.1, DANCE[2]], sc: [1.32, 0.74, 1.32], aL: [0.4, 0.15, 1.5], aR: [0.4, 0.15, 1.5], ls: 0.75, ey: 'smug' }), 0.12, 'back');
  C.snap(44, P({ rot: [PI, 0, 0], aL: [-0.35, 0, 1], aR: [-0.35, 0, 1], ey: 'happy' }), 0.15, 'o5');
  C.mod(44.15, 45, (b, p) => {
    p.rot[2] = 0.22 * Math.sin(TAU * 2 * b);
    p.pos[0] += 0.05 * Math.sin(TAU * 2 * b);
  });
  C.snap(45, P({ pos: [DANCE[0], DANCE[1] + 0.7, DANCE[2]], rot: [TAU, 0, 0], sc: [0.9, 1.15, 0.9], aL: [1.45, 0, 1.4], aR: [1.45, 0, 1.4], lg: [1.3, 1.3, 1.3, 1.3], ey: 'happy' }), 0.15, 'o');
  C.at(45.5, { pos: DANCE, lg: [0, 0, 0, 0], sc: [1.15, 0.86, 1.15] }, 'i');
  C.at(45.51, { rot: [0, 0, 0] }, 'step');
  C.at(45.7, { sc: [1, 1, 1] }, 'o');
  C.snap(46, P({ aL: [0.2, 0, 1.3], aR: [0.2, 0, 1.3], ey: 'happy' }), 0.1, 'o5');
  C.mod(46, 47, (b, p) => {
    const s = Math.sin(TAU * 2 * (b - 46));
    p.pos[0] = DANCE[0] + 0.22 * s;
    for (let i = 0; i < 4; i++) p.lg[i] = 0.55 * Math.sin(TAU * 4 * b + i * PI * 0.5);
    p.aL[2] = 1.3 + 0.25 * Math.max(0, Math.sin(TAU * 4 * b));
    p.aR[2] = 1.3 + 0.25 * Math.max(0, -Math.sin(TAU * 4 * b));
  });
  C.snap(47, P({ rot: [0.4, -0.08, 0.12], sc: [0.95, 1.08, 0.95], aR: [0.35, 1.35, 1.85], aL: [-0.6, -0.4, 0.9], ls: 0.25, ey: 'smug', lk: [0, 0] }), 0.12, 'back');
  C.mod(40, 48, (b, p) => {
    const ph = b % 0.5;
    p.pos[1] += 0.035 * (1 - Math.exp(-ph * 9)) * Math.exp(-ph * 3);
    p.sc[1] *= 1 - 0.05 * Math.exp(-(b % 1) * 7);
  });
  // M. the pigeon flies by (b48), double take (b49), dun-dun (b50), dash (b51)
  C.at(48, { lk: [3, 0] }, 'step');
  C.at(48.5, { lk: [-3, -2] }, 'lin');
  C.snap(49, { ey: 'wide', lk: [1, -4], sc: [0.88, 1.22, 0.88], aR: [-0.3, 0, 1], aL: [-0.3, 0, 1], rot: [0, 0, 0] }, 0.1);
  C.at(49.3, { sc: [1, 1, 1] }, 'o');
  C.snap(50, { ey: 'angry', lk: [0, 0], sc: [1.15, 0.86, 1.15], aL: [0.3, -0.9, 1], aR: [0.3, -0.9, 1], pos: [DANCE[0], DANCE[1] - 0.05, DANCE[2]] }, 0.1);
  C.snap(50.75, { rot: [0.6, 0, 0], lk: [3, -1] }, 0.1);
  C.at(51, { pos: [DANCE[0] + 0.05, DANCE[1] - 0.06, DANCE[2]], sc: [1.2, 0.8, 1.2] }, 'o');
  C.at(51.4, { pos: [L.CLIMB_X, DANCE[1], 0.48], rot: [CLIMB_YAW, 0.25, 0], sc: [1.3, 0.8, 1.0], mult: 3, aL: [0.2, -1.0, 1], aR: [0.2, -1.0, 1] }, 'o');
  C.mod(51, 51.4, (b, p) => {
    for (let i = 0; i < 4; i++) p.lg[i] = 0.9 * Math.sin(TAU * 6 * b + i * PI * 0.5);
  });
  // N. the climb: one sill per beat (b52, b53, b54), cornice on b55
  let prevY = DANCE[1];
  const climb = [
    [52, climbY(1)],
    [53, climbY(2)],
    [54, climbY(3)],
  ];
  let start = 51.4;
  for (const [b, y] of climb) {
    const b0 = start;
    C.at(b0 + 0.08, { sc: [1.25, 0.78, 1.0], pos: [L.CLIMB_X, prevY - 0.04, 0.48] }, 'o');
    C.at(b0 + 0.2, { sc: [0.8, 1.35, 0.85], aL: [1.35, 0, 1.15], aR: [1.35, 0, 1.15], lg: [-0.4, -0.4, -0.4, -0.4], mult: 2 }, 'o');
    C.at(b - 0.25, { pos: [L.CLIMB_X, y + 0.38, 0.48], sc: [0.9, 1.15, 0.9] }, 'o');
    C.at(b, { pos: [L.CLIMB_X, y, 0.45], sc: [1.22, 0.8, 1.15], aL: [0.6, 0, 1], aR: [0.9, 0.4, 1.05], lg: [0, 0, 0, 0], mult: 0, ey: 'angry' }, 'i');
    C.at(b + 0.18, { sc: [1, 1, 1] }, 'o');
    prevY = y;
    start = b + 0.5;
  }
  C.at(54.58, { sc: [1.25, 0.78, 1.0], pos: [L.CLIMB_X, prevY - 0.04, 0.48] }, 'o');
  C.at(54.7, { sc: [0.8, 1.35, 0.85], aL: [1.5, 0, 1.25], aR: [1.5, 0, 1.25], mult: 2 }, 'o');
  C.at(55, { pos: [L.CLIMB_X, 7.6, 0.52], sc: [0.9, 1.15, 0.9], aL: [1.5, 0, 1.3], aR: [1.5, 0, 1.3], lg: [-0.2, 0.2, -0.2, 0.2], ey: 'squeeze', mult: 0 }, 'o');
  C.mod(55.1, 55.55, (b, p) => (p.pos[1] += 0.03 * Math.sin(TAU * 4 * b)));
  // O. HUP — vault over the parapet (b56)
  C.at(55.55, { pos: [L.CLIMB_X, 7.75, 0.5], sc: [1.15, 0.85, 1.15] }, 'o');
  C.at(55.8, { pos: [-1.3, 9.55, 0.1], sc: [0.85, 1.2, 0.85], lg: [1.3, 1.3, 1.3, 1.3], aL: [-0.2, 1, 0.9], aR: [-0.2, 1, 0.9], mult: 2 }, 'o');
  C.at(55.6, { rot: [CLIMB_YAW, 0, 0] }, 'step');
  C.at(56, { pos: [-1.15, STAND_Y, -0.12], rot: [PI / 2, TAU, 0], sc: [1.2, 0.8, 1.2], aL: [0.9, -0.3, 1], aR: [0.9, -0.3, 1], lg: [0.2, -0.2, 0.2, -0.2], ls: 0.3, ey: 'angry', mult: 0 }, 'i');
  C.at(56.01, { rot: [PI / 2, 0, 0] }, 'step');
  C.at(56.3, { sc: [1, 1, 1], ls: 0 }, 'o');
  // P. loom (b57), YOINK (b58), the pigeon shrugs (b59)
  C.snap(57, { pos: [-0.78, STAND_Y + 0.06, -0.12], sc: [0.9, 1.25, 0.9], aL: [-0.4, -0.3, 1], aR: [-0.4, -0.3, 1], lg: [0, 0, 0, 0], ey: 'angry', lk: [0, 3] }, 0.2, 'o3');
  C.snap(58, { sc: [1.1, 0.92, 1.1], aR: [0.25, 1.25, 1.35], aL: [0.6, 0.4, 1], ey: 'smug', lk: [0, 0], rot: [PI / 2 - 0.5, 0, 0] }, 0.08);
  C.at(58.4, { sc: [1, 1, 1], aR: [0.15, 1.25, 1], aL: [0.15, 1.25, 1] }, 'o');
  C.snap(59.25, { lk: [0, 2], ey: 'normal' }, 0.1);
  // Q. second thoughts (b60), RIIIP (b61), sit together (b62)
  C.snap(60, { ey: 'worried', lk: [0, 3], sc: [1.06, 0.92, 1.06], rot: [PI / 2 - 0.3, 0.08, 0] }, 0.2, 'o3');
  C.snap(60.5, { lk: [0, 0] }, 0.1);
  C.snap(61, { aL: [0.35, 0.65, 1.1], aR: [0.35, 0.65, 1.1], sc: [1.12, 0.92, 1.12], ey: 'squeeze' }, 0.1);
  C.snap(61.5, { aR: [0.25, 1.3, 1.5], ey: 'happy', sc: [1, 1, 1] }, 0.15);
  C.at(61.85, { pos: [SIT[0], SIT[1] + 0.35, SIT[2]], rot: [0.5, 0, 0], sc: [0.9, 1.15, 0.9] }, 'o');
  C.at(62, { pos: SIT, rot: [0, 0, 0], sc: [1.12, 0.88, 1.12], ...HOLD, lg: SITLEGS, ey: 'happy', lk: [0, 0] }, 'i');
  C.at(62.25, { sc: [1, 1, 1] }, 'o');
  C.snap(63, { sc: [1.08, 0.88, 1.08] }, 0.12);
  C.at(63.3, { sc: [1, 1, 1] }, 'o');
  C.snap(64, { lk: [3, 0], ey: 'happy' }, 0.1);
  C.mod(62.3, 68, (b, p) => {
    const ph = b % 1;
    p.sc[1] *= 1 - 0.04 * Math.exp(-ph * 5);
    for (let i = 0; i < 4; i++) p.lg[i] += 0.2 * Math.sin(TAU * b + (i % 2) * PI);
  });
  for (const k of C.ch.mult) k.e = 'step'; // multiples switch on and off, never fade
  return C;
}

// ---------------------------------------------------------------- the pigeon
function pigeonTrack() {
  const P = new Track(PIGEON_DEF);
  const HIDE = { pos: [0, -50, 0] };
  P.at(0, { ...HIDE, rot: [-2.2, 0, 0], wg: [0, 1], lt: 1 });
  P.at(4.5, { pos: [4.2, 11.6, 3.0] }, 'step');
  P.at(5.2, { pos: [1.4, 9.6, 1.0], rot: [-2.0, -0.3, 0.2] }, 'lin');
  P.at(5.8, { pos: [-0.12, 8.72, -0.1], rot: [-1.6, -0.6, 0], wg: [0.2, 1] }, 'o');
  P.snap(6, { pos: PIG_SEAT, rot: [-1.35, 0, 0], wg: [0, 0], lt: 0, hd: [0, 0, 0] }, 0.05);
  P.mod(4.5, 5.9, (b, p) => (p.wg[0] = 0.6 * Math.cos(TAU * 3 * b)));
  // sidle closer, head-bobbing on the beat
  P.at(7, { pos: [-0.38, L.PARA, -0.13], rot: [-1.2, 0, 0] }, 'o5');
  P.at(7.5, { pos: [-0.45, L.PARA, -0.1] }, 'o5');
  P.at(8, { pos: [-0.5, L.PARA, -0.08], rot: [-1.0, 0, 0], hd: [0, 0.25, 0.3] }, 'o5');
  P.at(8.5, { pos: [-0.55, L.PARA, -0.06], hd: [0, -0.2, 0.4] }, 'o5');
  P.mod(6.2, 9, (b, p) => (p.hd[0] += 0.035 * Math.sign(Math.sin(TAU * 2 * b))));
  // SNATCH on b9
  P.snap(9, { pos: [-0.6, L.PARA, 0.0], rot: [-0.73, 0.1, 0], hd: [0.16, 0, -0.1], ey: 'wide' }, 0.06);
  P.at(9.3, { pos: [-0.25, L.PARA + 0.1, -0.1], rot: [-1.6, 0, 0], hd: [0, 0, 0], wg: [0.3, 1], lt: 1, ey: 'n' }, 'o');
  P.at(10, { pos: [0.55, 8.95, -0.45], rot: [-PI / 2, 0, 0] }, 'o');
  P.at(10.9, { pos: [0.65, 9.05, -0.55], hd: [0, 0.3, 0] });
  P.at(11.5, { pos: [1.4, 9.9, -1.7], rot: [-2.6, -0.5, 0] }, 'i');
  P.at(12.6, { pos: [2.6, 11.4, -4.5] }, 'lin');
  P.at(12.61, HIDE, 'step');
  P.mod(9.2, 12.6, (b, p) => (p.wg[0] = 0.6 * Math.cos(TAU * 3 * b)));
  // fly-by (b48) and back up to the roof
  P.at(47.6, { pos: [-0.2, 1.4, 2.75], rot: [-PI / 2, 0, 0], wg: [0, 1], lt: 1, hd: [0, 0, 0], ey: 'n' }, 'step');
  P.at(48.05, { pos: [-2.55, 1.3, 2.45] }, 'lin');
  P.at(48.6, { pos: [-2.1, 2.9, 1.5], rot: [-PI / 2 + 0.6, -1.0, 0] }, 'io');
  P.at(49.5, { pos: [-1.1, 6.8, 0.9] }, 'lin');
  P.at(50.4, { pos: [-0.25, 8.75, 0.05], rot: [0.2, -0.3, 0] }, 'o');
  P.at(50.7, { pos: PIG_SEAT, rot: [0.25, 0, 0], wg: [0, 0], lt: 0 }, 'o');
  P.mod(47.6, 50.6, (b, p) => (p.wg[0] = 0.6 * Math.cos(TAU * 3 * b)));
  P.mod(50.8, 56.5, (b, p) => (p.hd[2] = 0.35 * Math.max(0, Math.sin(TAU * b)))); // pecking at the slice
  // the end: notices (b56.5), loses the slice (b58), shrug (b59), gets half (b62)
  P.snap(56.5, { rot: [-PI / 2 + 0.2, 0, 0], hd: [0, 0.2, -0.45], ey: 'n' }, 0.1);
  P.snap(57, { hd: [-0.03, 0.15, -0.6], ey: 'wide' }, 0.08);
  P.snap(58, { hd: [0.04, -0.3, -0.2], ey: 'wide' }, 0.06);
  P.snap(59, { sh: 1, hd: [0, 0.4, 0.1], ey: 'blink' }, 0.08);
  P.at(59.6, { sh: 0.85 });
  P.snap(60, { sh: 0, hd: [0, 0.1, -0.2], ey: 'n' }, 0.2);
  P.snap(61.5, { hd: [0.05, 0, -0.4], ey: 'wide' }, 0.1);
  P.snap(62, { rot: [0.35, 0, 0], hd: [0, 0, 0], ey: 'n' }, 0.15);
  P.mod(62.3, 68, (b, p) => (p.hd[2] = 0.3 * Math.max(0, Math.sin(TAU * b + 0.4))));
  return P;
}

// ---------------------------------------------------------------- props + world state
function propsTrack() {
  const X = new Track({ pz: 'c', pzOff: [0, 0.0, 0.36, 0.9, 0, 0], bites: 0, grab: 0, give: 0, split: 0, taxi: 1 });
  X.at(0, { pz: 'c', pzOff: [0, -0.02, 0.37, 0.95, 0, 0], bites: 0 });
  X.at(1.8, { pzOff: [0, -0.02, 0.37, 0.95, 0, 0] }).at(2, { pzOff: [0, 0.1, 0.27, 1.25, 0, 0] }, 'o5').at(2.4, { pzOff: [0, -0.02, 0.37, 0.95, 0, 0] }, 'o');
  X.at(4.8, { pzOff: [0, -0.02, 0.37, 0.95, 0, 0] }).at(5, { pzOff: [0, 0.1, 0.27, 1.25, 0, 0] }, 'o5').at(5.4, { pzOff: [0, -0.02, 0.37, 0.95, 0, 0] }, 'o');
  X.at(2, { bites: 1 }, 'step').at(5, { bites: 2 }, 'step');
  X.at(9, { pz: 'p' }, 'step');
  X.at(16, { grab: 1 }, 'step').at(18, { grab: 0 }, 'step');
  X.at(58, { pz: 'c', pzOff: [0.05, 0.05, 0.42, 0.6, 0.3, 0] }, 'step');
  X.at(58.4, { pzOff: [0, 0.02, 0.38, 0.95, 0, 0] }, 'o');
  X.at(61, { pz: 'split', split: 0 }, 'step').at(61.25, { split: 1 }, 'o5');
  X.at(61.5, { give: 0 }).at(62, { give: 1 }, 'io');
  X.at(31.95, { taxi: 1 }).at(32, { taxi: 0.8 }, 'o5').at(32.22, { taxi: 1.07 }, 'o').at(32.45, { taxi: 0.97 }, 'io').at(32.7, { taxi: 1 }, 'io');
  return X;
}

function lightTrack() {
  const DUSK = { kd: [-0.8, 0.32, 0.5], kc: [1.0, 0.86, 0.7], kk: [0.95, 0.35, 0.65], am: [0.95, 0.9, 1.05], la: 1, nt: 0.12, ns: 0, mo: 0 };
  const NIGHT = { kd: [0.45, 0.78, 0.45], kc: [0.66, 0.72, 1.0], kk: [1.0, 0.42, 0.78], am: [0.82, 0.8, 1.15], la: 1, nt: 1, ns: 1, mo: 0 };
  const T = new Track({ kd: DUSK.kd, kc: DUSK.kc, kk: DUSK.kk, am: DUSK.am, la: 1, nt: 0.12, ns: 0, mo: 0 });
  T.at(0, DUSK);
  T.at(32.8, { la: 1, mo: 0, kk: DUSK.kk, am: DUSK.am });
  T.at(33.2, { la: 0.0, mo: 1, kk: [0.35, 0.9, 1.0], am: [0.72, 0.68, 1.05] }, 'o');
  T.at(37.8, { la: 0.0, mo: 1, kk: [0.35, 0.9, 1.0], am: [0.72, 0.68, 1.05] });
  T.at(38, { la: 1, mo: 0, kk: DUSK.kk, am: DUSK.am }, 'o5');
  T.at(39.7, DUSK);
  T.at(40, NIGHT, 'o5');
  return T;
}

function cameraTrack() {
  const K = new Track({ cp: [0, 0, 0], ct: [0, 0, 0], fov: 34, roll: 0 });
  const k = (b, cp, ct, fov, e = 'cr') => K.at(b, fov === undefined ? { cp, ct } : { cp, ct, fov }, e);
  k(0, [-2.25, 8.15, 3.75], [-0.75, 8.82, -0.2], 34);
  k(4, [-2.05, 8.25, 3.35], [-0.72, 8.8, -0.2], 33);
  k(8, [-1.7, 8.45, 2.65], [-0.62, 8.75, -0.15], 33);
  k(9.6, [-1.55, 8.62, 2.35], [-0.62, 8.78, -0.05], 32);
  k(10.3, [-1.5, 8.78, 2.05], [-0.8, 8.9, -0.1], 30);
  k(11.1, [-0.9, 9.15, 3.0], [-0.35, 8.85, -0.2], 42);
  k(12.2, [-0.2, 9.15, 2.6], [0.0, 8.9, -0.2], 38);
  k(13.6, [1.55, 9.55, 1.85], [0.45, 8.3, -0.45], 38);
  k(14.6, [1.75, 9.45, 1.2], [0.5, 8.45, -0.45], 40);
  k(15.4, [2.55, 8.1, 0.95], [0.85, 7.45, -0.8], 42);
  k(16.2, [2.85, 6.7, 1.3], [1.15, 5.9, -1.15], 40);
  k(17.3, [3.0, 5.7, 1.55], [1.15, 5.35, -1.2], 38);
  k(18.3, [3.0, 6.5, 1.2], [0.95, 7.25, -2.4], 44);
  k(19.2, [2.8, 6.4, -0.6], [0.75, 7.05, -4.0], 46);
  k(20.1, [2.75, 5.85, -5.3], [0.5, 4.5, -6.2], 40);
  k(21.5, [2.6, 5.6, -5.15], [0.55, 4.65, -6.0], 37);
  k(22.8, [2.55, 5.5, -4.7], [0.75, 4.55, -5.55], 38);
  k(24, [2.4, 4.8, -3.4], [1.0, 4.1, -4.9], 42);
  k(26, [2.45, 4.35, -2.7], [1.0, 3.8, -4.3], 44);
  k(28, [2.5, 3.3, -1.0], [1.0, 2.8, -2.6], 46);
  k(29.4, [2.6, 2.3, 1.2], [1.0, 1.6, -0.9], 48);
  k(30.4, [3.7, 2.35, 4.4], [1.15, 2.1, 1.1], 46);
  k(31.4, [4.35, 2.15, 6.6], [1.4, 1.9, 2.6], 44);
  k(32.2, [4.45, 2.1, 7.2], [1.5, 1.85, 3.35], 42);
  k(33.2, [3.5, 2.8, 6.6], [0.6, 3.5, 2.9], 40);
  k(34.2, [1.6, 4.4, 5.6], [-0.2, 4.15, 2.5], 36);
  k(35.2, [-0.6, 5.6, 5.5], [-0.55, 4.3, 2.4], 34);
  k(36.3, [-3.3, 4.7, 4.6], [-1.5, 3.4, 1.8], 36);
  k(37.3, [-3.4, 2.6, 4.9], [-2.3, 2.2, 1.4], 40);
  k(38.2, [-1.55, 0.75, 4.55], [-2.85, 0.85, 1.05], 38);
  k(39.2, [-1.8, 0.85, 4.3], [-3.15, 0.85, 0.9], 36);
  k(40, [-2.25, 1.05, 3.75], [-2.85, 0.98, 1.0], 40);
  k(42, [-2.85, 0.95, 3.85], [-2.85, 0.95, 1.0], 39);
  k(44, [-3.55, 0.95, 3.45], [-2.8, 0.98, 1.0], 39);
  k(46, [-2.75, 1.05, 3.55], [-2.85, 0.95, 1.0], 39);
  k(47.6, [-2.65, 1.12, 3.75], [-2.75, 0.95, 1.05], 36);
  k(48.4, [-2.45, 1.25, 3.9], [-2.4, 1.5, 1.2], 40);
  k(49.3, [-2.0, 1.55, 4.0], [-1.3, 4.6, 0.4], 44);
  k(50.1, [-2.45, 1.0, 3.45], [-2.85, 0.92, 1.0], 30);
  k(51.1, [0.15, 1.6, 3.4], [-1.5, 1.5, 0.5], 40);
  k(52.2, [0.75, 3.2, 3.1], [-1.4, 3.3, 0.3], 40);
  k(53.2, [0.85, 5.2, 3.1], [-1.4, 5.3, 0.3], 40);
  k(54.2, [0.85, 7.15, 3.05], [-1.4, 7.25, 0.25], 40);
  k(55.2, [0.6, 8.55, 3.0], [-1.3, 8.3, 0.0], 40);
  k(56.2, [0.05, 9.45, 2.85], [-0.85, 8.95, -0.12], 38);
  k(57.2, [-0.2, 9.35, 3.1], [-0.6, 9.0, -0.12], 36);
  k(58.6, [-0.45, 9.1, 2.45], [-0.58, 8.9, -0.12], 34);
  k(60.4, [-1.15, 8.85, 2.4], [-0.65, 8.82, -0.15], 33);
  k(62.4, [-1.85, 8.5, 3.3], [-0.68, 8.8, -0.18], 34);
  k(65, [-2.3, 8.2, 3.85], [-0.72, 8.82, -0.2], 35);
  k(68, [-2.45, 8.15, 4.1], [-0.72, 8.85, -0.2], 35);
  // the slow-mo barrel roll: rotate the world with Clawd so he hangs "upright" at the top
  K.at(24, { roll: 0 }, 'io');
  K.at(25.5, { roll: 0.16 }, 'io');
  K.at(27.5, { roll: -0.12 }, 'io');
  K.at(29.5, { roll: 0.1 }, 'io');
  K.at(31, { roll: 0 }, 'io');
  K.at(33, { roll: 0 }, 'io');
  K.at(35, { roll: PI }, 'io');
  K.at(37.3, { roll: TAU }, 'io');
  K.at(37.31, { roll: 0 }, 'step');
  return K;
}

// Kick drums (in beats) — supplied by the score so the boombox pumps on its own kicks.
export class Director {
  constructor(ctx) {
    Object.assign(this, ctx); // world, clawd, ghosts, pigeon, pizza, camera, overlay, sparks, dust, kicks
    this.C = clawdTrack();
    this.P = pigeonTrack();
    this.X = propsTrack();
    this.Lt = lightTrack();
    this.K = cameraTrack();
    this.anchors = new Map();
    this.prevCam = null;
  }

  // ---- everything visible at time t (seconds) ----
  update(t) {
    const b = t2b(t);
    const frame2 = Math.floor(t * 12 + 1e-6); // index of the current "drawing" (twos)
    const bq = t2b(frame2 / 12); // character time, on twos
    const { C, P, X } = this;

    // characters (on twos)
    const cp = C.pose(bq);
    this.clawd.apply(cp);
    this.ghosts.forEach((g, i) => {
      const on = i < cp.mult;
      g.root.visible = on;
      if (on) {
        const gp = C.pose(bq - (i + 1) * 0.085);
        g.apply(gp);
      }
    });
    const pp = P.pose(bq);
    this.pigeon.apply(pp);
    this.pigeon.root.visible = pp.pos[1] > -10;
    const xs = X.pose(bq);
    this.clawd.root.updateMatrixWorld(true);
    this.pigeon.root.updateMatrixWorld(true);
    this.updatePizza(xs, bq);
    this.updateLine(xs, bq, cp);
    this.updateGate(bq);
    this.updateTaxi(xs, bq);
    this.updateBoombox(b);
    this.updateLights(b);
    this.updateSparks(bq);
    this.updateDust(bq);
    this.updateClothes(bq);

    // camera (on ones) + trauma shake
    const k = this.K.pose(b);
    const cam = this.camera;
    let trauma = 0;
    for (const h of HITS) if (h.shake && b >= h.b) trauma += h.shake * Math.exp(-(b - h.b) * 4.5);
    trauma = Math.min(1.2, trauma);
    const sh = trauma * trauma * 0.09;
    cam.position.set(k.cp[0] + noise1(b * 9.1) * sh, k.cp[1] + noise1(b * 8.3 + 10) * sh, k.cp[2] + noise1(b * 7.7 + 20) * sh);
    cam.up.set(0, 1, 0);
    cam.lookAt(k.ct[0], k.ct[1], k.ct[2]);
    cam.rotateZ(k.roll + noise1(b * 6.1 + 30) * trauma * trauma * 0.035);
    cam.fov = k.fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    U.uCamPos.value.copy(cam.position);

    // print effects
    const focusP = this.focusPoint(b);
    let impact = 0, impA = null, flash = 0, misBase = 0;
    for (const h of HITS) {
      const age = b - h.b;
      if (age < 0) continue;
      if (h.impact && age < h.impact / 12) {
        impact = 1;
        impA = IMPACT_COLORS[h.b] || IMPACT_COLORS.d;
      }
      if (h.flash) flash = Math.max(flash, 0.55 * Math.exp(-age * 7));
      if (h.shake) misBase += h.shake * Math.exp(-age * 6) * 1.2;
    }
    const moment = this.Lt.get('mo', b);
    misBase += moment * 0.5;
    U.uBoil.value = (frame2 % 61) * 0.618;
    return {
      b,
      bq,
      frame2,
      focus: cam.position.distanceTo(focusP),
      mis: 1.0,
      misBase,
      impact,
      impA,
      flash,
      boil: (frame2 % 61) * 0.618,
      cp,
    };
  }

  focusPoint(b) {
    return this.clawd.root.position;
  }

  updatePizza(xs, bq) {
    const z = this.pizza;
    z.bites(xs.bites);
    const root = z.root;
    root.matrixAutoUpdate = false;
    const off = xs.pzOff;
    const local = new THREE.Matrix4().compose(V(off[0], off[1], off[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(off[3], off[4], off[5])), V(1, 1, 1));
    const beak = new THREE.Matrix4().compose(V(0, -0.01, 0.13), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, PI, 0)), V(1, 1, 1));
    this.pigeon.beakTip.updateMatrixWorld(true);
    const beakW = new THREE.Matrix4().multiplyMatrices(this.pigeon.beakTip.matrixWorld, beak);
    const clawdW = new THREE.Matrix4().multiplyMatrices(this.clawd.root.matrixWorld, local);
    const [hL, hR] = z.halves;
    hL.matrixAutoUpdate = hR.matrixAutoUpdate = false;
    hL.matrix.identity();
    hR.matrix.identity();
    if (xs.pz === 'c') root.matrix.copy(clawdW);
    else if (xs.pz === 'p') root.matrix.copy(beakW);
    else {
      // torn in two: left half stays with Clawd, right half travels to the pigeon
      root.matrix.copy(clawdW);
      hL.matrix.makeTranslation(-0.06 * xs.split, 0, 0);
      const sep = new THREE.Matrix4().makeTranslation(0.07 * xs.split, 0.02 * xs.split, 0);
      const fromC = new THREE.Matrix4().multiplyMatrices(clawdW, sep);
      const toP = new THREE.Matrix4().multiplyMatrices(beakW, new THREE.Matrix4().makeTranslation(-0.06, 0, 0));
      const g = EASE.io(clamp(xs.give));
      const pa = new THREE.Vector3(), qa = new THREE.Quaternion(), sa = new THREE.Vector3();
      const pb = new THREE.Vector3(), qb = new THREE.Quaternion(), sb = new THREE.Vector3();
      fromC.decompose(pa, qa, sa);
      toP.decompose(pb, qb, sb);
      pa.lerp(pb, g);
      pa.y += Math.sin(g * PI) * 0.15;
      qa.slerp(qb, g);
      const world = new THREE.Matrix4().compose(pa, qa, V(1, 1, 1));
      hR.matrix.multiplyMatrices(new THREE.Matrix4().copy(root.matrix).invert(), world);
    }
    root.matrixWorldNeedsUpdate = true;
    root.updateMatrixWorld(true);
  }

  updateLine(xs, bq, cp) {
    const w = this.world;
    let grab = null, weight = 0, wob = 0;
    if (xs.grab > 0.5) {
      const a = this.clawd.hand(-1), c = this.clawd.hand(1);
      grab = a.add(c).multiplyScalar(0.5);
      weight = 1;
    }
    if (bq >= 18) wob = 0.4 * Math.exp(-(bq - 18) * 1.8) * Math.cos(TAU * 2.5 * (bq - 18));
    w.updateLine(grab, weight, wob);
  }

  updateClothes(bq) {
    const line = this.world.line1;
    line.clothes.forEach((c, i) => {
      const g = c.g;
      if (bq < 18) {
        const p = this.world.lineAt(c.u);
        g.position.copy(p);
        g.rotation.set(0, 0, Math.sin(bq * 1.3 + i) * 0.05);
        g.visible = true;
      } else {
        // popped off by the twang: fly up and tumble away
        const t = b2t(bq - 18);
        const p0 = this.world.lineAt(c.u);
        const vx = (hash(i * 3.1) - 0.5) * 3, vy = 4.5 + hash(i * 5.7) * 2.5, vz = (hash(i * 7.3) - 0.5) * 2.5 + 0.6;
        g.position.set(p0.x + vx * t, L.LINE1_A.y + vy * t - 4.9 * t * t, p0.z + vz * t);
        g.rotation.set(t * (3 + i), t * (2 - i), t * (4 + i * 0.5));
        g.visible = g.position.y > -1;
      }
    });
    // the second line just breathes
    this.world.line2.forEach((g, i) => (g.rotation.z = Math.sin(bq * 0.9 + i * 1.7) * 0.06));
  }

  updateGate(bq) {
    const g = this.world.gate;
    const home = V(1.0, L.P2Y, -5.2);
    g.rotation.order = 'YXZ';
    if (bq < 22.5) {
      g.position.copy(home);
      g.rotation.set(0, 0, 0);
    } else if (bq < 23) {
      g.position.copy(home);
      g.rotation.set(0.03 * Math.sin(TAU * 6 * bq), 0, 0.02 * Math.sin(TAU * 5 * bq));
    } else if (bq < 30) {
      const u = bq < 24 ? 0.04 : sledU(bq);
      const f = sledFrame(u);
      const target = f.p.clone().addScaledVector(f.n, 0.04);
      if (bq < 24) {
        const k = EASE.i((bq - 23) / 1);
        g.position.copy(home).lerp(target, k);
        g.rotation.set(THREE.MathUtils.lerp(0, PI / 2 + f.pitch, k), 0, 0.25 * Math.sin(k * PI));
      } else {
        g.position.copy(target);
        g.rotation.set(PI / 2 + f.pitch, 0, 0);
      }
    } else {
      // flies off on its own and clatters onto the sidewalk
      const s = sledFrame(1 + KR);
      const t = Math.min(b2t(bq - 30), 0.62);
      g.position.set(s.p.x - 0.2 * t, s.p.y + 3.2 * t - 4.9 * t * t * 2.2, s.p.z + 3.0 * t);
      g.position.y = Math.max(g.position.y, L.SIDEWALK + 0.03);
      const done = b2t(bq - 30) > 0.62;
      g.rotation.set(PI / 2 + KSLOPE - t * 9, t * 2, 0);
      if (done) {
        g.position.set(s.p.x - 0.12, L.SIDEWALK + 0.03, s.p.z + 1.86);
        g.rotation.set(PI / 2, 0.4, 0);
      }
    }
  }

  updateTaxi(xs, bq) {
    const t = this.world.taxi;
    t.scale.set(1 + (1 - xs.taxi) * 0.4, xs.taxi, 1 + (1 - xs.taxi) * 0.3);
    const top = this.world.topper;
    top.position.y = 1.32 + Math.max(0, 1 - xs.taxi) * 0.0 + (bq > 32 && bq < 32.6 ? 0.25 * Math.sin(((bq - 32) / 0.6) * PI) : 0);
  }

  updateBoombox(b) {
    const w = this.world;
    const on = b >= 39;
    let pump = 0;
    if (on) for (const kb of this.kicks) if (kb <= b && b - kb < 1) pump = Math.max(pump, Math.exp(-(b - kb) * 9));
    w.cones.forEach((c) => (c.scale.z = 1 + pump * 3));
    w.cones.forEach((c) => c.scale.setX(1 + pump * 0.12).setY(1 + pump * 0.12));
    const e8 = Math.floor(b * 2);
    w.eq.forEach((bar, i) => {
      const h = on ? 0.3 + 0.7 * hash(e8 * 3.1 + i * 1.7) : 0.15;
      bar.scale.y = h;
      bar.position.y = 0.29 + 0.05 * h;
    });
    w.boom.scale.y = 1 + pump * 0.04;
    this.pump = pump;
  }

  updateLights(b) {
    const T = this.Lt;
    const kd = T.get('kd', b);
    U.uKeyDir.value.set(kd[0], kd[1], kd[2]).normalize();
    U.uKeyCol.value.setRGB(...T.get('kc', b));
    U.uKickCol.value.setRGB(...T.get('kk', b));
    U.uAmb.value.setRGB(...T.get('am', b));
    U.uLitAll.value = T.get('la', b);
    U.uNight.value = T.get('nt', b);
    const ns = T.get('ns', b);
    SKY_U.uNightS.value = ns;
    SKY_U.uMoment.value = T.get('mo', b);
    U.uMom.value = T.get('mo', b);
    // kick light comes from the opposite side of the key
    U.uKickDir.value.set(-kd[0], 0.25, -kd[2]).normalize();
    // fog matches the horizon band of the sky
    const dusk = new THREE.Color(1.0, 0.68, 0.5), night = new THREE.Color(0.32, 0.22, 0.48);
    U.uFogCol.value.copy(dusk).lerp(night, ns).lerp(new THREE.Color(0.2, 0.12, 0.34), T.get('mo', b) * 0.7);
    // practical lights
    const pl = U.uPLpos.value, pc = U.uPLcol.value;
    const set = (i, p, r, c, k) => {
      pl[i].set(p.x, p.y, p.z, r);
      pc[i].set(c[0], c[1], c[2], k);
    };
    const mo = T.get('mo', b);
    set(0, V(3.95, 4.6, 1.15), 4.8, [1.0, 0.3, 0.65], 0.9 * (1 - mo * 0.6));
    set(1, V(L.ALLEY - 0.3, 2.0, -3.45), 4.2, [1.0, 0.75, 0.4], 1.0 * (1 - mo * 0.6));
    const brake = b >= 32 ? 0.7 + 0.8 * Math.exp(-(b - 32) * 2) : 0.0;
    set(2, V(L.TAXI.x - 2.0, 0.6, L.TAXI.z), 3.5, [1.0, 0.15, 0.15], brake);
    const lampOn = (i, at) => (b >= at ? 1 : 0);
    const lampAt = [40, 40.5, 41, 41.5, 42];
    const lamps = this.world.lamps;
    lamps.forEach((l, i) => (l.head.material = b >= lampAt[i] ? this.world.M.lampOn : this.world.M.lampOff));
    set(3, lamps[0].pos, 8.5, [1.0, 0.82, 0.5], 1.0 * lampOn(0, 40));
    set(4, lamps[1].pos, 8.5, [1.0, 0.82, 0.5], 1.0 * lampOn(1, 40.5));
    set(5, lamps[2].pos, 8.5, [1.0, 0.82, 0.5], 1.0 * lampOn(2, 41));
    const BB = [[1.0, 0.3, 0.7], [0.3, 0.9, 1.0], [1.0, 0.85, 0.3], [0.65, 0.4, 1.0]];
    const bc = BB[Math.floor(b) % 4];
    set(6, V(L.BOOMBOX.x + 0.2, 1.2, L.BOOMBOX.z + 0.6), 4.2, bc, b >= 39 ? 0.7 + (this.pump || 0) * 0.6 : 0);
    if (b < 40) set(7, V(0.3, 4.95, -6.1), 2.4, [1.0, 0.62, 0.32], 0.85); // warm window behind the fire escape
    else set(7, lamps[3].pos, 8.5, [1.0, 0.82, 0.5], 1.0 * lampOn(3, 41.5));
    for (let i = 8; i < NPL; i++) pc[i].w = 0;
  }

  updateSparks(bq) {
    const sp = this.sparks;
    let n = 0;
    if (bq > 24.1 && bq < 30.6) {
      const step = 0.035;
      const i0 = Math.max(0, Math.floor((bq - 0.4 - 24.1) / step));
      const i1 = Math.floor((Math.min(bq, 30) - 24.1) / step);
      for (let i = i0; i <= i1 && n < sp.length; i++) {
        const bb = 24.1 + i * step;
        const age = b2t(bq - bb);
        if (age < 0 || age > 0.22) continue;
        const f = sledFrame(sledU(bb));
        const side = i % 2 ? -0.28 : 0.28;
        const o = f.p.clone().add(V(side, 0.02, -0.15));
        const vx = side * 3 + (hash(i * 1.3) - 0.5) * 2, vy = 1.2 + hash(i * 2.1) * 2.5, vz = -1.5 - hash(i * 3.7) * 2.5;
        const m = sp[n++];
        m.visible = true;
        m.position.set(o.x + vx * age, o.y + vy * age - 6 * age * age, o.z + vz * age);
        m.lookAt(m.position.x + vx, m.position.y + vy - 12 * age, m.position.z + vz);
        m.scale.set(1, 1, 3 + 4 * hash(i));
        m.material = i % 3 ? this.world.M.lampOn : this.world.M.neonPink;
      }
    }
    for (; n < sp.length; n++) sp[n].visible = false;
  }

  updateDust(bq) {
    const D = this.dust;
    const events = [
      [20, V(0.45, L.P2Y + 0.02, -6.2)],
      [32, V(1.6, L.TAXI_ROOF + 0.02, L.TAXI.z)],
      [38, V(-2.85, L.SIDEWALK + 0.02, 1.05)],
      [56, V(-1.15, L.PARA + 0.02, -0.12)],
    ];
    let n = 0;
    for (const [eb, p] of events) {
      const age = bq - eb;
      if (age < 0 || age > 1.1) continue;
      for (let i = 0; i < 10 && n < D.length; i++) {
        const a = (i / 10) * TAU + hash(i + eb);
        const r = (0.25 + 0.9 * (1 - Math.exp(-age * 4))) * (0.8 + 0.4 * hash(i * 2 + eb));
        const m = D[n++];
        m.visible = true;
        m.position.set(p.x + Math.cos(a) * r, p.y + 0.06 + age * 0.25 * hash(i * 3 + eb), p.z + Math.sin(a) * r);
        const s = (0.14 + 0.1 * hash(i * 5 + eb)) * Math.max(0, 1 - age / 1.1) * (1 + age);
        m.scale.setScalar(s);
        m.rotation.set(age * 2 + i, age + i * 0.5, 0);
      }
    }
    for (; n < D.length; n++) D[n].visible = false;
  }

  // ---- lettering & speed lines (screen space) ----
  anchor(h) {
    if (this.anchors.has(h)) return this.anchors.get(h);
    // freeze the world position of the hit, so the word sits in the scene
    const saveB = h.b;
    const cp = this.C.pose(saveB), pp = this.P.pose(saveB);
    const c = V(...cp.pos), p = V(...pp.pos);
    const map = {
      clawd: c.clone().add(V(0, 0.75, 0)),
      clawdHead: c.clone().add(V(0.0, 0.85, 0)),
      clawdFeet: c.clone().add(V(0.4, 0.2, 0.3)),
      pigeon: p.clone().add(V(0, 0.55, 0)),
      pigeonHead: p.clone().add(V(0, 0.65, 0)),
      pizza: c.clone().add(V(0.25, 0.65, 0.3)),
      line: V(2.4, 6.75, -1.1),
      rail: V(1.15, 4.95, -5.2),
      taxi: V(1.6, 2.35, L.TAXI.z),
      taxiFront: V(3.2, 1.75, L.TAXI.z + 0.4),
      boombox: V(L.BOOMBOX.x, 1.45, L.BOOMBOX.z + 0.3),
    };
    if (h.at === 'pizza' && h.b >= 9 && h.b < 58) map.pizza = p.clone().add(V(0, 0.5, 0));
    const v = map[h.at] || c;
    this.anchors.set(h, v);
    return v;
  }
  project(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.overlay.W, y: (-p.y * 0.5 + 0.5) * this.overlay.H, behind: p.z > 1 };
  }
  drawOverlay(fx) {
    const O = this.overlay;
    const { b, frame2 } = fx;
    O.begin();
    const cpos = this.project(this.clawd.root.position);
    // speed lines
    for (const h of HITS) {
      const age = b - h.b;
      if (!h.speed || age < 0 || age > 0.8) continue;
      const amt = Math.max(0, 1 - age / 0.8);
      if (h.speed === 'radial') O.radial(cpos.x, cpos.y, amt * 0.9, frame2);
      if (h.speed === 'burst') {
        const a = this.project(this.anchor(h));
        O.burst(a.x, a.y + 60 * O.s, amt, frame2);
      }
    }
    if (b > 14 && b < 16.05) O.fall(smooth(14, 14.4, b) * 0.9, frame2);
    if (b > 27.5 && b < 30) O.radial(cpos.x, cpos.y, smooth(27.5, 29.5, b) * 0.55, frame2);
    if (b > 10 && b < 10.6) {
      const hp = this.project(this.clawd.root.position.clone().add(V(0, 0.55, 0)));
      O.burst(hp.x, hp.y - 30 * O.s, 1 - (b - 10) / 0.6, frame2);
    }
    // captions
    for (const c of CAPTIONS) if (b >= c.b0 && b < c.b1) O.captionBox(c, b - c.b0, frame2);
    // sound effects
    for (const h of HITS) {
      if (!h.text) continue;
      const age = b - h.b;
      if (age < 0 || age > h.dur) continue;
      const a = this.project(this.anchor(h));
      if (a.behind) continue;
      const m = 140 * O.s;
      const x = clamp(a.x, m * 1.6, O.W - m * 1.6), y = clamp(a.y, m, O.H - m * 0.8);
      O.sfx(h, x, y, age, frame2);
    }
    O.end();
  }
}

const IMPACT_COLORS = {
  16: new THREE.Color(0.45, 0.92, 1.0),
  20: new THREE.Color(1.0, 0.86, 0.28),
  32: new THREE.Color(1.0, 0.42, 0.5),
  38: new THREE.Color(1.0, 0.95, 0.86),
  d: new THREE.Color(1.0, 0.95, 0.86),
};
