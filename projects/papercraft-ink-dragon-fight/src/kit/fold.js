// Paper mechanisms, timed from the reference clips (60 fps captures):
//   • fold-out stairs: a zig-zag-folded poster drops from its frame, accordions open with loose side
//     flaps, the flaps swing shut, everything snaps rigid (≈1.6 s)
//   • page-swing: a slab hinges about a vertical edge like a turning page, bowing against the air,
//     and slams flat with dust (≈0.5 s swing)
//   • card → dart: a character spins, pops into a printed card, corners fold in, it folds in half,
//     wings fold down (≈0.6 s of folding)
// All are closed-form functions of a progress value, so any frame can be rendered on its own.
import * as THREE from 'three';
import { clamp, lerp, smooth, spring, wobble, ease, inv, TAU } from '../core.js';
import { paper, edgeMat, slab } from './paper.js';
import { tex, cv, css, C, shade, grad, grain, mottle } from './tex.js';

// ---------- fold-out stairs ----------
function posterTex({ base = '#27b7b0', accent = '#f6b93b', seed = 1 } = {}) {
  const x = cv(512, 256), B = C(base);
  x.fillStyle = grad(x, 0, 0, 0, 256, [[0, shade(B, 0.14)], [1, shade(B, -0.1)]]); x.fillRect(0, 0, 512, 256);
  x.strokeStyle = css(shade(B, 0.45), 0.8); x.lineWidth = 6; x.strokeRect(14, 14, 484, 228);
  // lantern motif
  for (const cx of [128, 384]) { x.fillStyle = css(C('#ee3b24')); x.beginPath(); x.ellipse(cx, 128, 44, 54, 0, 0, TAU); x.fill(); x.fillStyle = css(C(accent)); x.fillRect(cx - 22, 66, 44, 12); x.fillRect(cx - 22, 178, 44, 12); x.strokeStyle = css(C('#b92a18'), 0.8); x.lineWidth = 4; for (const k of [-0.5, 0, 0.5]) { x.beginPath(); x.ellipse(cx, 128, 44 * Math.abs(k) + 2, 54, 0, 0, TAU); x.stroke(); } }
  x.fillStyle = css(C(accent)); for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(256, 48 + i * 40, 9, 0, TAU); x.fill(); }
  mottle(x, 512, 256, { amt: 0.12, scale: 120, seed }); grain(x, 512, 256, { amt: 0.05 });
  return x;
}
export function makeFoldStairs({ steps = 6, rise = 0.62, run = 0.7, width = 2.4, base = '#27b7b0' } = {}) {
  const g = new THREE.Group(), H = steps * rise, T = 0.045;
  const face = paper({ map: tex(posterTex({ base }), { wrap: false }), gloss: 0.6, nrep: 1 }), em = edgeMat(css(shade(base, 0.5)));
  // chain of 2·steps panels; each is a slab pivoting on its upper edge (local +Y is "along the panel")
  const panels = [];
  for (let i = 0; i < steps * 2; i++) {
    const tread = i % 2 === 0, L = tread ? run : rise, piv = new THREE.Group();
    const m = slab(width, L, T, { face, back: face, edge: em }); m.position.y = -L / 2; piv.add(m); g.add(piv);
    m.castShadow = true; m.receiveShadow = true; panels.push({ piv, L, tread });
  }
  // loose side flaps: the stepped silhouette, hinged along the outer bottom edge
  const sideShape = new THREE.Shape(); sideShape.moveTo(0, 0); sideShape.lineTo(steps * run, 0);
  for (let i = steps - 1; i >= 0; i--) { sideShape.lineTo((i + 1) * run, (steps - i) * rise - rise); sideShape.lineTo(i * run + run, (steps - i) * rise); sideShape.lineTo(i * run, (steps - i) * rise); }
  sideShape.lineTo(0, 0);
  const sides = [-1, 1].map(sx => {
    const geo = new THREE.ShapeGeometry(sideShape); const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / (steps * run), p.getY(i) / H);
    const fm = paper({ map: face.map, gloss: 0.6, side: THREE.DoubleSide, nrep: 1 }); const m = new THREE.Mesh(geo, fm); m.rotation.y = -Math.PI / 2; m.castShadow = true; m.receiveShadow = true;
    const hinge = new THREE.Group(); hinge.position.set(sx * width / 2, 0, 0); hinge.add(m); g.add(hinge); return { hinge, sx };
  });
  // p: 0 folded on the wall … 1 standing staircase. The wall is the plane z = 0; stairs come out along +z.
  const S = { group: g, height: H, depth: steps * run, width };
  S.set = (p, t = 0) => {
    const drop = smooth(0.0, 0.16, p);                         // the folded stack tips out of its frame
    let px = 0, py = H, pz = 0.06 + drop * 0.02;
    panels.forEach((pn, i) => {
      const k = clamp((p - 0.14 - i * 0.022) / 0.5), o = spring(k * 1.9, 1.7, 0.36), settle = wobble(Math.max(0, p - 0.72) * 2.2, 3.4, 4) * 0.12 * (i % 3 - 1);
      // folded: treads hang down (−90°), risers fold back up (+90°). open: treads flat (0°), risers down (−90°).
      const a0 = pn.tread ? -Math.PI / 2 : Math.PI / 2, a1 = pn.tread ? 0 : -Math.PI / 2;
      // risers swing through the wall side (the long way) so the zig-zag opens like an accordion
      const a = pn.tread ? lerp(a0, a1, o) : lerp(a0, a1 + TAU * 0 - 0, o) + (1 - o) * 0 + settle;
      const flut = Math.sin(t * 22 + i * 1.7) * 0.08 * Math.sin(Math.PI * clamp(k));
      const ang = a + flut;                                    // direction of the panel in the (z, y) profile
      pn.piv.position.set(px, py, pz); pn.piv.rotation.set(-(ang + Math.PI / 2), 0, 0);   // local −Y along the panel
      pz += Math.cos(ang) * pn.L; py += Math.sin(ang) * pn.L;
      pn.piv.visible = true;
    });
    // side flaps: lie open on the ground, then swing up and shut with a wobble
    sides.forEach(({ hinge, sx }) => { const k = clamp((p - 0.5) / 0.36), o = spring(k * 1.6, 2.2, 0.3); hinge.rotation.z = sx * (1 - o) * 1.45 + sx * Math.sin(t * 26 + sx) * 0.05 * Math.sin(Math.PI * k); hinge.visible = p > 0.34; hinge.scale.setScalar(clamp((p - 0.34) / 0.16) * 0.999 + 0.001); });
  };
  S.set(0);
  // where a climber stands on step i (0 = lowest), in the group's local frame
  S.stepPos = i => [0, (i + 1) * rise, S.depth - (i + 0.5) * run];
  return S;
}

