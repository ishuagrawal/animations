// The one world and its one timeline. Every actor and moving prop is a function of global time,
// so any camera at any moment sees the same, consistent balcony — cuts only change the view.
// Characters and props move "on twos" (12 drawings/s); liquids, particles and cameras on ones.
import * as THREE from 'three';
import { CUE, SHOTS, shotIndexAt } from './timeline.js';
import { makeClawd, blinkAt, CLAY } from './clawd.js';
import { makeMound, makeStream } from './ice.js';
import { POS } from './props.js';
import { lerp, clamp, smooth, ease, track, onTwos, mesh } from './kit.js';
import { Cel, LIGHT } from './cel.js';

const PI = Math.PI;
const UP = 3.0; // upper shelf top
const BOARD = 0.25; // cutting board top

// ---------- motion helpers ----------
const arc = (a, b, u, h) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + h * 4 * u * (1 - u), lerp(a[2], b[2], u)];
const bump = (x, w) => (x >= 0 && x < w ? Math.sin((x / w) * PI) : 0); // 0→1→0 over w
const seg = (t, a, b) => clamp((t - a) / (b - a));
function walk(path, u) {
  // piecewise-linear path, returns pos + heading + distance (for leg phase)
  let L = 0; const lens = [];
  for (let i = 0; i < path.length - 1; i++) { const d = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][2] - path[i][2]); lens.push(d); L += d; }
  let s = clamp(u) * L;
  for (let i = 0; i < lens.length; i++) {
    if (s <= lens[i] || i === lens.length - 1) {
      const k = lens[i] > 0 ? clamp(s / lens[i]) : 0;
      const a = path[i], b = path[i + 1];
      return { pos: [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], dir: Math.atan2(b[0] - a[0], b[2] - a[2]), dist: clamp(u) * L };
    }
    s -= lens[i];
  }
  return { pos: path[path.length - 1], dir: 0, dist: L };
}
const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);
const breathe = (t, k = 1) => 1 + 0.018 * k * Math.sin(t * 2.6);
// the blue dog-pile: two helpers stand on Clawd's head (top of the body = 0.8), riding his squash
const PILE = 0.8;
const pileY = (tq) => PILE * (1 - 0.32 * (tq - CUE.blueLever >= 0 && tq - CUE.blueLever < 0.25 ? Math.sin(((tq - CUE.blueLever) / 0.25) * Math.PI) : 0));
const PUSHES = [CUE.chop[0] + 0.2, CUE.chop[1] + 0.2, CUE.chop[2] + 0.2]; // the helper nudges the berry between chops

