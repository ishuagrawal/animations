// Entry: renderer, section switcher, player, and the frame/audio export API used by render.mjs.
import * as THREE from 'three';
import { DUR, FPS, SPB, BEATS, CARDS, F, L, sectionAt, cardStart, FIN0 } from './timeline.js';
import { Stage } from './stage.js';
import { Post } from './post.js';
import { Overlay } from './overlay.js';
import { setCam, pulse, DISPLAY, MONO, ROUND, HAND } from './kit.js';

const params = new URLSearchParams(location.search);
const headless = params.has('headless');
const canvas = document.getElementById('c');
const status = document.getElementById('status');

const fontFiles = [
  [DISPLAY, 400, '/node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2'],
  [MONO, 500, '/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2'],
  [MONO, 700, '/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'],
  [ROUND, 500, '/node_modules/@fontsource/fredoka/files/fredoka-latin-500-normal.woff2'],
  [ROUND, 600, '/node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff2'],
  [HAND, 700, '/node_modules/@fontsource/caveat/files/caveat-latin-700-normal.woff2'],
];
await Promise.all(fontFiles.map(([fam, weight, url]) => new FontFace(fam, `url(${url})`, { weight: String(weight) }).load().then((f) => document.fonts.add(f)).catch((e) => console.warn('font', fam, e))));

let W = 1280, H = 720;
const SS = +(params.get('ss') ?? 2);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.autoClear = false;
const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 120);
camera.layers.enable(2); // layer 2 = effects that stay out of the impact-frame silhouette
const stage = new Stage(renderer);
const post = new Post(renderer, W, H, SS);
const overlay = new Overlay();

// ---- sections ----
const only = params.get('only')?.split(',');
const ctx = { stage, renderer, camera, overlay };
const mods = {};
async function load(name, path) {
  if (only && !only.includes(name)) return;
  try {
    const m = (await import(path)).make(ctx);
    m.group.visible = false;
    stage.scene.add(m.group);
    mods[name] = m;
  } catch (e) {
    console.error('section', name, e);
  }
}
await load('intro', './intro.js');
for (const c of CARDS) await load(c, `./cards/${c}.js`);
await load('finale', './finale.js');
if (only?.includes('dev')) await load('dev', './wardrobe.js');
const fallback = () => Object.values(mods)[0];

