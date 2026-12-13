// 2D overlay canvas, composited last by the pipeline. Everything is drawn in virtual 1920×1080
// coordinates (clear() sets the transform for the real canvas size) and is a pure function of its
// arguments (k / lt). Pixel art is snapped to whole device pixels so cells stay crisp.
import { polaroidGeom } from './polaroid.js';
import { clamp, prog, outBack, outCubic, smoothstep, hop, track } from './ease.js';

const VW = 1920, VH = 1080;
const BODY_C = '#DA7758', EYE_C = '#000000';
const CARD_BG = '#F2F3EE', INK_TITLE = '#141413', INK = '#1F1E1D';
const CREAM = '#FFF6E5', SPECK = '#D9C3A0';
const PETAL = '#FFC3D3', BLOSSOM = '#FF8FAB', STAMEN = '#FFE08A';
const NAME_FONT = '500 40px "DM Sans"';

// Clawd sprite, 12 × 8 cells. '#' body, 'e' eye (the eye sits on top of the body).
const CLAWD_ROWS = [
  '..########..',
  '..#e####e#..',
  '############',
  '############',
  '..########..',
  '..########..',
  '..#.#..#.#..',
  '..#.#..#.#..',
];

// Body as merged horizontal runs. Rect format everywhere: [c0, r0, c1, r1, colour] in cell units, c1/r1 exclusive.
const BODY_RECTS = [];
const EYE_CELLS = [];
CLAWD_ROWS.forEach((row, r) => {
  let c = 0;
  while (c < row.length) {
    if (row[c] === '#' || row[c] === 'e') {
      let e = c;
      while (e < row.length && (row[e] === '#' || row[e] === 'e')) e++;
      BODY_RECTS.push([c, r, e, r + 1, BODY_C]);
      c = e;
    } else c++;
  }
  for (let i = 0; i < row.length; i++) if (row[i] === 'e') EYE_CELLS.push([i, r]);
});

// Tiny icon for the name tag: same silhouette, eyes open.
const ICON_RECTS = [...BODY_RECTS, ...EYE_CELLS.map(([c, r]) => [c, r, c + 1, r + 1, EYE_C])];

// Haiku touches, in whole sprite cells (origin = sprite top-left; negative rows/cols sit above/left of the head).
// Both are written as character maps: '.' is transparent, and each run of equal colour becomes one rect.
const RIM = '#E3CA9B', SPECK_DEEP = '#C9AE84'; // tan zig-zag rim, darker speckles
const HAT_PAL = { o: SPECK, c: CREAM, r: RIM, s: SPECK_DEEP };
const SAKURA_PAL = { P: PETAL, B: BLOSSOM, S: STAMEN };
function cellRects(rows, c0, r0, pal) {
  const out = [];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length;) {
      const col = pal[row[i]];
      let e = i + 1;
      if (col) {
        while (e < row.length && pal[row[e]] === col) e++;
        out.push([c0 + i, r0 + j, c0 + e, r0 + j + 1, col]);
      }
      i = e;
    }
  });
  return out;
}
// Eggshell hat (rows -3..0, cols 0..11): tan outline, cream dome, speckles, and a tan zig-zag rim
// whose teeth hang over the top row of the head.
const HAT_RECTS = cellRects([
  '....oooo....',
  '...ocscco...',
  '..oscccsco..',
  '..or.r.r.o..',
], 0, -3, HAT_PAL);
// Five-petal cherry blossom (cols -3..1, rows -3..1) on the top-left of the head, beside the hat.
// Notch at the top, pink centre ring around one yellow stamen cell.
const SAKURA_RECTS = cellRects([
  '.P.P.',
  'PPBPP',
  'PBSBP',
  '.PBP.',
  '..P..',
], -3, -3, SAKURA_PAL);

