// Canvas-painted textures: neon signs, billboards, terminals, posters.
import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';
import { FONT } from '../gfx/overlay.js';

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
