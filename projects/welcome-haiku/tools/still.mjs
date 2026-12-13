#!/usr/bin/env node
// Render stills of the film headlessly (real GPU via Chrome/Metal) so agents can SEE their work.
//
//   node tools/still.mjs 12.5 13 14.2                 → out/stills/t012.50.png ...
//   node tools/still.mjs --shot s05_hatch --n 6       → 6 evenly spaced frames inside that shot
//   node tools/still.mjs --shot s05_hatch --n 6 --sheet out/stills/s05.png   → one tiled contact sheet
//   node tools/still.mjs 1 2 3 --test out/tests/clawd.js   → your test module's update(ctx) replaces every shot
//   options: --w 960 --h 540 (default)  --out out/stills  --cols 3  --quiet
//
// Prints written file paths, plus any browser console errors/warnings (fix those!).

import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHOTS } from '../src/core/timeline.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const argv = process.argv.slice(2);
const opt = { w: 960, h: 540, out: join(ROOT, 'out/stills'), n: 0, shot: null, sheet: null, cols: 3, quiet: false, test: null };
const times = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--w') opt.w = +argv[++i];
  else if (a === '--h') opt.h = +argv[++i];
  else if (a === '--out') opt.out = resolve(argv[++i]);
  else if (a === '--n') opt.n = +argv[++i];
  else if (a === '--shot') opt.shot = argv[++i];
  else if (a === '--sheet') opt.sheet = resolve(argv[++i]);
  else if (a === '--cols') opt.cols = +argv[++i];
  else if (a === '--quiet') opt.quiet = true;
  else if (a === '--test') opt.test = '/' + argv[++i].replace(/^\/+/, '').replace(/^.*welcome-haiku\//, '');
  else if (!isNaN(+a)) times.push(+a);
  else { console.error('unknown arg', a); process.exit(2); }
}
if (opt.shot) {
  const s = SHOTS.find((x) => x.id === opt.shot);
  if (!s) { console.error('no shot', opt.shot, 'ids:', SHOTS.map((x) => x.id).join(' ')); process.exit(2); }
  const n = opt.n || 6;
  for (let i = 0; i < n; i++) times.push(+(s.start + (s.dur * (i + 0.5)) / n).toFixed(3));
}
if (!times.length) { console.error('give times or --shot'); process.exit(2); }

mkdirSync(opt.out, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5400 + Math.floor(Math.random() * 400), strictPort: false, hmr: false } });
await server.listen();
const url = server.resolvedUrls.local[0];

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
{ const proc = browser.process(); proc?.stderr?.on('data', () => {}); proc?.stdout?.on('data', () => {}); } // drain Chrome's log spam
const logs = new Map();
let code = 0;
try {
  const page = await browser.newPage();
  await page.setViewport({ width: opt.w, height: opt.h });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.set(`[${m.type()}] ${m.text()}`, (logs.get(`[${m.type()}] ${m.text()}`) || 0) + 1); });
  page.on('pageerror', (e) => logs.set(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`, 1));
  await page.goto(`${url}?capture=1&w=${opt.w}&h=${opt.h}${opt.test ? `&test=${encodeURIComponent(opt.test)}` : ''}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.__ready !== undefined', { timeout: 120000 });
  await page.evaluate(() => window.__ready);
  const files = [];
  for (const t of times) {
    const shot = await page.evaluate((tt) => window.__renderFrame(tt), t);
    const data = await page.evaluate(() => window.__grabPNG());
    const f = join(opt.out, `t${t.toFixed(2).padStart(6, '0')}.png`);
    writeFileSync(f, Buffer.from(data.split(',')[1], 'base64'));
    files.push(f);
    if (!opt.sheet && !opt.quiet) console.log(`${f}  (${shot}, t=${t})`);
  }
  if (opt.sheet) {
    const tmp = join(opt.out, '_sheet_tmp');
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    files.forEach((f, i) => execFileSync('cp', [f, join(tmp, `f${String(i).padStart(3, '0')}.png`)]));
    const cols = Math.min(opt.cols, files.length);
    const rows = Math.ceil(files.length / cols);
    mkdirSync(dirname(opt.sheet), { recursive: true });
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(tmp, 'f%03d.png'), '-vf', `scale=${Math.round(1440 / cols)}:-2,tile=${cols}x${rows}:padding=4:color=black`, '-frames:v', '1', opt.sheet]);
    rmSync(tmp, { recursive: true, force: true });
    console.log(`${opt.sheet}  (sheet of ${files.length}: t = ${times.join(', ')})`);
  }
} catch (e) {
  console.error('STILL FAILED:', e.message);
  code = 1;
} finally {
  for (const [k, n] of logs) console.log(`${k}${n > 1 ? `  (x${n})` : ''}`.slice(0, 1200));
  await browser.close();
  await server.close();
  process.exit(code);
}
