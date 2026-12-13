// Compile the drawing modules into one shared lexical scope, once per reel.
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const opts = process.argv.slice(2);
const width = +(process.env.WIDTH || 1440);
const D = width / 960;
const canvas = createCanvas(width, (width * 9) / 16);
const modules = [
  'paint',
  'station',
  'sets',
  'acting',
  'people',
  'food',
  'cook',
  'service',
  'water',
  'timing',
];
const code = modules.map((f) => fs.readFileSync('src/' + f + '.js', 'utf8')).join('\n');
const compile = new Function(
  'createCanvas',
  'Path2D',
  'spawn',
  'once',
  'canvas',
  'opts',
  'width',
  'D',
  code +
    `
  const scenes = {
    movie, stop, windowView, burner, rinse, cut, slice, fungi, stir, dad, crack,
    fry, furin, spilling, boiling, strainer, pour, plate, garnish, threshold,
    recognize, serve, beauty, lift, bite, relief, laugh, together, closing
  };
  const gMain = init(canvas.getContext('2d'));
  let g = gMain, bank = {};
  g.scale(D, D);
  function expose(name,t){
    if (!Object.hasOwn(scenes, name)) throw Error('Unknown scene ' + name);
    seed = 53;
    g.save();
    rect(0, 0, 960, 540, '#16162d');
    scenes[name](t);
    g.restore();
  }
  // Sample short shutter intervals in the fast shots. Each subframe is redrawn
  // from its own simulation time. Clamp the shutter to the current shot.
  const shutter = createCanvas(width,canvas.height);
  const light = shutter.getContext('2d');
  const fast = new Set(['cut','slice','fungi','stir','crack','spilling','strainer','pour','plate','garnish','lift','bite','threshold','together']);
  function frame(name,t,n){
    let [start,shot] = name==='movie'?cuts.findLast(c=>t>=c[0]):[0,name]
    let dt = t-start;
    if(width>=1280 && (fast.has(shot) || (shot==='stop'||shot==='closing')&&dt<1.7)){
      expose(name, M(start,t-.007))
      light.globalAlpha=1
      light.drawImage(canvas,0,0)
      expose(name,t+.007)
      light.globalAlpha=.5
      light.drawImage(canvas,0,0)
      expose(name,t)
      alpha(.42,()=>g.drawImage(shutter,0,0,960,540))
    }else expose(name,t)
    finish(n);
  }
  return {frame, renderMovie};
`,
);
const { frame, renderMovie } = compile(createCanvas, Path2D, spawn, once, canvas, opts, width, D);
fs.mkdirSync('work', { recursive: true });
if (opts[0] === 'movie') {
  renderMovie().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
} else {
  for (const arg of opts) {
    const [name, seconds = '1'] = arg.split(':');
    const t = Number(seconds);
    if (!Number.isFinite(t)) throw Error('Use scene:seconds');
    frame(name, t, Math.round(t * 24));
    fs.writeFileSync('work/' + name + t + '.jpg', canvas.toBuffer('image/jpeg', 96));
  }
}