// ---------- page-swing slab ----------
// A card of w × h hinged on its left vertical edge (x = 0), standing in XY, thickness along z.
export function makePage({ w = 5, h = 4, face, back = null, edge = null, t = 0.09, seg = 14 } = {}) {
  const geo = new THREE.BoxGeometry(w, h, t, seg, 1, 1); geo.translate(w / 2, h / 2, 0);
  const base = geo.attributes.position.array.slice();
  const e = edge || edgeMat();
  const mesh = new THREE.Mesh(geo, [e, e, e, e, face, back || face]); mesh.castShadow = true; mesh.receiveShadow = true;
  const g = new THREE.Group(); g.add(mesh);
  // angle: rotation about the hinge (rad); bow: how much the free edge lags behind (rad), like air drag
  const set = (angle, bow = 0) => {
    g.rotation.y = angle;
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], u = x / w, a = bow * u * u;
      // bend: rotate each slice about the hinge axis by a (integrated curl)
      const cx = Math.sin(a) / (a || 1e-6) * x * (Math.abs(a) < 1e-4 ? 1 : 1), cz = (1 - Math.cos(a)) / (a || 1e-6) * x;
      p.setXYZ(i, Math.abs(a) < 1e-4 ? x : cx - z * Math.sin(a), y, (Math.abs(a) < 1e-4 ? z : cz + z * Math.cos(a)));
    }
    p.needsUpdate = true; geo.computeVertexNormals();
  };
  set(0, 0);
  return { group: g, mesh, set, w, h };
}
// swing profile: 0→1 over the swing with ease-in, landing wobble after. Returns { angle01, bow }.
export function pageSwing(u) {
  const k = clamp(u), a = ease.in2(inv(0, 0.82, k)) * 0.985 + 0.015 * smooth(0.82, 1, k);
  const speed = k < 0.82 ? 2 * k / 0.82 : 0;
  return { a, bow: -speed * 0.16 + wobble(Math.max(0, k - 0.82) * 3, 3, 5) * 0.12 };
}

