// Food is built in local coordinates. The same geometry can play in the pan, the colander and on the table.
function steam(t, x, y, b, H = 290, a = 0.33, wind = 0) {
  seed = 354;
  screen(() => {
    for (let j = 0; j < 9; j++) {
      // Curling steam eddies. The thin lit edge cools and dissipates first.
      let P = frac(t * (0.33 + 0.07 * S(j)) + j * 0.394),
        o = x + S(231 * j + 1) * b * 0.82 + P * wind,
        ay = y - P * H * 0.93;
      let x0 = o + P * 32 * S(6 * P + j * 4.5),
        width = (13 + P * 54) * (1 + 0.36 * S(j * 8));
      alpha(a * 0.44 * S(PI * P), () => {
        at(
          x0,
          ay,
          (width / 44) * (j % 2 ? -1 : 1),
          0.2 * C(6 * P + j),
          () => {
            d(
              'M-8 67C-30 22 28 13 3 -22C25 -8 21 18 -4 34Q-13 44 -8 67Z',
              v(-24, 63, '#fffbe900', '#fffceabf', '#fff5db00'),
            );
            d('M-17 23C13 -13 -32 -27 -12 -58Q-13 -42 -5 -35Q19 -7 -17 23', '#ffffff32');
          },
          width / 31,
        );
      });
    }
    for (let j = 0; j < 10; j++) {
      let u = x + r(-b, b),
        z = r(0.46, 1.4),
        f = r(10),
        p = r(8, 28),
        s = r(2, 8),
        q = r(0.38, 0.72);
      let points = [],
        back = [];
      for (let k = 0; k <= 52; k++) {
        let l = k / 52,
          h = l * H,
          z1 = f + h * 0.022 - t * z * 2.5,
          x1 = u + l * wind + p * (l + 0.3) * S(z1) + S(z1 * 2.5) * s + l * 17 * S(f + t),
          y1 = y - h,
          wid = (1.2 + S(z1 * 0.9) * 0.6 + 0.28 * C(2 * z1)) * (2 + l * 24) * z;
        points.push(x1 - wid, y1);
        back.unshift(x1 + wid, y1);
      }
      alpha(a * q * (0.72 + 0.28 * S(f * 4 + t * 3)), () =>
        poly([...points, ...back], v(y, y - H, '#fffbec00', '#fff7e488', '#fffae459', '#f4ffff00')),
      );
      for (let k = 0; k < 3; k++) {
        let h = frac(f + k / 3 + t * 0.24 * z);
        glow(u + 18 * S(f + h * 7) + wind * h, y - H * h, 24 + h * 55, '#fffbea', a * 0.3 * S(h * PI), 1.4);
      }
    }
  });
}
function irregular(x, y, b, a, n, phase = 0, dis = 0.05) {
  let p = [];
  for (let i = 0; i < n; i++) {
    let u = (i * TAU) / n,
      z = 1 + (S(7 * u + phase) + 0.5 * S(19 * u + phase) + 0.46 * C(34 * u) + 0.47 * S(u * 4)) * dis;
    p.push(x + z * b * C(u), y + z * a * S(u));
  }
  return p;
}
function scallion(x, y, s = 1, z = 0, k = 0.73, pale = false) {
  at(
    x,
    y,
    s,
    z,
    () => {
      let leaf = pale
        ? ['#c6ae39', '#fff29a', '#ded15d', '#b2932c']
        : ['#224418', '#acbd25', '#618811', '#445009'];
      let loop =
        'M-15 1C-15 -19 14 -19 15 -2C18 16 -12 23 -15 1ZM-11 0C-10 14 11 12 11 0C11 -14 -10 -12 -11 0Z';
      d('M-15 0L-14 9C-10 24 14 22 15 7V-2Q13 11 0 11Q-13 10 -15 0', h(-15, 15, ...leaf), '#493512', 0.44);
      d('M-12 2C-10 -19 9 -13 12 -2L11 5Q3 -6 -11 6Z', leaf[0]);
      d(loop, lg(-9, -12, 13, 9, leaf[1], leaf[2], leaf[3]), '#5a5b12', 0.58);
      arc(0, -0.2, 13, 12, 3.7, 5.1, pale ? '#fffac8' : '#d4e352', 1.2);
      if (pale) {
        oval(0, 0, 11, 10, '#eedd72');
        for (let j = 3; j < 11; j += 3) oval(1, 1, j, j, null, '#b6a443', 0.5);
      }
    },
    s * k,
  );
}
function mushroom(x, y, b, z = 0) {
  at(
    x,
    y,
    b,
    z,
    () => {
      oval(0, 17, 69, 45, '#55260c6a');
      let p = 'M-64 7Q-66 -33 -25 -46Q11 -59 47 -35C80 -7 61 24 45 36C15 56 -56 50 -64 7Z';
      d(p, rg(-18, -24, 80, '#b4763f', '#864728', '#5b311f', '#45241a'), '#432111', 1.3);
      clip(p, () => {
        d('M-63 6Q-57 23 -47 27L-47 24Q-1 48 42 14L43 18Q59 2 56 -20L70 -8L71 43L-51 62Z', '#42191870');
        stone(200, 0, 0, 64, 48, ['#ffb86a42', '#26090741', '#f1943e56'], 2);
        for (let j = 0; j < 25; j++) {
          let u = r(-1, 1);
          arc(0, 3, r(49, 68), r(38, 52), PI + u, PI + u + 0.16, '#391e166c', r(0.6, 2));
        }
        d(
          'M-43 -26L-9 -12L-21 -46L-2 -17L24 -42L8 -13L48 -19L11 -5L35 13L4 1L1 28L-9 1L-40 15L-19 -4L-49 -3L-13 -9Z',
          v(-44, 26, '#e0b082', '#fff0b7', '#bb7640'),
          '#541f0b',
          1,
        );
        poly([-40, -25, -4, -7, -20, -44, -9, -11], '#a45a24');
        poly([0, -7, 35, 13, 4, 1, 0, 26], '#e1a56a');
        for (let j = 0; j < 23; j++) {
          let a = r(-3.3, -1.05),
            b = r(43, 63);
          oval(
            b * C(a),
            b * S(a) * 0.81,
            r(0.55, 3.2),
            r(0.35, 1.7),
            pick(['#fffbbf', '#ffc46c', '#ffcb7194']),
            null,
            0,
            a + PI / 2,
          );
        }
        d('M-59 -6Q-52 -31 -28 -36L-37 -29L-36 -26L-45 -24L-52 -12Z', '#ffeec58b');
      });
      arc(0, 2, 62, 45, 1.46, 2.38, '#f58d2e', 1.2);
    },
    b * 0.93,
  );
}
function pork(x, y, s, z = 0) {
  at(
    x,
    y,
    s,
    z,
    () => {
      let pts = irregular(0, 0, 100, 94, 145, 0.3, 0.022);
      at(2, 10, 1, 0, () => poly(pts, v(-70, 94, '#884017', '#6d220b', '#e79646', '#6d2908'), ink, 1.25));
      poly(pts, lg(-38, -94, 24, 79, '#9b300e', '#f9a554', '#872818', '#d66015'), '#75280a', 1.3);
      poly(
        irregular(0, 0, 91, 86, 145, 0.5, 0.018),
        lg(-72, -36, 70, 70, '#ffe6b1', '#ffd096', '#c06136', '#ef9f70'),
        '#d38845',
        1,
      );
      for (let j = 0; j < 9; j++) {
        let a = [];
        for (let i = 0; i < 136; i++) {
          let u = i * 0.088 + 1.26,
            b = 2.5 + u * 5.62 + j * 2.32 + S(u * 3) * 1.8;
          a.push(C(u) * b, S(u) * b * 0.98 + 6.4 * C(u * 2));
        }
        inkline(
          a,
          [
            '#bb5436',
            '#b54828',
            '#c2562f',
            '#e37752',
            '#ea9266',
            '#e78c6a',
            '#f4a879',
            '#ffce9c',
            '#ffe0ac',
          ][j],
          4.9 - j * 0.25,
        );
      }
      stone(380, 1, 0, 85, 83, ['#ffedbe5f', '#a5352437', '#ffdbb44e', '#b34b322b'], 1.7);
      for (let i = 0; i < 215; i++) {
        let u = r(TAU),
          b = r(92, 100);
        oval(
          b * C(u),
          b * S(u) * 0.943,
          r(0.4, 3),
          r(0.5, 2),
          pick(['#562313', '#f6a136', '#ffd96a', '#85320f']),
          null,
          0,
          u,
        );
      }
      d(
        'M-86 -22Q-62 -82 -20 -80L-42 -71L-36 -70L-61 -55Q-72 -49 -86 -22M31 73Q62 51 71 36Q63 60 31 73',
        '#fff5c69b',
      );
      for (let i = 0; i < 60; i++) {
        let u = r(3, 5.6),
          b = r(69, 97);
        oval(
          b * C(u),
          b * S(u) * 0.98,
          r(0.45, 4),
          r(0.4, 1.8),
          pick([w, '#ffe7a1', '#fff7ddb5']),
          null,
          0,
          u + 1.4,
        );
      }
    },
    s * 0.74,
  );
}
function egg(x, y, s, z = 0, t = 0, j = 1) {
  at(
    x,
    y,
    s,
    z,
    () => {
      let outline = irregular(0, 0, 115 * j, 91 * j, 188, 0.23, 0.044);
      at(0, 5, 1, 0, () => poly(outline, '#a34b0c', '#67340f', 1.5));
      poly(outline, lg(-93, -80, 66, 81, '#ffd88d', '#fff3be', '#ffe2a4', '#ffc868'), '#b66424', 1.65);
      poly(
        irregular(-2, -5, 106 * j, 83 * j, 179, 0.4, 0.043),
        rg(-15, -21, 118, '#fff8ce', '#fff2cb', '#ffeebe', '#ffda8a'),
      );
      seed = 332;
      for (let i = 0; i < 180; i++) {
        let u = r(TAU),
          b = r(0.69, 0.99);
        let x = 114 * C(u) * b * j,
          y = 91 * S(u) * b * j,
          q = r(0.4, 4.8);
        oval(x, y, q, q * 0.65, pick(['#de7d2446', '#ffd5859a', '#fffdccbf', '#b74e1631']));
        if (i % 5 == 0) arc(x, y, q, q * 0.65, 3.15, 5.56, w, 0.9);
      }
      oval(-1, 4, 71, 56, '#d8852344');
      d('M-74 -7C-61 52 2 49 59 17L46 30Q56 26 69 16Q29 64 -47 42L-60 43Q-64 34 -74 -7', '#f4bb586e');
      at(
        0,
        -7,
        1 + 0.015 * S(t * 9),
        0,
        () => {
          oval(0, 0, 63, 53, rg(-16, -19, 77, '#ffc423', '#ffa40a', '#fc8400', '#ed5e04'), '#ee9323', 1.4);
          d(
            'M-62 -3Q-57 -39 -27 -46C10 -63 53 -39 61 -10Q52 -19 49 -13Q34 -7 30 0L23 -3Q-10 15 -19 7L-31 16L-42 9L-48 16L-57 8Z',
            '#ffc527',
          );
          arc(0, 1, 63, 54, 0.16, 2, '#ffca43', 3);
          d('M-57 3Q-55 -44 0 -51Q-45 -36 -46 -13L-53 -9Z', '#ffdf45');
          d('M-42 -25Q-30 -44 -13 -40L-19 -35L-35 -26ZM36 -30Q47 -26 51 -9L42 -14L37 -26Z', '#fff6af');
          oval(-44, -16, 4, 2.5, w, null, 0, -1);
          oval(-33, -28, 7, 2.5, '#ffffe2', null, 0, -0.6);
          oval(-13, -43, 2, 1, w);
          d('M-44 24Q-28 39 -19 37L-16 42L-32 39Z M38 25L49 17L43 26L35 28Z', '#ffcf33');
        },
        1 - 0.017 * S(t * 9),
      );
    },
    s * 0.77,
  );
}
function seaweed(x, y, z, s) {
  at(x, y, s, z, () => {
    let shape = 'M-44 17L-45 -111L47 -110L46 16Z';
    d(shape, lg(-44, -92, 54, 9, '#60652b', '#152c1b', '#364626', '#121d16'), ink, 0.95);
    clip(shape, () => {
      for (let i = 0; i < 1400; i++) {
        let x = r(-47, 45),
          y = r(-110, 15);
        l(
          x,
          y,
          x + r(-3, 3),
          y + r(3),
          pick(['#94932068', '#d7c95b63', '#151b0cb0', '#141d1766']),
          r(0.4, 2),
        );
      }
    });
    line([-44, 6, -44, -111, 44, -110], '#deac3a', 0.95);
  });
}
// Wavy strands with independent hand-painted shadow, core, reflected strip and specular passes.
function noodlebed(x, y, b, a, n = 64, sz = 1) {
  for (let i = 0; i < n; i++) {
    let p = [],
      u = r(x - b * 1.1, x + b),
      j = r(y - a, y + a),
      z = r(-3, 3),
      p1 = r(9),
      p2 = r(9),
      w = r(9, 14) * sz;
    for (let k = 0; k < 90; k++) {
      let t = k * 3 * sz,
        d = 18 * S(k * 0.13 + p1) + 6 * S(k * 0.21 + p2);
      p.push(u + t * C(z) + d * S(z), j + t * S(z) * 0.8 - d * C(z));
    }
    line(p, '#7d360b', w + 1.3);
    line(p, i < 13 ? '#bb6012' : '#ce7823', w);
    line(
      p.map((x, j) => x - (j % 2 ? 1.68 : 0.5) * sz),
      pick(['#efae40', '#ffc550', '#f2a637', '#ffd36b']),
      w * 0.67,
    );
    for (let j = 0; j < 5; j++) {
      let k = F(r(80)) * 2;
      inkline(
        p.slice(k, k + F(r(3, 14)) * 2).map((x, j) => x - (j % 2 ? 3 : 1.3) * sz),
        pick(['#ffffc8', '#ffe496', '#ffe599']),
        r(0.4, 1.5) * sz,
      );
    }
  }
}
function oil(x, y, b, a, n, t) {
  seed = 396;
  for (let i = 0; i < n; i++) {
    let u = r(TAU),
      q = Q(r()),
      e = b * C(u) * q + x + S(t * 3 + u * 4) * 2,
      j = a * S(u) * q + y,
      s = r(1, 5);
    oval(e, j, s, s * 0.52, '#c35b0867', '#ffd55c8c', 0.65);
    arc(e, j, s, s * 0.52, 3.32, 5.12, pick(['#fff8c0', '#ffd696', '#ffe97984']), 0.76);
  }
}
function table() {
  seed = 789;
  rect(0, 0, 960, 540, v(0, 540, '#371e19', '#b45120', '#d98539', '#753017'));
  for (let i = 0; i < 3700; i++) {
    let x = r(-125, 960),
      y = r(0, 540);
    l(
      x,
      y,
      x + r(1, 230),
      y + r(-1, 1),
      pick(['#ffba5f23', '#3d1b181c', '#fab0504a', '#e6932e37']),
      r(0.2, 1.2),
    );
  }
  for (let i = 0; i < 7; i++) l(0, 56 + i * 82, 960, 56 + i * 82, '#461f2073', 1.3);
  for (let i = 0; i < 450; i++) {
    let x = 126 + P(r(-1, 1), 3) * 121,
      y = r(150, 540);
    rect(x, y, r(2, 65), r(0.4, 3), '#ffe38243');
  }
  glow(126, 204, 155, '#ffb23a', 0.44, 2);
}
function backdrop() {
  layer('cedar', table);
  rect(0, 0, 960, 271, h(0, 960, '#2b343d', '#5e3c29', '#263639', '#142730'));
  for (let j = 0; j < 21; j++) {
    let x = r(960),
      y = r(205);
    glow(x, y, 53, '#ff9a2e', r(0.02, 0.24));
    oval(x, y, r(5, 24), r(8, 23), pick(['#f3a03e29', '#ffad3b4a', '#ffd57627']));
  }
  soft(3.3, () => {
    for (let [x, y, k] of [
      [32, 249, 1.3],
      [116, 260, 0.76],
      [896, 253, 1.26],
    ]) {
      at(x, y, k, 0, () => {
        rect(
          -38,
          -127,
          76,
          126,
          h(-39, 38, '#2c2928', '#cd8751', '#793524', '#312023', '#151b22'),
          13,
          ink,
          1.7,
        );
        rect(-18, -162, 36, 48, '#522c1f', 4);
        rect(-24, -176, 48, 22, '#93351f', 6, ink, 1.4);
        rect(-37, -96, 74, 66, '#cea06a', 3, ink, 1);
        oval(2, -62, 19, 21, '#942e22');
      });
    }
    for (let j = 0; j < 4; j++) {
      let y = 230 - j * 44;
      d(
        'M644 ' + y + 'q66 22 151 0l-24 39q-41 15 -101 0Z',
        h(649, 799, '#584548', '#ba916d', '#76605c', '#34323a'),
        ink,
        1.6,
      );
      arc(721, y + 8, 73, 11, 0, PI, '#28354a', 4.5);
    }
    sill(0, 250, 960);
  });
  rect(0, 0, 960, 272, '#0d18314a');
  glow(110, 110, 190, '#e99240', 0.38);
}
let carrying = false;
function vessel() {
  if (!carrying) {
    oval(26, 204, 336, 67, '#3c0e1759');
    oval(5, 211, 235, 49, '#3e161685');
    oval(2, 225, 172, 33, '#30142183');
  }
  d(
    'M-154 173L-148 221C-128 268 128 268 148 221L154 173Z',
    h(-154, 154, '#855132', '#ffdb9a', '#ae735b', '#83443a', '#392934'),
    ink,
    1,
  );
  arc(0, 213, 150, 32, 0, PI, '#252d58', 4);
  let side =
    'M-375 -11C-355 95 -264 179 -151 213C-82 234 72 235 151 213C262 184 351 88 375 -11Q0 116 -375 -11Z';
  d(
    side,
    h(-375, 375, '#ad6550', '#ffce87', '#fff7cb', '#e0bba2', '#a6827e', '#665461', '#3c2e40'),
    ink,
    1,
  );
  clip(side, () => {
    for (let [x, y, s] of [
      [-250, 114, 0.63],
      [-127, 154, 0.86],
      [36, 186, 1],
      [198, 140, 0.83],
      [298, 87, 0.54],
    ]) {
      at(x, y, s, -x * 0.0016, () => {
        for (let j = 0; j < 3; j++) {
          let u = j * 2 + 0.23;
          at(5, 0, 1, u, () => d('M8 10Q14 -16 52 -13Q45 13 8 10M19 8L46 -9Q30 5 19 8', '#284889'));
        }
        for (let j = 0; j < 5; j++)
          at(0, 0, 1, (j * TAU) / 5, () => {
            d(
              'M-4 4Q-42 -28 -10 -39Q18 -52 23 -30Q25 -16 -4 4',
              rg(0, 0, 40, '#fff8d5', '#5e87c2', '#184692', '#203577'),
            );
            d('M0 0L-8 -36L4 -12Z', '#f5ecc47f');
          });
        oval(0, 0, 5, 4, '#eac878');
      });
    }
    d('M-412 35Q-230 209 9 185T415 36V310H-400Z', '#58273a4a');
  });
  oval(0, -13, 376, 142, h(-376, 376, '#ffd689', '#fff3de', '#f5d8b0', '#f7e2c5', '#ad8b7d'), ink, 1.35);
  arc(0, -11, 375, 144, 0, PI, '#214178', 4);
  arc(0, -6, 373, 144, 0.14, PI - 0.14, '#14285b', 1.2);
  oval(0, -13, 362, 133, v(-143, 74, '#213867', '#234a8d', '#192446'));
  oval(0, -11, 357, 130, lg(-241, -145, 163, 147, '#805055', '#bd8b6e', '#fff0c2', '#e8a870'));
  arc(0, -14, 369, 138, 3.42, 5.27, '#fffde5', 3);
}
function soup(t, level = 1) {
  let b = 331 * level,
    a = 108 * level;
  oval(0, 4, b, a, rg(0, -43, 296, '#ffb523', '#ca5c0b', '#98400b', '#713309'), '#ffc45f', 1.6);
  mask(0, 4, b, a, () => {
    oil(0, 7, b, a, 414, t);
    for (let i = 0; i < 10; i++) {
      let u = i * 2.42 + t * 0.24;
      arc(0, 4, b - 4 - i * 3, a - i * 2, u, u + 0.17, '#ffefa8bb', r(1, 3));
    }
  });
}
function feastBase(t) {
  vessel();
  soup(t);
  mask(0, 4, 329, 106, () => {
    seed = 568;
    noodlebed(0, -8, 248, 94, 96, 0.9);
  });
  oval(26, -18, 264, 64, '#7332073b');
  seaweed(157, -53, 0.31, 1.06);
  seaweed(224, -33, 0.48, 0.95);
  mushroom(12, -61, 1.16, 0.17);
  mushroom(-64, -44, 1.12, -0.2);
}
function toppings(t, p = 1, e = 1, on = 1) {
  for (let i = 0; i < 2; i++) {
    let q = cl(p * 2 - i),
      x = -190 + i * 44,
      y = -24 + i * 43;
    if (!q) continue;
    oval(x, y + 9, 114, 62, '#6e270c6e');
    let age = M(0, t - 0.49 * (i + 1)),
      k = on === 0 ? E(-age * 10) * S(32 * age) : 0;
    at(
      x - 41 * (1 - q),
      y - 345 * (1 - q * q) + 11 * k,
      1 + k * 0.08,
      (1 - q) * 0.78 - i * 0.36 + 0.09 * k,
      () => pork(0, 0, 1.05 + i * 0.02),
      1 - 0.14 * k,
    );
  }
  if (e > 0) {
    oval(167, 9, 120, 67, '#7a27064a');
    let age = M(0, t - 1.77),
      k = on === 0 ? E(-age * 11) * S(39 * age) : 0;
    at(
      167 + 22 * (1 - e),
      -6 - 329 * (1 - e * e) + 11 * k,
      1 + k * 0.09,
      -0.08 + (e - 1) * 0.48,
      () => egg(0, 0, 1.11, 0, t),
      1 - 0.13 * k,
    );
  }
  seed = 2;
  for (let i = 0; i < 46; i++) {
    let z = r(TAU),
      a = Q(r()),
      x = -13 + 68 * a * C(z),
      y = 20 + a * 29 * S(z) - i * 0.58,
      b = r(0.54, 1.14),
      f = r(-0.5, 0.5),
      c = r(0.4, 0.79),
      q = cl((on - i / 76) * 2.65);
    if (q) {
      let bnc = q > 0.85 ? -13 * S(((q - 0.85) / 0.15) * PI) : -410 * (1 - (q * q) / 0.7225);
      scallion(x - 50 * (1 - q), y + bnc, b, f + 6 * (1 - q), c, i % 6 == 3);
    }
  }
}
function meal(t, p = 1, e = 1, o = 1) {
  layer(
    carrying ? 'held' : 'platter',
    () => at(480, 253, 1, 0, () => feastBase(0)),
    960,
    540,
    M(D, 2),
    -480,
    -253,
  );
  toppings(t, p, e, o);
  for (let j = 0; j < 14; j++) {
    let f = j * 2.41,
      a = S(t * 3 + f);
    if (a > 0.5) flare(298 * C(f), 97 * S(f), 7 + 5 * C(f * 9), a - 0.53);
  }
}
function beauty(t) {
  layer('background', backdrop);
  let z = 1.22 - 0.104 * t;
  at(480, 253 + 6 * t, z, 0, () => {
    meal(t);
    steam(t, 0, -11, 222, 297, 0.39, 28);
    flare(204, -50, 14, gauss((t - 1.1) * 6));
    glow(-256, -70, 191, '#ffbf57', 0.14);
  });
}
