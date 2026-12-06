// Canvas-painted textures: neon signs, billboards, terminals, posters.
import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';
import { FONT, burst, splatter } from '../gfx/overlay.js';

export function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.userData = { g, w, h, repaint(p) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); p(g, w, h); t.needsUpdate = true; } };
  return t;
}

// Fit text to a width.
export function fit(g, text, face, size, maxW, extra = '') {
  g.font = `${extra} ${size}px ${face}`;
  const w = g.measureText(text).width;
  if (w > maxW) size *= maxW / w;
  g.font = `${extra} ${size}px ${face}`;
  return size;
}

export function signTexture(text, color, o = {}) {
  const { vertical = false, fill = false } = o;
  const W = vertical ? 160 : 768, H = vertical ? 640 : 384;
  const r = rng(text.length * 31 + text.charCodeAt(0));
  return canvasTex(W, H, (g) => {
    g.fillStyle = fill ? color : '#0a0724'; g.fillRect(0, 0, W, H);
    const ink = fill ? '#0a0724' : color;
    g.strokeStyle = ink; g.lineWidth = vertical ? 7 : 10; g.strokeRect(12, 12, W - 24, H - 24);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = fill ? 'transparent' : color; g.shadowBlur = fill ? 0 : 22;
    if (vertical) {
      const n = text.length, step = (H - 90) / n, size = Math.min(step * .95, 112);
      g.font = `${size}px ${FONT.heavy}`;
      [...text].forEach((ch, i) => g.fillText(ch, W / 2, 45 + step * (i + .5)));
    } else {
      fit(g, text, FONT.heavy, 190, W - 90);
      g.fillText(text, W / 2, H * .46);
      g.shadowBlur = 0;
      for (let i = 0; i < 34; i++) g.fillRect(40 + i * 20.5, H - 78 - r() * 26, 10, 8 + r() * 24);
      g.font = `bold 24px ${FONT.mono}`;
      g.fillText('0x' + Math.floor(r() * 1e9).toString(16).toUpperCase() + ' // ' + Math.floor(r() * 9999), W / 2, 46);
    }
    g.shadowBlur = 0;
    g.globalAlpha = .18; g.fillStyle = '#000';
    for (let y = 0; y < H; y += 7) g.fillRect(0, y, W, 2);
  });
}

// The mascot as flat 2D art, matching refs/claude-mascot.png pixel for pixel (u = one 18px unit).
export function drawClawd2D(g, cx, cy, u, o = {}) {
  const { body = '#da7758', eye = '#07030d', eyeScaleY = 1 } = o;
  const X = px => cx + (px - 124.75) / 18 * u, Y = py => cy + (py - 90) / 18 * u;
  const rect = (x0, y0, x1, y1, c) => { g.fillStyle = c; g.fillRect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0)); };
  rect(51, 17, 199, 124, body);
  rect(15, 52, 52, 89, body); rect(198, 52, 232, 89, body);
  for (const [a, b] of [[51, 70], [87, 106], [142, 161], [178, 199]]) rect(a, 123, b, 164, body);
  const eh = 18 * eyeScaleY;
  rect(71, 43 - eh / 2, 88, 43 + eh / 2, eye); rect(161, 43 - eh / 2, 178, 43 + eh / 2, eye);
}

function halftoneFill(g, x, y, w, h, color, cell = 14, from = 0, to = 6) {
  g.fillStyle = color;
  for (let j = 0; j * cell < h; j++) {
    const rad = from + (to - from) * (j * cell / h);
    if (rad <= .3) continue;
    for (let i = 0; i * cell < w; i++) {
      g.beginPath(); g.arc(x + i * cell + (j % 2) * cell / 2, y + j * cell, rad, 0, TAU); g.fill();
    }
  }
}

