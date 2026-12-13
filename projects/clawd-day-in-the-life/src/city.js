// San Francisco as a painted miniature: terraced Victorians on hills falling to the bay, a
// downtown of lit towers, Sutro, the Golden Gate in fog, an avenue with traffic and a cable car.
// Claude's apartment block stands at the origin; its top-floor balcony faces −Z (the view).
import * as THREE from 'three';
import { box, cyl, ball, group, mat, glow, rng, C, sign, panel, FONT, rr } from './kit.js';
import { facade, facadeMat, T, strokes, shade, flat, texMat, dotFade } from './tex.js';

export const FLOOR_Y = 9.6;
const WATER_Y = -10.2;
const TINTS = [0xf6c6c0, 0xbfe3d0, 0xf9e2a8, 0xc5d8f2, 0xe2c8ee, 0xfad4b0, 0xd3ecf0, 0xf2b8c6, 0xcfe8b0, 0xffe0c8, 0xb8d0e8, 0xf0d0a0];
const ROOFS = [0x7a6a90, 0x9a6a6a, 0x5f6f96, 0x8a7a66, 0x6a5a80, 0xa87860];

export function heightAt(x, z) {
  const slope = -Math.min(9.6, Math.max(0, (-z - 9) * 0.11));
  const peaks = 22 * Math.exp(-(((x + 66) ** 2) / 1100 + ((z + 46) ** 2) / 800));
  const back = 9 * Math.exp(-(((x - 30) ** 2) / 3000 + ((z - 78) ** 2) / 900)) + 13 * Math.exp(-(((x + 74) ** 2) / 2000 + ((z - 52) ** 2) / 1200));
  const right = 8 * Math.exp(-(((x - 96) ** 2) / 1200 + ((z + 6) ** 2) / 1800));
  return slope + peaks + back + right;
}

