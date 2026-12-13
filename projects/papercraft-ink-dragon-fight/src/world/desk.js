// The writing desk: where the film begins and ends. A leather-bound storybook under a warm lamp, a dip
// pen resting on its inkwell with the nib over the open page, a seal stone and its pad of vermilion.
// Units here are decimetres (1 = 10 cm). The book's spine lies along z at x = 0; closed, it covers x 0…2.3.
import * as THREE from 'three';
import { rng, lerp, clamp, smooth, ease, inv, spring, TAU } from '../core.js';
import { tex, wood, card, cv, css, C, shade, grad, rgrad, grain, mottle, paperNormal } from '../kit/tex.js';
import { Sprites, dropAtlas } from '../kit/fx.js';

export const BOOK = { w: 2.3, h: 3.1, pageW: 2.2, pageH: 2.96, block: 0.36 };
const PAGE_Y = 0.05 + BOOK.block;      // top of the right-hand page block

function leatherTex(title) {
  const w = 1024, h = 1380, x = cv(w, h), o = cv(w, h), r = rng(12);
  x.fillStyle = grad(x, 0, 0, w, h, [[0, '#27356f'], [0.5, '#1d2859'], [1, '#141c44']]); x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.02 + r() * 0.04})`; x.beginPath(); x.ellipse(r() * w, r() * h, 3 + r() * 16, 2 + r() * 9, r() * 3, 0, TAU); x.fill(); }
  mottle(x, w, h, { amt: 0.25, scale: 200, seed: 5 }); grain(x, w, h, { amt: 0.1 });
  // ORM: G roughness, B metalness
  o.fillStyle = 'rgb(0,150,0)'; o.fillRect(0, 0, w, h);
  const foil = fn => { for (const [c, f] of [[x, '#e9b84a'], [o, 'rgb(0,70,255)']]) { c.save(); c.fillStyle = f; c.strokeStyle = f; fn(c); c.restore(); } };
  foil(c => { c.lineWidth = 12; c.strokeRect(60, 60, w - 120, h - 120); c.lineWidth = 4; c.strokeRect(86, 86, w - 172, h - 172); });
  // corner flourishes
  foil(c => { for (const [cx, cy, sx, sy] of [[86, 86, 1, 1], [w - 86, 86, -1, 1], [86, h - 86, 1, -1], [w - 86, h - 86, -1, -1]]) { c.lineWidth = 5; c.beginPath(); c.moveTo(cx, cy + sy * 120); c.quadraticCurveTo(cx + sx * 20, cy + sy * 20, cx + sx * 120, cy); c.stroke(); c.beginPath(); c.arc(cx + sx * 46, cy + sy * 46, 10, 0, TAU); c.fill(); } });
  // emblem: a square seal with the hero's silhouette (it will matter later)
  foil(c => { const cx = w / 2, cy = 560, u = 26; c.lineWidth = 10; c.strokeRect(cx - 8.4 * u, cy - 7 * u, 16.8 * u, 14 * u); c.fillRect(cx - 4 * u, cy - 4.2 * u, 8 * u, 6 * u); c.fillRect(cx - 6 * u, cy - 2.2 * u, 12 * u, 2 * u); for (const lx of [-4, -2, 1, 3]) c.fillRect(cx + lx * u, cy + 1.8 * u, u, 2 * u); });
  // eyes punched out of the foil
  for (const c of [x, o]) { c.fillStyle = c === x ? '#1b2553' : 'rgb(0,150,0)'; const cx = w / 2, cy = 560, u = 26; c.fillRect(cx - 3 * u, cy - 3.2 * u, u, u); c.fillRect(cx + 2 * u, cy - 3.2 * u, u, u); }
  foil(c => { c.font = '700 150px "Baskerville", "Georgia", "Times New Roman", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (c.letterSpacing !== undefined) c.letterSpacing = '18px'; c.fillText(title, w / 2 + 9, 1000); c.font = 'italic 46px "Baskerville", "Georgia", serif'; if (c.letterSpacing !== undefined) c.letterSpacing = '6px'; c.fillText('a tale of ink & paper', w / 2, 1120); c.fillRect(w / 2 - 170, 1060, 340, 4); c.fillRect(w / 2 - 170, 900, 340, 4); });
  // foil sheen variation
  x.fillStyle = grad(x, 0, 0, w, h, [[0, '#ffffff', 0.08], [0.5, '#ffffff', 0], [1, '#000000', 0.12]]); x.fillRect(0, 0, w, h);
  return { albedo: x, orm: o };
}
function pageEdgeTex() { const x = cv(256, 64), r = rng(4); x.fillStyle = '#efe4c8'; x.fillRect(0, 0, 256, 64); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(120,95,60,${0.08 + r() * 0.2})`; x.fillRect(0, r() * 64, 256, 0.7 + r() * 0.8); } return x; }
function deskTex() { return wood({ w: 2048, h: 2048, base: '#4a2a18', planks: 5, dir: 'h', seed: 31, gap: '#1c0e07', contrast: 1.8, gapW: 7 }); }

