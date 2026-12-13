// Diorama set pieces: studio backdrop, cutaway rooms, common props.
import * as THREE from 'three';
import { box, cyl, ball, group, mat, C, rng } from './kit.js';
import { T, strokes, dotFade, shade, flat, wood, wall, texMat, skyDome } from './tex.js';
const hexs = (n) => (typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : n);

// A seamless coloured studio the set sits in: a painted dome with a dot screen rising up it.
export function studio(scene, top, bottom, o = {}) {
  const R = rng(o.seed ?? 4);
  const tex = T(1024, 512, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H * 0.56);
    gr.addColorStop(0, hexs(top));
    gr.addColorStop(1, hexs(bottom));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    strokes(g, W, H * 0.56, hexs(top), R, { n: 160, amp: 0.1, len: 160, th: 30, angle: -0.5, spread: 0.3, hue: 0.03 });
    g.globalAlpha = 0.35;
    dotFade(g, 0, 0, W, H * 0.5, shade(hexs(top), -0.12, 0.04), { cell: 13, dir: 'down', max: 0.85 });
    g.globalAlpha = 1;
  });
  skyDome(scene, tex, 900);
  scene.fog = new THREE.Fog(bottom, o.near ?? 14, o.far ?? 40);
  const ft = flat(hexs(o.floor ?? bottom), { seed: 9, n: 200, amp: 0.1, len: 120, th: 26, spread: 3, repeat: [10, 10] });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), texMat(ft, { rough: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = o.y ?? -0.2;
  floor.receiveShadow = true;
  scene.add(floor);
  return { floor };
}
// Cutaway room: floor slab (top at y=0), back wall at −d/2, optional left/right walls. Walls and
// floor are painted textures: pass motif/stripe for wallpaper, planks for boards, floorTex to override.
export function room(parent, o) {
  const { w, d, h } = o;
  const g = group(parent);
  box(g, w + 0.3, 0.2, d + 0.3, o.base ?? 0xe9e2ec, 0, -0.1, 0, { r: 0.04 });
  const fl = o.floorTex ?? (o.planks ? wood(hexs(o.floor ?? C.wood), { planks: Math.round(w / o.planks) }) : flat(hexs(o.floor ?? C.wood), { n: 220, amp: 0.08 }));
  box(g, w, 0.04, d, texMat(fl), 0, 0.01, 0, { r: 0, cast: false });
  const wm = texMat(wall(hexs(o.wall ?? 0xf3e6d8), { motif: o.motif, stripe: o.stripe, seed: 12 }));
  const wm2 = texMat(wall(hexs(o.wall2 ?? o.wall ?? 0xf3e6d8), { motif: o.motif, stripe: o.stripe, seed: 13 }));
  const bw = box(g, w + 0.3, h, 0.15, wm, 0, h / 2, -d / 2 - 0.075, { r: 0, cast: o.wallCast ?? false });
  box(g, w, 0.14, 0.04, o.trim ?? 0xffffff, 0, 0.09, -d / 2 + 0.02, { r: 0.01, cast: false });
  box(g, w, 0.07, 0.05, o.trim ?? 0xffffff, 0, h - 0.06, -d / 2 + 0.025, { r: 0.01, cast: false });
  if (o.left !== false) {
    box(g, 0.15, h, d + 0.15, wm2, -w / 2 - 0.075, h / 2, -0.075, { r: 0, cast: o.wallCast ?? false });
    box(g, 0.04, 0.14, d, o.trim ?? 0xffffff, -w / 2 + 0.02, 0.09, 0, { r: 0.01, cast: false });
  }
  if (o.right) {
    box(g, 0.15, h, d + 0.15, wm2, w / 2 + 0.075, h / 2, -0.075, { r: 0, cast: o.wallCast ?? false });
  }
  return g;
}
export function plant(parent, x, y, z, s = 1, potCol = 0xd98a6a) {
  const g = group(parent, x, y, z);
  cyl(g, 0.15 * s, 0.11 * s, 0.24 * s, potCol, 0, 0.12 * s, 0, { seg: 14 });
  cyl(g, 0.13 * s, 0.13 * s, 0.02 * s, 0x5a4034, 0, 0.24 * s, 0, { seg: 14, cast: false });
  const leaves = [];
  [[0, 0.5, 0, 0.2], [0.13, 0.42, 0.04, 0.14], [-0.12, 0.45, -0.03, 0.15], [0.03, 0.66, 0.02, 0.13]].forEach(([lx, ly, lz, r], i) => {
    leaves.push(ball(g, r * s, i % 2 ? 0x86c96a : 0x5aa86a, lx * s, ly * s, lz * s));
  });
  return g;
}
// A window with a glowing "outside" and curtains. Faces +Z.
export function windowFrame(parent, x, y, z, w, h, glowCol = 0xbfe4ff, ei = 1.6, curtain = 0xf5a9b8) {
  const g = group(parent, x, y, z);
  const pane = box(g, w, h, 0.03, mat(glowCol, { emissive: glowCol, ei }), 0, 0, 0, { r: 0, cast: false });
  box(g, w + 0.14, 0.07, 0.08, 0xffffff, 0, h / 2 + 0.03, 0.02, { r: 0.01, cast: false });
  box(g, w + 0.14, 0.07, 0.08, 0xffffff, 0, -h / 2 - 0.03, 0.02, { r: 0.01, cast: false });
  box(g, w + 0.24, 0.05, 0.16, 0xffffff, 0, -h / 2 - 0.06, 0.06, { r: 0.01 });
  for (const s of [-1, 1]) box(g, 0.07, h + 0.14, 0.08, 0xffffff, s * (w / 2 + 0.03), 0, 0.02, { r: 0.01, cast: false });
  box(g, 0.04, h, 0.05, 0xffffff, 0, 0, 0.02, { r: 0, cast: false });
  box(g, w, 0.04, 0.05, 0xffffff, 0, 0, 0.02, { r: 0, cast: false });
  if (curtain) for (const s of [-1, 1]) box(g, w * 0.26, h + 0.3, 0.06, curtain, s * (w / 2 + 0.06), 0.03, 0.08, { r: 0.03 });
  return { g, pane };
}
// Wisps of steam: little white puffs rising and fading (analytic in t).
export function steam(parent, n = 5) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, roughness: 1, depthWrite: false });
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), m);
    parent.add(p);
    puffs.push(p);
  }
  return {
    update(t, on = 1) {
      puffs.forEach((p, i) => {
        const u = (t * 0.7 + i / n) % 1;
        p.position.set(Math.sin(u * 7 + i * 2) * 0.03, u * 0.28, Math.cos(u * 5 + i) * 0.02);
        p.scale.setScalar((0.5 + u * 1.3) * Math.sin(u * Math.PI) * on + 0.001);
      });
    },
  };
}
