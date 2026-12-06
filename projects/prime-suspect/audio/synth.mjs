// A small offline synth: instruments render straight into stereo buses with reverb/delay sends.
export const SR = 48000;

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOTES = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
export function hz(name) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  return 440 * Math.pow(2, (NOTES[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12);
}

export class Biquad {
  constructor(type = 'lp', f = 1000, q = .707) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(type, f, q); }
  set(type, f, q = .707) {
    f = Math.min(Math.max(f, 12), SR * .45);
    const w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; }                 // band-pass
    const a0 = 1 + al;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
export class Saw {
  constructor(phase = 0) { this.p = phase; }
  run(f) { const dt = f / SR; this.p += dt; if (this.p >= 1) this.p -= 1; return 2 * this.p - 1 - blep(this.p, dt); }
}
export class Square {
  constructor() { this.a = new Saw(0); this.b = new Saw(.5); }
  run(f) { return (this.a.run(f) - this.b.run(f)) * .5; }
}
export class Sine {
  constructor(phase = 0) { this.p = phase; }
  run(f, mod = 0) { this.p += f / SR; if (this.p >= 1) this.p -= 1; return Math.sin(2 * Math.PI * this.p + mod); }
}

export const adsr = (t, dur, a, d, s, r) => {
  if (t < 0) return 0;
  if (t < a) return t / a;
  if (t < a + d) return 1 - (1 - s) * (t - a) / d;
  if (t < dur) return s;
  return Math.max(0, s * (1 - (t - dur) / r));
};

export class Mix {
  constructor(seconds) {
    this.n = Math.ceil(seconds * SR);
    this.buses = {};
    for (const k of ['drums', 'bass', 'music', 'sfx', 'amb', 'rev', 'echo']) this.buses[k] = [new Float32Array(this.n), new Float32Array(this.n)];
    this.kicks = [];
    this.rand = rng(1234);
  }
  noise() { return this.rand() * 2 - 1; }

  // fn(t) returns a mono sample (or [l, r]) for t seconds since `at`.
  voice(bus, at, dur, fn, o = {}) {
    const { gain = 1, pan = 0, rev = 0, echo = 0 } = o;
    const [L, R] = this.buses[bus], [vl, vr] = this.buses.rev, [el, er] = this.buses.echo;
    const start = Math.round(at * SR), len = Math.round(dur * SR);
    const pl = Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, pr = Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
    for (let i = 0; i < len; i++) {
      const j = start + i;
      const s = fn(i / SR);
      if (j < 0 || j >= this.n) continue;
      const fade = Math.min(1, i / 48, (len - i) / 240);
      let l, r;
      if (typeof s === 'number') { l = s * pl; r = s * pr; } else { l = s[0]; r = s[1]; }
      l *= gain * fade; r *= gain * fade;
      L[j] += l; R[j] += r;
      if (rev) { vl[j] += l * rev; vr[j] += r * rev; }
      if (echo) { el[j] += l * echo; er[j] += r * echo; }
    }
  }

  // ------------------------------------------------------------ drums
  kick(at, o = {}) {
    const { gain = .95, f0 = 155, f1 = 47, decay = .24, drive = 1.8 } = o;
    const s = new Sine();
    this.kicks.push(at);
    this.voice('drums', at, decay * 2.6, t => {
      const f = f1 + (f0 - f1) * Math.exp(-t * 34);
      const body = Math.tanh(s.run(f) * drive) * Math.exp(-t / decay);
      const click = this.noise() * Math.exp(-t * 700) * .35;
      return body + click;
    }, { gain });
  }
  snare(at, o = {}) {
    const { gain = .6, decay = .13, tone = 192, rev = .22, pan = 0 } = o;
    const s = new Sine(), bp = new Biquad('bp', 2300, .7), hp = new Biquad('hp', 900);
    this.voice('drums', at, decay * 4, t => {
      const body = s.run(tone + 60 * Math.exp(-t * 50)) * Math.exp(-t * 26) * .8;
      const n = hp.run(this.noise());
      return body + (bp.run(n) * 1.4 + n * .35) * Math.exp(-t / decay);
    }, { gain, rev, pan });
  }
  clap(at, o = {}) {
    const { gain = .5, rev = .35 } = o;
    const bp = new Biquad('bp', 1500, 1.1);
    this.voice('drums', at, .34, t => {
      const e = t < .03 ? Math.exp(-((t % .011) * 420)) : Math.exp(-(t - .03) * 22);
      return bp.run(this.noise()) * e * 2.2;
    }, { gain, rev });
  }
  hat(at, o = {}) {
    const { gain = .17, decay = .028, pan = .25, f = 8200 } = o;
    const hp = new Biquad('hp', f, .9), bp = new Biquad('bp', 10500, 2);
    this.voice('drums', at, decay * 6, t => { const n = this.noise(); return (hp.run(n) + bp.run(n)) * Math.exp(-t / decay); }, { gain, pan });
  }
  rim(at, o = {}) {
    const { gain = .4, f = 820, pan = -.2 } = o;
    const s = new Sine(), s2 = new Sine();
    this.voice('drums', at, .09, t => (s.run(f) + s2.run(f * 2.37) * .6) * Math.exp(-t * 85) + this.noise() * Math.exp(-t * 600) * .4, { gain, pan, rev: .25 });
  }
  tom(at, f, o = {}) {
    const { gain = .6, pan = 0 } = o;
    const s = new Sine();
    this.voice('drums', at, .45, t => Math.tanh(s.run(f * (1 + .6 * Math.exp(-t * 22))) * 1.5) * Math.exp(-t * 9) + this.noise() * Math.exp(-t * 90) * .15, { gain, pan, rev: .3 });
  }
  cymbal(at, o = {}) {
    const { gain = .22, decay = .9, reverse = false, dur = 2.2 } = o;
    const hp = new Biquad('hp', 5200), bp = new Biquad('bp', 8600, .8), hp2 = new Biquad('hp', 5600), bp2 = new Biquad('bp', 7900, .8);
    this.voice('drums', at, dur, t => {
      const e = reverse ? Math.exp(-(dur - t) / (decay * .55)) : Math.exp(-t / decay);
      const a = this.noise(), b = this.noise();
      return [(hp.run(a) + bp.run(a)) * e, (hp2.run(b) + bp2.run(b)) * e];
    }, { gain, rev: .3 });
  }

  // ------------------------------------------------------------ tonal
  sub(at, f, dur, o = {}) {
    const { gain = .6, slide = null, slideAt = .6, drive = 2.2 } = o;
    const s = new Sine();
    this.voice('bass', at, dur + .08, t => {
      let fr = f;
      if (slide && t > dur * slideAt) fr = f + (slide - f) * Math.min(1, (t - dur * slideAt) / (dur * (1 - slideAt) * .7));
      const x = s.run(fr * (1 + .5 * Math.exp(-t * 60)));
      const e = adsr(t, dur, .006, .25, .78, .07);
      return Math.tanh(x * drive) * .85 * e;
    }, { gain });
  }
  // detuned saw stack through a filter envelope: stabs, brass, braams
  stab(at, notes, dur, o = {}) {
    const { gain = .16, cutoff = 600, peak = 4200, a = .012, d = .18, s = .55, r = .14, rev = .3, echo = 0, bus = 'music', detune = .012, q = .9, drive = 1, voices = 5 } = o;
    const osc = notes.map(() => Array.from({ length: voices }, (_, i) => new Saw((i * .37) % 1)));
    const fl = new Biquad('lp', cutoff, q), fr = new Biquad('lp', cutoff, q);
    let k = 0;
    this.voice(bus, at, dur + r, t => {
      if (k++ % 24 === 0) {
        const env = t < a * 3 ? t / (a * 3) : Math.exp(-(t - a * 3) / d);
        const f = cutoff + (peak - cutoff) * Math.max(env, s * .45);
        fl.set('lp', f, q); fr.set('lp', f, q);
      }
      let l = 0, rr = 0;
      notes.forEach((nn, ni) => osc[ni].forEach((o2, i) => {
        const spread = voices > 1 ? (i / (voices - 1) - .5) * 2 : 0;
        const v = o2.run(hz(nn) * (1 + spread * detune));
        if (spread <= 0) l += v * (spread === 0 ? .7 : 1);
        if (spread >= 0) rr += v * (spread === 0 ? .7 : 1);
      }));
      const e = adsr(t, dur, a, d, s, r);
      const norm = e / Math.sqrt(voices);
      return [Math.tanh(fl.run(l * norm) * drive), Math.tanh(fr.run(rr * norm) * drive)];
    }, { gain, rev, echo });
  }
  pad(at, notes, dur, o = {}) {
    const { gain = .08, cutoff = 1300, a = .5, r = .9, rev = .6 } = o;
    this.stab(at, notes, dur, { gain, cutoff: cutoff * .6, peak: cutoff, a, d: 3, s: .9, r, rev, voices: 6, detune: .008, q: .6 });
  }
  // FM bell / electric piano
  bell(at, note, o = {}) {
    const { gain = .2, ratio = 3.5, index = 2.2, decay = .8, pan = 0, rev = .5, echo = .25 } = o;
    const f = typeof note === 'number' ? note : hz(note);
    const c = new Sine(), m = new Sine();
    this.voice('music', at, decay * 3.2, t => c.run(f, m.run(f * ratio) * index * Math.exp(-t * 5)) * Math.exp(-t / decay) * Math.min(1, t * 400), { gain, pan, rev, echo });
  }
  keys(at, notes, dur, o = {}) {
    const { gain = .12, rev = .35 } = o;
    notes.forEach((n, i) => this.bell(at + i * .012, n, { gain, ratio: 1, index: 1.5, decay: dur * .55, pan: (i % 2 ? .3 : -.3), rev, echo: 0 }));
  }
  pluck(at, note, o = {}) {
    const { gain = .16, decay = .16, pan = 0, rev = .2, echo = .3, cutoff = 3200, bus = 'music' } = o;
    const f = hz(note), q = new Square(), s = new Saw(), lp = new Biquad('lp', cutoff, 1.4);
    let k = 0;
    this.voice(bus, at, decay * 5, t => {
      if (k++ % 24 === 0) lp.set('lp', 300 + cutoff * Math.exp(-t / (decay * .6)), 1.4);
      return lp.run(q.run(f) * .7 + s.run(f * 1.004) * .5) * Math.exp(-t / decay);
    }, { gain, pan, rev, echo });
  }
  // singing lead with vibrato (theme, trumpet-like wah)
  lead(at, note, dur, o = {}) {
    const { gain = .13, rev = .35, echo = .22, bright = 2600, vib = .006, wah = 0, pan = 0, glide = null } = o;
    const f = hz(note), a = new Saw(), b = new Square(), lp = new Biquad('lp', bright, 1.1);
    let k = 0;
    this.voice('music', at, dur + .12, t => {
      if (k++ % 24 === 0) lp.set('lp', bright * (.45 + .55 * Math.min(1, t / .06)) * (wah ? 1 + wah * Math.sin(t * 14) : 1), wah ? 4 : 1.1);
      const v = 1 + Math.sin(t * 2 * Math.PI * 5.6) * vib * Math.min(1, t * 3);
      const fr = (glide ? hz(glide) + (f - hz(glide)) * Math.min(1, t / .09) : f) * v;
      return lp.run(a.run(fr) * .7 + b.run(fr * .5) * .45) * adsr(t, dur, .02, .12, .75, .1);
    }, { gain, rev, echo, pan });
  }
  // vowel-filtered saws: the choir
  choir(at, notes, dur, o = {}) {
    const { gain = .12, a = .6, r = 1.0, rev = .7 } = o;
    const osc = notes.map((_, i) => [new Saw(i * .21), new Saw(i * .53 + .3), new Saw(.7)]);
    const forms = [[700, 9], [1150, 10], [2800, 12]];
    const fl = forms.map(([f, q]) => new Biquad('bp', f, q)), fr = forms.map(([f, q]) => new Biquad('bp', f * 1.03, q));
    this.voice('music', at, dur + r, t => {
      let l = 0, rr = 0;
      notes.forEach((n, i) => {
        const f = hz(n);
        const v = Math.sin(t * 31 + i * 2) * .004;
        l += osc[i][0].run(f * (1 + v)) + osc[i][2].run(f * .997);
        rr += osc[i][1].run(f * (1 - v)) + osc[i][2].p * 2 - 1;
      });
      const e = adsr(t, dur, a, .4, .85, r);
      return [(fl[0].run(l) + fl[1].run(l) * .6 + fl[2].run(l) * .25) * e, (fr[0].run(rr) + fr[1].run(rr) * .6 + fr[2].run(rr) * .25) * e];
    }, { gain, rev });
  }

  // ------------------------------------------------------------ effects
  whoosh(at, dur, o = {}) {
    const { gain = .35, from = 300, to = 4200, peak = .6, panFrom = -.6, panTo = .6, rev = .25, q = 1.6, bus = 'sfx' } = o;
    const bp = new Biquad('bp', from, q), bp2 = new Biquad('bp', from * 1.9, q);
    let k = 0;
    this.voice(bus, at, dur, t => {
      const u = t / dur;
      if (k++ % 24 === 0) { const f = from * Math.pow(to / from, u); bp.set('bp', f, q); bp2.set('bp', f * 1.9, q); }
      const e = u < peak ? Math.pow(u / peak, 2) : Math.pow((1 - u) / (1 - peak), 1.6);
      const x = this.noise();
      const s = (bp.run(x) * 2.4 + bp2.run(x)) * e;
      const pan = panFrom + (panTo - panFrom) * u;
      return [s * Math.min(1, 1 - pan), s * Math.min(1, 1 + pan)];
    }, { gain, rev });
  }
  riser(at, dur, o = {}) {
    const { gain = .22, f0 = 110, f1 = 880 } = o;
    const a = new Saw(), b = new Saw(.5), lp = new Biquad('lp', 500, 2), hp = new Biquad('hp', 300);
    let k = 0;
    this.voice('sfx', at, dur, t => {
      const u = t / dur;
      const f = f0 * Math.pow(f1 / f0, u * u);
      if (k++ % 24 === 0) { lp.set('lp', 300 + 7000 * u * u, 2); hp.set('hp', 200 + 3000 * u * u * u); }
      const trem = .7 + .3 * Math.sin(t * 2 * Math.PI * (4 + 20 * u * u));
      return (lp.run((a.run(f) + b.run(f * 1.01)) * .35) + hp.run(this.noise()) * .45) * u * u * trem;
    }, { gain, rev: .3 });
  }
  impact(at, o = {}) {
    const { gain = .85, size = 1, rev = .55, crunch = 1 } = o;
    const s = new Sine(), s2 = new Sine(), lp = new Biquad('lp', 2600), hp = new Biquad('hp', 1800);
    let k = 0;
    this.voice('sfx', at, 1.8 * size, t => {
      if (k++ % 48 === 0) lp.set('lp', 200 + 5200 * Math.exp(-t * 9));
      const boom = Math.tanh(s.run(34 + 90 * Math.exp(-t * 13)) * 2.4) * Math.exp(-t / (.42 * size));
      const knock = s2.run(110 * (1 + Math.exp(-t * 30))) * Math.exp(-t * 18);
      const crash = lp.run(this.noise()) * Math.exp(-t * 6 / size) * .9 * crunch;
      const spit = hp.run(this.noise()) * Math.exp(-t * 60) * .5 * crunch;
      return boom + knock * .6 + crash + spit;
    }, { gain, rev });
    this.kicks.push(at);
  }
  metal(at, o = {}) {
    const { gain = .3, f = 900, decay = .35, ratios = [1, 2.76, 5.4, 8.9], pan = .2, rev = .45, scrape = 0 } = o;
    const osc = ratios.map(() => new Sine());
    const bp = new Biquad('bp', f * 5, 6);
    this.voice('sfx', at, decay * 4, t => {
      let s = 0;
      ratios.forEach((r, i) => { s += osc[i].run(f * r) * Math.exp(-t / (decay / (1 + i * .7))) / (1 + i * .5); });
      if (scrape) s += bp.run(this.noise()) * Math.exp(-t / (decay * .6)) * scrape * 4;
      return s * Math.min(1, t * 2000);
    }, { gain, pan, rev });
  }
  shatter(at, o = {}) {
    const { gain = .3, count = 90, spread = 1.4, seed = 5 } = o;
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      const t0 = at + Math.pow(r(), 2.2) * spread;
      const f = 1400 + r() * 6400, s = new Sine(), decay = .012 + r() * .09;
      this.voice('sfx', t0, decay * 5, t => s.run(f) * Math.exp(-t / decay), { gain: gain * (1 - (t0 - at) / spread * .7) * (.25 + r() * .5), pan: r() * 1.8 - .9, rev: .4 });
    }
    const hp = new Biquad('hp', 2500);
    this.voice('sfx', at, .5, t => hp.run(this.noise()) * Math.exp(-t * 12), { gain: gain * 1.4, rev: .4 });
  }
  glitch(at, dur, o = {}) {
    const { gain = .22, seed = 11 } = o;
    const r = rng(seed + Math.round(at * 100));
    let t0 = 0;
    while (t0 < dur) {
      const len = .012 + r() * .05;
      const kind = Math.floor(r() * 4), f = 80 * Math.pow(2, r() * 6), q = new Square(), hold = 2 + Math.floor(r() * 40);
      let held = 0, k = 0;
      if (r() < .82) this.voice('sfx', at + t0, Math.min(len, dur - t0), () => {
        if (kind === 0) return q.run(f) * .7;
        if (kind === 1) { if (k++ % hold === 0) held = this.noise(); return held; }
        if (kind === 2) return Math.round(q.run(f * 4) * 3) / 3 * .6;
        return q.run(f * (1 + Math.floor(k++ / 200) * .25));
      }, { gain: gain * (.5 + r() * .7), pan: r() * 1.6 - .8 });
      t0 += len;
    }
  }
  zap(at, dur = .18, o = {}) {
    const { gain = .2, f = 220, pan = 0 } = o;
    const c = new Sine(), m = new Saw();
    this.voice('sfx', at, dur, t => c.run(f * (1 + t * 3), m.run(f * 7.3) * 6) * Math.exp(-t * 14) + (this.rand() < .02 ? this.noise() : 0), { gain, pan, rev: .2 });
  }
  // vinyl scratch: a vowelish buzz dragged back and forth
  scratch(at, o = {}) {
    const { gain = .28, moves = [[.09, 1], [.08, -1], [.14, 1]] } = o;
    const total = moves.reduce((a, m) => a + m[0], 0);
    const s = new Saw(), bp = new Biquad('bp', 900, 3);
    let k = 0;
    this.voice('sfx', at, total, t => {
      let acc = 0, i = 0;
      while (i < moves.length - 1 && t > acc + moves[i][0]) acc += moves[i++][0];
      const u = (t - acc) / moves[i][0];
      const speed = Math.sin(Math.PI * u) * moves[i][1];
      const f = 40 + Math.abs(speed) * 480;
      if (k++ % 24 === 0) bp.set('bp', 300 + Math.abs(speed) * 2600, 2.6);
      return bp.run(s.run(f) + this.noise() * .5) * Math.min(1, Math.abs(speed) * 2) * 2.4;
    }, { gain });
  }
  thud(at, o = {}) {
    const { gain = .6, f = 70 } = o;
    const s = new Sine(), lp = new Biquad('lp', 700);
    this.voice('sfx', at, .5, t => s.run(f * (1 + 1.4 * Math.exp(-t * 26))) * Math.exp(-t * 11) + lp.run(this.noise()) * Math.exp(-t * 24) * .8, { gain, rev: .25 });
  }
  tick(at, o = {}) {
    const { gain = .12, f = 2600, pan = 0 } = o;
    const s = new Sine();
    this.voice('sfx', at, .03, t => s.run(f) * Math.exp(-t * 260) + this.noise() * Math.exp(-t * 900) * .6, { gain, pan });
  }
  typing(at, n, cps = 48, o = {}) {
    for (let i = 0; i < n; i += 2) this.tick(at + i / cps, { gain: .05 + this.rand() * .03, f: 1800 + this.rand() * 1800, pan: -.4, ...o });
  }
  siren(at, dur, o = {}) {
    const { gain = .05, lo = 620, hi = 900, rate = .55, pan = -.5 } = o;
    const s = new Sine(), s2 = new Sine(), lp = new Biquad('lp', 1500);
    this.voice('amb', at, dur, t => {
      const f = lo + (hi - lo) * (.5 + .5 * Math.sin(t * 2 * Math.PI * rate));
      return lp.run(s.run(f) + s2.run(f * 2.01) * .25) * Math.sin(Math.PI * t / dur);
    }, { gain, pan, rev: .8 });
  }
  // wind, rain, room tone: filtered noise with a slow swell
  air(at, dur, o = {}) {
    const { gain = .08, f = 500, type = 'lp', q = .7, rate = .3, depth = .5, fade = .3, bus = 'amb' } = o;
    const a = new Biquad(type, f, q), b = new Biquad(type, f * 1.07, q);
    let k = 0;
    this.voice(bus, at, dur, t => {
      if (k++ % 96 === 0) { const m = 1 + depth * Math.sin(t * 2 * Math.PI * rate); a.set(type, f * m, q); b.set(type, f * 1.07 * (2 - m), q); }
      const e = Math.min(1, t / fade, (dur - t) / fade);
      return [a.run(this.noise()) * e, b.run(this.noise()) * e];
    }, { gain });
  }
  crackle(at, dur, o = {}) {
    const { gain = .1, density = .0012 } = o;
    const hp = new Biquad('hp', 1500);
    this.voice('amb', at, dur, () => hp.run(this.rand() < density ? this.noise() * 3 : this.noise() * .02), { gain });
  }
  drone(at, note, dur, o = {}) {
    const { gain = .1, a = .8, r = .8, cutoff = 420 } = o;
    const f = hz(note), x = new Saw(), y = new Saw(.4), z = new Sine(), lp = new Biquad('lp', cutoff, 1.2);
    let k = 0;
    this.voice('music', at, dur + r, t => {
      if (k++ % 96 === 0) lp.set('lp', cutoff * (1 + .35 * Math.sin(t * 1.7)), 1.2);
      return (lp.run(x.run(f * .996) + y.run(f * 1.004)) * .5 + z.run(f * .5) * .8) * adsr(t, dur, a, .5, .9, r);
    }, { gain, rev: .4 });
  }

  // ------------------------------------------------------------ master
  render(levels = {}) {
    const L = new Float32Array(this.n), R = new Float32Array(this.n);
    const lv = { drums: 1, bass: 1, music: 1, sfx: 1, amb: 1, ...levels };
    // sidechain: kicks and impacts duck the sustained parts
    const duck = new Float32Array(this.n).fill(1);
    for (const k of this.kicks) {
      const s = Math.round(k * SR);
      for (let i = 0; i < SR * .35 && s + i < this.n; i++) {
        const g = 1 - .55 * Math.exp(-i / (SR * .085));
        if (g < duck[s + i]) duck[s + i] = g;
      }
    }
    for (const name of ['drums', 'bass', 'music', 'sfx', 'amb']) {
      const [l, r] = this.buses[name];
      const ducked = name === 'music' || name === 'bass' || name === 'amb';
      for (let i = 0; i < this.n; i++) {
        const g = lv[name] * (ducked ? duck[i] : 1);
        L[i] += l[i] * g; R[i] += r[i] * g;
      }
    }
    const wet = reverb(this.buses.rev);
    const echo = pingpong(this.buses.echo, .375, .36);
    for (let i = 0; i < this.n; i++) {
      L[i] += wet[0][i] * .9 + echo[0][i] * .55;
      R[i] += wet[1][i] * .9 + echo[1][i] * .55;
    }
    return [L, R];
  }
}

