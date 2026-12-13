// LEAD SHEET — the composer's intent (pure data). F major, 100 BPM, 4/4, 42 bars = 100.8 s.
// Times are [bar, beat] (0-based; beat may be fractional). Pitches are scientific names ('F5' = MIDI 77).
// Leitmotifs:  Haiku = celesta / music box (rising F arpeggio)   Sonnet = marimba (stepwise C-D-E)
//              Opus  = warm flute + bass (slow descending F-E-D)  Family theme = glockenspiel (verse), whistle (chorus)
//              Fable = FM bells + choir pad + shimmer, Lydian (#11 = B natural), bVI–bVII–I

export const BPM = 100;
export const BARS = 42;

// [bar, beat, symbol, durationBeats]
export const CHORDS = [
  [0, 0, 'Fmaj7', 4], [1, 0, 'Bbmaj7', 4], [2, 0, 'Fmaj7', 4], [3, 0, 'Csus4', 2], [3, 2, 'C', 2],
  [4, 0, 'Fmaj7', 4], [5, 0, 'Gm7', 4], [6, 0, 'Bbmaj7', 4], [7, 0, 'C7', 4],
  [8, 0, 'Dm7', 4], [9, 0, 'C7sus4', 2], [9, 2, 'C7', 2],
  [10, 0, 'Dm', 4], [11, 0, 'Bb', 4], [12, 0, 'Gm7', 4], [13, 0, 'F', 4],
  [14, 0, 'Bbmaj7', 4], [15, 0, 'Am7', 4], [16, 0, 'Gm7', 4], [17, 0, 'C7sus4', 4],
  [18, 0, 'F', 2], [18, 2, 'C/E', 2], [19, 0, 'Dm', 2], [19, 2, 'C', 2],
  [20, 0, 'Bb', 2], [20, 2, 'Gm', 2], [21, 0, 'Dm', 2], [21, 2, 'Gm7', 1], [21, 3, 'A7', 1],
  [22, 0, 'Dm', 2], [22, 2, 'Bb', 2], [23, 0, 'C', 2], [23, 2, 'C7', 2],
  [24, 0, 'F', 2], /* 24,2 = SILENT BEAT (everything stops) */ [24, 3, 'F', 1], [25, 0, 'Bb', 2], [25, 2, 'C7', 2],
  [26, 0, 'F', 4], [27, 0, 'Dm7', 4], [28, 0, 'Gm7', 4], [29, 0, 'C7', 4], [30, 0, 'Bb', 2], [30, 2, 'C', 2], [31, 0, 'F', 4],
  [32, 0, 'Bbmaj7', 4], [33, 0, 'Am7', 2], [33, 2, 'Dm7', 2], [34, 0, 'Gm7', 2], [34, 2, 'C7sus4', 2],
  [35, 0, 'Fmaj7', 4],
  [36, 0, 'Bbmaj7', 2], [36, 2, 'C7sus4', 1], [36, 3, 'C7', 1], [37, 0, 'Fadd9', 4],
  /* 38,0–38,2 silence */ [38, 2, 'Fmaj7#11', 6], [40, 0, 'Db', 2], [40, 2, 'Eb', 2], [41, 0, 'F5', 4], // F5 = open fifth power chord F+C
];

