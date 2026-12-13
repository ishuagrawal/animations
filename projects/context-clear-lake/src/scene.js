// Scene composer: turns one frame description into a picture.
// World A (Claude's, above the water) and world B (the human's, mirrored in the lake) are each a
// shader plate plus a 2D overlay drawn with the same camera; the water shader joins them.
import { W, H, FPS, clamp, lerp, TAU, rng } from './core.js';
import { Painter } from './gl/painter.js';
import { mirror, project, at, skyPoint, horizonY } from './cam.js';
import { drawBack, drawSpit, drawTree, ground, ZS, ZT, TREE_X, TREE } from './land.js';
import { drawClaude, contactShadow, U } from './claude.js';
import { drawHuman, drawBust } from './human.js';
import { css, mixc } from './looks.js';

export const CX = 0.45;                         // where Claude and the human stand (x along the spit)
export const CUR = { x: -0.08, z: ZS - 0.12 };   // the cursor / the place where they touch the water
export const FONT = '600 74px Menlo, "SF Mono", "DejaVu Sans Mono", monospace';

let painter, oa, ob, sf, tp, ga, gb, gs, gt;
export function initScene() {
  painter = new Painter(W, H);
  try { const gl = painter.gl, e = gl.getExtension('WEBGL_debug_renderer_info'); console.log('GL:', e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch {}
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  oa = mk(); ob = mk(); sf = mk(); tp = mk();
  // software canvases: uploads to the painter are then plain memory copies (no cross-context GPU sync)
  const cx = c => c.getContext('2d', { willReadFrequently: true });
  ga = cx(oa); gb = cx(ob); gs = cx(sf); gt = cx(tp);
  return painter;
}

// ---------------------------------------------------------------- small FX (all analytic in t)
const BR = rng(4242);
const BIRDS = Array.from({ length: 11 }, (_, i) => ({ dx: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.024 + (BR() - 0.5) * 0.012, dy: -Math.ceil(i / 2) * 0.011 + (BR() - 0.5) * 0.008, ph: BR() * TAU, sz: lerp(0.8, 1.2, BR()) }));
function birds(g, c, pal, t, b) {             // b = { az, el, amt }
  g.save();
  g.strokeStyle = css(mixc(pal.dark, [0, 0, 0], 0.3), b.amt);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const k of BIRDS) {
    const p = skyPoint(c, b.az + k.dx, b.el + k.dy + Math.sin(t * 0.7 + k.ph) * 0.002);
    const s = (b.size || 15) * k.sz, fl = Math.sin(t * 7.5 + k.ph);
    g.lineWidth = Math.max(1.6, s * 0.16);
    g.beginPath();
    g.moveTo(p.x - s, p.y - fl * s * 0.45);
    g.quadraticCurveTo(p.x - s * 0.45, p.y - s * 0.28 - fl * s * 0.2, p.x, p.y);
    g.quadraticCurveTo(p.x + s * 0.45, p.y - s * 0.28 - fl * s * 0.2, p.x + s, p.y - fl * s * 0.45);
    g.stroke();
  }
  g.restore();
}
const FR = rng(9001);
const FLIES = Array.from({ length: 46 }, () => ({ x: lerp(1.7, 9.5, FR()), y: lerp(0.25, 3.6, FR() * FR()), z: lerp(-1.2, 1.4, FR()), ph: FR() * TAU, sp: lerp(0.3, 0.8, FR()), r: lerp(0.7, 1.3, FR()) }));
function fireflies(g, c, t, amt) {
  if (amt <= 0.01) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const f of FLIES) {
    const x = f.x + Math.sin(t * f.sp + f.ph) * 0.35, y = f.y + Math.sin(t * f.sp * 1.3 + f.ph * 2) * 0.22 + ground(Math.max(0, f.x)) * 0.6;
    const p = project(c, x, y, ZS + 1 + f.z);
    const a = amt * (0.35 + 0.65 * Math.max(0, Math.sin(t * 1.7 * f.sp + f.ph * 3)));
    const r = Math.max(2.2, 0.05 * p.s) * f.r;
    const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
    gr.addColorStop(0, `rgba(255,244,170,${0.95 * a})`); gr.addColorStop(0.25, `rgba(210,255,150,${0.4 * a})`); gr.addColorStop(1, 'rgba(160,255,160,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r * 4, 0, TAU); g.fill();
  }
  g.restore();
}
// leaves that have just let go rise as motes of light. m = { t0, t1 } the span over which leaf goes 1 -> 0
function motes(g, c, pal, t, m) {
  if (!m || t < m.t0) return;
  const L = pal.leaf || [[0.2, 0.5, 0.4], [0.2, 0.5, 0.4], [0.4, 0.8, 0.6], [0.7, 1, 0.8]];
  g.save(); g.globalCompositeOperation = 'screen';
  const gy = ground(TREE_X) * 0.8;
  for (let i = 0; i < TREE.dabs.length; i += 7) {
    const d = TREE.dabs[i];
    const tr = m.t0 + (1 - d.sel) * (m.t1 - m.t0);
    const age = t - tr;
    if (age < 0 || age > 2.2) continue;
    const x = TREE_X + d.x + Math.sin(d.ph + age * 2) * 0.12 * age - 0.25 * age * (0.5 + d.k);
    const y = gy + d.y + age * (0.5 + d.k * 0.5) + age * age * 0.22;
    const p = project(c, x, y, ZT);
    const a = (1 - age / 2.2) ** 1.5 * Math.min(1, age * 3) * 0.55;
    const r = Math.max(1.4, d.r * p.s * 0.42);
    const col = mixc(L[2], [1, 1, 1], 0.35 + 0.4 * age / 2.2);
    const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.6);
    gr.addColorStop(0, css(col, 0.85 * a)); gr.addColorStop(1, css(col, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r * 2.6, 0, TAU); g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------- overlays
function drawWorld(g, c, look, st, side) {
  const pal = look.p, t = st.t;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  if (st.noLand) return;
  drawBack(g, c, pal);
  drawTree(g, c, pal, t, { leaf: side === 'A' ? (st.leafA ?? 1) : 1 });
  if (st.birds) birds(g, c, pal, t, st.birds);
  drawSpit(g, c, pal, t, { grow: side === 'A' ? (st.growA ?? 1) : 1 });
  const gx = CX, gy = ground(gx) - 0.012;
  const cl = st.claude;
  const ca = side === 'A' ? 1 : (st.ownRefl ?? 0);
  if (cl && ca > 0.01 && !cl.hide) {
    at(g, c, gx + (cl.dx || 0), gy + (cl.dy || 0), ZS - 0.12, (_, p) => {
      contactShadow(g, 0.6, 0.35 * ca * (1 - Math.min(1, (cl.dy || 0) * 4)), pal.ground[0]);
      drawClaude(g, pal, { ...cl.pose, alpha: ca }, 1 / p.s);
    });
  }
  const hu = st.human;
  if (side === 'B' && hu && hu.alpha > 0.01) {
    at(g, c, gx + (hu.dx || 0), gy, ZS - 0.12, (_, p) => {
      g.globalAlpha = hu.alpha;
      contactShadow(g, 0.45, 0.3, pal.ground[0]);
      drawHuman(g, pal, hu.pose, { px: 1 / p.s, eyes: p.s > 150, back: hu.back });
      g.globalAlpha = 1;
    });
  }
  fireflies(g, c, t, side === 'A' ? (st.fliesA ?? 0) : (st.fliesB ?? 0));
  if (side === 'A') motes(g, c, st.motePal || pal, t, st.motes);
}

function drawSurf(g, c, st) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  let any = false;
  const cu = st.cursor;
  if (cu && cu.a > 0.01) {
    any = true;
    const p = project(c, CUR.x, 0, CUR.z);
    const hb = Math.max(9, 0.21 * p.s), w = Math.max(2.4, 0.024 * p.s);
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, hb * 2.6);
    gr.addColorStop(0, `rgba(190,215,255,${0.42 * cu.a})`); gr.addColorStop(1, 'rgba(150,190,255,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(p.x, p.y, hb * 1.7, hb * 2.6, 0, 0, TAU); g.fill();
    g.fillStyle = `rgba(240,246,255,${cu.a})`;
    g.fillRect(p.x - w / 2, p.y - hb, w, hb);
    g.fillStyle = `rgba(215,230,255,${0.6 * cu.a})`;
    g.fillRect(p.x - w / 2, p.y, w, hb * 0.85);
    g.restore();
  }
  const tx = st.text;
  if (tx && tx.a > 0.01) {
    any = true;
    g.save();
    g.font = FONT; g.textBaseline = 'middle';
    const cw = g.measureText('m').width, full = cw * tx.str.length;
    const x0 = tx.x - full / 2, y0 = tx.y;
    g.globalCompositeOperation = 'lighter';
    for (let pass = 0; pass < 2; pass++) {
      g.shadowColor = `rgba(120,200,255,${0.9 * tx.a})`; g.shadowBlur = pass ? 6 : 34;
      for (let i = 0; i < tx.n; i++) {
        const pop = tx.pop && i === tx.n - 1 ? tx.pop : 0;
        g.fillStyle = `rgba(${pass ? '244,250,255' : '150,210,255'},${(pass ? 1 : 0.55) * tx.a})`;
        g.save(); g.translate(x0 + cw * (i + 0.5), y0); g.scale(1 + pop * 0.22, 1 + pop * 0.22);
        g.fillText(tx.str[i], -cw / 2, 0); g.restore();
      }
    }
    if (tx.caret > 0.01) {
      g.shadowBlur = 20; g.fillStyle = `rgba(240,248,255,${tx.caret * tx.a})`;
      g.fillRect(x0 + cw * tx.n + 6, y0 - 40, 7, 80);
    }
    g.restore();
  }
  return any;
}

// dark reeds close to the lens, for depth (screen space)
const GR = rng(555);
const FG = Array.from({ length: 34 }, () => ({ x: GR(), h: lerp(0.16, 0.42, GR()), lean: (GR() - 0.5) * 0.5, w: lerp(5, 11, GR()), ph: GR() * TAU, head: GR() }));
function foreground(ctx, pal, t, fg) {
  ctx.save();
  ctx.filter = 'blur(2.5px)';
  for (const r of FG) {
    const side = r.x < 0.5 ? 0 : 1;
    const bx = side ? W - (1 - r.x) * 2 * fg.spread * W : r.x * 2 * fg.spread * W;
    const h = r.h * H * fg.amt, sway = Math.sin(t * 0.8 + r.ph) * 0.05 + (side ? -0.25 : 0.25) + r.lean;
    const tx = bx + sway * h, ty = H - h;
    ctx.beginPath();
    ctx.moveTo(bx - r.w, H + 4);
    ctx.quadraticCurveTo(bx + sway * h * 0.25, H - h * 0.6, tx, ty);
    ctx.quadraticCurveTo(bx + r.w * 0.3 + sway * h * 0.3, H - h * 0.55, bx + r.w, H + 4);
    ctx.closePath();
    ctx.fillStyle = css(mixc(pal.grass[0], pal.ground[0], 0.5));
    ctx.fill();
    if (r.head > 0.6) { ctx.beginPath(); ctx.ellipse(tx, ty + 14, 7, 30, sway * 0.6, 0, TAU); ctx.fillStyle = css(mixc(pal.ground[1], pal.grass[1], 0.3)); ctx.fill(); }
  }
  ctx.restore();
}
// POV: Claude's own arms at the edges of the frame, out of focus
function povArms(ctx, pal, a) {
  const col = pal.claude;
  ctx.save(); ctx.filter = 'blur(6px)';
  for (const sd of [-1, 1]) {
    ctx.save();
    ctx.translate(960 + sd * (a.x ?? 880), 1010 + (a.dy || 0));
    ctx.rotate(sd * 0.16);
    ctx.fillStyle = css(col.base); ctx.fillRect(-150, -120, 300, 420);
    ctx.fillStyle = css(col.shade); ctx.fillRect(sd > 0 ? -150 : 40, -120, 110, 420);
    ctx.fillStyle = css(col.rim, 0.7); ctx.fillRect(-150, -120, 300, 9);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- one frame
export function compose(st) {
  const c = st.cam, cB = st.camB || mirror(c);
  const A = st.A, B = st.B;
  if (st.pov) {
    ga.setTransform(1, 0, 0, 1, 0, 0); ga.clearRect(0, 0, W, H);
    gb.setTransform(1, 0, 0, 1, 0, 0); gb.clearRect(0, 0, W, H);
    drawBust(gb, B.p, st.pov.bust);
  } else {
    drawWorld(ga, c, A, st, 'A');
    drawWorld(gb, cB, B, st, 'B');
  }
  const hasSurf = drawSurf(gs, c, st);
  // rings on the water
  const rings = [], ringCol = [];
  for (let i = 0; i < 6; i++) {
    const r = st.rings?.[i];
    rings.push(r ? [r.x, r.z, r.t0, r.amt] : [0, 0, 0, 0]);
    ringCol.push(r ? r.col : [0, 0, 0]);
  }
  // lens flares for the suns (A in the sky, B in the water)
  const flare = [[0, 0, 0], [0, 0, 0]], flareCol = [A.u.uSunCol, B.u.uSunCol];
  const fa = (st.flareA ?? 1) * A.u.uSunAmt, fb = (st.flareB ?? 0.45) * B.u.uSunAmt;
  if (fa > 0.01 && !st.pov) { const p = skyPoint(c, A.u.uSun[0] - A.u.uAzOff, A.u.uSun[1]); flare[0] = [p.x, p.y, fa]; }
  if (fb > 0.01 && !st.pov) { const p = skyPoint(cB, B.u.uSun[0] - B.u.uAzOff, B.u.uSun[1]); flare[1] = [p.x, H - p.y, fb]; }
  // things close to the lens go on top, after bloom
  let hasTop = false;
  gt.setTransform(1, 0, 0, 1, 0, 0); gt.clearRect(0, 0, W, H);
  if (st.fg) { foreground(gt, A.p, st.t, st.fg); hasTop = true; }
  if (st.pov?.arms) { povArms(gt, A.p, st.pov.arms); hasTop = true; }
  return painter.render({
    time: st.time ?? st.t, camA: c, camB: cB, lookA: A.u, lookB: B.u, ovA: oa, ovB: ob, ovBFlip: !!st.pov,
    water: { ...B.w, uGlitAz: B.w.uGlitAz - B.u.uAzOff, uPov: st.pov ? 1 : 0, uRing: rings, uRingCol: ringCol, ...(st.water || {}) },
    surf: hasSurf ? sf : null, top: hasTop ? tp : null,
    fin: { bloom: 0.34, diffuse: 0.06, thr: 0.8, flare, flareCol, vig: 0.2, grain: 0.02, ca: 0.5, seed: (Math.floor(st.t * FPS / 2) % 997) * 0.731, ...(st.fin || {}), ...(st.post || {}) },
  });
}
export { horizonY };
