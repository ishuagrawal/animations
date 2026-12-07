// The summit above the clouds where the two locks stand, and the crowd of little Clawds.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { instanced, motes } from './city.js';
import { auroraSky, cloudPuffs, cloudSea, moon } from './leviathan.js';
import { merge } from './kit.js';
import { custom, glow, neon, toon } from '../gfx/materials.js';
import { rng, TAU } from '../core/util.js';

const add = (g, geo, mat, p = [0, 0, 0], r = null) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (r) m.rotation.set(...r); g.add(m); return m; };

// A round terrace of engraved stone floating level with the cloud tops (surface at y = 0).
function terrace(radius) {
  const g = new THREE.Group();
  const top = custom(/* glsl */`
    uniform float uHot, uRad;
    void main() {
      vec2 p = vW.xz;
      float r = length(p), a = atan(p.y, p.x);
      float ring = floor(r / 9.0);
      float seg = floor((a / 6.2831853 + .5) * (10.0 + ring * 7.0));
      float f = fract((a / 6.2831853 + .5) * (10.0 + ring * 7.0));
      vec3 base = vec3(.075, .06, .22) * (.75 + .55 * h21(vec2(ring, seg)));
      base = mix(base, base * vec3(3.0, .5, .8), uHot * .6);
      float joint = max(1.0 - smoothstep(.0, .35, abs(fract(r / 9.0) - .5) * 9.0 - 4.1), 1.0 - smoothstep(.0, .03, min(f, 1.0 - f)));
      vec3 c = shadeToon(base, vec3(0.0, 1.0, 0.0), vW, .7, 0.0);
      c = mix(c, vec3(.02, .01, .08), joint * .8);
      vec3 hot = mix(vec3(.25, .9, 1.0), vec3(1.0, .22, .42), uHot);
      float line = 0.0;
      line += smoothstep(.35, .0, abs(r - uRad * .93));
      line += smoothstep(.22, .0, abs(r - uRad * .62)) * .7;
      line += smoothstep(.18, .0, abs(r - uRad * .31)) * .5;
      c += hot * line * 1.5;
      // little digits cut into the outer band
      vec2 d = vec2(a * r, r) / vec2(1.7, 2.4);
      float dg = step(.62, h21(floor(d))) * step(.2, fract(d.x)) * step(fract(d.x), .7) * step(.25, fract(d.y)) * step(fract(d.y), .75);
      c += hot * dg * smoothstep(uRad * .66, uRad * .7, r) * (1.0 - smoothstep(uRad * .86, uRad * .9, r)) * (.18 + .3 * step(.93, h21(floor(d) + floor(uTime * 3.0))));
      oColor = vec4(fogged(c, vW, 1.0), 0.0);
      writeND(vW, vec3(0.0, 1.0, 0.0));
    }`, { uHot: { value: 0 }, uRad: { value: radius } });
  add(g, new THREE.CircleGeometry(radius, 96), top, [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const stone = toon('#1c1650', { rim: .7 });
  add(g, new THREE.CylinderGeometry(radius, radius * .9, 7, 96, 1, true), stone, [0, -3.5, 0]);
  add(g, new THREE.CylinderGeometry(radius * .9, radius * .5, 14, 48, 1, true), stone, [0, -14, 0]);
  add(g, new THREE.CylinderGeometry(radius * .5, radius * .3, 120, 32, 1, true), stone, [0, -80, 0]);
  const edge = neon('#19e6ff', 1.6);
  add(g, new THREE.TorusGeometry(radius + .2, .45, 6, 160), edge, [0, -.3, 0], [Math.PI / 2, 0, 0]);
  add(g, new THREE.TorusGeometry(radius * .9 + .3, .3, 6, 160), neon('#ff2bb0', 1.5), [0, -7, 0], [Math.PI / 2, 0, 0]);
  const posts = [], bulbs = [];
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * TAU;
    posts.push({ p: [Math.cos(a) * (radius - 1.6), 1.6, Math.sin(a) * (radius - 1.6)], s: [.7, 3.2, .7], c: '#2a2270' });
    bulbs.push({ p: [Math.cos(a) * (radius - 1.6), 3.7, Math.sin(a) * (radius - 1.6)], s: [.55, .55, .55], c: i % 2 ? '#ffc860' : '#7af0ff' });
  }
  g.add(instanced(new THREE.BoxGeometry(1, 1, 1), toon('#ffffff', { rim: .6 }), posts));
  g.add(instanced(new THREE.SphereGeometry(1, 8, 6), neon('#ffffff', 2.2), bulbs));
  g.userData = { top, edge };
  return g;
}

export function summit(o = {}) {
  const { radius = 74 } = o;
  const group = new THREE.Group();
  const r = rng(404);
  const sky = auroraSky();
  group.add(sky);
  const mn = moon(130);
  mn.position.set(-760, 420, -1800); group.add(mn);
  const halo = add(group, new THREE.PlaneGeometry(1000, 1000), glow('#ff9ad0', .3), [-760, 420, -1810]);
  const sea = cloudSea();
  group.add(sea);
  const puffs = [];
  for (let i = 0; i < 170; i++) {
    const a = r() * TAU, d = r.range(200, 1300);
    const x = Math.cos(a) * d, z = Math.sin(a) * d - 60;
    if (z > 40 && Math.abs(x) < 260) continue;
    puffs.push({ p: [x, -48 + r.range(-8, 6), z], s: Array(3).fill(r.range(14, 40)) });
  }
  for (const [x, z, s, n] of [[-640, -760, 120, 12], [620, -900, 140, 13], [-360, -1300, 150, 12], [960, -300, 110, 10], [-980, -140, 110, 9]]) {
    for (let i = 0; i < n; i++) puffs.push({ p: [x + r.range(-s, s) * (1.6 - i / n), -55 + i / n * s * 1.6, z + r.range(-s, s) * .5], s: Array(3).fill(s * r.range(.45, .85) * (1.15 - i / n * .65)) });
  }
  const heads = cloudPuffs(puffs);
  group.add(heads);
  const floor = terrace(radius);
  group.add(floor);
  const dust = motes(700, [140, 70, 140], ['#fff0d0', '#bff8ff', '#ffb0e0'], .4, 15);
  dust.position.set(0, 50, 0); group.add(dust);
  group.userData = {
    update: t => dust.userData.update(t, [-1.5, 2, 0], 1.2),
    hot(v) {
      for (const m of [sky.material, sea.material, heads.material, floor.userData.top]) m.uniforms.uHot.value = v;
      floor.userData.edge.uniforms.uColor.value.set(v > .5 ? '#ff1f4f' : '#19e6ff');
      halo.material.uniforms.uColor.value.set(v > .5 ? '#ff2a4a' : '#ff9ad0');
    },
  };
  return group;
}

// ---------------------------------------------------------------- hundreds of little Clawds
// Same proportions as the hero, merged into a few instanced meshes.
export function miniSwarm(count, o = {}) {
  const { color = '#d06a44' } = o;
  const box = (w, h, d, x, y, z, r = .3) => new RoundedBoxGeometry(w, h, d, 1, r).translate(x, y, z);
  const body = merge([box(8.2, 6, 4.6, 0, 5.22, 0), box(2.2, 2, 2.1, -5.1, 5.22, 0), box(2.2, 2, 2.1, 5.1, 5.22, 0)]);
  const legs = phase => merge([-3.55, -1.54, 1.48, 3.55].map((x, i) => {
    const swing = (i % 2 ? -1 : 1) * phase * .55;
    return new THREE.BoxGeometry(1.05, 2.7, 2.5).translate(0, -1.2, 0).rotateX(swing).translate(x, 2.45, 0);
  }));
  const eyes = merge([-2.5, 2.5].map(x => new THREE.BoxGeometry(1.05, 1.15, .2).translate(x, 6.74, 2.36)));
  const scarf = new THREE.BoxGeometry(8.5, .95, 4.9).translate(0, 3.6, 0);
  const skin = toon(color, { emissive: '#140400', rim: .3, dots: .6 });
  const blank = Array.from({ length: count }, () => ({ p: [0, -999, 0], s: [0, 0, 0] }));
  const meshes = [
    instanced(body, skin, blank), instanced(legs(1), skin, blank), instanced(legs(-1), skin, blank),
    instanced(eyes, toon('#0a0410', { rim: 0 }), blank), instanced(scarf, toon('#12a0bc', { emissive: '#042830', rim: .3 }), blank),
  ];
  const group = new THREE.Group();
  group.add(...meshes);
  const m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    group,
    // pose one: position, euler, scale, and which stride (0 or 1) the legs are in
    set(i, pos, rot, scale, stride = 0) {
      if (scale <= 0) { for (const m of meshes) m.setMatrixAt(i, zero); return; }
      q.setFromEuler(e.set(rot[0], rot[1], rot[2]));
      m4.compose(p.set(pos[0], pos[1], pos[2]), q, s.setScalar(scale));
      meshes[0].setMatrixAt(i, m4);
      meshes[1].setMatrixAt(i, stride ? zero : m4);
      meshes[2].setMatrixAt(i, stride ? m4 : zero);
      meshes[3].setMatrixAt(i, m4);
      meshes[4].setMatrixAt(i, m4);
    },
    commit() { for (const m of meshes) m.instanceMatrix.needsUpdate = true; },
  };
}
