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
const bt = t => t / BEAT;                      // film seconds -> beats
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
const brass = (t, gain) => fx(loop('Epoch Orchestra Hits'), t, gain, { st: 6, dur: 1.5, fadeOut: .7, rev: .4 });
const whoosh = (t, gain = .5, o = {}) => hitOn(mv('Sweep Motion'), 1.1, t, gain, o);
const roar = (t, gain = .5, o = {}) => {
  fx(il('Animals/Dinosaur Growl'), t, gain, { st: -6, rev: .35, ...o });
  fx(mv('Tiger Roar'), t + .02, gain * .55, { st: -9, rev: .4, ...o });
};
const chirp = (t, st = 7, gain = .22) => fx(il('Foley/Squeeze Toy'), t, gain, { st, dur: .4, fadeOut: .12, rev: .25 });
const chime = (t, st = 0, gain = .4) => fx(mv('Bell-like thing'), t, gain, { st, rev: .55 });

// music beds. Times are film seconds; loops are stretched from their own tempo to the film's
const song = (file, t0, t1, gain, { beats = 16, bpm = 120, ...o } = {}) => stem(file, beats, bt(t0), bt(t1), gain, { bpm, ...o });
const drums = (a, b, g, o) => song(`${LOOPS}/13 Drummer/Duncan - Hit Factory.caf`, a, b, g, { beats: 32, fadeIn: .01, fadeOut: .03, rev: .04, ...o });
const bass = (a, b, g, o) => song(loop('Chase Scene Bass', '09 Disco Funk'), a, b, g, { beats: 8, bpm: 125, fadeIn: .01, fadeOut: .04, ...o });
const synth = (a, b, g, o) => song(loop('Action Synth', '02 Electro House'), a, b, g, { beats: 16, bpm: 128, fadeIn: .02, fadeOut: .08, ...o });
const march = (a, b, g, o) => song(loop('Marching Drum Topper', '02 Electro House'), a, b, g, { beats: 8, bpm: 128, fadeIn: .01, fadeOut: .03, ...o });
const horns = (a, b, g, o) => song(loop('Intrepid Brass'), a, b, g, { st: 5, beats: 16, bpm: 95, rev: .25, fadeOut: .15, ...o });
const piano = (a, b, g, o) => song(loop('Find Strength Piano'), a, b, g, { st: -2, beats: 52.6, rev: .3, ...o });
const sad = (n, a, b, g, o) => song(loop(`Longing Strings 0${n}`), a, b, g, { st: -5, beats: 23.4, rev: .4, fadeIn: .9, fadeOut: .8, ...o });
const choir = (a, b, g, o) => song(loop('City of Angeles Choir'), a, b, g, { beats: 10.666, rev: .45, fadeIn: .8, fadeOut: 1, ...o });
const pad = (a, b, g, o) => song(loop('Early Riser Layers 01', '07 Chillwave'), a, b, g, { beats: 9.6, rev: .4, fadeIn: 1, fadeOut: 1, ...o });
const strings = (a, b, g, o) => song(loop('City Nights Strings'), a, b, g, { beats: 16, bpm: 97, rev: .3, ...o });
const triumph = (a, b, g, o) => song(loop('Rise Up Strings and Brass'), a, b, g, { st: -2, beats: 16, bpm: 81, rev: .35, ...o });

// ================================================================ the cue sheet
let T;

// ---------- two friends above the city: piano, night air, Pip's little voice
T = at('rooftop');
piano(0, at('shadow') + .9, .72, { fadeIn: .4, fadeOut: .5 });
pad(0, at('shadow') + .6, .16);
amb(il('Ambience/Concrete Jungle'), 0, .16, { dur: at('snatch'), fadeIn: 1.5, fadeOut: .4 });
amb(mv('City Night Crowd'), 0, .08, { dur: at('snatch'), fadeIn: 1.5, fadeOut: .4 });
chirp(T + .5, 7); chirp(T + 1.9, 10, .16); chirp(T + 3.9, 12); chirp(T + 4.45, 9, .18);
chime(T + 3.9, 12, .18);
fx(il('Stingers/Ethereal Accents'), T + .1, .16);

