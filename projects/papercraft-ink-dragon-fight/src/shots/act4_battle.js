// ACT 4 — the battle on the festival stage. Ink pours onto the boards and rises as a Sumi-e dragon;
// the backdrop falls flat and a blank rice-paper scroll drops in. Clawd fights with the festival
// brush: a vermilion slash, a gold arc, a cobalt wave, a jade ramp — living colour against living ink,
// every blow blooming on the scroll behind. Then the dragon drinks the colours. One thing is left:
// the vermilion, and the fact that Clawd is exactly the shape of a seal.
import * as THREE from 'three';
import { lerp, clamp, smooth, ease, inv, spring, wobble, hit, noise, key, rng, hash, catmull, TAU } from '../core.js';
import { S, C } from '../timeline.js';
import { camKey, setCam, distTo, screenOf } from './common.js';
import { applyWorld, endFx } from './state.js';
import { gait, blink } from '../chars/clawd.js';
import { hud, bossBanner, impactBurst, iconBubble } from '../ui/overlay.js';
import { puffBurst, inkSplash, scrapBurst, lin } from '../kit/fx.js';
import { burstTiles } from '../world/build.js';
import { makeStroke } from '../kit/strokes.js';
import { STAGE_SPOT } from './act3_chase.js';

const FY = 1.1, ZF = -14.2, BOUNCE = 0.5;                         // stage floor height; the plane the fight happens in
const BASE = [-4.6, FY + 0.1, ZF];                  // Clawd's stance
const POT = { gold: [-6.1, -13.5], cobalt: [-5.5, -13.45], jade: [-4.9, -13.5], verm: [-4.3, -13.45] };
// the spilled vermilion; where Clawd lands in it (feet; he lies toward the house); where he bounces to rest on bare boards
const PUDDLE = [-3.3, FY, -13.25], IN = [-3.6, -13.8], REST = [-4.0, -12.6];
const COL = { verm: '#f0351f', gold: '#f6b21a', cobalt: '#1f4fe0', jade: '#12b37c' };
const LIN = { verm: lin('#f0351f'), gold: lin('#f8b41c'), cobalt: lin('#2a5cf0'), jade: lin('#14b880'), ink: [0.01, 0.01, 0.016], white: [1, 1, 1] };
const PIG = { verm: '#ee3a22', gold: '#fbbd2a', cobalt: '#2a52e6', jade: '#19b884', ink: '#0d0d12' };   // as they stain the scroll

// time-keyed path through points (Catmull-Rom in space, eased in time between keys)
function pathAt(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  const n = keys.length; if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (keys[i][0] < t) i++;
  const [t0, p1] = keys[i - 1], [t1, p2] = keys[i], f = ease.inOut2((t - t0) / (t1 - t0)), p0 = keys[Math.max(0, i - 2)][1], p3 = keys[Math.min(n - 1, i + 1)][1];
  return [0, 1, 2].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f * f * f));
}

