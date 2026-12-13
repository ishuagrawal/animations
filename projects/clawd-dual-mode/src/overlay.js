// Lettering and screen-space graphics, drawn on a 2-D canvas in 1920×1080 design units and laid
// over the finished frame: the lower-third on each card, the word that slams in on the flip,
// speed lines, the swipe between cards.
import * as THREE from 'three';
import { DISPLAY, MONO, ROUND, clamp, lerp, seg, easeOut, o5, backS, rng, hexStr, mixHex } from './kit.js';

export class Overlay {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.g = this.canvas.getContext('2d');
    this.tex = null;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.scene.add(this.quad);
    this.dirty = false;
    this.setSize(1280, 720);
  }
  setSize(w, h) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.k = h / 1080;
    if (this.tex) this.tex.dispose();
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.mat.map = this.tex;
    this.mat.needsUpdate = true;
  }
  begin() {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    this.used = false;
  }
  end() {
    this.quad.visible = this.used || this.wasUsed;
    if (this.used || this.wasUsed) this.tex.needsUpdate = true;
    this.wasUsed = this.used;
  }
  font(px, fam = DISPLAY, weight = 400, italic = false) {
    this.g.font = `${italic ? 'italic ' : ''}${weight} ${px}px ${fam}`;
  }

  // Lower-third for the calm half: index, role, and the quiet caption. k = 0..1 entrance, out = 0..1 exit.
  plate(copy, k, out, ink = '#ffffff', sub = 'rgba(255,255,255,0.8)') {
    if (k <= 0 || out >= 1) return;
    this.used = true;
    const g = this.g;
    const e = o5(clamp(k)), x0 = 96 - (1 - e) * 80 - out * 60;
    g.save();
    g.globalAlpha = clamp(k * 3) * (1 - out);
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    this.font(30, MONO, 700);
    g.fillStyle = sub;
    g.fillText(`${copy.n} / 06`, x0 + 4, 868);
    g.fillRect(x0 + 4, 884, 64 * e, 5);
    this.font(132);
    g.fillStyle = ink;
    g.fillText(copy.role, x0, 1010);
    const w = g.measureText(copy.role).width;
    this.font(44, ROUND, 500);
    g.fillStyle = sub;
    g.fillText(copy.calm, x0 + w + 30, 1004);
    g.restore();
  }
  // The slam: big skewed word with a hard offset block. k = beats since the flip (≥0), out = 0..1 exit.
  slam(text, k, out, fill = '#ffffff', block = '#000000', shake = 0, opt = {}) {
    if (k < 0 || out >= 1) return;
    this.used = true;
    const g = this.g;
    const e = backS(2.6)(seg(k, 0, 0.42));
    const size = opt.size ?? 210;
    g.save();
    const R = rng(Math.floor(k * 2.5) + text.length * 7);
    g.translate((opt.x ?? 92) + (R() - 0.5) * 14 * shake - out * 140, (opt.y ?? 1000) + (R() - 0.5) * 14 * shake);
    g.rotate(opt.rot ?? -0.045);
    g.transform(1, 0, -0.16, 1, 0, 0);
    const s = lerp(2.3, 1, clamp(e)) ;
    g.scale(s, s);
    g.globalAlpha = clamp(k * 8) * (1 - out);
    this.font(size);
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.lineJoin = 'round';
    g.fillStyle = block;
    g.fillText(text, 11, 11);
    g.strokeStyle = block;
    g.lineWidth = 16;
    g.strokeText(text, 0, 0);
    g.fillStyle = fill;
    g.fillText(text, 0, 0);
    g.restore();
  }
  // small tag above the slam ("01 / 06 · CODE")
  tag(text, k, out, ink = '#ffffff', opt = {}) {
    if (k <= 0 || out >= 1) return;
    this.used = true;
    const g = this.g;
    g.save();
    g.globalAlpha = clamp(k * 4) * (1 - out);
    this.font(30, MONO, 700);
    g.fillStyle = ink;
    g.textAlign = 'left';
    g.fillText(text, (opt.x ?? 100) - out * 60, opt.y ?? 800);
    g.restore();
  }
  // radial speed lines toward (cx, cy) in 0..1 screen coords
  speed(k, color = '#ffffff', cx = 0.5, cy = 0.5, seed = 1, inner = 0.34) {
    if (k <= 0.001) return;
    this.used = true;
    const g = this.g, R = rng(seed * 977 + 13);
    g.save();
    g.translate(cx * 1920, cy * 1080);
    g.fillStyle = color;
    g.globalAlpha = clamp(k);
    for (let i = 0; i < 70; i++) {
      const a = R() * Math.PI * 2, w = 0.004 + R() * 0.018, r0 = (inner + R() * 0.3) * 1100;
      g.beginPath();
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      g.lineTo(Math.cos(a - w) * 2400, Math.sin(a - w) * 2400);
      g.lineTo(Math.cos(a + w) * 2400, Math.sin(a + w) * 2400);
      g.fill();
    }
    g.restore();
  }
  // diagonal swipe that covers the frame: k 0→1 covers left→right
  wipe(k, color, color2) {
    if (k <= 0) return;
    this.used = true;
    const g = this.g;
    const e = easeOut(clamp(k));
    const draw = (kk, c) => {
      const x = lerp(-500, 1920 + 500, kk);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(-600, 0);
      g.lineTo(x + 260, 0);
      g.lineTo(x - 260, 1080);
      g.lineTo(-600, 1080);
      g.fill();
    };
    if (color2) draw(clamp(e * 1.25), color2);
    draw(e, color);
  }
  flashBars(k, color) {
    if (k <= 0.001) return;
    this.used = true;
    const g = this.g;
    g.fillStyle = color;
    g.globalAlpha = clamp(k);
    g.fillRect(0, 0, 1920, 1080);
    g.globalAlpha = 1;
  }
}
export { hexStr, mixHex };
