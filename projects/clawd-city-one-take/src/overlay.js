// 2D lettering layer: sound-effect words, caption boxes, speed lines. Drawn on a canvas each frame
// and composited by the print shader, so it lands in exports exactly like it does on screen.
// Lettering pops in with overshoot, jitters on twos (it's "hand-drawn") and blows out on exit.
import * as THREE from 'three';
import { hash } from './keys.js';

const SCHEMES = {
  yellow: { top: '#fff38a', bot: '#ffb21e', shadow: '#e8336b' },
  red: { top: '#ff8a6a', bot: '#d61f3f', shadow: '#1b1430' },
  cyan: { top: '#c8fcff', bot: '#28c8ff', shadow: '#7a2bd6' },
  pink: { top: '#ffd0ec', bot: '#ff4fa3', shadow: '#3b1a6b' },
  white: { top: '#ffffff', bot: '#d8d8ee', shadow: '#1b1430' },
  orange: { top: '#ffe08a', bot: '#ff7a2a', shadow: '#3b1a6b' },
};
const INK = '#160f22';

function dotsPattern(ctx, color, cell) {
  const c = document.createElement('canvas');
  c.width = c.height = cell;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.beginPath();
  g.arc(cell / 2, cell / 2, cell * 0.24, 0, Math.PI * 2);
  g.fill();
  return ctx.createPattern(c, 'repeat');
}

export class Overlay {
  constructor(W, H) {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.cache = new Map();
    this.setSize(W, H);
  }
  setSize(W, H) {
    this.W = this.canvas.width = W;
    this.H = this.canvas.height = H;
    this.s = H / 1080;
    this.cache.clear();
    // a resized canvas needs a fresh texture (GPU storage is immutable once allocated)
    if (this.tex) this.tex.dispose();
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;
  }
  // Pre-render one sound effect word to its own canvas (outline, offset shadow, gradient, dots).
  word(text, size, scheme, seed) {
    const key = text + size + scheme + this.s;
    if (this.cache.has(key)) return this.cache.get(key);
    const S = SCHEMES[scheme] || SCHEMES.yellow;
    const px = Math.round(size * this.s);
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const font = `${px}px Bangers, Impact, sans-serif`;
    g.font = font;
    const letters = [...text];
    const widths = letters.map((ch) => g.measureText(ch).width * 1.02);
    const total = widths.reduce((a, b) => a + b, 0);
    const pad = px * 0.4;
    c.width = Math.ceil(total + pad * 2);
    c.height = Math.ceil(px * 1.5 + pad);
    const g2 = c.getContext('2d');
    g2.font = font; // resizing the canvas reset the context state
    g2.textBaseline = 'alphabetic';
    g2.lineJoin = 'round';
    const base = c.height * 0.5 + px * 0.36;
    const each = (fn) => {
      let x = pad;
      letters.forEach((ch, i) => {
        const r = (hash(seed + i * 3.7) - 0.5) * 0.22;
        const dy = (hash(seed + i * 9.1) - 0.5) * px * 0.12 - Math.sin((i / Math.max(1, letters.length - 1)) * Math.PI) * px * 0.06;
        const sc = 1 + (hash(seed + i * 5.3) - 0.5) * 0.14;
        g2.save();
        g2.translate(x + widths[i] / 2, base + dy);
        g2.rotate(r);
        g2.scale(sc, sc);
        fn(ch, i);
        g2.restore();
        x += widths[i];
      });
    };
    g2.textAlign = 'center';
    // offset colour shadow (the misprinted plate)
    g2.save();
    g2.translate(px * 0.07, px * 0.09);
    each((ch) => {
      g2.lineWidth = px * 0.2;
      g2.strokeStyle = S.shadow;
      g2.strokeText(ch, 0, 0);
      g2.fillStyle = S.shadow;
      g2.fillText(ch, 0, 0);
    });
    g2.restore();
    each((ch) => {
      g2.lineWidth = px * 0.17;
      g2.strokeStyle = INK;
      g2.strokeText(ch, 0, 0);
    });
    const grad = g2.createLinearGradient(0, base - px * 0.8, 0, base + px * 0.05);
    grad.addColorStop(0, S.top);
    grad.addColorStop(1, S.bot);
    each((ch) => {
      g2.fillStyle = grad;
      g2.fillText(ch, 0, 0);
    });
    // halftone dots inside the lower half of the letters
    g2.save();
    g2.globalCompositeOperation = 'source-atop';
    g2.globalAlpha = 0.35;
    g2.fillStyle = dotsPattern(g2, S.shadow === INK ? '#7a5a9a' : S.shadow, Math.max(4, Math.round(7 * this.s)));
    g2.fillRect(0, base - px * 0.32, c.width, px);
    g2.restore();
    // a white glint stroke on top-left edges
    each((ch) => {
      g2.lineWidth = Math.max(1, px * 0.025);
      g2.strokeStyle = 'rgba(255,255,255,0.8)';
      g2.strokeText(ch, -px * 0.015, -px * 0.02);
    });
    const out = { c, w: c.width, h: c.height };
    this.cache.set(key, out);
    return out;
  }
  caption(text, big) {
    const key = 'cap' + text + big + this.s;
    if (this.cache.has(key)) return this.cache.get(key);
    const px = Math.round((big ? 72 : 42) * this.s);
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const font = `${px}px Bangers, Impact, sans-serif`;
    g.font = font;
    const w = g.measureText(text).width;
    const padX = px * 0.7, padY = px * 0.45;
    c.width = Math.ceil(w + padX * 2 + 10 * this.s);
    c.height = Math.ceil(px + padY * 2 + 10 * this.s);
    const g2 = c.getContext('2d');
    const o = 6 * this.s;
    g2.fillStyle = INK;
    g2.fillRect(o, o, c.width - o, c.height - o);
    g2.fillStyle = '#ffe14a';
    g2.fillRect(0, 0, c.width - o, c.height - o);
    g2.lineWidth = 4 * this.s;
    g2.strokeStyle = INK;
    g2.strokeRect(2 * this.s, 2 * this.s, c.width - o - 4 * this.s, c.height - o - 4 * this.s);
    g2.font = font;
    g2.fillStyle = INK;
    g2.textBaseline = 'middle';
    g2.fillText(text, padX, (c.height - o) / 2 + px * 0.06);
    const out = { c, w: c.width, h: c.height };
    this.cache.set(key, out);
    return out;
  }