// Section map: arrangement intent per range [fromBar, toBar)
export const SECTIONS = [
  { from: 0, to: 4, name: 'intro-dawn', feel: 'music box solo + very soft warm pad + distant harp; no drums; rubato-feeling (long notes). Gentle ocean ambience underneath (SFX bus).', dyn: 'pp→p' },
  { from: 4, to: 8, name: 'verse-family', feel: 'ukulele light down-up strum on 8ths (soft), round bass on beats 1 & 3, glockenspiel plays the family theme, brush on 2 & 4, shaker 8ths very quiet.', dyn: 'mp' },
  { from: 8, to: 10, name: 'wiggle', feel: 'thin out: pizzicato tiptoe on 8ths, tap/wiggle hits, a curious two-note question at 9,0, then an excited rising 16th run at 9,2 into the hatch.', dyn: 'p→mf' },
  { from: 10, to: 14, name: 'hatch', feel: 'suspense-comic: low pizzicato ostinato (D3 A3 alternating 8ths), marimba chord stabs exactly on crack1/2/3, staccato toddle notes in bar 12, then at 13,0 POP: celesta Haiku motif in 16ths + warm pad swell on F.', dyn: 'p (tense) → f at the pop' },
  { from: 14, to: 18, name: 'shy-tender', feel: 'tender: pad + celesta sprinkles + Opus flute motif; very soft harp arpeggios; no drums. At 17,2.5 Haiku comes out: celesta motif rising.', dyn: 'p' },
  { from: 18, to: 20, name: 'too-small', feel: 'bouncy comic: staccato bass on beats (F2, E2, D2, C2), marimba Sonnet motif, Haiku copies it a beat late an octave higher on celesta; topple at 19,1 = a sliding whistle drop.', dyn: 'mf' },
  { from: 20, to: 22, name: 'gust', feel: 'pad swells + cymbal-like noise swell into the gust (SFX does the wind); flags scatter = glock notes tumbling down; droop at 21,2 = sad little descending flute; 21,3 A7 builds tension.', dyn: 'mf→p' },
  { from: 22, to: 24, name: 'zoom', feel: 'DRIVING: marimba continuous 16th-note arpeggios (fast!), shaker 16ths, kick on every beat, bass 8ths, pad riser (filter opening) to 24,0.', dyn: 'f, crescendo' },
  { from: 24, to: 26, name: 'tada', feel: '24,0 full stab (uke strum + glock + bass + kick); 24,1 glock flourish; 24,2–24,3 TOTAL SILENCE (one beat); 24,3 everyone back with a big F hit + claps; bar 25 build with a whistle pickup into the chorus.', dyn: 'f / silence / ff' },
  { from: 26, to: 32, name: 'chorus-dance', feel: 'FULL: ukulele 16th-note strum pattern, bouncy bass (root-fifth with octave pops), kick on 1 & 3, claps on 2 & 4, shaker 16ths, whistle melody + glockenspiel doubling an octave up, marimba off-beat chords; 29,0 Haiku spin = glock gliss up; 30,2 Opus spin = whistle wobble down; 31,0 dizzy = vibrato; 31,2 hug = everything resolves warmly.', dyn: 'f' },
  { from: 32, to: 35, name: 'photo', feel: 'settle: music box melody, ukulele fingerpicked arpeggios, soft bass, no drums (the timer beeps are SFX, on beats); at 34,3 FLASH = shimmer swell + chime.', dyn: 'mp→p' },
  { from: 35, to: 36, name: 'polaroid', feel: 'harp arpeggio rising through Fmaj7 in 8ths, pad.', dyn: 'p' },
  { from: 36, to: 38, name: 'endcard', feel: 'warm final cadence: glock + whistle + uke + bass + pad, ending on Fadd9 ringing; Haiku motif tag on celesta at 37,2. Let it ring and decay naturally into bar 38.', dyn: 'mf → p' },
  { from: 38, to: 42, name: 'stinger-fable', feel: 'MYSTERY/AWE. 38,0–38,2 silence (only the night ocean ambience). From 38,2: choir-like pad on Fmaj7#11 (very soft, slow attack), FM bells sparse, shimmer layer; Db at 40,0, Eb at 40,2 (bVI–bVII), heartbeat pulses are SFX; 41,0 = crack of light: F open fifth with bells + shimmer swell (biggest moment); at 41,2.5 cut to black — everything stops except reverb tails; 41,3 a single soft celesta F6 ("soon.").', dyn: 'pp → mf at 41,0 → silence' },
];

