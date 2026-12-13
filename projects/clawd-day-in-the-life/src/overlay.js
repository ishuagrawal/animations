// The lettering layer: narration boxes, sound-effect words, the logo, speed lines.
// Everything here pops on twelves, like the drawn effects it imitates.
import * as THREE from 'three';
import { rr, seg, easeOut, back, clamp, rng } from './kit.js';

const SFX = 'Bangers', TXT = 'Comic Neue';
const INK = '#150d1f';
const q12 = (t) => Math.floor(t * 12) / 12;

export class Overlay {
  constructor() {
    this.c = document.createElement('canvas');
    this.c.width = 1920;
    this.c.height = 1080;
    this.g = this.c.getContext('2d');
    this.s = document.createElement('canvas'); // scratch for halftone-filled lettering
    this.s.width = 1920;
    this.s.height = 1080;
    this.sg = this.s.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, depthTest: false })));
    this.pat = {};
  }
  begin() {
    this.g.clearRect(0, 0, 1920, 1080);
  }
  end() {
    this.tex.needsUpdate = true;
  }
  dots(color, cell = 12, r = 3.2) {
    const key = color + cell + r;
    if (!this.pat[key]) {
      const c = document.createElement('canvas');
      c.width = c.height = cell * 2;
      const g = c.getContext('2d');
      g.fillStyle = color;
      for (const [x, y] of [[0, 0], [cell, cell], [cell * 2, 0], [0, cell * 2], [cell * 2, cell * 2]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      this.pat[key] = this.g.createPattern(c, 'repeat');
    }
    return this.pat[key];
  }
  // narration box, lower left. `time` is the bold lead-in, `text` the line after it.
  chip(time, text, t, hold = 3.4) {
    if (t < 0 || t > hold + 0.4) return;
    const g = this.g, tq = q12(t);
    const kin = back(seg(tq, 0, 0.3)), kout = seg(tq, hold, hold + 0.3);
    g.save();
    g.font = `60px ${SFX}`;
    const w1 = g.measureText(time).width;
    g.font = `700 36px ${TXT}`;
    const up = (text || '').toUpperCase();
    const w2 = up ? g.measureText(up).width : 0;
    const W = 34 + w1 + (up ? 26 + w2 : 0) + 34, H = 92;
    g.translate(84 - (1 - kin) * (W + 200) - kout * (W + 300), 930);
    g.rotate(-0.025);
    g.fillStyle = INK;
    g.fillRect(10, 11, W, H);
    g.fillStyle = '#e8356d';
    g.fillRect(-6, -7, W, H);
    g.fillStyle = '#ffe24a';
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    g.fillStyle = this.dots('rgba(240,120,40,0.55)', 9, 2.6);
    g.fillRect(W * 0.55, 0, W, H);
    g.restore();
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.strokeRect(0, 0, W, H);
    g.fillStyle = INK;
    g.textBaseline = 'middle';
    g.font = `60px ${SFX}`;
    g.fillText(time, 30, H / 2 + 5);
    if (up) {
      g.font = `700 36px ${TXT}`;
      g.fillText(up, 30 + w1 + 26, H / 2 + 3);
    }
    g.restore();
  }
  // centred narration box
  box(text, x, y, t, o = {}) {
    if (t < 0) return;
    const g = this.g, k = back(seg(q12(t), 0, 0.3));
    g.save();
    g.font = `700 ${o.size ?? 40}px ${TXT}`;
    const up = o.raw ? text : text.toUpperCase(), w = g.measureText(up).width + 56, h = (o.size ?? 40) + 40;
    g.translate(x, y);
    g.rotate(o.rot ?? 0.012);
    g.scale(k, k);
    g.fillStyle = INK;
    g.fillRect(-w / 2 + 8, -h / 2 + 9, w, h);
    g.fillStyle = o.bg ?? '#ffe24a';
    g.fillRect(-w / 2, -h / 2, w, h);
    g.lineWidth = 5;
    g.strokeStyle = INK;
    g.strokeRect(-w / 2, -h / 2, w, h);
    g.fillStyle = o.color ?? INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(up, 0, 3);
    g.restore();
  }
  // lettering with a halftone-shaded fill, fat outline and misregistered colour plates behind it
  word(text, x, y, size, o = {}) {
    const g = this.g, sg = this.sg;
    const font = `${size}px ${SFX}`;
    g.save();
    g.font = font;
    const chars = [...text];
    const widths = chars.map((c) => g.measureText(c).width + size * (o.track ?? 0.02));
    const total = widths.reduce((a, b) => a + b, 0);
    const R = rng(o.seed ?? text.length * 7 + 1);
    const lay = [];
    let cx = -total / 2;
    chars.forEach((c, i) => {
      lay.push({ c, x: cx + widths[i] / 2, y: (R() - 0.5) * size * (o.bounce ?? 0.1), r: (R() - 0.5) * (o.wobble ?? 0.12) });
      cx += widths[i];
    });
    g.translate(x, y);
    g.rotate(o.rot ?? 0);
    g.scale(o.scale ?? 1, o.scale ?? 1);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const each = (fn) => lay.forEach((l) => { g.save(); g.translate(l.x, l.y); g.rotate(l.r); fn(l); g.restore(); });
    // plates out of register
    for (const [dx, dy, col] of [[size * 0.07, size * 0.075, INK], [-size * 0.035, -size * 0.02, o.plate ?? '#19d3e0'], [size * 0.03, -size * 0.03, o.plate2 ?? '#ff3d8b']]) {
      g.fillStyle = g.strokeStyle = col;
      g.lineWidth = size * 0.1;
      each((l) => { g.strokeText(l.c, dx, dy); g.fillText(l.c, dx, dy); });
    }
    g.strokeStyle = INK;
    g.lineWidth = size * 0.11;
    each((l) => g.strokeText(l.c, 0, 0));
    g.restore();
    // fill on the scratch canvas so the dots stay inside the letters
    sg.save();
    sg.clearRect(0, 0, 1920, 1080);
    sg.font = font;
    sg.translate(x, y);
    sg.rotate(o.rot ?? 0);
    sg.scale(o.scale ?? 1, o.scale ?? 1);
    sg.textAlign = 'center';
    sg.textBaseline = 'middle';
    const gr = sg.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
    gr.addColorStop(0, o.color ?? '#fff36a');
    gr.addColorStop(1, o.color2 ?? '#ff8a2a');
    sg.fillStyle = gr;
    lay.forEach((l) => { sg.save(); sg.translate(l.x, l.y); sg.rotate(l.r); sg.fillText(l.c, 0, 0); sg.restore(); });
    sg.globalCompositeOperation = 'source-atop';
    sg.fillStyle = this.dots(o.dot ?? 'rgba(220,40,60,0.6)', Math.max(7, size * 0.07), Math.max(2, size * 0.022));
    sg.fillRect(-total, 0, total * 2, size);
    sg.restore();
    g.drawImage(this.s, 0, 0);
  }
  // speech balloon with a tail pointing at (tx, ty)
  bubble(text, x, y, t, o = {}) {
    const hold = o.hold ?? 1.6;
    if (t < 0 || t > hold) return;
    const g = this.g, k = back(seg(q12(t), 0, 0.2)) * (1 - seg(q12(t), hold - 0.1, hold));
    g.save();
    g.font = `700 ${o.size ?? 44}px ${TXT}`;
    const w = g.measureText(text).width + 90, h = (o.size ?? 44) + 70;
    g.translate(x, y);
    g.scale(k, k);
    const shape = () => {
      g.beginPath();
      g.ellipse(0, 0, w / 2, h / 2, 0, 0, 7);
      g.moveTo(-w * 0.12, h * 0.3); g.lineTo((o.tx ?? 60), (o.ty ?? 120)); g.lineTo(w * 0.1, h * 0.36);
    };
    g.save(); g.translate(9, 10); shape(); g.fillStyle = INK; g.fill(); g.restore();
    shape();
    g.fillStyle = '#ffffff';
    g.fill();
    g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = INK;
    g.beginPath(); g.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(-w * 0.12, h * 0.36); g.lineTo((o.tx ?? 60), (o.ty ?? 120)); g.lineTo(w * 0.1, h * 0.42); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, w / 2 - 4, h / 2 - 4, 0, 0, 7); g.fill();
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 0, 3);
    g.restore();
  }
  // a sound effect: jagged burst + word, popping in and snapping out
  sfx(text, x, y, t, o = {}) {
    const hold = o.hold ?? 0.75;
    if (t < 0 || t > hold) return;
    const g = this.g, tq = q12(t);
    const k = back(seg(tq, 0, 0.17)) * (1 - seg(tq, hold - 0.09, hold) * 0.5);
    const size = o.size ?? 150;
    const R = rng(Math.floor(tq * 12) * 31 + text.length);
    const jx = (R() - 0.5) * 10, jy = (R() - 0.5) * 10;
    const rot = (o.rot ?? -0.1) + (R() - 0.5) * 0.04;
    if (o.burst !== false) {
      g.save();
      g.font = `${size}px ${SFX}`;
      const rw = (g.measureText(text).width * 0.62 + size * 0.5) * k, rh = size * 1.0 * k;
      g.translate(x + jx, y + jy);
      g.rotate(rot);
      const B = rng(text.length * 13 + 5);
      const n = 18;
      const path = () => {
        g.beginPath();
        for (let i = 0; i < n * 2; i++) {
          const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 0.72 + B() * 0.1 : 1.0 + B() * 0.32;
          g.lineTo(Math.cos(a) * rw * r, Math.sin(a) * rh * r);
        }
        g.closePath();
      };
      g.save(); g.translate(12, 13); path(); g.fillStyle = INK; g.fill(); g.restore();
      path();
      g.fillStyle = o.burstCol ?? '#ffffff';
      g.fill();
      g.save(); g.clip(); g.fillStyle = this.dots(o.burstDot ?? 'rgba(255,90,140,0.7)', 13, 4); g.fillRect(-rw * 2, 0, rw * 4, rh * 2); g.restore();
      g.lineWidth = 8;
      g.lineJoin = 'miter';
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
    }
    this.word(text, x + jx, y + jy, size, { ...o, rot, scale: k });
  }
  // radial speed lines hugging the frame edge, for hits and reveals
  speed(t, dur, cx = 960, cy = 540, o = {}) {
    if (t < 0 || t > dur) return;
    const g = this.g, tq = q12(t), R = rng(Math.floor(tq * 12) * 17 + 3);
    const a = (o.alpha ?? 0.9) * (1 - seg(tq, dur * 0.6, dur));
    g.save();
    g.globalAlpha = a;
    g.fillStyle = o.color ?? INK;
    const n = o.n ?? 70, inner = o.inner ?? 0.55;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + R() * 0.08, wdt = 0.006 + R() * 0.02, r0 = (inner + R() * 0.25) * 1100;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 0.62);
      g.lineTo(cx + Math.cos(ang - wdt) * 2400, cy + Math.sin(ang - wdt) * 2400);
      g.lineTo(cx + Math.cos(ang + wdt) * 2400, cy + Math.sin(ang + wdt) * 2400);
      g.fill();
    }
    g.restore();
  }
  // Kirby krackle: a cloud of dots chewing at a point
  krackle(x, y, r, t, dur, cols = [INK, '#ff3d8b', '#19d3e0']) {
    if (t < 0 || t > dur) return;
    const g = this.g, tq = q12(t), R = rng(Math.floor(tq * 12) * 29 + 11);
    const k = easeOut(seg(tq, 0, dur * 0.5)) * (1 - seg(tq, dur * 0.7, dur));
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI * 2, d = Math.pow(R(), 0.6) * r * (0.4 + k), s = (6 + R() * 34) * k * (1 - d / (r * 1.5));
      if (s <= 0) continue;
      g.fillStyle = cols[i % cols.length];
      g.beginPath();
      g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, s, 0, 7);
      g.fill();
    }
  }
  fill(color, a) {
    if (a <= 0) return;
    this.g.save();
    this.g.globalAlpha = clamp(a);
    this.g.fillStyle = color;
    this.g.fillRect(0, 0, 1920, 1080);
    this.g.restore();
  }
}
