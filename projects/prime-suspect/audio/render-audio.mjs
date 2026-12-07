// The soundtrack: recorded loops and effects that ship with GarageBand and iMovie, arranged on the
// picture's own clock (src/timeline.js) and mixed here. Nothing is synthesised.
//   node audio/render-audio.mjs  ->  out/audio.wav
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BPM, DURATION, shot } from '../src/timeline.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000;
const BEAT = 60 / BPM;
const LOOPS = '/Library/Audio/Apple Loops/Apple';
const IMOVIE = '/Applications/iMovie.app/Contents/Resources';
const N = Math.ceil((DURATION + .1) * SR);

// ---------------------------------------------------------------- sources
const loop = (name, pack = '01 Hip Hop') => `${LOOPS}/${pack}/${name}.caf`;
const mv = name => `${IMOVIE}/iMovie Sound Effects/${name}.mp3`;
const il = name => `${IMOVIE}/iLife Sound Effects/${name}.caf`;

const cache = new Map();
// decode to stereo float, optionally pitched (semitones) and time-stretched (tempo ratio)
function load(file, { st = 0, tempo = 1 } = {}) {
  const key = `${file}|${st}|${tempo}`;
  if (cache.has(key)) return cache.get(key);
  if (!fs.existsSync(file)) throw new Error(`missing sound: ${file}\nInstall GarageBand (with its Apple Loops) and iMovie from the App Store.`);
  const p = Math.pow(2, st / 12);
  const filters = ['aresample=48000'];
  if (st) filters.push(`asetrate=${Math.round(SR * p)}`, 'aresample=48000');
  const t = tempo / p;
  if (Math.abs(t - 1) > 1e-3) filters.push(...(t < .5 ? ['atempo=.5', `atempo=${(t / .5).toFixed(5)}`] : [`atempo=${t.toFixed(5)}`]));
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-af', filters.join(','), '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 });
  const x = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  const n = x.length / 2;
  const L = new Float32Array(n), R = new Float32Array(n);
  let peak = 1e-6;
  for (let i = 0; i < n; i++) { L[i] = x[i * 2]; R[i] = x[i * 2 + 1]; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const norm = .8 / peak;                       // every source starts at the same ceiling
  for (let i = 0; i < n; i++) { L[i] *= norm; R[i] *= norm; }
  const clip = { L, R, n };
  cache.set(key, clip);
  return clip;
}

// ---------------------------------------------------------------- mixer
const bus = () => [new Float32Array(N), new Float32Array(N)];
const MUSIC = bus(), SFX = bus(), AMB = bus(), SEND = bus();
const duck = new Float32Array(N).fill(1);

class Low {
  constructor(f) { this.a = 1 - Math.exp(-2 * Math.PI * f / SR); this.y = 0; this.z = 0; }
  run(x) { this.y += this.a * (x - this.y); this.z += this.a * (this.y - this.z); return this.z; }
}

// Place a clip. at: seconds on the film clock. from: offset into the clip. dur: how long.
function put(dest, clip, at, o = {}) {
  const { gain = 1, pan = 0, from = 0, dur = null, fadeIn = .004, fadeOut = .03, lp = 0, hp = 0, rev = 0 } = o;
  const start = Math.round(at * SR);
  const off = Math.round(from * SR);
  const len = Math.min(dur === null ? clip.n - off : Math.round(dur * SR), clip.n - off);
  const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  const lpl = lp ? new Low(lp) : null, lpr = lp ? new Low(lp) : null;
  const hpl = hp ? new Low(hp) : null, hpr = hp ? new Low(hp) : null;
  const fi = Math.max(1, fadeIn * SR), fo = Math.max(1, fadeOut * SR);
  for (let i = 0; i < len; i++) {
    const j = start + i, k = off + i;
    let l = clip.L[k], r = clip.R[k];
    if (lpl) { l = lpl.run(l); r = lpr.run(r); }
    if (hpl) { l -= hpl.run(l); r -= hpr.run(r); }
    if (j < 0 || j >= N) continue;
    const env = Math.min(1, i / fi) * Math.min(1, (len - i) / fo);
    l *= gl * env; r *= gr * env;
    dest[0][j] += l; dest[1][j] += r;
    if (rev) { SEND[0][j] += l * rev; SEND[1][j] += r * rev; }
  }
}

