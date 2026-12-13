// The near band, at true scale (1 unit = 5 cm): the street below the balcony, then the hillside
// neighbourhood stepping down in terraces — two-storey houses with tiled hip and gable roofs,
// eaves, fascia, gutters, sashes with curtains, rain shutters, balconies with laundry, AC
// units, block walls and hedges — a corner shop with vending machines, a small apartment block
// with a rooftop water tank and TV aerials, and the tree line at the hill's edge.
// Two draw calls carry almost all of it: SOLID (vertex colours + painted surface patterns:
// siding, mortar, tile, block, stone, kawara, metal and slate roofs, asphalt) and DECAL (the
// window/door/sign atlas, with a night sheet for lit windows).
import * as THREE from 'three';
import { rng, mesh, tubeGeo } from '../kit.js';
import { Cel } from '../cel.js';
import { Builder, glowLayer } from './city_common.js';
import { decalAtlas, tileUV, TILE } from './city_atlas.js';
import { Foliage } from './city_foliage.js';

export const STREET_Y = -190;
const FH = 56; // storey height (2.8 m)

const SURF = /* glsl */ `
varying vec4 vFac; varying vec4 vSeed;
float sh1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float sn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sh1(i), sh1(i + vec2(1, 0)), f.x), mix(sh1(i + vec2(0, 1)), sh1(i + vec2(1, 1)), f.x), f.y); }
// a periodic line, anti-aliased, fading out before it can alias
float pline(float x, float period, float width) {
  float w = fwidth(x);
  float d = abs(fract(x / period + 0.5) - 0.5) * period;
  float l = 1.0 - smoothstep(width - w, width + w, d);
  return l * (1.0 - smoothstep(period * 0.2, period * 0.5, w));
}
vec3 surf(vec3 c) {
  float st = floor(vFac.w + 0.5);
  vec2 f = vFac.xy;
  float seed = vSeed.x * 37.0;
  if (st < 0.5) return c;
  if (st == 1.0) {            // lap siding: 20 cm boards, staggered butt joints
    c *= 1.0 - 0.2 * pline(f.y, 4.0, 0.3);
    c *= 1.0 - 0.1 * pline(f.x + sh1(vec2(floor(f.y / 4.0), seed)) * 64.0, 64.0, 0.2);
    c *= 0.97 + 0.06 * sn2(f * vec2(0.04, 0.25) + seed);
  } else if (st == 2.0) {     // mortar / stucco with soft rain stains
    c *= 0.95 + 0.07 * sn2(f * 0.1 + seed) + 0.03 * sn2(f * 0.7);
    c *= 1.0 - 0.06 * smoothstep(0.6, 1.0, sn2(vec2(f.x * 0.3, f.y * 0.02) + seed));
  } else if (st == 3.0) {     // small tile facade
    c *= 1.0 - 0.07 * max(pline(f.y, 1.25, 0.08), pline(f.x + floor(f.y / 1.25) * 1.1, 2.3, 0.08));
    c *= 0.96 + 0.06 * sn2(f * vec2(0.25, 0.8) + seed);
  } else if (st == 4.0) {     // concrete with form joints
    c *= 0.94 + 0.08 * sn2(f * 0.15 + seed);
    c *= 1.0 - 0.08 * max(pline(f.x, 18.0, 0.15), pline(f.y, 12.0, 0.15));
  } else if (st == 5.0) {     // concrete block wall, 40 × 20 cm
    c *= 1.0 - 0.16 * max(pline(f.y, 4.0, 0.2), pline(f.x + mod(floor(f.y / 4.0), 2.0) * 4.0, 8.0, 0.2));
    c *= 0.95 + 0.08 * sn2(f * 0.4 + seed);
  } else if (st == 6.0) {     // stone retaining wall (kenchi-ishi) laid on the diagonal
    vec2 q = vec2(f.x + f.y, f.x - f.y) * 0.7071;
    c *= 0.86 + 0.18 * sh1(floor(q / 6.0) + seed);
    c *= 1.0 - 0.3 * max(pline(q.x, 6.0, 0.35), pline(q.y, 6.0, 0.35));
  } else if (st == 10.0) {    // kawara: courses with a shadow under each, S-tile ribs
    float rowp = fract(f.y / 5.5);
    c *= 0.8 + 0.2 * smoothstep(0.0, 0.4, rowp);
    float rib = 0.5 + 0.5 * sin(6.2832 * f.x / 6.0);
    float fw = fwidth(f.x / 6.0);
    c *= mix(0.86 + 0.22 * rib, 0.97, smoothstep(0.15, 0.4, fw));
    c *= 1.0 - 0.3 * pline(f.y, 5.5, 0.25);
    c *= 0.95 + 0.08 * sn2(f * vec2(0.05, 0.3) + seed);
  } else if (st == 11.0) {    // metal standing seam
    c *= 1.0 + 0.22 * pline(f.x, 9.0, 0.22) - 0.14 * pline(f.x + 0.7, 9.0, 0.3);
    c *= 0.96 + 0.06 * sn2(f * vec2(0.02, 0.1) + seed);
  } else if (st == 12.0) {    // slate (colorbest), staggered
    float row = floor(f.y / 3.6);
    c *= 1.0 - 0.28 * pline(f.y, 3.6, 0.2);
    c *= 1.0 - 0.14 * pline(f.x + mod(row, 2.0) * 4.5, 9.0, 0.15);
    c *= 0.95 + 0.08 * sh1(vec2(floor((f.x + mod(row, 2.0) * 4.5) / 9.0), row) + seed);
  } else if (st == 20.0) {    // asphalt, patched
    c *= 0.9 + 0.1 * sn2(f * 0.06) + 0.06 * sh1(floor(f * 2.0));
    c *= 1.0 - 0.08 * smoothstep(0.62, 0.7, sn2(f * 0.015 + 3.0));
  } else if (st == 21.0) {    // concrete paving / ditch lids
    c *= 0.94 + 0.08 * sn2(f * 0.1 + seed);
    c *= 1.0 - 0.16 * max(pline(f.x, vSeed.z > 0.0 ? vSeed.z : 40.0, 0.25), pline(f.y, vSeed.w > 0.0 ? vSeed.w : 40.0, 0.25));
  } else if (st == 22.0) {    // grass / garden soil
    float n = sn2(f * 0.04 + seed) * 0.6 + sn2(f * 0.2) * 0.4;
    c *= 0.78 + 0.38 * n;
  } else if (st == 23.0) {    // gravel
    c *= 0.88 + 0.18 * sh1(floor(f * 1.2));
  } else if (st == 24.0) {    // awning stripes
    c = mix(vec3(0.92, 0.9, 0.86), c, step(0.5, fract(f.x / 5.0)));
  }
  // the eave's shadow along the top of a wall (vSeed.y = where it starts; 0 = no eave)
  if (vSeed.y > 0.0 && st < 7.5) c *= mix(1.0, 0.64, smoothstep(vSeed.y - 0.5, vSeed.y + 0.5, f.y));
  // grime at the foot of walls
  if (st > 0.5 && st < 7.5) c *= mix(0.88, 1.0, smoothstep(0.0, 5.0, f.y));
  return c;
}`;

const DIM = { value: 1 };
const dimPatch = (fs) => fs
  .replace('#include <common>', '#include <common>\nuniform float uDim;')
  .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= uDim;');
function solidMaterial() {
  return Cel(0xffffff, {
    vertexColors: true, rim: 0.12, half: 0.05, shadeAmt: 0.62, texAmt: 0.025, texScale: 0.05, key: 'citySolid',
    patch(sh) {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aFac; attribute vec4 aSeed; varying vec4 vFac; varying vec4 vSeed;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFac = aFac; vSeed = aSeed;');
      sh.fragmentShader = sh.fragmentShader
        .replace('col += base * uFlash;', 'col += base * uFlash * 0.3;')
        .replace('#include <common>', '#include <common>\n' + SURF)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = surf(diffuseColor.rgb);');
      sh.uniforms.uDim = DIM;
      sh.fragmentShader = dimPatch(sh.fragmentShader);
    },
  });
}

