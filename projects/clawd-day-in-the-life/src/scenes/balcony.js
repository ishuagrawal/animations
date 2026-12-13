// 7:15 PM — the balcony. Sunset over the bay, a sigh, and tomorrow.
import * as THREE from 'three';
import { box, ball, group, sky, lights, moveCam, kf, seg, easeOut, easeIO, back, bump, glow, mat, lerp, panel, rr, rng, spring, clamp, FONT } from '../kit.js';
import { buildCity, buildBalcony, FLOOR_Y } from '../city.js';
import { makeClaude, blinkAt, briefcase } from '../claude.js';
import { skyTex, skyDome } from '../tex.js';

const FY = FLOOR_Y, BX = 1.1;
const DAY = [0xffbf78, 0xff9468, 0xd87aa2, 0x5a58a8];
const DUSK = [0xe8846e, 0x8a5290, 0x3c3878, 0x171a3e];

// little flat icons for the "tomorrow" thought bubble
function icon(g, kind, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineWidth = 7;
  g.lineCap = g.lineJoin = 'round';
  if (kind === 'clock') {
    g.fillStyle = '#e5564e'; rr(g, -34, -24, 68, 52, 14); g.fill();
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(-20, -30, 12, 0, 7); g.arc(20, -30, 12, 0, 7); g.fill();
    g.fillStyle = '#1d2a22'; rr(g, -24, -14, 48, 30, 6); g.fill();
  } else if (kind === 'train') {
    g.fillStyle = '#d9dee5'; rr(g, -40, -30, 80, 56, 14); g.fill();
    g.fillStyle = '#d2413a'; g.fillRect(-40, 6, 80, 14);
    g.fillStyle = '#2b3a52'; rr(g, -30, -22, 26, 22, 5); g.fill(); rr(g, 4, -22, 26, 22, 5); g.fill();
    g.fillStyle = '#3a3f4a'; g.beginPath(); g.arc(-22, 32, 8, 0, 7); g.arc(22, 32, 8, 0, 7); g.fill();
  } else if (kind === 'chat') {
    g.fillStyle = '#e9e2d6'; rr(g, -38, -30, 56, 34, 14); g.fill();
    g.fillStyle = '#e07a48'; rr(g, -14, 0, 56, 34, 14); g.fill();
  } else if (kind === 'flask') {
    g.fillStyle = '#5fe8d8'; g.beginPath(); g.moveTo(-10, -34); g.lineTo(10, -34); g.lineTo(10, -8); g.lineTo(32, 30); g.lineTo(-32, 30); g.lineTo(-10, -8); g.closePath(); g.fill();
    g.fillStyle = '#ff6ab0'; g.beginPath(); g.moveTo(-20, 10); g.lineTo(20, 10); g.lineTo(32, 30); g.lineTo(-32, 30); g.closePath(); g.fill();
  } else if (kind === 'button') {
    g.fillStyle = '#ffd23f'; rr(g, -34, 4, 68, 30, 6); g.fill();
    g.fillStyle = '#e5564e'; g.beginPath(); g.ellipse(0, 0, 28, 20, 0, 0, 7); g.fill();
  } else if (kind === 'moon') {
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(14, -10, 26, 0, 7); g.fill();
  }
  g.restore();
}
const ICONS = ['clock', 'train', 'chat', 'flask', 'button', 'moon'];

