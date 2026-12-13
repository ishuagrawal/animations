// Sound design for THE LAST SPARK v2: Tibo's reset button, the rivalry gags, the villain, the defeat.
// Pure DSP, no samples. Mono Float32Arrays unless the comment says [L, R]. The hit point of every
// effect is its first sample unless noted (drawer(): the clack sits at `.pre`).
import { SR, TAU, mtof, rng, SVF, alloc, fsin, noiseAt, clamp, smooth, tailFade, filt, sum, scale } from './dsp.js';
import { bell, rin, membrane, pulse, nesNoise, cymbal } from './inst.js';
import { swirl, blip, boing, fump, creak, step } from './sfx.js';

// ---------------------------------------------------------------- helpers
const env = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; };
const noise = (sec, seed) => { const b = alloc(sec), n = noiseAt(seed); for (let i = 0; i < b.length; i++) b[i] = n(); return b; };
const sine = (sec, f) => { const b = alloc(sec); let p = 0; for (let i = 0; i < b.length; i++) { p += (typeof f === 'function' ? f(i / SR) : f) / SR; b[i] = fsin(p); } return b; };
const expd = (d, a = 0.0005) => (t) => Math.min(1, t / a) * Math.exp(-t / d);
// a bank of decaying sinusoids (struck object): modes [[f, decaySec, amp], ...]
export function modal(dur, modes) {
  const out = alloc(dur);
  for (const [f, d, a] of modes) {
    if (f > SR * 0.45) continue;
    const w = (TAU * f) / SR, k = Math.exp(-1 / (d * SR));
    let g = a;
    for (let i = 0; i < out.length; i++) { out[i] += g * Math.sin(w * i); g *= k; if (g < 1e-6) break; }
  }
  return out;
}
const place = (out, sig, t0, g = 1) => { const s0 = Math.round(t0 * SR); for (let i = 0; i < sig.length && s0 + i < out.length; i++) if (s0 + i >= 0) out[s0 + i] += sig[i] * g; return out; };
// place mono into a stereo pair at pan p ∈ [0, 1] (0 = left)
const placeLR = (L, R, sig, t0, p, g = 1) => { const a = clamp(p, 0, 1) * Math.PI / 2; place(L, sig, t0, g * Math.cos(a)); place(R, sig, t0, g * Math.sin(a)); };
export const reverse = (x) => Float32Array.from(x).reverse();
const fadeIn = (x, sec) => { const n = Math.min(x.length, Math.round(sec * SR)); for (let i = 0; i < n; i++) x[i] *= i / n; return x; };

// ================================================================ THE RESET BUTTON
// flip cover: a sprung steel hinge snapping open — a bright click, a short metallic ring, a knock; the
// cover hits its stop 22 ms later
export function flipCover(o = {}) {
  const ring = modal(0.25, [[2350, 0.045, 1], [3920, 0.03, 0.7], [5310, 0.02, 0.5], [7480, 0.012, 0.35], [1180, 0.03, 0.4]]);
  const c = env(filt(noise(0.012, 0.31), 'hp', 4000), expd(0.0006, 0.0001));
  const k = env(filt(noise(0.05, 0.47), 'bp', 900, 3), expd(0.008, 0.0003));
  return scale(sum([ring, 0.3], [c, 0.9], [k, 0.9], [ring, 0.12, 0.022], [k, 0.45, 0.022]), o.vel ?? 1);
}
// the dome press "ka-CHUNK": the plastic dome bottoms out (ka, t = 0) then the switch + steel box (CHUNK, +20 ms)
export function domePress(o = {}) {
  const big = o.big ?? 0;
  const ka = sum([env(filt(noise(0.02, 0.21), 'bp', 3300, 2.2), expd(0.0035, 0.0002)), 1.2], [env(filt(noise(0.006, 0.83), 'hp', 6000), expd(0.0005, 0.0001)), 0.6]);
  const gap = 0.02;
  const thud = env(sine(0.4, (t) => 68 + 120 * Math.exp(-t / 0.012)), expd(0.07 + 0.1 * big, 0.0015));
  const body = env(filt(noise(0.14, 0.55), 'bp', 620, 1.4), expd(0.025, 0.0008));
  const box = modal(0.3, [[310, 0.06, 1], [740, 0.04, 0.6], [1460, 0.025, 0.35]]);
  const spring = modal(0.25, [[2450, 0.09, 0.3], [3610, 0.06, 0.2]]);
  const parts = [[ka, 1], [thud, 0.9, gap], [body, 0.8, gap], [box, 0.25, gap], [spring, 0.08, gap + 0.004]];
  if (big) parts.push([env(sine(1.0, (t) => 36 + 70 * Math.exp(-t / 0.03)), expd(0.35, 0.002)), 0.9 * big, gap]);
  return scale(sum(...parts), o.vel ?? 1);
}
// the ↻ ripple: glassy bells climbing the yo scale while circling the stereo field, over a swirl ([L, R])
// o.dir = +1 clockwise; o.gold = warmer bell partials; o.n bells; o.oct transposes
export function shimmer(dur = 1.0, o = {}) {
  const L = alloc(dur + 1.4), R = alloc(dur + 1.4);
  const r = rng(o.seed ?? 5);
  const yo = [74, 76, 79, 81, 83, 86, 88, 91, 93, 95, 98, 100, 103];
  const n = o.n ?? 12;
  for (let k = 0; k < n; k++) {
    const u = k / Math.max(1, n - 1);
    const t0 = k === 0 ? 0 : dur * 0.8 * Math.pow(u, 0.85) + r() * 0.008;
    if (k > 0 && o.avoid && o.avoid((o.at ?? 0) + t0)) continue;
    const m = yo[Math.min(yo.length - 1, Math.round(u * (yo.length - 1) * (o.span ?? 1)))] + (o.oct ?? 0);
    const b = bell(mtof(m), { decay: 0.22 + 0.25 * (1 - u), ratio: o.gold ? 2.76 : 3.5, index: o.gold ? 1.0 : 0.6 });
    const p = 0.5 + 0.45 * Math.sin(TAU * u * (o.dir ?? 1) + Math.PI);
    placeLR(L, R, b, t0, p, 0.32 * (0.55 + 0.45 * Math.sin(Math.PI * u)));
  }
  const [sl, sr] = swirl(dur, { seed: o.seed ?? 0.33, dir: o.dir ?? 1, up: o.up ?? 9 });
  place(L, sl, 0.01, o.air ?? 0.55); place(R, sr, 0.01, o.air ?? 0.55);
  return [tailFade(L, 0.1), tailFade(R, 0.1)];
}
// the empty press: one dry plastic click with nothing after (no box, no spring, no tail)
export function plasticClick(o = {}) {
  const c = env(filt(noise(0.02, 0.9), 'bp', 2600, 2.5), expd(0.0022, 0.0002));
  const t = env(sine(0.012, 950), expd(0.002));
  return scale(sum([c, 1], [t, 0.12]), o.vel ?? 1);
}
// a single ring light ticking on/off: a tiny glass "tik"
export const lampTick = (o = {}) => scale(sum([bell(o.f ?? 5400, { decay: 0.05, ratio: 2.41, index: 1.1 }), 1.4], [env(filt(noise(0.006, o.seed ?? 0.62), 'hp', 7000), expd(0.0006)), 0.35]), o.vel ?? 1);

