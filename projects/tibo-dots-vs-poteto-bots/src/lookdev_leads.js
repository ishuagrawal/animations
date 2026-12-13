// Look-dev for the two leads (and their props) under a flat Ōkami sky. t selects a view (floor(t)):
//   0 both, full body front · 1 both, 3/4 · 2 Lauren face @1.2 m · 3 Tibo face @1.2 m · 4 Lauren face @3 m ·
//   5 Tibo face @3 m · 6 Tibo right hand close-up · 7 Lauren right hand close-up (6.1/6.5/6.9 → curl 0/0.5/1) ·
//   8 Lauren hugging the potato, avatar framing · 9 Tibo grinning, bracelet raised · 10 Tibo holding the reset
//   button, cover open · 11 the advent chest, drawers open, mini buttons inside · 12 point / thumbs-up hands
//   (12.2 Tibo, 12.7 Lauren) · 13–26 expression grid (eye × mouth) · 27–29 the potato in the film's 'arm',
//   'handL' and 'tibo' placements · 36–39 hold pose from front/back (debug) · 40–43 head side / 3-4 close-ups ·
//   44–45 reset button + mini close-up (cover open/closed) · 46–49 spiral / sweat / tongue / angry tests ·
//   30–33 near-orthographic model-sheet views for concept side-by-sides (30 Lauren body · 31 Tibo body · 32 Lauren
//   head · 33 Tibo head; .0 front · .25 3/4 · .5 side · .75 back) ·
//   2.5 / 2.8 Lauren's face with the hair clumps / also the scalp hidden (debug) · 34.x / 35.x turnarounds (Lauren / Tibo;
//   .0 front · .25 3/4 · .5 side · .75 back, matching the concept sheets) ·
//   50–88 pose check: both leads in every poses.js pose (0.37 m blocks under sit / sitStep; x.5 close on Lauren, x.75 on Tibo)
// The potato and steam are placed exactly as film.js places them (hug mode).
// Faces-vs-reference comparisons are made from views 8 (Lauren) and 3 (Tibo), and 4 / 5 at 3 m.
import * as THREE from 'three';
import { Ink, Wash } from './ink.js';
import { loadChar } from './chars.js';
import * as P from './poses.js';
import { sweetPotato, steam, bracelet, resetButton, miniResetButton, adventChest } from './props.js';
import { canvasTex } from './kit.js';

export const EYES = ['happy', 'closed', 'smug', 'squeeze', 'open', 'wide', 'determined', 'shock', 'worried', 'smile', 'sleepy', 'angry'];
export const MOUTHS = ['smile', 'grin', 'flat', 'o', 'grit', 'smirk', 'wobble', 'shout', 'chew', 'cat', 'tongue', 'yawn', 'laugh', 'pout'];
// the pose-check grid (views 50 …): [name, args]
export const POSES = [['stand', []], ['walk', [0.25]], ['run', [0.25]], ['sit', [0.37]], ['crouch', [1]], ['dangle', [0]], ['snapPose', [1, 0]], ['dazed', [0]],
  ['fly', [1]], ['tug', [0.5]], ['sitGround', [{}]], ['hold', [1]], ['cheer', [1]], ['pointLaugh', [-1, 0]], ['whisper', [-1]], ['sniff', [1]], ['leanIn', [1]],
  ['buttonPose', [0, 0, 1]], ['serene', [-1, 1]], ['conduct', [0]], ['fume', [0]], ['kneel', [0]], ['patHead', [-1, 0]], ['dangleOut', [-1, 0]], ['yawn', [1]],
  ['surf', [0]], ['hammock', [{}]], ['overhead', [1]], ['crawl', [0]], ['hugPotato', [{ eye: 'happy', mouth: 'smile' }]], ['sitStep', [0.37]],
  ['strut', [0.25]], ['facepalm', [1]], ['whistle', [1]], ['crossArms', []], ['dustHands', [0]], ['cheeks', [1]], ['beckon', [0]], ['fistPump', [-1, 1]]];

