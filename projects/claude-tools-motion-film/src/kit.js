// Drawing kit: tokens, easing, text, shapes. Everything here is plain Canvas 2D so the same
// scene code runs under @napi-rs/canvas (render.mjs) and in a browser.
export const W = 1920, H = 1080, CX = W / 2, CY = H / 2;
// Scenes are laid out at 1× and the whole stage is magnified, so objects fill about half the frame
// height the way the reference's do.
export const ZOOM = 1.5;
export const NODE = typeof process !== 'undefined' && !!process.versions?.node;

// Colour tokens read from the Claude desktop app's stylesheet (light theme) and artwork.
export const C = {
  clay: '#D97757', clayDeep: '#C6613F', clayShade: '#BD674B',
  white: '#FFFFFF', ivory: '#FAF9F5', ivory2: '#F5F4ED', ivory3: '#F0EEE6', oat: '#E8E6DC',
  ink: '#141413', ink2: '#3D3D3A', ink3: '#73726C', ink4: '#A5A49A',
  dark0: '#30302E', dark1: '#262624', dark2: '#1F1E1D',
  sky: '#6A9BCC', olive: '#788C5D', fig: '#C46686', cactus: '#BCD1CA', heather: '#CBCADB', sand: '#E3DACC', kraft: '#D4A27F',
  blue: '#2C84DB', green: '#2B7A1F', red: '#B53333', diffAdd: '#DCEBD2', diffDel: '#F6DAD6',
  tlRed: '#ED6C5E', tlYellow: '#F5C14F', tlGreen: '#5EC650',
};

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const TAU = Math.PI * 2;

export const E = {
  lin: (x) => x,
  inQuad: (x) => x * x,
  outQuad: (x) => 1 - (1 - x) * (1 - x),
  inOutQuad: (x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x)),
  inCubic: (x) => x * x * x,
  outCubic: (x) => 1 - Math.pow(1 - x, 3),
  inOutCubic: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  outQuart: (x) => 1 - Math.pow(1 - x, 4),
  inQuart: (x) => x * x * x * x,
  outQuint: (x) => 1 - Math.pow(1 - x, 5),
  inOutQuint: (x) => (x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2),
  outExpo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  inExpo: (x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10)),
  inOutExpo: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2),
  outBack: (x, s = 1.2) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2),
  inBack: (x, s = 1.2) => (s + 1) * x * x * x - s * x * x,
  // quick attack, long settle — the reference's signature move (≈100 ms to get there, ≈500 ms to land)
  snap: (x) => 1 - Math.pow(1 - x, 4.2),
};
// eased 0→1 between a and b
export const ramp = (t, a, b, e = E.outCubic) => e(prog(t, a, b));
// 0→1→0 window with separate in/out ramps
export const win = (t, a, b, din = 0.2, dout = din, ein = E.outCubic, eout = E.inCubic) => Math.min(ramp(t, a, a + din, ein), 1 - ramp(t, b - dout, b, eout));
// a short bump that decays: 1 at t0, 0 after dur
export const hit = (t, t0, dur = 0.3) => (t < t0 ? 0 : Math.pow(1 - prog(t, t0, t0 + dur), 2.4));
// damped wobble for a landing: 0 before, settles to 0, peaks early
export const wobble = (t, t0, dur = 0.5, freq = 3) => (t < t0 || t > t0 + dur ? 0 : Math.sin((t - t0) * freq * TAU) * Math.pow(1 - (t - t0) / dur, 2));

