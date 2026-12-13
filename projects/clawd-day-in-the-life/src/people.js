// Blocky toy humans. Origin on the floor, facing +Z, ~1.75 tall.
import * as THREE from 'three';
import { box, group, rng, sign, rimify } from './kit.js';

export function makePerson(o = {}) {
  const skin = o.skin ?? 0xf0c4a0, top = o.top ?? 0x6f8fd8, pants = o.pants ?? 0x3a3f58, hair = o.hair ?? 0x2e2520;
  const root = new THREE.Group();
  const legs = [-1, 1].map((s) => {
    const p = group(root, 0.12 * s, 0.78, 0);
    box(p, 0.2, 0.78, 0.22, pants, 0, -0.39, 0, { r: 0.04 });
    box(p, 0.21, 0.1, 0.3, o.shoes ?? 0x2a2233, 0, -0.74, 0.04, { r: 0.03 });
    return p;
  });
  const torso = group(root, 0, 0.78, 0);
  box(torso, 0.5, 0.62, 0.28, top, 0, 0.31, 0, { r: 0.06 });
  if (o.coat) {
    // lab coat: long white shell open at the front over the shirt
    for (const s of [-1, 1]) box(torso, 0.2, 0.95, 0.31, o.coat, 0.165 * s, 0.14, 0.005, { r: 0.05 });
    box(torso, 0.52, 0.95, 0.12, o.coat, 0, 0.14, -0.1, { r: 0.05 });
    for (const s of [-1, 1]) {
      const lapel = box(torso, 0.09, 0.26, 0.03, 0xf2f2f2, 0.09 * s, 0.45, 0.165, { r: 0.01, cast: false });
      lapel.rotation.z = -0.25 * s;
    }
    box(torso, 0.1, 0.1, 0.02, 0xe9eef5, 0.17, 0.0, 0.165, { r: 0.01, cast: false }); // pocket
  }
  const arms = [-1, 1].map((s) => {
    const p = group(torso, 0.32 * s, 0.56, 0);
    box(p, 0.14, 0.56, 0.16, o.coat ?? top, 0, -0.24, 0, { r: 0.04 });
    box(p, 0.13, 0.12, 0.15, skin, 0, -0.56, 0, { r: 0.04 });
    const hand = group(p, 0, -0.62, 0);
    return { p, hand };
  });
  const head = group(torso, 0, 0.66, 0);
  box(head, 0.4, 0.4, 0.38, skin, 0, 0.2, 0, { r: 0.08 });
  for (const s of [-1, 1]) box(head, 0.05, 0.075, 0.02, 0x1d1a22, 0.09 * s, 0.2, 0.19, { r: 0.008, cast: false });
  const R = rng(o.seed ?? 3);
  if (o.style === 'curly') {
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2, rad = 0.05 + R() * 0.17;
      const y = 0.37 + R() * 0.1 - rad * 0.12;
      box(head, 0.13, 0.12, 0.13, hair, Math.cos(a) * rad, y, Math.sin(a) * rad * 0.95 - 0.02, { r: 0.05 });
    }
    for (let i = 0; i < 10; i++) box(head, 0.11, 0.11, 0.11, hair, (R() - 0.5) * 0.4, 0.22 + R() * 0.15, -0.2, { r: 0.045 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(head, 0.09, 0.1, 0.11, hair, 0.205 * s, 0.3 + i * 0.03, -0.1 + i * 0.09, { r: 0.04 });
  } else if (o.style === 'bun') {
    box(head, 0.43, 0.14, 0.41, hair, 0, 0.36, -0.01, { r: 0.06 });
    box(head, 0.43, 0.3, 0.1, hair, 0, 0.22, -0.17, { r: 0.04 });
    box(head, 0.18, 0.18, 0.18, hair, 0, 0.5, -0.08, { r: 0.07 });
  } else if (o.style === 'cap') {
    box(head, 0.43, 0.13, 0.41, o.capCol ?? 0xd2413a, 0, 0.37, 0, { r: 0.05 });
    box(head, 0.36, 0.04, 0.2, o.capCol ?? 0xd2413a, 0, 0.32, 0.27, { r: 0.015 });
  } else if (o.style === 'long') {
    box(head, 0.44, 0.14, 0.42, hair, 0, 0.36, -0.01, { r: 0.06 });
    box(head, 0.46, 0.5, 0.12, hair, 0, 0.1, -0.17, { r: 0.05 });
    for (const s of [-1, 1]) box(head, 0.06, 0.42, 0.3, hair, 0.215 * s, 0.14, -0.04, { r: 0.025 });
  } else {
    box(head, 0.43, 0.13, 0.41, hair, 0, 0.37, -0.01, { r: 0.05 });
    box(head, 0.43, 0.2, 0.1, hair, 0, 0.26, -0.17, { r: 0.04 });
  }
  if (o.glasses) {
    for (const s of [-1, 1]) {
      box(head, 0.13, 0.02, 0.02, 0x1d1a22, 0.09 * s, 0.255, 0.2, { r: 0, cast: false });
      box(head, 0.13, 0.02, 0.02, 0x1d1a22, 0.09 * s, 0.145, 0.2, { r: 0, cast: false });
      box(head, 0.02, 0.13, 0.02, 0x1d1a22, 0.09 * s - 0.065, 0.2, 0.2, { r: 0, cast: false });
      box(head, 0.02, 0.13, 0.02, 0x1d1a22, 0.09 * s + 0.065, 0.2, 0.2, { r: 0, cast: false });
      box(head, 0.02, 0.02, 0.2, 0x1d1a22, 0.205 * s, 0.22, 0.1, { r: 0, cast: false });
    }
    box(head, 0.05, 0.02, 0.02, 0x1d1a22, 0, 0.215, 0.2, { r: 0, cast: false });
  }
  if (o.smile !== false) box(head, 0.1, 0.02, 0.02, 0x9a5a48, 0, 0.09, 0.19, { r: 0, cast: false });
  if (o.tag) sign(torso, o.tag, 0.07, { bg: '#ffffff', color: '#2a2233', radius: 10, weight: 700 }, -0.14, 0.36, 0.172);

  const api = {
    root, torso, head, arms, legs,
    handL: arms[0].hand, handR: arms[1].hand,
    // armL/armR: forward swing (rad, + = raise forward) · outL/outR: sideways · step phase/stepAmt
    pose(p = {}) {
      const q = { armL: 0, armR: 0, outL: 0.06, outR: 0.06, step: 0, stepAmt: 0, nod: 0, turn: 0, lean: 0, ...p };
      arms[0].p.rotation.set(-q.armL, 0, -q.outL);
      arms[1].p.rotation.set(-q.armR, 0, q.outR);
      legs[0].rotation.x = Math.sin(q.step) * 0.6 * q.stepAmt;
      legs[1].rotation.x = -Math.sin(q.step) * 0.6 * q.stepAmt;
      if (q.stepAmt) {
        arms[0].p.rotation.x += -Math.sin(q.step) * 0.5 * q.stepAmt;
        arms[1].p.rotation.x += Math.sin(q.step) * 0.5 * q.stepAmt;
      }
      head.rotation.set(q.nod, q.turn, 0);
      torso.rotation.x = q.lean;
      torso.position.y = 0.78 + Math.abs(Math.cos(q.step)) * 0.03 * q.stepAmt;
      return api;
    },
  };
  rimify(root);
  api.pose();
  return api;
}

export const dario = () => makePerson({ style: 'curly', hair: 0x2a211c, skin: 0xedc09c, top: 0x4a6fb5, pants: 0x30364a, coat: 0xffffff, glasses: true, tag: 'DARIO', seed: 11 });

const LOOKS = [
  { style: 'short', hair: 0x2e2520, top: 0xe86a7a, pants: 0x3a3f58, skin: 0xe8b890 },
  { style: 'bun', hair: 0x6a4a30, top: 0x4fb3a6, pants: 0x4a4458, skin: 0xf3d0b4 },
  { style: 'cap', hair: 0x2e2520, top: 0xffd166, pants: 0x4a5a78, skin: 0xb98058, capCol: 0x3f6b78 },
  { style: 'long', hair: 0x1d1a22, top: 0xb69ae0, pants: 0x2f3348, skin: 0xd9a37a },
  { style: 'short', hair: 0xc9c2bc, top: 0x7a8aa0, pants: 0x3a3440, skin: 0xf0c4a0, glasses: true },
  { style: 'long', hair: 0xd98a4a, top: 0xf2f0ea, pants: 0x5a6a8a, skin: 0xf6d6c0 },
  { style: 'cap', hair: 0x2e2520, top: 0x5a7a5a, pants: 0x2f3348, skin: 0x8a5a40, capCol: 0xe07a48 },
];
export const commuter = (i) => makePerson({ ...LOOKS[i % LOOKS.length], seed: i + 20 });
