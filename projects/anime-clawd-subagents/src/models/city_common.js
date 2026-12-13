// Shared pieces for the city vista: GLSL snippets (hash, noise, aerial haze), the key-light
// direction (the sun, then a high cool sky light after sunset — mirrors main.js), and a small
// triangle-soup geometry builder used for the near band (houses, street, walls, trunks) so each
// material is a single draw call.
import * as THREE from 'three';
import { track } from '../kit.js';

export const GLSL_HASH = /* glsl */ `
float h1(float n) { return fract(sin(n * 91.345) * 47453.123); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float h3(vec3 p) { return fract(sin(dot(p, vec3(41.3, 289.1, 113.7))) * 45758.5); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
`;

// aerial perspective: distance haze toward the horizon colour, warmer toward the sun's side,
// a touch lighter low down where the air is thicker. d is in far-city units (1 = 50 cm).
export const GLSL_HAZE = /* glsl */ `
vec3 aerial(vec3 col, vec3 wpos, float dFar, float kHaze, float maxHaze) {
  vec3 vd = normalize(wpos - cameraPosition);
  vec2 sh = normalize(uSun.xz + 1e-5);
  float toSun = max(dot(normalize(vd.xz + 1e-5), sh), 0.0);
  vec3 hz = mix(uHaze, uGlow, pow(toSun, 6.0) * 0.45 * (1.0 - uNight));
  float k = 1.0 - exp(-dFar * kHaze);
  // the haze lies low: tower tops and ridges stand out of it
  k *= mix(1.0, 0.62, smoothstep(14.0, 230.0, wpos.y + 70.0));
  return mix(col, hz, clamp(k, 0.0, maxHaze));
}
`;

const NIGHT_KEY = new THREE.Vector3(0.35, 0.85, -0.4).normalize();
export function keyDirAt(t, sunDir, out) {
  const night = track([[54.0, 0], [57.5, 1]], t);
  out.copy(sunDir);
  if (night > 0) out.lerp(NIGHT_KEY, night).normalize();
  return out;
}

