// Continuous exposure sheets. Unevenly spaced keys define anticipation, contact, recoil
// and settling. Shape-preserving Hermite tangents carry momentum through passing poses.
function key(t, ...p) {
  if (t <= p[0]) return p[1];
  const slope = (i) => (p[i + 3] - p[i + 1]) / (p[i + 2] - p[i]);
  function tangent(i) {
    if (i <= 0 || i >= p.length - 2) return 0;
    let a = slope(i - 2),
      b = slope(i);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  }
  for (let i = 0; i < p.length - 2; i += 2)
    if (t <= p[i + 2]) {
      let h = p[i + 2] - p[i],
        q = (t - p[i]) / h;
      return mix(p[i + 1], p[i + 3], sm(q)) + h * q * (1 - q) * ((1 - q) * tangent(i) - q * tangent(i + 2));
    }
  return p.at(-1);
}
function blink(t, ...beats) {
  return M(...beats.map((a) => pulse(a - 0.071, a - 0.003, a + 0.047, a + 0.165, t)));
}
function trail(curve, t, delay = 0.11) {
  return curve(t - delay) - curve(t) + 0.38 * (curve(t - delay) - curve(t - 2 * delay));
}
function mark(p, w = 1.24, c = faceInk) {
  d(p, null, c, w);
}
const faceInk = '#49332d',
  hairInk = '#28212a',
  jacket = '#36435a',
  peach = '#fad2ac',
  burnt = '#d18b6c',
  plum = '#422f30',
  honey = '#ffe5b8';
