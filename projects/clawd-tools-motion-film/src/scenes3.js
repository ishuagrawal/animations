// Scenes 20–end: Claude Platform, connectors, the model family, a team of Clawds, the hero turn,
// the app icon bursting into spokes, two lines of text and the logo.
import { CX, CY, C, TAU, clamp, lerp, prog, E, ramp, win, hit, mix, alpha, rnd, text, measure, rr, box, circle, line, xf, withAlpha } from './kit.js';
import { spark, lockup, LOCK, clawd, clawd3d, icon, SPARK_RAYS } from './parts.js';
import { HALF, BEAT, STEP, BAR } from './timeline.js';
import { SEED, PX } from './scenes2.js';

const CARD_SHADOW = { blur: 50, y: 16, a: 0.11 };
const PALETTE = [C.clay, C.sky, C.olive, C.fig, C.kraft, '#827DBD', C.clay, '#629987', C.sky, '#F0AC54', C.fig, C.olive];

// ---- 20 · Claude Platform ---------------------------------------------------------------
const CODE = [
  [['model', C.ink3], [': ', C.ink3], ['"claude-fable-5-1"', C.clayDeep]],
  [['max_tokens', C.ink3], [': ', C.ink3], ['1024', '#3F74AD']],
  [['messages', C.ink3], [': [', C.ink3], ['"hello"', C.clayDeep], [']', C.ink3]],
];
export function api(ctx, lt) {
  const open = ramp(lt, 0, 0.36, E.snap), close = ramp(lt, 1.26, 1.56, E.inOutCubic), gap = 248 * open * (1 - close);
  const ba = ramp(lt, 0, 0.1) * (1 - ramp(lt, 1.46, 1.56));
  circle(ctx, CX, CY, SEED, { fill: C.clay, a: Math.max(1 - ramp(lt, 0.02, 0.14), ramp(lt, 1.44, 1.56)) });
  const sq = 1 + 0.08 * hit(lt, 0, 0.3);
  for (const side of [-1, 1]) {
    xf(ctx, CX + side * gap, CY, [sq, 1 / sq], 0, () => text(ctx, side < 0 ? '{' : '}', CX + side * gap, CY + 78, { fam: 'mono', size: 236, color: C.ink, align: 'center', a: ba }));
  }
  const ca = (1 - close * 1.6);
  withAlpha(ctx, clamp(ca), () => xf(ctx, CX, CY, [clamp(1 - close), 1], 0, () => {
    text(ctx, 'POST /v1/messages', CX - 176, CY - 82, { fam: 'mono', size: 15, color: C.ink4, a: ramp(lt, 0.2, 0.36) });
    CODE.forEach((parts, k) => {
      const t0 = 0.3 + k * STEP, total = parts.reduce((n, p) => n + p[0].length, 0);
      let shown = Math.round(prog(lt, t0, t0 + 0.26) * total), x = CX - 176;
      for (const [s, col] of parts) { const part = s.slice(0, Math.max(0, shown)); shown -= s.length; if (!part) break; x += text(ctx, part, x, CY - 30 + k * 40, { fam: 'mono', size: 23, color: col }); }
    });
  }));
}

// ---- 21 · connectors ---------------------------------------------------------------------
const NODES = [['mail', C.sand], ['calendar', C.cactus], ['db', C.heather], ['branch', '#EBDBBC'], ['folder', '#C5D3E0'], ['chat', '#EBCECE'], ['shield', '#CED6BF'], ['flask', '#E5CADA']];
export function connect(ctx, lt) {
  const fold = ramp(lt, 1.28, 1.58, E.inCubic), hub = E.outBack(prog(lt, 0, 0.32), 1.6) * (1 - fold);
  const rot = 0.22 * lt + fold * 1.4;
  NODES.forEach(([name, tint], i) => {
    const t0 = 0.16 + i * (STEP / 2), p = E.outBack(prog(lt, t0, t0 + 0.3), 1.6) * (1 - fold);
    if (p <= 0.001) return;
    const ang = -Math.PI / 2 + (i / NODES.length) * TAU + rot, R = 238 * lerp(0.4, 1, clamp(p)) * (1 - fold * 0.2);
    const x = CX + Math.cos(ang) * R, y = CY + Math.sin(ang) * R;
    line(ctx, CX + Math.cos(ang) * 60, CY + Math.sin(ang) * 60, x - Math.cos(ang) * 42, y - Math.sin(ang) * 42, C.ink4, 1.6, 0.7 * clamp(p));
    // a request runs out to each tool and the answer runs back
    const u = prog(lt, BEAT + i * 0.04, BEAT + i * 0.04 + 0.42);
    if (u > 0 && u < 1) { const k = Math.sin(u * Math.PI), rr0 = lerp(64, R - 46, k); circle(ctx, CX + Math.cos(ang) * rr0, CY + Math.sin(ang) * rr0, 6, { fill: C.clay }); }
    const s = clamp(p * 1.1);
    circle(ctx, x, y, 42 * s, { fill: tint, shadow: { blur: 22, y: 8, a: 0.1 } });
    icon(ctx, name, x, y, 40 * s, { color: C.ink2, lw: 1.3 });
  });
  const hr = lerp(SEED, 60, clamp(hub));
  circle(ctx, CX, CY, hr, { fill: mix(C.clay, C.white, clamp(hub * 1.3)), shadow: { blur: 30, y: 10, a: 0.12 * clamp(hub) } });
  spark(ctx, CX, CY, 70 * clamp(hub), { rot: lt * 0.5 });
}

