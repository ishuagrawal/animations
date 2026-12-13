// Organic and food models: the strawberry plant and its hero berry, the slices and their cut face,
// the mint, the succulent, shiratama on their plate, and the wooden spoons.
// Everything is dense, smooth geometry with designed detail rather than noise: achenes sitting in
// dimples laid out on the berry's phyllotactic spiral, trifoliate leaflets whose pleats follow the
// lateral veins out to each serration, decussate mint pairs on square stems, an echeveria rosette
// in golden-angle order. Painted detail (veins, the cut face, glaze) is canvas, drawn in the same
// parameter space as the geometry so lines land where the folds are.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, group, rng, lerp, clamp, smooth, TAU } from '../kit.js';
import { Cel } from '../cel.js';

const V3 = THREE.Vector3;
const GOLD = Math.PI * (3 - Math.sqrt(5)); // golden angle
const fract = (x) => x - Math.floor(x);

// =====================================================================================
// geometry helpers
// =====================================================================================

// grid surface: f(u, v, out) for u, v in [0, 1]; faces point along ∂v × ∂u (flip reverses)
function gridGeo(nu, nv, f, flip = false) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = new Float32Array((nu + 1) * (nv + 1) * 2), idx = [];
  const p = new V3();
  let k = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    f(i / nu, j / nv, p);
    pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
    uv[k * 2] = i / nu; uv[k * 2 + 1] = j / nv;
    k++;
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  weldNormals(g);
  return g;
}

// average normals of coincident vertices (lathe seams, poles, collapsed leaf bases)
function weldNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`;
    let e = map.get(k);
    if (!e) map.set(k, (e = []));
    e.push(i);
  }
  for (const e of map.values()) {
    if (e.length < 2) continue;
    let x = 0, y = 0, z = 0;
    for (const i of e) { x += n.getX(i); y += n.getY(i); z += n.getZ(i); }
    const l = Math.hypot(x, y, z) || 1;
    for (const i of e) n.setXYZ(i, x / l, y / l, z / l);
  }
}

// ExtrudeGeometry is flat-shaded: keep the flat caps, smooth the walls and bevel (group 1)
function smoothSides(g) {
  const p = g.attributes.position, n = g.attributes.normal, side = g.groups.find((q) => q.materialIndex === 1);
  if (!side) return;
  const acc = new Map(), key = (i) => `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`;
  for (let i = side.start; i < side.start + side.count; i++) {
    const k = key(i), e = acc.get(k) || [0, 0, 0];
    e[0] += n.getX(i); e[1] += n.getY(i); e[2] += n.getZ(i);
    acc.set(k, e);
  }
  for (let i = side.start; i < side.start + side.count; i++) {
    const e = acc.get(key(i)), l = Math.hypot(...e) || 1;
    n.setXYZ(i, e[0] / l, e[1] / l, e[2] / l);
  }
}

// a swept tube along a Catmull-Rom path; r(t) tapers it, shape(a) bends the round section
// (e.g. a rounded square for mint stems). Seamless sides, flat end caps.
function sweepGeo(pts, rFn, seg = 32, rseg = 10, { shape = null, caps = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p.clone() : new V3(...p))), false, 'centripetal');
  const fr = curve.computeFrenetFrames(seg, false);
  const pos = [], uv = [], idx = [];
  const P = new V3();
  const ring = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    curve.getPointAt(t, P);
    const N = fr.normals[i], B = fr.binormals[i], r = rFn(t);
    const row = [];
    for (let j = 0; j < rseg; j++) {
      const a = (j / rseg) * TAU, k = shape ? shape(a) : 1;
      const c = Math.cos(a) * r * k, s = Math.sin(a) * r * k;
      row.push([P.x + N.x * c + B.x * s, P.y + N.y * c + B.y * s, P.z + N.z * c + B.z * s]);
      pos.push(...row[j]); uv.push(j / rseg, t);
    }
    ring.push({ c: P.clone(), row });
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rseg; j++) {
    const a = i * rseg + j, b = i * rseg + ((j + 1) % rseg), c = a + rseg, d = b + rseg;
    idx.push(a, b, c, b, d, c);
  }
  if (caps) {
    for (const [ri, dir] of [[0, -1], [seg, 1]]) {
      const base = pos.length / 3;
      const { c, row } = ring[ri];
      pos.push(c.x, c.y, c.z); uv.push(0.5, ri / seg);
      for (const q of row) { pos.push(...q); uv.push(0.5, ri / seg); }
      for (let j = 0; j < rseg; j++) {
        const a = base + 1 + j, b = base + 1 + ((j + 1) % rseg);
        if (dir < 0) idx.push(base, b, a); else idx.push(base, a, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.curve = curve;
  return g;
}

// round the corners of a 2D polyline with small quadratic fillets
function fillet(pts, rad = 0.03, n = 5) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1], [px, py] = pts[i], [bx, by] = pts[i + 1];
    const la = Math.hypot(ax - px, ay - py), lb = Math.hypot(bx - px, by - py);
    const r = Math.min(rad, la * 0.45, lb * 0.45);
    const p0 = [px + ((ax - px) / la) * r, py + ((ay - py) / la) * r], p1 = [px + ((bx - px) / lb) * r, py + ((by - py) / lb) * r];
    for (let k = 0; k <= n; k++) {
      const t = k / n, s = 1 - t;
      out.push([s * s * p0[0] + 2 * s * t * px + t * t * p1[0], s * s * p0[1] + 2 * s * t * py + t * t * p1[1]]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// lathe with v = arc length along the profile (so painted bands land where they should)
function latheArc(prof, seg = 96) {
  const n = prof.length, L = [0];
  for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const pos = [], uv = [], idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i <= seg; i++) {
    const th = (i / seg) * TAU, [r, y] = prof[j];
    pos.push(Math.cos(th) * r, y, Math.sin(th) * r);
    uv.push(i / seg, L[j] / L[n - 1]);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  weldNormals(g);
  g.userData.arc = L.map((l) => l / L[n - 1]);
  return g;
}

// local leaf frame → world: X across, Y = blade normal, Z = forward
function frame(origin, fwd, up) {
  const z = fwd.clone().normalize();
  const x = new V3().crossVectors(up, z).normalize();
  const y = new V3().crossVectors(z, x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(origin);
}
const placed = (geo, m) => geo.applyMatrix4(m);
const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g : g)), false);
const keep = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; };

function addColor(g, fn) {
  const p = g.attributes.position, uv = g.attributes.uv, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(uv.getX(i), uv.getY(i), col, i); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (o.wrap) t.wrapS = THREE.RepeatWrapping;
  return t;
}

// a leaf's two faces: the underside is paler and a little yellower
const BACK = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(0.92, 1.1, 0.86), 0.3) * 1.12;`);
};
const leafMat = (color, o = {}) => Cel(color, { rim: 0.9, half: 0.08, texAmt: 0.02, side: THREE.DoubleSide, shade: 0xd8eaff, key: 'leafBack', patch: BACK, ...o });

// =====================================================================================
// the strawberry: profile, body, achenes, calyx, cut face
// =====================================================================================

// normalised profile (radius, height): tip at y = −1, broad shoulders near y ≈ 0.4, a shallow
// dimple at the top where the calyx sits. Real berries are ~1.2× longer than wide.
const BERRY_PTS = [[0, -1], [0.06, -0.985], [0.15, -0.93], [0.27, -0.82], [0.42, -0.62], [0.56, -0.4], [0.68, -0.15], [0.77, 0.1], [0.815, 0.33], [0.81, 0.52], [0.76, 0.69], [0.64, 0.84], [0.47, 0.94], [0.3, 0.975], [0.17, 0.96], [0.07, 0.925], [0, 0.91]];
const PROF_N = 120;
const PROF = (() => {
  const c = new THREE.CatmullRomCurve3(BERRY_PTS.map(([r, y]) => new V3(r, y, 0)), false, 'centripetal');
  const pts = c.getSpacedPoints(PROF_N).map((p) => [Math.max(0, p.x), p.y]);
  pts[0][0] = 0; pts[PROF_N][0] = 0;
  return pts;
})();
const PROF_LEN = PROF.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - PROF[i - 1][0], p[1] - PROF[i - 1][1]) : 0), 0);
const PROF_IMAX = PROF.reduce((m, p, i) => (p[0] > PROF[m][0] ? i : m), 0);
function profAt(v) {
  const x = clamp(v) * PROF_N, i = Math.min(PROF_N - 1, Math.floor(x)), f = x - i;
  return [lerp(PROF[i][0], PROF[i + 1][0], f), lerp(PROF[i][1], PROF[i + 1][1], f)];
}
// height of the top surface at radius rho (normalised), for draping the sepals
function topY(rho) {
  if (rho >= PROF[PROF_IMAX][0]) return PROF[PROF_IMAX][1];
  for (let i = PROF_IMAX; i < PROF_N; i++) {
    const [r0, y0] = PROF[i], [r1, y1] = PROF[i + 1];
    if (rho <= r0 && rho >= r1) return lerp(y0, y1, (r0 - rho) / Math.max(r0 - r1, 1e-6));
  }
  return PROF[PROF_N][1];
}
// gentle lobing so it is not a perfect solid of revolution (3 soft lobes, a touch of heart flattening)
const lobe = (th, v) => 1 + (0.016 * Math.cos(3 * th + 0.6) + 0.007 * Math.cos(5 * th + 2.1)) * Math.sin(Math.PI * clamp(v * 1.15));
function berryPoint(u, v, H, out) {
  const [r, y] = profAt(v), th = u * TAU, k = lobe(th, v);
  return out.set(Math.cos(th) * r * k * 1.02 * H, y * H, Math.sin(th) * r * k * 0.985 * H);
}

