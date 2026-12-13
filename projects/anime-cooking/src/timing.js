const cuts = [
  [0, 'stop'],
  [3.5, 'windowView'],
  [6.5, 'burner'],
  [8.25, 'rinse'],
  [10.75, 'cut'],
  [14.25, 'slice'],
  [16, 'fungi'],
  [18.5, 'stir'],
  [20.75, 'dad'],
  [23.25, 'crack'],
  [24.75, 'fry'],
  [27.25, 'furin'],
  [29.25, 'spilling'],
  [31.75, 'boiling'],
  [34.25, 'strainer'],
  [36.25, 'pour'],
  [38.5, 'plate'],
  [40.5, 'garnish'],
  [42.5, 'threshold'],
  [45, 'recognize'],
  [47.25, 'serve'],
  [49.75, 'beauty'],
  [52, 'lift'],
  [54.5, 'bite'],
  [56.75, 'relief'],
  [59.5, 'laugh'],
  [61.5, 'together'],
  [64.5, 'closing'],
  [68, 'end'],
];
function movie(t) {
  const [start, shot] = cuts.findLast((c) => t >= c[0]);
  let tm = t - start;
  scenes[shot](tm);
  alpha(1 - ease(0, 0.28, t) + ease(67, 67.97, t), () => rect(0, 0, 960, 540, '#04060d'));
}
async function renderMovie() {
  const first = +(opts[1] || 0),
    last = +(opts[2] || 68),
    job = opts[3] || 'work/edit',
    fps = +(process.env.FPS || 24),
    preview = width < 1280;
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-v',
      'error',
      '-f',
      'rawvideo',
      '-s',
      width + 'x' + canvas.height,
      '-pix_fmt',
      'rgba',
      '-r',
      String(fps),
      '-i',
      '-',
      '-vf',
      'scale=out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      preview ? 'veryfast' : 'fast',
      '-threads',
      '4',
      '-crf',
      preview ? '17' : '15',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
      job + '.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  let start = Date.now();
  for (let i = I(first * fps); i < I(last * fps); i++) {
    let t = i / fps;
    if (cuts.some((c) => c[0] == t)) {
      console.log(t, cuts.find((c) => c[0] == t)[1], I((Date.now() - start) / 100) / 10 + 's');
      bank = {};
    }
    frame('movie', t, i);
    if (!ff.stdin.write(canvas.data())) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  let [code] = await once(ff, 'exit');
  if (code) process.exit(code);
}
