// Scenes 0–9: the Claude app. hello → composer → send → spark → reply → artifact → Docs/Slides/Design
// → research → voice → mobile. Every scene ends on exactly the shape the next one starts from.
import { W, H, CX, CY, ZOOM, C, TAU, clamp, lerp, prog, E, ramp, win, hit, mix, alpha, rnd, text, measure, rr, box, circle, line, xf, withAlpha, shadowOn, shadowOff } from './kit.js';
import { spark, icon, trafficLights } from './parts.js';
import { HALF, BEAT, STEP, LEAD } from './timeline.js';

// ---- handoff shapes ---------------------------------------------------------------------
export const COMP = { w: 760, h: 190, r: 30 };
export const SEND = { size: 132, r: 36 };
export const SPK = 250;
export const THINK_SPIN = 0.5;                       // rad/s while thinking
export const LINES = { x: CX - 262, w: [524, 452, 300], y: [-50, 0, 50], h: 20, color: '#D2D1C7' };
export const ART = { w: 560, h: 400, r: 24 };
export const PILL = { w: 520, h: 84 };
export const DOT = 14;
export const ORB = 84;
export const WIN = { w: 640, h: 400, r: 18 };

const BORDER = 'rgba(31,30,29,0.14)';
const CARD_SHADOW = { blur: 50, y: 16, a: 0.11 };

// ---- 0 · hello ---------------------------------------------------------------------------
// Opens like the reference: one word on a white frame, held in silence, then a snap zoom-out that
// reveals where the word lives — here, Claude's message box.
function composerUI(ctx, a) {
  if (a <= 0.003) return;
  const L = CX - COMP.w / 2, R = CX + COMP.w / 2, B = CY + COMP.h / 2;
  withAlpha(ctx, a, () => {
    icon(ctx, 'plus', L + 40, B - 40, 28, { color: C.ink2, lw: 1.3 });
    text(ctx, 'Fable 5.1', R - 104, B - 39, { size: 21, wght: 430, color: C.ink3, align: 'right', base: 'middle' });
    icon(ctx, 'chev', R - 88, B - 39, 20, { color: C.ink3, lw: 1.4 });
  });
}
function sendButton(ctx, x, y, size, o = {}) {
  const { r = size * 0.27, arrowDy = 0, arrowA = 1, a = 1, fill = C.clay } = o;
  box(ctx, x, y, size, size, r, { fill, a });
  icon(ctx, 'arrowUp', x, y + arrowDy, size * 0.56, { color: '#FFFFFF', lw: 1.9, a: a * arrowA });
}
export function hello(ctx, lt) {
  const z = ramp(lt, 0, 0.62, E.snap);
  const w = lerp((W + 120) / ZOOM, COMP.w, z), h = lerp((H + 120) / ZOOM, COMP.h, z), r = lerp(0, COMP.r, z);
  box(ctx, CX, CY, w, h, r, { fill: C.white, shadow: { ...CARD_SHADOW, a: CARD_SHADOW.a * ramp(lt, 0.1, 0.6) } });
  box(ctx, CX, CY, w, h, r, { stroke: BORDER, lw: 1.5, a: ramp(lt, 0.2, 0.6) });
  const big = 170, small = 34, ts = lerp(big, small, z);
  const tw = measure(ctx, 'hello', { size: ts, wght: 400 });
  const x = lerp(CX - tw / 2 - big * 0.02, CX - COMP.w / 2 + 34, z), y = lerp(CY + big * 0.27, CY - COMP.h / 2 + 62, z);
  text(ctx, 'hello', x, y, { size: ts, wght: 400, color: C.ink });
  const blinkOn = lt < 0 ? Math.floor((lt + LEAD + 0.28) / 0.5) % 2 === 0 : Math.floor(lt / 0.5) % 2 === 0;
  if (blinkOn) { ctx.fillStyle = C.ink; ctx.fillRect(x + tw + ts * 0.09, y - ts * 0.78, Math.max(2, ts * 0.045), ts * 0.98); }
  composerUI(ctx, ramp(lt, 0.3, 0.75));
  const sp = ramp(lt, 0.42, 0.85, (v) => E.outBack(v, 1.6));
  sendButton(ctx, CX + COMP.w / 2 - 42, CY + COMP.h / 2 - 40, 46 * sp, { a: sp > 0 ? 1 : 0 });
}

