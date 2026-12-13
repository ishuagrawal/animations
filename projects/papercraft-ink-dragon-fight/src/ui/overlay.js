// 2D overlay drawn over the rendered frame (1920×1080): speech on torn paper slips, brushed ink marks over
// heads, brush-stroke gauges for the fight, ink bursts at impacts, the dragon's name banner.
// Everything is a pure function of time.
import { clamp, lerp, smooth, ease, spring, TAU, rng, inv } from '../core.js';

export const FONT = '"Marker Felt", "Chalkboard SE", "Arial Rounded MT Bold", "Avenir Next", sans-serif';
const INK = '#2b1e16', PAPER = '#fbf5e6', VERM = '#e23a22';

function rr(x, px, py, w, h, r) { x.beginPath(); x.roundRect(px, py, w, h, r); }
function wrap(x, text, maxW) {
  const out = []; for (const para of text.split('\n')) { let line = ''; for (const word of para.split(' ')) { const t = line ? line + ' ' + word : word; if (x.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t; } out.push(line); }
  return out;
}
// a slip of torn paper: straight-ish sides, a deckled top and bottom
function slip(x, px, py, w, h, seed) {
  const r = rng(seed * 97 + 3), n = Math.max(6, Math.round(w / 34));
  x.beginPath(); x.moveTo(px + (r() - 0.5) * 4, py + (r() - 0.5) * 4);
  for (let i = 1; i <= n; i++) x.lineTo(px + (i / n) * w + (r() - 0.5) * 3, py + (r() - 0.5) * 7);
  x.lineTo(px + w + (r() - 0.5) * 5, py + h * 0.5 + (r() - 0.5) * 6);
  for (let i = n; i >= 0; i--) x.lineTo(px + (i / n) * w + (r() - 0.5) * 3, py + h + (r() - 0.5) * 7);
  x.closePath();
}
// one loaded brush stroke from (px, py) to the right: bristle lines that thin and break toward the end
function brushBar(x, px, py, len, h, color, seed, alpha = 1) {
  if (len <= 2) return; const r = rng(seed * 131 + 7), n = Math.max(6, Math.round(h / 2.2));
  x.save(); x.lineCap = 'round'; x.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    const v = i / (n - 1) - 0.5, edge = Math.abs(v) * 2, l = len * (1 - edge * edge * 0.12) * (0.9 + r() * 0.1), y = py + v * h * (0.92 + r() * 0.1), dryAt = l * (0.55 + r() * 0.4);
    x.globalAlpha = alpha * (0.75 + r() * 0.25); x.lineWidth = h / n * (1.3 + r() * 0.5);
    x.beginPath(); x.moveTo(px - (1 - edge) * h * 0.25, y); x.quadraticCurveTo(px + l * 0.5, y + (r() - 0.5) * 3, px + dryAt, y + (r() - 0.5) * 2); x.stroke();
    // the dry end: broken dashes
    let d = dryAt; while (d < l) { const seg = 6 + r() * 18, gap = 3 + r() * 10 * (d / l); x.beginPath(); x.moveTo(px + d, y); x.lineTo(px + Math.min(l, d + seg), y + (r() - 0.5) * 2); x.stroke(); d += seg + gap; }
  }
  x.restore();
}

