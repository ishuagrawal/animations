// Scenes 10–19: Claude Code (prompt → work → tasks → Clawd → laptop → hop), then the breakdown:
// Claude in Chrome, Claude for Excel, Claude for PowerPoint, @Claude in Slack.
import { CX, CY, C, TAU, clamp, lerp, prog, E, ramp, win, hit, mix, alpha, rnd, text, measure, rr, box, circle, line, xf, withAlpha, shadowOn, shadowOff, floorShadow } from './kit.js';
import { spark, clawd, clawd3d, icon, pointer, trafficLights, CLAWD_CELLS } from './parts.js';
import { HALF, BEAT, STEP } from './timeline.js';
import { WIN } from './scenes1.js';

const CARD_SHADOW = { blur: 50, y: 16, a: 0.11 };
export const CHECK = { r: 70 };
export const PX = 34;                                 // Clawd's pixel size at rest
export const PTR = { x: CX - 24, y: CY - 14, size: 62 };
export const BRW = { w: 760, h: 470, r: 18 };
export const SLIDE = { w: 420, h: 236, r: 16 };
export const SEED = 12;                               // the clay dot scenes hand to each other

// ---- terminal -----------------------------------------------------------------------------
const TX = { fg: '#F0EEE6', dim: '#8E8D86', rule: '#4B4A46', green: '#86C07F', add: '#22402A', del: '#4C2422', addFg: '#B9E0B3', delFg: '#F0B8B2' };
const L = CX - WIN.w / 2, T = CY - WIN.h / 2, R = CX + WIN.w / 2;
const mono = (ctx, s, x, y, o = {}) => text(ctx, s, x, y, { fam: 'mono', size: 19, color: TX.fg, ...o });
function termWindow(ctx, dark, o = {}) {
  const { w = WIN.w, h = WIN.h, r = WIN.r, fill } = o;
  box(ctx, CX, CY, w, h, r, { fill: fill || mix(C.white, C.dark2, dark), shadow: { ...CARD_SHADOW, a: lerp(CARD_SHADOW.a, 0.2, dark) } });
}
function clipWin(ctx, fn, top = 50) { ctx.save(); rr(ctx, L, T + top, WIN.w, WIN.h - top, 0); ctx.clip(); fn(); ctx.restore(); }
function chevron(ctx, x, y, s, color, a = 1) {
  withAlpha(ctx, a, () => { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.9, y); ctx.lineTo(x, y + s); ctx.strokeStyle = color; ctx.lineWidth = s * 0.42; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); });
}
// Claude Code's spinner cycles · ✢ ✳ ✶ ✻ ✽ — drawn here as a star whose arms grow and thin
function spinner(ctx, x, y, s, lt, color = C.clay) {
  const f = Math.floor(lt / 0.11) % 6, arms = [4, 4, 6, 6, 8, 8][f], len = [0.25, 0.7, 0.85, 1, 1, 0.8][f];
  ctx.strokeStyle = color; ctx.lineWidth = s * [0.5, 0.26, 0.24, 0.3, 0.2, 0.34][f]; ctx.lineCap = 'round';
  for (let i = 0; i < arms / 2; i++) { const a = (i / (arms / 2)) * Math.PI + (f % 2 ? 0.3 : 0); ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * s * len, y - Math.sin(a) * s * len); ctx.lineTo(x + Math.cos(a) * s * len, y + Math.sin(a) * s * len); ctx.stroke(); }
}
const PROMPT = 'fix the flaky checkout test';
function header(ctx, a, dy = 0) {
  withAlpha(ctx, a, () => {
    clawd(ctx, L + 64, T + 104 + dy, 5.4);
    mono(ctx, 'Claude Code', L + 114, T + 99 + dy, { wght: 600 });
    mono(ctx, 'v2.1.289', L + 114 + measure(ctx, 'Claude Code ', { fam: 'mono', size: 19, wght: 600 }), T + 99 + dy, { color: TX.dim });
    mono(ctx, 'Fable 5.1 · ~/acme/checkout', L + 114, T + 126 + dy, { color: TX.dim, size: 17 });
  });
}
function promptBox(ctx, y, chars, a, cursorOn, drawn = 1) {
  withAlpha(ctx, a, () => {
    line(ctx, L + 28, y, L + 28 + (WIN.w - 56) * drawn, y, TX.rule, 1.5, 1, 'butt');
    line(ctx, L + 28, y + 54, L + 28 + (WIN.w - 56) * drawn, y + 54, TX.rule, 1.5, 1, 'butt');
    chevron(ctx, L + 36, y + 27, 7.5, TX.fg, drawn);
    const tw = mono(ctx, PROMPT.slice(0, chars), L + 60, y + 34, { size: 20 });
    if (cursorOn) { ctx.fillStyle = TX.fg; ctx.fillRect(L + 61 + tw, y + 15, 11, 25); }
    mono(ctx, '? for shortcuts', L + 30, y + 82, { size: 15, color: TX.dim, a: drawn });
  });
}