// ---- 1 · send ----------------------------------------------------------------------------
export function send(ctx, lt) {
  const press = hit(lt, 0, 0.26);
  const m = ramp(lt, 0.16, 0.7, E.inOutCubic);
  const w = lerp(COMP.w, SEND.size, m), h = lerp(COMP.h, SEND.size, m), r = lerp(COMP.r, SEND.r, m);
  box(ctx, CX, CY, w, h, r, { fill: mix(C.white, C.clay, ramp(lt, 0.3, 0.62)), shadow: { ...CARD_SHADOW, a: CARD_SHADOW.a * (1 - m * 0.4) } });
  box(ctx, CX, CY, w, h, r, { stroke: BORDER, lw: 1.5, a: 1 - ramp(lt, 0.2, 0.4) });
  const ui = 1 - ramp(lt, 0.1, 0.3);
  composerUI(ctx, ui);
  const up = ramp(lt, 0.04, 0.34, E.inCubic);
  text(ctx, 'hello', CX - COMP.w / 2 + 34, CY - COMP.h / 2 + 62 - up * 44, { size: 34, wght: 400, color: C.ink, a: 1 - up });
  const bx = lerp(CX + COMP.w / 2 - 42, CX, m), by = lerp(CY + COMP.h / 2 - 40, CY, m);
  const bs = lerp(46, SEND.size, m) * (1 - 0.16 * press) * (1 + 0.07 * hit(lt, BEAT, 0.3));
  const ring = prog(lt, BEAT, BEAT + 0.6);
  if (ring > 0 && ring < 1) box(ctx, CX, CY, SEND.size + 90 * E.outCubic(ring), SEND.size + 90 * E.outCubic(ring), SEND.r + 30 * E.outCubic(ring), { stroke: C.clay, lw: 3, a: (1 - ring) * 0.45 });
  const wind = ramp(lt, 1.25, HALF, E.inOutCubic);          // the arrow dips before it launches
  sendButton(ctx, bx, by, bs, { r: lerp(46 * 0.27, SEND.r, m), arrowDy: wind * 9 - 7 * hit(lt, BEAT, 0.3) });
}

// ---- 2 · spark ---------------------------------------------------------------------------
export function sparkIn(ctx, lt) {
  const fly = ramp(lt, 0, 0.32, E.inCubic);
  const size = lerp(SEND.size, 58, ramp(lt, 0.04, 0.4, E.inOutCubic));
  const rad = lerp(SEND.r, size / 2, ramp(lt, 0.02, 0.26, E.outCubic));
  const squash = 1 + 0.1 * hit(lt, 0, 0.2);
  xf(ctx, CX, CY, [squash, 1 / squash], 0, () => box(ctx, CX, CY, size, size, rad, { fill: C.clay, a: 1 - ramp(lt, 0.55, 0.7) }));
  // arrow leaves with a streak
  const ay = CY + 9 - fly * 700, aa = 1 - ramp(lt, 0.2, 0.32);
  line(ctx, CX, ay + 30, CX, ay + 30 + fly * 240, alpha('#FFFFFF', 0.0), 1, 0);
  line(ctx, CX, ay + 34, CX, Math.min(CY + 34, ay + 34 + fly * 260), C.clay, 9, aa * fly * 0.5);
  icon(ctx, 'arrowUp', CX, ay, SEND.size * 0.56, { color: fly > 0.24 ? C.clay : '#FFFFFF', lw: 1.9, a: aa });
  const g = ramp(lt, 0.34, 0.62, E.outCubic);
  spark(ctx, CX, CY, SPK, {
    grow: lerp(0.3, 1, g), a: ramp(lt, 0.34, 0.42),
    rot: lerp(-1.5, 0, ramp(lt, 0.34, 1.45, E.outQuart)),
    rays: (i) => E.outBack(prog(lt, 0.36 + i * 0.03, 0.78 + i * 0.03), 1.9),
  });
}

