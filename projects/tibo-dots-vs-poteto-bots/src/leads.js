// Lauren and Tibo, beat by beat (v3). Each returns { pose, st } as a pure function of time: a pose in
// poses.js shape plus prop state (st). Beats blend into each other over short windows so the
// performance is continuous. Gags are staged setup → payoff → held reaction (≥ 1.5 s an action).
import * as P from './poses.js';
import { CUE, ringAt, wt } from './timeline.js';
import { K, seg, sm, pulse, arc, routePos, routeYaw, groundY, yawTo, lerpAngle, lerp3, spring } from './motion.js';
import { L as LAY, M } from './layout.js';
import { bridgeDeckY } from './arch.js';
import { pathX } from './terrain.js';
import { routePosCS, ROUTE_LEN } from './cliffstair.js';
import { clamp, lerp, smooth } from './kit.js';

const deckAt = (z) => bridgeDeckY(z) ?? LAY.gorge.deckY;
const PI = Math.PI;
const ALT = LAY.altar.pos;
// blend a list of beats [tStart, fn, blendSeconds?]
function sequence(beats, t) {
  let i = 0;
  while (i < beats.length - 1 && t >= beats[i + 1][0]) i++;
  const cur = beats[i][1](t);
  const w = beats[i][2] ?? 0.25;
  if (i > 0 && t < beats[i][0] + w) {
    const prev = beats[i - 1][1](t);
    return P.mix(prev, cur, smooth(beats[i][0], beats[i][0] + w, t));
  }
  return cur;
}
const place = (p, pos, yaw) => { p.pos = pos; p.yaw = yaw; return p; };
const blink = (t, every = 3.3, off = 0) => { const x = (((t + off) % every) + every) % every; return x < 0.13 ? Math.sin((x / 0.13) * PI) : 0; };
const ease3 = (u) => 1 - Math.pow(1 - u, 3);
// copy the arm (and hand) joints of q onto p
const ARM_L = ['upper_armL', 'forearmL', 'handL'], ARM_R = ['upper_armR', 'forearmR', 'handR'];
function arms(p, q, side = 0) {
  const ks = side > 0 ? ARM_L : side < 0 ? ARM_R : [...ARM_L, ...ARM_R];
  for (const k of ks) p.j[k] = q.j[k] ? q.j[k].slice() : [0, 0, 0];
  if (side >= 0) { p.curlL = q.curlL; p.thumbL = q.thumbL; p.pointL = q.pointL; }
  if (side <= 0) { p.curlR = q.curlR; p.thumbR = q.thumbR; p.pointR = q.pointR; }
  return p;
}
// Lauren's potato carry in the crook of her left arm
function crookL(p) { p.j.upper_armL = [-40, 0, -14]; p.j.forearmL = [-100, 0, 0]; p.j.handL = [0, 0, 0]; p.curlL = 0.55; return p; }
// Tibo's button carry in the left hand (forearm forward, box at the waist)
function carryL(p) { p.j.upper_armL = [-18, 0, -8]; p.j.forearmL = [-62, 0, 0]; p.j.handL = [8, 0, 0]; p.curlL = 0.75; p.thumbL = 0.5; return p; }
// a quick clap in front of the chest (ph: clap phase; k: amount)
function clap(p, ph, k = 1) {
  const s = 0.5 + 0.5 * Math.cos(ph * PI * 2);
  P.add(p, P.arm(1, 30 * s * k, 70 * k, 60 * k, [0, 0, 20 * k]), 1);
  P.add(p, P.arm(-1, 30 * s * k, 70 * k, 60 * k, [0, 0, 20 * k]), 1);
  p.curlL = p.curlR = 0.05;
  return p;
}

// =====================================================================================
//                                   THE RACE ROUTE
// =====================================================================================
const SIDE_L = -0.48, SIDE_T = 0.48;
const STRIDE = 1.15;
// Lauren: the forest to the bridge (run), onto it (run → stroll) up beside him at the heap
export function zL(t) {
  return K([[CUE.go, LAY.standL[2]], [CUE.go + 0.6, 4.4, 'in'], [CUE.bridgeL - 0.35, 41.2, 'lin'], [CUE.bridgeL + 0.75, 45.3, 'lin'], [CUE.beside, M.laurenBeside[2], 'out']], t);
}
// Tibo: two strides, the skid, the reset; then the "50% faster" sprint to the bridge and onto it
export function zT(t) {
  return K([[CUE.go, LAY.standT[2]], [CUE.go + 0.35, 3.4, 'in'], [CUE.tiboBack, 4.9, 'out'], [CUE.zoom + 0.1, 4.9], [CUE.zoom + 0.5, 6.4, 'in'], [CUE.bridgeT, 42.0, 'lin'], [CUE.skid, M.tiboTrip[2], 'out']], t);
}
// the ride on his dots (after the scoop) and Lauren's run, as a single parameter s (metres) along
// bridge → approach → the cliff stair route → the torii foot
const B_END = 61.0;                      // the approach end (the stair route starts here)
const PRE_T = B_END - M.tiboTrip[2], PRE_L = B_END - M.laurenTaunt[2];
function routeAt(s, preLen, z0, side) {
  if (s < preLen) {
    const z = z0 + s;
    const x = lerp(side, pathX(z) + side * 0.4, smooth(z0, 54, z));
    const y = z < 54.2 ? deckAt(z) : groundY(x, z);
    return { pos: [x, y, z], yaw: routeYaw(z), stair: false };
  }
  const r = routePosCS((s - preLen) / ROUTE_LEN, side < 0 ? -0.25 : 0.25);
  return { pos: r.pos, yaw: r.yaw, stair: r.onFlight };
}
export const TORII_Z = 69.6;
const RIDE = { t0: CUE.scoop + 0.2, t1: CUE.stairsT, t2: CUE.toriiT };   // bridge+approach, then the stair route
export function tiboRideS(t) { return K([[RIDE.t0, 0], [RIDE.t1, PRE_T, 'in'], [RIDE.t2, PRE_T + ROUTE_LEN, 'lin']], t); }
export function tiboRide(t) { return routeAt(tiboRideS(t), PRE_T, M.tiboTrip[2], M.tiboTrip[0]); }
export function laurenRunS(t) { return K([[CUE.laurenRun, 0], [CUE.stairsL, PRE_L, 'in'], [CUE.toriiL, PRE_L + ROUTE_LEN, 'lin']], t); }
export function laurenRun(t) { return routeAt(laurenRunS(t), PRE_L, M.laurenTaunt[2], M.laurenTaunt[0]); }
// the torii stairs: her relay ride and his run (z along the stairs)
export function zRelay(t) { return K([[CUE.toriiL, TORII_Z], [CUE.relay + 0.5, TORII_Z + 1.4, 'in'], [CUE.summit, 100.4, 'lin']], t); }
export function zToriiT(t) {
  return K([[CUE.toriiT, TORII_Z], [CUE.toriiT + 0.6, TORII_Z + 0.8, 'in'], [CUE.spam[0] - 0.1, 78.5, 'lin'], [CUE.spam[5] + 0.3, 98.4, 'lin'], [CUE.summit + 0.2, 100.6, 'lin'], [CUE.leap, ALT[2] - 2.6, 'lin']], t);
}
const TOP_Z = ALT[2] - 2.6;

