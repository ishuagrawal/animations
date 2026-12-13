// What every card shares: the flip (impact frames, flash, shake), the lettering beats, the swipe
// between cards, and a few screen-space helpers.
import * as THREE from 'three';
import { L, COPY, PAL, CARDS, SPB } from './timeline.js';
import { seg, kick, clamp, mixHex, hexStr, easeIn, lerp } from './kit.js';

const scratch = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 120);
const _v = new THREE.Vector3();
// world point → 1920×1080 overlay coordinates for a camera spec {p, t, fov, roll}
export function project(c, x, y, z) {
  scratch.position.set(c.p[0], c.p[1], c.p[2]);
  scratch.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0);
  scratch.lookAt(c.t[0], c.t[1], c.t[2]);
  scratch.fov = c.fov ?? 28;
  scratch.updateProjectionMatrix();
  scratch.updateMatrixWorld();
  _v.set(x, y, z).project(scratch);
  return [(_v.x * 0.5 + 0.5) * 1920, (1 - (_v.y * 0.5 + 0.5)) * 1080];
}

// a four-point glint ("ting") at overlay coords
export function sparkle(ov, x, y, k, size = 90, color = '#ffffff') {
  if (k <= 0 || k >= 1) return;
  ov.used = true;
  const g = ov.g, s = size * Math.sin(k * Math.PI) ** 0.7, rot = k * 1.2;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 24;
  for (let i = 0; i < 2; i++) {
    g.rotate(i * Math.PI / 4);
    const a = i ? 0.45 : 1;
    g.beginPath();
    g.moveTo(0, -s * a);
    g.quadraticCurveTo(0, 0, s * a, 0);
    g.quadraticCurveTo(0, 0, 0, s * a);
    g.quadraticCurveTo(0, 0, -s * a, 0);
    g.quadraticCurveTo(0, 0, 0, -s * a);
    g.fill();
  }
  g.restore();
}

// Post effects common to every flip. Returns { fx, trauma, since, wild }.
export function flipFx(lb, name, o = {}) {
  const pal = PAL[name], since = lb - L.flip;
  const fr = Math.floor(since * 12 + 1e-3);
  const fx = {};
  if (since >= 0 && fr < 3) {
    const dark = o.dark ?? mixHex(pal.wild, 0x000000, 0.45), acc = pal.accent;
    fx.impact = [
      { a: acc, a2: mixHex(acc, 0xffffff, 0.45), b: dark, b2: mixHex(dark, acc, 0.3), c: 0xffffff },
      { a: 0xffffff, a2: mixHex(acc, 0xffffff, 0.6), b: acc, b2: mixHex(acc, 0xffffff, 0.35), c: dark },
      { a: dark, a2: mixHex(dark, acc, 0.35), b: mixHex(dark, acc, 0.2), b2: mixHex(dark, acc, 0.5), c: acc },
    ][fr];
    fx.impact.seed = fr + CARDS.indexOf(name) * 3;
    fx.impact.ctr = o.ctr ?? [0.5, 0.52];
  }
  // suck in before the hit, then a white pop that decays over a beat
  fx.zoom = since < 0 ? easeIn(seg(lb, L.flip - 0.35, L.flip)) * 0.9 : fr >= 3 ? kick(since, 0.25, 7) * 0.5 : 0;
  fx.flash = fr >= 3 ? kick(since, 0.25, 9) * 0.55 : 0;
  fx.flashCol = mixHex(pal.accent, 0xffffff, 0.6);
  return { fx, since, wild: since >= 0, trauma: since >= 0 ? kick(since, 0, 2.4) : 0, fr };
}

// Standard lettering for a card: lower-third while calm, the slam on the flip, the swipe out
// to the next card's colour (and in from the previous). In the finale's roll call (env.flash)
// only the role name shows.
export function lettering(ov, lb, name, env, o = {}) {
  const pal = PAL[name], copy = COPY[name], i = CARDS.indexOf(name);
  if (env.flash) {
    ov.slam(copy.role, env.fr + 0.3, 0, hexStr(pal.accent === 0xff3d7f ? 0xffffff : 0xffffff), pal.block, 0.4, { size: 250, y: 1000 });
    return;
  }
  ov.plate(copy, lb / 0.9, seg(lb, L.glint, L.glint + 0.4), pal.calmInk, pal.calmSub);
  const since = lb - L.flip - 0.25;
  const out = seg(lb, L.out - 0.1, L.out + 0.25);
  ov.slam(o.wild ?? copy.wild, since, out, pal.wildInk, pal.block, kick(since, 0, 3) + (o.shake ?? 0), { size: o.size ?? 160 });
  ov.tag(`${copy.n} / 06 · ${copy.role}`, since * 2, out, pal.wildInk, { y: 1000 - (o.size ?? 160) - 36 });
  // swipe to the next card
  const next = CARDS[i + 1];
  const nc = next ? PAL[next].calm : 0x0a0810;
  ov.wipe(seg(lb, L.out, L.end), hexStr(nc), hexStr(mixHex(nc, pal.accent, 0.5)));
}
// the previous card's swipe finishing over the first third of a beat
export function wipeIn(ov, lb, name) {
  if (lb >= 0.34) return;
  ov.used = true;
  const g = ov.g, k = seg(lb, 0, 0.34), e = 1 - Math.pow(1 - k, 3);
  const x = lerp(-500, 1920 + 700, e);
  g.fillStyle = hexStr(mixHex(PAL[name].calm, 0xffffff, 0.35));
  g.beginPath();
  g.moveTo(x + 260, 0);
  g.lineTo(2600, 0);
  g.lineTo(2600, 1080);
  g.lineTo(x - 260, 1080);
  g.fill();
}
export { SPB };
