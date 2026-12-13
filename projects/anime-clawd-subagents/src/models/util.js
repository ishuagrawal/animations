// Geometry + material helpers for the hard-surface props and the balcony set: bevelled slabs,
// filleted lathes, rounded-rect loops, instancing, planar UVs, and two small shaders (water
// beads, the cloudy core of an ice cube). Everything bevels its visible edges so the cel
// terminator and the outline pass read a designed edge, never a raw polygon corner.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIGHT, Cel } from '../cel.js';

export { mergeGeometries };

// ---------- 2D shapes ----------
// rounded rectangle centred on (cx, cy)
export function rrect(w, h, r, cx = 0, cy = 0) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  const s = new THREE.Shape();
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
export function rrectPath(w, h, r, cx = 0, cy = 0) {
  const p = new THREE.Path();
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  p.moveTo(x0 + r, y0);
  p.lineTo(x1 - r, y0); p.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  p.lineTo(x1, y1 - r); p.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  p.lineTo(x0 + r, y1); p.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  p.lineTo(x0, y0 + r); p.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return p;
}
export function ellipseShape(rx, ry, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  s.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, false, 0);
  return s;
}

// closed loop of points around a rounded rectangle in the XZ plane (corner arcs of n segments)
export function rrectLoop(w, d, r, n = 12) {
  const pts = [];
  const cs = [[w / 2 - r, d / 2 - r, 0], [-(w / 2 - r), d / 2 - r, Math.PI / 2], [-(w / 2 - r), -(d / 2 - r), Math.PI], [w / 2 - r, -(d / 2 - r), Math.PI * 1.5]];
  for (const [cx, cz, a0] of cs) for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * (Math.PI / 2);
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
  }
  return pts; // [x, z, nx, nz]
}

// ---------- extrusions ----------
// extrude a shape (XY) along +Z by `depth` with a rounded (seg>1) or chamfered (seg=1) bevel of
// size b; the result is centred on z = 0 and its outer silhouette is exactly the shape (the caps
// are inset by b). Keep corner radii > b.
export function extrude(shape, depth, b = 0.02, seg = 3, curve = 24) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth - 2 * b, 1e-4), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b,
    bevelSegments: seg, curveSegments: curve,
  });
  g.translate(0, 0, -(depth - 2 * b) / 2);
  return crease(g, seg > 1 ? 0.75 : 0.35);
}
// a horizontal slab: rounded-rect plan w × d (X × Z), height h sitting on y = 0..h
export function slabGeo(w, d, h, r = 0.1, b = 0.02, seg = 3, curve = 10) {
  const g = extrude(rrect(w, d, r), h, b, seg, curve);
  g.rotateX(-Math.PI / 2);
  g.translate(0, h / 2, 0);
  return g;
}
// ExtrudeGeometry puts both caps in group 0: split it so the bottom cap (first half) uses
// material index 2 and the top cap keeps index 0; sides stay index 1
export function splitCaps(g) {
  const c = g.groups.find((q) => q.materialIndex === 0);
  if (!c) return g;
  const half = c.count / 2;
  g.groups = g.groups.filter((q) => q !== c);
  g.addGroup(c.start, half, 2);
  g.addGroup(c.start + half, half, 0);
  return g;
}
// a vertical panel (XY plan), thickness along Z, centred
export function panelGeo(w, h, t, r = 0.1, b = 0.02, seg = 3, curve = 10) {
  return extrude(rrect(w, h, r), t, b, seg, curve);
}
// smooth the normals across small angles (bevel steps), keep real creases
export function crease(g, ang = 0.6) {
  const uv = g.attributes.uv;
  // toCreasedNormals hashes positions at 1/100 precision: work at ×100 so small parts keep detail
  g.scale(100, 100, 100);
  const out = toCreasedNormals(g, ang);
  out.scale(0.01, 0.01, 0.01);
  if (out !== g) g.scale(0.01, 0.01, 0.01);
  out.groups = g.groups;
  if (uv && !out.attributes.uv) out.setAttribute('uv', uv);
  return out;
}

const rbc = new Map();
export function rbox(w, h, d, r = 0.02, seg = 3) {
  const k = [w, h, d, r, seg].map((v) => +v.toFixed(4)).join(',');
  if (!rbc.has(k)) rbc.set(k, new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)));
  return rbc.get(k);
}