// =====================================================================================
//                                        LAUREN
// =====================================================================================
const ROCK = LAY.sitRock.pos, ROCK_H = 0.37;
const L_SIT_YAW = PI - 0.42;
const L_STAND_YAW = PI / 2 + 0.55;          // the standoff: toward Tibo and a little toward camera
const rockPos = () => [ROCK[0], 0, ROCK[2]];
function sitHug(t, face) {
  const p = P.sit(ROCK_H, face);
  arms(p, P.hugPotato(face));
  for (const k of ['spine', 'chest', 'neck', 'head']) p.j[k] = P.hugPotato(face).j[k];
  P.add(p, { chest: [Math.sin(t * 2.2) * 2, 0, 0], head: [0, 0, 3 * Math.sin(t * 0.9)] });
  return p;
}
function stance(face) {
  const p = P.stand(face);
  crookL(p);
  P.add(p, P.arm(-1, 34, -18, 100, [0, 0, 20]), 1);       // hand on hip
  return p;
}
export function lauren(t) {
  P.setWho('L');
  const st = { potato: 'hug', steam: 1, crumb: false, glow: 0 };
  const beats = [
    // ---- her avatar pose on the rock, her bots basking in the steam; the huff; she hears him coming ----
    [0, (t) => {
      const p = sitHug(t, { eye: 'happy', mouth: 'smile', open: 0.6, blush: 1 });
      const hf = pulse(t, CUE.huff - 0.2, CUE.huff + 0.05, CUE.huff + 0.6);
      P.add(p, { spine: [10 * hf, 0, 0], neck: [8 * hf, 0, 0], head: [6 * hf, 0, 0] });
      if (hf > 0.3) p.face = { eye: 'closed', mouth: 'o', open: 0.5, blush: 1 };
      // smiling down at her bots as they bask
      const bk = sm(t, CUE.bask, CUE.bask + 0.6) * (1 - sm(t, CUE.hearSteps - 0.2, CUE.hearSteps + 0.2));
      P.add(p, { head: [14 * bk, -10 * bk, 0] });
      if (bk > 0.5 && hf < 0.3) p.face = { eye: 'happy', mouth: 'smile', open: 0.9, blush: 1.3 };
      // footsteps: her head turns right, toward him
      const hs = sm(t, CUE.hearSteps, CUE.hearSteps + 0.5);
      P.add(p, { head: [-4 * hs, 62 * hs, 0], neck: [0, 18 * hs, 0], chest: [0, 8 * hs, 0] });
      if (hs > 0.5) p.face = { eye: 'open', mouth: 'flat', look: [0.7, 0], blush: 0.5, blink: blink(t, 2.6) };
      if (t > CUE.nameTibo + 0.3) p.face = { eye: 'smug', mouth: 'flat', look: [0.7, 0], blush: 0.4, blink: blink(t, 2.6) };
      return place(p, rockPos(), L_SIT_YAW);
    }],
    // ---- hops down and walks to her mark, potato in the crook of her arm ----
    [CUE.laurenHop, (t) => {
      const u = seg(t, CUE.laurenHop, CUE.laurenHop + 1.5);
      const a = [ROCK[0] + 0.3, 0, ROCK[2] + 0.25], b = LAY.standL;
      const pos = lerp3(a, b, smooth(0, 1, u)); pos[1] = 0;
      const p = u < 1 ? P.walk(u * 2.6, 1, { eye: 'smug', mouth: 'flat', look: [0.5, 0] }) : P.stand({ eye: 'smug', mouth: 'flat' });
      crookL(p);
      const yaw = lerpAngle(yawTo(a, b), L_STAND_YAW, sm(t, CUE.laurenHop + 0.9, CUE.laurenHop + 1.5));
      return place(p, pos, yaw);
    }, 0.3],
    // ---- the box: the thud (a blink), the ta-da (she leans in to read the logo), the snicker builds ----
    [CUE.laurenHop + 1.5, (t) => {
      let face = { eye: 'smug', mouth: 'flat', look: [0.5, -0.1], blink: blink(t, 2.9) };
      if (t > CUE.boxDown) face = { eye: 'open', mouth: 'flat', look: [0.6, -0.3] };
      if (t > CUE.taDa + 0.3) face = { eye: 'smug', mouth: 'smirk', look: [0.7, -0.3], blush: 0.3 };
      let p = stance(face);
      const rd = sm(t, CUE.taDa + 0.2, CUE.taDa + 0.7);
      if (rd > 0) { const q = P.leanIn(0.7, face); crookL(q); p = P.mix(p, q, rd * (1 - sm(t, CUE.tapeRip, CUE.tapeRip + 0.4))); }
      // the snicker: a hand over her mouth, shoulders shaking
      const sn = sm(t, CUE.tapeRip + 0.1, CUE.tapeRip + 0.4) * (1 - sm(t, CUE.gong - 0.12, CUE.gong));
      if (sn > 0) {
        const q = P.stand({ eye: 'squeeze', mouth: 'flat', blush: 0.9 }); crookL(q);
        P.add(q, P.arm(-1, -6, 80, 135, [0, 0, 0]), 1); q.curlR = 0.2;
        P.add(q, { chest: [Math.sin(t * 34) * 2, 0, 0], head: [4, 20, 0] });
        p = P.mix(p, q, sn); if (sn > 0.5) p.face = q.face;
      }
      P.add(p, { chest: [-3, 0, 0], head: [12, -14, 4 * Math.sin(t * 1.1)] });
      return place(p, LAY.standL.slice(), L_STAND_YAW);
    }, 0.3],
    // ---- GONG: she jumps; watches every dot puff up, mouth open ----
    [CUE.gong - 0.05, (t) => {
      const p = P.hugPotato({ eye: 'wide', mouth: 'o', open: 0.6, look: [0.6, 0.1] });
      p.squash = 1 + 0.08 * pulse(t, CUE.gong, CUE.gong + 0.06, CUE.gong + 0.35);
      // her head follows the pops (box → its mark)
      let k = 0; for (const c of CUE.dotPops) k = Math.max(k, pulse(t, c - 0.05, c + 0.15, c + 0.45));
      P.add(p, { spine: [-6 * pulse(t, CUE.gong, CUE.gong + 0.1, CUE.gong + 0.6), 0, 0], head: [-6 * k, -6 + 8 * Math.sin(t * 5), 0] });
      if (t > CUE.dotsPose) p.face = { eye: 'open', mouth: 'flat', look: [0.6, -0.2], blink: blink(t, 2.4, 0.3) };
      return place(p, LAY.standL.slice(), L_STAND_YAW);
    }, 0.15],
    // ---- "bangers about the temu knockoff": she points at the logo and cackles; his unbothered grin kills it ----
    [CUE.laughAt - 0.1, (t) => {
      const shake = Math.sin(t * 24);
      let p = P.pointLaugh(-1, shake, { eye: 'squeeze', mouth: 'smile', open: 1.2, blush: 1.2 });
      crookL(p);
      P.add(p, { head: [0, -10, 0] });
      // he doesn't even flinch: her laugh dies — a glare, a blush of anger, leaning back
      const st2 = sm(t, CUE.laughStop - 0.1, CUE.laughStop + 0.15);
      if (st2 > 0) {
        const q = P.stand({ eye: 'angry', mouth: 'grit', blush: 1.1, look: [0.8, 0] });
        crookL(q); P.add(q, P.arm(-1, 34, -18, 100, [0, 0, 20]), 1);
        P.add(q, { spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-6, -10, 0] });
        p = P.mix(p, q, st2); if (st2 > 0.5) p.face = q.face;
      }
      return place(p, LAY.standL.slice(), lerpAngle(L_STAND_YAW, 1.75, sm(t, CUE.laughAt, CUE.laughAt + 0.3) * (1 - sm(t, CUE.laughStop, CUE.laughStop + 0.6))));
    }, 0.12],
    // ---- poteto-bot grabs the torn flap: a slow smirk; the costume pops up: a hand clamped over her mouth ----
    [CUE.scrapGrab, (t) => {
      let face = { eye: 'angry', mouth: 'flat', look: [0.6, -0.3], blush: 0.6 };
      if (t > CUE.scurry) face = { eye: 'smug', mouth: 'smirk', look: [-0.6, -0.3], blush: 0.5 };
      let p = stance(face);
      P.add(p, { head: [10, -20 * sm(t, CUE.scurry, CUE.scurry + 0.6), 0] });
      const cm = sm(t, CUE.costume, CUE.costume + 0.2);
      if (cm > 0) {
        const q = P.stand({ eye: 'wide', mouth: 'flat', blush: 1.2 });
        crookL(q); P.add(q, P.arm(-1, -6, 80, 135, [0, 0, 0]), 1); q.curlR = 0.2;
        P.add(q, { head: [4, -30, 0], chest: [Math.sin(t * 30) * 1.5, 0, 0] });
        p = P.mix(p, q, cm); if (cm > 0.5) p.face = q.face;
      }
      return place(p, LAY.standL.slice(), lerpAngle(L_STAND_YAW, L_STAND_YAW + 0.9, sm(t, CUE.scurry, CUE.scurry + 0.6)));
    }, 0.3],
    // …and loses it: giggling, hugging the potato, rocking
    [CUE.giggle, (t) => {
      const shake = Math.sin(t * 26) * (1 - sm(t, CUE.walkBack + 0.4, CUE.walkBack + 0.9));
      const p = P.hugPotato({ eye: 'squeeze', mouth: 'tongue', open: 1, blush: 1.4 });
      P.add(p, { spine: [-6, 0, 0], chest: [-4 + 3 * shake, 0, 0], head: [-10 + 3 * shake, -22, 6] });
      p.bob = 0.015 * Math.abs(shake);
      if (t > CUE.walkBack + 0.6) p.face = { eye: 'happy', mouth: 'smile', open: 0.6, blush: 1, look: [0.3, -0.4] };
      return place(p, LAY.standL.slice(), lerpAngle(L_STAND_YAW + 0.9, L_STAND_YAW, sm(t, CUE.walkBack, CUE.bump - 0.2)));
    }, 0.2],
    // ---- the standoff stance — the bump, the face-off, the glare ----
    [CUE.bump - 0.4, (t) => {
      let face = { eye: 'happy', mouth: 'smile', look: [0.3, -0.4], blink: blink(t, 2.9) };
      if (t > CUE.bump) face = { eye: 'wide', mouth: 'o', open: 0.4, look: [0.2, -0.6] };
      if (t > CUE.glare) face = { eye: 'determined', mouth: 'smirk', look: [0.3, -0.7] };
      const p = stance(face);
      P.add(p, { chest: [-3, 0, 0], head: [16, -14, 5 * Math.sin(t * 1.1)] });
      const eg = sm(t, CUE.circling - 0.2, CUE.circling + 0.3);
      P.add(p, { spine: [8 * eg, 0, 0], head: [8 * eg * Math.abs(Math.sin(t * 6)), 0, 0] });
      return place(p, LAY.standL.slice(), L_STAND_YAW);
    }, 0.3],
    // the brawl: bouncing, cheering her bot on (fist pumps), wincing at the big hits
    [CUE.pounce - 0.1, (t) => {
      let hitK = 0; for (const h of CUE.brawlHits) hitK = Math.max(hitK, pulse(t, h - 0.03, h + 0.04, h + 0.25));
      const face = hitK > 0.4 ? { eye: 'squeeze', mouth: 'grit', blush: 0.8 } : { eye: 'determined', mouth: 'smile', open: 0.9, blush: 0.6 };
      const p = P.fistPump(-1, 0.6 + 0.4 * Math.abs(Math.sin((t - CUE.pounce) * 7)), face);
      crookL(p);
      p.bob = 0.04 * Math.abs(Math.sin((t - CUE.pounce) * 7));
      P.add(p, { spine: [6 * hitK, 0, 0], head: [8 * hitK, 0, 0] });
      const pe = sm(t, CUE.clear, CUE.reveal);
      if (pe > 0) { const q = P.leanIn(0.8, { eye: 'open', mouth: 'flat', look: [0.4, -0.6] }); crookL(q); return place(P.mix(p, q, pe), LAY.standL.slice(), L_STAND_YAW); }
      return place(p, LAY.standL.slice(), L_STAND_YAW);
    }, 0.2],
    // the reveal: her bot won — she points and cackles (Lauren wins round 1)
    [CUE.laughPoint - 0.1, (t) => {
      const shake = Math.sin(t * 24) * (1 - sm(t, CUE.laughPoint + 1.0, CUE.laughPoint + 1.4));
      const p = P.pointLaugh(-1, shake, { eye: 'squeeze', mouth: 'smile', open: 1.2, blush: 1.2 });
      crookL(p);
      P.add(p, { head: [0, -16, 0] });
      const v = sm(t, CUE.laughPoint + 1.0, CUE.laughPoint + 1.4);
      const q = P.hugPotato({ eye: 'happy', mouth: 'smile', open: 0.8, blush: 1, blink: blink(t, 2.7) });
      return place(v > 0 ? P.mix(p, q, v) : p, LAY.standL.slice(), L_STAND_YAW);
    }, 0.15],
    // look up at the Spark, turn to face it, crouch
    [CUE.lookUp, (t) => {
      const gl = pulse(t, CUE.molGlance - 0.1, CUE.molGlance + 0.15, CUE.crouch - 0.05);   // v5: a glance down at OpenClaw (on her left)
      const p = P.stand(gl > 0.5 ? { eye: 'open', mouth: 'flat', look: [0.7, -0.8] } : { eye: 'determined', mouth: 'flat', look: [0, 0.7] });
      crookL(p);
      P.add(p, { neck: [-12 + 22 * gl, 16 * gl, 0], head: [-18 + 30 * gl, 26 * gl, 0] });
      const yaw = lerpAngle(L_STAND_YAW, 0.05, sm(t, CUE.lookUp + 0.5, CUE.crouch - 0.2));
      return place(p, LAY.standL.slice(), yaw);
    }, 0.4],
    [CUE.crouch, (t) => {
      const p = P.crouch(sm(t, CUE.crouch, CUE.crouch + 0.4), { eye: 'determined', mouth: 'grit' });
      p.curlL = 0.75;
      return place(p, LAY.standL.slice(), 0.05);
    }, 0.3],
    [CUE.go, (t) => raceL(t, st), 0.12],
  ];
  const pose = sequence(beats, t);
  if (t >= CUE.laurenHop) st.potato = 'arm';
  if (t >= CUE.gong - 0.05 && t < CUE.laughAt - 0.1) st.potato = 'hug';
  if (t >= CUE.giggle && t < CUE.bump - 0.4) st.potato = 'hug';
  if (t >= CUE.laughPoint + 1.1 && t < CUE.lookUp) st.potato = 'hug';
  if (t >= CUE.go) st.potato = 'handL';
  if (t >= CUE.beside - 0.6 && t < CUE.laurenRun) st.potato = 'hug';     // the bite, the step-over, the wave
  if (t >= CUE.toriiL && t < CUE.summit + 0.2) st.potato = 'hug';
  if (t >= CUE.leap && t < CUE.knees + 0.3) st.potato = 'ground';   // set down at the altar's foot for the tug
  if (t >= CUE.knees + 0.3 && t < CUE.decide) st.potato = 'arm';
  if (t >= CUE.decide && t < CUE.place) st.potato = 'hug';
  if (t >= CUE.chomp - 0.3 && t < CUE.stepOver + 1) st.glow = pulse(t, CUE.chomp - 0.1, CUE.chomp + 0.3, CUE.stepOver + 0.6);
  if (t >= CUE.place) st.potato = 'tibo';
  if (t >= CUE.charge + 0.6) st.potato = 'button';
  if (t >= CUE.slamBig) st.potato = 'squashed';
  if (t >= CUE.sit) st.potato = 'hug';
  if (t >= CUE.split) st.potato = 'split';
  st.steam = t < CUE.go ? 1 : 0.6;
  if (t >= CUE.lookPotato && t < CUE.place) st.steam = 1.2;
  return { pose, st };
}

