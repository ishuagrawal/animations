// THE LAST SPARK (v3) — the single clock. Picture (leads.js, crews.js, camera.js, film.js, fx.js) and
// sound (score/*) all read these numbers, so a slam on screen and a slam in the mix are the same value.
// No three.js imports here: Node imports this file for the score.
//
// v3 (2026-10-06): ~2:48. The film opens on its first shot (no fade from black); nobody summons extra bots
// or dots; the dots arrive vacuum-packed in a Temu box; the 28-drawer chest is gone; the race gags each mock
// a real Grok Bot / dots difference (notes/rivalry_v3.md); the villain is Muse (Meta's plush mascot), whose
// entrance is a "sunrise" that turns out to be its butt; the potato hand-off is slowed down and staged close.
// Tibo's reset device is his real reset button (orange dome, silver flip cover, a ring of 28 lights).
export const FPS = 30;
export const BPM = 120;
export const SPB = 60 / BPM; // 0.5 s per beat — 15 frames
export const BAR = SPB * 4;  // 2 s
export const DUR = 178.3;   // v5: the stinger is a little slower (OpenClaw's dive and punt read)
export const beat = (b) => b * SPB;

// Music sections (start time, id, description). The score changes texture at each.
export const SECTIONS = [
  // ---- ACT 1 · the trailhead ----
  [0.0, 'dawn', 'Dawn over ink mountains (the first frame is already the shot); the camera drifts down from the Spark glinting on the far summit to the trailhead. Koto + shakuhachi, shō pad, no drums. Yo scale, D.'],
  [7.0, 'lauren', 'Lauren on her rock hugging her split sweet potato (her avatar), her eight Grok bots already gathered round it, basking in the steam; name card; a huff of steam. Rising koto plucks, her motif on celesta.'],
  [13.0, 'tibo', 'Tibo struts in from the right carrying a big orange TEMU parcel, his reset button on his belt; name card; Lauren hops down to her mark; he thumps the box down and presents it — ta-da. Jaunty shinobue swagger over shamisen.'],
  [19.0, 'unbox', 'He rips the tape; the box trembles; GONG — the flaps burst, packing peanuts fountain and his eight dots pop out vacuum-packed flat, puffing up one by one into kung-fu poses; last out, a little OpenClaw with a Temu FREE GIFT sticker on its belly — it looks round at everyone and bolts into the grass by her rock. A Chinese-flavoured sting: gong, pipa tremolo, guzheng glissandi, erhu + dizi melody in the gong-mode pentatonic, woodblock on every pop, a big gong on the group pose.'],
  [24.5, 'mock', '"bangers about the temu knockoff": Lauren cackles and points at the logo, her bots fall over laughing; Tibo just folds his arms, unbothered, with a smug grin — her laugh dies; poteto-bot grabs a torn Temu flap, ducks behind the rock and pops up in a cardboard dot costume, waddling an impression; the bots fall about; it backs into the real Alfred. Shamisen walking groove with a kazoo knockoff of his motif; the groove stops dead on the bump.'],
  [32.5, 'brawl', 'ROUND 1 — the knockoff brawl: stare-down (lightning), circling, pounce, the fight cloud (Temu cardboard flying), it clears: Alfred flattened and dizzy, the costumed bot on top. Lauren cackles, Tibo facepalms. Taiko stand-off rolls, tsuke hits on every impact, a stinger and her victory flourish.'],
  [41.5, 'windup', 'Both look up at the Spark glinting on the summit — and the little OpenClaw (the Temu parcel\'s FREE GIFT, which ran off into the grass) scuttles back out of the same grass and plants itself between them at the line; they glance down at it, it glares up, dead serious; all three crouch. Tension riser (taiko roll + string tremolo crescendo).'],
  // ---- ACT 2 · the race ----
  [45.5, 'race', 'GO. OpenClaw is first off the line (a trail of little gold stars) — her bots blow past it and spin it round. "Slow morning": her bots are off instantly; his dots just sit there with "…" bubbles (the DevDay stall); he skids back, claps, nothing — SLAM, the reset; "Day 1: 50% faster" — the dots rocket off, flatten OpenClaw in their slipstream (left on its back by the trail) and blow past her. The race theme: driving taiko, shamisen ostinato, strings.'],
  [53.5, 'bridge', '"If only you had the compute": mid-bridge his dots run out — a flashing empty battery over each — and flop grey and asleep in a heap that blocks the bridge; he skids to a stop, toes one (a snore). She strolls up beside him, her bots glowing in her potato\'s steam, and takes a slow, blissful bite right in his face while he stares into the camera; she steps daintily over the heap, her bots hop after her, and she waves bye-bye. He slams the reset: the dots jolt awake, scoop him up and zoom off past her. She gapes and runs after them; off the bridge to the foot of the cliff stair.'],
  [64.0, 'cliff', 'The waterfall cliff: both teams pour up the switchback stone stairs beside the falls; the camera cranes up the water with them. The race theme at full stretch, a shinobue line over the falls.'],
  [71.0, 'torii', '"Works while you sleep": up the torii stairs her bots pass her along hand to hand while she sleeps; he slams the reset again and again to keep his dots going (the ring of lights runs nearly dry); neck and neck; both leap for the Spark.'],
  [80.0, 'tug', 'Both grab the Spark at once and pull it off the altar: tug-of-war, nose to nose, while beside them the two crews brawl in a rolling dust cloud. Strained ostinato, a heave on every beat of the fight; it lifts a tone and keeps building.'],
  // ---- ACT 3 · Muse ----
  [85.5, 'fakesun', 'Mid-fight, behind them at the left of frame, something round and soft rises over the cliff edge into the dawn sky, glowing pale like a cloud lit by the sunrise — it is one giant cheek of Muse, standing upright just beyond the summit, so close and so huge that only that cheek is in view (v5). Nobody notices; the tug and the brawl go on. Under the fight music a long shimmer rises: high strings, a rin as it crests, a harp ripple when it is fully up.'],
  [94.6, 'reveal', 'The "cloud" rises on — too far; the fight stops dead; everyone stares. It straightens tall and steps back into the cloud sea, side-on: a giant plush, and that cloud was its BUTT. It scratches its rear; the colour starts draining from the sky. A detuned drone creeps in, low strings, a rising Shepard tone.'],
  [101.0, 'turn', 'It turns round, slowly, enormous, and wades to stand facing the summit: a cute smiling face, beady eyes, pink cheeks. They flinch — no charmed beat (v5): wide eyes, sweat, a gulp, trembling.'],
  [105.0, 'eyes', 'One second of total silence; a cold glint in its bead eyes; a slow blink; the smile widens into a grin. BRAAAM: low brass + ōdaiko on a tritone — the boss scroll unrolls (Muse). Its stubby arms open wide (a roar of wind).'],
  [112.0, 'theft', 'The Spark is torn from both their hands and floats up into its paw; a drain pulse rolls out: every gauge empties, both crews grey out asleep, the world loses its colour. Boss theme: taiko, shamisen, brass, in-scale.'],
  [118.0, 'empty', 'Tibo slams the reset button: the last light — a gold ripple goes out but the curse drinks it. He slams again: a dry click. Nothing. All dark. The music drains to a held shō cluster.'],
  [123.0, 'gift', 'Close on the pair: Lauren looks at her steaming potato, then at him slumped over the dead button; she decides; shuffles over on her knees and holds it out; he looks up; she sets it on his button; warmth flows in and all 28 lights relight gold one by one. A look, a nod, a grin. Harp + koto rise; the union theme begins.'],
  [133.0, 'defeat', 'Together they raise it: gold light builds. The world freezes into the Celestial Brush (sepia parchment) and a gold sunrise circle is painted round Muse; they SLAM — white frames, half a second of silence, BOOM. A great gold reset ring flies from the button to Muse and locks round its belly; the Spark is torn out of its paw and floats home above the altar; Muse greys from the ring outwards; gold light cracks through its seams; it swells up, trembling — and EXPLODES into a huge burst of swirling Ōkami cloud-puffs that billow across the sky and roll over the summit.'],
  [148.0, 'shatter', 'Gravity takes the puffs: they tumble down out of the sky, past the summit\'s lip, and sink into the cloud sea; a wave of colour and flowers rolls over the mountain, sakura petals on the wind. The restoration theme hits on the bloom.'],
  [152.0, 'after', 'Aftermath: the Spark floats down into both their hands; petals drift; a long quiet hold — one held note, wind, birds, a temple bell.'],
  // ---- ACT 4 · the button ----
  [156.0, 'sunset', 'Sunset at the altar: she splits the potato, both bite in her avatar pose (eyes shut, blushing, steam curling). Gentle koto + shakuhachi reprise of the main theme.'],
  [162.5, 'button', 'One light on his button blinks back on (tomorrow\'s reset): he holds it up to her, smug.'],
  [163.3, 'clawd', 'Her answer (v5c/v5d): little Clawd — the pixel crab — waddles up the summit path into the shot, a new teammate joining her crew. It stops at her feet and waves; she beams. It scurries to the middle, plants its legs and throws its arms up: a clay-orange pulse leaps from it to each of her dozing bots in turn — each wakes with a pop, puffs up and catches an orange flame aura — and her whole crew springs up together, blazing (supercharged). His dots sleep on; his one little light blinks. His grin drops; she smirks. A chiptune walk, a two-note "hi", a rising power-up and a warm tutti stab in D.'],
  [171.9, 'lunge', 'A glance (lightning); both lunge for the Spark — and the whole cast, Clawd too, piles into one last brawl cloud. The race motif returns in a quick, scrappy tag.'],
  [173.7, 'stinger', 'The little OpenClaw finally drags itself up over the cliff edge, panting — it has been running all film; it sees the brawl, scuttles for it and dives in — and is punted straight back out, landing on its back in front of us, legs wiggling; a petal flutters down onto its belly. One chiptune blip. Fade out.'],
];