// Speech on a paper slip anchored above a screen point (sx, sy = the speaker's head). Types on at `cps`.
// o: { text, t0, t1, cps, w, size, shout }
export function bubble(x, t, sx, sy, o) {
  const { text, t0, t1, cps = 34, size = 44, shout = false } = o;
  if (t < t0 || t > t1) return;
  const a = spring((t - t0) * 2.4, 2.6, 0.5) * (1 - smooth(t1 - 0.18, t1, t)), k = Math.max(0.001, a);
  x.save(); x.font = `${size}px ${FONT}`; x.textBaseline = 'middle';
  const maxW = o.w || 620, lines = wrap(x, text, maxW), lh = size * 1.25, tw = Math.max(...lines.map(l => x.measureText(l).width)), bw = tw + 76, bh = lines.length * lh + 44;
  const bx = clamp(sx - bw / 2 + (o.dx || 0), 40, 1920 - bw - 40), by = Math.max(30, sy - bh - 64 + (o.dy || 0)), tilt = shout ? -0.05 : -0.018;
  x.translate(bx + bw / 2, by + bh); x.rotate(tilt); x.scale(k, k); x.translate(-(bx + bw / 2), -(by + bh));
  x.globalAlpha = clamp(a * 1.6);
  const tx = clamp(sx, bx + 50, bx + bw - 50);
  const tail = () => { x.beginPath(); x.moveTo(tx - 20, by + bh - 6); x.lineTo(sx + (sx < tx ? -4 : 4), by + bh + 44); x.lineTo(tx + 22, by + bh - 6); x.closePath(); };
  x.shadowColor = 'rgba(40,20,10,.3)'; x.shadowBlur = 14; x.shadowOffsetY = 7; x.fillStyle = PAPER; slip(x, bx, by, bw, bh, text.length); x.fill(); x.shadowColor = 'transparent';
  tail(); x.fill();
  x.lineJoin = 'round'; x.lineWidth = shout ? 7 : 4; x.strokeStyle = shout ? VERM : INK; slip(x, bx, by, bw, bh, text.length); x.stroke();
  x.fillStyle = PAPER; x.fillRect(tx - 17, by + bh - 9, 36, 10);                       // open the border where the tail joins
  x.beginPath(); x.moveTo(tx - 20, by + bh - 4); x.lineTo(sx + (sx < tx ? -4 : 4), by + bh + 44); x.lineTo(tx + 22, by + bh - 4); x.stroke();
  // a strip of vermilion tape at the corner
  x.save(); x.translate(bx + 22, by + 4); x.rotate(-0.5); x.globalAlpha *= 0.85; x.fillStyle = shout ? INK : VERM; x.fillRect(-26, -9, 52, 18); x.restore();
  const shown = Math.floor(Math.max(0, t - t0 - 0.18) * cps); let c = 0;
  x.fillStyle = shout ? VERM : INK; x.textAlign = 'left';
  lines.forEach((l, i) => { const n = clamp(shown - c, 0, l.length); if (n > 0) x.fillText(l.slice(0, n), bx + 38, by + 24 + lh * (i + 0.5)); c += l.length + 1; });
  x.restore();
}

