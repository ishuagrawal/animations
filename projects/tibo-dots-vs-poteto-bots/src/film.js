// THE LAST SPARK (v3) — the whole film as one scene. Builds every set and actor once; frame(t) poses
// everything for time t (pure function of t — frames can be rendered in any order).
import * as THREE from 'three';
import { FPS, DUR, SPB, CUE, SECTIONS, ringAt, ringGold, wt } from './timeline.js';
import { L as LAY, M } from './layout.js';
import { LIGHT, Ink } from './ink.js';
import { buildTerrain, heightAt } from './terrain.js';
import { buildSky } from './sky.js';
import { buildCloudSea } from './clouds.js';
import { loadChar } from './chars.js';
import { lauren, tibo, FINAL_C } from './leads.js';
import { buildCamera } from './camera.js';
import * as PR from './props.js';
import { interactFx, pressAt, popK } from './interact.js';
import { K, seg, sm, pulse, spring, arc, lerp3, routePos, lerpAngle } from './motion.js';
import { clamp, lerp, smooth, colorTrack, track, hash, TAU } from './kit.js';

const tryImport = async (p) => { try { return await import(p); } catch (e) { console.warn('[film] optional module missing:', p, e.message); return null; } };
const PI = Math.PI;
const ALT = LAY.altar.pos;
const V = new THREE.Vector3(), V2 = new THREE.Vector3();