export function buildCity(scene, o = {}) {
  const R = rng(o.seed ?? 7);
  const g = group(scene);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const glowMats = []; // [material, gain] lit by setNight
  const fmat = (f, rx, ry, col) => { const m = facadeMat(f, rx, ry, col); glowMats.push([m, 1.5]); return m; };

  // ---- terrain with the street grid painted on ----
  const AVES = [-97.5, -67.5, -37.5, -7.5, 22.5, 52.5, 82.5];
  const STS = [];
  for (let j = -3; j <= 8; j++) STS.push(6 - 12 * j);
  const groundTex = T(2048, 1536, (c, W, H) => {
    const GX = (x) => ((x + 200) / 400) * W, GZ = (z) => ((z + 180) / 300) * H;
    c.fillStyle = '#b9a8c4';
    c.fillRect(0, 0, W, H);
    strokes(c, W, H, '#b9a8c4', R, { n: 900, amp: 0.12, len: 60, th: 18, spread: 3 });
    for (let i = 0; i < 26; i++) { c.fillStyle = pick(['#8fbf7a', '#7fb070', '#a0c888']); c.globalAlpha = 0.9; c.beginPath(); c.ellipse(R() * W, R() * H, 20 + R() * 50, 14 + R() * 30, R() * 3, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    const road = (x0, z0, x1, z1, wd) => {
      c.strokeStyle = '#e6dcea'; c.lineWidth = (wd + 1.6) * (W / 400); c.beginPath(); c.moveTo(GX(x0), GZ(z0)); c.lineTo(GX(x1), GZ(z1)); c.stroke();
      c.strokeStyle = '#6a6078'; c.lineWidth = wd * (W / 400); c.beginPath(); c.moveTo(GX(x0), GZ(z0)); c.lineTo(GX(x1), GZ(z1)); c.stroke();
      c.strokeStyle = '#ffe9a0'; c.lineWidth = 1.6; c.setLineDash([9, 8]); c.beginPath(); c.moveTo(GX(x0), GZ(z0)); c.lineTo(GX(x1), GZ(z1)); c.stroke(); c.setLineDash([]);
    };
    for (const z of STS) road(-200, z, 200, z, 3.2);
    for (const x of AVES) road(x, 60, x, -99, 3.6);
    // crosswalk ladders at the junctions
    c.fillStyle = '#f4efe6';
    for (const z of STS) for (const x of AVES) for (let k = -3; k <= 3; k++) { c.fillRect(GX(x + k * 0.45) - 1, GZ(z - 2.6) - 3, 2, 6); c.fillRect(GX(x + k * 0.45) - 1, GZ(z + 2.6) - 3, 2, 6); }
  });
  const gGeo = new THREE.PlaneGeometry(400, 300, 160, 120);
  gGeo.rotateX(-Math.PI / 2);
  gGeo.translate(0, 0, -30);
  const gp = gGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, Math.max(heightAt(gp.getX(i), gp.getZ(i)), gp.getZ(i) < -99 ? WATER_Y - 2 : -99));
  gGeo.computeVertexNormals();
  const ground = new THREE.Mesh(gGeo, texMat(groundTex));
  ground.receiveShadow = true;
  g.add(ground);
  // the bay
  const waterTex = T(1024, 1024, (c, W, H) => {
    c.fillStyle = '#5f8fc0';
    c.fillRect(0, 0, W, H);
    strokes(c, W, H, '#5f8fc0', R, { n: 900, amp: 0.2, len: 120, th: 7, spread: 0.08, hue: 0.04 });
    c.globalAlpha = 0.25;
    dotFade(c, 0, 0, W, H, '#3a5a9a', { cell: 14, dir: 'down', max: 0.6 });
  }, { repeat: [6, 4] });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.35, metalness: 0.1 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, WATER_Y, -430);
  water.receiveShadow = true;
  g.add(water);
  for (let i = 0; i < 9; i++) box(g, 3 + R() * 2, 0.6, 14 + R() * 10, 0x8a7a8a, -80 + i * 22 + R() * 6, WATER_Y + 0.3, -104 - R() * 4, { r: 0.1 });

  // ---- Victorians: instanced bodies, roofs, bay windows ----
  const houseF = facade({ seed: 11, base: '#f6f1ea', trim: '#ffffff', cols: 2, rows: 3, ww: 0.42, wh: 0.56, lit: 0.42, w: 256, h: 512 });
  { // doors + garage along the bottom
    const c = houseF.map.image.getContext('2d');
    c.fillStyle = '#f6f1ea'; c.fillRect(0, 344, 256, 168);
    c.fillStyle = '#6a4a5a'; c.fillRect(24, 384, 62, 128); c.fillStyle = '#ffe9a8'; c.fillRect(36, 396, 38, 30);
    c.fillStyle = '#d8d0dc'; c.fillRect(120, 404, 112, 108); c.strokeStyle = '#b8aec0'; c.lineWidth = 3; for (let y = 420; y < 512; y += 22) { c.beginPath(); c.moveTo(120, y); c.lineTo(232, y); c.stroke(); }
    c.fillStyle = '#ffffff'; c.fillRect(0, 336, 256, 10);
    const e = houseF.emit.image.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 344, 256, 168); e.fillStyle = '#ffdc8a'; e.fillRect(36, 396, 38, 30);
    houseF.map.needsUpdate = houseF.emit.needsUpdate = true;
  }
  const bayF = facade({ seed: 5, base: '#ffffff', trim: '#e9e2ee', cols: 2, rows: 2, ww: 0.6, wh: 0.7, lit: 0.5, w: 256, h: 256 });
  const houses = [];
  const clear = (x, z) => {
    if (Math.abs(x) < 6.2 && Math.abs(z) < 7) return false;
    for (const a of AVES) if (Math.abs(x - a) < 2.9) return false;
    if (x > 13 && z < -50) return false;
    if (Math.hypot(x + 66, z + 46) < 10) return false;
    if (z < -95) return false;
    return true;
  };
  for (const zs of STS) for (const side of [-1, 1]) {
    let x = -128 + R() * 2;
    while (x < 128) {
      const w = 2.5 + R() * 0.8, z = zs + side * 4.7;
      const cx = x + w / 2;
      x += w + 0.06;
      if (!clear(cx, z)) continue;
      if (R() < 0.035) continue;
      houses.push({ x: cx, z, w, h: 5.0 + R() * 2.6, d: 5.6, face: side < 0 ? 0 : Math.PI, y: heightAt(cx, z) - 0.4, tint: pick(TINTS), roof: pick(ROOFS), gable: R() < 0.55, bay: R() < 0.7 });
    }
  }
  const N = houses.length;
  const D = new THREE.Object3D(), col = new THREE.Color();
  const inst = (geo, m, n) => { const im = new THREE.InstancedMesh(geo, m, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); return im; };
  const bodyI = inst(new THREE.BoxGeometry(1, 1, 1), fmat(houseF, 1, 1), N);
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0); shape.lineTo(0.5, 0); shape.lineTo(0, 1); shape.closePath();
  const prism = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  prism.translate(0, 0, -0.5);
  const roofI = inst(prism, new THREE.MeshStandardMaterial({ roughness: 0.9 }), N);
  const corniceI = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), N);
  const bays = houses.filter((h) => h.bay);
  const bayI = inst(new THREE.BoxGeometry(1, 1, 1), fmat(bayF, 1, 1), bays.length);
  houses.forEach((h, i) => {
    D.rotation.set(0, h.face, 0);
    D.position.set(h.x, h.y + h.h / 2, h.z);
    D.scale.set(h.w, h.h, h.d);
    D.updateMatrix();
    bodyI.setMatrixAt(i, D.matrix);
    bodyI.setColorAt(i, col.set(h.tint));
    if (h.gable) {
      D.position.set(h.x, h.y + h.h, h.z);
      D.scale.set(h.w * 1.06, 1.0 + (h.w - 2.5) * 0.9, h.d * 1.03);
      D.updateMatrix();
      roofI.setMatrixAt(i, D.matrix);
      roofI.setColorAt(i, col.set(h.roof));
      D.scale.set(0, 0, 0); D.updateMatrix(); corniceI.setMatrixAt(i, D.matrix);
    } else {
      D.position.set(h.x, h.y + h.h + 0.2, h.z);
      D.scale.set(h.w * 1.04, 0.5, h.d * 1.04);
      D.updateMatrix();
      corniceI.setMatrixAt(i, D.matrix);
      D.scale.set(0, 0, 0); D.updateMatrix(); roofI.setMatrixAt(i, D.matrix);
    }
    corniceI.setColorAt(i, col.set(0xfff6ee));
    roofI.setColorAt(i, col.set(h.roof));
  });
  bays.forEach((h, i) => {
    const s = Math.sin(h.face), c = Math.cos(h.face);
    D.rotation.set(0, h.face, 0);
    D.position.set(h.x + s * (h.d / 2 + 0.25) + c * h.w * 0.16, h.y + h.h * 0.62, h.z + c * (h.d / 2 + 0.25) - s * h.w * 0.16);
    D.scale.set(h.w * 0.56, h.h * 0.5, 0.7);
    D.updateMatrix();
    bayI.setMatrixAt(i, D.matrix);
    bayI.setColorAt(i, col.set(0xffffff).lerp(new THREE.Color(h.tint), 0.35));
  });

  // rooftop clutter on the houses nearest the camera
  const near = houses.filter((h) => Math.hypot(h.x, h.z + 4) < 34 && !h.gable);
  near.forEach((h, i) => {
    const top = h.y + h.h + 0.45;
    const k = i % 5;
    if (k === 0) { cyl(g, 0.55, 0.55, 1.1, 0x9a6a4a, h.x, top + 0.95, h.z, { seg: 10 }); cyl(g, 0.05, 0.62, 0.4, 0x7a5238, h.x, top + 1.7, h.z, { seg: 10 }); for (const a of [0, 2.1, 4.2]) box(g, 0.06, 0.5, 0.06, 0x5a4a50, h.x + Math.cos(a) * 0.4, top + 0.25, h.z + Math.sin(a) * 0.4, { r: 0 }); }
    else if (k === 1) { box(g, 0.9, 0.5, 0.7, 0xb8c0c8, h.x - 0.4, top + 0.25, h.z + 0.6, { r: 0.04 }); box(g, 0.5, 0.7, 0.5, 0xd8cfc4, h.x + 0.6, top + 0.35, h.z - 1, { r: 0.04 }); }
    else if (k === 2) { box(g, 0.05, 2.0, 0.05, 0x4a4652, h.x, top + 1.0, h.z, { r: 0 }); box(g, 0.9, 0.04, 0.04, 0x4a4652, h.x, top + 1.8, h.z, { r: 0 }); box(g, 0.6, 0.04, 0.04, 0x4a4652, h.x, top + 1.5, h.z, { r: 0 }); }
    else if (k === 3) { box(g, 0.6, 1.0, 0.6, 0x9a6a6a, h.x + 0.5, top + 0.5, h.z + 1.2, { r: 0.03 }); const dish = cyl(g, 0.35, 0.05, 0.14, 0xe9edf5, h.x - 0.6, top + 0.5, h.z - 0.8, { seg: 12 }); dish.rotation.set(1.0, 0, 0.4); }
    else { // clothesline
      for (const s of [-1, 1]) box(g, 0.05, 1.1, 0.05, 0x5a4a50, h.x + s * 0.9, top + 0.55, h.z, { r: 0 });
      box(g, 1.8, 0.02, 0.02, 0x3a3440, h.x, top + 1.05, h.z, { r: 0, cast: false });
      [0xe86a7a, 0xffffff, 0x6f8fd8, 0xffd166].forEach((c2, q) => box(g, 0.3, 0.42, 0.03, c2, h.x - 0.6 + q * 0.4, top + 0.82, h.z, { r: 0.01 }));
    }
  });

  // ---- downtown ----
  const TOW = [
    facade({ seed: 21, base: '#8fb4dc', trim: '#dfeaf6', cols: 6, rows: 8, ww: 0.78, wh: 0.74, lit: 0.45, glass: ['#3a5a8c', '#46689c', '#2e4a78'], mullion: false }),
    facade({ seed: 22, base: '#efe2cc', trim: '#fff8ea', cols: 5, rows: 8, ww: 0.46, wh: 0.6, lit: 0.4, pilasters: true }),
    facade({ seed: 23, base: '#5a5f8c', trim: '#7a80b0', cols: 6, rows: 8, ww: 0.7, wh: 0.66, lit: 0.5, glass: ['#272c4c', '#30365a'] }),
    facade({ seed: 24, base: '#c9826a', trim: '#f2d8c4', cols: 4, rows: 8, ww: 0.44, wh: 0.58, lit: 0.42, style: 'brick' }),
    facade({ seed: 25, base: '#7fc4bc', trim: '#e2f4f0', cols: 6, rows: 8, ww: 0.76, wh: 0.72, lit: 0.42, glass: ['#2e6a78', '#3a7a88'], mullion: false }),
    facade({ seed: 26, base: '#e6d6ea', trim: '#ffffff', cols: 5, rows: 8, ww: 0.5, wh: 0.64, lit: 0.45 }),
  ];
  function tower(x, z, w, h, d, fi, dress = true) {
    const y = Math.max(heightAt(x, z), WATER_Y) - 0.5;
    const f = TOW[fi % TOW.length];
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fmat(f, Math.max(1, Math.round(w / 1.25)) / f.cols, Math.max(1, Math.round(h / 1.55)) / f.rows));
    m.position.set(x, y + h / 2, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    box(g, w * 0.94, 0.5, d * 0.94, 0x4a4660, x, y + h + 0.2, z, { r: 0.05 });
    if (!dress) return;
    const k = Math.floor(R() * 5);
    if (k === 0) { box(g, w * 0.5, 2.2, d * 0.5, 0x8a90a8, x, y + h + 1.4, z, { r: 0.08 }); box(g, 0.14, 5, 0.14, 0xd8d8e0, x, y + h + 5, z, { r: 0 }); }
    else if (k === 1) { cyl(g, 0.9, 0.9, 1.6, 0x9a6a4a, x + w * 0.2, y + h + 1.5, z, { seg: 10 }); cyl(g, 0.05, 1.0, 0.6, 0x7a5238, x + w * 0.2, y + h + 2.6, z, { seg: 10 }); }
    else if (k === 2) { box(g, w * 0.7, 1.2, d * 0.7, 0xdfd6e6, x, y + h + 0.9, z, { r: 0.06 }); box(g, w * 0.4, 1.2, d * 0.4, 0xdfd6e6, x, y + h + 2.0, z, { r: 0.06 }); }
    else if (k === 3) for (let q = 0; q < 3; q++) box(g, 0.9, 0.6, 0.9, 0xb8c0c8, x - w * 0.25 + q * w * 0.25, y + h + 0.7, z + (q % 2 ? 0.6 : -0.6), { r: 0.05 });
  }
  for (let i = 0; i < 74; i++) {
    const x = 18 + R() * 76, z = -56 - R() * 42;
    const core = 1 - Math.min(1, Math.hypot(x - 46, z + 76) / 34);
    tower(x, z, 4.2 + R() * 3.4, 12 + R() * 14 + core * core * 46, 4.2 + R() * 3.4, Math.floor(R() * 6));
  }
  // a pointed pyramid tower and a rounded glass one, for the silhouette
  const pyrF = facade({ seed: 31, base: '#f3ead8', trim: '#fff8ea', cols: 10, rows: 30, ww: 0.6, wh: 0.5, lit: 0.4, w: 512, h: 1024 });
  const pyr = new THREE.Mesh(new THREE.ConeGeometry(6.4, 62, 4), fmat(pyrF, 1, 1));
  pyr.position.set(30, heightAt(30, -66) + 31, -66);
  pyr.rotation.y = Math.PI / 4;
  pyr.castShadow = true;
  g.add(pyr);
  for (const s of [-1, 1]) box(g, 1.4, 16, 1.4, 0xe6dcc8, 30 + s * 4.2, heightAt(30, -66) + 30, -66, { r: 0.1 });
  const sfY = heightAt(54, -80);
  const sfF = facade({ seed: 32, base: '#9fc3e6', trim: '#cfe2f6', cols: 16, rows: 34, ww: 0.8, wh: 0.74, lit: 0.42, glass: ['#3a5a8c', '#46689c'], mullion: false, w: 512, h: 1024 });
  const sfT = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 68, 28), fmat(sfF, 1, 1));
  sfT.position.set(54, sfY + 34, -80);
  sfT.castShadow = true;
  g.add(sfT);
  const cap = ball(g, 5.2, 0xbcd9f2, 54, sfY + 68, -80, { rough: 0.3 });
  cap.scale.y = 1.5;
  const crown = cyl(g, 5.25, 5.25, 4, mat(0xffe2b0, { emissive: 0xffb060, ei: 0 }), 54, sfY + 67, -80, { seg: 28 });
  // clock tower on the waterfront
  box(g, 16, 5, 6, 0xe9e2ee, 70, WATER_Y + 3, -100, { r: 0.1 });
  box(g, 3, 20, 3, 0xf4efe6, 70, WATER_Y + 12, -100, { r: 0.1 });
  const clockFace = cyl(g, 1.1, 1.1, 0.2, mat(0xfff6dc, { emissive: 0xffe2a0, ei: 0 }), 70, WATER_Y + 19, -98.4, { seg: 20 });
  clockFace.rotation.x = Math.PI / 2;
  cyl(g, 0.2, 1.8, 3, 0x9a6a6a, 70, WATER_Y + 23.4, -100, { seg: 4 });

  // ---- Twin Peaks + Sutro ----
  const sy = heightAt(-66, -46);
  const sutro = group(g, -66, sy - 0.5, -46);
  for (const s of [-1, 0, 1]) {
    for (let k = 0; k < 6; k++) {
      const leg = box(sutro, 0.55, 5.2, 0.55, k % 2 ? 0xffffff : 0xd9482b, s * (2.6 - k * 0.12), 2.6 + k * 5.2, s === 0 ? 1.4 : 0, { r: 0.05 });
      leg.rotation.z = -s * 0.05;
    }
  }
  [8, 16, 24, 30].forEach((y, i) => box(sutro, 6.4 - i * 0.9, 0.6, 2.0, i % 2 ? 0xffffff : 0xd9482b, 0, y, 0.6, { r: 0.05 }));
  const beacon = ball(sutro, 0.4, mat(0xff5544, { emissive: 0xff3322, ei: 0.5 }), 0, 31.8, 1.4, { cast: false });

  // ---- the far shore, an island, the bridge, boats ----
  const hillMat = texMat(flat('#8fae8a', { seed: 14, n: 300, amp: 0.2, len: 90, th: 26, spread: 0.3, hue: 0.05 }));
  const hill = (x, z, sx, sy2, sz, c2) => { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), c2 ? mat(c2) : hillMat); b.position.set(x, WATER_Y, z); b.scale.set(sx, sy2, sz); b.receiveShadow = true; g.add(b); return b; };
  hill(-190, -330, 150, 34, 50);
  hill(-40, -360, 120, 26, 44);
  hill(140, -370, 170, 20, 46);
  hill(-130, 150, 120, 30, 60, 0x9ab894);
  hill(60, 170, 150, 26, 60, 0xa6bf9a);
  hill(230, 30, 60, 26, 120, 0x9ab894);
  hill(-240, 0, 60, 30, 130, 0xa6bf9a);
  const isl = group(g, 26, WATER_Y, -230);
  const rock = ball(isl, 1, 0xa89a8a, 0, 0, 0); rock.scale.set(16, 3.5, 8);
  box(isl, 10, 3, 4, 0xe9e2d6, -1, 4.2, 0, { r: 0.1 });
  box(isl, 1, 6, 1, 0xf4efe6, 5, 6, 0.5, { r: 0.1 });
  const isleLamp = ball(isl, 0.5, mat(0xfff0c0, { emissive: 0xffe2a0, ei: 0 }), 5, 9.4, 0.5, { cast: false });
  const GG = 0xd9482b;
  const br = group(g, -84, WATER_Y, -240);
  br.rotation.y = 0.42;
  box(br, 230, 1.3, 4.4, GG, 0, 12, 0, { r: 0.1 });
  const cabY = (ax) => (ax <= 52 ? 14 + 40 * Math.pow(ax / 52, 2) : 54 - 41 * Math.pow((ax - 52) / 63, 0.8));
  for (const tx of [-52, 52]) {
    for (const s of [-1, 1]) { box(br, 2.2, 56, 2.2, GG, tx, 27, s * 2.1, { r: 0.14 }); box(br, 3.0, 4, 3.0, 0xc23a22, tx, 2, s * 2.1, { r: 0.1 }); }
    for (const y of [18, 29, 40, 51]) box(br, 1.8, 2.0, 6.0, GG, tx, y, 0, { r: 0.1 });
  }
  for (const s of [-1, 1]) {
    const pts = [];
    for (let x = -115; x <= 115; x += 4) pts.push(new THREE.Vector3(x, cabY(Math.abs(x)), s * 2.1));
    br.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.3, 5), mat(GG)));
    for (let x = -110; x <= 110; x += 5) { const y = cabY(Math.abs(x)); if (y > 13.5) box(br, 0.13, y - 12.5, 0.13, GG, x, (y + 12.5) / 2, s * 2.1, { r: 0, cast: false }); }
  }
  const boats = [];
  for (let i = 0; i < 7; i++) {
    const b = group(g, -120 + i * 34 + R() * 20, WATER_Y, -140 - R() * 60);
    box(b, 2.6, 0.5, 0.9, 0xfff6ea, 0, 0.25, 0, { r: 0.1 });
    const sail = new THREE.Mesh(new THREE.ConeGeometry(1.0, 3.2, 3), mat(pick([0xffffff, 0xffd9c0, 0xe86a7a])));
    sail.position.y = 2.2; sail.scale.z = 0.12;
    b.add(sail);
    b.userData = { x: b.position.x, sp: (R() - 0.5) * 1.2 };
    boats.push(b);
  }

  // ---- fog bank rolling through the gate ----
  const fogMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.9, emissive: 0xffffff, emissiveIntensity: 0.1 });
  const fog = [];
  for (let i = 0; i < 30; i++) {
    const f = box(g, 30 + R() * 46, 4 + R() * 6, 14 + R() * 16, fogMat, -230 + R() * 250, WATER_Y + 3 + R() * 11, -190 - R() * 90, { r: 2.0, cast: false, recv: false });
    f.userData = { x: f.position.x, sp: 0.6 + R() * 1.2, ph: R() * 6 };
    fog.push(f);
  }

  // ---- trees + street lamps + traffic ----
  const treeSpots = [];
  for (const zs of STS) for (let x = -120; x < 120; x += 5 + R() * 6) { const z = zs + (R() < 0.5 ? -2.3 : 2.3); if (clear(x, z + (z > zs ? 2.4 : -2.4)) && z > -95) treeSpots.push([x, z, 0.6 + R() * 0.5]); }
  const trunkI = inst(new THREE.CylinderGeometry(0.1, 0.14, 1.4, 6), mat(0x7a5a48), treeSpots.length);
  const leafI = inst(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.9 }), treeSpots.length * 2);
  treeSpots.forEach(([x, z, s], i) => {
    const y = heightAt(x, z);
    D.rotation.set(0, 0, 0);
    D.position.set(x, y + 0.7 * s, z); D.scale.set(s, s, s); D.updateMatrix(); trunkI.setMatrixAt(i, D.matrix);
    D.position.set(x, y + 1.9 * s, z); D.scale.set(0.95 * s, 0.85 * s, 0.95 * s); D.updateMatrix(); leafI.setMatrixAt(i * 2, D.matrix);
    D.position.set(x + 0.45 * s, y + 2.4 * s, z + 0.2); D.scale.set(0.6 * s, 0.55 * s, 0.6 * s); D.updateMatrix(); leafI.setMatrixAt(i * 2 + 1, D.matrix);
    leafI.setColorAt(i * 2, col.set(pick([0x6fbf73, 0x5aa86a, 0x86c96a, 0xe8a060])));
    leafI.setColorAt(i * 2 + 1, col.set(pick([0x86c96a, 0x9ad680])));
  });
  const lampSpots = [];
  for (let z = 18; z > -96; z -= 7) for (const s of [-1, 1]) lampSpots.push([-7.5 + s * 2.6, z]);
  for (const zs of STS.filter((z) => z < 20 && z > -60)) for (let x = -60; x <= 60; x += 10) if (Math.abs(x + 7.5) > 4) lampSpots.push([x, zs + 2.3]);
  const poleI = inst(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 6), mat(0x4a4652), lampSpots.length);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc860, emissiveIntensity: 0 });
  const bulbI = inst(new THREE.SphereGeometry(0.2, 8, 6), bulbMat, lampSpots.length);
  bulbI.castShadow = false;
  lampSpots.forEach(([x, z], i) => {
    const y = heightAt(x, z);
    D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1);
    D.position.set(x, y + 1.6, z); D.updateMatrix(); poleI.setMatrixAt(i, D.matrix);
    D.position.set(x, y + 3.3, z); D.updateMatrix(); bulbI.setMatrixAt(i, D.matrix);
  });
  // cars on the avenue below the balcony: bodies + head/tail lights
  const NC = 16;
  const carI = inst(new THREE.BoxGeometry(1.5, 0.9, 2.8), new THREE.MeshStandardMaterial({ roughness: 0.6 }), NC);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff0c0, emissiveIntensity: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff4a4a, emissive: 0xff2222, emissiveIntensity: 0.4 });
  const headI = inst(new THREE.BoxGeometry(1.3, 0.25, 0.1), headMat, NC), tailI = inst(new THREE.BoxGeometry(1.3, 0.25, 0.1), tailMat, NC);
  headI.castShadow = tailI.castShadow = false;
  const cars = Array.from({ length: NC }, (_, i) => ({ lane: i % 2 ? 1 : -1, off: R() * 116, sp: 5 + R() * 4, col: pick([0xe5564e, 0xfdfdfd, 0x4f6fb5, 0xffd166, 0x3a3f58, 0x4fb3a6]) }));
  cars.forEach((c2, i) => carI.setColorAt(i, col.set(c2.col)));
  // the cable car
  const cable = group(g);
  box(cable, 1.7, 0.4, 4.6, 0x7a2a2a, 0, 0.5, 0, { r: 0.06 });
  box(cable, 1.6, 1.3, 2.2, 0xb8322e, 0, 1.3, 0, { r: 0.06 });
  box(cable, 1.5, 0.6, 2.0, mat(0xffe9a8, { emissive: 0xffd27a, ei: 0.5 }), 0, 1.5, 0, { r: 0.02, cast: false });
  box(cable, 1.8, 0.14, 4.8, 0xf4e6c0, 0, 2.3, 0, { r: 0.05 });
  for (const z of [-2.0, -1.3, 1.3, 2.0]) for (const s of [-1, 1]) box(cable, 0.07, 1.6, 0.07, 0xf4e6c0, s * 0.8, 1.5, z, { r: 0 });
  box(cable, 1.2, 0.3, 0.06, mat(0xfff6dc, { emissive: 0xffe9a0, ei: 1.2 }), 0, 2.05, -2.42, { r: 0.02, cast: false });

  // ---- Claude's apartment block ----
  const apt = group(g, 0, 0, 0);
  const AW = 7, AD = 6, AH = 12;
  const aptF = facade({ seed: 41, base: '#7fc2ba', trim: '#f4ede2', cols: 3, rows: 5, ww: 0.4, wh: 0.5, lit: 0.5, style: 'brick', w: 512, h: 1024, tag: 'hi!' });
  const aptM = new THREE.Mesh(new THREE.BoxGeometry(AW, AH, AD), fmat(aptF, 1, 1));
  aptM.position.y = AH / 2;
  aptM.castShadow = aptM.receiveShadow = true;
  apt.add(aptM);
  box(apt, AW + 0.5, 0.45, AD + 0.5, 0xf4ede2, 0, AH + 0.22, 0, { r: 0.06 });
  box(apt, AW + 0.2, 0.2, AD + 0.2, 0xe9a38a, 0, AH - 0.2, 0, { r: 0.04, cast: false });
  box(apt, 1.6, 1.8, 1.6, 0xd8cfc4, 2, AH + 1.3, 1, { r: 0.06 });
  box(apt, 0.7, 1.3, 0.05, 0x6a4a5a, 2, AH + 1.1, 0.19, { r: 0.02, cast: false });
  cyl(apt, 0.8, 0.8, 1.6, 0x9a6a4a, -2, AH + 1.7, 1.2, { seg: 12 });
  cyl(apt, 0.04, 0.92, 0.6, 0x7a5238, -2, AH + 2.8, 1.2, { seg: 12 });
  for (const a of [0.4, 2.5, 4.6]) box(apt, 0.08, 0.9, 0.08, 0x5a4a50, -2 + Math.cos(a) * 0.6, AH + 0.9, 1.2 + Math.sin(a) * 0.6, { r: 0 });
  for (let f = 1; f <= 4; f++) box(apt, AW + 0.14, 0.14, AD + 0.14, 0xf4ede2, 0, f * 2.4, 0, { r: 0.03, cast: false });
  box(apt, 0.9, 0.5, 0.7, 0xb8c0c8, 0.2, AH + 0.7, -1.6, { r: 0.04 });
  box(apt, 0.05, 2.6, 0.05, 0x4a4652, -3, AH + 1.7, -2.4, { r: 0 });
  box(apt, 1.0, 0.04, 0.04, 0x4a4652, -3, AH + 2.6, -2.4, { r: 0 });
  // fire escape down the +X side
  for (let f = 1; f <= 4; f++) {
    const y = f * 2.4;
    box(apt, 0.9, 0.06, 2.4, 0x3a3440, AW / 2 + 0.45, y, 0, { r: 0 });
    box(apt, 0.04, 0.8, 2.4, 0x3a3440, AW / 2 + 0.88, y + 0.42, 0, { r: 0, cast: false });
    const ladder = box(apt, 0.5, 2.7, 0.05, 0x3a3440, AW / 2 + 0.5, y - 1.2, f % 2 ? 0.7 : -0.7, { r: 0, cast: false });
    ladder.rotation.x = f % 2 ? 0.5 : -0.5;
  }
  // lower balconies
  for (let f = 1; f < 4; f++) {
    box(apt, 2.6, 0.14, 1.0, 0xf4ede2, -1.6, f * 2.4, -AD / 2 - 0.5, { r: 0.03 });
    box(apt, 2.6, 0.7, 0.06, 0xe9a38a, -1.6, f * 2.4 + 0.42, -AD / 2 - 0.98, { r: 0.02 });
    if (f === 2) { ball(apt, 0.25, 0x5aa86a, -2.4, f * 2.4 + 0.5, -AD / 2 - 0.6); box(apt, 0.3, 0.3, 0.3, 0xd98a6a, -2.4, f * 2.4 + 0.2, -AD / 2 - 0.6, { r: 0.04 }); }
  }
  // a billboard on the neighbours' roof, in view from the balcony
  const bb = group(g, -21, heightAt(-21, -42) + 8.4, -42);
  bb.rotation.y = 0.5;
  for (const s of [-1, 1]) box(bb, 0.14, 3.4, 0.14, 0x3a3440, s * 2.0, -0.4, -0.15, { r: 0 });
  box(bb, 5.4, 2.7, 0.16, 0x2a2233, 0, 2.0, -0.1, { r: 0.03 });
  const bbP = panel(bb, 5.1, 2.4, 1020, (c, w, h) => {
    c.fillStyle = '#ffb347'; c.fillRect(0, 0, w, h);
    dotFade(c, 0, 0, w, h, '#ff8a2a', { cell: 16, dir: 'x', max: 0.8 });
    c.fillStyle = '#e5564e'; rr(c, w * 0.04, h * 0.1, w * 0.56, h * 0.5, 30); c.fill();
    c.fillStyle = '#fff'; c.font = `700 ${h * 0.3}px ${FONT}`; c.textBaseline = 'middle';
    c.fillText("TOKEN-O's", w * 0.07, h * 0.36);
    c.fillStyle = '#5a2a10'; c.font = `600 ${h * 0.11}px ${FONT}`;
    c.fillText('part of a balanced context window', w * 0.05, h * 0.78);
    c.strokeStyle = '#fff3d0'; c.lineWidth = 26;
    [[0.74, 0.3, 60], [0.88, 0.5, 50], [0.72, 0.62, 40]].forEach(([x, y, r]) => { c.beginPath(); c.arc(w * x, h * y, r, 0, 7); c.stroke(); });
  }, 0, 2.0, 0, { glow: 0.001 });
  glowMats.push([bbP.material, 0.9]);
  // string lights swooping from the roof to the neighbours
  const strandBulb = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc860, emissiveIntensity: 0 });
  const strands = [[[-3.6, AH + 0.5, -3.1], [-24, 11, -24]], [[3.6, AH + 0.5, -3.1], [24, 10, -19]], [[-3.6, AH + 0.5, 3], [-22, 14, 16]], [[3.6, AH + 0.5, 3], [20, 13, 20]]];
  for (const [a, b] of strands) {
    const pts = [];
    for (let k = 0; k <= 22; k++) {
      const u = k / 22;
      const p = new THREE.Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * 2.6, a[2] + (b[2] - a[2]) * u);
      pts.push(p);
      if (k % 2 === 1) { const bl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), strandBulb); bl.position.copy(p).y -= 0.16; g.add(bl); }
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.025, 4), mat(0x2a2233)));
  }

  return {
    g, apt, fog, crown, beacon, water, ground,
    setNight(k) {
      for (const [m, gain] of glowMats) m.emissiveIntensity = k * gain;
      crown.material.emissiveIntensity = k * 2.2;
      beacon.material.emissiveIntensity = 0.5 + k * 3;
      bulbMat.emissiveIntensity = k * 3.4;
      strandBulb.emissiveIntensity = k * 2.6;
      headMat.emissiveIntensity = 0.4 + k * 3;
      tailMat.emissiveIntensity = 0.4 + k * 2.4;
      clockFace.material.emissiveIntensity = k * 1.6;
      isleLamp.material.emissiveIntensity = k * 4;
    },
    update(t) {
      for (const f of fog) f.position.x = f.userData.x + t * f.userData.sp + Math.sin(t * 0.3 + f.userData.ph) * 2;
      for (const b of boats) { b.position.x = b.userData.x + t * b.userData.sp; b.rotation.z = Math.sin(t * 1.3 + b.userData.x) * 0.05; }
      cars.forEach((c2, i) => {
        const u = (c2.off + t * c2.sp) % 116;
        const z = c2.lane > 0 ? 20 - u : -96 + u;
        const x = -7.5 + c2.lane * 0.95;
        const y = heightAt(x, z), y2 = heightAt(x, z - c2.lane * 1.4);
        D.position.set(x, y + 0.55, z);
        D.rotation.set(Math.atan2(y2 - y, 1.4) * c2.lane, 0, 0);
        D.scale.set(1, 1, 1);
        D.updateMatrix(); carI.setMatrixAt(i, D.matrix);
        D.position.set(x, y + 0.6, z - c2.lane * 1.42); D.updateMatrix(); headI.setMatrixAt(i, D.matrix);
        D.position.set(x, y + 0.6, z + c2.lane * 1.42); D.updateMatrix(); tailI.setMatrixAt(i, D.matrix);
      });
      carI.instanceMatrix.needsUpdate = headI.instanceMatrix.needsUpdate = tailI.instanceMatrix.needsUpdate = true;
      const cz = -80 + ((t * 2.2) % 96), cy = heightAt(-7.5, cz);
      cable.position.set(-7.5, cy, cz);
      cable.rotation.x = -Math.atan2(heightAt(-7.5, cz + 1.5) - cy, 1.5);
    },
  };
}