// ---------- card → paper dart ----------
// Sheet W × H in XY (centre at origin, front = +z). Pieces per half: body strip, wing strip, corner flap.
export function makeDart({ W = 1.5, H = 1.7, print = null } = {}) {
  const g = new THREE.Group(), fold = new THREE.Group(); g.add(fold);
  const face = paper({ map: print, color: '#ffffff', gloss: 0.35, side: THREE.DoubleSide, ink: false, nrep: 2 });
  const backM = paper({ color: '#fbf5e6', gloss: 0.3, side: THREE.DoubleSide, ink: false });
  const d = W * 0.17, hw = W / 2, nose = H / 2, cut = nose - hw;                 // wing crease offset; corner flap cut height
  const mk = (pts, front = face) => {
    const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
    const geo = new THREE.ShapeGeometry(sh), uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + hw) / W, (p.getY(i) + H / 2) / H);
    const m = new THREE.Mesh(geo, front); m.castShadow = true; m.receiveShadow = true; return m;
  };
  const halves = [1, -1].map(s => {
    const half = new THREE.Group(); fold.add(half);                               // hinges on the centre line (x = 0)
    const body = mk([[0, -H / 2], [s * d, -H / 2], [s * d, nose - d], [0, nose]]); half.add(body);
    const wingPiv = new THREE.Group(); wingPiv.position.x = s * d; half.add(wingPiv);
    const wing = mk([[s * d, -H / 2], [s * hw, -H / 2], [s * hw, cut], [s * d, nose - d]]); wing.position.x = -s * d; wingPiv.add(wing);
    // corner flap: hinged along the diagonal from the nose (0, nose) to (s·hw, cut)
    const diag = new THREE.Group(); diag.position.set(0, nose, 0); diag.rotation.z = Math.atan2(cut - nose, s * hw); wingPiv.add(diag); diag.position.x = -s * d;
    const flap = mk([[0, nose], [s * hw, nose], [s * hw, cut]], backM); const inner = new THREE.Group(); inner.rotation.z = -diag.rotation.z; inner.position.set(0, 0, 0); flap.position.set(0, -nose, 0.004);
    const hinge = new THREE.Group(); hinge.add(inner); inner.add(flap); diag.add(hinge);
    return { half, wingPiv, hinge, s };
  });
  // f: 0 flat card → 1 folded dart.  (corners 0–0.35, fold in half 0.3–0.7, wings down 0.6–1)
  const D = { group: g, W, H };
  D.set = f => {
    const c = ease.out(inv(0.0, 0.34, f)), hf = ease.inOut(inv(0.3, 0.68, f)), wg = ease.out(inv(0.62, 1.0, f));
    halves.forEach(({ half, wingPiv, hinge, s }) => {
      hinge.rotation.x = c * Math.PI * 0.985 * (s > 0 ? 1 : 1) * 1;                  // flap folds over onto the front
      half.rotation.y = -s * hf * (Math.PI / 2 - 0.06);                              // halves close like a book (spine toward −z)
      wingPiv.rotation.y = s * wg * (Math.PI / 2 - 0.05);                            // wings fold back out flat
    });
  };
  D.set(0);
  return D;
}
void TAU; void slab;