// ---- Lauren in the race ----
function raceL(t, st) {
  // GO: the forest — a laugh over her shoulder at his stalled dots; blown round by them as they rocket past
  if (t < CUE.bridgeL - 0.35) {
    const z = zL(t);
    const k = sm(t, CUE.go, CUE.go + 0.4);
    const pos = routePos(z, lerp(LAY.standL[0] - pathX(z), SIDE_L, k));
    let face = { eye: 'determined', mouth: 'grit' };
    const lb = pulse(t, CUE.clap - 0.3, CUE.clap + 0.1, CUE.clap + 1.0);
    if (lb > 0.4) face = { eye: 'squeeze', mouth: 'smile', open: 1, blush: 0.8, look: [-0.9, 0] };
    const pass = pulse(t, CUE.passL - 0.15, CUE.passL, CUE.passL + 0.8);
    if (pass > 0.2) face = { eye: 'shock', mouth: 'o', open: 0.9 };
    if (t > CUE.passL + 0.8) face = { eye: 'angry', mouth: 'grit', blush: 0.4 };
    const p = P.run(z / STRIDE, (0.6 + 0.4 * k) * (1 - 0.6 * pass), face);
    p.curlL = 0.75;
    P.add(p, { neck: [0, -40 * lb, 0], head: [-6 * lb, -70 * lb, 0], chest: [0, -20 * lb, 0], spine: [-10 * pass, 0, 0] });
    // the wind of their passing spins her round once
    const spin = smooth(0, 1, seg(t, CUE.passL - 0.05, CUE.passL + 0.55)) * 2 * PI;
    return place(p, pos, routeYaw(z) * k + 0.05 * (1 - k) + spin);
  }
  // onto the bridge at a run — she spots the heap and slows to a stroll, drifting round behind him to his
  // far side (the camera's side of him stays clear)
  const BES = M.laurenBeside;
  const BES_YAW = -0.8;   // v5b: turned to him (+Z) and 3/4 to the broadside camera (−X)
  const lx = (z) => lerp(SIDE_L, BES[0], smooth(43.0, 45.8, z));
  const besideAt = [BES[0], deckAt(BES[2]), BES[2]];
  if (t < CUE.beside) {
    const z = zL(t);
    const wk = smooth(44.2, 45.6, z);
    const face = wk > 0.5 ? { eye: 'happy', mouth: 'smile', open: 0.5, blush: 0.6, look: [0.3, -0.4] } : { eye: 'determined', mouth: 'grit' };
    const pr = P.run(z / STRIDE, 0.95, face), pw = P.walk((z - 41.2) * 1.4, 1, face);
    const p = P.mix(pr, pw, wk); p.face = face;
    if (t < CUE.beside - 0.6) p.curlL = 0.75; else arms(p, P.hugPotato(face));
    return place(p, [lx(z), deckAt(z), z], lerpAngle(0, BES_YAW, sm(t, CUE.beside - 0.5, CUE.beside)));
  }
  // "if only you had the compute": turned to him (and the camera), a slow, enormous, blissful bite of the
  // steaming potato right in his face; chewing, eyes shut, blushing
  if (t < CUE.stepOver) {
    const lift = sm(t, CUE.beside, CUE.chomp - 0.1);
    let face = { eye: 'smug', mouth: 'smile', open: 0.4, blush: 0.6, look: [-0.8, 0] };
    if (t > CUE.chomp - 0.25) face = { eye: 'closed', mouth: 'o', open: 1.2, blush: 0.9 };
    if (t > CUE.chomp + 0.12) face = { eye: 'happy', mouth: (t - CUE.chomp) % 0.5 < 0.25 ? 'chew' : 'smile', open: 0.5, blush: 1.4 };
    const p = P.stand(face);
    const hp = P.hugPotato(face);
    P.add(hp, { upper_armL: [-28 * lift, 0, 0], upper_armR: [-28 * lift, 0, 0], forearmL: [-18 * lift, 0, 0], forearmR: [-18 * lift, 0, 0] });   // up to her mouth
    arms(p, hp);
    const chomp = pulse(t, CUE.chomp - 0.2, CUE.chomp + 0.05, CUE.chomp + 0.45);
    const chew = (t > CUE.chomp + 0.12 ? 1 : 0) * (1 - sm(t, CUE.stepOver - 0.4, CUE.stepOver));
    P.add(p, { neck: [10 * chomp, -10, 0], head: [16 * chomp + 3 * Math.sin((t - CUE.chomp) * 25) * chew, -12, 4 * chew * Math.sin(t * 3)], spine: [6 * chomp, 0, 0] });
    P.add(p, { chest: [-4 * chew, 0, 0] });
    p.bob = 0.012 * chew * Math.sin((t - CUE.chomp) * 25);
    return place(p, besideAt, BES_YAW);
  }
  // stepping daintily over the heap, potato hugged; a finger-wave back at him, tongue out; she saunters on
  const tauntAt = [M.laurenTaunt[0], deckAt(M.laurenTaunt[2]), M.laurenTaunt[2]];
  const overTo = [lerp(BES[0], M.laurenTaunt[0], 0.5), 0, 48.45];
  if (t < CUE.byeBye) {
    const u = seg(t, CUE.stepOver, CUE.stepOver + 1.0);
    const z = lerp(BES[2], overTo[2], smooth(0, 1, u));
    const hopY = 0.3 * Math.abs(Math.sin(u * PI * 2)) * (u < 1 ? 1 : 0);
    const p = P.walk(u * 2, 1.2, { eye: 'closed', mouth: 'smile', blush: 0.7 });
    arms(p, P.hugPotato());
    P.add(p, P.leg(1, 30 * Math.max(0, Math.sin(u * PI * 2)), 50 * Math.max(0, Math.sin(u * PI * 2))), 1);
    P.add(p, P.leg(-1, 30 * Math.max(0, -Math.sin(u * PI * 2)), 50 * Math.max(0, -Math.sin(u * PI * 2))), 1);
    return place(p, [lerp(BES[0], overTo[0], u), deckAt(z) + hopY, z], lerpAngle(BES_YAW, 0.05, sm(t, CUE.stepOver, CUE.stepOver + 0.4)));
  }
  if (t < CUE.dotsWake + 0.2) {
    // the wave: half turned back to him, right hand up, fingers wiggling, tongue out; then strolling on
    const wv = pulse(t, CUE.byeBye, CUE.byeBye + 0.2, CUE.resetB);
    const go = seg(t, CUE.byeBye + 0.4, CUE.dotsWake + 0.2);
    const face = wv > 0.3 ? { eye: 'smug', mouth: 'tongue', blush: 0.6, look: [-0.6, 0] } : { eye: 'happy', mouth: 'smile', open: 0.4, blush: 0.6 };
    let p = go > 0 ? P.walk(go * 1.6, 0.9 * go, face) : P.stand(face);
    p.face = face;
    arms(p, P.hugPotato(face));
    P.add(p, { upper_armR: [-50 * wv, 0, -70 * wv], forearmR: [-80 * wv, 0, 0], handR: [0, 0, 25 * Math.sin(t * 16) * wv] });
    p.curlR = 0.2 * (1 - wv);
    const z = lerp(overTo[2], tauntAt[2], smooth(0, 1, go));
    // (turning back toward him through the camera side)
    return place(p, [lerp(overTo[0], tauntAt[0], go), deckAt(z), z], lerpAngle(lerpAngle(0.05, -2.75, wv), 0.05, go));
  }
  // the dots spring awake behind her and zoom past with him — she is spun round — jaw drop
  if (t < CUE.laurenRun) {
    let face = { eye: 'wide', mouth: 'flat', look: [-0.6, 0] };
    if (t > CUE.passL2 - 0.15) face = { eye: 'shock', mouth: 'o', open: 0.8 };
    let p = P.hugPotato(face);
    const gp = sm(t, CUE.gasp - 0.1, CUE.gasp + 0.15);
    if (gp > 0) { const q = P.cheeks(1, { eye: 'shock', mouth: 'o', open: 1.3, sweat: 1, look: [0, 0.2] }); p = P.mix(p, q, gp); p.face = q.face; }
    const look = pulse(t, CUE.dotsWake, CUE.dotsWake + 0.2, CUE.passL2);
    P.add(p, { neck: [0, 40 * look, 0], head: [0, 60 * look, 0] });
    const yaw = lerpAngle(0.05, 0.05 + 2 * PI, smooth(0, 1, seg(t, CUE.passL2 - 0.1, CUE.passL2 + 0.45)));
    return place(p, tauntAt, yaw);
  }
  // after him: across the bridge, the approach, up the cliff stair, along the ledge to the torii foot
  if (t < CUE.toriiL) {
    const r = laurenRun(t);
    const s = laurenRunS(t);
    const face = r.stair ? { eye: 'determined', mouth: 'grit', sweat: 0.6 } : { eye: 'angry', mouth: 'grit', blush: 0.5 };
    const p = P.run(s / STRIDE, r.stair ? 0.8 : 0.95, face);
    arms(p, P.hugPotato());
    if (r.stair) P.add(p, { spine: [16, 0, 0], head: [-10, 0, 0] });
    return place(p, r.pos, r.yaw);
  }
  // the torii stairs: puffed out from the climb, she flops back onto her bots — they pass her up the
  // stairs hand to hand while she sleeps (one eye cracks open, tongue out, as she passes him)
  if (t < CUE.summit + 0.2) {
    const z = zRelay(t);
    const x = pathX(z) + SIDE_L * 1.1;
    const top = groundY(x, z) + 0.36;      // riding on the bots' tops
    const sl = sm(t, CUE.asleep - 0.4, CUE.asleep);
    const ps = pulse(t, CUE.passTibo - 0.3, CUE.passTibo + 0.1, CUE.passTibo + 0.9);
    let face = sl > 0.5 ? { eye: 'closed', mouth: 'smile', blush: 0.9 } : { eye: 'happy', mouth: 'smile', open: 0.4, blush: 0.6 };
    if (ps > 0.3) face = { eye: 'smug', mouth: 'tongue', blush: 0.6, look: [1, 0] };
    const p = P.surf(0, face);
    arms(p, P.hugPotato(face));
    P.add(p, P.leg(1, 30, 70, 0, 10), 1); P.add(p, P.leg(-1, 30, 70, 0, 10), 1);   // knees up, comfy
    p.bob = -0.42 + 0.025 * Math.abs(Math.sin((t - CUE.relay) * 8));
    P.add(p, { head: [0, 30 * ps, 0] });
    const enter = sm(t, CUE.toriiL, CUE.relay + 0.3);
    const q = enter < 1 ? P.mix(P.stand({ eye: 'worried', mouth: 'wobble', sweat: 1 }), p, enter) : p;
    return place(q, [x, top, z], routeYaw(z));
  }
  // tipped off at the top: awake, a sprint and the leap
  if (t < CUE.leap) {
    const z = K([[CUE.summit + 0.2, 100.6], [CUE.leap, TOP_Z, 'lin']], t);
    const pos = routePos(z, SIDE_L * 1.1);
    const p = P.run(z / STRIDE, 1.05, { eye: 'determined', mouth: 'grit' });
    return place(P.mix(P.crouch(0.5, p.face), p, sm(t, CUE.summit + 0.2, CUE.summit + 0.6)), pos, routeYaw(z));
  }
  return finaleL(t, st);
}