// ---- 3 · think ---------------------------------------------------------------------------
export function think(ctx, lt) {
  const env = Math.sin(Math.PI * prog(lt, 0, HALF));
  for (const t0 of [0, BEAT]) {                      // a ring on each beat
    const e = prog(lt, t0, t0 + 0.75);
    if (e > 0 && e < 1) circle(ctx, CX, CY, lerp(SPK * 0.42, SPK * 0.86, E.outCubic(e)), { stroke: C.clay, lw: 2.5, a: (1 - e) * 0.38 });
  }
  const breathe = 1 + 0.045 * env * Math.sin(lt * TAU * 1.2);
  spark(ctx, CX, CY, SPK * breathe, {
    rot: lt * THINK_SPIN,
    rays: (i) => 1 + 0.15 * env * Math.sin(TAU * lt * 2.4 + i * 2.39),
  });
}

// ---- 4 · reply (the drop) ----------------------------------------------------------------
const WORDS = [['Hello!', 0.2], ['What', 0.4], ['shall', 0.5], ['we', 0.6], ['make?', 0.72]];
export function reply(ctx, lt) {
  const m = ramp(lt, 0, 0.4, E.snap), gone = ramp(lt, 1.05, 1.4, E.inCubic);
  spark(ctx, lerp(CX, CX - 330, m), lerp(CY, CY - 4, m) - gone * 10, lerp(SPK, 72, m) * (1 - gone), { rot: HALF * THINK_SPIN + m * 2.4 + gone * 2 });
  const size = 56, opt = { fam: 'serif', size, wght: 400 };
  let x = LINES.x + 4;
  const toBars = ramp(lt, 0.9, 1.3, E.inOutCubic), ty = lerp(CY + 14, CY + LINES.y[0] + 12, toBars);
  for (const [word, t0] of WORDS) {
    const a = ramp(lt, t0, t0 + 0.14) * (1 - ramp(lt, 0.9, 1.08));
    text(ctx, word, x, ty + (1 - ramp(lt, t0, t0 + 0.22, E.outCubic)) * 14, { ...opt, color: C.ink, a });
    x += measure(ctx, word + ' ', opt);
  }
  LINES.w.forEach((w, k) => {
    const g = ramp(lt, 0.95 + k * 0.07, 1.36 + k * 0.07, E.outQuart);
    const y = k === 0 ? lerp(CY - 4, CY + LINES.y[0], toBars) : CY + LINES.y[k];
    if (g > 0) { rr(ctx, LINES.x, y - LINES.h / 2, w * g, LINES.h, LINES.h / 2); ctx.fillStyle = LINES.color; ctx.fill(); }
  });
}

