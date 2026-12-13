// The near band's decal atlas, painted with canvas: windows (sliding sashes with curtains, lace,
// blinds, rain shutters, frosted bathroom windows with grilles), doors, balcony railings, AC
// outdoor units, shop fronts, vending machines, signs, laundry. Two sheets share one layout:
// DAY (diffuse) and NIGHT (emissive: lit curtains, glowing machines and signs, lamps).
import * as THREE from 'three';
import { rng } from '../kit.js';

export const COLS = 8, ROWS = 4, TS = 256;
export const TILE = {
  slide0: 0, slide1: 1, slide2: 2, slide3: 3, shutter: 4, frost: 5, tall0: 6, tall1: 7,
  door: 8, steel: 9, shopShut: 10, shopLit: 11, vendR: 12, vendB: 13, railGlass: 14, railBars: 15,
  ac: 16, signTabako: 17, signClean: 18, signCafe: 19, apt: 20, stair: 21, laundry: 22, louver: 23,
  futon: 24, lamp: 25, ledHead: 26, mirror: 27, stop: 28, bins: 29, apt2: 30, blank: 31,
};
// uv rect for a tile (CanvasTexture flips Y: canvas row 0 is the top → v near 1)
export function tileUV(i) {
  const c = i % COLS, r = Math.floor(i / COLS), e = 3 / (COLS * TS);
  return [c / COLS + e, 1 - (r + 1) / ROWS + e * 2, (c + 1) / COLS - e, 1 - r / ROWS - e * 2];
}

const FONT = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", sans-serif';