// The storybook spread: the town picture (left + right halves) with a caption box. `picture` is a canvas.
export function spreadTex(picture, { caption = ['On the last evening of summer,', 'Lantern Harbour hung out its lights.'], chapter = 'Chapter One' } = {}) {
  const w = 2816, h = 1920, x = cv(w, h);
  x.fillStyle = '#f3ead2'; x.fillRect(0, 0, w, h);
  const m = 110, pw = w - m * 2, ph = h - m * 2, sw = picture.width, sh = picture.height, ar = pw / ph, cw = Math.min(sw, sh * ar), ch = cw / ar;
  x.drawImage(picture, (sw - cw) / 2, (sh - ch) * 0.42, cw, ch, m, m, pw, ph);
  // printed look: slight warm wash, soft inner frame, gutter shadow
  x.fillStyle = 'rgba(250,236,200,0.10)'; x.fillRect(m, m, pw, ph);
  x.strokeStyle = 'rgba(70,40,20,0.55)'; x.lineWidth = 5; x.strokeRect(m, m, pw, ph);
  x.fillStyle = grad(x, w / 2 - 150, 0, w / 2 + 150, 0, [[0, '#000000', 0], [0.5, '#2a1608', 0.34], [1, '#000000', 0]]); x.fillRect(w / 2 - 150, 0, 300, h);
  // caption box (left page)
  const bx = m + 70, by = h - m - 330, bw = 1010, bh = 260;
  x.fillStyle = 'rgba(247,239,216,0.94)'; x.beginPath(); x.roundRect(bx, by, bw, bh, 14); x.fill(); x.strokeStyle = 'rgba(70,40,20,0.6)'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#7a2a12'; x.font = 'italic 44px "Baskerville", "Georgia", serif'; x.textBaseline = 'middle'; x.fillText(chapter, bx + 44, by + 56);
  x.fillStyle = '#2b1e16'; x.font = '52px "Baskerville", "Georgia", "Times New Roman", serif'; caption.forEach((l, i) => x.fillText(l, bx + 44, by + 130 + i * 66));
  grain(x, w, h, { amt: 0.05 });
  return x;
}

