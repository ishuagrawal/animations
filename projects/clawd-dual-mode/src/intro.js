// Intro — eight beats. Six glyphs, one per beat, each on its card colour (the roll call the
// reference opens with), then Clawd drops in and the title lands in two hits while half the
// frame flips to its negative: the other side.
import * as THREE from 'three';
import { makeClawd, blinkAt } from './clawd.js';
import { look } from './stage.js';
import { drawIcon } from './icons.js';
import { CARDS, PAL, COPY, SPB, INTRO } from './timeline.js';
import { DISPLAY, MONO, kf, seg, kick, clamp, lerp, easeOut, o5, backS, easeIn, smooth, hexStr, mixHex, shakeCam, mixCam } from './kit.js';

export const TITLE_WALL = 0xf4ecdc;
export const titleLook = look({
  wall: TITLE_WALL, wallTop: 0xeadfca, floor: 0xfbf5e9, shadowCol: 0x6a4a2a, shadowOp: 0.34, pool: 0.1, spot: [0, 1.1, 3.2, 0.08],
  dots: 0.5, dotDir: 2.5, patCol: 0xf9f2e4, hemi: { sky: 0xffffff, ground: 0xf4ecdc, i: 0.7 }, key: { col: 0xfff3e2, i: 2.2 },
  rimA: { col: 0xffe2c8, i: 1.0 }, rimB: { col: 0xffd8c0, i: 0.8 },
});
// the two-hit title, shared with the finale. k1/k2 = beats since each hit; edge = the negative's
// diagonal in the same units as fx.inv, so the lettering swaps ink exactly where the picture does.
export function drawTitle(ov, k1, k2, edge, sub = 0) {
  if (k1 < 0) return;
  ov.used = true;
  const g = ov.g;
  const lay = (ink, ink2) => {
    const e1 = backS(2.4)(seg(k1, 0, 0.4));
    g.save();
    g.translate(110, 300);
    g.rotate(-0.035);
    g.scale(lerp(1.8, 1, clamp(e1)), lerp(1.8, 1, clamp(e1)));
    g.globalAlpha = clamp(k1 * 8);
    g.font = `400 250px ${DISPLAY}`;
    g.textBaseline = 'alphabetic';
    g.fillStyle = ink;
    g.fillText('CLAWD', 0, 0);
    g.restore();
    if (k2 >= 0) {
      const e2 = backS(2.4)(seg(k2, 0, 0.4));
      g.save();
      g.translate(1920 - 110, 1012);
      g.rotate(-0.035);
      g.scale(lerp(1.8, 1, clamp(e2)), lerp(1.8, 1, clamp(e2)));
      g.globalAlpha = clamp(k2 * 8);
      g.font = `400 168px ${DISPLAY}`;
      g.textAlign = 'right';
      g.fillStyle = ink2;
      g.fillText('DUAL MODE', 0, 0);
      g.restore();
    }
    if (sub > 0) {
      g.save();
      g.globalAlpha = clamp(sub);
      g.font = `700 34px ${MONO}`;
      g.fillStyle = ink;
      g.fillText('one Clawd · every mode', 120, 356 + (1 - easeOut(clamp(sub))) * 20);
      g.restore();
    }
  };
  // left of the diagonal: dark ink on cream. right: its negative.
  const xAt = (y) => (0.5 + edge - (0.5 - y / 1080) * 0.3) * 1920;
  g.save();
  g.beginPath();
  g.moveTo(-10, -10); g.lineTo(xAt(-10), -10); g.lineTo(xAt(1090), 1090); g.lineTo(-10, 1090);
  g.clip();
  lay('#2a1a14', '#d97757');
  g.restore();
  g.save();
  g.beginPath();
  g.moveTo(xAt(-10), -10); g.lineTo(1940, -10); g.lineTo(1940, 1090); g.lineTo(xAt(1090), 1090);
  g.clip();
  lay('#f6ecd8', '#4df3ff');
  g.restore();
}