// The top-floor balcony set (full detail). Local origin: balcony floor centre; view is toward −Z.
export function buildBalcony(parent) {
  const g = group(parent, 0.9, FLOOR_Y, -3.0);
  box(g, 4.6, 0.16, 1.9, 0xf4ede2, 0, -0.08, -0.75, { r: 0.04 });
  box(g, 4.5, 0.03, 1.8, 0xc99562, 0, 0.012, -0.75, { r: 0, cast: false }); // deck
  for (let i = 0; i < 9; i++) box(g, 0.015, 0.031, 1.8, 0x9a6a42, -2 + i * 0.5, 0.013, -0.75, { r: 0, cast: false });
  // glass railing
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfeaf2, roughness: 0.1, transparent: true, opacity: 0.2, depthWrite: false });
  box(g, 4.5, 0.82, 0.03, glass, 0, 0.45, -1.62, { r: 0, cast: false, recv: false });
  box(g, 4.6, 0.06, 0.1, 0xf8f4ee, 0, 0.9, -1.62, { r: 0.02 });
  for (const x of [-2.26, -0.75, 0.75, 2.26]) box(g, 0.05, 0.9, 0.05, 0xf8f4ee, x, 0.45, -1.62, { r: 0.01 });
  for (const s of [-1, 1]) {
    box(g, 0.03, 0.82, 1.6, glass, s * 2.27, 0.45, -0.82, { r: 0, cast: false, recv: false });
    box(g, 0.06, 0.06, 1.7, 0xf8f4ee, s * 2.27, 0.9, -0.8, { r: 0.02 });
  }
  // facade behind: wall, sliding glass door with warm room light
  box(g, 5.2, 2.4, 0.2, texMat(flat('#7fc2ba', { seed: 3, amp: 0.12 })), 0, 1.2, 0.12, { r: 0.02 });
  const roomGlow = new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffc27a, emissiveIntensity: 0.4, roughness: 0.6 });
  box(g, 2.4, 1.95, 0.06, roomGlow, -0.3, 1.0, 0.0, { r: 0.02, cast: false });
  for (const x of [-1.5, -0.3, 0.9]) box(g, 0.07, 2.0, 0.09, 0xf8f4ee, x, 1.0, -0.02, { r: 0.01 });
  box(g, 2.5, 0.07, 0.09, 0xf8f4ee, -0.3, 2.0, -0.02, { r: 0.01 });
  box(g, 0.9, 0.9, 0.06, roomGlow, 1.7, 1.35, 0.0, { r: 0.02, cast: false });
  for (const [x, y, w, h] of [[1.7, 1.83, 1.0, 0.06], [1.7, 0.87, 1.0, 0.06], [1.23, 1.35, 0.06, 1.0], [2.17, 1.35, 0.06, 1.0], [1.7, 1.35, 0.04, 0.9]]) box(g, w, h, 0.08, 0xf8f4ee, x, y, -0.02, { r: 0.01 });
  // curtains seen through the door, a doormat, a wall lamp
  box(g, 0.34, 1.9, 0.03, 0xf5a9b8, -1.3, 1.0, -0.04, { r: 0.02, cast: false });
  box(g, 0.34, 1.9, 0.03, 0xf5a9b8, 0.7, 1.0, -0.04, { r: 0.02, cast: false });
  box(g, 0.8, 0.02, 0.45, 0xe86a7a, -0.3, 0.035, -0.3, { r: 0.01, cast: false });
  box(g, 0.14, 0.2, 0.12, 0x3a3440, 1.05, 1.9, -0.05, { r: 0.02 });
  // the step stool Claude uses to see over the rail
  const stool = group(g, 0.2, 0, -1.22);
  box(stool, 0.9, 0.06, 0.5, 0xd9a066, 0, 0.5, 0, { r: 0.02 });
  for (const x of [-0.38, 0.38]) for (const z of [-0.18, 0.18]) box(stool, 0.06, 0.5, 0.06, 0xb97f4a, x, 0.25, z, { r: 0.01 });
  box(stool, 0.8, 0.05, 0.3, 0xd9a066, 0, 0.24, 0.36, { r: 0.02 });
  for (const x of [-0.34, 0.34]) box(stool, 0.05, 0.24, 0.05, 0xb97f4a, x, 0.12, 0.46, { r: 0.01 });
  // plants, chair, side table with a mug and a book
  const pot = (x, z, s, col) => {
    cyl(g, 0.16 * s, 0.12 * s, 0.26 * s, 0xd98a6a, x, 0.13 * s, z, { seg: 12 });
    ball(g, 0.22 * s, col, x, 0.42 * s, z);
    ball(g, 0.15 * s, 0x86c96a, x + 0.12 * s, 0.56 * s, z + 0.05);
    ball(g, 0.12 * s, 0x5aa86a, x - 0.13 * s, 0.6 * s, z - 0.04);
  };
  pot(-1.9, -1.3, 1.3, 0x5aa86a);
  pot(-1.45, -1.4, 0.8, 0x6fbf73);
  pot(1.95, -0.2, 1.1, 0x5aa86a);
  box(g, 0.7, 0.16, 0.22, 0xd98a6a, 1.85, 0.98, -1.74, { r: 0.03 }); // rail planter
  for (let i = 0; i < 4; i++) ball(g, 0.09, [0xe86a7a, 0xffd166, 0xf5a9b8][i % 3], 1.6 + i * 0.17, 1.12, -1.74);
  const chair = group(g, 1.55, 0, -1.0);
  chair.rotation.y = -0.6;
  box(chair, 0.6, 0.08, 0.6, 0xf2b8c6, 0, 0.42, 0, { r: 0.03 });
  box(chair, 0.6, 0.6, 0.08, 0xf2b8c6, 0, 0.74, 0.28, { r: 0.03 });
  for (const x of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) box(chair, 0.05, 0.42, 0.05, 0xf8f4ee, x, 0.21, z, { r: 0.01 });
  cyl(g, 0.22, 0.22, 0.04, 0xf8f4ee, 1.0, 0.4, -1.35, { seg: 16 });
  cyl(g, 0.03, 0.03, 0.4, 0xf8f4ee, 1.0, 0.2, -1.35, { seg: 8 });
  cyl(g, 0.05, 0.045, 0.1, 0x6f8fd8, 0.95, 0.47, -1.32, { seg: 12 });
  box(g, 0.16, 0.03, 0.22, 0xe5564e, 1.08, 0.44, -1.4, { r: 0.005 }).rotation.y = 0.4;
  // string lights
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc860, emissiveIntensity: 0 });
  for (let i = 0; i <= 14; i++) {
    const k = i / 14, x = -2.3 + k * 4.6;
    const y = 2.15 - Math.sin(k * Math.PI) * 0.28 - Math.sin(k * Math.PI * 2) ** 2 * 0.08;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), bulbMat);
    b.position.set(x, y, -1.5 + Math.sin(k * Math.PI) * 0.1);
    g.add(b);
  }
  for (const x of [-2.3, 2.3]) box(g, 0.04, 1.3, 0.04, 0xf8f4ee, x, 1.52, -1.6, { r: 0.01 });
  return { g, stool, bulbMat, roomGlow };
}
export { C, glow };