// ================================================================ ACT 1 FOLEY
// cardboard: a sharp flex snap, then crinkles that thin out
export function rustle(dur = 0.6, o = {}) {
  const out = alloc(dur + 0.12), r = rng(o.seed ?? 71);
  place(out, env(filt(noise(0.14, 0.17), 'bp', 320, 1.8), expd(0.03, 0.0008)), 0, 1.2 * (o.flex ?? 1));
  place(out, env(filt(noise(0.03, 0.29), 'bp', 2400, 1.2), expd(0.004, 0.0002)), 0, 1.0);
  for (let t = 0.006; t < dur;) {
    const c = env(filt(noise(0.03, r()), 'bp', 1200 + r() * 3500, 1.5 + r() * 2), expd(0.002 + r() * 0.006, 0.0002));
    place(out, c, t, (0.3 + 0.7 * r()) * (1 - 0.6 * t / dur) * 0.8);
    t += 0.008 + r() * 0.04 * (1 + 2 * t / dur);
  }
  return scale(tailFade(out, 0.02), o.vel ?? 1);
}
// rubber squeak (the costume's waddle)
export function squeak(o = {}) {
  const d = o.d ?? 0.09, f0 = o.f ?? 1300;
  const b = alloc(d + 0.01);
  let p = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, u = clamp(t / d, 0, 1);
    p += (f0 * (1 + 0.35 * Math.sin(Math.PI * u) + (o.up ?? 0.15) * u)) / SR;
    b[i] = (fsin(p) + 0.35 * fsin(2 * p) + 0.15 * fsin(3 * p)) * Math.pow(Math.sin(Math.PI * u), 0.45);
  }
  const grip = env(filt(noise(0.01, o.seed ?? 0.4), 'bp', 2400, 2), expd(0.0015, 0.0002));
  return scale(sum([b, 0.5], [grip, 0.6]), o.vel ?? 1);
}
// heel click (a bot's salute): two hard little knocks
export function heelClick(o = {}) {
  const k = () => sum([modal(0.08, [[2150, 0.012, 1], [3480, 0.008, 0.6]]), 0.5], [env(filt(noise(0.01, 0.23), 'hp', 3000), expd(0.0006)), 0.8]);
  return scale(sum([k(), 1], [k(), 0.55, 0.018]), o.vel ?? 1);
}
// the 28-drawer chest set down: a heavy wooden thunk + every drawer rattling in its slot
export function chestThud(o = {}) {
  const r = rng(o.seed ?? 28);
  const thump = env(sine(0.5, (t) => 72 + 60 * Math.exp(-t / 0.015)), expd(0.12, 0.001));
  const wood = modal(0.4, [[180, 0.09, 1], [415, 0.06, 0.7], [890, 0.035, 0.45], [1630, 0.02, 0.25]]);
  const knock = env(filt(noise(0.05, 0.37), 'bp', 1400, 1.2), expd(0.006, 0.0003));
  const rattle = alloc(0.35);
  for (let k = 0; k < 14; k++) place(rattle, modal(0.05, [[1800 + r() * 2200, 0.006, 1], [4100 + r() * 1500, 0.004, 0.4]]), 0.015 + Math.pow(r(), 1.5) * 0.2, 0.2 + 0.4 * r());
  const crack = env(filt(noise(0.02, 0.73), 'hp', 2500), expd(0.0015, 0.0001));
  return scale(sum([thump, 0.3], [wood, 0.5], [knock, 1.4], [crack, 0.9], [rattle, 0.45]), o.vel ?? 1);
}
// soft collision: felt "bmf" + cardboard crunch + a tiny boop (the costumed bot backs into Alfred)
export function bump(o = {}) {
  return scale(sum([fump({ f: 150, seed: 0.33 }), 1.2], [rustle(0.18, { seed: 5, flex: 0.6 }), 0.6], [blip({ f: 900, d: 0.06 }), 0.35, 0.01]), o.vel ?? 1);
}
// whirl (a spin): noise band that rises and circles ([L, R])
export function whirl(dur = 0.45, o = {}) { return swirl(dur, { seed: o.seed ?? 0.71, up: 4, dir: o.dir ?? 1 }); }
// cardboard pratfall: crumple + body thump
export function crumple(o = {}) {
  const t = env(sine(0.4, (x) => 60 + 70 * Math.exp(-x / 0.02)), expd(0.09, 0.001));
  return scale(sum([rustle(0.45, { seed: 19, flex: 1.4 }), 0.9], [t, 0.9]), o.vel ?? 1);
}
// "I smell fear": a short sniff, then the long theatrical one rising in pitch to a nasal whistle
export function longSniff(o = {}) {
  const out = alloc(1.35);
  const segs = [[0, 0.11, 0.8, 2700, 3300, 0], [o.gap ?? 0.33, 0.85, 1.0, 1700, 4300, 0.3]];
  for (const [t0, d, g, f0, f1, wh] of segs) {
    const nz = noiseAt(0.2 + t0), bp = new SVF(f0, 2.5), hp = new SVF(900, 0.7);
    let p = 0;
    const s0 = Math.round(t0 * SR);
    for (let i = 0; i < d * SR; i++) {
      const u = i / (d * SR), f = f0 * Math.pow(f1 / f0, u);
      if ((i & 31) === 0) bp.set(f, 2.5);
      const n = nz(); bp.run(n); hp.run(n);
      p += (f * 0.9) / SR;
      const flutter = 1 + 0.25 * Math.sin(TAU * 27 * i / SR);
      const e = Math.min(1, u * d / 0.008) * Math.pow(0.35 + 0.65 * u, 0.7) * (u < 0.88 ? 1 : (1 - u) / 0.12);
      out[s0 + i] += (bp.bp * 1.1 + hp.hp * 0.15 + wh * 0.08 * fsin(p) * u) * e * flutter * g;
    }
  }
  return scale(tailFade(out, 0.02), o.vel ?? 1);
}
// trembling: a sharp ensemble flinch then rapid small chattering (plastic bodies + teeth)
export function chatter(dur = 0.9, o = {}) {
  const out = alloc(dur + 0.05), r = rng(o.seed ?? 34);
  place(out, sum([env(filt(noise(0.03, 0.5), 'bp', 3000, 1.2), expd(0.004, 0.0002)), 1], [modal(0.05, [[2600, 0.01, 0.6], [3900, 0.006, 0.4]]), 0.6]), 0, 1);
  for (let t = 0.03; t < dur; t += 1 / (22 + 6 * r())) {
    const c = modal(0.03, [[2200 + r() * 2600, 0.004, 1]]);
    place(out, c, t, (0.25 + 0.25 * r()) * (1 - 0.5 * t / dur));
  }
  return scale(tailFade(out, 0.03), o.vel ?? 1);
}
// nose tap: a fingertip "tok" + a cute rising boop
export function noseTap(o = {}) {
  const tok = sum([modal(0.06, [[1650, 0.01, 1], [3100, 0.005, 0.4]]), 0.6], [env(filt(noise(0.008, 0.66), 'hp', 2500), expd(0.0006)), 0.7]);
  const boop = env(sine(0.12, (t) => 880 + 5000 * t), (t) => smooth(0, 0.004, t) * Math.exp(-t / 0.04));
  return scale(sum([tok, 1], [boop, 0.35, 0.005]), o.vel ?? 1);
}
// a wooden drawer: grainy slide (o.pre s) then the clack at .pre (returned buffer has .pre set)
export function drawer(o = {}) {
  const pre = o.pre ?? 0.06, r = rng(o.seed ?? 17);
  const out = alloc(pre + 0.25);
  const nz = noiseAt(r()), bp = new SVF(1800, 1.6);
  for (let i = 0; i < pre * SR; i++) {
    const u = i / (pre * SR);
    if ((i & 31) === 0) bp.set(1400 + 1800 * u, 1.6);
    const grain = 0.6 + 0.4 * Math.sin(TAU * (90 + 60 * u) * i / SR);
    bp.run(nz()); out[i] = bp.bp * Math.pow(u, 1.5) * grain * 0.25 * (o.slide ?? 1);
  }
  const f = o.f ?? 1;
  const clack = sum([modal(0.2, [[520 * f, 0.03, 1], [1240 * f, 0.02, 0.7], [2380 * f, 0.012, 0.5], [3900 * f, 0.007, 0.3]]), 0.5], [env(filt(noise(0.02, r()), 'bp', 2200, 1.3), expd(0.003, 0.0002)), 1.0]);
  place(out, clack, pre, 1);
  const res = tailFade(out, 0.02);
  res.pre = pre;
  return scale(res, o.vel ?? 1);
}
// a tiny plastic reset button popping out on a spring: "pyoing"
export function miniBoing(o = {}) {
  const d = o.d ?? 0.22, f0 = o.f ?? 1480;
  const b = alloc(d);
  let p = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    p += (f0 * (1 + 0.09 * Math.sin(TAU * 21 * t) * Math.exp(-t / 0.08) + 0.25 * Math.exp(-t / 0.012))) / SR;
    const ph = p - Math.floor(p);
    b[i] = ((ph < 0.3 ? 1 : -0.43) * 0.5 + 0.6 * fsin(p)) * Math.min(1, t / 0.0006) * Math.exp(-t / (d * 0.3));
  }
  return scale(tailFade(filt(b, 'lp', 7000), 0.02), (o.vel ?? 1) * 0.5);
}
// a breathy mock-yawn: formant voice "haaa—aww", f0 falling (o.dur)
export function yawn(dur = 1.3, o = {}) {
  const out = alloc(dur + 0.05), nz = noiseAt(0.71), br = new SVF(1500, 0.8);
  let p = 0;
  const F = (u) => [[750 - 250 * u, 120, 1], [1150 - 300 * u, 150, 0.6], [2600, 300, 0.25]]; // /a/ → /ɔ/
  const fm = (f, Fs) => { let g = 0; for (const [fc, bw, a] of Fs) g += a / (1 + ((f - fc) / bw) ** 2); return g; };
  let W = [];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    const f0 = (o.f0 ?? 290) * Math.pow(0.6, u) * (1 + 0.012 * Math.sin(TAU * 5 * t));
    if ((i & 127) === 0) { const Fs = F(u); W = []; for (let h = 1; h * f0 < 4000; h++) W.push(fm(h * f0, Fs) / Math.sqrt(h)); }
    p += f0 / SR;
    let s = 0;
    for (let h = 0; h < W.length; h++) s += W[h] * fsin(p * (h + 1));
    const breath = br.run(nz());
    const e = smooth(0, 0.06, t) * (1 - smooth(dur * 0.7, dur, t));
    const voiced = smooth(0.08, 0.3, t) * (1 - smooth(dur * 0.55, dur * 0.9, t));
    out[i] = (s * 0.09 * voiced + breath * 0.5 * (1.2 - voiced)) * e;
  }
  return scale(tailFade(out, 0.03), o.vel ?? 1);
}
// a quick shocked inhale with a voiced "hah"
export function gasp(o = {}) {
  const n = env(filt(filt(noise(0.2, 0.52), 'bp', (t) => 1300 + 6000 * t, 1.4), 'hp', 700), (t) => Math.min(1, t / 0.006) * (t < 0.12 ? 1 : Math.exp(-(t - 0.12) / 0.02)));
  const v = env(sine(0.08, (t) => 330 + 400 * t), (t) => Math.min(1, t / 0.003) * Math.exp(-t / 0.02));
  return scale(sum([n, 1], [v, 0.15]), o.vel ?? 1);
}
// head pats: soft hand on hair (n pats)
export function pats(n = 2, o = {}) {
  const out = alloc(0.15 * n + 0.2);
  for (let k = 0; k < n; k++) place(out, sum([env(filt(noise(0.06, 0.1 + k * 0.17), 'lp', 1800, 0.9), expd(0.012, 0.0004)), 1], [env(sine(0.06, 150), expd(0.015, 0.001)), 0.5]), k * (o.gap ?? 0.15), k ? 0.75 : 1);
  return scale(out, o.vel ?? 1);
}
// head shake "brrrr" (shaking off the daze)
export function headShake(dur = 0.4, o = {}) {
  const n = filt(noise(dur, 0.88), 'bp', 1100, 0.9);
  return scale(env(n, (t) => Math.min(1, t / 0.004) * (0.5 + 0.5 * Math.sin(TAU * 17 * t)) * (1 - smooth(dur * 0.6, dur, t))), (o.vel ?? 1) * 0.8);
}
// Felipe inflating: a puff, a rising rubbery fill, a squeaky stretch
export function inflate(dur = 0.7, o = {}) {
  const puff = env(filt(noise(0.12, 0.44), 'bp', 2400, 0.8), expd(0.025, 0.0006));
  const fill = env(filt(noise(dur, 0.12), 'bp', (t) => 300 * Math.pow(6, t / dur), 1.2), (t) => smooth(0, dur * 0.3, t) * (1 - smooth(dur * 0.8, dur, t)));
  const stretch = env(sine(dur, (t) => 180 * Math.pow(2.2, t / dur) * (1 + 0.03 * Math.sin(TAU * 13 * t))), (t) => smooth(0.05, 0.25, t) * (1 - smooth(dur * 0.7, dur, t)));
  return scale(sum([puff, 1], [fill, 0.8], [stretch, 0.18]), o.vel ?? 1);
}
// tiny bot voices cheering ([L, R]): a burst of rising chirps, then a little sustained "yaaay"
export function cheer(dur = 0.9, o = {}) {
  const L = alloc(dur + 0.2), R = alloc(dur + 0.2), r = rng(o.seed ?? 90);
  const n = o.n ?? 12;
  for (let k = 0; k < n; k++) {
    const t0 = k < 3 ? 0 : Math.pow(r(), 1.4) * (o.spread ?? 0.22), f = (o.f ?? 950) * (0.8 + 0.5 * r()), d = 0.08 + 0.06 * r();
    const c = env(sine(d, (t) => f * (1 + 0.7 * t / d) * (1 + 0.04 * Math.sin(TAU * 40 * t))), (t) => Math.pow(Math.sin(Math.PI * clamp(t / d, 0, 1)), 0.4));
    placeLR(L, R, c, t0, (o.pan ?? 0.5) + (r() - 0.5) * 0.7, 0.18);
    const yd = dur * (0.5 + 0.3 * r()), yf = f * 1.5;
    const y = alloc(yd); let p = 0;
    for (let i = 0; i < y.length; i++) { const t = i / SR; p += yf * (1 + 0.03 * Math.sin(TAU * 6.5 * t + k)) / SR; const ph = p - Math.floor(p); y[i] = (ph < 0.25 ? 0.6 : -0.2) * smooth(0, 0.05, t) * (1 - smooth(yd * 0.5, yd, t)); }
    placeLR(L, R, filt(y, 'lp', 3500), t0 + d * 0.8, (o.pan ?? 0.5) + (r() - 0.5) * 0.7, 0.06);
  }
  return [tailFade(L, 0.05), tailFade(R, 0.05)];
}
// the dots cheering: muffled felt bounces + little "mm!" hums, with a soft ensemble pomf at t = 0 ([L, R])
export function feltCheer(o = {}) {
  const L = alloc(0.9), R = alloc(0.9), r = rng(o.seed ?? 51);
  for (let k = 0; k < 5; k++) {
    const t0 = k < 2 ? 0 : 0.05 + r() * 0.25;
    placeLR(L, R, fump({ f: 170 + 60 * r(), seed: r() }), t0, 0.5 + (r() - 0.5) * 0.8, 0.5);
    const f = 420 + 160 * r(), d = 0.14;
    placeLR(L, R, env(sine(d, (t) => f * (1 + 0.5 * t / d)), (t) => Math.min(1, t / 0.002) * Math.sin(Math.PI * clamp(t / d, 0, 1))), t0 + 0.01, 0.5 + (r() - 0.5) * 0.8, 0.18);
    placeLR(L, R, blip({ f: 1700 + 500 * r(), d: 0.05 }), t0, 0.5 + (r() - 0.5) * 0.8, k < 2 ? 0.55 : 0.3);
  }
  return [L, R];
}
// bots laughing (fallen over): a scatter of giggle blips ([L, R])
export function botLaugh(dur = 1.2, o = {}) {
  const L = alloc(dur + 0.3), R = alloc(dur + 0.3), r = rng(o.seed ?? 66);
  for (let k = 0; k < (o.n ?? 26); k++) {
    const t0 = k < 3 ? 0 : Math.pow(r(), 1.2) * dur;
    placeLR(L, R, blip({ f: 1200 + 900 * r(), d: 0.045 + 0.02 * r() }), t0, 0.15 + 0.7 * r(), 0.35 * (1 - 0.4 * t0 / dur));
  }
  return [L, R];
}
// kettle: steam burst "pssht", then a rising whistle with flutter
export function kettle(dur = 1.2, o = {}) {
  const burst = env(filt(noise(0.3, 0.19), 'hp', 2500), (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.08));
  const hiss = env(filt(filt(noise(dur, 0.27), 'hp', 3500), 'lp', 10000), (t) => smooth(0, 0.2, t) * (1 - smooth(dur - 0.2, dur, t)) * 0.4);
  const wh = env(sine(dur, (t) => 1500 * Math.pow(1.7, Math.min(1, t / (dur * 0.6))) * (1 + 0.006 * Math.sin(TAU * 7 * t))), (t) => smooth(0.08, 0.35, t) * (1 - smooth(dur - 0.25, dur, t)) * (0.8 + 0.2 * Math.sin(TAU * 11 * t)));
  return scale(sum([burst, 0.9], [hiss, 1], [wh, 0.2]), o.vel ?? 1);
}
// the relay: plastic hand-to-hand taps climbing (n taps over dur, slightly accelerating)
export function pipRelay(n = 14, dur = 2.4, o = {}) {
  const out = alloc(dur + 0.3);
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1), t0 = dur * Math.pow(u, 1.15);
    const f = (o.f ?? 2100) * Math.pow(1.045, k);
    place(out, sum([modal(0.05, [[f, 0.008, 1], [f * 1.9, 0.005, 0.4]]), 0.5], [blip({ f: f * 0.55, d: 0.04 }), 0.4, 0.01]), t0, 0.6 + 0.4 * u);
  }
  return scale(out, o.vel ?? 1);
}
// whoosh helper (a sweeping noise band)
export function sweep(dur, f0, f1, o = {}) {
  const b = filt(noise(dur, o.seed ?? 0.13), 'bp', (t) => f0 * Math.pow(f1 / f0, clamp(t / dur, 0, 1)), o.q ?? 1.2);
  const peak = o.peak ?? 0.5;
  return scale(env(b, (t) => { const u = clamp(t / dur, 0, 1); return u < peak ? Math.pow(u / peak, o.rise ?? 2) : Math.pow(1 - (u - peak) / (1 - peak), o.fall ?? 1.5); }), (o.vel ?? 1) * 0.6);
}
// a kazoo (the knockoff's cheap fanfare): buzzy saw through a nasal formant, a little flat
export function kazoo(midi, dur, o = {}) {
  const out = alloc(dur + 0.05), nz = noiseAt(o.seed ?? 0.42);
  const f1 = new SVF(1150, 3), f2 = new SVF(2700, 4), bz = new SVF(3000, 1);
  let p = 0;
  const f0 = mtof(midi) * Math.pow(2, (o.cents ?? -25) / 1200);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    p += (f0 * (1 + 0.012 * Math.sin(TAU * 6 * t) + (o.droop ? -0.04 * smooth(dur * 0.4, dur, t) : 0))) / SR;
    const saw = 2 * (p - Math.floor(p)) - 1;
    const x = saw + 0.3 * bz.run(nz()) * (0.5 + 0.5 * saw);
    const y = f1.run(x) * 0.6 + f2.run(x) * 0.4;
    out[i] = (f1.bp * 0.8 + f2.bp * 0.5 + y * 0.05) * Math.min(1, t / 0.008) * (t < dur ? 1 : Math.exp(-(t - dur) / 0.01));
  }
  return scale(tailFade(out, 0.02), (o.vel ?? 1) * 0.5);
}
// stars circling a dazed head: little detuned bells going round ([L, R])
export function starsCircle(dur = 2.5, o = {}) {
  const L = alloc(dur + 0.6), R = alloc(dur + 0.6), r = rng(o.seed ?? 8);
  const ns = [98, 102, 105, 103]; // slightly "off" — a daze
  for (let k = 0, t = 0; t < dur; k++, t += 0.16 + 0.03 * r()) {
    if (o.avoid && o.avoid((o.at ?? 0) + t)) continue;
    const b = bell(mtof(ns[k % ns.length]) * (1 + 0.006 * Math.sin(k)), { decay: 0.18, ratio: 2.41, index: 0.9 });
    placeLR(L, R, b, t, 0.5 + 0.45 * Math.sin(TAU * t / 0.8), 0.22 * (1 - 0.6 * t / dur));
  }
  return [tailFade(L, 0.1), tailFade(R, 0.1)];
}
// the stone lantern: a dull stone "tonk" with a hollow ring (struck from the side)
export function lanternThunk(o = {}) {
  const st = modal(0.5, [[210, 0.08, 1], [395, 0.06, 0.8], [760, 0.04, 0.6], [1340, 0.025, 0.4], [2650, 0.012, 0.3]]);
  const n = env(filt(noise(0.03, 0.14), 'bp', 1800, 1), expd(0.004, 0.0002));
  return scale(sum([st, 0.45], [n, 1]), o.vel ?? 1);
}
// cloth: a drag / slump (dur), soft granular rustle with a soft body thump at t = 0
export function cloth(dur = 0.6, o = {}) {
  const out = alloc(dur + 0.1), r = rng(o.seed ?? 12);
  place(out, sum([env(filt(noise(0.1, 0.5), 'lp', 600, 0.8), expd(0.03, 0.002)), 1], [env(filt(noise(0.04, 0.6), 'bp', 2200, 1), expd(0.006, 0.0004)), 0.7]), 0, o.thump ?? 1);
  const n = filt(noise(dur, r()), 'bp', 2000, 0.7);
  for (let i = 0; i < n.length; i++) { const t = i / SR; out[i] += n[i] * 0.25 * smooth(0, 0.05, t) * (1 - smooth(dur * 0.6, dur, t)) * (0.6 + 0.4 * Math.sin(TAU * 5.5 * t)); }
  return scale(tailFade(out, 0.03), o.vel ?? 1);
}