// achene layout: a Fibonacci lattice over the berry's surface area (so the spirals read)
function acheneLayout(N, vA, vB) {
  const cum = [0];
  for (let i = 1; i <= PROF_N; i++) cum.push(cum[i - 1] + (PROF[i][0] + PROF[i - 1][0]) / 2);
  const at = (v) => { const x = v * PROF_N, i = Math.min(PROF_N - 1, Math.floor(x)); return lerp(cum[i], cum[i + 1], x - i); };
  const cA = at(vA), cB = at(vB), out = [];
  for (let k = 0; k < N; k++) {
    const c = lerp(cA, cB, (k + 0.5) / N);
    let i = 0;
    while (i < PROF_N - 1 && cum[i + 1] < c) i++;
    const v = (i + (c - cum[i]) / Math.max(cum[i + 1] - cum[i], 1e-9)) / PROF_N;
    out.push({ u: fract((k * GOLD) / TAU + 0.13), v });
  }
  return out;
}

// colour + normal maps in the lathe's (u = angle, v = profile) space: a ripe gradient (deep at
// the tip, paler toward the shoulders) and a dimple for every achene
function berryMaps(H, seeds, pal, res) {
  const W = res, Hh = res >> 1;
  const arc = PROF_LEN * H;
  const rho = 0.045 * H, depth = 0.32 * rho;
  const h = new Float32Array(W * Hh);
  for (const s of seeds) {
    const r = Math.max(profAt(s.v)[0] * H, 0.15 * H);
    const rx = (rho / (TAU * r)) * W, ry = ((rho * 1.25) / arc) * Hh;
    const cx = s.u * W, cy = s.v * Hh;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      if (y < 0 || y >= Hh) continue;
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        const k = 1 - d2;
        h[y * W + (((x % W) + W) % W)] -= depth * k * k;
      }
    }
  }
  const nc = canvas(W, Hh), ng = nc.getContext('2d'), nd = ng.createImageData(W, Hh);
  for (let y = 0; y < Hh; y++) {
    const r = Math.max(profAt((y + 0.5) / Hh)[0] * H, 0.05 * H);
    const sx = (TAU * r) / W, sy = arc / Hh;
    const y0 = Math.max(0, y - 1), y1 = Math.min(Hh - 1, y + 1);
    for (let x = 0; x < W; x++) {
      const xl = (x + W - 1) % W, xr = (x + 1) % W;
      const gx = (h[y * W + xr] - h[y * W + xl]) / (2 * sx), gy = (h[y1 * W + x] - h[y0 * W + x]) / ((y1 - y0) * sy || 1);
      const l = Math.hypot(gx, gy, 1);
      const o = ((Hh - 1 - y) * W + x) * 4;
      nd.data[o] = (-gx / l * 0.5 + 0.5) * 255; nd.data[o + 1] = (-gy / l * 0.5 + 0.5) * 255; nd.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; nd.data[o + 3] = 255;
    }
  }
  ng.putImageData(nd, 0, 0);
  // colour
  const cw = W, ch = Hh, cc = canvas(cw, ch), cg = cc.getContext('2d');
  const grad = cg.createLinearGradient(0, ch, 0, 0);
  for (const [t, c] of pal.stops) grad.addColorStop(t, c);
  cg.fillStyle = grad; cg.fillRect(0, 0, cw, ch);
  // a faint darker well around each achene
  for (const s of seeds) {
    const r = Math.max(profAt(s.v)[0] * H, 0.15 * H);
    const rx = (rho * 1.25 / (TAU * r)) * cw, ry = ((rho * 1.5) / arc) * ch;
    for (const ox of [-cw, 0, cw]) {
      const cx = s.u * cw + ox, cy = (1 - s.v) * ch;
      if (cx < -rx || cx > cw + rx) continue;
      cg.save(); cg.translate(cx, cy); cg.scale(rx, ry);
      // the pocket: shadowed on its upper wall (toward the calyx), a lit lip below the seed
      const rg = cg.createRadialGradient(0, -0.2, 0, 0, -0.2, 1);
      rg.addColorStop(0, pal.well); rg.addColorStop(0.6, pal.well); rg.addColorStop(1, 'rgba(0,0,0,0)');
      cg.fillStyle = rg; cg.beginPath(); cg.arc(0, -0.2, 1, 0, TAU); cg.fill();
      cg.fillStyle = pal.lip; cg.beginPath(); cg.ellipse(0, 0.66, 0.45, 0.16, 0, 0, TAU); cg.fill();
      cg.restore();
    }
  }
  const map = tex(cc, { wrap: true }), normalMap = tex(nc, { linear: true, wrap: true });
  return { map, normalMap };
}