// ---------- folding fan ----------
// A paper fan of `n` blades about a pivot at the origin (blades lie in XY, opening about +Z). Closed, the blades
// stack along the centre direction; open, they spread over `span`. It can be shattered: blades fly off as cards.
export function makeFan({ n = 15, R = 2.7, r0 = 0.28, span = 2.1, color = '#f6b21a', accent = '#ee3b24' } = {}) {
  const g = new THREE.Group(), dth = span / n, w0 = 2 * r0 * Math.tan(dth / 2) * 1.5, w1 = 2 * R * Math.tan(dth / 2) * 1.08;
  const tx = (() => { const x = cv(512, 64), B = C(color); x.fillStyle = grad(x, 0, 0, 512, 0, [[0, shade(B, -0.25)], [0.12, B], [0.86, shade(B, 0.18)], [1, shade(B, 0.4)]]); x.fillRect(0, 0, 512, 64);
    x.fillStyle = css(C('#7a2f22')); x.fillRect(0, 0, 54, 64);                                         // lacquered sticks near the rivet
    x.fillStyle = css(C(accent)); x.fillRect(280, 0, 66, 64); x.fillStyle = css(C('#fff6d8'), 0.9); x.fillRect(352, 0, 9, 64); x.fillRect(266, 0, 7, 64);   // painted arcs
    x.fillStyle = css(C(accent), 0.85); x.fillRect(470, 0, 14, 64); grain(x, 512, 64, { amt: 0.06 }); return tex(x, { wrap: false }); })();
  const mats = [0, 1].map(k => { const m = paper({ map: tx, gloss: 0.7, side: THREE.DoubleSide, ink: false, emissiveMap: tx, emissiveIntensity: 0.16, color: k ? '#d9cdb6' : '#ffffff', nrep: 1 }); return m; });
  const shape = new THREE.Shape(); shape.moveTo(r0, -w0 / 2); shape.lineTo(R, -w1 / 2); shape.lineTo(R + 0.05, 0); shape.lineTo(R, w1 / 2); shape.lineTo(r0, w0 / 2); shape.closePath();
  const geo = new THREE.ShapeGeometry(shape); { const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - r0) / (R - r0), 0.5); }
  const blades = []; for (let i = 0; i < n; i++) { const b = new THREE.Mesh(geo, mats[i % 2]); b.castShadow = true; g.add(b); blades.push(b); }
  const rivet = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), paper({ color: '#f3c14b', gloss: 0.9, ink: false })); rivet.position.z = 0.05; g.add(rivet);
  // open: 0 shut … 1 spread (may overshoot); e: seconds since it shattered (≤ 0 = whole); push: [x, y] the way the blow drives the pieces
  const set = (open, e = 0, push = [-4, 1]) => {
    g.visible = open > 0.001;
    blades.forEach((b, i) => {
      const u = i / (n - 1) - 0.5, a = u * span * open;
      b.position.set(0, 0, (i % 2 ? 0.012 : 0) + i * 0.0015); b.rotation.set(0, (i % 2 ? 1 : -1) * 0.12 * Math.min(1, open), a);
      if (e > 0) { const h1 = Math.sin(i * 12.9898) * 43758.5453 % 1, k1 = Math.abs(h1), sp = 3 + k1 * 5, dx = Math.cos(a) * sp * 0.5 + push[0] * (0.5 + k1), dy = Math.sin(a) * sp + push[1] + 3;
        b.position.x += dx * e; b.position.y += dy * e - 7 * e * e; b.position.z += (k1 - 0.5) * 2 * e; b.rotation.z = a + e * (4 + k1 * 6) * (i % 2 ? 1 : -1); b.rotation.x = e * (3 + k1 * 5); b.visible = e < 1.6; } else b.visible = true;
    });
    rivet.visible = e <= 0;
  };
  set(0);
  return { group: g, set, R };
}
