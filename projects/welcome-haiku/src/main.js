// Entry point. Two modes:
//   interactive (default): scrub bar + Play (syncs to out/soundtrack.wav when present). ?t=12.3 jumps there.
//   capture (?capture=1&w=1920&h=1080): headless tools drive window.__renderFrame(t) frame by frame.

import * as THREE from 'three';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/caveat/600.css';
import { createPipeline } from './core/pipeline.js';
import { createOverlay } from './core/overlay.js';
import { SHOTS, DURATION, FPS } from './core/timeline.js';
import { createWorld } from './world/index.js';
import { createClawd } from './characters/clawd.js';
import { createEmotes } from './fx/emotes.js';
import { createParticles } from './fx/particles.js';
import { createDirector } from './director.js';

const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
const W = +(params.get('w') || 1920);
const H = +(params.get('h') || 1080);
if (CAPTURE) document.body.classList.add('capture');

const canvas = document.createElement('canvas');
canvas.width = W;
canvas.height = H;
// In capture mode the canvas stays off-DOM: headless Chrome has no display link here, so compositing a
// visible 1080p canvas every frame backs up the GPU process until it dies. readPixels/toDataURL work off-DOM.
if (!CAPTURE) document.getElementById('stage').appendChild(canvas);

const pipeline = createPipeline({ canvas, width: W, height: H });
const scene = new THREE.Scene();
if (pipeline.envMap) scene.environment = pipeline.envMap;
const camera = new THREE.PerspectiveCamera(35, W / H, 0.05, 600);
scene.userData.camera = camera; // fx/emotes billboards toward it

const world = createWorld(scene, pipeline.renderer);
const cast = {
  opus: createClawd({ name: 'opus', scale: 1.6 }),
  sonnet: createClawd({ name: 'sonnet', scale: 1.0 }),
  haiku: createClawd({ name: 'haiku', scale: 0.55 }),
  ghosts: Array.from({ length: 8 }, () => createClawd({ name: 'haiku', scale: 0.55, ghost: true })),
};
cast.all = [cast.opus, cast.sonnet, cast.haiku, ...cast.ghosts];
for (const rig of cast.all) scene.add(rig.root);

const fx = { emotes: createEmotes(scene), particles: createParticles(scene) };
const overlay = createOverlay(W, H);
// ?test=/out/tests/foo.js → that module's update(ctx) replaces every shot (isolated module testing)
const TEST = params.get('test');
const testModule = TEST ? (await import(/* @vite-ignore */ TEST)).default : null;
const director = createDirector({ pipeline, scene, camera, world, cast, fx, overlay, testModule });

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load('500 48px "DM Sans"'),
      document.fonts.load('700 48px "DM Sans"'),
      document.fonts.load('400 48px "DM Sans"'),
      document.fonts.load('600 48px "Caveat"'),
    ]);
    await document.fonts.ready;
  } catch (e) { console.warn('font load', e); }
}

// ---------------- capture API (used by tools/still.mjs and tools/export.mjs) ----------------
window.__renderFrame = (t) => director.renderAt(t).shot;
window.__grabPNG = () => canvas.toDataURL('image/png');
window.__grabRGBA = () => {
  const gl = pipeline.renderer.getContext();
  pipeline.renderer.setRenderTarget(null);
  const buf = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  // base64 in chunks (rows are bottom-up; the exporter flips)
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < buf.length; i += CH) s += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
  return btoa(s);
};
window.__rinfo = () => { const m = pipeline.renderer.info.memory; return { geo: m.geometries, tex: m.textures, prog: pipeline.renderer.info.programs?.length }; };
// Binary frame hand-off for the exporter: POST raw RGBA (bottom-up rows) to the export server. No base64, no CDP payloads.
const __px = new Uint8Array(W * H * 4);
window.__postFrame = async (t, key) => {
  director.renderAt(t);
  const gl = pipeline.renderer.getContext();
  pipeline.renderer.setRenderTarget(null);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, __px);
  const r = await fetch(`/__frame?k=${encodeURIComponent(key)}`, { method: 'POST', body: __px });
  return r.status;
};
window.__info = { W, H, DURATION, FPS, shots: SHOTS.map((s) => ({ id: s.id, start: s.start, end: s.end })) };
window.__ready = (async () => {
  await fontsReady();
  director.renderAt(0.0); // compile shaders
  director.renderAt(50.0);
  director.renderAt(95.0);
  return true;
})();

// ---------------- interactive mode ----------------
if (!CAPTURE) {
  const scrub = document.getElementById('scrub');
  const timeEl = document.getElementById('time');
  const playBtn = document.getElementById('play');
  const shotSel = document.getElementById('shot');
  scrub.max = String(DURATION);
  for (const s of SHOTS) {
    const o = document.createElement('option');
    o.value = String(s.start);
    o.textContent = `${s.id}  (${s.start.toFixed(1)}s)`;
    shotSel.appendChild(o);
  }
  const audio = new Audio('/out/soundtrack.wav');
  let hasAudio = false;
  audio.addEventListener('canplaythrough', () => { hasAudio = true; });
  audio.addEventListener('error', () => { hasAudio = false; });

  let t = +(params.get('t') || 0);
  let playing = false;
  let last = performance.now();

  function draw() {
    const id = director.renderAt(t).shot;
    scrub.value = String(t);
    timeEl.textContent = `${t.toFixed(2)} s · ${id}`;
  }
  function loop(now) {
    if (playing) {
      if (hasAudio && !audio.paused) t = audio.currentTime;
      else t += (now - last) / 1000;
      if (t >= DURATION) { t = DURATION - 0.001; playing = false; audio.pause(); playBtn.textContent = 'Play'; }
      draw();
    }
    last = now;
    requestAnimationFrame(loop);
  }
  playBtn.onclick = () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    if (playing && hasAudio) { audio.currentTime = t; audio.play().catch(() => {}); } else audio.pause();
  };
  scrub.oninput = () => { t = +scrub.value; if (hasAudio) audio.currentTime = t; draw(); };
  shotSel.onchange = () => { t = +shotSel.value + 0.001; if (hasAudio) audio.currentTime = t; draw(); };
  window.__ready.then(() => { draw(); requestAnimationFrame(loop); });
}
