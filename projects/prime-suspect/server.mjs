// Static server for the film. Serves this project folder; the renderer POSTs frames back to it.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.wav': 'audio/wav', '.mp4': 'video/mp4',
};

export function startServer(port = 4112, onFrame = null) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/frame' && onFrame) {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => {
        onFrame(url.searchParams.get('name'), Buffer.concat(chunks));
        res.end('ok');
      });
      return;
    }
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/web/index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(file).pipe(res);
    });
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await startServer(Number(process.env.PORT) || 4112);
  console.log('preview: http://localhost:' + (process.env.PORT || 4112));
}