// a bar-aligned loop: plays between two film beats, restarting every `beats` from its anchor downbeat
function stem(file, beats, a, b, gain, o = {}) {
  const { st = 0, bpm = 97, fadeIn = .08, fadeOut = .25, lp = 0, hp = 0, rev = .06, pan = 0, anchor = a } = o;
  const clip = load(file, { st, tempo: BPM / bpm });
  const len = beats * BEAT;
  const t0 = a * BEAT, t1 = b * BEAT;
  for (let s = anchor * BEAT; s < t1 - .02; s += len) {
    const from = Math.max(0, t0 - s), to = Math.min(len, t1 - s);
    if (to - from <= 0) continue;
    const first = s + from <= t0 + .001, last = s + to >= t1 - .001;
    put(MUSIC, clip, s + from, { gain, pan, from, dur: to - from, fadeIn: first ? fadeIn : .012, fadeOut: last ? fadeOut : .012, lp, hp, rev });
  }
}
const cn = (part, a, b, gain, o) => stem(loop(`City Nights ${part}`), 16, a, b, gain, o);

// push the music down briefly so a big hit reads
function dip(t, amount = .55, hold = .12, release = .5) {
  const a = Math.round(t * SR), h = Math.round(hold * SR), r = Math.round(release * SR);
  for (let i = -480; i < h + r; i++) {
    const j = a + i;
    if (j < 0 || j >= N) continue;
    const k = i < 0 ? (i + 480) / 480 : i < h ? 1 : 1 - (i - h) / r;
    duck[j] = Math.min(duck[j], 1 - amount * k);
  }
}

const at = id => shot(id).t0;
const beatOf = id => shot(id).beat;
// an effect starting at film time t
const fx = (file, t, gain, o = {}) => put(SFX, load(file, { st: o.st || 0 }), t, { gain, rev: .12, ...o });
const amb = (file, t, gain, o = {}) => put(AMB, load(file), t, { gain, fadeIn: 1, fadeOut: 1, ...o });
// an effect whose loudest instant (at `peak` seconds into the file) lands on t
const hitOn = (file, peak, t, gain, o = {}) => fx(file, t - (peak - (o.from || 0)) / Math.pow(2, (o.st || 0) / 12), gain, o);
const boom = (t, gain = 1) => {
  fx(il('Booms/Alien Impact'), t, .85 * gain, { rev: .3, dur: 3.2, fadeOut: 1.4 });
  fx(il('Booms/Slamming Metal Lid'), t, .45 * gain, { st: -5 });
  fx(mv('Ambient Hit'), t - .02, .5 * gain, { st: -7, lp: 900 });
  dip(t, .7 * Math.min(1, gain), .16, .7);
};
const brassHit = (t, gain) => fx(loop('Epoch Orchestra Hits'), t, gain, { st: 6, dur: 1.5, fadeOut: .7, rev: .4 });
const whoosh = (t, gain = .5, o = {}) => hitOn(mv('Sweep Motion'), 1.1, t, gain, o);
const choir = (a, b, gain, o = {}) => stem(loop('City of Angeles Choir'), 8, a, b, gain, { bpm: 90, rev: .45, fadeIn: .8, fadeOut: 1, ...o });
const longing = (n, a, b, gain, o = {}) => stem(loop(`Longing Strings 0${n}`), 16, a, b, gain, { st: -5, bpm: 82, rev: .35, fadeIn: .9, fadeOut: .8, ...o });
const piano = (a, b, gain, o = {}) => stem(loop('Find Strength Piano'), 42.667, a, b, gain, { st: -2, bpm: 96 * 73 / 72, rev: .3, ...o });

// ================================================================ the cue sheet
let T, B;

