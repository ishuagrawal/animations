// Dev server + offline renderer.
//   node render.mjs serve                       → http://localhost:5300 (interactive player)
//   node render.mjs sheet code@7.9 code@8.1 …   → out/sheet.png contact sheet
//   node render.mjs strip code@7.5 code@9 [fps] → out/strip.png, consecutive frames
//   node render.mjs still code@12 [name]        → out/stills/<name>.png at 1080p
//   node render.mjs video [w h] [from to]       → out/video.mp4 (frames piped straight into ffmpeg)
//   node render.mjs audio                       → out/audio.wav
//   node render.mjs all                         → audio + video + mux → the-last-spark.mp4
// Times are seconds (12.4), global beats (b31), or section-local beats (code@8, intro@2, finale@10).
// env: ONLY=code,write (load only those sections) · SUB=4 (motion-blur sub-frames) · NAME, SCALE, COLS
//      PORT=5291 TAG=sky → a second server + out/sheet_sky.png, so parallel renders don't collide
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, 'out');
const port = +(process.env.PORT || 5300);
const TAG = process.env.TAG ? '_' + process.env.TAG : ''; // namespaces sheet/strip output so several renders can run at once
const FINAL = 'the-last-spark.mp4';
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
  console.log(`The Last Spark → http://localhost:${port}`);
} else {
  const { chromium } = await import('playwright-core');
  const only = (process.env.ONLY ? `&only=${process.env.ONLY}` : '') + (process.env.SCENE ? `&scene=${process.env.SCENE}` : '') + (process.env.SS ? `&ss=${process.env.SS}` : '');
  let browser, page, born;
  // Headless Chrome gets torn down about 30 s after launch in this setup, so long jobs run on a
  // series of short-lived browsers; the server and the ffmpeg pipe outlive them.
  async function open() {
    if (browser) await browser.close().catch(() => {});
    browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
    born = Date.now();
    page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log('[page]', m.text().slice(0, 900)));
    page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
    await page.goto(`http://localhost:${port}/?headless${only}`);
    await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
    if (process.env.CAM) await page.evaluate((c) => { window.__camOverride = JSON.parse(c); }, process.env.CAM);
    if (process.env.FX) await page.evaluate((c) => { window.__fxOverride = JSON.parse(c); }, process.env.FX);
    if (process.env.PRE) await page.evaluate(process.env.PRE);
  }
  const fresh = async (ms = 14000) => { if (Date.now() - born > ms) await open(); };
  await open();
  const t0 = Date.now();
  fs.mkdirSync(out, { recursive: true });
  const T = async (tok) => {
    if (/^b[\d.]+$/.test(tok)) return page.evaluate((b) => b * window.__film.SPB, +tok.slice(1));
    if (/^S\d+/.test(tok)) { const [, n, off] = tok.match(/^S(\d+)([+-][\d.]+)?$/); return page.evaluate(([n, off]) => window.__film.shotTime(n, off), [+n, off === undefined ? null : +off]); }
    if (tok.includes('@')) { const [n, lb] = tok.split('@'); return page.evaluate(([n, lb]) => window.__film.beat(n, lb), [n, +lb]); }
    return +tok;
  };
  const tile = (dir, n, name, cols) => {
    const c = cols || (n <= 4 ? 2 : n <= 9 ? 3 : 4), rows = Math.ceil(n / c);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(out, dir, '%03d.png'), '-vf', `tile=${c}x${rows}:padding=6:color=white`, '-frames:v', '1', path.join(out, name)]);
  };

  if (cmd === 'sheet') {
    const scale = +(process.env.SCALE || 0.5);
    const dir = 'sheet' + TAG;
    fs.rmSync(path.join(out, dir), { recursive: true, force: true });
    for (let i = 0; i < args.length; i++) {
      await fresh();
      const t = await T(args[i]);
      await page.evaluate(([t, n, s]) => window.__film.still(t, n, 1920, 1080, s), [t, `${dir}/${String(i).padStart(3, '0')}.png`, scale]);
    }
    tile(dir, args.length, process.env.NAME || `sheet${TAG}.png`, +(process.env.COLS || 0));
    console.log('sheet', args.join(' '));
  } else if (cmd === 'strip') {
    const a = await T(args[0]), b = await T(args[1]), fps = +(args[2] || 10);
    const n = Math.max(1, Math.round((b - a) * fps));
    const scale = +(process.env.SCALE || 0.34);
    const dir = 'strip' + TAG;
    fs.rmSync(path.join(out, dir), { recursive: true, force: true });
    for (let i = 0; i < n; i++) {
      await fresh();
      await page.evaluate(([t, nm, s]) => window.__film.still(t, nm, 1920, 1080, s), [a + i / fps, `${dir}/${String(i).padStart(3, '0')}.png`, scale]);
    }
    tile(dir, n, process.env.NAME || `strip${TAG}.png`, +(process.env.COLS || (n <= 8 ? 4 : n <= 15 ? 5 : 6)));
    console.log('strip', n, 'frames');
  } else if (cmd === 'still') {
    const name = args[1] || `t${args[0]}`.replace(/[^\w.]/g, '_');
    await page.evaluate(([t, n]) => window.__film.still(t, n, 1920, 1080, 1), [await T(args[0]), `stills/${name}.png`]);
    console.log('still', name);
  } else if (cmd === 'eval') {
    console.log(JSON.stringify(await page.evaluate(args.join(' ')), null, 1));
  }
  if (cmd === 'all') execFileSync('node', [path.join(root, 'score.mjs')], { stdio: 'inherit' });
  if (cmd === 'all') await open();
  if (cmd === 'video' || cmd === 'all') {
    const w = cmd === 'video' && args[0] ? +args[0] : 1920, h = cmd === 'video' && args[1] ? +args[1] : 1080;
    const sub = +(process.env.SUB || 1);
    const { DUR, FPS } = await page.evaluate(() => ({ DUR: window.__film.DUR, FPS: window.__film.FPS }));
    const from = cmd === 'video' && args[2] ? Math.round((await T(args[2])) * FPS) : 0, to = cmd === 'video' && args[3] ? Math.round((await T(args[3])) * FPS) : Math.round(DUR * FPS);
    enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(FPS), '-i', '-', '-vf', 'vflip', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-tune', 'animation', '-pix_fmt', 'yuv420p', path.join(out, process.env.NAME || 'video.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    await page.evaluate(([w, h]) => window.__film.setSize(w, h), [w, h]);
    const STEP = Math.max(2, Math.round(16 / sub));
    for (let f = from; f < to; f += STEP) {
      if (Date.now() - born > 12000) {
        await open();
        await page.evaluate(([w, h]) => window.__film.setSize(w, h), [w, h]);
      }
      const end = Math.min(to, f + STEP);
      await page.evaluate(([a, b, s]) => window.__film.frames(a, b, undefined, s), [f, end, sub]);
      process.stdout.write(`\rframes ${end - from}/${to - from}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    enc.stdin.end();
    await new Promise((r) => enc.on('close', r));
    console.log('\nvideo done');
  }
  if (cmd === 'all') {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(out, 'video.mp4'), '-i', path.join(out, 'audio.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', path.join(root, FINAL)]);
    console.log('muxed →', FINAL);
  }
  await browser.close();
  server.close();
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