export function make() {
  const scene = new THREE.Scene();
  skyDome(scene, skyTex({
    seed: 8, sunAz: 0.782, sunEl: 0.012, clouds: 40, glowR: 620,
    stops: [[0, '#3a3fa0'], [0.2, '#8a56c0'], [0.34, '#ea6f9c'], [0.44, '#ff9858'], [0.5, '#ffd884']],
    wash: ['#ff8a70', '#ffb060', '#d060a8', '#ff70a0'], cloud: ['#ffd9a0', '#d8587a', '#7a3a92'], ground: '#f09a70',
  }));
  const duskDome = skyDome(scene, skyTex({
    seed: 9, sunAz: 0.782, sunEl: -0.01, clouds: 26, glowR: 380, glow: '#ff9a70', glow2: 'rgba(230,90,120,0.4)', stars: true,
    stops: [[0, '#0b0d2c'], [0.24, '#241f64'], [0.4, '#5f3690'], [0.47, '#c0587e'], [0.5, '#f08a60']],
    wash: ['#3a2a80', '#6a3a90', '#903a80'], cloud: ['#b0608a', '#3a2a6a', '#1a1440'], ground: '#5a3a70', dot: '#05061a',
  }), 930);
  duskDome.renderOrder = -9;
  scene.fog = new THREE.Fog(0xffa878, 80, 620);
  const L = lights(scene, { sun: 0xffb27a, sunI: 2.6, dir: [-9, 6, -40], sky: 0xc0b8f4, ground: 0xe0b0a0, hemi: 1.5, area: 13 });
  L.sun.shadow.camera.far = 140;
  const city = buildCity(scene);
  const bal = buildBalcony(city.g);
  const sun = ball(scene, 22, glow(0xffe8b0, 3.2), -96, 30, -470, { cast: false });
  sun.material.fog = false;
  // glitter path on the water
  const glit = box(scene, 30, 0.05, 260, new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0.5, fog: false }), -70, -10.1, -330, { r: 0, cast: false, recv: false });
  glit.rotation.y = 0.18;
  // stars
  const R = rng(9);
  const sp = new Float32Array(500 * 3);
  for (let i = 0; i < 500; i++) {
    const a = R() * Math.PI * 2, e = 0.12 + R() * 1.35;
    sp.set([Math.cos(a) * Math.cos(e) * 800, Math.sin(e) * 800, Math.sin(a) * Math.cos(e) * 800], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starM = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  scene.add(new THREE.Points(sg, starM));
  // birds
  const birds = [0, 1, 2, 3, 4].map((i) => {
    const g = group(scene);
    const wings = [-1, 1].map((s) => {
      const w = group(g);
      box(w, 0.9, 0.06, 0.3, 0x3a2a4a, 0.45 * s, 0, 0, { r: 0.02, cast: false });
      return w;
    });
    return { g, wings, off: i };
  });
  // warm fill for the string lights
  const bulbL = new THREE.PointLight(0xffc878, 0, 7);
  bulbL.position.set(BX, FY + 1.9, -4.2);
  scene.add(bulbL);

  const cl = makeClaude();
  cl.root.rotation.order = 'YXZ';
  scene.add(cl.root);
  const bc = briefcase(scene);
  bc.position.set(0.15, FY + 0.14, -3.3);
  bc.rotation.set(0, 0.5, 0);

  // thought bubble
  const tb = group(scene, BX - 0.62, FY + 1.8, -4.8);
  const drawTB = (n, loop) => (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    rr(g, 0, 0, w, h, h * 0.36);
    g.fill();
    for (let i = 0; i < n; i++) icon(g, ICONS[i], 76 + i * 108, h * 0.42, 0.9);
    g.fillStyle = '#c9c0d0';
    for (let i = 0; i < Math.min(n, 5); i++) if (i < n - 1) { g.beginPath(); g.arc(130 + i * 108, h * 0.42, 5, 0, 7); g.fill(); }
    if (loop) {
      g.fillStyle = '#8a7f92';
      g.font = `600 34px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('…and again tomorrow', w / 2, h * 0.88);
    }
  };
  const tbP = panel(tb, 1.5, 0.42, 700, drawTB(0, false), 0, 0, 0, { alpha: true, glow: 0.12 });
  tbP.rotation.y = Math.PI;
  const dots = [ball(scene, 0.035, 0xffffff, BX - 0.42, FY + 1.36, -4.3, { cast: false }), ball(scene, 0.055, 0xffffff, BX - 0.52, FY + 1.52, -4.3, { cast: false })];
  dots.forEach((d) => (d.material = mat(0xffffff, { emissive: 0xffffff, ei: 0.1 })));
  let tbKey = '';

  const DOOR = [0.6, FY + 0.03, -3.25], STEP = [BX, FY + 0.27, -3.86], TOP = [BX, FY + 0.56, -4.2];
  return {
    scene,
    update(t, cam, ov, dur) {
      city.update(t + 40);
      // dusk settles in
      const k = easeIO(seg(t, 5.5, 15.5));
      duskDome.material.opacity = k;
      scene.fog.color.set(0xffa878).lerp(new THREE.Color(0x4a3a78), k);
      L.sun.intensity = lerp(2.6, 0.6, k);
      L.sun.color.set(0xffb27a).lerp(new THREE.Color(0xd070a0), k);
      L.hemi.intensity = lerp(1.5, 0.9, k);
      L.hemi.color.set(0xc0b8f4).lerp(new THREE.Color(0x7078c8), k);
      sun.position.y = lerp(26, -8, seg(t, 0, 15));
      glit.material.opacity = 0.5 * (1 - k);
      city.setNight(seg(t, 6.5, 13.5));
      starM.opacity = seg(t, 10.5, 15.5) * 0.9;
      L.sun.position.set(BX - 9, FY + 7, -44);
      L.sun.target.position.set(BX, FY, -4);
      const lightsOn = t > 10.6;
      const flick = lightsOn ? (t < 10.75 ? 0.4 : t < 10.85 ? 0.1 : 1) : 0;
      bal.bulbMat.emissiveIntensity = flick * 1.7;
      bal.bulbMat.visible = t < 3.0 || t >= 7.2;
      bulbL.intensity = flick * 2.2;
      bal.roomGlow.emissiveIntensity = lerp(0.35, 0.8, k);
      birds.forEach((b, i) => {
        const u = t * 5 + i * 3.2;
        b.g.position.set(60 - u * 4 - i * 2.5, FY + 9 + Math.sin(i * 1.7) * 2.5 + Math.sin(t + i) * 0.4, -70 - i * 6 + (i % 2) * 9);
        b.wings.forEach((w, j) => (w.rotation.z = Math.sin(t * 7 + i) * 0.6 * (j ? 1 : -1)));
      });

      // ---- Claude ----
      const p = { blink: blinkAt(t, 3.1, 1.2) };
      let pos, ry = Math.PI;
      if (t < 1.5) {
        const w = seg(t, 0.2, 1.5);
        pos = [lerp(DOOR[0], BX, w), FY + 0.03, lerp(DOOR[2], -3.5, w)];
        ry = Math.PI - 0.4 * (1 - w);
        p.step = t * 9; p.stepAmt = w > 0 && w < 1 ? 0.8 : 0;
        p.lid = 0.55; p.brow = 0.15; p.lean = 0.08;
      } else if (t < 2.6) {
        const a = seg(t, 1.6, 2.0), b = seg(t, 2.15, 2.55);
        const from = b > 0 ? STEP : [BX, FY + 0.03, -3.5], to = b > 0 ? TOP : STEP, q = b > 0 ? b : a;
        pos = [lerp(from[0], to[0], q), lerp(from[1], to[1], q) + Math.sin(q * Math.PI) * 0.22, lerp(from[2], to[2], q)];
        p.lid = 0.5; p.sy = 1 + Math.sin(q * Math.PI) * 0.08;
      } else {
        pos = [...TOP];
        const settle = spring(seg(t, 2.6, 3.1), 1.4, 5);
        const sigh = bump(t, 7.9, 9.2);
        p.fwdL = p.fwdR = lerp(0, 0.5, seg(t, 2.6, 3.0));
        p.lean = lerp(0, 0.1, seg(t, 2.6, 3.0)) + sigh * 0.05;
        p.sy = lerp(0.85, 1, settle) + bump(t, 7.9, 8.5) * 0.1 - bump(t, 8.5, 9.4) * 0.07;
        p.lid = kf(t, [[2.6, 0.5], [7.2, 0.45], [9.4, 0.5], [11.2, 0.5], [11.8, 0.15], [15, 0.25]]);
        p.brow = kf(t, [[2.6, 0.15], [11.2, 0.18], [11.8, 0], [15, 0]]);
        p.look = [kf(t, [[7.2, 0], [9.3, 0], [9.7, 0.85], [11.3, 0.85], [11.8, 0]]), kf(t, [[9.3, 0], [9.7, -0.9], [11.3, -0.9], [11.8, 0]])];
        // the small content squint at the end
        const glad = seg(t, 11.9, 12.4);
        p.blink = Math.max(p.blink, glad * 0.55 * (t < 13.2 ? 1 : 0), 0);
        pos[1] += bump(t, 11.9, 12.3) * 0.05;
        p.tilt = Math.sin(t * 0.9) * 0.02;
      }
      cl.root.position.set(pos[0], pos[1], pos[2]);
      cl.root.rotation.set(0, ry, 0);
      cl.pose(p);

      // ---- thought bubble: tomorrow, one icon at a time ----
      const n = t < 9.6 ? 0 : Math.min(6, 1 + Math.floor((t - 9.6) / 0.3));
      const loop = t > 11.35;
      const tk = n + '|' + loop;
      if (tk !== tbKey) { tbP.userData.tex.userData.redraw(drawTB(n, loop)); tbKey = tk; }
      const show = back(seg(t, 9.3, 9.65)) * (1 - seg(t, 12.6, 12.9));
      tb.scale.setScalar(show + 0.001);
      tb.visible = show > 0.01;
      dots.forEach((d, i) => { d.visible = t > 9.15 + i * 0.1 && t < 12.7; });

      // ---- camera ----
      let fx;
      if (t < 3.0) {
        moveCam(cam, { p: [BX + 3.4, FY + 1.5, -10.4], t: [BX - 0.3, FY + 0.95, -3.8], fov: 26 }, { p: [BX + 2.7, FY + 1.35, -9.8], t: [BX - 0.2, FY + 0.95, -3.8], fov: 26 }, easeIO(seg(t, 0, 3)));
        fx = { focus: 0.5, band: 0.3, blur: 0.9 };
        ov.chip('7:15 PM', 'Home', t - 0.5, 2.0);
      } else if (t < 7.2) {
        moveCam(cam, { p: [BX - 0.3, FY + 1.5, -3.08], t: [BX - 7, FY - 2.4, -40], fov: 44 }, { p: [BX - 0.24, FY + 1.44, -3.12], t: [BX - 7, FY - 1.6, -40], fov: 41 }, easeIO(seg(t, 3.0, 7.2)));
        fx = { focus: 0.52, band: 0.3, blur: 0.9 };
      } else if (t < 12.6) {
        const z = easeIO(seg(t, 9.0, 9.8)) - easeIO(seg(t, 11.9, 12.6)) * 0.4;
        moveCam(cam, { p: [BX + 0.5, FY + 1.02, -6.9], t: [BX + 0.05, FY + 1.02, -4.2], fov: 22 }, { p: [BX + 0.25, FY + 1.1, -7.8], t: [BX - 0.36, FY + 1.36, -4.2], fov: 26 }, z);
        fx = { focus: 0.5, band: 0.36, blur: 0.8 };
      } else {
        const z = easeIO(seg(t, 12.6, 16.8));
        moveCam(cam, { p: [BX + 2.2, FY + 1.6, -10], t: [BX - 0.2, FY + 1.0, -3.8], fov: 28 }, { p: [BX + 9, FY + 5.5, -27], t: [BX - 1.0, FY + 1.6, -3], fov: 30 }, z);
        fx = { focus: 0.5, band: 0.3, blur: 1.0 };
        const tq = Math.floor(t * 12) / 12;
        ov.box('Tomorrow, he does it all again.', 960, 150, t - 13.9, { rot: -0.015 });
        if (t > 14.4) ov.word('A DAY IN THE LIFE OF CLAUDE', 960, 300, 130, { rot: -0.02, scale: back(seg(tq, 14.4, 14.7)), color: '#ffd24a', color2: '#f0703a', seed: 9, bounce: 0.06, wobble: 0.06 });
        ov.box('a fan-made parody  ·  not affiliated with Anthropic', 960, 1010, t - 15.0, { size: 30, bg: '#ffffff', raw: true, rot: 0 });
      }
      ov.sfx('sigh…', 1380, 330, t - 7.95, { size: 120, hold: 1.2, burst: false, rot: 0.08, color: '#ffffff', color2: '#ffc9a0', bounce: 0.3 });
      ov.sfx('click', 420, 260, t - 10.6, { size: 90, hold: 0.5, burst: false, rot: -0.1, color: '#fff3c0', color2: '#ffc860' });
      fx.look = { shadow: 0x8a5cf0, shadowGain: lerp(1.9, 1.5, k), gain: lerp(1.3, 2.4, k), rim: 0xffa050, rimI: t >= 3 && t < 7.2 ? 2.2 : lerp(1.5, 0.5, k), rimT: t >= 3 && t < 7.2 ? 0.5 : 0.8 };
      const fade = easeIO(seg(t, dur - 0.7, dur - 0.05));
      return { ...fx, bloom: 0.42, sat: 1.06, fade: Math.max(fade, 1 - seg(t, 0, 0.3)), fadeCol: t < 1 ? 0x2a1c30 : 0x0c0a16 };
    },
  };
}