// ---------- the city at night
T = at('overlook'); B = beatOf('overlook');
cn('Electric Piano', B, beatOf('eyes'), .42, { lp: 2400, fadeIn: 3, rev: .25 });
cn('Strings', B + 4, beatOf('eyes'), .2, { fadeIn: 2.5, anchor: B });
amb(il('Ambience/Concrete Jungle'), 0, .2, { dur: at('eyes'), fadeIn: 2, fadeOut: .3 });
amb(mv('City Night Crowd'), 0, .1, { dur: at('eyes'), fadeIn: 2, fadeOut: .3 });
for (let i = 0; i < 20; i++) fx(il('Sci-Fi/Computer Data 01'), T + .9 + i * .045, .035, { hp: 2000, dur: .05 });
fx(il('Stingers/Soft Pulsing Accent'), T + 5.0, .18, { st: 3 });

// ---------- the rumour takes the screens
T = at('rumor');
cn('Bass', beatOf('rumor'), beatOf('eyes'), .3, { lp: 500, fadeIn: 1 });
put(MUSIC, load(mv('Drone Dark Suspense 1')), T, { gain: .38, dur: at('title') - T, fadeIn: 2, fadeOut: .05 });
for (let i = 0; i < 16; i++) {
  const t = T + .35 + (i / 16) * 2.1;
  fx(il('Sci-Fi/Computer Data 03'), t, .12 + i * .012, { st: i - 6, pan: Math.sin(i * 2.3) * .7, dur: .3 });
  if (i % 3 === 0) fx(il('Stingers/Electro Beep Accent 03'), t, .14 + i * .008, { st: i / 3, pan: Math.cos(i) * .5, dur: .6 });
}
fx(il('Sci-Fi/Alarm'), T + 1.6, .1, { dur: 1.9, fadeIn: 1, fadeOut: .5, lp: 3000 });
fx(il('Stingers/Electro Static Accent 01'), T + 2.5, .25, { dur: 1.1 });

// ---------- the eyes: everything stops but his heart
T = at('eyes');
fx(mv('Heartbeat'), T, .9, { from: .05, dur: at('title') - T, rev: .05 });
hitOn(il('Booms/Booming Reverse 02'), 1.82, at('title'), .45, { dur: 1.85 });

// ---------- title
T = at('title');
boom(T + .08, .8); brassHit(T + .08, .7);
boom(T + .33, 1); brassHit(T + .33, .75);
hitOn(mv('Title Flange Sweep Hit'), 1.56, T + .33, .5);

// ---------- the leap: the drums arrive
T = at('dive'); B = beatOf('dive');
cn('Beat', B, beatOf('falls'), .92);
cn('Bass', B, beatOf('falls'), .75);
cn('Brass 01', B + 4, beatOf('falls'), .46, { anchor: B });
whoosh(T + .6, .6); whoosh(T + 2.6, .55, { st: -3, pan: -.5 });
hitOn(mv('Jet Fly By'), 1.83, T + 3.1, .22, { from: .6, dur: 3, fadeOut: 1 });
fx(il('Stingers/Electro Static Accent 03'), T + 2.5, .16, { dur: .5 });
whoosh(T + 4.75, .55);

// ---------- the Data Falls: wide open
T = at('falls'); B = beatOf('falls');
cn('Beat', B, B + 11, .78, { fadeOut: .5 });
cn('Bass', B, B + 11, .66, { fadeOut: .5 });
cn('Electric Piano', B, B + 12, .5);
cn('Trumpet Lead', B + 4, B + 12, .42, { anchor: B, rev: .3, fadeOut: .8 });
cn('Strings', B + 4, B + 12, .36, { anchor: B, rev: .25, fadeOut: .8 });
choir(B + 4, B + 12, .34);
amb(il('Ambience/Big Waterfall'), T - .3, .36, { dur: 8, fadeIn: .8, fadeOut: .9 });
fx(il('Stingers/Ethereal Accents'), T + 1.5, .34);
whoosh(T + 1.45, .35);
hitOn(il('Stingers/Electric Fly By 02'), 1.79, T + 5.3, .34, { dur: 3.4, fadeOut: 1.2 });
whoosh(T + 6.9, .65, { st: -2 });
hitOn(il('Booms/Booming Reverse 01'), 1.89, at('leviathan') + .05, .24, { dur: 1.95, lp: 2500 });

