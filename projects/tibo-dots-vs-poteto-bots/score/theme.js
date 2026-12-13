// The main theme of THE LAST SPARK and its harmony.
// A 4-bar hook in D yo (D E G A B — the bright pentatonic): bar 1 climbs D-E-G to a long A (the
// summit), bar 2 tumbles B-A-G down to an open E (a question), bar 3 climbs again and LEAPS the
// octave to D6 (the Spark), bar 4 tumbles home to D. The in / miyako-bushi form (D Eb G A Bb) is
// the same contour with E→Eb and B→Bb: the rivalry and the crab.
// Notes are [beat, lengthInBeats, midi]; beat 0 = the downbeat of bar 1.
export const NN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const m = (s) => { const r = /^([A-G])(#|b)?(-?\d)$/.exec(s); return 12 * (+r[3] + 1) + NN[r[1]] + (r[2] === '#' ? 1 : r[2] === 'b' ? -1 : 0); };

export const THEME = [
  // bar 1
  [0, 1, 74], [1, 0.5, 76], [1.5, 0.5, 79], [2, 2, 81],
  // bar 2
  [4, 0.5, 83], [4.5, 0.5, 81], [5, 1, 79], [6, 2, 76],
  // bar 3
  [8, 1, 74], [9, 0.5, 76], [9.5, 0.5, 79], [10, 1, 81], [11, 1, 86],
  // bar 4
  [12, 0.5, 83], [12.5, 0.5, 81], [13, 0.5, 79], [13.5, 0.5, 76], [14, 2, 74],
];
// yo → in (miyako-bushi): E→Eb, B→Bb
export const toIn = (midi) => { const pc = ((midi % 12) + 12) % 12; return pc === 4 || pc === 11 ? midi - 1 : midi; };
export const YO = [0, 2, 5, 7, 9];   // D E G A B (relative to D)
export const IN = [0, 1, 5, 7, 8];   // D Eb G A Bb
// pentatonic scale notes (midi) within [lo, hi], root D
export function scaleNotes(lo, hi, mode = 'yo') {
  const S = mode === 'in' ? IN : YO, out = [];
  for (let n = lo; n <= hi; n++) if (S.includes((((n - 2) % 12) + 12) % 12)) out.push(n);
  return out;
}
// step a scale degree: the note `k` scale steps above midi (midi must be in the scale)
export function degree(midi, k, mode = 'yo') {
  const ns = scaleNotes(20, 110, mode); const i = ns.indexOf(midi);
  return ns[Math.max(0, Math.min(ns.length - 1, (i < 0 ? 0 : i) + k))];
}
// bars [from, to) of the theme, re-based to beat 0, optional mode / octave / transposition by scale steps
export function themeBars(from, to, o = {}) {
  const out = [];
  for (const [b, l, n] of THEME) {
    if (b < from * 4 || b >= to * 4) continue;
    let p = n + (o.oct ?? 0) * 12;
    if (o.steps) p = degree(p, o.steps, o.mode === 'in' ? 'in' : 'yo');
    if (o.mode === 'in') p = toIn(p);
    out.push([b - from * 4, l, p]);
  }
  return out;
}

// chord voicings: [bass, ...upper] (midi)
export const CH = {
  D: [38, 50, 57, 62, 66, 69],
  Dadd9: [38, 50, 57, 64, 66, 69],
  Dsus2: [38, 50, 57, 62, 64, 69],
  D5: [38, 45, 50, 57, 62, 69],
  G: [43, 50, 55, 59, 62, 67],
  Gadd9: [43, 50, 57, 59, 62, 67],
  Em7: [40, 52, 55, 59, 62, 67],
  Bm7: [35, 47, 54, 57, 62, 66],
  A7sus4: [33, 45, 52, 55, 62, 64],
  Asus4: [33, 45, 52, 57, 62, 64],
  A: [33, 45, 52, 57, 61, 64],
  C: [36, 48, 55, 60, 64, 67],
  Dm: [38, 50, 57, 62, 65, 69],
  Eb: [39, 51, 58, 63, 67, 70],
  Cm7: [36, 48, 55, 58, 63, 67],
  Gm: [43, 50, 55, 58, 62, 67],
  Bb: [34, 46, 53, 58, 62, 65],
  Dtense: [38, 50, 57, 63, 69, 75], // D-A-Eb: the in-scale knife edge
};
// theme harmony, two chords per bar (beat offsets 0 and 2 within each bar)
export const HARM_YO = [['D', 'D'], ['G', 'Em7'], ['Bm7', 'G'], ['A7sus4', 'D']];
export const HARM_IN = [['Dm', 'Dm'], ['Eb', 'Cm7'], ['Gm', 'Bb'], ['Eb', 'Dm']];

// the crab: an 8-bit motif, two bars, [beat, len, midi]
export const CHIP_IN = [ // menacing: sideways scuttle, in-scale
  [0, 0.5, 74], [0.5, 0.25, 75], [0.75, 0.25, 74], [1, 0.5, 69], [2, 0.25, 70], [2.25, 0.25, 69], [2.5, 0.25, 67], [2.75, 0.25, 63], [3, 0.75, 62],
  [4, 0.5, 74], [4.5, 0.25, 75], [4.75, 0.25, 74], [5, 0.5, 69], [6, 0.25, 70], [6.25, 0.25, 74], [6.5, 0.25, 75], [6.75, 0.25, 79], [7, 0.75, 81],
];
export const CHIP_YO = [ // friendly: the same scuttle in yo, ending up on the theme's octave
  [0, 0.5, 74], [0.5, 0.25, 76], [0.75, 0.25, 74], [1, 0.5, 81], [2, 0.25, 83], [2.25, 0.25, 81], [2.5, 0.25, 79], [2.75, 0.25, 76], [3, 0.75, 74],
  [4, 0.5, 74], [4.5, 0.25, 76], [4.75, 0.25, 79], [5, 0.5, 81], [6, 0.25, 83], [6.25, 0.25, 81], [6.5, 0.25, 83], [6.75, 0.25, 84 + 2], [7, 0.75, 86],
];

// ================================================================ v2 leitmotifs ([beat, len, midi])
// Lauren (playful, yo): a 16th pickup hops up a fourth to D6, a giggle-turn hops up again to E6 and
// lands on D6; two eighths (A B) lead round again. Plucked: koto (+ celesta), on the left.
export const LAUREN = [[0, 0.25, 79], [0.25, 0.25, 81], [0.5, 0.5, 86], [1, 0.25, 83], [1.25, 0.25, 81], [1.5, 0.5, 88], [2, 1, 86], [3, 0.5, 81], [3.5, 0.5, 83]];
export const LAUREN_HEAD = LAUREN.slice(0, 7); // 3 beats
// Tibo (jaunty swagger): a dotted strut down to A4, then the cocky octave leap to A5 (scooped in).
// Blown + bent: shinobue over shamisen, on the right.
export const TIBO = [[0, 0.75, 74], [0.75, 0.25, 76], [1, 0.5, 74], [1.5, 0.5, 69], [2, 0.75, 71], [2.75, 0.25, 74], [3, 1, 81]];
// Lauren's taunt: the playground "nyah-nyah" (sol-mi-la-sol-mi), which happens to sit in D yo
export const NYAH = [[0, 0.5, 86], [0.5, 0.5, 83], [1, 0.25, 88], [1.25, 0.25, 86], [1.5, 0.5, 83]];
// Clawd (in-scale + the tritone): D Eb D → Ab | G Ab G → low D. Low brass + ōdaiko, the NES pulse above.
export const CLAWD = [[0, 1, 62], [1, 0.5, 63], [1.5, 0.5, 62], [2, 2, 56], [4, 1, 55], [5, 0.5, 56], [5.5, 0.5, 55], [6, 2, 50]];
// …redeemed: the same contour in major/yo (Eb→E, Ab→A, Bb→B) — the tritone becomes a fifth
export const toMajor = (n) => { const pc = ((n % 12) + 12) % 12; return pc === 3 || pc === 8 || pc === 10 ? n + 1 : n; };
export const CLAWD_MAJOR = CLAWD.map(([b, l, n]) => [b, l, toMajor(n)]);
// Union (the gift): Lauren's leap up a fourth in Tibo's dotted rhythm. It climbs toward D6 and is cut
// off one note short (the brush freeze) — the D6 is withheld until the bloom.
export const UNION = [[0, 1.5, 81], [1.5, 0.5, 83], [2, 1, 86], [3, 0.75, 88], [3.75, 0.25, 86], [4, 1, 83], [5, 0.5, 81], [5.5, 0.5, 83]];
export const UNION_HARM = [[0, 'D'], [2, 'G'], [3, 'Em7'], [4, 'Bm7'], [5, 'A7sus4']];
// Restoration (the bloom): the union phrase completed in tutti — the withheld D6 lands on the downbeat
export const RESTORE = [[0, 2, 86], [2, 0.75, 88], [2.75, 0.25, 86], [3, 1, 83], [4, 0.75, 81], [4.75, 0.25, 79], [5, 0.5, 81], [5.5, 0.5, 83], [6, 3, 86]];
export const RESTORE_HARM = [[0, 'Dadd9'], [2, 'Gadd9'], [3, 'Bm7'], [4, 'Em7'], [5, 'A7sus4'], [6, 'Dadd9']];
// the boss progression (per 2-beat half bar): i – bII – i – the tritone (Ab major) – v
export const BOSS_HARM = [['Dm', 'Dm'], ['Eb', 'Eb'], ['Dm', 'Dm'], ['Ab', 'Gm']];
CH.Ab = [44, 56, 60, 63, 68, 72];
CH.Dmaj9 = [38, 50, 57, 61, 64, 66];
CH.Gmaj7 = [43, 50, 55, 59, 62, 66];

// note-list utilities
export const mapNotes = (notes, f) => notes.map(([b, l, n, x]) => [b, l, f(n), x]);
export const stretch = (notes, k) => notes.map(([b, l, n, x]) => [b * k, l * k, n, x]);
export const shift = (notes, db) => notes.map(([b, l, n, x]) => [b + db, l, n, x]);
export const inMode = (notes) => mapNotes(notes, toIn);
export const octave = (notes, k) => mapNotes(notes, (n) => n + 12 * k);
// keep the notes that start before `endBeat`, trimming any that would ring past it
export const until = (notes, endBeat) => notes.filter(([b]) => b < endBeat - 1e-6).map(([b, l, n, x]) => [b, Math.min(l, endBeat - b), n, x]);

// ================================================================ v3
// the gong mode (Chinese major pentatonic, D E F# A B) for the Temu sting
export const GONG = [0, 2, 4, 7, 9];
export function gongNotes(lo, hi) { const out = []; for (let n = lo; n <= hi; n++) if (GONG.includes((((n - 2) % 12) + 12) % 12)) out.push(n); return out; }
// the sting's tune: erhu + dizi over the pops — an original wuxia-flavoured flourish in D gong mode
export const TEMU_TUNE = [[0, 0.5, 81], [0.5, 0.25, 83], [0.75, 0.25, 81], [1, 0.5, 78], [1.5, 0.5, 76], [2, 1, 74, { accent: 1 }], [3, 0.5, 76], [3.5, 0.25, 78], [3.75, 0.25, 81], [4, 0.5, 83], [4.5, 0.5, 86, { accent: 1 }], [5, 0.5, 83], [5.5, 0.25, 81], [5.75, 0.25, 78], [6, 0.5, 81]];
// Muse: the giant keeps the old villain contour (in-scale with the tritone) — sung by a music box
export const MUSE = CLAWD;
export const MUSE_MAJOR = CLAWD_MAJOR;
