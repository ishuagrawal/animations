// Colour script. A "look" is everything the painter needs for one lighting state:
// sky + cloud + ridge uniforms (u*), water uniforms (w.*) and a 2D palette (p.*) for land and characters.
// Looks are plain numbers so any two can be mixed, and single fields can be staged (the drain).
import { lerp, clamp } from './core.js';

export const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
export const css = (c, a = 1) => `rgba(${Math.round(clamp(c[0]) * 255)},${Math.round(clamp(c[1]) * 255)},${Math.round(clamp(c[2]) * 255)},${a})`;
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mulc = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const H = hex;

// Default, empty world: a blue hour with nothing in it.
export const BARE = {
  u: {
    uZen: H('#0f1a33'), uMid: H('#20355f'), uHor: H('#465f90'), uMidEl: 0.17,
    uBandCol: H('#6c84b0'), uBandAmt: 0.5, uBandW: 0.07,
    uGlowCol: H('#5a78b0'), uGlowAmt: 0.0, uGlowW: 0.4,
    uSun: [-0.45, 0.5], uSunCol: H('#ffffff'), uSunAmt: 0, uSunSize: 0.013,
    uStars: 0, uMilky: 0, uAurora: 0, uAurEl: 0.15, uMeteors: 0,
    uCu: 0, uCuRimAmt: 0.2, uCuSeed: 0, uCuBig: 0, uCuFlat: 0.3, uCuLit: H('#7890c4'), uCuMid: H('#4c6aa6'), uCuSh: H('#2b4480'), uCuRim: H('#9ab4e6'),
    uDeck: 0, uDkLit: H('#6c84b0'), uDkSh: H('#2b3f70'), uCirrus: 0, uCiCol: H('#7890c4'),
    uMtFar: H('#293c64'), uMtNear: H('#162545'), uMtLit: H('#293c64'), uMtLitAmt: 0, uMtH: 1,
    uHaze: H('#566f9e'), uHazeAmt: 0.6, uLights: 0, uDrift: 0, uAzOff: 0, uCuA: 1,
  },
  w: {
    uDeep: H('#0a142b'), uDeepAmt: 0.6, uReflTint: [0.9, 0.93, 1.0], uRipple: 1, uGlit: 0, uGlitCol: H('#c8d8ff'), uGlitAz: -0.45,
    uMist: H('#7c92bb'), uMistAmt: 0.4, uDash: 0.5,
  },
  p: {
    amb: [0.30, 0.37, 0.58], rim: H('#8ea6d6'), rimAmt: 0.35, side: -1,
    ground: [H('#0b1326'), H('#131f3a'), H('#22335a')], grass: [H('#0e1830'), H('#1a2a4c'), H('#2f4470')], grassAmt: 0.25,
    rock: [H('#111b33'), H('#23335a'), H('#3e5486')], trunk: [H('#0b1224'), H('#1d2b4c')],
    leaf: null, leafAmt: 0, flower: 0, blossom: 0,
    claude: { base: H('#9a5f5e'), shade: H('#6b4458'), rim: H('#b8aed4'), eye: H('#0a0c14') },
    skin: H('#8f93b4'), cloth: H('#a9b4d0'), dark: H('#161d33'),
  },
};

export const SUNRISE = {
  u: {
    uZen: H('#3048ac'), uMid: H('#ee9a86'), uHor: H('#ffcb72'), uMidEl: 0.13,
    uBandCol: H('#ff9442'), uBandAmt: 0.85, uBandW: 0.105,
    uGlowCol: H('#ffcf8a'), uGlowAmt: 0.34, uGlowW: 0.36,
    uSun: [-0.34, 0.017], uSunCol: H('#fff4d6'), uSunAmt: 1, uSunSize: 0.013,
    uStars: 0, uMilky: 0, uAurora: 0, uAurEl: 0.15, uMeteors: 0,
    uCu: 0.55, uCuRimAmt: 0.95, uCuSeed: 0, uCuBig: 0.5, uCuFlat: 0.55, uCuLit: H('#ffe6b0'), uCuMid: H('#f6a070'), uCuSh: H('#7a5c9a'), uCuRim: H('#ffc85c'),
    uDeck: 0.55, uDkLit: H('#ffc888'), uDkSh: H('#78599a'), uCirrus: 0.5, uCiCol: H('#ffd4c2'),
    uMtFar: H('#7b6aa6'), uMtNear: H('#3a3166'), uMtLit: H('#c9885a'), uMtLitAmt: 0.5, uMtH: 1,
    uHaze: H('#ffb27a'), uHazeAmt: 0.62, uLights: 0, uDrift: 0, uAzOff: 0, uCuA: 1,
  },
  w: {
    uDeep: H('#262a72'), uDeepAmt: 0.42, uReflTint: [0.97, 0.95, 0.97], uRipple: 1, uGlit: 1, uGlitCol: H('#fff0c8'), uGlitAz: -0.34,
    uMist: H('#ffd2a2'), uMistAmt: 0.5, uDash: 0.5,
  },
  p: {
    amb: [0.62, 0.48, 0.60], rim: H('#ffc86a'), rimAmt: 1, side: -1,
    ground: [H('#1d1838'), H('#33264e'), H('#7a4a50')], grass: [H('#2a2748'), H('#4f4a5c'), H('#c88a4e')], grassAmt: 0.6,
    rock: [H('#221c40'), H('#4a3a62'), H('#e0986a')], trunk: [H('#1b1630'), H('#8a5a4c')],
    leaf: null, leafAmt: 0, flower: 0.2, blossom: 0,
    claude: { base: H('#de7a52'), shade: H('#a34f5a'), rim: H('#ffd684'), eye: H('#140a12') },
    skin: H('#e8a888'), cloth: H('#e6b8a4'), dark: H('#2a1f42'),
  },
};

