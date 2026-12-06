// Contact sheet from shot:frame picks: node tools/pick.mjs dive:30 run:12 ...
import { spawnSync } from 'node:child_process';
import { shot } from '../src/timeline.js';
const files = process.argv.slice(2).map(a => { const [id, o] = a.split(':'); return 'out/stills/f' + String(shot(id).start + Number(o)).padStart(5, '0') + '.png'; });
spawnSync('node', ['tools/sheet.mjs', 'out/sheet.png', '2', '960', ...files], { stdio: 'inherit' });
