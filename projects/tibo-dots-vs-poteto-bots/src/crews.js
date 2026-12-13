// The crews (v3): Lauren's Grok bots (limbless flat-colour shapes with cut-out capsule eyes; her named
// team bots poteto, dr eggbot and sandcastle among them) and Tibo's dots (limbless plush), choreographed
// for the whole film as pure functions of time. They move by hopping (squash/stretch) and carry their
// expression in their eyes. Usage gauges drain as they work; a reset ripple refills a member the
// moment its ring reaches it. Nobody summons anybody: the bots are with Lauren from the first shot, the
// dots arrive vacuum-packed in Tibo's Temu box.
import * as THREE from 'three';
import { CUE, wt, DUR } from './timeline.js';
import { L as LAY, M } from './layout.js';
import { bridgeDeckY } from './arch.js';
import { lauren, tibo, FINAL_C, zT, tiboRide, TORII_Z } from './leads.js';
import { pathX } from './terrain.js';
import { CS, stairY } from './cliffstair.js';
import { K, seg, sm, pulse, arc, spring, yawTo, lerpAngle, lerp3, routeYaw, groundY } from './motion.js';
import { clamp, lerp, smooth, hash, TAU } from './kit.js';

const PI = Math.PI;
const deckAt = (z) => bridgeDeckY(z) ?? LAY.gorge.deckY;
const ALT = LAY.altar.pos;
// Lauren's bots: [crew name, label]; index 0 is poteto (her own bot), the lead in every gag
export const BOTS = ['bot:poteto', 'bot:eggbot', 'bot:sandcastle', 'bot:cloud:green', 'bot:wedge:teal', 'bot:blob:blue', 'bot:gem:magenta', 'bot:squircle:violet'];
export const DOTS = ['felipe', 'alfred', 'todd', 'jojo', 'iggy', 'dottie', 'dottie', 'dottie'];
const NB = BOTS.length, ND = DOTS.length;
const ALFRED = 1, POTETO = 0;

export function crewGround(x, z) {
  if (z > 41.7 && z < 54.3 && Math.abs(x) < 1.6) return deckAt(z);
  if (z > CS.z - CS.w / 2 - 0.05 && z < CS.z + CS.w / 2 + 0.05 && x < CS.x0 - 0.05 && x > CS.xTop - 0.3) { const y = stairY(Math.max(x, CS.xTop)); if (y != null) return y; }
  return groundY(x, z);
}
const gp = (x, z) => [x, crewGround(x, z), z];
// leads' positions at any time (memoised)
const memo = new Map();
function lead(who, t) {
  const k = who + Math.round(t * 120);
  let v = memo.get(k);
  if (!v) { const r = who === 'L' ? lauren(t) : tibo(t); v = { pos: r.pose.pos, yaw: r.pose.yaw }; memo.set(k, v); if (memo.size > 8000) memo.clear(); }
  return v;
}
// ripple arrival: when does a ring from (time c, at point h, max radius R, speed k) reach p?
function ringArrive(c, h, p, maxR, k = 3.2) {
  const d = Math.hypot(p[0] - h[0], p[1] - h[1], p[2] - h[2]);
  if (d >= maxR * 0.98) return Infinity;
  return c - Math.log(1 - d / maxR) / k;
}
// the reset ripples: [time, source point, maxR, who it reaches]
const RIPPLES = () => [
  [CUE.reset1, lead('T', CUE.reset1).pos, 9, 'dots'],
  [CUE.resetB, lead('T', CUE.resetB).pos, 6, 'dots'],
  ...CUE.spam.map((c) => [c, lead('T', c).pos, 4, 'dots']),
];
// a hop between two points with squash at take-off and landing (u 0..1); returns { pos, squash, stretch }
function hop(a, b, h, u) {
  const pos = arc(a, b, h, clamp(u));
  const stretch = u > 0.05 && u < 0.9 ? 0.18 * Math.sin(PI * clamp((u - 0.05) / 0.85)) : 0;
  const squash = u < 0.08 ? 1 - 2.5 * (0.08 - u) : u > 0.92 ? 1 - 2.0 * (u - 0.92) : 1;
  return { pos, squash, stretch };
}
// several small hops from a to b (n hops over u 0..1)
function hops(a, b, h, u, n) {
  const k = Math.min(n - 1, Math.floor(clamp(u) * n * 0.9999)), uu = clamp(u) * n - k;
  return hop(lerp3(a, b, k / n), lerp3(a, b, (k + 1) / n), h, uu);
}
// bouncing locomotion along a path: a hop every `per` seconds of height h
function bounce(t, per = 0.32, h = 0.07, ph = 0) {
  const x = ((t / per + ph) % 1 + 1) % 1;
  return { lift: h * 4 * x * (1 - x), squash: x < 0.12 ? 0.82 + 1.5 * x : 1, stretch: 0.12 * Math.sin(PI * x) };
}
const blinkAt = (t, i) => (((t + i * 0.77) % 3.3) < 0.12 ? 1 : 0);

// ---------------- gauges ----------------
const BOT_G = [[0, 1], [CUE.go, 1], [CUE.bridgeL, 0.82], [CUE.chomp + 0.15, 0.82], [CUE.chomp + 0.9, 1.15], [CUE.stepOver + 1.6, 1.0], [CUE.toriiL, 0.8], [CUE.summit, 0.72], [CUE.drain, 0.72], [CUE.drain + 1.2, 0.0], [DUR, 0.0]];
const DOT_G = [[0, 1], [CUE.go, 1], [CUE.zoom, 1.2], [CUE.dotsLow, 0.22], [CUE.dotsEmpty, 0.0], [CUE.dotsWake, 0.0], [CUE.dotsWake + 0.15, 1.0], [CUE.toriiT - 1.2, 0.35], [CUE.toriiT + 0.3, 0.04], [CUE.spam[0] - 0.2, 0.06], [CUE.summit + 0.5, 0.45], [CUE.drain, 0.45], [CUE.drain + 1.2, 0.0], [DUR, 0.0]];

// the Temu parcel: carried in over his head, set down, opened (film.js poses the box itself)
const BOX = M.box.pos, BOX_TOP = [BOX[0], 0.5, BOX[2]];
export function boxPose(t) {
  if (t >= CUE.boxDown) return { pos: BOX.slice(), yaw: M.box.yaw, vis: true };
  const T = lead('T', t);
  const head = [T.pos[0], T.pos[1] + 1.32, T.pos[2]];
  const u = sm(t, CUE.boxDown - 0.7, CUE.boxDown - 0.02);
  const p = lerp3(head, BOX, u * u);
  return { pos: p, yaw: lerpAngle(-PI / 2 + PI, M.box.yaw, sm(t, CUE.boxDown - 0.9, CUE.boxDown)), vis: t >= CUE.tiboIn - 0.1 };
}

