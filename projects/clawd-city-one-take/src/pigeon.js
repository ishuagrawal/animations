// The pigeon (voxel, same pixel language as Clawd) and the pizza slice they fight over.
import * as THREE from 'three';
import { toon } from './materials.js';

export const PIGEON_DEF = {
  pos: [0, -50, 0],
  rot: [0, 0, 0], // yaw, pitch, roll
  hd: [0, 0, 0], // head forward bob, head tilt (roll), head pitch
  wg: [0, 0], // wing lift, wing spread (0 folded … 1 fully open)
  sh: 0, // shrug
  lt: 0, // leg tuck (flying)
  ey: 'n',
};

let PM = null;
const mats = () =>
  (PM ||= {
    body: toon(0x9aa6bf, { shade: 0x5a5a86, kick: 1.1, keyTint: 0.5, hero: true }),
    breast: toon(0xb9c2d6, { keyTint: 0.5, hero: true, shade: 0x6a6a96 }),
    head: toon(0x7b88a3, { keyTint: 0.5, hero: true, shade: 0x47476e }),
    neck: toon(0x4fbf9c, { keyTint: 0.5, hero: true, shade: 0x2d6f72 }),
    neck2: toon(0xc067b0, { keyTint: 0.5, hero: true, shade: 0x6d3a7a }),
    dark: toon(0x4d5670, { keyTint: 0.5, hero: true, shade: 0x2a2a44 }),
    beak: toon(0x3a3846, { shade: 0x1e1c28 }),
    cere: toon(0xf1ece4),
    eye: toon(0xf08a2a, { hatch: 0 }),
    pupil: toon(0x111014, { hatch: 0 }),
    leg: toon(0xe9867f, { shade: 0x9b4a62 }),
    cheese: toon(0xf6c544, { keyTint: 0.5, hero: true, shade: 0xc07a3a, hatch: 0.5 }),
    pep: toon(0xc8382e, { keyTint: 0.5, hero: true, shade: 0x7a1e3a, hatch: 0.3 }),
    crust: toon(0xc98a4b, { keyTint: 0.5, hero: true, shade: 0x7d4a3e, hatch: 0.5 }),
  });

const box = (w, h, d, m, x, y, z, parent) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};

export function makePigeon() {
  const M = mats();
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const body = new THREE.Group();
  body.position.y = 0.15;
  root.add(body);
  box(0.18, 0.17, 0.3, M.body, 0, 0, 0, body);
  box(0.16, 0.11, 0.07, M.breast, 0, -0.02, 0.15, body);
  const tail = box(0.13, 0.03, 0.17, M.dark, 0, 0.03, -0.2, body);
  tail.rotation.x = -0.35;
  const neck = new THREE.Group();
  neck.position.set(0, 0.07, 0.12);
  body.add(neck);
  box(0.135, 0.06, 0.12, M.neck, 0, 0.02, 0.0, neck);
  box(0.14, 0.03, 0.08, M.neck2, 0, 0.0, -0.01, neck);
  const head = new THREE.Group();
  head.position.set(0, 0.06, 0.02);
  head.rotation.order = 'YXZ';
  neck.add(head);
  box(0.12, 0.11, 0.12, M.head, 0, 0.05, 0.02, head);
  box(0.035, 0.03, 0.065, M.beak, 0, 0.03, 0.105, head);
  box(0.045, 0.02, 0.03, M.cere, 0, 0.052, 0.09, head);
  const eyes = [];
  for (const s of [-1, 1]) {
    box(0.012, 0.038, 0.038, M.eye, s * 0.061, 0.07, 0.04, head);
    eyes.push(box(0.014, 0.02, 0.02, M.pupil, s * 0.062, 0.07, 0.045, head));
  }
  const beakTip = new THREE.Object3D();
  beakTip.position.set(0, 0.03, 0.14);
  head.add(beakTip);
  const wings = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 0.09, 0.075, 0.03);
    box(0.03, 0.15, 0.28, M.body, s * 0.015, -0.065, -0.03, p);
    box(0.034, 0.022, 0.09, M.dark, s * 0.015, -0.07, -0.1, p);
    box(0.034, 0.022, 0.09, M.dark, s * 0.015, -0.11, -0.08, p);
    box(0.032, 0.06, 0.08, M.dark, s * 0.015, -0.11, -0.19, p);
    body.add(p);
    return p;
  });
  const legs = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 0.045, -0.08, 0.02);
    box(0.025, 0.08, 0.025, M.leg, 0, -0.035, 0, p);
    box(0.05, 0.016, 0.07, M.leg, 0, -0.072, 0.015, p);
    body.add(p);
    return p;
  });

  return {
    root,
    head,
    beakTip,
    apply(p) {
      root.position.set(p.pos[0], p.pos[1], p.pos[2]);
      root.rotation.set(p.rot[1], p.rot[0], p.rot[2]);
      neck.position.z = 0.12 + p.hd[0];
      head.rotation.set(p.hd[2] - p.sh * 0.3, 0, p.hd[1] + p.sh * 0.25);
      wings.forEach((w, i) => {
        const s = i ? 1 : -1;
        w.rotation.set(0, 0, s * (p.wg[0] * 1.2 + p.wg[1] * 1.35 + p.sh * 0.9));
        w.scale.y = 1 + p.wg[1] * 0.6;
      });
      legs.forEach((l) => (l.rotation.x = -p.lt * 1.2));
      eyes.forEach((e) => {
        e.scale.y = p.ey === 'blink' ? 0.15 : p.ey === 'wide' ? 1.6 : 1;
        e.scale.z = p.ey === 'wide' ? 1.6 : 1;
      });
    },
  };
}

// ---- pizza: a voxel slice; rows bite away, the slice tears down the middle ---------------
const SLICE = ['kkkkkkk', 'ccpcccc', 'ccccccc', '.pcccp.', '.ccccc.', '..cpc..', '..ccc..', '...c...'];
export function makePizza() {
  const M = mats();
  const root = new THREE.Group();
  const halves = [new THREE.Group(), new THREE.Group()];
  halves.forEach((h) => root.add(h));
  const cell = 0.042;
  const rows = [];
  SLICE.forEach((row, r) => {
    const cells = [];
    [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const m = ch === 'k' ? M.crust : ch === 'p' ? M.pep : M.cheese;
      const th = ch === 'k' ? 0.055 : 0.028;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(cell, th, cell), m);
      mesh.position.set((c - 3) * cell, ch === 'p' ? 0.004 : 0, (r - 3.5) * cell * -1);
      (c <= 3 ? halves[0] : halves[1]).add(mesh);
      cells.push(mesh);
    });
    rows.push(cells);
  });
  // crust sits at local +z, the tip points toward -z
  return {
    root,
    halves,
    bites(n) {
      // n bites remove rows from the tip inward
      const gone = n <= 0 ? 0 : n === 1 ? 2 : 3;
      rows.forEach((cells, r) => cells.forEach((m) => (m.visible = r < SLICE.length - gone)));
    },
  };
}