// ---------- the leviathan: no drums, just size
T = at('leviathan'); B = beatOf('leviathan');
amb(il('Sci-Fi/Star Drive Rumble'), T, .08, { dur: 8, lp: 240 });
piano(B, beatOf('arrive'), .32, { fadeIn: .6 });
longing(1, B, beatOf('arrive'), .42);
longing(2, B + 5, beatOf('arrive'), .36, { anchor: B });
choir(B + 5, beatOf('arrive'), .44, { fadeIn: 2.4 });
fx(il('Stingers/Soft Pulsing Accent'), T + .8, .32, { rev: .6 });
fx(mv('Whale Sounds'), T + 1.1, .55, { rev: .55 });
fx(mv('Bell Transition'), T + 2.0, .5, { rev: .5 });
fx(mv('Whale Sounds'), T + 4.7, .42, { st: -4, rev: .65, dur: 3.6, fadeOut: 1 });
whoosh(T + 4.4, .18, { st: -9, lp: 900 });
fx(il('Stingers/Gliss Arpeggios 02'), T + 5.6, .14, { rev: .6 });

// ---------- arrival
T = at('arrive'); B = beatOf('arrive');
cn('Strings', B, beatOf('swarm'), .48);
cn('Bass', B + 2, beatOf('swarm'), .42, { anchor: B, lp: 700 });
whoosh(T + .7, .3);
fx(il('Booms/Slamming Metal Lid'), T + .78, .38, { st: -8, lp: 1400 });
fx(mv('Ambient Hit'), T + .78, .42, { st: -5 });

// ---------- subagents: every doubling gets a higher note
T = at('swarm'); B = beatOf('swarm');
cn('Beat', B, beatOf('impact'), .74, { fadeIn: .02, fadeOut: .03 });
cn('Bass', B, beatOf('impact'), .64, { fadeOut: .03 });
cn('Electric Piano', B + 2, beatOf('impact'), .42, { anchor: B });
cn('Brass 02', B + 6, beatOf('impact'), .5, { anchor: B, fadeOut: .03 });
cn('Strings', B + 6, beatOf('impact'), .3, { anchor: B, fadeOut: .03 });
fx(il('Stingers/Electro Beep Accent 03'), T + .62, .3);
const rise = [0, 2, 3, 5, 7, 10, 12, 14, 15];
[1.0, 1.42, 1.8, 2.14, 2.45, 2.74, 3.0, 3.24, 3.46].forEach((t, i) => {
  fx(il('Sci-Fi/Computer Data 01'), T + t, .22 + i * .012, { st: rise[i], pan: (i % 2 ? .5 : -.5), dur: .35 });
  fx(mv('Golf Putt in Cup'), T + t, .13, { st: rise[i] - 5, from: 1.12, dur: .2 });
});
for (let i = 0; i < 34; i++) fx(il('Sci-Fi/Computer Data 03'), T + 3.6 + i * .09, .05 + i * .002, { st: (i * 5) % 12, pan: Math.sin(i * 1.7) * .8, dur: .12, hp: 900 });
hitOn(il('Booms/Booming Reverse 02'), 1.82, at('impact') + .62, .6, { dur: 1.84 });

// ---------- all at once
T = at('impact');
boom(T + .62, 1.15); brassHit(T + .62, .85);
fx(il('Booms/Synth Zap Impact'), T + .62, .6);
fx(il('Booms/Slamming Metal Lid'), T + .62, .7, { st: 2 });
whoosh(T + .55, .45, { st: 4 });

// ---------- open, and what is behind it
T = at('split'); B = beatOf('split');
stem(loop('Rise Up Strings and Brass'), 16, B, B + 4, .62, { st: -2, bpm: 81, rev: .3, fadeOut: 1.4 });
fx(il('Booms/Booming Rumble'), T - .1, .6);
fx(il('Booms/Slamming Metal Lid'), T + .56, .3, { st: 5 });
fx(il('Booms/Slamming Metal Lid'), T + .78, .3, { st: 8 });
fx(il('People/Arena Crowd Cheer'), T + .7, .22, { dur: 1.9, fadeIn: .2, fadeOut: 1, st: 5 });
put(MUSIC, load(mv('Drone Dark Suspense 2')), T + 1.4, { gain: .5, from: 1, dur: at('tink') - T - 1.4, fadeIn: 1.8, fadeOut: .1 });

