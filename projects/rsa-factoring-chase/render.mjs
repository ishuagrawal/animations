// Headless renderer.
//   node render.mjs                      full film -> out/rsa-factoring-chase.mp4 (uses out/audio.wav if present)
//   node render.mjs --stills             one frame from the middle of every shot -> out/stills/
//   node render.mjs --frames 0,36,100    specific frames -> out/stills/
//   node render.mjs --shot dive          that shot as a clip -> out/dive.mp4
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { startServer } from './server.mjs';
import { FPS, TIMELINE, TOTAL_FRAMES, shot } from './src/timeline.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'out');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf('--' + n); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const workers = Number(opt('workers') || 3);

let outDir = path.join(OUT, 'stills');
let jobs = [];
let video = null;
if (opt('frames')) {
  jobs = String(opt('frames')).split(',').map(s => {
    const [a, b] = s.split(':');
    const f = b === undefined ? Number(a) : shot(a).start + Number(b);
    return { f, name: `f${String(f).padStart(5, '0')}.png` };
  });
} else if (opt('stills')) {
  const at = Number(opt('at') === true || !opt('at') ? .6 : opt('at'));
  jobs = TIMELINE.map((s, i) => ({ f: s.start + Math.min(s.frames - 1, Math.floor(s.frames * at)), name: `${String(i).padStart(2, '0')}-${s.id}.png` }));
} else {
  const s = opt('shot') ? shot(opt('shot')) : null;
  const from = s ? s.start : Number(opt('from') || 0);
  const to = s ? s.start + s.frames : Number(opt('to') || TOTAL_FRAMES);
  outDir = path.join(OUT, s ? 'frames-' + s.id : 'frames');
  fs.rmSync(outDir, { recursive: true, force: true });
  for (let f = from; f < to; f++) jobs.push({ f, name: `f${String(f - from).padStart(5, '0')}.png` });
  video = { from, path: path.join(OUT, s ? s.id + '.mp4' : 'rsa-factoring-chase.mp4') };
}
fs.mkdirSync(outDir, { recursive: true });

// an ephemeral port, so renders never collide with each other or with the preview server on 4112
const server = await startServer(0);
const PORT = server.address().port;
const launch = () => puppeteer.launch({
  executablePath: CHROME, headless: true, protocolTimeout: 600000,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1920,1080', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});

const t0 = Date.now();
let done = 0;
const n = Math.min(workers, jobs.length);
// contiguous slices so each worker builds as few sets as possible
const slices = Array.from({ length: n }, (_, i) => jobs.slice(Math.floor(i * jobs.length / n), Math.floor((i + 1) * jobs.length / n)));
let failed = false;
async function openPage(report) {
  const browser = await launch();
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) console.log('[page]', m.text().slice(0, 1500)); });
  page.on('pageerror', e => console.log('[page error]', e.message));
  await page.goto(`http://localhost:${PORT}/web/index.html?capture`, { waitUntil: 'load' });
  await page.waitForFunction('window.ready || window.bootError', { timeout: 120000 });
  const err = await page.evaluate(() => window.bootError);
  if (err) { await browser.close(); throw new Error(err); }
  if (report) console.log('GPU:', await page.evaluate(() => window.gpu()));
  return { browser, page };
}
await Promise.all(slices.map(async (slice, w) => {
  let i = 0, session = null, strikes = 0;
  while (i < slice.length) {
    try {
      session ||= await openPage(w === 0 && i === 0);
      // headless Chrome's tab dies after a few hundred full-size readbacks, so retire each one early;
      // frames are pure functions of their number, so a new browser carries on seamlessly
      for (let n = 0; n < 100 && i < slice.length; n++) {
        const url = await session.page.evaluate(f => window.grab(f), slice[i].f);
        fs.writeFileSync(path.join(outDir, slice[i].name), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
        i++; done++; strikes = 0;
        if (done % 200 === 0) console.log(`${done}/${jobs.length}  ${((Date.now() - t0) / done).toFixed(0)} ms/frame`);
      }
    } catch (e) {
      console.error(`worker ${w} at frame ${slice[i]?.f}: ${e.message}`);
      if (++strikes > 2) { failed = true; break; }
    }
    await session?.browser.close().catch(() => {});
    session = null;
  }
}));
server.close();
console.log(`${done}/${jobs.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${outDir}`);
if (failed) process.exit(1);

if (video) {
  const audio = path.join(OUT, 'audio.wav');
  const a = fs.existsSync(audio) ? ['-ss', String(video.from / FPS), '-i', audio] : [];
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', path.join(outDir, 'f%05d.png'), ...a,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    ...(a.length ? ['-c:a', 'aac', '-b:a', '256k', '-shortest'] : []), video.path], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
  console.log('wrote', video.path);
}
