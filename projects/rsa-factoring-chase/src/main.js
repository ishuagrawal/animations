import * as THREE from 'three';
import { FPS, H, W, TOTAL_FRAMES, shotAtFrame } from './timeline.js';
import { G } from './gfx/materials.js';
import { Press, POST_DEFAULTS } from './gfx/post.js';
import { onTwos } from './core/util.js';

const params = new URLSearchParams(location.search);
const capture = params.has('capture');
if (capture) document.body.classList.add('capture');

const canvas = document.getElementById('film');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

const overlay = document.createElement('canvas');
overlay.width = W; overlay.height = H;
const g = overlay.getContext('2d');

async function boot() {
  await Promise.all(['"Bangers"', '"Anton"', '"Permanent Marker"', '"Space Mono"', 'bold 20px "Space Mono"']
    .map(f => document.fonts.load(f.includes('px') ? f : `100px ${f}`)));
  const { SHOTS } = await import('./shots/index.js');
  const press = new Press(renderer, W, H, overlay);
  // only the shot on screen is kept; the others are rebuilt deterministically when needed
  let live = null;
  const free = scene => scene.traverse(o => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) {
      if (!m.userData.keepTextures) for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) u.value.dispose();
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });

  function renderFrame(f) {
    const s = shotAtFrame(f);
    if (live?.id !== s.id) {
      if (live) free(live.inst.scene);
      live = { id: s.id, inst: SHOTS[s.id]() };
    }
    const inst = live.inst;
    const t = (f - s.start) / FPS;
    G.uTime.value = f / FPS;
    G.uOut.value.set(0, 0, -1000, -2000);     // every shot starts with the lights on, at night
    G.uDawn.value = 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalAlpha = 1;
    const ctx = { g, t, tt: onTwos(t), u: t / s.dur, dur: s.dur, f: f - s.start, T: f / FPS };
    const post = inst.frame(t, ctx) || {};
    press.render(inst.scene, inst.camera, { ...POST_DEFAULTS, ...post });
    return s.id;
  }

  window.renderFrame = renderFrame;
  window.TOTAL_FRAMES = TOTAL_FRAMES;
  // frames go back over the DevTools protocol: posting them from the page fills Chrome's blob store
  window.grab = f => {
    renderFrame(f);
    return canvas.toDataURL('image/png');
  };
  window.gpu = () => {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
  };

  if (!capture) player(renderFrame);
  else renderFrame(0);
  window.ready = true;
}

function player(renderFrame) {
  const seek = document.getElementById('seek'), play = document.getElementById('play'), info = document.getElementById('info');
  seek.max = TOTAL_FRAMES - 1;
  const audio = new Audio('/out/audio.wav');
  let playing = false, frame = Number(params.get('f') || 0), start = 0, from = 0;
  const show = () => {
    const id = renderFrame(frame);
    seek.value = frame;
    info.textContent = `${(frame / FPS).toFixed(2)}s  f${frame}  ${id}`;
  };
  const tick = now => {
    if (!playing) return;
    const t = !audio.paused && audio.currentTime > 0 ? audio.currentTime : from + (now - start) / 1000;
    frame = Math.min(TOTAL_FRAMES - 1, Math.floor(t * FPS));
    show();
    if (frame >= TOTAL_FRAMES - 1) { playing = false; play.textContent = 'play'; audio.pause(); return; }
    requestAnimationFrame(tick);
  };
  play.onclick = () => {
    playing = !playing;
    play.textContent = playing ? 'pause' : 'play';
    if (playing) {
      if (frame >= TOTAL_FRAMES - 1) frame = 0;
      from = frame / FPS; start = performance.now();
      audio.currentTime = from; audio.play().catch(() => {});
      requestAnimationFrame(tick);
    } else audio.pause();
  };
  seek.oninput = () => { frame = Number(seek.value); playing = false; audio.pause(); play.textContent = 'play'; show(); };
  addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); play.click(); }
    if (e.key === 'ArrowRight') { frame = Math.min(TOTAL_FRAMES - 1, frame + (e.shiftKey ? 12 : 1)); show(); }
    if (e.key === 'ArrowLeft') { frame = Math.max(0, frame - (e.shiftKey ? 12 : 1)); show(); }
  });
  show();
}

boot().catch(e => { console.error(e); window.bootError = String(e && e.stack || e); });
