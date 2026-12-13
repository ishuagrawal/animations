// Look-dev for the villain: the giant Clawd (clawd.js v2) risen out of the cloud sea behind the summit,
// the curse environment (curse.js) and the cloud sea (clouds.js), on the real terrain / sky / summit set.
// t selects a view (floor(t)):
//   0 (a) hero: low over-the-shoulder from the summit, Clawd backlit against the red eclipse, cursed grade
//   1 (b) wide side view: scale against the two leads at the altar
//   2 (c) close-up of the pixel-block surface
//   3 (d) the eyes: menace + cold glint
//   4 (e) defeat: grey spreading from the hit + gold cracks along the grid
//   5–7 (f–h) the shatter at u = 0.2 / 0.5 / 0.8
//   8 (i) the restoration wave mid-way
//   9 omen: the first pincer slammed on the lip beside the pair · 10 theft: the Spark held in its right pincer
import * as THREE from 'three';
import { LIGHT } from './ink.js';
import { L as LAY } from './layout.js';
import { buildTerrain, heightAt } from './terrain.js';
import { buildSky } from './sky.js';
import { buildCloudSea } from './clouds.js';
import { makeClawd } from './clawd.js';
import { loadChar } from './chars.js';
import * as PZ from './poses.js';
import { clamp, lerp, smooth } from './kit.js';

const tryImport = async (p) => { try { return await import(p); } catch (e) { console.warn('[lookdev_villain] missing', p, e.message); return null; } };
export const CLAWD_P = 3.5;
export const CLAWD_POS = [5, 26, 140];   // risen root, as in film.js (CL)
const ECL_DIR = [0.089, 0.467, 0.88];

