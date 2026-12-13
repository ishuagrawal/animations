// Offline renderer (no browser): every frame is drawn with @napi-rs/canvas and piped into ffmpeg.
//   node render.mjs still 12.4 [name]        → out/stills/<name>.png (1080p)
//   node render.mjs sheet 1 2.5 h4 reply@0.5 → out/sheet.png contact sheet of those moments
//   node render.mjs strip h4 h5 [fps]        → out/strip.png, consecutive frames between two times
//   node render.mjs audio                    → out/audio.wav
//   node render.mjs video [from to]          → out/video.mp4
//   node render.mjs all                      → audio + video + mux → wonderful-claude.mp4
// Times: seconds (12.4), half-bars (h4, h4.5) or a scene name plus seconds into it (reply@0.5).
// env: SCALE (sheet/strip tile scale), COLS, NAME, W/H (video size)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, 'out');
fs.mkdirSync(out, { recursive: true });
globalThis.Path2D = Path2D;

// Anthropic's typefaces are read in place from the installed Claude desktop app; nothing is copied.
const APP = '/Applications/Claude.app/Contents/Resources';
function font(file, family) {
  if (!file || !fs.existsSync(file)) { console.warn(`[fonts] ${family} not found — falling back to a system face`); return; }
  GlobalFonts.registerFromPath(file, family);
}
const rt = path.join(APP, 'ion-dist/_frame-rt/_runtime');
const monoFile = fs.existsSync(rt) ? fs.readdirSync(rt).find((f) => /^AnthropicMono-Roman-Web.*\.woff2$/.test(f)) : null;
font(path.join(APP, 'fonts/AnthropicSans-Romans-Variable-25x258.ttf'), 'Anthropic Sans');
font(path.join(APP, 'fonts/AnthropicSerif-Romans-Variable-25x258.ttf'), 'Anthropic Serif');
font(path.join(APP, 'fonts/AnthropicSerif-Italics-Variable-25x258.ttf'), 'Anthropic Serif');
font(monoFile && path.join(rt, monoFile), 'Anthropic Mono');

const { drawFrame, SCENES } = await import('./src/film.js');
const TL = await import('./src/timeline.js');
const { W, H } = await import('./src/kit.js');
const env = { makeCanvas: (w, h) => createCanvas(w, h) };

const T = (tok) => {
  if (/^h-?[\d.]+$/.test(tok)) return TL.H(+tok.slice(1));
  if (tok.includes('@')) { const [n, s] = tok.split('@'); if (!(n in TL.SC)) throw new Error('no scene ' + n); return TL.H(TL.SC[n]) + +s; }
  if (tok in TL.SC) return TL.H(TL.SC[tok]);
  return +tok;
};
const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
const frame = (t) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; drawFrame(ctx, t, env); return canvas; };

function tiles(times, name, labels) {
  const scale = +(process.env.SCALE || 0.4), n = times.length;
  const cols = +(process.env.COLS || (n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 30 ? 5 : 6)), rows = Math.ceil(n / cols);
  const tw = Math.round(W * scale), th = Math.round(H * scale), pad = 4;
  const sheet = createCanvas(cols * (tw + pad) + pad, rows * (th + pad) + pad), sx = sheet.getContext('2d');
  sx.fillStyle = '#444'; sx.fillRect(0, 0, sheet.width, sheet.height);
  times.forEach((t, i) => {
    frame(t);
    const x = pad + (i % cols) * (tw + pad), y = pad + Math.floor(i / cols) * (th + pad);
    sx.drawImage(canvas, x, y, tw, th);
    sx.fillStyle = 'rgba(0,0,0,.55)'; sx.fillRect(x, y, 150, 20);
    sx.fillStyle = '#fff'; sx.font = '13px Menlo'; sx.fillText(labels ? labels[i] : t.toFixed(2), x + 5, y + 14);
  });
  fs.writeFileSync(path.join(out, name), sheet.toBuffer('image/png'));
  console.log('wrote', name, `${sheet.width}x${sheet.height}`, n, 'tiles');
}

const [cmd = 'all', ...args] = process.argv.slice(2);
if (cmd === 'still') {
  const t = T(args[0]); frame(t);
  const dest = path.join(out, 'stills', (args[1] || `t${t.toFixed(2)}`) + '.png');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, canvas.toBuffer('image/png')); console.log('wrote', dest);
} else if (cmd === 'sheet') {
  tiles(args.map(T), process.env.NAME || 'sheet.png', args.map((a) => `${a} ${T(a).toFixed(2)}`));
} else if (cmd === 'strip') {
  const a = T(args[0]), b = T(args[1]), fps = +(args[2] || 12), n = Math.max(1, Math.round((b - a) * fps));
  tiles(Array.from({ length: n }, (_, i) => a + i / fps), process.env.NAME || 'strip.png');
} else if (cmd === 'scenes') {
  console.log(SCENES.map((s) => `${String(s.i).padStart(2)} ${s.name.padEnd(9)} ${TL.H(s.i).toFixed(2)}–${TL.H(s.i + s.len).toFixed(2)}`).join('\n'), '\nDUR', TL.DUR.toFixed(2));
}
if (cmd === 'audio' || cmd === 'all') {
  const { renderScore } = await import('./src/audio.js');
  const t0 = Date.now(); const { wav, info } = renderScore();
  fs.writeFileSync(path.join(out, 'audio.wav'), wav); console.log('audio', info, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
if (cmd === 'video' || cmd === 'all') {
  const from = cmd === 'video' && args[0] ? T(args[0]) : 0, to = cmd === 'video' && args[1] ? T(args[1]) : TL.DUR;
  const f0 = Math.round(from * TL.FPS), f1 = Math.round(to * TL.FPS);
  const dest = path.join(out, process.env.NAME || 'video.mp4');
  const enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(TL.FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dest], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    frame(f / TL.FPS);
    const buf = canvas.data();
    if (!enc.stdin.write(buf)) await new Promise((r) => enc.stdin.once('drain', r));
    if ((f - f0) % 150 === 0) console.log(`frame ${f - f0}/${f1 - f0}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  enc.stdin.end(); await new Promise((r) => enc.on('close', r));
  console.log('video', dest, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
if (cmd === 'all') {
  const final = path.join(root, 'wonderful-claude.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(out, 'video.mp4'), '-i', path.join(out, 'audio.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', final]);
  console.log('wrote', final);
}