// ---------- something crosses the moon
T = at('shadow');
put(MUSIC, load(mv('Drone Dark Suspense 1')), T + .3, { gain: .55, dur: at('snatch') + 2.15 - T - .3, fadeIn: .8, fadeOut: .05 });
whoosh(T + .75, .45, { st: -9, lp: 1600 });
fx(il('Booms/Booming Rumble'), T + .4, .35, { st: -3 });
chirp(T + 1.25, 3, .22);
roar(T + 2.05, .6);
brass(T + 2.05, .3);

// ---------- the snatch
T = at('snatch');
roar(T + .15, .5, { dur: 1.2, fadeOut: .4 });
whoosh(T + 1.2, .4, { st: -3, pan: -.6 });
whoosh(T + 1.9, .6, { st: 2 });
hitOn(il('Booms/Booming Reverse 02'), 1.82, T + 2.15, .45, { dur: 1.84 });
boom(T + 2.15, .95); brass(T + 2.15, .75);
fx(il('Foley/Door Vault Closing'), T + 2.15 - .42, .55, { rev: .3 });
chirp(T + 2.4, 14, .3); chirp(T + 2.75, 11, .24);
fx(mv('Heartbeat'), T + 2.35, .6, { from: .05, dur: .9, fadeOut: .2 });
whoosh(T + 3.4, .6, { st: -2, pan: .5 });
roar(T + 3.35, .35);
fx(il('Foley/Footsteps'), T + 3.76, .6, { from: .26, dur: .14, st: -4 });

// ---------- the light goes
T = at('blackout');
sad(1, T + .1, at('eyes') + .1, .55, { fadeIn: .5 });
fx(il('Machines/Electricty Surge'), T + .25, .5, { st: -7 });
for (let i = 0; i < 9; i++) fx(il('Booms/Slamming Metal Lid'), T + .45 + i * .3, .16 - i * .008, { st: -9 - i, pan: Math.sin(i * 2.4) * .7, lp: 1400 - i * 100, rev: .5 });
whoosh(T + .8, .3, { st: -7 });
chirp(T + 1.4, 5, .12); chirp(T + 2.6, 3, .07);
amb(il('Sci-Fi/Star Drive Rumble'), T, .07, { dur: 4.2, lp: 240 });

// ---------- the eyes and the title
T = at('eyes');
fx(mv('Heartbeat'), T, .95, { from: .05, dur: at('title') - T, rev: .05 });
hitOn(il('Booms/Booming Reverse 02'), 1.82, at('title') + .05, .45, { dur: 1.85 });
T = at('title');
boom(T + .08, .85); brass(T + .08, .7);
boom(T + .5, 1); brass(T + .5, .75);
hitOn(mv('Title Flange Sweep Hit'), 1.56, T + .5, .45);
fx(mv('Clank'), T + .78, .4, { st: 5 }); fx(mv('Clank'), T + .83, .35, { st: 9 });

// ---------- the leap: the drums arrive
T = at('leap');
drums(T + .5, at('grab') + 1.5, .85);
bass(T + .5, at('grab') + 1.5, .6);
synth(T + 1.5, at('canyon'), .28, { lp: 3500 });
whoosh(T + .55, .6); whoosh(T + 2.2, .5, { st: -3, pan: -.5 }); whoosh(T + 2.9, .5, { st: 3 });
hitOn(mv('Jet Fly By'), 1.83, T + 2.6, .2, { from: .6, dur: 2.4, fadeOut: .8 });