// ---------- the big one
T = at('colossus');
brassHit(T + .02, .75); boom(T + .02, .6);
brassHit(T + 1.875, .55);
fx(il('Animals/Brontosaurus Wail'), T + .9, .3, { st: -9, rev: .6 });
fx(il('Booms/Booming Rumble'), T + 1.6, .4, { st: -5 });
cn('Bass', beatOf('colossus'), beatOf('tink'), .34, { lp: 220 });

// ---------- tink
T = at('tink');
for (let i = 0; i < 5; i++) fx(il('Foley/Footsteps'), T + i * .11, .45, { from: .26, dur: .1, st: 5 });
whoosh(T + .86, .45, { st: 5 });
fx(mv('Bell-like thing'), T + .9, .5, { st: 12, dur: .9, fadeOut: .5, rev: .45 });
fx(mv('Clank'), T + .89, .22, { st: 12 });
fx(mv('Clank'), T + 1.27, .55, { st: -3 });
fx(mv('Ambient Hit'), T + 2.12, .62, { st: -9, lp: 700 });
fx(mv('Cartoon Boing'), T + 2.14, .16, { st: -5 });

// ---------- /rewind, then everyone
T = at('rewind'); B = beatOf('rewind');
fx(il('Machines/Tape Rewinding 03'), T, .75, { dur: 1.38, rev: .05 });
fx(il('Machines/Tape Rewinding 02'), T + .1, .4);
fx(il('Stingers/Short Accent'), T + 1.36, .45);
cn('Beat', B + 2.8, B + 4.32, .7, { anchor: B + 2, fadeOut: .02 });
cn('Bass', B + 2.8, B + 4.32, .7, { anchor: B + 2, fadeOut: .02 });
for (let i = 0; i < 44; i++) fx(il('Foley/Footsteps'), T + 1.7 + i * .022 + (i % 5) * .006, .1 + i * .004, { from: .26, dur: .09, st: 3 + (i % 7), pan: Math.sin(i * 2.1) * .8 });
hitOn(il('Booms/Booming Reverse 01'), 1.89, T + 2.7, .36, { from: .9, dur: 1.0 });
fx(mv('Bell-like thing'), T + 2.7, .9, { st: 5, rev: .6 });
fx(mv('Clank'), T + 2.7, .6, { st: 4 });
boom(T + 2.7, .75);
fx(mv('Cartoon Tumble Down'), T + 2.86, .4);

// ---------- still standing
T = at('standing');
amb(mv('Clock Tick'), T + .7, .22, { dur: 1.8, fadeIn: .1 });
fx(mv('Clank'), T + .22, .3, { st: 9 });
fx(il('Foley/Door Vault Closing'), T + .52, .6, { from: .3, dur: 1.8, fadeOut: 1.2, rev: .35 });
cn('Electric Piano', beatOf('standing') + 1, beatOf('lattice'), .22, { lp: 1500, anchor: beatOf('standing') });

// ---------- the new lock
T = at('lattice'); B = beatOf('lattice');
stem(loop('Evolving Space Synth', '07 Chillwave'), 16, B, beatOf('thinking'), .42, { st: -5, bpm: 100, rev: .4, fadeIn: 1.2 });
stem(loop('Pumping Layers Vox', '07 Chillwave'), 8, B + 2, beatOf('thinking'), .2, { bpm: 100, rev: .5, fadeIn: 1.5, anchor: B });
for (let i = 0; i < 7; i++) fx(il('Foley/Footsteps'), T + .6 + i * .28, .24, { from: .26, dur: .16, st: 2, rev: .4 });
fx(il('Stingers/Gliss Arpeggios 02'), T + 3.2, .5, { rev: .55 });
fx(il('Stingers/Ethereal Accents'), T + 3.2, .45, { rev: .5 });
fx(mv('Bell-like thing'), T + 3.2, .22, { st: 7, rev: .7 });