function setSize(w, h) {
  W = w;
  H = h;
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  overlay.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

// Which module draws global beat b, and at what local beat. The first six beats of the finale
// replay each card's last pose for one beat apiece.
function resolve(b) {
  if (mods.dev) return { m: mods.dev, lb: b, env: {} };
  const s = sectionAt(b);
  if (s.kind === 'intro') return { m: mods.intro, lb: s.lb, env: {} };
  if (s.kind === 'card') return { m: mods[s.name], lb: s.lb, env: { i: s.i } };
  if (s.lb < F.slam && mods[CARDS[Math.floor(s.lb)]]) {
    const i = Math.floor(s.lb), fr = s.lb - i;
    return { m: mods[CARDS[i]], lb: L.pose + 0.2 + fr * 0.9, env: { i, flash: true, fb: s.lb, fr } };
  }
  return { m: mods.finale, lb: s.lb, env: {} };
}
let lastMod = null;
function renderAt(t) {
  t = Math.min(Math.max(t, 0), DUR - 1e-4);
  const b = t / SPB + 1e-6;
  let { m, lb, env } = resolve(b);
  if (!m) { m = fallback(); if (!m) return; }
  if (m !== lastMod) {
    for (const k in mods) mods[k].group.visible = mods[k] === m;
    lastMod = m;
  }
  overlay.begin();
  const res = m.update(lb, { ...env, t, b, ov: overlay });
  const c = res.cam;
  setCam(camera, c.p, c.t, c.fov ?? 28, c.roll ?? 0);
  stage.focus.set(...(res.lightFocus ?? [0, 0.5, 0]));
  // the card breathes with the beat: the glyph bumps, the burst turns, the pool of light swells
  const bp = pulse(b, 5), K = res.look;
  stage.apply({ ...K, iconPos: [K.iconPos[0], K.iconPos[1], K.iconPos[2] * (1 + 0.035 * bp)], ray: [K.ray[0], K.ray[1], t * 0.22], spot: [K.spot[0], K.spot[1], K.spot[2], K.spot[3] * (1 + 0.6 * bp)], dots: K.dots * (1 + 0.25 * bp) }, camera, t);
  overlay.end();
  post.render(stage.scene, camera, res.fx ?? {}, t, [stage.bg, stage.floor]);
  renderer.clearDepth();
  renderer.render(overlay.scene, overlay.cam);
}
setSize(W, H);
renderAt(+(params.get('t') ?? 0));

// ---------------- player ----------------
const btn = document.getElementById('play'), bar = document.getElementById('bar'), scrub = document.getElementById('scrub'), clock = document.getElementById('clock');
let actx = null, buffer = null, src = null, startAt = 0, offset = +(params.get('t') ?? 0), playing = false;
const now = () => (playing ? actx.currentTime - startAt : offset);
function play(from = offset) {
  actx ||= new AudioContext();
  if (src) src.stop();
  startAt = actx.currentTime + 0.06 - from;
  if (buffer) {
    src = actx.createBufferSource();
    src.buffer = buffer;
    src.connect(actx.destination);
    src.start(actx.currentTime + 0.06, Math.max(0, from));
  }
  playing = true;
}
function pause() {
  offset = Math.max(0, now());
  playing = false;
  if (src) src.stop();
  src = null;
}
function loop() {
  let t = now();
  if (playing && t >= DUR) {
    pause();
    offset = 0;
    btn.hidden = false;
    t = 0;
  }
  renderAt(Math.max(0, t));
  scrub.value = String(t / DUR);
  const s = sectionAt(t / SPB);
  clock.textContent = `${t.toFixed(1)}s · beat ${(t / SPB).toFixed(1)} · ${s.name ?? s.kind}`;
  requestAnimationFrame(loop);
}
status.hidden = true;
if (!headless) {
  btn.hidden = false;
  bar.hidden = false;
  btn.addEventListener('click', async () => {
    btn.hidden = true;
    if (!buffer && !params.has('noscore')) {
      try {
        status.textContent = 'Loading the score…';
        status.hidden = false;
        actx ||= new AudioContext();
        // the bounced score if it is there (instant); otherwise synthesise it now (~20 s)
        const r = await fetch('/out/audio.wav').catch(() => null);
        if (r && r.ok) buffer = await actx.decodeAudioData(await r.arrayBuffer());
        else {
          status.textContent = 'Rendering the score…';
          const { renderScore } = await import('./audio.js');
          buffer = await renderScore();
        }
      } catch (e) {
        console.error(e);
      }
      status.hidden = true;
    }
    play(offset >= DUR - 0.1 ? 0 : offset);
  });
  canvas.addEventListener('click', () => (playing ? pause() : play()));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
    if (e.code === 'KeyR') play(0);
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      const t = Math.min(DUR - 0.01, Math.max(0, (Math.round(now() / SPB) + (e.code === 'ArrowRight' ? 1 : -1)) * SPB));
      playing ? play(t) : (offset = t);
    }
  });
  scrub.addEventListener('input', () => {
    const t = Number(scrub.value) * DUR;
    playing ? play(t) : (offset = t);
  });
  requestAnimationFrame(loop);
  setTimeout(loop, 300); // the first frame even if rAF is stalled (hidden tab)
}

// ---------------- export API ----------------
const gl = renderer.getContext();
let pxBuf = null, acc = null;
function pixels() {
  if (!pxBuf || pxBuf.length !== W * H * 4) pxBuf = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pxBuf);
  return pxBuf;
}
window.__film = {
  DUR, FPS, SPB, BEATS, CARDS, renderAt, setSize, mods, stage, post, camera,
  beat: (name, lb) => (name === 'intro' ? lb : name === 'finale' ? FIN0 + lb : cardStart(CARDS.indexOf(name)) + lb) * SPB,
  async still(t, name, w = 1920, h = 1080, scale = 0.5) {
    if (w !== W || h !== H) setSize(w, h);
    renderAt(t);
    return (await fetch(`/__png?name=${name}&w=${w}&h=${h}&scale=${scale}`, { method: 'POST', body: pixels() })).text();
  },
  // sub > 1: motion blur by averaging sub-frames across a 180° shutter
  async frames(from, to, fps = FPS, sub = 1) {
    for (let f = from; f < to; f++) {
      if (sub <= 1) {
        renderAt(f / fps);
        await fetch('/__frame', { method: 'POST', body: pixels() });
      } else {
        if (!acc || acc.length !== W * H * 4) acc = new Uint16Array(W * H * 4);
        acc.fill(0);
        for (let s = 0; s < sub; s++) {
          renderAt((f + (s / sub) * 0.5) / fps);
          const px = pixels();
          for (let i = 0; i < px.length; i++) acc[i] += px[i];
        }
        const px = pxBuf;
        for (let i = 0; i < px.length; i++) px[i] = (acc[i] + (sub >> 1)) / sub;
        await fetch('/__frame', { method: 'POST', body: px });
      }
    }
    return to - from;
  },
  async audio() {
    const { renderScore, encodeWav } = await import('./audio.js');
    const b = await renderScore();
    return (await fetch('/__save?name=audio.wav', { method: 'POST', body: encodeWav(b) })).text();
  },
};
window.__ready = true;
