// The single clock. Picture and score are both written in beats against this grid, so a hit on
// screen and a hit in the music are the same number. 150 BPM at 30 fps → one beat is exactly
// 12 frames, a half-beat 6, a sixteenth 3: every musical subdivision lands on a frame edge.
export const BPM = 150;
export const SPB = 60 / BPM;
export const FPS = 30;
export const b2t = (b) => b * SPB;
export const t2b = (t) => t / SPB;

export const CARDS = ['code', 'write', 'research', 'debug', 'analyze', 'design'];
export const INTRO = 8; // beats
export const CARD = 16;
export const FINALE = 24;
export const CARD0 = INTRO;
export const FIN0 = INTRO + CARD * CARDS.length; // 104
export const BEATS = FIN0 + FINALE; // 128 beats = 32 bars
export const DUR = BEATS * SPB; // 51.2 s

// Landmarks inside every card, in card-local beats. Calm for six beats, a two-beat wind-up in
// near silence, the flip on the downbeat of bar three, then escalations every two beats.
export const L = { stop: 6, glint: 7, flip: 8, up1: 10, up2: 12, pose: 14, out: 15.5, end: 16 };

// Finale-local beats: six one-beat callbacks, a two-beat hit into the orange card, six hats,
// a wobble, a wink, and the ring-out.
export const F = { flash0: 0, slam: 6, card: 8, hat0: 10, hatN: 16, wobble: 16, wink: 18, title: 19, end: 24 };

export const cardStart = (i) => CARD0 + i * CARD;
// Which section owns a global beat, and the beat local to it.
export function sectionAt(b) {
  if (b < INTRO) return { kind: 'intro', lb: b };
  if (b < FIN0) {
    const i = Math.min(CARDS.length - 1, Math.floor((b - CARD0) / CARD));
    return { kind: 'card', i, name: CARDS[i], lb: b - cardStart(i) };
  }
  return { kind: 'finale', lb: b - FIN0 };
}

// Copy on each card: the quiet caption and the word that slams in on the flip.
export const COPY = {
  code: { n: '01', role: 'CODE', calm: 'one small fix', wild: '12 AGENTS' },
  write: { n: '02', role: 'WRITE', calm: 'a gentle draft', wild: 'FULL REWRITE' },
  research: { n: '03', role: 'RESEARCH', calm: 'one good source', wild: '847 TABS' },
  debug: { n: '04', role: 'DEBUG', calm: 'hm. a bug.', wild: 'KILL IT WITH FIRE' },
  analyze: { n: '05', role: 'ANALYZE', calm: 'a simple chart', wild: 'ALL THE DATA' },
  design: { n: '06', role: 'DESIGN', calm: 'a little sketch', wild: 'MASTERPIECE' },
};

// Card colours: the quiet card, the loud card, and the accent that outlines the impact frames.
export const PAL = {
  code: { calm: 0x2fbfa8, wild: 0x04140d, accent: 0x39ff88, calmInk: '#ffffff', calmSub: 'rgba(255,255,255,0.85)', wildInk: '#39ff88', block: '#020a06' },
  write: { calm: 0xf2dfb9, wild: 0x2233c8, accent: 0xff4f8b, calmInk: '#5d1229', calmSub: 'rgba(93,18,41,0.75)', wildInk: '#ffffff', block: '#0c1466' },
  research: { calm: 0x4f86e8, wild: 0xe0218a, accent: 0xffe14d, calmInk: '#ffffff', calmSub: 'rgba(255,255,255,0.85)', wildInk: '#ffe14d', block: '#5a0638' },
  debug: { calm: 0xf0b429, wild: 0x3a0705, accent: 0xff7a1a, calmInk: '#3a2408', calmSub: 'rgba(58,36,8,0.75)', wildInk: '#ffb02e', block: '#140202' },
  analyze: { calm: 0xf5a3bd, wild: 0x1d0b4f, accent: 0x4df3ff, calmInk: '#ffffff', calmSub: 'rgba(255,255,255,0.88)', wildInk: '#4df3ff', block: '#0b0326' },
  design: { calm: 0xe9e6f2, wild: 0xf6f4fb, accent: 0xff3d7f, calmInk: '#2a2440', calmSub: 'rgba(42,36,64,0.7)', wildInk: '#ffffff', block: '#1c1730' },
};

// Sound cues inside each card (card-local beats). The picture reads the same table, so a key
// press, a page turn or a thud is one number for both the animator and the mixer.
export const CUES = {
  code: { keys: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], enter: 4, ding: 4.25, alert: 6, look: 6.5, hood: 7.5, pops: [8, 10, 12], pass: 14 },
  write: { scratch: [0, 1, 2, 3], dip: 3.5, sip: 4.5, clink: 5.5, tie: 7, stacks: [10, 12], stamp: 14 },
  research: { turns: [1, 3], hmm: 5, push: 6.5, tabs: [8, 8.5, 9, 9.5, 10, 10.25, 10.5, 10.75, 11, 11.25, 11.5, 11.75], towers: [10, 12], bury: 13, sheet: 14 },
  debug: { steps: [1, 2, 3], peer: 4, raspberry: 6, twitch: 7, mask: 7.75, roar: [8, 10, 12], scatter: 10, poof: 14, blow: 14.75 },
  analyze: { taps: [1, 2, 3, 4], nod: 5, snap: 7.5, erupt: [8, 10, 12], rise: 12, zap: 14 },
  design: { dabs: [1, 2, 3], squint: 4.5, toss: 6, heft: 7, strokes: [8, 9, 10, 11, 12, 13], splat: 12, bow: 14 },
};