export async function build({ scene }) {
  buildTerrain(scene);
  const sky = buildSky(scene);
  const sea = buildCloudSea(scene);
  const A = await tryImport('./arch.js');
  const N = await tryImport('./nature.js');
  const CU = await tryImport('./curse.js');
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
  const clawd = makeClawd(CLAWD_P);
  scene.add(clawd.root);
  const curse = CU ? CU.buildCurse(scene) : null;
  if (curse) await curse.ready;
  window.__villain = { clawd, curse, sea, sky };

  const env = { top: new THREE.Color(), b0: new THREE.Color(), b1: new THREE.Color(), b2: new THREE.Color(), b3: new THREE.Color(), band: 1, sunDir: new THREE.Vector3(), sunSize: 420 };
  const C = (h) => new THREE.Color(h);
  let cursed = false;
  function grade(kind, v) {
    cursed = kind === 'curse' || kind === 'omen';
    LIGHT.uRestR.value = -10;
    if (cursed) {
      env.top.set(0x14090e); env.b0.set(0x2a0e16); env.b1.set(0x5c1818); env.b2.set(0x8e2a18); env.b3.set(0xb8482a); env.band = 1.4;
      LIGHT.uSunCol.value.setRGB(1.05, 0.52, 0.36);
      LIGHT.uShadeCol.value.setRGB(0.42, 0.26, 0.32);
      LIGHT.uCurse.value = kind === 'omen' ? 0.3 : 1; LIGHT.uDrainC.value.set(0, 38, 116); LIGHT.uDrainR.value = 1e4;
      return { sat: 1.0, vig: 0.8, bloom: 0.5, thresh: 0.95, hazeCol: C(0x5a2620), hazeLow: C(0x7a3424), hazeStart: 24, hazeDen: 0.005, hazeMax: 0.5, gain: new THREE.Color(1.0, 0.95, 0.93), lift: new THREE.Color(0.012, 0.0, 0.01) };
    }
    // restored day
    env.top.set(0x1c99f5); env.b0.set(0x3fa8f2); env.b1.set(0x83c8f2); env.b2.set(0xa9d8f2); env.b3.set(0xcfe6ee); env.band = 0.55;
    LIGHT.uSunCol.value.setRGB(1.04, 1.02, 0.98);
    LIGHT.uShadeCol.value.set(0xcfcad6);
    LIGHT.uCurse.value = v?.restore ? 1 : 0;
    if (v?.restore) { LIGHT.uDrainC.value.set(0, 38, 116); LIGHT.uDrainR.value = 1e4; LIGHT.uRestC.value.set(...v.cs.bloomC); LIGHT.uRestR.value = v.cs.bloomR; }
    return { hazeCol: env.b3.clone(), hazeLow: env.b3.clone().lerp(C(0xe8e2d4), 0.3), hazeStart: 25, hazeDen: 0.0045, hazeMax: 0.75, bloom: 0.3 };
  }

  const CP = CLAWD_POS;
  const hit = [3, 41, 131.5];
  const ARM = { grip: [0.5, 1.75, 0.08], up: [1.3, 1.15, 0.75], hang: [-0.22, 0.4, 0], roar: [0.85, 0.6, 1], held: [0.3, 2.05, 0.12], flail: [1.15, 0.3, 1] };
  const atAltar = { L: [-0.62, 115], T: [0.62, 115] };
  const risen = { pos: CP, yaw: Math.PI, dark: 1, rim: 1, eye: 'menace', look: [0, -0.5] };
  const fallen = { pos: [CP[0], 16, CP[2] + 4], yaw: Math.PI, pitch: -1.35, cL: ARM.flail, cR: ARM.flail, eye: 'sad', grey: 1, greyFrom: hit, crack: 1, dark: 0.3, shatterUp: 1 };
  const curseS = { eclipse: 1, sky: 1, mist: 1, blight: 1, blightR: 34, blightC: [CP[0], 38, 117], kanji: 1, mistC: [1, 38, 113] };
  // views — the same poses film.js uses (see the table in the report)
  const V = [
    { name: 'a hero', cam: { p: [1.0, 40.4, 101.6], t: [4.8, 45.2, 131], fov: 52 }, g: 'curse', leads: atAltar, cp: { ...risen, cL: ARM.roar, cR: ARM.roar }, cs: curseS },
    { name: 'b side', cam: { p: [-44, 44, 110], t: [2, 41, 128], fov: 44 }, g: 'curse', leads: atAltar, cp: { ...risen, cL: ARM.hang, cR: ARM.hang }, cs: { ...curseS, kanji: 0.3 } },
    { name: 'c surface', cam: { p: [-3.0, 47.5, 121.0], t: [-9.5, 50.5, 131.25], fov: 40 }, g: 'curse', leads: atAltar, cp: { ...risen, dark: 0.4 }, cs: { ...curseS, kanji: 0 } },
    { name: 'd eyes', cam: { p: [-1.6, 47.6, 117.5], t: [-3.75, 48.6, 131.25], fov: 30 }, g: 'curse', leads: atAltar, cp: { ...risen, glint: 0.85 }, cs: curseS },
    { name: 'e grey+crack', cam: { p: [-0.5, 38.6, 109.2], t: [3.5, 44, 131], fov: 54 }, g: 'curse', leads: atAltar, cp: { pos: [CP[0], 25.5, CP[2] + 0.6], yaw: Math.PI, pitch: -0.12, cL: [0.6, 0.45, 0.8], cR: [0.6, 0.45, 0.8], eye: 'sad', grey: 0.45, greyFrom: hit, crack: 0.6, rim: 0.4, dark: 0.75 }, cs: { ...curseS, kanji: 0.4 } },
    { name: 'f shatter .2', cam: { p: [-1, 50, 113], t: [4.5, 32, 152], fov: 38 }, g: 'curse', leads: atAltar, cp: { ...fallen, shatter: 0.2 }, cs: { sky: 0.6, eclipse: 0.4 }, splash: 1.5 },
    { name: 'g shatter .5', cam: { p: [-1, 50, 113], t: [4.5, 33, 152], fov: 40 }, g: 'curse', leads: atAltar, cp: { ...fallen, shatter: 0.5 }, cs: { sky: 0.4, eclipse: 0.2 }, splash: 2.6 },
    { name: 'h shatter .8', cam: { p: [-1, 50.5, 114], t: [4.5, 36, 152], fov: 42 }, g: 'day', leads: atAltar, cp: { ...fallen, shatter: 0.8 }, cs: { petals: 0.6, bloomC: [0, 38, 115], bloomR: 60, flowers: 1 }, splash: 4 },
    { name: 'i restore', restore: true, cam: { p: [-6.5, 41.2, 97.5], t: [1, 38.4, 112], fov: 52 }, g: 'day', leads: atAltar, cp: { shatter: 1, pos: [0, -60, 0] }, cs: { bloomC: [0, 38, 115], bloomR: 14, flowers: 1, petals: 1, blight: 1, blightR: 34, blightC: [CP[0], 38, 117] } },
    { name: 'omen slam', cam: { p: [2.6, 38.55, 111.3], t: [-3.6, 40.4, 117], fov: 48 }, g: 'omen', leads: atAltar, cp: { pos: [CP[0], 17.4, 126.6], yaw: Math.PI, cR: ARM.grip, cL: ARM.up, eye: 'closed', dark: 1, rim: 0.4 }, cs: { sky: 0.8, eclipse: 0.5, cranes: 3.2, craneFrom: [[-7, 21, 150], [13, 21, 156]] } },
    { name: 'theft', cam: { p: [-0.6, 38.8, 105.0], t: [0, 43, 125], fov: 50 }, g: 'curse', leads: atAltar, cp: { ...risen, cR: ARM.held, cL: [0.55, 0.55, 0.55], hold: 'R', look: [-0.35, -0.2] }, cs: curseS, spark: true },
  ];
  const _v = new THREE.Vector3();
  return {
    DUR: V.length, FPS: 30,
    frame(t) {
      const vi = Math.min(Math.floor(t), V.length - 1), v = V[vi];
      const fr = t - vi;
      const fxg = grade(v.g, v);
      for (const o of [sky.swirls, sky.kas, ...sky.ribbons]) o.visible = !cursed;
      // sun / eclipse direction
      const sd = new THREE.Vector3(...(v.g === 'day' ? [0.45, 0.72, 0.45] : ECL_DIR)).normalize().toArray();
      env.sunDir.set(...sd);
      // the crab
      clawd.pose({ yaw: Math.PI, ...v.cp });
      clawd.root.visible = (v.cp.pos?.[1] ?? 0) > -40;
      // the leads at the altar, looking up
      for (const [Ch, pz, yaw, face] of [[Ln, v.leads.L, 0.12, { eye: 'determined', mouth: 'grit' }], [Tb, v.leads.T, -0.1, { eye: 'wide', mouth: 'o' }]]) {
        const p = PZ.stand(face);
        PZ.add(p, { neck: [-14, 0, 0], head: [-18, 0, 0], spine: [-4, 0, 0] });
        p.pos = [pz[0], heightAt(pz[0], pz[1]), pz[1]]; p.yaw = yaw;
        Ch.pose(p);
      }
      if (spark) {
        spark.root.position.set(...(v.spark ? clawd.gripL.getWorldPosition(_v).toArray() : [ALT[0], ALT[1] + 0.95, ALT[2]]));
        spark.update(t, v.spark ? 0.8 : 1);
      }
      grass?.update(t, 1);
      // cloud sea: piled round its legs while it stands; the splash ring after the fall
      const dist = { c: new THREE.Vector3(CP[0], 0, CP[2] - 2), r: 22, lift: v.splash ? 0 : 5.5, push: v.splash ? 0 : 5, swell: 1, churn: 1,
        vortex: { c: [CP[0], 24, CP[2] + 4], r: 75, amt: 0.25, sink: 2 }, splash: v.splash ? { c: [CP[0], 24, CP[2] + 12], age: v.splash, r0: 16, speed: 16, h: 9, width: 11, spray: 1 } : null };
      sea.update(t, dist);
      if (curse) {
        const sp = clawd.spillPoints();
        curse.update(t, { camPos: v.cam.p, sunDir: ECL_DIR, eclipseSize: 24, spillAnchors: sp, ...v.cs });
      }
      return {
        cam: v.cam,
        sun: { dir: sd, target: [0, 40, 116], half: 36, dist: 140 },
        fx: { ...fxg, lineK: 1, paper: 1, bleed: 0.35 },
      };
    },
    update(t, camera) { sky.update(t, camera, env); },
  };
}
