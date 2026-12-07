// The two locks, cut from engraved number stone: RSA-896 (which comes apart) and RSA-2048.
import * as THREE from 'three';
import { labelTexture, numberStone } from './art.js';
import { custom, neon, screen, toon } from '../gfx/materials.js';
import { rng } from '../core/util.js';

const put = (parent, geo, mat, pos = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); parent.add(m); return m; };
const box = (parent, size, mat, pos) => put(parent, new THREE.BoxGeometry(...size), mat, pos);

// The engraved monolith, cut along a jagged seam so it can come apart. Origin at the foot.
export function monolith(w, h, d, o = {}) {
  const { seed = 3, glowCol = '#ff2bb0', bands = 34 } = o;
  const tex = numberStone({ seed: 896 });
  const r = rng(seed);
  const seam = [];
  const n = 22;
  for (let i = 0; i <= n; i++) seam.push([i === 0 || i === n ? 0 : r.range(-w * .1, w * .1) + (i % 2 ? w * .04 : -w * .04), h * i / n]);
  const mat = custom(/* glsl */`
    uniform sampler2D uMap; uniform vec3 uSize, uGlow; uniform float uCharge;
    void main() {
      vec3 N = normalize(vN);
      vec2 uv = abs(vLN.z) > .5 ? vec2(vL.x / uSize.x + .5, vL.y / (uSize.x * 2.0)) : vec2(vL.z / uSize.x + .5, vL.y / (uSize.x * 2.0));
      vec3 base = texture(uMap, fract(uv)).rgb;
      vec3 c = shadeToon(base, N, vW, .8, .9);
      float bright = smoothstep(.45, .8, max(base.g, base.b));
      c += base * bright * (.55 + .45 * sin(uTime * 3.0 + vL.y * .7)) * .9;
      c += base * smoothstep(.06, .0, abs(fract(vL.y / 70.0 - uTime * .25) - .5)) * 1.4 * uCharge;
      float inner = step(abs(vL.x), uSize.x * .22) * step(abs(vLN.z), .5) * step(abs(vLN.y), .97);
      vec3 hot = mix(uGlow, vec3(1.0, .95, .9), smoothstep(.55, .9, vnoise(vW.zy * .3)));
      c = mix(c, hot * (.72 + .55 * uCharge) * (.7 + .5 * vnoise(vW.zy * vec2(1.4, .12))), inner);
      float seamD = abs(vL.x) / uSize.x;
      c += uGlow * uCharge * exp(-seamD * 26.0) * (.7 + .6 * vnoise(vec2(vL.y * .8, uTime * 8.0))) * step(.5, abs(vLN.z));
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      writeND(vW, N);
    }`, { uMap: { value: tex }, uSize: { value: new THREE.Vector3(w, h, d) }, uGlow: { value: new THREE.Color(glowCol) }, uCharge: { value: 0 } });
  const band = neon('#ff2bb0', 1.7, { fog: .3 }), band2 = neon('#c89aff', 1.5, { fog: .3 });
  const half = side => {
    const s = new THREE.Shape();
    s.moveTo(side * w / 2, 0);
    for (const [x, y] of seam) s.lineTo(x, y);
    s.lineTo(side * w / 2, h);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    geo.translate(0, 0, -d / 2);
    geo.computeVertexNormals();
    const g = new THREE.Group();
    put(g, geo, mat);
    // neon bands that stop short of the seam
    let k = 0;
    for (let y = bands; y < h - 4; y += bands, k++) {
      const m = k % 2 ? band2 : band;
      box(g, [w * .36, .8, .5], m, [side * w * .32, y, d / 2 + .2]);
      box(g, [.5, .8, d], m, [side * (w / 2 + .2), y, 0]);
    }
    box(g, [.6, h, .6], band, [side * w / 2, h / 2, d / 2]);
    return g;
  };
  const g = new THREE.Group();
  const L = half(-1), R = half(1);
  g.add(L, R);
  const name = put(g, new THREE.PlaneGeometry(w * .72, w * .2), screen(labelTexture('RSA-896', { w: 1024, h: 284, color: '#ffffff', bg: '#1a0636', border: '#ff2bb0', glowCol: '#ff2bb0' }), { intensity: 1.15, scan: .1, fog: 0 }), [0, w * .82, d / 2 + 1.2]);
  return { g, L, R, mat, name, w, h, d };
}

// Black stone ziggurat of digits, rim-lit red: RSA-2048. Origin at the foot.
export function colossus() {
  const tex = numberStone({ base: '#12040f', glyph: '#7a1030', hot: '#ff6a7a', seed: 2048, cell: 34 });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const mat = custom(/* glsl */`
    uniform sampler2D uMap; uniform float uPulse;
    void main() {
      vec3 N = normalize(vN);
      vec2 uv = abs(vLN.z) > .5 ? vL.xy : vL.zy;
      uv = vec2(uv.x / 78.0, (vW.y) / 190.0);
      vec3 base = texture(uMap, uv).rgb;
      vec3 c = shadeToon(base, N, vW, .8, 0.0);
      float hot = smoothstep(.35, .75, base.r);
      c += base * hot * (.6 + .5 * sin(uTime * 2.0 + uv.y * 30.0)) * 1.5 + base * .35;
      float scan = exp(-pow(fract(vW.y / 200.0 - uTime * .22) - .5, 2.0) * 900.0);
      c += vec3(.8, .05, .2) * scan * (.25 + hot) * uPulse;
      oColor = vec4(fogged(c, vW, .75), 0.0);
      writeND(vW, N);
    }`, { uMap: { value: tex }, uPulse: { value: 1 } });
  const g = new THREE.Group();
  const trim = neon('#ff1f4f', 1.8, { fog: .25 }), edge = neon('#c0103c', 1.3, { fog: .3 });
  const rib = toon('#10030c', { rim: .3 });
  const tiers = [[150, 44, 56, 0], [118, 62, 48, 44], [86, 80, 40, 106], [56, 70, 32, 186], [30, 56, 22, 256], [10, 40, 8, 312]];
  for (const [w, h, d, y] of tiers) {
    box(g, [w, h, d], mat, [0, y + h / 2, 0]);
    box(g, [w + 1, 1.4, d + 1], trim, [0, y + h, 0]);
    for (const s of [-1, 1]) {
      box(g, [1.1, h, 1.1], edge, [s * w / 2, y + h / 2, d / 2]);
      box(g, [w * .07, h * 1.04, 3], rib, [s * w * .27, y + h / 2, d / 2 + 1]);
    }
  }
  put(g, new THREE.PlaneGeometry(76, 20), screen(labelTexture('RSA-2048', { w: 1024, h: 272, color: '#ffe8ec', bg: '#2a0310', border: '#ff1f4f', glowCol: '#ff1f4f' }), { intensity: 1.15, scan: .15, fog: .2 }), [0, 58, 29.4]);
  return { g, mat };
}