// ---------- lathes ----------
// round the interior corners of a polyline with quadratic fillets; a point may carry its own radius
// as a third value ([x, y, r]); r = 0 keeps it sharp.
export function fillet(pts, rad = 0.02, n = 4) {
  const out = [pts[0].slice(0, 2)];
  for (let i = 1; i < pts.length - 1; i++) {
    const P = pts[i], A = pts[i - 1], B = pts[i + 1];
    const r = P.length > 2 ? P[2] : rad;
    if (r <= 0) { out.push([P[0], P[1]]); continue; }
    const la = Math.hypot(A[0] - P[0], A[1] - P[1]), lb = Math.hypot(B[0] - P[0], B[1] - P[1]);
    const d = Math.min(r, la * 0.5, lb * 0.5);
    const s = [P[0] + (A[0] - P[0]) / la * d, P[1] + (A[1] - P[1]) / la * d];
    const e = [P[0] + (B[0] - P[0]) / lb * d, P[1] + (B[1] - P[1]) / lb * d];
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * P[0] + t * t * e[0], u * u * s[1] + 2 * u * t * P[1] + t * t * e[1]]);
    }
  }
  out.push(pts[pts.length - 1].slice(0, 2));
  return out;
}
// lathe around Y from [r, y] points (filleted), smooth normals
export function lathe(pts, seg = 64, rad = 0.02, n = 4, phi0 = 0, phiL = Math.PI * 2) {
  const f = rad > 0 ? fillet(pts, rad, n) : pts;
  return new THREE.LatheGeometry(f.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg, phi0, phiL);
}

// ---------- tubes ----------
export function tube(points, r = 0.02, seg = 48, rseg = 12, closed = false, curveType = 'catmullrom', tension = 0.5) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, curveType, tension);
  return new THREE.TubeGeometry(curve, seg, r, rseg, closed);
}
// a helix along +Y: radius R, wire radius r, from y0 to y1, turns
export function helix(R, r, y0, y1, turns, seg = 160, rseg = 10) {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const u = i / seg, a = u * turns * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, y0 + (y1 - y0) * u, Math.sin(a) * R)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rseg, false);
}

// ---------- instancing ----------
// xf: [{p:[x,y,z], r:[rx,ry,rz], s:number|[sx,sy,sz]}]
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function instanced(geo, mat, xf, parent, o = {}) {
  const im = new THREE.InstancedMesh(geo, mat, xf.length);
  xf.forEach((t, i) => {
    _p.set(...t.p);
    _e.set(...(t.r ?? [0, 0, 0]), t.order ?? 'XYZ');
    _q.setFromEuler(_e);
    if (t.q) _q.copy(t.q);
    const s = t.s ?? 1;
    Array.isArray(s) ? _s.set(...s) : _s.setScalar(s);
    im.setMatrixAt(i, _m.compose(_p, _q, _s));
  });
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = o.cast ?? true;
  im.receiveShadow = o.recv ?? true;
  im.userData.line = o.line ?? 0.6;
  if (o.layer !== undefined) im.layers.set(o.layer);
  if (parent) parent.add(im);
  im.computeBoundingSphere();
  return im;
}

// ---------- UVs ----------
// planar UVs from two axes, normalised over [min, max]
export function planarUV(g, ax = 'x', ay = 'z', min = [-1, -1], max = [1, 1], flipV = false) {
  const p = g.attributes.position, n = p.count;
  const uv = new Float32Array(n * 2);
  const A = { x: 0, y: 1, z: 2 };
  for (let i = 0; i < n; i++) {
    const a = p.array[i * 3 + A[ax]], b = p.array[i * 3 + A[ay]];
    uv[i * 2] = (a - min[0]) / (max[0] - min[0]);
    uv[i * 2 + 1] = flipV ? 1 - (b - min[1]) / (max[1] - min[1]) : (b - min[1]) / (max[1] - min[1]);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// ---------- canvas ----------
export function canvas(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (o.wrapS) t.wrapS = THREE.RepeatWrapping;
  return t;
}
// a canvas path helper: rounded rect
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}
export const JP = '"Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", sans-serif';
export const JPM = '"Hiragino Mincho ProN", "Yu Mincho", serif';
export const SANS = '"Avenir Next", "Helvetica Neue", Arial, sans-serif';

// ---------- small shaders ----------
// condensation beads: nearly clear, a darker refracted crescent toward the light, a hard white
// catch-light — the way anime paints a water drop. Instanced; on layer 1 (no outline).
export function Droplet(o = {}) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTint: { value: new THREE.Color(o.tint ?? 0x9fc4d8) }, uSunCol: LIGHT.uSunCol, uSkyCol: LIGHT.uSkyCol, uAlpha: { value: o.alpha ?? 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 mv = modelViewMatrix * p;
        vV = -mv.xyz;
        vN = normalize(normalMatrix * n);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV;
      uniform vec3 uTint, uSunCol, uSkyCol; uniform float uAlpha;
      void main() {
        vec3 N = normalize(vN), V = normalize(vV);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        vec3 light = mix(uSkyCol, uSunCol, 0.6);
        // refraction band: darker toward the lower rim
        float rim = smoothstep(0.55, 0.2, ndv);
        float low = smoothstep(0.1, -0.5, N.y);
        vec3 col = uTint * light * 0.55;
        float a = rim * (0.35 + 0.45 * low);
        // bright bottom caustic
        float caus = smoothstep(0.35, 0.15, ndv) * smoothstep(-0.2, -0.7, N.y);
        col = mix(col, vec3(1.0) * light * 1.2, caus * 0.8);
        a = max(a, caus * 0.7);
        // hard catch-light up and to the left
        float hl = smoothstep(0.86, 0.9, dot(N, normalize(vec3(-0.45, 0.6, 0.66))));
        col = mix(col, vec3(1.0) * max(light, vec3(0.9)) * 1.4, hl);
        a = max(a, hl);
        gl_FragColor = vec4(col, a * uAlpha);
      }`,
  });
  m.userData.droplet = true;
  return m;
}

// the cloudy heart of an ice cube: milky in the middle, fading to clear at the faces, with tiny
// trapped bubbles in object space so they ride with the cube
export function IceCore(o = {}) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uSunCol: LIGHT.uSunCol, uSkyCol: LIGHT.uSkyCol, uAmt: { value: o.amt ?? 0.6 }, uScale: { value: o.scale ?? 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vObj;
      void main() {
        vObj = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vObj;
      uniform vec3 uSunCol, uSkyCol; uniform float uAmt, uScale;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        vec3 N = normalize(vN), V = normalize(vV);
        float ndv = abs(dot(N, V));
        vec3 light = mix(uSkyCol, uSunCol, 0.6);
        // milky: strongest where we look straight through the core
        float a = uAmt * (0.35 + 0.65 * smoothstep(0.05, 0.8, ndv));
        vec3 col = mix(vec3(0.86, 0.93, 1.0), vec3(1.0), 0.5) * light * 1.05;
        // feathery streaks radiating from the centre (frozen air channels)
        float ang = atan(vObj.z, vObj.x);
        float st = smoothstep(0.75, 1.0, sin(ang * 9.0 + vObj.y * 30.0) * 0.5 + 0.5);
        a += st * 0.12 * uAmt;
        // bubbles: a sparse 3D lattice of small round dots
        vec3 q = vObj * 26.0 / uScale;
        vec3 c = floor(q);
        vec3 f = fract(q) - 0.5;
        float rnd = h3(c);
        vec3 off = vec3(h3(c + 1.3), h3(c + 2.7), h3(c + 4.1)) - 0.5;
        float d = length((f - off * 0.5).xy);
        float b = step(0.72, rnd) * smoothstep(0.2, 0.12, d);
        float ring = step(0.72, rnd) * smoothstep(0.22, 0.17, d) * smoothstep(0.09, 0.15, d);
        col = mix(col, vec3(1.0) * light * 1.3, ring);
        a = max(a, b * 0.55 + ring * 0.4);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.92));
      }`,
  });
  return m;
}

