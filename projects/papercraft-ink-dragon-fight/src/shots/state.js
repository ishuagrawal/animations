// The state of the town at time t, independent of which shot is looking at it: time of day, how far
// the ink has run, how deep it stands, the stain on the sky, the mechanisms, the stage. Every town
// shot calls applyWorld(ctx, t) first, so any frame can be rendered on its own.
import { clamp, lerp, smooth, ease, inv, key, spring, wobble } from '../core.js';
import { S, C } from '../timeline.js';
import { INK } from '../gl/ink.js';
import { pageSwing } from '../kit/fold.js';
import { FOLK_GLOW } from '../chars/folk.js';
import { hash, TAU } from '../core.js';

// flow distance (m) the flood has covered
export const inkFront = t => (t < C.splash ? -100 : key(t, [
  [C.splash, 0, ease.lin], [C.splash + 0.5, 4.5, ease.out], [S.flood, 6.5, ease.lin], [S.run, 13, ease.sine], [S.page, 24.5, ease.lin], [C.pageSlam + 0.1, 26.8, ease.lin], [C.soak0 + 1.6, 27.4, ease.lin],
  [C.stairsUp + 0.6, 33.5, ease.in2], [S.tower, 48, ease.lin], [S.glide, 66, ease.lin], [S.land, 110, ease.lin], [S.land + 60, 160, ease.lin]]));
export const inkLevel = t => key(t, [[C.splash, 0.3, ease.lin], [C.pageSlam, 0.36, ease.lin], [C.soak0 + 1.4, 1.1, ease.inOut], [C.climb1, 2.6, ease.sine], [S.tower, 3.4, ease.lin], [C.launch + 0.6, 4.4, ease.lin], [S.glide + 5, 2.2, ease.sine], [S.land + 2, 0.85, ease.sine]]);
export const inkWick = t => key(t, [[C.splash, 1.2, ease.lin], [S.page, 1.6, ease.lin], [S.tower, 2.6, ease.lin], [S.land, 2.0, ease.lin]]);
// 0 gold … 1 dusk … 2 night
export const tod = t => (t < C.splash ? 0 : t < C.stamp ? ease.sine(inv(C.splash, S.page, t)) : 1 + ease.sine(inv(C.setDone - 1.0, S.night + 3.2, t)));
// angular radius of the stain on the paper sky
export const stainR = t => key(t, [[C.stain0, 0, ease.lin], [S.drip, 0.02, ease.lin], [C.stainBig, 0.05, ease.lin], [C.gather, 0.2, ease.out], [C.letGo, 0.24, ease.lin], [S.run, 0.3, ease.lin], [S.land, 0.5, ease.lin], [C.stamp, 0.55, ease.lin], [C.setDone, 0.5, ease.lin], [C.recede1, 0, ease.inOut]]);
export const dryK = t => smooth(C.stamp + 0.5, C.setDone, t);
export const recede = t => (t < C.recede0 ? -100 : lerp(-6, 170, ease.inOut2(inv(C.recede0, C.recede1, t))));
export const stageInk = t => (t < C.pour ? -100 : key(t, [[C.pour, 0, ease.lin], [C.emerge, 5.2, ease.out], [C.roar, 6.4, ease.sine], [C.drink, 6.6, ease.lin], [C.whip, 7.0, ease.sine], [C.stamp, 7.0, ease.lin]]));
// stage lighting: up for the show, low afterwards
export const stageLight = t => key(t, [[C.pour - 0.4, 0, ease.lin], [C.pour + 0.5, 1250, ease.out], [S.dry + 4, 1250, ease.lin], [S.night + 3, 460, ease.sine]]);
export const STAIN_DIR = [0.18, 0.86, -0.42];

// when a monotone function of time first reaches a value (bisection)
const whenReaches = (f, v, a, b) => { if (f(b) < v) return Infinity; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (f(m) < v) a = m; else b = m; } return b; };
// Things the flood picks up: tossed as the front arrives, adrift and turning on the ink, set back down when it goes.
function carryLoose(T, t) {
  if (!T.looseReady) { T.looseReady = true; T.loose.forEach((q, i) => { q.d = T.inkDist(q.p.x, q.p.z); q.tHit = whenReaches(inkFront, q.d + 1.5, C.splash, S.land + 60); q.tBack = whenReaches(recede, q.d, C.recede0, C.recede1 + 0.01); q.i = i; }); }
  const lvl = inkLevel(t);
  for (const q of T.loose) {
    const o = q.o, e = t - q.tHit, home = Math.min(1, Math.max(0, spring((t - q.tBack) * 1.4, 1.8, 0.45)));
    o.position.copy(q.p); o.rotation.y = q.rot.y; o.rotation.z = q.rot.z;        // (rotation.x belongs to the pop-up hinge)
    if (e <= 0 || home >= 1) continue;
    const h1 = hash(q.i * 7 + 3), h2 = hash(q.i * 11 + 5), dx = q.p.x + 1.5, dz = q.p.z - 1, dl = Math.hypot(dx, dz) || 1, k = 1 - home;
    const toss = Math.sin(Math.PI * Math.min(1, e / 0.7)) * (1.3 + h1 * 1.2), afloat = Math.min(1, e / 0.7), drift = 2.6 * (1 - Math.exp(-e * 0.8));
    o.position.x += (dx / dl * drift + Math.sin(e * 0.6 + q.i) * 0.5) * k; o.position.z += (dz / dl * drift * 0.7 + Math.cos(e * 0.5 + q.i * 2) * 0.5) * k;
    o.position.y += (Math.max(toss, afloat * Math.max(0, lvl * 0.82 - 0.25)) + Math.sin(e * 1.7 + q.i) * 0.07 * afloat) * k;
    o.rotation.x += (Math.sin(e * 1.1 + q.i) * 0.25 + (1 - afloat) * e * 9 * (h2 - 0.5)) * k; o.rotation.y += e * 0.35 * (h1 - 0.5) * 2 * k; o.rotation.z += ((0.9 + h2 * 0.6) * afloat * (h1 < 0.5 ? 1 : -1) + Math.sin(e * 1.4 + q.i * 3) * 0.15) * k;
  }
}