// ---------- down the Data Falls
T = at('canyon');
synth(T, T + 4.5, .46);
horns(T, T + 4.0, .42);
synth(T + 5.5, at('grab') + 1.5, .46);
horns(T + 5.5, at('grab') + 1.5, .5);
march(T + 2.0, T + 4.85, .3);
amb(il('Ambience/Big Waterfall'), T - .2, .24, { dur: 12.5, fadeIn: .5, fadeOut: 1 });
hitOn(il('Stingers/Electric Fly By 02'), 1.79, T + 1.2, .3, { dur: 3, fadeOut: 1 });
whoosh(T + 2.4, .36, { st: 4, pan: .6 }); whoosh(T + 3.6, .36, { st: 2, pan: -.6 });
roar(T + 3.9, .45);
hitOn(il('Booms/Booming Reverse 01'), 1.89, T + 4.85, .3, { from: .9, dur: 1.0 });
boom(T + 4.85, .9);
fx(mv('Clank'), T + 4.86, .55, { st: -7 }); fx(mv('Clank'), T + 4.97, .4, { st: -2, pan: -.5 }); fx(mv('Clank'), T + 5.12, .35, { st: 3, pan: .5 });
fx(il('Booms/Booming Rumble'), T + 4.9, .4);
whoosh(T + 5.45, .55, { st: 5 });

// ---------- almost
T = at('grab');
whoosh(T + .6, .5, { st: 3 });
fx(mv('Clank'), T + .95, .5, { st: 2 });
dip(T + .95, .35, .05, .3);
piano(T + 1.5, T + 3.0, .62, { fadeIn: .15, fadeOut: .25 });
sad(2, T + 1.5, T + 3.0, .3, { fadeIn: .3, fadeOut: .2 });
chirp(T + 1.55, 12, .26); chime(T + 2.2, 12, .42);
fx(il('Stingers/Ethereal Accents'), T + 2.1, .3);
roar(T + 2.85, .75); brass(T + 2.9, .55);
drums(T + 3.0, T + 3.85, .9);
bass(T + 3.0, T + 3.85, .7);
horns(T + 3.0, T + 3.85, .5);
whoosh(T + 3.9, .7, { st: -2 });
fx(mv('Cartoon Boing'), T + 3.88, .22, { st: -4 });
boom(T + 3.86, .55);

// ---------- thrown
T = at('fling');
whoosh(T + .3, .5, { st: 5, pan: -.4 }); whoosh(T + 1.0, .45, { st: 7, pan: .4 }); whoosh(T + 1.8, .55, { st: -4 });
fx(mv('Cartoon Tumble Down'), T + .15, .18, { st: 5 });
chirp(T + .35, 8, .18);
hitOn(il('Booms/Booming Reverse 01'), 1.89, at('whale') + .05, .3, { dur: 1.95, lp: 2500 });

// ---------- the leviathan: no drums, just size
T = at('whale');
piano(T + .2, at('coil'), .34, { fadeIn: .6 });
sad(1, T + .4, at('coil') + .2, .46);
choir(T + 1.9, at('coil') + .2, .5, { fadeIn: 1.6 });
amb(il('Sci-Fi/Star Drive Rumble'), T, .07, { dur: 5.6, lp: 240 });
fx(il('Stingers/Soft Pulsing Accent'), T + .7, .34, { rev: .6 });
fx(mv('Whale Sounds'), T + 1.2, .55, { rev: .55 });
fx(mv('Bell Transition'), T + 1.4, .4, { rev: .5 });
fx(mv('Whale Sounds'), T + 3.3, .42, { st: -4, rev: .65, dur: 2.6, fadeOut: 1 });
brass(T + 3.3, .22);
whoosh(T + 5.4, .55, { st: -2 });

