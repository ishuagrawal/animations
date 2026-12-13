// Claude the mascot, measured from refs/claude-mascot.png (unit u = 18.3 px in the sheet):
//   body 8u x 6u · arms 2u x 2u at rows 2-4 on each side · four legs 1u x 2u at x 0-1, 2-3, 5-6, 7-8
//   eyes 1u x 1u at (1..2, 1..2) and (6..7, 1..2) · colour #DA7758, eyes black.
// Drawn as a cel character in the reference's manner: thin dark line, flat base, one hard shadow tone
// away from the light, a rim light towards it, and a soft bounce from the water underneath.
// Origin = centre of the feet, y up, metres. Height 0.78 m.
import { clamp } from './core.js';
import { css, mixc } from './looks.js';

export const U = 0.78 / 8;
const LEGS = [-4, -2, 1, 3];

// pose: { tilt, squash, sit (0..1 legs tucked), lookX, lookY (-1..1), blink (0..1), happy (0..1),
//         armL, armR (radians, + raises the arm), armLLen, armRLen (1 = normal), back (seen from behind),
//         glint ([r,g,b] reflected in the eyes), glintAmt, bounce ([r,g,b] light from the water), bounceAmt }
export function drawClaude(ctx, pal, pose = {}, px = 0.002) {
  const P = { tilt: 0, squash: 0, sit: 0, lookX: 0, lookY: 0, blink: 0, happy: 0, armL: 0, armR: 0, armLLen: 1, armRLen: 1, back: false, glintAmt: 0, bounceAmt: 0, alpha: 1, ...pose };
  const col = pal.claude, s = pal.side, u = U;
  const legH = 2 * u * (1 - P.sit * 0.8), by = legH, top = legH + 6 * u;
  const armM = sd => new DOMMatrix().translate(sd * 4 * u, by + 3 * u).rotate((sd * (sd < 0 ? P.armL : P.armR)) * 180 / Math.PI);
  const armLen = sd => (sd < 0 ? P.armLLen : P.armRLen);
  // whole silhouette as one path
  const sil = new Path2D();
  for (const lx of LEGS) sil.rect(lx * u, 0, u, legH + 0.012);
  sil.rect(-4 * u, by, 8 * u, 6 * u);
  for (const sd of [-1, 1]) { const a = new Path2D(); a.rect(sd > 0 ? -0.012 : -2 * u * armLen(sd), -u, 2 * u * armLen(sd) + 0.012, 2 * u); sil.addPath(a, armM(sd)); }
  ctx.save();
  ctx.rotate(P.tilt);
  ctx.scale(1 + P.squash * 0.5, 1 - P.squash);
  ctx.globalAlpha = P.alpha;
  // line
  ctx.lineJoin = 'miter';
  ctx.lineWidth = Math.max(0.012, 2.2 * px); ctx.strokeStyle = css(mixc(col.shade, [0.02, 0.02, 0.08], 0.55)); ctx.stroke(sil);
  ctx.fillStyle = css(col.base); ctx.fill(sil);
  ctx.save(); ctx.clip(sil);
  // hard shadow: the side away from the light, the belly edge, the inner legs, under the arms
  ctx.fillStyle = css(col.shade);
  const sw = 1.5 * u;
  ctx.fillRect(s < 0 ? 4 * u - sw : -4 * u, by, sw, 6 * u);
  ctx.fillRect(-4 * u, by, 8 * u, 0.5 * u);
  for (const lx of LEGS) ctx.fillRect(lx * u + (s < 0 ? 0.45 * u : 0), 0, 0.55 * u, legH);
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.transform(...(m => [m.a, m.b, m.c, m.d, m.e, m.f])(armM(sd)));
    const len = armLen(sd), x0 = sd > 0 ? 0 : -2 * u * len;
    ctx.fillRect(x0, -u, 2 * u * len, 0.6 * u);
    if (sd === -s) ctx.fillRect(x0, -u, 2 * u * len, 2 * u);
    ctx.restore();
  }
  // soft light from above, bounce from the water below
  let g = ctx.createLinearGradient(0, top, 0, top - 3.2 * u);
  g.addColorStop(0, css(mixc(col.base, col.rim, 0.55), 0.38)); g.addColorStop(1, css(col.base, 0));
  ctx.fillStyle = g; ctx.fillRect(-7 * u, -u, 14 * u, 10 * u);
  if (P.bounceAmt > 0.01) {
    g = ctx.createLinearGradient(0, -0.02, 0, by + 2.6 * u);
    g.addColorStop(0, css(P.bounce, 0.7 * P.bounceAmt)); g.addColorStop(1, css(P.bounce, 0));
    ctx.fillStyle = g; ctx.fillRect(-7 * u, -u, 14 * u, 10 * u);
  }
  // rim light: top edge and the edge facing the light
  const rw = Math.max(0.012, 1.8 * px);
  ctx.fillStyle = css(col.rim, 0.25 + 0.75 * pal.rimAmt);
  ctx.fillRect(-4 * u, top - rw, 8 * u, rw);
  ctx.fillRect(s < 0 ? -4 * u : 4 * u - rw, by, rw, 6 * u);
  for (const lx of LEGS) ctx.fillRect(s < 0 ? lx * u : lx * u + u - rw, 0, rw, legH);
  {
    const sd = s, len = armLen(sd);
    ctx.save(); ctx.transform(...(m => [m.a, m.b, m.c, m.d, m.e, m.f])(armM(sd)));
    ctx.fillRect(sd > 0 ? 0 : -2 * u * len, u - rw, 2 * u * len, rw);
    ctx.fillRect(sd > 0 ? 2 * u * len - rw : -2 * u * len, -u, rw, 2 * u);
    ctx.restore();
  }
  ctx.restore();
  // eyes
  if (!P.back) {
    const ey = top - 2 * u, ew = u, eh = u * (1 - 0.9 * clamp(P.blink));
    const ox = P.lookX * 0.32 * u, oy = P.lookY * 0.30 * u;
    for (const ex of [-3 * u, 2 * u]) {
      const x0 = ex + ox, y0 = ey + oy + (u - eh) / 2;
      ctx.fillStyle = css(col.eye);
      ctx.beginPath();
      if (P.happy > 0.5 && P.blink < 0.5) {              // happy: an upturned arc made of blocks
        ctx.rect(x0, y0 + eh * 0.45, ew, eh * 0.55); ctx.rect(x0, y0, ew * 0.3, eh * 0.5); ctx.rect(x0 + ew * 0.7, y0, ew * 0.3, eh * 0.5);
      } else ctx.rect(x0, y0, ew, eh);
      ctx.fill();
      if (P.glintAmt <= 0.01 && P.blink < 0.5 && P.happy < 0.5) {   // a small catch-light keeps the eyes alive
        ctx.fillStyle = css(mixc(col.rim, [1, 1, 1], 0.3), 0.42);
        ctx.fillRect(x0 + (s < 0 ? 0.14 : 0.62) * ew, y0 + eh * 0.62, ew * 0.24, eh * 0.24);
      }
      if (P.glintAmt > 0.01 && P.blink < 0.6) {            // what the eyes are reflecting
        const gl = P.glint || [1, 1, 1];
        ctx.fillStyle = css(gl, 0.95 * P.glintAmt);
        ctx.fillRect(x0 + (s < 0 ? 0.12 : 0.54) * ew, y0 + eh * 0.54, ew * 0.34, eh * 0.34);
        ctx.fillStyle = css(mixc(gl, [1, 1, 1], 0.4), 0.55 * P.glintAmt);
        ctx.fillRect(x0 + (s < 0 ? 0.62 : 0.16) * ew, y0 + eh * 0.14, ew * 0.2, eh * 0.2);
      }
    }
  }
  ctx.restore();
}

// soft contact shadow under the feet
export function contactShadow(ctx, w, alpha, colr) {
  ctx.save();
  ctx.scale(1, 0.16);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
  g.addColorStop(0, css(colr, alpha)); g.addColorStop(1, css(colr, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// rig-local position of the outer bottom corner of the left arm (the "hand"), after sit / arm / tilt
export function leftHand(pose = {}) {
  const P = { tilt: 0, sit: 0, armL: 0, armLLen: 1, ...pose };
  const u = U, legH = 2 * u * (1 - P.sit * 0.8), by = legH;
  const ax = -2 * u * P.armLLen, ay = -u, a = -P.armL;
  const x = -4 * u + ax * Math.cos(a) - ay * Math.sin(a), y = by + 3 * u + ax * Math.sin(a) + ay * Math.cos(a);
  const c = Math.cos(P.tilt), sn = Math.sin(P.tilt);
  return [x * c - y * sn, x * sn + y * c];
}