export function buildDesk(stage) {
  const scene = new THREE.Scene(), D = { scene }, r = rng(9);
  scene.background = new THREE.Color('#0b0806');
  scene.environment = stage.makeEnv({ top: '#2a1c12', horizon: '#3a2416', ground: '#1a0f08', sun: '#ffe2b8', sunDir: [-0.45, 0.8, 0.4], sunSize: 0.035, sunPower: 46 });
  scene.environmentIntensity = 0.75;
  const lamp = new THREE.SpotLight('#ffdcae', 330, 0, 0.62, 0.8, 2); lamp.position.set(-5.2, 10.5, 3.6); lamp.target.position.set(0.8, 0, -0.2);
  lamp.castShadow = true; lamp.shadow.mapSize.set(4096, 4096); lamp.shadow.radius = 5; lamp.shadow.bias = -0.0003; lamp.shadow.normalBias = 0.01; lamp.shadow.camera.near = 4; lamp.shadow.camera.far = 30;
  scene.add(lamp, lamp.target); D.lamp = lamp;
  scene.add(new THREE.HemisphereLight('#5b6f9c', '#3a2414', 0.45));
  const rim = new THREE.DirectionalLight('#8fb0ff', 0.9); rim.position.set(7, 4, -6); scene.add(rim);
  const nrm = tex(paperNormal({ seed: 3, strength: 2.4 }), { srgb: false });

  // ----- desk -----
  const dn = nrm.clone(); dn.repeat.set(6, 6); dn.needsUpdate = true;
  const deskM = new THREE.MeshPhysicalMaterial({ map: tex(deskTex(), { repeat: [5, 4] }), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3, normalMap: dn, normalScale: new THREE.Vector2(0.06, 0.06) });
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), deskM); desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; scene.add(desk);

  // ----- the book -----
  const book = new THREE.Group(); scene.add(book); D.book = book;
  const lt = leatherTex('INKFALL'), ln = nrm.clone(); ln.repeat.set(5, 6.5); ln.needsUpdate = true;
  const leather = new THREE.MeshPhysicalMaterial({ map: tex(lt.albedo, { wrap: false }), roughnessMap: tex(lt.orm, { wrap: false, srgb: false }), metalnessMap: tex(lt.orm, { wrap: false, srgb: false }), roughness: 1, metalness: 1, normalMap: ln, normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const plain = new THREE.MeshPhysicalMaterial({ color: '#1b2553', roughness: 0.6, normalMap: ln, normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: 0.2 });
  const paperM = new THREE.MeshStandardMaterial({ color: '#f1e7cd', roughness: 0.85 });
  const edgeM = new THREE.MeshStandardMaterial({ map: tex(pageEdgeTex(), { repeat: [1, 6] }), roughness: 0.9 });
  const mkBoard = (front) => { const g = new THREE.BoxGeometry(BOOK.w + 0.08, 0.05, BOOK.h + 0.1); g.translate((BOOK.w + 0.08) / 2, 0, 0); return new THREE.Mesh(g, [plain, plain, front ? leather : plain, plain, plain, plain]); };
  const back = mkBoard(false); back.position.y = 0.025; book.add(back);
  const blockG = new THREE.BoxGeometry(BOOK.pageW, BOOK.block, BOOK.pageH); blockG.translate(BOOK.pageW / 2 + 0.03, 0, 0);
  const block = new THREE.Mesh(blockG, [edgeM, edgeM, paperM, paperM, edgeM, edgeM]); block.position.y = 0.05 + BOOK.block / 2; book.add(block); D.block = block;
  // spine
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.07, BOOK.block + 0.1, BOOK.h + 0.1), plain); spine.position.set(-0.01, (BOOK.block + 0.1) / 2, 0); book.add(spine);
  // front cover, hinged along the spine at the top of the block
  const coverPiv = new THREE.Group(); coverPiv.position.set(0, 0.05 + BOOK.block + 0.03, 0); book.add(coverPiv);
  const cover = mkBoard(true); cover.position.y = 0.025; coverPiv.add(cover); D.coverPiv = coverPiv;
  // endpaper on the inside of the cover
  const endp = new THREE.Mesh(new THREE.PlaneGeometry(BOOK.pageW, BOOK.pageH), new THREE.MeshStandardMaterial({ map: tex(card({ base: '#b9432e', streak: 0, mot: 0.2 })), roughness: 0.8 })); endp.rotation.x = Math.PI / 2; endp.position.set(BOOK.pageW / 2 + 0.03, -0.002, 0); cover.add(endp);
  // turning leaves: bendable sheets hinged at the spine
  const leafG = () => new THREE.PlaneGeometry(BOOK.pageW, BOOK.pageH, 24, 1);
  D.leaves = [];
  for (let i = 0; i < 5; i++) {
    const g = leafG(); const baseP = g.attributes.position.array.slice();
    const mF = new THREE.MeshStandardMaterial({ color: '#f3ead2', roughness: 0.85, side: THREE.FrontSide }), mB = new THREE.MeshStandardMaterial({ color: '#f3ead2', roughness: 0.85, side: THREE.BackSide });
    const f = new THREE.Mesh(g, mF), b = new THREE.Mesh(g, mB); f.castShadow = b.castShadow = true; f.receiveShadow = b.receiveShadow = true;
    const piv = new THREE.Group(); piv.position.set(0.03, PAGE_Y + 0.004 + i * 0.004, 0); piv.add(f, b); book.add(piv);
    D.leaves.push({ piv, g, baseP, mF, mB });
  }
  // a leaf lying to the right at angle 0, turning to the left at π, bowed while it moves
  const setLeaf = (L, a, bow) => {
    const p = L.g.attributes.position, b = L.baseP, n = p.count;
    for (let i = 0; i < n; i++) {
      const u = (b[i * 3] + BOOK.pageW / 2) / BOOK.pageW, zz = -b[i * 3 + 1];             // u: 0 at the spine … 1 at the fore-edge
      // integrate a curl: local angle = a + bow·(u² − u·0.2)
      let X = 0, Y = 0; const steps = 12; for (let k = 0; k < steps; k++) { const uu = (k + 0.5) / steps * u, th = a + bow * Math.sin(uu * Math.PI * 0.9); X += Math.cos(th) * u / steps; Y += Math.sin(th) * u / steps; }
      p.setXYZ(i, X * BOOK.pageW, Y * BOOK.pageW, zz);
    }
    p.needsUpdate = true; L.g.computeVertexNormals();
  };
  D.setLeaf = setLeaf;
  // k: 0 closed … 1 open on the spread. Cover leads; leaves riffle after it.
  D.setOpen = (k, t = 0) => {
    const c = ease.inOut(inv(0.0, 0.46, k)); coverPiv.rotation.z = c * (Math.PI - 0.035); coverPiv.position.y = lerp(0.05 + BOOK.block + 0.03, 0.035, smooth(0.5, 1, c));
    D.leaves.forEach((L, i) => {
      const s = 0.2 + i * 0.105, e = s + 0.4, u = inv(s, e, k), a = ease.inOut(u) * Math.PI, moving = Math.sin(Math.PI * u);
      setLeaf(L, a, moving * (1.15 - a / Math.PI * 0.5) * (u < 0.5 ? 1 : -0.55) + (u >= 1 ? -0.035 : u <= 0 ? 0.02 : 0));
      L.piv.position.y = lerp(PAGE_Y + 0.004 + i * 0.004, 0.09 + (4 - i) * 0.004, smooth(0.6, 1, u));
      L.piv.visible = true;
    });
    void t;
  };
  // page art gets assigned once the town picture exists
  D.spreads = [];
  // swap which picture is printed on the open pages
  D.useSpread = i => { const sp = D.spreads[i]; if (!sp || D.spreadNow === i) return; D.spreadNow = i; D.rightPage.map = sp.tr; D.rightPage.needsUpdate = true; const lf = D.leaves[D.leaves.length - 1]; lf.mB.map = sp.tl; lf.mB.needsUpdate = true; };
  D.setSpread = (canvas) => {
    const t = tex(canvas, { wrap: false }); t.anisotropy = stage.maxAniso;
    const tl = t.clone(); tl.repeat.set(0.5, 1); tl.offset.set(0, 0); tl.needsUpdate = true;
    const tr = t.clone(); tr.repeat.set(0.5, 1); tr.offset.set(0.5, 0); tr.needsUpdate = true;
    D.spreads.push({ tl, tr }); if (D.rightPage) return D.spreads.length - 1;
    D.spreadNow = 0;
    // right page = top of the block; left page = back of the last leaf
    const rp = new THREE.MeshStandardMaterial({ map: tr, roughness: 0.82, normalMap: nrm, normalScale: new THREE.Vector2(0.2, 0.2) });
    D.blot = { uBlot: { value: new THREE.Vector4(0.6, 0.62, 0, 0) }, uBlotT: { value: 0 } };   // uv.xy, radius (uv units), wetness
    rp.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, D.blot);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec4 uBlot; uniform float uBlotT;
        float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(bh(i), bh(i+vec2(1,0)), f.x), mix(bh(i+vec2(0,1)), bh(i+vec2(1,1)), f.x), f.y); }
        float bf(vec2 p){ float a = 0.0, w = 0.5; for (int i = 0; i < 5; i++){ a += w * bn(p); p = p * 2.07 + 3.1; w *= 0.5; } return a; }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q = (vMapUv - vec2(0.5, 0.0)) * vec2(2.0, 1.0);            // page-local uv (0..1 across the right page)
          vec2 d = (q - uBlot.xy) * vec2(${(BOOK.pageW / BOOK.pageH).toFixed(4)}, 1.0); float dist = length(d), ang = atan(d.y, d.x);
          // capillary front: ragged along the fibres, a few long feathers
          float rag = (bf(vec2(ang * 3.0, dist * 30.0)) - 0.5) * 0.5 + (bf(q * 60.0) - 0.5) * 0.35 + pow(bn(vec2(ang * 9.0, 2.0)), 3.0) * 0.5;
          float e = dist / max(uBlot.z, 1e-5);
          float blot = 1.0 - smoothstep(0.82, 1.0, e + rag * 0.3);
          float halo = 1.0 - smoothstep(0.9, 1.9, e + rag * 0.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.64, 0.72), halo * 0.8 * step(0.00001, uBlot.z));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008, 0.008, 0.014), blot * step(0.00001, uBlot.z)); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { vec2 q2 = (vMapUv - vec2(0.5, 0.0)) * vec2(2.0, 1.0); vec2 d2 = (q2 - uBlot.xy) * vec2(${(BOOK.pageW / BOOK.pageH).toFixed(4)}, 1.0);
          roughnessFactor = mix(roughnessFactor, 0.08, (1.0 - smoothstep(0.7, 1.0, length(d2) / max(uBlot.z, 1e-5))) * uBlot.w * step(0.00001, uBlot.z)); }`);
    };
    D.block.material = [edgeM, edgeM, rp, paperM, edgeM, edgeM];
    const uvA = D.block.geometry.attributes.uv, nA = D.block.geometry.attributes.normal, pA = D.block.geometry.attributes.position;
    for (let i = 0; i < uvA.count; i++) if (nA.getY(i) > 0.5) uvA.setXY(i, (pA.getX(i) - 0.03) / BOOK.pageW, 0.5 - pA.getZ(i) / BOOK.pageH);
    uvA.needsUpdate = true;
    const last = D.leaves[D.leaves.length - 1]; last.mB.map = tl; last.mB.needsUpdate = true; last.mB.roughness = 0.82;
    // back face of the last leaf: when it lies to the left its back faces up; flip u so the picture reads left→right
    const uvL = last.g.attributes.uv; for (let i = 0; i < uvL.count; i++) uvL.setX(i, 1 - uvL.getX(i)); uvL.needsUpdate = true;
    D.rightPage = rp; D.spreadTex = t;
  };
  // world position of a point on the right page (u across from the spine, v up the page 0..1)
  D.pagePoint = (u, v) => [0.03 + u * BOOK.pageW, PAGE_Y + 0.002, (0.5 - v) * BOOK.pageH];

  // ----- pen, inkwell, the stack they sit on -----
  const brass = new THREE.MeshPhysicalMaterial({ color: '#d9a441', metalness: 1, roughness: 0.28 });
  const lacquer = new THREE.MeshPhysicalMaterial({ color: '#16110f', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const stack = new THREE.Group(); scene.add(stack);
  [['#6b2a22', 2.0, 2.8, 0.34, 0.08], ['#2d5a4a', 1.8, 2.5, 0.28, -0.12]].forEach(([c, w, d, hgt, ry], i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, normalMap: ln, normalScale: new THREE.Vector2(0.5, 0.5) })); b.position.set(0, (i ? 0.34 : 0) + hgt / 2, 0); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; stack.add(b); const pg = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, hgt - 0.08, d - 0.08), edgeM); pg.position.set(0.06, (i ? 0.34 : 0) + hgt / 2, 0); pg.rotation.y = ry; stack.add(pg); });
  stack.position.set(3.9, 0, -1.15);
  const well = new THREE.Group(); {
    const glass = new THREE.MeshPhysicalMaterial({ color: '#0a0a12', roughness: 0.05, clearcoat: 1, metalness: 0.1, envMapIntensity: 1.6 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.4, 28), glass); body.position.y = 0.2; well.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 28), glass); neck.position.y = 0.46; well.add(neck);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 28), brass); rim.rotation.x = Math.PI / 2; rim.position.y = 0.52; well.add(rim);
    const ink = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshPhysicalMaterial({ color: '#020206', roughness: 0.02, clearcoat: 1 })); ink.rotation.x = -Math.PI / 2; ink.position.y = 0.5; well.add(ink);
    well.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  }
  well.position.set(3.55, 0.62, -1.0); scene.add(well);
  // pen: axis from the tail (in the well's direction) to the nib tip above the page
  const NIB = new THREE.Vector3(1.42, 1.02, -0.62), TAIL = new THREE.Vector3(4.55, 1.62, -1.42); D.nib = NIB.clone();
  const pen = new THREE.Group(); {
    const L = NIB.distanceTo(TAIL);
    const shaftG = new THREE.CylinderGeometry(0.05, 0.075, L * 0.72, 16); shaftG.translate(0, L * 0.36 + L * 0.2, 0); const shaft = new THREE.Mesh(shaftG, lacquer); pen.add(shaft);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), brass); tip.position.y = L * 0.92; pen.add(tip);
    const ferG = new THREE.CylinderGeometry(0.076, 0.062, L * 0.07, 16); ferG.translate(0, L * 0.18, 0); pen.add(new THREE.Mesh(ferG, brass));
    // nib: a curved gold plate tapering to a split point at y = 0
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(0.045, 0.1, 0.085, 0.2, 0.07, L * 0.16); sh.lineTo(-0.07, L * 0.16); sh.bezierCurveTo(-0.085, 0.2, -0.045, 0.1, 0, 0);
    const nibG = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false, curveSegments: 10 }); { const p = nibG.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.pow(p.getX(i) / 0.08, 2) * 0.03 - 0.02); nibG.computeVertexNormals(); }
    const nib = new THREE.Mesh(nibG, new THREE.MeshPhysicalMaterial({ color: '#f3c860', metalness: 0.85, roughness: 0.24, emissive: '#4a3208', emissiveIntensity: 0.6 })); pen.add(nib);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.006, L * 0.1, 0.02), new THREE.MeshBasicMaterial({ color: '#1a1206' })); slit.position.set(0, L * 0.06, -0.005); pen.add(slit);
    // ink loaded on the nib
    const wet = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#020206', roughness: 0.03, clearcoat: 1 })); wet.scale.set(1.1, 3.2, 0.7); wet.position.set(0, 0.11, 0.0); pen.add(wet);
    pen.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    pen.position.copy(NIB); pen.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), TAIL.clone().sub(NIB).normalize());
  }
  scene.add(pen); D.pen = pen;

  // ----- the seal and its pad of vermilion (they matter at the end) -----
  const seal = new THREE.Group(); {
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.34), new THREE.MeshPhysicalMaterial({ color: '#e9dcc0', roughness: 0.35, clearcoat: 0.5 })); stone.position.y = 0.31; seal.add(stone);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.345, 0.06, 0.345), new THREE.MeshStandardMaterial({ color: '#d9281c', roughness: 0.5 })); base.position.y = 0.03; seal.add(base);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.2), new THREE.MeshPhysicalMaterial({ color: '#cfa24a', metalness: 1, roughness: 0.3 })); cap.position.y = 0.68; seal.add(cap);
    seal.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  }
  seal.position.set(-0.6, 0, 2.3); seal.rotation.y = 0.4; scene.add(seal); D.seal = seal;
  const pad = new THREE.Group(); {
    const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 32), new THREE.MeshPhysicalMaterial({ color: '#27356f', roughness: 0.3, clearcoat: 0.8 })); tin.position.y = 0.07; pad.add(tin);
    const paste = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 32), new THREE.MeshStandardMaterial({ color: '#e0301f', roughness: 0.7 })); paste.position.y = 0.15; pad.add(paste);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.07, 32), new THREE.MeshPhysicalMaterial({ color: '#27356f', roughness: 0.3, clearcoat: 0.8 })); lid.position.set(0.72, 0.035, 0.34); pad.add(lid);
    pad.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  }
  pad.position.set(-1.7, 0, 2.6); scene.add(pad);
  // a letter and loose sheets under the book's corner
  [['#f4ecd8', -2.6, 0.9, 0.5, 2.6, 1.8], ['#efe3c4', 3.4, 2.1, -0.3, 2.2, 3.0]].forEach(([c, x, z, ry, w, d], i) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })); s.position.set(x, 0.006 + i * 0.002, z); s.rotation.y = ry; s.castShadow = s.receiveShadow = true; scene.add(s); });

  // ----- the drop -----
  const inkM = new THREE.MeshPhysicalMaterial({ color: '#020206', roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2 });
  const dropG = new THREE.SphereGeometry(1, 40, 28), dropBase = dropG.attributes.position.array.slice();
  const drop = new THREE.Mesh(dropG, inkM); drop.castShadow = true; scene.add(drop); D.drop = drop;
  // pendant shape: R bulb radius, neck 0..1 (how drawn-out the neck is), stretch for the falling wobble
  D.setDrop = (x, y, z, R, { neck = 0, stretch = 1, squash = 1 } = {}) => {
    const p = dropG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bx = dropBase[i * 3], by = dropBase[i * 3 + 1], bz = dropBase[i * 3 + 2];
      // upper hemisphere draws up into a neck toward the nib
      const up = Math.max(0, by), k = 1 - neck * smooth(0.0, 0.9, up) * 0.86;
      p.setXYZ(i, bx * k * squash, (by + neck * up * up * 2.4) * stretch, bz * k * squash);
    }
    p.needsUpdate = true; dropG.computeVertexNormals();
    drop.position.set(x, y, z); drop.scale.setScalar(Math.max(1e-4, R)); drop.visible = R > 1e-4;
  };
  D.setDrop(0, 0, 0, 0);
  // splash droplets
  D.sprites = new Sprites(160, dropAtlas()); scene.add(D.sprites.mesh);
  // dust motes in the lamp light
  const motes = new THREE.BufferGeometry(), mp = new Float32Array(240 * 3); for (let i = 0; i < 240; i++) { mp[i * 3] = (r() - 0.5) * 12; mp[i * 3 + 1] = 0.4 + r() * 5; mp[i * 3 + 2] = (r() - 0.5) * 9; } motes.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  D.motes = new THREE.Points(motes, new THREE.PointsMaterial({ color: '#ffe2b0', size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(D.motes); D.motesBase = mp.slice();
  D.tick = t => { const p = motes.attributes.position; for (let i = 0; i < 240; i++) { p.setXYZ(i, D.motesBase[i * 3] + Math.sin(t * 0.12 + i) * 0.5, D.motesBase[i * 3 + 1] + Math.sin(t * 0.1 + i * 1.7) * 0.3 - (t * 0.02) % 0.4, D.motesBase[i * 3 + 2] + Math.cos(t * 0.09 + i * 0.6) * 0.4); } p.needsUpdate = true; };
  D.setOpen(0);
  void spring; void rgrad; void css; void C; void shade; void clamp;
  return D;
}
