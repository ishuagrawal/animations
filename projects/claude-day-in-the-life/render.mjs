// Dev server + offline renderer.
//   node render.mjs serve                     → http://localhost:5260 (interactive player)
//   node render.mjs sheet 1 5.5 12 …          → out/sheet.png contact sheet of those times (seconds)
//   node render.mjs still 12.3 [name]         → out/stills/<name>.png at full 1080p
//   node render.mjs video [w h] [from to]     → out/video.mp4 (frames piped straight into ffmpeg)
//   node render.mjs audio                     → out/audio.wav
//   node render.mjs all                       → audio + video + mux → a-day-in-the-life-of-claude-spiderverse.mp4
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, 'out');
const port = +(process.env.PORT || 5260);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.json': 'application/json' };
let enc = null;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'POST' && url.pathname === '/__frame') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const ok = enc.stdin.write(Buffer.concat(chunks));
      if (ok) res.writeHead(200).end('ok');
      else enc.stdin.once('drain', () => res.writeHead(200).end('ok'));
    });
    return;
  }
  if (req.method === 'POST' && url.pathname === '/__png') {
    const name = url.searchParams.get('name');
    const w = +url.searchParams.get('w'), h = +url.searchParams.get('h'), scale = +(url.searchParams.get('scale') || 1);
    const dest = path.join(out, name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const vf = ['vflip', ...(scale !== 1 ? [`scale=${Math.round(w * scale)}:-2:flags=lanczos`] : [])].join(',');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-vf', vf, '-frames:v', '1', dest], { stdio: ['pipe', 'inherit', 'inherit'] });
    req.pipe(ff.stdin);
    ff.on('close', (code) => res.writeHead(code === 0 ? 200 : 500).end('exit ' + code));
    return;
  }
  if (req.method === 'POST' && url.pathname === '/__save') {
    const dest = path.join(out, url.searchParams.get('name'));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const ws = fs.createWriteStream(dest);
    req.pipe(ws);
    ws.on('finish', () => res.writeHead(200).end('ok'));
    return;
  }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root)) return res.writeHead(403).end();
  fs.readFile(file, (err, buf) => {
    if (err) return res.writeHead(404).end('not found');
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));

const [cmd = 'serve', ...args] = process.argv.slice(2);
if (cmd === 'serve') {
  console.log(`A Day in the Life of Claude → http://localhost:${port}`);
} else {
  const { chromium } = await import('playwright-core');
  const only = process.env.ONLY ? `&only=${process.env.ONLY}` : '';
  let browser, page, born;
  // Headless Chrome gets torn down about 30 s after launch in this setup, so long jobs run on a
  // series of short-lived browsers; the server and the ffmpeg pipe outlive them.
  async function open() {
    if (browser) await browser.close().catch(() => {});
    browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
    born = Date.now();
    page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log('[page]', m.text().slice(0, 600)));
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
    await page.goto(`http://localhost:${port}/?headless${only}`);
    await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  }
  await open();
  const t0 = Date.now();
  fs.mkdirSync(out, { recursive: true });

  if (cmd === 'sheet') {
    const times = args.map(Number);
    fs.rmSync(path.join(out, 'sheet'), { recursive: true, force: true });
    for (let i = 0; i < times.length; i++) await page.evaluate(([t, n]) => window.__film.still(t, n, 1280, 720, 0.5), [times[i], `sheet/${String(i).padStart(3, '0')}.png`]);
    const cols = times.length <= 4 ? 2 : 3, rows = Math.ceil(times.length / cols);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(out, 'sheet', '%03d.png'), '-vf', `tile=${cols}x${rows}:padding=6:color=white`, '-frames:v', '1', path.join(out, process.env.NAME || 'sheet.png')]);
    console.log('sheet', times.join(' '));
  } else if (cmd === 'still') {
    const name = args[1] || `t${args[0]}`;
    await page.evaluate(([t, n]) => window.__film.still(t, n, 1920, 1080, 1), [+args[0], `stills/${name}.png`]);
  } else if (cmd === 'audio' || cmd === 'all') {
    console.log('audio', await page.evaluate(() => window.__film.audio()));
  }
  if (cmd === 'all') await open();
  if (cmd === 'video' || cmd === 'all') {
    const w = cmd === 'video' && args[0] ? +args[0] : 1920, h = cmd === 'video' && args[1] ? +args[1] : 1080;
    const { DUR, FPS } = await page.evaluate(() => ({ DUR: window.__film.DUR, FPS: window.__film.FPS }));
    const from = cmd === 'video' && args[2] ? Math.round(+args[2] * FPS) : 0, to = cmd === 'video' && args[3] ? Math.round(+args[3] * FPS) : Math.round(DUR * FPS);
    enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(FPS), '-i', '-', '-vf', 'vflip', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', path.join(out, process.env.NAME || 'video.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    await page.evaluate(([w, h]) => window.__film.setSize(w, h), [w, h]);
    const STEP = 20;
    for (let f = from; f < to; f += STEP) {
      if (Date.now() - born > 14000) {
        await open();
        await page.evaluate(([w, h]) => window.__film.setSize(w, h), [w, h]);
      }
      await page.evaluate(([a, b]) => window.__film.frames(a, b), [f, Math.min(to, f + STEP)]);
      const f60 = Math.min(to, f + STEP);
      process.stdout.write(`\rframes ${f60 - from}/${to - from}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    enc.stdin.end();
    await new Promise((r) => enc.on('close', r));
    console.log('\nvideo done');
  }
  if (cmd === 'all') {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(out, 'video.mp4'), '-i', path.join(out, 'audio.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', path.join(root, 'a-day-in-the-life-of-claude-spiderverse.mp4')]);
    console.log('muxed → a-day-in-the-life-of-claude-spiderverse.mp4');
  }
  await browser.close();
  server.close();
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
