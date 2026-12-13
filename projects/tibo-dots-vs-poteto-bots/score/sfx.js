// Sound design for the gags. Mono buffers (or [L, R] pairs where noted), all starting at t = 0.
// The hit point of every effect is at its first sample unless the name says otherwise
// (e.g. preWhoosh peaks at `pre` seconds — the caller schedules it `pre` early).
import { SR, TAU, mtof, rng, SVF, alloc, fsin, noiseAt, clamp, smooth, tailFade, filt, sum, scale } from './dsp.js';
import { bell, rin, ks, membrane } from './inst.js';

const R = rng(31337);
const env = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; };
const noise = (sec, seed) => { const b = alloc(sec), n = noiseAt(seed ?? R()); for (let i = 0; i < b.length; i++) b[i] = n(); return b; };
const sine = (sec, f) => { const b = alloc(sec); let p = 0; for (let i = 0; i < b.length; i++) { p += (typeof f === 'function' ? f(i / SR) : f) / SR; b[i] = fsin(p); } return b; };
const expd = (d, a = 0.0005) => (t) => Math.min(1, t / a) * Math.exp(-t / d);

// ---- the reset snap: crisp finger snap (skin crack + band at ~2.2 k + a palm thock) ----
export function snap(o = {}) {
  const big = o.big ?? 0;
  const crack = env(filt(noise(0.08, 0.123), 'hp', 2200, 0.7), expd(0.004 + 0.002 * big, 0.0002));
  const band = env(filt(noise(0.1, 0.456), 'bp', 2100, 2.2), expd(0.016 + 0.01 * big, 0.0003));
  const thock = env(sine(0.06, (t) => 210 + 300 * Math.exp(-t / 0.004)), expd(0.009));
  const parts = [[crack, 1.0], [band, 1.3], [thock, 0.35]];
  if (big) {
    parts.push([env(sine(0.6, (t) => 48 + 90 * Math.exp(-t / 0.03)), expd(0.22, 0.001)), 0.9 * big]);
    parts.push([env(filt(noise(0.5, 0.789), 'lp', 900), expd(0.09, 0.001)), 0.5 * big]);
  }
  return scale(sum(...parts), o.vel ?? 1);
}
// the EMPTY snap: a dry little click — fingers that don't connect
export function dryClick(o = {}) {
  const c = env(filt(noise(0.04, 0.9), 'bp', 1400, 1.5), expd(0.006, 0.0003));
  const t = env(sine(0.04, 520), expd(0.005));
  return scale(sum([c, 1], [t, 0.25]), o.vel ?? 1);
}
// soft ↻ whoosh that circles the stereo field (returns [L, R])
export function swirl(dur = 0.7, o = {}) {
  const n = noise(dur + 0.05, o.seed ?? 0.333);
  const b = filt(n, 'bp', (t) => 500 * Math.pow(o.up ?? 9, clamp(t / dur, 0, 1)), 1.6);
  const L = alloc(dur + 0.05), Rr = alloc(dur + 0.05);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    const e = Math.sin(Math.PI * u) ** 1.4 * 0.7;
    const ang = (o.dir ?? 1) * TAU * u * 1.0 + Math.PI;
    const p = 0.5 + 0.45 * Math.sin(ang);
    L[i] = b[i] * e * Math.cos(p * Math.PI / 2);
    Rr[i] = b[i] * e * Math.sin(p * Math.PI / 2);
  }
  return [L, Rr];
}
// bead pop: a small glassy tick
export function beadPop(o = {}) {
  const f = o.f ?? 5200;
  const b = bell(f, { decay: 0.06, ratio: 2.41, index: 1.2 });
  const c = env(filt(noise(0.01, o.seed ?? 0.62), 'hp', 6000), expd(0.0007));
  return scale(sum([b, 1.6], [c, 0.4]), o.vel ?? 1);
}
// steam curl → bot: a bubbly mouth pop
export function pop(o = {}) {
  const f0 = o.f0 ?? 500;
  const b = env(sine(0.11, (t) => f0 + 11000 * t * (1 - t * 3)), expd(0.025, 0.001));
  const c = env(filt(noise(0.015, o.seed ?? 0.11), 'hp', 3500), expd(0.0015, 0.0002));
  return scale(sum([b, 0.75], [c, 0.35]), o.vel ?? 1);
}
// bot giggle: one tiny chirpy blip (square-ish, fast warble)
export function blip(o = {}) {
  const f0 = o.f ?? 1500, d = o.d ?? 0.07;
  const b = alloc(d + 0.01);
  let p = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, u = t / d;
    p += f0 * (1 + 0.25 * u + 0.04 * Math.sin(TAU * 38 * t)) / SR;
    b[i] = (fsin(p) + 0.25 * fsin(3 * p) + 0.1 * fsin(5 * p)) * Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.6;
  }
  return scale(b, (o.vel ?? 1) * 0.5);
}
export function giggle(o = {}) {
  const parts = [];
  const n = o.n ?? 3;
  for (let k = 0; k < n; k++) parts.push([blip({ f: (o.f ?? 1400) * Math.pow(1.12, k), d: 0.055 }), 1 - k * 0.12, k * 0.075]);
  return scale(sum(...parts), o.vel ?? 1);
}
// footsteps: dirt/stone (heavy) or felt (soft)
export function step(o = {}) {
  const soft = o.felt;
  const n = env(filt(noise(0.09, o.seed ?? R()), 'lp', soft ? 700 : 1600, 0.9), expd(soft ? 0.025 : 0.018, 0.002));
  const g = env(filt(noise(0.06, (o.seed ?? 0.5) + 0.1), 'bp', soft ? 900 : 2800, 1.2), expd(0.008, 0.001));
  const th = env(sine(0.08, (t) => (soft ? 110 : 85) + 60 * Math.exp(-t / 0.01)), expd(0.022, 0.001));
  return scale(sum([n, 0.7], [g, soft ? 0.1 : 0.35], [th, 0.6]), o.vel ?? 1);
}
// "I smell fear": two quick inhales through the nose
export function sniff() {
  const out = alloc(0.45);
  for (const [t0, d, g] of [[0, 0.1, 0.6], [0.14, 0.16, 1]]) {
    const n = filt(filt(noise(d, 0.2 + t0), 'bp', 3200, 0.8), 'hp', 1200);
    for (let i = 0; i < n.length; i++) { const u = i / n.length; out[Math.round(t0 * SR) + i] += n[i] * Math.pow(u, 0.8) * (u < 0.85 ? 1 : (1 - u) / 0.15) * g; }
  }
  return out;
}
// a breathy whisper: syllabic band-noise
export function whisper(dur = 0.6, o = {}) {
  const n = noise(dur, o.seed ?? 0.44), out = alloc(dur);
  const bp = new SVF(2000, 2.5), hp = new SVF(5000, 0.7);
  const rr = rng(77);
  let fc = 2000;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if ((i & 1023) === 0) { fc = 1200 + rr() * 2600; bp.set(fc, 2.5); }
    bp.run(n[i]); hp.run(n[i]);
    const syl = 0.5 + 0.5 * Math.sin(TAU * 7 * t + Math.sin(TAU * 1.3 * t));
    out[i] = (bp.bp * 0.8 + hp.hp * 0.3) * syl * smooth(0, 0.03, t) * (1 - smooth(dur * 0.6, dur, t));
  }
  return scale(out, o.vel ?? 1);
}
export function huff() {
  const n = filt(filt(noise(0.25, 0.71), 'bp', 1300, 0.7), 'lp', 3000);
  return env(n, (t) => smooth(0, 0.005, t) * Math.exp(-t / 0.07) * 1.2);
}
// bot link click (plastic), rising with k
export function click(o = {}) {
  const f = o.f ?? 3000;
  const n = env(filt(noise(0.03, o.seed ?? 0.3), 'bp', f, 3), expd(0.004, 0.0002));
  const s = env(sine(0.03, f * 0.5), expd(0.006));
  return scale(sum([n, 1.2], [s, 0.25]), o.vel ?? 1);
}
// felt link: soft fump
export function fump(o = {}) {
  const n = env(filt(noise(0.08, o.seed ?? 0.9), 'lp', 900, 1.2), expd(0.02, 0.002));
  const s = env(sine(0.08, (t) => (o.f ?? 180) * (1 + 0.3 * Math.exp(-t / 0.01))), expd(0.03, 0.002));
  return scale(sum([n, 0.8], [s, 0.6]), o.vel ?? 1);
}
// soft "bloop": a sine drop through a low-pass
export function bloop(o = {}) {
  const d = o.d ?? 0.22;
  const b = env(sine(d, (t) => (o.f0 ?? 520) * Math.pow((o.f1 ?? 140) / (o.f0 ?? 520), clamp(t / d, 0, 1) ** 0.6)), (t) => smooth(0, 0.008, t) * (1 - smooth(d * 0.5, d, t)));
  return scale(b, (o.vel ?? 1) * 0.7);
}
// slide-whistle: a breathy sine sliding between pitches (f(t) given)
export function slideWhistle(dur, f, o = {}) {
  const out = alloc(dur);
  const nz = noiseAt(o.seed ?? 0.58), bp = new SVF(1500, 1.5);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, fr = f(t / dur);
    p += fr / SR;
    if ((i & 63) === 0) bp.set(fr, 3);
    bp.run(nz());
    out[i] = (fsin(p) * 0.6 + 0.08 * fsin(2 * p) + bp.bp * 0.6) * smooth(0, 0.04, t) * (1 - smooth(dur - 0.08, dur, t));
  }
  return scale(out, o.vel ?? 1);
}
// rope / wood creak: stick-slip impulse train exciting wooden resonances
export function creak(dur = 0.5, o = {}) {
  const out = alloc(dur + 0.05);
  const rr = rng(o.seed ?? 99);
  const res = [new SVF(o.f ?? 520, 9), new SVF((o.f ?? 520) * 2.3, 8), new SVF((o.f ?? 520) * 4.1, 6)];
  let acc = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    const rate = (o.r0 ?? 35) + ((o.r1 ?? 90) - (o.r0 ?? 35)) * u + 12 * Math.sin(TAU * 3 * t);
    acc += rate / SR;
    let x = i === 0 && o.sharp ? 1.6 : 0;
    if (acc >= 1) { acc -= 1 + rr() * 0.3; x = 1 + rr() * 0.5; }
    let s = 0;
    res.forEach((b, k) => { b.run(x); s += b.bp * [1, 0.6, 0.3][k]; });
    const e = o.sharp ? Math.pow(1 - u, 0.6) : Math.sin(Math.PI * u) ** 0.5; // sharp: the first slip is the onset
    out[i] = s * e * 0.8;
  }
  return scale(tailFade(out, 0.03), o.vel ?? 1);
}
// woodblock knock
export function woodblock(o = {}) {
  const f = o.f ?? 1050;
  const s = env(sine(0.2, f), expd(0.035, 0.0003));
  const s2 = env(sine(0.2, f * 2.7), expd(0.012, 0.0003));
  const n = env(filt(noise(0.05, 0.12), 'bp', f, 4), expd(0.006, 0.0002));
  return scale(sum([s, 0.8], [s2, 0.3], [n, 0.9]), o.vel ?? 1);
}
// comic jaw-harp boing: a buzzy pulse with a wobbling formant + pitch wobble
export function boing(o = {}) {
  const dur = o.dur ?? 0.9;
  const out = alloc(dur);
  const f0 = o.f0 ?? 110;
  const bp = new SVF(600, 6);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const wob = Math.exp(-t / 0.35);
    const f = f0 * (1 + 0.06 * Math.sin(TAU * 11 * t) * wob);
    p += f / SR;
    const ph = p - Math.floor(p);
    const x = ph < 0.18 ? 1 : -0.22;
    if ((i & 15) === 0) bp.set(500 + 900 * (0.5 + 0.5 * Math.sin(TAU * 9 * t - 1.2)) * (0.4 + 0.6 * wob) + 300 * wob, 7);
    out[i] = (bp.run(x) * 0.6 + bp.bp * 0.6) * Math.min(1, t / 0.002) * Math.exp(-t / (dur * 0.35));
  }
  return scale(tailFade(out, 0.05), (o.vel ?? 1) * 0.9);
}
// birds circling a dazed head: little two-note tweets ([L, R])
export function birds(dur = 1.6, o = {}) {
  const L = alloc(dur), Rr = alloc(dur);
  const rr = rng(o.seed ?? 4);
  for (let k = 0; k < (o.n ?? 9); k++) {
    const t0 = (k / (o.n ?? 9)) * (dur - 0.15) + rr() * 0.04;
    const fa = 3300 + rr() * 1400, fb = fa * (rr() < 0.5 ? 1.25 : 0.8);
    const d = 0.05 + rr() * 0.03;
    const tw = env(sine(d, (t) => fa + (fb - fa) * (t / d) + 300 * Math.sin(TAU * 60 * t)), (t) => Math.sin(Math.PI * clamp(t / d, 0, 1)));
    const pan = 0.5 + 0.45 * Math.sin(TAU * (t0 / dur) * 1.5);
    const s0 = Math.round(t0 * SR);
    for (let i = 0; i < tw.length && s0 + i < L.length; i++) { L[s0 + i] += tw[i] * Math.cos(pan * Math.PI / 2) * 0.3; Rr[s0 + i] += tw[i] * Math.sin(pan * Math.PI / 2) * 0.3; }
  }
  return [L, Rr];
}
// spring twang (catapult): a dispersive "pyoing" chirp + low boing
export function twang(o = {}) {
  const d = 0.5;
  const ch = env(sine(d, (t) => 200 + 2600 * Math.exp(-t / 0.05)), expd(0.12, 0.001));
  const ring = env(sine(d, (t) => 330 * (1 + 0.04 * Math.sin(TAU * 14 * t))), expd(0.18, 0.002));
  return scale(sum([ch, 0.5], [ring, 0.35], [boing({ f0: 140, dur: 0.6 }), 0.5]), o.vel ?? 1);
}
// waterfall bed ([L, R]): decorrelated pink-ish roar with slow surges
export function waterfall(dur, o = {}) {
  const L = alloc(dur), Rr = alloc(dur);
  for (const [buf, seed] of [[L, 0.21], [Rr, 0.67]]) {
    const nz = noiseAt(seed);
    const lp = new SVF(2600, 0.6), lo = new SVF(350, 0.7), hp = new SVF(90, 0.7), hi = new SVF(6000, 0.6);
    for (let i = 0; i < buf.length; i++) {
      const t = i / SR;
      const n = nz();
      lp.run(n); lo.run(n); hi.run(n);
      const x = lp.lp * 0.6 + lo.lp * 1.4 + hi.hp * 0.08;
      hp.run(x);
      const surge = 0.8 + 0.2 * Math.sin(TAU * 0.37 * t + seed * 9) * Math.sin(TAU * 0.13 * t);
      buf[i] = hp.hp * surge * 0.5;
    }
  }
  return [L, Rr];
}
// low rumble: sub noise + a slow beating sub tone
export function rumble(dur, o = {}) {
  const out = alloc(dur);
  const nz = noiseAt(o.seed ?? 0.91);
  const lp = new SVF(90, 0.8), lp2 = new SVF(220, 0.7);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    const n = nz();
    lp.run(n); lp2.run(n);
    p1 += 34 / SR; p2 += 36.5 / SR;
    const e = smooth(0, o.rise ?? 0.6, u) * (1 - smooth(o.fall ?? 0.7, 1, u));
    out[i] = (lp.lp * 3.5 + lp2.lp * 0.6 * (0.5 + 0.5 * Math.sin(TAU * 7 * t)) + 0.35 * (fsin(p1) + fsin(p2))) * e * 0.5;
  }
  return scale(out, o.vel ?? 1);
}
// metal clank: inharmonic struck plate
export function clank(o = {}) {
  const f = o.f ?? 620;
  const P = [[1, 1, 0.35], [2.32, 0.7, 0.22], [4.25, 0.5, 0.12], [6.63, 0.35, 0.07], [9.1, 0.2, 0.04]];
  const out = alloc(0.8);
  for (let i = 0; i < out.length; i++) { const t = i / SR; let s = 0; for (const [r, a, d] of P) s += a * Math.sin(TAU * f * r * t) * Math.exp(-t / d); out[i] = s * 0.3 * Math.min(1, t / 0.0003); }
  const c = env(filt(noise(0.02, 0.4), 'hp', 3000), expd(0.002));
  return scale(sum([out, 1], [c, 0.6]), o.vel ?? 1);
}
// body pratfall
export function thump(o = {}) {
  const s = env(sine(0.4, (t) => 62 + 70 * Math.exp(-t / 0.02)), expd(0.09, 0.001));
  const n = env(filt(noise(0.2, 0.3), 'lp', 700), expd(0.04, 0.001));
  const rattle = env(filt(noise(0.15, 0.5), 'bp', 2400, 1.5), (t) => (t > 0.03 ? Math.exp(-(t - 0.03) / 0.02) : 0));
  return scale(sum([s, 1.1], [n, 0.8], [rattle, 0.15, 0]), o.vel ?? 1);
}
// huge soft cloud splash: "fwoomp" — a low swell, sub thump, an airy bloom ([L, R])
export function fwoomp(o = {}) {
  const dur = 2.6;
  const L = alloc(dur), Rr = alloc(dur);
  const sub = env(sine(dur, (t) => 38 + 40 * Math.exp(-t / 0.06)), (t) => smooth(0, 0.03, t) * Math.exp(-t / 0.45));
  for (const [buf, seed, sg] of [[L, 0.13, 1], [Rr, 0.57, -1]]) {
    const nz = noiseAt(seed);
    const lp = new SVF(200, 0.8), bp = new SVF(900, 0.7);
    for (let i = 0; i < buf.length; i++) {
      const t = i / SR;
      if ((i & 63) === 0) { lp.set(160 + 700 * Math.exp(-t / 0.25), 0.8); bp.set(600 + 2500 * Math.exp(-t / 0.5), 0.9); }
      const n = nz();
      lp.run(n); bp.run(n);
      const e = smooth(0, 0.012, t) * Math.exp(-t / 0.55);
      const air = smooth(0.05, 0.3, t) * Math.exp(-t / 0.9);
      buf[i] = lp.lp * 2.2 * e + bp.bp * 0.35 * air + sub[i] * 0.9;
    }
  }
  return [L, Rr];
}
// cloud/creature whoosh: a big slow low whoosh
export const bigWhoosh = (dur, o = {}) => {
  const n = noise(dur, o.seed ?? 0.27);
  const f0 = o.f0 ?? 120, f1 = o.f1 ?? 900;
  const b = filt(n, 'bp', (t) => f0 * Math.pow(f1 / f0, Math.sin(Math.PI * clamp(t / dur, 0, 1) * 0.5)), 0.8);
  return env(b, (t) => Math.sin(Math.PI * clamp(t / dur, 0, 1)) ** 1.6 * (o.vel ?? 1) * 0.9);
};
// quick head-turn zip
export const zip = (o = {}) => { const d = o.d ?? 0.12; const b = filt(noise(d, o.seed ?? 0.66), 'bp', (t) => 900 * Math.pow(6, t / d), 2.5); return env(b, (t) => Math.sin(Math.PI * clamp(t / d, 0, 1)) ** 2 * (o.vel ?? 1)); };
// bite: a soft muffled crunch + a tiny squelch
export function bite(o = {}) {
  const out = alloc(0.3);
  const rr = rng(808);
  for (let j = 0; j < 14; j++) {
    const s0 = j === 0 ? 0 : Math.round(rr() ** 1.5 * 0.1 * SR);
    const c = env(filt(noise(0.015, rr()), 'bp', 1200 + rr() * 2000, 2), expd(0.003));
    for (let i = 0; i < c.length && s0 + i < out.length; i++) out[s0 + i] += c[i] * (0.4 + rr() * 0.6);
  }
  const sq = env(sine(0.1, (t) => 300 - 900 * t), expd(0.03, 0.003));
  return scale(sum([out, 0.8], [sq, 0.25]), o.vel ?? 1);
}
// steam hiss bed
export function steam(dur, o = {}) {
  const b = filt(filt(noise(dur, o.seed ?? 0.15), 'hp', 3500), 'lp', 9000);
  return env(b, (t) => smooth(0, 0.3, t) * (1 - smooth(dur - 0.4, dur, t)) * (0.7 + 0.3 * Math.sin(TAU * 0.9 * t)) * 0.25 * (o.vel ?? 1));
}
// steam puff (potato split)
export function puff(o = {}) {
  const b = filt(noise(0.5, o.seed ?? 0.37), 'bp', (t) => 4000 - 2500 * t, 0.7);
  return env(b, (t) => smooth(0, 0.03, t) * Math.exp(-t / 0.15) * (o.vel ?? 1));
}
// tiny crack of a split sweet potato (soft, starchy)
export function split(o = {}) {
  const out = alloc(0.35);
  const rr = rng(212);
  for (let j = 0; j < 9; j++) {
    const s0 = Math.round((0.01 + rr() * 0.12) * SR);
    const c = env(filt(noise(0.02, rr()), 'bp', 700 + rr() * 1500, 2.5), expd(0.006));
    for (let i = 0; i < c.length && s0 + i < out.length; i++) out[s0 + i] += c[i] * (0.4 + rr() * 0.6);
  }
  return scale(sum([out, 1], [puff({ seed: 0.81 }), 0.4, 0.05]), o.vel ?? 1);
}
// rapid scramble of little feet + cloth
export function scramble(dur = 0.8, o = {}) {
  const out = alloc(dur + 0.1);
  const rr = rng(o.seed ?? 515);
  for (let t = 0; t < dur; t += 0.045 + rr() * 0.03) {
    const s = step({ seed: rr(), felt: rr() < 0.5, vel: 0.4 + rr() * 0.5 });
    const s0 = Math.round(t * SR);
    for (let i = 0; i < s.length && s0 + i < out.length; i++) out[s0 + i] += s[i];
  }
  const cloth = env(filt(noise(dur, 0.29), 'bp', 2500, 0.6), (t) => Math.sin(Math.PI * clamp(t / dur, 0, 1)) * 0.15);
  return scale(sum([out, 0.8], [cloth, 1]), o.vel ?? 1);
}
// rope / tug strain: a bowed creak that swells
export const strain = (dur = 0.7, o = {}) => creak(dur, { f: 330, r0: 25, r1: 60, seed: o.seed ?? 5, vel: o.vel ?? 1 });
// grey-out: a little downward electronic "power down"
export function powerDown(dur = 0.6, o = {}) {
  const out = alloc(dur);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = t / dur;
    p += (o.f ?? 900) * Math.pow(0.18, u) / SR;
    const ph = p - Math.floor(p);
    out[i] = ((ph < 0.25 ? 1 : -0.33) * 0.3 + fsin(p) * 0.5) * (1 - u) ** 1.2 * smooth(0, 0.01, t);
  }
  return scale(filt(out, 'lp', 3500), o.vel ?? 1);
}
// mountain air: slow band-noise gusts
export function air(dur, o = {}) {
  const out = alloc(dur);
  const nz = noiseAt(o.seed ?? 0.77);
  const bp = new SVF(500, 2.5), lp = new SVF(900, 0.6), hp = new SVF(160, 0.7);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if ((i & 63) === 0) bp.set(420 + 260 * Math.sin(t * 0.47) + 160 * Math.sin(t * 1.1 + 1), 3.5);
    const n = nz();
    const g = 0.6 + 0.4 * Math.sin(t * 0.33 + 2) * Math.sin(t * 0.71);
    hp.run(bp.run(n) * 1.2 + lp.run(n) * 0.25);
    out[i] = hp.hp * g * 0.25 * smooth(0, Math.min(1, dur / 4), t) * (1 - smooth(dur - Math.min(1, dur / 4), dur, t));
  }
  return scale(out, o.vel ?? 1);
}
// bead grows: a rising sparkle of tiny bells ending on a glassy tick
export function twinkle(o = {}) {
  const notes = [86, 88, 91, 93, 95, 98, 100];
  const parts = notes.map((n, k) => [bell(mtof(n + 12), { decay: 0.18, ratio: 3.5 }), 0.5 + 0.08 * k, k * 0.055]);
  parts.push([beadPop({ f: 6200 }), 0.9, notes.length * 0.055]);
  return scale(sum(...parts), o.vel ?? 1);
}
// catch chime: a struck bowl + two bells
export function chime(o = {}) {
  return scale(sum([rin(mtof(86), { dur: 2.2 }), 1], [bell(mtof(93), { decay: 0.6, ratio: 2.76 }), 0.7, 0.01], [bell(mtof(98), { decay: 0.4, ratio: 3.5 }), 0.5, 0.02]), o.vel ?? 1);
}
// v3: a cartoon snore cycle — a rattly inhale (pitched buzz through a nasal band) and a soft whistling
// exhale, repeating every `per` seconds for `dur`. o.f = buzz pitch (Hz), o.small = a plush/bot-sized snore
export function snore(dur, o = {}) {
  const out = alloc(dur + 0.1);
  const nz = noiseAt(o.seed ?? 0.42);
  const per = o.per ?? 1.5, f0 = o.f ?? (o.small ? 140 : 85);
  const bp = new SVF(o.small ? 900 : 600, 2.2), wh = new SVF(o.small ? 2600 : 1800, 7);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = (t % per) / per;
    const inh = u < 0.45 ? Math.sin(Math.PI * u / 0.45) : 0, exh = u >= 0.5 ? Math.sin(Math.PI * (u - 0.5) / 0.5) : 0;
    ph += (f0 * (1 + 0.15 * u)) / SR;
    const buzz = (ph % 1) < 0.18 ? 1 : -0.2;
    bp.run(buzz * 0.6 + nz() * 0.6); wh.run(nz());
    out[i] = (bp.bp * inh * 0.5 + wh.bp * exh * 0.35) * (o.vel ?? 1) * smooth(0, 0.2, t) * (1 - smooth(dur - 0.2, dur, t));
  }
  return tailFade(out, 0.05);
}