// ---- 10 · prompt -------------------------------------------------------------------------
export function prompt(ctx, lt) {
  termWindow(ctx, ramp(lt, 0, 0.22, E.outCubic));
  trafficLights(ctx, L + 30, T + 28, 7);
  header(ctx, ramp(lt, 0.14, 0.34), (1 - ramp(lt, 0.14, 0.4, E.outCubic)) * 10);
  const n = Math.round(prog(lt, 0.42, 1.34) * PROMPT.length);
  promptBox(ctx, T + 176, n, ramp(lt, 0.2, 0.4), n < PROMPT.length || Math.floor(lt / 0.2) % 2 === 0, ramp(lt, 0.2, 0.55, E.outCubic));
}

// ---- 11 · work ---------------------------------------------------------------------------
const DIFF = [['12', '-', '  await sleep(2000)', 'del'], ['12', '+', '  await order.settled()', 'add'], ['13', '+', '  expect(order.total).toBe(42)', 'add']];
function workBody(ctx, lt, dy = 0, a = 1) {
  withAlpha(ctx, a, () => {
    // the prompt, now history
    box(ctx, CX, T + 82 + dy, WIN.w - 44, 34, 6, { fill: '#2C2B28' });
    chevron(ctx, L + 36, T + 82 + dy, 6.5, TX.dim);
    mono(ctx, PROMPT, L + 58, T + 88 + dy, { size: 18, color: '#C9C7BE' });
    if (lt < 0.6) {
      const sa = ramp(lt, 0.16, 0.26);
      withAlpha(ctx, sa, () => {
        spinner(ctx, L + 38, T + 128 + dy, 8, lt);
        const w = mono(ctx, 'Cogitating…', L + 58, T + 135 + dy, { color: C.clay });
        mono(ctx, '(esc to interrupt)', L + 70 + w, T + 135 + dy, { color: TX.dim, size: 16 });
      });
    } else {
      circle(ctx, L + 38, T + 128 + dy, 5.5, { fill: TX.green });
      const w = mono(ctx, 'Update', L + 58, T + 135 + dy, { wght: 600 });
      mono(ctx, '(checkout.test.ts)', L + 58 + w, T + 135 + dy);
    }
    DIFF.forEach(([num, sign, code, kind], k) => {
      const t0 = 0.72 + k * (STEP / 2), g = ramp(lt, t0, t0 + 0.2, E.outQuart), y = T + 168 + k * 30 + dy;
      if (g <= 0) return;
      withAlpha(ctx, g, () => {
        rr(ctx, L + 52, y - 15, (WIN.w - 82) * g, 30, 0); ctx.fillStyle = kind === 'add' ? TX.add : TX.del; ctx.fill();
        mono(ctx, num, L + 66, y + 6, { size: 16, color: TX.dim });
        mono(ctx, sign, L + 100, y + 6, { size: 17, color: kind === 'add' ? TX.addFg : TX.delFg });
        mono(ctx, code, L + 112, y + 6, { size: 17, color: kind === 'add' ? TX.addFg : TX.delFg });
      });
    });
    const b = ramp(lt, 1.14, 1.24);
    withAlpha(ctx, b, () => {
      circle(ctx, L + 38, T + 284 + dy, 5.5, { fill: lt > 1.38 ? TX.green : TX.dim });
      const w = mono(ctx, 'Bash', L + 58, T + 291 + dy, { wght: 600 });
      mono(ctx, '(npm test)', L + 58 + w, T + 291 + dy);
    });
    withAlpha(ctx, ramp(lt, 1.36, 1.46), () => {
      ctx.beginPath(); ctx.moveTo(L + 62, T + 306 + dy); ctx.lineTo(L + 62, T + 318 + dy); ctx.lineTo(L + 74, T + 318 + dy); ctx.strokeStyle = TX.dim; ctx.lineWidth = 1.5; ctx.stroke();
      mono(ctx, '48 passed', L + 84, T + 324 + dy, { size: 17, color: TX.green });
    });
  });
}
export function work(ctx, lt) {
  termWindow(ctx, 1);
  trafficLights(ctx, L + 30, T + 28, 7);
  const up = ramp(lt, 0, 0.3, E.snap);
  clipWin(ctx, () => {
    header(ctx, 1 - ramp(lt, 0, 0.16), -up * 120);
    promptBox(ctx, T + 176 - up * 120, PROMPT.length, 1 - ramp(lt, 0.02, 0.2), false);
    workBody(ctx, lt, (1 - up) * 26, ramp(lt, 0.06, 0.26));
  });
}