// ---------- locked away
T = at('coil');
song(loop('Hard Ground Brass'), T, at('strike') + .4, .5, { st: 2, beats: 64, fadeIn: .1, fadeOut: .6, rev: .25 });
put(MUSIC, load(mv('Drone Dark Suspense 2')), T, { gain: .35, from: 1, dur: at('swarm') - T, fadeIn: .6, fadeOut: 1 });
whoosh(T + 1.3, .35, { st: -8, lp: 1500 });
for (let i = 0; i < 8; i++) fx(mv('Clank'), T + .7 + i * .24, .12 + i * .012, { st: -10 + i, pan: Math.sin(i * 2) * .5 });
boom(T + 2.8, 1); fx(il('Foley/Door Vault Closing'), T + 2.8 - .42, .8, { rev: .35 });
fx(il('Foley/Combination Lock Opening'), T + 2.9, .35, { from: 4.3, dur: .7 });
chime(T + 3.0, -5, .3);
chirp(T + 3.3, 3, .16);
roar(T + 3.45, .7); brass(T + 3.45, .4);

// ---------- one fist
T = at('strike');
fx(il('Foley/Footsteps'), T + .45, .6, { from: .26, dur: .16, st: -5 });
for (let i = 0; i < 4; i++) fx(il('Foley/Footsteps'), T + .64 + i * .11, .42, { from: .26, dur: .1, st: 5 });
drums(T + .5, T + 1.5, .8);
bass(T + .5, T + 1.5, .55);
whoosh(T + 1.4, .45, { st: 5 });
chime(T + 1.5, 12, .55); fx(mv('Clank'), T + 1.49, .25, { st: 12 });
dip(T + 1.5, .9, .6, .4);
whoosh(T + 2.0, .3, { st: -3 });
fx(mv('Ambient Hit'), T + 2.5, .6, { st: -9, lp: 700 });
fx(mv('Cartoon Boing'), T + 2.52, .14, { st: -5 });
roar(T + 2.65, .4, { st: -3 });

// ---------- two keyholes
T = at('lash');
fx(mv('Heartbeat'), T, .5, { from: .05, dur: 1.0 });
roar(T + .35, .6);
whoosh(T + 1.1, .6, { st: -4 });
boom(T + 1.2, 1.05); fx(il('Booms/Booming Rumble'), T + 1.2, .45);
whoosh(T + .85, .3, { st: 6 });
fx(mv('Heartbeat'), T + 1.9, .55, { from: .05, dur: 1.7 });
pad(T + 2.0, at('swarm') + .6, .2, { fadeIn: .5 });
chime(T + 2.75, 0, .4); chime(T + 2.95, 4, .4); chime(T + 3.15, 7, .55); chime(T + 3.15, 0, .35);
fx(il('Stingers/Gliss Arpeggios 01'), T + 3.72, .45, { from: .4, dur: 1.4, fadeOut: .5 });
fx(il('Stingers/Short Accent'), T + 3.72, .45);

// ---------- subagents: every doubling gets a higher note, and the band comes back
T = at('swarm');
drums(T + 1.0, at('found'), .86);
bass(T + 1.0, at('found'), .66);
synth(T + 2.5, at('found'), .4);
horns(T + 3.5, at('battle'), .4);
fx(il('Stingers/Electro Beep Accent 03'), T + .55, .3);
const rise = [0, 2, 3, 5, 7, 10, 12, 14, 15];
[1.0, 1.42, 1.8, 2.14, 2.45, 2.74, 3.0, 3.24, 3.46].forEach((t, i) => {
  fx(il('Sci-Fi/Computer Data 01'), T + t, .24 + i * .012, { st: rise[i], pan: (i % 2 ? .5 : -.5), dur: .35 });
  chirp(T + t, rise[i] - 2, .1);
});
for (let i = 0; i < 26; i++) fx(il('Foley/Footsteps'), T + 1.6 + i * .12, .1 + i * .004, { from: .26, dur: .08, st: 6 + (i % 7), pan: Math.sin(i * 2.1) * .8 });
fx(il('People/Arena Crowd Cheer'), T + 3.8, .2, { dur: 2.0, fadeIn: .5, fadeOut: .8, st: 7 });
roar(T + 2.7, .35);