// =====================================================================================
//                                 THE SUMMIT (both)
// =====================================================================================
const LEFT = [ALT[0] - 0.62, ALT[1], ALT[2]], RIGHT = [ALT[0] + 0.66, ALT[1], ALT[2]];
// the tug: they pull the Spark off the altar and fight over it in front of it (so it is never hidden)
const TUG_L = [ALT[0] - 0.43, ALT[1], ALT[2] - 0.95], TUG_R = [ALT[0] + 0.46, ALT[1], ALT[2] - 0.95];
// the defeat: shoulder to shoulder in front of the altar, both hands on the button between them
const DEF_L = [ALT[0] - 0.34, ALT[1], ALT[2] - 0.95], DEF_R = [ALT[0] + 0.37, ALT[1], ALT[2] - 0.95];
// the final brawl cloud (both leads, both crews, the Spark bouncing on top)
export const FINAL_C = [ALT[0], ALT[1] + 0.15, ALT[2] - 1.0];
// faces from the tug through the reveal (sgn: +1 Lauren, −1 Tibo)
function sunFace(t, sgn) {
  // the tug never stops for the "sunrise" (they don't even notice it): straining, teeth gritted, a squeeze on
  // every heave
  if (t < CUE.lift) {
    let hk = 0; for (const h of CUE.heave) hk = Math.max(hk, pulse(t, h - 0.05, h + 0.05, h + 0.35));
    return hk > 0.5 ? { eye: 'squeeze', mouth: 'grit', brow: -1 } : { eye: 'determined', mouth: 'grit', brow: -1, look: [-sgn * 0.6, 0] };
  }
  if (t < CUE.standFrom) return { eye: 'wide', mouth: 'o', open: 0.5, look: [0, 0.5] };
  if (t < CUE.aww) return { eye: 'shock', mouth: 'o', open: 0.8, look: [0, 1], sweat: t > CUE.standFrom + 1.5 ? 1 : 0 };
  // v5: no "aww" — the face coming round is the scariest thing yet: a flinch, a gulp, trembling
  if (t < CUE.silence) return { eye: 'worried', mouth: 'wobble', open: 0.35, brow: 1, browUp: 0.6, look: [0, 0.9], sweat: 1 };
  if (t < CUE.grin) return { eye: 'wide', mouth: 'flat', look: [0, 0.9] };
  return { eye: 'shock', mouth: 'o', open: 0.9, look: [0, 1], sweat: 1 };
}
// v5: from the moment its face comes round they flinch back and tremble (no charmed beat)
function fearShake(p, t, ph) {
  const k = sm(t, CUE.aww - 0.1, CUE.aww + 0.25) * (1 - sm(t, CUE.tear - 0.3, CUE.tear));
  if (k <= 0) return;
  const fl = pulse(t, CUE.aww - 0.05, CUE.aww + 0.12, CUE.aww + 0.9);      // the flinch: lean back, shoulders up
  const tr = (t > CUE.silence && t < CUE.grin ? 0.35 : 1) * k;             // frozen stiller in the silence
  P.add(p, { spine: [-7 * fl - 3 * k, 0, 0], chest: [-4 * fl, 0, 1.6 * tr * Math.sin(t * 51 + ph)], neck: [3 * fl, 0, 0], head: [2.2 * tr * Math.sin(t * 47 + ph), 1.5 * tr * Math.sin(t * 39 + ph), 0] });
}
// how far their heads turn toward the "sun" (+Z, beyond the edge), and how high they look
function sunLook(t) {
  // only when it lifts do they turn and look up at it
  const turn = sm(t, CUE.lift, CUE.lift + 0.45);
  const up = 0.3 * sm(t, CUE.lift, CUE.standFrom) + 0.7 * sm(t, CUE.standFrom, CUE.standTo + 1) - 0.25 * sm(t, CUE.turnTo, CUE.silence);
  return { turn, up, each: 0 };
}
function finaleL(t, st) {
  // the leap and the grab
  if (t < CUE.grab) {
    const u = seg(t, CUE.leap, CUE.grab);
    const pos = arc([SIDE_L * 1.1, ALT[1], TOP_Z], TUG_L, 0.5, u);
    const p = P.fly(0.5, { eye: 'determined', mouth: 'shout', open: 0.7 });
    P.add(p, P.arm(1, 0, 90, 20), 0);
    return place(p, pos, lerpAngle(0, PI / 2, u));
  }
  // tug-of-war right through the "sunrise" → it lifts: they freeze mid-heave → staring up as it stands and turns
  if (t < CUE.tear) {
    const tugK = 1 - sm(t, CUE.lift - 0.05, CUE.lift + 0.35);
    const hv = Math.sin((t - CUE.grab) * PI * 1.0) * tugK;
    const p = P.tug(hv, 1, sunFace(t, 1));
    if (tugK > 0.5) P.add(p, { chest: [Math.sin(t * 60) * 1.2, 0, 0] });
    // standing up out of the tug as they relax
    const relax = sm(t, CUE.lift + 0.3, CUE.standFrom + 0.8) * (1 - 0.6 * sm(t, CUE.standFrom, CUE.standTo));
    if (relax > 0) { const h = P.hold(0.5, p.face); P.add(h, { chest: [0, 14, 0], spine: [-4, 6, 0] }); const q = P.mix(p, h, relax); q.face = p.face; Object.assign(p, q); }
    const L = sunLook(t);
    P.add(p, { neck: [-8 * L.up, 30 * L.turn - 30 * L.each, 0], head: [-14 * L.up, 34 * L.turn - 40 * L.each, 4 * L.each], chest: [0, 10 * L.turn, 0], spine: [-6 * sm(t, CUE.standFrom, CUE.standTo + 1), 0, 0] });
    // it lifts: a startle
    p.squash = 1 - 0.07 * pulse(t, CUE.lift, CUE.lift + 0.05, CUE.lift + 0.3) - 0.08 * pulse(t, CUE.braam, CUE.braam + 0.05, CUE.braam + 0.35) - 0.06 * pulse(t, CUE.aww - 0.05, CUE.aww + 0.03, CUE.aww + 0.3);
    fearShake(p, t, 0);
    // the wind wave: brace
    const wv = pulse(t, CUE.windWave, CUE.windWave + 0.3, CUE.windWave + 2);
    P.add(p, { spine: [10 * wv, 0, 0], head: [10 * wv, 0, 0] });
    const pos = [TUG_L[0] - 0.06 * hv - 0.04 * sm(t, CUE.standFrom, CUE.standTo), TUG_L[1], TUG_L[2]];
    return place(p, pos, PI / 2);
  }
  // the Spark is torn away: yanked a step forward, then down on her bottom; the drain; on her knees
  const kneelL = [LEFT[0] - 0.5, ALT[1], ALT[2] - 0.2];
  if (t < CUE.crawl) {
    const fall = sm(t, CUE.tear + 0.2, CUE.tear + 0.5);
    let p = P.sitGround({ eye: 'shock', mouth: 'o', open: 0.7, look: [0.3, 1] });
    P.add(p, { head: [-25, 20, 0] });
    if (t < CUE.tear + 0.35) p = P.mix(P.fly(0.4, p.face), p, fall);
    if (t > CUE.drain) p.face = { eye: 'worried', mouth: 'wobble', look: [0.5, 0.8], grey: 1 };
    const kn = sm(t, CUE.knees, CUE.knees + 0.6);
    if (kn > 0) {
      const k = P.kneel(0.3, { eye: 'worried', mouth: 'flat', look: [1, 0] });
      if (t > CUE.reset4 - 0.4) k.face = { eye: 'open', mouth: 'flat', look: [1, 0.2] };            // hopeful
      if (t > CUE.swallow) k.face = { eye: 'shock', mouth: 'o', open: 0.5, look: [0.4, 1] };
      if (t > CUE.emptyPress) k.face = { eye: 'worried', mouth: 'wobble', look: [1, -0.3] };
      if (t > CUE.slump + 0.3) k.face = { eye: 'worried', mouth: 'flat', look: [1, -0.4] };
      // she looks down at the potato in her arm … then at him; and decides (a small nod to herself)
      const lp = sm(t, CUE.lookPotato, CUE.lookPotato + 0.5) * (1 - sm(t, CUE.lookPotato + 0.9, CUE.lookPotato + 1.3));
      if (lp > 0) k.face = { eye: 'open', mouth: 'flat', look: [-0.3, -1], blush: 0.4 };
      if (t > CUE.lookPotato + 1.1) k.face = { eye: 'open', mouth: 'flat', look: [1, -0.3] };
      if (t > CUE.decide) k.face = { eye: 'determined', mouth: 'flat', look: [1, 0], brow: -0.4 };
      P.add(k, { head: [30 * lp, 40 * (1 - lp), 0], neck: [10 * lp, 0, 0] });
      const nd = pulse(t, CUE.decide, CUE.decide + 0.15, CUE.decide + 0.45);
      P.add(k, { head: [16 * nd, 0, 0] });
      crookL(k);
      if (t > CUE.decide - 0.2) arms(k, P.hugPotato());
      p = P.mix(p, k, kn);
    }
    const pos = lerp3(TUG_L, kneelL, fall);
    return place(p, pos, lerpAngle(PI / 2, PI / 2 + 0.45, kn));
  }
  const TIBO_KNEEL = [RIGHT[0] - 0.2, ALT[1], ALT[2] - 0.75];
  const besideT = [TIBO_KNEEL[0] - 0.7, ALT[1], TIBO_KNEEL[2] + 0.06];
  // the gift: she shuffles over on her knees, holds the potato out, sets it on his button
  if (t < CUE.charge) {
    const u = seg(t, CUE.crawl, CUE.offer - 0.2);
    const pos = lerp3(kneelL, besideT, smooth(0, 1, u));
    let face = { eye: 'determined', mouth: 'flat', look: [1, -0.2] };
    if (t > CUE.offer) face = { eye: 'open', mouth: 'smile', open: 0.2, look: [1, 0], blush: 0.5 };
    if (t > CUE.warmth) face = { eye: 'happy', mouth: 'smile', open: 0.5, blush: 0.9, look: [0.6, -0.6] };
    if (t > CUE.lookAt) face = { eye: 'open', mouth: 'smile', blush: 0.7, look: [1, 0] };
    if (t > CUE.nod - 0.1) face = { eye: 'determined', mouth: 'smirk', look: [1, 0] };
    let p = P.kneel(0.1, face);
    arms(p, P.hugPotato());
    // a knee-shuffle: alternate hip shifts and a little bob
    const sh = u > 0 && u < 1 ? Math.sin(u * PI * 6) : 0;
    P.add(p, { hips: [0, 8 * sh, 4 * sh], spine: [0, -6 * sh, 0] });
    p.bob = (p.bob ?? 0) + 0.02 * Math.abs(sh);
    // the offer: both arms out with the potato; the placing: down onto his button; hands stay on it
    const of = sm(t, CUE.offer - 0.2, CUE.offer + 0.3);
    if (of > 0) {
      const down = sm(t, CUE.place - 0.4, CUE.place);
      P.add(p, P.arm(1, -10 * of, 62 * of - 10 * down, 30 * of + 20 * down), 1);
      P.add(p, P.arm(-1, -10 * of, 62 * of - 10 * down, 30 * of + 20 * down), 1);
      P.add(p, { spine: [10 * of + 6 * down, 0, 0], head: [6 * down, 0, 0] });
      p.curlL = p.curlR = 0.5;
    }
    const nd = pulse(t, CUE.nod, CUE.nod + 0.12, CUE.nod + 0.4);
    P.add(p, { head: [18 * nd, 0, 0] });
    return place(p, pos, lerpAngle(PI / 2 + 0.45, PI / 2 + 0.3, sm(t, CUE.crawl + 0.6, CUE.offer - 0.2)));
  }
  // the defeat: stand at the altar, hands on the potato on his button; up, the freeze, the SLAM
  const atL = DEF_L;
  if (t < CUE.floatDown) {
    const rise = sm(t, CUE.charge, CUE.charge + 0.6);
    const w = wt(t);                         // actors obey world time from here (freeze + slow-mo)
    const up = sm(w, CUE.charge + 1.2, CUE.charge + 2.0);
    const sl = t >= CUE.slamBig ? 1 : 0;
    let face = { eye: 'determined', mouth: 'grit', brow: -1, glow: 1 };
    if (t > CUE.boom) face = { eye: 'wide', mouth: 'o', open: 0.6, look: [0.3, 1] };
    if (t > CUE.bloom) face = { eye: 'happy', mouth: 'smile', open: 0.8, blush: 1, look: [0.2, 0.8] };
    const p = P.hold(0.5, face);
    P.add(p, P.arm(-1, 10 * up * (1 - sl), 40 + 110 * up * (1 - sl) + 30 * sl, 30 + 40 * sl), 1);    // right hand up … down
    p.curlR = 0.3;
    P.add(p, { spine: [8 * sl, 0, 0], head: [-14 * up * (1 - sl) - 18 * sm(t, CUE.boom, CUE.boom + 2), 0, 0] });
    const kp = P.kneel(0, face);
    const q = rise < 1 ? P.mix(kp, p, rise) : p;
    // the wind of the bloom: shield the face
    const sh = pulse(t, CUE.bloom, CUE.bloom + 0.3, CUE.bloom + 1.6);
    const at = lerp3(besideT, atL, rise);
    if (sh > 0) { const s = P.stand(face); P.add(s, P.arm(1, 30, 80, 120), 1); P.add(s, P.arm(-1, 30, 80, 120), 1); return place(P.mix(q, s, sh * 0.8), at, PI / 2); }
    return place(q, at, PI / 2);
  }
  // the Spark floats down into both their hands; a quiet hold
  if (t < CUE.sunset + 0.5) {
    const c = sm(t, CUE.catch - 0.6, CUE.catch);
    let face = { eye: 'wide', mouth: 'smile', open: 0.5, look: [0.3, 0.7] };
    if (t > CUE.catch + 0.5) face = { eye: 'happy', mouth: 'smile', blush: 1, look: [1, 0] };
    const p = P.hold(0.4 + 0.6 * c, face);
    P.add(p, { head: [-10 * (1 - c), 30 * sm(t, CUE.catch + 0.5, CUE.catch + 1.2), 0] });
    return place(p, atL, PI / 2);
  }
  // sunset: they sit on the ground against the altar, facing us; she splits the potato; the lunge
  const seat = [ALT[0] - 0.42, ALT[1], ALT[2] - 0.62];
  if (t < CUE.lunge) {
    const sitK = sm(t, CUE.sit - 0.9, CUE.sit);
    let face = { eye: 'happy', mouth: 'smile', blush: 1 };
    if (t > CUE.split && t < CUE.bite) face = { eye: 'happy', mouth: 'smile', open: 0.6, blush: 1 };
    if (t > CUE.bite) face = { eye: 'happy', mouth: (t - CUE.bite) % 0.6 < 0.3 ? 'chew' : 'smile', open: 0.5, blush: 1.3 };
    // v5c: Clawd — she spots it at her feet (a delighted gasp), beams as it waves, watches it charge her bots, then turns a
    // smug smirk on him and takes a slow bite
    const cl = sm(t, CUE.clawdIn + 0.7, CUE.clawdHi - 0.1) * (1 - sm(t, CUE.clawdGo, CUE.clawdGo + 0.4));
    if (t > CUE.clawdIn + 0.7 && t < CUE.clawdGo + 0.2) face = t < CUE.clawdHi ? { eye: 'wide', mouth: 'o', open: 0.7, look: [0.6, -0.8] } : { eye: 'happy', mouth: 'laugh', open: 0.6, blush: 1.4, look: [0.6, -0.8] };
    if (t > CUE.clawdGo + 0.2 && t < CUE.powered) face = { eye: 'wide', mouth: 'smile', open: 0.8, blush: 1, look: [-0.3, -0.5] };
    const smug = t > CUE.powered + 0.15 && t < CUE.glance;
    if (smug) face = { eye: 'smug', mouth: (t - CUE.powered) % 0.6 < 0.3 && t > CUE.powered + 0.6 ? 'chew' : 'smirk', open: 0.3, look: [-1, 0], blush: 0.8 };
    if (t > CUE.glance) face = { eye: 'smug', mouth: 'smirk', look: [-1, 0], blush: 0.6 };
    const p = P.sitGround(face, 6);
    arms(p, P.hugPotato(face));
    const bite = pulse(t, CUE.bite - 0.1, CUE.bite + 0.15, CUE.bite + 1.8) + 0.8 * pulse(t, CUE.powered + 0.5, CUE.powered + 0.7, CUE.powered + 1.1);
    P.add(p, { head: [10 * bite, 0, 6], neck: [6 * bite, 0, 0] });
    P.add(p, { head: [18 * cl, 24 * cl, 0], neck: [8 * cl, 10 * cl, 0] });
    const mid = pulse(t, CUE.clawdGo, CUE.clawdGo + 0.4, CUE.powered);
    P.add(p, { head: [12 * mid, -10 * mid, 0] });
    if (smug) P.add(p, { head: [0, -30, 0] });
    if (t > CUE.glance) P.add(p, { head: [0, -35, 0] });
    const walkU = seg(t, CUE.sunset + 0.5, CUE.sit - 0.9);
    const pos = lerp3(atL, seat, smooth(0, 1, walkU));
    const w = walkU < 1 ? P.walk(walkU * 1.5, 0.8, face) : P.stand(face);
    return place(P.mix(w, p, sitK), pos, lerpAngle(PI / 2, PI, sm(t, CUE.sunset + 0.6, CUE.sit - 0.6)));
  }
  // the lunge — and into the brawl cloud: tumbling round inside it
  const u = seg(t, CUE.lunge, CUE.finalBrawl);
  const p = P.fly(1, { eye: 'determined', mouth: 'grit' });
  const pos = arc(seat, FINAL_C, 0.45, Math.min(u, 1));
  if (t > CUE.finalBrawl) { const a = (t - CUE.finalBrawl) * 7.3; pos[0] += 0.28 * Math.sin(a); pos[2] += 0.2 * Math.cos(a * 1.3); pos[1] += 0.18 * Math.abs(Math.sin(a * 1.7)); p.face = { eye: 'squeeze', mouth: 'grit' }; }
  return place(p, pos, t > CUE.finalBrawl ? (t - CUE.finalBrawl) * 9 : lerpAngle(PI, 0.4, Math.min(u * 2, 1)));
}