// Cue times shared by picture and sound (seconds).
const T3 = 80.0;   // the grab (act 3 hangs off it)
const DF = 133.0;  // the charge (the defeat's relative clock, as in v2)
export const CUE = {
  // ---- dawn ----
  sparkGlint: 2.0,
  sunUp: 2.5,
  // ---- lauren ----
  arriveRock: 7.0,
  nameLauren: 8.0,
  huff: 10.0,          // she blows on the potato: a big curl of steam
  bask: 10.3,          // the bots lean into the warmth, eyes ^^
  hearSteps: 12.4,     // her head turns to the right
  // ---- tibo ----
  tiboIn: 13.0,
  footsteps: { from: 13.0, to: 17.0, step: 0.5 },
  nameTibo: 14.5,
  laurenHop: 15.4,     // she hops off the rock and walks to her mark (by 16.9)
  boxDown: 17.4,       // he thumps the box down
  taDa: 18.2,          // jazz hands at the box
  // ---- unbox ----
  tapeGrab: 19.1,
  tapeRip: 19.35,      // the tape zips open along the seam (until 19.85)
  shake: 20.0,         // the box trembles (until the gong)
  gong: 20.5,          // GONG: the flaps burst, the peanuts fountain, a flap tears off
  dotPops: [20.75, 21.25, 21.75, 22.25, 22.75, 23.0, 23.25, 23.5], // each dot shoots out flat and puffs up
  dotsPose: 24.0,      // all eight strike a pose (gong)
  // v5: OpenClaw arrives in the same parcel — the Temu "FREE GIFT" (a sticker on its belly): the last thing out of
  // the box, it lands, looks round at everyone, and bolts across the clearing into the grass by her rock, where it
  // hides until the start line (molIn) — so it never comes out of nowhere
  molPop: 23.72,
  molDash: 24.5,
  molHide: 25.55,
  // ---- mock ----
  laughAt: 24.6,       // she points at the TEMU logo and cackles; her bots topple laughing
  // (v4: no box peek — OpenClaw races instead; see molIn …)
  unfazed: 25.9,       // he folds his arms, unbothered — a smug grin (the dots take heart)
  laughStop: 26.5,     // her laugh dies; a glare; an anger mark
  scrapGrab: 27.0,     // poteto-bot hops to the torn Temu flap
  scurry: 27.4,        // three hops behind her rock with it (0.25 s each)
  costume: 28.6,       // it pops up from behind the rock in the cardboard dot costume
  waddle: [29.0, 29.5, 30.0, 30.5],
  laughBots: 29.4,
  giggle: 29.6,
  walkBack: 30.9,      // it waddles backwards toward the middle, not looking …
  bump: 32.0,          // … into the real Alfred
  // ---- round 1: the knockoff brawl ----
  faceOff: 32.5,
  glare: 33.1,         // until circling
  circling: 34.3,
  pounce: 35.2,
  brawlFrom: 35.4, brawlTo: 37.9,
  brawlHits: [35.65, 36.0, 36.3, 36.65, 36.95, 37.3, 37.6],
  clear: 37.9,         // the cloud thins and drifts off (until 38.7)
  reveal: 38.7,        // Alfred flat and dizzy; the bot on top, costume shredded
  victory: 39.0,
  laughPoint: 39.2,
  facepalm: 39.4,
  reinflate: 40.5,
  // ---- windup ----
  // OpenClaw (an easter egg): a third racer nobody invited — in from the grass, crouched between them at
  // the line, first off at GO (a trail of little gold stars), passed by her bots (spun round), flattened
  // by the dots' slipstream and left on its back by the trail
  molIn: 42.4,         // (out of the grass by her rock, where it hid after the unboxing)
  molGlance: 43.0,     // v5: both leads glance down at it — it looks up at them, dead serious
  molCrouch: 43.85,
  molPassed: 47.3,
  molFlip: 49.35,
  lookUp: 41.5,
  glint: 41.9,
  crouch: 43.75,
  go: 45.5,
  // ---- race 1: slow morning ----
  stall: 45.8,         // the dots stay put; "…" bubbles over their heads (from 45.9)
  tiboBack: 46.6,      // he skids, turns back to them
  clap: 47.0,          // claps at them (until 47.8): nothing
  coverFlip1: 48.0,
  reset1: 48.5,        // SLAM
  zoom: 48.9,          // the dots rocket off ("50% faster"); he runs after
  passL: 51.6,         // they blow past her in the forest (he salutes as he passes, ~0.2 s later)
  // ---- race 2: "if only you had the compute" ----
  bridgeT: 53.5,       // he and the dots reach the bridge, the dots bounding just ahead of him
  dotsLow: 54.2,       // their gauges blink red — a flashing empty battery over every head; they sputter
  dotsEmpty: 54.8,     // out of compute: they flop grey and asleep in a heap mid-bridge, blocking it
  skid: 55.0,          // he skids to a stop right behind the heap
  poke: 55.9,          // he nudges one with his toe — a snore (until 56.4)
  bridgeL: 55.6,       // she runs onto the bridge behind him, her bots glowing in the potato's steam
  beside: 57.0,        // she strolls up beside him, the steaming potato in both hands
  chomp: 57.5,         // a slow, huge, blissful bite right in his face (he stares into the camera)
  chew: 57.8,          // chewing, eyes shut, steam and sparkles; her bots glow full; the quote card (until 59.0)
  stepOver: 59.0,      // she steps daintily over the heap (until 60.0); her bots hop over after her
  byeBye: 60.1,        // a little finger-wave back at him, tongue out; she saunters off
  resetB: 60.8,        // he slams the reset (27 → 26): the gold ripple
  dotsWake: 61.05,     // the dots jolt awake, colour flooding back
  scoop: 61.35,        // they scoop him up
  passL2: 61.95,       // and zoom past her — she is spun round
  gasp: 62.1,          // her jaw drops
  laurenRun: 62.5,
  // ---- the cliff stair ----
  stairsT: 63.2,       // he reaches the stair foot (riding his dots)
  stairsL: 64.5,
  toriiT: 69.9,        // the torii foot: the dots set him down, spent
  toriiL: 72.6,        // she arrives, puffed out
  // ---- race 3: works while you sleep ----
  relay: 72.9,         // she flops back onto her bots: the hand-to-hand conveyor starts
  asleep: 73.5,        // eyes shut, zzz, a snot bubble
  passTibo: 74.3,      // she sleeps right past him
  spam: [74.9, 75.25, 75.6, 75.95, 76.3, 76.65], // he slams again and again
  summit: 77.2,        // the relay tips her off at the top; she wakes
  leap: 79.1,
  grab: T3,
  // ---- tug (it runs straight through the sunrise to the lift) ----
  heave: Array.from({ length: 14 }, (_, k) => T3 + 0.5 + k),                  // 80.5 … 93.5
  crewBrawl: T3 + 0.6,
  brawlHits2: Array.from({ length: 21 }, (_, k) => +(T3 + 1.0 + 0.65 * k).toFixed(2)),   // 81.0 … 94.0
  // ---- the fake sun (behind the fight — nobody notices): v5, one giant upright cheek rising over the cliff edge ----
  sunGlow: 85.5,       // the cloud horizon brightens
  sunCrest: 86.2,      // a pale "sun" crests the clouds
  sunFull: 91.5,       // the whole disc is up
  // ---- reveal / turn / eyes ----
  lift: 94.6,          // the "sun" lifts on out of the clouds — the glow drains to fur; the fight stops dead
  standFrom: 95.4, standTo: 100.0,   // it stands up out of the clouds, back to them
  scratch: 100.3,      // a paw scratches its rear (until 101.0)
  turnFrom: 101.0, turnTo: 104.0,    // it turns round
  aww: 104.3,          // (v5: no charmed beat) its face comes round — they flinch: fear
  silence: 105.0,
  glintEye: 105.5,
  blinkEye: 106.0,
  grin: 106.3,
  braam: 106.5,
  card: 107.0,         // boss scroll: unroll .6, write .8, hold 1.5, roll out .4 → 110.3
  armsOpen: 108.0,
  windWave: 108.5,
  // ---- theft ----
  reach: 112.0,
  tear: 112.5,         // the Spark is torn from their hands and floats up
  held: 114.8,
  drain: 115.0,        // the drain pulse: gauges empty, crews grey, colour leaves the world
  knees: 116.0,
  // ---- empty ----
  coverFlip3: 118.2,
  reset4: 118.8,       // the last light; the curse drinks the ripple
  swallow: 119.2,
  emptyPress: 120.8,   // dry click — nothing
  slump: 121.5,
  // ---- gift (slow, close) ----
  lookPotato: 123.0,   // she looks down at her potato, steam curling
  decide: 124.4,       // a little determined nod to herself
  crawl: 125.0,        // she shuffles over on her knees (until 126.8)
  offer: 127.0,        // holds it out in both hands
  tiboLook: 127.4,     // he looks up
  place: 128.2,        // she sets it on the dome of his button
  potatoGive: 128.2,   // (alias)
  warmth: 128.8,       // warmth flows into the button
  relight: 129.2,      // the ring relights gold, light by light, until 130.6
  lookAt: 131.0,       // he looks at her
  nod: 131.6,
  // ---- defeat (the v2 clock, relative to the charge) ----
  charge: DF,
  freezeFrom: DF + 2.0, freezeTo: DF + 4.0, // world time eases to 0; brush mode; the sunrise circle is painted
  circle: DF + 2.3,
  slamBig: DF + 4.0,   // impact: 2 white frames, 2 gold-silhouette frames, hitstop
  boom: DF + 4.5,      // after half a second of silence
  ringFly: DF + 4.6,   // the gold reset ring flies from the button to Muse …
  ringLock: DF + 5.8,  // … and locks round its belly, spinning backwards
  sparkYank: DF + 6.3, // the Spark is torn out of its paw and floats home above the altar
  greyFrom: DF + 6.6,  // grey spreads from the ring
  crackFrom: DF + 8.0, // gold light bursts through its seams
  swellFrom: DF + 10.4,// it swells up, trembling, the seams blazing …
  shatter: DF + 12.6,  // … and EXPLODES into a sky full of puffs (the plush goes in one frame; the puffs hang, then pop into petals)
  splash: DF + 12.6,   // the shock ring through the cloud sea
  puffWave: DF + 14.4, // the billowing puffs roll over the summit
  bloom: DF + 15.5,    // the restoration wave
  eyesLast: DF + 18.0,
  floatDown: DF + 19.0,
  catch: DF + 20.5,
  // ---- sunset / button / stinger ----
  sunset: 156.0,
  sit: 158.5,
  split: 159.5,
  bite: 160.5,
  lightOn: 162.5,
  // v5c: Clawd joins her crew and supercharges her bots (everything after is 5.1 s later than v5b)
  // v5d: slower and clearer — her bots now sit together on HER side (screen right), his dots on his; Clawd walks over
  // to them and charges them one by one, the camera easing over to her group
  clawdIn: 163.3,      // it waddles into frame from the summit path (screen right)
  clawdHi: 164.6,      // stops at her feet, looks up and waves; she beams
  clawdSee: 165.5,     // it turns — and notices her bots, asleep in a row by the edge ("!")
  clawdGo: 166.0,      // trots over to the end of their row
  clawdCharge: 167.1,  // turns to us, plants its legs: it starts to glow, clay-orange, brighter and brighter …
  clawdUp: 167.55,     // … ARMS UP: the burst
  botCharge: [167.85, 168.15, 168.45, 168.75, 169.05, 169.35, 169.65, 169.95],   // a bolt leaps along the row, bot to bot
  powered: 170.35,     // the whole crew springs up together, blazing
  glance: 171.9,
  lunge: 172.5,
  finalBrawl: 172.9,
  // v5: the stinger runs ~1.6× slower than v4 (the dive and the punt were too quick to read)
  claw: 173.7,         // OpenClaw finally drags itself up over the edge, panting (it has been running all film)
  wave: 174.3,         // it sees the brawl — and scuttles for it
  mLeap: 175.05,       // it dives into the cloud …
  mPunt: 175.5,        // … and is punted straight back out
  mLand: 176.15,       // flat on its back in front of us, legs wiggling, dizzy
  petal: 176.7,        // a petal flutters down onto its belly
  blip: 177,
  fadeOut: 177.45,
};