// ---- 5 · artifact ------------------------------------------------------------------------
const CHART = { n: 5, bw: 52, pitch: 88, base: 138, vals: [0.42, 0.6, 0.5, 0.78, 1], hmax: 214 };
const barX = (i) => CX + (i - 2) * CHART.pitch;
function chartBars(ctx, lt, grown) {
  for (let i = 0; i < CHART.n; i++) {
    const hT = CHART.vals[i] * CHART.hmax, last = i === 4;
    let cx, cy, w, h, col;
    if (i < 3 && !grown) {                            // the three reply lines stand up into columns
      const m = ramp(lt, 0.02 + i * 0.06, 0.44 + i * 0.06, E.inOutCubic);
      cx = lerp(LINES.x + LINES.w[i] / 2, barX(i), m); cy = lerp(CY + LINES.y[i], CY + CHART.base - hT / 2, m);
      w = lerp(LINES.w[i], CHART.bw, m); h = lerp(LINES.h, hT, m);
      col = mix(LINES.color, '#C3C2B7', m);
    } else {
      const g = grown ? 1 : E.outBack(prog(lt, i === 3 ? 0.6 : BEAT - 0.03, (i === 3 ? 0.6 : BEAT - 0.03) + 0.36), 1.5);
      if (g <= 0) continue;
      w = CHART.bw; h = hT * g; cx = barX(i); cy = CY + CHART.base - h / 2; col = last ? C.clay : '#C3C2B7';
    }
    rr(ctx, cx - w / 2, cy - h / 2, w, h, Math.min(10, w / 2, h / 2)); ctx.fillStyle = col; ctx.fill();
  }
}
function trend(ctx, d, a) {
  if (d <= 0 || a <= 0.003) return;
  const pts = CHART.vals.map((v, i) => [barX(i), CY + CHART.base - v * CHART.hmax - 26]);
  withAlpha(ctx, a, () => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    const upto = d * 4;
    for (let i = 1; i <= 4; i++) { const u = clamp(upto - (i - 1)); if (u <= 0) break; ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)); }
    ctx.strokeStyle = C.ink2; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    pts.forEach(([x, y], i) => { const g = E.outBack(prog(upto, i - 0.1, i + 0.5), 2); if (g > 0) circle(ctx, x, y, 6 * g, { fill: C.white, stroke: C.ink2, lw: 2.5 }); });
  });
}
function artifactChrome(ctx, a) {
  if (a <= 0.003) return;
  withAlpha(ctx, a, () => {
    const L = CX - ART.w / 2, T = CY - ART.h / 2, R = CX + ART.w / 2;
    rr(ctx, L + 30, T + 28, 132, 13, 6.5); ctx.fillStyle = '#C3C2B7'; ctx.fill();
    box(ctx, R - 78, T + 34, 100, 36, 18, { fill: C.ivory3 });
    box(ctx, R - 101, T + 34, 46, 28, 14, { fill: C.white, shadow: { blur: 6, y: 2, a: 0.14 } });
    icon(ctx, 'globe', R - 101, T + 34, 17, { color: C.ink2 });
    icon(ctx, 'code', R - 55, T + 34, 17, { color: C.ink3 });
    line(ctx, L + 30, CY + CHART.base + 1, R - 30, CY + CHART.base + 1, 'rgba(31,30,29,0.16)', 2);
  });
}
export function artifact(ctx, lt) {
  const ca = ramp(lt, 0, 0.28), cs = lerp(0.9, 1, ramp(lt, 0, 0.4, E.snap));
  xf(ctx, CX, CY, cs, 0, () => {
    box(ctx, CX, CY, ART.w, ART.h, ART.r, { fill: C.white, shadow: CARD_SHADOW, a: ca });
    artifactChrome(ctx, ramp(lt, 0.2, 0.5));
  });
  chartBars(ctx, lt, false);
  trend(ctx, ramp(lt, 1.0, 1.5, E.inOutCubic), 1);
}