// ---------- extended thinking
T = at('thinking'); B = beatOf('thinking');
stem(loop('Cosmic Bell Layers 01', '07 Chillwave'), 8, B, B + 5, .42, { st: 3, bpm: 100, rev: .35, fadeIn: .3 });
stem(loop('Cosmic Bell Layers 02', '07 Chillwave'), 8, B + 3, B + 11, .4, { st: 3, bpm: 100, rev: .4, anchor: B, fadeOut: 1 });
cn('Bass', B, B + 8, .3, { lp: 300, fadeIn: 1, fadeOut: 1 });
for (let i = 0; i < 38; i++) {
  const t = .35 + Math.pow(i / 38, .8) * 2.8;
  fx(il(i % 2 ? 'Sci-Fi/Computer Data 01' : 'Sci-Fi/Computer Data 03'), T + t, .05 + (i % 5) * .012, { st: [0, 3, 7, 10, 12, 15][i % 6], pan: Math.sin(i * 2.9) * .8, dur: .14, rev: .4 });
}
fx(il('Stingers/Soft Pulsing Accent'), T + 2.0, .4, { st: 7 });
hitOn(il('Booms/Booming Reverse 02'), 1.82, T + 3.3, .3, { from: .6, dur: 1.25 });
fx(il('Sci-Fi/Star Drive Engaged'), T + 3.2, .34, { rev: .5 });
amb(il('Sci-Fi/Star Drive Rumble'), T + 3.3, .15, { dur: 3.6, lp: 500 });
choir(B + 5, beatOf('sealed'), .46, { fadeIn: 2 });
longing(1, B + 5, beatOf('sealed'), .3);

// ---------- not named
T = at('sealed'); B = beatOf('sealed');
fx(il('Textures/Mystery Accents 01'), T - .15, .42, { dur: 3.3, fadeOut: .6 });
fx(mv('Heartbeat'), T, .4, { from: .05, dur: 3.1 });
cn('Electric Piano', B, beatOf('beacon'), .3, { lp: 1800 });
amb(il('Ambience/Concrete Jungle'), T, .14, { dur: at('fork') - T, fadeIn: .4 });
fx(il('Stingers/Soft Pulsing Accent'), T + 2.4, .22, { st: 5 });

// ---------- the warning
T = at('beacon'); B = beatOf('beacon');
fx(il('Machines/Electricty Surge'), T, .5);
fx(il('Booms/Slamming Metal Lid'), T + .4, .28, { st: -4 });
cn('Brass 01', B, beatOf('fork'), .44, { rev: .35 });
cn('Strings', B, beatOf('fork'), .46, { rev: .3 });
brassHit(T + .4, .4);
hitOn(il('Booms/Booming Reverse 01'), 1.89, at('fork') + .05, .28, { from: .6, dur: 1.35 });

// ---------- three alarms, three agents
T = at('fork'); B = beatOf('fork');
for (let i = 0; i < 3; i++) fx(il('Stingers/Electro Beep Accent 03'), T + .08 + i * .16, .36, { st: i * 3, pan: (i - 1) * .7, dur: .5 });
fx(il('Sci-Fi/Alarm'), T, .1, { dur: 1.5, fadeOut: .6 });
fx(il('Booms/Synth Zap Impact'), T + .78, .45, { st: 4 });
fx(il('Stingers/Gliss Arpeggios 01'), T + .66, .3, { from: .4, dur: 1.4, fadeOut: .5 });
for (let i = 0; i < 3; i++) whoosh(T + 1.58 + i * .06, .34, { st: i * 3 - 1, pan: (i - 1) * .8 });
cn('Beat', B + 2, beatOf('rockets'), .75);
cn('Bass', B + 2, beatOf('rockets'), .7);

