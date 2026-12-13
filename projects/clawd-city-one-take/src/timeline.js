// The single clock. Everything — choreography, camera, lighting, sound effects, score — is written
// in beats against this grid, so a hit on screen and a hit in the music are the same number.
export const BPM = 120;
export const SPB = 60 / BPM; // seconds per beat
export const BEATS = 68; // 16 bars of story + 1 bar of ring-out
export const DUR = BEATS * SPB;
export const FPS = 24; // film rate; characters are sampled on twos (12 fps), the camera on ones
export const b2t = (b) => b * SPB;
export const t2b = (t) => t / SPB;

// Hit points. `at` names what the lettering sticks to; `impact` = number of 24fps impact frames;
// `shake` = camera trauma; `sfx` is played by the score at exactly this beat.
export const HITS = [
  { b: 2, sfx: 'chomp', text: 'CHOMP', at: 'pizza', size: 0.55, color: 'yellow', rot: -0.12, dur: 1.2 },
  { b: 5, sfx: 'chomp', text: 'NOM', at: 'pizza', size: 0.42, color: 'yellow', rot: 0.1, dur: 0.9 },
  { b: 6, sfx: 'flutter', text: 'FLAP', at: 'pigeon', size: 0.4, color: 'white', rot: 0.15, dur: 1.0 },
  { b: 9, sfx: 'scratch', text: 'SNATCH!', at: 'pigeon', size: 0.85, color: 'red', rot: -0.1, shake: 0.35, dur: 1.0, speed: 'burst' },
  { b: 10, sfx: 'stinger', text: '!?', at: 'clawdHead', size: 1.0, color: 'yellow', rot: 0.08, shake: 0.25, dur: 1.0 },
  { b: 11, sfx: 'whoosh', speed: 'radial', shake: 0.2 },
  { b: 12, sfx: 'bwah' },
  { b: 13, sfx: 'uhoh', text: 'uh-oh.', at: 'clawdHead', size: 0.42, color: 'white', rot: -0.05, dur: 1.0, style: 'caption' },
  { b: 14, sfx: 'slide', speed: 'fall' },
  { b: 16, sfx: 'snag', text: 'SNAG!', at: 'clawd', size: 1.0, color: 'cyan', rot: -0.14, shake: 0.65, impact: 2, dur: 1.2 },
  { b: 18, sfx: 'twang', text: 'TWANG!', at: 'line', size: 0.9, color: 'pink', rot: 0.12, shake: 0.45, dur: 1.2 },
  { b: 20, sfx: 'clank', text: 'CLANK!', at: 'clawd', size: 1.0, color: 'yellow', rot: -0.1, shake: 0.7, impact: 2, dur: 1.3 },
  { b: 22.5, sfx: 'creak' },
  { b: 23, sfx: 'krak', text: 'KRAK!', at: 'rail', size: 0.9, color: 'red', rot: 0.16, shake: 0.5, dur: 1.0 },
  { b: 24, sfx: 'scrape' },
  { b: 26, text: 'SKRRRT', at: 'clawd', size: 0.8, color: 'orange', rot: -0.08, dur: 1.6 },
  { b: 30, sfx: 'whoosh', text: 'WHOOSH', at: 'clawd', size: 0.75, color: 'cyan', rot: -0.2, speed: 'radial', shake: 0.25, dur: 1.0 },
  { b: 32, sfx: 'bwomp', text: 'BWOMP!', at: 'taxi', size: 1.1, color: 'yellow', rot: 0.1, shake: 0.85, impact: 2, dur: 1.0 },
  { b: 32.5, sfx: 'honk', text: 'HONK', at: 'taxiFront', size: 0.5, color: 'white', rot: -0.15, dur: 0.8 },
  { b: 38, sfx: 'thud', text: 'THUD', at: 'clawdFeet', size: 0.9, color: 'orange', rot: -0.06, shake: 0.95, impact: 2, dur: 1.0 },
  { b: 39, sfx: 'click', text: 'click', at: 'boombox', size: 0.38, color: 'white', rot: 0.1, dur: 0.8 },
  { b: 40, shake: 0.35, flash: 1 },
  { b: 48, sfx: 'flap', text: 'FLAP FLAP', at: 'pigeon', size: 0.55, color: 'white', rot: 0.08, dur: 1.2 },
  { b: 50, sfx: 'dundun' },
  { b: 51, sfx: 'whoosh', speed: 'radial', shake: 0.2 },
  { b: 56, sfx: 'hup', text: 'HUP!', at: 'clawd', size: 0.7, color: 'cyan', rot: -0.12, shake: 0.3, dur: 1.0 },
  { b: 58, sfx: 'yoink', text: 'YOINK!', at: 'pizza', size: 0.9, color: 'yellow', rot: 0.1, shake: 0.3, dur: 1.1, speed: 'burst' },
  { b: 59, sfx: 'womp', text: '*shrug*', at: 'pigeonHead', size: 0.38, color: 'white', rot: -0.08, dur: 1.0, style: 'caption' },
  { b: 61, sfx: 'rip', text: 'RIIIP', at: 'pizza', size: 0.6, color: 'pink', rot: -0.1, dur: 1.0 },
];

// Story captions (comic caption boxes, screen-anchored).
export const CAPTIONS = [
  { b0: 0.0, b1: 5.5, text: 'MEANWHILE, ON A ROOFTOP IN QUEENS…', x: 0.06, y: 0.08, rot: -0.015 },
  { b0: 64.0, b1: 68.0, text: 'THE END.', x: 0.5, y: 0.82, rot: 0.02, center: true, big: true },
];

export const hitsBetween = (a, b) => HITS.filter((h) => h.b >= a && h.b < b);