// ---- 6 · Docs · Slides · Design ----------------------------------------------------------
const TPL = { w: 216, h: 270, r: 18, dx: 272 };
function miniChart(ctx, cx, base, s, a = 1) {
  withAlpha(ctx, a, () => {
    for (let i = 0; i < CHART.n; i++) {
      const h = CHART.vals[i] * CHART.hmax * s, w = CHART.bw * s, x = cx + (i - 2) * CHART.pitch * s;
      rr(ctx, x - w / 2, base - h, w, h, Math.min(10 * s, w / 2)); ctx.fillStyle = i === 4 ? C.clay : '#C3C2B7'; ctx.fill();
    }
  });
}
function grayLines(ctx, x, y, ws, h, gap, lt, t0, col = '#D2D1C7') {
  ws.forEach((w, k) => { const g = ramp(lt, t0 + k * 0.045, t0 + k * 0.045 + 0.28, E.outQuart); if (g > 0) { rr(ctx, x, y + k * gap, w * g, h, h / 2); ctx.fillStyle = col; ctx.fill(); } });
}
export function make(ctx, lt) {
  const m = ramp(lt, 0, 0.45, E.snap), back = ramp(lt, 1.18, 1.52, E.inOutCubic), sp = m * (1 - back);
  const inner = ramp(lt, 0.2, 0.45) * (1 - ramp(lt, 1.08, 1.22));
  const labelA = ramp(lt, 0.42, 0.62) * (1 - ramp(lt, 1.02, 1.16));
  // side cards slide out from behind the middle one
  for (const side of [-1, 1]) {
    const x = CX + side * TPL.dx * sp;
    box(ctx, x, CY, lerp(TPL.w, 180, back), lerp(TPL.h, PILL.h, back), lerp(TPL.r, PILL.h / 2, back), { fill: C.white, shadow: CARD_SHADOW, a: ramp(lt, 0.02, 0.2) * (1 - ramp(lt, 1.4, 1.52)) });
    withAlpha(ctx, inner, () => {
      const L = x - TPL.w / 2 + 24, T = CY - TPL.h / 2 + 24;
      if (side < 0) {                                  // Docs
        icon(ctx, 'doc', L + 13, T + 14, 28, { color: C.sky, lw: 1.5 });
        rr(ctx, L, T + 50, 118 * ramp(lt, 0.3, 0.55, E.outQuart), 14, 7); ctx.fillStyle = C.ink2; ctx.fill();
        grayLines(ctx, L, T + 84, [168, 150, 162, 140, 166, 96], 9, 23, lt, 0.36);
      } else {                                         // Design
        icon(ctx, 'design', L + 13, T + 14, 28, { color: C.fig, lw: 1.5 });
        const p = (k) => E.outBack(prog(lt, 0.34 + k * 0.07, 0.62 + k * 0.07), 1.8);
        circle(ctx, x - 28, CY + 6, 40 * p(0), { fill: C.fig });
        xf(ctx, x + 34, CY + 34, p(1), 0.22, () => box(ctx, x + 34, CY + 34, 64, 64, 12, { fill: C.olive }));
        xf(ctx, x + 36, CY - 34, p(2), -0.3, () => { ctx.beginPath(); ctx.moveTo(x + 36, CY - 62); ctx.lineTo(x + 66, CY - 12); ctx.lineTo(x + 6, CY - 12); ctx.closePath(); ctx.fillStyle = C.kraft; ctx.fill(); });
        [C.clay, C.sky, C.olive, C.fig, C.kraft].forEach((c, k) => circle(ctx, L + 10 + k * 27, CY + TPL.h / 2 - 34, 9 * p(3 + k * 0.3), { fill: c }));
      }
    });
    text(ctx, side < 0 ? 'Docs' : 'Design', x, CY + TPL.h / 2 + 48, { size: 25, wght: 500, color: C.ink2, align: 'center', a: labelA });
  }
  // middle card: the artifact shrinks into a slide, then everything folds into the search pill
  const w = lerp(lerp(ART.w, TPL.w, m), PILL.w, back), h = lerp(lerp(ART.h, TPL.h, m), PILL.h, back), r = lerp(lerp(ART.r, TPL.r, m), PILL.h / 2, back);
  box(ctx, CX, CY, w, h, r, { fill: C.white, shadow: CARD_SHADOW });
  artifactChrome(ctx, 1 - ramp(lt, 0, 0.12));
  trend(ctx, 1, 1 - ramp(lt, 0, 0.1));
  const L = CX - TPL.w / 2 + 24, T = CY - TPL.h / 2 + 24;
  withAlpha(ctx, inner, () => {
    icon(ctx, 'slides', L + 13, T + 14, 28, { color: C.clay, lw: 1.5 });
    box(ctx, CX, CY + 2, 168, 100, 9, { fill: C.ivory2, stroke: 'rgba(31,30,29,0.08)', lw: 1.5 });
    rr(ctx, L, CY + 72, 104 * ramp(lt, 0.3, 0.55, E.outQuart), 12, 6); ctx.fillStyle = C.ink2; ctx.fill();
    grayLines(ctx, L, CY + 96, [150], 9, 20, lt, 0.4);
  });
  const cs = lerp(1, 0.3, m);
  miniChart(ctx, CX, lerp(CY + CHART.base, CY + 40, m), cs, 1 - ramp(lt, 1.08, 1.22));
  text(ctx, 'Slides', CX, CY + TPL.h / 2 + 48, { size: 25, wght: 500, color: C.ink2, align: 'center', a: labelA });
}