export const SUMMER = {
  u: {
    uZen: H('#2c66cf'), uMid: H('#69a8ea'), uHor: H('#cfe6f4'), uMidEl: 0.2,
    uBandCol: H('#e8f2f8'), uBandAmt: 0.5, uBandW: 0.05,
    uGlowCol: H('#ffffff'), uGlowAmt: 0.12, uGlowW: 0.6,
    uSun: [-0.7, 0.62], uSunCol: H('#ffffff'), uSunAmt: 0, uSunSize: 0.013,
    uStars: 0, uMilky: 0, uAurora: 0, uAurEl: 0.15, uMeteors: 0,
    uCu: 0.78, uCuRimAmt: 0.5, uCuSeed: 0, uCuBig: 0.6, uCuFlat: 0.85, uCuLit: H('#fffaf0'), uCuMid: H('#d6d4ee'), uCuSh: H('#8f9fd6'), uCuRim: H('#ffffff'),
    uDeck: 0, uDkLit: H('#ffffff'), uDkSh: H('#93a8d8'), uCirrus: 0.35, uCiCol: H('#eef6ff'),
    uMtFar: H('#7c9bc8'), uMtNear: H('#3c7a52'), uMtLit: H('#a8d262'), uMtLitAmt: 1, uMtH: 1,
    uHaze: H('#cfe2f2'), uHazeAmt: 0.5, uLights: 0, uDrift: 0, uAzOff: 0, uCuA: 1,
  },
  w: {
    uDeep: H('#15369a'), uDeepAmt: 0.72, uReflTint: [0.95, 0.97, 1.0], uRipple: 1, uGlit: 0.85, uGlitCol: H('#ffffff'), uGlitAz: -0.5,
    uMist: H('#eaf4fb'), uMistAmt: 0.5, uDash: 1,
  },
  p: {
    amb: [1.0, 1.0, 1.02], rim: H('#fffbe6'), rimAmt: 0.7, side: -1,
    ground: [H('#2a3a2a'), H('#4a6a3a'), H('#8a9a5a')], grass: [H('#2f6a3a'), H('#5aa046'), H('#b4dc62')], grassAmt: 1,
    rock: [H('#4a5068'), H('#8a8e9c'), H('#e2e0d6')], trunk: [H('#3a2e30'), H('#8a6a52')],
    leaf: [H('#256338'), H('#46983e'), H('#9cd052'), H('#e2f08a')], leafAmt: 1, flower: 1, blossom: 0,
    claude: { base: H('#e27b56'), shade: H('#b75a4a'), rim: H('#ffe8c8'), eye: H('#120a0a') },
    skin: H('#f2cba8'), cloth: H('#f4f1ea'), dark: H('#2c3854'),
  },
};

export const SUNSET = {
  u: {
    uZen: H('#3c2e6e'), uMid: H('#c94c6c'), uHor: H('#ffa234'), uMidEl: 0.17,
    uBandCol: H('#ff5a2e'), uBandAmt: 0.7, uBandW: 0.075,
    uGlowCol: H('#ffd27a'), uGlowAmt: 0.36, uGlowW: 0.36,
    uSun: [0.50, 0.013], uSunCol: H('#fff0b8'), uSunAmt: 1, uSunSize: 0.014,
    uStars: 0, uMilky: 0, uAurora: 0, uAurEl: 0.15, uMeteors: 0,
    uCu: 0.72, uCuRimAmt: 1, uCuSeed: 0, uCuBig: 0.6, uCuFlat: 0.5, uCuLit: H('#ffe58e'), uCuMid: H('#ff7b32'), uCuSh: H('#8c2c40'), uCuRim: H('#fff5b8'),
    uDeck: 0.6, uDkLit: H('#ff9a3c'), uDkSh: H('#7a2a4a'), uCirrus: 0.4, uCiCol: H('#ffb090'),
    uMtFar: H('#6a3558'), uMtNear: H('#2e1838'), uMtLit: H('#a04a3a'), uMtLitAmt: 0.35, uMtH: 1,
    uHaze: H('#ff8c46'), uHazeAmt: 0.6, uLights: 0, uDrift: 0, uAzOff: 0, uCuA: 1,
  },
  w: {
    uDeep: H('#3a1440'), uDeepAmt: 0.45, uReflTint: [0.97, 0.94, 0.95], uRipple: 1, uGlit: 1, uGlitCol: H('#ffe9a8'), uGlitAz: 0.5,
    uMist: H('#ffb070'), uMistAmt: 0.5, uDash: 0.5,
  },
  p: {
    amb: [0.52, 0.32, 0.40], rim: H('#ffb850'), rimAmt: 1, side: 1,
    ground: [H('#1c0e22'), H('#34182c'), H('#8a3e34')], grass: [H('#22122a'), H('#4a2434'), H('#e0863a')], grassAmt: 1,
    rock: [H('#200f26'), H('#4a2238'), H('#f09a4a')], trunk: [H('#180c1e'), H('#a8502e')],
    leaf: [H('#1e1026'), H('#3c1c30'), H('#8a3a30'), H('#ffb24a')], leafAmt: 1, flower: 0.7, blossom: 0,
    claude: { base: H('#b9513f'), shade: H('#7c2f3b'), rim: H('#ffc468'), eye: H('#14060a') },
    skin: H('#c4705a'), cloth: H('#c46a58'), dark: H('#24102a'),
  },
};

