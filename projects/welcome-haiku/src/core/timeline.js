// THE single source of truth for timing. Pure ESM (no browser deps) — imported by both the
// renderer (browser) and the audio renderer (Node). 100 BPM, 4/4 → 1 beat = 0.6 s, 1 bar = 2.4 s.

export const BPM = 100;
export const BEAT = 60 / BPM;          // 0.6 s
export const BAR = BEAT * 4;           // 2.4 s
export const FPS = 30;

/** Global seconds for (bar, beat). Both 0-based; beat may be fractional. B(10, 2) = bar 10, 3rd beat. */
export const B = (bar, beat = 0) => bar * BAR + beat * BEAT;

// Shot list (bars). Each shot module in src/shots/<id>.js renders [start, end).
export const SHOTS = [
  { id: 's01_dawn',     from: 0,  to: 4  }, // establishing: sea → beach → nest with two eggs (plant the big one)
  { id: 's02_opus',     from: 4,  to: 6  }, // Opus steps out of the sandcastle, places a gift shell by the nest
  { id: 's03_sonnet',   from: 6,  to: 8  }, // Sonnet writes "HAIKU 5.5" in the sand
  { id: 's04_wiggle',   from: 8,  to: 10 }, // tap → the egg wiggles back → excited look
  { id: 's05_hatch',    from: 10, to: 14 }, // cracks on beat, legs poke out, toddle, POP, eggshell hat
  { id: 's06_pov',      from: 14, to: 16 }, // Haiku's POV: two giant loving faces
  { id: 's07_peek',     from: 16, to: 18 }, // hides in shell, Opus kneels with the gift, Haiku peeks & comes out
  { id: 's08_toosmall', from: 18, to: 20 }, // raising the bunting; Haiku copies a beat late, topples
  { id: 's09_gust',     from: 20, to: 22 }, // gust blows the flags off across the beach
  { id: 's10_zoom',     from: 22, to: 24 }, // Haiku's super speed: zigzag afterimages, flags snap back
  { id: 's11_tada',     from: 24, to: 26 }, // skid stop, ta-da, silent beat, cheers, Opus lifts Haiku
  { id: 's12a_dance',   from: 26, to: 28 }, // sunset dance — wide
  { id: 's12b_dance',   from: 28, to: 30 }, // dance — Haiku copies a beat late, then leads; spins
  { id: 's12c_dance',   from: 30, to: 32 }, // dance — Opus tries the spin, dizzy, group hug
  { id: 's13_photo',    from: 32, to: 35 }, // tripod timer, lineup, Haiku hops on Opus's head, FLASH
  { id: 's14_polaroid', from: 35, to: 36 }, // freeze → polaroid with names
  { id: 's15_endcard',  from: 36, to: 38 }, // "Welcome, Haiku 5.5" (callback to the Claude Code welcome screen)
  { id: 's16_stinger',  from: 38, to: 43 }, // night: leaf lifts, FABLE 5.5 egg glows, crack of light, "soon."
].map((s) => ({ ...s, start: B(s.from), end: B(s.to), dur: B(s.to) - B(s.from) }));

export const DURATION = SHOTS[SHOTS.length - 1].end; // 100.8 s

export const shotById = (id) => SHOTS.find((s) => s.id === id);

/**
 * Named story events (global seconds). Picture AND sound both key off these — if a shot animates one
 * of these moments it MUST use the constant so the music/SFX land on the same frame.
 */
export const EV = {
  // s02
  doorOpen: B(4, 0.5),
  giftPlace: B(5, 1),
  tagOpus: B(5, 1.5),
  // s03
  writeStart: B(6, 0.5),
  tagSonnet: B(7, 0),
  writeEnd: B(7, 2),
  heartDraw: B(7, 2.5),
  // s04
  tap: B(8, 2),
  eggWiggle: B(8, 3),
  lookEachOther: B(9, 0),
  excited: B(9, 2),
  // s05
  crack1: B(10, 2),
  crack2: B(11, 0),
  crack3: B(11, 2),
  legsOut: B(12, 0),
  toddle: [B(12, 1), B(12, 1.5), B(12, 2), B(12, 2.5)],
  pop: B(13, 0),
  hatLand: B(13, 1),
  firstBlink: B(13, 2),
  tagHaiku: B(13, 2.5),
  // s06
  aww: B(14, 1),
  // s07
  hide: B(16, 0.5),
  offer: B(16, 3),
  peek: B(17, 1),
  comeOut: B(17, 2.5),
  // s08
  liftString: B(18, 0.5),
  haikuCopy: B(18, 2),
  haikuTopple: B(19, 1),
  // s09
  gust: B(20, 1),
  flagsOff: B(20, 2),
  droop: B(21, 2),
  // s10
  determined: B(22, 0.5),
  zipStart: B(22, 2),
  zipEnd: B(23, 3.5),
  // flag i (0..13) snaps back onto the string at flagAttach[i] (Haiku touches it 0.1 s earlier)
  flagAttach: Array.from({ length: 14 }, (_, i) => B(22, 2) + 0.25 + i * 0.22),
  // s11
  skid: B(24, 0),
  tada: B(24, 1),
  silentBeat: B(24, 2),   // music drops out for one beat here
  cheer: B(24, 3),
  scoop: B(25, 2),
  // s12
  danceStart: B(26, 0),
  spinHaiku: B(29, 0),
  spinOpus: B(30, 2),
  dizzy: B(31, 0),
  hug: B(31, 2),
  // s13
  tripodPress: B(32, 2),
  timerBeeps: [B(33, 0), B(33, 1), B(33, 2), B(33, 3), B(34, 0), B(34, 1), B(34, 1.5), B(34, 2)],
  haikuHop: B(34, 2),
  flash: B(34, 3),
  // s14
  polaroid: B(35, 0),
  // s15
  endcard: B(36, 0),
  // s16
  stingerStart: B(38, 0),
  leafLift: B(39, 0),
  glow: B(39, 2),
  haikuWakes: B(40, 0),
  crackLight: B(41, 0),
  blackout: B(41, 2.5),
  soonText: B(41, 3),
};