// ---------- computer use
T = at('rockets'); B = beatOf('rockets');
cn('Beat', B, beatOf('impostor'), .82);
cn('Bass', B, beatOf('impostor'), .72);
cn('Brass 01', B, beatOf('impostor'), .42);
cn('Trumpet Lead', B + 4, beatOf('impostor'), .32, { anchor: B, rev: .25 });
fx(mv('Jet Fly By'), T, .3, { from: 1.2, dur: 2.2, fadeOut: .9 });
fx(il('Stingers/Short Accent'), T + .78, .2, { st: 5 });
whoosh(T + 1.7, .24, { st: 7 });
hitOn(il('Foley/Camera Shutter'), .44, T + 2.35, .9, { from: .38, rev: .05 });
dip(T + 2.35, .45, .1, .4);
fx(il('Stingers/Gliss Arpeggios 01'), T + 2.4, .34, { from: 1.2, dur: 1.6, fadeOut: .6 });
fx(il('Booms/Synth Zap Impact'), T + 2.42, .3, { st: 7 });

// ---------- grep
T = at('impostor'); B = beatOf('impostor');
cn('Beat', B, beatOf('vault'), .78);
cn('Bass', B, beatOf('vault'), .74);
cn('Electric Piano', B, beatOf('vault'), .42);
fx(il('Stingers/Electronic Scanner'), T + .15, .26, { dur: 1.75, fadeOut: .2 });
fx(il('Stingers/Electro Beep Accent 01'), T + 1.95, .36, { dur: .5, fadeOut: .2 });
fx(il('Textures/Suspense Accents 01'), T + 2.02, .45);
whoosh(T + 2.9, .5, { st: 3 });
fx(il('Booms/Synth Zap Impact'), T + 2.95, .55, { st: -3 });
fx(mv('Cartoon Boing'), T + 2.98, .3, { st: 4 });

// ---------- memory
T = at('vault'); B = beatOf('vault');
cn('Beat', B, beatOf('merge'), .62);
cn('Bass', B, beatOf('merge'), .7);
cn('Strings', B, beatOf('merge'), .5);
fx(il('Stingers/Electro Beep Accent 03'), T + .3, .24, { st: 7 });
fx(il('Animals/Dinosaur Growl'), T + .4, .32, { st: -5, rev: .4 });
for (let i = 0; i < 6; i++) fx(il('Foley/Footsteps'), T + .55 + i * .15, .35, { from: .26, dur: .12, st: 4 });
whoosh(T + 2.35, .36, { st: 2 });
hitOn(il('Foley/Door Vault Closing'), .42, T + 2.45, .85, { rev: .3 });
dip(T + 2.45, .55, .12, .5);
fx(il('Foley/Combination Lock Opening'), T + 2.55, .3, { from: 4.3, dur: 1.1 });

// ---------- home
T = at('merge'); B = beatOf('merge');
cn('Violin Lead', B, beatOf('finale') + 4, .36, { rev: .4, fadeOut: 1.2 });
cn('Strings', B, beatOf('finale'), .4);
cn('Beat', B, B + 2.3, .5, { fadeOut: .4 });
for (let i = 0; i < 3; i++) {
  whoosh(T + .8 + i * .07, .24, { st: i * 4, pan: (i - 1) * .7 });
  fx(il('Stingers/Soft Pulsing Accent'), T + .95 + i * .06, .2, { st: [0, 3, 7][i], pan: (i - 1) * .6 });
}
fx(il('Stingers/Ethereal Accents'), T + 1.45, .55, { rev: .55 });
fx(mv('Ambient Hit'), T + 1.45, .35, { st: 2, rev: .4 });

// ---------- morning
T = at('finale'); B = beatOf('finale');
const END = B + 12;
piano(B, END, .56, { fadeIn: .1, fadeOut: 2 });
cn('Strings', B, END, .3, { lp: 3000, fadeOut: 2 });
longing(1, B + 3, END, .3, { fadeOut: 2 });
choir(B + 6, END, .36, { fadeIn: 2, fadeOut: 2 });
amb(il('Ambience/Concrete Jungle'), T, .1, { dur: 7.4, fadeOut: 2 });
for (let i = 0; i < 8; i++) fx(il('Sci-Fi/Computer Data 01'), T + .5 + i * .24, .07, { st: [3, 5, 7, 10, 12, 15, 17, 19][i], pan: Math.sin(i) * .6, rev: .6, dur: .3 });
fx(mv('Whale Sounds'), T + 1.6, .36, { rev: .65 });
fx(il('Stingers/Gliss Arpeggios 02'), T + 5.35, .26, { rev: .6 });
fx(mv('Bell Transition'), T + 5.4, .3, { rev: .5 });