// Full-bleed alarm screen: "AI BROKE RSA-2048?!" in a handful of loud layouts.
export function rumorTexture(variant) {
  const sets = [
    { bg: '#ff1f4f', ink: '#fff6f0', alt: '#0a0618', lines: ['AI BROKE', 'RSA-2048?!'] },
    { bg: '#ffe23c', ink: '#0a0618', alt: '#ff1fb4', lines: ['IS YOUR', 'BANK OPEN?'] },
    { bg: '#12e0ff', ink: '#0a0618', alt: '#ffffff', lines: ['ENCRYPTION', 'IS DEAD??'] },
    { bg: '#0a0618', ink: '#ff2bb0', alt: '#19e6ff', lines: ['SOMEONE', 'SAYS…'] },
    { bg: '#7a2bff', ink: '#ffffff', alt: '#ffe23c', lines: ['WHICH', 'LAB?!'] },
    { bg: '#0a0618', ink: '#ffe23c', alt: '#ff2547', lines: ['NO PROOF', 'POSTED'] },
  ];
  const s = sets[variant % sets.length];
  return canvasTex(1024, 576, (g, W, H) => {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    halftoneFill(g, 0, 0, W, H, 'rgba(0,0,0,.22)', 16, 0, 7);
    g.save(); g.translate(W / 2, H / 2); g.rotate(-.04);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    s.lines.forEach((l, i) => {
      const size = fit(g, l, FONT.comic, 230, W - 80);
      const y = (i - (s.lines.length - 1) / 2) * 210;
      g.fillStyle = s.alt; g.fillText(l, 11, y + 11);
      g.lineWidth = size * .05; g.strokeStyle = s.bg === '#0a0618' ? '#000' : s.alt; g.strokeText(l, 0, y);
      g.fillStyle = s.ink; g.fillText(l, 0, y);
    });
    g.restore();
    g.fillStyle = '#0a0618'; g.fillRect(0, H - 58, W, 58);
    g.fillStyle = '#ffffff'; g.font = `bold 28px ${FONT.mono}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText('● TRENDING  #RSA  #AI  UNVERIFIED  ● TRENDING  #RSA  #AI  UNVERIFIED', 20, H - 29);
  });
}

// The giant WANTED billboard: the real suspect falls past his own mugshot.
export function wantedTexture() {
  return canvasTex(2048, 1024, (g, W, H) => {
    g.fillStyle = '#f4ecdf'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#10c8f0'; g.fillRect(0, 0, W * .52, H);
    halftoneFill(g, 0, 0, W * .52, H, '#1750e0', 24, 0, 11);
    // mugshot with height chart
    g.strokeStyle = 'rgba(10,6,24,.5)'; g.lineWidth = 7; g.fillStyle = '#0a0618'; g.font = `bold 36px ${FONT.mono}`;
    for (let i = 0; i < 7; i++) { const y = 140 + i * 120; g.beginPath(); g.moveTo(30, y); g.lineTo(W * .5, y); g.stroke(); g.fillText(String(2048 - i * 256), 40, y - 14); }
    g.save();
    g.shadowColor = 'rgba(10,6,24,.55)'; g.shadowOffsetX = 38; g.shadowOffsetY = 30;
    drawClawd2D(g, W * .27, H * .5, 66);
    g.restore();
    g.fillStyle = '#0a0618'; g.fillRect(W * .27 - 250, H - 235, 500, 150);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `bold 56px ${FONT.mono}`; g.fillText('SUSPECT', W * .27, H - 170); g.fillText('No. 896', W * .27, H - 108);
    // headline
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const x = W * .76;
    g.fillStyle = '#ff1f4f'; g.save(); g.translate(x, 245); g.rotate(-.02);
    fit(g, 'WANTED', FONT.heavy, 400, W * .43); g.fillStyle = '#19e6ff'; g.fillText('WANTED', -12, 0); g.fillStyle = '#ff1f4f'; g.fillText('WANTED', 0, 0); g.restore();
    g.fillStyle = '#0a0618';
    fit(g, 'WHO CRACKED RSA?', FONT.heavy, 130, W * .43); g.fillText('WHO CRACKED RSA?', x, 520);
    g.fillRect(x - 440, 610, 880, 14);
    fit(g, 'PRIME', FONT.comic, 220, W * .4); g.fillStyle = '#ff1fb4'; g.fillText('PRIME', x + 8, 748); g.fillStyle = '#0a0618'; g.fillText('PRIME', x, 740);
    fit(g, 'SUSPECT', FONT.comic, 220, W * .4); g.fillStyle = '#ff1fb4'; g.fillText('SUSPECT', x + 8, 928); g.fillStyle = '#0a0618'; g.fillText('SUSPECT', x, 920);
    splatter(g, W * .52, H * .2, 260, 90, 4, '#ff1f4f');
    splatter(g, W * .97, H * .85, 220, 70, 9, '#0a0618');
  });
}

export function terminalTexture(title, rows, o = {}) {
  const { big = null } = o;
  return canvasTex(1024, 640, (g, W, H) => paintTerminal(g, W, H, title, rows, big));
}

export function paintTerminal(g, W, H, title, rows, big = null, color = '#a8f6ff', bg = '#0a6d8f') {
    g.save();
    const gr = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * .65);
    gr.addColorStop(0, bg); gr.addColorStop(1, '#042338');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = color; g.font = `bold 26px ${FONT.mono}`; g.textBaseline = 'middle';
    g.fillText('● ● ●  ' + title, 30, 36);
    g.globalAlpha = .5; g.fillRect(20, 62, W - 40, 3); g.globalAlpha = 1;
    rows.forEach((s, i) => g.fillText(s, 30, 100 + i * 36));
    if (big) {
      g.textAlign = 'center';
      fit(g, big, FONT.heavy, 250, W - 80);
      g.fillStyle = '#06354a'; g.fillText(big, W / 2 + 10, H / 2 + 50);
      g.fillStyle = '#eaffff'; g.shadowColor = color; g.shadowBlur = 40; g.fillText(big, W / 2, H / 2 + 40);
    }
    g.restore();
}

export function digitRows(n, len, seed) {
  const r = rng(seed);
  return Array.from({ length: n }, () => Array.from({ length: len }, () => Math.floor(r() * 10)).join(''));
}

// Engraved number-stone surface used by the RSA monoliths.
export function numberStone(o = {}) {
  const { w = 1024, h = 2048, base = '#171446', glyph = '#4a54c8', hot = '#7df9ff', seed = 11, cell = 40 } = o;
  const r = rng(seed);
  return canvasTex(w, h, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.font = `bold ${cell * .8}px ${FONT.mono}`; g.textBaseline = 'middle'; g.textAlign = 'center';
    for (let y = cell / 2; y < h; y += cell) for (let x = cell / 2; x < w; x += cell * .72) {
      const v = r();
      g.fillStyle = v > .975 ? hot : v > .6 ? glyph : '#2b2f7c';
      g.fillText(String(Math.floor(r() * 10)), x, y);
    }
    g.strokeStyle = '#05031a'; g.lineWidth = 10;
    for (let y = 0; y <= h; y += cell * 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let i = 0; i < 40; i++) {
      g.lineWidth = r.range(1, 3); g.beginPath();
      let x = r() * w, y = r() * h; g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += r.range(-40, 40); y += r.range(-40, 60); g.lineTo(x, y); }
      g.stroke();
    }
  });
}

export function labelTexture(text, o = {}) {
  const { w = 1024, h = 256, color = '#ffffff', bg = null, face = FONT.heavy, size = 200, glowCol = null, border = null } = o;
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (border) { g.strokeStyle = border; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, text, face, size, w - 60);
    if (glowCol) { g.shadowColor = glowCol; g.shadowBlur = 30; }
    g.fillStyle = color; g.fillText(text, w / 2, h * .54);
  });
}

// The closing billboard.
export function patchTexture() {
  return canvasTex(1024, 1280, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#12d6d0'); gr.addColorStop(.55, '#3a4fe0'); gr.addColorStop(1, '#b41f9a');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    halftoneFill(g, 0, H * .3, W, H * .7, 'rgba(10,6,24,.35)', 22, 0, 10);
    burst(g, W / 2, H * .56, 520, 5, 'rgba(255,255,255,.16)', { n: 22, inner: .5 });
    drawClawd2D(g, W / 2, H * .57, 48, { eyeScaleY: .38 });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const word = (t, y, size, fill) => {
      fit(g, t, FONT.comic, size, W - 90);
      g.fillStyle = '#ff1fb4'; g.fillText(t, W / 2 + 12, y + 12);
      g.fillStyle = '#0a0618'; g.fillText(t, W / 2 + 5, y + 5);
      g.fillStyle = fill; g.fillText(t, W / 2, y);
    };
    word('PATCH', H * .13, 320, '#ffffff');
    word('TONIGHT', H * .31, 300, '#ffe94a');
    g.fillStyle = '#0a0618'; g.fillRect(70, H * .79, W - 140, 190);
    g.fillStyle = '#ffffff';
    fit(g, 'CLEARED. (MOSTLY.)', FONT.heavy, 100, W - 200);
    g.fillText('CLEARED. (MOSTLY.)', W / 2, H * .79 + 96);
  });
}
