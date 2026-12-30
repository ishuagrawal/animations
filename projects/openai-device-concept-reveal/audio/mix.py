""".venv/bin/python audio/mix.py    voices, music, effects on the clock of cut.py -> out/audio/{mix,music,fx,voice}.wav"""
import sys, os, json; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); os.makedirs('out/audio', exist_ok=True); sys.path[:0] = [R+'/audio', R+'/audio', R, R]
from foley import *; import cut as C, lines; import scipy.signal as sg2, score as score8
FILM = C.END; END = FILM+1.; N = int(END*SR); tt = np.arange(N)/SR; EL = 'media/'; P = json.load(open('audio/voice.json')); dry, fx, fxr = (Bus(END) for _ in range(3))
def st(p): x, r = sf.read(EL+p, always_2d=True); assert r == SR; x = x.astype(float); return x if x.shape[1] == 2 else np.repeat(x, 2, 1)
def put(b, y, t, g=1., pan=0.):
    y = np.asarray(y, float)
    if y.ndim == 1: b.add(y, t, g, pan); return
    i = int(round(t*SR)); a = max(0, -i); n = min(len(y)-a, N-max(i, 0))
    if n > 0: b.x[max(i, 0):max(i, 0)+n] += y[a:a+n]*g*np.array([1-max(0, pan)*.7, 1+min(0, pan)*.7])
def env(y, a=.01, b=.05): n = len(y); e = np.ones(n); k = max(1, int(a*SR)); j_ = max(1, int(b*SR)); e[:k] = np.linspace(0, 1, k); e[-j_:] *= np.linspace(1, 0, j_); return y*(e[:, None] if y.ndim == 2 else e)
def cutto(y, d, fade=.05): return env(y[:int(d*SR)], .005, fade)
def X(y, t, g=1., pan=0., w=.15): put(fx, y, t, g, pan); put(fxr, y, t, g*w, pan)
def F(n, t, g=1., pan=0., w=.10, d=None, a=0.):
    y = st('fx/'+n+'.wav')[int(a*SR):]; y = y if d is None else cutto(y, d, min(.4, d*.3)); X(y, t, db(g), pan, w)
def loop(n, t0, t1, g, fi=.4, fo=.6, w=.05):
    y = st('fx/'+n+'.wav'); L = len(y); c = int(.5*SR); need = int((t1-t0)*SR); out = np.zeros((need+L, 2)); i = 0; q = y.copy(); q[:c] *= np.linspace(0, 1, c)[:, None]**.5; q[-c:] *= np.linspace(1, 0, c)[:, None]**.5
    while i < need: out[i:i+L] += q; i += L-c
    X(env(out[:need], fi, fo), t0, db(g), 0, w)
def whoosh(t, d, v=.5, lo=180, hi=1500, pan0=.7, pan1=-.7, peak_=.55):
    """air past the lens: rises to the join at t and falls away, from one side to the other"""
    n = int(d*SR); u = np.linspace(0, 1, n); e = np.where(u < peak_, (u/peak_)**2.2, ((1-u)/(1-peak_))**1.6); r = np.random.default_rng(int(t*100)); x = r.standard_normal(n); b = [bp(x, lo*k, lo*k*2.1) for k in (1, 2.2, 4.8)]; y = b[0]*e+.55*b[1]*e**1.6+.28*b[2]*e**2.6; p = pan0+(pan1-pan0)*u; y = np.stack([y*np.sqrt((1-p)/2), y*np.sqrt((1+p)/2)], 1); X(y/np.abs(y).max()*v*.5, t-peak_*d, 1., 0, .2)
