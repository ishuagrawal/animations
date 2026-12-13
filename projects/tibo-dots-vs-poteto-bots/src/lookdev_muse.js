// Look-dev for MUSE (muse.js), the giant plush villain, on the real summit set (terrain, sky, cloud sea, altar,
// the two leads for scale). t selects a view (floor(t)):
//   0 front at human height from the altar (risen at [5,26,140], yaw π)   1 three-quarter   2 face close-up
//   3 back view (yaw 0, facing away: the butt + cleft)   4 THE FAKE SUN: bent over far out, one cheek over the
//   cloud horizon, sunK 1, from the altar   5 the same at sunK 0.4 (mid-reveal)   6 expressions sheet
//   (menace / happy / closed / wide on four small Muses)   7 cursed + backlit: arms wide, the Spark held in the
//   right paw   8 defeat: grey 0.6 + seams 0.7 from the belt plane   9–11 shatter u = 0.2 / 0.5 / 0.8
import * as THREE from 'three';
import { LIGHT } from './ink.js';
import { L as LAY } from './layout.js';
import { buildTerrain, heightAt } from './terrain.js';
import { buildSky } from './sky.js';
import { buildCloudSea } from './clouds.js';
import { makeMuse } from './muse.js';
import { loadChar } from './chars.js';
import * as PZ from './poses.js';

const tryImport = async (p) => { try { return await import(p); } catch (e) { console.warn('[lookdev_muse] missing', p, e.message); return null; } };
export const MUSE_H = 32;
export const MUSE_POS = [5, 26, 140];
const ECL_DIR = [0.089, 0.467, 0.88];