const hexCache = new Map();
export function rgb(c) {
  let v = hexCache.get(c);
  if (!v) {
    const h = c.replace('#', '');
    v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    hexCache.set(c, v);
  }
  return v;
}
export function mix(a, b, t, al = 1) {
  const A = rgb(a), B = rgb(b); t = clamp(t);
  const r = Math.round(lerp(A[0], B[0], t)), g = Math.round(lerp(A[1], B[1], t)), bl = Math.round(lerp(A[2], B[2], t));
  return al >= 1 ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${al})`;
}
export const alpha = (c, a) => { const v = rgb(c); return `rgba(${v[0]},${v[1]},${v[2]},${clamp(a)})`; };
export function shade(c, k) { const v = rgb(c); return `rgb(${Math.round(clamp(v[0] * k, 0, 255))},${Math.round(clamp(v[1] * k, 0, 255))},${Math.round(clamp(v[2] * k, 0, 255))})`; }

// Deterministic pseudo-random (scenes never call Math.random, so every frame is reproducible).
export function rnd(i, salt = 0) { const x = Math.sin(i * 127.1 + salt * 311.7 + 0.5) * 43758.5453; return x - Math.floor(x); }

// ---- text -------------------------------------------------------------------------------
const FAM = { sans: 'Anthropic Sans', serif: 'Anthropic Serif', mono: 'Anthropic Mono' };
export function setFont(ctx, fam, size, wght = 400, italic = false) {
  const f = FAM[fam] || fam;
  if (NODE) { ctx.font = `${italic ? 'italic ' : ''}400 ${size}px "${f}"`; ctx.fontVariationSettings = `"wght" ${wght}`; }
  else ctx.font = `${italic ? 'italic ' : ''}${wght} ${size}px "${f}", system-ui, sans-serif`;
}
export function text(ctx, str, x, y, o = {}) {
  const { fam = 'sans', size = 40, wght = 400, color = C.ink, align = 'left', base = 'alphabetic', ls = 0, a = 1, italic = false } = o;
  if (a <= 0.003 || !str) return 0;
  setFont(ctx, fam, size, wght, italic);
  ctx.letterSpacing = ls + 'px';
  ctx.textAlign = align; ctx.textBaseline = base;
  ctx.fillStyle = color;
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  ctx.fillText(str, x, y);
  ctx.globalAlpha = ga;
  return ctx.measureText(str).width;
}
export function measure(ctx, str, o = {}) {
  const { fam = 'sans', size = 40, wght = 400, ls = 0, italic = false } = o;
  setFont(ctx, fam, size, wght, italic); ctx.letterSpacing = ls + 'px';
  return ctx.measureText(str).width;
}

// ---- shapes -----------------------------------------------------------------------------
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
// current uniform scale of the transform (canvas shadows ignore the CTM, so we scale them by hand)
export function ctmScale(ctx) { const m = ctx.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); }
export function shadowOn(ctx, blur, dy, a, color = '#3A2A1E') {
  const s = ctmScale(ctx);
  ctx.shadowColor = alpha(color, a); ctx.shadowBlur = blur * s; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = dy * s;
}
export function shadowOff(ctx) { ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
// centred rounded box
export function box(ctx, cx, cy, w, h, r, o = {}) {
  const { fill, stroke, lw = 2, shadow, a = 1 } = o;
  if (a <= 0.003 || w <= 0 || h <= 0) return;
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  rr(ctx, cx - w / 2, cy - h / 2, w, h, r);
  if (fill) {
    if (shadow) shadowOn(ctx, shadow.blur ?? 40, shadow.y ?? 14, shadow.a ?? 0.12);
    ctx.fillStyle = fill; ctx.fill();
    if (shadow) shadowOff(ctx);
  }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  ctx.globalAlpha = ga;
}
export function circle(ctx, cx, cy, r, o = {}) {
  const { fill, stroke, lw = 2, a = 1, shadow } = o;
  if (a <= 0.003 || r <= 0) return;
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
  if (fill) { if (shadow) shadowOn(ctx, shadow.blur ?? 40, shadow.y ?? 14, shadow.a ?? 0.12); ctx.fillStyle = fill; ctx.fill(); if (shadow) shadowOff(ctx); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  ctx.globalAlpha = ga;
}
export function line(ctx, x0, y0, x1, y1, color, lw = 2, a = 1, cap = 'round') {
  if (a <= 0.003) return;
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = cap; ctx.stroke();
  ctx.globalAlpha = ga;
}
// run fn inside a save/translate/scale/rotate about (cx, cy)
export function xf(ctx, cx, cy, s, rot, fn) {
  ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(rot);
  if (Array.isArray(s)) ctx.scale(s[0], s[1]); else if (s !== 1) ctx.scale(s, s);
  ctx.translate(-cx, -cy); fn(); ctx.restore();
}
export function withAlpha(ctx, a, fn) { if (a <= 0.003) return; const ga = ctx.globalAlpha; ctx.globalAlpha = ga * clamp(a); fn(); ctx.globalAlpha = ga; }
// soft contact shadow on the stage floor
export function floorShadow(ctx, cx, cy, rx, ry, a = 0.16) {
  if (a <= 0.003 || rx <= 0) return;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(70,48,30,${a})`); g.addColorStop(0.55, `rgba(70,48,30,${a * 0.45})`); g.addColorStop(1, 'rgba(70,48,30,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore();
}

// ---- stage ------------------------------------------------------------------------------
// The reference sits everything on a pale grey sweep, centre (234,234,235) falling to (214,214,214)
// in the corners. This is the same falloff in Anthropic's warm ivory.
let noiseTile = null;
export function drawStage(ctx, makeCanvas, tone = 0) {
  const g = ctx.createRadialGradient(CX, CY, 0, CX, CY, Math.hypot(CX, CY));
  const c0 = mix('#F6F4EE', '#FFFFFF', tone), c1 = mix('#EDEAE2', '#FFFFFF', tone), c2 = mix('#DEDBD1', '#FFFFFF', tone);
  g.addColorStop(0, c0); g.addColorStop(0.55, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!noiseTile && makeCanvas) {
    const n = 192; noiseTile = makeCanvas(n, n); const x = noiseTile.getContext('2d'); const im = x.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = rnd(i, 7) < 0.5 ? 0 : 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = Math.round(rnd(i, 3) * 9); }
    x.putImageData(im, 0, 0);
  }
  if (noiseTile) { ctx.fillStyle = ctx.createPattern(noiseTile, 'repeat'); ctx.fillRect(0, 0, W, H); }
}