// The reset button's ring of 28 lights over the film (remaining resets). Between relight and the big
// slam the ring is overcharged gold; after the slam it is spent, and one light returns at the end.
const RING = [[0, 28], [CUE.reset1, 27], [CUE.resetB, 26], [CUE.spam[0], 22], [CUE.spam[1], 18], [CUE.spam[2], 14], [CUE.spam[3], 10], [CUE.spam[4], 5], [CUE.spam[5], 1], [CUE.reset4, 0]];
export function ringAt(t) {
  if (t >= CUE.lightOn) return 1;
  if (t >= CUE.slamBig) return 0;
  if (t >= CUE.relight) return Math.min(28, Math.floor(((t - CUE.relight) / 1.4) * 28) + 1);
  let n = 28; for (const [tt, c] of RING) if (t >= tt) n = c; return n;
}
export const ringGold = (t) => t >= CUE.relight && t < CUE.slamBig + 0.2;
// every slam of the button (for fx/sound): [time, kind]
export const SLAMS = [[CUE.reset1, 'reset'], [CUE.resetB, 'reset'], ...CUE.spam.map((t) => [t, 'spam']), [CUE.reset4, 'swallowed'], [CUE.emptyPress, 'empty'], [CUE.slamBig, 'big']];
// compat for older modules
export const beadsAt = ringAt;