export async function build({ scene }) {
  buildTerrain(scene);
  const sky = buildSky(scene);
  const sea = buildCloudSea(scene);
  const A = await tryImport('./arch.js');
  const N = await tryImport('./nature.js');
  const ALT = LAY.altar.pos;
  let spark = null;
  if (A) {
    const sp = LAY.shrine.pos;
    const shr = A.shrine(); shr.position.set(sp[0], heightAt(sp[0], sp[2]), sp[2]); shr.rotation.y = LAY.shrine.yaw; scene.add(shr);
    scene.add(A.summitFence());
    for (const [x, z, s] of [[-3.2, 104.2, 12], [3.0, 104.4, 13]]) { const l = A.stoneLantern({ seed: s }); l.position.set(x, heightAt(x, z), z); scene.add(l); }
    const alt = A.altar(); alt.position.set(...ALT); scene.add(alt);
    spark = A.spark({ light: 0 }); spark.root.position.set(ALT[0], ALT[1] + 0.95, ALT[2]); scene.add(spark.root);
  }
  let grass = null;
  if (N) {
    grass = N.grassField({ area: { x0: -16, x1: 16, z0: 96, z1: 116 }, density: 3.5, heightAt, avoid: (x, z) => Math.abs(x) < 1.25 || Math.hypot(x, z - 108.5) < 5.8 || z > 116.2, flowers: 0.0, seed: 5 });
    scene.add(grass.root);
  }
  const Ln = await loadChar('lauren');
  const Tb = await loadChar('tibo');
  scene.add(Ln.root, Tb.root);
  const t0 = performance.now();
  const muse = makeMuse(MUSE_H);
  const buildMs = performance.now() - t0;
  scene.add(muse.root);
  // four small Muses for the expression sheet (shared geometry)
  const minis = [0, 1, 2, 3].map(() => { const m = makeMuse(5.2); scene.add(m.root); return m; });
  console.warn(`[lookdev_muse] build ${buildMs.toFixed(0)} ms (geometry ${muse.stats.geoMs.toFixed(0)} ms) · verts ${muse.stats.verts} · tris ${muse.stats.tris} · puffs ${muse.stats.puffs}`);
  window.__muse = { muse, minis, sea, sky, buildMs };

  const env = { top: new THREE.Color(), b0: new THREE.Color(), b1: new THREE.Color(), b2: new THREE.Color(), b3: new THREE.Color(), band: 1, sunDir: new THREE.Vector3(), sunSize: 420 };
  const C = (h) => new THREE.Color(h);
  let mode = 'day';
  function grade(kind) {
    mode = kind;
    LIGHT.uRestR.value = -10;
    LIGHT.uCurse.value = 0;
    if (kind === 'curse') {
      env.top.set(0x14090e); env.b0.set(0x2a0e16); env.b1.set(0x5c1818); env.b2.set(0x8e2a18); env.b3.set(0xb8482a); env.band = 1.4; env.sunSize = 0;
      LIGHT.uSunCol.value.setRGB(1.05, 0.52, 0.36);
      LIGHT.uShadeCol.value.setRGB(0.42, 0.26, 0.32);
      LIGHT.uCurse.value = 1; LIGHT.uDrainC.value.set(0, 38, 116); LIGHT.uDrainR.value = 1e4;
      return { sat: 1.0, vig: 0.8, bloom: 0.5, thresh: 0.95, hazeCol: C(0x5a2620), hazeLow: C(0x7a3424), hazeStart: 24, hazeDen: 0.005, hazeMax: 0.5, gain: new THREE.Color(1.0, 0.95, 0.93), lift: new THREE.Color(0.012, 0.0, 0.01) };
    }
    if (kind === 'dawn') {
      // pre-dawn: indigo overhead, warm bands low in the east; the real sun is still below the clouds
      env.top.set(0x26306e); env.b0.set(0x4a4f8e); env.b1.set(0x9a6f9a); env.b2.set(0xe0907a); env.b3.set(0xf6c79a); env.band = 1.25; env.sunSize = 0;
      LIGHT.uSunCol.value.setRGB(1.0, 0.8, 0.66);
      LIGHT.uShadeCol.value.setRGB(0.55, 0.52, 0.7);
      return { sat: 1.02, vig: 0.4, bloom: 0.55, thresh: 0.9, hazeCol: C(0xc49a9a), hazeLow: C(0xe8b89a), hazeStart: 30, hazeDen: 0.004, hazeMax: 0.7 };
    }
    env.top.set(0x1c99f5); env.b0.set(0x3fa8f2); env.b1.set(0x83c8f2); env.b2.set(0xa9d8f2); env.b3.set(0xcfe6ee); env.band = 0.55; env.sunSize = 420;
    LIGHT.uSunCol.value.setRGB(1.04, 1.02, 0.98);
    LIGHT.uShadeCol.value.set(0xcfcad6);
    return { hazeCol: env.b3.clone(), hazeLow: env.b3.clone().lerp(C(0xe8e2d4), 0.3), hazeStart: 25, hazeDen: 0.0045, hazeMax: 0.75, bloom: 0.3 };
  }

  const MP = MUSE_POS;
  const risen = { pos: MP, yaw: Math.PI };
  const atAltar = { L: [-0.62, 115], T: [0.62, 115] };
  const fallen = { pos: [MP[0], 20, MP[2] + 6], yaw: Math.PI, pitch: -1.35, armL: [1.1, 0.4], armR: [1.1, 0.4], eye: 'closed', mouth: 'wobble', grey: 1, greyFrom: [5, 40, 135] };
  const FAR = [9, 0, 205];
  const sunPose = { yaw: 1.42, pitch: 1.35, bend: 0.55, roll: 0.2, armL: [0.2, 1.2], armR: [0.2, 1.2] };
  const V = [
    { name: 'front', cam: { p: [0.6, 39.6, 108.6], t: [4.4, 46.5, 135], fov: 58 }, g: 'day', leads: atAltar, mp: { ...risen } },
    { name: '3/4', cam: { p: [-27, 47, 106], t: [4, 43, 138], fov: 50 }, g: 'day', leads: atAltar, mp: { ...risen, armL: [0.15, 0.1], armR: [0.1, 0.25], look: [0.4, -0.3] } },
    { name: 'face', cam: { p: [3.6, 50.2, 120.6], t: [5, 50.4, 132.4], fov: 42 }, g: 'day', leads: atAltar, mp: { ...risen } },
    { name: 'back', cam: { p: [1.5, 42.5, 108], t: [5, 38, 140], fov: 50 }, g: 'day', leads: atAltar, mp: { pos: [MP[0], 29.5, MP[2] + 2], yaw: 0, armL: [0.1, -0.1], armR: [0.1, -0.1] }, flat: true },
    { name: 'fake sun', cam: { p: [0.5, 39.6, 111.5], t: [8, 39.8, 205], fov: 30 }, g: 'dawn', leads: atAltar, mp: { ...sunPose, sunK: 1 }, far: true },
    { name: 'sun reveal', cam: { p: [0.5, 39.6, 111.5], t: [8, 39.8, 205], fov: 30 }, g: 'dawn', leads: atAltar, mp: { ...sunPose, sunK: 0.4 }, far: true },
    { name: 'expressions', cam: { p: [0, 42.3, 98.5], t: [0, 41.6, 113], fov: 38 }, g: 'day', leads: null, mp: { ...risen }, minis: ['menace', 'happy', 'closed', 'wide'] },
    { name: 'theft', cam: { p: [-1.5, 39.4, 104.5], t: [3.5, 46, 132], fov: 62 }, g: 'curse', leads: atAltar, mp: { ...risen, armL: [1.2, 0.3], armR: [0.3, 1.6], hold: 'R', eye: 'menace', mouth: 'grin', glint: 0.6, dark: 1, rim: 1, look: [-0.2, -0.6] }, spark: true },
    { name: 'defeat', cam: { p: [0.6, 39.6, 106.5], t: [4.4, 45, 135], fov: 60 }, g: 'day', leads: atAltar, mp: { ...risen, pitch: -0.1, armL: [1.0, 0.5], armR: [1.0, 0.5], eye: 'squeeze', mouth: 'o', grey: 0.6, seam: 0.7 }, belt: true },
    { name: 'shatter .2', cam: { p: [-1, 50, 113], t: [4.5, 32, 152], fov: 40 }, g: 'day', leads: atAltar, mp: { ...fallen, shatter: 0.2 }, splash: 1.5 },
    { name: 'shatter .5', cam: { p: [-1, 50, 113], t: [4.5, 33, 152], fov: 42 }, g: 'day', leads: atAltar, mp: { ...fallen, shatter: 0.5 }, splash: 2.6 },
    { name: 'shatter .8', cam: { p: [-1, 50.5, 114], t: [3, 37, 140], fov: 50 }, g: 'day', leads: atAltar, mp: { ...fallen, shatter: 0.8 }, splash: 4 },
    { name: 'ref front', cam: { p: [5, 47.5, 218], t: [5, 47.5, 140], fov: 28 }, g: 'day', leads: null, mp: { pos: [MP[0], 31.5, MP[2]], yaw: 0 }, flat: true, sun: [0.3, 0.55, 0.78] },
    { name: 'ref side', cam: { p: [-72, 47.5, 140], t: [5, 47.5, 140], fov: 28 }, g: 'day', leads: null, mp: { pos: [MP[0], 31.5, MP[2]], yaw: 0 }, flat: true, sun: [-0.75, 0.55, 0.3] },
  ];
  const _v = new THREE.Vector3(), _c = new THREE.Vector3();
  return {
    DUR: V.length, FPS: 30,
    frame(t) {
      const vi = Math.min(Math.floor(t), V.length - 1), v = V[vi];
      const fxg = grade(v.g);
      for (const o of [sky.swirls, sky.kas, ...sky.ribbons]) o.visible = mode === 'day';
      const sd = new THREE.Vector3(...(v.sun ?? (mode === 'day' ? [-0.4, 0.72, -0.5] : mode === 'dawn' ? [0.25, 0.22, 0.94] : ECL_DIR))).normalize().toArray();
      env.sunDir.set(...sd);
      // the giant
      let mp = { ...v.mp };
      if (v.belt) {
        muse.pose({ ...mp, grey: 0, seam: 0 });
        const b = muse.belt();
        mp = { ...mp, greyFrom: b.c, greyPlane: b.n, greyR: 18 };
      }
      if (v.far) {
        // lower the root until only the higher butt cheek's top clears the cloud tops
        muse.pose({ ...mp, pos: [FAR[0], 0, FAR[2]] });
        const top = Math.max(muse.cheekTop(0, _c).y, muse.cheekTop(1, _v).y);
        mp.pos = [FAR[0], 41.0 - top, FAR[2]];
      }
      if (v.shat) mp.shatterToward = [0, 39, 112];
      if (mp.shatter) { mp.shatterToward = [0, 39, 112]; mp.shatter = Math.min(1, Math.max(0.001, mp.shatter + (t - vi - 0.5) * 0.4)); }   // 9.5 → u 0.2; 9.1 → 0.04 …
      muse.pose(mp);
      muse.root.visible = !v.minis;
      // the expression sheet
      // t frac ≤ 0.6: menace / happy / closed / wide · > 0.6: squeeze / sad / blink + look / normal (wobble)
      const setB = t - vi > 0.6;
      const EX = setB
        ? [{ eye: 'squeeze', mouth: 'flat' }, { eye: 'sad', mouth: 'wobble', look: [0, -0.5] }, { eye: 'normal', blink: 0.5, look: [0.9, 0.6], mouth: 'smile' }, { eye: 'normal', mouth: 'grin', glint: 0.8 }]
        : [{ eye: 'menace', mouth: 'grin', blush: 0.5, look: [0, -0.4], glint: 0.5 }, { eye: 'happy', mouth: 'smile', armL: [0.9, 0.2], armR: [0.9, 0.2] }, { eye: 'closed', mouth: 'smile' }, { eye: 'wide', mouth: 'o' }];
      minis.forEach((m, i) => {
        m.root.visible = !!v.minis;
        if (v.minis) m.pose({ pos: [6.3 - i * 4.2, 38, 112.5], yaw: Math.PI, ...EX[i] });
      });
      // the leads at the altar, looking up
      for (const [Ch, pz, yaw, face] of [[Ln, v.leads?.L, 0.12, { eye: 'determined', mouth: 'grit' }], [Tb, v.leads?.T, -0.1, { eye: 'wide', mouth: 'o' }]]) {
        Ch.root.visible = !!pz;
        if (!pz) continue;
        const p = PZ.stand(face);
        PZ.add(p, { neck: [-14, 0, 0], head: [-18, 0, 0], spine: [-4, 0, 0] });
        p.pos = [pz[0], heightAt(pz[0], pz[1]), pz[1]]; p.yaw = yaw;
        Ch.pose(p);
      }
      if (spark) {
        if (v.spark) { const a = muse.gripL.getWorldPosition(new THREE.Vector3()), b = muse.gripR.getWorldPosition(new THREE.Vector3()); spark.root.position.copy(a.add(b).multiplyScalar(0.5)); }
        else spark.root.position.set(ALT[0], ALT[1] + 0.95, ALT[2]);
        spark.update(t, v.spark ? 0.8 : 1);
      }
      grass?.update(t, 1);
      // cloud sea: piled round its legs while it stands; the splash ring after the fall; a bank over the far one
      const c = v.far ? [mp.pos[0], 0, mp.pos[2]] : [MP[0], 0, MP[2] - 2];
      const dist = { c: new THREE.Vector3(...c), r: v.far ? 22 : 22, lift: v.splash ? 0 : v.flat ? 1.5 : v.far ? 10 : 5.5, push: v.splash ? 0 : 5, swell: 1, churn: 1,
        splash: v.splash ? { c: [MP[0], 24, MP[2] + 12], age: v.splash, r0: 16, speed: 16, h: 9, width: 11, spray: 1 } : null,
        bank: null };
      sea.update(t, dist);
      return {
        cam: v.cam,
        sun: { dir: sd, target: v.far ? [FAR[0], 30, FAR[2]] : [0, 40, 125], half: v.far ? 45 : 40, dist: 160 },
        fx: { ...fxg, lineK: 1, paper: 1, bleed: 0.35 },
      };
    },
    update(t, camera) { sky.update(t, camera, env); },
  };
}