function blush(x, y, b, heat) {
  at(x, y, b, -0.11, () => {
    alpha(0.33 + heat * 0.49, () => {
      glow(-1, 0, 46, '#f57965', 0.51, 0.59);
      for (let i = 0; i < 7; i++) {
        let x = i * 5 - 15;
        mark('M' + pt(x, -6 + 0.014 * x * x) + 'l-6 10', 0.92, '#c65e50');
      }
    });
  });
}
function lid(x, y, scale, angle, shut, smile, dx, dy, side = 1, age = 0) {
  at(
    x,
    y,
    scale * side,
    angle,
    () => {
      const a = 1 - cl(shut),
        lineY = mix(6, -5, smile),
        top = mix(lineY, age ? -10 : -14, a),
        low = mix(lineY, 12, a),
        edge = mix(2 + smile * 3, 3, a);
      const upper = 'M-20 ' + edge + 'C-17 ' + top * 1.55 + ' 10 ' + top * 1.6 + ' 19 ' + edge;
      const shape = upper + 'Q3 ' + (low * 2 - edge) + ' -20 ' + edge + 'Z';
      if (a > 0.07) {
        d(shape, '#fffae8');
        clip(shape, () => {
          let u = side * dx + 1.45,
            y = dy;
          oval(u, y, age ? 6.6 : 8.9, age ? 8 : 12.4, '#302628', '#231f25', 0.94);
          if (!age) arc(u, y, 6.85, 9.9, 0.68, 2.49, '#85583d', 1.65);
          oval(u, y - 0.8, 5.6, 8, '#1d1d22');
          oval(u - 2.8 * side, y - 5.8, age ? 1.4 : 2.25, age ? 1.45 : 2.65, '#fffde5');
          if (!age) oval(u + 3.4 * side, y + 4.7, 0.72, 0.75, '#ffda94');
          d(upper + 'l-5 -30h-40Z', '#2c1c2142');
        });
        alpha(a, () => mark('M-14 ' + 0.74 * low + 'Q-7 ' + 1.17 * low + ' -1 ' + low, 0.76));
      }
      d(
        upper + 'C8 ' + (top * 1.58 + 2) + ' -14 ' + (top * 1.55 + 3.4) + ' -20 ' + (edge + 1.4),
        '#302326',
        '#34272a',
        0.74,
      );
      if (!age) {
        d('M-15 ' + (edge - 3 * a) + 'q-5 0 -8 -4q1 6 7 6', '#2a1c20');
        alpha(a, () => mark('M-17 -10Q-10 -19 2 -18', 0.79));
      } else {
        mark('M-21 4l-10 3M-22 0l-8 -2M-16 12Q-8 17 2 16', 0.9, '#8c513d');
      }
    },
    scale,
  );
}
function lips(x, y, smiling, open, purse = 0, size = 1) {
  at(x, y, size, -0.02, () => {
    let w = 19 + smiling * 19 - 11 * purse,
      up = 3 * (1 - smiling) - smiling * 9,
      mid = -1 + smiling * 4,
      depth = open * (20 + smiling * 19);
    let curve =
      'M' +
      pt(-w, up) +
      'C' +
      pt(-w * 0.68, mid - 5 * open) +
      pt(0.51 * w, mid - 7 * open) +
      pt(w, up - 1.22);
    let p = curve + 'C' + pt(w + 3 * open, mid + depth) + pt(-w * 0.82, mid + depth * 1.14) + pt(-w, up);
    if (open > 0.024) {
      d(p, '#73372f', faceInk, 1.49);
      clip(p, () => {
        oval(-1, mid + depth * 0.87, w * 0.84, depth * 0.51, '#d77860', '#9b4b39', 0.96);
        if (smiling > 0.12)
          d(
            'M' +
              pt(-w + 2, -17) +
              'v' +
              (up + 17) +
              'Q-1 ' +
              (mid + 6.7) +
              ' ' +
              (w - 3) +
              ' ' +
              (up + 2) +
              'V-26Z',
            '#fff7db',
          );
      });
    } else mark(curve, 1.6);
    if (!purse) mark('M-5 ' + (depth * 0.84 + 11) + 'q6 2 10 -1', 1, '#ae674f');
  });
}
function bob(t, u, hair, back) {
  let wind = hair,
    base = '#392e30',
    shadow = '#231f26';
  if (back) {
    d(
      'M-153 60C-178 -53 -143 -178 -51 -179C23 -208 151 -161 151 -38Q156 86 171 99Q144 133 96 128L98 97L78 116L78 85L-68 77L-79 119L-94 101L-118 133L-120 93L-153 117Z',
      shadow,
      hairInk,
      1.6,
    );
    for (let side of [1, -1])
      at(
        0,
        0,
        side,
        0,
        () => {
          let w = side * wind;
          for (let j = 0; j < 5; j++) {
            let x = 120 + j * 8,
              y = -69 + j * 13,
              b = 117 + j * 7 - 4 * j * j,
              k = w * (0.69 + 0.07 * j) + S(4 * t + side + j) * 2;
            d(
              'M' +
                pt(x - 19, y - 33) +
                'C' +
                pt(x + 49, y) +
                pt(x + k - 5, 59) +
                pt(x + k + 24, b - 22) +
                'Q' +
                pt(x + k + 10, b) +
                pt(x + k - 20, b - 16) +
                'Q' +
                pt(x + k - 13, b) +
                pt(x + k + 6, b + 6) +
                'Q' +
                pt(x + k - 34, b + 12) +
                pt(x - 58, b - 44) +
                'L75 -62',
              j > 2 ? base : shadow,
              hairInk,
              1.15,
            );
          }
          mark('M141 -42Q170 18 ' + pt(162 + w, 59) + 'Q' + pt(168 + w, 76) + pt(175 + w, 80), 1, hairInk);
        },
        1,
      );
    return;
  }
  at(12 * u, 0, 1, 0, () => {
    d(
      'M-134 53C-171 -9 -166 -118 -118 -144Q-94 -176 -45 -176Q51 -203 115 -128C148 -104 157 -25 137 10Q138 -39 98 -63Q113 -46 104 -15Q93 -58 44 -88Q71 -61 53 -26Q50 -54 30 -63Q14 -34 -24 -26Q-10 -41 -7 -58Q-44 -24 -77 -26Q-83 -16 -99 5L-100 51L-122 15Z',
      base,
      hairInk,
      1.51,
    );
    d('M-140 -42Q-139 -149 -39 -167Q-99 -155 -110 -103L-103 -109Q-131 -83 -140 -42', '#6b4d3a');
    d(
      'M-137 -74L-120 -99L-117 -90L-99 -111L-94 -103L-73 -124L-76 -109L-99 -89L-102 -94L-123 -66L-122 -76Z',
      '#92664b',
    );
    for (let [x, y, s, z] of [
      [-71, -117, 0.76, 0.31],
      [-12, -117, 0.75, 0.24],
      [20, -111, 0.71, 0.1],
      [82, -104, 0.7, -0.42],
    ]) {
      at(x, y, s, z - 0.0038 * wind + 0.017 * S(t * 2 + x), () => {
        d('M-8 2Q-4 78 -39 104Q14 87 16 28', base);
        mark('M-39 104Q1 86 12 53', 1.2, hairInk);
      });
    }
    for (let side of [-1, 1])
      at(
        0,
        0,
        side,
        0,
        () => {
          let x = side < 0 ? 103 : 124,
            y = 43 + side * u * 11;
          d(
            'M' +
              pt(x - 9, -69) +
              'Q' +
              pt(x - 12, 4) +
              pt(x + side * wind * 0.41 - 8, y + 22) +
              'Q' +
              pt(x + 12 + side * wind * 0.38, y + 4) +
              pt(x + 20, -11) +
              'L139 -56',
            base,
          );
          mark(
            'M' +
              pt(x - 4, -39) +
              'Q' +
              pt(x - 13, 12) +
              pt(x + side * wind * 0.41 - 8, y + 22) +
              'Q' +
              pt(x + 13, 29) +
              pt(x + 8, 12),
            1.08,
            hairInk,
          );
        },
        1,
      );
    d('M-134 -8Q-158 69 ' + pt(-119 + wind, 120) + 'Q' + pt(-131 + wind, 72) + ' -111 15', base);
    mark('M-134 -8Q-158 73 ' + pt(-119 + wind, 120), 1.03, hairInk);
  });
}
// Head rotation moves the nearer cheek, eye line, jaw and ears by different amounts.
function girlFace(
  t,
  {
    closed = 0,
    joy = 0,
    hat = false,
    turn = 0,
    lift = 0,
    wind = 0,
    look = 0,
    gaze = 0,
    tear = 0,
    lip = 0,
    brow = 0,
    purse = 0,
    chew = 0,
  } = {},
) {
  let u = turn,
    z = lift,
    c = 18 + u * 37,
    H = 139 - 12 * z + lip * (7 + joy * 5),
    cx = c + 3,
    sl = 12 * z,
    cheek = chew * 5;
  bob(t, u, wind, true);
  let shape =
    'M-127 9C-141 -92 -73 -136 12 -136Q125 -127 130 -16C133 3 ' +
    pt(131 + cheek, 27) +
    pt(126 + cheek, 51 - 5 * z) +
    'C' +
    pt(125 + cheek, 91) +
    pt(65 + u * 35, 131 - 8 * z) +
    pt(cx + 16, H - 2) +
    'Q' +
    pt(cx, H + 4) +
    pt(cx - 18, H - 1) +
    'C' +
    pt(-47 + u * 28, 126) +
    pt(-95 - cheek, 101) +
    pt(-109 - cheek, 67) +
    'L-124 52Z';
  d(shape, peach, faceInk, 1.52);
  clip(shape, () => {
    d(
      'M-159 61L-93 56Q-114 2 -73 -21L-71 -15L-7 -48L-18 -29L26 -55L50 -24L53 -53L110 -9L115 -40L143 23V-148H-150Z',
      '#dc9878',
    );
    d('M-118 7Q-106 93 -44 120L-19 145L-138 119Z', '#da9877');
    d('M112 -71Q155 34 89 111L150 58L142 -72Z', '#ffeac2');
  });
  at(-109 + 20 * u, 34 + 9 * z, 1, 0.04 - u * 0.26, () => {
    d('M12 6Q3 -29 -18 -20C-39 -8 -14 32 12 32', peach, faceInk, 1.46);
    mark('M-17 -7Q-6 -16 1 6Q-12 4 -4 13L3 15', 1.09, '#985843');
  });
  let dy = -sl + 4 * chew;
  blush(c - 75, 31 + dy - 4 * joy, 1, joy + 0.22);
  blush(c + 65, 29 + dy - 3 * joy, 0.67, joy);
  seed = 441;
  for (let i = 0; i < 13; i++) {
    let f = r(-59, 55);
    oval(c + f, dy + 18 + r(0, 9), r(0.48, 0.84), 0.74, '#ae6347');
  }
  for (let side of [-1, 1]) {
    let x = c + side * 56 - 5 * u,
      y = dy - 6 - side * (1 + u) * 2,
      w = 1.04 - side * (0.04 + 0.13 * u),
      n = side == -1 ? 1 : -1;
    lid(x, y, w, -0.075 * side, closed, joy, look * 7 + (side == 1 ? -1.5 : 0), gaze * 6, n);
    at(x, y - 32 - brow * 8 - joy * 4, w * n, -0.03 * side + side * brow * 0.094, () => {
      d('M-29 3Q-15 -12 17 -5Q28 -3 25 0C19 2 -8 -9 -29 3', '#3a2725');
    });
  }
  let nx = c + 7 + u * 15,
    ny = 39 - 16 * z;
  at(nx, ny, 1, 0.08, () => {
    if (u > 0.03) mark('M-3 -19Q-2 -9 4 -4Q6 0 2 2', 0.69 + u * 0.5, '#96543d');
    mark('M-3 1l-4 1', 1.14);
    mark('M3 1l2 -2', 0.88, '#b16a4b');
  });
  let mouthX = c + u * 7,
    mouthY = 79 - 15 * z - joy * 11 + chew * 3;
  lips(mouthX, mouthY, joy, lip, purse, 1.07);
  bob(t, u, wind, false);
  if (hat) at(12 * u, 4 - 5 * z, 1, -0.024 - 0.013 * u, cap);
  if (tear > 0.001)
    alpha(cl(tear * 5), () => {
      let x = c - 74 - 6 * tear,
        y = dy - 2 + 46 * tear ** 2;
      oval(x, y, 3.2, 4.7, '#ffeecf9c', '#965c4459', 0.67, 0.27);
      arc(x, y, 3.6, 4.5, 1.61, 4.11, '#fffbe1', 1.48);
      oval(x + 1, y - 1.8, 1.5, 1.5, w);
    });
  return [mouthX, mouthY];
}
function uniform(sway = 0) {
  d(
    'M-278 511L-258 259Q-254 214 -188 189L-77 145L64 143Q184 169 220 207Q257 251 275 507Z',
    jacket,
    hairInk,
    1.76,
  );
  d(
    'M-247 253L-209 303L-219 248Q-175 318 -167 429L-252 492ZM227 239L190 347L191 269L152 438L248 459Z',
    '#232c43',
  );
  d('M-257 248Q-240 202 -94 160L-177 192L-163 196L-210 210Z', '#657083');
  d('M-76 43Q-83 108 -82 179L18 253L67 174Q45 128 59 44Z', '#d58d6d', faceInk, 1.38);
  d('M-75 111Q-47 160 45 163L58 126L49 79Z', '#b76e58');
  d('M-101 122L18 225L62 141L111 199L16 339L-160 202Z', '#eee3c7', ink, 1.54);
  d('M-96 131L17 228L-33 219L-60 244M62 149L18 228L61 204L89 224', '#fff3d3', ink, 1.17);
  d(
    'M-147 174L-122 250L-159 265L11 385L-91 130ZM78 142L105 165L144 221L113 229L144 248L30 365Z',
    '#303c51',
    hairInk,
    1.34,
  );
  d('M-134 173L-113 206L-120 184L-88 201L-100 147ZM87 164L103 193L118 199L91 163Z', '#5a6171');
  at(14, 233, 1, sway, () => {
    d(
      'M-8 -1Q-59 -34 -62 -15L-44 11L-15 8L-57 101L-24 91L-39 123L7 85L37 113L48 86L15 14Q80 3 50 -28L16 -10Z',
      '#b13529',
      ink,
      1.5,
    );
    d('M-57 -21L-13 -2L-40 0ZM14 0L49 -20L26 6ZM-5 11L-40 94L-23 76L-1 26Z', '#ea5d38');
    d('M-14 -9Q7 -19 18 -9Q29 1 13 20L-6 17Z', '#d5452a', ink, 1.1);
  });
  oval(148, 296, 9, 10, '#ce904c', hairInk, 1.26);
  arc(148, 296, 7, 8, 3.38, 5.2, '#ffe29a', 1.8);
}
