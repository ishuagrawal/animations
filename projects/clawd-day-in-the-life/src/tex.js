// Hand-painted-looking textures, generated on canvases: brushy flats, building facades with lit
// windows (plus a matching emission map), skies, water, and interior surfaces.
import * as THREE from 'three';
import { rng } from './kit.js';

export function T(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (o.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(o.repeat[0], o.repeat[1]);
  }
  return t;
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const css = (c) => (typeof c === 'number' ? hex(c) : c);
function shade(c, k, hueShift = 0) {
  const col = new THREE.Color(css(c));
  const hsl = {};
  col.getHSL(hsl);
  col.setHSL((hsl.h + hueShift + 1) % 1, Math.min(1, hsl.s * (1 + Math.abs(k) * 0.3)), Math.min(1, Math.max(0, hsl.l + k)));
  return '#' + col.getHexString();
}
export { shade };

// brush strokes laid over a flat: what makes a surface read as painted rather than filled
export function strokes(g, w, h, base, R, o = {}) {
  const n = o.n ?? Math.round((w * h) / 2600);
  g.save();
  for (let i = 0; i < n; i++) {
    const k = (R() - 0.5) * (o.amp ?? 0.16);
    g.fillStyle = shade(base, k, (R() - 0.5) * (o.hue ?? 0.03));
    g.globalAlpha = 0.1 + R() * 0.22;
    const len = (o.len ?? 70) * (0.4 + R() * 1.4), th = (o.th ?? 14) * (0.4 + R());
    g.save();
    g.translate(R() * w, R() * h);
    g.rotate((o.angle ?? 0) + (R() - 0.5) * (o.spread ?? 0.5));
    g.beginPath();
    g.roundRect(-len / 2, -th / 2, len, th, th / 2);
    g.fill();
    g.restore();
  }
  g.restore();
}
// a patch of halftone dots fading across a region
export function dotFade(g, x, y, w, h, color, o = {}) {
  const cell = o.cell ?? 10;
  g.save();
  g.fillStyle = css(color);
  for (let j = 0; j * cell < h; j++)
    for (let i = 0; i * cell < w; i++) {
      const u = i * cell / w, v = j * cell / h;
      const k = o.dir === 'x' ? 1 - u : o.dir === 'up' ? v : 1 - v;
      const r = cell * 0.5 * Math.max(0, k) * (o.max ?? 0.9);
      if (r < 0.4) continue;
      g.beginPath();
      g.arc(x + i * cell + (j % 2 ? cell / 2 : 0), y + j * cell, r, 0, 7);
      g.fill();
    }
  g.restore();
}
export function flat(base, o = {}) {
  const R = rng(o.seed ?? 3);
  return T(o.w ?? 512, o.h ?? 512, (g, w, h) => {
    g.fillStyle = css(base);
    g.fillRect(0, 0, w, h);
    strokes(g, w, h, base, R, o);
    if (o.dots) dotFade(g, 0, h * 0.55, w, h * 0.45, shade(base, -0.12, 0.02), { dir: 'up', cell: 11, max: 0.75 });
  }, o);
}

// ---- windows --------------------------------------------------------------------------
const LIT = ['#ffe9a8', '#ffd27a', '#ffc058', '#fff2c8', '#8fe8e0', '#ffb0c8', '#ffdc8a', '#ffe9a8'];
function windowAt(g, e, x, y, w, h, R, o) {
  const lit = R() < o.lit;
  g.fillStyle = o.trim;
  g.fillRect(x - 3, y - 3, w + 6, h + 6);
  const col = lit ? LIT[Math.floor(R() * LIT.length)] : o.glass[Math.floor(R() * o.glass.length)];
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  if (lit) {
    e.fillStyle = col;
    e.fillRect(x, y, w, h);
    // curtains, a blind, or somebody home
    const kind = R();
    const d = (c) => { g.fillStyle = c; e.fillStyle = c; };
    if (kind < 0.3) { d(shade(col, -0.18, -0.02)); for (const s of [0, 1]) { g.beginPath(); g.moveTo(x + s * w, y); g.lineTo(x + s * w + (s ? -1 : 1) * w * 0.38, y); g.lineTo(x + s * w, y + h); g.fill(); e.beginPath(); e.moveTo(x + s * w, y); e.lineTo(x + s * w + (s ? -1 : 1) * w * 0.38, y); e.lineTo(x + s * w, y + h); e.fill(); } }
    else if (kind < 0.5) { d(shade(col, -0.12)); const bh = h * (0.3 + R() * 0.4); g.fillRect(x, y, w, bh); e.fillRect(x, y, w, bh); }
    else if (kind < 0.62) { d('#3a2a48'); const pw = w * 0.3; g.beginPath(); g.roundRect(x + w * (0.2 + R() * 0.4), y + h * 0.45, pw, h * 0.55, pw / 2); g.fill(); e.beginPath(); e.roundRect(x + w * (0.2 + R() * 0.4), y + h * 0.45, pw, h * 0.55, pw / 2); e.fill(); }
  } else {
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.beginPath();
    g.moveTo(x, y + h * 0.7); g.lineTo(x + w * 0.6, y); g.lineTo(x + w, y); g.lineTo(x, y + h);
    g.fill();
  }
  g.fillStyle = o.trim;
  if (o.mullion !== false) { g.fillRect(x + w / 2 - 1.5, y, 3, h); if (h > w * 1.2) g.fillRect(x, y + h * 0.45, w, 3); }
  g.fillStyle = 'rgba(20,10,40,0.35)';
  g.fillRect(x - 3, y + h + 3, w + 6, 4);
}

// Generic building face. Returns { map, emit }. `cols`×`rows` windows fill the texture so it can
// tile; `shop` paints a ground floor instead of the bottom row.
export function facade(o) {
  const R = rng(o.seed ?? 1);
  const W = o.w ?? 512, H = o.h ?? 512, cols = o.cols ?? 4, rows = o.rows ?? 4;
  const ec = document.createElement('canvas');
  ec.width = W;
  ec.height = H;
  const e = ec.getContext('2d');
  e.fillStyle = '#000';
  e.fillRect(0, 0, W, H);
  const map = T(W, H, (g) => {
    g.fillStyle = css(o.base);
    g.fillRect(0, 0, W, H);
    strokes(g, W, H, o.base, R, { amp: 0.14, len: 90, th: 16, spread: o.style === 'brick' ? 0.1 : 1.2, hue: 0.03 });
    if (o.style === 'brick') {
      g.strokeStyle = shade(o.base, -0.1);
      g.lineWidth = 1.5;
      g.globalAlpha = 0.5;
      for (let y = 0; y < H; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); for (let x = (y / 9) % 2 ? 0 : 11; x < W; x += 22) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 9); g.stroke(); } }
      g.globalAlpha = 1;
    }
    const cw = W / cols, ch = H / rows;
    const ww = cw * (o.ww ?? 0.5), wh = ch * (o.wh ?? 0.6);
    const opt = { lit: o.lit ?? 0.35, trim: css(o.trim ?? shade(o.base, 0.2)), glass: o.glass ?? ['#2e3a5c', '#3a4870', '#27304c'], mullion: o.mullion };
    for (let j = 0; j < rows; j++) {
      // floor band / cornice line
      g.fillStyle = shade(o.base, -0.08, 0.01);
      g.fillRect(0, j * ch + ch - 5, W, 5);
      if (o.shop && j === rows - 1) continue;
      for (let i = 0; i < cols; i++) windowAt(g, e, i * cw + (cw - ww) / 2, j * ch + (ch - wh) / 2 - 2, ww, wh, R, opt);
    }
    if (o.pilasters) {
      g.fillStyle = shade(o.base, 0.08);
      for (let i = 0; i <= cols; i++) g.fillRect(i * cw - 5, 0, 10, H);
    }
    if (o.shop) {
      const y = (rows - 1) * ch;
      g.fillStyle = shade(o.base, -0.14);
      g.fillRect(0, y, W, ch);
      const aw = o.awning ?? ['#e5564e', '#fff6ea'];
      for (let i = 0; i < 16; i++) { g.fillStyle = aw[i % 2]; g.fillRect((i * W) / 16, y + 4, W / 16, ch * 0.2); }
      g.fillStyle = '#ffe9a8'; e.fillStyle = '#ffdc8a';
      g.fillRect(W * 0.06, y + ch * 0.32, W * 0.55, ch * 0.55); e.fillRect(W * 0.06, y + ch * 0.32, W * 0.55, ch * 0.55);
      g.fillStyle = '#5a3a2a';
      g.fillRect(W * 0.7, y + ch * 0.3, W * 0.2, ch * 0.7);
    }
    // grime gradient + a dotted shadow rising from the street
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(255,255,255,0.10)');
    gr.addColorStop(0.6, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(40,10,70,0.28)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    if (o.tag) {
      g.save();
      g.translate(W * (0.2 + R() * 0.4), H - ch * 0.25);
      g.rotate(-0.1);
      g.font = `700 ${ch * 0.22}px Bangers`;
      g.fillStyle = ['#ff3d8b', '#19d3e0', '#ffe24a'][Math.floor(R() * 3)];
      g.strokeStyle = '#150d1f';
      g.lineWidth = 5;
      g.strokeText(o.tag, 0, 0);
      g.fillText(o.tag, 0, 0);
      g.restore();
    }
  });
  const emit = new THREE.CanvasTexture(ec);
  emit.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, emit]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { map, emit, cols, rows };
}
// a lit, painted building material; `night` scales how hard the windows glow
export function facadeMat(f, rx = 1, ry = 1, color = 0xffffff) {
  const map = f.map.clone(), emit = f.emit.clone();
  map.repeat.set(rx, ry);
  emit.repeat.set(rx, ry);
  map.needsUpdate = emit.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, emissiveMap: emit, emissive: 0xffffff, emissiveIntensity: 0, color, roughness: 0.9 });
}