export function buildCrews(scene, crew) {
  const root = new THREE.Group(); root.name = 'crews';
  scene.add(root);
  const bots = BOTS.map((n, i) => { const b = crew.makeCrew(n, i + 1); root.add(b.root); return b; });
  const dots = DOTS.map((n, j) => { const d = crew.makeCrew(n, j + 11); root.add(d.root); return d; });

  // refills per member from every ripple (computed lazily from the member's position at arrival)
  function refills(who, i, posAt) {
    const out = [];
    for (const [c, h, R, kind] of RIPPLES()) {
      if (kind === 'dots' && who === 'bot') continue;
      let ta = c + 0.2;
      for (let k = 0; k < 3; k++) { const a = ringArrive(c, h, posAt(ta), R); if (!Number.isFinite(a)) { ta = Infinity; break; } ta = a; }
      if (Number.isFinite(ta)) out.push(ta);
    }
    return out;
  }
  function gaugeOf(keys, fills, t) {
    let last = -1;
    for (const r of fills) if (r <= t) last = Math.max(last, r);
    const base = K(keys, t, 'lin');
    if (last < 0) return base;
    const boost = Math.exp(-(t - last) * 0.1);
    return clamp(Math.max(base, lerp(base, 1, boost)), 0, 1.25);
  }
  // the big shockwave and the swallowed reset (summit only)
  function finale(S, t, i) {
    const d = Math.hypot(S.pos[0] - ALT[0], S.pos[2] - ALT[2]);
    const fl = pulse(t, CUE.reset4 + 0.1 + d * 0.05, CUE.reset4 + 0.25 + d * 0.05, CUE.swallow + 0.25);
    if (fl > 0) { S.gauge = 0.4 * fl; S.grey = 1 - fl; S.glow = 0.5 * fl; }
    const arrive = CUE.slamBig + 0.1 + d * 0.06;
    const w = wt(t), wa = wt(arrive);
    if (t >= arrive) { const k = clamp((w - wa) / 0.3); S.gauge = lerp(S.gauge, 1.2, k); S.grey = S.grey * (1 - k); S.glow = Math.max(S.glow, k * (1 - sm(t, CUE.bloom + 2, CUE.bloom + 4))); S.zzz = 0; }
    return S;
  }

  // ---------------- per-member state ----------------
  const blank = (t) => ({ pos: [0, -50, 0], yaw: 0, pitch: 0, roll: 0, squash: 1, stretch: 0, lift: 0, lean: 0, turn: 0, look: [0, 0], eye: 'normal', blink: 0, grey: 0, glow: 0, gauge: 1, gaugeVis: 0, sweat: 0, zzz: 0, aura: 0, shake: 0, disguise: 0, t, vis: true });
  const follow = (who, t, lag, lateral, back = 0) => {
    const p = lead(who, t - lag);
    const yaw = p.yaw;
    const x = p.pos[0] + Math.cos(yaw) * lateral - Math.sin(yaw) * back, z = p.pos[2] - Math.sin(yaw) * lateral - Math.cos(yaw) * back;
    return { pos: gp(x, z), yaw };
  };
  const tumble = (S, c, t, ph, r = 0.22) => {
    S.pos = [c[0] + r * Math.sin(t * 7.1 + ph), c[1], c[2] + r * 0.8 * Math.cos(t * 5.3 + ph * 1.7)];
    S.lift = 0.08 + 0.22 * Math.abs(Math.sin(t * 8.3 + ph));
    S.yaw = t * 13 + ph; S.roll = 0.7 * Math.sin(t * 9 + ph); S.pitch = 0.5 * Math.sin(t * 6.7 + ph * 2);
    S.squash = 0.85 + 0.25 * Math.sin(t * 11 + ph); S.free = true;
    return S;
  };

  // ============================ ACT 1 ============================
  const ROCK = LAY.sitRock.pos;
  const fwd = [Math.sin(PI - 0.42), Math.cos(PI - 0.42)];
  // basking round her rock: an arc in front of it (poteto at its own spot at the foot of the rock)
  const spot0 = (i) => {
    if (i === POTETO) return M.potatoBotHome.slice();
    const a = Math.atan2(fwd[0], fwd[1]) + (i - 4) * 0.3, r = 0.98 + 0.14 * (i % 2);
    return [ROCK[0] + Math.sin(a) * r, 0, ROCK[2] + Math.cos(a) * r];
  };
  // the standoff marks: her bots stand guard in front of her, between her and him
  const mark1 = (i) => [-0.62 - 0.3 * ((i - 1) % 3) - 0.08 * Math.floor((i - 1) / 3), 0, 2.02 + 0.36 * Math.floor((i - 1) / 3)];
  const BC = [0, 0, 1.75];                     // the brawl ring, between the two crews
  const P0 = [-0.5, 0, 1.72];                  // poteto's spot at the front of her bots
  const OUT = [-0.95, 0, 0.95];                // where the costumed bot performs
  // the dots' line-up in front of the box
  const DM = [[0.55, 2.02], [0.84, 1.98], [1.12, 2.02], [0.48, 2.36], [0.78, 2.34], [1.06, 2.38], [0.45, 2.72], [0.76, 2.76]];
  const dm = (j) => [DM[j][0], 0, DM[j][1]];
  // the two brawlers' shared choreography (side −1 poteto on the left, +1 Alfred on the right)
  function brawler(S, side, t) {
    const ang = side < 0 ? PI : 0;
    const face = (p) => yawTo(p, BC);
    if (t < CUE.circling) {
      S.pos = [BC[0] + 0.3 * side, 0, BC[2]];
      S.yaw = face(S.pos); S.lean = 0.25 * sm(t, CUE.glare, CUE.glare + 0.3); S.shake = 0.35 * sm(t, CUE.glare, CUE.glare + 0.2);
      return S;
    }
    if (t < CUE.pounce) {
      const u = (t - CUE.circling) / (CUE.pounce - CUE.circling);
      const a = ang + 0.75 * Math.sin(PI * u);
      S.pos = [BC[0] + 0.32 * Math.cos(a), 0, BC[2] + 0.32 * Math.sin(a)];
      S.yaw = face(S.pos); S.lift = 0.05 * Math.abs(Math.sin((t - CUE.circling) * 10)); S.lean = 0.2;
      return S;
    }
    if (t < CUE.brawlFrom) {
      const u = seg(t, CUE.pounce, CUE.brawlFrom);
      const a0 = [BC[0] + 0.32 * Math.cos(ang), 0, BC[2]];
      const h = hop(a0, [BC[0] + 0.05 * side, 0, BC[2]], 0.25, u);
      Object.assign(S, h); S.stretch = 0.3; S.yaw = face(a0); S.free = true;
      return S;
    }
    if (t < CUE.clear + 0.3) return tumble(S, BC, t, side < 0 ? 0 : 2.2);
    return S;
  }

  function botAct1(S, i, t) {
    const spot = spot0(i);
    S.pos = spot.slice(); S.yaw = yawTo(spot, [ROCK[0], 0, ROCK[2]]);
    S.eye = 'happy'; S.blink = blinkAt(t, i);
    S.lift = bounce(t, 1.1, 0.012, i * 0.37).lift;
    // basking in the steam: leaning in toward the potato, swaying
    const bk = sm(t, CUE.bask + 0.05 * i, CUE.bask + 0.5 + 0.05 * i) * (1 - sm(t, CUE.hearSteps, CUE.hearSteps + 0.3));
    if (bk > 0) { S.lean = 0.22 * bk; S.roll = 0.08 * Math.sin(t * 2.4 + i) * bk; S.eye = 'happy'; S.look = [0, 0.4 * bk]; }
    // footsteps: everyone turns toward him
    if (t > CUE.hearSteps) { S.look = [0.9, 0]; S.eye = t > CUE.tiboIn + 0.6 ? 'suspicious' : 'normal'; }
    // to the standoff marks once she hops down
    const go = seg(t, CUE.laurenHop + 0.1 + i * 0.07, CUE.laurenHop + 1.0 + i * 0.07);
    const to = i === POTETO ? P0 : mark1(i);
    if (go > 0) {
      if (go < 1) { const h = hops(spot, to, 0.12, go, 3); Object.assign(S, h); S.yaw = yawTo(spot, to); S.lean = 0; S.roll = 0; }
      else { S.pos = to.slice(); S.yaw = PI / 2 - 0.1 * (i % 3); S.lift = 0; S.lean = 0; S.roll = 0; }
    }
    // the box: the thud (startle), the ta-da (curious lean), the tape (suspicious), the shaking (worried),
    // the gong (a jump), the pops (wide-eyed, following each one)
    if (t > CUE.boxDown) {
      S.lift = Math.max(S.lift, 0.06 * pulse(t, CUE.boxDown, CUE.boxDown + 0.06, CUE.boxDown + 0.3));
      S.eye = t < CUE.boxDown + 0.4 ? 'wide' : 'normal'; S.look = [0.8, -0.1];
      if (t > CUE.taDa) { S.lean = 0.15; S.eye = 'normal'; }
      if (t > CUE.tapeRip) { S.eye = 'suspicious'; S.lean = 0.2; }
      if (t > CUE.shake) { S.eye = 'worried'; S.shake = 0.4; S.lean = 0; }
      if (t > CUE.gong) { S.eye = 'surprised'; S.shake = 0; S.lift = 0.16 * pulse(t, CUE.gong, CUE.gong + 0.12, CUE.gong + 0.45); }
      if (t > CUE.gong + 0.5) { S.eye = 'wide'; S.look = [0.7 + 0.2 * Math.sin(t * 4 + i), 0]; }
      if (t > CUE.dotsPose) { S.eye = 'suspicious'; S.look = [0.8, 0]; }
    }
    // "temu knockoff": they fall over laughing; it dies — they glare at him
    if (t > CUE.laughAt && i !== POTETO) {
      const lf = sm(t, CUE.laughAt + 0.04 * i, CUE.laughAt + 0.25 + 0.04 * i) * (1 - sm(t, CUE.laughStop, CUE.laughStop + 0.25));
      if (lf > 0) { S.pitch = -1.2 * lf; S.roll = 0.15 * Math.sin(t * 22 + i) * lf; S.eye = 'laughing'; S.lift = 0; S.free = lf > 0.3; }
      if (t > CUE.laughStop) { S.eye = 'angry'; S.look = [0.9, 0]; }
      if (t > CUE.scrapGrab + 0.3) { S.eye = 'normal'; S.look = [-0.6, 0]; }
    }
    if (i === POTETO && t > CUE.laughAt) {
      // poteto laughs too, then — an idea: the torn Temu flap
      const lf = sm(t, CUE.laughAt, CUE.laughAt + 0.2) * (1 - sm(t, CUE.laughStop, CUE.laughStop + 0.25));
      if (lf > 0) { S.pitch = -1.0 * lf; S.eye = 'laughing'; S.free = lf > 0.3; }
      if (t > CUE.laughStop) { S.eye = 'angry'; S.look = [0.9, 0]; }
      if (t > CUE.laughStop + 0.3) { S.eye = 'proud'; S.look = [-0.4, 0.2]; }
      // grab the scrap: one hop to it, a squash as it picks it up; then three hops behind her rock
      const g1 = seg(t, CUE.scrapGrab, CUE.scrapGrab + 0.35);
      if (g1 > 0) { if (g1 < 1) { Object.assign(S, hop(P0, M.scrap, 0.2, g1)); S.yaw = yawTo(P0, M.scrap); } else { S.pos = M.scrap.slice(); S.squash = 1 - 0.25 * pulse(t, CUE.scrapGrab + 0.35, CUE.scrapGrab + 0.38, CUE.scurry); } S.eye = 'happy'; S.pitch = 0; S.free = false; }
      if (t > CUE.scurry) {
        const pts = [M.scrap, [-1.95, 0, 2.75], [-2.5, 0, 2.62], M.behindRock];
        const k = Math.min(2, Math.floor(clamp((t - CUE.scurry) / 0.75) * 3 * 0.9999)), uu = clamp((t - CUE.scurry - k * 0.25) / 0.25);
        if (t < CUE.scurry + 0.75) { Object.assign(S, hop(pts[k], pts[k + 1], 0.16, uu)); S.yaw = yawTo(pts[k], pts[k + 1]); S.eye = 'happy'; }
        else if (t < CUE.costume) S.vis = false;
      }
      // the costume pops up from behind the rock — glasses, bow tie, beret, all cardboard (TEMU tape on it)
      if (t >= CUE.costume) {
        S.vis = true;
        S.disguise = 1 - sm(t, CUE.laughPoint - 0.3, CUE.laughPoint);
        const up = seg(t, CUE.costume, CUE.costume + 0.45);
        if (up < 1) { Object.assign(S, hop(M.behindRock, OUT, 0.5, up)); S.eye = 'closed'; S.yaw = -0.5; }
        else {
          // the waddle: side to side, tilting like a plush dot, eyes closed in a smug ^^
          const wd = sm(t, CUE.waddle[0] - 0.1, CUE.waddle[0] + 0.1) * (1 - sm(t, CUE.walkBack - 0.3, CUE.walkBack));
          const ph = (t - CUE.waddle[0]) / 0.5;
          S.pos = [OUT[0] + 0.15 * Math.sin(ph * PI) * wd, 0, OUT[2]];
          S.roll = 0.32 * Math.sin(ph * PI) * wd;
          S.lift = 0.05 * Math.abs(Math.sin(ph * PI)) * wd;
          S.eye = wd > 0.3 ? 'closed' : 'happy';
          S.yaw = -0.5;
          const back = seg(t, CUE.walkBack, CUE.bump);
          if (back > 0) {
            const to = M.mirrorBot.slice();
            S.pos = lerp3(OUT, [to[0] + 0.12, 0, to[2]], smooth(0, 1, back));
            S.roll = 0.28 * Math.sin((t - CUE.walkBack) * 2 * PI * 1.3);
            S.lift = 0.04 * Math.abs(Math.sin((t - CUE.walkBack) * 2 * PI * 1.3));
            S.yaw = lerpAngle(-0.5, -PI / 2, sm(t, CUE.walkBack, CUE.walkBack + 0.6));
            S.eye = 'closed';
          }
          if (t > CUE.bump) {
            const j = pulse(t, CUE.bump, CUE.bump + 0.05, CUE.bump + 0.3);
            S.pos = M.mirrorBot.slice(); S.pos[0] += 0.12 * (1 - sm(t, CUE.bump, CUE.faceOff));
            S.squash = 1 - 0.2 * j;
            S.yaw = lerpAngle(-PI / 2, PI / 2, sm(t, CUE.bump + 0.25, CUE.faceOff));
            S.eye = 'wide'; S.roll = 0;
            if (t > CUE.faceOff + 0.6) S.eye = 'normal';
          }
        }
      }
    } else if (t > CUE.costume) {
      // everyone else: watching the impression … and falling about laughing
      S.look = [-0.5, -0.2];
      const lf = sm(t, CUE.laughBots + 0.03 * i, CUE.laughBots + 0.25 + 0.03 * i) * (1 - sm(t, CUE.walkBack + 0.3, CUE.walkBack + 0.7));
      if (lf > 0) { S.pitch = -1.2 * lf; S.roll = 0.15 * Math.sin(t * 22 + i) * lf; S.eye = 'squeeze'; S.lift = 0; S.free = lf > 0.3; }
      if (t > CUE.bump && t < CUE.faceOff + 0.5) { S.eye = 'wide'; S.look = [0.8, -0.2]; }
    }
    if (t > CUE.faceOff) botRound1(S, i, t);
    // ---- look up at the Spark, crouch ----
    if (t > CUE.lookUp) { S.yaw = lerpAngle(S.yaw, 0, sm(t, CUE.lookUp + 0.4, CUE.crouch)); S.look = [0, 0.9]; S.eye = 'normal'; S.pitch = 0; S.zzz = 0; S.free = false; }
    if (t > CUE.crouch) { S.squash = lerp(1, 0.78, sm(t, CUE.crouch, CUE.crouch + 0.3)); S.eye = 'angry'; }
    S.gaugeVis = sm(t, CUE.crouch, CUE.go);
    return S;
  }
  function botRound1(S, i, t) {
    if (i === POTETO) {
      S.disguise = 1;
      if (t < CUE.clear + 0.3) { brawler(S, -1, t); S.eye = t < CUE.glare ? 'wide' : t < CUE.pounce ? 'angry' : 'determined'; }
      else if (t < CUE.reveal + 0.7) {
        // the reveal: standing on the flattened Alfred, costume shredded, then the victory hops
        const flatH = 0.36 * 0.45;
        S.pos = [BC[0], 0, BC[2]]; S.lift = flatH + 0.14 * Math.abs(Math.sin(seg(t, CUE.victory, CUE.victory + 0.8) * PI * 2));
        S.yaw = PI; S.free = true; S.disguise = 0.45; S.eye = t < CUE.victory ? 'proud' : 'celebrate';
        S.squash = 1 - 0.15 * pulse(t, CUE.victory + 0.38, CUE.victory + 0.42, CUE.victory + 0.55);
      } else {
        const u = seg(t, CUE.reveal + 0.7, CUE.reveal + 1.25);
        const from = [BC[0], 0.16, BC[2]];
        if (u < 1) { Object.assign(S, hop(from, P0, 0.3, u)); S.yaw = yawTo(BC, P0); } else { S.pos = P0.slice(); S.yaw = PI / 2; }
        S.disguise = 0.45 * (1 - sm(t, CUE.reveal + 0.65, CUE.reveal + 0.8)); S.eye = 'happy'; S.free = false;
      }
    } else {
      S.pos = mark1(i).slice(); S.yaw = yawTo(S.pos, BC); S.pitch = 0; S.roll = 0; S.free = false;
      S.eye = t < CUE.glare ? 'wide' : 'angry';
      if (t > CUE.circling) { S.lift = 0.05 * Math.abs(Math.sin(t * 9 + i)); }
      if (t > CUE.pounce) { S.lift = 0.1 * Math.abs(Math.sin(t * 10 + i * 1.3)); S.eye = (Math.floor(t * 3 + i) % 2) ? 'determined' : 'happy'; S.lean = 0.2; }
      if (t > CUE.clear) { S.lift = 0; S.eye = 'wide'; S.look = [0.6, -0.3]; S.lean = 0.25; }
      if (t > CUE.laughPoint - 0.2) { S.lift = 0.16 * Math.abs(Math.sin((t - CUE.laughPoint) * 9 + i)) * (1 - sm(t, CUE.laughPoint + 1.1, CUE.laughPoint + 1.6)); S.eye = 'laughing'; S.lean = 0; }
      if (t > CUE.laughPoint + 1.6) { S.eye = 'happy'; S.yaw = PI / 2 - 0.1 * (i % 3); }
    }
    return S;
  }

  function dotAct1(S, j, t) {
    const pop = CUE.dotPops[j];
    if (t < pop) { S.vis = false; return S; }
    const to = dm(j);
    // out of the box vacuum-packed flat, spinning — FWOOMP, it puffs up mid-air — lands in a stance
    const u = seg(t, pop, pop + 0.5);
    const side = j % 2 ? 1 : -1;
    if (u < 1) {
      Object.assign(S, hop(BOX_TOP, to, 0.65 + 0.1 * (j % 3), u));
      const puff = spring(t, pop + 0.18, 3.2, 0.38);
      S.squash = lerp(0.22, 1, clamp(puff, 0, 1.3)); S.stretch = 0;
      S.yaw = M.box.yaw + (1 - u) * 4 * PI * side; S.pitch = (1 - smooth(0.3, 0.9, u)) * 1.2 * side; S.free = true;
      S.eye = u < 0.35 ? 'squeeze' : 'wide';
      return S;
    }
    S.pos = to.slice(); S.free = false;
    S.squash = 1 - 0.25 * Math.exp(-(t - pop - 0.5) * 9) * Math.cos((t - pop - 0.5) * 26);
    // the kung-fu stance: a lean, a coiled squash, a fierce look at her bots
    S.yaw = lerpAngle(PI, -PI / 2 - 0.5, 0.5); S.lean = [0.18 * side, 0.08]; S.roll = 0.08 * side;
    S.eye = 'determined'; S.look = [-0.7, 0];
    // the group pose: a synchronised hop and a deeper stance
    const gpz = pulse(t, CUE.dotsPose - 0.25, CUE.dotsPose - 0.08, CUE.dotsPose + 0.1);
    S.lift = 0.14 * gpz;
    if (t > CUE.dotsPose) { S.lean = [0.26 * side, 0.12]; S.squash *= 0.92; }
    // she laughs at the box: they deflate, offended; he doesn't flinch — they perk up
    if (t > CUE.laughAt) { S.lean = 0; S.roll = 0; S.squash = 0.88; S.eye = 'sad'; S.look = [-0.8, 0]; }
    if (t > CUE.unfazed + 0.4) { S.squash = 1; S.eye = 'happy'; S.lift = 0.06 * Math.abs(Math.sin((t - CUE.unfazed) * 8 + j)) * (1 - sm(t, CUE.unfazed + 1.4, CUE.unfazed + 1.8)); }
    // the knockoff costume: glaring at it
    if (t > CUE.costume + 0.3) { S.eye = 'angry'; S.look = [-0.8, -0.2]; S.lift = 0; }
    if (j === ALFRED && t > CUE.walkBack - 0.6) {
      // Alfred wanders into the middle (eyes closed, serene, back turned) — and gets bumped
      const dr = seg(t, CUE.walkBack - 0.6, CUE.bump - 0.1);
      S.pos = lerp3(to, M.mirrorDot, smooth(0, 1, dr));
      const hb = bounce(t, 0.3, 0.05, 0.2);
      S.lift = dr < 1 ? hb.lift : 0; S.squash = dr < 1 ? hb.squash : 1; S.stretch = 0;
      S.eye = 'closed'; S.yaw = lerpAngle(yawTo(to, M.mirrorDot), PI / 2, sm(t, CUE.bump - 0.6, CUE.bump - 0.1));
      const j2 = pulse(t, CUE.bump, CUE.bump + 0.05, CUE.bump + 0.3);
      S.squash = 1 - 0.2 * j2;
      if (t > CUE.bump) { S.eye = 'wide'; S.yaw = lerpAngle(PI / 2, -PI / 2, sm(t, CUE.bump + 0.25, CUE.faceOff)); }
      if (t > CUE.faceOff + 0.6) S.eye = 'closed';
    }
    if (t > CUE.bump && j !== ALFRED && t < CUE.faceOff) { S.eye = 'wide'; S.look = [-0.8, -0.2]; }
    if (t > CUE.faceOff) dotRound1(S, j, t);
    if (t > CUE.lookUp) { S.yaw = lerpAngle(S.yaw, 0, sm(t, CUE.lookUp + 0.4, CUE.crouch)); S.look = [0, 0.9]; S.eye = 'normal'; S.roll = 0; S.lean = 0; }
    if (t > CUE.crouch) { S.squash = lerp(1, 0.78, sm(t, CUE.crouch, CUE.crouch + 0.3)); S.eye = 'squeeze'; }
    S.gaugeVis = sm(t, CUE.crouch, CUE.go);
    return S;
  }
  function dotRound1(S, j, t) {
    const to = dm(j);
    if (j === ALFRED) {
      if (t < CUE.clear + 0.3) { brawler(S, 1, t); S.eye = 'wide'; if (t > CUE.pounce) S.eye = 'squeeze'; }
      else if (t < CUE.reinflate + 0.4) {
        S.pos = [BC[0], 0, BC[2]]; S.yaw = PI; S.free = true; S.eye = 'squeeze';
        S.squash = lerp(0.45, 1, spring(t, CUE.reinflate, 3.2, 0.32));
        if (t < CUE.reinflate) S.squash = 0.45 - 0.05 * pulse(t, CUE.victory + 0.38, CUE.victory + 0.42, CUE.victory + 0.6);
        S.shake = 0.25 * (t < CUE.reinflate ? 1 : 0);
      } else {
        const u = seg(t, CUE.reinflate + 0.4, CUE.reinflate + 0.9);
        if (u < 1) { Object.assign(S, hop(BC, to, 0.25, u)); S.yaw = yawTo(BC, to); } else { S.pos = to.slice(); S.yaw = yawTo(to, BC); }
        S.eye = 'closed'; S.free = false;
      }
    } else {
      S.pos = to.slice(); S.yaw = yawTo(S.pos, BC); S.eye = 'wide'; S.lean = 0; S.roll = 0;
      if (t > CUE.circling) S.lift = 0.05 * Math.abs(Math.sin(t * 9 + j));
      if (t > CUE.pounce) { S.lift = 0.1 * Math.abs(Math.sin(t * 10 + j * 1.3)); S.eye = (Math.floor(t * 3 + j) % 2) ? 'squeeze' : 'happy'; S.lean = 0.2; }
      if (t > CUE.clear) { S.lift = 0; S.eye = 'wide'; S.lean = 0.25; }
      if (t > CUE.reveal + 0.1) { S.eye = 'sleepy'; S.lean = 0; S.squash = 0.9; }      // dejected
      if (t > CUE.reinflate) { S.eye = 'normal'; S.squash = 1; }
    }
    return S;
  }

  // ============================ BOTS in the race ============================
  const SIDE_L = () => -0.48 * 1.1;
  function botState(i, t) {
    const S = blank(t);
    if (t < CUE.go) return botAct1(S, i, t);
    S.gaugeVis = 1;
    const lag = 0.32 + 0.1 * i, lateral = ((i % 3) - 1) * 0.3;
    const runAlong = (tt, lg = lag, lt = lateral) => { const f = follow('L', tt, lg, lt); const b = bounce(tt, 0.26, 0.09, i * 0.31); return { ...f, lift: b.lift, squash: b.squash, stretch: b.stretch }; };
    const run = (S, tt) => { const r = runAlong(tt); S.pos = r.pos; S.yaw = r.yaw; S.lift = r.lift; S.squash = r.squash; S.stretch = r.stretch; S.lean = 0.25; S.eye = 'angry'; return S; };
    // GO — off instantly; blown round by the dots' rush as they pass
    if (t < CUE.bridgeL - 0.4) {
      run(S, t);
      if (t < CUE.go + 0.3) S.squash = lerp(0.78, S.squash, sm(t, CUE.go, CUE.go + 0.3));
      const lb = pulse(t, CUE.clap - 0.3, CUE.clap, CUE.clap + 1.0);
      if (lb > 0.3) { S.eye = 'laughing'; S.look = [-0.6, 0]; }
      const bl = pulse(t, CUE.passL - 0.45 + 0.03 * i, CUE.passL - 0.3 + 0.03 * i, CUE.passL + 0.5);
      if (bl > 0) { S.yaw += TAU * smooth(0, 1, seg(t, CUE.passL - 0.45 + 0.03 * i, CUE.passL + 0.2)); S.eye = 'surprised'; S.lift += 0.12 * bl; S.free = true; }
      return finishBot(S, i, t);
    }
    // the bridge: they trot on behind her and wait behind the pair; the potato's steam swirls over them as
    // she chews (overflowing gauges); over the heap after her, a hop each; bowled aside when he zooms past
    const behind = (k) => [-0.5 + 0.42 * (k % 3), 0, 45.95 - 0.3 * Math.floor(k / 3)];
    const far = (k) => [0.36 + 0.21 * (k % 3), 0, 49.3 + 0.28 * Math.floor(k / 3)];
    if (t < CUE.laurenRun) {
      const hb = behind(i);
      const ar = seg(t, CUE.bridgeL - 0.4, CUE.beside + 0.2 + 0.05 * i);
      const from = runAlong(CUE.bridgeL - 0.4).pos;
      if (ar < 1) { Object.assign(S, hops(from, gp(hb[0], hb[2]), 0.08, ar, 5)); S.yaw = 0; S.eye = 'normal'; }
      else {
        S.pos = gp(hb[0], hb[2]); S.yaw = 0.2 * (i % 3 - 1);
        // the steam as she chews: a gold glow, eyes ^^, bouncing
        const sw = pulse(t, CUE.chomp + 0.1 + 0.04 * i, CUE.chomp + 0.4 + 0.04 * i, CUE.stepOver + 0.3);
        S.eye = sw > 0.2 ? 'happy' : 'normal'; S.look = [0, 0.6 * sw]; S.lift = 0.08 * sw * Math.abs(Math.sin(t * 9 + i)); S.aura = sw;
      }
      const ov = seg(t, CUE.stepOver + 0.2 + 0.08 * i, CUE.stepOver + 0.8 + 0.08 * i);
      const fp = far(i);
      if (ov > 0) {
        if (ov < 1) { Object.assign(S, hop(gp(hb[0], hb[2]), gp(fp[0], fp[2]), 0.6, ov)); S.yaw = 0; S.eye = 'happy'; S.aura = 0; }
        else { S.pos = gp(fp[0], fp[2]); S.yaw = 0.3 * Math.sin(t * 2 + i); S.eye = 'happy'; S.aura = 0; S.lift = 0.05 * Math.abs(Math.sin(t * 8 + i)); }
      }
      // her wave: they wave too (a wiggle, looking back at him)
      if (t > CUE.byeBye && t < CUE.resetB) { S.yaw = -2.75; S.eye = 'laughing'; S.roll = 0.15 * Math.sin(t * 14 + i); }
      // the reset ripple behind them: a jolt; he zooms past — bowled aside, spinning, then staring after him
      if (t > CUE.resetB) { S.yaw = -2.75; S.eye = 'wide'; S.roll = 0; }
      const bw = seg(t, CUE.passL2 - 0.12 + 0.02 * i, CUE.passL2 + 0.45 + 0.02 * i);
      if (bw > 0) {
        const fp2 = [fp[0] + 0.18, 0, fp[2] + 0.15];
        if (bw < 1) { Object.assign(S, hop(gp(fp[0], fp[2]), gp(fp2[0], fp2[2]), 0.25, bw)); S.yaw = -2.75 + TAU * bw; S.eye = 'surprised'; S.free = true; }
        else { S.pos = gp(fp2[0], fp2[2]); S.yaw = 0; S.eye = 'surprised'; }
      }
      return finishBot(S, i, t);
    }
    // after her: the bridge, the approach, up the cliff stair, along the ledge
    if (t < CUE.toriiL) {
      const fp = far(i);
      run(S, t);
      const st = seg(t, CUE.laurenRun, CUE.laurenRun + 0.4);
      if (st < 1) S.pos = lerp3(gp(fp[0], fp[2]), S.pos, st);
      S.eye = 'determined';
      return finishBot(S, i, t);
    }
    // the torii stairs: the relay — a conveyor of bots under her; the back one hops to the front
    if (t < CUE.summit + 0.6) {
      const Lp = lead('L', t).pos;
      const startK = sm(t, CUE.toriiL - 0.1, CUE.relay + 0.2);
      const SP = 0.34, LEN = SP * NB;
      const zL = Lp[2];
      const base = TORII_Z + i * SP;
      const n = Math.floor((zL - base + LEN / 2) / LEN);
      const z0 = base + n * LEN;
      const frac = (zL - base + LEN / 2) / LEN - n;
      let z = z0, lift = 0;
      if (frac < 0.12) { const u = frac / 0.12; z = lerp(z0 - LEN, z0, smooth(0, 1, u)); lift = 0.5 * Math.sin(PI * u); }
      const x = pathX(z) + SIDE_L();
      const slot = gp(x, z);
      if (startK < 1) {
        const from = runAlong(CUE.toriiL - 0.1).pos;
        Object.assign(S, hop(from, slot, 0.3, startK)); S.eye = 'determined'; S.yaw = routeYaw(z);
        return finishBot(S, i, t);
      }
      S.pos = slot; S.lift = lift; S.yaw = routeYaw(z);
      const under = Math.abs(z - zL) < 0.35 ? 1 - Math.abs(z - zL) / 0.35 : 0;
      S.squash = 1 - 0.3 * under; S.eye = under > 0.2 ? 'squeeze' : 'happy';
      if (t > CUE.summit + 0.2) { const off = seg(t, CUE.summit + 0.2, CUE.summit + 0.6); S.lift += 0.3 * Math.sin(PI * off); }
      return finishBot(S, i, t);
    }
    // the dash to the altar
    if (t < CUE.grab) { run(S, t); return finishBot(S, i, t); }
    return finishBot(botSummit(S, i, t), i, t);
  }

  // ---------- the summit: the tug brawl (right through the "sunrise") → frozen, staring up → huddled in fear → the theft ----------
  const TB = [ALT[0] - 1.35, ALT[1], ALT[2]];
  const hudPos = (kind, i) => kind === 'bot' ? [LEFT()[0] - 0.55 - 0.18 * (i % 3), ALT[1], ALT[2] - 0.55 - 0.22 * Math.floor(i / 3)] : [RIGHT()[0] + 0.55 + 0.18 * (i % 3), ALT[1], ALT[2] - 0.55 - 0.22 * Math.floor(i / 3)];
  function summitCrew(S, kind, i, n, t, enterFrom) {
    // the tug: brawling in a rolling dust cloud beside the altar
    const enter = seg(t, CUE.grab - 0.3 + 0.04 * n, CUE.crewBrawl + 0.1 + 0.03 * n);
    if (enter < 1) { Object.assign(S, hop(enterFrom, [TB[0], TB[1], TB[2]], 0.35, enter)); S.yaw = yawTo(enterFrom, TB); S.eye = 'angry'; S.free = true; return S; }
    if (t < CUE.lift) { tumble(S, [TB[0], TB[1], TB[2]], t, n * 0.77, 0.3); S.eye = n % 2 ? 'squeeze' : 'angry'; return S; }
    // it lifts — the brawl stops dead: they drop out of the cloud where they were, staring up
    const frozen = tumble({ ...S }, [TB[0], TB[1], TB[2]], CUE.lift, n * 0.77, 0.3);
    const fp = gp(frozen.pos[0], frozen.pos[2]);
    const drop = seg(t, CUE.lift, CUE.lift + 0.3);
    S.pos = drop < 1 ? lerp3(frozen.pos, fp, drop * drop) : fp; S.yaw = 0; S.free = false; S.roll = 0; S.pitch = 0;
    S.squash = 1 - 0.15 * pulse(t, CUE.lift + 0.25, CUE.lift + 0.3, CUE.lift + 0.55);
    // it is a BUTT — it stands up: they scramble back behind the pair and huddle
    {
      const h = hudPos(kind, i);
      const hu = seg(t, CUE.standFrom + 0.3 + 0.06 * i, CUE.standFrom + 1.2 + 0.06 * i);
      if (hu > 0) { if (hu < 1) Object.assign(S, hops(fp, gp(h[0], h[2]), 0.15, hu, 3)); else S.pos = gp(h[0], h[2]); S.yaw = 0; }
      S.eye = t < CUE.standFrom ? 'wide' : 'scared'; S.look = [0, 1]; S.shake = t > CUE.standFrom ? 0.6 : 0; S.sweat = t > CUE.standFrom + 1 ? 1 : 0; S.roll = 0;
      if (t > CUE.aww && t < CUE.silence) { S.eye = 'scared'; S.shake = 1.0; S.sweat = 1; }   // v5: no charmed beat — they quake
      if (t > CUE.silence) { S.eye = 'wide'; S.shake = 0; }
      if (t > CUE.braam) { S.eye = 'squeeze'; S.shake = 0.8; }
    }
    return S;
  }
  function botSummit(S, i, t) {
    if (t < CUE.tear) return summitCrew(S, 'bot', i, 2 * i, t, follow('L', CUE.grab - 0.4, 0.3 + 0.1 * i, ((i % 3) - 1) * 0.3).pos);
    return afterTheft(S, 'bot', i, t);
  }
  function afterTheft(S, kind, i, t) {
    // the theft: blown back; the drain greys them; asleep where they fell
    const h = hudPos(kind, i), sx = kind === 'bot' ? -1 : 1;
    const blown = [h[0] + sx * (0.3 + 0.15 * hash(i * 3.1 + (kind === 'bot' ? 0 : 5))), ALT[1], h[2] - 0.5 - 0.3 * hash(i * 1.7 + (kind === 'bot' ? 0 : 3))];
    const bl = seg(t, CUE.tear + 0.1, CUE.tear + 0.6);
    S.pos = bl < 1 ? hop(gp(h[0], h[2]), gp(blown[0], blown[2]), 0.3, bl).pos : gp(blown[0], blown[2]);
    S.yaw = 0.3 * hash(i * 9.1 + (kind === 'bot' ? 0 : 2)) - 0.15; S.eye = 'wide'; S.look = [0.2 * sx, 1];
    const dr = sm(t, CUE.drain + 0.1 + 0.05 * i, CUE.drain + 1.0 + 0.05 * i);
    if (dr > 0) { S.eye = dr > 0.6 ? 'closed' : 'sleepy'; S.pitch = -0.9 * dr; S.zzz = dr; S.roll = 0.2 * dr * (hash(i + (kind === 'bot' ? 0 : 7)) - 0.5); }
    // the shockwave revives them: up, gold, cheering (in world time); the aftermath gathering
    const arrive = CUE.slamBig + 0.1;
    if (t > arrive) {
      const w = wt(t) - wt(arrive);
      const up = clamp(w / 0.25);
      S.pitch *= 1 - up; S.roll *= 1 - up; S.zzz *= 1 - up;
      S.eye = up > 0.3 ? 'happy' : S.eye;
      S.lift = 0.22 * Math.abs(Math.sin(w * 7 + i + (kind === 'bot' ? 0 : 1))) * up;
      S.look = [0, 0.8];
    }
    const gat = seg(t, CUE.floatDown + 0.2 + i * 0.06 + (kind === 'bot' ? 0 : 0.1), CUE.floatDown + 1.0 + i * 0.06 + (kind === 'bot' ? 0 : 0.1));
    if (gat > 0) {
      const a = kind === 'bot' ? -1.25 - 0.22 * i : -1.9 + 0.22 * i;
      const g = [ALT[0] + 1.35 * Math.cos(a) + 0.2 * sx, ALT[1], ALT[2] - 0.5 + 0.9 * Math.sin(a)];
      S.pos = lerp3(S.pos, gp(g[0], g[2]), smooth(0, 1, gat)); S.yaw = lerpAngle(S.yaw, yawTo(g, ALT), gat); S.lift *= 1 - gat; S.eye = 'happy';
    }
    if (t > CUE.sunset + 1) return sunsetMember(S, kind, i, t);
    return finale(S, t, i + (kind === 'bot' ? 0 : 20));
  }
  const LEFT = () => [ALT[0] - 0.62, ALT[1], ALT[2]], RIGHT = () => [ALT[0] + 0.66, ALT[1], ALT[2]];
  function sunsetMember(S, kind, i, t) {
    const k = kind === 'bot' ? i * 2 : i * 2 + 1;
    // v5d: two teams along the edge — her bots in a row behind HER (−x, screen right), his dots behind HIM (+x)
    const x = (kind === 'bot' ? -1 : 1) * (1.05 + 0.24 * i);
    const seat = [x, ALT[1], LAY.edgeSeat.z - 0.25 - 0.06 * (i % 2)];
    const u = seg(t, CUE.sunset + 1 + i * 0.07, CUE.sit + i * 0.07);
    const from = S.pos.slice();
    S.pos = u < 1 ? lerp3(from, gp(seat[0], seat[2]), smooth(0, 1, u)) : gp(seat[0], seat[2]);
    if (u > 0 && u < 1) { const b = bounce(t, 0.3, 0.06, i); S.lift = b.lift; }
    S.yaw = 0; S.eye = 'happy'; S.gauge = 1; S.grey = 0; S.glow = 0;
    const dz = sm(t, CUE.bite + 0.5, CUE.bite + 1.5) * (1 - sm(t, CUE.lunge, CUE.lunge + 0.2));
    if (dz > 0) { S.roll = (k % 2 ? 0.25 : -0.25) * dz; S.eye = 'closed'; S.zzz = dz * (k % 3 === 0 ? 1 : 0); }
    // v5c: Clawd's pulse reaches each of HER bots in turn: it jolts awake with a pop, puffs up, catches a clay-orange
    // flame aura; then the whole crew springs up together in a power stance, blazing. His dots sleep on.
    if (kind === 'bot' && t > CUE.botCharge[i] - 0.02 && t < CUE.lunge + 0.6) {
      const a = t - CUE.botCharge[i];
      const on = clamp(a / 0.12);
      S.roll *= 1 - on; S.zzz = 0; S.eye = a < 0.35 ? 'wide' : 'determined';
      S.squash = 1 + 0.35 * Math.exp(-a * 7) * Math.cos(a * 22) * on;
      S.glow = 0.85 * on * (1 - sm(t, CUE.finalBrawl - 0.2, CUE.finalBrawl + 0.3));
      S.aura = S.glow; S.glowCol = 0xe8875f; S.auraCol = [0.98, 0.5, 0.3];
      // the synchronised spring up — then crouched, leaning in, quivering with power
      const pw = t - CUE.powered;
      if (pw > -0.25) {
        const hp = clamp((pw + 0.25) / 0.6);
        S.lift = 0.22 * Math.sin(Math.PI * hp) * (hp < 1 ? 1 : 0);
        if (hp >= 1) { S.squash = 0.86 + 0.02 * Math.sin(t * 40 + k); S.lean = [0, 0.12]; }
        S.eye = 'determined';
      }
      if (t > CUE.glance) S.eye = 'angry';
    }
    if (t > CUE.lunge) {
      const d = 0.035 * k;
      const u2 = seg(t, CUE.lunge + 0.15 + d, CUE.finalBrawl + 0.25 + d);
      const fc = [FINAL_C[0], ALT[1], FINAL_C[2]];
      if (u2 < 1) { Object.assign(S, hop(gp(seat[0], seat[2]), fc, 0.6, u2)); S.yaw = yawTo(seat, fc); S.eye = 'angry'; S.free = true; S.zzz = 0; S.roll = 0; }
      else { tumble(S, fc, t, k * 0.9, 0.45); S.eye = k % 2 ? 'squeeze' : 'angry'; S.zzz = 0; }
    }
    return S;
  }

  // gauges + grey-out for a bot (after act 1)
  const botFills = Array.from({ length: NB }, () => []);
  function finishBot(S, i, t) {
    if (t < CUE.go) return S;
    if (t >= CUE.slamBig) { S.gaugeVis = 1 - sm(t, CUE.bloom + 1, CUE.bloom + 2.5); return S; }
    let g = gaugeOf(BOT_G, botFills[i], t);
    if (t > CUE.drain && t < CUE.slamBig) g = Math.min(g, K([[CUE.drain, 0.72], [CUE.drain + 1.2, 0.0]], t));
    S.gauge = g;
    S.grey = Math.max(S.grey, 1 - smooth(0.0, 0.08, g));
    if (S.grey > 0.5 && S.eye !== 'closed' && t < CUE.slamBig) S.eye = 'sleepy';
    S.glow = Math.max(S.glow, 0.7 * pulse(t, CUE.chomp + 0.2 + 0.04 * i, CUE.chomp + 0.5 + 0.04 * i, CUE.stepOver + 0.6));
    S.gaugeVis = t > CUE.sunset ? 1 - sm(t, CUE.sunset, CUE.sunset + 1) : 1;
    return S;
  }

  // ============================ DOTS in the race ============================
  // the heap on the bridge (5 below, 3 on top), and the ride formation under him
  const HEAP = [[-0.42, 0, -0.18], [-0.08, 0, -0.26], [0.26, 0, -0.16], [-0.25, 0, 0.2], [0.12, 0, 0.18], [-0.24, 0.22, -0.02], [0.08, 0.24, 0.0], [-0.06, 0.42, 0.06]];
  const heapSlot = (j) => { const h = HEAP[j]; return [M.heap[0] + h[0], deckAt(M.heap[2]) + h[1], M.heap[2] + h[2]]; };
  const RIDE = [[-0.17, 0.12], [0.17, 0.12], [-0.17, -0.14], [0.17, -0.14], [-0.42, 0.0], [0.42, 0.0], [0.0, 0.4], [0.0, -0.42]];   // [right, forward] in his frame
  function dotState(j, t) {
    const S = blank(t);
    if (t < CUE.go) return dotAct1(S, j, t);
    S.gaugeVis = 1;
    const mk = dm(j);
    // GO — "slow morning": they just sit there, staring, a "…" over every head; his claps do nothing
    if (t < CUE.zoom) {
      S.pos = mk.slice(); S.yaw = 0; S.eye = 'normal'; S.look = [0, 0.1];
      S.squash = 1 + 0.015 * Math.sin(t * 2 + j); S.roll = 0.03 * Math.sin(t * 1.3 + j);
      if (t < CUE.go + 0.4) S.squash = lerp(0.78, 1, sm(t, CUE.go, CUE.go + 0.4));
      // the ripple: a jolt
      const jo = pulse(t, CUE.reset1 + 0.05, CUE.reset1 + 0.1, CUE.zoom);
      if (jo > 0) { S.squash = 1 - 0.3 * jo; S.eye = 'wide'; }
      if (t > CUE.reset1 + 0.2) { S.eye = 'determined'; S.squash = 0.75; S.lean = 0.2; }
      return finishDot(S, j, t);
    }
    // "Day 1: 50% faster": rocketing off along the trail ahead of him, then out onto the bridge, slowing
    // as the gauges run red — and flopping asleep in a heap mid-bridge
    if (t < CUE.dotsEmpty) {
      const lead_j = 1.5 + 0.38 * j;
      const u = sm(t, CUE.zoom, CUE.zoom + 0.5);
      let z = lerp(mk[2], zT(t) + lead_j, u);
      const lat = ((j % 3) - 1) * 0.36;
      const slowK = sm(t, CUE.dotsLow, CUE.dotsEmpty);
      const hs = heapSlot(j);
      const ontoHeap = sm(t, CUE.dotsLow + 0.2, CUE.dotsEmpty);
      z = lerp(z, hs[2], ontoHeap);
      const x0 = lerp(mk[0], pathX(z) + lat, u);
      const x = lerp(x0, hs[0], ontoHeap);
      const b = bounce(t, lerp(0.17, 0.32, slowK), lerp(0.14, 0.05, slowK), j * 0.29);
      S.pos = gp(x, z); S.yaw = routeYaw(z); S.lift = b.lift; S.squash = b.squash; S.stretch = b.stretch * (1.6 - slowK);
      S.lean = 0.35 * (1 - slowK); S.eye = slowK > 0.3 ? 'worried' : 'happy';
      if (t < CUE.zoom + 0.3) { S.stretch += 0.4 * pulse(t, CUE.zoom, CUE.zoom + 0.08, CUE.zoom + 0.3); }
      return finishDot(S, j, t);
    }
    // the heap: out of compute — asleep and grey across the bridge until his reset; then they spring up and
    // scoop him up
    if (t < CUE.dotsWake + 0.03 * j) {
      const hs = heapSlot(j);
      const fl = seg(t, CUE.dotsEmpty, CUE.dotsEmpty + 0.25);
      S.pos = hs; S.yaw = 0.6 * (hash(j * 3.3) - 0.5); S.pitch = -0.7 * fl * (j < 5 ? 1 : 0.5); S.roll = 0.3 * (hash(j) - 0.5) * fl;
      S.squash = 1 - 0.18 * fl; S.eye = 'closed'; S.zzz = fl; S.free = true;
      // his toe-poke: the front one twitches (and snores on)
      if (j === 1) S.squash -= 0.14 * pulse(t, CUE.poke + 0.1, CUE.poke + 0.16, CUE.poke + 0.55);
      return finishDot(S, j, t);
    }
    if (t < CUE.scoop + 0.05 * j) {
      const u = seg(t, CUE.dotsWake + 0.03 * j, CUE.scoop + 0.05 * j);
      const T = lead('T', CUE.scoop + 0.2);
      const r = RIDE[j], f = [Math.sin(T.yaw), Math.cos(T.yaw)], rt = [Math.cos(T.yaw), -Math.sin(T.yaw)];
      const slot = gp(T.pos[0] + rt[0] * r[0] + f[0] * r[1], T.pos[2] + rt[1] * r[0] + f[1] * r[1]);
      Object.assign(S, hop(heapSlot(j), slot, 1.25, u));
      S.yaw = yawTo(heapSlot(j), slot) + u * TAU; S.eye = 'determined'; S.free = true; S.stretch = 0.3;
      return finishDot(S, j, t);
    }
    // the ride: a bouncing cushion under him — along the bridge, the approach, up the cliff stair
    if (t < CUE.toriiT) {
      const R = tiboRide(t);
      const r = RIDE[j], f = [Math.sin(R.yaw), Math.cos(R.yaw)], rt = [Math.cos(R.yaw), -Math.sin(R.yaw)];
      S.pos = gp(R.pos[0] + rt[0] * r[0] + f[0] * r[1], R.pos[2] + rt[1] * r[0] + f[1] * r[1]);
      S.yaw = R.yaw;
      const b = bounce(t, 0.24, 0.05, j < 4 ? 0 : j * 0.21);
      S.lift = b.lift; S.squash = (j < 4 ? 0.86 : 1) * b.squash; S.stretch = b.stretch; S.lean = 0.25;
      S.eye = t > CUE.toriiT - 1.2 ? 'worried' : 'happy';
      if (t > CUE.toriiT - 0.8) S.sweat = 1;
      return finishDot(S, j, t);
    }
    // the torii: they set him down and slump, spent; then they trudge after him; each slam is a burst
    if (t < CUE.grab) {
      const lag = 0.4 + 0.12 * j, lateral = ((j % 3) - 1) * 0.3;
      const f = follow('T', t, lag, lateral);
      const R0 = tiboRide(CUE.toriiT - 0.01), r = RIDE[j];
      const f0 = [Math.sin(R0.yaw), Math.cos(R0.yaw)], rt0 = [Math.cos(R0.yaw), -Math.sin(R0.yaw)];
      const set = gp(R0.pos[0] + rt0[0] * r[0] + f0[0] * r[1], R0.pos[2] + rt0[1] * r[0] + f0[1] * r[1]);
      const k = sm(t, CUE.toriiT + 0.7, CUE.toriiT + 1.6);
      S.pos = lerp3(set, f.pos, k); S.yaw = f.yaw;
      const b = bounce(t, 0.4, 0.04, j * 0.29);
      S.lift = b.lift * k; S.squash = lerp(0.8, b.squash, k); S.eye = 'sleepy'; S.sweat = 1; S.lean = 0.1;
      for (const c of CUE.spam) { const bb = pulse(t, c + 0.05, c + 0.12, c + 0.3); S.lift += 0.18 * bb; S.stretch += 0.25 * bb; if (bb > 0.2) S.eye = 'happy'; }
      if (t > CUE.spam[0] && t < CUE.summit) { S.eye = 'determined'; const b2 = bounce(t, 0.2, 0.1, j * 0.29); S.lift = Math.max(S.lift, b2.lift); }
      if (t > CUE.summit) { const b3 = bounce(t, 0.26, 0.08, j * 0.29); S.lift = b3.lift; S.eye = 'angry'; S.sweat = 0; }
      return finishDot(S, j, t);
    }
    return finishDot(dotSummit(S, j, t), j, t);
  }
  function dotSummit(S, j, t) {
    if (t < CUE.tear) return summitCrew(S, 'dot', j, 2 * j + 1, t, follow('T', CUE.grab - 0.4, 0.35 + 0.1 * j, ((j % 3) - 1) * 0.3).pos);
    return afterTheft(S, 'dot', j, t);
  }

  const dotFills = Array.from({ length: ND }, () => null);
  function finishDot(S, j, t) {
    if (t < CUE.go) return S;
    if (t >= CUE.slamBig) { S.gaugeVis = 1 - sm(t, CUE.bloom + 1, CUE.bloom + 2.5); return S; }
    if (!dotFills[j]) dotFills[j] = refills('dot', j, (tt) => dotStateRaw(j, tt).pos);
    let g = gaugeOf(DOT_G, dotFills[j], t);
    if (t > CUE.dotsLow && t < CUE.dotsWake) g = Math.min(g, K([[CUE.dotsLow, 0.22], [CUE.dotsEmpty, 0.0]], t));
    if (t > CUE.drain && t < CUE.slamBig) g = Math.min(g, K([[CUE.drain, 0.45], [CUE.drain + 1.2, 0.0]], t));
    S.gauge = g;
    S.grey = Math.max(S.grey, 1 - smooth(0.0, 0.08, g));
    if (S.grey > 0.5 && t > CUE.dotsEmpty && t < CUE.dotsWake) { S.eye = 'closed'; S.zzz = 1; }
    for (const r of dotFills[j]) S.glow = Math.max(S.glow, pulse(t, r - 0.02, r + 0.08, r + 0.9));
    // the reset jolts them awake: a flash of light as the colour floods back
    S.glow = Math.max(S.glow, pulse(t, CUE.dotsWake - 0.05 + 0.03 * j, CUE.dotsWake + 0.1 + 0.03 * j, CUE.dotsWake + 0.9));
    S.gaugeVis = t > CUE.sunset ? 1 - sm(t, CUE.sunset, CUE.sunset + 1) : 1;
    return S;
  }
  function dotStateRaw(j, t) { const keep = dotFills[j]; dotFills[j] = []; const S = dotState(j, t); dotFills[j] = keep; return S; }

  // ---------------- apply ----------------
  const apply = (m, S) => {
    m.root.visible = S.vis !== false;
    if (!m.root.visible) return;
    m.pose(S);
  };
  return {
    bots, dots,
    update(t, w) {
      // Grok bots are 2D avatars: they face the viewer and show where their attention is by turning
      // (pseudo-3D) and sliding their eyes. Bias every upright member toward the camera; the leftover
      // angle becomes turn + look. (Lying, linked or toppled members keep their real orientation.)
      const cam = w?.camAt?.p;
      const faceCam = (S, k) => {
        if (!cam || S.vis === false || S.free || Math.abs(S.pitch) > 0.5 || Math.abs(S.roll) > 0.6) return S;
        const cy = Math.atan2(cam[0] - S.pos[0], cam[2] - S.pos[2]);
        let d = S.yaw - cy; while (d > PI) d -= TAU; while (d < -PI) d += TAU;
        S.yaw = cy + d * (1 - k);
        const tn = clamp(d * k / 1.2, -1, 1);
        S.turn = clamp((S.turn ?? 0) + tn, -1, 1);
        S.look = [clamp((S.look?.[0] ?? 0) + 0.8 * tn, -1, 1), S.look?.[1] ?? 0];
        return S;
      };
      for (let i = 0; i < NB; i++) apply(bots[i], faceCam(botState(i, t), 0.8));
      for (let j = 0; j < ND; j++) apply(dots[j], faceCam(dotState(j, t), 0.55));
    },
    botState, dotState, BC, dm,
  };
}
