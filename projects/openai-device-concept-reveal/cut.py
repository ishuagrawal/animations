"""THE CUT, version 11: the dark opening of version 10; it ends in the dark. Film seconds; pictures, joins, voices, music, effects and subtitles all read it from here.
Order in every room: the place, two seconds of quiet, the words, the thing the words are about, the result. No change of place touches a word."""
FPS = 24
LIGHT = 1.8; CLOSED = 9.6; SUN = 13.6                                         # the first light, the circle closes, the sun comes up
SPIN = 22.6; TURN = .80                                                       # table -> counter: Dot stands still, the room turns
MILK = SPIN+6.2; WHITE = MILK+3.1                                             # the answer is poured; the white of the milk becomes the white of the shirt
STOP = SPIN+15.5; GO = STOP+2.0; TAG = WHITE+10.5; SHIRT = GO+6.5             # the music stops dead at six; Dot's light finds the label; the shirt is lifted off, the living room is under it
CLOUD = SHIRT+12.8; TRUCK = SHIRT+16.7                                        # an hour goes by; the wall between two rooms
BAD = TRUCK-2.0; WRONG = BAD+3.0; KEYS = TRUCK+6.55; RIGHTC = TRUCK+11.05; AGAIN = TRUCK+11.85; RIGHT = TRUCK+14.0; LIFT = RIGHT+8; DUSK = LIFT+4
SONG = DUSK+7.45; DROP = SONG+4; END_SONG = DROP+6
LATER = END_SONG+1.7; MED = END_SONG+3.2; NIGHTS = END_SONG+3.95; OUT = END_SONG+5.7            # the same table, hours later; her good night; the lamp over the table goes out by itself
ROOMS = [END_SONG+7.1, END_SONG+8.6, END_SONG+10.3]; LAST = END_SONG+13.1                 # living room, front door, bedroom: nobody touches anything; back to Dot in the dark
RISE = LAST+1.0; TOP = RISE+4.4; ALONE = TOP+1.5; NAME = ALONE+.9; END = NAME+5.2       # a line of light on a horizon once more; from above it is a ring; the ring is the o of its name
BED = LATER
GLOW = ALONE-.25; SPREAD = 3.6                                              # the light of the ring begins to reach the letters beside it; how long until they are all lit
SCENES = [
 ('open',    'Open',     0.00, SPIN, 0, 6),
 ('counter', 'Counter1', SPIN, MILK, 6, 0),
 ('milk',    'Counter2', MILK, WHITE, 0, 10),
 ('laundry', 'Laundry',  WHITE, SHIRT, 10, 10),
 ('floor',   'Floor',    SHIRT, CLOUD, 8, 22),
 ('fixed',   'Fixed',    CLOUD, TRUCK, 22, 8),
 ('piano',   'Piano',    TRUCK, DUSK, 8, 12),
 ('dinner',  'Dinner',   DUSK, LATER, 12, 22),
 ('ntable',  'NightTable', LATER, ROOMS[0], 22, 0),
 ('nliving', 'NightLiving', ROOMS[0], ROOMS[1], 0, 0),
 ('nhall',   'NightHall', ROOMS[1], ROOMS[2], 0, 0),
 ('nbed',    'NightBed', ROOMS[2], LAST, 0, 0),
 ('end',     'End',      LAST, ALONE+.45, 0, 0)]
LOUD = SONG+1.65
SHOTS = [                                                                     # Apple's order in a room: the place, Dot with the thing, one detail, back; cuts only in the pauses, details fast only when the music has the word
 ('open','one',0.0),
 ('counter','master',SPIN), ('counter','answer',SPIN+3.98), ('milk','pour',MILK),
 ('laundry','bench',WHITE), ('laundry','over',STOP+.20), ('laundry','label',GO+2.52),
 ('floor','wide',SHIRT), ('floor','back',SHIRT+7.50), ('fixed','back',CLOUD),
 ('piano','room',TRUCK), ('piano','medium',TRUCK+1.95), ('piano','keys',KEYS), ('piano','medium2',AGAIN), ('piano','keys2',RIGHT+1.72), ('piano','side',RIGHT+3.30), ('piano','room2',LIFT-.04),
 ('dinner','table',DUSK), ('dinner','answer',DUSK+4.72), ('dinner','loud',LOUD), ('dinner','cup',DROP+1.5), ('dinner','crumbs',DROP+2.5), ('dinner','front',DROP+3.5), ('dinner','last',DROP+4.5),
 ('ntable','wide',LATER), ('ntable','med',MED), ('nliving','r',ROOMS[0]), ('nhall','r',ROOMS[1]), ('nbed','r',ROOMS[2]), ('end','up',LAST)]
SAY = dict(m1=SPIN-3.73, o1=SPIN-2.55, m2=SPIN+1.95, o2=SPIN+4.3,
 d1=WHITE+1.95, o3=WHITE+4.2, d2=STOP+.85, d3=GO+.85, o4=GO+3.05,
 m3=SHIRT+2.15, o5=SHIRT+3.9, m4=SHIRT+7.75, o6=SHIRT+9.6,
 p1=TRUCK+2.3, q1=TRUCK+3.7, q4=TRUCK+7.2, p3=TRUCK+10.2, q5=TRUCK+12.3, p2=RIGHT+3.45, q3=RIGHT+6.45,
 d5=DUSK+2.15, o8=DUSK+5.05, r1=SONG+2.05, m7=NIGHTS)
POUR = MILK+.15; FULL = POUR+1.2; LEMON = [FULL+.10+.085*i for i in range(6)]
def fr(t): return round(t*FPS)
def scene(n): return next(s for s in SCENES if s[0] == n)
def shots(n): L = [(q, fr(t)) for s, q, t in SHOTS if s == n]; e = fr(scene(n)[3]); return [(q, a, (L[i+1][1] if i+1 < len(L) else e)) for i, (q, a) in enumerate(L)]
def at(f): return next((s[0] for s in SCENES if fr(s[2]) <= f < fr(s[3])), None)
if __name__ == '__main__':
    for s in SCENES: print(f'{s[0]:8} {s[2]:6.2f}-{s[3]:6.2f}', ' '.join(f'{q}:{(b-a)/24:.2f}' for q, a, b in shots(s[0])))
    print(len(SHOTS), 'pictures', END, 's', sum(fr(s[3])-fr(s[2])+s[4]+s[5] for s in SCENES), 'frames with overlaps')
