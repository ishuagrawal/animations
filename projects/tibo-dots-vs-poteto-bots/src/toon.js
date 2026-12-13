// TOON — the cartoon-effects kit for the crews' fights, teases and stare-downs, painted Ōkami-style
// (cream washi puffs with sumi-e spiral curls and dry-brush ink rims, spiky starbursts, ink swooshes).
//
//   const T = buildToon(scene)              // the atlas is painted once; one pooled batch + occluders
//   T.update(t, list, camera?)              // list = this frame's effect instances (anything unlisted is hidden)
//   T.grey = 0..1                           // optional ink-wash grey-out of every effect (the curse)
//   T.stats → { particles, occluders, ms }  // last layout
//
// Every look is a pure function of the instance's fields (frames render out of order). Positions are
// world metres ([x,y,z] or a Vector3), `age` = seconds since the effect started, `seed` an int. The
// billboards are laid out at render time against the camera actually used (a chained
// scene.onBeforeRender), so calling update() from frame(t) — before the camera is placed — is fine;
// `camera` is accepted but not needed. Effects with age < 0 draw nothing.
//
// ── Effects (defaults after =) ─────────────────────────────────────────────────────────────────────
//  brawl  { c, r=0.7, age, dur=2.6, k=1, hits=[], seed=1, roll=[0,0], bits=[], lift=0.8·r, bitsK=1,
//           puffs=30, windows=1 }
//         The Looney-Tunes dust-ball fight. c = the GROUND point under the ball (its centre floats at
//         c.y + lift). ~30 ink-rimmed spiral puffs on a churning, pumping shell, animated on twos; a
//         darker back wall behind the fighters; depth occluders so whatever tumbles inside is hidden
//         (ink outlines too) where a puff covers it. Puffs on the camera side shrink in and out
//         ("windows", 0 = solid) so the fighters glimpse through — keep them within ~0.6·r of the
//         centre, or push a body past r for a moment to have it poke out. Ink swooshes whip round the
//         silhouette, a dust skirt sits on the ground, and a rolling ball streams a trail behind it.
//         roll = ground velocity m/s ([dx,dz]): its direction sets which way the shell rolls, its
//         length the spin rate and the trail ([0,0] = boil in place). hits = ages of the blows: each
//         flashes a spiky star (alternating gold / white, ink rim, white core) + ring + speed wedges on
//         the camera side, bursts puffs out, throws little stars, and kicks the pump. bits = props flung
//         out on the blows (bit i leaves on hits[i % hits.length], or spread over dur without hits);
//         they fly, bounce once and lie on the ground while the effect is listed — even at k = 0, so
//         keep listing it after the clear to leave the beret lying there (bitsK fades them):
//         'beret' 'glasses' 'bowtie' 'cardboard'/'card'/'scrap' 'star' 'sock'.
//         k: while age < dur/2 a rising k = the cloud bursts into being (puffs pop out of the centre
//         with overshoot, behind an opening BAM star); once age ≥ dur/2 a falling k = it clears (the
//         front and top puffs go first, everything shrinks and spreads, the back wall goes, the skirt
//         lingers). A typical life: k = smooth(0, .22, age) · (1 − smooth(dur − .8, dur − .15, age)).
//  pile   same fields (r=0.6, puffs=26, bodies=7) — a dog-pile: a dome on the ground with tiny
//         limbless crew bodies (bots: squircle/blob/teardrop/tablet/poteto/bean; dots: Alfred/Felipe/
//         Todd/Iggy) hopping on top and ducking in and out; plus hits, swooshes, bits and the skirt.
//  impact { c, age, size=0.5, color='white', seed?, push=0.5·size, glow=1, ringK=1 }  ~0.45 s. Two
//         spiky stars alternating on twos (ink-tipped spikes, white core), a crisp ring (thick, then
//         thin), an additive flash, 4 dust puffs kicked sideways/down and 9 radial speed wedges.
//         color 'white' | 'gold' | 'cyan' | 'red' | 'pink' | 'green' | hex | [r,g,b] linear. push =
//         metres toward the camera so it sits in front of the two bodies that collide.
//  dust   { c, age, size=0.35, dir=[1,0], seed? }  ~0.8 s landing / skid dust. c = ground point. 7
//         puffs rolling along dir (their spirals turn the way they roll on screen), rising, growing,
//         then shrinking away; two little ones skitter ahead.
//  speed  { from, to, age=0, k=1, width=0.25, n=7, seed? }  a fan of ink and white-wind streaks along
//         from→to (heads at `to`, dry-brush tails toward `from`), spread across `width` (screen-
//         perpendicular), re-drawn on twos. k = opacity.
//  emote  { c, kind, age, size=0.22, seed?, k=1, push=0.7·size }  c = the TOP of the head; size ≈ the
//         symbol height. Springy pop-in (overshoot) + bob, pushed toward the camera so it never sinks
//         into the head. kinds: surprise (!) · question (?) · anger (red vein mark, throbbing) · sweat
//         (the big drop + drops flying off) · heart · note · zzz · sparkle · gloom (hanging lines + a
//         dark cloud + drizzle) · steam (puffs jetting off both sides) · shock (radial spikes round
//         the head) · laugh (bouncing curved marks either side) · dizzy (stars + a bird circling the
//         head, depth-tested so they pass behind it). k = opacity (fade out).
//  lightning { a, b, age, k=1, seed? }  the stare-down bolt between two eyes: irregular zig-zag
//         re-jagged on twos, black ink rim + cyan glow + white core, 1–3 short forks, sparks at both
//         eyes and a clash star that wanders round the middle; it flickers (and blanks now and then).
//  flash  { c, age, size=0.4, color='white', life=0.4 }  additive glow + a pair of 4-point glints.
//
// Readable size: an effect's whole layout (sizes AND offsets about its anchor) is scaled up if it would
// be smaller than a fraction of the screen height (brawl/pile 13 %, impact 7 %, dust 6 %, emote 5.5 %,
// flash 5 %) and down if huge (emote ≤ 22 %, impact ≤ 45 %). Per-instance minScr / maxScr override it.
// Thin things (speed lines, bolts, wedges) keep a minimum on-screen width.
//
// Rendering: one InstancedBufferGeometry quad batch on layer 1 (colour only — no post ink pass), every
// particle sorted back-to-front, premultiplied alpha with additive glows in the same batch,
// renderOrder 9, depth-tested (never depth-writing); plus an InstancedMesh of camera-facing discs on
// layer 2 (colorWrite off) that writes depth in the line pass only, so ink outlines of anything behind
// a puff or a star don't draw over it. All textures come from one 4096×1.6k canvas atlas painted with
// tapered, pressure-varying, dry-brush strokes; the ink rims are painted in. Cost: ~0.25 ms CPU
// layout with ~30 live effects, ~1 ms GPU at 1080p×SS2 for a full-frame brawl.
import * as THREE from 'three';
import { clamp, lerp, smooth, hash, rng, TAU } from './kit.js';

const MAX = 6000, MAXO = 900;