def pour(d=.95, v=.5):
    """milk into a glass: a crowd of bubbles whose note climbs as the glass fills, over a thin stream"""
    r = np.random.default_rng(12); n = int((d+.25)*SR); x = np.zeros(n)
    for _ in range(int(d*330)):
        q = r.random()*d; f = (420+780*(q/d)**1.2)*r.lognormal(0, .28); L = int(r.uniform(.008, .028)*SR); t = np.arange(L)/SR; y = np.sin(2*np.pi*f*t*(1+1.6*t/.03))*np.exp(-t*r.uniform(110, 260))*r.uniform(.1, 1)**2; k = int(q*SR); x[k:k+L] += y[:max(0, n-k)]
    t = np.arange(n)/SR; h = bp(np.random.default_rng(5).standard_normal(n), 900, 3800)*np.interp(t, (0, .05, d-.08, d+.05), (0, 1, 1, 0)); return (x*.10+h*.016)*np.interp(t, (0, .04, d-.05, d+.12, d+.25), (0, 1, 1, .25, 0))*v*2.
def plip(f=900, v=.5): n = int(.16*SR); t = np.arange(n)/SR; return np.sin(2*np.pi*f*t*(1+2.2*t))*np.exp(-t*42)*np.minimum(1, t/.002)*v*.22
# ------------------------------------------------------------------ music and the song
SC, NOTES = score8.build(FILM); SC = SC[:N]; SC = np.r_[SC, np.zeros((N-len(SC), 2))]
json.dump(dict(notes=NOTES, wrong=C.BAD+3., hop=0), open('out/piano_notes.json', 'w'))
s = st('song.wav'); y = s[int(6.0*SR):int((6.0+C.END_SONG-C.SONG+.20)*SR)].copy(); y *= np.interp(np.arange(len(y))/SR, (0, .004, C.END_SONG-C.SONG+.02, C.END_SONG-C.SONG+.20), (0, 1, 1, 0))[:, None]; n = len(y); u = C.SONG+np.arange(n)/SR; mid = y.mean(1); side = (y[:, 0]-y[:, 1])/2; op = (u >= C.DROP-.01).astype(float); shut = np.interp(u, [C.DROP-.16, C.DROP-.13, C.DROP-.02, C.DROP-.01], [1, 0, 0, 1]); far = lp(hp(mid, 90), 6800); dial = np.interp(u, (C.SONG, C.SONG+3.2, C.DROP-.2), (0, 0, 3.5)); far = far*db(-10.+dial); m_ = (far*(1-op)+mid*op)*shut; s_ = side*(.25*(1-op)*db(-10.)+1.22*op)*shut; SONG = np.stack([m_+s_, m_-s_], -1); songb = Bus(END); put(songb, SONG, C.SONG, .95); songr = Bus(END); put(songr, SONG*np.interp(u, [C.DROP-.02, C.DROP, C.END_SONG-.6, C.END_SONG], [.14, .5, .5, 1.3])[:, None], C.SONG)
# ------------------------------------------------------------------ what we hear happen
def Z(p, f): return sg2.sosfilt(sg2.butter(2, f, 'low', fs=SR, output='sos'), p, axis=0)
def motor(d, v=.3, f0=88., out=.3):
    """a small quiet motor that carries a roller shade: starts, runs, sets down"""
    n = int(d*SR); t = np.arange(n)/SR; g = np.interp(t, (0, .22, d-.55, d), (.6, 1, .97, .62)); ph = 2*np.pi*np.cumsum(f0*g)/SR; r_ = np.random.default_rng(int(d*100)); y = .5*np.sin(ph)+.34*np.sin(2*ph+.3)+.18*np.sin(3*ph)+.07*np.sin(7*ph+1.); y = y*(1+.06*np.sin(2*np.pi*5.1*t))+.45*bp(r_.standard_normal(n), 220, 900); y = lp(y, 1900, 2); return y*np.interp(t, (0, .12, d-out, d), (0, 1, 1, 0))*v*.12
