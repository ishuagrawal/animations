// Entry: renderer, sun, post, the player, and the export API for render.mjs.
// A "scene module" (film.js, or lookdev.js for turnarounds) builds the world and answers
// frame(t) → { cam: {p, t, fov, roll}, fx, sun: {dir, col, target, half}, light: {...} }.
import * as THREE from 'three';
import { Post } from './post.js';
import { LIGHT } from './ink.js';
import { clamp } from './kit.js';

const params = new URLSearchParams(location.search);
const headless = params.has('headless');
const SCENE = params.get('scene') ?? 'film';
const SS = +(params.get('ss') ?? (headless ? 2 : 1));
const canvas = document.getElementById('c');
const status = document.getElementById('status');

let W = 1280, H = 720;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 6000);
camera.layers.enable(1); camera.layers.enable(2);

const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.015;
scene.add(sun, sun.target);

const post = new Post(renderer, W, H, SS);
const mod = await import(SCENE === 'film' ? './film.js' : `./${SCENE}.js`);
const film = await mod.build({ scene, camera, renderer, sun, post, params });
const { DUR, FPS } = film;

const lightV = new THREE.Vector3();
function setSize(w, h) {
  W = w; H = h;
  renderer.setSize(w, h, false);
  post.setSize(w, h, SS);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function renderAt(t) {
  t = clamp(t, 0, DUR - 1e-4);
  LIGHT.uTime.value = t;
  const F = film.frame(t);
  const c = window.__camOverride ?? F.cam;
  camera.position.set(...c.p);
  camera.up.set(0, 1, 0);
  camera.lookAt(...c.t);
  if (c.roll) camera.rotateZ(c.roll);
  camera.fov = c.fov ?? 35;
  camera.near = c.near ?? 0.05;
  camera.far = c.far ?? 6000;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  // sun: a directional light whose shadow box follows the action
  const S = F.sun;
  const tgt = new THREE.Vector3(...S.target);
  sun.target.position.copy(tgt);
  sun.position.copy(new THREE.Vector3(...S.dir).normalize().multiplyScalar(S.dist ?? 120)).add(tgt);
  const sc = sun.shadow.camera, half = S.half ?? 20;
  sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = (S.dist ?? 120) * 2.2;
  sc.updateProjectionMatrix();
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  film.update?.(t, camera);
  lightV.set(...S.dir).normalize().transformDirection(camera.matrixWorldInverse);
  const fx = { ...F.fx, ...(window.__fxOverride ?? {}), lightV };
  post.render(scene, camera, fx, t);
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
  if (buffer) { src = actx.createBufferSource(); src.buffer = buffer; src.connect(actx.destination); src.start(actx.currentTime + 0.06, Math.max(0, from)); }
  playing = true;
}
function pause() { offset = Math.max(0, now()); playing = false; if (src) src.stop(); src = null; }
function loop() {
  let t = now();
  if (playing && t >= DUR) { pause(); offset = 0; btn.hidden = false; t = 0; }
  renderAt(Math.max(0, t));
  scrub.value = String(t / DUR);
  clock.textContent = `${t.toFixed(2)}s`;
  requestAnimationFrame(loop);
}
status.hidden = true;
if (!headless) {
  btn.hidden = false; bar.hidden = false;
  btn.addEventListener('click', async () => {
    btn.hidden = true;
    if (!buffer) {
      try { actx ||= new AudioContext(); const r = await fetch('/out/audio.wav').catch(() => null); if (r && r.ok) buffer = await actx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.error(e); }
    }
    play(offset >= DUR - 0.1 ? 0 : offset);
  });
  canvas.addEventListener('click', () => (playing ? pause() : play()));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
    if (e.code === 'KeyR') play(0);
  });
  scrub.addEventListener('input', () => { const t = Number(scrub.value) * DUR; playing ? play(t) : (offset = t); });
  requestAnimationFrame(loop);
  setTimeout(loop, 300);
}

// ---------------- export API ----------------
const gl = renderer.getContext();
let pxBuf = null;
function pixels() {
  if (!pxBuf || pxBuf.length !== W * H * 4) pxBuf = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pxBuf);
  return pxBuf;
}
window.__film = {
  DUR, FPS, SPB: film.SPB ?? 0.5, renderAt, setSize, scene, camera, post, film,
  shotTime: (n, off) => (film.marks?.[n] ?? 0) + (off ?? 0),
  beat: (n, lb) => (film.sectionStart?.(n) ?? 0) + lb * (film.SPB ?? 0.5),
  async still(t, name, w = 1920, h = 1080, scale = 0.5) {
    if (w !== W || h !== H) setSize(w, h);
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
};
window.__ready = true;