export function initBattle(ctx) {
  const T = ctx.town, sc = T.scene, cam = ctx.cam, clawd = ctx.clawd, fx = ctx.fx, D = ctx.dragon, scroll = ctx.scroll;

  // ---------- the dragon's head path ----------
  const HK = [
    [C.emerge - 0.6, [4.6, 0.2, -14.6]], [C.emerge, [4.6, 0.9, -14.6]], [C.emerge + 0.9, [4.4, 5.2, -14.5]], [C.emerge + 1.8, [5.7, 4.6, -15.0]],
    [C.roar - 0.7, [3.4, 5.6, -14.2]], [C.roar, [1.6, 4.9, -13.9]], [C.roar + 1.4, [2.1, 5.0, -14.0]],
    [S.ready, [3.6, 4.8, -14.4]], [S.ready + 2, [4.6, 4.3, -14.6]], [S.clash1, [3.8, 4.9, -14.4]],
    [C.lunge1 - 0.45, [5.7, 5.9, -14.6]], [C.lunge1 + 0.32, [-3.9, 2.3, -14.1]], [C.lunge1 + 0.9, [-1.8, 3.5, -14.0]],
    [C.slash - 0.5, [1.5, 4.4, -14.2]], [C.slashHit, [2.4, 4.7, -14.2]], [C.slashHit + 0.35, [5.4, 5.4, -14.8]],
    [S.clash2, [4.4, 4.6, -14.5]], [C.spit - 0.4, [5.0, 5.3, -14.5]], [C.spit, [3.6, 4.5, -14.2]], [C.shieldBreak, [3.3, 4.4, -14.2]], [C.shieldBreak + 0.6, [4.4, 5.0, -14.5]],
    [S.clash3, [4.2, 4.8, -14.5]], [C.waveHit - 0.3, [3.8, 4.4, -14.4]], [C.waveHit + 0.4, [5.9, 3.0, -15.6]], [C.ramp, [5.2, 3.8, -15.2]],
    [C.strike - 0.4, [3.6, 5.4, -14.6]], [C.strike + 0.3, [5.6, 3.1, -15.2]], [S.turn, [5.0, 3.6, -15]],
    [C.drink, [1.4, 5.6, -14.4]], [C.whip - 0.5, [2.2, 5.8, -14.4]], [C.whip, [-1.6, 3.2, -14.0]], [C.whip + 0.5, [4.4, 5.0, -14.6]],
    [S.last, [3.0, 5.6, -14.2]], [C.rear + 0.45, [2.4, 8.6, -14.6]], [C.rear + 1.0, [2.0, 14.8, -14.2]], [C.rear + 1.7, [6.0, 18.8, -11.0]], [C.rear + 2.6, [10.5, 16.5, -8.6]], [C.rear + 3.6, [5.0, 20.5, -8.2]], [C.rear + 5.0, [-8.5, 19.0, -8.4]],
    [C.rear + 6.3, [-11.0, 13.0, -8.6]], [S.leap + 0.3, [-4.0, 10.5, -8.8]], [C.jump + 0.9, [3.5, 14.5, -8.6]], [C.flat - 0.3, [4.5, 18.5, -8.6]], [C.stamp, [-1.6, 12.8, -9.2]], [C.stamp + 9, [-1.6, 12.8, -9.2]],
  ];
  const hover = t => 0.55 * smooth(C.emerge + 1, C.emerge + 2, t);
  const headAt = t => { const p = pathAt(HK, t), h = hover(t); return [p[0] + Math.sin(t * 1.1) * 0.4 * h, p[1] + Math.sin(t * 1.7 + 1) * 0.32 * h, p[2] + Math.cos(t * 0.9) * 0.25 * h]; };
  const size = t => key(t, [[C.drink, 1, ease.lin], [C.whip, 1.3, ease.sine], [C.rear + 2.4, 2.0, ease.sine]]);
  const jaw = t => Math.max(smooth(C.roar - 0.25, C.roar, t) * (1 - smooth(C.roar + 0.9, C.roar + 1.3, t)), smooth(C.lunge1 - 0.1, C.lunge1 + 0.2, t) * (1 - smooth(C.lunge1 + 0.4, C.lunge1 + 0.7, t)), smooth(C.spit - 0.15, C.spit, t) * (1 - smooth(C.shieldBreak, C.shieldBreak + 0.3, t)) * 0.9, smooth(C.drink, C.drink + 0.3, t) * (1 - smooth(C.whip - 0.6, C.whip - 0.3, t)), smooth(C.jump + 0.9, C.stamp - 0.4, t) * (t < C.stamp ? 1 : 0.12), t < C.stamp ? 0.12 + 0.1 * Math.sin(t * 2.3) : 0.1);
  const eye = t => Math.max(hit(t, C.roar - 0.2, 1.4, 1.4), hit(t, C.drink, 1.6, 2.6), smooth(C.jump, C.stamp, t) * (t < C.stamp ? 1 : 0), 0.15);
  const wash = t => key(t, [[C.waveHit, 0, ease.lin], [C.waveHit + 0.3, 0.85, ease.out], [C.strike, 0.35, ease.lin], [C.drink + 1, 0, ease.lin]]);
  ctx.dragonAt = (t, camera) => D.update(t, camera, { headAt, lag: lerp(2.6, 3.9, smooth(C.rear, C.rear + 2.5, t)), silver: smooth(S.night - 0.5, S.night + 3.5, t), size: size(t), reveal: t < C.emerge - 0.3 ? 0 : clamp((t - C.emerge + 0.3) / 1.9), jaw: clamp(jaw(t)), eye: eye(t), wash: wash(t), face: t > C.rear + 0.4 ? (t > C.flat - 0.3 ? -1 : null) : -1, headTilt: 0.9, seal: t >= C.stamp ? C.stamp : null, sealShown: t >= C.stamp ? clamp((t - C.stamp) * 12) : 0, wave: t < S.last ? 1 : 1.3, visible: t > C.emerge - 0.3 });

  // ---------- strokes ----------
  const z = ZF + 0.25;
  const mk = (o) => { const s = makeStroke({ n: 56, ...o }); s.mesh.renderOrder = o.order ?? 17; sc.add(s.mesh); s.mesh.visible = false; return s; };
  const ST = {
    slash: mk({ pts: [[-3.9, 1.7, z], [-2.6, 3.4, z], [-0.4, 5.0, z], [2.4, 5.6, z], [4.6, 4.9, z], [6.0, 3.6, z]], width: 0.95, color: COL.verm, pale: '#ffb7a2', seed: 3, dry: 0.55, glow: 0.7, t0: C.slash, dur: 0.3 }),
    wave: mk({ pts: [[-6.2, 1.5, z], [-3.6, 1.9, z], [-0.8, 3.2, z], [2.0, 5.4, z], [4.6, 6.4, z], [6.4, 5.6, z], [6.3, 4.3, z], [5.2, 3.8, z]], width: 1.7, color: COL.cobalt, pale: '#a9c6ff', seed: 5, dry: 0.4, glow: 0.6, t0: C.wave, dur: 0.75, n: 72 }),
    wave2: mk({ pts: [[-5.4, 1.3, z - 0.1], [-2.6, 1.5, z - 0.1], [0.4, 2.4, z - 0.1], [2.8, 4.0, z - 0.1], [4.6, 5.0, z - 0.1]], width: 1.0, color: '#3f86ff', pale: '#d6e6ff', seed: 6, dry: 0.6, glow: 0.5, t0: C.wave + 0.12, dur: 0.6 }),
    wave3: mk({ pts: [[-4.6, 2.6, z + 0.1], [-2.2, 3.2, z + 0.1], [0.2, 4.6, z + 0.1], [2.4, 6.4, z + 0.1]], width: 0.6, color: '#8fc0ff', pale: '#ffffff', seed: 7, dry: 0.75, glow: 0.7, t0: C.wave + 0.22, dur: 0.5 }),
    ramp: mk({ pts: [[-4.5, 1.25, z], [-2.8, 1.9, z], [-0.8, 3.2, z], [1.0, 4.7, z], [2.3, 5.6, z]], width: 1.0, color: COL.jade, pale: '#b5f2d8', seed: 8, dry: 0.5, glow: 0.6, t0: C.ramp, dur: 0.45 }),
    whip: mk({ pts: [[5.5, 4.6, z + 0.2], [2.5, 2.6, z + 0.2], [-1.0, 1.9, z + 0.2], [-4.4, 2.2, z + 0.2], [-6.4, 3.4, z + 0.2]], width: 1.5, color: '#08080c', seed: 9, dry: 0.65, glow: 0, t0: C.whip - 0.12, dur: 0.2 }),
  };
  // the ink torrent: a live stroke from the dragon's mouth to the shield
  const torrent = mk({ pts: [[3, 4.3, z], [0, 4, z], [-2.3, 3.3, z]], width: 1.25, color: '#07070b', pale: '#2c2c36', seed: 12, dry: 0.15, glow: 0, n: 48, load: 1, order: 19 });
  torrent.mat.uniforms.uMap.value.wrapS = THREE.RepeatWrapping; torrent.mat.uniforms.uMap.value.needsUpdate = true;   // the stream runs: pulses of ink travel along it
  const strokeState = (s, t) => { const o = s.o; return o; };
  void strokeState;
  const fan = ctx.fan, scraps = fx.scraps, tBurst = C.rear + 0.85, ROOF_HOLE = [2.0, 12.6, 0.8];
  const GOLD = [[1.0, 0.72, 0.12], [1.0, 0.86, 0.4], [0.93, 0.2, 0.1]], PAPERS = [[1, 0.98, 0.92], [0.96, 0.9, 0.78]], TEALS = [[0.12, 0.6, 0.57], [0.3, 0.75, 0.7], [1, 0.98, 0.92]];
  const strokeDefs = { slash: [C.slash, 0.3], shield: [C.shield, 0.36], wave: [C.wave, 0.75], wave2: [C.wave + 0.12, 0.6], wave3: [C.wave + 0.22, 0.5], ramp: [C.ramp, 0.45], whip: [C.whip - 0.12, 0.2] };
  const drinkFade = t => smooth(C.drink + 0.3, C.drink + 2.1, t);
  const updateStrokes = t => {
    for (const [name, s] of Object.entries(ST)) {
      const [t0, dur] = strokeDefs[name]; s.mesh.visible = t >= t0 && t < S.dry + 4;
      if (!s.mesh.visible) continue;
      let fade = name === 'whip' ? smooth(C.whip + 0.25, C.whip + 0.9, t) : drinkFade(t);
      if (name === 'shield') fade = Math.max(fade, smooth(C.shieldBreak - 0.05, C.shieldBreak + 0.25, t));
      // the wave rears, then its crest crashes down on the dragon
      if (name.startsWith('wave')) { const k = ease.in2(inv(C.waveHit - 0.3, C.waveHit + 0.1, t)), after = smooth(C.waveHit + 0.1, C.waveHit + 1.6, t); s.rib.set(u => { const p = s.point(u); return [p[0] + k * u * 0.9, p[1] - k * u * u * 2.2 - after * 0.5 * u, p[2]]; }, uu => s.wf(uu) * (1 + 0.25 * Math.sin(uu * 9 - t * 6) * (1 - after)), cam); fade = Math.max(fade, after * 0.55); }
      else s.update(cam);
      s.mat.uniforms.uReveal.value = clamp((t - t0) / dur); s.mat.uniforms.uFade.value = fade; s.mat.uniforms.uTime.value = t; s.mat.uniforms.uWet.value = 1 - smooth(t0 + 1.5, t0 + 5, t) * 0.6;
    }
    // torrent
    const on = t >= C.spit && t < C.shieldBreak + 0.3; torrent.mesh.visible = on;
    if (on) {
      const m = D.headPos || [3, 4.3, z], mouth = [m[0] - 1.9, m[1] - 0.35, z], hitP = [-2.15, 3.3 + Math.sin(t * 13) * 0.12, z], reach = ease.out(inv(C.spit, C.shieldHit, t));
      torrent.rib.set(u => { const uu = u * reach, sag = Math.sin(uu * Math.PI) * 0.5; return [lerp(mouth[0], hitP[0], uu), lerp(mouth[1], hitP[1], uu) + sag * 0.5 + Math.sin(uu * 14 - t * 22) * 0.1, mouth[2]]; }, u => 1.25 * (0.55 + 0.6 * Math.sin(u * Math.PI)) * (1 + 0.2 * Math.sin(u * 20 - t * 30)), cam);
      torrent.mat.uniforms.uReveal.value = 1; torrent.mat.uniforms.uFade.value = smooth(C.shieldBreak, C.shieldBreak + 0.3, t); torrent.mat.uniforms.uTime.value = t; torrent.mat.uniforms.uU0.value = -t * 1.6; torrent.mat.uniforms.uU1.value = -t * 1.6 + 0.8;
    }
  };
  Object.values(ST).forEach(s => { s.wf = () => s.mat ? s.widthBase : 1; });
  // remember each stroke's base width (makeStroke keeps it in a closure; store here for the wave's swell)
  const WID = { slash: 0.95, shield: 1.15, wave: 1.7, wave2: 1.0, wave3: 0.6, ramp: 1.0, whip: 1.5 }; for (const [k, s] of Object.entries(ST)) s.wf = () => WID[k];

  // ---------- what the fight leaves on the scroll (x, y from the sheet's centre; world x, world y − 4.35) ----------
  const sy = y => y - 4.35;
  scroll.clear();
  [[4.6, 1.6, 2.1, PIG.ink, C.emerge + 0.1, 0.9], [6.3, 4.7, 1.2, PIG.ink, C.roar, 0.85], [-1.2, 3.0, 0.9, PIG.ink, C.lunge1 + 0.4, 0.8],
    [2.6, 5.3, 1.5, PIG.verm, C.slashHit, 1], [4.9, 4.2, 0.9, PIG.verm, C.slashHit + 0.08, 0.9], [0.4, 4.6, 0.8, PIG.verm, C.slash + 0.2, 0.8], [5.9, 2.9, 1.0, PIG.ink, C.slashHit + 0.1, 0.8],
    [-2.3, 3.4, 1.3, PIG.gold, C.shield + 0.25, 1], [-2.6, 5.2, 0.8, PIG.gold, C.shield + 0.4, 0.9], [-1.6, 2.6, 1.3, PIG.ink, C.shieldHit + 0.3, 0.85], [-1.0, 4.4, 1.0, PIG.ink, C.shieldHit + 1.2, 0.8], [-3.4, 1.9, 1.1, PIG.ink, C.shieldBreak, 0.9],
    [2.6, 4.2, 2.7, PIG.cobalt, C.waveHit, 1], [5.4, 2.6, 1.7, PIG.cobalt, C.waveHit + 0.15, 0.95], [-0.6, 2.4, 1.9, '#5f9bff', C.wave + 0.5, 0.8], [6.6, 5.6, 1.1, '#5f9bff', C.waveHit + 0.3, 0.8],
    [-1.4, 3.0, 1.2, PIG.jade, C.ramp + 0.3, 1], [1.4, 5.0, 1.0, PIG.jade, C.ramp + 0.5, 0.9], [3.3, 6.0, 1.3, PIG.gold, C.strike, 1], [4.4, 5.2, 0.9, PIG.verm, C.strike + 0.05, 0.9],
    [1.4, 4.6, 3.2, PIG.ink, C.drink + 1.2, 0.8], [-3.2, 3.4, 2.3, PIG.ink, C.whip, 0.9], [-5.6, 2.2, 1.4, PIG.ink, C.whip + 0.2, 0.9],
  ].forEach(([x, y, r, c, t0, k]) => scroll.stain(x, sy(y), r, c, t0, k));

  // ---------- props on the boards ----------
  const pots = ctx.pots, bigBrush = ctx.bigBrush, rackBrush = ctx.rackBrush;
  const puddle = (() => { const sh = new THREE.Shape(), n = 26; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, r = 1 + 0.2 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 7); i ? sh.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r * 1.35, Math.sin(a) * r); } const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshPhysicalMaterial({ color: '#e62a14', roughness: 0.08, clearcoat: 1, emissive: '#5a0d04', emissiveIntensity: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.set(PUDDLE[0], FY + 0.012, PUDDLE[2]); m.visible = false; sc.add(m); return m; })();
  // the print Clawd leaves on the boards: his own shape, in vermilion
  const print = (() => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#d92414', roughness: 0.6 }), u = 0.15, bx = (w, h, x, y) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w * u, h * u), m); q.position.set(x * u, y * u, 0); g.add(q); }; bx(8, 6, 0, 5); bx(12, 2, 0, 5); for (const lx of [-3.5, -1.5, 1.5, 3.5]) bx(1, 2, lx, 1); g.rotation.set(-Math.PI / 2, 0, Math.PI); g.position.set(REST[0], FY + 0.02, REST[1]); g.visible = false; sc.add(g); return g; })();
  const setStageProps = t => {
    const thrown = t - C.thrown;
    [['gold', pots[0]], ['cobalt', pots[1]], ['jade', pots[2]], ['verm', pots[3]]].forEach(([k, p], i) => {
      p.visible = true; const [x, zz] = POT[k];
      if (thrown < 0) { p.position.set(x, FY, zz); p.rotation.set(0, 0, 0); }
      else if (k !== 'verm') { const vy = 5 + i, g = 18, y = FY + vy * thrown - 0.5 * g * thrown * thrown; p.position.set(x - (3 + i) * thrown, y, zz - 0.8 * thrown); p.rotation.set(thrown * 6, 0, thrown * 9); p.visible = y > -1; }
      else { const k2 = ease.out(clamp(thrown / 0.5)); p.position.set(x + k2 * 0.1, FY + 0.27 * Math.sin(k2 * Math.PI / 2), zz + k2 * 0.05); p.rotation.set(0, -0.5 * k2, -k2 * Math.PI / 2 * 0.98); }
    });
    const spill = ease.out(clamp((thrown - 0.25) / 1.0)); puddle.visible = spill > 0.01; puddle.scale.setScalar(Math.max(0.01, spill * 0.8));
    print.visible = t >= peelT;
    rackBrush.group.visible = t < C.grab; bigBrush.group.visible = t >= C.grab; ctx.brush.group.visible = t < C.grab;
  };

  // ---------- Clawd in the fight ----------
  const peelT = C.look - 1.1, RAMP = ST.ramp.pts;
  const tip = { col: COL.verm, soak: 0 };
  const leapPath = [[IN[0], FY + 0.1, IN[1]], [-4.6, 6.2, -10.8], [-4.2, 11.6, -6.6], [-3.0, 13.8, -6.4], [-2.05, 13.25, -8.75]];
  let sealWorld = new THREE.Vector3(-1.9, 13.2, -9.0);
  const leapU = t => (t < C.jump ? 0 : key(t, [[C.jump, 0, ease.lin], [C.jump + 0.9, 0.5, ease.out], [C.flat, 0.82, ease.lin], [C.stamp, 1, ease.in2]]));
  // returns a pose for clawd.pose plus brush angle
  const clawdAt = t => {
    const P = { x: BASE[0], y: BASE[1], z: BASE[2], eye: { expr: 'brow', dx: 0.35, open: blink(t, 2) }, arms: [0.2, 0.9] }; let br = -Math.PI / 2 + 1.1, col = COL.verm, soak = 0;
    const hop = (t0, a, b, h = 0.5, d = 0.35) => { const u = clamp((t - t0) / d), k = ease.inOut2(u); P.x = lerp(a[0], b[0], k); P.z = lerp(a[2], b[2], k); P.y = lerp(a[1], b[1], k) + Math.sin(u * Math.PI) * h; };
    if (t < C.pour) { P.x = STAGE_SPOT[0]; P.y = FY + 0.1; P.z = STAGE_SPOT[2]; P.eye = { expr: 'open', dx: 0.3 * Math.sin(t * 2), open: blink(t, 2) }; P.arms = [0.2, 0.3]; br = -Math.PI / 2 + 0.4; }
    else if (t < S.ready) {    // the curtain flies up behind him; he backs upstage as the ink comes over the lip
      const u = inv(C.pour + 0.2, C.pour + 1.5, t), hops = Math.abs(Math.sin(u * Math.PI * 3)) * 0.35 * (u < 1 ? 1 : 0), cower = smooth(C.emerge, C.emerge + 0.5, t) * (1 - smooth(C.roar + 1.2, S.ready, t));
      P.x = lerp(STAGE_SPOT[0], BASE[0], u); P.z = lerp(STAGE_SPOT[2], BASE[2], u); P.y = FY + 0.1 + hops; P.sy = 1 - cower * 0.22; P.sx = 1 + cower * 0.1; P.rz = cower * 0.06 + hit(t, C.roar, 0.12, 1) * Math.sin(t * 40);
      P.eye = { expr: 'wide', dx: 0.4, dy: 0.25 * cower, open: 1, scale: 1 + cower * 0.15 }; P.arms = [0.3 + cower * 0.8, 0.3 + cower * 0.8]; br = -Math.PI / 2 + 0.4;
    } else if (t < S.clash1) { // the festival brush, a twirl, a dip of vermilion, a stance
      const rack = [-5.6, FY + 0.1, -14.5];
      if (t < C.grab) hop(S.ready + 0.2, BASE, rack, 0.6, 0.5); else if (t < C.dip - 0.3) { P.x = rack[0]; P.z = rack[2]; br = -Math.PI / 2 + 1.2 + ease.inOut(inv(C.grab + 0.1, C.grab + 0.7, t)) * TAU; P.y = FY + 0.1 + Math.sin(inv(C.grab, C.grab + 0.5, t) * Math.PI) * 0.4; P.arms = [0.4, 1.3]; }
      else if (t < C.dip + 0.5) { const d = Math.sin(inv(C.dip - 0.3, C.dip + 0.5, t) * Math.PI); P.x = rack[0] + 0.5; P.z = lerp(rack[2], -14.1, d); P.rz = -0.2 * d; br = -Math.PI / 2 - 1.2 * d + 1.2 * (1 - d); P.arms = [0.3, 0.7 - 0.7 * d]; }
      else { hop(C.dip + 0.5, [rack[0] + 0.5, FY + 0.1, rack[2]], BASE, 0.7, 0.5); br = -Math.PI / 2 + 1.25; P.arms = [0.5, 1.2]; }
      P.eye = { expr: 'brow', dx: 0.35, open: 1 };
    } else if (t < S.clash2) { // lunge → paper-thin dodge → the vermilion slash
      const dg = smooth(C.dodge - 0.12, C.dodge, t) * (1 - smooth(C.dodge + 0.55, C.dodge + 0.8, t));
      P.ry = dg * Math.PI / 2; P.x = BASE[0] - dg * 0.9; P.y = BASE[1] + dg * 0.25;
      const w = inv(C.slash - 0.35, C.slash, t), sw = inv(C.slash, C.slash + 0.3, t), rec = smooth(C.slash + 0.5, C.slash + 1.2, t);
      if (t > C.slash - 0.35) { P.x = lerp(BASE[0], -3.7, ease.out(sw)) - rec * 0.9; P.y = BASE[1] + Math.sin(clamp(sw) * Math.PI) * 1.3 * (1 - rec); P.rz = lerp(0.25 * w, -0.3, ease.out(sw)) * (1 - rec); br = -Math.PI / 2 + lerp(lerp(1.25, 2.4, w), -0.3, ease.out(sw)) * (1 - rec) + rec * 1.2; P.arms = [0.6, lerp(1.4, 0.2, ease.out(sw)) + rec]; }
      P.eye = { expr: dg > 0.3 ? 'wide' : 'brow', dx: 0.35, open: 1 };
    } else if (t < S.clash3) { // gold arc; braced behind it; blown back when it breaks
      col = COL.gold; const sw = inv(C.shield, C.shield + 0.36, t), push = smooth(C.shieldHit, C.shieldBreak, t), brk = t - C.shieldBreak;
      P.x = BASE[0] + 0.3 - push * 0.9; P.rz = -0.12 * smooth(C.shieldHit, C.shieldHit + 0.3, t) + Math.sin(t * 34) * 0.02 * (t > C.shieldHit ? 1 : 0); P.arms = [0.9, lerp(0.2, 1.6, ease.out(sw))]; br = -Math.PI / 2 + lerp(-0.6, 1.9, ease.out(sw)); P.eye = { expr: 'brow', dx: 0.4, open: 1 };
      if (brk > 0) { const u = clamp(brk / 0.7); P.x = lerp(BASE[0] - 0.6, BASE[0] - 1.4, ease.out(u)) + smooth(C.shieldBreak + 0.8, S.clash3, t) * 1.4; P.y = BASE[1] + Math.sin(u * Math.PI) * 1.0; P.rz = u < 1 ? u * TAU : 0; P.eye = { expr: u < 1 ? 'hurt' : 'brow', dx: 0.35, open: 1 }; P.flash = hit(t, C.shieldBreak, 0.9, 0.25); }
    } else if (t < S.turn) {   // the cobalt wave; the jade ramp; the strike
      const w1 = inv(C.wave - 0.45, C.wave, t), sw = inv(C.wave, C.wave + 0.7, t);
      col = t < C.ramp - 0.5 ? COL.cobalt : t < C.strike - 0.9 ? COL.jade : COL.verm;
      P.x = BASE[0] - 0.5 * w1 + 1.3 * ease.out(sw) * (1 - smooth(C.wave + 1, C.ramp - 0.4, t)); P.y = BASE[1] + Math.sin(clamp(sw) * Math.PI) * 1.8; P.rz = 0.3 * w1 * (1 - sw) - 0.35 * Math.sin(clamp(sw) * Math.PI); br = -Math.PI / 2 + lerp(lerp(1.2, 2.6, w1), 0.0, ease.out(sw)); P.arms = [1.2 * w1, 1.5]; P.eye = { expr: 'brow', dx: 0.4, open: 1 };
      if (t > C.ramp - 0.4) { const sw2 = inv(C.ramp, C.ramp + 0.45, t); br = -Math.PI / 2 + lerp(-0.4, 1.0, ease.out(sw2)); P.x = BASE[0]; P.y = BASE[1]; P.rz = -0.1; P.arms = [0.5, 1.0]; }
      if (t > C.ramp + 0.5) {  // up the ramp, a leap, the brush coming down
        const ur = inv(C.ramp + 0.5, C.strike - 0.4, t);
        if (ur < 1) { const p = catmull(RAMP, ur), g = gait(t * 3.4, 1); P.x = p[0]; P.y = p[1] + 0.45 + g.y; P.z = ZF; P.rz = -0.3; P.legs = g.legs; P.legRot = g.legRot; P.arms = [0.6, 1.5]; br = -Math.PI / 2 + 1.6; }
        else { const uj = inv(C.strike - 0.4, C.strike, t), top = catmull(RAMP, 1), fall = t - C.strike; P.x = lerp(top[0], 3.1, uj); P.y = top[1] + 0.45 + Math.sin(uj * Math.PI * 0.7) * 1.8; P.z = ZF; P.rz = lerp(-0.3, -0.9, uj); br = -Math.PI / 2 + lerp(2.4, -0.5, ease.in(uj)); P.arms = [1.4, 1.6];
          if (fall > 0) { const uf = clamp(fall / 1.1), k = ease.inOut2(uf); P.x = lerp(3.1, BASE[0], k); P.y = lerp(6.2, BASE[1], k) + Math.sin(uf * Math.PI) * 1.2; P.rz = -uf * TAU * (uf < 1 ? 1 : 0); br = -Math.PI / 2 + 1.1; P.arms = [0.6, 1.0]; } }
      }
    } else if (t < S.last + 0.1) { // colours drain; the brush drinks black; the whip; face-down in the spilled vermilion
      soak = smooth(C.drink + 0.5, C.drink + 2.0, t); col = COL.verm;
      P.eye = { expr: 'wide', dx: 0.35, dy: 0.15, open: 1 }; P.arms = [0.3, lerp(1.0, 0.4, soak)]; br = -Math.PI / 2 + lerp(1.1, 0.3, soak); P.rz = 0.05 * soak;
      const fl = t - C.thrown;
      if (fl > 0) { const dur = C.crash - C.thrown, u = clamp(fl / dur), k = u; P.x = lerp(BASE[0], IN[0], k); P.z = lerp(BASE[2], IN[1], k); P.y = lerp(BASE[1], FY + 0.06, k) + Math.sin(u * Math.PI) * 2.6; P.rz = u * TAU * 1.5 * (u < 1 ? 1 : 0); P.rx = smooth(0.7, 1, u) * Math.PI / 2; P.eye = { expr: 'hurt', open: 1 }; P.arms = [1.2, 1.2]; P.flash = hit(t, C.thrown, 1, 0.2); P.stain = smooth(0, 0.3, u) * 0.75;
        if (u >= 1) { const ub = clamp((fl - dur) / BOUNCE); P.x = lerp(IN[0], REST[0], ub); P.z = lerp(IN[1], REST[1], ub); P.y = FY + 0.06 + Math.sin(ub * Math.PI) * 0.9; P.rz = Math.sin(ub * Math.PI) * 0.25; P.sy = 1 + wobble(fl - dur - BOUNCE, 4, 6) * 0.05; } }
    } else if (t < S.leap) {   // peels himself off the boards; sees his own print; understands
      // up off the boards at REST; later one hop back into the vermilion, face-down in it again, and up
      const peel = ease.inOut(inv(peelT, peelT + 0.8, t)), uh = inv(C.stepIn, C.stepIn + 0.35, t), re = inv(C.stepIn + 0.35, C.stepIn + 1.25, t), dip = Math.sin(clamp(re) * Math.PI);
      P.x = lerp(REST[0], IN[0], ease.inOut2(uh)); P.z = lerp(REST[1], IN[1], ease.inOut2(uh)); P.y = FY + 0.06 + peel * 0.04 + Math.sin(uh * Math.PI) * 0.55; P.rx = (1 - peel) * Math.PI / 2 + dip * Math.PI / 2 * 0.98; P.rz = wobble(t - peelT - 0.8, 3, 4) * 0.12; P.stain = 0.75; P.paint = peel > 0.02 ? 1 : 0;
      const seen = smooth(C.look, C.look + 0.25, t), upk = smooth(C.look + 1.0, C.look + 1.4, t);
      P.eye = { expr: upk > 0.5 ? 'brow' : seen > 0.5 ? 'wide' : 'hurt', dx: 0.1, dy: lerp(-0.45 * seen, 0.45, upk), open: 1 }; P.arms = [0.3 + upk * 0.3, 0.3 + upk * 0.3]; soak = 1; br = -Math.PI / 2 + 0.2;
    } else {                   // folds down like a spring — and goes
      const sq = smooth(S.leap, C.jump - 0.05, t), u = leapU(t), p = catmull(leapPath, u), spin = smooth(C.jump + 0.2, C.flat, t), tuck = smooth(C.flat - 0.4, C.flat, t);
      P.x = p[0]; P.y = p[1]; P.z = p[2]; P.stain = 0.75; P.paint = 1; soak = 1;
      P.sy = t < C.jump ? 1 - sq * 0.55 : 1 + hit(t, C.jump, 0.5, 0.35); P.sx = t < C.jump ? 1 + sq * 0.25 : 1 - hit(t, C.jump, 0.2, 0.35);
      P.ry = spin * Math.PI * 3; P.rz = (1 - tuck) * Math.sin(t * 7) * 0.12; P.legs = [tuck, tuck, tuck, tuck]; P.arms = [0.2 * (1 - tuck), 0.2 * (1 - tuck)]; P.eye = { expr: 'brow', open: 1 }; br = -Math.PI / 2 + 0.2;
      if (t >= C.stamp) { // pressed to the brow for a breath, then he peels away and falls like a leaf
        const e = t - C.stamp, hold = 0.9, f = Math.max(0, e - hold), sw = Math.sin(f * 2.2); P.visible = e > hold;   // for a breath he simply is the seal
        const dr = smooth(0, 3.8, f), still = smooth(3.0, 4.3, f);
        P.x = lerp(sealWorld.x, -3.0, dr) + (f > 0 ? sw * 1.6 * (1 - still) : 0); P.y = sealWorld.y - f * f * 0.42 - f * 0.9; P.z = lerp(sealWorld.z + 0.25, -11.7, dr); P.ry = Math.PI * (1 - still); P.rz = f > 0 ? Math.cos(f * 2.2) * 0.55 * (1 - still) : 0.32; P.sx = P.sy = 1 + hit(t, C.stamp, 0.25, 0.3); P.eye = { expr: f > 0 ? 'happy' : 'brow', open: 1 }; P.legs = [0, 0, 0, 0]; P.arms = [0.5, 0.5];
        P.y = Math.max(P.y, FY + 0.1);
      }
    }
    return { P, br, col, soak };
  };
  const applyClawd = t => {
    const { P, br, col, soak } = clawdAt(t); clawd.pose(P);
    const b = t >= C.grab ? bigBrush : ctx.brush; b.group.rotation.z = br; b.setColor(col, 0.35); b.setSoak(soak);
    if (t >= C.grab) bigBrush.group.visible = t < C.jump;
    return P;
  };

  // ---------- fx ----------
  const bloomBurst = (t, t0, p, c, { n = 10, r = 2.2, dur = 1.1, seed = 1 } = {}) => {
    const e = t - t0; if (e < 0 || e > dur) return; const R = rng(seed * 577 + 3), k = e / dur;
    for (let i = 0; i < n; i++) { const a = R() * TAU, d = r * (0.2 + R() * 0.8) * ease.out(k), s = r * (0.5 + R() * 0.9) * (0.35 + 0.65 * ease.out(k)); fx.blooms.put(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * 0.8, p[2] + 0.1, s, s, R() * TAU, i % 4, c, (1 - k * k) * 0.75); }
    for (let i = 0; i < n; i++) { const a = R() * TAU, d = r * 1.6 * ease.out(k) * (0.5 + R()), s = (0.3 + R() * 0.4) * (1 - k); fx.stars.put(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * 0.8, p[2] + 0.2, s, s, e * 3 + i, i % 2 ? 3 : 0, [c[0] * 1.5 + 0.5, c[1] * 1.5 + 0.5, c[2] * 1.5 + 0.5], (1 - k) * 0.9); }
    inkSplash(fx.drops, t, t0, p[0], p[1], p[2] + 0.15, { n: 26, speed: 6, up: 5, g: 14, size: 0.26, dur: 1.2, seed: seed + 9, col: c, floor: FY });
  };
  const battleFx = t => {
    // ink pouring over the lip and across the boards
    if (t > C.pour && t < C.emerge + 1) for (let i = 0; i < 16; i++) { const c2 = (t * 1.5 + hash(i * 3)) % 1; fx.drops.put(lerp(8, 2, hash(i)) - c2 * 1.5, FY + 0.1 + 4 * c2 * (1 - c2) * 0.6, -10.9 - hash(i + 5) * 3.5, 0.14, 0.3, Math.PI, i % 2, LIN.ink, 1 - c2); }
    // the rising
    inkSplash(fx.drops, t, C.emerge, 4.6, FY + 0.1, -14.6, { n: 110, speed: 6, up: 11, g: 20, size: 0.4, dur: 1.8, seed: 21, floor: FY });
    inkSplash(fx.drops, t, C.roar, 1.2, 4.8, -13.8, { n: 60, speed: 8, up: 3, g: 10, size: 0.3, dur: 1.2, seed: 23, bias: [-5, 0, 0], floor: FY });
    // backdrop flats flopping down, scroll rods knocking
    puffBurst(fx.puffs, t, C.flats + 0.9, -3, FY + 0.2, -17.5, { n: 10, spread: 3, rise: 0.8, size: 0.9, dur: 0.8, seed: 31 }); puffBurst(fx.puffs, t, C.flats + 1.1, 3, FY + 0.2, -16.6, { n: 10, spread: 3, rise: 0.8, size: 0.9, dur: 0.8, seed: 33 });
    // paper: kraft scraps when the flats drop, gold leaf when the fan snaps open and when it shatters, tiles and dust off the roof
    scrapBurst(scraps, t, C.flats + 0.95, 0, FY + 0.4, -17, { n: 40, speed: 5, up: 4, size: 0.2, dur: 1.8, seed: 3, cols: [[0.85, 0.76, 0.62], [0.96, 0.9, 0.78]], floor: FY });
    scrapBurst(scraps, t, C.shield + 0.12, BASE[0] + 1.2, 3.4, z + 0.3, { n: 40, speed: 5, up: 3, size: 0.13, dur: 1.5, seed: 5, cols: GOLD, floor: FY });
    scrapBurst(scraps, t, C.shieldBreak, BASE[0] + 1.5, 3.4, z + 0.3, { n: 90, speed: 8, up: 5, size: 0.2, dur: 2.0, seed: 7, cols: GOLD, floor: FY, bias: [-5, 0, 0] });
    scrapBurst(scraps, t, tBurst, 2.0, 13.5, -14.4, { n: 120, speed: 9, up: 9, size: 0.28, dur: 2.6, seed: 9, cols: TEALS });
    puffBurst(fx.puffs, t, tBurst, 2.0, 13.0, -14.4, { n: 16, spread: 4, rise: 3, size: 1.8, dur: 1.2, seed: 91 });
    scrapBurst(scraps, t, C.touchdown, STAGE_SPOT[0], FY + 0.6, STAGE_SPOT[2], { n: 24, speed: 3, up: 3, size: 0.12, dur: 1.4, seed: 11, cols: PAPERS, floor: FY });
    scrapBurst(scraps, t, C.stamp, sealWorld.x, sealWorld.y, sealWorld.z + 0.4, { n: 110, speed: 9, up: 4, size: 0.2, dur: 2.6, seed: 13, cols: [[0.93, 0.16, 0.08], [1, 0.98, 0.92], [1.0, 0.8, 0.3]] });
    // brush loads: a flick of colour at each dip
    [[C.dip, POT.verm, LIN.verm], [S.clash2 + 0.25, POT.gold, LIN.gold], [S.clash3 + 0.15, POT.cobalt, LIN.cobalt], [C.ramp - 0.45, POT.jade, LIN.jade]].forEach(([t0, p, c], i) => inkSplash(fx.drops, t, t0, p[0], FY + 0.5, p[1], { n: 14, speed: 2.2, up: 4, g: 14, size: 0.14, dur: 0.8, seed: 40 + i, col: c, floor: FY }));
    // dodge whoosh, slash hit
    puffBurst(fx.puffs, t, C.dodge, BASE[0], FY + 0.5, ZF, { n: 5, spread: 0.9, rise: 0.5, size: 0.6, dur: 0.5, seed: 44 });
    bloomBurst(t, C.slashHit, [2.6, 5.3, z], LIN.verm, { n: 12, r: 2.4, seed: 2 }); inkSplash(fx.drops, t, C.slashHit, 2.8, 5.0, z, { n: 50, speed: 7, up: 5, g: 16, size: 0.3, dur: 1.3, seed: 51, bias: [4, 0, 0], floor: FY });
    // torrent against the shield: black spatter thrown back, gold sparks
    if (t > C.shieldHit && t < C.shieldBreak) for (let i = 0; i < 26; i++) { const c2 = (t * 2.6 + hash(i * 7)) % 1, a = (hash(i) - 0.5) * 2.6; fx.drops.put(-2.1 + Math.cos(a) * c2 * 2.6 * (0.4 + hash(i + 2)) + c2 * 1.2, 3.3 + Math.sin(a) * c2 * 2.8 - c2 * c2 * 1.5, z + 0.2, 0.2, 0.34, a + Math.PI / 2, i % 4, i % 5 ? LIN.ink : LIN.gold, 1 - c2); }
    if (t > C.shieldHit && t < C.shieldBreak) for (let i = 0; i < 8; i++) { const c2 = (t * 3 + hash(i * 5)) % 1; fx.stars.put(-2.3 + (hash(i) - 0.5) * 0.8, 3.3 + (hash(i + 3) - 0.5) * 2.4, z + 0.3, 0.5 * (1 - c2), 0.5 * (1 - c2), t * 4 + i, 0, [2.2, 1.6, 0.4], 1 - c2); }
    bloomBurst(t, C.shieldBreak, [-2.4, 3.4, z], LIN.gold, { n: 14, r: 2.6, seed: 3 }); inkSplash(fx.drops, t, C.shieldBreak, -2.4, 3.4, z, { n: 70, speed: 8, up: 5, g: 16, size: 0.32, dur: 1.3, seed: 53, bias: [-5, 0, 0], floor: FY });
    // the wave: foam riding its crest, then the crash
    if (t > C.wave + 0.3 && t < C.waveHit + 0.6) for (let i = 0; i < 12; i++) { const u = 0.45 + hash(i) * 0.55, p = ST.wave.point(u), c2 = (t * 1.4 + hash(i * 9)) % 1; fx.puffs.put(p[0] + (hash(i + 1) - 0.5), p[1] + 0.6 + c2 * 0.6, z + 0.3, 0.9 * (1 - c2 * 0.5), 0.9 * (1 - c2 * 0.5), i, i % 4, [0.9, 0.96, 1.0], (1 - c2) * 0.9); }
    bloomBurst(t, C.waveHit, [4.8, 3.6, z], LIN.cobalt, { n: 16, r: 3.4, dur: 1.4, seed: 4 }); inkSplash(fx.drops, t, C.waveHit, 4.6, 3.2, z, { n: 130, speed: 9, up: 9, g: 18, size: 0.36, dur: 1.6, seed: 55, col: LIN.cobalt, floor: FY });
    puffBurst(fx.puffs, t, C.waveHit, 4.6, 3.0, z + 0.3, { n: 18, spread: 4, rise: 2.2, size: 1.4, dur: 1.2, seed: 57 });
    // the strike
    bloomBurst(t, C.strike, [3.3, 6.0, z], LIN.gold, { n: 12, r: 2.2, seed: 5 }); bloomBurst(t, C.strike + 0.03, [3.6, 5.6, z], LIN.verm, { n: 8, r: 1.8, seed: 6 });
    // the drinking: every colour on the stage runs into its mouth
    const dk = t - C.drink - 0.2; if (dk > 0 && dk < 2.4 && D.headPos) { const m = [D.headPos[0] - 1.7, D.headPos[1] - 0.3, z + 0.2], src = [[ST.slash, LIN.verm], [ST.wave, LIN.cobalt], [ST.ramp, LIN.jade], [ST.wave2, LIN.cobalt]];
      for (let i = 0; i < 90; i++) { const [s, c] = src[i % src.length], u0 = hash(i * 13), t0 = hash(i * 7 + 1) * 1.3, e = (dk - t0) / 0.9; if (e < 0 || e > 1) continue; const p = s.point(u0), k = ease.in2(e), bend = Math.sin(e * Math.PI) * (hash(i) - 0.5) * 3; fx.drops.put(lerp(p[0], m[0], k) + bend * 0.4, lerp(p[1], m[1], k) + bend, m[2], 0.3 * (1 - k * 0.6), 0.5 * (1 - k * 0.6), Math.atan2(m[1] - p[1], m[0] - p[0]) - Math.PI / 2, i % 2, [lerp(c[0], 0.01, k * k), lerp(c[1], 0.01, k * k), lerp(c[2], 0.016, k * k)], 1); } }
    // the whip
    bloomBurst(t, C.whip + 0.05, [BASE[0], 2.4, z], LIN.ink, { n: 8, r: 1.8, seed: 7 });
    inkSplash(fx.drops, t, C.thrown + 0.3, POT.verm[0], FY + 0.3, POT.verm[1] - 0.4, { n: 40, speed: 3, up: 4, g: 14, size: 0.2, dur: 1.0, seed: 61, col: LIN.verm, floor: FY });
    inkSplash(fx.drops, t, C.crash, IN[0], FY + 0.1, IN[1] + 0.6, { n: 60, speed: 4.5, up: 5.5, g: 14, size: 0.22, dur: 1.1, seed: 65, col: LIN.verm, floor: FY });
    puffBurst(fx.puffs, t, C.crash + BOUNCE, REST[0], FY + 0.2, REST[1] + 0.6, { n: 8, spread: 1.3, rise: 0.6, size: 0.8, dur: 0.7, seed: 63 }); inkSplash(fx.drops, t, C.crash + BOUNCE, REST[0], FY + 0.1, REST[1] + 0.6, { n: 22, speed: 2.5, up: 3, g: 14, size: 0.13, dur: 0.8, seed: 66, col: LIN.verm, floor: FY });
    // re-inking, the spring, vermilion trailing off him in the air
    inkSplash(fx.drops, t, C.stepIn + 0.8, IN[0], FY + 0.1, IN[1] + 0.6, { n: 44, speed: 3.5, up: 4.5, g: 14, size: 0.2, dur: 0.9, seed: 67, col: LIN.verm, floor: FY });
    puffBurst(fx.puffs, t, C.jump, IN[0], FY + 0.2, IN[1], { n: 12, spread: 2.2, rise: 0.8, size: 1.0, dur: 0.8, seed: 69 });
    if (t > C.jump && t < C.stamp) for (let i = 0; i < 20; i++) { const back = i * 0.012 + hash(i) * 0.02, p = catmull(leapPath, clamp(leapU(t) - back)), c2 = (t * 2 + hash(i * 3)) % 1; fx.drops.put(p[0] + (hash(i) - 0.5) * 0.7, p[1] - c2 * 1.2, p[2], 0.14, 0.26, Math.PI, i % 2, LIN.verm, (1 - c2) * 0.9); }
    // THE SEAL
    const se = t - C.stamp; if (se >= 0 && se < 2.2) { const p = [sealWorld.x, sealWorld.y, sealWorld.z + 0.3], k = se / 2.2;
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, d = 1.2 + ease.out5(clamp(se / 0.7)) * 9, s = (1.6 - k) * (0.6 + hash(i) * 0.8); fx.stars.put(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d * 0.8, p[2], s, s, a, 3, [2.4, 2.1, 1.6], clamp(1 - se / 0.7)); }
      inkSplash(fx.drops, t, C.stamp, p[0], p[1], p[2], { n: 34, speed: 7, up: 3, g: 9, size: 0.22, dur: 1.6, seed: 71, col: LIN.verm, floor: -5 }); }
  };

  // ---------- one frame of the battle world ----------
  const frame = (t, camState, opt = {}) => {
    const W = applyWorld(ctx, t); ctx.setProps('none'); ctx.folk.forEach(f => f.pose({ visible: false })); ctx.dartRoot.visible = false; ctx.bigDrop.set([0, 0, 0], 0);
    const sh = Math.max(hit(t, C.emerge, 0.14, 0.8), hit(t, C.roar, 0.3, 1.3), hit(t, C.lunge1 + 0.32, 0.18, 0.4), hit(t, C.slashHit, 0.28, 0.5), hit(t, C.shieldBreak, 0.3, 0.6), hit(t, C.waveHit, 0.34, 0.8), hit(t, C.strike, 0.3, 0.5), hit(t, C.whip, 0.34, 0.6), hit(t, C.crash, 0.2, 0.4), hit(t, C.stamp, 0.6, 0.9)) * (opt.shake ?? 1);
    setCam(cam, camState, { t, breathe: opt.breathe ?? 0.03, seed: 31, shake: [noise(t * 41, 1) * sh, noise(t * 47, 2) * sh, 0] });
    T.fitSun([0, 4, -12], opt.sun ?? 28);
    setStageProps(t);
    ctx.dragonAt(t, cam);
    if (t >= C.stamp - 0.05) { D.sealMark.updateWorldMatrix(true, false); D.sealMark.getWorldPosition(sealWorld); }
    const P = applyClawd(t);
    // the fan: snapped open to take the torrent, shattered into flying blades when it gives way
    { const open = t < C.shield || t > C.shieldBreak + 1.7 ? 0 : spring((t - C.shield) * 2.2, 2.4, 0.42); fan.group.position.set(P.x + 0.85, FY + 1.35, ZF + 0.32); fan.group.rotation.z = 0.36; fan.set(open, t - C.shieldBreak, [-5, 1.5]); }
    // the roof: blown open where the dragon leaves, tiles flying home again as the ink recedes
    burstTiles(T.theatre.roof, t - tBurst, ROOF_HOLE, { radius: 10, back: smooth(C.recede0, C.recede0 + 2.6, t) });
    curImpact = [C.slashHit, C.shieldBreak, C.waveHit, C.strike, C.whip].some(c => t >= c && t < c + 0.13) || (t >= C.stamp && t < C.stamp + 0.2) ? 1 : 0;
    updateStrokes(t); battleFx(t);
    endFx(ctx);
    return { W, P };
  };
  const hp = t => (t < C.shieldBreak ? 10 : t < C.thrown ? 6 : 1), boss = t => key(t, [[C.slashHit, 1, ease.lin], [C.slashHit + 0.3, 0.8, ease.out], [C.waveHit, 0.8, ease.lin], [C.waveHit + 0.4, 0.48, ease.out], [C.strike, 0.48, ease.lin], [C.strike + 0.3, 0.26, ease.out], [C.drink + 0.4, 0.26, ease.lin], [C.drink + 2.2, 1, ease.sine], [C.stamp, 1, ease.lin], [C.stamp + 0.6, 0, ease.out]]);
  const hitAge = t => Math.min(...[C.shieldBreak, C.thrown].map(x => (t >= x ? t - x : 9))), bossHitAge = t => Math.min(...[C.slashHit, C.waveHit, C.strike, C.stamp].map(x => (t >= x ? t - x : 9)));
  const ui = (t, extra) => x => {
    hud(x, t, Math.min(smooth(C.hudIn, C.hudIn + 0.5, t), 1 - smooth(S.dry + 0.6, S.dry + 1.2, t)), { hp: hp(t), boss: boss(t), hitAge: hitAge(t), bossHitAge: bossHitAge(t) });
    bossBanner(x, t, C.banner, C.bannerDur);
    const at = (p, dy = 0) => { const [px, py] = screenOf(cam, p[0], p[1], p[2]); return [px, py + dy]; };
    const a1 = at([2.6, 5.4, z]), a2 = at([4.6, 4.0, z]), a3 = at([3.4, 6.2, z]), a4 = at([BASE[0] - 0.8, 3.2, z]), a5 = at([BASE[0], 3.2, z]);
    // ink bursts where blows land (vermilion for Clawd's, black for the dragon's)
    impactBurst(x, t, C.slashHit, a1[0], a1[1], { color: '#e23a22', size: 1.1, seed: 1 });
    impactBurst(x, t, C.shieldBreak, a4[0], a4[1], { color: '#16131a', size: 1.0, seed: 2 });
    impactBurst(x, t, C.waveHit, a2[0], a2[1], { color: '#2a52e6', size: 1.4, seed: 3 });
    impactBurst(x, t, C.strike, a3[0], a3[1], { color: '#e23a22', size: 1.2, seed: 4 });
    impactBurst(x, t, C.thrown, a5[0], a5[1], { color: '#16131a', size: 1.3, seed: 5 });
    extra?.(x);
  };
  let curImpact = 0;
  const post = (W, o) => ({ ...W.L.post, ao: 1.15, aoRadius: 0.5, maxBlur: 10, bloom: 0.26, bloomThreshold: 0.95, ...o, impact: curImpact });
  const mirror = W => ({ pre: r => { if (W.inked) T.mirror(r, cam, 0.85); else T.reflect.U.uReflOn.value = 0; } });
  const shot = (start, end, fn) => ({ start, end, draw: fn });
  const WIDE = { p: [0.3, 4.5, 6.2], l: [0.5, 4.25, -15], fov: 31 };

  // ---------- shots ----------
  const kLand = [[S.land, { p: [-1.5, 3.9, 5.5], l: [-3.2, 3.4, -12], fov: 32 }], [C.touchdown, { p: [-2.6, 2.9, -1.5], l: [-4.2, 2.3, -11.6], fov: 30 }, ease.inOut], [S.rise, { p: [-2.9, 2.7, -3.0], l: [-4.3, 2.2, -11.6], fov: 29 }, ease.sine]];
  const land = shot(S.land, S.rise, t => {
    const { W } = frame(t, camKey(t, kLand), { breathe: 0.05 });
    // the dart swoops in, flares, and unfolds back into a card, then into Clawd
    if (t < C.touchdown) { ctx.placeDart(t); clawd.pose({ visible: false }); }
    else if (t < C.unfoldBack) { const f = 1 - ease.out(inv(C.touchdown, C.touchdown + 0.28, t)), dr = ctx.dartRoot; dr.visible = true; dr.position.set(STAGE_SPOT[0], STAGE_SPOT[1] + 0.85 + wobble(t - C.touchdown, 4, 6) * 0.15, STAGE_SPOT[2]); const q0 = new THREE.Quaternion(); ctx.flyQuat(q0, [-0.6, -0.3, -0.7]); dr.quaternion.copy(q0).slerp(cam.quaternion, ease.out(inv(C.touchdown, C.touchdown + 0.3, t))); ctx.dart.set(f); dr.rotateY(ease.in(inv(C.unfoldBack - 0.2, C.unfoldBack, t)) * Math.PI * 1.5); clawd.pose({ visible: false }); }
    else { const sp = 1 - ease.out(inv(C.unfoldBack, C.unfoldBack + 0.35, t)); clawd.pose({ x: STAGE_SPOT[0], y: FY + 0.1 + Math.sin(inv(C.unfoldBack, C.unfoldBack + 0.35, t) * Math.PI) * 0.3, z: STAGE_SPOT[2], ry: sp * TAU * 1.5, arms: [0.3, 0.3], eye: { expr: 'open', dx: 0.3 * Math.sin(t * 2.2), open: blink(t, 2) } }); }
    puffBurst(fx.puffs, t, C.touchdown, STAGE_SPOT[0], FY + 0.3, STAGE_SPOT[2], { n: 9, spread: 1.4, rise: 0.6, size: 0.8, dur: 0.7, seed: 81 }); puffBurst(fx.puffs, t, C.unfoldBack, STAGE_SPOT[0], FY + 0.8, STAGE_SPOT[2], { n: 7, spread: 1.0, rise: 0.5, size: 0.6, dur: 0.6, seed: 83 }); endFx(ctx);
    return { scene: sc, camera: cam, hooks: mirror(W), post: post(W, { focus: distTo(cam, STAGE_SPOT[0], 2, STAGE_SPOT[2]), aperture: 7 }) };
  });
  const kRise = [[S.rise, WIDE], [C.roar - 1.1, { p: [0.3, 4.3, 5.2], l: [0.8, 4.3, -15], fov: 31 }, ease.sine], [C.roar - 0.2, { p: [-3.4, 1.9, -8.8], l: [2.2, 5.0, -14.2], fov: 38 }, ease.inOut], [S.ready, { p: [-3.0, 2.0, -8.4], l: [2.0, 4.8, -14.2], fov: 37 }, ease.sine]];
  const rise = shot(S.rise, S.ready, t => { const { W } = frame(t, camKey(t, kRise)); return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t), post: post(W, { focus: distTo(cam, 1.5, 4, ZF), aperture: 4 }) }; });
  const kReady = [[S.ready, { p: [-4.2, 2.9, -4.2], l: [-5.0, 2.1, -14.0], fov: 30 }], [S.clash1, { p: [-3.8, 2.8, -4.8], l: [-4.7, 2.2, -14.0], fov: 29 }, ease.sine]];
  const ready = shot(S.ready, S.clash1, t => { const { W, P } = frame(t, camKey(t, kReady), { shake: 0.3 }); return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t), post: post(W, { focus: distTo(cam, P.x, 2, P.z), aperture: 10, maxBlur: 12 }) }; });
  const kC1 = [[S.clash1, WIDE], [C.slash, { p: [0.2, 4.3, 4.6], l: [0.6, 4.2, -15], fov: 31 }, ease.sine], [S.clash2, { p: [0.4, 4.4, 5.4], l: [0.8, 4.3, -15], fov: 31 }, ease.sine]];
  const clash1 = shot(S.clash1, S.clash2, t => { const { W } = frame(t, camKey(t, kC1)); return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t), post: post(W, { focus: distTo(cam, 0, 4, ZF), aperture: 3 }) }; });
  // from the front rows, stage left: the gold arc near, the dragon beyond it, the scroll behind both
  const kC2 = [[S.clash2, { p: [-7.6, 3.2, -3.0], l: [-0.4, 3.6, -14.3], fov: 36 }], [C.shieldBreak, { p: [-7.0, 3.0, -3.8], l: [-0.6, 3.5, -14.3], fov: 35 }, ease.sine], [S.clash3, { p: [-6.6, 3.2, -3.4], l: [-0.6, 3.7, -14.3], fov: 36 }, ease.out]];
  const clash2 = shot(S.clash2, S.clash3, t => { const { W } = frame(t, camKey(t, kC2)); return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t), post: post(W, { focus: distTo(cam, -2.4, 3.3, ZF), aperture: 7 }) }; });
  const kC3 = [[S.clash3, { p: [0.2, 3.6, 2.6], l: [0.4, 4.2, -15], fov: 33 }], [C.waveHit + 0.6, { p: [0.6, 3.8, 3.4], l: [1.0, 4.2, -15], fov: 33 }, ease.sine], [C.ramp + 0.6, { p: [-1.4, 3.4, -3.6], l: [0.2, 3.8, -14.4], fov: 34 }, ease.inOut], [C.strike, { p: [-0.6, 4.4, -4.6], l: [2.4, 5.2, -14.4], fov: 34 }, ease.sine], [S.turn, { p: [0.0, 4.2, 0.5], l: [0.6, 4.2, -15], fov: 33 }, ease.out]];
  const clash3 = shot(S.clash3, S.turn, t => { const { W } = frame(t, camKey(t, kC3)); return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t), post: post(W, { focus: distTo(cam, 1, 4, ZF), aperture: 4 }) }; });
  const kTurn = [[S.turn, { p: [0.4, 3.2, -3.6], l: [1.2, 4.7, -14.5], fov: 36 }], [C.whip - 0.6, { p: [0.2, 3.0, -4.6], l: [1.3, 5.0, -14.5], fov: 35 }, ease.sine], [C.whip, { p: [-0.4, 4.3, 4.8], l: [-0.6, 4.0, -15], fov: 32 }, ease.out5], [S.last, { p: [-3.2, 6.4, -5.4], l: [-3.9, 1.3, -12.2], fov: 30 }, ease.inOut]];
  const turn = shot(S.turn, S.last, t => { const { W } = frame(t, camKey(t, kTurn)); return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t), post: post(W, { focus: distTo(cam, t < C.whip ? 1.4 : -5, 3, ZF), aperture: 5, saturation: lerp(1.16, 0.92, smooth(C.drink + 0.5, C.whip, t)) }) }; });
  // two seconds of the dragon leaving the stage for the sky, then a cut to Clawd on the boards
  const CLOSE = { p: [-3.2, 6.4, -5.4], l: [-3.9, 1.3, -12.2], fov: 30 }, cutIn = S.last + 2.0;
  const kLast = [[S.last, { p: [-2.6, 2.2, 7.5], l: [-1.6, 5.5, -11], fov: 40 }], [cutIn - 0.034, { p: [-2.8, 2.0, 8.4], l: [-0.8, 9.5, -9.5], fov: 44 }, ease.sine], [cutIn, CLOSE, ease.lin], [C.stepIn - 0.2, { p: [-3.3, 6.2, -5.6], l: [-3.9, 1.35, -12.3], fov: 30 }, ease.sine], [S.leap, { p: [-3.6, 5.2, -6.8], l: [-3.7, 1.5, -12.9], fov: 30 }, ease.inOut]];
  const last = shot(S.last, S.leap, t => {
    const { W } = frame(t, camKey(t, kLast), { sun: 34 }); const close = t >= cutIn;
    return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t, x => { const [px, py] = screenOf(cam, REST[0], FY + 1.5, REST[1]); iconBubble(x, t, px, py, '!', C.look + 0.35, 1.2); }), post: post(W, { focus: close ? distTo(cam, REST[0], 1.5, REST[1]) : 30, aperture: close ? 11 : 2, maxBlur: 13, saturation: close ? 1.1 : 0.96 }) };
  });
  const leap = shot(S.leap, S.seal, t => {
    const u = leapU(t), p = catmull(leapPath, u), follow = smooth(C.jump, C.jump + 0.5, t), near = smooth(C.flat - 0.6, C.flat + 0.6, t);
    const cp = [lerp(-3.6, 1.2, follow) + near * 1.0, lerp(5.2, p[1] - 1.4, follow), lerp(-6.8, 7.5, follow) - near * 2.2], cl = [lerp(-3.7, lerp(p[0], -1.6, 0.45), follow), lerp(1.5, p[1] + 0.9, follow), lerp(-12.9, -8.6, follow)];
    const { W } = frame(t, { p: cp, l: cl, fov: lerp(28, 40, follow) - near * 4 }, { sun: 36, breathe: 0.08 });
    return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t), mb: t > C.jump && t < C.flat ? 3 : 1, shutter: 0.5, post: post(W, { focus: distTo(cam, ...p), aperture: lerp(8, 5, follow), saturation: 1.02 }) };
  });
  const seal = shot(S.seal, S.dry, t => {
    const e = t - C.stamp, sp = [sealWorld.x, sealWorld.y, sealWorld.z];
    const k = ease.out(clamp(e / 2.6));
    const { W } = frame(t, { p: [lerp(0.2, 0.9, k), lerp(11.4, 10.8, k), lerp(2.0, 4.6, k)], l: [lerp(-1.4, -1.0, k), lerp(13.3, 12.9, k), -9], fov: lerp(30, 34, k) }, { sun: 36, breathe: 0.02 });
    void sp;
    return { scene: sc, camera: cam, hooks: mirror(W), overlay: ui(t), post: post(W, { focus: distTo(cam, -1.9, 13, -9), aperture: 6, saturation: lerp(1.02, 1.12, k), fade: e >= 0.2 ? clamp(1 - (e - 0.2) / 0.3) * 0.7 : 0, fadeCol: [1, 0.97, 0.9] }) };
  });
  ctx.battleFrame = frame; ctx.battleUi = ui; ctx.battlePost = post; ctx.battleMirror = mirror; ctx.sealWorld = () => sealWorld; ctx.stageProps = setStageProps;
  // outside the battle: strokes and dragon away, props where they start
  ctx.resetBattle = () => { for (const s of Object.values(ST)) s.mesh.visible = false; torrent.mesh.visible = false; D.group.visible = false; setStageProps(0); fan.set(0); burstTiles(T.theatre.roof, 0, ROOF_HOLE); };
  return [land, rise, ready, clash1, clash2, clash3, turn, last, leap, seal];
}
void spring;
