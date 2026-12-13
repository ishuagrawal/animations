// Hand-drawn facade atlas. Eight kinds of wall, each a 16 m x 16 m tile painted with real
// detail (frames, blinds, balconies, pipes, fire escapes, signs). Channels carry meaning,
// not colour, so each district can print the same walls in its own inks:
//   R wall value (drawn linework)   G light inside a window   B window id   A neon / sign
import * as THREE from 'three';
import { custom } from '../gfx/materials.js';
import { rng } from '../core/util.js';

const S = 512;                 // 32 px per metre

function layer(style, seed) {
  const r = rng(seed);
  const a = document.createElement('canvas'); a.width = a.height = S;
  const n = document.createElement('canvas'); n.width = n.height = S;
  const g = a.getContext('2d', { willReadFrequently: true }), ng = n.getContext('2d', { willReadFrequently: true });
  ng.fillStyle = '#000'; ng.fillRect(0, 0, S, S);
  const wall = (v, x, y, w, h) => { g.fillStyle = `rgb(${v},0,0)`; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const glass = (light, id, x, y, w, h) => { g.fillStyle = `rgb(90,${light},${id})`; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const neonRect = (v, x, y, w, h) => { ng.fillStyle = `rgb(${v},${v},${v})`; ng.fillRect(x | 0, y | 0, w | 0, h | 0); };
  // a lit room: gradient, blinds, curtain, sometimes somebody standing in it
  const room = (x, y, w, h) => {
    const id = 1 + Math.floor(r() * 254);
    glass(215, id, x, y, w, h);
    glass(255, id, x, y + h * .12, w, h * .3);
    glass(150, id, x, y + h * .72, w, h * .28);
    const k = r();
    if (k < .3) for (let yy = y + 2; yy < y + h * r.range(.3, .8); yy += 5) glass(110, id, x, yy, w, 2);
    else if (k < .45) glass(120, id, x + (r() < .5 ? 0 : w * .65), y, w * .35, h);
    else if (k < .55) { glass(60, id, x + w * .4, y + h * .45, w * .2, h * .55); glass(60, id, x + w * .43, y + h * .3, w * .14, w * .16); }
    else if (k < .68) { glass(80, id, x + w * .1, y + h * .62, w * .8, 4); glass(70, id, x + w * .2, y + h * .4, w * .28, h * .22); }
  };
  wall(118, 0, 0, S, S);
  for (let i = 0; i < 700; i++) wall(Math.floor(100 + r() * 42), r() * S, r() * S, 2 + r() * 12, 1 + r() * 3);

  if (style === 0) {            // curtain wall
    for (let y = 0; y < S; y += 64) {
      for (let x = 0; x < S; x += 32) room(x + 3, y + 9, 27, 50);
      wall(215, 0, y, S, 6); wall(30, 0, y + 6, S, 3);
    }
    for (let x = 0; x < S; x += 32) { wall(190, x, 0, 2, S); wall(45, x + 2, 0, 1, S); }
    for (let x = 0; x < S; x += 128) wall(225, x, 0, 6, S);
  } else if (style === 1) {     // flats with balconies and air conditioners
    for (let y = 0; y < S; y += 96) {
      for (let x = 8; x < S; x += 64) {
        wall(205, x - 3, y + 14, 50, 62); wall(40, x, y + 17, 44, 56);
        room(x + 2, y + 19, 19, 52); room(x + 23, y + 19, 19, 52);
        wall(225, x - 6, y + 76, 56, 5); wall(35, x - 4, y + 81, 54, 4);
        if (r() < .35) { wall(170, x + 6, y + 82, 28, 13); for (let k = 0; k < 6; k++) wall(55, x + 9 + k * 4, y + 85, 2, 8); }
        if (r() < .3) for (let k = 0; k < 7; k++) wall(r() < .5 ? 70 : 150, x + r() * 40, y + 62 + r() * 10, 5, 7);
      }
      if (r() < .55) { const x0 = Math.floor(r() * 4) * 128; wall(220, x0, y + 56, 128, 3); for (let k = x0; k < x0 + 128; k += 9) wall(200, k, y + 56, 2, 26); wall(230, x0, y + 82, 128, 6); }
      wall(170, 0, y, S, 3);
    }
    for (let x = 0; x < S; x += 192) { wall(180, x + 56, 0, 5, S); wall(40, x + 61, 0, 3, S); }
  } else if (style === 2) {     // ribbon windows and deep ledges
    for (let y = 0; y < S; y += 80) {
      for (let x = 0; x < S; x += 24) room(x + 1, y + 20, 22, 38);
      wall(232, 0, y + 8, S, 9); wall(25, 0, y + 17, S, 4); wall(200, 0, y + 59, S, 4); wall(45, 0, y + 63, S, 3);
      for (let x = 0; x < S; x += 96) { wall(55, x + r() * 60, y + 68, 26, 9); wall(190, x + 8, y + 2, 40, 3); }
    }
    for (let x = 0; x < S; x += 96) wall(180, x, 0, 4, S);
  } else if (style === 3) {     // plant wall: ducts, pipes, louvres
    for (let y = 0; y < S; y += 128) { wall(60, 0, y, S, 3); wall(165, 0, y + 3, S, 2); }
    for (let x = 0; x < S; x += 128) wall(60, x, 0, 3, S);
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(r() * 15) * 32 + 6, y = Math.floor(r() * 7) * 64 + 8;
      if (r() < .5) { wall(80, x, y, 52, 40); for (let k = 3; k < 38; k += 6) wall(205, x + 3, y + k, 46, 3); }
      else { room(x + 4, y + 4, 22, 28); wall(210, x, y + 34, 32, 4); }
    }
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(r() * 16) * 32, w = 6 + Math.floor(r() * 3) * 4;
      wall(190, x, 0, w, S); wall(235, x + 1, 0, 2, S); wall(35, x + w, 0, 4, S);
      for (let y = r() * 60; y < S; y += 76) wall(215, x - 3, y, w + 6, 6);
    }
    for (let i = 0; i < 4; i++) { const y = Math.floor(r() * 8) * 64 + 40; wall(200, 0, y, S, 11); wall(240, 0, y + 1, S, 2); wall(30, 0, y + 11, S, 4); }
    for (let i = 0; i < 5; i++) neonRect(150, r() * 480, r() * 480, 8, 8);
  } else if (style === 4) {     // signboard street wall
    for (let y = 0; y < S; y += 96) for (let x = 8; x < S; x += 56) { wall(190, x - 2, y + 20, 38, 54); room(x, y + 22, 34, 50); }
    for (let i = 0; i < 7; i++) {
      const x = Math.floor(r() * 15) * 32 + 4, y = Math.floor(r() * 4) * 96, h = 96 + Math.floor(r() * 3) * 48, id = 1 + Math.floor(r() * 254);
      glass(40, id, x, y + 8, 30, h); wall(225, x - 3, y + 5, 36, 3); wall(225, x - 3, y + h + 8, 36, 3);
      neonRect(255, x, y + 8, 30, 3); neonRect(255, x, y + h + 5, 30, 3); neonRect(255, x, y + 8, 3, h); neonRect(255, x + 27, y + 8, 3, h);
      for (let k = y + 18; k < y + h - 14; k += 24) for (let m = 0; m < 5; m++) neonRect(240, x + 7 + (r() < .5 ? 0 : 8), k + m * 4, 8 + r() * 8, 3);
    }
    for (let i = 0; i < 3; i++) {
      const y = Math.floor(r() * 5) * 96 + 76, x = r() * 280;
      neonRect(120, x, y, 200, 18);
      for (let k = x + 10; k < x + 190; k += 17) neonRect(0, k, y + 4 + r() * 4, 8, 7);
    }
  } else if (style === 5) {     // art deco piers
    for (let x = 0; x < S; x += 64) {
      for (let y = 0; y < S; y += 64) { room(x + 16, y + 6, 14, 48); room(x + 36, y + 6, 14, 48); wall(75, x + 14, y + 54, 40, 10); wall(200, x + 24, y + 57, 20, 4); }
      wall(228, x, 0, 10, S); wall(250, x + 2, 0, 3, S); wall(30, x + 10, 0, 4, S); wall(190, x + 32, 0, 3, S);
    }
    for (let y = 224; y < S; y += 256) { wall(215, 0, y, S, 14); for (let x = 0; x < S; x += 32) { wall(60, x + 8, y + 3, 16, 3); wall(60, x + 12, y + 8, 8, 3); } }
  } else if (style === 6) {     // data hall
    wall(70, 0, 0, S, S);
    for (let y = 4; y < S; y += 64) for (let x = 4; x < S; x += 64) {
      wall(105, x, y, 56, 56); wall(190, x, y, 56, 2); wall(35, x, y + 56, 56, 3);
      if (r() < .5) for (let k = 8; k < 50; k += 6) { wall(45, x + 6, y + k, 44, 3); if (r() < .6) neonRect(220, x + 8 + Math.floor(r() * 9) * 4, y + k, 3, 3); }
      else { for (let j = 8; j < 50; j += 8) for (let i = 8; i < 50; i += 8) wall(45, x + i, y + j, 4, 4); if (r() < .3) room(x + 10, y + 18, 36, 18); }
    }
    for (let y = 60; y < S; y += 256) neonRect(200, 0, y, S, 4);
  } else {                      // brick tenement with fire escapes
    for (let y = 0; y < S; y += 8) for (let x = (y / 8 % 2) * 9; x < S; x += 18) wall(Math.floor(92 + r() * 50), x, y, 16, 6);
    for (let y = 0; y < S; y += 102) {
      for (let x = 16; x < S; x += 72) {
        wall(220, x - 4, y + 12, 44, 8); wall(200, x - 2, y + 20, 40, 58); room(x + 1, y + 23, 34, 52);
        wall(45, x + 17, y + 23, 3, 52); wall(45, x + 1, y + 46, 34, 3); wall(230, x - 6, y + 78, 48, 6);
      }
    }
    for (let x = 80; x < S; x += 256) for (let y = 40; y < S; y += 102) {
      wall(20, x, y + 44, 140, 6); wall(210, x, y + 20, 140, 3);
      for (let k = x; k <= x + 140; k += 12) wall(35, k, y + 20, 3, 26);
      for (let k = 0; k < 18; k++) wall(30, x + 30 + k * 5, y + 50 + k * 5.4, 14, 3);
    }
  }
  const d = g.getImageData(0, 0, S, S).data, e = ng.getImageData(0, 0, S, S).data;
  const out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    const row = (S - 1 - y) * S * 4;      // flip so v runs upward
    for (let x = 0; x < S; x++) {
      const s = y * S * 4 + x * 4, o = row + x * 4;
      out[o] = d[s]; out[o + 1] = d[s + 1]; out[o + 2] = d[s + 2]; out[o + 3] = e[s];
    }
  }
  return out;
}

