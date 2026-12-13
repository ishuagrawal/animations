// Effects (v2): reset ripples from the button (ink ↻ rings; the spam; the swallowed one; the golden
// shockwave), name cards in the game's style (torn washi strip, brush lettering, red seal) and the
// boss scroll, the brush-freeze scroll border and the sunrise circle (both screen-space, composited
// after the sepia so they keep their colour), glints, Ōkami spiral dust puffs, the bonk starburst
// and stars, fuming steam, the potato's warmth, the drain, the charge glow.
import * as THREE from 'three';
import { CUE, SLAMS, wt } from './timeline.js';
import { tibo } from './leads.js';
import { L as LAY } from './layout.js';
import { clamp, lerp, smooth, hash, rng, TAU } from './kit.js';
import { sm, pulse, seg, lerp3 } from './motion.js';

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// a brushed ↻ ring: a circle stroke with a gap and an arrowhead, ink core + glow
function ringTex(core, glow) {
  return tex(1024, 1024, (g, W) => {
    const c = W / 2, r = W * 0.38;
    const R = rng(5);
    // glow halo
    const grd = g.createRadialGradient(c, c, r * 0.8, c, c, r * 1.2);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, glow); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, W);
    // the brush stroke: many offset passes with varying width (bristle texture)
    const a0 = -0.35, a1 = TAU - 0.75;
    for (let k = 0; k < 26; k++) {
      const off = (R() - 0.5) * W * 0.03;
      g.strokeStyle = k < 20 ? core : 'rgba(255,255,255,0.9)';
      g.lineWidth = W * (0.006 + R() * 0.008);
      g.lineCap = 'round';
      g.beginPath();
      const s = a0 + R() * 0.15, e = a1 - R() * 0.25;
      for (let i = 0; i <= 120; i++) { const a = lerp(s, e, i / 120); const rr = r + off + Math.sin(a * 3 + k) * W * 0.004; const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    // arrowhead at the end
    const ae = a1, ax = c + Math.cos(ae) * r, ay = c + Math.sin(ae) * r;
    const tx = -Math.sin(ae), ty = Math.cos(ae);
    g.fillStyle = core;
    g.beginPath();
    g.moveTo(ax + tx * W * 0.07, ay + ty * W * 0.07);
    g.lineTo(ax - Math.cos(ae) * W * 0.06, ay - Math.sin(ae) * W * 0.06);
    g.lineTo(ax + Math.cos(ae) * W * 0.06, ay + Math.sin(ae) * W * 0.06);
    g.closePath(); g.fill();
  });
}
const star4 = () => tex(256, 256, (g, W) => {
  const c = W / 2;
  const grd = g.createRadialGradient(c, c, 0, c, c, c);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.15, 'rgba(255,250,220,0.8)'); grd.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = grd;
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = i % 2 ? c * 0.12 : c; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
  g.closePath(); g.fill();
});
// Ōkami dust/impact puff: a soft beige blob with grey-brown spiral rings
const puffTex = () => tex(256, 256, (g, W) => {
  const c = W / 2;
  g.fillStyle = 'rgba(236,222,190,0.75)';
  g.beginPath(); g.arc(c, c, c * 0.8, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(110,90,70,0.85)'; g.lineWidth = W * 0.035; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i <= 80; i++) { const u = i / 80, a = u * TAU * 1.6, r = c * (0.08 + 0.6 * u); const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  g.strokeStyle = 'rgba(60,45,35,0.9)'; g.lineWidth = W * 0.02;
  g.beginPath(); g.arc(c, c, c * 0.8, 0, TAU); g.stroke();
});
const burstTex = () => tex(512, 512, (g, W) => {
  const c = W / 2;
  g.fillStyle = '#f6a623';
  g.beginPath();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? c * 0.42 : c * (0.85 + 0.15 * Math.sin(i * 7)); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
  g.closePath(); g.fill();
  g.strokeStyle = '#050403'; g.lineWidth = W * 0.02; g.stroke();
  g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(c, c, c * 0.3, 0, TAU); g.fill();
});
const glyphTex = (col) => tex(512, 512, (g, W) => {
  const c = W / 2;
  g.strokeStyle = col; g.lineWidth = W * 0.07; g.lineCap = 'round';
  g.beginPath(); g.arc(c, c, W * 0.3, -0.5, TAU - 1.2); g.stroke();
  const ae = TAU - 1.2, ax = c + Math.cos(ae) * W * 0.3, ay = c + Math.sin(ae) * W * 0.3;
  g.fillStyle = col; g.beginPath();
  g.moveTo(ax - Math.sin(ae) * W * 0.12, ay + Math.cos(ae) * W * 0.12);
  g.lineTo(ax - Math.cos(ae) * W * 0.1, ay - Math.sin(ae) * W * 0.1);
  g.lineTo(ax + Math.cos(ae) * W * 0.1, ay + Math.sin(ae) * W * 0.1);
  g.closePath(); g.fill();
});


// a steam puff of anger: a white cloud with a spiral, ink rim
const steamTex = () => tex(256, 256, (g, W) => {
  const c = W / 2;
  g.fillStyle = 'rgba(250,248,240,0.95)';
  for (const [x, y, r] of [[0, 0, 0.42], [-0.3, 0.12, 0.28], [0.3, 0.12, 0.3], [0, 0.28, 0.26]]) { g.beginPath(); g.arc(c + x * W * 0.6, c + y * W * 0.6, r * W * 0.6, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(40,30,25,0.9)'; g.lineWidth = W * 0.025; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * TAU * 1.4, r = c * (0.05 + 0.32 * u); const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
});
// the Ōkami sun's flame rays (no disc), pale: 16 alternating white / cream flames round a hole, plus a soft core
// glow — the fake sun is cream plush, so its sun is white rather than the game's red-orange
const raysTex = () => tex(1024, 1024, (g, S) => {
  const cx = S / 2, cy = S / 2;
  const grd = g.createRadialGradient(cx, cy, S * 0.12, cx, cy, S * 0.5);
  grd.addColorStop(0, 'rgba(255,252,240,0.8)'); grd.addColorStop(0.35, 'rgba(255,240,215,0.35)'); grd.addColorStop(1, 'rgba(255,235,205,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, len = i % 2 ? 0.36 : 0.47, w = i % 2 ? 0.075 : 0.1;
    g.save(); g.translate(cx, cy); g.rotate(a);
    g.globalAlpha = 0.85;
    g.fillStyle = i % 2 ? '#fff1d8' : '#fffaf0';
    g.beginPath();
    g.moveTo(-S * w * 0.5, -S * 0.2);
    g.quadraticCurveTo(-S * w * 0.15, -S * len * 0.75, 0, -S * len);
    g.quadraticCurveTo(S * w * 0.35, -S * len * 0.7, S * w * 0.5, -S * 0.2);
    g.closePath(); g.fill();
    g.globalAlpha = 0.9; g.strokeStyle = 'rgba(120,90,60,0.7)'; g.lineWidth = S * 0.005; g.stroke();
    g.restore();
  }
});
// the fake sun's disc: a clean white sun with a cream rim and a thin warm ink ring (it becomes the cheek)
const discTex = () => tex(512, 512, (g, W) => {
  const c = W / 2, r = W * 0.46;
  const grd = g.createRadialGradient(c - r * 0.18, c - r * 0.22, r * 0.05, c, c, r);
  grd.addColorStop(0, 'rgba(255,255,252,1)'); grd.addColorStop(0.7, 'rgba(255,250,238,1)'); grd.addColorStop(1, 'rgba(250,236,210,1)');
  g.fillStyle = grd; g.beginPath(); g.arc(c, c, r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(110,80,52,0.8)'; g.lineWidth = W * 0.012; g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke();
});
const glowTex = (r, gcol) => tex(256, 256, (g, W) => {
  const c = W / 2;
  const grd = g.createRadialGradient(c, c, 0, c, c, c);
  grd.addColorStop(0, `rgba(${r},1)`); grd.addColorStop(0.25, `rgba(${gcol},0.55)`); grd.addColorStop(1, `rgba(${gcol},0)`);
  g.fillStyle = grd; g.fillRect(0, 0, W, W);
});

// ---------- the screen overlay: name cards, the boss scroll, the brush-freeze border, the sunrise circle ----------
function overlay() {
  const W = 1920, H = 1080;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  let key = '';
  function torn(x, y, w, h, seed) {
    const R = rng(seed);
    g.beginPath();
    g.moveTo(x, y + R() * 6);
    for (let i = 1; i <= 40; i++) g.lineTo(x + (w * i) / 40, y + (R() - 0.5) * 10);
    for (let i = 1; i <= 8; i++) g.lineTo(x + w + (R() - 0.5) * 12, y + (h * i) / 8);
    for (let i = 39; i >= 0; i--) g.lineTo(x + (w * i) / 40, y + h + (R() - 0.5) * 10);
    for (let i = 7; i >= 1; i--) g.lineTo(x + (R() - 0.5) * 12, y + (h * i) / 8);
    g.closePath();
  }
  function paper(x, y, w, h, seed) {
    g.fillStyle = 'rgba(20,14,8,0.35)'; torn(x + 10, y + 12, w, h, seed); g.fill();
    const grd = g.createLinearGradient(x, y, x, y + h);
    grd.addColorStop(0, '#f3ead6'); grd.addColorStop(1, '#e6d9bd');
    g.fillStyle = grd; torn(x, y, w, h, seed); g.fill();
    const R = rng(seed + 8);
    g.strokeStyle = 'rgba(140,120,90,0.18)'; g.lineWidth = 1.2;
    for (let i = 0; i < 70; i++) { const fx = x + R() * w, fy = y + R() * h, a = R() * 6.28; g.beginPath(); g.moveTo(fx, fy); g.quadraticCurveTo(fx + Math.cos(a) * 20, fy + Math.sin(a) * 20 + 8, fx + Math.cos(a) * 40, fy + Math.sin(a) * 40); g.stroke(); }
  }
  function nameCard(who, reveal, alpha) {
    const L = who === 'lauren';
    const x = L ? 120 : W - 120 - 640, y = L ? 640 : 120, w = 640, h = 250;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x + w / 2, y + h / 2); g.rotate(L ? -0.035 : 0.03); g.translate(-(x + w / 2), -(y + h / 2));
    g.beginPath(); g.rect(x - 40, y - 40, (w + 80) * reveal, h + 80); g.clip();
    paper(x, y, w, h, L ? 3 : 9);
    g.fillStyle = 'rgba(30,22,18,0.08)';
    g.beginPath(); g.ellipse(x + w * 0.45, y + h * 0.48, w * 0.42, h * 0.3, 0, 0, TAU); g.fill();
    g.fillStyle = '#0d0907';
    g.font = `150px "Brush Script MT", "Snell Roundhand", cursive`;
    g.textBaseline = 'alphabetic';
    g.fillText(L ? 'Lauren' : 'Tibo', x + 52, y + 150);
    g.font = `600 40px "Hiragino Mincho ProN", "Yu Mincho", "Times New Roman", serif`;
    g.fillStyle = '#3b2a20';
    g.fillText(L ? '@poteto' : '@thsottiaux', x + 64, y + 212);
    g.font = `600 34px "Hiragino Mincho ProN", "Yu Mincho", serif`;
    g.fillStyle = '#b0301e';
    [...(L ? 'ローレン' : 'ティボ')].forEach((ch, i) => g.fillText(ch, x + w - 92, y + 64 + i * 40));
    const sx = x + w - 150, sy = y + h - 96;
    g.fillStyle = '#c2271c';
    g.beginPath(); g.roundRect(sx, sy, 62, 62, 6); g.fill();
    g.fillStyle = '#f6ead8';
    g.font = `700 40px "Hiragino Mincho ProN", serif`;
    g.fillText(L ? '芋' : '環', sx + 11, sy + 46);
    g.restore();
  }
  // her real jab, quoted on a torn washi strip (the name cards' style): "If only you had the compute" — @poteto
  function quoteCard(reveal, alpha) {
    const x = 110, y = 96, w = 820, h = 176;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x + w / 2, y + h / 2); g.rotate(-0.025); g.translate(-(x + w / 2), -(y + h / 2));
    g.beginPath(); g.rect(x - 40, y - 40, (w + 80) * reveal, h + 80); g.clip();
    paper(x, y, w, h, 17);
    g.fillStyle = '#0d0907';
    g.font = `84px "Brush Script MT", "Snell Roundhand", cursive`;
    g.textBaseline = 'alphabetic';
    g.fillText('\u201CIf only you had the compute\u201D', x + 40, y + 98);
    g.font = `600 34px "Hiragino Mincho ProN", "Yu Mincho", "Times New Roman", serif`;
    g.fillStyle = '#3b2a20';
    g.fillText('\u2014 @poteto', x + 470, y + 150);
    const sx = x + w - 96, sy = y + h - 82;
    g.fillStyle = '#c2271c';
    g.beginPath(); g.roundRect(sx, sy, 56, 56, 6); g.fill();
    g.fillStyle = '#f6ead8';
    g.font = `700 36px "Hiragino Mincho ProN", serif`;
    g.fillText('\u828B', sx + 10, sy + 42);
    g.restore();
  }
  // v5: the Temu "FREE GIFT" badge that pops up beside OpenClaw as it lands out of the parcel (a sticker: white
  // die-cut edge, Temu orange, a little gift icon), with a springy pop-in and a wobble
  function giftBadge(cx, cy, sc, alpha, rot) {
    g.save();
    g.globalAlpha = alpha;
    g.translate(cx, cy); g.rotate(rot); g.scale(sc, sc);
    const w = 300, h = 112, r = 30;
    g.fillStyle = 'rgba(20,10,4,0.3)'; g.beginPath(); g.roundRect(-w / 2 + 8, -h / 2 + 10, w, h, r); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill();
    g.fillStyle = '#fb7701'; g.beginPath(); g.roundRect(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18, r - 8); g.fill();
    // the gift icon
    g.fillStyle = '#ffffff';
    g.fillRect(-120, -14, 56, 46); g.fillRect(-126, -28, 68, 17);
    g.fillStyle = '#fb7701'; g.fillRect(-96, -28, 8, 60);
    g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-92, -30); g.quadraticCurveTo(-112, -56, -116, -36); g.stroke();
    g.beginPath(); g.moveTo(-92, -30); g.quadraticCurveTo(-72, -56, -68, -36); g.stroke();
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
    g.font = '900 54px "Helvetica Neue", Arial, sans-serif';
    g.fillText('FREE GIFT', -50, 4);
    g.restore();
  }
  // v5: the impact onomatopoeia when the ring strikes Muse — a brushed "ドーン!" (DOON) in gold with a thick ink
  // rim, slammed on screen with an overshoot and a tilt, like an anime/Ōkami impact title
  function impactWord(cx, cy, sc, alpha, rot) {
    g.save();
    g.globalAlpha = alpha;
    g.translate(cx, cy); g.rotate(rot); g.scale(sc, sc);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const txt = 'ドーン!';
    g.font = '900 230px "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Hiragino Mincho ProN", sans-serif';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(12,8,6,0.95)'; g.lineWidth = 40; g.strokeText(txt, 0, 0);
    g.strokeStyle = '#fff6dc'; g.lineWidth = 16; g.strokeText(txt, 0, 0);
    const grd = g.createLinearGradient(0, -110, 0, 110);
    grd.addColorStop(0, '#fff2a8'); grd.addColorStop(0.45, '#ffc23d'); grd.addColorStop(1, '#e0701a');
    g.fillStyle = grd; g.fillText(txt, 0, 0);
    // speed slashes behind it
    g.globalCompositeOperation = 'destination-over';
    g.strokeStyle = 'rgba(12,8,6,0.85)'; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const y = -120 + i * 40, L = 260 + 90 * Math.sin(i * 2.3); g.lineWidth = 6 + 4 * (i % 2); g.beginPath(); g.moveTo(-420 - L * 0.3, y + 30); g.lineTo(-420 + L, y); g.stroke(); }
    g.restore();
  }
  // the boss scroll: a long horizontal scroll with dark wooden rollers unrolls from the left; the name
  // is brushed on stroke by stroke (a clip wipe with a ragged brush edge); a vermilion title block and seal
  function bossCard(unroll, write, alpha) {
    const x = 90, y = 760, w = 980, h = 230;
    g.save();
    g.globalAlpha = alpha;
    const ww = w * unroll;
    // the scroll paper (dark, aged) between two rollers
    g.save(); g.beginPath(); g.rect(x, y - 30, ww, h + 60); g.clip();
    const grd = g.createLinearGradient(x, y, x, y + h);
    grd.addColorStop(0, '#2a1f19'); grd.addColorStop(0.08, '#e9dcc0'); grd.addColorStop(0.92, '#dccba8'); grd.addColorStop(1, '#2a1f19');
    g.fillStyle = grd; g.fillRect(x, y, w, h);
    // a blood-red wash band and floating curse marks
    g.fillStyle = 'rgba(150,24,18,0.18)';
    g.beginPath(); g.ellipse(x + w * 0.42, y + h * 0.5, w * 0.4, h * 0.34, 0, 0, TAU); g.fill();
    const R = rng(41);
    g.strokeStyle = 'rgba(60,40,30,0.25)'; g.lineWidth = 1.3;
    for (let i = 0; i < 90; i++) { const fx = x + R() * w, fy = y + 18 + R() * (h - 36); g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 30 * (R() - 0.5), fy + 30 * (R() - 0.5)); g.stroke(); }
    // the brushed name (revealed by `write`)
    g.save();
    g.beginPath();
    const wx = x + 40 + (w - 80) * write;
    g.moveTo(x, y); g.lineTo(wx, y);
    for (let i = 0; i <= 12; i++) g.lineTo(wx + 18 * Math.sin(i * 2.3), y + (h * i) / 12);
    g.lineTo(x, y + h); g.closePath(); g.clip();
    g.fillStyle = '#0a0605';
    g.font = `210px "Brush Script MT", "Snell Roundhand", cursive`;
    g.textBaseline = 'alphabetic';
    g.fillText('Muse', x + 110, y + 178);
    g.restore();
    // kanji title block in vermilion, vertical (詩神 — the muse)
    if (write > 0.6) {
      g.globalAlpha = alpha * clamp((write - 0.6) / 0.3);
      g.fillStyle = '#b3241a';
      g.fillRect(x + w - 190, y + 26, 74, 178);
      g.fillStyle = '#f3e3c8';
      g.font = `700 64px "Hiragino Mincho ProN", serif`;
      g.fillText('詩', x + w - 185, y + 96); g.fillText('神', x + w - 185, y + 178);
      g.fillStyle = '#c2271c';
      g.beginPath(); g.roundRect(x + w - 100, y + h - 92, 58, 58, 6); g.fill();
      g.fillStyle = '#f6ead8'; g.font = `700 38px "Hiragino Mincho ProN", serif`;
      g.fillText('呪', x + w - 90, y + h - 48);
    }
    g.restore();
    // rollers
    g.globalAlpha = alpha;
    for (const rx of [x - 6, x + ww - 10]) {
      const rg = g.createLinearGradient(rx, 0, rx + 16, 0);
      rg.addColorStop(0, '#1b120d'); rg.addColorStop(0.5, '#5b3a26'); rg.addColorStop(1, '#1b120d');
      g.fillStyle = rg; g.fillRect(rx, y - 26, 16, h + 52);
      g.fillStyle = '#c9a24a'; g.fillRect(rx - 2, y - 32, 20, 8); g.fillRect(rx - 2, y + h + 24, 20, 8);
    }
    g.restore();
  }
  // the Celestial Brush border: the screen becomes a scroll — dark rollers top and bottom, a paper margin
  function scrollBorder(k) {
    if (k <= 0) return;
    g.save();
    const m = 70 * k;
    g.fillStyle = 'rgba(206,188,150,0.92)';
    g.fillRect(0, 0, W, m); g.fillRect(0, H - m, W, m);
    g.fillRect(0, 0, 42 * k, H); g.fillRect(W - 42 * k, 0, 42 * k, H);
    for (const yy of [m - 18, H - m]) {
      const rg = g.createLinearGradient(0, yy, 0, yy + 18);
      rg.addColorStop(0, '#20140e'); rg.addColorStop(0.5, '#6b4630'); rg.addColorStop(1, '#20140e');
      g.fillStyle = rg; g.fillRect(0, yy, W, 18);
    }
    // the ink pot, bottom right (the game's brush meter)
    g.fillStyle = '#120c09'; g.beginPath(); g.ellipse(W - 140, H - m - 70, 46 * k, 40 * k, 0, 0, TAU); g.fill();
    g.fillStyle = '#d8c39a'; g.beginPath(); g.ellipse(W - 140, H - m - 86, 30 * k, 9 * k, 0, 0, TAU); g.fill();
    g.restore();
  }
  // the sunrise circle: a brush circle painted round Clawd; ink while drawing, gold once it fires
  function sunCircle(cx, cy, r, prog, gold, alpha) {
    if (prog <= 0 || alpha <= 0) return;
    const R = rng(77);
    g.save();
    g.globalAlpha = alpha;
    const a0 = -2.1, a1 = a0 + TAU * 1.04 * prog;
    const col = gold > 0.5 ? `rgba(255,${Math.round(190 + 40 * gold)},90,0.95)` : 'rgba(12,8,6,0.95)';
    for (let k = 0; k < 34; k++) {
      const off = (R() - 0.5) * r * 0.06;
      g.strokeStyle = k < 28 ? col : gold > 0.5 ? 'rgba(255,250,220,0.9)' : 'rgba(60,45,35,0.6)';
      g.lineWidth = r * (0.008 + R() * 0.014);
      g.lineCap = 'round';
      g.beginPath();
      const s = a0 + R() * 0.12, e = a1 - R() * 0.2 * prog;
      for (let i = 0; i <= 160; i++) { const a = lerp(s, e, i / 160); const taper = Math.sin(Math.PI * Math.min(1, (a - a0) / (TAU * 1.04))); const rr = r + off * (0.5 + taper) + Math.sin(a * 5 + k) * r * 0.006; const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.96; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    // the brush tip (a wet blob at the stroke's head) while drawing
    if (prog < 1) { g.fillStyle = col; g.beginPath(); g.arc(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r * 0.96, r * 0.035, 0, TAU); g.fill(); }
    g.restore();
  }
  // the reset press: manga focus lines converging on the button + a big brushed ↻ bursting round it.
  // kind: reset / spam (ink + cyan), big (gold), swallowed (gold, sucked away), empty (grey, cracked, dead)
  function pressMark(cx, cy, age, kind) {
    const R = rng(91 + Math.floor(cx) % 7);
    const k = age < 0 ? 0 : 1 - smooth(0.22, 0.6, age);
    if (k <= 0) return;
    g.save();
    // focus lines: thin wedges from the edges toward the button, leaving a clear ring round it
    const lines = kind === 'spam' ? 46 : 84, clear = 150 + 140 * Math.min(1, age / 0.25);
    g.fillStyle = kind === 'empty' ? 'rgba(40,36,34,0.5)' : 'rgba(10,8,6,0.7)';
    for (let i = 0; i < lines; i++) {
      const a = (i / lines) * TAU + R() * 0.05, w = 0.004 + R() * 0.01;
      const r1 = clear + R() * 120, r0 = 1500;
      g.globalAlpha = k * (0.5 + 0.5 * R());
      g.beginPath();
      g.moveTo(cx + Math.cos(a - w) * r0, cy + Math.sin(a - w) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.lineTo(cx + Math.cos(a + w) * r0, cy + Math.sin(a + w) * r0);
      g.closePath(); g.fill();
    }
    // the ↻: a brush ring that bursts outward and spins, with an arrowhead
    const rr = (kind === 'big' ? 120 : 80) + (kind === 'big' ? 320 : 170) * (1 - Math.exp(-age * 7));
    const col = kind === 'big' || kind === 'swallowed' ? '255,196,80' : kind === 'empty' ? '120,112,104' : '20,14,10';
    const glow = kind === 'big' || kind === 'swallowed' ? '255,230,150' : kind === 'empty' ? '0,0,0' : '160,235,255';
    const spin = -age * 4;
    if (kind !== 'empty') {
      g.globalAlpha = k * 0.55;
      g.strokeStyle = `rgba(${glow},1)`; g.lineWidth = 36; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, cy, rr, spin - 0.3, spin + TAU - 1.0); g.stroke();
    }
    g.globalAlpha = k;
    for (let p = 0; p < 16; p++) {
      g.strokeStyle = `rgba(${col},${0.6 + 0.4 * R()})`; g.lineWidth = 5 + R() * 10; g.lineCap = 'round';
      const off = (R() - 0.5) * 14;
      g.beginPath();
      const a0 = spin - 0.3 + R() * 0.1, a1 = spin + TAU - 1.0 - R() * 0.2;
      if (kind === 'empty') {     // broken into pieces: the ring is dead
        for (let q = 0; q < 5; q++) { const s0 = lerp(a0, a1, q / 5) + 0.08, s1 = lerp(a0, a1, (q + 1) / 5) - 0.12; g.moveTo(cx + Math.cos(s0) * (rr + off), cy + Math.sin(s0) * (rr + off) + 30 * age * q); g.arc(cx, cy + 30 * age * q, rr + off, s0, s1); }
      } else g.arc(cx, cy, rr + off, a0, a1);
      g.stroke();
    }
    if (kind !== 'empty') {
      const ae = spin + TAU - 1.0, ax = cx + Math.cos(ae) * rr, ay = cy + Math.sin(ae) * rr;
      const tx = -Math.sin(ae), ty = Math.cos(ae);
      g.fillStyle = `rgba(${col},1)`;
      g.beginPath();
      g.moveTo(ax + tx * 60, ay + ty * 60);
      g.lineTo(ax - Math.cos(ae) * 44, ay - Math.sin(ae) * 44);
      g.lineTo(ax + Math.cos(ae) * 44, ay + Math.sin(ae) * 44);
      g.closePath(); g.fill();
    }
    // a white flash disk on contact
    if (kind !== 'empty') { g.globalAlpha = (1 - smooth(0.0, 0.18, age)) * 0.9; g.fillStyle = 'rgba(255,252,240,1)'; g.beginPath(); g.arc(cx, cy, 70 + 260 * age, 0, TAU); g.fill(); }
    g.restore();
  }
  function draw(st) {
    const k = JSON.stringify(st);
    if (k === key) return;
    key = k;
    g.clearRect(0, 0, W, H);
    if (st.border) scrollBorder(st.border);
    if (st.circle) sunCircle(...st.circle);
    if (st.name) nameCard(...st.name);
    if (st.quote) quoteCard(...st.quote);
    if (st.gift) giftBadge(...st.gift);
    if (st.doon) impactWord(...st.doon);
    if (st.boss) bossCard(...st.boss);
    if (st.press) pressMark(...st.press);
    t.needsUpdate = true;
  }
  return { tex: t, draw };
}

export function buildFx(scene, mods) {
  const root = new THREE.Group(); root.name = 'fx';
  scene.add(root);
  const T = {
    ringW: ringTex('rgba(10,8,6,0.95)', 'rgba(170,235,255,0.55)'), ringG: ringTex('rgba(40,22,4,0.95)', 'rgba(255,214,110,0.75)'), ringO: ringTex('rgba(60,12,4,0.95)', 'rgba(255,120,60,0.7)'),
    star: star4(), puff: puffTex(), burst: burstTex(), glyphW: glyphTex('#0b0806'), glyphG: glyphTex('#c8860c'),
    steam: steamTex(), glowG: glowTex('255,245,210', '255,190,80'), glowO: glowTex('255,210,170', '255,90,40'), rays: raysTex(), glowS: glowTex('255,252,244', '255,232,196'), disc: discTex(),
  };
  const sprite = (map, add = false) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.layers.set(1); m.visible = false; root.add(m); return m;
  };
  const ringMesh = (map) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.layers.set(1); m.visible = false; root.add(m); return m;
  };
  const ripples = SLAMS.map(([c, kind]) => ({ c, kind, v: sprite(kind === 'big' ? T.ringG : kind === 'swallowed' ? T.ringG : T.ringW), g: ringMesh(kind === 'big' ? T.ringG : T.ringW), g2: kind === 'big' ? ringMesh(T.ringG) : null, glyph: sprite(kind === 'big' || kind === 'swallowed' ? T.glyphG : T.glyphW) }));
  const glints = [0, 1, 2, 3, 4].map(() => sprite(T.star, true));
  for (const g of glints.slice(0, 2)) g.material.depthTest = false;   // the far Spark glints read over the gates
  const puffs = Array.from({ length: 24 }, () => sprite(T.puff));
  const burst = sprite(T.burst);
  const stars = [0, 1, 2].map(() => sprite(T.star, true));
  const warm = Array.from({ length: 16 }, () => sprite(T.star, true));
  const fumes = Array.from({ length: 6 }, () => sprite(T.steam));
  // v5: THE HIT — a pillar of gold light up out of the button on the boom, a ring of the potato's steam bursting
  // out round it, and a gold burst where the ring strikes Muse's belly
  const pillar = [sprite(T.glowG, true), sprite(T.glowG, true), sprite(T.glowS, true)];
  const pillarRays = sprite(T.rays, true);
  const steamRing = Array.from({ length: 14 }, () => sprite(T.steam));
  const strike = [sprite(T.glowG, true), sprite(T.rays, true), sprite(T.glowS, true)];
  for (const m of [...pillar, pillarRays, ...strike]) m.renderOrder = 10;
  const drainRing = ringMesh(T.ringO);
  const drainMotes = Array.from({ length: 24 }, () => sprite(T.glowO, true));
  const charge = sprite(T.glowG, true);
  const swirl = Array.from({ length: 20 }, () => sprite(T.glowG, true));      // the potato's steam topping up her bots
  const relit = Array.from({ length: 28 }, () => sprite(T.star, true));       // the 28 lights coming back, one by one
  const rays = sprite(T.rays), halo = sprite(T.glowS, true);                 // the fake sun (and the second one)
  const rays2 = sprite(T.rays), halo2 = sprite(T.glowS, true);
  const disc = sprite(T.disc);
  for (const m of [rays, halo, rays2, halo2, disc]) m.material.depthWrite = false;
  rays.renderOrder = rays2.renderOrder = -5; halo.renderOrder = halo2.renderOrder = -4; disc.renderOrder = -3;
  const ov = overlay();
  const ALT = LAY.altar.pos;
  const V = new THREE.Vector3();
  // the button's world position at a slam (Tibo's pose at that time; the box sits at chest height)
  const slamAt = (c) => { const p = tibo(c).pose; const y = p.yaw; return [p.pos[0] + Math.sin(y) * 0.2, p.pos[1] + 0.62 + (p.bob ?? 0), p.pos[2] + Math.cos(y) * 0.2]; };
  const SL = ripples.map((r) => slamAt(r.c));

  function ripple(R, t, at, maxR, gold, ageFn) {
    const age = ageFn ? ageFn(t) : t - R.c;
    const life = gold ? 3.4 : 1.6;
    const on = age > 0 && age < life;
    R.v.visible = R.g.visible = R.glyph.visible = on;
    if (R.g2) R.g2.visible = on && age > 0.25;
    if (!on) return;
    const r = maxR * (1 - Math.exp(-age * (gold ? 1.5 : 3.2)));
    const a = 1 - smooth(gold ? 1.8 : 0.7, life, age);
    R.v.position.set(at[0], at[1], at[2]);
    R.v.scale.setScalar(Math.min(r * 0.5, gold ? 7 : 0.9) * 2.2);
    R.v.material.opacity = a * (1 - smooth(0.25, 0.7, age));
    R.v.material.rotation = -age * 2.5;
    R.g.position.set(at[0], (gold ? ALT[1] : at[1] - 0.6) + 0.06, at[2]);
    R.g.rotation.set(-Math.PI / 2, 0, age * 1.5);
    R.g.scale.setScalar(r * 2.2);
    R.g.material.opacity = a;
    if (R.g2) { R.g2.position.copy(R.g.position); R.g2.position.y += 1.5; R.g2.rotation.set(-Math.PI / 2, 0, -age); R.g2.scale.setScalar(r * 1.5); R.g2.material.opacity = a * 0.7; }
    const gp = pulse(age, 0, 0.08, 0.7);
    R.glyph.position.set(at[0], at[1] + 0.3, at[2]);
    R.glyph.scale.setScalar(0.22 + 0.32 * Math.sqrt(clamp(age / 0.3)));
    R.glyph.material.opacity = gp;
    R.glyph.material.rotation = -age * 4;
  }
  function puffAt(q, t, c, p, dir, s, size = 1) {
    const age = t - c;
    q.visible = age > 0 && age < 0.9;
    if (!q.visible) return;
    q.position.set(p[0] + dir * 0.25 * (0.3 + age) * size, p[1] + 0.12 + 0.25 * age, p[2] - 0.2 - 0.3 * age);
    q.scale.setScalar((0.25 + 0.45 * Math.sqrt(age)) * size);
    q.material.opacity = 1 - smooth(0.4, 0.9, age);
    q.material.rotation = age * 3 * dir + s;
  }
  // project a world point to overlay pixels (1920×1080) with the film camera
  function toScreen(p, cam) {
    const fwd = new THREE.Vector3(...cam.t).sub(new THREE.Vector3(...cam.p)).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);
    const d = new THREE.Vector3(...p).sub(new THREE.Vector3(...cam.p));
    const z = d.dot(fwd), f = 540 / Math.tan((cam.fov * Math.PI) / 360);
    return [960 + (d.dot(right) / z) * f, 540 - (d.dot(up) / z) * f, f / z];
  }

  return {
    card: ov,
    update(t, w) {
      const fx = {};
      const st = {};
      // ---- name cards ----
      const lc = pulse(t, CUE.nameLauren, CUE.nameLauren + 0.45, CUE.nameLauren + 3.0);
      const tc = pulse(t, CUE.nameTibo, CUE.nameTibo + 0.45, CUE.nameTibo + 3.0);
      if (lc > 0) st.name = ['lauren', +clamp((t - CUE.nameLauren) / 0.45).toFixed(3), +clamp((CUE.nameLauren + 3.3 - t) / 0.35).toFixed(3)];
      else if (tc > 0) st.name = ['tibo', +clamp((t - CUE.nameTibo) / 0.45).toFixed(3), +clamp((CUE.nameTibo + 3.3 - t) / 0.35).toFixed(3)];
      // ---- the boss scroll: unroll .6, write .8, hold 1.5, roll out .4 ----
      const bc = CUE.card;
      if (t > bc && t < bc + 3.4) {
        const un = smooth(0, 1, clamp((t - bc) / 0.6)) * (1 - smooth(0, 1, clamp((t - bc - 2.9) / 0.4)));
        st.boss = [+un.toFixed(3), +clamp((t - bc - 0.6) / 0.8).toFixed(3), 1];
      }
      // ---- the brush freeze: the scroll border, and the sunrise circle round Clawd ----
      const bd = sm(t, CUE.freezeFrom + 0.05, CUE.freezeFrom + 0.35) * (1 - sm(t, CUE.slamBig, CUE.slamBig + 0.06));
      if (bd > 0) st.border = +bd.toFixed(3);
      if (t > CUE.circle && t < CUE.ringFly && w.clawdCenter) {
        const s = toScreen(w.clawdCenter, w.camAt);
        const prog = clamp((t - CUE.circle) / 0.8);
        const gold = sm(t, CUE.slamBig - 0.02, CUE.slamBig + 0.05);
        const grow = 1 + 0.6 * sm(t, CUE.slamBig, CUE.slamBig + 1.4);
        const alpha = 1 - sm(t, CUE.slamBig + 0.15, CUE.ringFly);
        st.circle = [Math.round(s[0]), Math.round(s[1]), Math.round((w.clawdRadius ?? 14) * s[2] * grow), +prog.toFixed(3), +gold.toFixed(2), +alpha.toFixed(3)];
      }
      // ---- the reset press: focus lines + a brushed ↻ on screen, centred on the button ----
      if (w.press && w.button) {
        const sp = toScreen(w.button.getWorldPosition(V).toArray(), w.camAt);
        if (sp[2] > 0) st.press = [Math.round(sp[0]), Math.round(sp[1]), +w.press.age.toFixed(3), w.press.kind];
      }
      // ---- her jab, quoted, while she chews ----
      const qc = pulse(t, CUE.chew, CUE.chew + 0.4, CUE.stepOver + 0.7);
      if (qc > 0) st.quote = [+clamp((t - CUE.chew) / 0.4).toFixed(3), +clamp((CUE.stepOver + 1.0 - t) / 0.3).toFixed(3)];
      // v5: the FREE GIFT badge over OpenClaw as it lands out of the parcel (until it bolts)
      const gk = pulse(t, CUE.molPop + 0.3, CUE.molPop + 0.42, CUE.molHide - 0.2);
      if (gk > 0.001 && w.molty) {
        const sp = toScreen(w.molty, w.camAt);
        if (sp[2] > 0) {
          const a = t - CUE.molPop - 0.3;
          const pop = a < 0.12 ? lerp(0.3, 1.18, a / 0.12) : a < 0.22 ? lerp(1.18, 1, (a - 0.12) / 0.1) : 1;
          const sc = +(clamp(sp[2] * 0.0006, 0.78, 1.2) * pop).toFixed(3);
          const bx = sp[0] + 60;
          st.gift = [Math.round(Math.min(1700, Math.max(220, bx))), Math.round(Math.max(90, sp[1] - 170 * sc)), sc, +Math.min(1, gk * 1.5).toFixed(2), +(-0.08 + 0.05 * Math.sin(a * 9) * Math.exp(-a * 2)).toFixed(3)];
        }
      }
      // v5: ドーン! as the ring strikes its belly
      const dn = t - CUE.ringLock;
      if (dn > -0.01 && dn < 1.2 && w.museBelly) {
        const sp = toScreen(w.museBelly, w.camAt);
        const pop = dn < 0.07 ? lerp(1.9, 0.9, dn / 0.07) : dn < 0.16 ? lerp(0.9, 1.05, (dn - 0.07) / 0.09) : 1.05 + 0.04 * (dn - 0.16);
        const a = smooth(-0.01, 0.02, dn) * (1 - smooth(0.85, 1.2, dn));
        st.doon = [Math.round(clamp(sp[0] - 420, 480, 1500)), Math.round(clamp(sp[1] - 300, 220, 700)), +(pop * 1.15).toFixed(3), +a.toFixed(2), -0.12];
      }
      if (st.name || st.boss || st.border || st.circle || st.press || st.quote || st.gift || st.doon) { ov.draw(st); fx.card = ov.tex; fx.cardA = 1; }
      // ---- the impact: 2 white frames, 2 gold-silhouette frames ----
      const sb = CUE.slamBig;
      if (t >= sb && t < sb + 2 / 30) fx.flashW = 1;
      if (t >= sb + 2 / 30 && t < sb + 4 / 30) fx.mono = 1;
      // ---- reset ripples ----
      ripples.forEach((R, i) => {
        const at = SL[i];
        if (R.kind === 'reset') ripple(R, t, at, i === 0 ? 9 : 14, false);
        else if (R.kind === 'spam') ripple(R, t, at, 3.2, false);
        else if (R.kind === 'big') ripple(R, t, at, 70, true, (tt) => (tt < R.c ? -1 : wt(tt) - wt(R.c)) * 1.0);
        else if (R.kind === 'swallowed') {
          // a gold ring that goes out … and gets sucked back up into Clawd
          const age = t - R.c, on = age > 0 && age < 1.2;
          R.v.visible = R.glyph.visible = on; R.g.visible = false;
          if (!on) return;
          const out = 1 - Math.exp(-age * 5), back = sm(t, CUE.swallow, CUE.swallow + 0.6);
          const tgt = w.clawdCenter ?? [-6, 44, 128];
          const p = lerp3(at, tgt, back * back);
          R.v.position.set(...p); R.v.scale.setScalar(lerp(2.6 * out, 0.4, back)); R.v.material.opacity = 1 - back * 0.6; R.v.material.rotation = age * 3;
          R.v.material.color.setRGB(1, lerp(1, 0.45, back), lerp(1, 0.25, back));
          R.glyph.position.set(at[0], at[1] + 0.3, at[2]); R.glyph.scale.setScalar(0.3); R.glyph.material.opacity = pulse(age, 0, 0.08, 0.5);
        } else if (R.kind === 'empty') {
          R.v.visible = R.g.visible = R.glyph.visible = false;
        }
      });
      fx.flashW = Math.max(fx.flashW ?? 0, 0.18 * pulse(t, CUE.reset1 - 0.02, CUE.reset1 + 0.02, CUE.reset1 + 0.2));
      fx.bloom = 0.25 + 0.6 * pulse(t, sb, sb + 0.3, CUE.splash) + 0.35 * pulse(t, CUE.bloom, CUE.bloom + 0.5, CUE.bloom + 3.5) + 0.3 * pulse(t, CUE.relight, CUE.relight + 0.4, sb);
      // ---- glints: the far Spark, the Spark again at the look-up, the feature, the catch, the new light ----
      const gl = [[CUE.sparkGlint, () => [ALT[0], ALT[1] + 1.2, ALT[2]], 2.4], [CUE.glint, () => [ALT[0], ALT[1] + 1.2, ALT[2]], 2.8], [CUE.catch, () => [ALT[0], ALT[1] + 0.95, ALT[2] - 0.05], 0.6], [CUE.lightOn, () => (w.button ? w.button.getWorldPosition(V).toArray() : [0, 0, 0]), 0.14], [CUE.place + 0.6, () => (w.button ? w.button.getWorldPosition(V).toArray() : [0, 0, 0]), 0.2]];
      gl.forEach(([c, at, s], i) => {
        const g = glints[i];
        const k = pulse(t, c - 0.1, c + 0.05, c + 0.6);
        g.visible = k > 0.01;
        if (!g.visible) return;
        g.position.set(...at());
        g.scale.setScalar(s * (0.6 + 0.8 * k));
        g.material.rotation = t * 2;
        g.material.opacity = k;
      });
      // ---- dust puffs ----
      const bx = LAY.box ?? [0.95, 0, 3.2];
      const events = [[CUE.go, w.Lr.pose.pos, 0], [CUE.go, w.Tr.pose.pos, 1], [CUE.boxDown, w.boxPos ?? bx, 2], [CUE.skid, w.Tr.pose.pos, 3], [CUE.scoop, w.Tr.pose.pos, 4], [CUE.summit + 0.2, w.Lr.pose.pos, 5], [CUE.tear + 0.45, w.Lr.pose.pos, 6], [CUE.tear + 0.45, w.Tr.pose.pos, 7]];
      let pi = 0;
      for (const [c, p, s] of events) for (let k = 0; k < 2; k++) { const q = puffs[pi++]; if (q) puffAt(q, t, c, p, k ? 1 : -1, s, s >= 9 ? 6 : s === 8 ? 0.5 : 1); }
      // the tussle: a churning dust cloud over the altar
      const tus = sm(t, CUE.lunge + 0.3, CUE.lunge + 0.6);
      for (let k = 0; k < 2; k++) {
        const q = puffs[22 + k];
        q.visible = tus > 0;
        if (!q.visible) continue;
        q.position.set(Math.sin(t * 7 + k * 3) * 0.15, ALT[1] + 0.75 + 0.1 * Math.sin(t * 9 + k), ALT[2] - 0.25 + 0.1 * k);
        q.scale.setScalar(0.65 + 0.1 * Math.sin(t * 11 + k));
        q.material.opacity = tus;
        q.material.rotation = t * (k ? 4 : -5);
      }
      // ---- the bonk: starburst, then circling stars ----
      burst.visible = false;
      stars.forEach((s) => { s.visible = false; });
      // ---- fuming steam above her head (on the cliff, then the stomp on the ledge) ----
      const fu = pulse(t, CUE.gasp + 0.3, CUE.laurenRun + 0.1, CUE.stairsL + 0.5);
      fumes.forEach((s, i) => {
        const ph = ((t * 1.6 + i / fumes.length) % 1);
        s.visible = fu > 0.01;
        if (!s.visible) return;
        const h = w.Ln.boneWorld('head', V);
        const side = i % 2 ? 1 : -1;
        s.position.set(h.x + side * (0.12 + 0.12 * ph), h.y + 0.25 + 0.35 * ph, h.z);
        s.scale.setScalar(0.08 + 0.12 * ph);
        s.material.opacity = fu * Math.sin(Math.PI * ph);
        s.material.rotation = ph * 3 * side;
      });
      // ---- the potato's warmth flowing into the button (and the ring relighting) ----
      const wm = pulse(t, CUE.warmth - 0.3, CUE.warmth + 0.3, CUE.charge + 0.5);
      warm.forEach((s, i) => {
        s.visible = wm > 0.01;
        if (!s.visible) return;
        const u = ((t * 0.8 + i / warm.length) % 1);
        const a = w.potato ? w.potato.getWorldPosition(new THREE.Vector3()) : w.Ln.boneWorld('handL', new THREE.Vector3());
        const b = w.Tb.boneWorld('head', new THREE.Vector3());
        const p = a.clone().lerp(b, u * 0.6);
        p.y += Math.sin(u * Math.PI) * 0.2 + 0.03 * Math.sin(i * 9 + t * 5);
        p.x += 0.08 * Math.sin(i * 2.3 + t * 3);
        s.position.copy(p);
        s.scale.setScalar(0.05 + 0.05 * Math.sin(i + t * 7) ** 2);
        s.material.color.setRGB(1, 0.8, 0.35);
        s.material.opacity = wm * Math.sin(u * Math.PI);
      });
      // ---- the drain: an orange ring rolls out from Clawd; motes stream from the crews into it ----
      const dage = t - CUE.drain;
      drainRing.visible = dage > 0 && dage < 2.2;
      if (drainRing.visible) {
        const r = 30 * (1 - Math.exp(-dage * 1.6));
        const c0 = w.clawdCenter ?? [-6, 44, 128];
        drainRing.position.set(c0[0] * 0.3, ALT[1] + 0.08, ALT[2] + 4);
        drainRing.rotation.set(-Math.PI / 2, 0, dage * 1.2);
        drainRing.scale.setScalar(r * 2.2);
        drainRing.material.opacity = 1 - smooth(1.0, 2.2, dage);
      }
      drainMotes.forEach((s, i) => {
        const c0 = CUE.drain + 0.1 + (i % 8) * 0.12 + Math.floor(i / 8) * 0.35, u = (t - c0) / 1.3;
        s.visible = u > 0 && u < 1;
        if (!s.visible) return;
        const from = [(i % 2 ? 1 : -1) * (0.9 + 0.25 * (i % 5)), ALT[1] + 0.3, ALT[2] - 0.6 - 0.15 * (i % 3)];
        const to = w.sparkPos ?? w.clawdCenter ?? [-6, 44, 128];
        const p = lerp3(from, to, u * u);
        p[0] += 0.6 * Math.sin(u * 7 + i) * (1 - u);
        s.position.set(...p);
        s.scale.setScalar(0.12 + 0.25 * u);
        s.material.opacity = Math.sin(Math.PI * u) * 0.9;
      });
      // ---- the charge: gold light swelling between them on the altar ----
      const cg = sm(t, CUE.charge, CUE.slamBig) * (1 - sm(t, CUE.slamBig + 0.1, CUE.boom + 0.6));
      charge.visible = cg > 0.01;
      if (charge.visible) { const p = w.button ? w.button.getWorldPosition(V) : new THREE.Vector3(ALT[0], ALT[1] + 0.9, ALT[2]); charge.position.copy(p); charge.position.y += 0.1; charge.scale.setScalar(0.4 + 2.2 * cg + 0.15 * Math.sin(t * 13)); charge.material.opacity = cg; }
      // ---- her compute: golden steam swirling from the potato over her bots as she chews ----
      const sw = pulse(t, CUE.chomp + 0.1, CUE.chomp + 0.4, CUE.stepOver + 0.1);
      swirl.forEach((s, i) => {
        s.visible = sw > 0.01 && w.potato && w.crews;
        if (!s.visible) return;
        const u = ((t - CUE.chomp) * 0.7 + i / swirl.length) % 1;
        const from = w.potato.getWorldPosition(new THREE.Vector3());
        const to = w.crews.botState(i % 8, t).pos;
        const p = from.clone().lerp(new THREE.Vector3(to[0], to[1] + 0.2, to[2]), u * u);
        const a = u * 9 + i;
        p.x += 0.18 * Math.cos(a) * (1 - u); p.z += 0.18 * Math.sin(a) * (1 - u); p.y += 0.25 * Math.sin(Math.PI * u);
        s.position.copy(p);
        s.scale.setScalar(0.07 + 0.06 * Math.sin(i + t * 6) ** 2);
        s.material.color.setRGB(1, 0.82, 0.45);
        s.material.opacity = sw * Math.sin(Math.PI * u);
      });
      // ---- v5: THE HIT ----
      {
        const ab = t - CUE.boom, bOn = ab > 0 && ab < 1.6 && w.button;
        const bp = bOn ? w.button.getWorldPosition(new THREE.Vector3()) : null;
        pillar.forEach((m, i) => {
          m.visible = !!bOn;
          if (!m.visible) return;
          const k = smooth(0, 0.05, ab) * (1 - smooth(0.25 + 0.15 * i, 1.4, ab));
          const H = 34 * (0.35 + 0.65 * smooth(0, 0.18, ab)), Wd = [2.6, 1.3, 0.55][i] * (1 + 0.6 * smooth(0, 1.2, ab));
          m.position.set(bp.x, bp.y + H * 0.48, bp.z);
          m.scale.set(Wd, H, 1);
          m.material.opacity = k * [0.55, 0.75, 0.9][i];
          if (i === 2) m.material.color.setRGB(1, 0.96, 0.85); else m.material.color.setRGB(1, [0.78, 0.86][i], [0.42, 0.55][i]);
        });
        pillarRays.visible = !!bOn && ab < 0.9;
        if (pillarRays.visible) {
          pillarRays.position.set(bp.x, bp.y + 0.3, bp.z);
          pillarRays.scale.setScalar(1.6 + 4.2 * (1 - Math.exp(-ab * 5)));
          pillarRays.material.rotation = ab * 0.8;
          pillarRays.material.opacity = 0.6 * smooth(0, 0.04, ab) * (1 - smooth(0.15, 0.7, ab));
        }
        // the potato's steam: a ring of puffs blasting out along the ground from the button
        steamRing.forEach((m, i) => {
          const a2 = ab - 0.02 * (i % 3);
          m.visible = !!bOn && a2 > 0 && a2 < 1.4;
          if (!m.visible) return;
          const an = (i / steamRing.length) * TAU + 0.3, go = 1 - Math.exp(-a2 * 3.2);
          const r = 0.4 + 4.2 * go;
          m.position.set(bp.x + Math.cos(an) * r, bp.y - 0.35 + 0.5 * go + 0.15 * Math.sin(i * 1.7), bp.z + Math.sin(an) * r * 0.8);
          m.scale.setScalar(0.5 + 1.6 * go);
          m.material.opacity = (1 - smooth(0.5, 1.4, a2)) * smooth(0, 0.05, a2) * 0.9;
          m.material.rotation = an + a2 * (i % 2 ? 1.5 : -1.5);
        });
        // the strike on its belly as the ring locks
        const al = t - CUE.ringLock, sOn = al > -0.02 && al < 1.1 && w.museBelly;
        strike.forEach((m, i) => {
          m.visible = !!sOn;
          if (!m.visible) return;
          const k = smooth(-0.02, 0.03, al) * (1 - smooth(0.12 + 0.15 * i, 1.0, al));
          m.position.set(...w.museBelly);
          const sc = [10, 17, 4][i] * (0.6 + 0.4 * (1 - Math.exp(-Math.max(0, al) * 7))) * (i === 1 ? 1 + 0.5 * al : 1);
          m.scale.setScalar(sc);
          m.material.rotation = i === 1 ? 0.4 + al * 0.6 : 0;
          m.material.opacity = k * [0.5, 0.6, 0.7][i] * (1 - smooth(0.05, 0.5, al) * (i === 2 ? 0.6 : 0));
        });
      }
      // ---- the fake sun(s): Ōkami flame rays and a hot halo behind each rising "sun" (its butt cheeks) ----
      const fs = w.fakeSun;
      const sunAt = (R, H, p, k, ph) => {
        R.visible = H.visible = !!(p && k > 0.005);
        if (!R.visible) return;
        const cp = w.camAt.p, d = new THREE.Vector3(p[0] - cp[0], p[1] - cp[1], p[2] - cp[2]).normalize();
        R.position.set(p[0] + d.x * fs.r * 1.3, p[1] + d.y * fs.r * 1.3, p[2] + d.z * fs.r * 1.3);
        R.scale.setScalar(fs.r * 3.6 * (1 + 0.03 * Math.sin(t * 2 + ph)));
        R.material.rotation = t * 0.12 + ph;
        R.material.opacity = k * (fs.rays ?? 1);
        R.visible = R.material.opacity > 0.005;
        H.position.copy(R.position);
        H.scale.setScalar(fs.r * 6.5);
        H.material.opacity = k * 0.75;
      };
      sunAt(rays, halo, fs?.p, fs?.k ?? 0, 0);
      sunAt(rays2, halo2, fs?.p2, fs?.k2 ?? 0, 0.7);
      // the disc itself: a perfect white circle where the cheek will be (the plush waits under the clouds)
      disc.visible = !!(fs?.p && (fs.disc ?? 0) > 0.005);
      if (disc.visible) { disc.position.set(...fs.p); disc.scale.setScalar(fs.r * 2.08); disc.material.opacity = fs.disc; }
      // ---- the 28 lights relighting round the dome (big enough to read in the close shot) ----
      const rl = t > CUE.relight - 0.1 && t < CUE.charge + 0.8 && w.button;
      const bp = rl ? w.button.getWorldPosition(new THREE.Vector3()) : null;
      relit.forEach((s, i) => {
        const ti = CUE.relight + (i / 28) * 1.4;
        s.visible = !!rl && t > ti;
        if (!s.visible) return;
        const a = Math.PI / 2 - (i / 28) * Math.PI * 2 + (w.button.rotation.y ?? 0);
        const pop = Math.exp(-(t - ti) * 6);
        s.position.set(bp.x + Math.cos(a) * 0.07, bp.y + 0.065, bp.z + Math.sin(a) * 0.07);
        s.scale.setScalar(0.022 + 0.05 * pop);
        s.material.color.setRGB(1, 0.85, 0.45);
        s.material.opacity = (0.75 + 0.25 * pop) * (1 - sm(t, CUE.charge + 0.3, CUE.charge + 0.8));
      });
      return fx;
    },
  };
}