export function make() {
  const group = new THREE.Group();
  const clawd = makeClawd();
  group.add(clawd.root);
  const A = { p: [0, 0.95, 5.6], t: [0, 0.4, 0], fov: 26 }, B = { p: [0, 0.9, 5.1], t: [0, 0.4, 0], fov: 26 };
  return {
    group,
    update(lb, env) {
      const t = lb * SPB, ov = env.ov, g = ov.g;
      const i = Math.floor(lb);
      let fx = { aperture: 0, bloom: 0.2 }, inv = 2;
      if (lb < 6) {
        // one glyph per beat, full-frame, hard cut
        const name = CARDS[i], pal = PAL[name], fr = lb - i;
        ov.used = true;
        const dark = i % 2 === 1;
        const bg = dark ? (name === 'design' ? 0x1c1730 : mixHex(pal.wild, 0x000000, 0.15)) : pal.calm;
        const ink = dark ? pal.accent : name === 'write' || name === 'design' ? 0x2a2440 : 0xffffff;
        g.fillStyle = hexStr(bg);
        g.fillRect(0, 0, 1920, 1080);
        // a soft second tone, like the card catching light
        const rg = g.createRadialGradient(960, 500, 100, 960, 540, 1100);
        rg.addColorStop(0, 'rgba(255,255,255,0.10)');
        rg.addColorStop(1, 'rgba(0,0,0,0.16)');
        g.fillStyle = rg;
        g.fillRect(0, 0, 1920, 1080);
        const e = backS(2.2)(seg(fr, 0, 0.32));
        const sc = lerp(1.5, 1, clamp(e)) * (1 + fr * 0.035);
        // misregistered shadow plate, then the glyph
        drawIcon(g, name, 960 + 14, 520 + 14, 620 * sc, hexStr(mixHex(bg, 0x000000, 0.28)), (i % 2 ? 0.06 : -0.06) * (1 - clamp(e)));
        drawIcon(g, name, 960, 520, 620 * sc, hexStr(ink), (i % 2 ? 0.06 : -0.06) * (1 - clamp(e)));
        g.fillStyle = hexStr(ink);
        g.globalAlpha = 0.9;
        g.font = `700 34px ${MONO}`;
        g.textAlign = 'left';
        g.fillText(`${COPY[name].n} / 06`, 96, 990);
        g.textAlign = 'right';
        g.font = `400 84px ${DISPLAY}`;
        g.fillText(COPY[name].role, 1920 - 96, 1000);
        g.textAlign = 'left';
        g.globalAlpha = 1;
        // white flash on the cut
        ov.flashBars(kick(fr, 0, 16) * 0.6, '#ffffff');
        clawd.root.visible = false;
      } else {
        clawd.root.visible = true;
        const k = lb - 6;
        const drop = k < 0.0 ? 1 : 0;
        const y = lerp(3.2, 0, easeIn(seg(lb, 5.6, 6))) + 0;
        const land = kick(k, 0, 8);
        const hit2 = kick(lb, 7, 8) * (lb >= 7 ? 1 : 0);
        clawd.pose({
          pos: [0, Math.max(0, Math.sin(seg(k, 0.12, 0.5) * Math.PI)) * 0.1, 0], sy: 1 - land * 0.28 * Math.cos(k * 10) + hit2 * 0.1,
          aL: [0.15 + land * 0.9, 0.2, 0, 1], aR: [0.15 + land * 0.9, 0.2, 0, 1], splay: land * 0.25,
          eye: lb >= 7.1 ? 'happy' : 'normal', blink: blinkAt(t, 3, 2.2),
        });
        // the negative snaps in from the right on beat 7
        inv = lb >= 7 ? lerp(0.62, 0.0, o5(seg(lb, 7, 7.3))) : 2;
        drawTitle(ov, k, lb - 7, lb >= 7 ? inv : 0.7);
        ov.speed(kick(k, 0, 6) * 0.35, 'rgba(42,26,20,0.5)', 0.5, 0.55, 3);
        // swipe into the first card
        ov.wipe(seg(lb, 7.6, 8), hexStr(PAL.code.calm), hexStr(mixHex(PAL.code.calm, 0xffffff, 0.4)));
        fx = { aperture: 0, bloom: 0.2, inv, flash: kick(k, 0, 12) * 0.5 };
      }
      const cam = shakeCam(mixCam(A, B, seg(lb, 6, 8)), t, lb >= 6 ? Math.max(kick(lb, 6, 4), kick(lb, 7, 5) * (lb >= 7 ? 1 : 0)) * 0.5 : 0, 0.01);
      return { cam, look: titleLook, fx };
    },
  };
}