export async function build({ scene }) {
  scene.background = new THREE.Color(0x1c99f5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 64), Ink(0x5e6d3a, { tex: 'leaf', texAmt: 0.25, texScale: 1.5, line: 0.0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.layers.set(2);
  scene.add(ground);
  const L = await loadChar('lauren');
  const T = await loadChar('tibo');
  const T2 = await loadChar('tibo'), T3 = await loadChar('tibo');
  const L2 = await loadChar('lauren'), L3 = await loadChar('lauren');
  const all = [L, T, T2, T3, L2, L3];
  for (const c of all) scene.add(c.root);
  // props exactly as the film builds them
  const potato = sweetPotato(0.27, 0.066);
  const potSteam = steam();
  potato.add(potSteam); potSteam.position.set(-0.05, 0.03, 0.02); potSteam.scale.setScalar(0.85);
  scene.add(potato);
  const brace = bracelet(0.036);
  T.attach('bracelet', brace, 'forearmL');
  brace.position.set(0, 0.112, 0);
  const rb = resetButton();
  scene.add(rb);
  const chest = adventChest();
  scene.add(chest);
  const minis = [];
  for (let i = 0; i < 4; i++) { const m = miniResetButton(); scene.add(m); minis.push(m); }
  const rocks = [-0.42, 0.42].map((x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.37, 0.3), Ink(0x8d896e, { tex: 'stone', texAmt: 0.2 })); m.position.set(x, 0.185, -0.08); m.userData.line = 0.01; scene.add(m); return m; });
  const gift = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.05), Ink(0xc23a2a, { hi: 0.3 }));
  gift.userData.line = 0.004; scene.add(gift);
  // a caption card for the expression grid
  let capKey = '', capTex = null;
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.1), Wash(0xffffff, { transparent: true }));
  cap.layers.set(1);
  scene.add(cap);
  const caption = (text) => {
    if (text === capKey) return;
    capKey = text;
    capTex?.dispose();
    capTex = canvasTex(1200, 100, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = '600 52px Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2); });
    cap.material.map = capTex; cap.material.needsUpdate = true;
  };
  window.__chars = { L, T };

  function placePotatoHug(C) {
    C.root.updateMatrixWorld(true);
    const a = C.boneWorld('handL', new THREE.Vector3()), b = C.boneWorld('handR', new THREE.Vector3());
    const p = a.add(b).multiplyScalar(0.5);
    const fwd = new THREE.Vector3(Math.sin(C.root.rotation.y), 0, Math.cos(C.root.rotation.y));
    p.addScaledVector(fwd, 0.035); p.y += 0.02;
    potato.position.copy(p);
    potato.rotation.set(0, C.root.rotation.y + Math.PI / 2, 0.55);
  }
  const hide = (...cs) => { for (const c of all) c.root.visible = !cs.includes(c) ? c.root.visible : false; };
  const showOnly = (...cs) => { for (const c of all) c.root.visible = cs.includes(c); };
  const LH = 0.78, TH = 0.93;    // head centres (v5: Tibo's bigger head sits 1.7 cm lower)

  return {
    DUR: 120, FPS: 30,
    frame(t) {
      const v = Math.floor(t);
      const fr = t - v;
      let cam = { p: [0, 0.75, 4.2], t: [0, 0.55, 0], fov: 30 };
      const sun = { dir: [0.45, 0.85, 0.8], target: [0, 0.5, 0], half: 3, dist: 20 };
      potato.visible = false; rb.visible = false; chest.visible = false; brace.visible = false; cap.visible = false;
      minis.forEach((m) => (m.visible = false)); gift.visible = false; rocks.forEach((r) => (r.visible = false));
      showOnly(L, T);
      const lp = P.hugPotato({ eye: 'happy', mouth: 'smile', blush: 1 });
      const tp = P.stand({ eye: 'smile', mouth: 'grin' });
      lp.pos = [-0.42, 0, 0]; tp.pos = [0.42, 0, 0];
      let potOn = true, custom = false;
      if (v === 0) { cam = { p: [0, 0.62, 3.6], t: [0, 0.56, 0], fov: 30 }; }
      else if (v === 1) { cam = { p: [2.3, 0.85, 2.9], t: [0, 0.56, 0], fov: 30 }; }
      else if (v === 2) { showOnly(L); lp.pos = [0, 0, 0]; cam = { p: [0, LH + 0.06, 1.2], t: [0, LH - 0.03, 0], fov: 30 }; }
      else if (v === 3) { showOnly(T); tp.pos = [0, 0, 0]; cam = { p: [0, TH + 0.04, 1.2], t: [0, TH - 0.03, 0], fov: 30 }; sun.dir = [-0.85, 0.6, 0.5]; }
      else if (v === 4) { showOnly(L); lp.pos = [0, 0, 0]; cam = { p: [0.5, LH + 0.15, 2.95], t: [0, LH - 0.12, 0], fov: 22 }; }
      else if (v === 5) { showOnly(T); tp.pos = [0, 0, 0]; cam = { p: [-0.5, TH + 0.1, 2.95], t: [0, TH - 0.14, 0], fov: 22 }; sun.dir = [-0.85, 0.6, 0.5]; }
      if (v === 6 || v === 7) {
        // hands close-up: curl from the fractional part (x.1 → 0, x.5 → 0.5, x.9 → 1); right hand seen from
        // outside-front, left hand from the front
        const c = v === 6 ? T : L;
        showOnly(c);
        potOn = false;
        const k = fr < 0.3 ? 0 : fr < 0.7 ? 0.5 : 1;
        const p = P.hold(0.4, { eye: 'open', mouth: 'flat' });
        p.curlL = p.curlR = k; p.thumbL = p.thumbR = k * 0.8;
        p.pos = [0, 0, 0];
        c.pose(p);
        c.root.updateMatrixWorld(true);
        // frame the right hand (seen from outside-front) — palm centre ≈ wrist + 3 cm along the hand
        const hr = c.boneWorld('handR', new THREE.Vector3()), pr = c.boneWorld('middle1R', new THREE.Vector3());
        const mid = hr.clone().lerp(pr, 0.8);
        cam = { p: [mid.x - 0.13, mid.y + 0.07, mid.z + 0.2], t: [mid.x, mid.y, mid.z], fov: 34 };
        sun.dir = [-0.4, 0.8, 0.8];
      } else if (v === 12) {
        // pointing and thumbs-up (fr < 0.5: Tibo, else Lauren)
        const c = fr < 0.5 ? T : L;
        showOnly(c);
        potOn = false;
        const p = P.hold(0.4, { eye: 'smile', mouth: 'grin' });
        p.curlL = 1; p.curlR = 1; p.pointL = 1; p.thumbUpR = 1;
        p.pos = [0, 0, 0]; c.pose(p);
        c.root.updateMatrixWorld(true);
        const hr = c.boneWorld('handR', new THREE.Vector3()), hl = c.boneWorld('handL', new THREE.Vector3());
        const mid = hr.clone().add(hl).multiplyScalar(0.5);
        cam = { p: [mid.x, mid.y + 0.12, mid.z + 0.5], t: [mid.x, mid.y + 0.02, mid.z], fov: 34 };
      } else if (v === 8) {
        showOnly(L); lp.pos = [0, 0, 0];
        cam = { p: [0.05, LH + 0.02, 1.05], t: [0, LH - 0.13, 0], fov: 34 };
        sun.dir = [0.35, 0.8, 0.9];
      } else if (v === 9 || v === 10) {
        showOnly(T); potOn = false;
        const p = P.stand({ eye: 'smile', mouth: 'grin' });
        if (v === 9) P.add(p, P.arm(1, 10, 75, 110, [0, 20, 0]), 1);
        else P.add(p, P.arm(1, -10, 55, 50, [0, 0, -70]), 1);       // the box held out on his palm
        P.add(p, P.arm(-1, 18, -14, 70), 1);
        P.add(p, { head: [6, 18, 0] });
        p.curlL = v === 10 ? 0.35 : 0.3;
        p.pos = [0, 0, 0];
        tp.j = p.j; tp.curlL = p.curlL; tp.face = p.face;
        cam = v === 9 ? { p: [0.25, 0.85, 1.6], t: [0.05, 0.78, 0], fov: 34 } : { p: [0.45, 0.95, 1.25], t: [0.12, 0.66, 0.1], fov: 38 };
        brace.visible = false; brace.userData.set(28, 0.2);   // v2: the bead bracelet is part of Tibo's model (right wrist)
      } else if (v === 11) {
        showOnly(); potOn = false;
        chest.visible = true; chest.position.set(0, 0, 0); chest.rotation.y = -0.35;
        const open = new Float32Array(28); open[0] = 1; open[5] = 0.7; open[13] = 1; open[22] = 0.45; open[27] = 0.8;
        chest.userData.set({ open });
        chest.updateMatrixWorld(true);
        [5, 13, 22, 27].forEach((i, k) => { const m = minis[k]; m.visible = true; chest.userData.drawerInside(i, m.position); m.rotation.y = -0.35; m.userData.set({ coverOpen: k % 2 }); });
        gift.visible = true; chest.userData.drawerInside(0, gift.position); gift.position.y += 0.017; gift.rotation.y = -0.35;
        cam = { p: [0.35, 0.55, 1.25], t: [0, 0.29, 0], fov: 34 };
      } else if (v >= 50) {
        // pose check: both leads in the same pose from poses.js
        const [name, args] = POSES[(v - 50) % POSES.length];
        showOnly(L, T); potOn = name === 'hugPotato';
        P.setWho?.('L'); const q = P[name](...args); P.setWho?.('T'); const r = P[name](...args); P.setWho?.('L');
        q.pos = [-0.42, 0, 0]; r.pos = [0.42, 0, 0];
        if (!Object.keys(q.face ?? {}).length) q.face = { eye: 'open', mouth: 'flat' };
        if (!Object.keys(r.face ?? {}).length) r.face = { eye: 'smile', mouth: 'grin' };
        L.pose(q); T.pose(r);
        rocks.forEach((m) => (m.visible = name === 'sit' || name === 'sitStep'));
        cam = { p: [1.7, 0.8, 2.6], t: [0, 0.48, 0], fov: 32 };
        // x.5 / x.75: a close look at Lauren / Tibo in that pose (clipping checks)
        if (fr >= 0.45) { const c = fr < 0.7 ? L : T; c.root.updateMatrixWorld(true); const h = c.boneWorld('chest', new THREE.Vector3()); cam = { p: [h.x + 0.75, h.y + 0.25, h.z + 1.15], t: [h.x, h.y - 0.02, h.z], fov: 32 }; }
        cap.visible = true; caption(`pose: ${name}(${args.map((a) => JSON.stringify(a)).join(', ')})`);
        cap.position.set(0, 1.28, 0); cap.scale.setScalar(0.75); cap.lookAt(1.7, 1.28, 2.6);
        if (name === 'buttonPose') {
          rb.visible = true; T.root.updateMatrixWorld(true);
          const hb = T.bones.handL; hb.updateWorldMatrix(true, false);
          const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, 0.03, 0.014));
          rb.matrixAutoUpdate = false; rb.matrix.multiplyMatrices(hb.matrixWorld, m); rb.userData.set({ count: 28, coverOpen: 1 });
        }
      } else if (v >= 27 && v <= 29) {
        // the potato in the film's other placements: 27 'arm' (crook of her left arm) · 28 'handL' (running) ·
        // 29 'tibo' (his left hand)
        potOn = false; custom = true; potato.visible = true;
        showOnly(L, T);
        const fw = (C) => new THREE.Vector3(Math.sin(C.root.rotation.y), 0, Math.cos(C.root.rotation.y));
        const q = v === 28 ? P.run(0.3, 1, { eye: 'determined', mouth: 'grit' }) : P.stand({ eye: 'open', mouth: 'flat' });
        if (v === 27) { q.j.upper_armL = [-40, 0, -14]; q.j.forearmL = [-100, 0, 0]; q.curlL = 0.55; }
        q.pos = [-0.42, 0, 0]; L.pose(q);
        const r = P.hold(0.6, { eye: 'smile', mouth: 'grin' }); r.pos = [0.42, 0, 0]; T.pose(r);
        L.root.updateMatrixWorld(true); T.root.updateMatrixWorld(true);
        const a = L.boneWorld('handL', new THREE.Vector3());
        if (v === 29) {
          const b = T.boneWorld('handL', new THREE.Vector3());
          potato.position.copy(b); potato.position.y += 0.02;
          potato.rotation.set(0, T.root.rotation.y + Math.PI / 2, 0.9);
        } else {
          potato.position.copy(a).addScaledVector(fw(L), 0.03);
          potato.rotation.set(0, L.root.rotation.y + Math.PI / 2, v === 27 ? 0.3 : 1.1);
        }
        cam = { p: [0.9, 0.85, 2.0], t: [0, 0.55, 0], fov: 30 };
      } else if (v === 44 || v === 45) {
        // the reset button close-up (44: cover open, 20/28 lit, pressed; 45: cover closed, 28 lit) + a mini one
        showOnly(); potOn = false;
        rb.visible = true; rb.matrixAutoUpdate = true; rb.matrix.identity(); rb.position.set(0, 0.3, 0); rb.rotation.set(0, -0.5, 0);
        rb.userData.set(v === 44 ? { count: 20, coverOpen: 1, press: 0.6, glow: 0.4 } : { count: 28, coverOpen: 0 });
        minis[0].visible = true; minis[0].position.set(0.12, 0.3, 0.05); minis[0].rotation.set(0, -0.3, 0); minis[0].userData.set({ coverOpen: v === 44 ? 1 : 0 });
        rocks[0].visible = true; rocks[0].position.set(0.03, 0.3 - 0.185, 0);
        cam = { p: [0.12, 0.52, 0.42], t: [0.04, 0.32, 0], fov: 34 };
      } else if (v >= 46 && v < 50) {
        // spiral / sweat / tongue tests
        const tests = [[{ eye: 'spiral', mouth: 'wobble', sweat: 1 }, { eye: 'spiral', mouth: 'wobble', sweat: 1 }], [{ eye: 'smug', mouth: 'tongue', blush: 1 }, { eye: 'determined', mouth: 'grit', sweat: 1 }],
          [{ eye: 'worried', mouth: 'wobble', sweat: 1, blush: 1.6 }, { eye: 'smug', mouth: 'smile', blush: 0.4 }], [{ eye: 'angry', mouth: 'shout', brow: -1 }, { eye: 'happy', mouth: 'laugh' }]][v - 46];
        lp.face = tests[0]; tp.face = tests[1];
        lp.pos = [-0.3, 0, 0]; tp.pos = [0.3, 0, 0]; lp.j.head = [0, 10, 0]; tp.j.head = [0, -10, 0];
        cam = { p: [0, 0.86, 1.65], t: [0, 0.84, 0], fov: 32 };
        cap.visible = true; caption(`L ${JSON.stringify(tests[0])}  T ${JSON.stringify(tests[1])}`.replace(/"/g, ''));
        cap.position.set(0, 1.21, 0.3); cap.scale.setScalar(0.62);
        L.pose(lp); T.pose(tp);
      } else if (v >= 40) {
        // head close-ups from the side and 3/4 (40/41 Tibo, 42/43 Lauren)
        const c = v < 42 ? T : L; showOnly(c); potOn = false;
        const p = P.stand({ eye: v < 42 ? 'smile' : 'happy', mouth: v < 42 ? 'grin' : 'smile', blush: v < 42 ? 0.3 : 1 }); p.pos = [0, 0, 0]; c.pose(p);
        const a = v % 2 === 0 ? 1.57 : 0.75, hc = v < 42 ? TH : LH;
        cam = { p: [Math.sin(a) * 1.3, hc + 0.05, Math.cos(a) * 1.3], t: [0, hc - 0.02, 0], fov: 30 };
        sun.dir = [0.75, 0.7, 0.5];   // a key from the camera side (the concept sheets' light) so the sculpting reads
      } else if (v === 34 || v === 35) {
        // turnaround like the concept sheets: 34.x Lauren (hugging the potato), 35.x Tibo; .0 front · .25 3/4 ·
        // .5 side (their left) · .75 back
        const c = v === 34 ? L : T; showOnly(c); potOn = v === 34;
        const a = [0, 0.75, 1.5708, Math.PI][Math.min(3, Math.floor(fr * 4 + 0.01))];
        if (v === 34) { lp.pos = [0, 0, 0]; } else { tp.pos = [0, 0, 0]; }
        const h = v === 34 ? 0.5 : 0.6;
        cam = { p: [Math.sin(a) * 2.7, h + 0.05, Math.cos(a) * 2.7], t: [0, h, 0], fov: 30 };
        sun.dir = [0.5 * Math.cos(a) + 0.7 * Math.sin(a), 0.75, 0.7 * Math.cos(a) - 0.5 * Math.sin(a)];
        L.pose(lp); T.pose(tp);
      } else if (v >= 30 && v < 34) {
        // v5: near-orthographic model-sheet views (camera 16 m away, narrow fov) for side-by-sides with the concept
        // sheets: 30.x Lauren body · 31.x Tibo body · 32.x Lauren head · 33.x Tibo head; .0 front · .25 3/4 ·
        // .5 side (their left) · .75 back. The key light comes from the camera's upper left like the sheets.
        const isL = v === 30 || v === 32, c = isL ? L : T; showOnly(c); potOn = isL && v === 30;
        // the sheets turn Lauren to her left (she faces screen-left) and Tibo to his right (he faces screen-right)
        const a = [0, 0.75, 1.5708, Math.PI][Math.min(3, Math.floor(fr * 4 + 0.01))] * (isL ? 1 : -1);
        if (isL) lp.pos = [0, 0, 0]; else tp.pos = [0, 0, 0];
        if (v === 32) { lp.face = { eye: 'happy', mouth: 'smile', blush: 1 }; }
        const head = v >= 32;
        const ext = v === 30 ? 1.14 : v === 31 ? 1.3 : v === 32 ? 0.62 : 0.56;    // vertical extent in metres
        const h = v === 30 ? 0.5 : v === 31 ? 0.6 : v === 32 ? 0.76 : 0.955;
        const D = 16;
        cam = { p: [Math.sin(a) * D, h, Math.cos(a) * D], t: [0, h, 0], fov: 2 * Math.atan(ext / 2 / D) * 180 / Math.PI, near: D - 3, far: D + 40 };
        const ca = Math.cos(a), sa = Math.sin(a);
        // light from the camera side, upper left (in camera space: (-0.45, 0.75, 1))
        sun.dir = [-0.45 * ca + 1.0 * sa, 0.75, 0.45 * sa + 1.0 * ca];
        if (head) sun.half = 1.2;
        L.pose(lp); T.pose(tp);
      } else if (v >= 36) {
        // debug: full body in the hold pose from several angles
        const c = v < 38 ? T : L; showOnly(c); potOn = false;
        const p = P.hold(0.4, { eye: 'open', mouth: 'flat' }); p.pos = [0, 0, 0]; c.pose(p);
        const a = (v % 2 === 0 ? 0.6 : 2.2);
        cam = { p: [Math.sin(a) * 2.2, 0.7, Math.cos(a) * 2.2], t: [0, 0.55, 0], fov: 30 };
      } else if (v >= 13) {
        const i = v - 13;
        const eye = EYES[i % EYES.length], mouth = MOUTHS[i % MOUTHS.length];
        const face = { eye, mouth, blush: 1, look: [0.3, 0.1] };
        lp.face = { ...face }; tp.face = { ...face, blush: 0.3 };
        lp.pos = [-0.3, 0, 0]; tp.pos = [0.3, 0, 0];
        lp.j.head = [0, 10, 0]; tp.j.head = [0, -10, 0];
        cam = { p: [0, 0.86, 1.65], t: [0, 0.84, 0], fov: 32 };
        cap.visible = true; caption(`eye: ${eye}   mouth: ${mouth}`);
        cap.position.set(0, 1.21, 0.3); cap.scale.setScalar(0.62);
        sun.dir = [0.2, 0.7, 1.0];
      }
      // debug: 2.5 hides Lauren's hair clumps, 2.8 the scalp shell too (to inspect the face/head under them)
      for (const m of L.meshes) m.visible = !(v === 2 && ((fr > 0.4 && /^hair/.test(m.name)) || (fr > 0.7 && m.name === 'scalp')));
      if (!custom && (v < 6 || v === 8 || (v >= 13 && v < 36) || v === 9 || v === 10)) { L.pose(lp); T.pose(tp); }
      if (v === 10) {
        // the reset button in his raised left hand, cover open
        rb.visible = true;
        T.root.updateMatrixWorld(true);
        const hb = T.bones.handL;
        hb.updateWorldMatrix(true, false);
        // hand bone: +Y along the hand, +Z out of the palm → the box sits on the palm, dome away from it
        const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, 0.03, 0.014));
        rb.matrixAutoUpdate = false;
        rb.matrix.multiplyMatrices(hb.matrixWorld, m);
        rb.userData.set({ count: 22, coverOpen: 1, press: 0, glow: 0 });
      }
      if (!custom) {
        potato.visible = potOn && L.root.visible;
        if (potato.visible) placePotatoHug(L);
      }
      potSteam.userData.update(t, 1);
      return { cam, sun, fx: { hazeDen: 0.0 } };
    },
  };
}
