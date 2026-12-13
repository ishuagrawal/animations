// s10_zoom · bars 22–24 (52.8–57.6 s) · Haiku discovers SUPER SPEED.
// Close-up: determined nod, crouch, launch at EV.zipStart, a 0.1 s blur-out, then a wide zigzag.
// Haiku reaches each flag's sand spot at EV.flagAttach[i] - 0.1 and the flag snaps back onto the string.
// Everything is a pure function of t (ghosts, speed lines and the path are recomputed, never stored).
import * as E from '../core/ease.js';
import { EV } from '../core/timeline.js';
import { flagSlot } from '../world/party.js';
import { walkPhase } from '../characters/clawd.js';

const { clamp } = E;
const LAUNCH = EV.zipStart;             // 54.0
const CUT = LAUNCH + 0.1;               // close-up holds 0.1 s while Haiku blurs out, then the wide cut
const ZIP_END = EV.zipEnd;              // 57.3
const DROP = LAUNCH + 0.25;             // the hat hangs in mid-air for 0.25 s, then falls
const DETERMINED = EV.determined;       // 53.1
const TOUCH = EV.flagAttach.map((t) => t - 0.1);
const SPOT = Array.from({ length: 14 }, (_, i) => flagSlot(i).groundPos); // [x,y,z] on the sand
const HOME = [0.1, 1.9];                // Haiku's close-up spot (x, z)
const EXIT = [6.6, 1.3];                // past the right edge of the wide frame
const OPUS = [-2.1, 0, 0.5];            // brief said (-1.6, 0.9): flags 5 and 9 lie under that spot
const SONNET = [1.5, 0, 1.0];
const HAT_Y0 = 0.56;                    // hat centre while still on the head
const HAT_REST = 0.141;                 // top-half centre when its rim rests on the sand (tilted 0.18)
const HAT_FALL = Math.sqrt((HAT_Y0 - HAT_REST) / 4.9);

// ---- Haiku's path. Pickups are fixed (flagSlot ground spots at EV.flagAttach - 0.1). Each leg between them is
// routed around the eggs, Opus and Sonnet by A* on a 5 cm grid, string-pulled to corners, timed by arc length.
// The keys are then smoothed by a C1 cubic Hermite, so heading and bank change smoothly.
const CELL = 0.05, GX0 = -5.5, GZ0 = -1.5, NX = 250, NZ = 150;
const blockedAt = (x, z) =>
  Math.hypot(x - 0.6, z + 0.35) < 0.5 ||                        // Fable egg base
  Math.hypot(x + 0.35, z - 0.1) < 0.45 ||                       // Haiku's egg (radius + Haiku's half-width + smoothing slack)
  (Math.abs(x - OPUS[0]) < 0.64 + 0.3 && Math.abs(z - OPUS[2]) < 0.4 + 0.22) ||
  (Math.abs(x - SONNET[0]) < 0.4 + 0.3 && Math.abs(z - SONNET[2]) < 0.25 + 0.22);