S_ = C.SAY; W_ = C.WHITE; H_ = C.SHIRT; T_ = C.TRUCK
# the dark, the circle, the eye, the sun
X(tick(2300, .05, .10), C.CLOSED, 1., 0, .5); X(iris(1.5, .26, 9, close=False), C.CLOSED+.78, .6); F('garden_morning', C.SUN-.6, -24, 0, .1, 2.5)
F('kitchen_fridge', 13.3, -23, 0, .1, 9.2, 0.); F('kitchen_bird', 15.2, -14, .4, .3); F('garden_morning', 13.5, -19, 0, .1, 9.); F('kitchen_feet', 17.6, -16, .3, .2); X(servo(.45, .5), S_['m1']+.75, .8); X(servo(.35, .4), S_['o1']+1.2, .4); whoosh(C.SPIN, 1.5, .20, 160, 1300, .7, -.7, .5)
# the counter
F('scoop', C.SPIN+.18, -13, 0); X(thud(.6), C.SPIN+.22, .7); F('scoop_b', C.SPIN+.70, -18, .35); F('kitchen_fridge', C.SPIN+.4, -22, 0, .1, 6.); F('carton', C.SPIN+1.2, -17, -.4); X(servo(.35, .45), C.SPIN+3.85, .6); X(servo(.3, .4), C.SPIN+5.7, .4)
X(pour(1.12, .50), C.POUR+.06, 1.05, -.2, .2); F('lemon', C.LEMON[0]-.10, -11, -.2, .1); [X(plip(f_, .30), t_, 1., p_, .4) for f_, t_, p_ in zip((980, 1240, 1100, 1320, 1040, 1180), C.LEMON, (-.2, -.15, -.25, -.1, -.2, -.15))]; whoosh(C.WHITE, 1.2, .14, 150, 800, 0, 0, .75)
# the good shirt
X(flap(.35), W_+.16, .4, -.2); F('kitchen_fridge', W_+.3, -25, 0, .1, 6.); F('kitchen_bird', W_+1.1, -22, .6, .5); X(servo(.35, .45), W_+1.8, .5); X(tick(2600, .06, .13), S_['o3']+1.22, 1., 0, .5); X(servo(.35, .45), C.STOP+.12, .5); X(servo(.45, .5), C.TAG-.05, .7); X(iris(.20, .4, 7, close=False), C.TAG-.1, .5); X(flap(.30), H_-.98, .45, -.2); X(hp(swish(.95, 420, 3000, .30, 1.3), 380), H_-.92, .40, 0); X(flap(.35), H_-.12, .55, .1)
# the bookcase
F('hexkey', H_+.7, -14, .3, .2); X(wood(.4, 1.9), H_+1.3, .5, .35, .3); X(servo(.5, .55), S_['o5']-.2, .8); X(ting(.12, 1.25), S_['o5']+.85, .8, -.2, .6); X(servo(.35, .4), S_['o6']-.2, .5); whoosh(C.CLOUD, 2.2, .10, 120, 600, .4, -.4, .5); F('books', C.CLOUD-.05, -14, .1, .3); F('kitchen_bird', C.CLOUD+1.0, -21, .5, .5); X(servo(.3, .4), C.CLOUD+.8, .4); whoosh(C.TRUCK, 1.3, .13, 150, 1100, .7, -.7, .5)
# the piano
X(servo(.45, .5), C.WRONG+.05, .5); X(servo(.4, .5), T_+2.4, .4); X(servo(.3, .4), T_+3.5, .4); X(servo(.3, .4), T_+7.1, .4); X(servo(.3, .4), T_+12.2, .4); X(servo(.3, .4), C.RIGHT+3., .3); loop('garden_morning', T_-.6, C.LIFT+1.5, -27, 1.2, 2.5, .1); F('kitchen_bird', T_+6.0, -27, .6, .5); F('kitchen_bird', T_+9.4, -28, -.5, .5)
# dinner
F('lamp_switch', C.DUSK+.62, -9, 0, .15); loop('family_table', C.DUSK+.1, C.DROP+4.6, -19, 1.2, .8, .25); loop('family_table', C.DROP+4.0, C.LATER+.7, -14.5, .8, 1.5, .3); F('family_laugh', C.END_SONG+.10, -15, .1, .3); X(tin(.3, 1.2), C.DUSK+1.2, .5, -.4); X(servo(.4, .45), S_['o8']-.12, .6); F('family_laugh', C.SONG+1.1, -18, 0, .3); X(servo(.3, .4), C.SONG+2.05, .5); [X(tick(1500+130*i, .03, .06), C.SONG+3.2+.10*i, .7+.05*i, 0, .1) for i in range(8)]; whoosh(C.DROP+.75, 2.4, .20, 150, 1000, -.2, .2, .4); F('family_laugh', C.DROP+.15, -10, 0, .3); [X(ting(.30, .7+.08*i), t_, .8, -.3+.2*i, .3) for i, t_ in enumerate(C.DROP+np.array((1., 2.5, 3.5, 4.5, 5.5)))]
# good night: the house puts itself to bed
F('kitchen_fridge', C.LATER-.6, -21, 0, .1, C.ROOMS[0]-C.LATER+.6, .0); F('steps', C.NIGHTS-1.5, -22, .5, .3, 1.4); X(servo(.35, .5), C.NIGHTS+.15, .5); X(tick(1500, .05, .06), C.NIGHTS+1.7, 1., 0, .4)
[(F('lamp_switch', t_, -15, p_, .35), X(tick(900+70*i, .05, .05), t_, 1., p_, .6)) for i, (t_, p_) in enumerate(((C.OUT+.12, 0.), (C.ROOMS[0]+.55, -.2), (C.ROOMS[1]+1.08, .2), (C.ROOMS[2]+.52, .3)))]; X(steel(.16, .42, .22), C.ROOMS[1]+.66, .75, -.4, .6); X(tick(700, .05, .10), C.ROOMS[1]+.66, 1., -.4, .5)
X(motor(1.85, .34), C.ROOMS[2]+.75, .34, -.2, .25); X(wood(.10, 2.3), C.ROOMS[2]+2.60, .7, -.2, .4)
whoosh(C.RISE+2.2, 3.8, .10, 100, 560, 0, 0, .6)
# ------------------------------------------------------------------ voices
ROOM = dict(kitchen=(.42, 5000), hall=(.55, 4200), laundry=(.40, 6200), living=(.34, 3800), dining=(.42, 4600), bedroom=(.24, 3000), piano=(.22, 5200)); irs = {k: ir(a, .006, b, 200, 9+i) for i, (k, (a, b)) in enumerate(ROOM.items())}
def comp(x, th=-24, ratio=2.4): e = np.sqrt(lp(x*x, 14, 1).clip(1e-12)); g = np.minimum(0, (th-20*np.log10(e+1e-9))*(1-1/ratio)); return x*db(lp(g, 18, 1))
def level(x, target): k = np.abs(x) > .04*np.abs(x).max(); return x*db(target)/np.sqrt(np.mean(x[k]**2))
vo = {k: Bus(END) for k in ROOM}; vdry = Bus(END); act = np.zeros(N); LOUD = dict(p2=2.5, r1=2.5, d5=1., o8=1., m5=-1., m6=-1., m7=1.); CUE = {}
for id, t0_, who, tx, rm, far, pan in lines.L:
    p = P[id]; x, r = sf.read(p['file']); x = np.asarray(x, float); x = x if x.ndim == 1 else x.mean(1); x = env(x, .004, .03); x = hp(x, 125 if who in ('dan', 'ray') else 165, 2); x = x-.38*bp(x, 140, 330)+.22*bp(x, 1700, 4200); x = comp(level(x, -21), -21, 1.7); x = level(x, -20.+LOUD.get(id, 0.))
    if far > .05: x = lp(x, 15000*(1-far)+2500, 2)
    vdry.add(x, p['at'], .95*(1-.45*far), pan*.5); vo[rm].add(x, p['at'], .34+.70*far, pan*.3); i = int(p['at']*SR); act[max(0, i-int(.08*SR)):i+len(x)+int(.05*SR)] = 1; CUE[id] = (p['at'], p['dur'])
