// The curse — Ōkami's cursed-zone dressing for the summit while Clawd reigns, and the restoration wave
// that sweeps it away. Every effect is a pure function of (t, s): frames render in any order.
//
//   const curse = buildCurse(scene, opts?)   // opts.flowers (780), opts.petals (1600), opts.seed
//   await curse.ready                          // (optional) brush kanji are repainted once the font is loaded
//   curse.update(t, s)
//
// s (every field optional; a missing amount = 0 = hidden):
//   camPos [x,y,z]      camera position — the sky cover and the eclipse are placed around it (default summit)
//   ── sky ──
//   sky 0..1            ink storm-cloud cover over the whole sky: stepped sumi-e bands, dark red-black, lit red
//                       toward the eclipse; plus a low red-black fog wall at 600 m that swallows the far ranges
//   eclipse 0..1        the eclipsed sun: a red disc (#A3201C), an ink-black moon, a hot ring at the limb (blooms)
//                       and a ragged brush corona of red / ink-black / orange flames
//   sunDir [x,y,z]      direction from the camera toward the eclipse (put it behind Clawd's top edge)
//   eclipseSize deg     angular diameter of the red disc (default 26)
//   eclipseCover 0..1   how far the moon has slid over the disc (default 1 = annular, centred)
//   ── air & ground ──
//   mist 0..1           red-black ink wisps drifting low over the summit + floating ash flecks
//   mistC [x,y,z], mistR  centre / radius of the mist field (default summit [0,38,110], 34)
//   blight 0..1         purple (#6B4A7A) cursed ground: darkened, veined, swirled, a ragged spreading front
//   blightC [x,y,z], blightR  spread centre / current radius in metres (conforms to the terrain, z ≤ 116.4)
//   kanji 0..1          floating brush kanji 呪 / 闇 with a red aura, drifting up and fading in cycles
//   cranes τ            seconds since a flock of white cranes burst out of the cloud sea (undefined/<0 = hidden)
//   craneFrom [[x,y,z],…]  burst points (default either side of Clawd: [±22, 22, 132])
//   barrier 0..1        an Ōkami battle barrier: a ring wall of red-orange brush kanji on ink rising from the ground
//   barrierC [x,y,z], barrierR, barrierH  (default [0,38,118], 31 m, 26 m)
//   spill 0..1          cloud waterfalls pouring off Clawd as it rises
//   spillAnchors [{ p:[x,y,z], dir:[dx,dz] (outward), w (edge width m), v:[vx,vy,vz] (anchor velocity, m/s) }]
//                       — clawd.spillPoints() gives them; pass v = the rise speed so the streams trail behind
//   ── the defeat ──
//   ring { amt, from:[x,y,z], c:[x,y,z], n:[x,y,z], R, r0, fly, lock, spin, flare }   THE GOLD RESET RING: a thick
//                       brushed gold ↻ (open circle + arrowhead, blooming). fly 0→1 carries it from `from` (the
//                       button) up in a high arc to the belt centre `c`, growing from r0 to 1.2·R and turning from
//                       facing the camera to the belt axis `n`; lock 0→1 snaps it tight to R (with a flash); spin =
//                       its rotation about its axis (radians — drive it negative for the rewind); flare 0→1 bursts
//                       it outward and fades it. A trail of gold motes follows the flight.
//   beacon { p:[x,y,z], amt, size }  a golden beacon on the Spark so it reads at any scale: a soft halo
//                       (size × the camera distance, default 0.07 → ~4° wide) and slowly turning light rays
//   ── restoration ──
//   bloomC [x,y,z], bloomR  the restoration wave: a gold-pink front ring travels out on the ground at radius bloomR;
//                       flowers (sakura + chrysanthemum) spring up behind it with an overshoot, and the blight
//                       is erased inside it
//   flowers 0..1        overall flower size (lets them stay after the wave, or shrink away)
//   petals 0..1         a petal storm spiralling around bloomC (fraction of the petals in the air)
//
// Layers: all air/sky effects are layer 1 (colour only, no depth, no ink); cranes, flowers and spill puffs are
// layer 0 (inked solids). Cost: ~3–6 ms of JS per frame with everything on.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Ink } from './ink.js';
import { heightAt } from './terrain.js';
import { clamp, lerp, smooth, rng, hash, TAU } from './kit.js';