export async function build({ scene }) {
  const terrain = buildTerrain(scene);
  const sky = buildSky(scene);
  const sea = buildCloudSea(scene);
  // ---------------- the leads and their props ----------------
  const Ln = await loadChar('lauren');
  const Tb = await loadChar('tibo');
  scene.add(Ln.root, Tb.root);
  const potato = PR.sweetPotato(0.3, 0.072);
  const potSteam = PR.steam();
  potato.add(potSteam); potSteam.position.set(-0.05, 0.035, 0.02); potSteam.scale.setScalar(0.9);
  const halfA = PR.sweetPotato(0.15, 0.07), halfB = PR.sweetPotato(0.15, 0.07);
  const stA = PR.steam(), stB = PR.steam();
  halfA.add(stA); halfB.add(stB);
  const crumb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 2), potato.userData.flesh.material);
  crumb.userData.line = 0.004;
  scene.add(potato, halfA, halfB, crumb);
  const button = PR.resetButton();
  scene.add(button);
  // ---------------- optional modules ----------------
  const mods = {
    arch: await tryImport('./arch.js'), nature: await tryImport('./nature.js'), crew: await tryImport('./crew.js'),
    fx: await tryImport('./fx.js'), dress: await tryImport('./dress.js'), crews: await tryImport('./crews.js'), curse: await tryImport('./curse.js'), toon: await tryImport('./toon.js'),
    muse: await tryImport('./muse.js'), temu: await tryImport('./temu.js'), claw: await tryImport('./openclaw.js'), clawd: await tryImport('./clawd.js'),
  };
  // ---------------- the Temu parcel, its peanuts, the torn flap ----------------
  const box = mods.temu ? mods.temu.temuBox() : new THREE.Group();
  const peanuts = mods.temu ? mods.temu.packingPeanuts(70) : null;
  const scrap = mods.temu ? mods.temu.cardboardScrap({ seed: 3 }) : new THREE.Group();
  scene.add(box, scrap); if (peanuts) scene.add(peanuts.root);
  // ---------------- the giant: Muse ----------------
  const MH = 32;
  const CL = [5, 26, 140];        // Muse risen: root (between its feet, wading in the cloud sea), faces −Z
  const muse = mods.muse ? mods.muse.makeMuse(MH) : null;
  if (muse) scene.add(muse.root);
  // ---------------- OpenClaw (the easter egg) ----------------
  const molty = mods.claw ? mods.claw.makeOpenClaw(7, { scale: 1.45, tag: true }) : null;
  if (molty) scene.add(molty.root);
  // ---------------- v5c: little Clawd (the Claude mascot, 1:1 from the sprite, crew scale: 0.41 × 0.27 m) ----------------
  const buddy = mods.clawd ? mods.clawd.makeClawd(0.034, { seed: 5 }) : null;
  if (buddy) { scene.add(buddy.root); buddy.root.visible = false; }
  const dress = mods.dress ? await mods.dress.buildDress(scene, mods) : null;
  const crews = mods.crews && mods.crew ? mods.crews.buildCrews(scene, mods.crew) : null;
  const curse = mods.curse ? mods.curse.buildCurse(scene) : null;
  try { await curse?.ready; } catch (e) {}
  try { await document.fonts.load('150px "Brush Script MT"'); await document.fonts.load('600 40px "Hiragino Mincho ProN"'); } catch (e) {}
  const fx = mods.fx ? mods.fx.buildFx(scene, mods) : null;
  const toon = mods.toon?.buildToon ? mods.toon.buildToon(scene) : null;
  const cam = buildCamera();
  window.__parts = { terrain, sky, sea, Ln, Tb, muse, potato, button, box, scrap, molty, mods, dress, crews, curse, fx, cam };

  // ---------------- time of day, the fake sunrise, and the curse ----------------
  const env = { top: new THREE.Color(), b0: new THREE.Color(), b1: new THREE.Color(), b2: new THREE.Color(), b3: new THREE.Color(), band: 1, sunDir: new THREE.Vector3(), sunSize: 520, tint: new THREE.Color(1, 1, 1), ribbons: 1 };
  const DAWN = 0, DAY = 15, DUSK0 = CUE.sunset - 7, DUSK = CUE.sunset - 3;
  const CUR0 = CUE.lift, CUR1 = CUE.turnTo;                        // the sky darkens as it stands and turns
  const RES0 = CUE.bloom + 0.6, RES1 = CUE.bloom + 3.6;            // the restoration wave passes the camera
  const ECL_DIR = [0.089, 0.467, 0.88];                            // the eclipse: right behind its head from the hero camera
  const _c = new THREE.Color();
  function curseAmt(t) { return sm(t, CUR0, CUR1) * (1 - sm(t, RES0, RES1)); }
  // the "sunrise": a pale white-gold horizon band and clear morning light, from the glow until the butt lifts
  function fakeAmt(t) { return sm(t, CUE.sunGlow, CUE.sunCrest + 1.5) * (1 - sm(t, CUE.lift, CUE.standFrom + 1.2)); }
  function timeOfDay(t) {
    colorTrack([[DAWN, 0x4f9fe0], [DAY, 0x1c99f5], [DUSK0, 0x1c99f5], [DUSK, 0x34305c]], t, env.top);
    colorTrack([[DAWN, 0x8cc4e8], [DAY, 0x3fa8f2], [DUSK0, 0x3fa8f2], [DUSK, 0x9a5a7c]], t, env.b0);
    colorTrack([[DAWN, 0xf2d6b0], [DAY, 0x83c8f2], [DUSK0, 0x83c8f2], [DUSK, 0xe0806c]], t, env.b1);
    colorTrack([[DAWN, 0xf4b98f], [DAY, 0xa9d8f2], [DUSK0, 0xa9d8f2], [DUSK, 0xf4a868]], t, env.b2);
    colorTrack([[DAWN, 0xf8e2c4], [DAY, 0xcfe6ee], [DUSK0, 0xcfe6ee], [DUSK, 0xf8d29a]], t, env.b3);
    env.band = track([[DAWN, 1.0], [DAY, 0.55], [DUSK0, 0.55], [DUSK, 1.5]], t);
    const sd = K([[0, [0.42, 0.05, 0.9]], [12, [0.45, 0.4, 0.78]], [DAY + 6, [0.5, 0.75, 0.42]], [DUSK0, [0.45, 0.72, 0.45]], [DUSK, [-0.3, 0.2, 0.93]]], t);
    env.sunDir.set(...sd).normalize();
    env.sunSize = track([[0, 560], [DAY, 380], [DUSK0, 380], [DUSK, 620]], t);
    colorTrack([[DAWN, 0xffcf9e], [10, 0xffe8cc], [DAY, 0xfff8ee], [DUSK0, 0xfff8ee], [DUSK, 0xffad73]], t, LIGHT.uSunCol.value);
    LIGHT.uSunCol.value.multiplyScalar(track([[0, 1.0], [DAY, 1.04], [DUSK, 1.02]], t));
    colorTrack([[DAWN, 0xc4bfe0], [DAY, 0xcfcad6], [DUSK0, 0xcfcad6], [DUSK, 0xb39ab0]], t, LIGHT.uShadeCol.value);
    // the real sun hides while the "sun" rises (and the curse holds it)
    env.sunSize *= 1 - sm(t, CUE.sunGlow - 1.0, CUE.sunGlow) * (1 - sm(t, RES0, RES1));
    // the fake sunrise: a pale, almost white morning horizon (it is cream plush, not fire), light from the front
    const f = fakeAmt(t);
    if (f > 0) {
      // v5: a warm peach dawn band, so the cream-white cheek reads against it (not white on white)
      env.b1.lerp(_c.set(0xf3d2b4), 0.6 * f); env.b2.lerp(_c.set(0xf6c39a), 0.75 * f); env.b3.lerp(_c.set(0xf9d6ae), 0.85 * f);
      env.band = lerp(env.band, 1.15, f);
      env.sunDir.lerp(V.set(0.12, 0.2, 0.97).normalize(), 0.7 * f).normalize();
      LIGHT.uSunCol.value.lerp(_c.setRGB(1.08, 1.0, 0.9), f);
    }
    // the curse: an ink-indigo sky with a blood horizon, the sun swapped for the eclipse behind its head,
    // the light from behind it (so everything facing us is in shade), the backdrop tinted
    const k = curseAmt(t);
    env.tint.setRGB(1, 1, 1);
    env.ribbons = 1 - Math.max(k, f);
    if (k > 0) {
      env.top.lerp(_c.set(0x15132b), k); env.b0.lerp(_c.set(0x24162c), k); env.b1.lerp(_c.set(0x4a1a22), k); env.b2.lerp(_c.set(0x7a2418), k); env.b3.lerp(_c.set(0xa83c22), k);
      env.band = lerp(env.band, 1.7, k);
      env.sunDir.lerp(V.set(...ECL_DIR).normalize(), k).normalize();
      env.tint.lerp(_c.setRGB(0.42, 0.33, 0.42), k);
      LIGHT.uSunCol.value.lerp(_c.setRGB(1.0, 0.62, 0.48), k);
      LIGHT.uShadeCol.value.lerp(_c.setRGB(0.5, 0.42, 0.58), k);
    }
    return env;
  }

  // ---------------- Muse ----------------
  // v5: the entrance is a sunrise that IS its butt. Bent double in the cloud sea with its back to the summit —
  // hips up, turned and rolled so ONE cheek rides highest and faces the fight camera almost square-on — that cheek
  // crests the cloud horizon behind the tug as a pale, softly glowing dome: a subtle "sun" (an actual angled,
  // close view of a plush cheek; no disc, no rays) that nobody notices. It keeps rising; the glow drains to fur;
  // at the lift the second cheek and the cleft clear the clouds — a giant plush BUTT; the fight stops dead. It
  // straightens up out of the clouds with its back to them, scratches its rear, and turns round (slowly,
  // enormous) to stand like a kaiju facing the summit. Its eyes stay "cute" until the silence.
  const ARM = { down: [0.12, 0.0], hang: [0.18, 0.1], wide: [1.25, 0.35], hold: [0.35, 1.55], held: [0.3, 1.7], scratch: [0.25, -1.05], yank: [1.4, 0.2], pain: [0.95, 0.55], flail: [1.15, 0.6], reach: [0.5, 1.1] };
  const mixA = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  // the fake-sun pose and its calibration (globalThis.__museFake = {...} overrides it for look-dev renders)
  // v5 (director: "make sure Muse is standing upright … just him standing straight up, with a butt cheek appearing
  // like the sun"): it stands STRAIGHT UP with its back to the summit, turned so its near cheek leads, wrapped to the
  // hips in a towering Ōkami cloud (the shroud, below) — so the only part of it that shows is that one cheek,
  // glowing pale under the cloud like a sun rising over the cloud sea. `back` = metres further out while it is the
  // "sun" (it wades in as it stands tall).
  // v5b: upright, back to the summit, turned 3/4 (yaw 0.45: facing away and to the left), drifting in from the left
  // (x/y/z: where it stands while it is the "cloud" — behind the fight, a little farther out and higher than CL, its
  // legs buried in a cloud bank, so only its cheeks rise out of the bank under the top of frame; it steps forward to
  // CL as it stands tall)
  // v5d: it does NOT move in — it is already standing there, perfectly still, from before the grab, painted like the
  // cloud tops around it (sunK `cloud`), so it reads as part of the cloudscape; the "sunrise" only warms it a little;
  // the first time it moves is the lift
  const FAKE0 = { pitch: 0, bend: 0, roll: 0, yaw: 0.3, hide: 0, x: -2.5, y: 27, z: 138, drift: 0, bankH: 0, shroud: 0, cloud: 0.95, lineK: 0.35 };
  const MUSE_IN = CUE.grab - 1.5;                        // already there (off-camera until the tug framing)
  let CHEEK0 = [0, 0, 0], CHEEK1 = [0, 0, 0];   // cheek tops at root y = 0 in the fake pose
  const CAMF = [0.4, 39.0, 111.4];               // the fight camera (roughly), for picking the near cheek
  // the shroud: a cloud wrapped round its whole body (root space) — puffs on a shell just outside the plush, from the
  // cloud sea up over its hood — with one round window where the near cheek peeks out (the "sun"); rebuilt by
  // fakeCal once the near cheek is known
  const shroud = new THREE.Group(); shroud.name = 'museShroud';
  if (muse) muse.root.add(shroud);
  // (the cloud sea's own material, so the shroud reads as a cumulus towering out of the cloud sea)
  const shroudMat = Ink(0xf8f6f0, { shade: 0xc7c4ee, shadeAmt: 0.7, rag: 0.5, texAmt: 0.05, texScale: 0.05, selfLit: 0.08, castInk: 0.25, line: 0.3, soft: 0.06 });
  const puffG = new THREE.SphereGeometry(1, 32, 20);
  function shroudPuff(p, r, dir) {
    const m = new THREE.Mesh(puffG, shroudMat);
    m.position.copy(p).multiplyScalar(MH);
    m.scale.set(r * 1.2 * MH, r * 0.88 * MH, r * MH);
    m.userData.line = 0.3; m.userData.home = m.position.clone(); m.userData.dir = dir; m.userData.s0 = m.scale.clone();
    m.castShadow = m.receiveShadow = false; m.frustumCulled = false;
    shroud.add(m);
  }
  // the camera's direction in root space (the fight camera, at the fake-sun pose's yaw) — for the window
  const camDirRoot = () => {
    const d = new THREE.Vector3(CAMF[0] - CL[0], CAMF[1] - 30, CAMF[2] - (CL[2] + (FAKE.back ?? 0))).normalize();
    return d.applyAxisAngle(new THREE.Vector3(0, 1, 0), -(FAKE.yaw ?? 0));
  };
  function buildShroud(cheekSide) {
    shroud.clear();
    if (!muse) return;
    const R = (k) => hash(k * 12.9898 + 4.1);
    // the near cheek's outer face (unit space) and the line of sight out of it to the camera: no puffs along it
    const C = new THREE.Vector3(cheekSide * 0.112, 0.33, -0.3), D = camDirRoot();
    const inWindow = (p, r) => { const q = p.clone().sub(C), along = q.dot(D); if (along < -0.05) return false; return q.addScaledVector(D, -along).length() < 0.15 + r * 0.6; };
    // a cumulus: puffs over an ellipsoid wider than the body (centre y 0.64, radii 0.6 × 0.46 × 0.5), from the
    // cloud sea up over its hood, bigger puffs toward the top
    const E = { cy: 0.64, rx: 0.6, ry: 0.46, rz: 0.5 };
    let k = 0;
    for (let row = 0; row < 12; row++) {
      const v = -0.95 + row * (1.9 / 11), y = E.cy + v * E.ry;
      if (y < 0.12) continue;
      const ring = Math.sqrt(Math.max(0.04, 1 - v * v));
      const n = Math.max(4, Math.round(17 * ring));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + row * 0.9 + R(k) * 0.35;
        const p = new THREE.Vector3(Math.sin(a) * E.rx * ring, y + (R(k + 1) - 0.5) * 0.04, -0.05 + Math.cos(a) * E.rz * ring);
        const r = (0.1 + 0.06 * R(k + 2)) * (0.85 + 0.5 * smooth(0.3, 1.05, y));
        k += 3;
        if (inWindow(p, r)) continue;
        shroudPuff(p, r, new THREE.Vector3(Math.sin(a), 0.35 + 0.4 * R(k + 4) + 0.5 * v, Math.cos(a)).normalize());
      }
    }
    // the billowing crown
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.4;
      shroudPuff(new THREE.Vector3(Math.sin(a) * 0.3, 1.04 + 0.04 * R(950 + i), -0.05 + Math.cos(a) * 0.24), 0.15 + 0.05 * R(900 + i), new THREE.Vector3(Math.sin(a), 1.2, Math.cos(a)).normalize());
    }
  }
  // the cheek nearest the fight camera is "the sun" (upright, both cheeks are the same height)
  const highCheek = () => (Math.hypot(CHEEK0[0] - CAMF[0], CHEEK0[2] - CAMF[2]) <= Math.hypot(CHEEK1[0] - CAMF[0], CHEEK1[2] - CAMF[2]) ? 0 : 1);
  let fakeKey = null, FAKE = FAKE0;
  const CHEEK_R = 0.145 * MH;
  function fakeCal() {
    const o = globalThis.__museFake ?? null, k = o ? JSON.stringify(o) : '';
    if (k === fakeKey) return;
    fakeKey = k; FAKE = { ...FAKE0, ...(o ?? {}) };
    if (!muse) return;
    muse.pose({ pos: [CL[0], 0, CL[2]], yaw: FAKE.yaw, pitch: FAKE.pitch, bend: FAKE.bend, roll: FAKE.roll });
    muse.root.updateMatrixWorld(true);
    const top = (i) => (muse.cheekTop ? muse.cheekTop(i) : muse.cheekWorld(i)).toArray();
    CHEEK0 = top(0); CHEEK1 = top(1);
    if (FAKE.shroud) buildShroud(highCheek() === 0 ? -1 : 1); else shroud.clear();
  }
  fakeCal();
  // the higher cheek's top height over the morning: hidden → cresting → fully up
  const sunTopY = (t) => { const h = FAKE.top ?? [36.8, 39.6, 47.5, 48.8]; return K([[CUE.sunGlow, h[0]], [CUE.sunCrest, h[1]], [CUE.sunFull, h[2], 'out'], [CUE.lift, h[3]]], t); };
  const hiddenAt = (t) => (FAKE.hide ?? 0) * (1 - sm(t, CUE.lift, CUE.lift + 0.55));
  // the glow: a pale morning "sun", fading to plain fur as it climbs (subtle all along), gone after the lift
  const sunGlowK = (t) => (FAKE.cloud ?? 0.9) * (1 - sm(t, CUE.lift, CUE.lift + 1.4));
  // the swell before it explodes: accelerating (0 → 1 at the explosion)
  const SWELL = (t) => { const u = clamp((t - CUE.swellFrom) / (CUE.shatter - CUE.swellFrom)); return u * u * (1.6 - 0.6 * u); };
  const SHATTER_SEC = CUE.catch - CUE.shatter;
  const shatterU = (t) => clamp((t - CUE.shatter) / SHATTER_SEC);
  const SPRING = (x, k = 7, w = 10) => (x <= 0 ? 0 : 1 - Math.exp(-k * x) * Math.cos(w * x));
  function museAt(t) {
    const P = { pos: [CL[0], -90, CL[2]], yaw: 0, pitch: 0, bend: 0, roll: 0, sy: 1, armL: ARM.down, armR: ARM.down, eye: 'normal', mouth: 'smile', blink: 0, look: [0, 0], blush: 1, glint: 0, rim: 0, dark: 0, sunK: 0, grey: 0, seam: 0, hold: null, shatter: 0 };
    if (t < MUSE_IN - 0.05) return P;
    fakeCal();
    // ---- v5b: the "cloud" — it stands upright in the cloud sea with its back to the summit (3/4 from behind, as in the
    //      director's reference), and drifts in from the left behind the fight like a cloud; the fight camera looks
    //      down at the tug, so beyond the cliff edge only its bottom shows: its butt, softly lit by the dawn ----
    const tu0 = sm(t, CUE.turnFrom, CUE.turnTo);
    // (a little higher than its mark while it is the "cloud", so its cheeks — not its back — fill the strip of sky the
    // fight camera sees over the cliff edge; it settles into the cloud sea as it stands tall)
    // it rises behind the cliff edge like the sun (the cliff hides all but the top of its near cheek), then, as it
    // stands tall, it steps back out to its mark
    const stp = sm(t, CUE.lift + 0.2, CUE.standTo - 0.5);
    // it drifts in from frame-right like a slow cloud, at cheek height (the frame's top edge and the cliff edge crop
    // all but its near cheek), and settles behind the fight as the "sun" comes up
    const dr = (FAKE.drift ?? 0) * (1 - sm(t, MUSE_IN, CUE.sunFull));
    P.pos = [lerp((FAKE.x ?? CL[0]) + dr, CL[0], stp), lerp(FAKE.y ?? CL[1], CL[1], stp), lerp(FAKE.z ?? CL[2], CL[2], stp)];
    P.yaw = FAKE.yaw;
    P.sunK = sunGlowK(t);
    // painted like the cloud tops: white where it faces us, lavender toward its edges; no sun corona
    P.sunA = FAKE.sunA ?? [0.93, 0.91, 0.88]; P.sunB = FAKE.sunB ?? [0.7, 0.68, 0.88]; P.corona = 0;
    P.lineK = lerp(FAKE.lineK ?? 1, 1, sm(t, CUE.lift, CUE.lift + 1.2));
    // its stubby arms folded in front of its belly while it is the "cloud" (hidden behind it); down as it stands
    const fa = sm(t, CUE.standFrom + 0.5, CUE.standTo);
    P.armL = mixA([0.12, 1.45], ARM.hang, fa); P.armR = mixA([0.12, 1.45], ARM.hang, fa);
    P.eye = 'closed';
    P.sy = 1;   // dead still (it is a cloud) until the lift
    // ---- the lift: the "cloud" wobbles — a big jiggle of the butt (the fight stops dead); it settles, stands tall ----
    const jig = t > CUE.lift ? Math.exp(-(t - CUE.lift) / 0.55) : 0;
    P.sy -= 0.045 * jig * Math.cos((t - CUE.lift) * 17);
    P.roll = 0.04 * jig * Math.sin((t - CUE.lift) * 13);
    const st = sm(t, CUE.standFrom, CUE.standTo);
    P.rim = 0.6 * st;
    P.sy = Math.max(P.sy, 1 + 0.025 * pulse(t, CUE.standFrom, CUE.standFrom + 1.2, CUE.standTo));
    // ---- a scratch of the rear (right paw behind), then the slow 180° turn round to face the summit ----
    if (t > CUE.standTo - 0.3) {
      const sc = pulse(t, CUE.scratch - 0.2, CUE.scratch + 0.1, CUE.turnFrom + 0.1);
      P.armR = mixA(ARM.hang, ARM.scratch, sc);
      P.armR = [P.armR[0] + 0.12 * Math.sin(t * 22) * sc, P.armR[1] + 0.08 * Math.sin(t * 22) * sc];
      P.roll = 0.03 * Math.sin(t * 11) * sc;
    }
    const tu = tu0;
    P.yaw = lerp(P.yaw, PI, tu);
    // arms swing a touch with the turn; it settles with a little bounce
    P.armL = mixA(P.armL, [0.3, 0.15], pulse(t, CUE.turnFrom, CUE.turnFrom + 1.2, CUE.turnTo + 0.4));
    P.armR = mixA(P.armR, [0.3, 0.15], pulse(t, CUE.turnFrom + 0.2, CUE.turnFrom + 1.4, CUE.turnTo + 0.4));
    P.sy = Math.max(P.sy, 1 + 0.02 * pulse(t, CUE.turnTo - 0.1, CUE.turnTo + 0.15, CUE.turnTo + 0.7));
    if (t > CUE.turnFrom) P.eye = 'normal';
    P.dark = 0.35 * sm(t, CUE.standFrom + 1, CUE.turnTo);
    P.rim = Math.max(P.rim, sm(t, CUE.turnFrom, CUE.turnTo));
    // ---- the eyes: cute → a cold glint, a slow blink → the grin, menace ----
    P.look = [0, lerp(0, -0.55, sm(t, CUE.turnTo, CUE.silence))];
    P.glint = t < CUE.glintEye ? 0 : Math.min(1, (t - CUE.glintEye) / 0.12) * Math.exp(-Math.max(0, t - CUE.glintEye - 0.12) / 0.45);
    const bk = t - CUE.blinkEye;
    P.blink = bk < 0 ? 0 : bk < 0.18 ? bk / 0.18 : bk < 0.28 ? 1 : bk < 0.5 ? 1 - (bk - 0.28) / 0.22 : 0;
    if (t > CUE.grin) { P.eye = 'menace'; P.mouth = 'grin'; }
    // ---- the roar: the stubby arms open wide (a hug for the whole world) ----
    const roar = sm(t, CUE.armsOpen, CUE.armsOpen + 1.3);
    if (roar > 0) { P.armL = mixA(P.armL, ARM.wide, roar); P.armR = mixA(P.armR, ARM.wide, roar); P.pitch = -0.04 * pulse(t, CUE.armsOpen, CUE.armsOpen + 0.8, CUE.armsOpen + 2.4); }
    // ---- the theft: the right paw comes round in front of its chest; the Spark floats into it ----
    const reach = sm(t, CUE.reach - 0.3, CUE.tear + 0.9);
    if (reach > 0) {
      P.armR = mixA(P.armR, mixA(ARM.hold, ARM.held, sm(t, CUE.held - 0.3, CUE.held + 0.2)), reach);
      P.armL = mixA(P.armL, [0.5, 0.5], sm(t, CUE.held, CUE.held + 1.6));
      P.hold = 'R';
      P.look = [-0.35, -0.2];
    }
    P.sy = Math.max(P.sy, 1 + 0.025 * pulse(t, CUE.drain - 0.1, CUE.drain + 0.05, CUE.drain + 0.6));
    if (t > CUE.swallow && t < CUE.swallow + 0.8) P.eye = 'wide';
    if (t > CUE.knees) P.look = [-0.1, -0.7];
    if (t > CUE.place - 0.5) P.look = [0, -0.9];
    // ---- THE SLAM (frozen until the boom) → the ring flies → locks round its belly, spinning backwards →
    //      the Spark is yanked out of its paw → grey spreads from the ring → gold through the seams → the topple ----
    if (t >= CUE.slamBig) {
      P.eye = t < CUE.crackFrom ? 'wide' : t < CUE.swellFrom ? 'sad' : 'wide';
      P.mouth = t < CUE.crackFrom ? 'o' : 'wobble';
      P.hold = t < CUE.sparkYank ? 'R' : null;
      P.look = [lerp(0, -0.4, sm(t, CUE.ringFly, CUE.ringLock)), lerp(-0.9, -0.1, sm(t, CUE.ringFly, CUE.ringLock - 0.3))];
      const shud = pulse(t, CUE.ringLock, CUE.ringLock + 0.06, CUE.ringLock + 0.9);
      // v5: the strike knocks the wind out of it — a hard squash, a rock back, a wobble
      const hit = t > CUE.ringLock ? Math.exp(-(t - CUE.ringLock) / 0.25) * Math.cos((t - CUE.ringLock) * 18) : 0;
      P.sy = 1 - 0.035 * shud - 0.07 * hit;
      P.roll = 0.018 * shud * Math.sin(t * 47);
      P.dark = lerp(0.35, 0.2, sm(t, CUE.ringLock, CUE.ringLock + 0.6));
      P.rim = 1 - sm(t, CUE.greyFrom, CUE.greyFrom + 2);
      const yk = SPRING(t - CUE.sparkYank);
      if (t >= CUE.sparkYank) P.armR = mixA(ARM.held, ARM.yank, yk);
      const pain = sm(t, CUE.sparkYank + 0.6, CUE.crackFrom + 0.6);
      P.armR = mixA(P.armR, ARM.pain, pain * 0.6);
      P.armL = mixA(P.armL, ARM.pain, pain);
      P.pitch = -0.035 * pulse(t, CUE.sparkYank, CUE.sparkYank + 0.15, CUE.sparkYank + 1.2) - 0.07 * pulse(t, CUE.ringLock, CUE.ringLock + 0.08, CUE.ringLock + 0.8);
      if (t > CUE.ringLock && t < CUE.ringLock + 0.7) { P.eye = 'squeeze'; P.mouth = 'o'; }
      const B = beltOf(P);
      P.greyFrom = B.c; P.greyPlane = B.n; P.greyR = 18;
      P.grey = sm(t, CUE.greyFrom, CUE.greyFrom + 2.7);
      P.seam = sm(t, CUE.crackFrom, CUE.crackFrom + 2.0);
      // it swells up, trembling harder and harder, arms flailing, the seams blazing — then EXPLODES
      const f = SWELL(Math.min(t, CUE.shatter));
      if (f > 0) {
        P.swell = 0.2 * f;
        const tr = 0.12 + 0.55 * f * f;
        P.pos = [CL[0] + tr * Math.sin(t * 37), CL[1] + tr * 0.5 * Math.sin(t * 43 + 1), CL[2]];
        P.roll = 0.02 * f * Math.sin(t * 31);
        P.armL = mixA(P.armL, ARM.flail, smooth(0, 0.5, f)); P.armR = mixA(P.armR, ARM.flail, smooth(0, 0.5, f));
        P.armL = [P.armL[0] + 0.15 * f * Math.sin(t * 19), P.armL[1]]; P.armR = [P.armR[0] + 0.15 * f * Math.sin(t * 21 + 1), P.armR[1]];
        P.look = [0.25 * Math.sin(t * 9) * f, lerp(P.look[1], 0.2, f)];
        P.mouth = 'o';
        P.seam = Math.max(P.seam, f);
      }
      // the explosion: the plush goes in one frame, its puffs blast out and hang, then pop into petals
      // (the root stays still at its swollen size)
      P.shatter = shatterU(t);
      P.shatterMode = 'explode'; P.shatterToward = [0, 39, 112]; P.shatterSec = SHATTER_SEC;
    }
    if (t > CUE.catch + 0.5) P.pos[1] = -90;
    return P;
  }
  // the belt round its belly for a given pose (the ring locks here), tilted toward the summit so it reads as
  // a ring from the summit side
  function beltOf(P) {
    if (!muse) return { c: [CL[0], 40, CL[2]], n: [0, 1, 0], r: 12 };
    muse.pose(P); muse.root.updateMatrixWorld(true);
    const b = muse.belt();
    const n = new THREE.Vector3(...(b.n.toArray ? b.n.toArray() : b.n));
    const side = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), P.yaw ?? PI);
    n.applyAxisAngle(side, -0.25);
    const c = b.c.toArray ? b.c.toArray() : b.c;
    return { c, n: n.toArray(), r: (b.r ?? 12) * 1.08 };
  }
  // ---- the Spark's way home (dress.js: w.clawd.sparkHome) ----
  const HOVER = [ALT[0], ALT[1] + 3.2, ALT[2] + 0.2];
  const SPARK_FROM = (() => { if (!muse) return [CL[0], 44, CL[2] - 8]; muse.pose(museAt(CUE.sparkYank - 0.001)); muse.root.updateMatrixWorld(true); const g = muse.gripR.getWorldPosition(new THREE.Vector3()).toArray(); muse.pose(museAt(0)); return g; })();
  const sparkHome = (t) => {
    if (t < CUE.sparkYank) return null;
    const u = smooth(0, 1, clamp((t - CUE.sparkYank) / 1.5));
    const a = SPARK_FROM, d = HOVER, b = [a[0] - 1, a[1] + 5, a[2] - 3], c = [d[0] + 0.5, d[1] + 5, d[2] + 4];
    const v = 1 - u, out = [0, 0, 0];
    for (let i = 0; i < 3; i++) out[i] = v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i];
    out[1] += 0.1 * Math.sin(t * 2.2) * smooth(0.8, 1, u);
    return out;
  };
  const giant = { sparkHome };

  // ---------------- props ----------------
  const hand = (C, side) => C.boneWorld('hand' + side, new THREE.Vector3());
  const fwdOf = (C) => new THREE.Vector3(Math.sin(C.root.rotation.y), 0, Math.cos(C.root.rotation.y));
  function placeProps(t, Ls, Ts) {
    // ---- the reset button (first: the potato may sit on it) ----
    const B = button.userData;
    if (Ts.button === 'altar') {
      const a = hand(Ln, 'L'), b = hand(Tb, 'R');
      button.position.copy(a.add(b).multiplyScalar(0.5)); button.position.y += 0.01;
      button.rotation.set(0, PI, 0);
    } else if (Ts.button === 'belt') {
      const h = Tb.boneWorld('hips', new THREE.Vector3());
      const yaw = Tb.root.rotation.y;
      button.position.set(h.x + Math.cos(yaw) * 0.15, h.y - 0.08, h.z - Math.sin(yaw) * 0.15);
      button.rotation.set(0, yaw + PI / 2, 0.15);
    } else {
      const a = hand(Tb, 'L');
      if (Ts.button === 'handsBoth') a.add(hand(Tb, 'R')).multiplyScalar(0.5);
      button.position.copy(a).addScaledVector(fwdOf(Tb), 0.03); button.position.y += 0.015;
      button.rotation.set(0, Tb.root.rotation.y, 0);
    }
    const gold = ringGold(t);
    const feeble = t > CUE.powered + 0.4 && t < CUE.glance && Math.floor((t - CUE.powered) * 3.2) % 2 === 1;   // v5c
    B.set({ count: feeble ? 0 : ringAt(t), coverOpen: Ts.cover, press: Ts.press, glow: Ts.glow + (gold ? 0.5 : 0) });
    button.scale.setScalar(1 + 1.3 * popK(t));
    button.updateMatrixWorld(true);
    // ---- the potato ----
    const mode = Ls.potato;
    potato.visible = !['split', 'squashed'].includes(mode);
    halfA.visible = halfB.visible = mode === 'split';
    if (mode === 'hug' || mode === 'split') {
      const p = hand(Ln, 'L').add(hand(Ln, 'R')).multiplyScalar(0.5).addScaledVector(fwdOf(Ln), 0.04); p.y += 0.02;
      (mode === 'split' ? halfA : potato).position.copy(p);
      (mode === 'split' ? halfA : potato).rotation.set(0, Ln.root.rotation.y + PI / 2, 0.55);
    } else if (mode === 'arm' || mode === 'handL' || mode === 'raised') {
      const p = hand(Ln, 'L').addScaledVector(fwdOf(Ln), 0.035);
      if (mode === 'raised') p.y += 0.06;
      potato.position.copy(p);
      potato.rotation.set(0, Ln.root.rotation.y + PI / 2, mode === 'arm' ? 0.3 : mode === 'raised' ? 0.2 : 1.1);
    } else if (mode === 'ground') {
      potato.position.set(ALT[0] - 1.02, ALT[1] + 0.07, ALT[2] - 0.62);
      potato.rotation.set(0, 0.4, 0.55 - PI / 2);
    } else if (mode === 'tibo') {
      // set down on the button in his hands; it settles onto the dome over half a second
      button.updateMatrixWorld(true);
      const top = button.userData.dome.getWorldPosition(V);
      const tgt = top.clone(); tgt.y += 0.159 * 0.6 - 0.012;
      const k = sm(t, CUE.place - 0.05, CUE.place + 0.45);
      const from = hand(Ln, 'L').add(hand(Ln, 'R')).multiplyScalar(0.5);
      potato.position.copy(from.lerp(tgt, k));
      // laid on its side across the dome (as for the slam) — low, so it never hides his face in the close-up
      potato.rotation.set(0, lerp(Ln.root.rotation.y + PI / 2, PI / 2, k), 0.55 - (PI / 2) * k);
    } else if (mode === 'button') {
      button.updateMatrixWorld(true);
      const top = button.userData.dome.getWorldPosition(V);
      potato.position.copy(top); potato.position.y += 0.159 * 0.62 - 0.015 - 0.03 * sm(t, CUE.slamBig - 0.05, CUE.slamBig);
      potato.rotation.set(0, PI / 2, 0.55 - PI / 2);
    }
    const onBtn = mode === 'tibo' || mode === 'button';
    potato.scale.setScalar((onBtn ? lerp(1, 0.6, mode === 'tibo' ? sm(t, CUE.place - 0.05, CUE.place + 0.45) : 1) : 1) * (1 + 0.25 * Ls.glow + 0.12 * (mode === 'raised' ? 1 : 0) + (mode === 'button' ? 0.08 * Math.sin(t * 9) * sm(t, CUE.charge, CUE.slamBig) : 0)));
    potato.userData.flesh.material.userData.u && (potato.userData.flesh.material.userData.u.uSelfLit.value = 0.12 + 1.2 * Ls.glow + 0.5 * sm(t, CUE.lookPotato - 0.3, CUE.lookPotato + 0.6) * (t < CUE.slamBig + 0.3 ? 1 : 0) + (t > CUE.warmth && t < CUE.slamBig + 0.3 ? 0.5 : 0));
    if (mode === 'split') {
      const p = hand(Tb, 'L').add(hand(Tb, 'R')).multiplyScalar(0.5); p.y += 0.02;
      halfB.position.copy(p);
      halfB.rotation.set(0, Tb.root.rotation.y + PI / 2, 0.5);
    }
    potSteam.userData.update(t, Ls.steam * (mode === 'raised' ? 1.8 : 1));
    stA.userData.update(t, 0.8); stB.userData.update(t + 0.4, 0.8);
    // (v4: no crumb gag any more — she just eats the potato in his face)
    crumb.visible = false;
    // ---- the Temu parcel ----
    const bp = crews ? mods.crews.boxPose(t) : { pos: M.box.pos, yaw: M.box.yaw, vis: true };
    box.visible = bp.vis && t < CUE.go + 6;
    if (box.visible) {
      box.position.set(...bp.pos);
      box.rotation.set(0, bp.yaw, 0);
      // carried overhead: it rides on his hands (the palms under its bottom), then he lowers it
      if (t < CUE.boxDown) {
        // balanced on top of his head, porter-style (his face stays clear for the name card), hands steadying it
        const hd = Tb.boneWorld('head', new THREE.Vector3());
        const u = sm(t, CUE.boxDown - 0.7, CUE.boxDown - 0.02);
        box.position.set(lerp(hd.x, M.box.pos[0], u * u), lerp(hd.y + 0.375, M.box.pos[1], u * u), lerp(hd.z, M.box.pos[2], u * u));
      }
      // the shake before the pop: a buzzing jitter
      const sh = pulse(t, CUE.shake, CUE.shake + 0.15, CUE.gong) * (t < CUE.gong ? 1 : 0);
      if (sh > 0) { box.position.x += 0.012 * Math.sin(t * 97) * sh; box.position.z += 0.01 * Math.sin(t * 83) * sh; box.rotation.z = 0.04 * Math.sin(t * 61) * sh; box.position.y += 0.015 * Math.abs(Math.sin(t * 41)) * sh; }
      else box.rotation.z = 0;
      box.userData.set?.({
        flaps: 0, burst: clamp((t - CUE.gong) / 0.7), tape: seg(t, CUE.tapeRip, CUE.tapeRip + 0.5),
        squash: pulse(t, CUE.boxDown - 0.02, CUE.boxDown + 0.04, CUE.boxDown + 0.4) + 0.5 * pulse(t, CUE.gong - 0.02, CUE.gong + 0.04, CUE.gong + 0.4),
      });
    }
    if (peanuts) { peanuts.root.visible = t > CUE.gong - 0.1 && t < CUE.go + 6; if (peanuts.root.visible) peanuts.update(t, CUE.gong, [M.box.pos[0], 0.5, M.box.pos[2]], { ground: 0, power: 0.82, bias: [-0.4, -0.5] }); }
    // ---- the torn flap: flung out by the gong, picked up by poteto-bot, carried behind the rock ----
    scrap.visible = t > CUE.gong && t < CUE.costume;
    if (scrap.visible) {
      const land = [M.scrap[0], 0.012, M.scrap[2]];
      if (t < CUE.gong + 0.75) {
        const u = seg(t, CUE.gong, CUE.gong + 0.75);
        scrap.position.set(...arc([M.box.pos[0] - 0.2, 0.55, M.box.pos[2] - 0.1], land, 0.9, u));
        scrap.rotation.set(u * 9, u * 5, u * 3);
      } else if (t < CUE.scrapGrab + 0.35) {
        scrap.position.set(...land); scrap.rotation.set(-PI / 2, 0.4, 0);
      } else if (crews) {
        const S = crews.botState(0, t);
        scrap.position.set(S.pos[0], S.pos[1] + (S.lift ?? 0) + 0.36 * (S.squash ?? 1) + 0.04, S.pos[2]);
        scrap.rotation.set(-PI / 2 + 0.3, S.yaw ?? 0, 0.1 * Math.sin(t * 14));
        scrap.visible = S.vis !== false;
      }
    }
  }
  // v5c: Clawd joins her crew at sunset — up the summit path into the shot, a wave at her feet, then centre front:
  // arms up — the pulse that supercharges her bots; it springs up with them; and dives into the last brawl
  const CL_FROM = [-2.05, ALT[1], 113.2], CL_HI = [-0.74, ALT[1], 113.92], CL_VIA = [-1.12, ALT[1], 114.75], CL_BOT = [-0.8, ALT[1], 115.72];
  const yawTo3 = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);
  const walkTo = (P, a, b, t0, t1, t, rate = 6.5) => {
    const u = seg(t, t0, t1);
    P.pos = lerp3(a, b, smooth(0, 1, u)); P.yaw = yawTo3(a, b);
    P.legs = u < 1 ? (t - t0) * rate : 0;
    P.pos[1] += 0.013 * Math.abs(Math.sin((t - t0) * rate * PI)) * (u < 1 ? 1 : 0);
    return u;
  };
  function buddyAt(t) {
    if (!buddy || t < CUE.clawdIn - 0.05 || t > CUE.finalBrawl + 0.2) return null;
    const P = { pos: CL_HI.slice(), yaw: 0, eye: 'normal', cL: [0, 0, 0.1], cR: [0, 0, 0.1], legs: 0, sy: 1, look: [0, 0], rim: 0, rimCol: [2.4, 1.0, 0.45] };
    const atHer = yawTo3(CL_HI, [-0.42, 0, 114.38]);
    if (t < CUE.clawdHi) {
      walkTo(P, CL_FROM, CL_HI, CUE.clawdIn, CUE.clawdHi - 0.12, t);
      P.yaw = lerpAngle(P.yaw, atHer, sm(t, CUE.clawdHi - 0.4, CUE.clawdHi));
    } else if (t < CUE.clawdSee) {
      // looks up at her and waves (its right claw, a pixel-stepped wiggle)
      P.yaw = atHer; P.eye = 'happy'; P.look = [0, 0.6];
      const wv = Math.sin((t - CUE.clawdHi) * 12);
      P.cR = [0.85 + 0.15 * wv, 0.15, 0.3 + 0.3 * wv];
      P.sy = 1 + 0.04 * Math.sin((t - CUE.clawdHi) * 7);
    } else if (t < CUE.clawdGo) {
      // it turns and spots her bots asleep along the edge — a little startled hop
      P.yaw = lerpAngle(atHer, yawTo3(CL_HI, CL_BOT), sm(t, CUE.clawdSee, CUE.clawdSee + 0.25));
      P.eye = 'wide';
      const hp = seg(t, CUE.clawdSee + 0.05, CUE.clawdSee + 0.3);
      P.pos = CL_HI.slice(); P.pos[1] += 0.05 * Math.sin(PI * hp);
    } else if (t < CUE.clawdCharge) {
      // trots over to the end of their row (round her, not through her)
      const mid = (CUE.clawdGo + CUE.clawdCharge - 0.2) / 2;
      if (t < mid) walkTo(P, CL_HI, CL_VIA, CUE.clawdGo, mid, t, 8); else walkTo(P, CL_VIA, CL_BOT, mid, CUE.clawdCharge - 0.2, t, 8);
      P.eye = 'happy';
      if (t > CUE.clawdCharge - 0.35) P.yaw = lerpAngle(P.yaw, PI, sm(t, CUE.clawdCharge - 0.35, CUE.clawdCharge));
    } else if (t < CUE.lunge + 0.1) {
      // turns to us, plants its legs — it starts to glow, brighter and brighter — then ARMS UP; it stays up, quivering
      P.pos = CL_BOT.slice(); P.yaw = PI;
      const g = sm(t, CUE.clawdCharge, CUE.clawdUp);
      P.rim = 1.2 * g * (1 - 0.4 * sm(t, CUE.powered + 0.4, CUE.glance));
      P.crouch = 0.55 * g * (1 - sm(t, CUE.clawdUp, CUE.clawdUp + 0.1));
      const up = sm(t, CUE.clawdUp, CUE.clawdUp + 0.12);
      const q = 0.05 * Math.sin(t * 38) * g;
      P.cL = [lerp(0, 1.0, up) + q, 0, 0.5 * up]; P.cR = [lerp(0, 1.0, up) - q, 0, 0.5 * up];
      P.eye = t < CUE.powered ? 'squeeze' : 'happy';
      const hp = clamp((t - CUE.powered + 0.25) / 0.6);
      P.pos[1] += 0.18 * Math.sin(PI * hp) * (hp > 0 && hp < 1 ? 1 : 0);
      P.sy = 1 - 0.12 * P.crouch + 0.06 * Math.exp(-Math.max(0, t - CUE.clawdUp) * 6) * (t > CUE.clawdUp ? 1 : 0);
      if (t > CUE.glance) { P.eye = 'normal'; P.look = [-0.6, 0]; P.cL = [0.3, 0, 0.2]; P.cR = [0.3, 0, 0.2]; }
    } else {
      // into the brawl with everyone
      const u = seg(t, CUE.lunge + 0.1, CUE.finalBrawl);
      P.pos = arc(CL_BOT, [FINAL_C[0] - 0.1, ALT[1], FINAL_C[2] + 0.05], 0.5, u); P.yaw = PI; P.eye = 'squeeze';
      P.cL = [1.0, 0.3, 0.6]; P.cR = [1.0, 0.3, 0.6];
      if (u >= 1) return null;
    }
    return P;
  }
  // OpenClaw ("Molty"): fastest out of the gate, then overshadowed by everyone — a third racer nobody invited
  // at the start line; and at the very end it finally makes the summit, dives into the brawl and is punted out
  const MOL_Z0 = LAY.standL[2] - 0.1, MOL_LANE = 0.0;
  // v5: the unboxing — where it lands beside the box, its dash in front of the dots and her bots, and the grass by
  // her rock where it hides until the race
  const MOL_LAND = [1.55, 0, 2.72], MOL_HIDE = [-3.5, 0, 0.4];
  const MOL_PATH = [MOL_LAND, [1.25, 0, 1.62], [-0.5, 0, 1.42], [-2.05, 0, 0.98], MOL_HIDE];
  const MOL_CUM = MOL_PATH.reduce((a, p, i) => (i ? [...a, a[i - 1] + Math.hypot(p[0] - MOL_PATH[i - 1][0], p[2] - MOL_PATH[i - 1][2])] : [0]), []);
  function molDashAt(u) {
    const d = clamp(u) * MOL_CUM[MOL_CUM.length - 1];
    let i = 1; while (i < MOL_CUM.length - 1 && MOL_CUM[i] < d) i++;
    return lerp3(MOL_PATH[i - 1], MOL_PATH[i], clamp((d - MOL_CUM[i - 1]) / (MOL_CUM[i] - MOL_CUM[i - 1])));
  }
  const molZ = (t) => K([[CUE.go, MOL_Z0 + 0.2], [CUE.go + 0.2, MOL_Z0 + 0.9, 'in'], [CUE.go + 0.95, 7.8, 'lin'], [CUE.molPassed, 8.8, 'out']], t);
  function moltyAt(t) {
    if (!molty) return null;
    const P = { pos: [0, -50, 0], yaw: 0, t, eye: 'normal', look: [0, 0], shadow: 1 };
    let vis = false;
    // ---- v5: the FREE GIFT — the last thing out of the Temu parcel: it pops out, lands, looks round at all of
    //      them — and bolts across the clearing (in front of the dots and her bots) into the grass by her rock ----
    if (t > CUE.molPop - 0.05 && t < CUE.molHide) {
      vis = true;
      const top = [M.box.pos[0], 0.42, M.box.pos[2]], land = MOL_LAND;
      const tl = CUE.molPop + 0.42;
      if (t < tl) {
        const u = seg(t, CUE.molPop, tl);
        P.pos = arc(top, land, 0.6, u);
        P.yaw = PI + (1 - smooth(0, 1, u)) * TAU * 1.0;
        P.pitch = (1 - smooth(0.35, 0.95, u)) * 0.9;
        P.squash = lerp(1.15, 1, smooth(0, 0.6, u)); P.eye = 'wide';
        P.clawL = [1.1, 0.3, 0.8]; P.clawR = [1.1, 0.3, 0.8];
        P.shadow = smooth(0.4, 1, u);
      } else if (t < CUE.molDash) {
        // landed: a springy squash; it looks round — left, right, up at Tibo — and its eyes go wide
        const a = t - tl;
        P.pos = land.slice(); P.yaw = PI - 0.15;
        P.squash = 1 - 0.28 * Math.exp(-a * 9) * Math.cos(a * 24);
        P.look = [Math.sin(a * 9) * 0.9, 0.15 + 0.4 * sm(t, CUE.molDash - 0.2, CUE.molDash)];
        P.eye = a < 0.25 ? 'normal' : 'wide';
        P.clawL = [0.25, 0, 0.2]; P.clawR = [0.25, 0, 0.2];
      } else {
        // the bolt: legs a blur, low and leaning, a little hop every stride
        const u = seg(t, CUE.molDash, CUE.molHide);
        const sp = (u < 0.2 ? 2.5 * u * u : u - 0.1) / 0.9;
        const q = molDashAt(sp), q2 = molDashAt(Math.min(1, sp + 0.02));
        P.pos = [q[0], heightAt(q[0], q[2]), q[2]];
        P.yaw = Math.atan2(q2[0] - q[0], q2[2] - q[2]) || -PI / 2;
        P.lift = 0.045 * Math.abs(Math.sin(t * 30)); P.lean = 0.35; P.stretch = 0.12;
        P.eye = 'wide'; P.look = [0, 0.2];
        P.clawL = [0.15, -0.7, 0]; P.clawR = [0.15, -0.7, 0];
      }
    }
    // ---- the race: back out of the grass by her rock (where it hid), crouched at the line; GO; passed;
    //      flattened; left on its back ----
    if (t > CUE.molIn - 0.1 && t < CUE.molFlip + 3.0) {
      vis = true;
      const from = MOL_HIDE, line = [-0.12, 0, MOL_Z0 + 0.2];
      if (t < CUE.go) {
        const u = seg(t, CUE.molIn, CUE.molIn + 0.9);
        const p = lerp3(from, line, smooth(0, 1, u));
        P.pos = [p[0], heightAt(p[0], p[2]), p[2]];
        P.yaw = u < 1 ? Math.atan2(line[0] - from[0], line[2] - from[2]) : lerp(1.2, 0, sm(t, CUE.molIn + 0.9, CUE.molIn + 1.3));
        P.lift = u < 1 ? 0.04 * Math.abs(Math.sin(u * PI * 7)) : 0;
        P.eye = 'happy'; P.look = [0, 0.2];
        // v5: they glance down at it — it glares up at one, then the other, dead serious
        if (t > CUE.molGlance - 0.1) { P.eye = 'normal'; P.look = [Math.sin((t - CUE.molGlance) * 4.5) > 0 ? 0.7 : -0.7, 0.85]; P.squash = 1 + 0.04 * pulse(t, CUE.molGlance + 0.3, CUE.molGlance + 0.4, CUE.molGlance + 0.6); }
        // the crouch: low, leaning in, claws back, deadly serious
        const cr = sm(t, CUE.molCrouch, CUE.molCrouch + 0.3);
        P.squash = 1 - 0.18 * cr; P.lean = 0.25 * cr; P.clawL = [0.3 * cr, -0.6 * cr, 0]; P.clawR = [0.3 * cr, -0.6 * cr, 0];
        if (cr > 0.5) { P.eye = 'normal'; P.look = [0, 0.4]; }
      } else if (t < CUE.molFlip) {
        // GO: first off the line, legs a blur — then her bots blow past and spin it round; it trots on, puffed
        const z = molZ(t), p = routePos(z, lerp(-0.12, MOL_LANE, sm(t, CUE.go, CUE.go + 0.3)));
        P.pos = p; P.yaw = 0;
        const run = 1 - sm(t, CUE.molPassed - 0.2, CUE.molPassed + 0.2);
        P.lift = 0.05 * Math.abs(Math.sin(t * 34)) * run; P.lean = 0.3 * run; P.stretch = 0.15 * run;
        P.eye = 'happy'; P.look = [0, 0.3];
        const spin = seg(t, CUE.molPassed - 0.45, CUE.molPassed + 0.15);
        if (spin > 0 && spin < 1) { P.yaw = TAU * smooth(0, 1, spin); P.eye = 'wide'; }
        if (t > CUE.molPassed) { P.eye = 'sad'; P.look = [0, 0.5]; P.squash = 1 + 0.04 * Math.sin(t * 9); }   // panting
      } else {
        // the dots' slipstream: flipped tumbling off the trail into the grass — on its back, legs wiggling
        const z0 = molZ(CUE.molFlip), a = routePos(z0, MOL_LANE), b = routePos(z0 + 0.5, MOL_LANE + 1.0);
        const u = seg(t, CUE.molFlip, CUE.molFlip + 0.45);
        P.pos = u < 1 ? arc(a, b, 0.5, u) : b;
        P.yaw = 0.6 * u; P.pitch = -1.7 * smooth(0, 1, u); P.roll = TAU * smooth(0, 0.9, u);
        P.lift = u >= 1 ? 0.14 : 0; P.eye = u < 1 ? 'wide' : 'closed';
        P.clawL = [0.6 + 0.3 * Math.sin(t * 13), 0.4, 0.4]; P.clawR = [0.6 + 0.3 * Math.sin(t * 15 + 1), 0.4, 0.4];
        P.wobble = 2;
      }
    }
    // ---- the stinger: over the lip, panting; it spots the brawl and dives in — punted out onto its back ----
    if (t > CUE.claw - 0.4) {
      vis = true;
      const gx = -2.15, gz = 116.22, gy = heightAt(gx, gz);
      const lip = [gx, gy, gz], edge = [-0.85, heightAt(-0.85, 114.4), 114.4];
      const inC = [FINAL_C[0] - 0.2, FINAL_C[1] + 0.2, FINAL_C[2] + 0.1];
      const land = [-1.75, heightAt(-1.75, 113.6), 113.6];
      if (t < CUE.wave) {
        const up = sm(t, CUE.claw - 0.4, CUE.claw + 0.3);
        P.pos = [gx, lerp(gy - 0.5, gy, up), lerp(116.62, gz, up)];
        P.yaw = PI + 0.4; P.pitch = 0.15; P.eye = 'sad'; P.squash = 1 + 0.05 * Math.sin(t * 10); P.look = [0.4, 0.2];
      } else if (t < CUE.mLeap) {
        const u = seg(t, CUE.wave, CUE.mLeap);
        P.pos = lerp3(lip, edge, smooth(0, 1, u)); P.pos[1] = heightAt(P.pos[0], P.pos[2]);
        P.yaw = Math.atan2(edge[0] - lip[0], edge[2] - lip[2]);
        P.lift = 0.04 * Math.abs(Math.sin(u * PI * 8)); P.lean = 0.3; P.eye = 'happy';
        P.clawL = [0.9, 0.3, 1]; P.clawR = [0.9, 0.3, 1];
      } else if (t < CUE.mPunt) {
        const u = seg(t, CUE.mLeap, CUE.mLeap + 0.26);
        P.pos = arc(edge, inC, 0.45, u); P.yaw = Math.atan2(inC[0] - edge[0], inC[2] - edge[2]); P.eye = 'happy';
        P.clawL = [1.2, 0.5, 1]; P.clawR = [1.2, 0.5, 1];
        if (u >= 1) vis = false;                      // inside the cloud
      } else {
        // punted out — tumbling through the air toward us — splat, on its back; a petal settles on its belly
        const u = seg(t, CUE.mPunt, CUE.mLand);
        P.pos = u < 1 ? arc(inC, land, 0.95, u) : land;
        P.yaw = 0.5; P.pitch = u < 1 ? -TAU * 1.2 * smooth(0, 1, u) : -1.7; P.lift = u >= 1 ? 0.14 : 0;
        P.squash = 1 - 0.2 * pulse(t, CUE.mLand, CUE.mLand + 0.04, CUE.mLand + 0.25);
        P.eye = u < 1 ? 'wide' : t < CUE.petal + 0.15 ? 'closed' : 'sad';
        P.clawL = [0.6 + 0.3 * Math.sin(t * 13), 0.4, 0.4]; P.clawR = [0.6 + 0.3 * Math.sin(t * 15 + 1), 0.4, 0.4];
        P.wobble = 2; P.look = [0, 0.6];
      }
    }
    P.vis = vis;
    return P;
  }

  const fxBase = { lineK: 1, bloom: 0.25, paper: 1, bleed: 0.35 };
  return {
    DUR, FPS, SPB,
    marks: SECTIONS.map((s) => s[0]),
    frame(t) {
      const e = timeOfDay(t);
      const camAt = cam.at(t);
      LIGHT.uTime.value = wt(t);
      // ---- actors ----
      const Lr = lauren(t), Tr = tibo(t);
      {
        const dt = 1 / 30, a = lauren(Math.max(0, t - dt)).pose.pos, b = Lr.pose.pos;
        const vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt, vz = (b[2] - a[2]) / dt;
        const yaw = Lr.pose.yaw ?? 0;
        const fwd = vx * Math.sin(yaw) + vz * Math.cos(yaw), lat = vx * Math.cos(yaw) - vz * Math.sin(yaw);
        // the wind of the roar, the dots' rush past her and the bloom also blow her hair
        const gust = pulse(t, CUE.windWave, CUE.windWave + 0.4, CUE.windWave + 2.2) + 0.8 * pulse(t, CUE.bloom, CUE.bloom + 0.4, CUE.bloom + 2.0) + 0.9 * pulse(t, CUE.passL - 0.4, CUE.passL - 0.2, CUE.passL + 0.6);
        Lr.pose.hair = { flow: clamp(fwd / 5.5 + gust, -0.4, 1.4), lift: clamp(vy / 6, -1, 1.2), side: clamp(-lat / 4, -1, 1), fall: clamp(-vy / 8, 0, 1), t: wt(t) };
      }
      Ln.pose(Lr.pose); Tb.pose(Tr.pose);
      Ln.root.updateMatrixWorld(true); Tb.root.updateMatrixWorld(true);
      // ---- Muse ----
      const mp = museAt(t);
      let gab = null, gp = [CL[0], 44, CL[2] - 8], center = [CL[0], CL[1] + 16, CL[2]], fakeSun = null;
      if (muse) {
        if (t >= CUE.boom && t < CUE.catch) {
          muse.pose(museAt(CUE.boom - 0.01)); muse.root.updateMatrixWorld(true);
          gab = muse.gripL.getWorldPosition(V).add(muse.gripR.getWorldPosition(V2)).multiplyScalar(0.5).toArray();
        }
        muse.pose(mp);
        muse.root.visible = mp.pos[1] > -60;
        // v5: the cloud shroud round it while it is the "sun"; at the lift it bursts off its shoulders and
        // blows away in all directions (each swirl cloud flies out, tumbles and thins to nothing)
        shroud.visible = t > CUE.sunGlow - 1 && t < CUE.lift + 1.6;
        if (shroud.visible) {
          const u = seg(t, CUE.lift - 0.05, CUE.lift + 1.4);
          shroud.children.forEach((c, i) => {
            const d = Math.pow(u, 1.2) * (12 + 8 * hash(i * 3.3)), sc = 1 - smooth(0.2 + 0.3 * hash(i), 1, u);
            c.position.copy(c.userData.home).addScaledVector(c.userData.dir, d);
            const b = 1 + 0.03 * Math.sin(t * 0.9 + i * 1.7);      // a gentle boil while it is the "sun"
            c.scale.copy(c.userData.s0).multiplyScalar(Math.max(1e-3, sc * b * (1 + 0.3 * u)));
          });
        }
        muse.root.updateMatrixWorld(true);
        gp = muse.gripL.getWorldPosition(V).add(muse.gripR.getWorldPosition(V2)).multiplyScalar(0.5).toArray();
        center = [mp.pos[0], mp.pos[1] + MH * 0.52, mp.pos[2]];
        // the fake sun: pale rays behind the one cheek that clears the clouds
        if (mp.sunK > 0.01 && muse.root.visible) {
          // each cheek's centre: its top, one radius down (toward the root)
          // (where the cheek WILL be: the hidden plush's cheek, raised by what it is hidden by)
          const ctr = (i) => { const tp = muse.cheekWorld(i).toArray(); return [tp[0], tp[1], tp[2] + 0.0]; };
          const c0 = ctr(0), c1 = ctr(1), cp = camAt.p;
          const hi = Math.hypot(c0[0] - cp[0], c0[2] - cp[2]) <= Math.hypot(c1[0] - cp[0], c1[2] - cp[2]) ? 0 : 1;
          const k0 = 0;   // v5d: no halo — it is a cloud
          // v5: only a soft halo round the cheek (no disc, no flame rays — it is not a drawn sun)
          fakeSun = { p: hi === 0 ? c0 : c1, r: CHEEK_R, k: k0, rays: 0, disc: 0, p2: null, k2: 0 };
        }
      }
      placeProps(t, Lr.st, Tr.st);
      // ---- v5c: Clawd ----
      const bu = buddyAt(t);
      if (buddy) { buddy.root.visible = !!bu; if (bu) buddy.pose(bu); }
      // ---- OpenClaw ----
      const mo = moltyAt(t);
      if (molty) { molty.root.visible = !!(mo && mo.vis); if (molty.root.visible) molty.pose(mo); }
      // ---- the cloud sea: a bank hiding its back while it is the "sun"; the bulge as it stands; the splash ----
      let dist = null;
      if (t > CUE.sunGlow - 1 && t < CUE.catch + 3) {
        const stand = sm(t, CUE.standFrom, CUE.standTo) * (1 - sm(t, CUE.shatter, CUE.shatter + 1.2));
        // v5b: the cloud bank it wades in — it hides its legs while its cheeks pass for a cloud; it sinks as it stands
        const bankK = (FAKE.bankH ?? 0) > 0 ? sm(t, MUSE_IN - 0.5, MUSE_IN + 0.8) * (1 - sm(t, CUE.standFrom, CUE.standTo - 1.0)) : 0;
        dist = {
          c: new THREE.Vector3(mp.pos[0], 0, mp.pos[2] - 2), r: 22, lift: (2.0 + 3.5 * stand + 3.0 * bankK) * (1 - sm(t, CUE.shatter, CUE.shatter + 1.5)), push: 5 * stand + 2 * bankK, swell: 1, churn: 1,
          bank: bankK > 0.001 ? { c: [mp.pos[0], LAY.cloudSea.y, mp.pos[2] - 3], w: 34, d: 22, h: FAKE.bankH ?? 10.5, amt: bankK, flat: 0.35 } : null,
          vortex: { c: [CL[0], 24, CL[2] + 4], r: 75, amt: 0.022 * Math.max(0, wt(t) - CUE.lift) * (1 - sm(t, CUE.bloom, CUE.bloom + 3)), sink: 2.5 * sm(t, CUE.lift, CUE.standTo) * (1 - sm(t, CUE.splash, CUE.splash + 3)) },
          splash: t > CUE.splash ? { c: [CL[0], 24, CL[2] + 14], age: t - CUE.splash, r0: 18, speed: 15, h: 10, width: 12, spray: 1 } : null,
        };
      }
      sea.update(wt(t), dist);
      // ---- crews, set dressing, curse, fx ----
      const w = { Lr, Tr, Ln, Tb, clawd: giant, camAt, env: e, button, potato, clawdCenter: center, clawdRadius: MH * 0.5, clawdGrip: gp, clawdGripAtBoom: gab, fakeSun, boxPos: M.box.pos };
      w.crews = crews; w.press = pressAt(t);
      // v5: where the ring strikes — the front of its belly, toward the camera (for the strike burst and ドーン!)
      if (muse && t > CUE.ringLock - 0.2 && t < CUE.ringLock + 1.3) {
        const B = beltOf(mp), cp = camAt.p;
        const dx = cp[0] - B.c[0], dz = cp[2] - B.c[2], l = Math.hypot(dx, dz) || 1;
        w.museBelly = [B.c[0] + (dx / l) * B.r * 0.95, B.c[1] + 1.5, B.c[2] + (dz / l) * B.r * 0.95];
        muse.pose(mp); muse.root.updateMatrixWorld(true);
      }
      if (molty && molty.root.visible) w.molty = [mo.pos[0], mo.pos[1] + 0.45 + (mo.lift ?? 0), mo.pos[2]];
      w.moltyAt = moltyAt;
      if (bu) w.buddy = [bu.pos[0], bu.pos[1] + 0.3, bu.pos[2]];
      dress?.update?.(t, w);
      crews?.update?.(t, w);
      // the curse field (Ink): drains out from Muse as it stands; the drain pulse completes it; the
      // restoration front rolls out from the altar after the splash
      const k = curseAmt(t);
      LIGHT.uCurse.value = sm(t, CUR0, CUR1) * (1 - sm(t, RES1, RES1 + 2)) * (0.55 + 0.45 * sm(t, CUE.drain, CUE.drain + 1.5));
      LIGHT.uDrainC.value.set(CL[0], ALT[1], CL[2] - 12);
      LIGHT.uDrainR.value = lerp(0, 220, sm(t, CUE.standFrom, CUE.turnTo + 2));
      LIGHT.uRestC.value.set(ALT[0], ALT[1], ALT[2]);
      LIGHT.uRestR.value = t < CUE.bloom ? -10 : 1 + 34 * (t - CUE.bloom) + 6 * (t - CUE.bloom) ** 2;
      if (curse) {
        const camPos = camAt.p;
        const spill = 0;   // v5: it stands upright beside the summit (no cloud waterfalls pouring off it)
        curse.update(wt(t), {
          camPos,
          sky: Math.max(k, 0.9 * sm(t, CUE.lift + 0.5, CUE.standTo) * (1 - sm(t, RES0, RES1))), eclipse: sm(t, CUE.turnFrom - 0.6, CUE.turnTo) * (1 - sm(t, RES0, RES0 + 1.5)), sunDir: ECL_DIR, eclipseSize: 24, eclipseCover: 0.75 + 0.25 * sm(t, CUE.turnFrom, CUE.silence),
          mist: k * sm(t, CUE.standFrom, CUE.turnTo), mistC: [1, 38, 113], mistR: 30,
          blight: k, blightC: [CL[0], 38, 117], blightR: lerp(0, 40, sm(t, CUE.standFrom, CUE.drain + 1.5)),
          kanji: k * sm(t, CUE.braam, CUE.braam + 1.5),
          cranes: t - CUE.lift, craneFrom: [[-7, 21, 150], [13, 21, 156]],
          barrier: sm(t, CUE.card + 0.4, CUE.card + 2.4) * (1 - sm(t, CUE.bloom, CUE.bloom + 1.2)), barrierC: [CL[0] - 2, 38, 119], barrierR: 32, barrierH: 26,
          spill, spillAnchors: spill > 0 && muse ? muse.spillPoints().map((a) => ({ ...a, w: a.w ?? 4, v: [0, 2.6, 0] })) : [],
          bloomC: [ALT[0], ALT[1], ALT[2]], bloomR: t < CUE.bloom ? -1 : 34 * (t - CUE.bloom), flowers: t > CUE.bloom ? 1 : 0, petals: pulse(t, CUE.bloom, CUE.bloom + 1, CUE.sunset + 2),
          // the gold reset ring: out of the button on the altar, up and over, locked round its belly, rewinding
          ring: t >= CUE.ringFly && t < CUE.splash + 0.45 ? (() => {
            const B = beltOf(mp);
            if (muse) { muse.pose(mp); muse.root.updateMatrixWorld(true); }
            const dome = button.userData.dome ? button.userData.dome.getWorldPosition(new THREE.Vector3()).toArray() : [ALT[0], ALT[1] + 0.9, ALT[2]];
            const tl = Math.max(0, t - CUE.ringLock);
            const spin = t < CUE.ringLock ? 5 * (t - CUE.ringFly) : 5 * (CUE.ringLock - CUE.ringFly) - (2.2 * tl + 0.9 * tl * tl) / (1 + 0.12 * tl);
            return { amt: 1, from: dome, c: B.c, n: B.n, R: B.r, r0: 0.35, fly: clamp((t - CUE.ringFly) / (CUE.ringLock - CUE.ringFly)), lock: t < CUE.ringLock ? 0 : tl / 1.2, spin, flare: clamp((t - CUE.splash + 0.15) / 0.6) };
          })() : null,
          beacon: w.sparkPos && t > CUE.tear - 0.2 && t < CUE.catch + 1.2 ? { p: w.sparkPos, size: 0.12, amt: sm(t, CUE.tear - 0.2, CUE.tear + 0.6) * (1 - 0.3 * sm(t, CUE.sparkYank + 1.5, CUE.sparkYank + 2.5)) * (1 - sm(t, CUE.catch, CUE.catch + 1.2)) } : null,
        });
      }
      // the potato's warmth: a warm light on their faces from the gift to the slam (glow slot 1)
      const pw = Math.max(0.55 * sm(t, CUE.lookPotato - 0.3, CUE.lookPotato + 0.6), sm(t, CUE.place - 0.2, CUE.warmth + 0.4)) * (1 - sm(t, CUE.boom, CUE.boom + 1));
      if (pw > 0) {
        LIGHT.uGlowPos.value[1].copy(potato.getWorldPosition(V));
        LIGHT.uGlowCol.value[1].setRGB(1.0, 0.62, 0.3).multiplyScalar(0.8 * pw + 0.35 * pw * sm(t, CUE.relight, CUE.slamBig));
        LIGHT.uGlowRad.value[1] = 2.6;
      } else LIGHT.uGlowCol.value[1].setRGB(0, 0, 0);
      const fxs = fx?.update?.(t, w) ?? {};
      if (toon) toon.update(t, interactFx(t, w));
      // ---- the grade ----
      const fxo = { ...fxBase, hazeCol: e.b3.clone(), hazeLow: e.b3.clone().lerp(new THREE.Color(0xe8e2d4), 0.3), hazeStart: 25, hazeDen: 0.0045, hazeMax: track([[0, 0.75], [DUSK0, 0.75], [DUSK, 0.55]], t), ...fxs };
      const fk = fakeAmt(t);
      if (fk > 0) { fxo.gain = new THREE.Color(1, 1, 1).lerp(new THREE.Color(1.06, 0.97, 0.86), fk); fxo.bloom = Math.max(fxo.bloom ?? 0.25, 0.25 + 0.35 * fk); }
      if (k > 0) {
        fxo.sat = lerp(1.04, 0.82, k);
        fxo.vig = Math.max(fxo.vig ?? 0, 0.85 * k);
        fxo.gain = new THREE.Color(1, 1, 1).lerp(new THREE.Color(0.96, 0.86, 0.9), k);
        fxo.hazeCol = e.b3.clone().lerp(new THREE.Color(0x3a1c24), 0.6 * k);
        fxo.hazeLow = fxo.hazeCol.clone();
        fxo.hazeDen = lerp(0.0045, 0.009, k);
      }
      // the brush freeze: sepia parchment; out on the slam
      fxo.sepia = Math.max(fxo.sepia ?? 0, sm(t, CUE.freezeFrom, CUE.freezeFrom + 0.25) * (1 - sm(t, CUE.slamBig - 0.01, CUE.slamBig)));
      fxo.paper = 1 + 0.6 * (fxo.sepia ?? 0);
      const fz = fxo.sepia ?? 0;
      if (fz > 0) {
        fxo.expo = lerp(fxo.expo ?? 1, 1.9, fz);
        fxo.lift = new THREE.Color(0, 0, 0).lerp(new THREE.Color(0.32, 0.27, 0.2), fz);
        fxo.vig = lerp(fxo.vig ?? 0, 0.35, fz);
        fxo.sat = lerp(fxo.sat ?? 1.04, 1.0, fz);
      }
      // the gift: a little more light on the pair so the potato, the button and their faces read
      const gl = sm(t, CUE.lookPotato - 0.5, CUE.lookPotato + 0.8) * (1 - sm(t, CUE.charge + 1.0, CUE.freezeFrom));
      if (gl > 0) { fxo.expo = lerp(fxo.expo ?? 1, 1.3, gl); fxo.vig = Math.min(fxo.vig ?? 0, lerp(fxo.vig ?? 0, 0.45, gl)); }
      // the empty press: a dull suck-out (desaturate, darken) through the slump
      const em = pulse(t, CUE.emptyPress, CUE.emptyPress + 0.3, CUE.lookPotato + 0.2);
      if (em > 0) { fxo.sat = Math.min(fxo.sat ?? 1.04, lerp(1.04, 0.45, em)); fxo.vig = Math.max(fxo.vig ?? 0, 0.9 * em); }
      // v3: no fade-in — the first frame is the opening shot; fade out only at the very end
      fxo.fade = Math.max(fxo.fade ?? 0, sm(t, CUE.fadeOut, DUR - 0.05));
      // ---- camera shake: the gong, the giant standing up, the braam, the impact, the splash ----
      let sh = 0, fq = 9;
      sh += 0.03 * pulse(t, CUE.gong, CUE.gong + 0.04, CUE.gong + 0.5);
      sh += 0.04 * pulse(t, CUE.standFrom, CUE.standFrom + 1.5, CUE.standTo) + 0.03 * pulse(t, CUE.turnTo - 0.1, CUE.turnTo, CUE.turnTo + 0.8) + 0.06 * pulse(t, CUE.braam, CUE.braam + 0.05, CUE.braam + 1.2);
      sh += 0.14 * (t > CUE.slamBig ? Math.exp(-(t - CUE.slamBig) / 0.3) : 0) + 0.08 * pulse(t, CUE.splash - 0.1, CUE.splash, CUE.splash + 1.0);
      // v5: the boom kicks the camera, and the ring's strike on its belly jolts it hard
      sh += 0.1 * (t > CUE.boom ? Math.exp(-(t - CUE.boom) / 0.35) : 0) + 0.16 * (t > CUE.ringLock ? Math.exp(-(t - CUE.ringLock) / 0.3) : 0);
      const sp = camAt.p.slice(), stt = camAt.t.slice();
      if (sh > 0) { sp[0] += sh * 0.5 * Math.sin(t * fq * 1.3); sp[1] += sh * 0.5 * Math.sin(t * fq + 1); stt[0] += sh * Math.sin(t * fq * 0.9 + 2); stt[1] += sh * Math.sin(t * fq * 1.1); }
      const focus = t > CUE.sunGlow && t < CUE.sunset ? [ALT[0], ALT[1], ALT[2]] : Lr.pose.pos;
      const big = t > CUE.sunGlow && t < CUE.sunset;
      return {
        cam: { p: sp, t: stt, fov: camAt.fov * (1 - 0.09 * popK(t)), far: 6000 },
        sun: { dir: e.sunDir.toArray(), target: [focus[0], focus[1], focus[2]], half: big ? 34 : 14, dist: big ? 160 : 90 },
        fx: fxo,
      };
    },
    update(t, camera) { sky.update(t, camera, env); },
  };
}