// ================================================================ ACT 3: THE VILLAIN
// a crane's bugle call: harmonic-rich, rough, with a quick rise-and-fall ("kroo-ah"), o.f base pitch
export function craneCry(o = {}) {
  const d = o.d ?? 0.42, f0 = o.f ?? 820, r = rng(o.seed ?? 3);
  const out = alloc(d + 0.05), f1 = new SVF(1600, 2.5), f2 = new SVF(3100, 3);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / d, 0, 1);
    const f = f0 * (1 + 0.32 * Math.sin(Math.PI * Math.min(1, u * 1.6)) - 0.08 * u) * (1 + 0.004 * r.gauss());
    p += f / SR;
    const ph = p - Math.floor(p);
    const x = (ph < 0.35 ? 1 : -0.54) * (1 + 0.35 * Math.sin(TAU * 70 * t)); // roughness
    const e = Math.min(1, t / 0.01) * Math.pow(Math.sin(Math.PI * u), 0.4);
    out[i] = (f1.run(x) * 0.7 + f2.run(x) * 0.5 + f1.bp * 0.6 + f2.bp * 0.4) * e;
  }
  return scale(tailFade(out, 0.02), (o.vel ?? 1) * 0.5);
}
// wing beats: low "fwup" pushes of air
export function wingFlaps(n = 5, o = {}) {
  const gap = o.gap ?? 0.19, out = alloc(n * gap + 0.3);
  for (let k = 0; k < n; k++) place(out, sweep(0.16, 260, 900, { seed: 0.1 * k + (o.seed ?? 0.3), peak: k === 0 && o.sharp ? 0.02 : 0.25, rise: k === 0 && o.sharp ? 0.5 : 1.2, q: 0.9 }), k * gap, 1 - 0.08 * k);
  if (o.sharp) place(out, env(filt(noise(0.03, 0.77), 'bp', 1400, 0.8), (t) => Math.min(1, t / 0.0006) * Math.exp(-t / 0.006)), 0, 0.8); // feathers snap open
  return scale(out, o.vel ?? 1);
}
// a deep sub thump; the altar bell trembles with it (o.bell 0–1)
export function subThump(o = {}) {
  const sub = env(sine(1.4, (t) => 33 + 20 * Math.exp(-t / 0.05)), (t) => Math.min(1, t / 0.006) * Math.exp(-t / 0.4));
  const knock = env(filt(noise(0.12, 0.13), 'lp', 240, 1.2), expd(0.045, 0.002));
  const r = rng(o.seed ?? 3), rattle = alloc(0.5);
  for (let k = 0; k < 5; k++) place(rattle, bell(mtof(96 + (k % 2) * 3) * (1 + 0.01 * r()), { decay: 0.04, ratio: 2.76, index: 1.2 }), k ? 0.006 + k * 0.024 + r() * 0.006 : 0, 1 - 0.15 * k);
  const ring = rin(mtof(91), { dur: 1.4, vel: 0.5 });
  const b = o.bell ?? 1;
  return scale(sum([sub, 1.1], [knock, 0.7], [rattle, 0.5 * b], [ring, 0.25 * b]), o.vel ?? 1);
}
// near-infrasonic pressure bed (28–36 Hz beating), slow swell
export function infraBed(dur, o = {}) {
  const out = alloc(dur);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    p1 += 29 / SR; p2 += 31.3 / SR;
    out[i] = (fsin(p1) + 0.8 * fsin(p2)) * smooth(0, o.rise ?? 2, t) * (1 - smooth(dur - (o.fall ?? 0.5), dur, t)) * 0.4;
  }
  return scale(out, o.vel ?? 1);
}
// the giant shadow sweeping the summit: a deep slow whoosh + the shrine's flags snapping as it passes
export function shadowPass(dur = 2.0, o = {}) {
  const low = env(filt(noise(dur, 0.61), 'bp', (t) => 70 + 120 * Math.sin(Math.PI * clamp(t / dur, 0, 1)), 0.9), (t) => Math.pow(Math.sin(Math.PI * clamp(t / dur, 0, 1)), 1.2) * 2.2);
  const flap = alloc(1.0), r = rng(o.seed ?? 13);
  for (let t = 0, k = 0; t < 0.9; t += 0.07 + 0.03 * r(), k++) place(flap, env(filt(noise(0.05, r()), 'bp', 1500 + 1500 * r(), 1.1), expd(0.008, 0.0004)), t, k === 0 ? 1.4 : (1 - t / 0.9) * 0.7);
  return scale(sum([low, 1], [flap, 0.5]), o.vel ?? 1);
}
// the pincers slamming onto the cliff edge: sub boom, rock crack, crumble, debris ([L, R])
export function rockSlam(o = {}) {
  const dur = 2.2, L = alloc(dur), R = alloc(dur), r = rng(o.seed ?? 77);
  const sub = env(sine(dur, (t) => 30 + 55 * Math.exp(-t / 0.05)), (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.5));
  const crack = env(filt(noise(0.08, 0.23), 'hp', 900), expd(0.012, 0.0002));
  const rock = modal(0.8, [[95, 0.25, 1], [180, 0.18, 0.8], [420, 0.1, 0.6], [950, 0.05, 0.4], [2100, 0.02, 0.3]]);
  const crumble = env(filt(noise(dur, 0.37), 'lp', 900, 0.8), (t) => smooth(0, 0.02, t) * Math.exp(-t / 0.6));
  for (const [x, g] of [[sub, 1.1], [crack, 1.4], [rock, 0.5], [crumble, 0.8]]) { place(L, x, 0, g); place(R, x, 0, g); }
  for (let k = 0; k < 46; k++) { const t0 = 0.04 + Math.pow(r(), 1.8) * 1.6; placeLR(L, R, modal(0.06, [[1500 + r() * 4500, 0.006 + r() * 0.01, 1]]), t0, 0.1 + 0.8 * r(), 0.25 * (1 - t0 / 1.8)); }
  return [scale(tailFade(L, 0.2), o.vel ?? 1), scale(tailFade(R, 0.2), o.vel ?? 1)];
}
// grinding stone (the rise): stick-slip pulses through stone resonances + gravel + sub, with a crack at t = 0
export function grind(dur, o = {}) {
  const out = alloc(dur + 0.1), r = rng(o.seed ?? 44);
  const res = [new SVF(90, 6), new SVF(210, 6), new SVF(480, 5), new SVF(1100, 4)];
  const nz = noiseAt(r()), grav = new SVF(2200, 1.2);
  let acc = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    acc += (18 + 30 * Math.sin(Math.PI * u) + 8 * Math.sin(TAU * 0.7 * t)) / SR;
    let x = 0;
    if (acc >= 1) { acc -= 1 + r() * 0.4; x = 0.6 + r(); }
    let s = 0;
    res.forEach((b, k) => { b.run(x); s += b.bp * [1.4, 1, 0.6, 0.3][k]; });
    grav.run(nz());
    const e = smooth(0, 0.3, t) * (1 - smooth(dur - (o.fall ?? 0.4), dur, t));
    out[i] = (s * 0.6 + grav.bp * 0.15 * (0.5 + 0.5 * Math.sin(TAU * 3.3 * t))) * e;
  }
  place(out, sum([env(filt(noise(0.06, 0.88), 'hp', 1200), expd(0.01, 0.0002)), 1], [modal(0.3, [[160, 0.08, 1], [430, 0.05, 0.6], [1150, 0.02, 0.4]]), 0.5]), 0, 1);
  return scale(tailFade(out, 0.05), o.vel ?? 1);
}
// cloud roar ([L, R]): broadband falls of cloud pouring off its shoulders, surging
export function roar(dur, o = {}) {
  const L = alloc(dur), R = alloc(dur);
  for (const [buf, seed] of [[L, 0.29], [R, 0.73]]) {
    const nz = noiseAt(seed), lp = new SVF(900, 0.6), lo = new SVF(220, 0.7), hp = new SVF(50, 0.7);
    for (let i = 0; i < buf.length; i++) {
      const t = i / SR, u = clamp(t / dur, 0, 1);
      const n = nz(); lp.run(n); lo.run(n);
      const surge = 0.75 + 0.25 * Math.sin(TAU * 0.43 * t + seed * 7) * Math.sin(TAU * 0.17 * t + 1);
      hp.run(lp.lp * 0.7 + lo.lp * 1.5);
      buf[i] = hp.hp * surge * Math.pow(smooth(0, o.rise ?? 0.6, u), 1.2) * (1 - smooth(o.fall ?? 0.85, 1, u)) * 0.7;
    }
  }
  return [scale(L, o.vel ?? 1), scale(R, o.vel ?? 1)];
}
// Shepard-tone riser (endless climb): octave-spaced saw-ish partials gliding up under a fixed
// bell-shaped spectral window; o.oct = octaves climbed over dur
export function shepard(dur, o = {}) {
  const out = alloc(dur + 0.05);
  const K = 8, base = o.base ?? 40, center = Math.log2(o.center ?? 260), sig = o.sigma ?? 1.3, rate = (o.oct ?? 2.2) / dur;
  const ph = new Float64Array(K * 3);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = 0;
    for (let k = 0; k < K; k++) {
      const pos = (k + rate * t) % K, f = base * Math.pow(2, pos);
      const w = Math.exp(-((Math.log2(f) - center) ** 2) / (2 * sig * sig));
      for (let h = 0; h < 3; h++) { const j = k * 3 + h; ph[j] += (f * (h + 1)) / SR; if (ph[j] > 1e6) ph[j] -= 1e6; s += (w / (h + 1)) * fsin(ph[j] + (o.det ?? 0) * h); }
    }
    out[i] = s * 0.18 * Math.pow(smooth(0, 1, t / dur), o.curve ?? 1.5) * Math.min(1, t / 0.05) * (t > dur ? Math.exp(-(t - dur) * 80) : 1);
  }
  return scale(out, o.vel ?? 1);
}
// the drain pulse: a downward sweep that pulls everything grey (sharp "zhoop" onset, falling tone + noise)
export function drainSweep(dur = 1.4, o = {}) {
  const out = alloc(dur + 0.05);
  const nz = noiseAt(0.57), bp = new SVF(4000, 1.4);
  let p = 0, q = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    const f = 1900 * Math.pow(40 / 1900, Math.pow(u, 0.6));
    p += f / SR; q += (f * 1.498) / SR;
    if ((i & 31) === 0) bp.set(Math.max(80, f * 2.2), 1.4);
    const ph = p - Math.floor(p);
    const e = Math.min(1, t / 0.004) * Math.pow(1 - u, 0.8);
    out[i] = ((ph < 0.5 ? 0.5 : -0.5) * 0.35 + fsin(p) * 0.6 + 0.25 * fsin(q) + bp.run(nz()) * 0.8) * e;
  }
  return scale(filt(out, 'lp', 6000), o.vel ?? 1);
}
// the Spark torn from their hands: a tearing rip + a glassy upward whoosh
export function tear(o = {}) {
  const r = rng(o.seed ?? 29), rip = alloc(0.35);
  for (let t = 0; t < 0.26; t += 0.004 + 0.008 * r()) place(rip, env(filt(noise(0.012, r()), 'bp', 1500 + 3500 * r(), 2), expd(0.002, 0.0002)), t, (1 - t / 0.3) * (0.4 + 0.6 * r()));
  place(rip, env(filt(noise(0.02, 0.19), 'hp', 2000), expd(0.003, 0.0002)), 0, 1.4);
  return scale(sum([rip, 1], [sweep(0.9, 800, 7000, { seed: 0.47, peak: 0.6, q: 2 }), 0.5, 0.05]), o.vel ?? 1);
}
// the Spark clamped in the pincers: a hard metallic clink with a crystalline ring
export const clink = (o = {}) => scale(sum([modal(1.2, [[1870, 0.2, 1], [2890, 0.15, 0.8], [4410, 0.1, 0.6], [6230, 0.06, 0.4]]), 0.35], [env(filt(noise(0.01, 0.27), 'hp', 4000), expd(0.0008)), 1]), o.vel ?? 1);
// a gulp: the curse drinking the ripple (a low glk + falling bubble)
export function gulp(o = {}) {
  const f = o.f ?? 1, d = 0.35 / Math.sqrt(f);   // v5: f scales the pitch (a character's nervous gulp: f ≈ 1.6)
  const g = env(sine(d, (t) => 320 * f * Math.pow(0.22, t / d)), (t) => Math.min(1, t / 0.004) * Math.exp(-t / (0.12 / Math.sqrt(f))));
  const k = env(filt(noise(0.03, 0.73), 'bp', 700 * f, 3), expd(0.006, 0.0003));
  return scale(sum([g, 0.9], [k, 0.8], [env(sine(0.12, (t) => 140 * f - 200 * t), expd(0.04, 0.002)), 0.5, 0.14]), o.vel ?? 1);
}
// paper unrolling (the boss scroll): a decelerating flutter "fwrrrp" and a soft stop
export function paperUnroll(dur = 0.6, o = {}) {
  const out = alloc(dur + 0.1), nz = noiseAt(0.83), bp = new SVF(2200, 0.9);
  let acc = 0;
  for (let i = 0; i < dur * SR; i++) {
    const t = i / SR, u = t / dur;
    acc += (55 * Math.pow(0.25, u)) / SR;
    const fl = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(Math.PI * acc)), 3);
    out[i] = bp.run(nz()) * fl * Math.min(1, t / 0.003) * (1 - 0.6 * u);
  }
  place(out, env(filt(noise(0.05, 0.38), 'lp', 700), expd(0.02, 0.002)), dur - 0.02, 0.6);
  return scale(tailFade(out, 0.03), o.vel ?? 1);
}
// a slow heavy mechanical opening (the pincers): creaking strain + servo-like grind with an onset clank
export function grindOpen(dur = 1.4, o = {}) {
  const c = creak(dur, { f: 140, r0: 12, r1: 30, seed: o.seed ?? 61, sharp: true });
  const g = grind(dur, { seed: 9, fall: 0.3 });
  const k = modal(0.5, [[240, 0.1, 1], [530, 0.07, 0.6], [1220, 0.03, 0.5], [2750, 0.015, 0.4]]);
  return scale(sum([c, 1.3], [g, 0.6], [k, 0.4], [env(filt(noise(0.02, 0.14), 'hp', 1500), expd(0.003)), 0.8]), o.vel ?? 1);
}
// a wall of wind ([L, R]): a pressure "whump" + a long gust
export function windBlast(dur = 2.5, o = {}) {
  const L = alloc(dur), R = alloc(dur);
  const whump = env(filt(noise(0.3, 0.71), 'lp', 400, 0.9), expd(0.08, 0.002));
  const snap = env(filt(noise(0.05, 0.11), 'bp', 1800, 0.8), expd(0.01, 0.0005));
  for (const [buf, seed] of [[L, 0.33], [R, 0.66]]) {
    const nz = noiseAt(seed), bp = new SVF(600, 1.5), lp = new SVF(1500, 0.6);
    for (let i = 0; i < buf.length; i++) {
      const t = i / SR, u = t / dur;
      if ((i & 63) === 0) bp.set(500 + 500 * Math.sin(TAU * 0.6 * t + seed * 5) + 700 * Math.exp(-t / 0.4), 1.5);
      const n = nz();
      buf[i] = (bp.run(n) * 0.9 + lp.run(n) * 0.5) * Math.min(1, t / 0.01) * (0.4 + 0.6 * Math.exp(-t / 0.8)) * (1 - smooth(0.6, 1, u)) * 0.8;
    }
    place(buf, whump, 0, 1.4); place(buf, snap, 0, 1.7);
  }
  return [scale(L, o.vel ?? 1), scale(R, o.vel ?? 1)];
}
// the pixel-stepped blink: an NES lid closing in 3 steps, open in 3 (stepped noise ticks + pulse blips)
export function pixelBlink(o = {}) {
  const out = alloc(0.32);
  const steps = [0, 0.033, 0.066, 0.166, 0.2, 0.233];
  steps.forEach((t, k) => { place(out, nesNoise(0.018, { rate: 22000 - k * 1500, short: true, decay: 0.018 }), t, 0.9); place(out, pulse(k < 3 ? 86 - k * 2 : 80 + (k - 3) * 2, 0.02, { duty: 0.125 }), t, 0.6); });
  return scale(out, o.vel ?? 1);
}