const V3 = THREE.Vector3;
const GLSL_NOISE = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * 0.5 + vn(p * 2.03 + 1.7) * 0.27 + vn(p * 4.07 + 3.1) * 0.15 + vn(p * 8.13 + 5.3) * 0.08; }
`;
const springK = (tau, k = 5, w = 12) => (tau <= 0 ? 0 : 1 - Math.exp(-k * tau) * (Math.cos(w * tau) + (k / w) * Math.sin(w * tau)));
const SUMMIT = [0, 38, 110];

// ───────────────────────────── canvas painting ─────────────────────────────
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, o = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (o.repeat) t.wrapS = THREE.RepeatWrapping; return t; }
const KFONT = '"Hiragino Mincho ProN", "Hiragino Sans", "YuMincho", serif';

// a kanji painted like a brush: thickened, wobbled in slices, dry-brush streaks, splatter
function brushGlyph(g, ch, cx, cy, size, R, o = {}) {
  const S = Math.ceil(size * 1.4);
  const [mc, m] = canvas(S, S);
  m.fillStyle = '#000'; m.strokeStyle = '#000'; m.lineJoin = 'round'; m.lineWidth = size * 0.05;
  m.font = `600 ${size}px ${KFONT}`; m.textAlign = 'center'; m.textBaseline = 'middle';
  m.fillText(ch, S / 2, S / 2 + size * 0.04); m.strokeText(ch, S / 2, S / 2 + size * 0.04);
  // dry brush: knock streaks out along the stroke direction
  m.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 70; i++) {
    const y = R() * S, x = R() * S, len = size * (0.15 + R() * 0.5), a = -0.25 + (R() - 0.5) * 0.3;
    m.globalAlpha = 0.25 + R() * 0.6; m.lineWidth = 1 + R() * size * 0.012;
    m.beginPath(); m.moveTo(x, y); m.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); m.stroke();
  }
  m.globalAlpha = 1; m.globalCompositeOperation = 'source-over';
  // slice-wobble onto a second canvas (brush tremor)
  const [wc, w] = canvas(S, S);
  const n = 48;
  for (let i = 0; i < n; i++) {
    const y0 = (i / n) * S, hh = S / n + 1;
    const dx = Math.sin(i * 0.37 + R() * 0.4) * size * 0.012 + (R() - 0.5) * size * 0.006;
    w.drawImage(mc, 0, y0, S, hh, dx, y0, S, hh);
  }
  // colour it
  w.globalCompositeOperation = 'source-in';
  w.fillStyle = o.col ?? '#060203'; w.fillRect(0, 0, S, S);
  w.globalCompositeOperation = 'source-over';
  // glow underneath, then the glyph, then splatter
  if (o.glow) {
    g.save(); g.filter = `blur(${Math.round(size * 0.07)}px)`; g.globalAlpha = 0.9;
    const [gc, gg] = canvas(S, S); gg.drawImage(wc, 0, 0); gg.globalCompositeOperation = 'source-in'; gg.fillStyle = o.glow; gg.fillRect(0, 0, S, S);
    g.drawImage(gc, cx - S / 2, cy - S / 2); g.drawImage(gc, cx - S / 2, cy - S / 2);
    g.restore();
  }
  if (o.edge) { g.save(); g.filter = `blur(${Math.max(1, Math.round(size * 0.012))}px)`; g.globalAlpha = 0.9; for (const [ex, ey] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(wc, cx - S / 2 + ex * size * 0.018, cy - S / 2 + ey * size * 0.018); g.restore(); }
  g.drawImage(wc, cx - S / 2, cy - S / 2);
  g.fillStyle = o.col ?? '#060203';
  for (let i = 0; i < 26; i++) { const a = R() * TAU, r = size * (0.42 + R() * 0.3); g.globalAlpha = 0.5 + R() * 0.5; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1 + R() * size * 0.012, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
// a 2×2 atlas of floating curse kanji: black brush on a red aura
function kanjiAtlas(seed = 3) {
  const S = 512, [c, g] = canvas(S * 2, S * 2);
  const draw = () => {
    g.clearRect(0, 0, S * 2, S * 2);
    const R = rng(seed);
    ['呪', '闇', '呪', '闇'].forEach((ch, i) => {
      const x = (i % 2) * S + S / 2, y = Math.floor(i / 2) * S + S / 2;
      brushGlyph(g, ch, x, y, S * 0.62, R, { glow: i < 2 ? 'rgba(200,24,16,0.95)' : 'rgba(150,20,60,0.95)', col: '#070203' });
    });
  };
  draw();
  return { c, draw };
}
// the barrier's band of red-orange brush kanji (tiles horizontally)
function barrierStrip(seed = 9) {
  const W = 4096, H = 512, [c, g] = canvas(W, H);
  const draw = () => {
    g.clearRect(0, 0, W, H);
    const R = rng(seed);
    const ks = ['怨', '呪', '闇', '禍', '鬼', '邪', '魔', '滅'];
    ks.forEach((ch, i) => {
      const x = (i + 0.5) * (W / ks.length) + (R() - 0.5) * 60, y = H * (0.5 + (R() - 0.5) * 0.12);
      brushGlyph(g, ch, x, y, H * (0.66 + R() * 0.16), R, { col: '#ff6a2a', edge: true, glow: 'rgba(255,60,10,0.55)' });
    });
  };
  draw();
  return { c, draw };
}
// red-black mist wisps: 2 × 2 atlas of horizontal brushy streaks (white; tinted in the shader)
function wispAtlas(seed = 5) {
  const S = 512, [c, g] = canvas(S * 2, S);
  const R = rng(seed);
  for (let cell = 0; cell < 2; cell++) {
    const ox = cell * S;
    g.save();
    g.beginPath(); g.rect(ox, 0, S, S); g.clip();
    g.lineCap = 'round';
    for (let k = 0; k < 60; k++) {
      const y = S * (0.3 + 0.4 * R()), x0 = ox + S * (0.05 + R() * 0.3), x1 = ox + S * (0.6 + R() * 0.35);
      const amp = S * (0.03 + R() * 0.08);
      g.strokeStyle = `rgba(255,255,255,${0.05 + R() * 0.16})`;
      g.lineWidth = S * (0.01 + R() * R() * 0.12);
      g.beginPath(); g.moveTo(x0, y);
      g.bezierCurveTo(lerp(x0, x1, 0.33), y - amp, lerp(x0, x1, 0.66), y + amp, x1, y + (R() - 0.5) * amp);
      g.stroke();
    }
    // a couple of curling ink tendrils (sharper, the game's swirl hooks)
    for (let k = 0; k < 3; k++) {
      const cx = ox + S * (0.3 + R() * 0.4), cy = S * (0.4 + R() * 0.2), r0 = S * (0.05 + R() * 0.06);
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = S * 0.012;
      g.beginPath();
      for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * TAU * 1.3 + k, r = r0 * (1 - u * 0.8); const x = cx + Math.cos(a) * r + u * S * 0.15, y = cy + Math.sin(a) * r * 0.6; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    g.restore();
  }
  // soft vignette per cell
  g.globalCompositeOperation = 'destination-in';
  for (let cell = 0; cell < 2; cell++) {
    const gr = g.createRadialGradient(cell * S + S / 2, S / 2, S * 0.1, cell * S + S / 2, S / 2, S * 0.5);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(cell * S, 0, S, S);
  }
  return c;
}
function ashTexture() {
  const S = 128, [c, g] = canvas(S * 2, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.45);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(S * 1.2, S * 0.3); g.lineTo(S * 1.85, S * 0.45); g.lineTo(S * 1.7, S * 0.7); g.lineTo(S * 1.25, S * 0.62); g.closePath(); g.fill();
  return c;
}

// ───────────────────────────── camera-facing billboards ─────────────────────────────
const BB_VS = /* glsl */ `
attribute vec4 aP; attribute vec4 aR; attribute vec2 aA;
uniform float uCols, uRows; uniform vec2 uNear;
varying vec2 vUv; varying vec4 vR; varying float vFade;
void main() {
  vec4 mv = viewMatrix * vec4(aP.xyz, 1.0);
  float c = cos(aR.x), s = sin(aR.x);
  vec2 q = position.xy * aA * aP.w;
  mv.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  gl_Position = projectionMatrix * mv;
  float idx = aR.w;
  float col = mod(idx, uCols), row = floor(idx / uCols + 1e-3);
  vUv = vec2((uv.x + col) / uCols, (uv.y + (uRows - 1.0 - row)) / uRows);
  vR = aR;
  vFade = smoothstep(uNear.x, uNear.y, -mv.z) * step(0.0, aP.w);
}`;
const BB_FS = /* glsl */ `
uniform sampler2D tMap; uniform vec3 uC0, uC1; uniform float uAmt, uTexCol;
varying vec2 vUv; varying vec4 vR; varying float vFade;
void main() {
  vec4 t = texture2D(tMap, vUv);
  vec3 col = mix(mix(uC0, uC1, vR.z), t.rgb, uTexCol);
  float a = t.a * vR.y * uAmt * vFade;
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, a);
}`;
function billboards(n, map, o = {}) {
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  geo.setAttribute('uv', base.attributes.uv);
  const mk = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const aP = mk(4), aR = mk(4), aA = mk(2);
  geo.setAttribute('aP', aP); geo.setAttribute('aR', aR); geo.setAttribute('aA', aA);
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tMap: { value: map }, uC0: { value: new THREE.Color(o.c0 ?? 0x000000) }, uC1: { value: new THREE.Color(o.c1 ?? 0xffffff) },
      uAmt: { value: 1 }, uTexCol: { value: o.texCol ? 1 : 0 }, uCols: { value: o.cols ?? 1 }, uRows: { value: o.rows ?? 1 }, uNear: { value: new THREE.Vector2(...(o.near ?? [0.5, 3])) },
    },
    vertexShader: BB_VS, fragmentShader: BB_FS, transparent: true, depthWrite: false, blending: o.blending ?? THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  mesh.renderOrder = o.order ?? 2;
  return {
    mesh, mat, n,
    set(i, x, y, z, size, rot, alpha, tint, idx, ax = 1, ay = 1) {
      aP.setXYZW(i, x, y, z, size); aR.setXYZW(i, rot, alpha, tint, idx); aA.setXY(i, ax, ay);
    },
    hide(i) { aP.setW(i, -1); aR.setY(i, 0); },
    done() { aP.needsUpdate = true; aR.needsUpdate = true; aA.needsUpdate = true; },
  };
}

// ───────────────────────────── geometry: cranes, flowers, petals ─────────────────────────────
function shapeGeo(pts, rotX = Math.PI / 2) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 4);
  g.rotateX(rotX);
  return g;
}
function smoothShape(pts, seg = 6) {
  // closed Catmull-Rom through the points → a soft feather/petal outline
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new V3(x, y, 0)), true, 'centripetal');
  return c.getPoints(pts.length * seg).map((p) => [p.x, p.y]);
}
function craneGeos() {
  const wingIn = shapeGeo(smoothShape([[0, 0.15], [0.3, 0.16], [0.62, 0.12], [0.63, -0.12], [0.3, -0.2], [0, -0.24]], 5));
  const fringe = [];
  const fr = [[0.02, -0.18]];
  for (let i = 0; i <= 6; i++) { const x = 0.62 - (i / 6) * 0.6; fr.push([x, -0.15 + (i % 2 ? 0.02 : 0)]); fr.push([x - 0.05, i % 2 ? -0.3 : -0.42]); }
  const wingFringe = shapeGeo([[0.63, -0.08], ...fr.slice(1).reverse().slice(0, 0), [0.62, -0.2], [0.55, -0.4], [0.48, -0.26], [0.42, -0.44], [0.35, -0.28], [0.28, -0.45], [0.2, -0.3], [0.12, -0.44], [0.05, -0.3], [0.0, -0.36], [0.0, -0.16], [0.3, -0.12]]);
  const wingOut = shapeGeo(smoothShape([[0, 0.13], [0.35, 0.09], [0.66, 0.02], [0.8, -0.03], [0.7, -0.06], [0.76, -0.1], [0.62, -0.1], [0.66, -0.15], [0.5, -0.15], [0.3, -0.18], [0, -0.2]], 4));
  const neck = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(0, 0.05, 0.38), new V3(0, 0.12, 0.7), new V3(0, 0.12, 1.0), new V3(0, 0.15, 1.22)]), 20, 0.045, 10);
  return { wingIn, wingFringe, wingOut, neck, sphere: new THREE.SphereGeometry(1, 28, 18), beak: new THREE.ConeGeometry(0.024, 0.26, 12).rotateX(Math.PI / 2), leg: new THREE.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2) };
}
function buildCrane(G, M) {
  const root = new THREE.Group();
  const add = (geo, mat, p, s, parent = root, line = 0.03) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (s) m.scale.set(...s); m.castShadow = true; m.userData.line = line; parent.add(m); return m; };
  add(G.sphere, M.white, [0, 0, 0], [0.26, 0.22, 0.56]);
  add(G.neck, M.black, [0, 0, 0], null, root, 0.02);
  add(G.sphere, M.white, [0, 0.16, 1.27], [0.085, 0.08, 0.1], root, 0.015);
  add(G.sphere, M.red, [0, 0.215, 1.26], [0.05, 0.03, 0.06], root, 0.008);
  add(G.beak, M.beak, [0, 0.15, 1.45], null, root, 0.01);
  for (const s of [-1, 1]) {
    add(G.sphere, M.black, [0.07 * s, 0.05, -0.56], [0.09, 0.06, 0.26], root, 0.02);
    add(G.leg, M.leg, [0.05 * s, -0.17, -0.85], [1, 1, 0.95], root, 0.008);
  }
  add(G.sphere, M.black, [0, 0.09, -0.6], [0.08, 0.06, 0.24], root, 0.02);
  const wings = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(0.16 * s, 0.09, 0.12); root.add(sh);
    const side = new THREE.Group(); side.scale.x = s; sh.add(side);
    add(G.wingIn, M.white, [0, 0, 0], null, side, 0.022);
    add(G.wingFringe, M.black, [0, -0.005, 0], null, side, 0.015);
    const el = new THREE.Group(); el.position.set(0.6, 0, 0); side.add(el);
    add(G.wingOut, M.white, [0, 0, 0], null, el, 0.02);
    return { sh, el, s };
  });
  return { root, wings };
}
function sakuraFlowerGeo() {
  const parts = [];
  const base = new THREE.Color(0xfff3f5), tip = new THREE.Color(0xf29aa8), mid = new THREE.Color(0xf7c3cb);
  for (let k = 0; k < 5; k++) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.bezierCurveTo(0.2, 0.06, 0.26, 0.3, 0.12, 0.46); s.lineTo(0, 0.4); s.lineTo(-0.12, 0.46); s.bezierCurveTo(-0.26, 0.3, -0.2, 0.06, 0, 0);
    const g = new THREE.ShapeGeometry(s, 8);
    const p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, 0.12 * x * x * 4 - 0.04 * y);
      const c = base.clone().lerp(mid, smooth(0.05, 0.25, y)).lerp(tip, smooth(0.25, 0.46, y));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.rotateX(Math.PI / 2 - 0.42);
    g.rotateY((k / 5) * TAU);
    parts.push(g);
  }
  const ctr = new THREE.SphereGeometry(0.06, 14, 8); ctr.scale(1, 0.45, 1);
  const cc = []; for (let i = 0; i < ctr.attributes.position.count; i++) cc.push(0.9, 0.35, 0.12);
  ctr.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  ctr.deleteAttribute('uv');
  for (const g of parts) g.deleteAttribute('uv');
  const out = mergeGeometries([...parts, ctr]);
  out.computeVertexNormals();
  return out;
}
function kikuFlowerGeo() {
  const parts = [];
  for (const [n, len, wid, tilt, off] of [[18, 0.48, 0.055, 0.32, 0], [14, 0.32, 0.05, 0.75, 0.5]]) {
    for (let k = 0; k < n; k++) {
      const s = new THREE.Shape();
      s.moveTo(0, 0); s.quadraticCurveTo(wid, len * 0.4, wid * 0.5, len); s.lineTo(0, len * 0.94); s.lineTo(-wid * 0.5, len); s.quadraticCurveTo(-wid, len * 0.4, 0, 0);
      const g = new THREE.ShapeGeometry(s, 5);
      const p = g.attributes.position, col = [];
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, -0.15 * y * y); const v = lerp(0.62, 1.0, smooth(0, len, y)); col.push(v, v, v); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.deleteAttribute('uv');
      g.rotateX(Math.PI / 2 - tilt);
      g.rotateY(((k + off) / n) * TAU);
      parts.push(g);
    }
  }
  const ctr = new THREE.SphereGeometry(0.09, 16, 10); ctr.scale(1, 0.6, 1);
  const cc = []; for (let i = 0; i < ctr.attributes.position.count; i++) cc.push(0.55, 0.28, 0.08);
  ctr.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  ctr.deleteAttribute('uv');
  const out = mergeGeometries([...parts, ctr]);
  out.computeVertexNormals();
  return out;
}
function petalGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.bezierCurveTo(0.34, 0.12, 0.42, 0.62, 0.2, 0.96); sh.lineTo(0, 0.84); sh.lineTo(-0.2, 0.96); sh.bezierCurveTo(-0.42, 0.62, -0.34, 0.12, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, 0.22 * x * x); }
  g.translate(0, -0.45, 0);
  g.computeVertexNormals();
  return g;
}

// ───────────────────────────── shaders: sky cover, fog wall, eclipse, ground, barrier ─────────────────────────────
const SKY_VS = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FS = /* glsl */ `
varying vec3 vDir; uniform float uAmt, uTime; uniform vec3 uSun;
${GLSL_NOISE}
void main() {
  vec3 d = normalize(vDir);
  float el = d.y, az = atan(d.x, d.z);
  vec2 p = vec2(az * 2.6, el * 6.5);
  vec2 w = vec2(fbm(p * 0.45 + vec2(uTime * 0.01, 0.0)), fbm(p * 0.45 + 5.2));
  float n = fbm(p * 0.85 + w * 2.2 + vec2(uTime * 0.015, 0.0));
  float b1 = smoothstep(0.40, 0.43, n), b2 = smoothstep(0.55, 0.575, n), b3 = smoothstep(0.66, 0.68, n);
  vec3 c3 = vec3(0.13, 0.022, 0.024), c2 = vec3(0.06, 0.012, 0.016), c1 = vec3(0.028, 0.006, 0.01), c0 = vec3(0.012, 0.003, 0.005);
  vec3 col = mix(c3, c2, b1); col = mix(col, c1, b2); col = mix(col, c0, b3);
  float s = max(dot(d, normalize(uSun)), 0.0);
  float halo = pow(s, 5.0);
  col += vec3(0.85, 0.12, 0.04) * (pow(s, 30.0) * 0.9 + halo * 0.3) * (1.0 - b3 * 0.8);
  float edge = smoothstep(0.012, 0.0, abs(n - 0.415)) + smoothstep(0.012, 0.0, abs(n - 0.562)) * 0.7;
  col += vec3(0.7, 0.1, 0.03) * edge * (0.12 + halo * 1.6);
  col = mix(col, vec3(0.2, 0.035, 0.03), smoothstep(0.25, 0.0, el) * 0.6);
  gl_FragColor = vec4(col, uAmt * smoothstep(-0.25, -0.02, el));
}`;
const FOG_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FOG_FS = /* glsl */ `
varying vec3 vW; uniform float uAmt, uBase, uH, uTime; uniform vec3 uCol;
${GLSL_NOISE}
void main() {
  float a = atan(vW.x - cameraPosition.x, vW.z - cameraPosition.z);
  float y = (vW.y - uBase) / uH;
  float n = fbm(vec2(a * 9.0 + uTime * 0.01, y * 3.0));
  float k = (1.0 - smoothstep(0.15 + 0.3 * n, 0.85 + 0.15 * n, y));
  gl_FragColor = vec4(uCol * (0.7 + 0.5 * n), uAmt * k * 0.92);
}`;
const ECL_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ECL_FS = /* glsl */ `
varying vec2 vUv; uniform float uAmt, uTime, uCover; uniform vec2 uMoon;
${GLSL_NOISE}
vec4 over(vec4 top, vec4 bot) { float a = top.a + bot.a * (1.0 - top.a); return vec4((top.rgb * top.a + bot.rgb * bot.a * (1.0 - top.a)) / max(a, 1e-4), a); }
void main() {
  vec2 p = (vUv - 0.5) * 5.0;          // the disc has radius 1; the quad spans ±2.5
  float r = length(p), a = atan(p.y, p.x);
  vec4 o = vec4(0.0);
  // outer red glow
  float gl = exp(-max(r - 1.0, 0.0) * 1.6);
  o = vec4(vec3(0.6, 0.06, 0.03), gl * 0.6 * smoothstep(2.5, 1.6, r));
  // ragged brush corona: dark red, ink black, orange (outer → inner)
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float ang = a / 6.2832;
    float n = fbm(vec2(ang * (9.0 + fk * 5.0) + fk * 7.3, fk * 3.1 + uTime * 0.04 * (1.0 - fk)));
    float n2 = vn(vec2(ang * 40.0 + fk * 11.0, fk + uTime * 0.05));
    float reach = (k == 0 ? 0.95 : k == 1 ? 0.6 : 0.28) * pow(n, 1.4) * 2.0 * (0.75 + 0.5 * n2);
    float rr = 1.0 + reach;
    float m = smoothstep(rr, rr - 0.035, r) * step(0.98, r);
    vec3 ck = k == 0 ? vec3(0.55, 0.05, 0.03) : k == 1 ? vec3(0.008, 0.002, 0.002) : vec3(1.4, 0.32, 0.06);
    float al = k == 1 ? 0.95 : k == 0 ? 0.85 : 0.9;
    // dry-brush streaks along the flame
    float dry = smoothstep(0.25, 0.55, vn(vec2(ang * 160.0, r * 2.0 + fk)));
    o = over(vec4(ck, m * al * mix(0.65, 1.0, dry)), o);
  }
  // the red disc, painted with swirls
  float disc = smoothstep(1.0, 0.992, r);
  float sw = sin(a * 3.0 + r * 9.0 + fbm(p * 2.0) * 3.0);
  vec3 dc = vec3(0.37, 0.016, 0.012) * (0.85 + 0.15 * sw) * (0.8 + 0.4 * fbm(p * 3.0));
  o = over(vec4(dc, disc), o);
  // ink rim of the disc
  o = over(vec4(vec3(0.0), smoothstep(0.025, 0.0, abs(r - 1.0)) * 0.9), o);
  // the moon + the hot ring at its limb
  vec2 mp = p - uMoon;
  float rm = length(mp);
  float moonR = 0.93;
  float ring = smoothstep(0.09, 0.0, rm - moonR) * step(moonR - 0.002, rm) * disc;
  o = over(vec4(vec3(2.6, 0.9, 0.32), ring * uCover), o);
  float moon = smoothstep(moonR, moonR - 0.008, rm) * step(0.001, uCover);
  vec3 mc = vec3(0.012, 0.004, 0.004) + vec3(0.12, 0.01, 0.0) * smoothstep(moonR - 0.12, moonR, rm);
  o = over(vec4(mc, moon), o);
  gl_FragColor = vec4(o.rgb, o.a * uAmt);
}`;
const GROUND_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GROUND_COMMON = /* glsl */ `
varying vec3 vW;
uniform vec3 uBC, uFC; uniform float uBR, uBAmt, uFR, uFOn, uTime;
${GLSL_NOISE}
float blightMask(out float edge, out float veins, out float swirl) {
  vec2 q = vW.xz;
  float d = length(q - uBC.xz);
  float ang = atan(q.y - uBC.z, q.x - uBC.x);
  float n = fbm(q * 0.12);
  float ten = pow(fbm(vec2(ang * 5.0, d * 0.05)), 2.0) * 9.0;            // tendrils reaching out ahead
  float R = uBR * (0.85 + 0.3 * n) + ten * smoothstep(0.0, 8.0, uBR);
  float m = 1.0 - smoothstep(R - 1.6, R, d);
  edge = smoothstep(1.4, 0.0, abs(d - R + 0.6)) * step(0.01, uBR);
  float v = abs(fbm(q * 0.33 + 4.0) - 0.5);
  veins = smoothstep(0.035, 0.0, v) * smoothstep(0.3, 0.7, fbm(q * 0.11 + 9.0));
  // Ōkami's swirl motifs painted into the ground
  vec2 c = fract(q / 7.0) - 0.5; vec2 id = floor(q / 7.0);
  float sr = length(c), sa = atan(c.y, c.x) + h21(id) * 6.28;
  swirl = smoothstep(0.03, 0.0, abs(fract((sa / 6.2832) + sr * 3.5) - 0.5) - 0.42) * smoothstep(0.45, 0.2, sr) * step(0.55, h21(id + 3.0));
  // the restoration front erases the blight inside it
  float fd = length(q - uFC.xz);
  m *= mix(1.0, smoothstep(uFR - 1.0, uFR + 1.5, fd), uFOn);
  return m * uBAmt;
}`;
const BLIGHT_MUL_FS = /* glsl */ `${GROUND_COMMON}
void main() {
  float e, v, s; float m = blightMask(e, v, s);
  vec3 tint = mix(vec3(1.0), vec3(0.58, 0.4, 0.7), m);
  tint *= 1.0 - (0.55 * v + 0.3 * s + 0.4 * e) * m;
  gl_FragColor = vec4(tint, 1.0);
}`;
const BLIGHT_PAINT_FS = /* glsl */ `${GROUND_COMMON}
void main() {
  float e, v, s; float m = blightMask(e, v, s);
  vec3 purple = vec3(0.147, 0.069, 0.195);
  float blot = fbm(vW.xz * 0.2 + 2.0);
  vec3 col = mix(purple, purple * 0.45, smoothstep(0.45, 0.7, blot));
  col = mix(col, vec3(0.02, 0.005, 0.03), v * 0.8 + s * 0.6);
  gl_FragColor = vec4(col, m * (0.42 + 0.3 * blot + 0.3 * v));
}`;
const GLOW_FS = /* glsl */ `${GROUND_COMMON}
void main() {
  float e, v, s; float m = blightMask(e, v, s);
  vec3 col = vec3(0.45, 0.04, 0.3) * e * uBAmt * 0.8 + vec3(0.25, 0.02, 0.18) * v * m * 0.25;
  // restoration ring: gold-pink front, warm wash just behind it
  float fd = length(vW.xz - uFC.xz);
  float wob = (fbm(vW.xz * 0.3) - 0.5) * 1.6;
  float ring = exp(-pow((fd - uFR + wob) / 1.1, 2.0));
  float wash = smoothstep(uFR - 9.0, uFR, fd + wob) * step(fd + wob, uFR);
  col += (vec3(1.2, 0.72, 0.35) * ring * 1.3 + vec3(0.35, 0.22, 0.12) * wash * 0.5) * uFOn;
  gl_FragColor = vec4(col, 1.0);
}`;
const BAR_VS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BAR_FS = /* glsl */ `
varying vec2 vUv; varying vec3 vW; uniform sampler2D tK; uniform float uH, uAmt, uTime, uRep;
${GLSL_NOISE}
void main() {
  float y = vUv.y;
  float n = fbm(vec2(vUv.x * 60.0, y * 2.0 - uTime * 0.35));
  float edge = uH - 0.12 * n;
  if (y > edge) discard;
  float fadeTop = smoothstep(edge, edge - 0.3, y);
  vec3 base = mix(vec3(0.4, 0.05, 0.03), vec3(0.05, 0.008, 0.012), smoothstep(0.0, 0.8, y));
  float streak = smoothstep(0.5, 0.72, fbm(vec2(vUv.x * 140.0, y * 1.2 + uTime * 0.04)));
  base = mix(base, vec3(0.0), streak * 0.85);
  float a = 0.5 + 0.35 * streak;
  // the kanji band, scrolling slowly around the ring
  vec2 kuv = vec2(fract(vUv.x * uRep + uTime * 0.004), (y - 0.18) / 0.5);
  vec4 k = (kuv.y > 0.0 && kuv.y < 1.0) ? texture2D(tK, kuv) : vec4(0.0);
  vec3 kc = k.rgb * 1.6;
  vec3 col = mix(base, kc, k.a);
  a = max(a, k.a * 0.95);
  // a glowing hem where it rises from the ground
  col += vec3(1.4, 0.35, 0.08) * smoothstep(0.08, 0.0, y) * 1.4;
  a = max(a, smoothstep(0.08, 0.0, y));
  gl_FragColor = vec4(col, a * fadeTop * uAmt);
}`;

// ───────────────────────────── the builder ─────────────────────────────
export function buildCurse(scene, opts = {}) {
  const root = new THREE.Group();
  root.name = 'curse';
  scene.add(root);
  const R = rng(opts.seed ?? 4242);

  // ---- sky cover + fog wall ----
  const skyU = { uAmt: { value: 0 }, uTime: { value: 0 }, uSun: { value: new V3(0, 0.4, 1) } };
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(3300, 64, 32), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, transparent: true, depthWrite: false }));
  skyDome.layers.set(1); skyDome.renderOrder = -89; skyDome.frustumCulled = false;
  const fogU = { uAmt: { value: 0 }, uBase: { value: -40 }, uH: { value: 220 }, uTime: { value: 0 }, uCol: { value: new THREE.Color(0.11, 0.022, 0.022) } };
  const fogWall = new THREE.Mesh(new THREE.CylinderGeometry(600, 600, 300, 96, 1, true), new THREE.ShaderMaterial({ uniforms: fogU, vertexShader: FOG_VS, fragmentShader: FOG_FS, side: THREE.BackSide, transparent: true, depthWrite: false }));
  fogWall.layers.set(1); fogWall.renderOrder = -87; fogWall.frustumCulled = false;
  root.add(skyDome, fogWall);

  // ---- eclipse ----
  const eclU = { uAmt: { value: 0 }, uTime: { value: 0 }, uCover: { value: 1 }, uMoon: { value: new THREE.Vector2() } };
  const eclipse = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: eclU, vertexShader: ECL_VS, fragmentShader: ECL_FS, transparent: true, depthWrite: false }));
  eclipse.layers.set(1); eclipse.renderOrder = -88; eclipse.frustumCulled = false;
  root.add(eclipse);

  // ---- mist wisps + ash ----
  const wispTex = tex(wispAtlas(opts.seed ?? 5));
  const NM = 120;
  const mist = billboards(NM, wispTex, { cols: 2, rows: 1, c0: 0x010000, c1: 0x5a0808, near: [3, 12], order: 3 });
  const MI = [];
  for (let i = 0; i < NM; i++) MI.push({ a: R() * TAU, r: Math.sqrt(R()), h: R(), s: 7 + R() * 14, sp: 0.6 + R() * 0.8, ph: R(), per: 7 + R() * 6, tint: R() < 0.55 ? 0.15 + R() * 0.3 : 0.6 + R() * 0.4, rot: (R() - 0.5) * 0.3, idx: Math.floor(R() * 2), asp: 0.3 + R() * 0.2 });
  const ash = billboards(700, tex(ashTexture()), { cols: 2, rows: 1, c0: 0x050202, c1: 0x9a1a0a, near: [0.4, 1.5], order: 4 });
  const AI = [];
  for (let i = 0; i < 700; i++) AI.push({ x: R(), y: R(), z: R(), s: 0.05 + R() * 0.12, sp: 0.5 + R(), ph: R() * TAU, ember: R() < 0.12 });
  root.add(mist.mesh, ash.mesh);

  // ---- kanji ----
  const KA = kanjiAtlas(opts.seed ?? 3);
  const kanjiTex = tex(KA.c);
  const NK = 16;
  const kanji = billboards(NK, kanjiTex, { cols: 2, rows: 2, texCol: true, near: [2, 6], order: 5 });
  const KI = [];
  for (let i = 0; i < NK; i++) KI.push({ a: (i / NK) * TAU + R() * 0.3, r: 9 + R() * 20, y: 40 + R() * 12, s: 2.6 + R() * 2.8, per: 6 + R() * 4, ph: R(), idx: Math.floor(R() * 4), rot: (R() - 0.5) * 0.4 });
  root.add(kanji.mesh);

  // ---- barrier ----
  const BS = barrierStrip(opts.seed ?? 9);
  const barTex = tex(BS.c, { repeat: true });
  const barU = { tK: { value: barTex }, uH: { value: 0 }, uAmt: { value: 0 }, uTime: { value: 0 }, uRep: { value: 4 } };
  const barGeo = new THREE.CylinderGeometry(1, 1, 1, 192, 6, true); barGeo.translate(0, 0.5, 0);
  const barrier = new THREE.Mesh(barGeo, new THREE.ShaderMaterial({ uniforms: barU, vertexShader: BAR_VS, fragmentShader: BAR_FS, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  barrier.layers.set(1); barrier.renderOrder = 6; barrier.frustumCulled = false;
  root.add(barrier);
  const ready = (document.fonts?.load ? Promise.all([document.fonts.load(`600 80px ${KFONT}`)]) : Promise.resolve()).then(() => { KA.draw(); kanjiTex.needsUpdate = true; BS.draw(); barTex.needsUpdate = true; }).catch(() => {});

  // ---- ground: blight (multiply + paint) and the glow (blight edge, restoration ring) ----
  const gU = { uBC: { value: new V3(...SUMMIT) }, uBR: { value: 0 }, uBAmt: { value: 0 }, uFC: { value: new V3(...SUMMIT) }, uFR: { value: 0 }, uFOn: { value: 0 }, uTime: { value: 0 } };
  const groundGeo = (() => {
    const x0 = -44, x1 = 44, z0 = 90, z1 = 116.4, st = 0.5;
    const nx = Math.round((x1 - x0) / st), nz = Math.round((z1 - z0) / st);
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * st, z = Math.min(z0 + j * st, 116.35), k = (j * (nx + 1) + i) * 3; pos[k] = x; pos[k + 1] = heightAt(x, z) + 0.05; pos[k + 2] = z; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    return g;
  })();
  const gmat = (fs, blend, order) => {
    const m = new THREE.ShaderMaterial({ uniforms: gU, vertexShader: GROUND_VS, fragmentShader: fs, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    if (blend === 'mul') { m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.DstColorFactor; m.blendDst = THREE.ZeroFactor; }
    else if (blend === 'add') m.blending = THREE.AdditiveBlending;
    const mesh = new THREE.Mesh(groundGeo, m); mesh.layers.set(1); mesh.renderOrder = order; mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const blightMul = gmat(BLIGHT_MUL_FS, 'mul', 1), blightPaint = gmat(BLIGHT_PAINT_FS, 'normal', 1.5), groundGlow = gmat(GLOW_FS, 'add', 1.6);

  // ---- cranes ----
  const CG = craneGeos();
  const CM = {
    white: Ink(0xf3f1ea, { shade: 0xc4c8ea, shadeAmt: 0.55, selfLit: 0.12, rag: 0.2, line: 0.03, side: THREE.DoubleSide }),
    black: Ink(0x111015, { shadeAmt: 0.3, line: 0.02, side: THREE.DoubleSide }),
    red: Ink(0xc8242c, { line: 0.01, selfLit: 0.15 }),
    beak: Ink(0xa8966a, { line: 0.01 }),
    leg: Ink(0x2a2626, { line: 0.008 }),
  };
  const NC = 11;
  const cranes = [];
  for (let i = 0; i < NC; i++) {
    const c = buildCrane(CG, CM);
    c.root.visible = false;
    c.side = i % 2 ? 1 : -1;
    c.delay = i * 0.13 + R() * 0.25; c.jit = [(R() - 0.5) * 8, (R() - 0.5) * 3, (R() - 0.5) * 8];
    c.head = [c.side * (0.35 + R() * 0.45), -1]; c.speed = 10 + R() * 3; c.climb = 22 + R() * 10; c.ph = R() * TAU; c.sc = 0.8 + R() * 0.25; c.hz = 1.9 + R() * 0.5;
    c.root.scale.setScalar(c.sc);
    c.root.rotation.order = 'YXZ';
    root.add(c.root);
    cranes.push(c);
  }

  // ---- cloud spill ----
  const NSA = 8, NPA = 64;
  const cloudMat = Ink(0xf8f6f0, { shade: 0xc7c4ee, shadeAmt: 0.7, rag: 0.5, texAmt: 0.05, texScale: 0.05, selfLit: 0.06, castInk: 0.25, line: 0.2, soft: 0.06 });
  const spill = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 14), cloudMat, NSA * NPA);
  spill.userData.line = 0.2; spill.frustumCulled = false; spill.castShadow = false; spill.receiveShadow = true;
  spill.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(spill);
  const SP = [];
  for (let i = 0; i < NSA * NPA; i++) SP.push({ ph: (i % NPA) / NPA + R() * 0.02, lat: R() - 0.5, out: 0.3 + R() * 0.9, s: 0.7 + R() * 0.8, sq: 0.7 + R() * 0.3, rot: R() * TAU, wob: R() * TAU });

  // ---- flowers ----
  const flowerMat = Ink(0xffffff, { vertexColors: true, shadeAmt: 0.45, shade: 0xffd8e8, selfLit: 0.12, rag: 0.15, line: 0.006, side: THREE.DoubleSide, castInk: 0.3 });
  const NF = opts.flowers ?? 780;
  const nSak = Math.round(NF * 0.72);
  const fSak = new THREE.InstancedMesh(sakuraFlowerGeo(), flowerMat, nSak);
  const fKik = new THREE.InstancedMesh(kikuFlowerGeo(), flowerMat, NF - nSak);
  for (const m of [fSak, fKik]) { m.userData.line = m === fKik ? 0.004 : 0.007; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(m); }
  const FL = [];
  const avoid = (x, z) => Math.hypot(x, z - 115) < 1.4 || (x > 3.2 && x < 11 && z > 102.8 && z < 111.2) || Math.hypot(x + 3.2, z - 104.2) < 0.8 || Math.hypot(x - 3, z - 104.4) < 0.8 || z > 116.1 || z < 99.5;
  const kikuCols = [0xf2b630, 0xe8742a, 0xf6f0e0, 0xf2d040, 0xd8b0e8].map((h) => new THREE.Color(h));
  const sakCols = [0xffffff, 0xfff0f2, 0xffe2e8, 0xf8f8f8].map((h) => new THREE.Color(h));
  for (let i = 0, tries = 0; i < NF && tries < NF * 40; tries++) {
    const a = R() * TAU, rr = Math.sqrt(R()) * 40;
    const x = Math.cos(a) * rr, z = 108 + Math.sin(a) * rr * 0.75;
    if (avoid(x, z)) continue;
    const y = heightAt(x, z);
    if (y < 30) continue;
    const kind = i < nSak ? 0 : 1, j = kind ? i - nSak : i;
    FL.push({ kind, j, x, y, z, s: (kind ? 0.3 + R() * 0.25 : 0.32 + R() * 0.3) * (Math.hypot(x, z - 113) < 6 ? 0.75 : 1), yaw: R() * TAU, tilt: (R() - 0.5) * 0.5, jit: R() * 1.2 });
    (kind ? fKik : fSak).setColorAt(j, kind ? kikuCols[Math.floor(R() * kikuCols.length)] : sakCols[Math.floor(R() * sakCols.length)]);
    i++;
  }
  // ---- petal storm ----
  const NP = opts.petals ?? 1600;
  const petalMat = Ink(0xf4b6c2, { tex: 'paint', texAmt: 0.1, texScale: 6, shade: 0xffc4d4, shadeAmt: 0.4, selfLit: 0.3, rag: 0.2, line: 0, side: THREE.DoubleSide });
  const storm = new THREE.InstancedMesh(petalGeo(), petalMat, NP);
  storm.layers.set(1); storm.frustumCulled = false; storm.castShadow = false; storm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pal = [0xf4b6c2, 0xf5a8b6, 0xf8d0d6, 0xe48389, 0xffffff].map((h) => new THREE.Color(h));
  const PT = [];
  for (let i = 0; i < NP; i++) { PT.push({ rho: 1.5 + Math.pow(R(), 0.8) * 40, th: R() * TAU, w: (0.25 + R() * 0.5) * (R() < 0.85 ? 1 : -1), h: R(), rise: 0.6 + R() * 1.4, s: 0.1 + R() * 0.16, tum: [R() * 5, R() * 5, R() * 5], ph: R() * TAU }); storm.setColorAt(i, pal[Math.floor(R() * pal.length)]); }
  root.add(storm);

  // ---- the gold reset ring: a brushed ↻ ----
  const ARC = TAU * 0.84;
  const ringGeo = (() => {
    const g = new THREE.TorusGeometry(1, 0.05, 20, 220, ARC);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i);                                       // 0 → 1 along the stroke
      const a = u * ARC, cx = Math.cos(a), cy = Math.sin(a);
      // brush entry (thin, dry tail) → full body → slight swell before the arrowhead
      const k = (0.25 + 0.75 * smooth(0.0, 0.22, u)) * (1 + 0.15 * smooth(0.7, 0.98, u));
      p.setXYZ(i, cx + (p.getX(i) - cx) * k, cy + (p.getY(i) - cy) * k, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  })();
  const headGeo = (() => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.42); sh.lineTo(-0.2, -0.05); sh.quadraticCurveTo(0, 0.02, 0.2, -0.05); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 10 });
    g.translate(0, 0, -0.05);
    return g;
  })();
  const ringU = { uTime: { value: 0 }, uGlow: { value: 1 }, uAmt: { value: 1 }, uTubeK: { value: 1 } };
  const RING_VS = 'uniform float uTubeK; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; float a = uv.x * ' + ARC.toFixed(6) + '; vec3 c = vec3(cos(a), sin(a), 0.0); vec3 p = c + (position - c) * uTubeK; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }';
  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: RING_VS,
    fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime, uGlow, uAmt;
      ${GLSL_NOISE}
      void main() {
        float streak = vn(vec2(vUv.x * 60.0, vUv.y * 7.0)) * 0.6 + vn(vec2(vUv.x * 160.0, vUv.y * 13.0)) * 0.4;
        float dry = smoothstep(0.32, 0.55, streak + 0.35 * smoothstep(0.25, 0.0, vUv.x));
        float fr = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        vec3 core = vec3(2.3, 1.55, 0.55), deep = vec3(1.1, 0.55, 0.12), hot = vec3(3.2, 2.6, 1.5);
        vec3 col = mix(deep, core, dry);
        col = mix(col, hot, smoothstep(0.55, 1.0, streak) * 0.6);
        col *= uGlow * (0.85 + 0.35 * fr);
        float a = mix(0.55, 1.0, dry) * uAmt;
        gl_FragColor = vec4(col, a);
      }`,
  });
  const ring = new THREE.Group();
  const ringBody = new THREE.Mesh(ringGeo, ringMat);
  const ringHead = new THREE.Mesh(headGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.55), transparent: true, depthWrite: false }));
  // the arrowhead sits at the stroke's end, pointing along the tangent (the ↻ direction)
  ringHead.position.set(Math.cos(ARC), Math.sin(ARC), 0);
  ringHead.rotation.set(0, 0, ARC);
  ringHead.scale.setScalar(1.15);
  const haloU = { uTubeK: { value: 1 }, uOp: { value: 0.22 } };
  const ringHalo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 12, 200, ARC), new THREE.ShaderMaterial({ uniforms: haloU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: RING_VS.replace('uniform float uTubeK;', 'uniform float uTubeK;'), fragmentShader: 'uniform float uOp; varying vec3 vN; varying vec3 vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(0.9, 0.55, 0.15) * uOp * f * f, 1.0); }' }));
  ring.add(ringBody, ringHead, ringHalo);
  ring.traverse((o) => { o.layers.set(1); o.renderOrder = 8; o.frustumCulled = false; });
  ring.visible = false;
  root.add(ring);
  // motes trailing the ring's flight + the Spark's beacon (halo + rays)
  const glowTex = (() => {
    const S = 256, [c, g] = canvas(S * 2, S);
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    // rays: 12 long thin spikes, alternating lengths
    g.save(); g.translate(S * 1.5, S / 2);
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      const L = S * (i % 2 ? 0.3 : 0.49), w = S * (i % 2 ? 0.018 : 0.028);
      const lg = g.createLinearGradient(0, 0, L, 0); lg.addColorStop(0, 'rgba(255,255,255,0.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.closePath(); g.fill();
    }
    g.restore();
    return tex(c);
  })();
  const NMO = 90;
  const motes = billboards(NMO + 3, glowTex, { cols: 2, rows: 1, c0: 0xffc860, c1: 0xffe8a0, near: [0.3, 1.2], order: 9, blending: THREE.AdditiveBlending });
  motes.mat.uniforms.uC0.value.setRGB(2.2, 1.35, 0.4); motes.mat.uniforms.uC1.value.setRGB(2.6, 1.9, 0.9);
  root.add(motes.mesh);
  const MO = []; for (let i = 0; i < NMO; i++) MO.push({ lag: R() * 0.22, off: [R() - 0.5, R() - 0.5, R() - 0.5], s: 0.5 + R(), ph: R() * TAU });
  const bez = (a, b, c, d, u, out) => { const v = 1 - u; for (let i = 0; i < 3; i++) out[i] = v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i]; return out; };
  const _rq = new THREE.Quaternion(), _rq2 = new THREE.Quaternion(), _zA = new V3(0, 0, 1), _rn = new V3(), _rc = new V3(), _bp = [0, 0, 0];

  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3(), _d = new V3(), _up = new V3(0, 1, 0);
  const arr = (v, d) => (v ? (Array.isArray(v) ? v : v.toArray()) : d);

  function updateRing(t, s) {
    const cam = s.camPos ? (Array.isArray(s.camPos) ? s.camPos : s.camPos.toArray()) : [0, 40, 100];
    const rg = s.ring;
    ring.visible = !!rg && (rg.amt ?? 1) > 0.001;
    let nm = 0;
    if (ring.visible) {
      const fly = clamp(rg.fly ?? 1), lock = clamp(rg.lock ?? 0), flare = clamp(rg.flare ?? 0);
      const A = rg.from, C = rg.c, R0 = rg.r0 ?? 0.45, RR = rg.R ?? 17;
      const ctl1 = [A[0], A[1] + 16, A[2] + 2], ctl2 = [C[0] - 4, C[1] + 22, C[2] - 16];
      const fe = 1 - Math.pow(1 - fly, 2.2);
      bez(A, ctl1, ctl2, C, fe, _bp);
      ring.position.set(..._bp);
      // radius: grows in flight, snaps tight on the lock (overshoot), bursts on the flare
      const snap = lock <= 0 ? 0 : 1 - Math.exp(-6 * lock) * Math.cos(9 * lock);
      let r = lerp(lerp(R0, 2.4, smooth(0, 0.3, fe)), RR * 1.22, smooth(0.62, 1, fe));
      r = lerp(r, RR, snap) * (1 + 0.35 * flare);
      ring.scale.setScalar(r);
      // a constant-ish brush weight in WORLD units: 0.24 m in flight, 0.7 m once locked (the geometry tube is 0.05·r)
      const th = lerp(0.24, 0.72, smooth(0.6, 1, fe)) * (1 + 0.4 * flare);
      ringU.uTubeK.value = th / (0.05 * r);
      haloU.uTubeK.value = ringU.uTubeK.value * 3.2;
      ringHead.scale.setScalar(1.15 * ringU.uTubeK.value);
      // orientation: faces the camera at launch, turns to the belt axis as it arrives
      _rn.set(cam[0] - _bp[0], cam[1] - _bp[1], cam[2] - _bp[2]).normalize();
      _rq.setFromUnitVectors(_zA, _rn);
      _rq2.setFromUnitVectors(_zA, _rc.set(...(rg.n ?? [0, 1, 0])).normalize());
      _rq.slerp(_rq2, smooth(0.6, 1, fly));
      ring.quaternion.copy(_rq);
      ring.rotateZ(rg.spin ?? 0);
      const amt = clamp(rg.amt ?? 1) * (1 - flare);
      ringU.uAmt.value = amt; ringU.uGlow.value = 1 + 1.6 * Math.exp(-Math.max(0, lock) * 5) * (lock > 0 ? 1 : 0) + 0.25 * Math.sin(t * 9);
      ringHead.material.opacity = amt; haloU.uOp.value = 0.5 * amt * (1 + 2 * (lock > 0 ? Math.exp(-lock * 4) : 0));
      // the trail of motes along the flight
      if (fly > 0.02 && fly < 1) {
        for (let i = 0; i < NMO; i++) {
          const m = MO[i], uf = fly - m.lag;
          if (uf <= 0) { motes.hide(i); continue; }
          bez(A, ctl1, ctl2, C, 1 - Math.pow(1 - uf, 2.2), _bp);
          const sp = 0.6 + 1.6 * uf;
          const al = (1 - m.lag / 0.22) * smooth(0, 0.05, uf) * (1 - smooth(0.85, 1, fly));
          motes.set(i, _bp[0] + m.off[0] * sp, _bp[1] + m.off[1] * sp, _bp[2] + m.off[2] * sp, 0.35 * m.s * (0.6 + uf), m.ph + t, al, 0.5, 0);
        }
        nm = NMO;
      }
    }
    if (!nm) for (let i = 0; i < NMO; i++) motes.hide(i);
    // the Spark's beacon
    const bc = s.beacon;
    const bOn = !!bc && (bc.amt ?? 0) > 0.001 && bc.p;
    if (bOn) {
      const d = Math.hypot(bc.p[0] - cam[0], bc.p[1] - cam[1], bc.p[2] - cam[2]);
      const sz = Math.max(0.6, d * (bc.size ?? 0.07)), a = clamp(bc.amt);
      const pul = 0.9 + 0.1 * Math.sin(t * 6.3);
      motes.set(NMO, bc.p[0], bc.p[1], bc.p[2], sz * pul, 0, 0.9 * a, 0.15, 0);
      motes.set(NMO + 1, bc.p[0], bc.p[1], bc.p[2], sz * 2.4, t * 0.25, 0.8 * a, 0.0, 1);
      motes.set(NMO + 2, bc.p[0], bc.p[1], bc.p[2], sz * 1.6, -t * 0.4 + 0.26, 0.6 * a, 0.6, 1);
    } else for (let i = NMO; i < NMO + 3; i++) motes.hide(i);
    motes.mesh.visible = ring.visible || bOn;
    motes.done();
  }
  function update(t, s = {}) {
    const cam = arr(s.camPos, [0, 40, 100]);
    // ---- sky ----
    const sky = clamp(s.sky ?? 0);
    skyDome.visible = fogWall.visible = sky > 0.001;
    skyU.uAmt.value = sky; fogU.uAmt.value = sky; skyU.uTime.value = t; fogU.uTime.value = t;
    const sd = _d.set(...arr(s.sunDir, [0, 0.4, 1])).normalize();
    skyU.uSun.value.copy(sd);
    skyDome.position.set(...cam); fogWall.position.set(cam[0], 0, cam[2]); fogU.uBase.value = -40;
    const ecl = clamp(s.eclipse ?? 0);
    eclipse.visible = ecl > 0.001;
    if (eclipse.visible) {
      const D = 2600, rad = D * Math.tan(((s.eclipseSize ?? 26) * Math.PI) / 360);
      eclipse.position.set(cam[0] + sd.x * D, cam[1] + sd.y * D, cam[2] + sd.z * D);
      eclipse.lookAt(cam[0], cam[1], cam[2]);
      eclipse.scale.set(rad * 5, rad * 5, 1);
      eclU.uAmt.value = ecl; eclU.uTime.value = t;
      const cov = clamp(s.eclipseCover ?? 1);
      eclU.uCover.value = cov;
      eclU.uMoon.value.set(0.16, -0.1).multiplyScalar(1 - cov).add(new THREE.Vector2(-0.8, 0.5).multiplyScalar((1 - cov) * 2.4));
    }
    // ---- mist + ash ----
    const mistA = clamp(s.mist ?? 0);
    mist.mesh.visible = ash.mesh.visible = mistA > 0.001;
    if (mist.mesh.visible) {
      const mc = arr(s.mistC, SUMMIT), mr = s.mistR ?? 34;
      for (let i = 0; i < NM; i++) {
        const w = MI[i];
        const cyc = t / w.per + w.ph, ci = Math.floor(cyc), f = cyc - ci;
        const a = w.a + hash(ci * 7.1 + i) * 0.6 + t * 0.012 * w.sp;
        const r = mr * Math.sqrt(clamp(w.r + (hash(ci * 3.3 + i) - 0.5) * 0.15, 0.02, 1));
        const x = mc[0] + Math.cos(a) * r + (f - 0.5) * 4 * w.sp, z = mc[2] + Math.sin(a) * r * 0.8;
        const gy = z < 116.3 ? heightAt(x, z) : mc[1] - 8;
        const y = Math.max(gy, mc[1] - 10) + 0.6 + w.s * 0.18 + w.h * 5 + f * 1.2;
        const alpha = Math.sin(Math.PI * f) * (0.5 + 0.5 * w.h) * mistA;
        mist.set(i, x, y, z, w.s, w.rot + Math.sin(t * 0.1 + i) * 0.05, alpha, w.tint, w.idx, 1, w.asp);
      }
      mist.done();
      mist.mat.uniforms.uAmt.value = 0.85;
      for (let i = 0; i < 700; i++) {
        const a = AI[i];
        const x = mc[0] + (((a.x + 0.012 * t * a.sp + 0.01 * Math.sin(t * 0.7 + a.ph)) % 1) - 0.5) * 60;
        const z = mc[2] + (((a.z + 0.006 * Math.cos(t * 0.5 + a.ph)) % 1 + 1) % 1 - 0.5) * 50;
        const yf = ((a.y + 0.02 * t * a.sp) % 1);
        const y = mc[1] - 4 + yf * 24;
        const al = Math.min(1, yf * 6, (1 - yf) * 6) * mistA;
        ash.set(i, x, y, z, a.ember ? a.s * 0.7 : a.s, t * a.sp + a.ph, al, a.ember ? 1 : 0, a.ember ? 0 : 1, 1, a.ember ? 1 : 0.7);
      }
      ash.done();
    }
    // ---- kanji ----
    const kA = clamp(s.kanji ?? 0);
    kanji.mesh.visible = kA > 0.001;
    if (kanji.mesh.visible) {
      const kc = arr(s.mistC, SUMMIT);
      for (let i = 0; i < NK; i++) {
        const k = KI[i];
        const cyc = t / k.per + k.ph, ci = Math.floor(cyc), f = cyc - ci;
        const a = k.a + (hash(ci + i * 3.7) - 0.5) * 0.5 + t * 0.02;
        const r = k.r + (hash(ci * 1.7 + i) - 0.5) * 4;
        const y = k.y + (hash(ci * 2.9 + i) - 0.5) * 4 + f * 3.5;
        const al = smooth(0, 0.25, f) * smooth(1, 0.65, f) * kA;
        kanji.set(i, kc[0] + Math.cos(a) * r, y, kc[2] + Math.sin(a) * r * 0.85, k.s * (0.9 + 0.2 * f), k.rot + Math.sin(t * 0.4 + i) * 0.08, al, 0, (k.idx + ci) % 4);
      }
      kanji.done();
    }
    // ---- barrier ----
    const bA = clamp(s.barrier ?? 0);
    barrier.visible = bA > 0.001;
    if (barrier.visible) {
      const bc = arr(s.barrierC, [0, 38, 118]), br = s.barrierR ?? 31, bh = s.barrierH ?? 26;
      barrier.position.set(bc[0], bc[1] - 3, bc[2]);
      barrier.scale.set(br, bh + 3, br);
      barU.uH.value = clamp(bA * 1.15); barU.uAmt.value = smooth(0, 0.15, bA); barU.uTime.value = t;
      barU.uRep.value = Math.max(1, Math.round((TAU * br) / 60));
    }
    // ---- ground ----
    const bl = clamp(s.blight ?? 0);
    const bloomOn = s.bloomR != null && s.bloomR > 0;
    gU.uBAmt.value = bl; gU.uBR.value = s.blightR ?? 0; gU.uBC.value.set(...arr(s.blightC, SUMMIT));
    gU.uFOn.value = bloomOn ? 1 : 0; gU.uFR.value = s.bloomR ?? 0; gU.uFC.value.set(...arr(s.bloomC, SUMMIT)); gU.uTime.value = t;
    blightMul.visible = blightPaint.visible = bl > 0.001 && (s.blightR ?? 0) > 0;
    groundGlow.visible = blightMul.visible || bloomOn;
    // ---- cranes ----
    const ct = s.cranes;
    const from = s.craneFrom ?? [[-22, 22, 132], [22, 22, 132]];
    for (const c of cranes) {
      const tau = ct == null ? -1 : ct - c.delay;
      c.root.visible = tau > 0 && tau < 14;
      if (!c.root.visible) continue;
      const f0 = from[c.side < 0 ? 0 : from.length - 1];
      const hx = c.head[0], hz = c.head[1], hl = Math.hypot(hx, hz);
      const dx = hx / hl, dz = hz / hl;
      const climbK = 1.0;
      const y = f0[1] + c.jit[1] + c.climb * (1 - Math.exp(-tau / climbK)) + 1.2 * tau;
      const vy = (c.climb / climbK) * Math.exp(-tau / climbK) + 1.2;
      const sp = c.speed * (0.6 + 0.4 * smooth(0, 1.2, tau));
      const dist = c.speed * (tau - 0.4 * 1.2 * (1 - smooth(0, 1.2, tau)));
      c.root.position.set(f0[0] + c.jit[0] + dx * dist, y, f0[2] + c.jit[2] + dz * dist);
      c.root.rotation.set(-Math.atan2(vy, sp) * 0.8, Math.atan2(dx, dz), Math.sin(tau * 0.8 + c.ph) * 0.15 * c.side);
      const hz2 = c.hz + 1.2 * Math.exp(-tau);
      const ph = TAU * hz2 * tau + c.ph;
      for (const w of c.wings) {
        w.sh.rotation.z = w.s * (0.1 + 0.8 * Math.sin(ph));
        w.el.rotation.z = (0.15 + 0.45 * Math.sin(ph - 0.9));
      }
    }
    // ---- spill ----
    const spA = clamp(s.spill ?? 0);
    const anchors = s.spillAnchors ?? [];
    spill.visible = spA > 0.001 && anchors.length > 0;
    if (spill.visible) {
      const life = 2.8, g = 6.5;
      for (let ai = 0; ai < NSA; ai++) {
        const an = anchors[ai];
        for (let k = 0; k < NPA; k++) {
          const idx = ai * NPA + k, P = SP[idx];
          if (!an) { spill.setMatrixAt(idx, ZERO); continue; }
          const f = (((t / life + P.ph) % 1) + 1) % 1, age = f * life;
          const ad = an.dir ?? [0, 1], al = Math.hypot(ad[0], ad[1]) || 1, ox = ad[0] / al, oz = ad[1] / al;
          const v = an.v ?? [0, 0, 0], w = an.w ?? 6;
          const x = an.p[0] + (-oz) * P.lat * w + ox * (0.4 + P.out * 1.4 * age) - v[0] * age;
          const z = an.p[2] + ox * P.lat * w + oz * (0.4 + P.out * 1.4 * age) - v[2] * age;
          const y = an.p[1] + 0.6 - 0.5 * g * age * age - v[1] * age + Math.sin(age * 2 + P.wob) * 0.3;
          const r = (0.7 + 1.9 * f) * P.s * spA * (an.amt ?? 1);
          const sc = r * smooth(0, 0.1, f) * smooth(1, 0.75, f) * smooth(20, 25, y);
          _q.setFromAxisAngle(_up, P.rot + age * 0.5);
          _m.compose(_p.set(x, y, z), _q, _s.set(sc * 1.15, sc * P.sq, sc));
          spill.setMatrixAt(idx, sc > 0.01 ? _m : ZERO);
        }
      }
      spill.instanceMatrix.needsUpdate = true;
    }
    // ---- flowers ----
    const fa = s.flowers ?? (bloomOn ? 1 : 0);
    fSak.visible = fKik.visible = bloomOn && fa > 0.001;
    if (fSak.visible) {
      const bc = arr(s.bloomC, SUMMIT), bR = s.bloomR;
      for (const f of FL) {
        const d = Math.hypot(f.x - bc[0], f.z - bc[2]);
        const tau = (bR - d) / 7 - f.jit * 0.12;
        const k = springK(tau, 5, 12) * fa;
        const m = f.kind ? fKik : fSak;
        if (k <= 0.001) { m.setMatrixAt(f.j, ZERO); continue; }
        _e.set(f.tilt * 0.4, f.yaw + (1 - Math.min(1, k)) * 2.2, f.tilt * 0.3);
        _q.setFromEuler(_e);
        const sc = f.s * k;
        _m.compose(_p.set(f.x, f.y + 0.03 + 0.08 * sc, f.z), _q, _s.set(sc, sc * (0.6 + 0.4 * Math.min(1, k)), sc));
        m.setMatrixAt(f.j, _m);
      }
      fSak.instanceMatrix.needsUpdate = true; fKik.instanceMatrix.needsUpdate = true;
    }
    // ---- petal storm ----
    const pa = clamp(s.petals ?? 0);
    storm.visible = pa > 0.001;
    if (storm.visible) {
      const bc = arr(s.bloomC, SUMMIT);
      const nOn = Math.floor(NP * pa);
      for (let i = 0; i < NP; i++) {
        if (i >= nOn) { storm.setMatrixAt(i, ZERO); continue; }
        const p = PT[i];
        const hf = (p.h + t * p.rise / 22) % 1;
        const th = p.th + p.w * t * (1.6 / (1 + p.rho / 12));
        const rho = p.rho * (0.85 + 0.3 * hf) + Math.sin(t * 0.9 + p.ph) * 0.8;
        const y = bc[1] + 0.3 + hf * 22 + Math.sin(t * 1.7 + p.ph) * 0.4;
        const fade = smooth(0, 0.06, hf) * smooth(1, 0.8, hf);
        _e.set(p.tum[0] * t + p.ph, p.tum[1] * t, p.tum[2] * t + p.ph);
        _q.setFromEuler(_e);
        _m.compose(_p.set(bc[0] + Math.cos(th) * rho, y, bc[2] + Math.sin(th) * rho * 0.85), _q, _s.setScalar(p.s * fade));
        storm.setMatrixAt(i, _m);
      }
      storm.instanceMatrix.needsUpdate = true;
    }
  }
  update(0, {});
  return { root, update: (t, s = {}) => { update(t, s); updateRing(t, s); }, ready, cranes, parts: { skyDome, fogWall, eclipse, mist, ash, kanji, barrier, blightMul, blightPaint, groundGlow, spill, fSak, fKik, storm } };
}