export function applyWorld(ctx, t) {
  const T = ctx.town, k = tod(t);
  const L = k <= 1 ? T.setLook('gold', 'dusk', k) : T.setLook('dusk', 'night', k - 1);
  // pop-up wave during the descent
  T.setPop(t < C.popWave0 ? -1 : t < C.popWave1 + 1.5 ? lerp(-2, 150, ease.sine(inv(C.popWave0, C.popWave1, t))) : Infinity, t);
  T.animate(t); carryLoose(T, t);
  for (const m of FOLK_GLOW) m.emissiveIntensity = L.lamps * 0.28;
  // ink
  const front = inkFront(t);
  INK.uInkFront.value = front; INK.uInkLevelMax.value = inkLevel(t); INK.uInkWick.value = inkWick(t); INK.uInkTime.value = t;
  INK.uInkDry.value = dryK(t); INK.uInkRecede.value = recede(t); INK.uInkFront2.value = stageInk(t);
  INK.uInkOrigin.value.set(-1.5, 1.0);
  // soaked card wilts as the flood spreads; when the ink has set it springs back stiff (with a little overshoot)
  INK.uWilt.value = t < C.splash ? 0 : t < C.setDone - 0.6 ? smooth(C.splash, C.splash + 1.5, t) : 1 - spring((t - C.setDone + 0.6) * 1.1, 1.5, 0.33);
  // sky
  const sk = T.sky.U; sk.uStainDir.value.set(...STAIN_DIR).normalize(); sk.uStainR.value = stainR(t);
  // mechanisms
  const ps = pageSwing(inv(C.pageSwing, C.pageSlam + 0.25, t)), soak = smooth(C.soak0, C.soak0 + 2.4, t);
  T.page.set(-ps.a * Math.PI / 2, ps.bow + soak * 0.26);
  INK.uPage.value.y = t < C.soak0 ? 0 : 0.05 + 0.95 * ease.out2(inv(C.soak0, C.soak0 + 3.2, t));
  T.stairs.set(inv(C.unfold, C.stairsUp, t), t);
  // the stage
  const th = T.theatre;
  th.setCurtain(t < C.pour ? 0 : t < S.night ? spring((t - C.pour) * 1.3, 1.6, 0.5) : 1);
  th.setFlats(inv(C.flats, C.flats + 1.3, t), t);
  ctx.scroll.unroll(t < C.scroll ? 0 : ease.out(inv(C.scroll, C.scroll + 1.1, t)) + wobble(t - C.scroll - 1.1, 2.2, 3) * 0.012);
  ctx.scroll.U.uTime.value = t; ctx.scroll.U.uDry.value = dryK(t);
  th.footMat.emissiveIntensity = t > C.pour && t < S.night ? 1.5 : L.lamps * 1.5;
  T.stageLight.intensity = stageLight(t);
  ctx.scroll.U.uMud.value = smooth(C.drink + 0.4, C.drink + 2.2, t) * (1 - smooth(C.recede0, C.recede0 + 3, t));
  { const lv = lerp(1.0, 0.72, smooth(S.night, S.night + 3, t)); ctx.scroll.U.uLight.value.setRGB(1.02 * lv, 0.99 * lv, 0.93 * lv); }
  ctx.resetBattle?.(); if (ctx.skyLanterns) ctx.skyLanterns.count = 0; if (ctx.lastLantern) ctx.lastLantern.group.visible = false; if (ctx.rack) ctx.rack.userData.items[2].visible = true;
  // fx batches start empty every frame
  for (const b of Object.values(ctx.fx)) b.begin();
  return { L, front, inked: front > 0 && recede(t) < 150, k };
}
export const endFx = ctx => { for (const b of Object.values(ctx.fx)) b.end(); };
void clamp;
