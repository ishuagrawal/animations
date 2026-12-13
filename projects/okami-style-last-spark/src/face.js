// Painted faces. Each head carries a cylindrical front-projection UV (FaceUV: u = azimuth around the head,
// v = height, ±FACE[who].W metres about the head centre); the face is painted into that canvas with
// tapered ink-brown brush strokes and blended over the skin by a front mask — like Ōkami's painted NPC
// faces, and like the two profile pictures.
//   lauren: closed ^^ eyes with lashes (seen through her big glasses), pink blush ovals with three hatch
//           strokes, a wide open "D" smile with a pink tongue (her avatar).
//   tibo:   THE GRIN (full upper row of teeth, smile lines, cheeks pushed up), squinting crescent eyes with
//           laugh crinkles under strong straight brows, light stubble. v2: his head is sculpted (real nose, brow
//           ridge, cheekbones, chin) and cel-shaded, so only the illustration is painted — no painted shading;
//           the nose gets an ink accent, nostrils and wing creases only.
// v5 landmarks (HC-relative metres; build_chars.py): Lauren eyes ±0.072/−0.08 (lens centres), nose −0.102, mouth −0.12;
// Tibo (v5, unit-head metres — build_chars.py scales his head ×1.1 after painting UVs): eyes ±0.05/+0.002, brows
// +0.03, nose tip −0.042 / base −0.056, grin −0.088, chin −0.15.
//
// State (a plain object; draw() only repaints when it changes):
//   eye   : happy · closed · smug · squeeze · open · wide · determined · shock · worried · smile · sleepy ·
//           angry (new) · spiral (new: dizzy swirls)
//   mouth : grin · flat · o · smile · grit · smirk · wobble · shout · chew · cat ·
//           tongue (new: cheeky tongue-out tease) · yawn (new) · laugh (new: huge open laugh) · pout (new)
//   open (mouth openness, ~0..1.3) · blush (0..1.5) · look [x, y] (−1..1, +x = toward HER left) ·
//   brow (−1 angry/knit … +1 worried/raised inner ends) · browUp (0..1 raises both brows) · blink (0..1) ·
//   sweat (0..1, new: an anime sweat drop on the temple)
// Per character: Tibo's 'smile' mouth is a softer, less open version of his grin; Lauren's 'grin' is her open
// smile showing her upper teeth.
// Lauren's 'smile' eye is her ^^ (same as 'happy'); Tibo's 'smile' eye is his squint, 'happy' is ^^.
// Lauren's brows live under her bangs: they are painted only when an expression needs them.
import * as THREE from 'three';

const SIZE = 2048;
// must match blender/build_chars.py (HR.x and FACE_W)
export const FACE = { lauren: { R: 0.17, W: 0.25 }, tibo: { R: 0.112, W: 0.21 } };
const INK = '#21110d';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;

// a tapered brush stroke along a polyline; w(t) = full width at t ∈ [0,1]
function stroke(g, pts, w, col = INK) {
  if (pts.length < 2) return;
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const ww = (typeof w === 'function' ? w(i / (pts.length - 1)) : w) / 2;
    L.push([pts[i][0] - ty * ww, pts[i][1] + tx * ww]);
    R.push([pts[i][0] + ty * ww, pts[i][1] - tx * ww]);
  }
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(L[0][0], L[0][1]);
  for (const p of L) g.lineTo(p[0], p[1]);
  for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
  g.closePath();
  g.fill();
  // round the ends
  for (const i of [0, pts.length - 1]) {
    const ww = (typeof w === 'function' ? w(i / (pts.length - 1)) : w) / 2;
    if (ww > 0) { g.beginPath(); g.arc(pts[i][0], pts[i][1], ww, 0, Math.PI * 2); g.fill(); }
  }
}
const taper = (a = 0.25, b = 0.25, base = 1, min = 0.12) => (t) => base * Math.max(min, Math.min(1, t / a, (1 - t) / b));
const bell = (base, min = 0.25, p = 1) => (t) => base * (min + (1 - min) * Math.pow(Math.sin(Math.PI * t), p));
function arcPts(cx, cy, rx, ry, a0, a1, n = 28) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return out;
}
function quad(a, b, c, n = 24) {
  const out = [];
  for (let i = 0; i <= n; i++) { const u = i / n; out.push([(1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * b[0] + u * u * c[0], (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * b[1] + u * u * c[1]]); }
  return out;
}
function ellipse(g, cx, cy, rx, ry, col, rot = 0) { g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, Math.max(rx, 1e-5), Math.max(ry, 1e-5), rot, 0, Math.PI * 2); g.fill(); }
function poly(g, pts, col) { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); g.fill(); }
function pathOf(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); }

