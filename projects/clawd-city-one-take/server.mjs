// Static server + dev-only capture endpoint (POST /__save?name=frames/f00001.png writes to ./out/).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = +(process.env.PORT || 5230);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.css': 'text/css',
};

// Raw RGBA frames streamed straight into ffmpeg (canvas.toBlob is throttled in hidden tabs).
let enc = null;
function pipe(url, req, res) {
  const op = url.pathname.split('/').pop();
  if (op === 'start') {
    const w = +url.searchParams.get('w'), h = +url.searchParams.get('h'), fps = +url.searchParams.get('fps');
    fs.mkdirSync(path.join(root, 'out'), { recursive: true });
    const flip = url.searchParams.get('vflip') === '1' ? ['-vf', 'vflip'] : [];
    if (enc) try { enc.stdin.end(); } catch {}
    enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-',
      ...flip, '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', path.join(root, 'out', 'video.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    enc.stdin.on('error', (e) => console.error('encoder stdin:', e.code));
    return res.writeHead(200).end('started');
  }
  if (op === 'frame') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      if (!enc || enc.exitCode !== null) return res.writeHead(500).end('no encoder');
      const ok = enc.stdin.write(Buffer.concat(chunks));
      if (ok) res.writeHead(200).end('ok');
      else enc.stdin.once('drain', () => res.writeHead(200).end('ok'));
    });
    return;
  }
  if (op === 'end') {
    enc.on('close', (code) => res.writeHead(200).end('exit ' + code));
    enc.stdin.end();
    return;
  }
  res.writeHead(404).end();
}

// Raw RGBA (bottom-up) → PNG via ffmpeg, optionally downscaled: POST /__png?name=review/x.png&w=1920&h=1080&scale=0.5
function png(url, req, res) {
  const name = url.searchParams.get('name') || '';
  if (!/^[\w\-./]+$/.test(name) || name.includes('..')) return res.writeHead(400).end('bad name');
  const w = +url.searchParams.get('w'), h = +url.searchParams.get('h'), scale = +(url.searchParams.get('scale') || 1);
  const dest = path.join(root, 'out', name);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const vf = ['vflip', ...(scale !== 1 ? [`scale=${Math.round(w * scale)}:-2:flags=lanczos`] : [])].join(',');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-vf', vf, '-frames:v', '1', dest], { stdio: ['pipe', 'inherit', 'inherit'] });
  req.pipe(ff.stdin);
  ff.on('close', (code) => res.writeHead(code === 0 ? 200 : 500).end('exit ' + code));
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname.startsWith('/__pipe/')) return pipe(url, req, res);
    if (req.method === 'POST' && url.pathname === '/__png') return png(url, req, res);
    if (req.method === 'POST' && url.pathname === '/__save') {
      const name = url.searchParams.get('name') || '';
      if (!/^[\w\-./]+$/.test(name) || name.includes('..')) return res.writeHead(400).end('bad name');
      const dest = path.join(root, 'out', name);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const ws = fs.createWriteStream(dest);
      req.pipe(ws);
      ws.on('finish', () => res.writeHead(200).end('ok'));
      ws.on('error', (e) => res.writeHead(500).end(String(e)));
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
  })
  .listen(port, '127.0.0.1', () => console.log(`clawd-verse on http://localhost:${port}`));