// ================================================================== brush painting
const INK = '#14100c', INKB = '#45301f';
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let TW = 256, TH = 256;            // the tile being painted (layers are made at this size)
function frameOf(pts) {
  const n = pts.length, N = [], S = [0];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    N.push([-ty / l, tx / l]);
    if (i) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { N, S, L: S[n - 1] || 1 };
}
// a tapered brush stroke: a filled ribbon whose width follows wf(u ∈ 0..1), then optional dry-brush
// streaks erased along it (the "flying white" of a fast stroke). Draw on a layer (see `lay`).
function brush(s, pts, wf, col, dry = 0, R = rng(3), dryFrom = 0.4) {
  const { N, S, L } = frameOf(pts), n = pts.length;
  s.fillStyle = col;
  s.beginPath();
  for (let i = 0; i < n; i++) { const w = wf(S[i] / L) / 2; const x = pts[i][0] + N[i][0] * w, y = pts[i][1] + N[i][1] * w; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  for (let i = n - 1; i >= 0; i--) { const w = wf(S[i] / L) / 2; s.lineTo(pts[i][0] - N[i][0] * w, pts[i][1] - N[i][1] * w); }
  s.closePath(); s.fill();
  if (dry <= 0) return;
  s.save(); s.globalCompositeOperation = 'destination-out'; s.lineCap = 'round';
  const nb = Math.round(5 + dry * 16);
  for (let k = 0; k < nb; k++) {
    const off = (R() - 0.5) * 0.92;
    const u0 = dryFrom + R() * (1 - dryFrom) * 0.85, u1 = Math.min(1.02, u0 + 0.06 + R() * 0.45);
    s.strokeStyle = `rgba(0,0,0,${0.55 + 0.45 * R()})`;
    s.lineWidth = Math.max(0.8, wf(Math.min(1, (u0 + u1) / 2)) * (0.04 + 0.08 * R()) * (0.6 + dry));
    s.beginPath(); let on = false;
    for (let i = 0; i < n; i++) {
      const u = S[i] / L; if (u < u0 || u > u1) continue;
      const w = wf(u) * off; const x = pts[i][0] + N[i][0] * w, y = pts[i][1] + N[i][1] * w;
      on ? s.lineTo(x, y) : (s.moveTo(x, y), on = true);
    }
    s.stroke();
  }
  s.restore();
}
// paint on a fresh transparent layer, then composite (dry-brush erasing never cuts what lies beneath)
function lay(g, w, h, fn, alpha = 1) { const c = mk(w, h); fn(c.getContext('2d')); g.globalAlpha = alpha; g.drawImage(c, 0, 0); g.globalAlpha = 1; }
// a paper halo behind a glyph so it reads over sky, grass or a body
function haloed(g, w, h, px, col, fn) {
  const a = mk(w, h); fn(a.getContext('2d'));
  const b = mk(w, h), bg = b.getContext('2d');
  for (let i = 0; i < 20; i++) { const t = (i / 20) * TAU; bg.drawImage(a, Math.cos(t) * px, Math.sin(t) * px); }
  bg.globalCompositeOperation = 'source-in'; bg.fillStyle = col; bg.fillRect(0, 0, w, h);
  g.drawImage(b, 0, 0); g.drawImage(a, 0, 0);
}
const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
const taper = (u, a = 0.12, b = 0.16, e = 0.7) => Math.pow(clamp(Math.min(u / a, (1 - u) / b)), e);
// a lumpy closed outline as a function of angle
function lumpFn(cx, cy, R, harm, sx = 1, sy = 1) {
  return (a) => { let r = 1; for (const [k, A, ph] of harm) r += A * Math.sin(k * a + ph); return [cx + Math.cos(a) * R * r * sx, cy + Math.sin(a) * R * r * sy]; };
}
const sampleFn = (f, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => f(lerp(a0, a1, i / n)));
// ink rim along a closed outline f(angle): a few overlapping tapered strokes, thick on the shadow side
// (lower right, canvas y down), thin and broken on the lit upper left
function inkRim(g, w, h, f, o) {
  const R = o.R, segs = o.segs ?? [[-0.4, 2.5], [2.25, 4.45], [4.75, 6.1]];
  lay(g, w, h, (s) => {
    for (const [a0, a1] of segs) {
      const pts = sampleFn(f, a0, a1, 90), ph = R() * 9;
      const wf = (u) => { const a = lerp(a0, a1, u); const p = 0.42 + 0.78 * Math.pow(Math.max(0, Math.cos(a - (o.thick ?? 0.8))), 1.3); return o.w * p * taper(u, 0.1, 0.14, 0.75) * (0.88 + 0.24 * Math.sin(a * 5 + ph)); };
      brush(s, pts, wf, o.col ?? INK, o.dry ?? 0.5, R, 0.25);
    }
  });
}
// cream fill with a painted lower shade (ragged boundary) and washi mottling, clipped to the outline
function paintFill(g, pts, lit, shade, R, litShift = 0.14, Rr = 100, cx = 0, cy = 0) {
  path(g, pts); g.fillStyle = shade; g.fill();
  g.save(); path(g, pts); g.clip();
  const lf = lumpFn(cx - Rr * 0.06, cy - Rr * litShift, Rr * 0.97, [[7, 0.025, R() * TAU], [11, 0.018, R() * TAU], [17, 0.01, R() * TAU], [3, 0.03, R() * TAU]]);
  path(g, sampleFn(lf, 0, TAU, 140)); g.fillStyle = lit; g.fill();
  // brushy shade strokes along the boundary (the wash that ran)
  g.globalAlpha = 0.35;
  lay(g, TW, TH, (s) => {
    for (let k = 0; k < 3; k++) { const a0 = 0.2 + R() * 0.6, a1 = a0 + 1.4 + R() * 0.8; const pts = sampleFn(lumpFn(cx, cy, Rr * (0.86 - k * 0.05), [[5, 0.02, R() * 6]]), a0, a1, 50); brush(s, pts, (u) => Rr * 0.07 * taper(u, 0.3, 0.3, 1), shade, 0.8, R, 0); }
  });
  g.globalAlpha = 1;
  for (let i = 0; i < 70; i++) {
    const x = cx + (R() - 0.5) * Rr * 2, y = cy + (R() - 0.5) * Rr * 2, rr = Rr * (0.03 + R() * 0.12);
    g.fillStyle = R() < 0.5 ? `rgba(150,120,80,${0.025 + 0.035 * R()})` : `rgba(255,253,245,${0.05 + 0.06 * R()})`;
    g.beginPath(); g.ellipse(x, y, rr, rr * (0.4 + R() * 0.6), R() * 3, 0, TAU); g.fill();
  }
  // fibres
  g.strokeStyle = 'rgba(140,115,80,0.08)'; g.lineWidth = 1;
  for (let i = 0; i < 30; i++) { const x = cx + (R() - 0.5) * Rr * 2, y = cy + (R() - 0.5) * Rr * 2, a = R() * 6.28; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * Rr * 0.1, y + Math.sin(a) * Rr * 0.1 + 3, x + Math.cos(a) * Rr * 0.22, y + Math.sin(a) * Rr * 0.22); g.stroke(); }
  g.restore();
}
// the Ōkami curl: a spiral that thickens as it unwinds, flicking out toward the rim
function spiral(g, w, h, cx, cy, r1, turns, dir, a0, w0, w1, col, R) {
  lay(g, w, h, (s) => {
    const pts = [];
    for (let i = 0; i <= 140; i++) { const u = i / 140, a = a0 + dir * u * turns * TAU, r = r1 * (0.06 + 0.94 * Math.pow(u, 0.85)); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    brush(s, pts, (u) => (w0 + (w1 - w0) * Math.pow(u, 0.9)) * taper(u, 0.04, 0.1, 0.6), col, 0.45, R, 0.55);
  });
}

// ------------------------------------------------------------------ the painters
function pPuff(g, w, h, R, o) {
  const cx = w / 2, cy = h / 2 + h * 0.01, Rr = w * 0.385 * (o.scale ?? 1);
  const harm = [[3, 0.03, R() * TAU], [5, 0.022, R() * TAU], [2, 0.035, R() * TAU], [8, 0.008, R() * TAU]];
  const f = lumpFn(cx, cy, Rr, harm, 1.0, o.sy ?? 0.97);
  const pts = sampleFn(f, 0, TAU, 160);
  paintFill(g, pts, o.lit, o.shade, R, 0.16, Rr, cx, cy);
  // paper glow just inside the lit rim
  lay(g, w, h, (s) => brush(s, sampleFn(lumpFn(cx, cy, Rr * 0.86, harm), 3.5, 4.9, 40), (u) => Rr * 0.07 * taper(u, 0.3, 0.4, 1), 'rgba(255,253,246,0.85)', 0.7, R, 0), 0.9);
  if (o.curl === 'spiral') spiral(g, w, h, cx + Rr * 0.1, cy + Rr * 0.12, Rr * 0.56, o.turns ?? 1.6, o.dir ?? 1, o.a0 ?? 2.2, Rr * 0.025, Rr * 0.095, o.curlCol ?? INK, R);
  else if (o.curl === 'hook') spiral(g, w, h, cx + Rr * 0.2 * (o.dir ?? 1), cy + Rr * 0.22, Rr * 0.46, 0.95, o.dir ?? 1, (o.dir ?? 1) > 0 ? 3.0 : 0.1, Rr * 0.03, Rr * 0.1, o.curlCol ?? INK, R);
  inkRim(g, w, h, f, { R, w: Rr * (o.rimW ?? 0.135), thick: 0.9, dry: 0.4, col: o.rimCol ?? INK, segs: o.segs });
}
function pPuffDouble(g, w, h, R, o) {
  // two overlapping lobes: the small one behind (top left), the big one in front
  const draw = (cx, cy, Rr, curl) => {
    const harm = [[3, 0.03, R() * TAU], [5, 0.02, R() * TAU]];
    const f = lumpFn(cx, cy, Rr, harm);
    paintFill(g, sampleFn(f, 0, TAU, 140), o.lit, o.shade, R, 0.16, Rr, cx, cy);
    if (curl) spiral(g, w, h, cx + Rr * 0.12, cy + Rr * 0.1, Rr * 0.55, 1.5, -1, 0.6, Rr * 0.02, Rr * 0.09, o.curlCol ?? INK, R);
    inkRim(g, w, h, f, { R, w: Rr * 0.13, thick: 0.9, dry: 0.45 });
  };
  draw(w * 0.36, h * 0.38, w * 0.22, false);
  draw(w * 0.56, h * 0.57, w * 0.3, true);
}
// spiky impact star (white fill so it can be tinted), each spike inked as two strokes meeting in a point
function pStar(g, w, h, R, n, inner) {
  const cx = w / 2, cy = h / 2, Rr = w * 0.46;
  const pts = [];
  const a0 = R() * TAU;
  for (let i = 0; i < n * 2; i++) {
    const a = a0 + (i / (n * 2)) * TAU + (R() - 0.5) * 0.12;
    const r = i % 2 ? Rr * inner * (0.82 + 0.3 * R()) : Rr * (0.62 + 0.38 * R());
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  path(g, pts); g.fillStyle = '#ffffff'; g.fill();
  // a pale inner band toward the tips (paint, not gradient)
  g.save(); path(g, pts); g.clip();
  const inn = pts.map(([x, y]) => [cx + (x - cx) * 0.62, cy + (y - cy) * 0.62]);
  g.globalAlpha = 0.0; path(g, inn); g.fill(); g.globalAlpha = 1;
  g.fillStyle = 'rgba(205,205,205,1)';
  for (let i = 0; i < n * 2; i += 2) {   // shade one flank of each spike (cel shading)
    const p = pts[i], q = pts[(i + 1) % (n * 2)];
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.closePath();
    g.globalAlpha = 0.45; g.fill(); g.globalAlpha = 1;
  }
  path(g, inn); g.fillStyle = '#ffffff'; g.fill();
  g.restore();
  lay(g, w, h, (s) => {
    for (let i = 0; i < n * 2; i++) {
      const p = pts[i], q = pts[(i + 1) % (n * 2)];
      const tipFirst = i % 2 === 0;          // p is a tip → stroke from the valley q to the tip p
      const A = tipFirst ? q : p, B = tipFirst ? p : q;
      const seg = Array.from({ length: 13 }, (_, j) => [lerp(A[0], B[0], j / 12), lerp(A[1], B[1], j / 12)]);
      brush(s, seg, (u) => w * 0.028 * Math.pow(1 - u, 0.8) * (u < 0.05 ? 0.8 + 4 * u : 1) + 1.2, INK, 0.35, R, 0.5);
    }
  });
}
function pCore(g, w, h, R) {
  const cx = w / 2, cy = h / 2;
  g.save(); g.filter = `blur(${w * 0.025}px)`;
  const pts = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.2, r = i % 2 ? w * 0.18 : w * (0.36 + 0.08 * R()); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  path(g, pts); g.fillStyle = 'rgba(255,248,215,0.95)'; g.fill();
  g.restore();
  path(g, pts.map(([x, y]) => [cx + (x - cx) * 0.8, cy + (y - cy) * 0.8])); g.fillStyle = '#ffffff'; g.fill();
}
function pRing(g, w, h, R, thin = false) {
  const cx = w / 2, cy = h / 2, Rr = w * 0.4;
  lay(g, w, h, (s) => {
    for (let k = 0; k < 3; k++) {
      const a0 = k * 2.15 + R() * 0.3, a1 = a0 + 2.5;
      brush(s, sampleFn(lumpFn(cx, cy, Rr * (thin ? 1.02 : 1.05), [[4, 0.006, k]]), a0, a1 - (thin ? 0.5 : 0), 70), (u) => w * (thin ? 0.03 : 0.065) * taper(u, 0.12, 0.2, 0.7), INK, thin ? 0.9 : 0.5, R, 0.3);
    }
  });
  lay(g, w, h, (s) => {
    for (let k = 0; k < 3; k++) {
      const a0 = k * 2.1 + 0.4 + R() * 0.3, a1 = a0 + 2.4;
      brush(s, sampleFn(lumpFn(cx, cy, Rr * (thin ? 0.99 : 0.96), [[3, 0.006, k]]), a0, a1 - (thin ? 0.6 : 0), 70), (u) => w * (thin ? 0.035 : 0.09) * taper(u, 0.15, 0.25, 0.7), '#ffffff', thin ? 0.9 : 0.4, R, 0.3);
    }
  });
}
function pGlow(g, w, h) {
  const c = w / 2, grd = g.createRadialGradient(c, c, 0, c, c, c);
  for (let i = 0; i <= 10; i++) { const u = i / 10, a = Math.pow(1 - u, 2.4); grd.addColorStop(u, `rgba(255,255,255,${a.toFixed(3)})`); }
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}
function pSpark(g, w, h) {
  const c = w / 2;
  pGlowSmall(g, w, h, 0.45);
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2, r = i % 2 ? w * 0.045 : w * 0.48; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
  g.closePath(); g.fill();
}
function pGlowSmall(g, w, h, k) {
  const c = w / 2, grd = g.createRadialGradient(c, c, 0, c, c, c * k);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}
// speed streak: tail (left) thin and broken, head (right) round; ink with a white core in the head half
function pStreak(g, w, h, R, white, core = true) {
  const pts = Array.from({ length: 60 }, (_, i) => [w * 0.02 + (w * 0.95 * i) / 59, h / 2 + Math.sin(i * 0.11 + R()) * h * 0.02]);
  const wf = (u) => h * 0.84 * Math.pow(u, 0.7) * Math.pow(clamp((1 - u) / 0.16), 0.55) + 0.6;
  lay(g, w, h, (s) => {
    brush(s, pts, wf, INK, white ? 0.4 : 1.0, R, 0.0);
    if (white) brush(s, pts, (u) => wf(u) * 0.62, '#fbf8f0', 0.6, R, 0.0);
    else if (core) brush(s, pts.slice(30), (u) => h * 0.2 * Math.pow(u, 0.7) * taper(u, 0.2, 0.15, 0.7), 'rgba(255,253,245,0.95)', 0.3, R, 0);
  });
}
// swoosh: a crescent motion smear (fat in the middle, tapering to points), white inner band
function pSwoosh(g, w, h, R, v) {
  const cx = w * 0.5, cy = h * (1.55 + v * 0.2), Rr = h * (1.3 + v * 0.2);
  const a0 = -Math.PI / 2 - 0.85, a1 = -Math.PI / 2 + 0.85;
  const f = (a) => [cx + Math.cos(a) * Rr, cy + Math.sin(a) * Rr];
  const pts = sampleFn(f, a0, a1, 90);
  const wf = (u) => h * 0.3 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.9) + 0.5;
  lay(g, w, h, (s) => {
    brush(s, pts, wf, INK, 1.1, R, 0.0);
    const inner = sampleFn((a) => [cx + Math.cos(a) * (Rr - h * 0.05), cy + Math.sin(a) * (Rr - h * 0.05)], a0 + 0.25, a1 - 0.08, 70);
    brush(s, inner, (u) => h * 0.09 * Math.pow(Math.sin(Math.PI * u), 0.8), '#fbf8f0', 0.7, R, 0.0);
  });
  // a couple of thin trailing hairs behind the smear
  lay(g, w, h, (s) => {
    for (let k = 0; k < 3; k++) {
      const rr = Rr + h * (0.12 + 0.07 * k);
      brush(s, sampleFn((a) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr], a0 + 0.1 + k * 0.08, a0 + 0.9 - k * 0.12, 40), (u) => h * 0.035 * Math.sin(Math.PI * u), INK, 0.6, R, 0);
    }
  });
}
function pBolt(g, w, h, R, kind) {
  const pts = Array.from({ length: 40 }, (_, i) => [w * 0.08 + (w * 0.84 * i) / 39, h / 2]);
  if (kind === 'glow') {
    g.save(); g.filter = `blur(${h * 0.16}px)`;
    lay(g, w, h, (s) => brush(s, pts, (u) => h * 0.5 * taper(u, 0.12, 0.12, 0.5), 'rgba(255,255,255,0.9)'));
    g.restore(); return;
  }
  if (kind === 'ink') {
    lay(g, w, h, (s) => {
      brush(s, pts, (u) => h * 0.82 * taper(u, 0.06, 0.06, 0.45) * (0.95 + 0.05 * Math.sin(u * 13)), INK, 0.15, R, 0.3);
    });
    return;
  }
  lay(g, w, h, (s) => {
    brush(s, pts, (u) => h * 0.5 * taper(u, 0.05, 0.05, 0.45), '#79e2ff', 0.0);
    brush(s, pts, (u) => h * 0.24 * taper(u, 0.04, 0.04, 0.45), '#ffffff', 0.0);
  });
}
function pStar5(g, w, h, R) {
  const cx = w / 2, cy = h / 2 + h * 0.03, Rr = w * 0.42;
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? Rr * 0.48 : Rr; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  // round the points a little: chaikin once
  const sm = []; for (let i = 0; i < 10; i++) { const p = pts[i], q = pts[(i + 1) % 10]; sm.push([lerp(p[0], q[0], 0.12), lerp(p[1], q[1], 0.12)], [lerp(p[0], q[0], 0.88), lerp(p[1], q[1], 0.88)]); }
  path(g, sm); g.fillStyle = '#ffcf3a'; g.fill();
  g.save(); path(g, sm); g.clip();
  g.fillStyle = '#f0a21e'; g.beginPath(); g.moveTo(cx, cy); for (let i = 3; i <= 7; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#fff6c8'; g.beginPath(); g.ellipse(cx - Rr * 0.18, cy - Rr * 0.22, Rr * 0.12, Rr * 0.07, -0.6, 0, TAU); g.fill();
  g.restore();
  lay(g, w, h, (s) => { for (let i = 0; i < 10; i++) { const A = sm[(i * 2 + 1) % 20], B = sm[(i * 2 + 2) % 20], seg = [sm[i * 2], A, B]; brush(s, [seg[0], seg[1], [lerp(seg[1][0], seg[2][0], 0.5), lerp(seg[1][1], seg[2][1], 0.5)], seg[2]], (u) => w * 0.045 * (0.6 + 0.5 * Math.sin(Math.PI * u)), INK, 0.2, R, 0.5); } });
}
// -------- emote glyphs (on a paper halo)
const HALO = '#f7f0de';
function pBang(g, w, h, R) {
  haloed(g, w, h, w * 0.05, HALO, (s) => {
    const pts = Array.from({ length: 30 }, (_, i) => [w * 0.5 + Math.sin(i * 0.1) * w * 0.02, h * 0.1 + (h * 0.55 * i) / 29]);
    brush(s, pts, (u) => w * 0.24 * Math.pow(1 - u, 0.9) * taper(u, 0.06, 0.02, 0.4) + w * 0.035, INK, 0.5, R, 0.3);
    path(s, sampleFn(lumpFn(w * 0.5, h * 0.82, w * 0.075, [[3, 0.08, 1]]), 0, TAU, 30)); s.fillStyle = INK; s.fill();
  });
}
function pQuest(g, w, h, R) {
  haloed(g, w, h, w * 0.05, HALO, (s) => {
    const pts = [];
    for (let i = 0; i <= 50; i++) { const u = i / 50, a = Math.PI * 1.15 + u * Math.PI * 1.45; pts.push([w * 0.5 + Math.cos(a) * w * 0.2, h * 0.3 + Math.sin(a) * w * 0.19]); }
    const e = pts[pts.length - 1];
    for (let i = 1; i <= 20; i++) { const u = i / 20; pts.push([lerp(e[0], w * 0.5, u) - Math.sin(u * Math.PI) * w * 0.03, lerp(e[1], h * 0.66, u)]); }
    brush(s, pts, (u) => w * 0.12 * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.3))) * taper(u, 0.08, 0.06, 0.6) + w * 0.02, INK, 0.5, R, 0.4);
    path(s, sampleFn(lumpFn(w * 0.5, h * 0.84, w * 0.07, [[3, 0.08, 2]]), 0, TAU, 30)); s.fillStyle = INK; s.fill();
  });
}
// v3: the "…" typing bubble (the dots' slow morning): a cream speech bubble with an ink rim and a tail
function pBubble(g, w, h, R) {
  haloed(g, w, h, w * 0.03, HALO, (s) => {
    const e = lumpFn(w * 0.5, h * 0.44, w * 0.4, [[3, 0.03, 1.3], [5, 0.02, 0.4]], 1, 0.62);
    const pts = sampleFn(e, 0, TAU, 80);
    path(s, pts); s.fillStyle = '#f6efdf'; s.fill();
    // the tail, down-left
    s.beginPath(); s.moveTo(w * 0.3, h * 0.58); s.quadraticCurveTo(w * 0.24, h * 0.78, w * 0.14, h * 0.86); s.quadraticCurveTo(w * 0.34, h * 0.8, w * 0.44, h * 0.62); s.closePath(); s.fill();
    const rim = pts.concat([pts[0]]);
    brush(s, rim, () => w * 0.035, INK, 0.25, R, 0.6);
    brush(s, [[w * 0.3, h * 0.6], [w * 0.24, h * 0.78], [w * 0.14, h * 0.86], [w * 0.3, h * 0.79], [w * 0.44, h * 0.64]], () => w * 0.03, INK, 0.2, R, 0.6);
  });
}
// v4: the empty battery (the dots out of compute): a cream battery with an ink rim and a nub; the red sliver is
// its own tile so it can blink
function pBatt(g, w, h, R) {
  haloed(g, w, h, w * 0.03, HALO, (s) => {
    const x0 = w * 0.1, y0 = h * 0.2, bw = w * 0.72, bh = h * 0.6, r = h * 0.12;
    s.beginPath(); s.roundRect(x0, y0, bw, bh, r); s.fillStyle = '#f6efdf'; s.fill();
    s.beginPath(); s.roundRect(x0 + bw + w * 0.01, h * 0.38, w * 0.08, h * 0.24, h * 0.05); s.fillStyle = INK; s.fill();
    const rim = [];
    for (let i = 0; i <= 64; i++) {
      const u = i / 64, per = 2 * (bw + bh), d = u * per;
      rim.push(d < bw ? [x0 + d, y0] : d < bw + bh ? [x0 + bw, y0 + d - bw] : d < 2 * bw + bh ? [x0 + bw - (d - bw - bh), y0 + bh] : [x0, y0 + bh - (d - 2 * bw - bh)]);
    }
    brush(s, rim, () => w * 0.04, INK, 0.2, R, 0.5);
  });
}
// a sakura petal (notched tip) with an ink rim
function pPetal(g, w, h, R) {
  haloed(g, w, h, w * 0.03, HALO, (s) => {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60, a = -Math.PI / 2 + u * TAU, r = 0.42 * (0.75 + 0.25 * Math.cos(a + Math.PI / 2));
      let x = w / 2 + Math.cos(a) * w * r * 0.7, y = h * 0.55 + Math.sin(a) * h * r;
      if (Math.abs(u - 0.5) < 0.06) y += h * 0.09 * (1 - Math.abs(u - 0.5) / 0.06);
      pts.push([x, y]);
    }
    path(s, pts); s.fillStyle = '#f7b9c6'; s.fill();
    brush(s, pts.concat([pts[0]]), () => w * 0.035, INK, 0.2, R, 0.5);
    brush(s, [[w * 0.5, h * 0.84], [w * 0.5, h * 0.45]], () => w * 0.02, '#c9677a', 0.3, R, 0.5);
  });
}
function pBattRed(g, w, h, R) {
  g.beginPath(); g.roundRect(w * 0.12, h * 0.1, w * 0.76, h * 0.8, w * 0.2); g.fillStyle = '#e0332a'; g.fill();
  g.fillStyle = 'rgba(255,190,170,0.6)'; g.fillRect(w * 0.25, h * 0.18, w * 0.18, h * 0.6);
}
function pTDot(g, w, h, R) {
  path(g, sampleFn(lumpFn(w * 0.5, h * 0.5, w * 0.36, [[3, 0.05, 2]]), 0, TAU, 30)); g.fillStyle = INK; g.fill();
}
function pAnger(g, w, h, R) {
  haloed(g, w, h, w * 0.028, HALO, (s) => {
    for (let q = 0; q < 4; q++) {
      const a = Math.PI / 4 + (q * Math.PI) / 2 + (R() - 0.5) * 0.12;
      const cx = w / 2 + Math.cos(a) * w * 0.47, cy = h / 2 + Math.sin(a) * w * 0.47;
      const f = (t) => [cx + Math.cos(t) * w * 0.3, cy + Math.sin(t) * w * 0.3];
      const pts = sampleFn(f, a + Math.PI - 0.7, a + Math.PI + 0.7, 40);
      brush(s, pts, (u) => w * 0.085 * taper(u, 0.08, 0.08, 0.3) + w * 0.02, '#3d0905');
      brush(s, pts, (u) => w * 0.05 * taper(u, 0.12, 0.12, 0.4), '#ea3a22', 0.2, R, 0.4);
    }
  });
}
function pDrop(g, w, h, R) {
  const cx = w / 2, cy = h * 0.6, Rr = w * 0.26;
  const f = (a) => { const s = Math.sin(a); const k = s < 0 ? 1 + 1.15 * Math.pow(-s, 3) : 1; const x = Math.cos(a) * Rr * (s < 0 ? Math.pow(1 - Math.pow(-s, 1.0), 0.9) * 1.0 + 0.0 : 1); return [cx + x, cy + Math.sin(a) * Rr * k]; };
  const pts = sampleFn(f, 0, TAU, 120);
  path(g, pts); g.fillStyle = '#7cc3f2'; g.fill();
  g.save(); path(g, pts); g.clip();
  g.fillStyle = '#b8e3ff'; g.beginPath(); g.ellipse(cx - Rr * 0.15, cy - Rr * 0.2, Rr * 0.85, Rr * 0.9, 0, 0, TAU); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx - Rr * 0.38, cy - Rr * 0.12, Rr * 0.13, Rr * 0.3, 0.3, 0, TAU); g.fill();
  g.restore();
  inkRim(g, w, h, f, { R, w: w * 0.045, thick: 0.9, dry: 0.3, segs: [[-1.4, 1.9], [1.7, 4.0], [3.8, 5.0]] });
}
function pHeart(g, w, h, R) {
  const cx = w / 2, cy = h * 0.52, s = w * 0.024;
  const f = (a) => { const t = a; const x = 16 * Math.pow(Math.sin(t), 3), y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); return [cx + x * s, cy + y * s]; };
  const pts = sampleFn(f, 0, TAU, 160);
  haloed(g, w, h, w * 0.04, HALO, (q) => {
    path(q, pts); q.fillStyle = '#c62a44'; q.fill();
    q.save(); path(q, pts); q.clip();
    q.fillStyle = '#ef5065'; q.beginPath(); q.ellipse(cx - s * 2, cy - s * 3, s * 15, s * 12, 0.2, 0, TAU); q.fill();
    q.fillStyle = '#fff4f0'; q.beginPath(); q.ellipse(cx - s * 8, cy - s * 6, s * 2.6, s * 1.5, -0.7, 0, TAU); q.fill();
    q.restore();
    inkRim(q, w, h, f, { R, w: w * 0.05, thick: 0.6, dry: 0.3, segs: [[0.15, 3.0], [2.9, 6.1]] });
  });
}
function pNote(g, w, h, R, dbl) {
  haloed(g, w, h, w * 0.045, HALO, (s) => {
    const heads = dbl ? [[w * 0.3, h * 0.74], [w * 0.68, h * 0.66]] : [[w * 0.4, h * 0.74]];
    for (const [x, y] of heads) { s.save(); s.translate(x, y); s.rotate(-0.4); s.fillStyle = INK; s.beginPath(); s.ellipse(0, 0, w * 0.12, w * 0.085, 0, 0, TAU); s.fill(); s.restore(); }
    const st = heads.map(([x, y]) => [x + w * 0.1, y - h * 0.02]);
    for (const [x, y] of st) brush(s, [[x, y], [x + w * 0.005, y - h * 0.3], [x, y - h * 0.52]], (u) => w * 0.035, INK);
    if (dbl) brush(s, [[st[0][0], st[0][1] - h * 0.52], [st[1][0], st[1][1] - h * 0.52]], (u) => h * 0.09 * (0.9 + 0.2 * u), INK, 0.3, R, 0.3);
    else { const [x, y] = st[0]; brush(s, sampleFn((a) => [x + w * 0.12 + Math.cos(a) * w * 0.14, y - h * 0.42 + Math.sin(a) * h * 0.14], -Math.PI * 0.95, Math.PI * 0.2, 30), (u) => w * 0.06 * (1 - u * 0.7), INK, 0.4, R, 0.4); }
  });
}
function pZee(g, w, h, R) {
  haloed(g, w, h, w * 0.05, HALO, (s) => {
    const A = [w * 0.25, h * 0.28], B = [w * 0.74, h * 0.25], C = [w * 0.27, h * 0.75], D = [w * 0.78, h * 0.72];
    const line = (p, q, n = 12) => Array.from({ length: n + 1 }, (_, i) => [lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n) + Math.sin((i / n) * Math.PI) * h * 0.015]);
    brush(s, line(A, B), (u) => w * 0.09 * taper(u, 0.1, 0.05, 0.5) + 2, INK, 0.3, R, 0.5);
    brush(s, line(B, C), (u) => w * 0.075 * taper(u, 0.05, 0.05, 0.5) + 2, INK, 0.5, R, 0.4);
    brush(s, line(C, D), (u) => w * 0.1 * taper(u, 0.05, 0.12, 0.5) + 2, INK, 0.5, R, 0.5);
  });
}
function pLaugh(g, w, h, R) {
  haloed(g, w, h, w * 0.04, HALO, (s) => {
    for (let k = 0; k < 3; k++) {
      const cx = w * (0.3 + k * 0.2), cy = h * (0.5 + (k - 1) * 0.04), rr = h * (0.22 - k * 0.03);
      brush(s, sampleFn((a) => [cx + Math.cos(a) * rr * 0.6, cy + Math.sin(a) * rr], -1.1, 1.1, 30), (u) => w * 0.065 * taper(u, 0.25, 0.25, 0.7) + 1, INK, 0.3, R, 0.5);
    }
  });
}
function pGloomLines(g, w, h, R) {
  lay(g, w, h, (s) => {
    for (let k = 0; k < 6; k++) {
      const x = w * (0.1 + k * 0.16 + (R() - 0.5) * 0.04), y0 = h * (0.02 + R() * 0.12), y1 = h * (0.62 + R() * 0.34);
      const pts = Array.from({ length: 40 }, (_, i) => [x + Math.sin(i * 0.35 + k) * w * 0.012, lerp(y0, y1, i / 39)]);
      brush(s, pts, (u) => w * 0.035 * Math.pow(1 - u, 0.6) * taper(u, 0.05, 0.02, 0.5) + 1, 'rgba(40,36,72,0.9)', 0.8, R, 0.3);
    }
  });
}
function pGloomCloud(g, w, h, R) {
  const lobes = [[0.3, 0.6, 0.2], [0.52, 0.45, 0.26], [0.74, 0.6, 0.19]];
  for (const [x, y, r] of lobes) {
    const f = lumpFn(w * x, h * y, w * r, [[3, 0.04, R() * 6]]);
    paintFill(g, sampleFn(f, 0, TAU, 100), '#6b6782', '#4f4b64', R, 0.18, w * r, w * x, h * y);
    inkRim(g, w, h, f, { R, w: w * 0.03, thick: 0.9, dry: 0.4 });
  }
  spiral(g, w, h, w * 0.52, h * 0.48, w * 0.14, 1.4, 1, 2.4, w * 0.008, w * 0.022, '#a8a3c2', R);
}
function pSteam(g, w, h, R) {
  const lobes = [[0.36, 0.58, 0.2], [0.6, 0.55, 0.22], [0.5, 0.36, 0.2]];
  for (const [x, y, r] of lobes) {
    const f = lumpFn(w * x, h * y, w * r, [[3, 0.05, R() * 6]]);
    paintFill(g, sampleFn(f, 0, TAU, 100), '#fbfaf6', '#dcdad2', R, 0.16, w * r, w * x, h * y);
    inkRim(g, w, h, f, { R, w: w * 0.035, thick: 0.9, dry: 0.5 });
  }
  spiral(g, w, h, w * 0.55, h * 0.52, w * 0.15, 1.3, -1, 0.5, w * 0.008, w * 0.028, INK, R);
}
function pBird(g, w, h, R) {
  const cx = w * 0.5, cy = h * 0.55, Rr = w * 0.24;
  const f = lumpFn(cx, cy, Rr, [[2, 0.06, 0.3]], 1.1, 0.9);
  const pts = sampleFn(f, 0, TAU, 100);
  // beak
  g.fillStyle = '#f2a028'; g.beginPath(); g.moveTo(cx + Rr * 0.95, cy - Rr * 0.15); g.lineTo(cx + Rr * 1.5, cy); g.lineTo(cx + Rr * 0.95, cy + Rr * 0.15); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineWidth = w * 0.02; g.stroke();
  paintFill(g, pts, '#8fd0ff', '#5aa8e6', R, 0.16, Rr, cx, cy);
  g.save(); path(g, pts); g.clip(); g.fillStyle = '#f6f2e6'; g.beginPath(); g.ellipse(cx + Rr * 0.2, cy + Rr * 0.5, Rr * 0.7, Rr * 0.5, 0, 0, TAU); g.fill(); g.restore();
  inkRim(g, w, h, f, { R, w: w * 0.04, thick: 0.9, dry: 0.3 });
  g.fillStyle = INK; g.beginPath(); g.ellipse(cx + Rr * 0.5, cy - Rr * 0.25, Rr * 0.1, Rr * 0.14, 0, 0, TAU); g.fill();
  lay(g, w, h, (s) => brush(s, sampleFn((a) => [cx - Rr * 0.2 + Math.cos(a) * Rr * 0.6, cy - Rr * 0.4 + Math.sin(a) * Rr * 0.5], 3.4, 5.6, 30), (u) => w * 0.05 * Math.sin(Math.PI * u), INK, 0.4, R, 0.3));
}
// -------- props flung out of the brawl (the knockoff disguise and friends)
function pBeret(g, w, h, R) {
  const cx = w / 2, cy = h * 0.56;
  const f = lumpFn(cx, cy, w * 0.4, [[2, 0.03, 1], [5, 0.025, R() * 6], [7, 0.015, R() * 6]], 1, 0.5);
  const pts = sampleFn(f, 0, TAU, 120);
  paintFill(g, pts, '#2c2c31', '#141416', R, 0.25, w * 0.4, cx, cy);
  g.save(); path(g, pts); g.clip();
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(120,120,130,${0.15 * R()})`; g.fillRect(cx + (R() - 0.5) * w * 0.8, cy + (R() - 0.5) * w * 0.4, 2, 2); }
  g.fillStyle = 'rgba(160,160,175,0.35)'; g.beginPath(); g.ellipse(cx - w * 0.1, cy - w * 0.08, w * 0.18, w * 0.04, -0.1, 0, TAU); g.fill();
  g.restore();
  // the nub
  g.fillStyle = '#1c1c20'; g.beginPath(); g.ellipse(cx + w * 0.02, cy - w * 0.21, w * 0.04, w * 0.06, 0.3, 0, TAU); g.fill();
  inkRim(g, w, h, f, { R, w: w * 0.035, thick: 1.2, dry: 0.4, col: '#000' });
}
function pGlasses(g, w, h, R) {
  const ring = (x, y, r, a0) => {
    lay(g, w, h, (s) => brush(s, sampleFn((a) => [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.96], a0, a0 + TAU + 0.15, 80), (u) => w * 0.085, '#b98a55'));
    lay(g, w, h, (s) => brush(s, sampleFn((a) => [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.96], a0, a0 + TAU + 0.1, 80), (u) => w * 0.065 * (0.85 + 0.15 * Math.sin(u * 20)), '#111013', 0.9, R, 0.0));
    g.fillStyle = 'rgba(235,245,255,0.28)'; g.beginPath(); g.arc(x, y, r * 0.75, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = w * 0.015; g.beginPath(); g.arc(x, y, r * 0.55, 3.6, 4.3); g.stroke();
  };
  ring(w * 0.29, h * 0.52, w * 0.17, 0.3);
  ring(w * 0.71, h * 0.49, w * 0.2, 2.2);
  lay(g, w, h, (s) => brush(s, sampleFn((a) => [w * 0.495 + Math.cos(a) * w * 0.07, h * 0.47 + Math.sin(a) * w * 0.05], 3.5, 5.9, 20), () => w * 0.03, '#202024'));
}
function pBowtie(g, w, h, R) {
  const cx = w / 2, cy = h / 2;
  const wing = (s) => [[cx, cy - h * 0.06], [cx + s * w * 0.4, cy - h * 0.24], [cx + s * w * 0.44, cy + h * 0.02], [cx + s * w * 0.38, cy + h * 0.22], [cx, cy + h * 0.06]];
  for (const s of [-1, 1]) {
    const p = wing(s);
    path(g, p); g.fillStyle = '#b98a55'; g.fill();
    g.save(); path(g, p); g.clip();
    lay(g, w, h, (q) => { for (let k = 0; k < 7; k++) { const y = cy - h * 0.26 + k * h * 0.08; brush(q, [[cx, y], [cx + s * w * 0.46, y + h * 0.03]], () => h * 0.085, '#121013', 0.9, R, 0.0); } });
    g.restore();
    lay(g, w, h, (q) => { for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length]; brush(q, [A, [lerp(A[0], B[0], 0.5), lerp(A[1], B[1], 0.5)], B], (u) => w * 0.022, INK, 0.3, R, 0.3); } });
  }
  g.fillStyle = '#121013'; g.beginPath(); g.ellipse(cx, cy, w * 0.07, h * 0.1, 0, 0, TAU); g.fill();
  // masking tape across the knot
  g.save(); g.translate(cx, cy); g.rotate(0.25); g.fillStyle = 'rgba(233,220,174,0.92)'; g.fillRect(-w * 0.13, -h * 0.045, w * 0.26, h * 0.09); g.restore();
}
function pCard(g, w, h, R) {
  const cx = w / 2, cy = h / 2, pts = [];
  const n = 9;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R() * 0.3, r = w * (0.24 + 0.2 * R()); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8]); }
  // torn edge: subdivide with jitter
  const torn = [];
  for (let i = 0; i < n; i++) { const A = pts[i], B = pts[(i + 1) % n]; for (let j = 0; j < 6; j++) { const u = j / 6; torn.push([lerp(A[0], B[0], u) + (R() - 0.5) * w * 0.025, lerp(A[1], B[1], u) + (R() - 0.5) * w * 0.025]); } }
  path(g, torn); g.fillStyle = '#e2c493'; g.fill();
  const inner = torn.map(([x, y]) => [cx + (x - cx) * 0.9, cy + (y - cy) * 0.9]);
  path(g, inner); g.fillStyle = '#b98a55'; g.fill();
  g.save(); path(g, inner); g.clip();
  g.strokeStyle = 'rgba(120,80,40,0.55)'; g.lineWidth = w * 0.012;
  const ang = R() * 3;
  for (let k = -10; k <= 10; k++) { g.beginPath(); const ox = Math.cos(ang) * k * w * 0.05, oy = Math.sin(ang) * k * w * 0.05; g.moveTo(cx + ox - Math.sin(ang) * w, cy + oy + Math.cos(ang) * w); g.lineTo(cx + ox + Math.sin(ang) * w, cy + oy - Math.cos(ang) * w); g.stroke(); }
  if (R() < 0.6) { lay(g, w, h, (q) => brush(q, [[cx - w * 0.2, cy - h * 0.05], [cx, cy + h * 0.02], [cx + w * 0.22, cy - h * 0.04]], () => w * 0.06, '#151214', 0.9, R, 0)); }
  g.restore();
  lay(g, w, h, (q) => { for (let i = 0; i < torn.length; i += 6) { const seg = torn.slice(i, i + 7); if (seg.length > 2) brush(q, seg, (u) => w * 0.016 * taper(u, 0.2, 0.2, 0.6) + 0.5, INK, 0.4, R, 0.2); } });
}
function pSock(g, w, h, R) {
  const pts = [[0.38, 0.08], [0.6, 0.08], [0.6, 0.55], [0.82, 0.7], [0.86, 0.82], [0.78, 0.9], [0.45, 0.88], [0.38, 0.78]].map(([x, y]) => [x * w, y * h]);
  const sm = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; sm.push([lerp(p[0], q[0], 0.2), lerp(p[1], q[1], 0.2)], [lerp(p[0], q[0], 0.8), lerp(p[1], q[1], 0.8)]); }
  path(g, sm); g.fillStyle = '#f4efe3'; g.fill();
  g.save(); path(g, sm); g.clip();
  g.fillStyle = '#d6402c'; for (let k = 0; k < 4; k++) g.fillRect(0, h * (0.12 + k * 0.12), w, h * 0.055);
  g.fillStyle = '#d6402c'; g.beginPath(); g.ellipse(w * 0.82, h * 0.82, w * 0.09, h * 0.09, 0, 0, TAU); g.fill();
  g.restore();
  lay(g, w, h, (q) => { for (let i = 0; i < sm.length; i++) { const A = sm[i], B = sm[(i + 1) % sm.length]; brush(q, [A, [lerp(A[0], B[0], 0.5), lerp(A[1], B[1], 0.5)], B], () => w * 0.028, INK, 0.3, R, 0.3); } });
}
// -------- tiny crew bodies for the dog-pile
function pBot(g, w, h, R, shape, col, eyeDark) {
  const cx = w / 2, cy = h * 0.54, Rr = w * 0.36;
  let f;
  if (shape === 'squircle') f = (a) => { const c = Math.cos(a), s = Math.sin(a), p = 4; return [cx + Rr * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), cy + Rr * 0.92 * Math.sign(s) * Math.pow(Math.abs(s), 2 / p)]; };
  else if (shape === 'teardrop') f = (a) => { const s = Math.sin(a); const k = s < 0 ? 1 + 0.5 * Math.pow(-s, 4) : 1; return [cx + Math.cos(a) * Rr * (s < 0 ? 1 - 0.5 * Math.pow(-s, 2) : 1), cy + s * Rr * 0.85 * k]; };
  else if (shape === 'tablet') f = (a) => { const c = Math.cos(a), s = Math.sin(a), p = 6; return [cx + Rr * 1.05 * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), cy + Rr * 0.72 * Math.sign(s) * Math.pow(Math.abs(s), 2 / p)]; };
  else if (shape === 'potato') f = lumpFn(cx, cy, Rr, [[2, 0.08, 0.4], [3, 0.04, 1.2], [5, 0.02, 2]], 1.08, 0.82);
  else if (shape === 'bean') f = lumpFn(cx, cy, Rr, [[2, 0.1, 1.9], [3, 0.05, 0.3]], 0.95, 0.9);
  else f = lumpFn(cx, cy, Rr, [[3, 0.05, 0.5], [2, 0.04, 1.4]]);
  const pts = sampleFn(f, 0, TAU, 120);
  const c = new THREE.Color(col), sh = c.clone().multiplyScalar(0.72);
  paintFill(g, pts, '#' + c.getHexString(), '#' + sh.getHexString(), R, 0.16, Rr, cx, cy);
  if (shape === 'potato') { g.fillStyle = 'rgba(150,95,40,0.6)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(cx + (R() - 0.5) * Rr * 1.4, cy + (R() - 0.5) * Rr, w * 0.012, 0, TAU); g.fill(); } }
  // capsule eyes, tilted toward a glance
  for (const s of [-1, 1]) {
    g.save(); g.translate(cx + s * Rr * 0.32 + Rr * 0.08, cy - Rr * 0.08); g.rotate(0.18);
    g.fillStyle = eyeDark ? '#131316' : '#f7f6f2'; g.beginPath(); g.roundRect(-Rr * 0.09, -Rr * 0.24, Rr * 0.18, Rr * 0.48, Rr * 0.09); g.fill();
    if (!eyeDark) { g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = w * 0.012; g.stroke(); }
    g.restore();
  }
  g.fillStyle = 'rgba(255,120,120,0.35)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * Rr * 0.55 + Rr * 0.08, cy + Rr * 0.25, Rr * 0.12, Rr * 0.06, 0, 0, TAU); g.fill(); }
  inkRim(g, w, h, f, { R, w: w * 0.05, thick: 0.9, dry: 0.3 });
}
function pDot(g, w, h, R, kind) {
  const cols = { alfred: ['#fccc21', '#c78f0e'], felipe: ['#0f9bfb', '#0270c0'], todd: ['#a6ca12', '#6d8c06'], iggy: ['#fa7593', '#c9425b'] }[kind];
  const cx = w / 2, cy = h * 0.56, Rr = w * 0.34;
  // fuzzy outline: many little tufts
  const f = (a) => { const r = 1 + 0.045 * Math.sin(a * 23 + 1) * Math.sin(a * 7) + 0.03 * Math.sin(a * 37); return [cx + Math.cos(a) * Rr * r * 1.06, cy + Math.sin(a) * Rr * r * 0.95]; };
  if (kind === 'iggy') for (const s of [-1, 1]) { const e = lumpFn(cx + s * Rr * 0.55, cy - Rr * 0.9, Rr * 0.28, [], 0.7, 1.2); path(g, sampleFn(e, 0, TAU, 40)); g.fillStyle = cols[0]; g.fill(); inkRim(g, w, h, e, { R, w: w * 0.035, dry: 0.3 }); }
  const pts = sampleFn(f, 0, TAU, 200);
  paintFill(g, pts, cols[0], cols[1], R, 0.18, Rr, cx, cy);
  if (kind === 'alfred') { for (const s of [-1, 1]) { g.strokeStyle = '#111'; g.lineWidth = w * 0.035; g.beginPath(); g.arc(cx + s * Rr * 0.36, cy - Rr * 0.05, Rr * 0.26, 0, TAU); g.stroke(); } }
  g.fillStyle = '#060607'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * Rr * 0.36, cy - Rr * 0.05, Rr * 0.075, Rr * 0.09, 0, 0, TAU); g.fill(); }
  g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * Rr * 0.36 - Rr * 0.025, cy - Rr * 0.08, Rr * 0.025, 0, TAU); g.fill(); }
  if (kind === 'felipe') { const b = lumpFn(cx - Rr * 0.15, cy - Rr * 0.92, Rr * 0.5, [[3, 0.05, 1]], 1, 0.35); path(g, sampleFn(b, 0, TAU, 60)); g.fillStyle = '#18181b'; g.fill(); }
  lay(g, w, h, (s) => {   // tufty rim: short strokes around the outline
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TAU + R() * 0.05, p = f(a), q = f(a + 0.16);
      const nx = Math.cos(a + 0.08), ny = Math.sin(a + 0.08);
      const thick = 0.5 + 0.8 * Math.max(0, Math.cos(a - 0.9));
      brush(s, [[p[0], p[1]], [lerp(p[0], q[0], 0.5) + nx * w * 0.012, lerp(p[1], q[1], 0.5) + ny * w * 0.012], [q[0], q[1]]], (u) => w * 0.03 * thick * taper(u, 0.3, 0.3, 0.8) + 0.8, INK);
    }
  });
}

let ATLAS = null;
function hashStr(s) { let x = 7; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; }
function buildAtlas() {
  if (ATLAS) return ATLAS;
  const reg = [];
  const add = (name, w, h, fn) => reg.push({ name, w, h, fn });
  const CR = { lit: '#faf5e8', shade: '#e7d8b9' }, WH = { lit: '#fefcf6', shade: '#ebdfc6' }, BG = { lit: '#f2e6c8', shade: '#d8c199', curlCol: INKB };
  add('puff0', 512, 512, (g, w, h, R) => pPuff(g, w, h, R, { ...CR, curl: 'spiral', dir: 1, a0: 2.3 }));
  add('puff1', 512, 512, (g, w, h, R) => pPuff(g, w, h, R, { ...BG, curl: 'spiral', dir: -1, a0: 0.9 }));
  add('puff2', 512, 512, (g, w, h, R) => pPuffDouble(g, w, h, R, WH));
  add('puff3', 512, 512, (g, w, h, R) => pPuff(g, w, h, R, { ...CR, curl: 'hook', dir: 1 }));
  add('puff4', 512, 512, (g, w, h, R) => pPuff(g, w, h, R, { ...WH, curl: 'spiral', dir: -1, a0: 3.4, segs: [[-0.2, 2.6], [2.4, 3.7], [4.4, 6.2]] }));
  add('puff5', 512, 512, (g, w, h, R) => pPuff(g, w, h, R, { ...WH, curl: 'hook', dir: -1, sy: 0.9 }));
  add('star0', 512, 512, (g, w, h, R) => pStar(g, w, h, R, 13, 0.5));
  add('star1', 512, 512, (g, w, h, R) => pStar(g, w, h, R, 10, 0.42));
  add('ring', 512, 512, (g, w, h, R) => pRing(g, w, h, R));
  add('ring1', 512, 512, (g, w, h, R) => pRing(g, w, h, R, true));
  add('gloomC', 384, 256, (g, w, h, R) => pGloomCloud(g, w, h, R));
  add('gloomL', 256, 320, (g, w, h, R) => pGloomLines(g, w, h, R));
  add('swoosh0', 512, 256, (g, w, h, R) => pSwoosh(g, w, h, R, 0));
  add('swoosh1', 512, 256, (g, w, h, R) => pSwoosh(g, w, h, R, 1));
  add('wisp0', 256, 256, (g, w, h, R) => pPuff(g, w, h, R, { ...WH, curl: 'spiral', dir: 1, a0: 1.2, turns: 1.2, rimW: 0.15 }));
  add('wisp1', 256, 256, (g, w, h, R) => pPuff(g, w, h, R, { ...CR, curl: 'hook', dir: -1, rimW: 0.15, sy: 0.88 }));
  add('core', 256, 256, (g, w, h, R) => pCore(g, w, h, R));
  add('glow', 256, 256, (g, w, h) => pGlow(g, w, h));
  add('spark', 256, 256, (g, w, h) => pSpark(g, w, h));
  add('star5', 256, 256, (g, w, h, R) => pStar5(g, w, h, R));
  add('bang', 256, 256, (g, w, h, R) => pBang(g, w, h, R));
  add('quest', 256, 256, (g, w, h, R) => pQuest(g, w, h, R));
  add('bubble', 384, 256, (g, w, h, R) => pBubble(g, w, h, R));
  add('tdot', 96, 96, (g, w, h, R) => pTDot(g, w, h, R));
  add('batt', 320, 192, (g, w, h, R) => pBatt(g, w, h, R));
  add('battR', 64, 128, (g, w, h, R) => pBattRed(g, w, h, R));
  add('petal', 128, 128, (g, w, h, R) => pPetal(g, w, h, R));
  add('anger', 256, 256, (g, w, h, R) => pAnger(g, w, h, R));
  add('drop', 256, 256, (g, w, h, R) => pDrop(g, w, h, R));
  add('heart', 256, 256, (g, w, h, R) => pHeart(g, w, h, R));
  add('note0', 256, 256, (g, w, h, R) => pNote(g, w, h, R, false));
  add('note1', 256, 256, (g, w, h, R) => pNote(g, w, h, R, true));
  add('zee', 256, 256, (g, w, h, R) => pZee(g, w, h, R));
  add('laugh', 256, 256, (g, w, h, R) => pLaugh(g, w, h, R));
  add('steam', 256, 256, (g, w, h, R) => pSteam(g, w, h, R));
  add('bird', 256, 256, (g, w, h, R) => pBird(g, w, h, R));
  add('beret', 256, 256, (g, w, h, R) => pBeret(g, w, h, R));
  add('glasses', 256, 256, (g, w, h, R) => pGlasses(g, w, h, R));
  add('bowtie', 256, 256, (g, w, h, R) => pBowtie(g, w, h, R));
  add('card0', 256, 256, (g, w, h, R) => pCard(g, w, h, R));
  add('card1', 256, 256, (g, w, h, R) => pCard(g, w, h, R));
  add('sock', 256, 256, (g, w, h, R) => pSock(g, w, h, R));
  const BOTS = [['squircle', 0x2a92fe], ['blob', 0xffaf38], ['teardrop', 0xff3e51], ['tablet', 0x1cc3b0], ['potato', 0xffbd3a, true], ['bean', 0xa97efe]];
  BOTS.forEach(([s, c, d], i) => add('bot' + i, 192, 192, (g, w, h, R) => pBot(g, w, h, R, s, c, d)));
  ['alfred', 'felipe', 'todd', 'iggy'].forEach((k, i) => add('dot' + i, 192, 192, (g, w, h, R) => pDot(g, w, h, R, k)));
  add('streak0', 512, 40, (g, w, h, R) => pStreak(g, w, h, R, false, false));
  add('streak1', 512, 40, (g, w, h, R) => pStreak(g, w, h, R, false));
  add('streakW', 512, 40, (g, w, h, R) => pStreak(g, w, h, R, true));
  add('boltInk', 256, 48, (g, w, h, R) => pBolt(g, w, h, R, 'ink'));
  add('boltCore', 256, 48, (g, w, h, R) => pBolt(g, w, h, R, 'core'));
  add('boltGlow', 256, 48, (g, w, h, R) => pBolt(g, w, h, R, 'glow'));
  reg.sort((a, b) => b.h - a.h || b.w - a.w);
  const AW = 4096, PAD = 12;
  let x = 0, y = 0, rowH = 0;
  for (const r of reg) { if (x + r.w > AW) { x = 0; y += rowH + PAD; rowH = 0; } r.x = x; r.y = y; x += r.w + PAD; rowH = Math.max(rowH, r.h); }
  const AH = Math.ceil((y + rowH) / 4) * 4;
  const cv = mk(AW, AH), g = cv.getContext('2d');
  const tiles = {};
  for (const r of reg) {
    g.save(); g.translate(r.x, r.y); g.beginPath(); g.rect(0, 0, r.w, r.h); g.clip();
    TW = r.w; TH = r.h;
    r.fn(g, r.w, r.h, rng(hashStr(r.name)));
    g.restore();
    tiles[r.name] = [(r.x + 0.5) / AW, 1 - (r.y + r.h - 0.5) / AH, (r.x + r.w - 0.5) / AW, 1 - (r.y + 0.5) / AH];
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;        // decoded in the shader (premultiplied → linear)
  tex.premultiplyAlpha = true;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  ATLAS = { tex, tiles, canvas: cv, W: AW, H: AH };
  return ATLAS;
}

// ================================================================== the batch
const VS = /* glsl */ `
attribute vec4 iPos;   // world xyz, screen rotation
attribute vec4 iSz;    // sx, sy (metres), alpha, additive
attribute vec4 iUv;    // atlas rect u0 v0 u1 v1
attribute vec3 iTint;
varying vec2 vUv; varying vec4 vC; varying float vAdd;
void main() {
  vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0);
  float c = cos(iPos.w), s = sin(iPos.w);
  vec2 q = position.xy * iSz.xy;
  mv.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  gl_Position = projectionMatrix * mv;
  vUv = mix(iUv.xy, iUv.zw, uv);
  vC = vec4(iTint, iSz.z);
  vAdd = iSz.w;
}`;
const FS = /* glsl */ `
uniform sampler2D map;
uniform float uGrey;
varying vec2 vUv; varying vec4 vC; varying float vAdd;
vec3 s2l(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.003) discard;
  vec3 c = s2l(clamp(t.rgb / t.a, 0.0, 1.0)) * vC.rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(l * 0.9 + 0.03), uGrey);
  float a = t.a * vC.a;
  gl_FragColor = vec4(c * a, a * (1.0 - vAdd));
}`;

const COLS = {};
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const colOf = (c, dflt) => {
  if (c == null) c = dflt;
  if (Array.isArray(c)) return c;
  const key = String(c);
  if (!COLS[key]) COLS[key] = lin({ white: 0xfff6d2, gold: 0xffb52e, cyan: 0x7fe6ff, red: 0xff6a4a, pink: 0xff8fb0, green: 0xa6f06a }[c] ?? c);
  return COLS[key];
};
const WHITE = [1, 1, 1];
const PUFFS = ['puff0', 'puff3', 'puff1', 'puff4', 'puff2', 'puff5'];
const v3 = (p) => (p == null ? [0, 0, 0] : Array.isArray(p) ? p : [p.x, p.y, p.z]);
const outBack = (t, c = 1.9) => { t = clamp(t); const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const pop = (a, f = 22, z = 13) => (a <= 0 ? 0 : 1 - Math.exp(-a * z) * Math.cos(a * f));      // springy 0→1 (~25 % overshoot)
const step12 = (a) => Math.floor(a * 12 + 1e-6) / 12;                                           // "on twos"

export function buildToon(scene) {
  const A = buildAtlas();
  const root = new THREE.Group(); root.name = 'toon';
  scene.add(root);
  // particle batch
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const mkA = (n) => new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage);
  const aPos = mkA(4), aSz = mkA(4), aUv = mkA(4), aTint = mkA(3);
  geo.setAttribute('iPos', aPos); geo.setAttribute('iSz', aSz); geo.setAttribute('iUv', aUv); geo.setAttribute('iTint', aTint);
  geo.instanceCount = 0;
  const uGrey = { value: 0 };
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: A.tex }, uGrey }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, depthTest: true, premultipliedAlpha: true, blending: THREE.NormalBlending, side: THREE.DoubleSide });
  const batch = new THREE.Mesh(geo, mat);
  batch.frustumCulled = false; batch.layers.set(1); batch.renderOrder = 9; batch.castShadow = batch.receiveShadow = false; batch.userData.line = 0;
  // depth occluders for the line pass (layer 2: depth, no ink; invisible in the colour pass)
  const occ = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), MAXO);
  occ.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  occ.count = 0; occ.frustumCulled = false; occ.layers.set(2); occ.castShadow = occ.receiveShadow = false; occ.userData.line = 0;
  root.add(batch, occ);

  // staging
  const P4 = new Float32Array(MAX * 4), S4 = new Float32Array(MAX * 4), U4 = new Float32Array(MAX * 4), T3 = new Float32Array(MAX * 3), KEY = new Float32Array(MAX);
  const ORD = Array.from({ length: MAX }, (_, i) => i);
  let n = 0, no = 0;
  const OC = new Float32Array(MAXO * 4);
  // camera frame (filled per layout)
  const CP = [0, 0, 0], RT = [1, 0, 0], UP = [0, 1, 0], BK = [0, 0, 1];
  let tanH = 0.3;
  const depth = (p) => -((p[0] - CP[0]) * BK[0] + (p[1] - CP[1]) * BK[1] + (p[2] - CP[2]) * BK[2]);
  const scrH = (d) => 2 * Math.max(d, 0.05) * tanH;
  const angOf = (d) => Math.atan2(d[0] * UP[0] + d[1] * UP[1] + d[2] * UP[2], d[0] * RT[0] + d[1] * RT[1] + d[2] * RT[2]);
  const vp = (p, x, y) => [p[0] + RT[0] * x + UP[0] * y, p[1] + RT[1] * x + UP[1] * y, p[2] + RT[2] * x + UP[2] * y];
  const toCam = (p, m) => { const dx = CP[0] - p[0], dy = CP[1] - p[1], dz = CP[2] - p[2], l = Math.hypot(dx, dy, dz) || 1; const k = Math.min(m, l * 0.6) / l; return [p[0] + dx * k, p[1] + dy * k, p[2] + dz * k]; };
  const add3 = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
  // scale factor that keeps an effect of world size `size` (at `p`) within [mn, mx] of the screen height
  const fit = (p, size, mn, mx) => { const fr = size / scrH(depth(p)); return fr < mn ? mn / fr : fr > mx ? mx / fr : 1; };

  // emit one billboard. key: sort depth (larger = drawn earlier); default = its own view depth
  function E(tile, p, sx, sy, rot, a, tint = WHITE, add = 0, key) {
    if (n >= MAX || !(a > 0.004) || Math.abs(sx) < 1e-5 || Math.abs(sy) < 1e-5) return;
    const t = A.tiles[tile]; if (!t) return;
    const d = depth(p); if (d < 0.02) return;
    const i4 = n * 4;
    P4[i4] = p[0]; P4[i4 + 1] = p[1]; P4[i4 + 2] = p[2]; P4[i4 + 3] = rot;
    S4[i4] = sx; S4[i4 + 1] = sy; S4[i4 + 2] = Math.min(a, 1); S4[i4 + 3] = add;
    U4[i4] = t[0]; U4[i4 + 1] = t[1]; U4[i4 + 2] = t[2]; U4[i4 + 3] = t[3];
    T3[n * 3] = tint[0]; T3[n * 3 + 1] = tint[1]; T3[n * 3 + 2] = tint[2];
    KEY[n] = key ?? d;
    n++;
  }
  // a depth occluder disc of radius r at p (line pass only)
  function O(p, r) { if (no >= MAXO || r <= 0.001) return; const j = no * 4; OC[j] = p[0]; OC[j + 1] = p[1]; OC[j + 2] = p[2]; OC[j + 3] = r * 2; no++; }

  // ---------------------------------------------------------------- effect painters
  function impact(e, at, key) {
    const age = e.age ?? 0, life = 0.45;
    if (age < 0 || age > life) return;
    const size0 = e.size ?? 0.5, seed = e.seed ?? Math.round((at[0] * 13 + at[1] * 7 + at[2] * 3) * 10);
    const f = fit(at, size0, e.minScr ?? 0.07, e.maxScr ?? 0.45), s = size0 * f;
    const c = toCam(at, (e.push ?? size0 * 0.5) * f);
    const K = key ?? depth(c) - 0.02;
    const col = colOf(e.color, 'white');
    const st = Math.floor(age * 12);
    const sc = age < 0.05 ? lerp(0.35, 1.18, age / 0.05) : age < 0.1 ? lerp(1.18, 1.0, (age - 0.05) / 0.05) : 1 - Math.pow((age - 0.1) / 0.35, 2);
    const r0 = hash(seed * 1.7) * TAU;
    E('glow', c, s * 1.8, s * 1.8, 0, 0.75 * (1 - smooth(0, 0.14, age)) * (e.glow ?? 1), col, 1, K + 0.004);
    if (age < 0.25 && (e.ringK ?? 1) > 0) { const rr = s * (1.05 + 0.9 * (1 - Math.exp(-age * 10))) * (e.ringK ?? 1); E(age < 0.1 ? 'ring' : 'ring1', c, rr, rr, r0 + st * 0.4, 1, col, 0, K + 0.003); }
    // dust puffs kicked out sideways and down (shrinking away, not fading)
    const PA = [3.35, -0.2, 4.05, -0.85];
    for (let j = 0; j < 4; j++) {
      const a = PA[j] + (hash(seed + j * 3.1) - 0.5) * 0.5, go = 1 - Math.exp(-age * 8), dd = s * (0.3 + 0.48 * go);
      const sz = s * (0.36 + 0.22 * (age / life)) * (0.8 + 0.4 * hash(seed + j)) * (1 - smooth(0.2, 0.38, age)) * smooth(0, 0.05, age);
      E(PUFFS[(j + seed) % 6], vp(c, Math.cos(a) * dd, Math.sin(a) * dd * 0.75), sz * (j % 2 ? -1 : 1), sz, (hash(seed + j * 7) - 0.5) * 0.4 + age * 2 * (j % 2 ? 1 : -1), 1, WHITE, 0, K + 0.002);
    }
    // radial speed wedges
    if (age > 0.015) for (let j = 0; j < 9; j++) {
      const a = r0 + 0.2 + (j / 9) * TAU + (hash(seed + j * 5.3) - 0.5) * 0.4, e2 = 1 - Math.exp(-age * 12);
      const L = s * (0.3 + 0.22 * hash(seed + j)) * (1 - (age / life) * 0.6), rr = s * (0.62 + 0.6 * e2);
      E(j % 3 ? 'streak0' : 'streak1', vp(c, Math.cos(a) * rr, Math.sin(a) * rr), L, Math.max(L * 0.2, scrH(depth(c)) * 0.004), a, 1 - smooth(0.2, 0.4, age), WHITE, 0, K + 0.001);
    }
    E(st % 2 ? 'star1' : 'star0', c, s * sc, s * sc, r0 + st * 0.31, 1, col, 0, K);
    E('core', c, s * sc * 0.62, s * sc * 0.62, -r0 + st * 0.5, 1 - smooth(0.25, 0.42, age), WHITE, 0, K - 0.001);
    if (age < 0.36) O(c, s * sc * 0.34);
  }

  function flash(e) {
    const age = e.age ?? 0, life = e.life ?? 0.4;
    if (age < 0 || age > life) return;
    const at = v3(e.c), size0 = e.size ?? 0.4;
    const f = fit(at, size0, e.minScr ?? 0.05, e.maxScr ?? 0.6), s = size0 * f;
    const col = colOf(e.color, 'white');
    const u = age / life, k = Math.pow(1 - u, 1.6) * smooth(0, 0.04, age);
    const sc = 0.55 + 0.6 * (1 - Math.exp(-age * 14));
    const K = depth(at) - 0.05;
    E('glow', at, s * 2 * sc, s * 2 * sc, 0, k, col, 1, K);
    E('glow', at, s * 0.9 * sc, s * 0.9 * sc, 0, k, WHITE, 1, K - 0.001);
    E('spark', at, s * 1.6 * sc, s * 1.6 * sc, 0.2 + age * 1.5, k, col, 1, K - 0.002);
    E('spark', at, s * 1.0 * sc, s * 1.0 * sc, 0.2 + Math.PI / 4 - age * 2, k * 0.8, WHITE, 1, K - 0.003);
  }

  // v4: the kaiju cloud-burst (Muse explodes): a white core flash, ink speed streaks radiating out, and a huge
  // shell of Ōkami swirl puffs blasting outward — fast, then billowing and drifting up, thinning from the top
  // and the edges as they go (e: c, r (world radius at full size), age, life, seed)
  function cloudBurst(e) {
    const age = e.age ?? 0, life = e.life ?? 3.6;
    if (age < 0 || age > life) return;
    const c = v3(e.c), r = e.r ?? 12, seed = e.seed ?? 5;
    const K0 = depth(c);
    const tc = step12(age);
    // the core flash
    const fk = Math.pow(clamp(1 - age / 0.5), 1.5);
    if (fk > 0) {
      E('glow', c, r * 2.6 * (0.5 + age * 2), r * 2.6 * (0.5 + age * 2), 0, fk, WHITE, 1, K0 - 0.5);
      E('spark', c, r * 2.2 * (0.6 + age * 1.6), r * 2.2 * (0.6 + age * 1.6), 0.3 + age, fk, [1, 0.92, 0.7], 1, K0 - 0.51);
    }
    // speed streaks radiating out (the first 0.6 s)
    const sk = clamp(1 - age / 0.7);
    if (sk > 0) for (let j = 0; j < 22; j++) {
      const an = j * 0.2856 * TAU + hash(seed + j) * 0.2, rr = r * (0.5 + 1.6 * (1 - Math.exp(-age * 5))) * (0.8 + 0.4 * hash(seed * 2 + j));
      const p = vp(c, Math.cos(an) * rr, Math.sin(an) * rr * 0.85);
      E('streak0', p, r * 0.9 * sk, r * 0.06 * sk, -an, sk, WHITE, 0, K0 - 0.2);
    }
    // the puffs: a jittered fibonacci shell + an inner layer. v5: they blast out, hang a beat — then gravity
    // takes them: they tumble down out of the sky, past the summit's lip (depth-tested, so the cliff hides them
    // as they drop under it) into the cloud sea, where they sink away (e.floor = the sea's height)
    const N = 64, G = e.g ?? 9.8, floor = e.floor ?? (c[1] - r * 3);
    const ex = 1 - Math.exp(-age * 3.2);                      // the blast: fast, then held by the air
    for (let i = 0; i < N + 18; i++) {
      const inner = i >= N, k = inner ? i - N : i, n = inner ? 18 : N;
      const h1 = hash(seed * 3.7 + i * 1.31), h2 = hash(seed * 5.9 + i * 2.17), h3 = hash(seed * 9.1 + i * 0.73);
      const yy = 1 - (2 * (k + 0.5)) / n, rad = Math.sqrt(Math.max(0, 1 - yy * yy)), ph = k * 2.39996 + seed * 1.7 + (inner ? 1.1 : 0);
      const d = [Math.cos(ph) * rad, yy * 0.8 + 0.1, Math.sin(ph) * rad];
      const R = r * (inner ? 0.45 : 1.0) * (0.12 + 0.95 * ex + 0.03 * age) * (0.85 + 0.3 * h1);
      const tf = Math.max(0, age - (0.45 + 0.5 * h3 + (inner ? 0.15 : 0)));   // the hang, then the free fall
      const p = [c[0] + d[0] * R, c[1] + d[1] * R - 0.5 * G * tf * tf, c[2] + d[2] * R];
      const sz = r * (inner ? 0.75 : 0.55) * (0.75 + 0.5 * h2) * outBack(clamp(age / 0.3)) * (1 + 0.18 * Math.min(age, 1.5)) * (1 + 0.05 * Math.sin(tc * 6 + h3 * 9));
      const sink = smooth(floor - sz * 0.9, floor + sz * 0.2, p[1]);           // into the clouds
      E(PUFFS[(i + seed) % PUFFS.length], p, sz * (0.5 + 0.5 * sink), sz * 0.95 * (0.5 + 0.5 * sink), (h1 - 0.5) * 0.8 + age * 0.15 * (h2 - 0.5) + tf * tf * 0.6 * (h2 - 0.5), sink * smooth(0, 0.06, age), inner ? [0.97, 0.95, 0.9] : WHITE);
    }
  }

  // v5c: a supercharged crew member's power aura — an inked, spiky clay-orange flame burst behind it (normal blend,
  // so it reads on a bright sky), re-drawn on twos, a hot inner burst, flame streaks licking up off it, a few sparks
  // (e: c = its centre, size, age, k, seed, color)
  function powerAura(e) {
    const age = e.age ?? 0, k = clamp(e.k ?? 1), seed = e.seed ?? 3;
    if (k <= 0.001 || age < 0) return;
    const c = v3(e.c), s = (e.size ?? 0.4) * (0.4 + 0.6 * outBack(clamp(age / 0.25))), st = Math.floor(age * 12);
    const K0 = depth(c) + 0.02, col = colOf(e.color ?? [0.96, 0.45, 0.22]), hot = colOf([1.0, 0.78, 0.42]);
    const fl = 1 + 0.07 * Math.sin(st * 2.3 + seed);
    E(st % 2 ? 'star1' : 'star0', c, s * 1.7 * fl, s * 2.0 * fl, (hash(seed) - 0.5) * 0.4 + st * 0.21, k, col, 0, K0 + 0.004);
    E(st % 2 ? 'star0' : 'star1', vp(c, 0, s * 0.08), s * 1.05 * fl, s * 1.3 * fl, -st * 0.27, k, hot, 0, K0 + 0.003);
    for (let j = 0; j < 5; j++) {
      const ph = (age * (1.6 + 0.4 * hash(seed + j)) + hash(seed * 3 + j)) % 1, x = (hash(seed * 7 + j) - 0.5) * s * 1.1;
      E(j % 2 ? 'streak0' : 'streak1', vp(c, x, -s * 0.3 + ph * s * 1.6), s * 0.55 * (1 - ph), s * 0.09, Math.PI / 2, k * Math.sin(Math.PI * ph), col, 0, K0 + 0.002);
    }
    for (let j = 0; j < 3; j++) { const a = hash(seed + j * 5) * TAU + age * 2, r = s * (0.6 + 0.3 * hash(seed + j)); E('spark', vp(c, Math.cos(a) * r, Math.sin(a) * r), s * 0.22, s * 0.22, age * 3, k * (0.5 + 0.5 * Math.sin(age * 9 + j)), hot, 1, K0 - 0.01); }
  }

  function dust(e) {
    const age = e.age ?? 0, life = 0.8;
    if (age < 0 || age > life) return;
    const c = v3(e.c), size0 = e.size ?? 0.35, seed = e.seed ?? 3;
    const dir0 = e.dir ?? [1, 0], dl = Math.hypot(dir0[0], dir0[1]) || 1, dir = [dir0[0] / dl, 0, dir0[1] / dl], side = [-dir[2], 0, dir[0]];
    const f = fit(c, size0, e.minScr ?? 0.06, e.maxScr ?? 0.5), s = size0 * f;
    const spin = -Math.sign(dir[0] * RT[0] + dir[2] * RT[2] || 1);
    for (let j = 0; j < 7; j++) {
      const h1 = hash(seed * 3.3 + j), h2 = hash(seed * 5.1 + j * 2.7), dl = j * 0.035, a = age - dl;
      if (a < 0) continue;
      const go = 1 - Math.exp(-a * 3.2);
      const p = add3(add3(c, dir, s * (0.1 + 1.25 * go) * (0.45 + 0.7 * h1)), side, (h2 - 0.5) * s * 0.9);
      const sz = s * (0.38 + 0.75 * a) * (0.65 + 0.5 * h2) * (j === 0 ? 1.25 : 1) * (1 - smooth(0.35, life - dl, a)) * smooth(0, 0.05, a);
      p[1] += sz * 0.45 + s * 0.35 * a;
      const al = 1 - smooth(life - dl - 0.08, life - dl, a);
      E(j < 4 ? ['puff0', 'puff3', 'puff1', 'puff4'][(j + seed) % 4] : 'wisp' + (j % 2), p, sz, sz * 0.86, (h1 - 0.5) * 0.5 + spin * a * 2.6, al, [0.97, 0.95, 0.92]);
      if (al > 0.6) O(p, sz * 0.36);
    }
    for (let j = 0; j < 2; j++) {     // two little ones skittering ahead, low
      const h1 = hash(seed * 7.7 + j), a = age - 0.06 - j * 0.07;
      if (a < 0) continue;
      const p = add3(add3(c, dir, s * (0.6 + 1.6 * (1 - Math.exp(-a * 4))) * (0.8 + 0.4 * h1)), side, (j - 0.5) * s * 0.7);
      const sz = s * 0.34 * (1 - smooth(0.25, 0.6, a));
      p[1] += sz * 0.45 + s * 0.12 * Math.max(0, Math.sin(a * 10)) * Math.exp(-a * 4);
      E('wisp' + j, p, sz, sz * 0.9, a * 5 * spin, 1, [0.97, 0.95, 0.92]);
    }
  }

  function speed(e) {
    const from = v3(e.from), to = v3(e.to), age = e.age ?? 0, k = clamp(e.k ?? 1), seed = e.seed ?? 5, N = e.n ?? 7;
    if (k <= 0) return;
    const ax = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], L = Math.hypot(...ax);
    if (L < 1e-3) return;
    const width = e.width ?? 0.25, rot = angOf(ax), st = Math.floor(age * 12);
    const px = -Math.sin(rot), py = Math.cos(rot);
    for (let j = 0; j < N; j++) {
      const R = rng(seed * 977 + st * 131 + j * 17 + 1);
      R(); const across = ((N > 1 ? j / (N - 1) : 0.5) - 0.5) * width + (R() - 0.5) * (width / N);
      const len = L * (0.3 + 0.65 * R()) * (1 - 0.5 * Math.abs(across) / Math.max(width, 1e-3));
      const head = 1 - 0.28 * R() - 0.25 * Math.abs(across) / Math.max(width, 1e-3);
      const u = head - len / L / 2;
      const p0 = [lerp(from[0], to[0], u), lerp(from[1], to[1], u), lerp(from[2], to[2], u)];
      const p = [p0[0] + (RT[0] * px + UP[0] * py) * across, p0[1] + (RT[1] * px + UP[1] * py) * across, p0[2] + (RT[2] * px + UP[2] * py) * across];
      const th = Math.max((width / N) * (0.8 + 0.9 * R()), scrH(depth(p)) * 0.005);
      const white = (j + st) % 3 === 1;
      E(white ? 'streakW' : j % 2 ? 'streak1' : 'streak0', p, len * (white ? 1.15 : 1), th * (white ? 0.95 : 1.1), rot, k * (0.75 + 0.25 * R()));
    }
  }

  function lightning(e) {
    const a = v3(e.a), b = v3(e.b), age = e.age ?? 0, k = clamp(e.k ?? 1), seed = e.seed ?? 7;
    if (k <= 0) return;
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...ab);
    if (L < 1e-3) return;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], dm = depth(mid), sh = scrH(dm);
    const rot = angOf(ab), px = -Math.sin(rot), py = Math.cos(rot);
    const PERP = [RT[0] * px + UP[0] * py, RT[1] * px + UP[1] * py, RT[2] * px + UP[2] * py];
    const st = Math.floor(age * 12), R = rng(seed * 7919 + st * 104729 + 3);
    const fl = R(), blank = fl < 0.12;
    const I = k * (blank ? 0.35 : 0.8 + 0.2 * R());
    const thick = Math.max(Math.min(L * 0.05, 0.08), sh * 0.009);
    const amp = Math.min(L * 0.075, 0.16) + sh * 0.006;
    // the main bolt: irregular steps, mostly alternating kinks, pinned at both eyes
    const us = [0];
    while (us[us.length - 1] < 1) us.push(us[us.length - 1] + (0.06 + 0.09 * R()) * Math.min(1, 1.6 / Math.max(L, 0.5) + 0.4));
    us[us.length - 1] = 1;
    const M = us.length - 1, pts = [];
    let sg = R() < 0.5 ? 1 : -1;
    for (let i = 0; i <= M; i++) {
      const u = us[i], env = Math.pow(Math.sin(Math.PI * u), 0.5);
      if (R() < 0.78) sg = -sg;
      const o = i === 0 || i === M ? 0 : sg * (0.25 + 0.75 * R()) * amp * env;
      pts.push(add3([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], PERP, o));
    }
    const K0 = dm - 0.05;
    const segs = [[pts, thick]];
    // forks: short, raking off at ~35° from the travel direction
    const nf = 1 + Math.floor(R() * 2.2);
    for (let fk = 0; fk < nf; fk++) {
      const i0 = 1 + Math.floor(R() * (M - 2)), p0 = pts[i0], dirS = R() < 0.5 ? -1 : 1, fwd = R() < 0.5 ? 1 : -1;
      const fp = [p0];
      let q = p0;
      const fl2 = Math.min(L * (0.06 + 0.06 * R()), 0.22);
      for (let j = 0; j < 3; j++) { q = add3(add3(q, ab, (fwd * fl2 * (0.5 + 0.5 * R())) / L), PERP, dirS * fl2 * (j % 2 ? -0.15 : 0.75) * (0.7 + 0.6 * R())); fp.push(q); }
      segs.push([fp, thick * 0.55]);
    }
    for (const [P, th] of segs) {
      for (let i = 0; i < P.length - 1; i++) {
        const p = P[i], q = P[i + 1], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], sl = Math.hypot(...d), c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], r = angOf(d);
        E('boltGlow', c, sl + th * 4, th * 5, r, I * 0.5, colOf(e.color ?? 'cyan'), 1, K0 + 0.003);
        E('boltInk', c, sl + th * 1.3, th * 2.1, r, Math.min(1, I * 1.2), WHITE, 0, K0 + 0.002);
        E('boltCore', c, sl + th * 0.75, th * 1.15, r, Math.min(1, I * 1.2), WHITE, 0, K0 + 0.001);
      }
    }
    // sparks at both eyes and the clash
    const cl = pts[Math.round(M * (0.42 + 0.16 * hash(seed + Math.floor(age * 3))))];
    for (const [p, s0, j] of [[a, 1, 0], [b, 1, 1], [cl, 1.6, 2]]) {
      const tw = 0.65 + 0.35 * Math.sin(age * 40 + j * 2);
      E('glow', p, thick * 9 * s0, thick * 9 * s0, 0, I * 0.7, colOf(e.color ?? 'cyan'), 1, K0);
      E('spark', p, thick * 7 * s0 * tw, thick * 7 * s0 * tw, st * 0.7 + j, I, WHITE, 1, K0 - 0.001);
    }
    for (let j = 0; j < 6; j++) {     // little sparks spitting off the clash
      const ph = (age * 3 + j / 6) % 1, an = hash(seed + j * 3.3 + Math.floor(age * 3 + j / 6) * 1.7) * TAU;
      const p = vp(cl, Math.cos(an) * thick * (2 + 10 * ph), Math.sin(an) * thick * (2 + 10 * ph) - ph * ph * thick * 6);
      E('spark', p, thick * 2.4 * (1 - ph), thick * 2.4 * (1 - ph), an, I * (1 - ph), colOf(e.color ?? 'cyan'), 1, K0 - 0.002);
    }
  }

  // emotes ------------------------------------------------------------------
  function emote(e) {
    const age = e.age ?? 0;
    if (age < 0) return;
    let c = v3(e.c);
    const size0 = e.size ?? 0.22, seed = e.seed ?? 11, kind = e.kind ?? 'surprise';
    const f = fit(c, size0, e.minScr ?? 0.055, e.maxScr ?? 0.22), s = size0 * f * 1.25;
    const c0 = c;
    c = kind === 'dizzy' ? c0 : toCam(c0, e.push ?? s * 0.7);
    const K = depth(c) - 0.12;
    const P = pop(age), bob = Math.sin(age * 5.2 + seed) * s * 0.05;
    const wob = Math.sin(age * 6.5 + seed * 2) * 0.07;
    const top = (dy) => vp(c, 0, s * dy + bob);
    const al = clamp(e.k ?? 1);
    if (al <= 0) return;
    switch (kind) {
      case 'surprise': case '!': {
        E('bang', top(0.55), s * P, s * P * 1.05, wob * 0.6 - 0.08, al, WHITE, 0, K);
        for (let j = 0; j < 3; j++) {   // emphasis ticks
          const an = Math.PI / 2 + (j - 1) * 0.8, rr = s * (0.6 + 0.2 * clamp(age / 0.15));
          const p = vp(c, Math.cos(an) * rr * 0.95, s * 0.5 + Math.sin(an) * rr * 0.8 + bob);
          const tk = 1 - smooth(0.35, 0.6, age % 1.4);
          E('streak0', p, s * 0.3 * P * tk, s * 0.09 * tk, an, al, WHITE, 0, K + 0.001);
        }
        break;
      }
      case 'question': case '?':
        E('quest', top(0.55), s * P, s * P * 1.05, wob - 0.1 + Math.sin(age * 2.2) * 0.12, al, WHITE, 0, K);
        break;
      case 'typing': case '...': {
        // the chat "…" indicator: a bubble with three dots bouncing in turn (loops every 0.9 s)
        const bc = top(0.55);
        E('bubble', bc, s * 1.5 * P, s * P, 0, al, WHITE, 0, K + 0.002);
        for (let j = 0; j < 3; j++) {
          const ph = ((age * 1.1 - j * 0.18) % 1 + 1) % 1, b = Math.max(0, Math.sin(ph * TAU)) * (ph < 0.5 ? 1 : 0);
          E('tdot', vp(bc, (j - 1) * s * 0.36, s * (0.03 + 0.12 * b)), s * 0.24 * P, s * 0.24 * P, 0, al * (0.55 + 0.45 * b), WHITE, 0, K);
        }
        break;
      }
      case 'petal': {
        // a single petal flutters down onto the spot and settles there
        const fall = clamp(age / 1.1), sway = Math.sin(age * 6) * (1 - fall);
        const p = vp(c0, s * 0.6 * sway, s * 2.2 * (1 - fall) * (1 - fall));
        E('petal', p, s * 0.42, s * 0.42 * (0.6 + 0.4 * Math.abs(Math.cos(age * 5 * (1 - fall)))), sway * 0.8 + 0.3, al, WHITE, 0, K - 0.003);
        break;
      }
      case 'battery': {
        // out of compute: an empty battery, its last red sliver blinking
        const bc = top(0.6), bl = (age * 3.2) % 1 < 0.55 ? 1 : 0.15;
        E('batt', bc, s * 1.45 * P, s * 0.87 * P, wob * 0.4, al, WHITE, 0, K + 0.002);
        E('battR', vp(bc, -s * 0.42, 0), s * 0.13 * P, s * 0.3 * P, wob * 0.4, al * bl, WHITE, 0, K);
        break;
      }
      case 'anger': {
        const th = 1 + 0.16 * Math.pow(Math.abs(Math.sin(age * 7.5)), 3);
        E('anger', vp(c, s * 0.4, s * 0.22 + bob * 0.3), s * 0.75 * P * th, s * 0.75 * P * th, 0.15, al, WHITE, 0, K);
        break;
      }
      case 'sweat': {
        const sl = (age * 0.12) % 0.25;
        E('drop', vp(c, s * 0.48, -s * (0.02 + sl)), s * 0.75 * P, s * 0.75 * P, -0.25, al, WHITE, 0, K);
        for (let j = 0; j < 3; j++) {   // drops flying off (they shrink away)
          const per = 0.62, ph = ((age + (j * per) / 3) / per) % 1, side = j === 1 ? -1 : 1;
          const x = side * s * (0.3 + 0.7 * ph), y = s * (0.2 + 0.55 * ph - 0.75 * ph * ph);
          const ang = Math.atan2(0.55 - 1.5 * ph, side * 0.75);
          const z = s * 0.42 * P * (1 - smooth(0.65, 1, ph)) * smooth(0, 0.1, ph);
          E('drop', vp(c, x, y), z, z, ang + Math.PI / 2, al, WHITE, 0, K + 0.001);
        }
        break;
      }
      case 'heart': {
        const hb = 1 + 0.1 * Math.max(0, Math.sin(age * 9)) ** 4;
        E('heart', top(0.55), s * 0.9 * P * hb, s * 0.9 * P * hb, wob, al, WHITE, 0, K);
        for (let j = 0; j < 2; j++) {
          const ph = (age * 0.65 + j * 0.5) % 1, z = s * 0.4 * (0.6 + 0.5 * ph) * Math.sin(Math.PI * ph) * smooth(0.25, 0.4, age);
          E('heart', vp(c, (j ? -1 : 1) * s * (0.45 + 0.15 * Math.sin(ph * 6)), s * (0.4 + 1.0 * ph)), z, z, j ? 0.3 : -0.3, al, WHITE, 0, K + 0.002);
        }
        break;
      }
      case 'note': {
        for (let j = 0; j < 3; j++) {
          const ph = (age * 0.55 + j / 3) % 1, x = s * (0.15 + 0.5 * ph + 0.14 * Math.sin(ph * 9 + j)) * (j % 2 ? -1 : 1), y = s * (0.3 + 0.8 * ph);
          const sz = s * 0.6 * (0.8 + 0.3 * ph) * Math.min(1, Math.sin(Math.PI * ph) * 3) * pop(age - j * 0.1);
          E(j % 2 ? 'note1' : 'note0', vp(c, x, y), sz, sz, Math.sin(ph * 8 + j) * 0.3, al, WHITE, 0, K + j * 0.001);
        }
        break;
      }
      case 'zzz': {
        for (let j = 0; j < 3; j++) {
          const ph = (age * 0.42 + j / 3) % 1;
          const sz = s * (0.4 + 0.5 * ph) * smooth(0, 0.12, ph) * (1 - smooth(0.78, 1, ph));
          E('zee', vp(c, s * (0.15 + 0.5 * ph + 0.06 * Math.sin(ph * 7)), s * (0.25 + 0.75 * ph)), sz, sz, -0.15 + 0.15 * Math.sin(ph * 5), al, WHITE, 0, K + j * 0.001);
        }
        break;
      }
      case 'sparkle': {
        for (let j = 0; j < 6; j++) {
          const an = j * 1.05 + 0.4 + hash(seed + j) * 0.5, rr = s * (0.5 + 0.25 * hash(seed + j * 2));
          const tw = 0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(age * (5 + j) + j * 1.7)), 2);
          const p = vp(c, Math.cos(an) * rr * 1.15, s * 0.2 + Math.sin(an) * rr * 0.9);
          E('spark', p, s * 0.7 * tw * P, s * 0.7 * tw * P, 0, al, colOf('gold'), 1, K);
          if (j % 2 === 0) E('star5', p, s * 0.32 * tw * P, s * 0.32 * tw * P, age * 2 + j, al, WHITE, 0, K - 0.001);
        }
        break;
      }
      case 'gloom': {
        const dn = smooth(0, 0.35, age);
        E('gloomL', vp(c, 0, -s * (0.3 - 0.1 * dn) + bob * 0.2), s * 1.2, s * 1.5 * dn, Math.sin(age * 1.3) * 0.03, al, WHITE, 0, K + 0.003);
        E('gloomC', vp(c, Math.sin(age * 1.7) * s * 0.06, s * 0.62 + bob), s * 1.1 * P, s * 0.73 * P, Math.sin(age * 2.1) * 0.05, al, WHITE, 0, K);
        for (let j = 0; j < 3; j++) {   // drizzle
          const ph = (age * 1.6 + j / 3) % 1;
          E('streak0', vp(c, s * (-0.25 + j * 0.25), s * (0.32 - 0.45 * ph)), s * 0.16 * Math.sin(Math.PI * ph), s * 0.035, -Math.PI / 2, al * 0.85, WHITE, 0, K + 0.001);
        }
        break;
      }
      case 'steam': {
        for (let j = 0; j < 4; j++) {
          const side = j % 2 ? -1 : 1, ph = (age * 1.7 + j / 4) % 1;
          const sz = s * 0.66 * (0.6 + 0.8 * ph) * Math.min(1, Math.sin(Math.PI * Math.min(1, ph * 1.05)) * 2.5) * smooth(0, 0.12, age);
          E('steam', vp(c, side * s * (0.32 + 0.38 * ph), s * (0.08 + 0.7 * ph)), sz * (side < 0 ? -1 : 1), sz, side * ph * 0.8, al, WHITE, 0, K + 0.001 * j);
        }
        break;
      }
      case 'shock': {
        const ctr = vp(c, 0, -s * 0.3), st = Math.floor(age * 12);
        for (let j = 0; j < 12; j++) {
          const an = (j / 12) * TAU + 0.13, jit = hash(seed + j * 3 + st * 0.71);
          const rr = s * (0.78 + 0.1 * jit + 0.2 * (1 - clamp(age / 0.12)));
          const p = vp(ctr, Math.cos(an) * rr * 1.1, Math.sin(an) * rr);
          E(j % 2 ? 'streak0' : 'streak1', p, s * (0.4 + 0.16 * jit) * P, s * 0.12, an, al, WHITE, 0, K + 0.001);
        }
        break;
      }
      case 'laugh': {
        for (const side of [-1, 1]) {
          const b = Math.abs(Math.sin(age * 11 + (side > 0 ? 0 : 1.2)));
          E('laugh', vp(c, side * s * 0.6, -s * 0.12 + s * 0.14 * b), s * 0.7 * P * side, s * 0.7 * P, side * (0.25 + 0.1 * b), al, WHITE, 0, K);
        }
        break;
      }
      case 'dizzy': {
        const ctr = vp(c, 0, s * 0.1);
        for (let j = 0; j < 4; j++) {
          const an = age * 4.6 + (j * TAU) / 4;
          const p = [ctr[0] + Math.cos(an) * s * 0.62, ctr[1] + Math.sin(an * 2) * s * 0.05, ctr[2] + Math.sin(an) * s * 0.62];
          const bird = j === 3;
          const vx = -Math.sin(an) * RT[0] + Math.cos(an) * RT[2];   // screen direction of travel
          const z = s * (bird ? 0.46 : 0.36) * P;
          E(bird ? 'bird' : 'star5', p, z * (bird && vx < 0 ? -1 : 1), z, bird ? Math.sin(age * 12) * 0.15 : age * 3 + j, al);
        }
        break;
      }
      default: break;
    }
  }

  // the brawl / pile ----------------------------------------------------------
  const BIT_SIZE = { beret: 0.16, glasses: 0.15, bowtie: 0.12, cardboard: 0.1, card: 0.1, scrap: 0.08, star: 0.09, sock: 0.13 };
  const BIT_TILE = (b, j) => ({ beret: 'beret', glasses: 'glasses', bowtie: 'bowtie', star: 'star5', sock: 'sock' }[b] ?? (j % 2 ? 'card1' : 'card0'));
  function rotAbout(v, ax, an) {   // Rodrigues
    const c = Math.cos(an), s = Math.sin(an), d = v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2];
    return [v[0] * c + (ax[1] * v[2] - ax[2] * v[1]) * s + ax[0] * d * (1 - c), v[1] * c + (ax[2] * v[0] - ax[0] * v[2]) * s + ax[1] * d * (1 - c), v[2] * c + (ax[0] * v[1] - ax[1] * v[0]) * s + ax[2] * d * (1 - c)];
  }
  function brawl(e, pile) {
    const age = e.age ?? 0;
    if (age < 0) return;
    const c = v3(e.c), r0 = e.r ?? (pile ? 0.6 : 0.7), dur = e.dur ?? 2.6, k = clamp(e.k ?? 1), seed = e.seed ?? 1;
    const hits = e.hits ?? [], bits = e.bits ?? [];
    const roll = e.roll ?? [0, 0], sp = Math.hypot(roll[0], roll[1]);
    const rd = sp > 1e-4 ? [roll[0] / sp, 0, roll[1] / sp] : null;
    const lift0 = e.lift ?? (pile ? 0.12 * r0 : 0.8 * r0);
    const Cg = [c[0], c[1] + lift0, c[2]];
    const f = fit(Cg, r0 * 2, e.minScr ?? 0.13, e.maxScr ?? 10), r = r0 * f;
    const C = [c[0], c[1] + lift0 * f, c[2]];
    const clearing = age > dur * 0.5;
    const tc = step12(age);
    const toC = [CP[0] - C[0], CP[1] - C[1], CP[2] - C[2]], tl = Math.hypot(...toC); toC[0] /= tl; toC[1] /= tl; toC[2] /= tl;
    const screenRoll = rd ? clamp((rd[0] * RT[0] + rd[2] * RT[2]) * 3, -1, 1) : 0;
    // pump: a constant churn + a kick on every blow
    let kick = 0;
    for (const h of hits) if (age >= h) kick += Math.exp(-(age - h) * 11) * 0.16;
    const pump = 1 + 0.045 * Math.sin(tc * TAU * 2.4 + seed) + 0.03 * Math.sin(tc * TAU * 3.9 + 1) + kick;
    const kin = clearing ? 1 : k, kout = clearing ? k : 1;
    const rollAx = rd ? [rd[2], 0, -rd[0]] : null;    // up × dir: the top rolls forward
    const spin = rd ? Math.max(sp / Math.max(r, 0.1) * 0.9, 2.6) : 0;
    const rs = rng(seed * 4099 + 17);
    const sAx = [rs() - 0.5, 1.2, rs() - 0.5], sl = Math.hypot(...sAx); sAx[0] /= sl; sAx[1] /= sl; sAx[2] /= sl;
    const N = Math.round(clamp(e.puffs ?? (pile ? 26 : 30), 8, 44));
    const flat = pile ? 0.72 : 0.92, wide = pile ? 1.2 : 1.1;
    const ground = c[1];
    // the back wall: a few big darker puffs pushed away from the camera (members sit in front of it)
    const back = pile ? 2 : 3;
    for (let j = 0; j < back; j++) {
      const h1 = hash(seed * 1.3 + j * 7.1), an = j * 2.1 + seed;
      const p = add3(vp(C, Math.cos(an) * r * 0.25, Math.sin(an) * r * 0.18 + (pile ? r * 0.1 : 0)), toC, -r * 0.42);
      const wk = clearing ? smooth(0.5, 0.92, kout) : 1;
      const sz = r * (1.15 + 0.2 * h1) * pump * outBack(clamp(kin / 0.5)) * Math.pow(wk, 0.6);
      const al = smooth(0, 0.15, kin) * smooth(0, 0.2, wk);
      E(PUFFS[(j + seed) % 3], p, sz, sz * 0.95, (h1 - 0.5) * 0.4, al, [0.8, 0.77, 0.72]);
    }
    for (let i = 0; i < N; i++) {
      const h1 = hash(seed * 3.7 + i * 1.31), h2 = hash(seed * 5.9 + i * 2.17), h3 = hash(seed * 9.1 + i * 0.73), h4 = hash(seed * 2.3 + i * 4.1);
      // fibonacci shell, jittered
      const yy = 1 - (2 * (i + 0.5)) / N, rad = Math.sqrt(Math.max(0, 1 - yy * yy)), ph = i * 2.39996 + seed * 1.7;
      let d = [Math.cos(ph) * rad, yy, Math.sin(ph) * rad];
      if (pile && d[1] < -0.15) d = [d[0], -d[1] * 0.6 - 0.05, d[2]];          // the dome: fold the bottom up
      // churn: every puff wanders on the shell; the whole shell rolls (or boils about a tilted axis)
      d = rotAbout(d, [h2 - 0.5, h3 - 0.5, h1 - 0.5].map((x) => x / 0.9), 0.45 * Math.sin(tc * (2.5 + 3 * h2) + h1 * 9));
      if (rollAx) d = rotAbout(d, rollAx, tc * spin);
      else d = rotAbout(d, sAx, tc * (pile ? 0.6 : 1.4));
      const dl = Math.hypot(...d) || 1;
      d = [d[0] / dl, d[1] / dl, d[2] / dl];
      // appear / clear
      const front = d[0] * toC[0] + d[1] * toC[1] + d[2] * toC[2];
      const a0 = h4 * 0.55;
      const s_in = outBack(clamp((kin - a0) / 0.42));
      const thr = clamp(0.1 + 0.42 * h4 + 0.25 * front + 0.18 * d[1], 0, 0.9);
      const a_out = clearing ? smooth(thr, thr + 0.3, kout) : 1;
      const drift = clearing ? 1 - kout : 0;
      // windows: puffs on the camera side shrink in and out so the fighters show through
      const win = lerp(1, 0.12 + 0.88 * smooth(0.0, 0.7, Math.sin(tc * (2.6 + 2.4 * h3) + h1 * 13)), smooth(0.25, 0.75, front) * (pile ? 0.5 : 1) * (e.windows ?? 1));
      const boil = 0.84 + 0.22 * Math.sin(tc * (6 + 6 * h3) + h2 * 11);
      const shell = r * (0.6 + 0.14 * Math.sin(tc * (4 + 3 * h1) + h3 * 7)) * lerp(0.25, 1, s_in);
      let p = [C[0] + d[0] * shell * wide * pump, C[1] + d[1] * shell * flat * pump, C[2] + d[2] * shell * wide * pump];
      if (drift > 0) {
        p = add3(p, [d[0], d[1] * 0.35, d[2]], drift * r * (0.45 + 0.5 * h1));
        p[1] += drift * r * (0.05 + 0.15 * h2);
        if (rd) p = add3(p, rd, drift * r * 0.4);
      }
      const sz = r * (0.62 + 0.36 * h1) * boil * s_in * win * (1 + 0.25 * drift) * Math.pow(a_out, 0.7);
      if (p[1] < ground + sz * 0.53) p[1] = ground + sz * 0.53;
      // painted volume: the underside and the back are darker beige, the top catches the light
      const lit = lerp(0.88, 1.03, smooth(-0.7, 0.6, d[1])) * lerp(0.95, 1.0, smooth(-0.4, 0.4, front));
      const al = clamp((kin - a0) / 0.1) * smooth(0, 0.15, a_out);
      const tile = PUFFS[Math.floor(h2 * 6 + seed) % 6];
      const rot = (h3 - 0.5) * 0.7 + Math.sin(tc * (3 + 2 * h1) + h4 * 5) * 0.18 - screenRoll * tc * 0.6;
      E(tile, p, sz * (h2 > 0.5 ? -1 : 1), sz, rot, al, [lit, lit * 0.985, lit * 0.965]);
      if (al > 0.6 && s_in > 0.6) O(p, sz * 0.37);
    }
    // dust skirt round the base
    const M = pile ? 10 : 9;
    for (let j = 0; j < M; j++) {
      const h1 = hash(seed * 6.1 + j * 3.3), an = (j / M) * TAU + h1 * 0.6 + tc * 0.4;
      const rr = r * (pile ? 1.05 : 0.88) * (1 + 0.12 * Math.sin(tc * 5 + j)) * (1 + 0.6 * (clearing ? 1 - kout : 0));
      const sz = r * (0.5 + 0.18 * h1) * (0.85 + 0.2 * Math.sin(tc * 7 + j * 2)) * outBack(clamp(kin / 0.6));
      const so = clearing ? smooth(0.0, 0.5, kout) : 1;
      const szz = sz * Math.pow(so, 0.6);
      const p = [c[0] + Math.cos(an) * rr, ground + szz * 0.37, c[2] + Math.sin(an) * rr];
      const al = smooth(0, 0.2, kin) * smooth(0, 0.1, so);
      E(PUFFS[(j + 2) % 6], p, szz * (j % 2 ? -1 : 1), szz * 0.72, (h1 - 0.5) * 0.3, al, [0.9, 0.88, 0.84]);
      if (al > 0.6) O(p, szz * 0.3);
    }
    // the trail streaming out behind a rolling ball
    if (rd) for (let j = 0; j < 6; j++) {
      const ph = (age * (1.2 + sp * 0.35) + j / 6) % 1, h1 = hash(seed + j * 1.9 + Math.floor(age * (1.2 + sp * 0.35) + j / 6) * 3.1);
      const p = add3(c, rd, -(r * 0.85 + ph * (r * 0.6 + sp * 0.45)));
      const sd = [-rd[2], 0, rd[0]];
      const q = add3(p, sd, (h1 - 0.5) * r * 0.9);
      const sz = r * (0.32 + 0.45 * ph) * (1 - smooth(0.45, 1, ph)) * smooth(0, 0.12, ph) * kout;
      q[1] = ground + sz * 0.45 + ph * r * 0.3;
      E(PUFFS[(j + 1) % 6], q, sz, sz * 0.85, ph * 2 * -screenRoll, smooth(0, 0.2, kin), [0.93, 0.91, 0.87]);
    }
    const busy = kin > 0.6 && (!clearing || kout > 0.75);
    // ink swooshes whipping round the silhouette (on twos)
    if (busy) for (let j = 0; j < (pile ? 5 : 7); j++) {
      const per = 0.38 + 0.16 * hash(seed + j * 3.7), t0 = j * 0.123, cyc = Math.floor((age + t0) / per), u = ((age + t0) / per) % 1;
      if (u > 0.62) continue;
      const uu = Math.floor(u * per * 12) / (per * 12);
      const hh = hash(seed * 1.9 + j * 11 + cyc * 7.3), an = hh * TAU;
      const rr = r * (pile ? 0.9 : 0.92) * pump;
      const p = toCam(vp(C, Math.cos(an) * rr * wide, Math.sin(an) * rr * flat + (pile ? r * 0.15 : 0)), r * 0.95);
      const sz = r * (0.95 + 0.4 * hash(seed + cyc * 2.1 + j)) * (0.7 + 0.3 * smooth(0, 0.2, uu));
      const al = smooth(0, 0.08, uu) * (1 - smooth(0.45, 0.62, uu));
      E(j % 2 ? 'swoosh1' : 'swoosh0', p, sz * (hh > 0.5 ? 1 : -1), sz * 0.5, an - Math.PI / 2 + (hh > 0.5 ? 1 : -1) * (uu * 1.3 - 0.4), al, WHITE, 0, depth(p) - 0.01);
    }
    // the opening "BAM" as the cloud bursts into being
    if (!clearing && age < 0.42) impact({ age, size: r * 1.5, color: 'white', seed: seed + 99, push: r * 0.9, glow: 0.3, ringK: 0.7 }, C, depth(C) - r);
    // blows: a spiky flash on the camera side, puffs bursting out
    hits.forEach((h, hi) => {
      const a = age - h;
      if (a < 0 || a > 0.5) return;
      const hh = hash(seed * 3.1 + hi * 5.7), an = hh * TAU;
      const at = toCam(vp(C, Math.cos(an) * r * 0.55 * wide, Math.sin(an) * r * 0.45 * flat + (pile ? r * 0.2 : 0)), r * 0.9);
      impact({ age: a, size: r * (0.95 + 0.3 * hash(seed + hi)), color: hi % 2 ? 'white' : 'gold', seed: seed * 7 + hi, push: 0, glow: 0.35, ringK: 0.6 }, at, depth(at) - r * 0.5);
      for (let j = 0; j < 4; j++) {
        const b = an + (j - 1.5) * 0.55, go = 1 - Math.exp(-a * 7), sz = r * (0.45 + 0.3 * a) * (0.8 + 0.4 * hash(hi + j)) * (1 - smooth(0.2, 0.36, a)) * smooth(0, 0.06, a);
        const p = vp(add3(C, toC, r * 0.4), Math.cos(b) * r * (0.7 + 0.55 * go) * wide, Math.sin(b) * r * (0.55 + 0.5 * go) * flat);
        E(PUFFS[(j + hi) % 6], p, sz, sz, b * 0.2, kout, [0.97, 0.95, 0.92]);
      }
      // little stars thrown out (they don't land)
      for (let j = 0; j < 3; j++) {
        const b = an + (j - 1) * 0.9 + 0.3, v = r * (2.4 + hash(hi * 3 + j));
        const p = vp(add3(C, toC, r * 0.6), Math.cos(b) * v * a, Math.sin(b) * v * a * 0.8 + r * 0.6 * a - 4.5 * a * a);
        E('star5', p, r * 0.2, r * 0.2, a * 9 * (j % 2 ? 1 : -1), 1 - smooth(0.32, 0.5, a), WHITE, 0, depth(p) - 0.02);
      }
    });
    // props flung out on the blows: fly, bounce once, lie on the ground
    const bitsK = e.bitsK ?? 1;
    bits.forEach((b, j) => {
      const tl = hits.length ? hits[j % hits.length] + 0.03 * Math.floor(j / hits.length) : dur * (0.18 + 0.5 * hash(seed + j * 2.9));
      const tau = age - tl;
      if (tau < 0) return;
      const hb = hash(seed * 8.3 + j * 3.9), an = hb * TAU, sz = (BIT_SIZE[b] ?? 0.1) * f;
      const hor = [Math.cos(an), 0, Math.sin(an)];
      const p0 = add3([C[0], C[1] + r * 0.3, C[2]], hor, r * 0.55);
      const vh = (0.6 + 0.7 * hash(seed + j * 7.7)) * Math.sqrt(r / 0.7), vy = (2.5 + 1.1 * hash(seed + j * 1.1)) * Math.sqrt(r / 0.7), g = 7.5;
      const restY = ground + sz * 0.22;
      // first flight
      const tA = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, p0[1] - restY))) / g;
      let x, y, rot, lying = 0;
      const sgn = hb > 0.5 ? 1 : -1, w = sgn * (7 + 6 * hash(j * 3.3 + seed));
      if (tau < tA) { x = vh * tau; y = p0[1] + vy * tau - 0.5 * g * tau * tau; rot = w * tau; }
      else {
        const vb = vy * 0.32, tB = (2 * vb) / g, tt = tau - tA;
        if (tt < tB) { x = vh * tA + vh * 0.45 * tt; y = restY + vb * tt - 0.5 * g * tt * tt; rot = w * tA + w * 0.4 * tt; lying = clamp(tt / tB) * 0.5; }
        else { const ts = Math.min(tt - tB, 0.25); x = vh * tA + vh * 0.45 * tB + vh * 0.2 * ts * (1 - ts / 0.5); y = restY; rot = w * tA + w * 0.4 * tB; lying = 1; }
      }
      const restRot = (hash(j + seed * 0.3) - 0.5) * 0.5;
      const rr = lying >= 1 ? restRot : rot;
      const p = [p0[0] + hor[0] * x, y, p0[2] + hor[2] * x];
      const sq = 1 - 0.38 * lying;
      E(BIT_TILE(b, j), p, sz, sz * sq, b === 'beret' && lying >= 1 ? restRot * 0.3 : rr, bitsK);
    });
    // the dog-pile's tiny bodies hopping on top
    if (pile) {
      const B = e.bodies ?? 7;
      for (let j = 0; j < B; j++) {
        const h1 = hash(seed * 4.4 + j * 2.3), h2 = hash(seed * 7.2 + j * 1.7), rate = 2.2 + 1.6 * h1;
        const cyc = Math.floor(age * rate + h2), u = (age * rate + h2) % 1;
        const hc = hash(seed + j * 13 + cyc * 3.7);
        const an = hc * TAU, rr = r * (0.15 + 0.5 * hash(cyc * 1.3 + j));
        // dome surface height at that radius
        const top = Math.sqrt(Math.max(0, 1 - (rr / (r * wide)) ** 2)) * r * 0.62 * flat + lift0 * f;
        const hop = 4 * u * (1 - u) * r * (0.35 + 0.35 * h2);
        const sink = u < 0.12 ? (0.12 - u) / 0.12 : u > 0.9 ? (u - 0.9) / 0.1 : 0;
        const p = [c[0] + Math.cos(an) * rr, ground + top + hop + r * 0.08 - sink * r * 0.12, c[2] + Math.sin(an) * rr * 0.7];
        const sq = u < 0.12 || u > 0.9 ? 0.75 : 1 + 0.15 * Math.sin(Math.PI * u);
        const bs = (0.2 + 0.06 * hash(j * 2.2 + seed)) * f;
        const tile = hc < 0.6 ? 'bot' + Math.floor(hash(cyc + j * 5.5) * 6) : 'dot' + Math.floor(hash(cyc * 2 + j) * 4);
        const al = smooth(0.35, 0.6, kin) * (clearing ? smooth(0.5, 0.8, kout) : 1);
        E(tile, toCam(p, r * 0.12), bs / Math.sqrt(sq) * (hc > 0.8 ? -1 : 1), bs * sq, Math.sin(u * TAU + j) * 0.5 + (hc - 0.5) * 0.6, al);
      }
    }
    // during clearing: wisps drift away
    if (clearing && kout < 1) for (let j = 0; j < 7; j++) {
      const h1 = hash(seed * 2.9 + j * 4.3), an = h1 * TAU, dr = 1 - kout;
      const p = [C[0] + Math.cos(an) * r * (0.6 + 1.3 * dr), C[1] + r * (0.1 + 0.9 * dr * (0.5 + h1)), C[2] + Math.sin(an) * r * (0.6 + 1.3 * dr)];
      const sz = r * (0.35 + 0.25 * h1) * Math.sin(Math.PI * clamp(dr * 1.15));
      E('wisp' + (j % 2), p, sz, sz * 0.85, dr * 2 * (j % 2 ? 1 : -1), 1, [0.96, 0.94, 0.9]);
    }
  }

  // ---------------------------------------------------------------- layout at render time
  let list = [], ver = 0, done = -1;
  const lastCam = new THREE.Matrix4(), lastProj = new THREE.Matrix4();
  const iPos = aPos.array, iSz = aSz.array, iUv = aUv.array, iT = aTint.array;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  let cost = 0;
  function layout(cam) {
    if (done === ver && lastCam.equals(cam.matrixWorld) && lastProj.equals(cam.projectionMatrix)) return;
    const t0 = performance.now();
    done = ver; lastCam.copy(cam.matrixWorld); lastProj.copy(cam.projectionMatrix);
    const m = cam.matrixWorld.elements;
    RT[0] = m[0]; RT[1] = m[1]; RT[2] = m[2]; UP[0] = m[4]; UP[1] = m[5]; UP[2] = m[6]; BK[0] = m[8]; BK[1] = m[9]; BK[2] = m[10];
    for (const v of [RT, UP, BK]) { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; }
    CP[0] = m[12]; CP[1] = m[13]; CP[2] = m[14];
    tanH = Math.tan(((cam.fov ?? 35) * Math.PI) / 360) / (cam.zoom ?? 1);
    n = 0; no = 0;
    for (const e of list) {
      if (!e) continue;
      try {
        switch (e.type) {
          case 'brawl': brawl(e, false); break;
          case 'pile': brawl(e, true); break;
          case 'impact': impact(e, v3(e.c)); break;
          case 'dust': dust(e); break;
          case 'speed': speed(e); break;
          case 'emote': emote(e); break;
          case 'lightning': lightning(e); break;
          case 'flash': flash(e); break;
          case 'cloudBurst': cloudBurst(e); break;
          case 'powerAura': powerAura(e); break;
          default: break;
        }
      } catch (err) { console.error('toon', e.type, err); }
    }
    // back-to-front
    const ord = ORD.slice(0, n);
    ord.sort((a, b) => KEY[b] - KEY[a]);
    for (let j = 0; j < n; j++) {
      const i = ord[j], s4 = i * 4, d4 = j * 4;
      iPos[d4] = P4[s4]; iPos[d4 + 1] = P4[s4 + 1]; iPos[d4 + 2] = P4[s4 + 2]; iPos[d4 + 3] = P4[s4 + 3];
      iSz[d4] = S4[s4]; iSz[d4 + 1] = S4[s4 + 1]; iSz[d4 + 2] = S4[s4 + 2]; iSz[d4 + 3] = S4[s4 + 3];
      iUv[d4] = U4[s4]; iUv[d4 + 1] = U4[s4 + 1]; iUv[d4 + 2] = U4[s4 + 2]; iUv[d4 + 3] = U4[s4 + 3];
      iT[j * 3] = T3[i * 3]; iT[j * 3 + 1] = T3[i * 3 + 1]; iT[j * 3 + 2] = T3[i * 3 + 2];
    }
    geo.instanceCount = n;
    for (const at of [aPos, aSz, aUv, aTint]) { at.clearUpdateRanges(); at.addUpdateRange(0, Math.max(n, 1) * at.itemSize); at.needsUpdate = true; }
    // occluders face the camera
    cam.getWorldQuaternion(_q);
    for (let j = 0; j < no; j++) { _p.set(OC[j * 4], OC[j * 4 + 1], OC[j * 4 + 2]); _s.setScalar(OC[j * 4 + 3]); _m.compose(_p, _q, _s); occ.setMatrixAt(j, _m); }
    occ.count = no;
    occ.instanceMatrix.clearUpdateRanges(); occ.instanceMatrix.addUpdateRange(0, Math.max(no, 1) * 16); occ.instanceMatrix.needsUpdate = true;
    cost = performance.now() - t0;
  }
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (r, s, cam, rt) {
    if (prev) prev.call(this, r, s, cam, rt);
    if (cam && cam.isPerspectiveCamera && root.visible) layout(cam);
  };

  return {
    root, atlas: A,
    // list: this frame's effect instances; camera is optional (layout happens at render time)
    update(t, l = [], camera) {
      list = (l || []).filter(Boolean);
      ver++;
      if (camera && camera.isPerspectiveCamera) { camera.updateMatrixWorld(); layout(camera); }
    },
    set grey(v) { uGrey.value = v; },          // optional ink-wash grey-out (the curse / limit hit)
    get stats() { return { particles: n, occluders: no, ms: cost }; },
  };
}
