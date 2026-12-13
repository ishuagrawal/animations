// Printed details that sit on cards: doors, windows, signs, foliage cards, clouds, hills.
import { rng, lerp, TAU } from '../core.js';
import { cv, css, C, shade, tone, mixc, grad, rgrad, rrect, mottle, grain } from './tex.js';

// Arched plank door with a small porthole window (fits the unit bbox of an arch shape).
export function doorTex({ w = 384, h = 640, base = '#8a4f2a', frame = '#f1e2b6', glass = '#57b9bd', seed = 3 } = {}) {
  const x = cv(w, h), r = rng(seed), B = C(base);
  x.fillStyle = css(B); x.fillRect(0, 0, w, h);
  const n = 5, pw = w / n;
  for (let i = 0; i < n; i++) {
    const t = tone(B, { l: (r() - 0.5) * 0.06 });
    x.fillStyle = css(t); x.fillRect(i * pw, 0, pw, h);
    for (let k = 0; k < 6; k++) { const gx = i * pw + r() * pw; x.strokeStyle = css(shade(t, r() < 0.5 ? -0.2 : 0.14), 0.4); x.lineWidth = 2 + r() * 3; x.beginPath(); x.moveTo(gx, 0); x.bezierCurveTo(gx + (r() - 0.5) * 16, h * 0.3, gx + (r() - 0.5) * 16, h * 0.7, gx + (r() - 0.5) * 8, h); x.stroke(); }
    x.fillStyle = css(shade(B, -0.45), 0.9); x.fillRect(i * pw - 2.5, 0, 5, h);
  }
  // window
  const ww = w * 0.34, wh = w * 0.4, wx = (w - ww) / 2, wy = h * 0.2;
  x.fillStyle = css(C(frame)); rrect(x, wx - 12, wy - 12, ww + 24, wh + 24, 16); x.fill();
  x.fillStyle = grad(x, 0, wy, 0, wy + wh, [[0, shade(glass, 0.15)], [1, shade(glass, -0.12)]]); rrect(x, wx, wy, ww, wh, 8); x.fill();
  x.fillStyle = css([255, 255, 255], 0.35); x.beginPath(); x.moveTo(wx + 6, wy + wh * 0.55); x.lineTo(wx + ww * 0.6, wy + 6); x.lineTo(wx + ww * 0.85, wy + 6); x.lineTo(wx + 6, wy + wh * 0.85); x.closePath(); x.fill();
  // knob
  x.fillStyle = css(C('#f2c14e')); x.beginPath(); x.arc(w * 0.8, h * 0.6, 13, 0, TAU); x.fill(); x.fillStyle = css([255, 255, 255], 0.6); x.beginPath(); x.arc(w * 0.79, h * 0.593, 5, 0, TAU); x.fill();
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, '#000000', 0.12], [0.3, '#000000', 0], [1, '#000000', 0.1]]); x.fillRect(0, 0, w, h);
  mottle(x, w, h, { amt: 0.12, scale: 120, seed }); grain(x, w, h, { amt: 0.05 });
  return x;
}

// Window: white frame, teal glass, mullions, a painted reflection. `lit` = warm glow for evening.
export function windowTex({ w = 256, h = 340, frame = '#fbf7ea', glass = '#4fb3b8', lit = 0, seed = 5 } = {}) {
  const x = cv(w, h), G = mixc(C(glass), C('#ffd27a'), lit);
  x.fillStyle = css(C(frame)); x.fillRect(0, 0, w, h);
  const m = w * 0.13;
  x.fillStyle = grad(x, 0, m, 0, h - m, [[0, shade(G, 0.2)], [1, shade(G, -0.1)]]); x.fillRect(m, m, w - 2 * m, h - 2 * m);
  x.fillStyle = css([255, 255, 255], 0.32 + lit * 0.2); x.beginPath(); x.moveTo(m, h * 0.62); x.lineTo(w * 0.62, m); x.lineTo(w * 0.86, m); x.lineTo(m, h * 0.86); x.closePath(); x.fill();
  x.fillStyle = css(C(frame)); x.fillRect(w / 2 - m * 0.3, m, m * 0.6, h - 2 * m); x.fillRect(m, h * 0.46, w - 2 * m, m * 0.6);
  x.strokeStyle = css(shade(frame, -0.18), 0.7); x.lineWidth = 3; x.strokeRect(m, m, w - 2 * m, h - 2 * m);
  grain(x, w, h, { amt: 0.05 });
  return x;
}

// Small framed shop sign with a simple icon painter.
export function signTex({ w = 256, h = 256, bg = '#5fb9e6', frame = '#3f6fb4', icon = 'lantern', seed = 1 } = {}) {
  const x = cv(w, h);
  x.fillStyle = css(C(frame)); x.fillRect(0, 0, w, h);
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, shade(bg, 0.18)], [1, shade(bg, -0.06)]]); rrect(x, 18, 18, w - 36, h - 36, 10); x.fill();
  for (let i = 0; i < 5; i++) { x.fillStyle = css([255, 255, 255], 0.18); x.fillRect(18, 34 + i * 40, w - 36, 12); }
  x.translate(w / 2, h / 2);
  if (icon === 'lantern') {
    x.fillStyle = css(C('#f25c3b')); x.beginPath(); x.ellipse(0, 6, 54, 62, 0, 0, TAU); x.fill();
    x.strokeStyle = css(C('#c93a22')); x.lineWidth = 6; for (const k of [-0.55, 0, 0.55]) { x.beginPath(); x.ellipse(0, 6, 54 * Math.abs(k) + 2, 62, 0, 0, TAU); x.stroke(); }
    x.fillStyle = css(C('#f6c34a')); x.fillRect(-26, -70, 52, 16); x.fillRect(-26, 62, 52, 14);
  } else if (icon === 'brush') {
    x.rotate(-0.6); x.fillStyle = css(C('#8a4f2a')); x.fillRect(-9, -70, 18, 90); x.fillStyle = css(C('#f6c34a')); x.fillRect(-12, 16, 24, 16);
    x.fillStyle = css(C('#f25c3b')); x.beginPath(); x.moveTo(-14, 32); x.quadraticCurveTo(0, 96, 14, 32); x.closePath(); x.fill();
  } else if (icon === 'fish') {
    x.fillStyle = css(C('#ffd166')); x.beginPath(); x.ellipse(-8, 0, 52, 30, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(36, 0); x.lineTo(74, -30); x.lineTo(74, 30); x.closePath(); x.fill();
    x.fillStyle = '#222'; x.beginPath(); x.arc(-32, -6, 6, 0, TAU); x.fill();
  }
  x.setTransform(1, 0, 0, 1, 0, 0); grain(x, w, h, { amt: 0.05 });
  return x;
}