// ---- 22 · the model family ---------------------------------------------------------------
const MODELS = ['Fable 5.1', 'Opus 5.5', 'Sonnet 5.5', 'Haiku 4.5'];
const MENU = { w: 380, h: 300, r: 24 };
export function models(ctx, lt) {
  const open = ramp(lt, 0, 0.32, E.snap), fold = ramp(lt, 1.26, 1.58, E.inOutCubic);
  const w = lerp(lerp(SEED * 2, MENU.w, open), PX, fold), h = lerp(lerp(SEED * 2, MENU.h, open), PX, fold);
  box(ctx, CX, CY, w, h, lerp(lerp(SEED, MENU.r, open), 0, fold), { fill: mix(C.clay, C.white, ramp(lt, 0.02, 0.2) * (1 - ramp(lt, 1.3, 1.5))), shadow: { ...CARD_SHADOW, a: CARD_SHADOW.a * open * (1 - fold) } });
  const a = ramp(lt, 0.12, 0.3) * (1 - ramp(lt, 1.2, 1.32));
  // the selection climbs the family on sixteenths: Haiku, Sonnet, Opus, Fable
  const steps = [STEP, 2 * STEP, 3 * STEP, 4 * STEP];
  let pos = 3;
  steps.forEach((t0, k) => { if (k > 0) pos -= ramp(lt, t0, t0 + 0.12, E.outCubic); });
  const T0 = CY - MENU.h / 2 + 22, RH = 64;
  withAlpha(ctx, a, () => {
    box(ctx, CX, T0 + RH / 2 + pos * RH, MENU.w - 28, RH - 8, 14, { fill: C.ivory3 });
    MODELS.forEach((m, k) => {
      const y = T0 + RH / 2 + k * RH, on = clamp(1 - Math.abs(pos - k) * 1.6);
      spark(ctx, CX - MENU.w / 2 + 50, y, [30, 25, 21, 17][k], { color: mix(C.ink4, C.clay, on) });
      text(ctx, m, CX - MENU.w / 2 + 82, y + 1, { size: 27, wght: lerp(430, 560, on), color: mix(C.ink3, C.ink, on), base: 'middle' });
      icon(ctx, 'check', CX + MENU.w / 2 - 50, y, 26, { color: C.ink, lw: 1.8, a: on });
    });
  });
}