// [bar, beat, pitch, durBeats, vel(0..1, optional)]
export const MELODIES = {
  // Haiku motif, slow, on music box (intro)
  musicboxIntro: [
    [0, 0, 'F5', 1], [0, 1, 'A5', 1], [0, 2, 'C6', 1], [0, 3, 'F6', 1],
    [1, 0, 'E6', 1.5], [1, 1.5, 'D6', 0.5], [1, 2, 'C6', 2],
    [2, 0, 'A5', 1], [2, 1, 'C6', 1], [2, 2, 'F6', 1], [2, 3, 'A6', 1],
    [3, 0, 'G6', 2], [3, 2, 'E6', 2],
  ],
  // Family theme, phrase 1, glockenspiel (verse)
  glockVerse: [
    [4, 0, 'C5', 1], [4, 1, 'F5', 1], [4, 2, 'A5', 1.5], [4, 3.5, 'G5', 0.5],
    [5, 0, 'G5', 1], [5, 1, 'F5', 0.5], [5, 1.5, 'E5', 0.5], [5, 2, 'D5', 2],
    [6, 0, 'Bb4', 0.5], [6, 0.5, 'D5', 0.5], [6, 1, 'F5', 1], [6, 2, 'A5', 1.5], [6, 3.5, 'G5', 0.5],
    [7, 0, 'G5', 1], [7, 1, 'E5', 0.5], [7, 1.5, 'C5', 0.5], [7, 2, 'E5', 2],
  ],
  wiggle: [
    [8, 0, 'F5', 0.5, 0.5], [8, 1, 'A5', 0.5, 0.5], [8, 2, 'C6', 0.25, 0.7], /* tap */ [8, 3, 'D6', 0.25, 0.6], [8, 3.25, 'C6', 0.25, 0.6], [8, 3.5, 'D6', 0.25, 0.6], /* egg wiggles back */
    [9, 0, 'C6', 0.5, 0.6], [9, 1, 'D6', 0.75, 0.6], /* "?" look at each other */
    [9, 2, 'C5', 0.25], [9, 2.25, 'D5', 0.25], [9, 2.5, 'E5', 0.25], [9, 2.75, 'F5', 0.25], [9, 3, 'G5', 0.25], [9, 3.25, 'A5', 0.25], [9, 3.5, 'Bb5', 0.25], [9, 3.75, 'C6', 0.25],
  ],
  toddle: [[12, 1, 'C5', 0.4], [12, 1.5, 'D5', 0.4], [12, 2, 'E5', 0.4], [12, 2.5, 'F5', 0.4]],
  haikuPop: [[13, 0, 'F5', 0.25], [13, 0.25, 'A5', 0.25], [13, 0.5, 'C6', 0.25], [13, 0.75, 'F6', 1.25], [13, 2, 'C7', 0.2, 0.5], [13, 2.25, 'C7', 0.2, 0.5]],
  // Opus motif (flute), shy section
  fluteShy: [
    [14, 0, 'F5', 1.5], [14, 1.5, 'E5', 0.5], [14, 2, 'D5', 2],
    [15, 0, 'C5', 1.5], [15, 1.5, 'D5', 0.5], [15, 2, 'E5', 2],
    [16, 1, 'Bb4', 1], [16, 2, 'D5', 1], [16, 3, 'F5', 1],
  ],
  celestaShy: [[16, 0.5, 'C6', 0.25], [16, 0.75, 'A5', 0.25], [16, 1, 'F5', 0.5], /* hide */ [17, 1, 'G5', 0.5, 0.5], [17, 1.5, 'C6', 0.5, 0.5], /* peek */
    [17, 2.5, 'F5', 0.25], [17, 2.75, 'A5', 0.25], [17, 3, 'C6', 0.25], [17, 3.25, 'F6', 0.75]],
  sonnetMotif: [[18, 0.5, 'C5', 0.5], [18, 1, 'D5', 0.5], [18, 1.5, 'E5', 0.5]],
  haikuCopy: [[18, 2, 'C6', 0.5], [18, 2.5, 'D6', 0.5], [18, 3, 'E6', 0.5]],
  flagsTumble: [[20, 2, 'C7', 0.25], [20, 2.25, 'A6', 0.25], [20, 2.5, 'F6', 0.25], [20, 2.75, 'D6', 0.25], [20, 3, 'Bb5', 0.25], [20, 3.25, 'G5', 0.25], [20, 3.5, 'E5', 0.25], [20, 3.75, 'C5', 0.5]],
  droop: [[21, 2, 'Bb4', 0.5], [21, 2.5, 'A4', 0.5], [21, 3, 'G4', 1]],
  tada: [[24, 1, 'C6', 0.25], [24, 1.25, 'F6', 0.75]],
  pickup: [[25, 3, 'C5', 0.33], [25, 3.33, 'D5', 0.33], [25, 3.66, 'E5', 0.34]],
  // Chorus melody (whistle; glockenspiel doubles one octave up, softer)
  whistleChorus: [
    [26, 0, 'C5', 1], [26, 1, 'F5', 1], [26, 2, 'A5', 1.5], [26, 3.5, 'G5', 0.5],
    [27, 0, 'F5', 1], [27, 1, 'D5', 0.5], [27, 1.5, 'E5', 0.5], [27, 2, 'F5', 1], [27, 3, 'A5', 1],
    [28, 0, 'Bb5', 1.5], [28, 1.5, 'A5', 0.5], [28, 2, 'G5', 1], [28, 3, 'F5', 0.5], [28, 3.5, 'G5', 0.5],
    [29, 0, 'E5', 1], [29, 1, 'G5', 1], [29, 2, 'C6', 2],
    [30, 0, 'D6', 1], [30, 1, 'C6', 1], [30, 2, 'Bb5', 0.5], [30, 2.5, 'A5', 0.5], [30, 3, 'G5', 1],
    [31, 0, 'F5', 2], [31, 2, 'A5', 0.5], [31, 2.5, 'C6', 0.5], [31, 3, 'F6', 1],
  ],
  musicboxPhoto: [
    [32, 0, 'D6', 1], [32, 1, 'C6', 1], [32, 2, 'A5', 2],
    [33, 0, 'C6', 1], [33, 1, 'A5', 1], [33, 2, 'F5', 1], [33, 3, 'A5', 1],
    [34, 0, 'Bb5', 2], [34, 2, 'C6', 0.5],
  ],
  harpPolaroid: [[35, 0, 'F4', 0.5], [35, 0.5, 'A4', 0.5], [35, 1, 'C5', 0.5], [35, 1.5, 'E5', 0.5], [35, 2, 'F5', 0.5], [35, 2.5, 'A5', 0.5], [35, 3, 'C6', 0.5], [35, 3.5, 'E6', 1.5]],
  endcard: [[36, 0, 'D5', 1], [36, 1, 'F5', 1], [36, 2, 'E5', 1], [36, 3, 'G5', 1], [37, 0, 'F5', 2]],
  endcardHaikuTag: [[37, 2, 'F5', 0.25], [37, 2.25, 'A5', 0.25], [37, 2.5, 'C6', 0.25], [37, 2.75, 'F6', 2]],
  // Fable: Lydian bells, slow, sparse, lots of reverb
  fableBells: [[38, 3, 'C6', 2, 0.4], [39, 2, 'B5', 2, 0.45], [40, 0, 'Ab5', 1.5, 0.45], [40, 2, 'Bb5', 1.5, 0.5], [41, 0, 'C6', 3, 0.7], [41, 0, 'F6', 3, 0.6]],
  soon: [[41, 3, 'F6', 1, 0.35]],
};

// Exact musical hit points the arrangement must honour (all also exist as EV.* in src/core/timeline.js).
export const HITS = {
  crack: [[10, 2], [11, 0], [11, 2]],
  pop: [13, 0],
  silentBeat: [[24, 2], [24, 3]], // full-mix mute window
  flash: [34, 3],
  stingerSilence: [[38, 0], [38, 2]],
  crackLight: [41, 0],
  blackout: [41, 2.5],
};
