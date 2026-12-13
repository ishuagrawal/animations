// All the layouts use a 960 x 540 field guide. Shapes are rasterized at the requested resolution.
const { sin: S, cos: C, PI, abs: A, pow: P, sqrt: Q, max: M, min: m, round: I, floor: F, exp: E } = Math,
  TAU = PI * 2;
let seed = 1,
  rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  },
  r = (a = 1, b) => (b == null ? rand() * a : a + rand() * (b - a)),
  pick = (ar) => ar[F(r(ar.length))],
  cl = (x, a = 0, b = 1) => M(a, m(x, b)),
  mix = (a, b, q) => a + (b - a) * q,
  frac = (x) => x - F(x),
  sm = (x) => ((x = cl(x)), x * x * (3 - 2 * x)),
  ease = (a, b, t) => sm((t - a) / (b - a)),
  pulse = (a, b, c, d, t) => ease(a, b, t) * ease(d, c, t),
  gauss = (x) => E(-x * x),
  pt = (x, y) => x + ' ' + y + ' ',
  path = (s) => (typeof s == 'string' ? new Path2D(s) : s);
const ink = '#392e2c',
  w = '#fff9dd',
  sun = '#ffda79';
function paint(fill, l, k = 1, p) {
  if (fill) {
    g.fillStyle = fill;
    p ? g.fill(p) : g.fill();
  }
  if (l && k > 0) {
    g.strokeStyle = l;
    g.lineWidth = k;
    p ? g.stroke(p) : g.stroke();
  }
}
function d(s, f, l, k) {
  paint(f, l, k, path(s));
}
function l(x, y, u, v, c, a = 1) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  paint(null, c, a);
}
function line(p, c, a = 1) {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]);
  paint(null, c, a);
}
function poly(p, c, b, a) {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]);
  g.closePath();
  paint(c, b, a);
}
function rect(x, y, b, h, c, j = 0, o, t) {
  if (!j && !o) {
    g.fillStyle = c;
    g.fillRect(x, y, b, h);
    return;
  }
  g.beginPath();
  g.roundRect(x, y, b, h, j);
  paint(c, o, t);
}
function oval(x, y, a, b, c, k, t, z = 0) {
  if (a < 0 || b < 0) return;
  g.beginPath();
  g.ellipse(x, y, a, b, z, 0, TAU);
  paint(c, k, t);
}
function arc(x, y, a, b, start, stop, c, t = 1, z = 0) {
  if (a <= 0 || b <= 0) return;
  g.beginPath();
  g.ellipse(x, y, a, b, z, start, stop);
  paint(null, c, t);
}
function grp(fn) {
  g.save();
  fn();
  g.restore();
}
function at(x, y, s, z, fn, sy = s) {
  g.save();
  g.translate(x, y);
  if (z) g.rotate(z);
  g.scale(s, sy);
  fn();
  g.restore();
}
function alpha(t, fn) {
  if (t > 0) {
    g.save();
    g.globalAlpha *= cl(t);
    fn();
    g.restore();
  }
}
function clip(s, fn) {
  g.save();
  g.clip(path(s));
  fn();
  g.restore();
}
function mask(x, y, a, b, fn) {
  g.save();
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, TAU);
  g.clip();
  fn();
  g.restore();
}
function crop(x, y, b, h, fn) {
  g.save();
  g.beginPath();
  g.rect(x, y, b, h);
  g.clip();
  fn();
  g.restore();
}
function grad(o, c) {
  c.forEach((v, i) => (Array.isArray(v) ? o.addColorStop(...v) : o.addColorStop(i / (c.length - 1), v)));
  return o;
}
function lg(x, y, u, v, ...c) {
  return grad(g.createLinearGradient(x, y, u, v), c);
}
function v(y, h, ...c) {
  return lg(0, y, 0, h, ...c);
}
function h(x, b, ...c) {
  return lg(x, 0, b, 0, ...c);
}
function rg(x, y, r, ...c) {
  return grad(g.createRadialGradient(x, y, 0, x, y, r), c);
}
function glow(x, y, b, c = '#ffb947', a = 0.4, sy = 1) {
  at(x, y, 1, 0, () => alpha(a, () => rect(-b, -b, 2 * b, 2 * b, rg(0, 0, b, c, c + '60', c + '00'))), sy);
}
function flare(x, y, b, a = 0.7, c = '#fffcca') {
  alpha(a, () => {
    glow(x, y, b * 1.3, '#ffca61', 0.65);
    poly(
      [
        x - b,
        y,
        x - 1.5,
        y - 1,
        x - 2,
        y - 2,
        x,
        y - b * 0.7,
        x + 1,
        y - 1,
        x + b,
        y,
        x + 1.5,
        y + 1.2,
        x,
        y + b * 0.75,
        x - 1,
        y + 1.5,
      ],
      c,
    );
    oval(x, y, b * 0.085, b * 0.09, w);
  });
}
function screen(fn) {
  grp(() => {
    g.globalCompositeOperation = 'screen';
    fn();
  });
}
function blend(mode, fn) {
  grp(() => {
    g.globalCompositeOperation = mode;
    fn();
  });
}
function noise(x) {
  let i = F(x),
    f = sm(frac(x)),
    k = (i) => frac(S(56.14 * i + 31.7) * 6375);
  return mix(k(i), k(i + 1), f);
}
function stone(n, x, y, a, b, pal, size = 2) {
  for (let i = 0; i < n; i++) {
    let u = r(TAU),
      q = Q(rand()),
      j = r(0.2, size);
    oval(x + a * q * S(u), y + b * q * C(u), j, j * r(0.18, 0.79), pick(pal), null, 0, r(-1, 1));
  }
}
function inkline(p, c, wd = 2) {
  let a = [],
    b = [];
  for (let i = 0; i < p.length; i += 2) {
    let j = M(0, i - 2),
      k = m(i + 2, p.length - 2),
      z = Math.atan2(p[k + 1] - p[j + 1], p[k] - p[j]),
      w = wd * P(M(0, S((PI * i) / (p.length - 2))), 0.55);
    a.push(p[i] + w * S(z), p[i + 1] - w * C(z));
    b.unshift(p[i] - w * S(z), p[i + 1] + w * C(z));
  }
  poly([...a, ...b], c);
}
function init(c) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'low';
  return c;
}
function cache(key, fn, b = 960, h = 540, q = D) {
  if (!bank[key]) {
    const prev = g,
      s = seed,
      c = createCanvas(I(b * q), I(h * q));
    g = init(c.getContext('2d'));
    g.scale(q, q);
    fn();
    g = prev;
    seed = s;
    bank[key] = c;
  }
  return bank[key];
}
function layer(key, fn, b = 960, a = 540, q = D, x = 0, y = 0) {
  g.drawImage(cache(key, fn, b, a, q), x, y, b, a);
}
function blur(px, fn) {
  grp(() => {
    g.filter = 'blur(' + px * D + 'px)';
    fn();
  });
}
function camera(x, y, z, fn, angle = 0) {
  at(480, 270, z, angle, () => {
    g.translate(-x, -y);
    fn();
  });
}
// Particulate film grain, pigment variation and lens halation, all made from the same seeded PRNG.
function paper(n, amount) {
  let a = cache(
    'grain' + n,
    () => {
      let b = g.createImageData(400, 320),
        p = b.data;
      seed = 779 + n * 345;
      for (let i = 0; i < p.length; i += 4) {
        let t = r(90) + r(160);
        p[i] = t + r(10);
        p[i + 1] = t + r(10);
        p[i + 2] = t + r(13);
        p[i + 3] = 255;
      }
      g.putImageData(b, 0, 0);
    },
    400,
    320,
    1,
  );
  alpha(amount, () => {
    let s = 400 / D,
      t = 320 / D;
    for (let x = 0; x < 960; x += s)
      for (let y = 0; y < 540; y += t) g.drawImage(a, x, y, s + 0.1, t + 0.1);
  });
}
function finish(frame) {
  let b = canvas.width,
    a = canvas.height;
  let t = cache('light', () => {}, 240, 135, 1),
    c = t.getContext('2d');
  c.drawImage(canvas, 0, 0, 240, 135);
  screen(() => alpha(0.053, () => blur(6, () => g.drawImage(t, 0, 0, 960, 540))));
  let img = c.getImageData(0, 0, 240, 135),
    p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    let b = cl((p[i] * 0.47 + p[i + 1] * 0.43 + p[i + 2] * 0.1 - 154) / 80);
    p[i] = p[i] * b;
    p[i + 1] *= b;
    p[i + 2] *= b;
  }
  c.putImageData(img, 0, 0);
  screen(() => alpha(0.14, () => blur(8, () => g.drawImage(t, 0, 0, 960, 540))));
  blend('soft-light', () =>
    layer(
      'fleck',
      () => {
        seed = 4381;
        for (let i = 0; i < 29000; i++) {
          let b = r(0.3, 3.3),
            a = r(960),
            z = r(540);
          oval(
            a,
            z,
            b,
            b * 0.52,
            pick(['#3b192b0f', '#221d2e11', '#fff1c916', '#d0472409', '#ffedba10']),
            null,
            0,
            r(-1, 1),
          );
        }
      },
      960,
      540,
      1.5,
    ),
  );
  rect(0, 0, 960, 540, rg(480, 251, 596, '#39213900', '#2a0c1400', '#1c26311c'));
  blend('overlay', () => {
    paper(0, 0.045);
    paper(1 + (frame % 6), 0.028);
  });
}
function soft(px, fn) {
  let c = cache('lens', () => {}, 960, 540, 1);
  let prev = g;
  g = init(c.getContext('2d'));
  g.clearRect(0, 0, 960, 540);
  fn();
  g = prev;
  blur(px, () => g.drawImage(c, 0, 0, 960, 540));
}
function floating(t, n = 37) {
  seed = 1901;
  for (let j = 0; j < n; j++) {
    let a = r(960),
      b = r(540),
      z = r(0.55, 1.74),
      h = r(2, 7);
    let x = a + z * 16 * S(h + t * 0.73),
      y = b - t * 6 * z;
    alpha((0.46 + 0.37 * S(a + t * h * 0.27)) * (0.55 + 0.42 * S(b * 8)), () => {
      oval(x, y, z, z * 0.77, '#ffe6a1');
      glow(x, y, z * 5, '#ffd97a', 0.41);
    });
  }
}
function gold(t, x, y) {
  let b = 164;
  screen(() => {
    glow(x, y, b, '#ffbe62', 0.22);
    glow(x, y, 224, '#ffd48c', 0.18, 0.026);
    for (let f of [0.32, 0.53, 1.27, 1.39])
      oval(x + (480 - x) * f, y + (270 - y) * f, 10 * f, 9 * f, '#ffb1400c');
  });
}