// ---- 12 · tasks → check -----------------------------------------------------------------
const TODO = [['Reproduce the flake', 2 * STEP], ['Fix the race in checkout', 3 * STEP], ['Run the suite', 4 * STEP]];
function bigCheck(ctx, cx, cy, s, draw, color = '#F7F4EC', lw = 13) {
  if (draw <= 0) return;
  const pts = [[-0.42, 0.02], [-0.12, 0.32], [0.44, -0.3]].map(([x, y]) => [cx + x * s, cy + y * s]);
  const d1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), d2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]), tot = d1 + d2, d = draw * tot;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  if (d <= d1) ctx.lineTo(lerp(pts[0][0], pts[1][0], d / d1), lerp(pts[0][1], pts[1][1], d / d1));
  else { ctx.lineTo(pts[1][0], pts[1][1]); const u = (d - d1) / d2; ctx.lineTo(lerp(pts[1][0], pts[2][0], u), lerp(pts[1][1], pts[2][1], u)); }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
}
export function tasks(ctx, lt) {
  const fold = ramp(lt, 1.08, 1.46, E.inOutCubic);
  const w = lerp(WIN.w, CHECK.r * 2, fold), h = lerp(WIN.h, CHECK.r * 2, fold), r = lerp(WIN.r, CHECK.r, fold);
  box(ctx, CX, CY, w, h, r, { fill: mix(C.dark2, C.olive, ramp(lt, 1.12, 1.4)), shadow: { ...CARD_SHADOW, a: lerp(0.2, 0.12, fold) } });
  const ca = 1 - ramp(lt, 1.04, 1.16);
  trafficLights(ctx, L + 30, T + 28, 7, ca);
  const swap = ramp(lt, 0, 0.24, E.snap);
  clipWin(ctx, () => {
    workBody(ctx, 9, -swap * 60, (1 - ramp(lt, 0, 0.14)) * ca);
    withAlpha(ctx, ramp(lt, 0.08, 0.26) * ca, () => {
      mono(ctx, 'Tasks', L + 34, T + 98 + (1 - swap) * 30, { size: 16, color: TX.dim });
      TODO.forEach(([label, t0], k) => {
        const y = T + 146 + k * 52 + (1 - swap) * 30, done = ramp(lt, t0, t0 + 0.16, E.outCubic), pop = 1 + 0.25 * hit(lt, t0, 0.22);
        xf(ctx, L + 46, y, pop, 0, () => {
          box(ctx, L + 46, y, 24, 24, 6, { stroke: TX.dim, lw: 1.8, a: 1 - done });
          box(ctx, L + 46, y, 24, 24, 6, { fill: C.olive, a: done });
          bigCheck(ctx, L + 46, y, 17, done, '#F7F4EC', 2.8);
        });
        const tw = mono(ctx, label, L + 74, y + 7, { size: 20, color: mix(TX.fg, TX.dim, done) });
        if (done > 0) line(ctx, L + 74, y + 1, L + 74 + tw * done, y + 1, TX.dim, 1.5);
      });
    });
  });
  bigCheck(ctx, CX, CY + 2, 82, ramp(lt, 1.3, 1.56, E.outCubic));
}