_ids = sorted((CUE[q][0], CUE[q][0]+CUE[q][1]) for q in CUE)
for (a0, b0), (a1, b1) in zip(_ids, _ids[1:]):
    if 0 < a1-b0 < .7 and not C.TRUCK < a1 < C.DUSK: act[int(b0*SR):int(a1*SR)] = 1
AIR = np.zeros((N, 2))
def air(t0, t1, g, lo=60, hi=700, seed=3, fi=.6, fo=.6):
    r = np.random.default_rng(seed); m = int((t1-t0)*SR); y = np.stack([sg2.sosfilt(sg2.butter(2, (lo, hi), 'band', fs=SR, output='sos'), np.cumsum(r.standard_normal(m))*.02+r.standard_normal(m)*.4) for _ in (0, 1)], 1); y /= np.sqrt((y**2).mean()); y *= np.interp(np.arange(m)/SR, (0, fi, t1-t0-fo, t1-t0), (0, 1, 1, 0))[:, None]*db(g); i = int(t0*SR); AIR[i:i+m] += y[:max(0, N-i)]
air(0., 13.6, -55., 50, 420, 3, 1.5, 1.); air(C.WHITE, C.SHIRT, -47., 60, 900, 7, .5, .5); air(C.TRUCK-.3, C.DUSK+1, -43., 70, 1100, 5); air(C.LATER-.6, C.LAST+.6, -46., 60, 520, 9, 1.2, 1.2)
VO = vdry.x+sum(verb(vo[k].x, irs[k])*.26 for k in ROOM)
# ------------------------------------------------------------------ the mix
duck = np.minimum(lp(act, 5, 1), 1).clip(0, 1)[:, None]; SG = (songb.x+verb(songr.x, ir(.7, .008, 7000, 200, 5))*.45+verb(songr.x*(tt[:, None] > C.END_SONG-.5), ir(2.3, .012, 2600, 160, 8))*.42)*(1-.35*duck*(tt[:, None] < C.DROP-.1)); FX = (fx.x+verb(fxr.x, ir(.5, .006, 5200, 180, 6))*.45)*(1-.58*duck)
_b = lambda x, a, b: sg2.sosfiltfilt(sg2.butter(1, (a, b), 'band', fs=SR, output='sos'), x, axis=0)
MID = _b(SC, 700, 4200); DK = lp(act, 1.6, 1).clip(0, 1)[:, None]; DK = np.maximum(DK, np.r_[DK[int(.32*SR):], np.zeros((int(.32*SR), 1))]); PNO = ((tt > C.TRUCK-1)*(tt < C.LIFT))[:, None]; RIDE = db(np.interp(tt, (0, C.SUN-.6, C.SUN, C.BAD-.1, C.BAD+.3, C.LIFT-.1, C.LIFT+.1, C.LATER-1., C.LATER, C.LAST, C.TOP, FILM), (2.5, 1.5, .5, 0, 1, 1, 2, 2, 3, 3, 2, 2)))[:, None]; SCR = (SC-MID*(1-db(-4.*DK*(1-.5*PNO))))*db(-2.4*DK*(1-.5*PNO))*RIDE*db(float(os.environ.get('MUS', -1.)))
_sp = sg2.butter(3, (300, 4000), 'band', fs=SR, output='sos'); _v, _m = (sg2.sosfilt(_sp, q.mean(1)) for q in (VO*db(4.5), SCR+SG*db(3.2))); EX = np.zeros(N)
for id, (t_, d_) in CUE.items():
    i, j = int(t_*SR), int((t_+d_)*SR); q = 20*np.log10((np.sqrt(np.mean(_v[i:j]**2))+1e-9)/(np.sqrt(np.mean(_m[i:j]**2))+1e-9)); EX[max(0, i-int(.12*SR)):j+int(.10*SR)] = min(1.5 if id in ('p2', 'q3', 'q5') else 5., max(0., 10.-q))