// ---- 7 · research ------------------------------------------------------------------------
const QUERY = 'how do octopuses dream?';
const SRC = [C.sky, C.olive, C.fig, C.kraft, C.heather, C.cactus, C.clay, C.sand];
export function research(ctx, lt) {
  const hub = ramp(lt, 0.44, 0.7, E.inOutCubic), home = ramp(lt, 1.3, 1.58, E.inCubic), dot = ramp(lt, 1.36, 1.62, E.inOutCubic);
  // sources fan out on thirty-second notes, then fall back in
  for (let i = 0; i < 8; i++) {
    const t0 = 0.56 + i * 0.066, p = E.outBack(prog(lt, t0, t0 + 0.3), 1.5) * (1 - home);
    if (p <= 0.001) continue;
    const ang = -Math.PI / 2 + (i / 8) * TAU + 0.5 * (1 - ramp(lt, t0, 1.3, E.outCubic)) + home * 0.9;
    const R = 252 * p, x = CX + Math.cos(ang) * R, y = CY + Math.sin(ang) * R;
    line(ctx, CX, CY, x, y, C.ink4, 1.5, 0.5 * p);
    const s = clamp(p * 1.15);
    box(ctx, x, y, 66 * s, 66 * s, 17 * s, { fill: C.white, shadow: { blur: 22, y: 8, a: 0.12 } });
    circle(ctx, x - 9 * s, y - 7 * s, 10 * s, { fill: SRC[i] });
    rr(ctx, x - 19 * s, y + 10 * s, 38 * s, 7 * s, 3.5 * s); ctx.fillStyle = '#D2D1C7'; ctx.fill();
  }
  const w = lerp(lerp(PILL.w, 96, hub), DOT * 2, dot), h = lerp(lerp(PILL.h, 96, hub), DOT * 2, dot);
  box(ctx, CX, CY, w, h, h / 2, { fill: mix(C.white, C.clay, dot), shadow: { ...CARD_SHADOW, a: CARD_SHADOW.a * (1 - dot) } });
  const ia = 1 - ramp(lt, 1.32, 1.44);
  icon(ctx, 'search', lerp(CX - PILL.w / 2 + 48, CX, hub), CY, 34, { color: C.ink2, lw: 1.5, draw: ramp(lt, 0, 0.22), a: (1 - ramp(lt, 0.5, 0.62)) * ia });
  icon(ctx, 'globe', CX, CY, 42, { color: C.ink2, lw: 1.3, a: ramp(lt, 0.58, 0.72) * ia });
  const n = Math.floor(prog(lt, 0.04, 0.4) * QUERY.length), ta = 1 - ramp(lt, 0.42, 0.52);
  const tw = text(ctx, QUERY.slice(0, n), CX - PILL.w / 2 + 84, CY + 1, { size: 28, wght: 400, color: C.ink, base: 'middle', a: ta });
  if (ta > 0) { ctx.globalAlpha = ta; ctx.fillStyle = C.ink; ctx.fillRect(CX - PILL.w / 2 + 86 + tw, CY - 17, 2, 34); ctx.globalAlpha = 1; }
}