// World time: the brush freeze eases world time to a stop, and the collapse plays at ~0.3×. Actors and
// effects that should obey it read wt(t); the camera and paper stay on real time.
const W_KEYS = (() => {
  // piecewise-linear rate r(t), integrated: rate 1 → 0 over the start of the freeze, 0 through the
  // painted circle, the impact and the half-second hitstop, then straight back to 1 on the boom.
  const segs = [[0, 1], [CUE.freezeFrom, 1], [CUE.freezeFrom + 0.3, 0.0], [CUE.boom, 0.0], [CUE.boom + 0.001, 1], [DUR + 10, 1]];
  const out = []; let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    out.push([segs[i][0], segs[i][1], acc]);
    if (i < segs.length - 1) { const [a, ra] = segs[i], [b, rb] = segs[i + 1]; acc += ((ra + rb) / 2) * (b - a); }
  }
  return out;
})();
export function wt(t) {
  for (let i = 0; i < W_KEYS.length - 1; i++) {
    const [a, ra, acc] = W_KEYS[i], [b, rb] = W_KEYS[i + 1];
    if (t <= b) { const u = t - a, k = (rb - ra) / Math.max(b - a, 1e-6); return acc + ra * u + 0.5 * k * u * u; }
  }
  return t;
}
// the offset accumulated by the slow-down, so wt(t) = t − WT_LAG after the splash
export const WT_LAG = CUE.boom + 1 - wt(CUE.boom + 1);

export const sectionAt = (t) => { let i = 0; while (i < SECTIONS.length - 1 && t >= SECTIONS[i + 1][0]) i++; return i; };
export const SEC = Object.fromEntries(SECTIONS.map(([t, id]) => [id, t]));