// ================================================================ master
// Freeverb-style tail for the send bus
function reverb(input) {
  const out = bus();
  const tune = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(v => Math.round(v * SR / 44100));
  const ap = [556, 441, 341, 225].map(v => Math.round(v * SR / 44100));
  input.forEach((x, ch) => {
    const y = out[ch];
    for (const d of tune) {
      const len = d + ch * 25, buf = new Float32Array(len);
      let p = 0, store = 0;
      for (let i = 0; i < N; i++) {
        const v = buf[p];
        store = v * .72 + store * .28;
        buf[p] = x[i] * .05 + store * .86;
        y[i] += v;
        if (++p === len) p = 0;
      }
    }
    for (const d of ap) {
      const len = d + ch * 25, buf = new Float32Array(len);
      let p = 0;
      for (let i = 0; i < N; i++) {
        const v = buf[p];
        buf[p] = y[i] + v * .5;
        y[i] = v - y[i];
        if (++p === len) p = 0;
      }
    }
  });
  return out;
}

const tail = reverb(SEND);
const L = new Float32Array(N), R = new Float32Array(N);
for (let i = 0; i < N; i++) {
  L[i] = MUSIC[0][i] * duck[i] * .8 + SFX[0][i] * .9 + AMB[0][i] * .8 + tail[0][i] * .5;
  R[i] = MUSIC[1][i] * duck[i] * .8 + SFX[1][i] * .9 + AMB[1][i] * .8 + tail[1][i] * .5;
}
// take out the sub-sonic rumble that only eats headroom
for (const ch of [L, R]) {
  const k = Math.exp(-2 * Math.PI * 34 / SR);
  let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
  for (let i = 0; i < N; i++) {
    const a = ch[i];
    y1 = k * (y1 + a - x1); x1 = a;
    y2 = k * (y2 + y1 - x2); x2 = y1;
    ch[i] = y2;
  }
}
// glue: a gentle bus compressor, then a limiter that never lets a peak through
let env = 0;
const rel = Math.exp(-1 / (.18 * SR)), att = Math.exp(-1 / (.008 * SR));
for (let i = 0; i < N; i++) {
  const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
  env = a > env ? a + (env - a) * att : a + (env - a) * rel;
  const g = env > .42 ? Math.pow(env / .42, -.45) : 1;
  L[i] *= g * 1.3; R[i] *= g * 1.3;
}
const LOOK = 240;
let lim = 1;
const need = new Float32Array(N);
for (let i = 0; i < N; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); need[i] = a > .89 ? .89 / a : 1; }
for (let i = 0; i < N; i++) {
  let m = need[i];
  for (let k = 8; k < LOOK; k += 8) if (i + k < N) m = Math.min(m, need[i + k]);
  lim = m < lim ? m : lim + (m - lim) * .0008;
  const fade = Math.min(1, i / (.05 * SR)) * Math.min(1, Math.max(0, DURATION - i / SR) / .5);
  L[i] = Math.max(-.97, Math.min(.97, L[i] * lim)) * fade;
  R[i] = Math.max(-.97, Math.min(.97, R[i] * lim)) * fade;
}

const frames = Math.round(DURATION * SR);
const wav = Buffer.alloc(44 + frames * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + frames * 4, 4); wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24);
wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(frames * 4, 40);
for (let i = 0; i < frames; i++) {
  wav.writeInt16LE(Math.round(L[i] * 32767), 44 + i * 4);
  wav.writeInt16LE(Math.round(R[i] * 32767), 46 + i * 4);
}
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'out', 'audio.wav'), wav);
console.log(`wrote out/audio.wav  ${DURATION.toFixed(2)}s  from ${cache.size} recorded sources`);