// A leaf card: two-tone with a vein (alpha outside the leaf handled by geometry, so opaque).
export function leafTex({ w = 128, h = 160, base = '#3fae3f', seed = 2 } = {}) {
  const x = cv(w, h), B = C(base);
  x.fillStyle = grad(x, 0, 0, w, h, [[0, shade(B, 0.28)], [0.55, B], [1, shade(B, -0.22)]]); x.fillRect(0, 0, w, h);
  x.strokeStyle = css(shade(B, 0.4), 0.7); x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, h); x.lineTo(w / 2, h * 0.08); x.stroke();
  x.lineWidth = 2.5; for (let i = 1; i < 5; i++) { const y = h * (0.2 + i * 0.15); x.beginPath(); x.moveTo(w / 2, y); x.lineTo(w * 0.12, y - h * 0.12); x.moveTo(w / 2, y); x.lineTo(w * 0.88, y - h * 0.12); x.stroke(); }
  grain(x, w, h, { amt: 0.06 }); void seed;
  return x;
}

// Bush / crown fill: saturated gradient, lighter upper-left, speckled highlight dots (the reference's dotted crowns).
export function crownTex({ w = 512, h = 512, base = '#4fc46a', seed = 4, dots = 90, hi = 0.34, lo = -0.26 } = {}) {
  const x = cv(w, h), r = rng(seed), B = C(base);
  x.fillStyle = grad(x, 0, 0, w * 0.4, h, [[0, shade(tone(B, { h: -0.03 }), hi)], [0.5, B], [1, shade(tone(B, { h: 0.04 }), lo)]]); x.fillRect(0, 0, w, h);
  x.fillStyle = rgrad(x, w * 0.36, h * 0.3, 0, w * 0.55, [[0, shade(B, 0.5), 0.55], [1, shade(B, 0.5), 0]]); x.fillRect(0, 0, w, h);
  for (let i = 0; i < dots; i++) { const px = r() * w, py = r() * h, s = 4 + r() * 9; x.fillStyle = css(r() < 0.7 ? shade(tone(B, { h: -0.05 }), 0.5) : shade(B, -0.2), 0.5 + r() * 0.3); x.beginPath(); x.ellipse(px, py, s, s * 0.8, r() * 3, 0, TAU); x.fill(); }
  mottle(x, w, h, { amt: 0.12, scale: 130, seed }); grain(x, w, h, { amt: 0.05 });
  return x;
}

// Grass tuft fill: yellow-green tips to deep green base.
export function tuftTex({ w = 128, h = 128, base = '#49c341' } = {}) {
  const x = cv(w, h), B = C(base);
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, tone(B, { h: -0.07, l: 0.22 })], [0.5, B], [1, shade(tone(B, { h: 0.03 }), -0.25)]]); x.fillRect(0, 0, w, h);
  grain(x, w, h, { amt: 0.06 });
  return x;
}

// Cloud card fill: white with a soft pale-blue underside.
export function cloudTex({ w = 512, h = 256, tint = '#bcd7f2' } = {}) {
  const x = cv(w, h);
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, '#ffffff'], [0.5, '#fbfdff'], [1, tint]]); x.fillRect(0, 0, w, h);
  grain(x, w, h, { amt: 0.04 });
  return x;
}

// A rolling hill layer printed with little tree marks (drawn in metres-agnostic 0..1 space).
export function hillTex({ w = 1024, h = 512, base = '#58b39a', seed = 6, marks = 26 } = {}) {
  const x = cv(w, h), r = rng(seed), B = C(base);
  x.fillStyle = grad(x, 0, 0, 0, h, [[0, shade(B, 0.16)], [1, shade(B, -0.12)]]); x.fillRect(0, 0, w, h);
  for (let i = 0; i < marks; i++) {
    const px = r() * w, py = h * (0.25 + r() * 0.7), s = 16 + r() * 22, c = shade(tone(B, { h: 0.03 }), -0.22);
    x.fillStyle = css(c, 0.8);
    for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(px, py - s * (1.5 - k * 0.3)); x.lineTo(px + s * (0.35 + k * 0.16), py - s * (0.7 - k * 0.45)); x.lineTo(px - s * (0.35 + k * 0.16), py - s * (0.7 - k * 0.45)); x.closePath(); x.fill(); }
    x.fillRect(px - 2.5, py - s * 0.2, 5, s * 0.5);
  }
  mottle(x, w, h, { amt: 0.14, scale: 200, seed }); grain(x, w, h, { amt: 0.05 });
  return x;
}
export { lerp };