export class FacePainter {
  constructor(who) {
    this.who = who;
    const F = FACE[who];
    this.R = F.R; this.W = F.W; this.k = SIZE / (2 * F.W);
    this.c = document.createElement('canvas');
    this.c.width = this.c.height = SIZE;
    this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.flipY = false; // glTF UVs are already flipped
    this.tex.anisotropy = 8;
    this.tex.generateMipmaps = true;
    this.key = '';
    if (who === 'tibo') {
      this.stubble = this.makeStubble(); this.shade = this.makeShade();
      // v5b: a second canvas on the same UVs — white = painted cel shadow (src/chars.js faceShadePatch)
      this.sc = document.createElement('canvas'); this.sc.width = this.sc.height = SIZE / 2;
      this.sg = this.sc.getContext('2d');
      this.shadeTex = new THREE.CanvasTexture(this.sc);
      this.shadeTex.colorSpace = THREE.NoColorSpace; this.shadeTex.flipY = false; this.shadeTex.generateMipmaps = true;
    }
  }
  // face-plane metres (x toward HER left, z up from the head centre) → canvas px
  P(x, z) { const az = Math.asin(clamp(x / this.R, -1, 1)); return [SIZE / 2 + az * this.R * this.k, SIZE / 2 - z * this.k]; }
  // draw fn in local metres about (x, z), z up; horizontally pre-stretched so it lands undistorted on the cylinder
  at(x, z, fn) {
    const g = this.g, [X, Y] = this.P(x, z);
    const az = Math.asin(clamp(x / this.R, -0.99, 0.99));
    g.save(); g.translate(X, Y); g.scale(this.k / Math.cos(az), -this.k); fn(g); g.restore();
  }
  draw(st) {
    const key = JSON.stringify(st);
    if (key === this.key) return;
    this.key = key;
    this.g.clearRect(0, 0, SIZE, SIZE);
    if (this.sg) { this.sg.fillStyle = '#000'; this.sg.fillRect(0, 0, SIZE / 2, SIZE / 2); }
    if (this.who === 'lauren') this.lauren(st); else this.tibo(st);
    this.tex.needsUpdate = true;
    if (this.shadeTex) this.shadeTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- shared pieces
  blush(x, z, rx, rz, amt, hatch, col = '244,138,150', hatchCol = '222,88,112') {
    if (amt <= 0) return;
    this.at(x, z, (g) => {
      const grd = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      grd.addColorStop(0, `rgba(${col},${0.62 * amt})`);
      grd.addColorStop(0.55, `rgba(${col},${0.48 * amt})`);
      grd.addColorStop(1, `rgba(${col},0)`);
      g.save(); g.scale(1, rz / rx); g.fillStyle = grd; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
      if (hatch) for (let k = -1; k <= 1; k++) {
        const cx = k * rx * 0.36;
        stroke(g, [[cx + rx * 0.16, rz * 0.5], [cx - rx * 0.16, -rz * 0.5]], taper(0.3, 0.3, rx * 0.085, 0.3), `rgba(${hatchCol},${Math.min(1, 0.95 * amt)})`);
      }
    });
  }
  // generic open eye in local coords. o: rx, rz, lid (0..1 of the eye height hidden from the top), tilt (inner
  // corner drop, ×rz), lower (lower lid raised 0..1), look, iris colours, th (lid line width), side
  eyeOpen(g, o) {
    const { rx, rz, side, look = [0, 0], th = rx * 0.22 } = o;
    let lid = clamp(o.lid ?? 0), tilt = o.tilt ?? 0, lower = clamp(o.lower ?? 0);
    lid = Math.max(lid, clamp(o.blink ?? 0));
    const N = 40;
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const x = -rx + (2 * rx * i) / N;
      const e = Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
      const inner = clamp((-x * side) / rx, -1, 1);           // +1 at the inner corner
      const lidLine = rz * (1 - 2 * lid) - tilt * rz * (inner * 0.5 + 0.5) + (o.arch ?? 0) * rz * e;
      const yT = Math.min(e * rz, lidLine);
      const yB = -e * rz * (1 - lower) + lower * rz * 0.25 * e;
      top.push([x, yT]); bot.push([x, yB]);
    }
    const open = top.map((p, i) => p[1] - bot[i][1]);
    const maxOpen = Math.max(...open);
    if (maxOpen < rz * 0.16) { // effectively shut: a single lash line
      const pts = top.map((p, i) => [p[0], Math.max(p[1], bot[i][1]) * 0.5 + Math.min(p[1], bot[i][1]) * 0.5]);
      stroke(g, pts, bell(th, 0.3), INK);
      return;
    }
    // region between the lids
    const reg = [];
    for (let i = 0; i <= N; i++) if (open[i] > 0) reg.push(top[i]);
    for (let i = N; i >= 0; i--) if (open[i] > 0) reg.push(bot[i]);
    g.save();
    pathOf(g, reg); g.clip();
    g.fillStyle = '#fffaf2'; g.fillRect(-rx * 1.2, -rz * 1.2, rx * 2.4, rz * 2.4);
    if (!o.noIris) {
      const ir = o.irisR ?? 0.72;
      const ix = look[0] * rx * 0.42, iy = look[1] * rz * 0.3 - rz * 0.04;
      const irx = rx * ir * (o.wide ? 0.72 : 1), iry = rz * ir * 0.98 * (o.wide ? 0.72 : 1);
      const grd = g.createLinearGradient(0, iy + iry, 0, iy - iry);
      grd.addColorStop(0, o.irisLo ?? '#8a5634'); grd.addColorStop(1, o.iris ?? '#3b2418');
      ellipse(g, ix, iy, irx, iry, grd);
      ellipse(g, ix, iy - iry * 0.05, irx * 0.5, iry * 0.52, '#120806');
      ellipse(g, ix - irx * 0.32 * side, iy + iry * 0.38, irx * 0.3, iry * 0.26, 'rgba(255,255,255,0.97)');
      ellipse(g, ix + irx * 0.34 * side, iy - iry * 0.42, irx * 0.13, iry * 0.11, 'rgba(255,255,255,0.85)');
    }
    // a shadow from the upper lid
    g.globalAlpha = 0.18; stroke(g, top.map(([x, y]) => [x, y - rz * 0.12]), rz * 0.3, '#7a4a40'); g.globalAlpha = 1;
    g.restore();
    // upper lid line: heavy, thickest toward the outer corner, with a lash flick
    const tl = top.filter((p, i) => open[i] > -rz * 0.05);
    stroke(g, tl, (t) => th * (0.35 + 0.65 * Math.pow(side > 0 ? t : 1 - t, 0.6)), INK);
    const oc = side > 0 ? tl[tl.length - 1] : tl[0];
    if (!o.noFlick) stroke(g, [oc, [oc[0] + side * rx * 0.28, oc[1] + rz * 0.22], [oc[0] + side * rx * 0.42, oc[1] + rz * 0.3]], taper(0.15, 0.85, th * 0.8), INK);
    if (o.lowerLine ?? true) {
      const bl = bot.filter((p, i) => open[i] > 0).filter((p, i, a) => i > a.length * 0.25 && i < a.length * 0.85);
      if (bl.length > 2) stroke(g, bl, bell(th * 0.32, 0.2), 'rgba(33,17,13,0.6)');
    }
  }
  // ^^ arc (convex up) with lashes on the upper outer side
  eyeArc(g, w, h, th, side, lashes = 3, down = false) {
    const s = down ? -1 : 1;
    const pts = quad([-w / 2, -s * h * 0.15], [0, s * h * 1.7], [w / 2, -s * h * 0.15], 30);
    stroke(g, pts, bell(th, 0.28, 0.8), INK);
    for (let k = 0; k < lashes; k++) {
      const tt = lashes > 1 ? 0.56 + (0.36 * k) / (lashes - 1) : 0.8;
      const t = side > 0 ? tt : 1 - tt;
      const i = Math.max(0, Math.min(30, Math.round(t * 30))), p = pts[i], q = pts[Math.min(30, i + 1)], r = pts[Math.max(0, i - 1)];
      let nx = -(q[1] - r[1]), ny = q[0] - r[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (ny * s < 0) { nx = -nx; ny = -ny; }
      const L = th * (1.1 + 0.35 * k);
      const dx = nx + side * 0.6, dy = ny;
      stroke(g, [p, [p[0] + dx * L * 0.6, p[1] + dy * L * 0.6], [p[0] + dx * L + side * L * 0.25, p[1] + dy * L * 0.9]], taper(0.1, 0.9, th * 0.55), INK);
    }
  }
  eyeSqueeze(g, w, h, th, side) {
    stroke(g, [[-side * w * 0.5, h * 0.5], [side * w * 0.42, 0], [-side * w * 0.5, -h * 0.5]], taper(0.15, 0.15, th), INK);
  }
  eyeShock(g, rx, rz, th) {
    ellipse(g, 0, 0, rx, rz, '#fffaf2');
    stroke(g, arcPts(0, 0, rx, rz, 0, Math.PI * 2, 48), th * 0.55, INK);
    ellipse(g, 0, -rz * 0.05, rx * 0.2, rz * 0.2, '#120806');
  }
  // a smiling squint: a narrow crescent, mostly iris, between an arched heavy upper lid and a lower lid the
  // cheek has pushed up; a lid crease above
  eyeSquint(g, rx, h, th, side, look = [0, 0], iris = '#2a170f', irisLo = '#5b3923') {
    const inner = [-side * rx, -h * 0.05], outer = [side * rx, -h * 0.25];
    const top = quad(inner, [side * rx * 0.06, h * 2.2], outer, 26);
    const bot = quad(inner, [side * rx * 0.12, h * 0.28], outer, 26);
    const reg = top.concat(bot.slice().reverse());
    g.save(); pathOf(g, reg); g.clip();
    g.fillStyle = '#fbf3ea'; g.fillRect(-rx * 1.3, -h * 2, rx * 2.6, h * 4);
    const ix = look[0] * rx * 0.3 + side * rx * 0.04;
    const grd = g.createLinearGradient(0, h * 1.2, 0, 0);
    grd.addColorStop(0, iris); grd.addColorStop(1, irisLo);
    ellipse(g, ix, h * 0.55, rx * 0.6, h * 1.05, grd);
    ellipse(g, ix, h * 0.6, rx * 0.27, h * 0.55, '#0e0604');
    ellipse(g, ix - side * rx * 0.2, h * 0.8, rx * 0.12, h * 0.17, 'rgba(255,255,255,0.95)');
    g.globalAlpha = 0.25; stroke(g, top.map(([x, y]) => [x, y - h * 0.25]), h * 0.5, '#5a3020'); g.globalAlpha = 1;
    g.restore();
    // the lid line sits on the outside of the opening so it does not close the eye
    stroke(g, top.map(([x, y]) => [x, y + th * 0.42]), (t) => th * (0.3 + 0.7 * Math.pow(side > 0 ? t : 1 - t, 0.5)), INK);
    stroke(g, bot.map(([x, y]) => [x, y - th * 0.12]), bell(th * 0.36, 0.2), 'rgba(33,17,13,0.7)');
    stroke(g, quad([inner[0] * 0.75, h * 1.75], [side * rx * 0.1, h * 2.95], [outer[0] * 1.02, h * 1.25], 20), bell(th * 0.28, 0.1), 'rgba(110,62,48,0.5)');
    stroke(g, quad([-side * rx * 0.7, -h * 0.5], [0, -h * 0.95], [side * rx * 0.85, -h * 0.7], 20), bell(th * 0.28, 0.1), 'rgba(120,66,52,0.4)');
  }
  eyeSpiral(g, r, th, side) {
    const pts = [];
    for (let i = 0; i <= 80; i++) { const u = i / 80, a = side * u * Math.PI * 2 * 2.6; pts.push([Math.cos(a) * r * u, Math.sin(a) * r * u * 0.9]); }
    stroke(g, pts, (t) => th * (0.35 + 0.65 * t), INK);
  }
  sweat(x, z, size, amt) {
    if (amt <= 0) return;
    this.at(x, z, (g) => {
      g.globalAlpha = clamp(amt * 1.4);
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const a = -Math.PI / 2 + (i / 40) * Math.PI * 2;
        const r = size * (0.55 + 0.45 * Math.max(0, -Math.sin(a)));
        pts.push([Math.cos(a) * r * 0.62, -size * 0.2 + Math.sin(a) * r * (Math.sin(a) > 0 ? 1.7 : 1)]);
      }
      poly(g, pts, 'rgba(178,222,246,0.95)');
      stroke(g, pts, size * 0.11, 'rgba(40,70,100,0.9)');
      ellipse(g, -size * 0.14, -size * 0.32, size * 0.12, size * 0.2, 'rgba(255,255,255,0.95)');
      g.globalAlpha = 1;
    });
  }
  brow(g, len, th, ang, side, col = INK, arch = 0.2) {
    // inner end at x = −side*len/2; ang > 0 drops the inner end (angry), < 0 raises it (worried)
    const inner = [-side * len / 2, -ang * len * 0.32], outer = [side * len / 2, ang * len * 0.08 - arch * len * 0.05];
    const mid = [0, len * arch * 0.22 - ang * len * 0.06];
    stroke(g, quad(inner, mid, outer, 20), (t) => { const u = side > 0 ? t : 1 - t; return th * (1 - 0.55 * u) * Math.min(1, u * 8 + 0.4); }, col);
  }

