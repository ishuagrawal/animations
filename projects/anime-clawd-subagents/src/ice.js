// The kakigōri itself: a snow mound that fills the bowl and rises into a soft mountain of shaved
// ice. The shape is rebuilt on the CPU whenever it changes (~14k vertices), so the shadow, outline
// and depth passes all see the real mound. Soft cloud-like lobes and finer crumbs are pushed out
// along the dome's normal. In the shader a granular bump breaks the cel terminator into ice grains;
// there are blue flecks, star glints on the lit side, and three syrups that soak downhill, darken
// at their front, shine wet, and glow when the low sun is behind them.
// Plus the syrup streams: ribbons with a bright core and darker edges, drawn on ones.
import * as THREE from 'three';
import { Cel, LIGHT } from './cel.js';
import { clamp } from './kit.js';

const TAU = Math.PI * 2;
// the dome profile (unit radius → unit height), as before, and its slope
const h0 = (r) => Math.pow(Math.max(1 - Math.pow(r, 2.2), 0), 0.75);
const dh0 = (r) => { r = Math.min(r, 0.995); return -0.75 * Math.pow(Math.max(1 - Math.pow(r, 2.2), 1e-6), -0.25) * 2.2 * Math.pow(r, 1.2); };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }

// arc length from the summit along the finished mound, so lumps keep their size on the steep flank
const ARC = (() => {
  const n = 256, R0 = 0.98, Hg = 0.06 + 1.32 * 0.7, a = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) a[i] = a[i - 1] + Math.hypot(R0 / n, (h0(i / n) - h0((i - 1) / n)) * Hg) / R0;
  return a;
})();
const arcAt = (r) => { const x = clamp(r) * 256, i = Math.min(255, Math.floor(x)); return ARC[i] + (ARC[i + 1] - ARC[i]) * (x - i); };

// soft union of round clumps on a jittered grid (the way piled snow reads: lobes with creases)
function lobes(qx, qz, C, seed) {
  const ix = Math.floor(qx / C), iz = Math.floor(qz / C);
  let m1 = 0, m2 = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const cx = ix + dx, cz = iz + dz;
    const jx = hash2(cx + seed, cz), jz = hash2(cx - seed * 0.31, cz + seed * 1.7), jr = hash2(cx * 1.3 + seed, cz * 0.7 - seed);
    const px = (cx + 0.15 + 0.7 * jx) * C, pz = (cz + 0.15 + 0.7 * jz) * C, rad = C * (0.92 + 0.3 * jr);
    const d2 = ((qx - px) ** 2 + (qz - pz) ** 2) / (rad * rad);
    const v = d2 < 1 ? Math.sqrt(1 - d2) * (0.75 + 0.25 * jr) : 0;
    if (v > m1) { m2 = m1; m1 = v; } else if (v > m2) m2 = v;
  }
  const k = 0.3, h = Math.max(k - Math.abs(m1 - m2), 0) / k;
  return m1 + h * h * k * 0.25;
}
function lumpField(x, z) {
  const r = Math.hypot(x, z), k = r > 1e-6 ? arcAt(r) / r : 1, qx = x * k, qz = z * k;
  return (lobes(qx, qz, 0.34, 3.1) - LOBE_MEAN[0]) + 0.7 * (lobes(qx, qz, 0.1, 7.7) - LOBE_MEAN[1]);
}
const LOBE_MEAN = [0, 0];
{
  let s0 = 0, s1 = 0, n = 0;
  for (let i = 0; i < 4000; i++) { const x = hash2(i, 1.1) * 3 - 1.5, z = hash2(i, 2.3) * 3 - 1.5; s0 += lobes(x, z, 0.36, 3.1); s1 += lobes(x, z, 0.1, 7.7); n++; }
  LOBE_MEAN[0] = s0 / n; LOBE_MEAN[1] = s1 / n;
}