// the berry's glossy finish: the sun's hard highlight (cel spec) plus a fixed "window" reflection
// that the achene dimples break up into a scatter of small glints
const GLOSS = (amt) => (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    {
      vec3 Vv = normalize(vViewPosition);
      vec3 Rr = reflect(-Vv, normal);
      // a four-pane window up and to the left behind the camera, seen in the skin
      vec3 wd = normalize(vec3(-0.42, 0.5, 0.76));
      vec3 wx = normalize(cross(vec3(0.0, 1.0, 0.0), wd)), wy = cross(wd, wx);
      float rz = dot(Rr, wd);
      vec2 q = vec2(dot(Rr, wx), dot(Rr, wy)) / max(rz, 1e-3);
      // a rounded pane (superellipse), soft-edged with a fixed width so dimples break it into glints
      vec2 qa = abs(vec2(q.x / 0.16, (q.y + 0.03) / 0.24));
      float bx = pow(pow(qa.x, 4.0) + pow(qa.y, 4.0), 0.25);
      float pane = (1.0 - smoothstep(0.8, 1.0, bx)) * smoothstep(0.2, 0.4, rz);
      totalEmissiveRadiance += vec3(1.0, 0.97, 0.95) * pane * ${amt.toFixed(3)};
    }`);
};

const PAL = {
  ripe: {
    stops: [[0, '#b80f24'], [0.08, '#cf1a2e'], [0.35, '#e52a3b'], [0.62, '#ee3a40'], [0.8, '#f25a46'], [0.9, '#f58a66'], [1, '#f7c49a']],
    well: 'rgba(110,0,24,0.3)', lip: 'rgba(255,160,140,0.16)', seed: 0xf6dc78, seedGreen: 0xdcd878, calyx: 0x5cab47, gloss: 0.45,
  },
  green: {
    stops: [[0, '#f2f6dc'], [0.25, '#e2f0bc'], [0.6, '#cfe8a0'], [0.9, '#bfe08c'], [1, '#b2d882']],
    well: 'rgba(60,110,40,0.22)', lip: 'rgba(255,255,220,0.3)', seed: 0xe8d66c, seedGreen: 0xc8d870, calyx: 0x5aa84a, gloss: 0.35,
  },
};

// sepal: a lanceolate blade draped over the shoulder, lifting off and curling at the tip, with a
// shallow trough along the midrib and a few teeth near the tip
function sepalGeo(H, phi, Ln, Wn, R) {
  const K = 44, gap = 0.022, lift = 0.4 + R() * 0.12;
  const path = [];
  let rho = 0.07, y = topY(rho) + gap, ang = 0;
  path.push([rho, y, 0]);
  const ds = Ln / K;
  for (let k = 1; k <= K; k++) {
    const s = k / K;
    if (s <= lift) {
      const e = 0.01, sl = (topY(rho + e) - topY(rho)) / e;
      ang = Math.atan(sl);
      rho += Math.cos(ang) * ds;
      y = topY(rho) + gap + 0.02 * s;
    } else {
      const q = (s - lift) / (1 - lift);
      ang += (1.25 * q - 0.1) * (ds / (Ln * (1 - lift))) * 2.2;
      rho += Math.cos(ang) * ds; y += Math.sin(ang) * ds;
    }
    path.push([rho, y, ang]);
  }
  for (let k = 1; k < path.length; k++) path[k][2] = Math.atan2(path[k][1] - path[k - 1][1], path[k][0] - path[k - 1][0]);
  path[0][2] = path[1][2];
  const twist = (R() - 0.5) * 0.5, off = R() * 0.5;
  return gridGeo(8, K, (u, v, p) => {
    const t = u * 2 - 1, s = v, k = Math.round(v * K);
    const [pr, py, pa] = path[k];
    let w = s < 0.28 ? 0.5 + 0.5 * Math.sin((s / 0.28) * Math.PI / 2) : Math.pow((1 - s) / 0.72, 0.9);
    if (s > 0.42) { const q = ((s - 0.42) / 0.58) * 3 + (t < 0 ? off : 0); w *= 1 - 0.16 * Math.pow(1 - fract(q), 1.6); }
    w *= (Wn / 2) * H;
    const ph = phi + twist * s * 0.4;
    const ax = new V3(-Math.sin(ph), 0, Math.cos(ph)), nr = new V3(-Math.sin(pa) * Math.cos(ph), Math.cos(pa), -Math.sin(pa) * Math.sin(ph));
    p.set(pr * Math.cos(ph) * H, py * H, pr * Math.sin(ph) * H)
      .addScaledVector(ax, t * w)
      .addScaledVector(nr, 0.32 * w * t * t + 0.004 * H);
  }, true);
}

function calyxGeo(H, R) {
  const parts = [];
  const n = 10;
  for (let k = 0; k < n; k++) {
    const big = k % 2 === 0;
    const phi = (k / n) * TAU + (R() - 0.5) * 0.22;
    parts.push(keep(sepalGeo(H, phi, (big ? 0.72 : 0.55) * (0.9 + R() * 0.2), big ? 0.27 : 0.19, R)));
  }
  // the receptacle where they meet, and the short stem (straight up into the runner)
  const cap = new THREE.SphereGeometry(0.15 * H, 24, 12);
  cap.scale(1, 0.45, 1); cap.translate(0, (PROF[PROF_N][1] + 0.05) * H, 0);
  parts.push(keep(cap));
  parts.push(keep(sweepGeo([[0, 0.9 * H, 0], [0, 1.15 * H, 0.002 * H], [0, 1.42 * H, 0]], (t) => H * (0.06 - 0.005 * t + 0.03 * Math.pow(1 - t, 6)), 12, 14)));
  return merge(parts);
}

// a whole strawberry: { body, calyx, seeds } (not parented). H = half-length.
export function makeBerry(H, palName = 'ripe', o = {}) {
  const pal = PAL[palName];
  const R = rng(o.seed ?? 7);
  const nU = o.nu ?? 160;
  const body = gridGeo(nU, PROF_N, (u, v, p) => berryPoint(u, v, H, p));
  const seeds = acheneLayout(o.seeds ?? 420, 0.02, 0.87);
  const maps = berryMaps(H, seeds, pal, o.res ?? 2048);
  const bodyM = Cel(0xffffff, {
    map: maps.map, spec: 0.9, specSize: 0.035, rim: 1.0, half: 0.1, texAmt: 0.0, shade: 0xffe2dc,
    key: 'berry' + palName, patch: GLOSS(pal.gloss),
  });
  bodyM.normalMap = maps.normalMap;
  bodyM.normalScale = new THREE.Vector2(1, 1);
  const bodyMesh = new THREE.Mesh(body, bodyM);
  // achenes: tiny ellipsoids nestled in the dimples, long axis down the meridian
  const sg = new THREE.SphereGeometry(1, 10, 8);
  const seedM = Cel(0xffffff, { spec: 0.8, specSize: 0.14, rim: 0.4, half: 0.14, texAmt: 0, shadeAmt: 0.55 });
  const im = new THREE.InstancedMesh(sg, seedM, seeds.length);
  const P = new V3(), Pu = new V3(), Pv = new V3(), Nn = new V3(), Tt = new V3(), Xx = new V3(), m4 = new THREE.Matrix4(), col = new THREE.Color();
  const sz = H / 0.3;
  seeds.forEach((s, i) => {
    berryPoint(s.u, s.v, H, P);
    berryPoint(s.u + 0.002, s.v, H, Pu).sub(P);
    berryPoint(s.u, s.v + 0.002, H, Pv).sub(P);
    Nn.crossVectors(Pv, Pu).normalize();
    Tt.copy(Pv).normalize().negate();
    Xx.crossVectors(Nn, Tt).normalize();
    const k = (0.7 + 0.22 * Math.sin(Math.PI * s.v)) * sz;
    m4.makeBasis(Xx.multiplyScalar(0.0058 * k), Nn.clone().multiplyScalar(0.0034 * k), Tt.multiplyScalar(0.0105 * k));
    m4.setPosition(P.addScaledVector(Nn, -0.0016 * sz));
    im.setMatrixAt(i, m4);
    im.setColorAt(i, col.set(pal.seed).lerp(new THREE.Color(pal.seedGreen), smooth(0.6, 0.86, s.v) * 0.7 + 0.15 * Math.sin(i * 7.1) * 0.5));
  });
  im.castShadow = false; im.receiveShadow = true; im.userData.line = 0;
  const calyx = calyxGeo(H, R);
  const calyxM = leafMat(pal.calyx, { rim: 0.8, half: 0.1, map: sepalTex() });
  return { body: bodyMesh, seeds: im, calyx, calyxM, bodyM, seedM };
}

let _sepalTex;
function sepalTex() {
  if (_sepalTex) return _sepalTex;
  const c = canvas(128, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 256, 0, 0);
  gr.addColorStop(0, '#d7ead0'); gr.addColorStop(0.25, '#ffffff'); gr.addColorStop(1, '#f2fbe6');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = 'rgba(255,255,230,0.75)'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(64, 256); g.lineTo(64, 20); g.stroke();
  g.strokeStyle = 'rgba(40,90,30,0.25)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(70, 256); g.lineTo(68, 30); g.stroke();
  return (_sepalTex = tex(c));
}

// ---------- the cut face ----------
// heart outline in "cap space": x = radius / 0.27 (world.js scales x by the cut half-width, ≈0.27
// through the middle), y = 0 at the tip … ≈1 at the shoulders, with the calyx notch at the top
const HEART = PROF.map(([r, y]) => [(r * 0.3) / 0.27, (y + 1) / 2]);
const HEART_XM = Math.max(...HEART.map((p) => p[0]));
function heartPts(w, h) {
  const right = HEART.map(([x, y]) => [x * w, y * h]);
  const left = HEART.slice(1, -1).reverse().map(([x, y]) => [-x * w, y * h]);
  return right.concat(left);
}
function heartShape(w, h) {
  const pts = heartPts(w, h), s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}
function heartUV(geo, w, h) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * w * HEART_XM), p.getY(i) / h);
}

// the cut face: deep red skin line, red cortex, a pink blush into white flesh, the pale pith up
// the middle, vascular strands fanning out to every achene, achenes cut through on the rim.
// core 0..1: how near the centre the cut is (outer slices are mostly red).
const _secCache = new Map();
let _secField = null;
function sectionTex(core = 1) {
  if (_secCache.has(core)) return _secCache.get(core);
  const W = 640, Hh = 1024, XS = 0.27, YS = 0.6; // physical scale of cap space
  const poly = heartPts(1, 1).map(([x, y]) => [x * XS, y * YS]);
  const toPx = (X, Y) => [(X / XS / HEART_XM) * 0.5 * W + W / 2, (1 - Y / YS) * Hh];
  const c = canvas(W, Hh), g = c.getContext('2d');
  // 1. distance-shaded fill, computed at low resolution and smoothed up
  const lw = 200, lh = 320, low = canvas(lw, lh), lg = low.getContext('2d'), img = lg.createImageData(lw, lh);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const SKIN = [196, 18, 40], RED = [228, 36, 54], PINK = [244, 92, 104], BLUSH = [255, 186, 188], WHITE = [255, 242, 238], PITH = [255, 251, 247];
  // signed distance to the outline (shared by every cut-face texture)
  if (!_secField) {
    _secField = new Float32Array(lw * lh);
    for (let py = 0; py < lh; py++) for (let px = 0; px < lw; px++) {
      const X = (((px + 0.5) / lw) * 2 - 1) * HEART_XM * XS, Y = (1 - (py + 0.5) / lh) * YS;
      let inside = false, d = 1e9;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) inside = !inside;
        const ex = xj - xi, ey = yj - yi, t = clamp(((X - xi) * ex + (Y - yi) * ey) / (ex * ex + ey * ey + 1e-12));
        d = Math.min(d, Math.hypot(X - xi - ex * t, Y - yi - ey * t));
      }
      _secField[py * lw + px] = inside ? d : -d;
    }
  }
  for (let py = 0; py < lh; py++) for (let px = 0; px < lw; px++) {
    const X = (((px + 0.5) / lw) * 2 - 1) * HEART_XM * XS, Y = (1 - (py + 0.5) / lh) * YS;
    const sd = _secField[py * lw + px], inside = sd > 0, d = Math.abs(sd);
    let col = SKIN;
    if (inside) {
      col = mix(RED, PINK, smooth(0.006, 0.04, d));
      col = mix(col, BLUSH, smooth(0.03, 0.07, d) * (0.45 + 0.55 * core));
      col = mix(col, WHITE, smooth(0.06, 0.11, d) * core);
      const e = (X / (0.026 * core + 0.008)) ** 2 + ((Y - 0.62 * YS) / (0.21 * YS)) ** 2;
      col = mix(col, PITH, smooth(1.0, 0.55, e) * (0.4 + 0.6 * core));
      if (d < 0.004) col = mix(SKIN, col, d / 0.004);
    }
    const o = (py * lw + px) * 4;
    img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
  }
  lg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(low, 0, 0, W, Hh);
  // outline helpers (physical units, right side)
  const right = HEART.map(([x, y]) => [x * XS, y * YS]);
  const cum = [0];
  for (let i = 1; i < right.length; i++) cum.push(cum[i - 1] + Math.hypot(right[i][0] - right[i - 1][0], right[i][1] - right[i - 1][1]));
  const total = cum[cum.length - 1];
  const along = (f) => {
    const L = f * total; let i = 1;
    while (i < cum.length - 1 && cum[i] < L) i++;
    const t = (L - cum[i - 1]) / (cum[i] - cum[i - 1]), a = right[i - 1], b = right[i];
    const nx = b[1] - a[1], ny = -(b[0] - a[0]), nl = Math.hypot(nx, ny) || 1;
    return { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], n: [nx / nl, ny / nl] };
  };
  // 2. vascular strands: from the pith out to the skin, fanning like a fountain
  g.lineCap = 'round';
  for (const sd of [-1, 1]) {
    const nF = 15;
    for (let i = 0; i < nF; i++) {
      const f = 0.07 + (0.8 * i) / (nF - 1);
      const { p } = along(f);
      const Yi = lerp(0.2, 0.86, Math.pow(f / 0.87, 0.9)) * YS;
      const a = toPx(sd * (0.006 + 0.02 * core), Yi), b = toPx(sd * p[0] * 0.97, p[1] - 0.002), m = toPx(sd * p[0] * 0.45, lerp(Yi, p[1], 0.35) + 0.01);
      for (const [lw2, st] of [[7, `rgba(255,214,216,${0.22 + 0.2 * core})`], [2.6, `rgba(255,246,244,${0.35 + 0.35 * core})`]]) {
        g.strokeStyle = st; g.lineWidth = lw2;
        g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...m, ...b); g.stroke();
      }
    }
    // short pale streaks in the red cortex between the strands
    for (let i = 0; i < 30; i++) {
      const f = 0.06 + (0.84 * (i + 0.5)) / 30;
      const { p, n } = along(f);
      const a = toPx(sd * (p[0] - n[0] * 0.006), p[1] - n[1] * 0.006), b = toPx(sd * (p[0] - n[0] * 0.03), p[1] - n[1] * 0.03);
      g.strokeStyle = 'rgba(255,170,178,0.35)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    }
    // 3. achenes cut through on the rim, half inside the skin line
    for (let i = 0; i < 17; i++) {
      const f = 0.05 + (0.86 * (i + (sd > 0 ? 0.3 : 0.75))) / 17;
      const { p, n } = along(f);
      const [cx, cy] = toPx(sd * (p[0] - n[0] * 0.0025), p[1] - n[1] * 0.0025);
      const ang = Math.atan2(-n[1], sd * n[0]);
      g.save(); g.translate(cx, cy); g.rotate(-ang);
      g.fillStyle = '#9c1020'; g.beginPath(); g.ellipse(0, 0, 9, 11, 0, 0, TAU); g.fill();
      g.fillStyle = '#f2cd52'; g.beginPath(); g.ellipse(-1, 0, 6, 8, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,230,0.8)'; g.beginPath(); g.ellipse(-3, -2, 2, 3, 0, 0, TAU); g.fill();
      g.restore();
    }
  }
  const t = tex(c);
  _secCache.set(core, t);
  return t;
}

// the cut face world.js lays on the blade: shape space as above, scaled (half, 0.6)
function capGeo() {
  const geo = new THREE.ShapeGeometry(heartShape(1, 1), 1);
  heartUV(geo, 1, 1);
  return geo;
}

// =====================================================================================
// leaves
// =====================================================================================

// strawberry leaflet (local: X across, Y up, Z forward). Obovate with a wedge base, coarse
// forward-pointing teeth, a V fold along the midrib, and pleats that fall into each lateral vein.
const SL = { s0: 0.2, teeth: 9, drift: 0.13 };
function strawLeafletGeo(L, W, o = {}) {
  const { s0, teeth, drift } = SL, P = (1 - s0) / teeth;
  const fold = o.fold ?? 0.34, pleat = o.pleat ?? 0.09, droop = o.droop ?? 0.14, asym = o.asym ?? 0, roll = o.roll ?? 0;
  return gridGeo(12, 84, (u, v, p) => {
    const t = u * 2 - 1, s = v, at = Math.abs(t), side = t < 0 ? -1 : 1, off = side < 0 ? 0.35 : 0;
    let w = Math.pow(Math.sin(Math.PI * Math.pow(s, 1.25)), 0.62);
    if (s > s0) { const q = (s - s0) / P + off; w *= 1 - 0.11 * Math.pow(1 - fract(q), 1.7) * smooth(s0, s0 + 0.06, s) * (1 - smooth(0.9, 1, s) * 0.6); }
    w *= (W / 2) * (1 + asym * side);
    const ph = (s + (1 - at) * drift - s0) / P + off;
    let y = fold * Math.pow(at, 1.5) * w - droop * L * s * s;
    y -= pleat * w * (0.5 + 0.5 * Math.cos(TAU * ph)) * Math.sin(Math.PI * Math.min(1, at * 1.15)) * smooth(0.05, 0.25, s);
    y += roll * t * w;
    p.set(t * w, y, s * L);
  });
}

// the leaflet's painted face, in the same (u across, v along) space as the geometry
let _strawTex;
function strawLeafTex() {
  if (_strawTex) return _strawTex;
  const S = 512, c = canvas(S, S), g = c.getContext('2d');
  const { s0, teeth, drift } = SL, P = (1 - s0) / teeth;
  const X = (u) => u * S, Y = (v) => (1 - v) * S;
  // base: lighter along the midrib, deeper toward the margin
  const gr = g.createLinearGradient(0, 0, S, 0);
  gr.addColorStop(0, '#3f8a3e'); gr.addColorStop(0.3, '#4f9c45'); gr.addColorStop(0.5, '#62ad50'); gr.addColorStop(0.7, '#4f9c45'); gr.addColorStop(1, '#3f8a3e');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const vein = (side, k) => { const off = side < 0 ? 0.35 : 0; const sk = s0 + (k - off) * P; return [[0.5, sk - drift], [side > 0 ? 1 : 0, sk]]; };
  // quilted panels: a soft light pillow between each pair of veins
  for (const side of [-1, 1]) for (let k = 0; k <= teeth; k++) {
    const [a, b] = vein(side, k), [a2, b2] = vein(side, k + 1);
    const cx = X(lerp(lerp(a[0], b[0], 0.55), lerp(a2[0], b2[0], 0.55), 0.5)), cy = Y(lerp(lerp(a[1], b[1], 0.55), lerp(a2[1], b2[1], 0.55), 0.5));
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.09);
    rg.addColorStop(0, 'rgba(190,230,120,0.32)'); rg.addColorStop(1, 'rgba(190,230,120,0)');
    g.fillStyle = rg; g.fillRect(cx - S * 0.1, cy - S * 0.1, S * 0.2, S * 0.2);
  }
  // lateral veins: a sunk shadow line, then the pale vein
  g.lineCap = 'round';
  for (const side of [-1, 1]) for (let k = 0; k <= teeth; k++) {
    const [a, b] = vein(side, k);
    if (b[1] > 1.02 || b[1] < s0 - 0.02) continue;
    const m = [lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5) + 0.012];
    g.strokeStyle = 'rgba(25,70,30,0.35)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(X(a[0]), Y(a[1]) + 3); g.quadraticCurveTo(X(m[0]), Y(m[1]) + 3, X(b[0]), Y(b[1]) + 3); g.stroke();
    g.strokeStyle = 'rgba(214,240,160,0.8)'; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.quadraticCurveTo(X(m[0]), Y(m[1]), X(b[0]), Y(b[1])); g.stroke();
  }
  // midrib
  g.strokeStyle = 'rgba(25,70,30,0.3)'; g.lineWidth = 9;
  g.beginPath(); g.moveTo(X(0.5) + 3, Y(0)); g.lineTo(X(0.5) + 2, Y(0.97)); g.stroke();
  g.strokeStyle = 'rgba(222,244,170,0.95)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(X(0.5), Y(0)); g.lineTo(X(0.5), Y(0.97)); g.stroke();
  // a thin lighter margin
  for (const x of [0, S]) { const e = g.createLinearGradient(x, 0, x ? x - 16 : 16, 0); e.addColorStop(0, 'rgba(200,236,140,0.55)'); e.addColorStop(1, 'rgba(200,236,140,0)'); g.fillStyle = e; g.fillRect(x ? x - 16 : 0, 0, 16, S); }
  return (_strawTex = tex(c));
}

// mint leaf (local: X across, Y up, Z forward): ovate, acute tip, rounded base, fine teeth, a
// rugose quilted surface puffing up between arcuate veins
const ML = { teeth: 11, s0: 0.12, nv: 6 };
function mintLeafGeo(L, W, o = {}) {
  const fold = o.fold ?? 0.24, quilt = o.quilt ?? 0.09, droop = o.droop ?? 0.16, curl = o.curl ?? 0;
  const { teeth, s0 } = ML, P = (0.96 - s0) / teeth;
  return gridGeo(o.nu ?? 10, o.nv ?? 48, (u, v, p) => {
    const t = u * 2 - 1, s = v, at = Math.abs(t), side = t < 0 ? -1 : 1;
    let w = s < 0.32 ? Math.pow(Math.sin(((s / 0.32) * Math.PI) / 2), 0.7) : Math.pow(Math.cos(((s - 0.32) / 0.68) * Math.PI / 2), 1.05);
    if (s > s0 && s < 0.97) { const q = (s - s0) / P + (side < 0 ? 0.4 : 0); w *= 1 - 0.075 * Math.pow(1 - fract(q), 1.6) * smooth(s0, s0 + 0.05, s); }
    w *= W / 2;
    const ph = (s - 0.05 - 0.2 * Math.pow(at, 1.3)) / 0.135;
    let y = fold * Math.pow(at, 1.4) * w - droop * L * s * s + curl * L * Math.pow(at, 2) * s;
    y += quilt * w * Math.pow(Math.sin(Math.PI * clamp(fract(ph))), 2) * Math.pow(Math.sin(Math.PI * Math.min(1, at * 1.08)), 0.8) * smooth(0.04, 0.2, s) * (ph > 0 ? 1 : 0);
    p.set(t * w, y, s * L);
  });
}

let _mintTex;
function mintLeafTex() {
  if (_mintTex) return _mintTex;
  const S = 512, c = canvas(S, S), g = c.getContext('2d');
  const X = (u) => u * S, Y = (v) => (1 - v) * S;
  const gr = g.createLinearGradient(0, 0, S, 0);
  gr.addColorStop(0, '#3e9a4c'); gr.addColorStop(0.32, '#56b45c'); gr.addColorStop(0.5, '#6cc266'); gr.addColorStop(0.68, '#56b45c'); gr.addColorStop(1, '#3e9a4c');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const veinPt = (k, at, side) => { const s = 0.05 + 0.135 * k + 0.2 * Math.pow(at, 1.3); return [0.5 + side * at * 0.5, s]; };
  // puffs between veins
  for (const side of [-1, 1]) for (let k = 0; k < 7; k++) for (const at of [0.3, 0.68]) {
    const [x, y] = veinPt(k + 0.5, at, side);
    if (y > 0.95) continue;
    const rg = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), S * 0.07);
    rg.addColorStop(0, 'rgba(200,245,150,0.35)'); rg.addColorStop(1, 'rgba(200,245,150,0)');
    g.fillStyle = rg; g.fillRect(X(x) - S * 0.08, Y(y) - S * 0.08, S * 0.16, S * 0.16);
  }
  g.lineCap = 'round';
  for (const side of [-1, 1]) for (let k = 0; k < 6; k++) {
    const pts = [];
    for (let i = 0; i <= 12; i++) pts.push(veinPt(k, (i / 12) * 0.92, side));
    for (const [lw, st, dy] of [[4, 'rgba(20,80,30,0.2)', 3], [2.2, 'rgba(210,248,170,0.6)', 0]]) {
      g.strokeStyle = st; g.lineWidth = lw; g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y) + dy) : g.moveTo(X(x), Y(y) + dy)));
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(20,80,30,0.3)'; g.lineWidth = 8; g.beginPath(); g.moveTo(X(0.5) + 3, Y(0)); g.lineTo(X(0.5) + 2, Y(0.98)); g.stroke();
  g.strokeStyle = 'rgba(220,250,180,0.95)'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(X(0.5), Y(0)); g.lineTo(X(0.5), Y(0.98)); g.stroke();
  for (const x of [0, S]) { const e = g.createLinearGradient(x, 0, x ? x - 14 : 14, 0); e.addColorStop(0, 'rgba(210,250,160,0.5)'); e.addColorStop(1, 'rgba(210,250,160,0)'); g.fillStyle = e; g.fillRect(x ? x - 14 : 0, 0, 14, S); }
  return (_mintTex = tex(c));
}

// =====================================================================================
// pots
// =====================================================================================
function soilDisc(r, y, R, o = {}) {
  const geo = gridGeo(72, 14, (u, v, p) => {
    const th = u * TAU, rr = v * r;
    const clod = 0.012 * Math.sin(th * 7 + v * 9) * Math.sin(v * 11 + th * 3) + 0.008 * Math.sin(th * 13 - v * 17);
    p.set(Math.cos(th) * rr, y + (o.mound ?? 0.05) * (1 - v * v) + clod * v, Math.sin(th) * rr);
  }, true);
  return geo;
}
function pebbles(parent, n, r, y, cols, R, size = [0.02, 0.045]) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const im = new THREE.InstancedMesh(geo, Cel(0xffffff, { rim: 0.4, half: 0.08, spec: 0.2, texAmt: 0 }), n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = i * GOLD, rr = r * Math.sqrt((i + 0.5) / n) * (0.92 + R() * 0.08), s = lerp(size[0], size[1], R());
    q.setFromEuler(e.set(R() * 3, R() * 3, R() * 3));
    m.compose(new V3(Math.cos(a) * rr, y + s * 0.3, Math.sin(a) * rr), q, new V3(s, s * (0.6 + R() * 0.3), s * (0.8 + R() * 0.3)));
    im.setMatrixAt(i, m);
    im.setColorAt(i, c.set(cols[Math.floor(R() * cols.length)]));
  }
  im.castShadow = true; im.receiveShadow = true; im.userData.line = 0.35;
  parent.add(im);
  return im;
}

// =====================================================================================
// builders called from props.js
// =====================================================================================

// the strawberry plant on the upper shelf, the hanging berry, its cut face and the clip plane.
// Returns the S fields world.js and fx.js use: runner, berry, berryBody, berryCalyx, berryCap, berryClip.
export function buildStrawberry(root, POS) {
  const R = rng(5);
  const out = {};
  const g = group(root, ...POS.berryPot);
  const stemM = Cel(0x6fa35a, { rim: 0.6, half: 0.06 });
  // terracotta pot with a rolled rim
  {
    const potM = Cel(0xc9714a, { tex: 'concrete', texAmt: 0.05, texScale: 2, rim: 0.6, half: 0.06 });
    const prof = fillet([[0, 0], [0.74, 0], [0.8, 0.06], [0.99, 1.32], [1.1, 1.35], [1.13, 1.42], [1.13, 1.53], [1.09, 1.56], [1.0, 1.56], [0.95, 1.5], [0.92, 1.36]], 0.03, 5);
    mesh(latheArc(prof, 96), potM, g, [0, 0, 0], [0, 0, 0], { line: 0.8 });
    const soilM = Cel(0x4a3428, { tex: 'concrete', texAmt: 0.15, texScale: 6, rim: 0, half: 0.03 });
    mesh(soilDisc(0.94, 1.36, R, { mound: 0.07 }), soilM, g, [0, 0, 0], [0, 0, 0], { line: 0.3 });
    pebbles(g, 34, 0.85, 1.4, ['#f2efe8', '#e6e2da', '#cfc8bc'], R, [0.014, 0.03]);
  }
  // crown
  mesh(new THREE.SphereGeometry(0.11, 24, 12), Cel(0x7a8a4a, { rim: 0.4 }), g, [0, 1.44, 0], [0, 0, 0], { scale: [1, 0.6, 1], line: 0.5 });
  // trifoliate leaves on arching petioles
  const leafA = [], leafB = [], petioles = [];
  for (let i = 0; i < 11; i++) {
    const a = i * GOLD + 0.3 + (R() - 0.5) * 0.2, len = 0.95 + Math.pow(R(), 0.7) * 1.55;
    const outv = new V3(Math.cos(a), 0, Math.sin(a)), spread = 0.42 + 0.18 * (1 - len / 2.5);
    const tip = new V3(outv.x * len * spread, 1.44 + len * 0.86, outv.z * len * spread);
    const pg = sweepGeo([[outv.x * 0.05, 1.44, outv.z * 0.05], [outv.x * len * 0.08, 1.44 + len * 0.5, outv.z * len * 0.08], [outv.x * len * spread * 0.62, 1.44 + len * 0.83, outv.z * len * spread * 0.62], tip], (t) => 0.021 - 0.008 * t, 40, 10);
    petioles.push(keep(pg));
    // blade frame: forward = outward, tipped down a little; normal mostly up, leaning outward
    const fwd = outv.clone().add(new V3(0, -0.12 - R() * 0.25, 0)).normalize();
    const up = new V3(0, 1, 0).addScaledVector(outv, 0.25).normalize();
    for (const j of [-1, 0, 1]) {
      const f = fwd.clone().applyAxisAngle(up, j * (1.0 + R() * 0.15));
      const upj = up.clone().applyAxisAngle(f, -j * 0.22);
      const Lj = (j ? 0.6 : 0.68) * (0.9 + R() * 0.2);
      const geo = strawLeafletGeo(Lj, Lj * 0.78, { asym: j * 0.07, droop: 0.12 + R() * 0.08, fold: 0.3 + R() * 0.12 });
      placed(geo, frame(tip.clone().addScaledVector(f, 0.02), f, upj));
      (i % 2 ? leafA : leafB).push(keep(geo));
    }
  }
  const ltex = strawLeafTex();
  mesh(merge(leafA), leafMat(0xffffff, { map: ltex }), g, [0, 0, 0], [0, 0, 0], { line: 0.75 });
  mesh(merge(leafB), leafMat(0xe2eed8, { map: ltex }), g, [0, 0, 0], [0, 0, 0], { line: 0.75 });
  // a flower: five cupped petals round a yellow receptacle ringed with stamens
  {
    const fp = new V3(0.7, 2.1, 0.6), nrm = new V3(0.55, 1.2, 0.5).normalize();
    petioles.push(keep(sweepGeo([[0.05, 1.44, 0.05], [0.35, 1.95, 0.32], [0.62, 2.12, 0.55], fp.clone().addScaledVector(nrm, -0.03)], (t) => 0.02 - 0.006 * t, 32, 8)));
    const side = new V3(1, 0, 0).cross(nrm).normalize();
    const petals = [], sepals = [];
    for (let k = 0; k < 5; k++) {
      const dir = side.clone().applyAxisAngle(nrm, (k / 5) * TAU + 0.3);
      const f = dir.clone().addScaledVector(nrm, 0.22).normalize();
      const pg2 = gridGeo(10, 16, (u, v, p) => {
        const t = u * 2 - 1, w = 0.062 * Math.pow(Math.sin(Math.PI * Math.pow(v, 1.6)), 0.5) + 0.006;
        p.set(t * w, 0.35 * w * t * t + 0.025 * v * v, v * 0.13);
      });
      placed(pg2, frame(fp.clone().addScaledVector(dir, 0.02), f, nrm));
      petals.push(keep(pg2));
      const sdir = side.clone().applyAxisAngle(nrm, (k / 5) * TAU + 0.3 + Math.PI / 5);
      const sf = sdir.clone().addScaledVector(nrm, -0.3).normalize();
      const sp = gridGeo(6, 10, (u, v, p) => { const t = u * 2 - 1, w = 0.022 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.7)), 0.8); p.set(t * w, 0.3 * w * t * t, v * 0.09); });
      placed(sp, frame(fp.clone().addScaledVector(nrm, -0.015), sf, nrm));
      sepals.push(keep(sp));
    }
    mesh(merge(petals), Cel(0xfffaf2, { rim: 0.5, half: 0.06, side: THREE.DoubleSide, shade: 0xf0ecff }), g, [0, 0, 0], [0, 0, 0], { line: 0.6 });
    mesh(merge(sepals), leafMat(0x5aa84a), g, [0, 0, 0], [0, 0, 0], { line: 0.5 });
    const rec = new THREE.SphereGeometry(0.038, 20, 12);
    rec.scale(1, 0.55, 1);
    placed(rec, frame(fp.clone().addScaledVector(nrm, 0.015), side, nrm));
    mesh(rec, Cel(0xd8d64a, { rim: 0.3, half: 0.08 }), g, [0, 0, 0], [0, 0, 0], { line: 0.4 });
    const st = [];
    for (let k = 0; k < 18; k++) {
      const d = side.clone().applyAxisAngle(nrm, (k / 18) * TAU);
      const s = new THREE.SphereGeometry(0.009, 8, 6);
      s.translate(...fp.clone().addScaledVector(d, 0.05).addScaledVector(nrm, 0.022).toArray());
      st.push(keep(s));
    }
    mesh(merge(st), Cel(0xf4c430, { rim: 0.3, half: 0.1 }), g, [0, 0, 0], [0, 0, 0], { line: 0.2 });
  }
  // the green berry: hangs on its own pedicel
  {
    const GB = makeBerry(0.15, 'green', { seeds: 120, res: 1024, nu: 96, seed: 3 });
    const bp = new V3(-0.5, 1.9, 0.8);
    const gg = group(g, bp.x, bp.y, bp.z);
    gg.rotation.set(0.15, 0.4, -0.12);
    gg.add(GB.body); GB.body.add(GB.seeds);
    mesh(GB.calyx, GB.calyxM, gg, [0, 0, 0], [0, 0, 0], { line: 0.7 });
    GB.body.castShadow = true; GB.body.receiveShadow = true; GB.body.userData.line = 0.85;
    const top = new V3(0, 0.15 * 1.42, 0).applyEuler(gg.rotation).add(bp);
    petioles.push(keep(sweepGeo([[-0.04, 1.44, 0.04], [-0.28, 2.0, 0.42], [-0.45, 2.2, 0.72], top], (t) => 0.02 - 0.004 * t, 32, 8)));
  }
  mesh(merge(petioles), stemM, g, [0, 0, 0], [0, 0, 0], { line: 0.5 });
  // the runner that carries the ripe berry over the front edge (hidden when the stem snaps)
  {
    const hang = POS.berryHang;
    const local = [hang[0] - POS.berryPot[0], hang[1] - POS.berryPot[1], hang[2] - POS.berryPot[2]];
    const rg = sweepGeo([[0.2, 1.45, 0.4], [0.3, 1.7, 1.0], [0.25, 0.4, 1.55], [local[0], local[1] + 0.95, local[2]], [local[0], local[1] + 0.32, local[2]]], (t) => 0.026 - 0.009 * t, 96, 16);
    out.runner = mesh(rg, stemM, g, [0, 0, 0], [0, 0, 0], { line: 0.5 });
  }
  // ---------------- the ripe berry (hero of shots 2 and 7) ----------------
  {
    const bg = group(root, ...POS.berryHang);
    const B = makeBerry(0.3, 'ripe', { seeds: 420, res: 2048, nu: 160, seed: 7 });
    const body = B.body;
    body.castShadow = true; body.receiveShadow = true; body.userData.line = 1;
    bg.add(body);
    body.add(B.seeds);
    const calyx = mesh(B.calyx, B.calyxM, bg, [0, 0, 0], [0, 0, 0], { line: 0.8 });
    out.berry = bg; out.berryBody = body; out.berryCalyx = calyx;
    out.berryCap = mesh(capGeo(), Cel(0xffffff, { map: sectionTex(1), rim: 0.4, half: 0.05, spec: 0.45, specSize: 0.03, side: THREE.DoubleSide }), root, [0, -50, 0], [0, 0, 0], { line: 0.9 });
    out.berryClip = new THREE.Plane(new V3(0, 0, -1), 999);
    // everything belonging to the berry is cut by the blade
    B.bodyM.clippingPlanes = [out.berryClip];
    B.seedM.clippingPlanes = [out.berryClip];
    B.calyxM.clippingPlanes = [out.berryClip];
    body.userData.clip = [out.berryClip];
    // The outline/depth pass draws with a shared override material that ignores clipping planes,
    // so it would still see the whole berry (a ghost outline round the cut). Fold everything past the
    // blade onto the cut plane on the CPU as well; the colour pass runs first, so this hook (once per
    // frame, before that object draws) keeps the later passes in step.
    const fold = foldPastPlane(out.berryClip, [body], B.seeds);
    B.bodyM.onBeforeRender = fold;
    body.onBeforeShadow = fold; // the shadow map is drawn before the colour pass
    // the thin sepals can't fold cleanly: they just lose their outline once the blade is in play
    Object.defineProperty(calyx.userData, 'line', { get: () => (out.berryClip.constant > 900 ? 0.8 : 0), configurable: true });
  }
  return out;
}

// fold geometry lying beyond a world plane onto it (positions + a flat normal), and hide
// instances beyond it; restores the rest shape when the plane is parked far away
function foldPastPlane(plane, meshes, inst) {
  // folded skin samples the seedless deep-red tip of the colour map, so the fold reads as the cut's rim
  const rest = meshes.map((m) => ({ m, P: m.geometry.attributes.position.array.slice(), N: m.geometry.attributes.normal.array.slice(), T: m.geometry.attributes.uv.array.slice(), on: false }));
  const IM = inst.instanceMatrix.array.slice();
  const inv = new THREE.Matrix4(), lp = new THREE.Plane();
  let instOn = false;
  return () => {
    const off = plane.constant > 900;
    for (const r of rest) {
      const pa = r.m.geometry.attributes.position, na = r.m.geometry.attributes.normal, ta = r.m.geometry.attributes.uv, A = pa.array, Nn = na.array, Tt = ta.array;
      if (off) {
        if (r.on) { A.set(r.P); Nn.set(r.N); Tt.set(r.T); pa.needsUpdate = na.needsUpdate = ta.needsUpdate = true; r.on = false; }
        continue;
      }
      r.m.updateWorldMatrix(true, false);
      lp.copy(plane).applyMatrix4(inv.copy(r.m.matrixWorld).invert());
      const nx = lp.normal.x, ny = lp.normal.y, nz = lp.normal.z, c = lp.constant, P = r.P, N = r.N;
      for (let i = 0; i < P.length; i += 3) {
        const d = nx * P[i] + ny * P[i + 1] + nz * P[i + 2] + c;
        if (d < 0.004) {
          const k = 0.004 - d;
          A[i] = P[i] + nx * k; A[i + 1] = P[i + 1] + ny * k; A[i + 2] = P[i + 2] + nz * k;
          Nn[i] = -nx; Nn[i + 1] = -ny; Nn[i + 2] = -nz;
          Tt[(i / 3) * 2 + 1] = 0.008;
        } else {
          Tt[(i / 3) * 2 + 1] = r.T[(i / 3) * 2 + 1];
          A[i] = P[i]; A[i + 1] = P[i + 1]; A[i + 2] = P[i + 2];
          Nn[i] = N[i]; Nn[i + 1] = N[i + 1]; Nn[i + 2] = N[i + 2];
        }
      }
      pa.needsUpdate = na.needsUpdate = ta.needsUpdate = true; r.on = true;
    }
    const ia = inst.instanceMatrix, A = ia.array;
    if (off) { if (instOn) { A.set(IM); ia.needsUpdate = true; instOn = false; } return; }
    const body = meshes[0];
    lp.copy(plane).applyMatrix4(inv.copy(body.matrixWorld).invert());
    for (let i = 0; i < inst.count; i++) {
      const o = i * 16, d = lp.normal.x * IM[o + 12] + lp.normal.y * IM[o + 13] + lp.normal.z * IM[o + 14] + lp.constant;
      if (d < 0.002) { A.fill(0, o, o + 15); A[o + 15] = 1; } else for (let k = 0; k < 16; k++) A[o + k] = IM[o + k];
    }
    ia.needsUpdate = true; instOn = true;
  };
}

// the four heart-shaped slices (world.js reads userData.size = [w, h] for its topple pivot)
export function buildSlices(root) {
  const SZ = [[0.2, 0.5], [0.25, 0.58], [0.27, 0.6], [0.25, 0.57]];
  const skinM = Cel(0xe02a3a, { rim: 0.9, half: 0.08, spec: 0.6, specSize: 0.04 });
  return SZ.map(([w, h], i) => {
    const faceM = Cel(0xffffff, { map: sectionTex(i === 0 ? 0.3 : i === 3 ? 0.7 : 1), rim: 0.6, half: 0.06, spec: 0.55, specSize: 0.025 });
    const geo = new THREE.ExtrudeGeometry(heartShape(w, h), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.01, bevelSegments: 3, curveSegments: 1 });
    heartUV(geo, w, h);
    smoothSides(geo);
    const sl = new THREE.Mesh(geo, [faceM, skinM]);
    sl.castShadow = true; sl.receiveShadow = true; sl.userData.line = 1;
    const g = group(root, 0, -50, 0);
    g.add(sl);
    sl.position.set(0, 0, -0.04);
    g.visible = false;
    g.userData.size = [w, h];
    return g;
  });
}

// the mint pot on the lower shelf, and the picked leaf (world.js moves it, then it is a hat)
export function buildMint(root, POS) {
  const R = rng(11);
  const g = group(root, ...POS.mintPot);
  const stemM = Cel(0x72a85a, { rim: 0.6, half: 0.06 });
  const mintM = leafMat(0xffffff, { map: mintLeafTex(), rim: 1.0, half: 0.09 });
  // glazed pot: ruri-blue glaze running down over a bare clay foot
  {
    const prof = fillet([[0, 0], [0.55, 0], [0.6, 0.04], [0.79, 0.92], [0.86, 0.97], [0.875, 1.01], [0.84, 1.035], [0.78, 1.0], [0.75, 0.9]], 0.025, 5);
    const geo = latheArc(prof, 96);
    const arc = geo.userData.arc;
    const vFoot = arc[fillet([[0, 0], [0.55, 0], [0.6, 0.04]], 0.025, 5).length - 2];
    const c = canvas(1024, 512), cg = c.getContext('2d');
    const Y = (v) => (1 - v) * 512;
    cg.fillStyle = '#d6c2a2'; cg.fillRect(0, 0, 1024, 512);
    const gr = cg.createLinearGradient(0, Y(vFoot + 0.1), 0, Y(1));
    gr.addColorStop(0, '#3f78ab'); gr.addColorStop(0.35, '#4c88bc'); gr.addColorStop(0.72, '#6aa3d0'); gr.addColorStop(0.84, '#a9cbe2'); gr.addColorStop(0.9, '#5f97c6'); gr.addColorStop(1, '#3d6f9e');
    cg.fillStyle = gr;
    cg.beginPath(); cg.moveTo(0, Y(1));
    const R2 = rng(4);
    for (let x = 0; x <= 1024; x += 8) {
      const drip = Math.max(0, Math.sin(x * 0.031) * Math.sin(x * 0.0123 + 1.3)) ** 3 * 0.09 + 0.012 * Math.sin(x * 0.11);
      cg.lineTo(x, Y(vFoot + 0.13 - drip));
    }
    cg.lineTo(1024, Y(1)); cg.closePath(); cg.fill();
    // a darker pooled band where the glaze thickens, and fine crackle
    cg.fillStyle = 'rgba(30,70,120,0.28)'; cg.fillRect(0, Y(vFoot + 0.22), 1024, Y(vFoot + 0.17) - Y(vFoot + 0.22));
    cg.strokeStyle = 'rgba(255,255,255,0.08)'; cg.lineWidth = 1;
    for (let k = 0; k < 120; k++) { const x = R2() * 1024, y = Y(vFoot + 0.2 + R2() * 0.5); cg.beginPath(); cg.moveTo(x, y); cg.lineTo(x + (R2() - 0.5) * 30, y + (R2() - 0.5) * 20); cg.stroke(); }
    mesh(geo, Cel(0xffffff, { map: tex(c, { wrap: true }), spec: 0.6, specSize: 0.035, rim: 0.8, half: 0.08 }), g, [0, 0, 0], [0, 0, 0], { line: 0.8 });
    mesh(soilDisc(0.76, 0.92, R, { mound: 0.04 }), Cel(0x4a3428, { tex: 'concrete', texAmt: 0.15, texScale: 6, rim: 0, half: 0.03 }), g, [0, 0, 0], [0, 0, 0], { line: 0.2 });
  }
  // square stems with decussate leaf pairs, a tight bud of young leaves at each tip
  const stems = [], leaves = [];
  const sq = (a) => 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), 0.25);
  // the spawn shot (6) looks past this pot at the laptop screen from 0.7 away: trim any leaf that
  // would sit over the screen's text, the way a layout artist would (pot-local camera)
  const shotCam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 50);
  shotCam.position.set(0.65, 1.48, -0.45); shotCam.lookAt(-3.8, 1.15, -1.8); shotCam.updateMatrixWorld();
  const overText = (p) => { const q = p.clone().project(shotCam); return p.distanceTo(shotCam.position) < 2.0 && q.z < 1 && q.x > -1.15 && q.x < 0.3 && q.y > -0.45 && q.y < 1.15; };
  const addPair = (curve, s, psi, L, el, o = {}) => {
    const P = curve.getPointAt(s), T = curve.getTangentAt(s);
    for (const sd of [-1, 1]) {
      const d = new V3(Math.cos(psi) * sd, 0, Math.sin(psi) * sd);
      d.addScaledVector(T, -d.dot(T)).normalize();
      const f = d.clone().multiplyScalar(Math.cos(el)).addScaledVector(T, Math.sin(el)).normalize();
      const up = T.clone().addScaledVector(f, -T.dot(f)).normalize();
      const base = P.clone().addScaledVector(f, 0.045);
      if ([0.15, 0.5, 0.9].some((k) => overText(base.clone().addScaledVector(f, k * L)))) continue;
      stems.push(keep(sweepGeo([P.clone().addScaledVector(f, 0.005), base], () => 0.007, 2, 6)));
      const geo = mintLeafGeo(L * (0.92 + R() * 0.16), L * 0.7, { droop: o.droop ?? 0.2 + R() * 0.08, fold: o.fold ?? 0.24, quilt: o.quilt ?? 0.065 });
      placed(geo, frame(base, f, up));
      leaves.push(keep(geo));
    }
  };
  // the spawn shot's camera sits just beside this pot (azimuth ≈ −0.5 rad, 0.7 out): keep that side low
  const camSide = (a) => smooth(0.5, 1.3, Math.abs(Math.atan2(Math.sin(a + 0.5), Math.cos(a + 0.5))));
  for (let i = 0; i < 8; i++) {
    const a = i * GOLD + 0.4, cs0 = camSide(a), hgt = (1.05 + R() * 0.95) * (0.75 + 0.25 * cs0), bow = (R() - 0.5) * 0.35, lean = (0.3 + R() * 0.25) * (0.3 + 0.7 * cs0);
    const cs = Math.cos(a), sn = Math.sin(a), r0 = 0.06 + 0.1 * R();
    const pts = [[cs * r0, 0.92, sn * r0], [cs * (r0 + lean * 0.3) - sn * bow * 0.4, 0.92 + hgt * 0.38, sn * (r0 + lean * 0.3) + cs * bow * 0.4], [cs * (r0 + lean * 0.75) - sn * bow, 0.92 + hgt * 0.74, sn * (r0 + lean * 0.75) + cs * bow], [cs * (r0 + lean) - sn * bow * 0.7, 0.92 + hgt, sn * (r0 + lean) + cs * bow * 0.7]];
    const sg = sweepGeo(pts, (t) => 0.017 - 0.007 * t, 40, 12, { shape: sq });
    stems.push(keep(sg));
    const curve = sg.userData.curve;
    const nodes = [0.26, 0.42, 0.56, 0.68, 0.79];
    nodes.forEach((s, k) => addPair(curve, s, a + (k * Math.PI) / 2 + 0.3 + (R() - 0.5) * 0.3, lerp(0.48, 0.3, k / 4) * (0.7 + 0.3 * cs0), 0.5 + k * 0.06));
    addPair(curve, 0.9, a + 0.3 + Math.PI * 2.5, 0.19, 0.95, { fold: 0.5, droop: 0.04 });
    addPair(curve, 0.975, a + 0.3 + Math.PI * 3, 0.11, 1.2, { fold: 0.7, droop: 0 });
  }
  // a low sprig reaching over the rim: it holds the leaf helper 2 picks
  const home = new V3(POS.mintLeaf[0] - POS.mintPot[0], POS.mintLeaf[1] - POS.mintPot[1], POS.mintLeaf[2] - POS.mintPot[2]);
  {
    const sg = sweepGeo([[0.18, 0.92, -0.1], [0.42, 1.22, -0.3], [home.x - 0.02, home.y + 0.18, home.z + 0.02], [home.x, home.y + 0.01, home.z]], (t) => 0.015 - 0.005 * t, 32, 12, { shape: sq });
    stems.push(keep(sg));
  }
  mesh(merge(stems), stemM, g, [0, 0, 0], [0, 0, 0], { line: 0.5 });
  mesh(merge(leaves), mintM, g, [0, 0, 0], [0, 0, 0], { line: 0.65 });
  // the picked leaf: base at the origin, pointing −z, cupped up (the old convention)
  const lg = mintLeafGeo(0.42, 0.28, { droop: 0.14, fold: 0.26, nu: 12, nv: 64 });
  lg.rotateY(Math.PI);
  const lf = mesh(lg, mintM, root, POS.mintLeaf, [0, 0, 0], { line: 0.8 });
  lf.rotation.set(-0.3, -0.7, 0.2, 'YXZ');
  return { mint: lf };
}

// echeveria in a cream pot, top-dressed with grit (upper shelf, far left)
export function buildSucculent(root) {
  const R = rng(23);
  const sg = group(root, -10.2, 3.0, -2.6);
  const prof = fillet([[0, 0], [0.48, 0], [0.52, 0.03], [0.61, 0.66], [0.665, 0.72], [0.675, 0.77], [0.635, 0.79], [0.585, 0.74], [0.565, 0.64]], 0.02, 5);
  mesh(latheArc(prof, 96), Cel(0xece6da, { rim: 0.45, spec: 0.35, specSize: 0.04, half: 0.07 }), sg, [0, 0, 0], [0, 0, 0], { line: 0.8 });
  mesh(soilDisc(0.575, 0.64, R, { mound: 0.03 }), Cel(0x9a8f80, { tex: 'concrete', texAmt: 0.2, texScale: 9, rim: 0.2 }), sg, [0, 0, 0], [0, 0, 0], { line: 0.2 });
  pebbles(sg, 110, 0.54, 0.655, ['#d9d2c4', '#b9b0a2', '#efe9de', '#a49a8b', '#c9b89e'], R, [0.012, 0.026]);
  // rosette: whorls from the outside in, golden-angle azimuths
  const WH = [[9, 0.36, 0.17, 0.2], [8, 0.3, 0.15, 0.48], [7, 0.23, 0.125, 0.78], [5, 0.16, 0.095, 1.05], [3, 0.09, 0.065, 1.3]];
  const parts = [];
  const base = new THREE.Color(0x92c2a8), top = new THREE.Color(0xaed2bc), blush = new THREE.Color(0xd99a94), deep = new THREE.Color(0x76a88c);
  let k = 0;
  WH.forEach(([n, L, W, el], w) => {
    for (let i = 0; i < n; i++, k++) {
      const psi = k * GOLD, Lk = L * (0.93 + R() * 0.12);
      const f = new V3(Math.cos(psi) * Math.cos(el), Math.sin(el), Math.sin(psi) * Math.cos(el));
      const up = new V3(0, 1, 0).addScaledVector(f, -f.y).normalize();
      const geo = gridGeo(22, 22, (u, v, p) => {
        const s = v, ph = u * TAU;
        const wd = (W / 2) * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.7);
        const hu = 0.16 * wd + 0.004, hd = 0.5 * wd + 0.006;
        const sp = Math.sin(ph);
        const y = sp > 0 ? hu * sp * (0.45 + 0.55 * Math.abs(Math.cos(ph))) : hd * sp;
        p.set(wd * Math.cos(ph), y + 0.28 * Lk * s * s, s * Lk);
      }, true);
      addColor(geo, (u, v, c) => {
        const ph = u * TAU, sp = Math.sin(ph);
        c.copy(sp > 0 ? top : base).lerp(deep, (1 - v) * 0.35);
        c.lerp(blush, Math.max(smooth(0.8, 1.0, v), smooth(0.9, 1, Math.abs(Math.cos(ph))) * smooth(0.4, 0.95, v) * 0.5) * 0.6);
      });
      placed(geo, frame(new V3(Math.cos(psi) * 0.03 * (5 - w), 0.66 + w * 0.025, Math.sin(psi) * 0.03 * (5 - w)), f, up));
      parts.push(keep(geo));
    }
  });
  mesh(merge(parts), Cel(0xffffff, { vertexColors: true, rim: 0.8, half: 0.1, spec: 0.15, specSize: 0.05, shade: 0xe4ecff }), sg, [0, 0, 0], [0, 0, 0], { line: 0.7 });
  return sg;
}

// three shiratama on a sometsuke plate. world.js sets their position, rotation.x and scale.
export function buildMochi(root) {
  const geo = new THREE.SphereGeometry(0.16, 72, 48);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // shiratama are pressed with a thumb: a soft dimple top and bottom, slightly flattened
    const dent = 0.022 * Math.exp(-(x * x + z * z) / (0.07 * 0.07));
    y = y - Math.sign(y) * dent; // world.js parks them at plate + 0.22, so keep the full height
    const bulge = 1 + 0.05 * Math.exp(-(y * y) / (0.06 * 0.06));
    p.setXYZ(i, x * bulge, y, z * bulge);
  }
  geo.computeVertexNormals();
  weldNormals(geo);
  const mochi = [0xfdfbf6, 0xf7b4c6, 0xb4d98c].map((c, i) => {
    const m = mesh(geo, Cel(c, { spec: 0.5, specSize: 0.06, rim: 0.9, half: 0.16, texAmt: 0.02, shade: 0xfff0f4, shadeAmt: 0.8 }), root, [6.3 + i * 0.5, 3.22, -2.0], [0, 0, 0], { line: 0.9, scale: [1, 0.92, 1] });
    m.rotation.set(0.25 * (i - 1), 0.4 + i * 0.9, 0.15 * (1 - i));
    return m;
  });
  // the plate: foot ring, shallow well, low rim; blue rings and a band of waves
  const prof = fillet([[0, 0.012], [0.4, 0.012], [0.43, 0], [0.5, 0], [0.53, 0.02], [0.84, 0.075], [0.87, 0.1], [0.84, 0.108], [0.62, 0.075], [0, 0.07]], 0.015, 4);
  const pg = latheArc(prof, 96);
  const arc = pg.userData.arc, at = (r) => {
    for (let i = prof.length - 1; i > 0; i--) {
      const [r1, y1] = prof[i], [r0] = prof[i - 1];
      if (y1 > 0.06 && r0 >= r && r1 <= r) return lerp(arc[i], arc[i - 1], (r - r1) / Math.max(r0 - r1, 1e-6));
    }
    return 1;
  };
  const c = canvas(1024, 512), cg = c.getContext('2d');
  const Y = (v) => (1 - v) * 512;
  cg.fillStyle = '#f7f4ee'; cg.fillRect(0, 0, 1024, 512);
  cg.fillStyle = '#3f74b8';
  const band = (v0, v1) => cg.fillRect(0, Y(v1), 1024, Y(v0) - Y(v1));
  const vr = at(0.86), v1 = at(0.8), v3 = at(0.64), v4 = at(0.55);
  band(vr - 0.006, vr + 0.006); band(v1 - 0.004, v1 + 0.004); band(v3 - 0.004, v3 + 0.004); band(v4 - 0.003, v4 + 0.003);
  // seigaiha-ish waves between the rings
  cg.strokeStyle = '#4b82c4'; cg.lineWidth = 3;
  const n = 48, yb = Y(v1), yt = Y(v3), hh = yb - yt;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * 1024, rr = 1024 / n / 2;
    for (let q = 1; q <= 3; q++) { cg.beginPath(); cg.ellipse(x, yb, rr * q / 3 * 0.98, hh * 0.9 * q / 3, 0, Math.PI, TAU); cg.stroke(); }
  }
  mesh(pg, Cel(0xffffff, { map: tex(c, { wrap: true }), spec: 0.55, specSize: 0.035, rim: 0.6, half: 0.06 }), root, [6.8, 3.0, -2.05], [0, 0, 0], { line: 0.7 });
  return mochi;
}

// wooden spoons: a flattened, tapering handle into a properly dished bowl. The scoop of ice is a
// unit lumpy dome (world.js swaps its material per character).
export function buildSpoons(root) {
  const spoonM = Cel(0xe3c08e, { tex: 'wood', texAmt: 0.05, texScale: 6, rim: 0.6, spec: 0.25, specSize: 0.04, half: 0.07 });
  // handle along −z: rounded paddle end at z = +0.02, slimming to the neck at z ≈ −0.76
  const handle = gridGeo(20, 40, (u, v, p) => {
    const ph = u * TAU, z = lerp(0.03, -0.75, v);
    const endR = Math.sqrt(Math.max(0, Math.sin(Math.min(1, v / 0.06) * Math.PI / 2) * Math.sin(Math.min(1, (1 - v) / 0.03) * Math.PI / 2)));
    const a = (0.045 - 0.017 * v + 0.006 * Math.sin(Math.PI * v)) * endR, b = (0.022 - 0.006 * v) * endR;
    p.set(Math.cos(ph) * a, 0.006 * Math.sin(Math.PI * v) + Math.sin(ph) * b + 0.006 * v, z);
  });
  // bowl: a thin shell (outer → rim → inner), squashed to an oval
  const prof = fillet([[0, -0.36], [0.6, -0.29], [0.9, -0.1], [1.0, 0.06], [0.97, 0.12], [0.88, 0.07], [0.55, -0.13], [0, -0.2]], 0.06, 4);
  const bowl = latheArc(prof, 64);
  bowl.scale(0.135, 0.12, 0.175);
  bowl.translate(0, 0.004, -0.9);
  const geo = merge([keep(handle), keep(bowl)]);
  // the scoop: a heap of shaved ice
  const sc = new THREE.SphereGeometry(1, 40, 24);
  const sp = sc.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
    const k = 0.88 * (1 + (y > -0.3 ? 0.035 * Math.sin(x * 5 + z * 3) * Math.sin(z * 4 - y * 3) + 0.02 * Math.sin(x * 9 + y * 7 + z * 4) : 0));
    sp.setXYZ(i, x * k, (y > 0 ? y * 1.05 : y * 0.8) * k, z * k);
  }
  sc.computeVertexNormals(); weldNormals(sc);
  const spoons = [];
  for (let i = 0; i < 4; i++) {
    const g = group(root, 0, -50, 0);
    mesh(geo, spoonM, g, [0, 0, 0], [0, 0, 0], { line: 0.8 });
    const scoop = mesh(sc, Cel(0xffffff, { rim: 0.8 }), g, [0, 0.06, -0.9], [0, 0, 0], { scale: [0.12, 0.07, 0.14], line: 0.6 });
    scoop.visible = false;
    spoons.push({ g, scoop });
  }
  return spoons;
}