function paint(night) {
  const c = document.createElement('canvas');
  c.width = COLS * TS; c.height = ROWS * TS;
  const g = c.getContext('2d');
  g.fillStyle = night ? '#000' : '#8a8f96';
  g.fillRect(0, 0, c.width, c.height);
  const R = rng(17);
  const at = (i, fn) => { g.save(); g.translate((i % COLS) * TS, Math.floor(i / COLS) * TS); g.beginPath(); g.rect(0, 0, TS, TS); g.clip(); fn(TS); g.restore(); };
  const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const grad = (x, y, w, h, stops, horiz = false) => {
    const gr = horiz ? g.createLinearGradient(x, y, x + w, y) : g.createLinearGradient(x, y, x, y + h);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(x, y, w, h);
  };
  // glass by day: a sky reflection (light above, darker below) with soft diagonal sheen
  const glassDay = (x, y, w, h, tint = null, tintA = 0.45) => {
    grad(x, y, w, h, [[0, '#c9d8ea'], [0.45, '#93a8c2'], [1, '#5f7088']]);
    if (tint) { g.globalAlpha = tintA; rect(x, y, w, h, tint); g.globalAlpha = 1; }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.globalAlpha = 0.35; g.fillStyle = '#eef5ff';
    g.beginPath(); g.moveTo(x + w * 0.15, y); g.lineTo(x + w * 0.42, y); g.lineTo(x + w * 0.1, y + h); g.lineTo(x - w * 0.17, y + h); g.fill();
    g.globalAlpha = 0.2; g.beginPath(); g.moveTo(x + w * 0.6, y); g.lineTo(x + w * 0.68, y); g.lineTo(x + w * 0.4, y + h); g.lineTo(x + w * 0.32, y + h); g.fill();
    g.restore(); g.globalAlpha = 1;
  };
  const curtainFolds = (x, y, w, h, col, dark, n = 6) => {
    rect(x, y, w, h, col);
    g.globalAlpha = 0.25; g.fillStyle = dark;
    for (let k = 0; k < n; k++) g.fillRect(x + (k + 0.3) * (w / n), y, w / n * 0.35, h);
    g.globalAlpha = 1;
  };
  const frame = (x, y, w, h, t, col) => {
    rect(x, y, w, t, col); rect(x, y + h - t, w, t, col); rect(x, y, t, h, col); rect(x + w - t, y, t, h, col);
  };
  const SIL = '#c7cbcf', BRZ = '#5e5249';

  // ---- sliding windows (引き違い窓) ----
  const curtains = [['#efe4cf', '#b9a98c'], ['#bcd3e2', '#7d9bb2'], ['#f1d6cf', '#c49a90'], ['#dfe6d0', '#9fae8b']];
  for (let v = 0; v < 4; v++) at(v, (S) => {
    const fc = v % 2 ? BRZ : SIL, t = S * 0.055;
    const [cc, cd] = curtains[v];
    if (!night) {
      rect(0, 0, S, S, fc);
      for (const k of [0, 1]) {
        const x = t + k * (S / 2 - t * 0.5), w = S / 2 - t * 1.5, y = t, h = S - 2 * t;
        glassDay(x, y, w, h);
        // curtains behind the glass, drawn soft through the reflection
        g.globalAlpha = 0.55;
        if (v === 3) { for (let j = 0; j < 14; j++) rect(x, y + j * (h / 14), w, h / 28, '#e9ecef'); }
        else if (v === 1) { curtainFolds(x + (k ? w * 0.55 : 0), y, w * 0.45, h, cc, cd, 3); }
        else curtainFolds(x, y, w, h, cc, cd, 4);
        g.globalAlpha = 1;
      }
      rect(S / 2 - t * 0.6, 0, t * 1.2, S, fc);
      rect(0, S - t * 1.4, S, t * 1.4, '#9a9ea3');
    } else {
      for (const k of [0, 1]) {
        const x = t + k * (S / 2 - t * 0.5), w = S / 2 - t * 1.5, y = t, h = S - 2 * t;
        grad(x, y, w, h, [[0, '#ffd9a0'], [1, '#ffb466']]);
        if (v === 1) { rect(x + (k ? 0 : w * 0.45), y, w * 0.55, h, '#fff0cc'); }
        g.globalAlpha = 0.3; g.fillStyle = '#b06a2a';
        for (let j = 0; j < 4; j++) g.fillRect(x + (j + 0.3) * (w / 4), y, w / 16, h);
        g.globalAlpha = 1;
        if (v === 3) { g.fillStyle = 'rgba(120,70,30,0.5)'; for (let j = 0; j < 14; j++) g.fillRect(x, y + j * (h / 14), w, h / 40); }
      }
    }
  });
  // rain shutters (雨戸) closed
  at(TILE.shutter, (S) => {
    if (night) return;
    rect(0, 0, S, S, '#a9a69c');
    for (let j = 0; j < 16; j++) { rect(S * 0.04, S * 0.04 + j * S * 0.058, S * 0.92, S * 0.03, '#c8c4b8'); rect(S * 0.04, S * 0.07 + j * S * 0.058, S * 0.92, S * 0.008, '#7d7a72'); }
    frame(0, 0, S, S, S * 0.04, '#8a877e');
  });
  // frosted bathroom window with a grille (面格子)
  at(TILE.frost, (S) => {
    if (!night) { rect(0, 0, S, S, SIL); grad(S * 0.07, S * 0.07, S * 0.86, S * 0.86, [[0, '#e6eaee'], [1, '#c2c9d0']]); }
    else { grad(S * 0.07, S * 0.07, S * 0.86, S * 0.86, [[0, '#fff3d6'], [1, '#ffe2a8']]); }
    for (let k = 0; k < 7; k++) rect(S * (0.1 + k * 0.13), 0, S * 0.035, S, night ? '#000' : '#d8dbde');
    if (!night) { rect(0, S * 0.06, S, S * 0.03, '#d8dbde'); rect(0, S * 0.9, S, S * 0.03, '#d8dbde'); }
  });
  // tall sweep windows (掃き出し窓) — balcony / garden doors
  for (const v of [0, 1]) at(TILE.tall0 + v, (S) => {
    const t = S * 0.05;
    const [cc, cd] = v ? ['#f3efe6', '#cfc6b4'] : ['#d9c6a4', '#a08a68'];
    if (!night) {
      rect(0, 0, S, S, v ? BRZ : SIL);
      for (const k of [0, 1]) {
        const x = t + k * (S / 2 - t * 0.5), w = S / 2 - t * 1.5;
        glassDay(x, t, w, S - 2 * t);
        g.globalAlpha = 0.6; curtainFolds(x + (v && k ? w * 0.5 : 0), t, v && k ? w * 0.5 : w, S - 2 * t, cc, cd, 3); g.globalAlpha = 1;
      }
      rect(S / 2 - t * 0.6, 0, t * 1.2, S, v ? BRZ : SIL);
    } else {
      for (const k of [0, 1]) {
        const x = t + k * (S / 2 - t * 0.5), w = S / 2 - t * 1.5;
        grad(x, t, w, S - 2 * t, [[0, '#ffe2b0'], [1, '#ffb870']]);
        g.fillStyle = 'rgba(150,90,40,0.35)'; for (let j = 0; j < 3; j++) g.fillRect(x + (j + 0.3) * (w / 3), t, w / 12, S);
      }
    }
  });
  // front door (玄関) with a frosted slit
  at(TILE.door, (S) => {
    if (!night) {
      rect(0, 0, S, S, '#6a5446');
      grad(S * 0.08, S * 0.06, S * 0.84, S * 0.94, [[0, '#8e6c52'], [1, '#6f523e']], true);
      for (let k = 0; k < 9; k++) rect(S * 0.08, S * (0.06 + k * 0.1), S * 0.84, S * 0.006, 'rgba(60,40,30,0.4)');
      rect(S * 0.22, S * 0.12, S * 0.1, S * 0.7, '#dfe4e8');
      rect(S * 0.72, S * 0.48, S * 0.04, S * 0.16, '#d6d0c4');
    } else rect(S * 0.22, S * 0.12, S * 0.1, S * 0.7, '#a07848');
  });
  // apartment steel door
  at(TILE.steel, (S) => {
    if (night) return;
    rect(0, 0, S, S, '#8f8b84');
    rect(S * 0.06, S * 0.04, S * 0.88, S * 0.96, '#d4cdbd');
    rect(S * 0.7, S * 0.5, S * 0.14, S * 0.035, '#9a968e');
    rect(S * 0.4, S * 0.2, S * 0.2, S * 0.06, '#f4f1ea');
    g.fillStyle = '#5a5650'; g.beginPath(); g.arc(S * 0.5, S * 0.32, S * 0.012, 0, 7); g.fill();
  });
  const sign = (x, y, w, h, bg, fg, text, vertical, size) => {
    rect(x, y, w, h, bg);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${size}px ${FONT}`;
    if (vertical) { const ch = [...text]; ch.forEach((c2, k) => g.fillText(c2, x + w / 2, y + h * ((k + 0.5) / ch.length))); }
    else g.fillText(text, x + w / 2, y + h / 2 + size * 0.04);
  };
  // shop with the shutter down, and a lit shop
  at(TILE.shopShut, (S) => {
    if (!night) {
      rect(0, 0, S, S, '#bfc2c4');
      for (let j = 0; j < 30; j++) rect(0, S * 0.24 + j * S * 0.026, S, S * 0.008, '#8f9396');
      sign(0, 0, S, S * 0.22, '#2d5d8a', '#ffffff', '米・酒', false, S * 0.15);
    } else sign(0, 0, S, S * 0.22, '#3a72aa', '#ffffff', '米・酒', false, S * 0.15);
  });
  at(TILE.shopLit, (S) => {
    const day = !night;
    sign(0, 0, S, S * 0.22, day ? '#f4efe4' : '#fff6e0', '#b5332e', '喫茶', false, S * 0.15);
    if (day) { rect(0, S * 0.22, S, S * 0.78, '#4a5058'); glassDay(S * 0.04, S * 0.25, S * 0.92, S * 0.72, '#f0c890', 0.35); }
    else grad(0, S * 0.22, S, S * 0.78, [[0, '#fff1cc'], [1, '#ffc27a']]);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 6; j++) { g.fillStyle = ['#d8584a', '#e9c552', '#6aa86b', '#5b86c9'][(k + j) % 4]; g.globalAlpha = day ? 0.45 : 0.6; g.fillRect(S * (0.08 + j * 0.145), S * (0.36 + k * 0.18), S * 0.1, S * 0.07); }
    g.globalAlpha = 1;
    rect(S * 0.48, S * 0.22, S * 0.04, S * 0.78, day ? '#9a9ea2' : '#3a2a1a');
  });
  // vending machines (自販機): rows of drinks behind a lit panel
  for (const v of [0, 1]) at(TILE.vendR + v, (S) => {
    const body = v ? '#2f6db5' : '#d63a35';
    const R2 = rng(3 + v);
    if (!night) rect(0, 0, S, S, body);
    const panel = night ? '#e8f4ff' : '#f2f6fa';
    rect(S * 0.08, S * 0.06, S * 0.84, S * 0.5, panel);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 7; j++) {
      g.fillStyle = ['#e04a3c', '#f2c94c', '#3d9a5b', '#2f74c0', '#8a4a2a', '#f08a3c', '#ffffff'][Math.floor(R2() * 7)];
      g.fillRect(S * (0.12 + j * 0.112), S * (0.1 + k * 0.155), S * 0.07, S * 0.11);
      if (!night) { g.fillStyle = '#c7ced6'; g.fillRect(S * 0.1, S * (0.215 + k * 0.155), S * 0.8, S * 0.02); }
    }
    if (!night) {
      rect(S * 0.1, S * 0.6, S * 0.8, S * 0.06, '#1f2a36');
      for (let j = 0; j < 7; j++) rect(S * (0.13 + j * 0.112), S * 0.62, S * 0.05, S * 0.02, '#7fe08a');
      rect(S * 0.6, S * 0.7, S * 0.22, S * 0.12, '#2a2f36');
      rect(S * 0.15, S * 0.86, S * 0.7, S * 0.09, '#20262c');
      rect(0, 0, S, S * 0.03, '#ffffff');
    } else { rect(S * 0.1, S * 0.6, S * 0.8, S * 0.06, '#9cf0a8'); }
  });
  // balcony railings
  at(TILE.railGlass, (S) => {
    if (night) return;
    rect(0, 0, S, S, '#b8bcc0');
    grad(S * 0.03, S * 0.12, S * 0.94, S * 0.85, [[0, '#dbe3ea'], [1, '#aeb9c4']]);
    rect(0, 0, S, S * 0.1, '#cfd3d6'); rect(0, S * 0.1, S, S * 0.02, '#8d9296');
    for (const x of [0, 0.5, 0.985]) rect(S * x - S * 0.015, 0, S * 0.03, S, '#c4c8cb');
  });
  at(TILE.railBars, (S) => {
    if (night) return;
    grad(0, 0, S, S, [[0, '#4a4f5e'], [1, '#2e3240']]);
    for (let k = 0; k < 20; k++) rect(S * (0.02 + k * 0.05), 0, S * 0.016, S, '#c9cdd1');
    rect(0, 0, S, S * 0.09, '#d9dcdf'); rect(0, S * 0.94, S, S * 0.06, '#b9bdc1');
  });
  // AC outdoor unit (室外機)
  at(TILE.ac, (S) => {
    if (night) return;
    rect(0, 0, S, S, '#e6e3da');
    g.fillStyle = '#3e4246'; g.beginPath(); g.arc(S * 0.38, S * 0.5, S * 0.33, 0, 7); g.fill();
    g.strokeStyle = '#d0cdc4'; g.lineWidth = S * 0.012;
    for (let k = 1; k < 6; k++) { g.beginPath(); g.arc(S * 0.38, S * 0.5, S * 0.06 * k, 0, 7); g.stroke(); }
    for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(S * 0.38, S * 0.5); g.lineTo(S * 0.38 + Math.cos(k) * S * 0.33, S * 0.5 + Math.sin(k) * S * 0.33); g.stroke(); }
    for (let j = 0; j < 9; j++) rect(S * 0.76, S * (0.18 + j * 0.07), S * 0.18, S * 0.02, '#bdbab1');
  });
  // signs
  at(TILE.signTabako, (S) => sign(S * 0.3, 0, S * 0.4, S, night ? '#fff4f0' : '#f7f3ee', '#c8282c', 'たばこ', true, S * 0.26));
  at(TILE.signClean, (S) => sign(S * 0.3, 0, S * 0.4, S, night ? '#eaf6ff' : '#2f6fb3', night ? '#1d5aa0' : '#ffffff', 'クリーニング', true, S * 0.13));
  at(TILE.signCafe, (S) => { sign(0, S * 0.25, S, S * 0.5, night ? '#fff0d0' : '#4b3a2e', night ? '#7a3c18' : '#f6e7c8', 'ひまわり', false, S * 0.2); });
  // apartment windows (aluminium, blinds or curtains)
  for (const [ti, v] of [[TILE.apt, 0], [TILE.apt2, 1]]) at(ti, (S) => {
    const t = S * 0.05;
    if (!night) {
      rect(0, 0, S, S, SIL);
      glassDay(t, t, S - 2 * t, S - 2 * t);
      g.globalAlpha = 0.5;
      if (v) curtainFolds(t, t, S * 0.45, S - 2 * t, '#e9dcc6', '#b8a68a', 3);
      else for (let j = 0; j < 12; j++) rect(t, t + j * (S / 13), S - 2 * t, S / 30, '#eef0f2');
      g.globalAlpha = 1;
      rect(S / 2 - t * 0.5, 0, t, S, SIL);
    } else {
      grad(t, t, S - 2 * t, S - 2 * t, v ? [[0, '#ffe4b8'], [1, '#ffbf78']] : [[0, '#f4f6ff'], [1, '#dfe6ff']]);
      if (!v) { g.fillStyle = 'rgba(80,90,120,0.4)'; for (let j = 0; j < 12; j++) g.fillRect(t, t + j * (S / 13), S - 2 * t, S / 60); }
    }
  });
  // stairwell slit
  at(TILE.stair, (S) => {
    if (!night) { rect(0, 0, S, S, '#b3b6b8'); glassDay(S * 0.25, S * 0.03, S * 0.5, S * 0.94); g.strokeStyle = 'rgba(60,64,70,0.6)'; g.lineWidth = S * 0.05; g.beginPath(); g.moveTo(S * 0.25, S * 0.7); g.lineTo(S * 0.75, S * 0.35); g.stroke(); }
    else { grad(S * 0.25, S * 0.03, S * 0.5, S * 0.94, [[0, '#e8f0ff'], [1, '#c8d6ff']]); }
  });
  // laundry on a pole (with transparent-ish gaps painted as the shaded balcony behind)
  at(TILE.laundry, (S) => {
    if (night) return;
    grad(0, 0, S, S, [[0, '#5a5e6c'], [1, '#444855']]);
    rect(0, S * 0.08, S, S * 0.02, '#c8ccd0');
    const cl = ['#f4f4f0', '#9fc3e0', '#f2b8b8', '#f4f4f0', '#e8d48a', '#a8d0a0', '#f4f4f0'];
    let x = S * 0.03;
    for (let k = 0; k < 7 && x < S * 0.95; k++) {
      const w = S * (0.08 + R() * 0.07), h = S * (0.25 + R() * 0.35);
      rect(x, S * 0.1, w, h, cl[k]);
      if (k % 3 === 1) { rect(x - S * 0.02, S * 0.1, w + S * 0.04, S * 0.06, cl[k]); }
      x += w + S * 0.03;
    }
  });
  at(TILE.louver, (S) => {
    if (!night) { rect(0, 0, S, S, SIL); for (let j = 0; j < 9; j++) grad(S * 0.06, S * (0.06 + j * 0.1), S * 0.88, S * 0.08, [[0, '#d8e2ec'], [1, '#8798ad']]); }
    else for (let j = 0; j < 9; j++) rect(S * 0.06, S * (0.06 + j * 0.1), S * 0.88, S * 0.08, '#ffe6b8');
  });
  at(TILE.futon, (S) => {
    if (night) return;
    rect(0, 0, S, S, '#e9c9c0');
    g.fillStyle = '#d78f86'; for (let k = 0; k < 6; k++) for (let j = 0; j < 6; j++) if ((k + j) % 2) g.fillRect(k * S / 6, j * S / 6, S / 6, S / 6);
    g.globalAlpha = 0.4; rect(0, 0, S, S * 0.12, '#fff'); g.globalAlpha = 1;
  });
  at(TILE.lamp, (S) => {
    if (!night) { rect(0, 0, S, S, '#5a524c'); g.fillStyle = '#efeae0'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.36, 0, 7); g.fill(); }
    else { const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.5); gr.addColorStop(0, '#fff6dd'); gr.addColorStop(0.7, '#ffd890'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
  });
  at(TILE.ledHead, (S) => { rect(0, 0, S, S, night ? '#f2f6ff' : '#d8dde2'); });
  at(TILE.mirror, (S) => {
    if (night) return;
    rect(0, 0, S, S, '#8c9196');
    g.fillStyle = '#e8732f'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.48, 0, 7); g.fill();
    const gr = g.createRadialGradient(S * 0.4, S * 0.4, 0, S / 2, S / 2, S * 0.4); gr.addColorStop(0, '#f2f6fa'); gr.addColorStop(1, '#7e8fa4');
    g.fillStyle = gr; g.beginPath(); g.arc(S / 2, S / 2, S * 0.4, 0, 7); g.fill();
  });
  at(TILE.stop, (S) => {
    if (night) return;
    rect(0, 0, S, S, '#8c9196');
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(S * 0.02, S * 0.08); g.lineTo(S * 0.98, S * 0.08); g.lineTo(S * 0.5, S * 0.95); g.fill();
    g.fillStyle = '#d42a2a'; g.beginPath(); g.moveTo(S * 0.1, S * 0.13); g.lineTo(S * 0.9, S * 0.13); g.lineTo(S * 0.5, S * 0.86); g.fill();
    g.fillStyle = '#fff'; g.font = `700 ${S * 0.13}px ${FONT}`; g.textAlign = 'center'; g.fillText('止まれ', S * 0.5, S * 0.36);
  });
  at(TILE.bins, (S) => {
    if (night) return;
    rect(0, 0, S, S, '#3f4a5c');
    for (const k of [0, 1]) { rect(S * (0.05 + k * 0.5), S * 0.1, S * 0.4, S * 0.85, k ? '#3a7cc2' : '#e8e4da'); g.fillStyle = '#1e2228'; g.beginPath(); g.arc(S * (0.25 + k * 0.5), S * 0.3, S * 0.08, 0, 7); g.fill(); }
  });
  at(TILE.blank, (S) => rect(0, 0, S, S, night ? '#000' : '#ffffff'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

let cache = null;
export function decalAtlas() {
  if (!cache) cache = { day: paint(false), night: paint(true) };
  return cache;
}
