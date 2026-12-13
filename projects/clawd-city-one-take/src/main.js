// Entry: renderer + scene, the audio-clocked player, and the frame exporter.
import * as THREE from 'three';
import { BEATS, DUR, FPS, b2t, t2b } from './timeline.js';
import { buildWorld } from './world.js';
import { makeClawd } from './clawd.js';
import { makePigeon, makePizza } from './pigeon.js';
import { Post } from './post.js';
import { Overlay } from './overlay.js';
import { Director } from './choreo.js';
import { renderScore, encodeWav, kickBeats } from './audio.js';
import { toon } from './materials.js';

const params = new URLSearchParams(location.search);
const status = document.getElementById('status');
const btn = document.getElementById('play');
const bar = document.getElementById('bar');
const scrub = document.getElementById('scrub');
const clock = document.getElementById('clock');
const canvas = document.getElementById('c');

async function loadFonts() {
  const faces = [
    new FontFace('Bangers', 'url(/node_modules/@fontsource/bangers/files/bangers-latin-400-normal.woff2)'),
    new FontFace('Luckiest Guy', 'url(/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)'),
  ];
  await Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff)).catch(() => {})));
}

await loadFonts();

let W = 1920, H = 1080;
const PREVIEW = params.get('q') === 'full' ? [1920, 1080] : [1280, 720];
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 2500);

const world = buildWorld(scene);
const clawd = makeClawd();
scene.add(clawd.root);
const ghosts = [0, 1, 2].map(() => {
  const g = makeClawd();
  g.root.visible = false;
  scene.add(g.root);
  return g;
});
const pigeon = makePigeon();
scene.add(pigeon.root);
const pizza = makePizza();
scene.add(pizza.root);
const sparkGeo = new THREE.BoxGeometry(0.018, 0.018, 0.02);
const sparks = Array.from({ length: 48 }, () => {
  const m = new THREE.Mesh(sparkGeo, world.M.lampOn);
  m.visible = false;
  m.layers.set(1);
  scene.add(m);
  return m;
});
const dustMat = toon(0xf4ead8, { hatch: 0.5, shade: 0xb9a6c8 });
const dust = Array.from({ length: 40 }, () => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), dustMat);
  m.visible = false;
  scene.add(m);
  return m;
});

const overlay = new Overlay(W, H);
const post = new Post(renderer, W, H);
const director = new Director({ world, clawd, ghosts, pigeon, pizza, camera, overlay, sparks, dust, kicks: kickBeats() });

function setSize(w, h) {
  W = w;
  H = h;
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  overlay.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function renderAt(t) {
  const fx = director.update(t);
  world.sky.position.copy(camera.position);
  post.updateShadow(clawd.root.position);
  director.drawOverlay(fx);
  post.render(scene, camera, overlay.tex, fx);
  return fx;
}

// ---------------- player (audio is the clock) ----------------
let actx = null, buffer = null, src = null, startAt = 0, offset = 0, playing = false;
const scorePromise = params.has('noscore') ? new Promise(() => {}) : renderScore().then((b) => (buffer = b));

function now() {
  return playing ? actx.currentTime - startAt : offset;
}
function play(from = offset) {
  actx ||= new AudioContext();
  if (src) src.stop();
  src = actx.createBufferSource();
  src.buffer = buffer;
  src.connect(actx.destination);
  startAt = actx.currentTime + 0.05 - from;
  src.start(actx.currentTime + 0.05, Math.max(0, from));
  playing = true;
  src.onended = () => {
    if (playing && now() >= DUR - 0.05) {
      playing = false;
      offset = 0;
      btn.hidden = false;
      btn.querySelector('.label').textContent = 'Play again';
    }
  };
}
function pause() {
  if (!playing) return;
  offset = now();
  playing = false;
  src.stop();
  src = null;
}
function loop() {
  const t = Math.min(now(), DUR - 1e-3);
  renderAt(t);
  scrub.value = String(t / DUR);
  clock.textContent = `${t.toFixed(1)}s · beat ${Math.floor(t2b(t)) + 1}/${BEATS}`;
  requestAnimationFrame(loop);
}

setSize(...PREVIEW);
renderAt(0);
status.textContent = 'Writing the score…';
scorePromise.then(() => {
  status.hidden = true;
  btn.hidden = false;
  bar.hidden = false;
});

btn.addEventListener('click', () => {
  btn.hidden = true;
  play(offset >= DUR - 0.1 ? 0 : offset);
});
canvas.addEventListener('click', () => (playing ? pause() : play()));
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    btn.hidden = true;
    playing ? pause() : play();
  } else if (e.key === 'r' || e.key === 'R') {
    btn.hidden = true;
    play(0);
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const d = (e.key === 'ArrowRight' ? 1 : -1) * b2t(e.shiftKey ? 4 : 1);
    const t = Math.min(DUR - 0.01, Math.max(0, now() + d));
    playing ? play(t) : (offset = t);
  }
});
scrub.addEventListener('input', () => {
  const t = Number(scrub.value) * DUR;
  if (playing) play(t);
  else offset = t;
});
requestAnimationFrame(loop);