export function makeMound(parent) {
  // polar grid with a single summit vertex and no seam column, so normals are smooth everywhere
  const RS = 72, AS = 192, N = 1 + RS * AS;
  const ux = new Float32Array(N), uz = new Float32Array(N), lump = new Float32Array(N);
  for (let i = 1; i <= RS; i++) for (let j = 0; j < AS; j++) {
    const k = 1 + (i - 1) * AS + j, r = i / RS, a = (j / AS) * TAU;
    ux[k] = Math.cos(a) * r; uz[k] = Math.sin(a) * r;
  }
  for (let k = 0; k < N; k++) lump[k] = lumpField(ux[k], uz[k]);
  // creases between clumps (and the tops of clumps) for the painted shading
  const crease = new Float32Array(N * 2);
  for (let k = 0; k < N; k++) { crease[k * 2] = sstep(-0.1, -0.5, lump[k]); crease[k * 2 + 1] = sstep(0.0, 0.25, lump[k]); }
  const idx = [];
  for (let j = 0; j < AS; j++) idx.push(0, 1 + ((j + 1) % AS), 1 + j);
  for (let i = 1; i < RS; i++) for (let j = 0; j < AS; j++) {
    const a = 1 + (i - 1) * AS + j, b = 1 + (i - 1) * AS + ((j + 1) % AS), c = a + AS, d = b + AS;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  const posA = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const norA = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posA);
  geo.setAttribute('normal', norA);
  geo.setAttribute('aCrease', new THREE.BufferAttribute(crease, 2));
  geo.setIndex(idx);
  const U = {
    uBaseY: { value: 0.56 }, uBaseR: { value: 0.3 }, uHgt: { value: 0.0 }, uLump: { value: 0.0 },
    uSoakA: { value: [2.6, 1.57, 0.55] }, // sector centre angles (atan(z, x)): red front-left, melon front, blue front-right
    uSoakD: { value: [0, 0, 0] }, // how far down from the top each syrup has soaked (0..1.6)
    uTopY: { value: 1.5 },
    uSoakCol: { value: [new THREE.Color(0xff2a3c), new THREE.Color(0x3ed46a), new THREE.Color(0x2a9cff)] },
    uGlowBack: { value: 0.0 },
    uMilk: { value: 0 },
  };
  // the deformed surface point for unit-disc coords (x, z) and lump value L
  const point = (x, z, L, out, o = 0) => {
    const R0 = U.uBaseR.value, Y0 = U.uBaseY.value, Hg = U.uHgt.value, r = Math.hypot(x, z);
    const g = (Hg / R0) * dh0(r);
    let nx = 0, nz = 0;
    if (r > 1e-6) { nx = (-g * x) / r; nz = (-g * z) / r; }
    const nl = Math.hypot(nx, 1, nz), d = (U.uLump.value * L * (1 - sstep(0.84, 1.0, r))) / nl;
    out[o] = x * R0 + nx * d; out[o + 1] = Y0 + h0(r) * Hg + d; out[o + 2] = z * R0 + nz * d;
    return out;
  };
  let lastKey = '';
  const rebuild = () => {
    const key = [U.uBaseY.value, U.uBaseR.value, U.uHgt.value, U.uLump.value].map((v) => v.toFixed(5)).join();
    if (key === lastKey) return;
    lastKey = key;
    const P = posA.array;
    for (let k = 0; k < N; k++) point(ux[k], uz[k], lump[k], P, k * 3);
    geo.computeVertexNormals();
    posA.needsUpdate = true; norA.needsUpdate = true;
  };

  const mat = Cel(0xf1f5fc, {
    spec: 0.2, specSize: 0.05, rim: 1.0, half: 0.1, texAmt: 0.0, shade: 0xe6eeff, shadeAmt: 0.78, key: 'mound2',
    patch(sh) {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\nattribute vec2 aCrease;\nvarying vec2 vCrease;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = transformed;\nvCrease = aCrease;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uSoakA[3]; uniform float uSoakD[3]; uniform vec3 uSoakCol[3]; uniform float uGlowBack, uMilk, uTopY;
          varying vec3 vLocal;
          varying vec2 vCrease;
          float sh1(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
          vec3 sh3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
          // nearest jittered feature point: xyz = offset to it (cell units), w = its id
          vec4 cell(vec3 p) {
            vec3 i = floor(p), f = fract(p), best = vec3(9.0), bo = vec3(0.0); float bd = 99.0;
            for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec3 o = vec3(float(x), float(y), float(z));
              vec3 r = o + 0.15 + 0.7 * sh3(i + o) - f;
              float d = dot(r, r);
              if (d < bd) { bd = d; best = r; bo = o; }
            }
            return vec4(best, sh1(i + bo));
          }
          float lodOf(vec3 q) { return clamp(1.8 - 2.2 * length(fwidth(q)), 0.0, 1.0); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          // fine blue flecks in the snow
          {
            vec3 q = vLocal * 46.0;
            vec4 c = cell(q);
            float d = length(c.xyz), fw = fwidth(d);
            float fl = (1.0 - smoothstep(0.17 - fw, 0.17 + fw, d)) * step(0.6, c.w) * lodOf(q);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.84, 0.89, 1.0), fl);
          }
          // clumps: cool blue in the creases between them, a touch brighter on their crowns
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.8, 0.97), vCrease.x);
          diffuseColor.rgb *= 1.0 + vCrease.y * 0.06;
          // ice grains for the syrup: a dithered soak front, and white flecks it hasn't reached
          vec3 qg = vLocal * 34.0;
          vec4 cg = cell(qg);
          float lodg = lodOf(qg);
          float gr = (cg.w - 0.5) * lodg;
          float dg = length(cg.xyz), fwg = fwidth(dg);
          float whiteFleck = (1.0 - smoothstep(0.2 - fwg, 0.2 + fwg, dg)) * step(0.8, cg.w) * lodg;
          vec3 soakGlow = vec3(0.0);
          float soakAll = 0.0;
          float ang = atan(vLocal.z, vLocal.x);
          float rr0 = length(vLocal.xz);
          float down = uTopY - vLocal.y;
          float jag = (sin(vLocal.y * 23.0 + ang * 5.0) * 0.5 + sin(vLocal.y * 41.0 - ang * 9.0) * 0.3 + sin(ang * 17.0 + vLocal.y * 7.0) * 0.2) * 0.05;
          for (int i = 0; i < 3; i++) {
            float da = abs(mod(ang - uSoakA[i] + 3.14159265, 6.2831853) - 3.14159265);
            // near the summit every syrup pools; lower down each keeps to its own sector
            float sector = smoothstep(0.5, 0.36, da + jag * 2.0 - smoothstep(0.3, 0.0, rr0) * 0.8); // narrow enough that white snow shows between the syrups
            float k = sector * smoothstep(uSoakD[i] + 0.04, uSoakD[i] - 0.06, down + jag + gr * 0.14) * smoothstep(0.0, 0.08, uSoakD[i]);
            vec3 sc = uSoakCol[i];
            // syrup pools deeper in the creases and thins on the crowns of the clumps
            vec3 syr = sc * mix(1.0, 0.78, smoothstep(0.0, 1.2, down)) * (1.0 - 0.3 * vCrease.x) + vec3(0.12) * vCrease.y;
            diffuseColor.rgb = mix(diffuseColor.rgb, syr, k * 0.9 * (1.0 - 0.55 * whiteFleck));
            // the soak front is wetter and deeper in colour
            float front = sector * smoothstep(uSoakD[i] + 0.04, uSoakD[i] - 0.02, down + jag) * smoothstep(uSoakD[i] - 0.16, uSoakD[i] - 0.03, down + jag);
            diffuseColor.rgb = mix(diffuseColor.rgb, sc * 0.62, front * 0.45 * step(0.02, uSoakD[i]));
            soakGlow += sc * k;
            soakAll = max(soakAll, k);
          }
          // condensed-milk ribbon spiral near the top
          float spiral = smoothstep(0.05, 0.0, abs(fract((rr0 * 5.0 - ang / 6.2831)) - 0.5) - 0.38) * step(rr0, 0.55);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.985, 0.94), spiral * uMilk);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          // shaved-ice grains: each Voronoi cell a tiny dome, so the cel terminator breaks into
          // crystals instead of a smooth line (screen-derivative bump, faded where cells get small)
          vec3 nGeo = normal;
          vec3 Ld = vec3(0.0, 1.0, 0.0);
          #if NUM_DIR_LIGHTS > 0
            Ld = directionalLights[0].direction;
          #endif
          {
            float n0 = dot(normal, Ld);
            float band = max(1.0 - smoothstep(0.06, 0.28, abs(n0 - 0.03)), 0.7 * (1.0 - smoothstep(0.04, 0.16, abs(n0 - 0.62))));
            vec3 q = vLocal * 30.0, q2 = vLocal * 72.0;
            float Hh = (1.0 - smoothstep(0.0, 0.85, length(cell(q).xyz))) * 0.012 * lodOf(q) * (0.12 + 0.88 * band);
            Hh += (1.0 - smoothstep(0.0, 0.8, length(cell(q2).xyz))) * 0.004 * lodOf(q2) * band;
            vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
            vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
            float det = dot(dpx, r1);
            vec3 grad = sign(det) * (dFdx(Hh) * r1 + dFdy(Hh) * r2);
            normal = normalize(abs(det) * normal - grad);
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += soakGlow * uGlowBack * 0.35;
          {
            vec3 Vv = normalize(vViewPosition);
            // wet syrup sheen: a crisp shape on the clumps (smooth normal, no grain glitter)
            float sp = dot(nGeo, normalize(Ld + Vv)), spw = fwidth(sp);
            totalEmissiveRadiance += vec3(1.0, 0.97, 0.92) * smoothstep(0.965 - spw, 0.965 + spw, sp) * soakAll * 0.45;
            // star glints: one per lucky cell, sized in screen pixels, mostly on the lit side
            vec3 q = vLocal * 18.0;
            vec4 c = cell(q);
            vec3 a = dFdx(q), b = dFdy(q);
            float aa = dot(a, a), bb = dot(b, b), ab = dot(a, b), ar = dot(a, c.xyz), br = dot(b, c.xyz);
            vec2 px = vec2(bb * ar - ab * br, aa * br - ab * ar) / max(aa * bb - ab * ab, 1e-12);
            vec3 sn = normalize(cross(a, b));
            float near = 1.0 - smoothstep(0.22, 0.4, abs(dot(c.xyz, sn)));
            float lodS = smoothstep(0.12, 0.06, length(fwidth(q)));
            vec2 ap = abs(px);
            float core = 1.0 - smoothstep(0.5, 2.0, length(px));
            float arms = max((1.0 - smoothstep(0.0, 7.0, ap.x)) * (1.0 - smoothstep(0.25, 1.0, ap.y)), (1.0 - smoothstep(0.0, 7.0, ap.y)) * (1.0 - smoothstep(0.25, 1.0, ap.x)));
            float tw = 0.55 + 0.45 * sin(uTime * 7.0 + c.w * 80.0);
            float lit = 0.3 + 0.7 * smoothstep(0.0, 0.25, dot(normal, Ld));
            totalEmissiveRadiance += vec3(1.0, 0.98, 0.95) * max(core, arms * 0.75) * step(0.84, c.w) * near * lodS * tw * lit * 1.5;
          }`);
    },
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true; m.userData.line = 0.8;
  m.frustumCulled = false;
  parent.add(m);
  const tmp = [0, 0, 0];
  return {
    mesh: m, U,
    // fill: 0..1 fills the bowl to the rim; mound: 0..1 builds the mountain above it
    set(fill, mound) {
      const y0 = 0.56, rim = 1.1;
      const y = y0 + (rim - y0) * clamp(fill);
      // bowl inner radius at height y (matches the glass profile)
      const prof = [[0.56, 0.3], [0.74, 0.7], [0.98, 0.95], [1.1, 1.0]];
      let r = 0.3;
      for (let i = 0; i < prof.length - 1; i++) if (y >= prof[i][0] && y <= prof[i + 1][0]) { const u = (y - prof[i][0]) / (prof[i + 1][0] - prof[i][0]); r = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * u; }
      if (y >= rim) r = 1.0;
      U.uBaseY.value = y;
      U.uBaseR.value = r * 0.98;
      U.uHgt.value = 0.06 * clamp(fill * 3) + 1.32 * mound;
      U.uLump.value = 0.035 + 0.2 * mound;
      rebuild();
    },
    // surface point at radius fraction rf and angle a (local to the bowl group), lumps included
    surface(rf, a, out = new THREE.Vector3()) {
      const r = clamp(rf), x = Math.cos(a) * r, z = Math.sin(a) * r;
      point(x, z, lumpField(x, z), tmp);
      return out.set(tmp[0], tmp[1], tmp[2]);
    },
  };
}

// a stream of syrup: a tapered tube along a falling arc, rebuilt per frame
export function makeStream(parent, color) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uCol: { value: new THREE.Color(color) }, uSunCol: LIGHT.uSunCol, uSkyCol: LIGHT.uSkyCol, uTime: LIGHT.uTime },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      uniform vec3 uCol, uSunCol, uSkyCol; uniform float uTime;
      void main(){
        vec3 N = normalize(vN), V = normalize(vV);
        float ndv = abs(dot(N, V));
        vec3 base = uCol * mix(uSkyCol, uSunCol, 0.7) * 1.15;
        vec3 col = base;
        // bright core streak + flicker bands travelling down the stream
        float core = smoothstep(0.86, 0.95, ndv);
        float band = smoothstep(0.6, 1.0, sin(vUv.x * 60.0 - uTime * 28.0) * 0.5 + 0.5) * 0.35;
        col = mix(col, vec3(1.0) * max(uSunCol, vec3(0.9)) * 1.3, max(core, band * smoothstep(0.5, 0.9, ndv)));
        // darker edge = the outline of the liquid
        col = mix(col, uCol * 0.35, smoothstep(0.3, 0.12, ndv));
        gl_FragColor = vec4(col, mix(0.85, 0.97, smoothstep(0.2, 0.6, ndv)));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  parent.add(mesh);
  const pts = Array.from({ length: 24 }, () => new THREE.Vector3());
  return {
    mesh,
    // a → b along a falling arc; head/tail in [0,1] trim the stream; width in units
    set(a, b, head, tail, width) {
      if (head <= tail + 0.01 || width <= 0) { mesh.visible = false; return; }
      mesh.visible = true;
      for (let i = 0; i < pts.length; i++) {
        const u = tail + (head - tail) * (i / (pts.length - 1));
        pts[i].set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * (u * u * 0.75 + u * 0.25), a.z + (b.z - a.z) * Math.sqrt(u));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      mesh.geometry.dispose();
      const g = new THREE.TubeGeometry(curve, 40, width, 10, false);
      // taper: thinner as it falls (it stretches), a bulb at the head
      const p = g.attributes.position, n = g.attributes.normal;
      const ring = 11;
      for (let i = 0; i < p.count; i++) {
        const seg = Math.floor(i / ring) / 40;
        const k = 1.0 - 0.45 * seg + 0.08 * Math.sin(seg * 30 + head * 20);
        const c = curve.getPoint(Math.min(seg, 1));
        p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
      }
      mesh.geometry = g;
    },
  };
}