function reverb([inL, inR]) {
  const n = inL.length;
  const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116], alls = [556, 441, 341, 225];
  const run = (input, spread) => {
    const out = new Float32Array(n);
    for (const len0 of combs) {
      const len = Math.round((len0 + spread) * SR / 44100), buf = new Float32Array(len);
      let p = 0, store = 0;
      for (let i = 0; i < n; i++) {
        const y = buf[p];
        store = y * .72 + store * .28;
        buf[p] = input[i] * .015 + store * .86;
        p = (p + 1) % len;
        out[i] += y;
      }
    }
    for (const len0 of alls) {
      const len = Math.round((len0 + spread) * SR / 44100), buf = new Float32Array(len);
      let p = 0;
      for (let i = 0; i < n; i++) {
        const b = buf[p], x = out[i];
        out[i] = b - x;
        buf[p] = x + b * .5;
        p = (p + 1) % len;
      }
    }
    const hp = new Biquad('hp', 180);
    for (let i = 0; i < n; i++) out[i] = hp.run(out[i]);
    return out;
  };
  return [run(inL, 0), run(inR, 23)];
}

function pingpong([inL, inR], time, fb) {
  const n = inL.length, d = Math.round(time * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = d; i < n; i++) {
    L[i] = (inL[i - d] + inR[i - d]) * .5 + R[i - d] * fb;
    R[i] = L[i - d] * fb;
  }
  return [L, R];
}

export function wav(L, R) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * 32767))), 44 + i * 4);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * 32767))), 46 + i * 4);
  }
  return buf;
}