// ---------------- export / review API (driven from the console) ----------------
const gl = renderer.getContext();
const post_ = (url, body) => fetch(url, { method: 'POST', body });
function pixels() {
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
}
window.__cv = {
  renderAt,
  setSize,
  director,
  b2t,
  // Render beat b at full res and save a PNG (scaled) to out/review/<name>.png
  async shot(b, name, scale = 0.5, w = 1920, h = 1080) {
    const prev = [W, H];
    setSize(w, h);
    renderAt(b2t(b));
    const r = await post_(`/__png?name=review/${name}.png&w=${w}&h=${h}&scale=${scale}`, pixels());
    setSize(...prev);
    return r.text();
  },
  async shots(list, scale = 0.5) {
    const out = [];
    for (const [b, name] of list) out.push(await this.shot(b, name, scale));
    return out;
  },
  // Stream every frame into ffmpeg (out/video.mp4)
  async pipe(fps = FPS, from = 0, to = Math.round(DUR * fps)) {
    const prev = [W, H];
    setSize(1920, 1080);
    await post_(`/__pipe/start?w=${W}&h=${H}&fps=${fps}&vflip=1`);
    const t0 = performance.now();
    for (let f = from; f < to; f++) {
      renderAt(f / fps);
      await post_('/__pipe/frame', pixels());
      if (f % 48 === 0) console.log('frame', f, '/', to, ((performance.now() - t0) / 1000).toFixed(1) + 's');
    }
    const res = await (await post_('/__pipe/end')).text();
    setSize(...prev);
    return res + ' in ' + ((performance.now() - t0) / 1000).toFixed(1) + 's';
  },
  // Chunked export (one ffmpeg process across several calls): start → frames(a, b)… → end
  async pipeStart(fps = FPS, w = 1920, h = 1080) {
    this._fps = fps;
    setSize(w, h);
    return (await post_(`/__pipe/start?w=${w}&h=${h}&fps=${fps}&vflip=1`)).text();
  },
  async pipeFrames(from, to = Math.round(DUR * this._fps)) {
    const t0 = performance.now();
    for (let f = from; f < to; f++) {
      renderAt(f / this._fps);
      await post_('/__pipe/frame', pixels());
    }
    return `${from}-${to} in ${((performance.now() - t0) / 1000).toFixed(1)}s`;
  },
  async pipeEnd() {
    const r = await (await post_('/__pipe/end')).text();
    setSize(...PREVIEW);
    return r;
  },
  frameCount(fps = FPS) {
    return Math.round(DUR * fps);
  },
  // Fire-and-forget full export; poll __cv.job for progress.
  exportAll(fps = FPS) {
    const job = (this.job = { frame: 0, total: Math.round(DUR * fps), state: 'audio', t0: performance.now(), log: [] });
    (async () => {
      try {
        job.log.push(await this.audio());
        job.state = 'frames';
        job.log.push(await this.pipeStart(fps));
        for (let f = 0; f < job.total; f++) {
          renderAt(f / fps);
          await post_('/__pipe/frame', pixels());
          job.frame = f + 1;
        }
        job.log.push(await this.pipeEnd());
        job.state = 'done';
      } catch (e) {
        job.state = 'error: ' + e;
      }
      job.secs = ((performance.now() - job.t0) / 1000).toFixed(1);
    })();
    return 'started';
  },
  async audio() {
    const b = buffer || (await renderScore());
    return (await post_('/__save?name=audio.wav', encodeWav(b))).text();
  },
};