// ---------- painted chrome ----------
// The cel model plus a reflection painted the anime way: the reflected direction (world space)
// picks a bright sky above, a dark band at the horizon and a warm dim ground below, so a
// chrome cylinder gets crisp light/dark stripes instead of a flat shade. amt 0..1 (1 = mirror
// chrome, ~0.35 = satin aluminium); warm tints it toward brass.
export function Chrome(color = 0xd6dde4, amt = 1, o = {}) {
  const uChrome = { value: amt };
  const uWarm = { value: new THREE.Color(o.warm ?? 0xffffff) };
  return Cel(color, {
    spec: 1.2, specSize: 0.06, rim: 0.9, half: 0.12, shade: 0xe8eeff, ...o,
    key: 'chrome',
    patch(sh) {
      sh.uniforms.uChrome = uChrome; sh.uniforms.uWarm = uWarm;
      sh.fragmentShader = sh.fragmentShader
        .replace('uniform float uSpec,', 'uniform float uChrome; uniform vec3 uWarm;\nuniform float uSpec,')
        .replace('reflectedLight.directDiffuse += col;', `
          {
            vec3 Vw = normalize((vec4(V, 0.0) * viewMatrix).xyz);
            vec3 Rw = reflect(-Vw, Nw);
            float hy = Rw.y;
            float fwh = max(fwidth(hy), 0.002);
            vec3 skyR = mix(uSkyCol, uSunCol, 0.55) * 1.18;
            vec3 gnd = uBounceCol * 2.2 + uSkyCol * 0.22;
            vec3 env = mix(gnd, skyR, smoothstep(-0.02 - fwh, -0.02 + fwh, hy));
            // the dark horizon band and a bright line just above it
            float band = 1.0 - smoothstep(0.1 - fwh, 0.1 + fwh, abs(hy - 0.04));
            env = mix(env, uSkyCol * 0.38, band * 0.85);
            float hl = 1.0 - smoothstep(0.03 - fwh, 0.03 + fwh, abs(hy - 0.24));
            env += vec3(0.35) * hl;
            vec3 chromeC = base * uWarm * env * mix(0.75, 1.0, lit);
            // keep the hard specular shape and the back-lit rim on top of the reflection
            chromeC += uSunCol * uSpec * smoothstep(1.0 - uSpecSize - spw, 1.0 - uSpecSize + spw, sp) * lit;
            chromeC += uRimCol * uSunCol * uRim * rim * (0.35 + 0.65 * base);
            col = mix(col, chromeC, uChrome);
          }
          reflectedLight.directDiffuse += col;`);
      o.patch?.(sh);
    },
  });
}