function decalMaterial(glow) {
  const A = decalAtlas();
  const m = Cel(0xffffff, {
    map: A.day, emissive: 0xffffff, emissiveMap: A.night, rim: 0, half: 0.04, shadeAmt: 0.55, texAmt: 0, key: 'cityDecal',
    patch(sh) {
      sh.uniforms.uGlow = glow;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aSeed; varying float vLit;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aSeed.x;');
      // lit flag: 0 never, 1 lit after dusk, 2 always on (vending machines, shop signs), 3 lamps
      sh.fragmentShader = sh.fragmentShader
        .replace('col += base * uFlash;', 'col += base * uFlash * 0.3;')
        .replace('#include <common>', '#include <common>\nuniform float uGlow; varying float vLit;')
        .replace('#include <emissivemap_fragment>', `
          vec4 emissiveColor = texture2D(emissiveMap, vEmissiveMapUv);
          float on = vLit < 0.5 ? 0.0 : vLit < 1.5 ? uGlow * 1.35 : vLit < 2.5 ? mix(0.25, 1.05, uGlow) : uGlow * 3.0;
          totalEmissiveRadiance *= emissiveColor.rgb * on;`);
      sh.uniforms.uDim = DIM;
      sh.fragmentShader = dimPatch(sh.fragmentShader);
    },
  });
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -6;
  return m;
}