// A brushed mark ("!", "?") flicked onto the air over a head, with spatter.
export function iconBubble(x, t, sx, sy, glyph, t0, dur = 1.1, color = VERM) {
  const e = t - t0; if (e < 0 || e > dur) return;
  const k = spring(e * 3, 3, 0.4) * (1 - smooth(dur - 0.15, dur, e)); if (k <= 0.001) return;
  const r = rng(glyph.charCodeAt(0) * 17 + Math.round(t0 * 10));
  x.save(); x.translate(sx, sy - 96); x.scale(k, k); x.rotate(-0.1 + Math.sin(e * 9) * 0.06 * Math.exp(-e * 3));
  x.font = `118px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.strokeStyle = PAPER; x.lineWidth = 16; x.strokeText(glyph, 0, 0); x.fillStyle = color; x.fillText(glyph, 0, 0);
  for (let i = 0; i < 9; i++) { const a = r() * TAU, d = (52 + r() * 46) * ease.out(clamp(e * 4)), s = 2 + r() * 6; x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d * 0.9, s, 0, TAU); x.fill(); }
  x.restore();
}

// Ink burst at an impact: radial brush flicks and a broken ring, gone in a third of a second.
export function impactBurst(x, t, t0, px, py, { color = INK, size = 1, dur = 0.36, seed = 1 } = {}) {
  const e = t - t0; if (e < 0 || e > dur) return;
  const k = e / dur, r = rng(seed * 311 + 9), R0 = 60 * size, R1 = (150 + 330 * ease.out(k)) * size;
  x.save(); x.translate(px, py); x.globalAlpha = 1 - k * k; x.fillStyle = color; x.strokeStyle = color; x.lineCap = 'round';
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + (r() - 0.5) * 0.2, l0 = R0 + R1 * (0.25 + r() * 0.2) * k, l1 = R1 * (0.6 + r() * 0.5), w = (5 + r() * 16) * size * (1 - k * 0.6);
    x.beginPath(); x.moveTo(Math.cos(a - 0.012 * w / size) * l0, Math.sin(a - 0.012 * w / size) * l0); x.lineTo(Math.cos(a) * l1, Math.sin(a) * l1); x.lineTo(Math.cos(a + 0.012 * w / size) * l0, Math.sin(a + 0.012 * w / size) * l0); x.closePath(); x.fill(); }
  x.lineWidth = 12 * size * (1 - k); for (let i = 0; i < 5; i++) { const a0 = r() * TAU, len = 0.5 + r() * 0.9; x.beginPath(); x.arc(0, 0, R1 * 0.42, a0, a0 + len); x.stroke(); }
  for (let i = 0; i < 16; i++) { const a = r() * TAU, d = R1 * (0.5 + r() * 0.7), s = (3 + r() * 9) * size * (1 - k); x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, s, 0, TAU); x.fill(); }
  x.restore();
}

// Fight gauges, drawn as brush strokes on two paper slips. No numbers: Clawd's stroke is vermilion, the dragon's is ink.
// a: 0..1 slide-in. hp/hpMax; boss 0..1; hitAge / bossHitAge: seconds since the last hit (the slip jolts)
export function hud(x, t, a, { hp = 10, hpMax = 10, boss = 1, bossName = 'INK DRAGON', hitAge = 9, bossHitAge = 9 } = {}) {
  if (a <= 0.001) return;
  const yo = lerp(-170, 0, ease.outBack(clamp(a)));
  const jolt = age => (age < 0.4 ? Math.sin(age * 70) * 9 * (1 - age / 0.4) : 0);
  const tag = (px, py, w, h, rot, seed) => { x.save(); x.translate(px, py); x.rotate(rot); x.shadowColor = 'rgba(30,15,8,.35)'; x.shadowBlur = 12; x.shadowOffsetY = 6; x.fillStyle = PAPER; slip(x, 0, 0, w, h, seed); x.fill(); x.shadowColor = 'transparent'; x.strokeStyle = 'rgba(60,40,24,.35)'; x.lineWidth = 2; slip(x, 0, 0, w, h, seed); x.stroke(); };
  // --- Clawd: a seal with his shape, then his stroke ---
  x.save(); x.translate(jolt(hitAge), yo);
  tag(40, 34, 470, 96, -0.014, 3);
  x.save(); x.translate(56, 48); x.rotate(-0.05); x.fillStyle = VERM; rr(x, -34, -34, 68, 68, 7); x.fill(); const u = 4.6; x.fillStyle = PAPER; x.fillRect(-4 * u, -3.4 * u, 8 * u, 6 * u); x.fillRect(-6 * u, -1.4 * u, 12 * u, 2 * u); for (const lx of [-4, -2, 1, 3]) x.fillRect(lx * u, 2.6 * u, u, 2 * u); x.fillStyle = VERM; x.fillRect(-3 * u, -2.4 * u, u, u); x.fillRect(2 * u, -2.4 * u, u, u); x.restore();
  brushBar(x, 112, 50, 330, 30, 'rgba(60,40,24,.16)', 5);
  brushBar(x, 112, 50, 330 * clamp(hp / hpMax), 30, hp <= 2 ? '#b3261a' : VERM, 5);
  x.restore(); x.restore();
  // --- the dragon: its name, then its stroke of ink (it refills when it drinks) ---
  x.save(); x.translate(jolt(bossHitAge), yo);
  tag(1920 - 40 - 600, 34, 600, 96, 0.012, 9);
  x.font = `30px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = INK; x.fillText(bossName, 26, 24);
  brushBar(x, 30, 62, 540, 30, 'rgba(60,40,24,.16)', 11);
  brushBar(x, 30, 62, 540 * clamp(boss), 30, '#0d0c10', 11);
  x.restore(); x.restore();
}

