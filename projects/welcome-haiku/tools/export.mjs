#!/usr/bin/env node
// Final export: renders every frame headlessly on the GPU, pipes raw RGBA into ffmpeg, muxes the soundtrack.
//   node tools/export.mjs                      → out/welcome-haiku.mp4 (1920×1080, 30 fps, all shots)
//   node tools/export.mjs --fps 60 --workers 4 --from 0 --to 100.8 --w 1920 --h 1080 --out out/x.mp4
// Workers render contiguous chunks in parallel Chrome pages → segments → concat (no re-encode) → mux audio.

import { build } from 'vite';
import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname } from 'node:path';
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION } from '../src/core/timeline.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const argv = process.argv.slice(2);
const opt = { fps: 30, workers: 4, from: 0, to: DURATION, w: 1920, h: 1080, out: join(ROOT, 'out/welcome-haiku.mp4'), crf: 14, audio: join(ROOT, 'out/soundtrack.wav') };
for (let i = 0; i < argv.length; i++) {
  const k = argv[i].replace(/^--/, '');
  const v = argv[++i];
  opt[k] = ['out', 'audio'].includes(k) ? resolve(v) : +v;
}

const f0 = Math.round(opt.from * opt.fps);
const f1 = Math.round(opt.to * opt.fps);
const total = f1 - f0;
const segDir = join(ROOT, 'out/segments');
rmSync(segDir, { recursive: true, force: true });
mkdirSync(segDir, { recursive: true });

// Static production build: no Vite dev client in the page (its websocket heartbeat would reload the page
// mid-render while this process is busy shovelling frames).
const DIST = join(ROOT, 'out/dist');
await build({ root: ROOT, logLevel: 'error', build: { outDir: DIST, emptyOutDir: true, target: 'esnext', chunkSizeWarningLimit: 4000 } });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.wav': 'audio/wav', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let pth = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pth === '/') pth = '/index.html';
  const f = join(DIST, pth);
  try { statSync(f); res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];

const t0 = Date.now();
let done = 0;
function progress() {
  done++;
  if (done % 30 === 0 || done === total) {
    const el = (Date.now() - t0) / 1000;
    const eta = (el / done) * (total - done);
    process.stdout.write(`\r  ${done}/${total} frames · ${(el / done * 1000).toFixed(0)} ms/frame (wall) · ETA ${eta.toFixed(0)} s   `);
  }
}

// Chunked job queue: each chunk → its own segment file. A crashed renderer only loses its current chunk,
// which is retried on a freshly launched browser (one browser = one GPU process per worker).
const CHUNK = 40; // fresh browser per 40-frame chunk: Chrome's renderer degrades after ~50-200 large CDP frame transfers
const chunks = [];
for (let a = f0, k = 0; a < f1; a += CHUNK, k++) chunks.push({ k, a, b: Math.min(f1, a + CHUNK), tries: 0 });
const queue = [...chunks];

async function openPage() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 600000, args: ARGS, dumpio: !!process.env.DEBUG_EXPORT });
  // Chrome spams CVDisplayLink errors to stderr every frame; an undrained pipe fills up and the browser dies.
  const proc = browser.process();
  if (proc && !process.env.DEBUG_EXPORT) { proc.stderr?.on('data', () => {}); proc.stdout?.on('data', () => {}); }
  const page = await browser.newPage();
  await page.setViewport({ width: Math.min(opt.w, 1920), height: Math.min(opt.h, 1080) });
  page.on('pageerror', (e) => console.error('\n[pageerror]', e.message));
  if (process.env.DEBUG_EXPORT) {
    page.on('framenavigated', (fr) => { if (fr === page.mainFrame()) console.error('\n[nav]', fr.url()); });
    page.on('close', () => console.error('\n[page close]'));
    page.on('error', (e) => console.error('\n[page crash]', e.message));
    page.on('console', (m) => console.error('[console]', m.type(), m.text().slice(0, 160)));
  }
  await page.goto(`${url}?capture=1&w=${opt.w}&h=${opt.h}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__ready !== undefined', { timeout: 180000 });
  await page.evaluate(() => window.__ready);
  return { browser, page };
}

async function renderChunk(page, c) {
  const seg = join(segDir, `seg_${String(c.k).padStart(4, '0')}.mp4`);
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${opt.w}x${opt.h}`, '-r', String(opt.fps), '-i', '-',
    '-vf', 'vflip', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(opt.crf), '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-tune', 'animation', seg], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((r) => ff.on('close', r));
  try {
    for (let f = c.a; f < c.b; f++) {
      const b64 = await page.evaluate((t) => { window.__renderFrame(t); return window.__grabRGBA(); }, f / opt.fps);
      const buf = Buffer.from(b64, 'base64');
      if (buf.length !== opt.w * opt.h * 4) throw new Error(`bad frame ${f} (${buf.length} bytes)`);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
  } catch (e) {
    ff.stdin.destroy(); ff.kill('SIGKILL'); await closed;
    throw e;
  }
  ff.stdin.end();
  await closed;
  c.seg = seg;
  for (let f = c.a; f < c.b; f++) progress();
}

async function worker(id) {
  let ctx = null;
  while (queue.length) {
    const c = queue.shift();
    try {
      if (!ctx) ctx = await openPage();
      await renderChunk(ctx.page, c);
      try { await ctx.browser.close(); } catch {}
      ctx = null; // recycle the browser every chunk
    } catch (e) {
      console.error(`\n[w${id}] chunk ${c.k} failed (${e.message.split('\n')[0]}); relaunching`);
      try { await ctx?.browser.close(); } catch {}
      ctx = null;
      if (++c.tries > 4) throw new Error(`chunk ${c.k} failed 5 times`);
      queue.unshift(c);
    }
  }
  try { await ctx?.browser.close(); } catch {}
}

const n = Math.max(1, Math.min(opt.workers, chunks.length));
await Promise.all(Array.from({ length: n }, (_, i) => worker(i)));
server.close();
const segs = chunks.map((c) => c.seg);
console.log(`\nrendered ${total} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

const list = join(segDir, 'list.txt');
writeFileSync(list, segs.map((s) => `file '${s}'`).join('\n'));
const video = join(segDir, 'video.mp4');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', video]);
mkdirSync(dirname(opt.out), { recursive: true });
if (existsSync(opt.audio)) {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', video, '-ss', String(opt.from), '-t', String(opt.to - opt.from), '-i', opt.audio,
    '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', opt.out]);
} else {
  console.warn('no soundtrack found at', opt.audio, '— exporting silent video');
  execFileSync('cp', [video, opt.out]);
}
console.log('wrote', opt.out);