export function buildNear(U, parent) {
  const R = rng(31);
  const S = new Builder(), D = new Builder();
  const FO = new Foliage(U, { hazeScale: 0.1, seed: 41 });
  const glows = [];
  const glowU = { value: 0 };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  const leafCols = [[0.13, 0.27, 0.08], [0.16, 0.29, 0.08], [0.11, 0.24, 0.09], [0.18, 0.3, 0.07], [0.12, 0.26, 0.11]];

  // ---------------- windows & wall dressing ----------------
  // windows along a wall (house-local frame), storeys from yb; o: { slot, skip, door, tall, canopyCol, lit }
  function fenestrate(ax, az, bx, bz, yb, floors, o = {}) {
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    const n = Math.max(1, Math.floor(len / (o.slot ?? 62)));
    const sw = len / n;
    for (let f = 0; f < floors; f++) {
      const y0 = yb + f * FH;
      for (let i = 0; i < n; i++) {
        const r = R();
        const isDoor = o.door && f === 0 && i === (o.doorSlot ?? 0);
        if (!isDoor && r < (o.skip ?? 0.16)) continue;
        const uc = (i + 0.5) * sw + (R() - 0.5) * sw * 0.12;
        let tile, ww, wh, sill;
        if (isDoor) { tile = TILE.door; ww = 19; wh = 43; sill = 0; }
        else if (f === 0 && o.tall && r > 0.62) { tile = R() < 0.5 ? TILE.tall0 : TILE.tall1; ww = Math.min(sw * 0.8, 34); wh = 41; sill = 1; }
        else if (r < 0.34) { tile = R() < 0.6 ? TILE.frost : TILE.louver; ww = 13; wh = 12; sill = 31; }
        else { tile = R() < 0.1 ? TILE.shutter : TILE.slide0 + Math.floor(R() * 4); ww = Math.min(sw * 0.82, 29 + R() * 6); wh = 22; sill = 17; }
        const u0 = uc - ww / 2, u1 = uc + ww / 2;
        if (u0 < 5 || u1 > len - 5) continue;
        D.seed = [tile === TILE.shutter || tile === TILE.door ? 0 : R() < (o.lit ?? 0.66) ? 1 : 0, 0, 0, 0];
        if (tile === TILE.door) D.seed[0] = 1;
        D.decal(ax, az, bx, bz, u0, u1, y0 + sill, y0 + sill + wh, tileUV(tile), 0.7);
        S.seed = [0, 0, 0, 0];
        if (sill > 1) { S.color(0xb9bcbf); S.wbox(ax, az, dx, dz, u0 - 1, u1 + 1, 0, 2.2, y0 + sill - 1.3, y0 + sill); }
        if (isDoor) {
          S.color(o.canopyCol ?? 0x5c6066); S.wbox(ax, az, dx, dz, u0 - 7, u1 + 7, 0, 14, y0 + wh + 3, y0 + wh + 5);
          const lx = ax + dx * (u1 + 4) - dz * 1.5, lz = az + dz * (u1 + 4) + dx * 1.5;
          D.seed = [3, 0, 0, 0]; D.decal(ax, az, bx, bz, u1 + 2.5, u1 + 5.5, y0 + 34, y0 + 37, tileUV(TILE.lamp), 1.2);
          glows.push({ p: D.tf([lx - dz * 1, y0 + 35.5, lz + dx * 1]), s: 22, c: [1.0, 0.75, 0.45], k: 1 });
        } else if (wh < 30 && R() < 0.42) {
          S.color(o.canopyCol ?? 0x666b72); S.wbox(ax, az, dx, dz, u0 - 3, u1 + 3, 0, 7, y0 + sill + wh + 2.5, y0 + sill + wh + 4);
        } else if (tile >= TILE.slide0 && tile <= TILE.slide3 && f === 0 && R() < 0.4) {
          // the rain-shutter pocket (戸袋) beside the sash
          S.color(o.wallCol ?? 0xe8e2d4);
          const side = R() < 0.5 ? -1 : 1, us = side < 0 ? u0 - 15 : u1;
          if (us > 2 && us + 15 < len - 2) S.wbox(ax, az, dx, dz, us, us + 15, 0, 4, y0 + sill - 2, y0 + sill + wh + 2);
        }
      }
    }
  }
  function acUnit(ax, az, dx, dz, u, out, y) {
    S.color(0xe4e1d8); S.seed = [0, 0, 0, 0];
    S.wbox(ax, az, dx, dz, u, u + 16, out, out + 6, y, y + 12);
    D.seed = [0, 0, 0, 0];
    const nx = -dz, nz = dx;
    const P = (uu, yy) => [ax + dx * uu + nx * (out + 6.3), yy, az + dz * uu + nz * (out + 6.3)];
    D.quadUV(P(u, y), P(u + 16, y), P(u + 16, y + 12), P(u, y + 12), tileUV(TILE.ac));
  }

  // ---------------- roofs ----------------
  // canonical frame: ridge along X. alongX false → rotated 90° about y.
  function roof(kind, cx, cz, w, d, yW, alongX, o) {
    const L = alongX ? w : d, Wd = alongX ? d : w;
    const M = alongX ? (p) => [cx + p[0], p[1], cz + p[2]] : (p) => [cx + p[2], p[1], cz - p[0]];
    const MN = alongX ? (n) => n : (n) => [n[2], n[1], -n[0]];
    const p = o.pitch ?? 0.5, e = o.eave ?? 12, th = o.th ?? 3.2;
    const X0 = -L / 2 - (kind === 'lean' ? e * 0.6 : e), X1 = L / 2 + (kind === 'lean' ? e * 0.6 : e), Z0 = -Wd / 2 - e, Z1 = Wd / 2 + e;
    const st = o.style;
    const F = (u, v) => [u, v, 0, st];
    S.seed = [R(), 0, 0, 0];
    S.color(o.col);
    if (kind === 'lean') {
      // single slope falling toward +Z, from the upper wall (at Z0 + e) down to the eave
      const yTop = yW + Wd * p, yE = yW - e * p;
      const sl = (Z1 - Z0) * Math.sqrt(1 + p * p);
      S.qn(M([X0, yE, Z1]), M([X1, yE, Z1]), M([X1, yTop + e * p * 0.0, Z0 + e]), M([X0, yTop, Z0 + e]), MN([0, 1, p]), F(0, 0), F(X1 - X0, 0), F(X1 - X0, sl), F(0, sl));
      S.color(o.fascia ?? 0x4d4a48); S.seed = [0, 0, 0, 0];
      S.qn(M([X0, yE - th, Z1]), M([X1, yE - th, Z1]), M([X1, yE, Z1]), M([X0, yE, Z1]), MN([0, 0, 1]));
      for (const X of [X0, X1]) S.qn(M([X, yE - th, Z1]), M([X, yE, Z1]), M([X, yTop, Z0 + e]), M([X, yTop - th, Z0 + e]), MN([X < 0 ? -1 : 1, 0, 0]));
      S.qn(M([X0, yE - th, Z1]), M([X1, yE - th, Z1]), M([X1, yTop - th, Z0 + e]), M([X0, yTop - th, Z0 + e]), MN([0, -1, 0]));
      return;
    }
    const yE = yW - e * p, hd = Wd / 2 + e, yR = yE + hd * p;
    const slope = hd * Math.sqrt(1 + p * p);
    if (kind === 'hip') {
      const rx0 = Math.min(0, X0 + hd), rx1 = Math.max(0, X1 - hd);
      S.qn(M([X0, yE, Z1]), M([X1, yE, Z1]), M([rx1, yR, 0]), M([rx0, yR, 0]), MN([0, 1, p]), F(0, 0), F(X1 - X0, 0), F(rx1 - X0, slope), F(rx0 - X0, slope));
      S.qn(M([X1, yE, Z0]), M([X0, yE, Z0]), M([rx0, yR, 0]), M([rx1, yR, 0]), MN([0, 1, -p]), F(0, 0), F(X1 - X0, 0), F(X1 - rx0, slope), F(X1 - rx1, slope));
      S.tn(M([X1, yE, Z1]), M([X1, yE, Z0]), M([rx1, yR, 0]), MN([p, 1, 0]), F(0, 0), F(Z1 - Z0, 0), F(hd, slope));
      S.tn(M([X0, yE, Z0]), M([X0, yE, Z1]), M([rx0, yR, 0]), MN([-p, 1, 0]), F(0, 0), F(Z1 - Z0, 0), F(hd, slope));
      // ridge + hips
      const rr = st === 10 ? 2.6 : 1.4;
      S.color(o.ridgeCol ?? o.col);
      if (rx1 > rx0) S.cyl(M([rx0, yR + rr * 0.3, 0]), M([rx1, yR + rr * 0.3, 0]), rr, rr, 6);
      for (const [a, b] of [[[X0, yE, Z1], [rx0, yR, 0]], [[X1, yE, Z1], [rx1, yR, 0]], [[X0, yE, Z0], [rx0, yR, 0]], [[X1, yE, Z0], [rx1, yR, 0]]]) S.cyl(M([a[0], a[1] + rr * 0.3, a[2]]), M([b[0], b[1] + rr * 0.3, b[2]]), rr * 0.75, rr * 0.75, 5);
      if (st === 10) for (const xx of [rx0, rx1]) { S.cyl(M([xx, yR, 0]), M([xx, yR + 5.5, 0]), 3.2, 2.2, 6, true); }
      // fascia all round
      S.color(o.fascia ?? 0x4d4a48); S.seed = [0, 0, 0, 0];
      S.qn(M([X0, yE - th, Z1]), M([X1, yE - th, Z1]), M([X1, yE, Z1]), M([X0, yE, Z1]), MN([0, 0, 1]));
      S.qn(M([X0, yE - th, Z0]), M([X1, yE - th, Z0]), M([X1, yE, Z0]), M([X0, yE, Z0]), MN([0, 0, -1]));
      S.qn(M([X1, yE - th, Z0]), M([X1, yE - th, Z1]), M([X1, yE, Z1]), M([X1, yE, Z0]), MN([1, 0, 0]));
      S.qn(M([X0, yE - th, Z0]), M([X0, yE - th, Z1]), M([X0, yE, Z1]), M([X0, yE, Z0]), MN([-1, 0, 0]));
    } else {
      // gable: two full slopes, triangular gable walls, barge boards
      S.qn(M([X0, yE, Z1]), M([X1, yE, Z1]), M([X1, yR, 0]), M([X0, yR, 0]), MN([0, 1, p]), F(0, 0), F(X1 - X0, 0), F(X1 - X0, slope), F(0, slope));
      S.qn(M([X1, yE, Z0]), M([X0, yE, Z0]), M([X0, yR, 0]), M([X1, yR, 0]), MN([0, 1, -p]), F(0, 0), F(X1 - X0, 0), F(X1 - X0, slope), F(0, slope));
      const rr = st === 10 ? 2.6 : 1.5;
      S.color(o.ridgeCol ?? o.col);
      S.cyl(M([X0, yR + rr * 0.3, 0]), M([X1, yR + rr * 0.3, 0]), rr, rr, 6);
      if (st === 10) for (const xx of [X0 + 2, X1 - 2]) S.cyl(M([xx, yR, 0]), M([xx, yR + 6, 0]), 3.4, 2.4, 6, true);
      // gable walls
      S.color(o.wallCol); S.seed = [R(), 0, 0, 0];
      const yG = yW + (Wd / 2) * p;
      for (const s of [-1, 1]) {
        const X = s * L / 2;
        S.tn(M([X, yW, -Wd / 2]), M([X, yW, Wd / 2]), M([X, yG, 0]), MN([s, 0, 0]), [s < 0 ? 0 : Wd, yW - o.vBase, Wd, o.wallStyle], [s < 0 ? Wd : 0, yW - o.vBase, Wd, o.wallStyle], [Wd / 2, yG - o.vBase, Wd, o.wallStyle]);
      }
      // a small gable vent
      S.color(0x8b8f93);
      for (const s of [-1, 1]) { const X = s * (L / 2 + 0.6); S.qn(M([X, yW + Wd * p * 0.2 - 3, -4]), M([X, yW + Wd * p * 0.2 - 3, 4]), M([X, yW + Wd * p * 0.2 + 4, 4]), M([X, yW + Wd * p * 0.2 + 4, -4]), MN([s, 0, 0])); }
      S.color(o.fascia ?? 0x4d4a48); S.seed = [0, 0, 0, 0];
      S.qn(M([X0, yE - th, Z1]), M([X1, yE - th, Z1]), M([X1, yE, Z1]), M([X0, yE, Z1]), MN([0, 0, 1]));
      S.qn(M([X0, yE - th, Z0]), M([X1, yE - th, Z0]), M([X1, yE, Z0]), M([X0, yE, Z0]), MN([0, 0, -1]));
      for (const X of [X0, X1]) {
        const nn = MN([X < 0 ? -1 : 1, 0, 0]);
        S.qn(M([X, yE - th, Z1]), M([X, yE, Z1]), M([X, yR, 0]), M([X, yR - th, 0]), nn);
        S.qn(M([X, yE - th, Z0]), M([X, yE, Z0]), M([X, yR, 0]), M([X, yR - th, 0]), nn);
      }
    }
    // soffit (in shadow) and the gutter with a downpipe
    S.color(0x6d6a66);
    S.qn(M([X0, yE - th, Z1]), M([X1, yE - th, Z1]), M([X1, yE - th, Z0]), M([X0, yE - th, Z0]), MN([0, -1, 0]));
    S.color(o.gutter ?? 0x8c8e90);
    for (const Z of [Z1 + 1.2, Z0 - 1.2]) S.cyl(M([X0, yE - th * 0.5, Z]), M([X1, yE - th * 0.5, Z]), 1.3, 1.3, 5);
    const dpX = X1 - 4, dpZ = Z1 + 1.2;
    S.cyl(M([dpX, yE - th, dpZ]), M([dpX, yE - th - 6, Wd / 2 + 1.2]), 0.8, 0.8, 5);
    S.cyl(M([dpX, yE - th - 6, Wd / 2 + 1.2]), M([dpX, o.ground ?? 0, Wd / 2 + 1.2]), 0.8, 0.8, 5);
  }

  const ROOFS = [
    { style: 10, col: 0x5d6470, ridge: 0x4e545e }, { style: 10, col: 0x4f5a6c, ridge: 0x434b58 }, { style: 10, col: 0x7a5244, ridge: 0x5f3f35 },
    { style: 11, col: 0x56606a }, { style: 11, col: 0x3f5f78 }, { style: 11, col: 0x6a4b40 }, { style: 11, col: 0x4f6b5a },
    { style: 12, col: 0x4b4f57 }, { style: 12, col: 0x6b5146 }, { style: 12, col: 0x55606e },
  ];
  const WALLS = [[1, 0xefe9dc], [1, 0xe6dccb], [1, 0xd9dcd8], [1, 0xc9b49b], [1, 0x8e9aa5], [2, 0xf0e7d6], [2, 0xe9dfcc], [2, 0xdcd3c3], [2, 0xf3eee4], [1, 0xb7c3c8], [2, 0xe2c9b0]];

  // ---------------- a house ----------------
  function house(x, y, z, ry, o = {}) {
    const w = o.w ?? 160 + R() * 50, d = o.d ?? 150 + R() * 40;
    const [ws, wc] = o.wall ?? pick(WALLS);
    const rf = o.roof ?? pick(ROOFS);
    S.at(x, y, z, ry); D.at(x, y, z, ry);
    // a concrete apron round the house, the lot's gravel beyond
    S.color(0xb1ada4); S.seed = [R(), 0, 22, 22];
    S.qn([-w / 2 - 9, 0.35, d / 2 + 12], [w / 2 + 9, 0.35, d / 2 + 12], [w / 2 + 9, 0.35, -d / 2 - 9], [-w / 2 - 9, 0.35, -d / 2 - 9], [0, 1, 0], [0, 0, 0, 21], [w, 0, 0, 21], [w, d, 0, 21], [0, d, 0, 21]);
    const plinth = 7;
    S.color(0x9a9890); S.seed = [R(), 0, 0, 0];
    S.box(0, -4, 0, w + 1.2, plinth + 4, d + 1.2, { style: 4, top: false });
    // first storey (full), second storey (full or set back → lean-to / balcony over the rest)
    const y1 = plinth, y2 = plinth + FH, y3 = plinth + 2 * FH;
    const full = R() < 0.45;
    const w2 = full ? w : w * (0.62 + R() * 0.25), d2 = full ? d : d * (0.68 + R() * 0.2);
    const ox2 = full ? 0 : (w - w2) / 2 * (R() < 0.5 ? -1 : 1), oz2 = full ? 0 : -(d - d2) / 2;
    S.color(wc);
    if (full) {
      S.seed = [R(), 2 * FH - 7.5, 0, 0];
      S.box(0, y1, 0, w, 2 * FH, d, { style: ws, c: 1.2, vBase: y1, top: false });
    } else {
      S.seed = [R(), 0, 0, 0];
      S.box(0, y1, 0, w, FH, d, { style: ws, c: 1.2, vBase: y1, top: false });
      S.color(wc); S.seed = [R(), 2 * FH - 7.5, 0, 0];
      S.box(ox2, y2, oz2, w2, FH, d2, { style: ws, c: 1.2, vBase: y1, top: false });
    }
    // windows: front, sides, back (back rarely seen)
    const opts = { wallCol: wc, tall: true, canopyCol: rf.col };
    if (full) {
      fenestrate(-w / 2, d / 2, w / 2, d / 2, y1, 2, { ...opts, door: true, doorSlot: Math.floor(R() * 2) });
      fenestrate(w / 2, d / 2, w / 2, -d / 2, y1, 2, { ...opts, slot: 58 });
      fenestrate(-w / 2, -d / 2, -w / 2, d / 2, y1, 2, { ...opts, slot: 58 });
      fenestrate(w / 2, -d / 2, -w / 2, -d / 2, y1, 2, { ...opts, slot: 70, skip: 0.4 });
    } else {
      fenestrate(-w / 2, d / 2, w / 2, d / 2, y1, 1, { ...opts, door: true, doorSlot: Math.floor(R() * 2) });
      fenestrate(w / 2, d / 2, w / 2, -d / 2, y1, 1, { ...opts, slot: 58 });
      fenestrate(-w / 2, -d / 2, -w / 2, d / 2, y1, 1, { ...opts, slot: 58 });
      const X0 = ox2 - w2 / 2, X1 = ox2 + w2 / 2, Z0 = oz2 - d2 / 2, Z1 = oz2 + d2 / 2;
      fenestrate(X0, Z1, X1, Z1, y2, 1, opts);
      fenestrate(X1, Z1, X1, Z0, y2, 1, { ...opts, slot: 58 });
      fenestrate(X0, Z0, X0, Z1, y2, 1, { ...opts, slot: 58 });
    }
    // roofs
    const roofCfg = { style: rf.style, col: rf.col, ridgeCol: rf.ridge, wallCol: wc, wallStyle: ws, vBase: y1, pitch: rf.style === 10 ? 0.52 : 0.42 + R() * 0.12, eave: 11 + R() * 4, ground: -4 };
    const kind = rf.style === 10 ? (R() < 0.6 ? 'hip' : 'gable') : R() < 0.45 ? 'hip' : 'gable';
    if (full) roof(kind, 0, 0, w, d, y3, w >= d, roofCfg);
    else {
      roof(kind, ox2, oz2, w2, d2, y3, w2 >= d2, roofCfg);
      // the first storey's exposed top: flat roofing, then either a lean-to along the front or a
      // roof balcony with railings, laundry and an AC unit
      const fz = oz2 + d2 / 2, rest = d / 2 - fz;
      S.color(0x8f918d); S.seed = [R(), 0, 0, 0];
      S.qn([-w / 2, y2 + 0.2, d / 2], [w / 2, y2 + 0.2, d / 2], [w / 2, y2 + 0.2, -d / 2], [-w / 2, y2 + 0.2, -d / 2], [0, 1, 0], [0, 0, 0, 4], [w, 0, 0, 4], [w, d, 0, 4], [0, d, 0, 4]);
      if (rest > 12 && R() < 0.45) roof('lean', 0, fz + rest / 2, w, rest, y2, true, { ...roofCfg, style: rf.style === 10 ? 10 : 11, pitch: 0.3, eave: 10 });
      else if (rest > 12) {
        const rt = tileUV(R() < 0.55 ? TILE.railBars : TILE.railGlass);
        D.seed = [0, 0, 0, 0];
        D.decal(-w / 2, d / 2, w / 2, d / 2, 1.5, w - 1.5, y2, y2 + 21, rt, 0.8);
        D.decal(w / 2, d / 2, w / 2, fz, 1.5, rest, y2, y2 + 21, rt, 0.8);
        D.decal(-w / 2, fz, -w / 2, d / 2, 0, rest - 1.5, y2, y2 + 21, rt, 0.8);
        S.color(0xc9cccf); S.seed = [0, 0, 0, 0];
        S.wbox(-w / 2, d / 2, 1, 0, -1, w + 1, -1, 1.6, y2 + 20.5, y2 + 22.5);
        if (R() < 0.75) D.decal(-w / 2, fz, w / 2, fz, w * 0.2, w * 0.2 + Math.min(70, w2 * 0.6), y2 + 12, y2 + 42, tileUV(TILE.laundry), 9);
        else D.decal(-w / 2, d / 2, w / 2, d / 2, w * 0.3, w * 0.55, y2 + 6, y2 + 22, tileUV(TILE.futon), 1.6);
        acUnit(ox2 - w2 / 2, fz, 1, 0, 6, 2, y2 + 0.2);
      }
    }
    // an AC unit on the ground by the side wall
    acUnit(w / 2, d / 2 - 30, 0, -1, 0, 0.5, y1 - 4);
    return { w, d };
  }

  // ---------------- an apartment block (マンション) ----------------
  function apartment(x, y, z, ry, o = {}) {
    const nf = o.floors ?? 4, w = o.w ?? 380, d = o.d ?? 200, FA = 58;
    const H = nf * FA + 8;
    const wc = o.col ?? pick([0xe8e1d3, 0xdcd5c8, 0xd2c6b5, 0xe4e6e2]);
    S.at(x, y, z, ry); D.at(x, y, z, ry);
    S.color(wc); S.seed = [R(), 0, 0, 0];
    S.box(0, -6, 0, w, H + 6, d, { style: o.style ?? 3, c: 1.5, vBase: 0 });
    // parapet ring and roof deck
    S.color(0xc9c4b8);
    S.wbox(-w / 2, d / 2, 1, 0, 0, w, -4, 0, H, H + 6, 'ftk');
    S.wbox(w / 2, -d / 2, -1, 0, 0, w, -4, 0, H, H + 6, 'ftk');
    S.wbox(w / 2, d / 2, 0, -1, 0, d, -4, 0, H, H + 6, 'ftk');
    S.wbox(-w / 2, -d / 2, 0, 1, 0, d, -4, 0, H, H + 6, 'ftk');
    // balconies on the front, one per unit per floor
    const units = Math.max(2, Math.round(w / 95)), uw = w / units;
    for (let f = 0; f < nf; f++) {
      const yb = 6 + f * FA;
      S.color(0xd8d4cb); S.seed = [0, 0, 0, 0];
      S.wbox(-w / 2, d / 2, 1, 0, 2, w - 2, 0, 24, yb - 2, yb + 1.5);
      D.seed = [0, 0, 0, 0];
      D.decal(-w / 2, d / 2, w / 2, d / 2, 2, w - 2, yb + 1.5, yb + 23, tileUV(o.rail ?? TILE.railGlass), 24.4);
      for (let u = 0; u <= units; u++) { S.color(0xe9e6e0); S.wbox(-w / 2 + Math.min(w - 2, Math.max(1, u * uw)) - 0.8, d / 2, 1, 0, 0, 1.6, 0, 24, yb + 1.5, yb + FA - 6); }
      for (let u = 0; u < units; u++) {
        const u0 = u * uw;
        D.seed = [R() < 0.62 ? 1 : 0, 0, 0, 0];
        D.decal(-w / 2, d / 2, w / 2, d / 2, u0 + uw * 0.18, u0 + uw * 0.72, yb + 1.5, yb + 43, tileUV(R() < 0.5 ? TILE.tall0 : TILE.tall1), 0.7);
        acUnit(-w / 2 + u0 + uw * 0.76, d / 2, 1, 0, 0, 4, yb + 1.5);
        if (R() < 0.45) D.decal(-w / 2, d / 2, w / 2, d / 2, u0 + uw * 0.15, u0 + uw * 0.65, yb + 16, yb + 44, tileUV(TILE.laundry), 12);
      }
    }
    // side walls: small windows
    fenestrate(w / 2, d / 2, w / 2, -d / 2, 6, nf, { slot: 50, skip: 0.3 });
    fenestrate(-w / 2, -d / 2, -w / 2, d / 2, 6, nf, { slot: 50, skip: 0.3 });
    // stair core at one end
    const sx = (o.stairSide ?? 1) * (w / 2 + 22);
    S.color(0xcfcac0); S.seed = [R(), 0, 0, 0];
    S.box(sx, -6, -d * 0.1, 44, H + 26, 50, { style: 4, c: 1 });
    D.seed = [1, 0, 0, 0];
    for (let f = 0; f < nf; f++) D.decal(sx - 12, -d * 0.1 + 25, sx + 12, -d * 0.1 + 25, 6, 18, 14 + f * FA, 50 + f * FA, tileUV(TILE.stair), 0.7);
    // roof: elevated water tank, penthouse, TV aerials
    S.color(0xd9d6cf); S.box(-w * 0.2, H, -d * 0.15, 40, 26, 40, { style: 4, c: 1 });
    S.color(0x7f858a);
    for (const [lx, lz] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) S.cyl([w * 0.22 + lx, H, lz], [w * 0.22 + lx, H + 26, lz], 1.1, 1.1, 4);
    S.color(0xe2ded2); S.cyl([w * 0.22, H + 26, 0], [w * 0.22, H + 52, 0], 22, 22, 12, true);
    S.color(0xa7aaa8); S.cyl([w * 0.22, H + 52, 0], [w * 0.22, H + 53.5, 0], 18, 8, 12, true);
    for (const ax of [-w * 0.38, -w * 0.05]) {
      S.color(0x6f7378);
      S.cyl([ax, H, 10], [ax, H + 60, 10], 0.7, 0.5, 4);
      for (let k = 0; k < 3; k++) { const yy = H + 42 + k * 7; S.cyl([ax - 18 + k * 3, yy, 10], [ax + 18 - k * 3, yy, 10], 0.35, 0.35, 3); for (let j = 0; j < 6; j++) S.cyl([ax - 15 + j * 6, yy, 4], [ax - 15 + j * 6, yy, 16], 0.25, 0.25, 3); }
    }
  }

  // ---------------- the corner shop ----------------
  function shop(x, y, z, ry) {
    const w = 170, d = 150;
    S.at(x, y, z, ry); D.at(x, y, z, ry);
    S.color(0xe6dccb); S.seed = [R(), 2 * FH - 6, 0, 0];
    S.box(0, 0, 0, w, 2 * FH + 10, d, { style: 2, c: 1.2 });
    S.color(0xbdb6a8); S.wbox(-w / 2, d / 2, 1, 0, 0, w, -3, 0, 2 * FH + 10, 2 * FH + 15, 'ftk');
    D.seed = [2, 0, 0, 0];
    D.decal(-w / 2, d / 2, w / 2, d / 2, 8, w * 0.55, 0, 48, tileUV(TILE.shopLit), 0.7);
    D.seed = [0, 0, 0, 0];
    D.decal(-w / 2, d / 2, w / 2, d / 2, w * 0.6, w - 8, 0, 48, tileUV(TILE.shopShut), 0.7);
    // striped awning
    S.color(0x2f7d55); S.seed = [0, 0, 0, 0];
    S.qn([-w / 2 + 6, 52, d / 2 + 22], [w * 0.05, 52, d / 2 + 22], [w * 0.05, 62, d / 2], [-w / 2 + 6, 62, d / 2], [0, 1, 0.6], [0, 0, 0, 24], [w * 0.55, 0, 0, 24], [w * 0.55, 1, 0, 24], [0, 1, 0, 24]);
    fenestrate(-w / 2, d / 2, w / 2, d / 2, FH + 4, 1, { slot: 55, skip: 0.1 });
    fenestrate(w / 2, d / 2, w / 2, -d / 2, 4, 2, { slot: 55 });
    // vertical sign on the corner
    S.color(0xe8e8e4); S.wbox(w / 2, d / 2, 0, -1, -3, 3, 0, 22, 40, 100);
    D.seed = [2, 0, 0, 0];
    const sgn = (u0) => { const P = (o, yy) => [w / 2 + o, yy, d / 2 - u0]; D.quadUV(P(0.3, 40), P(22.3, 40), P(22.3, 100), P(0.3, 100), tileUV(TILE.signTabako)); };
    sgn(-3.3);
    D.quadUV([w / 2 + 22.3, 40, d / 2 - 3.3], [w / 2 + 0.3, 40, d / 2 - 3.3], [w / 2 + 0.3, 100, d / 2 - 3.3], [w / 2 + 22.3, 100, d / 2 - 3.3], tileUV(TILE.signTabako));
    // two vending machines and the recycle bins by the road
    const vx = [w / 2 - 70, w / 2 - 48];
    vx.forEach((vv, i) => {
      S.color(i ? 0x2f6db5 : 0xd63a35); S.seed = [0, 0, 0, 0];
      S.box(vv, 0, d / 2 + 14, 21, 37, 15, { c: 0.6 });
      D.seed = [2, 0, 0, 0];
      D.quadUV([vv - 10.5, 1, d / 2 + 21.7], [vv + 10.5, 1, d / 2 + 21.7], [vv + 10.5, 36, d / 2 + 21.7], [vv - 10.5, 36, d / 2 + 21.7], tileUV(i ? TILE.vendB : TILE.vendR));
      glows.push({ p: D.tf([vv, 22, d / 2 + 30]), s: 70, c: [0.75, 0.88, 1.0], k: 2 });
    });
    S.color(0x3f4a5c); S.box(w / 2 - 28, 0, d / 2 + 16, 14, 16, 10, { c: 0.5 });
    D.seed = [0, 0, 0, 0];
    D.quadUV([w / 2 - 35, 0.5, d / 2 + 21.3], [w / 2 - 21, 0.5, d / 2 + 21.3], [w / 2 - 21, 16, d / 2 + 21.3], [w / 2 - 35, 16, d / 2 + 21.3], tileUV(TILE.bins));
    acUnit(-w / 2, -d / 2 + 20, 0, 1, 0, 0.5, 0);
  }

  // ---------------- ground: apron, street, ditch, terraces, retaining walls, the slope ----------------
  const Y1 = STREET_Y, Y2 = STREET_Y - 42, Y3 = STREET_Y - 86;
  // the band must end before the far city's miniature begins (world z ≈ −690): any near-band point
  // farther than that would sit under the far city's ground plane
  const ZR0 = -40, ZR1 = -150, ZD = -158, ZW1 = -405, ZW2 = -592, ZE = -680;
  const XG = 2200;
  S.at(0, 0, 0, 0); D.at(0, 0, 0, 0);
  const ground = (x0, x1, z0, z1, y, col, st, seed = [R(), 0, 0, 0]) => {
    S.color(col); S.seed = seed;
    S.qn([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], [x0, z0, 0, st], [x1, z0, 0, st], [x1, z1, 0, st], [x0, z1, 0, st]);
  };
  ground(-XG, XG, -3, ZR0, Y1, 0xaaa79e, 21, [R(), 0, 60, 30]);
  ground(-XG, XG, ZR0, ZR1, Y1, 0x5c5f67, 20);
  S.color(0xf2f0ea); S.seed = [0, 0, 0, 0];
  for (const zz of [ZR0 - 5, ZR1 + 6]) S.qn([-XG, Y1 + 0.3, zz], [XG, Y1 + 0.3, zz], [XG, Y1 + 0.3, zz - 3], [-XG, Y1 + 0.3, zz - 3], [0, 1, 0]);
  ground(-XG, XG, ZR1, ZD, Y1 + 0.5, 0x9c9b95, 21, [R(), 0, 10, 100]);
  S.color(0x8a8780); S.qn([-XG, Y1 - 4, ZR1], [XG, Y1 - 4, ZR1], [XG, Y1 + 0.5, ZR1], [-XG, Y1 + 0.5, ZR1], [0, 0, 1]);
  ground(-XG, XG, ZD, ZW1, Y1, 0xa49e90, 23);
  ground(-XG, XG, ZW1, ZW2, Y2, 0xa09a8c, 23);
  ground(-XG, XG, ZW2, ZE, Y3, 0x58683f, 22);
  // the hillside falling away to the plain
  S.color(0x4d5d3c); S.seed = [R(), 0, 0, 0];
  S.qn([-XG * 1.6, Y3, ZE], [XG * 1.6, Y3, ZE], [XG * 1.6, -760, -2600], [-XG * 1.6, -760, -2600], [0, 1, 0.3], [-XG, ZE, 0, 22], [XG, ZE, 0, 22], [XG, -2600, 0, 22], [-XG, -2600, 0, 22]);
  // retaining walls (stone), with a fence on the upper edge
  for (const [zz, yt, yb] of [[ZW1, Y1, Y2], [ZW2, Y2, Y3]]) {
    S.color(0x8e8a80); S.seed = [R(), 0, 0, 0];
    S.qn([-XG, yb, zz], [XG, yb, zz], [XG, yt, zz], [-XG, yt, zz], [0, 0, 1], [0, 0, 0, 6], [2 * XG, 0, 0, 6], [2 * XG, yt - yb, 0, 6], [0, yt - yb, 0, 6]);
    S.color(0xb8b4aa); S.wbox(-XG, zz, 1, 0, 0, 2 * XG, -4, 0.5, yt, yt + 3);
    S.color(0x6f767a);
    for (let x = -XG; x < XG; x += 40) S.cyl([x, yt, zz - 2], [x, yt + 22, zz - 2], 0.6, 0.6, 4);
    for (const hh of [10, 21]) S.cyl([-XG, yt + hh, zz - 2], [XG, yt + hh, zz - 2], 0.45, 0.45, 4);
  }
  // street furniture: a curve mirror and a stop sign by the road
  S.color(0xd9772f); S.seed = [0, 0, 0, 0];
  S.cyl([-118, Y1, ZR1 - 4], [-118, Y1 + 62, ZR1 - 4], 1.2, 1.2, 6);
  D.seed = [0, 0, 0, 0];
  {
    // the round mirror (a disc mapped onto the tile's circle) with its dark back
    const [u0, v0, u1, v1] = tileUV(TILE.mirror), uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, ur = (u1 - u0) * 0.48, vr = (v1 - v0) * 0.48;
    const cx = -118, cy = Y1 + 68, cz = ZR1 - 2, r = 12;
    S.color(0x4a4d52); S.seed = [0, 0, 0, 0];
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2, b = ((k + 1) / 20) * Math.PI * 2;
      D.tri([cx, cy, cz], [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz], [cx + Math.cos(b) * r, cy + Math.sin(b) * r, cz], null, null, null, [uc, vc], [uc + Math.cos(a) * ur, vc + Math.sin(a) * vr], [uc + Math.cos(b) * ur, vc + Math.sin(b) * vr]);
      S.tri([cx, cy, cz - 1.2], [cx + Math.cos(b) * r, cy + Math.sin(b) * r, cz - 1.2], [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz - 1.2]);
    }
  }
  S.color(0x8c9196); S.cyl([96, Y1, ZR1 - 4], [96, Y1 + 50, ZR1 - 4], 0.9, 0.9, 6);
  {
    const [u0, v0, u1, v1] = tileUV(TILE.stop), V = (y) => v1 - y * (v1 - v0), U2 = (x) => u0 + x * (u1 - u0);
    D.tri([84, Y1 + 63, ZR1 - 3], [96, Y1 + 42, ZR1 - 3], [108, Y1 + 63, ZR1 - 3], null, null, null, [U2(0.02), V(0.08)], [U2(0.5), V(0.95)], [U2(0.98), V(0.08)]);
    S.color(0x8c9196); S.tri([84, Y1 + 63, ZR1 - 3.8], [108, Y1 + 63, ZR1 - 3.8], [96, Y1 + 42, ZR1 - 3.8]);
  }

  // ---------------- row 1: across the street ----------------
  const blockWall = (x0, x1, zz, y, h = 24, gap = null) => {
    S.at(0, 0, 0, 0); S.color(0xb4b0a6); S.seed = [R(), 0, 0, 0];
    const seg = (a, b) => { if (b - a < 4) return; S.wbox(a, zz, 1, 0, 0, b - a, -4, 0, y, y + h, 'ftlrk'); S.color(0xc9c5bb); S.wbox(a, zz, 1, 0, -0.5, b - a + 0.5, -4.6, 0.6, y + h, y + h + 2); S.color(0xb4b0a6); };
    if (gap) { seg(x0, gap[0]); seg(gap[1], x1); } else seg(x0, x1);
  };
  let x = -1050;
  let lot = 0;
  while (x < 1050) {
    const lw = 220 + R() * 70;
    const cx = x + lw / 2;
    const zLot = ZD - 8;
    if (lot === 4) shop(cx, Y1, zLot - 95, (R() - 0.5) * 0.03);
    else if (lot === 6) {
      // a little coin-parking lot with a car-shaped nothing: just lines and a pay machine
      S.at(0, 0, 0, 0); S.color(0x5e6168); S.seed = [R(), 0, 0, 0];
      S.qn([x + 6, Y1 + 0.4, zLot], [x + lw - 6, Y1 + 0.4, zLot], [x + lw - 6, Y1 + 0.4, zLot - 220], [x + 6, Y1 + 0.4, zLot - 220], [0, 1, 0], [0, 0, 0, 20], [lw, 0, 0, 20], [lw, 220, 0, 20], [0, 220, 0, 20]);
      S.color(0xeeeeea); for (let k = 0; k <= 3; k++) S.qn([x + 10 + k * (lw - 20) / 3, Y1 + 0.7, zLot - 20], [x + 12 + k * (lw - 20) / 3, Y1 + 0.7, zLot - 20], [x + 12 + k * (lw - 20) / 3, Y1 + 0.7, zLot - 120], [x + 10 + k * (lw - 20) / 3, Y1 + 0.7, zLot - 120], [0, 1, 0]);
      FO.tree(cx + 40, Y1, zLot - 190, { type: 'zelkova', h: 170, col: pick(leafCols) });
    } else {
      const hz = zLot - 40 - R() * 30;
      const hh = house(cx + (R() - 0.5) * 30, Y1, hz - 72, (R() - 0.5) * 0.06, { d: 140 + R() * 25 });
      const gx0 = cx - 30, gx1 = cx + 30;
      S.at(0, 0, 0, 0); S.seed = [R(), 0, 30, 24];
      S.color(0xb8b5ad); S.qn([gx0, Y1 + 0.5, zLot], [gx1, Y1 + 0.5, zLot], [gx1, Y1 + 0.5, hz - 72 + 70], [gx0, Y1 + 0.5, hz - 72 + 70], [0, 1, 0], [gx0, zLot, 0, 21], [gx1, zLot, 0, 21], [gx1, hz, 0, 21], [gx0, hz, 0, 21]);
      S.color(0x6f7f4f); S.seed = [R(), 0, 0, 0];
      for (const [a0, a1] of [[x + 4, gx0 - 2], [gx1 + 2, x + lw - 4]]) if (a1 - a0 > 8) S.qn([a0, Y1 + 0.45, zLot - 2], [a1, Y1 + 0.45, zLot - 2], [a1, Y1 + 0.45, zLot - 34], [a0, Y1 + 0.45, zLot - 34], [0, 1, 0], [a0, zLot, 0, 22], [a1, zLot, 0, 22], [a1, zLot - 34, 0, 22], [a0, zLot - 34, 0, 22]);
      if (R() < 0.6) blockWall(x + 4, x + lw - 4, zLot, Y1, 22, [gx0, gx1]);
      else { S.at(0, 0, 0, 0); FO.hedge(x + 8, zLot - 4, gx0, zLot - 4, Y1, 26, 12, { col: pick(leafCols) }); FO.hedge(gx1, zLot - 4, x + lw - 8, zLot - 4, Y1, 26, 12, { col: pick(leafCols) }); }
      // a garden tree / shrubs at the side
      if (R() < 0.7) FO.tree(x + 30 + R() * 30, Y1, zLot - 30 - R() * 40, { type: pick(['maple', 'cherry', 'zelkova']), h: 90 + R() * 60, col: pick(leafCols) });
      if (R() < 0.8) FO.bush(x + lw - 30, Y1, zLot - 16, 10 + R() * 6, { col: pick(leafCols) });
      FO.bush(cx - 40 + R() * 80, Y1, zLot - 30 - R() * 10, 7 + R() * 4, { col: pick(leafCols), k: 2 });
    }
    x += lw + 10;
    lot++;
  }

  // ---------------- row 2: one terrace down ----------------
  x = -1500;
  lot = 0;
  while (x < 1500) {
    const lw = 220 + R() * 90;
    const cx = x + lw / 2;
    const zz = ZW1 - 22;
    if (lot === 7 || lot === 2) {
      apartment(cx + 60, Y2, -505, (R() - 0.5) * 0.06, { floors: lot === 7 ? 4 : 3, w: 330 + R() * 60, d: 150, stairSide: lot === 7 ? 1 : -1, rail: lot === 7 ? TILE.railGlass : TILE.railBars });
      x += 200;
    } else if (lot === 5) {
      // an old camphor in a small shrine-like grove
      FO.tree(cx, Y2, zz - 80, { type: 'camphor', h: 250, col: [0.11, 0.24, 0.08] });
      FO.bush(cx - 60, Y2, zz - 40, 16, { col: pick(leafCols) });
    } else {
      house(cx + (R() - 0.5) * 30, Y2, -500 + (R() - 0.5) * 14, (R() - 0.5) * 0.18, { d: 125 + R() * 20 });
      S.at(0, 0, 0, 0); S.color(0x6c7c4c); S.seed = [R(), 0, 0, 0];
      S.qn([x + 6, Y2 + 0.4, zz - 4], [x + lw - 6, Y2 + 0.4, zz - 4], [x + lw - 6, Y2 + 0.4, zz - 26], [x + 6, Y2 + 0.4, zz - 26], [0, 1, 0], [x, zz, 0, 22], [x + lw, zz, 0, 22], [x + lw, zz - 22, 0, 22], [x, zz - 22, 0, 22]);
      if (R() < 0.6) FO.tree(x + 30, Y2, zz - 20, { type: pick(['maple', 'zelkova', 'cypress']), h: 100 + R() * 70, col: pick(leafCols) });
      FO.hedge(x + 10, zz, x + lw - 10, zz, Y2, 22, 10, { col: pick(leafCols) });
    }
    x += lw + 12;
    lot++;
  }

  // ---------------- the hill edge: tree line, hedges, a few low roofs ----------------
  // the tree line has to close the band between the terraces and the far city's first roofs
  // (≈ 6° below the eye): a continuous canopy, with taller crowns breaking the skyline
  S.at(0, 0, 0, 0); S.color(0x587347); S.seed = [R(), 0, 0, 0];
  // a dark wooded backdrop whose top meets the far city's front edge (y −70 at z ≈ −690), so no
  // sky ever shows between the tree line and the plain, whatever the camera height
  S.qn([-2600, -760, ZE - 8], [2600, -760, ZE - 8], [2600, -70.5, ZE - 8], [-2600, -70.5, ZE - 8], [0, 0, 1], [0, 0, 0, 22], [5200, 0, 0, 22], [5200, 690, 0, 22], [0, 690, 0, 22]);
  // canopy crowns sit just under the far city's first roofs (≈ 6.4° below the eye at the hill edge)
  // so the plain, the railway and the train stay in view above them; the band rises off-centre
  const ridge = (x, k) => 206 + 6 * Math.sin(x * 0.006 + k) + 6 * Math.sin(x * 0.017 + 2 * k) + 4 * Math.sin(x * 0.041 + k) + Math.min(70, Math.max(0, Math.abs(x) - 650) * 0.12);
  FO.canopy(-2500, 2500, ZE + 4, Y3, (x) => Y3 + ridge(x, 1.3), { cols: leafCols, r: 50 });
  FO.canopy(-2500, 2500, ZE + 40, Y3, (x) => Y3 + ridge(x, 4.1) - 22, { cols: leafCols, r: 46 });
  for (let i = 0; i < 52; i++) {
    const tx = -2300 + (i + R() * 0.8) * 90;
    const zz = ZW2 - 14 - R() * 70;
    const side = Math.min(1, Math.abs(tx) / 900);
    const ty = pick(['zelkova', 'camphor', 'zelkova', 'cypress', 'cherry', 'camphor']);
    const hh = (ty === 'cypress' ? 165 : 150) + R() * 45 + side * side * 170;
    FO.tree(tx, Y3, zz, { type: ty, h: hh, col: pick(leafCols) });
  }
  for (let i = 0; i < 34; i++) FO.bush(-2100 + i * 125 + R() * 60, Y3, ZW2 - 10 - R() * 12, 14 + R() * 10, { col: pick(leafCols), k: 3 });

  // ---------------- utility poles, their wires, LED street lamps ----------------
  const poleM = Cel(0x8c8a86, { tex: 'concrete', texAmt: 0.04, rim: 0.5 });
  const metalM = Cel(0x5d6166, { rim: 0.4, spec: 0.3, specSize: 0.05 });
  const wireM = new THREE.MeshBasicMaterial({ color: 0x2b2a35 });
  const tops = [];
  for (const [px, pz] of [[-140, -48], [210, -52]]) {
    const H = 250;
    mesh(new THREE.CylinderGeometry(3.0, 4.4, H, 12), poleM, parent, [px, Y1 + H / 2, pz], [0, 0, 0], { line: 0.5, cast: false });
    mesh(new THREE.BoxGeometry(70, 3, 4), metalM, parent, [px, Y1 + H - 18, pz], [0, 0, 0], { line: 0.5, cast: false });
    mesh(new THREE.BoxGeometry(50, 3, 4), metalM, parent, [px, Y1 + H - 40, pz], [0, 0, 0], { line: 0.5, cast: false });
    for (const k of [-1, 1]) for (const yy of [H - 16, H - 38]) mesh(new THREE.CylinderGeometry(1.4, 1.8, 4, 8), Cel(0xe8e4dc, { rim: 0.3 }), parent, [px + k * 24, Y1 + yy + 2, pz], [0, 0, 0], { line: 0.4, cast: false });
    mesh(new THREE.CylinderGeometry(8, 8, 22, 14), Cel(0x9aa0a4, { rim: 0.5 }), parent, [px + 12, Y1 + H - 70, pz + 6], [0, 0, 0], { line: 0.5, cast: false });
    mesh(new THREE.BoxGeometry(2, 30, 2), metalM, parent, [px + 5, Y1 + H - 70, pz + 4], [0, 0, 0], { line: 0.4, cast: false });
    // step bolts and a yellow/black guard band
    for (let k = 0; k < 10; k++) mesh(new THREE.CylinderGeometry(0.5, 0.5, 9, 4), metalM, parent, [px, Y1 + 90 + k * 14, pz], [0, (k % 2) * Math.PI / 2, Math.PI / 2], { line: 0, cast: false });
    mesh(new THREE.CylinderGeometry(4.6, 4.6, 30, 12, 1, true), Cel(0xe8c23a, { rim: 0.3 }), parent, [px, Y1 + 15, pz], [0, 0, 0], { line: 0.3, cast: false });
    // the lamp: a curved arm out over the road and a slim LED head
    mesh(tubeGeo([[px, Y1 + 146, pz - 3], [px, Y1 + 154, pz - 14], [px, Y1 + 157, pz - 30]], 0.9, 12, 5), metalM, parent, [0, 0, 0], [0, 0, 0], { line: 0.4, cast: false });
    mesh(new THREE.BoxGeometry(6, 2.2, 16), metalM, parent, [px, Y1 + 157, pz - 36], [0, 0, 0], { line: 0.4, cast: false });
    S.at(0, 0, 0, 0); D.at(0, 0, 0, 0); D.seed = [3, 0, 0, 0];
    D.quadUV([px + 2.5, Y1 + 155.8, pz - 29], [px - 2.5, Y1 + 155.8, pz - 29], [px - 2.5, Y1 + 155.8, pz - 43], [px + 2.5, Y1 + 155.8, pz - 43], tileUV(TILE.ledHead));
    glows.push({ p: [px, Y1 + 153, pz - 36], s: 46, c: [0.8, 0.9, 1.0], k: 1 });
    tops.push([px, Y1 + H, pz]);
  }
  const wire = (a, b, sag, r = 0.2) => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
    }
    const m = mesh(tubeGeo(pts, r, 48, 4), wireM, parent, [0, 0, 0], [0, 0, 0], { cast: false, recv: false, line: 0 });
    m.layers.set(1);
  };
  for (let j = 0; j < 3; j++) {
    const dy = -18 - (j % 2) * 26, dx = (j - 1) * 24;
    const A = [tops[0][0] + dx, tops[0][1] + dy, tops[0][2]], B = [tops[1][0] + dx, tops[1][1] + dy, tops[1][2]];
    wire(A, B, 22 + j * 2);
    wire([A[0] - 900, A[1] - 10, A[2] - 40], A, 60 + j * 6);
    wire(B, [B[0] + 900, B[1] - 6, B[2] - 50], 70 + j * 5);
  }
  // the thick communication cable a little lower, and the drops to our building
  wire([tops[0][0] - 900, tops[0][1] - 75, tops[0][2] - 30], [tops[0][0], tops[0][1] - 70, tops[0][2]], 40, 0.6);
  wire([tops[0][0], tops[0][1] - 70, tops[0][2]], [tops[1][0], tops[1][1] - 70, tops[1][2]], 16, 0.6);
  wire([tops[1][0], tops[1][1] - 70, tops[1][2]], [tops[1][0] + 900, tops[1][1] - 80, tops[1][2] - 40], 45, 0.6);
  wire([tops[0][0] + 10, tops[0][1] - 60, tops[0][2]], [-30, 18, -3.2], 14, 0.14);
  wire([tops[1][0] - 10, tops[1][1] - 60, tops[1][2]], [40, 22, -3.2], 16, 0.14);

  // ---------------- build ----------------
  const solid = new THREE.Mesh(S.geometry(), solidMaterial());
  solid.userData.line = 0; solid.castShadow = false; solid.receiveShadow = true;
  parent.add(solid);
  const decal = new THREE.Mesh(D.geometry(), decalMaterial(glowU));
  decal.userData.line = 0; decal.castShadow = false; decal.receiveShadow = false;
  parent.add(decal);
  const fol = FO.build(parent);
  const glow = glowLayer(glows, U);
  parent.add(glow);
  return {
    solid, decal, fol, glows, glow,
    stats: { solidTris: S.count / 3, decalTris: D.count / 3, cards: fol.count },
    update(t) { glowU.value = U.uNight.value; DIM.value = 1 - 0.62 * U.uNight.value; },
    addGlow: (g) => glows.push(g),
  };
}