// Boss introduction banner: a torn paper strip sweeps in with a brush swash and the name.
export function bossBanner(x, t, t0, dur, { name = 'THE INK DRAGON', sub = 'born of a single drop' } = {}) {
  const e = t - t0; if (e < 0 || e > dur) return;
  const inn = ease.out5(clamp(e / 0.45)), out = ease.in(clamp((e - dur + 0.4) / 0.4)), cx = lerp(-1300, 0, inn) + out * 2300;
  x.save(); x.translate(cx, 0);
  const r = rng(77), y0 = 700, hgt = 220;
  // torn paper strip
  x.shadowColor = 'rgba(20,10,6,.4)'; x.shadowBlur = 24; x.shadowOffsetY = 10; x.fillStyle = '#f6efdf'; x.beginPath(); x.moveTo(120, y0);
  for (let i = 0; i <= 40; i++) x.lineTo(120 + i * 42, y0 + (r() - 0.5) * 10);
  for (let i = 40; i >= 0; i--) x.lineTo(120 + i * 42, y0 + hgt + (r() - 0.5) * 12);
  x.closePath(); x.fill(); x.shadowColor = 'transparent';
  // brush swash
  x.fillStyle = '#0d0c10'; x.beginPath(); x.moveTo(170, y0 + 150); x.bezierCurveTo(500, y0 + 20, 1100, y0 + 30, 1500, y0 + 90); x.bezierCurveTo(1100, y0 + 60, 520, y0 + 70, 220, y0 + 200); x.closePath(); x.globalAlpha = 0.9; x.fill();
  for (let i = 0; i < 14; i++) { x.globalAlpha = 0.5 + r() * 0.4; x.fillRect(1380 + r() * 260, y0 + 60 + r() * 60, 40 + r() * 120, 2 + r() * 3); }
  x.globalAlpha = 1;
  // red seal square
  x.save(); x.translate(250, y0 + 110); x.rotate(-0.06); x.fillStyle = '#d9281c'; rr(x, -58, -58, 116, 116, 10); x.fill(); x.fillStyle = '#f6efdf'; x.font = `74px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('墨', 0, 6); x.restore();
  const typed = clamp((e - 0.35) / 0.5);
  x.font = `118px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const nm = name.slice(0, Math.ceil(name.length * typed));
  x.strokeStyle = '#f6efdf'; x.lineWidth = 16; x.strokeText(nm, 350, y0 + 92); x.fillStyle = '#16131a'; x.fillText(nm, 350, y0 + 92);
  x.globalAlpha = clamp((e - 0.9) / 0.4); x.font = `44px ${FONT}`; x.fillStyle = '#7a2a12'; x.fillText(sub, 356, y0 + 176);
  x.restore();
}

// debug: sample of every element + font check
export function debugUI() {
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d'); x.fillStyle = '#6c8f6a'; x.fillRect(0, 0, 1920, 1080);
  bubble(x, 5, 600, 560, { text: 'Three more lanterns, Clawd!', t0: 0, t1: 9 });
  bubble(x, 5, 1400, 620, { text: 'THE SKY!', t0: 0, t1: 9, shout: true, size: 64 });
  iconBubble(x, 0.6, 300, 800, '!', 0); iconBubble(x, 0.6, 420, 800, '?', 0, 1.1, '#2f6fc0');
  impactBurst(x, 0.12, 0, 1000, 820, { color: '#e23a22' }); impactBurst(x, 0.2, 0, 1500, 820, {});
  hud(x, 5, 1, { hp: 7, boss: 0.62 }); bossBanner(x, 2, 0, 4);
  return c.toDataURL('image/png');
}
if (typeof window !== 'undefined') window.DBG = { ...(window.DBG || {}), ui: debugUI };
