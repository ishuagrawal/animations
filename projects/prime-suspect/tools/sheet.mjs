// Contact sheet of stills for review: node tools/sheet.mjs out/sheet.png 2 960 a.png b.png ...
import { spawnSync } from 'node:child_process';

const [out, colsS, widthS, ...files] = process.argv.slice(2);
const cols = Number(colsS), w = Number(widthS), h = Math.round(w * 9 / 16);
const inputs = files.flatMap(f => ['-i', f]);
const scaled = files.map((_, i) => `[${i}]scale=${w}:${h},pad=${w + 4}:${h + 4}:2:2:color=red[v${i}]`).join(';');
const layout = files.map((_, i) => `${(i % cols) * (w + 4)}_${Math.floor(i / cols) * (h + 4)}`).join('|');
const graph = files.length > 1
  ? `${scaled};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${files.length}:layout=${layout}:fill=black`
  : `[0]scale=${w}:${h}`;
const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', graph, '-frames:v', '1', out], { stdio: 'inherit' });
process.exit(r.status);
