// Hand-lettered 2D layer: caption boxes, stamps, onomatopoeia, bursts and splatter.
// All coordinates are in 1920x1080.
import { clamp, ease, invLerp, rng, spring, TAU } from '../core/util.js';

export const FONT = {
  comic: '"Bangers"', heavy: '"Anton"', marker: '"Permanent Marker"', mono: '"Space Mono"',
};

const dotPatterns = new Map();
function dotPattern(g, color, cell = 10, r = 2.4) {
  const k = color + cell + r;
  if (!dotPatterns.has(k)) {
    const c = document.createElement('canvas'); c.width = c.height = cell;
    const x = c.getContext('2d'); x.fillStyle = color; x.beginPath(); x.arc(cell / 2, cell / 2, r, 0, TAU); x.fill();
    dotPatterns.set(k, c);
  }
  return g.createPattern(dotPatterns.get(k), 'repeat');
}

export function font(g, size, face = FONT.comic, extra = '') { g.font = `${extra} ${size}px ${face}`.trim(); }

// Comic narration box that snaps in. t = seconds since it should appear.
export function caption(g, t, text, x, y, o = {}) {
  const {
    size = 54, face = FONT.comic, fill = '#ffe94a', color = '#0a0618', shadow = '#ff1fb4', shadow2 = '#19e6ff',
    rot = -.025, align = 'left', pad = 22, out = 1e9, track = 1.5,
  } = o;
  if (t < 0 || t > out) return;
  const lines = Array.isArray(text) ? text : [text];
  g.save();
  font(g, size, face);
  g.letterSpacing = track + 'px';
  const wid = Math.max(...lines.map(s => g.measureText(s).width)) + pad * 2;
  const lh = size * 1.04;
  const hei = lh * lines.length + pad * 1.2;
  const pop = ease.outBack(invLerp(0, .17, t), 2.4);
  const leave = out < 1e8 ? invLerp(out - .1, out, t) : 0;
  const ax = align === 'center' ? x - wid / 2 : align === 'right' ? x - wid : x;
  g.translate(ax + wid / 2, y + hei / 2);
  g.rotate(rot + (1 - pop) * .12);
  g.scale(pop * (1 + leave * .2), pop * (1 - leave));
  g.translate(-wid / 2, -hei / 2);
  const box = (dx, dy, f) => {
    g.fillStyle = f; g.beginPath();
    g.moveTo(dx - 4, dy + 3); g.lineTo(dx + wid + 6, dy - 5); g.lineTo(dx + wid, dy + hei + 4); g.lineTo(dx, dy + hei - 2);
    g.closePath(); g.fill();
  };
  box(11, 11, shadow);
  box(-6, -4, shadow2);
  box(0, 0, fill);
  g.save(); g.clip();
  g.globalAlpha = .17; g.fillStyle = dotPattern(g, '#0a0618', 9, 2.2); g.fillRect(wid * .55, -10, wid, hei + 20);
  g.restore();
  g.strokeStyle = '#0a0618'; g.lineWidth = 4; g.beginPath();
  g.moveTo(-4, 3); g.lineTo(wid + 6, -5); g.lineTo(wid, hei + 4); g.lineTo(0, hei - 2); g.closePath(); g.stroke();
  g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = 'left';
  lines.forEach((s, i) => g.fillText(s, pad, pad * .6 + lh * (i + .54)));
  g.restore();
}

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

// Rubber stamp that slams down and shudders.
export function stamp(g, t, lines, x, y, o = {}) {
  const { size = 110, color = '#ff2547', rot = -.12, bg = 'rgba(8,4,20,.82)' } = o;
  if (t < 0) return;
  const k = invLerp(0, .11, t);
  const sc = 1 + (1 - ease.in(k)) * 2.2 + (k >= 1 ? Math.exp(-(t - .11) * 14) * Math.sin((t - .11) * 60) * .05 : 0);
  g.save();
  g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(k * 1.6);
  font(g, size, FONT.heavy);
  g.letterSpacing = '3px';
  const arr = Array.isArray(lines) ? lines : [lines];
  const w = Math.max(...arr.map(s => g.measureText(s).width)) + size * .7;
  const h = arr.length * size * 1.12 + size * .4;
  g.fillStyle = bg; g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeStyle = color; g.lineWidth = size * .11; g.strokeRect(-w / 2, -h / 2, w, h);
  g.lineWidth = size * .03; g.strokeRect(-w / 2 + size * .15, -h / 2 + size * .15, w - size * .3, h - size * .3);
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  arr.forEach((s, i) => g.fillText(s, 0, (i - (arr.length - 1) / 2) * size * 1.1 + size * .05));
  // worn ink
  const r = rng(7);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 380; i++) {
    g.globalAlpha = r.range(.3, .9);
    g.beginPath(); g.arc(r.range(-w / 2, w / 2), r.range(-h / 2, h / 2), r.range(.6, size * .028), 0, TAU); g.fill();
  }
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

// Onomatopoeia on its own burst.
export function sfx(g, t, word, x, y, o = {}) {
  const { size = 190, fill = '#ffe94a', back = '#ff1fb4', rot = -.14, seed = 3, dur = .75, plate = true } = o;
  if (t < 0 || t > dur) return;
  const s = spring(t, 3.2, 11) * (1 + t * .08);
  const fade = 1 - invLerp(dur - .12, dur, t);
  g.save(); g.globalAlpha = fade;
  if (plate) {
    burst(g, x, y, size * 1.5 * s, seed, '#0a0618', { n: 14, inner: .55, sy: .62, spin: t * .4 });
    burst(g, x, y, size * 1.34 * s, seed, back, { n: 14, inner: .55, sy: .62, spin: t * .4 });
  }
  g.restore();
  bigText(g, word, x, y + size * .04, { size, fill, rot, scale: s, a: '#19e6ff', b: '#0a0618', alpha: fade });
}

// Small technical tag typed out character by character.
export function typeTag(g, t, text, x, y, o = {}) {
  const { size = 30, color = '#7ef9ff', cps = 48, bg = 'rgba(6,3,22,.78)', align = 'left' } = o;
  if (t < 0) return;
  const n = Math.min(text.length, Math.floor(t * cps));
  g.save();
  font(g, size, FONT.mono, 'bold');
  const w = g.measureText(text).width + 36;
  const ax = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  g.fillStyle = bg; g.fillRect(ax, y, w * ease.out(invLerp(0, .15, t)), size * 1.75);
  g.fillStyle = color; g.fillRect(ax, y, 6, size * 1.75);
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(text.slice(0, n) + (n < text.length || Math.floor(t * 4) % 2 ? '▌' : ''), ax + 20, y + size * .92);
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