// ---- 23–24 · a team of Clawds ------------------------------------------------------------
const STAGE_T = [0, 2 * STEP, BEAT, 6 * STEP];
const PXS = [27, 18, 14.5, 12.5], DXS = [300, 300, 268, 244], DYS = [205, 205, 205, 186];
function staged(arr, lt) { let v = arr[0]; for (let k = 1; k < 4; k++) v = lerp(v, arr[k], ramp(lt, STAGE_T[k] - 0.02, STAGE_T[k] + 0.3, E.snap)); return v; }
export function team(ctx, lt) {
  const join = ramp(lt, 2.96, 3.3, E.inOutCubic);
  const px = staged(PXS, lt), dx = staged(DXS, lt), dy = staged(DYS, lt);
  const first = E.outBack(prog(lt, 0.02, 0.34), 1.7);
  if (lt < 0.14) box(ctx, CX, CY, PX, PX, 0, { fill: C.clay, a: 1 - ramp(lt, 0.04, 0.14) });
  const zoom = lerp(1.05, 1, ramp(lt, 1.2, 2.9, E.inOutQuad));
  xf(ctx, CX, CY, zoom, 0, () => {
    for (let r = -2; r <= 2; r++) for (let c = -4; c <= 4; c++) {
      const st = r === 0 && c === 0 ? 0 : r === 0 && Math.abs(c) === 1 ? 1 : Math.abs(r) <= 1 && Math.abs(c) <= 1 ? 2 : 3;
      const t0 = STAGE_T[st] + (st === 3 ? (Math.abs(c) + Math.abs(r)) * 0.035 : 0);
      const out = st === 0 ? 1 : ramp(lt, t0, t0 + 0.3, E.snap);
      if (out <= 0) continue;
      // each newcomer slides out from the neighbour it was copied from
      const pc = st === 1 ? 0 : st === 2 ? c : clamp(c, -1, 1) , pr = st === 3 ? clamp(r, -1, 1) : 0;
      const gx = lerp(pc, c, out), gy = lerp(pr, r, out);
      const k = (c + 4) + (r + 2) * 9, ph = (c + r) * 0.16;
      const bob = lt > 1.5 ? Math.max(0, Math.sin(TAU * (lt * 1.2 - ph))) * ramp(lt, 1.5, 1.8) * (1 - join) : 0;
      const x = CX + gx * dx, y = CY + gy * dy - bob * px * 0.9;
      // at the end the team pops away from the outside in, leaving the one in the middle
      const tOut = 2.78 + (6 - Math.abs(c) - Math.abs(r)) * 0.035, away = st === 0 ? 1 : 1 - ramp(lt, tOut, tOut + 0.16, E.inCubic);
      if (away <= 0.001) continue;
      const a = st === 0 ? 1 : clamp(out * 3);
      const blink = win(lt, 1.0 + rnd(k, 1) * 1.8, 1.12 + rnd(k, 1) * 1.8, 0.05, 0.05);
      clawd(ctx, x, y, st === 0 ? lerp(px * first, PX, join) : px * away, { a, blink, squash: 1 + bob * 0.06, armL: -bob * 0.9, armR: -bob * 0.9 * (k % 2) });
      // status above each one: working, then done, in a sweep
      const td = 1.9 + (c + 4 + (r + 2)) * 0.07, sa = ramp(lt, 1.5 + rnd(k, 5) * 0.2, 1.7 + rnd(k, 5) * 0.2) * (1 - ramp(lt, 2.68, 2.78)) * a;
      if (sa > 0) {
        const sy = y - px * 5.6, done = ramp(lt, td, td + 0.12), pop = 1 + 0.5 * hit(lt, td, 0.25);
        withAlpha(ctx, sa, () => {
          if (done < 1) withAlpha(ctx, 1 - done, () => { const f = lt * 9 + k; ctx.strokeStyle = C.clay; ctx.lineWidth = px * 0.2; ctx.lineCap = 'round'; for (let j = 0; j < 3; j++) { const an = f * 0.35 + (j * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(x - Math.cos(an) * px * 0.55, sy - Math.sin(an) * px * 0.55); ctx.lineTo(x + Math.cos(an) * px * 0.55, sy + Math.sin(an) * px * 0.55); ctx.stroke(); } });
          if (done > 0) { circle(ctx, x, sy, px * 0.78 * pop, { fill: C.olive, a: done }); ctx.beginPath(); ctx.moveTo(x - px * 0.34, sy + px * 0.02); ctx.lineTo(x - px * 0.08, sy + px * 0.27); ctx.lineTo(x + px * 0.36, sy - px * 0.24); ctx.strokeStyle = alpha('#F7F4EC', done); ctx.lineWidth = px * 0.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
        });
      }
    }
  });
}

// ---- 25 · hero turn (the toy on the sweep) -------------------------------------------------
export function hero(ctx, lt) {
  const u = prog(lt, 0.04, 1.6), env = Math.pow(Math.sin(Math.PI * u), 0.75);
  const yaw = TAU * E.inOutCubic(prog(lt, 0.1, 1.52)), pitch = 0.4 * env;
  const jump = Math.sin(Math.PI * prog(lt, 0.0, 0.42)) * 1.1;
  clawd3d(ctx, CX, CY + 10 * env, PX * (1 + 0.24 * env), { yaw, pitch, shadow: env, lift: jump, eyeH: 1 + 0.5 * env, blink: win(lt, 1.36, 1.48, 0.05, 0.05) });
}

// ---- 26 · app icon → spokes --------------------------------------------------------------
const SPOKE = { n: 12, r: 252, len: 98, w: 22, spin: 0.9 };
function spokes(ctx, r, len, w, rot, a = 1) {
  if (a <= 0.003 || len <= 0.5) return;
  withAlpha(ctx, a, () => SPARK_RAYS.forEach((ray, i) => {
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(ray.ang + rot);
    rr(ctx, r - len / 2, -w / 2, len, w, w / 2); ctx.fillStyle = PALETTE[i]; ctx.fill(); ctx.restore();
  }));
}
export function icon26(ctx, lt) {
  const sq = ramp(lt, 0, 0.34, E.inOutCubic), burst = lt - BEAT;
  const out = ramp(lt, BEAT, BEAT + 0.5, E.outQuart);
  spokes(ctx, lerp(30, SPOKE.r, out), lerp(20, SPOKE.len, out), lerp(8, SPOKE.w, out), SPOKE.spin * Math.max(0, burst), ramp(lt, BEAT, BEAT + 0.08));
  const ks = burst < 0 ? 1 : (1 + 0.1 * hit(lt, BEAT, 0.12)) * (1 - ramp(lt, BEAT + 0.04, BEAT + 0.34, E.inCubic));
  if (ks > 0.001) xf(ctx, CX, CY, ks, 0, () => {
    clawd(ctx, CX, CY, PX, { a: 1 - ramp(lt, 0.08, 0.26), squash: 1 - 0.1 * sq });
    box(ctx, CX, lerp(CY - PX, CY, sq), lerp(8 * PX, 240, sq), lerp(6 * PX, 240, sq), lerp(0, 56, sq), { fill: C.clay, shadow: { blur: 40, y: 14, a: 0.14 * sq } });
    withAlpha(ctx, 1 - ramp(lt, 0.04, 0.2), () => { ctx.fillStyle = '#0E0E0D'; ctx.fillRect(CX - 3 * PX, CY - 3 * PX, PX, PX); ctx.fillRect(CX + 2 * PX, CY - 3 * PX, PX, PX); });
    spark(ctx, CX, CY, 166, { color: '#F7EEE6', grow: E.outBack(prog(lt, 0.28, 0.62), 1.7), rot: -1 * (1 - ramp(lt, 0.28, 0.8, E.outCubic)), a: 1 - ramp(lt, BEAT, BEAT + 0.1) });
  });
}
export { icon26 as icon };

// ---- 27 · spokes ---------------------------------------------------------------------------
export function spokesOut(ctx, lt) {
  const thin = ramp(lt, 0.06, 0.8, E.inOutCubic), pull = ramp(lt, 0.84, 1.42, E.inCubic);
  const rot = SPOKE.spin * (HALF - BEAT) + SPOKE.spin * lt + 1.6 * pull * pull;
  spokes(ctx, lerp(SPOKE.r, 300, ramp(lt, 0, 0.8, E.outCubic)) * (1 - pull), lerp(SPOKE.len, 190, thin) * (1 - pull), lerp(SPOKE.w, 3.5, thin), rot, 1 - ramp(lt, 1.3, 1.42));
}
export { spokesOut as spokes };

// ---- 28–31 · two lines ---------------------------------------------------------------------
function quiet(ctx, lt, s) {
  const a = ramp(lt, 0.22, 0.9, E.inOutQuad) * (1 - ramp(lt, BAR - 0.62, BAR - 0.12, E.inOutQuad));
  text(ctx, s, CX, CY + 12 + (1 - ramp(lt, 0.22, 1.1, E.outCubic)) * 6, { fam: 'serif', size: 42, wght: 400, color: C.ink2, align: 'center', a });
}
export const line1 = (ctx, lt) => quiet(ctx, lt, 'Give people a thinking partner.');
export const line2 = (ctx, lt) => quiet(ctx, lt, 'And they’ll solve remarkable problems.');

// ---- 32 · logo ------------------------------------------------------------------------------
export function logo(ctx, lt) {
  const hgt = 84, s = hgt / LOCK.h, left = CX - (LOCK.w * s) / 2, sx = left + 16 * s, sy = CY;
  const size = 32 * s * 1.03, done = ramp(lt, 0.9, 1.1);
  // the spark unfolds ray by ray, then hands over to the official lockup drawing
  spark(ctx, sx + (8.18 * size) / 248, sy + (5.16 * size) / 248, size, {
    a: (1 - done) * ramp(lt, 0, 0.06), grow: lerp(0.4, 1, ramp(lt, 0, 0.3, E.outCubic)), rot: -1.2 * (1 - ramp(lt, 0, 0.9, E.outQuart)),
    rays: (i) => E.outBack(prog(lt, 0.02 + i * 0.03, 0.42 + i * 0.03), 1.8),
  });
  lockup(ctx, CX, CY, hgt, { sparkA: done, wordA: 0 });
  const wa = ramp(lt, 0.3, 0.95, E.inOutQuad);
  if (wa > 0) { ctx.save(); ctx.translate(-(1 - ramp(lt, 0.3, 1.1, E.outCubic)) * 14, 0); lockup(ctx, CX, CY, hgt, { sparkA: 0, wordA: wa }); ctx.restore(); }
}