// ================================================================ THE DEFEAT
// potato warmth: an ember crackle + a warm low swell (its own little furnace) + steam
export function warmHum(dur = 1.8, o = {}) {
  const out = alloc(dur + 0.1), r = rng(o.seed ?? 14);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    p += (110 * (1 + 0.05 * u)) / SR;
    out[i] = (fsin(p) + 0.5 * fsin(2 * p) + 0.25 * fsin(3 * p) + 0.12 * fsin(4 * p)) * 0.25 * smooth(0, 0.5, u) * (1 - smooth(0.75, 1, u));
  }
  place(out, env(filt(noise(0.15, 0.31), 'bp', 900, 0.8), expd(0.03, 0.001)), 0, 0.9); // the "fwm" as it catches
  for (let t = 0; t < dur * 0.8; t += 0.03 + 0.08 * r()) place(out, env(filt(noise(0.01, r()), 'bp', 2500 + 2500 * r(), 2), expd(0.0015, 0.0002)), t, t === 0 ? 0.8 : 0.25 * r());
  return scale(tailFade(out, 0.05), o.vel ?? 1);
}
// the brush on paper: tip lands (tk), the bristles drag round the circle (fibrous crackle + "ffff"),
// pressure swells and tapers, a flick off the paper at the end
export function brushStroke(dur = 0.8, o = {}) {
  const out = alloc(dur + 0.15), r = rng(o.seed ?? 147);
  const nz = noiseAt(0.123), bp = new SVF(2500, 1.1), lo = new SVF(500, 0.9);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    if ((i & 63) === 0) bp.set(1800 + 2200 * Math.sin(Math.PI * u) + 600 * Math.sin(TAU * 2 * u), 1.1);
    const n = nz();
    const pres = Math.min(1, t / 0.02) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.3))) * (1 - smooth(0.85, 1, u));
    out[i] = (bp.run(n) * 0.6 + lo.run(n) * 0.35) * pres * (0.85 + 0.15 * Math.sin(TAU * 31 * t));
  }
  // paper fibre crackle
  for (let t = 0.01; t < dur; t += 0.004 + 0.02 * r()) place(out, env(filt(noise(0.004, r()), 'bp', 3000 + 4000 * r(), 3), expd(0.0008, 0.0001)), t, 0.25 * r() * (0.6 + 0.4 * Math.sin(Math.PI * t / dur)));
  // the tip landing and the final flick
  place(out, sum([env(filt(noise(0.02, 0.4), 'bp', 1600, 1.5), expd(0.004, 0.0002)), 1], [env(sine(0.03, 260), expd(0.006, 0.0005)), 0.3]), 0, 0.9);
  place(out, sweep(0.12, 1500, 6000, { seed: 0.9, peak: 0.3 }), dur - 0.05, 0.5);
  return scale(tailFade(out, 0.03), o.vel ?? 1);
}
// the white-frame impact: a huge bright crack (≤ 0.1 s, ends in silence)
export function whiteFlash(o = {}) {
  const len = o.len ?? 0.1;
  const crack = env(filt(noise(len, 0.91), 'hp', 1200), (t) => Math.min(1, t / 0.0003) * Math.exp(-t / 0.018));
  const body = env(filt(noise(len, 0.37), 'bp', 700, 0.8), expd(0.03, 0.0005));
  const ting = modal(len, [[3150, 0.05, 1], [4720, 0.04, 0.7], [7300, 0.02, 0.5]]);
  const k = domePress({ big: 0.5 });
  const out = sum([crack, 1.6], [body, 0.9], [ting, 0.15], [k.subarray(0, Math.round(len * SR)), 1.0]);
  const n = Math.round(len * SR), f = Math.round(0.02 * SR);
  for (let i = n - f; i < out.length; i++) out[i] *= i >= n ? 0 : (n - i) / f;
  return scale(out, o.vel ?? 1);
}
// BOOM ([L, R]): sub drop + ōdaiko + dark crash + a thunder roll
export function boomHit(o = {}) {
  const dur = 4.5, L = alloc(dur), R = alloc(dur);
  const sub = env(sine(dur, (t) => 28 + 70 * Math.exp(-t / 0.06)), (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.9));
  const drum = membrane({ f0: 46, t60: 3.0, drop: 0.08, dropT: 0.1, noise: 0.8, stickF: 700, noiseT: 0.03, drive: 1.8, len: 3.5 });
  const crack = env(filt(noise(0.2, 0.77), 'hp', 600), expd(0.035, 0.0003));
  const crash = cymbal({ vel: 1, decay: 2.2, len: 4, seed: 6 });
  for (const [buf, seed] of [[L, 0.21], [R, 0.64]]) {
    const thunder = env(filt(noise(dur, seed), 'lp', 260, 0.8), (t) => smooth(0, 0.08, t) * Math.exp(-t / 1.4) * (0.7 + 0.3 * Math.sin(TAU * 0.9 * t + seed * 9)));
    for (const [x, g] of [[sub, 1.2], [drum, 1.0], [crack, 1.1], [crash, o.crash === false ? 0 : 0.35], [thunder, 1.4]]) place(buf, x, 0, g);
  }
  return [scale(tailFade(L, 0.3), o.vel ?? 1), scale(tailFade(R, 0.3), o.vel ?? 1)];
}
// a heartbeat: lub-dub
export function heartbeat(o = {}) {
  const one = (f, g) => sum([env(sine(0.3, (t) => f + 25 * Math.exp(-t / 0.02)), expd(0.07, 0.004)), g], [env(filt(noise(0.06, f / 1000), 'lp', 220), expd(0.02, 0.002)), g * 0.6]);
  return scale(sum([one(58, 1), 1], [one(50, 0.7), 1, o.gap ?? 0.27]), o.vel ?? 1);
}
// slow-motion cracking along a pixel grid: deep stony cracks + a groaning grind (to be low-passed)
export function slowCrack(dur, o = {}) {
  const out = alloc(dur + 0.5), r = rng(o.seed ?? 55);
  for (let t = 0; t < dur; t += 0.25 + 0.45 * r()) place(out, sum([env(filt(noise(0.4, r()), 'lp', 500, 1.2), expd(0.12, 0.002)), 1], [modal(0.6, [[55 + 40 * r(), 0.3, 1], [130 + 60 * r(), 0.2, 0.5]]), 0.3]), t, 0.5 + 0.5 * r());
  place(out, grind(dur, { seed: 71, fall: 1 }), 0, 0.8);
  return scale(tailFade(out, 0.2), o.vel ?? 1);
}
// glassy cube tinkles, dense then thinning ([L, R]); the first cluster lands at t = 0
export function glassTinkles(dur = 0.9, o = {}) {
  const L = alloc(dur + 0.4), R = alloc(dur + 0.4), r = rng(o.seed ?? 154);
  for (let k = 0; k < (o.n ?? 70); k++) {
    const t0 = k < 5 ? 0.002 * k : Math.pow(r(), 1.7) * dur;
    const f = 3500 + 6500 * r();
    if (k >= 5 && o.avoid && o.avoid((o.at ?? 0) + t0)) continue;
    placeLR(L, R, sum([modal(0.18, [[f, 0.03 + 0.06 * r(), 1], [f * 2.31, 0.02, 0.4]]), 0.5], [env(filt(noise(0.004, r()), 'hp', 6000), expd(0.0005)), 0.3]), t0, r(), 0.3 * (1 - 0.6 * t0 / dur));
  }
  return [tailFade(L, 0.05), tailFade(R, 0.05)];
}
// petals: an airy swirl that lifts and spirals ([L, R])
export function petals(dur = 2.5, o = {}) {
  const [L, R] = swirl(dur, { seed: o.seed ?? 0.53, up: 3, dir: -1 });
  const out = [alloc(dur + 0.1), alloc(dur + 0.1)];
  for (let i = 0; i < L.length; i++) { const t = i / SR; const e = smooth(0, 0.3, t) * 0.8; out[0][i] = L[i] * e; out[1][i] = R[i] * e; }
  return out;
}
// birdsong ([L, R]): a few songbirds, short warbled phrases; o.avoid(t) → true skips a phrase start
export function birdsong(dur, o = {}) {
  const L = alloc(dur + 1), R = alloc(dur + 1), r = rng(o.seed ?? 21);
  const birds = [{ f: 3600, pan: 0.15 }, { f: 4700, pan: 0.8 }, { f: 2900, pan: 0.55 }];
  for (let t = o.start ?? 0.2; t < dur - 0.5; t += (o.gap ?? 0.9) * (0.6 + 0.8 * r())) {
    const b = birds[Math.floor(r() * birds.length)];
    const n = 2 + Math.floor(r() * 5), kind = r();
    let tt = t;
    for (let k = 0; k < n; k++) {
      const abs = tt + (o.at ?? 0);
      if (!(o.avoid && o.avoid(abs))) {
        const d = kind < 0.5 ? 0.05 + 0.04 * r() : 0.03;
        const fa = b.f * (0.85 + 0.35 * r()), fb = fa * (kind < 0.5 ? 1.3 : 0.75);
        const c = env(sine(d, (x) => fa + (fb - fa) * (x / d) + (kind > 0.7 ? 400 * Math.sin(TAU * 90 * x) : 0)), (x) => Math.pow(Math.sin(Math.PI * clamp(x / d, 0, 1)), 0.7));
        placeLR(L, R, c, tt, b.pan, 0.12 * (o.vel ?? 1));
      }
      tt += kind < 0.5 ? 0.09 + 0.05 * r() : 0.045;
    }
  }
  return [L, R];
}
// a temple bell (bonshō): the wooden beam's thud, a low hum and beating partials, a very long decay
export function templeBell(o = {}) {
  const f = o.f ?? 98, dur = o.dur ?? 9;
  const out = alloc(dur);
  const P = [[0.5, 1.0, 1.0, 0.45], [1, 0.8, 0.8, 0.9], [1.19, 0.35, 0.5, 0.6], [1.5, 0.3, 0.45, 1.3], [2.0, 0.45, 0.35, 0.7], [2.52, 0.2, 0.25, 1.1], [3.07, 0.15, 0.18, 0.8], [3.9, 0.1, 0.12, 1.6], [4.8, 0.06, 0.08, 0.5]];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = 0;
    for (const [r, a, d, beat] of P) s += a * Math.sin(TAU * f * r * t) * (0.7 + 0.3 * Math.cos(TAU * beat * t)) * Math.exp(-t / (dur * 0.35 * d));
    out[i] = s * 0.2 * Math.min(1, t / 0.004);
  }
  const thud = sum([env(filt(noise(0.2, 0.17), 'lp', 400), expd(0.05, 0.002)), 1], [env(sine(0.2, 70), expd(0.06, 0.003)), 0.6]);
  return scale(tailFade(sum([out, 1], [thud, 0.5]), 1.0), o.vel ?? 1);
}
// a single glint ("ting"): bright glass + a shimmer of high partials
export const glint = (o = {}) => scale(sum([bell(mtof(o.m ?? 105), { decay: 0.6, ratio: 2.76, index: 0.7 }), 0.8], [bell(mtof((o.m ?? 105) + 7), { decay: 0.35, ratio: 3.5 }), 0.4, 0.004], [env(filt(noise(0.01, 0.55), 'hp', 8000), expd(0.0008)), 0.3]), o.vel ?? 1);
// a ladder of bells: n bells over dur climbing the given midi list (relight); returns [L, R]
export function bellLadder(notes, dur, o = {}) {
  const L = alloc(dur + 1.5), R = alloc(dur + 1.5);
  notes.forEach((m, k) => { const u = k / Math.max(1, notes.length - 1); placeLR(L, R, bell(mtof(m), { decay: 0.35 + 0.3 * u, ratio: o.ratio ?? 2.76, index: 0.8 }), dur * u, 0.15 + 0.7 * u, (o.gain ?? 0.22) * (0.7 + 0.3 * u)); });
  return [L, R];
}