EXG = db(-lp(EX, 1.6, 1).clip(0, 5))[:, None]; SCR = SCR*EXG; SG = SG*EXG
FXR = db(np.interp(tt, (0, C.DUSK, C.DUSK+.8, C.END_SONG, C.LATER+.4, C.TOP-.6, C.TOP, FILM), (9, 9, 7, 8, 11, 10, 9, 9)))[:, None]
mix = SCR+SG*db(3.2)+FX*FXR+VO*db(4.5)+AIR; e = 20*np.log10(np.sqrt(lp((mix**2).mean(1), 9, 1).clip(1e-10))); g = np.minimum(0, (-12.5-e)*(1-1/1.7)); mix *= db(lp(g, 12, 1))[:, None]; pk = np.percentile(np.abs(mix), 99.997); mix *= .86/pk; mix = np.where(np.abs(mix) > .72, np.sign(mix)*(.72+.27*np.tanh((np.abs(mix)-.72)/.27)), mix); mix *= np.interp(tt, [0, .02, FILM-1.1, FILM], [0, 1, 1, 0])[:, None]
for nm, x in (('music', SCR+SG*db(3.2)), ('fx', FX*FXR), ('voice', VO*db(4.5)), ('mix', mix)): sf.write(f'out/audio/{nm}.wav', x[:int(FILM*SR)].astype(np.float32), SR, subtype='FLOAT')
NN = lambda x, a, b: 20*np.log10(np.sqrt(np.mean(x[int(a*SR):int(b*SR)]**2))+1e-9)
Q = [('dark', 0, 3), ('thread', 3, 6), ('circle', 6, 9.6), ('eye', 9.8, 12), ('HUSH', 12.3, 13.5), ('CHORD', C.SUN, C.SUN+2.5), ('words', C.SPIN-3.7, C.SPIN-1.6), ('spin', C.SPIN-.4, C.SPIN+1), ('counter', C.SPIN+2, C.MILK), ('milk', C.MILK, C.WHITE), ('shirt', C.WHITE, C.STOP), ('HOLE', C.STOP+.2, C.GO-.1), ('go', C.GO, C.TAG), ('label', C.TAG, C.SHIRT-1), ('lift', C.SHIRT-.9, C.SHIRT+.2), ('floor', C.SHIRT+.2, C.CLOUD-.8), ('cloud', C.CLOUD-.7, C.BAD), ('wall', C.BAD, C.TRUCK-.3), ('wrong', C.TRUCK, C.TRUCK+2), ('lesson', C.TRUCK+2.3, C.RIGHT-.2), ('right', C.RIGHT, C.RIGHT+6), ('beautiful', C.RIGHT+6.4, C.RIGHT+7.8), ('LIFT', C.LIFT, C.DUSK), ('table', C.DUSK+.5, C.SONG), ('small song', C.SONG, C.DROP-.2), ('DISCO', C.DROP, C.END_SONG), ('tail', C.END_SONG, C.END_SONG+1.), ('later', C.LATER, C.OUT), ('rooms', C.OUT, C.LAST), ('line2', C.LAST, C.TOP), ('ring', C.TOP, C.NAME), ('name', C.NAME, C.END-1.)]
for nm, a, b in Q: print(f'{nm:11} {a:6.1f} music {NN(SCR+SG*db(3.2),a,b):6.1f}  fx {NN(FX*FXR,a,b):6.1f}  voice {NN(VO*db(4.5),a,b):6.1f}  mix {NN(mix,a,b):6.1f}')
