// Interaction effects (v3): every time characters or crews touch, fight, tease or react, something
// visible happens — impacts, dust, brawl clouds, speed lines, emote marks, rivalry lightning, the dots'
// "…" bubbles. This file only SCRIPTS them: interactFx(t, w) returns the list of effect instances for
// frame t (a pure function of t and the posed world), and toon.js draws them.
import { CUE, SLAMS } from './timeline.js';
import { L as LAY, M } from './layout.js';
import { FINAL_C } from './leads.js';
import { seg, sm, pulse } from './motion.js';
import { clamp, smooth } from './kit.js';
import { lauren, tibo } from './leads.js';

const ALT = LAY.altar.pos;
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function interactFx(t, w) {
  const L = [];
  const C = w.crews;
  if (!C) return L;
  const bot = (i, tt = t) => C.botState(i, tt), dot = (j, tt = t) => C.dotState(j, tt);
  const topOf = (S, m) => [S.pos[0], S.pos[1] + (S.lift ?? 0) + (m?.H ?? 0.32) * (S.squash ?? 1) + 0.12, S.pos[2]];
  const eyeOf = (S, m) => [S.pos[0], S.pos[1] + (S.lift ?? 0) + (m?.H ?? 0.32) * 0.6 * (S.squash ?? 1), S.pos[2]];
  const headL = () => add3(w.Ln.boneWorld('head').toArray(), [0, 0.3, 0]);
  const headT = () => add3(w.Tb.boneWorld('head').toArray(), [0, 0.335, 0]);   // v5: his taller spikes
  const footL = () => w.Lr.pose.pos, footT = () => w.Tr.pose.pos;
  const win = (a, b) => t >= a && t < b;
  const emote = (c, kind, t0, dur, size = 0.22, seed = 1) => { if (win(t0, t0 + dur)) L.push({ type: 'emote', c, kind, age: t - t0, size, seed, k: 1 - smooth(dur - 0.25, dur, t - t0) }); };
  const impact = (c, t0, size = 0.3, color = 'white') => { if (win(t0, t0 + 0.5)) L.push({ type: 'impact', c, age: t - t0, size, color }); };
  const dust = (c, t0, size = 0.35, dir = [0, 0]) => { if (win(t0, t0 + 0.9)) L.push({ type: 'dust', c, age: t - t0, size, dir }); };
  const speed = (from, to, t0, t1, width = 0.4) => { if (win(t0, t1)) L.push({ type: 'speed', from, to, age: t - t0, k: pulse(t, t0, t0 + 0.08, t1), width }); };
  const trail = (who, t0, t1, width = 0.35, back = 0.22) => {
    if (!win(t0, t1)) return;
    const f = who === 'L' ? lauren : tibo, h = who === 'L' ? 0.5 : 0.62;
    const a = f(Math.max(0, t - back)).pose.pos, b = f(t).pose.pos;
    speed([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], t0, t1, width);
  };
  const B = C.bots, D = C.dots;
  const BOXT = [M.box.pos[0], 0.55, M.box.pos[2]];

  // ================= ACT 1 =================
  // basking: a couple of hearts in the steam
  for (const i of [2, 5]) emote(topOf(bot(i), B[i]), 'heart', CUE.bask + 0.3 + 0.2 * i, 1.4, 0.12, 200 + i);
  // he struts in humming
  emote(headT(), 'note', CUE.tiboIn + 0.6, 1.6, 0.2, 201);
  // the box: the thud, the ta-da, the trembling, the GONG, every pop
  if (win(CUE.boxDown - 0.1, CUE.laughAt)) {
    impact(add3(M.box.pos, [0, 0.08, 0]), CUE.boxDown, 0.3);
    dust(M.box.pos, CUE.boxDown, 0.45);
    emote(headT(), 'sparkle', CUE.taDa, 1.0, 0.2, 202);
    for (const i of [1, 4]) emote(topOf(bot(i), B[i]), 'question', CUE.tapeRip + 0.1 * i, 0.9, 0.13, 203 + i);
    for (const i of [3, 6]) emote(topOf(bot(i), B[i]), 'sweat', CUE.shake + 0.05 * i, 0.6, 0.12, 205 + i);
    impact(BOXT, CUE.gong, 0.7, 'gold');
    dust(M.box.pos, CUE.gong, 0.7);
    CUE.dotPops.forEach((c, j) => {
      impact(add3(BOXT, [0.1 * (j % 3 - 1), 0.4, -0.1]), c + 0.18, 0.18, j % 2 ? 'pink' : 'cyan');
      dust(C.dm(j), c + 0.5, 0.2);
    });
    emote(headT(), 'sparkle', CUE.dotsPose, 1.0, 0.22, 207);
    for (const i of [0, 2, 5, 7]) emote(topOf(bot(i), B[i]), 'surprise', CUE.gong + 0.05 + 0.04 * i, 0.7, 0.13, 208 + i);
  }
  // v5: the FREE GIFT — OpenClaw pops out last (a pink pop), lands, a "!" — and bolts for the grass by her rock
  if (w.moltyAt && win(CUE.molPop - 0.1, CUE.molHide + 1)) {
    impact(add3(BOXT, [0, 0.42, -0.1]), CUE.molPop + 0.12, 0.2, 'red');
    const land = w.moltyAt(CUE.molPop + 0.42);
    if (land) dust(land.pos, CUE.molPop + 0.42, 0.22);
    if (w.molty) emote(w.molty, 'surprise', CUE.molDash - 0.2, 0.5, 0.11, 406);
    const d0 = w.moltyAt(CUE.molDash + 0.05);
    if (d0) dust(d0.pos, CUE.molDash + 0.05, 0.25, [-1, -0.6]);
    for (let k = 0; k < 4; k++) { const tk = CUE.molDash + 0.25 + 0.2 * k, m = w.moltyAt(tk); if (m && m.vis) dust(m.pos, tk, 0.16, [-1, -0.3]); }
    // a streak behind it as it bolts
    if (win(CUE.molDash + 0.1, CUE.molHide)) { const a = w.moltyAt(t - 0.14), b = w.moltyAt(t); if (a && b) speed([a.pos[0], a.pos[1] + 0.22, a.pos[2]], [b.pos[0], b.pos[1] + 0.22, b.pos[2]], CUE.molDash + 0.1, CUE.molHide, 0.22); }
    emote(headT(), 'question', CUE.molDash + 0.05, 0.9, 0.18, 407);
  }
  // v5: at the line they glance down at it — a "?" each — and it glares up
  if (win(CUE.molGlance, CUE.crouch + 0.2)) {
    emote(headL(), 'question', CUE.molGlance + 0.1, 0.6, 0.18, 408);
    emote(headT(), 'question', CUE.molGlance + 0.15, 0.55, 0.18, 409);
  }
  // "temu knockoff": she cackles; her bots too; the dots sulk — he folds his arms, unbothered, and it dies
  if (win(CUE.laughAt, CUE.costume)) {
    emote(headL(), 'laugh', CUE.laughAt, CUE.laughStop - CUE.laughAt, 0.22, 210);
    for (const i of [1, 3, 5, 7]) emote(topOf(bot(i), B[i]), 'laugh', CUE.laughAt + 0.1 + 0.04 * i, 1.6, 0.12, 211 + i);
    for (const j of [0, 2, 4]) emote(topOf(dot(j), D[j]), 'gloom', CUE.laughAt + 0.2, 1.3, 0.14, 220 + j);
    emote(headT(), 'sweat', CUE.laughAt + 0.15, 1.1, 0.2, 224);
    emote(headL(), 'anger', CUE.laughStop, 1.4, 0.22, 225);
    emote(headT(), 'sparkle', CUE.unfazed + 0.3, 1.0, 0.2, 226);
    emote(topOf(bot(0), B[0]), 'surprise', CUE.scrapGrab - 0.25, 0.7, 0.14, 227);   // the idea
  }
  // the costume: it pops up; it waddles (a tune); the bots fall about; Lauren giggles; Tibo deadpan
  if (win(CUE.costume - 0.1, CUE.faceOff)) {
    dust(M.behindRock, CUE.costume, 0.3);
    emote(topOf(bot(0), B[0]), 'note', CUE.waddle[0], CUE.walkBack - CUE.waddle[0], 0.15, 230);
    for (const i of [2, 4, 6]) emote(topOf(bot(i), B[i]), 'laugh', CUE.laughBots + 0.05 * i, 1.6, 0.12, 231 + i);
    emote(headL(), 'laugh', CUE.giggle, 1.4, 0.2, 237);
    emote(headT(), 'gloom', CUE.laughBots, 1.5, 0.2, 238);
    for (const j of [3, 5]) emote(topOf(dot(j), D[j]), 'anger', CUE.costume + 0.4 + 0.1 * j, 1.6, 0.12, 239 + j);
  }
  // the bump: the costumed bot backs into Alfred
  if (win(CUE.bump - 0.1, CUE.faceOff + 1)) {
    const b = bot(0), d = dot(1);
    impact([(b.pos[0] + d.pos[0]) / 2, 0.2, b.pos[2]], CUE.bump, 0.22);
    emote(topOf(b, B[0]), 'surprise', CUE.bump + 0.05, 0.9, 0.16, 1);
    emote(topOf(d, D[1]), 'surprise', CUE.bump + 0.1, 0.9, 0.16, 2);
  }
  // round 1 — the glare: lightning between their eyes; anger marks
  if (win(CUE.glare, CUE.pounce + 0.1)) {
    const b = bot(0), d = dot(1);
    L.push({ type: 'lightning', a: eyeOf(b, B[0]), b: eyeOf(d, D[1]), age: t - CUE.glare, k: pulse(t, CUE.glare, CUE.glare + 0.2, CUE.pounce), seed: 3 });
    emote(topOf(b, B[0]), 'anger', CUE.glare + 0.1, 1.9, 0.15, 3);
    emote(topOf(d, D[1]), 'anger', CUE.glare + 0.25, 1.9, 0.15, 4);
  }
  // the pounce → the brawl cloud (with the cardboard costume bits flying out)
  impact([C.BC[0], 0.25, C.BC[2]], CUE.brawlFrom - 0.02, 0.5);
  if (win(CUE.brawlFrom - 0.1, CUE.lookUp)) {
    L.push({ type: 'brawl', c: [C.BC[0], 0, C.BC[2]], r: 0.58, bitsK: 1 - sm(t, CUE.reinflate, CUE.reinflate + 0.8), age: t - CUE.brawlFrom, dur: CUE.reveal + 0.3 - CUE.brawlFrom, hits: CUE.brawlHits.map((h) => h - CUE.brawlFrom), k: sm(t, CUE.brawlFrom - 0.08, CUE.brawlFrom + 0.12) * (1 - sm(t, CUE.clear, CUE.reveal)), seed: 7, roll: [0.25, 0.08], bits: ['beret', 'glasses', 'bowtie', 'cardboard', 'star', 'cardboard'] });
  }
  // the reveal: Alfred dizzy, the victor sparkles, the crowds react
  if (win(CUE.reveal, CUE.reinflate + 0.6)) {
    emote(add3(C.BC, [0, 0.2, 0]), 'dizzy', CUE.reveal, CUE.reinflate - CUE.reveal, 0.2, 5);
    emote(topOf(bot(0), B[0]), 'sparkle', CUE.victory, 1.0, 0.2, 6);
    for (let i = 1; i < 8; i += 2) emote(topOf(bot(i), B[i]), 'note', CUE.laughPoint + 0.1 * i, 1.2, 0.13, 10 + i);
    for (const j of [0, 3, 5]) emote(topOf(dot(j), D[j]), 'gloom', CUE.reveal + 0.2, 1.6, 0.16, 20 + j);
    dust(add3(C.BC, [0, 0.02, 0]), CUE.clear + 0.2, 0.5);
    emote(headL(), 'laugh', CUE.laughPoint, 1.6, 0.2, 30);
    emote(headT(), 'gloom', CUE.facepalm, 1.0, 0.22, 31);
    impact(add3(C.BC, [0, 0.12, 0]), CUE.reinflate, 0.25);
    dust(add3(C.BC, [0, 0.02, 0]), CUE.reinflate, 0.3);
  }
  // ================= ACT 2 =================
  if (win(CUE.go - 0.1, CUE.go + 1.2)) { dust(footL(), CUE.go, 0.4, [0, -1]); trail('L', CUE.go, CUE.go + 1.1); }
  // "slow morning": a "…" over every dot; his double take; his useless claps; her laugh over her shoulder
  if (win(CUE.go, CUE.zoom + 2.5)) {
    for (let j = 0; j < 8; j++) emote(topOf(dot(j), D[j]), 'typing', CUE.stall + 0.08 * j, CUE.reset1 + 0.1 - CUE.stall - 0.08 * j, 0.1, 300 + j);
    emote(headT(), 'surprise', CUE.tiboBack, 0.8, 0.22, 310);
    emote(headT(), 'sweat', CUE.clap + 0.2, CUE.coverFlip1 - CUE.clap, 0.22, 311);
    emote(headL(), 'laugh', CUE.clap, 1.0, 0.2, 312);
    // the rocket start: a dust burst at the line, streaks behind every dot, behind him
    dust([0.75, 0.02, 2.3], CUE.zoom, 0.7, [0, -1]);
    for (let j = 0; j < 8; j += 2) { const tt0 = CUE.zoom + 0.05; if (win(tt0, CUE.passL + 0.6)) { const a = dot(j, t - 0.18).pos, b = dot(j, t).pos; speed([a[0], a[1] + 0.15, a[2]], [b[0], b[1] + 0.15, b[2]], tt0, CUE.passL + 0.6, 0.3); } }
    trail('T', CUE.zoom + 0.3, CUE.bridgeT, 0.45, 0.25);
    emote(headL(), 'shock', CUE.passL - 0.1, 0.9, 0.24, 313);
    dust(footL(), CUE.passL - 0.1, 0.4);
  }
  // "if only you had the compute": empty batteries, the heap, the skid, the poke, the bite, the wave, the reset
  if (win(CUE.dotsLow - 0.1, CUE.laurenRun + 1.5)) {
    for (let j = 0; j < 8; j++) emote(topOf(dot(j), D[j]), 'battery', CUE.dotsLow + 0.04 * j, CUE.dotsEmpty + 0.45 - CUE.dotsLow - 0.04 * j, 0.17, 318 + j * 0.01);
    dust(add3(M.heap, [0, 4.1, 0]), CUE.dotsEmpty + 0.1, 0.5);
    emote(add3(M.heap, [0, 4.85, 0]), 'zzz', CUE.dotsEmpty + 0.3, CUE.dotsWake - CUE.dotsEmpty - 0.3, 0.2, 321);
    dust(footT(), CUE.skid - 0.1, 0.45, [0, -1]);
    emote(headT(), 'surprise', CUE.skid - 0.05, 0.6, 0.2, 322);
    emote(headT(), 'sweat', CUE.poke + 0.45, 1.6, 0.2, 323);
    emote(headL(), 'sparkle', CUE.chomp + 0.05, 1.3, 0.22, 324);
    for (const i of [0, 3, 6]) emote(topOf(bot(i), B[i]), 'heart', CUE.chew + 0.05 * i, 1.1, 0.12, 325 + i);
    emote(headT(), 'sweat', CUE.chew + 0.4, 1.2, 0.2, 333);
    emote(headL(), 'note', CUE.stepOver + 0.1, 1.0, 0.18, 330);
    for (const i of [1, 4, 7]) emote(topOf(bot(i), B[i]), 'laugh', CUE.byeBye + 0.05 * i, 0.9, 0.12, 331 + i);
    emote(headT(), 'anger', CUE.byeBye + 0.15, 0.9, 0.22, 336);
    impact(add3(M.heap, [0, 4.4, 0]), CUE.dotsWake - 0.02, 0.4);
    for (let j = 1; j < 8; j += 2) emote(topOf(dot(j), D[j]), 'sparkle', CUE.dotsWake + 0.1, 0.9, 0.13, 337 + j);
    dust(footT(), CUE.scoop, 0.4, [0, 1]);
    emote(headL(), 'shock', CUE.gasp, 1.0, 0.26, 345);
    emote(headL(), 'steam', CUE.laurenRun - 0.2, 1.6, 0.22, 346);
  }
  // the ride and the stair
  trail('T', CUE.scoop + 0.3, CUE.toriiT - 0.3, 0.4, 0.22);
  trail('L', CUE.laurenRun + 0.2, CUE.toriiL - 0.5, 0.3, 0.2);
  // "works while you sleep": she naps on her bots' conveyor; he puffs; she sleeps past; the spam
  if (win(CUE.toriiT - 0.3, CUE.leap + 1)) {
    emote(headT(), 'sweat', CUE.toriiT + 0.3, CUE.spam[0] - CUE.toriiT - 0.3, 0.2, 350);
    for (let j = 0; j < 8; j += 3) emote(topOf(dot(j), D[j]), 'sweat', CUE.toriiT + 0.4 + 0.1 * j, 2.2, 0.12, 351 + j);
    emote(headL(), 'zzz', CUE.asleep, CUE.summit - CUE.asleep, 0.22, 355);
    emote(headT(), 'shock', CUE.passTibo - 0.1, 0.8, 0.22, 356);
    emote(headT(), 'sweat', CUE.spam[0], CUE.spam[5] - CUE.spam[0] + 0.4, 0.2, 131);
    trail('T', CUE.spam[0], CUE.summit, 0.4, 0.22);
    trail('L', CUE.relay + 0.4, CUE.summit, 0.4, 0.25);
    emote(headL(), 'surprise', CUE.summit + 0.05, 0.6, 0.2, 357);
    dust(footL(), CUE.leap, 0.3); dust(footT(), CUE.leap, 0.3);
  }
  // ================= ACT 3 =================
  // the tug: rivalry lightning between them; the crews' brawl cloud — right through the "sunrise", until it lifts
  if (win(CUE.grab, CUE.lift + 1)) {
    impact([ALT[0], ALT[1] + 0.55, ALT[2] - 0.95], CUE.grab, 0.35, 'gold');
    const hl = w.Ln.boneWorld('head').toArray(), ht = w.Tb.boneWorld('head').toArray();
    L.push({ type: 'lightning', a: add3(hl, [0.12, 0.02, 0]), b: add3(ht, [-0.12, 0.02, 0]), age: t - CUE.grab, k: pulse(t, CUE.grab + 0.4, CUE.grab + 0.7, CUE.lift), seed: 9 });
    for (const h of CUE.heave) impact([ALT[0], ALT[1] + 0.55, ALT[2] - 0.95], h, 0.18);
    const TB = [ALT[0] - 1.35, ALT[1], ALT[2]];
    if (win(CUE.crewBrawl - 0.1, CUE.lift + 0.5)) L.push({ type: 'brawl', c: TB, r: 0.72, age: t - CUE.crewBrawl, dur: CUE.lift + 0.5 - CUE.crewBrawl, hits: CUE.brawlHits2.map((h) => h - CUE.crewBrawl), k: sm(t, CUE.crewBrawl - 0.1, CUE.crewBrawl + 0.2) * (1 - sm(t, CUE.lift, CUE.lift + 0.3)), seed: 13, roll: [0.15, 0], bits: ['beret', 'glasses', 'star', 'star', 'bowtie'] });
  }
  // the "sun" lifts on out of the clouds — the fight stops dead; the BUTT
  if (win(CUE.lift - 0.2, CUE.braam + 1.5)) {
    for (const i of [1, 4, 6]) emote(topOf(bot(i), B[i]), 'surprise', CUE.lift + 0.15 + 0.04 * i, 0.8, 0.12, 362 + i);
    for (const j of [0, 3, 5]) emote(topOf(dot(j), D[j]), 'surprise', CUE.lift + 0.2 + 0.04 * j, 0.8, 0.12, 370 + j);
    emote(headL(), 'shock', CUE.lift + 0.1, 0.9, 0.26, 384);
    emote(headT(), 'shock', CUE.lift + 0.15, 0.9, 0.26, 385);
    emote(headL(), 'sweat', CUE.standFrom + 1.2, CUE.turnTo - CUE.standFrom - 1.2, 0.22, 150);
    emote(headT(), 'sweat', CUE.standFrom + 1.3, CUE.turnTo - CUE.standFrom - 1.3, 0.22, 151);
    // v5: its face comes round — fear, not hearts: a jolt, then sweat until the BRAAAM
    emote(headL(), 'surprise', CUE.aww - 0.05, 0.6, 0.24, 386);
    emote(headT(), 'surprise', CUE.aww + 0.03, 0.6, 0.24, 387);
    emote(headL(), 'sweat', CUE.aww + 0.3, CUE.braam - CUE.aww - 0.3, 0.22, 152);
    emote(headT(), 'sweat', CUE.aww + 0.35, CUE.braam - CUE.aww - 0.35, 0.22, 153);
    emote(headL(), 'shock', CUE.braam, 1.2, 0.26, 388);
    emote(headT(), 'shock', CUE.braam + 0.04, 1.2, 0.26, 389);
  }
  // the gift
  if (win(CUE.place - 0.3, CUE.charge)) {
    emote(headL(), 'heart', CUE.warmth + 0.2, 1.4, 0.2, 160);
    emote(headT(), 'sparkle', CUE.relight + 0.5, 1.2, 0.22, 161);
  }
  // the sunset bite, the new light, the glance — and the final brawl
  if (win(CUE.bite - 0.2, CUE.lunge)) {
    emote(headL(), 'heart', CUE.bite + 0.3, 1.4, 0.18, 170);
    emote(headT(), 'heart', CUE.bite + 0.45, 1.4, 0.18, 171);
    emote(headT(), 'surprise', CUE.lightOn + 0.05, 0.8, 0.2, 172);
    L.push({ type: 'lightning', a: add3(w.Ln.boneWorld('head').toArray(), [0.12, 0.02, 0]), b: add3(w.Tb.boneWorld('head').toArray(), [-0.12, 0.02, 0]), age: t - CUE.glance, k: pulse(t, CUE.glance, CUE.glance + 0.15, CUE.lunge), seed: 17 });
  }
  // v5: THE HIT — a gold flash out of the button on the boom; a huge gold starburst where the ring strikes its belly
  if (win(CUE.boom - 0.05, CUE.ringLock + 1)) {
    if (w.button) { const bp = w.button.getWorldPosition ? w.button.getWorldPosition(new (w.button.position.constructor)()).toArray() : null; if (bp && win(CUE.boom, CUE.boom + 0.6)) L.push({ type: 'flash', c: bp, age: t - CUE.boom, life: 0.6, size: 1.6, color: 'gold' }); }
    if (w.museBelly) {
      if (win(CUE.ringLock, CUE.ringLock + 0.5)) L.push({ type: 'impact', c: w.museBelly, age: t - CUE.ringLock, size: 7, color: 'gold', push: 3, maxScr: 0.75 });
      if (win(CUE.ringLock + 0.06, CUE.ringLock + 0.56)) L.push({ type: 'impact', c: w.museBelly, age: t - CUE.ringLock - 0.06, size: 4.5, color: 'white', push: 3.2, seed: 9, maxScr: 0.6 });
    }
  }
  // v5c/v5d: Clawd — a "!" from her, a "?" from him; it spots her sleeping bots ("!"); its glow builds (an aura
  // behind it); the burst as its arms go up; then ONE bolt at a time leaps along her row, bot to bot — each lights up
  // with a pop, a sparkle and its own aura; the spring-up: a ring of pops; his sweat
  if (win(CUE.clawdIn, CUE.glance + 0.2)) {
    emote(headL(), 'surprise', CUE.clawdIn + 0.75, 0.6, 0.2, 500);
    emote(headL(), 'heart', CUE.clawdHi + 0.1, 1.0, 0.18, 501);
    emote(headT(), 'question', CUE.clawdHi + 0.2, 0.9, 0.2, 502);
    if (w.buddy) {
      const BU = w.buddy;
      emote(add3(BU, [0, 0.08, 0]), 'surprise', CUE.clawdSee + 0.05, 0.7, 0.12, 505);
      if (win(CUE.clawdCharge, CUE.finalBrawl)) L.push({ type: 'powerAura', c: add3(BU, [0, -0.12, 0]), size: 0.4, age: t - CUE.clawdCharge, k: sm(t, CUE.clawdCharge, CUE.clawdUp) * (1 - sm(t, CUE.finalBrawl - 0.35, CUE.finalBrawl)), seed: 640 });
      if (win(CUE.clawdUp, CUE.clawdUp + 0.5)) L.push({ type: 'impact', c: add3(BU, [0, 0.0, 0]), age: t - CUE.clawdUp, size: 0.3, color: [2.0, 0.75, 0.3], maxScr: 0.2, glow: 0.7 });
      let prev = add3(BU, [0, 0.0, 0]);
      CUE.botCharge.forEach((tc, i) => {
        const S = bot(i), top = topOf(S, B[i]);
        const mid = [S.pos[0], S.pos[1] + 0.16, S.pos[2]];
        if (win(tc - 0.22, tc + 0.3)) L.push({ type: 'lightning', a: prev, b: mid, age: t - tc + 0.22, k: pulse(t, tc - 0.22, tc - 0.12, tc + 0.3), seed: 600 + i, color: [2.4, 0.55, 0.12] });
        impact(add3(mid, [0, 0.02, 0]), tc, 0.26, [2.0, 1.0, 0.5]);
        emote(top, 'sparkle', tc + 0.1, 1.2, 0.12, 610 + i);
        if (win(tc, CUE.finalBrawl)) L.push({ type: 'powerAura', c: [S.pos[0], S.pos[1] + (S.lift ?? 0) + 0.15 * (S.squash ?? 1), S.pos[2]], size: 0.3, age: t - tc, k: sm(t, tc, tc + 0.12) * (1 - sm(t, CUE.finalBrawl - 0.35, CUE.finalBrawl)), seed: 620 + i });
        prev = mid;
      });
      for (let i = 0; i < 8; i++) dust(bot(i).pos, CUE.powered + 0.32, 0.22);
    }
    emote(headT(), 'sweat', CUE.powered + 0.3, CUE.glance - CUE.powered - 0.3, 0.22, 503);
    emote(headL(), 'sparkle', CUE.powered + 0.2, 1.2, 0.2, 504);
  }
  // Muse EXPLODES: a kaiju cloud-burst of swirling Ōkami puffs where it stood (with its own puffs flying out)
  if (w.clawdCenter && win(CUE.shatter - 0.05, CUE.shatter + 5.5)) {
    // v5: the puffs fall under the cliff into the cloud sea (floor = the sea's surface)
    L.push({ type: 'cloudBurst', c: w.clawdCenter, r: 15, age: t - CUE.shatter, life: 5.4, seed: 7, g: 9.8, floor: 24 });
  }
  if (win(CUE.lunge, 200)) {
    L.push({ type: 'brawl', c: [FINAL_C[0], ALT[1], FINAL_C[2]], r: 0.95, age: t - CUE.finalBrawl, dur: 10, hits: [0.1, 0.45, 0.8, 1.15, 1.5, 1.9, 2.3, 2.7, 3.1], k: sm(t, CUE.finalBrawl - 0.15, CUE.finalBrawl + 0.15), seed: 19, roll: [0.1, 0.05], bits: ['beret', 'glasses', 'bowtie', 'star', 'star'] });
  }
  // the stinger: OpenClaw makes the summit at last, panting — dives into the brawl — punted out, splat, on
  // its back; a petal settles on its belly
  if (w.molty && win(CUE.claw - 0.2, CUE.fadeOut + 1)) {
    emote(w.molty, 'sweat', CUE.claw + 0.1, CUE.wave - CUE.claw, 0.1, 400);
    emote(w.molty, 'surprise', CUE.wave - 0.05, 0.5, 0.1, 401);
    impact([FINAL_C[0] - 0.75, ALT[1] + 0.4, FINAL_C[2] - 0.45], CUE.mPunt, 0.3);
    dust(w.molty, CUE.mLand, 0.35);
    emote(w.molty, 'dizzy', CUE.mLand + 0.05, CUE.petal - CUE.mLand, 0.1, 402);
    emote(add3(w.molty, [0, -0.2, 0]), 'petal', CUE.petal - 1.1, 2.5, 0.12, 403);
  }
  // the race: OpenClaw first off the line — a trail of little gold stars; spun round; flattened by the dots
  if (w.moltyAt && win(CUE.molIn, CUE.molFlip + 2)) {
    for (let k = 0; k < 9; k++) {
      const tk = CUE.go + 0.12 + 0.13 * k, m = w.moltyAt(tk);
      if (m && m.vis) impact([m.pos[0], m.pos[1] + 0.12, m.pos[2]], tk, 0.12, 'gold');
    }
    if (w.molty) {
      emote(w.molty, 'dizzy', CUE.molPassed - 0.2, 1.4, 0.09, 404);
      impact(w.molty, CUE.molFlip, 0.25);
      dust(w.molty, CUE.molFlip + 0.45, 0.3);
      emote(w.molty, 'dizzy', CUE.molFlip + 0.5, 2.2, 0.09, 405);
    }
  }
  return L;
}

// the reset-button presses: when each one hits, and its kind (for the button pop, the camera punch,
// the screen mark)
export function pressAt(t) {
  let best = null;
  for (const [c, kind] of SLAMS) {
    const age = t - c;
    if (age >= -0.12 && age < 0.65 && (!best || Math.abs(age) < Math.abs(best.age))) best = { c, kind, age };
  }
  return best;
}
export function popK(t) {
  let k = 0;
  for (const [c, kind] of SLAMS) k = Math.max(k, pulse(t, c - 0.1, c, c + (kind === 'big' ? 0.6 : 0.42)) * (kind === 'empty' ? 0.6 : 1));
  return k;
}