// ---------- all over the thief
T = at('battle');
horns(T, at('found'), .52);
march(T, at('found'), .34);
fx(il('People/Arena Crowd Cheer'), T, .16, { dur: 3, fadeOut: 1, st: 8 });
roar(T + .35, .6);
boom(T + 1.55, .75); boom(T + 2.35, .75);
whoosh(T + 1.4, .5, { st: -5, pan: -.7 }); whoosh(T + 2.2, .5, { st: -5, pan: .7 });
for (let i = 0; i < 30; i++) fx(mv('Cartoon Boing'), T + 1.2 + i * .09, .05, { st: 8 + (i % 6) * 2, pan: Math.sin(i * 1.7) * .9, dur: .18 });
roar(T + 3.4, .5, { st: -2 });

// ---------- p and q
T = at('found');
strings(T, at('run'), .42, { fadeIn: .1 });
drums(T, T + 4.0, .35, { lp: 700 });
bass(T, T + 4.0, .45, { lp: 900 });
for (let i = 0; i < 30; i++) fx(il('Sci-Fi/Computer Data 03'), T + i * .06, .05 + i * .003, { st: (i % 12) + 3, pan: Math.sin(i * 2.9) * .8, dur: .1, hp: 900 });
chime(T + 1.25, 0, .65); brass(T + 1.25, .35);
chime(T + 1.75, 7, .65); brass(T + 1.75, .45);
fx(il('Stingers/Gliss Arpeggios 02'), T + 1.75, .35, { rev: .5 });
chirp(T + 2.0, 12, .22);
whoosh(T + 2.75, .5, { st: 3 });
fx(mv('Clank'), T + 3.25, .45, { st: 5 });
roar(T + 2.3, .3);

// ---------- the sprint
T = at('run');
drums(T, at('turn'), 1.0);
bass(T, at('turn'), .75);
synth(T, at('turn'), .55);
horns(T, at('turn'), .6);
march(T + 1.5, at('turn'), .45);
for (let i = 0; i < 22; i++) fx(il('Foley/Footsteps'), T + i * .125, .3, { from: .26, dur: .09, st: 3 + (i % 2) * 2, pan: (i % 2 ? .4 : -.4) });
roar(T + .55, .65);
boom(T + 1.55, .9);
for (let i = 0; i < 18; i++) fx(mv('Cartoon Boing'), T + 1.5 + i * .07, .06, { st: 7 + (i % 5) * 2, pan: Math.sin(i * 1.3) * .8, dur: .16 });
whoosh(T + 2.85, .6, { st: 2 });
hitOn(il('Booms/Booming Reverse 02'), 1.82, at('turn') + .05, .4, { from: .5, dur: 1.4 });

// ---------- together
T = at('turn');
fx(mv('Heartbeat'), T, .8, { from: .05, dur: 1.35, rev: .1 });
hitOn(il('Booms/Booming Reverse 01'), 1.89, T + 1.9, .6, { dur: 1.9 });
fx(mv('Clank'), T + .95, .6, { st: 3 }); fx(mv('Clank'), T + .96, .5, { st: 8 });
chime(T + .95, 0, .25); chime(T + .96, 7, .25);
fx(il('Foley/Combination Lock Opening'), T + 1.4, .6, { from: 4.3, dur: .5 });
chime(T + 1.9, 12, .5); chime(T + 1.9, 0, .5);
boom(T + 1.9, 1.2); brass(T + 1.9, .9);
fx(il('Booms/Synth Zap Impact'), T + 1.9, .55);

