// Parabolic flight from a moving source. At any given height we see liquid
// released earlier, with the horizontal velocity it had when it left the lip.
function jet(t, nozzle, floor, palette, force = 3620, span = 0.56) {
  let lo = [],
    hi = [],
    silk = [],
    edge = [],
    last = null,
    impact;
  const draw = () => {
    if (lo.length < 4) return;
    let x = lo[0],
      b = hi[hi.length - 2] - x;
    poly([...lo, ...hi], h(x - 12, x + M(20, b + 5), ...palette), palette.at(-1), 0.93);
    inkline(silk, '#fff6c7bd', m(4.8, 0.07 * b + 0.81));
    inkline(edge, '#fffadb88', 1.64);
    let n = lo.length - 2,
      r = (hi[0] - lo[n]) / 2;
    if (r > 0) {
      let u = lo[n] + r,
        v = lo[n + 1];
      oval(u, v, r, r * 0.53, palette[1]);
      if (impact) {
        arc(u, v, r * 1.72 + 4, r * 0.54 + 2, 0.24, 3, '#ffffdc', 1.3);
        oval(u - r * 0.32, v, r * 0.76, 1.8, '#fffddac2');
      }
    }
    if (palette === brothColor) {
      for (let i = 0; i < 4; i++) {
        let s = frac(i * 0.24 + t * 2.48);
        let p = [];
        for (let j = 0; j < lo.length; j += 2) {
          if (j / lo.length < s - 0.133 || j / lo.length > s + 0.124) continue;
          p.push(mix(lo[j], hi[n - j], 0.59 + 0.22 * S(i * 17 + j * 0.064)), lo[j + 1]);
        }
        if (p.length > 4) inkline(p, '#fff3a78f', 1 + i * 0.72);
      }
    }
    lo = [];
    hi = [];
    edge = [];
    silk = [];
  };
  for (let i = 0; i <= 72; i++) {
    let age = (span * i) / 72,
      T = t - age;
    let [x, y, vx, vy, b] = nozzle(T);
    let z = 1 + age * 8,
      a =
        (b / Q(z)) *
        (palette === brothColor ? 0.18 + 0.82 * ease(-0.01, 0.091, age) : 1) *
        (1 + 0.09 * S(31 * T) + 0.06 * S(47 * T)),
      X = x + vx * age + a * 0.077 * S(37 * T),
      Y = y + age * vy + force * age * age * 0.5;
    if (Y >= floor && last && last[1] < floor) {
      let f = (floor - last[1]) / (Y - last[1]);
      X = mix(last[0], X, f);
      Y = floor;
      if (a > 0.36) impact = [X, a];
    }
    if (a > 0.29 && Y <= floor) {
      lo.push(X - a, Y);
      hi.unshift(X + a, Y);
      silk.push(X - a * (0.56 + 0.14 * C(24 * T)), Y);
      edge.push(X + a * 0.87, Y);
    } else draw();
    last = [X, Y];
    if (Y >= floor) break;
  }
  draw();
  return impact;
}
const waterColor = ['#ecf9f5a7', '#85acc29a', '#34556a72', '#b3d4d799', '#fffeeded'];
const brothColor = ['#e99416', '#ffce43', '#f8a11b', '#d46c0a', '#ffd86b'];
function crown(t, x, y, b, clear = false) {
  if (t < 0 || t > 0.47) return;
  seed = 717;
  let u = t / 0.47,
    a = 1 - P(1 - u, 2),
    ht = 4 * u * (1 - u) ** 2;
  for (let j = 0; j < 2; j++) {
    let q = j ? 1 : -1;
    let back = [],
      p = [],
      last = 0;
    for (let i = 0; i <= 88; i++) {
      let g = (i / 88) * PI,
        ang = q * g,
        s = C(ang),
        dx = b * (0.51 + 0.88 * a) * s,
        dy = b * 0.42 * (0.66 + a) * S(ang),
        z = (0.14 + 0.83 * P(A(C(ang * 5 + 2)), 6)) * (0.79 + 0.22 * S(ang * 11 + 3)) * b * ht,
        x1 = x + dx * (1 + 0.56 * ht),
        y1 = y + dy - z;
      p.push(x1, y1);
      back.unshift(x + 0.95 * dx, y + dy + 3);
      if (z > last && z > b * 0.28 && i % 3 === 0)
        drop(x1 + dx * 0.26, y1 - (26 + 18 * S(i * 3)) * ht, 0.85 + z * 0.012);
      last = z;
    }
    alpha((1 - u * u) * (j ? 0.82 : 0.29), () => {
      poly([...p, ...back], clear ? '#afe1ee9b' : '#ec9724d9');
      line(p, clear ? '#ecfaff' : '#ffdb70', 2.85);
      inkline(p.slice(12, 42), '#fffce4', 1.38);
    });
  }
}
function ladle(u) {
  let turn = key(
      u,
      -0.35,
      -0.13,
      0.03,
      0.28,
      0.38,
      0.81,
      0.94,
      1.15,
      1.56,
      1.32,
      1.79,
      1.43,
      2.12,
      0.38,
      2.31,
      0.04,
    ),
    x = key(u, -0.21, 595, 0.2, 475, 0.66, 441, 1.27, 537, 1.77, 498, 2.33, 784),
    y = key(u, -0.25, -92, 0.19, 125, 0.41, 166, 0.96, 141, 1.52, 157, 1.76, 124, 2.22, -131);
  return [x, y, turn];
}
function spout(u) {
  let [x, y, k] = ladle(u),
    f = pulse(0.014, 0.241, 1.41, 1.807, u);
  return [
    x + 11,
    y - 5,
    -145 + 55 * ease(0.35, 1.72, u) + 0.32 * (ladle(u + 0.01)[0] - ladle(u - 0.01)[0]) * 100,
    163,
    53 * f * (1 + 0.15 * S(11 * u)),
  ];
}
function pour(t) {
  layer('bg', backdrop);
  let level = 0.66 + 0.34 * ease(0.31, 1.97, t),
    floor = 365 - 59 * level;
  at(480, 313, 1.22, 0, () => {
    vessel();
    soup(t, level);
  });
  // The noodles are already in the bowl. Liquid rises up through the pile,
  // covering the bottom loops and uncovering small moving windows of broth.
  let mound = 222 + 71 * level,
    surface = 329 - 17 * level;
  mask(481, surface, mound, 85 + 17 * level, () => {
    layer(
      'mound',
      () => {
        seed = 841;
        noodlebed(294, 125, 310, 110, 138, 1.09);
      },
      680,
      271,
      M(D, 1.8),
      151 + 6 * S(t * 3),
      surface - 132,
    );
    oval(481, surface, 326, 112, rg(464, surface - 71, 287, '#eb921211', '#cf71113b', '#72301089'));
    for (let j = 0; j < 10; j++) {
      let p = [];
      for (let i = 0; i <= 77; i++) {
        let f = i / 77,
          x = 151 + f * 664,
          y = surface + 56 * C(j * 4) + 19 * S(17 * f + j * 3.41) + 11 * S(25 * f + j * 3.08 + 0.6 * t);
        p.push(x, y + level * 6 * S(y * 0.034 + 6 * t));
      }
      strand(p, 9.5);
    }
    oval(481, surface, 320, 113, '#d3711223');
  });
  let [x, y, k] = ladle(t);
  at(x, y, 1, -k, () => {
    d('M265 -7L788 -96L797 -58L267 15Z', metal(277, 386), ink, 1.4);
    mark('M282 -3L762 -79', 3.1, '#ffefbb');
    let cup = 'M-3 -4Q-1 103 111 124Q261 138 297 -4Z';
    d(cup, h(0, 296, '#2a2935', '#869099', '#c2beb0', '#685142', '#524341', '#211f2e'), ink, 2);
    clip(cup, () => {
      d('M-6 19Q114 126 301 9L271 92L233 89L230 106L207 98Q97 159 -4 53Z', '#17253c75');
      d('M24 -6L83 19Q59 51 95 101Q46 71 24 -6M82 48L109 94L109 73Z', '#fff1c499');
    });
    oval(147, -3, 151, 38, v(-40, 37, '#413541', '#b6a797', '#684634'), ink, 1.5);
    mask(147, -3, 147, 35, () => {
      let fill = 1 - ease(0.75, 1.8, t);
      oval(125 * fill, 8, 183 * fill + 28, 33, lg(0, 0, 245, 52, '#fca727', '#874015', '#fad25a'));
      arc(132, 7, 137, 28, 3.57, 5.05, '#ffe49c', 4);
    });
    arc(147, -3, 152, 39, 0, TAU, '#d2ba99', 7);
    arc(147, -3, 151, 39, 1.2, 4.61, '#fff3cc', 2.4);
    oval(259, 60, 6, 6, '#94867b', ink, 1.24);
  });
  let hit = jet(t, spout, floor, brothColor);
  for (let j = 0; j < 14; j++) {
    let u = 1.76 + j * 0.018,
      a = t - u,
      [X, Y, V] = spout(u);
    if (a < 0 || Y + 202 * a + 1810 * a * a > floor) continue;
    at(X + V * a + 9 * S(j), Y + 202 * a + 1810 * a * a, 1, 0.17, () => {
      oval(0, 0, 5, 9, '#eca019', '#ffda6e', 1);
      l(-2, -6, -3, 1, w, 1.4);
    });
  }
  mask(480, 319, 403 * level, 130 * level, () => {
    for (let j = 0; j < 9; j++) {
      let u = 0.35 + j * 0.189,
        a = t - u,
        [X, Y, V] = spout(u - 0.295);
      if (a < 0 || a > 1.3) continue;
      rings(a, X + V * 0.297, floor, 1.25);
    }
    if (hit) {
      let [X, b] = hit;
      oval(X, floor, 103, 41, rg(X, floor, 94, '#ebb12393', '#bc641827', '#d7861533'));
      oval(X, floor, b * 1.34, b * 0.47, '#fff296');
      for (let i = 0; i < 45; i++) {
        let ph = i * 2.41,
          age = frac(i * 0.47 + t * 2.7),
          a = (age * 89 + b) * C(ph),
          dy = S(ph) * (21 + age * 35);
        oval(X + a, floor + dy, 5 + 4 * S(i * 5), 4 + 3 * C(i * 7), '#ffef976a', '#ffebac', 0.99);
      }
      bubbles(t, X, floor, 107, 33, 66, 0.68);
    }
  });
  if (hit)
    for (let j = 0; j < 4; j++) splash(hit[0], floor, (t * 0.98 + j * 0.139) % 0.51, 9, 0.93, '#ffdb6b');
  steam(t, 446, 347, 255, 410, 0.29, 33);
}
function basketPose(u) {
  return [
    key(u, 0, 418, 0.21, 402, 0.68, 489, 0.85, 471, 1.1, 514, 1.33, 458, 1.61, 507, 1.81, 477, 2.15, 632),
    key(
      u,
      0,
      484,
      0.14,
      490,
      0.41,
      318,
      0.63,
      159,
      0.82,
      289,
      1.04,
      143,
      1.24,
      268,
      1.46,
      173,
      1.69,
      255,
      1.94,
      151,
      2.2,
      27,
    ),
    key(
      u,
      0,
      0.07,
      0.37,
      -0.08,
      0.66,
      -0.145,
      0.88,
      0.041,
      1.16,
      -0.12,
      1.38,
      0.072,
      1.63,
      -0.06,
      1.87,
      0.09,
      2.3,
      -0.26,
    ),
  ];
}
function runoff(t) {
  seed = 13;
  for (let i = 0; i < 49; i++) {
    let j = r(-252, 245),
      z = r(4.8, 15.1),
      wob = r(10);
    function leak(u) {
      let [x, y, a] = basketPose(u),
        [mx, my] = basketPose(u - 0.03),
        b = 124 - j * j * 0.00142;
      let B =
        ease(0.195, 0.36, u) *
        (0.87 * ease(1.08, 0.37, u) +
          0.51 * gauss(10 * (u - 0.811)) +
          0.41 * gauss(13 * (u - 1.252)) +
          0.26 * gauss(16 * (u - 1.714)));
      return [
        x + j * C(a) - b * S(a),
        y + b * C(a) + j * S(a),
        j * 0.81 + 13 * (x - mx),
        M(50, 224 + 7 * (y - my)),
        z * B * M(0, 0.62 + 0.65 * C(wob + u * 28)),
      ];
    }
    let hit = jet(t, leak, 502 + 25 * C(i), waterColor, 4200);
    if (hit) {
      let y = 502 + 25 * C(i);
      arc(hit[0], y, 21 + 13 * C(t * 17 + i), 6, 0.18, 3.08, '#fffadf96', 2);
      for (let j = 0; j < 4; j++) {
        let f = frac(t * 4.6 + 0.291 * j + i);
        let x = hit[0] + (j - 2) * 17 * f;
        drop(x, y - 143 * f * (1 - f), 0.25 + 0.42 * S(PI * f));
      }
    }
  }
  seed = 539;
  for (let i = 0; i < 360; i++) {
    let u = pick([0.33, 0.39, 0.49, 0.72, 0.78, 1.16, 1.62]) + r(-0.022, 0.233),
      j = r(-269, 266),
      v = r(-490, 301),
      s = r(0.18, 1.18),
      a = t - u,
      [x, y, k] = basketPose(u);
    if (a < 0 || a > 0.62) continue;
    let yy = y + 88 + j * S(k) + v * a + 1876 * a * a;
    if (yy > 508) continue;
    at(
      x + j + j * 1.29 * a,
      yy,
      s,
      Math.atan2(-j * 1.29, v + 3752 * a),
      () => drop(0, 0, 1),
      s * (1 + 0.002 * A(v + 3752 * a)),
    );
  }
}
function fingers(t) {
  return [
    key(t, 0, 529, 0.24, 474, 0.4, 471, 0.97, 541, 1.43, 469, 1.88, 491, 2.19, 437, 2.51, 409),
    key(t, 0, 344, 0.19, 386, 0.32, 368, 0.85, 198, 1.22, 169, 1.69, 64, 1.92, 82, 2.22, 67, 2.55, 8),
    key(t, 0, 0.12, 0.35, 0.23, 0.85, 0.044, 1.37, -0.035, 1.88, 0.08, 2.5, -0.02),
  ];
}
// Verlet integration with an inextensible link chain, gravity and viscous drag in soup.
// Store each 1/120-second state so a frame sampled out of order gives the same pose.
function simulateLift() {
  const nodes = 36,
    step = 120,
    all = [];
  seed = 768;
  for (let j = 0; j < 19; j++) {
    let offset = (j - 9) * 6.1 + 4 * S(3.79 * j),
      phase = r(TAU),
      len = r(291, 477) * (j % 5 === 0 ? 0.62 : 1),
      L = len / nodes,
      water = 419 + r(-14, 23),
      radius = r(6.2, 10.4);
    let chain = Array.from({ length: nodes + 1 }, (_, k) => {
      let x = 523 + offset + k * 1.4 + 13 * S(phase + k * 0.32),
        y = m(341 + L * k, water) + 6 * C(phase + k * 0.44);
      return [x, y, x, y];
    });
    let frames = [];
    for (let frame = -39; frame <= 302; frame++) {
      let time = frame / step,
        [x, y, angle] = fingers(time);
      chain[0][0] = x + offset;
      chain[0][1] = y + offset * angle - 8 + S(j * 7.2) * 6;
      for (let a = 1; a <= nodes; a++) {
        let p = chain[a],
          inSoup = ease(water - 18, water + 3, p[1]),
          vx = (p[0] - p[2]) * (0.993 - 0.12 * inSoup),
          vy = (p[1] - p[3]) * (0.998 - 0.19 * inSoup);
        p[2] = p[0];
        p[3] = p[1];
        p[0] += vx + 0.021 * inSoup * C(phase + time * 4);
        p[1] += vy + 0.237 - 0.216 * inSoup;
        if (p[1] > water + 2) p[1] = water + 2;
      }
      for (let n = 0; n < 19; n++)
        for (let i = 0; i < nodes; i++) {
          let p = chain[i],
            q = chain[i + 1],
            x = q[0] - p[0],
            y = q[1] - p[1],
            s = 1 - L / Q(0.00001 + x * x + y * y);
          if (s < 0) s *= 0.47;
          s *= i ? 0.5 : 1;
          if (i) {
            p[0] += x * s;
            p[1] += y * s;
          }
          q[0] -= x * s;
          q[1] -= y * s;
        }
      if (frame >= 0)
        frames.push(chain.map(([x, y], i) => [x + S(i * 0.52 + time * 5 + phase) * m(4, i * 0.39), y]));
    }
    all.push({ frames, radius, offset, water });
  }
  return all;
}
function lift(t) {
  layer('bg', backdrop);
  let [x, y, angle] = fingers(t),
    gap = 6 + ease(0.19, 0.04, t) * 13;
  at(484, 401, 1.44, 0, () => meal(t));
  at(x, y, 1, angle, () => {
    for (let j of [-1, 1]) {
      let p = [112, j * gap, 112, 6 + j * gap, -651, 13 + j * 19, -651, -5 + j * 19];
      poly(p, v(-10, 24, '#8d4227', '#edb567', '#804122'), ink, 1.16);
      l(107, 2 + j * gap, -641, 2 + j * 19, '#f9cf8d', 1.32);
    }
  });
  const sim = (bank.noodles ??= simulateLift());
  for (let [i, { frames, radius: b, offset, water }] of sim.entries()) {
    let p = [],
      n = t * 120,
      j = F(n),
      x1 = x + offset,
      y1 = y + offset * angle + S(i * 7.2) * 6;
    p.push(x1 - 6, y1 + 8, x1 - 7, y1 - 6, x1 - 5, y1 - 10, x1 - 1, y1 - 11);
    for (let k = 0; k < frames[j].length; k++) {
      let [a, h] = frames[j][k],
        [c, d] = frames[j + 1][k];
      p.push(mix(a, c, n - j), mix(h, d, n - j));
      if (h >= water - 1 && k > 3) break;
    }
    strand(p, b);
    for (let n = 0; n < 5; n++) {
      let a = F(frac(n * 0.2 + 0.13 * t + i * 0.4) * (p.length / 2 - 7)) * 2;
      if (a >= 2) inkline(p.slice(a, a + 11 + 1), '#fff7cc', 1.34);
    }
    if (p.at(-1) > water - 6) {
      let u = p.at(-2);
      arc(u, water + 1, b * 1.61, 4, 0.24, 2.6, '#ffe5a3', 1.34);
      oval(u, water + 2, b * 1.31, 3, '#fcab367f');
    }
    for (let z = 0; z < 4; z++) {
      let u = 0.29 + 0.62 * z + 0.29 * S(i * 8.4),
        f = t - u;
      if (f < 0 || f > 0.47) continue;
      let prev = frames[I(120 * u)][18],
        Y = prev[1] + 2100 * f * f;
      if (Y < water)
        at(prev[0] + f * 96 * C(i), Y, 0.74, 0, () => {
          oval(0, 0, 4, 8, '#fbbc4c', ink, 0.71);
          oval(-1, -2, 1, 2, w);
        });
    }
  }
  steam(t, 452, 457, 240, 497, 0.32, -43);
}
// Piecewise projectile flight. The board takes the vertical impulse and
// friction bleeds off lateral speed over the next two smaller contacts.
function toss(t, originX, originY, ground, speed, side) {
  let x = originX,
    y = originY,
    duration = 0,
    v = speed,
    k = side;
  for (let i = 0; i < 3; i++) {
    let hit = (v + Q(v * v + 2 * 2730 * (ground - y))) / 2730,
      dt = m(hit, t);
    x += k * dt;
    y += dt * (1365 * dt - v);
    duration += dt;
    if (t <= hit) return [x, y, duration];
    t -= hit;
    v = 0.32 * (2730 * hit - v);
    k *= 0.43;
    y = ground;
  }
  return [x + (k * (1 - E(-18 * t))) / 18, y, duration];
}
function eddies(t, u) {
  for (let j = 0; j < 4; j++) {
    let a = t * 0.91 + j * 1.57 + 0.15 * S(3 * t + j),
      q = 171 + j * 42;
    let dx = q * C(a) - 198 * C(u),
      dy = q * S(a) - 188 * S(u),
      len = M(1, Math.hypot(dx, dy)),
      force = M(0, 176 - len) / len;
    let x = 480 + q * C(a) + dx * force,
      y = 271 + (q * S(a) + dy * force) * 0.57;
    let bob = 4.54 * S(7.13 * t + j) + 3 * C(u * 2 - j);
    at(
      x,
      y + bob,
      1,
      0,
      () => {
        mushroom(0, 0, 1.14 + 0.19 * S(j), a * 0.49 + 0.12 * S(u) + (0.4 * force) / (force + 1));
        arc(0, 2, 79 + 12 * S(j), 49 + 6 * S(j), 0.18, 2.97, '#ffce5a', 3);
        arc(0, 2, 83 + 12 * S(j), 51 + 6 * S(j), 1.11, 2.41, '#fff2ca', 1.45);
      },
      1 + 0.064 * S(7 * t + j),
    );
  }
}
function swirls(t) {
  for (let j = 0; j < 13; j++) {
    let pts = [],
      omega = 0.35 + 0.2 * S(j * 3),
      u = t * omega + j * 2.414,
      cx = 484 + 218 * C(u),
      cy = 255 + 122 * S(u),
      dir = 0.2 * S(j) + j * 0.56;
    for (let k = 0; k <= 119; k++) {
      let f = k / 119,
        a = (f - 0.5) * 1240,
        b = 29 * S(f * 22 + u) + 35 * S(f * 9 + 3 * u) + 16 * S(47 * f + j * 4 + t * 2) + 9 * C(t * 5 + j);
      let X = cx + a * C(dir) - b * S(dir),
        Y = cy + a * S(dir) * 0.59 + b * C(dir);
      let y = Y + 12 * S(0.026 * X + t * 4.4 + Y * 0.005),
        x = X + 19 * S(0.014 * Y + 3 * t);
      pts.push(x, y);
    }
    strand(pts, 13 + 2.3 * S(j * 2));
    for (let k = 0; k < 11; k++) {
      let x = (k * 21 + F(t * 11) + j * 9) % 220;
      inkline(pts.slice((x * 2) % 220, ((x * 2) % 220) + 18), '#fff4be', 1.94);
    }
  }
}
