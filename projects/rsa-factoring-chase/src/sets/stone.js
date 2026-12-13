// The vault tower: engraved number stone, cut along a jagged seam so it can come apart.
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
