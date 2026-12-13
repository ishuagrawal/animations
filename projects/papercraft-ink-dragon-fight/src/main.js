// Entry point. ?render=1 exposes window.FILM for the offline renderer; otherwise a preview player.
// Each frame: film.draw(t) → { scene, camera, post, overlay } → WebGL chain → 2D overlay (speech
// bubbles, HUD) → optional subframe accumulation for motion blur.
import { W, H, FPS } from './core.js';
import { Stage } from './gl/stage.js';
import { setAniso } from './kit/tex.js';
import { film } from './film.js';

const params = new URLSearchParams(location.search);
const stage = new Stage(W, H, +(params.get('ss') || film.render?.supersample || 1.5));
setAniso(stage.maxAniso);
const out = document.createElement('canvas'); out.width = W; out.height = H;
const octx = out.getContext('2d', { alpha: false });
const acc = document.createElement('canvas'); acc.width = W; acc.height = H;
const actx = acc.getContext('2d', { alpha: false });

function drawOnce(t, seedT) {
  const f = film.draw(t);
  stage.render(f.scene, f.camera, { seed: (Math.floor(seedT * FPS) % 997) * 0.731, ...(f.post || {}) }, f.hooks || {});
  octx.globalAlpha = 1; octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.drawImage(stage.canvas, 0, 0);
  if (f.overlay) { octx.save(); f.overlay(octx, t); octx.restore(); }
  return f;
}
function draw(t) {
  // the first subframe tells us whether this shot wants motion blur (f.mb subframes over f.shutter)
  const f = drawOnce(t, t), n = Math.max(1, (f.mb ?? film.render?.motionBlur ?? 1) | 0), shutter = f.shutter ?? film.render?.shutter ?? 0.5;
  if (n === 1) return out;
  for (let i = 0; i < n; i++) {
    const ts = Math.max(0, t + ((i + 0.5) / n - 0.5) * shutter / FPS);
    drawOnce(ts, t);
    actx.globalAlpha = 1 / (i + 1); actx.drawImage(out, 0, 0);
  }
  actx.globalAlpha = 1;
  return acc;
}

const ready = (async () => { await document.fonts.ready; await film.load(stage); return true; })();

if (params.has('render')) {
  const small = document.createElement('canvas');
  window.FILM = {
    ready,
    info: () => ({ duration: film.duration, fps: FPS, w: W, h: H }),
    frame(t, s = 1) {
      const o = draw(t);
      if (s === 1) return o.toDataURL('image/png');
      small.width = Math.round(W * s); small.height = Math.round(H * s);
      const c = small.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(o, 0, 0, small.width, small.height);
      return small.toDataURL('image/png');
    },
    async audioWav() {
      const { renderSoundtrack, toWav } = await import('./audio/score.js');
      const buf = await renderSoundtrack(film.duration), bytes = toWav(buf);
      let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(s);
    },
    stats: () => stage.renderer.info.render,
  };
} else {
  preview();
}

async function preview() {
  await ready;
  const view = document.getElementById('view'), vctx = view.getContext('2d');
  const scrub = document.getElementById('scrub'), tlabel = document.getElementById('time'), playBtn = document.getElementById('play');
  scrub.max = film.duration;
  let t = +(params.get('t') || 0), playing = false, ac = null, src = null, buffer = null, t0 = 0, startAt = 0;
  const show = () => { vctx.drawImage(draw(t), 0, 0, view.width, view.height); scrub.value = t; tlabel.textContent = t.toFixed(2) + 's  f' + Math.floor(t * FPS); };
  const stop = () => { playing = false; src?.stop(); src = null; playBtn.textContent = 'Play'; };
  const play = async () => {
    if (!buffer) { playBtn.textContent = 'Rendering audio…'; const { renderSoundtrack } = await import('./audio/score.js'); buffer = await renderSoundtrack(film.duration); }
    ac = ac || new AudioContext(); src = ac.createBufferSource(); src.buffer = buffer; src.connect(ac.destination);
    startAt = t; t0 = ac.currentTime; src.start(0, t); playing = true; playBtn.textContent = 'Pause';
    const tick = () => { if (!playing) return; t = startAt + (ac.currentTime - t0); if (t >= film.duration) { t = film.duration - 1 / FPS; stop(); } show(); requestAnimationFrame(tick); };
    tick();
  };
  playBtn.onclick = () => (playing ? stop() : play());
  scrub.oninput = () => { stop(); t = +scrub.value; show(); };
  addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); playBtn.click(); }
    if (e.key === 'ArrowRight') { stop(); t = Math.min(film.duration, t + 1 / FPS); show(); }
    if (e.key === 'ArrowLeft') { stop(); t = Math.max(0, t - 1 / FPS); show(); }
  });
  show();
}