// ---- sky: painted on the inside of a dome (equirect). `sunAz` 0..1 around, horizon at v=0.5 ----
export function skyTex(o) {
  const R = rng(o.seed ?? 5);
  return T(2048, 1024, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    o.stops.forEach(([p, c]) => gr.addColorStop(p, css(c)));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    // broad washes
    for (let i = 0; i < 240; i++) {
      const y = H * (0.08 + R() * 0.44);
      g.globalAlpha = 0.04 + R() * 0.08;
      g.fillStyle = css(o.wash[Math.floor(R() * o.wash.length)]);
      g.beginPath();
      g.ellipse(R() * W, y, 80 + R() * 260, 8 + R() * 30, (R() - 0.5) * 0.15, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    // sun glow + rays
    if (o.sunAz !== undefined) {
      const sx = o.sunAz * W, sy = H * (0.5 - (o.sunEl ?? 0.03));
      for (const dx of [-W, 0, W]) {
        const rg = g.createRadialGradient(sx + dx, sy, 0, sx + dx, sy, o.glowR ?? 520);
        rg.addColorStop(0, css(o.glow ?? '#fff3c0'));
        rg.addColorStop(0.25, css(o.glow2 ?? 'rgba(255,190,110,0.55)'));
        rg.addColorStop(1, 'rgba(255,160,90,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, W, H);
      }
      g.save();
      g.globalAlpha = 0.1;
      g.fillStyle = css(o.ray ?? '#fff0c0');
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI * (0.08 + (i / 26) * 0.84), wd = 0.012 + R() * 0.02;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + Math.cos(a - wd) * 900, sy + Math.sin(a - wd) * 900);
        g.lineTo(sx + Math.cos(a + wd) * 900, sy + Math.sin(a + wd) * 900);
        g.fill();
      }
      g.restore();
    }
    // clouds: flat-bottomed brush clusters with a lit rim and a dotted belly
    for (let i = 0; i < (o.clouds ?? 30); i++) {
      const cx = R() * W, cy = H * (0.2 + R() * 0.27), s = 0.5 + R() * 1.3;
      const n = 5 + Math.floor(R() * 6);
      for (const pass of [0, 1]) {
        g.fillStyle = css(pass ? o.cloud[0] : o.cloud[1]);
        g.globalAlpha = pass ? 0.85 : 0.9;
        for (let k = 0; k < n; k++) {
          const px = cx + (k - n / 2) * 34 * s, py = cy - Math.sin((k / (n - 1)) * Math.PI) * 16 * s + (pass ? -5 * s : 3 * s);
          g.beginPath();
          g.ellipse(px, py, 36 * s, (pass ? 12 : 16) * s, 0, 0, 7);
          g.fill();
        }
      }
      g.globalAlpha = 0.5;
      dotFade(g, cx - n * 17 * s, cy, n * 34 * s, 16 * s, o.cloud[2] ?? o.cloud[1], { cell: 7, dir: 'up', max: 0.7 });
      g.globalAlpha = 1;
    }
    if (o.stars) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 700; i++) { g.globalAlpha = 0.3 + R() * 0.7; const s = R() < 0.06 ? 2.6 : 1.3; g.fillRect(R() * W, R() * H * 0.42, s, s); }
      g.globalAlpha = 1;
    }
    // print dots thickening toward the zenith
    g.globalAlpha = 0.16;
    dotFade(g, 0, 0, W, H * 0.4, o.dot ?? '#2a1a50', { cell: 12, dir: 'down', max: 0.8 });
    g.globalAlpha = 1;
    // below the horizon: flat haze
    g.fillStyle = css(o.ground ?? o.stops[o.stops.length - 1][1]);
    g.fillRect(0, H * 0.52, W, H);
  });
}
export function skyDome(scene, tex, r = 950) {
  const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), m);
  mesh.renderOrder = -10;
  scene.add(mesh);
  return mesh;
}