const OCC = new Uint8Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) OCC[j * NX + i] = blockedAt(GX0 + i * CELL, GZ0 + j * CELL) ? 1 : 0;
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function clearLine(a, b) {
  const n = Math.ceil(dist2(a, b) / 0.02);
  for (let k = 0; k <= n; k++) if (blockedAt(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)) return false;
  return true;
}
function astar(a, b) {
  const si = Math.round((a[0] - GX0) / CELL), sj = Math.round((a[1] - GZ0) / CELL);
  const gi = Math.round((b[0] - GX0) / CELL), gj = Math.round((b[1] - GZ0) / CELL);
  const g = new Float32Array(NX * NZ).fill(Infinity), came = new Int32Array(NX * NZ).fill(-1);
  const hp = [], hv = [];
  const push = (f, n) => {
    hp.push(f); hv.push(n);
    for (let i = hp.length - 1; i > 0;) { const p = (i - 1) >> 1; if (hp[p] <= hp[i]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; [hv[p], hv[i]] = [hv[i], hv[p]]; i = p; }
  };
  const pop = () => {
    const n = hv[0], lf = hp.pop(), lv = hv.pop();
    if (hp.length) {
      hp[0] = lf; hv[0] = lv;
      for (let i = 0;;) {
        let c = 2 * i + 1; if (c >= hp.length) break;
        if (c + 1 < hp.length && hp[c + 1] < hp[c]) c++;
        if (hp[i] <= hp[c]) break;
        [hp[i], hp[c]] = [hp[c], hp[i]]; [hv[i], hv[c]] = [hv[c], hv[i]]; i = c;
      }
    }
    return n;
  };
  const s = sj * NX + si, goal = gj * NX + gi;
  g[s] = 0; push(0, s);
  while (hp.length) {
    const cur = pop();
    if (cur === goal) break;
    const ci = cur % NX, cj = (cur / NX) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = ci + di, nj = cj + dj;
      if ((di === 0 && dj === 0) || ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue;
      const nn = nj * NX + ni;
      if (OCC[nn]) continue;
      const ng = g[cur] + (di && dj ? 1.414 : 1);
      if (ng < g[nn]) { g[nn] = ng; came[nn] = cur; push(ng + Math.hypot(ni - gi, nj - gj), nn); }
    }
  }
  if (came[goal] < 0 && goal !== s) return [a, b];
  const cells = [];
  for (let n = goal; n >= 0; n = came[n]) { cells.push([GX0 + (n % NX) * CELL, GZ0 + ((n / NX) | 0) * CELL]); if (n === s) break; }
  cells.reverse(); cells[0] = a; cells[cells.length - 1] = b;
  const out = [a];                       // string-pull: keep only the corners that are needed
  for (let i = 0; i < cells.length - 1;) {
    let j = cells.length - 1;
    while (j > i + 1 && !clearLine(cells[i], cells[j])) j--;
    out.push(cells[j]); i = j;
  }
  return out;
}
const NODES = [[LAUNCH, HOME[0], HOME[1]]];
for (let i = 0; i < 14; i++) NODES.push([TOUCH[i], SPOT[i][0], SPOT[i][2]]);
NODES.push([ZIP_END, EXIT[0], EXIT[1]]);
const KEYS = [NODES[0]];
for (let j = 0; j < NODES.length - 1; j++) {
  const [ta, xa, za] = NODES[j], [tb, xb, zb] = NODES[j + 1];
  const pts = astar([xa, za], [xb, zb]);
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + dist2(pts[k - 1], pts[k]));
  for (let k = 1; k < pts.length; k++) KEYS.push([ta + ((tb - ta) * cum[k]) / cum[cum.length - 1], pts[k][0], pts[k][1]]);
}
const VEL = KEYS.map((_, i) => {
  if (i === 0) return [0, 0];           // launch from a crouch
  const a = KEYS[Math.max(0, i - 1)], b = KEYS[Math.min(KEYS.length - 1, i + 1)];
  const dt = b[0] - a[0];
  return [(0.6 * (b[1] - a[1])) / dt, (0.6 * (b[2] - a[2])) / dt]; // 0.6: tangents hug the routed corners
});