  begin() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.W, this.H);
  }
  end() {
    this.tex.needsUpdate = true;
  }

  // age/dur in beats; frame2 = index of the current two-frame "drawing"
  sfx(h, x, y, age, frame2) {
    const g = this.ctx;
    const pop = 0.14, out = 0.22;
    let sc, a = 1;
    if (age < pop) {
      const t = age / pop;
      sc = 0.25 + 0.75 * (1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2);
    } else if (age > h.dur - out) {
      const t = (age - (h.dur - out)) / out;
      sc = 1 + t * 0.35;
      a = 1 - t;
    } else sc = 1 + (age - pop) * 0.04;
    if (a <= 0) return;
    const jx = (hash(frame2 * 1.3 + h.b) - 0.5) * 6 * this.s, jy = (hash(frame2 * 2.1 + h.b) - 0.5) * 6 * this.s;
    const jr = (hash(frame2 * 3.7 + h.b) - 0.5) * 0.04;
    g.save();
    g.globalAlpha = a;
    g.translate(x + jx, y + jy);
    g.rotate(h.rot + jr);
    g.scale(sc, sc);
    if (h.style === 'caption') {
      g.scale(h.size / 0.3, h.size / 0.3);
      const cap = this.caption(h.text, false);
      g.drawImage(cap.c, -cap.w / 2, -cap.h / 2);
    } else {
      const wd = this.word(h.text, h.size * 150, h.color, h.b * 13.1);
      g.drawImage(wd.c, -wd.w / 2, -wd.h / 2);
    }
    g.restore();
  }
  captionBox(c, age, frame2) {
    const g = this.ctx;
    const cap = this.caption(c.text, c.big);
    const t = Math.min(1, age / 0.2);
    const sc = 0.6 + 0.4 * (1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2);
    const fade = Math.min(1, (c.b1 - c.b0 - age) / 0.3);
    if (fade <= 0) return;
    g.save();
    g.globalAlpha = Math.max(0, fade);
    const x = c.x * this.W, y = c.y * this.H;
    g.translate(c.center ? x : x + cap.w / 2, y + cap.h / 2);
    g.rotate(c.rot + (hash(frame2 + 5.5) - 0.5) * 0.006);
    g.scale(sc, sc);
    g.drawImage(cap.c, -cap.w / 2, -cap.h / 2);
    g.restore();
  }
  // Focus lines converging on (cx, cy); amt 0..1.
  radial(cx, cy, amt, frame2, color = INK) {
    if (amt <= 0.01) return;
    const g = this.ctx;
    const R = Math.hypot(this.W, this.H);
    g.save();
    g.fillStyle = color;
    g.globalAlpha = Math.min(1, amt);
    const n = 90;
    for (let i = 0; i < n; i++) {
      const r1 = hash(i * 7.1 + frame2 * 0.37);
      if (r1 < 0.35) continue;
      const a = (i / n) * Math.PI * 2 + (hash(i + frame2 * 1.9) - 0.5) * 0.06;
      const inner = R * (0.24 + 0.22 * hash(i * 3.3 + frame2 * 0.71)) * (1.25 - amt * 0.3);
      const wdt = (0.004 + 0.01 * hash(i * 1.7 + frame2)) * amt;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      g.lineTo(cx + Math.cos(a - wdt) * R, cy + Math.sin(a - wdt) * R);
      g.lineTo(cx + Math.cos(a + wdt) * R, cy + Math.sin(a + wdt) * R);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  // Streaks rushing upward past the frame (we're falling with the subject).
  fall(amt, frame2) {
    if (amt <= 0.01) return;
    const g = this.ctx;
    g.save();
    g.globalAlpha = Math.min(1, amt) * 0.85;
    for (let i = 0; i < 46; i++) {
      const x = hash(i * 5.3 + frame2 * 0.13) * this.W;
      const len = (0.12 + 0.3 * hash(i * 2.9 + frame2)) * this.H;
      const y = hash(i * 8.7 + frame2 * 0.61) * (this.H + len) - len;
      const w = (1.5 + 4 * hash(i * 4.1)) * this.s;
      g.fillStyle = i % 3 ? 'rgba(255,248,236,0.9)' : INK;
      g.fillRect(x, y, w, len);
    }
    g.restore();
  }
  // Short emanata burst around a point (impact stars).
  burst(cx, cy, amt, frame2, color = INK) {
    if (amt <= 0.01) return;
    const g = this.ctx;
    g.save();
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.globalAlpha = Math.min(1, amt);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + hash(i + frame2) * 0.3;
      const r0 = (70 + 30 * hash(i * 3 + frame2)) * this.s * (1.4 - amt * 0.4);
      const r1 = r0 + (40 + 50 * hash(i * 5.1)) * this.s * amt;
      g.lineWidth = (5 + 4 * hash(i)) * this.s;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
    }
    g.restore();
  }
}
