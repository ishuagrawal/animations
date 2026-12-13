// Hand-lettered 2D layer: display type, bursts, splatter and interface chips.
// All coordinates are in 1920x1080.
import { clamp, ease, invLerp, rng, spring, TAU } from '../core/util.js';

export const FONT = {
  comic: '"Bangers"', heavy: '"Anton"', marker: '"Permanent Marker"', mono: '"Space Mono"',
};

export function font(g, size, face = FONT.comic, extra = '') { g.font = `${extra} ${size}px ${face}`.trim(); }

// Giant display lettering with layered misprint and thick ink outline.
export function bigText(g, text, x, y, o = {}) {
  const {
    size = 260, face = FONT.comic, fill = '#ffffff', edge = '#0a0618', a = '#ff1fb4', b = '#19e6ff', off = 12,
    rot = 0, scale = 1, skew = -.08, stroke = size * .075, align = 'center', alpha = 1, track = 2,
  } = o;
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y); g.rotate(rot); g.scale(scale, scale); g.transform(1, 0, skew, 1, 0, 0);
  font(g, size, face);
  g.letterSpacing = track + 'px';
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.miterLimit = 2;
  g.lineWidth = stroke * 1.7; g.strokeStyle = edge; g.strokeText(text, off * .8, off);
  g.fillStyle = a; g.fillText(text, -off, off * .25);
  g.fillStyle = b; g.fillText(text, off, -off * .25);
  g.lineWidth = stroke; g.strokeStyle = edge; g.strokeText(text, 0, 0);
  g.fillStyle = fill; g.fillText(text, 0, 0);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.restore();
  g.restore();
}

export function starPath(g, x, y, r0, r1, n, seed = 1, jitter = .45, spin = 0) {
  const r = rng(seed);
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = i / (n * 2) * TAU + spin + r.range(-.06, .06) * jitter * 3;
    const rad = (i % 2 ? r0 : r1) * (1 + r.range(-jitter, jitter));
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath();
}

export function burst(g, x, y, rad, seed, color, o = {}) {
  const { n = 13, inner = .42, jitter = .35, spin = 0, sx = 1, sy = 1, stroke = null, width = 6 } = o;
  g.save(); g.translate(x, y); g.scale(sx, sy);
  starPath(g, 0, 0, rad * inner, rad, n, seed, jitter, spin);
  g.fillStyle = color; g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
  g.restore();
}

export function splatter(g, x, y, rad, n, seed, color) {
  const r = rng(seed);
  g.save(); g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.pow(r(), .6) * rad, s = Math.pow(r(), 3) * rad * .035 + 1.5;
    g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * (1 + r() * 2), s, a, 0, TAU); g.fill();
  }
  g.restore();
}

// Radiating brush slashes.
export function rays(g, x, y, r0, r1, n, seed, color, width = 5) {
  const r = rng(seed);
  g.save(); g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, a0 = r0 * r.range(.6, 1.5), a1 = r1 * r.range(.5, 1.2), w = width * r.range(.3, 1.6);
    const ca = Math.cos(a), sa = Math.sin(a);
    g.beginPath();
    g.moveTo(x + ca * a0, y + sa * a0);
    g.lineTo(x + ca * a1 - sa * w, y + sa * a1 + ca * w);
    g.lineTo(x + ca * a1 + sa * w, y + sa * a1 - ca * w);
    g.closePath(); g.fill();
  }
  g.restore();
}

// A small interface chip naming the ability on screen: orange dot, mono type. Pops in at t = 0.
export function chip(g, t, text, x, y, o = {}) {
  const { size = 34, dot = '#da7758', out = 1e9, align = 'left', blink = true } = o;
  if (t < 0 || t > out) return;
  g.save();
  font(g, size, FONT.mono, 'bold');
  const w = g.measureText(text).width + size * 2.4, h = size * 1.9;
  const ax = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  const k = ease.outBack(invLerp(0, .2, t), 2) * (1 - invLerp(out - .15, out, t));
  g.translate(ax + w / 2, y + h / 2); g.scale(k, k); g.translate(-w / 2, -h / 2);
  g.fillStyle = 'rgba(10,6,28,.84)';
  g.beginPath(); g.roundRect(0, 0, w, h, h * .26); g.fill();
  g.strokeStyle = 'rgba(218,119,88,.9)'; g.lineWidth = 3; g.stroke();
  g.fillStyle = blink && Math.floor(t * 5) % 2 ? '#ffb092' : dot;
  g.beginPath(); g.arc(size * .95, h / 2, size * .3, 0, TAU); g.fill();
  g.fillStyle = '#fff4ec'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(text, size * 1.65, h * .54);
  g.restore();
}