// ---- 8 · voice ---------------------------------------------------------------------------
const SYL = [1, 0.5, 0.95, 0.3, 0.85, 1, 0.45, 0.2];      // one "syllable" per sixteenth
const WGT = [0.5, 0.82, 1, 0.74, 0.46];
export function voice(ctx, lt) {
  const split = ramp(lt, 0, 0.26, E.outCubic), merge = ramp(lt, 1.14, 1.5, E.inOutCubic);
  let env = 0;
  SYL.forEach((s, k) => { const d = lt - k * STEP; if (d >= 0) env += s * Math.exp(-d * 8.5); });
  env = Math.min(1.25, env) * (1 - merge);
  for (let i = 0; i < 5; i++) {
    const xr = (i - 2) * 46, xo = (i - 2) * 33.6;
    const x = CX + lerp(xr * split, xo, merge);
    const wob = 0.45 + 0.55 * Math.abs(Math.sin(TAU * (lt * 3.1 + i * 0.19) + i));
    const hTalk = DOT * 2 + 190 * env * WGT[i] * wob * split;
    const hOrb = 2 * Math.sqrt(Math.max(0, ORB * ORB - xo * xo));
    const h = lerp(hTalk, hOrb, merge), w = lerp(lerp(DOT * 2, 26, split), 34.2, merge);
    rr(ctx, x - w / 2, CY - h / 2, w, h, lerp(w / 2, 4, merge)); ctx.fillStyle = alpha(C.clay, 1 - ramp(lt, 1.46, 1.56)); ctx.fill();
  }
  circle(ctx, CX, CY, ORB, { fill: C.clay, a: ramp(lt, 1.32, 1.46) });
}

// ---- 9 · mobile → desktop window ---------------------------------------------------------
const APPI = { size: 168, r: 40 };
export function mobile(ctx, lt) {
  const sq = ramp(lt, 0, 0.28, E.outCubic), ph = ramp(lt, 0.3, 0.74, E.snap), wn = ramp(lt, 1.0, 1.5, E.inOutCubic);
  const w = lerp(250, WIN.w, wn), h = lerp(520, WIN.h, wn), r = lerp(50, WIN.r, wn), ps = lerp(0.55, 1, ph);
  if (ph > 0) xf(ctx, CX, CY, ps, 0, () => {
    box(ctx, CX, CY, w, h, r, { fill: C.white, shadow: { ...CARD_SHADOW, a: CARD_SHADOW.a * ph }, a: ph });
    box(ctx, CX, CY, w, h, r, { stroke: C.ink, lw: lerp(7, 0, wn), a: ph * (1 - ramp(lt, 1.0, 1.32)) });
    const pa = ph * (1 - ramp(lt, 0.98, 1.14));
    box(ctx, CX, CY - h / 2 + 34, 78, 22, 11, { fill: C.ink, a: pa });
    box(ctx, CX, CY + h / 2 - 20, 96, 5, 2.5, { fill: C.ink4, a: pa });
    trafficLights(ctx, CX - w / 2 + 30, CY - h / 2 + 28, 7, ramp(lt, 1.3, 1.52));
  });
  const is = lerp(APPI.size, 84, ph) * (1 - ramp(lt, 0.98, 1.22, E.inCubic)), iy = CY - 26 * ph;
  box(ctx, CX, iy, is, is, lerp(ORB, APPI.r, sq) * (is / APPI.size), { fill: C.clay, shadow: ph > 0.5 ? { blur: 16, y: 6, a: 0.16 } : null });
  spark(ctx, CX, iy, is * 0.68, { color: '#F7EEE6', grow: E.outBack(prog(lt, 0.06, 0.42), 1.6), rot: -0.8 * (1 - ramp(lt, 0.06, 0.6, E.outCubic)) });
}