/** Haiku's ground position [x, z] at global time t (holds the first/last key outside the zip). */
export function pathAt(t) {
  const last = KEYS.length - 1;
  if (t <= KEYS[0][0]) return [KEYS[0][1], KEYS[0][2]];
  if (t >= KEYS[last][0]) return [KEYS[last][1], KEYS[last][2]];
  let i = 0;
  while (i < last - 1 && t > KEYS[i + 1][0]) i++;
  const [t0, x0, z0] = KEYS[i], [t1, x1, z1] = KEYS[i + 1];
  const dt = t1 - t0, s = (t - t0) / dt, s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  const [vx0, vz0] = VEL[i], [vx1, vz1] = VEL[i + 1];
  return [
    h00 * x0 + h10 * dt * vx0 + h01 * x1 + h11 * dt * vx1,
    h00 * z0 + h10 * dt * vz0 + h01 * z1 + h11 * dt * vz1,
  ];
}
/** rotY (yaw): 0 faces +Z, so yaw = atan2(vx, vz). Clamped inside the zip window so it never snaps at the ends. */
function heading(t) {
  const tt = clamp(t, LAUNCH + 0.02, ZIP_END - 0.02);
  const a = pathAt(tt + 0.005), b = pathAt(tt - 0.005);
  return Math.atan2(a[0] - b[0], a[1] - b[1]);
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Unit velocity direction [x, z] at t. */
function velDir(t) {
  const a = pathAt(t + 0.01), b = pathAt(t - 0.01);
  const dx = a[0] - b[0], dz = a[1] - b[1], n = Math.hypot(dx, dz) || 1;
  return [dx / n, dz / n];
}

// Cumulative distance table (1 cm steps) so the leg cycle follows the distance travelled.
const DT = 0.01;
const DIST = [0];
for (let j = 1, n = Math.ceil((ZIP_END - LAUNCH) / DT) + 1; j < n; j++) {
  const a = pathAt(LAUNCH + (j - 1) * DT), b = pathAt(LAUNCH + j * DT);
  DIST.push(DIST[j - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
function travelled(t) {
  const f = (clamp(t, LAUNCH, ZIP_END) - LAUNCH) / DT;
  const i = Math.min(Math.floor(f), DIST.length - 2);
  return DIST[i] + (DIST[i + 1] - DIST[i]) * (f - i);
}

// ---- keyed curves (module level: no allocation per frame)
const SQ_PRE = E.track([[52.8, 0], [53.4, 0, 'inOutSine'], [LAUNCH, 0.25, 'inCubic']]);
const LEAN_PRE = E.track([[53.4, 0], [LAUNCH, 0.3, 'inCubic']]);
const SHIVER_PRE = E.track([[53.4, 0], [53.9, 0.55]]);
const ARM_PRE = E.track([[53.4, 0], [LAUNCH, -0.8, 'inCubic']]);
const SQ_LAUNCH = E.track([[LAUNCH - 0.01, 0.25], [LAUNCH + 0.05, -0.35, 'outCubic'], [LAUNCH + 0.35, -0.2, 'inOutSine']]);
const LEAN_ZIP = E.track([[LAUNCH, 0.3], [LAUNCH + 0.15, 0.4]]);
const BLUSH = E.track([[55.1, 0], [55.4, 0.9]]);
const GASP = E.track([[LAUNCH, 0], [LAUNCH + 0.06, -0.08, 'outCubic'], [LAUNCH + 0.6, 0]]);
const SHIVER_SONNET = E.track([[LAUNCH, 0], [LAUNCH + 0.1, 0.2]]);

/** Landing squash on each pickup, on top of the zip stretch. */
function squashZip(t) {
  let s = SQ_LAUNCH(t);
  for (let i = 0; i < 14; i++) s += 0.22 * E.wobble(t, TOUCH[i], 3.5, 6);
  return s;
}
/** A little hop on each pickup (0.1 m, 0.2 s), summed over the 14 touches. */
function pickupHop(t) {
  let h = 0;
  for (let i = 0; i < 14; i++) h += E.hop(t, TOUCH[i], TOUCH[i] + 0.2, 0.1);
  return h;
}
/** Overlapping arm kick on each pickup. */
function armKick(t) {
  let w = 0;
  for (let i = 0; i < 14; i++) w += E.wobble(t, TOUCH[i], 2.2, 4);
  return w;
}
/** Bank into turns: tilt follows the heading rate (clamped). */
const turnRate = (t) => wrap(heading(t + 0.02) - heading(t - 0.02)) / 0.04;

/** The full Haiku pose at global time t. Used for Haiku and (at earlier times) for the ghost afterimages. */
export function haikuPose(t) {
  if (t < LAUNCH) {
    return {
      pos: [HOME[0], 0, HOME[1]], rotY: 0,
      squash: SQ_PRE(t), lean: LEAN_PRE(t) + 0.12 * E.hop(t, 53.05, 53.35, 1), // resolute nod
      tilt: 0.035 * E.noise1(t * 0.9, 3), shiver: SHIVER_PRE(t), hat: true,
      legs: { phase: 0, amount: 0 },
      armL: { up: 0.1, fwd: ARM_PRE(t) }, armR: { up: 0.1, fwd: ARM_PRE(t - 0.04) },
      eyes: t < DETERMINED ? 'open' : 'focus', look: t < DETERMINED ? [0, -0.5] : [0, 0],
      blink: E.autoBlink(t, 3), mouth: 'none', blush: 0,
    };
  }
  const [x, z] = pathAt(t);
  const happy = t >= 55.1;
  const kick = armKick(t), kickR = armKick(t - 0.05); // the right arm lags by 0.05 s
  return {
    pos: [x, pickupHop(t), z], rotY: heading(t),
    squash: squashZip(t), lean: LEAN_ZIP(t), tilt: clamp(-0.03 * turnRate(t), -0.25, 0.25),
    shiver: 0.25, hat: false,
    legs: { phase: walkPhase(travelled(t) * 0.22, 0.55), amount: t < ZIP_END ? 1 : 0 }, // 0.22: keeps the leg cycle at ~13/s so 30 fps doesn't alias
    armL: { up: 0.45 + 0.35 * kick, fwd: -0.75 }, armR: { up: 0.45 + 0.35 * kickR, fwd: -0.75 },
    eyes: happy ? 'happy' : 'focus', look: [0, 0.1], blink: happy ? 0 : E.autoBlink(t, 3),
    mouth: t < 54.4 ? 'o' : t < 57.0 ? 'open' : 'smile', blush: BLUSH(t),
  };
}

/** Flag i: 0 on the sand, 1 on the string. Quartic ease-in so it stays low until Haiku arrives, then snaps. */
function flagK(t, attach) {
  const k = E.prog(t, attach - 0.25, attach);
  return k * k * k * k;
}
const FLAGS = new Array(14).fill(0);

/** Opus/Sonnet head yaw toward Haiku's position 0.1 s earlier, clamped to ±1.2 rad, eased in after the crouch. */
function watch(p, t) {
  const h = pathAt(t - 0.1);
  const dx = h[0] - p[0], dz = h[1] - p[2];
  return {
    yaw: clamp(Math.atan2(dx, dz), -1.2, 1.2) * E.smoothstep(53.1, 53.7, t),
    look: [clamp(dx / 3, -1, 1), 0],
  };
}

export default {
  id: 's10_zoom',
  update(ctx) {
    const { t, cast, world, emote, burst, cam } = ctx;

    // ---- afterimages: the same Haiku pose 0.03 … 0.24 s earlier (appear once the zip has begun)
    for (let k = 0; k < 8; k++) {
      const tg = t - 0.03 * (k + 1);
      if (tg < LAUNCH) continue; // stays hidden
      const gp = haikuPose(tg);
      gp.opacity = 0.45 + (0.06 - 0.45) * (k / 7);
      gp.blink = 0; gp.hat = false; gp.t = tg;
      cast.ghosts[k].pose(gp);
    }

    // ---- Haiku
    const hp = haikuPose(t);
    cast.haiku.pose(hp);
    const head = cast.haiku.anchor('head');
    if (t >= DETERMINED && t < DETERMINED + 0.6) emote('sparkle', DETERMINED, 0.6, [head[0] + 0.06, head[1] + 0.12, head[2]], 0.8, 4);

    // ---- Opus and Sonnet: frozen, wide-eyed, heads whipping to follow Haiku
    const shock = t >= LAUNCH;
    const wo = watch(OPUS, t), ws = watch(SONNET, t);
    cast.opus.pose({
      pos: OPUS, rotY: wo.yaw, squash: GASP(t), look: wo.look,
      eyes: shock ? 'wide' : 'open', blink: E.autoBlink(t, 1), mouth: shock ? 'o' : 'none',
      armL: { up: 0.3, fwd: 0 }, armR: { up: 0.3, fwd: 0 },
    });
    cast.sonnet.pose({
      pos: SONNET, rotY: ws.yaw, squash: GASP(t), look: ws.look, shiver: shock ? SHIVER_SONNET(t) : 0,
      eyes: shock ? 'wide' : 'open', blink: E.autoBlink(t, 2), mouth: shock ? 'o' : 'none',
      armL: { up: 0.3, fwd: 0 }, armR: { up: 0.3, fwd: 0 },
    });
    if (t >= LAUNCH && t < LAUNCH + 0.8) {
      const oh = cast.opus.anchor('head'), sh = cast.sonnet.anchor('head');
      emote('bang', LAUNCH, 0.8, [oh[0], oh[1] + 0.25, oh[2]], 1.4, 5);
      emote('bang', LAUNCH, 0.8, [sh[0], sh[1] + 0.2, sh[2]], 1.0, 6);
    }

    // ---- the hat: stays hanging where Haiku was, then drops and rests on the sand (s11 picks it up)
    if (t >= LAUNCH) {
      const tau = Math.max(0, t - DROP);
      const k = Math.min(tau, HAT_FALL) / HAT_FALL;
      let y = Math.max(HAT_REST, HAT_Y0 - 4.9 * tau * tau);
      y += 0.03 * Math.abs(E.wobble(t, DROP + HAT_FALL, 3, 9)); // small bounce on landing
      world.hEgg.top = { attached: false, pos: [HOME[0], y, HOME[1]], rot: [0, 4 * Math.min(tau, HAT_FALL), 0.18 * k] };
    }

    // ---- flags: 0 -> 1 over 0.25 s, ending at EV.flagAttach[i]
    for (let i = 0; i < 14; i++) FLAGS[i] = flagK(t, EV.flagAttach[i]);
    world.bunting.visible = true;
    world.bunting.raise = 1;
    world.bunting.flags = FLAGS;
    world.wind = 0.25 + 0.7 * E.window01(t, LAUNCH, ZIP_END + 0.5, 0.25, 0.6);

    // ---- FX
    if (t >= LAUNCH && t < LAUNCH + 1.0) {
      burst({ type: 'dust', t0: LAUNCH, pos: [HOME[0], 0.03, HOME[1]], count: 34, seed: 7, dur: 1.0, dir: [0, 0.4, 1.0], spread: 0.6, scale: 1.3 });
      burst({ type: 'sand', t0: LAUNCH, pos: [HOME[0], 0.02, HOME[1]], count: 40, seed: 8, dur: 1.0, dir: [0, 0.5, 1.2], spread: 0.7, scale: 1.0 });
    }
    for (let i = 0; i < 14; i++) {
      if (t < TOUCH[i] || t >= TOUCH[i] + 0.5) continue;
      const v = velDir(TOUCH[i]);
      burst({ type: 'sand', t0: TOUCH[i], pos: [SPOT[i][0], 0.02, SPOT[i][2]], count: 8, seed: 200 + i, dur: 0.5, dir: [-v[0] * 0.8, 0.6, -v[1] * 0.8], spread: 0.3, scale: 0.9 });
    }
    if (t >= LAUNCH && t < ZIP_END + 0.2) {
      // speed-line stream: one short item per frame, trailing the body (quantised t0 so it is stable per frame)
      const fr = Math.floor(t * 30);
      for (let m = 0; m < 6; m++) {
        const t0 = (fr - m) / 30;
        if (t0 < LAUNCH) continue;
        const p = pathAt(t0), v = velDir(t0);
        burst({ type: 'speedlines', t0, pos: [p[0], 0.2, p[1]], count: 4, seed: fr - m, dur: 0.22, dir: [-v[0] * 2.5, 0, -v[1] * 2.5], spread: 0.15, scale: 1 });
      }
    }

    // ---- camera: close (with a whisper of handheld) → 0.1 s later a hard cut to a wide that pans with Haiku
    if (t < CUT) {
      cam({
        pos: [0.2 + 0.008 * E.noise1(t * 2.3, 1), 0.38 + 0.006 * E.noise1(t * 1.9, 2), 3.75 + 0.01 * E.noise1(t * 1.4, 3)],
        target: [0.1, 0.32, 1.9], fov: 24,
      });
    } else {
      let px = 0;
      for (let s = 0; s < 8; s++) px += pathAt(t - 0.8 + 0.1 * s)[0] / 8; // smoothed pan
      cam({ pos: [0, 2.6, 7.5], target: [0.2 * clamp(px, -3, 3), 0.6, 1.0], fov: 38 }); // light pan: keeps Opus in frame
    }
  },
};
