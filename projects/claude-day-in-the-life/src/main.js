// Entry: renderer, scene switcher, player, and the frame/audio export API used by render.mjs.
import * as THREE from 'three';
import { SCENES, DUR, FPS, sceneAt } from './timeline.js';
import { Post } from './post.js';
import { Overlay } from './overlay.js';
import { FONT, MONO } from './kit.js';
import { verseScene, setLook } from './verse.js';

const canvas = document.getElementById('c');
const fontFiles = [
  [FONT, 400, '/node_modules/@fontsource/fredoka/files/fredoka-latin-400-normal.woff2'],
  [FONT, 500, '/node_modules/@fontsource/fredoka/files/fredoka-latin-500-normal.woff2'],
  [FONT, 600, '/node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff2'],
  [FONT, 700, '/node_modules/@fontsource/fredoka/files/fredoka-latin-700-normal.woff2'],
  [MONO, 500, '/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2'],
  [MONO, 700, '/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'],
  ['Bangers', 400, '/node_modules/@fontsource/bangers/files/bangers-latin-400-normal.woff2'],
  ['Comic Neue', 700, '/node_modules/@fontsource/comic-neue/files/comic-neue-latin-700-normal.woff2'],
];
await Promise.all(fontFiles.map(([fam, weight, url]) => new FontFace(fam, `url(${url})`, { weight: String(weight) }).load().then((f) => document.fonts.add(f))));

let W = 1280, H = 720;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.autoClear = false;
const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.25, 2000);
const post = new Post(renderer, W, H);
const overlay = new Overlay();

const only = new URLSearchParams(location.search).get('only');
const made = {};
for (const s of SCENES) {
  if (only && !only.split(',').includes(s.name)) continue;
  try {
    const mod = await import(`./scenes/${s.name}.js`);
    made[s.name] = mod.make({ renderer });
    for (const sc of made[s.name].scenes ?? [made[s.name].scene]) verseScene(sc);
  } catch (e) {
    console.error('scene', s.name, e);
  }
}
const fallback = Object.values(made)[0];

function setSize(w, h) {
  W = w;
  H = h;
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
// Characters and effects are posed "on twos" (15 poses a second) while the camera moves on ones.
const STEP = 1 / 15;
const camP = new THREE.Vector3(), camQ = new THREE.Quaternion();
function renderAt(t) {
  t = Math.min(Math.max(t, 0), DUR - 1e-4);
  const s = sceneAt(t);
  const sc = made[s.name] ?? fallback;
  const lt = t - s.start, dur = s.end - s.start;
  const tq = Math.floor(lt / STEP + 1e-6) * STEP;
  // pass 1 at the true time: where the camera is
  overlay.begin();
  let fx = sc.update(lt, camera, overlay, dur) ?? {};
  camP.copy(camera.position);
  camQ.copy(camera.quaternion);
  const fov = camera.fov;
  // pass 2 at the stepped time: poses, lettering, hits (billboards now face the pass-1 camera)
  overlay.begin();
  fx = sc.update(tq, camera, overlay, dur) ?? {};
  const cut = camera.position.distanceTo(camP) > 1.2 || camera.quaternion.angleTo(camQ) > 0.2 || Math.abs(camera.fov - fov) > 3;
  if (cut) {
    // a cut falls between the two times: pose at the true time instead of dragging the old shot in
    overlay.begin();
    sc.update(lt, camera, overlay, dur);
    overlay.begin();
    fx = sc.update(lt, camera, overlay, dur) ?? {};
  } else {
    camera.position.copy(camP);
    camera.quaternion.copy(camQ);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  overlay.end();
  setLook(fx.look);
  post.render(sc.scene, camera, fx, t);
  renderer.clearDepth();
  renderer.render(overlay.scene, overlay.cam);
}
setSize(W, H);
renderAt(0);

// ---------------- player ----------------
const btn = document.getElementById('play'), bar = document.getElementById('bar'), scrub = document.getElementById('scrub'), clock = document.getElementById('clock');
let actx = null, buffer = null, src = null, startAt = 0, offset = 0, playing = false;
const now = () => (playing ? actx.currentTime - startAt : offset);
function play(from = offset) {
  actx ||= new AudioContext();
  if (src) src.stop();
  startAt = actx.currentTime + 0.05 - from;
  if (buffer) {
    src = actx.createBufferSource();
    src.buffer = buffer;
    src.connect(actx.destination);
    src.start(actx.currentTime + 0.05, Math.max(0, from));
  }
  playing = true;
}
function pause() {
  offset = now();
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
  renderAt(t);
  scrub.value = String(t / DUR);
  clock.textContent = `${t.toFixed(1)}s · ${sceneAt(t).name}`;
  requestAnimationFrame(loop);
}
const headless = new URLSearchParams(location.search).has('headless');
if (!headless) {
  btn.hidden = false;
  bar.hidden = false;
  btn.addEventListener('click', async () => {
    btn.hidden = true;
    if (!buffer) {
      try {
        const { renderScore } = await import('./audio.js');
        buffer = await renderScore();
      } catch (e) {
        console.error(e);
      }
    }
    play(offset);
  });
  canvas.addEventListener('click', () => (playing ? pause() : play()));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      playing ? pause() : play();
    }
  });
  scrub.addEventListener('input', () => {
    const t = Number(scrub.value) * DUR;
    playing ? play(t) : (offset = t);
  });
  requestAnimationFrame(loop);
}

// ---------------- export API ----------------
const gl = renderer.getContext();
let pxBuf = null;
function pixels() {
  // one reusable buffer: allocating 8 MB per frame exhausts the tab during a long export
  if (!pxBuf || pxBuf.length !== W * H * 4) pxBuf = new Uint8Array(W * H * 4);
  const px = pxBuf;
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
}
window.__film = {
  DUR, FPS, SCENES, renderAt, setSize,
  async still(t, name, w = 1920, h = 1080, scale = 0.5) {
    setSize(w, h);
    renderAt(t);
    return (await fetch(`/__png?name=${name}&w=${w}&h=${h}&scale=${scale}`, { method: 'POST', body: pixels() })).text();
  },
  async frames(from, to, fps = FPS) {
    for (let f = from; f < to; f++) {
      renderAt(f / fps);
      await fetch('/__frame', { method: 'POST', body: pixels() });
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