export function buildWorld(scene, props) {
  const S = props.S;
  // Clawd and three mini Clawds (the subagents) — same clay, same sprite, 0.6 scale
  const K0 = makeClawd({ color: CLAY });
  const H = [0, 1, 2].map(() => makeClawd({ color: CLAY }));
  const [K1, K2, K3] = H;
  for (const k of [K0, ...H]) scene.add(k.root);
  const HS = 0.6; // helper scale

  // mound + streams live on the bowl
  const mound = makeMound(S.bowlG);
  const streams = [0xff2a3c, 0x3ed46a, 0x2a9cff].map((c) => makeStream(scene, c));
  // the frost cap that builds on helper 2, and the mint-leaf hat it wears
  const capM = Cel(0xf7fbff, { spec: 0.3, rim: 1.0, half: 0.06, shade: 0xe6e0ff });
  const cap = mesh(snowCapGeo(), capM, K2.top, [0, -0.015, 0], [0, 0, 0], { line: 0.8 });
  cap.visible = false;
  // spoon scoops colours
  const scoopCols = [0xff6a6a, 0x7fe08f, 0x7ab8ff, 0xffd27a];
  S.spoons.forEach((sp, i) => sp.scoop.material = Cel(scoopCols[i], { rim: 0.8, spec: 0.3, half: 0.06 }));

  const v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), q = new THREE.Quaternion();
  const bowlPos = new THREE.Vector3();

  // ---------- where the bowl is ----------
  function bowlAt(tq) {
    if (tq < CUE.pushFrom) return [5.4, 0, 0.4];
    if (tq < 36.2) { const u = ease.inOut(seg(tq, CUE.pushFrom, 36.2)); return [5.4, 0, lerp(0.4, -1.15, u)]; }
    if (tq < CUE.greenSlide[0]) { const u = ease.inOut(seg(tq, 36.2, CUE.pushTo)); return [lerp(5.4, 7.4, u), 0, -1.15]; }
    if (tq < CUE.blueSlide[0]) { const u = ease.inOut(seg(tq, CUE.greenSlide[0], CUE.greenSlide[1])); return [lerp(7.4, 8.6, u), 0, -1.15]; }
    const u = ease.inOut(seg(tq, CUE.blueSlide[0], CUE.blueSlide[1])); return [lerp(8.6, 9.8, u), 0, -1.15];
  }

  // ---------- slicer arm angle ----------
  function armAt(tq) {
    const C = CUE.chop;
    if (tq < C[0] - 0.08) return 0.36;
    if (tq > C[3] + 0.05) return lerp(0.02, 0.36, ease.outBack(seg(tq, C[3] + 0.05, C[3] + 0.4)));
    for (let i = 0; i < 4; i++) {
      if (tq <= C[i]) return lerp(i === 0 ? 0.36 : 0.22, 0.02, ease.in(seg(tq, C[i] - 0.1, C[i])));
      if (i < 3 && tq < C[i + 1] - 0.1) return lerp(0.02, 0.22, ease.out(seg(tq, C[i], C[i] + 0.25)));
    }
    return 0.02;
  }
  const armPivot = [POS.board[0] - 1.5, 0.6, POS.bladeZ];
  const handleAt = (a) => [armPivot[0] + 3.0 * Math.cos(a), armPivot[1] + 3.0 * Math.sin(a) + 0.09, armPivot[2]];

  // ---------- tray lever ----------
  const leverAt = (tq) => (tq < 22.3 ? -0.32 : tq < CUE.trayCrack ? lerp(-0.32, 0.05, ease.in(seg(tq, 22.3, CUE.trayCrack))) : lerp(0.05, -0.08, ease.out(seg(tq, CUE.trayCrack + 0.3, 23.2))));
  const leverHandle = (a) => { const py = 0.55, pz = POS.tray[2] + 2.0; return [POS.tray[0], py + 0.02 * Math.cos(a) - 1.3 * Math.sin(a) + 0.08, pz + 0.02 * Math.sin(a) + 1.3 * Math.cos(a)]; };

  // ---------- syrup cradles ----------
  const POUR = [[CUE.redLever, CUE.redFrom, CUE.redTo], [CUE.greenLever, CUE.greenFrom, CUE.greenTo], [CUE.blueLever, CUE.blueFrom, CUE.blueTo]];
  function cradleAt(i, tq) {
    const [lv, from, to] = POUR[i];
    if (tq < lv) return -0.35;
    if (tq < from) return lerp(-0.35, 0.7, ease.outBack(seg(tq, lv, from)));
    if (tq < to) return 0.7 + 0.03 * Math.sin((tq - from) * 9);
    return lerp(0.7, -0.35, ease.outBack(seg(tq, to, to + 0.35)));
  }
  const paddleAt = (i, th) => { // world point on the top of paddle i at tilt th
    const x = POS.pour[i][0] + 0.75, y0 = -0.05 + 0.035, z0 = 0.45;
    return [x, POS.cradle.y + y0 * Math.cos(th) - z0 * Math.sin(th), POS.cradle.z + y0 * Math.sin(th) + z0 * Math.cos(th)];
  };
  const mouthAt = (i, th, out) => out.set(POS.pour[i][0], POS.cradle.y + 0.1 * Math.cos(th) - 0.65 * Math.sin(th), POS.cradle.z + 0.1 * Math.sin(th) + 0.65 * Math.cos(th));

  // ---------- the main crab ----------
  const SIT = [-8.4, UP, -3.25];
  function poseK0(tq, t) {
    const bl = blinkAt(t, 3.3, 0.4);
    const P = { blink: bl, stalk: 0.1 };
    if (tq < 10.2) { // sitting on the top shelf's back edge, facing the city
      const st = smooth(CUE.stretch, CUE.stretch + 0.5, tq) * (1 - smooth(8.8, 9.4, tq));
      return { ...P, pos: SIT, yaw: PI + 0.12 * Math.sin(tq * 0.5), crouch: 0.45, sy: breathe(tq) * (1 + 0.1 * st), pitch: -0.18 * st,
        cL: [0.15 + 2.2 * st, 0.25, 0.6 * st], cR: [0.15 + 2.2 * st, 0.25, 0.6 * st], eye: st > 0.5 ? 'closed' : 'normal' };
    }
    if (tq < 10.6) { const u = ease.inOut(seg(tq, 10.2, 10.6)); return { ...P, pos: SIT, yaw: lerp(PI, 0.35, u), crouch: 0.45 * (1 - u), eye: tq > 10.35 ? 'happy' : 'normal', cL: [0.6 * u, 0.3, 0.4], cR: [0.6 * u, 0.3, 0.4] }; }
    if (tq < CUE.hopDown) { const w = walk([SIT, [-8.4, UP, -1.75]], seg(tq, 10.6, CUE.hopDown)); return { ...P, pos: w.pos, yaw: 0.0, legs: w.dist * 9, eye: 'happy' }; }
    if (tq < 11.45) { const u = seg(tq, CUE.hopDown, 11.45); return { ...P, pos: arc([-8.4, UP, -1.75], [-8.7, 0, -0.5], u, 0.6), yaw: -0.3, sy: u > 0.8 ? 0.85 : 1.08, cL: [1.4, 0, 0.8], cR: [1.4, 0, 0.8] }; }
    if (tq < 12.0) { const u = seg(tq, 11.45, 12.0); return { ...P, pos: arc([-8.7, 0, -0.5], [-10.3, 0.2, -0.9], u, 0.35), yaw: -PI / 2, legs: u * 6, sy: 1 - 0.15 * bump(tq - 11.45, 0.15) }; }
    if (tq < 13.5) { // at the keyboard: hop onto Enter, then turn to watch the helpers
      const take = CUE.keyTap - 0.12;
      let pos = [-10.3, 0.2, -0.9], sy = 1, crouch = 0;
      if (tq < take) crouch = 0.5 * smooth(12.15, take, tq);
      else if (tq < CUE.keyTap) pos = arc([-10.3, 0.2, -0.9], [-10.95, 0.21, -0.6], seg(tq, take, CUE.keyTap), 0.35);
      else { pos = [-10.95, 0.21, -0.6]; sy = 1 - 0.3 * bump(tq - CUE.keyTap, 0.2); }
      const turn = ease.inOut(seg(tq, 12.85, 13.2));
      return { ...P, pos, crouch, sy, yaw: lerp(-PI / 2, PI / 2 - 0.5, turn), eye: tq > 13.0 ? 'wide' : 'normal', stalk: 0.4, cL: [0.9, 0.2, 0.5], cR: [0.4, 0.3, 0.2] };
    }
    if (tq < 16.4) return { ...P, pos: [-10.95, 0.21, -0.6], yaw: PI / 2 - 0.5, eye: 'happy', cL: [1.2, 0.2, 0.7], cR: [1.2, 0.2, 0.7] };
    // the slicer: crouch, hop onto the handle, ride four chops, hop off
    if (tq < 18.95) {
      const take = CUE.chop[0] - 0.18, land = CUE.chop[0];
      const base = [-0.45, 0, 1.75];
      if (tq < take) return { ...P, pos: base, yaw: -PI / 2 - 0.4, crouch: 0.55 * smooth(16.4, take, tq), eye: 'normal', stalk: 0.3 };
      const a = armAt(tq), hp = handleAt(a);
      if (tq < land) { const u = seg(tq, take, land); return { ...P, pos: arc(base, hp, u, 0.6), yaw: -PI / 2 - 0.2, sy: 1.12, cL: [1.6, 0, 0.8], cR: [1.6, 0, 0.8] }; }
      const off = CUE.chop[3] + 0.1;
      if (tq < off) {
        let sq = 1; for (const c of CUE.chop) sq -= 0.28 * bump(tq - c + 0.02, 0.16);
        return { ...P, pos: hp, yaw: -PI / 2, sy: sq, cL: [1.3 + 0.4 * Math.sin(tq * 13), 0, 0.6], cR: [1.3 - 0.4 * Math.sin(tq * 13), 0, 0.6], eye: tq > CUE.chop[1] ? 'happy' : 'normal' };
      }
      const u = seg(tq, off, CUE.chop[3] + 0.35);
      if (u < 1) return { ...P, pos: arc(handleAt(armAt(off)), [-0.9, 0, 1.95], u, 0.5), yaw: -PI / 2 - 0.6, cL: [1.5, 0, 0.8], cR: [1.5, 0, 0.8], sy: 1.08 };
      return { ...P, pos: [-0.9, 0, 1.95], yaw: -PI - 0.3, eye: 'happy', sy: 1 - 0.2 * bump(tq - CUE.chop[3] - 0.35, 0.18), cL: [1.0, 0.3, 0.5], cR: [1.0, 0.3, 0.5] };
    }
    // the ice tray: stand at the lever end, hop on together, crack, bounce off
    if (tq < 24.0) {
      const stand = [-0.1, 0, 3.05], lh = leverHandle(leverAt(tq));
      const onH = [lh[0] - 0.32, lh[1], lh[2]];
      if (tq < CUE.trayHop) return { ...P, pos: stand, yaw: PI - 0.25, sy: breathe(tq * 3, 1.5), crouch: 0.4 * smooth(21.7, CUE.trayHop, tq), eye: 'normal', stalk: 0.3 };
      if (tq < 22.3) return { ...P, pos: arc(stand, onH, seg(tq, CUE.trayHop, 22.3), 0.55), yaw: PI, sy: 1.1, cL: [1.5, 0, 0.8], cR: [1.5, 0, 0.8] };
      if (tq < 22.9) return { ...P, pos: onH, yaw: PI, sy: 1 - 0.32 * bump(tq - 22.3, 0.25), eye: tq > CUE.trayCrack ? 'wide' : 'normal', cL: [1.2, 0, 0.6], cR: [1.2, 0, 0.6] };
      if (tq < 23.25) return { ...P, pos: arc(onH, [-0.35, 0, 2.6], seg(tq, 22.9, 23.25), 0.4), yaw: PI + 0.5, sy: 1.08 };
      return { ...P, pos: [-0.35, 0, 2.6], yaw: PI / 2 + 0.3, eye: 'happy', sy: 1 - 0.2 * bump(tq - 23.25, 0.18), cL: [0.9, 0.4, 0.5], cR: [0.4, 0.3, 0.3] };
    }
    // the climb: cube held overhead, six hops up the blocks, along the top shelf
    const carry = { cL: [2.3, -0.1, 0.25], cR: [2.3, -0.1, 0.25] };
    if (tq < 26.4) {
      const base = [POS.stairs.x, 0, POS.stairs.z0 + 0.45];
      const steps = [base];
      for (let k = 0; k < 6; k++) steps.push([POS.stairs.x, 0.5 * (k + 1), POS.stairs.z0 - 0.25 - 0.5 * k]);
      const L = CUE.stairs;
      if (tq < L[0] - 0.22) return { ...P, ...carry, pos: base, yaw: PI, crouch: 0.35 * smooth(24.0, L[0] - 0.22, tq), stalk: 0.4 };
      for (let k = 0; k < 6; k++) {
        if (tq < L[k]) return { ...P, ...carry, pos: arc(steps[k], steps[k + 1], seg(tq, L[k] - 0.22, L[k]), 0.32), yaw: PI, sy: 1.08 };
      }
      const top = steps[6];
      if (tq < 25.95) return { ...P, ...carry, pos: arc(top, [POS.stairs.x, UP, -1.75], seg(tq, L[5], 25.95), 0.15), yaw: PI, sy: 1 - 0.2 * bump(tq - L[5], 0.15) };
      const w = walk([[POS.stairs.x, UP, -1.75], [4.9, UP, -1.75]], seg(tq, 25.95, 26.4));
      return { ...P, ...carry, pos: w.pos, yaw: PI, legs: w.dist * 10 };
    }
    // across the bridge, drop the cube in, then walk the crank round
    if (tq < CUE.crankClicks.from) {
      if (tq < 26.62) { const w = walk([[4.9, UP, -1.75], [5.4, UP, -1.75], [5.4, UP + 0.08, -1.15], [5.4, UP, -0.35]], seg(tq, 26.4, 26.62)); return { ...P, ...carry, pos: w.pos, yaw: w.dir, legs: w.dist * 10 }; }
      const lean = smooth(26.62, 26.75, tq) * (1 - smooth(26.85, 26.95, tq));
      return { ...P, pos: [5.4, UP, -0.35], yaw: -PI / 2, pitch: 0.4 * lean, cL: tq < 26.76 ? carry.cL : [1.0, 0.6, 0.6], cR: tq < 26.76 ? carry.cR : [1.0, 0.6, 0.6], eye: tq > 26.8 ? 'happy' : 'normal' };
    }
    if (tq < 34.1) {
      // the crank turns toward decreasing angle; Clawd walks just behind its arm, facing the way
      // he walks, and leans into it with both arms forward on the bar
      const ph = crankAt(tq) + 0.44;
      let c = [5.4 + Math.cos(ph) * 0.82, UP, 0.4 - Math.sin(ph) * 0.82], yaw = ph;
      // step over from the hatch to the bar as the first click comes
      const u = ease.inOut(seg(tq, CUE.crankClicks.from, CUE.crankClicks.from + 0.3));
      if (u < 1) { c = [lerp(5.4, c[0], u), UP, lerp(-0.35, c[2], u)]; yaw = lerp(-PI / 2, ph, u); }
      return { ...P, pos: c, yaw, legs: tq * 14, pitch: 0.22, cL: [0.55, 1.15, 0], cR: [0.55, 1.15, 0], eye: Math.floor(tq * 2) % 5 === 0 ? 'happy' : 'squeeze' };
    }
    // the top shelf: slices off the edge, then wait by the red cradle
    if (tq < 46.45) {
      const s1 = CUE.slicePlop[0] - 0.35, s2 = CUE.slicePlop[1] - 0.35;
      let pos = [6.6, UP, -1.95], pitch = 0, cl = [0.3, 0.3, 0.2];
      if (tq > 37.6 && tq < 39.4) {
        pos = [lerp(6.6, 7.3, smooth(37.6, 38.4, tq)), UP, -1.85];
        const push = bump(tq - (s1 - 0.12), 0.24) + bump(tq - (s2 - 0.12), 0.24);
        pitch = 0.35 * push; cl = [0.6, 1.0 * push + 0.3, 0.2];
      }
      if (tq >= 39.4) pos = [7.0, UP, -1.95];
      const look = tq > CUE.gaze ? 'wide' : 'normal';
      const crouch = tq > 45.6 ? 0.5 * smooth(45.6, 46.45, tq) : 0;
      return { ...P, pos, yaw: tq > 42 ? 0.15 : 0, pitch, crouch, cL: cl, cR: cl, eye: tq > 45.0 ? 'normal' : look, stalk: tq > 42.6 ? 0.6 : 0.2, look: tq > 42.6 && tq < 45 ? [0, 0.8] : [0, -0.3] };
    }
    // red: hop onto the paddle and ride it down
    if (tq < 49.6) {
      const th = cradleAt(0, tq), pd = paddleAt(0, th);
      if (tq < CUE.redLever) return { ...P, pos: arc([7.0, UP, -1.95], paddleAt(0, -0.35), seg(tq, 46.45, CUE.redLever), 0.5), yaw: 0.2, sy: 1.1, cL: [1.5, 0, 0.8], cR: [1.5, 0, 0.8] };
      if (tq < CUE.redTo + 0.05) return { ...P, pos: pd, yaw: 0.2, sy: 1 - 0.3 * bump(tq - CUE.redLever, 0.22), eye: tq > 47.4 ? 'happy' : 'squeeze', cL: [1.0, 0.2, 0.6], cR: [1.0, 0.2, 0.6] };
      return { ...P, pos: arc(paddleAt(0, cradleAt(0, CUE.redTo + 0.05)), [7.4, UP, -2.3], seg(tq, CUE.redTo + 0.05, 49.55), 0.4), yaw: 0.3, sy: 1.06 };
    }
    // green: watch; blue: the dog-pile base
    if (tq < CUE.blueLever) {
      if (tq < 51.85) return { ...P, pos: [7.4, UP, -2.3], yaw: 0.6, eye: tq > 50.5 ? 'happy' : 'normal', cL: [1.6 * bump(tq - 50.4, 1.0), 0.2, 0.5], cR: [1.6 * bump(tq - 50.4, 1.0), 0.2, 0.5], stalk: 0.4 };
      return { ...P, pos: arc([7.4, UP, -2.3], paddleAt(2, -0.35), seg(tq, 51.85, CUE.blueLever), 0.55), yaw: 0.1, sy: 1.1, cL: [1.5, 0, 0.8], cR: [1.5, 0, 0.8] };
    }
    if (tq < 54.0) {
      const th = cradleAt(2, tq), pd = paddleAt(2, th);
      return { ...P, pos: tq < CUE.blueTo + 0.05 ? pd : arc(pd, [10.6, UP, -2.3], seg(tq, CUE.blueTo + 0.05, 53.95), 0.35), yaw: 0.1, sy: 1 - 0.32 * bump(tq - CUE.blueLever, 0.25), eye: tq > 52.6 ? 'happy' : 'squeeze', cL: [1.1, 0.2, 0.6], cR: [1.1, 0.2, 0.6] };
    }
    if (tq < 56.0) return { ...P, pos: [10.6, UP, -2.3], yaw: 0.2, eye: 'happy' };
    return poseEat(K0, 0, tq, t, P);
  }

  // ---------- the crank angle (shared by Clawd and the prop) ----------
  function crankAt(tq) { return tq < CUE.crankClicks.from ? 0 : -PI * (Math.min(tq, 34.0) - CUE.crankClicks.from); }

  // ---------- spawn arcs for the helpers ----------
  const SCREEN = [-12.6, 1.8];
  const LAND = [[-10.25, 0.2, 0.35], [-9.55, 0.2, 1.25], [-10.05, 0.2, 2.2]];
  function spawnPose(i, tq) {
    const t0 = CUE.spawn[i], t1 = CUE.land[i];
    const from = [SCREEN[0], SCREEN[1], LAND[i][2] - 0.2];
    if (tq < t0) return { visible: false };
    if (tq < t1) { const u = seg(tq, t0, t1); return { pos: arc(from, LAND[i], u, 0.7), scale: HS * lerp(0.2, 1.08, ease.out3(clamp(u * 2))), yaw: PI / 2, sy: 1.1, cL: [1.3, 0, 0.7], cR: [1.3, 0, 0.7], eye: 'wide' }; }
    return { pos: LAND[i], scale: HS, yaw: PI / 2 - 0.3 + i * 0.25, sy: 1 - 0.3 * bump(tq - t1, 0.2), eye: tq > t1 + 0.3 ? 'happy' : 'wide', cL: [0.6, 0.3, 0.4], cR: [0.6, 0.3, 0.4] };
  }

  // ---------- helper 1: the strawberry, the slicer, the push, the mochi, green ----------
  function poseK1(tq, t) {
    const P = { scale: HS, blink: blinkAt(t, 2.7, 1.1) };
    if (tq < 14.2) return { ...P, ...spawnPose(0, tq) };
    if (tq < 16.4) {
      const base = [-3.0, BOARD, 0.2];
      const hits = CUE.headbutt;
      for (const hb of hits) {
        if (tq > hb - 0.18 && tq < hb + 0.18) { const u = seg(tq, hb - 0.18, hb + 0.18); return { ...P, pos: arc(base, base, u, 0.38), yaw: PI, pitch: -0.5 * bump(u, 1), sy: 1.1, eye: u > 0.45 ? 'squeeze' : 'normal', stalk: 0.4, cL: [1.0, 0, 0.6], cR: [1.0, 0, 0.6] }; }
      }
      if (tq > CUE.stemSnap && tq < 16.0) { const u = seg(tq, CUE.stemSnap, 15.6); return { ...P, pos: [-3.0, BOARD, lerp(0.2, 0.45, u)], yaw: PI, pitch: -0.5 * (1 - smooth(15.6, 16.0, tq)), crouch: 0.6, eye: 'squeeze', stalk: -0.6 }; }
      return { ...P, pos: base, yaw: PI, crouch: tq < hits[0] ? 0.3 * smooth(14.3, hits[0] - 0.18, tq) : 0.2, eye: tq > 16.0 ? 'happy' : 'normal', stalk: 0.5, look: [0, 0.9] };
    }
    if (tq < 18.95) { // pushing the berry toward the blade between chops
      const bz = berryZ(tq);
      const push = tq < 16.85 || PUSHES.some((c) => tq > c - 0.1 && tq < c + 0.12);
      return { ...P, pos: [-2.95, BOARD, bz - 0.62], yaw: 0, pitch: push ? 0.35 : 0, cL: [0.3, 1.2, 0.2], cR: [0.3, 1.2, 0.2], legs: push ? tq * 18 : 0, eye: tq > 18.5 ? 'happy' : 'normal' };
    }
    if (tq < CUE.pushFrom - 0.25) return { ...P, pos: [3.6, 0, 2.6], yaw: PI };
    if (tq < CUE.pushTo + 0.3) return { ...P, ...pushPose(tq, -1) };
    if (tq < 42.0) { // mochi
      const g = [6.8, UP, -2.75];
      const hit = [40.0, 40.35, 40.6];
      let pitch = 0, legs = 0;
      for (const h of hit) pitch += 0.4 * bump(tq - h + 0.1, 0.2);
      if (tq > 39.8 && tq < 40.7) legs = tq * 16;
      return { ...P, pos: [lerp(6.4, 7.0, smooth(39.6, 40.6, tq)), UP, g[2]], yaw: 0, pitch, legs, cL: [0.4, 1.1, 0.2], cR: [0.4, 1.1, 0.2], eye: tq > 41.2 ? 'happy' : 'normal' };
    }
    if (tq < 50.1) return { ...P, pos: [8.0, UP, -1.75], yaw: 0.1, stalk: 0.5, look: tq < 45 ? [0, 0.8] : [0, -0.3], eye: tq > 47.5 ? 'happy' : 'normal' };
    if (tq < CUE.greenLever) return { ...P, pos: arc([8.0, UP, -1.75], vadd(paddleAt(1, -0.35), [-0.18, 0, 0]), seg(tq, 50.1, CUE.greenLever), 0.5), yaw: 0, sy: 1.1 };
    if (tq < 51.85) { const pd = paddleAt(1, cradleAt(1, tq)); return { ...P, pos: tq < CUE.greenTo + 0.05 ? vadd(pd, [-0.18, 0, 0]) : arc(vadd(pd, [-0.18, 0, 0]), [8.3, UP, -2.35], seg(tq, CUE.greenTo + 0.05, 51.8), 0.35), yaw: 0, sy: 1 - 0.3 * bump(tq - CUE.greenLever, 0.22), eye: 'happy' }; }
    if (tq < CUE.blueLever) return { ...P, pos: arc([8.3, UP, -2.35], vadd(paddleAt(2, -0.35), [-0.25, PILE, 0]), seg(tq, 51.85, CUE.blueLever + 0.05), 0.6), yaw: 0, sy: 1.1 };
    if (tq < 54.0) { const pd = paddleAt(2, cradleAt(2, tq)); return { ...P, pos: tq < CUE.blueTo + 0.05 ? vadd(pd, [-0.25, pileY(tq), 0]) : arc(vadd(pd, [-0.25, pileY(tq), 0]), [9.2, UP, -2.4], seg(tq, CUE.blueTo + 0.05, 53.95), 0.35), yaw: -0.2, eye: 'happy', cL: [1.3, 0, 0.6], cR: [0.6, 0, 0.3] }; }
    if (tq < 56.0) return { ...P, pos: [9.2, UP, -2.4], eye: 'happy' };
    return poseEat(K1, 1, tq, t, P);
  }

  // ---------- helper 2: the mint leaf, the frost cap, green ----------
  function poseK2(tq, t) {
    const P = { scale: HS, blink: blinkAt(t, 3.0, 2.0) };
    if (tq < 18.8) return { ...P, ...spawnPose(1, tq) };
    if (tq < 21.4) {
      const stand = [-7.05, 0, 1.05];
      if (tq < CUE.mintTug[0] - 0.15) return { ...P, pos: stand, yaw: 0.25, crouch: 0.3, stalk: 0.5, look: [0, 0.8] };
      if (tq < CUE.mintSnap) {
        const tug = bump(tq - CUE.mintTug[0], 0.25) + bump(tq - CUE.mintTug[1], 0.25);
        return { ...P, pos: [stand[0], 0.12 + 0.1 * tug, stand[2] - 0.12 * tug], yaw: 0.25, pitch: -0.45 * tug, cL: [2.2, 0.1, 0.0], cR: [2.2, 0.1, 0.0], eye: 'squeeze', sy: 1 + 0.12 * tug };
      }
      if (tq < CUE.sitDown) { const u = seg(tq, CUE.mintSnap, CUE.sitDown); return { ...P, pos: arc([stand[0], 0.12, stand[2] - 0.12], [-7.0, 0, 0.7], u, 0.25), yaw: 0.25, pitch: -0.7 * u, cL: [2.0, 0, 0.8], cR: [2.0, 0, 0.8], eye: 'wide' }; }
      return { ...P, pos: [-7.0, 0, 0.7], yaw: 0.35, pitch: -0.35 * (1 - smooth(20.6, 21.3, tq)), crouch: 0.6, sy: 1 - 0.25 * bump(tq - CUE.sitDown, 0.2), eye: tq > CUE.leafLand ? (tq > CUE.leafLand + 0.25 ? 'happy' : 'closed') : 'wide', stalk: tq > CUE.leafLand ? -0.3 : 0.6, look: [0, 0.9] };
    }
    if (tq < 35.0) { // beside the bowl under the shaver
      const base = [6.25, 0, 1.75];
      const shake = tq > CUE.shakeOff - 0.05 && tq < CUE.shakeOff + 0.35;
      return { ...P, pos: base, yaw: PI / 2 - 0.2, roll: shake ? 0.25 * Math.sin(tq * 60) : 0, stalk: tq > CUE.frostLand && tq < CUE.shakeOff ? -0.5 : 0.6, look: [0, 0.9], eye: tq > CUE.frostLand && tq < CUE.shakeOff + 0.4 ? 'squeeze' : tq > CUE.shakeOff + 0.4 ? 'happy' : 'wide', crouch: tq > CUE.frostLand && tq < CUE.shakeOff ? 0.35 : 0 };
    }
    if (tq < 50.1) return { ...P, pos: [9.2, UP, -1.75], yaw: -0.15, stalk: 0.5, look: tq < 45 ? [0, 0.8] : [0, -0.3], eye: tq > 47.5 ? 'happy' : 'normal' };
    if (tq < CUE.greenLever) return { ...P, pos: arc([9.2, UP, -1.75], vadd(paddleAt(1, -0.35), [0.18, 0, 0]), seg(tq, 50.1, CUE.greenLever), 0.5), yaw: 0, sy: 1.1 };
    if (tq < 51.85) { const pd = paddleAt(1, cradleAt(1, tq)); return { ...P, pos: tq < CUE.greenTo + 0.05 ? vadd(pd, [0.18, 0, 0]) : arc(vadd(pd, [0.18, 0, 0]), [9.0, UP, -2.35], seg(tq, CUE.greenTo + 0.05, 51.8), 0.35), yaw: 0, sy: 1 - 0.3 * bump(tq - CUE.greenLever, 0.22), eye: 'happy' }; }
    if (tq < CUE.blueLever) return { ...P, pos: arc([9.0, UP, -2.35], vadd(paddleAt(2, -0.35), [0.25, PILE, 0]), seg(tq, 51.85, CUE.blueLever + 0.08), 0.6), yaw: 0, sy: 1.1 };
    if (tq < 54.0) { const pd = paddleAt(2, cradleAt(2, tq)); return { ...P, pos: tq < CUE.blueTo + 0.05 ? vadd(pd, [0.25, pileY(tq), 0]) : arc(vadd(pd, [0.25, pileY(tq), 0]), [10.0, UP, -2.4], seg(tq, CUE.blueTo + 0.05, 53.95), 0.35), yaw: 0.2, eye: 'happy', cL: [0.6, 0, 0.3], cR: [1.3, 0, 0.6] }; }
    if (tq < 56.0) return { ...P, pos: [10.0, UP, -2.4], eye: 'happy' };
    return poseEat(K2, 2, tq, t, P);
  }

  // ---------- helper 3: the ice tray, the push, the slides ----------
  function poseK3(tq, t) {
    const P = { scale: HS, blink: blinkAt(t, 2.5, 0.7) };
    if (tq < 21.4) return { ...P, ...spawnPose(2, tq) };
    if (tq < 24.0) {
      const stand = [0.95, 0, 3.05], lh = leverHandle(leverAt(tq));
      const onH = [lh[0] + 0.4, lh[1], lh[2]];
      if (tq < CUE.trayHop) return { ...P, pos: stand, yaw: PI + 0.3, crouch: 0.4 * smooth(21.7, CUE.trayHop, tq), sy: breathe(tq * 3, 1.5), stalk: 0.4 };
      if (tq < 22.3) return { ...P, pos: arc(stand, onH, seg(tq, CUE.trayHop, 22.3), 0.6), yaw: PI, sy: 1.1, cL: [1.5, 0, 0.8], cR: [1.5, 0, 0.8] };
      if (tq < 22.95) return { ...P, pos: onH, yaw: PI, sy: 1 - 0.3 * bump(tq - 22.3, 0.25), eye: tq > CUE.trayCrack ? 'wide' : 'normal', cL: [1.3, 0, 0.6], cR: [1.3, 0, 0.6] };
      if (tq < 23.3) return { ...P, pos: arc(onH, [1.35, 0, 2.55], seg(tq, 22.95, 23.3), 0.45), yaw: PI - 0.5, sy: 1.08 };
      return { ...P, pos: [1.35, 0, 2.55], yaw: -PI / 2 - 0.3, eye: 'happy', sy: 1 - 0.2 * bump(tq - 23.3, 0.18), cL: [0.4, 0.3, 0.3], cR: [0.9, 0.4, 0.5] };
    }
    if (tq < CUE.pushFrom - 0.25) return { ...P, pos: [4.35, 0, 2.75], yaw: PI };
    if (tq < CUE.pushTo + 0.3) return { ...P, ...pushPose(tq, 1) };
    if (tq < 49.4) { const b = bowlAt(tq); return { ...P, pos: [b[0] - 1.45, 0, b[2] + 0.75], yaw: PI / 2 + 0.7, stalk: 0.6, look: [0, 0.9], eye: tq > 47.5 ? 'happy' : tq > CUE.gaze ? 'wide' : 'normal', cL: [tq > 47.6 ? 1.6 : 0.3, 0.2, 0.5], cR: [0.3, 0.2, 0.3] }; }
    // slides: push the coaster along +x from its −x side
    const slide = (a, b) => { const bp = bowlAt(tq); return { ...P, pos: [bp[0] - 1.42, 0, bp[2] + 0.2], yaw: PI / 2, pitch: tq > a - 0.05 && tq < b ? 0.35 : 0, legs: tq > a && tq < b ? tq * 18 : 0, cL: [0.3, 1.2, 0.2], cR: [0.3, 1.2, 0.2] }; };
    if (tq < 51.6) return slide(...CUE.greenSlide);
    if (tq < 56.0) return { ...slide(...CUE.blueSlide), eye: tq > 52.6 ? 'happy' : 'normal' };
    return poseEat(K3, 3, tq, t, P);
  }

  // two helpers push the coaster: first toward −z (from +z), then toward +x (from −x)
  function pushPose(tq, side) {
    const b = bowlAt(tq);
    if (tq < 36.2) return { pos: [b[0] + 0.45 * side, 0, b[2] + 1.4], yaw: PI, pitch: tq > CUE.pushFrom ? 0.35 : 0, legs: tq > CUE.pushFrom ? tq * 18 : 0, cL: [0.3, 1.2, 0.2], cR: [0.3, 1.2, 0.2], eye: 'squeeze' };
    if (tq < 36.4) return { pos: [b[0] - 1.4, 0, b[2] + 0.45 * side], yaw: PI / 2, legs: tq * 18 };
    return { pos: [b[0] - 1.4, 0, b[2] + 0.45 * side], yaw: PI / 2, pitch: tq < CUE.pushTo ? 0.35 : 0, legs: tq < CUE.pushTo ? tq * 18 : 0, cL: [0.3, 1.2, 0.2], cR: [0.3, 1.2, 0.2], eye: tq > CUE.pushTo ? 'happy' : 'squeeze' };
  }

  // ---------- dusk and night: spoons, the bow, the bite, the fireworks row ----------
  const EAT = [[8.15, -0.65, PI / 2 + 0.25], [8.55, 0.35, PI / 2 + 0.75], [11.05, 0.35, -PI / 2 - 0.75], [11.45, -0.65, -PI / 2 - 0.25]];
  const ROW = [0.75, 0.0, 1.5, 2.2];
  function poseEat(K, i, tq, t, P) {
    const isMain = i === 0;
    if (tq < 60.6) {
      const [x, z, yaw] = EAT[i];
      const bow = bump(tq - CUE.bow + 0.05, 0.75);
      const sc = CUE.scoop[i];
      const dig = bump(tq - sc + 0.1, 0.35);
      const eat = smooth(59.05, 59.35, tq) * (1 - smooth(59.9, 60.3, tq));
      const freeze = tq > CUE.freeze && tq < 60.25;
      return { ...P, pos: [x, 0, z], yaw, pitch: 0.38 * bow + 0.25 * dig - 0.12 * eat, eye: bow > 0.4 ? 'closed' : freeze ? 'squeeze' : tq > 60.25 ? 'happy' : 'normal',
        roll: freeze ? 0.07 * Math.sin(tq * 75 + i) : 0, stalk: freeze ? -0.5 : 0.3,
        cR: [0.5 + 1.2 * eat + 0.2 * dig, 0.9 + 0.5 * dig - 0.4 * eat, 0.6], cL: [0.2, 0.3, 0.2], sy: freeze ? 0.92 : breathe(tq, 0.7) };
    }
    // sitting in a row on the top shelf's back edge; fireworks
    const x = ROW[i];
    const look = smooth(CUE.fireworkBurst - 0.2, CUE.fireworkBurst + 0.3, tq);
    const lean = isMain ? smooth(64.6, 65.2, tq) : 0;
    const sway = 0.04 * Math.sin(tq * 1.3 + i * 1.7);
    return { ...P, pos: [x, UP, -3.25], yaw: PI + sway, crouch: 0.45, pitch: -0.12 * look, roll: -0.12 * lean, stalk: 0.2 + 0.4 * look, eye: tq > 64.0 ? 'happy' : 'normal',
      cR: [0.7 + (isMain ? 0.9 * bump(tq - 62.4, 0.9) : 0), 0.6, 0.5], cL: [0.15, 0.3, 0.2], sy: breathe(tq, 0.6) };
  }

  // ---------- the berry: hangs, swings, snaps, falls, rolls to the blade, sliced ----------
  function berryZ(tq) {
    // the berry's centre z on the board while being pushed to the blade line
    const z0 = -0.3;
    if (tq < 16.4) return z0;
    if (tq < 16.85) return lerp(z0, 0.75, ease.inOut(seg(tq, 16.4, 16.85)));
    let z = 0.75;
    for (const c of PUSHES) z += 0.11 * ease.inOut(seg(tq, c - 0.1, c + 0.12));
    return z;
  }
  function updateBerry(tq) {
    const g = S.berry, hang = POS.berryHang;
    const chops = CUE.chop.filter((c) => tq >= c).length;
    S.berryClip.constant = chops ? POS.bladeZ : 999;
    S.berryBody.material.clippingPlanes = [S.berryClip];
    if (tq < CUE.stemSnap) {
      // hanging; swings after each headbutt
      let sw = 0;
      for (const hb of CUE.headbutt) if (tq > hb) sw += 0.5 * Math.exp(-(tq - hb) * 3.5) * Math.sin((tq - hb) * 11);
      g.position.set(hang[0], hang[1] + 0.95 * (1 - Math.cos(sw)), hang[2] + 0.95 * Math.sin(sw) * 0.3);
      g.rotation.set(sw * 0.8, 0, 0.05 * Math.sin(tq * 1.3));
      S.runner.visible = true;
    } else if (tq < CUE.berryThud) {
      const u = seg(tq, CUE.stemSnap, CUE.berryThud);
      g.position.set(hang[0], lerp(hang[1], BOARD + 0.24, u * u), hang[2] + 0.15 * u);
      g.rotation.set(0.3, 0, lerp(0, PI / 2, u));
      S.runner.visible = tq < CUE.stemSnap + 0.05;
    } else {
      const roll = smooth(CUE.berryRoll[0], CUE.berryRoll[1], tq);
      const z = tq < 16.4 ? lerp(hang[2] + 0.15, -0.3, roll) : berryZ(tq);
      const bounce = 0.08 * bump(tq - CUE.berryThud, 0.18);
      g.position.set(hang[0], BOARD + 0.24 + bounce, z);
      g.rotation.set(tq < 16.4 ? roll * 2.2 : 2.2 + (z + 0.3) * 0.3, 0, PI / 2);
      if (chops) g.rotation.set(2.2 + 1.05 * 0.3, 0, PI / 2);
      S.runner.visible = false;
    }
    // the exposed cut face
    const cap = S.berryCap;
    if (chops) {
      const d = POS.bladeZ - g.position.z;
      const half = Math.sqrt(Math.max(0.27 * 0.27 - d * d, 0.0025));
      cap.position.set(g.position.x + 0.3, g.position.y, POS.bladeZ - 0.002);
      cap.rotation.set(0, 0, PI / 2);
      cap.scale.set(half, 0.6, 1);
    } else cap.position.y = -50;
    // slices: appear at each chop, topple toward +z, then rest fanned out; two of them are
    // later carried up and nudged off the top shelf onto the snow
    S.slices.forEach((sl, i) => {
      const c = CUE.chop[i];
      if (tq < c) { sl.visible = false; return; }
      sl.visible = true;
      const [w, hgt] = sl.userData.size;
      const topple = ease.outBack(seg(tq, c + 0.02, c + 0.3)) * (PI / 2);
      const pivot = [hang[0] + 0.3 + i * 0.1, BOARD, POS.bladeZ + 0.11 + i * 0.16];
      const ox = 0, oy = w * Math.cos(topple) + 0.055 * Math.sin(topple), oz = w * Math.sin(topple) - 0.055 * Math.cos(topple);
      sl.position.set(pivot[0] + ox, pivot[1] + oy + i * 0.01, pivot[2] + oz);
      sl.rotation.set(topple, 0, PI / 2);
      if (i >= 2) toppingSlice(sl, i - 2, tq);
    });
  }
  // slices 2 and 3 → the top-shelf edge → the snow
  function toppingSlice(sl, j, tq) {
    if (tq < 30) return;
    const plop = CUE.slicePlop[j];
    const edge = [7.05 + j * 0.45, UP + 0.07, -1.55];
    const bp = bowlPos;
    mound.surface(0.42, -PI / 2 + (j ? 0.55 : -0.55), v3);
    const land = [bp.x + v3.x, v3.y + 0.06, bp.z + v3.z];
    if (tq < plop - 0.35) { sl.position.set(...edge); sl.rotation.set(PI / 2, 0, PI / 2 + j * 0.4); return; }
    if (tq < plop) { const u = seg(tq, plop - 0.35, plop); const p = arc(edge, land, u, 0.15); sl.position.set(...p); sl.rotation.set(PI / 2 + u * 1.2, u * 0.6, PI / 2 + j * 0.4); return; }
    sl.position.set(...land);
    sl.rotation.set(PI / 2 + 0.75 - 0.15 * bump(tq - plop, 0.2), 0.5 - j, PI / 2 + j * 0.4);
  }

  // ---------- mochi: on the plate, pushed off the edge, onto the snow ----------
  const MOCHI_HOME = S.mochi.map((m) => m.position.clone());
  function updateMochi(tq) {
    S.mochi.forEach((m, i) => {
      const push = [40.0, 40.35, 40.6][i], land = CUE.mochiBoing[i];
      const home = MOCHI_HOME[i];
      mound.surface(0.3, -PI / 2 + (i - 1) * 0.5, v3);
      const top = [bowlPos.x + v3.x, v3.y + 0.13, bowlPos.z + v3.z];
      if (tq < push) { m.position.copy(home); return; }
      const edge = [lerp(home.x, 7.4, 0.5), UP + 0.22, -1.42];
      if (tq < push + 0.25) { const u = seg(tq, push, push + 0.25); m.position.set(lerp(home.x, edge[0], u), UP + 0.22, lerp(home.z, edge[2], u)); m.rotation.x = u * 3; return; }
      if (tq < land) { const p = arc(edge, top, seg(tq, push + 0.25, land), 0.2); m.position.set(...p); m.rotation.x += 0.0; return; }
      const b = 0.12 * Math.abs(Math.sin((tq - land) * 14)) * Math.exp(-(tq - land) * 7);
      m.position.set(top[0], top[1] + b, top[2]);
      m.scale.set(1 + 0.2 * bump(tq - land, 0.12), 0.92 - 0.25 * bump(tq - land, 0.12), 1 + 0.2 * bump(tq - land, 0.12));
    });
  }

  // ---------- laptop screen ----------
  let screenKey = '';
  function drawScreen(state, tq) {
    const c = S.screenCanvas, g = c.getContext('2d'), w = c.width, h = c.height;
    g.fillStyle = '#211b22'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2d2530'; g.fillRect(0, 0, w, 40);
    for (const [i, col] of [[0, '#ff6b5e'], [1, '#ffc54d'], [2, '#5fd38a']]) { g.fillStyle = col; g.beginPath(); g.arc(24 + i * 26, 20, 8, 0, PI * 2); g.fill(); }
    g.font = '600 30px Menlo, monospace'; g.textBaseline = 'top';
    const line = (y, txt, col = '#f3e9dc') => { g.fillStyle = col; g.fillText(txt, 34, y); };
    // Clawd's sprite in the corner, 12 × 8 px
    const px = (x, y, s, rows, col) => { g.fillStyle = col; rows.forEach((r, j) => [...r].forEach((ch, k) => { if (ch === '#') g.fillRect(x + k * s, y + j * s, s, s); })); };
    const CLAWD = ['..########..', '..#.####.#..', '############', '############', '..########..', '..########..', '..#.#..#.#..', '..#.#..#.#..'];
    px(w - 140, 60, 9, CLAWD, '#d97757');
    if (state === 'work') {
      line(70, '$ npm test', '#9fd0ff');
      line(112, '  ✓ 42 passing', '#7fe0a0');
      line(154, '$ git push', '#9fd0ff');
      line(196, '  done for today ☀', '#ffd27a');
      line(260, '$ _', '#f3e9dc');
    } else {
      line(70, '› make kakigōri for four', '#ffd27a');
      const n = state === 'spawn3' ? 3 : state === 'spawn2' ? 2 : state === 'spawn1' ? 1 : 0;
      line(124, n ? '  spawning helpers…' : '  thinking…', '#9fd0ff');
      for (let i = 0; i < n; i++) line(170 + i * 42, `  ◆ helper ${i + 1}  ${['strawberry', 'mint', 'ice'][i]}`, '#f8a892');
      if (state === 'night') { line(124, '  ✓ kakigōri ×4', '#7fe0a0'); line(170, '  ✓ fireworks', '#7fe0a0'); }
    }
    S.screenTex.needsUpdate = true;
  }
  function updateLaptop(tq, t) {
    let state = 'work';
    if (tq >= CUE.keyTap) state = 'wake';
    for (let i = 0; i < 3; i++) if (tq >= CUE.spawn[i]) state = 'spawn' + (i + 1);
    if (tq > 57) state = 'night';
    if (state !== screenKey) { drawScreen(state, tq); screenKey = state; }
    const asleep = tq >= CUE.laptopSleep && tq < CUE.keyTap;
    let b = asleep ? lerp(1, 0.04, smooth(CUE.laptopSleep, CUE.laptopSleep + 0.5, tq)) : 1;
    if (tq >= CUE.keyTap) b = smooth(CUE.keyTap, CUE.keyTap + 0.15, tq);
    let flash = 0;
    for (const s of CUE.spawn) flash += 0.8 * Math.exp(-Math.max(0, t - s) * 9) * (t >= s ? 1 : 0);
    S.screenMat.color.setScalar(b * 1.05 + flash);
    // the screen's glow on what is near it
    LIGHT.uGlowPos.value[0].set(-12.2, 1.8, 1.0);
    LIGHT.uGlowCol.value[0].setRGB(0.35, 0.4, 0.5).multiplyScalar(b * (0.25 + flash * 0.8) * (t > 55 ? 2.0 : 1));
    LIGHT.uGlowRad.value[0] = 5.5;
    S.enterKey.position.y = 0.225 - 0.04 * bump(tq - CUE.keyTap, 0.25);
  }

  // ---------- the update ----------
  const actors = [[K0, poseK0], [K1, poseK1], [K2, poseK2], [K3, poseK3]];
  return {
    K0, H, mound, streams, bowlAt, crankAt, mouthAt, cradleAt,
    update(t) {
      // drawings on twos, counted from the first frame of the current shot, so every cut opens on a fresh drawing
      const s0 = SHOTS[shotIndexAt(t)][0];
      const tq = s0 + Math.floor((t - s0) * 12 + 1e-6) / 12;
      // bowl + mound
      const b = bowlAt(tq);
      S.bowlG.position.set(...b);
      bowlPos.set(...b);
      const fill = smooth(CUE.shaveFrom + 0.2, 30.5, tq), mh = 0.7 * smooth(30.4, 33.9, tq);
      mound.set(fill, mh);
      mound.mesh.visible = fill > 0.001;
      // syrup soak (on ones: liquid)
      const U = mound.U, top = mound.surface(0, 0, v4).y;
      U.uTopY.value = top;
      const soak = U.uSoakA.value.map((a, i) => { mound.surface(0.22, a, v4); return [v4.x, v4.y, v4.z]; });
      [[CUE.redFrom + 0.1, CUE.redTo + 0.25], [CUE.greenFrom + 0.1, CUE.greenTo + 0.35], [CUE.blueFrom + 0.1, CUE.blueTo + 0.35]].forEach(([a, e], i) => { U.uSoakD.value[i] = 1.15 * ease.out3(seg(t, a, e)); }); // the soak stops short of the rim: a white skirt of ice stays
      U.uGlowBack.value = track([[0, 0.8], [53, 1.0], [56, 0.15]], t);
      // streams
      streams.forEach((s, i) => {
        const [lv, from, to] = POUR[i];
        const th = cradleAt(i, tq);
        mouthAt(i, th, v3);
        const [x, y, z] = soak[i];
        v4.set(bowlPos.x + x, y + 0.02, bowlPos.z + z);
        const head = ease.in(seg(t, from, from + 0.16)), tail = ease.in(seg(t, to, to + 0.16));
        s.set(v3, v4, head, tail, 0.075 * (1 - 0.6 * tail));
      });
      // slicer, tray, crank, hatch, cradles
      S.slicer.rotation.z = armAt(tq);
      S.trayLever.rotation.x = leverAt(tq);
      const crack = tq >= CUE.trayCrack;
      S.trayGrid.position.y = crack ? 0.05 * bump(tq - CUE.trayCrack, 0.2) + 0.02 : 0;
      S.cubes.forEach((c, i) => {
        const pop = crack ? bump(tq - CUE.cubePop[i % 3], 0.25) : 0;
        c.position.y = 0.27 + (crack ? 0.04 : 0) + 0.18 * pop;
        c.rotation.set(crack ? 0.08 * Math.sin(i * 2.3) + 0.3 * pop : 0, crack ? 0.1 * Math.sin(i * 1.7) : 0, crack ? 0.06 * Math.cos(i * 3.1) : 0);
        c.visible = !(i === 4 && tq > 23.5);
      });
      S.crank.rotation.y = crankAt(tq);
      S.hatch.rotation.x = -1.1 * bump(tq - 26.62, 0.35);
      S.hatch.position.y = 3.07 + 0.12 * bump(tq - 26.62, 0.35);
      S.cradles.forEach((c, i) => { c.pivot.rotation.x = cradleAt(i, tq); });
      // berry, slices, mint leaf, mochi
      updateBerry(tq);
      updateMochi(tq);
      // the mint leaf: on the stem → tugged → snaps up → flutters → lands on helper 2
      const ml = S.mint, home = POS.mintLeaf;
      if (tq < CUE.mintSnap) {
        const tug = bump(tq - CUE.mintTug[0], 0.25) + bump(tq - CUE.mintTug[1], 0.25);
        ml.position.set(home[0], home[1] - 0.05 * tug, home[2] - 0.1 * tug);
        ml.rotation.set(-0.3 + 0.4 * tug, -0.7, 0.2, 'YXZ');
      } else if (tq < CUE.leafLand) {
        const u = seg(t, CUE.mintSnap, CUE.leafLand);
        K2.root.updateMatrixWorld(true);
        K2.top.getWorldPosition(v4);
        const up = 0.6 * Math.sin(Math.min(u * 4, 1) * PI / 2) * (1 - u);
        const sway = Math.sin(t * 5.2) * 0.22 * (1 - u * 0.5);
        ml.position.set(lerp(home[0], v4.x, u) + sway, lerp(home[1] + 0.3, v4.y + 0.02, ease.inOut(u)) + up, lerp(home[2], v4.z, u));
        ml.rotation.set(-0.2 + Math.sin(t * 5.2 + 1) * 0.6, -0.7 + t * 0.8, Math.cos(t * 5.2) * 0.4, 'YXZ');
      }
      // characters
      for (const [K, fn] of actors) K.pose(fn(tq, t));
      for (const K of [K0, ...H]) K.root.updateMatrixWorld(true);
      // the leaf hat rides on helper 2 once it lands
      if (tq >= CUE.leafLand) {
        K2.top.getWorldPosition(v4);
        K2.top.getWorldQuaternion(q);
        ml.position.copy(v4).add(new THREE.Vector3(0, 0.02, 0).applyQuaternion(q));
        ml.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0.6, 0.1)));
      }
      // the frost cap on helper 2
      const capOn = tq > CUE.frostLand && tq < CUE.shakeOff + 0.12;
      cap.visible = capOn;
      if (capOn) { const g = smooth(CUE.frostLand, 34.0, tq); cap.scale.set(0.35 + 0.65 * g, 0.15 + 0.85 * g, 0.35 + 0.65 * g); }
      // the carried ice cube
      const cc = S.carryCube;
      if (tq > 23.5 && tq < 26.76) {
        K0.top.getWorldPosition(v4);
        cc.position.set(v4.x, v4.y + 0.22, v4.z);
        cc.rotation.set(0, K0.root.rotation.y, 0);
      } else if (tq >= 26.76 && tq < 26.95) {
        const u = seg(tq, 26.76, 26.95);
        cc.position.set(4.8, lerp(3.55, 2.7, u * u), -0.15);
      } else cc.position.y = -50;
      // spoons: standing bowl-up in the cup until the ellipsis cut, then in each Clawd's right pincer
      S.spoons.forEach((sp, i) => {
        if (tq < 56.0) { sp.g.position.set(POS.spoons[0] + Math.cos(i * 1.6) * 0.12, 0.25, POS.spoons[2] + Math.sin(i * 1.6) * 0.12); sp.g.rotation.set(PI / 2 - 0.25 * Math.cos(i), 0, 0.2 * Math.sin(i * 2)); sp.scoop.visible = false; return; }
        const K = [K0, K1, K2, K3][i];
        K.gripR.getWorldPosition(v4);
        K.gripR.getWorldQuaternion(q);
        sp.g.position.copy(v4);
        sp.g.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(PI * 0.72, 0, 0)));
        sp.g.scale.setScalar(i === 0 ? 1 : 0.65);
        sp.scoop.visible = (tq > CUE.scoop[i] && tq < 59.4) || tq > 61.5;
      });
      updateLaptop(tq, t);
      const lit = smooth(55.4, 56.6, t);
      S.lanterns.forEach((L, i) => { L.lm.emissiveIntensity = lit * (0.85 + 0.08 * Math.sin(t * 3 + i)); });
      LIGHT.uGlowPos.value[1].set(6, 8.6, -2.2);
      LIGHT.uGlowCol.value[1].setRGB(1.0, 0.55, 0.32).multiplyScalar(0.4 * lit);
      LIGHT.uGlowRad.value[1] = 16;
      // wind chime + flag
      const F = S.furin;
      let ring = 0;
      for (const c of CUE.furinTing) ring += Math.exp(-Math.max(0, t - c + 0.08) * 3) * (t > c - 0.08 ? 1 : 0);
      F.sw.rotation.z = 0.05 * Math.sin(t * 1.9) + 0.02 * Math.sin(t * 4.3) + 0.04 * ring * Math.sin(t * 8);
      F.sw.rotation.x = 0.03 * Math.sin(t * 1.4 + 1);
      F.stripG.rotation.y = 0.5 * Math.sin(t * 1.1) + 0.3 * Math.sin(t * 2.7);
      F.stripG.rotation.x = 0.15 + 0.12 * Math.sin(t * 2.2);
      F.clap.position.x = 0.35 * ring * Math.sin(t * 9);
      const fp = S.flag.geometry.attributes.position, base = S.flagBase;
      for (let i = 0; i < fp.count; i++) {
        const x = base[i * 3] + 0.8;
        fp.setZ(i, Math.sin(x * 3.2 - t * 4.5) * 0.12 * x);
      }
      fp.needsUpdate = true;
      S.flag.geometry.computeVertexNormals();
    },
  };
}

const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// a lumpy drift of shaved ice that settles on a flat Clawd head (8 × 5 px top)
function snowCapGeo() {
  const g = new THREE.SphereGeometry(1, 40, 16, 0, PI * 2, 0, PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const lump = 1 + 0.08 * Math.sin(a * 5 + 1.3) + 0.05 * Math.sin(a * 11 + 0.4);
    p.setXYZ(i, x * 0.43 * lump, y * (0.11 + 0.04 * Math.sin(x * 9 + z * 7)) + 0.004, z * 0.27 * lump);
  }
  g.computeVertexNormals();
  return g;
}