let atlas = null;
export function facadeAtlas() {
  if (atlas) return atlas;
  const data = new Uint8Array(S * S * 4 * 8);
  for (let i = 0; i < 8; i++) data.set(layer(i, 101 + i * 17), i * S * S * 4);
  atlas = new THREE.DataArrayTexture(data, S, S, 8);
  atlas.format = THREE.RGBAFormat;
  atlas.wrapS = atlas.wrapT = THREE.RepeatWrapping;
  atlas.magFilter = THREE.LinearFilter;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.anisotropy = 8;
  atlas.needsUpdate = true;
  return atlas;
}

// Instanced towers wearing the atlas. aInfo = (seed, atlas layer, accent index, roof tone).
// duo = 1 prints graphic two-tone daylight-bright architecture; duo = 0 is night with lit rooms.
export function facadeMat(o = {}) {
  const {
    light = '#3a3a8c', dark = '#14123c', line = '#07051c', windows = ['#19e6ff', '#ff2bb0', '#ffb23c', '#9ab8ff'],
    lit = .45, boost = 1, duo = 0, tile = 16, glow = 1, sunX = .5, farWin = .62,
  } = o;
  const m = custom(/* glsl */`
    precision highp sampler2DArray;
    in vec4 vInfo; in vec3 vScale;
    uniform sampler2DArray uAtlas;
    uniform vec3 uLight, uDark, uLine; uniform vec3 uWin[4]; uniform float uLit, uBoost, uDuo, uTile, uGlow, uSunX, uFarWin;
    void main() {
      vec3 N = normalize(vN);
      float seed = vInfo.x;
      int acc = int(mod(vInfo.z, 4.0));
      bool roof = abs(vLN.y) > .55;
      float sun = dot(N, normalize(vec3(uSunX, .55, .65)));
      float lit = smoothstep(.12, .2, sun);
      vec3 wallCol = mix(uDark, uLight, lit);
      wallCol = mix(wallCol, uLight * 1.12, smoothstep(.72, .78, sun));
      vec3 c;
      float pw = power(vW);
      if (roof) {
        vec2 q = vW.xz;
        float panel = h21(floor(q / 3.2) + seed);
        float seam = step(.94, fract(q.x / 3.2)) + step(.94, fract(q.y / 3.2));
        c = mix(uDark, uLight, uDuo > .5 ? .85 : .35) * (.72 + .45 * panel);
        c = mix(c, uLine, min(seam, 1.0) * .55);
        vec2 e = (abs(vL.xz) - .5) * vScale.xz;
        float rim = smoothstep(-1.3, -.9, max(e.x, e.y));
        c = mix(c, uDuo > .5 ? uLight * 1.1 : uLight * 1.5, rim);
        c += uWin[acc] * smoothstep(-.35, -.2, max(e.x, e.y)) * step(.6, h21(vec2(seed, 5.0))) * 1.3 * uGlow * pw;
      } else {
        float u = abs(vLN.x) > .5 ? vW.z : vW.x;
        float v = vW.y;
        vec2 uv = vec2(u, v) / uTile + vec2(h21(vec2(seed, 1.0)) * 7.0, h21(vec2(seed, 2.0)) * 7.0);
        vec4 t = texture(uAtlas, vec3(uv, vInfo.y));
        float val = t.r, win = t.g, id = floor(t.b * 255.0 + .5), neon = t.a;
        float px = max(fwidth(uv.x), fwidth(uv.y)) * 512.0;       // texels per screen pixel
        float isWin = step(.5, id);
        vec2 tileId = floor(uv);
        float on = step(h31(vec3(id, tileId.x * 3.1 + seed, tileId.y * 5.7)), uLit * pw);
        vec3 wc = uWin[int(mod(id < .5 ? 0.0 : (h21(vec2(id, seed)) < .65 ? float(acc) : floor(h21(vec2(id, 3.0)) * 4.0)), 4.0))];
        if (uDuo > .5) {
          vec3 ink = mix(uLine, wallCol, smoothstep(.14, .42, val));
          ink = mix(ink, wallCol * 1.22 + .05, smoothstep(.72, .86, val));
          vec3 pane = mix(uLine, uDark, .35 + .35 * lit);
          pane = mix(pane, wc, on * win * .9);
          c = mix(ink, pane, isWin);
        } else {
          vec3 base = wallCol * (.25 + 1.25 * val);
          vec3 pane = mix(uLine * 1.6 + wallCol * .18, wc * (.35 + .95 * win) * uBoost, on);
          c = mix(base, pane, isWin);
        }
        vec3 nc = uWin[int(mod(vInfo.z + 1.0 + floor(h21(vec2(floor(uv.x * 4.0), seed)) * 3.0), 4.0))];
        c = mix(c, nc * 1.7 * uGlow, neon * pw);
        // far away the drawing melts into its average so it never crawls
        float far = clamp((px - 4.0) / 8.0, 0.0, 1.0);
        float cellOn = step(h31(vec3(floor(uv * vec2(8.0, 10.0)), seed)), uLit * .75);
        // distant windows gather into floor lines instead of a checkerboard
        float rowOn = step(.45, h21(vec2(floor(uv.y * 10.0), seed))) * (.55 + .45 * step(.3, fract(uv.y * 10.0)));
        float lights = (uFarWin < .5 ? rowOn * .5 + cellOn * .7 : cellOn) * pw;
        vec3 avg = uDuo > .5 ? wallCol * .82 : wallCol * .8 + uWin[acc] * lights * uFarWin * uBoost;
        c = mix(c, avg, far);
        // corner shadow and ledge light
        float edge = (abs(vLN.x) > .5 ? (.5 - abs(vL.z)) * vScale.z : (.5 - abs(vL.x)) * vScale.x);
        c = mix(c, uDuo > .5 ? uLight * 1.15 : wc * 1.5 * uGlow, (1.0 - smoothstep(.12, .12 + px * .03, edge)) * step(.55, h21(vec2(seed, 21.0))) * pw);
        c = mix(c, uLine, (1.0 - smoothstep(.5, .7, edge)) * smoothstep(.12, .3, edge) * .6);
      }
      // hatching in the unlit faces
      if (lit < .5 && !roof) {
        float h = step(.7, fract((gl_FragCoord.x - gl_FragCoord.y) / 7.0));
        c *= 1.0 - h * .12;
      }
      c *= mix(vec3(.5, .55, .75), vec3(1.0), pw);
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      writeND(vW, N);
    }`, {
    uAtlas: { value: facadeAtlas() }, uLight: { value: new THREE.Color(light) }, uDark: { value: new THREE.Color(dark) },
    uLine: { value: new THREE.Color(line) }, uWin: { value: windows.map(c => new THREE.Color(c)) },
    uLit: { value: lit }, uBoost: { value: boost }, uDuo: { value: duo }, uTile: { value: tile }, uGlow: { value: glow }, uSunX: { value: sunX }, uFarWin: { value: farWin },
  }, { defines: { USE_AINFO: '' } });
  m.userData.keepTextures = true;
  return m;
}
