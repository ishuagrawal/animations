// Entry: renderer, the evening's light, the shot list, the player, and the export API for render.mjs.
import * as THREE from 'three';
import { DUR, FPS, SPB, SHOTS, CUE, shotIndexAt, shotStart, shotEnd } from './timeline.js';
import { LIGHT } from './cel.js';
import { Sky } from './sky.js';
import { buildSet } from './set.js';
import { buildCity } from './city.js';
import { buildProps } from './props.js';
import { buildWorld } from './world.js';
import { buildFx } from './fx.js';
import { shotAt } from './shots.js';
import { Post } from './post.js';
import { track, colorTrack, clamp, smooth } from './kit.js';

const params = new URLSearchParams(location.search);
const headless = params.has('headless');
const canvas = document.getElementById('c');
const status = document.getElementById('status');

let W = 1280, H = 720;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.localClippingEnabled = true;
renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 12000);
camera.layers.enable(1);
camera.layers.enable(2);

// the key light: the sun until it sets, then a soft high sky light
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 1.5;
scene.add(sun, sun.target);

const sky = new Sky();
scene.add(sky.mesh);
const set = buildSet(scene);
const city = buildCity(scene);
const props = buildProps(scene);
const world = buildWorld(scene, props);
props.world = world;
const fx = buildFx(scene, props, city);
const post = new Post(renderer, W, H);

const D2R = Math.PI / 180;
const sunDir = new THREE.Vector3(), keyDir = new THREE.Vector3(), tmp = new THREE.Vector3();
export function sunAt(t, out = sunDir) {
  const el = track([[0, 13], [30, 8.5], [45, 3.6], [50, 1.4], [55.2, -0.6], [60, -5], [69, -9]], t, 'lin') * D2R;
  const az = 22 * D2R;
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

function light(t) {
  sunAt(t);
  // after sunset the key slides to a high, cool sky light so the cels keep their shape
  const night = track([[54.0, 0], [57.5, 1]], t);
  keyDir.copy(sunDir);
  if (night > 0) { tmp.set(0.35, 0.85, -0.4).normalize(); keyDir.lerp(tmp, night).normalize(); }
  sun.target.position.set(0, 0, 4);
  sun.position.copy(keyDir).multiplyScalar(120).add(sun.target.position);
  const S = sun.shadow.camera;
  S.left = -36; S.right = 36; S.top = 40; S.bottom = -40; S.near = 10; S.far = 300;
  S.updateProjectionMatrix();
  const k = track([[0, 1.12], [40, 1.16], [50, 1.14], [54.5, 0.9], [56, 0.62], [58, 0.72], [69, 0.72]], t);
  colorTrack([[0, 0xfff1dc], [36, 0xffe0b4], [46, 0xffc68c], [51, 0xffa868], [55, 0xff8f6a], [57, 0x95a6e6], [69, 0x8fa2e6]], t, LIGHT.uSunCol.value).multiplyScalar(k);
  colorTrack([[0, 0x9fadde], [36, 0xa8a2d6], [48, 0xa592c8], [54, 0x9a86c4], [58, 0x6e6aac], [63, 0x56609e]], t, LIGHT.uSkyCol.value);
  colorTrack([[0, 0x5a3a24], [50, 0x5e3424], [58, 0x2a2238]], t, LIGHT.uBounceCol.value).multiplyScalar(0.55);
  colorTrack([[0, 0xffe3bc], [44, 0xffd29a], [52, 0xffb07a], [57, 0xb8c8ff]], t, LIGHT.uRimCol.value);
  LIGHT.uTime.value = t;
}

function setSize(w, h) {
  W = w; H = h;
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

const sunScreen = new THREE.Vector3();
function renderAt(t) {
  t = clamp(t, 0, DUR - 1e-4);
  light(t);
  const shot = shotAt(t, { props, world });
  if (window.__camOverride) shot.cam = window.__camOverride;
  if (window.__fxOverride) shot.fx = { ...shot.fx, ...window.__fxOverride };
  const c = shot.cam;
  camera.position.set(...c.p);
  camera.up.set(0, 1, 0);
  camera.lookAt(...c.t);
  if (c.roll) camera.rotateZ(c.roll);
  camera.fov = c.fov ?? 35;
  camera.near = c.near ?? 0.05;
  camera.far = 12000;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  sky.update(t, sunDir, camera.position);
  city.update(t, sunDir, sky);
  props.update(t, shot);
  world.update(t, shot);
  fx.update(t, shot, camera);
  // sun on screen → flare
  sunScreen.copy(sunDir).multiplyScalar(4000).add(camera.position).project(camera);
  const onScreen = sunScreen.z < 1 && Math.abs(sunScreen.x) < 1.2 && Math.abs(sunScreen.y) < 1.2 && sunDir.y > -0.02;
  const F = { ...shot.fx };
  F.sunUV = [sunScreen.x * 0.5 + 0.5, sunScreen.y * 0.5 + 0.5];
  F.sunVis = onScreen ? (F.sunVis ?? 1) * clamp((sunDir.y + 0.02) / 0.04) : 0;
  F.flareCol = sky.uniforms.uSunCol.value;
  F.title = fx.title;
  F.titleA = smooth(CUE.titleIn - 0.5, CUE.titleIn, t) * (1 - smooth(CUE.titleOut, CUE.titleOut + 0.4, t));
  post.render(scene, camera, F, t);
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
function pause() { offset = Math.max(0, now()); playing = false; if (src) src.stop(); src = null; }
function loop() {
  let t = now();
  if (playing && t >= DUR) { pause(); offset = 0; btn.hidden = false; t = 0; }
  renderAt(Math.max(0, t));
  scrub.value = String(t / DUR);
  clock.textContent = `${t.toFixed(2)}s · ${SHOTS[shotIndexAt(t)][1]}`;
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
        actx ||= new AudioContext();
        const r = await fetch('/out/audio.wav').catch(() => null);
        if (r && r.ok) buffer = await actx.decodeAudioData(await r.arrayBuffer());
      } catch (e) { console.error(e); }
    }
    play(offset >= DUR - 0.1 ? 0 : offset);
  });
  canvas.addEventListener('click', () => (playing ? pause() : play()));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
    if (e.code === 'KeyR') play(0);
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      const i = shotIndexAt(now()) + (e.code === 'ArrowRight' ? 1 : -1);
      const t = shotStart(Math.max(0, Math.min(SHOTS.length - 1, i)));
      playing ? play(t) : (offset = t);
    }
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
  DUR, FPS, SPB, SHOTS, renderAt, setSize, props, world, camera, scene, post, sky,
  shotTime: (n, off) => (off === null ? (shotStart(n) + shotEnd(n)) / 2 : shotStart(n) + off),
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