// =====================================================================================
//                                         TIBO
// =====================================================================================
const T_STAND_YAW = -PI / 2 - 0.55;
// a slam of the reset button overlaid on any pose: cover flip at c-0.5, wind-up, slam at c
function withSlam(p, t, c, face, opts = {}) {
  const pre = opts.pre ?? 0.5;
  const k = pulse(t, c - pre - 0.15, c - pre + 0.05, c + 0.55);
  if (k <= 0) return p;
  const cover = sm(t, c - pre, c - pre + 0.15);
  const raise = sm(t, c - pre + 0.12, c - 0.12);
  const slam = sm(t, c - 0.1, c);
  const s = P.buttonPose(raise, slam, cover, face ?? p.face);
  const q = P.mix(p, s, k);
  q.pos = p.pos; q.yaw = p.yaw; q.bob = p.bob;
  for (const b of ['thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'hips']) { if (p.j[b]) q.j[b] = p.j[b]; else delete q.j[b]; }
  return q;
}
// button state for a given time (cover 0..1, press 0..1, glow)
function buttonState(t) {
  let cover = 0, press = 0, glow = 0;
  for (const [c, pre] of [[CUE.reset1, 0.5], [CUE.resetB, 0.5], ...CUE.spam.map((x) => [x, 0.18]), [CUE.reset4, 0.6], [CUE.emptyPress, 0.4]]) {
    cover = Math.max(cover, pulse(t, c - pre, c - pre + 0.15, c + 0.8));
    press = Math.max(press, pulse(t, c - 0.04, c, c + 0.18));
    glow = Math.max(glow, c === CUE.emptyPress ? 0 : pulse(t, c - 0.02, c + 0.02, c + 0.5));
  }
  if (t > CUE.place - 0.7) cover = Math.max(cover, sm(t, CUE.place - 0.7, CUE.place - 0.35));   // he flips the cover open for her
  if (t > CUE.slamBig - 0.02) { press = Math.max(press, pulse(t, CUE.slamBig - 0.02, CUE.slamBig, CUE.boom + 1.5)); glow = Math.max(glow, pulse(t, CUE.slamBig - 0.02, CUE.slamBig, CUE.boom + 2)); }
  if (t > CUE.relight && t < CUE.slamBig) glow = Math.max(glow, 0.5 + 0.3 * Math.sin(t * 8));
  return { cover, press, glow };
}
// where he walks in from, and his path to the set-down spot
const T_IN = [8.8, 0, 3.5];
const TB2 = [2.05, 0, 2.98];               // where he steps back to for the pop
export function tibo(t) {
  P.setWho('T');
  const st = { ring: ringAt(t), button: 'belt', ...buttonState(t) };
  const beats = [
    [0, (t) => place(P.overhead(1, { eye: 'smile', mouth: 'grin' }), [14, 0, 3.6], -PI / 2)],
    // ---- the swagger in, the Temu parcel held up over his head; a grin and a wink to camera for his card ----
    [CUE.tiboIn, (t) => {
      const u = seg(t, CUE.tiboIn, CUE.boxDown - 0.7);
      const pos = lerp3(T_IN, M.tiboBox, u); pos[1] = 0;
      const p = P.strut(u * 5.0, { eye: 'smile', mouth: 'grin', blink: blink(t, 2.7) });
      arms(p, P.overhead(1));
      P.add(p, { chest: [-4, 0, 0], head: [-8, 0, 0] });
      const wk = pulse(t, CUE.nameTibo - 0.1, CUE.nameTibo + 0.2, CUE.nameTibo + 1.4);
      P.add(p, { head: [0, 24 * wk, 6 * wk] });
      if (wk > 0.4) p.face = { eye: 'smile', mouth: 'grin', open: 1.1, blink: pulse(t, CUE.nameTibo + 0.35, CUE.nameTibo + 0.45, CUE.nameTibo + 0.7) };
      return place(p, pos, lerpAngle(-PI / 2, -PI / 2, 1));
    }, 0.01],
    // ---- the set-down (a crouch, the thud), straighten, step aside: TA-DA ----
    [CUE.boxDown - 0.7, (t) => {
      const dn = sm(t, CUE.boxDown - 0.7, CUE.boxDown - 0.05), up = sm(t, CUE.boxDown + 0.1, CUE.boxDown + 0.5);
      let face = { eye: 'determined', mouth: 'grin' };
      let p = P.overhead(1 - dn, face);
      const cr = P.crouch(0.55 * dn * (1 - up), face);
      for (const k of ['hips', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'spine']) p.j[k] = cr.j[k];
      p.bob = cr.bob;
      if (dn > 0.6 && up < 0.4) { P.add(p, P.arm(1, -10, 60, 30), 1); P.add(p, P.arm(-1, -10, 60, 30), 1); }
      // the ta-da: a step toward the camera, both arms flung out at the box, a little shimmy
      const td = sm(t, CUE.taDa - 0.3, CUE.taDa);
      if (td > 0) {
        const q = P.stand({ eye: 'smile', mouth: 'grin', open: 1.2, blush: 0.3 });
        const sh = Math.sin((t - CUE.taDa) * 18) * pulse(t, CUE.taDa, CUE.taDa + 0.1, CUE.tapeGrab - 0.1);
        P.add(q, P.arm(1, 40, 40, 10, [0, 0, 30 + 20 * sh]), 1); P.add(q, P.arm(-1, 40, 40, 10, [0, 0, 30 - 20 * sh]), 1);
        P.add(q, { chest: [-6, 8 * sh, 0], head: [-6, -10, 0] });
        q.curlL = q.curlR = 0.0; q.spreadL = q.spreadR = 1;
        p = P.mix(p, q, td); p.face = q.face;
      }
      return place(p, M.tiboBox.slice(), lerpAngle(-PI / 2, -PI / 2 - 0.6, td));
    }, 0.2],
    // ---- the tape: a lean over the box, a long zip; then rubbing his hands, stepping back ----
    [CUE.tapeGrab - 0.15, (t) => {
      let face = { eye: 'determined', mouth: 'grin', look: [-0.3, -0.7] };
      let p = P.leanIn(0.8, face);
      const zip = seg(t, CUE.tapeRip, CUE.tapeRip + 0.5);
      P.add(p, P.arm(-1, 10, 70 - 20 * zip, 30, [0, 0, 0]), 1);   // right hand drags along the seam
      P.add(p, { chest: [0, -18 * zip, 0] });
      const back = sm(t, CUE.tapeRip + 0.55, CUE.shake);
      if (back > 0) { const q = P.stand({ eye: 'smile', mouth: 'grin', open: 1, look: [-0.4, -0.6] }); clap(q, (t - CUE.shake) * 4, 0.6); p = P.mix(p, q, back); p.face = q.face; }
      const pos = lerp3(M.tiboBox, TB2, back);
      return place(p, pos, lerpAngle(-PI / 2, -PI / 2 - 0.55, back));
    }, 0.2],
    // ---- GONG: a jolt back; then he presents each dot as it lands; the group pose — he strikes one too ----
    [CUE.gong - 0.05, (t) => {
      let face = { eye: 'wide', mouth: 'grin', open: 1 };
      if (t > CUE.dotPops[1]) face = { eye: 'smile', mouth: 'grin', open: 1.1, blush: 0.3 };
      let p = P.stand(face);
      p.squash = 1 + 0.08 * pulse(t, CUE.gong, CUE.gong + 0.06, CUE.gong + 0.35);
      P.add(p, { spine: [-8 * pulse(t, CUE.gong, CUE.gong + 0.1, CUE.gong + 0.6), 0, 0] });
      // a presenting sweep of the right arm on each pop
      let k = 0; for (const c of CUE.dotPops) k = Math.max(k, pulse(t, c, c + 0.12, c + 0.4));
      P.add(p, P.arm(-1, 40 * k, 50 * k, 10 * k, [0, 0, 30 * k]), 1);
      // the group pose: the crane (left knee up, arms up like wings)
      const cr = sm(t, CUE.dotsPose - 0.15, CUE.dotsPose) * (1 - sm(t, CUE.laughAt + 0.1, CUE.laughAt + 0.5));
      if (cr > 0) {
        const q = P.stand({ eye: 'determined', mouth: 'grin', open: 0.6 });
        P.add(q, P.arm(1, 100, 30, 40, [0, 0, -40]), 1); P.add(q, P.arm(-1, 60, 80, 70, [0, 0, 40]), 1);
        P.add(q, P.leg(1, 70, 90, 20), 1);
        q.spreadL = q.spreadR = 1; q.curlL = q.curlR = 0;
        p = P.mix(p, q, cr); if (cr > 0.5) p.face = q.face;
      }
      return place(p, TB2.slice(), -PI / 2 - 0.55);
    }, 0.12],
    // ---- she laughs at the box: his grin freezes (sweat) — then he just folds his arms, unbothered ----
    [CUE.laughAt + 0.1, (t) => {
      let face = { eye: 'open', mouth: 'grin', sweat: 1, look: [-0.8, 0] };
      let p = P.stand(face);
      // unfazed: arms folded, chin up, the smug grin
      const sg = sm(t, CUE.unfazed - 0.15, CUE.unfazed + 0.35);
      if (sg > 0) { const q = P.crossArms({ eye: 'smug', mouth: 'grin', open: 1.1, look: [-0.8, 0] }); p = P.mix(p, q, sg); if (sg > 0.4) p.face = q.face; }
      const wk = seg(t, CUE.laughAt + 0.2, CUE.laughAt + 1.2);
      if (wk > 0 && wk < 1) { const q = P.walk(wk * 2.2, 0.8, face); p = P.mix(q, p, sg); }
      const pos = lerp3(TB2, LAY.standT, smooth(0, 1, wk));
      return place(p, pos, lerpAngle(-PI / 2 - 0.55, T_STAND_YAW, sm(t, CUE.laughAt + 0.2, CUE.laughAt + 1.2)));
    }, 0.25],
    // ---- the costume: arms folded, deadpan; the bump; the face-off; bring it; the brawl; the facepalm ----
    [CUE.costume, (t) => {
      let face = { eye: 'smug', mouth: 'flat', look: [-0.8, -0.3], blink: blink(t, 2.4) };
      if (t > CUE.laughBots) face = { eye: 'open', mouth: 'flat', look: [-0.8, -0.3], blink: blink(t, 2.4) };
      if (t > CUE.bump) face = { eye: 'open', mouth: 'grin', look: [-0.3, -0.7] };
      if (t > CUE.glare) face = { eye: 'determined', mouth: 'grin', look: [-0.3, -0.7] };
      let p = P.crossArms(face);
      const unf = sm(t, CUE.bump, CUE.bump + 0.4);
      if (unf > 0) { const q = P.stand(face); P.add(q, P.arm(-1, 18, -14, 70, [0, 0, 10]), 1); P.add(q, { chest: [-4, 0, 0], head: [12, 8, 3 * Math.sin(t * 1.3)] }); p = P.mix(p, q, unf); p.face = face; }
      // "bring it" while they circle
      const bk = pulse(t, CUE.glare + 0.3, CUE.glare + 0.6, CUE.pounce);
      if (bk > 0) { const q = P.beckon((t - CUE.glare) * 2.5, face); p = P.mix(p, q, bk); }
      // the brawl: fist pumps
      const br = sm(t, CUE.pounce - 0.1, CUE.pounce + 0.2) * (1 - sm(t, CUE.clear, CUE.reveal));
      if (br > 0) {
        let hitK = 0; for (const h of CUE.brawlHits) hitK = Math.max(hitK, pulse(t, h - 0.03, h + 0.04, h + 0.25));
        const f2 = hitK > 0.4 ? { eye: 'squeeze', mouth: 'grit' } : { eye: 'determined', mouth: 'grin', open: 1.1 };
        const q = P.fistPump(-1, 0.6 + 0.4 * Math.abs(Math.sin((t - CUE.pounce) * 7 + 1)), f2);
        q.bob = 0.04 * Math.abs(Math.sin((t - CUE.pounce) * 7 + 1));
        p = P.mix(p, q, br); p.face = br > 0.5 ? f2 : p.face;
      }
      // peering into the clearing dust; the facepalm
      const pe = sm(t, CUE.clear, CUE.reveal) * (1 - sm(t, CUE.facepalm - 0.2, CUE.facepalm));
      if (pe > 0) { const q = P.leanIn(0.8, { eye: 'open', mouth: 'grin', look: [-0.3, -0.7] }); p = P.mix(p, q, pe); }
      const fp = sm(t, CUE.facepalm - 0.2, CUE.facepalm + 0.15) * (1 - sm(t, CUE.reinflate - 0.1, CUE.reinflate + 0.3));
      if (fp > 0) { const q = P.facepalm(1, { eye: 'closed', mouth: 'grit' }); p = P.mix(p, q, fp); p.face = fp > 0.5 ? q.face : p.face; }
      // Alfred pops back up: a relieved grin
      if (t > CUE.reinflate + 0.2) p.face = { eye: 'smile', mouth: 'grin', blink: blink(t, 2.7) };
      return place(p, LAY.standT.slice(), T_STAND_YAW);
    }, 0.3],
    // look up at the Spark, turn, crouch (the button comes off his belt into his hand)
    [CUE.lookUp, (t) => {
      const gl = pulse(t, CUE.molGlance - 0.05, CUE.molGlance + 0.2, CUE.crouch - 0.05);   // v5: a glance down at OpenClaw (on his right)
      const p = P.stand(gl > 0.5 ? { eye: 'open', mouth: 'flat', look: [-0.7, -0.8] } : { eye: 'determined', mouth: 'grin', look: [0, 0.7] });
      if (t > CUE.glint + 0.6) carryL(p);
      P.add(p, { neck: [-12 + 22 * gl, -16 * gl, 0], head: [-18 + 30 * gl, -26 * gl, 0] });
      const yaw = lerpAngle(T_STAND_YAW, -0.05, sm(t, CUE.lookUp + 0.6, CUE.crouch - 0.1));
      return place(p, LAY.standT.slice(), yaw);
    }, 0.4],
    [CUE.crouch, (t) => {
      const p = P.crouch(sm(t, CUE.crouch, CUE.crouch + 0.4), { eye: 'determined', mouth: 'grin' });
      carryL(p);
      return place(p, LAY.standT.slice(), -0.05);
    }, 0.3],
    [CUE.go, (t) => raceT(t, st), 0.12],
  ];
  const pose = sequence(beats, t);
  if (t >= CUE.glint + 0.6) st.button = 'handL';
  if (t >= CUE.leap && t < CUE.coverFlip3 - 0.7) st.button = 'belt';   // clipped to his belt for the tug
  if (t >= CUE.slump + 0.3) st.button = 'handsBoth';
  if (t >= CUE.charge + 0.6) st.button = 'altar';
  if (t >= CUE.sunset + 1) st.button = 'handL';
  return { pose, st };
}

function raceT(t, st) {
  // GO: two strides — and the skid: his dots haven't moved; he turns back, claps at them; nothing
  if (t < CUE.zoom + 0.1) {
    const z = zT(t);
    const k = sm(t, CUE.go, CUE.go + 0.3);
    const pos = routePos(z, lerp(LAY.standT[0] - pathX(z), SIDE_T, k));
    let p = P.run(z / STRIDE + 0.5, (0.6 + 0.4 * k) * (1 - sm(t, CUE.tiboBack - 0.3, CUE.tiboBack)), { eye: 'determined', mouth: 'grin' });
    carryL(p);
    const bk = sm(t, CUE.tiboBack - 0.25, CUE.tiboBack + 0.3);
    if (bk > 0) {
      let face = { eye: 'wide', mouth: 'grin', look: [0, -0.6] };
      if (t > CUE.clap) face = { eye: 'smile', mouth: 'grin', open: 1.1, sweat: 1, look: [0, -0.7] };
      if (t > CUE.clap + 0.9) face = { eye: 'open', mouth: 'flat', sweat: 1, look: [0, -0.7] };
      let q = P.stand(face);
      carryL(q);
      const cl = pulse(t, CUE.clap - 0.1, CUE.clap + 0.05, CUE.clap + 0.85);
      if (cl > 0) { const c2 = P.stand(face); clap(c2, (t - CUE.clap) * 4.5, 1); q = P.mix(q, c2, cl); }
      q = withSlam(q, t, CUE.reset1, face.eye === 'open' ? { eye: 'determined', mouth: 'grit' } : face);
      p = P.mix(p, q, bk);
      p.face = q.face;
      // the skid: leaning back
      P.add(p, { spine: [-14 * pulse(t, CUE.tiboBack - 0.25, CUE.tiboBack - 0.05, CUE.tiboBack + 0.3), 0, 0] });
    }
    const turn = sm(t, CUE.tiboBack - 0.1, CUE.tiboBack + 0.35) * (1 - sm(t, CUE.reset1 + 0.1, CUE.zoom + 0.1));
    return place(p, pos, routeYaw(z) * k - 0.05 * (1 - k) + PI * turn);
  }
  // "Day 1: 50% faster": after his rocketing dots, a blur of legs; a cheeky salute as he blows past her;
  // onto the bridge — the dots sputter and drop in front of him; he skids to a stop behind the heap
  const STOP = [M.tiboTrip[0], deckAt(M.tiboTrip[2]), M.tiboTrip[2]];
  // v5b: the broadside camera is on the −X side: at the skid he faces the heap (+Z), a touch toward us; for the
  // deadpan he turns square to the lens (−X); for the glare and the reset he turns back toward her (+Z)
  const STOP_YAW = -0.3;
  const stopYaw = (t) => lerpAngle(lerpAngle(STOP_YAW, -1.5, sm(t, CUE.beside - 0.2, CUE.chomp - 0.25)), -0.35, sm(t, CUE.byeBye - 0.2, CUE.byeBye + 0.3));
  if (t < CUE.skid) {
    const z = zT(t);
    const pos = routePos(z, lerp(SIDE_T, M.tiboTrip[0], smooth(43.0, 46.0, z)));
    if (z > 41.8) pos[1] = deckAt(z);
    const slowK = sm(t, CUE.dotsLow, CUE.skid);
    let face = { eye: 'happy', mouth: 'grin', open: 1.2 };
    if (t > CUE.dotsLow) face = { eye: 'wide', mouth: 'grin', look: [0, -0.5] };
    if (t > CUE.dotsEmpty - 0.1) face = { eye: 'wide', mouth: 'o', open: 0.7, look: [0, -0.6] };
    const p = P.run(z / STRIDE + 0.5, 1.2 - 0.6 * slowK, face);
    carryL(p);
    const sa = pulse(t, CUE.passL, CUE.passL + 0.2, CUE.passL + 0.8);
    P.add(p, { upper_armR: [-140 * sa, 0, -10 * sa], forearmR: [-80 * sa, 0, 0], head: [0, 40 * sa, 0] });
    P.add(p, { spine: [10 * (1 - slowK) - 12 * sm(t, CUE.dotsEmpty, CUE.skid), 0, 0] });
    return place(p, pos, routeYaw(z) * (1 - sm(t, CUE.dotsEmpty, CUE.skid)) + STOP_YAW * sm(t, CUE.dotsEmpty, CUE.skid));
  }
  // stopped dead behind the heap: arms windmilling; a toe-poke (a snore); hand on hip, waiting; she arrives,
  // he glances at her — then stares flatly into the camera while she eats her potato in his face; she waves
  // bye-bye: a glare; he slams the reset
  if (t < CUE.scoop) {
    let face = { eye: 'wide', mouth: 'o', open: 0.6, look: [0, -0.6] };
    if (t > CUE.skid + 0.45) face = { eye: 'open', mouth: 'flat', look: [0, -0.7], sweat: 1 };
    if (t > CUE.beside - 0.3) face = { eye: 'open', mouth: 'flat', look: [0.8, 0] };
    if (t > CUE.chomp - 0.2) face = { eye: 'open', mouth: 'flat', look: [0, 0.3] };
    if (t > CUE.chew + 0.4) face = { eye: 'smug', mouth: 'flat', look: [0, 0.3], sweat: 1 };
    if (t > CUE.byeBye) face = { eye: 'angry', mouth: 'grit', brow: -1, look: [0.7, 0] };
    let p = P.stand(face);
    carryL(p);
    const sk = pulse(t, CUE.skid - 0.15, CUE.skid + 0.05, CUE.skid + 0.55);
    P.add(p, { spine: [-16 * sk, 0, 0], head: [-8 * sk, 0, 0] });
    P.add(p, { upper_armR: [-30 * sk * (1 + Math.sin(t * 30)), 0, -60 * sk], forearmR: [-30 * sk, 0, 0] });
    const pk = pulse(t, CUE.poke, CUE.poke + 0.15, CUE.poke + 0.5);
    P.add(p, P.leg(-1, 38 * pk, 10 * pk, -20 * pk), 1);
    P.add(p, { spine: [6 * pk, 0, 0], head: [14 * pk, 0, 0] });
    const hip = sm(t, CUE.poke + 0.55, CUE.poke + 0.9) * (1 - sm(t, CUE.resetB - 0.75, CUE.resetB - 0.45));
    P.add(p, P.arm(-1, 34 * hip, -18 * hip, 100 * hip, [0, 0, 20 * hip]), 1);
    // a glance at her as she comes up (on his right now, −Z) — then the glare follows her over the heap (he has turned)
    const her = pulse(t, CUE.beside - 0.4, CUE.beside, CUE.chomp - 0.3);
    P.add(p, { neck: [0, -22 * her, 0], head: [0, -28 * her, 0] });
    // the deadpan: chin up a touch, into the lens (it is above him)
    const dp = sm(t, CUE.chomp - 0.3, CUE.chomp) * (1 - sm(t, CUE.byeBye - 0.2, CUE.byeBye + 0.1));
    P.add(p, { head: [-7 * dp, 0, 0], neck: [-3 * dp, 0, 0] });
    p = withSlam(p, t, CUE.resetB, { eye: 'determined', mouth: 'grit', brow: -1 });
    return place(p, STOP, stopYaw(t));
  }
  // scooped up by his glowing dots: riding them like a wave, off across the bridge, up the cliff stair
  if (t < CUE.toriiT) {
    const r = tiboRide(t);
    const up = sm(t, CUE.scoop, CUE.scoop + 0.3);
    let face = { eye: 'happy', mouth: 'grin', open: 1.3, blush: 0.3 };
    if (t > CUE.stairsT + 3) face = { eye: 'smile', mouth: 'grin', open: 0.8 };
    if (t > CUE.toriiT - 1.0) face = { eye: 'open', mouth: 'grin', sweat: 0.6 };
    let p = P.crouch(0.35, face);
    carryL(p);
    P.add(p, P.arm(-1, 70, 20, 10, [0, 0, 20]), 1);                 // right arm out for balance
    P.add(p, { spine: [-6 + 4 * Math.sin(t * 7), 0, 6 * Math.sin(t * 5)], head: [-6, 0, 0] });
    // a wave back at her once they are past
    const wv = pulse(t, CUE.passL2, CUE.passL2 + 0.2, CUE.laurenRun + 0.5);
    P.add(p, { upper_armR: [-60 * wv, 0, -60 * wv], forearmR: [-70 * wv, 0, 0], handR: [0, 0, 30 * Math.sin(t * 14) * wv], head: [0, 150 * wv, 0] });
    const rideH = 0.34 * up * (1 - sm(t, CUE.toriiT - 0.4, CUE.toriiT));
    const standP = P.stand({ eye: 'wide', mouth: 'o', open: 0.6 }); carryL(standP);
    const q = up < 1 ? P.mix(standP, p, up) : p;
    if (up < 0.5) q.face = standP.face;
    const pos = up < 1 ? lerp3(STOP, [r.pos[0], r.pos[1] + rideH, r.pos[2]], up) : [r.pos[0], r.pos[1] + rideH, r.pos[2]];
    return place(q, pos, up < 1 ? lerpAngle(-0.45, r.yaw, up) : r.yaw);
  }
  // the torii: set down, his dots spent — he trudges up the stairs; she SLEEPS past him on her bots;
  // he slams the button again and again, each slam a burst
  if (t < CUE.leap) {
    const z = zToriiT(t);
    const pos = routePos(z, SIDE_T * 1.1);
    let face = { eye: 'determined', mouth: 'grit', sweat: 0.7 };
    if (t > CUE.passTibo - 0.4 && t < CUE.spam[0] - 0.3) face = { eye: 'shock', mouth: 'o', open: 0.8, look: [-1, 0] };
    if (t > CUE.spam[0] - 0.3 && t < CUE.spam[5] + 0.4) face = { eye: 'determined', mouth: 'grit', sweat: 1 };
    const burst = t > CUE.spam[0] - 0.2 && t < CUE.summit;
    let p = P.run(z / STRIDE + 0.5, burst ? 1.1 : 0.7, face);
    carryL(p);
    if (!burst) P.add(p, { spine: [12, 0, 0], head: [-8, 0, 0] });   // bent over, puffing
    for (const c of CUE.spam) p = withSlam(p, t, c, face, { pre: 0.18 });
    return place(p, pos, routeYaw(z));
  }
  return finaleT(t, st);
}

function finaleT(t, st) {
  if (t < CUE.grab) {
    const u = seg(t, CUE.leap, CUE.grab);
    const pos = arc([SIDE_T * 1.1, ALT[1], TOP_Z], TUG_R, 0.5, u);
    const p = P.fly(0.5, { eye: 'determined', mouth: 'shout', open: 0.7 });
    carryL(p);
    return place(p, pos, lerpAngle(0, -PI / 2, u));
  }
  if (t < CUE.tear) {
    const tugK = 1 - sm(t, CUE.lift - 0.05, CUE.lift + 0.35);
    const hv = -Math.sin((t - CUE.grab) * PI * 1.0) * tugK;
    const p = P.tug(hv, -1, sunFace(t, -1));
    if (tugK > 0.5) P.add(p, { chest: [Math.sin(t * 57) * 1.2, 0, 0] });
    const relax = sm(t, CUE.lift + 0.35, CUE.standFrom + 0.9) * (1 - 0.6 * sm(t, CUE.standFrom, CUE.standTo));
    if (relax > 0) { const h = P.hold(0.5, p.face); P.add(h, { chest: [0, -14, 0], spine: [-4, -6, 0] }); const q = P.mix(p, h, relax); q.face = p.face; Object.assign(p, q); }
    const L = sunLook(t);
    P.add(p, { neck: [-8 * L.up, -30 * L.turn + 30 * L.each, 0], head: [-14 * L.up, -34 * L.turn + 40 * L.each, -4 * L.each], chest: [0, -10 * L.turn, 0], spine: [-6 * sm(t, CUE.standFrom, CUE.standTo + 1), 0, 0] });
    p.squash = 1 - 0.07 * pulse(t, CUE.lift + 0.05, CUE.lift + 0.1, CUE.lift + 0.35) - 0.08 * pulse(t, CUE.braam, CUE.braam + 0.05, CUE.braam + 0.35) - 0.06 * pulse(t, CUE.aww, CUE.aww + 0.08, CUE.aww + 0.35);
    fearShake(p, t, 1.7);
    const wv = pulse(t, CUE.windWave, CUE.windWave + 0.3, CUE.windWave + 2);
    P.add(p, { spine: [10 * wv, 0, 0], head: [10 * wv, 0, 0] });
    return place(p, [TUG_R[0] - 0.06 * hv + 0.04 * sm(t, CUE.standFrom, CUE.standTo), TUG_R[1], TUG_R[2]], -PI / 2);
  }
  const KNEEL = [RIGHT[0] - 0.2, ALT[1], ALT[2] - 0.75];
  // torn away: down on his bottom; the drain; up on his knees; up on his feet for the last reset; slumped
  if (t < CUE.tiboLook - 0.2) {
    const sitPos = [RIGHT[0] + 0.5, ALT[1], ALT[2] - 0.2];
    const fall = sm(t, CUE.tear + 0.2, CUE.tear + 0.5);
    let p = P.sitGround({ eye: 'shock', mouth: 'o', open: 0.7, look: [-0.3, 1] });
    P.add(p, { head: [-25, -20, 0] });
    if (t < CUE.tear + 0.35) p = P.mix(P.fly(0.4, p.face), p, fall);
    if (t > CUE.drain) p.face = { eye: 'worried', mouth: 'flat', look: [-0.5, 0.8] };
    carryL(p);
    const kn = sm(t, CUE.knees, CUE.knees + 0.6);
    if (kn > 0) { const k = P.kneel(0.3, { eye: 'determined', mouth: 'flat', look: [0, 0.6] }); carryL(k); p = P.mix(p, k, kn); }
    // up for the last reset
    const upK = sm(t, CUE.coverFlip3 - 0.6, CUE.coverFlip3 - 0.1) * (1 - sm(t, CUE.slump, CUE.slump + 0.5));
    let pos = lerp3(TUG_R, sitPos, fall);
    pos = lerp3(pos, KNEEL, sm(t, CUE.knees, CUE.knees + 0.8));
    if (upK > 0) {
      let face = { eye: 'determined', mouth: 'grit', look: [0, 0.5] };
      if (t > CUE.swallow) face = { eye: 'shock', mouth: 'o', open: 0.6, look: [0, 1] };
      if (t > CUE.emptyPress - 0.6) face = { eye: 'determined', mouth: 'grit' };
      if (t > CUE.emptyPress + 0.05) face = { eye: 'shock', mouth: 'flat', look: [0, -1] };
      let s = P.stand(face);
      carryL(s);
      s = withSlam(s, t, CUE.reset4, face, { pre: 0.6 });
      s = withSlam(s, t, CUE.emptyPress, face, { pre: 0.4 });
      const look = sm(t, CUE.emptyPress + 0.15, CUE.emptyPress + 0.5);
      P.add(s, P.arm(1, 0, 40 * look, 30 * look), 1);
      P.add(s, { head: [26 * look, 10 * look, 0] });
      p = P.mix(p, s, upK);
    }
    // slumped on his knees, the dead button in both hands in his lap, head down
    if (t > CUE.slump) { const k = P.kneel(0.8, { eye: 'closed', mouth: 'flat' }); arms(k, P.hold(0.0)); p = P.mix(p, k, sm(t, CUE.slump, CUE.slump + 0.5)); }
    return place(p, pos, lerpAngle(-PI / 2, -PI / 2 - 1.05, sm(t, CUE.knees, CUE.knees + 0.8)));
  }
  // the gift: he lifts his head — her potato, held out to him — she sets it on his button; the lights
  // relight; he looks at her; the nod; the grin
  if (t < CUE.charge) {
    let face = { eye: 'closed', mouth: 'flat' };
    if (t > CUE.tiboLook) face = { eye: 'wide', mouth: 'flat', look: [-0.8, -0.3] };
    if (t > CUE.place - 0.2) face = { eye: 'wide', mouth: 'o', open: 0.3, look: [0, -0.9] };
    if (t > CUE.warmth) face = { eye: 'wide', mouth: 'grin', open: 0.6, look: [0, -0.8] };
    if (t > CUE.lookAt) face = { eye: 'open', mouth: 'flat', look: [-1, 0] };
    if (t > CUE.nod + 0.2) face = { eye: 'determined', mouth: 'grin', look: [-1, 0] };
    const lift = sm(t, CUE.tiboLook - 0.2, CUE.tiboLook + 0.5);
    const p = P.kneel(lerp(0.8, 0.2, lift), face);
    arms(p, P.hold(lerp(0.0, 0.12, lift)));
    P.add(p, { head: [10 * (1 - lift) + 14 * pulse(t, CUE.warmth, CUE.warmth + 0.3, CUE.lookAt), -24 * sm(t, CUE.lookAt, CUE.lookAt + 0.3), 0] });
    const nd = pulse(t, CUE.nod + 0.25, CUE.nod + 0.37, CUE.nod + 0.65);
    P.add(p, { head: [18 * nd, 0, 0] });
    return place(p, KNEEL, -PI / 2 - 1.05);
  }
  // the defeat: he sets it on the altar; both hands on the potato; up; the freeze; the SLAM
  const atR = DEF_R;
  if (t < CUE.floatDown) {
    const rise = sm(t, CUE.charge, CUE.charge + 0.6);
    const w = wt(t);
    const up = sm(w, CUE.charge + 1.2, CUE.charge + 2.0);
    const sl = t >= CUE.slamBig ? 1 : 0;
    let face = { eye: 'determined', mouth: 'grit', brow: -1, glow: 1 };
    if (t > CUE.boom) face = { eye: 'wide', mouth: 'o', open: 0.6, look: [-0.3, 1] };
    if (t > CUE.bloom) face = { eye: 'happy', mouth: 'grin', open: 1.1, blush: 0.6, look: [-0.2, 0.8] };
    const p = P.hold(0.5, face);
    P.add(p, P.arm(1, 10 * up * (1 - sl), 40 + 110 * up * (1 - sl) + 30 * sl, 30 + 40 * sl), 1);   // left hand up … down
    p.curlL = 0.3;
    P.add(p, { spine: [8 * sl, 0, 0], head: [-14 * up * (1 - sl) - 18 * sm(t, CUE.boom, CUE.boom + 2), 0, 0] });
    const kp = P.kneel(0.2, face);
    const pos = lerp3(KNEEL, atR, rise);
    const q = rise < 1 ? P.mix(kp, p, rise) : p;
    const sh = pulse(t, CUE.bloom, CUE.bloom + 0.3, CUE.bloom + 1.6);
    if (sh > 0) { const s = P.stand(face); P.add(s, P.arm(1, 30, 80, 120), 1); P.add(s, P.arm(-1, 30, 80, 120), 1); return place(P.mix(q, s, sh * 0.8), pos, -PI / 2); }
    return place(q, pos, lerpAngle(-PI / 2 - 1.05, -PI / 2, rise));
  }
  if (t < CUE.sunset + 0.5) {
    const c = sm(t, CUE.catch - 0.6, CUE.catch);
    let face = { eye: 'wide', mouth: 'grin', open: 0.6, look: [-0.3, 0.7] };
    if (t > CUE.catch + 0.5) face = { eye: 'smile', mouth: 'grin', blush: 0.5, look: [-1, 0] };
    const p = P.hold(0.4 + 0.6 * c, face);
    P.add(p, { head: [-10 * (1 - c), -30 * sm(t, CUE.catch + 0.5, CUE.catch + 1.2), 0] });
    return place(p, atR, -PI / 2);
  }
  const seat = [ALT[0] + 0.46, ALT[1], ALT[2] - 0.62];
  if (t < CUE.lunge) {
    const sitK = sm(t, CUE.sit - 0.9, CUE.sit);
    let face = { eye: 'smile', mouth: 'grin', blush: 0.4 };
    if (t > CUE.bite) face = { eye: 'happy', mouth: (t - CUE.bite) % 0.7 < 0.35 ? 'chew' : 'grin', open: 0.5, blush: 0.9 };
    if (t > CUE.lightOn - 0.2) face = { eye: 'wide', mouth: 'grin', look: [0, -0.6] };
    // v5c: he holds the button up to her, smug (tomorrow's reset); Clawd — his grin freezes; her bots blaze — he
    // sweats and checks his one little light; at the glance he puts the bravado back on
    if (t > CUE.lightOn + 0.6) face = { eye: 'smug', mouth: 'grin', look: [1, 0] };
    if (t > CUE.clawdHi - 0.2) face = { eye: 'open', mouth: 'flat', look: [0.6, -0.7] };
    if (t > CUE.clawdCharge) face = { eye: 'wide', mouth: 'o', open: 0.6, look: [0.2, 0.3] };
    if (t > CUE.powered + 0.3) face = { eye: 'worried', mouth: 'wobble', look: [0, -0.7], sweat: 1 };
    if (t > CUE.glance) face = { eye: 'smug', mouth: 'grin', look: [1, 0] };
    const p = P.sitGround(face, 6);
    arms(p, P.hold(0.9, face));
    const bite = pulse(t, CUE.bite - 0.1, CUE.bite + 0.15, CUE.bite + 1.8);
    P.add(p, { head: [10 * bite, 0, -6] });
    const bd = pulse(t, CUE.lightOn - 0.3, CUE.lightOn, CUE.clawdHi + 0.3) + 0.6 * pulse(t, CUE.powered + 0.3, CUE.powered + 0.6, CUE.glance - 0.1);
    P.add(p, P.arm(1, 0, 30 * bd, 40 * bd), 1);
    const show = pulse(t, CUE.lightOn + 0.4, CUE.lightOn + 0.8, CUE.clawdHi - 0.2);
    P.add(p, { head: [16 * bd * (1 - show), 20 * bd * (1 - show) + 32 * show, 0] });
    const atC = pulse(t, CUE.clawdHi - 0.3, CUE.clawdHi, CUE.powered);
    P.add(p, { head: [14 * atC, 22 * atC, 0] });
    P.add(p, { chest: [-5 * pulse(t, CUE.powered, CUE.powered + 0.15, CUE.powered + 0.8), 0, 0] });
    if (t > CUE.glance) P.add(p, { head: [0, 35, 0] });
    const walkU = seg(t, CUE.sunset + 0.5, CUE.sit - 0.9);
    const pos = lerp3(atR, seat, smooth(0, 1, walkU));
    const w = walkU < 1 ? P.walk(walkU * 1.5 + 0.5, 0.8, face) : P.stand(face);
    return place(P.mix(w, p, sitK), pos, lerpAngle(-PI / 2, PI, sm(t, CUE.sunset + 0.6, CUE.sit - 0.6)));
  }
  const u = seg(t, CUE.lunge, CUE.finalBrawl);
  const p = P.fly(1, { eye: 'determined', mouth: 'grin' });
  const pos = arc(seat, FINAL_C, 0.45, Math.min(u, 1));
  if (t > CUE.finalBrawl) { const a = (t - CUE.finalBrawl) * 6.1 + 2; pos[0] -= 0.28 * Math.sin(a); pos[2] -= 0.2 * Math.cos(a * 1.2); pos[1] += 0.18 * Math.abs(Math.sin(a * 1.5)); p.face = { eye: 'squeeze', mouth: 'grit' }; }
  return place(p, pos, t > CUE.finalBrawl ? -(t - CUE.finalBrawl) * 8 : lerpAngle(PI, -0.4, Math.min(u * 2, 1)));
}

// handy for the camera: approximate head positions
export function headOf(pose, h) { return [pose.pos[0], pose.pos[1] + h * 0.8 + (pose.bob ?? 0), pose.pos[2]]; }