// ---- 13 · Clawd arrives ------------------------------------------------------------------
const SEEDC = { i: 5, j: 3 };
export function clawdIn(ctx, lt) {
  const sq = ramp(lt, 0, 0.3, E.inOutCubic);
  const sx = CX + (SEEDC.i - 6 + 0.5) * PX, sy = CY + (SEEDC.j - 4 + 0.5) * PX;
  if (lt < 0.34) {
    const s = lerp(CHECK.r * 2, PX, sq);
    box(ctx, lerp(CX, sx, sq), lerp(CY, sy, sq), s, s, lerp(CHECK.r, 0, sq), { fill: mix(C.olive, C.clay, ramp(lt, 0.04, 0.24)) });
    bigCheck(ctx, CX, CY + 2, 82 * (1 - sq), 1 - ramp(lt, 0.0, 0.01) * 0 , alpha('#F7F4EC', 1 - ramp(lt, 0.02, 0.16)));
  }
  if (lt >= 0.3 && lt < 1.0) {
    for (const c of CLAWD_CELLS) {
      const d = Math.hypot(c.i - SEEDC.i, c.j - SEEDC.j), t0 = 0.3 + d * 0.06, g = E.outBack(prog(lt, t0, t0 + 0.2), 2.2);
      if (g <= 0) continue;
      const x = CX + (c.i - 6 + 0.5) * PX, y = CY + (c.j - 4 + 0.5) * PX, s = PX * g + 0.6;
      ctx.fillStyle = c.eye && lt > t0 + 0.12 ? '#0E0E0D' : C.clay; ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
  } else if (lt >= 1.0) {
    const land = hit(lt, 1.0, 0.3), wave = win(lt, 1.2, 1.6, 0.1, 0.1);
    clawd(ctx, CX, CY, PX, { squash: 1 - 0.07 * land, blink: win(lt, 1.12, 1.24, 0.05, 0.05), armL: -wave * (0.6 + 0.4 * Math.sin(lt * TAU * 4.8)), armR: -wave * (0.6 - 0.4 * Math.sin(lt * TAU * 4.8)) });
  }
}

// ---- 14 · Clawd at the laptop (the desktop app's own little animation, restaged) ----------
export function laptop(ctx, lt) {
  const turn = win(lt, 0.02, 1.62, 0.34, 0.3, E.outCubic, E.inOutCubic), typing = win(lt, 0.4, 1.34, 0.08, 0.08);
  const x = CX - 96 * turn, floor = CY + 4 * PX;
  const tap = Math.sin((lt / (STEP / 2)) * Math.PI);
  clawd3d(ctx, x, CY, PX, { yaw: 0.6 * turn, pitch: 0.1 * turn, armR: 0.35 * typing * tap, armL: -0.35 * typing * tap, blink: win(lt, 0.95, 1.07, 0.05, 0.05) });
  // laptop in profile: a base and a lid, pixel-thick like the original
  const g = win(lt, 0.3, 1.5, 0.2, 0.16, E.outCubic, E.inCubic), hx = CX + 236, bx = hx - 170 * g;
  ctx.lineCap = 'butt';
  if (g > 0) {
    line(ctx, bx, floor - 6, hx + 5, floor - 6, '#0E0E0D', 12, 1, 'butt');
    line(ctx, hx, floor - 6, hx + 74 * g, floor - 6 - 136 * g, '#0E0E0D', 12, 1, 'butt');
  }
  for (let k = 0; k < 6; k++) {                       // lines of code float off the screen on each keypress
    const t0 = 0.5 + k * (STEP / 2) * 1.2, e = prog(lt, t0, t0 + 0.44);
    if (e <= 0 || e >= 1) continue;
    const y = floor - 150 - e * 80 - (k % 3) * 16, wdt = 30 + rnd(k, 2) * 46;
    rr(ctx, hx + 92 + (k % 2) * 16, y, wdt, 9, 4.5); ctx.fillStyle = alpha(k % 3 === 0 ? C.clay : C.ink3, (1 - e) * 0.9); ctx.fill();
  }
}

// ---- 15 · hop → pointer -----------------------------------------------------------------
export function hop(ctx, lt) {
  const crouch = win(lt, 0, 0.2, 0.12, 0.06), u = prog(lt, 0.16, 0.76), arc = Math.sin(Math.PI * u);
  const y = CY - 190 * arc, cs = 1 - ramp(lt, 0.3, 0.52, E.inCubic);
  if (cs > 0) xf(ctx, CX, y, cs, -0.5 * (1 - cs), () => clawd(ctx, CX, y, PX, { squash: 1 - 0.11 * crouch + 0.1 * arc * cs, armL: -arc, armR: -arc }));
  const ps = E.outBack(prog(lt, 0.4, 0.68), 1.7);
  const px = lerp(CX, PTR.x, ramp(lt, 0.4, 0.8, E.outCubic)), py = lerp(y, PTR.y, ramp(lt, 0.5, 0.8, E.inQuad)) + 5 * hit(lt, 0.8, 0.3);
  pointer(ctx, px, py + 3 * Math.sin(Math.max(0, lt - 1) * 3) * ramp(lt, 1, 1.3) * (1 - ramp(lt, 1.4, HALF)), PTR.size * ps, { label: E.outBack(prog(lt, BEAT, BEAT + 0.24), 1.6) });
}

// ---- 16 · Claude in Chrome --------------------------------------------------------------
const BL = CX - BRW.w / 2, BT = CY - BRW.h / 2, BR = CX + BRW.w / 2, BB = CY + BRW.h / 2, PANEL = 190;
const BTN = { x: BL + 136, y: BT + 366, w: 168, h: 50 };
function browserFrame(ctx, a, o = {}) {
  const { glow = 0, url = 1, panel = 1 } = o;
  box(ctx, CX, CY, BRW.w, BRW.h, BRW.r, { fill: C.white, shadow: CARD_SHADOW, a });
  withAlpha(ctx, a, () => {
    trafficLights(ctx, BL + 28, BT + 28, 6.5, 1, '#D2D1C7');
    box(ctx, CX - 40, BT + 28, 400 * url, 30, 15, { fill: C.ivory3 });
    circle(ctx, CX - 40 - 180 * url, BT + 28, 4, { fill: C.ink4, a: url });
    line(ctx, BL, BT + 56, BR, BT + 56, 'rgba(31,30,29,0.1)', 1.5, 1, 'butt');
    if (panel > 0) {
      line(ctx, BR - PANEL, BT + 56, BR - PANEL, BT + 56 + (BRW.h - 56) * panel, 'rgba(31,30,29,0.1)', 1.5, 1, 'butt');
      spark(ctx, BR - PANEL + 34, BT + 92, 30, { grow: panel });
      text(ctx, 'Claude', BR - PANEL + 56, BT + 99, { fam: 'serif', size: 20, wght: 500, color: C.ink, a: panel });
    }
  });
  if (glow > 0) {                                       // the page Claude is driving gets a clay edge
    ctx.save(); rr(ctx, BL, BT + 56, BRW.w - PANEL, BRW.h - 56, 0); ctx.clip();
    for (let k = 0; k < 5; k++) { rr(ctx, BL + 2, BT + 58, BRW.w - PANEL - 4, BRW.h - 60, 4); ctx.strokeStyle = alpha(C.clay, glow * 0.34 / (k + 1)); ctx.lineWidth = 5 + k * 8; ctx.stroke(); }
    ctx.restore();
  }
}
function panelLines(ctx, lt, t0, rows) {
  rows.forEach(([w, col], k) => { const g = ramp(lt, t0 + k * 0.07, t0 + k * 0.07 + 0.3, E.outQuart); if (g > 0) { rr(ctx, BR - PANEL + 22, BT + 124 + k * 22, w * g, 9, 4.5); ctx.fillStyle = col || '#D2D1C7'; ctx.fill(); } });
}
function page(ctx, lt, a, clicked) {
  withAlpha(ctx, a, () => {
    box(ctx, BL + 418, BT + 216, 250 * ramp(lt, 0.2, 0.5, E.outQuart), 250, 14, { fill: C.ivory3 });
    circle(ctx, BL + 418, BT + 196, 44 * E.outBack(prog(lt, 0.3, 0.6), 1.5), { fill: C.cactus });
    rr(ctx, BL + 52, BT + 118, 200 * ramp(lt, 0.16, 0.46, E.outQuart), 22, 11); ctx.fillStyle = C.ink2; ctx.fill();
    [[190, 0.24], [170, 0.29], [120, 0.34]].forEach(([w, t0], k) => { rr(ctx, BL + 52, BT + 170 + k * 26, w * ramp(lt, t0, t0 + 0.3, E.outQuart), 10, 5); ctx.fillStyle = '#D2D1C7'; ctx.fill(); });
    const b = ramp(lt, 0.3, 0.5), c = clicked;
    box(ctx, BTN.x, BTN.y, BTN.w * (1 - 0.06 * hit(lt, 5 * STEP, 0.25)), BTN.h, 25, { fill: mix(C.white, C.ink, c), stroke: C.ink, lw: 2, a: b });
    box(ctx, BTN.x, BTN.y, 74, 9, 4.5, { fill: mix(C.ink, C.white, c), a: b });
  });
}
export function chrome(ctx, lt) {
  const a = ramp(lt, 0, 0.24), click = 5 * STEP, clicked = ramp(lt, click, click + 0.12);
  xf(ctx, CX, CY, lerp(0.9, 1, ramp(lt, 0, 0.4, E.snap)), 0, () => {
    browserFrame(ctx, a, { glow: ramp(lt, 0.4, 0.7), panel: ramp(lt, 0.14, 0.5, E.outCubic) });
    page(ctx, lt, a, clicked);
    panelLines(ctx, lt, 0.5, [[130], [110], [140, alpha(C.clay, 0.55)]]);
  });
  const e = prog(lt, click, click + 0.5);
  if (e > 0 && e < 1) circle(ctx, BTN.x + 34, BTN.y + 4, 14 + 54 * E.outCubic(e), { stroke: C.clay, lw: 3, a: (1 - e) * 0.7 });
  const mv = ramp(lt, 0.44, 0.98, E.inOutCubic);
  const px = lerp(PTR.x, BTN.x + 34, mv) + Math.sin(mv * Math.PI) * 60, py = lerp(PTR.y, BTN.y + 4, mv) - Math.sin(mv * Math.PI) * 34;
  pointer(ctx, px, py, PTR.size * lerp(1, 0.66, mv), { label: 1, press: hit(lt, click - 0.02, 0.2) });
}

// ---- 17 · Claude for Excel ---------------------------------------------------------------
const GX = BL + 40, GY = BT + 96, COLW = 106, ROWH = 34, NCOL = 5, NROW = 8, GW = NCOL * COLW;
const DATA = [['Region', 'Q1', 'Q2', 'Q3', 'Q4'], ['North', '1,204', '1,318', '1,402', '1,566'], ['South', '860', '912', '1,004', '1,090'], ['East', '1,031', '977', '1,148', '1,236'], ['West', '742', '805', '881', '953'], ['Online', '2,410', '2,655', '2,980', '3,312'], ['Total', '6,247', '6,667', '7,415', '8,157']];
const cellX = (c) => GX + c * COLW, cellY = (r) => GY + 26 + r * ROWH;
function sheetGrid(ctx, lt, a) {
  withAlpha(ctx, a, () => {
    ctx.save(); rr(ctx, BL, BT + 57, BRW.w - PANEL - 1, BRW.h - 58, 0); ctx.clip();
    // formula bar
    text(ctx, 'fx', BL + 22, BT + 82, { fam: 'serif', size: 16, italic: true, color: C.ink3 });
    const F = '=SUM(E2:E6)';
    text(ctx, F.slice(0, Math.round(prog(lt, 0.9, 1.2) * F.length)), BL + 52, BT + 82, { fam: 'mono', size: 15, color: C.ink2 });
    const total = ramp(lt, 5 * STEP, 5 * STEP + 0.2);
    rr(ctx, GX, cellY(6), GW, ROWH, 0); ctx.fillStyle = alpha(C.olive, 0.16 * total); ctx.fill();
    const lg = ramp(lt, 0.12, 0.62, E.outCubic);
    for (let c = 0; c <= NCOL; c++) line(ctx, cellX(c), GY, cellX(c), GY + (26 + NROW * ROWH) * clamp(lg * 1.3 - c * 0.04), 'rgba(31,30,29,0.12)', 1.2, 1, 'butt');
    for (let r = 0; r <= NROW; r++) line(ctx, BL, r ? cellY(r - 1) + ROWH : GY + 26, BL + (GW + 40) * clamp(lg * 1.3 - r * 0.03), r ? cellY(r - 1) + ROWH : GY + 26, 'rgba(31,30,29,0.12)', 1.2, 1, 'butt');
    line(ctx, BL, GY, BL + (GW + 40) * lg, GY, 'rgba(31,30,29,0.12)', 1.2, 1, 'butt');
    for (let c = 0; c < NCOL; c++) text(ctx, 'ABCDE'[c], cellX(c) + COLW / 2, GY + 18, { size: 13, wght: 500, color: C.ink4, align: 'center', a: lg });
    for (let r = 0; r < NROW; r++) text(ctx, String(r + 1), BL + 20, cellY(r) + 22, { size: 13, wght: 500, color: C.ink4, align: 'center', a: lg });
    DATA.forEach((row, r) => row.forEach((v, c) => {
      const t0 = r === 6 ? 5 * STEP + c * 0.03 : 0.3 + (c + r) * 0.05, g = ramp(lt, t0, t0 + 0.16);
      if (g <= 0) return;
      const head = r === 0 || r === 6;
      text(ctx, v, c === 0 ? cellX(c) + 12 : cellX(c) + COLW - 12, cellY(r) + 23 + (1 - g) * 6, { size: 16, wght: head ? 600 : 400, color: head ? C.ink : C.ink2, align: c === 0 ? 'left' : 'right', a: g });
    }));
    // the selection steps across on sixteenths and lands on the total
    const stops = [[1, 1], [2, 2], [3, 3], [4, 4], [4, 5], [4, 6]], k = clamp(Math.floor((lt - 0.2) / STEP), 0, stops.length - 1), kp = Math.max(0, k - 1);
    const u = ramp(lt, 0.2 + k * STEP, 0.2 + k * STEP + 0.1, E.outCubic);
    const sx = lerp(cellX(stops[kp][0]), cellX(stops[k][0]), u), sy = lerp(cellY(stops[kp][1]), cellY(stops[k][1]), u);
    rr(ctx, sx, sy, COLW, ROWH, 2); ctx.strokeStyle = alpha(C.olive, ramp(lt, 0.2, 0.3)); ctx.lineWidth = 2.6; ctx.stroke();
    ctx.restore();
  });
}
function sheetChart(ctx, g, a = 1, o = {}) {
  const { x = BR - PANEL / 2, y = BT + 336, w = 154, h = 128, color = C.olive } = o;
  if (g <= 0 || a <= 0) return;
  withAlpha(ctx, a, () => xf(ctx, x, y, lerp(0.7, 1, g), 0, () => {
    box(ctx, x, y, w, h, 14, { fill: C.white, shadow: { blur: 30, y: 10, a: 0.16 }, a: clamp(g * 1.4) });
    [0.5, 0.58, 0.72, 0.86].forEach((v, k) => { const bw = (w - 44) / 4 - 8, bh = v * (h - 42) * g; rr(ctx, x - w / 2 + 22 + k * ((w - 44 - bw) / 3), y + h / 2 - 20 - bh, bw, bh, 5); ctx.fillStyle = color; ctx.fill(); });
  }));
}
export function sheet(ctx, lt) {
  browserFrame(ctx, 1, { glow: 1 - ramp(lt, 0, 0.2), url: 1 - ramp(lt, 0.02, 0.26, E.inOutCubic) });
  withAlpha(ctx, ramp(lt, 0.14, 0.4), () => {           // the address bar gives way to a ribbon
    box(ctx, BL + 130, BT + 28, 16, 16, 4, { fill: C.olive });
    [70, 54, 62, 48].forEach((w, k) => { rr(ctx, BL + 152 + k * 84, BT + 23, w, 10, 5); ctx.fillStyle = k === 0 ? C.ink2 : '#D2D1C7'; ctx.fill(); });
  });
  page(ctx, 9, 1 - ramp(lt, 0, 0.18), 1);
  withAlpha(ctx, 1 - ramp(lt, 0, 0.16), () => panelLines(ctx, 9, 0.5, [[130], [110], [140, alpha(C.clay, 0.55)]]));
  pointer(ctx, BTN.x + 34, BTN.y + 4, PTR.size * 0.66, { label: 1, a: 1 - ramp(lt, 0, 0.2) });
  sheetGrid(ctx, lt, ramp(lt, 0.06, 0.2));
  panelLines(ctx, lt, 0.5, [[134], [116], [88], [140, alpha(C.olive, 0.7)], [104, alpha(C.olive, 0.7)]]);
  sheetChart(ctx, E.outBack(prog(lt, 6 * STEP, 6 * STEP + 0.3), 1.4));
}

// ---- 18 · Claude for PowerPoint ----------------------------------------------------------
const SL = { x: CX - 26, y: CY + 30, w: 440, h: 248 };
function slideLayout(ctx, k, x, y, w, h, g, mini = false) {
  const u = w / 440, L0 = x - w / 2, T0 = y - h / 2;
  if (k === 0) {
    rr(ctx, L0 + 28 * u, T0 + 30 * u, 170 * u * g, 18 * u, 9 * u); ctx.fillStyle = C.ink; ctx.fill();
    [130, 150, 100].forEach((ww, j) => { rr(ctx, L0 + 28 * u, T0 + (70 + j * 22) * u, ww * u * g, 9 * u, 4.5 * u); ctx.fillStyle = '#D2D1C7'; ctx.fill(); });
    [0.5, 0.58, 0.72, 0.86].forEach((v, j) => { const bh = v * 150 * u * g; rr(ctx, L0 + (250 + j * 42) * u, T0 + h - 32 * u - bh, 30 * u, bh, 5 * u); ctx.fillStyle = C.clay; ctx.fill(); });
  } else if (k === 1) {
    if (mini) { rr(ctx, L0 + 28 * u, T0 + 60 * u, 150 * u, 70 * u, 10 * u); ctx.fillStyle = C.clay; ctx.fill(); }
    else text(ctx, '+31%', L0 + 26 * u, T0 + 130 * u, { fam: 'serif', size: 104 * u, wght: 500, color: C.clay, a: g });
    [220, 180].forEach((ww, j) => { rr(ctx, L0 + 28 * u, T0 + (168 + j * 24) * u, ww * u * g, 10 * u, 5 * u); ctx.fillStyle = '#D2D1C7'; ctx.fill(); });
  } else {
    rr(ctx, L0, T0, 180 * u * g, h, mini ? 4 : 10); ctx.fillStyle = C.sky; ctx.fill();
    circle(ctx, L0 + 90 * u, y, 46 * u * g, { fill: '#F7F4EC' });
    rr(ctx, L0 + 210 * u, T0 + 60 * u, 170 * u * g, 18 * u, 9 * u); ctx.fillStyle = C.ink; ctx.fill();
    [190, 160, 176, 110].forEach((ww, j) => { rr(ctx, L0 + 210 * u, T0 + (100 + j * 24) * u, ww * u * g, 9 * u, 4.5 * u); ctx.fillStyle = '#D2D1C7'; ctx.fill(); });
  }
}
const FLIP = [0.2, 3 * STEP, 5 * STEP];
export function deck(ctx, lt) {
  const fold = ramp(lt, 1.26, 1.6, E.inOutCubic);
  const w = lerp(BRW.w, SLIDE.w, fold), h = lerp(BRW.h, SLIDE.h, fold), r = lerp(BRW.r, SLIDE.r, fold);
  box(ctx, CX, CY, w, h, r, { fill: C.white, shadow: CARD_SHADOW });
  const ca = 1 - ramp(lt, 1.2, 1.34), inn = ramp(lt, 0.1, 0.32) * ca;
  withAlpha(ctx, ca, () => {
    trafficLights(ctx, BL + 28, BT + 28, 6.5, 1, '#D2D1C7');
    line(ctx, BL, BT + 56, BR, BT + 56, 'rgba(31,30,29,0.1)', 1.5, 1, 'butt');
    line(ctx, BR - PANEL, BT + 56, BR - PANEL, BB, 'rgba(31,30,29,0.1)', 1.5, 1, 'butt');
    spark(ctx, BR - PANEL + 34, BT + 92, 30);
    text(ctx, 'Claude', BR - PANEL + 56, BT + 99, { fam: 'serif', size: 20, wght: 500, color: C.ink });
    box(ctx, BL + 130, BT + 28, 16, 16, 4, { fill: mix(C.olive, C.clay, ramp(lt, 0.04, 0.24)) });
    [70, 54, 62, 48].forEach((ww, k) => { rr(ctx, BL + 152 + k * 84, BT + 23, ww, 10, 5); ctx.fillStyle = k === 0 ? C.ink2 : '#D2D1C7'; ctx.fill(); });
  });
  withAlpha(ctx, (1 - ramp(lt, 0, 0.16)) * ca, () => { sheetGrid(ctx, 9, 1); panelLines(ctx, 9, 0.5, [[134], [116], [88], [140, alpha(C.olive, 0.7)], [104, alpha(C.olive, 0.7)]]); });
  const cur = lt >= FLIP[2] ? 2 : lt >= FLIP[1] ? 1 : 0;
  withAlpha(ctx, inn, () => {
    panelLines(ctx, lt, 0.2, [[128], [140], [96], [120, alpha(C.clay, 0.6)]]);
    for (let k = 0; k < 3; k++) {                       // filmstrip
      const y = BT + 112 + k * 86, on = k === cur;
      box(ctx, BL + 62, y, 92, 54, 6, { fill: C.ivory, stroke: on ? C.clay : 'rgba(31,30,29,0.14)', lw: on ? 3 : 1.5 });
      ctx.save(); rr(ctx, BL + 16, y - 27, 92, 54, 6); ctx.clip(); slideLayout(ctx, k, BL + 62, y, 92, 54, 1, true); ctx.restore();
    }
  });
  // the chart lifts off the sheet and lands on slide one
  const fly = ramp(lt, 0.02, 0.34, E.inOutCubic);
  sheetChart(ctx, 1, (1 - ramp(lt, 0.22, 0.36)) * ca, { x: lerp(BR - PANEL / 2, SL.x + 96, fly), y: lerp(BT + 336, SL.y + 20, fly), color: mix(C.olive, C.clay, fly) });
  const sx = lerp(SL.x, CX, fold), sy = lerp(SL.y, CY, fold), sw = lerp(SL.w, SLIDE.w, fold), sh = lerp(SL.h, SLIDE.h, fold);
  withAlpha(ctx, ramp(lt, 0.14, 0.34), () => {
    box(ctx, sx, sy, sw, sh, lerp(10, SLIDE.r, fold), { fill: mix(C.ivory, C.white, fold), stroke: alpha('#1F1E1D', 0.1 * (1 - fold)), lw: 1.5 });
    const g = ramp(lt, FLIP[cur], FLIP[cur] + 0.26, E.outQuart) * (1 - ramp(lt, 1.2, 1.4));
    ctx.save(); rr(ctx, sx - sw / 2, sy - sh / 2, sw, sh, 10); ctx.clip();
    withAlpha(ctx, clamp(g * 1.5), () => slideLayout(ctx, cur, sx + (1 - g) * 26, sy, sw, sh, g));
    ctx.restore();
  });
}

// ---- 19 · @Claude in Slack ----------------------------------------------------------------
const TH = { w: 640, h: 320, r: 20 };
export function tag(ctx, lt) {
  const open = ramp(lt, 0, 0.34, E.snap), fold = ramp(lt, 1.24, 1.58, E.inOutCubic);
  const w = lerp(lerp(SLIDE.w, TH.w, open), SEED * 2, fold), h = lerp(lerp(SLIDE.h, TH.h, open), SEED * 2, fold);
  box(ctx, CX, CY, w, h, lerp(lerp(SLIDE.r, TH.r, open), SEED, fold), { fill: mix(C.white, C.clay, ramp(lt, 1.3, 1.52)), shadow: { ...CARD_SHADOW, a: CARD_SHADOW.a * (1 - fold) } });
  const a = 1 - ramp(lt, 1.2, 1.32), X = CX - TH.w / 2 + 34, Y = CY - TH.h / 2;
  withAlpha(ctx, a, () => {
    // the ask
    const r1 = ramp(lt, 0.12, 0.3);
    withAlpha(ctx, r1, () => {
      circle(ctx, X + 22, Y + 62, 22, { fill: C.heather });
      text(ctx, 'Maya', X + 60, Y + 54, { size: 19, wght: 660, color: C.ink });
      text(ctx, '9:41', X + 60 + measure(ctx, 'Maya ', { size: 19, wght: 660 }) + 4, Y + 54, { size: 14, color: C.ink4 });
      const mw = measure(ctx, '@Claude', { size: 20, wght: 500 }), pop = 1 + 0.12 * hit(lt, 0.2, 0.3);
      xf(ctx, X + 60 + mw / 2, Y + 80, pop, 0, () => {
        rr(ctx, X + 56, Y + 66, mw + 8, 28, 6); ctx.fillStyle = alpha(C.sky, 0.24); ctx.fill();
        text(ctx, '@Claude', X + 60, Y + 87, { size: 20, wght: 500, color: '#2A6CB0' });
      });
      const rest = ' can you fix the flaky checkout test?';
      text(ctx, rest.slice(0, Math.round(prog(lt, 0.22, 0.56) * rest.length)), X + 66 + mw, Y + 87, { size: 20, color: C.ink });
    });
    // the reply
    const t2 = 3 * STEP, r2 = ramp(lt, t2, t2 + 0.14), ap = E.outBack(prog(lt, t2, t2 + 0.26), 1.8);
    withAlpha(ctx, r2, () => {
      box(ctx, X + 22, Y + 150, 44 * ap, 44 * ap, 11, { fill: C.clay });
      spark(ctx, X + 22, Y + 150, 30 * ap, { color: '#F7EEE6' });
      const nw = text(ctx, 'Claude', X + 60, Y + 142, { size: 19, wght: 660, color: C.ink });
      box(ctx, X + 60 + nw + 26, Y + 135, 38, 19, 4, { fill: C.ivory3 });
      text(ctx, 'APP', X + 60 + nw + 26, Y + 141, { size: 11.5, wght: 600, color: C.ink3, align: 'center', ls: 0.4 });
      text(ctx, 'On it.', X + 60, Y + 174, { size: 20, color: C.ink });
      [['Reproduced the flake', 4 * STEP], ['Fixed the race in checkout', 5 * STEP]].forEach(([s, t0], k) => {
        const g = ramp(lt, t0, t0 + 0.14), y = Y + 206 + k * 30;
        circle(ctx, X + 71, y - 7, 9 * E.outBack(prog(lt, t0, t0 + 0.22), 2), { fill: C.olive });
        bigCheck(ctx, X + 71, y - 6.5, 11, g, '#F7F4EC', 2.2);
        text(ctx, s, X + 90, y, { size: 19, color: C.ink2, a: g });
      });
      const g3 = ramp(lt, 6 * STEP - 0.04, 6 * STEP + 0.1);
      withAlpha(ctx, g3, () => { spinner(ctx, X + 71, Y + 259, 7.5, lt); text(ctx, 'Opening a pull request with the fix…', X + 90, Y + 266, { size: 19, color: C.ink3 }); });
    });
  });
}