// ---------- it comes apart
T = at('shatter');
boom(T + .08, .9);
fx(il('Booms/Booming Rumble'), T, .65);
for (let i = 0; i < 16; i++) fx(mv('Clank'), T + .15 + i * .07 + (i % 3) * .02, .3 - i * .012, { st: -8 + (i * 5) % 17, pan: Math.sin(i * 2.2) * .9, rev: .4 });
roar(T + .2, .5, { st: -2, dur: 1.4, fadeOut: .7 });
triumph(T + .1, T + 2.5, .66, { fadeIn: .05, fadeOut: .9 });
choir(T + .1, T + 2.6, .45, { fadeIn: .1 });
fx(il('People/Arena Crowd Cheer'), T + .8, .24, { dur: 1.6, fadeIn: .2, fadeOut: .6, st: 6 });
sad(2, T + 2.1, at('catch') + .2, .5, { fadeIn: .4, fadeOut: .2 });
chirp(T + 1.8, 2, .2);
for (let i = 0; i < 6; i++) fx(il('Foley/Footsteps'), T + 2.15 + i * .19, .4, { from: .26, dur: .12, st: 3 });
whoosh(T + 3.5, .55);

// ---------- the long fall
T = at('catch');
sad(1, T, at('dawn') + .3, .55, { fadeIn: .2 });
amb(il('Ambience/Concrete Jungle'), T, .02, { dur: .1 });
whoosh(T + .6, .35, { st: 2 }); whoosh(T + 1.5, .4, { st: 4 }); whoosh(T + 2.4, .45, { st: 6 });
fx(mv('Heartbeat'), T + .9, .5, { from: .05, dur: 1.8, fadeOut: .2 });
chime(T + 2.75, 4, .35);
fx(il('Stingers/Soft Pulsing Accent'), T + 2.75, .4, { rev: .6 });
dip(T + 2.75, .5, .3, .8);
piano(T + 2.9, at('dawn') + 2.0, .55, { fadeIn: .4, fadeOut: .6 });

// ---------- light
T = at('dawn');
fx(mv('Whale Sounds'), T + .2, .5, { rev: .6 });
fx(mv('Ambient Hit'), T + .8, .3, { st: -5, lp: 900 });
choir(T + 1.0, at('home') + .3, .5, { fadeIn: 1.6 });
chirp(T + 1.75, 5, .18); chirp(T + 2.15, 9, .24); chirp(T + 2.55, 12, .3);
chime(T + 1.95, 7, .2);
hitOn(il('Booms/Booming Reverse 02'), 1.82, T + 2.75, .35, { dur: 1.84, lp: 3000 });
chime(T + 2.75, 12, .5); fx(mv('Bell Transition'), T + 2.75, .5, { rev: .5 });
fx(il('Stingers/Gliss Arpeggios 02'), T + 2.75, .42, { rev: .6 });
fx(mv('Ambient Hit'), T + 2.75, .5, { st: 2, rev: .4 });
triumph(T + 2.75, at('home') + 1.2, .7, { fadeIn: .05, fadeOut: 1.0 });

// ---------- morning
T = at('home');
const END = DURATION;
piano(T, END, .62, { fadeIn: .3, fadeOut: 2 });
strings(T + .2, END, .34, { lp: 3000, fadeOut: 2.2 });
choir(T + 1.6, END, .34, { fadeIn: 1.6, fadeOut: 2.2 });
pad(T, END, .16, { fadeOut: 2 });
amb(il('Ambience/Concrete Jungle'), T + .5, .1, { dur: END - T - .5, fadeOut: 2 });
for (let i = 0; i < 10; i++) fx(il('Sci-Fi/Computer Data 01'), T + .4 + i * .26, .06, { st: [3, 5, 7, 10, 12, 15, 17, 19, 22, 24][i], pan: Math.sin(i) * .6, rev: .6, dur: .3 });
chirp(T + 1.0, 10, .16); chirp(T + 2.3, 12, .26); chime(T + 2.3, 12, .2); chirp(T + 3.3, 9, .16);
fx(mv('Whale Sounds'), T + 3.6, .26, { rev: .65 });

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
  L[i] *= g * 1.1; R[i] *= g * 1.1;
}
const LOOK = 240;
let lim = 1;
const need = new Float32Array(N);
for (let i = 0; i < N; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); need[i] = a > .84 ? .84 / a : 1; }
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