// ---- interiors -------------------------------------------------------------------------
export function wood(base, o = {}) {
  const R = rng(o.seed ?? 8);
  return T(1024, 1024, (g, W, H) => {
    const n = o.planks ?? 8, pw = W / n;
    for (let i = 0; i < n; i++) {
      const c = shade(base, (R() - 0.5) * 0.09, (R() - 0.5) * 0.02);
      g.fillStyle = c;
      g.fillRect(i * pw, 0, pw, H);
      g.strokeStyle = shade(c, -0.07);
      g.lineWidth = 1.6;
      g.globalAlpha = 0.6;
      for (let k = 0; k < 7; k++) {
        const x = i * pw + R() * pw;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + (R() - 0.5) * 16, H * 0.3, x + (R() - 0.5) * 16, H * 0.6, x + (R() - 0.5) * 10, H);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = shade(base, -0.2);
      g.fillRect(i * pw - 1.5, 0, 3, H);
      const y = R() * H;
      g.fillRect(i * pw, y, pw, 3);
    }
  }, o);
}
export function checker(a, b, n = 8, o = {}) {
  const R = rng(o.seed ?? 2);
  return T(1024, 1024, (g, W, H) => {
    const s = W / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = (i + j) % 2 ? a : b;
      g.fillStyle = shade(c, (R() - 0.5) * 0.05);
      g.fillRect(i * s, j * s, s, s);
      g.strokeStyle = shade(c, -0.14);
      g.lineWidth = 3;
      g.strokeRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
    }
    strokes(g, W, H, a, R, { n: 120, amp: 0.1, len: 120, th: 20, spread: 3 });
  }, o);
}
export function tiles(base, grout, cols = 12, rows = 6, o = {}) {
  const R = rng(o.seed ?? 6);
  return T(1024, 512, (g, W, H) => {
    g.fillStyle = css(grout);
    g.fillRect(0, 0, W, H);
    const cw = W / cols, ch = H / rows;
    for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
      const acc = o.accent && R() < 0.08;
      g.fillStyle = acc ? css(o.accent) : shade(base, (R() - 0.5) * 0.08);
      g.fillRect(i * cw + (o.offset && j % 2 ? cw / 2 : 0) + 2, j * ch + 2, cw - 4, ch - 4);
      g.fillStyle = 'rgba(255,255,255,0.2)';
      g.fillRect(i * cw + (o.offset && j % 2 ? cw / 2 : 0) + 4, j * ch + 4, cw - 8, 3);
    }
  }, o);
}
// wallpaper-ish painted wall with an optional repeating motif
export function wall(base, o = {}) {
  const R = rng(o.seed ?? 12);
  return T(1024, 512, (g, W, H) => {
    g.fillStyle = css(base);
    g.fillRect(0, 0, W, H);
    strokes(g, W, H, base, R, { n: 260, amp: 0.1, len: 130, th: 22, spread: 0.6, hue: 0.02 });
    if (o.motif) {
      g.fillStyle = shade(base, o.motifK ?? 0.07, 0.01);
      for (let j = 0; j < 9; j++) for (let i = 0; i < 18; i++) {
        const x = i * 58 + (j % 2 ? 29 : 0), y = j * 58 + 20;
        g.beginPath();
        if (o.motif === 'dot') g.arc(x, y, 7, 0, 7);
        else if (o.motif === 'diamond') { g.moveTo(x, y - 10); g.lineTo(x + 8, y); g.lineTo(x, y + 10); g.lineTo(x - 8, y); }
        else g.rect(x - 2, y - 14, 4, 28);
        g.fill();
      }
    }
    if (o.stripe) { g.fillStyle = css(o.stripe); g.fillRect(0, H * 0.62, W, H * 0.02); g.fillStyle = shade(base, -0.06); g.fillRect(0, H * 0.64, W, H * 0.36); strokes(g, W, H, shade(base, -0.06), R, { n: 60, amp: 0.08 }); }
    g.globalAlpha = 0.5;
    dotFade(g, 0, 0, W, H * 0.5, shade(base, -0.1, 0.03), { cell: 10, dir: 'down', max: 0.7 });
    g.globalAlpha = 1;
  }, o);
}
export function texMat(tex, o = {}) {
  return new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? 0.9, color: o.color ?? 0xffffff });
}