// ================================================================ v3: brawls, the flood, the louder presses, the defeat chain
// a spark: a sharp click + a short buzzy chirp
const zap = (seed) => {
  const n = env(filt(noise(0.03, seed), 'hp', 2500), expd(0.003, 0.0002));
  const buzz = alloc(0.06); let p = 0;
  for (let i = 0; i < buzz.length; i++) { const t = i / SR; p += (160 + 2200 * Math.exp(-t / 0.01)) / SR; buzz[i] = (p - Math.floor(p) < 0.5 ? 1 : -1) * Math.exp(-t / 0.014) * 0.3; }
  return sum([n, 1], [filt(buzz, 'bp', 2400, 0.8), 0.7]);
};
// rivalry lightning between two pairs of eyes: a fizzing bed with sparks (a spark at t = 0)
export function crackle(dur, o = {}) {
  const out = alloc(dur + 0.08), r = rng(o.seed ?? 26), nz = noiseAt(r()), hp = new SVF(3200, 0.7);
  for (let i = 0; i < dur * SR; i++) { const t = i / SR; hp.run(nz()); const flick = Math.sin(TAU * 29 * t + 2 * Math.sin(TAU * 6 * t)) > 0.55 ? 1 : 0.2; out[i] = hp.hp * 0.1 * flick * smooth(0, 0.04, t) * (1 - smooth(dur - 0.15, dur, t)); }
  place(out, zap(r()), 0, 1.2);
  for (let t = 0.07 + 0.1 * r(); t < dur - 0.05; t += 0.06 + 0.17 * r()) if (!(o.avoid && o.avoid((o.at ?? 0) + t))) place(out, zap(r()), t, 0.35 + 0.45 * r());
  return scale(tailFade(out, 0.03), o.vel ?? 1);
}
// a cartoon POW: a body thud, a slap, a crack
export function pow(o = {}) {
  const sd = o.seed ?? 0.3;
  const thud = env(sine(0.25, (t) => (o.f ?? 90) + 140 * Math.exp(-t / 0.01)), expd(0.05, 0.0008));
  const slp = env(filt(noise(0.05, sd), 'bp', 1800, 0.9), expd(0.008, 0.0002));
  const crack = env(filt(noise(0.02, sd + 0.1), 'hp', 4000), expd(0.0015, 0.0001));
  return scale(sum([thud, 0.9], [slp, 1.1], [crack, 0.6]), o.vel ?? 1);
}
// the fight cloud ([L, R]): a churning dust roar with flurries of small slaps and patters
export function scuffle(dur, o = {}) {
  const L = alloc(dur + 0.2), R = alloc(dur + 0.2), r = rng(o.seed ?? 29);
  for (const [buf, seed] of [[L, r()], [R, r()]]) {
    const nz = noiseAt(seed), lp = new SVF(900, 0.7), bp = new SVF(420, 1.2);
    for (let i = 0; i < dur * SR; i++) {
      const t = i / SR, n = nz();
      const am = 0.6 + 0.4 * Math.sin(TAU * (9 + 3 * Math.sin(t * 2.1 + seed * 5)) * t);
      buf[i] = (lp.run(n) * 0.5 + bp.run(n) * 0.6) * am * smooth(0, 0.08, t) * (1 - smooth(dur - 0.25, dur, t)) * 0.5;
    }
  }
  for (let t = 0.05; t < dur - 0.1; t += 0.04 + 0.09 * r()) {
    if (o.avoid && o.avoid((o.at ?? 0) + t)) continue;
    const kind = r();
    const x = kind < 0.45 ? env(filt(noise(0.03, r()), 'bp', 1200 + 2500 * r(), 1.2), expd(0.005, 0.0004)) : kind < 0.8 ? step({ felt: r() < 0.5, seed: r(), vel: 0.6 }) : modal(0.06, [[1800 + 2000 * r(), 0.01, 1]]);
    placeLR(L, R, x, t, r(), 0.12 + 0.18 * r());
  }
  return [scale(tailFade(L, 0.1), o.vel ?? 1), scale(tailFade(R, 0.1), o.vel ?? 1)];
}
// a palm on a face (the facepalm): a fleshy smack
export function slap(o = {}) {
  return scale(sum([env(filt(noise(0.06, o.seed ?? 0.44), 'bp', 2100, 0.9), expd(0.01, 0.0003)), 1.2], [env(filt(noise(0.01, 0.12), 'hp', 3500), expd(0.001, 0.0001)), 0.6], [env(sine(0.12, (t) => 120 + 80 * Math.exp(-t / 0.01)), expd(0.03, 0.001)), 0.5]), o.vel ?? 1);
}
// a two-finger whistle: a shrill breathy "fweet — fweee-oo" (onset sharp)
export function fingerWhistle(o = {}) {
  const out = alloc(0.95), nz = noiseAt(o.seed ?? 0.31), bp = new SVF(3000, 6);
  const k = Math.min(1, (o.fit ?? 0.82) / 0.82); // o.fit: squeeze the call into the time available
  const segs = [[0, 0.2 * k, 3000, 3350], [0.27 * k, 0.55 * k, 3500, 2500]];
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let f = 0, e = 0;
    for (const [a, d, f0, f1] of segs) if (t >= a && t < a + d) { const u = (t - a) / d; f = f0 + (f1 - f0) * (u < 0.3 && f1 < f0 ? 0 : u); if (f1 < f0) f = f0 * Math.pow(f1 / f0, Math.pow(u, 1.6)); e = Math.min(1, (t - a) / 0.004) * (u > 0.85 ? (1 - u) / 0.15 : 1); }
    if (!e) { bp.run(0); continue; }
    p += (f * (1 + 0.004 * Math.sin(TAU * 23 * t))) / SR;
    if ((i & 31) === 0) bp.set(f, 6);
    out[i] = (fsin(p) * 0.55 + bp.run(nz()) * 0.45) * e;
  }
  return scale(tailFade(out, 0.02), (o.vel ?? 1) * 0.6);
}
// a plush hop landing: a soft felt fump + a tiny squeaky spring
export function plushHop(o = {}) {
  const f = o.f ?? 520;
  const sq = env(sine(0.1, (t) => f * (1 + 0.35 * Math.exp(-t / 0.02)) * (1 + 0.05 * Math.sin(TAU * 30 * t))), (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.035));
  return scale(sum([fump({ f: 150 + (o.f ?? 520) / 8, seed: o.seed ?? 0.2 }), 0.8], [sq, 0.25]), o.vel ?? 1);
}
// a cartoon jaw drop: a quick slide down and a hollow clunk
export function jawClunk(o = {}) {
  const sl = env(sine(0.14, (t) => 950 * Math.pow(0.25, t / 0.12)), (t) => Math.min(1, t / 0.002) * (t < 0.12 ? 1 : 0) * 0.7);
  const cl = sum([modal(0.3, [[175, 0.07, 1], [420, 0.05, 0.7], [980, 0.03, 0.5]]), 0.5], [env(filt(noise(0.02, 0.27), 'bp', 1500, 1.5), expd(0.004, 0.0002)), 1]);
  return scale(sum([sl, 0.4], [cl, 1, 0.11]), o.vel ?? 1);
}
// the sad deflating wobble (the empty press): a soft tone sagging, its wobble widening
export function sadWobble(dur = 0.9, o = {}) {
  const out = alloc(dur + 0.05);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, u = clamp(t / dur, 0, 1);
    p += ((o.f ?? 520) * Math.pow(0.36, u) * (1 + (0.01 + 0.05 * u) * Math.sin(TAU * 6.5 * t))) / SR;
    out[i] = (fsin(p) + 0.25 * fsin(3 * p)) * smooth(0, 0.03, t) * Math.pow(1 - u, 0.9) * 0.4;
  }
  return scale(tailFade(out, 0.03), o.vel ?? 1);
}
// the press swoosh: a band of air sweeping up round the button with chimes on its crest ([L, R])
export function pressSwoosh(dur = 0.7, o = {}) {
  const [L, R] = shimmer(dur, { n: o.n ?? 10, seed: o.seed ?? 0.4, dir: o.dir ?? 1, gold: o.gold, span: o.span ?? 1, oct: o.oct ?? 0, at: o.at, avoid: o.avoid, air: 0.3 });
  const sw = sweep(dur, 350, 7500, { seed: (o.seed ?? 0.4) + 0.2, peak: 0.55, rise: 1.4, q: 1.6 });
  for (let i = 0; i < sw.length; i++) { const u = clamp(i / (dur * SR), 0, 1), a = (0.5 + 0.45 * Math.sin(TAU * u * (o.dir ?? 1))) * Math.PI / 2; L[i] += sw[i] * 0.9 * Math.cos(a); R[i] += sw[i] * 0.9 * Math.sin(a); }
  // o.notch(absTime) → gain: the swoosh steps aside (smoothly) for anything else that must be heard
  if (o.notch) { let g = 1; const k = 1 - Math.exp(-1 / (0.006 * SR)); for (let i = 0; i < L.length; i++) { g += (o.notch((o.at ?? 0) + i / SR) - g) * k; L[i] *= g; R[i] *= g; } }
  return [L, R];
}
// a camera punch-in: a short low push of air
export const punch = (o = {}) => scale(sum([env(sine(0.25, (t) => 55 + 60 * Math.exp(-t / 0.02)), expd(0.06, 0.002)), 1], [env(filt(noise(0.08, 0.19), 'lp', 500), expd(0.02, 0.001)), 0.5]), o.vel ?? 1);
// the gold ring flying to Clawd: a bright "shwing" launch, a rising comet whoosh, a sparkling tail ([L, R])
export function comet(dur = 1.2, o = {}) {
  const L = alloc(dur + 0.8), R = alloc(dur + 0.8), r = rng(o.seed ?? 150);
  const launch = sum([modal(0.6, [[3150, 0.18, 1], [4730, 0.12, 0.7], [6890, 0.07, 0.5]]), 0.3], [env(filt(noise(0.03, 0.66), 'hp', 3000), expd(0.003, 0.0001)), 1]);
  placeLR(L, R, launch, 0, 0.35, 1);
  const wh = sweep(dur, 250, 6000, { seed: 0.71, peak: 0.85, rise: 1.6, q: 1.1 });
  for (let i = 0; i < wh.length; i++) { const u = clamp(i / (dur * SR), 0, 1), a = (0.25 + 0.6 * u) * Math.PI / 2; L[i] += wh[i] * 1.3 * Math.cos(a); R[i] += wh[i] * 1.3 * Math.sin(a); }
  for (let t = 0.1; t < dur; t += 0.05 + 0.06 * r()) { if (o.avoid && o.avoid((o.at ?? 0) + t)) continue; placeLR(L, R, bell(mtof(96 + Math.floor(r() * 10)), { decay: 0.12, ratio: 2.76, index: 0.9 }), t, 0.25 + 0.6 * t / dur, 0.12 + 0.12 * t / dur); }
  return [scale(tailFade(L, 0.1), o.vel ?? 1), scale(tailFade(R, 0.1), o.vel ?? 1)];
}
// a huge metallic CLANK (the ring locking round Clawd's waist): steel ring + bright strike + sub
export function bigClank(o = {}) {
  const ring = modal(2.5, [[138, 0.7, 1], [331, 0.5, 0.8], [587, 0.4, 0.6], [1046, 0.28, 0.5], [1893, 0.16, 0.45], [3021, 0.09, 0.35], [4410, 0.05, 0.25]]);
  const crack = env(filt(noise(0.05, 0.58), 'hp', 1500), expd(0.006, 0.0001));
  const sub = env(sine(0.8, (t) => 42 + 60 * Math.exp(-t / 0.03)), expd(0.25, 0.002));
  return scale(sum([ring, 0.35], [crack, 1.3], [sub, 0.8]), o.vel ?? 1);
}
// spinning backwards: reversed chimes cycling down (each swells and is cut) over a warbling whir ([L, R])
export function rewind(dur = 1.2, o = {}) {
  const L = alloc(dur + 0.2), R = alloc(dur + 0.2), r = rng(o.seed ?? 151);
  const wh = filt(noise(dur, 0.34), 'bp', (t) => 900 * Math.pow(2, Math.sin(TAU * 7 * t) * 0.6) * (1 - 0.4 * t / dur), 2.5);
  for (let i = 0; i < wh.length; i++) { const t = i / SR, e = smooth(0, 0.05, t) * (1 - smooth(dur - 0.3, dur, t)) * 0.5, a = (0.5 + 0.45 * Math.sin(-TAU * 2.2 * t)) * Math.PI / 2; L[i] += wh[i] * e * Math.cos(a); R[i] += wh[i] * e * Math.sin(a); }
  const yo = [103, 100, 98, 95, 93, 91, 88, 86, 83, 81, 79, 76];
  for (let k = 0, t = 0; t < dur - 0.12; k++, t += 0.075 + 0.02 * r()) {
    const end = t + 0.11;
    if (o.avoid && o.avoid((o.at ?? 0) + end)) continue;
    const b = reverse(bell(mtof(yo[k % yo.length]), { decay: 0.08, ratio: 2.76, index: 0.8 }).subarray(0, Math.round(0.11 * SR)));
    placeLR(L, R, b, t, 0.5 + 0.45 * Math.sin(-TAU * 2.2 * t), 0.22 * (1 - 0.5 * t / dur));
  }
  return [tailFade(L, 0.05), tailFade(R, 0.05)];
}
// the Spark wrenched out of the pincer: a sharp release clink + a metallic scrape
export function wrench(o = {}) {
  const clk = sum([modal(0.5, [[2270, 0.12, 1], [3640, 0.08, 0.7], [5520, 0.05, 0.5]]), 0.35], [env(filt(noise(0.015, 0.52), 'hp', 3500), expd(0.0015, 0.0001)), 1.2]);
  const scr = creak(0.25, { f: 1400, r0: 120, r1: 60, seed: 31, sharp: true });
  return scale(sum([clk, 1], [scr, 0.5]), o.vel ?? 1);
}
// a crack running through glass: a snap, a chain of accelerating ticks, a glassy ring
export function glassCrack(o = {}) {
  const r = rng(o.seed ?? 153), out = alloc(0.9);
  place(out, sum([env(filt(noise(0.01, r()), 'hp', 3000), expd(0.0012, 0.0001)), 1.3], [modal(0.4, [[2900, 0.07, 1], [4150, 0.05, 0.7], [6330, 0.03, 0.5]]), 0.3]), 0, 1);
  for (let k = 0, t = 0.03; k < 14 && t < 0.5; k++, t += 0.045 * Math.pow(0.88, k) + 0.01 * r()) place(out, modal(0.06, [[3000 + 5000 * r(), 0.008 + 0.01 * r(), 1]]), t, 0.25 + 0.25 * r());
  return scale(tailFade(out, 0.05), o.vel ?? 1);
}
// a giant tipping over: a deep slow groan (stone + timber stick-slip, sagging) with a crack at t = 0
export function groan(dur = 3, o = {}) {
  const c = creak(dur, { f: 85, r0: 9, r1: 22, seed: o.seed ?? 77, sharp: true });
  const g = grind(dur, { seed: 155, fall: 0.6 });
  const k = sum([env(filt(noise(0.05, 0.41), 'hp', 1200), expd(0.008, 0.0002)), 1], [modal(0.5, [[95, 0.15, 1], [230, 0.1, 0.6], [610, 0.05, 0.4]]), 0.5]);
  return scale(sum([c, 1.6], [g, 0.5], [k, 0.7]), o.vel ?? 1);
}
// small interaction garnish: a dust puff, a heart pop, an anger "pik"
export const dustPuff = (o = {}) => scale(sum([env(filt(noise(0.12, o.seed ?? 0.5), 'bp', 900, 0.8), (t) => Math.min(1, t / 0.0015) * Math.exp(-t / 0.035)), 1], [env(sine(0.08, 120), expd(0.02, 0.001)), 0.3]), o.vel ?? 1);
export const heartPop = (o = {}) => scale(env(sine(0.09, (t) => (o.f ?? 700) * (1 + 6 * t)), (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.03)), (o.vel ?? 1) * 0.5);
export const angerPop = (o = {}) => scale(sum([env(filt(noise(0.008, 0.71), 'hp', 3000), expd(0.0012, 0.0001)), 1], [env(sine(0.05, 1700), expd(0.012, 0.0005)), 0.4]), o.vel ?? 1);
