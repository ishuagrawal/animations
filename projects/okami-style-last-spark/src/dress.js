// Set dressing: places the architecture (arch.js) and nature (nature.js) pieces along the route,
// and choreographs the Spark itself (on its altar → between their hands → in the crab's claw →
// thrown free → caught → back on the altar at sunset).
import * as THREE from 'three';
import { Ink } from './ink.js';
import { CUE, wt } from './timeline.js';
import { FINAL_C } from './leads.js';
import { L as LAY } from './layout.js';
import { heightAt, pathX, fbm, inGorge, cliffFaceZ } from './terrain.js';
import { setWalkOverride, sm, pulse, seg, arc, lerp3 } from './motion.js';
import { rng, hash, clamp, smooth, lerp } from './kit.js';
import { buildCliffStair, CS, stairY } from './cliffstair.js';

export async function buildDress(scene, mods) {
  const root = new THREE.Group();
  root.name = 'dress';
  scene.add(root);
  const N = mods.nature, A = mods.arch;
  const ups = [];
  const at = (obj, x, z, yaw = 0, dy = 0) => { obj.position.set(x, heightAt(x, z) + dy, z); obj.rotation.y = yaw; root.add(obj); return obj; };

  // ---------------- the trailhead ----------------
  if (A) {
    at(A.stoneTorii(), 0, LAY.stoneTorii.pos[2], 0, -0.02);
    at(A.stoneLantern({ seed: 3 }), -2.4, 5.4, 0.3);
    at(A.stoneLantern({ seed: 4 }), 2.5, 5.6, -0.2);
  }
  const rp = LAY.sitRock.pos;
  if (N) {
    const rock = N.boulder(3, 0.9);
    const f = [Math.sin(Math.PI - 0.42), Math.cos(Math.PI - 0.42)];
    rock.position.set(rp[0] - f[0] * 0.3, heightAt(rp[0], rp[2]) - 0.05, rp[2] - f[1] * 0.3);
    rock.rotation.y = 0.6;
    rock.scale.set(1.0, 0.62, 0.9);
    root.add(rock);
    // a hero sakura behind her rock, and one across the clearing
    const s1 = N.sakura(7, 7.5); at(s1.root, -6.2, 3.5, 0.4); ups.push((t) => s1.update(t, 1));
    const s2 = N.sakura(11, 6.5); at(s2.root, 6.8, 7.5, -0.3); ups.push((t) => s2.update(t, 1));
    const m1 = N.maple(5, 6); at(m1.root, -8.5, 10.5, 0.2); ups.push((t) => m1.update(t, 1));
    root.add(N.rocks([[-3.4, heightAt(-3.4, 2.4), 2.4, 0.5, 0.3], [3.6, heightAt(3.6, 0.2), 0.2, 0.7, 1.2], [-4.2, heightAt(-4.2, 6.8), 6.8, 0.6, 2.0], [4.1, heightAt(4.1, 9.5), 9.5, 0.45, 0.4]]));
    for (const [x, z, sd] of [[-3.1, 3.4, 1], [2.9, 4.2, 2], [-1.6, -1.2, 3], [3.4, -0.8, 4]]) at(N.flowerPatch(sd), x, z);
  }

  // ---------------- forests along the route ----------------
  const clear = (x, z) => {
    const dx = Math.abs(x - pathX(z));
    if (Math.hypot(x, z - 2) < 7.5) return true;                       // the clearing
    if (dx < (z > 100 ? 11 : 4.2)) return true;                         // the path and the summit
    if (z > 40.5 && z < 55.5) return true;                              // the gorge
    if (z > 62.5 && z < 66.5) return true;                              // cliff foot / lip
    if (Math.abs(x - LAY.cliff.falls.x) < 4 && z > 55 && z < 70) return true;
    if (z > 116) return true;
    if (z > 53 && z < 64 && x > -9 && x < 3) return true;                // the climb camera's corridor
    if (z > 57.5 && z < 64.5 && x > -21 && x < 4) return true;           // the cliff stair and its foot
    if (z > 104 && z < 114 && x > -6 && x < 6) return true;
    return false;
  };
  let forest = null;
  if (N) {
    forest = N.forest({ x0: -34, x1: 34, z0: -16, z1: 114 }, { count: 150, minDist: 3.2, heightAt, avoid: clear, mix: { sakura: 0.35, pine: 0.4, maple: 0.25 }, scale: [0.75, 1.15], seed: 3 });
    root.add(forest.root);
    const grass = N.grassField({ area: { x0: -20, x1: 20, z0: -10, z1: 116 }, density: 3.5, heightAt, avoid: (x, z) => Math.abs(x - pathX(z)) < 1.25 || (z > 41 && z < 55) || (z > 69.5 && z < 100.5 && Math.abs(x - pathX(z)) < 3.2) || Math.hypot(x, z - 2) < 4.4 || Math.hypot(x, z - 108.5) < 5.8 || z > 116.2, flowers: 0.06, seed: 5 });
    root.add(grass.root); ups.push((t) => grass.update(t, 1));
    // boulders scattered on the banks
    const R = rng(21), pts = [];
    for (let k = 0; k < 70; k++) {
      const z = -8 + R() * 122, x = pathX(z) + (R() < 0.5 ? -1 : 1) * (3 + R() * 9);
      if (clear(x, z) && !(Math.abs(x - pathX(z)) > 4)) continue;
      if (z > 40.5 && z < 55.5) continue;
      pts.push([x, heightAt(x, z), z, 0.4 + R() * 1.2, R() * 6]);
    }
    root.add(N.rocks(pts));
  }

  // ---------------- the cliff stair (v3): the race climbs the escarpment on foot ----------------
  root.add(buildCliffStair());

  // ---------------- the gorge ----------------
  let bridge = null;
  if (A) { bridge = A.ropeBridge(); root.add(bridge); ups.push((t) => bridge.update?.(t)); }
  if (N) { const rv = N.river({ x0: -48, x1: 48 }); root.add(rv.root); ups.push((t) => rv.update(t)); }

  // ---------------- the waterfall ----------------
  if (N) {
    const f = LAY.cliff.falls;
    const wf = N.waterfall({ x: f.x, z: cliffFaceZ(f.x, 12), top: 24, bottom: 6.0, width: f.w, faceZ: cliffFaceZ });
    root.add(wf.root); ups.push((t) => wf.update(t));
    const pl = N.pool({ pos: [f.x, 6.03, 61.6] });
    root.add(pl.root); ups.push((t) => pl.update(t));
  }

  // ---------------- the torii stairs ----------------
  if (A) {
    const stairs = A.stoneStairs();
    root.add(stairs);
    root.add(A.toriiTunnel());
    const sh = stairs.userData.heightAt;
    setWalkOverride((x, z) => {
      if (z > 69.6 && z < 100.4 && Math.abs(x - pathX(z)) < 1.25) return sh(x, z);
      // the cliff stair's treads
      if (z > CS.z - CS.w / 2 - 0.05 && z < CS.z + CS.w / 2 + 0.05 && x < CS.x0 - 0.05 && x > CS.xTop - 0.3) return stairY(Math.max(x, CS.xTop));
      return null;
    });
  }

  // ---------------- the summit ----------------
  const ALT = LAY.altar.pos;
  let spark = null;
  if (A) {
    const sp = LAY.shrine.pos;
    at(A.shrine(), sp[0], sp[2], LAY.shrine.yaw);
    root.add(A.summitFence());
    at(A.stoneLantern({ seed: 12 }), -3.2, 104.2, 0.2);
    at(A.stoneLantern({ seed: 13 }), 3.0, 104.4, -0.1);
    const alt = A.altar();
    alt.position.set(...ALT); root.add(alt);
    spark = A.spark({ light: 0 });
    root.add(spark.root);
  }
  // the Bloom (the golden snap) and drifting petals
  let bloom = null, pet = null;
  if (N) {
    bloom = N.bloomBurst({ heightAt, avoid: (x, z) => z > 115.9 || (Math.abs(x) < 1.0 && Math.abs(z - ALT[2]) < 1.0), flowers: 1100, splats: 450, petals: 160, seed: 9 });
    root.add(bloom.root);
    pet = N.petals({ center: [0, 3, 4], size: [18, 7, 18], count: 220 });
    root.add(pet.root);
  }

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  return {
    root, spark,
    update(t, w) {
      for (const u of ups) u(t);
      const tc = [ALT[0], ALT[1], ALT[2] - 0.3];
      forest?.update(t, 1, t > CUE.bloom ? { t0: CUE.bloom, center: tc, radius: 90 } : null);
      bloom?.update(t, CUE.bloom + 0.05, tc, 60);
      pet?.update(wt(t));
      if (!spark || !w) return;
      // ---- the Spark's path ----
      const rest = [ALT[0], ALT[1] + 0.95, ALT[2]];
      const hands = (C) => C.boneWorld('handL', tmp).clone().add(C.boneWorld('handR', tmp2)).multiplyScalar(0.5);
      const between = () => { const a = hands(w.Ln), b = hands(w.Tb); return a.add(b).multiplyScalar(0.5).toArray(); };
      const grip = () => (w.clawdGrip ? w.clawdGrip.slice() : [-1.5, 44, 122]);
      let pos = rest, energy = 1;
      if (t >= CUE.grab && t < CUE.tear) {
        pos = lerp3(rest, between(), sm(t, CUE.grab - 0.15, CUE.grab + 0.1));
        energy = 1.3 + 0.3 * Math.sin(t * 17);
        // the omen: it flickers on every thump and dims as the light goes
        // the "sunrise": it glows with them; then dims as the giant stands and the light goes
        energy += 0.3 * pulse(t, CUE.sunFull - 1, CUE.sunFull, CUE.lift);
        energy *= 1 - 0.4 * sm(t, CUE.standFrom, CUE.turnTo);
      } else if (t >= CUE.tear && t < CUE.held) {
        // torn out of their hands: it floats up, wobbling, into the space between its pincers
        const u = seg(t, CUE.tear, CUE.held);
        const a = between(), b = grip();
        pos = lerp3(a, b, smooth(0, 1, u));
        pos[0] += 0.3 * Math.sin(u * 9) * (1 - u); pos[1] += 1.2 * Math.sin(Math.PI * u);
        energy = 1.2 - 0.5 * u;
      } else if (t >= CUE.held && t < CUE.sparkYank) {
        pos = grip();
        energy = 0.7 + 0.2 * Math.sin(t * 5) + 0.6 * pulse(t, CUE.drain - 0.1, CUE.drain + 0.1, CUE.drain + 1.2);
      } else if (t >= CUE.sparkYank && t < CUE.floatDown) {
        // torn out of its pincer by the reset ring: home to hover above the altar
        pos = w.clawd.sparkHome ? w.clawd.sparkHome(t) : [ALT[0], 41.2, ALT[2] + 0.2];
        energy = 2.2;
      } else if (t >= CUE.floatDown && t < CUE.catch) {
        const u = seg(t, CUE.floatDown, CUE.catch);
        pos = lerp3([0, 41.2, 115.2], between(), smooth(0, 1, u));
        pos[1] += 0.06 * Math.sin(t * 2.2) * (1 - u);
        energy = 2.4 - 0.8 * u;
      } else if (t >= CUE.catch && t < CUE.lunge) {
        pos = lerp3(between(), rest, sm(t, CUE.sunset + 0.2, CUE.sunset + 1.4));
        energy = 1.6 - 0.5 * sm(t, CUE.catch, CUE.catch + 3);
      } else if (t >= CUE.lunge) {
        // knocked up off the altar, it bounces on top of the final brawl cloud
        const u = seg(t, CUE.lunge + 0.2, CUE.finalBrawl + 0.4);
        const top = [FINAL_C[0] + 0.15 * Math.sin(t * 3.1), ALT[1] + 1.25 + 0.3 * Math.abs(Math.sin(t * 6.5)), FINAL_C[2]];
        pos = u < 1 ? arc(rest, top, 0.4, u) : top;
        energy = 1.5;
      }
      if (t > CUE.slamBig && t < CUE.slamBig + 0.6) energy = Math.max(energy, 2.5);
      w.sparkPos = pos;
      spark.root.position.set(...pos);
      spark.update(t, energy);
    },
  };
}