// Sprite squash and stretch for the hop at lt 2.2–2.6 (volume preserving: scaleX = 1/sqrt(scaleY)).
const squash = track([
  [0, 1],
  [2.12, 1, 'linear'],
  [2.2, 0.8, 'outQuad'],     // anticipation
  [2.3, 1.12, 'outSine'],    // take-off stretch
  [2.46, 1.04, 'inOutSine'], // airborne
  [2.6, 0.8, 'inQuad'],      // landing squash
  [2.8, 1, 'outBack'],       // settle
]);

// Closed-eye amount 0..1 for the blinks at lt 1.3 and 3.6 (each 0.12 s).
function blink(lt) {
  let b = 0;
  for (const t0 of [1.3, 3.6]) {
    const d = lt - t0;
    if (d >= 0 && d < 0.12) b = Math.max(b, d < 0.05 ? d / 0.05 : 1 - (d - 0.05) / 0.07);
  }
  return b;
}

export function createOverlay(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const sx = width / VW, sy = height / VH;
  ctx.fontKerning = 'normal';

  // `hasInk` records whether anything was drawn since the last clear(). The canvas is then
  // non-empty, so the next clear() must mark it dirty so the pipeline re-uploads the blank canvas.
  let hasInk = false;
  const mark = () => { o.dirty = true; hasInk = true; };
  const base = () => ctx.setTransform(sx, 0, 0, sy, 0, 0);

  // Paint grid rects with whole-pixel device edges. Grid cell (c, r) maps to virtual
  // (ax + c·ex, ay + r·ey), which lets pop, squash and hop stay crisp.
  function paint(rects, ax, ay, ex, ey) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const [c0, r0, c1, r1, col] of rects) {
      const X0 = Math.round((ax + c0 * ex) * sx), X1 = Math.round((ax + c1 * ex) * sx);
      const Y0 = Math.round((ay + r0 * ey) * sy), Y1 = Math.round((ay + r1 * ey) * sy);
      if (X1 > X0 && Y1 > Y0) {
        ctx.fillStyle = col;
        ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      }
    }
    ctx.restore();
  }

  function pillPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  const PAD_L = 26, ICON_CELL = 4, ICON_W = 48, ICON_H = 32, GAP = 20, PAD_R = 34, PILL_H = 92;

  const o = {
    canvas, ctx, dirty: false, width, height,

    clear() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      base();
      o.dirty = hasInk;
      hasInk = false;
    },

    /** Lower-third name card. (x, y) = left-centre. k 0..1 visibility (pop 0.85→1 with outBack, then fade). */
    nameTag(text, x, y, k, opts = {}) {
      if (!(k > 0.001)) return;
      mark();
      ctx.save();
      ctx.font = NAME_FONT;
      const tw = ctx.measureText(text).width;
      ctx.restore();

      const kk = clamp(k);
      const sc = 0.85 + 0.15 * outBack(kk);
      const a = smoothstep(0, 1, kk);
      const W = PAD_L + ICON_W + GAP + tw + PAD_R;
      const cx = x + W / 2, cy = y;
      const tx = x + PAD_L + ICON_W + GAP;

      ctx.save();
      ctx.globalAlpha = a;

      // pill + text, scaled about the card centre
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.translate(-cx, -cy);
      ctx.shadowColor = 'rgba(38,28,18,0.20)';
      ctx.shadowBlur = 28 * sx;
      ctx.shadowOffsetY = 10 * sy;
      pillPath(x, cy - PILL_H / 2, W, PILL_H, PILL_H / 2);
      ctx.fillStyle = 'rgba(250,247,240,0.94)';
      ctx.fill();
      ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.font = NAME_FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = INK;
      ctx.fillText(text, tx, cy + 14);
      if (opts.accent) {
        ctx.fillStyle = opts.accent;
        pillPath(tx, cy + 28, tw, 3, 1.5);
        ctx.fill();
      }
      ctx.restore();

      // pixel Clawd icon, snapped to device pixels with the same pop transform
      const ix = x + PAD_L, iy = cy - ICON_H / 2;
      paint(ICON_RECTS, cx + (ix - cx) * sc, cy + (iy - cy) * sc, ICON_CELL * sc, ICON_CELL * sc);
      ctx.restore();
      base();
    },

    /** Name written on the polaroid chin. k = polaroid amount (also fades the labels in). */
    polaroidLabels(k, tilt = -0.045, labels = []) {
      if (!(k > 0.001) || !labels.length) return;
      mark();
      const g = polaroidGeom(k, tilt);
      ctx.save();
      ctx.globalAlpha = clamp(k);
      ctx.translate(g.cx, g.cy);
      ctx.rotate(g.rot);
      ctx.font = `600 ${64 * g.s}px "Caveat"`;
      ctx.fillStyle = '#2B2A28';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      for (const L of labels) ctx.fillText(L.text, -g.w / 2 + L.x01 * g.w, g.labelY);
      ctx.restore();
      base();
    },

    /** Full-frame opaque end card. lt = seconds since the card started. */
    endCard(lt) {
      mark();
      ctx.save();
      ctx.fillStyle = CARD_BG;
      ctx.fillRect(0, 0, VW, VH);
      ctx.restore();

      // Clawd sprite: pop (0→0.35 s, outBack), hop with squash (2.2–2.6 s), blinks at 1.3 and 3.6 s.
      const p = outBack(prog(lt, 0, 0.35));
      if (p > 0.001) {
        const sY = squash(lt);
        const sX = 1 / Math.sqrt(sY);
        const dy = -hop(lt, 2.2, 2.6, 80);
        const kx = p * sX, ky = p * sY;
        // grid origin at (768, 389), pivot at the feet (960, 645): body centred on x = 960, and the
        // sprite + title group centred vertically on the 1080 frame (ink spans 293 to 786)
        const ax = 960 - 192 * kx, ex = 32 * kx;
        const ay = 645 - 256 * ky + dy, ey = 32 * ky;

        const h = 1 - 0.8 * blink(lt); // eye height in cells: 1 open → 0.2 closed bar
        const eyes = EYE_CELLS.map(([c, r]) => [c, r + (1 - h) / 2, c + 1, r + 1 - (1 - h) / 2, EYE_C]);

        paint(BODY_RECTS, ax, ay, ex, ey);
        paint(eyes, ax, ay, ex, ey);
        paint(HAT_RECTS, ax, ay, ex, ey);
        paint(SAKURA_RECTS, ax, ay, ex, ey);
      }

      // title: slides up 12 px while it fades in (0.35→0.8 s)
      const e = outCubic(prog(lt, 0.35, 0.8));
      if (e > 0.001) {
        ctx.save();
        ctx.globalAlpha = e;
        ctx.font = '500 54px "DM Sans"';
        ctx.fillStyle = INK_TITLE;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.letterSpacing = '-0.5px';
        // centre the measured ink rather than the advance box, so side-bearings don't pull it off the axis
        const title = 'Welcome, Haiku 5.5', tm = ctx.measureText(title);
        const inkHalf = ((tm.actualBoundingBoxRight || 0) - (tm.actualBoundingBoxLeft || 0)) / 2;
        ctx.fillText(title, VW / 2 - inkHalf, 779 + 12 * (1 - e));
        ctx.restore();
      }
      base();
    },

    /** Centred caption, alpha k. opts: { y, size, color, weight, font, letterSpacing }. */
    caption(text, k, opts = {}) {
      if (!(k > 0.001)) return;
      mark();
      const { y = 560, size = 40, color = '#F2EDE4', weight = 400, font = 'DM Sans', letterSpacing = 0 } = opts;
      ctx.save();
      ctx.globalAlpha = clamp(k);
      ctx.font = `${weight} ${size}px "${font}"`;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.letterSpacing = `${letterSpacing}px`;
      ctx.fillText(text, VW / 2 + letterSpacing / 2, y); // trailing tracking shifts centre by ls/2
      ctx.restore();
      base();
    },
  };

  base();
  return o;
}