// Full context: night with everything the day left behind.
export const NIGHT = {
  u: {
    uZen: H('#091230'), uMid: H('#15275c'), uHor: H('#2a478c'), uMidEl: 0.2,
    uBandCol: H('#e8905a'), uBandAmt: 0.5, uBandW: 0.045,
    uGlowCol: H('#ffae5c'), uGlowAmt: 0.26, uGlowW: 0.3,
    uSun: [-0.45, 0.02], uSunCol: H('#ffffff'), uSunAmt: 0, uSunSize: 0.013,
    uStars: 1, uMilky: 1, uAurora: 1, uAurEl: 0.15, uMeteors: 1,
    uCu: 0.46, uCuRimAmt: 0.85, uCuSeed: 0, uCuBig: 0.4, uCuFlat: 0.12, uCuLit: H('#9fb6ee'), uCuMid: H('#5d7fc6'), uCuSh: H('#2b4486'), uCuRim: H('#ff9f8a'),
    uDeck: 0.3, uDkLit: H('#d86a6a'), uDkSh: H('#28387a'), uCirrus: 0, uCiCol: H('#7890c4'),
    uMtFar: H('#1c2d5c'), uMtNear: H('#10283c'), uMtLit: H('#1c4a48'), uMtLitAmt: 0.5, uMtH: 1,
    uHaze: H('#3a558f'), uHazeAmt: 0.45, uLights: 0, uDrift: 0, uAzOff: 0, uCuA: 1,
  },
  w: {
    uDeep: H('#071029'), uDeepAmt: 0.5, uReflTint: [0.93, 0.95, 1.0], uRipple: 1, uGlit: 0.55, uGlitCol: H('#bcd4ff'), uGlitAz: -0.45,
    uMist: H('#6f8ccc'), uMistAmt: 0.3, uDash: 0.4,
  },
  p: {
    amb: [0.36, 0.44, 0.68], rim: H('#a8f0dc'), rimAmt: 0.75, side: -1,
    ground: [H('#0a1426'), H('#14283a'), H('#2a5a50')], grass: [H('#0c2030'), H('#163e40'), H('#2f8468')], grassAmt: 1,
    rock: [H('#0f1830'), H('#263a66'), H('#7ea0d8')], trunk: [H('#0a1022'), H('#2c4466')],
    leaf: [H('#0e2a36'), H('#1c4f4a'), H('#3f8a68'), H('#a0ecc8')], leafAmt: 1, flower: 1, blossom: 1,
    claude: { base: H('#a45f5e'), shade: H('#6c4260'), rim: H('#a8f0dc'), eye: H('#0a0c14') },
    skin: H('#a89cc0'), cloth: H('#b4c0e0'), dark: H('#151c36'),
  },
};

const mixVal = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => (Array.isArray(x) ? mixVal(x, b[i], t) : lerp(x, b[i], t))) : typeof a === 'number' ? lerp(a, b, t) : t < 0.5 ? a : b);
const mixObj = (a, b, t) => {
  const o = {};
  for (const k in a) {
    const x = a[k], y = b[k];
    if (x === null || y === null) o[k] = t < 0.5 ? x : y;
    else if (typeof x === 'object' && !Array.isArray(x)) o[k] = mixObj(x, y, t);
    else o[k] = mixVal(x, y, t);
  }
  return o;
};
// blend two looks (shader uniforms, water and 2D palette)
export function mixLook(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return { u: mixObj(a.u, b.u, t), w: mixObj(a.w, b.w, t), p: mixObj(a.p, b.p, t) };
}
// override single fields: tweak(look, { u: {...}, w: {...}, p: {...} })
export function tweak(look, d) {
  return { u: { ...look.u, ...(d.u || {}) }, w: { ...look.w, ...(d.w || {}) }, p: { ...look.p, ...(d.p || {}) } };
}