  // ---------------------------------------------------------------- mouths (local metres about the mouth centre)
  mouth(g, kind, o) {
    const { w, open = 1, teeth = false, side = 1, th } = o;
    const inside = o.inside ?? '#a32f35', tongueC = o.tongue ?? '#ee8a86', teethC = '#fdfaf2';
    const outline = (pts, wd = th) => stroke(g, pts, wd, INK);
    if (kind === 'smile' || kind === 'laugh' || kind === 'grin' || kind === 'yawn' || kind === 'shout') {
      // an open mouth: top edge (corners up), U-shaped bottom
      let hw = w, h, cornerUp, topBow, bottomRound;
      if (kind === 'smile') { h = (o.h ?? w * 1.2) * clamp(open, 0.15, 1.4); cornerUp = w * 0.14; topBow = -w * 0.1; bottomRound = o.round ?? 1.0; }
      else if (kind === 'laugh') { hw = w * 1.15; h = (o.h ?? w * 1.2) * 1.35 * clamp(open, 0.3, 1.4); cornerUp = w * 0.2; topBow = -w * 0.06; bottomRound = 1.05; }
      else if (kind === 'grin') { hw = w * (o.grinW ?? 1.0); h = (o.gh ?? w * 0.62) * clamp(open, 0.2, 1.5); cornerUp = w * 0.2; topBow = -w * 0.12; bottomRound = 0.85; }
      else if (kind === 'yawn') { hw = w * 0.62; h = w * 1.7 * clamp(open, 0.3, 1.4); cornerUp = 0; topBow = w * 0.12; bottomRound = 1.2; }
      else { hw = w * 0.85; h = w * 1.45 * clamp(open, 0.3, 1.4); cornerUp = w * 0.05; topBow = w * 0.05; bottomRound = 1.1; }
      const L = [-hw, cornerUp], R = [hw, cornerUp];
      const topE = quad(L, [0, cornerUp + topBow * 2 - (kind === 'grin' ? w * 0.02 : 0)], R, 30);
      const botE = [];
      for (let i = 0; i <= 30; i++) {
        const u = i / 30, a = Math.PI * u;
        const x = hw - 2 * hw * u;
        const yy = cornerUp - Math.pow(Math.sin(a), 1 / bottomRound) * (h + cornerUp) * (kind === 'grin' ? 0.9 + 0.1 * Math.sin(a) : 1);
        botE.push([x, yy]);
      }
      const reg = topE.concat(botE);
      g.save(); pathOf(g, reg); g.fillStyle = inside; g.fill(); g.clip();
      // tongue at the bottom
      if (kind !== 'grin' || open > 0.5) {
        const tw = hw * (kind === 'yawn' ? 0.7 : 0.66), tz = -h * (kind === 'yawn' ? 0.95 : 0.98);
        ellipse(g, 0, tz, tw, h * 0.42, tongueC);
        ellipse(g, -tw * 0.18, tz + h * 0.12, tw * 0.35, h * 0.1, 'rgba(255,200,195,0.6)');
        stroke(g, [[0, tz + h * 0.32], [0, tz + h * 0.1]], w * 0.03, 'rgba(160,50,60,0.55)');
      }
      // upper teeth
      if (teeth || kind === 'grin') {
        const band = kind === 'grin' ? (o.teethH ?? w * 0.3) : w * 0.16;
        const tb = topE.map(([x, y]) => [x, y + 0.002]).concat(topE.slice().reverse().map(([x, y]) => [x * 0.98, y - band * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2)))]));
        poly(g, tb, teethC);
        // tooth gaps: two big central incisors, smaller ones toward the corners
        g.strokeStyle = 'rgba(150,118,110,0.55)'; g.lineWidth = w * 0.022;
        const xs = [0, 0.2, 0.37, 0.52, 0.66, 0.79];
        for (const sgn of [-1, 1]) for (const f of xs) {
          if (f === 0 && sgn < 0) continue;
          const x = sgn * f * hw;
          const yTop = cornerUp + (topBow * 2 - (kind === 'grin' ? w * 0.02 : 0)) * 2 * (0.5 - 0.5 * (x / hw) ** 2) * 0.5 * 2;
          g.beginPath(); g.moveTo(x, yTop); g.lineTo(x * 0.99, yTop - band * (0.95 - 0.4 * f)); g.stroke();
        }
        // shade under the teeth
        g.globalAlpha = 0.25; stroke(g, topE.map(([x, y]) => [x, y - band * (0.6 + 0.4 * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2)))]), w * 0.05, '#5a1f22'); g.globalAlpha = 1;
        if (kind === 'grin' && o.lowerTeeth) {
          const lb = botE.map(([x, y]) => [x * 0.9, y + 0.0015]);
          const lt = lb.concat(lb.slice().reverse().map(([x, y]) => [x, y + w * 0.09 * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2))]));
          g.globalAlpha = 0.9; poly(g, lt, '#f1ebe0'); g.globalAlpha = 1;
        }
      }
      g.restore();
      outline(topE, (t) => th * (0.55 + 0.45 * Math.sin(Math.PI * t)));
      outline(botE, (t) => th * 0.85 * (0.4 + 0.6 * Math.sin(Math.PI * t)));
      // corners: little upturned ticks
      if (kind !== 'yawn') for (const sg of [-1, 1]) stroke(g, [[sg * hw, cornerUp], [sg * (hw + w * 0.07), cornerUp + w * 0.1]], taper(0.2, 0.8, th * 0.75), INK);
      return;
    }
    if (kind === 'flat') { outline(quad([-w * 0.55, 0], [0, -w * 0.02], [w * 0.55, 0], 16), taper(0.25, 0.25, th)); return; }
    if (kind === 'o') {
      const rx = w * 0.32 * (0.7 + 0.3 * open), rz = w * (0.2 + 0.32 * open);
      ellipse(g, 0, -rz * 0.6, rx, rz, inside);
      ellipse(g, 0, -rz * 1.15, rx * 0.65, rz * 0.4, tongueC);
      outline(arcPts(0, -rz * 0.6, rx, rz, 0, Math.PI * 2, 36), th * 0.8);
      return;
    }
    if (kind === 'grit') {
      const hw = w * 0.85, hh = w * 0.24;
      g.save(); g.beginPath(); g.roundRect(-hw, -hh, hw * 2, hh * 2, hh * 0.6); g.fillStyle = teethC; g.fill(); g.clip();
      g.strokeStyle = 'rgba(120,95,90,0.8)'; g.lineWidth = w * 0.03;
      g.beginPath(); g.moveTo(-hw, 0); g.lineTo(hw, 0); g.stroke();
      for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * hw * 0.27, -hh); g.lineTo(k * hw * 0.27, hh); g.stroke(); }
      g.restore();
      g.strokeStyle = INK; g.lineWidth = th * 0.9; g.beginPath(); g.roundRect(-hw, -hh, hw * 2, hh * 2, hh * 0.6); g.stroke();
      return;
    }
    if (kind === 'smirk') {
      const s = side;
      outline(quad([-s * w * 0.6, -w * 0.02], [s * w * 0.05, -w * 0.12], [s * w * 0.7, w * 0.16]), taper(0.2, 0.25, th));
      stroke(g, [[s * w * 0.7, w * 0.16], [s * w * 0.8, w * 0.1]], taper(0.2, 0.8, th * 0.6));
      return;
    }
    if (kind === 'wobble') {
      const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([-w * 0.55 + u * w * 1.1, Math.sin(u * Math.PI * 3) * w * 0.07]); }
      outline(pts, taper(0.2, 0.2, th * 0.85));
      return;
    }
    if (kind === 'chew') {
      outline(quad([-w * 0.4, w * 0.04], [0, -w * 0.18], [w * 0.4, w * 0.04]), taper(0.3, 0.3, th * 0.9));
      stroke(g, arcPts(w * 0.62, w * 0.02, w * 0.14, w * 0.18, -1.2, 1.2), taper(0.3, 0.3, th * 0.5), 'rgba(33,17,13,0.5)');
      return;
    }
    if (kind === 'cat') { // ω
      const pts = []; for (let i = 0; i <= 28; i++) { const u = i / 28; pts.push([-w * 0.5 + u * w, w * 0.04 - Math.abs(Math.sin(u * Math.PI * 2)) * w * 0.17]); }
      outline(pts, taper(0.12, 0.12, th * 0.9));
      return;
    }
    if (kind === 'tongue') { // a cheeky closed smile with the tongue poking out at one side
      const s = side;
      const line = quad([-w * 0.62, w * 0.08], [0, -w * 0.12], [w * 0.62, w * 0.08], 24);
      const tx = s * w * 0.18, tw = w * 0.22, tz = -w * 0.05;
      const tg = [];
      for (let i = 0; i <= 20; i++) { const a = Math.PI * i / 20; tg.push([tx - tw * Math.cos(a), tz - w * 0.04 - Math.sin(a) * w * 0.3]); }
      poly(g, [[tx - tw, tz + 0.001], ...tg, [tx + tw, tz + 0.001]], tongueC);
      stroke(g, tg, th * 0.7, INK);
      stroke(g, [[tx, tz - w * 0.04], [tx, tz - w * 0.2]], th * 0.4, 'rgba(160,50,60,0.7)');
      outline(line, taper(0.2, 0.2, th));
      return;
    }
    if (kind === 'pout') {
      const pts = quad([-w * 0.28, -w * 0.02], [0, w * 0.12], [w * 0.28, -w * 0.02], 16);
      outline(pts, taper(0.3, 0.3, th * 0.9));
      stroke(g, quad([-w * 0.16, -w * 0.1], [0, -w * 0.16], [w * 0.16, -w * 0.1], 12), taper(0.3, 0.3, th * 0.5), 'rgba(33,17,13,0.6)');
      return;
    }
  }

  // ---------------------------------------------------------------- Lauren
  lauren(st) {
    const eye = st.eye ?? 'happy', mouthK = st.mouth ?? 'smile';
    const EX = 0.072, EZ = -0.08;      // v5 eye centres: the middle of her lenses (build_chars prints 'LENS … face.js EX')
    const blushAmt = st.blush ?? 1;
    this.blush(EX + 0.016, -0.11, 0.033, 0.019, blushAmt, true);
    this.blush(-EX - 0.016, -0.11, 0.033, 0.019, blushAmt, true);
    const brow = st.brow ?? 0;
    const browE = { determined: -0.55, angry: -1.1, worried: 0.8, shock: 0.6, wide: 0.3 }[eye] ?? 0;
    const bk = brow !== 0 ? brow : browE;
    for (const side of [1, -1]) {
      this.at(EX * side, EZ, (g) => {
        const th = 0.0095;
        const o = { rx: 0.026, rz: 0.03, side, look: st.look ?? [0, 0], blink: st.blink ?? 0, iris: '#3e2216', irisLo: '#93603a', th: 0.0068 };
        if (eye === 'happy' || eye === 'smile') this.eyeArc(g, 0.066, 0.0135, th, side, 5);
        else if (eye === 'closed') this.eyeArc(g, 0.064, 0.0095, th * 0.9, side, 3, true);
        else if (eye === 'squeeze') this.eyeSqueeze(g, 0.05, 0.036, th, side);
        else if (eye === 'shock') this.eyeShock(g, 0.024, 0.029, th);
        else if (eye === 'spiral') this.eyeSpiral(g, 0.026, th * 0.85, side);
        else if (eye === 'sleepy') this.eyeOpen(g, { ...o, lid: 0.55, arch: -0.1, lower: 0.1 });
        else if (eye === 'smug') this.eyeOpen(g, { ...o, lid: 0.45, look: st.look ?? [0.5, -0.1] });
        else if (eye === 'determined') this.eyeOpen(g, { ...o, lid: 0.22, tilt: 0.25 });
        else if (eye === 'angry') this.eyeOpen(g, { ...o, lid: 0.25, tilt: 0.55, irisR: 0.62 });
        else if (eye === 'worried') this.eyeOpen(g, { ...o, lid: 0.1, tilt: -0.3, lower: 0.05 });
        else if (eye === 'wide') this.eyeOpen(g, { ...o, wide: true, rx: 0.028, rz: 0.034 });
        else this.eyeOpen(g, o);
      });
      // brows: under the bangs normally; drawn when the expression needs them
      if (bk !== 0 || (st.browUp ?? 0) > 0) this.at(EX * side, EZ + 0.052 + 0.01 * (st.browUp ?? 0), (g) => this.brow(g, 0.046, 0.0075, bk, side, '#2a1813', 0.15));
    }
    // a tiny nose
    this.at(0, -0.102, (g) => { ellipse(g, 0, 0, 0.0032, 0.0025, 'rgba(196,118,104,0.85)'); });
    const mk = mouthK === 'grin' ? 'smile' : mouthK;
    this.at(0, -0.12, (g) => this.mouth(g, mk, { w: mk === 'tongue' ? 0.044 : 0.04, h: 0.042, round: 2.6, open: st.open ?? 1, th: 0.0036, side: 1, teeth: mouthK === 'grin', inside: '#b8383c', tongue: '#f1928c' }));
    this.sweat(-0.112, -0.03, 0.019, st.sweat ?? 0);
  }

  // ---------------------------------------------------------------- Tibo
  // v5 (concept/tibo_sheet_a.png): the head is sculpted (brow ridge, sockets, a straight nose with a round tip,
  // cheekbones, muzzle, square chin) and cel-shaded, so the paint is the illustration on top. Landmarks
  // (HC-relative metres, must match blender/build_chars.py TL): eyes ±0.05 / +0.002, brows +0.03 (thick, dark,
  // 7 cm long, the inner ends heavy), nose tip −0.042 / base −0.056, the grin centred on −0.09 (10 cm wide: a thin
  // upper lip, a full row of upper teeth, a full pink lower lip), chin −0.15, chin bottom −0.172. Stubble shadow
  // over the jaw, chin and upper lip; smile lines from the nose wings past the mouth corners.
  makeShade() { return null; }
  // stubble: a soft grey-olive shadow over jaw, chin and upper lip + a fine stipple of whiskers
  makeStubble() {
    const s = document.createElement('canvas'); s.width = s.height = SIZE;
    const g = s.getContext('2d');
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // outline (his left half, mirrored): sideburn → jaw → chin, back up round the mouth to under the nose
    const half = [[0.1, -0.03], [0.099, -0.06], [0.092, -0.09], [0.08, -0.118], [0.06, -0.146], [0.032, -0.165], [0, -0.171]];
    const inner = [[0, -0.061], [0.014, -0.0615], [0.028, -0.066], [0.046, -0.072], [0.06, -0.072], [0.074, -0.06], [0.088, -0.045], [0.1, -0.03]];
    const outline = [];
    for (const p of half) outline.push(p);
    for (let i = half.length - 2; i >= 0; i--) outline.push([-half[i][0], half[i][1]]);
    for (const p of inner.slice().reverse()) outline.push([-p[0], p[1]]);
    for (const p of inner.slice(1)) outline.push(p);
    const pts = outline.map(([x, z]) => this.P(x, z));
    const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); };
    g.save();
    g.filter = `blur(${Math.round(0.012 * this.k)}px)`;
    g.fillStyle = 'rgba(112,96,80,0.16)'; path(); g.fill();
    g.restore();
    // heavier on the chin and round the mouth (the sheet's goatee shadow)
    g.save(); g.filter = `blur(${Math.round(0.01 * this.k)}px)`;
    for (const [x, z, rx, rz, a] of [[0, -0.135, 0.036, 0.026, 0.2], [0, -0.066, 0.032, 0.007, 0.16], [0.05, -0.1, 0.022, 0.032, 0.1], [-0.05, -0.1, 0.022, 0.032, 0.1]]) {
      const [X, Y] = this.P(x, z);
      g.fillStyle = `rgba(90,82,76,${a})`; g.beginPath(); g.ellipse(X, Y, rx * this.k, rz * this.k, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // whiskers, only inside the region
    g.save(); path(); g.clip();
    for (let i = 0; i < 15000; i++) {
      const x = (rnd() - 0.5) * 0.22, z = -0.008 - rnd() * 0.17;
      const [X, Y] = this.P(x, z);
      const fade = Math.min(1, Math.max(0, (-0.035 - z) / 0.035 + 0.25 * Math.abs(x) / 0.1));   // thins out up the cheeks
      g.fillStyle = `rgba(56,48,42,${(0.14 + 0.26 * rnd()) * fade})`;
      g.beginPath(); g.arc(X, Y, 1.0 + rnd() * 1.8, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    return s;
  }
  // the smiling squint (the sheet): a warm almond — mostly dark iris with a catch-light, under a heavy arched upper-lid
  // line with a lash flick; the lower lid pushed up by the cheek; a clear lid crease, laugh crinkles at the outer corner
  tiboSquint(g, rx, h, th, side, look = [0, 0], open = 1) {
    const inner = [-side * rx, -h * 0.05], outer = [side * rx, h * 0.15];
    const top = quad(inner, [-side * rx * 0.05, h * (1.2 + 1.6 * open)], outer, 28);
    const bot = quad(inner, [side * rx * 0.12, -h * (0.4 + 0.75 * open)], outer, 28);
    const reg = top.concat(bot.slice().reverse());
    g.save(); pathOf(g, reg); g.clip();
    g.fillStyle = '#f7ede1'; g.fillRect(-rx * 1.3, -h * 3, rx * 2.6, h * 6);
    const ix = look[0] * rx * 0.28 - side * rx * 0.02, iy = h * 0.45 + look[1] * h * 0.3;
    const ir = h * 1.75;
    const grd = g.createLinearGradient(0, iy + ir, 0, iy - ir);
    grd.addColorStop(0, '#1a0e09'); grd.addColorStop(0.5, '#3a2215'); grd.addColorStop(1, '#7a4c2c');
    ellipse(g, ix, iy, ir * 0.95, ir, grd);
    ellipse(g, ix, iy + h * 0.05, ir * 0.45, ir * 0.48, '#0b0503');
    ellipse(g, ix - side * ir * 0.38, iy + ir * 0.32, ir * 0.24, ir * 0.22, 'rgba(255,255,255,0.97)');
    ellipse(g, ix + side * ir * 0.35, iy - ir * 0.3, ir * 0.1, ir * 0.09, 'rgba(255,255,255,0.8)');
    g.globalAlpha = 0.32; stroke(g, top.map(([x, y]) => [x, y - h * 0.35]), h * 0.7, '#3e1e12'); g.globalAlpha = 1;
    g.restore();
    // the upper-lid line (thickest toward the outer corner) and its lash flick
    stroke(g, top.map(([x, y]) => [x, y + th * 0.3]), (t) => th * (0.45 + 0.55 * Math.pow(side > 0 ? t : 1 - t, 0.5)), INK);
    const oc = top[side > 0 ? top.length - 1 : 0];
    stroke(g, [oc, [oc[0] + side * rx * 0.2, oc[1] + h * 0.35], [oc[0] + side * rx * 0.34, oc[1] + h * 0.3]], taper(0.15, 0.85, th * 0.8), INK);
    stroke(g, bot.map(([x, y]) => [x, y - th * 0.12]), bell(th * 0.42, 0.15), 'rgba(40,20,14,0.8)');
    // the lid crease (a clear second line), the cheek fold under the eye
    stroke(g, quad([inner[0] * 0.62, h * 2.6], [-side * rx * 0.02, h * 4.0], [outer[0] * 1.02, h * 2.2], 22), bell(th * 0.36, 0.12), 'rgba(92,48,34,0.72)');
    stroke(g, quad([-side * rx * 0.55, -h * 1.45], [side * rx * 0.08, -h * 2.2], [side * rx * 0.92, -h * 1.15], 20), bell(th * 0.3, 0.1), 'rgba(122,68,52,0.5)');
  }
  // the sheet's brows: heavy, dark, ~7 cm long, the inner end blunt and thickest, arching a little to a thin tail
  tiboBrow(g, side, bk, col = '#20120b') {
    const L = 0.07, T = 0.0145;
    const N = 22, top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;                                   // 0 inner … 1 outer
      const x = side * (-L * 0.45 + L * u);
      const arch = 0.0055 * Math.sin(Math.PI * Math.min(1, u * 1.25)) - 0.004 * u * u;
      const ang = -bk * 0.007 * (1 - u) + bk * 0.002 * u;   // bk > 0: inner ends drop (angry), < 0 rise (worried)
      const zc = arch + ang;
      const w = T * (1 - 0.72 * Math.pow(u, 1.3)) * Math.min(1, 0.55 + u * 6);
      top.push([x, zc + w * 0.55]); bot.push([x, zc - w * 0.45]);
    }
    poly(g, top.concat(bot.reverse()), col);
    // hair flicks along the top edge
    g.globalAlpha = 0.85;
    for (let k = 0; k < 9; k++) {
      const u = 0.04 + k * 0.1;
      const i = Math.round(u * N), p = top[i];
      stroke(g, [[p[0], p[1] - 0.002], [p[0] + side * 0.003, p[1] + 0.0022 * (1 - u)]], taper(0.2, 0.8, 0.0016), col);
    }
    g.globalAlpha = 1;
  }
  // THE GRIN (the sheet): ~9 cm wide, corners up; a D-shaped opening (deep in the middle, still open near the corners)
  // filled by a full row of upper teeth, a dark band, a hint of the lower teeth; a thin warm upper lip, a full pink
  // lower lip; corner creases. Bold enough to read at 3 m.
  tiboGrin(g, w, open, th, soft = false) {
    const cu = w * 0.3, dip = w * (soft ? 0.2 : 0.24);
    const h = w * (soft ? 0.36 : 0.52) * clamp(open, 0.2, 1.6);
    const N = 36, topE = [], botE = [];
    for (let i = 0; i <= N; i++) {
      const x = -w + (2 * w * i) / N, u = x / w;
      const yt = cu - dip * (1 - u * u);
      topE.push([x, yt]);
      botE.push([x, yt - h * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)), 0.62)]);
    }
    const reg = topE.concat(botE.slice().reverse());
    // the lower lip under the opening, and its highlight
    const lip = botE.map(([x, y]) => [x * 0.9, y - w * 0.16 * Math.pow(Math.max(0, 1 - (x / w) ** 2), 0.8)]);
    poly(g, botE.concat(lip.slice().reverse()), 'rgba(198,108,96,0.92)');
    stroke(g, lip.map(([x, y]) => [x * 0.8, y + w * 0.06]), bell(w * 0.035, 0.05), 'rgba(255,212,196,0.45)');
    stroke(g, lip, bell(th * 0.55, 0.1), 'rgba(110,48,38,0.6)');
    g.save(); pathOf(g, reg); g.fillStyle = '#3e1013'; g.fill(); g.clip();
    // lower teeth (a hint), upper teeth (a full row)
    poly(g, botE.concat(botE.slice().reverse().map(([x, y]) => [x * 0.97, y + h * 0.26 * Math.sqrt(Math.max(0, 1 - (x / w) ** 2))])), 'rgba(222,208,192,0.8)');
    const band = h * (soft ? 0.72 : 0.62) + w * 0.04;
    const tb = topE.map(([x, y]) => [x, y + 0.002]).concat(topE.slice().reverse().map(([x, y]) => [x, y - band * (0.45 + 0.55 * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)))]));
    poly(g, tb, '#f8f3e8');
    g.strokeStyle = 'rgba(150,120,110,0.45)'; g.lineWidth = w * 0.022;
    for (const sgn of [-1, 1]) for (const f of [0, 0.19, 0.37, 0.54, 0.7, 0.84]) {
      if (f === 0 && sgn < 0) continue;
      const x = sgn * f * w, yT = cu - dip * (1 - f * f);
      g.beginPath(); g.moveTo(x, yT + 0.001); g.lineTo(x * 0.99, yT - band * (0.9 - 0.4 * f)); g.stroke();
    }
    g.globalAlpha = 0.35; stroke(g, topE.map(([x, y]) => [x, y - band * (0.45 + 0.55 * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)))]), w * 0.06, '#2a0a0c'); g.globalAlpha = 1;
    g.restore();
    // the upper lip: a thin warm band over the teeth, then a bold ink line round the opening
    stroke(g, topE.map(([x, y]) => [x * 0.96, y + w * 0.045]), bell(w * 0.05, 0.05), 'rgba(190,104,90,0.55)');
    stroke(g, topE, (t) => th * (0.7 + 0.5 * Math.sin(Math.PI * t)));
    stroke(g, botE, (t) => th * (0.35 + 0.65 * Math.sin(Math.PI * t)), 'rgba(33,17,13,0.9)');
    // corner creases
    for (const sg of [-1, 1]) stroke(g, quad([sg * w * 0.96, cu - w * 0.02], [sg * w * 1.12, cu + w * 0.05], [sg * w * 1.14, cu + w * 0.2], 10), taper(0.2, 0.8, th * 0.9), INK);
  }
  // v5b: painted cel shadows (the sheet: one warm shadow tone, crisp shapes; key light from his right, so his left
  // (+x) side carries the shadow) into the shade mask — the shader gives them the true cel shade colour
  tiboShade(grin) {
    const g = this.sg, k = 0.5;
    if (!g) return;
    const P = (x, z) => { const [X, Y] = this.P(x, z); return [X * k, Y * k]; };
    const fill = (pts, a = 1) => {
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.beginPath();
      pts.forEach(([x, z], i) => { const w = 0.0012 * Math.sin(i * 2.7 + x * 300); const [X, Y] = P(x + w, z + w * 0.6); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
      g.closePath(); g.fill();
    };
    const curve = (a, b, c, n = 10) => quad(a, b, c, n);
    // the side plane of the face on his left: temple → down the cheek (the cheekbone stays lit) → along the jaw → round
    // under the chin to the other side
    const inner = [[0.083, 0.085], [0.079, 0.05], [0.083, 0.02], [0.094, -0.012], ...curve([0.086, -0.026], [0.066, -0.04], [0.062, -0.07], 8),
      [0.072, -0.095], [0.07, -0.118], ...curve([0.06, -0.135], [0.035, -0.158], [0.0, -0.162], 8), [-0.03, -0.16], [-0.058, -0.149], [-0.082, -0.128], [-0.1, -0.11]];
    fill([...inner, [-0.13, -0.11], [-0.13, -0.25], [0.2, -0.25], [0.2, 0.09]]);
    // the lit side: a narrow wedge under the cheekbone, the jaw corner
    fill([...curve([-0.08, -0.03], [-0.07, -0.04], [-0.064, -0.062], 8), [-0.069, -0.063], [-0.078, -0.045], [-0.086, -0.032]], 0.85);
    // the nose: down its shadow side, round under the round tip, the wings
    fill([[0.0045, 0.004], [0.0085, -0.012], [0.0125, -0.03], [0.0165, -0.04], [0.0215, -0.046], [0.016, -0.034], [0.012, -0.016], [0.009, 0.004]]);
    fill([...curve([-0.012, -0.052], [0.0, -0.062], [0.016, -0.05], 10), [0.022, -0.052], [0.02, -0.058], ...curve([0.012, -0.061], [0.0, -0.066], [-0.012, -0.059], 8)]);
    fill([[0.014, -0.041], [0.024, -0.044], [0.026, -0.052], [0.02, -0.057], [0.017, -0.05]]);
    fill([[-0.014, -0.047], [-0.02, -0.05], [-0.018, -0.056], [-0.013, -0.054]]);
    // the eye sockets above the upper lids (under the brows), deepest at the inner corners
    for (const sd of [1, -1]) {
      const x0 = sd * 0.05;
      fill([[x0 - sd * 0.026, 0.006], ...curve([x0 - sd * 0.022, 0.024], [x0, 0.024], [x0 + sd * 0.026, 0.019], 8), [x0 + sd * 0.028, 0.014],
        ...curve([x0 + sd * 0.012, 0.016], [x0 - sd * 0.006, 0.019], [x0 - sd * 0.02, 0.008], 6)], sd > 0 ? 1 : 0.9);
    }
    // the smile folds: the cheek mass pushed up by the grin throws a shadow onto the mouth side of the fold
    const deep = grin ? 1 : 0.55;
    for (const sd of [1, -1]) {
      const w = (sd > 0 ? 0.0075 : 0.005) * deep;
      fill([...curve([sd * 0.026, -0.05], [sd * 0.05, -0.062], [sd * 0.058, -0.096], 10),
        ...curve([sd * (0.058 - w), -0.09], [sd * (0.047 - w), -0.062], [sd * 0.026, -0.054], 10).slice(1)]);
    }
    // under the lower lip (the chin crease) and the cleft between nose and lip on the shadow side
    fill([...curve([-0.024, -0.118], [0.0, -0.13], [0.026, -0.117], 10), [0.024, -0.124], ...curve([0.012, -0.132], [0.0, -0.134], [-0.02, -0.124], 6)]);
    fill([[0.002, -0.06], [0.007, -0.061], [0.008, -0.072], [0.003, -0.071]], 0.8);
    // the temples at the hairline on the shadow side
    fill([[0.068, 0.11], [0.08, 0.07], [0.083, 0.085], [0.09, 0.12]]);
  }
  tibo(st) {
    const g0 = this.g;
    const eye = st.eye ?? 'smile', mouthK = st.mouth ?? 'grin';
    const EX = 0.05, EZ = 0.002;
    g0.drawImage(this.stubble, 0, 0);
    const grinning = mouthK === 'grin' || mouthK === 'laugh';
    this.tiboShade(grinning || mouthK === 'smile');
    // cheeks: a warm flush on the cheekbones, pushed up when he grins
    for (const sd of [1, -1]) this.blush(sd * 0.072, grinning ? -0.03 : -0.038, 0.026, 0.016, (st.blush ?? 0.25), false, '226,128,118');
    const brow = st.brow ?? 0;
    const browE = { determined: -0.6, angry: -1.2, worried: 0.9, shock: 0.6, wide: 0.35, smug: -0.15 }[eye] ?? 0;
    const bk = -(brow !== 0 ? brow : browE);     // tiboBrow: + drops the inner ends
    const bu = st.browUp ?? 0;
    for (const side of [1, -1]) {
      this.at(EX * side, EZ, (g) => {
        const th = 0.006;
        const o = { rx: 0.025, rz: 0.0158, side, look: st.look ?? [0, 0], blink: st.blink ?? 0, iris: '#24150e', irisLo: '#7a4c2c', th: th * 1.15, irisR: 0.8 };
        const bl = clamp(st.blink ?? 0);
        if (eye === 'smile') {
          if (bl > 0.6) this.eyeArc(g, 0.044, 0.006, th * 1.05, side, 0, true);
          else this.tiboSquint(g, 0.0285, 0.0056, th * 1.35, side, st.look ?? [0, 0], 1 - bl);
        } else if (eye === 'happy') this.eyeArc(g, 0.044, 0.0085, th * 1.1, side, 0);
        else if (eye === 'closed') this.eyeArc(g, 0.042, 0.006, th * 0.95, side, 0, true);
        else if (eye === 'squeeze') this.eyeSqueeze(g, 0.036, 0.028, th * 1.15, side);
        else if (eye === 'shock') this.eyeShock(g, 0.019, 0.021, th);
        else if (eye === 'spiral') this.eyeSpiral(g, 0.02, th * 0.9, side);
        else if (eye === 'sleepy') this.eyeOpen(g, { ...o, lid: 0.55, lower: 0.1 });
        else if (eye === 'smug') this.eyeOpen(g, { ...o, lid: 0.45, lower: 0.25, look: st.look ?? [-0.5, -0.1] });
        else if (eye === 'determined') this.eyeOpen(g, { ...o, lid: 0.25, tilt: 0.3, lower: 0.15 });
        else if (eye === 'angry') this.eyeOpen(g, { ...o, lid: 0.3, tilt: 0.6, lower: 0.15, irisR: 0.66 });
        else if (eye === 'worried') this.eyeOpen(g, { ...o, lid: 0.1, tilt: -0.35 });
        else if (eye === 'wide') this.eyeOpen(g, { ...o, wide: true, rz: 0.019, rx: 0.021 });
        else this.eyeOpen(g, { ...o, lower: 0.12 });
        // laugh crinkles at the outer corner when smiling / laughing
        if (eye === 'smile' || eye === 'happy' || (grinning && eye !== 'shock' && eye !== 'wide')) {
          for (let k = 0; k < 3; k++) {
            const a = -0.6 + k * 0.42;
            const x0 = side * 0.026, z0 = 0.0 + k * 0.001;
            stroke(g, [[x0, z0], [x0 + side * 0.011 * Math.cos(a), z0 + 0.011 * Math.sin(a)]], taper(0.2, 0.8, 0.0018), 'rgba(110,62,48,0.7)');
          }
        }
      });
      // the brows on the brow ridge
      this.at(EX * side - side * 0.002, EZ + 0.028 + 0.009 * bu - (eye === 'smile' ? 0.002 : 0), (g) => this.tiboBrow(g, side, bk));
    }
    // nose (the shape is geometry): a soft accent down the bridge on his right, the round tip with its highlight,
    // nostrils, the crease round each wing
    this.at(0, 0, (g) => {
      // (the shadow side of the nose and the shadow under the tip are painted cel shadows — tiboShade)
      ellipse(g, -0.003, -0.037, 0.0034, 0.0026, 'rgba(255,246,236,0.75)');      // the catch-light on the round tip
      stroke(g, quad([-0.0095, -0.0505], [0, -0.0548], [0.0095, -0.0505]), taper(0.3, 0.3, 0.0016), 'rgba(110,56,42,0.4)');
      for (const sd of [1, -1]) {
        ellipse(g, sd * 0.0072, -0.0535, 0.0028, 0.0013, 'rgba(70,30,24,0.55)', sd * 0.25);
        stroke(g, quad([sd * 0.0175, -0.044], [sd * 0.0225, -0.0485], [sd * 0.018, -0.0545]), taper(0.25, 0.35, 0.0016), 'rgba(120,64,48,0.32)');
      }
    });
    // smile lines (nose wings → past the mouth corners), deeper with the grin
    const sl = grinning ? 1 : mouthK === 'smile' || mouthK === 'smirk' ? 0.6 : 0.25;
    for (const side of [1, -1]) this.at(0, 0, (g) => stroke(g, quad([side * 0.024, -0.05], [side * 0.05, -0.064], [side * 0.061, -0.098]), taper(0.2, 0.45, 0.0026 * sl + 0.0008), `rgba(120,66,52,${0.32 + 0.38 * sl})`));
    const soft = mouthK === 'smile';
    if (mouthK === 'grin' || soft) this.at(0, -0.088, (g) => this.tiboGrin(g, soft ? 0.038 : 0.043, (st.open ?? 1) * (soft ? 0.75 : 1), 0.0036, soft));
    else this.at(0, -0.088, (g) => this.mouth(g, mouthK, { w: 0.048, gh: 0.027, teethH: 0.0125, open: st.open ?? 1, th: 0.0032, side: -1, teeth: mouthK === 'laugh' || mouthK === 'shout' || mouthK === 'yawn', lowerTeeth: true, inside: '#5a1c1f', tongue: '#d7746f' }));
    this.sweat(-0.098, 0.05, 0.012, st.sweat ?? 0);
    // the crease above the chin
    if (grinning || soft) this.at(0, -0.122 - 0.008 * clamp((st.open ?? 1) - 1, 0, 1), (g) => stroke(g, quad([-0.02, 0.002], [0, -0.0035], [0.02, 0.002]), bell(0.0024, 0.2), 'rgba(140,80,62,0.45)'));
  }
}