// ---------------------------------------------------------------------------------------------
// Builder: accumulates flat-shaded triangles with a colour, a uv, and two free vec4 attributes
// (aFac = facade coords u, v, wall width, style — or a part tag; aSeed = seed / lit flag, eave
// shadow height, paving joint spacing x, y).
// A transform (translate + rotate about y) is applied to everything added.
export class Builder {
  constructor() {
    this.P = []; this.N = []; this.C = []; this.F = []; this.S = []; this.UV = [];
    this.o = new THREE.Vector3(); this.ry = 0; this.cs = 1; this.sn = 0;
    this.col = new THREE.Color(1, 1, 1);
    this.fac = [0, 0, 0, 0]; this.seed = [0, 0, 0, 0];
  }
  at(x, y, z, ry = 0) { this.o.set(x, y, z); this.ry = ry; this.cs = Math.cos(ry); this.sn = Math.sin(ry); return this; }
  color(c) { this.col.set(c); return this; }
  colorRGB(r, g, b) { this.col.setRGB(r, g, b); return this; }
  tf(p) { // local → world
    const x = p[0] * this.cs + p[2] * this.sn, z = -p[0] * this.sn + p[2] * this.cs;
    return [x + this.o.x, p[1] + this.o.y, z + this.o.z];
  }
  tri(a, b, c, fa, fb, fc, uva, uvb, uvc) {
    const A = this.tf(a), B = this.tf(b), C = this.tf(c);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const [p, f, t] of [[A, fa, uva], [B, fb, uvb], [C, fc, uvc]]) {
      this.P.push(p[0], p[1], p[2]); this.N.push(nx, ny, nz);
      this.UV.push(t ? t[0] : 0, t ? t[1] : 0);
      this.C.push(this.col.r, this.col.g, this.col.b);
      const F = f || this.fac;
      this.F.push(F[0], F[1], F[2], F[3]);
      this.S.push(this.seed[0], this.seed[1], this.seed[2], this.seed[3]);
    }
  }
  // quad a-b-c-d counter-clockwise seen from the front; optional facade coords per corner
  quad(a, b, c, d, fa, fb, fc, fd) { this.tri(a, b, c, fa, fb, fc); this.tri(a, c, d, fa, fc, fd); }
  // a vertical wall from (x0,z0) to (x1,z1), y0..y1, facing to the right of the direction of travel
  // (outward for a counter-clockwise footprint seen from above). Facade u runs 0..len, v = y - vBase.
  wall(x0, z0, x1, z1, y0, y1, style = 0, vBase = y0) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const f = (u, y) => [u, y - vBase, len, style];
    this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], f(0, y0), f(len, y0), f(len, y1), f(0, y1));
  }
  // box with optional chamfered vertical edges (c), facade style on the walls, plain top/bottom
  box(cx, cy, cz, w, h, d, o = {}) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y0 = cy, y1 = cy + h;
    const c = Math.min(o.c ?? 0, w / 3, d / 3), st = o.style ?? 0, vb = o.vBase ?? y0;
    const sides = o.sides ?? [1, 1, 1, 1]; // front(+z), right(+x), back(-z), left(-x)
    const stf = (i) => (Array.isArray(st) ? st[i] : st);
    // footprint counter-clockwise from above: front edge runs -x → +x at z1
    const pts = c > 0
      ? [[x0 + c, z1], [x1 - c, z1], [x1, z1 - c], [x1, z0 + c], [x1 - c, z0], [x0 + c, z0], [x0, z0 + c], [x0, z1 - c]]
      : [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    const sideOf = c > 0 ? [0, -1, 1, -1, 2, -1, 3, -1] : [0, 1, 2, 3];
    for (let i = 0; i < pts.length; i++) {
      const s = sideOf[i];
      if (s >= 0 && !sides[s]) continue;
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
      this.wall(ax, az, bx, bz, y0, y1, s >= 0 ? stf(s) : 0, vb);
    }
    if (o.top !== false) {
      const save = this.fac; this.fac = o.topFac ?? [0, 0, 0, 0];
      for (let i = 1; i < pts.length - 1; i++) this.tri([pts[0][0], y1, pts[0][1]], [pts[i][0], y1, pts[i][1]], [pts[i + 1][0], y1, pts[i + 1][1]]);
      this.fac = save;
    }
    if (o.bottom) for (let i = 1; i < pts.length - 1; i++) this.tri([pts[0][0], y0, pts[0][1]], [pts[i + 1][0], y0, pts[i + 1][1]], [pts[i][0], y0, pts[i][1]]);
  }
  // tapered cylinder between two local points
  cyl(a, b, r0, r1, seg = 6, caps = false) {
    const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
    const ax = Bv.clone().sub(A).normalize();
    const t1 = Math.abs(ax.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(ax).normalize() : new THREE.Vector3(1, 0, 0).cross(ax).normalize();
    const t2 = ax.clone().cross(t1);
    const ring = (C, r, k) => { const ang = (k / seg) * Math.PI * 2; return [C.x + (t1.x * Math.cos(ang) + t2.x * Math.sin(ang)) * r, C.y + (t1.y * Math.cos(ang) + t2.y * Math.sin(ang)) * r, C.z + (t1.z * Math.cos(ang) + t2.z * Math.sin(ang)) * r]; };
    for (let k = 0; k < seg; k++) {
      this.quadSmooth(ring(A, r0, k), ring(A, r0, k + 1), ring(Bv, r1, k + 1), ring(Bv, r1, k), A, Bv);
    }
    if (caps) for (let k = 0; k < seg; k++) this.tri([Bv.x, Bv.y, Bv.z], ring(Bv, r1, k), ring(Bv, r1, k + 1));
  }
  // a quad on a cylinder: smooth radial normals around the axis A→B
  quadSmooth(a, b, c, d, A, B) {
    const pts = [a, b, c, a, c, d];
    const ax = new THREE.Vector3().subVectors(B, A).normalize();
    for (const p of pts) {
      const W = this.tf(p);
      const v = new THREE.Vector3(p[0] - A.x, p[1] - A.y, p[2] - A.z);
      v.sub(ax.clone().multiplyScalar(v.dot(ax))).normalize();
      const nx = v.x * this.cs + v.z * this.sn, nz = -v.x * this.sn + v.z * this.cs;
      this.P.push(...W); this.N.push(nx, v.y, nz); this.UV.push(0, 0);
      this.C.push(this.col.r, this.col.g, this.col.b);
      this.F.push(...this.fac); this.S.push(...this.seed);
    }
  }
  // quad whose winding is fixed up so its normal agrees with the local hint n
  qn(a, b, c, d, n, fa, fb, fc, fd) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) this.quad(d, c, b, a, fd, fc, fb, fa);
    else this.quad(a, b, c, d, fa, fb, fc, fd);
  }
  tn(a, b, c, n, fa, fb, fc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) this.tri(c, b, a, fc, fb, fa); else this.tri(a, b, c, fa, fb, fc);
  }
  // an axis-free box in a wall frame: A = wall start, d = along-wall unit, n = outward unit (x,z);
  // spans u0..u1 along, o0..o1 out from the wall, y0..y1
  wbox(ax, az, dx, dz, u0, u1, o0, o1, y0, y1, faces = 'ftlrb') {
    const nx = -dz, nz = dx;
    const P = (u, o, y) => [ax + dx * u + nx * o, y, az + dz * u + nz * o];
    if (faces.includes('f')) this.qn(P(u0, o1, y0), P(u1, o1, y0), P(u1, o1, y1), P(u0, o1, y1), [nx, 0, nz]);
    if (faces.includes('t')) this.qn(P(u0, o1, y1), P(u1, o1, y1), P(u1, o0, y1), P(u0, o0, y1), [0, 1, 0]);
    if (faces.includes('b')) this.qn(P(u0, o1, y0), P(u1, o1, y0), P(u1, o0, y0), P(u0, o0, y0), [0, -1, 0]);
    if (faces.includes('l')) this.qn(P(u0, o0, y0), P(u0, o1, y0), P(u0, o1, y1), P(u0, o0, y1), [-dx, 0, -dz]);
    if (faces.includes('r')) this.qn(P(u1, o0, y0), P(u1, o1, y0), P(u1, o1, y1), P(u1, o0, y1), [dx, 0, dz]);
    if (faces.includes('k')) this.qn(P(u0, o0, y0), P(u1, o0, y0), P(u1, o0, y1), P(u0, o0, y1), [-nx, 0, -nz]);
  }
  // a plain box (bottom at cy) whose faces all carry this.fac
  cube(cx, cy, cz, w, h, d, top = true) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y0 = cy, y1 = cy + h;
    this.qn([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    this.qn([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    this.qn([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    this.qn([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    if (top) this.qn([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  }
  // a textured quad: uv rect [u0, v0, u1, v1] mapped a→b (bottom edge) … d (top-left)
  quadUV(a, b, c, d, r) {
    const A = [r[0], r[1]], Bq = [r[2], r[1]], Cq = [r[2], r[3]], D = [r[0], r[3]];
    this.tri(a, b, c, null, null, null, A, Bq, Cq); this.tri(a, c, d, null, null, null, A, Cq, D);
  }
  // a decal on a wall that runs (ax,az)→(bx,bz) (outward normal to the right), spanning u0..u1 along
  // it and y0..y1, pushed `off` out from the wall
  decal(ax, az, bx, bz, u0, u1, y0, y1, r, off = 0.6) {
    const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx;
    const P = (u, y) => [ax + dx * u + nx * off, y, az + dz * u + nz * off];
    this.quadUV(P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1), r);
  }
  get count() { return this.P.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aFac', new THREE.Float32BufferAttribute(this.F, 4));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(this.S, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.UV, 2));
    g.computeBoundingSphere();
    return g;
  }
}

// additive camera-facing glows for lamps and machines at night (layer 1)
export function glowLayer(list, U, o = {}) {
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const d = new Float32Array(list.length * 8);
  list.forEach((L, i) => d.set([L.p[0], L.p[1], L.p[2], L.s, L.c[0], L.c[1], L.c[2], L.k ?? 1], i * 8));
  const ib = new THREE.InstancedInterleavedBuffer(d, 8, 1);
  g.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, 0));
  g.setAttribute('iC', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  g.instanceCount = list.length;
  const m = new THREE.ShaderMaterial({
    uniforms: { uNight: U.uNight },
    vertexShader: `attribute vec4 iP; attribute vec4 iC; varying vec2 vUv; varying vec4 vC;
      void main(){ vUv = uv; vC = iC; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vec3 w = iP.xyz + (r * position.x + u * position.y) * iP.w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uNight; varying vec2 vUv; varying vec4 vC;
      void main(){ float d = length(vUv - 0.5) * 2.0; float a = exp(-d * d * 6.0) * 0.8 + exp(-d * 18.0) * 0.6; a *= smoothstep(1.0, 0.7, d);
      float on = vC.a > 1.5 ? mix(0.25, 1.0, uNight) : uNight;
      on *= ${(o.gain ?? 1).toFixed(3)};
      gl_FragColor = vec4(vC.rgb * a * on, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const me = new THREE.Mesh(g, m);
  me.frustumCulled = false; me.layers.set(1); me.renderOrder = 5;
  return me;
}

